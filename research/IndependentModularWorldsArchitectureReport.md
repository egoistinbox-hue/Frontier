# Research & Architecture Report: Independent Modular Worlds, Portal Transitions, and Per-World Environments

**Repository Audited:** `https://github.com/SultanAladin/Frontier`
**Audited Branch:** `arena/f00e340e-frontier` @ commit `d86aa067b81a873ce3d4af1c4749e32dd02733c5`
**Workspace Repo Note:** This session's workspace checkout (`/home/user/Frontier`) is `egoistinbox-hue/Frontier` (`arena/c228be2c-frontier` @ `84d1ef904e809bbaa18fde26ebdd87abe477d802`), which contains only `README.md` and two zip archives. To inspect the requested branch without modifying git state or switching branches, `SultanAladin/Frontier` (`arena/f00e340e-frontier`) was shallow-cloned read-only to `/tmp/frontier-ref`. **Zero production engine files were modified.**
**Task Status:** Research, architecture design, and isolated CPU micro-testing complete. Stopping before production implementation as requested.
**Verification Domain:** CPU-only C++20 compilation and execution linked directly against unmodified `SultanAladin/Frontier` translation units, plus static source inspection and analytical memory calculations derived from engine constants. **No live Vulkan GPU rendering, frame-time, or dedicated-network socket tests were executed in this Linux sandbox.**

---

## Executive Summary

Frontier already owns a substantial, reusable environment and portal foundation:

- **Physical atmosphere & celestial stack** under `Engine/GeometricRaster/Atmosphere/` and `Engine/Shaders/Atmosphere/` (Bruneton/Hillaire transmittance, multi-scatter, and SkyView LUTs; Neckel & Labs solar disc + ephemeris; 12 volumetric cloud formations + local cloud volumes; height fog, spectral aerial perspective, local fog volumes, and god rays; 6 moon slots with 2K surface atlas; 1,640-star J2000 catalog; lens flare atlas).
- **Exact 2D planar portal projection & physics straddling** under `Engine/World/PortalProjection.{h,cpp}`, `Engine/Shaders/GeometricRaster/WorldViewportRadiometricCompute.slang`, `VehicleDynamicsSolver.cpp`, and `WorldPhysicsExchange.cpp`.

**However, true independent modular worlds with isolated per-world environments do NOT exist yet.** On `arena/f00e340e-frontier`, four disconnected pieces masquerade as world switching:

1. `WorldBundleTransition.{h,cpp}` (`PortalTransitionSequence`) is an **isolated metadata-pointer prototype** with zero callers outside `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp`. It holds no scenes, no GPU resources, no occupancy refcounts, hard-codes a 3-world cycle (`1 -> 13 -> 101 -> 1`), and carries only 48 B of atmosphere and 20 B of cloud floats.
2. The live playable portal in `Lobby4TrainingGroundLevel.cpp:295-343` puts **"World B · Sunset Proving Deck" inside the same `WorldSceneSpecification`** at `Y = -680 m` in single-precision `float`. Portal preview rendering uses a **2-color vertical gradient + smoothstep sun dot** (`EvaluatePortalWorldSkyDome`), and surface shading decides "World B" by Euclidean distance to `PortalPairBuffer[0]` only.
3. The live GPU renderer owns **one global `AtmosphericSkyViewLutBuffer` (596 KiB)**, hard-codes **Earth's Rayleigh/Mie/Ozone constants and layer altitudes** in both CPU and 5 Slang shaders, clamps planetary radius to `>= 500 km` and cloud floor to `>= 50 m`, and calls `PurgeSceneResidencyForLevelSwitch()` (full `WaitQueueIdleSafe()` + clearing shared caches) on every level switch.
4. World serialization and runtime loading **drop most environment data**: `VolumetricSpaceCodec.cpp` omits `Solar`, `Moons[1..5]`, `AerialFog`, `LocalFogs`, `GodRays`, `LocalClouds`, `LensFlare`, and most cloud/star/wind parameters; `RuntimeWorldHost::LoadWorldSpaceFile()` ignores `EnvironmentVolumetricPath`, `SolarPhotometryPath`, sky flags, and `Portals`; and `WorldSceneSyncAdapter::SynchronizeAtmosphereToScene()` reads index `[0]` only and drops `SolarIntensityMultiplier`, `AngularDiameterDegrees`, `SkyTint`, `PlanetRadiusMeters`, fog, stars, wind, and lens flare.

**Recommended Architecture:** **Approach C — Hybrid Architecture** (Immutable `WorldEnvironmentAsset` owned by `WorldDefinition` + isolated per-loaded-world `WorldRuntimeContext` + shared process-wide GPU atlas & asset cache + pooled 596 KiB `SkyLutSlotPool` + `double`-precision world-local `SE(3)` portal graph + reference-counted `WorldInstanceManager` with distinct client `1+1` and server `N`-occupied-worlds policies). It reuses the existing atmosphere, cloud, fog, celestial, and portal subsystems with **no second atmosphere renderer**, cuts unshared 6-context atmosphere atlas memory from **92.60 MiB to 17.18 MiB** (4 LUT slots, analytical), eliminates **~146.7 ms median CPU LUT re-bake** (or GPU LUT invalidation) on cached portal previews/revisits, guarantees zero cross-world bleed, and prevents unsafe server unloading.

---

## 1. Evidence Classification

Every statement in this report falls into one of four explicit categories:

| Tag | Meaning |
| --- | --- |
| **[Verified Source]** | Confirmed by reading the exact file and line range in `SultanAladin/Frontier` (`arena/f00e340e-frontier` @ `d86aa06`). |
| **[Measured CPU]** | Executed in this sandbox via `g++ 12.2.0 -std=c++20 -O2` linked against unmodified reference `.cpp` modules. |
| **[Analytical]** | Computed directly from verified struct sizes / shader buffer constants (not profiled on a live Vulkan GPU). |
| **[Proposed]** | Part of the recommended architecture design; **not** implemented in production code. |

---

## 2. Existing Implementation Audit

### 2.1 Component-by-Component Status Matrix

