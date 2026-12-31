/*============================================================================================================================================
                                                              REDWOODLIBRARY.H
============================================================================================================================================*/
// 🧩 The three living redwoods, each with its own bark, crown architecture, foliage and cones

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] TreeSpecies FormulateCoastRedwood();  // Sequoia sempervirens          - tallest column, ridged fibrous bark, flat waisted sprays, basal sprouts
[[nodiscard]] TreeSpecies FormulateGiantSequoia();  // Sequoiadendron giganteum      - most massive bole, cinnamon bark, rope foliage in billows, fire hollows
[[nodiscard]] TreeSpecies FormulateDawnRedwood();   // Metasequoia glyptostroboides  - fluted cone-shaped deciduous tree with strictly opposite feathers

void RegisterRedwoodLibrary(TreeSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Arboreal
