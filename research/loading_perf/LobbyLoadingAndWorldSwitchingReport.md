# Frontier — Lobby Loading & World-Switching Performance Investigation Report

**Date:** 2026-12-22  
**Target Repository / Branch / Commit:** `SultanAladin/Frontier`, branch `arena/f00e340e-frontier`, commit `d86aa067b81a873ce3d4af1c4749e32dd02733c5`  
**Isolated Workspaces:** Read-only baseline clone `/tmp/frontier-perf-ws` (clean); isolated experiment copy `/tmp/frontier-perf-exp` (never pushed/merged). Task 1 reference clone `/tmp/frontier-ref` and session checkout `/home/user/Frontier` production code were left completely untouched.  
**Team Scope Coverage:** Agent A (Lobby Loading: disk-backed & procedural), Agent B (World Switching, Portal Transitions, Unloading & Residency), Agent C (Systems Research, I/O & Memory Profiling, Constrained-Hardware Analysis).  
**Persisted Artifacts:** `/home/user/Frontier/research/loading_perf/` (`bench_disk_lobby.cpp`, `profile_stages.cpp`, `bench_accel_and_switch.cpp`, `link_stubs_unused.cpp`, `patches/*.patch`, `raw/*.txt`).

---

## Executive Summary

Profiling the **real, unmodified `AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk()` pipeline** against all four shipped `.WorldSpace` lobbies and **69 MiB** of real `.GeometrySpace` assets (`StudioLobby1Cyclorama` through `StudioLobby4TrainingGround`) exposed a dramatic gap between authored asset size and actual CPU, memory, syscall, and disk work:

- **In baseline (`d86aa067`)**, loading `StudioLobby1Cyclorama` (36 unique `.GeometrySpace` files = **34.69 MiB**, 38 placements, 446,607 smooth triangles, 527,061 pyramid triangles, 53 materials, 5 lights) from warm OS page cache takes **80.61 ms median (p95 94.94 ms)** on 2 vCPUs and **130.24 ms median (p95 153.81 ms)** pinned to 1 vCPU, performs **58,245 heap allocations**, allocates **240.49 MiB** (6.9× the `.GeometrySpace` size), reads **66.62 MiB** via `read()` syscalls, and hits **17,425 minor page faults** (`sys = 48.58 ms`!). On cold disk load with `.WorldAcceleration` present, it suffers **1.91× read amplification** (`70,041,600 B` vs `36,737,024 B`).
- **Four surgical, 100% quality-preserving optimizations** (`combined_exp1_to_exp4a.patch`, verified `git apply --check` clean against unmodified `d86aa067`) cut:
  - **`Lobby1` warm 2-CPU median:** `80.61 ms` → **`50.42 ms`** (**1.60× faster, −37.5%**; p95 `94.94` → **`56.93 ms`, −40.0%**)
  - **`Lobby1` warm 1-CPU median:** `130.24 ms` → **`74.82 ms`** (**1.74× faster, −42.6%**; p95 `153.81` → **`85.99 ms`, −44.1%**)
  - **`Lobby1` cold no-archive:** `332.35 ms` (write `124.20 ms`) → **`126.23 ms`** (write `23.56 ms`) (**2.63× faster, −62.0%**)
  - **`Lobby1` cold with-archive:** `159.03 ms` → **`93.13 ms`** (**1.71× faster, −41.4%**)
  - **`Lobby2` / `Lobby3` / `Lobby4` warm 2-CPU medians:** `36.59 → 19.83 ms` (**1.85×**), `51.22 → 32.59 ms` (**1.57×**), `8.82 → 5.99 ms` (**1.47×**)
  - **`Lobby3` warm 1-CPU median:** `96.67 → 45.61 ms` (**2.12× faster, −52.8%**)
  - **Heap allocations (`Lobby1`):** `58,245` → **`29,832`** (**1.95× fewer, −48.8%**)
  - **Total bytes allocated (`Lobby1` warm):** `240.49 MiB` → **`107.05 MiB`** (**2.25× less, −55.5%**)
  - **Peak live RAM (`Lobby1` no-archive):** `236.75 MiB` → **`141.48 MiB`** (**−95.27 MiB, −40.2%**)
  - **`WorldAccelerationArchive` 4-thread smooth-triangle retrieval:** `56.78 ms` (`164.24 ms` mutex wait) → **`2.54 ms`** (`0.00 ms` mutex wait, **22.4× faster**)
  - **`WorldAccelerationArchive::WriteAuthoredSections()` temp allocs:** `95.30 MiB` (`99.17 ms`, `3.00×` copy factor) → **`0.03 MiB`** (`18.93 ms`, **5.24× faster**)
  - **`DigestPyramidOutput()` (`ReadLittleEndian64` fix):** `22.45 ms` → **`3.02 ms`** (**7.43× faster** — and bypassed entirely on disk loads by reusing the pre-verified `.ClusterHierarchy` XXH64 checksum!)
- **Every single lobby produced a 100.000% bit-exact field-level content fingerprint** across baseline and all experimental variants (zero geometry, normal, material, lighting, placement, resolution, or visibility changes).
- **Critical architectural discoveries beyond disk-lobby loading:**
  1. **Deferred 587 ms CPU stall:** `AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk()` does **not** build `SceneTree.WideEntries` (`bvhNodes=0`); it leaves **564–592 ms** (Lobby 1) of **single-threaded** SAH BVH4 construction to `TieredWorldRenderSequence.cpp:535-539` on first activation!
  2. **Storage-tier crossover (measured, not assumed):** Skipping the raw smooth-triangle archive (`exp4b`) eliminates **33.30 MB** of cold disk read (**~277 ms faster on 120 MB/s HDD**, ~67 ms faster on 500 MB/s SATA SSD), whereas keeping our fixed `pread`+XXH64 archive (`exp4a`) wins by **18–26 ms** on warm page cache and NVMe (`crossover ≈ 1.3–1.8 GB/s`). Similarly, on real BVH4s (`27.67 MiB`), **Zstd-3 wins HDD** (`129.1 ms` vs `158.4 ms` fast-4 vs `252.6 ms` raw), while **uncompressed wins NVMe** (`10.6 ms` vs `38.6 ms`, **3.63×**) and warm loads (`2.3 ms` vs `35.7 ms`, **15.4×**)!
  3. **Honest negative finding:** In `SharedAccelerationRepository.cpp`, swapping `std::ifstream` for raw `::pread()` *without* zero-copy `mmap` parsing (`exp5_bakepack_fast.patch`) was **0.2–0.9 ms slower** on an 8.37 MiB `.FrontierBakePack` (`4.55–5.47 ms` vs `4.32–4.41 ms`). The real **4.74× win** (`3.63 ms` vs `17.22 ms`) came only when eliminating the payload copy via `mmap + MADV_SEQUENTIAL`.
  4. **Three real engine correctness/hygiene bugs uncovered:**
     - `CachedLocalSmoothTriangle` (`sizeof=76`) has **2 uninitialized trailing padding bytes** (`offset 74..75`), causing `byteDiff=3893, fieldDiff=0` when raw structs are written to disk (`raw/padding_check.txt`).
     - `WorldAccelerationArchive::WriteAuthoredSections()` **never garbage-collects superseded keys** — running a second key scheme doubled Lobby 1's archive from `31.76 MB` (36 sections) to **`63.52 MB` (72 sections)** and peaked process RSS at **334.24 MiB**.
     - `ComputeClusterPyramidCwbvhHash()` (`SharedAccelerationRepository.cpp:85-96`) sparsely samples only `max(1, PosCount / 512)` vertices — fast, but carries theoretical collision/staleness risk on localized geometry edits.

