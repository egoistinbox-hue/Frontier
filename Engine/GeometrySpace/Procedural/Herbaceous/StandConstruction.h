/*============================================================================================================================================
                                                            STANDCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 The stand pipeline: placement → shoot rules → light. One call turns a plant species and a seed into geometry

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct StandGeometry
{
    PolygonSurface          Stems      {}; // [-] - Closed tubes, stools and pods
    PolygonSurface          Foliage    {}; // [-] - Open two-sided leaf and petal sheets
    std::vector<OrganEntry> Organs     {}; // [-] - Category and shoot behind SurfaceVertex::LimbIndex
    StandStatistics         Statistics {};
    Axis3D                  Minimum    {}; // [m] - Lower bounds
    Axis3D                  Maximum    {}; // [m] - Upper bounds
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Grow one stand. Deterministic: equal species, configuration and ground produce identical geometry. Thread-safe.
[[nodiscard]] StandGeometry ConstructStand(const PlantSpecies& Species, const StandConfiguration& Configuration);

} // namespace Frontier::GeometrySpace::Herbaceous
