# Session Notes

Write or paste notes, feedback, or snippets here while reviewing plans.

- Changes auto-save directly into `Documentation/Plans/SessionNotes.md` inside this live workspace (so you can tell the agent to read it anytime).
- Click **Push to GitHub** in the Notepad bar to commit & push your notes to the active working branch.

## 2026-12-03 — AutoSpace Fluid Integration Checks

**The existing solver remains the only solver.** This follow-up closes production-call and lifetime gaps;
AutoSpace visual sign-off and physical-GPU timing are still pending.

| Change | Verification |
| :--- | :--- |
| Full chassis orientation | AutoSpace no longer reduces the Jolt quaternion to yaw. Normalized `(x, −z, y, w)` matches the proper Y-up → Z-up vector rotation on all three axes. |
| One solve per presentation | AutoSpace supplies the same presentation ordinal to every fixed callback in one outer tick. Four callbacks execute one solve; the next ordinal permits another. CPU and native Vulkan checks pass. |
| Offset-preserving relocation | CPU fallback uses the executor's exact integer-cell shift instead of independently snapping to a tile lattice. Scalar/pressure translation and distant-teleport clearing are checked. |
| Idle restart | Idle ticks remain dispatch-free. The first wake solve clears expired density/velocity/pressure; the GPU reuses its existing shift program for the clear. |
| Tread velocity | The 0.35 fling share subtracts carried road speed; positive and reverse fling stay capped at 9 m/s. |
| Strict C++20 CPU exhibit | **94 passed, 0 failed** |
| Vulkan exhibit, SwiftShader | **123 passed, 0 failed**, including the CPU checks |
| Broader fluid regression | **32/32 passed**; all **54/54** presets evaluated and stepped, sparse expansion, projection, 8,192 tracers/debris, checkpoints and PNG output checked. |
| Whole-project build | **CMake Shipping `AutoSpace` build passed**, including the shader target; headless CPU `--verify` capture also passed. |
| Editor/Shipping boundary | Moved the Outliner-dependent `EditorSimulationAdapter.cpp` and `WorldPhysicsExchange.cpp` into the existing UI source list. Shipping no longer pulls ImGui headers; both units pass Editor-profile syntax checks. |
| Current limits | No actual AutoSpace car PNG comparison yet; no validation-layer or physical-GPU timing claim. Paired flame seats share radius/velocity rather than the reference's independent seat parameters. |

The prior OBB milestone proved that the coupling supported pitch/roll, but its production caller still supplied yaw only.
The production-call correction above is separate from that earlier result.

## 2026-12-03 — Unified Vehicle Fluid Verification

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
| Remaining implementation | Replace the four chassis spheres with the approved moving OBB; paired seats currently share size and velocity |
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
| Chassis obstruction | One translated/rotated OBB; pitch, roll and yaw retained across the Z-up → Y-up conversion |
| Compatibility | Four sphere words reused; volume **160 B**, injection **560 B**, sunlight **208 B** unchanged; sphere presets remain supported |
| Solid-cell behavior | Source injection, advection, MacCormack correction, thermodynamics and pressure projection keep solid cells empty/motionless |
| CPU exhibit | **80 passed, 0 failed** |
| SwiftShader Vulkan exhibit | **105 passed, 0 failed**, including readback of scalar/velocity fields against CPU-classified OBB cells |
| Slang compilation | **28 entrypoints compiled**, including all 17 compute programs and legacy optical/overlay programs |
| Image | [CPU box-render diagnostic](../../Exhibits/Images/VehicleTyreFluid/ChassisObstruction.png) — not an AutoSpace car capture |
| Remaining verification | Physical-GPU timing, full AutoSpace car viewport comparison, and whole-project Linux build diagnostics |

SwiftShader reported an unsupported-capability warning (`4427`) while initializing a legacy graphics program;
the compute assertions passed. A Vulkan validation-layer run is not claimed.
