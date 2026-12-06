const GAME_DATA = {
  equipment: [
    {
      id: "bench",
      name: "Home Weight Bench",
      stat: "str",
      settingLabel: "Load Weight",
      unit: "lbs",
      minVal: 45,
      maxVal: 315,
      step: 15,
      defaultVal: 75,
      baseDrainPerSec: 1.8,
      baseGainPerRep: 0.15,
      secPerRep: 0.55,
      desc: "Add plates for raw Strength—too heavy causes muscle strain."
    },
    {
      id: "treadmill",
      name: "Treadmill",
      stat: "end",
      settingLabel: "Belt Speed",
      unit: "mph",
      minVal: 3,
      maxVal: 14,
      step: 1,
      defaultVal: 5,
      baseDrainPerSec: 1.6,
      baseGainPerRep: 0.14,
      secPerRep: 0.45,
      desc: "Crank up the pace for Endurance and a higher strain limit."
    },
    {
      id: "heavybag",
      name: "Heavy Punching Bag",
      stat: "spd",
      settingLabel: "Combo Pace",
      unit: "bpm",
      minVal: 60,
      maxVal: 200,
      step: 10,
      defaultVal: 80,
      baseDrainPerSec: 1.7,
      baseGainPerRep: 0.14,
      secPerRep: 0.4,
      desc: "Faster combos build Speed so you strike first in street fights."
    },
    {
      id: "speedbag",
      name: "Reflex Speed Bag",
      stat: "dex",
      settingLabel: "Tension",
      unit: "lvl",
      minVal: 1,
      maxVal: 10,
      step: 1,
      defaultVal: 2,
      baseDrainPerSec: 1.5,
      baseGainPerRep: 0.14,
      secPerRep: 0.35,
      desc: "Tighten tension for Dexterity, accuracy, and dodge chance."
    }
  ],

  crimes: [
    { id: "shoplift", name: "Pocket Snacks", energy: 8, baseChance: 0.88, minCash: 15, maxCash: 40, xp: 10, failDmg: 5, hospitalSec: 8 },
    { id: "pickpocket", name: "Subway Pickpocket", energy: 15, baseChance: 0.72, minCash: 55, maxCash: 130, xp: 24, failDmg: 15, hospitalSec: 15 },
    { id: "boost", name: "Boost Parked Car", energy: 28, baseChance: 0.55, minCash: 220, maxCash: 480, xp: 55, failDmg: 30, hospitalSec: 25 },
    { id: "vault", name: "Hit Jewelry Store", energy: 45, baseChance: 0.38, minCash: 700, maxCash: 1500, xp: 120, failDmg: 55, hospitalSec: 40 }
  ],

  enemies: [
    { id: "punk", name: "Alleyway Punk", str: 9, end: 8, spd: 9, dex: 9, hp: 55, minCash: 45, maxCash: 95, xp: 25 },
    { id: "bouncer", name: "Off-Duty Bouncer", str: 24, end: 22, spd: 14, dex: 15, hp: 130, minCash: 180, maxCash: 340, xp: 65 },
    { id: "enforcer", name: "Syndicate Enforcer", str: 48, end: 42, spd: 38, dex: 36, hp: 260, minCash: 550, maxCash: 1100, xp: 150 }
  ],

  shopItems: [
    { id: "soda", name: "Corner Store Cola", type: "food", price: 25, energyRestore: 20, hpRestore: 2, desc: "+20 Energy, +2 HP. Quick sugar hit." },
    { id: "burger", name: "Greasy Double Burger", type: "food", price: 65, energyRestore: 45, hpRestore: 12, desc: "+45 Energy, +12 HP. Solid fuel." },
    { id: "energy_shot", name: "Nitro Pre-Workout", type: "food", price: 140, energyRestore: 85, hpRestore: -5, desc: "+85 Energy, -5 HP. Jittery boost." },
    { id: "medkit", name: "Street First-Aid Kit", type: "food", price: 90, energyRestore: 0, hpRestore: 50, desc: "+50 HP. Patches injuries." },
    { id: "bat", name: "Aluminum Bat", type: "weapon", price: 250, bonus: 12, desc: "+12 Attack Damage." },
    { id: "crowbar", name: "Steel Crowbar", type: "weapon", price: 750, bonus: 30, desc: "+30 Attack Damage." },
    { id: "vest", name: "Kevlar Vest", type: "armor", price: 600, bonus: 25, desc: "+25 Damage Reduction." },
    { id: "ammo_box", name: "9mm Ammo Box (25 rds)", type: "ammo", price: 45, rounds: 25, desc: "+25 Ammo for firearms and range drills." },
    { id: "blank_id_kit", name: "Blank PVC & Laminate Kit", type: "material", price: 110, desc: "Materials needed to forge a Fake Driver's License." },
    { id: "pistol_9mm", name: "9mm Pistol", type: "weapon", weaponClass: "firearm", ammoCost: 1, price: 650, bonus: 22, desc: "+22 Firearm Dmg (1 Ammo/shot). Scales with Marksmanship." }
  ],

  properties: [
    { id: "studio", name: "Cramped Studio", price: 0, energyRegen: 1.5, hpRegen: 0.4, gymCapMult: 1.0, desc: "Starting room. Basic regen and standard gym limits." },
    { id: "garage", name: "Suburban Garage", price: 12000, energyRegen: 2.1, hpRegen: 0.7, gymCapMult: 1.15, desc: "Better recovery, +15% safe strain limit, and space for a Forgery Desk." },
    { id: "warehouse", name: "Warehouse Loft", price: 42000, energyRegen: 2.8, hpRegen: 1.1, gymCapMult: 1.25, desc: "High-tier recovery, +25% safe strain limit, Forgery desk and indoor tactical space." },
    { id: "bunker", name: "Bunker", price: 75000, energyRegen: 3.4, hpRegen: 1.8, gymCapMult: 1.35, desc: "Glorious home with excellent recovery, +35% safe strain limit, has all things any criminal could need"}
  ],

  rangeDrills: [
    {
      id: "static_targets",
      name: "Static Paper Targets",
      skill: "marksmanship",
      settingLabel: "Fire Rate",
      unit: "rpm",
      minVal: 20,
      maxVal: 120,
      step: 10,
      defaultVal: 30,
      baseDrainPerSec: 1.4,
      baseGainPerRep: 0.16,
      secPerRep: 0.6,
      ammoPerRep: 1,
      desc: "Controlled trigger pulls. Builds Marksmanship and steadies aim."
    },
    {
      id: "mozambique",
      name: "Double-Tap Drill",
      skill: "marksmanship",
      settingLabel: "Cadence",
      unit: "bpm",
      minVal: 40,
      maxVal: 160,
      step: 15,
      defaultVal: 55,
      baseDrainPerSec: 1.9,
      baseGainPerRep: 0.22,
      secPerRep: 0.75,
      ammoPerRep: 2,
      desc: "Two fast shots per target—high recoil risk if rushed."
    }
  ],

  vehicles: [
    { id: "civic", name: "Beat-Up Civic", price: 1200, speedBonus: 4, escapeBonus: 0.12, desc: "Reliable starter ride." },
    { id: "civic2", name: "Civic", price: 1750, speedBonus: 5, escapeBonus: 0.15, desc: "This civic is in much better shape than the Beat-up version."},
    { id: "shevron", name: "Shevron", price: 2320, speedBonus:7, escapeBonus: 0.19, desc: "Shes twice as good as any Civic."},
    { id: "coupe", name: "Jaxxy Coupe", price: 4500, speedBonus: 12, escapeBonus: 0.25, desc: "High getaway odds and street hustle speed." },
    { id: "suv", name: "Armored SUV", price: 12000, speedBonus: 8, escapeBonus: 0.20, armorBonus: 10, desc: "Heavy protection and serious presence." }
  ]
};
