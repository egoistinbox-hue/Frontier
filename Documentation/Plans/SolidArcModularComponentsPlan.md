# SolidArc Modular Components, Procedural Prop Library & Colour Channels Plan

**Date**: 2026-12-04  
**Branch**: `arena/65bd1caf-frontier` (imported from `eosclient0003-ctrl/Frontier` @ `arena/29fff9cb-frontier` `f7473fd`)  
**Workspace**: `FrontierSketcher` (`Engine/Workspaces/ParametricSketcher/`) — SolidArc

---

## 🧩 TL;DR

SolidArc previously stored 12 commercial production B-rep builders only inside C++ validation code (`SolidArcProductionEquipment.cpp`), unreachable from the workspace UI and fixed to hardcoded constants, while the remaining studio, garage, and architectural props lived outside SolidArc as raw triangle concatenations (`Projects/AutoSpace/Source/Geometry/StudioProceduralSurface.cpp`). This plan brings every prop into SolidArc as an **exact parametric B-rep modular component**, adds **schema-driven controls with conditional boolean/choice visibility**, adds **per-part RGB + metallic/roughness/emissive colour channels** rendered on GPU in `.slang`, and persists everything natively inside **`.solidarc`** (both reusable component presets and live-editable documents).

---

## 🔍 1. Current-State Audit

| Prop Group | Previous Location | Previous Representation | Reachable in SolidArc UI? |
| :--- | :--- | :--- | :---: |
| 12 Commercial Production Equipment | `Document/SolidArcProductionEquipment.cpp` | Exact B-rep `FeatureTree`, hardcoded constants | 🔴 No (validation binary only) |
| Garage & Workshop Props (`tool-chest`, `tool-cart`, `workbench`, `air-compressor`, `tire-rack`, `diag-cabinet`, `CarLift`, `WindFan`, `Workstation`, `FlightCases`, `CeilingTruss`) | `Projects/AutoSpace/.../StudioProceduralSurface.cpp` | CPU triangle soup (`AddBox` / `AddTube`) | 🔴 No |
| Architectural Props (`Stair` inside `GarageShell`, `WorldBSunsetDeck` pillars/arch/deck, `TrafficCone`, barriers) | `StudioProceduralSurface.cpp`, `Lobby4TrainingGroundLevel.cpp`, `Content/Geometry/Primitives/` | Triangle soup / static `.GeometrySpace` | 🔴 No |
| Colour Channels | `SketcherMatcap.h` / `SketcherSurface.slang` | Matcap name string only; no RGB / metallic / roughness channel | 🔴 No |
| Modular Component Save | `SolidArcContainerCodec.cpp` | `FeatureTree` + compiled pillars; no component schema or control readings | 🔴 Partial (static tree only) |

---

## 💡 2. Architecture Decisions

**Legend**: Fidelity / Reusability: 🔴 = highest/best, 🚩 = medium, ✔️ = low; Implementation Risk: ✔️ = lowest/best.

| # | Option | Exact B-Rep Fidelity | Live Conditional Controls | Reusable `.solidarc` Presets | Implementation Risk | Verdict |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 🥇 | **A — Native `[ModularComponent]` schema inside `.solidarc` + deterministic B-rep re-authoring via shared `SolidArcCadAccumulator`** | 🔴 | 🔴 | 🔴 | ✔️ | **Selected** |
| 🥈 | B — Embed `ProceduralGeometryRegistry` triangle meshes as reference surfaces | ✔️ (polygon soup) | 🚩 | 🚩 | 🚩 | Rejected: violates SolidArc B-rep mandate |
| 🥉 | C — Static `.blend` / `.GeometrySpace` imports per prop variant | ✔️ | ✔️ (none) | ✔️ | ✔️ | Rejected: not procedural, combinatorial explosion |

### Why Option A Wins
1. Every control edit re-authors a genuine constrained `FeatureTree` (sketches, extrusions, revolutions, lofts, G1 pipe sweeps, General Fuse Booleans, rolling-ball fillets), so the result stays editable face-by-face in SolidArc and exports cleanly to STEP / STL / `.solidarc`.
2. Reusing the proven `EquipmentCadAccumulator` (extracted to `SolidArcCadAccumulator.h`) preserves all B-rep kernel mitigations from `SolidArcCommercialEquipmentReport.md` (G1 elbow rounding, analytical carrier intersections, non-coplanar cut margins).
3. `.solidarc` stays one unified container: Tier 1 TOML gains `[ModularComponent]` + `[Appearance.ColourChannels]`, while Tier 2 keeps `EmbeddedGeometrySpace`, `EmbeddedParametricCurves`, and optional `BSDF`/`VSDF`.

