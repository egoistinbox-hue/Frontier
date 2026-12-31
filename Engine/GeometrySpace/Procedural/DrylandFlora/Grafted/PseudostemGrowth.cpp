/*============================================================================================================================================
                                                           PSEUDOSTEMGROWTH.CPP
============================================================================================================================================*/
// 🧩 Every petiole leaves an opening of the pseudostem and runs without a seam through the midrib to the tip of the blade

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/PseudostemGrowth.h"

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Petiole, midrib and blade as one loft. Wind tears are slits of that loft, closed by a wall on either side.
void GrowPaddle(GraftedSite& Site, const GraftSeat& Seat, const PaddleProfile& Profile, float Scale, float Age, bool Dead, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue   = Site.RegisterTissue(TissueCategory::Leaf, Dead ? 0.80f : 0.36f, Dead ? 0.25f : 0.55f, Dead ? 0.8f : 0.35f);
    const uint32_t Wing     = Site.ResolveSegments(9.0f, 5u);
    const uint32_t Margin   = 2u * Wing + 4u; // [idx] - Column of the left margin; column 0 is the right margin
    const uint32_t Columns  = 2u * Margin;
    const uint32_t Stalk    = Site.ResolveSegments(16.0f, 9u);
    const uint32_t Along    = Site.ResolveSegments(76.0f, 38u);
    const uint32_t Rows     = Stalk + Along;
    const float    Petiole  = Profile.PetioleLength * Scale;
    const float    Blade    = Profile.BladeLength * Scale;
    const Axis3D   Radial   = NormalizeAxis(Axis3D { Seat.Normal.X, Seat.Normal.Y, 0.0f }, { 1, 0, 0 });
    const float    Lift     = ConvertDegrees(Dead ? Random.NextBetween(-62.0f, -48.0f) : Blend(Profile.Inner, Profile.Outer, Age) + 5.0f * Random.NextSigned());
    const float    Fall     = ConvertDegrees(Dead ? 34.0f : Blend(Profile.InnerFall, Profile.OuterFall, Age) * Random.NextBetween(0.85f, 1.15f));
    const Axis3D   Aim      = NormalizeAxis(Radial * std::cos(Lift) + SkywardAxis * std::sin(Lift));
    const Axis3D   Launch   = NormalizeAxis(Radial * 0.35f + SkywardAxis);
    const Axis3D   Side     = EvaluateCross(SkywardAxis, Radial);
    const AxisPath Path     = AxisPath::Trace(Seat.Centre, Launch, Side, { .Length = Petiole + Blade, .Aim = Aim, .EaseLength = (Dead ? 0.55f : 0.75f) * Petiole, .Fall = Fall, .FallOnset = 1.45f, .Wander = 0.010f, .StepCount = 70u }, Random);

    std::vector<AxisStation> Stations(Rows);
    std::vector<float>       Shares(Rows); // [0-1] - Below 0 on the petiole, then the position on the blade
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        Shares[Row]   = Row < Stalk ? static_cast<float>(Row) / static_cast<float>(Stalk) - 1.0f : static_cast<float>(Row - Stalk) / static_cast<float>(Along - 1u);
        Stations[Row] = Path.Interpolate(Shares[Row] < 0.0f ? (Shares[Row] + 1.0f) * Petiole : Petiole + 0.992f * Shares[Row] * Blade);
    }

    // 📝 Tears follow the lateral veins from the margin inward. The strips between them hang at their own angles
    struct Strip { float Droop; float Tilt; };
    std::vector<uint32_t> TearDepths[2] { std::vector<uint32_t>(Rows, 0u), std::vector<uint32_t>(Rows, 0u) };
    std::vector<uint32_t> StripBelow[2] { std::vector<uint32_t>(Rows, 0u), std::vector<uint32_t>(Rows, 0u) };
    std::vector<Strip>    Strips[2];
    const float           Wear = Dead ? 1.0f : EvaluateRamp(0.06f, 0.75f, Age);
    for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
    {
        const uint32_t Tears = static_cast<uint32_t>(Profile.TearCount * (0.25f + 0.75f * Wear) * Random.NextBetween(0.8f, 1.2f));
        for (uint32_t Index = 0u; Index < Tears; ++Index)
        {
            const uint32_t Row = Stalk + 3u + static_cast<uint32_t>((static_cast<float>(Index) + 0.9f * Random.NextUnit()) / static_cast<float>(Tears) * static_cast<float>(Along - 8u));
            TearDepths[Hand][Row] = std::clamp(static_cast<uint32_t>(static_cast<float>(Wing) * Profile.TearDepth * Random.NextBetween(0.35f, 1.0f) * (0.45f + 0.55f * Wear)), 1u, Wing - 1u);
        }
        uint32_t Current = 0u;
        Strips[Hand].push_back({ 0.0f, 0.0f });
        for (uint32_t Row = 0u; Row < Rows; ++Row)
        {
            StripBelow[Hand][Row] = Current;
            if (TearDepths[Hand][Row] > 0u)
            {
                ++Current;
                Strips[Hand].push_back({ ConvertDegrees(26.0f) * Wear * Random.NextSigned(), 0.045f * Wear * Random.NextSigned() });
            }
        }
    }
    const float    Phase      = Random.NextUnit() * 40.0f;
    const uint32_t NoiseSeed  = Random.NextBits();
    const float    Brightness = 1.0f + 0.09f * Random.NextSigned();
    const Axis3D   Living     = Blend(Profile.Young, Profile.Upper, EvaluateRamp(0.0f, 0.35f, Age));

    const auto EvaluatePoint = [&](uint32_t Row, uint32_t Column, uint32_t StripIndex, float Gap) -> SectionPoint
    {
        const float    Share    = Shares[Row];
        const float    Onward   = std::max(0.0f, Share);
        const bool     Upper    = Column <= Margin;
        const uint32_t Mirrored = Upper ? Column : Columns - Column;                  // [idx] - Same place seen from the upper side
        const uint32_t Hand     = Mirrored * 2u < Margin + 1u ? 0u : 1u;              // [idx] - 0 right, 1 left
        const uint32_t Inward   = Hand == 0u ? Mirrored : Margin - Mirrored;          // [idx] - 0 margin, Wing at the rib, above it the channel
        const float    Sign     = Hand == 0u ? 1.0f : -1.0f;
        const float    RibHalf  = Profile.PetioleWidth * Scale * (Share < 0.0f ? Blend(1.0f, 0.50f, std::pow(Share + 1.0f, 0.6f)) : Blend(0.50f, 0.07f, std::pow(Onward, 0.75f)));
        const float    RibDepth = RibHalf * (Share < 0.0f ? Blend(1.0f, 1.15f, Share + 1.0f) : Blend(1.15f, 0.8f, Onward));
        const float    Wall     = std::max(0.0011f * Scale, RibHalf * 0.16f);
        SectionPoint   Point {};
        const float    Dry      = Dead ? 1.0f : 0.0f;
        if (Inward > Wing)
        {
            // 📝 Channel above, rounded keel below. Three columns each
            const uint32_t Inner  = Inward - Wing;
            const float    Offset = Mirrored == Wing + 2u ? 0.0f : 0.55f * Sign;
            const bool     Middle = Mirrored == Wing + 2u;
            Point.Side    = Offset * RibHalf;
            Point.Rise    = Upper ? 0.40f * RibDepth - (Middle ? 0.62f : 0.48f) * RibDepth * (Share < 0.0f ? 1.25f : Blend(1.0f, 0.5f, Onward)) : (Middle ? -1.0f : -0.76f) * RibDepth;
            Point.Pigment = Blend(Upper ? Profile.Channel : Profile.Rib, Profile.Dry, Dry) * (1.0f - 0.04f * static_cast<float>(Inner % 2u));
        }
        else
        {
            const float Out     = static_cast<float>(Wing - Inward) / static_cast<float>(Wing); // [0-1] - Rib to margin
            const float Shape   = Onward <= 0.0f ? 0.0f : (Onward < Profile.Widest ? std::pow(std::sin(0.5f * π * Onward / Profile.Widest), 0.62f) : std::pow(std::max(0.0f, 1.0f - std::pow((Onward - Profile.Widest) / (1.0f - Profile.Widest), 2.3f)), 0.62f));
            const float Reach   = std::max(0.10f * RibHalf + 0.0006f, 0.5f * Profile.BladeWidth * Scale * Shape * (Hand == 0u ? 1.03f : 0.97f));
            const Strip& Part   = Strips[Hand][std::min<std::size_t>(StripIndex, Strips[Hand].size() - 1u)];
            const float Waves   = 0.10f * std::sin(Onward * 23.0f + Phase + Sign) * Out + 0.05f * std::sin(Onward * 61.0f + 2.0f * Phase) * Out;
            const float Angle   = ConvertDegrees(Dead ? -30.0f : 24.0f) * (1.0f - 0.55f * Out) - ConvertDegrees(Dead ? 62.0f : Profile.Droop * Blend(0.25f, 1.0f, Age)) * 0.6f * Out + Part.Droop * Out * EvaluateRamp(0.0f, 0.35f, Out) + Waves * EvaluateRamp(0.0f, 0.12f, Onward);
            const float Path1   = Reach * Out;
            const float Thick   = Blend(0.5f * Wall, 0.00055f * Scale, EvaluateRamp(0.0f, 0.18f, Out)) * (Inward == 0u ? 0.0f : 1.0f);
            const float Ripple  = 0.0010f * Scale * std::sin(static_cast<float>(Row) * 2.4f) * EvaluateRamp(0.0f, 0.1f, Onward);
            Point.Side    = Sign * (RibHalf + Path1 * std::cos(Angle));
            Point.Rise    = 0.40f * RibDepth + Path1 * std::sin(Angle) + (Upper ? Thick : -Thick - (Inward == Wing ? 0.7f * Wall : 0.0f)) + Ripple;
            Point.Advance = Path1 * (0.10f + 0.45f * Onward * Onward) * (Shape > 0.0f ? 1.0f : 0.0f) + (Part.Tilt * Path1 + Gap * 0.013f * Scale) * std::sqrt(Out);
            const float Vein   = 0.5f + 0.5f * std::sin(static_cast<float>(Row) * 1.9f + 11.0f * Out * 0.2f);
            const float Patch  = Arboreal::EvaluateLatticeNoise({ Point.Side * 5.0f, Onward * 9.0f, Phase }, NoiseSeed);
            const float Scorch = Saturate(EvaluateRamp(0.86f, 1.02f, Out + 0.10f * Patch) * (0.25f + 0.75f * Wear) + std::abs(Gap) * EvaluateRamp(0.55f, 1.0f, Out) * 0.5f + EvaluateRamp(0.90f, 1.02f, Onward + 0.04f * Patch) * Wear);
            Axis3D      Tone   = Upper || Inward == 0u ? Living : Blend(Living, Profile.Lower, 0.75f);
            Tone               = Tone * (0.90f + 0.13f * Vein + 0.10f * Patch);
            if (Share < 0.0f || Out < 0.04f) Tone = Upper ? Profile.Channel : Profile.Rib;
            Point.Pigment = Blend(Tone, Profile.Dry * (0.85f + 0.3f * Vein), std::max(Dry, Scorch));
        }
        Point.Pigment = Point.Pigment * Brightness;
        return Point;
    };
    const auto SelectHand = [&](uint32_t Column) { const uint32_t Mirrored = Column <= Margin ? Column : Columns - Column; return Mirrored * 2u < Margin + 1u ? 0u : 1u; };

    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, Site.ResolveSegments(6.0f, 4u), Tissue, [&](const AxisStation&, uint32_t Row, float, uint32_t Column)
    {
        const uint32_t Hand = SelectHand(Column);
        return EvaluatePoint(Row, Column, StripBelow[Hand][Row], TearDepths[Hand][Row] > 0u ? -1.0f : 0.0f);
    });
    for (uint32_t Row = Stalk; Row + 1u < Rows; ++Row)
    {
        for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
        {
            if (TearDepths[Hand][Row] == 0u) continue;
            Site.Graft.OpenSlit(Grid, Row, Hand == 0u ? 0u : Margin, TearDepths[Hand][Row] + 1u, [&](uint32_t Column, Axis3D)
            {
                const SectionPoint Point = EvaluatePoint(Row, Column, StripBelow[Hand][Row] + 1u, 1.0f);
                return Stations[Row].Position + Stations[Row].Side * Point.Side + Stations[Row].Rise * Point.Rise + Stations[Row].Heading * Point.Advance;
            });
        }
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.004f * Scale);
    ++Site.LeafCount;
    if (!Dead) Site.MarkFocus(TissueCategory::Leaf, Path.Interpolate(Petiole + 0.45f * Blade).Position, Path.Interpolate(Petiole + 0.45f * Blade).Rise, 0.42f * Blade);
}

