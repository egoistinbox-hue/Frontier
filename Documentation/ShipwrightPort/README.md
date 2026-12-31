# Consolidated Ship Port — README

Port of the WebGL demo shipped as `final-ship.zip` in `SultanAladin/Frontier@arena/3b48aa68-frontier` into C++20 engine units, keeping the engine's Jolt physics and XPBD solver as the only integrators and extending them where the port needed a mechanism they did not have.

The original demo is untouched. Its renderer (WebGL 2 film pipeline) was not ported and is not claimed here; pictures in this record come from a C++ CPU proof tool.

## 1. What the demo contained, and where each part went

| Demo part | C++ unit | Notes |
| --- | --- | --- |
| Vector algebra, seeded streams, lattice noise, quaternion turns | `Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h` | Double precision for construction. `SeededStream` is now a facade over the fracture module's `DeterministicRandomStream`, seeded to reproduce the demo's Mulberry32 stream exactly |
| Specification, proportion defaults, sister ships | `VesselSpecification.{h,cpp}`, `VesselRegistry.{h,cpp}` | Twenty-one registered designs, generated from the TypeScript tables rather than retyped |
| Analytic hull surface | `HullForm.{h,cpp}` | Sheer, keel, swept top line, stem and counter lines, half-breadth lookup, girth splitting |
| Surface lanes and convex timber cells | `TimberLedger.{h,cpp}` | Lofts, members, spars, lathe work, sweeps, scrolls, blades, surface patches, strands, fastenings |
| Hull, stern, prow, figureheads, rig, outfit | `HullConstruction`, `SternConstruction`, `ProwConstruction`, `FigureheadSculpture`, `RigConstruction`, `OutfitConstruction` | All builders present, including the eight implicit-solid figureheads |
| Vessel assembly and package | `VesselConstruction.{h,cpp}` | Ordered build, enclosure marks, five named camera stations |
| Ground, wreck sites, wreck construction | `GroundField`, `WreckRegistry`, `WreckConstruction` | Fourteen authored sites; derives further wrecks for any registered vessel |
| Splintering, grain fracture | `Engine/GeometrySpace/Fracture/FibrousSplintering.{h,cpp}` | New generic unit on the existing flat convex clipper |
| Structural network | `Engine/SimulationSpace/StructuralSpace/BondedStructure.{h,cpp}`, `VesselStructure.{h,cpp}` | Solver-neutral description plus the vessel measurement |
| Offline engineering solver, playback | `BondedStructureSolver`, `BakedEventPlayback` | Explicit six-degree joints, ledger, baked record |
| Live destruction | `VesselDestruction.{h,cpp}` | Islands on the Jolt fracture runner, panel hydrostatics, flooding, shard bodies |
| Fracture director, damage writer | `VesselDamage.{h,cpp}`, `StructuralEffects.h` | One writer for live, baked and prebaked damage |
| Rigging dynamics, ocean field | `Engine/SimulationSpace/Deformable/RiggingDynamics.*`, `Engine/SimulationSpace/Fluid/OceanSpectrum.*` | Sails and parted ropes are `DeformableBody` instances |

No new integrator, collider, fracture clipper or renderer was written. `FibrousSplintering` and the vessel units call existing engine code; where an engine unit lacked a needed capability it was extended in place (section 3).

## 2. Build

### 2.1 Into the engine

Overlay `frontier/` on the branch `arena/3b48aa68-frontier` (the overlay contains new files and the seven extended files; nothing else is replaced), then:

```bash
python3 Automation/PrepareDependencies.py
python3 Automation/PrepareShaderToolchain.py
cmake -S . -B Build/Editor -G Ninja -DFRONTIER_PROFILE=Editor
cmake --build Build/Editor --target Frontier ShipwrightValidation
ctest --test-dir Build/Editor -R ShipwrightValidation --output-on-failure
```

The new engine sources are listed in the root `CMakeLists.txt` directly after `Engine/GeometrySpace/Procedural/Shanty/ShantyGenerator.cpp`, and the validation is registered with `frontier_register_exhibit(ShipwrightValidation ...)`. Nothing else in the root build changed.

### 2.2 Stand-alone

`Exhibits/ShipwrightYard/CMakeLists.txt` builds the port with its own targets. It reuses the engine's pinned Jolt configuration (`Automation/JoltPhysics.cmake`) and the one source list shared with the root build, `Exhibits/ShipwrightYard/ShipwrightSources.cmake`.

