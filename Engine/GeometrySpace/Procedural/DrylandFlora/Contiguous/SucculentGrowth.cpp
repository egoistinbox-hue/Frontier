/*============================================================================================================================================
                                                          SUCCULENTGROWTH.CPP
============================================================================================================================================*/
// 🧩 Bodies are resampled by surface distance, so areoles keep their natural spacing from the foot to the woolly crown

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/SucculentGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] Axis3D Shade(Axis3D Pigment, float Share) noexcept
{
    return { Saturate(Pigment.X * Share), Saturate(Pigment.Y * Share), Saturate(Pigment.Z * Share) };
}

struct ProfileSample
{
    float Height = 0.0f; // [m]
    float Radius = 0.0f; // [m]
    float Walked = 0.0f; // [m] - Surface distance from the foot
};

[[nodiscard]] std::vector<ProfileSample> TraceProfile(const BodyShape& Shape)
{
    constexpr uint32_t         Steps = 480u;
    std::vector<ProfileSample> Samples {};
    Samples.reserve(Steps + 1u);
    const float Widest = Shape.WidestPosition * Shape.Height;
    const float Dome   = std::max(Shape.Height * (1.0f - Shape.DomeShare), Widest);
    for (uint32_t Step = 0u; Step <= Steps; ++Step)
    {
        const float   t      = static_cast<float>(Step) / static_cast<float>(Steps);
        ProfileSample Sample {};
        if (t < 0.5f)
        {
            Sample.Height = Dome * t * 2.0f;
            Sample.Radius = Sample.Height < Widest ? Shape.Radius * Blend(Shape.FootRatio, 1.0f, std::sin(π * 0.5f * Sample.Height / std::max(Widest, 1.0e-6f))) : Shape.Radius;
        }
        else
        {
            const float u = std::sin((t - 0.5f) * π);
            Sample.Radius = Shape.Radius * std::pow(std::max(1.0f - std::pow(u, Shape.DomePower), 0.0f), 1.0f / Shape.DomePower);
            Sample.Height = Dome + (Shape.Height - Dome) * u - Shape.ApexSink * Shape.Radius * std::pow(1.0f - Sample.Radius / Shape.Radius, 3.0f);
        }
        if (Step > 0u)
        {
            const ProfileSample& Last = Samples.back();
            Sample.Walked = Last.Walked + std::hypot(Sample.Height - Last.Height, Sample.Radius - Last.Radius);
        }
        const float StopRadius = std::max(0.07f, Shape.CephaliumRadius * 0.92f) * Shape.Radius;
        if (t > 0.6f && Sample.Radius < StopRadius) break;
        Samples.push_back(Sample);
    }
    return Samples;
}

[[nodiscard]] Axis3D FormulatePlanar(float Azimuth) noexcept { return { std::cos(Azimuth), std::sin(Azimuth), 0.0f }; }

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                         AREOLES
//------------------------------------------------------------------------------------------------------------------------

void GrowAreole(ContiguousSurface& Skin, const Port& Opening, const AreoleShape& Shape, Axis3D Upward, float Scale, GrowthRandom& Random)
{
    const Carriage& Seat    = Opening.Seat;
    const float     Radius  = std::min(Shape.Radius * Scale, Opening.Extent * 0.92f);
    const uint32_t  Columns = std::max(Shape.Radials, 6u);
    const Axis3D    Up      = NormalizeAxis(RejectFrom(Upward, Seat.Heading), Seat.Facing);
    const Axis3D    Side    = EvaluateCross(Up, Seat.Heading);
    const float     Turn    = 0.5f * Random.NextSigned();
    constexpr float Reaches[3] = { 1.0f, 0.66f, 0.30f };
    constexpr float Rises[3]   = { 0.35f, 0.85f, 1.0f };
    Lattice Pad = Skin.Extend(Opening.Loop, 3u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float θ = τ * static_cast<float>(Column) / static_cast<float>(Columns) + Turn;
        return { Seat.Position + (Side * std::cos(θ) + Up * std::sin(θ)) * (Radius * Reaches[Row]) + Seat.Heading * (Radius * Shape.Relief * Rises[Row]), Shade(Shape.Wool, 0.75f + 0.25f * Rises[Row]), TissueCategory::Wool, {} };
    });
    const auto Direct = [&](const Port& Foot, float Spread)
    {
        const Axis3D Radial = NormalizeAxis(RejectFrom(Foot.Seat.Position - Seat.Position, Seat.Heading), Up);
        const float  Angle  = Spread + Shape.SpreadNoise * Random.NextSigned();
        return NormalizeAxis(Seat.Heading * std::cos(Angle) + Radial * std::sin(Angle), Seat.Heading);
    };
    for (uint32_t Index = 0u; Index < Shape.Radials; ++Index)
    {
        const Port Foot = Skin.Open(Pad, 0u, 1u, static_cast<int32_t>(Index * Columns / Shape.Radials), 1u, Up);
        if (Foot.Loop.empty()) continue;
        ThornShape Spine = Shape.Radial;
        Spine.Length *= Scale;
        GrowThorn(Skin, Foot.Loop, Foot.Seat.Position, Direct(Foot, Shape.RadialSpread), Seat.Heading, Spine, Random);
    }
    for (uint32_t Index = 0u; Index < Shape.Centrals; ++Index)
    {
        const Port Foot = Skin.Open(Pad, 1u, 1u, static_cast<int32_t>((Index * Columns + Columns / 2u) / Shape.Centrals), 1u, Up);
        if (Foot.Loop.empty()) continue;
        ThornShape Spine = Shape.Central;
        Spine.Length *= Scale;
        GrowThorn(Skin, Foot.Loop, Foot.Seat.Position, Direct(Foot, Shape.CentralSpread), Up * -1.0f, Spine, Random);
    }
    if (Shape.Principal)
    {
        ThornShape   Spine = Shape.Main;
        const float  Lean  = Shape.MainLean + Shape.SpreadNoise * Random.NextSigned();
        Spine.Length *= Scale;
        GrowThorn(Skin, Skin.Summit(Pad), Seat.Position + Seat.Heading * (Radius * Shape.Relief), NormalizeAxis(Seat.Heading * std::cos(Lean) - Up * std::sin(Lean) + Side * (Shape.SpreadNoise * Random.NextSigned()), Seat.Heading), Up * -1.0f, Spine, Random);
    }
    else
    {
        Skin.SealFan(Skin.Summit(Pad), { Seat.Position + Seat.Heading * (Radius * Shape.Relief * 1.15f), Shape.Wool, TissueCategory::Wool, {} });
    }
    Skin.Enclose(Pad);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         BODIES
//------------------------------------------------------------------------------------------------------------------------