---

## 🧩 3. Schema: Conditional Controls & Colour Channels

### 3.1 Control Categories & Conditional Visibility

| Category | UI Control | Example (`Architectural.Stair`) |
| :--- | :--- | :--- |
| `Scalar` | Unit-tagged drag slider (`m`, `mm`, `deg`) | `StepGoing` (`0.28 m`), `StairWidth` (`1.20 m`), `TreadThickness` (`0.045 m`) |
| `Count` | Integer slider | `StepCount` (`1 … 40`), `PostSpacingSteps` (`1 … 6`) |
| `Toggle` | SolidArc switch | `RailingEnabled`, `RisersClosed`, `MidRailEnabled`, `BalustersEnabled` |
| `Choice` | Segmented selector / dropdown | `HeightMode` (`Riser Height` / `Total Rise`), `StringerStyle` (`Sawtooth` / `Closed Channel` / `Mono Spine` / `Floating`), `RailingSides` (`Left` / `Right` / `Both`) |

**Chained visibility rule**: each `ModularControlDescriptor` declares `Visibility` + `GatingKey`/`GatingReading` (and an optional second toggle `SecondaryGatingKey`/`SecondaryGatingReading`). Visibility is evaluated recursively against current readings:
- `RailingEnabled = off` hides the entire Railing group (`RailingSides`, `RailingHeight`, `PostSpacingSteps`, `PostThickness`, `HandrailRadius`, `MidRailEnabled`, `BalustersEnabled`).
- `MidRailEnabled = on` (inside Railing) reveals `MidRailHeight` + `MidRailRadius`.
- `HeightMode = Total Rise` swaps `RiserHeight` → `TotalRise` (`Riser = TotalRise / StepCount`).
- `StringerStyle = Floating` hides `StringerThickness` / `StringerDepth`; `Mono Spine` centres one spine beam.

### 3.2 Colour Channels (`[Appearance.ColourChannels]`)

| Field | Meaning | GPU Transport |
| :--- | :--- | :--- |
| `Name` / `Caption` | Stable channel key (`Treads`, `Stringers`, `Railing`, `Hardware`, `Diffuser`) | Index `1 … 255` in face word bits `17 … 24` (`0` = neutral) |
| `LinearRgb` | Linear-sRGB albedo / MatCap tint (stored linear in TOML; packed via `ConvertLinearToSrgb` for UNORM display targets) | `StructuredBuffer<float4>` binding 3 (`RgbMetallic.rgb` display-sRGB) |
| `Metallic` · `Roughness` | Studio dielectric ↔ conductor response | `RoughnessEmissive` `.x` / `.y` (slot 0 reserved neutral) |
| `Emissive` | Self-lit diffuser / tally multiplier | `RoughnessEmissive` `.y` |

Body assignments persist in `Appearance.BodyColourChannels` (with optional per-face `FaceColourChannels`) and survive regeneration because body keys (`Extrude#N`) and persistent face names are re-resolved by channel name.

### 3.3 `.solidarc` Persistence Modes

| Mode | Action in SolidArc | Result |
| :--- | :--- | :--- |
| **Component Preset** | `Modular` tab → **Save Modular Preset** → **Save .solidarc** | Writes `Content/SolidArc/ModularComponents/User/<Title>.solidarc` via `SolidArcContainerEncoder` with `[ModularComponent]`, `[Appearance.ColourChannels]`, `FeatureTree`, `GeometrySpace`, `Curves` (no SDF/voxel bakes); immediately listed under **Component Library → Presets** and in Project Browser → **Modular Components** |
| **Live Document** | `Ctrl+S` / `Ctrl+Shift+S` | Any document with an active modular binding keeps `[ModularComponent]`; reopening restores sliders, toggles, and colour channels |
| **Capture Custom Component** | `Modular` tab → **Capture Variables** (+ **Save .solidarc**) | Wraps user `FeatureTree` variables (`History → Variables`) as `GeneratorId = "Custom.TreeVariables"` controls + document colour channels as a reusable `.solidarc` component |

