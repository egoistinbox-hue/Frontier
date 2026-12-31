/*============================================================================================================================================
                                                                FRONDAXIS.H
============================================================================================================================================*/
// 🧩 Axes of a fern leaf at every order: posture under gravity, sweep, twist and the coil of a frond that is still unrolling

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <array>
#include <cstdint>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Angles are totals over the whole axis, so a pinna and a rachis of any length share one vocabulary
struct AxisPosture
{
    float Fall          = 0.0f;   // [rad] - Turn toward the ground
    float Onset         = 1.6f;   // [-]   - 1 bends evenly, higher values keep the foot straight
    float Rise          = 0.0f;   // [rad] - Turn toward the sky, strongest at the foot
    float Elbow         = 0.0f;   // [rad] - Turn toward the ground concentrated at ElbowPosition (bracken)
    float ElbowPosition = 0.4f;   // [0-1] - Position of that turn
    float Sweep         = 0.0f;   // [rad] - Turn inside the blade plane; positive turns away from Sideways
    float Twist         = 0.0f;   // [rad] - Turn about its own length
    float Wander        = 0.0f;   // [rad] - Irregular drift inside and across the blade plane
    float Unrolled      = 2.0f;   // [-]   - Share of the length already released from the coil; above 1 the axis is mature
    float CoilRadius    = 0.016f; // [m]   - Outer radius of the coil
};

struct AxisTrace
{
    static constexpr uint32_t Capacity = 105u; // [cnt] - Poses along the longest axis

    std::array<LeafBasis, Capacity> Poses     {};     // [m]   - Evenly spaced along the growth axis
    uint32_t                        PoseCount = 0u;   // [cnt] - Used entries
    float                           Length    = 0.0f; // [m]   - Path length after coiled parts have been shortened

    // Interpolate the pose at a fraction of the growth axis.
    [[nodiscard]] LeafBasis EvaluatePose(float Fraction) const noexcept;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Walk one axis from its insertion. ⚠️ StepCount is limited to AxisTrace::Capacity - 1.
[[nodiscard]] AxisTrace TraceAxis(
    const LeafBasis&   Start,
    float              Length,
    uint32_t           StepCount,
    const AxisPosture& Posture,
    GrowthRandom&      Random) noexcept;

// Insertion pose of a lateral. Side is +1 on the Sideways flank of the supporting axis and -1 on the other.
// Roll turns the upper surface toward the end of the supporting axis, as pinnae do when light falls along the frond.
[[nodiscard]] LeafBasis FormulateLateralPose(
    const LeafBasis& Support,
    float            Side,
    float            Opening,
    float            Lift,
    float            Roll,
    float            SupportRadius) noexcept;

} // namespace Frontier::GeometrySpace::Herbaceous