Body GrowBody(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const BodyShape& Shape, GrowthRandom Random)
{
    Body Result {};
    Result.Finesse   = std::max(Shape.Finesse, 1u);
    Result.TierRows  = (Skin.Fineness > 1.3f ? 6u : 4u) * (Result.Finesse > 1u ? (Result.Finesse + 1u) / 2u : 1u);
    Result.RibCells  = (Skin.Fineness > 1.3f ? 8u : 6u) * Result.Finesse;
    Result.Ribs      = std::max(Shape.Ribs, 3u);
    Result.Staggered = Shape.Staggered;
    Result.Radius    = Shape.Radius;
    const std::vector<ProfileSample> Profile = TraceProfile(Shape);
    const float    Walked    = Profile.back().Walked;
    Result.Tiers             = std::max(2u, static_cast<uint32_t>(Walked / Shape.Spacing));
    const uint32_t Rows      = Result.Tiers * Result.TierRows + 1u;
    const uint32_t Columns   = Result.Ribs * Result.RibCells;
    const float    Spacing   = Walked / static_cast<float>(Result.Tiers);
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Brightness = 1.0f + 0.08f * Random.NextSigned();
    Result.RowRise = Spacing / static_cast<float>(Result.TierRows);

    // Axis: arms start outward and turn to the sky; stems wander slightly
    constexpr uint32_t    AxisSteps = 96u;
    std::vector<Carriage> Axis(AxisSteps + 1u);
    Carriage              Cursor = Start;
    const float           Step   = Shape.Height / static_cast<float>(AxisSteps);
    Axis3D                Drift  = Cursor.Facing * Random.NextSigned() + Cursor.QuerySide() * Random.NextSigned();
    for (uint32_t Index = 0u; Index <= AxisSteps; ++Index)
    {
        Axis[Index]     = Cursor;
        Cursor.Position = Cursor.Position + Cursor.Heading * Step;
        if (Index % 12u == 11u) Drift = Drift * 0.4f + Cursor.Facing * Random.NextSigned() + Cursor.QuerySide() * Random.NextSigned();
        Cursor.Heading  = NormalizeAxis(Cursor.Heading + Drift * (Shape.Wander / static_cast<float>(AxisSteps) * 3.0f), Cursor.Heading);
        if (Shape.Prostrate && Index > 2u) Cursor.Position.Z = std::max(Cursor.Position.Z, 0.88f * Shape.Radius); // 📝 Creeping stems rest on the sand
        if (Shape.Rise > 0.0f && static_cast<float>(Index) >= Shape.RiseOnset * static_cast<float>(AxisSteps)) Cursor.Heading = SteerToward(Cursor.Heading, SkywardAxis, Shape.Rise * Step);
        Cursor.Facing   = NormalizeAxis(RejectFrom(Cursor.Facing, Cursor.Heading), SelectPerpendicular(Cursor.Heading));
    }

    Result.Rings.resize(Rows);
    Result.Radii.resize(Rows);
    std::vector<float> Heights(Rows);
    std::size_t        Sample = 0u;
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Target = Walked * static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        while (Sample + 2u < Profile.size() && Profile[Sample + 1u].Walked < Target) ++Sample;
        const ProfileSample& Lower    = Profile[Sample];
        const ProfileSample& Upper    = Profile[Sample + 1u];
        const float          Fraction = Saturate((Target - Lower.Walked) / std::max(Upper.Walked - Lower.Walked, 1.0e-9f));
        Heights[Row]      = Blend(Lower.Height, Upper.Height, Fraction);
        Result.Radii[Row] = Blend(Lower.Radius, Upper.Radius, Fraction);
        const float    Place = Saturate(Heights[Row] / Shape.Height) * static_cast<float>(AxisSteps);
        const uint32_t Index = std::min(static_cast<uint32_t>(Place), AxisSteps - 1u);
        const float    Part  = Place - static_cast<float>(Index);
        Result.Rings[Row]    = { Blend(Axis[Index].Position, Axis[Index + 1u].Position, Part), NormalizeAxis(Blend(Axis[Index].Heading, Axis[Index + 1u].Heading, Part), Axis[Index].Heading), NormalizeAxis(Blend(Axis[Index].Facing, Axis[Index + 1u].Facing, Part), Axis[Index].Facing) };
        Result.Rings[Row].Facing = NormalizeAxis(RejectFrom(Result.Rings[Row].Facing, Result.Rings[Row].Heading), Axis[Index].Facing);
    }

    Result.Skin = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const uint32_t Rib   = Column / Result.RibCells;
        const uint32_t Cell  = Column % Result.RibCells;
        const float    Whole = static_cast<float>(Cell) / static_cast<float>(Result.RibCells);
        const float    Raw   = Whole <= 0.5f ? Whole : Whole - 1.0f;
        const float    Wide  = Shape.Tubercle > 0.12f ? 1.0f : 1.3f;
        const float    φ     = (Raw < 0.0f ? -0.5f : 0.5f) * std::pow(2.0f * std::abs(Raw), Wide); // 📝 Columns crowd at the crest, where the areole sits
        const float    θ     = τ * (static_cast<float>(Rib) + (Raw < 0.0f ? 1.0f : 0.0f) + φ) / static_cast<float>(Result.Ribs) + Shape.Spiral * Heights[Row];
        const float    v     = static_cast<float>(Row) / static_cast<float>(Result.TierRows);
        const float    Above = Heights[Row];
        const float    Old   = Shape.CorkHeight > 0.0f ? EvaluateRamp(Shape.CorkHeight * 1.5f, 0.0f, Above + 0.35f * Shape.CorkHeight * EvaluateLatticeNoise({ θ * 3.0f, Above / Shape.CorkHeight * 2.0f, 1.0f }, NoiseSeed)) : 0.0f;
        const float    Rise  = 1.0f - std::pow(2.0f * std::abs(φ), Shape.RibPower);
        float          Radius = Result.Radii[Row] * (1.0f - Shape.RibDepth * (1.0f - Rise) * Blend(1.0f, 0.35f, Old));

        float Bump = 0.0f;
        if (Shape.Tubercle > 0.0f)
        {
            const int32_t Tier = static_cast<int32_t>(std::floor(v));
            for (int32_t Near = Tier - 1; Near <= Tier + 1; ++Near)
            {
                const float Shift = Shape.Staggered && (Near & 1) != 0 ? 0.5f : 0.0f;
                float       Aside = φ - Shift;
                Aside -= std::round(Aside);
                const float Apart = v - (static_cast<float>(Near) + 0.5f);
                Bump = std::max(Bump, 1.0f - std::sqrt(Aside * Aside * 3.4f + Apart * Apart * 1.9f));
            }
            Radius += Shape.Tubercle * Result.Radii[Row] * EvaluateRamp(0.0f, 1.0f, Bump);
        }
        if (Shape.Constriction > 0.0f) Radius *= 1.0f - Shape.Constriction * std::pow(0.5f + 0.5f * std::cos(τ * Above / Shape.ConstrictionSpacing + 0.7f * EvaluateLatticeNoise({ 0.0f, 0.0f, Above * 3.0f }, NoiseSeed)), 10.0f);
        const float Skew = EvaluateLatticeNoise({ std::cos(θ) * 0.8f, std::sin(θ) * 0.8f, Above / Shape.Radius * 0.4f }, NoiseSeed + 2u);
        Radius *= 1.0f + 0.025f * Skew;

        const Carriage& Seat     = Result.Rings[Row];
        const Axis3D    Position = Seat.Position + (Seat.QuerySide() * std::cos(θ) + Seat.Facing * std::sin(θ)) * Radius;
        const float     Young    = EvaluateRamp(0.80f, 1.0f, static_cast<float>(Row) / static_cast<float>(Rows - 1u));
        Axis3D          Pigment  = Blend(Shape.ValleyPigment, Shape.Pigment, Shape.Tubercle > 0.12f ? EvaluateRamp(0.0f, 0.7f, Bump) : EvaluateRamp(0.0f, 0.75f, Rise));
        Pigment = Blend(Pigment, Shape.YoungPigment, 0.75f * Young);
        if (Shape.BandShare > 0.0f)
        {
            const float Wave = std::sin(Above / Shape.Radius * 26.0f + std::abs(φ) * 7.0f + 1.6f * EvaluateLatticeNoise({ θ * 2.0f, Above / Shape.Radius * 3.0f, 4.0f }, NoiseSeed));
            Pigment = Blend(Pigment, Shape.BandPigment, Shape.BandShare * EvaluateRamp(0.1f, 0.9f, Wave));
        }
        if (Shape.FleckShare > 0.0f)
        {
            const float Fleck = 0.5f + 0.5f * EvaluateLatticeNoise(Position * (1.0f / Shape.FleckSize), NoiseSeed + 7u);
            Pigment = Blend(Pigment, Shape.FleckPigment, 0.9f * EvaluateRamp(0.70f - Shape.FleckShare * 0.5f, 0.78f - Shape.FleckShare * 0.5f, Fleck));
        }
        const float Grain = EvaluateLatticeNoise(Position * (5.0f / Shape.Radius), NoiseSeed + 9u);
        Pigment = Blend(Pigment, Shape.CorkPigment, 0.92f * Old);
        return { Position, Shade(Pigment, Brightness * (1.0f + 0.09f * Grain)), Old > 0.6f ? TissueCategory::Bark : TissueCategory::Epidermis, {} };
    });
    return Result;
}

Port OpenAreole(const ContiguousSurface& Skin, Body& Bearer, uint32_t Tier, uint32_t Rib)
{
    const uint32_t Reach  = (Bearer.Finesse + 1u) / 2u;
    const uint32_t Row    = Tier * Bearer.TierRows + Bearer.TierRows / 2u - Reach;
    const int32_t  Column = static_cast<int32_t>((Rib % Bearer.Ribs) * Bearer.RibCells + (Bearer.Staggered && (Tier & 1u) != 0u ? Bearer.RibCells / 2u : 0u)) - static_cast<int32_t>(Reach);
    if (Row + 2u * Reach >= Bearer.Skin.Rows) return {};
    return Skin.Open(Bearer.Skin, Row, 2u * Reach, Column, 2u * Reach, Bearer.Rings[Row].Heading);
}