---

## 🏷️ 4. Prop Library Coverage (47 Built-In Parametric B-Rep Templates)

| Category | Templates | Key Procedural Controls |
| :--- | :--- | :--- |
| **Architecture** (7) | `Stair`, `Guardrail`, `Pillar`, `ArchPortal`, `RaisedDeck`, `TrafficBarrier`, `TrafficCone` | Step count/going/width/thickness/riser, railing sub-controls, flutes, arch span/rise, deck height/skirt, barrier variant, cone reflective bands |
| **Workshop & Garage** (8) | `ToolChest`, `Workbench`, `TireRack`, `FlightCase`, `WindFan`, `CeilingTruss`, `AirCompressor`, `CarLift` | Drawer rows/banks/casters, pegboard/vise/shelf, tiers & tyres per tier, latches/wheels, blades/cage/tilt, truss bays/diagonals, tank/motor, post spacing/arms |
| **Mega-Factory Cranes, Access & Plant** (10) | `Factory.BridgeCrane`, `Factory.JibCrane`, `Factory.GantryCrane`, `Factory.IndustrialStair`, `Factory.CrossoverPlatform`, `Factory.CagedLadder`, `Factory.BeltConveyor`, `Factory.StorageSilo`, `Factory.SwitchgearLineup`, `Factory.PalletRack` | CMAA span/runway/girder depth/bridge & trolley travel/hook drop/walkway/cab, jib HUB/span/mast OD/360° slew/tie-rod vs underbrace vs cantilever/festoon, gantry span/height/overhang/bogie gauge/bracing, ISO 14122 30–45° stair rise/width/1100 mm guardrails/toeboards/gated landing, crossover clearance/span/bracing, caged ladder rung pitch/hoop Ø & spacing/rest platform + gate, CEMA belt width/incline/0–45° trough/hood, silo Ø/shell H/45–70° hopper/legs/roof rail/caged ladder, IEC 61439 MCC bays/HMI/lit lamps/trunking, teardrop rack bays/levels/EUR loads (cartons/drums/crates) |
| **Traffic Cones & Delineators** (10) | `Cones.UkOnePiece750`, `Cones.UkTwoPieceStarlite`, `Cones.MutcdStandard28`, `Cones.HeavyDuty36`, `Cones.GrabberTHandle`, `Cones.CollapsibleLed28`, `Cones.SlottedHurdle50`, `Cones.SaucerDisc`, `Cones.DomeMarker`, `Cones.ParkingSport18` | Height/base/shell ODs & wall gauges, MUTCD collar heights/gaps & recessed vs raised collars, starlite sleeve, T-handle stem size & base flange, telescoping sections + LED ring, hurdle slot span, rim-bead rod groove, dome meridian segments, parking sport weight |
| **Production Equipment** (12) | `CinemaCamera`, `FluidHeadTripod`, `StraightDollyTrack`, `CurvedDollyTrack`, `TrackDollyCarriage`, `AssembledTrackCameraRig`, `BarnDoorFresnel`, `WheeledLightStand`, `OverheadSoftboxBank`, `OctabankStrobe`, `LedRimPanel`, `ParabolicUmbrella` | Lens/matte box/handle/monitor, spread/extension/spreader/pan bar, track length/gauge/tie count/feet, curve radius/arc angle, deck/push bar, barn door flare/yoke, stand height/casters/ballast, softbox width/depth/bays, panel size/louver cells, canopy diameter/facets |

---

## 🚧 5. Execution Sequence & Verification Gates

