/*============================================================================================================================================
                                                           FRONDCROWNGROWTH.CPP
============================================================================================================================================*/
// 🧩 Construction of feather fronds, fan fronds, bunches and trunks. A fan is one lamina whose tip is parted into its segments

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/FrondCrownGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct FrondPose
{
    AxisPath Path  {};
    bool     Dead  = false;
    float    Age   = 0.0f; // [0-1] - 0 = youngest
};

[[nodiscard]] FrondPose AimFrond(const GraftSeat& Seat, const PalmProfile& Profile, float Length, float Age, bool Dead, GrowthRandom& Random)
{
    const Axis3D Radial    = NormalizeAxis(Axis3D { Seat.Normal.X, Seat.Normal.Y, 0.0f }, { 1, 0, 0 });
    const float  Elevation = ConvertDegrees(Dead ? Random.NextBetween(-72.0f, -48.0f) : Blend(Profile.Inner, Profile.Outer, Age) + 6.0f * Random.NextSigned());
    const Axis3D Aim       = NormalizeAxis(Radial * std::cos(Elevation) + SkywardAxis * std::sin(Elevation), Radial);
    const float  Fall      = ConvertDegrees(Dead ? 22.0f : Profile.Arch * Blend(0.45f, 1.0f, Age));
    const Axis3D Side      = EvaluateCross(SkywardAxis, Radial);
    return { AxisPath::Trace(Seat.Centre, NormalizeAxis(Blend(Seat.Normal, Aim, 0.5f), Aim), Side, { .Length = Length, .Aim = Aim, .EaseLength = 0.12f * Length, .Fall = Fall, .FallOnset = 1.6f, .Wander = 0.012f, .StepCount = 40u }, Random), Dead, Age };
}

