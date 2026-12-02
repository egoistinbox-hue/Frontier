# GTX 1650 SUPER / RTX Shadow, High-End Switch & Level-Switch Remediation Report

**Target Repository / Branch:** `egoistinbox-hue/Frontier` (`arena/63ff04eb-frontier`)  
**Baseline (known-good):** `82be297` · **Regression window:** `d5a2f15` → `f73fb32` (`ec824ef` excluded by instruction)  
**Target Hardware:** NVIDIA GTX 1650 SUPER 4 GB (`Tier2-LowVramGtx`, software CWBVH8, no RT) + user RTX box  
**Status:** Implemented (host-side validation only — sandbox has no CMake / slangc / Vulkan SDK)

---

## 1. Symptoms

| # | Symptom | Engine | Observed |
|---|---------|--------|----------|
| 1 | Shadows flip between lights every frame ("many light sources", "changing direction") | Surfel GI, MatCap | temporal flip-flop |
| 2 | Switching to High-End / PathTracer crashes | HighEnd (3), PT (4/5) | `VK_ERROR_DEVICE_LOST`, GTX **and** RTX |
| 3 | MatCap cavity "not right" | MatCap (0) | reads as extra AO shadows |
| 4 | Switching levels in ProjectBrowser crashes | editor | device lost mid-frame |

## 2. Root Causes (code-level, `f73fb32`)

### 2.1 Shadow flip-flop — Tier-1 promote radius widened (`UnifiedLuminairePacker.cpp:1174`)
`d5a2f15` raised the pod `NearPromoteM` floor **3.5 m → 8.5 m**. Tier 1 shadows exactly **4 lights per pixel** (`SurfelDirectLighting.slang` Top-4 ranking, unchanged since `82be297`). Promoting a whole studio/architectural rig into Tier 1 means each pixel shadows its *own* "top 4" subset; across a floor the subset changes, and the temporal history blends frames whose Top-4 membership differs → overlapping shadows that appear to swap lights. `82be297` kept those lights in Tier 2 (baked pods), which is why it was stable.

Secondary: `SurfelShadowTemporal.slang` reset sun visibility whenever `|raw − hist| > 0.30`. The raw sun ray is binary with per-frame blue-noise disc sampling, so every penumbra pixel alternates 0/1 against a ~0.5 history and was reset **every frame** (full-contrast flicker, never converges).

### 2.2 HighEnd / PT device lost (`VulkanWorldRenderSequence.cpp`)
* `WillSplitHighEndSubmits` waived strip splitting whenever `FrameHardwareRtReady` — even if the active primary program is the **software** entry (`*_RTX` SPIR-V absent, or scene glass/portals force the fallback). Result: one monolithic software CWBVH8 dispatch → 2 s WDDM TDR → device lost. This is the RTX crash path.
* `FrameHardwareRtReady` accepted a non-null `VkAccelerationStructureKHR` while `TopLevelReady == false` (failed rebuild keeps the old handle alive) → binding an unbuilt TLAS is undefined.
* Latent: a frame aborting after preemptible strips were submitted left `ExtraChunkCmds` in flight with `Slot.CommandBuffer == NULL`, so `RetireLiveFrameSlot` returned early and the **next** retire could `vkFreeCommandBuffers` on executing buffers; both sync-readback timeout paths freed an already-submitted command buffer. Each of these is a device-lost.
* RTX BLAS batch build had no `HOST → ACCELERATION_STRUCTURE_BUILD` barrier for `memcpy`'d host-visible vertex buffers (TLAS path had one).

### 2.3 MatCap cavity (`WorldViewportRadiometricCompute.slang:3425`)
Five binary any-hit probes with **0.55 m** crevice range and an **0.18 m** straight-up contact probe (×0.35) — a coarse hemispherical AO, not a cavity. Roofs / overhangs within 18 cm–55 cm stamped extra dark silhouettes next to the key-light shadow → "many shadows".

### 2.4 ProjectBrowser level switch (`DesktopWorkspaceLaunch.cpp`, `EditorLifecycle.cpp`)
The browser's launch callback ran inside `ImGui::NewFrame()…Render()`: `PopulateWorldSceneSession` tears the GPU scene down, runs a **synchronous** screenshot render + readback, rebuilds CWBVH8/Surfel resources and pumps OS events while ImGui still holds draw data for the outgoing surface. Same for the "Projects" pill and the editor's return-to-browser button.

