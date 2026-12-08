# 🧩 AutoSpace Drift-Smoke Crash Fix & Plume Realism Report (`2026-12-06`)

> **TL;DR**: **No — `AutoSpace` was not using the `Experimental/TyrePlumePrototype/` toroidal local window (`45.6 MB`); it ran `FluidVulkanGpuExecutor` (`~31` full-res 3D dispatches/step at `0.32 m` cells) with an unsynchronized 3-slot swapchain blit ring that raced `PresentImageView` against `SimulationViewportOverlayPass` and tripped WDDM TDR (`VK_ERROR_DEVICE_LOST`) on `GTX 1650 SUPER` (`4144 MiB`) the instant burnout smoke activated.** Synchronizing `ViewportSwapchainPresenter` + `SimulationViewportOverlayPass` + triple-buffered `BufForceRecords_` + `ForHardwareVramBytes` (`0.22 m` local window on `<= 4.5 GiB` GPUs, `0.20 m` on `> 4.5 GiB` GPUs) + analytical OBB SDF feathering, perimeter sponge absorption, 2-octave swirling billow erosion, and depth-aware `2x2` bilateral upsampling resolves both the crash and the blocky plume (`140 / 140` `VehicleTyreSmokeValidation` CPU + Vulkan GPU checks, `32 / 32` `FluidSolverValidation`, and headless `AutoSpace` burnout capture verified).

---

## 🔍 1. Direct Answers to Your Three Drift-Smoke Questions

| Question | Direct Answer | Code Evidence |
| :--- | :--- | :--- |
| **1. Was the bounded local grid from the VehicleHMI conversation used in `AutoSpace`?** | 🔴 **No.** `ToroidalWindowTracker` + `PlumeVulkanSequence` (`45.6 MB` fixed VRAM toroidal ring) remained isolated inside `Experimental/TyrePlumePrototype/`; `AutoSpace` wired `VehicleTyreFluidCoupling` -> `FluidVulkanGpuExecutor` (`Engine/SimulationSpace/Fluid/FluidGpuSolver.cpp`). | `Projects/AutoSpace/Source/Gameplay/LobbyLifecycle.cpp`, `Engine/SimulationSpace/SimulationViewportOverlayPass.cpp` |
| **2. Why did `AutoSpace` crash on `GTX 1650 SUPER` (`4144 MiB`, `LowVRAM=YES`) the moment drift smoke started?** | 🐞 **Three compounding Vulkan hazards fired on the rising edge of `HasActiveFluid == true`**: (a) `ViewportSwapchainPresenter::BlitRenderUnit` had `dependencyCount = 0` and `PresentImageView` submitted raw `vkQueueSubmit` without advancing `VulkanInterchange::TimelineSyncHandle`, letting `SimulationViewportOverlayPass` clobber `ImgFluidCompositeOut_[slot]` (`UNDEFINED -> GENERAL`) while swapchain blit still sampled it; (b) `preBarrier` missed `COLOR_ATTACHMENT_OUTPUT_BIT \| FRAGMENT_SHADER_BIT` before sampling `WorldSourceView`, and single-instance host-mapped `BufForceRecords_` raced in-flight frames; (c) `~31` full-res 3D compute dispatches + `2.0x` post-hitch double-steps stalled WDDM past TDR (`VK_ERROR_DEVICE_LOST`). | `Engine/GeometricRaster/Rasterization/ViewportSwapchainPresenter.{h,cpp}`, `Engine/SimulationSpace/SimulationViewportOverlayPass.{h,cpp}`, `Engine/SimulationSpace/Fluid/FluidGpuSolver.{h,cpp}` |
| **3. Why did the smoke look blocky before crashing?** | 🐞 **Five visual bottlenecks**: coarse `0.32 m` cells (`80×24×80`), binary cell-center `SolidAtCell` OBB zeroing that stair-stepped across yawed bodywork, hard domain-wall clamping without perimeter sponge absorption, single-octave noise erosion, and non-bilateral `2×2` half-res upsampling across car silhouettes. | `Engine/SimulationSpace/Fluid/VehicleTyreFluidCoupling.h`, `Engine/Shaders/Fluid/{FluidVolumeAccess,FluidVolumeMarchCompute,FluidVolumeCompositeCompute}.slang` |

---

## 🧩 2. Implemented Fixes Across Synchronization, VRAM Budgeting & Volumetric Shaders

