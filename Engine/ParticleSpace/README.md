# `Engine/ParticleSpace/`

> **TL;DR**: Deterministic particle simulation, spatial hashing, carrier solids, firework pattern sampling, XPBD network building, and GPU rendering (`19` files, wired in `CMakeLists.txt`).

---

## Files

| File | Purpose |
| :--- | :--- |
| `CarrierSolidRegistry.{h,cpp}` | Registry of interactive carrier solid bodies colliding with particle streams |
| `FireworkPatternSampler.{h,cpp}` | Burst/pattern sampler for deterministic firework emitters |
| `ParticleCloudTypes.h` | Shared particle cloud data structures |
| `ParticleGpuRenderer.{h,cpp}` | GPU rendering pipeline driver for `Engine/Shaders/ParticleSpace/` |
| `ParticleGpuSimulation.{h,cpp}` | GPU compute simulation dispatcher |
| `ParticleSpatialHash.{h,cpp}` | Spatial hash grid builder and lookup for neighbor queries |
| `ParticleTemplateRegistry.{h,cpp}` | Preset/template registry |
| `ParticleUnifiedParameters.{h,cpp}` | Unified simulation parameter definitions |
| `ParticleUnifiedSimulator.{h,cpp}` | Deterministic C++20 particle simulator (`ParticleBallBody`, effectors, ForceFields coupling) |
| `ParticleXpbdNetworkBuilder.{h,cpp}` | XPBD constraint network construction for particle systems |

## Namespaces & Build

- **Namespace**: `Frontier::ParticleSpace`
- **Build**: Built as part of `FrontierEngine` in root `CMakeLists.txt` (`15` references). Shaders live in `Engine/Shaders/ParticleSpace/`.