---

## 1. Branch, Commit, Build Environment & Limitations

| Property | Value |
|---|---|
| Upstream repository | `https://github.com/SultanAladin/Frontier` |
| Branch / HEAD SHA | `arena/f00e340e-frontier` @ `d86aa067b81a873ce3d4af1c4749e32dd02733c5` |
| Submodules / LFS | No `.gitmodules`; real `.WorldSpace` (80 KB) and `.GeometrySpace` (69 MB, max 3.7 MB) assets are in-tree |
| Staged dependencies | `tomlpp` (`1e8829b7...`, `sha256:8f613157...`), `zstd` v1.5.7 (`sha256:37d72845...`, 26 `.c` files with `-DZSTD_DISABLE_ASM=1`), `imgui` — all SHA-256 verified against `Automation/Dependencies.json` |
| `level_loading_improvements.patch` | Confirmed **superseded** on `d86aa067`: neither `git apply --check` nor `--reverse` succeeds (`LobbyGeometrySequence.h` and parallel triangle flattening in `ShowcaseGalleryScene.cpp:2030-2160` are already integrated) |
| Compiler / Build flags | `g++ 12.2.0` (`-std=c++20 -O2 -DNDEBUG -DFRONTIER_PROFILE_EDITOR=0 -DFRONTIER_PROFILE_DEVELOPMENT=1 -DFRONTIER_PROFILE_SHIPPING=0`), `gcc 12.2.0` for `zstd` |
| Host hardware | 2 vCPU (1 physical core Xeon @ 2.60 GHz), **3.8 GiB RAM**, virtual disk `vda` (`ROTA=1`) |
| Available profiling | `/proc/self/io` (`rchar`, `syscr`, `read_bytes`), `getrusage()` (`utime`, `stime`, `minflt`, `majflt`, `ru_maxrss`), global `operator new`/`delete` hook (`AllocTracker`), `taskset -c 0` (1-CPU pinning), `posix_fadvise(POSIX_FADV_DONTNEED)` + `mincore()` |
| Missing host tooling | `cmake`, `clang++`, `ninja`, `git-lfs`, `strace`, `perf`, `valgrind`, `pkg-config`, **Vulkan/volk/GLFW/SDL2 headers** |

### Explicit Scope & Measurement Limitations

1. **No live Vulkan GPU rendering:** Because `volk.h`, Vulkan drivers, and GLFW/SDL2 are absent, GPU BLAS/TLAS construction, texture/buffer uploads, shader compilation, descriptor writes, and actual present-to-glass frame times **cannot be executed or claimed as tested**. All Vulkan findings (`VulkanWorldRenderSequence.cpp:1622-1705`) are source-code architectural diagnoses only.
2. **No full networked / Jolt-physics application launch:** `bench_disk_lobby` links **zero stubs** on the entire `LoadLobbyFromDisk()` runtime path; `link_stubs_unused.cpp` provides `std::abort()` definitions strictly for uncalled UI/editor/physics/baking symbols dragged in by headers (`OutlinerPanel`, `ThumbnailSheetRepository`, `PhysicsExtension`, `VehicleTyreFluidCoupling`, `LobbyLifecycle`, `DefaultContentGenerator`). None ever executed.
3. **Page-cache eviction on virtualized Linux:** Unprivileged `drop_caches` is unavailable; cold runs used `posix_fadvise(DONTNEED)` + `mincore()` residency verification. On `base_noarc` / `exp4a_noarc` for Lobby 1, `mincore()` reported `evictedResPages=17548/17548` (`readB=0`, dirty/virtio cache retention on the first file), while `base_arc`, `exp4a_arc`, and `exp4b_skiparc` showed exact physical block reads (`70,041,600 B` and `36,737,024 B`). Cold timings are therefore reported alongside `/proc/self/io` `readB`, `majflt`, and **explicitly labelled analytical HDD/SSD/NVMe models**.
4. **Full procedural `LobbyLifecycle::InitializeSceneLayout()`:** Compiled cleanly to `.o` (`LobbyLifecycle.o`, `Lobby1..8.o`, `WorkspaceProceduralSurface.o`, `WorkspaceLobbyWorldBuilder.o`) but not linked into an end-to-end executable due to Jolt/physics/UI transitive symbols; its core shared subsystems (`ClusterPyramid` ser/deser, `DigestPyramidOutput`, `WideBoundingNetwork`, `WorldAccelerationArchive`, `O(N)` lookup scaling) were benchmarked directly.

---

## 2. Existing Loading, Switching & Unloading Architecture

### 2.1 Path A1 — Disk-Backed Lobby Loading (`AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk()`)

- Reads `.WorldSpace` manifest via `WorldSpaceDecoder::DecodeFromFile()` (`AutoSpaceSpaceResourceRepository.cpp:526-539`).
- Constructs `LobbyGeometrySequence` (`LobbyGeometrySequence.h:220-395`) which spawns `clamp(hardware_concurrency() - 1, 1, 4)` worker `std::jthread`s (on this 2-vCPU host: **1 worker + caller = 2 threads**).
- Workers execute `MaterialDecoder::DecodeFromFile()` and `GeometryDecoder::DecodeFromFile()` (`SpaceContainerDecoder::DecodeFromFile()` → `DecodePolygonNetworkBinary()` + `ClusterPyramid::DeserializeFromBinaryBytes()`).
- In `FinalizeGeometryExtract()`, each task computes `WorldAccelerationArchive::DigestPyramidOutput()`, acquires **`DerivedArchiveMutex`**, and calls `WorldAccelerationArchive::TryRetrieveSmoothTriangles()` (or falls back to `BuildLocalSmoothTrianglesFromPyramid()` and registers the raw array for `FlushDerivedSections()`).
- Back on the caller thread (`AutoSpaceSpaceResourceRepository.cpp:748-756`), **repeated placements deep-copy `LocalSmoothTriangles`**.
- Calls `RebuildShowcaseSceneAcceleration()` (`ShowcaseGalleryScene.cpp:2030-2288`), which flattens smooth triangles into `SceneTree.Primitives`/`PrimitiveNormals` in parallel — **leaving `SceneTree.WideEntries` empty (`bvhNodes = 0`)**.

