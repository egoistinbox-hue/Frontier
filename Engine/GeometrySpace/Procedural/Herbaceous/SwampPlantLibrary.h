/*============================================================================================================================================
                                                            SWAMPPLANTLIBRARY.H
============================================================================================================================================*/
// 🧩 Swamp plants: floating pads and mats, emergent reeds and sedges, broad-leaved marsh plants and wetland ferns

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Floating
[[nodiscard]] PlantSpecies FormulateWhiteWaterLily(); // Nymphaea odorata         - slit round pads, many-petalled white flowers
[[nodiscard]] PlantSpecies FormulateSpatterdock();    // Nuphar advena            - heart-shaped leaves, yellow globes
[[nodiscard]] PlantSpecies FormulateAmericanLotus();  // Nelumbo lutea            - shield leaves held high, pods
[[nodiscard]] PlantSpecies FormulateWaterHyacinth();  // Pontederia crassipes     - floating rosettes on inflated stalks

// Duckweeds and floating ferns
[[nodiscard]] PlantSpecies FormulateDuckweed();       // Lemna minor              - packed mats of small lenses
[[nodiscard]] PlantSpecies FormulateGiantDuckweed();  // Spirodela polyrhiza      - round fronds, red below, root tufts
[[nodiscard]] PlantSpecies FormulateStarDuckweed();   // Lemna trisulca           - submerged branching chains
[[nodiscard]] PlantSpecies FormulateWatermeal();      // Wolffia columbiana       - millimetre-sized grains
[[nodiscard]] PlantSpecies FormulateMosquitoFern();   // Azolla caroliniana       - scale-clad, crimson-edged
[[nodiscard]] PlantSpecies FormulateWaterSpangles();  // Salvinia minima          - paired velvety leaves
[[nodiscard]] PlantSpecies FormulateDuckweedCarpet(); // several species          - natural mixture on one film

// Reeds, rushes and sedges
[[nodiscard]] PlantSpecies FormulateCommonReed();     // Phragmites australis     - tall leafy culms with plumes
[[nodiscard]] PlantSpecies FormulateCattail();        // Typha latifolia          - strap leaves, brown velvet spikes
[[nodiscard]] PlantSpecies FormulateSawgrass();       // Cladium jamaicense       - arching toothed blades
[[nodiscard]] PlantSpecies FormulateTussockSedge();   // Carex stricta            - fountains of blades on pedestals
[[nodiscard]] PlantSpecies FormulateWaterHorsetail(); // Equisetum fluviatile     - jointed stems with whorled branchlets

// Broad-leaved marsh plants
[[nodiscard]] PlantSpecies FormulatePickerelweed();   // Pontederia cordata       - lance-heart leaves, violet spikes
[[nodiscard]] PlantSpecies FormulateArrowhead();      // Sagittaria latifolia     - arrow leaves, white whorled flowers
[[nodiscard]] PlantSpecies FormulateLizardsTail();    // Saururus cernuus         - heart leaves, nodding white tails
[[nodiscard]] PlantSpecies FormulateBlueFlagIris();   // Iris virginica           - sword fans, violet-blue flowers

void RegisterSwampPlantLibrary(PlantSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Herbaceous
