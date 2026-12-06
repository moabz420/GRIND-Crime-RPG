const SAVE_KEY = "grind_rpg_save_v1";

const state = {
  cash: 150,
  level: 1,
  xp: 0,
  xpNext: 100,
  hp: 100,
  maxHp: 100,
  energy: 100,
  maxEnergy: 100,
  energyRegen: 1.5,
  hpRegen: 0.4,
  stats: { str: 10, end: 10, spd: 10, dex: 10 },
  skills: { marksmanship: 1.0, forgery: 1.0, driving: 1.0 },
  crimeProgress: { }, 
  equipmentSettings: { bench: 75, treadmill: 5, heavybag: 80, speedbag: 2 },
  rangeSettings: { static_targets: 30, mozambique: 55 },
  property: "studio",
  vehicle: null,
  license: { owned: false, quality: 0 },
  ammo: 15,
  inventory: [
    { ...GAME_DATA.shopItems[0], uid: 1 },
    { ...GAME_DATA.shopItems[1], uid: 2 }
  ],
  equipped: { weapon: null, armor: null },
  hospitalRemaining: 0,
  workout: null,
  rangeSession: null,
  combat: null,
  lastTick: Date.now()
};

let uidCounter = 10;

// --- SAVE / LOAD / OFFLINE PROGRESS ---
function saveGame() {
  try {
    const payload = {
      ...state,
      workout: null,
      rangeSession: null,
      combat: null,
      lastTick: Date.now(),
      uidCounter
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);

    Object.assign(state, saved);
    state.stats = { str: 10, end: 10, spd: 10, dex: 10, ...(saved.stats || {}) };
    state.skills = { marksmanship: 1.0, forgery: 1.0, driving: 1.0, ...(saved.skills || {}) };
    state.crimeProgress = { ...(saved.crimeProgress || {}) };
    state.equipmentSettings = { bench: 75, treadmill: 5, heavybag: 80, speedbag: 2, ...(saved.equipmentSettings || {}) };
    state.rangeSettings = { static_targets: 30, mozambique: 55, ...(saved.rangeSettings || {}) };
    state.license = { owned: false, quality: 0, ...(saved.license || {}) };
    state.equipped = { weapon: null, armor: null, ...(saved.equipped || {}) };
    state.workout = null;
    state.rangeSession = null;
    state.combat = null;
    if (saved.uidCounter) uidCounter = saved.uidCounter;

    const now = Date.now();
    const elapsedSec = Math.min(7200, Math.max(0, (now - (saved.lastTick || now)) / 1000));
    if (elapsedSec > 2) {
      const prop = getCurrentProperty();
      if (state.hospitalRemaining > 0) {
        const hospUsed = Math.min(state.hospitalRemaining, elapsedSec);
        state.hospitalRemaining = Math.max(0, state.hospitalRemaining - hospUsed);
        if (state.hospitalRemaining === 0) {
          state.hp = Math.max(state.hp, Math.floor(state.maxHp * 0.5));
        }
      }
      state.energy = Math.min(state.maxEnergy, state.energy + prop.energyRegen * elapsedSec);
      if (state.hospitalRemaining === 0) {
        state.hp = Math.min(state.maxHp, state.hp + prop.hpRegen * elapsedSec);
      }
    }
    state.lastTick = now;
  } catch (e) {
    console.warn("Save load failed:", e);
  }
}

function resetGame() {
  if (!confirm("Reset all GRIND progress and start fresh?")) return;
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}

// --- PROPERTY & PROGRESSION HELPERS ---
function getCurrentProperty() {
  return (GAME_DATA.properties || []).find(p => p.id === state.property) || {
    id: "studio",
    name: "Cramped Studio",
    energyRegen: 1.5,
    hpRegen: 0.4,
    gymCapMult: 1.0
  };
}

function gainXp(amount) {
  state.xp += amount;
  while (state.xp >= state.xpNext) {
    state.xp -= state.xpNext;
    state.level++;
    state.xpNext = Math.floor(state.xpNext * 1.45);
    state.maxHp += 15;
    state.hp = state.maxHp;
    state.energy = state.maxEnergy;
    log(`LEVEL UP! Reached Level ${state.level}. HP & Energy restored!`);
  }
}

function sendToHospital(seconds, reason) {
  state.workout = null;
  state.rangeSession = null;
  state.combat = null;
  state.hospitalRemaining = Math.max(state.hospitalRemaining, seconds);
  log(`HOSPITALIZED (${seconds}s): ${reason}`);
  saveGame();
  render();
}

