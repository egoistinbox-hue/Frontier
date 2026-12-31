/*============================================================================================================================================
                                                              VESSELREGISTRY.H
============================================================================================================================================*/
// 🧩 Registered fleet of twenty-one vessel designs addressed by a stable key

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.h"

#include <string_view>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                 FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] const std::vector<VesselSpecification>& EnumerateVessels();
[[nodiscard]] const VesselSpecification&              QueryVessel(std::string_view Key); // Falls back to the first design

} // namespace Frontier::GeometrySpace::Nautical