### 2.2 Path A2 — Procedural Lobby Loading (`AutoSpaceLifecycle::SelectStudioLobby()` → `LobbyLifecycle::InitializeSceneLayout()`)

- `LobbyLifecycle.cpp:196-305, 417-470` calls **`ClearLobbyObjects()`** on every switch, destroying **all** `GeometryAssets` and `ClusterPyramid`s (zero in-memory lobby retention).
- Re-runs procedural geometry builders, hashes inputs via `DigestPyramidBakeInput()`, opens `.WorldAcceleration`, pulls Zstd-3-compressed `ClusterPyramid` and `WideBoundingNetwork` sections, and runs `ComputeWorldSceneRevision()` (`LobbyLifecycle.cpp:778-866`) which re-hashes every instance's full `ClusterPyramid` via `DigestPyramidOutput()`.
- `AppendSurfaceEntity()` performs an `O(N)` linear scan over `GeometryAssets`.

### 2.3 Path B — World Switching, Portal Transitions & Unloading

- **CPU portal math (`PortalProjection.cpp`):** Rigid-body coordinate transform + aperture SDF overlap check — stateless and tiny (`0.05 us` measured).
- **Deferred first-frame BVH4 stall (`TieredWorldRenderSequence.cpp:535-539`):** Because `LoadLobbyFromDisk()` defers `WideEntries` build, the first render/activation frame moves `Primitives`/`PrimitiveNormals` and runs **single-threaded SAH `BuildFromTrianglePrimitivesWithNormals()`** (564–592 ms on Lobby 1!).
- **Persistent acceleration cache (`SharedAccelerationRepository.cpp:281-340, 456-494`):** Uses `.cwbvh8`/`.fslh` loose files or sequential `SharedAcceleration.FrontierBakePack` (chosen via `HostHardwareProfile::PreferSequentialBakePack`). `EnsurePackIndexLoadedLocked()` seeks/reads 32-byte headers individually; `TryLoadPayloadFromDisk()` reopens `std::ifstream` on every lookup; disk hits execute **serially** inside `ResolveOrBakeCwbvhBlasBatch()`.
- **GPU cache purge on world switch (`VulkanWorldRenderSequence.cpp:1622-1705`):** Source inspection confirms level switches purge **all** `CwbvhBlasCache`, `AssetClusterTreeCache`, and TLAS caches rather than retaining shared assets or keeping server-resident worlds warm. Any future unloading optimization **must preserve server-required world residency/retention semantics**.

---

## 3. Baseline Measurements (Unmodified `d86aa067`)

### 3.1 Disk-Backed `LoadLobbyFromDisk()` — All 4 Real Lobbies

Source: `raw/final_disk_ablation.txt` (pristine separate `AccelerationArchive/`, warm `n=15` after 2 warmup loads, **end-to-end CPU/I/O load**, excluding deferred BVH4 & Vulkan GPU prep).

| Lobby (assets / placements / smooth tris / `.GeometrySpace`) | Cold No-Arc (wall / write) | Cold With-Arc (wall / `readB`) | Warm 2-CPU med / p95 | Warm 1-CPU med / p95 | `user` / `sys` (2-CPU) | `rchar` / `syscr` (warm) | `minflt` (2-CPU) | Allocs | `allocMB` (warm / no-arc) | `peakMB` (warm / no-arc) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Lobby 1 Cyclorama** (36 / 38 / 446,607 / 34.69 MiB) | 332.35 ms (124.20 ms) | 159.03 ms (70.04 MB) | **80.61** / 94.94 ms | **130.24** / 153.81 ms | 90.70 / **48.58 ms** | 66.62 MiB / 138 | **17,425** | **58,245** | **240.49** / 309.70 MiB | 104.05 / **236.75 MiB** |
| **Lobby 2 ForestStage** (24 / 32 / 252,009 / 14.79 MiB) | 118.75 ms (39.55 ms) | 79.28 ms (31.65 MB) | **36.59** / 39.74 ms | **56.82** / 69.20 ms | 57.28 / 8.75 ms | 30.02 MiB / 114 | 0 | 44,702 | 116.85 / 147.29 MiB | 54.18 / 114.71 MiB |
| **Lobby 3 RacingGarage** (33 / 34 / 280,063 / 19.04 MiB) | 146.41 ms (51.09 ms) | 117.15 ms (40.49 MB) | **51.22** / 57.04 ms | **96.67** / 106.99 ms | 56.40 / **25.39 ms** | 38.45 MiB / 131 | **10,920** | 54,825 | 143.03 / 181.85 MiB | 63.10 / 140.39 MiB |
| **Lobby 4 TrainingGround** (8 / 12 / 52,786 / 2.20 MiB) | 30.03 ms (5.81 ms) | 21.23 ms (4.88 MB) | **8.82** / 10.37 ms | **14.22** / 16.69 ms | 12.23 / 0.62 ms | 4.55 MiB / 76 | 0 | 28,144 | 21.63 / 26.08 MiB | 10.69 / 19.57 MiB |

*Note on run-to-run host variance:* An earlier cold-no-archive capture on Lobby 1 recorded `213.79 ms` (write `76.36 ms`) vs `332.35 ms` (write `124.20 ms`) in the final pristine run; `sys` time fluctuated due to shared-sandbox kernel scheduling, whereas allocation counts (`58,245`), `allocMB` (`240.49`), `rchar` (`66.62 MiB`), `syscr` (`138`), and `readB` (`70,041,600 B`) were 100% deterministic. Warm `Lobby 1` 2-CPU median ranged `75.49–80.61 ms` across runs.  
*Disk archive sizes written (all 4 lobbies):* `33,301,540 B` + `15,786,820 B` + `20,176,828 B` + `2,329,128 B` = **`71,594,316 B` (68.28 MiB)**.

### 3.2 Per-Stage Single-Threaded Breakdown (Microbenchmark, `raw/profile_stages_baseline.txt`)

