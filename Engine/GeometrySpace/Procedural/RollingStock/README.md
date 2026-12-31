# `Engine/GeometrySpace/Procedural/RollingStock/`

> **TL;DR**: Seeded trams and trains from about 1905 to today (29 formations, 30 car types, 12 bogies, 6 couplings, 10 damage states) as an engine module. The core is machine-translated from the web generator in `train-demo.zip` and returns the same bytes: 57 of 57 validation trains are identical on every buffer. Written against commit `40ab6d4` (`arena/3b48aa68-frontier`).

---

## Files

| Path | Summary |
| :--- | :--- |
| `RollingStockGenerator.{h,cpp}` | Engine surface. `TrainRequest` in, `GeneratedTrain` out (typed vertex buffers for bodies, glazing, gangways, bogies, wheelsets, couplings, lettering). Also `WritePreviewDump` and the Structural bridge `AppendToBuildingSurface` |
| `RollingStockCore.generated.cpp` | The generator, translated statement for statement. Do not edit; regenerate |
| `ScriptValue.h` | Value runtime under the translated core: numbers, text, arrays, typed buffers, keyed collections, closures, left-to-right evaluation, and the browser engine's `sin cos exp asin atan atan2 pow hypot` |
| `EngineContent/RollingStock/CrashFields.bin` | Unpacked crash fields, 2,515,968 bytes: 7 solved load cases, 3 load steps each, on a 104 × 144 shell. Binary, so not in the text patch |
| `Exhibits/RollingStock/Code/RollingStockValidation.cpp` | Parity exhibit: builds a list of trains and writes one digest per buffer and field |
| `Automation/TranslateRollingStock.mjs` | The translator (TypeScript compiler API, no other dependency) |
| `Automation/RollingStockPortEntry.ts` | The surface that is bundled and translated |
| `Automation/RollingStockParity.mjs` | Web-side reference digests; `prepare` unpacks `CrashFields.bin` and writes the case list |
| `Automation/RollingStockProofRender.mjs` | Software rasteriser for preview dumps, and the geometry audit |
| `Automation/AssemblePortReport.mjs` | Joins both digest sets into the report and fills the numbers in this file |
| `Automation/BuildRollingStockPort.sh` | Bundle, translate, compile, link the exhibit |

## Use

```cpp
#include "Engine/GeometrySpace/Procedural/RollingStock/RollingStockGenerator.h"

using namespace Frontier::GeometrySpace::RollingStock;

const std::vector<uint8_t> Fields = ReadWholeFile("EngineContent/RollingStock/CrashFields.bin");
const RollingStockGenerator Generator(Fields);   // translate-time registries are built once, here

TrainRequest Request;
Request.Seed     = 1234u;
Request.Consist  = "SteamFreight";               // or "Seeded"; see Generator.ListConsists()
Request.CarCount = 6;
Request.Damage   = "Weathered";                  // see Generator.ListDamageStates()

const GeneratedTrain Train = Generator.ConstructTrain(Request);
for (const GeneratedCar& Car : Train.Cars)
{
    const SurfaceBuffers& Body = Train.Surfaces.at(Car.Surface);   // car-local, +X forward, +Y up from the rail head
    // Body.Position / Normal / Tint / Finishing / Damage / Index
}
```

Cars sit `Train.Spacing[I]` apart, centre to centre. A bogie stands at `RunningGear[K].X`; its wheelset is instanced at each `AxlePositions` entry, raised by `WheelRadius`. `WritePreviewDump` does exactly this placement on straight track.

With the Structural foundation present, `AppendToBuildingSurface(Buffers, Component, Target)` appends a surface to a `Structural::BuildingSurface`, the type the shanty and East Asian generators fill.

Everything the web demo receives (livery colours and pattern, lettering atlas, wreck poses, steam driver gear) is in the record returned by `ConstructUntyped`; read it with `Script::Get`.

## Regenerate after changing the web generator

```bash
bash Automation/BuildRollingStockPort.sh                      # bundle, translate, compile, link
node Automation/RollingStockParity.mjs prepare   .port/core.js .port/fields.js EngineContent/RollingStock/CrashFields.bin .port/Cases.txt
node Automation/RollingStockParity.mjs reference .port/core.js EngineContent/RollingStock/CrashFields.bin .port/Cases.txt .port/Reference.txt
.port/RollingStockValidation EngineContent/RollingStock/CrashFields.bin .port/Cases.txt .port/Native.txt
node Automation/AssemblePortReport.mjs                        # compares, writes the report
```

Run from the web demo's folder (`Experimental/RollingStock/`) with `FRONTIER_ROOT` pointing at the repository root.

## Build notes

