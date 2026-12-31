# WorldPartitionDivision — Unified Replicated Multi-Region C++20 System

Pure C++20, zero-external-dependency multi-region world division continuing work from
`egoistinbox-hue/Frontier` (`arena/88696ba4-frontier`, commit `2d34c6d`).

## What was ported

| Source in `egoistinbox-hue/Frontier` | C++20 replacement |
| ------------------------------------ | ----------------- |
| Desert Canyon #01 Red-Rock Wash      | `RegionCatalogue.cpp` (`PresetOrdinal = 1`) |
| Desert Canyon #10 Crescent Dunes     | `RegionCatalogue.cpp` (`PresetOrdinal = 10`) |
| Desert Canyon #11 S-Bend Cathedral   | `RegionCatalogue.cpp` (`PresetOrdinal = 11`) |
| Desert Canyon #12 Overhanging Gorge  | `RegionCatalogue.cpp` (`PresetOrdinal = 12`, `StratifiedGorgeGeometry` — zero C++ SDF) |
| Desert Canyon #13 Sand Dunes & Oasis | `RegionCatalogue.cpp` (`PresetOrdinal = 13`, 9 sand palettes, 0–6 oases) |
| Level 1 Inverted Underwater Maze     | `RegionCatalogue.cpp` (`PresetOrdinal = 101`, overhead Snell ceiling) |
| `Engine/World/InstanceToken.h` style | `Engine/WorldPartition/RegionIdentity.h` (8 B `RegionToken`) |
| `DifferentialWorldEncoder` style     | `Engine/WorldPartition/RegionReplication.{h,cpp}` (`FWP1` + CRC32C) |

## Files

```text
Engine/WorldPartition/
├── RegionIdentity.h             # 8 B RegionToken, 256 m SectorCoordinate, ResidencyPhase, FieldMutationMask
├── RegionCatalogue.{h,cpp}      # Canonical C++20 level presets & sand palettes
├── RegionFieldSampler.{h,cpp}   # Bit-exact procedural terrain/water/wet-film/ceiling reconstruction
├── WorldPartitionDivision.{h,cpp} # SoA RegionPartitionStore, O(1) vacancy stack, AOI hysteresis, digest
├── RegionReplication.{h,cpp}    # Delta wire codec, CRC32C, AOI gating, late-join genesis & single-region resync
├── RegionManifestToml.{h,cpp}      # Native TOML manifest round-trip codec
└── WorldBundleTransition.{h,cpp}   # Portal-swapped WorldBundle (1 Active + 1 Prefetch), 40 B FPT1 CRC32C swap
```

## Additional verification suites

```bash
g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -I. \
  Engine/WorldPartition/RegionCatalogue.cpp \
  Engine/WorldPartition/RegionReplication.cpp \
  Engine/WorldPartition/WorldPartitionDivision.cpp \
  Engine/WorldPartition/WorldBundleTransition.cpp \
  Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp \
  -o _ClaudeScratch/build/PortalTransitionValidation_O2
./_ClaudeScratch/build/PortalTransitionValidation_O2

g++ -std=c++20 -O2 -pthread -Wall -Wextra -Wpedantic -Werror -I. \
  Exhibits/WorldPartition/Code/WorldLoadBenchmark.cpp \
  -o _ClaudeScratch/build/WorldLoadBenchmark_O2
./_ClaudeScratch/build/WorldLoadBenchmark_O2
python3 Exhibits/WorldPartition/Code/GenerateLoadChart.py
```

Active integration plan: `Documentation/Plans/Ongoing/PortalWorldBundlePlan.md`.
SDF terrain/gorge is HTML-demo-only (`tools/terrain-studio-v2/`) and deprecated from the C++ world/level runtime.

## Architecture

```text
                       ┌─────────────────────────────────────────────┐
                       │    1 Unified WorldPartitionDivision (Host)  │
                       │  SoA Store · O(1) Vacancy · Sparse Edits    │
                       └──────────────────────┬──────────────────────┘
                                              │
                     Dirty-Bitfield + Per-Peer Revision + AOI Mask
                                              │
          ┌────────────────────────┬──────────┴──────────┬────────────────────────┐
          ▼                        ▼                     ▼                        ▼
   Peer 0 (US, in AOI)     Peer 1 (Egypt, in AOI)  Peer 2 (China, far)    Peer 3 (Late Join)
   48–85 B deltas          48–85 B deltas          0 B until AOI entry    582 B Genesis
          └────────────────────────┴──────────┬──────────┴────────────────────────┘
                                              ▼
                       All peers converge to 0x9d889938ddba3e83
                       + bit-identical 64×64 heightfield digests
```

## Reproduction

```bash
g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -I. \
  Engine/WorldPartition/RegionCatalogue.cpp \
  Engine/WorldPartition/RegionFieldSampler.cpp \
  Engine/WorldPartition/WorldPartitionDivision.cpp \
  Engine/WorldPartition/RegionReplication.cpp \
  Engine/WorldPartition/RegionManifestToml.cpp \
  Exhibits/WorldPartition/Code/WorldPartitionValidation.cpp \
  -o _ClaudeScratch/build/WorldPartitionValidation_O2
./_ClaudeScratch/build/WorldPartitionValidation_O2
python3 Exhibits/WorldPartition/Code/GenerateChart.py
```

## Environment & status

- Platform: Linux x86_64 editing host (Debian 12)
- Compiler: `g++ 12.2.0` (`-std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror`, plus `-fsanitize=address,undefined`)
- Base revision: `e1ce5629e8927ea1fc1b11646df21e7332687e68` (`arena/e6fa901f-frontier`, uncommitted changes)
- Evidence: `Results/BenchmarkResults.json`, `Images/ReplicationEfficiency.svg`
- Untested: Windows MSVC native build/runtime (Linux sandbox has no `cmake`, `cl.exe`, or `mingw32-g++`).
- Not yet ported: GPU Vulkan SDF/erosion compute shaders, `OasisFoliageSystem` 3D palms, vehicle physics, and `SocketTransport`/`EOS`/`Photon` live wire binding.