void GrowFeatherFrond(GraftedSite& Site, const GraftSeat& Seat, const PalmProfile& Profile, float Scale, float Age, bool Dead, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t  Tissue  = Site.RegisterTissue(TissueCategory::Stem, 0.55f, 0.08f, 0.45f);
    const uint32_t  Pairs   = std::max(8u, static_cast<uint32_t>(static_cast<float>(Profile.LeafletPairs) * std::min(1.0f, 0.45f + 0.55f * Site.Resolution)));
    const float     Petiole = Profile.PetioleLength * Scale;
    const float     Blade   = Profile.BladeLength * Scale;
    const FrondPose Pose    = AimFrond(Seat, Profile, Petiole + Blade, Age, Dead, Random);
    const uint32_t  Stalk   = std::max(8u, 2u * Profile.SpinePairs + 3u);
    const uint32_t  Rows    = Stalk + 2u * Pairs + 2u;
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        Stations[Row] = Pose.Path.Interpolate(Row < Stalk ? Petiole * static_cast<float>(Row) / static_cast<float>(Stalk) : Petiole + Blade * static_cast<float>(Row - Stalk) / static_cast<float>(Rows - 1u - Stalk));
    }
    const Axis3D Wood = Dead ? Profile.Dry : Profile.Rachis;
    LoftGrid     Grid = Site.Graft.Loft(&Seat, Stations, 8u, 3u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t)
    {
        const float Radius = Profile.PetioleRadius * Scale * (Row < Stalk ? Blend(1.8f, 1.0f, static_cast<float>(Row) / static_cast<float>(Stalk)) : Blend(1.0f, 0.10f, static_cast<float>(Row - Stalk) / static_cast<float>(Rows - Stalk)));
        return SectionPoint { Radius * std::cos(τ * Turn), 0.66f * Radius * std::sin(τ * Turn), 0.0f, Wood };
    });
    for (uint32_t Pair = 0u; Pair < Profile.SpinePairs; ++Pair)
    {
        for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
        {
            const uint32_t Row   = Stalk - 2u * Profile.SpinePairs + 2u * Pair - 1u;
            GraftSeat      Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row), Hand == 0u ? -1 : 3, 1u, 2u);
            if (Place.Vacant()) continue;
            const Axis3D Outward = Stations[Row].Side * (Hand == 0u ? 1.0f : -1.0f);
            const float  Share   = static_cast<float>(Pair + 1u) / static_cast<float>(Profile.SpinePairs);
            GrowSpine(Site, Place, NormalizeAxis(Outward + Stations[Row].Heading * 0.8f + Stations[Row].Rise * (0.5f * Random.NextSigned()), Outward), Stations[Row].Heading, Profile.Spine.Length * Scale * Site.Configuration.Armature * Blend(0.45f, 1.2f, Share), Profile.Spine);
        }
    }
    BladeProfile Leaflet = Profile.Leaflet;
    if (Dead)
    {
        Leaflet.Foot = Leaflet.Body = Leaflet.Tip = Leaflet.Underside = Profile.Dry;
        Leaflet.Translucency = 0.2f;
        Leaflet.Fall         = 30.0f;
    }
    for (uint32_t Pair = 0u; Pair < Pairs; ++Pair)
    {
        const uint32_t Row   = Stalk + 2u * Pair + 1u;
        const float    Share = static_cast<float>(Pair) / static_cast<float>(Pairs - 1u);
        const float    Size  = Blend(0.55f, 1.0f, std::sin(π * (0.10f + 0.72f * Share))) * Blend(1.0f, 0.72f, EvaluateRamp(0.8f, 1.0f, Share));
        for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
        {
            GraftSeat Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row), Hand == 0u ? -1 : 3, 1u, 2u);
            if (Place.Vacant()) continue;
            const AxisStation& Station = Stations[Row];
            const float        Forward = ConvertDegrees(Blend(Profile.LeafletAngle + 12.0f, Profile.LeafletAngle - 16.0f, EvaluateRamp(0.0f, 0.3f, Share)) + 38.0f * EvaluateRamp(0.6f, 1.0f, Share) + 6.0f * Random.NextSigned());
            const float        Raise   = ConvertDegrees(Dead ? -28.0f : Profile.Lift * (Pair % 3u == 0u ? 1.4f : 0.7f) - 26.0f * Age + 8.0f * Random.NextSigned());
            const Axis3D       Outward = Station.Side * (Hand == 0u ? 1.0f : -1.0f);
            const Axis3D       Aim     = NormalizeAxis(Outward * (std::cos(Forward) * std::cos(Raise)) + Station.Heading * std::sin(Forward) + Station.Rise * std::sin(Raise), Outward);
            GrowBlade(Site, Place, Aim, NormalizeAxis(RejectFrom(Station.Rise, Aim), Station.Rise), Leaflet, Scale * Size * Random.NextBetween(0.92f, 1.06f), TissueCategory::Leaf, Random);
        }
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.04f * Blade);
    if (!Dead) Site.MarkFocus(TissueCategory::Leaf, Pose.Path.Interpolate(Petiole + 0.35f * Blade).Position, Pose.Path.Interpolate(Petiole + 0.35f * Blade).Rise, 0.22f * Blade);
}

