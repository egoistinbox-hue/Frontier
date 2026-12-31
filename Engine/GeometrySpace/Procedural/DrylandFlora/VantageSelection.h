/*============================================================================================================================================
                                                               VANTAGESELECTION.H
============================================================================================================================================*/
// 🧩 Chooses camera places for whole plant, root collar, spines, leaves, flowers, fruits and roots with a free line of sight

#pragma once

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousSurface.h"

namespace Frontier::GeometrySpace::DrylandFlora
{

// Replaces the remarks of the growth rules by at most three unobstructed vantages per organ. Organs without a remark are found by tissue.
void SelectVantages(Contiguous::ContiguousSurface& Skin);

} // namespace Frontier::GeometrySpace::DrylandFlora
