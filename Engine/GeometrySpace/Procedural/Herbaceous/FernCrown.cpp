/*============================================================================================================================================
                                                               FERNCROWN.CPP
============================================================================================================================================*/
// 🧩 Construction of fern caudices with their cladding and insertion of frond cohorts in phyllotactic order

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FernCrown.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/FernBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                  CAUDEX CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct ScarSample
{
    float Disc = 0.0f; // [0-1] - Inside a scar
    float Rim  = 0.0f; // [0-1] - On the raised edge of a scar
    float Dot  = 0.0f; // [0-1] - On one of the severed vascular strands
};

class CaudexConstruction
{
public:
    CaudexConstruction(
        PlantSite&           GrowingSite,
        const CaudexProfile& Settings,
        const ShootSite&     Bearer,
        float                Stature,
        GrowthRandom         Random)
        : Site(GrowingSite)
        , Profile(Settings)
        , Foot(Bearer.Position)
        , Height(Settings.Height.Mean <= 0.0f ? 0.0f : std::max(0.012f, Random.SampleInterval(Settings.Height)) * Stature + 0.6f * std::max(0.0f, GrowingSite.WaterElevation - Bearer.Position.Z))
        , Radius(Settings.Radius * std::sqrt(Stature))
        , Lean(FormulateHorizontal(Random.NextUnit() * τ) * std::tan(Settings.Lean * RadiansPerDegree * Random.NextUnit()))
        , Bow(FormulateHorizontal(Random.NextUnit() * τ) * (0.05f * Random.NextSigned()))
        , ReliefSeed(Random.NextBits())
        , ShootIndex(Bearer.ShootIndex)
    {
    }

    // Pose on the stem axis; Facing is the radial direction at azimuth 0.
    [[nodiscard]] LeafBasis EvaluateAxis(float Share) const noexcept
    {
        LeafBasis Pose {};
        Pose.Origin   = Foot + SkywardAxis * (Height * Share) + Lean * (Height * Share) + Bow * (Height * std::sin(π * Share));
        Pose.Heading  = NormalizeAxis(SkywardAxis + Lean + Bow * (π * std::cos(π * Share)), SkywardAxis);
        Pose.Facing   = SelectPerpendicular(Pose.Heading);
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        return Pose;
    }

    [[nodiscard]] float EvaluateRadius(float Share) const noexcept
    {
        const float Dome = Share > 0.90f ? std::sqrt(std::max(0.05f, 1.0f - std::pow((Share - 0.90f) / 0.10f, 2.0f))) : 1.0f;
        return Radius * Blend(Profile.FootRatio, 1.0f, EvaluateRamp(0.0f, 0.42f, Share)) * Dome;
    }

    [[nodiscard]] Axis3D EvaluateRadial(const LeafBasis& Pose, float Azimuth) const noexcept
    {
        return Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
    }

    [[nodiscard]] float QueryHeight() const noexcept { return Height; }
    [[nodiscard]] float QueryRadius() const noexcept { return Radius; }

    void ConstructSurface();
    void AppendStubs(GrowthRandom Random);
    void AppendMantle(GrowthRandom Random);
    void AppendChaffTuft(GrowthRandom Random);
    void AppendRoots(GrowthRandom Random);

private:
    [[nodiscard]] ScarSample EvaluateScar(float Share, float Azimuth) const noexcept;

    PlantSite&           Site;
    const CaudexProfile& Profile;
    Axis3D               Foot       {};     // [m]   - Soil contact
    float                Height     = 0.0f; // [m]   - Stem above the soil
    float                Radius     = 0.0f; // [m]   - Stem without cladding
    Axis3D               Lean       {};     // [-]   - Horizontal drift per metre
    Axis3D               Bow        {};     // [-]   - Gentle curve
    uint32_t             ReliefSeed = 0u;   // [-]   - Surface noise
    uint32_t             ShootIndex = 0u;   // [idx] - Bearing shoot
};

