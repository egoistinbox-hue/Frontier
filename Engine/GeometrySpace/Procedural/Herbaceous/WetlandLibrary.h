/*============================================================================================================================================
                                                              WETLANDLIBRARY.H
============================================================================================================================================*/
// 🧩 Wetland species beyond the first swamp library: sedges, rushes, cattail, lotus, giant water lily and marsh herbs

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

// Rushes and leafless sedges
[[nodiscard]] PlantSpecies FormulateSoftRush();          // Juncus effusus                 - fountain of green needles with side cymes
[[nodiscard]] PlantSpecies FormulateSpikerush();         // Eleocharis palustris           - one brown spikelet on every culm
[[nodiscard]] PlantSpecies FormulateSoftstemBulrush();   // Schoenoplectus tabernaemontani - tall pithy culms in open water
[[nodiscard]] PlantSpecies FormulatePapyrus();           // Cyperus papyrus                - three-edged culms with thread mops
[[nodiscard]] PlantSpecies FormulateWhitetopSedge();     // Rhynchospora colorata          - white star bracts

// Leafy sedges
[[nodiscard]] PlantSpecies FormulateFringedSedge();      // Carex crinita                  - hanging catkin-like spikes
[[nodiscard]] PlantSpecies FormulateBottlebrushSedge();  // Carex comosa                   - bristling yellow-green brushes
[[nodiscard]] PlantSpecies FormulateWoolgrass();         // Scirpus cyperinus              - drooping woolly plumes

// Tall marsh
[[nodiscard]] PlantSpecies FormulateNarrowleafCattail(); // Typha angustifolia             - slim leaves, naked gap between both spikes
[[nodiscard]] PlantSpecies FormulateBurreed();           // Sparganium americanum          - spiny balls on a zigzag axis

// Floating leaves
[[nodiscard]] PlantSpecies FormulateSacredLotus();       // Nelumbo nucifera               - blue-green shields, pink flowers
[[nodiscard]] PlantSpecies FormulateVictoria();          // Victoria amazonica             - metre-wide trays with upright rims

// Marsh herbs
[[nodiscard]] PlantSpecies FormulateGoldenClub();        // Orontium aquaticum             - velvet leaves, white and gold clubs
[[nodiscard]] PlantSpecies FormulateSwampLantern();      // Lysichiton americanus          - yellow hoods of redwood swamps
[[nodiscard]] PlantSpecies FormulateYellowPitcher();     // Sarracenia flava               - veined trumpets with lids
[[nodiscard]] PlantSpecies FormulateCardinalFlower();    // Lobelia cardinalis             - scarlet two-lipped racemes

void RegisterWetlandLibrary(PlantSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Herbaceous
