/*============================================================================================================================================
                                                           FOLIAGEGROWTH.CPP
============================================================================================================================================*/
// 🧩 One leaf per ring of the bearing stem, so neighbouring leaf bases can never claim the same opening

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/FoliageGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] Axis3D FormulatePlanar(float Azimuth) noexcept { return { std::cos(Azimuth), std::sin(Azimuth), 0.0f }; }

[[nodiscard]] Axis3D CarryFacing(Axis3D Facing, Axis3D Heading) noexcept { return NormalizeAxis(RejectFrom(Facing, Heading), SelectPerpendicular(Heading)); }

[[nodiscard]] BladeShape Resize(BladeShape Shape, float Scale) noexcept
{
    Shape.Length *= Scale; Shape.Width *= Scale; Shape.Thickness *= Scale; Shape.Keel *= Scale; Shape.SpineLength *= Blend(1.0f, Scale, 0.5f); Shape.Tooth.Length *= Blend(1.0f, Scale, 0.6f); Shape.Tooth.Radius *= Blend(1.0f, Scale, 0.6f);
    return Shape;
}

[[nodiscard]] BladeShape Wither(BladeShape Shape, float Share) noexcept
{
    const Axis3D Straw { 0.42f, 0.32f, 0.17f };
    Shape.Pigment     = Blend(Shape.Pigment, Straw, 0.75f * Share);
    Shape.TipPigment  = Blend(Shape.TipPigment, Straw, Share);
    Shape.FootPigment = Blend(Shape.FootPigment, Straw, 0.5f * Share);
    return Shape;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     FLOWERING STALKS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Set flowers along a finished limb between two shares of its length.
void FlowerAlong(ContiguousSurface& Skin, Limb& Axis, const StalkShape& Shape, float From, uint32_t Count, float Flowering, GrowthRandom Random)
{
    const uint32_t Rows = Axis.Skin.Rows;
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        GrowthRandom   Stream  = Random.Derive(Index);
        const float    Rising  = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Count);
        const uint32_t Row     = static_cast<uint32_t>(Blend(From, 0.985f, Rising) * static_cast<float>(Rows - 2u));
        const float    Turn    = static_cast<float>(Index) * GoldenDivergence;
        const Axis3D   Outward = Axis.Path[Row].QuerySide() * std::cos(Turn) + Axis.Path[Row].Facing * std::sin(Turn);
        if (!Stream.NextChance(Flowering)) continue;
        const Port     Opening = OpenLimb(Skin, Axis, Row, Outward, Shape.Flower.TubeRadius);
        if (Opening.Loop.empty()) continue;
        const bool     Budding = Rising > 1.0f - Shape.BudShare;
        const bool     Podded  = Rising < Shape.FruitShare;
        const float    Angle   = Budding ? Shape.FlowerAngle * 0.45f : Shape.FlowerAngle * Stream.NextBetween(0.88f, 1.10f);
        const Axis3D   Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, Angle);
        const Carriage Seat    { Opening.Seat.Position, Heading, CarryFacing(Axis.Path[Row].Heading, Heading) };
        if (Podded) GrowFruit(Skin, Opening.Loop, Seat, Shape.Fruit, Stream);
        else        GrowFlower(Skin, Opening.Loop, Seat, Shape.Flower, Stream, Budding ? Blend(0.85f, 0.40f, (Rising - 1.0f + Shape.BudShare) / std::max(Shape.BudShare, 0.01f)) : 1.0f, Budding ? 0.06f : 1.0f);
    }
}

} // namespace

void GrowStalk(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const StalkShape& Shape, float Flowering, GrowthRandom Random)
{
    Limb Axis = GrowLimb(Skin, Foot, Start, Shape.Axis, Random.Derive(1u));
    const uint32_t Rows = Axis.Skin.Rows;
    for (uint32_t Index = 0u; Index < Shape.Bracts; ++Index)
    {
        const float    Rising  = (static_cast<float>(Index) + 0.6f) / static_cast<float>(Shape.Bracts);
        const uint32_t Row     = 1u + static_cast<uint32_t>(Rising * Shape.FlowerFrom * static_cast<float>(Rows - 3u));
        const float    Turn    = static_cast<float>(Index) * GoldenDivergence + 1.0f;
        const Port     Opening = OpenLimb(Skin, Axis, Row, Axis.Path[Row].QuerySide() * std::cos(Turn) + Axis.Path[Row].Facing * std::sin(Turn), std::min(Shape.Bract.Width * 0.45f, Axis.Radii[Row] * 0.9f));
        if (Opening.Loop.empty()) continue;
        const Axis3D Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, 0.35f);
        GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Axis.Path[Row].Heading * 0.35f - Opening.Seat.Heading, Heading) }, Resize(Shape.Bract, Blend(1.15f, 0.7f, Rising)), Random.Derive(20u + Index));
    }
    if (Shape.Category == StalkCategory::Raceme)
    {
        FlowerAlong(Skin, Axis, Shape, Shape.FlowerFrom, Shape.Flowers, Flowering, Random.Derive(2u));
    }
    else
    {
        for (uint32_t Index = 0u; Index < Shape.Branches; ++Index)
        {
            GrowthRandom   Stream  = Random.Derive(200u + Index);
            const float    Rising  = (static_cast<float>(Index) + 0.3f) / static_cast<float>(Shape.Branches);
            const uint32_t Row     = static_cast<uint32_t>(Blend(Shape.FlowerFrom, 0.97f, Rising) * static_cast<float>(Rows - 2u));
            const float    Turn    = static_cast<float>(Index) * GoldenDivergence;
            const float    Girth   = Axis.Radii[Row] * (Shape.Category == StalkCategory::Tiered ? 0.55f : 0.45f);
            const Port     Opening = OpenLimb(Skin, Axis, Row, Axis.Path[Row].QuerySide() * std::cos(Turn) + Axis.Path[Row].Facing * std::sin(Turn), Girth);
            if (Opening.Loop.empty()) continue;
            LimbShape Bough = Shape.Axis;
            const float Hump = Shape.Category == StalkCategory::Panicle ? Blend(0.75f, 1.0f, std::sin(π * std::min(1.0f, Rising * 1.6f + 0.2f))) : 1.0f;
            Bough.Length = Shape.BranchLength * Blend(1.0f, Shape.BranchTaper, Rising) * Hump * Stream.NextBetween(0.88f, 1.1f);
            Bough.FootRadius = Girth; Bough.TipRadius = Girth * 0.55f; Bough.Flare = 0.6f; Bough.Rise = Shape.BranchRise; Bough.Rows = 16u; Bough.Columns = 8u; Bough.Wander = 0.35f; Bough.Relief = 0.0f; Bough.Ringing = 0.0f;
            const Axis3D Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, Shape.BranchAngle * Blend(1.0f, 0.75f, Rising));
            Limb Branch = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Axis.Path[Row].Heading, Heading) }, Bough, Stream.Derive(1u));
            StalkShape Local = Shape;
            Local.BudShare = Rising > 1.0f - Shape.BudShare ? 1.0f : (Shape.Category == StalkCategory::Tiered ? 0.0f : 0.25f);
            Local.FruitShare = Rising < Shape.FruitShare ? 1.0f : 0.0f;
            if (Shape.Category == StalkCategory::Tiered)
            {
                // 📝 A candelabrum branch ends in a small head whose cells each bear one upright flower
                const Carriage Tip     = Branch.QueryTip();
                const uint32_t Columns = 12u;
                const float    Reach   = Bough.TipRadius * 2.6f;
                Lattice Head = Skin.Extend(Skin.Summit(Branch.Skin), 6u, Columns, [&](uint32_t RingRow, uint32_t Column) -> SkinVertex
                {
                    const float Inward = static_cast<float>(RingRow) / 6.0f;
                    const float θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
                    return { Tip.Position + Tip.Heading * (Reach * 0.9f * std::sin(π * 0.5f * (Inward + 0.1f))) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * (Reach * std::cos(Inward * 1.35f)), Shape.Axis.TipPigment, TissueCategory::Epidermis, {} };
                });
                for (uint32_t Bud = 0u; Bud < Shape.Flowers; ++Bud)
                {
                    const Port Site = Skin.Open(Head, (Bud * 5u / Shape.Flowers) % 5u, 1u, static_cast<int32_t>(Bud * 5u + Bud / 12u), 1u, Tip.Heading);
                    if (Site.Loop.empty() || !Stream.NextChance(Flowering)) { if (!Site.Loop.empty()) Skin.SealFlat(Site.Loop); continue; }
                    const Axis3D Aim = NormalizeAxis(Site.Seat.Heading * 0.75f + SkywardAxis * 0.65f, SkywardAxis);
                    if (Local.FruitShare > 0.5f) GrowFruit(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Heading, Aim) }, Shape.Fruit, Stream.Derive(70u + Bud));
                    else GrowFlower(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Heading, Aim) }, Shape.Flower, Stream.Derive(70u + Bud), Local.BudShare > 0.9f ? 0.7f : 1.0f, Local.BudShare > 0.9f ? 0.06f : 1.0f);
                }
                Skin.SealFan(Skin.Summit(Head), { Tip.Position + Tip.Heading * (Reach * 0.95f), Shape.Axis.TipPigment, TissueCategory::Epidermis, {} });
                Skin.Enclose(Head);
                Skin.Enclose(Branch.Skin);
                if (Index == Shape.Branches / 3u) Skin.Remark(FeatureCategory::Flower, Tip.Position + Tip.Heading * Reach, NormalizeAxis(Opening.Seat.Heading + Axis3D { 0.2f, -0.4f, 0.2f }, Opening.Seat.Heading), Shape.Flower.TubeLength + Shape.Flower.Stamen.Length + Reach * 1.6f);
            }
            else
            {
                FlowerAlong(Skin, Branch, Local, 0.18f, Shape.Flowers, Flowering, Stream.Derive(2u));
                FinishLimb(Skin, Branch, Bough.TipRadius);
            }
        }
    }
    const uint32_t Middle = static_cast<uint32_t>(Blend(Shape.FlowerFrom, 1.0f, 0.35f) * static_cast<float>(Rows - 1u));
    if (Shape.Category != StalkCategory::Tiered) Skin.Remark(Shape.FruitShare >= 1.0f ? FeatureCategory::Fruit : FeatureCategory::Flower, Axis.Path[Middle].Position, { 0.7f, -0.7f, 0.1f }, std::max(6.0f * Shape.Flower.TubeLength, 5.0f * Shape.Flower.Petal.Length));
    FinishLimb(Skin, Axis, Shape.Axis.TipRadius * 1.5f);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        ROSETTES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowLeaf(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const LeafSpray& Spray, float Scale, float Drought, GrowthRandom Random);

} // namespace

