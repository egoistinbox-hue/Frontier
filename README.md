# Frontier — Radicle & Beachhead

**Two separate demos, selected through Switch demo:**

1. **Living forest / Radicle** — the retained leafless root/oak simulation, with three inspection viewpoints (roots, oaks and road clearance).
2. **The armored landing / Beachhead** (`#dday`) — a fictional Normandy-inspired, vehicle-only campaign spanning about 1.2 km × 400 m, with six checkpoint sectors. Drive an empty half-track behind moving Sherman-inspired tanks, escape slow bunker aim, and reach the seawall checkpoint. No people are depicted.

The Inverted Sea remains removed. Switching environments deliberately reloads the self-contained document and starts a fresh session; only one simulation/renderer is instantiated. Switching viewpoints *within the forest* preserves its live growth.

An interactive 3D **root and tree-branch growth study with a driveable clearance-test vehicle**. Roots follow the exposed ground; eight roadside oaks grow spreading, gnarled, gravity-sagged crowns, while selected roots rise into arches over the road. Tip-driven 3D roots sprout at seeded locations directly on the path as model time advances; no upright saplings grow in the carriageway. In the forest demo, the collapsible field-study panel controls the model, not a game: there are no scores, objectives, countdowns, race HUDs, or leaves.

## Open

Open `deliverables/radicle.html` directly in a modern, hardware-accelerated browser. This self-contained HTML works offline, including from `file://`.

For the stable preview (Node.js 22+):

```sh
npm ci
npm run build
npm start
```

The server binds to `0.0.0.0:5173`; `PORT` overrides the port. It serves one self-contained document with gzip and no-store caching. There is no development WebSocket or external asset graph. Hash-based script CSP and `connect-src 'none'` remain enforced. Rebuild **and restart** the production server after code changes. `npm run dev` is available separately for Vite hot reload.

## Growth controls

- **Time speed:** 0.1×–128×, applied to growth only. Fixed integration substeps preserve accelerated model time.
- **Pause / resume:** stops both growth systems, not the vehicle or camera.
- **+10 s / +60 s:** pause and advance the current model. Speed presets offer 1×, 8×, 32× and 128×.
- **Model time:** elapsed root-model seconds, not a countdown or biological age. This is artistic time-lapse.
- **Root branching:** 0.3×–2× changes future lateral-site spacing without moving existing wood. Compare the same seed after Restart to see density differences from early growth.
- **Tree branch rate:** 0×–3× relative to model time; 0× holds the branches while roots continue.
- **Oak form & root arches:** gravity/sag 0×–2× changes load deflection; crinkle 0×–2× affects new internode bends. Root arch height 0–4.5 m applies on Restart (0 m restores surface-only roots).
- **Seed / Restart / ↻:** restart the entered seed or choose a new random one. Growth starts with an 18-second warm-up; restarts use six seconds. Restart retains current rate and branching settings, pause state, vehicle position, and camera.

The panel collapses with its heading and starts collapsed on narrow screens. Panel content scrolls internally on short screens. There is no rewind slider: stepping advances the current model, including any ground-click resource changes.

## Random path sprouting

Fourteen spaced root-emergence sites are seeded directly on the road, germinating at staggered model times (roughly 7–60 seconds). Each site starts one or occasionally two tapered roots. **Middle roots no longer follow a preset arch or sine-wave elevation profile.** Their tips deposit 3D positions incrementally: heading/pitch inertia, irregular internode growth drive, approximate gravity/load, local resources and stone steering determine each next step. Some rise strongly, some explore lower; they bend, droop and continue along the terrain after contact. Occasional thin descending laterals add root detail without a tree crown. Deposited positions stay fixed.

There are **no trunks, saplings or tree crowns in the middle of the path**. The eight roadside oaks and their accepted root/branch models are unchanged. Independent seeded streams preserve those systems. Site spacing excludes rocks and the starting vehicle area.

Time speed, pause, +10 s / +60 s and Restart include path growth. Tree branch rate, gravity and crinkle sliders affect the roadside branches only. The Root arch height control applies on Restart: for middle roots it adjusts a soft height tropism, not an enforced apex or clearance curve; 0 restores grounded growth. Rendering and vehicle clearance sample the same deposited 3D paths/radii. There are no hidden sapling colliders.

Use **+60 s** to inspect the growing roots, then **Test vehicle drive mode**. Tall specimens permit passage below them, but low exploratory roots and overlapping growth can obstruct the road; there is no guaranteed clear route through every seed.

## Camera and vehicle

