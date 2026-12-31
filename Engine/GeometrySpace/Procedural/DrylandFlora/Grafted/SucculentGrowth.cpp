/*============================================================================================================================================
                                                            SUCCULENTGROWTH.CPP
============================================================================================================================================*/
// 🧩 Construction of ribbed bodies, pads, rosettes and crowns

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/SucculentGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       RIBBED BODY
//------------------------------------------------------------------------------------------------------------------------

std::vector<GraftSeat> GrowBody(GraftedSite& Site, const GraftSeat& Seat, const BodyProfile& Profile, AxisCourse Course, const BlossomPlacement& Blossom, std::span<const SeatRequest> Requests, GrowthRandom& Random)
{
    std::vector<GraftSeat> Results(Requests.size());
    if (Seat.Vacant()) return Results;
    const uint32_t Tissue       = Site.RegisterTissue(TissueCategory::Stem, Profile.Roughness, 0.08f, Profile.Grain);
    const uint32_t PerRib       = std::max(6u, 2u * Site.ResolveSegments(0.5f * Profile.ColumnsPerRib, 3u));
    const uint32_t Columns      = PerRib * Profile.RibCount;
    const uint32_t PerAreole    = Site.Resolution >= 1.4f ? 6u : (Site.Resolution >= 0.9f ? 4u : 3u);
    const float    Stride       = Profile.Spacing / static_cast<float>(PerAreole);
    const float    Dome         = std::min(Profile.DomeHeight * Profile.Radius, 0.92f * Profile.Height);
    const float    FootLength   = std::max(0.001f, std::min(Profile.FootLength * Profile.Height, Profile.Height - Dome));

    // 📝 Walk the outline of the body in equal steps, so areoles keep their distance over the dome
    struct OutlinePoint { float Arc; float Radius; float Walked; };
    std::vector<OutlinePoint> Outline {};
    const auto MeasureRadius = [&](float Arc)
    {
        const float Foot = Arc < FootLength ? Blend(Profile.FootShare, 1.0f, std::sin(0.5f * π * Arc / FootLength)) : 1.0f;
        const float Up   = Arc - (Profile.Height - Dome);
        return Profile.Radius * Foot * Blend(1.0f, Profile.TipShare, Saturate(Arc / (Profile.Height - Dome))) * (Up > 0.0f ? std::sqrt(std::max(0.0f, 1.0f - (Up / Dome) * (Up / Dome))) : 1.0f);
    };
    float Walked = 0.0f;
    for (float Arc = 0.0f; Arc < Profile.Height - Dome; Arc += Stride)
    {
        Outline.push_back({ Arc, MeasureRadius(Arc), Walked });
        Walked += Stride;
    }
    for (float Angle = 0.0f; Angle < 0.44f * π;)
    {
        const float Radius = std::cos(Angle) * MeasureRadius(Profile.Height - Dome);
        Outline.push_back({ Profile.Height - Dome + Dome * std::sin(Angle) - Profile.Dent * Profile.Radius * EvaluateRamp(0.25f * π, 0.44f * π, Angle), std::max(0.02f * Profile.Radius, Radius), Walked });
        const float Speed = std::sqrt(Profile.Radius * Profile.Radius * std::sin(Angle) * std::sin(Angle) + Dome * Dome * std::cos(Angle) * std::cos(Angle));
        Angle  += std::max(0.004f, Stride / std::max(1.0e-5f, Speed));
        Walked += Stride;
    }
    const uint32_t Rows = static_cast<uint32_t>(Outline.size());
    Course.Length       = Profile.Height;
    Course.StepCount    = std::max(24u, Course.StepCount);
    const AxisPath Path = AxisPath::Trace(Seat.Centre, Seat.Normal, Axis3D { 1.0f, 0.02f, 0.0f }, Course, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Outline[Row].Arc);

    const uint32_t NoiseSeed = Random.NextBits();
    const float    Shrink    = 1.0f + 0.55f * Site.Configuration.Drought;
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 4u, Tissue, [&](const AxisStation& Station, uint32_t Row, float Turn, uint32_t)
    {
        const OutlinePoint& Here   = Outline[Row];
        const float Rib    = Turn * static_cast<float>(Profile.RibCount);
        const float Phase  = 2.0f * std::abs(Rib - std::round(Rib));
        const float Valley = std::pow(std::sin(0.5f * π * Phase), Profile.RibSharpness);
        const int32_t Rank = static_cast<int32_t>(std::lround(Rib));
        const float Beat   = Here.Walked / Profile.Spacing + (Rank % 2 != 0 ? 0.5f : 0.0f);
        const float Swell  = 0.5f - 0.5f * std::cos(τ * Beat);
        float       Extent = 1.0f - Profile.RibDepth * Shrink * Valley - Profile.Notch * (1.0f - Swell) * (1.0f - 0.7f * Valley);
        if (Profile.Constriction > 0.0f)
        {
            const float Joint = Here.Arc / Profile.ConstrictionSpacing;
            const float Off   = (Joint - std::round(Joint)) * Profile.ConstrictionSpacing / Profile.Radius;
            if (Joint > 0.5f) Extent *= 1.0f - Profile.Constriction * std::exp(-14.0f * Off * Off);
        }
        const float  Angle  = τ * (Turn + Profile.RibTwist * Here.Walked);
        const Axis3D Point  = Station.Position + (Station.Side * std::cos(Angle) + Station.Rise * std::sin(Angle)) * Here.Radius;
        const float  Uneven = Arboreal::EvaluateLatticeNoise(Point * (1.6f / Profile.Radius), NoiseSeed);
        const float  Fine   = Arboreal::EvaluateLatticeNoise(Point * ((Profile.Mottle > 0.0f ? 22.0f : 7.0f) / Profile.Radius), NoiseSeed + 5u);
        Extent             *= 1.0f + 0.018f * Uneven;

        const float Along   = Here.Walked / Walked;
        Axis3D Pigment      = Blend(Profile.Crest, Profile.Furrow, EvaluateRamp(0.1f, 0.95f, Valley));
        Pigment             = Blend(Pigment, Profile.Young, EvaluateRamp(0.80f, 1.0f, Along));
        if (Profile.Mottle > 0.0f) Pigment = Blend(Pigment, Axis3D { 0.62f, 0.62f, 0.55f }, Profile.Mottle * EvaluateRamp(0.12f, 0.34f, Fine));
        if (Profile.BandShare > 0.0f) Pigment = Blend(Pigment, Profile.Band, Profile.BandShare * EvaluateRamp(-0.1f, 0.7f, std::sin(τ * Here.Walked / (3.4f * Profile.Spacing) + 2.2f * Valley + 1.4f * Fine)));
        const float Cork    = Profile.CorkShare <= 0.0f ? 0.0f : EvaluateRamp(1.25f, 0.55f, (Along + 0.10f * Uneven) / Profile.CorkShare);
        Pigment             = Blend(Pigment, Profile.Cork, Cork);
        if (Profile.CrownWool > 0.0f) Pigment = Blend(Pigment, Profile.Areole.Wool, EvaluateRamp(1.0f - Profile.CrownWool, 1.0f - 0.45f * Profile.CrownWool, Along));
        Pigment             = Pigment * (1.0f + 0.10f * Uneven + 0.06f * Fine);
        return SectionPoint { Here.Radius * Extent * std::cos(Angle), Here.Radius * Extent * std::sin(Angle), 0.0f, Pigment };
    });

    for (std::size_t Index = 0u; Index < Requests.size(); ++Index)
    {
        const SeatRequest& Request = Requests[Index];
        const float    Row         = Request.Along * static_cast<float>(Rows - 1u);
        const float    Radius      = Outline[std::min(Rows - 1u, static_cast<uint32_t>(Row))].Radius;
        const uint32_t RowSpan     = std::clamp(static_cast<uint32_t>(std::lround(1.9f * Request.Radius / Stride)), 1u, Rows / 3u + 1u);
        const uint32_t ColumnSpan  = std::clamp(static_cast<uint32_t>(std::lround(1.9f * Request.Radius * static_cast<float>(Columns) / (τ * std::max(1.0e-4f, Radius)))), 2u, std::max(2u, Columns / 3u));
        Results[Index]             = Site.Graft.ClaimSeat(Grid, Row, Request.Turn, RowSpan, ColumnSpan, 10u);
    }

    const uint32_t AreoleRows = Rows / PerAreole;
    for (uint32_t Level = 0u; Level < AreoleRows; ++Level)
    {
        for (uint32_t Rib = 0u; Rib < Profile.RibCount; ++Rib)
        {
            const uint32_t Row   = Level * PerAreole + PerAreole / 2u - (Rib % 2u != 0u ? PerAreole / 2u : 0u);
            if (Row < 5u || Row + 2u >= Rows) continue;
            const float    Along = Outline[Row].Walked / Walked;
            GraftSeat      Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row) - 1, static_cast<int32_t>(Rib * PerRib) - 1, 2u, 2u);
            if (Place.Vacant()) continue;
            const float Scale = Blend(0.55f, 1.0f, Saturate(1.3f * Outline[Row].Radius / Profile.Radius));
            if (Along >= Blossom.From && Along <= Blossom.To && (Blossom.Flower != nullptr || Blossom.Fruit != nullptr))
            {
                const Axis3D Aim   = NormalizeAxis(Place.Normal + Stations[Row].Heading * 0.35f, Place.Normal);
                const bool   Ripe  = Random.NextChance(Blossom.Share * Site.Configuration.Fruiting);
                const bool   Open  = Random.NextChance(Blossom.Share * Site.Configuration.Flowering);
                if (Blossom.Flower != nullptr && Open)
                {
                    GrowFlower(Site, Place, Aim, *Blossom.Flower, Blossom.Scale * Random.NextBetween(0.88f, 1.08f), Random.NextChance(0.72f) ? Random.NextBetween(0.8f, 1.0f) : Random.NextBetween(0.0f, 0.3f), Random);
                    continue;
                }
                if (Blossom.Fruit != nullptr && Ripe)
                {
                    GrowFruit(Site, Place, Aim, *Blossom.Fruit, Blossom.Scale * Random.NextBetween(0.8f, 1.1f), Random);
                    continue;
                }
            }
            if (Along < Profile.BareBelow)
            {
                Site.Graft.CloseSeat(Place);
                continue;
            }
            GrowAreole(Site, Place, Profile.Areole, Scale, Random);
        }
    }
    Site.Graft.Finalize(Grid);
    if (Profile.OpenCrown) Results.push_back(Site.Graft.OpenTip(Grid));
    else Site.Graft.CloseTip(Grid, 0.0f);
    const uint32_t Middle = static_cast<uint32_t>(0.72f * static_cast<float>(Rows));
    Site.MarkFocus(TissueCategory::Spine, Stations[Middle].Position - Stations[Middle].Rise * Outline[Middle].Radius, Axis3D { 0.0f, -1.0f, 0.15f }, std::clamp(2.6f * Profile.Spacing, 0.02f, 0.14f));
    return Results;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          PADS
