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
  combat: null // { enemy, enemyHp, enemyMaxHp, playerTurn, busy, feed: [] }
};

let uidCounter = 10;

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
  render();
}

// --- INTENSITY & STRAIN MATH ---
function calcWorkoutMetrics(eq, settingVal) {
  const ratio = (settingVal - eq.minVal) / (eq.maxVal - eq.minVal);
  const intensityMult = 1 + ratio * 3.8;

  const drainPerSec = +(eq.baseDrainPerSec * intensityMult).toFixed(2);
  const gainPerRep = +(eq.baseGainPerRep * (1 + ratio * 3.2)).toFixed(2);

  const prop = getCurrentProperty();
  const relevantStat = state.stats[eq.stat];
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
  render();
}

// --- CRIMES ---
function commitCrime(crimeId) {
  if (state.hospitalRemaining > 0) return log("Can't do crimes from a hospital bed.");
  if (state.combat) return log("You're in the middle of a fight!");
  if (state.workout || state.rangeSession) return log("Finish or stop your active session first.");

  const c = GAME_DATA.crimes.find(x => x.id === crimeId);
  if (state.energy < c.energy) return log(`Not enough energy (need ${c.energy}). Eat something or rest.`);

  state.energy -= c.energy;
  const statBonus = (state.stats.dex + state.stats.spd) * 0.002;
  const chance = Math.min(0.95, c.baseChance + statBonus);

  if (Math.random() < chance) {
    const payout = Math.floor(Math.random() * (c.maxCash - c.minCash + 1)) + c.minCash;
    state.cash += payout;
    gainXp(c.xp);
    log(`Success! ${c.name} netted $${payout} and ${c.xp} XP.`);
  } else {
    state.hp = Math.max(1, state.hp - c.failDmg);
    sendToHospital(c.hospitalSec, `Busted during ${c.name} (-${c.failDmg} HP).`);
  }
  render();
}

// --- TURN-BASED COMBAT (SPEED INITIATIVE) ---
function startCombat(enemyId) {
  if (state.hospitalRemaining > 0) return log("Recover in the hospital first.");
  if (state.workout || state.rangeSession) return log("Stop your active training session first.");
  if (state.combat) return log("Already in a fight!");
  if (state.energy < 20) return log("Need 20 Energy to pick a fight.");

  state.energy -= 20;
  const enemy = GAME_DATA.enemies.find(e => e.id === enemyId);

  // Higher Speed strikes first (tie goes to player)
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

function playerAttack(mode) {
  const c = state.combat;
  if (!c || !c.playerTurn || c.busy) return;

  if (mode === "flee") {
    const vehicleEscape = state.vehicle ? state.vehicle.escapeBonus : 0;
    const fleeChance = Math.min(0.95, Math.max(0.25, 0.5 + (state.stats.spd - c.enemy.spd) * 0.02 + vehicleEscape));
    if (Math.random() < fleeChance) {
      log(`Fled from ${c.enemy.name}!`);
      state.combat = null;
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

  if (Math.random() <= hitChance) {
    const weapon = state.equipped.weapon;
    const weaponBonus = weapon ? weapon.bonus : 0;
    const marksmanshipMult = weapon && weapon.weaponClass === "firearm" ? 1 + (state.skills.marksmanship - 1) * 0.08 : 1;
    const rawDmg = ((state.stats.str * (isHeavy ? 1.5 : 1.0)) + weaponBonus) * marksmanshipMult;
    const mitigated = Math.max(3, Math.round((rawDmg - c.enemy.end * 0.35) * (0.9 + Math.random() * 0.2)));

    c.enemyHp = Math.max(0, c.enemyHp - mitigated);
    addCombatFeed(`You land a ${isHeavy ? "Heavy Swing" : "Quick Strike"} for ${mitigated} dmg!`);
  } else {
    addCombatFeed(`You swung at ${c.enemy.name} and missed!`);
  }

  if (c.enemyHp <= 0) {
    const loot = Math.floor(Math.random() * (c.enemy.maxCash - c.enemy.minCash + 1)) + c.enemy.minCash;
    state.cash += loot;
    gainXp(c.enemy.xp);
    log(`Knocked out ${c.enemy.name}! Mugged $${loot} and gained ${c.enemy.xp} XP.`);
    state.combat = null;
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
    const dmg = Math.max(2, Math.round((c.enemy.str - defense) * (0.9 + Math.random() * 0.2)));

    state.hp = Math.max(0, state.hp - dmg);
    addCombatFeed(`${c.enemy.name} hits you for ${dmg} dmg!`);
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
  } else if (item.type === "weapon" || item.type === "armor") {
    state.equipped[item.type] = item;
    log(`Equipped ${item.name}.`);
  }
  render();
}

// --- REAL-TIME TICK LOOP (100ms) ---
setInterval(() => {
  const dt = 0.1;
  const prop = getCurrentProperty();

  if (state.hospitalRemaining > 0) {
    state.hospitalRemaining = Math.max(0, state.hospitalRemaining - dt);
    if (state.hospitalRemaining === 0) {
      state.hp = Math.max(state.hp, Math.floor(state.maxHp * 0.5));
      log("Discharged from the hospital.");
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
      render();
      return;
    }

    const fatigueFactor = state.energy < 30 ? 1.45 : 1.0;
    w.isStraining = metrics.isStraining || (state.energy < 20 && metrics.drainPerSec > 2.5);

    if (w.isStraining) {
      const strainRate = (14 + metrics.overloadRatio * 35) * fatigueFactor;
      w.strainAccum = Math.min(100, w.strainAccum + strainRate * dt);

      if (w.strainAccum > 25) {
        const tearChancePerSec = (w.strainAccum / 100) * 0.45;
        if (Math.random() < tearChancePerSec * dt) {
          const dmg = 22;
          state.hp = Math.max(1, state.hp - dmg);
          sendToHospital(20, `STRAIN INJURY! Pushed ${eq.name} (${w.settingVal} ${eq.unit}) too hard (-${dmg} HP).`);
          return;
        }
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
        render();
        return;
      }
    }
  }

  updateBarsOnly();
}, 100);
