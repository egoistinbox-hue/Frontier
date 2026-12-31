/*============================================================================================================================================
                                                           PLANTAINGROWTH.CPP
============================================================================================================================================*/
// 🧩 The column, its corm and every sucker share one lattice; petioles, hands and cord roots replace cells of it

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/PlantainGrowth.h"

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

[[nodiscard]] Axis3D Shade(Axis3D Pigment, float Share) noexcept
{
    return { Saturate(Pigment.X * Share), Saturate(Pigment.Y * Share), Saturate(Pigment.Z * Share) };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         BLADE
//------------------------------------------------------------------------------------------------------------------------

// Petiole and midrib are one gutter-shaped tube. The lamina leaves its flanks in panels; a tear is simply the place where two panels part.
void GrowPlantainLeaf(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const PlantainPlan& Plan, float Scale, float Age, float Width, bool Dead, GrowthRandom Random)
{
    const uint32_t PetioleRows = Skin.Refine(14.0f, 8u);
    const uint32_t Stations    = Skin.Refine(92.0f, 36u);
    const uint32_t Rows        = PetioleRows + Stations;
    constexpr uint32_t Columns = 14u;
    const float    Petiole     = Plan.PetioleLength * Scale;
    const float    Length      = Plan.BladeLength * Scale;
    const float    Half        = 0.5f * Plan.BladeWidth * Scale * Width;
    const float    FootGirth   = Plan.TopRadius * 0.52f * Scale;
    const uint32_t NoiseSeed   = Random.NextBits();
    const float    Fall        = (Dead ? 2.2f : Plan.Fall * Blend(0.25f, 1.15f, Age)) * Random.NextBetween(0.85f, 1.15f);
    const float    Brightness  = 1.0f + 0.09f * Random.NextSigned();
    const Axis3D   Straw       { 0.31f, 0.20f, 0.095f };
    const Axis3D   Lamina      = Dead ? Straw : Blend(Plan.YoungPigment, Plan.LaminaPigment, EvaluateRamp(0.0f, 0.45f, Age));
    const Axis3D   Underside   = Dead ? Straw * 0.9f : Blend(Plan.UndersidePigment, Lamina, 0.25f);
    const Axis3D   RibTone     = Dead ? Straw * 0.8f : Plan.RibPigment;

    std::vector<Carriage> Path(Rows + 1u);
    std::vector<float>    Along(Rows + 1u); // Negative on the petiole, 0-1 on the blade
    Carriage Cursor = Start;
    const float Swing = 0.10f * Random.NextSigned();
    for (uint32_t Row = 0u; Row <= Rows; ++Row)
    {
        const bool  Stalk = Row < PetioleRows;
        const float Step  = Stalk ? Petiole / static_cast<float>(PetioleRows) : Length / static_cast<float>(Stations);
        const float a     = Stalk ? static_cast<float>(Row) / static_cast<float>(PetioleRows) - 1.0f : static_cast<float>(Row - PetioleRows) / static_cast<float>(Stations);
        Along[Row] = a;
        Path[Row]  = Cursor;
        Cursor.Position = Cursor.Position + Cursor.Heading * Step;
        const float Rate = Stalk ? 0.10f * Fall / static_cast<float>(PetioleRows) : 0.90f * Fall * (0.5f + 1.1f * a) / static_cast<float>(Stations);
        Cursor.Heading = SteerToward(Cursor.Heading, { 0.0f, 0.0f, -1.0f }, Rate);
        Cursor.Heading = NormalizeAxis(Cursor.Heading + Cursor.QuerySide() * (Swing / static_cast<float>(Rows)), Cursor.Heading);
        Cursor.Facing  = CarryFacing(Cursor.Facing, Cursor.Heading);
    }
    const auto MeasureRib = [&](float a) { return a < 0.0f ? Blend(FootGirth * 0.62f, FootGirth, std::pow(-a, 0.8f)) : FootGirth * Blend(0.62f, 0.07f, std::pow(a, 0.75f)); };

    // Columns 0 and 7 are the flanks. Shifted by half a cell, the flank cells 13→0 and 6→7 face sideways.
    const auto Place = [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float θ      = τ * (static_cast<float>(Column) + 0.5f) / static_cast<float>(Columns);
        const float a      = Along[Row];
        const float Girth  = MeasureRib(a);
        const float Up     = std::sin(θ);
        const float Gutter = a < 0.0f ? 0.72f : Blend(0.72f, 0.30f, a);
        const float Height = Up > 0.0f ? Up * (1.0f - Gutter * std::pow(Up, 1.5f) * 1.3f) : Up * 1.05f;
        const Carriage& Seat = Path[Row];
        const Axis3D Position = Seat.Position + Seat.QuerySide() * (Girth * std::cos(θ) * 1.08f) + Seat.Facing * (Girth * Height);
        const float  Grain    = EvaluateLatticeNoise(Position * 45.0f, NoiseSeed);
        const Axis3D Pigment  = a < 0.0f ? Blend(RibTone, Dead ? Straw : Plan.SheathPigment, -a * 0.7f) : RibTone;
        return { Position, Shade(Pigment, Brightness * (1.0f + 0.12f * Grain) * (Up > 0.5f ? 0.88f : 1.0f)), TissueCategory::Epidermis, {}, 0.0f };
    };
    Lattice Rib = Skin.Extend(Foot, Rows, Columns, Place);

    const float Raised = Dead ? -1.0f : Blend(0.62f, -0.30f, Age); // [rad] - Young blades stand in a V, old ones hang from the midrib
    const auto MeasureHalf = [&](float a)
    {
        const float Shoulder = std::pow(std::sin(π * 0.5f * std::min(1.0f, a / 0.13f)), 0.55f);
        const float Point    = a > 0.55f ? std::pow(std::max(0.0f, 1.0f - std::pow((a - 0.55f) / 0.45f, 2.6f)), 0.60f) : 1.0f;
        return Half * std::max(0.02f, Shoulder * Point * Blend(0.94f, 1.04f, std::sin(π * std::min(a * 1.2f, 1.0f))));
    };
    for (uint32_t Flank = 0u; Flank < 2u; ++Flank)
    {
        const float    Sign   = Flank == 0u ? 1.0f : -1.0f;
        const uint32_t Column = Flank == 0u ? Columns - 1u : Columns / 2u - 1u;
        uint32_t       First  = PetioleRows;
        uint32_t       PanelIndex = 0u;
        const uint32_t Final  = Rows - 1u;
        while (First < Final)
        {
            GrowthRandom   Stream   = Random.Derive(100u + Flank * 512u + PanelIndex++);
            const float    Spread   = Plan.PanelWidth * Scale * (Age < 0.16f ? 30.0f : Blend(2.6f, 0.55f, std::pow(Stream.NextUnit(), 0.6f)) * (Dead ? 0.55f : Blend(1.5f, 0.85f, Age)));
            uint32_t       Count    = std::max(2u, static_cast<uint32_t>(Spread / (Length / static_cast<float>(Stations))));
            if (Final - First < Count + 3u) Count = Final - First;
            const Port     Opening  = Skin.Open(Rib, First, Count, static_cast<int32_t>(Column), 1u, SkywardAxis);
            const uint32_t FirstRow = First;
            First += Count;
            if (Opening.Loop.empty()) continue;
            const uint32_t Outward   = Skin.Refine(9.0f, 5u);
            const uint32_t Ring      = 2u * Count + 2u;
            const bool     Whole     = Age < 0.16f;
            const float    Slack     = Whole ? 0.0f : Stream.NextBetween(0.02f, 0.16f) + (Dead ? 0.15f : 0.0f);
            const float    Hang      = Whole ? 0.0f : (0.30f * Stream.NextSigned() - 0.20f * Age) * Blend(0.6f, 1.5f, Age);
            const float    Turn      = Whole ? 0.0f : 0.40f * Stream.NextSigned();
            const float    Dryness   = Stream.NextUnit() * (0.35f + 0.65f * Age);
            const float    Middle    = 0.5f * (Along[FirstRow] + Along[FirstRow + Count]);
            const float    Phase     = Stream.NextUnit() * τ;
            const auto Point = [&](uint32_t Step, uint32_t Corner) -> SkinVertex
            {
                const bool     SecondFace = Corner >= 1u && Corner <= Count + 1u;
                const uint32_t Station    = SecondFace ? Corner - 1u : (Corner == 0u ? 0u : Ring - Corner);
                const bool     Upper      = SecondFace == (Sign > 0.0f);
                const uint32_t Row        = FirstRow + Station;
                const float    u          = std::pow(static_cast<float>(Step + 1u) / static_cast<float>(Outward), 0.92f);
                const float    a          = Along[Row];
                const float    Reach      = MeasureHalf(a) * u;
                const Carriage& Seat      = Path[Row];
                const Axis3D   Side       = Seat.QuerySide() * Sign;
                const float    Bow        = Raised + Hang * u - 0.42f * u * Blend(0.6f, 1.2f, Age);
                const float    Local      = (a - Middle) * Length;
                const float    Ripple     = (0.0045f * std::sin(a * 74.0f + Phase) + 0.010f * std::sin(a * 17.0f + 0.6f * Phase)) * EvaluateRamp(0.0f, 0.5f, u) * (Dead ? 2.4f : 1.0f);
                const float    Shift      = 0.10f * Half * u - Local * Slack * std::pow(u, 1.3f); // 📝 Lateral veins lean toward the tip; panels shrink away from each other
                Axis3D Position = Seat.Position + Side * (MeasureRib(a) * 1.02f + Reach * std::cos(Bow)) + Seat.Facing * (Reach * std::sin(Bow) + Ripple + Local * Turn * u) + Seat.Heading * (Shift * std::cos(Turn * u));
                const float    Wall       = Blend(0.0040f, 0.00045f, EvaluateRamp(0.0f, 0.16f, u)) * std::max(Scale, 0.35f);
                const float    Vein       = 0.00055f * std::cos(a * Length / 0.0115f * τ * 0.25f);
                const Axis3D   Normal     = NormalizeAxis(Seat.Facing * std::cos(Bow) - Side * std::sin(Bow), Seat.Facing);
                Position = Position + Normal * ((Upper ? Wall : -Wall) + Vein);
                const float    Speck  = EvaluateLatticeNoise({ a * Length * 16.0f, u * 3.0f, Sign * 5.0f }, NoiseSeed + 2u);
                const float    Broad  = EvaluateLatticeNoise({ a * Length * 3.0f, u * 2.0f, Sign * 9.0f }, NoiseSeed + 3u);
                Axis3D         Pigment = Upper ? Lamina : Underside;
                Pigment = Blend(Pigment, Plan.YoungPigment, 0.22f * EvaluateRamp(0.12f, 0.0f, u) + 0.12f * Saturate(Speck));
                const float    Edge   = std::max(EvaluateRamp(0.90f - 0.16f * Dryness, 1.0f, u + 0.10f * Speck), 0.7f * EvaluateRamp(0.90f, 1.0f, a + 0.05f * Speck));
                Pigment = Blend(Pigment, Straw, Edge * Dryness * (Whole ? 0.2f : 0.95f));
                return { Position, Shade(Pigment, Brightness * (1.0f + 0.13f * Broad + 0.06f * Speck)), Dead ? TissueCategory::Papery : TissueCategory::Lamina, {}, a * Length / 0.0085f + 16.0f };
            };
            Lattice Panel = Skin.Extend(Opening.Loop, Outward, Ring, Point, true);
            Skin.Enclose(Panel);
            const uint32_t Edge = Panel.First + (Outward - 1u) * Ring;
            const auto Near = [&](uint32_t Station) { return Edge + Station + 1u; };
            const auto Far  = [&](uint32_t Station) { return Edge + (Station == 0u ? 0u : Ring - Station); };
            for (uint32_t Station = 0u; Station < Count; ++Station)
            {
                Skin.AppendTriangle(Near(Station), Near(Station + 1u), Far(Station + 1u));
                Skin.AppendTriangle(Near(Station), Far(Station + 1u), Far(Station));
            }
        }
    }
    Skin.SealFan(Skin.Summit(Rib), { Path[Rows].Position, RibTone, TissueCategory::Epidermis, {}, 0.0f });
    Skin.Enclose(Rib);
    if (!Dead && Age > 0.35f && Age < 0.62f && Scale > 0.8f)
    {
        const Carriage& Seat = Path[PetioleRows + Stations / 3u];
        Skin.Remark(FeatureCategory::Leaf, Seat.Position, NormalizeAxis(Seat.Facing + Seat.QuerySide() * 0.5f, Seat.Facing), 0.42f * Scale);
        Skin.Remark(FeatureCategory::Junction, Path[2u].Position, NormalizeAxis(Seat.QuerySide() + SkywardAxis * 0.15f + Path[0u].Heading * 0.2f, Seat.QuerySide()), 0.34f * Scale);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         BUNCH
//------------------------------------------------------------------------------------------------------------------------

void GrowBud(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Tip, const PlantainPlan& Plan, float Scale, GrowthRandom Random)
{
    const uint32_t Rows    = Skin.Refine(34.0f, 20u);
    const uint32_t Columns = 36u;
    const float    Length  = Plan.BudLength * Scale;
    const float    Radius  = Plan.BudRadius * Scale;
    Lattice Bud = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s      = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Swell  = Blend(0.38f, 1.0f, std::sin(π * 0.5f * std::min(1.0f, s / 0.30f))) * std::sqrt(std::max(0.02f, 1.0f - std::pow(std::max(0.0f, (s - 0.24f) / 0.77f), 1.8f)));
        const float Spiral = θ / τ * 2.0f + s * 2.6f; // 📝 Edges of the wrapped bracts run around the bud
        const float Saw    = Spiral - std::floor(Spiral);
        const float Girth  = Radius * Swell * (1.0f + 0.055f * (0.5f - Saw));
        const float Streak = EvaluateLatticeNoise({ std::cos(θ) * 14.0f, std::sin(θ) * 14.0f, s * 3.0f }, 77u);
        const Axis3D Pigment = Shade(Blend(Plan.BractPigment, Plan.BractTipPigment, EvaluateRamp(0.55f, 1.0f, s)), 1.0f + 0.22f * Streak - 0.35f * EvaluateRamp(0.93f, 1.0f, Saw));
        return { Tip.Position + Tip.Heading * (Length * Blend(0.01f, 1.0f, s)) + (Tip.QuerySide() * std::cos(θ) + Tip.Facing * std::sin(θ)) * Girth, Pigment, TissueCategory::Petal, {}, static_cast<float>(Column) * 1.5f + 1.0f };
    });
    // Lifted bracts with a double row of male flowers behind each
    for (uint32_t Index = 0u; Index < 2u; ++Index)
    {
        const int32_t Column  = static_cast<int32_t>(4u + Index * 17u);
        const uint32_t Row    = 2u + Index * 2u;
        const Port    Opening = Skin.Open(Bud, Row, 1u, Column, 10u, Tip.Heading * -1.0f);
        if (Opening.Loop.empty()) continue;
        const Axis3D Radial  = NormalizeAxis(RejectFrom(Opening.Seat.Position - Tip.Position, Tip.Heading), Tip.Facing);
        const float  Lift    = Index == 0u ? 1.15f : 0.55f;
        const Axis3D Heading = NormalizeAxis(Tip.Heading * std::cos(Lift) + Radial * std::sin(Lift), Radial);
        const Axis3D Facing  = NormalizeAxis(Tip.Heading * std::sin(Lift) - Radial * std::cos(Lift), Tip.Heading);
        BladeShape Bract { .Length = 0.80f * Length, .Width = 1.75f * Radius, .Thickness = 0.0022f * Scale, .FootWidth = 0.72f, .WidestPosition = 0.42f, .TipPower = 2.2f, .TipExponent = 0.55f, .Bend = -0.55f, .BendOnset = 1.6f, .Fold = 0.95f, .FoldTip = 0.6f, .Ribbing = 0.0003f, .VeinSpacing = 0.0042f, .Rows = 18u, .Columns = 22u, .Tissue = TissueCategory::Petal, .FootPigment = Shade(Plan.BractPigment, 1.25f), .Pigment = Plan.BractPigment, .TipPigment = Plan.BractTipPigment, .Variation = 0.14f };
        GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Bract, Random.Derive(3u + Index));
        for (uint32_t Flower = 0u; Flower < 10u; ++Flower)
        {
            const Port Site = Skin.Open(Bud, Row + 2u, 1u, Column + static_cast<int32_t>(Flower), 1u, Tip.Heading);
            if (Site.Loop.empty()) continue;
            FruitShape Tube { .Length = 0.040f * Scale, .Radius = 0.0042f * Scale, .FootRatio = 0.7f, .TipRatio = 0.55f, .Curve = 0.3f, .Ribs = 3u, .RibDepth = 0.2f, .BeakLength = 0.012f * Scale, .BeakRadius = 0.0014f * Scale, .Rows = 7u, .Columns = 9u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0xEFE4B8u), .Pigment = DecodePigment(0xF0E2B0u), .TipPigment = DecodePigment(0xE3A93Eu), .BeakPigment = DecodePigment(0xE0C070u) };
            const Axis3D Aim = NormalizeAxis(Site.Seat.Heading + Tip.Heading * (Index == 0u ? 0.35f : 1.3f), Site.Seat.Heading);
            GrowFruit(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(Tip.Heading, Aim) }, Tube, Random.Derive(20u + Index * 16u + Flower));
        }
    }
    Skin.SealFan(Skin.Summit(Bud), { Tip.Position + Tip.Heading * (Length * 1.025f), Plan.BractTipPigment, TissueCategory::Petal, {}, 1.0f });
    Skin.Enclose(Bud);
    Skin.Remark(FeatureCategory::Flower, Tip.Position + Tip.Heading * (0.45f * Length), NormalizeAxis(Tip.Facing * -0.2f + Axis3D { 0.6f, -0.7f, 0.05f }, { 1.0f, 0.0f, 0.0f }), Length * 0.95f);
}

