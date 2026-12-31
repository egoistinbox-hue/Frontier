/*============================================================================================================================================
                                                              WOODYGROWTH.CPP
============================================================================================================================================*/
// 🧩 Recursive limbs with leaves, thorns, flowers and fruits, and tussocks

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Feathered leaf: a thin rachis whose cells open into leaflets.
void GrowFeather(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, Axis3D UpperSide, const FoliageProfile& Foliage, float Scale, GrowthRandom& Random)
{
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Leaf, 0.55f, 0.20f, 0.3f);
    const uint32_t Pairs   = std::max(3u, static_cast<uint32_t>(static_cast<float>(Foliage.LeafletPairs) * std::min(1.0f, 0.4f + 0.6f * Site.Resolution)));
    const uint32_t Rows    = 2u * Pairs + 3u;
    const float    Length  = Foliage.RachisLength * Scale;
    const float    Radius  = std::min(0.55f * Seat.Radius, 0.014f * Length + 0.0002f);
    const Axis3D   Side    = NormalizeAxis(EvaluateCross(UpperSide, Aim), SelectPerpendicular(Aim));
    const AxisPath Path    = AxisPath::Trace(Seat.Centre, Aim, Side, { .Length = Length, .Aim = Aim, .Fall = 0.35f, .Wander = 0.03f, .StepCount = 12u }, Random);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    LoftGrid Grid = Site.Graft.Loft(&Seat, Stations, 6u, 0u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Extent = Radius * (1.0f - 0.5f * Station.Along);
        return SectionPoint { Extent * std::cos(τ * Turn), Extent * std::sin(τ * Turn), 0.0f, Foliage.Leaf.Foot };
    });
    for (uint32_t Pair = 0u; Pair < Pairs; ++Pair)
    {
        const AxisStation Station = Path.Interpolate(Length * (static_cast<float>(2u * Pair) + 2.5f) / static_cast<float>(Rows - 1u));
        for (uint32_t Hand = 0u; Hand < 2u; ++Hand)
        {
            GraftSeat Place = Site.Graft.OpenSeat(Grid, static_cast<int32_t>(2u * Pair + 2u), Hand == 0u ? 0 : 3, 1u, 1u);
            if (Place.Vacant()) continue;
            const Axis3D Outward = Station.Side * (Hand == 0u ? 1.0f : -1.0f);
            const float  Size    = std::sin(π * (0.16f + 0.72f * static_cast<float>(Pair) / static_cast<float>(Pairs))) * 0.5f + 0.5f;
            GrowBlade(Site, Place, NormalizeAxis(Outward + Station.Heading * 0.35f + Station.Rise * 0.12f, Outward), Station.Rise, Foliage.Leaf, Scale * Size, TissueCategory::Leaf, Random);
        }
    }
    Site.Graft.Finalize(Grid);
    Site.Graft.CloseTip(Grid, 0.01f * Length);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                           LIMBS
//------------------------------------------------------------------------------------------------------------------------

