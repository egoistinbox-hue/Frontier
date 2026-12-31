# Leviathan v2 (Centipede & Snakes Demo)

> **Level Prototype Notice (Folder `04` — Level Prototypes)**
>
> - **Source archive**: `upgrade-procedural-leviathan-system (1).zip` (commit `8821c78`, `arena/3b48aa68-frontier`)
> - **Status**: Standalone experimental level prototype (Vite / React / TypeScript / Three.js, 31 files).
> - **Upload order**: 2nd Leviathan demo uploaded after `03_LeviathanSpecimens/`.

## Design Notes & Required Changes

- **Centipedes (`scolopendra`) — best movement**:
  - Use this demo as the **movement reference for centipedes** (`src/engine/leviathan/spine.ts`, `entity.ts`, `brain.ts`).
  - **Bug/Constraint to fix**: Do **not** let centipedes fly in the air. **Jumping is allowed, flying is not** (keep airborne motion strictly ballistic/grounded rather than sustained aerial flight).
- **Snakes — better, more natural behaviour (Forest environment)**:
  - Snakes behave better and more naturally in this demo than in the other prototypes.
  - Target them for a **different environment (forest)** rather than only the default biome.
  - **Required improvements**:
    - **Make the snake longer**.
    - **Add more realism** to both body anatomy/proportions and natural locomotion/behaviour.

## Specimens (`src/engine/leviathan/species.ts`)

| ID | Name |
| --- | --- |
| `basilisk` | Basilisk |
| `scolopendra` | **Scolopendra** *(centipede — best movement reference; fix flying)* |
| `ironmaw` | Ironmaw |
| `lamprey` | Sump Lamprey |
| `rimefang` | Rimefang |
| `gulper` | Abyssal Gulper |

## Layout

- `src/engine/leviathan/` — `species.ts`, `spine.ts`, `entity.ts`, `brain.ts`, `heads.ts`, `geo.ts`.
- `src/engine/` — `engine.ts`, `sim.ts`, `world.ts`, `scenery.ts`, `racers.ts`, `fx.ts`, `gfx.ts`, `audio.ts`, `core.ts`.
- `src/ui/` — `Hud.tsx`, `Map.tsx`.

## Running

```bash
npm install
npm run dev
npm run build
```