| Input | Action |
| --- | --- |
| **W A S D** | Move the inspection camera relative to its current view |
| **Q / E** | Lower / raise camera |
| **Shift** | Faster camera movement |
| **Drag / one finger** | Orbit the inspection target |
| **Wheel / pinch** | Zoom |
| **Right-drag / two fingers** | Pan |
| **Arrow up / down** | Drive forward / reverse |
| **Arrow left / right** | Steer test vehicle |
| **B** | Brake |
| **Space** | Pause / resume growth |
| **R** | Restart the current seed |

**Test vehicle drive mode** (top right) pauses growth, collapses the panel, enables WASD or arrow-key driving, and switches to a heading-following chase camera. B brakes; **Esc** or **Exit drive mode** returns to camera inspection and restores the panel. Growth stays paused until you resume it. The drive-mode toolbar includes touch steering/throttle/brake buttons.

**Follow vehicle** reframes the camera behind/above the vehicle and follows its translation; orbit/zoom still work. WASD or Q/E returns to free-camera mode. **Free camera** stops following without snapping the viewpoint. **Reset position** restores the vehicle at its road starting point. Expand **Touch / mouse driving** for hold-to-drive buttons. Keyboard shortcuts do not interfere while editing a seed or slider, and inputs clear on window blur or hidden tabs.

The vehicle stays live while growth is paused. Small roots lift the wheel-support approximation and pitch/roll the body; larger roots, low branches, trunks, and rocks stop it. **Clearance** reports the current blocking material. Reverse/steer away or use Reset position. There are no damage, scoring, or race mechanics.

Click the road to add local resource influence for future root tips. Established root positions do not move. There is no visible marker.

## Growth and rendering

- **Roots:** persistent tip heading, local consumable resources, correlated arclength noise, bounded curvature, and conservative stone avoidance. Established horizontal positions stay fixed. Continuous shared-ring Hermite skins replace per-segment cylinders. Age-dependent thickening, taper, and delayed smaller laterals remain intact.
- **Roots and arches:** four inward-growing primary roots rise and descend along seeded, asymmetric elevation envelopes. Height, span, crest position, ascent/descent sharpness and small vertical undulations vary independently without changing the horizontal steering random stream. A broad central headroom allowance preserves a car-sized aperture at default arch settings; deliberately low height settings can remove that clearance. Lateral roots blend into raised parent heights over a longer neck. Other roots remain on the terrain, and all lower vertices stay above local ground. These are incrementally generated, resource/obstacle-steered paths, not the old race obstacle meshes. The vertical envelopes themselves are artistic prescribed shapes, not a biomechanical emergence model.
- **Oak crowns:** eight shared roadside trunk sites on both verges initiate 48 spreading scaffold limbs and up to 360 branches over four orders. Bounded, seeded internode yaw/pitch variation creates crooked growth instead of straight rods. Most scaffolds retain the spreading habit. Each tree also has one road-sweeping primary, with some additional descending limbs and inherited downward side-shoot variants. Those tips bend farther down and grow over the road, while ground reaction keeps the wood above the surface. Successive forks use parent-site tangents, thicker taper, and habit-dependent tip recovery. Rest positions stay fixed; evaluated limbs sag with distance, maturity and a gravity/load approximation. Children inherit parent deflection so forks remain connected. Continuous Catmull–Rom skins carry irregular cross-sections and generated bark. Distant background trees are static and crooked; there are no leaves.
- **Vehicle:** a local/generated 4×4 model with turning front wheels, spinning tyres, body pitch/roll, acceleration, braking, and reverse.
- **Environment:** generated bark/normal textures, procedural soil/road materials, bare forest, stones, fog, and contact shadows. No downloaded assets or runtime network dependencies.

## Files

- `src/surface-growth.js`: fixed-step exposed-root solver, terrain, stone avoidance, branching, radius, and contact heights.
- `src/root-mesh.js`: continuous root skin and procedural bark shader.
- `src/branch-growth.js`: oak-style forks, crinkled internodes, gravity/load deflection, accelerated-time integration.
- `src/path-sprouts.js`: seeded on-road germination schedule and independent root-only surface growth.
- `src/road-trees.js`: shared roadside planting and trunk attachment positions for visible trees, growth, and clearance.
- `src/branch-mesh.js`: continuous dynamic branch skins.
- `src/vehicle.js`: vehicle motion, spatially indexed clearance checks, and wheel support.
- `src/vehicle-view.js`: generated vehicle model and wheel/body animation.
- `src/environment.js`: leafless forest, road, stones, generated bark textures.
- `src/main.js`: two-environment routing; only the selected forest or battlefield renderer is started.
- `src/forest.js`: field-study controls, free/follow/drive camera, growth/vehicle integration and change-driven rendering.
- `src/studies.js`: named root/oak/clearance inspection presets and legacy-link fallback.
- `src/growth.js` and `src/race.js`: retained historical models and regression tests. The race is not imported by the current application; only the original seeded random helper is reused.