- C++20, no dependency beyond the standard library. Registered in root `CMakeLists.txt` directly after `Shanty/ShantyGenerator.cpp` (hunk in the patch; it applies cleanly to the file at `40ab6d4`).
- **Floating-point contraction must be off for these two sources** (`-ffp-contract=off` on GCC and Clang; MSVC's default `/fp:precise` already complies). x86-64 without FMA is unaffected; ARM64 is affected. Without it the result is still a valid train, but not the same bytes as the web demo.
- Do not compile with `-ffast-math`.
- `FRONTIER_SCRIPT_PLATFORM_MATH` (bits: 1 sin/cos, 2 exp, 4 asin, 8 pow) switches a family back to the platform library.

## Validation

Measured with g++ (Debian 12.2.0-14+deb12u1) 12.2.0 · Node v20.20.2, V8 11.3.244.8-node.38 · Linux x86_64 · flags: -std=c++20 -O1 -ffp-contract=off.

| Check | Result |
| :--- | :--- |
| Trains identical on every digest | **57 of 57** (57 listed: every formation at seed 41, ten damage states on two trains, and eight free seeds) |
| Digests equal | 17,865 of 17,865 (one per buffer, record and field) |
| `FingerprintTrain` equal, computed on each side | 57 of 57 |
| Triangles compared | 105,564,278 |
| Mathematics against the JavaScript engine, bit for bit | over 200000 samples each, mismatches: atan2=0 (platform atan2=35632) sin=0 cos=0 exp=0 asin=0 pow=0 hypot=0 |
| Time | C++ takes 4.8× the web build's time over the same list |

Cases not identical: none.

The first comparison, on the generator as shipped and stopped after 34 cases, had 9,481 equal digests and 16 unequal, all in the turn angle of damaged bogies: the platform `atan2` differs from the browser's in the last bit. `sin`, `cos`, `exp`, `asin` and `pow` differed too for 0.5 to 10 percent of arguments, hidden by rounding into 32-bit buffers. The runtime now carries the browser's algorithms; `pow` deliberately reproduces the engine's grouping of one quotient, which differs from the published fdlibm source.

## Audit fixes carried by this module

| # | Defect in `train-demo.zip` | Fix (in the generator source, so both sides have it) |
| :--- | :--- | :--- |
| 1 | A dent in the middle of every raked cab front (regional, bilevel, metro, low-floor tram, modern electric): rake was read from the vertex's position around the section, not its height | `HullConstruction`: rake and chin read the height the vertex sits at. Fronts without rake are unchanged |
| 2 | Electric locomotive floor at 0.92 m passed through its 1.2 m wheels (184 and 176 body vertices inside wheel volumes) | `ElectricLocomotive`: sill at 1.24 m; under-floor boxes and data lettering follow |
| 3 | Four loose plates ahead of the locomotive nose, cut by the buffer stocks | One headstock per end, rooted under the full body section |
| 4 | Steam cylinders and saddle inside the single leading axle's wheel volume (44 to 46 vertices) | `SteamLocomotive`: the single pilot axle stands 1.02 m ahead of the cylinder centre instead of 0.35 m |
| 5 | Under-floor equipment inside the inner wheels of six-wheel trucks (10 to 18 vertices, seed-dependent) | `PassengerBody`: the clear span comes from the bogie fitted, never less than the former 1.85 m |

After the fixes, 58 formation builds report 0 open findings for inter-car overlap, running gear overlap, wheels past the body, body inside wheel volumes, geometry below the rail head, gangways, couplings, lettering and unsupported bodies. The audit measures whole cars; small fittings overlapping each other inside one car are checked by render only.

## Catalogue added

13 formations: `InterurbanTrain`, `PushPullRegional`, `BilevelPushPull`, `ContainerExpress`, `UnitTankTrain`, `ElectricFreight`, `DieselExpress`, `StainlessElectricExpress`, `BranchLocal`, `BoxcabExpress`, `DoubleHeadedSteam`, `CoalDrag`, `MixedTrain`. Two locomotives from existing parts: `BoxcabElectric`, `StainlessElectric`. Twelve saturated two-colour liveries, worn by about three seeds in five. Because the seed chooses among more formations, a seed number no longer gives the train it gave in the original zip.

## Limits

- The core is machine-translated and dynamically typed. It is exact, not idiomatic: `std::function` and reference counting throughout. Construct trains at load or bake time, never per frame.
- Reference cycles between closures are not reclaimed, so some memory stays held after each train. The amount was not measured.
- Compiled and run standalone with g++ 12 on x86-64 only. Not yet built inside the full engine, with MSVC, or on ARM.
- The Structural bridge is enabled by the presence of `StockSurface.h`. It passes `g++ -fsyntax-only` against the fetched `StockSurface.h`, `ConstructionAlgebra.h`, `GrowthAlgebra.h`, `GrowthRandom.h` and `MathConstants.h`; it has not been linked or run, and the validated binary was built without it.
- The typed structs do not yet mirror livery details, the lettering atlas, wreck poses or driver gear, and `TrainRequest` has no per-car overrides. All are available through `ConstructUntyped`.
- Generator only. The demo's material, scenery, camera and post-processing remain web code.
- Not registered with `ProceduralGeometryRegistry`; identifiers not checked against `BannedWordsVocabulary.md`.