void GrowRosette(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const RosetteShape& Shape, const StalkShape* Stalk, uint32_t SideStalks, const GrowthSettings& Settings, GrowthRandom Random)
{
    const uint32_t Living  = std::max(6u, static_cast<uint32_t>(static_cast<float>(Shape.LeafCount) * Blend(0.45f, 1.0f, Settings.Maturity)));
    const uint32_t Leaves  = Living + Shape.SkirtCount;
    const uint32_t Rows    = Leaves + 3u;
    const uint32_t Columns = 24u;
    const auto     Girth   = [&](float s) { return Shape.CoreRadius * Blend(1.0f, 0.26f, std::pow(s, 1.6f)); };
    Lattice Core = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float θ = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        return { Start.Position + Start.Heading * (Shape.CoreHeight * (s + 0.01f)) + (Start.QuerySide() * std::cos(θ) + Start.Facing * std::sin(θ)) * Girth(s), Blend(Shape.SkirtPigment, Shape.Leaf.FootPigment, EvaluateRamp(0.0f, 0.4f, s)), TissueCategory::Bark, {} };
    });
    for (uint32_t Index = 0u; Index < Leaves; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(100u + Index);
        const uint32_t Row   = 1u + Index;
        const float  s       = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const bool   Dead    = Index < Shape.SkirtCount;
        const float  Youth   = Dead ? 0.0f : (static_cast<float>(Index - Shape.SkirtCount) + 0.5f) / static_cast<float>(Living);
        const float  Turn    = static_cast<float>(Index) * Shape.Divergence + Shape.Jitter * Stream.NextSigned();
        const float  Cell    = τ * Girth(s) / static_cast<float>(Columns);
        const uint32_t Wide  = std::clamp(static_cast<uint32_t>(Shape.FootWidth * Shape.CoreRadius * Blend(1.0f, 0.4f, Youth) / Cell + 0.5f), 2u, Columns / 3u);
        const Port   Opening = Skin.Open(Core, Row, 1u, static_cast<int32_t>(std::lround(Turn / τ * static_cast<float>(Columns) - 0.5f * static_cast<float>(Wide))), Wide, Start.Heading);
        if (Opening.Loop.empty()) continue;
        const Axis3D Radial  = NormalizeAxis(RejectFrom(Opening.Seat.Position - Start.Position, Start.Heading), Start.Facing);
        float        Angle   = Blend(Shape.OuterAngle, Shape.InnerAngle, std::pow(Youth, Shape.AnglePower)) + Shape.Jitter * Stream.NextSigned();
        const float  Growth  = Blend(1.0f, Shape.YoungScale, std::pow(Youth, 1.8f)) * Blend(0.88f, 1.0f, EvaluateRamp(0.0f, 0.18f, Youth)) * Stream.NextBetween(0.93f, 1.06f) * Blend(0.62f, 1.0f, Settings.Maturity);
        BladeShape   Leaf    = Resize(Shape.Leaf, Growth);
        Leaf.Bend  += Shape.OldBend * (1.0f - Youth);
        Leaf.Twist += 0.10f * Stream.NextSigned();
        Leaf.Fold  *= Blend(1.0f, 1.25f, Youth) * (1.0f + 0.35f * Settings.Drought);
        if (Shape.YoungPigment.X + Shape.YoungPigment.Y + Shape.YoungPigment.Z > 0.0f) { Leaf.Pigment = Blend(Leaf.Pigment, Shape.YoungPigment, Youth); Leaf.TipPigment = Blend(Leaf.TipPigment, Shape.YoungPigment, Youth); }
        if (Settings.Drought > 0.0f) Leaf = Wither(Leaf, Settings.Drought * EvaluateRamp(0.5f, 0.0f, Youth));
        if (Dead)
        {
            Angle = Shape.OuterAngle + 0.75f + 0.5f * Stream.NextUnit();
            Leaf = Resize(Leaf, 0.8f);
            Leaf.Pigment = Leaf.TipPigment = Leaf.FootPigment = Leaf.MarginPigment = Shape.SkirtPigment; Leaf.RibShare = 0.0f; Leaf.Tissue = TissueCategory::Papery; Leaf.Thickness *= 0.5f; Leaf.Droop = 0.8f; Leaf.Undulation = 0.25f; Leaf.SpeckShare = 0.0f;
        }
        const Axis3D Heading = NormalizeAxis(Start.Heading * std::cos(Angle) + Radial * std::sin(Angle), Radial);
        const Axis3D Facing  = NormalizeAxis(Start.Heading * std::sin(Angle) - Radial * std::cos(Angle), Start.Heading);
        if (Shape.Frond.Leaflets > 0u && !Dead)
        {
            GrowLeaf(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Shape.Frond, Growth, Settings.Drought * 0.5f, Stream);
            if (Index == Shape.SkirtCount + Living / 3u)
            {
                const float Reach = Shape.Frond.RachisLength * Growth;
                Skin.Remark(FeatureCategory::Leaf, Opening.Seat.Position + Heading * (Reach * 0.45f), NormalizeAxis(Facing + Heading * 0.3f, Facing), Reach * 0.30f);
                Skin.Remark(FeatureCategory::Junction, Opening.Seat.Position, NormalizeAxis(Radial + Start.Heading * 0.35f, Radial), Shape.CoreRadius * 3.0f);
            }
            continue;
        }
        GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Leaf, Stream);
        if (Index == Shape.SkirtCount + Living / 3u)
        {
            Skin.Remark(FeatureCategory::Leaf, Opening.Seat.Position + Heading * (Leaf.Length * 0.55f), NormalizeAxis(Facing + Heading * 0.4f, Facing), Leaf.Length * 0.42f);
            if (Leaf.ToothCount > 0u || Leaf.SpineLength > 0.0f) Skin.Remark(FeatureCategory::Thorn, Opening.Seat.Position + Heading * (Leaf.Length * 0.80f), NormalizeAxis(Facing + Heading * 0.5f, Facing), Leaf.Length * 0.17f);
            Skin.Remark(FeatureCategory::Junction, Opening.Seat.Position + Heading * (Leaf.Length * 0.08f), NormalizeAxis(Radial * 0.5f + Start.Heading * 0.9f, Radial), Shape.CoreRadius * 2.0f + Leaf.Width * 0.5f);
        }
    }
    // Side stalks use free cells next to the inner leaves
    if (Stalk != nullptr)
    {
        for (uint32_t Index = 0u; Index < SideStalks; ++Index)
        {
            const float Turn = static_cast<float>(Index) * 2.1f + 0.6f;
            for (uint32_t Attempt = 0u; Attempt < 24u; ++Attempt)
            {
                const uint32_t Row     = Rows - 5u - std::min(Rows - 6u, (Rows / 5u) + Attempt / 6u);
                const Port     Opening = Skin.Open(Core, Row, 2u, static_cast<int32_t>(Turn / τ * static_cast<float>(Columns)) + static_cast<int32_t>(Attempt * 4u), 3u, Start.Heading);
                if (Opening.Loop.empty()) continue;
                const Axis3D Heading = NormalizeAxis(Start.Heading + Opening.Seat.Heading * 0.30f, Start.Heading);
                GrowStalk(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Opening.Seat.Heading, Heading) }, *Stalk, Settings.Flowering, Random.Derive(900u + Index));
                break;
            }
        }
    }
    const Rim      Last = Skin.Summit(Core);
    const Carriage Tip  { Start.Position + Start.Heading * (Shape.CoreHeight * 1.01f), Start.Heading, Start.Facing };
    if (Stalk != nullptr && SideStalks == 0u)
    {
        GrowStalk(Skin, Last, Tip, *Stalk, Settings.Flowering, Random.Derive(900u));
    }
    else
    {
        // Youngest leaf, still rolled around the growing point
        BladeShape Spear = Resize(Shape.Leaf, Shape.YoungScale * 0.85f * Blend(0.62f, 1.0f, Settings.Maturity));
        Spear.Fold = Spear.FoldTip = 2.6f; Spear.Bend = 0.0f; Spear.Undulation = 0.0f; Spear.ToothCount = 0u; Spear.ThreadCount = 0u; Spear.Width = std::min(Spear.Width, Shape.CoreRadius * 1.6f); Spear.Keel = 0.0f; Spear.Thickness *= 0.5f;
        if (Shape.YoungPigment.X + Shape.YoungPigment.Y + Shape.YoungPigment.Z > 0.0f) Spear.Pigment = Spear.TipPigment = Shape.YoungPigment;
        GrowBlade(Skin, Last, Tip, Spear, Random.Derive(901u));
    }
    Skin.Enclose(Core);
}

namespace
{

// Collar between root and trunk. Its upper ring has the radius of the first ring of the trunk and its walls are upright there,
// so bark runs into the root crown without a step. Relief of the trunk sets in gradually above it.
[[nodiscard]] Lattice GrowTrunkCollar(ContiguousSurface& Skin, LimbShape& Axis, float Sunk, const RootShape& Root, float& FootingRadius, GrowthRandom Random)
{
    const float    Reach   = Axis.FootRadius * (1.0f + Axis.Flare + CaudexFootShare * Axis.Swelling);
    const uint32_t Columns = Skin.Refine(static_cast<float>(Axis.Columns), 16u);
    const uint32_t Rows    = Skin.Refine(7.0f, 5u);
    const uint32_t Seed    = Random.NextBits();
    const float    Depth   = 0.95f * Axis.FootRadius;
    Axis.ReliefLead  = std::max(Axis.ReliefLead, 1.6f * Axis.FootRadius);
    Axis.UprightFoot = true;
    FootingRadius   = 0.92f * Reach;
    return Skin.Extend({}, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s     = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Lump  = EvaluateLatticeNoise({ std::cos(θ) * 1.8f, std::sin(θ) * 1.8f, s * 1.5f }, Seed) * (1.0f - s);
        const float Girth = Reach * (Blend(0.92f, 1.0f, EvaluateRamp(0.0f, 1.0f, s)) + 0.06f * Lump);
        const Axis3D Tone = Blend(Root.Pigment, Blend(Axis.FootPigment, Axis.CrackPigment, Axis.Relief > 0.0f ? Axis.CrackShare * MeanCrackShare : 0.0f), EvaluateRamp(0.05f, 0.9f, s));
        return { Axis3D { 0.0f, 0.0f, -Sunk - Depth * (1.0f - s) } + FormulatePlanar(θ) * Girth, Tone * (1.0f + 0.2f * Lump), TissueCategory::Bark, {} };
    });
}

// Lead a branch out of its share of a forked ring. Every column follows a curve that starts along the bearer and ends along the branch,
// so bark runs through the fork without an edge. Returns the ring on which the branch continues.
[[nodiscard]] Rim GrowSaddle(ContiguousSurface& Skin, const Rim& Loop, const Carriage& Bearer, Axis3D Outward, const Carriage& Target, float Radius, const LimbShape& Bark, GrowthRandom Random)
{
    const uint32_t     Columns = Skin.Refine(static_cast<float>(Bark.Columns), 8u);
    const uint32_t     Rows    = Skin.Refine(9.0f, 6u);
    const uint32_t     Corners = static_cast<uint32_t>(Loop.size());
    std::vector<float> Spans(Corners + 1u, 0.0f);
    for (uint32_t Corner = 0u; Corner < Corners; ++Corner) Spans[Corner + 1u] = Spans[Corner] + EvaluateLength(Skin.Vertices[Loop[(Corner + 1u) % Corners]].Position - Skin.Vertices[Loop[Corner]].Position);
    const float Whole = Spans[Corners];

    struct Strand { Axis3D Position {}; Axis3D Pigment {}; };
    std::vector<Strand> Strands(Columns);
    float Sine   = 0.0f;
    float Cosine = 0.0f;
    uint32_t Corner = 0u;
    for (uint32_t Column = 0u; Column < Columns; ++Column)
    {
        const float Walked = Whole * static_cast<float>(Column) / static_cast<float>(Columns);
        while (Corner + 1u < Corners && Spans[Corner + 1u] <= Walked) ++Corner;
        const SkinVertex& First  = Skin.Vertices[Loop[Corner]];
        const SkinVertex& Second = Skin.Vertices[Loop[(Corner + 1u) % Corners]];
        const float       Part   = Saturate((Walked - Spans[Corner]) / std::max(Spans[Corner + 1u] - Spans[Corner], 1.0e-9f));
        Strands[Column] = { Blend(First.Position, Second.Position, Part), Blend(First.Pigment, Second.Pigment, Part) };
        const Axis3D Radial = Strands[Column].Position - Target.Position;
        const float  θ      = std::atan2(EvaluateDot(Radial, Target.Facing), EvaluateDot(Radial, Target.QuerySide())) - τ * static_cast<float>(Column) / static_cast<float>(Columns);
        Sine   += std::sin(θ);
        Cosine += std::cos(θ);
    }
    const float    Turn      = std::atan2(Sine, Cosine);
    const float    Reach     = std::max(EvaluateLength(Target.Position - Bearer.Position), Radius) * 1.15f;
    const float    Girth     = std::max(Radius, 0.31831f * Whole * 0.5f);
    const uint32_t NoiseSeed = Random.NextBits();
    Lattice Saddle = Skin.Extend(Loop, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float  t      = static_cast<float>(Row + 1u) / static_cast<float>(Rows);
        const float  θ      = Turn + τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const Axis3D Start  = Strands[Column].Position;
        const Axis3D Finish = Target.Position + (Target.QuerySide() * std::cos(θ) + Target.Facing * std::sin(θ)) * Radius;
        const float  Inner  = 1.0f - Saturate(EvaluateDot(Start - Bearer.Position, Outward) / Girth); // 📝 Strands beside the crotch lean away from the neighbouring branch at once
        const Axis3D Leave  = NormalizeAxis(Bearer.Heading + Outward * (0.9f * Inner), Bearer.Heading) * Reach;
        const Axis3D Arrive = Target.Heading * Reach;
        const float  t2     = t * t;
        const float  t3     = t2 * t;
        Axis3D Position = Start * (2.0f * t3 - 3.0f * t2 + 1.0f) + Leave * (t3 - 2.0f * t2 + t) + Finish * (3.0f * t2 - 2.0f * t3) + Arrive * (t3 - t2);
        const float  Grain  = Bark.ReliefSize > 0.0f ? EvaluateLatticeNoise(Position * (1.0f / Bark.ReliefSize), NoiseSeed) : 0.0f;
        const Axis3D Middle = Blend(Bearer.Position, Target.Position, t);
        Position = Position + NormalizeAxis(RejectFrom(Position - Middle, Target.Heading), Outward) * (Bark.Relief * Radius * 1.4f * Grain * t * (1.0f - t));
        const Axis3D Pigment = Blend(Strands[Column].Pigment, Blend(Bark.FootPigment, Bark.CrackPigment, Bark.Relief > 0.0f ? Bark.CrackShare * MeanCrackShare : 0.0f), t);
        return { Position, Pigment * (1.0f + 0.35f * Grain * t * (1.0f - t)), Bark.Tissue, {} };
    });
    Skin.Enclose(Saddle);
    return Skin.Summit(Saddle);
}