// Arching stalk with hands of fingers, ending in the male bud.
void GrowBunch(GraftedSite& Site, const GraftSeat& Seat, const BunchProfile& Profile, float Scale, Axis3D Lean, GrowthRandom& Random)
{
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Stem, 0.55f, 0.05f, 0.5f);
    const uint32_t Columns = 28u;
    const uint32_t Rows    = std::max(90u, Site.ResolveSegments(130.0f, 90u));
    const float    Total   = (Profile.PeduncleLength + Profile.FruitLength + Profile.BareLength) * Scale;
    const float    First   = Profile.PeduncleLength / (Profile.PeduncleLength + Profile.FruitLength + Profile.BareLength);
    const float    Final   = (Profile.PeduncleLength + Profile.FruitLength) / (Profile.PeduncleLength + Profile.FruitLength + Profile.BareLength);
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, EvaluateCross(SkywardAxis, Lean), { .Length = Total, .Aim = NormalizeAxis(SkywardAxis + Lean * 0.45f), .EaseLength = 0.10f * Total, .Fall = ConvertDegrees(Profile.Hang), .FallOnset = 0.62f, .StepCount = 60u }, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Total * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 5u, Tissue, [&](const AxisStation& Station, uint32_t Row, float Turn, uint32_t)
    {
        // 📝 Scars of fallen bracts ring the bare part of the stalk
        const float Scar   = Station.Along > First ? 0.5f + 0.5f * std::sin(static_cast<float>(Row) * 1.55f + 2.0f * π * Turn) : 0.0f;
        const float Radius = Profile.Radius * Scale * Blend(1.0f, 0.56f, Station.Along) * (1.0f + 0.07f * Scar);
        return SectionPoint { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Profile.Stalk * (1.0f - 0.25f * Scar) };
    });
    float Turn = Random.NextUnit();
    for (uint32_t Hand = 0u; Hand < Profile.HandCount; ++Hand)
    {
        const float    Share  = static_cast<float>(Hand) / static_cast<float>(std::max(1u, Profile.HandCount - 1u));
        const uint32_t Row    = static_cast<uint32_t>(Blend(First, Final, 0.03f + 0.90f * Share) * static_cast<float>(Rows - 1u));
        const float    Size   = Blend(1.0f, 0.66f, Share);
        Turn                 += 0.36f;
        for (uint32_t Finger = 0u; Finger < Profile.FingerCount; ++Finger)
        {
            const uint32_t Tier  = Finger % 2u;
            const float    Place = (static_cast<float>(Finger) + 0.5f) / static_cast<float>(Profile.FingerCount);
            GraftSeat      Cell  = Site.Graft.ClaimSeat(Grid, static_cast<float>(Row + 2u * Tier) + 0.5f, Turn + 0.72f * Place - std::floor(Turn + 0.72f * Place), 1u, 1u, 1u);
            if (Cell.Vacant()) continue;
            const Axis3D Axis    = Stations[Row].Heading;
            const Axis3D Outward = NormalizeAxis(RejectFrom(Cell.Normal, Axis), Cell.Normal);
            // 📝 Fingers first point along the stalk and then turn to the light
            const Axis3D Aim     = NormalizeAxis(Outward + Axis * (Tier == 0u ? 0.30f : 0.05f) + SkywardAxis * (Tier == 0u ? 0.05f : 0.30f), Outward);
            GrowFruit(Site, Cell, Aim, Profile.Finger, Scale * Size * Random.NextBetween(0.93f, 1.06f), Random);
        }
    }
    Site.Graft.Finalize(Grid);
    Site.MarkFocus(TissueCategory::Petal, Path.Interpolate(Total * 0.5f * (First + Final)).Position, Axis3D { 0.0f, -1.0f, 0.1f }, 0.62f * Profile.FruitLength * Scale);

    // 📝 Bud: tightly wrapped bracts shown as overlapping edges, with the outermost ones lifting away
    const GraftSeat Foot       = Site.Graft.OpenTip(Grid);
    const uint32_t  Petal      = Site.RegisterTissue(TissueCategory::Petal, 0.42f, 0.12f, 0.35f);
    const uint32_t  Around     = Site.ResolveSegments(36.0f, 24u);
    const uint32_t  Lengthwise = Site.ResolveSegments(32.0f, 20u);
    const Axis3D    Axis       = Stations.back().Heading;
    std::vector<AxisStation> Body(Lengthwise);
    for (uint32_t Row = 0u; Row < Lengthwise; ++Row)
    {
        const float Share = static_cast<float>(Row) / static_cast<float>(Lengthwise - 1u);
        Body[Row]         = { Foot.Centre + Axis * (Profile.BudLength * Scale * Share), Axis, Stations.back().Side, Stations.back().Rise, Share, Share * Profile.BudLength * Scale };
    }
    LoftGrid Bud = Site.Graft.Loft(&Foot, Body, Around, 3u, Petal, [&](const AxisStation& Station, uint32_t, float Angle, uint32_t)
    {
        const float Share  = Station.Along;
        const float Outline = std::pow(std::sin(π * std::pow(Blend(0.10f, 0.985f, Share), 0.72f)), 0.80f);
        const float Spiral = Angle * 3.0f + Share * 3.2f;
        const float Edge   = Spiral - std::floor(Spiral);
        const float Radius = std::max(0.02f, Outline) * Profile.BudRadius * Scale * (1.0f + 0.055f * Edge);
        return SectionPoint { Radius * std::cos(τ * Angle), Radius * std::sin(τ * Angle), 0.0f, Blend(Profile.Bud, Profile.BudTip, EvaluateRamp(0.45f, 1.0f, Share)) * (0.72f + 0.36f * Edge) };
    });
    for (uint32_t Index = 0u; Index < Profile.LiftedBracts; ++Index)
    {
        GraftSeat Place = Site.Graft.ClaimSeat(Bud, 3.0f + 1.6f * static_cast<float>(Index), Random.NextUnit() * 0.2f + 0.381966f * static_cast<float>(Index), 1u, 6u, 3u);
        if (Place.Vacant()) continue;
        const Axis3D Outward = NormalizeAxis(RejectFrom(Place.Normal, Axis), Place.Normal);
        const float  Opening = std::max(14.0f, 84.0f - (Profile.LiftedBracts > 4u ? 9.0f : 22.0f) * static_cast<float>(Index));
        const Axis3D Aim     = OpenToward(Axis, Outward, Opening);
        GrowBlade(Site, Place, Aim, NormalizeAxis(RejectFrom(Axis - Outward * 0.5f, Aim), Axis), Profile.Bract, Scale, TissueCategory::Petal, Random);
    }
    Site.Graft.Finalize(Bud);
    Site.Graft.CloseTip(Bud, 0.006f * Scale);
    ++Site.FlowerCount;
}