| Subsystem / File | Status on `arena/f00e340e-frontier` | Exact Role & Key Findings |
| --- | --- | --- |
| `Engine/WorldPartition/WorldBundleTransition.{h,cpp}` | **Isolated Prototype** [Verified Source] | Defines `WorldAtmosphereBundle` (`48 B`), `WorldCloudBundle` (`20 B`), `WorldParticleAudioBundle`, `WorldSurfelWarmupProfile`, `WorldBundleDescriptor`, `SharedAssetRetentionTable`, `PortalTransitionSequence`, and 40 B `FPT1` CRC32C codec. **Zero includes anywhere in `Engine/` or `Projects/`**; referenced only by `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp`. |
| `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp` | **Metadata-Only Test** [Verified Source] [Measured CPU] | Runs `59 PASSED / 0 FAILED` (re-run this session). Tests pointer reassignment into `Directory`, 40 B packet encode/decode, and CRC rejection. Does **not** load geometry, allocate GPU resources, switch `WorldSceneSpecification`, or verify renderer state. |
| `Engine/WorldPartition/RegionCatalogue.{h,cpp}`, `RegionIdentity.h` | **Single-World Region Metadata** [Verified Source] | Defines `RegionPresetSpecification` (including `InvertedCeilingEnabled` on line 59) and `RegionEnvironmentProfile` (`4` floats: `SunAzimuthDegrees`, `SunElevationDegrees`, `CeilingHeightMeters`, `WindAzimuthDegrees` at `RegionIdentity.h:178-186`). `RegionPortalLink` (`RegionIdentity.h:200-208`) links regions inside *one shared world* without independent coordinate frames or complete environment assets. |
| `Engine/WorldPartition/RegionReplication.{h,cpp}` | **Single-Division Delta Replication** [Verified Source] | Castagnoli CRC32C framed packets (`GenesisManifest`, incremental deltas with AOI filter, `AlignmentDigest`, `SingleRegionResync`) operating on a single `WorldPartitionDivision`. No per-world occupancy/session map or multi-world server routing. |
| `Engine/World/PortalProjection.{h,cpp}` | **Live (Single-Scene `float32`)** [Verified Source] | Supports 5 aperture shapes (`Rectangle`, `Circle`, `Hexagon`, `RegularPolygon`, `CustomCutout` up to 32 verts). Pure proper-rotation rigid transport `(U, V, W) -> (-U, +V, -W)` (`det = +1`) in `float` (`PortalProjection.cpp:85-110`). `PortalEndpointPose` (`PortalProjection.h:41-55`) stores only `SkyUpperRgb`, `SkyLowerRgb`, `SunDirectionWorld`, `SunRadianceRgb`, `SurfaceFrictionMultiplier`, `GravityScale`, and `uint32_t WorldRegionOrdinal`. |
| `Projects/AutoSpace/Source/Levels/Lobby4TrainingGroundLevel.cpp:295-360` | **Live Single-Scene Portal Demo** [Verified Source] | Places `"world-b-sunset-deck"` inside the **same** `WorldSceneSpecification` at `{ 0, -680, 0 } m`. Sets `HeroPortal.Entry` at `{ 11.5, 0, 1.56 }` and `HeroPortal.Exit` at `{ 0, -680, 1.56 }` with manual RGB sky hints and `GravityScale = 0.82f`. |
| `Projects/AutoSpace/Source/Gameplay/LobbyLifecycle.cpp:53-120, 1430-1560` | **Live Vehicle Straddle & Full Teardown** [Verified Source] | Evaluates `EvaluateVehiclePortalOverlap` for chassis + 4-wheel clone split clipping. `ClearLobbyObjects()` tears down physics, tyre fluid, vehicle rig, `WorldRegister`, `WorldScene`, `GeometryAssets`, and `CameraPresets` synchronously — no shared-asset retention across switches. |
| `Engine/SimulationSpace/PhysicsSpace/VehicleDynamicsSolver.cpp:3925-3955` & `WorldPhysicsExchange.cpp:1526-1555` | **Live Split-Portal Physics** [Verified Source] | Blends `GravityScale` across straddling exposed fractions (`Src.GravityScale * ExposedFractionSrc + Dst.GravityScale * ExposedFractionDst`) and applies differential gravity torque. Still assumes **one** physics world with `ActivePortals` in `float32`. |
| `Engine/Lifecycle/RuntimeWorldHost.{h,cpp}` | **Partial Shipping Host** [Verified Source] | Loads placements and luminaires from `.WorldSpace` (`LoadWorldSpaceFile`, lines 89-160). **Ignores** `EnvironmentVolumetricPath`, `SolarPhotometryPath`, `SkyRadiance`, sky/cloud booleans, and **`Model.Portals`**. `MountCookedInstanceModel` (lines 200-235) creates `Solar`, `Lunar`, `Atmosphere`, and `Cloud` instances with default structs, keeping only `VisibilityEnabled` and `TickEnabled`. |
| `Engine/World/WorldSceneSyncAdapter.{h,cpp}` | **Partial SoA Sync Bridge** [Verified Source] | Streams rebuilt transforms in `O(rebuilt)`. `SynchronizeAtmosphereToScene` (lines 140-289) reads only **index `[0]`** of `Solar`, `Atmosphere`, and `Cloud` registers; omits `SolarIntensityMultiplier`, `AngularDiameterDegrees`, `RayleighStrength`, `MieStrength`, `MieAnisotropy`, `AtmosphereThicknessMeters`, `PlanetRadiusMeters`, `SkyTint`, `GroundAlbedo`, `CloudDeck.Category`, `LocalClouds`, `Fog`, `Stars`, `Wind`, and `LensFlare`. |
| `Engine/World/WorldInstanceRegister.h` | **Partial SoA Registers** [Verified Source] | Defines `LunarInstanceRegister` (lines 55-72), `SolarInstanceRegister` (75-91), `AtmosphereInstanceRegister` (94-108), and `CloudInstanceRegister` (111-126). Missing registers for Fog, Stars, Wind, LensFlare, Exposure/Post, and Underwater media. |
| `Engine/Editor/WorldEnvironmentRegistry.{h,cpp}` | **Editor-Only Binding** [Verified Source] | Explicitly Editor-only (`OutlinerPanel` + `ViewportPanel` + Construct modal). Directly mutates a single `WorldSceneSpecification`. Not usable as Shipping runtime world environment owner. |
| `Engine/Codecs/VolumetricSpaceCodec.{h,cpp}` | **Lossy Environment Codec** [Verified Source] | Persists a subset of `WorldAtmosphereConfiguration` (`.VolumetricSpace`): saves `Medium`, **only `Moons[0]`** (5 fields), **only 2 `Starfield` fields**, `Wind` speed/bearing only, 3 `HeightFog` fields, and 11 `CloudDeck` fields. **Drops all `Solar` settings, `Moons[1..5]`, `LocalClouds`, `LocalFogs`, `AerialFog`, `GodRays`, `LensFlare`, and remaining medium/cloud/wind/star parameters.** |
| `Engine/Codecs/PhotometrySpaceCodec.h` | **Solar Ephemeris Codec** [Verified Source] | Holds `SolarDirectionalSource` and `SolarCelestialConfiguration` under `PhotometryLuminaireCategory::SolarEphemeris` (lines 33, 45-47). Referenced by `WorldSpaceDocumentModel::SolarPhotometryPath`, which `RuntimeWorldHost` never reads. |
| `Engine/Codecs/WorldSpaceCodec.{h,cpp}` | **World Scene Codec** [Verified Source] | Serializes `Portals` (`WorldSpaceCodec.cpp:269-318, 510-560`) and `EnvironmentVolumetricPath` / `SolarPhotometryPath` (`135, 382`) plus 4 environment booleans (`151-157, 400-402`). Complete `WorldAtmosphereConfiguration` is **not** embedded; it depends on external linked documents. |
| `Engine/GeometricRaster/Atmosphere/*` | **Complete Reusable CPU/Shared Stack** [Verified Source] | `WorldAtmosphereConfiguration` (`VolumetricCloudSequence.h:141-161`, `1024 B` + heap vectors) cleanly holds Medium, Solar, `Moons[6]`, Stars, Wind, CloudDeck, `LocalCloud`/`LocalClouds`, Fog (`HeightFog`, `AerialFog`, `LocalFogs`, `GodRays`), LensFlare, and `SimulationSeconds`. `AtmosphericSkySequence` holds per-instance LUT vectors (`Transmittance`, `MultiScatter`, `SkyView`) with no mutable global state. |
| `Engine/GeometricRaster/GlobalIllumination/VulkanWorldRenderSequence.{h,cpp}` | **Single-Scene GPU Renderer** [Verified Source] | Owns **one** `AtmosphericSkyViewLutBuffer` (`745, 8384-8486`), **one** `PortalPairBuffer` (`8 × GpuPortalPair544 = 4,352 B` at `389-414, 6848-6955`), shared `PlanetaryCloudNoiseBuffer`, `LunarSurfaceAtlasBuffer`, `BakedLensFlareAtlasBuffer`, and `RawCatalogStarBuffer`. `PurgeSceneResidencyForLevelSwitch()` (`1622-1705`) blocks on `WaitQueueIdleSafe()` and wipes `SurfelGiPass`, `HwRtAccelerator`, `CwbvhBlasCache`, and `AssetClusterTreeCache`. |
| `Engine/Shaders/GeometricRaster/WorldViewportRadiometricCompute.slang` | **Live Portal Shader (Gradient Stub)** [Verified Source] | `TracePrimaryWithPortals` (4074-4184) runs up to 4 trace iterations (max 3 portal crossings) across up to 8 portals. On sky miss through a portal (5171-5188, 5428-5435), calls `EvaluatePortalWorldSkyDome()` (4011-4018) — **only a 2-color gradient + fake sun disc**, no SkyView LUT, clouds, fog, moons, or stars. `ShadePrimarySurfaceDemod()` (4214-4227) checks **only `PortalPairBuffer[0]`** via Euclidean distance. |
| `Engine/Shaders/Atmosphere/*.slang` | **Reusable Shaders w/ Earth Constants** [Verified Source] | High-quality physical shaders, but Rayleigh/Mie/Ozone spectral vectors, ozone band altitude/width, planet radius floors, and fog distances are hard-coded to Earth values (detailed in §3.2). |
| `Engine/GeometricRaster/SurfelGi/SurfelGiRasterization.cpp` | **Verified Cache Behavior** [Verified Source] | `PurgeSceneResidency()` (`779-808`) clears `PyramidForestCache` and `CachedStaticClipmapSourcesYUp`. `UniqueMissKey` (`1518`) keys on `(Inst.PyramidAsset, uint32_t(LocalSpacing*1000+0.5), Inst.MaterialSlot)`. `NeedsWarmup` runs `clamp(SurfelWarmupBounces, 2, 12)` (`2247, 2606`). |
| `Frontier/Engine/Rendering/*` | **Parallel Portable Reference Layer** [Verified Source] | Verified via `Exhibits/EnvironmentPipeline/EnvironmentPipelineValidation.cpp`. Zero callers from `Engine/` or `Projects/`. Notably `AtmosphereModel.h:34-48` already parameterizes `RayleighScattering`, `OzoneAbsorption`, `OzonePeakKm`, and `OzoneWidthKm` in `double` km, though `MieScattering`/`MieAbsorption` remain scalar. |