void GrowForkedStem(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const RosettePlan& Plan, LimbShape Axis, uint32_t Generation, const GrowthSettings& Settings, uint32_t& Blooming, GrowthRandom Random)
{
    Limb Stem = GrowLimb(Skin, Foot, Start, Axis, Random.Derive(1u));
    const Carriage Tip = Stem.QueryTip();
    for (uint32_t Index = 0u; Index < Plan.TrunkThorns; ++Index)
    {
        const float    Turn    = static_cast<float>(Index / 3u) * GoldenDivergence + static_cast<float>(Index % 3u) * 0.22f;
        const uint32_t Row     = 1u + Index * (Stem.Skin.Rows - 3u) / Plan.TrunkThorns;
        const Port     Opening = OpenLimb(Skin, Stem, Row, Stem.Path[Row].QuerySide() * std::cos(Turn) + Stem.Path[Row].Facing * std::sin(Turn), 0.0f);
        if (Opening.Loop.empty()) continue;
        GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, FormulateBranchHeading(Stem.Path[Row], Opening.Seat.Heading, Random.NextBetween(1.2f, 1.75f)), Stem.Path[Row].Heading * -1.0f, Plan.TrunkThorn, Random);
        if (Index == Plan.TrunkThorns * 2u / 3u) Skin.Remark(FeatureCategory::Thorn, Opening.Seat.Position, Opening.Seat.Heading, Plan.TrunkThorn.Length * 2.0f);
    }
    if (Generation == 0u)
    {
        const bool Flowering = Blooming > 0u;
        if (Flowering) --Blooming;
        GrowRosette(Skin, Skin.Summit(Stem.Skin), Tip, Plan.Rosette, Flowering ? &Plan.Stalk : nullptr, Flowering && !Plan.Terminal ? Plan.Stalks : 0u, Settings, Random.Derive(2u));
        Skin.Enclose(Stem.Skin);
        return;
    }
    const uint32_t   Count  = Random.NextChance(Plan.TripleShare) ? 3u : 2u;
    const Rim        Upper  = Skin.Summit(Stem.Skin);
    const float      Girth  = Stem.Radii.back();
    std::vector<Rim> Shares = Skin.Fork(Upper, { Tip.Position + Tip.Heading * (Girth * 0.30f), Axis.TipPigment, Axis.Tissue, {} }, Count);
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(30u + Index);
        const Port   Seat    = Skin.Seat(Shares[Index], Tip.Heading);
        const Axis3D Outward = NormalizeAxis(RejectFrom(Seat.Seat.Position - Tip.Position, Tip.Heading), Tip.Facing);
        LimbShape    Next    = Axis;
        Next.Length *= Plan.ForkRatio * Stream.NextBetween(0.80f, 1.18f); Next.FootRadius = Girth * (Plan.GirthRatio + 0.10f); Next.TipRadius = Next.FootRadius * 0.86f; Next.Flare = 0.0f; Next.ReliefLead = 3.0f * Next.FootRadius; Next.Swelling = 0.0f; Next.Rows = std::max(8u, Axis.Rows * 3u / 4u);
        // 📝 Branches leave along the bearer and turn outward over their first third, so both bark surfaces flow into each other
        const float  Angle   = Plan.ForkAngle * Stream.NextBetween(0.75f, 1.2f);
        const Axis3D Heading = FormulateBranchHeading(Tip, Outward, Angle * 0.45f);
        Next.Pull = NormalizeAxis(FormulateBranchHeading(Tip, Outward, Angle * 1.15f) + SkywardAxis * Plan.ForkLift, Heading);
        Next.Rise = Angle * 1.9f; Next.RiseOnset = 0.0f;
        const Carriage Target { Seat.Seat.Position + Tip.Heading * (Girth * 0.75f) + Heading * (Girth * 0.75f) + Outward * (Girth * 0.10f), Heading, CarryFacing(Tip.Heading, Heading) };
        const Rim      Collar = GrowSaddle(Skin, Seat.Loop, Tip, Outward, Target, Next.FootRadius, Next, Stream.Derive(90u));
        GrowForkedStem(Skin, Collar, Target, Plan, Next, Generation - 1u, Settings, Blooming, Stream);
    }
    Skin.Remark(FeatureCategory::Junction, Tip.Position + Tip.Heading * (Girth * 0.5f), NormalizeAxis(Tip.QuerySide() + SkywardAxis * 0.1f, Tip.QuerySide()), Girth * 5.0f);
    Skin.Enclose(Stem.Skin);
}

} // namespace

void GrowRosettePlant(ContiguousSurface& Skin, const GrowthSettings& Settings, const RosettePlan& Plan, GrowthRandom Random)
{
    const RosetteShape& Shape  = Plan.Rosette;
    const bool          Bloom  = Plan.Stalks > 0u && Settings.Flowering > 0.05f && Settings.Maturity > 0.6f;
    const float         Trunk  = Plan.Trunk.Length * Blend(0.35f, 1.0f, Settings.Maturity);
    const float         Radius = Plan.Trunk.Length > 0.0f ? Plan.Trunk.FootRadius * 1.25f : Shape.CoreRadius * 1.05f;
    const Axis3D        Bark   = Plan.Trunk.Length > 0.0f ? Plan.Trunk.FootPigment : Shape.SkirtPigment;
    const float         Sunk   = Plan.Trunk.Length > 0.0f ? 0.30f * Radius : 0.0f; // 📝 The trunk meets its root crown below the soil
    if (Plan.Offsets == 0u)
    {
        const Carriage Start { { 0.0f, 0.0f, -Sunk }, SkywardAxis, { 0.0f, 1.0f, 0.0f } };
        if (Trunk > 0.0f)
        {
            LimbShape Axis = Plan.Trunk;
            Axis.Length = Trunk;
            float   Footing = Radius;
            Lattice Collar  = GrowTrunkCollar(Skin, Axis, Sunk, Plan.Root, Footing, Random.Derive(9u));
            GrowRoots(Skin, Skin.Footing(Collar), { 0.0f, 0.0f, -Sunk - 0.95f * Axis.FootRadius }, Footing, Plan.Root, Random.Derive(1u));
            const uint32_t Forks = static_cast<uint32_t>(static_cast<float>(Plan.Forks) * Blend(0.3f, 1.0f, Settings.Maturity) + 0.5f);
            uint32_t Blooming = Bloom ? std::max(1u, (1u << Forks) / 2u) : 0u;
            GrowForkedStem(Skin, Skin.Summit(Collar), Start, Plan, Axis, Forks, Settings, Blooming, Random.Derive(2u));
            Skin.Enclose(Collar);
            return;
        }
        Lattice Collar = Skin.Extend({}, 5u, 28u, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float s = static_cast<float>(Row) / 4.0f;
            const float θ = τ * static_cast<float>(Column) / 28.0f;
            return { Axis3D { 0.0f, 0.0f, -0.42f * Radius * (1.0f - s) } + FormulatePlanar(θ) * (Radius * Blend(0.90f, 0.96f, s)), Blend(Plan.Root.Pigment, Bark, s), TissueCategory::Bark, {} };
        });
        GrowRoots(Skin, Skin.Footing(Collar), { 0.0f, 0.0f, -0.43f * Radius }, 0.90f * Radius, Plan.Root, Random.Derive(1u));
        const Rim Upper = Skin.Summit(Collar);
        GrowRosette(Skin, Upper, Start, Shape, Bloom ? &Plan.Stalk : nullptr, Bloom && !Plan.Terminal ? Plan.Stalks : 0u, Settings, Random.Derive(2u));
        Skin.Enclose(Collar);
        return;
    }
    // Clump: runners leave the rootstock and end in young rosettes
    Crown Stock = GrowCrown(Skin, { 0.0f, 0.0f, -0.10f * Shape.CoreHeight }, Shape.CoreRadius * 1.6f, Shape.CoreHeight * 0.18f, 14u, 48u, Bark, TissueCategory::Bark, Random.Derive(1u));
    GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));
    const uint32_t Offsets = static_cast<uint32_t>(static_cast<float>(Plan.Offsets) * Settings.Maturity + 0.5f);
    for (uint32_t Index = 0u; Index < Offsets; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(40u + Index);
        const float  Azimuth = τ * (static_cast<float>(Index) + 0.35f * Stream.NextSigned()) / static_cast<float>(Offsets) + 0.5f;
        const Port   Opening = OpenCrown(Skin, Stock, 0.90f, Azimuth, Shape.CoreRadius * 0.16f);
        if (Opening.Loop.empty()) continue;
        const float  Scale   = Plan.OffsetScale * Stream.NextBetween(0.7f, 1.2f);
        LimbShape    Runner  { .Length = Plan.OffsetReach * Stream.NextBetween(0.8f, 1.15f), .FootRadius = Shape.CoreRadius * 0.26f, .TipRadius = Shape.CoreRadius * 0.24f, .Flare = 0.5f, .Wander = 0.25f, .Rise = 1.9f, .RiseOnset = 0.74f, .Rows = 22u, .Columns = 12u, .Tissue = TissueCategory::Root, .FootPigment = Plan.Root.Pigment, .TipPigment = Shape.SkirtPigment };
        const Axis3D Heading = NormalizeAxis(FormulatePlanar(Azimuth) - SkywardAxis * 0.24f, SkywardAxis);
        Limb Stolon = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(SkywardAxis, Heading) }, Runner, Stream.Derive(1u));
        RosetteShape Young = Shape;
        Young.LeafCount = std::max(8u, Shape.LeafCount * 3u / 5u); Young.CoreRadius *= Scale; Young.CoreHeight *= Scale; Young.Leaf = Resize(Shape.Leaf, Scale); Young.SkirtCount = 0u;
        const Axis3D Upright = NormalizeAxis(SkywardAxis + FormulatePlanar(Azimuth) * 0.25f, SkywardAxis);
        GrowRosette(Skin, Skin.Summit(Stolon.Skin), { Stolon.QueryTip().Position, Upright, CarryFacing(Stolon.QueryTip().Facing, Upright) }, Young, nullptr, 0u, Settings, Stream.Derive(2u));
        Skin.Enclose(Stolon.Skin);
    }
    const Rim Upper = Skin.Summit(Stock.Skin);
    GrowRosette(Skin, Upper, { Stock.Centre + SkywardAxis * (Stock.Height * 1.05f), SkywardAxis, { 0.0f, 1.0f, 0.0f } }, Shape, Bloom ? &Plan.Stalk : nullptr, Bloom && !Plan.Terminal ? Plan.Stalks : 0u, Settings, Random.Derive(3u));
    Skin.Enclose(Stock.Skin);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         SHRUBS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowLeaf(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const LeafSpray& Spray, float Scale, float Drought, GrowthRandom Random)
{
    BladeShape Leaf = Resize(Spray.Leaf, Scale);
    if (Drought > 0.0f) Leaf = Wither(Leaf, Drought * Random.NextUnit());
    if (Spray.Leaflets == 0u) { GrowBlade(Skin, Foot, Seat, Leaf, Random); return; }
    if (Spray.Palmate)
    {
        LimbShape Petiole { .Length = Spray.RachisLength * Scale, .FootRadius = Spray.RachisRadius * Scale, .TipRadius = Spray.RachisRadius * 0.85f * Scale, .Flare = 0.35f, .Wander = 0.15f, .Rise = -0.25f, .Rows = 6u, .Columns = 8u, .Tissue = TissueCategory::Lamina, .FootPigment = Leaf.FootPigment, .TipPigment = Leaf.FootPigment };
        Limb Stalk = GrowLimb(Skin, Foot, Seat, Petiole, Random.Derive(1u));
        const Carriage Tip     = Stalk.QueryTip();
        const uint32_t Columns = std::max(8u, 2u * Spray.Leaflets);
        const float    KnuckleR = Petiole.TipRadius * 1.6f;
        Lattice Knuckle = Skin.Extend(Skin.Summit(Stalk.Skin), 3u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float θ = τ * static_cast<float>(Column) / static_cast<float>(Columns);
            const float Reach = KnuckleR * (Row == 0u ? 0.85f : (Row == 1u ? 1.0f : 0.45f));
            return { Tip.Position + Tip.Heading * (KnuckleR * 0.45f * static_cast<float>(Row + 1u)) + Tip.QuerySide() * (Reach * std::cos(θ)) + Tip.Facing * (Reach * 0.45f * std::sin(θ)), Leaf.FootPigment, TissueCategory::Lamina, {} };
        });
        Skin.Enclose(Stalk.Skin);
        for (uint32_t Finger = 0u; Finger < Spray.Leaflets; ++Finger)
        {
            const Port Site = Skin.Open(Knuckle, 1u, 1u, static_cast<int32_t>(2u * Finger), 1u, Tip.Facing);
            if (Site.Loop.empty()) continue;
            const float  Spread  = Spray.Leaflets > 1u ? Blend(-2.15f, 2.15f, static_cast<float>(Finger) / static_cast<float>(Spray.Leaflets - 1u)) : 0.0f;
            const Axis3D Aim     = NormalizeAxis(RotateAround(Tip.Heading, Tip.Facing, Spread) - Tip.Facing * (0.18f * std::abs(Spread)), Tip.Heading);
            GrowBlade(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Facing, Aim) }, Resize(Leaf, Blend(0.76f, 1.0f, std::cos(Spread * 0.45f))), Random.Derive(20u + Finger));
        }
        Skin.SealFan(Skin.Summit(Knuckle), { Tip.Position + Tip.Heading * (KnuckleR * 1.55f), Leaf.FootPigment, TissueCategory::Lamina, {} });
        Skin.Enclose(Knuckle);
        return;
    }
    LimbShape Rachis { .Length = Spray.RachisLength * Scale, .FootRadius = Spray.RachisRadius * Scale, .TipRadius = Spray.RachisRadius * 0.5f * Scale, .Flare = 0.4f, .Wander = 0.15f, .Rise = -0.5f, .Rows = std::max(6u, 2u * Spray.Leaflets + 3u), .Columns = 6u, .Tissue = TissueCategory::Lamina, .FootPigment = Leaf.FootPigment, .TipPigment = Leaf.Pigment };
    if (Spray.Arch > 0.0f) { Rachis.Rise = Spray.Arch * Random.NextBetween(0.8f, 1.2f); Rachis.Pull = { 0.0f, 0.0f, -1.0f }; Rachis.TipRadius = Rachis.FootRadius * 0.12f; Rachis.Flare = 1.4f; Rachis.Taper = 0.8f; Rachis.Columns = 8u; Rachis.Tissue = TissueCategory::Epidermis; }
    const float Fineness = Skin.Fineness;
    Skin.Fineness = std::max(Fineness, 1.0f); // 📝 Every pair of leaflets needs a ring of its own at any tier
    Limb Axis = GrowLimb(Skin, Foot, Seat, Rachis, Random.Derive(1u));
    Skin.Fineness = Fineness;
    for (uint32_t Pair = 0u; Pair < Spray.Leaflets; ++Pair)
    {
        const uint32_t Row = 1u + static_cast<uint32_t>((static_cast<float>(Pair) + 0.8f) / static_cast<float>(Spray.Leaflets) * static_cast<float>(Axis.Skin.Rows - 3u));
        const float Along = (static_cast<float>(Pair) + 0.5f) / static_cast<float>(Spray.Leaflets);
        if (Spray.Arch > 0.0f && Along < 0.10f) continue; // 📝 Bare stalk
        const BladeShape Leaflet = Spray.Arch > 0.0f ? Resize(Leaf, (Along < 0.24f ? Blend(0.18f, 0.75f, (Along - 0.10f) / 0.14f) : Blend(1.0f, 0.42f, std::pow(Along, 2.5f))) * Random.NextBetween(0.92f, 1.06f)) : Leaf;
        for (const float Sign : { 1.0f, -1.0f })
        {
            const Port Opening = OpenLimb(Skin, Axis, Row, Axis.Path[Row].QuerySide() * Sign, 0.0f);
            if (Opening.Loop.empty()) continue;
            const Axis3D Heading = Spray.Arch > 0.0f
                ? NormalizeAxis(FormulateBranchHeading(Axis.Path[Row], Axis.Path[Row].QuerySide() * Sign, Blend(1.15f, 0.55f, Along) * Random.NextBetween(0.9f, 1.1f)) + Axis.Path[Row].Facing * (0.30f + 0.22f * Random.NextSigned()), Axis.Path[Row].Heading)
                : FormulateBranchHeading(Axis.Path[Row], Axis.Path[Row].QuerySide() * Sign, Random.NextBetween(0.95f, 1.2f));
            GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Axis.Path[Row].Facing, Heading) }, Leaflet, Random.Derive(10u + 2u * Pair + (Sign > 0.0f ? 0u : 1u)));
        }
    }
    const Carriage Tip = Axis.QueryTip();
    if (Spray.Terminal) GrowBlade(Skin, Skin.Summit(Axis.Skin), Tip, Leaf, Random.Derive(9u));
    else Skin.SealFan(Skin.Summit(Axis.Skin), { Tip.Position + Tip.Heading * (Spray.RachisRadius * 2.0f), Leaf.Pigment, TissueCategory::Lamina, {} });
    Skin.Enclose(Axis.Skin);
}

