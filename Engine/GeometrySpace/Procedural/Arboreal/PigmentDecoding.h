/*============================================================================================================================================
                                                             PIGMENTDECODING.H
============================================================================================================================================*/
// 🧩 Decodes display-referred reference colours into scene-linear pigment for every species library

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/ColourSpace/TransferFunction.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"

#include <cstdint>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                TEMPLATE IMPLEMENTATIONS
//------------------------------------------------------------------------------------------------------------------------

// Decode a 0xRRGGBB colour picked from reference photographs.
[[nodiscard]] inline Axis3D DecodePigment(uint32_t Triplet) noexcept
{
    const auto Decode = [](uint32_t Channel) { return ColourSpace::DecodePiecewiseSrgbChannel(static_cast<float>(Channel & 0xFFu) / 255.0f); };
    return { Decode(Triplet >> 16u), Decode(Triplet >> 8u), Decode(Triplet) };
}

} // namespace Frontier::GeometrySpace::Arboreal