void GrowAreoles(ContiguousSurface& Skin, Body& Bearer, const AreoleShape& Shape, uint32_t FirstTier, float FootShare, GrowthRandom Random)
{
    for (uint32_t Tier = FirstTier; Tier < Bearer.Tiers; ++Tier)
    {
        const uint32_t Row     = std::min(Tier * Bearer.TierRows + Bearer.TierRows / 2u, Bearer.Skin.Rows - 1u);
        const float    Girth   = Bearer.Radii[Row] / Bearer.Radius;
        const float    Height  = static_cast<float>(Tier) / static_cast<float>(Bearer.Tiers);
        const bool     Crowded = Girth < 0.22f; // 📝 Newest areoles near the crown: every second rib, short spines
        const float    Scale   = Blend(0.42f, 1.0f, EvaluateRamp(0.08f, 0.55f, Girth)) * Blend(FootShare, 1.0f, EvaluateRamp(0.0f, 0.18f, Height));
        for (uint32_t Rib = 0u; Rib < Bearer.Ribs; ++Rib)
        {
            if (Crowded && ((Rib + Tier) & 1u) != 0u) continue;
            const Port Opening = OpenAreole(Skin, Bearer, Tier, Rib);
            if (!Opening.Loop.empty()) GrowAreole(Skin, Opening, Shape, Bearer.Rings[Row].Heading, Scale * Random.NextBetween(0.90f, 1.08f), Random);
        }
    }
}

void FinishBody(ContiguousSurface& Skin, Body& Bearer, const BodyShape& Shape)
{
    const Carriage& Tip    = Bearer.Rings.back();
    const float     Girth  = Bearer.Radii.back();
    const float     Lift   = Shape.WoolHeight * Shape.Radius;
    constexpr uint32_t Columns = 12u;
    Lattice Tuft = Skin.Extend(Skin.Summit(Bearer.Skin), 3u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Reach  = Girth * (Row == 0u ? 0.95f : (Row == 1u ? 0.80f : 0.42f));
        const float Rising = Lift * (Row == 0u ? 0.25f : (Row == 1u ? 0.75f : 1.0f));
        return { Tip.Position + Tip.Heading * Rising + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * Reach, Shape.WoolPigment, TissueCategory::Wool, {} };
    });
    Skin.SealFan(Skin.Summit(Tuft), { Tip.Position + Tip.Heading * (Lift * 1.08f), Shape.WoolPigment, TissueCategory::Wool, {} });
    Skin.Enclose(Tuft);
    Skin.Enclose(Bearer.Skin);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CEREUS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowFruitChain(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const FruitShape& Shape, uint32_t Links, GrowthRandom Random)
{
    // 📝 Every fruit but the last keeps its navel open, and the next one grows out of it
    FruitShape Linked = Shape;
    Linked.BeakLength = 0.0f;
    if (Links <= 1u) { GrowFruit(Skin, Foot, Seat, Linked, Random); return; }
    const uint32_t Columns = 10u;
    const float    Size    = Random.NextBetween(0.85f, 1.1f);
    Lattice Bead = Skin.Extend(Foot, 7u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s      = static_cast<float>(Row) / 6.0f;
        const float θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Radius = Shape.Radius * Size * std::max(0.42f, std::pow(std::sin(π * Blend(0.10f, 0.90f, s)), 0.6f)) * (1.0f + 0.06f * std::cos(θ * 5.0f + static_cast<float>(Row) * 1.9f));
        return { Seat.Position + Seat.Heading * (Shape.Length * Size * Blend(0.02f, 1.0f, s)) + (Seat.QuerySide() * std::cos(θ) + Seat.Facing * std::sin(θ)) * Radius, Blend(Shape.FootPigment, Shape.Pigment, s), TissueCategory::Fruit, {} };
    });
    const Carriage Next { Seat.Position + Seat.Heading * (Shape.Length * Size), NormalizeAxis(SteerToward(Seat.Heading, { 0.0f, 0.0f, -1.0f }, 0.45f) + Seat.QuerySide() * (0.25f * Random.NextSigned()), Seat.Heading), Seat.Facing };
    GrowFruitChain(Skin, Skin.Summit(Bead), { Next.Position, Next.Heading, NormalizeAxis(RejectFrom(Next.Facing, Next.Heading), Seat.Facing) }, Shape, Links - 1u, Random.Derive(2u));
    Skin.Enclose(Bead);
}

// One joint of a cholla, then its own joints.
void GrowJoint(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const CereusPlan& Plan, uint32_t Tier, float Flowering, GrowthRandom Random)
{
    BodyShape Joint = Plan.Stem;
    Joint.Height = Plan.JointLength * Random.NextBetween(0.75f, 1.2f); Joint.Radius = Plan.JointRadius * Random.NextBetween(0.92f, 1.08f); Joint.FootRatio = 0.42f; Joint.WidestPosition = 0.18f; Joint.DomeShare = 0.22f;
    Joint.CorkHeight = 0.0f; Joint.Rise = 1.2f; Joint.Wander = 0.25f;
    if (Tier == 0u) Joint.Pigment = Joint.YoungPigment;
    Body Stem = GrowBody(Skin, Foot, Start, Joint, Random.Derive(1u));
    if (Tier > 0u)
    {
        const uint32_t Count = Plan.JointsPerTier - (Random.NextChance(0.35f) ? 1u : 0u);
        for (uint32_t Index = 0u; Index < Count; ++Index)
        {
            const uint32_t Level   = Stem.Tiers - 2u - std::min(Index, Stem.Tiers - 3u);
            const Port     Opening = OpenAreole(Skin, Stem, Level, Index * Stem.Ribs / Count + (Index & 1u));
            if (Opening.Loop.empty()) continue;
            const Carriage& Ring   = Stem.Rings[Level * Stem.TierRows];
            const Axis3D    Heading = FormulateBranchHeading(Ring, Opening.Seat.Heading, Plan.JointAngle * Random.NextBetween(0.6f, 1.2f));
            GrowJoint(Skin, Opening.Loop, { Opening.Seat.Position, Heading, NormalizeAxis(RejectFrom(Ring.Heading, Heading), Opening.Seat.Facing) }, Plan, Tier - 1u, Flowering, Random.Derive(10u + Index));
        }
    }
    else
    {
        if (Plan.Flowers > 0u && Random.NextChance(0.55f * Flowering))
        {
            const Port Opening = OpenAreole(Skin, Stem, Stem.Tiers - 2u, Random.NextBits() % Stem.Ribs);
            if (!Opening.Loop.empty())
            {
                const Axis3D Heading = NormalizeAxis(Opening.Seat.Heading + Stem.Rings.back().Heading * 0.9f, SkywardAxis);
                GrowFlower(Skin, Opening.Loop, { Opening.Seat.Position, Heading, NormalizeAxis(RejectFrom(SkywardAxis, Heading), SelectPerpendicular(Heading)) }, Plan.Flower, Random.Derive(40u), 1.0f, Random.NextBetween(0.5f, 1.0f));
                Skin.Remark(FeatureCategory::Flower, Opening.Seat.Position + Heading * Plan.Flower.TubeLength, Heading, Plan.Flower.Petal.Length * 1.7f);
            }
        }
        if (Plan.Fruits > 0u && Random.NextChance(0.6f * Flowering))
        {
            const Port Opening = OpenAreole(Skin, Stem, Stem.Tiers - 1u - std::min(2u, Stem.Tiers - 2u), Random.NextBits() % Stem.Ribs);
            if (!Opening.Loop.empty())
            {
                GrowFruitChain(Skin, Opening.Loop, Opening.Seat, Plan.Fruit, 1u + Random.NextBits() % std::max(Plan.FruitChain, 1u), Random.Derive(41u));
                Skin.Remark(FeatureCategory::Fruit, Opening.Seat.Position, Opening.Seat.Heading, Plan.Fruit.Length * 2.6f);
            }
        }
    }
    GrowAreoles(Skin, Stem, Plan.Areole, 0u, 0.6f, Random.Derive(3u));
    if (Tier <= 1u) Skin.Remark(FeatureCategory::Thorn, Stem.Rings[Stem.Skin.Rows / 2u].Position, Stem.Rings[Stem.Skin.Rows / 2u].QuerySide(), Joint.Radius * 2.6f);
    FinishBody(Skin, Stem, Joint);
}

} // namespace

