# Frontier — Air Crash Environments

Three procedural, game-ready aircraft crash-site environments built with Three.js.
Every aircraft is **modelled in code** (`src/world/planes.js`) — fuselage lofts,
airfoil wings, struts, cowlings, props, glazing and livery painted as vertex
colours — covering three eras. Each wreck then gets crash deformation,
weathering, debris fields, terrain, weather FX and scene-specific lighting at
runtime.

| Scene | What it is |
|---|---|
| **Dune Grave** (`?scene=crashDesert`) | A **WW1 fabric biplane fighter** (9 m span 10 m) that ran out of fuel over an orange dune field: nose dug into the lee slope, port wingtip buried, tail slewed, bent wooden prop, RFC roundels, one wheel in the sand, a wisp of smoke from the cowling, drifting spindrift and golden-hour light. |
| **Canyon of Glass** (`?scene=crashCity`) | A **modern widebody twinjet** (58 m, span 57 m, four engines on swept wings) down a downtown street at dusk: bow buried in a crater, tail between gutted blocks, collapsed facades and rubble aprons, leaning lamp posts, sagging cables, cordon tape, fires + ember lights in the fuselage breach and thick smoke in the canyon. |
| **Whiteout** (`?scene=crashSnow`) | A **WW2 twin-engine night bomber** (16 m, span 22 m, camo top / black belly, glazed nose, dorsal turret, 3-blade props) forced down on a frozen plateau at blue hour: belly landing, torn-off nacelle + prop lying in the snow, snow-capped fuselage, a small smouldering fire in the breach, falling snow and spindrift against a low sun. |

The original shipwreck scenes are still in the app: **Shipwreck** (`?scene=desert`)
and **Reef** (`?scene=ocean`).

**No textures, no AI-generated images, no external model files.** All aircraft
and environment geometry, colours, weathering, particles and lighting come from
code at runtime. Scene materials are flat-shaded PBR with vertex colours; dust /
soot / snow / grime are multiplied onto the baked livery per vertex at load time.
The aircraft builders (`buildWW1Biplane`, `buildWW2Bomber`, `buildModernAirliner`)
return `{ root, meta }` with `length`, `span`, `radius`, `height` and named
`anchors` (engines, breach, wing roots) that the scenes consume for placement.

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

## Aircraft builders (`src/world/planes.js`)

Each builder is deterministic (seeded) and pure Three.js — no loaders, no network:

- `loftGeo(stations, seg, { skip, inward, capStart, capEnd })` — superellipse-section loft; `skip(cx,cy,cz)` cuts quad holes (shrapnel, bomb-bay and fuselage breaches) and `inward` flips normals for interior liners.
- `wingGeo(stations, { chordSeg })` — airfoil loft along the span (+X leading edge) for wings, fins and stabilisers.
- `addRoundel(...)`, `fab(...)`, `planeMaterial()`, `glassMaterial()` — insignia discs, vertex-colour fabrication helper and the two shared materials.

| Builder | Length | Span | Radius | Anchors |
|---|---|---|---|---|
| `buildWW1Biplane` | 9.0 m | 10.3 m | 0.70 m | `engine`, `wingL`, `wingR` |
| `buildWW2Bomber` | 16.4 m | 22.4 m | 1.06 m | `engineL`, `engineR`, `breach`, `wingL`, `wingR` |
| `buildModernAirliner` | 58.4 m | 57.0 m | 3.12 m | `engineL/R`, `engineL2/R2`, `breach`, `wingL/R` |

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
    planes.js             procedural aircraft: WW1 biplane · WW2 bomber · modern airliner
    aircraft.js           crashDeform(), weatherAircraft(), buildDebris() (shared wreck dressing)
    crashfx.js            smokeColumn(), firePlume(), dustHaze(), makeEmberLights()
    crashterrain.js       heightfieldGeometry() (non-uniform grid focused on the wreck), rubblePile()
    sceneCrashDesert.js   Dune Grave — dunes, furrow, hull burial, plume, spindrift
    sceneCrashCity.js     Canyon of Glass — gutted blocks, collapsed facades, rubble, fires, smoke
    sceneCrashSnow.js     Whiteout — snowfield, drifts, torn engine, ember fire, falling snow
    terrain.js / sceneDesert.js / sceneOcean.js / ships.js / reeflife.js   original shipwrecks
    presets.js            camera presets + crash scene metadata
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
