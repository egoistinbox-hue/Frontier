# Tropical Plants for the Procedural Catalogue

> **TL;DR**: Twenty-three tropical plants join the `Herbaceous` module: bananas, aroids, heliconias, gingers, prayer plants, bat flower and titan arum.
> They are built from leaf sheaths, vein-ruled blades and bracts, with flowers, fruits and root systems. Nothing references a texture. The 54 plants
> that were there before keep their geometry bit for bit.

| | Before | After |
| :--- | :--- | :--- |
| Plant species (`Herbaceous`) | 54 | 77 |
| Growth settings | 10 | 12, with wind damage and root system |
| Organ categories | 7 | 8, with roots |
| Lower side of a leaf | Same pigment as the upper side | A pigment of its own |

---

## 1. Apply

```bash
git checkout arena/3b48aa68-frontier
git apply --check frontier-tropical-plants.diff
git apply frontier-tropical-plants.diff
```

The diff was made against `3097b36`, the head of the branch when the work began. It also applies cleanly to `5da067a`, which was pushed in the meantime and touches no vegetation file. `CMakeLists.txt` and the species registry are already edited, so no other step is needed. No file under `Arboreal/` changes.

## 2. Species

Height, spread and triangles belong to seed 1 at the Hero tier.

| Species | Height x spread | Triangles | Anatomy that identifies it |
| :--- | :--- | :--- | :--- |
| *Musa acuminata* (`dessert_banana`) | 4.2 x 4.4 m | 2.75 M | Blotched column of sheaths, torn blades, fingers turned to the sky, maroon bud |
| *Musa basjoo* (`japanese_banana`) | 4.1 x 3.8 m | 1.95 M | Slim clump in papery sheaths, narrow yellow-green blades, ochre bud |
| *Ensete ventricosum* (`ethiopian_banana`) | 4.7 x 5.3 m | 1.77 M | Solitary, swollen foot, red midrib, hanging trunk of persistent bracts |
| *Ravenala madagascariensis* (`travellers_palm`) | 5.6 x 4.6 m | 1.18 M | One flat fan on a ringed trunk, stalks interlocked in chevrons |
| *Strelitzia reginae* (`crane_flower`) | 1.3 x 1.4 m | 0.83 M | Horizontal spathe, orange sepals, blue arrow petals, finger-thick roots |
| *Monstera deliciosa* (`swiss_cheese_plant`) | 1.6 x 2.2 m | 1.56 M | Straps and windows, entire young leaves, aerial roots, spathe and green cob |
| *Alocasia macrorrhizos* (`giant_taro`) | 1.8 x 2.1 m | 0.37 M | Rising arrowheads, fibrous trunk, long smooth spadix tip, scarlet berries |
| *Alocasia sanderiana* (`kris_plant`) | 0.5 x 0.7 m | 0.16 M | Scalloped dark blades with silver veins, purple below |
| *Colocasia esculenta* (`taro`) | 1.1 x 1.7 m | 0.44 M | Peltate, hanging blades with a purple eye, ringed corm, stolons |
| *Xanthosoma sagittifolium* (`arrowleaf_elephant_ear`) | 1.4 x 1.7 m | 0.34 M | Open sinus to the stalk, rooting trunk, bluish sheaths |
| *Philodendron bipinnatifidum* (`tree_philodendron`) | 2.2 x 2.1 m | 1.05 M | Twice-lobed blades, eye-shaped scars at the golden angle, hanging roots |
| *Philodendron gloriosum* (`velvet_philodendron`) | 0.5 x 1.5 m | 0.23 M | Creeping rhizome, velvet hearts, white bands along every vein |
| *Anthurium andraeanum* (`flamingo_flower`) | 0.5 x 0.6 m | 0.19 M | Flat lacquered heart behind the spadix, swollen leaf joint |
| *Caladium bicolor* (`angel_wings`) | 0.3 x 0.7 m | 0.23 M | Rose wash from the veins, green rim, small tuber |
| *Amorphophallus titanum* (`titan_arum`) | 2.7 x 3.3 m | 0.58 M | Pleated bell, furrowed column, single forked leaf, large tuber |
| *Heliconia rostrata* (`hanging_lobster_claw`) | 2.2 x 2.1 m | 1.38 M | Two ranks of folded beaks on a hanging zigzag stalk |
| *Heliconia bihai* (`macaw_flower`) | 2.8 x 2.6 m | 1.21 M | Upright ladder of green-keeled boats with flowers inside |
| *Etlingera elatior* (`torch_ginger`) | 2.9 x 3.1 m | 2.31 M | Arching two-ranked canes, reflexed bracts around a cone, bare flower stalks |
| *Zingiber spectabile* (`beehive_ginger`) | 1.5 x 1.5 m | 0.78 M | Honeycomb of cups that age from yellow to red |
| *Canna indica* (`indian_shot`) | 1.1 x 1.2 m | 0.62 M | Petal-like sterile stamens, warty capsules, starchy rhizome |
| *Goeppertia crotalifera* (`rattlesnake_plant`) | 1.3 x 1.5 m | 0.47 M | Flat golden spike of interlocked bracts |
| *Goeppertia makoyana* (`peacock_plant`) | 0.3 x 0.6 m | 0.22 M | Dark ovals of alternating length, purple below |
| *Tacca chantrieri* (`bat_flower`) | 0.6 x 1.0 m | 0.20 M | Two black wings, nodding flowers, thread-like bracts |