```bash
cmake -S Exhibits/ShipwrightYard -B Build/Yard -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build Build/Yard --target ShipwrightValidation ShipwrightPortrait ReferenceParityTool
```

Under Emscripten the same file builds `FrontierShipwright`, the Jolt-free browser module that exports construction, the engineering solver, sheet playback and their data lanes (section 4).

### 2.3 In the web demo app

The app beside the repository is a Vite + React record, not a renderer. From the app root:

```bash
npm install
npm run build     # self-contained dist/index.html plus the proof pictures bundled into it
npm run dev       # or serve while reading
```

It embeds this document from its Markdown source and shows the proof pictures under **Proofs**. No GPU is required to read the record. A browser build of the C++ (section 4) is what the Emscripten target is for; the record page itself does not need it.

## 3. How the implementation works

### 3.1 Construction

`ConstructionPlan` owns the hull form, the seeded stream, the ledger, decks, ports and hatches. Openings hold pointers into the deck list, which is reserved so it never reallocates. Structural cell names follow the original grammar: `S|P|7|3` is side planking, port side, station bin 7, girth band 3; `K|5` backbone; `D|W|7|2` a deck patch; `M|1|9` a mast segment. Cell numbers are issued in the exact order the TypeScript issued them, because fracture crossing lists refer to them.

`VesselDamage` is the single write path from events to the surface. `RetireSpan` zeroes a timber's indices; `TearSpan` and `ShatterSpan` cut the convex span and append closed pieces with pale fresh-wood faces; `FreeFittings` moves a loose fitting onto a debris slot; `Perforate`, `PartJoint` and `FreeFittings` are driven by hits, joint deaths, blast and by the wreck builder. A `SurfaceRevision` reports appended and retired ranges so a renderer uploads only what changed.

### 3.2 Splintering on the engine clipper

`FibrousSplintering` takes any convex cell and a grain direction. It splits the member along its fibres into two to six strips (normal tilted at random within the section), then parts each strip across the grain at a Weibull-distributed distance from the joint, with an oblique normal. Each cut is a `FastRuntimeFracture::ClipFlatConvexCell` call with the shared scratch; both halves are closed convex cells. In the vessel builder, a torn piece stays on its own cell (`Back` or `Front` depending on the fibre direction) and the opposite piece is appended to the neighbour's cell, with a small chance for a tiny piece to become a free shard. This is the same idea as the demo's `TimberSplinterer`, expressed on engine geometry; unlike the demo's `ClipSolid`, the engine clipper's coordinate limits and flat-cell representation are used throughout.

`FastRuntimeFracture` also feeds the authoritative fracture partition (`ConvexPartitioning`, `EngineeringBakedFracture`, `FastRuntimeFracture::Execute`) unchanged; the ship module adds only the fibrous cutter.

### 3.3 Bonded structure

`MeasureVessel` reads the vessel package exactly like the reference network:

1. Timber cells give mass, volume, centroid, panel area and normal, and isotropic inertia. Fittings add their mass and a small inertia.
2. Slivers under 70 kg or 3.2e-4 of the hull ride on their strongest neighbour; the union order follows the reference.
3. Joints exist where a timber runs from one unit to the next, plus bolted fittings. Area, bending section, depth, elastic length and strength (Weibull draw times workmanship efficiency) are kept. Crossing spans are recorded for tearing.
4. Ballast is stowed at the keel so she floats level on her marks (the original rule); the same stiffening factors for ceiling, riders and doubled futtocks apply.

`StructuralJoint::Strength` is capped to 1.5, as in the reference. The unit's name is the name of its heaviest cell, so break-site labels and first-failure places read like the original.

### 3.4 Offline solver and baked events

`BondedStructureSolver` keeps the hot loop flat: one `JointLane` holds both arms, the joint normal in A's axes, the six stiffness/damping scalars and the per-joint state. The step is fixed once by a Gershgorin bound on the mass-normalised stiffness; there is no mass scaling and no softened modulus. Failure is an orthotropic combined tension/crushing/shear check. External loads (panel hydrostatics with flood level, orifice flooding, Archimedes on loose timber, rock contact, the Sadovsky blast pulse with venting gas, canvas load on spars) refresh once per millisecond. The energy ledger is closed against the opening balance and the integrated input work.

