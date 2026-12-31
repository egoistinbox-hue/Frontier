/*============================================================================================================================================
                                                             SCULPTEDORNAMENT.H
============================================================================================================================================*/
// 🧩 Carved heads sculpted once from a signed distance field, then placed at any scale: lantern spines today, ridge beasts tomorrow

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/ProfileSurface.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Unit-length form: X forward, Y up, Z sideways, neck socket at the origin
struct SculptedForm
{
    std::vector<Axis3D>   Points    {}; // [-]
    std::vector<uint32_t> Triangles {}; // [idx] - Counter-clockwise from outside
};

inline constexpr Axis3D DragonMouth { 0.60f, -0.17f, 0.0f }; // [-] - Where the jaw holds a pendant ring

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Sculpted on first use and shared afterwards.
[[nodiscard]] const SculptedForm& RetrieveDragonHead();

// Place a sculpted form and return where a unit coordinate ends up.
Axis3D AuthorSculpture(BuildingSurface& Surface, const SculptedForm& Form, Axis3D Origin, Axis3D Forward, Axis3D Upright, float Scale, Axis3D Queried = DragonMouth);

} // namespace Frontier::GeometrySpace::EastAsian
