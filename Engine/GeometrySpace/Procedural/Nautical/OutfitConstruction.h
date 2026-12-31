/*============================================================================================================================================
                                                          OUTFITCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Guns, port lids, deck gear, boats and cabin fittings, plus the loose cargo pieces wreck sites scatter on the ground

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

void ConstructOutfit(ConstructionPlan& Plan);

void ConstructBarrel(TimberLedger& Ledger, const Axis3& Foot, const Axis3& Axis, double Height, double Radius, const Axis3& Tint = { 0.16, 0.098, 0.05 });
void ConstructCrate(TimberLedger& Ledger, const Axis3& Centre, double Half, double Turn);
void ConstructChest(TimberLedger& Ledger, const Axis3& Foot, double Half, double Turn, bool Brimming);

} // namespace Frontier::GeometrySpace::Nautical
