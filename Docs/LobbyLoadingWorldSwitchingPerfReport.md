# Frontier: Lobby Loading & World-Switching Performance Investigation

**Target repository & branch:** `SultanAladin/Frontier` · `origin/arena/f00e340e-frontier`  
**Verified starting commit:** `d86aa067b81a873ce3d4af1c4749e32dd02733c5` (*Q3 finale: container checksum v2 (xxHash) + one-shot Gen-2 content re-bake — density parity closed*)  
**Date:** 2026-12-22  
**Workspace isolation:** All source inspection and compilation ran in detached scratch clone `/tmp/frontier_perf_ws` at `d86aa067b81a873ce3d4af1c4749e32dd02733c5`. Session checkout `/home/user/Frontier` remains untouched on `arena/3b48aa68-frontier` (`e1ce5629e8927ea1fc1b11646df21e7332687e68`), zero production files modified.  
**Artifacts:** Reproducible C++20 micro-benchmarks and JSON outputs saved under `Experimental/Research/LoadingPerfBench/`.

---

## Executive Summary

At commit `d86aa06`, Frontier has already completed the Q1→Q2→Q3 load-path wave (4-chain word-stepped FNV-1a bake-input digest, persisted raw `SmoothTriangles`, parallel bounds rebuild, binary `OBL1` materials, binary `WPF2` world placements, container checksum v2 `xxHash64`, and Gen-2 content re-bake achieving exact `446,607 = 446,607` triangle parity). However, **Gen-2 density multiplied on-disk geometry footprint to `71.14 MB` across 96 `.GeometrySpace` files (`36.37 MB` for Lobby 1 alone)**, exposing six concrete, source-verified bottlenecks across lobby loading, acceleration archive retrieval, deserialization, and world switching:

1. **Archive `SmoothTriangles` triple-copy & full mutex serialization** (`WorldAccelerationArchive.cpp:372–385, 483–489`; `LobbyGeometrySequence.h:355`) — `16.69 ms` on 2 threads (`+4.0%` *slower* than 1 thread; `17.10 ms` average mutex wait; `99.91 MB` heap churn for `33.30 MB` data). Lock-free `pread()` cuts this to **`5.00 ms` (`3.34×`, `−70.0%`)**; `mmap` + 1 copy to **`4.50 ms` (`3.71×`)**; `mmap` zero-copy view to **`2.31 ms` (`7.24×`, `−86.2%`)**.
2. **Container section copy + `ifstream` zero-init + `ComputeXxHash64` `-O2`/MSVC trap** (`SpaceContainerCodec.cpp:618, 664`; `ContentHashCalculator.cpp:38–46`) — `ReadLittleEndian64` uses a byte-by-byte shift loop that GCC 12.2.0 fails to collapse at `-O2` (`CMakeLists.txt:165, 168, 175, 574`), causing a **`4.44×` checksum regression** (`22.79 → 5.13 ms` with `std::memcpy`; `-O3 -march=native` already reaches `4.20 ms` vs `libxxhash0` `3.90 ms`). Moving container I/O to `MemoryMappedFileView` + zero-copy `std::span` cuts Lobby 1 I/O+checksum+slice from **`9.71 → 7.23 ms` (`−25.6%`)** at `-O3` (**`32.14 → 7.92 ms`, `4.06×`** at `-O2`) and eliminates **`99.96%` of heap bytes** (`71.99 MB → 28 KiB`).
3. **End-to-end Lobby 1 Gen-2 geometry + archive pipeline (`36` files, `36.37 MB`, `527,061` tris, 2 threads, `-O3`)** — drops from **`26.04 ms` (p95 `28.45 ms`, `43.45 ms` CPU)** to **`9.87 ms` (`2.64×`, `−62.1%`, `19.06 ms` CPU)** with rehash, and **`8.16 ms` (`3.19×`, `−68.7%`)** when reusing the already-computed checksum/digest instead of re-hashing the exact same pyramid bytes. At `-O2`, it drops **`48.21 → 8.24 ms` (`5.85×`, `−82.9%`)**.
4. **Per-record deserialization & per-face heap churn** — `WideBoundingNetwork::DeserializeFromBinaryBytes` (`WideBoundingNetwork.cpp:860–870`) improves **`10.35 → 8.36 ms` (`−19.2%`, `1.24×`)** at `-O3` (`11.94 → 10.21 ms` at `-O2`); `ClusterPyramid::DeserializeFromBinaryBytes` (`ClusterPyramid.cpp:2739–2763`) improves **`7.01 → 6.52 ms` (`−6.9%`)** at `-O3` (`8.89 → 7.85 ms`, `−11.7%` at `-O2`); `DecodePolygonNetworkBinary` (`GeometryCodec.cpp:114–116`) drops **`1.502 → 0.366 ms` (`4.11×`, `−75.6%`)** across all 96 real files by hoisting 3 per-face `std::vector`s out of the face loop.
5. **Spin-`yield()` busy-wait on 2-vCPU hardware** (`LobbyGeometrySequence.h:593–605`) — consumes **`11.24 ms` caller CPU** for an `11.25 ms` wait (`99.9%` core burn). Replacing with `std::condition_variable` keeps wall time identical (`11.13 ms`) while cutting caller CPU to **`0.58 ms` (`19.4×` less CPU, `−94.8%`)**.
6. **Real asset duplication & world-switching cache destruction** — 40 wheels (`14.85 MB`) share identical `(2770, 5536, 45)` topology differing only by `1-ULP` float subtraction noise (`0.42%` byte diff FL vs RL), uniform scale, or Y-mirror; 2 exact-duplicate `ClusterPyramid` pairs waste `2.68 MB` on disk because `BakeLobbyToDisk` prefixes filenames with `DisplayTitle` (`AutoSpaceSpaceResourceRepository.cpp:427`). On world switches, `TrySwitchLobby` (`AutoSpaceLaunch.cpp:990–1018`) issues **3 separate `WaitQueueIdleSafe()` stalls**, wipes content-hashed GPU caches (`BlasByContentHash`, `CwbvhBlasCache`, `AssetClusterTreeCache`, `PyramidForestCache`), and calls procedural `InitializeSceneLayout()` instead of the Gen-2 disk-backed loader; `AutoSpaceLifecycle::Initialize` (`AutoSpaceLifecycle.cpp:101–109`) decodes `MainWorld.WorldSpace` twice.