ScarSample CaudexConstruction::EvaluateScar(float Share, float Azimuth) const noexcept
{
    // 📝 Scars repeat the golden spiral of the fronds that once stood there
    ScarSample    Sample   {};
    const float   Climb    = Share * Height;
    const int32_t Reach    = static_cast<int32_t>(0.62f * Profile.ScarHeight / Profile.ScarPitch) + 1;
    const int32_t Centre   = static_cast<int32_t>(Climb / Profile.ScarPitch);
    float         Smallest = 4.0f;
    Axis3D        Local    {};
    for (int32_t ScarIndex = Centre - Reach; ScarIndex <= Centre + Reach; ++ScarIndex)
    {
        const float Turn   = WrapAngle(Azimuth - DivergenceAngle * static_cast<float>(ScarIndex)) * Radius / (0.5f * Profile.ScarWidth);
        const float Rise   = (Climb - (static_cast<float>(ScarIndex) + 0.5f) * Profile.ScarPitch) / (0.5f * Profile.ScarHeight);
        const float Remote = Turn * Turn + Rise * Rise;
        if (Remote < Smallest)
        {
            Smallest = Remote;
            Local    = { Turn, Rise, 0.0f };
        }
    }
    const float Distance = std::sqrt(Smallest);
    const float Presence = EvaluateRamp(Profile.ScarStart, Profile.ScarStart + 0.12f, Share) * EvaluateRamp(0.985f, 0.93f, Share);
    Sample.Disc = Presence * EvaluateRamp(1.02f, 0.84f, Distance);
    Sample.Rim  = Presence * std::exp(-std::pow((Distance - 0.93f) / 0.12f, 2.0f));
    constexpr std::array<std::array<float, 2u>, 9u> Bundles {{ {{ 0.0f, 0.52f }}, {{ 0.34f, 0.40f }}, {{ -0.34f, 0.40f }}, {{ 0.54f, 0.02f }}, {{ -0.54f, 0.02f }}, {{ 0.34f, -0.36f }}, {{ -0.34f, -0.36f }}, {{ 0.13f, -0.06f }}, {{ -0.13f, -0.06f }} }};
    for (const std::array<float, 2u>& Bundle : Bundles)
    {
        const float OffsetX = Local.X - Bundle[0];
        const float OffsetY = Local.Y - Bundle[1];
        Sample.Dot = std::max(Sample.Dot, Presence * std::exp(-(OffsetX * OffsetX + OffsetY * OffsetY) / 0.014f));
    }
    return Sample;
}

void CaudexConstruction::ConstructSurface()
{
    const float    Cell        = Site.EdgeTarget * (Profile.ScarPitch > 0.0f ? 2.0f : 3.0f);
    const uint32_t RowCount    = std::clamp(static_cast<uint32_t>(Height / Cell), 10u, 720u);
    const uint32_t SideCount   = std::clamp(static_cast<uint32_t>(τ * Radius / Cell), 12u, 200u);
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Stems.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Stool, ShootIndex);
    const auto     Append      = [&](Axis3D Position, Axis3D Pigment, float Turn, float Climb)
    {
        SurfaceVertex Entry {};
        Entry.Position  = Position;
        Entry.Albedo    = Pigment;
        Entry.Parameter = { Turn, Climb };
        Entry.LimbIndex = OrganIndex;
        return Site.Stems.AppendVertex(Entry);
    };

    const uint32_t Lowest = Append(Foot - SkywardAxis * 0.07f, Profile.Pigment * 0.5f, 0.5f, 0.0f);
    uint32_t       Ring   = 0u;
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount + 1u; ++RowIndex)
    {
        // 📝 Row 0 lies below the soil, so uneven ground never opens the stem
        const float     Share   = RowIndex == 0u ? 0.0f : static_cast<float>(RowIndex - 1u) / static_cast<float>(RowCount);
        const LeafBasis Pose    = EvaluateAxis(Share);
        const float     Girth   = EvaluateRadius(Share);
        const uint32_t  Present = static_cast<uint32_t>(Site.Stems.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float  Turn    = static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            const float  Azimuth = τ * Turn;
            const Axis3D Radial  = EvaluateRadial(Pose, Azimuth);
            const Axis3D Point   { std::cos(Azimuth) * Girth, std::sin(Azimuth) * Girth, Share * Height };
            const float  Strand  = EvaluateLatticeNoise({ Point.X * 85.0f, Point.Y * 85.0f, Point.Z * 9.0f }, ReliefSeed);
            const float  Lump    = EvaluateLatticeNoise(Point * 11.0f, ReliefSeed + 1u);
            float        Relief  = Radius * Profile.Roughness * (0.55f * Strand + 1.5f * Lump);
            Axis3D       Pigment = Profile.Pigment * (1.0f + 0.42f * Strand + 0.25f * Lump);
            if (Profile.ScarPitch > 0.0f)
            {
                const ScarSample Scar = EvaluateScar(Share, Azimuth);
                Relief  = Relief * (1.0f - 0.8f * Scar.Disc) + Radius * (0.055f * Scar.Disc + 0.075f * Scar.Rim - 0.030f * Scar.Dot);
                Pigment = Blend(Blend(Pigment, Profile.ScarPigment * (0.92f + 0.35f * Lump), Scar.Disc), Profile.Pigment * 0.55f, 0.8f * Scar.Dot);
            }
            const Axis3D Sunken = SkywardAxis * (RowIndex == 0u ? -0.06f : 0.0f);
            (void)Append(Pose.Origin + Radial * (Girth + Relief) + Sunken, Pigment * Blend(0.62f, 1.0f, EvaluateRamp(0.0f, 0.10f, Share * Height)), Turn, Share * Height);
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            if (RowIndex == 0u) Site.Stems.AppendTriangle(Lowest, Present + Successor, Present + SideIndex);
            else                Site.Stems.AppendQuad(Ring + SideIndex, Ring + Successor, Present + Successor, Present + SideIndex);
        }
        Ring = Present;
    }
    const uint32_t Highest = Append(EvaluateAxis(1.0f).Origin + SkywardAxis * (0.06f * Radius), Profile.ChaffPigment * 0.8f, 0.5f, Height);
    for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex) Site.Stems.AppendTriangle(Ring + SideIndex, Ring + (SideIndex + 1u) % SideCount, Highest);
    Site.Stems.EvaluateNormals(FirstVertex, FirstFace);
}

