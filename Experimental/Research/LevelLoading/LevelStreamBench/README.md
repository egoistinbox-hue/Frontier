# Level loading, streaming, uploads and raster commands

Patch against `cc4e4d6d3837f7eb286682f1a480956186fc0c5f` on `arena/3b48aa68-frontier`.

## Conclusion

- The longest stop of the main thread during a level switch fell from **1,022 ms to 119 ms** (measured, 40 switches).
- The largest level is usable after 467 ms instead of 996 ms.
- Small levels are usable **later** while the old level keeps rendering (level 2, 4).
- The stop itself got slightly longer for the small levels 2 and 4 (see the table).
- Graphics memory is lower and constant per level. Process memory is lower than before; see the 30-round test.
- The picture of the geometry pass is identical in every pixel in all 10 compared views.
- No real graphics card, HDD, SATA SSD, NVMe SSD or PCIe link was available. Those tiers are calculated, not measured.

The largest cause was one bug: `VulkanWorldRenderSequence::PurgeSceneResidencyForLevelSwitch` cleared `InstancedClusterVisReady`. Only `InitializeSequence` sets it again, so the first level switch turned off the GPU cluster path for the rest of the session, and every later switch rebuilt the flat BVH4 on the main thread.

## Were the four starting statements true?

| Statement | Result |
|---|---|
| `GeometryStreamSchedule.h` is unused | True. Only its own test included it. |
| Only the decode thread limit is applied | True for `HardwareAdaptiveLimits`. The upload, read depth, chunk size and read order limits had no reader. |
| `UploadToDeviceBuffer` waits after each upload | True. `UploadDualDeviceBuffers` did the same. |
| No work on raster commands was done | Partly. Culling and indirect rendering existed; the number of commands was one per visible cluster. |

## Build and test

Needs g++ with C++20, git, `libzstd-dev`, a Vulkan driver (Mesa llvmpipe is enough) and slangc. The bench compiles 79 engine files, not the engine.

```
git apply --check level-loading.patch && git apply level-loading.patch
python3 Experimental/Research/LevelLoading/LevelStreamBench/RunLevelStreamBench.py --slangc <path to slangc>
```

The runner builds the baseline commit in a worktree and this checkout with the same bench source, runs every mode on both and writes `Results/*.json`. One mode: `--only switches`.

Limit checks and schedule check:

```
cd Experimental/Research/RenderingPerfValidation
g++ -std=c++20 -O2 -DVALIDATE_ADAPTIVE_LIMITS -pthread -I Stubs -I ../../.. HostHardwareLimitValidation.cpp ../../../Engine/Configuration/HostHardwareProfile.cpp -o limits && ./limits
g++ -std=c++20 -O2 -I Stubs -I ../../.. GeometryStreamValidation.cpp -o stream && ./stream
```

Web demo: `npm install && npm run build`, then open `dist/index.html`. It reads the copied result files in `src/results`.

## Changes

| Area | Files and functions |
|---|---|
| Hardware | `HostHardwareProfile.cpp`: `DeriveAdaptiveLimits` adds loading upload, read-ahead, staging and ray network limits. `DetectWorkspaceStorageClass` treats `vd*` and `xvd*` disks as unknown, because they always report as rotating. `ReadWindowsPcieLink` reads the link of any vendor. `ApplyManualOverrides` covers every limit. |
| Reading | `LevelReadSequence` reads ahead of decoding, with one reader in disk order on hard disks. Uses `ReadQueueDepth`, `ReadChunkSize`, `SequentialReadOrder` and `ReadAheadLimitSize`. `LobbyGeometrySequence::ExecuteGeometryDecode` takes its bytes. |
| Background load | `ProjectSceneLoadSequence` loads on its own thread. `EditorLifecycle::OpenProjectSpaceSession` starts it and `HarvestLoadedScene` swaps the finished level in. |
| CPU preparation | `PrepareLevelContent` runs `EncodeClusterContent` and `ResolveOrBakeCwbvhBlasBatch` on the loader thread. |
| Uploads | `DeviceUploadSequence` batches copies. `VulkanInterchange::RegisterPreSubmitStep` puts them ahead of every later submission. `EnsureDeviceBufferCapacity` retires old buffers instead of waiting. GPU timestamps feed `IntakeUploadReading`. |
| Streaming | `VulkanWorldRenderSequence::AdvanceGeometryStream` and `ScheduleGeometryStream` use `GeometryStreamSchedule`. `SelectsCluster` in `WorldClusterCullCompute.slang` limits the detail cut to what is in VRAM. `WorldClusterVisRaster.slang` blends arrivals. |
| Raster commands | One instanced command per phase in `RecordInstancedClusterVisTwoPhasePass`, only if at least 85 % of its vertices are used. The log prints objects, clusters, commands and calls per level. |
| Memory | `FitLevelBuffer` shrinks oversized buffers. `SharedAccelerationRepository::LimitResidentNetworks` bounds the ray networks kept in RAM. |
| Old path | `SynchronizeSceneResources` builds the flat BVH4 for small levels only when an engine asks for it. |