| Stage | Lobby 1 (36 files) | Lobby 2 (24 files) | Lobby 3 (33 files) | Lobby 4 (8 files) |
|---|---:|---:|---:|---:|
| `.GeometrySpace` breakdown (`polyMB` / `pyrMB`) | 0.97 / **33.68 MiB** | 0.61 / **14.15 MiB** | 0.90 / **18.10 MiB** | 0.22 / **1.97 MiB** |
| `WorldSpaceDecoder` | 0.52 ms | 0.34 ms | 0.34 ms | 0.48 ms |
| `MaterialDecoder` (53–54 mats) | 2.91 ms | 2.99 ms | 2.92 ms | 2.99 ms |
| `PhotometrySpaceDecoder` | 0.42 ms | 0.46 ms | 0.33 ms | 0.08 ms |
| **`SpaceContainerDecoder::DecodeFromFile()`** | **59.85 ms** | **14.48 ms** | **19.29 ms** | **4.59 ms** |
| `GeometryDecoder::ExtractDocument()` | 11.61 ms | 3.96 ms | 5.57 ms | 0.95 ms |
| — of which `ClusterPyramid::Deserialize()` | 6.95 ms | 2.06 ms | 2.68 ms | 0.29 ms |
| — `ClusterPyramid::Serialize()` | **17.04 ms** | 3.62 ms | 4.71 ms | 0.42 ms |
| **`DigestPyramidOutput()`** | **22.45 ms** | **7.81 ms** | **10.45 ms** | 1.00 ms |
| `TryRetrieveSmoothTriangles()` (36/36; L2: 23/24) | 14.11 ms | 6.16 ms | 7.54 ms | 0.88 ms |
| `BuildLocalSmoothTrianglesFromPyramid()` (RAM extract) | 39.22 ms | 13.79 ms | 17.64 ms | 1.70 ms |
| **`WideBoundingNetwork::Build()` (DEFERRED!)** | **587.35 ms** (62,323 nodes, 27.67 MiB) | **245.52 ms** (29,053, 13.05 MiB) | **350.41 ms** (33,908, 16.29 MiB) | **28.90 ms** (3,664, 1.85 MiB) |
| `WideBoundingNetwork::Serialize` / `Deserialize` | 16.81 / **17.70 ms** | 3.58 / 7.61 ms | 6.23 / 9.18 ms | 0.40 / 0.53 ms |

### 3.3 Archive Contention, Compression Trade-offs, Storage I/O & Portal Microbenchmarks

**A. `WorldAccelerationArchive` Multi-Threaded Contention & Write Amplification (Lobby 1, 36 sections, 31.76 MiB):**
- `1 thread`: `56.16 ms`, mutex wait `0.01 ms`, `110` allocs, **`95.27 MiB` allocated** (`3.00×` payload!)
- `2 threads`: `57.73 ms`, mutex wait **`56.88 ms`** (zero scaling!), `112` allocs, `95.27 MiB`
- `4 threads`: `56.78 ms`, mutex wait **`164.24 ms`** (3 of 4 threads completely stalled!), `115` allocs, `95.27 MiB`
- `WriteAuthoredSections()`: **`99.17 ms`**, `57` allocs, **`95.30 MiB` allocated**, **`95.28 MiB` peak (`ramCopyFactor = 3.00×`)**

**B. `WideBoundingNetwork` (BVH4) Compression Trade-offs + Simulated Storage Latency (Lobby 1, 27.67 MiB raw, build `568.66 ms`):**  
*(Storage columns are **explicitly analytical simulations**: HDD = `8.5 ms` seek + `120 MB/s`; SATA SSD = `0.1 ms` + `500 MB/s`; NVMe = `0.02 ms` + `3,500 MB/s`.)*

| Codec | Packed MiB | Ratio | Compress ms | Decompress ms (warm) | Sim HDD (ms) | Sim SSD (ms) | Sim NVMe (ms) | `fpOk` |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **`ZSTD_L3` (current default)** | **9.71** | **2.85×** | 130.34 | 35.67 | **129.05** *(best)* | 56.14 | 38.60 | 1 |
| `ZSTD_L1` | 10.91 | 2.54× | 83.56 | 35.13 | 138.99 | 58.12 | 38.42 | 1 |
| `ZSTD_FAST4` (LZ4-eq.) | 13.94 | 1.98× | 67.36 | 28.05 | 158.35 | 57.38 | 32.24 | 1 |
| `ZSTD_FAST8` | 16.75 | 1.65× | 60.95 | 22.04 | 176.86 | 57.26 | 27.08 | 1 |
| **`RAW_UNCOMP`** | 27.67 | 1.00× | **0.00** | **2.31** *(15.4× faster)* | 252.56 *(1.96× slower)* | 60.43 | **10.62** *(3.63× faster)* | 1 |

*(All 4 lobbies confirmed the exact same ranking: `ZSTD_L3` wins HDD across L1–L4 [`129.1`, `63.5`, `71.6`, `15.2 ms`]; `RAW_UNCOMP` wins NVMe [`10.6`, `5.0`, `6.3`, `0.7 ms`] and warm RAM [`2.3`, `1.1`, `1.4`, `0.1 ms`]; `fpOk=1` on every case.)*

**C. `SharedAccelerationRepository` Pack vs Loose I/O Microbenchmark (36 payloads, 31.76 MiB):**
- `LOOSE_36_FILES_COLD`: `6.84 ms` host, **sim HDD `583.50 ms`** (36 seeks), sim SSD `70.20 ms`
- `PACK_REOPEN_BASELINE_COLD` (per-header `seekg` + reopen per lookup): **`17.22 ms` host (2.52× slower than loose!)**, sim HDD `583.50 ms`, sim SSD `66.80 ms`
- `PACK_MMAP_SINGLE_FD_COLD` (`mmap` + `MADV_SEQUENTIAL` + zero payload copy): **`3.63 ms` host (4.74× faster than baseline pack!)**, **sim HDD `286.00 ms` (2.04× faster!)**, sim SSD `66.70 ms`

**D. Portal Transform & `O(N)` Asset Lookup Scaling (Microbenchmarks):**
- `PortalProjection` (`TransformPointEntryToExit` + `EvaluateVehiclePortalOverlap`): **`0.05 us`** (negligible — portal switching cost is dominated by world loading, BVH4 build, and GPU cache invalidation).
- `GeometryAssets` linear scan vs hash map: `N=36`: `0.00 / 0.00 ms` (negligible for lobbies); `N=256`: `0.07 / 0.01 ms` (7×); `N=1024`: **`1.30 / 0.03 ms` (43×)**.

---

## 4. Re-Verification of the 5 Investigation Leads & Newly Discovered Bottlenecks