## Limits

This is a research-informed procedural graphics experiment, **not a biologically calibrated simulator**. Exposed/arching roots and rapidly extending low limbs are artistic constraints. Root extension is approximately 0.17–0.26 scene metres/second at 1×. There is no hormone transport, real soil displacement, full root–root collision solver, wood fracture, or volumetric union at forks. The oak shape is procedural and not species-calibrated. Gravity is a bounded cantilever-like load approximation, not a beam finite-element, reaction-wood or phototropism simulation. Roadside root-arch envelopes remain prescribed artistic elevation profiles; the middle-path roots instead use approximate tip mechanics, not a calibrated biomechanical simulation.

Aperture tests drive the actual vehicle proxy beneath 20 isolated default arches across five seeds. This checks each arch opening, not a guaranteed unobstructed route through all other roots, stones and hanging branches.

Vehicle clearance uses an oriented chassis proxy against spatially indexed wood samples and conservative rock footprints, not a rigid-body engine. Wheel support is approximate; the vehicle does not break branches or deform roots. Newly thickened wood may overlap a stationary vehicle: move away or reset its position. Mature-root thickening slightly raises centers to maintain the requested surface clearance.

The root network has a 3,200 committed-node / 130-root budget; dynamic oak crowns have a shared 360-branch budget. Path colonisation has separate budgets of 6,500 root nodes / 96 roots with no additional tree-branch model. Mature systems eventually settle. Hardware acceleration is strongly recommended, particularly at high growth rates. Rate controls set model-time scaling; effective wall-clock speed depends on rendering hardware.

## Verify

```sh
npm test              # retained growth, geometry, vehicle, routing and server regressions
npm run build         # normal site and standalone HTML
npm run build:html    # standalone HTML only
```

With `npm start` running:

```sh
npm run test:browser  # 128x/presets, oak controls/arches, drive mode/Esc, WASD/QE, touch, offline
npm run test:studies  # three views, state preservation, idle rendering, mobile, legacy links
npm run test:preview  # strict CSP, reload, no sockets/asset requests, network-disabled growth
```

Browser tests use packaged Chromium on Linux; on other platforms install Playwright Chromium or set `BROWSER_PATH`. `TEST_URL` overrides the server URL. Screenshots, libraries, and dependencies are ignored by Git.

The scene needs no network after loading. Report-only CSP warnings from an embedding site do not themselves block requests. The production server exposes no source files and responds at `/healthz` with the application identity. The downloadable HTML avoids the preview proxy entirely.

See `RESEARCH.md` for research provenance and the successive botanical/racing/surface-growth designs.


## Study navigation and refinements

- Open `/`, `#roots` or the old `#forest` link for **Surface roots**. Old removed-level and unknown hashes also safely fall back to this view.
- **Oak structure** (`#oaks`) frames the first roadside oak and its growing crown.
- **Road clearance** (`#clearance`) frames the current vehicle and the road ahead. **Test vehicle drive mode** remains a separate deliberate action; selecting a view does not start driving or advance model time.
- Changing views preserves the seed, growth state, pause state and vehicle position. It exits follow/drive mode and reframes the same world; no invisible colliders are introduced. Pointer/WASD input interrupts a camera transition. Reduced-motion preferences use immediate camera changes and disable orbit damping.
- Paused, settled scenes render only when geometry, camera, vehicle, viewport or quality settings change. Growth, live driving and camera movement still update normally; hidden pages skip simulation/rendering. Sub-pixel vehicle settling does not keep the renderer busy indefinitely.
- The study selector is responsive, supports keyboard focus and does not cover the mobile driving controls. The existing growth controls, 128× time-lapse, on-road roots, leafless oaks and drive mode remain available.

Ocean/kelp/fauna source, navigation, styling and their obsolete test commands have been removed. The downloadable HTML and production document now contain the retained growth application and the separately requested vehicle-only beach environment. Historical growth/race model regressions remain, but no racing interface or game scoring is reintroduced.

### Verification of the retained application

All **60** remaining model/geometry/vehicle/routing/server checks pass. Desktop/mobile growth and driving regressions, standalone local-file startup, and strict-CSP/network-disabled preview checks pass. The study-navigation suite also passes against the production document: all three views preserve time/seed/renderer, removed links fall back to roots, paused settled rendering stops, drive mode exits correctly, mobile controls remain accessible, and direct local-file oak inspection works. Root/oak/clearance and mobile renders were inspected; the clearance view now keeps the vehicle visible rather than behind the desktop control panel. No hardware frame-rate claim is made.

