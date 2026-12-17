# Frontier — Shipwreck Environments

Two procedural, game-ready shipwreck environments built with Three.js:

| Scene | What it is |
|---|---|
| **Desert** (`?scene=desert`) | A 96 m steam freighter ploughed into a wind-sculpted dune basin. Bow buried, stern lifted, ribs and plating rusted through, debris field, dry scrub, blowing sand, golden-hour light. |
| **Under the Ocean** (`?scene=ocean`) | A modern-livery freighter sunk 20 m down on a coral reef: buckled/broken hull, coral garden growing over the plating, kelp, fish schools, a manta ray, bubble vents, light shafts, caustics. |

**No textures, no AI-generated images, no external assets.** Every vertex, colour, band of rust, dune ripple, coral branch and fish is generated at runtime in code. Materials are flat-shaded PBR with vertex colours + baked vertex masks (AO / rust / wear / bio-growth) and a few small procedural shader tweaks (world-space tone variation, plate seams, Fresnel sheen, underwater caustics).

## Run it

```bash
npm install
npm run dev        # live viewer at http://localhost:5173 (bind 0.0.0.0)
npm run build      # production bundle in dist/
```

Viewer controls: **drag** orbit · **scroll** zoom · **right-drag** pan · keys **1–6** cycle hero cameras · **D / O** switch desert / ocean · **H** hide HUD.
Query params: `?scene=desert` or `?scene=ocean`.

## Offline renders (no GPU needed)

`tools/shoot.mjs` boots the app in headless Chromium (SwiftShader WebGL2), renders every camera preset and saves 1280×720 JPEGs into `shots/`.

```bash
node tools/shoot.mjs              # every preset, both scenes
node tools/shoot.mjs desert       # all desert presets
node tools/shoot.mjs ocean 0 4    # specific ocean presets
node tools/shoot.mjs desert 0 --cam=52,13,40,-4,6,-2,46   # arbitrary camera: px,py,pz,lx,ly,lz,fov
```

## Project layout

```
src/
  main.js                 viewer bootstrap, HUD, scene switching, screenshot hooks
  core/
    math.js               deterministic PRNG, 2D/3D value noise, fbm, ridged, colour ramps
    builder.js            Builder: merges thousands of parts into one vertex-coloured mesh
    kit.js                reusable procedural parts (tubes, ropes, box sweeps, railings,
                          ladders, barrels, crates, boulders, chains, oriented quads…)
    materials.js          flat-shaded PBR surface material (vertex colour + masks + procedural
                          world-space variation / seams / sheen / caustics)
    sky.js                Atmos: gradient sky dome, PMREM environment from a gradient scene,
                          sun + shadow rig, hemisphere bounce, fog
  world/
    ships.js              buildFreighter(): parametric 95 m freighter — lofted hull with
                          transom stern and raked stem, bulwarks, deck with camber, hatches
                          with collapsed boards, kingposts/derricks/booms/rigging, bridge,
                          funnel, lifeboats, anchors + chains, portholes, deck clutter,
                          exposed frames, plus an analytic wreck deformation (sag / twist /
                          bend / crumple) and corrosion breach masks
    terrain.js            DesertTerrain (analytic wind-sculpted dunes + wreck basin + sand
                          fan) and ReefTerrain (coral reef floor + trench)
    sceneDesert.js        desert scene composition + blowing sand / dust FX
    sceneOcean.js         ocean scene composition + water ceiling, light shafts, particulates
    reeflife.js           coral garden (branching / brain / table / fan / sponge / soft),
                          kelp & seagrass, instanced fish schools, manta ray, bubble vents
    presets.js            hero camera presets shared by viewer and screenshot tool
tools/
  shoot.mjs               headless render pipeline
shots/                    rendered hero frames (1280×720 JPEG)
```

## Notes for engine import

* Each scene is 6–8 merged draw calls for the static world (terrain, rocks, wreck, debris,
  coral, kelp) plus a handful of instanced/particle systems. The wreck is ~52k triangles,
  the dune field ~524k.
* The wreck generator is parametric (`buildFreighter({ length, beam, depth, seed, sag, twist,
  bend, crumple, breach, hull palette… })`), so variants can be dropped into other levels.
* Geometry is generated in metres, Y-up, +X = bow. The desert wreck sits on an analytic height
  field (`DesertTerrain.heightAt`), so the same functions can drive collision / navmesh baking.