| Step | Files | Verification |
| :---: | :--- | :--- |
| 1 | `SolidArcCadAccumulator.h`, `SketcherMatcap.{h,cpp}`, `SketcherScene.{h,cpp}`, `SketcherRasterization.{h,cpp}`, `SketcherSurface.slang`, `SketcherProjection.slang` | SPIR-V compiles; existing `SolidArcProductionEquipmentValidation` stays 12/12 |
| 2 | `SolidArcModularComponent.{h,cpp}`, `SolidArcArchitecturalProps.{h,cpp}`, `SolidArcWorkshopProps.{h,cpp}`, parameterized `SolidArcProductionEquipment.cpp` | Default + boundary parameter sweeps produce `SoundCondition == true` |
| 3 | `SketcherDocument.{h,cpp}`, `SketcherDocumentCodec.{h,cpp}`, `SolidArcContainerCodec.cpp` | Byte-exact TOML roundtrip; `.solidarc` preset save/load/rebuild parity |
| 4 | `SketcherInterface.{h,cpp}` (`Modular` Inspector tab + Construct drawer section + preset library) | `SketcherWorkspaceValidation` + live offscreen UI capture |
| 5 | `Exhibits/ParametricSketcher/SolidArcModularComponentValidation.cpp`, `SolidArcMegaFactoryExhibit.cpp` | Save/load/re-author `.solidarc` round-trips in `Build/Validation/ModularPresets/` (`--write-presets` opts into `Content/`); GPU colour-channel `.png` sheets under `Exhibits/Images/SolidArcModularComponents/`; 10-system Z=0 plant hall + 14 joint close-ups + STEP round-trips under `Exhibits/Images/SolidArcMegaFactory/` |

---

## ✅ 6. Implementation Status (2026-12-04)