**Quality preservation:** Every optimization tested produced **bit-exact** outputs (`CHECK_XXH64_MISMATCHES=0`, `pyramid_digest = 0x2ed1557d6c214d50`, `world_tree_digest_match = true`, `smooth_triangles digest_match = true`, `PGN bad=0/0, match=1`, `exp6 digest_match_exact = true`). Zero geometry, triangle, material, lighting, or shadow reductions.

---

## 1. Branch, Commit, Build Environment & Limitations

| Item | Verified Value |
|---|---|
| Repository | `https://github.com/SultanAladin/Frontier` |
| Branch / Commit | `origin/arena/f00e340e-frontier` @ `d86aa067b81a873ce3d4af1c4749e32dd02733c5` |
| Prior Q-wave commits | `7130807` (S1+S2 archive), `76568ec` (Q1 fast digest), `6f9d3d2` (Q2 4-item wave), `d86aa06` (Q3 xxHash v2 + Gen-2 re-bake) |
| Submodules / LFS | No `.gitmodules`; no LFS files in workspace |
| OS / Kernel | Linux `6.1.158+` x86_64 (`SMP PREEMPT_DYNAMIC`) |
| CPU | **2 vCPUs** (1 core / 2 threads), Intel Xeon @ 2.60 GHz (L1d `48 KiB`, L2 `1.3 MiB`, L3 `54 MiB`) |
| RAM / Disk | `3.8 GiB` RAM (`0 B` swap), `21G` root (`19G` free) |
| Compiler / Tools | `g++ (Debian 12.2.0-14+deb12u1) 12.2.0`, `make`, `python3` |
| System Libraries | `libzstd1 1.5.4`, `libxxhash0 0.8.1`, `zlib1g 1.2.13` |
| Unavailable Tools | `clang++`, `cmake`, `ninja`, `perf`, `strace`, `valgrind` not installed |
| Repo External Packages | `ExternalPackages/` (`tomlpp`, `zstd`, `glfw`) absent offline (`Automation/PrepareDependencies.py` cannot reach non-allowlisted hosts) |

**Scope & honest limitations:**
- Because `ExternalPackages/` (`tomlpp`, `glfw`, Vulkan SDK) and a GPU are unavailable in this headless Linux container, the full `AutoSpace` binary could not be linked or Vulkan-rendered here.
- **What WAS compiled directly from unmodified `d86aa06` sources:** `Engine/Serialization/DependencyOrder/ContentHashCalculator.cpp`, `Engine/Serialization/Container/MemoryMappedFileView.cpp`, `Engine/SpatialAcceleration/WideBoundingNetwork.cpp`, and `Engine/SpatialAcceleration/ClusterPyramid.cpp` (compiled cleanly with `g++ 12.2.0 -std=c++20` at both `-O2` and `-O3 -march=native`, zero stubs).
- **Real content dataset tested:** All **96 Gen-2 `.GeometrySpace` files (`71,136,128 B` / `71.14 MB`)** and all **4 `.WorldSpace` files** from `Projects/AutoSpace/Content/`. Tier-1 TOML headers were indexed once using Python 3.11 `tomllib` so C++ tests hit the exact real byte offsets and lengths inside the `.GeometrySpace` files directly from disk.
- System `libzstd.so.1` and `libxxhash.so.0` were loaded via `dlopen` for exact compression and reference `XXH64` comparisons.
- Cold page-cache tests used `posix_fadvise(POSIX_FADV_DONTNEED)` (verified working: `warm 10.34 ms` vs `cold 31.15 ms`). HDD/SSD/NVMe timings are explicitly labeled **analytical bandwidth models** because physical rotational storage is not attached.

---

## 2. Existing Loading & World-Switching Architecture (`d86aa06`)

Frontier currently has **three distinct loading/transition paths**:

### 2.1 Procedural Studio Lobby Path
`AutoSpaceLifecycle::SelectStudioLobby()` (`Projects/AutoSpace/Source/Gameplay/AutoSpaceLifecycle.cpp:161–166`) → `LobbyLifecycle::InitializeSceneLayout()` (`LobbyLifecycle.cpp:196–328`):
- Calls `EnsureSharedAssetsLoaded()`, then `ClearLobbyObjects()` (tears down `HeroTyreFluid`, `HeroVehicleRig`, `HeroPhysics` synchronously).
- Opens `AccelerationArchive/<Lobby>.WorldAcceleration` (`FRNTARC1`, zstd-3 payloads for `Pyramid`/`WorldTree`, raw for `SmoothTriangles`).
- Runs procedural `BuildLobby*Level()` **serially** on the caller thread, even on warm reloads.
- For every entity (`AppendSurfaceEntity`, `LobbyLifecycle.cpp:407–488`), builds the full `PolygonNetwork`, hashes every vertex/edge/face with `DigestPyramidBakeInput()` (Q1 4-chain word-stepped FNV-1a), tries `TryRetrievePyramid()`, and falls back to `ClusterPyramid::BuildFromPolygonNetwork()`.
- Calls `FinalizeWorldSceneAcceleration()` (`LobbyLifecycle.cpp:773–833`), which runs `ComputeWorldSceneRevision()` (`LobbyLifecycle.cpp:855`) calling `DigestPyramidOutput(*Pyr)` over **every instance's full pyramid** (including duplicate pyramids), then retrieves or rebuilds `WideBoundingNetwork`.
- Note: `AutoSpaceLifecycle::Initialize()` (`AutoSpaceLifecycle.cpp:101–109`) calls `WorldHost.LoadWorldSpaceFile(StartupWorldPath)` and **immediately decodes `MainWorld.WorldSpace` a second time** via `WorldSpaceDecoder::DecodeFromFile()`.

