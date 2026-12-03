# Session Notes

Write or paste notes, feedback, or snippets here while reviewing plans.

- Changes auto-save directly into `Documentation/Plans/SessionNotes.md` inside this live workspace (so you can tell the agent to read it anytime).
- Click **Push to GitHub** in the Notepad bar to commit & push your notes straight to `origin/arena/60be9d3e-frontier`.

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