// --- INTENSITY & STRAIN MATH (GYM) ---
function calcWorkoutMetrics(eq, settingVal) {
  const ratio = (settingVal - eq.minVal) / (eq.maxVal - eq.minVal);
  const intensityMult = 1 + ratio * 3.8;

  const prop = getCurrentProperty();
  const relevantStat = state.stats[eq.stat];

  // Diminishing returns: higher stats take progressively more effort (offset slightly by better properties)
  const statOverBase = Math.max(0, relevantStat - 10);
  const diminishingDivisor = 1 + (statOverBase * 0.12) / prop.gymCapMult;

  const drainPerSec = +(eq.baseDrainPerSec * intensityMult).toFixed(2);
  const gainPerRep = +((eq.baseGainPerRep * (1 + ratio * 3.2)) / diminishingDivisor).toFixed(3);

  const safeDrainLimit = (3.2 + (state.stats.end - 10) * 0.22 + (relevantStat - 10) * 0.12) * prop.gymCapMult;

  const isStraining = drainPerSec > safeDrainLimit;
  const overloadRatio = isStraining ? (drainPerSec - safeDrainLimit) / safeDrainLimit : 0;

  return { drainPerSec, gainPerRep, safeDrainLimit, isStraining, overloadRatio };
}

function updateSetting(eqId, val) {
  state.equipmentSettings[eqId] = Number(val);
  renderGymCardPreview(eqId);
}

// --- HOME GYM WORKOUTS ---
function startWorkout(eqId) {
  if (state.hospitalRemaining > 0) return log("Recover in the hospital first.");
  if (state.combat) return log("Finish your street fight first!");
  if (state.rangeSession) return log("Finish your gun range drill first!");
  if (state.workout) return log("Already mid-set!");
  if (state.energy < 5) return log("Too tired to even start a set.");

  const eq = GAME_DATA.equipment.find(e => e.id === eqId);
  const totalReps = parseInt(document.getElementById("rep-count").value, 10);
  const settingVal = state.equipmentSettings[eqId];

  state.workout = {
    eq,
    settingVal,
    totalReps,
    completedReps: 0,
    repProgress: 0,
    strainAccum: 0,
    isStraining: false
  };
  log(`Started ${totalReps} reps on ${eq.name} (${settingVal} ${eq.unit}).`);
  render();
}

function stopWorkout() {
  if (!state.workout) return;
  log(`Racked the gear at ${state.workout.completedReps}/${state.workout.totalReps} reps.`);
  state.workout = null;
  saveGame();
  render();
}
// --- LIVE-FIRE GUN RANGE ---
function calcRangeMetrics(drill, settingVal) {
  const ratio = (settingVal - drill.minVal) / (drill.maxVal - drill.minVal);
  const intensityMult = 1 + ratio * 2.8;

  const drainPerSec = +(drill.baseDrainPerSec * intensityMult).toFixed(2);
  const gainPerRep = +(drill.baseGainPerRep * (1 + ratio * 2.4)).toFixed(2);
  const safeLimit = 2.6 + (state.stats.dex - 10) * 0.15 + (state.skills.marksmanship - 1) * 0.35;
  const isStraining = drainPerSec > safeLimit;
  const overloadRatio = isStraining ? (drainPerSec - safeLimit) / safeLimit : 0;

  return { drainPerSec, gainPerRep, safeLimit, isStraining, overloadRatio };
}

function updateRangeSetting(drillId, val) {
  state.rangeSettings[drillId] = Number(val);
  renderRangeCardPreview(drillId);
}

function startRangeDrill(drillId) {
  if (state.hospitalRemaining > 0) return log("Recover in the hospital first.");
  if (state.combat) return log("Finish your street fight first!");
  if (state.workout) return log("Finish or rack your gym workout first!");
  if (state.rangeSession) return log("Already running a range drill!");

  const drill = GAME_DATA.rangeDrills.find(d => d.id === drillId);
  if (state.energy < 6) return log("Too exhausted to handle a firearm safely.");
  if (state.ammo < drill.ammoPerRep) return log(`Need at least ${drill.ammoPerRep} ammo to start ${drill.name}.`);

  const settingVal = state.rangeSettings[drillId];
  state.rangeSession = {
    drill,
    settingVal,
    totalReps: 12,
    completedReps: 0,
    repProgress: 0,
    recoilStrain: 0,
    isStraining: false
  };
  log(`Started ${drill.name} (${settingVal} ${drill.unit}).`);
  render();
}