### 2.2 Disk-Backed Lobby Path
`AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk()` (`AutoSpaceSpaceResourceRepository.cpp:544–789`) + `LobbyGeometrySequence` (`LobbyGeometrySequence.h`):
- Parses `<Lobby>.WorldSpace` (`WPF2` binary placements since Q2, `xxHash64` checksums since Q3).
- Launches `LobbyGeometrySequence` with `clamp(hw_threads - 1, 1, 4)` workers (1 worker on this 2-vCPU machine). Placement policy chooses `OnCaller` extraction for `>16` assets on `<=2` threads, `InTask` otherwise.
- **Sequential caller work before geometry:** Decodes `Solar`, `AreaLights`, and `MeasuredLuminaires` (`.PhotometrySpace`) synchronously on the caller thread (`AutoSpaceSpaceResourceRepository.cpp:620–682`) rather than enqueueing them in `LobbyGeometrySequence`.
- For each unique `.GeometrySpace`, `SpaceContainerDecoder::DecodeFromFile()` reads the entire file into a zero-init `std::vector<std::byte>`, parses+normalizes the TOML manifest, checksums sections, and **copies every binary section** via `Block.PayloadBytes.assign(...)` (`SpaceContainerCodec.cpp:618`).
- `FinalizeGeometryExtract()` (`LobbyGeometrySequence.h:345–400`) computes `DigestPyramidOutput()` on every decoded pyramid, locks `DerivedArchiveMutex`, calls `TryRetrieveSmoothTriangles()`, and falls back to `BuildLocalSmoothTrianglesFromPyramid()`.
- Repeated instances **deep-copy** `LocalSmoothTriangles` (`AutoSpaceSpaceResourceRepository.cpp:719`) instead of sharing immutable storage.
- Calls `RebuildShowcaseSceneAcceleration()` (Q2 parallel bounds fill, triangle-mass-balanced splits).

### 2.3 Portal Transition, World Switching & Unloading Path
- **Active runtime hot-switch (`AutoSpaceLaunch.cpp:990–1018`, `TrySwitchLobby`):**
  1. Synchronously encodes and saves a thumbnail PNG (`SavePresentedThumbnailTo`).
  2. Calls `GpuRenderer.PurgeSceneResidencyForLevelSwitch()` (`VulkanWorldRenderSequence.cpp:1622–1650`) → `FlushAllAsyncDispatches()` + **`WaitQueueIdleSafe()` #1**.
  3. Calls `VulkanDevice.WaitQueueIdleSafe()` → **`WaitQueueIdleSafe()` #2**.
  4. `WorldHardwareRtAccelerator::PurgeSceneResidency()` (`WorldHardwareRtAccelerator.cpp:114–136`) calls **`WaitQueueIdleSafe()` #3**, then destroys all `BlasByContentHash` entries.
  5. `SurfelGiRasterization::PurgeSceneResidency()` (`SurfelGiRasterization.cpp:779–808`) unconditionally clears `PyramidForestCache`, `PyramidMaterialSummaries`, and `CachedStaticClipmapSourcesYUp`.
  6. `VulkanWorldRenderSequence` unconditionally clears `CwbvhBlasCache` and `AssetClusterTreeCache`.
  7. Calls procedural `Session.SelectStudioLobby()` (ignoring the parity-exact Gen-2 disk-backed lobbies) and sets `SceneGpuDirty = true`.
- **Unintegrated prototype (`Engine/WorldPartition/WorldBundleTransition.{h,cpp}`):** Confirmed **0 callers** outside its own validation test. Keeps peak 2 worlds on client / occupancy-leased retention on server, but is not wired into `AutoSpaceLaunch`, `AutoSpaceLifecycle`, or `RuntimeWorldHost`.

### 2.4 Gen-2 Content Footprint (Measured Directly on Disk)

| Lobby (`.WorldSpace`) | Placements | Unique `.GeometrySpace` | Total File Bytes | `ClusterPyramid` Bytes (%) | `PolygonNetwork` Bytes | `zstd-1` Total (%) |
|---|---:|---:|---:|---:|---:|---:|
| `StudioLobby1Cyclorama` | 38 | 36 | `36.37 MB` | `35.32 MB` (97.1%) | `1.01 MB` | `13.97 MB` (38.4%) |
| `StudioLobby2ForestStage` | 32 | 24 | `15.51 MB` | `14.84 MB` (95.7%) | `0.64 MB` | `5.65 MB` (36.4%) |
| `StudioLobby3RacingGarage` | 34 | 33 | `19.96 MB` | `18.98 MB` (95.1%) | `0.94 MB` | `7.55 MB` (37.8%) |
| `StudioLobby4TrainingGround` | 12 | 8 | `2.30 MB` | `2.07 MB` (90.0%) | `0.23 MB` | `1.08 MB` (47.0%) |
| **All 96 files on disk** | — | **96** | **`71.14 MB`** | **`68.33 MB` (96.1%)** | **`2.69 MB` (3.8%)** | **`24.41 MB` CP** |

*(Tier-1 TOML manifests total only `0.09 MB` = `0.13%` across all 96 files; `AnalyticalCapsules` total `0.02 MB`.)*

---

## 3. Baseline Measurements (Prior Repo Report + New Reproducible Runs)