### 2.2 Verification of Prior Documentation Claims (`PortalWorldBundlePlan.md`)

`Documentation/Plans/Ongoing/PortalWorldBundlePlan.md` documents an earlier intent (`1 Active + 1 Prefetch`, `Lobby 1 -> Dunes #13 -> Maze #101`). Auditing every concrete claim against commit `d86aa06` reveals:

| Claim in `PortalWorldBundlePlan.md` | Verified Reality on `arena/f00e340e-frontier` |
| --- | --- |
| `SurfelGiRasterization.cpp:782-802` clears `PyramidForestCache` & `CachedStaticClipmapSourcesYUp` | **TRUE** (`SurfelGiRasterization.cpp:779-808`). |
| `SurfelGiRasterization.cpp:1517-1531` `UniqueMissKey` hashes `(PyramidAsset*, QuantSpac, DefaultMatSlot)` | **TRUE** (`SurfelGiRasterization.cpp:1518`). |
| `SurfelGiRasterization.cpp:2247, 2606` runs `SurfelWarmupBounces = 8` (up to `12`) | **TRUE** (`clamp(Config.SurfelWarmupBounces, 2u, 12u)`). |
| `SharedAccelerationRepository.cpp:310-355` "acquires `CacheMutex` while reading `.cwbvh8`/`.fslh` files sequentially" | **FALSE / OUTDATED.** `CacheMutex` is tightly scoped around `EnsurePackIndexLoadedLocked()` / `CacheDir` lookup (`320-329, 346-350`) and released **before** `std::ifstream` disk reads. |
| `RuntimeWorldHost.h` should "accept `PortalTransitionSequence`" | **NOT WIRED.** Neither `RuntimeWorldHost` nor `AutoSpaceLaunch.cpp:989-1020` uses `PortalTransitionSequence`. |
| `OceanCeilingMeters = 46.0f` activates overhead Snell ceiling (`PortalTransitionValidation.cpp:109`) | **FALSE in renderer.** `OceanCeilingMeters` exists **only** in `WorldBundleTransition.{h,cpp}` and `PortalTransitionValidation.cpp` — zero shader or renderer references. |
| Comment in `WorldBundleTransition.cpp:317` says "CRC32C covers bytes [0..31] (32 bytes) -> 36 bytes total" | **CODE/COMMENT MISMATCH.** Actual wire packet encodes 36 bytes + 4 B CRC32C = **40 B** (`PortalWireByteCount = 40u`). |

### 2.3 Actual Runtime Data Flow Today

```text
  [Editor Path]                                       [Shipping Path]
  OutlinerPanel                                       .WorldSpace file
       │                                                     │
       ▼                                                     ▼
  WorldEnvironmentRegistry (Editor-only)              RuntimeWorldHost::LoadWorldSpaceFile()
       │  mutates directly                                   │  (ignores Env path, Solar path,
       ▼                                                     │   sky flags, AND Portals!)
  SINGLE WorldSceneSpecification ◄───────────────────────────┘
   ├── .Atmosphere (WorldAtmosphereConfiguration)
   ├── .Portals[] (max 8; World B lives at Y=-680 m in SAME scene!)
   └── .ClusterInstances[]
       │
       ├──► WorldInstanceRegister ──► WorldSceneSyncAdapter (reads [0] only, drops fields!)
       │
       └──► VulkanWorldRenderSequence
             ├── 1× AtmosphericSkyViewLutBuffer (596 KiB) ── Earth beta/ozone hardcoded
             ├── 1× VolumetricCloudUniformStd140 (848 B)  ── Floor clamped >=50m, R >=500km
             ├── 1× VolumetricFogUniformStd140            ── Sky path capped at 25 km
             ├── 1× PortalPairBuffer (8×544 B)             ── Sky stub + [0]-only proximity
             └── PurgeSceneResidencyForLevelSwitch()       ── WaitQueueIdleSafe + wipes caches
```

**Disconnected Prototype (never enters the graph above):**
`WorldBundleTransition.{h,cpp}` ↔ `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp`

---

## 3. Identified Architectural Gaps

### 3.1 Lifecycle, Ownership & Isolation Gaps

1. **No independent world runtime owner:** Everything assumes one active `WorldSceneSpecification` (`LobbyLifecycle.cpp`, `RuntimeWorldHost.h`, `VulkanWorldRenderSequence.cpp`).
2. **Fake multi-world portal:** `Lobby4TrainingGroundLevel.cpp:315` places World B at `Y = -680 m` inside World A's scene. `VulkanWorldRenderSequence.cpp:5903` relies on an 80 m magic distance cull (`// Exclude distant disconnected portal regions (e.g. World B at Y = -680 m)`).
3. **Superficial portal environment preview:** `WorldViewportRadiometricCompute.slang:4011-4018` (`EvaluatePortalWorldSkyDome`) draws only a 2-color gradient + fake sun disc; no clouds, fog, moons, stars, or atmospheric LUTs can be seen through a portal.
4. **Hard-coded `PortalPairBuffer[0]` surface shading:** `WorldViewportRadiometricCompute.slang:4215-4227` and `5171-5184` test distance to `PortalPairBuffer[0].Entry` vs `Exit`, ignoring portals 1–7 and mis-routing lighting whenever a second world is closer to `Entry` than `Exit` (**proven in Test 2**).
5. **Single global `AtmosphericSkyViewLutBuffer`:** Switching between Earth and Mars forces invalidation and rebuild of the single 596 KiB LUT bank instead of indexing pooled slots.
6. **Hard-coded 3-world linear cycle:** `WorldBundleTransition.h:118-119` stores scalar `ExitPortalOrdinal`/`ExitTargetWorldId` (1 outgoing exit per world), and `BuildCanonicalPortalWorldLineup()` hard-codes `1 -> 13 -> 101 -> 1`.
7. **Zero server-side multi-world occupancy:** `PortalTransitionSequence::CompleteDeferredReclaim` unconditionally drops `RetiringWorldPtr` with no player refcount, pending-transition count, authoritative sim pin, or grace window (**proven in Test 6**).
8. **Destructive level switch purge:** `VulkanWorldRenderSequence.cpp:1622-1705` and `SurfelGiRasterization.cpp:779-808` block the queue and wipe shared caches (`PyramidForestCache`, `CwbvhBlasCache`, `AssetClusterTreeCache`) on level switch.
9. **Lossy persistence & incomplete sync:** `VolumetricSpaceCodec.cpp`, `RuntimeWorldHost.cpp`, and `WorldSceneSyncAdapter.cpp` drop major subsets of `WorldAtmosphereConfiguration`; `WorldSceneSyncAdapter` reads slot `[0]` only (**proven in Test 2**).
10. **Mixed ownership of exposure & optical post-effects:** `WorldRenderConfiguration` (`TieredWorldRenderSequence.h:140-177`) mixes user/hardware settings (`QualityTier`, `ShadowAlgorithm`, `NanitePixelError`) with world-authored optical settings (`ExposureGain`, `PostProcessSaturation`, `HeatShimmerAmount`, `RainbowIntensity`).

### 3.2 Physical Accuracy, Hard-Coded Earth Constants & Underwater Gaps

