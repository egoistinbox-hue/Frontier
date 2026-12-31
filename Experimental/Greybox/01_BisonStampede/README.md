# Frontier / Stampede

> **Authoritative Prototype Notice (Folder `01` — Level Prototypes)**
>
> - **Source archive**: `develop-bison-stampede-level (1).zip` (commit `c4f551e`, `arena/3b48aa68-frontier`)
> - **Vehicle physics status**: **Authoritative for prototyping.** The four-strut ray-cast rigid-body vehicle physics (`src/game/vehicle/vehicle.ts`, friction-budget tyre model and spin-out response) are adopted as the **authoritative reference prototype** for vehicle feel and prototyping.
> - **Baseline reference**: Redesigned from the Motion Lab bison system on [`egoistm1inbox/Frontier` (`arena/9e11a5e4-frontier`)](https://github.com/egoistm1inbox/Frontier/tree/arena/9e11a5e4-frontier).

## Redesign & Playable Level Requirements

- **Fluid, powerful bison animation**: Replace stiff baseline animations with continuous, realistic, powerful movement from walk through full charge.
- **Playable Stampede Level**: Large herds charge dynamically in a shared direction while players race alongside, with, or against the herd (distinct playable mechanics, not just a visual scene).
- **Breakaway charging & vehicle spin-outs**: Individual bison break away from the herd and aggressively charge vehicles, physically colliding with them and spinning them out; players weave, dodge, and navigate through the moving herd.
- **Herd AI & interactions**: Coordinated group movement, individual behaviours, charging, collision physics, and vehicle interactions.
- **Cinematic effects**: Ground vibrations, massive dust clouds, flying dirt, hoof impacts, environmental destruction, and realistic animations.

---

A playable level built on the Motion Lab's American bison. Race 5.4 km of canyon country beside, through and against a
charging herd while bulls break away and try to put you on your roof.

```
npm install
npm run dev      # local
npm run build    # one self-contained dist/index.html
```

## Playing it

| Input | Action |
| --- | --- |
| `W A S D` / arrows | drive, steer |
| `Shift` | boost, spends **Nerve** |
| `Space` | handbrake |
| `E` | horn: splits the herd ahead, raises its **fury** |
| `C` `B` `R` | camera, look back, reset |
| `Esc` `M` | pause, mute |

Gamepads (with rumble) and touch work too.

* **Nerve** comes from near misses, dodges and running shoulder to shoulder with the herd. It is your boost.
* **Fury** decides how many bulls break away. Hits and the horn raise it.
* A raised tail, lowered head and a horned marker mean a bull has picked you. In its last 0.4 s it can no longer steer:
  swerve late and it misses, hits a rival, or runs into rock. All three pay.
* **Full run** has five acts (flank, with, canyon, head-on, Thunderhead). **With** and **Against** keep one direction throughout.

## The bison system

`src/game/bison/`

* `rig.ts` 36 bones. New since the original 28: gliding scapulae, a loin/pelvis chain that gathers and extends, and
  soft-tissue bones for hump, belly, haunches, brisket and beard.
* `animator.ts` no clips and no cross-fades. Stride rate, footfall order, duty factor and joint curves are continuous in
  speed from walk to charge. Three-segment analytic IK, hooves pinned in world space, and springs that are kicked by each
  hoof strike. One-shot actions: horn hook, stumble, buck, shake, paw, plus tumbling and getting up.
* `herd.ts` flocking in five meandering streams, surge waves, startle propagation, obstacle splitting, personalities,
  breakaway and charge logic, collision response, and Thunderhead's hunt.
* `renderer.ts` one draw call per LOD. Bone rows live in a float texture; 23k, 7k, 2k and 600 triangle meshes.

**Motion Lab** (main menu) shows every gait and action with slow motion, a skeleton overlay, a footfall chart and a toggle
that replays the old, restrained motion for comparison.

`herd.bin` is generated from the original lab assets:

```
node tools/build-bison.mjs <frontier-checkout> src/assets/bison <dir-with meshoptimizer and jpeg-js installed>
```

## Everything else

* `vehicle/` rigid body on four ray-cast struts with a friction budget per tyre; a spin-out is that budget being drained.
* `world/` route, heightfield, rocks in the style of the Desert set, and props that break into simulated pieces.
* `fx/` GPU-integrated dust, dirt and prints; half-resolution soft dust; bloom, speed blur, lens grit.
* `audio.ts` fully synthesised, including the hoof loop.
* `game.ts` director, scoring, cameras. `window.__stampede.advance(seconds)` steps the simulation deterministically.