// Petiole and undivided blade are one loft. PartTip divides its rim into the segments, which hang on their own.
void GrowFanFrond(GraftedSite& Site, const GraftSeat& Seat, const PalmProfile& Profile, float Scale, float Age, bool Dead, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t  Tissue   = Site.RegisterTissue(TissueCategory::Leaf, 0.42f, Dead ? 0.20f : 0.40f, Dead ? 0.8f : 0.3f);
    const uint32_t  Segments = std::max(12u, static_cast<uint32_t>(static_cast<float>(Profile.Segments) * std::min(1.0f, 0.55f + 0.45f * Site.Resolution)));
    const uint32_t  Half     = 3u * Segments;
    const uint32_t  Columns  = 2u * Half;
    const float     Petiole  = Profile.PetioleLength * Scale;
    const float     Radius   = Profile.FanRadius * Scale;
    const float     United   = Profile.FanUnited * Radius;
    const float     Span     = ConvertDegrees(Profile.FanSpan) * Random.NextBetween(0.92f, 1.05f);
    const FrondPose Pose     = AimFrond(Seat, Profile, Petiole + Radius, Age, Dead, Random);
    const uint32_t  Stalk    = std::max(10u, 2u * Profile.SpinePairs + 3u);
    const uint32_t  Folds    = Site.ResolveSegments(12.0f, 7u);
    const uint32_t  Rows     = Stalk + Folds;
    std::vector<AxisStation> Stations(Rows);
    std::vector<float>       Reach(Rows, 0.0f); // [m] - Distance from the end of the petiole
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        if (Row >= Stalk) Reach[Row] = United * static_cast<float>(Row - Stalk + 1u) / static_cast<float>(Folds);
        Stations[Row] = Pose.Path.Interpolate(Row < Stalk ? Petiole * static_cast<float>(Row) / static_cast<float>(Stalk - 1u) : Petiole + Reach[Row]);
    }
    const Axis3D Green = Dead ? Profile.Dry : Profile.Leaf * (0.92f + 0.16f * Random.NextUnit());
    const Axis3D Wood  = Dead ? Profile.Dry : Profile.Rachis;
    LoftGrid     Grid  = Site.Graft.Loft(&Seat, Stations, Columns, 3u, Tissue, [&](const AxisStation&, uint32_t Row, float Turn, uint32_t Column)
    {
        const float Stem   = Profile.PetioleRadius * Scale * (Row < Stalk ? Blend(1.7f, 0.8f, static_cast<float>(Row) / static_cast<float>(Stalk)) : 0.8f);
        const float Across = Turn < 0.5f ? 1.0f - 4.0f * Turn : 4.0f * Turn - 3.0f;
        const float R      = Reach[Row];
        const float Weight = EvaluateRamp(0.0f, 0.45f, R / std::max(0.001f, United));
        const float Angle  = Across * Span;
        const bool  Edge   = Column == 0u || Column == Half;
        const float Thick  = Edge ? 0.0f : (Column < Half ? 0.0016f : -0.0016f) * Scale;
        const float Pleat  = R * 0.045f * (Column % 3u == 0u ? -1.0f : 0.5f);
        SectionPoint Point {};
        Point.Side    = Blend(Stem * std::cos(τ * Turn), R * std::sin(Angle), Weight);
        Point.Rise    = Blend(0.6f * Stem * std::sin(τ * Turn), Thick + Pleat, Weight);
        Point.Advance = Weight * R * (std::cos(Angle) - 1.0f);
        Point.Pigment = Blend(Wood, Green * (Column % 3u == 0u ? 0.78f : 1.0f), Weight);
        return Point;
    });
    for (uint32_t Pair = 0u; Pair < Profile.SpinePairs; ++Pair)
    {
        for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
        {
            const uint32_t Row   = Stalk - 2u * Profile.SpinePairs + 2u * Pair - 2u;
            GraftSeat      Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(Row), static_cast<int32_t>(Hand * Half) - 3, 1u, 6u);
            if (Place.Vacant()) continue;
            const Axis3D Outward = Stations[Row].Side * (Hand == 0u ? 1.0f : -1.0f);
            GrowSpine(Site, Place, NormalizeAxis(Outward - Stations[Row].Heading * 0.3f, Outward), -Stations[Row].Heading, Profile.Spine.Length * Scale * Site.Configuration.Armature, Profile.Spine);
        }
    }
    Site.Graft.Finalize(Grid);
    std::vector<uint32_t> Cuts {};
    for (uint32_t Index = 1u; Index < Segments; ++Index) Cuts.push_back(3u * Index);
    const std::vector<GraftSeat> Strips = Site.Graft.PartTip(Grid, Cuts);
    const AxisStation            Heart  = Pose.Path.Interpolate(Petiole);
    const float                  Width  = 2.0f * United * std::sin(Span / static_cast<float>(Segments));
    for (std::size_t Index = 0u; Index < Strips.size(); ++Index)
    {
        const GraftSeat& Strip   = Strips[Index];
        const float      Across  = 1.0f - 2.0f * (static_cast<float>(Index) + 0.5f) / static_cast<float>(Strips.size());
        const Axis3D     Heading = NormalizeAxis(Heart.Heading * std::cos(Across * Span) + Heart.Side * std::sin(Across * Span), Heart.Heading);
        const float      Length  = (Radius - United) * Random.NextBetween(0.80f, 1.12f) * Blend(1.0f, 0.70f, std::abs(Across));
        const AxisPath   Path    = AxisPath::Trace(Strip.Centre, Heading, Heart.Side, { .Length = Length, .Aim = Heading, .Fall = Dead ? 0.8f : Blend(0.35f, 1.5f, Age) * Random.NextBetween(0.6f, 1.3f), .FallOnset = 1.8f, .Wander = 0.03f, .StepCount = 16u }, Random);
        std::vector<AxisStation> Tail(Site.ResolveSegments(10.0f, 6u));
        for (std::size_t Row = 0u; Row < Tail.size(); ++Row) Tail[Row] = Path.Interpolate(Length * static_cast<float>(Row + 1u) / static_cast<float>(Tail.size() + 1u));
        const uint32_t Around = 8u;
        LoftGrid       Finger = Site.Graft.Loft(&Strip, Tail, Around, 1u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t Column)
        {
            const float Lateral = Turn < 0.5f ? 1.0f - 4.0f * Turn : 4.0f * Turn - 3.0f;
            const bool  Edge    = Column == 0u || Column == Around / 2u;
            const float Half2   = 0.5f * Width * std::max(0.04f, std::pow(1.0f - Station.Along, 0.8f));
            return SectionPoint { Half2 * Lateral, (Edge ? 0.0f : (Turn < 0.5f ? 0.0012f : -0.0012f) * Scale) + 0.55f * Half2 * std::abs(Lateral), 0.0f, Blend(Green, Profile.Dry, EvaluateRamp(0.75f, 1.0f, Station.Along)) };
        });
        Site.Graft.Finalize(Finger);
        if (!Dead && Random.NextChance(Profile.Filaments))
        {
            const GraftSeat End = Site.Graft.OpenTip(Finger);
            GrowSpine(Site, End, Path.Stations.back().Heading, NormalizeAxis(Axis3D { Random.NextSigned(), Random.NextSigned(), -1.0f }), Random.NextBetween(0.10f, 0.28f) * Scale, { .Radius = 0.0012f, .Curve = Random.NextBetween(120.0f, 300.0f), .Foot = Profile.Dry, .Shaft = Profile.Dry * 1.4f, .Tip = Profile.Dry * 1.4f });
        }
        else
        {
            Site.Graft.CloseTip(Finger, 0.03f * Length);
        }
    }
    if (!Dead) Site.MarkFocus(TissueCategory::Leaf, Pose.Path.Interpolate(Petiole + 0.5f * United).Position, Heart.Rise, 0.55f * Radius);
}

