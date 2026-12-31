# Research & Architecture Report: Independent Modular Worlds, Portal Transitions, and Per-World Environments

**Repository:** `SultanAladin/Frontier`
**Inspected Reference Branch:** `origin/arena/f00e340e-frontier` (`d86aa067b81a873ce3d4af1c4749e32dd02733c5`)
**Working Session Branch:** `arena/3b48aa68-frontier` (branched from `e1ce5629e8927ea1fc1b11646df21e7332687e68`)
**Task Type:** Research, architecture design, and isolated micro-testing (no production code modified).
**Date:** 2026-12-22

> **Note on Branch Divergence:** The working branch `arena/3b48aa68-frontier` (`e1ce562`) is 36 commits behind `origin/arena/f00e340e-frontier` (`d86aa06`), which contains `Engine/WorldPartition/`, `Projects/AutoSpace/`, and `Exhibits/WorldPartition/`. Per task instructions, all audits and micro-tests were executed against the unmodified sources of **`origin/arena/f00e340e-frontier`** extracted to a read-only directory (`/tmp/frontier_ref`). No branch switch was performed and no production files were modified.

---

## Executive Summary

Frontier already possesses **exceptionally capable, reusable environmental rendering subsystems** (`AtmosphericSkySequence`, `VolumetricCloudSequence`, `VolumetricFogSequence`, `LunarStarfieldSequence`, `CelestialEphemerisSolver`, and `WorldAtmosphereConfiguration`) as well as an **exact 2D planar portal math & split-vehicle clipping subsystem** (`PortalProjection`).

However, **the engine does not currently support independent modular worlds with independent complete environments**:

1. `WorldBundleTransition` (`Engine/WorldPartition/WorldBundleTransition.{h,cpp}`) is a **standalone metadata state machine** with a hardcoded 3-world lineup (`Lobby 1 → Dunes #13 → Maze #101`), non-owning `std::string_view`, a 48-byte `WorldAtmosphereBundle`, and **zero integration** with the renderer, `RuntimeWorldHost`, `PortalProjection`, or `WorldSceneSpecification`.
2. In the **only live portal scene** (`Projects/AutoSpace/Source/Levels/Lobby4TrainingGroundLevel.cpp:295–350`), "World A" and "World B" are co-located inside a **single `WorldSceneSpecification`** at `X = 11.5 m` and `Y = -680 m`. Looking through the portal or standing near World B bypasses the physical sky LUT, clouds, moons, stars, fog, and god rays, calling a 2-color gradient helper `EvaluatePortalWorldSkyDome()` (`WorldViewportRadiometricCompute.slang:4011–4018, 5177–5187`).
3. `WorldSceneSyncAdapter::SynchronizeAtmosphereToScene()` (`Engine/World/WorldSceneSyncAdapter.cpp:147–276`) only synchronizes a small subset of fields from register index `[0]` — in our isolated leak test, switching worlds via that path **leaked 11/11 environment categories** on `Earth → Mars`, **11/11** on `Earth → Moon`, and **10/11** on `Earth → Underwater`.
4. Both CPU and GPU atmosphere solvers **hardcode Earth's N₂/O₂ Rayleigh spectrum, aerosol extinction, and 25 km ozone layer**, silently clamp planet radius `≥ 500 km` and atmosphere thickness `≥ 10 km`, and allocate only a **single global `AtmosphericSkyViewLutBuffer` (596.0 KiB)** — making genuine Earth-through-portal-to-Mars physical rendering impossible without per-world LUT slots.
5. `Lobby8UnderwaterReefLevel.cpp` fakes underwater optics by stacking Earth's sky dome, `HeightFog`, `AerialFog`, `GodRays`, and a surface canopy mesh with pre-attenuated sunlight (`{0.62, 1.38, 1.62}`).

**Recommended Architecture:** **Approach C — Hybrid Architecture** combining:
- **Immutable `WorldEnvironmentDefinition`** assets (persistent, content-hashed, owning complete `WorldAtmosphereConfiguration` + proposed `AtmosphericCompositionSpec`, `WorldMediumMode`, `WorldSpatialFrameSpec`, gravity, and underwater optical parameters).
- **Pooled `RuntimeWorldContext`** instances (transient live scene, runtime mutable weather/clock drift, pooled 596 KiB GPU SkyView/Transmittance/MultiScatter LUT slot handle, server player occupancy refcount, authoritative simulation lease count, grace timer, and GPU timeline retirement tick).
- **Strict World-Local Metric Coordinate Frames** linked by `double`-precision rigid portal frame transforms (`det = +1`, zero scaling), keeping rendering and physics near each world's local origin `(0, 0, 0)`.
- **Asymmetric Client vs. Server Residency**: Clients enforce `1 Active + 1 Prefetch` (`≤ 2` resident worlds, plus pooled LUT slots for portal previews), while authoritative servers retain every world with `PlayerOccupancy > 0 || AuthoritativeLeases > 0` across an arbitrary directed/bidirectional portal graph.

**Micro-test verification:** `83 PASSED / 0 FAILED` (new isolated harness linked directly against unmodified `origin/arena/f00e340e-frontier` C++20 sources) and `59 PASSED / 0 FAILED` (existing `PortalTransitionValidation.cpp`).

---

## 1. Existing Implementation Audit (`origin/arena/f00e340e-frontier`)

Every claim below is labeled **[VERIFIED]** (directly inspected and/or compiled/executed) or **[NOT RUN]** (requires Vulkan GPU / Windows MSVC).

### 1.1 Subsystem Status Matrix