void GrowLimb(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const WoodProfile& Profile, uint32_t Level, float Length, float Radius, const TipRule& Tip, GrowthRandom& Random)
{
    if (Seat.Vacant()) return;
    const LimbLevel& Shape    = Profile.Levels[Level];
    const uint32_t   Last     = static_cast<uint32_t>(Profile.Levels.size()) - 1u;
    const bool       Leafy    = Level >= Profile.Foliage.FromLevel && Profile.Foliage.PerLimb > 0u;
    const bool       Thorny   = Level >= Profile.ThornFrom && Level <= Profile.ThornTo && Profile.ThornsPerLimb > 0u;
    const bool       Blooming = Level >= Profile.FlowerFrom && Profile.FlowersPerLimb > 0u;
    const bool       Fruiting = Level >= Profile.FruitFrom && Profile.FruitsPerLimb > 0u;
    const uint32_t   Tissue   = Radius > 0.004f || Level == 0u ? Site.RegisterTissue(TissueCategory::Bark, 0.85f, 0.0f, 1.0f) : Site.RegisterTissue(TissueCategory::Stem, 0.65f, 0.05f, 0.6f);
    const uint32_t   Ridged   = Profile.Furrows > 0.0f && Level < 2u ? static_cast<uint32_t>(Profile.Furrows) * 4u : 0u;
    const uint32_t   Columns  = std::max(Ridged, Site.ResolveSegments(Radius > 0.05f ? 26.0f : (Radius > 0.012f ? 14.0f : (Radius > 0.003f ? 9.0f : 6.0f)), 5u));
    const uint32_t   Leaves   = Leafy ? static_cast<uint32_t>(static_cast<float>(Profile.Foliage.PerLimb) * (1.0f - 0.55f * Site.Configuration.Drought) + 0.5f) : 0u;
    const uint32_t   Organs   = Leaves * std::min(Profile.Foliage.Cluster, 6u) + (Thorny ? Profile.ThornsPerLimb * Profile.ThornPairs : 0u) + (Blooming ? Profile.FlowersPerLimb : 0u) + (Fruiting ? Profile.FruitsPerLimb : 0u);
    const uint32_t   Nested   = Level < Last ? Profile.Levels[Level + 1u].Count : 0u;
    const uint32_t   Rows     = std::max({ Site.ResolveSegments(Level == 0u ? 40.0f : 14.0f, 9u), static_cast<uint32_t>(static_cast<float>(Organs) * 2.2f / static_cast<float>(Columns)) + 2u * Nested + 6u,
                                           std::min(160u, static_cast<uint32_t>(Site.Resolution * Length / (Radius * 5.0f))) });
    AxisPath         Path     = AxisPath::Trace(Seat.Centre, Seat.Normal, SelectPerpendicular(Aim), { .Length = Length, .Aim = Aim, .EaseLength = std::min(0.18f * Length, 2.2f * Seat.Radius), .Fall = ConvertDegrees(Shape.Fall), .FallOnset = 1.0f, .Wander = Shape.Wander, .StepCount = 36u }, Random);
    if (Profile.CanopyTop > 0.0f)
    {
        float Level0 = Path.Stations.front().Position.Z;
        float Before = Level0;
        for (AxisStation& Station : Path.Stations)
        {
            const float Rise = Station.Position.Z - Before;
            Before           = Station.Position.Z;
            Level0          += Rise > 0.0f ? Rise * Saturate((Profile.CanopyTop - Level0) / (0.22f * Profile.CanopyTop)) : Rise;
            Station.Position.Z = Level0;
        }
    }
    if (Profile.Creeping && Level == 0u)
    {
        const float Phase = Random.NextUnit() * τ;
        for (AxisStation& Station : Path.Stations)
        {
            const float Rest   = 0.7f * Radius + 0.010f * (0.5f + 0.5f * std::sin(24.0f * Station.Arc + Phase));
            Station.Position.Z = Blend(Station.Position.Z, Rest, EvaluateRamp(0.0f, 0.10f, Station.Along));
        }
    }
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row) Stations[Row] = Path.Interpolate(Length * static_cast<float>(Row) / static_cast<float>(Rows - 1u));
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Age       = Saturate(static_cast<float>(Level) / static_cast<float>(std::max(1u, Last)));
    LoftGrid       Grid      = Site.Graft.Loft(&Seat, Stations, Columns, Site.ResolveSegments(3.0f, 2u), Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const Axis3D Point  = Station.Position + (Station.Side * std::cos(τ * Turn) + Station.Rise * std::sin(τ * Turn)) * Radius;
        const float  Uneven = Arboreal::EvaluateLatticeNoise(Point * (0.55f / Radius), NoiseSeed);
        const float  Fine   = Arboreal::EvaluateLatticeNoise(Axis3D { Point.X, Point.Y, Point.Z * 0.3f } * (2.6f / Radius), NoiseSeed + 3u);
        float        Extent = Radius * Blend(1.0f, Shape.Taper, Station.Along) * (1.0f + Profile.Gnarl * Uneven + 0.35f * Profile.Gnarl * Fine);
        Axis3D       Pigment = Blend(Blend(Profile.Bark, Profile.YoungBark, Age), Profile.Shoot, EvaluateRamp(0.15f, 1.0f, Station.Along) * Age);
        if (Ridged > 0u)
        {
            const float Ridge = 0.5f + 0.5f * std::cos(τ * Turn * Profile.Furrows + 1.6f * Uneven + 5.0f * Station.Along);
            Extent           *= 1.0f - Profile.FurrowDepth * (1.0f - Ridge);
            Pigment           = Pigment * (0.62f + 0.38f * Ridge);
        }
        if (Profile.Bands > 0.0f) Pigment = Pigment * (1.0f - Profile.Bands * EvaluateRamp(0.80f, 0.98f, std::sin(Station.Arc * 260.0f + 1.5f * Uneven)));
        Pigment = Pigment * (1.0f + 0.16f * Uneven + 0.14f * Fine);
        return SectionPoint { Extent * std::cos(τ * Turn), Extent * std::sin(τ * Turn), 0.0f, Pigment };
    });
    const auto Claim = [&](float Along, float Turn, float OrganRadius) -> GraftSeat
    {
        const float    Here       = Radius * Blend(1.0f, Shape.Taper, Along);
        const uint32_t ColumnSpan = std::clamp(static_cast<uint32_t>(std::lround(2.1f * OrganRadius * static_cast<float>(Columns) / (τ * Here))), 1u, std::max(1u, Columns * 2u / 5u));
        const uint32_t RowSpan    = std::clamp(static_cast<uint32_t>(std::lround(2.1f * OrganRadius * static_cast<float>(Rows) / Length)), 1u, std::max(1u, Rows / 6u));
        return Site.Graft.ClaimSeat(Grid, Along * static_cast<float>(Rows - 1u), Turn - std::floor(Turn), RowSpan, ColumnSpan, 8u);
    };

    if (Level < Last)
    {
        const LimbLevel& Next = Profile.Levels[Level + 1u];
        float            Turn = Random.NextUnit();
        for (uint32_t Index = 0u; Index < Next.Count; ++Index)
        {
            Turn             += 0.381966f + 0.05f * Random.NextSigned();
            const float Along = Blend(Next.From, Next.To, (static_cast<float>(Index) + 0.8f * Random.NextUnit()) / static_cast<float>(Next.Count));
            const float Foot  = std::min(Next.Radius * Random.NextBetween(0.75f, 1.1f), 0.82f * Radius * Blend(1.0f, Shape.Taper, Along));
            GraftSeat   Place = Claim(Along, Turn, Foot);
            if (Place.Vacant()) continue;
            const Axis3D Heading = Path.Interpolate(Along * Length).Heading;
            GrowLimb(Site, Place, OpenToward(Heading, Place.Normal, Next.Opening + Next.OpeningSpread * Random.NextSigned()), Profile, Level + 1u,
                     Next.Length * (1.0f + Next.LengthSpread * Random.NextSigned()) * Blend(1.0f, 0.62f, Along) * (0.55f + 0.45f * Length / Shape.Length), Foot, Tip, Random);
        }
    }
    if (Thorny)
    {
        for (uint32_t Index = 0u; Index < Profile.ThornsPerLimb; ++Index)
        {
            const float Along = 0.05f + 0.90f * (static_cast<float>(Index) + 0.4f * Random.NextUnit()) / static_cast<float>(Profile.ThornsPerLimb);
            const float Turn  = static_cast<float>(Index) * 0.381966f;
            for (uint32_t Hand = 0u; Hand < Profile.ThornPairs; ++Hand)
            {
                GraftSeat Place = Claim(Along, Turn + 0.17f * static_cast<float>(Hand), Profile.Thorn.Radius);
                if (Place.Vacant()) continue;
                const Axis3D Heading = Path.Interpolate(Along * Length).Heading;
                GrowSpine(Site, Place, OpenToward(Place.Normal, Heading, Profile.Thorn.Opening * Random.NextSigned()), -Heading, Profile.Thorn.Length * Site.Configuration.Armature * Random.NextBetween(0.7f, 1.2f), Profile.Thorn);
            }
        }
    }
    if (Blooming)
    {
        for (uint32_t Index = 0u; Index < Profile.FlowersPerLimb; ++Index)
        {
            if (!Random.NextChance(Site.Configuration.Flowering * 1.2f)) continue;
            const float Along = Blend(Profile.FlowerZone, 0.97f, (static_cast<float>(Index) + Random.NextUnit()) / static_cast<float>(Profile.FlowersPerLimb));
            GraftSeat   Place = Claim(Along, Random.NextUnit(), Profile.Flower.FootRadius);
            if (Place.Vacant()) continue;
            const Axis3D Aim2 = NormalizeAxis(OpenToward(Path.Interpolate(Along * Length).Heading, Place.Normal, 48.0f) + SkywardAxis * 0.25f, Place.Normal);
            GrowFlower(Site, Place, Aim2, Profile.Flower, Profile.FlowerScale * Random.NextBetween(0.85f, 1.1f), Random.NextChance(0.75f) ? Random.NextBetween(0.75f, 1.0f) : Random.NextBetween(0.0f, 0.4f), Random);
        }
    }
    if (Fruiting)
    {
        for (uint32_t Index = 0u; Index < Profile.FruitsPerLimb; ++Index)
        {
            if (!Random.NextChance(Site.Configuration.Fruiting * 1.3f)) continue;
            const float Along = Random.NextBetween(0.25f, 0.95f);
            GraftSeat   Place = Claim(Along, Random.NextUnit(), Profile.Fruit.Radius * Profile.Fruit.NeckRadius);
            const Axis3D Hanging = Profile.Creeping ? NormalizeAxis(Axis3D { Place.Normal.X, Place.Normal.Y, 0.0f } * 1.2f + SkywardAxis * 0.62f, SkywardAxis) : NormalizeAxis(Place.Normal - SkywardAxis * 0.5f, Place.Normal);
            if (!Place.Vacant()) GrowFruit(Site, Place, Hanging, Profile.Fruit, Random.NextBetween(0.75f, 1.15f), Random);
        }
    }
    for (uint32_t Index = 0u; Index < Leaves; ++Index)
    {
        const float  Along   = Blend(Profile.Foliage.From, 0.985f, (static_cast<float>(Index) + 0.7f * Random.NextUnit()) / static_cast<float>(Leaves));
        const float  Turn    = static_cast<float>(Index) * (Profile.Foliage.Cluster == 2u ? 0.25f : 0.381966f);
        const Axis3D Heading = Path.Interpolate(Along * Length).Heading;
        for (uint32_t Part = 0u; Part < Profile.Foliage.Cluster; ++Part)
        {
            const float Spacing = Profile.Foliage.Cluster == 2u ? 0.5f : 0.13f;
            GraftSeat   Place   = Claim(Along, Turn + Spacing * static_cast<float>(Part), 0.5f * Profile.Foliage.Leaf.Width * Profile.Foliage.Leaf.FootWidth);
            if (Place.Vacant()) continue;
            const Axis3D Direction = NormalizeAxis(OpenToward(Heading, Place.Normal, Profile.Foliage.Opening + 14.0f * Random.NextSigned()) + SkywardAxis * (Profile.Creeping ? 0.75f : 0.0f), Heading);
            const Axis3D Upper     = NormalizeAxis(RejectFrom(Heading + SkywardAxis * 0.6f, Direction), SelectPerpendicular(Direction));
            const float  Size      = 1.0f + Profile.Foliage.SizeSpread * Random.NextSigned();
            if (Profile.Foliage.LeafletPairs > 0u) GrowFeather(Site, Place, Direction, Upper, Profile.Foliage, Size, Random);
            else GrowBlade(Site, Place, Direction, Upper, Profile.Foliage.Leaf, Size, TissueCategory::Leaf, Random);
        }
    }
    Site.Graft.Finalize(Grid);
    if (Level == Last && Tip)
    {
        Tip(Site.Graft.OpenTip(Grid), Stations.back().Heading, Level, Random);
    }
    else if (Level == Profile.TipRacemeLevel && Random.NextChance(Profile.TipRacemeShare * Site.Configuration.Flowering * 1.4f))
    {
        GrowRaceme(Site, Site.Graft.OpenTip(Grid), NormalizeAxis(Stations.back().Heading + SkywardAxis * (Profile.Creeping ? 2.6f : 0.3f), SkywardAxis), Profile.TipRaceme, Random.NextBetween(0.8f, 1.15f), Random);
    }
    else
    {
        Site.Graft.CloseTip(Grid, 0.6f * Radius * Shape.Taper);
    }
    if (Leafy && Leaves > 0u) Site.MarkFocus(TissueCategory::Leaf, Path.Interpolate(0.6f * Length).Position, Axis3D { 0.0f, -1.0f, 0.2f }, std::max(0.35f * Length, 1.4f * Profile.Foliage.Leaf.Length));
}

