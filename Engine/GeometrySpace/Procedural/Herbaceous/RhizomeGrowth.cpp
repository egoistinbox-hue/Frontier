/*============================================================================================================================================
                                                             RHIZOMEGROWTH.CPP
============================================================================================================================================*/
// 🧩 Construction of corms, cord roots, aerial roots and scrambling stems

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/RhizomeGrowth.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <cmath>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Loft one root whose thickness wavers. The path wanders through the soil and never climbs above CeilingZ.
void AppendCord(
    PlantSite&    Site,
    Axis3D        Origin,
    Axis3D        Heading,
    float         Length,
    float         Radius,
    float         CeilingZ,
    uint32_t      LateralCount,
    Axis3D        Pigment,
    uint32_t      OrganIndex,
    GrowthRandom& Random)
{
    const uint32_t            StepCount = Site.ResolveDivisions(Length, 6u, 26u, 7.0f);
    const uint32_t            Seed      = Random.NextBits();
    const float               Phase     = 32.0f * Random.NextUnit();
    std::vector<TubeStation>  Stations;
    std::vector<Axis3D>       Headings;
    Axis3D                    Place     = Origin;
    for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
    {
        const float s = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
        Stations.push_back({ Place, Radius * Blend(1.0f, 0.42f, s * s) * (1.0f + 0.16f * EvaluateWander(Phase + 7.0f * s, Seed + 2u)), Pigment * (Blend(1.0f, 1.35f, s) * (1.0f + 0.12f * EvaluateWander(Phase + 5.0f * s, Seed + 3u))) });
        Headings.push_back(Heading);
        const Axis3D Level = NormalizeAxis(EvaluateCross(SkywardAxis, Heading), { 1.0f, 0.0f, 0.0f });
        Heading = RotateAround(Heading, SkywardAxis, 0.42f * EvaluateWander(Phase + 4.0f * s, Seed));
        Heading = NormalizeAxis(RotateAround(Heading, Level, 0.26f * EvaluateWander(Phase + 3.0f * s, Seed + 1u) + 0.02f), Heading);
        Place   = Place + Heading * (Length / static_cast<float>(StepCount));
        if (Place.Z > CeilingZ) Place.Z = CeilingZ;
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(Radius > 0.004f ? 8u : 6u, 4u), OrganIndex);
    for (uint32_t LateralIndex = 0u; LateralIndex < LateralCount; ++LateralIndex)
    {
        const std::size_t Station = 1u + static_cast<std::size_t>(Random.NextUnit() * static_cast<float>(StepCount - 1u));
        const Axis3D      Side    = FormulateLateral(Headings[Station], SelectPerpendicular(Headings[Station]), Random.NextBetween(0.9f, 1.4f), Random.NextUnit() * τ);
        AppendCord(Site, Stations[Station].Position, Side, Length * Random.NextBetween(0.10f, 0.26f), 0.34f * Radius, CeilingZ, 0u, Pigment * 1.12f, OrganIndex, Random);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       CORD ROOTS
//------------------------------------------------------------------------------------------------------------------------

void CordRootGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float Extent = Site.Configuration.RootSystem;
    if (Extent <= 0.01f) return;

    const float    Stature = Site.Configuration.Stature * Shoot.Vigour;
    const uint32_t Organ   = Site.RegisterOrgan(OrganCategory::Root, Shoot.ShootIndex);
    const float    Ceiling = Shoot.Position.Z - 0.004f;
    const Axis3D   Middle  = Shoot.Position - SkywardAxis * (0.5f * Profile.CormDepth * Stature + Profile.CormCover);

    // ① Corm: a squat barrel ringed by the scars of its first leaves
    if (Profile.CormRadius > 0.0f)
    {
        const uint32_t           RowCount    = Site.ResolveDivisions(Profile.CormDepth * Stature, 12u, 64u, 2.2f);
        const uint32_t           FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
        const uint32_t           FirstFace   = static_cast<uint32_t>(Site.Stems.Faces.size());
        const uint32_t           Seed        = Random.NextBits();
        std::vector<TubeStation> Stations;
        for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
        {
            const float s      = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
            const float Barrel = std::sqrt(std::max(0.05f, 1.0f - std::pow(std::abs(1.7f * s - 0.92f), 2.6f)));
            const float Ring   = 1.0f + 0.035f * std::cos(τ * Profile.CormRings * s);
            Stations.push_back({ Shoot.Position - SkywardAxis * (Profile.CormDepth * Stature * (1.0f - s) + Profile.CormCover), Profile.CormRadius * Stature * Barrel * Ring, Profile.CormPigment * Blend(0.72f, 1.05f, s) * Ring });
        }
        Site.ConstructTube(Stations, Site.ResolveDivisions(τ * Profile.CormRadius * Stature, 14u, 84u, 2.4f), Organ);
        for (std::size_t VertexIndex = FirstVertex; VertexIndex < Site.Stems.Vertices.size(); ++VertexIndex)
        {
            SurfaceVertex& Entry = Site.Stems.Vertices[VertexIndex];
            const float    Lump  = EvaluateFractalNoise((Entry.Position - Middle) * (2.6f / std::max(0.02f, Profile.CormRadius * Stature)), 3u, Seed);
            Entry.Position = Entry.Position + Entry.Normal * (0.10f * Lump * Profile.CormRadius * Stature);
            Entry.Albedo   = Entry.Albedo * (1.0f + 0.45f * Lump);
        }
        Site.Stems.EvaluateNormals(FirstVertex, FirstFace);
    }

    // ② Rhizomes and stolons
    for (uint32_t RhizomeIndex = 0u; RhizomeIndex < Profile.RhizomeCount; ++RhizomeIndex)
    {
        const Axis3D             Radial    = FormulateHorizontal(Shoot.Azimuth + τ * (static_cast<float>(RhizomeIndex) + 0.4f * Random.NextSigned()) / static_cast<float>(Profile.RhizomeCount));
        const float              Length    = std::max(0.05f, Random.SampleInterval(Profile.RhizomeLength)) * Stature;
        const uint32_t           StepCount = Site.ResolveDivisions(Length, 8u, 40u, 3.0f);
        const uint32_t           Seed      = Random.NextBits();
        const float              Bend      = 0.8f * Random.NextSigned();
        std::vector<TubeStation> Stations;
        for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
        {
            const float  s     = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
            const Axis3D Side  = { -Radial.Y, Radial.X, 0.0f };
            const float  Joint = 0.86f + 0.16f * std::pow(std::abs(std::cos(π * s * Length / (3.2f * Profile.RhizomeRadius))), 6.0f);
            const float  Taper = 1.0f - 0.9f * std::pow(s, 9.0f);
            Stations.push_back({ Shoot.Position + Radial * (Length * s) + Side * (Bend * Length * 0.35f * s * s) + SkywardAxis * (-Profile.RhizomeDepth * Stature * std::sin(π * std::min(1.0f, 0.15f + 0.85f * s)) + 0.10f * Profile.RhizomeRadius),
                Profile.RhizomeRadius * Stature * Joint * Taper, Profile.CormPigment * (1.15f + 0.3f * EvaluateWander(9.0f * s, Seed)) * (0.7f + 0.35f * Joint) });
        }
        Site.ConstructTube(Stations, Site.ResolveSegments(12u, 6u), Organ);
        const uint32_t RootCount = Site.ResolveSegments(6u, 2u);
        for (uint32_t RootIndex = 0u; RootIndex < RootCount; ++RootIndex)
        {
            const Axis3D Origin = Stations[1u + static_cast<std::size_t>(Random.NextUnit() * static_cast<float>(StepCount - 1u))].Position;
            AppendCord(Site, Origin, NormalizeAxis(FormulateHorizontal(Random.NextUnit() * τ) - SkywardAxis * Random.NextBetween(0.8f, 2.4f), SkywardAxis * -1.0f), 0.30f * Profile.CordLength.Mean * Stature * Random.NextBetween(0.5f, 1.2f), 0.7f * Profile.CordRadius * Stature, Ceiling, 1u, Profile.CordPigment, Organ, Random);
        }
    }

    // ③ Cord roots
    const uint32_t CordCount = Site.ResolveSegments(static_cast<uint32_t>(static_cast<float>(Profile.CordCount) * std::sqrt(Extent) * std::sqrt(Shoot.Vigour)), 3u);
    for (uint32_t CordIndex = 0u; CordIndex < CordCount; ++CordIndex)
    {
        const float  Azimuth = DivergenceAngle * static_cast<float>(CordIndex) + 0.4f * Random.NextSigned();
        const float  Dive    = std::max(3.0f, Random.SampleInterval(Profile.CordDive)) * RadiansPerDegree;
        const Axis3D Radial  = FormulateHorizontal(Azimuth);
        const Axis3D Origin  = Shoot.Position + Radial * (0.72f * std::max(Profile.CormRadius, 0.012f) * Stature) - SkywardAxis * (std::max(0.012f, Profile.CormDepth * Stature) * Random.NextBetween(0.15f, 0.85f));
        AppendCord(Site, Origin, NormalizeAxis(Radial * std::cos(Dive) - SkywardAxis * std::sin(Dive), Radial), std::max(0.05f, Random.SampleInterval(Profile.CordLength)) * Stature * Extent, Profile.CordRadius * Stature * Random.NextBetween(0.75f, 1.25f), Ceiling, Site.ResolveSegments(Profile.LateralCount, 0u), Profile.CordPigment * Random.NextBetween(0.8f, 1.2f), Organ, Random);
    }
}

void AppendAerialRoots(
    PlantSite&               Site,
    const AerialRootProfile& Profile,
    const AxisTrace&         Stem,
    float                    StemRadius,
    float                    Scale,
    uint32_t                 ShootIndex,
    GrowthRandom&            Random)
{
    const uint32_t Count = Site.ResolveSegments(Random.SampleCount(Profile.Count), 0u);
    if (Count == 0u) return;

    const uint32_t Organ = Site.RegisterOrgan(OrganCategory::Root, ShootIndex);
    for (uint32_t RootIndex = 0u; RootIndex < Count; ++RootIndex)
    {
        const LeafBasis Pose    = Stem.EvaluatePose(Random.NextBetween(Profile.Start, Profile.Finish));
        const float     Turn    = Random.NextUnit() * τ;
        const Axis3D    Outward = NormalizeAxis(Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn) - SkywardAxis * 0.35f, Pose.Sideways);
        const Axis3D    Origin  = Pose.Origin + Outward * (0.80f * StemRadius);
        const float     Ground  = Site.EvaluateGround(Origin.X, Origin.Y);
        const bool      Prop    = Random.NextChance(Profile.PropShare);
        const float     Drop    = (Origin.Z - Ground) * (Prop ? 1.0f : Random.NextBetween(0.25f, 0.8f)) + (Prop ? 0.10f : 0.0f);
        if (Drop < 0.03f) continue;
        const Axis3D             Lateral   = NormalizeAxis({ Outward.X, Outward.Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
        const float              Swing     = Profile.Bow * Drop * Random.NextBetween(0.5f, 1.7f);
        const uint32_t           StepCount = Site.ResolveDivisions(Drop, 8u, 34u, 6.0f);
        const uint32_t           Seed      = Random.NextBits();
        const float              Radius    = Profile.Radius * Scale * Random.NextBetween(0.6f, 1.25f);
        std::vector<TubeStation> Stations;
        for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
        {
            const float  s      = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
            const Axis3D Drift  = Axis3D { EvaluateWander(3.0f * s, Seed), EvaluateWander(3.0f * s, Seed + 1u), 0.0f } * (0.07f * Drop * s);
            const Axis3D Colour = !Prop && s > 0.92f ? Profile.TipPigment : Profile.Pigment * (1.0f + 0.16f * EvaluateWander(11.0f * s, Seed + 2u));
            Stations.push_back({ Origin + Lateral * (Swing * std::sin(0.62f * π * std::sqrt(s))) - SkywardAxis * (Drop * std::pow(s, 1.35f)) + Drift, Radius * (Prop ? 1.0f : Blend(1.0f, 0.55f, std::pow(s, 6.0f))), Colour });
        }
        Site.ConstructTube(Stations, Site.ResolveSegments(9u, 5u), Organ);
    }
}

void AerialRootGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float Climb = Shoot.Position.Z - Site.EvaluateGround(Shoot.Position.X, Shoot.Position.Y);
    if (Climb < 0.05f) return;

    AxisPosture Straight {};
    const Axis3D    Foot  = Shoot.Position - SkywardAxis * Climb;
    const float     Scale = Site.Configuration.Stature * Shoot.Vigour;
    const AxisTrace Trunk = TraceAxis(FormulateTilted(Foot, SkywardAxis, { 1.0f, 0.0f, 0.0f }, 0.0f), Climb, 8u, Straight, Random);
    AppendAerialRoots(Site, Profile, Trunk, Radius * Scale, Scale, Shoot.ShootIndex, Random);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SCRAMBLING STEM
//------------------------------------------------------------------------------------------------------------------------

void ScramblerGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Lamina == nullptr) return;

    // ① Stem with a ring at every joint
    const float    Stature    = Site.Configuration.Stature * Shoot.Vigour;
    const float    Wildness   = Site.Configuration.Variation;
    const float    Length     = std::max(0.10f, Random.SampleInterval(Profile.Length)) * Stature;
    const float    Radius     = Profile.Radius * Stature;
    const uint32_t JointCount = std::clamp(static_cast<uint32_t>(Length / (Profile.JointSpacing * Stature) + 0.5f), 4u, 34u);
    const uint32_t PerJoint   = std::clamp(AxisTrace::Capacity / JointCount, 3u, 6u);
    AxisPosture    Posture    {};
    Posture.Fall   = -Profile.Rise * RadiansPerDegree;
    Posture.Onset  = 1.7f;
    Posture.Wander = 0.22f * Wildness;
    Posture.Sweep  = 0.35f * Random.NextSigned() * Wildness;
    const Axis3D Radial = FormulateHorizontal(Shoot.Azimuth);
    LeafBasis    Start  = FormulateTilted(Shoot.Position + SkywardAxis * (0.55f * Radius), SkywardAxis, Radial, Random.SampleInterval(Profile.FootOpening) * RadiansPerDegree);
    const AxisTrace Stem = TraceAxis(Start, Length, std::min(JointCount * PerJoint, AxisTrace::Capacity - 1u), Posture, Random);
    std::vector<LeafBasis> Poses;
    std::vector<float>     Radii;
    std::vector<Axis3D>    Pigments;
    for (uint32_t PoseIndex = 0u; PoseIndex < Stem.PoseCount; ++PoseIndex)
    {
        const float s     = static_cast<float>(PoseIndex) / static_cast<float>(Stem.PoseCount - 1u);
        const bool  Joint = PoseIndex % PerJoint == 0u && PoseIndex > 0u;
        Poses.push_back(Stem.Poses[PoseIndex]);
        Radii.push_back(Radius * Blend(1.0f, 0.74f, s * s) * (Joint ? 1.09f : 1.0f - 0.04f * static_cast<float>(PoseIndex % PerJoint == PerJoint / 2u)));
        Pigments.push_back(Joint ? Profile.ScarPigment : Blend(Profile.StemPigment * 0.72f, Profile.StemPigment, EvaluateRamp(0.0f, 0.5f, s)));
    }
    const uint32_t StemOrgan = Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex);
    Site.ConstructSectionedStem(Poses, Radii, Pigments, {}, Site.ResolveSegments(18u, 7u), StemOrgan);
    AppendAerialRoots(Site, Profile.Roots, Stem, Radius, Stature, Shoot.ShootIndex, Random);

    // ② Leaves on alternating flanks; the newest stands rolled at the tip
    const auto ResolveOutward = [&](const LeafBasis& Pose, float Side)
    {
        const Axis3D Across = NormalizeAxis(EvaluateCross(SkywardAxis, Pose.Heading), Pose.Sideways);
        const Axis3D Upper  = NormalizeAxis(EvaluateCross(Pose.Heading, Across), Pose.Facing);
        return NormalizeAxis(Across * (Side * Profile.Flank) + Upper * std::sqrt(std::max(0.0f, 1.0f - Profile.Flank * Profile.Flank)), Across);
    };
    const uint32_t FirstJoint = std::max(1u, static_cast<uint32_t>(Profile.LeafStart * static_cast<float>(JointCount) / std::sqrt(std::max(0.3f, Site.Configuration.LeafCount))));
    for (uint32_t JointIndex = FirstJoint; JointIndex < JointCount; JointIndex += std::max(1u, Profile.LeafStride))
    {
        GrowthRandom     Stream  = Random.Derive(64u + JointIndex);
        const float      s       = static_cast<float>(JointIndex) / static_cast<float>(JointCount);
        const float      Climb   = Saturate((s - Profile.LeafStart) / (0.985f - Profile.LeafStart));
        const float      Age     = 1.0f - Climb;
        const float      Side    = ((JointIndex / std::max(1u, Profile.LeafStride)) & 1u) != 0u ? 1.0f : -1.0f;
        const LeafBasis  Joint   = Stem.EvaluatePose(s);
        const Axis3D     Outward = ResolveOutward(Joint, Side);
        const float      Opening = std::max(3.0f, Blend(Profile.YoungOpening, Profile.OldOpening, std::pow(Age, 0.75f)) + 9.0f * Wildness * Stream.NextSigned()) * RadiansPerDegree;
        LaminaSite       Leaf    {};
        Leaf.ShootIndex   = Shoot.ShootIndex;
        Leaf.Age          = std::max(0.02f, Age);
        Leaf.Scale        = Stature * Blend(Profile.FootScale, 1.0f, std::pow(Climb, 0.8f)) * (1.0f + 0.09f * Wildness * Stream.NextSigned());
        Leaf.Pigment      = Site.SelectLaminaPigment(Age, Stream, Leaf.Withering);
        Leaf.Withering    = std::min(Leaf.Withering, 0.75f);
        Leaf.WitheredTint = Site.Species.Pigment.Withered * Stream.NextBetween(0.8f, 1.15f);

        std::vector<SheathStation> Sheath;
        for (uint32_t StepIndex = 0u; StepIndex <= 5u; ++StepIndex)
        {
            const float     w    = static_cast<float>(StepIndex) / 5.0f;
            const LeafBasis Pose = Stem.EvaluatePose(s + w * Profile.SheathLength * Stature / Length);
            const Axis3D    Away = NormalizeAxis(RejectFrom(Outward, Pose.Heading), Pose.Facing);
            SheathStation   Station {};
            Station.Radius          = Radius * Blend(1.02f, 0.80f, w);
            Station.Pose.Origin     = Pose.Origin + Away * (Radius * Blend(0.95f, 1.12f, w));
            Station.Pose.Heading    = Pose.Heading;
            Station.Pose.Facing     = Away * -1.0f;
            Station.Pose.Sideways   = EvaluateCross(Station.Pose.Heading, Station.Pose.Facing);
            Station.HalfOpening     = Blend(Profile.Stalk.SheathOpening, Profile.Stalk.MouthOpening, w) * RadiansPerDegree;
            Station.Thickness       = std::min(Profile.Stalk.SheathWall * Stature, 0.8f * Station.Radius);
            Station.MarginThickness = 0.2f * Station.Thickness;
            Station.OuterPigment    = Profile.Stalk.SheathPigment;
            Station.InnerPigment    = Profile.Stalk.SheathLining;
            Sheath.push_back(Station);
        }
        const Axis3D Bearing = NormalizeAxis(Axis3D { Outward.X, Outward.Y, 0.0f } + Axis3D { Joint.Heading.X, Joint.Heading.Y, 0.0f } * 0.45f, Radial);
        ConstructStalkedLeaf(Site, Profile.Stalk, *Profile.Lamina, std::move(Sheath), NormalizeAxis(SkywardAxis * std::cos(Opening) + Bearing * std::sin(Opening), SkywardAxis), Leaf, Stream.Derive(1u));
    }

    // ③ Inflorescences between the upper leaves
    if (Profile.Bloom == nullptr || !Random.NextChance(Profile.BloomShare * Site.Configuration.Flowering)) return;
    const uint32_t BloomCount = Random.SampleCount(Profile.BloomCount, 1u);
    for (uint32_t BloomIndex = 0u; BloomIndex < BloomCount; ++BloomIndex)
    {
        GrowthRandom    Stream  = Random.Derive(256u + BloomIndex);
        const LeafBasis Joint   = Stem.EvaluatePose(0.80f - 0.10f * static_cast<float>(BloomIndex));
        const Axis3D    Outward = ResolveOutward(Joint, (BloomIndex & 1u) != 0u ? 1.0f : -1.0f);
        ArcProfile      Arc     {};
        Arc.Length    = Profile.BloomStalk * Stature * Stream.NextBetween(0.85f, 1.2f);
        Arc.Bend      = -0.5f;
        Arc.StepCount = Site.ResolveSegments(8u, 4u);
        const std::vector<LeafBasis> Route = PlantSite::TraceArc(FormulateTilted(Joint.Origin + Outward * (0.7f * Radius), NormalizeAxis(Joint.Heading + SkywardAxis, SkywardAxis), Outward, 0.75f), Arc, Stream);
        std::vector<TubeStation>     Stations;
        for (const LeafBasis& Pose : Route) Stations.push_back({ Pose.Origin, Profile.BloomRadius * Stature, Profile.StemPigment * 1.15f });
        Site.ConstructTube(Stations, Site.ResolveSegments(12u, 6u), Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex));
        const IBloomBlueprint& Head = Profile.Fruit != nullptr && (BloomIndex & 1u) != 0u ? *Profile.Fruit : *Profile.Bloom;
        Head.ConstructBloom(Site, { Route.back(), Stature, Shoot.ShootIndex }, Stream.Derive(1u));
    }
}

} // namespace Frontier::GeometrySpace::Herbaceous