void GrowPseudostem(GraftedSite& Site, const GraftSeat& Seat, const PseudostemProfile& Profile, float Scale, bool Fruiting, GrowthRandom& Random)
{
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Stem, 0.46f, 0.04f, 0.45f);
    const uint32_t Columns = 2u * Site.ResolveSegments(38.0f, 24u);
    const uint32_t Rows    = Site.ResolveSegments(120.0f, 80u);
    const float    Height  = Profile.Height * Scale;
    const uint32_t Leaves  = Profile.LeafCount;
    AxisCourse     Course  { .Length = Height, .Aim = NormalizeAxis({ 0.05f * Random.NextSigned(), 0.05f * Random.NextSigned(), 1.0f }), .EaseLength = 0.08f * Height, .Wander = 0.004f, .StepCount = 40u };
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, { 1, 0, 0 }, Course, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Even = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        Stations[Row]    = Path.Interpolate(Height * Blend(Even, 1.0f - (1.0f - Even) * (1.0f - Even), 0.45f)); // 📝 More rows where petioles part
    }

    struct SheathEdge { float Turn; float Top; bool Withered; };
    std::vector<SheathEdge> Sheaths {};
    const float             Phase = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Profile.StubCount; ++Index) Sheaths.push_back({ Phase - Profile.Divergence * static_cast<float>(Profile.StubCount - Index), Blend(0.10f, 1.0f - Profile.LeafZone, std::pow((static_cast<float>(Index) + Random.NextUnit()) / static_cast<float>(Profile.StubCount), 0.8f)), true });
    for (uint32_t Index = 0u; Index < Leaves; ++Index) Sheaths.push_back({ Phase + Profile.Divergence * static_cast<float>(Index) + 0.02f * Random.NextSigned(), 1.0f - Profile.LeafZone + (Profile.LeafZone - 0.035f) * static_cast<float>(Index) / static_cast<float>(Leaves - 1u), false });
    const uint32_t NoiseSeed = Random.NextBits();
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 4u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float  Along  = Station.Along;
        float        Radius = Blend(Profile.FootRadius, Profile.CrownRadius, std::pow(Along, 0.72f)) * (1.0f + Profile.FootSwelling * std::exp(-30.0f * (Along - 0.10f) * (Along - 0.10f)));
        Radius             *= Blend(1.0f, 0.60f, EvaluateRamp(0.90f, 1.0f, Along));
        const Axis3D Point  = Station.Position + (Station.Side * std::cos(τ * Turn) + Station.Rise * std::sin(τ * Turn)) * (Radius * Scale);
        const float  Coarse = Arboreal::EvaluateLatticeNoise(Axis3D { Point.X, Point.Y, Point.Z * 0.45f } * (9.0f / Scale), NoiseSeed);
        const float  Fine   = Arboreal::EvaluateLatticeNoise(Axis3D { Point.X * 1.4f, Point.Y * 1.4f, Point.Z * 0.30f } * (31.0f / Scale), NoiseSeed + 1u);
        Axis3D Pigment      = Blend(Profile.SheathFoot, Profile.Sheath, EvaluateRamp(0.02f, 0.45f, Along + 0.10f * Coarse));
        float  Relief       = 0.0f;
        bool   Covered      = false;
        for (const SheathEdge& Sheath : Sheaths)
        {
            // 📝 A sheath wraps the whole stem at its foot and narrows upward into the petiole. Its free edges are the lines on the trunk
            if (Along > Sheath.Top + 0.01f) continue;
            const float Below = Sheath.Top - Along;
            const float Half  = Blend(0.15f, 0.54f, std::pow(Saturate(Below / 0.42f), 0.75f));
            const float Off   = std::abs(Arboreal::WrapAngle(τ * (Turn - Sheath.Turn)) / τ);
            const float Cover = EvaluateRamp(Half + 0.008f, Half - 0.008f, Off);
            const float Line  = std::exp(-1500.0f * (Off - Half) * (Off - Half));
            Relief           += 0.0042f * Cover * std::exp(-2.6f * Below);
            Pigment           = Pigment * (1.0f - 0.36f * Line);
            if (Sheath.Withered && !Covered)
            {
                const float Torn = Cover * EvaluateRamp(0.26f, 0.0f, Below + 0.06f * Fine);
                Pigment          = Blend(Pigment, Profile.DrySheath * (0.85f + 0.4f * Fine), 0.92f * Torn);
                Relief          += 0.0035f * Torn * (1.0f + Fine);
                Covered          = Torn > 0.5f;
            }
        }
        const float Stain = EvaluateRamp(0.34f - 0.55f * Profile.BlotchShare, 0.52f - 0.55f * Profile.BlotchShare, Coarse * 0.7f + Fine * 0.42f);
        if (!Covered) Pigment = Blend(Pigment, Profile.Blotch, Stain * Profile.BlotchShare * 1.7f * EvaluateRamp(0.98f, 0.55f, Along));
        Pigment = Pigment * (1.0f + 0.07f * Fine);
        const float Extent = (Radius + Relief + 0.0016f * Coarse) * Scale;
        return SectionPoint { Extent * std::cos(τ * Turn), Extent * std::sin(τ * Turn), 0.0f, Pigment };
    });

    for (uint32_t Index = 0u; Index < Leaves; ++Index)
    {
        const SheathEdge& Sheath = Sheaths[Profile.StubCount + Index];
        uint32_t          Row    = 0u;
        while (Row + 1u < Rows && Stations[Row].Along < Sheath.Top) ++Row;
        const float    Room  = Height * (Stations[std::min(Rows - 1u, Row + 1u)].Along - Stations[Row - 1u].Along) * 0.5f;
        const uint32_t Tall  = std::clamp(static_cast<uint32_t>(std::lround(0.070f * Scale / std::max(1.0e-4f, Room))), 2u, 6u);
        GraftSeat      Place = Site.Graft.ClaimSeat(Grid, std::min(static_cast<float>(Row), static_cast<float>(Rows - 1u) - 0.5f * static_cast<float>(Tall)), Sheath.Turn - std::floor(Sheath.Turn), Tall, Columns * 9u / 40u, 6u);
        const float    Age   = 1.0f - static_cast<float>(Index) / static_cast<float>(Leaves - 1u);
        const bool     Dead  = Index < Profile.DeadLeaves;
        GrowPaddle(Site, Place, Profile.Paddle, Scale * Blend(0.86f, 1.0f, std::sin(π * Saturate(0.25f + 0.6f * Age))) * Random.NextBetween(0.94f, 1.05f), Dead ? 1.0f : Age, Dead, Random);
    }
    Site.Graft.Finalize(Grid);
    Site.MarkFocus(TissueCategory::Bark, Path.Interpolate(0.42f * Height).Position, Axis3D { 0.0f, -1.0f, 0.05f }, 0.16f * Height);
    Site.MarkFocus(TissueCategory::Stem, Path.Interpolate(0.92f * Height).Position, Axis3D { 0.0f, -1.0f, 0.10f }, 0.18f * Height);
    const GraftSeat Tip = Site.Graft.OpenTip(Grid);
    if (Fruiting)
    {
        const float Azimuth = Random.NextUnit() * 1.2f - 2.2f; // 📝 Toward the default camera, so the bunch is not hidden behind the stem
        GrowBunch(Site, Tip, Profile.Bunch, Scale, FormulateHorizontal(Azimuth), Random);
        return;
    }
    // 📝 The newest blade is still rolled into a spear
    const uint32_t Leaf   = Site.RegisterTissue(TissueCategory::Leaf, 0.36f, 0.55f, 0.35f);
    const uint32_t Turns  = Site.ResolveSegments(20.0f, 12u);
    const uint32_t Steps  = Site.ResolveSegments(30.0f, 16u);
    const float    Length = 0.72f * Profile.Paddle.BladeLength * Scale;
    const AxisPath Rise   = AxisPath::Trace(Tip.Centre, Tip.Normal, { 1, 0, 0 }, { .Length = Length, .Aim = NormalizeAxis({ 0.10f * Random.NextSigned(), 0.10f * Random.NextSigned(), 1.0f }), .EaseLength = 0.1f * Length, .Fall = 0.10f, .StepCount = 24u }, Random);
    std::vector<AxisStation> Spear(Steps);
    for (uint32_t Row = 0u; Row < Steps; ++Row) Spear[Row] = Rise.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Steps - 1u));
    LoftGrid Roll = Site.Graft.Loft(&Tip, Spear, Turns, 4u, Leaf, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Spiral = Turn + 0.9f * Station.Along;
        const float Edge   = Spiral - std::floor(Spiral);
        const float Extent = Scale * (0.028f * std::pow(1.0f - Station.Along, 0.55f) * (0.85f + 0.4f * std::sin(π * std::min(1.0f, Station.Along * 1.4f))) + 0.0012f) * (1.0f + 0.16f * Edge);
        return SectionPoint { Extent * std::cos(τ * Turn), Extent * std::sin(τ * Turn), 0.0f, Blend(Profile.Paddle.Channel, Profile.Paddle.Young, EvaluateRamp(0.0f, 0.3f, Station.Along)) * (0.84f + 0.24f * Edge) };
    });
    Site.Graft.Finalize(Roll);
    Site.Graft.CloseTip(Roll, 0.01f * Scale);
    ++Site.LeafCount;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void GrowBananaClump(GraftedSite& Site, const PseudostemProfile& Profile)
{
    GrowthRandom       Random = Site.Random.Derive(51u);
    std::vector<float> Turns {};
    const float        Phase  = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Profile.SuckerCount; ++Index) Turns.push_back(Phase + (static_cast<float>(Index) + 0.3f * Random.NextSigned()) / static_cast<float>(Profile.SuckerCount));
    std::vector<GraftSeat> Offshoots {};
    const float            RhizomeRadius = 0.42f * Profile.FootRadius;
    const GraftSeat        Corm = GrowTaproot(Site, {}, Profile.FootRadius * (1.0f + 0.4f * Profile.FootSwelling), -0.03f, 44u, Profile.Root, Turns, RhizomeRadius, &Offshoots);
    GrowPseudostem(Site, Corm, Profile, 1.0f, Random.NextChance(Profile.BunchShare * std::min(1.0f, 2.4f * Site.Configuration.Fruiting)), Random);

    // 📝 Suckers grow on short rhizomes: out of the flank of the corm, under the soil, then up into their own pseudostem
    const uint32_t Tissue = Site.RegisterTissue(TissueCategory::Root, 0.88f, 0.0f, 0.9f);
    for (const GraftSeat& Foot : Offshoots)
    {
        if (Foot.Vacant()) continue;
        const float    Scale   = Profile.SuckerScale * Random.NextBetween(0.62f, 1.10f);
        const Axis3D   Outward = NormalizeAxis(Axis3D { Foot.Normal.X, Foot.Normal.Y, 0.0f }, { 1, 0, 0 });
        const uint32_t Rows    = Site.ResolveSegments(34.0f, 22u);
        const uint32_t Columns = 28u;
        const float    Reach   = Profile.SuckerReach * Random.NextBetween(0.8f, 1.2f);
        AxisPath       Path    = AxisPath::Trace(Foot.Centre, Foot.Normal, EvaluateCross(SkywardAxis, Outward), { .Length = Reach + 0.6f * std::abs(Foot.Centre.Z), .Aim = Outward, .EaseLength = 0.06f, .Fall = -0.52f * π, .FallOnset = 2.4f, .StepCount = 40u }, Random);
        const float    Adjust  = -0.03f - Path.Stations.back().Position.Z;
        for (AxisStation& Station : Path.Stations) Station.Position.Z += Adjust * EvaluateRamp(0.15f, 1.0f, Station.Along);
        std::vector<AxisStation> Stations(Rows);
        for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Path.QueryLength() * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
        const uint32_t NoiseSeed = Random.NextBits();
        LoftGrid Rhizome = Site.Graft.Loft(&Foot, Stations, Columns, 4u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
        {
            const Axis3D Point  = Station.Position + (Station.Side * std::cos(τ * Turn) + Station.Rise * std::sin(τ * Turn)) * RhizomeRadius;
            const float  Uneven = Arboreal::EvaluateLatticeNoise(Point * 26.0f, NoiseSeed);
            const float  Scar   = 0.5f + 0.5f * std::sin(Station.Arc * 95.0f);
            const float  Extent = Blend(RhizomeRadius, Profile.FootRadius * Scale, EvaluateRamp(0.35f, 1.0f, Station.Along)) * (1.0f + 0.05f * Uneven + 0.03f * Scar);
            return SectionPoint { Extent * std::cos(τ * Turn), Extent * std::sin(τ * Turn), 0.0f, Blend(Profile.Root.Pigment, Profile.SheathFoot, EvaluateRamp(0.7f, 1.0f, Station.Along)) * (0.8f + 0.25f * Scar + 0.2f * Uneven) };
        });
        for (uint32_t Index = 0u; Index < 16u; ++Index)
        {
            const float Along = Random.NextBetween(0.25f, 0.88f);
            GraftSeat   Place = Site.Graft.ClaimSeat(Rhizome, Along * static_cast<float>(Rows - 1u), Random.NextUnit(), 1u, 1u, 3u);
            if (!Place.Vacant()) GrowRoot(Site, Place, NormalizeAxis(Place.Normal - SkywardAxis * 0.5f, -SkywardAxis), 0.6f * Profile.Root.LateralLength * Site.Configuration.RootExtent * Random.NextBetween(0.6f, 1.2f), 0.75f * Profile.Root.LateralRadius, Profile.Root, 0u, Random);
        }
        Site.Graft.Finalize(Rhizome);
        PseudostemProfile Young = Profile;
        Young.LeafCount         = std::max(5u, Profile.LeafCount - 3u);
        Young.DeadLeaves        = 0u;
        Young.StubCount         = 4u;
        Young.Paddle.BladeWidth = Profile.Paddle.BladeWidth * Blend(0.62f, 0.95f, Scale); // 📝 Sword suckers carry narrow leaves
        Young.Paddle.Outer      = Profile.Paddle.Outer + 22.0f;
        Young.Paddle.OuterFall  = Profile.Paddle.OuterFall * 0.7f;
        GrowPseudostem(Site, Site.Graft.OpenTip(Rhizome), Young, Scale, false, Random);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

PseudostemProfile FormulateDessertBanana()
{
    PseudostemProfile Profile {};
    Profile.Height = 2.60f; Profile.FootRadius = 0.125f; Profile.CrownRadius = 0.080f; Profile.LeafCount = 11u; Profile.StubCount = 9u; Profile.DeadLeaves = 2u;
    Profile.Sheath = DecodeLeaf(0x9AA85Cu); Profile.SheathFoot = DecodeLeaf(0x94885Au); Profile.Blotch = DecodePigment(0x43291Eu); Profile.BlotchShare = 0.42f; Profile.DrySheath = DecodePigment(0x9A7E54u);
    Profile.Paddle = { .PetioleLength = 0.62f, .PetioleWidth = 0.036f, .BladeLength = 2.05f, .BladeWidth = 0.60f, .Channel = DecodeLeaf(0xB4C078u), .Rib = DecodeLeaf(0xB8C07Cu), .Upper = DecodeLeaf(0x4C8A32u), .Young = DecodeLeaf(0x8ABC4Cu), .Lower = DecodeLeaf(0x9AB084u), .Dry = DecodePigment(0x9A7442u) };
    Profile.Bunch.Finger = { .Length = 0.150f, .Radius = 0.0175f, .Widest = 0.55f, .NeckRadius = 0.30f, .TipRadius = 0.22f, .Ribs = 5.0f, .RibRelief = 0.085f, .Bend = -86.0f, .Foot = DecodeLeaf(0x8AA848u), .Body = DecodeLeaf(0x86AC40u), .Tip = DecodePigment(0x4A3A26u), .Roughness = 0.40f, .Rows = 16.0f, .Columns = 20.0f };
    Profile.Bunch.Bract  = { .Length = 0.165f, .Width = 0.125f, .FootWidth = 0.55f, .Widest = 0.40f, .TipShape = 1.1f, .Thickness = 0.0030f, .Channel = 0.42f, .FallOnset = 1.2f, .Curl = 74.0f, .Foot = DecodePigment(0xA83A48u), .Body = DecodePigment(0x9A2C3Eu), .Tip = DecodePigment(0x7A2234u), .Underside = DecodePigment(0x6E2440u), .UnderShare = 0.9f, .Streaks = 0.12f, .Rows = 18.0f, .Columns = 20.0f, .Roughness = 0.42f, .Translucency = 0.25f };
    Profile.Bunch.Stalk = DecodeLeaf(0x86984Eu); Profile.Bunch.Bud = DecodePigment(0x6E2440u); Profile.Bunch.BudTip = DecodePigment(0x8A2A44u);
    Profile.Root = { .Depth = 0.30f, .Taper = 0.45f, .Bulge = 0.45f, .LateralCount = 54u, .LateralLength = 0.95f, .LateralRadius = 0.0052f, .LateralDip = 24.0f, .BranchCount = 7u, .Pigment = DecodePigment(0x7A5C40u), .TipPigment = DecodePigment(0xB89A74u) };
    return Profile;
}

PseudostemProfile FormulateJapaneseBanana()
{
    PseudostemProfile Profile = FormulateDessertBanana();
    Profile.Height = 2.30f; Profile.FootRadius = 0.092f; Profile.CrownRadius = 0.056f; Profile.LeafCount = 9u; Profile.StubCount = 13u; Profile.DeadLeaves = 2u; Profile.LeafZone = 0.25f;
    Profile.Sheath = DecodeLeaf(0xA8B868u); Profile.SheathFoot = DecodeLeaf(0xAC9864u); Profile.BlotchShare = 0.0f; Profile.DrySheath = DecodePigment(0xB4986Au);
    Profile.Paddle = { .PetioleLength = 0.28f, .PetioleWidth = 0.028f, .BladeLength = 1.80f, .BladeWidth = 0.43f, .Widest = 0.40f, .Outer = 26.0f, .Inner = 82.0f, .OuterFall = 68.0f, .InnerFall = 20.0f, .TearCount = 17.0f, .TearDepth = 0.95f, .Droop = 28.0f, .Channel = DecodeLeaf(0xC2CC7Cu), .Rib = DecodeLeaf(0xC4CE80u), .Upper = DecodeLeaf(0x74A83Cu), .Young = DecodeLeaf(0xA6CC58u), .Lower = DecodeLeaf(0xA6C070u), .Dry = DecodePigment(0xB08C52u) };
    Profile.SuckerCount = 5u; Profile.SuckerReach = 0.50f; Profile.SuckerScale = 0.78f; Profile.BunchShare = 1.0f;
    Profile.Bunch.PeduncleLength = 0.42f; Profile.Bunch.FruitLength = 0.40f; Profile.Bunch.BareLength = 0.32f; Profile.Bunch.Radius = 0.020f; Profile.Bunch.HandCount = 5u; Profile.Bunch.FingerCount = 12u; Profile.Bunch.Hang = 150.0f; Profile.Bunch.BudRadius = 0.044f; Profile.Bunch.BudLength = 0.175f;
    Profile.Bunch.Finger.Length = 0.074f; Profile.Bunch.Finger.Radius = 0.0125f; Profile.Bunch.Finger.Bend = -48.0f;
    Profile.Bunch.Bud = DecodePigment(0xC49A4Cu); Profile.Bunch.BudTip = DecodePigment(0xA8783Cu); Profile.Bunch.Bract.Foot = DecodePigment(0xE0C880u); Profile.Bunch.Bract.Body = DecodePigment(0xD8B45Cu); Profile.Bunch.Bract.Tip = DecodePigment(0xA87A40u); Profile.Bunch.Bract.Underside = DecodePigment(0xA98A4Au);
    Profile.Root.LateralCount = 40u; Profile.Root.LateralLength = 0.70f; Profile.Root.LateralRadius = 0.0040f; Profile.Root.Depth = 0.24f;
    return Profile;
}

PseudostemProfile FormulateEthiopianBanana()
{
    PseudostemProfile Profile = FormulateDessertBanana();
    Profile.Height = 1.75f; Profile.FootRadius = 0.225f; Profile.CrownRadius = 0.135f; Profile.FootSwelling = 0.38f; Profile.LeafCount = 13u; Profile.LeafZone = 0.42f; Profile.StubCount = 11u; Profile.DeadLeaves = 1u; Profile.Divergence = 0.381966f;
    Profile.Sheath = DecodeLeaf(0xA0A868u); Profile.SheathFoot = DecodeLeaf(0x9A8A6Au); Profile.Blotch = DecodePigment(0x5A3028u); Profile.BlotchShare = 0.18f; Profile.DrySheath = DecodePigment(0x9A8260u);
    Profile.Paddle = { .PetioleLength = 0.20f, .PetioleWidth = 0.052f, .BladeLength = 2.55f, .BladeWidth = 0.74f, .Widest = 0.52f, .Outer = 26.0f, .Inner = 84.0f, .OuterFall = 72.0f, .InnerFall = 14.0f, .TearCount = 9.0f, .TearDepth = 0.62f, .Droop = 24.0f, .Channel = DecodeLeaf(0xB06858u), .Rib = DecodePigment(0x8E3034u), .Upper = DecodeLeaf(0x5E943Cu), .Young = DecodeLeaf(0x9AC058u), .Lower = DecodeLeaf(0x9AB478u), .Dry = DecodePigment(0x9A7A48u) };
    Profile.SuckerCount = 0u; // 📝 Ensete never suckers. It flowers once and keeps its bracts on the hanging stalk
    Profile.Bunch.PeduncleLength = 0.46f; Profile.Bunch.FruitLength = 0.46f; Profile.Bunch.BareLength = 0.34f; Profile.Bunch.Radius = 0.044f; Profile.Bunch.HandCount = 6u; Profile.Bunch.FingerCount = 16u; Profile.Bunch.Hang = 158.0f; Profile.Bunch.BudLength = 0.34f; Profile.Bunch.BudRadius = 0.092f; Profile.Bunch.LiftedBracts = 8u;
    Profile.Bunch.Finger.Length = 0.092f; Profile.Bunch.Finger.Radius = 0.0190f; Profile.Bunch.Finger.Bend = -30.0f; Profile.Bunch.Finger.RibRelief = 0.04f; Profile.Bunch.Finger.Body = DecodeLeaf(0xA0A850u);
    Profile.Bunch.Bract.Length = 0.26f; Profile.Bunch.Bract.Width = 0.120f; Profile.Bunch.Bract.Foot = DecodePigment(0x8A5A44u); Profile.Bunch.Bract.Body = DecodePigment(0x7A4438u); Profile.Bunch.Bract.Tip = DecodePigment(0x6A5238u); Profile.Bunch.Bract.Underside = DecodePigment(0x8A7050u); Profile.Bunch.Bud = DecodePigment(0x6E3A34u); Profile.Bunch.BudTip = DecodePigment(0x5E6A3Au);
    Profile.Root.LateralCount = 60u; Profile.Root.LateralLength = 1.10f; Profile.Root.LateralRadius = 0.0065f; Profile.Root.Depth = 0.34f;
    return Profile;
}

void AppendBananas(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Banana plants, rebuilt";
    Registry.push_back({ "dessert_banana", [](GraftedSite& Site) { GrowBananaClump(Site, FormulateDessertBanana()); } });
    Registry.push_back({ "japanese_banana", [](GraftedSite& Site) { GrowBananaClump(Site, FormulateJapaneseBanana()); } });
}

} // namespace Frontier::GeometrySpace::Grafted