struct ShrubTally
{
    uint32_t FlowerRemarks = 0u;
    uint32_t FruitRemarks  = 0u;
    uint32_t LeafRemarks   = 0u;
    uint32_t ThornRemarks  = 0u;
};

void GrowTwig(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const ShrubPlan& Plan, uint32_t Tier, float Scale, const GrowthSettings& Settings, ShrubTally& Tally, GrowthRandom Random)
{
    const TwigTier& Level = Plan.Tiers[Tier];
    LimbShape       Shape = Level.Axis;
    Shape.Length *= Scale;
    Shape.FootRadius *= Blend(1.0f, Scale, 0.6f);
    Shape.TipRadius  *= Blend(1.0f, Scale, 0.6f);
    const Axis3D Afar = NormalizeAxis(Axis3D { Start.Heading.X, Start.Heading.Y, 0.0f }, Start.Facing);
    if (Plan.Canopy > 0.0f) { Shape.Pull = NormalizeAxis(Afar + SkywardAxis * (Tier == 0u ? 0.22f : 0.10f), Afar); Shape.Rise = (Tier == 0u ? 1.0f : 1.6f) * Plan.Canopy; Shape.RiseOnset = Tier == 0u ? 0.35f : 0.0f; }
    if (Plan.Clench > 0.0f) { Shape.Pull = NormalizeAxis(SkywardAxis * 0.45f - NormalizeAxis(Axis3D { Start.Position.X, Start.Position.Y, 0.0f }, Afar), SkywardAxis); Shape.Rise = Plan.Clench; }
    if (Plan.Ground > 0.0f) { Shape.Pull = NormalizeAxis(Axis3D { Start.Heading.X, Start.Heading.Y, 0.04f }, Start.Heading); Shape.Rise = 1.6f * Plan.Ground; }
    Limb Axis = GrowLimb(Skin, Foot, Start, Shape, Random.Derive(1u));
    const uint32_t Rows = Axis.Skin.Rows;
    const bool     Last = Tier + 1u == Plan.Tiers.size();
    const auto     Radial = [&](uint32_t Row, float Turn) { return Axis.Path[Row].QuerySide() * std::cos(Turn) + Axis.Path[Row].Facing * std::sin(Turn); };
    const float    Phase  = Random.NextUnit() * τ;

    if (!Last)
    {
        const uint32_t Count = std::max(1u, static_cast<uint32_t>(static_cast<float>(Level.Branches) * Random.NextBetween(0.8f, 1.2f) * Blend(0.5f, 1.0f, Settings.Maturity) + 0.5f));
        for (uint32_t Index = 0u; Index < Count; ++Index)
        {
            GrowthRandom   Stream = Random.Derive(100u + Index);
            const float    Rising = (static_cast<float>(Index) + 0.5f * Stream.NextUnit()) / static_cast<float>(Count);
            const uint32_t Row    = std::min(1u + static_cast<uint32_t>(Blend(Level.From, Level.To, Rising) * static_cast<float>(Rows - 2u)), Rows - 2u);
            const TwigTier& Next  = Plan.Tiers[Tier + 1u];
            const float    Girth  = std::min(Next.Axis.FootRadius, Axis.Radii[Row] * 0.85f);
            const Port     Opening = OpenLimb(Skin, Axis, Row, Radial(Row, Phase + static_cast<float>(Index) * GoldenDivergence), Girth);
            if (Opening.Loop.empty()) continue;
            Axis3D Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, Level.Angle * Stream.NextBetween(0.75f, 1.25f));
            if (Plan.Ground > 0.0f) Heading = NormalizeAxis({ Heading.X, Heading.Y, std::abs(Heading.Z) * 0.4f }, Heading);
            if (Plan.Canopy > 0.0f) Heading = NormalizeAxis({ Heading.X, Heading.Y, 0.25f + 0.35f * Heading.Z }, Heading);
            GrowTwig(Skin, Opening.Loop, { Opening.Seat.Position, NormalizeAxis(Heading + Opening.Seat.Heading * 0.25f, Heading), CarryFacing(Axis.Path[Row].Heading, Heading) }, Plan, Tier + 1u, Scale * Blend(1.0f, Level.Falloff, Rising) * Stream.NextBetween(0.82f, 1.12f), Settings, Tally, Stream);
            if (Tier == 0u && Index == Count / 2u) Skin.Remark(FeatureCategory::Junction, Opening.Seat.Position, NormalizeAxis(EvaluateCross(Axis.Path[Row].Heading, Opening.Seat.Heading) + Opening.Seat.Heading * 0.3f, Opening.Seat.Heading), std::max(Axis.Radii[Row] * 7.0f, 0.012f));
        }
    }
    if (Tier >= Plan.ThornFrom && Plan.Thorns > 0u)
    {
        for (uint32_t Index = 0u; Index < Plan.Thorns; ++Index)
        {
            const uint32_t Row = 1u + static_cast<uint32_t>((static_cast<float>(Index) + 0.5f) / static_cast<float>(Plan.Thorns) * static_cast<float>(Rows - 3u));
            for (uint32_t Pair = 0u; Pair < Plan.ThornsPerSite; ++Pair)
            {
                const float Turn    = Phase + 0.8f + static_cast<float>(Index) * GoldenDivergence + static_cast<float>(Pair) * (Plan.ThornsPerSite > 1u ? 0.9f : 0.0f);
                const Port  Opening = OpenLimb(Skin, Axis, Row, Radial(Row, Turn), Plan.Thorn.Radius);
                if (Opening.Loop.empty()) continue;
                const Axis3D Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, 1.35f);
                GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, Heading, Axis.Path[Row].Heading * -1.0f, Plan.Thorn, Random);
                if (Tally.ThornRemarks++ == 6u) Skin.Remark(FeatureCategory::Thorn, Opening.Seat.Position, NormalizeAxis(EvaluateCross(Heading, Axis.Path[Row].Heading), Heading), Plan.Thorn.Length * 2.2f);
            }
        }
    }
    if (Tier >= Plan.FoliageFrom && Tier < Plan.FoliageUntil && Plan.Foliage.Sites > 0u)
    {
        const LeafSpray& Spray = Plan.Foliage;
        for (uint32_t Site = 0u; Site < Spray.Sites; ++Site)
        {
            const float    Rising = Blend(Spray.From, 0.98f, (static_cast<float>(Site) + 0.5f) / static_cast<float>(Spray.Sites));
            const uint32_t Row    = std::min(1u + static_cast<uint32_t>(Rising * static_cast<float>(Rows - 2u)), Rows - 2u);
            for (uint32_t Member = 0u; Member < Spray.PerSite; ++Member)
            {
                if (Random.NextChance(0.65f * Settings.Drought)) continue;
                const float Turn    = Phase + 0.4f + (Spray.PerSite == 2u ? static_cast<float>(Site) * 1.571f + static_cast<float>(Member) * π : static_cast<float>(Site) * GoldenDivergence + static_cast<float>(Member) * τ / static_cast<float>(Spray.PerSite));
                const Port  Opening = OpenLimb(Skin, Axis, Row, Radial(Row, Turn), 0.0f);
                if (Opening.Loop.empty()) continue;
                const Axis3D Heading = FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, Spray.Angle * Random.NextBetween(0.75f, 1.2f));
                const Axis3D Facing  = CarryFacing(Axis.Path[Row].Heading * 0.8f + SkywardAxis * 0.5f - Opening.Seat.Heading * 0.2f, Heading);
                GrowLeaf(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Spray, Random.NextBetween(0.78f, 1.12f) * Blend(1.0f, 0.75f, Rising), Settings.Drought, Random.Derive(500u + Site * 8u + Member));
                if (Last && Tally.LeafRemarks++ == 24u) Skin.Remark(FeatureCategory::Leaf, Opening.Seat.Position + Heading * (0.5f * std::max(Spray.Leaf.Length, Spray.Leaflets > 0u ? Spray.RachisLength : 0.0f)), NormalizeAxis(Facing + Heading * 0.3f, Facing), 1.5f * std::max(Spray.Leaf.Length, Spray.Leaflets > 0u ? Spray.RachisLength : 0.0f));
            }
        }
    }

    const auto Bear = [&](std::span<const uint32_t> Site, const Carriage& Seat, bool Podded, GrowthRandom Stream)
    {
        if (Plan.Pedicel <= 0.0f || Podded)
        {
            if (Podded) GrowFruit(Skin, Site, Seat, Plan.Fruit, Stream);
            else        GrowFlower(Skin, Site, Seat, Plan.Flower, Stream, 1.0f, Stream.NextChance(0.8f) ? 1.0f : 0.1f);
        }
        else
        {
            LimbShape Stalk { .Length = Plan.Pedicel * Stream.NextBetween(0.8f, 1.2f), .FootRadius = Plan.PedicelRadius, .TipRadius = Plan.PedicelRadius * 0.9f, .Flare = 0.3f, .Wander = 0.25f, .Rows = 6u, .Columns = 6u, .Tissue = TissueCategory::Lamina, .FootPigment = Plan.PedicelPigment, .TipPigment = Plan.PedicelPigment };
            Limb Pedicel = GrowLimb(Skin, Site, Seat, Stalk, Stream.Derive(1u));
            GrowFlower(Skin, Skin.Summit(Pedicel.Skin), Pedicel.QueryTip(), Plan.Flower, Stream.Derive(2u), Stream.NextBetween(0.88f, 1.06f), Stream.NextChance(0.82f) ? 1.0f : 0.1f);
            Skin.Enclose(Pedicel.Skin);
        }
        const float Reach = Podded ? Plan.Fruit.Length * 1.4f : std::max(1.8f * Plan.Flower.Petal.Length, Plan.Flower.TubeLength * 1.2f);
        if (Podded ? Tally.FruitRemarks++ == 3u : Tally.FlowerRemarks++ == 3u) Skin.Remark(Podded ? FeatureCategory::Fruit : FeatureCategory::Flower, Seat.Position + Seat.Heading * (Podded ? 0.5f * Plan.Fruit.Length : Plan.Pedicel + Plan.Flower.TubeLength), NormalizeAxis(Seat.Heading + SkywardAxis * 0.2f, Seat.Heading), Reach);
    };

    if (Last)
    {
        const uint32_t Sites = Plan.AxilFlowers + Plan.Fruits;
        for (uint32_t Index = 0u; Index < Sites; ++Index)
        {
            const bool Podded = Index >= Plan.AxilFlowers;
            if (!Random.NextChance((Podded ? Plan.FruitShare : Plan.FlowerShare) * Settings.Flowering)) continue;
            const uint32_t Row     = 1u + static_cast<uint32_t>(Blend(0.30f, 0.97f, (static_cast<float>(Index % std::max(Podded ? Plan.Fruits : Plan.AxilFlowers, 1u)) + 0.6f) / static_cast<float>(std::max(Podded ? Plan.Fruits : Plan.AxilFlowers, 1u) + 1u)) * static_cast<float>(Rows - 3u));
            const Port     Opening = OpenLimb(Skin, Axis, Row, Radial(Row, Phase + 2.2f + static_cast<float>(Index) * GoldenDivergence), 0.0f);
            if (Opening.Loop.empty()) continue;
            const Axis3D   Heading = NormalizeAxis(FormulateBranchHeading(Axis.Path[Row], Opening.Seat.Heading, 0.95f) + SkywardAxis * (Podded ? -0.5f : 0.35f), Opening.Seat.Heading);
            Bear(Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Axis.Path[Row].Heading, Heading) }, Podded, Random.Derive(700u + Index));
        }
    }
    const Carriage Tip   = Axis.QueryTip();
    const Rim      Upper = Skin.Summit(Axis.Skin);
    const bool     Bloom = Last && Plan.AxilFlowers == 0u && Random.NextChance(Plan.FlowerShare * Settings.Flowering);
    if (!Bloom)
    {
        Skin.SealFan(Upper, { Tip.Position + Tip.Heading * (Shape.TipRadius * 1.6f), Shape.TipPigment, Shape.Tissue, {} });
    }
    else if (Plan.Umbel <= 1u)
    {
        Bear(Upper, Tip, false, Random.Derive(800u));
    }
    else
    {
        // Head of stalked flowers on a small dome
        const uint32_t Columns = std::max(10u, Plan.Umbel);
        const float    Reach   = std::max(Shape.TipRadius * 1.5f, Plan.PedicelRadius * 3.0f);
        Lattice Dome = Skin.Extend(Upper, 4u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float Polar = 1.75f - 1.45f * static_cast<float>(Row) / 3.0f;
            const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Columns);
            return { Tip.Position + Tip.Heading * (Reach * (1.0f + std::cos(Polar))) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * (Reach * std::sin(Polar)), Plan.PedicelPigment, TissueCategory::Lamina, {} };
        });
        for (uint32_t Index = 0u; Index < Plan.Umbel; ++Index)
        {
            const Port Opening = Skin.Open(Dome, Index % 3u, 1u, static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(Columns)), 1u, Tip.Heading);
            if (Opening.Loop.empty()) continue;
            const Axis3D Heading = NormalizeAxis(Opening.Seat.Heading + SkywardAxis * 0.35f, Tip.Heading);
            Bear(Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(Tip.Heading, Heading) }, false, Random.Derive(800u + Index));
        }
        if (Tally.FlowerRemarks > 4u && Tally.FlowerRemarks < 40u) Skin.Remark(FeatureCategory::Flower, Tip.Position + Tip.Heading * Plan.Pedicel, NormalizeAxis(Tip.Heading + SkywardAxis, SkywardAxis), Plan.Pedicel + Plan.Flower.TubeLength + Plan.Flower.Petal.Length * 1.6f);
        Skin.SealFan(Skin.Summit(Dome), { Tip.Position + Tip.Heading * (Reach * 2.0f), Plan.PedicelPigment, TissueCategory::Lamina, {} });
        Skin.Enclose(Dome);
    }
    Skin.Enclose(Axis.Skin);
}

} // namespace

