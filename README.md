# Velvet Comet GP — 8 Karts · 4-Track Cup · 6 Items · 3-Tier Drift Boost · Shortcut Ramps · Ghost Time Trial

![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ZyanMicky/kart-dec23-v3-src/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ZyanMicky/kart-dec23-v3-src/reward.svg)

A complete original kart racer for the [make.fun](https://make.fun) best kart racer game bounty,
played offline in a desktop browser from static files — no build step, no network, no image or
sound files (every sprite is canvas paths, every sound is synthesized WebAudio).

## The game

- **8 karts on a starting grid** — you plus seven named rivals (MIRA, JUNO, PIP, ORLA, BRAM,
  SABLE, TIKO), each a distinct colour with its own racing line, drift habits and item brain.
- **4-track cup** — Velvet Harbor (sunset quay + lighthouse), Lantern Alley (neon night market),
  Dune Comet (golden dunes), Frostbite Falls (aurora ice); 3 laps each, points 10-8-6-5-4-3-2-1,
  podium celebration with confetti. Grand Prix and ghost Time Trial modes too.
- **6 pickup items** from glowing ?-box rows, comeback-weighted by position: ☄ Comet Canister
  boost, 🏮 Homing Lantern, ● Tar Slick, ◯ Aegis Bubble shield, ✦ Tri-Spark, ★ Starfall.
- **3-tier drift boost** — hold SHIFT (or mouse) through a bend: SPARK (blue) → FLAME (orange) →
  COMET (violet) sparks, release to boost. Comet boost pads and a golden **shortcut ramp** on
  every circuit reward brave lines.
- **Full race HUD** — POS 1/8, LAP counter, race clock + best lap, item slot with roulette,
  speedometer, live minimap with kart dots, standings tower, drift meter, countdown lights.
- Pseudo-3D road with hills, curves, parallax sunset sky, sea glitter, grandstands and fog;
  synthesized engine, chimes, countdown beeps and a synth arpeggio loop.

## Controls

Arrows / WASD drive · SHIFT or hold mouse to drift (release for boost) · SPACE fires the item
(or click the item slot) · mouse position steers · P pause · R restart · M mute · ESC menu.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ + screenshots/, writes dossier.json
node selftest.mjs        # physics / items / lap / ranking checks
```

Source layout: `game/src/tracks.js` (circuits), `kart-physics.js` (movement + drift),
`items.js` (pickups), `ai-racers.js` (rivals), `render-track.js` (pseudo-3D road),
`render-karts.js` (sprites), `hud.js` (HUD/menu/podium), `audio.js` (synth sound),
`main.js` (game shell). MIT licensed.

---
Built for [make.fun](https://make.fun/?ref=3p4skphc) · ref `3p4skphc`
