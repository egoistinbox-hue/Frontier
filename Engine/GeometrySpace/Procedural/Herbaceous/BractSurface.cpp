/*============================================================================================================================================
                                                              BRACTSURFACE.CPP
============================================================================================================================================*/
// 🧩 Construction of rolled sheets and of the spikes that carry them

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BractSurface.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                         BRACT
//------------------------------------------------------------------------------------------------------------------------

uint32_t RegisterBract(
    PlantSite&          Site,
    const BractProfile& Profile,
    OrganCategory       Category,
    uint32_t            ShootIndex)
{
    const uint32_t OrganIndex = Site.RegisterOrgan(Category, ShootIndex);
    Site.Organs[OrganIndex].Underside      = Profile.Underside;
    Site.Organs[OrganIndex].UndersideShare = Profile.UndersideShare;
    return OrganIndex;
}

void AppendBract(
    PlantSite&          Site,
    const BractProfile& Profile,
    const LeafBasis&    Start,
    float               Scale,
    GrowthRandom&       Random,
    uint32_t            OrganIndex)
{
    const float    Length      = Profile.Length * Scale * Random.NextBetween(0.95f, 1.05f);
    const float    Broad       = 0.5f * Profile.Width * Scale * Random.NextBetween(0.96f, 1.04f);
    const uint32_t RowCount    = Site.ResolveDivisions(Length, 6u, 60u, 1.7f);
    const uint32_t Flank       = Site.ResolveDivisions(Broad, 3u, 24u, 1.7f);
    const uint32_t ColumnCount = 2u * Flank + 1u;
    const float    Phase       = τ * Random.NextUnit();
    const float    Tint        = Random.NextBetween(0.94f, 1.06f);
    const float    Curl        = Profile.Curl * Random.NextBetween(0.85f, 1.15f) * RadiansPerDegree;
    const uint32_t First       = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    LeafBasis      Pose        = Start;
    std::vector<Axis3D> Row(ColumnCount);
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float s      = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const float Half   = std::max(0.0002f, Broad * EvaluateReach(s, Profile.FootWidth, Profile.WidestPosition, 0.85f, Profile.TipShape, Profile.TipPoint));
        const float Turned = Blend(Profile.Wrap, Profile.WrapTip, EvaluateRamp(0.0f, 1.0f, s)) * RadiansPerDegree;
        const float Step   = Half / static_cast<float>(Flank);
        for (const float Side : { -1.0f, 1.0f })
        {
            // 📝 The section is integrated from the middle outward, so its arc length stays the true width of the sheet
            float Lateral = 0.0f;
            float Height  = 0.0f;
            Row[Flank] = Pose.Origin;
            for (uint32_t StepIndex = 1u; StepIndex <= Flank; ++StepIndex)
            {
                const float w = (static_cast<float>(StepIndex) - 0.5f) / static_cast<float>(Flank);
                const float φ = Profile.Keel * RadiansPerDegree + Turned * w - Profile.Flare * RadiansPerDegree * EvaluateRamp(0.58f, 1.0f, w);
                Lateral += Step * std::cos(φ);
                Height  += Step * std::sin(φ);
                const float  Edge   = static_cast<float>(StepIndex) / static_cast<float>(Flank);
                const float  Relief = Profile.RibRelief * Scale * std::cos(τ * Profile.RibCount * Edge) * (1.0f - Edge * Edge) + Profile.Undulation * Half * Edge * Edge * std::sin(τ * Profile.WaveCount * s + Phase + 1.9f * Side);
                const float  Nested = Turned > 2.6f && Side > 0.0f ? 1.0f + 0.07f * Edge : 1.0f; // 📝 One margin lies outside the other where the sheet closes into a tube
                const float  Behind = Profile.Ears > 0.0f ? Profile.Ears * Length * std::sin(0.80f * π * Edge) * (1.0f - s) * (1.0f - s) * (1.0f - s) : 0.0f;
                const Axis3D Place  = Pose.Origin - Pose.Heading * Behind + Pose.Sideways * (Side * (Lateral * Nested - std::sin(φ) * Relief)) + Pose.Facing * (Height * Nested + std::cos(φ) * Relief);
                Row[Side > 0.0f ? Flank + StepIndex : Flank - StepIndex] = Place;
            }
        }
        Axis3D Along = Blend(Profile.FootPigment, Profile.Pigment, EvaluateRamp(0.0f, std::max(0.01f, Profile.FootShare), s)) * Tint;
        if (Profile.TipShare > 0.0f) Along = Blend(Along, Profile.TipPigment * Tint, EvaluateRamp(1.0f - Profile.TipShare, 1.0f - 0.30f * Profile.TipShare, s));
        for (uint32_t ColumnIndex = 0u; ColumnIndex < ColumnCount; ++ColumnIndex)
        {
            const float Across = static_cast<float>(ColumnIndex) / static_cast<float>(Flank) - 1.0f;
            const float Edge   = std::abs(Across);
            Axis3D      Colour = Along * (1.0f + 0.05f * std::cos(τ * Profile.RibCount * Edge));
            if (Profile.MarginShare > 0.0f) Colour = Blend(Colour, Profile.MarginPigment, EvaluateRamp(1.0f - Profile.MarginShare, 1.0f - 0.25f * Profile.MarginShare, Edge));
            (void)Site.AppendSheetVertex(Row[ColumnIndex], Colour, { 0.5f + 0.5f * Across, s }, OrganIndex);
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex + 1u < ColumnCount && RowIndex > 0u; ++ColumnIndex)
        {
            const uint32_t Present   = First + RowIndex * ColumnCount + ColumnIndex;
            const uint32_t Preceding = Present - ColumnCount;
            Site.Foliage.AppendQuad(Preceding, Preceding + 1u, Present + 1u, Present);
        }
        PitchBasis(Pose, Curl * Profile.CurlOnset * std::pow(std::max(0.001f, s), Profile.CurlOnset - 1.0f) / static_cast<float>(RowCount));
        Pose.Origin = Pose.Origin + Pose.Heading * (Length / static_cast<float>(RowCount));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BRACT SPIKE
//------------------------------------------------------------------------------------------------------------------------

AxisTrace TraceRachis(
    const LeafBasis& Start,
    float            Peduncle,
    float            Length,
    float            Hang,
    GrowthRandom&    Random,
    float&           RachisStart)
{
    constexpr uint32_t StepCount = 84u; // [cnt] - Even steps along stalk and rachis together
    const uint32_t     Bare      = Peduncle > 0.0f ? std::clamp(static_cast<uint32_t>(static_cast<float>(StepCount) * Peduncle / (Peduncle + Length) + 0.5f), 4u, StepCount - 12u) : 0u;
    const uint32_t     Seed      = Random.NextBits();
    const float        Phase     = 16.0f * Random.NextUnit();
    const float        Step      = (Peduncle + Length) / static_cast<float>(StepCount);
    AxisTrace          Route     {};
    LeafBasis          Pose      = Start;
    Route.PoseCount = StepCount + 1u;
    Route.Length    = Peduncle + Length;
    for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
    {
        Route.Poses[StepIndex] = Pose;
        const float s      = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
        const float w      = Bare > 0u ? static_cast<float>(StepIndex) / static_cast<float>(Bare) : 2.0f;
        const float Turn   = Hang > 0.0f ? (w < 1.0f ? Hang * 1.25f * std::pow(w + 0.02f, 0.25f) / static_cast<float>(Bare) : 0.9f * Hang / static_cast<float>(StepCount)) : 0.0f;
        const float Wander = 0.10f * EvaluateWander(Phase + 3.0f * s, Seed) / static_cast<float>(StepCount) * 2.0f;

        // 📝 Weight pulls until the rachis hangs plumb and never beyond
        const Axis3D Heading = SteerToward(Pose.Heading, SkywardAxis * -1.0f, Turn);
        const Axis3D Hinge   = EvaluateCross(Pose.Heading, Heading);
        const float  Sine    = EvaluateLength(Hinge);
        if (Sine > 1.0e-6f) Pose.Facing = RotateAround(Pose.Facing, Hinge * (1.0f / Sine), std::asin(std::min(1.0f, Sine)));
        Pose.Heading  = NormalizeAxis(RotateAround(Heading, Pose.Facing, Wander), Heading);
        Pose.Facing   = NormalizeAxis(RejectFrom(Pose.Facing, Pose.Heading), SelectPerpendicular(Pose.Heading));
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        Pose.Origin   = Pose.Origin + Pose.Heading * Step;
    }
    RachisStart = static_cast<float>(Bare) / static_cast<float>(StepCount);
    return Route;
}

void AppendClosedBud(
    PlantSite&       Site,
    const ClosedBud& Bud,
    const LeafBasis& Start,
    float            Scale,
    uint32_t         ShootIndex,
    GrowthRandom&    Random)
{
    if (Bud.Count == 0u) return;

    const BractProfile& Bract      = Bud.Bract;
    const uint32_t      OrganIndex = RegisterBract(Site, Bract, OrganCategory::Petal, ShootIndex);
    const float         Length     = Bud.Length * Scale;
    const float         Radius     = Bud.Radius * Scale;
    const uint32_t      RowCount   = Site.ResolveDivisions(Length, 10u, 64u, 1.6f);
    const uint32_t      Columns    = 2u * Site.ResolveDivisions(1.7f * Radius, 6u, 26u, 1.6f);
    for (uint32_t BractIndex = 0u; BractIndex < Bud.Count; ++BractIndex)
    {
        const float    Rank  = (static_cast<float>(BractIndex) + 0.5f) / static_cast<float>(Bud.Count);
        const float    Turn  = DivergenceAngle * static_cast<float>(BractIndex) + 0.10f * Random.NextSigned();
        const float    End   = Blend(1.0f, 0.80f, Rank) * Random.NextBetween(0.98f, 1.02f);
        const float    Layer = 1.0f + 0.055f * Rank;
        const float    Tint  = Random.NextBetween(0.90f, 1.08f);
        const uint32_t First = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
        {
            const float s       = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
            const float h       = End * s;
            const float Girth   = Radius * (EvaluateReach(h, 0.40f, 0.36f, 0.80f, 1.75f, 0.92f) * Layer + 0.012f);
            const float Opening = Bract.Wrap * RadiansPerDegree * EvaluateReach(s, 0.92f, 0.30f, 1.0f, 2.3f, 0.66f);
            for (uint32_t ColumnIndex = 0u; ColumnIndex <= Columns; ++ColumnIndex)
            {
                const float  Across = 2.0f * static_cast<float>(ColumnIndex) / static_cast<float>(Columns) - 1.0f;
                const float  Edge   = std::abs(Across);
                const float  θ      = Turn + Across * Opening;
                const float  Loose  = 0.020f * Radius * std::pow(std::max(Edge, s), 8.0f) + Bract.RibRelief * Scale * std::cos(τ * Bract.RibCount * Edge);
                const Axis3D Place  = Start.Origin + Start.Heading * (Length * h) + (Start.Facing * std::cos(θ) + Start.Sideways * std::sin(θ)) * (Girth + Loose);
                (void)Site.AppendSheetVertex(Place, Blend(Bract.Pigment, Bract.TipPigment, Bract.TipShare * s) * Tint, { 0.5f + 0.5f * Across, s }, OrganIndex);
            }
            for (uint32_t ColumnIndex = 0u; ColumnIndex < Columns && RowIndex > 0u; ++ColumnIndex)
            {
                // 📝 The upper side of a bract is its inner one, so the winding faces the axis
                const uint32_t Present   = First + RowIndex * (Columns + 1u) + ColumnIndex;
                const uint32_t Preceding = Present - (Columns + 1u);
                Site.Foliage.AppendQuad(Preceding + 1u, Preceding, Present, Present + 1u);
            }
        }
    }
}

void AppendBractTier(
    PlantSite&       Site,
    const BractTier& Tier,
    const AxisTrace& Axis,
    float            Scale,
    uint32_t         ShootIndex,
    GrowthRandom&    Random)
{
    const uint32_t BractOrgan  = RegisterBract(Site, Tier.Bract, OrganCategory::Petal, ShootIndex);
    const uint32_t FlowerOrgan = Tier.FlowerCount > 0u ? Site.RegisterOrgan(OrganCategory::Fertile, ShootIndex) : BractOrgan;
    for (uint32_t BractIndex = 0u; BractIndex < Tier.Count; ++BractIndex)
    {
        const float     f       = (static_cast<float>(BractIndex) + 0.5f) / static_cast<float>(Tier.Count);
        const LeafBasis Pose    = Axis.EvaluatePose(Blend(Tier.Start, Tier.Finish, f));
        const float     Turn    = (90.0f + Tier.Divergence * static_cast<float>(BractIndex) + Tier.Drift * Random.NextSigned()) * RadiansPerDegree;
        const Axis3D    Radial  = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
        const float     Opening = (Blend(Tier.FootOpening, Tier.TipOpening, f) + Tier.Drift * Random.NextSigned()) * RadiansPerDegree;
        const float     Size    = Scale * Blend(Tier.FootScale, Tier.TipScale, f) * Random.NextBetween(0.95f, 1.05f);
        const float     Radius  = Scale * Blend(Tier.Radius, Tier.TipRadius, f);
        BractProfile    Bract   = Tier.Bract;
        const float     Aged    = Tier.AgedShare * (1.0f - f) * Random.NextBetween(0.8f, 1.2f);
        if (Aged > 0.0f)
        {
            Bract.Pigment       = Blend(Bract.Pigment, Tier.AgedPigment, Saturate(Aged));
            Bract.TipPigment    = Blend(Bract.TipPigment, Tier.AgedPigment, 0.8f * Saturate(Aged));
            Bract.FootPigment   = Blend(Bract.FootPigment, Tier.AgedPigment, 0.8f * Saturate(Aged));
        }
        const LeafBasis Foot = FormulateTilted(Pose.Origin + Radial * Radius, Pose.Heading, Radial, Opening);
        AppendBract(Site, Bract, Foot, Size, Random, BractOrgan);

        // 📝 Flowers stand in a row between rachis and bract
        for (uint32_t FlowerIndex = 0u; FlowerIndex < Tier.FlowerCount; ++FlowerIndex)
        {
            const float  Rank      = Tier.FlowerCount > 1u ? 2.0f * static_cast<float>(FlowerIndex) / static_cast<float>(Tier.FlowerCount - 1u) - 1.0f : 0.0f;
            LeafBasis    Tube      = Foot;
            AxisPosture  Posture   {};
            Posture.Wander = 0.25f;
            Tube.Heading  = NormalizeAxis(Foot.Heading * (1.0f - Tier.FlowerLift) + Pose.Heading * Tier.FlowerLift + Foot.Sideways * (0.45f * Rank * Tier.FlowerSpread) + Foot.Sideways * (0.12f * Random.NextSigned()), Foot.Heading);
            Tube.Facing   = NormalizeAxis(RejectFrom(Foot.Facing, Tube.Heading), SelectPerpendicular(Tube.Heading));
            Tube.Sideways = EvaluateCross(Tube.Heading, Tube.Facing);
            Tube.Origin   = Foot.Origin + Foot.Sideways * (0.5f * Rank * Tier.FlowerSpread * Bract.Width * Size * 0.5f) + Foot.Facing * (0.0035f * Size);
            const AxisTrace Route = TraceAxis(Tube, Tier.FlowerLength * Size * Random.NextBetween(0.75f, 1.12f), 6u, Posture, Random);
            AppendCosta(Site, Route, Tier.FlowerRadius * Size, 0.55f * Tier.FlowerRadius * Size, Tier.FlowerPigment, Tier.FlowerTip, 6u, FlowerOrgan);
        }
    }
}

void BractSpike::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const float    Scale       = Bloom.Scale;
    float          RachisStart = 0.0f;
    AxisTrace      Axis        = TraceRachis(Bloom.Basis, Profile.Peduncle * Scale, Profile.Length * Scale, Random.SampleInterval(Profile.Hang) * RadiansPerDegree, Random, RachisStart);

    // ① Rachis. In two-ranked spikes it bends toward every bract
    if (Profile.ZigZag > 0.0f && !Profile.Tiers.empty())
    {
        for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
        {
            const float s    = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
            const float f    = (s - RachisStart) / (1.0f - RachisStart) * static_cast<float>(Profile.Tiers.front().Count);
            const float Bend = 2.0f / π * std::asin(std::clamp(std::cos(π * (f - 0.5f)), -1.0f, 1.0f));
            Axis.Poses[PoseIndex].Origin = Axis.Poses[PoseIndex].Origin + Axis.Poses[PoseIndex].Sideways * (Profile.ZigZag * Scale * Bend * EvaluateRamp(-0.6f, 0.5f, f));
        }
    }
    std::vector<LeafBasis> Poses(Axis.Poses.begin(), Axis.Poses.begin() + Axis.PoseCount);
    std::vector<float>     Radii;
    std::vector<Axis3D>    Pigments;
    for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
    {
        const float s = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
        Radii.push_back(Scale * Blend(Profile.AxisRadius, Profile.TipRadius, s));
        Pigments.push_back(Blend(Profile.StalkPigment, Profile.AxisPigment, EvaluateRamp(RachisStart - 0.12f, RachisStart + 0.02f, s)));
    }
    Site.ConstructSectionedStem(Poses, Radii, Pigments, {}, Site.ResolveSegments(12u, 6u), Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex));

    // ② Bracts
    for (const BractTier& Tier : Profile.Tiers)
    {
        BractTier Placed = Tier;
        Placed.Start  = Blend(RachisStart, 1.0f, Tier.Start);
        Placed.Finish = Blend(RachisStart, 1.0f, Tier.Finish);
        AppendBractTier(Site, Placed, Axis, Scale, Bloom.ShootIndex, Random);
    }
    AppendClosedBud(Site, Profile.Bud, Axis.Poses[Axis.PoseCount - 1u], Scale, Bloom.ShootIndex, Random);
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
