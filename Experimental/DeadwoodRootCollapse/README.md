# Deadwood — Zone 1 "Root Collapse" (HTML mechanics prototype)

Fast-iteration HTML recreation of the Deadwood mechanics from the reference demo
(`streamlinkinbox/Frontier` branch `arena/2878f9b6-frontier`, `src/world/deadwoodSystem.ts`),
rebuilt as a **small modular component set** so it can be ported to C++ once the feel is right.

## The fantasy

You drive the ControlVehicle stand-in down a dirt corridor while dead roots **erupt out of the
ground in realtime** and weave a maze around you. Roots arc up and back into the soil (drive
under the high ones, dodge the pillars), snake low across the track, and spear up with hooks.
Thin rootlets **snap** when you hit them; thick trunks stop you dead and kick the car sideways.
Keep your speed up — crawl for too long and the SpawnDirector starts erupting a ring around
you. Get fully caged at walking pace and **the roots have you** (press `R`).

## Controls

| Key | Action |
|---|---|
| `W A S D` / arrows | Drive / steer |
| `Space` | Handbrake slide |
| `R` | Reset to last checkpoint (every 150 m) |
| `C` | Collider debug overlay |
| `F` | Cinematic free-camera drift |

## What was wrong with the reference demo (and what changed here)

1. **Collision that wasn't felt** — the reference registered 3 obstacle *spheres* per branch,
   sampled at fixed fractions and silently parked 25 m underground when out of hull height.
   Here every strand segment below hull height (1.18 m) becomes a **capsule collider**, revealed
   progressively as the root grows, resolved with a two-circle car solver (push-out + tangential
   slide + impact events). Overhead arch spans don't collide; their pillars do.
2. **Fake root shapes** — formula tubes (sine arches/hooks) never look like roots, no matter
   how much gnarl you modulate onto them. Here roots are **grown, not drawn**: a tip advances
   as a persistent random walk under gravity/surface biases, **forks** into Murray-thinned
   daughters (and grand-daughters) at nodes, tapers continuously to a pointed tip, and flares
   at the soil line. Rendering adds irregular 2–3-lobed cross-sections, longitudinal fissure
   bark (map + bump), per-ring lump noise, soil-stain→dry-tip colour grading, and a pointed
   growing tip — daughters appear only when growth reaches their fork, and snap individually.
3. **Random spawning** — roots used to erupt at random corridor positions around a wandering
   "gap". Now the `SpawnDirector` **predicts the player's path** (bicycle extrapolation of
   heading + steering, decaying with distance) and erupts roots *on it*: surface roots crossing
   the line, arches gating over it, riser pillars planted in it — alternating sides so you must
   weave, at a lookahead timed so the eruption finishes just as you arrive.
4. **No pressure** — difficulty ramps spawn cadence (1.30 s → 0.58 s), and dawdling triggers
   ring eruptions around the car until it is genuinely stuck.

## Module map (the C++ port contract)

| File | Responsibility | Future C++ mirror |
|---|---|---|
| `src/RootGenerator.js` | Stochastic root growth: tip random-walk + biases, forking strands, taper/flare, resampled centerlines. Deterministic per seed. | `RootGenerator` (same inputs/outputs) |
| `src/RootField.js` | Live root systems: warning heave → tip-first growth reveal per strand, per-strand snapping, collider extraction, recycling. | `RootFieldComponent` |
| `src/SpawnDirector.js` | **Path-targeted triggering**: bicycle-model path prediction + spawn patterns on the line; slow-player pressure timer. No world scans. | Predictor fed by the vehicle rig reading |
| `src/Collision.js` | Capsule-vs-circle resolution, thin-root snap rule. | Physics query + solver |
| `src/Vehicle.js` | Arcade stand-in for the ControlVehicle rig. | Real `VehiclePhysicsRig` |
| `src/World.js` | Dirt corridor, snags, light/fog. | Level environment |
| `src/main.js` | Game glue: rules (checkpoints, stuck), camera, HUD. | GameMode logic |

Deliberately **not** in this pass (per brief): ground crack/fissure geometry and soil clod debris
(the warning heave mound is the placeholder), root-vs-root interaction, and attaching/grabbing
the player. Eruption data already carries the anchor points those systems will need.

## Run it

```bash
cd Experimental/DeadwoodRootCollapse
python3 -m http.server 8123 --bind 0.0.0.0
# open http://localhost:8123
```

Three.js r160 is vendored under `vendor/` (MIT, see `vendor/THREE-LICENSE.txt`) — no CDN needed.