function stopRangeDrill() {
  if (!state.rangeSession) return;
  log(`Cleared firearm after ${state.rangeSession.completedReps}/${state.rangeSession.totalReps} targets.`);
  state.rangeSession = null;
  saveGame();
  render();
}

// --- HOUSING, FORGERY DESK & DEALERSHIP ---
function buyProperty(propId) {
  const prop = GAME_DATA.properties.find(p => p.id === propId);
  if (!prop) return;
  if (state.property === propId) return log(`You already live in ${prop.name}.`);
  if (state.cash < prop.price) return log(`Need $${prop.price.toLocaleString()} for ${prop.name}.`);

  state.cash -= prop.price;
  state.property = prop.id;
  state.energyRegen = prop.energyRegen;
  state.hpRegen = prop.hpRegen;
  log(`Moved into ${prop.name}! Regen & safe strain limit upgraded.`);
  saveGame();
  render();
}

function forgeLicense() {
  if (state.property === "studio") {
    return log("Upgrade to at least a Suburban Garage to set up a Forgery Desk.");
  }
  const kitIdx = state.inventory.findIndex(i => i.id === "blank_id_kit");
  if (kitIdx === -1) {
    return log("You need a Blank PVC & Laminate Kit from Convenience first.");
  }
  if (state.energy < 15) return log("Need 15 Energy to focus on forgery.");

  state.energy -= 15;
  state.inventory.splice(kitIdx, 1);

  const skillGain = +(0.25 + Math.random() * 0.25).toFixed(2);
  state.skills.forgery = +(state.skills.forgery + skillGain).toFixed(2);
  const newQuality = Math.min(100, Math.round(45 + state.skills.forgery * 14 + Math.random() * 15));

  if (!state.license.owned || newQuality > state.license.quality) {
    state.license = { owned: true, quality: newQuality };
    log(`Forged a Fake Driver's License (${newQuality}% quality)! Forgery skill is now ${state.skills.forgery.toFixed(2)}.`);
  } else {
    log(`Practiced forgery (+${skillGain} skill, now ${state.skills.forgery.toFixed(2)}), but your existing ${state.license.quality}% ID is better.`);
  }
  gainXp(20);
  saveGame();
  render();
}

function buyVehicle(vehId) {
  const veh = GAME_DATA.vehicles.find(v => v.id === vehId);
  if (!veh) return;
  if (state.vehicle && state.vehicle.id === vehId) return log(`You already own the ${veh.name}.`);

  if (veh.price >= 4500 && !(state.license.owned && state.license.quality >= 60) && state.skills.driving < 2.0) {
    return log("Dealer refuses cash without a believable Driver's License (60%+ quality) or Driving 2.0+.");
  }
  if (state.cash < veh.price) return log(`Need $${veh.price.toLocaleString()} for the ${veh.name}.`);

  state.cash -= veh.price;
  state.vehicle = { ...veh };
  state.skills.driving = +(state.skills.driving + 0.35).toFixed(2);
  log(`Bought ${veh.name}! (+${veh.speedBonus} Escape Speed, +${Math.round(veh.escapeBonus * 100)}% Flee Odds)`);
  saveGame();
  render();
}

// --- CRIMES ---
function getCrimeSkill(crimeId) {
  if (!state.crimeProgress[crimeId]) {
    state.crimeProgress[crimeId] = { level: 1, xp: 0, xpNext: 40 };
  }
  return state.crimeProgress[crimeId];
}

function gainCrimeSkillXp(crime, amount) {
  const prog = getCrimeSkill(crime.id);
  prog.xp += Math.round(amount);
  while (prog.xp >= prog.xpNext) {
    prog.xp -= prog.xpNext;
    prog.level++;
    prog.xpNext = Math.floor(prog.xpNext * 1.35);
    log(`CRIME MASTERY! ${crime.name} reached Skill Level ${prog.level}!`);
  }
}

function getCrimeEnergyCost(c) {
  const lvl = getCrimeSkill(c.id).level;
  if (c.id === "pickpocket_stranger" && lvl >= 10) return Math.max(5, c.energy - 2);
  return c.energy;
}