| File & Line | Hard-Coded Constant / Clamp | Impact on Non-Earth Modular Worlds |
| --- | --- | --- |
| `AtmosphericSkySequence.cpp:22-25` | `Rayleigh = {5.802e-6, 13.558e-6, 33.1e-6}`, `MieScatter = 3.996e-6`, `MieExt = 4.40e-6`, `Ozone = {0.650e-6, 1.881e-6, 0.085e-6}` | Cannot represent Mars CO₂ + chromatic iron-oxide dust, or alien CH₄/NH₃/Cl₂ spectra. |
| `AtmosphericSkySequence.cpp:117` | `abs(AltM - 25000.0) / 15000.0` | Earth's 25 km ozone layer baked in regardless of planet or atmosphere thickness. |
| `AtmosphericSkySequence.cpp:350-358` | `GroundKm >= 500`, `ThicknessKm >= 10`, `RayH >= 500 m`, `MieH >= 200 m` | Silently clamps asteroids/pocket worlds (`500 m` radius tested in Test 4). |
| `AtmosphericSkySequence.cpp:360` | `AlbHash = R + 7.1*G + 31.3*B` | Linear-sum hash collision: `(0.71, 0, 0)` and `(0, 0.10, 0)` produce identical `0.710` (**proven in Test 2**). |
| `SkyViewTransmittanceCompute.slang:94-100, 126-127, 217` | Earth β vectors, 25 km/15 km ozone, `6360000.0` radius fallback helper | GPU shader cannot reproduce Mars or alien atmospheric composition. |
| `CelestialDiscStarCompute.slang:154,163,181,201,214-216,236,239` | `6360000.0`, Earth Rayleigh, `8000.0`, `1200.0`, `25000.0`, `15000.0`, `60000.0` | Solar transmittance & disc limb tint assume Earth atmosphere even on Mars/Alien worlds. |
| `CloudTransport.slang:48, 81` | Earth Rayleigh & `25000 m / 8000 m` ozone column | Cloud illumination & aerial extinction tinted for Earth air. |
| `CloudCompute.slang:65` | `AirScaleHeightsM = float2(8000.0, 1400.0)` | CPU single-source cloud path ignores non-Earth scale heights. |
| `VolumetricCloudCompute.slang:42, 109` | `RadiusM >= 500000.0`, orbital threshold `AltitudeM > 80000.0` | Small worlds clamped; orbital transition fixed near Earth Kármán altitude. |
| `VulkanWorldRenderSequence.cpp:8425` | `LutDimensions[2] = max(5u, uint32_t(lround(ObserverAltitudeMeters)))` (else `100u`) | Quantizes altitude to integer meters; sub-5 m / negative elevations snap to `100 m`. |
| `VulkanWorldRenderSequence.cpp:9218` | `DeckGeometry[0] = clamp(CloudFloorMeters, 50.0, DeckCeiling - 50.0)` | Prevents sub-50 m ground-hugging decks or negative world-local cloud floors relative to high-altitude observers. |
| `VolumetricFogCompute.slang:59, 65, 67` | Sky-fog path capped at `25000.0 m` | Truncates horizon fog path on large planets / high-altitude CloudWorlds (**CloudWorld@6km with R=6,360 km: horizon = 276.3 km**). |
| **Underwater optical rendering** | **Not implemented in `Engine/GeometricRaster/` or `WorldViewportRadiometricCompute.slang`** | `OceanCeilingMeters` is metadata-only. Material presets `PhysicalOceanWater` (`DynamicMaterialResolve.slang:41`) and `SubmergedLimestoneCaustics` (`381`) are **surface material shaders**, not a full-screen/volume underwater atmosphere with Snell's window refraction, underwater Beer-Lambert extinction, or projected caustics. **Ordinary atmospheric fog MUST NOT be treated as a complete underwater renderer.** |

---

## 4. Architecture Comparison

We evaluated the three requested approaches against Frontier's existing `WorldBundle`, `WorldSceneSpecification`, and `VulkanWorldRenderSequence` systems:

| Criterion | Approach A — World-Owned Env Config (Single Runtime Scene) | Approach B — Separate Full Runtime World Contexts (Unshared) | **Approach C — Hybrid (Recommended)** |
| --- | --- | --- | --- |
| **Core Model** | One runtime scene; swap `WorldAtmosphereConfiguration` fields on transition. | Each loaded world owns its own scene, renderer state, LUTs, atlases, and assets. | Immutable `WorldEnvironmentAsset` owned by `WorldDefinition`; lightweight `WorldRuntimeContext` owns scene, dynamic state & occupancy; shared GPU atlases + pooled `SkyLutSlotPool`. |
| **Rendering Correctness (Active World)** | Good if full struct replaced atomically; still vulnerable to stale GPU LUT/cache keys. | High (complete isolation). | **Highest** (immutable env snapshot + keyed LUT slot + explicit per-world `WorldId` tagging + zero stale fields). |
| **Portal Preview Correctness** | **Poor.** Only 1 `AtmosphericSkyViewLutBuffer` — forces gradient stub or ~147 ms CPU / multi-pass GPU re-bake every frame. | Good (each context has LUTs), requires cross-context render hook. | **High.** Active + up to `K` visible portal-preview worlds each bind their own 596 KiB LUT slot in one `SkyLutSlotPool` buffer array. |
| **Atmosphere Atlas GPU Memory** [Analytical] | **15.43 MiB** (14.85 MiB shared + 0.58 MiB LUT). | **92.60 MiB** for 6 worlds (duplicates 10.30 MiB noise + 3.00 MiB moon + 1.50 MiB flare + 51 KiB stars **6×**, plus duplicated mesh/BLAS/CWBVH8 VRAM!). | **17.18 MiB** (4 LUT slots) or **19.51 MiB** (8 LUT slots) — **5.4× lower** than unshared Approach B. |
| **CPU Env Switch Cost** [Measured CPU] | `0.024 µs` (same-cap deep copy) to `0.109 µs` (`0↔8` heap realloc); `146.7 ms` if CPU LUT rebuilt! | `~0.001 µs` pointer flip (after heavy cold context build). | **`0.002 µs`** `shared_ptr<const>` swap / **`0.0004 µs`** raw latch + **`0.006 µs`** LUT pool hit! |
| **Portal Transition Speed** | Fast only if no GPU LUT/cache stall; poor preview-to-active handoff. | Instant if pre-built, high VRAM overhead per world. | **Fastest end-to-end.** Destination prefetched in background into a `WorldRuntimeContext` + LUT slot; swap flips active handle in 1 frame with zero `WaitQueueIdleSafe()`. |
| **Independent World Config** | Yes if every field is replaced (no partial patch). | Yes. | **Yes** (strictly typed `WorldEnvironmentAsset` with `ContentHash64` covering every field). |
| **Multiplayer / Server Ownership** | **Poor.** Single active scene cannot simulate Earth (3 players) + Mars (1 player) concurrently. | Good (multi-context server), wasteful without shared asset cache. | **Excellent.** Client runs strict `1 Active + 1 Prefetch` (`<= 2`); Server runs `N` lightweight `WorldRuntimeContext`s with shared geometry/asset cache and ref-counted occupancy. |
| **Unload / Reload Safety** | Complex to know what to free vs keep; risks nuking shared assets. | Easy to drop whole context, expensive to reload duplicated atlases. | **Optimal.** Unloading drops only `WorldRuntimeContext` + its unique handles + releases its LUT slot; `WorldDefinition::Environment` stays immutable; shared atlases & assets stay warm; optional `WorldRuntimeDynamicState` checkpoints survive unload. |
| **Maintainability & Extensibility** | Low (global renderer state grows fragile with each world type). | Medium (risks duplicating renderer logic/resources). | **High** (minimal diff on `VulkanWorldRenderSequence` & `WorldSceneSpecification`; clean seam for future Underwater pass). |

**Why Approach C wins:** It combines Approach A's **low memory footprint and zero atlas duplication** with Approach B's **strict runtime isolation, zero-bleed guarantees, instant portal swaps, and multi-world dedicated server capability**, while reusing Frontier's existing `WorldAtmosphereConfiguration`, `AtmosphericSkySequence`, `VolumetricCloudSequence`, `VolumetricFogSequence`, `LunarStarfieldSequence`, and `PortalProjection` stack.

---

## 5. Recommended System Architecture (Approach C — Hybrid)

### 5.1 System Diagram

