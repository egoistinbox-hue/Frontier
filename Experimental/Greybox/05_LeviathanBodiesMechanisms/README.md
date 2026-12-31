# Leviathan Run (v3 — Best Bodies & Mechanisms)

> **Level Prototype Notice (Folder `05` — Level Prototypes)**
>
> - **Source archive**: `upgrade-procedural-leviathan-mechanics (2).zip` (commit `4503cba`, `arena/3b48aa68-frontier`)
> - **Status**: Standalone experimental level prototype (Vite / React / TypeScript / Three.js, 38 files).

## Design Notes

- **Best centipede body (`centipede`)**: Use this demo as the primary **centipede body/mouth geometry reference** (`src/render/bodies.ts`, `src/render/mouths.ts`).
- **Better bodies overall**: Stronger mechanical body designs across all 7 species (`hexjaw`, `lotus`, `tricone`, `sawjaw`, `stag`, `iris`, `centipede`).
- **Reusable across seeds**: Designs including **Tricone** (`tricone`), **Centipede** (`centipede`), and **Lotus** (`lotus`) can be reused across different procedural seeds (`#seed=...`).
- **Sophisticated mechanisms**: Adds articulated multi-part mouths and mechanics including **Encircle** (looping head-to-tail ring trap), **Vacuum** (suction pull), **Breach**, **Coil**, **Constrict**, **Roar**, **Echolocation**, **Sprint**, and **Shroud**.

---

AI racers cross a branching set of procedural worlds while mechanical leviathans hunt them. You watch, fly around, pause and inspect.

```
npm install
npm run dev
npm run build
```

A run is reproducible from its address: `#seed=ember-7&level=fierce`.

## What came from the original demo

| Kept | Changed |
| --- | --- |
| Six-claw maw, crusher rings and tracking eye | Rebuilt as the Hexjaw, one of seven species with different working mouths |
| Breaching arc and pressure-stamped sand | A GPU deformation map with trenches, craters, growing cracks and tilted slabs |
| Head pushed away from nearby bodies | A hard clearance rule, so bodies cannot overlap (see below) |
| Twin axial fans on the hover ship | The lift-fan module, which crosses water and leaves no ground vibration |
| Fixed circuit | No track: free navigation, portals and several live levels |

## Packs, rings and suction

- Every level holds one species. Its leader is longer than the rest, and half of leaders are titans.
- **Encircle:** a chasing leviathan looks for a circle that contains the car and whose exit its head can reach first. It loops round, seals head to tail, then strikes inward. Inside, only a winch or booster jump gets a car out.
- **Vacuum:** the Iris always has it and some Hexjaws and Lotuses do. It pulls cars, cores, smoke, decoys and rubble in front of the mouth. Grippier tyres resist better.
- Each level keeps about 20 cars. Those that start in the first levels are racing; the others are traffic and are replaced when they leave.

## Why bodies never intersect

Every segment sits on the exact path the head already took, so a body never sweeps sideways. The head may only enter space that is clear of every other body, of a reserved strip behind each tail, and of its own older coils (`src/sim/leviathan.ts`). Turning is curvature-limited, which covers the short stretch of neck the self-test skips. The status line shows the smallest measured gaps, fins and legs included.

## Choosing the AI

The brief asked for alternatives to machine learning. What was considered:

| Approach | Verdict |
| --- | --- |
| Reinforcement learning | Needs long training that must be repeated whenever levels, species or modules change, is hard to explain, and tends towards optimal rather than enjoyable opponents. Rejected. |
| Behaviour trees or state machines alone | Cheap and predictable, but every new ability multiplies hand-written transitions. |
| GOAP | Good at multi-step plans. These animals mostly need one good choice at a time, so the planner's cost buys little. |
| **Utility scoring** | Each tactic is scored from distance, certainty, terrain, abilities and what the pack is doing. New abilities are one more score. **Used.** |
| **Occupancy maps** (Isla, 2005) | A probability grid for each lost racer. It spreads over time, is wiped where a vision cone sweeps, and gives believable searching. **Used.** |
| **Thompson-sampling bandit** | Tracks how often each tactic works in this run and shifts the weights. Adapts to the racers with no training. **Used.** |
| **Sampled steering** | Scores short curvature-limited arcs and rejects any that would touch a body. **Used.** |

The whole simulation averages well under 1 ms per step for all live levels on a modest CPU core.

Sources: Isla, *Probabilistic Target Tracking and Search Using Occupancy Maps* (AI Game Programming Wisdom 3) and [Third Eye Crime](https://cdn.aaai.org/ojs/12663/12663-52-16180-1-2-20201228.pdf); [occupancy grids for NPC search](http://aigamedev.com/open/tutorials/occupancy-grid-prototype/); [bandit strategy selection in RTS games](https://arxiv.org/html/2610.11663v1).

## Layout

- `src/sim` is the simulation: no rendering code, runs headless.
- `src/render` draws it: `kit.ts` (modelling), `bodies.ts` and `mouths.ts` (the seven species), `rig.ts` (one material and one bone texture for everything mechanical), `fx.ts`, `terrain.ts`, `props.ts`, `engine.ts`.
- `src/ui` and `src/App.tsx` are the interface.
