/*============================================================================================================================================
                                                            STOREROOMGENERATOR.H
============================================================================================================================================*/
// 🧩 A plain brick storeroom: the smallest non-shanty building, showing how another programme reuses the Structural foundation

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

namespace Frontier::GeometrySpace::Structural
{

// Construct a brick storeroom with a ridge roof, true walls and no settlement.
[[nodiscard]] BuildingAssembly ConstructStoreroom(uint32_t Seed);

} // namespace Frontier::GeometrySpace::Structural
