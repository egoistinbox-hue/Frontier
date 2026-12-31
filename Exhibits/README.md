# Exhibits

Retain validation code, actual captures, and reproducible results here.

```text
<ValidationName>/
├── README.md   # Claim, reproduction steps, environment, revision, limitations
├── Code/       # Code producing retained results
├── Images/     # Actual captures when applicable
└── Results/    # Tables, reports, and measurements
```

Use technical names conforming to the naming skill. Do not create empty evidence placeholders.
Reuse production engine code rather than copy it. Do not claim a mirror proves native rendering parity.
See `Documentation/Rules/Evidence.md` at repository root.

## Current exhibits & validations

- `ArborealGrowth/`: `Arboreal` tree generator validation & preview export (v2, 27 species incl. three redwoods).
- `HerbaceousGrowth/`: `Herbaceous` plant generator validation (77 species incl. 18 ferns and 23 tropical plants).
- `VegetationPortraits/`: CPU rasterizer that writes a lit `.png` of every plant, redwood and cypress into `Exhibits/Images/Vegetation/`.
- `ShantyBuildings/`: `Shanty` / `Structural` generator validation (`317/320`; `Extended shack` `p5` rafter overload `37/40`, max `util 1.18`) & preview export.
- `AsianLanterns/`: `EastAsian` lantern generators (28 designs) and their shared joinery foundation: surface-contact audit, registry validation, pavilion bay, CPU ray-traced proofs (`Images/01..03.png`).
- `DrylandFlora/`: Unified **202-species** dryland plants & bananas validation (`DrylandFloraValidation.cpp`), C web exchange (`DrylandFloraWebExchange.cpp`), and WASI build script (`Web/BuildFloraModule.sh`).
- `MarineFlora/`: **84-species** kelp, seaweed, seagrass and estuary validation (`MarineFloraValidation.cpp`), CPU ray-traced underwater proofs (`MarinePortrait`, `Images/MarineFlora/`), C web exchange (`MarineFloraWebExchange.cpp`) and the runnable web preview (`Web/BuildPreview.sh`).
- `ShipwrightYard/`: Consolidated C++ ship port validation, `ReferenceParityTool`, `ShipwrightPortrait`, and proof renders (`Images/01..10.png`; `21` vessels, `14` wrecks, `FibrousSplintering`, `StructuralSpace`, `RiggingDynamics`).
- `RollingStock/`: Seeded tram/train parity exhibit (`RollingStockValidation.cpp` + `Results/`; `57/57` matching digests vs web reference).
- `MotionLab/`: Three.js creature/robot viewer, Desert rock formations (`Desert/`), tests, and tools (imported from `egoistm1inbox/Frontier@068a70b`).
- `Networking/`: Platform-refusal evidence and networking captures (moved from `VisualProof/Networking/` in `542d8e5`).
- `DensityAB/`: Density A/B comparison artifacts.
- `WorldPartition/`: World partition and portal bundle validation & docs.

> Note: `Exhibits/AutoSpaceWorkspaceValidation.cpp` is the active CMake-registered validation source present in this checkout. Legacy Oct-2026 exhibit folders were removed in cleanup.
