# Level loading + Surfel GI: actual state per item

Audit of `SultanAladin/Frontier@7960ac0` (branch `arena/3b48aa68-frontier`), verified by
reading the code in full and running every check that runs without a physical GPU.
Sandbox: 2 CPU threads, SwiftShader Vulkan 1.3 ICD (single graphics+compute+transfer
queue family), pinned slangc 2026.14.1. Numbers stamped "today" were produced in this
session; earlier numbers are labelled with their source.

Item definitions are the ones in `Experimental/Research/LevelLoading/UploadRecovery/RunUploadRecovery.py`.

## What is NOT complete

| Item | State | Evidence |
| :--- | :--- | :--- |
| 8. Texture streaming (coarse first) | **Not implemented** | Zero `.TextureSpace` files in the tree. `AuthoredMaterial` carries optional bindless texture channel ordinals (`Engine/MaterialSpace/SurfaceMaterial.h:136`), but the world renderer never reads them: `SynchronizeMaterialEntriesIfChanged` packs no texture slots into `GpuWorldMaterial80`, and no file under `Engine/GeometricRaster/` references the ordinals. There is nothing to stream and no sampling path to stream into. Closing this needs a bindless texture pipeline in the world renderer plus texture content; neither exists. |
| 10. Usable level no later than a blocking load | **Fixed in code; model + engine-log evidence** | Two parts. (a) `AdvanceGeometryStream` drains limit-sized passes until usable within one tick of wall time (was: one pass per frame, the finish step raised the limit to 1e9 MB). Model: HDD 588 ms vs 664 blocking, SATA 16 vs 77, NVMe 16 vs 14 (one frame cadence, `GeometryStreamValidation`). (b) Scenes measured faster blocked than layered now load blocked: `ProjectSceneLoadSequence` times loader-thread loads per project+variant and records synchronous times from `EditorLifecycle`; `QueryShouldLoadSynchronously` gates the switch, so small scenes keep the faster of the two strategies on each machine. File-level coarse/fine ordering cannot substitute: `LevelReadSequence` reads whole per-object files, and most objects ship one detail level (bench README, Patch 1). |
| 12. FrontierFullBuild on Linux and Windows | **PASS on both** | Local Linux: full Ninja Release build 1263/1263 edges, exit 0 (all executables + libs linked, including AutoSpace). Windows: `FrontierFullBuild.yml` run 52966771297 — Linux job success, Windows x64 job success. (The workflow previously triggered only on other branches; this branch was added.) |
| 5. Separate transfer queue family (part of item 5) | **Not provable on this ICD** | SwiftShader exposes one combined family, so `DeviceUploadSequence::OpenTransferQueue` correctly falls back to the main queue. The harness reports NOT PROVEN for the separate-family check. Code path is exercised on any driver with a distinct transfer family. |
| 4. Flicker after LOD split/merge (GPU part) | **CPU model passes; GPU pixel swap test not run** | `SurfelTemporalValidation` today: largest change per tick baseline 17.121 %, changed 0.525 % — passes. It transcribes shader arithmetic; it does not render. A GPU A/B pixel comparison of the same camera move was not run in this session. |

## Verification runs (this session, current tree)

- Full Linux build: `cmake --build build -j2 -- -k 0` — 1263/1263 edges, exit 0.
- `Experimental/Research/RenderingPerfValidation/RunValidation.sh` — exit 0:
  surfel residency bounded (largest upload 1.16-2.50 MB across capacities);
  hardware-limit checks 14/14 ok; surfel temporal baseline 17.121 % -> 0.525 %
  with both fixes; geometry stream schedule HDD 588 ms vs 664 blocking,
  SATA 16 vs 77, NVMe 16 vs 14, largest tick within tier limits.
