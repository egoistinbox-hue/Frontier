/*============================================================================================================================================
                                                            OCEANSPECTRUM.CPP
============================================================================================================================================*/
// 🧩 Spectrum sampling and column inversion of the trochoidal sea surface

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/Fluid/OceanSpectrum.h"

namespace Frontier::SimulationSpace::Fluid
{

using namespace GeometrySpace::Nautical;

void OceanSpectrum::Configure(double Wind, double Bearing, int64_t Seed)
{
    constexpr double Gravity = 9.81;
    SeededStream R(Seed);
    const double Gale = std::max(1.5, Wind), Crest = (0.877 * Gravity) / Gale;
    double Energy = 0.0, Steep = 0.0;
    for (std::size_t i = 0u; i < WaveCount; ++i)
    {
        const double s = static_cast<double>(i) / (WaveCount - 1.0), w = Crest * (0.72 + 3.4 * std::pow(s, 1.25)) * (1.0 + R.NextSigned() * 0.05), k = (w * w) / Gravity, dw = Crest * 0.17 * (1.0 + 1.6 * s);
        const double S = ((0.0081 * Gravity * Gravity) / std::pow(w, 5.0)) * std::exp(-0.74 * std::pow(Gravity / (Gale * w), 4.0)), a = Bearing + (0.28 + 0.9 * s) * R.NextSigned(), Amplitude = std::sqrt(2.0 * S * dw);
        Heading[i * 4u]      = static_cast<float>(std::cos(a));
        Heading[i * 4u + 1u] = static_cast<float>(std::sin(a));
        Heading[i * 4u + 2u] = static_cast<float>(k);
        Heading[i * 4u + 3u] = static_cast<float>(Amplitude);
        Pace[i * 4u]         = static_cast<float>(w);
        Pace[i * 4u + 1u]    = static_cast<float>(R.NextUnit() * τ);
        Energy += (Amplitude * Amplitude) / 2.0;
        Steep  += Heading[i * 4u + 2u] * Amplitude;
    }
    for (std::size_t i = 0u; i < WaveCount; ++i) Pace[i * 4u + 2u] = static_cast<float>(std::min(1.0, 0.82 / std::max(0.82, Steep)));
    Significant = 4.0 * std::sqrt(Energy);
}

double OceanSpectrum::Height(double x, double y, int Refinements) const noexcept { return Height(x, y, Time, Refinements); }

double OceanSpectrum::Height(double x, double y, double t, int Refinements) const noexcept
{
    double u = x, v = y, z = 0.0;
    for (int n = 0; n < Refinements; ++n)
    {
        double dx = 0.0, dy = 0.0;
        z = 0.0;
        for (std::size_t i = 0u; i < WaveCount * 4u; i += 4u)
        {
            const double θ = Heading[i + 2u] * (Heading[i] * u + Heading[i + 1u] * v) - Pace[i] * t + Pace[i + 1u], c = std::cos(θ) * Heading[i + 3u] * Pace[i + 2u];
            dx += Heading[i] * c;
            dy += Heading[i + 1u] * c;
            z  += std::sin(θ) * Heading[i + 3u];
        }
        u = x - dx;
        v = y - dy;
    }
    return z + Level;
}

} // namespace Frontier::SimulationSpace::Fluid