| Step | Deliverable | Status | Evidence |
| :---: | :--- | :---: | :--- |
| 1 | GPU colour channels: `SketcherColourChannel` (≤255 slots, face word bits `17..24`), `PackSketcherColourChannelBlock` (display-sRGB pack), `SketcherSurface.slang` / `SketcherProjection.slang` metallic/roughness/emissive + MatCap tint | ✅ Done | `SolidArcProductionEquipmentValidation` 12/12 rigs; all 17 PNGs bit-identical (slot 0 neutral path untouched) |
| 2 | `[ModularComponent]` + `[Appearance.ColourChannels]` TOML in `SketcherDocumentCodec` + `SolidArcContainerCodec` legacy replay; 47-descriptor registry (7 Architecture + 8 Workshop + 10 Factory + 10 Cones + 12 Production); `ReauthorModularComponent` (`PushUndo` coalescing); `Custom.TreeVariables` capture | ✅ Done | `SolidArcModularComponentValidation` ALL SUITES PASSED (35 parametric generators × 2 variants, stair + `HeavyDuty36` + Factory gate matrices, 25→104 body re-author + undo/redo, `.solidarc` roundtrip, `AdjustablePlinth` capture roundtrip, 42 presets enumerated with `GeneratorId` + `Title`) |
| 3 | `Modular` 5th Inspector tab + `Modular` intro tile + Project Browser `Modular Components` place; throttled live slider preview (`0.18 s` staging) + single undo on release; dual-gated scalar/count/toggle/choice controls; colour-channel swatch + M/R/E editors (appearance-only undo, zero B-rep rebuild), apply-to-selection / select-bodies / clear; preset save & variable capture | ✅ Done | `SketcherWorkspaceValidation` Suite 9 (tab click, `Workshop.ToolChest` instantiate, `DoubleBank` gate + body count change + Ctrl+Z, preview routing) + software UI captures `ModularInspector_{ToolChest,Stair}_UI.png` |
| 4 | Generated preset library & GPU exhibit contact sheets | ✅ Done | 18 `.solidarc` presets under `Content/SolidArc/ModularComponents/{Architecture,Workshop}/`; 3 stair hero PNGs + `ModularArchitectureSheet.png` + `ModularWorkshopSheet.png` under `Exhibits/Images/SolidArcModularComponents/`; GPU colour channel delta `2.85/255` |
| A | Dimension & modifier driving variables: `SaveModifierValueAsVariable` (`Var` / `fx` + `Bind…` / `Bound` on every modifier scalar), `MarkSketcherDimensionAsVariable` + `BindSketcherDimensionControl` + `DriveSketcherDimensionValue`, `VariableName`/`DrivingControl` TOML on `[[Dimensions]]`, `AssignSketcherParameter` redirect, `CarryModularUserState` preserving user variables / bound dimensions / edge groups / modifiers across re-author | ✅ Done | `SolidArcModularComponentValidation` §4b; `SketcherWorkspaceValidation` Suite 9 History (`LinearArray9_Count` mark/bind survives `Height=0.80` re-author) & Geometry (`Dim3 -> BaseThickness` driven to `0.065 m`) click-throughs + `ModifierStack_MarkAsVariable_UI.png` / `DimensionTool_DrivingVariable_UI.png` |
| B | 10 commercial traffic-cone & delineator `Cones.*` B-rep generators (`SolidArcPlasticCones.{h,cpp}`): UK one-piece 750 & two-piece Starlite, MUTCD 28 PVC & 36 heavy (with dual-gated D-cell warning beacon), Grabber T-handle, collapsible LED 28, slotted hurdle 50, saucer disc, dome marker, parking sport 18 | ✅ Done | GPU `SolidArcModularComponentValidation` ALL SUITES PASSED (25 generators × 2 variants, 30 presets); 12-tile `ModularConesSheet.png` (incl. `Heavy36Beacon` lit-beacon tile); ≥2.8 mm outset collars (no chordal-sag z-fighting), 24-segment dome, horizontal rim-bead rod groove |
| C | 6-chip (3×2) Component Library (`Architecture` / `Workshop` / `Factory` / `Cones` / `Production` / `Presets`), 47-template count, `Modular` tab on History when modifiers exist, narrow-pane width budgets (no trailing-label overflow in `DragScalar`/`InputDouble`, clipped variable headers, wrapped hints, ASCII/supported glyphs) | ✅ Done | `SketcherWorkspaceValidation` 10/10 (`Tabs=5 Faces=90 Edges=171`); `ModularCones_Library_UI.png`, `ModularCones_Inspector_UI.png`, `ModifierStack_MarkAsVariable_UI.png`, `DimensionTool_DrivingVariable_UI.png` verified with zero horizontal overflow |
| D | Mega-factory expansion: schematic research dossier (`SolidArcMegaFactoryResearch.md`) + 10 `Factory.*` exact B-rep generators (`SolidArcFactoryEquipment.{h,cpp}`): CMAA double-girder EOT bridge crane, Gorbel/Spanco pillar jib crane, rail portal gantry crane, EN ISO 14122-3 access stair, crossover stair bridge, EN ISO 14122-4 caged ladder, CEMA troughed conveyor, bulk silo w/ 60° hopper, IEC 61439 MCC lineup, selective pallet rack; shared rolled I-beam / U-channel / DIN 15401 hook / ISO guardrail helpers; 6th `Factory` Library chip | ✅ Done | `SolidArcModularComponentValidation` CPU + GPU (35 generators × 2 variants, 42 presets, Factory gate matrix); 12-tile `ModularFactorySheet.png`; `SketcherWorkspaceValidation` 10/10 (`ModularFactory_Library_UI.png` + `ModularFactory_Inspector_UI.png` gated landing click-through) |
| E | Assembled mega-factory plant exhibit, 2D GA schematics & replay/STEP/Vulkan hardening (§7): `SolidArcMegaFactoryExhibit` (10 systems → STEP AP214 → placed Z=0 hall, palette merge + 1:1 body style sidecars + `--hall-only`, per-body silhouette hero + ortho plan); `BuildFactorySchematics.py` (10 SVG + 10 DXF R12) + `ValidateSolidArcModular.py`; COW paged `SlotRegister` / `CowMap` / `SolvedSketch` checkpoints, `SolidArcEdgeQuery` exact bevel lookup, ABA-safe intersection memo cache, `AddExactBentPipe2D` / `AddExactULoop` analytic pipework, STEP `VERTEX_LOOP` + 10 nm stand-in tolerance, single-owner `vkEndCommandBuffer` + unbounded timeline waits | ✅ Done | Full unfiltered `SolidArcMegaFactoryExhibit` ALL CHECKS PASSED (14m22s): 14 close-ups (3×3 centre-hit + fg gates), 2,652 sound placed bodies / 47,897 faces / 30.4 m³ (`AssembledMegaFactory.solidarc`), hero fg=578,360 & plan fg=174,512 (byte-identical across `--hall-only` & full runs); `BuildFactorySchematics.py --check` 20/20; `SolidArcModularComponentValidation` CPU (35×2, 1109 s) + GPU (35×2, 42 presets, 1232 s); `SketcherWorkspaceValidation` 10/10; `SolidArcProductionEquipmentValidation` 12/12; `SketcherDocumentValidation` 10/10; `SolidArcUnifiedContainerValidation` 7/7; Gate 10 zero unexpected artifact/substantive preset changes |
| F | Studio Set ground-up redo F0–F2 ([`SolidArcStudioSetRedoPlan.md`](SolidArcStudioSetRedoPlan.md)): `SolidArcJointDetail.h` (`WeldmentBuilder`, gusseted brackets, clevis+pin, hex bolt stacks, split pinch clamps, baby/junior spigot receivers, scalloped knobs, 13-axis 26-DOP + exact narrow-phase `CollectAabbInterferences` + mechanical-nest whitelist); 12 `Production.*` rigs rebuilt across `SolidArcStudio{Cameras,Lighting,Modifiers}.{h,cpp}`; `MaxTrackedBodies=64` + Lipschitz macro-cell SDF certificate; 4 new `Studio.*` generators (`SolidArcStudioGrip.{h,cpp}`: `CobSpotlight`, `CStandGripKit`, `Sandbag`, `CycloramaCove`); 7-chip Library (+ `Studio`), `QueryModularComponentDescriptors()` kept at frozen 47 with `QueryExtendedModularComponentDescriptors()` = 51; `SolidArcStudioSetExhibit` (STEP AP214 placed Z=0 soundstage + 9-col local-AABB `.style.tsv` sidecars); `BuildStudioSchematics.py`; Gate 1b & Gate 11 in `ValidateSolidArcModular.py` | ✅ F0–F2 | Gate 7 GPU 12/12 Production rigs at 100.0% BSDF sign; all 4 `Studio.*` generators default + variants at 100.00% sign & zero unexplained clashes; Gate 3 CPU 35×2 + 42 presets green; assembled 744-body Z=0 set `AssembledStudioSet.solidarc` |

