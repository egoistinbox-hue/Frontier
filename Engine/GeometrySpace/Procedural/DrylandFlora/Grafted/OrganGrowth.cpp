/*============================================================================================================================================
                                                             ORGANGROWTH.CPP
============================================================================================================================================*/
// 🧩 Construction of spines, areoles, blades, flowers, fruits, racemes and roots on seats of the bearing organ

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/OrganGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] float EvaluateNoise(Axis3D Point, float Frequency, uint32_t Seed) noexcept
{
    return Arboreal::EvaluateLatticeNoise(Point * Frequency, Seed);
}

[[nodiscard]] SectionPoint FormulateRound(float Turn, float Radius, Axis3D Pigment) noexcept
{
    return { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Pigment };
}

// Outline of a blade: 1 at the widest place, FootWidth at the foot, 0 at the tip.
[[nodiscard]] float EvaluateBladeOutline(const BladeProfile& Profile, float Along) noexcept
{
    if (Along < Profile.Widest) return Blend(Profile.FootWidth, 1.0f, std::sin(0.5f * π * Along / Profile.Widest));
    const float Share = (Along - Profile.Widest) / (1.0f - Profile.Widest);
    const float Round = std::sqrt(std::max(0.0f, 1.0f - Share * Share));
    return Profile.TipShape <= 1.0f ? std::pow(Round, 0.35f + 0.65f * Profile.TipShape) : Blend(Round, std::pow(1.0f - Share, 0.55f + 0.45f * Profile.TipShape), Saturate(Profile.TipShape - 0.6f));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPINES
//------------------------------------------------------------------------------------------------------------------------

void GrowSpine(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, Axis3D Inward, float Length, const SpineProfile& Profile)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Spine, 0.38f, 0.25f, 0.25f);
    const bool     Bent    = std::abs(Profile.Curve) + std::abs(Profile.Crook) > 1.0f;
    const uint32_t Columns = Site.Resolution > 1.2f ? 6u : (Site.Resolution < 0.5f ? 3u : 4u);
    const uint32_t Rows    = Site.ResolveSegments(Profile.Crook > 1.0f ? 11.0f : (Bent ? 6.0f : (Profile.Banding > 0.0f ? 7.0f : 3.0f)), 3u);
    const float    Radius  = std::min(Profile.Radius, 0.80f * Seat.Radius);
    AxisStation    Stations[24];
    const uint32_t RowCount = std::min(Rows, 23u);
    Axis3D         Heading  = Aim;
    Axis3D         Position = Seat.Centre;
    Axis3D         Side     = NormalizeAxis(EvaluateCross(Inward, Aim), SelectPerpendicular(Aim));
    const Axis3D   Hinge    = NormalizeAxis(EvaluateCross(Aim, Inward), Side);
    float          Previous = 0.0f;
    for (uint32_t Row = 0u; Row < RowCount; ++Row)
    {
        // 📝 The first two rings lie close together, so the flare at the foot stays short
        const float Along = Row == 0u ? 0.0f : 0.05f + 0.90f * std::pow(static_cast<float>(Row - 1u) / static_cast<float>(RowCount - 1u), Profile.Crook > 1.0f ? 0.75f : 1.0f);
        const float Bend  = Profile.Curve * (Along - Previous) + Profile.Crook * (EvaluateRamp(0.68f, 1.0f, Along) - EvaluateRamp(0.68f, 1.0f, Previous));
        if (Bent) Heading = RotateAround(Heading, Hinge, ConvertDegrees(Bend));
        Position      = Position + Heading * (Length * (Along - Previous));
        Side          = NormalizeAxis(RejectFrom(Side, Heading), SelectPerpendicular(Heading));
        Stations[Row] = { Position, Row == 0u ? Seat.Normal : Heading, Side, EvaluateCross(Heading, Side), Along, Length * Along };
        Previous      = Along;
    }
    LoftGrid Grid = Site.Graft.Loft(&Seat, std::span<const AxisStation>(Stations, RowCount), Columns, 0u, Tissue, [&](const AxisStation& Station, uint32_t Row, float Turn, uint32_t)
    {
        const float Taper   = Row == 0u ? 1.35f : std::pow(1.0f - Station.Along, 0.62f);
        Axis3D      Pigment = Station.Along < 0.35f ? Blend(Profile.Foot, Profile.Shaft, Station.Along / 0.35f) : Blend(Profile.Shaft, Profile.Tip, EvaluateRamp(0.55f, 0.95f, Station.Along));
        if (Profile.Banding > 0.0f) Pigment = Pigment * (1.0f - Profile.Banding * (0.5f + 0.5f * std::sin(Station.Along * 40.0f)));
        SectionPoint Point  = FormulateRound(Turn, Radius * Taper, Pigment);
        Point.Rise         *= Profile.Flatness;
        return Point;
    });
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.06f * Length);
    ++Site.SpineCount;
}

