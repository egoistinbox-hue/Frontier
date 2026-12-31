# Portal-Swapped WorldBundle & Fast Surfel Load Plan

Active plan for wiring portal-swapped complete worlds (`1 Active + 1 Prefetch`) and faster Lobby/Match loading into
`egoistinbox-hue/Frontier` (`arena/88696ba4-frontier`).

## Scope & SDF Clarification

- **C++ world/level runtime uses ZERO SDF terrain/gorge code.** Geometry uses `ClusterPyramid` + `CWBVH8` +
  `SurfelLodForest` (confirmed in `SurfelGiCompletionReport.md`: "`0 B`-SDF `CWBVH8` direct shadows").
- **SDF rock/gorge generators** (`SparseSdfBrickGrid.js`, `QefDualContour.js`, `UnifiedSdfGorge.js`) remain
  **HTML-demo-only** under `tools/terrain-studio-v2/` and are **not** planned for C++ world conversion.
- `Engine/WorldPartition/` updated `RegionCategory::UnifiedSdfGorge` → `RegionCategory::StratifiedGorgeGeometry` and
  `OverhangSdfEnabled` → `OverhangGeometryEnabled`.

## 1. Portal World Lifecycle (`1 Active + 1 Prefetch`)

```text
  Lobby 1 Cyclorama ──(Portal 1)──► Dunes #13 Sunset ──(Portal 2)──► Maze #101 Inverted
  • Cool softbox, 0 clouds          • Sun el=12°, clouds, dust       • Ocean ceiling 46 m, motes
  • Shared vehicle/wheels           • Same vehicle/wheels (RAM hit)  • Same vehicle/wheels (RAM hit)
```

| Phase | Owner / Action | GPU & RAM | Replicated Datagram |
| ----- | -------------- | --------- | ------------------- |
| `IdleInActiveWorld` | Only Active `WorldBundle` runs | `1` world | `0 B` idle |
| `PrefetchingTarget` | `BeginPortalPrefetch()` on background threads | `<= 2` worlds | `40 B` `FPT1` `PrefetchHint` |
| `AtomicWorldSwap` | `ExecuteAtomicSwap()` flips sky/sun/clouds/particles/surfels together | `1` live + `1` retiring | `40 B` `FPT1` `SwapDirective` |
| `DeferredReclaimPrevious` | `CompleteDeferredReclaim(CompletedTimelineTick)` after GPU fence | Drops back to `1` world | `0 B` |

## 2. Exact Wiring Targets in `egoistinbox-hue/Frontier`

| Target File (`arena/88696ba4-frontier`) | Current Bottleneck / Behavior | Concrete Change |
| --------------------------------------- | ----------------------------- | --------------- |
| `Projects/AutoSpace/Source/Gameplay/LobbyLifecycle.{h,cpp}` | `ClearLobbyObjects()` tears down physics, tyre fluid, vehicle rig, `GeometryAssets`, `ParticleClouds` synchronously | Keep shared vehicle/wheel hashes in `SharedAssetRetentionTable`; swap only per-world `WorldAtmosphereBundle`, `WorldCloudBundle`, `WorldParticleAudioBundle`, and level geometry |
| `Engine/GeometricRaster/SurfelGi/SurfelGiRasterization.cpp:782–802` | `PurgeSceneResidency()` clears `PyramidForestCache` & `CachedStaticClipmapSourcesYUp` on every level switch | Split into `PurgeWorldInstancesOnly()` (drops previous level) vs `PurgeAllCaches()` (process shutdown only) |
| `Engine/GeometricRaster/SurfelGi/SurfelGiRasterization.cpp:1517–1531` | `UniqueMissKey` hashes `(PyramidAsset*, QuantSpac, DefaultMatSlot)` → re-bakes identical mesh per material slot or tiny scale delta | Key baked `SurfelLodForest` by `(ContentHash64, CoarsenedSpacingBucket)` and bind material slot separately |
| `Engine/GeometricRaster/SurfelGi/SurfelGiRasterization.cpp:2247, 2606` | `NeedsWarmup = true` runs `SurfelWarmupBounces = 8` (up to `12`) before steady display | Apply `WorldSurfelWarmupProfile`: `2` bounces pre-swap + `6` deferred bounces over post-swap ticks |
| `Engine/SpatialAcceleration/SharedAccelerationRepository.cpp:310–355` | `TryLoadPayloadFromDisk()` acquires `CacheMutex` while reading `.cwbvh8`/`.fslh` files sequentially | Read file bytes lock-free across `std::thread` workers on SSD; keep single sequential `.FrontierBakePack` stream for HDD |
| `Engine/Lifecycle/RuntimeWorldHost.h` | Shipping host boots single `.WorldSpace` file | Accept `PortalTransitionSequence` so Shipping & Editor execute identical world swaps |

## 3. Load Strategy Policy (SSD vs HDD)

| Storage / Scenario | Selected Strategy | Reason |
| ------------------ | ----------------- | ------ |
| Shared vehicle/prop across portal swap | Process-wide RAM cache | Instant hit; zero disk or bake cost |
| NVMe / SATA SSD cold level load | Parallel lock-free `.cwbvh8`/`.fslh` reads | Saturates SSD queue depth without `CacheMutex` contention |
| Mechanical HDD cold level load | Single sequential `.FrontierBakePack` stream | Eliminates random head seeks across small files |
| Cache miss (first-ever build) | LPT multi-threaded CPU bake + persist to pack | Never re-baked on subsequent launches |

## 4. Verification Status

| Suite | Result |
| ----- | ------ |
| `WorldPartitionValidation` (updated, zero SDF) | Run this turn — see delivery table |
| `PortalTransitionValidation` (Lobby → Dunes → Maze) | Run this turn — see delivery table |
| `WorldLoadBenchmark` (RAM vs SeqPack vs Parallel vs Rebuild) | Run this turn — see delivery table |
| Live Vulkan GPU + Windows MSVC + real HDD seek | Not run in this Linux sandbox |