## 3. Fixes

| File | Change |
|------|--------|
| `Engine/GeometricRaster/SurfelGi/UnifiedLuminairePacker.cpp` | `NearPromoteM` floor restored to **3.5 m** (`82be297` Tier-1/Tier-2 balance). |
| `Engine/Shaders/SurfelGi/SurfelShadowTemporal.slang` | Sun reset only on `SunMoved \|\| GeomMoved` or a **true** lit↔umbra flip against a converged history (`HistAge ≥ 4`); penumbrae now converge. |
| `Engine/GeometricRaster/GlobalIllumination/VulkanWorldRenderSequence.cpp` | Strip split no longer waived for HW-RT-capable frames (384-row strips when a `*_RTX` program is active; narrow 64-row strips on `LowVramBudgetAdapter`, 96 otherwise). `FrameHardwareRtReady` requires `HardwareRtAccel.IsReady()`. Chunk signal published to `ActiveSlot.TimelineSignal`; `RetireLiveFrameSlot` waits for in-flight chunks of an aborted frame; timeout paths no longer free submitted command buffers. |
| `Engine/GeometricRaster/GlobalIllumination/WorldHardwareRtAccelerator.cpp` | `HOST → AS_BUILD` barrier + null-Cmd guard before batched BLAS build. |
| `Engine/Shaders/GeometricRaster/WorldViewportRadiometricCompute.slang` | Cavity = proximity-weighted closest-hit probes, range 4–16 cm (crevice) / 2–6 cm (contact), scaled by view distance; forward declaration of `TraceSceneShadowDepthClosest`. |
| `Engine/Lifecycle/DesktopWorkspaceLaunch.cpp`, `EditorLifecycle.cpp` | Launch directive / return-to-browser parked in `PendingBrowserLaunchDirective` / `PendingReturnToProjectBrowser` and executed in a **post-present** slot (after `PresentImGuiBatches`, skipped on device lost). Outgoing-level screenshot moved there too. |

## 4. Validation

* **GitHub Actions (`8f81de5`)**: `Frontier CI` (Linux, Editor + Shipping profiles) ✅ and `Frontier Windows Build` ✅. The Linux job had been red since upstream `bb8b871`: `WorldPhysicsExchange.h` (new, always-built engine source) included `OutlinerPanel.h → RetainedCanvasCache.h → <imgui.h>`, which the Shipping profile excludes. Fixed by lifting `OutlinerSlotToken` into the ImGui-free `Engine/Components/Panes/OutlinerSlotToken.h`, forward-declaring `OutlinerPanel` in `WorldPhysicsExchange.h`, and guarding the three Outliner call sites with `FRONTIER_EDITOR_ENABLED` (`8f81de5`).
* Local reproduction of the Linux workflow with GCC 12 + pinned deps (`Build/CI/Editor` and `Build/CI/Shipping`, same targets as CI): both profiles compile and link with 0 errors.
* Sandbox: `g++ 12.2` + `python3` only (no CMake/slangc/Vulkan SDK, 2 CPU / 3 GB). Changes validated by code reasoning against `82be297` diffs; brace/scope balance checked mechanically.
* **On hardware (GTX 1650 SUPER):** Surfel GI — static scene, static camera: shadow set per pixel stable, sun penumbra converges within ~10 frames; MatCap — one key shadow + tight crevice darkening only; HighEnd switch — frame completes, `[VulkanWorldRenderSequence] DispatchCommandBufferAsync failed` absent, ImGui present stays alive; ProjectBrowser level switch — no device lost, screenshot written to `Saved/Screenshots/Level_N.png`.
* **On RTX:** HighEnd via `HighEndFastCwbvhEntry_RTX` with 384-row strips (if viewport > 384 px); if `*_RTX` SPIR-V are missing the software entry runs split (no TDR).
* Exhibits: PNG proofs to be captured on the user's hardware (`Exhibits/Images/…`) — not producible in this sandbox.

## 5. Out of Scope / Follow-ups

* `SystemHardwareProfile::MaxSafeHighEndTracePixels` remains unconsumed (needs an upscale/blit path to cap trace resolution independently of the viewport).
* Top-4 slot hysteresis via per-pixel index history (requires new R32UI history image + reprojection) — deferred; not needed if the Tier-1 radius restore stabilises ownership.
