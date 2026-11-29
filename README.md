# Tumbleworks — Build, Drop, Break

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jehan771/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jehan771/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game with its **own verlet physics engine** — no vendored
engine. Build structures from beams, planks, wheels, balls, boxes, springs,
ropes, bombs, fans and magnets, press PLAY, and watch them tumble, snap and
explode. Then rebuild and try again.

## How to play

- **Build mode** — pick a part in the toolbar (or keys `1`–`0`), then click or
  drag on the canvas. Drag beams/planks/springs/ropes between two points;
  endpoints snap to nearby joints so structures weld together. `R` resets,
  `C` cycles the challenge, `M` mutes.
- **Play mode** — `Space` or the ▶ PLAY button starts the simulation.
  Gravity, collisions, breakable joints (watch wood turn red under stress),
  bombs, fans and magnets all do their thing.
- **Challenges** (each with a build budget):
  1. **Bridge the Gap** — bridge the pit so all 3 steel balls roll across.
  2. **Tower Takedown** — knock down the crate tower with at most 3 balls
     or bombs; every fallen crate scores.
  3. **Launch the Cart** — build a wheeled cart and roll it past the flag.
  0. **Free Play** — unlimited budget, pure sandbox chaos.

## The engine

- `game/src/physics.js` — verlet integrator, rod/spring/rope constraints,
  circle-vs-segment and circle-vs-circle collision, breakable joints with
  stress tracking, bombs, fans, magnets, debris particles (seeded RNG).
- `game/src/parts.js` — part catalogue: beam, plank, wheel, ball, box,
  spring, rope, bomb, fan, magnet, anchor; cost, strength and shape.
- `game/src/world.js` — the scene (ground, gap, ramp, flag), the three
  challenges, win/fail conditions and scoring.
- `game/src/render.js` — canvas drawing: textured wood/metal/rubber,
  motion trails, stress glow, particles, HUD and toolbar.
- `game/src/input.js` — mouse build (drag, snap grid, weld, erase) and
  keyboard shortcuts.
- `game/src/audio.js` — WebAudio-synthesised thuds, cracks, booms and
  win fanfares. No audio files.
- `game/src/main.js` — fixed-timestep loop, build/play modes, and the
  deterministic `?shot=<name>&seed=<n>` presets used for the screenshots.

## Play it

Open `game/index.html` in a desktop browser. No network requests, no
external assets — everything is local files.

## Screenshots

Real renders of the game's own code (1280×480, seeded presets):

1. `1-collapse.jpg` — tower mid-collapse, balls flying, bomb going off.
2. `2-flight.jpg` — a player-built cart mid-flight off the ramp.
3. `3-build.jpg` — build mode: ghost beam, snap grid, half-built bridge.
4. `4-challenge.jpg` — bridge holding 3 balls, "CHALLENGE COMPLETE!" banner.

## License

MIT — see `LICENSE`.