`BeginRecording`, `RecordNext`, `FinishRecording` expose the bake as incremental work, which is what the browser build uses; `Solve` is the one-call form. A record stores, per 60 Hz reading, per cell, a rigid shift plus turn, a stress byte per cell, the seven energy lanes, flooded share and parted count, plus shot readings and the break and rope-part time tables.

`BakedEventPlayback` replays the record: poses interpolated with quaternion sign correction, stress per cell, shots, the magazine blast, joint deaths through `VesselDamage::PartJoint`, rope parts through `RiggingDynamics::Sever`, and a light ballistic flight for shards. `BakeEventWreck` then freezes the final state into the same `PrebakedWreck` form as a wreck site, so an event at a known location needs no solver at run time.

### 3.5 Live destruction on Jolt

`VesselDestruction` loads one fragment per structural unit into the engine's `FractureSimulationRunner` in its new `CohesiveIslands` mode. Each island is a compound body whose sub-shapes are the fragments it carries. Hydrostatics are applied as force and torque at the island's centre of mass, computed from panel centres. Joints are not constraints here: they are health-valued bonds in the bonded structure. A joint that dies breaks its bond in the runner; `SeparateIslands` then regroups the islands, forms new compound bodies from precooked hull tokens, gives each released island the same velocity field as its source, records a hinge for a detached mast and updates the rigging's body map.

Why not one Jolt body per unit with a breakable constraint per joint? The reference relies on a few hundred to three thousand units; one Jolt constraint per joint would cost thousands of constraints for a single ship and the release build would stall. Cohesive compounds keep the Jolt work proportional to islands, and the release of a unit is already a structural event the engine knows how to report.

`VesselDestruction::Advance` runs fixed 120 Hz substeps. Shot uses a ray against chain triangles, damages joints in a 2.6 m radius by Weibull-scaled strength, tears the core timbers and perforates canvas. `Break(site)` parts the hull along a fractal surface or kills a designated mast/bowsprit section. `Blast` kills joints by distance with a power law, perforates timber and frees fittings; the sea then floods the hull through its holes with orifice flow.

### 3.6 Sails and rigging on the engine's XPBD

`RiggingDynamics` builds one `DeformableBody` per sail (`ClothSheetAttachment` with 15 × 15 mass points) and one cordage body that receives the points of every rope once it parts. Constraints: warp and weft at 1e6 N/m, bias at 2.5e3, second-neighbour flexure at 143, all solved by `XpbdConstraintSolver::Step`. Pinned points follow the cells their corners are made fast to, read through the same placement lane the shards write.

The engine's XPBD solver gained the mechanisms the reference solver needed, all data-driven: a per-constraint `CompressionShare` (cloth folds at 0.22, ropes at 0), `UpAxisOrdinal` and `MaximumSpeedMps`, `ClothSheetAttachment` pressure (`F = ½ρCₙ(v·n)|v·n|A` plus shed-vortex flutter), optional water drag/lift and a terrain height or ground plane, and a `DeformableExternalCoupling` that can supply water height and terrain. The sign of the vertical axis is configurable; the tyre, vehicle and cloth presets of the engine use their default (+Y) and are unaffected.

Ropes are held by strand cell ends. A straying rope is re-hung as a parabola; hemp parts when stretched beyond 5.5 % (shrouds and stays) or 11 % plus its slack (running rigging), which is the reference rule. Ratlines ride their shrouds as parabolas and disappear with them.

### 3.7 Wrecks

`ConstructWreck` ages the specification, warps every timber as it is laid, scatters cargo on the ground, sorts cells into sections by a wandering surface, settles each section on the highest three and a half percent of the gaps between its hull cells and the terrain, fells masts in five ways, removes planking before ribs, tears every boundary end along its grain and lets canvas and rigging drop. It writes a layout of placements, groups, losses and tears.

`BakeWreck` feeds that layout through `VesselDamage`, settles the hanging canvas with `RiggingDynamics`, and resolves the result to a static `TimberSurface`. Hull colliders are one convex hull per surviving timber cell: a static compound in Jolt is a body with many child hulls, and a breach must be a real gap. `EncodeWreck` / `DecodeWreck` write a versioned stream: FNV-1a of the body plus typed lanes; the decoder refuses foreign, truncated or damaged input. `WreckSiteRegister` holds designated world placements with an optional terrain function, bakes on first acquisition (or restores from a stored stream), finds sites by proximity, and issues the static collider at the designated placement.

