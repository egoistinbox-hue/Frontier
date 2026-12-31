# Marine Flora: 84 Kelps, Seaweeds, Seagrasses and Tidal Plants

> **TL;DR**: `Engine/GeometrySpace/Procedural/MarineFlora/` grows 84 marine species as closed single-skin geometry, registers them as `marine.<token>`, and passes every check on 420 specimens. A CPU ray tracer supplies the proofs; the same C++ runs in the browser as WebAssembly.

| | |
| :--- | :--- |
| Written against | `ff0128e` (`arena/3b48aa68-frontier`) |
| Species | 84 in 8 libraries |
| Triangles at detail 1 | 6 thousand to 723 thousand, median about 65 thousand |
| Validation | 420 specimens, 43.7 million triangles, 0 failures |
| Proofs | 4 habitats, 84 portraits, 16 close-ups in `Exhibits/Images/MarineFlora/` |
| Web preview | `Exhibits/MarineFlora/Web/Preview/`, built into `Docs/MarineFlora.html` |

---

## 1. Species

| Library | Count | Examples |
| :--- | ---: | :--- |
| `KelpLibrary` | 17 | Giant kelp, bull kelp, oarweed, sugar kelp, wakame, sea palm, sea colander, furbelows |
| `WrackLibrary` | 12 | Bladder wrack, knotted wrack, thongweed, wireweed, gulfweed, Neptune's necklace |
| `BrownFanLibrary` | 6 | Peacock's tail, brown forkweed, oyster thief, acid kelp |
| `RedAlgaeLibrary` | 14 | Dulse, purple laver, Irish moss, Turkish towel, sea beech, limu kohu, red sea grapes |
| `CalcifiedAlgaeLibrary` | 5 | Coral weed, brittle coralline, maerl, two *Halimeda* |
| `GreenAlgaeLibrary` | 12 | Sea lettuce, velvet horn, four *Caulerpa* and *Udotea* relatives, mermaid's wineglass, sailor's eyeballs |
| `SeagrassLibrary` | 9 | Eelgrass, Neptune grass, turtle grass, manatee grass, tape seagrass, wire weed, surfgrass |
| `EstuaryLibrary` | 9 | Widgeon grass, tape grass, milfoil, stonewort, glasswort, cordgrass, mangrove seedling |

Every entry carries the accepted binomial, order and family, range, the features that identify it, habitat, ground, depth limits and how far it yields to water.

## 2. How a plant grows

The module follows `DrylandFlora`: organs leave openings cut into the skin that bears them, so nothing is placed beside or inside anything else. It builds on `Contiguous/ContiguousSurface` without changing it.

| Unit | Mechanism |
| :--- | :--- |
| `AxisShape` | One tube of rings. Equal half width and depth give a stipe; a small depth gives a two-sided blade with its own margin faces |
| `OrganPlan` | An axis, rows of organs on it, and what continues from its last ring. Plans nest, so a kelp is holdfast, stipe, float, blade |
| Opening tiers | Every organ gets its own pair of rings. Tiers never share a row, so 80 leaflets on one strap cannot collide |
| Strap division | The last ring is cut into two to thirteen straps that share crotch vertices. It forms digitate kelps, wracks, *Codium* and *Halimeda* |
| Perforation | Matching windows on both faces of a blade are joined through it. The sea colander has 209 real holes at detail 1 |
| Reach | Every vertex stores the distance walked from the anchorage. It is the lever for the surge |

Blade margins lean on the normal of the vertex beside them. Without that, a blade less than a millimetre thick is shaded like a cushion.

### Settings

| Setting | Range | Effect |
| :--- | :--- | :--- |
| `Seed` | any | Individual |
| `Detail` | 0.4 to 2 | Rings and columns |
| `Maturity` | 0 to 1 | Juvenile to full stature |
| `Fertility` | 0 to 1 | Receptacles, sporophylls, fruits, flower heads |
| `Current` | 0 to 1 m/s | Steady current along +X that the thallus has grown into |
| `Wear` | 0 to 1 | Grazed margins, bleached tips, lost organs, epiphytes; autumn red in glasswort |

## 3. Moving water

`EvaluateSurgeOffset` turns reach, stature and pliancy into an offset: a swell with a 6.5 s period, a cross swell, and flutter that is faster on small plants. The offset is zero at the anchorage and continuous over the skin, so a closed specimen stays closed while it moves. The web preview evaluates the same expression in its vertex shader.

## 4. Validation

`MarineFloraValidation` grows each species with five settings, from juvenile at detail 0.4 to adult at detail 1.6.

| Check | Result |
| :--- | :--- |
| One connected piece, no open edge, no disputed edge | 🟢 420 of 420 |
| Handles: 0, except the perforated sea colander | 🟢 |
| Skin doubled back on itself, limit 8 % | 🟢 largest value in the detail 1 run is 1.2 % |
| Finite positions, unit normals, pigment in range | 🟢 |
| Equal settings give equal geometry | 🟢 |
| Anchorage at rest and travel below the reach at 1 m/s | 🟢 |
| `marine.<token>` returns a `PolygonNetwork` with every face | 🟢 |
| WebAssembly and native triangle counts at the default settings | 🟢 equal for all 84 |

Results: `Exhibits/MarineFlora/Results/MarineFloraValidation.txt`.

## 5. Changes to existing files

| File | Change |
| :--- | :--- |
| `CMakeLists.txt` | Thirteen sources in `FrontierEngine`, test `MarineFloraValidation`, tool `MarinePortrait` |
| `ProceduralGeometry.cpp` | One include, one call to `RegisterMarineGenerators` |
| `Procedural/README.md`, `Exhibits/README.md`, `Plans/README.md`, `FolderStructure.md` | One entry each |

## 6. What was built and what was not

- 🟢 All new sources compile without warnings under GCC 12 with `-Wall -Wextra -Wpedantic`, and under Clang 19 for WebAssembly.
- 🟢 `cmake` configures and generates the repository in the Editor profile. The thirteen new engine sources, `ProceduralGeometry.cpp` and both exhibits compile with the repository's own flags.
- 🟢 The validation was linked with the engine's own procedural, network, primitive and codec sources.
- 🔴 The complete editor was not compiled, and MSVC was not tried.
- 🔴 The proofs are not frames of the Vulkan renderer. They show geometry, pigment and light of a CPU tracer.
- 🔴 `EvaluateSurgeOffset` runs on the CPU and in the web preview. No `.slang` shader calls it yet, so plants stand still in the engine viewport.

## 7. Limits

- Giant kelp, bull kelp and elk kelp are 4 to 9 m tall here. Old plants in nature reach 20 to 40 m; scale the instance or add fronds for a canopy at that depth.
- Filamentous species are heavy: wire weed and coral weed exceed 600 thousand triangles at detail 1. Use detail 0.4 for stands.
- Pigment is stored per vertex. There are no texture coordinates beyond the vein count, the same as in `DrylandFlora`.
- Blades can touch each other in dense crowns. Each plant is one closed surface, but the surface may cross itself where two blades meet.
- The web preview plants the habitats with the same random stream, but caps each at 3 million triangles (1.4 million on small screens). The heaviest species give up copies first, so its stands are thinner than the traced pictures.