function runPickpocketStranger(c) {
  const prog = getCrimeSkill(c.id);
  const statBonus = (state.stats.dex + state.stats.spd) * 0.0022 + (prog.level - 1) * 0.006;
  const payoutMult = 1 + (prog.level - 1) * 0.025;

  // 5% chance the target is undercover or off-duty law enforcement
  if (Math.random() < 0.05) {
    const isUndercover = Math.random() < 0.5;
    const copTitle = isUndercover ? "an Undercover Cop" : "an Off-Duty Detective";
    const perkBonus = prog.level >= 3 ? 0.25 : 0;
    const escapeChance = Math.min(0.75, 0.20 + statBonus + perkBonus);

    if (Math.random() < escapeChance) {
      gainXp(c.xp + 10);
      gainCrimeSkillXp(c, 20);
      log(`CLOSE CALL! You reached into the pocket of ${copTitle}, spotted the badge, and slipped into the crowd (+${c.xp + 10} XP).`);
    } else {
      state.hp = Math.max(1, state.hp - 24);
      gainCrimeSkillXp(c, 5);
      sendToHospital(28, `BUSTED! Your mark was ${copTitle}—took a baton beating before booking (-24 HP).`);
      return;
    }
    saveGame();
    render();
    return;
  }

  const availableMarks = GAME_DATA.pickpocketMarks.filter(m => (m.minCrimeLvl || 1) <= prog.level);
  const mark = availableMarks[Math.floor(Math.random() * availableMarks.length)];
  const chance = Math.min(0.96, Math.max(0.15, c.baseChance + mark.mod + statBonus));

  if (Math.random() < chance) {
    const rawPayout = Math.floor(Math.random() * (mark.maxCash - mark.minCash + 1)) + mark.minCash;
    const payout = Math.round(rawPayout * payoutMult);
    state.cash += payout;
    gainXp(c.xp);
    gainCrimeSkillXp(c, 15);

    const dropMult = prog.level >= 10 ? 2 : 1;
    let bonusNote = "";
    if (mark.itemDrop && Math.random() < 0.20 * dropMult) {
      const item = GAME_DATA.shopItems.find(i => i.id === mark.itemDrop);
      if (item) {
        state.inventory.push({ ...item, uid: ++uidCounter });
        bonusNote = ` + lifted a ${item.name}!`;
      }
    } else if (mark.ammoDrop && Math.random() < 0.25 * dropMult) {
      state.ammo += mark.ammoDrop;
      bonusNote = ` + swiped ${mark.ammoDrop} loose 9mm rounds!`;
    }

    log(`Pickpocketed a ${mark.label} for $${payout} (+${c.xp} XP)${bonusNote}`);
  } else {
    state.hp = Math.max(1, state.hp - mark.failDmg);
    gainCrimeSkillXp(c, 4);
    sendToHospital(mark.hosp, `Tried to pickpocket a ${mark.label}—they ${mark.failMsg} (-${mark.failDmg} HP).`);
    return;
  }

  saveGame();
  render();
}

function commitCrime(crimeId) {
  if (state.hospitalRemaining > 0) return log("Can't do crimes from a hospital bed.");
  if (state.combat) return log("You're in the middle of a fight!");
  if (state.workout || state.rangeSession) return log("Finish or stop your active session first.");

  const c = GAME_DATA.crimes.find(x => x.id === crimeId);
  const energyCost = getCrimeEnergyCost(c);
  if (state.energy < energyCost) return log(`Not enough energy (need ${energyCost}). Eat something or rest.`);

  state.energy -= energyCost;

  if (c.type === "procedural_pickpocket") {
    return runPickpocketStranger(c);
  }

  const prog = getCrimeSkill(c.id);
  const statBonus = (state.stats.dex + state.stats.spd) * 0.002 + (prog.level - 1) * 0.006;
  const vehicleBonus = state.vehicle && (c.id === "boost" || c.id === "vault") ? state.vehicle.escapeBonus * 0.4 : 0;
  const chance = Math.min(0.95, c.baseChance + statBonus + vehicleBonus);

  if (Math.random() < chance) {
    const rawPayout = Math.floor(Math.random() * (c.maxCash - c.minCash + 1)) + c.minCash;
    const payout = Math.round(rawPayout * (1 + (prog.level - 1) * 0.025));
    state.cash += payout;
    if (c.id === "boost" || state.vehicle) {
      state.skills.driving = +(state.skills.driving + 0.08).toFixed(2);
    }
    gainXp(c.xp);
    gainCrimeSkillXp(c, 18);
    log(`Success! ${c.name} netted $${payout} and ${c.xp} XP.`);
  } else {
    state.hp = Math.max(1, state.hp - c.failDmg);
    gainCrimeSkillXp(c, 5);
    sendToHospital(c.hospitalSec, `Busted during ${c.name} (-${c.failDmg} HP).`);
    return;
  }
  saveGame();
  render();
}