**Scope note on `Production.*` (12 commercial rigs)**: all 12 `SolidArcProductionEquipment` B-rep rigs are registered and constructible from **Component Library → Production** and saveable/capturable as `.solidarc` presets. Their internal subassembly dimensions remain locked to the audited commercial hero specifications (so `SolidArcProductionEquipmentValidation` exhibits stay bit-identical); per-rig dimensional sliders are exposed for the 35 Architecture, Workshop, Factory & Cones generators plus the 4 new `Studio.*` grip/set generators (39 dual-gated generators; 51 extended descriptors including the 12 `Production.*` rigs), while custom production variants can bind FeatureTree user variables via **Capture Variables**.

---

## 🛠️ 7. Validation CLI, Schematics & Artifact Hygiene (Step E)

### 7.1 Executables & Automation

| Tool | Command | Gates & Outputs |
| :--- | :--- | :--- |
| **Modular component suite** | `./Build/Editor/SolidArcModularComponentValidation [--cpu-only] [--filter Factory.] [--skip Sub …] [--variant 0\|1] [--write-presets]` | 35 parametric generators × default/alternate readings, gate matrices, variable/dimension binding & re-author parity, `.solidarc` save → load → re-author round-trips; GPU mode also renders 12-tile `ModularFactorySheet.png` (+ `CantileverJib35`, `BridgeCrane20tCab` bonus presets) |
| **Mega-factory plant exhibit** | `./Build/Editor/SolidArcMegaFactoryExhibit [--cpu-only] [--filter Sub] [--skip Sub …] [--step-roundtrip] [--hall-only]` | All 10 `Factory.*` systems: manifold soundness, zero open sheets, ≥25 bodies, Z=0 slab grounding (`minZ ∈ [-3 mm, 200 mm]`), hollow EOT box-girder steel fraction ∈ (2%, 20%), 14 auto-framed joint close-ups (3×3 centre-identity hit + >20k foreground pixels) → `Exhibits/Images/SolidArcMegaFactory/`. Unfiltered runs also export all 10 systems to STEP AP214, re-import them into a placed Z=0 plant hall (`TransformSketcherBodies`), merge all `Factory.*` swatch palettes and carry source body colour channels / MatCaps / captions 1:1 onto placed bodies (cached in `Steps/*.style.tsv`; `--hall-only` re-assembles & re-renders the styled hall from cached `Steps/*.step` in ~4 min on 2-core SwiftShader), and capture styled 1920×1200 hero (per-body silhouette perspective fit + NDC midpoint recentring, foreground > 150k px) & orthographic plan (foreground > 80k px) renders. `--skip` is repeatable; any `--skip` disables hall assembly; `--step-roundtrip` still runs placed per-generator STEP export → read → re-import body-conservation & soundness checks when filtered/skipped |
| **2D general-arrangement schematics** | `python3 Automation/BuildFactorySchematics.py [--check]` | Regenerates (or verifies byte-parity with `--check`) 10 SVG + 10 DXF R12 dimensioned schematic sheets from `Automation/FactoryEquipmentSpecs.json` → `Exhibits/Schematics/MegaFactory/` (`FF-MF-01` … `FF-MF-10`) |
| **Studio grip & assembled Z=0 soundstage exhibit** | `./Build/Editor/SolidArcStudioSetExhibit [--cpu-only] [--filter Sub] [--skip Sub …] [--variants] [--step-roundtrip] [--generators-only] [--set-only] [--set-build-only] [--write-presets]` | F2a: 4 `Studio.*` generators (`CobSpotlight`, `CStandGripKit`, `Sandbag`, `CycloramaCove`) — manifold soundness, Z=0 / mount grounding, exact narrow-phase clash == 0, ≥99.5% BSDF sign, COB stationary-caption contract, `.solidarc` round-trip, variant sweeps (umbrella shaft physically gated off on Spot Fresnel), GPU 1280×800 hero + 9 joint close-ups (3×3 centre-hit). F2b: 15 set pieces exported to STEP AP214 → read → imported → rigid-placed on shared Z=0 (`Build/Validation/StudioSet/Steps/*.step` + 9-column local vertex-AABB `.style.tsv` sidecars matched *before* placement so multi-region STEP splits inherit parent captions/channels), 744-body cross-piece clash audit, deferred per-piece Z=0 floor check, 14 `Prefix:Caption` joint close-ups, 1920×1200 hero & orthographic plan, `AssembledStudioSet.solidarc` decode round-trip. `--set-only` / `--set-build-only` reuse cached STEP+sidecar pairs unless `FRONTIER_REBUILD_SET_STEPS=1`; `--write-presets` publishes `Content/SolidArc/Studio/*.solidarc` |
| **Studio 2D general-arrangement schematics** | `python3 Automation/BuildStudioSchematics.py [--check]` | Regenerates (or verifies byte-parity with `--check`) 5 SVG + 5 DXF R12 dimensioned schematic sheets from `Automation/StudioEquipmentSpecs.json` → `Exhibits/Schematics/StudioSet/` (`FF-ST-01` … `FF-ST-05`) |
| **Orchestrated gate runner** | `python3 Automation/ValidateSolidArcModular.py [--cpu-only] [--filter Sub] [--skip Sub …] [--step-roundtrip] [--skip-exhibit] [--gates 3,5,11] [--studio-variants] [--skip-studio-set] [--variant 0\|1] [--write-presets] [--keep-reauthored]` | Builds & runs schematic parity (Gate 1 Factory + Gate 1b Studio), modular validation, mega-factory exhibit, studio grip & assembled Z=0 soundstage exhibit (Gate 11), container/document/workspace regressions, untouched-PNG SHA-256 parity vs `HEAD` outside Modular/MegaFactory outputs, and restores timing-only `.solidarc` rewrites (`CompileMilliseconds`). `--gates` selects suites `3..9, 11` (gates `1`, `1b` & `10` always run; skipped gates are recorded in `Build/Editor/Validation/SolidArcModularReport.json`) |

