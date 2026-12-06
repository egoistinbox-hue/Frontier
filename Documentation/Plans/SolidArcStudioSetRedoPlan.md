# SolidArc Studio Set Ground-Up Redo & Clean Joint Architecture Plan (Phase F)

**Date**: 2026-12-05  
**Branch**: `arena/65bd1caf-frontier` (base for Phase F: `ec28dd6`, Step E complete)  
**Scope**: Redo all 12 commercial studio/production rigs as high-detail parametric B-rep `Studio` assets, add missing grip & set pieces, assemble a Studio Set exhibit, upgrade AutoSpace's studio material/level bridge, and retrofit the 10 `Factory.*` systems with the same clean joint rules.

---

## 🎯 1. User Directives (Locked Decisions)

1. **Redo the studio assets from scratch** — both the 12 SolidArc `Production.*` B-rep rigs **and** AutoSpace's studio floor presentation (`StudioProceduralSurface` / Lobby 1), unified behind one high-detail SolidArc B-rep source of truth.
2. **High-detail cinema/photo kit** — realistic anodized / powder-coated / machined / carbon / ripstop finishes with full `[Appearance.ColourChannels]` palettes and live parametric controls:
   - **Cameras & support**: CNC cinema camera (geared cine prime lens, swing-away matte box on 15 mm LWS rods, NATO top handle, V-mount battery plate, rosette-arm monitor, dovetail base), 100 mm bowl fluid head + carbon twin-tube tripod + mid spreader, straight & curved dolly track, pocket-milled dolly carriage w/ 4 swivel bogies & bazooka riser, assembled track rig.
   - **Luminaires & stands**: heavy wheeled 3-riser stand w/ pinch clamps, casters & clamped ballast; finned Fresnel spotlight w/ stepped optic, stirrup yoke & hinged 4-leaf barn doors; SkyPanel-style LED rim panel w/ honeycomb grid & yoke-mounted controller.
   - **Soft modifiers & overhead**: deep 8-panel octabank on a real COB monolight + machined 8-socket speedring; deep 16-rib parabolic umbrella shafted through a monolight umbrella receiver; overhead truss softbox bank w/ lofted skirt, silk & shackle/coupler hangers.
   - **New grip & set**: COB spotlight (Bowens reflector / Fresnel attachment + separate ballast + head cable), Matthews-style 40" C-stand w/ turtle base + 2.5" grip head + gobo arm + solid/net/silk flag, saddle sandbag, seamless cyclorama cove.
3. **No bare overlaid parts** —
   - **Same-finish weldments / machined housings** → Boolean `Union` into **one manifold solid** (≥2.5 mm volumetric overlap, retained target body key), **then** 3D rolling-ball **fillets** (weld roots / cast radii) and **chamfers** (machined edge breaks).
   - **Mixed-finish / moving / bolted joints** → separate solids joined by **physical brackets**: gusseted L/T brackets, clevis + shouldered pin joints, drilled flanges w/ hex bolt + washer + nut assemblies, split pinch clamps on telescoping risers, 5/8" (16 mm) baby / 1-1/8" (28.575 mm) junior spigot receivers w/ radial locking bosses & T-knobs, trunnion rosette tilt locks.
   - Separate bodies meet **face-to-face** or with explicit radial pin/riser clearance — never as unexplained interpenetrating boxes.
4. **Factory retrofit included** — apply the identical weldment/bracket toolkit across all 10 `Factory.*` generators after the Studio suite lands.
5. **Checkpoint & push to GitHub incrementally** so no work is lost.

---

## 🔍 2. Root-Cause Audit of Existing Assets

| Area | Finding | Consequence |
| :--- | :--- | :--- |
| `SolidArcProductionEquipment.cpp` | 91 `Separate` vs 18 `Union`; `EquipmentBuildRecorder` was a pre-colour-channel copy of `SolidArcCadAccumulator` | Overlapping boxes/plates; no swatches; inconsistent matcap error check (`"already shows"` vs `"already show"`) |
| `SolidArcModularComponent.cpp` | `ProductionOrdinal >= 0` returned early before installing `Modular` readings, `Descriptor->ColourChannels`, or `SavedAppearance` overrides | `Production.*` had zero working sliders, zero colour channels, and lost user swatch edits on re-author |
| `SolidArcFactoryAccess.cpp` / `FactoryDetail.h` | Accumulator defaults to `Separate` when no combination is passed | Stringer plates, stanchions, gussets & rails exist as many overlapping individual solids instead of welded subassemblies |
| AutoSpace `RetrieveCachedSolidArcEquipment` | Loads baked `Content/SolidArc/ProductionEquipment/*.solidarc` meshes; maps materials **only by MatCap name** (`RipstopNylon` → `EmissiveDiffuser`, `SteelBlue` → `VehicleGlass`, everything else → `DarkMetal`) | Octabox fabric glowed white like a flat disc; anodized/brass/carbon finishes collapsed to black/grey; ignores `[Appearance.ColourChannels]` RGB/M/R/E |
| AutoSpace `GroupStationaryBase` contract | Captions containing `Yoke`, `TiltMount`, `SwivelBracket`, `DmxController`, `RatchetLock` stay stationary during head pitch | Redone luminaires **must preserve these caption tokens** on stationary yoke/spigot/controller bodies |

