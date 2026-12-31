/*============================================================================================================================================
                                                          CONSTRUCTIONALGEBRA.H
============================================================================================================================================*/
// 🧩 Oriented blocks, separating-axis distance, and the invertible pitch / settlement fields that bend a straight-built assembly

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace Frontier::GeometrySpace::Structural
{

using Mathematics::Axis3D;
using Mathematics::EvaluateCross;
using Mathematics::EvaluateDot;
using Mathematics::EvaluateLength;
using Mathematics::NormalizeAxis;

// 📝 The deterministic, compiler-independent stream and lattice noise are shared with the Arboreal growth module
using ConstructionRandom = Arboreal::GrowthRandom;
using Arboreal::Blend;
using Arboreal::EvaluateLatticeNoise;
using Arboreal::Saturate;
using Arboreal::π;
using Arboreal::τ;

//------------------------------------------------------------------------------------------------------------------------
//                                                     ORIENTED BLOCK
//------------------------------------------------------------------------------------------------------------------------

// 📝 Axes form a right-handed triple. Stock convention: 0 = length, 1 = breadth, 2 = thickness / outward / bearing normal
struct OrientedBlock
{
    Axis3D                Centre {};                                                              // [m] - Block centre
    std::array<Axis3D, 3> Axes   { Axis3D{ 1, 0, 0 }, Axis3D{ 0, 1, 0 }, Axis3D{ 0, 0, 1 } };     // [-] - Unit directions
    std::array<float, 3>  Half   { 0.5f, 0.5f, 0.5f };                                            // [m] - Half extents

    [[nodiscard]] Axis3D Locate(float A, float B, float C) const noexcept
    {
        return Centre + Axes[0] * (A * Half[0]) + Axes[1] * (B * Half[1]) + Axes[2] * (C * Half[2]);
    }

    [[nodiscard]] float ReachAlong(Axis3D Direction) const noexcept
    {
        return std::fabs(EvaluateDot(Axes[0], Direction)) * Half[0]
             + std::fabs(EvaluateDot(Axes[1], Direction)) * Half[1]
             + std::fabs(EvaluateDot(Axes[2], Direction)) * Half[2];
    }
};

// Construct an axis-aligned block from its lowest and highest corners with length running along the chosen world axis (0 x, 1 y, 2 z).
[[nodiscard]] inline OrientedBlock SpanBlock(Axis3D Low, Axis3D High, int LengthAxis = 0) noexcept
{
    OrientedBlock Block {};
    Block.Centre       = (Low + High) * 0.5f;
    const Axis3D Reach = (High - Low) * 0.5f;
    if (LengthAxis == 0)
    {
        Block.Half = { Reach.X, Reach.Y, Reach.Z };
    }
    else if (LengthAxis == 1)
    {
        Block.Axes = { Axis3D{ 0, 1, 0 }, Axis3D{ -1, 0, 0 }, Axis3D{ 0, 0, 1 } };
        Block.Half = { Reach.Y, Reach.X, Reach.Z };
    }
    else
    {
        Block.Axes = { Axis3D{ 0, 0, 1 }, Axis3D{ 1, 0, 0 }, Axis3D{ 0, 1, 0 } };
        Block.Half = { Reach.Z, Reach.X, Reach.Y };
    }
    return Block;
}

// Construct a block whose length runs between two points; Outward is orthogonalised to become the thickness axis.
[[nodiscard]] inline OrientedBlock StrutBlock(Axis3D Start, Axis3D Finish, Axis3D Outward, float Breadth, float Thickness) noexcept
{
    OrientedBlock Block {};
    const Axis3D  Along  = NormalizeAxis(Finish - Start);
    const Axis3D  Normal = NormalizeAxis(Outward - Along * EvaluateDot(Outward, Along));
    Block.Centre         = (Start + Finish) * 0.5f;
    Block.Axes           = { Along, EvaluateCross(Normal, Along), Normal };
    Block.Half           = { EvaluateLength(Finish - Start) * 0.5f, Breadth * 0.5f, Thickness * 0.5f };
    return Block;
}

// Rotate a block about its own thickness axis; in-plane skew never disturbs layer contact.
inline void SkewWithinPlane(OrientedBlock& Block, float θ) noexcept
{
    const Axis3D First  = Block.Axes[0];
    const Axis3D Second = Block.Axes[1];
    Block.Axes[0]       = First * std::cos(θ) + Second * std::sin(θ);
    Block.Axes[1]       = Second * std::cos(θ) - First * std::sin(θ);
}

// Evaluate separating-axis distance [m]: positive = clear gap, zero = touching, negative = penetration depth.
[[nodiscard]] inline float EvaluateSeparation(const OrientedBlock& First, const OrientedBlock& Second) noexcept
{
    const Axis3D Offset  = Second.Centre - First.Centre;
    float        Largest = -1.0e9f;
    const auto   Probe   = [&](Axis3D Direction)
    {
        const float Distance = std::fabs(EvaluateDot(Offset, Direction)) - First.ReachAlong(Direction) - Second.ReachAlong(Direction);
        Largest              = std::max(Largest, Distance);
    };
    for (int Index = 0; Index < 3; ++Index)
    {
        Probe(First.Axes[Index]);
        Probe(Second.Axes[Index]);
    }
    for (int Row = 0; Row < 3; ++Row)
    {
        for (int Column = 0; Column < 3; ++Column)
        {
            const Axis3D Crossed = EvaluateCross(First.Axes[Row], Second.Axes[Column]);
            const float  Length  = EvaluateLength(Crossed);
            if (Length > 1.0e-3f) Probe(Crossed * (1.0f / Length));
        }
    }
    return Largest;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    VOLUME PLACEMENT
//------------------------------------------------------------------------------------------------------------------------

// 📝 A volume is authored in its own coordinates (front wall on y = 0 facing −y) and seated by a quarter turn plus an offset
struct VolumePlacement
{
    Axis3D Offset      {};  // [m]   - Position of the local origin
    int    QuarterTurn = 0; // [idx] - Counter-clockwise turns about z

    [[nodiscard]] Axis3D RotateForward(Axis3D V) const noexcept
    {
        switch (QuarterTurn & 3)
        {
            case 1:  return { -V.Y, V.X, V.Z };
            case 2:  return { -V.X, -V.Y, V.Z };
            case 3:  return { V.Y, -V.X, V.Z };
            default: return V;
        }
    }

    [[nodiscard]] Axis3D RotateInverse(Axis3D V) const noexcept
    {
        VolumePlacement Reverse {};
        Reverse.QuarterTurn = (4 - (QuarterTurn & 3)) & 3;
        return Reverse.RotateForward(V);
    }

    [[nodiscard]] Axis3D SeatPoint(Axis3D Local) const noexcept { return RotateForward(Local) + Offset; }
    [[nodiscard]] Axis3D UnseatPoint(Axis3D Point) const noexcept { return RotateInverse(Point - Offset); }

    [[nodiscard]] OrientedBlock SeatBlock(OrientedBlock Local) const noexcept
    {
        Local.Centre = SeatPoint(Local.Centre);
        for (Axis3D& Direction : Local.Axes) Direction = RotateForward(Direction);
        return Local;
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     BENDING FIELDS
//------------------------------------------------------------------------------------------------------------------------

// 💡 Roofs are assembled flat, where every bearing contact is exact, then lifted by a height-ramped field. The map only moves z,
//    is continuous, and stays strictly increasing in z, so it is one-to-one: parts that were disjoint stay disjoint.
struct PitchField
{
    float Slope          = 0.0f;  // [-] - Rise per metre of local y
    float PivotY         = 0.0f;  // [m] - Local y that keeps its height (the ridge line of a gable)
    float RampLow        = 1.8f;  // [m] - Height where the lift begins
    float RampHigh       = 2.3f;  // [m] - Height where the lift is complete
    float RunLimit       = 2.2f;  // [m] - Distance from the pivot beyond which the lift stays constant, keeping the map one-to-one
    bool  RidgeCondition = false; // [-] - Fall away on both sides of PivotY

    [[nodiscard]] Axis3D DisplacePoint(Axis3D Local) const noexcept
    {
        const float Run  = std::clamp(Local.Y - PivotY, -RunLimit, RunLimit);
        const float Lift = Slope * (RidgeCondition ? -std::fabs(Run) : Run);
        Local.Z         += Lift * Saturate((Local.Z - RampLow) / std::max(0.05f, RampHigh - RampLow));
        return Local;
    }
};

// 📝 Whole-building settlement: lean, twist and uneven decks. The ground plane z = 0 is a fixed set of the map.
struct SettlementField
{
    float LeanX      = 0.0f; // [-]   - Sideways drift per metre of height
    float LeanY      = 0.0f; // [-]   - Front-to-back drift per metre of height
    float Twist      = 0.0f; // [-]   - Lean variation along the walls
    float Undulation = 0.0f; // [m]   - Height variation of decks and roofs
    float φ          = 0.0f; // [rad] - First phase
    float ψ          = 0.0f; // [rad] - Second phase

    [[nodiscard]] Axis3D DisplacePoint(Axis3D Point) const noexcept
    {
        const float Height = std::max(0.0f, Point.Z);
        return {
            Point.X + Height * (LeanX + Twist * std::sin(0.8f * Point.Y + φ)),
            Point.Y + Height * (LeanY + Twist * std::sin(0.8f * Point.X + ψ)),
            Point.Z + Undulation * Saturate(Height / 0.8f) * std::sin(1.25f * Point.X + φ) * std::cos(1.05f * Point.Y + ψ)
        };
    }
};

} // namespace Frontier::GeometrySpace::Structural