void CaudexConstruction::AppendStubs(GrowthRandom Random)
{
    const uint32_t OrganIndex = Site.RegisterOrgan(OrganCategory::Stool, ShootIndex);
    const uint32_t Count      = Site.ResolveSegments(Profile.StubCount, 8u);
    const float    Shrink     = std::sqrt(Radius / std::max(1.0e-4f, Profile.Radius));
    for (uint32_t StubIndex = 0u; StubIndex < Count && Profile.StubCount > 0u; ++StubIndex)
    {
        const float     Rank    = (static_cast<float>(StubIndex) + 0.5f) / static_cast<float>(Count);
        const float     Share   = Blend(Profile.StubStart, 0.985f, Rank);
        const LeafBasis Axis    = EvaluateAxis(Share);
        const float     Azimuth = DivergenceAngle * static_cast<float>(StubIndex) + 0.16f * Random.NextSigned();
        const Axis3D    Radial  = EvaluateRadial(Axis, Azimuth);
        const float     Length  = Profile.StubLength * Shrink * Random.NextBetween(0.55f, 1.30f) * Blend(0.75f, 1.1f, Rank);
        const float     Breadth = Profile.StubRadius * Shrink * Random.NextBetween(0.80f, 1.18f);
        const Axis3D    Tint    = Profile.StubPigment * Random.NextBetween(0.62f, 1.34f);

        LeafBasis Start {};
        Start.Origin   = Axis.Origin + Radial * (0.72f * EvaluateRadius(Share));
        Start.Heading  = NormalizeAxis(Radial + Axis.Heading * (Profile.StubRise * Random.NextBetween(0.75f, 1.25f)), Radial);
        Start.Facing   = NormalizeAxis(RejectFrom(Axis.Heading, Start.Heading), SkywardAxis);
        Start.Sideways = EvaluateCross(Start.Heading, Start.Facing);
        AxisPosture Posture {};
        Posture.Rise   = 0.45f;
        Posture.Wander = 0.35f;
        const AxisTrace Trace = TraceAxis(Start, Length + 0.28f * Radius, 5u, Posture, Random);
        std::array<float, 6u>  Radii    {};
        std::array<Axis3D, 6u> Pigments {};
        for (uint32_t PoseIndex = 0u; PoseIndex < 6u; ++PoseIndex)
        {
            // 📝 Broad where it clasps the stem, waisted, then splintered and pale where it broke
            const float s = static_cast<float>(PoseIndex) / 5.0f;
            Radii[PoseIndex]    = Breadth * Blend(1.35f, 0.72f, std::pow(s, 0.7f)) * (PoseIndex == 5u ? 0.62f : 1.0f);
            Pigments[PoseIndex] = PoseIndex == 5u ? Blend(Tint, { 0.25f, 0.17f, 0.10f }, 0.55f) : Tint * Blend(0.70f, 1.12f, s);
        }
        Site.ConstructSectionedStem({ Trace.Poses.data(), 6u }, Radii, Pigments, { .GrooveDepth = 0.22f, .GrooveWidth = 0.8f, .Flatness = Profile.StubFlatness }, Site.ResolveSegments(7u, 4u), OrganIndex);
    }
}