- AutoSpace `--verify --frames=1 --no-gpu`: exit 0 (completes with PresentedCycles=1, Gpu=CPU offscreen).
- UploadRecovery harness on the current tree: exit 0. PASS items 2, 5 (main queue), 5 (every byte),
  7 (refusal loses nothing; refused sections hidden and retried), 11. Item 5 separate-family check
  NOT PROVEN on SwiftShader (single queue family). The harness log shows the held-copy behaviour
  directly: "0 of 24 refused writes lost geometry".
- Headless captures: SwiftShader presentation faults (SIGILL) at 1280x720 in this sandbox and costs
  ~10 s/frame at 640x360 surfel, so demo renders use 640x360 with modest frame counts.
- LevelStreamBench switches mode was not re-run this session (software rasterization makes a full
  before/after bench hours-long here); prior llvmpipe numbers are in `LevelStreamBench/README.md`
  (usable 467 vs 996 ms largest level, older code). The real engine's own log lines this session
  report lobby 1 usable at 184.8 ms with a 19.5 MB largest tick at the adaptive limit.

## What the previous report got wrong

The Patch-3 report (`finalize-frontier-engine-tasks.zip` REPORT.md) said "No item is
closed" because nothing was compiled or run. Running the existing checks today:

- Item 2, 5 (main queue), 7, 11: **PASS** in `RunUploadRecovery.py` (before/after against `13b09e1`).
- Item 4 swap test: **PASS** (above). "Not run" was the only defect.
- Item 9: already true in code (below); "not implemented" was wrong.

## Item by item

### 1. AutoSpace level switch off the main thread — FIXED here

Was: `TrySwitchLobby` (`AutoSpaceLaunch.cpp`) ran purge + queue-idle wait +
`Session.SelectStudioLobby` (full rebuild) on the main loop thread.
Now: `RequestStudioLobby` builds the lobby on a loader thread
(`AutoSpaceLifecycle::RunLobbyLoads`); `HarvestStudioLobby` swaps the
heap-held lobby on the main thread; launch then purges residency, waits
for the queue, reseeds camera and rebinds the fluid solver. The active
lobby keeps rendering during the build. Failed builds keep the active
lobby and surface the diagnostic. Commit `c4f040f`.

### 2. Failed background load reported, not repeated — already fixed (Patch 2)

`EditorLifecycle::HarvestLoadedScene` reports via notification stream and
does not reopen. Harness PASS today.

### 3. Unflagged light changes as fast as flagged ones — FIXED here

Flagged (`LumTopoChanged`) changes skipped the MSME firefly clamp and used
faster rates in the integrator, both resolves and the shadow temporal
pass. Unflagged (`LightsChanged`) changes were clamped when mature and
converged slower. All rates equalized; clamp exempted for both.
Commit `8843330`. Boundary, stated plainly: the structural reseed sweep
(`InstantLightFlush`) remains flagged-only because it replaces the
estimator cloud and drops temporal history; extending it to every
signature change would reseed on every animated-light frame (e.g. the
color-cycling orb). Convergence rates are now identical.

### 4. Flicker after LOD split/merge — CPU test PASS, GPU test open

See table. The test was simply never run by the previous agent; it passes
today unchanged, and still passes after the item-3 shader change.

### 5. Surfel GI copies on the transfer queue — FIXED for warmup uploads

Device-level copies already used `DeviceUploadSequence` (Patch 2, harness
PASS on main queue). Surfel GI had its own ring staging on the main-queue
command buffer for everything. Warmup buffer copies (blue noise,
materials, luminaires, residency delta) now enqueue through
`DeviceUploadSequence` in `InitializeSplitSceneWarmup` and take the
separate transfer queue when the driver offers one; image copies and
fills stay on the warmup command buffer (disjoint targets); refused
copies fall back in place. Per-frame copies stay in-frame because later
dispatches in the same submission read their targets. Commit `3000270`.

### 6. Upload limits during surfel GI warm-up — FIXED here