void GrowShrub(ContiguousSurface& Skin, const GrowthSettings& Settings, const ShrubPlan& Plan, GrowthRandom Random)
{
    const float Size = Blend(0.45f, 1.0f, Settings.Maturity);
    ShrubTally  Tally {};
    if (Plan.Forked)
    {
        LimbShape Axis = Plan.Trunk;
        Axis.Length *= Size;
        const float Sunk    = 0.35f * Axis.FootRadius;
        float       Footing = Axis.FootRadius;
        Lattice     Collar  = GrowTrunkCollar(Skin, Axis, Sunk, Plan.Root, Footing, Random.Derive(9u));
        GrowRoots(Skin, Skin.Footing(Collar), { 0.0f, 0.0f, -Sunk - 0.95f * Axis.FootRadius }, Footing, Plan.Root, Random.Derive(2u));
        Limb Trunk = GrowLimb(Skin, Skin.Summit(Collar), { { 0.0f, 0.0f, -Sunk }, SkywardAxis, { 0.0f, 1.0f, 0.0f } }, Axis, Random.Derive(3u));
        const Carriage   Tip    = Trunk.QueryTip();
        ShrubPlan        Branched = Plan;
        Branched.Tiers[0].Axis.Flare      = 0.0f; // 📝 The saddle already widens toward the trunk
        Branched.Tiers[0].Axis.ReliefLead = 3.0f * Plan.Tiers[0].Axis.FootRadius;
        std::vector<Rim> Shares = Skin.Fork(Skin.Summit(Trunk.Skin), { Tip.Position + Tip.Heading * (Axis.TipRadius * 0.28f), Axis.TipPigment, Axis.Tissue, {} }, std::max(Plan.Stems, 2u));
        for (uint32_t Index = 0u; Index < Shares.size(); ++Index)
        {
            GrowthRandom Stream  = Random.Derive(10u + Index);
            const Port   Seat    = Skin.Seat(Shares[Index], Tip.Heading);
            const Axis3D Outward = NormalizeAxis(RejectFrom(Seat.Seat.Position - Tip.Position, Tip.Heading), Tip.Facing);
            const Axis3D Heading = FormulateBranchHeading(Tip, Outward, Plan.Splay * Stream.NextBetween(0.55f, 0.85f));
            const float     Scale  = Size * Stream.NextBetween(0.88f, 1.1f);
            const LimbShape& Bark  = Branched.Tiers[0].Axis;
            const Carriage  Target { Seat.Seat.Position + Tip.Heading * (Axis.TipRadius * 0.75f) + Heading * (Axis.TipRadius * 0.75f) + Outward * (Axis.TipRadius * 0.10f), Heading, CarryFacing(Tip.Heading, Heading) };
            const Rim       Saddle = GrowSaddle(Skin, Seat.Loop, Tip, Outward, Target, Bark.FootRadius * Blend(1.0f, Scale, 0.6f), Bark, Stream.Derive(90u));
            GrowTwig(Skin, Saddle, Target, Branched, 0u, Scale, Settings, Tally, Stream);
        }
        Skin.Remark(FeatureCategory::Junction, Tip.Position, { 0.75f, -0.65f, 0.1f }, Axis.TipRadius * 5.0f);
        Skin.Enclose(Trunk.Skin);
        Skin.Enclose(Collar);
        return;
    }
    Crown Stock = GrowCrown(Skin, { 0.0f, 0.0f, -0.25f * Plan.StandRadius }, Plan.StandRadius, Plan.StandRadius * 0.35f, 10u, std::max(28u, Plan.Stems * 5u), Plan.Tiers[0].Axis.FootPigment, TissueCategory::Bark, Random.Derive(1u));
    GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));
    const uint32_t Stems = std::max(1u, static_cast<uint32_t>(static_cast<float>(Plan.Stems) * Blend(0.5f, 1.0f, Settings.Maturity) + 0.5f));
    for (uint32_t Index = 0u; Index < Stems; ++Index)
    {
        GrowthRandom Stream     = Random.Derive(10u + Index);
        const float  Remoteness = std::sqrt((static_cast<float>(Index) + 0.45f) / static_cast<float>(Stems));
        const float  Azimuth    = static_cast<float>(Index) * GoldenDivergence;
        const Port   Opening    = OpenCrown(Skin, Stock, Remoteness * 0.9f, Azimuth, Plan.Tiers[0].Axis.FootRadius * 0.9f);
        if (Opening.Loop.empty()) continue;
        const float  Lean       = Plan.Splay * Blend(Plan.Ground > 0.0f || Plan.Clench > 0.0f ? 0.86f : 0.25f, 1.0f, Remoteness) * Stream.NextBetween(0.85f, 1.15f);
        const Axis3D Heading    = NormalizeAxis(SkywardAxis * std::cos(Lean) + FormulatePlanar(Azimuth) * std::sin(Lean), SkywardAxis);
        GrowTwig(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(FormulatePlanar(Azimuth + 1.0f), Heading) }, Plan, 0u, Size * Stream.NextBetween(0.8f, 1.1f), Settings, Tally, Stream);
    }
    FinishCrown(Skin, Stock);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    TUSSOCKS AND HERBS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowSpikelet(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const SpikeletShape& Shape, GrowthRandom Random)
{
    const float    Size    = Random.NextBetween(0.85f, 1.15f);
    const uint32_t Columns = std::max(4u, 2u * Shape.Awns);
    constexpr uint32_t Rows = 4u;
    Lattice Husk = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        constexpr float Girth[Rows] = { 0.35f, 1.0f, 0.85f, 0.30f };
        const float θ = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        return { Seat.Position + Seat.Heading * (Shape.Length * Size * (0.04f + 0.96f * static_cast<float>(Row) / static_cast<float>(Rows - 1u))) + (Seat.QuerySide() * std::cos(θ) + Seat.Facing * std::sin(θ)) * (Shape.Radius * Girth[Row]), Shape.Pigment, TissueCategory::Papery, {} };
    });
    const Axis3D Tip = Seat.Position + Seat.Heading * (Shape.Length * Size);
    const Rim    Upper = Skin.Summit(Husk);
    if (Shape.Awns == 0u)
    {
        Skin.SealFan(Upper, { Tip + Seat.Heading * (Shape.Radius * 0.8f), Shape.Pigment, TissueCategory::Papery, {} });
    }
    else
    {
        std::vector<Rim> Shares {};
        if (Shape.Awns == 1u) Shares.push_back(Upper);
        else Shares = Skin.Fork(Upper, { Tip + Seat.Heading * (Shape.Radius * 0.3f), Shape.AwnPigment, TissueCategory::Papery, {} }, Shape.Awns);
        for (uint32_t Index = 0u; Index < Shares.size(); ++Index)
        {
            const Port   Site    = Skin.Seat(Shares[Index], Seat.Facing);
            const Axis3D Aside   = NormalizeAxis(RejectFrom(Site.Seat.Position - Tip, Seat.Heading), Seat.Facing);
            const Axis3D Heading = Shape.Awns == 1u ? Seat.Heading : NormalizeAxis(Seat.Heading * std::cos(Shape.AwnSpread) + Aside * std::sin(Shape.AwnSpread), Seat.Heading);
            if (Shape.Plumes == 0u)
            {
                ThornShape Awn { .Length = Shape.AwnLength, .LengthSpread = 0.15f, .Radius = std::max(Shape.Radius * 0.16f, 0.00010f), .Sway = 0.05f, .Droop = 0.15f, .Sides = 3u, .Segments = 4u, .FootPigment = Shape.AwnPigment, .TipPigment = Shape.AwnPigment };
                GrowThorn(Skin, Shares[Index], Site.Seat.Position, Heading, Seat.Facing, Awn, Random);
                continue;
            }
            // Feathered awn: a thread whose rings each open into hairs
            const uint32_t Rings = Shape.Plumes / 3u + 2u;
            Carriage Cursor { Site.Seat.Position, Heading, CarryFacing(Seat.Facing, Heading) };
            std::vector<Carriage> Path(Rings);
            for (Carriage& Entry : Path)
            {
                Cursor.Position = Cursor.Position + Cursor.Heading * (Shape.AwnLength / static_cast<float>(Rings));
                Cursor.Heading  = NormalizeAxis(Cursor.Heading + Cursor.Facing * (0.05f * Random.NextSigned()) + Axis3D { 0.0f, 0.0f, -0.05f }, Cursor.Heading);
                Cursor.Facing   = CarryFacing(Cursor.Facing, Cursor.Heading);
                Entry = Cursor;
            }
            const float Thread = std::max(Shape.Radius * 0.13f, 0.00008f);
            Lattice Awn = Skin.Extend(Shares[Index], Rings, 3u, [&](uint32_t Row, uint32_t Column) -> SkinVertex
            {
                const float θ = τ * static_cast<float>(Column) / 3.0f + 0.9f * static_cast<float>(Row);
                return { Path[Row].Position + (Path[Row].QuerySide() * std::cos(θ) + Path[Row].Facing * std::sin(θ)) * (Thread * Blend(1.0f, 0.4f, static_cast<float>(Row) / static_cast<float>(Rings))), Shape.AwnPigment, TissueCategory::Wool, {} };
            });
            ThornShape Hair { .Length = Shape.PlumeLength, .LengthSpread = 0.2f, .Radius = Thread * 0.45f, .Sway = 0.10f, .Droop = 0.1f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Wool, .FootPigment = Shape.AwnPigment, .TipPigment = { 0.85f, 0.80f, 0.70f } };
            for (uint32_t Row = 0u; Row + 1u < Rings; ++Row)
            {
                for (int32_t Column = 0; Column < 3; ++Column)
                {
                    const Port Site2 = Skin.Open(Awn, Row, 1u, Column, 1u, Path[Row].Heading);
                    if (Site2.Loop.empty()) continue;
                    ThornShape Local = Hair;
                    Local.Length *= std::sin(π * Blend(0.25f, 0.95f, static_cast<float>(Row) / static_cast<float>(Rings)));
                    GrowThorn(Skin, Site2.Loop, Site2.Seat.Position, NormalizeAxis(Site2.Seat.Heading + Path[Row].Heading * 0.8f, Site2.Seat.Heading), Path[Row].Heading, Local, Random);
                }
            }
            Skin.SealFan(Skin.Summit(Awn), { Path.back().Position + Path.back().Heading * (Thread * 4.0f), Shape.AwnPigment, TissueCategory::Wool, {} });
            Skin.Enclose(Awn);
        }
    }
    Skin.Enclose(Husk);
}

} // namespace

