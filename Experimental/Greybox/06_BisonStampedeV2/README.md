# Stampede (v2 — Better Animations & Stampede Audio)

> **Level Prototype Notice (Folder `06` — Greybox Prototypes)**
>
> - **Source archive**: `redesign-bison-stampede-level.zip` (commit `d38bcb7`, `arena/3b48aa68-frontier`)
> - **Status**: Standalone experimental level prototype (React / Vite / Tailwind / Three.js, 52 files).

## Design Notes

- **Better bison animations**: Primary reference for **bison animation** (`src/bison/gait.ts`, `src/bison/animator.ts`, `src/bison/renderer.ts` — continuous speed-driven gait, scapular glide, coupled limb flexion, terrain-planted hooves, 24 damped soft-tissue springs, shell fur).
- **Stampede audio**: Primary reference for **stampede audio** (`src/game/audio.ts`).
- **Vehicle physics authority**: [`01_BisonStampede/`](../01_BisonStampede/README.md) remains the **authoritative vehicle physics prototype**.

---

A playable level and rebuilt bison system for [Frontier](https://github.com/egoistm1inbox/Frontier/tree/arena/9e11a5e4-frontier).
React, Vite, Tailwind and Three.js. Everything, including meshes, textures, fonts and synthesised audio, ships in one HTML file.

    npm install
    npm run dev        # or: npm run build, then open dist/index.html

Open `/?bison` to go straight to the Motion Lab.

## The level

Four acts over 3.3 km, against three AI rivals. Any act can be started from the menu.

| Act | Relationship to the herd |
| --- | --- |
| Copper Bend, *Run the flank* | alongside: outriders break off and come for you |
| The Narrows, *Into the thunder* | with: the valley closes and you thread the herd from behind |
| Rust Gorge, *Headwind* | against: a second herd, head-on |
| Last Portal, *Outrun the alpha* | he stands his ground, charges, then hunts you to the arch |

**Mechanics.** Close passes chain a score multiplier and feed boost. Running shoulder to shoulder with two or more bison gives a herd draft. Bulls telegraph (tail up, wheel round, red marker) and commit to a line in the last second, so a late swerve or stab of brake beats them; if they connect, the truck is hooked and spun. The horn parts the herd ahead but makes bulls angrier. Beacons repair and refill. Everything wooden breaks, whether you or the herd hits it.

**Controls.** WASD or arrows, Shift boost, Space handbrake, H horn, C camera, Q look back, R reset, P pause. Gamepad and touch are supported.

## Bison system (`src/bison`)

- `gait.ts` Cadence, contact time, limb phase, lift and trunk mechanics are continuous functions of speed. Stance length always equals speed times contact time, so hooves do not skate.
- `animator.ts` One skeleton per animal, solved on the CPU: scapular glide, coupled limb flexion (one parameter folds hip, stifle and hock together), planted hooves on real terrain, and 24 damped springs for neck, skull, hump, belly, apron, beard and tail that react to the body's actual acceleration. Horn hook, leap, stumble, tumble and get-up are layered on top.
- `renderer.ts` GPU-instanced skinning from a bone texture, four LODs, separate shadow proxies, shell fur near the lens.
- `legacy.ts` The original R65 curves, kept only for the Lab's *Compare old motion* switch.
- `tools/pack-bison.mjs` Regenerates `src/assets/bison.pack.bin` from a Frontier checkout: new 35-bone weights, LODs, quantisation.

## Level systems (`src/game`)

- `herd.ts` Flow along the course, anisotropic separation, alignment, clan cohesion, panic contagion, and corridors that open and close through the mass. Per-animal temperament and state machine (graze, spook, run, warn, charge, recover, down). Lead-pursuit charging and mass-based contact with vehicles.
- `vehicle.ts` 6-DoF rigid body, ray suspension, combined-slip tyres, panel denting.
- `props.ts` Destructible structures made of instanced pieces that become rigid bodies.
- `fx.ts`, `post.ts` Stateless GPU particles, soft dust at reduced resolution, HDR atmosphere, bloom, shafts.
- `world.ts`, `course.ts`, `game.ts` Terrain, layout, and the director.

Graphics quality is detected automatically, adapts resolution to frame rate, and can be overridden in the menu.

## Credits

Bison mesh and textures: the Frontier project. Ground and rock photographs: Picstacy, Engin Akyurt and Sean Ingram on Pexels. Typeface: Saira (OFL).