## 3. How they are built

| Unit | Responsibility |
| :--- | :--- |
| `SheathSurface` | Closed crescent wall around an axis. One section covers leaf sheath, gutter petiole, midrib and round stalk, so a leaf runs from corm to tip without a seam. Trunks with leaf scars, blotches |
| `BroadLamina` | Blade ruled along its lateral veins. Outline, relief, tears, lobes, windows and colour patterns read the same vein stations. New leaves stay rolled |
| `SheathedCrown` | Sheaths nested inside one another. Covers pseudostems, flat fans, elephant ears and leafy ginger canes. Suckers, hanging dead leaves, papery remains |
| `RhizomeGrowth` | Corms, rhizomes, stolons, cord roots, aerial roots, and stems that scramble on them |
| `BractSurface` | One rolled sheet for spathes, boats, scales and petals, and `BractSpike`, which arranges them in ranks or spirals |
| `TropicalInflorescence` | Banana bunch, crane flower, canna raceme, bat flower, titan arum with its single leaf |
| `TropicalLibrary` | Twenty-three species as plain numbers |

## 4. What separates look-alikes

| Pair | Difference that is modelled |
| :--- | :--- |
| Taro, giant taro | The taro stalk ends inside the blade and the tip hangs. The giant taro blade continues its stalk and points up |
| Taro, arrowleaf elephant ear | The sinus of the arrowleaf reaches the stalk, its rear lobes spread outward |
| Dessert, Japanese, Ethiopian banana | Blotched column and maroon bud; slim plain stems and ochre bud; swollen foot, red midrib, bracts that stay, no suckers |
| Swiss cheese plant, tree philodendron | Windows and simple straps on aerial roots; twice-lobed blades without windows on a scarred trunk |
| Hanging lobster claw, macaw flower | Hanging, folded beaks with yellow tips; upright, deep boats with a green keel |
| Torch ginger, beehive ginger | Large reflexed bracts around a cone of small ones; one kind of cup in a honeycomb |

Growth is part of the anatomy: banana suckers carry narrow leaves and no flower, young swiss cheese leaves are entire, and the newest leaf of most species is still rolled.

## 5. Changes to existing units

| Unit | Change |
| :--- | :--- |
| `PlantSpecies.h` | `OrganCategory::Root`, `LaminaSite::Breadth` |
| `PlantSite` | `OrganEntry` carries the pigment of the lower side. `FormulateTilted` moved here from `ShootGrowth.cpp`, because the new rules need it too |
| `StandConfiguration` | `wind_damage`, `root_system` |
| `MarshFlowerBlueprint` | `SpadixBloom` gained zones, a fruiting form and a rolled spathe instead of a second spadix class. Golden club and swamp lantern are unchanged |
| `HerbaceousGenerator` | Mirrored sheets (`two_sided_foliage`) take the colour of the lower side |
| `VegetationPortraits` | Lower leaf sides; `organ`, `pick`, `zoom` and `soil` |
| `PreviewExport` | Lower leaf sides, 16-bit normals, organ bounds for camera framing |

