/*============================================================================================================================================
                                                              VASCULARSOLVER.H
============================================================================================================================================*/
// 🧩 Pipe-model girth solver: derives every wood radius from the shoots it feeds, then fits the bole to its species girth

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr float LateralRadiusCeiling = 0.78f; // [-] - Widest lateral, relative to its support, that still leaves room for a welded collar

// 💡 McMahon's elastic similarity: a wooden column of diameter D buckles under its own weight at a length of about 94 · D^(2/3).
//    Supply alone says nothing about length, so a long limb with few shoots would otherwise come out as a wire.
inline constexpr float BucklingCoefficient = 94.0f; // [m^(1/3)] - 0.79 · (E / ρg)^(1/3) for green wood

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Evaluate the smallest radius that carries a free length with the given safety margin.
[[nodiscard]] inline float EvaluateSelfSupportingRadius(float FreeLength, float Safety) noexcept
{
    return 0.5f * std::pow(Safety * std::max(0.0f, FreeLength) / BucklingCoefficient, 1.5f);
}

// Write LimbStation::Radius for every limb of the site. Runs once, after all growth rules.
void SolveLimbRadii(GrowthSite& Site);

} // namespace Frontier::GeometrySpace::Arboreal
