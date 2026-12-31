/*============================================================================================================================================
                                                             OCEANSPECTRUM.H
============================================================================================================================================*/
// 🧩 Pierson–Moskowitz sea evaluated on the CPU: one spectrum drives the visible surface, buoyancy, flooding and wet canvas

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h"

#include <array>

namespace Frontier::SimulationSpace::Fluid
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class OceanSpectrum
{
public:
    static constexpr std::size_t WaveCount = 22u;

    void Configure(double WindMps, double BearingRad, int64_t Seed = 5);

    // Height over an exact column; the horizontal displacement is inverted by fixed-point steps.
    [[nodiscard]] double Height(double x, double y, int Refinements = 3) const noexcept;
    [[nodiscard]] double Height(double x, double y, double t, int Refinements) const noexcept;

    std::array<float, WaveCount * 4u> Heading {}; // Direction x, direction y, wave number [1/m], amplitude [m]
    std::array<float, WaveCount * 4u> Pace    {}; // Angular speed [rad/s], phase [rad], steepness share [-], unused
    double Level = 0.0, Time = 0.0;               // [m], [s]
    double Significant = 0.0;                     // [m] - Significant wave height
};

} // namespace Frontier::SimulationSpace::Fluid
