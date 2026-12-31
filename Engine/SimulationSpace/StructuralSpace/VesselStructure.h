/*============================================================================================================================================
                                                            VESSELSTRUCTURE.H
============================================================================================================================================*/
// 🧩 Bonded structure measured from the real timbers of a vessel: cell masses, cut areas, second moments, strength and the planks crossing every joint

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/SimulationSpace/StructuralSpace/BondedStructure.h"

namespace Frontier::SimulationSpace::StructuralSpace
{

using GeometrySpace::Nautical::VesselPackage;

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Measure, condense and ballast. The result floats level on her marks and carries designated break sites.
[[nodiscard]] BondedStructure MeasureVessel(const VesselPackage& Vessel);

// Corner points of the timbers carried by each unit, for collision hulls.
[[nodiscard]] std::vector<std::vector<Axis3>> GatherUnitPoints(const VesselPackage& Vessel, const BondedStructure& Structure);

} // namespace Frontier::SimulationSpace::StructuralSpace