| Subsystem / File | Status on `f00e340e` | What Actually Exists | Key Gaps |
| --- | --- | --- | --- |
| `Engine/WorldPartition/WorldBundleTransition.{h,cpp}` | **[VERIFIED]** Standalone prototype | 4-phase state machine (`IdleInActiveWorld → PrefetchingTarget → AtomicWorldSwap → DeferredReclaimPrevious`), 40 B CRC32C `FPT1` packet codec, `SharedAssetRetentionTable`, hardcoded `BuildCanonicalPortalWorldLineup()` (lines 354–424). Passes `PortalTransitionValidation` (59/59). | Zero callers in `Engine/` or `Projects/`. `WorldAtmosphereBundle` (48 B, lines 56–68) lacks planet radius, thickness, Mie anisotropy, ozone, moon, stars, fog, god rays, local clouds/fogs, lens flare, wind, gravity. `Directory` capped at `32` slots (`MaximumBundleCatalogSlots`, line 29) with non-owning `std::string_view`. No occupancy/refcount for multiplayer. Minor doc bug: line 317 comment says "36 bytes total" while `PortalWireByteCount = 40u` (line 26). |
| `Engine/World/PortalProjection.{h,cpp}` | **[VERIFIED]** Production math & live in Lobby 4 | 5 exact 2D aperture shapes (`Rectangle`, `Circle`, `Hexagon`, `RegularPolygon`, `CustomCutout` ≤32 verts). Proper-rotation rigid transport (`det = +1`, 180° around local Up: `(U,V,W) → (-U,+V,-W)`, lines 89–111). `EvaluateVehiclePortalOverlap()` (lines 257–333) produces half-space clip planes & exit clone pose. | Uses `float` (`Axis3D`) world coordinates. `PortalEndpointPose` (lines 42–55) stores only 2-color sky (`SkyUpperRgb`, `SkyLowerRgb`) + sun dir/rad + friction/gravity — NO world environment id or LUT reference. |
| `Engine/Lifecycle/RuntimeWorldHost.{h,cpp}` | **[VERIFIED]** Production standalone host | Boots a single `.WorldSpace` or directory of `.Instance` files into one `WorldInstanceRegister`, `WorldSceneSyncAdapter`, and `WorldSceneSpecification` (lines 95–158). Implements `SuspendableParticipant`. | Single active world only; no portal graph, no prefetch/swap/reclaim. `LoadWorldSpaceFile()` (lines 95–158) **ignores** `Model.Portals`, `Model.SolarPhotometryPath`, `Model.EnvironmentVolumetricPath`, `Model.SkyRadiance`, and the 3 environment booleans! |
| `Engine/World/WorldSceneSyncAdapter.{h,cpp}` | **[VERIFIED]** Partial sync bridge | Streams dirty transforms in O(rebuilt) (`FlushRebuiltTransformsToScene`, lines 84–145). Tracks `StaticLightGeneration` vs `DynamicLightGeneration` (lines 278–293). | `SynchronizeAtmosphereToScene()` (lines 147–276) reads only index `[0]` of Solar/Atmosphere/Cloud registers and copies only **16 scalar fields**. Omits `PlanetRadiusMeters`, `AtmosphereThicknessMeters`, `RayleighStrength`, `MieStrength`, `MieAnisotropy`, `SkyTint`, `GroundAlbedo`, `Solar.AngularDiameter/Intensity/Kelvin`, `Moon.Preset/HasAtmosphere/Tint`, `Stars`, `Clouds.Category/Ceiling/Albedo/CloudShadow`, `LocalClouds`, `Fog` (Height/Aerial/LocalFogs/GodRays), `Wind`, `LensFlare`. No Fog/Star/Wind SoA registers exist in `WorldInstanceRegister.h`. |
| `Engine/Editor/WorldEnvironmentRegistry.{h,cpp}` | **[VERIFIED]** Editor-only registry | Authoritative Outliner ↔ `WorldScene.Atmosphere` bridge for 5 categories (`Atmosphere`, `Sun`, `Clouds`, `Moon[0..5]`, `Stars`), undo stack, Construct modal catalog (lines 1–197, `.cpp`). | Editor-only (`Engine/Editor/`); single scene only; no persistence or per-world profile switching. `SyncToWorld()` mutates one global `Scene.Atmosphere` directly (lines 740–840+). |
| `Engine/GeometricRaster/Atmosphere/` | **[VERIFIED]** Rich, physical CPU/GPU configs | `WorldAtmosphereConfiguration` (`VolumetricCloudSequence.h:158–178`, `1,024 B` + heap vectors) covers Medium, Solar, 6 Moons, Stars, Wind, CloudDeck (12 presets + shadows), LocalCloud(s), Fog (Height + Aerial + LocalFogs + GodRays), LensFlare, SimulationSeconds. | `AtmosphericSkySequence.cpp:21–24` hardcodes Earth Rayleigh/Mie/Ozone constants. Lines 350–358 silently clamp `PlanetRadius ≥ 500 km`, `AtmoThickness ≥ 10 km`, `RayleighScaleH ≥ 500 m`, `MieScaleH ≥ 200 m`. `MediumChanged` (lines 368–377) omits `MieAnisotropy` and `SkyTint`/`SkyBrightnessMultiplier`. `VolumetricCloudSequence.cpp:63,66,975` also clamp `PlanetRadius ≥ 500 km` and `CloudFloor ≥ 50 m`. |
| `Engine/GeometricRaster/GlobalIllumination/VulkanWorldRenderSequence.cpp` | **[VERIFIED]** Single-environment Vulkan renderer | Full GPU pipeline with `AtmosphericSkyViewLutBuffer` (`596.0 KiB`, line 744), `VolumetricCloudUniformStd140` (`848 B`, line 81), `VolumetricFogUniformStd140` (`912 B`, line 109), `CelestialFieldUniformStd140` (`496 B`, line 131), `PortalPairBuffer` (`GpuPortalPair544`, `544 B × ≤8`, line 389–414). Shared `PlanetaryCloudNoiseBuffer` (`10.30 MiB`, line 732–736) & `LunarSurfaceAtlasBuffer` (`3.00 MiB`, line 751–755). | Only **one** global `SkyViewUniformBuffer` and **one** `AtmosphericSkyViewLutBuffer` (binding 7). `DispatchGpuSkyViewLut()` (line 8425–8427) quantizes `ObserverAltitudeMeters` to `uint32_t` with minimum `5u`. `AtmoActive = false` skips LUT dispatch (line 6269). **[NOT RUN]** on live Vulkan hardware in this Linux sandbox. |
| `Engine/Shaders/Atmosphere/SkyViewTransmittanceCompute.slang` | **[VERIFIED]** GPU sky LUT compute | Computes 256×64 Transmittance + 32×32 MultiScatter + 192×108 SkyView LUTs in one packed RGBA32F buffer (`38,144` texels). | Hardcodes Earth constants `float3(5.802e-3, 13.558e-3, 33.1e-3)` (line 97, 126), `MieScatter = 3.996e-3` (line 98), `Ozone = float3(0.650e-3, 1.881e-3, 0.085e-3)` at `25000 ± 15000 m` (line 94, 100, 142). Same `max(500.0, PlanetR * 0.001)` and `max(10.0, AtmoR * 0.001)` clamps (lines 116–117, 170). |
| `Engine/Shaders/GeometricRaster/WorldViewportRadiometricCompute.slang` | **[VERIFIED]** Primary + portal ray shader | Supports up to 8 portals, 4 hops (`TracePrimaryWithPortals`, lines 4074–4183), and exact 2D aperture SDFs. | **Superficial portal sky:** When `CrossedPortal` or `InExitWorld` is true (lines 5169–5187), shader replaces full atmosphere/clouds/moons/stars/fog with 2-color `EvaluatePortalWorldSkyDome()` (lines 4011–4018). **Hardcoded Portal 0 assumption:** Lines 4214–4227 and 5171–5175 determine "World B" purely via `dot(P - Exit, Exit) < dot(P - Entry, Entry)` on `PortalPairBuffer[0]` inside a shared coordinate space! |
| `Engine/Codecs/WorldSpaceCodec.{h,cpp}` | **[VERIFIED]** Partial scene codec | Serializes placements, luminaires, camera presets, and `Portals` (`.cpp:269–317, 506–557`). | Environment section stores only `SkyRadiance`, 3 booleans (`SolarAtmosphereEnabled`, `SkyAtmosphereEnabled`, `VolumetricCloudsEnabled`), and opaque path strings (`SolarPhotometryPath`, `EnvironmentVolumetricPath`, `RenderSettingsPath`, `WorldSpaceCodec.h:88–97`). Full `WorldAtmosphereConfiguration` is **not serialized** in `.WorldSpace`. |
| `Engine/WorldPartition/Region{Identity,Replication,Catalogue}.*` & `WorldPartitionDivision.*` | **[VERIFIED]** Single-world region division | Excellent primitives: 8-byte generation-checked `RegionToken` (`RegionIdentity.h:131–150`), 24-byte `SectorCoordinate` (int32 256 m sectors + float local, lines 155–165), AOI peer masks (`uint64_t` for 64 peers), Castagnoli CRC32C delta packets, alignment digest. | Designed for **contiguous regions inside one world** (single `Origins` anchor, 16-byte `RegionEnvironmentProfile` with only 4 floats: sun az/el, ceiling height, wind az, lines 178–185). Not designed for independent modular worlds with distinct origins/environments. |
| `Engine/NetworkingSpace/` | **[VERIFIED]** Solid transport + delta codec | `NetworkingExtension` (`SuspendableParticipant`), Epic/Photon/Socket/Loopback transports, `DifferentialWorldEncoder` (`int16_t[3]` 256 m sectors + 24-bit signed local = `0.015 mm` step, smallest-three quat, `uint64_t` digest). | No world-ID scoping on replicated entity streams or server world-occupancy table yet. `int16_t` sectors cover ±8,388 km (smaller than `RegionIdentity`'s `int32_t` sectors). |
| `Projects/AutoSpace/Source/Gameplay/LobbyLifecycle.{h,cpp}` & `Levels/Lobby4TrainingGroundLevel.cpp` | **[VERIFIED]** Live demo with portal & split vehicle | Lobby 4 constructs Hexagon portal linking `{11.5, 0, 1.56}` ↔ `{0, -680, 1.56}` (`Lobby4TrainingGroundLevel.cpp:305–343`). `LobbyLifecycle.cpp:1455–1545` drives split-chassis & wheel clip planes and clone transforms. `VehicleDynamicsSolver.cpp:1335–1390` raycasts across portals and applies `SurfaceFrictionMultiplier` + `WorldRegionOrdinal`. | Both "worlds" share one `WorldSceneSpecification` and one `Scene.Atmosphere`. `LobbyLifecycle::ClearLobbyObjects()` (lines 53–96+) tears down vehicle physics, tyre fluid, and rigs synchronously on lobby switches (`AutoSpaceLifecycle.cpp:161–166`). |
| `Engine/GeometricRaster/SurfelGi/SurfelGiRasterization.cpp:782–802` | **[VERIFIED]** Cache teardown bottleneck | `PurgeSceneResidency()` clears `PyramidForestCache` and `CachedStaticClipmapSourcesYUp` unconditionally on level switch. | Matches gap noted in `Documentation/Plans/Ongoing/PortalWorldBundlePlan.md:30–34`; needs split into `PurgeWorldInstancesOnly()` vs `PurgeAllCaches()`. |
| `Projects/AutoSpace/Source/Levels/Lobby8UnderwaterReefLevel.cpp` | **[VERIFIED]** Underwater approximation | Seats reef terrain at `Z = -24 m`, Gerstner canopy underside at `Z = 0`, stacks `HeightFog` (`ρ=0.052, H=30 m`), `AerialFog` (`start=12 m, H=42 m`), `GodRays` (`max=46 m`), marine-snow particles, and hand-attenuated sun `{0.62, 1.38, 1.62}` (lines 225–289). | No dedicated underwater optical medium: still enables Earth `AtmosphereEnabled = true` with teal `SkyTint`. No Beer-Lambert depth-dependent RGB absorption, no Snell's window refraction, no projected animated caustics. |

### 1.2 Actual Current Data Flow (Verified)

```text
Editor Outliner ──► WorldEnvironmentRegistry (Editor-only) ──► Scene.Atmosphere (single global)
                                                                      │
.WorldSpace file ──► RuntimeWorldHost::LoadWorldSpaceFile()           │ (3 bools ignored!)
                     (placements + luminaires only) ──────────────────┤
                                                                      ▼
WorldInstanceRegister (Solar/Atmo/Cloud[0] only) ──► WorldSceneSyncAdapter (16 fields only!)
                                                                      │
                                                                      ▼
                                                       WorldSceneSpecification (1 global)
                                                       ├── Atmosphere (1 global)
                                                       └── Portals[0..7] (2-color sky stub only)
                                                                      │
                                                                      ▼
                                                       VulkanWorldRenderSequence
                                                       ├── 1× SkyView LUT (596 KiB, hardcoded Earth β)
                                                       ├── 1× Cloud/Fog/Celestial UBO (~2.4 KiB)
                                                       └── Portal shader: EvaluatePortalWorldSkyDome()
                                                           (2-color gradient; PortalPairBuffer[0] hack)

WorldBundleTransition (standalone, 0 callers in Engine/Projects, 48 B atmo bundle)
```

---

## 2. Identified Architectural Gaps

1. **No authoritative per-world environment ownership:** `WorldEnvironmentDefinition` does not exist; `WorldBundleTransition` has a tiny 48 B stub while `WorldAtmosphereConfiguration` lives as a single mutable field inside `WorldSceneSpecification`.
2. **Massive field leakage on partial sync:** Only 16 fields are synchronized by `WorldSceneSyncAdapter` (11/11 categories leak on `Earth → Mars` and `Earth → Moon`). No SoA registers exist for `Fog`, `Stars`, `Wind`, `LocalCloud`, `LocalFog`, or `LensFlare`.
3. **Hardcoded single-world portal rendering:** `WorldViewportRadiometricCompute.slang` assumes `PortalPairBuffer[0]` partitions space by Euclidean distance inside one coordinate frame and replaces the destination atmosphere with a 2-color gradient.
4. **Single GPU SkyView LUT slot:** `VulkanWorldRenderSequence` owns only one `AtmosphericSkyViewLutBuffer` (`596.0 KiB`). Previewing World B through a portal or switching worlds forces either a 2-color fake sky or a LUT overwrite/rebuild.
5. **Hardcoded Earth atmospheric chemistry & clamping:** Both C++ (`AtmosphericSkySequence.cpp`) and Slang (`SkyViewTransmittanceCompute.slang`) hardcode Earth Rayleigh/Mie/Ozone cross-sections and ozone altitude, and clamp planet radius `≥ 500 km`, thickness `≥ 10 km`, `H_R ≥ 500 m`, `H_M ≥ 200 m`.
6. **No dedicated underwater optical medium mode:** Underwater worlds cannot be physically represented as Earth's atmosphere + height fog; Beer-Lambert spectral absorption, Snell's window, and animated projected caustics require a distinct `WorldMediumMode::UnderwaterOptical` path.
7. **No world-local spatial frame separation in runtime:** World B in Lobby 4 is translated to `Y = -680 m` in the same float32 scene. Arbitrary-scale worlds or networks of worlds would collide or degrade precision.
8. **No server-side world occupancy or simulation-lease lifecycle:** `WorldBundleTransition` assumes a single local player's `1 Active + 1 Prefetch` sequence (capped at 32 hardcoded slots). It has no concept of multiple players inhabiting different worlds simultaneously, authoritative simulation leases, or idle grace periods.
9. **Missing serialization:** `.WorldSpace` does not serialize full `WorldAtmosphereConfiguration`, `AtmosphericCompositionSpec`, `WorldMediumMode`, or `WorldSpatialFrameSpec`.
10. **Shared GPU cache over-invalidation:** `SurfelGiRasterization::PurgeSceneResidency()` drops reusable caches on every level switch.

---

## 3. Research & Architecture Comparison

We evaluated three candidate architectures against Frontier's actual `WorldSceneSpecification`, `RuntimeWorldHost`, `VulkanWorldRenderSequence`, and `WorldBundleTransition` codebase.

| Criterion | Approach A: World-Owned Config (deep copy into 1 scene) | Approach B: Separate Full Runtime World Contexts | **Approach C: Hybrid (Recommended)** |
| --- | --- | --- | --- |
| **Core Model** | World asset owns full `WorldAtmosphereConfiguration`; deep-copied into single `WorldSceneSpecification` on transition. | Each loaded world owns complete scene, renderer state, GPU LUTs, physics & audio; switch changes active context pointer. | Immutable `WorldEnvironmentDefinition` asset + pooled transient `RuntimeWorldContext` (live scene + pooled GPU LUT slot + occupancy/lease) + shared GPU caches. |
| **Rendering Correctness & Portal Preview** | Active world is accurate, **but** portal preview of World B cannot sample World B's physical LUT or geometry cleanly. | Full portal preview possible (both contexts live), clean isolation. | **Best:** Full isolation + pooled LUT slots (`596 KiB` each) allow real physical SkyView LUT sampling through portals without duplicating 10.3 MiB cloud noise or 3.0 MiB moon atlas. |
| **Memory Consumption** | Lowest (~1.2 KiB per world definition; 1× GPU LUT). | Highest (duplicates shared GPU textures/BVH caches/audio/vehicle assets if contexts aren't carefully factored). | **Low:** ~1.2 KiB per unloaded world def + `596 KiB` GPU LUT only per resident/previewed world; 10.3 MiB cloud noise + 3.0 MiB moon atlas + `.cwbvh8`/`.fslh` remain process-wide shared. |
| **Switch CPU Overhead (measured)** | `0.040 µs` median copy + heap alloc/free risk for `LocalClouds`/`LocalFogs` vectors + **188.8 ms** cold CPU LUT rebuild if unpooled. | `0.023 µs` median pointer swap; **0.120 µs** LUT cache hit. | **`0.023 µs`** median pointer swap + LUT slot bind; **`0.120 µs`** LUT cache hit (**1.57M×** faster than cold CPU rebuild). |
| **Portal Transition Speed** | Stall risk on cold medium/LUT rebuild and geometry teardown. | Fast swap, slower initial load/unload. | **Zero-stall swap** via `PrefetchingTarget` pre-warming context + LUT slot before atomic pointer swap; deferred GPU timeline reclaim. |
| **Independent World Config & Restoration** | Good if deep-copy is 100% exhaustive (brittle when fields are added). | Good while resident; needs persistent definition anyway for unload→reload. | **Guaranteed:** Immutable `WorldEnvironmentDefinition` is single source of truth; unload→reload restores exact `ContentHash64` digest. |
| **Multiplayer Server Support** | Poor — single global `WorldSceneSpecification` cannot tick Earth and Mars concurrently. | Good (each world has own physics/state), but heavier RAM. | **Ideal:** Server holds one `RuntimeWorldContext` per occupied/leased world; clients hold `1 Active + 1 Prefetch` (`≤ 2`) plus read-only portal preview LUT slots. |
| **Reusing Existing Frontier Systems** | Reuses `WorldAtmosphereConfiguration` & `TieredWorldRenderSequence`. | Risks duplicating `VulkanWorldRenderSequence` & `SharedAccelerationRepository`. | **Maximizes reuse:** Keeps **one** `VulkanWorldRenderSequence`, **one** atmosphere/cloud/fog pipeline, **one** `SharedAccelerationRepository`, **one** `PortalProjection` math module. |
| **Maintainability & Extensibility** | High risk of partial-copy drift (exactly what broke `WorldSceneSyncAdapter`). | Risk of bloated context ownership boundaries. | **Clean separation:** Persistent asset data vs. transient simulation/GPU residency vs. process-wide shared caches. |

**Verdict:** **Approach C (Hybrid)** dominates on every metric that matters for Frontier's modular multi-world design — combining Approach A's lightweight persistent asset definitions and zero cache duplication with Approach B's zero-leak runtime isolation, instant pointer switching, and concurrent multiplayer server hosting.

---

## 4. Recommended Architecture Design (Approach C — Hybrid)

### 4.1 System Diagram

```text
  ┌────────────────────────────────────────────────────────────────────────┐
  │                 PERSISTENT LAYER (Disk / Static Metadata)              │
  │  WorldEnvironmentDefinition (.WorldEnv / embedded in .WorldSpace)      │
  │   • WorldId, Revision, ContentHash64                                   │
  │   • WorldMediumMode (Vacuum | PlanetaryAtmo | Underwater | CloudSea)   │
  │   • WorldSpatialFrameSpec (WorldOriginId, GravityMps2, UpAxis, Bounds) │
  │   • AtmosphericCompositionSpec (Rayleigh β, Mie σ/tint, Ozone profile) │
  │   • WorldAtmosphereConfiguration (reused verbatim from Frontier!)      │
  │   • UnderwaterOpticalSpec (WaterSurfaceZ, Beer-Lambert σ_rgb, Caustics)│
  │                                                                        │
  │  WorldPortalGraph (arbitrary N-world directed/bidirectional edges)     │
  │   • PortalEdge: SourceWorldId, TargetWorldId, FrameA ↔ FrameB (double) │
  └──────────────────────────────┬─────────────────────────────────────────┘
                                 │ instantiates on load / restores on revisit
                                 ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │              RUNTIME RESIDENCY LAYER (Per Loaded World)                │
  │  RuntimeWorldContext (Client: 1 Active + 1 Prefetch │ Server: Occupied)│
  │   • const WorldEnvironmentDefinition* SourceDef (immutable baseline)   │
  │   • WorldAtmosphereConfiguration      LiveEnv   (clock/weather drift)  │
  │   • WorldInstanceRegister + WorldSceneSyncAdapter (per-world SoA!)     │
  │   • uint32_t SkyLutPoolSlot (points into pooled 596 KiB GPU slot)      │
  │   • uint32_t PlayerOccupancy, AuthoritativeLeases (Server only)        │
  │   • uint64_t RetireAfterGpuTick, GraceUntilTick                        │
  │   • Per-world physics world (using SpatialFrame.GravityMps2)           │
  └──────────────────────────────┬─────────────────────────────────────────┘
                                 │ binds ActiveCtx (+ optional PortalPreviewCtx)
                                 ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │           PROCESS-WIDE SHARED RENDERER & CACHE LAYER (1× total)        │
  │  VulkanWorldRenderSequence (REUSED — single atmosphere/cloud/fog pipe) │
  │   • SkyViewLutPool[K]  (K × 596 KiB RGBA32F; Active + Portal previews) │
  │   • EnvUniformRing[K]  (K × ~2.4 KiB: Sky + Cloud + Fog + Celestial)   │
  │   • PlanetaryCloudNoiseBuffer (10.30 MiB — SHARED across all worlds)   │
  │   • LunarSurfaceAtlasBuffer   ( 3.00 MiB — SHARED across all worlds)   │
  │   • RawCatalogStarBuffer      (SHARED across all worlds)               │
  │   • SharedAccelerationRepository (.cwbvh8/.fslh — SHARED across worlds)│
  │   • PortalPairBuffer[0..7] carries TargetEnvSlotIndex (replaces 2-rgb!)│
  └────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Proposed Core Data Structures & Ownership

1. **`AtmosphericCompositionSpec`** *(new, owned by `WorldEnvironmentDefinition`)*:
   - `LinearRGB RayleighScatterAtDatum` (`[1/m]`, default Earth `{5.802e-6, 13.558e-6, 33.1e-6}`)
   - `float MieScatterAtDatum`, `float MieExtinctionAtDatum` (`[1/m]`)
   - `LinearRGB MieAbsorptionTint` (wavelength-selective dust albedo for Mars/Alien worlds)
   - `LinearRGB OzonePeakAbsorption` (`[1/m]`), `float OzoneLayerAltitudeM`, `float OzoneLayerHalfWidthM`
2. **`WorldMediumMode`** *(new enum)*: `Vacuum`, `PlanetaryAtmo`, `UnderwaterOptical`, `CloudSea` — prevents forcing Moon vacuum or Underwater Reef through Earth's Rayleigh/Mie sky dome.
3. **`WorldSpatialFrameSpec`** *(new, owned by `WorldEnvironmentDefinition`)*:
   - `uint64_t WorldOriginId`, `double GravityMps2`, `Axis3D UpAxisLocal`, `double HorizontalSpanM`, `double VerticalFloorM`, `double VerticalCeilingM`.
4. **`UnderwaterOpticalSpec`** *(new, active only when `MediumMode == UnderwaterOptical`)*:
   - `float WaterSurfaceZM`, `LinearRGB WaterAbsorptionPerM` (`[1/m]` Beer-Lambert RGB), `float ScatterAlbedo`, `float SurfaceIor` (`1.333f` for Snell's window), `float CausticsIntensity`.
5. **`WorldEnvironmentDefinition`** *(immutable persistent asset, `1,232 B` base + heap vectors in prototype)*:
   - Reuses `Frontier::GeometricRaster::WorldAtmosphereConfiguration` verbatim (zero duplicate sun/cloud/fog/moon/star structs!).
   - Carries `WorldId`, `Name`, `Revision`, `ContentHash64` (64-bit FNV-1a digest over all environment fields).
6. **`RuntimeWorldContext`** *(mutable transient runtime instance, `1,088 B` base)*:
   - `const WorldEnvironmentDefinition* SourceDef` (read-only pointer for deterministic reset/restore).
   - `WorldAtmosphereConfiguration LiveEnv` (runtime copy absorbing `SimulationSeconds`, dynamic weather, day-cycle progression).
   - `World::WorldInstanceRegister` + `World::WorldSceneSyncAdapter` (one per resident world so multiple worlds can tick independently on the server!).
   - `uint32_t SkyLutPoolSlot` (index into `SkyViewLutPool`).
   - `uint32_t PlayerOccupancy`, `uint32_t AuthoritativeLeases`, `uint64_t RetireAfterGpuTick`, `uint64_t GraceUntilTick`.
   - Separate `PurgeWorldInstancesOnly()` vs `PurgeAllCaches()` contract for `SurfelGiRasterization`.

### 4.3 Coordinate Systems, Physical Distances & Astronomical Precision

| Concern | Recommended Representation | Why (Verified Evidence) |
| --- | --- | --- |
| **World-local coordinates** | Each modular world has its **own local origin `(0, 0, 0)`** in right-handed Z-up meters (`1.0 unit = 1.0 m`). | Eliminates the `Lobby4` hack of placing World B at `Y = -680 m`. Measured error at `0 m` is `2.98e-8 m` (`f32`) / `5.55e-17 m` (`f64`). |
| **Large worlds (>10 km span)** | Reuse existing `WorldPartition::SectorCoordinate` (`int32_t` 256 m sectors + `float` local, `24 B`, range `±549,755 km`) and `DifferentialWorldEncoder` (`0.015 mm` 24-bit local step). Keep GPU camera-relative positions in `float32`. | At `100 km`, raw `float32` portal round-trip error already hits `3.52 mm`; at `1,000 km`, `3.48 cm`; at `6,360 km`, `16.7 cm` (Test 5). |
| **Portal frame transforms** | Proper-rotation rigid map `SO(3) + t` computed in **`double` intermediate precision** (`(U,V,W) → (-U,+V,-W)`, `det = +1`, **zero scaling**), preserving metric lengths across worlds. Transform position, orientation quaternion, linear velocity, and angular velocity. | Double-precision round-trip error at `6,360 km` is `8.08e-11 m` (`0.08 nm`). No arbitrary world scaling preserves physics/vehicle dimensions. |
| **Local gravity differences** | Gravity is a property of `WorldSpatialFrameSpec.GravityMps2` (applied per-world in physics). When straddling a portal, use `VehicleDynamicsSolver`'s existing exposed-mass/wheel-side blending (`PortalEndpointPose.GravityScale` replaced/derived from `Dst.GravityMps2 / Src.GravityMps2`). | Preserves physical units (`m/s²`): Earth `9.80665`, Mars `3.72076`, Moon `1.62`. |
| **Planetary dimensions** | Store all planetary radii, atmosphere thicknesses, scale heights, cloud altitudes, and fog distances in explicit meters (`float`/`double`), and **remove silent clamps** (`≥ 500 km`, `≥ 10 km`, `≥ 500 m`, `≥ 200 m`) in `AtmosphericSkySequence.cpp:350–358` and `SkyViewTransmittanceCompute.slang:116–117`. | Test 4 proved a `R = 25 km, H = 500 m` asteroid currently renders identically to `R = 500 km, H = 10 km` (20× distortion). |
| **Astronomical distances (Sun, stars, moons)** | Keep **directional unit vectors + angular diameter (deg) + physical irradiance (`W/m²` or radiance)** — **never** place a sun at `149.6M km` inside world float32 coordinates. | Measured float32 ULP spacing at `1 AU` (`1.496e11 m`) is **`16,384.0 m` (16.4 km per representable step!)**. Frontier's `CelestialEphemerisSolver` already solves sun directions cleanly as unit vectors. |
| **Cloud / observer altitude** | Express `CloudFloorMeters`, `LayerThicknessMeters`, `DeckCeilingMeters`, and `ObserverAltitudeMeters` relative to the world's local datum. Remove `max(5u, lround(ObserverAltitudeMeters))` integer quantization in `VulkanWorldRenderSequence.cpp:8425–8427` (pass float meters!). | Supports worlds situated *above* cloud decks (Cloud World: `alt = 4,200 m`, deck `1,200–2,800 m`) as well as *below* them (`alt = 100 m`) with smooth altitude transitions. |

### 4.4 How the Renderer Obtains Active & Portal-Preview Environments

1. **Active World:** Renderer reads `ActiveCtx->LiveEnv`, `ActiveCtx->SourceDef->MediumMode`, `ActiveCtx->SourceDef->Composition`, and `ActiveCtx->SkyLutPoolSlot` — **zero partial copying** through `WorldSceneSyncAdapter`!
2. **Portal Preview (replacing 2-color `EvaluatePortalWorldSkyDome`):**
   - Extend `GpuPortalPair544` (or replace unused padding/sky gradient words) with `uint32_t TargetEnvSlotIndex` pointing into `SkyViewLutPool[]` and `EnvUniformRing[]`.
   - When a ray crosses a portal (`TracePrimaryWithPortals`), the shader switches its environment sampling handle from `ActiveEnvSlot` to `TargetEnvSlotIndex` — sampling the destination world's **actual** SkyView LUT, sun disc, stars, moons, and fog/underwater parameters!
   - When the destination world is `Vacuum`, `SkyLutPoolSlot` is omitted (`UINT32_MAX`) and the shader renders clean black space + starfield + crisp un-scattered sun/moons.
   - When the destination world is `UnderwaterOptical`, the shader dispatches the underwater Beer-Lambert + Snell's window + caustics path instead of Earth Rayleigh scattering.
3. **Environmental Isolation Guarantee:** Switching worlds swaps the active `RuntimeWorldContext*` and `ActiveEnvSlot` atomically. No previous-world field is ever left behind to be partially overwritten. On `WorldInstanceRegister`, each world owns its own registers (with new SoA registers recommended for `Fog`, `Stars`, `Wind`, `LocalFog`, `LocalCloud`, `LensFlare` if runtime per-entity editing is needed in Shipping).

### 4.5 Portal Transition Lifecycle (Client vs. Authoritative Server)

**Client Lifecycle (`1 Active + 1 Prefetch`, strict `≤ 2` full contexts + optional preview LUT slots):**
1. **`IdleInActiveWorld`**: Player in World A; only World A context is active (plus lightweight `596 KiB` preview LUTs for immediately visible portals).
2. **`PrefetchingTarget`**: Approaching portal `A → B` triggers async load of World B's geometry/BVH/context from disk/RAM cache (`SharedAccelerationRepository` hits stay warm!) and dispatches World B's SkyView/Transmittance/MultiScatter LUT build into a pooled slot — **off the frame-swap critical path**.
3. **`AtomicWorldSwap`**: Crossing the portal plane executes a **one-frame atomic pointer swap** (`ActiveCtx = WorldB`, `RetiringCtx = WorldA`), transforms player/vehicle state via double-precision rigid map, and applies World B's `WorldSpatialFrameSpec.GravityMps2`. Runs `WorldSurfelWarmupProfile` (e.g., 2 pre-swap + 6 deferred bounces).
4. **`DeferredReclaimPrevious`**: World A remains queued until `CompletedGpuTimelineTick >= RetireAfterGpuTick` (never `vkDeviceWaitIdle()` mid-frame), then its world-only resources and `SkyLutPoolSlot` return to the pool via `PurgeWorldInstancesOnly()`. Process-wide shared assets (`10.3 MiB` cloud noise, `3.0 MiB` moon atlas, shared vehicle `.cwbvh8`/`.fslh`) stay resident.

**Server-Side Multiplayer Lifecycle (Arbitrary Portal Graph, Occupancy + Leases):**
- Server **does NOT** use the client's `≤ 2` cap. It retains a `RuntimeWorldContext` for every world where:
  ```text
  MustRetain(W) := (W.PlayerOccupancy > 0) || (W.AuthoritativeLeases > 0)
  ```
- **Portal Traversal (`Player P: A → B`):**
  1. Validate graph edge `CanTraverse(A, B)` (arbitrary graph, not a linear sequence).
  2. Ensure World B is loaded (`LoadOrGetContext(B)` from immutable `WorldEnvironmentDefinition`).
  3. Atomically decrement `A.PlayerOccupancy`, increment `B.PlayerOccupancy`, update `P.WorldId = B`.
  4. Send world-scoped `SwapDirective` packet (extending `FPT1` wire format with `uint64_t` `WorldId`, portal frame id, revision, and CRC32C) **only to player `P`** (other players remaining in `A` keep receiving `A` state undisturbed!).
  5. Tag all replicated entity snapshots (`DifferentialWorldEncoder`) with `WorldId` so clients never receive kinematics from unvisited worlds.
- **Safe Reclamation:** When `A.PlayerOccupancy == 0 && A.AuthoritativeLeases == 0`, mark `A.PendingReclaim = true` and set `GraceUntilTick = Now + GraceTicks` (prevents load/unload thrashing when players bounce back and forth across a portal). Reclaim only after **both** grace window expires **and** GPU timeline fence retires (on headless servers without Vulkan, GPU tick is immediately satisfied).

---

## 5. Micro-Test Suite & Measured Results

### 5.1 Test Setup & Reproducibility

- **Source:** `Experimental/Research/ModularWorldEnvMicroTest/ModularWorldEnvMicroTest.cpp`
- **Structured Output:** `Experimental/Research/ModularWorldEnvMicroTest/results.json`
- **Compiler:** `g++ -std=c++20 -O2` (Linux x86-64 sandbox, headless — no Vulkan GPU).
- **Linked Engine Files (unmodified from `origin/arena/f00e340e-frontier`):**
  - `Engine/World/PortalProjection.cpp`
  - `Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.cpp`
  - `Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.cpp`
  - `Engine/GeometricRaster/Atmosphere/VolumetricFogSequence.cpp`
  - `Engine/GeometricRaster/Atmosphere/AtmosphericWindSolver.cpp`
  - `Engine/ColourSpace/TransferFunction.cpp`
  - `Engine/WorldPartition/{WorldBundleTransition,RegionReplication,WorldPartitionDivision,RegionCatalogue}.cpp`
  - *(Link-only no-op stubs in `/tmp/cloud_link_stubs.cpp` for two uncalled functions `EvaluateOrbitalPlanetClouds` & `ApplyCloudCategoryPreset` because generated header `PlanetaryCloudGenerated.hpp` is not in the git tree.)*
- **Reproduce command:**
  ```bash
  g++ -std=c++20 -O2 -I/tmp/frontier_ref \
    Experimental/Research/ModularWorldEnvMicroTest/ModularWorldEnvMicroTest.cpp \
    /tmp/cloud_link_stubs.cpp \
    /tmp/frontier_ref/Engine/ColourSpace/TransferFunction.cpp \
    /tmp/frontier_ref/Engine/World/PortalProjection.cpp \
    /tmp/frontier_ref/Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.cpp \
    /tmp/frontier_ref/Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.cpp \
    /tmp/frontier_ref/Engine/GeometricRaster/Atmosphere/VolumetricFogSequence.cpp \
    /tmp/frontier_ref/Engine/GeometricRaster/Atmosphere/AtmosphericWindSolver.cpp \
    /tmp/frontier_ref/Engine/WorldPartition/WorldBundleTransition.cpp \
    /tmp/frontier_ref/Engine/WorldPartition/RegionReplication.cpp \
    /tmp/frontier_ref/Engine/WorldPartition/WorldPartitionDivision.cpp \
    /tmp/frontier_ref/Engine/WorldPartition/RegionCatalogue.cpp \
    -o /tmp/modular_world_microtest && /tmp/modular_world_microtest
  ```
- **Existing validation baseline also executed:** `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp` → **`59 PASSED / 0 FAILED`** (peak resident `2`, shared cache hits `6` / misses `3`, purges `2`, wire packet `40 B`).

### 5.2 Measured Results (`83 PASSED / 0 FAILED`)

#### Test 1 — Independent Environments
6 completely distinct worlds (`Earth`, `Mars`, `Moon`, `UnderwaterReef`, `CloudWorld`, `AlienPlanet`) produced 6 unique 64-bit FNV-1a digests and retained exact configurations across 12 repeated cross-world switches.

#### Test 2 — Environmental Isolation (Leak Audit)
| Transition | Baseline (`WorldSceneSyncAdapter` partial sync) | Proposed Hybrid (full context swap) |
| --- | :---: | :---: |
| `Earth → Mars` | **11 / 11** categories leaked | **0 / 11** |
| `Earth → Moon` | **11 / 11** categories leaked | **0 / 11** |
| `Earth → Underwater` | **10 / 11** categories leaked | **0 / 11** |

*(11 audited categories: Medium details, Solar details, Moon preset/atmo/tint, Stars, Cloud deck details, LocalClouds, Height/Aerial Fog, LocalFogs, GodRays, LensFlare, SimulationSeconds.)*

#### Test 3 — World Restoration
Cycle `Earth → Mars → Earth → Mars → Earth` with full unload & reload between every transition (`5` total loads, `4` total reclaims): recovered **exact bit-for-bit 64-bit digest** of both Earth and Mars every time.

#### Test 4 — Different World Dimensions & Physical Scales
| Measurement (real `AtmosphericSkySequence` & `VolumetricFogSequence`) | Measured Value |
| --- | --- |
| Earth solar transmittance RGB / zenith luminance | `(0.8997, 0.7811, 0.6349)` / `0.0487` |
| Mars (with *current* hardcoded Earth β) transmittance RGB / zenith luminance | `(0.7468, 0.7269, 0.6789)` / `0.0055` *(still blue-absorbed > red!)* |
| Small asteroid (`R=25 km, H=500 m, H_R=100 m, H_M=50 m`) | **Identical** to `R=500 km, H=10 km, H_R=500 m, H_M=200 m` (zenith lum `0.0033`) — confirms silent clamp! |
| Cloud World horizon blue (`alt = 4,200 m` above deck vs `100 m` below) | `0.4581` vs `0.3291` |
| 2% visibility distance (`ComputeTwoPercentVisibilityRangeMeters`) | Earth `2,511.6 m` · Mars `876.6 m` · Underwater `80.4 m` |
| Beer-Lambert underwater `24 m` depth (`σ = {0.45, 0.065, 0.025}/m`) | Red `< 0.1%`, Blue `> 40%` (unit check) |

#### Test 5 — Coordinate Precision (`PortalProjection.cpp` float32 vs. `double` frame)
| Origin Magnitude (m) | `f32` 1× Round-Trip (m) | `f32` 100× Bounce (m) | `f64` 1× Round-Trip (m) | `f64` 100× Bounce (m) |
| ---: | ---: | ---: | ---: | ---: |
| `0` | `2.98e-8` | `2.98e-8` | `5.55e-17` | `5.55e-17` |
| `100` | `1.11e-6` | `1.11e-6` | `1.96e-15` | `1.96e-15` |
| `680` *(Lobby 4)* | `1.51e-5` | `1.51e-5` | `4.28e-14` | `4.28e-14` |
| `10,000` | `4.64e-4` | `4.64e-4` | `3.61e-13` | `3.61e-13` |
| `100,000` | `3.52e-3` | `3.52e-3` | `5.20e-12` | `5.20e-12` |
| `1,000,000` | `3.48e-2` | `3.48e-2` | `5.08e-11` | `5.08e-11` |
| `6,360,000` *(Earth R)* | `1.67e-1` | `1.67e-1` | `8.08e-11` | `8.08e-11` |
| `149,597,870,700` *(1 AU)* | `1.80e+0` | `1.80e+0` | `1.43e-5` | `1.43e-5` |

- **Float32 ULP spacing at `1 AU` (`1.496e11 m`):** **`16,384.0 m`** (catastrophic quantization — confirms celestial bodies must be directional unit vectors, never world-space coordinates).
- **`SectorCoordinate` 24-bit local step (within 256 m cell):** **`0.01526 mm`**.
- *(Note on 100× column: For the tested point, the round-trip map snapped to an idempotent float lattice fixed point so 100× matched 1×; non-fixed points/velocities still suffer worst-case rounding proportional to the `1×` magnitude.)*

#### Test 6 — Arbitrary 6-World Graph & Server Occupancy
- Rejected invalid direct jump `Moon ↔ Underwater` (no portal edge).
- 3 players started in `Earth`; `P101 → Mars` and `P102 → Moon` kept `Earth` live alongside `Mars` and `Moon` (`3` concurrent worlds).
- After `P103 → Underwater`, `Earth` occupancy reached `0` but remained pinned by an active authoritative simulation lease.
- After lease release, `Earth` refused premature reclamation before grace window expiry **and** before GPU timeline fence retirement, then reclaimed cleanly once both elapsed.
- `P101` traversed `Mars → CloudWorld → Alien → Earth`, reloading `Earth` with its exact original digest.
- Server peak resident = `6` (loads = `7`, reclaims = `1`, LUT pool high-water = `6`). Client (`PortalTransitionSequence`) peak resident = `2` (strict `≤ 2` budget).

#### Test 7 — Performance & Memory Measurements (CPU `std::chrono::steady_clock`)

> **Important Distinction:** All timings below are **measured CPU timings** in this headless Linux sandbox. GPU Vulkan compute dispatch times (`TransmittanceLutCompute`, `MultiScatterLutCompute`, `SkyViewTransmittanceCompute`) were **[NOT RUN]**.

| Operation | Median (µs) | p95 (µs) | Mean (µs) | Iterations |
| --- | ---: | ---: | ---: | ---: |
| Baseline partial sync (`WorldSceneSyncAdapter` sim) | `0.027` | `0.044` | `0.030` | 10,000 |
| Approach A — full deep copy (`WorldAtmosphereConfiguration`) | `0.040` | `0.049` | `0.044` | 10,000 |
| Approach B — context pointer swap | `0.023` | `0.024` | `0.025` | 10,000 |
| **Approach C — Hybrid swap + LUT slot bind** | **`0.023`** | **`0.024`** | **`0.025`** | 10,000 |
| `WorldBundleTransition` full cycle (`Prefetch→Swap→Reclaim`) | `0.060` | `0.072` | `0.067` | 10,000 |
| **Real `AtmosphericSkySequence` CPU cold LUT rebuild** | **`188,837.153`** (`188.8 ms`) | **`212,049.619`** (`212.0 ms`) | `191,836.310` | 20 |
| **Real `AtmosphericSkySequence` CPU sun-only update** | **`92,046.572`** (`92.0 ms`) | **`121,501.665`** (`121.5 ms`) | `94,307.988` | 40 |
| **Pooled SkyLUT cache hit + sample (Approach C)** | **`0.120`** | **`0.130`** | `0.132` | 10,000 |

**Key takeaway:** Environment struct swapping is essentially free (`~23 ns`). The **real** transition stall risk is **rebuilding atmospheric LUTs synchronously** (`188.8 ms` cold on CPU, ~11 frames at 60 fps!). Pooling LUT slots eliminates 100% of repeat rebuilds on portal preview and world revisits (`0.120 µs` hit).

#### Exact Memory Footprint (`sizeof()` & Derived GPU Buffers)
| Structure / Buffer | Size | Scope | Source |
| --- | ---: | --- | --- |
| `WorldBundleDescriptor` | `272 B` | Current stub | Measured `sizeof()` |
| `WorldAtmosphereBundle` | `48 B` | Current stub | Measured `sizeof()` |
| `PortalPairSpecification` | `288 B` (+heap poly) | Existing | Measured `sizeof()` |
| `WorldAtmosphereConfiguration` | `1,024 B` (+heap vols) | Existing | Measured `sizeof()` |
| `WorldEnvironmentDefinition` | `1,232 B` (+heap vols) | Proposed | Measured `sizeof()` |
| `RuntimeWorldContext` | `1,088 B` | Proposed | Measured `sizeof()` |
| `RegionToken` / `SectorCoordinate` | `8 B` / `24 B` | Existing | Measured `sizeof()` |
| `AtmosphericSkyViewLutBuffer` (RGBA32F) | **`610,304 B` (`596.0 KiB`)** | **Per pooled slot** | Derived from `VulkanWorldRenderSequence.cpp:744` |
| Env uniform blocks (`Sky+Cloud+Fog+Cel`) | **`~2.4 KiB`** | Per pooled slot | `sizeof` asserts in `VulkanWorldRenderSequence.cpp:81,109,131,8429` |
| `PlanetaryCloudNoiseBuffer` | **`10,801,736 B` (`10.30 MiB`)** | **Shared (1× process)** | Derived from `CloudNoiseVolume.h:22–30` |
| `LunarSurfaceAtlasBuffer` | **`3,145,728 B` (`3.00 MiB`)** | **Shared (1× process)** | Derived from `LunarStarfieldSequence.h:119–121` |

*(For 4 pooled LUT slots — e.g., Active + Prefetch + 2 visible portal previews — total extra VRAM is only **~2.33 MiB**!)*

---

## 6. Known Limitations & Features Requiring Additional Work

1. **No live Vulkan GPU measurements yet:** This sandbox is headless Linux without Vulkan ICD/hardware; GPU LUT dispatch times, multi-slot descriptor binding overhead, and portal-view shader divergence must be benchmarked on target Windows/Vulkan GPUs.
2. **Underwater optics requires dedicated shaders:** `WorldMediumMode::UnderwaterOptical` cannot rely on `HeightFog` + `AtmosphereEnabled`. True Beer-Lambert spectral extinction, Snell's window total-internal-reflection disc, and projected animated wave caustics need dedicated shader passes.
3. **Non-Earth atmospheric chemistry requires shader & CPU parameterization:** Both `AtmosphericSkySequence.cpp` and `SkyViewTransmittanceCompute.slang` must replace hardcoded Earth `Rayleigh`/`Mie`/`Ozone` constants with `AtmosphericCompositionSpec` uniforms (and remove the `500 km / 10 km / 500 m / 200 m` clamps).
4. **Full recursive portal geometry previews:** Sampling `SkyViewLutPool[TargetEnvSlotIndex]` solves sky/atmosphere/sun previews through portals cleanly, but seeing Destination World B's **geometry & clouds** from World A's local frame requires either rendering World B's TLAS/BVH pointer per portal endpoint (separate acceleration structure per world) or a secondary offscreen portal camera render target.
5. **Serialization format upgrade:** `.WorldSpace` / new `.WorldEnv` TOML/binary codecs must serialize the full `WorldAtmosphereConfiguration`, `AtmosphericCompositionSpec`, `WorldMediumMode`, `WorldSpatialFrameSpec`, and `UnderwaterOpticalSpec`.
6. **Missing SoA registers for non-primary env categories:** If Shipping runtime needs per-entity dynamic editing of fog, stars, wind, or lens flare, add corresponding registers to `WorldInstanceRegister` (or route them directly through `RuntimeWorldContext::LiveEnv`).
7. **Surfel GI cache split:** `SurfelGiRasterization::PurgeSceneResidency()` still needs the split into `PurgeWorldInstancesOnly()` vs `PurgeAllCaches()`.

---

## 7. Recommended Implementation Sequence (For Future Approval)

**Do not start until reviewed & approved.** Suggested incremental, reversible phases:

1. **Phase 1 — Persistent Environment Definition & Codec:** Introduce `WorldEnvironmentDefinition`, `AtmosphericCompositionSpec`, `WorldMediumMode`, `WorldSpatialFrameSpec`, and `UnderwaterOpticalSpec` wrapping existing `WorldAtmosphereConfiguration`. Add `.WorldEnv` / `.WorldSpace` serialization and round-trip unit tests.
2. **Phase 2 — Parameterize Atmosphere Solvers:** Replace hardcoded Earth Rayleigh/Mie/Ozone constants in `AtmosphericSkySequence.cpp` and `SkyViewTransmittanceCompute.slang` with `AtmosphericCompositionSpec`; remove/relax planet-radius, thickness, scale-height, and `max(5u, alt)` integer clamps. Verify Earth regression parity visually and numerically.
3. **Phase 3 — GPU `SkyViewLutPool` & Portal Slot Binding:** Upgrade `VulkanWorldRenderSequence` from 1 global `AtmosphericSkyViewLutBuffer` to a small pooled array (`K = 4–8` × `596 KiB`), pass `TargetEnvSlotIndex` through `GpuPortalPair544`, and replace `EvaluatePortalWorldSkyDome()` + `PortalPairBuffer[0]` distance checks in `WorldViewportRadiometricCompute.slang`.
4. **Phase 4 — `RuntimeWorldContext` & Hybrid Lifecycle Host:** Refactor `RuntimeWorldHost` to manage pooled `RuntimeWorldContext`s, integrate the generalized `PortalGraph` + occupancy/lease/grace reclamation (replacing `WorldBundleTransition`'s hardcoded 3-world lineup and fixed 32-slot array), and split `SurfelGiRasterization::PurgeSceneResidency()` into world-only vs full teardown.
5. **Phase 5 — `double`-Precision Portal Frame Transport & Per-World Gravity:** Upgrade `PortalProjection` endpoint math to `double` intermediate precision with local-frame separation and explicit `GravityMps2` transfer (removing Lobby 4's `Y = -680 m` co-location).
6. **Phase 6 — Networking & Server World Isolation:** Tag `DifferentialWorldEncoder` streams and `FPT1` swap directives with `uint64_t WorldId`, routing state strictly to peers occupying each world.
7. **Phase 7 — Dedicated Underwater Optical Pass:** Implement Beer-Lambert spectral absorption, Snell's window refraction, and animated caustics for `WorldMediumMode::UnderwaterOptical` (replacing `Lobby8`'s height-fog workaround).
8. **Phase 8 — Live GPU & Multiplayer Profiling:** Measure Vulkan LUT dispatch cost, portal transition frame-time spikes, VRAM under 4–8 pooled worlds, and multi-client soak tests on Windows/MSVC target hardware.

---

*Research complete. Zero production files were modified. Ready for architecture review before any implementation begins.*
