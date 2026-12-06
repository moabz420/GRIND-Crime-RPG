function log(msg) {
  const ul = document.getElementById("log-list");
  if (!ul) return;
  const li = document.createElement("li");
  const now = new Date();
  const time = now.toTimeString().slice(0, 8);
  li.textContent = `[${time}] ${msg}`;
  ul.prepend(li);
  if (ul.children.length > 40) ul.removeChild(ul.lastChild);
}

function setCitySubtab(subtab) {
  document.querySelectorAll("#city-subnav [data-subtab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.subtab === subtab);
  });
  document.querySelectorAll("#tab-city .city-view").forEach(view => {
    const match = view.id === `city-view-${subtab}`;
    view.classList.toggle("hidden", !match);
    view.classList.toggle("active", match);
  });
}

function renderGymCardPreview(eqId) {
  const eq = GAME_DATA.equipment.find(e => e.id === eqId);
  const val = state.equipmentSettings[eqId];
  const m = calcWorkoutMetrics(eq, val);

  const valLabel = document.getElementById(`val-${eqId}`);
  const preview = document.getElementById(`preview-${eqId}`);
  if (valLabel) valLabel.textContent = `${val} ${eq.unit}`;
  if (preview) {
    preview.innerHTML = `
      <span>-${m.drainPerSec} E/s | +${m.gainPerRep} ${eq.stat.toUpperCase()}/rep</span>
      <span class="${m.isStraining ? "warn-text" : "safe-text"}">
        ${m.isStraining ? "HIGH STRAIN RISK" : "Safe Pace"}
      </span>
    `;
  }
}

function renderRangeCardPreview(drillId) {
  const drill = GAME_DATA.rangeDrills.find(d => d.id === drillId);
  const val = state.rangeSettings[drillId];
  const m = calcRangeMetrics(drill, val);

  const valLabel = document.getElementById(`range-val-${drillId}`);
  const preview = document.getElementById(`range-preview-${drillId}`);
  if (valLabel) valLabel.textContent = `${val} ${drill.unit}`;
  if (preview) {
    preview.innerHTML = `
      <span>-${m.drainPerSec} E/s | +${m.gainPerRep} Skill/target (${drill.ammoPerRep} ammo)</span>
      <span class="${m.isStraining ? "warn-text" : "safe-text"}">
        ${m.isStraining ? "HIGH RECOIL RISK" : "Controlled"}
      </span>
    `;
  }
}

function updateBarsOnly() {
  document.getElementById("cash").textContent = `$${state.cash.toLocaleString()}`;
  document.getElementById("level").textContent = state.level;
  document.getElementById("xp").textContent = state.xp;
  document.getElementById("xp-next").textContent = state.xpNext;

  document.getElementById("hp-text").textContent = `${Math.floor(state.hp)}/${state.maxHp}`;
  document.getElementById("hp-bar").style.width = `${(state.hp / state.maxHp) * 100}%`;

  document.getElementById("energy-text").textContent = `${Math.floor(state.energy)}/${state.maxEnergy}`;
  const energyFill = document.getElementById("energy-bar");
  const energyWrap = document.getElementById("energy-bar-wrap");
  const strainBadge = document.getElementById("strain-badge");
  energyFill.style.width = `${(state.energy / state.maxEnergy) * 100}%`;

  const straining = (state.workout && state.workout.isStraining) || (state.rangeSession && state.rangeSession.isStraining);
  energyFill.classList.toggle("straining", !!straining);
  energyWrap.classList.toggle("straining-border", !!straining);
  strainBadge.classList.toggle("hidden", !straining);

  document.getElementById("stat-str").textContent = state.stats.str.toFixed(1);
  document.getElementById("stat-end").textContent = state.stats.end.toFixed(1);
  document.getElementById("stat-spd").textContent = state.stats.spd.toFixed(1);
  document.getElementById("stat-dex").textContent = state.stats.dex.toFixed(1);

  const banner = document.getElementById("status-banner");
  if (state.hospitalRemaining > 0) {
    banner.classList.remove("hidden");
    banner.innerHTML = `<span>IN HOSPITAL — Recovering (${state.hospitalRemaining.toFixed(1)}s left)</span>`;
  } else {
    banner.classList.add("hidden");
  }

  const wBox = document.getElementById("active-workout");
  if (state.workout) {
    wBox.classList.remove("hidden");
    const pct = ((state.workout.completedReps + state.workout.repProgress / state.workout.eq.secPerRep) / state.workout.totalReps) * 100;
    document.getElementById("workout-title").textContent = `${state.workout.eq.name} (${state.workout.settingVal} ${state.workout.eq.unit})`;
    document.getElementById("workout-sub").textContent = `Rep ${state.workout.completedReps} / ${state.workout.totalReps}`;
    document.getElementById("workout-bar").style.width = `${Math.min(100, pct)}%`;

    const meter = document.getElementById("strain-meter-text");
    meter.textContent = `Strain Risk: ${Math.floor(state.workout.strainAccum)}%`;
    meter.classList.toggle("danger", state.workout.isStraining);
  } else {
    wBox.classList.add("hidden");
  }
}