```text
  ┌──────────────────────────────────────────────────────────────────────────────────────────┐
  │                         IMMUTABLE AUTHORED CATALOGUE (Disk / RAM)                        │
  │  WorldDefinition [WorldId = uint64_t]  (Arbitrary directed graph — NO 3-world hardcode) │
  │   ├── Environment: shared_ptr<const WorldEnvironmentAsset>  (ContentHash64, immutable!)  │
  │   │     ├── MediumKind (Vacuum | Atmosphere | Underwater)                                │
  │   │     ├── SpatialFrame (PlanetaryOriginM[f64], PlayableBounds, LocalGravityMps2)       │
  │   │     ├── PrimaryStar (UnitDir[f64], AngularDeg, TOA W/m², K, Ephemeris)               │
  │   │     ├── PlanetaryOpticalMedium (Spectral β_R, β_Ms, β_Me, AbsorbBand, R, H, DatumM)  │
  │   │     ├── UnderwaterOpticalProfile (SurfaceZ, n_ior, σ_a, σ_s, Caustics, Buoyancy)     │
  │   │     ├── Moons[6], Stars, Wind, CloudDeck, LocalClouds[], Fog, LensFlare, Exposure    │
  │   ├── OutgoingPortals[]: CrossWorldPortalLink (Entry SE3d ↔ Exit SE3d, TargetWorldId)    │
  │   └── SharedAssetHashes[] / UniqueAssetHashes[]                                          │
  └────────────────────────────────────────┬─────────────────────────────────────────────────┘
                                           │  O(1) shared_ptr ref (0 deep copy!)
                                           ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────────┐
  │                    WORLD INSTANCE MANAGER (Client 1+1 | Server N-Worlds)                 │
  │  ResidentWorlds: map<WorldId, WorldRuntimeContext>                                       │
  │   ├── WorldRuntimeContext [Earth]     ActivePlayers=3, Pins=0, DynamicState, Scene, Phys │
  │   ├── WorldRuntimeContext [Mars]      ActivePlayers=1, Pins=0, DynamicState, Scene, Phys │
  │   └── WorldRuntimeContext [Underwater] ActivePlayers=0, Pending=1, Retiring=false        │
  │  SavedDynamicStates: map<WorldId, WorldRuntimeDynamicState>  (survives unload/reload)    │
  │  ProcessSharedAssetCache: .cwbvh8 / .fslh / Pyramids / Materials / Vehicle rigs          │
  └───────────────────┬───────────────────────────────────────────────┬──────────────────────┘
                      │ Client Active + K Visible Portal Previews     │ Server Headless Tick
                      ▼                                               ▼
  ┌─────────────────────────────────────────────────┐   ┌────────────────────────────────────┐
  │      GPU RENDERER (VulkanWorldRenderSequence)   │   │  Per-World Authoritative Physics   │
  │  ┌───────────────────────────────────────────┐  │   │  & Interest-Filtered Replication   │
  │  │ FrameEnvSnapshot (latched once per frame) │  │   │  (WorldId-scoped AOI + Differential│
  │  │  ActiveWorldId -> SkyLutSlotIndex         │  │   │   WorldEncoder in world-local m)   │
  │  │  Portal[0..7]  -> DstWorldId, DstLutSlot  │  │   └────────────────────────────────────┘
  │  └───────────────────────────────────────────┘  │
  │  Shared Immutable GPU Atlases (allocated ONCE): │
  │   • PlanetaryCloudNoiseBuffer (10.30 MiB)       │
  │   • LunarSurfaceAtlasBuffer   ( 3.00 MiB)       │
  │   • BakedLensFlareAtlasBuffer ( 1.50 MiB)       │
  │   • RawCatalogStarBuffer      ( ~51 KiB)        │
  │  Pooled Per-World Sky LUT Bank (SkyLutSlotPool):│
  │   • Slot[0..3] × 596.0 KiB = 2.33 MiB           │
  │     (Trans 256×64 + MS 32×32 + SkyView 192×108) │
  │  Existing Reusable Environment Passes:          │
  │   • AtmosphericSky / VolumetricCloud / Fog /    │
  │     CelestialDiscStar / LensFlare               │
  │   • [Future Seam] UnderwaterOpticalPass         │
  └─────────────────────────────────────────────────┘
```

### 5.2 Core Proposed Data Structures & Ownership [Proposed]

| Type | Owner | Lifetime | Mutability |
| --- | --- | --- | --- |
| `WorldId` (`uint64_t`) | Value type everywhere | Process | Immutable |
| `WorldEnvironmentAsset` (`sizeof = 1344 B` + heap `LocalClouds`/`LocalFogs`) | `WorldDefinition` (`shared_ptr<const>`) | Registered world lifetime | **Strictly immutable** (revision bumped on edit; new `ContentHash64`) |
| `WorldRuntimeDynamicState` (`SimulationSeconds`, `DynamicLocalHours`, dynamic weather/fog) | `WorldRuntimeContext` (checkpointed in `SavedDynamicStates` on unload) | Loaded world (persisted across unload/reload) | Mutable **only inside owning world** |
| `CrossWorldPortalLink` + `PortalFrameSE3d` (`double`) | `WorldDefinition` (or dynamic portal registry) | Graph edge lifetime | Immutable (or revisioned if player-placed) |
| `WorldRuntimeContext` (scene geometry, physics world, entity register, `ActiveEnv` ref, occupancy) | `WorldInstanceManager` | While occupied / pinned / prefetching / grace / GPU fence pending | Mutable per world |
| `ProcessSharedAssetCache` (`.cwbvh8`, `.fslh`, pyramids, materials, shared vehicles) | Process singleton | Process shutdown only | Append/LRU — **never purged on world switch** |
| `SkyLutSlotPool` (`4–8` × `596 KiB` packed GPU RGBA32F slots keyed by `(WorldId, EnvKeyHash)`) | `VulkanWorldRenderSequence` | Renderer lifetime | LRU slot reuse; slot released on world retire |
| `FrameEnvSnapshot` (latched raw pointers/slot indices for Active + visible Portals) | Frame graph / render command build | Single frame | Immutable during GPU dispatch |

*(Exact prototype C++20 declarations are compiled and tested in `research/microtests/modular_worlds_microtest.cpp`.)*

### 5.3 How Existing Environment Systems Are Reused (Zero Duplication)

- **Atmosphere LUT baker (`SkyViewTransmittanceCompute.slang` + `AtmosphericSkySequence`):** Keep the exact 256×64 / 32×32 / 192×108 packed format (`38,144` texels). Replace hard-coded Earth Rayleigh/Mie/Ozone constants with uniform fields (`RayleighBetaSeaLevelM`, `MieScatterSeaLevelM`, `MieExtinctionSeaLevelM`, `AbsorbingBandBetaPeakM`, `AbsorbingBandPeakAltM`, `AbsorbingBandHalfWidthM`). Fix `GroundAlbedoSum` collision by hashing exact uniform bytes (`memcmp` / 64-bit FNV-1a). Replace `AtmosphericSkyViewLutBuffer` with a `StructuredBuffer` array indexed by `LutSlotIndex` (`0..K-1`).
- **Volumetric Clouds (`VolumetricCloudCompute.slang`, `CloudTransport.slang`, `CloudDensity.slang`, `CloudCompute.slang`):** Reuse single-source Slang clouds and the shared 10.30 MiB `PlanetaryCloudNoiseBuffer`. Remove the `500 km` radius clamp and `50 m` cloud-floor clamp; pass `ObserverAltitudeMeters` in `double` relative to planet surface (or `float` offset from `DatumAltitudeMeters` + `PlanetRadiusMeters`) so **CloudWorld** (observer at `6,000 m`, deck `1,500–4,500 m` *below* feet) renders cleanly.
- **Volumetric Fog (`VolumetricFogCompute.slang`):** Reuse HeightFog, AerialFog, LocalFogs, and GodRays. Replace the hard-coded `25000.0 m` sky-fog path cap with a world-configured `MaxSkyFogPathMeters` derived from `AtmosphereThicknessMeters` / horizon distance.
- **Sun, 6 Moons, Stars & Lens Flare:** Reuse `CelestialEphemerisSolver`, `LunarStarfieldSequence` (shared 3.0 MiB moon atlas), `J2000BrightStarRepository` (shared 51 KiB catalog), and `LensFlareSequence` (shared 1.5 MiB flare atlas). Fix `CelestialDiscStarCompute.slang` to read per-world atmospheric parameters instead of Earth literals.
- **Portal Projection & Split Straddling:** Keep `PortalProjection.{h,cpp}`'s exact 5 aperture shapes, SDF clipping, and vehicle split-physics straddling. Upgrade `PortalEndpointPose` with `TargetWorldId` (`uint64_t`) and `double` frame anchors; replace `PortalPairBuffer[0]` proximity checks with explicit `OwnerWorldId` / `DstLutSlotIndex` passed through ray/surface payloads.
- **World Codec Unification:** Expand `.VolumetricSpace` (or introduce a complete versioned `.WorldEnv` TOML/binary schema) so 100% of `WorldEnvironmentAsset` round-trips cleanly — including `Solar` (linking or embedding `.PhotometrySpace`), all 6 `Moons`, all `Stars`/`Wind`/`Fog`/`LocalClouds`/`LocalFogs`/`GodRays`/`LensFlare`/`ExposurePost`, spectral medium coefficients, and `UnderwaterOpticalProfile`.

---

## 6. Coordinate Systems, Physical Distances & Precision Model

### 6.1 World-Local Coordinate Frames & Metric Units

Each modular world owns an **independent right-handed Z-up local coordinate frame** in strict **SI metric units** (`m`, `m/s`, `m/s²`, `rad`, `K`, `W/m²`, `1/m`):

- **Earth**, **Mars**, **Moon**, **Underwater**, **CloudWorld**, and **AlienPlanet** each place their own playable origin at `{ 0, 0, 0 } m`.
- World B is **never** placed at `Y = -680 m` inside World A's scene.
- `WorldSpatialFrame` stores `PlanetaryOriginM` (`Vec3d`, optional planet-center/surface anchor), `PlayableRadiusM`, `MinAltitudeM`, `MaxAltitudeM`, and `LocalGravityMps2` (`Vec3d`).
- **No arbitrary world scaling across portals:** `1.0 m` stepped through a portal equals `1.0 m` in the destination world, and velocity magnitude `‖v‖` is preserved identically (**verified in Test 4 to `< 1e-12`**).
- Local gravity differences (e.g., Earth `9.80665` vs Mars `3.72076` vs Moon `1.62` vs Alien `14.2 m/s²`, or Underwater buoyancy factor) act strictly per world (and blend across straddling fractions while an object straddles a portal aperture, reusing `VehicleDynamicsSolver.cpp:3935-3945`).