void GrowTussock(ContiguousSurface& Skin, const GrowthSettings& Settings, const TussockPlan& Plan, GrowthRandom Random)
{
    const float    Size    = Blend(0.5f, 1.0f, Settings.Maturity);
    const bool     Divided = Plan.Feathered.Sites > 0u;
    const uint32_t Blades  = std::max(3u, static_cast<uint32_t>(static_cast<float>(Plan.Blades) * Blend(0.35f, 1.0f, Settings.Maturity) * std::min(1.0f, 0.55f + 0.45f * Skin.Fineness)));
    const uint32_t Culms   = static_cast<uint32_t>(static_cast<float>(Plan.Culms) * Blend(0.4f, 1.0f, Settings.Maturity) * Settings.Flowering + 0.5f);
    const uint32_t Shoots  = Blades + Culms;
    // 📝 Every shoot owns one cell of the crown: rows × columns must exceed the number of shoots
    const uint32_t Rows    = std::max(5u, static_cast<uint32_t>(std::sqrt(static_cast<float>(Shoots) * 1.7f / 3.0f)) + 2u);
    const uint32_t Columns = std::max(16u, static_cast<uint32_t>(static_cast<float>(Shoots) * 1.7f / static_cast<float>(Rows)) + 2u);
    Crown Stock = GrowCrown(Skin, { 0.0f, 0.0f, -0.10f * Plan.CrownRadius }, Plan.CrownRadius * Size, Plan.CrownHeight, Rows, Columns, Blend(Plan.DeadPigment, Plan.Root.Pigment, 0.5f), TissueCategory::Bark, Random.Derive(1u));
    GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));

    uint32_t Heads = 0u;
    for (uint32_t Index = 0u; Index < Shoots; ++Index)
    {
        GrowthRandom Stream     = Random.Derive(100u + Index);
        const bool   Fertile    = Culms > 0u && (Index * Culms) / Shoots != ((Index + 1u) * Culms) / Shoots;
        const float  Remoteness = std::sqrt((static_cast<float>(Index) + 0.5f) / static_cast<float>(Shoots));
        const float  Azimuth    = static_cast<float>(Index) * GoldenDivergence;
        const Port   Opening    = OpenCrown(Skin, Stock, Fertile ? Remoteness * 0.8f : Remoteness, Azimuth, 0.0f);
        if (Opening.Loop.empty()) continue;
        const Axis3D Outward    = FormulatePlanar(Azimuth);
        const float  Lean       = Blend(Plan.InnerAngle, Plan.OuterAngle, std::pow(Remoteness, 1.5f)) * Stream.NextBetween(0.75f, 1.2f) * (Fertile ? (Culms == 1u ? 0.1f : 0.7f) : 1.0f);
        const Axis3D Turned     = FormulatePlanar(Azimuth + 0.5f * Stream.NextSigned());
        const Axis3D Heading    = NormalizeAxis(SkywardAxis * std::cos(Lean) + Turned * std::sin(Lean), SkywardAxis);
        const Axis3D Facing     = NormalizeAxis(SkywardAxis * std::sin(Lean) - Turned * std::cos(Lean), SkywardAxis);
        const Carriage Seat     { Opening.Seat.Position, Heading, CarryFacing(Facing, Heading) };
        if (!Fertile)
        {
            const float Growth = Size * Stream.NextBetween(0.62f, 1.08f);
            if (Divided) { GrowLeaf(Skin, Opening.Loop, Seat, Plan.Feathered, Growth, Settings.Drought, Stream); continue; }
            BladeShape Blade = Resize(Plan.Blade, Growth);
            if (Stream.NextChance(Plan.DeadShare + 0.5f * Settings.Drought)) { Blade.Pigment = Blade.TipPigment = Plan.DeadPigment; Blade.FootPigment = Plan.DeadPigment; Blade.RibShare = 0.0f; }
            Blade.Bend *= Stream.NextBetween(0.6f, 1.4f);
            GrowBlade(Skin, Opening.Loop, Seat, Blade, Stream);
            if (Index == Shoots / 2u) Skin.Remark(FeatureCategory::Leaf, Seat.Position + Heading * (Blade.Length * 0.5f), NormalizeAxis(Facing + Outward, Outward), Blade.Length * 0.4f);
            continue;
        }
        LimbShape Culm = Plan.Culm;
        Culm.Length *= Size * Stream.NextBetween(0.78f, 1.12f);
        Limb Stalk = GrowLimb(Skin, Opening.Loop, Seat, Culm, Stream.Derive(1u));
        const uint32_t StalkRows = Stalk.Skin.Rows;
        for (uint32_t LeafIndex = 0u; LeafIndex < Plan.CulmLeaves; ++LeafIndex)
        {
            const uint32_t Row     = 1u + static_cast<uint32_t>(Blend(0.12f, 0.60f, (static_cast<float>(LeafIndex) + 0.5f) / static_cast<float>(Plan.CulmLeaves)) * static_cast<float>(StalkRows - 3u));
            const Port     Site    = OpenLimb(Skin, Stalk, Row, Stalk.Path[Row].QuerySide() * ((LeafIndex & 1u) != 0u ? -1.0f : 1.0f), 0.0f);
            if (Site.Loop.empty()) continue;
            const Axis3D   Aim     = FormulateBranchHeading(Stalk.Path[Row], Site.Seat.Heading, 0.40f);
            if (Divided) GrowLeaf(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Stalk.Path[Row].Heading, Aim) }, Plan.Feathered, 0.55f, Settings.Drought, Stream.Derive(20u + LeafIndex));
            else         GrowBlade(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Stalk.Path[Row].Heading, Aim) }, Resize(Plan.Blade, 0.55f), Stream.Derive(20u + LeafIndex));
        }
        const Carriage Tip = Stalk.QueryTip();
        ++Heads;
        const bool Remarked = Heads == std::max(1u, Culms / 2u) || Heads == std::max(1u, Culms / 3u);
        if (Plan.Head == HeadCategory::Flower)
        {
            const bool Podded = Stream.NextChance(Plan.FruitShare);
            const bool Budding = Stream.NextChance(Plan.BudShare);
            if (Podded) GrowFruit(Skin, Skin.Summit(Stalk.Skin), Tip, Plan.Fruit, Stream.Derive(3u));
            else
            {
                GrowFlower(Skin, Skin.Summit(Stalk.Skin), { Tip.Position, NormalizeAxis(Tip.Heading + SkywardAxis * 0.3f + Axis3D { 0.25f, -0.18f, 0.0f }, Tip.Heading), CarryFacing(Tip.Facing, NormalizeAxis(Tip.Heading + SkywardAxis * 0.3f + Axis3D { 0.25f, -0.18f, 0.0f }, Tip.Heading)) }, Plan.Flower, Stream.Derive(3u), Stream.NextBetween(0.85f, 1.08f), Budding ? 0.10f : Stream.NextBetween(0.82f, 1.05f));
                if (!Budding) Skin.Remark(FeatureCategory::Flower, Tip.Position + Tip.Heading * Plan.Flower.TubeLength, NormalizeAxis(Tip.Heading + Axis3D { 0.45f, -0.35f, 0.3f }, Tip.Heading), Plan.Flower.Petal.Length * 1.7f + Plan.Flower.ThroatRadius);
            }
            if (Podded) Skin.Remark(FeatureCategory::Fruit, Tip.Position + Tip.Heading * (0.5f * Plan.Fruit.Length), { 0.75f, -0.62f, 0.15f }, Plan.Fruit.Length);
            Skin.Enclose(Stalk.Skin);
            continue;
        }
        if (Plan.Head == HeadCategory::Umbel)
        {
            const uint32_t Count   = std::max(2u, Plan.HeadFlowers);
            const uint32_t Around  = std::max(8u, Count / 3u + 2u);
            const float    Reach   = std::max(Culm.TipRadius * 1.5f, 0.00045f * static_cast<float>(Around));
            const float    Thread  = std::min(Plan.Flower.TubeRadius * 0.8f, Reach * 0.35f);
            constexpr uint32_t Tiers = 6u;
            Lattice Dome = Skin.Extend(Skin.Summit(Stalk.Skin), Tiers, Around, [&](uint32_t RingRow, uint32_t Column) -> SkinVertex
            {
                const float Polar = 2.0f - 1.75f * static_cast<float>(RingRow) / static_cast<float>(Tiers - 1u);
                const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Around);
                return { Tip.Position + Tip.Heading * (Reach * (0.9f + std::cos(Polar))) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * (Reach * std::sin(Polar)), Culm.TipPigment, TissueCategory::Lamina, {} };
            });
            for (uint32_t Bud = 0u; Bud < Count; ++Bud)
            {
                const uint32_t Ring = Count <= 6u ? 2u + Bud % 2u : Bud % (Tiers - 1u);
                const Port     Site = Skin.Open(Dome, Ring, 1u, static_cast<int32_t>(static_cast<float>(Bud) * 0.381966f * static_cast<float>(Around)), 1u, Tip.Heading);
                if (Site.Loop.empty()) continue;
                const Axis3D Aim = NormalizeAxis(Site.Seat.Heading * std::sin(Plan.HeadAngle) + Tip.Heading * std::cos(Plan.HeadAngle), Tip.Heading);
                LimbShape Pedicel { .Length = Plan.HeadBranchLength * Size * (1.0f + Plan.PedicelSpread * Stream.NextSigned()), .FootRadius = Thread, .TipRadius = Thread * 0.8f, .Flare = 0.4f, .Wander = 0.12f, .Rows = 10u, .Columns = 6u, .Tissue = TissueCategory::Lamina, .FootPigment = Culm.TipPigment, .TipPigment = Plan.Flower.TubePigment };
                Limb Spoke = GrowLimb(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Heading, Aim) }, Pedicel, Stream.Derive(600u + Bud));
                const Carriage End = Spoke.QueryTip();
                GrowFlower(Skin, Skin.Summit(Spoke.Skin), End, Plan.Flower, Stream.Derive(900u + Bud), Stream.NextBetween(0.9f, 1.08f), Stream.NextChance(Plan.BudShare) ? 0.1f : 1.0f);
                Skin.Enclose(Spoke.Skin);
                if (Bud == 1u) Skin.Remark(FeatureCategory::Flower, End.Position + End.Heading * Plan.Flower.TubeLength, NormalizeAxis(End.Heading + Axis3D { 0.2f, -0.2f, 0.15f }, End.Heading), Plan.Flower.TubeLength + Plan.Flower.Petal.Length * 1.8f);
            }
            Skin.Remark(FeatureCategory::Flower, Tip.Position + Tip.Heading * (Plan.HeadBranchLength * 0.4f), { 0.7f, -0.6f, 0.35f }, Plan.HeadBranchLength * 1.15f + Plan.Flower.TubeLength + Plan.Flower.Petal.Length);
            Skin.SealFan(Skin.Summit(Dome), { Tip.Position + Tip.Heading * (Reach * 1.92f), Culm.TipPigment, TissueCategory::Lamina, {} });
            Skin.Enclose(Dome);
            Skin.Enclose(Stalk.Skin);
            continue;
        }
        if (Plan.Head == HeadCategory::Raceme)
        {
            const uint32_t Count = Plan.HeadFlowers;
            const float    From  = std::max(0.12f, 1.0f - Plan.HeadLength * Size / Culm.Length); // 📝 Young stalks can be shorter than an adult head
            for (uint32_t Bud = 0u; Bud < Count; ++Bud)
            {
                const float    Rising = (static_cast<float>(Bud) + 0.5f) / static_cast<float>(Count);
                const uint32_t Row    = static_cast<uint32_t>(Blend(From, 0.98f, Rising) * static_cast<float>(StalkRows - 2u));
                const float    Turn   = static_cast<float>(Bud) * GoldenDivergence;
                const Port     Site   = OpenLimb(Skin, Stalk, Row, Stalk.Path[Row].QuerySide() * std::cos(Turn) + Stalk.Path[Row].Facing * std::sin(Turn), Plan.Flower.TubeRadius);
                if (Site.Loop.empty()) continue;
                const bool   Budding = Rising > 1.0f - Plan.BudShare;
                const Axis3D Aim     = FormulateBranchHeading(Stalk.Path[Row], Site.Seat.Heading, Plan.HeadAngle * (Budding ? 0.6f : 1.0f));
                GrowFlower(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Stalk.Path[Row].Heading, Aim) }, Plan.Flower, Stream.Derive(60u + Bud), Budding ? 0.75f : 1.0f, Budding ? 0.08f : 1.0f);
                if (Bud == Count / 2u) Skin.Remark(FeatureCategory::Flower, Site.Seat.Position + Aim * Plan.Flower.TubeLength, NormalizeAxis(Aim, Aim), Plan.Flower.TubeLength + Plan.Flower.Petal.Length * 1.6f);
            }
            FinishLimb(Skin, Stalk, Culm.TipRadius);
            continue;
        }
        // Grass heads: threads leave the stalk, spikelets leave the threads
        LimbShape Rachis { .Length = Plan.HeadLength * Stream.NextBetween(0.85f, 1.12f), .FootRadius = Culm.TipRadius, .TipRadius = Culm.TipRadius * 0.35f, .Flare = 0.0f, .Wander = 0.25f, .Rise = -0.25f, .Rows = std::max(10u, Plan.HeadBranches * 2u + 3u), .Columns = 6u, .Tissue = Culm.Tissue, .FootPigment = Culm.TipPigment, .TipPigment = Plan.Spikelet.Pigment };
        const float Fineness = Skin.Fineness;
        Skin.Fineness = std::max(1.0f, Fineness);
        Limb Head = GrowLimb(Skin, Skin.Summit(Stalk.Skin), Tip, Rachis, Stream.Derive(4u));
        Skin.Fineness = Fineness;
        Skin.Enclose(Stalk.Skin);
        for (uint32_t Branch = 0u; Branch < Plan.HeadBranches; ++Branch)
        {
            const float    Rising = (static_cast<float>(Branch) + 0.4f) / static_cast<float>(Plan.HeadBranches);
            const uint32_t Row    = 1u + static_cast<uint32_t>(Rising * static_cast<float>(Head.Skin.Rows - 3u));
            const float    Turn   = static_cast<float>(Branch) * GoldenDivergence;
            const Axis3D   Aside  = Plan.Head == HeadCategory::Comb ? Head.Path[Row].QuerySide() * ((Branch & 1u) != 0u ? -1.0f : 1.0f) : Head.Path[Row].QuerySide() * std::cos(Turn) + Head.Path[Row].Facing * std::sin(Turn);
            const Port     Site   = OpenLimb(Skin, Head, Row, Aside, 0.0f);
            if (Site.Loop.empty()) continue;
            const Axis3D   Aim    = FormulateBranchHeading(Head.Path[Row], Site.Seat.Heading, Plan.HeadAngle * Stream.NextBetween(0.8f, 1.15f));
            const Carriage Start  { Site.Seat.Position, Aim, CarryFacing(Head.Path[Row].Heading, Aim) };
            if (Plan.HeadBranchLength <= 0.0f) { GrowSpikelet(Skin, Site.Loop, Start, Plan.Spikelet, Stream.Derive(300u + Branch)); continue; }
            LimbShape Thread { .Length = Plan.HeadBranchLength * Blend(1.0f, 0.45f, Rising) * Stream.NextBetween(0.8f, 1.15f), .FootRadius = Culm.TipRadius * 0.45f, .TipRadius = Culm.TipRadius * 0.22f, .Flare = 0.2f, .Wander = 0.45f, .Rise = Plan.Head == HeadCategory::Comb ? 0.5f : 0.15f, .Rows = std::max(5u, Plan.Spikelets * 2u + 2u), .Columns = Plan.Head == HeadCategory::Comb ? 6u : 4u, .Tissue = Culm.Tissue, .FootPigment = Culm.TipPigment, .TipPigment = Plan.Spikelet.Pigment };
            Skin.Fineness = std::max(1.0f, Fineness);
            Limb Spray = GrowLimb(Skin, Site.Loop, Start, Thread, Stream.Derive(400u + Branch));
            Skin.Fineness = Fineness;
            for (uint32_t Grain = 0u; Grain < Plan.Spikelets; ++Grain)
            {
                const uint32_t Place = 1u + static_cast<uint32_t>((static_cast<float>(Grain) + (Plan.Head == HeadCategory::Comb ? 0.2f : 0.8f)) / static_cast<float>(Plan.Spikelets) * static_cast<float>(Spray.Skin.Rows - 3u));
                const Axis3D   Droop = Plan.Head == HeadCategory::Comb ? Axis3D { 0.0f, 0.0f, -1.0f } + Spray.Path[Place].QuerySide() * ((Grain & 1u) != 0u ? 0.35f : -0.35f) : Spray.Path[Place].QuerySide() * std::cos(static_cast<float>(Grain) * 2.4f) + Spray.Path[Place].Facing * std::sin(static_cast<float>(Grain) * 2.4f);
                const Port     Husk  = OpenLimb(Skin, Spray, Place, Droop, 0.0f);
                if (Husk.Loop.empty()) continue;
                const Axis3D   Point = FormulateBranchHeading(Spray.Path[Place], Husk.Seat.Heading, Plan.Head == HeadCategory::Comb ? 0.95f : 0.5f);
                GrowSpikelet(Skin, Husk.Loop, { Husk.Seat.Position, Point, CarryFacing(Spray.Path[Place].Heading, Point) }, Plan.Spikelet, Stream.Derive(5000u + Branch * 64u + Grain));
            }
            FinishLimb(Skin, Spray, Thread.TipRadius);
        }
        FinishLimb(Skin, Head, Rachis.TipRadius);
        if (Remarked) Skin.Remark(FeatureCategory::Flower, Head.Path[Head.Skin.Rows / 2u].Position, { 0.72f, -0.68f, 0.12f }, Plan.HeadLength * 0.55f + Plan.HeadBranchLength * 0.4f);
        if (Remarked) Skin.Remark(FeatureCategory::Thorn, Head.Path[Head.Skin.Rows / 2u].Position, { -0.72f, -0.68f, 0.12f }, Plan.Spikelet.Length * 2.5f + Plan.Spikelet.AwnLength * 0.6f);
    }
    Skin.Remark(FeatureCategory::Junction, Stock.Centre + Axis3D { 0.0f, 0.0f, Plan.CrownHeight }, { 0.6f, -0.6f, 0.45f }, Plan.CrownRadius * 1.1f);
    FinishCrown(Skin, Stock);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    DESERT FAN PALMS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowFanFrond(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const FanPalmPlan& Plan, float Scale, bool Dead, float Drought, GrowthRandom Random)
{
    const uint32_t PetioleRows = std::max(8u, 2u * Plan.PetioleThorns + 2u);
    LimbShape Stalk
    {
        .Length = Plan.PetioleLength * Scale * (Dead ? 0.78f : 1.0f),
        .FootRadius = Plan.PetioleRadius * Scale,
        .TipRadius = Plan.PetioleRadius * 0.58f * Scale,
        .Flare = 0.55f,
        .Wander = 0.08f,
        .Rise = Dead ? 0.9f : 0.32f,
        .Pull = { 0.0f, 0.0f, -1.0f },
        .Rows = PetioleRows,
        .Columns = 10u,
        .Tissue = Dead ? TissueCategory::Papery : TissueCategory::Epidermis,
        .FootPigment = Dead ? Plan.SkirtPigment * 0.85f : Plan.Segment.FootPigment,
        .TipPigment = Dead ? Plan.SkirtPigment : Blend(Plan.Segment.FootPigment, Plan.Segment.Pigment, 0.5f),
    };
    const float SavedFineness = Skin.Fineness;
    if (Plan.PetioleThorns > 0u) Skin.Fineness = std::max(1.0f, SavedFineness);
    Limb Petiole = GrowLimb(Skin, Foot, Start, Stalk, Random.Derive(1u));
    Skin.Fineness = SavedFineness;

    if (!Dead && Plan.PetioleThorns > 0u)
    {
        for (uint32_t Index = 0u; Index < Plan.PetioleThorns; ++Index)
        {
            const uint32_t Row = 1u + Index * (Petiole.Skin.Rows - 3u) / Plan.PetioleThorns;
            for (const float Sign : { 1.0f, -1.0f })
            {
                const Port Site = OpenLimb(Skin, Petiole, Row, Petiole.Path[Row].QuerySide() * Sign, Plan.PetioleThorn.Radius);
                if (Site.Loop.empty()) continue;
                ThornShape Tooth = Plan.PetioleThorn;
                Tooth.Length *= Scale;
                GrowThorn(Skin, Site.Loop, Site.Seat.Position, FormulateBranchHeading(Petiole.Path[Row], Petiole.Path[Row].QuerySide() * Sign, 1.05f), Petiole.Path[Row].Heading, Tooth, Random);
            }
        }
    }

    const Carriage Tip      = Petiole.QueryTip();
    const uint32_t Segments = std::max(7u, static_cast<uint32_t>(static_cast<float>(Plan.Segments) * std::min(1.0f, 0.65f + 0.35f * Skin.Fineness)));
    const uint32_t Columns  = 2u * Segments;
    const float    CostaR   = Stalk.TipRadius * 2.2f;
    Lattice Costa = Skin.Extend(Skin.Summit(Petiole.Skin), 4u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Reach = CostaR * (Row == 0u ? 0.72f : (Row == 1u ? 1.15f : (Row == 2u ? 1.05f : 0.42f)));
        return { Tip.Position + Tip.Heading * (CostaR * 0.55f * static_cast<float>(Row + 1u)) + Tip.QuerySide() * (Reach * std::cos(θ)) + Tip.Facing * (Reach * 0.42f * std::sin(θ)), Stalk.TipPigment, Stalk.Tissue, {} };
    });
    Skin.Enclose(Petiole.Skin);

    for (uint32_t Ray = 0u; Ray < Segments; ++Ray)
    {
        const Port Site = Skin.Open(Costa, 1u, 1u, static_cast<int32_t>(2u * Ray), 1u, Tip.Facing);
        if (Site.Loop.empty()) continue;
        const float      Fraction = Segments > 1u ? static_cast<float>(Ray) / static_cast<float>(Segments - 1u) : 0.5f;
        const float      Spread   = Blend(-Plan.FanArc, Plan.FanArc, Fraction);
        const float      RayScale = Scale * Blend(0.56f, 1.0f, std::pow(std::cos(Spread / std::max(Plan.FanArc, 0.1f) * 1.25f), 0.55f));
        BladeShape       Leaflet  = Resize(Plan.Segment, RayScale);
        if (Dead)
        {
            Leaflet.Pigment = Leaflet.TipPigment = Leaflet.FootPigment = Leaflet.MarginPigment = Plan.SkirtPigment * Random.NextBetween(0.84f, 1.12f);
            Leaflet.Tissue = TissueCategory::Papery;
            Leaflet.Droop  = 1.15f;
            Leaflet.ThreadCount = 0u;
        }
        else if (Drought > 0.0f)
        {
            Leaflet = Wither(Leaflet, Drought * 0.7f);
        }
        const Axis3D Aim = NormalizeAxis(RotateAround(Tip.Heading, Tip.Facing, Spread) - Tip.Facing * (0.14f * std::abs(Spread) + (Dead ? 0.55f : 0.0f)), Tip.Heading);
        GrowBlade(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Facing, Aim) }, Leaflet, Random.Derive(40u + Ray));
    }
    Skin.SealFan(Skin.Summit(Costa), { Tip.Position + Tip.Heading * (CostaR * 2.3f), Stalk.TipPigment, Stalk.Tissue, {} });
    Skin.Enclose(Costa);
}

