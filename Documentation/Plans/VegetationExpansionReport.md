# Fern Redesign, Redwoods and Wetland Expansion

> **TL;DR**: The fern generator has been replaced. Seven ferns, three redwoods, two swamp trees and sixteen wetland plants are new, and a
> `Cinematic` detail tier resolves veins, needles and cone scales. Everything is C++20 inside the two existing modules and is reachable
> through `ProceduralGeometryRegistry`. Nothing references a texture.

| | Before | After |
| :--- | :--- | :--- |
| Tree species (`Arboreal`) | 22 | 27 |
| Plant species (`Herbaceous`) | 31 | 54 |
| Ferns | 11, all built from one flat blade shape | 18, from undivided straps to fronds divided three times |
| Detail tiers | Distant, Standard, Hero | Distant, Standard, Hero, Cinematic |

---

## 1. Apply

```bash
git checkout arena/3b48aa68-frontier
git apply --check frontier-vegetation.diff
git apply frontier-vegetation.diff
```

The diff was made against `cef8f61`, the head of that branch. It also applies to `fbf0b26`, where the work began; the commits in between touch no
vegetation file. `CMakeLists.txt` and both species registries are already edited, so no other step is needed.

## 2. Species

| Group | New | Redesigned or refined | Unchanged, already present |
| :--- | :--- | :--- | :--- |
| Ferns | Western sword fern, bracken, northern maidenhair, southern maidenhair, bird's-nest fern | Ostrich, cinnamon, royal, giant leather, southern lady, giant sword, sensitive, marsh, Virginia chain, toothed swamp | |
| Tree ferns | Soft tree fern, coin-spot tree fern | Wheki | |
| Redwoods | Coast redwood, giant sequoia, dawn redwood | | |
| Swamp trees | Pond cypress, swamp tupelo | Bald cypress (feathers, cones, bark), water tupelo and black willow (bark) | |
| Sedges and rushes | Papyrus, woolgrass, fringed sedge, bristly sedge, whitetop sedge, softstem bulrush, common spikerush, soft rush | | Tussock sedge, sawgrass |
| Tall marsh | Narrowleaf cattail, American burr-reed | | Broadleaf cattail, common reed, water horsetail |
| Floating leaves | Giant water lily, sacred lotus | White water lily, American lotus, spatterdock (finer pads) | |
| Marsh herbs | Golden club, swamp lantern, yellow pitcher plant, cardinal flower | Pickerelweed, arrowhead (finer leaves) | Lizard's tail, blue flag iris |

Bald cypress, water tupelo, black willow, pickerelweed, cattail, water lily and American lotus were requested but already existed. They were
kept, and improved where the inspection found weak spots, so no species appears twice. A test compares every scientific name.

## 3. Ferns

The old generator built every pinna from three columns of vertices with a zigzag margin, on a round stalk. It could not fold, coil, twist or carry
spores on green tissue. The new one follows how a frond is built.

| Unit | Responsibility |
| :--- | :--- |
| `FrondAxis` | Path of any axis: weight, light, sweep, twist, and the coil of a frond that is still unrolling |
| `SegmentSurface` | Leaf tissue whose rows follow the lateral veins, so relief, teeth and colour share the same lines; sori, scales, hairs, spore grains |
| `FernBlueprint` | One division rule applied to itself up to three times; bead, pod and tassel fertile pinnae; pedate and strap fronds |
| `FernCrown` | Stem with broken stipes, coin scars or a root mantle, and groups of fronds that share one golden spiral |
| `FernLibrary` | Eighteen species as plain numbers |

- **Croziers** are the same blueprint at a young age. Pinnae are coiled inside the coil.
- **Colony ferns** root below the water and lengthen their stalks until the blade clears it.
- **Fertile fronds** differ per species: pods (ostrich), beads (sensitive), bare sporangia (royal, cinnamon), margin folds (maidenhair, bracken).
- **Variation** comes from age, lean toward one brighter side, twist, sway, browsing damage and per-pinna streams, never from scaling one frond.

`BladeCut`, `CrozierLamina` and `CaudexGrowth` were removed. Only the fern definitions and the roots of water hyacinth used them, and those roots
now use the new profile.

## 4. Redwoods and swamp trees

| Species | Height, seeds 1-4 | Diameter at 1.4 m | Traits |
| :--- | :--- | :--- | :--- |
| Coast redwood | 64-69 m | 3.4-3.8 m | Ridged fibrous bark, burls, dead stubs, basal sprouts, flat sprays with a waist at every annual increment |
| Giant sequoia | 54-58 m | 5.3-5.8 m | Cinnamon bark with ridges 10 cm deep, fire hollows, rope foliage in dense billows |
| Dawn redwood | 24-26 m | 1.1-1.2 m | Fluted bole, strictly opposite feathers, long-stalked cones |

- `ConiferBlueprint` adds `NeedleSpray` (two-ranked needles, shorter at every annual increment, strictly opposite in dawn redwood), `CordSpray`
  (spiral awl leaves of sequoia and pond cypress) and `ScaledCone` (every shield built with its furrow).
- `FireScar` burns the pointed hollow that old sequoias carry.
- `WoodRefinementProfile` spends bark detail near the ground. The column limit rose from 192 to 768, which also refines the thickest existing boles.
- `RamificationProfile::BoleCrossing` lengthens short shoots on giant boles. Limbs begin at the pith, so sprouts on a trunk two metres in radius
  used to end inside the wood. The validation suite found this.