### 7.2 Preset Artifact Hygiene

High-body-count plant systems (`Factory.BridgeCrane` ≈ 500 bodies / >10k B-rep faces, `Factory.PalletRack` ≈ 400 bodies) bake preview polygon networks inside `.solidarc` Section 1 even with SDF/voxel baking disabled (`SaveModularComponentPreset` sets `BakeSurfaceDistanceField = false`, `BakeVoxelVolume = false`, `BuildSpatialStructures = false`). Rewriting all 42 tracked presets during every validation run would add >230 MB of baked preview meshes to Git history. Validation therefore writes and enumerates re-authored presets under **`Build/Validation/ModularPresets/`** by default, exercising identical encoder/decoder/replay coverage without dirtying `Content/`. Pass **`--write-presets`** only when deliberately publishing updated library presets. Gate 10's `NormalizeSolidArc` ignores both `CompileMilliseconds` and the trailing alignment NUL run before `# Frontier Two-Tier Hybrid .Space Container` (which grows/shrinks to absorb timing digit-count changes at fixed page alignment; section `ByteLength` + `ChecksumFnv1a64` still authenticate every payload byte).

### 7.3 Replay, Fabrication & GPU Sync Hardening

- **Copy-on-write replay**: paged `SlotRegister` (128 entries/block, detach on non-unique state), `CowMap` persistent-name tables in `BodyNaming`, and `shared_ptr<const SolvedSketch>` checkpoints eliminate O(N²) deep copies across >1,400-step feature trees (steady-state RSS ~80–180 MB). A 4-entry regeneration checkpoint window + `UnchangedFromResume` summary reuse skips re-auditing untouched bodies on append (`FRONTIER_CAD_TRACE=1` prints `[cad-trace] summarize … reuse=1`).
- **Exact bevel edge queries**: `SolidArcEdgeQuery.h` (`CollectBodyEdgeNamesInBox`) resolves persistent edge names from body inventory + `BodyNaming.Edges` + exact parametric curve midpoints & lengths — replacing per-bevel `BuildSketcherScene` tessellated chord midpoints inside `ApplyRollingBallBevelsInBox` (shared by `Factory.*` and `Production.*`). Curved edges straddling query-box boundaries now resolve on their true arc midpoints, so the 12 `Production.*` rigs were re-baselined after Step E (`BarnDoorFresnel`, `LedRimPanel`, `TrackDollyCarriage` `.solidarc` presets + all 17 production PNGs; mean shading delta 2.3–4.9/255 on 1.2–12.8% of pixels, 12/12 sound & volume gates green). Step E also expanded the shared `AccessChannels()` palette from 6 → 10 swatches; `SketcherWorkspaceValidation` Suite 9 now checks palette slot counts against each `ModularComponentDescriptor` rather than a hardcoded `6`.
- **Volume / NURBS evaluation**: traced-curve noise floor (`1e-10`), 4,096-entry `EvaluateIntersectionCurve` memo cache, `AssembleBody` sign/cavity-ranking floor (`1e-5` relative; `AuditBody` retains strict `0.0`), and certified-Reference early exit (`CertifyNurbsLocalMinimum`) in `ProjectOntoNurbsSurface` cut adaptive quadrature over rolling-ball NURBS fins without changing audited volumes. The memo cache is **content-addressed & ABA-safe**: entries pin `First`/`Second`/`Law` `shared_ptr` copies (so immutable definition addresses cannot be recycled while cached) and match a 64-bit FNV-1a guide fingerprint + endpoints + POD surface bytes — raw `&Trace` pointer keys returned dead documents' samples once a later generator reused freed heap blocks during STEP export.
- **Exact analytic fabrication (no spline ringing)**: DIN 536 A45 crane rails use true 90° web/shelf roots with per-vertex radii (`FilletPolygonVertices`) and sharp 1:4 foot toes; festoons & hand chains use `AddExactULoop` (flush semicircle torus + cylinder legs); ISO 14122 guardrails and caged-ladder walk-through grabs use `AddExactBentPipe2D` (collinear stanchion stations collapse into analytic cylinders and true corners become exact torus elbows). This removed a 9-station cubic-spline overshoot that arched long handrails by `0.5 × GuardH` at mid-span and pinched their NURBS seam on STEP AP214 re-import.
- **STEP AP214 fidelity**: `WriteStep` now emits ISO 10303-42 `VERTEX_LOOP` (+ on-demand `VERTEX_POINT`) for T2-valid fin-less `IsolatedVertex` loops instead of refusing audited solids (`StepReading` already parses `VERTEX_LOOP`). Default `StepRequest::ApproximationTolerance` tightened from `1e-6 m` (1 µm) to `1e-8 m` (`SessionPrecision`, 10 nm) so position-only B-spline stand-ins on rolling-ball fillet/slot intersections stay inside G2/G3 tubes on strict re-import; `AddEurPallet` staggers non-bearing board/block faces by ≥1.5 mm to avoid 1-ULP coplanar union slivers.
- **Vulkan batch submission & sync**: `VulkanInterchange::DispatchCommandBufferAsync` solely owns `vkEndCommandBuffer` (callers no longer double-end primary command buffers). `SketcherRasterization::AwaitPendingWork` and all ParametricSketcher batch exhibits wait with `~0ull` timeout and drain the queue (`WaitQueueIdleSafe`) before freeing on failure — fixing a use-after-free where the interactive 5 s default timeout freed an in-flight command buffer on 2-core SwiftShader while `vk::Queue::taskLoop` was still iterating its command list.
