# 🧩 `Engine/Shaders/`

> **TL;DR**: Subsystem umbrella grouping 21 child `.slang` shader modules under `Engine/Shaders/`.

---

## Subdirectories

| Directory | Summary |
| :--- | :--- |
| [`Atmosphere/`](Atmosphere/README.md) | Neckel & Labs (1994) Sun Disc, 6x Multi-Moon & Starfield, SkyView LUT, unified single-source `PlanetaryClouds` (`CloudNoise`/`CloudDensity`/`CloudTransport`/`CloudAerialPerspective`), Height/Aerial Fog, and Lens Flare |
| [`Baking/`](Baking/README.md) | Unquantized RGBA32F -> RGBA8 channel synthesis for all 17 surface targets |
| `Botanical/` | Botanical SDF wind deformation compute shader (`BotanicalSdfWindDeform.slang`) |
| [`Colour/`](Colour/README.md) | Shared pure .slang GPU colour ramp LUT sampling, wrap/curve math, Oklab/LinearSrgb conversions, Kelvin blackbody & 3D lattice noise |
| [`ComponentEditor/`](ComponentEditor/README.md) | Compiled geometry shader supporting OpenPbrDirect (Zero GI) plus all 7 Component Editor inspection channels & MRT PickID |
| [`Compute/`](Compute/README.md) | Shared compute shader staging directory (reserved) |
| [`Deformable/`](Deformable/README.md) | Cage skinning, XPBD distance/bend, Neo-Hookean tet, tire carcass, and vertex motion atlas shaders (11 files) |
| [`DirectLighting/`](DirectLighting/README.md) | Plane-Aware Shadow Denoiser, Vogel Solar Frustum Raytracer + Chassis AO, `HybridConeShadowCompute`, `RefitWideBoundingTreeCompute`, & Shared 128 B / 64 B `BVH4` Ray Query Library |
| `DistanceField/` | SolidArc surface field evaluation shaders (`EvaluateSolidArcFieldCompute.slang`, `SolidArcSurfaceField.slang`) |
| `Fluid/` | 3D Eulerian / MacCormack fluid advection, vorticity, pressure, thermodynamics, tracer debris, and volume raymarch shaders (16 files) |
| `ForceFields/` | Bounded force evaluation, force field noise, force model evaluation, and GPU overlay rasterization shaders (4 files) |
| [`GeometricRaster/`](GeometricRaster/README.md) | Unified 2-Engine (`MatCap` & `OpenPbrDirect`) World Viewport Compute, Camera Visual Effects, Surface/UV/Gizmo Rasterization, & Pick Reduction |
| [`GlobalIllumination/`](GlobalIllumination/README.md) | Order 2 Real-Time GI (`StokesContourIrradianceCompute`, `SurfelRadiosityLatticeCompute`), Specular Glass Raytrace, & Order 3 Unified Deterministic Path Tracer (`GameRealtime` & `SceneFinalRender`) |
| [`Instrumentation/`](Instrumentation/README.md) | Cockpit surface, instrument primitive, and `FrontierOs*` 3D viewport/effects/screensaver shaders (6 files) |
| [`MaterialSpace/`](MaterialSpace/README.md) | Fast 5-ALU 32-byte BounceSlabEntry evaluation for secondary OpenPBR specular & refractive rays |
| `ParticleSpace/` | Particle simulation, spatial hash, collision, trail, XPBD, carrier solid, ribbon, strand, and sprite shaders (14 files) |
| [`Sketcher/`](Sketcher/README.md) | Shared CAD stroke expansion: homogeneous edge clipping, the six-corner pixel-width quad and its coverage ramp. |
| `SurfelGi/` | Surfel clipmap, depth pyramid, direct lighting, HiZ GTAO, radiosity commit/integrate, SVGF A-trous, and specular resolve shaders (18 files) |
| [`Texturing/`](Texturing/README.md) | Texture paint layer stack, stroke stamp, UV/spatial rasterization, thumbnail, and viewport resolve shaders (8 files) |
| [`Vector/`](Vector/README.md) | Resolves 2x SSAA SurfacePreviewImage + StackedPick into FinalColorImage (RGBA8) & FinalPickImage (RGBA32UI), plus GPU vector guides/knots/pins/marquee. |
| [`Visibility/`](Visibility/README.md) | Zero-G-Buffer Analytic Ray-Differential Barycentric Resolver, UV Footprint Jacobians, Motion Vectors, & Wave-Uniform OpenPBR Shade |

## Build & Verification

- Built as part of `FrontierEngine` in root `CMakeLists.txt` (ISO C++20).
- Validated by the repository's CTest suites under `Exhibits/` (`ctest --test-dir build-editor --output-on-failure`).