### Overrides

`FRONTIER_STORAGE` (HDD, SATA, NVME), `FRONTIER_PCIE_GENERATION`, `FRONTIER_PCIE_LANES`, `FRONTIER_UPLOAD_LIMIT_MB`, `FRONTIER_DECODE_THREADS`, `FRONTIER_READ_DEPTH`, `FRONTIER_READ_CHUNK_MB`, `FRONTIER_READ_AHEAD_MB`, `FRONTIER_STAGING_MB`, `FRONTIER_NETWORK_MB`, `FRONTIER_HARDWARE_RT=0`.

## Results

Test machine: Intel(R) Xeon(R) Processor @ 2.60GHz, 2 threads, 2030 MB RAM, virtual disk `vda`, llvmpipe (LLVM 15.0.6, 256 bits) (software GPU, no PCIe link), g++ (Debian 12.2.0-14+deb12u1) 12.2.0. The software GPU runs on the same two threads as the loader.

### Level switch, before → after, median [ms] (measured)

| Level | Longest main thread stop | Usable, old level renders | Usable, main thread sleeps | Usable, files not in memory |
|---|---|---|---|---|
| 1 Cyclorama | 996 → **108** | 996 → **467** | 1,006 → **389** | 1,014 → **492** |
| 2 Forest Stage | 66 → **72** | 66 → **232** | 63 → **159** | 84 → **253** |
| 3 Racing Garage | 493 → **63** | 493 → **252** | 507 → **176** | 515 → **286** |
| 4 Training Ground | 54 → **79** | 54 → **106** | 58 → **49** | 62 → **138** |

### Other tests

| Test | Before | After | Evidence |
|---|---|---|---|
| Read and decode all levels, files not in memory | 190 ms | 167 ms | measured |
| Read and decode all levels, files in memory | 104 ms | 93 ms | measured |
| 256 uploads of 62.5 KB, main thread | 13 ms | 1.0 ms | measured |
| 64 uploads of 1 MB, until the GPU has finished | 4,189 MB/s | 3,927 MB/s | measured |
| Graphics memory, highest in the last two rounds | 504 MB | 304 MB | measured |
| Process memory, highest in the last two rounds | 916 MB | 761 MB | measured |
| Raster commands, largest view | 1336 | 2 | measured |
| Raster pass time, median of all views | 21 ms | 21 ms | measured |
| Warm load with 1, 2, 4 decode threads | 95, 107, 100 ms | 83, 85, 81 ms | measured |
| Largest change per tick while level 2 arrives, without → with blending | 100 % of pixels | 12 % of pixels | measured |
| HDD, SATA, NVMe with four PCIe links | see `tiers.after.json` | see `tiers.after.json` | simulated |

Process memory after the change, highest value per round over 30 rounds [MB]: 705, 725, 750, 750, 750, 766, 767, 767, 767, 767, 766, 767, 767, 800, 768, 768, 768, 767, 767, 768, 768, 768, 768, 767, 768, 768, 768, 767, 752, 767.

## What failed, did not improve or was not tested

