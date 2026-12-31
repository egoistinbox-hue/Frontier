/*============================================================================================================================================
                                                             SHANTYGENERATOR.H
============================================================================================================================================*/
// 🧩 Self-built settlement dwellings and shops assembled from the Structural foundation; one seed decides structure, stock and repairs

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.h"
#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

namespace Frontier::GeometrySpace::Shanty
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class ShantyProgramme : uint8_t
{
    GroundShack      = 0u, // [-] - Posts sunk in the soil, mono-pitch or ridge roof
    BrickSupported   = 1u, // [-] - Raised on dry-stacked piers, or timber on a brick plinth
    ElevatedTimber   = 2u, // [-] - Deck on stilts with a veranda
    TowerSupported   = 3u, // [-] - One cabin on a braced four- to six-legged tower
    StackedStoreys   = 4u, // [-] - Two or three rooms, each upper one jettied over the street
    ExtendedCompound = 5u, // [-] - First room plus later lean-to rooms and a plastic porch
    RoadsideShop     = 6u, // [-] - Kiosk with serving hatch, awning and painted signs
};

inline constexpr uint32_t ShantyProgrammeCount = 7u;

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] const char* DescribeProgramme(ShantyProgramme Programme) noexcept;

// Construct a complete, bent and jointed assembly. Identical arguments return identical geometry on every compiler.
[[nodiscard]] Structural::BuildingAssembly ConstructShanty(ShantyProgramme Programme, uint32_t Seed);

} // namespace Frontier::GeometrySpace::Shanty
