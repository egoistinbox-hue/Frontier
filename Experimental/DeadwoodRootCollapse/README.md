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
   Here every spine segment below hull height (1.18 m) becomes a **capsule collider**, revealed
   progressively as the root grows, resolved with a two-circle car solver (push-out + tangential
   slide + impact events). Overhead arch spans don't collide; their pillars do.
2. **Terrible root shapes** — the reference branches were formula tubes (arch/hook/twist sine
   curves, 7 sides, gnarl = one sine). Here spines are parametric per archetype with layered
   wander, the tube uses **twist-free parallel-transport frames**, tri-lobed gnarl cross-sections,
   ribbed radius modulation, base flare + ground soil-stain vertex darkening, and 2–3 feeder
   tendrils per root.
3. **No pressure** — the reference maze was static dressing around a corridor. Here difficulty
   ramps (gap 6.6 m → 3.2 m, 2 → 5 eruptions/chunk, more tangles), and dawdling triggers ring
   eruptions around the car until it is genuinely stuck.

## Module map (the C++ port contract)

| File | Responsibility | Future C++ mirror |
|---|---|---|
| `src/RootGenerator.js` | Pure shape data: spine, radius profile, tendrils, collider arc-lengths. Deterministic per seed. | `RootGenerator` (same inputs/outputs) |
| `src/RootField.js` | Live roots: warning heave → growth reveal → maturity, snapping, collider extraction, recycling. | `RootFieldComponent` |
| `src/SpawnDirector.js` | **Efficient triggering**: chunk-boundary crossings + slow-player pressure timer. No per-frame world scans. | Trigger volume + timer component |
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