void GrowAreole(GraftedSite& Site, const GraftSeat& Seat, const AreoleProfile& Profile, float Scale, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Wool, 0.95f, 0.30f, 1.0f);
    const uint32_t Columns = std::max({ Site.ResolveSegments(8.0f, 6u), Profile.Radial.Count, Profile.Central.Count });
    const float    Radius  = std::min(Profile.Radius * Scale, 0.92f * Seat.Radius);
    const float    Height  = Profile.Height * Scale;
    const Axis3D   Normal  = Seat.Normal;
    const Axis3D   Side    = NormalizeAxis(EvaluateCross(SkywardAxis, Normal), SelectPerpendicular(Normal));
    const Axis3D   Rise    = EvaluateCross(Normal, Side);
    const AxisStation Stations[3] =
    {
        { Seat.Centre,                          Normal, Side, Rise, 0.0f, 0.0f },
        { Seat.Centre + Normal * (0.55f * Height), Normal, Side, Rise, 0.5f, 0.5f * Height },
        { Seat.Centre + Normal * (0.95f * Height), Normal, Side, Rise, 1.0f, Height },
    };
    constexpr float Widths[3] = { 1.0f, 0.86f, 0.40f };
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 0u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t)
    {
        return FormulateRound(Turn, Radius * Widths[Row], Profile.Wool * (0.72f + 0.14f * static_cast<float>(Row)));
    });

    const auto GrowGroup = [&](const SpineProfile& Spine, int32_t Row, float Offset)
    {
        const uint32_t Count = Site.Resolution < 0.5f ? (Spine.Count + 1u) / 2u : Spine.Count; // 📝 From afar half the spines give the same outline
        for (uint32_t Index = 0u; Index < Count; ++Index)
        {
            const float Turn  = (static_cast<float>(Index) + Offset) / static_cast<float>(Count);
            GraftSeat   Place = Site.Graft.OpenSeat(Grid, Row, static_cast<int32_t>(Turn * static_cast<float>(Columns)), 1u, 1u);
            if (Place.Vacant()) continue;
            const Axis3D Radial  = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, Normal), Side);
            Axis3D       Aim     = OpenToward(Normal, Radial, Spine.Opening + Spine.OpeningSpread * Random.NextSigned());
            Aim                  = NormalizeAxis(Aim - SkywardAxis * Spine.Droop + Side * (0.10f * Random.NextSigned()), Aim);
            const float  Length  = Spine.Length * Scale * Site.Configuration.Armature * (1.0f + Spine.LengthSpread * Random.NextSigned());
            SpineProfile Shape   = Spine;
            Shape.Radius        *= 0.6f + 0.4f * Scale;
            GrowSpine(Site, Place, Aim, Spine.Crook > 1.0f ? -SkywardAxis : Radial, std::max(0.0008f, Length), Shape);
        }
    };
    GrowGroup(Profile.Radial, 0, 0.5f);
    GrowGroup(Profile.Central, 1, 0.8f);
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.12f * Height);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          BLADES
//------------------------------------------------------------------------------------------------------------------------