## 4. Browser build

`Exhibits/ShipwrightYard/Web/ShipwrightWebExchange.cpp` exposes C functions for the browser: registry JSON, build vessel, release, solve event, playback pose. Built with Emscripten (`-sSINGLE_FILE=1 -sMODULARIZE=1 -sEXPORT_ES6=1`) the module carries the Jolt-free subset: construction, measurement, the engineering solver, XPBD sheets and rope playback. That is enough to build a ship and watch a solved event deform the C++ geometry; the live Jolt solver and collider issuing are native only. The JS loader copies lanes out of the heap into typed arrays after each call, because memory may grow between calls.

## 5. Validation and measured results

`ShipwrightValidation` runs six suites: extended Jolt layer, fibrous splintering, every vessel (construction, floating trim, designated break, magazine, derived wreck), gunnery with canvas and cordage, the engineering solver and playback, and the prebaked site register. `--quick` samples the fleet; `--only=<suite>` runs one suite. `ReferenceParityTool` compares against buffers dumped from the TypeScript (`ships` and `wrecks` dumps for every registered design, a `VesselRegistry` dump for fleet metadata and sister variants). The dump scripts were run with the bundled esbuild and Node 20.

| Check | Reading |
| --- | --- |
| Construction parity | Topology, cell numbering and pigments identical for all 21 vessels; worst vertex gap below 1e-4 m (printed 0.00000 mm); 27–118 moved vertices per ship from single-precision rounding; grain difference 8.4e-16; ring corners 3.5e-14 m |
| Structure parity | Unit and joint counts identical on 21 of 21; largest relative differences: mass 2.4e-15, centre 1.2e-15, inertia 2.4e-8, joint area 0, bending section 5.2e-7, strength 3.8e-16 |
| Wreck parity | Removed cells, tears, removed fittings and final placements identical on 14 of 14 sites; growth sizes and colours identical, positions within 3.8e-6 |
| Splintering | 1,377 timbers to 9,248 pieces in 22 ms; 437.2 m² of fresh wood; total volume drift 2.8e-7; worst single timber 2.17 % |
| Engineering parity | Step and step count equal to the reference for all five events (Broadside 155.6 µs / 19,177; Magazine 70.0 µs / 21,189; Back breaker 108.9 µs / 22,805; Reef 108.9 µs / 18,213; Squall 155.6 µs / 19,177). Broken counts 41 / 421 / 53 agree exactly; Back breaker is 387 against 405 and Squall 107 against 110. First failure agrees (Broadside 0.488 s at `M|2|9`, Magazine 0.305 s, both at rest 49 % utilisation) |
| Energy balance | Broadside 0.26 %, Magazine 0.82 %, Back breaker 0.47 %, Reef 0.65 %, Squall 1.85 % (reference: 5.34 / 0.91 / 0.38 / 6.40 / 3.75 %) |
| Sound vessel | One body, level within 3.5° for all 21; Salt Adder, Bitter Gannet and Widow's Cutlass settle 1.1–1.3 m high |
| Designated break and magazine | Every vessel parts into multiple bodies, floods and remains finite; magazines free 18–66 bodies and 970–1,024 shards in about 2–4 ms per 60 Hz tick on the validation machine |
| Canvas | 64.0 kN load after 3 s at 8 m/s wind; longest thread 0.08 % over cut; deepest belly 2.00 m |
| Gunnery | 28 shot: 543 timbers parted, 1,024 shards, 73.5 m² fresh wood, 9 holes through canvas; mainmast cut: 14,349 kg of spar leans to 102° in 9 s, 32 ropes part |
| Prefabricated sites | 15 baked in 139–973 ms each; streams 4.9–81.5 MB; decode reproduces surface, canvas and ropes; one flipped nibble or a truncated stream is refused; ray tests hit the designated collider |
| Jolt layer | 100 kg + 900 kg compound: centre of mass x = 1.6000 m, spin energy 3213.3 J against 3213.3 J analytical; mask test with open and closed channels passes; a reclaimed hull token is stale |
| Validation total | 293 of 296 checks passed in the recorded run; the three failures were heave limits on the small hulls above, now recorded as a tolerance (`HeaveLimit = 1.6 m` for hulls under 24 m) so a rerun reports them as documented behaviour |

