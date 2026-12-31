# `Engine/GeometrySpace/Procedural/`

> **TL;DR**: Extensible procedural geometry framework (`IProceduralGeometryGenerator`, `ProceduralGeometryRegistry`, `ProceduralGeometryAsset`) hosting 10 generator subsystems wired into `CMakeLists.txt`.

---

## Subdirectories & Root Files

| Path | Summary |
| :--- | :--- |
| `ProceduralGeometry.{h,cpp}` | Core registry, domain enum (`Analytic`, `ParametricSurface`, `Botanical`, `Architectural`, `Automotive`), and generator registration hooks |
| `Arboreal/` | Tree generator v2 (27 species: `SwampTreeLibrary`, `RedwoodLibrary`; `ArborealGenerator`, `CrownGrowth`, `PalmGrowth`, `RootGrowth`, `LimbSurfaceWelder`, `VascularSolver`, `LeafBlueprint`, `CompoundLeafBlueprint`, `ConiferBlueprint`, `FruitBlueprint`) — validated by `Exhibits/ArborealGrowth/` |
| `Botanical/` | Botanical species schema, thin-leaf SDF, welded manifold, thumbnail baker, and world partition helpers (`BotanicalGenerator`) |
| `DrylandFlora/` | Unified dryland & banana catalogue (**202 species**, `flora.<token>`, closed single-skin root-to-flower geometry merging `Contiguous/` + `Grafted/`, `FloraCatalogue`, `SpecimenConstruction`, `VantageSelection`, `FloraGenerator`) — validated by `Exhibits/DrylandFlora/` |
| `EastAsian/` | Joinery foundation for East Asian work (`PlanFigure`, `ProfileSurface`, `SculptedOrnament`, `TimberJoinery`, `EavesConstruction`, `SuspensionFitting`) and 28 lanterns on top of it (`Lantern/LanternGenerator`, `LanternGeometryGenerator`, `lantern.<token>`) — validated by `Exhibits/AsianLanterns/`; see [`EastAsian/README.md`](EastAsian/README.md) |
| `Herbaceous/` | Plant generator (77 species: `SwampPlantLibrary`, `FernLibrary`, `WetlandLibrary`, `TropicalLibrary`; `HerbaceousGenerator`, `FernBlueprint`, `FernCrown`, `FrondAxis`, `SegmentSurface`, `SedgeBlueprint`, `MarshFlowerBlueprint`, `BloomBlueprint`, `FloatletBlueprint`, `LaminaBlueprint`, `ShootGrowth`, `SheathedCrown`, `RhizomeGrowth`, `SheathSurface`, `BroadLamina`, `BractSurface`, `TropicalInflorescence`, `StandConstruction`) — validated by `Exhibits/HerbaceousGrowth/`; portraits by `Exhibits/VegetationPortraits/` |
| `MarineFlora/` | Kelps, seaweeds, calcified algae, seagrasses and estuary plants (**84 species**, `marine.<token>`, one closed skin from holdfast to tip on `Contiguous/ContiguousSurface`; `ThallusGrowth`, `ThallusFormulation`, eight libraries, `MarineRegister`, `CurrentDeformation`, `MarineGenerator`) — validated and rendered by `Exhibits/MarineFlora/`; see [`MarineFlora/README.md`](MarineFlora/README.md) |
| `Nautical/` | Consolidated Shipwright port (`21` vessels, `14` wreck sites, figureheads, hull/prow/stern/rig/outfit, `GroundField`, `WreckConstruction`) — validated by `Exhibits/ShipwrightYard/` |
| `RollingStock/` | Seeded trams and trains (`29` formations, `30` car types, `12` bogies, `6` couplings, `10` damage states; `RollingStockGenerator`, `RollingStockCore.generated.cpp`, `ScriptValue.h`, `EngineContent/RollingStock/CrashFields.bin`) — validated by `Exhibits/RollingStock/` (`57/57` parity digests) |
| `Shanty/` | Procedural shanty building generator (`ShantyGenerator`) — validated by `Exhibits/ShantyBuildings/` |
| `Structural/` | Structural framing & enclosure builders (`BuildingAssembly`, `EnclosureConstruction`, `LoosePlastic`, `StockSurface`, `StoreroomGenerator`, `AssemblyAudit`, `SurfaceContactAudit`, `ConstructionAlgebra`) |

## Build & Verification

- Registered in root `CMakeLists.txt` (`20` `Arboreal/*.cpp`, `41` `DrylandFlora/**/*.cpp`, `25` `Herbaceous/*.cpp`, `13` `MarineFlora/*.cpp`, `14` `Nautical/*.cpp`, `2` `RollingStock/*.cpp`, `6` `Structural/*.cpp`, `1` `Shanty/ShantyGenerator.cpp`, plus `Botanical/` and `ProceduralGeometry.cpp`).
- Standalone validation suites: `Exhibits/ArborealGrowth/Code/ArborealGrowthValidation.cpp` (27 species, passed), `Exhibits/DrylandFlora/Code/DrylandFloraValidation.cpp` (202 species), `Exhibits/HerbaceousGrowth/Code/HerbaceousGrowthValidation.cpp` (77 species, passed), `Exhibits/MarineFlora/Code/MarineFloraValidation.cpp` (84 species, passed), `Exhibits/ShipwrightYard/Code/ShipwrightValidation.cpp`, `Exhibits/ShantyBuildings/Code/ShantyBuildingsValidation.cpp` (`317/320`; pre-existing `Extended shack` `p5` rafter overload `37/40`, max `util 1.18`).
