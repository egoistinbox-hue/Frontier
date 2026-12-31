# 🧩 Swamp vegetation: procedural trees and plants

Two C++ modules that grow swamp vegetation as real geometry, with every leaf, petal and fruit modelled individually.
Nothing uses a texture. Colour is a scene-linear pigment stored per vertex.

| Module       | Path                                           | Species | Generator ids           |
|--------------|------------------------------------------------|---------|-------------------------|
| `Arboreal`   | `Engine/GeometrySpace/Procedural/Arboreal/`    | 27      | `arboreal.<token>`      |
| `Herbaceous` | `Engine/GeometrySpace/Procedural/Herbaceous/`  | 54      | `herbaceous.<token>`    |

Base: `SultanAladin/Frontier`, branch `arena/3b48aa68-frontier`, commit `b53161a`.
That branch already contains the first tree version, so the diff holds only what changed since then.

## What changed in this revision

| Request                                | Cause                                                                    | Change                                                                                             |
|----------------------------------------|--------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|
| Long thin branches, black willow first | Girth came only from the shoots a limb feeds; length was ignored         | `VascularSolver` adds a buckling law: a limb must be thick enough to carry its own length          |
| Bare whips on multi-stem trees         | Leaning stems left the shared crown outline and stopped branching        | Every stem keeps a crown of its own and straightens toward the light                               |
| One very long, thin root               | Root length was independent of root thickness                            | Length : diameter ceilings per root type; roots that cannot be thick enough land closer            |
| Water tupelo foot looked like a skirt  | Swelling was widest at the soil, and roots were measured from the pith   | Bottle profile with a belly, ribs and a neck; root reach now counts from the bark                  |
| Ferns looked flat and spiky            | Lobes were saw teeth, pinnae were too far apart, the crown was a lump    | New `FernBlueprint`: rounded lobes, bristling crowns, fiddleheads, spore stalks; 8 further species |
| Duckweed                               | Clover-like fronds overlapped at random                                  | One packed layer per water film; 7 mats, from watermeal grains to Azolla and Salvinia              |
| Palms with their fruit                 | One palm, no fruit                                                       | `PalmGrowth`, feather fronds, crownshafts and a fruit extension point; 9 palms                     |

## Species

| Group                       | Species                                                                                                                    |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------|
| Conifers                    | Bald cypress, pond cypress, Atlantic white cedar, cypress snag                                                             |
| Redwoods                    | Coast redwood, giant sequoia, dawn redwood                                                                                 |
| Broadleaf trees             | Water tupelo, swamp tupelo, swamp live oak, black willow, swamp red maple, river birch, water hickory, pond apple                        |
| Mangroves and figs          | Red mangrove, black mangrove, strangler fig                                                                                |
| Palms                       | Sabal palmetto, dwarf palmetto, paurotis, royal, açaí, moriche, nipa, mangrove date, coconut                               |
| Floating leaves             | White water lily, giant water lily, spatterdock, American lotus, sacred lotus, water hyacinth                               |
| Duckweeds, floating ferns   | Common, giant and star duckweed, watermeal, mosquito fern, water spangles, mixed carpet                                    |
| Reeds and sedges            | Common reed, broadleaf and narrowleaf cattail, American burr-reed, sawgrass, tussock sedge, water horsetail                  |
| Sedges and rushes           | Papyrus, woolgrass, fringed, bristly and whitetop sedge, softstem bulrush, common spikerush, soft rush                      |
| Marsh herbs                 | Pickerelweed, broadleaf arrowhead, lizard's tail, blue flag iris, golden club, swamp lantern, yellow pitcher plant, cardinal flower |
| Ferns                       | Ostrich, cinnamon, royal, giant leather, southern lady, giant sword, western sword, sensitive, marsh, Virginia chain, toothed swamp, bracken, northern and southern maidenhair, bird's-nest |
| Tree ferns                  | Soft, coin-spot, wheki                                                                                                      |
| Banana relatives            | Dessert, Japanese and Ethiopian banana, traveller's palm, crane flower                                                      |
| Aroids                      | Swiss cheese plant, giant taro, kris plant, taro, arrowleaf elephant ear, tree and velvet philodendron, flamingo flower, angel wings, titan arum |
| Heliconias and gingers      | Hanging lobster claw, macaw flower, torch ginger, beehive ginger, Indian shot                                               |
| Prayer plants, bat flowers  | Rattlesnake plant, peacock plant, bat flower                                                                                |

Fruit per palm: black berries (sabal, dwarf palmetto), orange to black berries (paurotis), red-purple drupes below the
crownshaft (royal), purple-black tassels (açaí), scaly chestnut fruit (moriche), packed nut heads (nipa), small dates
(mangrove date) and coconuts. Cypress cones, tupelo drupes, mangrove propagules, figs, hickory nuts and pond apples use
the same mechanism.

## Architecture