void GrowBlade(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, Axis3D UpperSide, const BladeProfile& Profile, float Scale, TissueCategory Category, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue   = Site.RegisterTissue(Category, Profile.Roughness, Profile.Translucency, Profile.Grain);
    const uint32_t Fewest   = Profile.Columns < 5.0f ? 2u : 3u; // [cnt] - Tiny leaflets keep a rhombic section
    const uint32_t Half     = Site.ResolveSegments(0.5f * Profile.Columns, Fewest);
    const uint32_t Columns  = 2u * Half;
    uint32_t       Rows     = Site.ResolveSegments(Profile.Rows, Profile.Rows < 5.0f ? 3u : 5u);
    if (Profile.ToothCount > 0u) Rows = std::max(Rows, 2u * Profile.ToothCount + 4u);
    const float  Length     = Profile.Length * Scale;
    const float  HalfWidth  = 0.5f * Profile.Width * Scale;
    const float  Thickness  = Profile.Thickness * Scale;
    const Axis3D Side       = NormalizeAxis(EvaluateCross(UpperSide, Aim), SelectPerpendicular(Aim));
    AxisCourse   Course     { .Length = Length, .Aim = Aim, .EaseLength = std::min(0.12f * Length, 1.8f * Seat.Radius), .Fall = ConvertDegrees(Profile.Fall), .FallOnset = Profile.FallOnset, .Wander = Profile.Wander, .StepCount = std::max(14u, Rows) };
    AxisPath     Path       = AxisPath::Trace(Seat.Centre, NormalizeAxis(Blend(Seat.Normal, Aim, 0.35f), Aim), Side, Course, Random);
    if (std::abs(Profile.Curl) > 0.5f)
    {
        // 📝 Curl turns the blade around its own width, independent of gravity
        Axis3D Position = Path.Stations.front().Position;
        for (std::size_t Step = 0u; Step < Path.Stations.size(); ++Step)
        {
            AxisStation& Station = Path.Stations[Step];
            const float  Angle   = ConvertDegrees(Profile.Curl) * std::pow(Station.Along, Profile.FallOnset);
            Station.Heading      = RotateAround(Station.Heading, Station.Side, Angle);
            Station.Rise         = EvaluateCross(Station.Heading, Station.Side);
            const Axis3D Here    = Position;
            Position             = Position + Station.Heading * (Length / static_cast<float>(Path.Stations.size() - 1u));
            Station.Position     = Here;
        }
    }

    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Even  = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Along = Profile.ToothCount > 0u ? 0.985f * Even : 0.985f * Blend(Even, 1.0f - (1.0f - Even) * (1.0f - Even), 0.45f);
        Stations[Row]     = Path.Interpolate(Along * Length);
        if (Profile.Twist != 0.0f)
        {
            const float Angle  = ConvertDegrees(Profile.Twist) * Along;
            Stations[Row].Side = RotateAround(Stations[Row].Side, Stations[Row].Heading, Angle);
            Stations[Row].Rise = EvaluateCross(Stations[Row].Heading, Stations[Row].Side);
        }
    }
    const float    Phase      = Random.NextUnit() * 50.0f;
    const uint32_t NoiseSeed  = Random.NextBits();
    const float    Brightness = 1.0f + 0.10f * Random.NextSigned();
    const float    MinimumHalf = 0.35f * std::min(Thickness, HalfWidth);
    const uint32_t CollarRows = Site.ResolveSegments(2.0f, 1u);
    LoftGrid       Grid       = Site.Graft.Loft(&Seat, Stations, Columns, CollarRows, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t Column)
    {
        const float Along   = Station.Along;
        const float Linear  = Turn < 0.5f ? 1.0f - 4.0f * Turn : 4.0f * Turn - 3.0f;
        const float Across  = Blend(std::cos(τ * Turn), Linear, 0.45f);
        const bool  Upper   = Column < Half;
        const bool  Edge    = Column == 0u || Column == Half;
        const float Wave    = Profile.Ruffle > 0.0f ? Profile.Ruffle * std::sin(Phase + Along * 17.0f + (Across > 0.0f ? 1.7f : 0.0f)) * Across * Across * EvaluateRamp(0.05f, 0.4f, Along) : 0.0f;
        const float Outline = EvaluateBladeOutline(Profile, Along);
        const float Width   = std::max(MinimumHalf, HalfWidth * Outline);
        const float Body    = Thickness * Blend(1.0f, Profile.TipThickness, Along) * std::sqrt(std::max(0.05f, Outline));
        const float Dome    = std::sqrt(std::max(0.0f, 1.0f - Across * Across * 0.92f));
        const float Ridge   = Profile.Keel > 0.0f && !Upper ? Profile.Keel * Body * std::exp(-22.0f * Across * Across) * (1.0f - 0.7f * Along) : 0.0f;
        SectionPoint Point {};
        Point.Side = Width * Across;
        Point.Rise = (Edge ? 0.0f : (Upper ? 0.42f : -0.58f) * Body * Dome) - Ridge + Profile.Channel * Width * Across * Across + Wave * HalfWidth;
        if (Profile.Notch > 0.0f) Point.Advance = -Profile.Notch * Length * std::exp(-9.0f * Across * Across) * EvaluateRamp(0.70f, 1.0f, Along);

        Axis3D Pigment = Along < 0.40f ? Blend(Profile.Foot, Profile.Body, EvaluateRamp(0.0f, 0.40f, Along)) : Blend(Profile.Body, Profile.Tip, EvaluateRamp(0.55f, 1.0f, Along));
        if (!Upper && !Edge) Pigment = Blend(Pigment, Profile.Underside, Profile.UnderShare);
        if (Profile.Streaks > 0.0f) Pigment = Pigment * (1.0f - Profile.Streaks * (0.5f + 0.5f * std::sin(Across * 21.0f + Phase)));
        if (Profile.Imprint > 0.0f)
        {
            const float Print = std::sin(17.0f * (Along + 0.22f * Across * Across));
            Pigment           = Pigment * (1.0f + Profile.Imprint * 0.45f * EvaluateRamp(0.2f, 0.9f, Print));
        }
        if (Profile.Speckle > 0.0f)
        {
            const float Spot = EvaluateNoise({ Across * 4.5f, Along * 26.0f, Upper ? 3.0f : 9.0f }, 1.0f, NoiseSeed);
            Pigment          = Blend(Pigment, Axis3D { 0.62f, 0.68f, 0.52f }, Profile.Speckle * EvaluateRamp(0.22f, 0.42f, Spot));
        }
        const float Rim = EvaluateRamp(0.78f, 1.0f, std::abs(Across));
        Pigment         = Blend(Pigment, Profile.Margin, Rim * Profile.MarginShare);
        if (Profile.TerminalSpine > 0.0f) Pigment = Blend(Pigment, Profile.TerminalPigment, EvaluateRamp(0.955f, 0.985f, Along));
        Point.Pigment = Pigment * Brightness;
        return Point;
    });

    if (Profile.ToothCount > 0u || Profile.FilamentCount > 0u)
    {
        const uint32_t Places = std::max(Profile.ToothCount, Profile.FilamentCount);
        SpineProfile   Tooth  { .Radius = 0.22f * Profile.ToothLength * Scale, .Curve = Profile.ToothCrook * 0.7f, .Flatness = 0.55f, .Foot = Profile.ToothPigment * 1.2f, .Shaft = Profile.ToothPigment, .Tip = Profile.ToothPigment * 0.6f };
        SpineProfile   Fibre  { .Radius = 0.0007f * Scale, .Curve = 190.0f, .Foot = Profile.Margin, .Shaft = Profile.Margin, .Tip = Profile.Margin };
        for (uint32_t Margin = 0u; Margin < 2u; ++Margin)
        {
            for (uint32_t Index = 0u; Index < Places; ++Index)
            {
                const float Along = 0.07f + 0.86f * (static_cast<float>(Index) + 0.3f * Random.NextUnit()) / static_cast<float>(Places);
                GraftSeat   Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Along * static_cast<float>(Rows - 1u)), static_cast<int32_t>(Margin * Half) - 1, 1u, 2u);
                if (Place.Vacant()) continue;
                const AxisStation Station = Path.Interpolate(Along * Length);
                const Axis3D      Outward = Station.Side * (Margin == 0u ? 1.0f : -1.0f);
                if (Profile.ToothCount > 0u)
                {
                    const float Size = Profile.ToothLength * Scale * (0.7f + 0.5f * Random.NextUnit()) * std::sin(π * std::min(1.0f, 0.18f + Along));
                    GrowSpine(Site, Place, NormalizeAxis(Outward + Station.Heading * (0.012f * Profile.ToothCrook) + Station.Rise * 0.15f, Outward), Station.Heading * (Profile.ToothCrook >= 0.0f ? 1.0f : -1.0f), Size, Tooth);
                }
                else
                {
                    Fibre.Curve = Random.NextBetween(110.0f, 330.0f);
                    GrowSpine(Site, Place, NormalizeAxis(Outward + Station.Heading * 0.5f, Outward), NormalizeAxis(Station.Rise * Random.NextSigned() - Station.Heading, Station.Rise), Profile.FilamentLength * Scale * Random.NextBetween(0.5f, 1.2f), Fibre);
                }
            }
        }
    }
    Site.Graft.Finalize(Grid);
    if (Profile.TerminalSpine > 0.0f)
    {
        const GraftSeat Tip = Site.Graft.OpenTip(Grid);
        GrowSpine(Site, Tip, Path.Interpolate(Length).Heading, UpperSide, Profile.TerminalSpine * Scale, { .Radius = Tip.Radius, .Foot = Profile.TerminalPigment, .Shaft = Profile.TerminalPigment, .Tip = Profile.TerminalPigment * 0.5f });
    }
    else
    {
        Site.Graft.CloseTip(Grid, 0.010f * Length * (1.0f - Profile.Notch));
    }
    if (Category == TissueCategory::Leaf) ++Site.LeafCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         FLOWERS
//------------------------------------------------------------------------------------------------------------------------

