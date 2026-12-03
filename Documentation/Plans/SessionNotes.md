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