void GrowCereus(ContiguousSurface& Skin, const GrowthSettings& Settings, const CereusPlan& Plan, GrowthRandom Random)
{
    const float    Size  = Blend(0.45f, 1.0f, Settings.Maturity);
    const uint32_t Stems = std::max(1u, static_cast<uint32_t>(static_cast<float>(Plan.Stems) * Blend(0.35f, 1.0f, Settings.Maturity) + 0.5f));
    BodyShape      Shape = Plan.Stem;
    Shape.RibDepth *= 1.0f + 0.55f * Settings.Drought;
    Shape.Pigment   = Blend(Shape.Pigment, { 0.24f, 0.21f, 0.10f }, 0.45f * Settings.Drought);
    Shape.ValleyPigment = Blend(Shape.ValleyPigment, { 0.16f, 0.12f, 0.06f }, 0.45f * Settings.Drought);

    Crown Stock {};
    if (Stems > 1u)
    {
        Stock = GrowCrown(Skin, { 0.0f, 0.0f, (Plan.Creeping ? 0.45f : -0.35f) * Shape.Radius }, Plan.StandRadius * Size + Shape.Radius * 0.6f, 0.25f * Shape.Radius, std::max(12u, Skin.Refine(18.0f, 12u)), Skin.Refine(72.0f, 48u), Shape.CorkPigment, TissueCategory::Bark, Random.Derive(1u));
        GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));
    }
    for (uint32_t StemIndex = 0u; StemIndex < Stems; ++StemIndex)
    {
        GrowthRandom Stream     = Random.Derive(10u + StemIndex);
        const float  Remoteness = Stems > 1u ? std::sqrt((static_cast<float>(StemIndex) + 0.35f) / static_cast<float>(Stems)) : 0.0f;
        const float  Azimuth    = static_cast<float>(StemIndex) * GoldenDivergence + 0.25f * Stream.NextSigned();
        const float  Lean       = Plan.Creeping ? Plan.Splay : Plan.Splay * Remoteness * Stream.NextBetween(0.8f, 1.2f);
        const Axis3D Outward    = FormulatePlanar(Azimuth);
        BodyShape    Stem       = Shape;
        Stem.Height *= Size * Blend(1.0f, Plan.EdgeHeight, Remoteness) * (Stems > 1u ? Stream.NextBetween(0.80f, 1.12f) : Stream.NextBetween(0.95f, 1.05f));
        Stem.Radius *= Blend(0.65f, 1.0f, Settings.Maturity) * (Stems > 1u ? Stream.NextBetween(0.88f, 1.06f) : 1.0f);

        Port Opening {};
        Carriage Start { { 0.0f, 0.0f, -0.10f * Stem.Radius }, SkywardAxis, { 0.0f, 1.0f, 0.0f } };
        if (Stems > 1u)
        {
            Opening = OpenCrown(Skin, Stock, Remoteness * 0.86f, Azimuth, Stem.Radius * Stem.FootRatio * 0.72f);
            if (Opening.Loop.empty()) continue;
            const float  Crept   = Plan.Creep > 0.0f ? Blend(Lean, Blend(1.18f, 1.46f, Remoteness), Plan.Creep) : Lean;
            const Axis3D AimOut  = Plan.Creep > 0.0f ? FormulatePlanar(Azimuth + 0.55f * Stream.NextSigned()) : Outward;
            const Axis3D Heading = NormalizeAxis(SkywardAxis * std::cos(Crept) + AimOut * std::sin(Crept), SkywardAxis);
            Start = { Opening.Seat.Position + Heading * (0.10f * Stem.Radius) + SkywardAxis * (0.72f * Stem.Radius * Plan.Creep), Heading, NormalizeAxis(RejectFrom(AimOut, Heading), { 0.0f, 1.0f, 0.0f }) };
            Stem.Rise = Plan.Creep > 0.0f ? 1.15f / (0.40f * std::max(Stem.Height, 0.05f)) : Lean / std::max(Stem.Height, 0.05f) * 0.55f;
            if (Plan.Creep > 0.0f) { Stem.RiseOnset = 0.60f; Stem.Prostrate = true; }
            if (Plan.Creeping) { Stem.RiseOnset = 0.80f; Stem.Rise = 0.75f / (0.20f * Stem.Height); }
        }
        Body Pillar = GrowBody(Skin, Opening.Loop, Start, Stem, Stream.Derive(1u));
        if (Stems == 1u) GrowRoots(Skin, Skin.Footing(Pillar.Skin), Start.Position, Stem.Radius * Stem.FootRatio, Plan.Root, Random.Derive(2u));

        // Arms first: they need the widest openings
        const uint32_t Arms = Plan.JointTiers > 0u ? 0u : static_cast<uint32_t>(static_cast<float>(Plan.Arms) * EvaluateRamp(0.35f, 0.95f, Settings.Maturity) + 0.5f);
        for (uint32_t Index = 0u; Index < Arms; ++Index)
        {
            GrowthRandom   Bough   = Stream.Derive(200u + Index);
            const float    Place   = Blend(Plan.ArmFrom, Plan.ArmTo, (static_cast<float>(Index) + 0.5f * Bough.NextUnit()) / static_cast<float>(Arms));
            const uint32_t Row     = static_cast<uint32_t>(Place * static_cast<float>(Pillar.Skin.Rows - 1u));
            const uint32_t High    = std::max(2u, static_cast<uint32_t>(1.15f * Plan.ArmRadius / Pillar.RowRise));
            const uint32_t RibSpan = std::max(1u, static_cast<uint32_t>(1.25f * Plan.ArmRadius / (τ * Stem.Radius / static_cast<float>(Pillar.Ribs)) + 0.5f));
            const uint32_t Wide    = std::min(RibSpan * Pillar.RibCells, Pillar.Skin.Columns / 3u);
            const float    Bearing = static_cast<float>(Index) * GoldenDivergence + 0.4f;
            const Port     Socket  = Skin.Open(Pillar.Skin, Row, High, static_cast<int32_t>(Bearing / τ * static_cast<float>(Pillar.Skin.Columns)), Wide);
            if (Socket.Loop.empty()) continue;
            BodyShape Arm = Stem;
            Arm.Height = Plan.ArmLength * Size * Bough.NextBetween(0.65f, 1.15f); Arm.Radius = Plan.ArmRadius * Blend(0.7f, 1.0f, Settings.Maturity) * Bough.NextBetween(0.9f, 1.08f); Arm.FootRatio = 0.62f; Arm.WidestPosition = 0.22f;
            Arm.DomeShare = std::min(0.4f, 1.3f * Arm.Radius / Arm.Height); Arm.CorkHeight = 0.0f; Arm.Rise = 1.57f / (Plan.ArmSweep * Arm.Radius); Arm.RiseOnset = 0.0f; Arm.CephaliumRadius = 0.0f; Arm.Ribs = std::max(8u, Stem.Ribs - 4u); Arm.Wander = 0.10f;
            const Axis3D Heading = NormalizeAxis(Socket.Seat.Heading + SkywardAxis * 0.10f, Socket.Seat.Heading);
            Body Limbed = GrowBody(Skin, Socket.Loop, { Socket.Seat.Position, Heading, NormalizeAxis(RejectFrom(SkywardAxis, Heading), Socket.Seat.Facing) }, Arm, Bough.Derive(1u));
            const uint32_t Blooms = static_cast<uint32_t>(static_cast<float>(Plan.Flowers) * 0.6f * Settings.Flowering);
            for (uint32_t Bud = 0u; Bud < Blooms; ++Bud)
            {
                const Port Site = OpenAreole(Skin, Limbed, Limbed.Tiers - 1u - std::min(Limbed.Tiers - 2u, Plan.FlowerTier + (Bud & 1u)), Bud * Limbed.Ribs / Blooms);
                if (Site.Loop.empty()) continue;
                const Axis3D Aim = NormalizeAxis(Blend(Site.Seat.Heading, Limbed.Rings.back().Heading, Plan.FlowerLift), Site.Seat.Heading);
                GrowFlower(Skin, Site.Loop, { Site.Seat.Position, Aim, NormalizeAxis(RejectFrom(Limbed.Rings.back().Heading, Aim), SelectPerpendicular(Aim)) }, Plan.Flower, Bough.Derive(30u + Bud), Bough.NextBetween(0.85f, 1.05f), Bough.NextChance(0.6f) ? 1.0f : 0.12f);
            }
            AreoleShape Sparse = Place >= Plan.BeardFrom ? Plan.BeardAreole : Plan.Areole;
            for (ThornShape* Spine : { &Sparse.Radial, &Sparse.Central, &Sparse.Main }) Spine->Length *= Plan.ArmSpines;
            if (Plan.ArmSpines < 0.02f) { Sparse.Radials = 0u; Sparse.Centrals = 0u; Sparse.Principal = false; }
            GrowAreoles(Skin, Limbed, Sparse, 1u, 0.7f, Bough.Derive(2u));
            FinishBody(Skin, Limbed, Arm);
            Skin.Remark(FeatureCategory::Junction, Socket.Seat.Position + Socket.Seat.Heading * (Arm.Radius * 0.7f), NormalizeAxis(EvaluateCross(SkywardAxis, Socket.Seat.Heading) + Socket.Seat.Heading * 0.35f, Socket.Seat.Heading), Arm.Radius * 3.2f);
        }

        // Joints of chollas
        if (Plan.JointTiers > 0u)
        {
            const uint32_t Count = static_cast<uint32_t>(static_cast<float>(Plan.Arms > 0u ? Plan.Arms : 14u) * Blend(0.4f, 1.0f, Settings.Maturity));
            for (uint32_t Index = 0u; Index < Count; ++Index)
            {
                GrowthRandom   Bough = Stream.Derive(300u + Index);
                const float    Place = Blend(Plan.ArmFrom, 0.97f, (static_cast<float>(Index) + 0.5f) / static_cast<float>(Count));
                const uint32_t Tier  = std::min(static_cast<uint32_t>(Place * static_cast<float>(Pillar.Tiers)), Pillar.Tiers - 2u);
                const Port     Socket = OpenAreole(Skin, Pillar, Tier, static_cast<uint32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(Pillar.Ribs)));
                if (Socket.Loop.empty()) continue;
                const Carriage& Ring    = Pillar.Rings[Tier * Pillar.TierRows];
                const Axis3D    Heading = FormulateBranchHeading(Ring, Socket.Seat.Heading, Bough.NextBetween(0.75f, 1.25f));
                GrowJoint(Skin, Socket.Loop, { Socket.Seat.Position, Heading, NormalizeAxis(RejectFrom(Ring.Heading, Heading), Socket.Seat.Facing) }, Plan, Plan.JointTiers - 1u - (Place > 0.85f ? 1u : 0u), Settings.Flowering, Bough);
                if (Index == Count / 2u) Skin.Remark(FeatureCategory::Junction, Socket.Seat.Position, NormalizeAxis(Socket.Seat.Heading + Ring.QuerySide(), Socket.Seat.Heading), Plan.JointRadius * 4.0f);
            }
        }

        // Flowers and fruit sit on areoles just below the crown, or on the cephalium when present
        const bool     Capped = Stem.CephaliumRadius > 0.0f && Settings.Maturity > 0.45f;
        const bool     Bare   = Plan.FlowerShare < 1.0f && !Stream.Derive(390u).NextChance(Plan.FlowerShare);
        const uint32_t Blooms = Plan.JointTiers > 0u || Bare ? 0u : static_cast<uint32_t>(static_cast<float>(Plan.Flowers) * Settings.Flowering * (Stems > 1u ? Stream.NextBetween(0.3f, 1.2f) : 1.0f) + 0.5f);
        const uint32_t Pods   = Plan.JointTiers > 0u ? 0u : static_cast<uint32_t>(static_cast<float>(Plan.Fruits) * Settings.Flowering + 0.5f);
        for (uint32_t Index = 0u; !Capped && Index < Blooms + Pods; ++Index)
        {
            const bool     Podded = Index >= Blooms;
            const uint32_t Offset = Plan.FlowerTier + (Podded ? 1u : 0u) + (Index % 2u);
            const uint32_t Tier   = Pillar.Tiers - 1u - std::min(Pillar.Tiers - 2u, Offset);
            Port Site {};
            for (uint32_t Attempt = 0u; Attempt < 3u && Site.Loop.empty(); ++Attempt) Site = OpenAreole(Skin, Pillar, Tier, static_cast<uint32_t>(static_cast<float>(Index) * 0.618034f * static_cast<float>(Pillar.Ribs)) + Attempt);
            if (Site.Loop.empty()) continue;
            const Carriage& Ring = Pillar.Rings[Tier * Pillar.TierRows];
            const Axis3D    Aim  = NormalizeAxis(Blend(Site.Seat.Heading, Ring.Heading, Plan.FlowerLift), Site.Seat.Heading);
            const Carriage  Seat { Site.Seat.Position, Aim, NormalizeAxis(RejectFrom(Ring.Heading, Aim), SelectPerpendicular(Aim)) };
            if (Podded)
            {
                GrowFruit(Skin, Site.Loop, Seat, Plan.Fruit, Stream.Derive(400u + Index));
                Skin.Remark(FeatureCategory::Fruit, Seat.Position + Aim * (Plan.Fruit.Length * 0.6f), NormalizeAxis(Site.Seat.Heading, Aim), Plan.Fruit.Length * 1.8f);
            }
            else
            {
                const float Openness = Plan.Flowers <= 3u || Stream.NextChance(0.72f) ? Stream.NextBetween(0.85f, 1.05f) : 0.12f;
                GrowFlower(Skin, Site.Loop, Seat, Plan.Flower, Stream.Derive(400u + Index), Stream.NextBetween(0.88f, 1.06f), Openness);
                if (Openness > 0.5f) Skin.Remark(FeatureCategory::Flower, Seat.Position + Aim * Plan.Flower.TubeLength, NormalizeAxis(Aim + Site.Seat.Heading * 0.5f, Aim), std::max(Plan.Flower.Petal.Length * 1.5f, Plan.Flower.TubeLength));
            }
        }

        if (Plan.BeardFrom < 1.0f)
        {
            const uint32_t SplitTier = std::clamp(static_cast<uint32_t>(Plan.BeardFrom * static_cast<float>(Pillar.Tiers)), 1u, Pillar.Tiers);
            const uint32_t SavedTiers = Pillar.Tiers;
            Pillar.Tiers = SplitTier;
            GrowAreoles(Skin, Pillar, Plan.Areole, Stems > 1u ? 1u : 0u, 0.55f, Stream.Derive(2u));
            Pillar.Tiers = SavedTiers;
            GrowAreoles(Skin, Pillar, Plan.BeardAreole, SplitTier, 1.0f, Stream.Derive(92u));
        }
        else
        {
            GrowAreoles(Skin, Pillar, Plan.Areole, Stems > 1u ? 1u : 0u, 0.55f, Stream.Derive(2u));
        }

        if (Capped)
        {
            const Carriage& Tip     = Pillar.Rings.back();
            const float     CapR    = Stem.CephaliumRadius * Stem.Radius;
            const float     CapH    = Stem.WoolHeight * Stem.Radius * EvaluateRamp(0.45f, 1.0f, Settings.Maturity);
            const uint32_t  CapRows = Skin.Refine(12.0f, 8u);
            const uint32_t  CapCols = Skin.Refine(28.0f, 18u);
            Lattice Cap = Skin.Extend(Skin.Summit(Pillar.Skin), CapRows, CapCols, [&](uint32_t Row, uint32_t Column) -> SkinVertex
            {
                const float s      = static_cast<float>(Row) / static_cast<float>(CapRows - 1u);
                const float θ      = τ * static_cast<float>(Column) / static_cast<float>(CapCols);
                const float Dome   = s < 0.72f ? Blend(0.92f, 1.0f, std::sin(π * 0.5f * s / 0.72f)) : std::sqrt(std::max(0.06f, 1.0f - std::pow((s - 0.72f) / 0.29f, 2.0f)));
                const float Bump   = 1.0f + 0.04f * EvaluateLatticeNoise({ std::cos(θ) * 5.0f, std::sin(θ) * 5.0f, s * 6.0f }, 51u);
                return { Tip.Position + Tip.Heading * (CapH * (0.04f + 0.96f * s)) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * (CapR * Dome * Bump), Shade(Stem.WoolPigment, 0.90f + 0.16f * Bump), TissueCategory::Wool, {} };
            });
            GrowthRandom CapStream = Stream.Derive(500u);
            for (uint32_t Index = 0u; Index < Blooms + Pods; ++Index)
            {
                const bool     Podded = Index >= Blooms;
                const uint32_t Row    = std::max(1u, CapRows - 4u + (Index % 2u));
                const Port     Site   = Skin.Open(Cap, Row, 1u, static_cast<int32_t>(Index * CapCols / std::max(Blooms + Pods, 1u)), 1u, Tip.Heading);
                if (Site.Loop.empty()) continue;
                const Axis3D Aim  = NormalizeAxis(Site.Seat.Heading * 0.55f + Tip.Heading * 0.85f, Tip.Heading);
                const Carriage Seat { Site.Seat.Position, Aim, NormalizeAxis(RejectFrom(Tip.Facing, Aim), SelectPerpendicular(Aim)) };
                if (Podded)
                {
                    GrowFruit(Skin, Site.Loop, Seat, Plan.Fruit, CapStream.Derive(20u + Index));
                    if (Index == Blooms) Skin.Remark(FeatureCategory::Fruit, Seat.Position + Aim * (Plan.Fruit.Length * 0.5f), NormalizeAxis(Site.Seat.Heading + Tip.Heading * 0.4f, Aim), CapR * 1.9f);
                }
                else
                {
                    GrowFlower(Skin, Site.Loop, Seat, Plan.Flower, CapStream.Derive(20u + Index), 1.0f, 1.0f);
                    if (Index == 0u) Skin.Remark(FeatureCategory::Flower, Seat.Position + Aim * Plan.Flower.TubeLength, NormalizeAxis(Site.Seat.Heading + Tip.Heading * 0.5f, Aim), CapR * 1.8f);
                }
            }
            const uint32_t Bristles = Skin.Refine(static_cast<float>(Stem.CephaliumBristles), 24u);
            for (uint32_t Index = 0u; Index < Bristles; ++Index)
            {
                const uint32_t Row  = 1u + (Index * (CapRows - 2u)) / Bristles;
                const Port     Site = Skin.Open(Cap, Row, 1u, static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(CapCols)), 1u, Tip.Heading);
                if (Site.Loop.empty()) continue;
                ThornShape Bristle = Stem.CephaliumBristle;
                GrowThorn(Skin, Site.Loop, Site.Seat.Position, NormalizeAxis(Site.Seat.Heading + Tip.Heading * 0.35f, Site.Seat.Heading), Tip.Heading, Bristle, CapStream);
            }
            Skin.SealFan(Skin.Summit(Cap), { Tip.Position + Tip.Heading * (CapH * 1.02f), Stem.WoolPigment, TissueCategory::Wool, {} });
            Skin.Enclose(Cap);
            Skin.Enclose(Pillar.Skin);
        }
        else
        {
            FinishBody(Skin, Pillar, Stem);
        }
        if (StemIndex < 3u)
        {
            const uint32_t Row = static_cast<uint32_t>(0.62f * static_cast<float>(Pillar.Skin.Rows));
            const Axis3D   Out = Plan.Creeping ? NormalizeAxis(SkywardAxis + Pillar.Rings[Row].QuerySide() * 0.5f, SkywardAxis) : (Stems > 1u ? Outward : Axis3D { 0.80f, -0.60f, 0.0f });
            Skin.Remark(FeatureCategory::Thorn, Pillar.Rings[Row].Position + Out * (Pillar.Radii[Row] * 0.96f), NormalizeAxis(Out + SkywardAxis * 0.25f, Out), std::max(Shape.Spacing * 2.2f, Plan.Areole.Main.Length * 1.3f));
            const uint32_t Foot = std::min(Pillar.Skin.Rows / 12u + 1u, Pillar.Skin.Rows - 1u);
            if (Plan.Arms == 0u) Skin.Remark(FeatureCategory::Junction, Pillar.Rings[Foot].Position + Out * (Pillar.Radii[Foot] * 0.8f), NormalizeAxis(Out + SkywardAxis * 0.35f, Out), Stem.Radius * 1.1f);
        }
    }
    if (Stems > 1u) FinishCrown(Skin, Stock);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         OPUNTIA
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct PadBudget
{
    uint32_t Flowers = 0u;
    uint32_t Fruits  = 0u;
};

