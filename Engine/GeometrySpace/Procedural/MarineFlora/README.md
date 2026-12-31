# `Engine/GeometrySpace/Procedural/MarineFlora/`

> **TL;DR**: 84 kelps, seaweeds, seagrasses and tidal plants, each grown as one closed skin and offered to `ProceduralGeometryRegistry` as `marine.<token>`.

| File | Purpose |
| :--- | :--- |
| `MarineSpecies.h` | `MarineSettings`, `MarineSpecimen`, `MarineEntry`, habitat enumerations, meaning of every `TissueCategory` under water |
| `ThallusGrowth.{h,cpp}` | `AxisShape` (one tube of rings) and `OrganPlan` (what grows on it); openings, strap division, perforation, recursion |
| `ThallusFormulation.{h,cpp}` | Shared organs: stipe, blade, bladder, filament, holdfast with haptera, crown, rhizome, forked thallus |
| `KelpLibrary.cpp` … `EstuaryLibrary.cpp` | One growth rule and one entry per species |
| `MarineRegister.{h,cpp}` | `EnumerateMarineFlora`, `RetrieveMarineEntry`, `ConstructMarineSpecimen` |
| `CurrentDeformation.{h,cpp}` | `EvaluateSurgeOffset`: swell and flutter from the reach stored with every vertex |
| `MarineGenerator.{h,cpp}` | Registry generators, parameter schema, conversion to `PolygonNetwork` |

## Grow a plant

```cpp
const MarineFlora::MarineEntry* Entry    = MarineFlora::RetrieveMarineEntry("giant_kelp");
const MarineFlora::MarineSpecimen Kelp   = MarineFlora::ConstructMarineSpecimen(*Entry, { .Seed = 7u, .Detail = 1.0f, .Current = 0.4f });
```

## Add a species

1. Write `FormulateX` in the library that fits. Return an `OrganPlan`; start with `FormulateHoldfast` or `FormulateRhizome`.
2. Add one line to `Entries` in the same file.
3. Run `MarineFloraValidation`. The registry, the web preview and `MarinePortrait` pick the species up from `EnumerateMarineFlora`.