---

## 🧱 3. Execution Sequence & Checkpoints

| Checkpoint | Deliverables | Verification & Push Gate |
| :---: | :--- | :--- |
| **F0** ✅ | `SolidArcJointDetail.h` (`WeldmentBuilder`, `BlendRegion`, `AddGussetedBracket`, `AddClevisJoint`, `AddHexBoltAssembly`, `AddTubePinchClamp`, `AddSpigotReceiver`, `AddScallopedKnob`, `CollectAabbInterferences`, `JointBounds3`); unify `EquipmentBuildRecorder` onto `SolidArcCadAccumulator`; `PopulateProductionEquipmentDocument` inside standard modular dispatch; `--filter` / `--skip` / `--cpu-only` on `SolidArcProductionEquipmentValidation`; this plan | Warning-free build; `--filter Fresnel` bit-identical B-rep stats & PNG (5.7 s); commit & push |
| **F1a** | Studio descriptor schema (`Caption`, `Controls`, `ColourChannels`) + ground-up redo of **CinemaCamera**, **FluidHeadTripod**, **StraightDollyTrack**, **CurvedDollyTrack**, **TrackDollyCarriage**, **AssembledTrackCameraRig** (`SolidArcStudioCameras.cpp` + `SolidArcStudioDetail.h`) | Per-rig GPU hero/rear PNGs visually inspected; soundness + BSDF ≥95% + interference report clean (only whitelisted pin/bore nests); default vs alternate control variants sound; commit & push |
| **F1b** ✅ | Ground-up redo of **WheeledLightStand**, **BarnDoorFresnel**, **LedRimPanel** (`SolidArcStudioLighting.cpp`); `MaxTrackedBodies=64` + Lipschitz SDF macro-cell certificate (CPU & GPU Slang); all-triangle narrow phase + >0.5 mm penetration confirmation; Gate 3d AutoSpace stationary-caption contract | All 3 rigs pass default GPU + `--cpu-only --variants` at **100.0%** BSDF sign (Stand 64/49 bodies, Fresnel 26/16, LED 34/37); F1a `AssembledTrackCameraRig` 98.4% → **100.0%**; hero/rear PNGs inspected; stationary yoke/spigot/controller captions verified; commit & push |
| **F1c** ✅ | Ground-up redo of **OctabankStrobe**, **ParabolicUmbrella**, **OverheadSoftboxBank** (`SolidArcStudioModifiers.cpp`, zero NURBS loft-minus-loft); 18th palette channel `BacklitSilk` (emissive 0.55 when `LampLit`); all-polyhedral 2 mm-staggered Warren space-frame truss (exact plane–plane General Fuse); full 12-rig Gate 7 + refreshed `Content/SolidArc/ProductionEquipment/*.solidarc` & `CommercialProductionSuiteSheet.png` | Full unfiltered `SolidArcProductionEquipmentValidation` **12/12 at 100.0% BSDF sign**; all 3 F1c rigs pass default GPU + `--cpu-only --variants` (Octabank 36/26 bodies, Parabolic 33/34, Overhead 84/56); hero & rear-quarter PNGs visually inspected; commit & push |
| **F2a** ✅ | New `Studio.*` generators in `SolidArcStudioGrip.{h,cpp}` (`CobSpotlight` 35 bodies, `CStandGripKit` 39, `Sandbag` 13, `CycloramaCove` 56) + 19-channel Studio palette (+`DuvetyneBlack`, +`CycWhite`) + `Studio` 6th category chip (7-chip Library, 51 extended templates; frozen `QueryModularComponentDescriptors()` kept at 47 via `QueryExtendedModularComponentDescriptors()`) + `Automation/BuildStudioSchematics.py` (`FF-ST-01`…`FF-ST-05` SVG + 1:1 DXF R12) | All 4 `Studio.*` generators pass GPU default + `--variants` at **100.00% BSDF sign** & zero unexplained clashes; `Studio.CobSpotlight` umbrella shaft gated `NotEquals ReflectorStyle=2` (spot Fresnel barrel/optic occupy chin axis); Gate 3 CPU (35×2, 42 presets) & Stair gate green; schematics `--check` 10/10 |
| **F2b** ✅ | **`SolidArcStudioSetExhibit.cpp`** assembled Z=0 soundstage: 15 pieces placed exclusively via STEP AP214 → read → import → rigid transforms (cyclorama, dolly+fluid-head camera rig, suspended overhead bank, 3 roller stands mated to COB / HMI Fresnel / Octabank on junior spigots, 2 C-stands w/ cutter & silk flags, 4 sandbags); 9-col local vertex-AABB `.style.tsv` sidecars matched *before* placement (multi-region STEP splits inherit parent captions); `Prefix:Caption` needles on 14 set close-ups; STEP cone-apex G4/G5 repair in `BodyArrangement.cpp` + post-fit SP residual pass in `StepReading.cpp` | Full unfiltered GPU `--variants --write-presets` **PASSED** (`full_rc=0`: 4 generators @ 100.00% sign, 10 variants, 743 sound set bodies / 17,915 faces / 6.7 m³, 0 unexplained clashes, 23/23 close-ups, hero `fg=847,519` from open front-left, floor plan `fg=408,431` w/ overhead bank hidden); true mitered L-cove matches `FF-ST-04`; 4 `Content/SolidArc/Studio/*.solidarc` published; UI Suite 9 Studio chip verified; commit & push |
| **F3** ✅ | AutoSpace bridge: reads `[Appearance.ColourChannels]` + `BodyColourChannels` in `RetrieveCachedSolidArcEquipment` (`ResolveBodyMaterialCode`: channel `Emissive > 0` ⇒ `EmissiveDiffuser`, else channel-name PBR match (`DuvetyneBlack`/`SandbagCanvas`/…⇒`BlackFlag`, `CycWhite`⇒`Cyclorama`…), else matcap fallback; `RipstopNylon`/`WovenFabric` matcap ⇒ matte opaque fabric; `Ceramic` ⇒ matte plaster; `GlossBlackPlastic` ⇒ satin polymer); `LocateSolidArcEquipmentPath` searches `Content/SolidArc/Studio/`; Lobby 1 gains COB key monolight (wheeled stand, stage-right front `(1.05,0,2.35)`) + cutter C-stand flag (stage-left, hero-aimed) + two 20 kg sandbags at the turtle legs; validation outliner rows re-baselined 53→58 (exact equality kept) | `AutoSpaceStudioValidation` **Passed=36 Failed=0** (Lobby 1 `rows=58`, Hero34 `Mean=107.90`, CrewBTS `Mean=87.76`; Lobby 2/3 distinct, `DiffVsL1=84.7`); Hero34 & CrewBTS Vulkan GI frames visually inspected; commit & push |
| **F4** | Factory weldment & bracket retrofit across all 10 `Factory.*` generators (same-finish weldments unioned + filleted/chamfered; mixed-finish joints bracketed/bolted) | Full unfiltered `SolidArcMegaFactoryExhibit` + `ValidateSolidArcModular.py` all gates green; docs & viewer regenerated; commit & push |