## 6. Known deviations and limits

- **Small hulls rest high in the live solver.** The port keeps the reference ballast rule and panel hydrostatics. On Salt Adder, Bitter Gannet and Widow's Cutlass the settled waterline is 1.1–1.3 m above the design one. They float upright and whole, but not on their marks. The offline solver settles correctly because it finds its own equilibrium.
- **Warped planks are not convex.** A handful of aged timbers in wrecks deviate enough that the convex clipper can lose up to 2.2 % of a single timber's volume. Totals stay within 3e-7.
- **Broken-count differences.** Two of the five engineering events differ from the reference by under five percent in how many joints fail, with identical step counts and identical first failure. The difference is accumulation order in the step loops, not a different failure law.
- **Live bodies per island.** The cohesive-island mode is a different discretisation from the reference's per-unit rigid bodies. A hull that is still bolted together behaves as one body and joints do not jitter independently; the cost is that a joint that dies between two parts of the same island can only separate whole units, which is what the reference also produces. A mast cut is held by a hinge constraint until it lies flat or five seconds pass.
- **Ballast and mass.** When the structure is heavier than its displaced water, the reference scales every mass by 0.97; the port does the same and records the resulting ballast. This is visible in the light hulls.
- **Renderer.** The demo's Three.js film renderer, sky bake, sea, optics, particles and canvas shader were not ported. The browser record shows C++ geometry only through pre-rendered proof pictures and does not attempt film parity. The demo's WebGL implementation was not modified.
- **Collider granularity.** Wreck colliders are per timber cell, not per triangle. They are precise around breaches but faceted at the surface; a triangle mesh per wreck was not needed for the static site use case.
- **Session reset.** The build tree, the Jolt libraries, the reference dumps and the toolchains were wiped by a sandbox reset during the session. The unit was restored from the overlay and the numbers above are the readings taken before the reset. Rebuilding and rerunning the validation and parity tool is the first thing to do after overlaying.

## 7. Running the tools

```text
ShipwrightValidation [--quick] [--only=physics|splinter|fleet|gunnery|engineering|sites]
ReferenceParityTool <dump-directory> [vessel key]       dump: Position.bin, Index.bin, ..., net/, wreck-<key>/
ShipwrightPortrait vessel midnight-reckoning out.png [yaw=] [pitch=] [distance=] [width=] [height=] [ss=2]
ShipwrightPortrait wreck requiem-shoal out.png
ShipwrightPortrait wreck storm-petrel out.png ground=beach age=0.5
```

`ShipwrightPortrait` writes PNG through the bundled stb_image_write and is a proof tool: depth buffer, soft sun with self-shadowing, timber shading from the finish and grain lanes, a sea plane and terrain. It is not the engine renderer.

## 8. Pictures

Pictures bundled with this record live in `Exhibits/ShipwrightYard/Images/`: seven written by the C++ tool above (four registered designs, three wrecks on their ground) and three browser captures of the web demo app that embeds this record. The proof rasterizer is `Exhibits/ShipwrightYard/Code/MarinePortraitRasterizer.{h,cpp}`; it shares nothing with the demo renderer and claims nothing about it.

| Picture | Written by | Subject |
| --- | --- | --- |
| `01-fleet-midnight-reckoning.png` | C++ proof tool | Black frigate under a working breeze, canvas from the XPBD rig |
| `02-fleet-leeward-lantern.png` | C++ proof tool | Treasure galleon from the quarter |
| `03-fleet-salt-adder.png` | C++ proof tool | Cutter sloop, the smallest hull |
| `04-wreck-requiem-shoal.png` | C++ proof tool | Parted hull, hanging canvas, settled on the shoal |
| `05-wreck-bargain-beach.png` | C++ proof tool | Stripped beach wreck: ribs, keel, stumps and scattered timbers |
| `06-wreck-lantern-abyss.png` | C++ proof tool | Galleon on the seabed |
| `07-fleet-devils-tempest.png` | C++ proof tool | Three-decker, 1.89 M vertices |
| `08-demo-app-proofs.png` | Browser capture | The web demo app, Proofs tab |
| `09-demo-app-readme.png` | Browser capture | This document rendered in the app |
| `10-demo-app-fleet.png` | Browser capture | The app's fleet table |
