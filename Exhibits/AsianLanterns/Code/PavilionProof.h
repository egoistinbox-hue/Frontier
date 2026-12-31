/*============================================================================================================================================
                                                               PAVILIONPROOF.H
============================================================================================================================================*/
// 🧩 One full-size pavilion bay built from the lantern foundation, to prove that buildings can reuse it unchanged

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/EavesConstruction.h"
#include "Engine/GeometrySpace/Procedural/Structural/SurfaceContactAudit.h"

namespace Frontier::Exhibits
{

struct PavilionWork
{
    GeometrySpace::Structural::BuildingAssembly Assembly;
    GeometrySpace::Structural::ContactPolicy    Policy     {};
    std::vector<GeometrySpace::EastAsian::Axis3D> HangPoints {}; // [m] - Undersides of the tie beams where lanterns can hang

    explicit PavilionWork(uint64_t Seed) : Assembly(Seed) {}
};

// 📝 Deliberately plain: it calls the shared units at metre scale and adds no carpentry of its own. The building generator comes next
[[nodiscard]] PavilionWork ConstructPavilionProof(uint32_t Seed);

} // namespace Frontier::Exhibits