```text
Arboreal    TreeSpecies  → IGrowthRule[] → SolveLimbRadii → LimbSurfaceWelder → ArrangeFoliage → leaves, fruit
Herbaceous  PlantSpecies → PlaceShoots   → IShootRule[] per shoot              → SolveExposure
```

| Extension point    | Module     | Adds                                             | Existing implementations                                                                      |
|--------------------|------------|--------------------------------------------------|-----------------------------------------------------------------------------------------------|
| `IGrowthRule`      | Arboreal   | Limbs: stems, crowns, roots                      | `BoleGrowth`, `PalmStemGrowth`, `CrownGrowth`, five root rules                                 |
| `ISurfaceRelief`   | Arboreal   | Displacement of wood                             | Buttress, swelling, furrows, frond scars, crownshaft and others                               |
| `ILeafBlueprint`   | Arboreal   | One tree leaf                                    | `SimpleLamina`, `PalmateLamina`, `PinnateLeaf`, `FanFrond`, `FeatherFrond`, `NeedleSpray`, `CordSpray` and two earlier conifer sprays |
| `IFruitBlueprint`  | Arboreal   | One fruit cluster                                | `Infructescence`, `FruitHead`, `ScaledCone`                                                                 |
| `IShootRule`       | Herbaceous | One growth habit                                 | Rosette, culm, scape, floating mat, tussock, fern crown, rush tuft, sheathed crown, scrambler, cord root, aerial root, titan |
| `ILaminaBlueprint` | Herbaceous | One leaf, frond, fiddlehead or floating plant    | `RibbonLamina`, `PolarLamina`, `BladeLamina`, `FrondLamina`, `PedateLamina`, `StrapLamina`, `PitcherLamina`, `BroadLamina`, three floatlets |
| `IBloomBlueprint`  | Herbaceous | One flower or seed head                          | `WhorledBloom`, `VelvetSpike`, `FloretSpike`, `PanicleBloom`, `UmbelBloom`, `SedgeSpikes`, `BurrSpike`, `SpadixBloom`, `LippedSpike`, `BractSpike`, `HandRaceme`, `CraneFlower`, `CannaRaceme`, `BatFlower` |

`Herbaceous` reuses the random streams, vector algebra, surface type and light field of `Arboreal`, so it cannot be built
without it. Neither pipeline names a species or a rule, so new ones need no pipeline change.

## Integration

1. Check out `arena/3b48aa68-frontier` and apply the diff:

```sh
git apply swamp-vegetation.diff
```

2. The diff already edits the two shared files. No further step is needed:

| File                                                      | Edit                                                                          |
|-----------------------------------------------------------|-------------------------------------------------------------------------------|
| `CMakeLists.txt`                                          | Adds the new sources to `FrontierEngine` and registers two CTest targets       |
| `Engine/GeometrySpace/Procedural/ProceduralGeometry.cpp`  | One include and one call to `RegisterHerbaceousGenerators`                     |

3. The editor's generator picker still addresses its first eight generators by index and is unchanged.
   Reach vegetation by id, for example `Registry.FindGenerator("arboreal.royal_palm")`.

## Build requirements

- ISO C++20, the standard library, and the engine headers already in the repository. No new dependency.
- Sources are UTF-8 with Greek identifiers, as the formatting rules ask. MSVC needs `/utf-8`, which the root build sets.
- Preview only: Node.js 20 and WASI SDK 35. The engine needs neither.

## Usage

Through the procedural framework:

```cpp
using namespace Frontier::GeometrySpace;

ProceduralGeometryAsset Asset("arboreal.coconut_palm");
Asset.AccessParameters().SetSeed("seed", 42u);
Asset.AccessParameters().SetEnum("detail_tier", 1u);      // 0 distant, 1 standard, 2 hero, 3 cinematic
Asset.AccessParameters().SetFloat("fruiting", 1.5f);
if (Asset.EnsureUpToDate()) Upload(Asset.QueryOutput().Network);
```

Directly, with terrain and water:

```cpp
using namespace Frontier::GeometrySpace;

Herbaceous::StandConfiguration Configuration {};
Configuration.Seed            = 7u;
Configuration.WaterElevation  = 0.35f;                    // [m] above the stand origin
Configuration.GroundElevation = [](float X, float Y) { return SampleTerrain(X, Y); };

const auto* Species = Herbaceous::PlantSpeciesRegistry::Global().FindSpecies("duckweed_carpet");
const Herbaceous::StandGeometry Stand = Herbaceous::ConstructStand(*Species, Configuration);
```

`ConstructTree` and `ConstructStand` are deterministic and safe to call from worker threads. Register your own species
before those threads start.

| Module       | Part groups                                       |
|--------------|---------------------------------------------------|
| `Arboreal`   | 0 bole, 1 boughs, 2 roots, 3 foliage, 4 fruit     |
| `Herbaceous` | 0 stems, 1 leaves, 2 flowers and fruit            |