### 6.2 Physical Distances Per World Type

| Quantity | Representation | Earth Example | Mars Example | CloudWorld Example | Underwater Example |
| --- | --- | --- | --- | --- | --- |
| Planet radius `R` | `double [m]` | `6,360,000` | `3,389,500` | `6,360,000` | `6,360,000` (optional surface) |
| Atmosphere thickness `H_top` | `double [m]` | `60,000` | `100,000` | `60,000` | `0` (disabled) |
| Rayleigh / Mie scale height | `double [m]` | `8,000 / 1,200` | `11,100 / 7,000` | `8,000 / 1,200` | N/A |
| Absorbing band peak / width | `double [m]` | `25,000 / 15,000` (O₃) | `0 / 1` (disabled) | `25,000 / 15,000` | N/A |
| Observer datum altitude | `double [m]` | `100` | `20` | `6,000` | `0` (`SurfaceZ = +46 m` above) |
| Cloud base / thickness | `float [m]` | `1,500 / 900` (above!) | `25,000 / 2,000` | `1,500 / 3,000` (**below by 1,500 m!**) | Disabled |
| Geometric horizon @ datum | Derived `sqrt(2Rh+h²)` | `35.665 km` | `26.037 km` | `276.326 km` | Snell window `48.61°` |

### 6.3 Astronomical Distances & Camera-Relative Precision

- **Never place suns or moons at astronomical distances (e.g., 1 AU = `1.496×10¹¹ m`) inside `float32` world coordinates.** At `1 AU`, `float32` ULP is **16,384 m** (**measured in Test 5**).
- Represent celestial primaries directionally (`UnitDirectionToStar` in `double`, `AngularDiameterDeg`, `IrradianceWPerM2`, `ColorTemperatureKelvin`), matching how `CelestialEphemerisSolver` already works.
- **Keep physics and portals in world-local frames** (and evaluate cross-world `SE(3)` portal transforms in `double`).
- **Camera-relative rendering:** For worlds exceeding ~10 km playable radius, subtract `CameraOriginDouble` on CPU before packing GPU `float32` matrices (keeping GPU coordinates within a few km of `0` with sub-millimeter precision). Existing `DifferentialWorldEncoder` (`256 m` sectors × `int16_t` = `±8,388.4 km`) easily covers world-local coordinates with **0.0038 mm error** (**measured in Test 5**), while failing for planetary-global coordinates.

### 6.4 Portal Coordinate Transform (`SE(3)` in `double`)

For portal entry frame `(C_s, R_s, U_s, N_s)` in World A and exit frame `(C_d, R_d, U_d, N_d)` in World B (both orthonormal right-handed Z-up, `det = +1`):

```text
  Local coordinates in source portal frame:
    u = dot(p - C_s, R_s),  v = dot(p - C_s, U_s),  w = dot(p - C_s, N_s)

  Point transport (180° rotation about local Up, det = +1, exact involution):
    p' = C_d - u · R_d + v · U_d - w · N_d

  Vector / velocity / angular-velocity transport:
    v' = -dot(v, R_s) · R_d + dot(v, U_s) · U_d - dot(v, N_s) · N_d

  Orientation quaternion transport (double precision, renormalized on crossing):
    q' = normalize(q_portal · q)   where q_portal encodes R = B_d · diag(-1, +1, -1) · B_s^T
```

*(Non-local world-offset separation guarantees `local_f64_RT = 4.44×10⁻¹⁶ m` regardless of planetary anchor offset!)*

---

## 7. Environmental Ownership, Isolation & Transition Lifecycle

### 7.1 Copy vs Reference vs Cache vs Reconstruct Policy

| Data | Strategy | Why |
| --- | --- | --- |
| `WorldEnvironmentAsset` | **Immutable `shared_ptr<const>` reference** | `0.002 µs` swap, zero deep-copy heap churn, immune to cross-world mutation/bleed. |
| `WorldRuntimeDynamicState` | **Owned per `WorldRuntimeContext`; value-checkpointed on unload** | Keeps Earth's weather/clock isolated from Mars while restoring across unload/reload. |
| Shared atlases (Noise, Moon, Flare, Stars) | **Singleton GPU cache (process lifetime)** | Avoids wasting `~74 MiB` across 6 worlds; immutable across planets. |
| Shared geometry/accel (`.cwbvh8`, `.fslh`, vehicles) | **Content-hash `ProcessSharedAssetCache`** | Never flushed on world switch (fixes `PurgeSceneResidencyForLevelSwitch()` / `SurfelGiRasterization::PurgeSceneResidency()` bug). |
| Sky LUT bank (`Trans + MS + SkyView`) | **Pooled LRU `SkyLutSlotPool` (`4–8` × `596 KiB`)** | Enables instant portal previews & revisits with zero ~147 ms CPU / GPU re-bake stalls; releases slot on world retire. |
| Per-world scene/physics/unique GPU buffers | **Allocated on prefetch, retired via GPU timeline fence** | Strict reclamation without `WaitQueueIdleSafe()` stalls. |

### 7.2 Isolation Guarantees (Earth → Mars → Earth & Earth → Underwater)

- **No partial patching:** Frame build reads **only** `ActiveWorld->ActiveEnv` (and explicit `DstWorld->ActiveEnv` per portal aperture). Optional subsystems that are disabled in the target world (`Atmosphere.Enabled = false`, `CloudsEnabled = false`, empty `LocalClouds`/`LocalFogs`, `Moons[1].Visible = false`, `LensFlare.Enabled = false`) explicitly emit zero/disabled uniform state — never retaining previous-world values.
- **No `WorldAtmosphereConfiguration` mutation at runtime:** Time-of-day, wind advection, and dynamic weather live in `WorldRuntimeDynamicState`, so revisiting Earth after cold unload recovers Earth's exact authored `ContentHash64` (plus optional dynamic checkpoint).
- **Underwater honesty:** `WorldMediumKind::Underwater` disables sky clouds and ordinary atmospheric scattering cleanly rather than pretending `HeightFog` is an underwater optics solver. It explicitly exposes `UnderwaterOpticalProfile` (`SurfaceAltitudeMeters`, `RefractiveIndexWater = 1.333`, spectral `σ_a`/`σ_s`, `CausticIntensity`, `BuoyancyFactor`) as the contract for a future dedicated underwater optical pass.

### 7.3 Portal Transition Lifecycle (Client vs Server)

```text
  Client (strict <= 2 resident worlds: 1 Active + 1 Prefetch):
    Idle(A) ──[approach portal]──► Prefetching(A live, B loading + LUT slot)
            ──[cross plane]─────► Swapping (1-frame atomic Active=B, Retiring=A,
                                             player SE3d transport, gravity swap)
            ──[GPU fence >= t]──► Reclaim(A unique resources + A LUT slot;
                                          keep shared assets & DynamicState checkpoint)
            ──► Idle(B)

  Dedicated Server (N resident worlds; ref-counted occupancy):
    For each WorldRuntimeContext W:
      retain = (ActivePlayers > 0)
            || (PendingArrivals > 0)
            || (AuthoritativeSimPins > 0)
            || (CurrentTick < GraceExpiresTick)
            || (CompletedFenceTick < RetireFenceTick)
    Only when retain == false: checkpoint DynamicState -> unload W -> reclaim unique state.
```

**Network Wire Note:** Existing 40 B `FPT1` packets (`WorldBundleTransition.cpp:25`) lack per-player scope, `uint64_t WorldId`, `PortalLinkId`, destination pose/velocity checksum, and multi-world server routing. Production replication should scope `PrefetchHint` / `SwapDirective` **per player session** (carrying `SessionId`, `TransitionSeq`, `SourceWorldId`, `TargetWorldId`, `PortalLinkId`, `TargetEnvRevision`), while keeping `DifferentialWorldEncoder` packets tagged with `WorldId` so clients never mix entities from different worlds.

---

## 8. Micro-Test Suite, Reproduction & Actual Results

### 8.1 Source Code & Reproduction