void GrowPad(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const PaddlePlan& Plan, uint32_t Tier, float Scale, PadBudget& Budget, const GrowthSettings& Settings, GrowthRandom Random)
{
    const uint32_t Across    = Skin.Fineness > 1.3f ? 6u : 4u; // [cnt] - Columns per areole
    const uint32_t FaceSpan  = Plan.AreolesAcross * Across;
    const uint32_t Columns   = 2u * FaceSpan;
    const uint32_t TierSpan  = Skin.Fineness > 1.3f ? 5u : 3u;
    const uint32_t AreoleRows = static_cast<uint32_t>(static_cast<float>(Plan.AreolesAcross) * 1.9f * Plan.PadLength / Plan.PadWidth + 0.5f);
    const uint32_t Rows      = AreoleRows * TierSpan + 2u;
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Length    = Plan.PadLength * Scale;
    const float    Half      = 0.5f * Plan.PadWidth * Scale;
    const float    Depth     = Plan.PadDepth * Scale * (1.0f - 0.45f * Settings.Drought) * (Tier == 0u ? 0.72f : 1.0f);
    const float    Bend      = 0.35f * Random.NextSigned();
    const float    Old       = static_cast<float>(Tier) / static_cast<float>(std::max(Plan.Tiers, 1u));
    const Axis3D   Tone      = Tier == 0u ? Blend(Plan.Pigment, Plan.YoungPigment, 0.55f) : Plan.Pigment;
    const float    Brightness = 1.0f + 0.10f * Random.NextSigned();
    std::vector<Carriage> Path(Rows);
    Carriage Cursor = Start;
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        Path[Row] = Cursor;
        const Axis3D Side = Cursor.QuerySide();
        Cursor.Position = Cursor.Position + Cursor.Heading * (Length / static_cast<float>(Rows));
        Cursor.Heading  = RotateAround(Cursor.Heading, Side, Bend / static_cast<float>(Rows));
        Cursor.Facing   = RotateAround(Cursor.Facing, Side, Bend / static_cast<float>(Rows));
    }
    const auto MeasureHalf = [&](float s)
    {
        return s < Plan.Shoulder ? Half * Blend(0.20f, 1.0f, std::pow(std::sin(π * 0.5f * s / Plan.Shoulder), 0.85f)) : Half * std::sqrt(std::max(0.0f, 1.0f - std::pow((s - Plan.Shoulder) / (1.0f - Plan.Shoulder), 2.3f)));
    };
    Lattice Pad = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s     = (static_cast<float>(Row) + 0.15f) / static_cast<float>(Rows);
        const bool  Upper = Column <= FaceSpan;
        const float a     = static_cast<float>(Upper ? Column : Columns - Column) / static_cast<float>(FaceSpan);
        const float x     = Blend(1.0f - 2.0f * a, std::cos(π * a), 0.62f);
        const float Wide  = MeasureHalf(s);
        const float Thick = std::min(Depth, Wide * 1.6f) * Blend(1.35f, 1.0f, EvaluateRamp(0.0f, 0.35f, s)) * Blend(1.0f, 0.75f, EvaluateRamp(0.7f, 1.0f, s));
        // Each areole sits on a low swelling
        const float Tiered = (static_cast<float>(Row) - 1.0f) / static_cast<float>(TierSpan);
        const float Shift  = (static_cast<int32_t>(std::floor(Tiered)) & 1) != 0 ? 0.5f : 0.0f;
        const float Cell   = static_cast<float>(Column) / static_cast<float>(Across) - Shift;
        const float Bump   = std::max(0.0f, 1.0f - 2.2f * std::hypot(Cell - std::round(Cell), Tiered - std::floor(Tiered) - 0.5f));
        const float Rise   = 0.5f * Thick * std::pow(std::max(0.0f, 1.0f - std::pow(std::abs(x), 2.8f)), 0.5f) + 0.05f * Depth * Bump;
        const Carriage& Seat = Path[Row];
        const Axis3D Position = Seat.Position + Seat.QuerySide() * (x * Wide) + Seat.Facing * (Upper ? Rise : -Rise);
        const float  Grain    = EvaluateLatticeNoise(Position * (7.0f / Plan.PadWidth), NoiseSeed);
        Axis3D       Pigment  = Blend(Tone, Plan.EdgePigment, 0.6f * EvaluateRamp(0.82f, 1.0f, std::abs(x)));
        const float  Cork     = Old > 0.0f ? EvaluateRamp(0.55f * Old + 0.12f * Grain, 0.0f, s) * Old : 0.0f;
        Pigment = Blend(Pigment, Plan.CorkPigment, 0.85f * Cork);
        return { Position, Shade(Pigment, Brightness * (1.0f + 0.10f * Grain)), Cork > 0.6f ? TissueCategory::Bark : TissueCategory::Epidermis, {} };
    });

    // Upper rim: new pads, flowers and fruit
    const auto OpenRim = [&](float s, bool Left, uint32_t Wide) -> Port
    {
        const uint32_t Row    = std::min(static_cast<uint32_t>(s * static_cast<float>(Rows)), Rows - 3u);
        const int32_t  Column = static_cast<int32_t>(Left ? FaceSpan : 0u) - static_cast<int32_t>(Wide);
        return Skin.Open(Pad, Row, std::min(2u * Wide, Rows - 2u - Row), Column, 2u * Wide, Path[Row].Heading);
    };
    const auto Face = [&](const Port& Opening, float Lift) -> Carriage
    {
        const Axis3D Heading = NormalizeAxis(RejectFrom(Opening.Seat.Heading, Start.Facing) + SkywardAxis * Lift, SkywardAxis);
        const Axis3D Turned  = RotateAround(Path[Rows / 2u].Facing, Heading, 0.75f * Random.NextSigned());
        return { Opening.Seat.Position, Heading, NormalizeAxis(RejectFrom(Turned, Heading), SelectPerpendicular(Heading)) };
    };
    if (Tier > 0u)
    {
        const uint32_t Count = std::max(1u, Plan.PadsPerPad - (Random.NextChance(0.4f) ? 1u : 0u));
        for (uint32_t Index = 0u; Index < Count; ++Index)
        {
            const float Place   = Blend(0.93f, 0.66f, static_cast<float>(Index / 2u) / 1.6f) + 0.02f * Random.NextSigned();
            const Port  Opening = OpenRim(Place, (Index & 1u) != 0u, 1u);
            if (Opening.Loop.empty()) continue;
            GrowPad(Skin, Opening.Loop, Face(Opening, 0.45f), Plan, Tier - 1u, Scale * Random.NextBetween(0.82f, 1.02f), Budget, Settings, Random.Derive(20u + Index));
            if (Index == 0u) Skin.Remark(FeatureCategory::Junction, Opening.Seat.Position, NormalizeAxis(Path[Rows / 2u].Facing + SkywardAxis * 0.2f, SkywardAxis), Length * 0.30f);
        }
    }
    else
    {
        for (uint32_t Index = 0u; Index < 6u; ++Index)
        {
            const Port Opening = (Budget.Flowers + Budget.Fruits > 0u && Random.NextChance(0.24f)) ? OpenRim(Blend(0.94f, 0.60f, static_cast<float>(Index / 2u) / 2.4f), (Index & 1u) != 0u, 1u) : Port {};
            if (Opening.Loop.empty()) continue;
            const Carriage Seat   = Face(Opening, 0.35f);
            const bool     Podded = Budget.Flowers == 0u || (Budget.Fruits > 0u && Random.NextChance(0.5f));
            if (Podded)
            {
                --Budget.Fruits;
                GrowFruit(Skin, Opening.Loop, Seat, Plan.Fruit, Random.Derive(40u + Index));
                Skin.Remark(FeatureCategory::Fruit, Seat.Position + Seat.Heading * (0.5f * Plan.Fruit.Length), NormalizeAxis(Seat.Facing + SkywardAxis * 0.3f, SkywardAxis), Plan.Fruit.Length * 1.7f);
            }
            else
            {
                --Budget.Flowers;
                GrowFlower(Skin, Opening.Loop, Seat, Plan.Flower, Random.Derive(40u + Index), Random.NextBetween(0.88f, 1.06f), Random.NextChance(0.75f) ? 1.0f : 0.15f);
                Skin.Remark(FeatureCategory::Flower, Seat.Position + Seat.Heading * Plan.Flower.TubeLength, NormalizeAxis(Seat.Heading + Seat.Facing * 0.8f, Seat.Heading), Plan.Flower.Petal.Length * 1.8f);
            }
        }
    }

    // Areoles in staggered rows on both faces and around the rim
    for (uint32_t AreoleRow = 0u; AreoleRow < AreoleRows; ++AreoleRow)
    {
        const uint32_t Row   = 1u + AreoleRow * TierSpan + (TierSpan - 1u) / 2u;
        const float    s     = static_cast<float>(Row) / static_cast<float>(Rows);
        const float    Wide  = MeasureHalf(s) / Half;
        const uint32_t Shift = (AreoleRow & 1u) != 0u ? Across / 2u : 0u;
        if (Wide < 0.34f) continue;
        for (uint32_t Index = 0u; Index < 2u * Plan.AreolesAcross; ++Index)
        {
            if (Wide < 0.62f && ((Index + AreoleRow) & 1u) != 0u) continue;
            const Port Opening = Skin.Open(Pad, Row, 1u, static_cast<int32_t>(Index * Across + Shift) - 1, 2u, Path[Row].Heading);
            if (Opening.Loop.empty()) continue;
            AreoleShape Spined = Plan.Areole;
            if (!Random.NextChance(Plan.SpineShare * Blend(0.45f, 1.0f, EvaluateRamp(0.15f, 0.5f, s)))) { Spined.Principal = false; Spined.Centrals = 0u; }
            GrowAreole(Skin, Opening, Spined, Path[Row].Heading, Random.NextBetween(0.8f, 1.1f), Random);
        }
    }
    const Carriage& Tip = Path[Rows - 1u];
    Skin.SealFan(Skin.Summit(Pad), { Tip.Position + Tip.Heading * (Length * 0.55f / static_cast<float>(Rows)), Shade(Tone, Brightness), TissueCategory::Epidermis, {} });
    Skin.Enclose(Pad);
    if (Tier < 2u) Skin.Remark(FeatureCategory::Thorn, Path[Rows / 2u].Position, NormalizeAxis(Path[Rows / 2u].Facing + SkywardAxis * 0.25f, SkywardAxis), Half * 0.8f);
}

} // namespace