Leaves are single sheets. Set `two_sided_foliage` if a render path culls back faces.

## Configuration

Settings multiply the species profile, so 1.0 means typical. The seed alone already varies size, lean, branching, roots
and every leaf.

| Trees             | Range      | Plants        | Range      |
|-------------------|------------|---------------|------------|
| `stature`         | 0.5 to 1.5 | `stature`     | 0.5 to 1.6 |
| `girth`           | 0.6 to 1.6 | `shoot_count` | 0.2 to 2.0 |
| `crown_spread`    | 0.5 to 1.6 | `spread`      | 0.5 to 2.0 |
| `branch_density`  | 0.5 to 1.5 | `water_depth` | 0.0 to 2.0 |
| `gnarl`           | 0.0 to 2.5 | `leaf_count`  | 0.3 to 1.6 |
| `droop`           | -1 to 1    | `leaf_width`  | 0.6 to 1.5 |
| `asymmetry`       | 0.0 to 2.5 | `arch`        | 0.2 to 1.8 |
| `basal_flare`     | 0.2 to 1.8 | `variation`   | 0.0 to 2.0 |
| `root_exposure`   | 0.0 to 2.0 | `flowering`   | 0.0 to 2.5 |
| `foliage_density` | 0.0 to 1.6 | `senescence`  | 0.0 to 1.0 |
| `leaf_scale`      | 0.6 to 1.6 |               |            |
| `fruiting`        | 0.0 to 2.0 |               |            |
| `autumn_tint`     | 0.0 to 1.0 |               |            |

Palms have no branches or bark buttresses, so the crown, branching and flare settings do little for them.

## Adding a species

A species is data. This is a complete floating mat:

```cpp
PlantSpecies Species {};
Species.Token          = "minute_duckweed";
Species.VernacularName = "Minute duckweed";
Species.Assemblage     = "Duckweeds and floating ferns";
Species.WaterDepth     = 0.25f;
Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .Anchor = ShootAnchor::WaterSurface };
Species.ShootSequence  =
{
    std::make_shared<FloatingMatGrowth>(FloatingMatProfile
    {
        .Floatlet   = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0025f }),
        .PlantCount = { 6000.0f, 500.0f }, .Radius = 0.3f, .Packing = 0.62f,
    }),
};
Species.Pigment.Lamina = { 0.20f, 0.42f, 0.05f };
PlantSpeciesRegistry::Global().RegisterSpecies(Species);
```

A new palm lists `PalmStemGrowth`, a `FanFrond` or `FeatherFrond`, and a `FruitingProfile`. `FormulateCoconutPalm()` in
`SwampTreeLibrary.cpp` is a compact template. A new fern combines `CaudexGrowth` with one `RosetteGrowth` per leaf type:
living fronds, spore stalks and fiddleheads. See `FormulateCinnamonFern()`.

For a new habit, implement `IGrowthRule` or `IShootRule` and list it in a species. Both validation programs contain a
working rule defined outside the engine. Global registries must hold a species before the generators are registered,
otherwise call `RegisterArborealGenerators` or `RegisterHerbaceousGenerators` with your own registry afterwards.

## Validation

```sh
ctest -R "ArborealGrowthValidation|HerbaceousGrowthValidation" --output-on-failure
```

| Check                                                                        | Trees  | Plants |
|------------------------------------------------------------------------------|--------|--------|
| Wood and stems are closed, consistently wound manifolds, 6 seeds per species | Passed | Passed |
| Equal seeds reproduce geometry exactly; different seeds differ               | Passed | Passed |
| Limb and root proportions over 60 seeds per species                          | Passed | n/a    |
| Smallest, largest and malformed settings, uneven ground                      | Passed | Passed |
| Floating leaves follow the given water surface; floating plants never overlap a claimed footprint | n/a | Passed |
| Registry lookup, asset caching, `VerifyNetworkIntegrity`                     | Passed | Passed |
| Rule and species defined outside the engine                                  | Passed | Passed |

Compiled with GCC 12.2 on Linux with `-Wall -Wextra -Wpedantic -Wshadow -Wconversion`, linked against the engine sources
these modules depend on.

🚩 Not run: the complete engine build, CTest through CMake, MSVC, and rendering in the native editor.

## Preview

The page shows geometry grown by these same sources, compiled to WebAssembly through
`Exhibits/ArborealGrowth/Code/PreviewExport.cpp`. Its lighting, water disc and ground are viewing aids and not part of the
modules. It does not show how the native renderer will draw the plants.

## Limits

- Surfel GI, Nanite clustering and wind are not part of this work. Hero trees reach several million triangles, so use the
  distant or standard tier until a cluster hierarchy exists.
- Each floating plant is separate geometry. Instance one mat across a lake instead of enlarging it.
- Leaves are open sheets by design. The closed-surface guarantee covers wood and stems.
