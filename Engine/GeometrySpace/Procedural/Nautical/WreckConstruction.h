/*============================================================================================================================================
                                                           WRECKCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Wrecks built from whole ships: aged timbers warp as they are laid, sections part and settle on real ground, planking is lost before its ribs

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/WreckRegistry.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct TornSpan { uint32_t Span = 0u; int64_t FarCell = -1; bool TowardEnd = true; }; // FarCell -1: nothing left beyond the break

struct WreckLayout
{
    std::vector<RigidPlacement> Placement       {}; // [-]   - Final place of every cell
    std::vector<int32_t>        GroupOfCell     {}; // [idx] - Hull section, mast piece or yard each cell settled with
    std::vector<uint32_t>       RemovedSpans    {}; // [idx]
    std::vector<uint32_t>       RemovedFittings {}; // [idx]
    std::vector<TornSpan>       Tears           {};
    std::vector<float>          Growth          {}; // [-]   - 8 per colony: place, size, normal, species
    Axis3                       Centre          {}; // [m]
};

struct WreckPackage
{
    VesselPackage Vessel {};
    WreckLayout   Layout {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Terrain replaces the analytic ground of the specification, so a wreck can be settled on any designated piece of world.
[[nodiscard]] WreckPackage ConstructWreck(const WreckSpecification& Specification, const GroundReader& Terrain = {});

} // namespace Frontier::GeometrySpace::Nautical