void GrowFlower(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const FlowerProfile& Profile, float Scale, float Openness, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    uint32_t Widest = 5u;
    for (const PetalWhorl& Whorl : Profile.Whorls) Widest = std::max(Widest, Whorl.Count);
    const uint32_t Tissue    = Site.RegisterTissue(TissueCategory::Petal, 0.50f, 0.30f, 0.25f);
    const bool     Fused     = Profile.FusedRadius > 0.0f;
    const uint32_t Columns   = Fused ? Profile.FusedLobes * Site.ResolveSegments(12.0f, 6u) : 2u * Widest;
    const uint32_t WhorlRows = static_cast<uint32_t>(Profile.Whorls.size());
    const uint32_t TubeRows  = Site.ResolveSegments(6.0f, 4u);
    const float    Throat    = Profile.ThroatRadius * Scale * Blend(0.62f, 1.0f, Openness);
    const float    Length    = Profile.TubeLength * Scale;
    const bool     Capitulum = Profile.DiscRadius > 0.0f;
    AxisCourse     Course    { .Length = Length, .Aim = Aim, .EaseLength = 0.6f * Length, .Fall = ConvertDegrees(Profile.TubeFall), .FallOnset = 1.0f, .StepCount = 10u };
    const AxisPath Path      = AxisPath::Trace(Seat.Centre, Seat.Normal, NormalizeAxis(EvaluateCross(SkywardAxis, Aim), SelectPerpendicular(Aim)), Course, Random);

    std::vector<AxisStation> Stations {};
    std::vector<float>       Radii    {};
    std::vector<Axis3D>      Pigments {};
    const auto AppendRing = [&](AxisStation Station, float Lift, float Radius, Axis3D Pigment)
    {
        Station.Position = Station.Position + Station.Heading * Lift;
        Stations.push_back(Station);
        Radii.push_back(std::max(1.0e-5f, Radius));
        Pigments.push_back(Pigment);
    };
    for (uint32_t Row = 0u; Row < TubeRows; ++Row)
    {
        const float Along = static_cast<float>(Row) / static_cast<float>(TubeRows - 1u);
        const float Belly = 1.0f + Profile.TubeBulge * std::sin(π * std::min(1.0f, Along * 1.35f));
        AppendRing(Path.Interpolate(Along * Length), 0.0f, Blend(Profile.FootRadius * Scale, Throat, std::pow(Along, 1.4f)) * Belly, Blend(Profile.TubePigment, Profile.ThroatPigment, EvaluateRamp(0.5f, 1.0f, Along)));
    }
    const AxisStation  Mouth = Stations.back();
    std::vector<float> Lobing(Stations.size(), 0.0f); // [0-1] - Strength of the rim points per ring
    const float        Saucer = Profile.FusedRadius * Scale * Blend(0.40f, 1.0f, Openness);
    if (Fused)
    {
        // 📝 The skin runs out along the lower face, turns over the rim and comes back along the upper face: one body, no petals that cut each other
        const uint32_t Turns = Site.ResolveSegments(14.0f, 8u);
        for (uint32_t Face = 0u; Face < 2u; ++Face)
        {
            for (uint32_t Row = 1u; Row <= Turns; ++Row)
            {
                const float  Share = static_cast<float>(Row) / static_cast<float>(Turns);
                const float  Along = Face == 0u ? std::pow(Share, 0.8f) : std::pow(1.0f - Share, 0.8f);
                const float  Lift  = Profile.FusedRise * Scale * (std::pow(Along, 1.7f) - 0.30f * EvaluateRamp(0.78f, 1.0f, Along)) + (Face == 0u ? 0.0f : 0.030f * Saucer * std::sqrt(std::max(0.0f, 1.0f - std::pow(Along, 6.0f))));
                const Axis3D Tone  = Face == 0u ? Blend(Profile.TubePigment, Profile.FusedRim, 0.5f + 0.5f * Along) : Blend(Blend(Profile.ThroatPigment, Profile.FusedPigment, EvaluateRamp(0.05f, 0.42f, Along)), Profile.FusedRim, EvaluateRamp(0.72f, 1.0f, Along));
                AppendRing(Mouth, Lift, Blend(Throat * (Face == 0u ? 1.0f : 0.94f), Saucer, Along), Tone);
                Lobing.push_back(std::pow(Along, 4.0f));
            }
        }
    }
    const float       Step  = (Capitulum ? 0.10f : 0.34f / static_cast<float>(std::max(1u, WhorlRows)));
    for (uint32_t Row = 0u; Row < WhorlRows; ++Row) AppendRing(Mouth, 0.05f * Throat * static_cast<float>(Row + 1u), Throat * (1.0f - Step * static_cast<float>(Row + 1u)), Profile.ThroatPigment);

    const float    Inner       = Radii.back();
    const uint32_t FirstInner  = static_cast<uint32_t>(Stations.size()) - 1u;
    uint32_t       StamenRows  = 0u;
    if (Capitulum)
    {
        const uint32_t DiscRows = Site.ResolveSegments(7.0f, 4u);
        for (uint32_t Row = 1u; Row <= DiscRows; ++Row)
        {
            const float Along = static_cast<float>(Row) / static_cast<float>(DiscRows + 1u);
            AppendRing(Mouth, 0.05f * Throat * static_cast<float>(WhorlRows) + Profile.DiscHeight * Scale * std::sin(0.5f * π * Along), Inner * std::cos(0.5f * π * Along), Blend(Profile.DiscPigment, Profile.DiscCentre, Along));
        }
    }
    else
    {
        // 📝 The cup drops into the tube; stamens stand on its floor in rings
        const float Drop = std::min(0.45f * Length, 0.9f * Throat);
        AppendRing(Mouth, -0.55f * Drop, 0.86f * Inner, Profile.ThroatPigment * 0.75f);
        StamenRows = Profile.StamenCount > 0u ? std::min(5u, 1u + Profile.StamenCount / Columns) : 1u;
        for (uint32_t Row = 0u; Row <= StamenRows; ++Row) AppendRing(Mouth, -Drop * (1.0f - 0.10f * static_cast<float>(Row)), Inner * Blend(0.72f, 0.22f, static_cast<float>(Row) / static_cast<float>(StamenRows)), Profile.ThroatPigment * 0.6f);
    }

    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t)
    {
        const float Strength = Row < Lobing.size() ? Lobing[Row] : 0.0f;
        const float Wave     = std::abs(std::cos(π * static_cast<float>(Profile.FusedLobes) * Turn));
        const float Vein     = std::pow(std::abs(std::cos(π * 5.0f * static_cast<float>(Profile.FusedLobes) * Turn)), 10.0f);
        SectionPoint Point   = FormulateRound(Turn, Radii[Row] * (1.0f + Strength * (0.20f * std::pow(Wave, 14.0f) + 0.07f * Wave - 0.05f)), Pigments[Row] * (Fused && Strength > 0.0f ? 1.0f - 0.16f * Vein * (1.0f - Strength) : 1.0f));
        Point.Advance       += Strength * Saucer * (0.05f * (0.5f - Wave) - 0.05f * std::pow(Wave, 14.0f)); // 📝 Points curl back, the rim between them stays up
        return Point;
    });

    float Reach = Fused ? 0.8f * Saucer : Throat;
    for (uint32_t WhorlIndex = 0u; WhorlIndex < WhorlRows; ++WhorlIndex)
    {
        const PetalWhorl& Whorl = Profile.Whorls[WhorlIndex];
        for (uint32_t Index = 0u; Index < Whorl.Count; ++Index)
        {
            const int32_t Column = static_cast<int32_t>(std::lround(static_cast<float>(Index * Columns) / static_cast<float>(Whorl.Count))) + (Whorl.Turn >= 0.0f ? static_cast<int32_t>(std::lround(Whorl.Turn * static_cast<float>(Columns))) - 1 : static_cast<int32_t>(WhorlIndex));
            GraftSeat     Place  = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(TubeRows - 1u + WhorlIndex), Column, 1u, 2u);
            if (Place.Vacant()) continue;
            const Axis3D Radial  = NormalizeAxis(RejectFrom(Place.Centre - Mouth.Position, Mouth.Heading), Mouth.Side);
            const float  Opening = Blend(-7.0f, Whorl.Opening + Whorl.Spread * Random.NextSigned(), Openness);
            BladeProfile Shape   = Whorl.Shape;
            Shape.Curl           = Blend(-16.0f, Shape.Curl, Openness);
            Shape.Ruffle        *= Openness;
            const Axis3D Heading = Opening >= 0.0f ? OpenToward(Mouth.Heading, Radial, Opening) : OpenToward(Mouth.Heading, -Radial, -Opening);
            GrowBlade(Site, Place, Heading, NormalizeAxis(RejectFrom(Mouth.Heading - Radial * 0.6f, Heading), Mouth.Heading), Shape, Scale * (0.95f + 0.10f * Random.NextUnit()) * Blend(0.80f, 1.0f, Openness), TissueCategory::Petal, Random);
            Reach = std::max(Reach, Shape.Length * Scale * std::sin(ConvertDegrees(std::clamp(Opening, 20.0f, 90.0f))));
        }
    }

    const uint32_t StamenTissue = Site.RegisterTissue(TissueCategory::Fertile, 0.70f, 0.35f, 0.5f);
    const auto     GrowStamen   = [&](const GraftSeat& Place, Axis3D Heading, float StalkLength, float Radius, Axis3D Stalk, Axis3D Head, float HeadRadius)
    {
        AxisStation    Rings[5];
        const Axis3D   Across = SelectPerpendicular(Heading);
        constexpr float Shares[5] = { 0.0f, 0.12f, 0.86f, 0.92f, 1.0f };
        for (uint32_t Row = 0u; Row < 5u; ++Row) Rings[Row] = { Place.Centre + Heading * (StalkLength * Shares[Row]), Heading, Across, EvaluateCross(Heading, Across), Shares[Row], 0.0f };
        const float Thickness[5] = { 1.4f, 1.0f, 0.7f, HeadRadius, HeadRadius };
        LoftGrid Stamen = Site.Graft.Loft(&Place, Rings, 4u, 0u, StamenTissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t) { return FormulateRound(Turn, std::min(Radius * Thickness[Row], Row == 0u ? 0.8f * Place.Radius : 1.0f), Row < 3u ? Stalk : Head); });
        Site.Graft.Finalize(Stamen);
        Site.Graft.CloseTip(Stamen, Radius * HeadRadius);
    };
    if (Capitulum)
    {
        // 📝 Disc florets: one small tube per cell, open ones outside, buds in the centre
        for (uint32_t Row = FirstInner; Row + 1u < Grid.Rows; ++Row)
        {
            const float Centre = static_cast<float>(Row - FirstInner) / static_cast<float>(Grid.Rows - FirstInner);
            for (uint32_t Column = Row % 2u; Column < Columns; Column += Site.Resolution < 0.9f || Centre > 0.6f ? 2u : 1u)
            {
                GraftSeat Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row), static_cast<int32_t>(Column), 1u, 1u);
                if (!Place.Vacant()) GrowStamen(Place, NormalizeAxis(Place.Normal + Mouth.Heading, Mouth.Heading), Throat * Blend(0.30f, 0.12f, Centre), 0.45f * Place.Radius, Profile.DiscPigment, Blend(Profile.Anther, Profile.DiscCentre, Centre), 1.25f);
            }
        }
        Site.Graft.Finalize(Grid);
        Site.Graft.CloseTip(Grid, 0.02f * Throat);
    }
    else
    {
        const uint32_t FirstRow = FirstInner + 1u;
        if (Profile.StamenCount > 0u && Openness > 0.35f)
        {
            const uint32_t Wanted = std::max(3u, static_cast<uint32_t>(static_cast<float>(Profile.StamenCount) * std::min(1.0f, 0.4f + 0.6f * Site.Resolution)));
            for (uint32_t Index = 0u; Index < Wanted; ++Index)
            {
                const uint32_t Row    = FirstRow + Index % StamenRows;
                const uint32_t Column = static_cast<uint32_t>(static_cast<float>(Index) * static_cast<float>(Columns) / static_cast<float>(Wanted) + 0.37f * static_cast<float>(Index % StamenRows)) % Columns;
                GraftSeat      Place  = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row), static_cast<int32_t>(Column), 1u, 1u);
                if (Place.Vacant()) continue;
                const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre - Mouth.Position, Mouth.Heading), Mouth.Side);
                GrowStamen(Place, OpenToward(Mouth.Heading, Radial, Profile.StamenOpening * Random.NextBetween(0.5f, 1.1f) * Openness), Profile.StamenLength * Scale * Random.NextBetween(0.82f, 1.08f), Profile.StamenRadius * Scale, Profile.Filament, Profile.Anther, 2.6f);
            }
        }
        Site.Graft.Finalize(Grid);
        if (Profile.StyleLength > 0.0f && Openness > 0.35f)
        {
            // 📝 The style continues the axis and carries the stigma lobes on its rounded end
            const GraftSeat Foot  = Site.Graft.OpenTip(Grid);
            const uint32_t  Lobes = std::max(4u, Profile.StigmaCount);
            AxisStation     Rings[5];
            constexpr float Shares[5] = { 0.0f, 0.25f, 0.90f, 0.97f, 1.0f };
            for (uint32_t Row = 0u; Row < 5u; ++Row) Rings[Row] = { Foot.Centre + Mouth.Heading * (Profile.StyleLength * Scale * Shares[Row]), Mouth.Heading, Mouth.Side, Mouth.Rise, Shares[Row], 0.0f };
            const float Thickness[5] = { 1.2f, 1.0f, 1.0f, 1.5f, 0.8f };
            LoftGrid    Style        = Site.Graft.Loft(&Foot, Rings, Lobes, 1u, StamenTissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t) { return FormulateRound(Turn, Profile.StyleRadius * Scale * Thickness[Row], Row < 2u ? Profile.Filament : Profile.Stigma); });
            for (uint32_t Index = 0u; Index < Profile.StigmaCount; ++Index)
            {
                GraftSeat Place = Site.Graft.OpenSeat(Style, 2, static_cast<int32_t>(Index), 1u, 1u);
                if (!Place.Vacant()) GrowStamen(Place, OpenToward(Mouth.Heading, Place.Normal, 48.0f), 5.5f * Profile.StyleRadius * Scale, 0.55f * Profile.StyleRadius * Scale, Profile.Stigma, Profile.Stigma, 1.0f);
            }
            Site.Graft.Finalize(Style);
            Site.Graft.CloseTip(Style, 0.3f * Profile.StyleRadius * Scale);
        }
        else
        {
            Site.Graft.CloseTip(Grid, 0.0f);
        }
    }
    ++Site.FlowerCount;
    if (Openness > 0.7f) Site.MarkFocus(TissueCategory::Petal, Mouth.Position, Mouth.Heading, Reach);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          FRUITS