// Arching stalk that ends in hanging strands set with fruit.
void GrowFruitBunch(GraftedSite& Site, const GraftSeat& Seat, const PalmProfile& Profile, float Scale, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Stem, 0.55f, 0.05f, 0.4f);
    const Axis3D   Radial  = NormalizeAxis(Axis3D { Seat.Normal.X, Seat.Normal.Y, 0.0f }, { 1, 0, 0 });
    const float    Length  = 1.05f * Scale;
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, EvaluateCross(SkywardAxis, Radial), { .Length = Length, .Aim = NormalizeAxis(Radial + SkywardAxis * 0.5f), .EaseLength = 0.15f * Length, .Fall = 2.1f, .FallOnset = 1.0f, .StepCount = 24u }, Random);
    const uint32_t Columns = 12u;
    const uint32_t Rows    = 14u + Profile.Strands;
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 3u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Radius = 0.030f * Scale * Blend(1.0f, 0.55f, Station.Along);
        return SectionPoint { 1.3f * Radius * std::cos(τ * Turn), 0.8f * Radius * std::sin(τ * Turn), 0.0f, Profile.Stalk };
    });
    for (uint32_t Strand = 0u; Strand < Profile.Strands; ++Strand)
    {
        const float Share = static_cast<float>(Strand) / static_cast<float>(Profile.Strands);
        GraftSeat   Place = Site.Graft.ClaimSeat(Grid, static_cast<float>(Rows) * Blend(0.55f, 0.95f, Share), static_cast<float>(Strand) * 0.381966f, 1u, 1u, 4u);
        if (Place.Vacant()) continue;
        const float    Reach = Random.NextBetween(0.28f, 0.46f) * Scale;
        const AxisPath Twig  = AxisPath::Trace(Place.Centre, Place.Normal, SelectPerpendicular(Place.Normal), { .Length = Reach, .Aim = NormalizeAxis(Place.Normal * 0.45f - SkywardAxis), .EaseLength = 0.3f * Reach, .Wander = 0.05f, .StepCount = 14u }, Random);
        const uint32_t Count = std::max(3u, static_cast<uint32_t>(static_cast<float>(Profile.FruitsPerStrand) * std::min(1.0f, 0.35f + 0.65f * Site.Resolution)));
        std::vector<AxisStation> Rings(2u * Count + 4u);
        for (std::size_t Row = 0u; Row < Rings.size(); ++Row) Rings[Row] = Twig.Interpolate(Reach * static_cast<float>(Row) / static_cast<float>(Rings.size() - 1u));
        LoftGrid Spike = Site.Graft.Loft(&Place, Rings, 6u, 1u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
        {
            const float Radius = 0.0045f * Scale * Blend(1.0f, 0.6f, Station.Along);
            return SectionPoint { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Profile.Stalk };
        });
        for (uint32_t Index = 0u; Index < Count; ++Index)
        {
            GraftSeat Cell = Site.Graft.OpenSeat(Spike, static_cast<int32_t>(2u * Index + 2u), static_cast<int32_t>((Index * 5u) % 6u), 1u, 2u);
            if (!Cell.Vacant()) GrowFruit(Site, Cell, NormalizeAxis(Cell.Normal * 0.9f + Rings[2u * Index + 2u].Heading * 0.6f, Cell.Normal), Profile.Fruit, Scale * Random.NextBetween(0.85f, 1.08f), Random);
        }
        Site.Graft.Finalize(Spike);
        Site.Graft.CloseTip(Spike, 0.004f);
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.01f);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void GrowPalmCrown(GraftedSite& Site, const GraftSeat& Seat, const PalmProfile& Profile, float Scale, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Bark, 0.80f, 0.0f, 0.9f);
    const uint32_t Columns = 48u;
    const uint32_t Rows    = std::max(30u, Profile.FrondCount + 8u);
    const float    Length  = Profile.CrownLength * Scale;
    const Axis3D   Axis    = NormalizeAxis(Seat.Normal + SkywardAxis * 1.5f, SkywardAxis);
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Seat.Normal, { 1, 0, 0 }, { .Length = Length, .Aim = Axis, .EaseLength = 0.2f * Length, .StepCount = 20u }, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, Columns, 3u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t Column)
    {
        const float Radius = Profile.TrunkRadius * Scale * (1.0f + 0.16f * std::sin(π * std::min(1.0f, 1.6f * Station.Along))) * Blend(1.0f, 0.32f, EvaluateRamp(0.55f, 1.0f, Station.Along));
        const float Fibre  = 0.5f + 0.5f * std::sin(static_cast<float>(Column) * 2.3f + Station.Arc * 40.0f);
        return SectionPoint { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Blend(Profile.Groove, Profile.Rachis, EvaluateRamp(0.3f, 0.95f, Station.Along)) * (0.8f + 0.3f * Fibre) };
    });
    const float Phase = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Profile.FrondCount; ++Index)
    {
        const float     Share = static_cast<float>(Index) / static_cast<float>(std::max(1u, Profile.FrondCount - 1u));
        const float     Turn  = Phase + 0.381966f * static_cast<float>(Index);
        const GraftSeat Place = Site.Graft.ClaimSeat(Grid, 2.0f + Share * static_cast<float>(Rows - 7u), Turn - std::floor(Turn), 2u, 5u, 8u);
        const bool      Dead  = Index < Profile.DeadFronds;
        const float     Age   = Dead ? 1.0f : Saturate(1.0f - (static_cast<float>(Index) - static_cast<float>(Profile.DeadFronds)) / static_cast<float>(std::max(1u, Profile.FrondCount - Profile.DeadFronds - 1u)));
        const float     Size  = Scale * Blend(0.62f, 1.0f, EvaluateRamp(0.0f, 0.35f, Age)) * Random.NextBetween(0.93f, 1.05f);
        if (Profile.Fan) GrowFanFrond(Site, Place, Profile, Size, Age, Dead, Random);
        else GrowFeatherFrond(Site, Place, Profile, Size, Age, Dead, Random);
    }
    const uint32_t Bunches = static_cast<uint32_t>(std::lround(static_cast<float>(Profile.Bunches) * std::min(1.0f, 2.0f * Site.Configuration.Fruiting)));
    for (uint32_t Index = 0u; Index < Bunches; ++Index)
    {
        const GraftSeat Place = Site.Graft.ClaimSeat(Grid, static_cast<float>(Rows) * 0.42f, Phase + 0.2f + static_cast<float>(Index) / static_cast<float>(Bunches), 2u, 3u, 10u);
        GrowFruitBunch(Site, Place, Profile, Scale, Random);
    }
    if (Bunches > 0u) Site.MarkFocus(TissueCategory::Fruit, Seat.Centre + Axis3D { 0.0f, -0.55f * Scale, -0.05f * Scale }, { 0.0f, -1.0f, 0.0f }, 0.45f * Scale);
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.55f * Length); // 📝 The unopened frond stands as a spear
}