---

## ✅ 4. Joint Acceptance Rules (Enforced in Validators)

1. Every `WeldmentBuilder` produces **exactly 1 manifold solid** per welded/machined subassembly (`SoundCondition == true`, zero open sheets).
2. Same-finish rigidly attached plates/webs/gussets/bosses **never** remain separate overlapping bodies — they are unioned then filleted/chamfered.
3. Every mixed-finish or moving connection has visible load-path hardware (bracket, clevis + pin, flange + bolts, pinch clamp, trunnion + rosette lock, or spigot receiver).
4. Telescoping risers terminate inside bored clamps with radial clearance; pins run in bored clevises/trunnions with `0.2 mm` radial clearance; bolts sit on washers/flanges with clearance bores cut through the clamped plates.
5. `CollectAabbInterferences` runs a 13-axis 26-DOP broad phase followed by an **exact mesh narrow phase** (Möller–Trumbore segment–triangle edge piercing + half-open barycentric odd-parity containment): any remaining volumetric penetration (>0.5 mm inside target, excluding coplanar contact kisses & sub-0.5 mm chordal grazes) between separate bodies must match an explicit mechanical nest whitelist (`Pin`↔`Clevis`/`Trunnion`/`Bearing`, `Riser`↔`Collar`, `Bolt`↔`Washer`/`Nut`, `Diffuser`↔`Bezel`); bare structural box↔box overlaps fail the gate.
6. Luminaires preserve AutoSpace's stationary-caption contract (`Yoke`, `TiltMount`, `SwivelBracket`, `DmxController`, `RatchetLock`) so head pitch tilts only the optical head, not the stand/yoke.