//------------------------------------------------------------------------------------------------------------------------

void GrowFruit(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const FruitProfile& Profile, float Scale, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Fruit, Profile.Roughness, 0.15f, 0.30f);
    const uint32_t Columns = std::max(Site.ResolveSegments(1.6f * Profile.Columns, 10u), static_cast<uint32_t>(Profile.Ribs * 6.0f));
    const uint32_t Rows    = Site.ResolveSegments(1.5f * Profile.Rows, 10u);
    const float    Length  = Profile.Length * Scale;
    const float    Radius  = Profile.Radius * Scale;
    AxisCourse     Course  { .Length = Length, .Aim = Aim, .EaseLength = 0.25f * Length, .Fall = ConvertDegrees(Profile.Bend), .StepCount = 16u };
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, SelectPerpendicular(Aim), Course, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * 0.5f * (1.0f - std::cos(π * std::min(0.97f, static_cast<float>(Row) / static_cast<float>(Rows - 1u)))));
    const float Brightness = 1.0f + 0.12f * Random.NextSigned();
    LoftGrid    Grid       = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Along  = Station.Along;
        const float Share  = Along < Profile.Widest ? Along / Profile.Widest : (1.0f - Along) / (1.0f - Profile.Widest);
        const float End    = Along < Profile.Widest ? Profile.NeckRadius : Profile.TipRadius;
        float       Extent = Radius * Blend(End, 1.0f, std::sqrt(std::max(0.0f, 1.0f - (1.0f - Share) * (1.0f - Share))));
        if (Profile.Ribs > 0.0f) Extent *= 1.0f - Profile.RibRelief * (0.5f - 0.5f * std::cos(τ * Turn * Profile.Ribs));
        if (Profile.Wobble > 0.0f) Extent *= 1.0f - Profile.Wobble * (0.5f + 0.5f * std::cos(τ * Along * Profile.WobbleCount));
        Axis3D Pigment     = Along < 0.5f ? Blend(Profile.Foot, Profile.Body, EvaluateRamp(0.0f, 0.4f, Along)) : Blend(Profile.Body, Profile.Tip, EvaluateRamp(0.72f, 1.0f, Along));
        if (Profile.Stripes > 0.0f) Pigment = Pigment * (1.0f - Profile.Stripes * EvaluateRamp(-0.2f, 0.4f, std::sin(τ * Turn * 9.0f + 2.0f * std::sin(9.0f * Along))));
        SectionPoint Point = FormulateRound(Turn, Extent, Pigment * Brightness);
        Point.Rise        *= Profile.Flatness;
        return Point;
    });
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, Profile.TipRadius >= 0.40f ? -0.14f * Length : 0.0f); // 📝 A wide end is the scar of the flower and lies in a hollow
    ++Site.FruitCount;
    Site.MarkFocus(TissueCategory::Fruit, Path.Interpolate(0.5f * Length).Position, Aim, std::max(Radius, 0.5f * Length));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          RACEMES
