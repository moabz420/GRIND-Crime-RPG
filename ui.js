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

function updateBarsOnly() {
  document.getElementById("cash").textContent = `$${state.cash}`;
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

  const straining = state.workout && state.workout.isStraining;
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

  const crimeCardHtml = GAME_DATA.crimes.map(c => `
    <div class="item-card">
      <div>
        <h4>${c.name}</h4>
        <p>Payout: $${c.minCash}–$${c.maxCash} | +${c.xp} XP</p>
        <p><small>Energy: ${c.energy} | Base Odds: ${Math.round(c.baseChance * 100)}%</small></p>
      </div>
      <button type="button" class="btn" onclick="commitCrime('${c.id}')">Attempt (-${c.energy} E)</button>
    </div>
  `).join("");

  const crimeList = document.getElementById("crime-list");
  if (crimeList) crimeList.innerHTML = crimeCardHtml;
  const cityCrimeList = document.getElementById("city-crime-list");
  if (cityCrimeList) cityCrimeList.innerHTML = crimeCardHtml;

  const arena = document.getElementById("combat-arena");
  const selectBox = document.getElementById("combat-select");

  if (state.combat) {
    arena.classList.remove("hidden");
    selectBox.classList.add("hidden");

    const c = state.combat;
    document.getElementById("enemy-name").textContent = c.enemy.name;
    document.getElementById("enemy-stats-line").textContent = `SPD: ${c.enemy.spd} | STR: ${c.enemy.str} | END: ${c.enemy.end} | DEX: ${c.enemy.dex}`;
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

    document.getElementById("enemy-list").innerHTML = GAME_DATA.enemies.map(e => `
      <div class="item-card">
        <div>
          <h4>${e.name}</h4>
          <p>SPD: ${e.spd} | STR: ${e.str} | HP: ${e.hp}</p>
          <p><small>Loot: $${e.minCash}–$${e.maxCash} | +${e.xp} XP</small></p>
        </div>
        <button type="button" class="btn" onclick="startCombat('${e.id}')">Fight (-20 E)</button>
      </div>
    `).join("");
  }

  document.getElementById("shop-list").innerHTML = GAME_DATA.shopItems.map(i => `
    <div class="item-card">
      <div>
        <h4>${i.name} — $${i.price}</h4>
        <p>${i.desc}</p>
      </div>
      <button type="button" class="btn" onclick="buyItem('${i.id}')">Buy</button>
    </div>
  `).join("");

  document.getElementById("inv-count").textContent = state.inventory.length;
  document.getElementById("eq-weapon").textContent = state.equipped.weapon ? `${state.equipped.weapon.name} (+${state.equipped.weapon.bonus})` : "Fists (+0)";
  document.getElementById("eq-armor").textContent = state.equipped.armor ? `${state.equipped.armor.name} (+${state.equipped.armor.bonus})` : "Hoodie (+0)";

  document.getElementById("inventory-list").innerHTML = state.inventory.length
    ? state.inventory.map(i => `
      <div class="item-card">
        <div>
          <h4>${i.name}</h4>
          <p>${i.desc}</p>
        </div>
        <button type="button" class="btn" onclick="useItem(${i.uid})">${i.type === "food" ? "Consume" : "Equip"}</button>
      </div>
    `).join("")
    : `<p class="hint">Your pockets are empty.</p>`;
}

document.addEventListener("DOMContentLoaded", () => {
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