void GrowPalmCrown(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const FanPalmPlan& Plan, float Scale, const GrowthSettings& Settings, GrowthRandom Random)
{
    const uint32_t Living   = std::max(8u, static_cast<uint32_t>(static_cast<float>(Plan.FrondCount) * Blend(0.55f, 1.0f, Settings.Maturity)));
    const uint32_t Skirt    = static_cast<uint32_t>(static_cast<float>(Plan.SkirtCount) * Blend(0.35f, 1.0f, Settings.Maturity));
    const uint32_t Total    = Skirt + Living;
    const uint32_t Rows     = Total + 4u;
    const uint32_t Columns  = 28u;
    const float    CoreR    = Plan.Trunk.TipRadius * Scale * 0.92f;
    const float    CoreH    = (0.35f + 0.018f * static_cast<float>(Total)) * Scale;
    Lattice Core = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float θ = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Girth = CoreR * Blend(1.0f, 0.30f, std::pow(s, 1.4f));
        return { Start.Position + Start.Heading * (CoreH * (0.02f + 0.98f * s)) + (Start.QuerySide() * std::cos(θ) + Start.Facing * std::sin(θ)) * Girth, Blend(Plan.Trunk.TipPigment, Plan.SkirtPigment, 0.55f), TissueCategory::Bark, {} };
    });

    for (uint32_t Index = 0u; Index < Total; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(100u + Index);
        const bool   Dead    = Index < Skirt;
        const float  Youth   = Dead ? 0.0f : (static_cast<float>(Index - Skirt) + 0.5f) / static_cast<float>(Living);
        const float  Turn    = static_cast<float>(Index) * GoldenDivergence + 0.06f * Stream.NextSigned();
        const Port   Opening = Skin.Open(Core, 1u + Index, 1u, static_cast<int32_t>(std::lround(Turn / τ * static_cast<float>(Columns))) - 1, 3u, Start.Heading);
        if (Opening.Loop.empty()) continue;
        const Axis3D Radial  = NormalizeAxis(RejectFrom(Opening.Seat.Position - Start.Position, Start.Heading), Start.Facing);
        const float  Angle   = Dead ? Blend(2.72f, 2.25f, static_cast<float>(Index) / std::max(1.0f, static_cast<float>(Skirt))) + 0.08f * Stream.NextSigned() : Blend(1.75f, 0.14f, std::pow(Youth, 0.85f));
        const Axis3D Heading = NormalizeAxis(Start.Heading * std::cos(Angle) + Radial * std::sin(Angle), Radial);
        const Axis3D Facing  = NormalizeAxis(Start.Heading * std::sin(Angle) - Radial * std::cos(Angle), Start.Heading);
        GrowFanFrond(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Plan, Scale * Blend(1.0f, 0.78f, Youth) * Stream.NextBetween(0.94f, 1.05f), Dead, Settings.Drought, Stream);
        if (!Dead && Index == Skirt + Living / 2u)
        {
            Skin.Remark(FeatureCategory::Leaf, Opening.Seat.Position + Heading * (Plan.PetioleLength * Scale * 1.05f), NormalizeAxis(Facing + Heading * 0.35f, Facing), Plan.Segment.Length * Scale * 1.15f);
            if (Plan.PetioleThorns > 0u) Skin.Remark(FeatureCategory::Thorn, Opening.Seat.Position + Heading * (Plan.PetioleLength * Scale * 0.45f), NormalizeAxis(Facing + Radial * 0.5f, Facing), Plan.PetioleLength * Scale * 0.32f);
        }
    }

    const uint32_t Spadices = Settings.Flowering > 0.05f && Settings.Maturity > 0.55f ? Plan.Inflorescences : 0u;
    for (uint32_t Index = 0u; Index < Spadices; ++Index)
    {
        const float Turn = static_cast<float>(Index) * 2.2f + 0.8f;
        for (uint32_t Attempt = 0u; Attempt < 18u; ++Attempt)
        {
            const uint32_t Row  = Skirt + std::min(Living - 2u, Living / 4u + Attempt);
            const Port     Site = Skin.Open(Core, Row, 1u, static_cast<int32_t>(Turn / τ * static_cast<float>(Columns)) + static_cast<int32_t>(Attempt * 5u), 2u, Start.Heading);
            if (Site.Loop.empty()) continue;
            const Axis3D Radial  = NormalizeAxis(RejectFrom(Site.Seat.Position - Start.Position, Start.Heading), Start.Facing);
            const Axis3D Heading = NormalizeAxis(Radial * 0.88f + Start.Heading * 0.48f, Radial);
            GrowStalk(Skin, Site.Loop, { Site.Seat.Position, Heading, CarryFacing(Start.Heading, Heading) }, Plan.Inflorescence, Settings.Flowering, Random.Derive(800u + Index));
            break;
        }
    }

    BladeShape Spear = Resize(Plan.Segment, Scale * 0.75f);
    Spear.Fold = Spear.FoldTip = 2.5f; Spear.Droop = 0.0f; Spear.Bend = 0.0f; Spear.ThreadCount = 0u;
    GrowBlade(Skin, Skin.Summit(Core), { Start.Position + Start.Heading * (CoreH * 1.01f), Start.Heading, Start.Facing }, Spear, Random.Derive(950u));
    Skin.Enclose(Core);
}

