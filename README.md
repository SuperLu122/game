# Glimmerwatch

**Hold the light. Outlast the night.**

Glimmerwatch is a lantern-themed tower-defense roguelite built for a **trackpad**: one finger to move, one tap to click. Shadows crawl along a woodland road toward your Lantern. Build and upgrade enchanted lanterns to banish them, pick a Blessing every five waves, and spend the Embers you earn at the Hearth on permanent upgrades. Four roads, thirty nights each, endless mode, and six "Moon" difficulties give it plenty of replay.

**Play it:** https://superlu122.github.io/game/

## How to play

1. Shadows march along the road toward your **Lantern** (bottom right area). If they reach it you lose hearts. Lose them all and the night is lost.
2. Pick a lantern in the right-hand panel, then **click a glowing tile** beside the road to build. (Or click a tile first, then choose the lantern.)
3. **Click a built lantern** to upgrade it (4 levels), change what it aims at (First / Last / Strongest / Closest), or sell it.
4. Press **Start Wave**. Kills earn gold, and each cleared wave pays a bonus. The top bar previews what's coming next.
5. Every **5 waves** choose one of three **Blessings** (run-long boons).
6. **Dawnburst** stuns and damages every shadow on the map. It recharges slowly, so save it for emergencies.
7. Win or lose, each run earns **Embers**. Spend them at the **Hearth** to unlock new lanterns (Prism Spire, Bloom Mortar, Spark Coil, Beacon Stone) and buy permanent upgrades.
8. Clear a road to unlock higher **Moons** (harder, richer in Embers). Reach wave 15 on a road to open the next one.

| Lantern | Role |
|---|---|
| Ember Lantern | Cheap, fast single-target. Mastery ignites foes |
| Frost Chime | Slows enemies. Mastery freezes every 4th shot |
| Prism Spire | Long-range armor-piercing beam. Mastery pierces a second foe |
| Bloom Mortar | Area bursts for crowds |
| Spark Coil | Chain lightning |
| Beacon Stone | Speeds up nearby lanterns |

Enemies: Wisps, fast Skitters, armored Brutes, Splitters that burst into Wisps, regenerating Ghosts, healing Wardens, and a **Gloom Titan** boss every ten waves.

### Controls (everything works with pointer + left click)

- Move the pointer, click to build/select/upgrade. No right-click, scroll, drag or holding needed.
- Optional keyboard: `1`-`6` pick lantern, `Space` start wave, `Q` Dawnburst, `U` upgrade, `Esc`/`P` pause or cancel, `F` fullscreen.
- The game **auto-pauses** when the tab or window loses focus.
- Settings: master/music/effects volume, UI size, fullscreen, screen shake, damage numbers. Progress and your current run are saved in the browser (localStorage).

## Run locally

No build step and no dependencies. Either:

- open `index.html` directly in a modern desktop browser, or
- serve the folder: `python3 -m http.server 8000` and visit http://localhost:8000

## Deploy (GitHub Pages)

A workflow at `.github/workflows/pages.yml` publishes the static files on every push. In the repo, go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Tech

Plain JavaScript and HTML canvas (no libraries, no assets): all art is drawn procedurally, and all music and sound effects are synthesized live with the Web Audio API. Source layout:

- `js/data.js`: towers, enemies, maps, wave generator, blessings, Hearth upgrades
- `js/game.js`: simulation, combat, effects and rendering
- `js/art.js`: procedural art; `js/audio.js`: generative music and SFX
- `js/ui.js` / `js/main.js`: menus, HUD, tutorial, input, main loop
