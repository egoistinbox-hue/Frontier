/*============================================================================================================================================
                                                               FRONDAXIS.CPP
============================================================================================================================================*/
// 🧩 Integration of frond axes under weight, light and circinate vernation

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FrondAxis.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                      AXIS TRACING
//------------------------------------------------------------------------------------------------------------------------

LeafBasis AxisTrace::EvaluatePose(float Fraction) const noexcept
{
    const float      Row    = Saturate(Fraction) * static_cast<float>(PoseCount - 1u);
    const uint32_t   Lower  = std::min(static_cast<uint32_t>(Row), PoseCount - 2u);
    const float      Weight = Row - static_cast<float>(Lower);
    const LeafBasis& Before = Poses[Lower];
    const LeafBasis& After  = Poses[Lower + 1u];
    LeafBasis        Pose   {};
    Pose.Origin   = Blend(Before.Origin, After.Origin, Weight);
    Pose.Heading  = NormalizeAxis(Blend(Before.Heading, After.Heading, Weight), Before.Heading);
    Pose.Facing   = NormalizeAxis(RejectFrom(Blend(Before.Facing, After.Facing, Weight), Pose.Heading), Before.Facing);
    Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
    return Pose;
}

AxisTrace TraceAxis(
    const LeafBasis&   Start,
    float              Length,
    uint32_t           StepCount,
    const AxisPosture& Posture,
    GrowthRandom&      Random) noexcept
{
    constexpr float ElbowBreadth = 0.055f; // [-] - Share of the axis over which an elbow turns

    AxisTrace Trace {};
    StepCount = std::clamp(StepCount, 2u, AxisTrace::Capacity - 1u);
    const float    Δs         = 1.0f / static_cast<float>(StepCount);
    const uint32_t WanderSeed = Random.NextBits();
    const float    Phase      = 32.0f * Random.NextUnit();
    LeafBasis      Pose       = Start;
    Trace.Poses[0]  = Pose;
    Trace.PoseCount = 1u;
    for (uint32_t StepIndex = 0u; StepIndex < StepCount; ++StepIndex)
    {
        const float s = (static_cast<float>(StepIndex) + 0.5f) * Δs;

        // ① Weight acts in the vertical plane and fades once the axis already hangs; light lifts the proximal part
        const Axis3D Level = EvaluateCross(Pose.Heading, SkywardAxis);
        const float  Steep = EvaluateLength(Level);
        const Axis3D Hinge = Steep > 0.02f ? Level * (-1.0f / Steep) : Pose.Sideways * -1.0f;
        const float  Knee  = (s - Posture.ElbowPosition) / ElbowBreadth;
        float        Turn  = Posture.Fall * Posture.Onset * std::pow(s, Posture.Onset - 1.0f) + Posture.Elbow * std::exp(-Knee * Knee) / (ElbowBreadth * 1.7724539f);
        if (Pose.Heading.Z < -0.72f) Turn *= 0.12f;
        Turn = (Turn - Posture.Rise * 3.0f * (1.0f - s) * (1.0f - s) * std::min(1.0f, 1.6f * Steep)) * Δs;
        Pose.Heading = RotateAround(Pose.Heading, Hinge, Turn);
        Pose.Facing  = RotateAround(Pose.Facing, Hinge, Turn);

        // ② Sweep and drift inside the blade plane, with a weaker drift across it
        const float Drift  = Posture.Wander * 2.0f * Δs;
        const float Planar = Posture.Sweep * 2.0f * s * Δs + Drift * EvaluateWander(Phase + 2.7f * s, WanderSeed);
        Pose.Heading = RotateAround(Pose.Heading, Pose.Facing, Planar);
        PitchBasis(Pose, 0.6f * Drift * EvaluateWander(Phase + 9.0f + 2.1f * s, WanderSeed));

        // ③ Circinate vernation: tissue inside the coil is still short and bends toward the upper side
        const float Stretch = Blend(1.0f, 0.34f, EvaluateRamp(Posture.Unrolled - 0.26f, Posture.Unrolled + 0.04f, s));
        const float Advance = Length * Δs * Stretch;
        if (s > Posture.Unrolled)
        {
            const float Inward = (s - Posture.Unrolled) / std::max(0.02f, 1.0f - Posture.Unrolled);
            const float Radius = Posture.CoilRadius * Blend(1.0f, 0.17f, std::pow(Inward, 0.80f));
            PitchBasis(Pose, -std::min(0.62f, Advance / Radius));
        }

        Pose.Facing   = RotateAround(Pose.Facing, Pose.Heading, Posture.Twist * Δs);
        Pose.Heading  = NormalizeAxis(Pose.Heading, Start.Heading);
        Pose.Facing   = NormalizeAxis(RejectFrom(Pose.Facing, Pose.Heading), SelectPerpendicular(Pose.Heading));
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        Pose.Origin   = Pose.Origin + Pose.Heading * Advance;
        Trace.Length += Advance;
        Trace.Poses[Trace.PoseCount++] = Pose;
    }
    return Trace;
}

LeafBasis FormulateLateralPose(
    const LeafBasis& Support,
    float            Side,
    float            Opening,
    float            Lift,
    float            Roll,
    float            SupportRadius) noexcept
{
    const Axis3D Outward = Support.Sideways * Side;
    const Axis3D Planar  = Support.Heading * std::cos(Opening) + Outward * std::sin(Opening);
    LeafBasis    Pose    {};
    Pose.Heading  = NormalizeAxis(Planar * std::cos(Lift) + Support.Facing * std::sin(Lift), Outward);
    Pose.Facing   = NormalizeAxis(RejectFrom(Support.Facing, Pose.Heading), SelectPerpendicular(Pose.Heading));
    Pose.Facing   = RotateAround(Pose.Facing, Pose.Heading, -Side * Roll);
    Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
    Pose.Origin   = Support.Origin + Outward * (0.72f * SupportRadius) + Support.Facing * (0.30f * SupportRadius);
    return Pose;
}

} // namespace Frontier::GeometrySpace::Herbaceous