void CaudexConstruction::AppendMantle(GrowthRandom Random)
{
    const uint32_t OrganIndex = Site.RegisterOrgan(OrganCategory::Stool, ShootIndex);
    const uint32_t Count      = Site.ResolveSegments(Profile.StrandCount, 0u);
    for (uint32_t StrandIndex = 0u; StrandIndex < Count; ++StrandIndex)
    {
        const float    Upper    = Profile.StrandTop * std::sqrt(Random.NextUnit());
        const float    Lower    = std::max(-0.02f, Upper - Profile.StrandLength * Random.NextBetween(0.4f, 1.6f) / std::max(0.05f, Height));
        const uint32_t StepCount = Site.ResolveDivisions((Upper - Lower) * Height, 3u, 14u, 9.0f);
        const uint32_t Seed     = Random.NextBits();
        const float    Heading  = τ * Random.NextUnit();
        const float    Drift    = 0.55f * Random.NextSigned();
        const float    Standoff = Radius * Random.NextBetween(0.96f, 1.16f);
        const float    Breadth  = Profile.StrandRadius * Random.NextBetween(0.6f, 1.5f) / std::sqrt(Site.Resolution);
        const Axis3D   Tint     = Profile.StrandPigment * Random.NextBetween(0.55f, 1.55f);
        uint32_t       Preceding = 0u;
        for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
        {
            const float     Fraction = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
            const float     Share    = Blend(Upper, Lower, Fraction);
            const LeafBasis Axis     = EvaluateAxis(std::max(0.0f, Share));
            const float     Azimuth  = Heading + Drift * Fraction + 0.40f * EvaluateWander(4.0f * Fraction, Seed);
            const Axis3D    Radial   = EvaluateRadial(Axis, Azimuth);
            const Axis3D    Tangent  = EvaluateCross(Axis.Heading, Radial);
            const float     Girth    = EvaluateRadius(std::clamp(Share, 0.0f, 0.88f)) * Standoff / Radius + 0.018f * Radius * EvaluateWander(5.0f * Fraction + 9.0f, Seed);
            const Axis3D    Centre   = Axis.Origin + Radial * Girth - SkywardAxis * (Share < 0.0f ? 0.02f : 0.0f);
            const float     Slim     = Breadth * Blend(1.0f, 0.45f, Fraction);
            const uint32_t  Present  = Site.AppendSheetVertex(Centre + Tangent * Slim, Tint * 0.8f, { 0.0f, Fraction }, OrganIndex);
            (void)Site.AppendSheetVertex(Centre + Radial * (1.1f * Slim), Tint * 1.15f, { 0.5f, Fraction }, OrganIndex);
            (void)Site.AppendSheetVertex(Centre - Tangent * Slim, Tint * 0.8f, { 1.0f, Fraction }, OrganIndex);
            if (StepIndex > 0u)
            {
                Site.Foliage.AppendQuad(Preceding, Preceding + 1u, Present + 1u, Present);
                Site.Foliage.AppendQuad(Preceding + 1u, Preceding + 2u, Present + 2u, Present + 1u);
            }
            Preceding = Present;
        }
    }
}