// --- TURN-BASED COMBAT ---
function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function rollEnemyLoadout(tierId, lvl) {
  const scale = 1 + (lvl - 1) * 0.15;

  if (tierId === "weak") {
    // 80% Fists, 20% weak melee, no armor
    const hasWeapon = Math.random() < 0.20;
    const weapon = hasWeapon
      ? { name: Math.random() < 0.5 ? "Rusty Pipe" : "Pocket Knife", bonus: Math.round(5 * scale), isFirearm: false }
      : { name: "Fists", bonus: 0, isFirearm: false };
    return { weapon, armor: { name: "Hoodie", bonus: 0 } };
  }

  if (tierId === "medium") {
    // 90% melee / 10% zip gun, 35% chance of light armor
    const isGun = Math.random() < 0.10;
    const weapon = isGun
      ? { name: "Snub .38", bonus: Math.round(14 * scale), isFirearm: true }
      : { name: Math.random() < 0.5 ? "Aluminum Bat" : "Tire Iron", bonus: Math.round(11 * scale), isFirearm: false };

    const hasArmor = Math.random() < 0.35;
    const armor = hasArmor
      ? { name: "Padded Jacket", bonus: Math.round(10 * scale) }
      : { name: "Street Clothes", bonus: 0 };
    return { weapon, armor };
  }

  // Dangerous: 55% firearm / 45% heavy melee, 75% chance of heavy armor
  const isGun = Math.random() < 0.55;
  const weapon = isGun
    ? { name: Math.random() < 0.5 ? "9mm Pistol" : "Sawed-Off Shotgun", bonus: Math.round(24 * scale), isFirearm: true }
    : { name: Math.random() < 0.5 ? "Steel Crowbar" : "Machete", bonus: Math.round(21 * scale), isFirearm: false };

  const hasArmor = Math.random() < 0.75;
  const armor = hasArmor
    ? { name: Math.random() < 0.5 ? "Kevlar Vest" : "Tactical Rig", bonus: Math.round(22 * scale) }
    : { name: "Leather Coat", bonus: Math.round(6 * scale) };
  return { weapon, armor };
}

function generateEncounter(tierId) {
  const tier = GAME_DATA.encounterTiers.find(t => t.id === tierId) || GAME_DATA.encounterTiers[0];
  const lvl = state.level;

  const avgPlayerStat = (state.stats.str + state.stats.end + state.stats.spd + state.stats.dex) / 4;
  const baseStat = Math.max(9 + (lvl - 1) * 4.5, avgPlayerStat * 0.85);

  const tierRoll = randRange(tier.statMult[0], tier.statMult[1]);
  const rollStat = () => Math.max(5, Math.round(baseStat * tierRoll * randRange(0.88, 1.12)));

  const baseHp = 85 + (lvl - 1) * 28 + Math.max(0, avgPlayerStat - 10) * 3;
  const hp = Math.round(baseHp * randRange(tier.hpMult[0], tier.hpMult[1]));
  const name = tier.names[Math.floor(Math.random() * tier.names.length)];
  const loadout = rollEnemyLoadout(tier.id, lvl);

  const rewardScale = 1 + (lvl - 1) * 0.32;
  return {
    id: tier.id,
    name: `${name} (Lvl ${lvl})`,
    str: rollStat(),
    end: rollStat(),
    spd: rollStat(),
    dex: rollStat(),
    weapon: loadout.weapon,
    armor: loadout.armor,
    hp,
    minCash: Math.round(tier.cashBase[0] * rewardScale),
    maxCash: Math.round(tier.cashBase[1] * rewardScale),
    xp: Math.round(tier.xpBase * (1 + (lvl - 1) * 0.25))
  };
}

function startCombat(tierId) {
  if (state.hospitalRemaining > 0) return log("Recover in the hospital first.");
  if (state.workout || state.rangeSession) return log("Stop your active training session first.");
  if (state.combat) return log("Already in a fight!");
  if (state.energy < 20) return log("Need 20 Energy to pick a fight.");

  state.energy -= 20;
  const enemy = generateEncounter(tierId);
  const playerFirst = state.stats.spd >= enemy.spd;

  state.combat = {
    enemy,
    enemyHp: enemy.hp,
    enemyMaxHp: enemy.hp,
    playerTurn: playerFirst,
    busy: !playerFirst,
    feed: []
  };

  if (playerFirst) {
    addCombatFeed(`Your Speed (${state.stats.spd.toFixed(1)}) beats ${enemy.name} (${enemy.spd}). You strike first!`);
  } else {
    addCombatFeed(`${enemy.name}'s Speed (${enemy.spd}) beats yours (${state.stats.spd.toFixed(1)})! They attack first!`);
    setTimeout(enemyTurn, 700);
  }
  render();
}