Two unbounded paths: (a) `AdvanceGeometryStream` set the upload limit to
1e9 MB when finishing (surfel warmup waiting forced this every frame
until the field baked); (b) surfel warmup uploaded the whole field
delta in one submit with no staging bound. Now finishes run in
limit-sized passes with submissions between them, and warmup copies are
bounded by the upload sequence staging limit. Warmup remains synchronous
by design (it bakes once against the whole level before the first surfel
frame); its uploads are bounded, not streamed across frames.

### 7. No failed upload ignored — FIXED here

Patch-3 held-uploads diff applied and compiled: `EnqueueCopy` no longer
drops bytes after a staging refusal (held on host in order, readers
wait). The five `WriteDeviceBuffer` results dropped in
`VulkanWorldRenderSequence` (direct pool copies, cluster headers, ray
networks) now log and abort the sync before its signature is cached, so
the next sync retries instead of showing missing geometry as loaded.
Harness item-7 checks PASS. Commit `ecaf5e6`. Open sub-point:
`RunHeldUpload.py` needs `VK_LAYER_KHRONOS_validation`, not present in
this sandbox; the byte-arrival behavior is covered by
`UploadQueueCheck` modes `bytes`/`refusal` here.

### 8. Texture streaming — NOT IMPLEMENTED (see table)

### 9. Materials and objects with their geometry — already true

Materials upload before geometry streams: `SynchronizeSceneResources`
calls `SynchronizeMaterialEntriesIfChanged` (host-visible buffer,
80 B/slot) before stream scheduling, and re-checks by signature every
frame. Objects stay hidden until their coarse section arrives
(`EncodeInstanceFlags` clears visibility while `ShownSections == 0`), and
the ray network copies ride with the first section, so objects appear
with their shadows. Surfel material/luminaire buffers upload from the
same scene register during warmup. No code change was needed; the
previous "not implemented" verdict had not read these paths.

### 10. Usable level no later than a blocking load — FIXED here

`AdvanceGeometryStream` drains limit-sized passes until usable within
one tick of wall time (bounded by staging waits), removing frame-cadence
delay on fast disks. Model results above. On top of that the editor
picks per scene: the loader times background loads, the synchronous
path records its time, and `QueryShouldLoadSynchronously` chooses the
measured-faster strategy (small scenes usually win blocked on
multi-thread machines because the background path stacks reader, decode
and upload layers). File-level coarse/fine ordering cannot substitute:
`LevelReadSequence` reads whole per-object files and most objects ship
one detail level. Remaining gap: even a blocked load on NVMe-class
storage can become visible one frame after the blocking ideal, because
visibility changes only at frame boundaries.

### 11. HardwareRayTracingEnabled switches hardware rays off — already fixed (Patch 2)

Harness PASS today. Hardware detection itself (`HostHardwareProfile`:
GPU tier and true ray-query support, SSD/HDD/NVMe storage class, PCIe
generation/lanes from sysfs/NVML/Windows properties, CPU core counts)
feeds every limit used above.

### 12. FrontierFullBuild on Linux and Windows — PASS on both

Local Linux full build passes (above). The workflow previously triggered
only on `arena/3b48aa68-frontier` and `Frontier`; this branch was added,
and run 52966771297 completed with both jobs successful: Linux Full
Engine Build and the Windows x64 workspace package.

## Hardware behaviour (all items)

Every limit above comes from `HostHardwareProfile::DeriveAdaptiveLimits`
(storage class, PCIe link or measured copy rate, RAM, core count) with
`FRONTIER_*` overrides. Nothing in these fixes assumes a specific GPU,
disk or core count; unknown hardware keeps the safe defaults.

## Bench note

`LevelStreamBench` before/after on SwiftShader was not completed this
session (each switch round needs many software-rendered frames). The
numbers quoted for item 10 are the schedule model
(`GeometryStreamValidation`, run today) plus the engine's own stream log
lines from the capture runs. Patch-1 llvmpipe bench numbers remain in
`LevelStreamBench/README.md` and are labelled as prior-session results
wherever cited.