### Blank-preview recovery (3.0.1)

The page now includes inline loading/failure UI before the application loads. It clears only after the first rendered frame; unavailable WebGL, startup errors and graphics-context loss show recovery actions instead of an empty screen. JavaScript-disabled browsers retain a readable explanation.

For Arena's embedded preview, run `RADICLE_EMBED_PREVIEW=1 PORT=3000 npm start`. This explicit compatibility mode reports CSP violations without blocking host-injected preview scripts. Ordinary `npm start` retains enforced hash-based CSP. An injected-script conflict is a possible compatibility issue, not a confirmed diagnosis of the reported external white screen.

Verification: **64 unit tests pass**; `TEST_URL=http://localhost:3000 npm run test:startup` passes first-frame startup, context loss/restoration, sandboxed iframe, unavailable WebGL and disabled-JavaScript checks. The preview suite passes reload and network-disabled rendering in compatibility mode. These local checks do not establish external preview-proxy reachability. Use the fresh port-3000 live preview, preferably in a new tab, rather than a stopped older server.

### Open another demo from the UI

The app opens directly into **Surface roots** (or a bookmarked view). The compact current-demo card has a **Switch demo** button: open it to choose Surface roots, Oak structure or Road clearance. Selecting a card closes the picker and reframes the same live forest, preserving the seed, growth and vehicle. Escape, the close button or the outside backdrop dismisses the picker without switching. The native modal traps focus; scene shortcuts are ignored while choosing. Desktop/mobile and standalone navigation regressions pass, including modal dismissal, focus restoration and retained simulation state.


## Beachhead — armored landing

Open **Switch demo → The armored landing**, or add `#dday` to the preview URL. Read the briefing and choose **Begin landing**. The first demo remains the default; forest viewpoints are correctly labeled as viewpoints, not extra environments.

- **WASD / arrow keys:** manual drive and steering, automatically disengaging cover assist.
- **Shift:** accelerate to a higher top speed (13.5 m/s vs 8.6 normal; the tank convoy advances at up to 5.2 m/s).
- **Space:** brake. **C:** toggle tank cover assist. **V:** toggle battlefield inspection.
- **Cover assist:** follows the left tank, then flanks around its hull for the final approach to the wall. This is not invulnerability: HUD reports how many of three firing lines are actually blocked, and crossfire can reach around armor.
- **Pause:** freezes combat and movement. **Inspect sector / V:** holds the simulation while allowing orbit/zoom/pan. **Campaign map:** frames the entire 1.2 km operation. Numbered checkpoint buttons inspect a sector without moving the vehicle. **Restart:** returns vehicles, guns, health and objective to the briefing.
- **Mobile:** on-screen direction, fast and brake buttons; portrait controls leave the player vehicle visible in the center.

Tanks and maze barricades use 3D box intersections to stop shots. Gun aim is rate-limited to 0.115 rad/s (about 6.6 degrees/s), with burst/recovery cycles and barrel-aligned projectiles. Machine-gun rounds have travel time and short moving tracer streaks (at most 1.7 m)—there are no persistent aim lines or full-distance laser beams. Physical tank, barricade, pillbox and hedgehog collision prevents driving through the defensive layout. Damage is deliberately forgiving; passing each of five intermediate checkpoint gates records a recovery point and resupplies the convoy without ending combat; reaching the final command wall completes the campaign. There is no persistence after reload, multiplayer or simulated personnel.

The procedural scene includes sloped armored hulls, cast-style turrets, barrels, suspension/road wheels, animated individual track shoes, empty half-track interiors, identification markings, stowage, landing-craft ramps, beach ruts/craters/shingle, hedgehogs, a painted seawall checkpoint, wire, bunker embrasures, distant ships, moving water/foam, sky/clouds, smoke and tank dust. Static hardware is batched by material and track shoes instanced. These are recognizably equipment-inspired procedural approximations, not licensed museum scans or photorealistic/historically exact vehicle assets. Layout, armor and ballistics are deliberately simplified; see research notes.

Validation: **95 unit/model/server checks pass**. `npm run test:dday` verifies cross-demo navigation, a single renderer per environment, briefing/start, manual/boost and assisted control, pause/inspection, wall checkpoint, reset, return to the forest, mobile touch UI and offline-file startup. Existing forest-study and preview/offline regressions also pass. Local technical/visual checks do not establish performance on every device or user visual acceptance.


### Fortified battlefield revision (3.2.0)