void GrowWoodyPlant(GraftedSite& Site, const WoodProfile& Profile, const TipRule& Tip)
{
    GrowthRandom     Random = Site.Random.Derive(11u);
    const LimbLevel& Stem   = Profile.Levels.front();
    if (Profile.SingleTrunk)
    {
        const GraftSeat Seat = GrowTaproot(Site, {}, Stem.Radius * 1.054f, -0.02f * Stem.Length, std::max(18u, Site.ResolveSegments(20.0f, 14u)), Profile.Root);
        GrowLimb(Site, Seat, NormalizeAxis({ std::sin(ConvertDegrees(Profile.StemLean)) * Random.NextSigned(), std::sin(ConvertDegrees(Profile.StemLean)) * Random.NextSigned(), 1.0f }), Profile, 0u, Stem.Length * (1.0f + Stem.LengthSpread * Random.NextSigned()), Stem.Radius, Tip, Random);
        return;
    }
    const GraftSeat Seat    = GrowTaproot(Site, {}, Profile.CrownRadius, -0.75f * Profile.CrownHeight, 20u, Profile.Root);
    const uint32_t  Columns = 32u;
    const uint32_t  Rows    = std::max(12u, 6u + Stem.Count / 3u);
    LoftGrid        Crown   = GrowCrown(Site, Seat, Profile.CrownRadius, Profile.CrownHeight, Columns, Rows, Profile.Bark, TissueCategory::Bark);
    const float     Phase   = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Stem.Count; ++Index)
    {
        const float     Share = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Stem.Count);
        const float     Polar = std::sqrt(Share) * 0.92f;
        const float     Turn  = Phase + 0.381966f * static_cast<float>(Index);
        const uint32_t  Span  = std::clamp(static_cast<uint32_t>(std::lround(2.0f * Stem.Radius / (τ * Profile.CrownRadius * std::max(0.3f, Polar)) * static_cast<float>(Columns))), 1u, 7u);
        const GraftSeat Place = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * static_cast<float>(Rows - 3u) + 0.5f, Turn - std::floor(Turn), Span > 2u ? 2u : 1u, Span, 10u);
        if (Place.Vacant()) continue;
        const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, SkywardAxis), { 1, 0, 0 });
        GrowLimb(Site, Place, OpenToward(SkywardAxis, Radial, Profile.StemLean * Polar + 5.0f * Random.NextSigned()), Profile, 0u, Stem.Length * (1.0f + Stem.LengthSpread * Random.NextSigned()), Stem.Radius * Random.NextBetween(0.8f, 1.1f), Tip, Random);
    }
    Site.Graft.Finalize(Crown);
    Site.Graft.CloseTip(Crown, 0.0f);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          TUSSOCKS
