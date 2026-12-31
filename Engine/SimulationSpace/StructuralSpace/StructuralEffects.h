/*============================================================================================================================================
                                                           STRUCTURALEFFECTS.H
============================================================================================================================================*/
// 🧩 Visible consequences announced by the destruction solvers, for particle, audio and canvas systems to pick up

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h"

namespace Frontier::SimulationSpace::StructuralSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class EffectCategory : uint8_t { Impact, Splash, Blast, Muzzle, Dust, Burn };

struct EffectEvent
{
    EffectCategory                 Category = EffectCategory::Dust;
    GeometrySpace::Nautical::Axis3 Place {}, Direction { 0.0, 0.0, 1.0 }; // [m], [-] - World space
    double                         Amount = 1.0;                          // [-]
};

struct CanvasHole { uint32_t Sail = 0u; double U = 0.0, V = 0.0, Radius = 0.03; uint32_t Seed = 0u; }; // Sheet space, radius as a share of the sheet

} // namespace Frontier::SimulationSpace::StructuralSpace