The supplied miniature images informed **original procedural architecture**, not imported commercial models: three reinforced gun bunkers with faceted sloping shells, deep wraparound embrasures, roof collars/hatches, ventilators, bolt plates, maintenance ladders, machine-gun receivers, feed boxes and perforated barrels. Two smaller unoccupied pillboxes and connected ribbed parapets extend the complex. No miniature figures, logos or skull emblems are reproduced.

- **Maze and paths:** three staggered defensive rows plus L-shaped returns and side pockets; armored barricades, rounded sandbag stacks, eight sand mounds, route stakes, packed-sand paths and curving track ruts. Shared layout data controls visible structures, collision, bullet cover and the convoy's left-right-left route. Wide gaps keep all three armored approaches navigable.
- **Destructible tanks:** hull integrity is shown in the convoy strip. Repeated hits and aircraft blasts can destroy tanks. Destroyed vehicles stop, darken, tilt their turrets, burn/smoke and remain colliding ballistic cover. Restart restores intact materials and the full convoy.
- **Impact aircraft:** unmanned propeller aircraft approach from inland, commit to a fixed ground target with a six-second warning, dive, crash and produce blast damage, debris, fire and smoke. They cannot home onto a vehicle after committing. The first two scheduled attacks threaten other convoy tanks, leaving the assisted lead route completable; manual vehicles can still be caught in a blast. The strike-zone marker can be hidden with the HUD checkbox.
- **Inspect battlefield / V:** holds simulation and opens a broad tactical view of the maze. Orbit, pan and zoom to inspect fortifications or return to the chase camera.

`npm run test:battlefield` adds browser checks for the five bunker assets, active aircraft, short tracer geometry/no aim beams, a real simulated aircraft impact, charred burning tank state and clean reset. Dedicated model regressions cover route continuity, barriers, terrain relief, tank destruction, blast falloff, committed target immutability, aircraft crashes, bounded effects, pause, complete assisted traversal and mixed indexed/non-indexed geometry batching. Desktop/mobile navigation and the existing forest regressions remain verified. Geometry/render counts are diagnostics, not a frame-rate promise.


## Long campaign and reference-wall rebuild (3.3.0)

The previous short field and repeated tapered block barricades were explicitly rejected. The replacements are **continuous sloped parapets**, not the old modules with more decorations: a wide inclined outer glacis, broad flush armor plates, slim bolted seams, coping, recessed paneled inner wall, low rear parapet and a fighting passage. Connected angled runs and elbow landings form redoubts and gateway walls. This follows the supplied references' architectural profile while omitting figures, branding and skull ornaments.

The playable axis is **1,205 m** from the landing start to the final capture line; lateral driving bounds span **400 m**. Tanks and vehicles retain their metre-scale geometry. Six sectors contain **18 gun bunkers**, **12 smaller pillboxes**, over **200 connected defensive segments**, **36 sand mounds**, winding approach paths and checkpoint gates. Sector geometry is batched by material and nearby-sector visibility limits routine rendering; the campaign map reveals the full layout. Background land and sea continue beyond the playable area instead of exposing a rectangular floating board.

| Checkpoint | Sector | Approximate advance from landing start |
| --- | --- | --- |
| 1 | Shingle breach | 213 m |
| 2 | Battery approach | 403 m |
| 3 | Trench crossroads | 603 m |
| 4 | Ridge redoubt | 803 m |
| 5 | Inner defenses | 1,003 m |
| 6 | Command seawall | 1,205 m |

Intermediate checkpoints are captured **after passing through their gateway**, not treated as the finish. Each updates the objective and checkpoint strip, restores health/convoy integrity and records an in-session rally position. Destroyed tanks replaced at resupply leave persistent recent wrecks. **Retry CP N** (also available after vehicle disablement) restores the last rally with a repaired vehicle and convoy, preserving earlier checkpoint progress; before CP1 it retries the landing. Only CP6 ends the operation. Full restart clears the campaign. Checkpoints are not saved across page reloads.

**Inspect sector** frames the current sector; **Campaign map** frames all six. Clicking numbered checkpoint buttons only inspects that sector—it does not teleport the vehicle or grant progress. The default assisted run completes the full route in about four model minutes, including the final flank; manual boost allows different pacing. This is a usability check, not a race timer or frame-rate claim.

New regressions verify metre-scale extent, all-sector open routes, angled collision alignment, the wall's untapered glacis/recessed-passage geometry, intermediate capture without premature completion, resupply, checkpoint retry and full six-checkpoint traversal. Browser checks exercise the campaign map, sector inspection, progress markers, recovery after disablement and reset, with reviewed front/rear parapet and full-map captures. The retained forest remains a separate demo.
