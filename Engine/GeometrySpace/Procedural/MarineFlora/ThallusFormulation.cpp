/*============================================================================================================================================
                                                           THALLUSFORMULATION.CPP
============================================================================================================================================*/
// 🧩 Fills axis shapes and organ plans for the organs that many marine species share

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/ThallusFormulation.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    AXIS SHAPES
//------------------------------------------------------------------------------------------------------------------------

void AssignRoundSection(AxisShape& Shape, float Radius, const KnotCurve& Curve)
{
    Shape.HalfWidth  = Radius;
    Shape.HalfDepth  = Radius;
    Shape.WidthCurve = Curve;
    Shape.DepthCurve = Curve;
}

void AssignWaterCourse(AxisShape& Shape, float Buoyancy, float Compliance, float Steering)
{
    Shape.Buoyancy   = Buoyancy;
    Shape.Compliance = Compliance;
    Shape.Steering   = Steering;
}

AxisShape FormulateStipe(float Length, float FootRadius, float TipRadius, uint32_t FootPigment, uint32_t TipPigment, uint32_t Rows, uint32_t Columns)
{
    AxisShape Shape {};
    Shape.Length = Length;
    AssignRoundSection(Shape, FootRadius, { { 0.0f, 1.0f }, { 1.0f, TipRadius / FootRadius } });
    Shape.FootPigment   = DecodePigment(FootPigment);
    Shape.TipPigment    = DecodePigment(TipPigment);
    Shape.MiddlePigment = Blend(Shape.FootPigment, Shape.TipPigment, 0.5f);
    Shape.Tissue        = StipeTissue;
    Shape.Rows          = Rows;
    Shape.Columns       = Columns;
    return Shape;
}

AxisShape FormulateBlade(float Length, float HalfWidth, float HalfDepth, KnotCurve WidthCurve, uint32_t FootPigment, uint32_t MiddlePigment, uint32_t TipPigment, uint32_t Rows, uint32_t Columns)
{
    AxisShape Shape {};
    Shape.Length        = Length;
    Shape.HalfWidth     = HalfWidth;
    Shape.HalfDepth     = HalfDepth;
    Shape.WidthCurve    = std::move(WidthCurve);
    Shape.DepthCurve    = { { 0.0f, 1.3f }, { 0.3f, 1.0f }, { 1.0f, 0.6f } };
    Shape.FootPigment   = DecodePigment(FootPigment);
    Shape.MiddlePigment = DecodePigment(MiddlePigment);
    Shape.TipPigment    = DecodePigment(TipPigment);
    Shape.Tissue        = BladeTissue;
    Shape.Rows          = Rows;
    Shape.Columns       = Columns;
    return Shape;
}

AxisShape FormulateBladder(float Length, float Radius, uint32_t FootPigment, uint32_t TipPigment, float NeckShare, float TipShare)
{
    AxisShape Shape = FormulateStipe(Length, Radius, Radius, FootPigment, TipPigment, 9u, 10u);
    AssignRoundSection(Shape, Radius, { { 0.0f, NeckShare }, { 0.18f, NeckShare * 1.2f + 0.25f }, { 0.42f, 0.95f }, { 0.62f, 1.0f }, { 0.85f, 0.72f }, { 1.0f, TipShare } });
    Shape.Tissue    = BladderTissue;
    Shape.Wander    = 0.05f;
    Shape.Variation = 0.08f;
    return Shape;
}