void CaudexConstruction::AppendChaffTuft(GrowthRandom Random)
{
    const uint32_t OrganIndex = Site.RegisterOrgan(OrganCategory::Stool, ShootIndex);
    const uint32_t Count      = Site.ResolveSegments(Profile.ChaffCount, 0u);
    for (uint32_t HairIndex = 0u; HairIndex < Count; ++HairIndex)
    {
        const float     Share  = 1.0f - std::min(0.6f, 1.6f * Radius / std::max(0.02f, Height)) * std::pow(Random.NextUnit(), 1.5f);
        const LeafBasis Axis   = EvaluateAxis(Share);
        const Axis3D    Radial = EvaluateRadial(Axis, τ * Random.NextUnit());
        const Axis3D    Lying  = NormalizeAxis(Radial * Random.NextBetween(0.4f, 1.2f) + Axis.Heading * Random.NextBetween(0.1f, 1.5f), Radial);
        AppendChaff(Site, Axis.Origin + Radial * (0.95f * EvaluateRadius(Share)), Lying, Radial, Profile.ChaffLength * Random.NextBetween(0.4f, 1.3f), Profile.ChaffWidth * Random.NextBetween(0.6f, 1.3f), Random.NextSigned(), Profile.ChaffPigment * Random.NextBetween(0.6f, 1.5f), OrganIndex);
    }
}

