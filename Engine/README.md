# 🧩 `Engine/`

> **TL;DR**: Cross-platform ISO C++20 engine root grouping 28 domain subdirectories across rendering, `.slang` shaders, geometry, B-rep CAD, procedural generation, materials, physics, particles, serialization, spatial acoustics, networking, `.Space` codecs, UI components, world partitioning, and authoring workspaces.

---

## Subdirectories

| Directory | Summary |
| :--- | :--- |
| [`AudioSpace/`](AudioSpace/README.md) | Real-time lock-free 3D spatial acoustics (`AudioExtension`), waveform decoding, VBAP/HRTF/Doppler, BVH4 occlusion, and native OS hardware endpoints |
| [`Codecs/`](Codecs/README.md) | Two-Tier Hybrid `.Space` container encoders and decoders (`SpaceContainerCodec`, `.ProjectSpace`, `.Revision`, `.GeometrySpace`, `.UVSpace`, `.MaterialSpace`, `.TextureSpace`, `.VectorSpace`, `.ColourSpace`, `.FontSpace`, `.Acoustic`, `.ComponentSpace`, `.SketcherSpace`, and `Simulation/`) |
| [`ColourSpace/`](ColourSpace/README.md) | Colorimetric transforms (`CIE XYZ`, `Linear sRGB`, `ACEScg`, `Rec.2020`, `Display P3`, `Oklab`), transfer curves, ramps, and `ColourAliasRepository` |
| [`ComponentClass/`](ComponentClass/README.md) | Modular `ComponentClass` asset descriptors, constraints, light/camera properties, response curves, and `ComponentInstanceStorage` |
| [`Components/`](Components/README.md) | Reusable C++20 UI library (`PixelSpace`, `WorkspaceDockContainer`, `ControlCentrePanel`, `ContentBrowserPanel`, `OutlinerPanel`, `ViewportPanel`, `InspectorPanel`, studio controls, vector icons, and `Instrumentation/`) |
| [`Configuration/`](Configuration/README.md) | Compile-time `Editor` / `Development` / `Shipping` profile enforcement (`BuildConfiguration`), `InputSettings`, and `ProjectSpaceRepository` |
| [`Constants/`](Constants/README.md) | Shared compile-time mathematical, physical, acoustic, time, and engine constants (`64 B` container alignment, `215 MiB` / `750 MiB` revision ceilings) |
| [`DistanceFieldSpace/`](DistanceFieldSpace/README.md) | Local signed distance volumes, compiled surface fields, and articulated capsule rigs (`LocalSignedDistanceVolume`, `CompiledSurfaceField`, `ArticulatedCapsuleRig`) |
| [`Editor/`](Editor/README.md) | Editor Explorer (`ProjectBrowser`, `ContentBrowser`) and `Inspectors/` compiled strictly under `FRONTIER_PROFILE_EDITOR=1` |
| [`GeometricRaster/`](GeometricRaster/README.md) | Vulkan 1.3 timeline-semaphore interchange, 64-bit visibility rasterization, `MatCap` & `OpenPbrDirect` world renderers, unified `Atmosphere/` (`PlanetaryClouds`), `Instrumentation/`, `SurfelGi/`, `Texturing/`, GPU baking, UV/vector rasterizers, and `TransformGizmo` |
| [`GeometrySpace/`](GeometrySpace/README.md) | Half-edge `PolygonNetwork`, `FacePartitionRegister`, analytic/sweep solids, topological selection, `Deformation/`, 6-solver fracture (`Fracture/`), procedural generators (`Procedural/`), and exact B-rep/NURBS kernel (`Parametric/`) |
| [`Input/`](Input/README.md) | Platform-neutral `InputExchange`, `InputExtension` lifecycle participant, and one-way `EditorInputExchange` → ImGui signal forwarder |
| [`Interchange/`](Interchange/README.md) | External industry format boundary: Wavefront OBJ, glTF 2.0, STEP, binary `FCT1` vehicle triangle streams, and CSS/SVG/Adobe/GIMP colour ramps |
| [`Lifecycle/`](Lifecycle/README.md) | Profile-gated lifecycles (`RuntimeLifecycle`, `WorkspaceLifecycle`, `EditorLifecycle` World Editor), `DesktopWorkspaceLaunch`, and 9 standalone desktop executables |
| [`MaterialSpace/`](MaterialSpace/README.md) | Universal 10-lobe OpenPBR 1.1 + Glinty `SurfaceMaterial`, `128 B` bindless `CompactMaterialRegister`, `BounceLayerSummary`, and `DynamicMaterialCompiler` |
| [`Mathematics/`](Mathematics/README.md) | Right-handed `Axis3D` / `Axis2D` coordinates, `SpatialTransform`, and `16 B`-aligned C++20 ↔ `.slang` layout structures |
| [`NetworkingSpace/`](NetworkingSpace/README.md) | Distributed simulation (`NetworkingExtension`), `'FP1'` CRC32C framing, sector-relative 24-bit sub-mm delta encoding, and UDP/STUN/relay transports |
| [`ParticleSpace/`](ParticleSpace/README.md) | Unified particle simulator, spatial hash, carrier solids, firework pattern sampler, XPBD network builder, and GPU renderer |
| [`Serialization/`](Serialization/README.md) | Sectioned document container codecs, `MemoryMappedFileView`, atomic file writer, content hashing (`xxHash64`), and dependency-order ledger |
| [`Shaders/`](Shaders/README.md) | Unified **Slang (`.slang`)** shader library across 21 domain directories (incl. `Atmosphere/`, `Botanical/`, `Deformable/`, `DistanceField/`, `Fluid/`, `ForceFields/`, `Instrumentation/`, `ParticleSpace/`, `SurfelGi/`, `Texturing/`) |
| [`SimulationSpace/`](SimulationSpace/README.md) | JoltPhysics v5.6.0 rigid-body dynamics (`PhysicsSpace/`), `Deformable/`, `EffectLayers/`, `Fluid/`, `ForceFields/`, and `Policies/` |
| [`SpatialAcceleration/`](SpatialAcceleration/README.md) | 128-triangle hierarchical `ClusterPyramid` LODs with seam-locked QEM collapse and `128 B` 4-Wide SAH `WideBoundingNetwork` (`BVH4`) |
| [`Threading/`](Threading/README.md) | Lock-free synchronization (`SpinLock`, `AtomicQueue`, `CompletionCounter`, `ThreadProgressionTracker`), 4-tier `TaskScheduler` / `ExecutionChannels`, `AudioThread`, `PhysicsThread`, `DocumentStreamThread`, and `WorkspaceThread` |
| [`Tools/`](Tools/README.md) | Deterministic `DefaultContentGenerator` utility populating and verifying Frontier's default `Content/` `.Space` repository |
| [`Windowing/`](Windowing/README.md) | Cross-platform window and surface interface (`PlatformWindowDesktop`, `PlatformWindowStub`) with directive masks and fullscreen transitions |
| [`Workspaces/`](Workspaces/README.md) | Multi-document session infrastructure (`WorkspaceCapabilityRegister`, `Revision/`) and domain workspaces (`FrontierWorld`, `UV`, `Pattern`, `Stamp`, `Baking`, `Fracture`, `Sketcher`, `Material`, `ComponentEditor`, `Simulation/`) |
| [`World/`](World/README.md) | Contiguous SoA `WorldInstanceRegister`, `CategoryInstances`, `PortalProjection`, and `WorldSceneSyncAdapter` |
| [`WorldPartition/`](WorldPartition/README.md) | Region catalogue, TOML manifest, replication, field sampler, `WorldPartitionDivision`, and portal-swapped `WorldBundleTransition` |

## Build & Verification

- Built as part of `FrontierEngine` in root `CMakeLists.txt` (ISO C++20).
- Validated by the repository's 58 CTest suites under `Exhibits/` (`ctest --test-dir Build/Editor --output-on-failure`).
