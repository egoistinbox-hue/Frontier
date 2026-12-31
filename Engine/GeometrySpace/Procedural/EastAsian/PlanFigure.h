/*============================================================================================================================================
                                                                PLANFIGURE.H
============================================================================================================================================*/
// 🧩 Plan outlines shared by lanterns and buildings: polygon, rectangle, circle, lobed flower and free outline, all with mitred offsets

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/ConstructionAlgebra.h"

#include <vector>

namespace Frontier::GeometrySpace::EastAsian
{

using Mathematics::Axis2D;
using Mathematics::Axis3D;
using Mathematics::EvaluateCross;
using Mathematics::EvaluateDot;
using Mathematics::EvaluateLength;
using Mathematics::NormalizeAxis;
using Structural::Blend;
using Structural::ConstructionRandom;
using Structural::Saturate;
using Structural::π;
using Structural::τ;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 A working plane on the outside of a wall, panel or roof side. Right × Upright = Outward
struct PlaneSeat
{
    Axis3D Origin  {};                       // [m]
    Axis3D Right   { 1.0f, 0.0f, 0.0f };     // [-]
    Axis3D Upright { 0.0f, 0.0f, 1.0f };     // [-]
    Axis3D Outward { 0.0f, -1.0f, 0.0f };    // [-]

    [[nodiscard]] Axis3D Locate(float X, float Y, float Z = 0.0f) const noexcept { return Origin + Right * X + Upright * Y + Outward * Z; }

    [[nodiscard]] PlaneSeat Shift(float X, float Y, float Z = 0.0f) const noexcept
    {
        PlaneSeat Moved = *this;
        Moved.Origin    = Locate(X, Y, Z);
        return Moved;
    }

    // Mirror left and right, used for paired brackets. The seat stays right-handed by viewing the work from behind.
    [[nodiscard]] PlaneSeat Reverse() const noexcept { return { Origin, -Right, Upright, -Outward }; }

    [[nodiscard]] std::array<Axis3D, 3> Directions() const noexcept { return { Right, Upright, Outward }; }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       PLAN FIGURE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Corners run counter-clockwise seen from above; side k joins corner k to corner k + 1. Every length is in metres, so the same figure
//    serves a 5 cm satellite lantern and a 12 m hall. Offsets are mitred: positive grows outward, negative shrinks inward.
class PlanFigure
{
public:
    [[nodiscard]] static PlanFigure FormulatePolygon(uint32_t CornerCount, float Circumradius, float φ = 0.0f);
    [[nodiscard]] static PlanFigure FormulateRectangle(float Width, float Depth);
    [[nodiscard]] static PlanFigure FormulateCircle(float Radius, uint32_t Divisions = 64u);
    [[nodiscard]] static PlanFigure FormulateLobed(uint32_t LobeCount, float Radius, float CuspDepth, float φ = 0.0f, uint32_t DivisionsPerLobe = 14u);
    [[nodiscard]] static PlanFigure FormulateOutline(std::vector<Axis2D> CornerLoop);

    [[nodiscard]] uint32_t  CountCorners() const noexcept { return static_cast<uint32_t>(Corners.size()); }
    [[nodiscard]] bool      CreasedCondition(uint32_t Corner) const noexcept { return Creases[Corner % CountCorners()] != 0u; }
    [[nodiscard]] Axis2D    LocateCorner(uint32_t Corner, float Offset = 0.0f) const noexcept;
    [[nodiscard]] Axis3D    LocateCorner(uint32_t Corner, float Offset, float Height) const noexcept;
    [[nodiscard]] float     MeasureSide(uint32_t Side, float Offset = 0.0f) const noexcept;         // [m] - Length of one side
    [[nodiscard]] float     MeasureApothem() const noexcept;                                        // [m] - Centre to the nearest side
    [[nodiscard]] float     MeasureReach() const noexcept;                                          // [m] - Centre to the farthest corner
    [[nodiscard]] PlaneSeat SeatSide(uint32_t Side, float Offset, float Height) const noexcept;     // Middle of a side, facing out
    [[nodiscard]] PlaneSeat SeatCorner(uint32_t Corner, float Offset, float Height) const noexcept; // On a corner, facing out along the mitre
    [[nodiscard]] PlanFigure Enlarge(float Offset) const;                                           // Same figure with every side moved

    // Indices of the creased corners, where posts and hips stand. A circle returns none.
    [[nodiscard]] std::vector<uint32_t> ListPostCorners() const;

private:
    [[nodiscard]] Axis2D EvaluateMitre(uint32_t Corner) const noexcept;

    std::vector<Axis2D>  Corners {}; // [m]
    std::vector<uint8_t> Creases {}; // [-] - 1 where the outline turns sharply
};

} // namespace Frontier::GeometrySpace::EastAsian
