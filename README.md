# Frontier — Air Crash Environments

Three procedural, game-ready aircraft crash-site environments built with Three.js.
Each scene sits around a real airliner mesh (SketchUp → COLLADA → GLB, cut open
in Blender with ragged skin tears, exposed cabin frames and a tapered interior),
then dressed at runtime with crash deformation, weathering, debris fields,
terrain, weather FX and scene-specific lighting.

| Scene | What it is |
|---|---|
| **Dune Grave** (`?scene=crashDesert`) | A 75 m widebody belly-landed and ploughed half-buried through an orange dune field: nose dug in, port wing buried, starboard wing torn back, cabin rows exposed through a flank gash, sand-skirted hull welded into the furrow, thin smoke plume, drifting spindrift, golden-hour light. |
| **Canyon of Glass** (`?scene=crashCity`) | A 59 m trijet down a downtown street at dusk: bow buried in a crater, tail between gutted blocks, collapsed facades and rubble aprons, leaning lamp posts, sagging cables, cordon tape, fires + glowing ember lights in the fuselage breach and thick smoke in the canyon. |
| **Whiteout** (`?scene=crashSnow`) | A 39 m twin-engine propliner forced down on a frozen plateau at blue hour: belly landing, torn-off engine lying in a drift, snow-capped fuselage, a small smouldering fire in the breach, falling snow and spindrift against a low sun. |

The original shipwreck scenes are still in the app: **Shipwreck** (`?scene=desert`)
and **Reef** (`?scene=ocean`).

**No textures, no AI-generated images.** All environment geometry, colours,
weathering, particles and lighting come from code at runtime. The only external
assets are the three airliner GLBs in `public/models/`, which are the user's own
downloaded aircraft models processed by `tools/blender/build_aircraft.py`
(COLLADA → GLB, fuselage measured and recentred, ragged holes cut, interior built,
exported as glTF). Scene materials are flat-shaded PBR with vertex colours
(dust / soot / snow / grime are painted per vertex at load time).

## Run it

```bash
npm install
npm run dev        # live viewer at http://localhost:5173 (bind 0.0.0.0)
npm run build      # production bundle in dist/
```

Viewer controls: **drag** orbit · **scroll** zoom · **right-drag** pan · keys
**1–6** cycle hero cameras · **D / C / S** switch Dune Grave / Canyon of Glass /
Whiteout · **X** shipwreck · **O** ocean · **H** hide HUD.
Query params: `?scene=crashDesert` (default), `crashCity`, `crashSnow`, `desert`, `ocean`.

## Offline renders (no GPU needed)

`tools/shoot.mjs` boots the app in headless Chromium (SwiftShader WebGL2), renders every camera preset and saves 1280×720 JPEGs into `shots/`.

```bash
node tools/shoot.mjs                  # every preset, default scene
node tools/shoot.mjs crashDesert      # all presets of one scene
node tools/shoot.mjs crashCity 0 4    # specific presets
node tools/shoot.mjs crashSnow 0 --cam=26,6.2,16,-3,3.2,-1,48   # arbitrary camera: px,py,pz,lx,ly,lz,fov
```

## Rebuilding the aircraft models

```bash
LD_LIBRARY_PATH=/tmp/xstub:/tmp/bvenv/lib/python3.11/site-packages/bpy/lib:/tmp/bvenv/lib/python3.11/site-packages/bpy/5.0/python/lib \
  /tmp/bvenv/bin/python tools/blender/build_aircraft.py [--only cargo_widebody|trijet|propliner]
```

`build_aircraft.py` reads `models_src/*.dae`, extracts one SketchUp instance per
recipe (COLLADA→GLB via `dae_to_glb.py`), orients it nose +X / up +Z, measures
the fuselage axis and radius profile (nose→tail), recentres, deletes skin
triangles inside ragged tear/panel regions, builds a tapered interior (floor,
seat rows, frames, stringers, lower sidewall bins, ceiling cable runs) and
exports `public/models/<key>.glb` + `.json` (length, span, radius, profile).

## Project layout

```
src/
  main.js                 viewer bootstrap, HUD, scene switching, screenshot hooks
  core/
    math.js               deterministic PRNG, 2D/3D value noise, fbm, ridged, colour ramps
    builder.js            Builder: merges thousands of parts into one vertex-coloured mesh
    kit.js                reusable procedural parts (tubes, ropes, sheets, boxes, boulders, crates…)
    materials.js          flat-shaded PBR surface material (vertex colour + masks + procedural variation)
    sky.js                Atmos: gradient sky dome, PMREM environment, sun + shadow rig, fog, stars
  world/
    aircraft.js           GLTFLoader, crashDeform(), weatherAircraft(), buildDebris()
    crashfx.js            smokeColumn(), firePlume(), dustHaze(), makeEmberLights()
    crashterrain.js       heightfieldGeometry() (non-uniform grid focused on the wreck), rubblePile()
    sceneCrashDesert.js   Dune Grave — dunes, furrow, hull burial, plume, spindrift
    sceneCrashCity.js     Canyon of Glass — gutted blocks, collapsed facades, rubble, fires, smoke
    sceneCrashSnow.js     Whiteout — snowfield, drifts, torn engine, ember fire, falling snow
    terrain.js / sceneDesert.js / sceneOcean.js / ships.js / reeflife.js   original shipwrecks
    presets.js            camera presets + crash scene metadata
public/models/            cargo_widebody | trijet | propliner .glb + .json
models_src/               source COLLADA aircraft (untracked)
tools/blender/            dae_to_glb.py (COLLADA→GLB) · build_aircraft.py (tear / interior / export)
shots/                    offline renders (1280×720)
```

## Project layout (shipwreck modules)

```
src/world/
  ships.js              buildFreighter(): parametric freighter hull, deck, superstructure, wreck deformation
  terrain.js            DesertTerrain (analytic dunes + wreck basin) and ReefTerrain
  sceneDesert.js        shipwreck desert scene composition + blowing sand FX
  sceneOcean.js         underwater reef scene composition + water ceiling, light shafts
  reeflife.js           coral garden, kelp, fish schools, manta ray, bubble vents
tools/shoot.mjs         headless screenshot renderer
```