function addCombatFeed(msg) {
  if (!state.combat) return;
  state.combat.feed.unshift(msg);
  if (state.combat.feed.length > 20) state.combat.feed.pop();
}

function tryRollEnemyDrop(enemy) {
  const dropChance = enemy.id === "dangerous" ? 0.15 : enemy.id === "medium" ? 0.10 : 0.06;

  // Chance to salvage spare rounds if they fought with a firearm
  if (enemy.weapon && enemy.weapon.isFirearm && Math.random() < 0.25) {
    const rounds = Math.floor(Math.random() * 6) + 3;
    state.ammo += rounds;
    log(`Looted +${rounds} spare rounds from ${enemy.name}'s firearm!`);
  }

  if (Math.random() > dropChance) return;

  // Build pool of actual gear they used in battle (excluding Fists / basic clothes)
  const pool = [];
  if (enemy.weapon && enemy.weapon.bonus > 0) {
    pool.push({
      id: `drop_${enemy.weapon.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
      name: enemy.weapon.name,
      type: "weapon",
      weaponClass: enemy.weapon.isFirearm ? "firearm" : "melee",
      ammoCost: enemy.weapon.isFirearm ? 1 : 0,
      bonus: enemy.weapon.bonus,
      desc: enemy.weapon.isFirearm
        ? `+${enemy.weapon.bonus} Firearm Dmg (1 Ammo/shot). Looted from battle.`
        : `+${enemy.weapon.bonus} Melee Dmg. Looted from battle.`
    });
  }
  if (enemy.armor && enemy.armor.bonus > 0) {
    pool.push({
      id: `drop_${enemy.armor.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
      name: enemy.armor.name,
      type: "armor",
      bonus: enemy.armor.bonus,
      desc: `+${enemy.armor.bonus} Damage Reduction. Looted from battle.`
    });
  }

  if (pool.length === 0) return;
  const dropped = pool[Math.floor(Math.random() * pool.length)];
  state.inventory.push({ ...dropped, uid: ++uidCounter });
  log(`RARE DROP! Salvaged ${dropped.name} (+${dropped.bonus}) off ${enemy.name}!`);
}

function playerAttack(mode) {
  const c = state.combat;
  if (!c || !c.playerTurn || c.busy) return;

  if (mode === "flee") {
    const vehicleEscape = state.vehicle ? state.vehicle.escapeBonus : 0;
    const fleeChance = Math.min(0.95, Math.max(0.25, 0.5 + (state.stats.spd - c.enemy.spd) * 0.02 + vehicleEscape));
    if (Math.random() < fleeChance) {
      log(`Fled from ${c.enemy.name}!`);
      state.combat = null;
      saveGame();
      render();
      return;
    } else {
      addCombatFeed(`Failed to escape ${c.enemy.name}!`);
      c.playerTurn = false;
      c.busy = true;
      render();
      setTimeout(enemyTurn, 650);
      return;
    }
  }

  const isHeavy = mode === "heavy";
  const baseAcc = isHeavy ? 0.70 : 0.94;
  const hitChance = Math.min(0.98, Math.max(0.35, baseAcc + (state.stats.dex - c.enemy.dex) * 0.01));

  const weapon = state.equipped.weapon;
  const isFirearm = weapon && weapon.weaponClass === "firearm";
  const ammoNeeded = isFirearm ? (weapon.ammoCost || 1) : 0;
  const hasAmmo = !isFirearm || state.ammo >= ammoNeeded;

  if (isFirearm && hasAmmo) {
    state.ammo -= ammoNeeded;
  }

  if (Math.random() <= hitChance) {
    let weaponBonus = weapon ? weapon.bonus : 0;
    let attackLabel = isHeavy ? "Heavy Swing" : "Quick Strike";

    if (isFirearm && !hasAmmo) {
      weaponBonus = 4;
      attackLabel = "Dry Pistol-Whip (Out of Ammo!)";
    } else if (isFirearm) {
      attackLabel = isHeavy ? "Aimed Double-Tap" : "9mm Snap Shot";
    }

    const marksmanshipMult = (isFirearm && hasAmmo) ? 1 + (state.skills.marksmanship - 1) * 0.08 : 1;
    const rawDmg = ((state.stats.str * (isHeavy ? 1.5 : 1.0)) + weaponBonus) * marksmanshipMult;
    const enemyArmor = c.enemy.armor ? c.enemy.armor.bonus : 0;
    const enemyDefense = c.enemy.end * 0.35 + enemyArmor * 0.45;
    const mitigated = Math.max(3, Math.round((rawDmg - enemyDefense) * (0.9 + Math.random() * 0.2)));

  c.enemyHp = Math.max(0, c.enemyHp - mitigated);
    addCombatFeed(`You land a ${attackLabel} for ${mitigated} dmg!`);
  } else {
    addCombatFeed(isFirearm && hasAmmo ? `Your shot missed ${c.enemy.name}!` : `You swung at ${c.enemy.name} and missed!`);
  }

  if (c.enemyHp <= 0) {
    const loot = Math.floor(Math.random() * (c.enemy.maxCash - c.enemy.minCash + 1)) + c.enemy.minCash;
    state.cash += loot;
    gainXp(c.enemy.xp);
    log(`Knocked out ${c.enemy.name}! Mugged $${loot} and gained ${c.enemy.xp} XP.`);
    tryRollEnemyDrop(c.enemy);
    state.combat = null;
    saveGame();
    render();
    return;
  }

  c.playerTurn = false;
  c.busy = true;
  render();
  setTimeout(enemyTurn, 650);
}

function enemyTurn() {
  const c = state.combat;
  if (!c) return;

  const hitChance = Math.min(0.95, Math.max(0.30, 0.85 + (c.enemy.dex - state.stats.dex) * 0.01));
    if (Math.random() <= hitChance) {
    const armorBonus = state.equipped.armor ? state.equipped.armor.bonus : 0;
    const vehicleArmor = state.vehicle && state.vehicle.armorBonus ? state.vehicle.armorBonus : 0;
    const defense = state.stats.end * 0.35 + (armorBonus + vehicleArmor) * 0.45;
    const enemyWeapon = c.enemy.weapon || { name: "Fists", bonus: 0, isFirearm: false };
    const enemyAtk = c.enemy.str + enemyWeapon.bonus;
    const dmg = Math.max(3, Math.round((enemyAtk - defense) * (0.9 + Math.random() * 0.25)));

    state.hp = Math.max(0, state.hp - dmg);
    const hitVerb = enemyWeapon.isFirearm ? `shoots you with a ${enemyWeapon.name}` : `strikes you with ${enemyWeapon.name}`;
    addCombatFeed(`${c.enemy.name} ${hitVerb} for ${dmg} dmg!`);
  } else {
    addCombatFeed(`You dodged ${c.enemy.name}'s attack!`);
  }

  if (state.hp <= 0) {
    state.hp = 1;
    sendToHospital(25, `Knocked out by ${c.enemy.name}.`);
    return;
  }

  c.playerTurn = true;
  c.busy = false;
  render();
}

// --- SHOP & INVENTORY ---
function buyItem(itemId) {
  const item = GAME_DATA.shopItems.find(i => i.id === itemId);
  if (state.cash < item.price) return log("Not enough cash.");
  state.cash -= item.price;
  state.inventory.push({ ...item, uid: ++uidCounter });
  log(`Bought ${item.name} for $${item.price}.`);
  saveGame();
  render();
}

function useItem(uid) {
  const idx = state.inventory.findIndex(i => i.uid === uid);
  if (idx === -1) return;
  const item = state.inventory[idx];

  if (item.type === "food") {
    state.energy = Math.min(state.maxEnergy, state.energy + item.energyRestore);
    state.hp = Math.min(state.maxHp, Math.max(1, state.hp + item.hpRestore));
    state.inventory.splice(idx, 1);
    log(`Consumed ${item.name} (${item.energyRestore >= 0 ? "+" : ""}${item.energyRestore} Energy, ${item.hpRestore >= 0 ? "+" : ""}${item.hpRestore} HP).`);
  } else if (item.type === "ammo") {
    state.ammo += item.rounds;
    state.inventory.splice(idx, 1);
    log(`Loaded +${item.rounds} rounds (Total Ammo: ${state.ammo}).`);
  } else if (item.type === "material") {
    return log("Use this at the Forgery Desk inside City -> Housing (requires Suburban Garage+).");
  } else if (item.type === "weapon" || item.type === "armor") {
    state.equipped[item.type] = item;
    log(`Equipped ${item.name}.`);
  }
  saveGame();
  render();
}

// --- REAL-TIME TICK LOOP (100ms) ---
let autoSaveCounter = 0;

setInterval(() => {
  const dt = 0.1;
  const prop = getCurrentProperty();

  if (state.hospitalRemaining > 0) {
    state.hospitalRemaining = Math.max(0, state.hospitalRemaining - dt);
    if (state.hospitalRemaining === 0) {
      state.hp = Math.max(state.hp, Math.floor(state.maxHp * 0.5));
      log("Discharged from the hospital.");
      saveGame();
    }
  }

  if (!state.workout && !state.rangeSession && !state.combat && state.energy < state.maxEnergy) {
    state.energy = Math.min(state.maxEnergy, state.energy + prop.energyRegen * dt);
  }
  if (state.hospitalRemaining === 0 && !state.combat && state.hp < state.maxHp) {
    state.hp = Math.min(state.maxHp, state.hp + prop.hpRegen * dt);
  }

  if (state.workout) {
    const w = state.workout;
    const eq = w.eq;
    const metrics = calcWorkoutMetrics(eq, w.settingVal);
    state.energy = Math.max(0, state.energy - metrics.drainPerSec * dt);

    if (state.energy <= 0) {
      log(`Out of energy—stopped ${eq.name} after ${w.completedReps}/${w.totalReps} reps.`);
      state.workout = null;
      saveGame();
      render();
      return;
    }

    const fatigueFactor = state.energy < 30 ? 1.45 : 1.0;
    w.isStraining = metrics.isStraining || (state.energy < 20 && metrics.drainPerSec > 2.5);

    if (w.isStraining) {
      const strainRate = (14 + metrics.overloadRatio * 35) * fatigueFactor;
      w.strainAccum = Math.min(100, w.strainAccum + strainRate * dt);
      if (w.strainAccum > 25 && Math.random() < (w.strainAccum / 100) * 0.45 * dt) {
        state.hp = Math.max(1, state.hp - 22);
        sendToHospital(20, `STRAIN INJURY! Pushed ${eq.name} (${w.settingVal} ${eq.unit}) too hard (-22 HP).`);
        return;
      }
    } else {
      w.strainAccum = Math.max(0, w.strainAccum - 15 * dt);
    }

    w.repProgress += dt;
    if (w.repProgress >= eq.secPerRep) {
      w.repProgress -= eq.secPerRep;
      w.completedReps++;
      state.stats[eq.stat] = +(state.stats[eq.stat] + metrics.gainPerRep).toFixed(2);
      if (w.completedReps >= w.totalReps) {
        log(`Finished ${w.totalReps} reps on ${eq.name}! ${eq.stat.toUpperCase()} is now ${state.stats[eq.stat].toFixed(1)}.`);
        state.workout = null;
        saveGame();
        render();
        return;
      }
    }
  }

  if (state.rangeSession) {
    const r = state.rangeSession;
    const drill = r.drill;
    const metrics = calcRangeMetrics(drill, r.settingVal);
    state.energy = Math.max(0, state.energy - metrics.drainPerSec * dt);

    if (state.energy <= 0) {
      log(`Out of energy—stopped ${drill.name} after ${r.completedReps}/${r.totalReps} targets.`);
      state.rangeSession = null;
      saveGame();
      render();
      return;
    }

    r.isStraining = metrics.isStraining;
    if (r.isStraining) {
      r.recoilStrain = Math.min(100, r.recoilStrain + (16 + metrics.overloadRatio * 32) * dt);
      if (r.recoilStrain > 30 && Math.random() < (r.recoilStrain / 100) * 0.35 * dt) {
        state.hp = Math.max(1, state.hp - 18);
        sendToHospital(18, `RANGE ACCIDENT! Slide bite / ricochet during ${drill.name} (-18 HP).`);
        return;
      }
    } else {
      r.recoilStrain = Math.max(0, r.recoilStrain - 15 * dt);
    }

    r.repProgress += dt;
    if (r.repProgress >= drill.secPerRep) {
      if (state.ammo < drill.ammoPerRep) {
        log(`Click! Out of ammo during ${drill.name} (${r.completedReps}/${r.totalReps} targets).`);
        state.rangeSession = null;
        saveGame();
        render();
        return;
      }
      state.ammo -= drill.ammoPerRep;
      r.repProgress -= drill.secPerRep;
      r.completedReps++;
      state.skills.marksmanship = +(state.skills.marksmanship + metrics.gainPerRep).toFixed(2);
      state.stats.dex = +(state.stats.dex + 0.04).toFixed(2);
      if (r.completedReps >= r.totalReps) {
        log(`Finished ${drill.name}! Marksmanship is now ${state.skills.marksmanship.toFixed(2)}.`);
        state.rangeSession = null;
        saveGame();
        render();
          return;
      }
      render();
    }
  }

  autoSaveCounter++;
  if (autoSaveCounter >= 50) {
    autoSaveCounter = 0;
    saveGame();
  }

  updateBarsOnly();
}, 100);