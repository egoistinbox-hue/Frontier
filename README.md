# Creatures demo: centipede hunt, bison fix, vehicle replacement

Baseline: `-creatures-demo (2).zip` at commit `44a9611`, branch `arena/3b48aa68-frontier`.
Patch: `creatures-demo.patch` (binary-safe; apply with `git apply` inside the unzipped baseline, then `npm install`).

```
npm install
npm run build      # dist/index.html + dist/lab/
npm run preview    # serve it; the lab pages use ES modules and need http, not file://
```

| URL | What it is |
| --- | --- |
| `?hunt` | **Centipede Hunt** (main item) |
| `?bison` | Bison gait lab: idle, graze, walk, trot, gallop, stop, skeleton overlay |
| `?stampede` | Bison herd game: 01 herd and vehicle code with 06 bison and audio |
| `/` | Launcher, including all earlier creature demos |

## Centipede Hunt

Controls: WASD/arrows drive, Shift boost, Space handbrake, C driver camera, R reset, P pause, drag to orbit, scroll to zoom. The truck is on autopilot until you press a drive key.
Buttons: four anatomies, modes (Hunt, Idle, Walk, Turn, Climb rock), AI easy/normal/hard, views (Whole body, Head, Jaws, Antennae, Driver, Map).

**Anatomy** (all geometry, no textures)

| Variant | Based on | Leg pairs | Armour | Antennae | Forcipules |
| --- | --- | --- | --- | --- | --- |
| Redhead | *Scolopendra* | 21 | smooth, two grooves | 19 articles | heavy sickle |
| Stone | *Lithobius* | 15 | alternating long/short plates | 36 short articles | slender |
| Soil Ribbon | geophilomorph | 49 | keeled | 14 articles, clubbed | small pincers |
| Ironback | invented | 31 | flanged, spined | 26 articles, hairy | serrated |

- Plates shingle: each rear edge is wider and taller than the next plate's front. A membrane tube closes the gaps in bends.
- Jaws are hinged inside the coxosternite, with two joints. The closed tips stop short of the midline.
- Antennae are tapered chains. They sweep and tap when idle, point at a noticed vehicle, and lift over rising ground.

**Locomotion**
- Body segments follow the head's own track, so bends are smooth.
- A lateral wave (about 1.6 waves on the body) travels head to tail and grows with speed.
- A retrograde leg wave (about 2.2 waves) runs head to tail, left and right in antiphase.
- Stance feet are fixed in world space. A step is forced before a leg runs out of reach.
- The long last pair of legs trails on the ground.

**Intelligence** (`src/hunt/brain.ts`)
- Sees vehicles (view cone and terrain line of sight) and hears fast engines.
- States: patrol, alert (rears, points antennae, gapes), chase with intercept, strike, recover, search.
- A* over the canyon. Low rocks cost extra to cross, tall boulders are blocked, so "over or around" comes out of path cost. The HUD states the decision.
- Its own body is closed in the planner until the tail will have left, and the head is never allowed near it.
- If blocked, it replans, then backs out along its own track.

## Bison
- The baseline bison page was blank when run (a required file was missing). `lab/?bison` now redirects to the new page.
- `?bison`: the 06 gait, animator and renderer.
- `?stampede`: `herd.ts`, `vehicle.ts` and the world from 01, unchanged. Thin adapters drive the 06 skeleton, renderer and audio.
- One fix to the 06 animator: hoof locking switched off below a speed threshold, so a planted hoof jumped about 20 cm when starting or stopping.

## Vehicles
- `src/shared/vehicle/vehicle.ts` and `model.ts` are byte-for-byte copies from 01. Only their `route` import resolves to a small terrain shim.
- Hunt and stampede drive them directly.
- Lab demos (T. rex traffic, scorpion winch/crush car, Leviathan convoy, mosquito rover, shark reef rovers) use `src/shared/lab/frontierLab.ts`, bundled to `public/lab/frontier.js`. Rebuild it with:
  `npx esbuild src/shared/lab/frontierLab.ts --bundle --format=esm --external:three --outfile=public/lab/frontier.js` then replace `three/examples/jsm/` with `three/addons/`.
- `three` is now vendored under `public/lab/vendor`, so the lab pages load from a built `dist`.

## Measured by running the built demo (headless Chromium, software GL)

| Check | Result |
| --- | --- |
| 4 variants x 3 difficulties, 90 s each: head or segments in a cliff or tall boulder | 0 samples |
| Same runs: smallest gap between non-neighbouring body parts | 1.99 m (Ribbon, 1.4 m wide); 2.33 m or more otherwise |
| Same runs: whole body on screen (segment centres) | every sample |
| Same runs: longest time nearly stopped | 1.33 s |
| Planted centipede feet moving | none seen; worst leg over-stretch 0.57 m (Ribbon, brief) |
| 115 full-boost rams into walls and rocks | vehicle centre never inside a cliff |
| Bison hoof slide, steady idle/walk/trot/gallop and stop-to-walk | 0.0 mm |
| Bison hoof slide, hard gallop-to-stop | mean 1.6 mm, **worst 12 cm in one frame** |

The penetration, self-gap, stall and on-screen numbers came from the run before the last leg-reach tweak and cosmetic changes.

## What still fails or is untested
- Bison gallop-to-stop can still jerk one hoof (reach clamp).
- Centipede leg and antenna shafts are not collision-tested; they can clip rock edges. The belly can sink about 0.2 m into a rock edge.
- Self-intersection is measured between body centres. Leg-to-leg overlap is not measured.
- Jaw clipping was judged by eye only.
- In one Hard run a sampled frame had a vehicle corner inside solid rock.
- Lab vehicles are **physics-assisted**: each demo's scripted path is the target and the rigid body is steered to it. The crushed scorpion car is a static deformable shell, not simulated.
- Stampede's far-off runners reuse a nearby animal's pose.
- Not tested: real GPU frame rate, phones or touch (the hunt has no touch driving), gamepad, sound (nothing was listened to), and a person playing by hand. All driving in tests was autopilot or scripted.
- The canyon is one hand-laid layout, not generated per run.
- `dist/index.html` is about 6 MB, mostly the inlined bison assets.

## References
- Anderson, Shultz & Jayne, *Axial kinematics and muscle activity during terrestrial locomotion of* Scolopendra heros, J. Exp. Biol. 198 (1995): body bending travels tailward and grows with speed. <https://pubmed.ncbi.nlm.nih.gov/9319031/>
- SICB 2022 abstract, Wang et al.: head-to-tail limb and body waves; about 2.2 and 1.6 waves in *S. polymorpha*. <https://sicb.burkclients.com/meetings/2022/schedule/abstractdetails.php?id=1401>
- Wikipedia, *Centipede*: forcipules, odd leg-pair counts, longer rear legs. <https://en.wikipedia.org/wiki/Centipede>
- EOLSS, Myriapoda chapter: antennal article counts, leg pairs by order. <https://www.eolss.net/Sample-Chapters/c03/E6-71-07-04.pdf>
- Order comparison (long/short tergites in Lithobiomorpha): <https://www.researchgate.net/figure/Life-images-of-the-five-extant-centipede-orders-a-Scutigeromorpha-Parascutigera_fig1_6914719>
- Frontier Greybox `01_BisonStampede`, `02_LeviathanRun` (body-clearance idea), `04`/`05` Leviathan prototypes, `06_BisonStampedeV2`.

Only the text of these sources was read; no reference video was compared frame by frame.
