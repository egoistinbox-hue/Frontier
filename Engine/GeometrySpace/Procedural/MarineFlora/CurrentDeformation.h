/*============================================================================================================================================
                                                            CURRENTDEFORMATION.H
============================================================================================================================================*/
// 🧩 Surge and flutter of a specimen in moving water; the vertex shader of the web preview evaluates the same expression

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineSpecies.h"

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SurgeReading
{
    float Elapsed  = 0.0f;  // [s]
    float Strength = 0.35f; // [m/s] - Orbital speed of the swell near the ground
    float Period   = 6.5f;  // [s]   - Swell period
    float Pliancy  = 1.0f;  // [0-1] - MarineEntry::Pliancy
    float Stature  = 1.0f;  // [m]   - Largest reach of the specimen
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Offset of one vertex. Zero at the anchorage and continuous over the skin, so a closed specimen stays closed.
[[nodiscard]] Axis3D EvaluateSurgeOffset(Axis3D Position, float Reach, const SurgeReading& Reading) noexcept;

} // namespace Frontier::GeometrySpace::MarineFlora