void GrowOpuntia(ContiguousSurface& Skin, const GrowthSettings& Settings, const PaddlePlan& Plan, GrowthRandom Random)
{
    Crown Stock = GrowCrown(Skin, { 0.0f, 0.0f, -0.02f }, Plan.StandRadius, 0.018f, Skin.Refine(9.0f, 7u), Skin.Refine(40.0f, 28u), Plan.CorkPigment, TissueCategory::Bark, Random.Derive(1u));
    GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));
    const uint32_t Tiers  = std::max(1u, static_cast<uint32_t>(static_cast<float>(Plan.Tiers) * Blend(0.4f, 1.0f, Settings.Maturity) + 0.5f));
    PadBudget      Budget { static_cast<uint32_t>(static_cast<float>(Plan.Flowers) * Settings.Flowering), static_cast<uint32_t>(static_cast<float>(Plan.Fruits) * Settings.Flowering) };
    for (uint32_t Index = 0u; Index < Plan.BasePads; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(10u + Index);
        const float  Azimuth = τ * (static_cast<float>(Index) + 0.3f * Stream.NextUnit()) / static_cast<float>(Plan.BasePads);
        const Port   Opening = OpenCrown(Skin, Stock, Plan.BasePads > 1u ? 0.62f : 0.1f, Azimuth, Plan.PadWidth * 0.10f);
        if (Opening.Loop.empty()) continue;
        const float  Lean    = Plan.Splay * Stream.NextBetween(0.6f, 1.2f);
        const Axis3D Heading = NormalizeAxis(SkywardAxis * std::cos(Lean) + FormulatePlanar(Azimuth) * std::sin(Lean), SkywardAxis);
        GrowPad(Skin, Opening.Loop, { Opening.Seat.Position, Heading, NormalizeAxis(RejectFrom(FormulatePlanar(Azimuth + 0.8f * Stream.NextSigned()) * -1.0f, Heading), SelectPerpendicular(Heading)) }, Plan, Tiers - 1u, Stream.NextBetween(0.92f, 1.08f), Budget, Settings, Stream);
    }
    FinishCrown(Skin, Stock);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      LIVING STONES