void GrowBunch(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const PlantainPlan& Plan, float Scale, float Flowering, float Bearing, GrowthRandom Random)
{
    const Axis3D Outward = FormulatePlanar(Bearing);
    LimbShape Axis { .Length = Plan.PeduncleLength * Scale, .FootRadius = Plan.TopRadius * 0.62f * Scale, .TipRadius = Plan.TopRadius * 0.30f * Scale, .Taper = 0.6f, .Flare = 0.15f, .Wander = 0.10f, .Rise = 6.2f, .Pull = NormalizeAxis(Outward * 0.10f - SkywardAxis, { 0.0f, 0.0f, -1.0f }), .Relief = 0.02f, .ReliefSize = 0.02f, .Ringing = 0.05f, .RingSpacing = 0.030f, .Rows = 110u, .Columns = 36u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8FA650u), .TipPigment = DecodePigment(0x9AA15Au), .CrackPigment = DecodePigment(0x5C6A34u), .CrackShare = 0.3f };
    const float  Fineness = Skin.Fineness;
    Skin.Fineness = 1.0f; // 📝 Hands count cells, so the stalk keeps one resolution at every tier
    Limb Stalk = GrowLimb(Skin, Foot, { Start.Position, NormalizeAxis(Start.Heading + Outward * 0.45f, Start.Heading), CarryFacing(Outward * -1.0f, NormalizeAxis(Start.Heading + Outward * 0.45f, Start.Heading)) }, Axis, Random.Derive(1u));
    Skin.Fineness = Fineness;
    const uint32_t Rows  = Stalk.Skin.Rows;
    const uint32_t Hands = static_cast<uint32_t>(static_cast<float>(Plan.Hands) * Flowering + 0.5f);
    for (uint32_t HandIndex = 0u; HandIndex < Hands; ++HandIndex)
    {
        GrowthRandom   Stream = Random.Derive(20u + HandIndex);
        const float    Place  = Blend(0.50f, 0.83f, static_cast<float>(HandIndex) / static_cast<float>(std::max(Hands - 1u, 1u)));
        const uint32_t Row    = static_cast<uint32_t>(Place * static_cast<float>(Rows - 1u));
        const float    Taper  = Blend(1.0f, 0.66f, static_cast<float>(HandIndex) / static_cast<float>(std::max(Hands - 1u, 1u)));
        const int32_t  Turn   = static_cast<int32_t>(HandIndex * 15u) + static_cast<int32_t>(Stream.NextBits() % 3u);
        const Carriage& Ring  = Stalk.Path[Row];
        for (uint32_t Tier = 0u; Tier < 2u; ++Tier)
        {
            for (uint32_t Finger = 0u; Finger < Plan.FingersPerRow; ++Finger)
            {
                const Port Site = Skin.Open(Stalk.Skin, Row + Tier, 1u, Turn + static_cast<int32_t>(2u * Finger + Tier), 2u, SkywardAxis);
                if (Site.Loop.empty()) continue;
                const Axis3D Radial = NormalizeAxis(RejectFrom(Site.Seat.Position - Ring.Position, Ring.Heading), Ring.Facing);
                const float  Dip    = Tier == 0u ? 0.05f : 0.42f;
                const Axis3D Aim    = NormalizeAxis(Radial * std::cos(Dip) + Ring.Heading * std::sin(Dip), Radial);
                FruitShape Banana { .Length = Plan.FingerLength * Scale * Taper * Stream.NextBetween(0.93f, 1.06f), .Radius = Plan.FingerRadius * Scale * Blend(1.0f, Taper, 0.7f), .FootRatio = 0.42f, .TipRatio = 0.34f, .Curve = Tier == 0u ? 1.15f : 1.35f, .Ribs = 5u, .RibDepth = 0.13f, .BeakLength = 0.016f * Scale, .BeakRadius = 0.0042f * Scale, .Rows = 16u, .Columns = 15u, .FootPigment = Shade(Plan.FruitPigment, 0.85f), .Pigment = Plan.FruitPigment, .TipPigment = Shade(Plan.FruitPigment, 0.92f), .BeakPigment = DecodePigment(0x2C1E14u) };
                GrowFruit(Skin, Site.Loop, { Site.Seat.Position, Aim, CarryFacing(SkywardAxis, Aim) }, Banana, Stream.Derive(10u + Tier * 32u + Finger));
            }
        }
        if (HandIndex == 1u) Skin.Remark(FeatureCategory::Fruit, Ring.Position, { 0.68f, -0.72f, 0.08f }, 0.30f * Scale);
    }
    if (Plan.PersistentBracts)
    {
        const uint32_t First = Rows / 3u;
        for (uint32_t Index = 0u; Index < 46u; ++Index)
        {
            const uint32_t Row  = First + Index * (Rows - First - 3u) / 46u;
            const Port     Site = Skin.Open(Stalk.Skin, Row, 1u, static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * 36.0f), 9u, Stalk.Path[Row].Heading * -1.0f);
            if (Site.Loop.empty()) continue;
            const Carriage& Ring = Stalk.Path[Row];
            const Axis3D Radial  = NormalizeAxis(RejectFrom(Site.Seat.Position - Ring.Position, Ring.Heading), Ring.Facing);
            const float  Lift    = 0.62f;
            const Axis3D Heading = NormalizeAxis(Ring.Heading * std::cos(Lift) + Radial * std::sin(Lift), Radial);
            BladeShape Bract { .Length = 0.24f * Scale, .Width = 0.125f * Scale, .Thickness = 0.0024f * Scale, .FootWidth = 0.65f, .WidestPosition = 0.45f, .TipPower = 2.4f, .TipExponent = 0.6f, .Bend = -0.45f, .Fold = 0.75f, .FoldTip = 0.5f, .Ribbing = 0.0003f, .VeinSpacing = 0.006f, .Rows = 12u, .Columns = 16u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0x7F8F4Au), .Pigment = Plan.BractPigment, .TipPigment = Plan.BractTipPigment, .Variation = 0.2f };
            GrowBlade(Skin, Site.Loop, { Site.Seat.Position, Heading, NormalizeAxis(Ring.Heading * std::sin(Lift) - Radial * std::cos(Lift), Ring.Heading) }, Bract, Random.Derive(300u + Index));
        }
        Skin.Remark(FeatureCategory::Fruit, Stalk.Path[Rows * 2u / 3u].Position, { 0.68f, -0.72f, 0.05f }, 0.42f * Scale);
    }
    GrowBud(Skin, Skin.Summit(Stalk.Skin), Stalk.QueryTip(), Plan, Scale, Random.Derive(2u));
    Skin.Enclose(Stalk.Skin);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         COLUMN