//------------------------------------------------------------------------------------------------------------------------

void GrowRaceme(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const RacemeProfile& Profile, float Scale, GrowthRandom& Random, uint32_t Level)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Stem, 0.55f, 0.05f, 0.45f);
    const float    Length  = Profile.Length * Scale;
    const float    Radius  = Profile.Radius * Scale;
    const uint32_t Columns = Site.ResolveSegments(Level == 0u ? 12.0f : 8.0f, 6u);
    const float    Bare    = Level == 0u ? Profile.FloretFrom : 0.18f;
    const uint32_t Florets = Level == 0u ? Profile.FloretCount : static_cast<uint32_t>(static_cast<float>(Profile.FloretCount) * Profile.BranchLength * 1.2f);
    // 📝 Rows are dense enough for one free cell per floret in every spiral turn
    const uint32_t Rows    = std::clamp(static_cast<uint32_t>(static_cast<float>(Florets) * 2.6f / (static_cast<float>(Columns) * 0.5f * (1.0f - Bare))) + 8u, 12u, 220u);
    AxisCourse     Course  { .Length = Length, .Aim = Aim, .EaseLength = std::min(0.10f * Length, 3.0f * Seat.Radius), .Fall = ConvertDegrees(Level == 0u ? Profile.Fall : Profile.BranchFall), .Wander = Profile.Wander, .StepCount = 28u };
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, SelectPerpendicular(Aim), Course, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        return FormulateRound(Turn, Radius * Blend(1.0f, 0.30f, std::pow(Station.Along, 1.3f)), Blend(Profile.Stalk, Profile.StalkTip, Station.Along));
    });
    if (Level == 0u)
    {
        for (uint32_t Index = 0u; Index < Profile.BractCount; ++Index)
        {
            const float Along = 0.04f + (Bare - 0.04f) * static_cast<float>(Index) / static_cast<float>(Profile.BractCount);
            GraftSeat   Place = Site.Graft.ClaimSeat(Grid, Along * static_cast<float>(Rows - 1u), Random.NextUnit() + static_cast<float>(Index) * 0.381966f, 1u, 2u, 3u);
            if (!Place.Vacant()) GrowBlade(Site, Place, OpenToward(Path.Interpolate(Along * Length).Heading, Place.Normal, 28.0f), Path.Interpolate(Along * Length).Heading, Profile.Bract, Scale * Blend(1.0f, 0.5f, Along), TissueCategory::Leaf, Random);
        }
        for (uint32_t Index = 0u; Index < Profile.BranchCount; ++Index)
        {
            const float Along = Profile.BranchFrom + (0.94f - Profile.BranchFrom) * static_cast<float>(Index) / static_cast<float>(Profile.BranchCount);
            GraftSeat   Place = Site.Graft.ClaimSeat(Grid, Along * static_cast<float>(Rows - 1u), static_cast<float>(Index) * 0.381966f, 1u, 2u, 3u);
            if (Place.Vacant()) continue;
            RacemeProfile Branch = Profile;
            Branch.Length        = Profile.Length * Profile.BranchLength * Blend(1.0f, 0.42f, (Along - Profile.BranchFrom) / (1.0f - Profile.BranchFrom)) * Random.NextBetween(0.85f, 1.15f);
            Branch.Radius        = Profile.Radius * 0.45f;
            GrowRaceme(Site, Place, OpenToward(Path.Interpolate(Along * Length).Heading, Place.Normal, Profile.BranchOpening), Branch, Scale, Random, 1u);
        }
    }
    if (Florets > 0u)
    {
        const bool Muted = Site.FocusMuted;
        Site.FocusMuted  = true;
        for (uint32_t Index = 0u; Index < Florets; ++Index)
        {
            const float Share = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Florets);
            const float Along = Bare + (0.97f - Bare) * Share;
            GraftSeat   Place = Site.Graft.ClaimSeat(Grid, Along * static_cast<float>(Rows - 1u), static_cast<float>(Index) * 0.381966f, 1u, 1u, 4u);
            if (Place.Vacant()) continue;
            const Axis3D Axis     = Path.Interpolate(Along * Length).Heading;
            const float  Openness = Profile.EvenAge ? Random.NextBetween(0.82f, 1.0f) : Saturate(1.25f - 1.35f * Share + 0.12f * Random.NextSigned());
            GrowFlower(Site, Place, OpenToward(Axis, Place.Normal, Blend(Profile.FloretOpening, Profile.YoungOpening, Share * Share) + 6.0f * Random.NextSigned()), Profile.Floret, Scale * Profile.FloretScale * Blend(1.0f, Profile.TipScale, Share), Openness, Random);
        }
        Site.FocusMuted  = Muted;
        if (Level == 0u) Site.MarkFocus(TissueCategory::Petal, Path.Interpolate(Length * Blend(Bare, 1.0f, 0.28f)).Position, Axis3D { 0.0f, -1.0f, 0.2f }, std::max(0.15f * Length * (1.0f - Bare), 2.5f * Profile.Floret.TubeLength * Profile.FloretScale * Scale));
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.004f * Length);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                           ROOTS
//------------------------------------------------------------------------------------------------------------------------

