# Session Notes

Write or paste notes, feedback, or snippets here while reviewing plans.

- Changes auto-save directly into `Documentation/Plans/SessionNotes.md` inside this live workspace (so you can tell the agent to read it anytime).
- Click **Push to GitHub** in the Notepad bar to commit & push your notes to the active working branch.

## 2026-12-05 — Depth-Occluded Fluid Reachability in Editor & Combined Overlay Requests

`SimulationViewportOverlayPass::CompositeOntoGpuViewport` previously skipped its depth-occluded half-res compute
march (`ExecuteFluidComputeDepthOccludedComposite`) whenever a Deformable mesh or a Particle cloud was also active in
the same request, silently falling back to the unoccluded `FluidVolumeRaymarch` raster path (no scene depth binding at
all) even when a valid World G-Buffer position/normal source was supplied. Separately,
`EditorSimulationAdapter::CompositeOverWorldImage` never forwarded a `PerspectiveCameraBasis` or any World G-Buffer
source, so the Editor's simulation preview could never reach the depth-occluded path regardless of what
`VulkanWorldRenderSequence` had just rendered — `AutoSpaceLaunch.cpp`'s live viewport path already did this correctly.

| Change | Verification |
| :--- | :--- |
| Combined-path restructure | `CompositeOntoGpuViewport` now tests depth-occluded compute capability independently of `DrawDeformables`/`DrawParticles`. When `DrawFluidVolume`, `DrawDeformables`, and/or `DrawParticles` are all requested at once, the depth-occluded compute march runs first and its output image becomes the `WorldSourceView` for a follow-up call to the newly extracted `ExecuteRasterOverlayComposite` (verbatim relocation of the old inline raster body), so Deformable/Particle geometry composites on top of correctly occluded smoke instead of the whole frame falling back to unoccluded `FluidVolumeRaymarch`. |
| Fluid-only fast path | Unchanged: `!drawDeform && !drawParticles` still returns `ExecuteFluidComputeDepthOccludedComposite` directly, preserving every existing assertion in `VehicleTyreSmokeValidation` (`FluidDepthSource == 1u` texture / `== 2u` buffer parity) and `SimulationLiveVulkanValidation` (`FluidPassesDrawn`/`DeformablePassesDrawn`/`ParticlePassesDrawn == 1u`; that exhibit supplies no `WorldSourceView` and no `HasPerspectiveCamera`, so it never enters the new branch). |
| Editor G-Buffer plumbing | `EditorSimulationAdapter::CompositeOverWorldImage` gained optional `perspectiveCamera`, `worldGBufPosMatView`, `worldGBufPositionBuffer`, `worldGBufNormalBuffer` parameters (all defaulted, source-compatible with every other caller). `EditorLifecycle.cpp`'s two call sites now forward `ShowcaseBundle->EditorCamera` and `GpuWorldRenderer->QueryPrimaryGBufPosMatView()`/`QueryPrimaryGBufPositionBuffer()`/`QueryPrimaryGBufNormalBuffer()`, matching what `AutoSpaceLaunch.cpp` already did for its live viewport path. |
| Local build/test | **Not run** — this sandbox has no `cmake`, `ninja`, Vulkan loader, or `slangc`. Verification was limited to full-function structural review, brace/`#if`-balance checks across all five touched files, and grepping every caller of each changed signature (`CompositeOverWorldImage`: 2 sites, both updated; `CompositeOntoGpuViewport`: confirmed no caller depends on the removed inline `useDepthOccludedComputeFluid` local). |
| CI status | **Passed** — commit `b34ff59` on `arena/c938d2c6-frontier`: [Frontier CI (Linux C++20 + Vulkan, Editor & Shipping profiles, `AutoSpace --verify --no-gpu`)](https://github.com/egoistinbox-hue/Frontier/actions/runs/47481773912) ✓ 26m40s, [Frontier Windows Build](https://github.com/egoistinbox-hue/Frontier/actions/runs/47481773819) ✓ 19m17s. That workflow does **not** invoke `VehicleTyreSmokeValidation`, `FluidSolverValidation`, or `SimulationLiveVulkanValidation`; those remain source-review-only this turn, not a claimed test pass. |
| Still outstanding | Tracer/Debris dispatch gating (`ProgTracerUpdate_`/`ProgDebrisUpdate_` running unconditionally per fluid tick), the `SparseTileBank` dead-slot leak, `bCoverage`-driven retirement versus the blind 12 s `IdleSleepGraceSec` timer, toroidal zero-copy window recentring (eliminating the three full-grid `ShiftComputeEntry` copies per relocation), and source-capacity expansion beyond `kMaximumReleaseSources = 6` toward the reference's 24-source budget are all unchanged this turn and remain open. |

## 2026-12-03 — AutoSpace Fluid Integration Checks

**The existing solver remains the only solver.** This follow-up closes production-call and lifetime gaps.
Actual AutoSpace car captures now verify depth input on the portal rendering route; physical-GPU timing is still pending.

| Change | Verification |
| :--- | :--- |
| Full chassis orientation | AutoSpace no longer reduces the Jolt quaternion to yaw. Normalized `(x, −z, y, w)` matches the proper Y-up → Z-up vector rotation on all three axes. |
| One solve per presentation | AutoSpace supplies the same presentation ordinal to every fixed callback in one outer tick. Four callbacks execute one solve; the next ordinal permits another. CPU and native Vulkan checks pass. |
| Offset-preserving relocation | CPU fallback uses the executor's exact integer-cell shift instead of independently snapping to a tile lattice. Scalar/pressure translation and distant-teleport clearing are checked. |
| Idle restart | Idle ticks remain dispatch-free. The first wake solve clears expired density/velocity/pressure; the GPU reuses its existing shift program for the clear. |
| Tread velocity | The 0.35 fling share subtracts carried road speed; positive and reverse fling stay capped at 9 m/s. |
| Strict C++20 CPU exhibit | **94 passed, 0 failed** |
| Vulkan exhibit, SwiftShader | **126 passed, 0 failed**, including the CPU checks and bit-exact parity between texture-backed and buffer-backed depth inputs |
| Broader fluid regression | **32/32 passed**; all **54/54** presets evaluated and stepped, sparse expansion, projection, 8,192 tracers/debris, checkpoints and PNG output checked. |
| Whole-project build | **CMake Shipping `AutoSpace` build passed**, including the shader target; headless CPU `--verify` capture also passed. |
| Editor/Shipping boundary | Moved the Outliner-dependent `EditorSimulationAdapter.cpp` and `WorldPhysicsExchange.cpp` into the existing UI source list. Shipping no longer pulls ImGui headers; both units pass Editor-profile syntax checks. |
| Last completed CI | `4d8b33c`: [Windows success](https://github.com/eosclient0005-crypto/Frontier-/actions/runs/47199763902), [Linux CI success](https://github.com/eosclient0005-crypto/Frontier-/actions/runs/47199763764). These precede the portal-depth follow-up; its local checks are reported here, not a new CI-success claim. |
| Portal-route depth | Training-ground portals bypass SurfelGi. The compositor now borrows that renderer's existing GPU position/normal buffers when its SurfelGi texture is unavailable; no copied volume or second solver. Buffer capacity growth waits for outstanding GPU readers. |
| Current limits | No validation-layer, physical-GPU timing or HTML screenshot-parity claim. Paired flame seats share radius/velocity rather than the reference's independent seat parameters. Arbitrary high-speed wall crossing and moving-wall velocity transfer are not proved. |

The prior OBB milestone proved that the coupling supported pitch/roll, but its production caller still supplied yaw only.
The production-call correction above is separate from that earlier result.

### Actual AutoSpace viewport evidence

These are **real AutoSpace C++ captures**, not the synthetic occlusion test or generated illustrations.
All three use the same deterministic burnout pre-roll, training ground, camera preset 4 and `480×270` viewport on SwiftShader.

| Capture | What it establishes |
| :--- | :--- |
| [Depth enabled](../../Exhibits/Images/VehicleTyreFluid/AutoSpaceDepthOcclusion.png) | Blue bodywork remains visible in front of the smoke; runtime reports `DepthSource=2` (existing radiometric buffers). |
| [Depth disabled](../../Exhibits/Images/VehicleTyreFluid/AutoSpaceUnoccluded.png) | Control: smoke incorrectly washes over the body; depth-dependent ground optics are also disabled. |
| [World only](../../Exhibits/Images/VehicleTyreFluid/AutoSpaceWorld.png) | Same vehicle/simulation state without the volumetric overlay. |

The depth toggle changes **29,373 of 129,600 pixels**. Each run reports 4 smoking wheels, 1 burning wheel, 6 sources,
GPU residency and 73 total solves **including the deterministic pre-roll before the four presentation ticks**.
The earlier rear-view comparison was bit-identical because its portal route had no SurfelGi texture; that comparison exposed
this missing input and is **not** counted as successful depth evidence.

Reproduce after building the existing `AutoSpace` target (add the SwiftShader ICD environment variable for software Vulkan):

```bash
AutoSpace --headless --verify --frames=4 --width=480 --height=270 --lobby=4 \
  --camera-preset=4 --drive-test=burnout --capture-png=AutoSpaceDepth.png
# Same command with --fluid-depth=off for the unoccluded control, or --fluid=off for world-only.
```

`--headless` advances presentation ticks at a deterministic 1/60 s. Capture reads the actual final GPU image, including the
compute fluid stack, only when a screenshot/thumbnail is requested. SwiftShader warns about capabilities 55/4427;
these successful runs are not a Vulkan-validation-layer cleanliness or hardware-performance claim.

## 2026-12-03 — Earlier Unified Fluid Checkpoints

The existing `FluidVulkanGpuExecutor` now has persistent source-projection and native Vulkan optical checks.
The removed `VehiclePlumeSpace` remains removed. This is an intermediate milestone, not an AutoSpace visual sign-off.

| Check | Observed result |
| :--- | :--- |
| Strict C++20 CPU exhibit | **69 passed, 0 failed** |
| Strict C++20 Vulkan exhibit, SwiftShader | **91 passed, 0 failed**, including the CPU checks |
| Slang compute compilation | **17 programs compiled**, including injection, sunlight, march and composite |
| Depth occlusion | Odd `321×181` viewport; opaque foreground interior remains bit-exact; unblocked fluid remains visible |
| Descriptor reuse / relocation | 40 native solves; retired ring slots reused; pending shift retains resident world coordinates |
| Source projection | Six-slot density conservation, smoke onset/release ramps, paired 60/40 fire seats, dynamic-only TFIR lights |
| Render images | [Without depth](../../Exhibits/Images/VehicleTyreFluid/NativeFluidUnoccluded.png) · [With depth](../../Exhibits/Images/VehicleTyreFluid/NativeFluidDepthOcclusion.png) |
| Scope limits | Images use a synthetic foreground rectangle, **not** the AutoSpace car or a reference-fidelity comparison; no physical-GPU FPS measurement |
| At that checkpoint | OBB replacement was still pending; implemented below. Paired seats still share size and velocity. |
| Existing CI | Windows `47186306038` succeeded; Linux `47186305877` failed, compiler cause not retrieved |

The native test is available as `VehicleTyreSmokeValidation --gpu <CompiledShadersDirectory>`;
without `--gpu` it performs CPU validation only. Render readback now selects the actual compute output image.

### Chassis obstruction decision

*Change risk: ✔️ = lowest; geometric accuracy: ⭐⭐⭐ = exact oriented box.*

| Encoding | Geometric accuracy | Uniform/layout change risk | Decision |
| :--- | :--- | :--- | :--- |
| Four overlapping spheres | ⭐ | ✔️ | Replaced: does not meet the approved OBB requirement |
| One OBB occupying the existing four `float4` collider words | ⭐⭐⭐ | ✔️ | Selected: negative collider-count tag, centre + three axes with half-extents |
| Larger per-collider uniform array | ⭐⭐⭐ | 🚩 | Not needed for AutoSpace's single chassis |

Sphere presets retain their positive-count encoding. CPU and Slang must use the same OBB packing and solid-cell test;
the optional box takes precedence over spheres for a call. No separate solver or volume-format expansion is introduced.

### Moving OBB milestone — implemented

| Check | Observed result |
| :--- | :--- |
| Chassis obstruction | Coupling supports one translated/rotated OBB with pitch/roll/yaw; the production yaw-only caller was corrected in the later integration checks above. |
| Compatibility | Four sphere words reused; volume **160 B**, injection **560 B**, sunlight **208 B** unchanged; sphere presets remain supported |
| Solid-cell behavior | Source injection, advection, MacCormack correction, thermodynamics and pressure projection keep solid cells empty/motionless |
| CPU exhibit | **80 passed, 0 failed** |
| SwiftShader Vulkan exhibit | **105 passed, 0 failed**, including readback of scalar/velocity fields against CPU-classified OBB cells |
| Slang compilation | **28 entrypoints compiled**, including all 17 compute programs and legacy optical/overlay programs |
| Image | [CPU box-render diagnostic](../../Exhibits/Images/VehicleTyreFluid/ChassisObstruction.png) — not an AutoSpace car capture |
| At that checkpoint | AutoSpace car captures and the local Shipping build were still pending; now verified above. Physical-GPU timing and prior Linux CI diagnostics remain separate. |

SwiftShader reported an unsupported-capability warning (`4427`) while initializing a legacy graphics program;
the compute assertions passed. A Vulkan validation-layer run is not claimed.
