/*============================================================================================================================================
                                                           CURRENTDEFORMATION.CPP
============================================================================================================================================*/
// 🧩 Quadratic lever for the bend, travelling waves for the flutter, and a drop that keeps the length of a leaning axis

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/CurrentDeformation.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

Axis3D EvaluateSurgeOffset(Axis3D Position, float Reach, const SurgeReading& Reading) noexcept
{
    const float Stature = std::max(Reading.Stature, 1.0e-4f);
    const float Lever   = Reach / Stature;                                          // [0-1]
    const float Bend    = Reach * Lever / (0.35f + Lever);                          // [m]   - Stiff near the ground
    const float Pace    = τ / Reading.Period;                                       // [rad/s]
    const float Phase   = Pace * Reading.Elapsed - 1.7f * Lever - 0.35f * Position.X;
    const float Surge   = 0.62f * std::sin(Phase) + 0.23f * std::sin(1.93f * Phase + 1.3f);
    const float Cross   = 0.24f * std::sin(0.71f * Phase + 2.1f + 0.4f * Position.Y);
    const float Drive   = Reading.Pliancy * std::min(Reading.Strength * 0.85f, 0.85f);

    const float Ripple  = 5.5f / Stature;                                           // [rad/m]
    const float Tempo   = 2.6f + 1.4f / std::sqrt(std::max(Stature, 0.05f));        // [rad/s] - Small plants flutter faster
    const float Flutter = 0.030f * Stature * Lever * Drive;
    const float Across  = Drive * Bend;
    Axis3D Offset { Across * Surge, Across * Cross, 0.0f };
    Offset.X += Flutter * std::sin(Tempo * Reading.Elapsed - Ripple * Position.Z * 1.6f + Ripple * Position.Y);
    Offset.Y += Flutter * std::sin(Tempo * 0.83f * Reading.Elapsed - Ripple * Position.X * 1.4f + 1.7f);
    Offset.Z += Flutter * 0.6f * std::sin(Tempo * 1.21f * Reading.Elapsed - Ripple * (Position.X + Position.Y) * 1.2f + 0.6f);
    Offset.Z -= 0.5f * Across * Across * (Surge * Surge + Cross * Cross) / std::max(Reach, 0.05f * Stature);
    return Offset;
}

} // namespace Frontier::GeometrySpace::MarineFlora