void GrowPalm(GraftedSite& Site, const PalmProfile& Profile)
{
    GrowthRandom       Random = Site.Random.Derive(61u);
    std::vector<float> Turns {};
    const float        Phase  = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Profile.Offshoots; ++Index) Turns.push_back(Phase + static_cast<float>(Index) / static_cast<float>(Profile.Offshoots));
    std::vector<GraftSeat> Offshoots {};
    const float            Foot    = Profile.TrunkRadius * (1.0f + Profile.FootSwelling);
    const uint32_t         Columns = 2u * Site.ResolveSegments(48.0f, 24u);
    const GraftSeat        Base    = GrowTaproot(Site, {}, Foot, -0.06f, 48u, Profile.Root, Turns, 0.55f * Profile.TrunkRadius, &Offshoots);
    const uint32_t         Tissue  = Site.RegisterTissue(TissueCategory::Bark, 0.85f, 0.0f, 1.0f);
    const float            Height  = Profile.Height * Random.NextBetween(0.9f, 1.08f);
    const uint32_t         Rows    = std::max(40u, static_cast<uint32_t>(Height * 42.0f * Site.Resolution));
    const AxisPath         Path    = AxisPath::Trace(Base.Centre, Base.Normal, { 1, 0, 0 }, { .Length = Height, .Aim = NormalizeAxis({ 0.06f * Random.NextSigned(), 0.06f * Random.NextSigned(), 1.0f }), .Wander = 0.004f, .StepCount = 40u }, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Height * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    const uint32_t NoiseSeed = Random.NextBits();
    LoftGrid       Trunk     = Site.Graft.Loft(&Base, Stations, Columns, 4u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        float        Radius = Profile.TrunkRadius * (1.0f + Profile.FootSwelling * std::exp(-7.0f * Station.Arc));
        const Axis3D Point  = Station.Position + (Station.Side * std::cos(τ * Turn) + Station.Rise * std::sin(τ * Turn)) * Radius;
        const float  Noise  = Arboreal::EvaluateLatticeNoise(Point * 14.0f, NoiseSeed);
        Axis3D       Tone   {};
        if (Profile.DiamondBases)
        {
            // 📝 Two crossing families of spirals outline the stubs of cut leaf bases
            const float First  = 8.0f * Turn + Station.Arc / 0.21f;
            const float Second = -5.0f * Turn + Station.Arc / 0.17f;
            const float Ridge  = std::min(std::abs(First - std::round(First)), std::abs(Second - std::round(Second)));
            const float Stub   = EvaluateRamp(0.04f, 0.34f, Ridge);
            Radius            *= 1.0f + 0.14f * Stub + 0.05f * Noise;
            Tone               = Blend(Profile.Groove, Profile.Bark, Stub);
        }
        else
        {
            const float Ring = 0.5f + 0.5f * std::sin(Station.Arc * 62.0f + 2.5f * Noise);
            const float Seam = 0.5f + 0.5f * std::sin(τ * Turn * 34.0f + 4.0f * Noise);
            Radius          *= 1.0f + 0.018f * Ring + 0.010f * Seam + 0.012f * Noise;
            Tone             = Blend(Profile.Groove, Profile.Bark, 0.45f + 0.35f * Ring + 0.2f * Seam);
        }
        return SectionPoint { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Tone * (1.0f + 0.18f * Noise) };
    });
    Site.Graft.Finalize(Trunk);
    Site.MarkFocus(TissueCategory::Bark, Path.Interpolate(0.45f * Height).Position, { 0.0f, -1.0f, 0.0f }, 3.5f * Profile.TrunkRadius);
    GrowPalmCrown(Site, Site.Graft.OpenTip(Trunk), Profile, 1.0f, Random);
    for (const GraftSeat& Place : Offshoots)
    {
        if (Place.Vacant()) continue;
        const float    Scale   = Random.NextBetween(0.30f, 0.46f);
        const Axis3D   Outward = NormalizeAxis(Axis3D { Place.Normal.X, Place.Normal.Y, 0.0f }, { 1, 0, 0 });
        const float    Length  = 0.55f + 0.9f * Scale;
        const AxisPath Curve   = AxisPath::Trace(Place.Centre, Place.Normal, EvaluateCross(SkywardAxis, Outward), { .Length = Length, .Aim = NormalizeAxis(Outward * 0.3f + SkywardAxis), .EaseLength = 0.5f * Length, .StepCount = 20u }, Random);
        std::vector<AxisStation> Rings(Site.ResolveSegments(22.0f, 14u));
        for (std::size_t Row = 0u; Row < Rings.size(); ++Row) Rings[Row] = Curve.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rings.size() - 1u));
        LoftGrid Sucker = Site.Graft.Loft(&Place, Rings, 36u, 3u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
        {
            const float Radius = Blend(0.55f * Profile.TrunkRadius, Profile.TrunkRadius * Scale, Station.Along) * (1.0f + 0.10f * std::sin(τ * Turn * 9.0f + Station.Arc * 30.0f));
            return SectionPoint { Radius * std::cos(τ * Turn), Radius * std::sin(τ * Turn), 0.0f, Profile.Groove };
        });
        Site.Graft.Finalize(Sucker);
        PalmProfile Young  = Profile;
        Young.FrondCount   = 11u;
        Young.DeadFronds   = 1u;
        Young.Bunches      = 0u;
        Young.Outer        = 25.0f;
        Young.LeafletPairs = Profile.LeafletPairs * 2u / 3u;
        GrowPalmCrown(Site, Site.Graft.OpenTip(Sucker), Young, Scale, Random);
    }
}

} // namespace Frontier::GeometrySpace::Grafted