void GrowPalmStem(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const FanPalmPlan& Plan, LimbShape Axis, uint32_t Generation, float Scale, const GrowthSettings& Settings, GrowthRandom Random)
{
    Limb Stem = GrowLimb(Skin, Foot, Start, Axis, Random.Derive(1u));
    const Carriage Tip = Stem.QueryTip();
    if (Generation == 0u)
    {
        GrowPalmCrown(Skin, Skin.Summit(Stem.Skin), Tip, Plan, Scale, Settings, Random.Derive(2u));
        Skin.Enclose(Stem.Skin);
        return;
    }
    const float      Girth  = Stem.Radii.back();
    std::vector<Rim> Shares = Skin.Fork(Skin.Summit(Stem.Skin), { Tip.Position + Tip.Heading * (Girth * 0.32f), Axis.TipPigment, Axis.Tissue, {} }, 2u);
    for (uint32_t Index = 0u; Index < 2u; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(20u + Index);
        const Port   Seat    = Skin.Seat(Shares[Index], Tip.Heading);
        const Axis3D Outward = NormalizeAxis(RejectFrom(Seat.Seat.Position - Tip.Position, Tip.Heading), Tip.Facing);
        const float  Angle   = Plan.ForkAngle * Stream.NextBetween(0.85f, 1.15f);
        const Axis3D Heading = FormulateBranchHeading(Tip, Outward, Angle * 0.45f);
        LimbShape    Next    = Axis;
        Next.Length     *= Plan.ForkRatio * Stream.NextBetween(0.88f, 1.08f);
        Next.FootRadius  = Girth * 0.78f;
        Next.TipRadius   = Next.FootRadius * 0.88f;
        Next.Flare       = 0.0f;
        Next.ReliefLead  = 3.0f * Next.FootRadius; // 📝 Leaf scars set in gradually above the saddle
        Next.Swelling    = 0.0f;
        Next.Pull        = NormalizeAxis(FormulateBranchHeading(Tip, Outward, Angle) + SkywardAxis * 0.55f, SkywardAxis);
        Next.Rise        = Angle * 1.8f;
        Next.Rows        = std::max(12u, Axis.Rows * 3u / 4u);
        const Carriage Target { Seat.Seat.Position + Tip.Heading * (Girth * 0.75f) + Heading * (Girth * 0.75f) + Outward * (Girth * 0.10f), Heading, CarryFacing(Tip.Heading, Heading) };
        const Rim      Saddle = GrowSaddle(Skin, Seat.Loop, Tip, Outward, Target, Next.FootRadius, Next, Stream.Derive(90u));
        GrowPalmStem(Skin, Saddle, Target, Plan, Next, Generation - 1u, Scale * 0.86f, Settings, Stream);
    }
    Skin.Remark(FeatureCategory::Junction, Tip.Position + Tip.Heading * (Girth * 0.5f), NormalizeAxis(Tip.QuerySide() + SkywardAxis * 0.15f, Tip.QuerySide()), Girth * 5.2f);
    Skin.Enclose(Stem.Skin);
}

} // namespace

void GrowFanPalm(ContiguousSurface& Skin, const GrowthSettings& Settings, const FanPalmPlan& Plan, GrowthRandom Random)
{
    const float  Size   = Blend(0.45f, 1.0f, Settings.Maturity);
    const float  Sunk   = 0.34f * Plan.Trunk.FootRadius;
    LimbShape    Axis   = Plan.Trunk;
    Axis.Length *= Size;
    float   Footing = Axis.FootRadius;
    Lattice Collar  = GrowTrunkCollar(Skin, Axis, Sunk, Plan.Root, Footing, Random.Derive(9u));
    GrowRoots(Skin, Skin.Footing(Collar), { 0.0f, 0.0f, -Sunk - 0.95f * Axis.FootRadius }, Footing, Plan.Root, Random.Derive(1u));
    const uint32_t Forks = static_cast<uint32_t>(static_cast<float>(Plan.Forks) * Blend(0.3f, 1.0f, Settings.Maturity) + 0.5f);
    GrowPalmStem(Skin, Skin.Summit(Collar), { { 0.0f, 0.0f, -Sunk }, SkywardAxis, { 0.0f, 1.0f, 0.0f } }, Plan, Axis, Forks, Blend(0.75f, 1.0f, Settings.Maturity), Settings, Random.Derive(2u));
    Skin.Enclose(Collar);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       WELWITSCHIA
//------------------------------------------------------------------------------------------------------------------------

void GrowWelwitschia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    const float    Size      = Blend(0.45f, 1.0f, Settings.Maturity);
    const float    Radius    = 0.24f * Size;
    const uint32_t Columns   = Skin.Refine(120.0f, 72u);
    const uint32_t NoiseSeed = Random.NextBits();
    const Axis3D   Wood      { 0.115f, 0.078f, 0.050f };
    constexpr uint32_t Rows  = 22u;
    constexpr uint32_t LeafRow = 9u;
    // Woody bowl: flank, rim that carries the two leaves, sunken two-lobed top
    Lattice Bowl = Skin.Extend({}, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float θ    = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Oval = 1.0f + 0.22f * std::cos(2.0f * θ);
        float Reach = 0.0f;
        float Level = 0.0f;
        if (Row <= LeafRow)     { const float s = static_cast<float>(Row) / static_cast<float>(LeafRow); Reach = Blend(0.60f, 1.0f, std::sin(s * π * 0.5f)); Level = Blend(-0.10f, 0.13f, s); }
        else if (Row <= 12u)    { const float s = static_cast<float>(Row - LeafRow) / 3.0f; Reach = Blend(1.0f, 0.93f, s); Level = Blend(0.13f, 0.185f, std::sin(s * π * 0.5f)); }
        else                    { const float s = static_cast<float>(Row - 12u) / static_cast<float>(Rows - 13u); Reach = Blend(0.93f, 0.08f, s); Level = 0.185f - 0.085f * std::sin(std::min(1.0f, s * 1.3f) * π * 0.5f); }
        const float Bark = EvaluateLatticeNoise({ std::cos(θ) * 7.0f, std::sin(θ) * 7.0f, Reach * 9.0f + Level * 30.0f }, NoiseSeed);
        const float Fine = EvaluateLatticeNoise({ std::cos(θ) * 31.0f, std::sin(θ) * 31.0f, Reach * 40.0f + Level * 90.0f }, NoiseSeed + 1u);
        const float Dip  = 0.035f * std::pow(std::abs(std::sin(θ)), 3.0f) * EvaluateRamp(0.9f, 0.5f, Reach);
        const float Girth = Radius * Oval * Reach * (1.0f + 0.045f * Bark + 0.018f * Fine);
        return { { std::cos(θ) * Girth, std::sin(θ) * Girth, Size * (Level - Dip + 0.010f * Bark + 0.004f * Fine) }, Wood * (0.85f + 0.35f * (0.5f + 0.5f * Bark) + 0.2f * Fine), TissueCategory::Bark, {} };
    });
    RootShape Tap { .TapLength = 0.95f * Size, .TapSpread = 0.95f, .TapTip = 0.06f, .LateralCount = 12u, .LateralLength = 0.7f, .LateralRadius = 0.11f, .LateralDip = 0.35f, .BranchCount = 3u, .Pigment = Wood, .TipPigment = { 0.32f, 0.22f, 0.13f } };
    GrowRoots(Skin, Skin.Footing(Bowl), { 0.0f, 0.0f, -0.105f * Size }, Radius * 0.62f, Tap, Random.Derive(1u));

    // Each leaf is one band around half the rim, split by age into ribbons that never leave their common foot
    for (uint32_t LeafIndex = 0u; LeafIndex < 2u; ++LeafIndex)
    {
        uint32_t Column = LeafIndex * Columns / 2u + 3u;
        const uint32_t Finish = (LeafIndex + 1u) * Columns / 2u - 3u;
        uint32_t RibbonIndex = 0u;
        while (Column < Finish)
        {
            GrowthRandom   Stream = Random.Derive(100u + LeafIndex * 64u + RibbonIndex++);
            const uint32_t Span   = std::min(Finish - Column, Stream.NextChance(0.55f) ? Columns / 9u : Columns / 18u + 1u);
            const Port     Opening = Skin.Open(Bowl, LeafRow, 1u, static_cast<int32_t>(Column), Span);
            Column += Span;
            if (Opening.Loop.empty()) continue;
            const Axis3D Outward = NormalizeAxis(Axis3D { Opening.Seat.Position.X, Opening.Seat.Position.Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
            const float  Foot    = τ * Radius * static_cast<float>(Span) / static_cast<float>(Columns);
            const Axis3D Heading = NormalizeAxis(Outward + SkywardAxis * Stream.NextBetween(0.20f, 0.55f) + EvaluateCross(SkywardAxis, Outward) * (0.25f * Stream.NextSigned()), Outward);
            BladeShape Ribbon {};
            Ribbon.Length = Size * Stream.NextBetween(0.80f, 1.70f); Ribbon.Width = Foot * 1.75f; Ribbon.Thickness = 0.0026f; Ribbon.FootWidth = 0.60f; Ribbon.WidestPosition = 0.35f; Ribbon.TipPower = 5.0f; Ribbon.TipExponent = 0.45f;
            Ribbon.Bend = Stream.NextBetween(0.62f, 0.95f); Ribbon.BendOnset = 0.45f; Ribbon.Undulation = 0.20f; Ribbon.Waves = 4.0f; Ribbon.Fold = 0.25f; Ribbon.FoldTip = -0.5f; Ribbon.Twist = 0.9f * Stream.NextSigned(); Ribbon.Ribbing = 0.0004f; Ribbon.VeinSpacing = 0.0026f;
            Ribbon.Rows = 44u; Ribbon.Columns = 16u; Ribbon.FootPigment = DecodePigment(0x7F9358u); Ribbon.Pigment = DecodePigment(0x5E7A48u); Ribbon.TipPigment = DecodePigment(0x8A6A44u); Ribbon.MarginPigment = DecodePigment(0x9A8250u); Ribbon.MarginShare = 0.5f; Ribbon.Variation = 0.16f;
            if (Settings.Drought > 0.0f) Ribbon = Wither(Ribbon, Settings.Drought);
            GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(SkywardAxis, Heading) }, Ribbon, Stream.Derive(1u));
            if (RibbonIndex == 4u)
            {
                Skin.Remark(FeatureCategory::Leaf, Opening.Seat.Position + Heading * (Ribbon.Length * 0.30f), NormalizeAxis(SkywardAxis + Outward * 0.8f, SkywardAxis), 0.24f * Size);
                Skin.Remark(FeatureCategory::Junction, Opening.Seat.Position, NormalizeAxis(Outward + SkywardAxis * 0.7f, Outward), 0.12f * Size);
            }
        }
    }
    // Cones on short stalks from the inner edge of the bowl
    const uint32_t Cones = static_cast<uint32_t>(14.0f * Settings.Flowering * Settings.Maturity);
    for (uint32_t Index = 0u; Index < Cones; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(400u + Index);
        const Port   Opening = Skin.Open(Bowl, 13u + Index % 2u, 1u, static_cast<int32_t>((static_cast<float>(Index) + 0.5f) / static_cast<float>(Cones) * static_cast<float>(Columns)), 2u);
        if (Opening.Loop.empty()) continue;
        const Axis3D Heading = NormalizeAxis(SkywardAxis + Opening.Seat.Heading * 0.2f + NormalizeAxis(Axis3D { Opening.Seat.Position.X, Opening.Seat.Position.Y, 0.0f }, SkywardAxis) * 0.35f, SkywardAxis);
        LimbShape Stalk { .Length = 0.075f * Size * Stream.NextBetween(0.7f, 1.3f), .FootRadius = 0.0035f, .TipRadius = 0.0028f, .Flare = 0.5f, .Wander = 0.5f, .Rows = 9u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x6A5238u), .TipPigment = DecodePigment(0x7C7A4Cu) };
        Limb Peduncle = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, Heading, CarryFacing(SkywardAxis, Heading) }, Stalk, Stream.Derive(1u));
        // Female cone: overlapping scales on an egg-shaped axis
        const Carriage Tip      = Peduncle.QueryTip();
        const float    Length   = 0.058f * Stream.NextBetween(0.8f, 1.15f);
        const float    Girth    = 0.0135f;
        constexpr uint32_t ConeRows = 16u;
        constexpr uint32_t ConeColumns = 12u;
        Lattice Cone = Skin.Extend(Skin.Summit(Peduncle.Skin), ConeRows, ConeColumns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float s = static_cast<float>(Row) / static_cast<float>(ConeRows - 1u);
            const float θ = τ * (static_cast<float>(Column) + ((Row & 1u) != 0u ? 0.5f : 0.0f)) / static_cast<float>(ConeColumns);
            const float Swell = std::pow(std::sin(π * Blend(0.10f, 0.94f, s)), 0.55f);
            return { Tip.Position + Tip.Heading * (Length * Blend(0.02f, 1.0f, s)) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * (Girth * Swell), Blend(DecodePigment(0x5C7A52u), DecodePigment(0xA2584Au), s), TissueCategory::Fruit, {} };
        });
        BladeShape Bract { .Length = 0.0095f, .Width = 0.0086f, .Thickness = 0.0006f, .FootWidth = 0.75f, .WidestPosition = 0.35f, .TipPower = 2.2f, .TipExponent = 0.55f, .Bend = -0.5f, .Rows = 4u, .Columns = 6u, .Tissue = TissueCategory::Fruit, .FootPigment = DecodePigment(0x6C8A5Au), .Pigment = DecodePigment(0x9C6A50u), .TipPigment = DecodePigment(0xB8604Eu) };
        for (uint32_t Row = 0u; Row + 2u < ConeRows; ++Row)
        {
            for (uint32_t Side = (Row & 1u); Side < ConeColumns; Side += 2u)
            {
                const Port Site = Skin.Open(Cone, Row, 1u, static_cast<int32_t>(Side), 1u, Tip.Heading);
                if (Site.Loop.empty()) continue;
                const Axis3D Aim = NormalizeAxis(Tip.Heading * 0.92f + Site.Seat.Heading * 0.42f, Tip.Heading);
                GrowBlade(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Site.Seat.Heading * -1.0f, Aim) }, Bract, Stream.Derive(40u + Row * 16u + Side));
            }
        }
        Skin.SealFan(Skin.Summit(Cone), { Tip.Position + Tip.Heading * (Length * 1.03f), DecodePigment(0xB8604Eu), TissueCategory::Fruit, {} });
        Skin.Enclose(Cone);
        Skin.Enclose(Peduncle.Skin);
        if (Index % 5u == 1u) Skin.Remark(FeatureCategory::Fruit, Tip.Position + Tip.Heading * (Length * 0.5f), { 0.55f, -0.6f, 0.45f }, 0.065f);
    }
    Skin.SealFan(Skin.Summit(Bowl), { { 0.0f, 0.0f, 0.095f * Size }, Wood, TissueCategory::Bark, {} });
    Skin.Enclose(Bowl);
}

} // namespace Frontier::GeometrySpace::Contiguous
