# GRIND // Single-Player Crime RPG

**GRIND** is a lightweight, browser-based single-player crime and progression RPG inspired by classic text-based web games like *Torn*. Train your stats, run procedural street crimes, survive turn-based muggings, and upgrade your safehouse, vehicles, and gear—with zero servers, ads, or microtransactions.

---

## Current Features (`TestBuild v0.0.20`)

*   **Home Gym & Strain Risk:** Train **Strength**, **Endurance**, **Speed**, and **Dexterity** with adjustable equipment intensity sliders, diminishing returns at higher stat levels, and real-time muscle strain injury risk.
*   **Procedural Crimes & Crime Mastery:** Level up individual crime skills with milestone perks—starting with **Pickpocket Random Stranger**, featuring dynamically rolled street marks and a 5% undercover/off-duty cop risk.
*   **Turn-Based Street Combat:** Speed-initiative street fights against level-scaled opponents (**Weak**, **Street Regular**, **Dangerous Heavy**) carrying randomized weapons and armor, complete with rare battle gear and ammo drops.
*   **City District:**
    *   **Live-Fire Gun Range:** Run adjustable-cadence shooting drills to level **Marksmanship** and boost firearm damage.
    *   **Dealership:** Buy vehicles that boost escape speed, flee odds, and combat armor.
    *   **Housing & Forgery Desk:** Upgrade from a *Cramped Studio* up to a *Bunker* for faster Energy/HP regen, higher gym strain limits, and an unlocked Forgery Desk to craft Fake Driver's Licenses.
*   **Auto-Save & Offline Recovery:** Automatically saves progress to `localStorage` and calculates offline Energy, HP, and Hospital recovery when you return.

---

## How to Play

1.  **Play in Browser:** Enable GitHub Pages on this repository (`Settings` → `Pages` → `main` branch) to play directly at `https://github.io`.
2.  **Run Locally:** Clone or download the repository and open `index.html` in any desktop or mobile web browser—no build tools or dependencies required.

---

## Project Structure

*   `index.html` — Main layout, tabs, HUD bars, and activity log.
*   `style.css` — Dark-mode responsive UI styling.
*   `data.js` — Game configuration (gym equipment, crimes, pickpocket marks, encounter tiers, shop items, properties, range drills, and vehicles).
*   `game.js` — Core game state, combat engine, crime generators, tick loop, and `localStorage` save/load logic.
*   `ui.js` — DOM rendering, live stat/slider previews, and event listeners.
*   `CHANGELOG.md` — Version history and build notes.

---

## License

Copyright (C) 2026 Tyler Soderberg  
Co-created with various AI assistants

This program is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License as published by the Free Software Foundation**, either version 3 of the License, or (at your option) any later version. See the [LICENSE](LICENSE) file for details.