//------------------------------------------------------------------------------------------------------------------------

struct Sheath
{
    float Azimuth = 0.0f; // [rad]
    float Upper   = 0.0f; // [m]   - Height at which the sheath becomes the leaf stalk
    float Tone    = 1.0f; // [-]
    bool  Living  = true;
};

// Foot is empty for the main stem, whose corm closes itself below; suckers continue the rhizome that feeds them.
void GrowPseudostem(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const PlantainPlan& Plan, float Scale, bool Bearing, uint32_t Suckers, const GrowthSettings& Settings, GrowthRandom Random)
{
    const bool     Main       = Foot.empty();
    const uint32_t Columns    = Skin.Refine(96.0f, 48u);
    const uint32_t CormRows   = Main ? 18u : 3u;
    const uint32_t ColumnRows = Skin.Refine(120.0f, 60u);
    const uint32_t Rows       = CormRows + ColumnRows;
    const float    Height     = Plan.StemHeight * Scale;
    const float    Girth      = Plan.FootRadius * Scale;
    const float    Crest      = Plan.TopRadius * Scale;
    const float    CormDepth  = 2.1f * Girth;
    const uint32_t NoiseSeed  = Random.NextBits();
    const uint32_t Leaves     = std::max(4u, static_cast<uint32_t>(static_cast<float>(Plan.Leaves) * (Main ? 1.0f : 0.65f)));
    const uint32_t Remnants   = Main ? 5u + Plan.DeadLeaves : 2u;
    const float    Lean       = 0.05f * Random.NextSigned();
    const Axis3D   Tilt       = FormulatePlanar(Random.NextUnit() * τ) * Lean;
    const float    Wall       = 0.0032f * Scale;

    std::vector<Sheath> Sheaths {};
    for (uint32_t Index = 0u; Index < Remnants + Leaves; ++Index)
    {
        Sheath Entry {};
        Entry.Living  = Index >= Remnants;
        Entry.Azimuth = static_cast<float>(Index) * Plan.Divergence + 0.25f * Random.NextSigned();
        const float Order = static_cast<float>(Index - (Entry.Living ? Remnants : 0u)) / static_cast<float>(Entry.Living ? Leaves : Remnants);
        Entry.Upper = Height * (Entry.Living ? Blend(0.80f, 0.985f, Order) : Blend(0.24f, 0.78f, Order));
        Entry.Tone  = Random.NextBetween(0.88f, 1.10f);
        Sheaths.push_back(Entry);
    }
    const auto MeasureHeight = [&](uint32_t Row)
    {
        if (Row < CormRows) return Main ? -CormDepth * (1.0f - static_cast<float>(Row) / static_cast<float>(CormRows)) : 0.04f * Girth * (static_cast<float>(Row) + 1.0f);
        return (Main ? 0.0f : 0.16f * Girth) + Height * static_cast<float>(Row - CormRows) / static_cast<float>(ColumnRows - 1u);
    };
    const auto MeasureGirth = [&](float z)
    {
        if (z < 0.0f)
        {
            const float Depth = -z / CormDepth;
            return Girth * (Depth < 0.42f ? Blend(1.0f, 1.34f, std::sin(π * 0.5f * Depth / 0.42f)) : 1.34f * std::sqrt(std::max(0.04f, 1.0f - std::pow((Depth - 0.42f) / 0.60f, 2.0f))));
        }
        const float s = z / Height;
        const float Foothold = Main ? 1.0f : Blend(0.62f, 1.0f, EvaluateRamp(0.0f, 0.06f, s));
        return Blend(Girth, Crest, std::pow(s, 0.72f)) * Foothold * (1.0f + Plan.Belly * std::exp(-s * 5.5f) * EvaluateRamp(-0.02f, 0.06f, s) + 0.10f * std::exp(-s * 22.0f));
    };
    const auto Centre = [&](float z) { return Start.Position + SkywardAxis * z + Tilt * (z > 0.0f ? z : 0.0f); };

    Lattice Column = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Cell) -> SkinVertex
    {
        const float θ = τ * static_cast<float>(Cell) / static_cast<float>(Columns);
        const float z = MeasureHeight(Row);
        float       Radius = MeasureGirth(z);
        const float Fibre  = EvaluateLatticeNoise({ std::cos(θ) * 16.0f, std::sin(θ) * 16.0f, z * 3.0f }, NoiseSeed);
        const float Lump   = EvaluateLatticeNoise({ std::cos(θ) * 2.2f, std::sin(θ) * 2.2f, z * 7.0f }, NoiseSeed + 1u);
        if (z < 0.0f)
        {
            const float Ring = std::cos(-z / (0.022f * Scale) * τ);
            Radius *= 1.0f + 0.025f * Ring + 0.05f * Lump;
            return { Centre(z) + FormulatePlanar(θ) * Radius, Shade(DecodePigment(0x7A5C40u), 0.9f + 0.20f * Ring * 0.5f + 0.25f * Fibre), TissueCategory::Root, {}, 0.0f };
        }
        // The oldest sheath that still covers this place is the visible one
        uint32_t Layer  = static_cast<uint32_t>(Sheaths.size());
        float    Margin = 1.0f;
        for (uint32_t Index = 0u; Index < Sheaths.size(); ++Index)
        {
            const Sheath& Entry = Sheaths[Index];
            if (z >= Entry.Upper) continue;
            const float Opening = Blend(0.42f, 3.3f, std::pow(1.0f - z / Entry.Upper, 0.55f));
            const float Apart   = std::abs(Arboreal::WrapAngle(θ - Entry.Azimuth));
            if (Apart >= Opening) continue;
            Layer  = Index;
            Margin = std::min(1.0f, (Opening - Apart) * Radius / (0.024f * Scale));
            break;
        }
        const bool  Covered = Layer < Sheaths.size();
        const bool  Dry     = Covered && !Sheaths[Layer].Living;
        const float Rank    = static_cast<float>(Sheaths.size() - Layer);
        Radius += (Wall * (Rank - 1.0f + EvaluateRamp(0.0f, 1.0f, Margin)) * 0.55f + 0.0011f * Scale * Fibre) * EvaluateRamp(0.0f, 0.12f * Height, z); // 📝 Sheaths thicken out of the corm instead of ending in a step
        Axis3D Pigment = Covered ? Shade(Plan.SheathPigment, Sheaths[Layer].Tone) : Plan.YoungPigment;
        if (Dry) Pigment = Blend(Pigment, Plan.DryPigment, EvaluateRamp(0.0f, 0.6f, z / Sheaths[Layer].Upper + 0.25f * Lump));
        Pigment = Blend(Pigment, Plan.DryPigment, 0.70f * EvaluateRamp(0.45f, 0.0f, Margin) + 0.55f * EvaluateRamp(0.10f, 0.0f, z / Height));
        const float Blotch = 0.5f + 0.5f * EvaluateLatticeNoise({ std::cos(θ) * Radius * 26.0f, std::sin(θ) * Radius * 26.0f, z * 9.0f }, NoiseSeed + 4u);
        Pigment = Blend(Pigment, Plan.BlotchPigment, 0.82f * EvaluateRamp(0.78f - 0.42f * Plan.BlotchShare, 0.88f - 0.42f * Plan.BlotchShare, Blotch) * (Plan.BlotchShare > 0.0f ? 1.0f : 0.0f));
        return { Centre(z) + FormulatePlanar(θ) * Radius, Shade(Pigment, 1.0f + 0.16f * Fibre), Dry ? TissueCategory::Papery : TissueCategory::Epidermis, {}, θ * 0.12f / 0.0035f + 8.0f };
    });

    if (Main)
    {
        // The corm closes itself, then cord roots and rhizomes leave through its flank
        Skin.Remark(FeatureCategory::Root, Centre(-0.9f * CormDepth), { 0.72f, -0.69f, 0.04f }, 4.6f * Girth);
        Skin.SealFan(Skin.Footing(Column), { Centre(-CormDepth * 1.02f), DecodePigment(0x6A4E34u), TissueCategory::Root, {}, 0.0f });
        for (uint32_t Index = 0u; Index < Suckers; ++Index)
        {
            GrowthRandom   Stream  = Random.Derive(700u + Index);
            const float    Azimuth = τ * (static_cast<float>(Index) + 0.5f * Stream.NextUnit()) / static_cast<float>(Suckers) + 0.9f;
            const uint32_t Wide    = std::max(4u, Columns / 12u);
            const Port     Opening = Skin.Open(Column, CormRows * 9u / 18u, 4u, static_cast<int32_t>(Azimuth / τ * static_cast<float>(Columns)) - static_cast<int32_t>(Wide / 2u), Wide);
            if (Opening.Loop.empty()) continue;
            const float    Size    = Plan.SuckerScale * Stream.NextBetween(0.55f, 1.25f) * Blend(0.5f, 1.0f, Settings.Maturity);
            const Axis3D   Outward = FormulatePlanar(Azimuth);
            LimbShape Rhizome { .Length = Plan.SuckerReach * Stream.NextBetween(0.8f, 1.25f), .FootRadius = 0.40f * Girth, .TipRadius = std::max(0.55f * Plan.FootRadius * Size, 0.26f * Girth), .Taper = 0.8f, .Flare = 0.45f, .Wander = 0.25f, .Rise = 2.7f, .Relief = 0.05f, .ReliefSize = 0.02f, .Ringing = 0.07f, .RingSpacing = 0.020f, .Rows = 30u, .Columns = 26u, .Tissue = TissueCategory::Root, .FootPigment = DecodePigment(0x7A5C40u), .TipPigment = DecodePigment(0xA08A5Cu), .CrackPigment = DecodePigment(0x3C2A1Cu) };
            Limb Runner = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, NormalizeAxis(Outward - SkywardAxis * 0.18f, Outward), SkywardAxis }, Rhizome, Stream.Derive(1u));
            const Carriage Tip = Runner.QueryTip();
            for (uint32_t Cord = 0u; Cord < 12u; ++Cord)
            {
                const uint32_t Row  = 3u + Cord * (Runner.Skin.Rows - 8u) / 12u;
                const float    Turn = static_cast<float>(Cord) * GoldenDivergence;
                const Port     Site = OpenLimb(Skin, Runner, Row, NormalizeAxis(EvaluateCross(SkywardAxis, Outward) * std::cos(Turn) - SkywardAxis * (0.4f + 0.6f * std::abs(std::sin(Turn))), SkywardAxis), 0.0f);
                if (Site.Loop.empty()) continue;
                LimbShape Thread { .Length = Plan.CordLength * Stream.NextBetween(0.25f, 0.6f), .FootRadius = 0.0034f, .TipRadius = 0.0009f, .Flare = 0.8f, .Wander = 1.5f, .Rise = 0.7f, .Pull = { 0.0f, 0.0f, -1.0f }, .Rows = 14u, .Columns = 6u, .Tissue = TissueCategory::Root, .FootPigment = DecodePigment(0x9C7C58u), .TipPigment = DecodePigment(0xC8B08Au) };
                Limb String = GrowLimb(Skin, Site.Loop, Site.Seat, Thread, Stream.Derive(20u + Cord));
                FinishLimb(Skin, String, 0.002f);
            }
            GrowPseudostem(Skin, Skin.Summit(Runner.Skin), { Tip.Position, SkywardAxis, { 0.0f, 1.0f, 0.0f } }, Plan, Size, false, 0u, Settings, Stream.Derive(2u));
            Skin.Enclose(Runner.Skin);
            Skin.Remark(FeatureCategory::Root, Runner.Path[Runner.Path.size() / 2u].Position, NormalizeAxis(EvaluateCross(SkywardAxis, Outward) + SkywardAxis * 0.05f, Outward), 0.42f);
        }
        for (uint32_t Index = 0u; Index < Plan.CordRoots; ++Index)
        {
            GrowthRandom   Stream  = Random.Derive(1000u + Index);
            const uint32_t Row     = 2u + static_cast<uint32_t>((static_cast<float>(Index) + 0.5f) / static_cast<float>(Plan.CordRoots) * static_cast<float>(CormRows - 5u));
            const Port     Opening = Skin.Open(Column, Row, 1u, static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(Columns)), 1u);
            if (Opening.Loop.empty()) continue;
            const Axis3D   Outward = NormalizeAxis(Axis3D { Opening.Seat.Heading.X, Opening.Seat.Heading.Y, 0.0f }, FormulatePlanar(static_cast<float>(Index)));
            const float    Dive    = Stream.NextBetween(0.10f, 1.05f);
            const float    Radius  = Stream.NextBetween(0.0030f, 0.0050f);
            LimbShape Cord { .Length = Plan.CordLength * Stream.NextBetween(0.5f, 1.25f), .FootRadius = Radius, .TipRadius = Radius * 0.32f, .Flare = 0.8f, .Wander = 1.3f, .Rise = 1.6f, .Pull = NormalizeAxis(Outward * std::cos(Dive) - SkywardAxis * std::sin(Dive), Outward), .Rows = 26u, .Columns = 7u, .Tissue = TissueCategory::Root, .FootPigment = DecodePigment(0x8E6E4Cu), .TipPigment = DecodePigment(0xCBB48Eu) };
            Limb String = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, Opening.Seat.Heading, Opening.Seat.Facing }, Cord, Stream.Derive(1u));
            for (uint32_t Branch = 0u; Branch < 4u; ++Branch)
            {
                const uint32_t Site   = 4u + static_cast<uint32_t>(Stream.NextUnit() * static_cast<float>(String.Skin.Rows - 7u));
                const Port     Fork   = OpenLimb(Skin, String, Site, String.Path[Site].QuerySide() * (Stream.NextChance(0.5f) ? 1.0f : -1.0f) + String.Path[Site].Facing * Stream.NextSigned(), 0.0f);
                if (Fork.Loop.empty()) continue;
                LimbShape Rootlet { .Length = Cord.Length * Stream.NextBetween(0.12f, 0.35f), .FootRadius = String.Radii[Site] * 0.42f, .TipRadius = String.Radii[Site] * 0.12f, .Flare = 0.4f, .Wander = 1.8f, .Rise = 0.4f, .Pull = { 0.0f, 0.0f, -1.0f }, .Rows = 9u, .Columns = 5u, .Tissue = TissueCategory::Root, .FootPigment = DecodePigment(0xA88A66u), .TipPigment = DecodePigment(0xD8C6A6u) };
                Limb Hair = GrowLimb(Skin, Fork.Loop, { Fork.Seat.Position, NormalizeAxis(Fork.Seat.Heading + String.Path[Site].Heading * 0.5f, Fork.Seat.Heading), Fork.Seat.Facing }, Rootlet, Stream.Derive(10u + Branch));
                FinishLimb(Skin, Hair, 0.001f);
            }
            FinishLimb(Skin, String, 0.002f);
        }
    }

    // Leaves: the stalk replaces the cells on which its own sheath ends
    const auto LocateRow = [&](float z) { return std::min(CormRows + static_cast<uint32_t>(z / Height * static_cast<float>(ColumnRows - 1u)), Rows - 5u); };
    for (uint32_t Index = Remnants - (Main ? Plan.DeadLeaves : 0u); Index < Sheaths.size(); ++Index)
    {
        GrowthRandom   Stream  = Random.Derive(100u + Index);
        const Sheath&  Entry   = Sheaths[Index];
        const float    Youth   = Entry.Living ? static_cast<float>(Index - Remnants) / static_cast<float>(Leaves) : 0.0f;
        const float    Age     = 1.0f - Youth;
        const uint32_t Row     = LocateRow(Entry.Upper) - 2u;
        const float    Radius  = MeasureGirth(MeasureHeight(Row));
        const uint32_t Wide    = std::max(3u, static_cast<uint32_t>(0.95f * Plan.TopRadius * Scale / (τ * Radius / static_cast<float>(Columns)) + 0.5f));
        const Port     Opening = Skin.Open(Column, Row, 3u, static_cast<int32_t>(std::lround(Entry.Azimuth / τ * static_cast<float>(Columns) - 0.5f * static_cast<float>(Wide))), Wide);
        if (Opening.Loop.empty()) continue;
        const Axis3D   Outward = NormalizeAxis(Axis3D { Opening.Seat.Heading.X, Opening.Seat.Heading.Y, 0.0f }, FormulatePlanar(Entry.Azimuth));
        const float    Angle   = Entry.Living ? Blend(Plan.OuterAngle, Plan.InnerAngle, std::pow(Youth, 0.8f)) * Stream.NextBetween(0.9f, 1.1f) : 1.5f;
        const Axis3D   Heading = NormalizeAxis(SkywardAxis * std::cos(Angle) + Outward * std::sin(Angle), SkywardAxis);
        const Axis3D   Facing  = NormalizeAxis(SkywardAxis * std::sin(Angle) - Outward * std::cos(Angle), SkywardAxis);
        const float    Growth  = Scale * Blend(1.0f, 0.86f, Youth) * Stream.NextBetween(0.93f, 1.05f) * (Entry.Living ? 1.0f : 0.8f);
        GrowPlantainLeaf(Skin, Opening.Loop, { Opening.Seat.Position, Heading, Facing }, Plan, Growth, Age, Main ? 1.0f : 0.72f, !Entry.Living, Stream.Derive(1u));
    }

    const Rim      Last = Skin.Summit(Column);
    const Carriage Tip  { Centre(MeasureHeight(Rows - 1u)), NormalizeAxis(SkywardAxis + Tilt, SkywardAxis), { 0.0f, 1.0f, 0.0f } };
    if (Bearing) GrowBunch(Skin, Last, Tip, Plan, Scale, Settings.Flowering, Sheaths.back().Azimuth + 1.9f, Random.Derive(900u));
    else
    {
        // Newest leaf, rolled like a cigar
        BladeShape Cigar { .Length = 0.62f * Plan.BladeLength * Scale, .Width = 0.16f * Scale, .Thickness = 0.004f * Scale, .FootWidth = 1.0f, .WidestPosition = 0.10f, .TipPower = 3.5f, .TipExponent = 0.7f, .Fold = 2.95f, .FoldTip = 2.95f, .Twist = 1.4f, .VeinSpacing = 0.004f, .Rows = 28u, .Columns = 28u, .FootPigment = Plan.SheathPigment, .Pigment = Plan.YoungPigment, .TipPigment = Plan.YoungPigment };
        GrowBlade(Skin, Last, Tip, Cigar, Random.Derive(901u));
    }
    Skin.Enclose(Column);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Proportions shared by the banana family; Ensete changes what differs
