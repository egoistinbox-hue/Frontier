# Frontier — The Sunken Cypress

A fully playable, procedurally generated 3D swamp level in HTML/WebGL (Three.js),
built to recreate the reference image: giant buttressed cypress trees rising from
black water, hanging moss, cypress knees, drifting mist, and glowing wisps.

**Live demo:** open `index.html` via any static server (e.g. `python3 -m http.server`)
and click **Enter the Swamp**.

## The game

Gather every wisp scattered through the swamp. Wade the shallows, swim the deep
channel at your peril — an alligator hunts there. Touch spore blooms, startle
frogs, and watch the heron fish. When the last wisp is gathered, the expedition
is complete.

### Controls

| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Look (pointer lock) |
| Shift | Sprint (stamina) |
| Space | Jump |
| E | Gather wisp / touch spore bloom / startle frog |
| Esc | Pause (time, weather, seed, quality) |

## Systems (all genuinely implemented, no fakes)

- **Seeded procedural generation** — a string seed (xmur3 + mulberry32) drives
  everything: terrain heightfield (simplex fbm), tree placement and variants,
  cypress knees, reeds, lily pads, rocks, logs, mushrooms, wisp count/placement,
  wildlife spawns, and the weather schedule. Same seed = same swamp; new seed =
  a meaningfully different one. The seed lives in the URL hash (`#seed=...`).
- **Environment** — custom-modeled buttressed cypress trees (lathe trunk with
  noise displacement + extruded root fins + recursive bare limbs), dead snags,
  cypress knees, stumps, logs, rocks, wind-swayed hanging moss, leaf clusters,
  reeds, grass, lily pads with flowers, bioluminescent spore blooms. All
  textures are procedural canvas art (bark, mud, moss, leaves, wood rings).
- **Water** — custom shader: fresnel sky reflection, sun/moon glint, wind chop,
  and **interactive ripple rings** written by the player's footsteps, rain,
  fish jumps, frog landings, and the alligator's wake.
- **Dynamic time of day** — full 24h cycle with keyframed palettes (dawn, day,
  dusk, night), sun/moon with shadows, stars, and auto-cycle. Wildlife responds:
  wisps brighten and grow curious at night, fireflies emerge at dusk, frogs
  call more after dark.
- **Dynamic weather** — clear / mist / rain / storm, seeded auto-scheduling or
  player-locked. Rain is real particle geometry with surface splashes; storms
  have lightning flashes and delayed thunder; wind bends moss, reeds, mist,
  and water chop. Weather changes lighting, visibility, and sound.
- **Wildlife AI** — wisps wander and drift toward you at night; frogs croak,
  watch, and hop away with splashes; fish leap and flee; dragonflies dart,
  hover, and perch; the heron circles, lands, and strikes at fish; the
  **alligator** lurks in the deep hole, watches you, approaches swimmers, and
  lunges (28 damage + knockback). Stay on the banks or be quick.
- **Player** — three locomotion modes by water depth (walk / wade / swim),
  stamina, sprint FOV kick, head bob, jump, slope limits, circle-collider
  collision against trees/rocks/logs/stumps, health regen, death/respawn.
- **Audio** — 100% procedural WebAudio: wind, water, rain, frog croaks,
  crickets, splashes, chimes, thunder, alligator roar. No audio assets.
- **HUD** — objective counter, health/stamina, depth mode, compass with
  nearest-wisp marker, live minimap (terrain, wisps, alligator when hunting),
  time/weather/seed chips, interaction prompts, event toasts.

## Project structure

```
index.html          UI shell + import map
style.css           HUD / menu styling
vendor/             Three.js r160 (vendored, MIT) — no CDN dependency
src/
  main.js           bootstrap, game loop, level registry, interactions
  rng.js            seeded RNG + simplex noise
  textures.js       procedural canvas textures
  terrain.js        heightfield + collision grid
  water.js          water shader + ripple system
  vegetation.js     trees, snags, knees, moss, reeds, pads, rocks, mushrooms
  atmosphere.js     sky, sun/moon, fog, time of day, weather, rain, mist
  wildlife.js       wisps, frogs, fish, dragonflies, heron, alligator, fireflies
  player.js         controller (walk/wade/swim), stamina, health, collision
  audio.js          procedural WebAudio soundscape
  ui.js             HUD, menus, minimap, compass
test/smoke.mjs      headless generation + 30s gameplay simulation test
```

## Testing

```
node test/smoke.mjs            # default seed
node test/smoke.mjs misty-fen-00ff
```

The smoke test stubs the DOM/canvas, runs full level generation, and simulates
30 seconds of gameplay (movement, weather changes, time-of-day, wildlife),
asserting determinism and catching NaN/runtime errors.

## Honest limitations

- Textures are high-quality **procedural canvas art**, not photogrammetry —
  the sandbox has no asset pipeline, so no photo-scanned bark/ground textures.
- Fog is exponential fog + drifting mist sprites (no true volumetric fog).
- Physics is analytic (heightfield + circle colliders), not a rigid-body engine —
  appropriate for this terrain, and every collision is real.
- One biome (the swamp) ships as the production template; `main.js` has a level
  registry so additional biomes slot in without touching the loop.
- Desktop keyboard/mouse only (pointer lock); no touch controls.