### 3.1 Prior Q3 Baseline Reported in `Experimental/Research/LevelLoading/level_loading_research.html` §19 (Commit `d86aa06`, full app harness)
- Procedural `InitializeSceneLayout` (warm, post-Q1): `~508 ms` (was `658 ms`; level-procedural build `~290 ms` remaining).
- Disk-backed Gen-2 warm loads (`LoadLobbyFromDisk`, smooth persistence ON): **L1 `~76 ms`** (off `91.9 / 95.4 ms`), **L2 `31.6 ms`**, **L3 `49.1 ms`**, **L4 `11.4 ms`**.
- Golden Gen-2 fingerprints: L1 `0xbf38461dc54fb6c2`, L2 `0xca77cdb830248047`, L3 `0x740f29bd6cf8307a`, L4 `0x897d6b4b55eef7b6`.
- Render parity: `446,607 = 446,607` triangles (`1.000×`).

### 3.2 New Micro- & Pipeline-Level Baselines (This Investigation, 25 interleaved reps, 2 vCPUs)
All values on real **Lobby 1 Gen-2 assets** (`36` files, `36.37 MB`, `262,661` unique verts, `527,061` unique tris, `4,230` clusters, `438,159` level-0 smooth tris = `33.30 MB` at `76 B/tri`, built `WideBoundingNetwork` = `74,287` nodes / `516,376` prims / `34.29 MB`):

| Stage / Operation | `-O2` Median (p95) | `-O3 -march=native` Median (p95) | Notes |
|---|---:|---:|---|
| Fresh `WideBoundingNetwork` SAH build | `857.45 ms` | `728.20 ms` | Why archive retention is **~84×** faster |
| CPU smooth-triangle extraction (1t) | `43.00 ms` | — | Why raw persistence beats CPU extract |
| `ClusterPyramid::Deserialize` (per-record) | `8.89 ms` (`9.60`) | `7.01 ms` (`7.53`) | Unmodified `ClusterPyramid.cpp` |
| `WideBoundingNetwork::Deserialize` (per-record) | `11.94 ms` (`13.62`) | `10.35 ms` (`12.41`) | Unmodified `WideBoundingNetwork.cpp` |
| Container `ifstream` + copy + portable `xxHash64` | `32.14 ms` (`43.85`) | `9.71 ms` (`10.49`) | `108` allocs, `71.99 MB` alloc bytes |
| `DecodePolygonNetworkBinary` (96 files, per-face) | `1.502 ms` (`1.938`) | — | `75,750` vector alloc/free cycles |
| Archive `SmoothTriangles` (3-copy + mutex, 1t) | `16.81 ms` (`19.40`) | `16.04 ms` (`18.86`) | `109` allocs, `99.91 MB` alloc bytes |
| Archive `SmoothTriangles` (3-copy + mutex, 2t) | `17.63 ms` (`21.59`) | `16.69 ms` (`23.11`) | **`17.51 / 17.10 ms` avg mutex wait** |
| `DigestPyramidOutput` (36 pyramids, portable) | `23.99 ms` (`31.75`) | `4.52 ms` (`4.98`) | `-O2` hits `ReadLittleEndian64` trap |
| Cold `ifstream` + `xxHash` (`POSIX_FADV_DONTNEED`) | `33.92 ms` (`37.73`) | — | vs `10.34 ms` warm (`3.01×` cold penalty) |
| Combined L1 pipeline baseline (1t / 2t) | `82.64 / 48.21 ms` | `36.83 / 26.04 ms` | `95.1 / 43.5 ms` CPU (2t) |

---

## 4. Confirmed Bottlenecks & Verification of Prior Leads

Every prior investigation lead was checked directly against `d86aa06` source and measured:

