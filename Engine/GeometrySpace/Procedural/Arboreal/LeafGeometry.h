/*============================================================================================================================================
                                                               LEAFGEOMETRY.H
============================================================================================================================================*/
// 🧩 Local leaf basis, bending and petiole construction shared by every leaf blueprint

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <span>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       LEAF BASIS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Local basis of a leaf: Heading runs toward the tip, Facing is the upper side, Sideways completes the right-hand set
struct LeafBasis
{
    Axis3D Origin   {}; // [m] - Current position
    Axis3D Heading  {}; // [-] - Toward the tip
    Axis3D Facing   {}; // [-] - Upper side
    Axis3D Sideways {}; // [-] - Right-hand margin
};

[[nodiscard]] inline LeafBasis FormulateBasis(const LeafSite& Site) noexcept
{
    LeafBasis Basis {};
    Basis.Origin   = Site.Position;
    Basis.Heading  = Site.Heading;
    Basis.Facing   = NormalizeAxis(RejectFrom(Site.Facing, Site.Heading), SelectPerpendicular(Site.Heading));
    Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
    return Basis;
}

// Pitch the leaf about its sideways axis; positive angles bend the tip toward the lower side.
inline void PitchBasis(LeafBasis& Basis, float θ) noexcept
{
    const float  Cosine  = std::cos(θ);
    const float  Sine    = std::sin(θ);
    const Axis3D Heading = Basis.Heading * Cosine - Basis.Facing * Sine;
    Basis.Facing         = Basis.Facing * Cosine + Basis.Heading * Sine;
    Basis.Heading        = Heading;
}

[[nodiscard]] inline uint32_t AppendLeafVertex(
    PolygonSurface& Target,
    const LeafSite& Site,
    Axis3D          Position,
    Axis3D          Pigment,
    UVAxes          Parameter)
{
    SurfaceVertex Entry {};
    Entry.Position  = Position;
    Entry.Albedo    = Pigment;
    Entry.Parameter = Parameter;
    Entry.Exposure  = Site.Exposure;
    Entry.LimbIndex = Site.LimbIndex;
    return Target.AppendVertex(Entry);
}

// Loft an open tube through leaf poses. Radii holds one entry per pose.
inline void AppendStalk(
    PolygonSurface&            Target,
    const LeafSite&            Site,
    std::span<const LeafBasis> Poses,
    std::span<const float>     Radii,
    Axis3D                     Pigment,
    uint32_t                   SideCount)
{
    uint32_t Preceding = 0u;
    for (std::size_t RowIndex = 0u; RowIndex < Poses.size(); ++RowIndex)
    {
        const LeafBasis& Pose     = Poses[RowIndex];
        const float      Fraction = static_cast<float>(RowIndex) / static_cast<float>(Poses.size() - 1u);
        const uint32_t   Present  = static_cast<uint32_t>(Target.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float  θ      = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            const Axis3D Offset = Pose.Facing * std::cos(θ) - Pose.Sideways * std::sin(θ);
            (void)AppendLeafVertex(Target, Site, Pose.Origin + Offset * Radii[RowIndex], Pigment, { 0.5f, -Fraction });
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount && RowIndex > 0u; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            Target.AppendQuad(Preceding + SideIndex, Preceding + Successor, Present + Successor, Present + SideIndex);
        }
        Preceding = Present;
    }
}

// Model a tapering stalk that sags under its blade. Advances Basis to the blade foot.
inline void ConstructPetiole(
    PolygonSurface& Target,
    const LeafSite& Site,
    LeafBasis&      Basis,
    float           Length,
    float           Radius,
    float           Sag,
    Axis3D          Pigment,
    uint32_t        SegmentCount,
    uint32_t        SideCount = 3u)
{
    constexpr uint32_t RowCeiling = 24u; // [cnt] - Longest supported stalk
    std::array<LeafBasis, RowCeiling + 1u> Poses {};
    std::array<float, RowCeiling + 1u>     Radii {};
    SegmentCount = std::min(SegmentCount, RowCeiling);
    for (uint32_t RowIndex = 0u; RowIndex <= SegmentCount; ++RowIndex)
    {
        Poses[RowIndex] = Basis;
        Radii[RowIndex] = Radius * Blend(1.35f, 0.85f, static_cast<float>(RowIndex) / static_cast<float>(SegmentCount));
        if (RowIndex == SegmentCount) break;
        PitchBasis(Basis, Sag / static_cast<float>(SegmentCount));
        Basis.Origin = Basis.Origin + Basis.Heading * (Length / static_cast<float>(SegmentCount));
    }
    AppendStalk(Target, Site, { Poses.data(), SegmentCount + 1u }, { Radii.data(), SegmentCount + 1u }, Pigment, SideCount);
}

// Turn a pose toward the ground by at most LimitAngle, carrying its facing along.
inline void SagBasis(LeafBasis& Basis, float LimitAngle) noexcept
{
    const Axis3D Heading = SteerToward(Basis.Heading, -SkywardAxis, LimitAngle);
    const Axis3D Hinge   = EvaluateCross(Basis.Heading, Heading);
    const float  Sine    = EvaluateLength(Hinge);
    if (Sine > 1.0e-6f) Basis.Facing = RotateAround(Basis.Facing, Hinge * (1.0f / Sine), std::asin(std::min(1.0f, Sine)));
    Basis.Heading  = Heading;
    Basis.Facing   = NormalizeAxis(RejectFrom(Basis.Facing, Basis.Heading), SelectPerpendicular(Basis.Heading));
    Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
}

} // namespace Frontier::GeometrySpace::Arboreal
