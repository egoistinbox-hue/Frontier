# One Catalogue of Dryland Plants and Bananas

> **TL;DR**: Three vegetation archives with 405 plants describe 202 different species. `Engine/GeometrySpace/Procedural/DrylandFlora/` keeps each species once, grows it as one closed skin from root to flower, and records which archive its growth rule came from.

| | Archive A | Archive B | Archive C | Unified |
| :--- | ---: | ---: | ---: | ---: |
| File | `cinematic-vegetation-asset-development.zip` | `desert-vegetation-and-banana-integration.zip` | `desert-vegetation-and-banana-integration (1).zip` | |
| Species | 122 | 140 | 143 | **202** |
| Found only there | 24 | 29 | 30 | |

---

## 1. How the archives were compared

1. Each archive's C++ was compiled unchanged and linked to one audit and one CPU renderer: same lens, sun, sky and soil.
2. All 405 plants were audited. Every one is a single closed surface, so the choice rests on botany and appearance.
3. Plants were matched by botanical name, not by token. That mattered twice:
   - `living_rock` is *Ariocarpus retusus* in A and *A. fissuratus* in B and C.
   - `carrion_flower` is *Stapelia gigantea* in A and *S. grandiflora* in C.

   Both pairs are kept; A's plants are now `seven_star_rock` and `giant_carrion_flower`.
4. Three names in A are synonyms of names in B and C and were merged: *Pachycereus schottii*, *Ferocactus cylindraceus*, *Mammillaria grahamii*.

B and C share one kernel. For 68 shared species their geometry is the same; those are credited to both.

## 2. What was combined

| Technique | From | Now used by |
| :--- | :--- | :--- |
| Fork saddle: bark runs through a division without a pinch | C | All forked trunks, including B's doum palm |
| Fan palms, windowed leaves, cephalium, bearded stems, palmate leaves | B | B's species |
| Date-palm fronds, umbels, creeping stems, arm sweep | C | C's species; arm sweep also on saguaro and cardon |
| Woody growth, tussocks, fronds, pseudostems | A | 37 species, among them both *Musa* |
| Rust-brown areole wool | A | Organ pipe cactus |
| Long candelabrum racemes | A | Bitter aloe |

## 3. What was repaired

| Fault in the archives | Repair |
| :--- | :--- |
| A step or loose-looking disc between trunk and root (B, C) and a hard rim above the taproot (A) | New root crown with rounded shoulder and buttresses; trunk collar with the girth and slope of the trunk |
| Swollen trunks pinched in at the soil | A caudex now keeps its girth down to the soil |
| *Hoodia* flowers built from petals that cut into each other | One fused saucer with a corona |
| Faceted ball fruits (A) | More rings, and a hollow where the flower sat |
| Close-up cameras blocked by other organs | `VantageSelection` scores places by what stands between organ and lens, up to three per organ |

## 4. Units

| Unit | Responsibility |
| :--- | :--- |
| `FloraCatalogue` | Names, family, range, features, archives and the reason for each choice |
| `SpecimenConstruction` | Grows an entry with its method, returns one `ContiguousSurface` |
| `VantageSelection` | Camera places for whole plant, root collar, joint, leaf, spines, flower, fruit, roots |
| `FloraGenerator` | Registers every entry as `flora.<token>` in `ProceduralGeometryRegistry` |
| `Contiguous/` | Kernel and libraries merged from B and C |
| `Grafted/` | Kernel and libraries of A, reduced to the species it won |

`herbaceous.dessert_banana`, `herbaceous.japanese_banana` and `herbaceous.ethiopian_banana` keep their ids and return the new plants.

## 5. Validation

| Run | Scope | Result |
| :--- | :--- | :--- |
| Independent audit, full detail, seed 1 | 202 species, 194 million triangles | 202 of 202: one part, no open edge, no edge with a wrong number of faces, no flipped face, no handle, positive volume |
| `DrylandFloraValidation … swift`: light detail, young plants, drought without flowers | 202 species, 606 specimens | 0 failed expectations. Doubled-back skin at most 6.7 % of the area; the limit is 8 % |
| Same runs: equal settings give equal plants, and `PolygonNetwork` finds a partner for every edge | 202 species | Passed |
| All five settings, with the dense 1.6 tier | First 30 species, 150 specimens | 0 failed expectations. **Not run for the other 172 species** |

The first run of the quick mode found two date palms at 8.2 %. Their leaflets now keep full density in every tier.

## 6. Limits

- The CMake project was not configured, because that needs the whole engine and its packages. The module, the registry, the validation and the changed engine files were compiled directly with GCC 12, and the module with Clang 19 for WebAssembly.
- The plants were not viewed in the engine's Vulkan renderer. Pictures come from the CPU renderer and from the browser.
- The audit proves connection, not separation. Neighbouring leaves, spines or flowers of a dense plant can still touch or cross in space.
- Plants from A have no juvenile form. Their age setting scales the adult.
- Botanical judgement rests on the archives' own sources and on general knowledge. Dimensions need a check against a flora before scientific use.
- Tall species are shown as younger plants, and roots are shorter than in nature.