- Foliage memory is reserved once instead of doubling, so a giant crown is no longer copied while it grows.

## 5. Wetland plants

| Unit | Adds |
| :--- | :--- |
| `SedgeBlueprint` | `RushTuftGrowth` (leafless round or three-edged culms), `UmbelBloom`, `SedgeSpikes`, `BurrSpike` |
| `MarshFlowerBlueprint` | `SpadixBloom` with an optional hood, `LippedSpike`, `PitcherLamina` |
| `LaminaBlueprint` | `BladeLamina`; upright rims and quilting for `PolarLamina` |
| `WetlandLibrary` | Sixteen species |

## 6. Detail tiers

| Tier | Preferred leaf edge | Use |
| :--- | :--- | :--- |
| Distant | 15 mm | Background |
| Standard | 6.5 mm | Middle distance, whole redwoods in real time |
| Hero | 3 mm | Close range; still the default |
| Cinematic | 1.5 mm | Macro shots; same organs as Hero with finer surfaces |

Leaf edges widen with stature and leaf count, so extreme settings cannot exhaust memory.

## 7. Validation

| Suite | Covers | Result |
| :--- | :--- | :--- |
| `HerbaceousGrowthValidation` | 54 plants: closed stems, equal seeds give equal plants, extreme settings, all four tiers, unrolling croziers, water, engine network | PASSED, 0 failed expectations |
| `ArborealGrowthValidation` | 27 trees: welded wood, limb girth over 60 seeds, redwood dimensions, bark edges at eye level (22-27 mm), conifer organs, engine network | PASSED, 0 failed expectations |
| `VegetationPortraitValidation` | 62 pictures: every plant and eight trees stand out from their surroundings | PASSED, 0 failed expectations |

Built with the project's own CMake (Ninja, GCC 12.2, `Editor` profile): the complete `FrontierEngine` library compiled and all four vegetation
targets linked, without a warning in any changed file. CTest then ran the three suites: 3 of 3 passed in 578 s. For that run the executables were
relinked from the 75 engine objects they need.

## 8. Reproduce

```bash
python3 Automation/PrepareDependencies.py
cmake -S . -B Build/Editor -G Ninja -DFRONTIER_PROFILE=Editor -DBUILD_TESTING=OFF
cmake --build Build/Editor --target ArborealGrowthValidation HerbaceousGrowthValidation VegetationPortraitValidation VegetationPortrait
ctest --test-dir Build/Editor -R "Growth|Portrait" --output-on-failure
Build/Editor/VegetationPortrait herbaceous.ostrich_fern ostrich.png detail=3 isolate=9 along=0.6 distance=0.27
```

`VegetationPortraitValidation` writes one picture per species into `Exhibits/Images/Vegetation/`. The browser viewer runs the same two modules,
compiled to WebAssembly with WASI SDK 25 through `Exhibits/ArborealGrowth/Code/PreviewExport.cpp`:

```bash
SOURCES=$(ls Engine/GeometrySpace/Procedural/{Arboreal,Herbaceous}/*.cpp | grep -v Generator.cpp)
clang++ --target=wasm32-wasip1 -std=c++20 -O3 -fno-exceptions -DNDEBUG -I. -mexec-model=reactor \
    -Wl,-z,stack-size=4194304 -Wl,--max-memory=4294967296 -Wl,--export=malloc \
    $SOURCES Engine/ColourSpace/TransferFunction.cpp Exhibits/ArborealGrowth/Code/PreviewExport.cpp -o vegetation.wasm
```

## 9. Limits

- **Configure with `-DBUILD_TESTING=OFF`.** With `ON` the branch cannot generate, with or without this diff: `CMakeLists.txt` registers 81 exhibit
  sources that the repository no longer contains. The vegetation suites have a switch of their own, `FRONTIER_VEGETATION_VALIDATION`, so they work
  either way once that list is repaired.
- Tested on Linux with GCC 12.2 only. MSVC, Clang on the desktop and Android were not tried.
- The new species were not viewed in the engine's own renderer or editor.
- Pictures come from the CPU rasterizer in `Exhibits/VegetationPortraits/`, not from the engine's Vulkan renderer.
- A seed reproduces its plant exactly within one build, not between builds. Compared with the native engine, the browser module gives the identical
  triangle count for 30 of 62 species. The others differ by up to 1 %, except water tupelo (2.4 %) and pond cypress (7.5 %). The sources are the
  same; most likely the maths libraries round differently and growth decisions amplify it. Species that existed before drift as well.
- Whole redwoods carry fewer, wider needles than nature, because a real crown holds tens of millions. Natural density appears in single sprays.
- A Hero coast redwood needs just under 1 GB in the viewer and has 6.6 million triangles. Use Standard in real time (2.7 million triangles, about 410 MB).
- `Documentation/Plans/MarkdownStudioViewer.html` is a 2 MB generated file and was left out of the diff. Run `python3 Automation/BuildMarkdownViewer.py`.

## 10. Sources

| Subject | Source |
| :--- | :--- |
| Ostrich fern, bracken, maidenhair | Flora of North America vol. 2; Gleason and Cronquist via SEINet; Hardy Fern Library |
| Soft tree fern, coin-spot tree fern | VicFlora; NC State Extension Plant Toolbox |
| Redwoods | The Gymnosperm Database (conifers.org); Jepson eFlora; Conifers Garden Encyclopedia |
| Habit, bark, sori, cones, flowers | iNaturalist taxon photographs of 28 species, used for study only and not redistributed |
