/*============================================================================================================================================
                                                              GROWTHALGEBRA.H
============================================================================================================================================*/
// 🧩 Heading, rotation and blending algebra shared by the growth rules, surface welder and leaf blueprints (right-hand, +Z up)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Constants/MathConstants.h"
#include "Engine/Mathematics/AxisCoordinates.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Arboreal
{

using Mathematics::Axis3D;
using Mathematics::EvaluateCross;
using Mathematics::EvaluateDot;
using Mathematics::EvaluateLength;
using Mathematics::EvaluateLengthSquared;
using Mathematics::NormalizeAxis;
using Mathematics::UVAxes;

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr float  π               = static_cast<float>(Constants::Pi);  // [rad]   - Half turn
inline constexpr float  τ               = static_cast<float>(Constants::Tau); // [rad]   - Full turn
inline constexpr float  RadiansPerDegree = π / 180.0f;                        // [rad/°] - Degree conversion
inline constexpr float  DivergenceAngle = 2.39996323f;                        // [rad]   - Golden phyllotactic divergence (137.5°)
inline constexpr Axis3D SkywardAxis     { 0.0f, 0.0f, 1.0f };                 // [-]     - World up

//------------------------------------------------------------------------------------------------------------------------
//                                                    SCALAR BLENDING
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] constexpr float Saturate(float Operand) noexcept
{
    return Operand < 0.0f ? 0.0f : (Operand > 1.0f ? 1.0f : Operand);
}

[[nodiscard]] constexpr float Blend(float Start, float Finish, float Weight) noexcept
{
    return Start + (Finish - Start) * Weight;
}

[[nodiscard]] constexpr Axis3D Blend(Axis3D Start, Axis3D Finish, float Weight) noexcept
{
    return Start + (Finish - Start) * Weight;
}

// Evaluate a cubic ramp that is 0 at Lower and 1 at Upper. Lower may exceed Upper to obtain a falling ramp.
[[nodiscard]] constexpr float EvaluateRamp(float Lower, float Upper, float Operand) noexcept
{
    const float Fraction = Saturate((Operand - Lower) / (Upper - Lower));
    return Fraction * Fraction * (3.0f - 2.0f * Fraction);
}

// Wrap an angle difference into (-π, π].
[[nodiscard]] inline float WrapAngle(float θ) noexcept
{
    return θ - τ * std::round(θ / τ);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    HEADING ALGEBRA
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] inline Axis3D RotateAround(Axis3D Vector, Axis3D UnitAxis, float θ) noexcept
{
    const float Cosine = std::cos(θ);
    const float Sine   = std::sin(θ);
    return Vector * Cosine + EvaluateCross(UnitAxis, Vector) * Sine + UnitAxis * (EvaluateDot(UnitAxis, Vector) * (1.0f - Cosine));
}

[[nodiscard]] constexpr Axis3D RejectFrom(Axis3D Vector, Axis3D UnitAxis) noexcept
{
    return Vector - UnitAxis * EvaluateDot(Vector, UnitAxis);
}

[[nodiscard]] inline Axis3D SelectPerpendicular(Axis3D UnitAxis) noexcept
{
    const Axis3D Reference = std::abs(UnitAxis.X) < 0.8f ? Axis3D { 1.0f, 0.0f, 0.0f } : Axis3D { 0.0f, 1.0f, 0.0f };
    return NormalizeAxis(RejectFrom(Reference, UnitAxis), { 0.0f, 1.0f, 0.0f });
}

// Rotate a unit heading toward a unit target by at most LimitAngle; never overshoots the target.
[[nodiscard]] inline Axis3D SteerToward(Axis3D Heading, Axis3D Target, float LimitAngle) noexcept
{
    const Axis3D Hinge     = EvaluateCross(Heading, Target);
    const float  Sine      = EvaluateLength(Hinge);
    const float  Separation = std::atan2(Sine, EvaluateDot(Heading, Target));
    if (Sine < 1.0e-5f || LimitAngle <= 0.0f)
    {
        return Heading;
    }
    return NormalizeAxis(RotateAround(Heading, Hinge * (1.0f / Sine), std::min(LimitAngle, Separation)), Heading);
}

[[nodiscard]] inline Axis3D FormulateHorizontal(float Azimuth) noexcept
{
    return { std::cos(Azimuth), std::sin(Azimuth), 0.0f };
}

// Tilt a unit axis away from itself: InsertionAngle opens from the axis, Azimuth turns around it from Reference.
[[nodiscard]] inline Axis3D FormulateLateral(
    Axis3D UnitAxis,
    Axis3D Reference,
    float  InsertionAngle,
    float  Azimuth) noexcept
{
    const Axis3D Radial = RotateAround(NormalizeAxis(RejectFrom(Reference, UnitAxis), SelectPerpendicular(UnitAxis)), UnitAxis, Azimuth);
    return NormalizeAxis(UnitAxis * std::cos(InsertionAngle) + Radial * std::sin(InsertionAngle), UnitAxis);
}

} // namespace Frontier::GeometrySpace::Arboreal
