# Changelog

All notable changes to **GRIND // Single-Player Crime RPG** are documented in this file.

## [v0.0.20] - 2026-12-06

### Added
- **Save System & Offline Recovery (`game.js`, `ui.js`):** Added `localStorage` auto-saving every 5 seconds and after major actions, offline Energy/HP/Hospital recovery calculation on load, and a Reset Save button under Housing.
- **City District Sub-Tabs (`game.js`, `ui.js`):**
  - **Gun Range:** Wired up live-fire drills (`Static Paper Targets`, `Double-Tap Drill`) with adjustable fire rate/cadence sliders, ammo consumption, recoil injury risk, and Marksmanship skill leveling.
  - **Dealership:** Wired up vehicle purchases (`Beat-Up Civic` through `Armored SUV`) providing escape speed, flee odds, armor bonuses, and Fake ID / Driving skill requirements on high-end cars.
  - **Housing & Forgery Desk:** Wired up property upgrades (`Cramped Studio` through `Bunker`) boosting regen rates and gym strain caps, plus unlocked the Forgery Desk (Suburban Garage+) to craft Fake Driver's Licenses using Blank PVC & Laminate Kits.
- **Level-Scaled Random Street Encounters (`data.js`, `game.js`, `ui.js`):** Replaced static enemies with three scaling encounter tiers (`Weak Target`, `Street Regular`, `Dangerous Heavy`) featuring randomized names, ± stat variance, tiered weapons and armor, and rare battle gear/ammo drops.
- **Procedural Pickpocket & Crime Mastery (`data.js`, `game.js`, `ui.js`):**
  - Replaced basic starter crimes with **Pickpocket Random Stranger**, dynamically rolling target archetypes (Elderly, Junkie, Postal Worker, Prostitute, Pimp, Businessman/woman, Drug Dealer) plus a 5% chance of an Undercover Cop or Off-Duty Detective.
  - Added individual **Crime Skill Leveling** (`crimeProgress`) with per-level odds/payout scaling and milestone unlocks (Level 3 Cop Escape boost, Level 6 High-Roller targets, Level 10 reduced energy cost and 2x bonus loot).

### Changed & Balanced
- **Home Gym Diminishing Returns (`game.js`):** Added a scaling divisor based on current stat levels (offset by owned property `gymCapMult`) so high stats require progressively more effort instead of scaling linearly.
- **Firearm & Inventory Mechanics (`game.js`, `ui.js`):** Equipping the `9mm Pistol` now consumes 1 round per shot in combat (falling back to a dry pistol-whip when out of ammo), and inventory buttons now display context-accurate labels (`Consume`, `Load`, `Desk Item`, `Equip`/`Equipped`).
- **UI Header (`index.html`):** Updated build badge to `TestBuild v0.0.20`.