//------------------------------------------------------------------------------------------------------------------------

std::vector<GraftSeat> GrowPad(GraftedSite& Site, const GraftSeat& Seat, const PadProfile& Profile, Axis3D Aim, Axis3D Flank, std::span<const SeatRequest> Requests, GrowthRandom& Random)
{
    std::vector<GraftSeat> Results(Requests.size());
    if (Seat.Vacant()) return Results;
    const uint32_t Tissue   = Site.RegisterTissue(TissueCategory::Stem, 0.46f, 0.12f, 0.35f);
    const uint32_t Step     = Site.Resolution >= 1.4f ? 6u : 4u; // [cnt] - Columns and rows between areoles
    const uint32_t PerFace  = std::max(2u, static_cast<uint32_t>(std::lround(Profile.Width / Profile.Spacing))) * Step;
    const uint32_t Columns  = 2u * PerFace;
    const uint32_t Rows     = std::max(4u, static_cast<uint32_t>(std::lround(1.15f * Profile.Length / Profile.Spacing))) * Step + 1u;
    AxisCourse     Course   { .Length = Profile.Length, .Aim = Aim, .EaseLength = 0.12f * Profile.Length, .Wander = 0.02f, .StepCount = 20u };
    const AxisPath Path     = AxisPath::Trace(Seat.Centre, Seat.Normal, Flank, Course, Random);
    std::vector<AxisStation> Stations(Rows);
    std::vector<float>       Widths(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Even  = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Along = Blend(Even, 0.5f - 0.5f * std::cos(π * std::min(0.985f, Even)), 0.62f);
        Stations[Row]     = Path.Interpolate(Along * Profile.Length);
        const float Round = std::sqrt(std::max(0.0f, 1.0f - (2.0f * Along - 1.0f) * (2.0f * Along - 1.0f)));
        const float Foot  = Profile.FootWidth / Profile.Width * std::exp(-9.0f * Along);
        Widths[Row]       = std::max(0.04f, Round * (1.0f - Profile.Obovate + 2.0f * Profile.Obovate * Along) + Foot);
    }
    const uint32_t NoiseSeed  = Random.NextBits();
    const float    Brightness = 1.0f + 0.12f * Random.NextSigned();
    const float    Warp       = 0.05f * Random.NextSigned();
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 4u, Tissue, [&](const AxisStation& Station, uint32_t Row, float Turn, uint32_t Column)
    {
        const bool  Upper   = Column < PerFace;
        const float Linear  = Turn < 0.5f ? 1.0f - 4.0f * Turn : 4.0f * Turn - 3.0f;
        const float Across  = Blend(std::cos(τ * Turn), Linear, 0.60f);
        const float Half    = 0.5f * Profile.Width * Widths[Row];
        const float Body    = 0.5f * Profile.Thickness * Blend(1.35f, 0.82f, Station.Along) * std::min(1.0f, std::sqrt(Widths[Row]) * 1.15f);
        const float Swell   = std::pow(std::max(0.0f, 1.0f - std::pow(std::abs(Across), 2.6f)), 0.5f);
        const float BeatU   = static_cast<float>(Column % PerFace) / static_cast<float>(Step);
        const float BeatV   = static_cast<float>(Row) / static_cast<float>(Step) + (static_cast<uint32_t>(BeatU) % 2u != 0u ? 0.5f : 0.0f);
        const float Bump    = 0.25f * (1.0f - std::cos(τ * BeatU)) * (1.0f - std::cos(τ * BeatV));
        const Axis3D Point  = Station.Position + Station.Side * (Half * Across);
        const float Uneven  = Arboreal::EvaluateLatticeNoise(Point * (2.4f / Profile.Width), NoiseSeed);
        const float Crease  = Profile.Wrinkle * std::sin(70.0f * Station.Along + 6.0f * Uneven);
        const float Depth   = Body * (Swell + Profile.Relief * Bump * Swell + 0.06f * Uneven * Swell + Crease * 0.1f * Swell);
        Axis3D Pigment      = Blend(Profile.Body, Profile.Young, EvaluateRamp(0.55f, 1.0f, Station.Along) * 0.6f);
        Pigment             = Blend(Pigment, Profile.Margin, EvaluateRamp(0.80f, 1.0f, std::abs(Across)) * 0.55f);
        SectionPoint Result {};
        Result.Side    = Half * Across;
        Result.Rise    = (Upper ? Depth : -Depth) + Warp * Half * Across * Across;
        Result.Pigment = Pigment * (Brightness * (1.0f + 0.12f * Uneven));
        return Result;
    });
    for (std::size_t Index = 0u; Index < Requests.size(); ++Index)
    {
        // 📝 New pads and fruits leave the narrow edge: the opening spans both faces around the margin
        const SeatRequest& Request  = Requests[Index];
        const float        RowPitch = Profile.Length / static_cast<float>(Rows);
        const uint32_t     RowSpan  = std::clamp(static_cast<uint32_t>(std::lround(1.7f * Request.Radius / RowPitch)), 1u, Step);
        Results[Index]              = Site.Graft.ClaimSeat(Grid, Request.Along * static_cast<float>(Rows - 1u), Request.Turn, RowSpan, 2u, 6u);
    }
    for (uint32_t Face = 0u; Face < 2u; ++Face)
    {
        for (uint32_t Rank = 0u; Rank * Step < PerFace; ++Rank)
        {
            for (uint32_t Level = 1u; Level * Step + 2u < Rows; ++Level)
            {
                const uint32_t Row = Level * Step + (Rank % 2u != 0u ? Step / 2u : 0u);
                if (Row < 5u || Row + 2u >= Rows) continue;
                GraftSeat Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row) - 1, static_cast<int32_t>(Face * PerFace + Rank * Step + Step / 2u) - 1, 2u, 2u);
                if (Place.Vacant()) continue;
                AreoleProfile Areole = Profile.Areole;
                if (Stations[Row].Along < Profile.SpinyFrom) Areole.Central.Count = 0u;
                else if (Areole.Central.Count > 1u) Areole.Central.Count = 1u + static_cast<uint32_t>(Random.NextUnit() * static_cast<float>(Areole.Central.Count));
                GrowAreole(Site, Place, Areole, Blend(0.8f, 1.0f, Widths[Row]), Random);
            }
        }
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.004f * Profile.Length);
    const AxisStation Middle = Path.Interpolate(0.62f * Profile.Length);
    Site.MarkFocus(TissueCategory::Spine, Middle.Position, Middle.Rise.Y < 0.0f ? Middle.Rise : -Middle.Rise, 2.0f * Profile.Spacing);
    return Results;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         ROSETTES