| Unit | Mechanism | Impact |
| :--- | :--- | :--- |
| **`ViewportSwapchainPresenter.{h,cpp}`** | Raised `InFlightSlotCount` `2 -> 3`, added `VK_SUBPASS_DEPENDENCY_EXTERNAL` (`COMPUTE_SHADER \| COLOR_ATTACHMENT_OUTPUT -> FRAGMENT_SHADER`) + explicit `SourceVisBarrier` before swapchain blit. | 🟢 Eliminates read-after-write hazard on `ImgFluidCompositeOut_` during VSync presentation. |
| **`SimulationViewportOverlayPass.{h,cpp}`** | Raised `kCommandRingSlots` `3 -> 4`, tracked per-slot `FluidCompositeOutLayouts_`, widened `preBarrier` to `COMPUTE \| COLOR_ATTACHMENT_OUTPUT \| FRAGMENT_SHADER`, and triple-buffered `BufForceRecords_[3]`. | 🟢 Eliminates layout-clobber race and host-mapped SSBO overwrite across async frames. |
| **`FluidGpuSolver.{h,cpp}` & `VehicleTyreFluidCoupling.h`** | Clamped `StepAccumulatorSec_` to `1.15 * EffectiveDt` (max 1 GPU fluid solve per frame after HDD/shader hitches) and added `VehicleTyreFluidConfiguration::ForHardwareVramBytes` (`0.22 m` `96×28×96` bounded local window on `<= 4.5 GiB` GPUs; `0.20 m` `112×32×112` on `> 4.5 GiB`). | 🟢 Prevents post-hitch WDDM TDR spikes on `4 GiB` `GTX 1650 SUPER` while increasing spatial resolution `45%–60%`. |
| **`FluidVolumeAccess.slang` & `FluidVolumeMarchCompute.slang`** | Added analytical `SolidSignedDistanceMeters` OBB feathering (`smoothstep(-0.35h, +0.85h, sdf)`), `EvaluateWindowSpongeFade` (`14%` horizontal + top ceiling fade), and 2-octave swirling `gDetailNoise` billow erosion. | 🟢 Removes yawed-car voxel stair-stepping and hard bounding-box clipping. |
| **`FluidVolumeCompositeCompute.slang`** | Added `EvaluateHalfBlockMinDepth` (`2×2` min scene depth) + depth-aware bilateral `2×2` upsampling (`exp(-abs(tapDepth - sceneDepth) / sigma)`) before bilinear fallback. | 🟢 Preserves razor-sharp car silhouettes with zero half-res smoke halo bleed. |

---

## ✔️ 3. Verification & Visual Proofs

| Target / Suite | Result | Verified Invariants |
| :--- | :---: | :--- |
| `./build/VehicleTyreSmokeValidation --gpu build/CompiledShaders` | 🟢 **`140 / 140` passed** | Native Vulkan 1.3 half-res march + `2×2` bilateral composite (`OccludedChanged == 0` bit-exact foreground, untouched sky bit-exact, SurfelGi/Portal depth parity), OBB interior zeroing, integer window shift, `SparseTileBank` residency, descriptor-ring wrapping. |
| `./build/FluidSolverValidation` | 🟢 **`32 / 32` passed** | All `54 / 54` `.FluidGrid` presets, sparse infinite drift/plume expansion (`4 -> 10` tiles), projection divergence (`0.898 -> 0.0084`), `8,192` tracers & `8,192` debris. |
| `AutoSpace --headless --verify --drive-test=burnout` | 🟢 **`0` errors** | `LowVRAM=YES` profile, `Solves=68`, `Sources=6`, `SmokeWheels=4`, `GpuResident=1`, `Rendered=1`, `DepthOcclusion=1`, `DepthSource=2`. |

### 3.1 `AutoSpace` Real Burnout Plume Capture (`AutoSpaceDepthOcclusion.png`)
![AutoSpace Burnout Depth-Occluded Plume](../../Exhibits/Images/VehicleTyreFluid/AutoSpaceDepthOcclusion.png)

### 3.2 Native Vulkan Depth-Occluded Bilateral Silhouette Proof (`NativeFluidDepthOcclusion.png`)
![Native Fluid Depth Occlusion](../../Exhibits/Images/VehicleTyreFluid/NativeFluidDepthOcclusion.png)