//------------------------------------------------------------------------------------------------------------------------

void GrowTuft(GraftedSite& Site, const TuftProfile& Profile)
{
    GrowthRandom    Random  = Site.Random.Derive(12u);
    const uint32_t  Blades  = std::max(12u, static_cast<uint32_t>(static_cast<float>(Profile.BladeCount) * std::min(1.0f, 0.45f + 0.55f * Site.Resolution)));
    const uint32_t  Culms   = static_cast<uint32_t>(static_cast<float>(Profile.CulmCount) * std::min(1.0f, Site.Configuration.Flowering * 1.6f));
    const float     Needed  = 1.9f * static_cast<float>(Blades + Culms);
    const uint32_t  Columns = std::max(16u, static_cast<uint32_t>(std::sqrt(Needed * 2.6f)));
    const uint32_t  Rows    = static_cast<uint32_t>(Needed / static_cast<float>(Columns)) + 6u;
    const GraftSeat Seat    = GrowTaproot(Site, {}, Profile.CrownRadius * 0.96f, -0.5f * Profile.CrownHeight, 28u, Profile.Root);
    LoftGrid        Crown   = GrowCrown(Site, Seat, Profile.CrownRadius, Profile.CrownHeight, Columns, Rows, Profile.CrownPigment, TissueCategory::Bark);
    const auto      Place   = [&](float Share, uint32_t Index, float& Opening, Axis3D& Radial, float Inner, float Outer) -> GraftSeat
    {
        const float Polar = std::sqrt(Share);
        const float Turn  = static_cast<float>(Index) * 0.381966f + 0.02f * Random.NextSigned();
        GraftSeat   Found = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * static_cast<float>(Rows - 4u) + 1.0f, Turn - std::floor(Turn), 1u, 1u, 9u);
        if (Found.Vacant()) return Found;
        Radial  = NormalizeAxis(RejectFrom(Found.Centre - Seat.Centre, SkywardAxis), { 1, 0, 0 });
        Radial  = RotateAround(Radial, SkywardAxis, 0.5f * Random.NextSigned());
        Opening = Blend(Inner, Outer, std::pow(Polar, 1.15f)) + 9.0f * Random.NextSigned();
        return Found;
    };
    for (uint32_t Index = 0u; Index < Culms; ++Index)
    {
        float     Opening = 0.0f;
        Axis3D    Radial  {};
        GraftSeat Found   = Place((static_cast<float>(Index) + 0.5f) / static_cast<float>(Culms) * 0.75f, Index, Opening, Radial, 2.0f, Profile.CulmOpening);
        if (!Found.Vacant()) GrowRaceme(Site, Found, OpenToward(SkywardAxis, Radial, std::max(0.0f, Opening * 0.8f)), Profile.Culm, Random.NextBetween(0.75f, 1.15f), Random);
    }
    for (uint32_t Index = 0u; Index < Blades; ++Index)
    {
        float       Opening = 0.0f;
        Axis3D      Radial  {};
        const float Share   = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Blades);
        GraftSeat   Found   = Place(Share, Index, Opening, Radial, Profile.InnerOpening, Profile.OuterOpening);
        if (Found.Vacant()) continue;
        const Axis3D Aim   = OpenToward(SkywardAxis, Opening >= 0.0f ? Radial : -Radial, std::abs(Opening));
        BladeProfile Blade = Profile.Blade;
        const float  Dead  = Random.NextChance(Profile.DryShare * (0.5f + 1.5f * Share) * (0.6f + 2.0f * Site.Configuration.Drought)) ? Random.NextBetween(0.7f, 1.0f) : 0.0f;
        Blade.Foot = Blend(Blade.Foot, Profile.Dry, 0.6f * Dead);
        Blade.Body = Blend(Blade.Body, Profile.Dry, Dead);
        Blade.Tip  = Blend(Blade.Tip, Profile.Dry, std::max(Dead, 0.5f));
        GrowBlade(Site, Found, Aim, NormalizeAxis(RejectFrom(SkywardAxis - Radial * 0.2f, Aim), Radial), Blade, 1.0f + Profile.LengthSpread * Random.NextSigned(), TissueCategory::Leaf, Random);
    }
    Site.Graft.Finalize(Crown);
    Site.Graft.CloseTip(Crown, 0.0f);
    Site.MarkFocus(TissueCategory::Leaf, SkywardAxis * (0.45f * Profile.Blade.Length), Axis3D { 0.0f, -1.0f, 0.3f }, 0.35f * Profile.Blade.Length);
}

} // namespace Frontier::GeometrySpace::Grafted