- **Harness:** `research/microtests/modular_worlds_microtest.cpp` (self-contained C++20)
- **Build & Run Script:** `research/microtests/build_and_run.sh`
- **Captured Raw Output:** `research/microtests/run_output.txt`
- **Linked unmodified `SultanAladin/Frontier` (`arena/f00e340e-frontier` @ `d86aa06`) modules:** `RegionCatalogue.cpp`, `WorldPartitionDivision.cpp`, `RegionReplication.cpp`, `WorldBundleTransition.cpp`, `PortalProjection.cpp`, `WorldSceneSyncAdapter.cpp`, `DifferentialWorldEncoder.cpp`, `TransferFunction.cpp`, `SurfaceMaterial.cpp`, `CompactMaterialRegister.cpp`, `PacketSerializer.cpp`, `CelestialEphemerisSolver.cpp`, `AtmosphericSkySequence.cpp`.
- *(Link-only `std::abort()` stubs were supplied for two uncalled `VolumetricCloudSequence` orbital methods because `VolumetricCloudSequence.cpp` includes CMake/`slangc`-generated `PlanetaryCloudGenerated.hpp`, not built in this sandbox. `BuildSkyViewLut()` never invokes them.)*

```bash
# Reproduce (requires SultanAladin/Frontier @ arena/f00e340e-frontier cloned at /tmp/frontier-ref):
./research/microtests/build_and_run.sh /tmp/frontier-ref
```

### 8.2 Functional Results Summary (`118 PASSED / 0 FAILED`) [Measured CPU]

| Test | Scenario Tested | Result | Key Evidence / Confirmed Baseline Defect |
| --- | --- | --- | --- |
| **Test 1** | 6 distinct worlds (`Earth`, `Mars`, `Moon`, `Underwater`, `CloudWorld`, `AlienPlanet`), 10 non-linear portal hops | **PASS** | Bit-for-bit `ContentHash64` match on every hop; peak client resident = `2`; LUT hits `9`, misses `10`. Measured sizes: `WorldAtmosphereBundle = 48 B`, `WorldCloudBundle = 20 B`, `WorldAtmosphereConfiguration = 1,024 B` (+ vectors), proposed `WorldEnvironmentAsset = 1,344 B` (+ vectors). |
| **Test 2** | Isolation: `Earth (mutated clock/weather) → Moon`, `Mars (2 moons) → Earth (1 moon)`, `Earth → Underwater` + baseline defect probes | **PASS** | Zero bleed across all fields, `Moons[1]`, `LocalClouds`, `LocalFogs`, `GodRays`, `LensFlare`, scintillation, and dynamic state. **Baseline defects reproduced directly:** (1) `WorldSceneSyncAdapter` read `Solar[0]` only and left `SolarIntensityMultiplier=99.0` & `AngularDiameter=4.2` untouched; (2) `GroundAlbedoSum` collided (`hash(0.71,0,0) == hash(0,0.10,0) == 0.710`); (3) `PortalPairBuffer[0]` proximity mis-routed Moon surface (`690.106 m < 1370.001 m`) to Earth sun/sky. |
| **Test 3** | `Earth → Mars → Earth → Mars → Earth` with full unload & cold reload on every hop | **PASS** | 5 cold loads, 4 full unloads/reclaims; Earth `ContentHash64` + dynamic sim clock (`12.5 s`) + solar hour (`16.25 h`) recovered exactly; shared vehicle/wheel/driver cache: `12` hits / `3` misses. |
| **Test 4** | Physical scale & unit consistency across Earth, Mars, CloudWorld, AlienPlanet, 500 m asteroid, 25 Mm giant | **PASS** | Vertical Rayleigh `τ_R`: `Earth_B=0.265`, `Mars_B=0.008`, `Alien_G=0.314`. CloudWorld clearance `+1,500 m` above deck tops (`6,000 − 4,500`). Non-scaled portal preserved `2.0 m` segment & `‖v‖` to `<1e-12`. Confirmed `AtmosphericSkySequence` silently clamps 500 m asteroid radius to 500 km; verified horizon distances (`0.100 km`, `35.665 km`, `26.037 km`, `276.326 km`, `3,544.362 km` vs 25 km fog cap). |
| **Test 5** | Coordinate precision vs origin offset (`0` to `1 AU`) & `10,000` round-trip tilted portal hops + `DifferentialWorldEncoder` | **PASS** | See exact table in §8.3. `det = +1` (`<1e-14`), orthogonality error `<1e-14`, `DifferentialWorldEncoder` range `±8,388.4 km`, error `0.0038 mm`. |
| **Test 6** | Dedicated server: 4 players across 3 live worlds + authoritative pin + grace + GPU fence + late joiner + baseline defect | **PASS** | Server retained Earth with 3 players, retained empty Earth while pinned, respected grace (`220 < 240`) and GPU fence (`209 < 210`), reclaimed Earth cleanly while keeping Mars & Underwater alive, late joiner = `0` extra loads. **Confirmed baseline `PortalTransitionSequence` unconditionally drops Lobby 1 with no occupancy check.** |
| **Test 7** | Micro-benchmarks + unmodified `AtmosphericSkySequence::BuildSkyViewLut` + analytical memory budget | **PASS** | See §8.4 and §8.5. |

*(Existing repo test `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp` also compiled & ran unmodified: `59 PASSED / 0 FAILED`, `Peak resident worlds: 2`, `Portal wire datagram: 40 B` — confirming it passes only as a metadata-pointer test.)*

### 8.3 Test 5 — Measured Portal Coordinate Precision Table [Measured CPU]

**Single portal transform (offset applied to `Exit.CenterWorld.Y` for baseline `float32`, vs world-local `SE(3)` in `double`):**

| Origin Offset (`m`) | `float32` ULP (`m`) | Baseline `f32` Forward Error (`m`) | Baseline `f32` Round-Trip (`m`) | Non-Local `f64` RT (`m`) | **Proposed Local `f64` RT (`m`)** |
| ---: | ---: | ---: | ---: | ---: | ---: |
| `0` | `1.19e-07` | `1.48e-07` | `2.38e-07` | `4.44e-16` | **`4.44e-16`** |
| `680` (current World B) | `6.10e-05` | `2.26e-05` | `2.26e-05` | `8.98e-14` | **`4.44e-16`** |
| `1.00e+04` (`10 km`) | `9.77e-04` | `3.28e-04` | `3.28e-04` | `4.30e-13` | **`4.44e-16`** |
| `1.00e+05` (`100 km`) | `7.81e-03` | `6.19e-03` | `6.19e-03` | `1.13e-11` | **`4.44e-16`** |
| `1.00e+06` (`1,000 km`) | `6.25e-02` | `9.44e-03` | `9.44e-03` | `1.13e-11` | **`4.44e-16`** |
| `1.00e+07` (`10,000 km`) | `1.00e+00` | `1.78e-01` | `1.78e-01` | `6.87e-10` | **`4.44e-16`** |
| `1.50e+11` (`1 AU`) | **`1.64e+04`** | **`2.18e+00`** *(100% lateral loss)* | `2.18e+00` | `7.94e-06` | **`4.44e-16`** |

**10,000 chained round-trip hops (20,000 tilted arbitrary roll/pitch/yaw portal crossings):**
- Baseline `PortalProjection.cpp` (`float32`, `Y = -680 m`): position drift = `3.33e-05 m`, `|v|` drift = `4.01e-05 m/s`
- Proposed local `SE(3)` (`double`): position drift = **`6.06e-14 m`** (~550 million× lower), `|v|` drift = `2.25e-12 m/s`, quaternion norm error `|q|-1 = 3.75e-13`.

### 8.4 Test 7 — Measured CPU Performance Comparison [Measured CPU]

*(Compiler: `g++ 12.2.0 -std=c++20 -O2`, `std::chrono::steady_clock`, 50 batches except LUT bakes 5–10 iterations.)*

| Operation | Min (`µs`) | Median (`µs`) | P95 (`µs`) | Mean (`µs`) | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| Env switch: deep-copy `WorldAtmosphereConfiguration` (same cap `4→4`) | `0.023` | `0.024` | `0.031` | `0.025` | Reuses existing heap capacity |
| Env switch: cold copy + alloc (`0↔8` LocalClouds/LocalFogs) | `0.105` | `0.109` | `0.128` | `0.112` | Real heap alloc/free per switch |
| **Env switch: Hybrid `shared_ptr<const>` swap** | `0.002` | **`0.002`** | `0.002` | `0.002` | **~55× faster** than cold copy; atomic refcount |
| **Env switch: Frame-latched raw ptr flip** | `0.000` | **`0.000`** | `0.001` | `0.001` | Zero alloc, zero refcount inside frame |
| Baseline `PortalTransitionSequence` (pre+swap+reclaim) | `0.013` | `0.013` | `0.014` | `0.013` | Metadata pointers only; no occupancy/LUT |
| Hybrid `WorldManager` full cycle (map+LUT pool+checkpoint+reclaim) | `0.080` | `0.081` | `0.113` | `0.085` | Sub-0.1 µs with real refcounts & safety checks |
| **REAL CPU `AtmosphericSkySequence::BuildSkyViewLut` (Earth→Mars)** | `144,964.448` | **`146,690.527`** | `151,487.495` | `147,968.265` | **~146.7 ms (~8.8 frames @ 60 fps)** if re-baked on CPU |
| **REAL CPU `BuildSkyViewLut` (sun-angle only)** | `62,173.766` | **`66,969.858`** | `69,050.072` | `65,736.316` | **~67.0 ms (~4.0 frames @ 60 fps)** if re-baked on CPU |
| **Proposed `SkyLutSlotPool` cache-hit lookup** | `0.006` | **`0.006`** | `0.006` | `0.006` | Instant slot-index flip (no LUT rebuild!) |
| 128 B `SkyUniform` `memcmp` dirty-check | `0.000` | `0.000` | `0.000` | `0.000` | Sub-ns; eliminates `GroundAlbedoSum` collision |