| Lead / Newly Discovered Bottleneck | Verdict | Exact Source Reference | Quantified Impact |
|---|---|---|---|
| **Smooth-normal archive intermediate copies** | **CONFIRMED (High)** | `WorldAccelerationArchive.cpp:372–385, 483–489` | `Packed → Unpacked → OutTriangles`: **3× alloc + zero-init + 2× full `memcpy`** (`99.91 MB` for `33.30 MB` data) |
| **Shared mutex serialization of archive retrieval** | **CONFIRMED (High)** | `WorldAccelerationArchive.h:132`, `LobbyGeometrySequence.h:355` | Single `mutable std::ifstream` forces `DerivedArchiveMutex`; **2t is +4.0% slower than 1t** (`17.10 ms` mutex wait at `-O3`) |
| **Binary deserializer per-record copying** | **CONFIRMED (Med)** | `ClusterPyramid.cpp:2739–2763`, `WideBoundingNetwork.cpp:860–870` | Loop of `ReadPodBytes` calls; bulk `memcpy` saves **`19.2%` on WBN**, **`6.9–11.7%` on CP**; residual cost is `vector::resize` zero-init (`8.70 → 7.70 ms` with uninitialized alloc) |
| **Wide bounding-network retrieval cost** | **CONFIRMED (Med)** | `WorldAccelerationArchive.cpp:412–450` | Real L1 BVH is `34.29 MB`; zstd-3 decompress + double copy + per-record deserialize. Archive beats rebuild by **84×** (`8.4 vs 728 ms`), so never drop it; eliminate copies & zstd on warm NVMe/RAM |
| **Procedural lobby generation in warm loads** | **CONFIRMED (High)** | `AutoSpaceLifecycle.cpp:161–166`, `LobbyLifecycle.cpp:196–328` | `~290 ms` procedural mesh rebuild + `DigestPyramidBakeInput` still runs on every switch despite parity-exact Gen-2 disk-backed lobbies existing |
| **NEW: `ReadLittleEndian64` `-O2`/MSVC trap** | **CONFIRMED (Critical on MSVC/`-O2`)** | `ContentHashCalculator.cpp:38–46`, `CMakeLists.txt:165, 168, 175` | Byte-shift loop yields **`1.55 GB/s` at `-O2` vs `6.88 GB/s` with `std::memcpy` (`4.44×`)**; at `-O3 -march=native` GCC already hits `8.40 GB/s` |
| **NEW: Container section copy in `SpaceContainerCodec`** | **CONFIRMED (Med-High)** | `SpaceContainerCodec.cpp:618, 664` | `Block.PayloadBytes.assign(...)` copies `35.3 MB` out of `Buffer` before discarding both (`71.99 MB → 28 KiB` with `mmap` + `span`) |
| **NEW: `PolygonNetwork` per-face vector allocs** | **CONFIRMED (Med)** | `GeometryCodec.cpp:114–116` | 3 `std::vector` heap allocs inside face loop (`75,750` alloc/free cycles across 96 files); hoisted scratch gives **`4.11×`** |
| **NEW: Redundant `DigestPyramidOutput` re-hash** | **CONFIRMED (Med)** | `LobbyGeometrySequence.h:351`, `LobbyLifecycle.cpp:855` | Re-hashes full `35.3 MB` pyramid payload already checksummed on disk; costs `~1.7 ms` wall at `-O3` (`~12.8 ms` at `-O2`) on L1 |
| **NEW: Spin-`yield()` busy waiting** | **CONFIRMED (High CPU)** | `LobbyGeometrySequence.h:593–605` | Burns **`11.24 ms` CPU (`99.9%`)** waiting on worker on 2 vCPUs; `condition_variable` cuts to **`0.58 ms` (`19.4×` less)** |
| **NEW: Real wheel/kit duplication on disk** | **CONFIRMED (High cold I/O)** | `AutoSpaceSpaceResourceRepository.cpp:427` | 2 exact-dup pairs (`2.68 MB`) due to `DisplayTitle` filename prefix; 40 wheels (`14.85 MB`) differ only by `1-ULP` subtraction noise (`0.42%` FL vs RL), scale, or mirror |
| **NEW: Duplicate `MainWorld` decode & 3× GPU stalls** | **CONFIRMED (High switch)** | `AutoSpaceLifecycle.cpp:101–109`, `AutoSpaceLaunch.cpp:990–1018`, `WorldHardwareRtAccelerator.cpp:114–136`, `SurfelGiRasterization.cpp:779–808` | Double startup parse; 3 sequential `WaitQueueIdleSafe()` stalls; unconditional purge of content-hashed GPU caches (`BlasByContentHash`, `CwbvhBlasCache`, `PyramidForestCache`) |
| **NEW: Deep-copy `LocalSmoothTriangles` on repeat instances** | **CONFIRMED (Low-Med)** | `AutoSpaceSpaceResourceRepository.cpp:719` | Copies full triangle vector for instanced props instead of `std::shared_ptr<const ...>` |
| **NEW: `WriteAuthoredSections` 3× RAM peak** | **CONFIRMED (Memory)** | `WorldAccelerationArchive.cpp:635–755` | Copies all `Packed` → `PayloadBytes` → `FileBytes` before writing `.writing` temp file; streaming `write()` eliminates 2 full copies |

---

## 5. Industry Research & Applicability to Frontier

