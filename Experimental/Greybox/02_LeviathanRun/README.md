# Leviathan Run

> **Level Prototype Notice (Folder `02` — Level Prototypes)**
>
> - **Source archive**: `upgrade-procedural-leviathan-mechanics.zip` (commit `e5286fd`, `arena/3b48aa68-frontier`)
> - **Status**: Standalone experimental level prototype (Vite / React / TypeScript / Three.js).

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
| Six-claw maw, crusher rings and tracking eye | Rebuilt as the Hexjaw, one of six species with different working mouths |
| Breaching arc and pressure-stamped sand | A GPU deformation map with trenches, craters, growing cracks and tilted slabs |
| Head pushed away from nearby bodies | A hard clearance rule, so bodies cannot overlap (see below) |
| Twin axial fans on the hover ship | The lift-fan module, which crosses water and leaves no ground vibration |
| Fixed circuit | No track: free navigation, portals and several live levels |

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
- `src/render` draws it: `kit.ts` (modelling), `bodies.ts` and `mouths.ts` (the six species), `rig.ts` (one material and one bone texture for everything mechanical), `fx.ts`, `terrain.ts`, `props.ts`, `engine.ts`.
- `src/ui` and `src/App.tsx` are the interface.
