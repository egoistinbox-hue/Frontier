/*============================================================================================================================================
                                                             GROUNDFIELD.CPP
============================================================================================================================================*/
// 🧩 Analytic terrain for the registered wreck sites

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/GroundField.h"

namespace Frontier::GeometrySpace::Nautical
{

GroundReader ResolveGround(GroundCategory Category, int64_t Seed, double Length, double Bury)
{
    const auto Drift = [Seed, Length, Bury](double x, double y)
    {
        const double d = std::hypot(std::max(0.0, std::abs(x) - Length * 0.42) * 0.8, y) / (Length * 0.24);
        return Bury * 0.55 * std::exp(-d * d) + 0.35 * Bury * std::exp(-((d - 1.05) * (d - 1.05)) * 7.0) * (0.6 + 0.6 * FractalNoise(x * 0.06, y * 0.06, 3.0, 2, Seed));
    };
    switch (Category)
    {
        case GroundCategory::Shoal:
            return [=](double x, double y)
            {
                return -3.5 + 1.7 * FractalNoise(x * 0.018, y * 0.018, 1.0, 4, Seed) + 0.25 * FractalNoise(x * 0.12, y * 0.12, 5.0, 2, Seed) + 3.6 * SmoothRamp(26.0, 78.0, y + 0.35 * x + 9.0 * FractalNoise(x * 0.02, 4.0, 0.0, 2, Seed))
                     - 9.0 * SmoothRamp(70.0, 240.0, std::hypot(x, y * 0.8 + 40.0)) + Drift(x, y);
            };
        case GroundCategory::Beach:
            return [=](double x, double y)
            {
                const double s = y * 0.92 + x * 0.12 + 5.0 * FractalNoise(x * 0.012, y * 0.012, 2.0, 3, Seed);
                return Clamp(-0.55 + s * 0.052, -7.0, 1.7) + 6.5 * SmoothRamp(42.0, 120.0, s) * (0.7 + 0.6 * FractalNoise(x * 0.02, y * 0.02, 6.0, 3, Seed)) + 0.18 * FractalNoise(x * 0.1, y * 0.1, 8.0, 3, Seed) + Drift(x, y);
            };
        case GroundCategory::Abyss:
            return [=](double x, double y)
            {
                return -24.0 + 2.1 * FractalNoise(x * 0.014, y * 0.014, 1.0, 4, Seed) + 0.3 * FractalNoise(x * 0.11, y * 0.11, 4.0, 3, Seed) + 7.0 * SmoothRamp(60.0, 170.0, std::hypot(x * 0.7 - 20.0, y + 30.0)) * (0.6 + 0.9 * FractalNoise(x * 0.02, y * 0.02, 9.0, 3, Seed)) + Drift(x, y);
            };
        case GroundCategory::Dunes:
            return [=](double x, double y)
            {
                const double w = 14.0 * FractalNoise(x * 0.01, y * 0.01, 3.0, 3, Seed), s = (x * 0.42 + y * 0.9 + w) / 46.0, f = s - std::floor(s), Ridge = f < 0.72 ? std::pow(f / 0.72, 1.5) : std::pow((1.0 - f) / 0.28, 1.15);
                return 5.2 * Ridge * SmoothRamp(10.0, 70.0, std::hypot(x * 0.55, y)) + 0.9 * FractalNoise(x * 0.03, y * 0.03, 7.0, 3, Seed) + Drift(x, y) * 1.4;
            };
        case GroundCategory::Swell: break;
    }
    return [](double, double) { return -70.0; };
}

} // namespace Frontier::GeometrySpace::Nautical