function render() {
  updateBarsOnly();

  // --- GYM ---
  document.getElementById("gym-list").innerHTML = GAME_DATA.equipment.map(eq => {
    const val = state.equipmentSettings[eq.id];
    return `
      <div class="item-card">
        <div>
          <h4>${eq.name} (${eq.stat.toUpperCase()})</h4>
          <p>${eq.desc}</p>
          <div class="intensity-box">
            <label>
              <span>${eq.settingLabel}:</span>
              <strong id="val-${eq.id}">${val} ${eq.unit}</strong>
            </label>
            <input type="range" min="${eq.minVal}" max="${eq.maxVal}" step="${eq.step}" value="${val}"
              oninput="updateSetting('${eq.id}', this.value)" />
            <div id="preview-${eq.id}" class="rate-preview"></div>
          </div>
        </div>
        <button type="button" class="btn" onclick="startWorkout('${eq.id}')">Start Set</button>
      </div>
    `;
  }).join("");

  GAME_DATA.equipment.forEach(eq => renderGymCardPreview(eq.id));

  // --- CRIMES ---
  const crimeCardHtml = GAME_DATA.crimes.map(c => {
    const prog = getCrimeSkill(c.id);
    const energyCost = getCrimeEnergyCost(c);
    const statBonus = (state.stats.dex + state.stats.spd) * 0.002 + (prog.level - 1) * 0.006;
    const vehicleBonus = state.vehicle && (c.id === "boost" || c.id === "vault") ? state.vehicle.escapeBonus * 0.4 : 0;
    const liveOdds = Math.round(Math.min(0.95, c.baseChance + statBonus + vehicleBonus) * 100);

    let perkHint = `+${Math.round((prog.level - 1) * 2.5)}% Payout`;
    if (c.id === "pickpocket_stranger") {
      if (prog.level < 3) perkHint = "Next Unlock (Lvl 3): +25% Cop Escape";
      else if (prog.level < 6) perkHint = "Next Unlock (Lvl 6): High-Roller Marks";
      else if (prog.level < 10) perkHint = "Next Unlock (Lvl 10): -2 Energy & 2x Loot";
      else perkHint = "Max Perks Active (-2 E, 2x Loot, High-Rollers)";
    }

    return `
      <div class="item-card">
        <div>
          <h4>${c.name} <small>(Skill Lvl ${prog.level} — ${prog.xp}/${prog.xpNext} XP)</small></h4>
          <p>${c.type === "procedural_pickpocket" ? "Payout: Varies by Target (5% Cop Risk)" : `Payout: $${c.minCash}–$${c.maxCash}`} | +${c.xp} XP</p>
          <p><small>Energy: ${energyCost} | Odds: <strong>${liveOdds}%</strong> | ${perkHint}</small></p>
        </div>
        <button type="button" class="btn" onclick="commitCrime('${c.id}')">Attempt (-${energyCost} E)</button>
      </div>
    `;
  }).join("");

  const crimeList = document.getElementById("crime-list");
  if (crimeList) crimeList.innerHTML = crimeCardHtml;
  const cityCrimeList = document.getElementById("city-crime-list");
  if (cityCrimeList) cityCrimeList.innerHTML = crimeCardHtml;

  // --- GUN RANGE (CITY SUBTAB) ---
  const rangeList = document.getElementById("range-drill-list");
  if (rangeList) {
    const activeDrillHtml = state.rangeSession ? `
      <div class="item-card" style="border-color: var(--accent, #e63946);">
        <div>
          <h4>Active Drill: ${state.rangeSession.drill.name}</h4>
          <p>Target ${state.rangeSession.completedReps} / ${state.rangeSession.totalReps} | Recoil Risk: ${Math.floor(state.rangeSession.recoilStrain)}%</p>
        </div>
        <button type="button" class="btn danger" onclick="stopRangeDrill()">Stop Drill</button>
      </div>
    ` : "";

    rangeList.innerHTML = `
      <div class="item-card">
        <div>
          <h4>Range Status</h4>
          <p>Marksmanship: <strong>${state.skills.marksmanship.toFixed(2)}</strong> | Ammo Reserve: <strong>${state.ammo} rds</strong></p>
        </div>
      </div>
      ${activeDrillHtml}
      ${GAME_DATA.rangeDrills.map(d => {
        const val = state.rangeSettings[d.id];
        return `
          <div class="item-card">
            <div>
              <h4>${d.name}</h4>
              <p>${d.desc}</p>
              <div class="intensity-box">
                <label>
                  <span>${d.settingLabel}:</span>
                  <strong id="range-val-${d.id}">${val} ${d.unit}</strong>
                </label>
                <input type="range" min="${d.minVal}" max="${d.maxVal}" step="${d.step}" value="${val}"
                  oninput="updateRangeSetting('${d.id}', this.value)" />
                <div id="range-preview-${d.id}" class="rate-preview"></div>
              </div>
            </div>
            <button type="button" class="btn" onclick="startRangeDrill('${d.id}')">Start Drill</button>
          </div>
        `;
      }).join("")}
    `;
    GAME_DATA.rangeDrills.forEach(d => renderRangeCardPreview(d.id));
  }
  // --- DEALERSHIP (CITY SUBTAB) ---
  const dealerPanel = document.getElementById("dealership-panel");
  if (dealerPanel) {
    const currentRide = state.vehicle
      ? `${state.vehicle.name} (+${state.vehicle.speedBonus} Escape SPD, +${Math.round(state.vehicle.escapeBonus * 100)}% Flee${state.vehicle.armorBonus ? `, +${state.vehicle.armorBonus} Armor` : ""})`
      : "On Foot (No Vehicle)";

    dealerPanel.innerHTML = `
      <h3>Used & Custom Dealership</h3>
      <p class="hint">Current Ride: <strong>${currentRide}</strong> | Driving Skill: <strong>${state.skills.driving.toFixed(2)}</strong></p>
      <div class="grid-list" style="margin-top: 10px;">
        ${GAME_DATA.vehicles.map(v => {
          const owned = state.vehicle && state.vehicle.id === v.id;
          return `
            <div class="item-card">
              <div>
                <h4>${v.name} — $${v.price.toLocaleString()}</h4>
                <p>${v.desc}</p>
                <p><small>+${v.speedBonus} Speed | +${Math.round(v.escapeBonus * 100)}% Flee${v.armorBonus ? ` | +${v.armorBonus} Armor` : ""}${v.price >= 4500 ? " | Requires 60%+ Fake ID or Driving 2.0" : ""}</small></p>
              </div>
              <button type="button" class="btn" ${owned ? "disabled" : ""} onclick="buyVehicle('${v.id}')">
                ${owned ? "Owned" : "Buy"}
              </button>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // --- HOUSING & FORGERY DESK (CITY SUBTAB) ---
  const housingList = document.getElementById("housing-list");
  if (housingList) {
    const hasDesk = state.property !== "studio";
    const idStatus = state.license.owned ? `Forged ID (${state.license.quality}% Quality)` : "None";
    const hasKit = state.inventory.some(i => i.id === "blank_id_kit");

    const forgeryHtml = `
      <div class="item-card">
        <div>
          <h4>Forgery Desk ${hasDesk ? "(Unlocked)" : "(Locked — Requires Suburban Garage+)"}</h4>
          <p>Fake License: <strong>${idStatus}</strong> | Forgery Skill: <strong>${state.skills.forgery.toFixed(2)}</strong></p>
          <p><small>Craft or upgrade your Fake ID using a Blank PVC & Laminate Kit (-15 Energy).</small></p>
        </div>
        <button type="button" class="btn" ${(!hasDesk || !hasKit) ? "disabled" : ""} onclick="forgeLicense()">
          ${!hasDesk ? "Locked" : hasKit ? "Forge ID (-15 E)" : "Need PVC Kit"}
        </button>
      </div>
    `;

    const propsHtml = GAME_DATA.properties.map(p => {
      const owned = state.property === p.id;
      return `
        <div class="item-card">
          <div>
            <h4>${p.name} ${p.price > 0 ? `— $${p.price.toLocaleString()}` : "(Starter)"}</h4>
            <p>${p.desc}</p>
            <p><small>Regen: +${p.energyRegen} E/s, +${p.hpRegen} HP/s | Gym Strain Cap: ${Math.round(p.gymCapMult * 100)}%</small></p>
          </div>
          <button type="button" class="btn" ${owned ? "disabled" : ""} onclick="buyProperty('${p.id}')">
            ${owned ? "Current Home" : "Move In"}
          </button>
        </div>
      `;
    }).join("");

    const saveControlsHtml = `
      <div class="item-card">
        <div>
          <h4>Save Data</h4>
          <p><small>Progress auto-saves locally in your browser with offline energy/HP recovery.</small></p>
        </div>
        <button type="button" class="btn danger" onclick="resetGame()">Reset Save</button>
      </div>
    `;

    housingList.innerHTML = forgeryHtml + propsHtml + saveControlsHtml;
  }

  // --- COMBAT ---
  const arena = document.getElementById("combat-arena");
  const selectBox = document.getElementById("combat-select");

  if (state.combat) {
    arena.classList.remove("hidden");
    selectBox.classList.add("hidden");

    const c = state.combat;
    document.getElementById("enemy-name").textContent = c.enemy.name;
    const wText = c.enemy.weapon ? `${c.enemy.weapon.name} (+${c.enemy.weapon.bonus})` : "Fists";
    const aText = c.enemy.armor && c.enemy.armor.bonus > 0 ? ` | ${c.enemy.armor.name} (+${c.enemy.armor.bonus})` : "";
    document.getElementById("enemy-stats-line").textContent = `SPD: ${c.enemy.spd} | STR: ${c.enemy.str} | END: ${c.enemy.end} | DEX: ${c.enemy.dex} — Gear: ${wText}${aText}`;
    document.getElementById("enemy-hp-text").textContent = `${c.enemyHp}/${c.enemyMaxHp}`;
    document.getElementById("enemy-hp-bar").style.width = `${(c.enemyHp / c.enemyMaxHp) * 100}%`;

    const badge = document.getElementById("turn-badge");
    badge.textContent = c.playerTurn ? "YOUR TURN" : "ENEMY TURN...";
    badge.classList.toggle("enemy", !c.playerTurn);

    document.getElementById("combat-feed").innerHTML = c.feed.map(line => `<div>${line}</div>`).join("");

    const disableBtns = !c.playerTurn || c.busy;
    document.getElementById("btn-atk-quick").disabled = disableBtns;
    document.getElementById("btn-atk-heavy").disabled = disableBtns;
    document.getElementById("btn-atk-flee").disabled = disableBtns;
  } else {
    arena.classList.add("hidden");
    selectBox.classList.remove("hidden");

    const baseStat = 9 + (state.level - 1) * 3.5;
    const rewardScale = 1 + (state.level - 1) * 0.28;

    document.getElementById("enemy-list").innerHTML = GAME_DATA.encounterTiers.map(t => {
      const minS = Math.round(baseStat * t.statMult[0]);
      const maxS = Math.round(baseStat * t.statMult[1]);
      const minLoot = Math.round(t.cashBase[0] * rewardScale);
      const maxLoot = Math.round(t.cashBase[1] * rewardScale);
      const estXp = Math.round(t.xpBase * (1 + (state.level - 1) * 0.22));

      return `
        <div class="item-card">
          <div>
            <h4>${t.label} <small>(${t.threatTag})</small></h4>
            <p>Est. Stats: <strong>${minS}–${maxS}</strong> | Scales to Level ${state.level}</p>
            <p><small>Est. Loot: $${minLoot.toLocaleString()}–$${maxLoot.toLocaleString()} | +${estXp} XP</small></p>
          </div>
          <button type="button" class="btn" onclick="startCombat('${t.id}')">Hunt (-20 E)</button>
        </div>
      `;
    }).join("");
  }

  // --- SHOP ---
  document.getElementById("shop-list").innerHTML = GAME_DATA.shopItems.map(i => `
    <div class="item-card">
      <div>
        <h4>${i.name} — $${i.price}</h4>
        <p>${i.desc}</p>
      </div>
      <button type="button" class="btn" onclick="buyItem('${i.id}')">Buy</button>
    </div>
  `).join("");

  // --- INVENTORY ---
  document.getElementById("inv-count").textContent = state.inventory.length;
  const weaponLabel = state.equipped.weapon
    ? `${state.equipped.weapon.name} (+${state.equipped.weapon.bonus}${state.equipped.weapon.weaponClass === "firearm" ? ` | ${state.ammo} rds` : ""})`
    : "Fists (+0)";
  document.getElementById("eq-weapon").textContent = weaponLabel;
  document.getElementById("eq-armor").textContent = state.equipped.armor ? `${state.equipped.armor.name} (+${state.equipped.armor.bonus})` : "Hoodie (+0)";

  document.getElementById("inventory-list").innerHTML = state.inventory.length
    ? state.inventory.map(i => {
      let btnLabel = "Equip";
      if (i.type === "food") btnLabel = "Consume";
      else if (i.type === "ammo") btnLabel = "Load";
      else if (i.type === "material") btnLabel = "Desk Item";
      else if ((state.equipped.weapon && state.equipped.weapon.uid === i.uid) || (state.equipped.armor && state.equipped.armor.uid === i.uid)) {
        btnLabel = "Equipped";
      }

      return `
        <div class="item-card">
          <div>
            <h4>${i.name}</h4>
            <p>${i.desc}</p>
          </div>
          <button type="button" class="btn" onclick="useItem(${i.uid})">${btnLabel}</button>
        </div>
      `;
    }).join("")
    : `<p class="hint">Your pockets are empty.</p>`;
}

document.addEventListener("DOMContentLoaded", () => {
  loadGame();

  const navTabs = document.getElementById("nav-tabs");
  if (navTabs) {
    navTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab");
      if (!btn) return;
      document.querySelectorAll(".tab, .panel").forEach(el => el.classList.remove("active"));
      btn.classList.add("active");
      const targetPanel = document.getElementById(`tab-${btn.dataset.tab}`);
      if (targetPanel) targetPanel.classList.add("active");
    });
  }

  const citySubnav = document.getElementById("city-subnav");
  if (citySubnav) {
    citySubnav.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-subtab]");
      if (!btn) return;
      setCitySubtab(btn.dataset.subtab);
    });
  }

  document.getElementById("btn-stop-workout").addEventListener("click", stopWorkout);
  document.getElementById("btn-atk-quick").addEventListener("click", () => playerAttack("quick"));
  document.getElementById("btn-atk-heavy").addEventListener("click", () => playerAttack("heavy"));
  document.getElementById("btn-atk-flee").addEventListener("click", () => playerAttack("flee"));

  log("Home gym ready. Train Speed to strike first in turn-based street fights.");
  render();
});