void GrowRoot(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, float Length, float Radius, const RootProfile& Profile, uint32_t Level, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue   = Site.RegisterTissue(TissueCategory::Root, 0.88f, 0.0f, 0.9f);
    const uint32_t Columns  = Site.ResolveSegments(Level == 0u ? 9.0f : 6.0f, 4u);
    const uint32_t Branches = Level == 0u ? Profile.BranchCount : (Level == 1u ? Profile.BranchCount / 3u : 0u);
    const uint32_t Rows     = std::max(Site.ResolveSegments(Level == 0u ? 26.0f : 14.0f, 8u), 3u * Branches + 5u);
    AxisCourse     Course   { .Length = Length, .Aim = Aim, .EaseLength = std::min(0.15f * Length, 3.0f * Seat.Radius), .Fall = 0.22f, .Wander = Level == 0u ? 0.16f : 0.24f, .StepCount = 30u };
    AxisPath       Path     = AxisPath::Trace(Seat.Centre, Seat.Normal, SelectPerpendicular(Aim), Course, Random);
    for (AxisStation& Station : Path.Stations) Station.Position.Z = std::min(Station.Position.Z, Blend(Seat.Centre.Z, std::min(Seat.Centre.Z, -2.2f * Radius), Saturate(Station.Along * 8.0f)));
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * std::pow(static_cast<float>(Row) / static_cast<float>(Rows - 1u), 1.2f));
    const uint32_t NoiseSeed = Random.NextBits();
    LoftGrid       Grid      = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Knots = 1.0f + 0.16f * EvaluateNoise(Station.Position + Station.Side * (Radius * std::cos(τ * Turn)), 0.35f / Radius, NoiseSeed);
        return FormulateRound(Turn, std::max(0.0004f, Radius * std::pow(1.0f - 0.96f * Station.Along, 0.8f)) * Knots, Blend(Profile.Pigment, Profile.TipPigment, Station.Along) * (0.85f + 0.3f * (Knots - 0.84f)));
    });
    for (uint32_t Index = 0u; Index < Branches; ++Index)
    {
        const float Along = 0.16f + 0.76f * (static_cast<float>(Index) + 0.6f * Random.NextUnit()) / static_cast<float>(Branches);
        GraftSeat   Place = Site.Graft.ClaimSeat(Grid, std::pow(Along, 1.0f / 1.2f) * static_cast<float>(Rows - 1u), Random.NextUnit(), 1u, 1u, 3u);
        if (Place.Vacant()) continue;
        const Axis3D Outward = NormalizeAxis(Place.Normal - SkywardAxis * 0.4f, Place.Normal);
        GrowRoot(Site, Place, OpenToward(Path.Interpolate(Along * Length).Heading, Outward, Random.NextBetween(35.0f, 65.0f)), Length * Blend(0.50f, 0.18f, Along) * Random.NextBetween(0.7f, 1.2f), Radius * 0.42f * (1.0f - 0.5f * Along), Profile, Level + 1u, Random);
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.004f * Length);
}

