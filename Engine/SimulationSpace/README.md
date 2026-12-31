# 🧩 `Engine/SimulationSpace/`

> **TL;DR**: Subsystem umbrella grouping 6 child modules under `Engine/SimulationSpace/`.

---

## Subdirectories

| Directory | Summary |
| :--- | :--- |
| [`Deformable/`](Deformable/README.md) | Deformable soft-body, XPBD, Neo-Hookean FEM, cage, and vertex motion atlas runtime |
| `EffectLayers/` | `EffectLayerSpecification`, `EffectLayerStack`, and `SimulationCheckpointRing` (6 files) |
| `Fluid/` | `FluidGpuSolver`, `FluidPresetRegistry`, `FluidVolumeRenderer`, `SparseTileBank`, `TyreSmokeOutputLedger`, and `VehicleTyreFluidCoupling` (15 files) |
| `ForceFields/` | `BoundedForceModel`, `ForceFieldGpuUploader`, `ForceFieldRegister`, `ForceFieldSampler`, `ForceModelRegistry`, and `KeyTrackSampler` (13 files) |
| [`PhysicsSpace/`](PhysicsSpace/README.md) | JoltPhysics v5.6.0 rigid dynamics, breakable constraints, vehicle powertrain, broadphase collision channels & raycast/overlap queries |
| `Policies/` | `DeterministicDrivingPolicy` and `GameplayRulePolicy` (4 files) |

## Build & Verification

- Built as part of `FrontierEngine` in root `CMakeLists.txt` (ISO C++20).
- Validated by the repository's CTest suites under `Exhibits/` (`ctest --test-dir build-editor --output-on-failure`).
