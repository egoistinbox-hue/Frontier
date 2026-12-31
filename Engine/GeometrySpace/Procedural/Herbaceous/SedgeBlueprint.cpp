/*============================================================================================================================================
                                                             SEDGEBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of rush tufts, umbels, sedge spikes and burr heads

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SedgeBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Tilt a pose away from its own heading toward the given azimuth.
[[nodiscard]] LeafBasis OpenPose(const LeafBasis& Support, float Azimuth, float Opening) noexcept
{
    const Axis3D Radial = Support.Facing * std::cos(Azimuth) + Support.Sideways * std::sin(Azimuth);
    LeafBasis    Pose   {};
    Pose.Origin   = Support.Origin;
    Pose.Heading  = NormalizeAxis(Support.Heading * std::cos(Opening) + Radial * std::sin(Opening), Support.Heading);
    Pose.Facing   = NormalizeAxis(Support.Heading * std::sin(Opening) - Radial * std::cos(Opening), Radial * -1.0f);
    Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
    return Pose;
}

// One spikelet: overlapping keeled scales in a tight spiral, or a plain grain where scales would not be resolved.
void AppendSpikelet(
    PlantSite&    Site,
    Axis3D        Foot,
    Axis3D        Heading,
    float         Length,
    float         Width,
    Axis3D        Pigment,
    uint32_t      OrganIndex,
    GrowthRandom& Random)
{
    if (Width < 0.8f * Site.EdgeTarget)
    {
        AppendGrain(Site, Foot + Heading * (0.5f * Length), Heading, 0.5f * Width, Length / Width, Pigment * Random.NextBetween(0.8f, 1.2f), OrganIndex);
        return;
    }
    const uint32_t ScaleCount = std::clamp(static_cast<uint32_t>(3.4f * Length / Width) + 6u, 8u, 26u);
    const Axis3D   Right      = SelectPerpendicular(Heading);
    AppendGrain(Site, Foot + Heading * (0.48f * Length), Heading, 0.36f * Width, 1.25f * Length / Width, Pigment * 0.6f, OrganIndex);
    for (uint32_t ScaleIndex = 0u; ScaleIndex < ScaleCount; ++ScaleIndex)
    {
        const float  Share  = static_cast<float>(ScaleIndex) / static_cast<float>(ScaleCount);
        const Axis3D Radial = RotateAround(Right, Heading, DivergenceAngle * static_cast<float>(ScaleIndex));
        const float  Swell  = std::sin(π * Blend(0.16f, 0.92f, Share));
        AppendChaff(Site, Foot + Heading * (0.80f * Length * Share) + Radial * (0.24f * Width * Swell), NormalizeAxis(Heading + Radial * 0.34f, Heading), Radial, 0.42f * Length, 0.62f * Width, -0.3f, Pigment * Random.NextBetween(0.78f, 1.22f), OrganIndex);
    }
}

} // namespace

void AppendStrap(
    PlantSite&       Site,
    const LeafBasis& Start,
    float            Length,
    float            Width,
    float            Fall,
    float            PaleShare,
    Axis3D           PalePigment,
    Axis3D           Pigment,
    uint32_t         OrganIndex,
    GrowthRandom&    Random)
{
    AxisPosture Posture {};
    Posture.Fall   = Fall;
    Posture.Onset  = 1.7f;
    Posture.Wander = 0.12f;
    Posture.Twist  = 0.5f * Random.NextSigned();
    const uint32_t  StepCount = Site.ResolveDivisions(Length, 5u, 28u, 3.0f);
    const AxisTrace Axis      = TraceAxis(Start, Length, StepCount, Posture, Random);
    uint32_t        Preceding = 0u;
    for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
    {
        const float      s     = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
        const LeafBasis& Pose  = Axis.Poses[PoseIndex];
        const float      Beam  = std::max(0.00015f, 0.5f * Width * EvaluateReach(s, 0.78f, 0.22f, 1.0f, 1.5f, 0.95f));
        const Axis3D     Tint  = Blend(PalePigment, Pigment, PaleShare > 0.0f ? EvaluateRamp(0.72f * PaleShare, 1.10f * PaleShare, s) : 1.0f);
        const Axis3D     Lift  = Pose.Facing * (0.30f * Beam);
        const uint32_t   First = Site.AppendSheetVertex(Pose.Origin - Pose.Sideways * Beam + Lift, Tint, { 0.0f, s }, OrganIndex);
        (void)Site.AppendSheetVertex(Pose.Origin, Tint * 1.10f, { 0.5f, s }, OrganIndex);
        (void)Site.AppendSheetVertex(Pose.Origin + Pose.Sideways * Beam + Lift, Tint, { 1.0f, s }, OrganIndex);
        if (PoseIndex > 0u)
        {
            Site.Foliage.AppendQuad(Preceding, Preceding + 1u, First + 1u, First);
            Site.Foliage.AppendQuad(Preceding + 1u, Preceding + 2u, First + 2u, First + 1u);
        }
        Preceding = First;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       RUSH TUFT
//------------------------------------------------------------------------------------------------------------------------

void RushTuftGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float    Stature     = Site.Configuration.Stature * Shoot.Vigour;
    const float    Depth       = std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
    const uint32_t Count       = Site.ResolveSegments(std::max(1u, static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Profile.StemCount, 1u)) * Site.Configuration.LeafCount + 0.5f)), 1u);
    const float    Thickening  = 1.0f / std::sqrt(Site.Resolution);
    const uint32_t StemOrgan   = Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex);
    const uint32_t SheathOrgan = Site.RegisterOrgan(OrganCategory::Lamina, Shoot.ShootIndex);
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    LeafBasis      Upright     {};
    Upright.Heading  = SkywardAxis;
    Upright.Facing   = FormulateHorizontal(Shoot.Azimuth);
    Upright.Sideways = EvaluateCross(Upright.Heading, Upright.Facing);

    std::vector<BloomSite>    Heads;
    std::vector<GrowthRandom> HeadStreams;
    for (uint32_t StemIndex = 0u; StemIndex < Count; ++StemIndex)
    {
        GrowthRandom Stream  = Random.Derive(8u + StemIndex);
        const float  Rank    = (static_cast<float>(StemIndex) + 0.5f) / static_cast<float>(Count);
        const float  Azimuth = DivergenceAngle * static_cast<float>(StemIndex) + 0.5f * Stream.NextSigned();
        const float  Opening = std::max(0.2f, Blend(Profile.InnerOpening, Profile.OuterOpening, std::pow(Rank, 1.15f)) + 4.0f * Stream.NextSigned() * Site.Configuration.Variation) * RadiansPerDegree;
        LeafBasis    Start   = OpenPose(Upright, Azimuth, Opening);
        Start.Origin = Shoot.Position + (Upright.Facing * std::cos(Azimuth) + Upright.Sideways * std::sin(Azimuth)) * (Profile.TuftRadius * Stature * std::sqrt(Rank)) - SkywardAxis * 0.015f;
        const float  Length  = std::max(0.03f, Stream.SampleInterval(Profile.Height)) * Stature * Blend(1.04f, 0.84f, Rank) + Depth / std::max(0.6f, std::cos(Opening));
        const bool   Dead    = Stream.NextChance(Profile.DeadShare + 0.85f * Site.Configuration.Senescence);

        AxisPosture Posture {};
        Posture.Fall   = std::max(0.0f, Stream.SampleInterval(Profile.Arch)) * Site.Configuration.Arch * RadiansPerDegree * (Dead ? 1.8f : 1.0f);
        Posture.Onset  = 2.2f;
        Posture.Wander = 0.06f * Site.Configuration.Variation;
        const AxisTrace Culm = TraceAxis(Start, Length, Site.ResolveDivisions(Length, 7u, 30u, 9.0f), Posture, Stream);
        std::array<float, AxisTrace::Capacity>  Radii    {};
        std::array<Axis3D, AxisTrace::Capacity> Pigments {};
        const Axis3D Living = (Dead ? Site.Species.Pigment.Withered : Site.Species.Pigment.Stem) * Stream.NextBetween(0.86f, 1.14f);
        const Axis3D Tip    = Blend(Living, Site.Species.Pigment.Withered, Dead ? 1.0f : 0.55f * Stream.NextUnit());
        for (uint32_t PoseIndex = 0u; PoseIndex < Culm.PoseCount; ++PoseIndex)
        {
            const float s = static_cast<float>(PoseIndex) / static_cast<float>(Culm.PoseCount - 1u);
            Radii[PoseIndex]    = Profile.Radius * std::sqrt(Stature) * Thickening * Blend(1.0f, Profile.TipRatio, std::pow(s, 1.6f));
            Pigments[PoseIndex] = Blend(Blend(Site.Species.Pigment.StemFoot, Living, EvaluateRamp(0.0f, 0.10f + 0.6f * Depth, s * Length)), Tip, EvaluateRamp(0.86f, 1.0f, s));
        }
        StemSection Section {};
        Section.EdgeCount  = Profile.EdgeCount;
        Section.EdgeRelief = Profile.EdgeCount > 0u ? Profile.EdgeRelief : 0.0f;
        const uint32_t SideCount = Profile.EdgeCount > 0u ? Site.ResolveSegments(9u, 3u) : Site.ResolveSegments(Profile.Radius > 0.003f ? 10u : 6u, 3u);
        Site.ConstructSectionedStem({ Culm.Poses.data(), Culm.PoseCount }, { Radii.data(), Culm.PoseCount }, { Pigments.data(), Culm.PoseCount }, Section, SideCount, StemOrgan);

        for (uint32_t SheathIndex = 0u; SheathIndex < Profile.SheathCount; ++SheathIndex)
        {
            LeafBasis Clasp = OpenPose(Start, τ * Stream.NextUnit(), 0.06f);
            Clasp.Origin = Clasp.Origin + Clasp.Heading * 0.004f - Clasp.Facing * Profile.Radius;
            AppendStrap(Site, Clasp, Stream.NextBetween(0.05f, 0.13f) * std::sqrt(Stature), 4.2f * Profile.Radius * Thickening, 0.05f, 0.0f, {}, Profile.SheathPigment * Stream.NextBetween(0.7f, 1.3f), SheathOrgan, Stream);
        }
        ++Site.Statistics.LaminaCount;

        if (Profile.Bloom != nullptr && !Dead && Stream.NextChance(Profile.BloomShare * Site.Configuration.Flowering))
        {
            BloomSite Head {};
            Head.Basis      = Culm.EvaluatePose(Profile.BloomPosition);
            Head.Scale      = std::sqrt(Stature) * Stream.NextBetween(0.82f, 1.16f);
            Head.ShootIndex = Shoot.ShootIndex;
            if (Profile.BloomPosition < 0.99f) Head.Basis = OpenPose(Head.Basis, π, 0.9f); // 📝 Lateral heads break out on the outer flank of the culm
            Heads.push_back(Head);
            HeadStreams.push_back(Stream.Derive(5u));
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    for (std::size_t HeadIndex = 0u; HeadIndex < Heads.size(); ++HeadIndex) Profile.Bloom->ConstructBloom(Site, Heads[HeadIndex], HeadStreams[HeadIndex]);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      RAYED UMBEL
//------------------------------------------------------------------------------------------------------------------------

void UmbelBloom::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex   = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace     = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t RayOrgan      = Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex);
    const uint32_t SpikeletOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const uint32_t BractOrgan    = Site.RegisterOrgan(Profile.BractPale > 0.0f ? OrganCategory::Petal : OrganCategory::Lamina, Bloom.ShootIndex);
    const float    Scale         = Bloom.Scale;
    const float    RayRadius     = Profile.RayRadius * std::sqrt(Scale) / std::sqrt(Site.Resolution);

    const auto AppendCluster = [&](const LeafBasis& Pose, uint32_t Count)
    {
        for (uint32_t SpikeletIndex = 0u; SpikeletIndex < Count; ++SpikeletIndex)
        {
            const LeafBasis Seat   = OpenPose(Pose, DivergenceAngle * static_cast<float>(SpikeletIndex) + Random.NextUnit(), Count > 1u ? 0.75f * std::sqrt((static_cast<float>(SpikeletIndex) + 0.4f) / static_cast<float>(Count)) : 0.05f);
            const float     Length = Profile.SpikeletLength * Scale * Random.NextBetween(0.78f, 1.18f);
            const float     Width  = Profile.SpikeletWidth * Scale * Random.NextBetween(0.88f, 1.10f);
            AppendSpikelet(Site, Seat.Origin, Seat.Heading, Length, Width, Profile.SpikeletPigment, SpikeletOrgan, Random);
            for (uint32_t HairIndex = 0u; HairIndex < Site.ResolveSegments(Profile.WoolCount, 0u); ++HairIndex)
            {
                const LeafBasis Hair = OpenPose(Seat, τ * Random.NextUnit(), Random.NextBetween(0.4f, 1.5f));
                AppendChaff(Site, Seat.Origin + Seat.Heading * (Length * Random.NextUnit()), Hair.Heading, Hair.Facing, Profile.WoolLength * Scale * Random.NextBetween(0.5f, 1.3f), 0.00022f / std::sqrt(Site.Resolution), 1.4f * Random.NextSigned(), Profile.WoolPigment * Random.NextBetween(0.75f, 1.3f), SpikeletOrgan);
            }
        }
    };
    const auto GrowRay = [&](const LeafBasis& Start, float Length, float Sag, float Radius)
    {
        AxisPosture Posture {};
        Posture.Fall   = Sag;
        Posture.Onset  = 1.5f;
        Posture.Wander = 0.16f;
        const AxisTrace Ray = TraceAxis(Start, Length, Site.ResolveDivisions(Length, 3u, 14u, 5.0f), Posture, Random);
        AppendCosta(Site, Ray, Radius, 0.6f * Radius, Profile.RayPigment, Profile.RayPigment * 1.08f, 3u, RayOrgan);
        return Ray;
    };

    // ① Bracts first: they stand below the rays
    for (uint32_t BractIndex = 0u; BractIndex < Profile.BractCount; ++BractIndex)
    {
        const LeafBasis Start = OpenPose(Bloom.Basis, DivergenceAngle * static_cast<float>(BractIndex) + 0.4f * Random.NextSigned(), (Profile.BractSpread + 9.0f * Random.NextSigned()) * RadiansPerDegree);
        AppendStrap(Site, Start, std::max(0.006f, Random.SampleInterval(Profile.BractLength)) * Scale, Profile.BractWidth * Scale, 0.45f + 0.35f * Random.NextUnit(), Profile.BractPale, Profile.PalePigment, Profile.BractPigment * Random.NextBetween(0.9f, 1.1f), BractOrgan, Random);
    }

    // ② Rays fill a dome; the central ones are shortest
    const uint32_t RayCount = Site.ResolveSegments(Profile.RayCount, 0u);
    if (RayCount == 0u) AppendCluster(Bloom.Basis, Profile.SpikeletCount);
    for (uint32_t RayIndex = 0u; RayIndex < RayCount; ++RayIndex)
    {
        const float     Rank   = (static_cast<float>(RayIndex) + 0.5f) / static_cast<float>(RayCount);
        const LeafBasis Start  = OpenPose(Bloom.Basis, DivergenceAngle * static_cast<float>(RayIndex) + 0.35f * Random.NextSigned(), Profile.RaySpread * RadiansPerDegree * std::sqrt(Rank) * Random.NextBetween(0.85f, 1.12f));
        const float     Length = std::max(0.003f, Random.SampleInterval(Profile.RayLength)) * Scale;
        const AxisTrace Ray    = GrowRay(Start, Length, Profile.RaySag * RadiansPerDegree * Random.NextBetween(0.5f, 1.4f) * Blend(0.6f, 1.0f, Rank), RayRadius);
        AppendCluster(Ray.EvaluatePose(1.0f), Profile.SpikeletCount);
        for (uint32_t SecondaryIndex = 0u; SecondaryIndex < Profile.SecondaryCount; ++SecondaryIndex)
        {
            const LeafBasis Fork  = OpenPose(Ray.EvaluatePose(Profile.SecondaryStart * Random.NextBetween(0.86f, 1.0f)), DivergenceAngle * static_cast<float>(SecondaryIndex) + τ * Random.NextUnit(), Random.NextBetween(0.35f, 0.95f));
            const AxisTrace Outer = GrowRay(Fork, Length * Profile.SecondaryShare * Random.NextBetween(0.6f, 1.3f), 0.8f * Profile.RaySag * RadiansPerDegree, 0.7f * RayRadius);
            AppendCluster(Outer.EvaluatePose(1.0f), std::max(1u, Profile.SpikeletCount / 2u + 1u));
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SEDGE SPIKES
//------------------------------------------------------------------------------------------------------------------------

void SedgeSpikes::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t SpikeOrgan  = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const uint32_t BractOrgan  = Site.RegisterOrgan(OrganCategory::Lamina, Bloom.ShootIndex);
    const float    Scale       = Bloom.Scale;

    // ① Male spikes continue the culm
    for (uint32_t MaleIndex = 0u; MaleIndex < Profile.MaleCount; ++MaleIndex)
    {
        LeafBasis Pose = OpenPose(Bloom.Basis, DivergenceAngle * static_cast<float>(MaleIndex), 0.06f + 0.16f * static_cast<float>(MaleIndex));
        Pose.Origin = Bloom.Basis.Origin - Bloom.Basis.Heading * (0.012f * Scale * static_cast<float>(MaleIndex));
        AppendSpikelet(Site, Pose.Origin, Pose.Heading, Profile.MaleLength * Scale * Random.NextBetween(0.85f, 1.12f), 2.0f * Profile.MaleRadius * Scale, Profile.MalePigment, SpikeOrgan, Random);
        const uint32_t ScaleCount = Site.ResolveSegments(40u, 8u);
        for (uint32_t ScaleIndex = 0u; ScaleIndex < ScaleCount; ++ScaleIndex)
        {
            const float     Share = static_cast<float>(ScaleIndex) / static_cast<float>(ScaleCount);
            const LeafBasis Scaled = OpenPose(Pose, DivergenceAngle * static_cast<float>(ScaleIndex), 0.30f);
            AppendChaff(Site, Pose.Origin + Pose.Heading * (0.92f * Profile.MaleLength * Scale * Share) - Scaled.Facing * (0.6f * Profile.MaleRadius * Scale), Scaled.Heading, Scaled.Facing * -1.0f, 0.0050f * Scale, 0.0014f * Scale, -0.2f, Profile.MalePigment * Random.NextBetween(0.75f, 1.3f), SpikeOrgan);
        }
    }

    // ② Female spikes hang from the culm below, each in the axil of a leafy bract
    for (uint32_t SpikeIndex = 0u; SpikeIndex < Profile.SpikeCount; ++SpikeIndex)
    {
        const float  Azimuth = DivergenceAngle * static_cast<float>(SpikeIndex) + 0.4f * Random.NextSigned();
        LeafBasis    Seat    = OpenPose(Bloom.Basis, Azimuth, 0.42f);
        Seat.Origin = Bloom.Basis.Origin - Bloom.Basis.Heading * (Profile.SpikeSpacing * Scale * (static_cast<float>(SpikeIndex) + 0.35f));
        const float Peduncle = std::max(0.002f, Random.SampleInterval(Profile.PeduncleLength)) * Scale * Blend(0.6f, 1.3f, static_cast<float>(SpikeIndex) / static_cast<float>(std::max(1u, Profile.SpikeCount)));
        const float Length   = std::max(0.010f, Random.SampleInterval(Profile.SpikeLength)) * Scale;
        AxisPosture Posture {};
        Posture.Fall   = Profile.SpikeSag * RadiansPerDegree * Random.NextBetween(0.80f, 1.15f);
        Posture.Onset  = 0.95f;
        Posture.Wander = 0.10f;
        const AxisTrace Axis = TraceAxis(Seat, Peduncle + Length, 22u, Posture, Random);
        AppendCosta(Site, Axis, 0.0008f * Scale, 0.0005f * Scale, Profile.BractPigment, Profile.SacPigment * 0.8f, 4u, SpikeOrgan);
        const uint32_t SacCount = Site.ResolveSegments(Profile.SacCount, 16u);
        const float    Swelling = 1.0f / std::sqrt(Site.Resolution);
        for (uint32_t SacIndex = 0u; SacIndex < SacCount; ++SacIndex)
        {
            const float     Share   = (static_cast<float>(SacIndex) + 0.5f) / static_cast<float>(SacCount);
            const LeafBasis Pose    = Axis.EvaluatePose((Peduncle + Length * Share) / (Peduncle + Length));
            const LeafBasis Sac     = OpenPose(Pose, DivergenceAngle * static_cast<float>(SacIndex), (Profile.SacSpread + 7.0f * Random.NextSigned()) * RadiansPerDegree * Blend(1.12f, 0.70f, Share * Share));
            const float     Extent  = Profile.SacLength * Scale * Swelling * Random.NextBetween(0.88f, 1.10f) * Blend(1.0f, 0.70f, std::pow(Share, 5.0f));
            const Axis3D    Foot    = Pose.Origin - Sac.Facing * (Profile.SpikeRadius * Scale * std::cos(Profile.SacSpread * RadiansPerDegree));
            const Axis3D    Tint    = Profile.SacPigment * Random.NextBetween(0.84f, 1.14f);
            AppendGrain(Site, Foot + Sac.Heading * (0.46f * Extent), Sac.Heading, 0.5f * Profile.SacWidth * Scale * Swelling, Extent / (Profile.SacWidth * Scale * Swelling), Tint, SpikeOrgan);
            if (Profile.AwnLength > 0.0f) AppendChaff(Site, Foot + Sac.Heading * (0.70f * Extent), NormalizeAxis(Sac.Heading + Pose.Heading * 0.12f, Sac.Heading), Sac.Facing, Profile.AwnLength * Scale * Random.NextBetween(0.8f, 1.2f), 0.00042f * Scale * Swelling, 0.25f * Random.NextSigned(), Profile.AwnPigment * Random.NextBetween(0.85f, 1.2f), SpikeOrgan);
        }
        if (Profile.BractLength > 0.0f)
        {
            LeafBasis Bract = OpenPose(Bloom.Basis, Azimuth + 0.25f, 0.30f);
            Bract.Origin = Seat.Origin;
            AppendStrap(Site, Bract, Profile.BractLength * Scale * Random.NextBetween(0.7f, 1.2f), Profile.BractWidth * Scale, 1.1f * Random.NextBetween(0.6f, 1.3f), 0.0f, {}, Profile.BractPigment * Random.NextBetween(0.9f, 1.1f), BractOrgan, Random);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       BURR SPIKE
//------------------------------------------------------------------------------------------------------------------------

void BurrSpike::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t HeadOrgan   = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const uint32_t AxisOrgan   = Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex);
    const uint32_t HeadCount   = Profile.FemaleCount + Profile.MaleCount;
    LeafBasis      Pose        = Bloom.Basis;
    std::vector<TubeStation> Stations;
    Stations.push_back({ Pose.Origin, Profile.AxisRadius * Bloom.Scale, Profile.AxisPigment });
    for (uint32_t HeadIndex = 0u; HeadIndex < HeadCount; ++HeadIndex)
    {
        // 📝 The axis kinks away from every head it has just carried
        const bool   Fruiting = HeadIndex < Profile.FemaleCount;
        const float  Side     = (HeadIndex & 1u) == 0u ? 1.0f : -1.0f;
        const float  Radius   = (Fruiting ? Profile.FemaleRadius * Blend(1.0f, 0.82f, static_cast<float>(HeadIndex) / static_cast<float>(HeadCount)) : Profile.MaleRadius * Random.NextBetween(0.8f, 1.1f)) * Bloom.Scale;
        Pose.Heading  = NormalizeAxis(RotateAround(Pose.Heading, Pose.Facing, Side * 0.20f), Pose.Heading);
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        Pose.Origin   = Pose.Origin + Pose.Heading * (Profile.HeadSpacing * Bloom.Scale * (Fruiting ? 1.0f : 0.52f));
        Stations.push_back({ Pose.Origin, Profile.AxisRadius * Bloom.Scale * Blend(0.95f, 0.45f, static_cast<float>(HeadIndex) / static_cast<float>(HeadCount)), Profile.AxisPigment });
        const Axis3D   Centre = Pose.Origin + Pose.Sideways * (Side * (Fruiting ? 0.55f * Radius : 0.0f));
        const uint32_t Count  = Site.ResolveSegments(Fruiting ? Profile.AcheneCount : Profile.AcheneCount / 2u, 14u);
        for (uint32_t AcheneIndex = 0u; AcheneIndex < Count; ++AcheneIndex)
        {
            const float  Climb   = 1.0f - 2.0f * (static_cast<float>(AcheneIndex) + 0.5f) / static_cast<float>(Count);
            const float  Turn    = DivergenceAngle * static_cast<float>(AcheneIndex);
            const float  Planar  = std::sqrt(std::max(0.0f, 1.0f - Climb * Climb));
            const Axis3D Outward = Pose.Heading * Climb + (Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn)) * Planar;
            if (Fruiting)
            {
                AppendGrain(Site, Centre + Outward * (0.56f * Radius), Outward, 0.115f * Radius / std::sqrt(Site.Resolution), 3.0f, Profile.FemalePigment * Random.NextBetween(0.82f, 1.15f), HeadOrgan);
                AppendChaff(Site, Centre + Outward * (0.84f * Radius), Outward, SelectPerpendicular(Outward), 0.36f * Radius, 0.10f * Radius, 0.5f * Random.NextSigned(), Profile.BeakPigment * Random.NextBetween(0.85f, 1.2f), HeadOrgan);
            }
            else
            {
                AppendChaff(Site, Centre + Outward * (0.25f * Radius), Outward, SelectPerpendicular(Outward), 0.95f * Radius * Random.NextBetween(0.7f, 1.15f), 0.13f * Radius, 0.7f * Random.NextSigned(), Profile.MalePigment * Random.NextBetween(0.85f, 1.15f), HeadOrgan);
            }
        }
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(7u, 4u), AxisOrgan);
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