| Lead | Verdict | Verified Source Evidence & Measured Impact |
|---|---|---|
| **#1 Smooth-normal intermediate buffers/copies** | **CONFIRMED (HIGH)** | `WorldAccelerationArchive.cpp:475-503, 357-374`: allocates `Packed` + `Unpacked` + `OutTriangles` (`95.27 MiB` for `31.76 MiB` raw data = **3.00×**) and performs 2 extra `memcpy`s. `WriteAuthoredSections()` (`657-725`) copies up to 4× in RAM (`95.28 MiB` peak). |
| **#2 Shared mutex serialization & `O(N)` dir scan** | **CONFIRMED (HIGH)** | `LobbyGeometrySequence.h:350-355`, `WorldAccelerationArchive.cpp:344-374`: `DerivedArchiveMutex` causes `56.88 ms` wait on 2 threads and `164.24 ms` wait on 4 threads. `FindDiskEntry()` is `O(N)` linear scan. |
| **#3 Binary deserializer per-record copying** | **CONFIRMED (HIGH for allocs, MODERATE for ms)** | `GeometryCodec.cpp:110-137` allocates **3 vectors per face** (**28,413 wasted heap allocs** on Lobby 1!). `ClusterPyramid.cpp:2674-2759` and `WideBoundingNetwork.cpp:835-872` loop element-by-element via `AppendPodBytes`/`ReadPodBytes` (`pyrSer` Lobby 2/3 improved 2.17–2.19× once converted to bulk `memcpy`). |
| **#4 Wide bounding-network retrieval & rebuild** | **CONFIRMED (CRITICAL for first playable frame)** | `LoadLobbyFromDisk()` defers BVH4 construction (`bvhNodes=0`); `TieredWorldRenderSequence.cpp:535-539` builds it **single-threaded** (`587.35 ms` on Lobby 1 — **7.8× longer than `LoadLobbyFromDisk()` itself!**). Zstd-3 adds `35.67 ms` warm decompression vs `2.31 ms` raw. |
| **#5 Procedural lobby warm-switch cost** | **CONFIRMED (SOURCE + SUBSYSTEM)** | `LobbyLifecycle.cpp:196-305, 417-470` destroys all `GeometryAssets`/`ClusterPyramid`s on every switch (`ClearLobbyObjects()`), re-runs builders, re-opens archives, and re-hashes full pyramids in `ComputeWorldSceneRevision()` (`778-866`). `O(N)` `AppendSurfaceEntity` scan is negligible at `N=36` (`<0.01 ms`) but quadratic at `N≥1024` (`1.30 ms`). |

**Five Additional High-Value Findings Not in the Original Leads:**
1. **`SpaceContainerCodec.cpp:620-628` double-buffering (HIGH):** Reads the full 34.69 MiB `.GeometrySpace` file into a heap `Buffer`, then copies 33.68 MiB `.ClusterHierarchy` into a second `PayloadBytes` buffer — even though `Engine/Serialization/Container/MemoryMappedFileView.{h,cpp}` **already exists in-tree**!
2. **`ContentHashCalculator.cpp:36-44` byte-by-byte LE reads (HIGH):** `ReadLittleEndian64`/`32` uses an 8-iteration bit-shift loop inside `ComputeXxHash64()`, bottlenecking **both** `containerMs` (`59.85 → 25.50 ms`) and `DigestPyramidOutput()` (`22.45 → 3.02 ms`, **7.43×**).
3. **Redundant `DigestPyramidOutput()` on disk loads (HIGH):** `SpaceContainerDecoder` already computes and verifies `Section.Checksum64` (XXH64 over all 33.68 MiB of `.ClusterHierarchy`), yet `LobbyGeometrySequence` re-hashed the decoded structs a second time (`18.89 ms` wasted in `exp3`).
4. **Cross-thread glibc `malloc` `mmap` churn (MEDIUM-HIGH):** On 2 threads, chunks > 128 KiB repeatedly `mmap`/`munmap` and trigger **17,425–18,011 minor page faults** (`sysMed = 24–48 ms` even after `exp4a`!). On 1 thread (`Lobby3` `exp4a_1cpu`), glibc's dynamic `mmap_threshold` stabilized, cutting `sysMed` from `26.45 ms` to `3.93 ms`!
5. **Duplicated `LocalSmoothTriangles` copies (`AutoSpaceSpaceResourceRepository.cpp:748-756`):** Deep-copies `LocalSmoothTriangles` for repeated placements (`Lobby2`: 44,300 extra tris; `Lobby4`: 22,144 extra tris = 42% wasted!).

---

## 5. Industry Research Mapped to Frontier