AxisShape FormulateFilament(float Length, float Radius, uint32_t FootPigment, uint32_t TipPigment, uint32_t Rows)
{
    AxisShape Shape = FormulateStipe(Length, Radius, Radius * 0.45f, FootPigment, TipPigment, Rows, 6u);
    Shape.Tissue    = FilamentTissue;
    Shape.Wander    = 0.55f;
    return Shape;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    ORGAN PLANS
//------------------------------------------------------------------------------------------------------------------------

std::shared_ptr<const OrganPlan> FormulateForking(const ForkPlan& Plan)
{
    const auto Grade = [&](AxisShape Shape, uint32_t Level, float From, float Until)
    {
        const float LengthShare = std::pow(Plan.LengthRatio, static_cast<float>(Level));
        const float WidthShare  = std::pow(Plan.WidthRatio, static_cast<float>(Level));
        Shape.Length       *= LengthShare;
        Shape.HalfWidth    *= WidthShare;
        Shape.HalfDepth    *= std::sqrt(WidthShare);
        Shape.PigmentFrom   = From;
        Shape.PigmentUntil  = Until;
        return Shape;
    };
    std::shared_ptr<const OrganPlan> Next = Share({ .Shape = Grade(Plan.Tip, Plan.Levels, 0.82f, 1.0f) });
    for (uint32_t Level = Plan.Levels; Level-- > 0u;)
    {
        const float From  = 0.82f * static_cast<float>(Level) / static_cast<float>(Plan.Levels);
        const float Until = 0.82f * static_cast<float>(Level + 1u) / static_cast<float>(Plan.Levels);
        OrganPlan   Fork  {};
        Fork.Shape       = Grade(Plan.Segment, Level, From, Until);
        Fork.Summit      = Next;
        Fork.Straps      = Plan.Straps;
        Fork.StrapAngle  = Plan.StrapAngle;
        Fork.StrapSpread = Plan.StrapSpread;
        Fork.PlaneTurn   = Plan.PlaneTurn;
        Fork.EndChance   = Level == 0u ? 0.0f : Plan.EndChance;
        Fork.Terminal    = Share({ .Shape = Grade(Plan.Tip, Level + 1u, Until, 1.0f) });
        Next             = Share(std::move(Fork));
    }
    return Next;
}

OrganPlan FormulateHoldfast(const HoldfastPlan& Plan)
{
    OrganPlan Result {};
    AxisShape Body = FormulateStipe(Plan.Height, Plan.Radius, Plan.Radius, Plan.Pigment, Plan.Pigment, 7u, Plan.Columns);
    const float Neck = Plan.Summit ? std::clamp(Plan.SummitRadius * 1.25f / Plan.Radius, 0.06f, 0.95f) : 0.22f;
    AssignRoundSection(Body, Plan.Radius, { { 0.0f, 0.90f }, { 0.22f, 1.0f }, { 0.55f, 0.80f + 0.1f * Neck }, { 0.82f, 0.5f + 0.42f * Neck }, { 1.0f, Neck } });
    Body.LengthSpread = 0.05f;
    Body.Wander       = 0.0f;
    Body.Relief       = 0.05f * Plan.Radius;
    Body.ReliefSize   = 0.35f * Plan.Radius;
    Body.Tissue       = HoldfastTissue;
    Result.Launch.Position = { 0.0f, 0.0f, -0.22f * Plan.Height };
    Result.Shape           = Body;
    Result.Summit          = Plan.Summit;
    if (Plan.HapteraTiers > 0u)
    {
        AxisShape Claw = FormulateStipe(Plan.HapteraLength, Plan.HapteraRadius, Plan.HapteraRadius * 0.8f, Plan.Pigment, Plan.Pigment, 8u, 6u);
        AssignRoundSection(Claw, Plan.HapteraRadius, { { 0.0f, 1.25f }, { 0.5f, 0.85f }, { 1.0f, 1.15f } });
        Claw.Tissue    = HoldfastTissue;
        Claw.Prostrate = true;
        Claw.Wander    = 0.7f;
        AssignWaterCourse(Claw, -1.0f, 0.0f, 1.6f);
        AxisShape Point = Claw;
        Point.Length *= 0.55f;
        AssignRoundSection(Point, Plan.HapteraRadius * 0.7f, { { 0.0f, 1.0f }, { 1.0f, 0.4f } });
        const std::shared_ptr<const OrganPlan> Haptera = FormulateForking({ .Segment = Claw, .Tip = Point, .Levels = std::max(1u, Plan.HapteraForks), .LengthRatio = 0.62f, .WidthRatio = 0.8f, .StrapAngle = 0.5f, .StrapSpread = 0.25f, .PlaneTurn = 0.7f, .EndChance = 0.2f });
        Result.Arrays.push_back({ .Organ = Haptera, .Order = ArrayOrder::Whorled, .Count = Plan.HapteraTiers, .WhorlSize = Plan.HapteraWhorl, .From = 0.24f, .Until = Plan.Shoot ? 0.52f : 0.84f, .FootAngle = 1.75f, .TipAngle = 1.15f, .AngleSpread = 0.25f, .LengthCurve = { { 0.0f, 0.75f }, { 1.0f, 1.15f } }, .LengthSpread = 0.3f });
    }
    if (Plan.Shoot)
    {
        Result.Arrays.push_back({ .Organ = Plan.Shoot, .Order = ArrayOrder::Whorled, .Count = Plan.ShootTiers, .WhorlSize = Plan.ShootWhorl, .From = Plan.HapteraTiers > 0u ? std::max(0.62f, Plan.ShootFrom) : Plan.ShootFrom, .Until = 0.93f, .FootAngle = Plan.OuterAngle, .TipAngle = Plan.InnerAngle, .AngleSpread = 0.18f, .LengthCurve = Plan.ShootCurve, .LengthSpread = 0.22f });
    }
    return Result;
}

std::shared_ptr<const OrganPlan> FormulateRootHair(float Length, float Radius, uint32_t Pigment)
{
    AxisShape Root = FormulateFilament(Length, Radius, Pigment, Pigment, 7u);
    Root.Tissue    = HoldfastTissue;
    AssignWaterCourse(Root, -1.0f, 0.0f, 0.8f);
    return Share({ .Shape = Root });
}

OrganPlan FormulateRhizome(const RhizomePlan& Plan)
{
    AxisShape Runner = FormulateStipe(Plan.Length, Plan.Radius, Plan.Radius * 0.6f, Plan.Pigment, Plan.Pigment, 18u, 10u);
    AssignRoundSection(Runner, Plan.Radius, { { 0.0f, 0.7f }, { 0.04f, 1.0f }, { 0.94f, 0.9f }, { 1.0f, 0.35f } });
    Runner.Articulation = 0.14f;
    Runner.SegmentCount = static_cast<float>(Plan.Shoots) * 1.5f;
    Runner.SegmentPower = 9.0f;
    Runner.Tissue       = Plan.Tissue;
    Runner.Wander       = 0.35f;
    // 📝 Stay level: a creeping axis neither surfaces nor dives
    Runner.Prostrate    = Plan.Depth < 0.0f;
    Runner.Compliance   = 0.0f;

    OrganPlan  Result {};
    Result.Shape           = Runner;
    Result.Launch.Position = { -0.5f * Plan.Length, 0.0f, -Plan.Depth };
    Result.Launch.Heading  = { 1.0f, 0.0f, 0.0f };
    Result.Launch.Facing   = { 0.0f, 0.0f, 1.0f };
    const auto Populate = [&](OrganPlan& Axis, uint32_t Shoots, uint32_t Roots)
    {
        if (Plan.Shoot) Axis.Arrays.push_back({ .Organ = Plan.Shoot, .Order = ArrayOrder::Dorsal, .Count = Shoots, .From = 0.05f, .Until = 0.96f, .FootAngle = 1.45f, .TipAngle = 1.2f, .AngleSpread = 0.2f, .LengthCurve = { { 0.0f, 0.95f }, { 0.6f, 1.0f }, { 1.0f, 0.6f } }, .LengthSpread = 0.22f, .Coplanar = false });
        if (Plan.Root)  Axis.Arrays.push_back({ .Organ = Plan.Root, .Order = ArrayOrder::Ventral, .Count = Roots, .From = 0.03f, .Until = 0.95f, .FootAngle = 1.5f, .TipAngle = 1.3f, .AngleSpread = 0.4f, .LengthSpread = 0.35f });
    };
    Populate(Result, Plan.Shoots, Plan.Roots);
    if (Plan.Laterals > 0u)
    {
        OrganPlan Side {};
        Side.Shape              = Runner;
        Side.Shape.Length       = Plan.Length * Plan.LateralShare;
        Side.Shape.HalfWidth    = Plan.Radius * 0.85f;
        Side.Shape.HalfDepth    = Plan.Radius * 0.85f;
        Side.Shape.WidthCurve   = { { 0.0f, 0.75f }, { 0.06f, 1.0f }, { 0.94f, 0.9f }, { 1.0f, 0.35f } };
        Side.Shape.DepthCurve   = Side.Shape.WidthCurve;
        const auto Share2 = [&](uint32_t Count) { return std::max(2u, static_cast<uint32_t>(static_cast<float>(Count) * Plan.LateralShare + 0.5f)); };
        Side.Shape.SegmentCount = static_cast<float>(Share2(Plan.Shoots)) * 1.5f;
        Populate(Side, Share2(Plan.Shoots), Share2(Plan.Roots));
        Result.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Opposite, .Count = Plan.Laterals, .From = 0.14f, .Until = 0.72f, .FootAngle = Plan.LateralAngle, .TipAngle = Plan.LateralAngle * 0.9f, .AngleSpread = 0.2f, .LengthSpread = 0.25f, .Coplanar = true });
    }
    return Result;
}

} // namespace Frontier::GeometrySpace::MarineFlora