[[nodiscard]] static PlantainPlan FormulatePlantainProportions()
{
    PlantainPlan Plan {};
    Plan.SheathPigment = DecodePigment(0x93A35Au); Plan.DryPigment = DecodePigment(0x7E6440u); Plan.BlotchPigment = DecodePigment(0x3F2A1Eu); Plan.RibPigment = DecodePigment(0xB4C07Au); Plan.LaminaPigment = DecodePigment(0x4C8430u); Plan.YoungPigment = DecodePigment(0x8DB651u);
    Plan.UndersidePigment = DecodePigment(0x8AA873u); Plan.BractPigment = DecodePigment(0x6E2038u); Plan.BractTipPigment = DecodePigment(0x5A2238u); Plan.FruitPigment = DecodePigment(0x86A33Cu);
    return Plan;
}

PlantainPlan FormulateEthiopianBanana()
{
    PlantainPlan Plan = FormulatePlantainProportions();
    Plan.StemHeight = 2.10f; Plan.FootRadius = 0.24f; Plan.TopRadius = 0.105f; Plan.Belly = 0.30f; Plan.Leaves = 12u; Plan.DeadLeaves = 2u; Plan.BladeLength = 2.45f; Plan.BladeWidth = 0.68f; Plan.PetioleLength = 0.20f; Plan.OuterAngle = 0.88f; Plan.Fall = 0.80f; Plan.PanelWidth = 0.34f;
    Plan.Suckers = 0u; Plan.PeduncleLength = 1.75f; Plan.Hands = 0u; Plan.BudLength = 0.24f; Plan.BudRadius = 0.075f; Plan.PersistentBracts = true; Plan.CordRoots = 80u; Plan.CordLength = 0.95f; Plan.BlotchShare = 0.18f;
    Plan.SheathPigment = DecodePigment(0x8E8F5Au); Plan.DryPigment = DecodePigment(0x5E4630u); Plan.BlotchPigment = DecodePigment(0x4A2C26u); Plan.RibPigment = DecodePigment(0x9A3E38u); Plan.LaminaPigment = DecodePigment(0x4F8B36u); Plan.YoungPigment = DecodePigment(0x86AC4Cu); Plan.UndersidePigment = DecodePigment(0x86A468u); Plan.BractPigment = DecodePigment(0x6A3A38u); Plan.BractTipPigment = DecodePigment(0x5C2C30u);
    return Plan;
}

void GrowPlantain(ContiguousSurface& Skin, const GrowthSettings& Settings, const PlantainPlan& Plan, GrowthRandom Random)
{
    const float    Size    = Blend(0.45f, 1.0f, Settings.Maturity);
    const bool     Bearing = Settings.Maturity > 0.7f && Settings.Flowering > 0.05f;
    const uint32_t Suckers = static_cast<uint32_t>(static_cast<float>(Plan.Suckers) * Settings.Maturity + 0.5f);
    PlantainPlan   Local   = Plan;
    if (Settings.Drought > 0.0f)
    {
        Local.LaminaPigment = Blend(Plan.LaminaPigment, { 0.30f, 0.24f, 0.09f }, 0.5f * Settings.Drought);
        Local.PanelWidth   *= Blend(1.0f, 0.45f, Settings.Drought);
        Local.Fall         *= Blend(1.0f, 1.5f, Settings.Drought);
    }
    GrowPseudostem(Skin, {}, { {}, SkywardAxis, { 0.0f, 1.0f, 0.0f } }, Local, Size, Bearing, Suckers, Settings, Random);
}

} // namespace Frontier::GeometrySpace::Contiguous