| Industry Source / Technique | Key Takeaway | Direct Mapping to Frontier |
|---|---|---|
| **UE5 Zen Loader & IoStore** ([Epic Docs](https://dev.epicgames.com/documentation/unreal-engine/zen-loader-in-unreal-engine?lang=en-US)) | Separates compact preloaded index (`.utoc`) from chunk store (`.ucas`), flattens preload graphs, uses 64 KB blocks for parallel decompression, eliminates recursive file discovery | Explains why Frontier's `SharedAcceleration.FrontierBakePack` needs a preloaded footer/sequential index + single persistent handle (eliminating 36× reopen/seek), and why loose `.GeometrySpace`/`.MaterialSpace` files pay high cold seek penalties on HDD |
| **LZ4 vs Zstd 1.5.7 Benchmarks** ([Epic Lore ADR-00016](https://epicgames.github.io/lore/developing/decisions/00016-compression-algorithm-selection/), [PH3 Asset Compression](https://ph3at.github.io/posts/Asset-Compression/), [CoderCops 2026](https://blog.codercops.com/blog/zstd-vs-lz4-vs-gzip-choosing-compression-2026)) | Zstd-3 optimizes ratio (~31%, 1.26 GiB/s decode) vs LZ4 (~48%, 2.5 GiB/s decode); on warm OS page-cache loads, CPU decompression dominates, making uncompressed or cached assets faster | Independently confirmed by our `BVH_COMP` data: **Zstd-3 beats fast/raw on HDD (129 vs 253 ms)**, while **uncompressed beats Zstd-3 on NVMe (10.6 vs 38.6 ms) and warm cache (2.3 vs 35.7 ms)**. Frontier's `HostHardwareProfile::StorageTier` should select compression mode dynamically |
| **Zero-Copy Serialization** ([FlatBuffers](https://deepwiki.com/google/flatbuffers/5-binary-format-and-serialization), [Asset Pipeline](https://mightyprofessionalgaming.com/tutorials/asset-pipeline-from-scratch.html)) | Native-aligned binary POD sections mapped via `mmap`/`pread` with bounds checks eliminate intermediate buffers and per-record parsing | Directly drives `EXP-1` (raw `pread` into `OutTriangles`), `EXP-2` (`MemoryMappedFileView` + `PayloadView` span in `SpaceContainerCodec`), and `EXP-3` (bulk POD `memcpy` in `ClusterPyramid`/`WideBoundingNetwork`) |
| **AAA Streaming & Job Graphs** ([Spider-Man Postmortem](https://tylerayoung.wordpress.com/2019/04/01/marvels-spider-man-a-technical-postmortem/), [Naughty Dog GDC](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine), [Destiny GDC](https://www.gdcvault.com/play/1022164/Multithreading-the-Entire-Destiny)) | Eliminate disk seeks, prioritize load latency over compression ratio, retain low-res/resident assets across transitions, replace coarse mutexes with lock-minimal job graphs | Drives dropping `DerivedArchiveMutex` during stateless `pread` (`22.4×` MT speedup), retaining in-memory lobby/shared GPU BLAS caches instead of purging everything in `ClearLobbyObjects()` and `VulkanWorldRenderSequence.cpp:1622-1705` |

---

## 6. Controlled Experiments & Reproducible Methodology

All experiments were applied inside `/tmp/frontier-perf-exp` and exported as clean standalone diffs under `/home/user/Frontier/research/loading_perf/patches/`:

| Patch | Files Modified | Change Summary |
|---|---|---|
| `exp1_archive_pread.patch` | `WorldAccelerationArchive.{h,cpp}`, `LobbyGeometrySequence.h` | `O(1)` `DirectoryIndex` hash map; stateless POSIX `SourceFd` + `::pread()` directly into `OutTriangles.data()` (eliminates `Packed`/`Unpacked` copies); removes `DerivedArchiveMutex` on reads; streaming `WriteAuthoredSections()` (0.03 MiB temp alloc vs 95.30 MiB) |
| `exp2_mmap_zerocopy.patch` | `SpaceContainerCodec.{h,cpp}`, `GeometryCodec.cpp` | Adds `PayloadView` (`std::span<const std::byte>`), `DecodeFromBytesBorrowed()`, and `DecodeFromFileMapped()` using existing `MemoryMappedFileView`; `GeometryDecoder::DecodeFromFile()` reads `.ClusterHierarchy` straight from OS page cache |
| `exp3_bulk_pod.patch` | `ClusterPyramid.cpp`, `WideBoundingNetwork.cpp`, `GeometryCodec.cpp` | Replaces per-element `AppendPodBytes`/`ReadPodBytes` loops with `static_assert(std::is_trivially_copyable_v)` + single bulk `std::memcpy`; hoists `LoopV`, `LoopUV`, `LoopMasks` outside the face loop |
| `exp4a_fastkey_xxhash.patch` | `ContentHashCalculator.cpp`, `GeometryCodec.{h,cpp}`, `LobbyGeometrySequence.h` | Replaces byte-shift loop in `ReadLittleEndian64`/`32` with `std::memcpy` (+ big-endian fallback, pure C++20); exposes verified `ClusterSectionChecksum64` (domain-tagged `^ 0x5345435443484B31ull`) so disk loads skip redundant `DigestPyramidOutput()` |
| `exp4b` *(runtime flag)* | *(no patch — `FRONTIER_ACCELERATION_ARCHIVE=off` on `exp4a` binary)* | Tests zero extra cold disk read (`36.74 MB` vs `70.04 MB`) by extracting smooth triangles from in-RAM `ClusterPyramid` |
| `exp5_bakepack_fast.patch` | `SharedAccelerationRepository.{h,cpp}` | Persistent `PackReadFd` + `::pread()` (+ `POSIX_FADV_SEQUENTIAL` variant) — **kept separate / NOT included in `combined_exp1_to_exp4a.patch` because benchmark showed no win without zero-copy `mmap` parsing** |
| **`combined_exp1_to_exp4a.patch`** | All 10 files from EXP-1 through EXP-4A | Verified `git apply --check` **PASS** on unmodified `d86aa067` |

**Reproducibility (from `/tmp/frontier-perf-ws` or patched copy):**
```bash
# Build baseline & patched executables directly with g++ -std=c++20 -O2 (see research/loading_perf/)
# Run pristine separate-archive cold + warm (n=15) + 1-CPU tests:
./bench_disk_baseline_ffp warm base_2cpu /tmp/fp_data/AutoSpace_base 15
./bench_disk_exp4a warm exp4a_2cpu /tmp/fp_data/AutoSpace_exp 15
taskset -c 0 ./bench_disk_exp4a warm exp4a_1cpu /tmp/fp_data/AutoSpace_exp 15
FRONTIER_ACCELERATION_ARCHIVE=off ./bench_disk_exp4a cold_one exp4b /tmp/fp_data/AutoSpace_exp 1 0
```

---

## 7. Before / After Results

### 7.1 Incremental Ablation on `StudioLobby1Cyclorama` (Warm `n=12–15`, 2 vCPU & 1 vCPU)

| Build | Warm 2-CPU med (p95) | Warm 1-CPU med (p95) | `user` / `sys` (2-CPU) | Allocs | `allocMB` | `rchar` MiB | Key Stage Change |
|---|---:|---:|---:|---:|---:|---:|---|
| **Baseline (`d86aa067`)** | 75.49 ms (82.69) *(final: 80.61)* | 132.97 ms (157.77) *(final: 130.24)* | 96.78 / 34.52 | 58,245 | 240.49 | 66.62 | — |
| **+ EXP-1 (`pread` + lock-free + stream write)** | 71.75 ms (78.63) | 126.44 ms (152.97) | 86.31 / 42.27 | 58,210 | 176.98 | 66.62 | MT 4-thr `56.78 → 2.54 ms` (**22.4×**); write `99.17 → 18.93 ms` (**5.24×**, `0.03 MiB` alloc) |
| **+ EXP-2 (`mmap` zero-copy `.Space`)** | 71.99 ms (79.45) | 110.34 ms (117.73) | 84.95 / 39.72 | 58,167 | **107.39** | **31.94** | Eliminated **69.59 MiB** heap copy churn (`allocMB ≈ peakMB`) |
| **+ EXP-3 (bulk POD `memcpy` + hoisted loops)** | 65.65 ms (75.14) | 106.35 ms (121.58) | 74.67 / 36.51 | **29,832** | **107.04** | **31.94** | **−28,335 allocs**; `extractMs 11.61 → 8.54 ms`; `pyrSer` L2/L3 **2.17×** |
| **+ EXP-4A (LE `memcpy` + XXH64 key reuse)** | **50.42 ms (56.93)** | **74.82 ms (85.99)** | **46.77 / 34.79** | **29,832** | **107.05** | **31.94** | `containerMs 59.85 → 25.50 ms` (**2.35×**); `pyrDigestMs 22.45 → 3.02 ms` (**7.43×**, bypassed) |
| **EXP-4B (Archive OFF — zero extra disk read)** | 83.42 ms (98.12) | 100.46 ms (108.10) | 88.27 / 28.46 | 29,783 | 112.70 | **0.17** | Cold `readB`: **`36.74 MB` vs `70.04 MB` (−47.5%, ~277 ms saved on HDD)** |
| **EXP-4C (`mmap_threshold=64 MiB` diagnostic)** | **48.19 ms (54.79)** | — | 39.85 / 39.24 | 29,832 | 107.04 | 31.94 | Proved arena/page-fault tuning alone only saves ~2 ms unless buffers are genuinely pooled |

### 7.2 Final Pristine Apples-to-Apples Summary — All 4 Lobbies (`raw/final_disk_ablation.txt`, `n=15`)

| Lobby | Mode | Baseline | **EXP-1..4A** | Speedup / Delta | Baseline Allocs / `allocMB` | **EXP-1..4A** Allocs / `allocMB` |
|---|---|---:|---:|---:|---:|---:|
| **Lobby 1 Cyclorama** | Warm 2-CPU med (p95) | 80.61 ms (94.94) | **50.42 ms (56.93)** | **1.60× (−37.5%)** | 58,245 / 240.49 MiB | **29,832 / 107.05 MiB (−55.5%)** |
| **Lobby 1 Cyclorama** | Warm 1-CPU med (p95) | 130.24 ms (153.81) | **74.82 ms (85.99)** | **1.74× (−42.6%)** | 58,245 / 240.49 MiB | **29,832 / 107.05 MiB (−55.5%)** |
| **Lobby 1 Cyclorama** | Cold No-Archive / With-Arc | 332.35 / 159.03 ms | **126.23 / 93.13 ms** | **2.63× / 1.71×** | peak 236.75 / 104.05 | peak **141.48** / 104.05 MiB |
| **Lobby 2 ForestStage** | Warm 2-CPU med (p95) | 36.59 ms (39.74) | **19.83 ms (25.47)** | **1.85× (−45.8%)** | 44,702 / 116.85 MiB | **26,613 / 56.80 MiB (−51.4%)** |
| **Lobby 2 ForestStage** | Warm 1-CPU med (p95) | 56.82 ms (69.20) | **35.50 ms (55.05)** | **1.60× (−37.5%)** | 44,702 / 116.85 MiB | **26,613 / 56.80 MiB (−51.4%)** |
| **Lobby 3 RacingGarage** | Warm 2-CPU med (p95) | 51.22 ms (57.04) | **32.59 ms (35.77)** | **1.57× (−36.4%)** | 54,825 / 143.03 MiB | **28,429 / 65.95 MiB (−53.9%)** |
| **Lobby 3 RacingGarage** | Warm 1-CPU med (p95) | 96.67 ms (106.99) | **45.61 ms (59.38)** | **2.12× (−52.8%)** | 54,825 / 143.03 MiB | **28,429 / 65.95 MiB (−53.9%)** |
| **Lobby 4 TrainingGround** | Warm 2-CPU med (p95) | 8.82 ms (10.37) | **5.99 ms (6.45)** | **1.47× (−32.1%)** | 28,144 / 21.63 MiB | **21,374 / 12.67 MiB (−41.4%)** |
| **Lobby 4 TrainingGround** | Warm 1-CPU med (p95) | 14.22 ms (16.69) | **9.86 ms (12.83)** | **1.44× (−30.7%)** | 28,144 / 21.63 MiB | **21,374 / 12.67 MiB (−41.4%)** |

### 7.3 Negative / Nuanced Trade-off Results (Honest Reporting)

1. **`EXP-5` (`SharedAccelerationRepository` `pread` without `mmap`):** Interleaved 3-round test on 36 assets (8.37 MiB `.FrontierBakePack`) showed `baseline` `std::ifstream` `4.32–4.41 ms` warm / `13.19–13.76 ms` cold vs `exp5_pread` `4.55–4.96 ms` warm / `13.43–16.93 ms` cold vs `exp5b_fadv` `4.87–5.47 ms` warm / `14.38–14.66 ms` cold. **Verdict: REJECT `pread`-only patch.** Adopt `mmap + MADV_SEQUENTIAL` zero-copy parsing instead (which measured **`3.63 ms` vs `17.22 ms`, 4.74× faster** in our standalone 31.76 MiB test).
2. **`EXP-4A` (Archive ON) vs `EXP-4B` (Archive OFF) storage crossover:** Reading 33.30 MB extra from `.WorldAcceleration` saves ~18–26 ms CPU (1–2 vCPU) after `exp1–4a`. Crossover bandwidth is `~1.3–1.8 GB/s`: **Archive OFF (`exp4b`) is faster on HDD (120 MB/s, ~243–277 ms saved) and SATA SSD (500 MB/s, ~48–67 ms saved)**, while **Archive ON (`exp4a`) is faster on NVMe and warm page cache (+18–26 ms)**.
3. **BVH4 compression (`ZSTD_L3` vs `FAST4` vs `RAW`):** **Zstd-3 wins HDD** (`129.1` vs `252.6 ms`); **uncompressed wins NVMe** (`10.6` vs `38.6 ms`) and **warm loads** (`2.3` vs `35.7 ms`). No single static codec is optimal across all storage tiers.

---

## 8. Quality-Preservation & Correctness Verification

| Check | Baseline Result | EXP-1..4A / EXP-4B Result | Status |
|---|---|---|---|
| `Lobby1_Cyclorama` field fingerprint (`fieldFp`: all 38 placements, 36 assets, 446,607 smooth tris, 527,061 pyr tris, 53 mats, 3 area, 2 IES, sun/sky) | `0x794bf1da1679e2be` | `0x794bf1da1679e2be` (`fpOk=1`, 15/15 runs) | **PASS (bit-exact)** |
| `Lobby2_ForestStage` `fieldFp` (32/24/252,009/221,832/54/3/2) | `0x8e0b1afefac73699` | `0x8e0b1afefac73699` (`fpOk=1`, 15/15 runs) | **PASS (bit-exact)** |
| `Lobby3_RacingGarage` `fieldFp` (34/33/280,063/283,246/53/2/2) | `0xaecab1c512468837` | `0xaecab1c512468837` (`fpOk=1`, 15/15 runs) | **PASS (bit-exact)** |
| `Lobby4_TrainingGround` `fieldFp` (12/8/52,786/30,743/53/0/0) | `0xf7548593bc174255` | `0xf7548593bc174255` (`fpOk=1`, 15/15 runs) | **PASS (bit-exact)** |
| Raw struct padding check (`raw/padding_check.txt`) | `sizeof=76, byteDiff=3893, fieldDiff=0` | `fieldDiff=0` (2 trailing uninitialized bytes at offset 74..75) | **PASS (bug logged)** |
| Archive byte sizes on disk (4 lobbies) | `71,594,316 B` | `71,594,316 B` (exact match) | **PASS** |
| BVH4 compression round-trip (all 4 lobbies × 5 modes) | `fpOk=1` (20/20) | `fpOk=1` (20/20) | **PASS** |
| Server residency / retention behaviour | Unchanged | Unchanged (no unloading removed/weakened) | **PASS** |
| Visual / triangle / material / lighting / draw-distance degradation | None | **None** | **PASS** |

---

## 9. Remaining Bottlenecks & Hygiene Issues

1. **Deferred single-threaded BVH4 build (`564–592 ms` on Lobby 1):** `TieredWorldRenderSequence.cpp:535-539` rebuilds `SceneTree.WideEntries` single-threaded on first activation — now **>11× larger** than our optimized `50.42 ms` `LoadLobbyFromDisk()`!
2. **Kernel zero-fill `sys` time (`24.5–34.8 ms` on `exp4a` Lobby 1 & 3):** Remaining `11,252–18,011` minor page faults stem from fresh `ClusterPyramid`, `LocalSmoothTriangles`, and `WorldPrims`/`WorldNormals` allocations freed on every switch. Requires persistent buffer/arena reuse or an in-memory lobby cache.
3. **`SpaceContainerDecoder` TOML parse + recursive AST clone (`containerMs = 25.50 ms`):** Even after `std::memcpy` XXH64 and `mmap`, 36 `.GeometrySpace` files still parse TOML and recursively clone `ParsedManifest` → `NormalizedManifest`.
4. **Full GPU cache purge (`VulkanWorldRenderSequence.cpp:1622-1705`):** Evicts all `CwbvhBlasCache`, `AssetClusterTreeCache`, and TLAS entries on switch (unmeasured — requires Vulkan GPU).
5. **Procedural `LobbyLifecycle` destruction (`ClearLobbyObjects()`):** Destroys/rebuilds assets every switch; `WorkspaceProceduralSurface.cpp:4330-4393` also double-opens `.SolidArc` files.
6. **Correctness/hygiene bugs to fix:** (a) add `uint16_t ReservedPadding = 0u;` to `CachedLocalSmoothTriangle` to eliminate 2-byte UB/determinism drift; (b) add garbage collection / LRU cap to `WorldAccelerationArchive::WriteAuthoredSections()` so stale sections do not double archive size (`63.52 MB` / `334 MiB` RSS observed); (c) document/upgrade sparse `ComputeClusterPyramidCwbvhHash()` (`512`-sample stride) before relying on it for arbitrary user-edited geometry.

---

## 10. Prioritised Implementation Plan

| Priority | Action (Owner) | Files | Expected Gain & Risk |
|---|---|---|---|
| **P0** | Merge **`combined_exp1_to_exp4a.patch`** (Agents A & C) + add `uint16_t ReservedPadding = 0u;` to `CachedLocalSmoothTriangle` (bumped archive magic/version) | `WorldAccelerationArchive.{h,cpp}`, `LobbyGeometrySequence.h`, `SpaceContainerCodec.{h,cpp}`, `GeometryCodec.{h,cpp}`, `ClusterPyramid.cpp`, `WideBoundingNetwork.cpp`, `ContentHashCalculator.cpp`, `CachedLocalSmoothTriangle.h` | **1.47–1.85× faster warm 2-CPU, 1.44–2.12× faster warm 1-CPU, 2.63× faster cold bake, −55% allocMB, −49% allocs, 22.4× MT archive, 0.03 MiB write temp.** Low risk; already `git apply --check` clean & bit-exact verified |
| **P0** | Fix **`WorldAccelerationArchive` stale-section GC** (Agent A) + **share `LocalSmoothTriangles` via `shared_ptr<const vector>`** across repeated placements | `WorldAccelerationArchive.cpp`, `AutoSpaceSpaceResourceRepository.cpp:748-756` | Prevents unbounded archive bloat (`63.5 MB` → `31.8 MB`); cuts duplicate RAM/copies on instanced lobbies (`Lobby2`: −44.3k tris, `Lobby4`: −42%). Low risk |
| **P1** | **Storage-tier-aware caching** using existing `HostHardwareProfile::StorageTier` (Agents A & C): skip raw smooth-triangle archive on HDD/SATA SSD; use `ZSTD_L3` on HDD and `RAW_UNCOMP` (or fast LZ4/Zstd-fast8) on NVMe for BVH4 | `WorldAccelerationArchive.cpp`, `LobbyGeometrySequence.h`, `HostHardwareProfile.h` | **−243–277 ms cold HDD / −48–67 ms cold SATA SSD** on smooth triangles; **3.63× faster cold NVMe / 15.4× faster warm** on BVH4 decompression. Low–medium risk; requires Windows/Linux HDD hardware verification |
| **P1** | **Cache/parallelize `WideBoundingNetwork` (BVH4)** (Agents B & C): persist BVH4 in `.WorldAcceleration` for disk-backed lobbies too, or build via parallel binned-SAH threads | `TieredWorldRenderSequence.cpp:535-539`, `WideBoundingNetwork.cpp`, `AutoSpaceSpaceResourceRepository.cpp` | Eliminates the **`564–592 ms` first-frame stall** (largest remaining CPU cost in total time-to-playable!). Medium risk |
| **P1** | **Replace `SharedAccelerationRepository` `.FrontierBakePack` reopen/copy with `MemoryMappedFileView` + `MADV_SEQUENTIAL` + footer index + parallel disk-hit loads** (Agent B) | `SharedAccelerationRepository.{h,cpp}` | **4.74× faster host pack load (`17.2 → 3.6 ms`), 2.04× faster cold HDD (`583 → 286 ms`)**. Medium risk; must pair with zero-copy deserialization |
| **P2** | **Retain warm lobby/shared assets across switches (LRU + server-residency pins)** (Agents A & B): avoid `ClearLobbyObjects()` and full `VulkanWorldRenderSequence.cpp:1622-1705` cache purge; replace `O(N)` `AppendSurfaceEntity` scan with `unordered_map` | `LobbyLifecycle.cpp`, `VulkanWorldRenderSequence.cpp`, `WorkspaceProceduralSurface.cpp` | Near-instant warm re-entry (<5 ms CPU) and eliminated GPU BLAS rebuilds on shared assets while preserving server retention rules. Medium–high risk; **requires live Vulkan GPU validation** |
| **P3** | **Eliminate TOML AST clone in `SpaceContainerCodec` + reusable scratch buffer pool + `.SolidArc` single-open + full-buffer `ComputeClusterPyramidCwbvhHash`** (Agent C) | `SpaceContainerCodec.cpp`, `WorkspaceProceduralSurface.cpp:4330`, `SharedAccelerationRepository.cpp:85` | Trims remaining `containerMs` (`25.5 ms`) and `sysMed` page-fault churn (`25–35 ms`); closes sparse-hash correctness edge case |

---

*Note: All claims, timings, and diffs trace directly to unmodified `SultanAladin/Frontier` `arena/f00e340e-frontier` @ `d86aa067b81a873ce3d4af1c4749e32dd02733c5`, persisted raw logs under `/home/user/Frontier/research/loading_perf/raw/`, and verified patches under `/home/user/Frontier/research/loading_perf/patches/`. Live Vulkan GPU rendering, physical rotational HDD hardware, Windows Win32 `MapViewOfFile`, and networked multi-client server switches remain to be validated on target hardware.*
