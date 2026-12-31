# Leviathan Demo 1

> **Level Prototype Notice (Folder `03` — Level Prototypes)**
>
> - **Source archive**: `upgrade-procedural-leviathan-mechanics (1).zip` (commit `1d0819d`, `arena/3b48aa68-frontier`)
> - **Status**: Standalone experimental level prototype (Vite / React / TypeScript / Three.js, 65 files).
> - **Specimen quality**: Contains the **best creature specimens** across the Leviathan prototypes.

## Design Notes & Required Changes

- **Keep the specimens**: Use this prototype as the primary creature specimen reference (`src/game/creatures/species.ts`, `heads.ts`, `bodies.ts`, `forge.ts`, `rig.ts`).
- **Fix the neck**: The neck anatomy/articulation on the leviathans and creatures needs to be reworked/fixed.
- **Remove the current textures**: The existing procedural/surface textures in this demo (`src/game/creatures/material.ts`, terrain/prop texturing) should be removed and replaced — do **not** carry the current textures forward.
- **Bloom Stalker plant-disguise ambush concept** (`id: "bloom"`):
  - Disguise Bloom Stalkers as **giant plants / flowers** blended naturally into surrounding giant flora so unsuspecting players and prey pass right by without noticing — subtle enough that **even the developer/player should barely be able to tell** before it strikes.
  - Build **realistic, cinematic-grade giant flowers** (roses, layered petals, varied botanical blooms — not limited to one silhouette) in the environment so the Bloom Stalker can mimic **any** giant flower form and ambush prey from within matching flora.

## Specimens (`src/game/creatures/species.ts`)

| ID | Name |
| --- | --- |
| `reaver` | Reaver |
| `kraken` | Drownhand Kraken |
| `scyther` | Scythe Centipede |
| `bloom` | **Bloom Stalker** *(giant-flower ambush disguise target)* |
| `titan` | Bore Titan |
| `lamprey` | Vortex Lamprey |
| `maelstrom` | Maelstrom |
| `pyre` | Cinder Wyrm |

## Layout

- `src/game/creatures/` — specimen definitions, bodies, heads, rig, material, and mesh forge.
- `src/game/sim/` — simulation, leviathan AI, pack/belief/director, runner, mover, vehicle, destruction, and trail systems.
- `src/game/render/` — Three.js renderer, deformation, FX, particles, debris, terrain, props, sky, gates, lamps, and camera.
- `src/game/world/` — world data, level generation, and navigation.
- `src/ui/` — `Beasts.tsx`, `MiniMap.tsx`, `Race.tsx`, `parts.tsx`.

## Running

```bash
npm install
npm run dev
npm run build
```