//------------------------------------------------------------------------------------------------------------------------

void GrowLivingStone(ContiguousSurface& Skin, const GrowthSettings& Settings, const StonePlan& Plan, GrowthRandom Random)
{
    Crown Stock = GrowCrown(Skin, { 0.0f, 0.0f, -Plan.Height * 0.62f }, Plan.StandRadius, 0.002f, 12u, 40u, Plan.FlankPigment, TissueCategory::Bark, Random.Derive(1u));
    GrowRoots(Skin, Skin.Footing(Stock.Skin), Stock.Centre, Stock.Radius, Plan.Root, Random.Derive(2u));
    const uint32_t Heads = std::max(1u, static_cast<uint32_t>(static_cast<float>(Plan.Heads) * Blend(0.3f, 1.0f, Settings.Maturity) + 0.5f));
    uint32_t       Buds  = static_cast<uint32_t>(static_cast<float>(Plan.Flowers) * Settings.Flowering + 0.5f);
    for (uint32_t HeadIndex = 0u; HeadIndex < Heads; ++HeadIndex)
    {
        GrowthRandom Stream     = Random.Derive(10u + HeadIndex);
        const float  Remoteness = HeadIndex == 0u ? 0.08f : 0.90f;
        const float  Azimuth    = τ * static_cast<float>(HeadIndex) / static_cast<float>(std::max(Heads - 1u, 1u)) + 0.15f * Stream.NextSigned();
        const Port   Opening    = OpenCrown(Skin, Stock, Remoteness, Azimuth, Plan.Radius * 0.26f);
        if (Opening.Loop.empty()) continue;
        const Axis3D   Outward   = FormulatePlanar(Azimuth);
        const Axis3D   Heading   = NormalizeAxis(SkywardAxis + Outward * (Remoteness * 0.34f), SkywardAxis);
        const Axis3D   Facing    = NormalizeAxis(RejectFrom(FormulatePlanar(Stream.NextUnit() * τ), Heading), SelectPerpendicular(Heading));
        const Axis3D   Side      = EvaluateCross(Facing, Heading);
        const float    Radius    = Plan.Radius * Stream.NextBetween(0.85f, 1.12f);
        const float    Height    = Plan.Height * Stream.NextBetween(0.92f, 1.08f);
        const uint32_t Columns   = 4u * Skin.Refine(16.0f, 10u);
        const uint32_t FlankRows = Skin.Refine(14.0f, 8u);
        const uint32_t NoiseSeed = Stream.NextBits();
        const Axis3D   Foot      = Opening.Seat.Position;
        const auto     Girdle    = [&](float θ) { return Side * (Radius * 1.12f * std::cos(θ)) + Facing * (Radius * 0.92f * std::sin(θ)); };
        const auto     Tone      = [&](Axis3D Position, float Inward) -> Axis3D
        {
            const float Island = 0.5f + 0.5f * EvaluateLatticeNoise(Position * (3.6f / Radius), NoiseSeed) + 0.22f * EvaluateLatticeNoise(Position * (9.0f / Radius), NoiseSeed + 1u);
            const Axis3D Face  = Blend(Plan.FacePigment, Plan.WindowPigment, EvaluateRamp(0.62f - 0.4f * Plan.WindowShare, 0.70f - 0.4f * Plan.WindowShare, Island));
            return Blend(Blend(Plan.FlankPigment, Plan.FacePigment, 0.3f), Face, EvaluateRamp(0.10f, 0.32f, Inward));
        };
        Lattice Flank = Skin.Extend(Opening.Loop, FlankRows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float s     = static_cast<float>(Row) / static_cast<float>(FlankRows - 1u);
            const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Columns);
            const float Girth = Blend(0.30f, 1.0f, std::pow(std::sin(π * 0.5f * s), 0.75f));
            const float Pinch = 1.0f - 0.10f * EvaluateRamp(0.6f, 1.0f, s) * std::pow(std::abs(std::cos(θ)), 12.0f); // 📝 The fissure ends dent the flank
            const Axis3D Position = Foot + Heading * (Height * Blend(0.03f, 0.93f, s)) + Girdle(θ) * (Girth * Pinch);
            return { Position, Shade(Plan.FlankPigment, 0.85f + 0.25f * s + 0.10f * EvaluateLatticeNoise(Position * 900.0f, NoiseSeed)), TissueCategory::Epidermis, {} };
        });
        Skin.Enclose(Flank);

        // Fissure: two chains of vertices sink between the leaves and split the upper loop into three
        const Rim      Upper  = Skin.Summit(Flank);
        const uint32_t Links  = Columns / 2u - 3u;
        const auto     Chain  = [&](float Offset, bool Reversed)
        {
            std::vector<uint32_t> Entries {};
            for (uint32_t Index = 0u; Index < Links; ++Index)
            {
                const float t = (static_cast<float>(Index) + 1.0f) / static_cast<float>(Links + 1u);
                const float x = Blend(0.96f, -0.96f, t) * (Reversed ? -1.0f : 1.0f);
                const float Sink = 0.30f * Height * std::sqrt(std::max(0.0f, 1.0f - x * x));
                Entries.push_back(Skin.Append({ Foot + Heading * (Height * 0.93f - Sink) + Side * (Radius * 1.02f * x) + Facing * (Radius * Offset), Shade(Plan.FlankPigment, 0.55f), TissueCategory::Epidermis, {} }));
            }
            return Entries;
        };
        const std::vector<uint32_t> Front = Chain(0.05f, false);
        const std::vector<uint32_t> Rear  = Chain(-0.05f, true);
        const auto [FrontLeaf, Remainder] = Skin.Cleave(Upper, 1u, Columns / 2u - 1u, Front);
        const auto [RearLeaf, Fissure]    = Skin.Cleave(Remainder, 2u, Columns / 2u, Rear);

        for (const Rim* Leaf : { &FrontLeaf, &RearLeaf })
        {
            const float    Sign     = Leaf == &FrontLeaf ? 1.0f : -1.0f;
            const uint32_t FaceRows = Skin.Refine(15.0f, 8u);
            const uint32_t Corners  = static_cast<uint32_t>(Leaf->size());
            const Axis3D   Middle   = Foot + Heading * (Height * 0.97f) + Facing * (Sign * Radius * 0.46f);
            std::vector<Axis3D> Edge(Corners);
            for (uint32_t Corner = 0u; Corner < Corners; ++Corner) Edge[Corner] = Skin.Vertices[(*Leaf)[Corner]].Position;
            Lattice Face = Skin.Extend(*Leaf, FaceRows, Corners, [&](uint32_t Row, uint32_t Column) -> SkinVertex
            {
                const float  Inward = (static_cast<float>(Row) + 1.0f) / static_cast<float>(FaceRows + 1u);
                const float  Curved = 1.0f - std::pow(1.0f - Inward, 1.7f);
                const Axis3D Level  = Blend(Edge[Column], Middle, Inward);
                const float  Below  = EvaluateDot(Middle - Edge[Column], Heading);
                const Axis3D Flat   = Edge[Column] + RejectFrom(Middle - Edge[Column], Heading) * std::pow(Inward, 1.15f);
                Axis3D Position = Flat + Heading * (Below * std::pow(Curved, 0.55f) + 0.05f * Radius * std::sin(π * 0.5f * Inward));
                const Axis3D Pigment = Tone(Position, Inward);
                Position = Position - Heading * (0.012f * Radius * EvaluateLatticeNoise(Level * (3.6f / Radius), NoiseSeed)); // 📝 Windows lie a little deeper than the islands
                return { Position, Pigment, TissueCategory::Epidermis, {} };
            });
            const Axis3D Top = Middle + Heading * (0.05f * Radius);
            Skin.SealFan(Skin.Summit(Face), { Top, Tone(Top, 1.0f), TissueCategory::Epidermis, {} });
            Skin.Enclose(Face);
        }
        if (Buds > 0u && (HeadIndex % 2u) == 0u)
        {
            --Buds;
            const Axis3D Seat = Foot + Heading * (Height * 0.78f);
            GrowFlower(Skin, Fissure, { Seat, Heading, Facing }, Plan.Flower, Stream.Derive(5u), 1.0f, 1.0f);
            Skin.Remark(FeatureCategory::Flower, Seat + Heading * Plan.Flower.TubeLength, NormalizeAxis(Heading + Facing * 0.7f, Heading), Plan.Flower.Petal.Length * 1.5f);
        }
        else Skin.SealFlat(Fissure);
        Skin.Remark(FeatureCategory::Leaf, Foot + Heading * Height, NormalizeAxis(Heading + Outward * 0.4f, Heading), Radius * 1.7f);
        if (HeadIndex == 1u) Skin.Remark(FeatureCategory::Junction, Foot + Heading * (Height * 0.5f), NormalizeAxis(Outward + SkywardAxis * 0.4f, Outward), Radius * 2.0f);
    }
    FinishCrown(Skin, Stock);
}

} // namespace Frontier::GeometrySpace::Contiguous