## 6. Detail tiers

| Tier | Dessert banana | Swiss cheese plant | Taro |
| :--- | :--- | :--- | :--- |
| Standard | 0.98 M triangles | 0.48 M | 0.21 M |
| Cinematic | 6.29 M | 3.71 M | 0.67 M |

In WebAssembly the 23 species took 0.05-0.5 s each at Standard and 0.1-2.7 s at Cinematic, with a module memory of at most 481 MB.

## 7. Validation

| Suite | Covers | Result |
| :--- | :--- | :--- |
| `HerbaceousGrowthValidation` | 77 plants: closed stems, equal seeds give equal plants, smallest and largest settings, all four tiers, engine network. New: hanging and rising blades, entire young and windowed adult leaves, wind tears, the flat fan, suckers, roots, flowers | PASSED, 0 failed expectations |
| `VegetationPortraitValidation` | One picture per plant and of eight trees | PASSED, 0 failed expectations |
| `ArborealGrowthValidation` | 27 trees, no source changed | PASSED, 0 failed expectations |
| Comparison with `3097b36` | Positions, normals, pigment and light of the 54 earlier plants, seeds 1 and 7 at Hero | Identical |

Compiled with GCC 12.2 and with Clang 19 for WebAssembly, using the warning options of the project. No new or changed file produced a warning.

## 8. Reproduce

```bash
python3 Automation/PrepareDependencies.py
cmake -S . -B Build/Editor -G Ninja -DFRONTIER_PROFILE=Editor -DBUILD_TESTING=OFF
cmake --build Build/Editor --target HerbaceousGrowthValidation VegetationPortraitValidation VegetationPortrait
ctest --test-dir Build/Editor -R "Herbaceous|Portrait" --output-on-failure
Build/Editor/VegetationPortrait herbaceous.hanging_lobster_claw bracts.png organ=3 yaw=30
```

The browser module is built from the same sources with WASI SDK 25, as described in [VegetationExpansionReport.md](VegetationExpansionReport.md).

## 9. Limits

- The CMake project was not configured here, because that needs the whole engine and its packages. The sources were compiled directly with the project's flags. A script confirmed that `CMakeLists.txt` lists every source file of the module exactly once.
- MSVC, desktop Clang and Android were not tried, and the plants were not viewed in the engine's own renderer or editor.
- The commit was not pushed, because this workspace has no write access to the repository.
- `Documentation/Plans/MarkdownStudioViewer.html` is a generated file and was left out. Run `python3 Automation/BuildMarkdownViewer.py`.
- Blades are sheets without thickness. In the engine, the colour of the lower side appears when `two_sided_foliage` is on.
- Roots are shorter than in nature, where those of a banana can run several metres.
- Fruit is modelled for the bananas, canna, swiss cheese plant and giant taro. Heliconia drupes and strelitzia capsules are missing. Kris plant and peacock plant do not flower.
- The traveller's palm is a young tree of under 6 m, and climbers stand without a host tree.
- *Philodendron bipinnatifidum* is now usually placed in *Thaumatophyllum*. It is listed under the requested genus.
- A seed gives the same plant every time within one build. Two compilers can round differently, so the browser and a native build may differ slightly.

## 10. Sources

| Subject | Source |
| :--- | :--- |
| Bananas | Flora of China vol. 24; PROSEA; Plants of the World Online (Kew); SANBI |
| Taro, giant taro | Flora of North America vol. 22; Flora of China vol. 23 |
| Swiss cheese plant | Monaco Nature Encyclopedia; African Plant Database; NC State Extension |
| Philodendrons | Plants of the World Online (Kew); NParks Flora and Fauna Web |
| Heliconias | Bangladesh Journal of Plant Taxonomy 15(2), 2008; NParks; Monaco Nature Encyclopedia |
| Traveller's palm, crane flower | Missouri Botanical Garden; SANBI |
| Torch ginger, bat flower | CABI Compendium; PIER; World Flora Online |
| Titan arum | Monaco Nature Encyclopedia |
| Colours, habits, silhouettes | Photographs on Wikimedia Commons, about 250 pictures. None is included or used as a texture |