void CaudexConstruction::AppendRoots(GrowthRandom Random)
{
    const uint32_t OrganIndex = Site.RegisterOrgan(OrganCategory::Stool, ShootIndex);
    const uint32_t Count      = Site.ResolveSegments(Profile.RootCount, 0u);
    for (uint32_t RootIndex = 0u; RootIndex < Count; ++RootIndex)
    {
        const Axis3D Radial = FormulateHorizontal(DivergenceAngle * static_cast<float>(RootIndex) + 0.5f * Random.NextSigned());
        const Axis3D Across = EvaluateCross(SkywardAxis, Radial);
        const float  Reach  = Profile.RootReach * Random.NextBetween(0.4f, 1.3f);
        const float  Leave  = std::min(0.5f * Height, 0.05f) * Random.NextUnit();
        const float  Swerve = 0.35f * Reach * Random.NextSigned();
        std::array<TubeStation, 5u> Stations {};
        for (uint32_t StationIndex = 0u; StationIndex < 5u; ++StationIndex)
        {
            const float s = static_cast<float>(StationIndex) / 4.0f;
            const float Run = 0.80f * Radius * Profile.FootRatio + Reach * s;
            Axis3D Position = Foot + Radial * Run + Across * (Swerve * s * s);
            Position.Z = Blend(Foot.Z + Leave, Site.EvaluateGround(Position.X, Position.Y) - 0.022f, std::pow(s, 0.55f)) + 0.006f * std::sin(π * s);
            Stations[StationIndex] = { Position, Blend(0.0019f, 0.0007f, s) * Random.NextBetween(0.8f, 1.2f), Profile.StrandPigment * Blend(0.8f, 0.5f, s) };
        }
        Site.ConstructTube(Stations, Site.ResolveSegments(5u, 3u), OrganIndex);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       FERN CROWN
//------------------------------------------------------------------------------------------------------------------------

void FernCrownGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float        Stature     = Site.Configuration.Stature * Shoot.Vigour;
    const uint32_t     FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t     FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    CaudexConstruction Caudex(Site, Profile.Caudex, Shoot, Stature, Random.Derive(1u));

    // ① Stem and cladding. Species that rise singly from a buried rhizome have no visible stem
    const bool Stemmed = Caudex.QueryHeight() > 0.012f;
    if (Stemmed)
    {
        Caudex.ConstructSurface();
        Caudex.AppendStubs(Random.Derive(2u));
        Caudex.AppendMantle(Random.Derive(3u));
        Caudex.AppendChaffTuft(Random.Derive(4u));
        Caudex.AppendRoots(Random.Derive(5u));
        Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    }

    // ② Fronds continue one golden spiral across all cohorts
    GrowthRandom Light   = Random.Derive(6u);
    const Axis3D Bright  = FormulateHorizontal(τ * Light.NextUnit());
    const float  Bias    = Profile.LightBias * Site.Configuration.Variation;
    uint32_t     Ordinal = 0u;
    for (std::size_t CohortIndex = 0u; CohortIndex < Profile.Cohorts.size(); ++CohortIndex)
    {
        const FrondCohort& Cohort = Profile.Cohorts[CohortIndex];
        GrowthRandom       Choice = Random.Derive(16u + CohortIndex);
        if (Cohort.Lamina == nullptr || !Choice.NextChance(Cohort.Share)) continue;

        // 📝 Croziers take the first turns of the spiral, so every opened frond stands outside them
        const uint32_t Croziers = Cohort.Croziers.Mean > 0.0f ? Choice.SampleCount(Cohort.Croziers) : 0u;
        const uint32_t Opened   = Cohort.Count.Mean > 0.0f ? std::max(1u, static_cast<uint32_t>(static_cast<float>(Choice.SampleCount(Cohort.Count, 1u)) * Site.Configuration.LeafCount + 0.5f)) : 0u;
        for (uint32_t FrondIndex = 0u; FrondIndex < Croziers + Opened; ++FrondIndex, ++Ordinal)
        {
            GrowthRandom    Stream   = Choice.Derive(FrondIndex);
            const bool      Coiled   = FrondIndex < Croziers;
            const float     Share    = Coiled ? 0.0f : (static_cast<float>(FrondIndex - Croziers) + 0.5f) / static_cast<float>(Opened);
            const float     Age      = Coiled ? UnrollingAge * (static_cast<float>(FrondIndex) + 0.5f) / static_cast<float>(Croziers) : Blend(UnrollingAge, 1.0f, Share);
            const float     Rank     = Coiled ? Cohort.InnerRank * 0.8f * Stream.NextUnit() : Blend(Cohort.InnerRank, Cohort.OuterRank, Share);
            const float     Azimuth  = Shoot.Azimuth + DivergenceAngle * static_cast<float>(Ordinal) + 0.26f * Stream.NextSigned() * Site.Configuration.Variation;
            const float     Drop     = Stemmed ? std::min(0.75f, Caudex.QueryRadius() * (0.10f + 0.95f * Rank * Rank) / Caudex.QueryHeight()) : 0.0f;
            const LeafBasis Axis     = Caudex.EvaluateAxis(1.0f - Drop);
            const Axis3D    Radial   = Caudex.EvaluateRadial(Axis, Azimuth);
            const float     Facing   = EvaluateDot(Radial, Bright) * Bias;
            const float     Tilt     = Coiled ? 0.55f * Cohort.YoungOpening * Stream.NextUnit() : Blend(Cohort.YoungOpening, Cohort.OldOpening, std::pow(Share, Cohort.OpeningShape));
            const float     Opening  = std::max(0.5f, Tilt + 5.5f * Stream.NextSigned() * Site.Configuration.Variation + 46.0f * Facing) * RadiansPerDegree;
            LaminaSite      Leaf     {};
            Leaf.ShootIndex = Shoot.ShootIndex;
            Leaf.Age        = Age;
            Leaf.Submersion = Stemmed ? 0.0f : std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
            Leaf.Scale      = Stature * std::max(0.30f, Cohort.Scale.Mean + Cohort.Scale.Deviation * Site.Configuration.Variation * Stream.NextSigned()) * (1.0f + 0.7f * Facing) * Blend(0.80f, 1.0f, EvaluateRamp(0.0f, 0.22f, Share));
            Leaf.Pigment    = Site.SelectLaminaPigment(Cohort.DeadEnabled ? 1.0f : Age, Stream, Leaf.Withering);
            if (Cohort.Pigment.has_value()) Leaf.Pigment = *Cohort.Pigment * Stream.NextBetween(0.86f, 1.14f);
            Leaf.WitheredTint = Site.Species.Pigment.Withered * Stream.NextBetween(0.72f, 1.22f);
            if (Cohort.DeadEnabled) Leaf.Withering = 1.4f;

            const float Standing = Stemmed ? Caudex.EvaluateRadius(1.0f - Drop) * Blend(0.16f, 0.88f, std::sqrt(Rank)) : 0.006f * std::sqrt(Rank);
            Leaf.Basis.Origin   = Axis.Origin + Radial * Standing - Axis.Heading * (Stemmed ? 0.05f * Caudex.QueryRadius() : 0.02f);
            Leaf.Basis.Heading  = NormalizeAxis(Axis.Heading * std::cos(Opening) + Radial * std::sin(Opening), Axis.Heading);
            Leaf.Basis.Facing   = NormalizeAxis(Axis.Heading * std::sin(Opening) - Radial * std::cos(Opening), Radial * -1.0f);
            Leaf.Basis.Sideways = EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
            Cohort.Lamina->ConstructLamina(Site, Leaf, Stream.Derive(1u));
        }
    }
}

} // namespace Frontier::GeometrySpace::Herbaceous
