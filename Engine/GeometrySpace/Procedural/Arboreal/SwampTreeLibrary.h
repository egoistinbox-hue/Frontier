/*============================================================================================================================================
                                                             SWAMPTREELIBRARY.H
============================================================================================================================================*/
// 🧩 Wetland species: broadleaved, coniferous and palm trees of flooded ground, living and dead

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] TreeSpecies FormulateBaldCypress();     // Taxodium distichum  - fluted buttress, knees, flat feathery crown
[[nodiscard]] TreeSpecies FormulatePondCypress();     // Taxodium ascendens   - ribbed skirt, domed knees, upright thread foliage
[[nodiscard]] TreeSpecies FormulateWaterTupelo();     // Nyssa aquatica      - bottle-shaped foot, straight bole, broad leaves
[[nodiscard]] TreeSpecies FormulateSwampTupelo();     // Nyssa biflora        - conical ribbed foot, level boughs, small scarlet-turning leaves
[[nodiscard]] TreeSpecies FormulateRedMangrove();     // Rhizophora mangle   - stilt roots, droppers, leaf rosettes
[[nodiscard]] TreeSpecies FormulateSwampLiveOak();    // Quercus virginiana  - short bole, massive sprawling boughs
[[nodiscard]] TreeSpecies FormulateBlackWillow();     // Salix nigra         - leaning stems, hanging whips, narrow leaves
[[nodiscard]] TreeSpecies FormulateSwampRedMaple();   // Acer rubrum         - opposite branching, lobed leaves turning scarlet
[[nodiscard]] TreeSpecies FormulateStranglerFig();    // Ficus aurea         - fused root lattice, aerial pillars, dense crown
[[nodiscard]] TreeSpecies FormulateCypressSnag();     // Taxodium distichum  - dead, hollow, shedding its bark
[[nodiscard]] TreeSpecies FormulateBlackMangrove();   // Avicennia germinans - carpets of pencil roots, dark rounded crown
[[nodiscard]] TreeSpecies FormulateWhiteCedar();      // Chamaecyparis thyoides - narrow evergreen spire of scale sprays
[[nodiscard]] TreeSpecies FormulateRiverBirch();      // Betula nigra        - divided stems, salmon bark peeling in sheets
[[nodiscard]] TreeSpecies FormulateWaterHickory();    // Carya aquatica      - tall, shaggy, long pinnate leaves
[[nodiscard]] TreeSpecies FormulatePondApple();       // Annona glabra       - low crooked tree with hanging fruit

// Palms
[[nodiscard]] TreeSpecies FormulateSabalPalmetto();    // Sabal palmetto        - booted bole, arching fans, black berries
[[nodiscard]] TreeSpecies FormulateDwarfPalmetto();    // Sabal minor           - trunkless fans, tall fruit wands
[[nodiscard]] TreeSpecies FormulatePaurotisPalm();     // Acoelorraphe wrightii - fibre-wrapped clump, orange fruit
[[nodiscard]] TreeSpecies FormulateRoyalPalm();        // Roystonea regia       - pale column, crownshaft, plumes
[[nodiscard]] TreeSpecies FormulateAcaiPalm();         // Euterpe oleracea      - slim floodplain clump, purple tassels
[[nodiscard]] TreeSpecies FormulateMorichePalm();      // Mauritia flexuosa     - giant round fans, scaly fruit
[[nodiscard]] TreeSpecies FormulateNipaPalm();         // Nypa fruticans        - trunkless mangrove palm, fruit heads
[[nodiscard]] TreeSpecies FormulateMangroveDatePalm(); // Phoenix paludosa      - spiny thicket, small dates
[[nodiscard]] TreeSpecies FormulateCoconutPalm();      // Cocos nucifera        - curved ringed stem, coconuts

void RegisterSwampTreeLibrary(TreeSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Arboreal
