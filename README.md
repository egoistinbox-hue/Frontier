# Spotted Hyena — procedural 3D model

An interactive, sculpted **spotted hyena** (*Crocuta crocuta*) built entirely in code with
[Three.js](https://threejs.org/). No downloaded models, no rotoscoped meshes: the body is a
signed-distance field that gets surfaced into a single continuous skin at load time.

![Spotted hyena, three-quarter view](docs/hyena-hero.png)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` produces a static bundle in `dist/`.

## Controls

| Button | What it does |
| --- | --- |
| 🚶 Walk | Trot in place — diagonal leg pairs, body bob, head and tail follow |
| 😬 Jaw | Opens the mandible and bares the teeth (the "laugh") |
| 🔄 Spin | Turntable orbit |
| ▦ Wireframe | Look at the raw sculpted mesh |
| ⌖ Reset view | Back to the hero camera |
| ⬇ Export .glb | Downloads `spotted-hyena.glb` (mesh, materials, bones) |

Drag to orbit, scroll to zoom, right-drag to pan.

## How the animal is made

**1. Sculpting (`src/sdf.js`, `src/anatomy.js`)**
The hyena is described as a signed-distance field — a sum of tapered capsules and
ellipsoids, soft-unioned with per-part blend radii so muscle flows into muscle.
A torso profile (topline and belly line down the spine) is resampled into overlapping
ellipsoids so the withers ride high and the loin tucks up. Skull, brow ridges, masseter
cheeks, blunt muzzle and throat are separate masses blended into the neck.

A **surface-nets** pass samples that field on a 6 mm voxel grid, places one vertex per
crossed cell, stitches quads across every sign-changing grid edge, then runs Taubin
smoothing. Result: a watertight, 90k-triangle skin with no seams and no "glued spheres" look.
Bounding-box pruning keeps the field cheap enough to sample ~1.5 million times per load.

**2. Coat (`src/hyena.js`)**
Colour is baked per vertex in object space, so it wraps the surface without UV seams and
survives export: sandy flanks, darker back, pale belly, dark muzzle and paws, a dark mask
around each eye, plus irregular spots from a jittered 3D lattice — the same technique that
gives real hyenas individually unique markings. Ambient occlusion is sampled from the same
distance field (armpits, between the legs, eye sockets). A small shader patch adds
micro-grain and roughness variation so the surface reads as fur rather than plastic.

**3. Parts**
Cupped parametric ears with a real rim, amber eyes in sculpted sockets, clearcoated nose
leather with nostrils and a philtrum, upper and lower canines, premolars and incisors,
four toed paws with claws, and a 2,400-strand mane along the neck crest.

**4. Rig**
The torso/neck/head is a `SkinnedMesh` on a three-bone chain (root → neck → head), so the
head can turn and nod while the neck deforms smoothly. Each limb is a separately sculpted
field whose joint is buried inside the shoulder or haunch, so it can swing freely.

## Files

```
index.html          page shell and HUD
src/main.js         renderer, savanna lighting, controls, GLB export
src/hyena.js        assembly: coat colours, skin weights, ears, eyes, teeth, paws, mane, animation
src/anatomy.js      the hyena's anatomy as distance-field primitives
src/sdf.js          SDF primitives, soft unions, surface-nets mesher, smoothing
src/environment.js  savanna: ground, rocks, grass, acacias, dust, sky
src/textures.js     canvas-generated eye, ground and grass textures
```

## Notes

* Everything is deterministic (seeded), so each load builds the identical animal.
* The GLB exports geometry, vertex colours and the head/neck skeleton; the fur-grain shader
  is a viewport effect and is not part of the export.
* Renders in `docs/` were produced by a small CPU rasteriser that renders the same geometry,
  so the images show the actual sculpt.
