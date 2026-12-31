/*============================================================================================================================================
                                                               FERNLIBRARY.H
============================================================================================================================================*/
// 🧩 Fern species: every definition states anatomy and proportions taken from floras and verified photographs

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Crown-forming ferns of swamps and wet woods
[[nodiscard]] PlantSpecies FormulateOstrichFern();       // Matteuccia struthiopteris   - tapering plumes in a tight vase, podded spears
[[nodiscard]] PlantSpecies FormulateCinnamonFern();      // Osmundastrum cinnamomeum    - woolly axils, cinnamon tassel fronds
[[nodiscard]] PlantSpecies FormulateRoyalFern();         // Osmunda regalis             - spaced oblong pinnules, rusty tassel tips
[[nodiscard]] PlantSpecies FormulateLeatherFern();       // Acrostichum danaeifolium    - giant leathery straps on both sides of a stout rachis
[[nodiscard]] PlantSpecies FormulateLadyFern();          // Athyrium asplenioides       - toothed, lacy, red-stalked
[[nodiscard]] PlantSpecies FormulateSwordFern();         // Nephrolepis biserrata       - long pendulous ladders
[[nodiscard]] PlantSpecies FormulateWesternSwordFern();  // Polystichum munitum         - eared, bristle-toothed pinnae; redwood understorey

// Ferns that rise singly from creeping rhizomes
[[nodiscard]] PlantSpecies FormulateSensitiveFern();     // Onoclea sensibilis          - wavy lobes on a winged rachis, bead sticks
[[nodiscard]] PlantSpecies FormulateMarshFern();         // Thelypteris palustris       - slender, thin-textured colony
[[nodiscard]] PlantSpecies FormulateChainFern();         // Woodwardia virginica        - glossy dark stipes in standing water
[[nodiscard]] PlantSpecies FormulateSwampFern();         // Telmatoblechnum serrulatum  - stiff ladders, coppery when young
[[nodiscard]] PlantSpecies FormulateBracken();           // Pteridium aquilinum         - tripinnate triangle bent level above a tall stipe

// Ferns with a plan of their own
[[nodiscard]] PlantSpecies FormulateNorthernMaidenhair(); // Adiantum pedatum           - horseshoe fan on a lacquered fork
[[nodiscard]] PlantSpecies FormulateSouthernMaidenhair(); // Adiantum capillus-veneris  - fan segments on hair-fine stalks over seeps
[[nodiscard]] PlantSpecies FormulateBirdsNestFern();      // Asplenium nidus            - undivided straps around a deep nest

// Tree ferns
[[nodiscard]] PlantSpecies FormulateSoftTreeFern();       // Dicksonia antarctica       - massive root mantle, red-brown hair, dead skirt
[[nodiscard]] PlantSpecies FormulateCoinSpotTreeFern();   // Sphaeropteris cooperi      - slim trunk patterned with oval scars
[[nodiscard]] PlantSpecies FormulateWhekiTreeFern();      // Dicksonia squarrosa        - black trunk bristling with old stipes

void RegisterFernLibrary(PlantSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Herbaceous