- **Later than before:** level 2, 4 while the old level keeps rendering, and level 2 even with a sleeping main thread. Loading, encoding and the software GPU share two threads.
- **No speedup from fewer raster commands** on the software GPU. A first version with four commands sorted by cluster size changed pixels where surfaces overlap, so it was replaced.
- **Large uploads did not get faster.** The memory copy is the limit there.
- **Coarse detail first helps little with this content.** Most objects are saved with one detail level only, so they arrive in one piece.
- **Surfel GI gets its geometry in one tick,** because it bakes light once against the whole level.
- **The AutoSpace game** (`AutoSpaceLaunch.cpp`, `SelectStudioLobby`) still builds its level on the main thread. It profits from the renderer changes only.
- **A level switch still waits** for the ticks that the GPU has in work.
- **The transfer queue** is not used; copies run on the main queue.
- **Textures:** the 72 AutoSpace materials reference no texture files, so there was nothing to stream. Materials and objects are loaded per level.
- **Not tested:** a real GPU, a real PCIe link, HDD, SATA and NVMe, more than two CPU threads, hardware ray tracing, macOS.
- **Not run, only compiled:** `EditorLifecycle.cpp`, and the Windows version of `HostHardwareProfile.cpp` (mingw-w64).
- **Full lighting** did not finish on the software GPU: the first dispatch ran into the timeline timeout. The tests ran the real scene sync, culling, raster and depth passes.
- **Vulkan validation** reports render pass compatibility messages (00904, 02684) in the baseline and after the change. Synchronization validation reported no hazards in the raster test.
- **Not pushed:** the work was committed only locally, with `[skip ci]`.

## Sources

| Source | Choice it supports |
|---|---|
| [Khronos Vulkan tutorial: Synchronization and Streaming](https://github.khronos.org/Vulkan-Site/tutorial/latest/Building_a_Simple_Engine/Advanced_Topics/Synchronization_and_Streaming.html) | Batch copies, submit once and track them with a timeline semaphore instead of waiting per copy. |
| [Khronos Vulkan tutorial: Non-Blocking Data Uploads](https://docs.vulkan.org/tutorial/latest/Synchronization/Transfer_Queues_Streaming/02_non_blocking_uploads.html) | The CPU never waits for a transfer. The separate transfer queue it recommends is not used yet. |
| [Karis, Stubbe, Wihlidal: Nanite, SIGGRAPH 2021](https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf) | Clusters without a coarser replacement arrive first, so there is always something complete to show. |
| [From Navisworks to Nanite](https://www.thecandidstartup.org/2023/04/03/nanite-graphics-pipeline.html) | Explains why a detail cut stays free of cracks when missing levels are replaced by their parents. |
| [Zhihu notes on Nanite and Assassin’s Creed Unity](https://zhuanlan.zhihu.com/p/796582442) | Instancing whole clusters can change their order and cause flicker. The merged command therefore keeps the old order. |
| [Bilodeau: Vertex Shader Tricks, GDC 2014](https://www.slideshare.net/slideshow/vertex-shader-tricks-bill-bilodeau/33085509) | Fixed vertex count per instance with unused triangles moved out of view. |
| [Jimenez: Next Generation Post Processing, SIGGRAPH 2014](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/) | The noise pattern that decides which pixels show the new detail during a blend. |
| [Haas and Leis: What Modern NVMe Storage Can Do, VLDB 2023](https://vldb.org/pvldb/vol16/p2090-haas.pdf) | Solid-state disks need many requests at once, so the read depth follows the storage type. |
| [AMD: Understanding Performance of PCI Express Systems](https://docs.amd.com/api/khub/documents/4uw~7uS2eK5x7lKbNdxWlw/content) | Packet overhead, which is why the upload limit uses 75 % of the nominal link rate. |
| [Check your VPS disk for NVMe on Linux](https://www.ssdnodes.com/learn/verify-nvme-disk-on-linux) | Virtual disks always report as rotating, so the engine now treats them as unknown. |
| [Nixxes on Ratchet & Clank: Rift Apart](https://www.resetera.com/threads/ratchet-clank-rift-apart-pc-port-to-feature-direct-storage-with-gpu-decompression.742017/) | Streaming follows the measured bandwidth. Here timed copies adjust the upload limit. |
| [mingw-w64: pciprop.h](https://third-party-mirror.googlesource.com/mingw-w64/+/e4d49d12620f8f88c2fde4bf17a23c0d850aa20a/mingw-w64-headers/include/pciprop.h) | Property numbers for the PCIe link of any graphics card on Windows. |