//------------------------------------------------------------------------------------------------------------------------

GraftSeat GrowRosette(GraftedSite& Site, const GraftSeat& Seat, const RosetteProfile& Profile, float Scale, GrowthRandom& Random)
{
    if (Seat.Vacant()) return {};
    constexpr uint32_t Columns = 40u;
    const uint32_t Tissue      = Site.RegisterTissue(TissueCategory::Bark, 0.80f, 0.0f, 0.8f);
    const float    Radius      = Profile.StemRadius * Scale;
    const float    Foot        = Profile.Leaf.Width * Profile.Leaf.FootWidth * Scale;
    const uint32_t Span        = std::clamp(static_cast<uint32_t>(std::lround(0.80f * Foot / (τ * Radius) * static_cast<float>(Columns))), 2u, Columns / 4u);
    const uint32_t Rows        = static_cast<uint32_t>(static_cast<float>(Profile.LeafCount * (Span + 1u)) * 1.45f / static_cast<float>(Columns)) + 8u;
    const float    Dome        = Profile.DomeHeight * Radius;
    // 📝 Leaves need room for their own thickness, so many thick leaves lengthen the stem
    const float    Height      = std::max(Profile.StemHeight * Scale, 0.55f * Profile.Leaf.Thickness * Scale * static_cast<float>(Profile.LeafCount * Span) / static_cast<float>(Columns) - Dome);
    const Axis3D   Axis        = Seat.Normal;
    const Axis3D   Side        = SelectPerpendicular(Axis);
    std::vector<AxisStation> Stations(Rows);
    std::vector<float>       Radii(Rows);
    const float              Split = Height / (Height + 1.35f * Dome);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Along = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Angle = Along <= Split ? 0.0f : 0.46f * π * (Along - Split) / (1.0f - Split);
        const float Lift  = Along <= Split ? Height * Along / std::max(0.001f, Split) : Height + Dome * std::sin(Angle);
        Stations[Row]     = { Seat.Centre + Axis * Lift, Axis, Side, EvaluateCross(Axis, Side), Along, Lift };
        Radii[Row]        = Radius * std::cos(Angle);
    }
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t)
    {
        return SectionPoint { Radii[Row] * std::cos(τ * Turn), Radii[Row] * std::sin(τ * Turn), 0.0f, Profile.StemPigment };
    });
    const uint32_t Dead = static_cast<uint32_t>(Profile.DryShare * static_cast<float>(Profile.LeafCount));
    float          Turn = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Profile.LeafCount; ++Index)
    {
        const float Share = static_cast<float>(Index) / static_cast<float>(std::max(1u, Profile.LeafCount - 1u));
        Turn             += Profile.TurnStep + 0.012f * Random.NextSigned();
        GraftSeat   Place = Site.Graft.ClaimSeat(Grid, 2.0f + Share * static_cast<float>(Rows - 5u), Turn - std::floor(Turn), 1u, Span, 5u);
        if (Place.Vacant()) continue;
        const Axis3D Radial    = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, Axis), Side);
        const bool   Withered  = Index < Dead;
        const float  Living    = Dead >= Profile.LeafCount ? 0.0f : Saturate((static_cast<float>(Index) - static_cast<float>(Dead)) / static_cast<float>(std::max(1u, Profile.LeafCount - 1u - Dead)));
        const float  Elevation = (Withered ? Blend(Profile.DryAngle, Profile.OuterAngle - 12.0f, static_cast<float>(Index) / static_cast<float>(std::max(1u, Dead))) : Blend(Profile.OuterAngle, Profile.InnerAngle, std::pow(Living, 0.85f))) + Profile.AngleSpread * Random.NextSigned();
        const Axis3D Aim       = NormalizeAxis(Radial * std::cos(ConvertDegrees(Elevation)) + Axis * std::sin(ConvertDegrees(Elevation)), Radial);
        const Axis3D Upper     = NormalizeAxis(Axis * std::cos(ConvertDegrees(Elevation)) - Radial * std::sin(ConvertDegrees(Elevation)), Axis);
        const float  Size      = Blend(Profile.OuterScale, 1.0f, EvaluateRamp(0.0f, 0.30f, Living)) * Blend(1.0f, Profile.InnerScale, EvaluateRamp(0.45f, 1.0f, Living)) * Random.NextBetween(0.93f, 1.05f);
        BladeProfile Leaf      = Profile.Leaf;
        const float  Dry       = Withered ? 1.0f : 0.8f * Site.Configuration.Drought * EvaluateRamp(0.35f, 0.0f, Living);
        if (Dry > 0.0f)
        {
            Leaf.Body      = Blend(Leaf.Body, Profile.DryPigment, Withered ? 1.0f : 0.5f * Dry);
            Leaf.Foot      = Blend(Leaf.Foot, Profile.DryPigment, Withered ? 1.0f : 0.3f * Dry);
            Leaf.Tip       = Blend(Leaf.Tip, Profile.DryPigment, Dry);
            Leaf.Underside = Blend(Leaf.Underside, Profile.DryPigment, Dry);
        }
        if (Withered) Leaf.Translucency = 0.2f;
        GrowBlade(Site, Place, Aim, Upper, Leaf, Scale * Size, TissueCategory::Leaf, Random);
    }
    Site.Graft.Finalize(Grid);
    const float Reach = Profile.Leaf.Length * Scale;
    Site.MarkFocus(TissueCategory::Leaf, Seat.Centre + Axis * (Height + 0.35f * Reach), Axis3D { 0.0f, -0.8f, 0.6f }, 0.42f * Reach);
    return Site.Graft.OpenTip(Grid);
}

LoftGrid GrowCrown(GraftedSite& Site, const GraftSeat& Seat, float Radius, float Height, uint32_t Columns, uint32_t Rows, Axis3D Pigment, TissueCategory Category)
{
    const uint32_t Tissue = Site.RegisterTissue(Category, 0.85f, 0.0f, 0.9f);
    std::vector<AxisStation> Stations(Rows);
    std::vector<float>       Radii(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Along = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Angle = 0.485f * π * Along;
        Stations[Row]     = { Seat.Centre + SkywardAxis * (Height * std::sin(Angle)), SkywardAxis, { 1, 0, 0 }, { 0, 1, 0 }, Along, Height * std::sin(Angle) };
        Radii[Row]        = Radius * std::cos(Angle);
    }
    return Site.Graft.Loft(&Seat, Stations, Columns, 0u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t)
    {
        return SectionPoint { Radii[Row] * std::cos(τ * Turn), Radii[Row] * std::sin(τ * Turn), 0.0f, Pigment };
    });
}

} // namespace Frontier::GeometrySpace::Grafted