GraftSeat GrowTaproot(GraftedSite& Site, Axis3D Origin, float CrownRadius, float Elevation, uint32_t Columns, const RootProfile& Profile, std::span<const float> OffshootTurns, float OffshootRadius, std::vector<GraftSeat>* Offshoots)
{
    GrowthRandom   Random    = Site.Random.Derive(0x5007u + static_cast<uint64_t>(std::abs(Origin.X) * 1.0e4f) + static_cast<uint64_t>(std::abs(Origin.Y) * 1.0e7f));
    const uint32_t Tissue    = Site.RegisterTissue(TissueCategory::Root, 0.88f, 0.0f, 0.9f);
    const float    Depth     = Profile.Depth * (0.6f + 0.4f * Site.Configuration.RootExtent);
    const uint32_t Rows      = std::max(Site.ResolveSegments(26.0f, 14u), 12u + 2u * Profile.LateralCount / std::max(1u, Columns / 4u));
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Swerve    = Random.NextBetween(-0.12f, 0.12f) * Depth;
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Along  = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Below  = 1.0f - Along;
        Stations[Row]      = { Origin + Axis3D { Swerve * Below * Below, 0.6f * Swerve * std::sin(3.0f * Below), Blend(Elevation, -Depth, std::pow(Below, 1.6f)) }, SkywardAxis, { 1, 0, 0 }, { 0, 1, 0 }, Along, Along * Depth };
    }
    LoftGrid Grid = Site.Graft.Loft(nullptr, Stations, Columns, 0u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Below  = 1.0f - Station.Along;
        // 📝 Upright walls under the stem, a rounded shoulder, then the taproot: no rim where stem and root meet
        const float Sunk   = (Elevation - (Station.Position.Z - Origin.Z)) / (0.95f * CrownRadius);
        const float Neck   = Profile.Bulge > 0.20f ? 1.0f : Blend(0.55f, 1.0f, std::exp(-Sunk * Sunk));
        const float Taper  = std::max(0.05f, Neck * std::pow(1.0f - Below * 0.97f, Profile.Taper)) + Profile.Bulge * std::exp(-28.0f * (Below - 0.30f) * (Below - 0.30f));
        const Axis3D Point = Station.Position + Axis3D { std::cos(τ * Turn), std::sin(τ * Turn), 0.0f } * CrownRadius;
        const float Knots  = 1.0f + 0.10f * EvaluateRamp(0.0f, 0.15f, Below) * EvaluateNoise(Point, 1.4f / CrownRadius, NoiseSeed);
        return FormulateRound(Turn, CrownRadius * Taper * Knots, Blend(Profile.TipPigment, Profile.Pigment, EvaluateRamp(0.0f, 0.5f, Station.Along)) * (0.4f + 0.6f * Knots));
    });
    Site.Graft.CloseFoot(Grid, 0.06f * Depth);
    const float ColumnWidth = τ * CrownRadius / static_cast<float>(Columns);
    for (const float Turn : OffshootTurns)
    {
        const uint32_t Span = std::clamp(static_cast<uint32_t>(std::lround(2.0f * OffshootRadius / ColumnWidth)), 2u, Columns / 4u);
        if (Offshoots != nullptr) Offshoots->push_back(Site.Graft.ClaimSeat(Grid, 0.62f * static_cast<float>(Rows - 1u), Turn - std::floor(Turn), 3u, Span, 6u));
    }
    for (uint32_t Index = 0u; Index < Profile.LateralCount; ++Index)
    {
        // 📝 Most lateral roots leave just below the surface, where rare rain reaches them
        const float    Below  = 0.10f + 0.55f * std::pow(Random.NextUnit(), 1.7f);
        const float    Radius = Profile.LateralRadius * Random.NextBetween(0.7f, 1.2f);
        const uint32_t Span   = std::clamp(static_cast<uint32_t>(std::lround(2.4f * Radius / ColumnWidth)), 1u, std::max(1u, Columns / 5u));
        GraftSeat      Place  = Site.Graft.ClaimSeat(Grid, (1.0f - Below) * static_cast<float>(Rows - 1u), (static_cast<float>(Index) + 0.4f * Random.NextUnit()) / static_cast<float>(Profile.LateralCount), Span > 2u ? 2u : 1u, Span, 5u);
        if (Place.Vacant()) continue;
        const Axis3D Outward = NormalizeAxis(Axis3D { Place.Normal.X, Place.Normal.Y, 0.0f }, Place.Normal);
        GrowRoot(Site, Place, OpenToward(Outward, -SkywardAxis, Profile.LateralDip * Random.NextBetween(0.4f, 1.8f)), Profile.LateralLength * Site.Configuration.RootExtent * Random.NextBetween(0.6f, 1.25f), Radius, Profile, 0u, Random);
    }
    Site.Graft.Finalize(Grid);
    Site.MarkFocus(TissueCategory::Root, Origin - SkywardAxis * (0.35f * Depth), Axis3D { 0.0f, -1.0f, 0.1f }, std::max(0.6f * Depth, 0.4f * Profile.LateralLength));
    return Site.Graft.OpenTip(Grid);
}

} // namespace Frontier::GeometrySpace::Grafted
