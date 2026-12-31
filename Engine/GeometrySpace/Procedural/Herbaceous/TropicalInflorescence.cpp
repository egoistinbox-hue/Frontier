/*============================================================================================================================================
                                                         TROPICALINFLORESCENCE.CPP
============================================================================================================================================*/
// 🧩 Construction of banana bunches, crane flowers, canna racemes, bat flowers and titan arums

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/TropicalInflorescence.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                      BANANA BUNCH
//------------------------------------------------------------------------------------------------------------------------

void HandRaceme::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const float    Scale       = Bloom.Scale;
    const float    Hanging     = Profile.FruitLength + Profile.BareLength;
    float          RachisStart = 0.0f;
    const AxisTrace Axis       = TraceRachis(Bloom.Basis, Profile.Peduncle * Scale, Hanging * Scale, Random.SampleInterval(Profile.Hang) * RadiansPerDegree, Random, RachisStart);
    const float    FruitEnd    = Blend(RachisStart, 1.0f, Profile.FruitLength / Hanging);

    // ① Stalk and rachis; the bare part is ringed by the scars of fallen bracts
    std::vector<LeafBasis> Poses(Axis.Poses.begin(), Axis.Poses.begin() + Axis.PoseCount);
    std::vector<float>     Radii;
    std::vector<Axis3D>    Pigments;
    for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
    {
        const float s    = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
        const bool  Scar = s > FruitEnd && PoseIndex % 3u == 0u;
        Radii.push_back(Scale * Profile.PeduncleRadius * Blend(1.0f, 0.42f, EvaluateRamp(0.0f, 1.0f, s)) * (Scar ? 1.12f : 1.0f));
        Pigments.push_back(Scar ? Profile.ScarPigment : Profile.StalkPigment);
    }
    Site.ConstructSectionedStem(Poses, Radii, Pigments, {}, Site.ResolveSegments(16u, 7u), Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex));

    // ② Hands. A finger leaves the rachis sideways and turns to the sky while it fills
    const uint32_t FruitOrgan = Site.RegisterOrgan(OrganCategory::Fruit, Bloom.ShootIndex);
    const uint32_t SideCount  = Site.ResolveSegments(10u, 5u);
    const uint32_t StepCount  = Site.ResolveSegments(13u, 6u);
    StemSection    Section    {};
    Section.EdgeCount  = 5u;
    Section.EdgeRelief = Profile.EdgeRelief;
    for (uint32_t HandIndex = 0u; HandIndex < Profile.HandCount; ++HandIndex)
    {
        const float     f       = (static_cast<float>(HandIndex) + 0.4f) / static_cast<float>(Profile.HandCount);
        const LeafBasis Pose    = Axis.EvaluatePose(Blend(RachisStart, FruitEnd, f));
        const float     Azimuth = 2.62f * static_cast<float>(HandIndex) + 0.3f * Random.NextSigned();
        const uint32_t  Row     = std::max(3u, static_cast<uint32_t>(static_cast<float>(Profile.FingerCount) * Blend(1.0f, 0.72f, f)) / 2u);
        const float     Size    = Scale * Blend(1.0f, 0.74f, f);
        const float     Girth   = Scale * Profile.PeduncleRadius * 0.74f;
        for (uint32_t FingerIndex = 0u; FingerIndex < 2u * Row; ++FingerIndex)
        {
            const float  Rank    = (static_cast<float>(FingerIndex % Row) + (FingerIndex < Row ? 0.0f : 0.5f)) / static_cast<float>(Row) - 0.47f;
            const float  Turn    = Azimuth + Rank * Profile.HandSpan * RadiansPerDegree;
            const Axis3D Radial  = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
            const float  Tier    = FingerIndex < Row ? 1.0f : -1.0f;
            const float  Length  = Profile.FingerLength * Size * Random.NextBetween(0.88f, 1.08f) * (1.0f - 0.35f * Rank * Rank);
            const float  Radius  = Profile.FingerRadius * Size * Random.NextBetween(0.93f, 1.06f);
            LeafBasis    Finger  {};
            Finger.Origin  = Pose.Origin + Radial * (0.75f * Girth) - Pose.Heading * (Tier * 0.52f * Radius);
            Finger.Heading = NormalizeAxis(Radial + Pose.Heading * (0.30f - 0.28f * Tier), Radial);
            Finger.Facing  = NormalizeAxis(RejectFrom(SkywardAxis, Finger.Heading), Radial);
            std::vector<LeafBasis> Steps;
            std::vector<float>     Girths;
            std::vector<Axis3D>    Colours;
            const float            Turning = Profile.FingerTurn * RadiansPerDegree * Random.NextBetween(0.85f, 1.15f) / static_cast<float>(StepCount);
            const float            Ripe    = Random.NextBetween(0.90f, 1.10f);
            for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
            {
                const float s      = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
                const float Filled = EvaluateRamp(0.05f, 0.32f, s) * (1.0f - 0.50f * EvaluateRamp(0.76f, 0.97f, s));
                Finger.Sideways = EvaluateCross(Finger.Heading, Finger.Facing);
                Steps.push_back(Finger);
                Girths.push_back(Radius * Blend(0.34f, 1.0f, Filled) * (s > 0.985f ? 0.62f : 1.0f));
                Colours.push_back(s > 0.955f ? Profile.EndPigment : Blend(Profile.StalkPigment, Profile.FruitPigment, EvaluateRamp(0.02f, 0.18f, s)) * Ripe);
                Finger.Heading = SteerToward(Finger.Heading, SkywardAxis, Turning * (0.5f + 1.1f * s));
                Finger.Facing  = NormalizeAxis(RejectFrom(Finger.Facing, Finger.Heading), Radial);
                Finger.Origin  = Finger.Origin + Finger.Heading * (Length / static_cast<float>(StepCount));
            }
            Site.ConstructSectionedStem(Steps, Girths, Colours, Section, SideCount, FruitOrgan);
        }
    }

    // ③ Male bud with one or more lifted bracts
    AxisPosture Straight {};
    AppendClosedBud(Site, Profile.Bud, Axis.Poses[Axis.PoseCount - 1u], Scale, Bloom.ShootIndex, Random);
    const uint32_t LiftedOrgan = RegisterBract(Site, Profile.Lifted, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t FlowerOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    for (uint32_t LiftedIndex = 0u; LiftedIndex < Profile.LiftedCount; ++LiftedIndex)
    {
        const float     Turn    = 2.4f * static_cast<float>(LiftedIndex) + 1.1f;
        const LeafBasis Pose    = Axis.EvaluatePose(0.985f - 0.035f * static_cast<float>(LiftedIndex));
        const Axis3D    Radial  = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
        const float     Girth   = Radii.back();
        AppendBract(Site, Profile.Lifted, FormulateTilted(Pose.Origin + Radial * Girth, Pose.Heading, Radial, 1.05f + 0.35f * static_cast<float>(LiftedIndex)), Scale, Random, LiftedOrgan);
        for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.FlowerCount; ++FlowerIndex)
        {
            const uint32_t Half    = std::max(1u, Profile.FlowerCount / 2u);
            const float    Rank    = (static_cast<float>(FlowerIndex % Half) + 0.5f) / static_cast<float>(Half) - 0.5f;
            const Axis3D   Across  = EvaluateCross(Pose.Heading, Radial);
            const Axis3D   Forward = NormalizeAxis(Radial + Across * (1.5f * Rank) + Pose.Heading * (FlowerIndex < Half ? 0.55f : 0.95f), Radial);
            LeafBasis      Tube    = FormulateTilted(Pose.Origin + Radial * Girth + Across * (1.7f * Rank * Girth), Forward, SelectPerpendicular(Forward), 0.0f);
            const AxisTrace Route  = TraceAxis(Tube, Profile.FlowerLength * Scale * Random.NextBetween(0.85f, 1.1f), 5u, Straight, Random);
            AppendCosta(Site, Route, 0.0036f * Scale, 0.0050f * Scale, Profile.FlowerPigment, Profile.FlowerTip, 6u, FlowerOrgan);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      CRANE FLOWER
//------------------------------------------------------------------------------------------------------------------------

void CraneFlower::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t SpatheOrgan = RegisterBract(Site, Profile.Spathe, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t SepalOrgan  = RegisterBract(Site, Profile.Sepal, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t ArrowOrgan  = RegisterBract(Site, Profile.Arrow, OrganCategory::Petal, Bloom.ShootIndex);
    const float    Scale       = Bloom.Scale;
    for (uint32_t PerchIndex = 0u; PerchIndex < std::max(1u, Profile.SpatheCount); ++PerchIndex)
    {
        // ① Perch, open toward the sky
        const Axis3D    Radial = PerchIndex % 2u == 0u ? Bloom.Basis.Facing * -1.0f : Bloom.Basis.Facing;
        const Axis3D    Foot   = Bloom.Basis.Origin + Bloom.Basis.Heading * (0.34f * Profile.Spathe.Length * Scale * static_cast<float>(PerchIndex));
        const LeafBasis Perch  = FormulateTilted(Foot, Bloom.Basis.Heading, Radial, Profile.SpatheOpening * RadiansPerDegree);
        AppendBract(Site, Profile.Spathe, Perch, Scale, Random, SpatheOrgan);

        // ② Crest of flowers. The oldest stands furthest back
        for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.FlowerCount; ++FlowerIndex)
        {
            const float  Rank   = Profile.FlowerCount > 1u ? static_cast<float>(FlowerIndex) / static_cast<float>(Profile.FlowerCount - 1u) : 0.5f;
            const Axis3D Origin = Perch.Origin + Perch.Heading * (Profile.Spathe.Length * Scale * Blend(0.13f, 0.34f, Rank)) + Perch.Facing * (0.008f * Scale);
            const float  Lean   = Blend(-0.42f, 0.30f, Rank) + 0.08f * Random.NextSigned();
            const auto   Orient = [&](float Forward, float Lateral)
            {
                const Axis3D Heading = NormalizeAxis(Perch.Facing * std::cos(Forward) + Perch.Heading * std::sin(Forward) + Perch.Sideways * Lateral, Perch.Facing);
                LeafBasis    Pose    {};
                Pose.Origin   = Origin;
                Pose.Heading  = Heading;
                Pose.Facing   = NormalizeAxis(RejectFrom(Perch.Heading * -1.0f - Perch.Sideways * (0.8f * Lateral), Heading), Perch.Heading);
                Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
                return Pose;
            };
            AppendBract(Site, Profile.Sepal, Orient(Lean - 0.10f, 0.30f), Scale, Random, SepalOrgan);
            AppendBract(Site, Profile.Sepal, Orient(Lean - 0.04f, -0.32f), Scale, Random, SepalOrgan);
            AppendBract(Site, Profile.Sepal, Orient(Lean + 0.62f, 0.05f), 0.96f * Scale, Random, SepalOrgan);

            // 📝 The arrow: a narrow shaft with two barbs behind its head
            const LeafBasis Shaft = Orient(Lean + 0.86f, -0.05f);
            AppendBract(Site, Profile.Arrow, Shaft, Scale, Random, ArrowOrgan);
            BractProfile Barb = Profile.Arrow;
            Barb.Length *= 0.40f;
            Barb.Width  *= 0.85f;
            for (const float Side : { -1.0f, 1.0f })
            {
                LeafBasis Wing = Shaft;
                Wing.Origin   = Shaft.Origin + Shaft.Heading * (0.74f * Profile.Arrow.Length * Scale);
                Wing.Heading  = NormalizeAxis(Shaft.Heading * -0.80f + Shaft.Sideways * (0.62f * Side), Shaft.Heading);
                Wing.Sideways = EvaluateCross(Wing.Heading, Wing.Facing);
                AppendBract(Site, Barb, Wing, Scale, Random, ArrowOrgan);
            }
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      CANNA RACEME
//------------------------------------------------------------------------------------------------------------------------

void CannaRaceme::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex    = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace      = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t AxisOrgan      = Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex);
    const uint32_t CapsuleOrgan   = Site.RegisterOrgan(OrganCategory::Fruit, Bloom.ShootIndex);
    const uint32_t StaminodeOrgan = RegisterBract(Site, Profile.Staminode, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t PetalOrgan     = RegisterBract(Site, Profile.Petal, OrganCategory::Petal, Bloom.ShootIndex);
    const float    Scale          = Bloom.Scale;
    AxisPosture    Posture        {};
    Posture.Wander = 0.08f;
    const AxisTrace Axis = TraceAxis(Bloom.Basis, Profile.Length * Scale, 20u, Posture, Random);
    AppendCosta(Site, Axis, Profile.AxisRadius * Scale, 0.5f * Profile.AxisRadius * Scale, Profile.AxisPigment, Profile.AxisPigment, 8u, AxisOrgan);
    for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.FlowerCount; ++FlowerIndex)
    {
        const float     f       = (static_cast<float>(FlowerIndex) + 0.6f) / static_cast<float>(Profile.FlowerCount);
        const LeafBasis Pose    = Axis.EvaluatePose(f);
        const float     Turn    = DivergenceAngle * static_cast<float>(FlowerIndex);
        const Axis3D    Radial  = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
        const bool      Faded   = f < Profile.CapsuleShare;
        const bool      Closed  = f > 1.0f - Profile.BudShare;
        const LeafBasis Stalk   = FormulateTilted(Pose.Origin, Pose.Heading, Radial, Faded ? 0.95f : 0.62f);
        const float     Radius  = Scale * Profile.CapsuleRadius * (Faded ? Random.NextBetween(0.82f, 1.05f) : (Closed ? 0.24f : 0.36f));
        const Axis3D    Centre  = Stalk.Origin + Stalk.Heading * (0.010f * Scale + Radius);
        const std::array<TubeStation, 2u> Pedicel {{ { Stalk.Origin, 0.0016f * Scale, Profile.AxisPigment }, { Centre - Stalk.Heading * (0.7f * Radius), 0.0018f * Scale, Profile.AxisPigment } }};
        Site.ConstructTube(Pedicel, 5u, AxisOrgan);

        // ① Ovary: three-lobed ball covered with soft warts
        AppendGrain(Site, Centre, Stalk.Heading, Radius, 1.12f, Profile.CapsulePigment * 0.86f, CapsuleOrgan);
        const uint32_t WartCount = Site.ResolveSegments(Faded ? 110u : 26u, 12u);
        for (uint32_t WartIndex = 0u; WartIndex < WartCount; ++WartIndex)
        {
            const float  Height  = 1.0f - 2.0f * (static_cast<float>(WartIndex) + 0.5f) / static_cast<float>(WartCount);
            const float  Ring    = std::sqrt(std::max(0.0f, 1.0f - Height * Height));
            const float  Swing   = DivergenceAngle * static_cast<float>(WartIndex);
            const Axis3D Outward = Stalk.Heading * Height + Stalk.Facing * (Ring * std::cos(Swing)) + Stalk.Sideways * (Ring * std::sin(Swing));
            AppendGrain(Site, Centre + Outward * (0.99f * Radius), Outward, 0.085f * Radius, 2.1f, Profile.CapsulePigment * Random.NextBetween(0.95f, 1.25f), CapsuleOrgan);
        }
        LeafBasis Crown = Stalk;
        Crown.Origin = Centre + Stalk.Heading * (0.9f * Radius);
        const auto AppendRing = [&](const BractProfile& Shape, uint32_t Count, float Opening, float Offset, float Size, uint32_t OrganIndex)
        {
            for (uint32_t PartIndex = 0u; PartIndex < Count; ++PartIndex)
            {
                const float  Swing   = Offset + τ * (static_cast<float>(PartIndex) + 0.18f * Random.NextSigned()) / static_cast<float>(Count);
                const Axis3D Outward = Crown.Facing * std::cos(Swing) + Crown.Sideways * std::sin(Swing);
                AppendBract(Site, Shape, FormulateTilted(Crown.Origin, Crown.Heading, Outward, Opening * Random.NextBetween(0.75f, 1.25f)), Size, Random, OrganIndex);
            }
        };

        // ② Dry sepals crown the capsule, narrow petals enclose the bud, staminodes make the show
        if (Faded)
        {
            AppendRing(Profile.Petal, 3u, 0.35f, 0.4f, 0.42f * Scale, PetalOrgan);
            continue;
        }
        AppendRing(Profile.Petal, 3u, Closed ? 0.05f : 0.26f, 0.0f, Scale * (Closed ? 0.80f : 1.0f), PetalOrgan);
        if (Closed) continue;
        AppendRing(Profile.Staminode, 3u, 0.42f, 1.0f, Scale * Random.NextBetween(0.92f, 1.08f), StaminodeOrgan);
        AppendRing(Profile.Lip, 1u, 0.85f, 2.6f, Scale, StaminodeOrgan);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       BAT FLOWER
//------------------------------------------------------------------------------------------------------------------------

void BatFlower::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t WingOrgan   = RegisterBract(Site, Profile.Wing, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t LobeOrgan   = RegisterBract(Site, Profile.Lobe, OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t FlowerOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const LeafBasis& Pose      = Bloom.Basis;
    const float    Scale       = Bloom.Scale;

    // ① Wings stand upright side by side; the braces point forward and down
    for (const float Side : { -1.0f, 1.0f })
    {
        const Axis3D Lateral = NormalizeAxis(Pose.Sideways * Side + Pose.Facing * -0.42f, Pose.Sideways);
        LeafBasis    Wing    = FormulateTilted(Pose.Origin, Pose.Heading, Lateral, 0.62f);
        Wing.Facing   = NormalizeAxis(RejectFrom(Pose.Facing, Wing.Heading), Wing.Facing);
        Wing.Sideways = EvaluateCross(Wing.Heading, Wing.Facing);
        AppendBract(Site, Profile.Wing, Wing, Scale, Random, WingOrgan);
        LeafBasis Brace = FormulateTilted(Pose.Origin, Pose.Heading, NormalizeAxis(Pose.Facing + Pose.Sideways * (0.55f * Side), Pose.Facing), Side > 0.0f ? 1.35f : 1.85f);
        AppendBract(Site, Profile.Brace, Brace, Scale, Random, WingOrgan);
    }

    // ② Nodding flowers: a ribbed cup with six spreading lobes
    for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.FlowerCount; ++FlowerIndex)
    {
        const float  Turn    = DivergenceAngle * static_cast<float>(FlowerIndex);
        const float  Rank    = std::sqrt((static_cast<float>(FlowerIndex) + 0.5f) / static_cast<float>(Profile.FlowerCount));
        const Axis3D Outward = NormalizeAxis(Pose.Facing * (0.85f + std::cos(Turn) * Rank) + Pose.Sideways * (std::sin(Turn) * Rank), Pose.Facing);
        AxisPosture  Nod     {};
        Nod.Fall = 1.7f;
        const AxisTrace Pedicel = TraceAxis(FormulateTilted(Pose.Origin, Pose.Heading, Outward, 0.95f), Profile.PedicelLength * Scale * Random.NextBetween(0.8f, 1.25f), 8u, Nod, Random);
        AppendCosta(Site, Pedicel, 0.0011f * Scale, 0.0013f * Scale, Profile.FlowerPigment, Profile.FlowerPigment, 5u, FlowerOrgan);
        const LeafBasis End    = Pedicel.Poses[Pedicel.PoseCount - 1u];
        const float     Radius = Profile.FlowerRadius * Scale * Random.NextBetween(0.86f, 1.1f);
        std::vector<LeafBasis> Poses;
        std::vector<float>     Radii;
        std::vector<Axis3D>    Pigments;
        for (uint32_t StepIndex = 0u; StepIndex <= 7u; ++StepIndex)
        {
            const float s    = static_cast<float>(StepIndex) / 7.0f;
            LeafBasis   Ring = End;
            Ring.Origin = End.Origin + End.Heading * (1.9f * Radius * s);
            Poses.push_back(Ring);
            Radii.push_back(Radius * Blend(0.34f, 1.0f, std::sin(0.5f * π * std::min(1.0f, 1.35f * s))) * (s > 0.95f ? 0.80f : 1.0f));
            Pigments.push_back(Profile.FlowerPigment * Blend(0.7f, 1.15f, s));
        }
        StemSection Ribbed {};
        Ribbed.EdgeCount  = 6u;
        Ribbed.EdgeRelief = 0.07f;
        Site.ConstructSectionedStem(Poses, Radii, Pigments, Ribbed, Site.ResolveSegments(18u, 8u), FlowerOrgan);
        for (uint32_t LobeIndex = 0u; LobeIndex < 6u; ++LobeIndex)
        {
            const float  Swing  = τ * static_cast<float>(LobeIndex) / 6.0f;
            const Axis3D Radial = End.Facing * std::cos(Swing) + End.Sideways * std::sin(Swing);
            AppendBract(Site, Profile.Lobe, FormulateTilted(End.Origin + End.Heading * (1.75f * Radius) + Radial * (0.70f * Radius), End.Heading, Radial, 1.15f), Scale * (LobeIndex % 2u == 0u ? 1.0f : 0.86f), Random, LobeOrgan);
        }
    }

    // ③ Threads spring outward before they hang
    for (uint32_t WhiskerIndex = 0u; WhiskerIndex < Profile.WhiskerCount; ++WhiskerIndex)
    {
        const float  Turn    = DivergenceAngle * static_cast<float>(WhiskerIndex) + 0.3f * Random.NextSigned();
        const Axis3D Outward = NormalizeAxis(Pose.Facing * (0.35f + std::cos(Turn)) + Pose.Sideways * std::sin(Turn), Pose.Facing);
        AxisPosture  Hang    {};
        Hang.Fall   = Random.NextBetween(1.3f, 2.3f);
        Hang.Onset  = Random.NextBetween(1.0f, 1.7f);
        Hang.Wander = 0.35f;
        const AxisTrace Thread = TraceAxis(FormulateTilted(Pose.Origin, Pose.Heading, Outward, Random.NextBetween(0.8f, 1.5f)), Profile.WhiskerLength * Scale * Random.NextBetween(0.62f, 1.15f), Site.ResolveSegments(18u, 8u), Hang, Random);
        AppendCosta(Site, Thread, Profile.WhiskerRadius * Scale, 0.45f * Profile.WhiskerRadius * Scale, Profile.WhiskerPigment, Profile.WhiskerTip, 4u, FlowerOrgan);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       TITAN ARUM
//------------------------------------------------------------------------------------------------------------------------

void TitanGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Shoot.ShootIndex == 0u && Site.Configuration.Flowering > 0.0f) GrowInflorescence(Site, Shoot, Random);
    else                                                              GrowLeaf(Site, Shoot, Random);
}

void TitanGrowth::GrowLeaf(PlantSite& Site, const ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Leaflet == nullptr) return;

    // ① Stalk as thick as a young tree, spotted like lichen-covered bark
    const float    Stature     = Site.Configuration.Stature * Shoot.Vigour;
    const float    Height      = Random.SampleInterval(Profile.PetioleHeight) * Stature;
    const uint32_t PetioleOrgan = Site.RegisterOrgan(OrganCategory::Petiole, Shoot.ShootIndex);
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    AxisPosture    Upright     {};
    Upright.Wander = 0.05f;
    const AxisTrace Stalk = TraceAxis(FormulateTilted(Shoot.Position - SkywardAxis * 0.06f, SkywardAxis, FormulateHorizontal(Shoot.Azimuth), 0.03f), Height, 48u, Upright, Random);
    const auto AppendBranch = [&](const AxisTrace& Route, float FootRadius, float TipRadius)
    {
        std::vector<LeafBasis> Poses(Route.Poses.begin(), Route.Poses.begin() + Route.PoseCount);
        std::vector<float>     Radii;
        std::vector<Axis3D>    Pigments(Route.PoseCount, Profile.PetiolePigment);
        for (uint32_t PoseIndex = 0u; PoseIndex < Route.PoseCount; ++PoseIndex) Radii.push_back(Blend(FootRadius, TipRadius, static_cast<float>(PoseIndex) / static_cast<float>(Route.PoseCount - 1u)));
        Site.ConstructSectionedStem(Poses, Radii, Pigments, {}, Site.ResolveDivisions(τ * FootRadius, 7u, 44u, 2.6f), PetioleOrgan);
    };
    {
        // 📝 Rows of the stalk are as dense as its spots require
        AxisTrace Dense {};
        Dense.PoseCount = AxisTrace::Capacity;
        for (uint32_t PoseIndex = 0u; PoseIndex < Dense.PoseCount; ++PoseIndex) Dense.Poses[PoseIndex] = Stalk.EvaluatePose(static_cast<float>(PoseIndex) / static_cast<float>(Dense.PoseCount - 1u));
        AppendBranch(Dense, Profile.PetioleRadius * Stature, 0.52f * Profile.PetioleRadius * Stature);
    }
    MottleStem(Site, Profile.Mottle, FirstVertex, Random.NextBits());

    // ② Three main branches, forked again and again; segments grow along the outer branches
    struct BranchSite
    {
        LeafBasis Pose   {};     // [m]   - Insertion
        float     Length = 0.0f; // [m]   - Branch length
        float     Radius = 0.0f; // [m]   - Branch thickness
        uint32_t  Order  = 0u;   // [cnt] - Forks passed so far
    };
    std::vector<BranchSite> Pending;
    const LeafBasis         Top = Stalk.Poses[Stalk.PoseCount - 1u];
    for (uint32_t BranchIndex = 0u; BranchIndex < 3u; ++BranchIndex)
    {
        const Axis3D Radial = FormulateHorizontal(Shoot.Azimuth + τ * (static_cast<float>(BranchIndex) + 0.12f * Random.NextSigned()) / 3.0f);
        Pending.push_back({ FormulateTilted(Top.Origin, Top.Heading, Radial, Random.NextBetween(0.72f, 0.92f)), Profile.BranchLength * Stature * Random.NextBetween(0.88f, 1.12f), 0.40f * Profile.PetioleRadius * Stature, 0u });
    }
    while (!Pending.empty())
    {
        const BranchSite Branch = Pending.back();
        Pending.pop_back();
        AxisPosture Arching {};
        Arching.Fall   = Branch.Order == 0u ? 0.62f : 0.46f;
        Arching.Wander = 0.10f;
        const AxisTrace Route = TraceAxis(Branch.Pose, Branch.Length, 14u, Arching, Random);
        AppendBranch(Route, Branch.Radius, 0.58f * Branch.Radius);
        const uint32_t PairCount = Branch.Order == 0u ? 2u : 3u;
        for (uint32_t PairIndex = 0u; PairIndex <= PairCount; ++PairIndex)
        {
            const bool  Terminal = PairIndex == PairCount;
            const float s        = Terminal ? 1.0f : (static_cast<float>(PairIndex) + 0.8f) / (static_cast<float>(PairCount) + 0.6f);
            if (Branch.Order == 0u && s < 0.40f && !Terminal) continue;
            if (Terminal && Branch.Order + 1u < Profile.ForkCount) break;
            for (const float Side : { -1.0f, 1.0f })
            {
                if (Terminal && Side > 0.0f) continue;
                const LeafBasis Support = Route.EvaluatePose(s);
                LaminaSite      Leaf    {};
                Leaf.Basis        = Terminal ? Support : FormulateLateralPose(Support, Side, 0.92f, 0.12f, 0.0f, 0.5f * Branch.Radius);
                Leaf.Scale        = Stature * Random.NextBetween(0.82f, 1.12f) * (Terminal ? 1.15f : 1.0f);
                Leaf.ShootIndex   = Shoot.ShootIndex;
                Leaf.Age          = 0.6f;
                Leaf.Pigment      = Site.SelectLaminaPigment(0.6f, Random, Leaf.Withering);
                Leaf.Withering    = std::min(Leaf.Withering, 0.3f);
                Leaf.WitheredTint = Site.Species.Pigment.Withered;
                Profile.Leaflet->ConstructLamina(Site, Leaf, Random.Derive(Site.Organs.size()));
            }
        }
        if (Branch.Order + 1u >= Profile.ForkCount) continue;
        const LeafBasis Fork = Route.Poses[Route.PoseCount - 1u];
        for (const float Side : { -1.0f, 1.0f })
        {
            Pending.push_back({ FormulateLateralPose(Fork, Side, Random.NextBetween(0.42f, 0.62f), 0.05f, 0.0f, 0.0f), 0.62f * Branch.Length * Random.NextBetween(0.88f, 1.12f), 0.60f * Branch.Radius, Branch.Order + 1u });
        }
    }
}

void TitanGrowth::GrowInflorescence(PlantSite& Site, const ShootSite& Shoot, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const float    Stature     = Site.Configuration.Stature * Shoot.Vigour;
    const float    Peduncle    = Profile.PeduncleHeight * Stature;
    const Axis3D   Foot        = Shoot.Position;
    const uint32_t StalkOrgan  = Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex);

    // ① Mottled stalk
    const uint32_t StalkVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    std::vector<TubeStation> Stalk;
    for (uint32_t RowIndex = 0u; RowIndex <= 18u; ++RowIndex)
    {
        const float s = static_cast<float>(RowIndex) / 18.0f;
        Stalk.push_back({ Foot + SkywardAxis * (Blend(-0.05f, 1.04f, s) * Peduncle), Blend(0.062f, 0.072f, s) * Stature, Profile.PetiolePigment });
    }
    Site.ConstructTube(Stalk, Site.ResolveSegments(36u, 12u), StalkOrgan);
    MottleStem(Site, Profile.Mottle, StalkVertex, Random.NextBits());

    // ② Spadix: a hollow column with irregular folds that taper to a blunt tip
    const float            Height      = Random.SampleInterval(Profile.SpadixHeight) * Stature;
    const uint32_t         Rows        = Site.ResolveDivisions(Height, 20u, 110u, 4.0f);
    const uint32_t         Sides       = Site.ResolveDivisions(τ * Profile.SpadixRadius * Stature, 18u, 72u, 3.0f);
    const uint32_t         FoldSeed    = Random.NextBits();
    const uint32_t         SpadixOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Shoot.ShootIndex);
    const uint32_t         SpadixFirst = static_cast<uint32_t>(Site.Stems.Vertices.size());
    const uint32_t         SpadixFace  = static_cast<uint32_t>(Site.Stems.Faces.size());
    std::vector<TubeStation> Column;
    for (uint32_t RowIndex = 0u; RowIndex <= Rows; ++RowIndex)
    {
        const float s     = static_cast<float>(RowIndex) / static_cast<float>(Rows);
        const float Girth = Blend(0.52f, 1.0f, EvaluateRamp(0.02f, 0.26f, s)) * Blend(1.0f, 0.30f, EvaluateRamp(0.30f, 1.0f, s)) * std::sqrt(std::max(0.02f, 1.0f - std::pow(s, 16.0f)));
        Column.push_back({ Foot + SkywardAxis * (Peduncle + Height * s), std::max(0.004f, Profile.SpadixRadius * Stature * Girth), Profile.SpadixPigment * Blend(0.92f, 1.06f, s) });
    }
    Site.ConstructTube(Column, Sides, SpadixOrgan);
    for (std::size_t VertexIndex = SpadixFirst; VertexIndex < Site.Stems.Vertices.size(); ++VertexIndex)
    {
        SurfaceVertex& Entry  = Site.Stems.Vertices[VertexIndex];
        const Axis3D   Offset = { Entry.Position.X - Foot.X, Entry.Position.Y - Foot.Y, 0.0f };
        const float    Radius = EvaluateLength(Offset);
        if (Radius < 1.0e-4f) continue;
        const Axis3D Outward = Offset * (1.0f / Radius);
        const float  Crease  = EvaluateFractalNoise({ Outward.X * 3.1f, Outward.Y * 3.1f, Entry.Position.Z * 0.55f }, 3u, FoldSeed);
        const float  Channel = std::exp(-std::pow(Crease / 0.10f, 2.0f));
        Entry.Position = Entry.Position + Outward * (Radius * (0.22f * Crease - 0.13f * Channel));
        Entry.Albedo   = Entry.Albedo * (1.0f - 0.20f * Channel + 0.18f * Crease);
    }
    Site.Stems.EvaluateNormals(SpadixFirst, SpadixFace);

    // ③ Spathe: a pleated bell whose frilled rim folds outward; one margin overlaps the other
    const uint32_t SpatheOrgan = Site.RegisterOrgan(OrganCategory::Petal, Shoot.ShootIndex);
    Site.Organs[SpatheOrgan].Underside      = Profile.SpatheOutside;
    Site.Organs[SpatheOrgan].UndersideShare = 1.0f;
    const uint32_t BellRows    = Site.ResolveDivisions(1.25f * Profile.SpatheHeight * Stature, 18u, 96u, 4.0f);
    const uint32_t PerPleat    = Site.ResolveSegments(8u, 4u);
    const uint32_t BellColumns = Profile.PleatCount * PerPleat;
    const uint32_t FrillSeed   = Random.NextBits();
    const float    Seam        = Shoot.Azimuth + 0.6f;
    const uint32_t First       = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    for (uint32_t RowIndex = 0u; RowIndex <= BellRows; ++RowIndex)
    {
        const float s      = static_cast<float>(RowIndex) / static_cast<float>(BellRows);
        const float Throat = Blend(0.58f, 1.0f, EvaluateRamp(0.0f, 0.24f, s));
        const float Flared = EvaluateRamp(0.34f, 0.93f, s);
        const float Radius = Stature * (0.150f * Throat + (Profile.SpatheRadius - 0.150f) * std::pow(Flared, 1.55f));
        const float Climb  = Profile.SpatheHeight * Stature * (1.10f * s - 0.30f * EvaluateRamp(0.70f, 1.0f, s) * (s - 0.70f) / 0.30f);
        for (uint32_t ColumnIndex = 0u; ColumnIndex <= BellColumns; ++ColumnIndex)
        {
            const float  u      = static_cast<float>(ColumnIndex) / static_cast<float>(BellColumns);
            const float  θ      = Seam + (2.0f * u - 1.0f) * (π + 0.16f);
            const float  Pleat  = std::cos(τ * static_cast<float>(Profile.PleatCount) * u);
            const float  Frill  = EvaluateLatticeNoise({ 5.0f * std::cos(θ), 5.0f * std::sin(θ), 0.4f }, FrillSeed) * EvaluateRamp(0.72f, 1.0f, s);
            const float  Overlap = 0.035f * Stature * (2.0f * u - 1.0f) * EvaluateRamp(0.86f, 1.0f, std::abs(2.0f * u - 1.0f));
            const float  Reach  = Radius * (1.0f + 0.045f * Pleat * EvaluateRamp(0.10f, 0.45f, s) + 0.10f * Frill) + Overlap;
            const Axis3D Place  = Foot + FormulateHorizontal(θ) * Reach + SkywardAxis * (Peduncle * 0.98f + Climb + 0.10f * Stature * Frill + 0.022f * Stature * Pleat * EvaluateRamp(0.80f, 1.0f, s));
            const Axis3D Colour = Blend(Profile.SpatheThroat, Profile.SpathePigment, EvaluateRamp(0.16f, 0.50f, s)) * (1.0f + 0.22f * Pleat) * (1.0f - 0.30f * EvaluateRamp(0.965f, 1.0f, s));
            (void)Site.AppendSheetVertex(Place, Colour, { u, s }, SpatheOrgan);
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex < BellColumns && RowIndex > 0u; ++ColumnIndex)
        {
            const uint32_t Present   = First + RowIndex * (BellColumns + 1u) + ColumnIndex;
            const uint32_t Preceding = Present - (BellColumns + 1u);
            Site.Foliage.AppendQuad(Preceding + 1u, Preceding, Present, Present + 1u);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
