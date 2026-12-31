/*============================================================================================================================================
                                                          STERNCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Transom, window bands, quarter galleries, taffrail crest and great lanterns

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/HullConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

void ConstructStern(ConstructionPlan& Plan);
void ConstructLantern(ConstructionPlan& Plan, const Axis3& Foot, double Scale, double Power, bool Hanging = false);

} // namespace Frontier::GeometrySpace::Nautical
