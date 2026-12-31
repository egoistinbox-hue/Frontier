/*============================================================================================================================================
                                                              GROUNDFIELD.H
============================================================================================================================================*/
// 🧩 Ground height shared by wreck settlement and rendering: shoal, beach, seabed and dunes, with drifts banked against the hull

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h"

#include <functional>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

enum class GroundCategory : uint8_t { Shoal, Beach, Abyss, Dunes, Swell };

using GroundReader = std::function<double(double x, double y)>; // [m] - Terrain height at a plan position in site space

[[nodiscard]] GroundReader ResolveGround(GroundCategory Category, int64_t Seed, double VesselLength, double BuryDepth);

} // namespace Frontier::GeometrySpace::Nautical