| Industry Technique | Applicability to Frontier's Actual Bottlenecks |
|---|---|
| **Zero-copy `mmap` / Positional `pread()`** (Unreal IoStore, DirectStorage, Godot 4, SQLite) | Directly eliminates `DerivedArchiveMutex`, `ifstream` zero-init, and `SpaceContainerCodec` section copies. Note our measured cold finding: `MADV_SEQUENTIAL` **regressed** cold `mmap` (`34.7 → 47.6 ms`), while `MADV_WILLNEED` **won** (`32.4 ms`). |
| **Bulk POD Deserialization & Uninitialized Buffers** (FlatBuffers, Cap'n Proto, C++20 `make_unique_for_overwrite`) | Directly matches `ClusterPyramid` & `WideBoundingNetwork` (already trivially copyable fixed-layout structs). Eliminates per-record loops and redundant zero-fill (`8.70 → 7.70 ms`). |
| **Compression vs Storage Tiering** (Oodle Kraken / LZ4 / zstd-1 vs raw) | Measured `zstd-1` shrinks `ClusterPyramid` **2.60–2.80×** (`36.37 → 13.97 MB` L1) and decompresses in **`19.18 ms` (2t `-O3`)**. Huge win on **cold HDD/SATA**; **2.35× loss** on warm RAM/NVMe (`19.18 vs 8.16 ms`). Best policy: **raw for local machine `AccelerationArchive` `SmoothTriangles`, `zstd-1` pack for shipped cold-disk `.GeometrySpace` / HDD targets**. |
| **Pack Files to Eliminate Seeks** (Unreal `.pak`/`.utoc`, Frostbite Cas) | Eliminating `36` separate file opens/seeks saves **`~288 ms` analytically on HDD** (8 ms/seek). Note `SharedAccelerationRepository.cpp` already uses a pack file (`SharedAcceleration.FrontierBakePack`)! |
| **Event-Driven Work Queues over Spin-Yield** (EnkiTS, Fiber Job Systems, C++20 `atomic::wait`) | Replaces `LobbyGeometrySequence.h:593–605` `yield()` loops (`11.24 → 0.58 ms` caller CPU on 2 vCPUs). |
| **Content-Addressed Deduplication & Canonical Local Space** (USD instancing, Unreal Nanite meshes) | Pure hash filenames remove `2.68 MB` immediately; canonicalizing wheel/body meshes (eliminating `1-ULP` float baking noise + scale/mirror transform) targets **`~14.85 MB` wheels + `2.90 MB` bodies** (`25%` of total disk geometry!). |
| **Background Prep + Staged Activation & Persistent GPU Caches** (UE5 Level Streaming, World Partition) | Replace `TrySwitchLobby`'s synchronous `WaitQueueIdleSafe() × 3` + cache purge with content-hash-keyed refcounted residency for `BlasByContentHash`, `CwbvhBlasCache`, and `PyramidForestCache`, freeing only unreferenced assets after GPU timeline fence retires. |

---

## 6. Reproducible Experiments & Methodology

All experiments ran on `/tmp/frontier_perf_ws` @ `d86aa06` with `g++ 12.2.0 -std=c++20 -pthread`, linking **unmodified** `ContentHashCalculator.o`, `MemoryMappedFileView.o`, `WideBoundingNetwork.o`, and `ClusterPyramid.o`, interleaved arm ordering (even/odd alternation), **25 repetitions per arm** (10 for `fadvise` cold, 15 for `wait_sync`).

Files saved in `Experimental/Research/LoadingPerfBench/`:
- `loading_perf_bench.cpp` — Experiments 1–6 (global `operator new` alloc counter, `CLOCK_PROCESS_CPUTIME_ID`, `getrusage`, `dlopen` `libzstd.so.1`/`libxxhash.so.0`, JSON emitter)
- `followup_bench.cpp` — `XXH64` exactness check, PGN diagnosis, zero-init check, `POSIX_FADV_DONTNEED` cold read, `yield()` vs `condition_variable`
- `verify_fixes.cpp` — `ReadLittleEndian64` `std::memcpy` `-O2` fix, `madvise` cold sweep, fixed `PolygonNetwork` (`uint8_t MatCapSlot`) across all 96 files
- `results_o2.json`, `results_o3.json` — raw validated JSON outputs

Reproduce:
```bash
g++ -std=c++20 -O3 -march=native -pthread -I. \
  loading_perf_bench.cpp ContentHashCalculator.o MemoryMappedFileView.o WideBoundingNetwork.o ClusterPyramid.o \
  -ldl -o loading_perf_bench_o3 && ./loading_perf_bench_o3
```

---

## 7. Before / After Results

### 7.1 Controlled Micro- & Pipeline Benchmarks (Real Lobby 1 Gen-2, 2 vCPUs, median / p95 ms)

| Experiment | Build | Baseline | Optimized | Speedup / Δ | Alloc / CPU Δ |
|---|---|---:|---:|---:|---:|
| **Exp 1:** `ClusterPyramid` deser (`35.32 MB`) | `-O2` | `8.89` (`9.60`) | `7.85` (`8.37`) | **`1.13×` (−11.7%)** | — |
| **Exp 1:** `ClusterPyramid` deser (`35.32 MB`) | `-O3` | `7.01` (`7.53`) | `6.52` (`7.20`) | **`1.07×` (−6.9%)** | — |
| **Exp 1:** `WideBoundingNetwork` deser (`34.29 MB`) | `-O2` | `11.94` (`13.62`) | `10.21` (`10.90`) | **`1.17×` (−14.5%)** | — |
| **Exp 1:** `WideBoundingNetwork` deser (`34.29 MB`) | `-O3` | `10.35` (`12.41`) | `8.36` (`10.07`) | **`1.24×` (−19.2%)** | — |
| **Exp 2:** Container I/O + checksum + slice (`36.37 MB`) | `-O2` | `32.14` (`43.85`) | `7.92` (`9.35`) | **`4.06×` (−75.4%)** | `71.99 MB → 28 KiB` |
| **Exp 2:** Container I/O + checksum + slice (`36.37 MB`) | `-O3` | `9.71` (`10.49`) | `7.23` (`8.48`) | **`1.34×` (−25.6%)** | `71.99 MB → 28 KiB` |
| **Exp 3:** `DecodePolygonNetworkBinary` (96 files) | `-O2` | `1.502` (`1.938`) | `0.366` (`0.477`) | **`4.11×` (−75.6%)** | `75,750` allocs → `3` |
| **Exp 4:** `SmoothTriangles` 1t (`33.30 MB`) | `-O3` | `16.04` (`18.86`) | `9.21` (`pread`) / `8.40` (`mmap1`) / `4.06` (`zc`) | **`1.74× / 1.91× / 3.95×`** | `109→36 / 0` allocs |
| **Exp 4:** `SmoothTriangles` 2t (`33.30 MB`) | `-O3` | `16.69` (`23.11`) | `5.00` (`pread`) / `4.50` (`mmap1`) / `2.31` (`zc`) | **`3.34× / 3.71× / 7.24×`** | `17.10 ms` wait → **`0 ms`** |
| **Exp 4:** `SmoothTriangles` 2t (`33.30 MB`) | `-O2` | `17.63` (`21.59`) | `5.79` (`pread`) / `5.15` (`mmap1`) / `2.81` (`zc`) | **`3.05× / 3.42× / 6.27×`** | `99.91 → 33.30 / 0 MB` |
| **Exp 5:** `DigestPyramidOutput` (`35.32 MB`) | `-O2` | `23.99` (`31.75`) | `4.43` (`4.84`) | **`5.42×` (−81.6%)** | — |
| **Fix:** `ReadLittleEndian64` `memcpy` | `-O2` | `22.79` (`28.82`) | `5.13` (`5.41`) | **`4.44×` (−77.5%)** | `1.55 → 6.88 GB/s` |
| **Exp 6:** End-to-end L1 pipeline 1t | `-O3` | `36.83` (`41.28`) | `16.01` (`16.48`) | **`2.30×` (−56.5%)** | — |
| **Exp 6:** End-to-end L1 pipeline 2t (w/ rehash) | `-O3` | `26.04` (`28.45`) | `9.87` (`10.73`) | **`2.64×` (−62.1%)** | `43.45 → 19.06 ms` CPU |
| **Exp 6:** End-to-end L1 pipeline 2t (no rehash) | `-O3` | `26.04` (`28.45`) | `8.16` (`9.00`) | **`3.19×` (−68.7%)** | — |
| **Exp 6:** End-to-end L1 pipeline 2t (no rehash) | `-O2` | `48.21` (`61.82`) | `8.24` (`10.71`) | **`5.85×` (−82.9%)** | `95.15 → 43.80 ms` CPU |
| **Sync:** Wait on 1-worker L1 decode (2 vCPUs) | `-O2` | `11.25` wall (`11.24` CPU) | `11.13` wall (`0.58` CPU) | **`19.4×` less CPU** | `−94.8%` spin burn |
| **Cold:** `fadvise` L1 read + `xxHash` | `-O2` | `33.92` (`ifstream`) | `32.40` (`mmap+WILLNEED`) | **`−4.5%`** | `MADV_SEQ`: `47.65 ms` (avoid!) |
| **Zero-init:** `resize` vs `make_unique_for_overwrite` | `-O2` | `8.70` (`8.95`) | `7.70` (`8.18`) | **`−11.5%`** | skips `35 MB` memset |

### 7.2 Analytical Storage Bandwidth Model (Cold, Uncached Disk, Raw vs `zstd-1`)
*(Model assumptions: HDD `100 MB/s + 8 ms/file seek`; SATA SSD `550 MB/s + 0.1 ms/file`; NVMe `3.5 GB/s + 0.02 ms/file`; actual measured `zstd-1` decompress on 2 vCPUs `-O3` = `19.18 ms` for L1.)*

| Lobby | Files | Raw → `zstd-1` | HDD Raw → `zstd-1` | SATA Raw → `zstd-1` | NVMe Raw → `zstd-1` |
|---|---:|---:|---:|---:|---:|
| `StudioLobby1Cyclorama` | 36 | `36.37 → 13.97 MB` | `652 → 428 ms` *(pack: ~160 ms)* | `69.7 → 29.0 ms` | `11.1 → 4.7 ms` |
| `StudioLobby2ForestStage` | 24 | `15.51 → 5.65 MB` | `347 → 248 ms` | `30.6 → 12.7 ms` | `4.9 → 2.1 ms` |
| `StudioLobby3RacingGarage` | 33 | `19.96 → 7.55 MB` | `464 → 340 ms` | `39.6 → 17.0 ms` | `6.4 → 2.8 ms` |
| `StudioLobby4TrainingGround` | 8 | `2.30 → 1.08 MB` | `87 → 75 ms` | `5.0 → 2.8 ms` | `0.8 → 0.5 ms` |

---

## 8. Quality-Preservation & Correctness Verification

| Check | Result |
|---|---|
| `Frontier::Serialization::ComputeXxHash64` vs `libxxhash0` `XXH64` (`0..96 B` + 2 seeds + 36 real `ClusterPyramid`s) | **`CHECK_XXH64_MISMATCHES=0`** |
| `ReadLittleEndian64` byte-loop vs `std::memcpy` (`35.32 MB`) | **Bit-exact (`match=1`, `0x804f91962d1c6361`)** |
| `ClusterPyramid` per-record vs bulk `memcpy` (36 real files, `262,661` verts, `527,061` tris, `4,230` clusters) | **Bit-exact (`0x2ed1557d6c214d50`)** |
| `WideBoundingNetwork` per-record vs bulk `memcpy` (`74,287` nodes, `516,376` prims, `34.29 MB`) | **Bit-exact (`world_tree_digest_match=true`)** |
| `SpaceContainer` `ifstream`+copy vs `mmap`+zero-copy `span` | **Bit-exact (`digest_match=true`)** |
| `DecodePolygonNetworkBinary` per-face vs hoisted scratch (96 real files, `68,055` verts, `25,250` faces) | **Bit-exact (`bad=0/0, match=1`)** |
| `SmoothTriangles` baseline 3-copy+mutex vs `pread` / `mmap-1copy` / `mmap-zerocopy` (`438,159` tris) | **Bit-exact (`digest_match=true`)** |
| End-to-end Lobby 1 pipeline baseline vs optimized | **Bit-exact (`digest_match_exact=true`)** |
| Geometry / material / lighting / shadow / render-distance reductions | **None (0)** |

*(Full Vulkan GPU rendering validation could not be executed in this headless container without the Vulkan SDK / GPU / `ExternalPackages/`.)*

---

## 9. Remaining Bottlenecks & Further Opportunities

1. **Full-app Lobby 1 residual (~`50–60 ms` post-fixes vs `~76 ms` today):** Once `exp6` cuts the `36.37 MB` decode+archive slice from `~26 ms → ~8–10 ms` (plus `~12 ms` saved from lock-free `SmoothTriangles` on 2t), the remaining wall time in `LoadLobbyFromDisk` becomes **`toml++` manifest parsing + `NormalizeManifestKeysRecursive`**, **material/photometry sequential decoding**, **`RebuildShowcaseSceneAcceleration` (`~6.4 ms`)**, and **vehicle physics/rig init**.
2. **Procedural `InitializeSceneLayout` (`~290 ms` CPU):** Switching `AutoSpaceLaunch::TrySwitchLobby` and `AutoSpaceLifecycle::Initialize` to `LoadLobbyFromDisk()` (already parity-exact `1.000×` since Q3!) instantly removes the `~290 ms` procedural rebuild on warm loads.
3. **GPU level-switch stalls & cache churn:** Refcounting content-hashed `BlasByContentHash`, `CwbvhBlasCache`, and `AssetClusterTreeCache` + removing duplicate `WaitQueueIdleSafe()` calls removes the dominant *visible* hitch on switching lobbies on GPU hardware.
4. **Canonical wheel/car-body asset deduplication (`~17.7 MB` raw opportunity):** Fixing `BakeLobbyToDisk`'s filename prefix (`2.68 MB` immediate) and normalizing wheels/bodies into canonical local space (`1-ULP` noise + mirror/scale transform) shrinks `71.14 MB` on-disk geometry by up to **`~28%`**, shrinking download, cold I/O, RAM, and GPU BLAS memory alike.
5. **Pack-file container for shipped cold-disk lobbies (`~288 ms` HDD win):** Packing per-lobby `.GeometrySpace` payloads into one aligned `.pak`-style blob with `zstd-1` (optionally raw for NVMe local archive) eliminates per-asset filesystem opens and rotational seeks.
6. **Multi-world transition integration:** Wiring `WorldBundleTransition` into `RuntimeWorldHost` / `AutoSpaceLaunch` enables overlapping background loads (client peak 2) while preserving server occupancy/lease retention (see companion report `Docs/ModularWorldsPortalEnvironmentsReport.md`).

---

## 10. Prioritized Implementation Plan

| Priority | Change | Target File(s) | Est. Effort | Expected Verified Gain |
|---|---|---|---|---|
| **P0** | Lock-free `pread()` / `MemoryMappedFileView` in `WorldAccelerationArchive` (remove `Packed`/`Unpacked` copies & `DerivedArchiveMutex`) | `WorldAccelerationArchive.{h,cpp}`, `LobbyGeometrySequence.h` | Small (0.5 d) | **`−12 ms` (`3.3–7.2×`)**, `−66.6 MB` alloc churn, `0 ms` lock wait |
| **P0** | `std::memcpy` in `ReadLittleEndian64/32` (little-endian fast path) | `ContentHashCalculator.cpp:38–55` | Trivial (15 min) | **`4.44×` (`−17.7 ms`)** on MSVC `/O2` & GCC `-O2` |
| **P0** | Zero-copy `span` + `MemoryMappedFileView` (w/ `MADV_WILLNEED` cold hint, **not** `MADV_SEQUENTIAL`) in `SpaceContainerCodec` | `SpaceContainerCodec.{h,cpp}` | Small-Med (1 d) | **`−2.5 ms` (`-O3`) / `−24.2 ms` (`-O2`)**, `−71.9 MB` alloc churn |
| **P1** | Bulk `std::memcpy` (+ uninitialized alloc option) in `ClusterPyramid` & `WideBoundingNetwork` deserialize/serialize | `ClusterPyramid.cpp:2739–2763`, `WideBoundingNetwork.cpp:860–870` | Small (2 h) | **`−2.5 ms` (`−19%` WBN, `−7–12%` CP)** |
| **P1** | Hoist 3 scratch `std::vector`s outside face loop in `DecodePolygonNetworkBinary` | `GeometryCodec.cpp:114–116` | Trivial (15 min) | **`4.11×` (`−1.14 ms`)**, `75,750 → 3` allocs |
| **P1** | Replace `yield()` spin-wait with `std::condition_variable` / `atomic::wait` | `LobbyGeometrySequence.h:593–605` | Small (2 h) | **`19.4×` less caller CPU (`−94.8%`)** |
| **P1** | Share `LocalSmoothTriangles` via `std::shared_ptr<const ...>` on repeated instances & cache `PyramidOutputDigest` alongside asset | `AutoSpaceSpaceResourceRepository.cpp:719`, `LobbyGeometrySequence.h:351`, `LobbyLifecycle.cpp:855` | Small (0.5 d) | Eliminates `~1.7–12.8 ms` re-hash + dup vector copies |
| **P1** | Switch `AutoSpaceLaunch::TrySwitchLobby` to `LoadLobbyFromDisk()`; remove duplicate `MainWorld` decode in `AutoSpaceLifecycle::Initialize` | `AutoSpaceLaunch.cpp:990–1018`, `AutoSpaceLifecycle.cpp:101–109` | Small (0.5 d) | Removes **`~290 ms`** procedural warm-switch cost |
| **P2** | Refcount content-hashed GPU caches (`BlasByContentHash`, `CwbvhBlasCache`, `AssetClusterTreeCache`, `PyramidForestCache`); remove redundant `WaitQueueIdleSafe()` #2/#3 | `AutoSpaceLaunch.cpp`, `VulkanWorldRenderSequence.cpp`, `WorldHardwareRtAccelerator.cpp`, `SurfelGiRasterization.cpp` | Med (2–3 d) | Eliminates full GPU rebuild hitch on lobby switch (verify w/ GPU) |
| **P2** | Enqueue `.PhotometrySpace` files inside `LobbyGeometrySequence` worker pool + stream `WriteAuthoredSections()` | `AutoSpaceSpaceResourceRepository.cpp:620–682`, `WorldAccelerationArchive.cpp:635–755` | Small (0.5 d) | Overlaps I/O + cuts archive rewrite RAM from `3× → 1×` |
| **P3** | Content-hash filenames (drop `DisplayTitle` prefix) + canonical wheel/body mesh dedup + `zstd-1` pack file for shipped HDD builds | `AutoSpaceSpaceResourceRepository.cpp:427`, asset baker | Med-Large (3–5 d) | **`−2.68 MB` immediate, up to `−20.4 MB` (`−28%`) total**; **`~4×` cold HDD** |
| **P3** | Wire `WorldBundleTransition` into `RuntimeWorldHost` for overlapped transitions & server multi-world retention | `WorldBundleTransition.{h,cpp}`, `RuntimeWorldHost.{h,cpp}` | Large (1–2 wk) | Hides destination load latency behind portal transition |

*Re-verification checklist when implementing on a GPU build host:* re-run `loadharness` golden fingerprints (L1 `0xbf38461dc54fb6c2`, L2 `0xca77cdb830248047`, L3 `0x740f29bd6cf8307a`, L4 `0x897d6b4b55eef7b6`), `FRONTIER_ACCELERATION_ARCHIVE=verify`, cancel path (`ok=0 cancelled=1`), `--no-gpu --frames=2`, and GPU frame-time captures across switches `L1↔L2↔L3↔L4` (plus cold-disk run and MSVC `/O2` build verification).
