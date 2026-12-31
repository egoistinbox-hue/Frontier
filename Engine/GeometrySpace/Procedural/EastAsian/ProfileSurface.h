/*============================================================================================================================================
                                                              PROFILESURFACE.H
============================================================================================================================================*/
// 🧩 Surface authors for joined, turned and stretched work: swept mouldings, turnings, plan courses, silhouettes, thin sheets

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/PlanFigure.h"
#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

#include <concepts>
#include <span>

namespace Frontier::GeometrySpace::EastAsian
{

using Structural::BuildingAssembly;
using Structural::BuildingSurface;
using Structural::FinishCategory;
using Structural::LoadDuty;
using Structural::StockAppearance;
using Structural::StockCategory;

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONCEPTS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Returns a position for s, t in [0, 1]; the outward side is ∂s × ∂t
template <typename LocatorType>
concept SheetLocator = requires(LocatorType& Locator, float s, float t)
{
    { Locator(s, t) } -> std::convertible_to<Axis3D>;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Closed cross-section, counter-clockwise. X runs across the timber, Y towards its upright side
struct SectionOutline
{
    std::vector<Axis2D>  Points  {}; // [m]
    std::vector<uint8_t> Creases {}; // [-] - 1 where the surface keeps a sharp arris
};

struct SweepDirective
{
    Axis3D Upright        { 0.0f, 0.0f, 1.0f }; // [-] - Direction the section's Y axis leans towards
    float  FinishScale    = 1.0f;               // [-] - Section scale at the end of the path
    float  ScaleExponent  = 1.0f;               // [-] - Above 1 keeps the taper for the last part of the path
    bool   LoopCondition  = false;              // [-] - The path closes on itself
};

struct TurningDirective
{
    uint32_t SectorCount = 40u;  // [cnt]
    uint32_t LobeCount   = 0u;   // [cnt] - Melon lobes pressed into the turning
    float    LobeDepth   = 0.0f; // [-]   - Radius lost between lobes
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       CURVES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] SectionOutline FormulateRectangleSection(float Breadth, float Depth, float Chamfer = -1.0f);
[[nodiscard]] SectionOutline FormulateEllipseSection(float RadiusX, float RadiusY, uint32_t Divisions = 10u);
[[nodiscard]] SectionOutline FormulateMouldedSection(float Breadth, float Depth); // Beaded face on the +X side

[[nodiscard]] std::vector<Axis3D> SampleSpline(std::span<const Axis3D> Controls, uint32_t Count, bool LoopCondition = false); // Centripetal Catmull-Rom
[[nodiscard]] std::vector<Axis2D> SampleSpline(std::span<const Axis2D> Controls, uint32_t Count);
[[nodiscard]] std::vector<Axis2D> FormulateVolute(Axis2D Centre, float StartRadius, float FinishRadius, float θ, float TurnCount, uint32_t Count);

//------------------------------------------------------------------------------------------------------------------------
//                                                    SURFACE AUTHORS
//------------------------------------------------------------------------------------------------------------------------

void AuthorSweep(BuildingSurface& Surface, std::span<const Axis3D> Path, const SectionOutline& Section, const SweepDirective& Directive = {});
void AuthorTube(BuildingSurface& Surface, std::span<const Axis3D> Path, float Radius, uint32_t Divisions = 8u, float FinishScale = 1.0f);
void AuthorBar(BuildingSurface& Surface, Axis3D Start, Axis3D Finish, float Breadth, float Depth, Axis3D Upright);
void AuthorHoop(BuildingSurface& Surface, Axis3D Centre, Axis3D Spindle, float Radius, float WireRadius, uint32_t Divisions = 28u);
void AuthorEllipsoid(BuildingSurface& Surface, Axis3D Centre, Axis3D Radii, uint32_t Divisions = 14u);

// Revolve [radius, height] about Spindle. The profile runs from the lower axis outward and up to the upper axis; open ends are capped.
void AuthorTurning(BuildingSurface& Surface, Axis3D Centre, std::span<const Axis2D> Profile, const TurningDirective& Directive = {}, Axis3D Spindle = { 0.0f, 0.0f, 1.0f });

// Carry a moulding [offset from the plan, height] round any plan figure and close it above and below.
void AuthorCourse(BuildingSurface& Surface, const PlanFigure& Plan, std::span<const Axis2D> Profile);

// Board cut to a silhouette between a lower and an upper edge with matching point counts, both running along Right.
void AuthorSilhouette(BuildingSurface& Surface, const PlaneSeat& Seat, std::span<const Axis2D> Lower, std::span<const Axis2D> Upper, float Thickness);

// Board cut to any simple counter-clockwise outline. Locate turns an outline point and a side (−1 back, +1 front) into a position.
template <typename PlacementType>
    requires std::invocable<PlacementType&, Axis2D, float>
void AuthorCutBoard(BuildingSurface& Surface, std::span<const Axis2D> Outline, PlacementType&& Locate);

// Triangle corners of a simple counter-clockwise outline, by ear clipping.
[[nodiscard]] std::vector<uint32_t> PartitionOutline(std::span<const Axis2D> Outline);

// Overlapping lotus petals in relief around a circle. Direction +1 opens upward, −1 falls.
void AuthorLotusRing(BuildingSurface& Surface, uint32_t PetalCount, float Radius, float Height, float PetalLength, float Direction, float Flare, float Belly);

// Thin sheet with real thickness: outer skin, inner skin and closed cut edges.
template <SheetLocator LocatorType>
void AuthorSheet(BuildingSurface& Surface, uint32_t CountS, uint32_t CountT, float LengthS, float LengthT, float Thickness, bool LoopCondition, LocatorType&& Locator);

// The same petals laid along the sides of a plan with corners. Offset is measured from the plan line; plans without corners get a ring.
void AuthorLotusCourse(BuildingSurface& Surface, const PlanFigure& Plan, uint32_t PetalCount, float Offset, float Height, float PetalLength, float Direction, float Flare, float Belly);

//------------------------------------------------------------------------------------------------------------------------
//                                                 TEMPLATE IMPLEMENTATIONS
//------------------------------------------------------------------------------------------------------------------------

template <typename PlacementType>
    requires std::invocable<PlacementType&, Axis2D, float>
void AuthorCutBoard(BuildingSurface& Surface, std::span<const Axis2D> Outline, PlacementType&& Locate)
{
    const std::vector<uint32_t> Corners = PartitionOutline(Outline);
    const uint32_t              Count   = static_cast<uint32_t>(Outline.size());
    for (const float Side : { 1.0f, -1.0f })
    {
        const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
        for (const Axis2D& Point : Outline) Surface.AppendPoint(Locate(Point, Side), Point.X, Point.Y);
        for (size_t Index = 0u; Index + 2u < Corners.size(); Index += 3u)
        {
            if (Side > 0.0f) Surface.AppendTriangle(First + Corners[Index], First + Corners[Index + 1u], First + Corners[Index + 2u]);
            else             Surface.AppendTriangle(First + Corners[Index], First + Corners[Index + 2u], First + Corners[Index + 1u]);
        }
    }
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        const Axis2D   Start = Outline[Index], Finish = Outline[(Index + 1u) % Count];
        const uint32_t A     = Surface.AppendPoint(Locate(Start, -1.0f), 0.0f, 0.0f);
        Surface.AppendPoint(Locate(Finish, -1.0f), 0.0f, 0.0f);
        Surface.AppendPoint(Locate(Finish, 1.0f), 0.0f, 0.0f);
        Surface.AppendPoint(Locate(Start, 1.0f), 0.0f, 0.0f);
        Surface.AppendQuad(A, A + 1u, A + 2u, A + 3u);
    }
}

template <SheetLocator LocatorType>
void AuthorSheet(BuildingSurface& Surface, uint32_t CountS, uint32_t CountT, float LengthS, float LengthT, float Thickness, bool LoopCondition, LocatorType&& Locator)
{
    const float  StepS  = 1.0f / static_cast<float>(CountS), StepT = 1.0f / static_cast<float>(CountT);
    const auto   Inner  = [&](float s, float t)
    {
        const float  Before = LoopCondition ? s - StepS * 0.5f : std::max(0.0f, s - StepS * 0.5f), After = LoopCondition ? s + StepS * 0.5f : std::min(1.0f, s + StepS * 0.5f);
        const auto   Turn   = [&](float Fraction) { return LoopCondition ? Fraction - std::floor(Fraction) : Fraction; };
        const float  Mid    = std::clamp(t, StepT * 0.5f, 1.0f - StepT * 0.5f); // 📝 Poles collapse ∂s, so the normal is read just inside them
        const Axis3D AlongS = Axis3D(Locator(Turn(After), Mid)) - Axis3D(Locator(Turn(Before), Mid));
        const Axis3D AlongT = Axis3D(Locator(s, std::min(1.0f, Mid + StepT * 0.5f))) - Axis3D(Locator(s, std::max(0.0f, Mid - StepT * 0.5f)));
        return Axis3D(Locator(s, t)) - NormalizeAxis(EvaluateCross(AlongS, AlongT)) * Thickness;
    };
    Surface.AppendPatch(CountS, CountT, LengthS, LengthT, Locator);
    Surface.AppendPatch(CountS, CountT, LengthS, LengthT, [&](float s, float t) { return Inner(1.0f - s, t); });
    Surface.AppendPatch(CountS, 1u, LengthS, Thickness, [&](float s, float t) { return t < 0.5f ? Inner(s, 0.0f) : Axis3D(Locator(s, 0.0f)); });
    Surface.AppendPatch(CountS, 1u, LengthS, Thickness, [&](float s, float t) { return t < 0.5f ? Axis3D(Locator(s, 1.0f)) : Inner(s, 1.0f); });
    if (LoopCondition) return;
    Surface.AppendPatch(1u, CountT, Thickness, LengthT, [&](float s, float t) { return s < 0.5f ? Inner(0.0f, t) : Axis3D(Locator(0.0f, t)); });
    Surface.AppendPatch(1u, CountT, Thickness, LengthT, [&](float s, float t) { return s < 0.5f ? Axis3D(Locator(1.0f, t)) : Inner(1.0f, t); });
}

} // namespace Frontier::GeometrySpace::EastAsian