*(GPU compute LUT bake latency on Vulkan hardware will be orders of magnitude lower than CPU `146.7 ms`, **not measured in this sandbox**, but pooling still eliminates redundant GPU compute barriers and allows simultaneous portal preview rendering in a single pass.)*

### 8.5 Analytical GPU/CPU Atmosphere Memory Budget [Analytical]

Derived directly from verified engine buffer constants (`CloudNoiseVolume.h:22-30`, `LunarStarfieldSequence.h`, `Shaders/Atmosphere/README.md`, `AtmosphericSkySequence.h:51-57`, `VulkanWorldRenderSequence.cpp:74,173,414`):

| Resource | Exact Calculation | Size |
| --- | --- | ---: |
| `PlanetaryCloudNoiseBuffer` (shared) | `(128³ + 64³ + 64² + mip128 + mip64) × 4 B = 2,700,434 × 4 B` | **10.30 MiB** |
| `LunarSurfaceAtlasBuffer` (shared) | `512 × 1,536 × 4 B` | **3.00 MiB** |
| `BakedLensFlareAtlasBuffer` (shared) | `512 × 768 × 4 B` | **1.50 MiB** |
| `RawCatalogStarBuffer` (shared, 1,640 stars) | `1,640 × 32 B` | **51.25 KiB** |
| **Total Shared Immutable Atmosphere Atlases** | Noise + Moon + Flare + Stars | **14.85 MiB** |
| **1× Packed Sky LUT Bank** | `(256×64 + 32×32 + 192×108) × 16 B = 38,144 × 16 B` | **596.0 KiB** (`0.582 MiB`) |
| `PortalPairBuffer` (8 portals) | `8 × 544 B` | **4.25 KiB** |
| `VolumetricCloudUniformStd140` | `848 B` | **0.83 KiB** |
| **Approach A** (shared + 1 LUT slot) | `14.85 + 0.58 MiB` (re-bakes on portal preview!) | **15.43 MiB** |
| **Approach B** (6 full unshared contexts) | `6 × (14.85 + 0.58 MiB)` (excl. duplicated meshes/BLAS) | **92.60 MiB** |
| **Approach C** (shared + **4** LUT slots) | `14.85 + 4 × 0.58 MiB` (Active + 3 previews) | **17.18 MiB** |
| **Approach C** (shared + **8** LUT slots) | `14.85 + 8 × 0.58 MiB` (Active + 7 previews) | **19.51 MiB** |

*(Additional world geometry/CWBVH8/SurfelGi VRAM depends on each world's assets and is shared by `ContentHash64` in `ProcessSharedAssetCache`.)*

---

## 9. Known Limitations & Engine Work Required Later

1. **Underwater rendering pass missing:** Full underwater optics (Snell's window refraction looking upward through the water interface, spectral Beer-Lambert underwater attenuation, depth-projected animated caustics, underwater suspended particulates, buoyancy physics coupling) must be built as a dedicated opt-in pass keyed off `WorldMediumKind::Underwater`.
2. **Earth constants in 5 shaders + CPU sky:** `AtmosphericSkySequence.cpp`, `SkyViewTransmittanceCompute.slang`, `CelestialDiscStarCompute.slang`, `CloudTransport.slang`, `CloudCompute.slang`, and `VolumetricCloudCompute.slang` must be parameterized before Mars, tiny asteroids, or alien worlds render accurately.
3. **Altitude/fog/cloud clamps:** Remove `max(500 km, R)`, `uint32_t` altitude quantization (`VulkanWorldRenderSequence.cpp:8425`), `max(50 m, CloudFloorMeters)` (`9218`), and the `25 km` fog distance cap (`VolumetricFogCompute.slang:59`).
4. **Live GPU profiling not performed:** Vulkan frame times, GPU LUT bake times, descriptor indexing limits, Surfel GI progressive warmup hitching (`SurfelGiRasterization.cpp:2247, 2606`), and real NVMe/HDD load times require verification on Windows/Vulkan hardware.
5. **Fixed GPU buffer caps:** Current `PortalPairBuffer` caps at `8` portals (`PortalProjection.h:39`), `LocalClouds` and `LocalFogs` at `8` each, and `Moons` at `6`. Acceptable initially, but document as hard limits.
6. **Split-straddle preview across different worlds:** When `World B` is truly in its own `WorldRuntimeContext` rather than at `Y = -680 m`, `TracePrimaryWithPortals` needs either a destination TLAS/cluster-view handle or stencil/multi-view portal pass to show actual World B *geometry* (not only World B's SkyView LUT) through the aperture!
7. **Serialization migration:** Existing `.WorldSpace` / `.VolumetricSpace` files in `Projects/AutoSpace/Content/Worlds/` will need lossless migration or fallback defaults when expanding the environment schema.
8. **True dedicated-server networking:** `NetworkingSpace` and `RegionReplication` currently have no multi-world session-to-world router or authoritative world-instance spawner.

---

## 10. Recommended Implementation Sequence (For Future Approval)

Execute incrementally in isolated, testable phases (do **not** combine into one giant rewrite):

1. **Phase 1 — Lossless `WorldEnvironmentAsset` Schema & Serialization:** Define `WorldId`, `WorldEnvironmentAsset` (reusing `WorldAtmosphereConfiguration` fields cleanly + spectral medium, `UnderwaterOpticalProfile`, `WorldExposurePostProfile`), `WorldRuntimeDynamicState`, and complete round-trip serialization + migration from `.VolumetricSpace`/`.PhotometrySpace`/`.WorldSpace`.
2. **Phase 2 — Parameterize Existing Atmosphere, Cloud & Fog Systems:** Remove Earth hard-coded spectral/ozone constants, `500 km` radius floor, `50 m` cloud floor, integer altitude quantization, `25 km` fog cap, and `GroundAlbedoSum` collision across CPU and Slang shaders. Verify Earth parity against golden references before adding Mars/Moon/CloudWorld/Alien presets.
3. **Phase 3 — `SkyLutSlotPool` & `FrameEnvSnapshot` in `VulkanWorldRenderSequence`:** Keep all shared immutable atlases singular; upgrade `AtmosphericSkyViewLutBuffer` to an indexed pool of `4–8` slots; pass `ActiveLutSlot` and per-portal `DstLutSlot` to shaders; replace `EvaluatePortalWorldSkyDome` with pooled SkyView LUT sampling and replace `PortalPairBuffer[0]` proximity checks with explicit `OwnerWorldId`.
4. **Phase 4 — `WorldInstanceManager` & Non-Destructive Cache Split:** Split `PurgeSceneResidencyForLevelSwitch()` / `SurfelGiRasterization::PurgeSceneResidency()` into `PurgeWorldInstancesOnly(WorldId)` vs `PurgeAllCaches()`. Wire `WorldInstanceManager` into `RuntimeWorldHost` and `LobbyLifecycle` (replacing `WorldBundleTransition` prototype or evolving it in place). Re-key `SurfelGiRasterization` `UniqueMissKey` on `(ContentHash64, CoarsenedSpacingBucket)`.
5. **Phase 5 — True Multi-World Portals & `double` `SE(3)` Transport:** Replace `Y = -680 m` World B hack with real `CrossWorldPortalLink` edges between independent `WorldRuntimeContext`s, `double`-precision portal transform + camera-relative GPU packing, per-world physics gravity, and destination TLAS/multi-view portal geometry preview.
6. **Phase 6 — Server Multi-World Occupancy & Per-Session Replication:** Add `ActivePlayers` / `PendingArrivals` / `AuthoritativeSimPins` / `GraceExpiresTick` / `RetireFenceTick` on dedicated server, session-scoped `FPT2` portal directives (`uint64_t WorldId`, `PortalLinkId`, `EnvRevision`), and `WorldId`-tagged `DifferentialWorldEncoder` packets.
7. **Phase 7 — Dedicated Underwater Optical Pass:** Implement Snell's window refraction, underwater Beer-Lambert extinction, caustics, particulates, and buoyancy driven by `UnderwaterOpticalProfile`.
