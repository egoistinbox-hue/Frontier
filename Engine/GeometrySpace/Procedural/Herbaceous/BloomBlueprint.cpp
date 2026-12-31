/*============================================================================================================================================
                                                             BLOOMBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Petal by petal and floret by floret construction of flowers, spikes and plumes

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BloomBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Append one folded rhombus: the smallest petal or spikelet that still catches light on both flanks.
void AppendScale(PlantSite& Site, Axis3D Foot, Axis3D Direction, Axis3D Facing, float Length, float Width, Axis3D Pigment, uint32_t OrganIndex)
{
    const Axis3D   Across = NormalizeAxis(EvaluateCross(Direction, Facing), { 1.0f, 0.0f, 0.0f });
    const Axis3D   Belly  = Foot + Direction * (0.55f * Length) + Facing * (0.22f * Width);
    const uint32_t Base   = Site.AppendSheetVertex(Foot, Pigment * 0.82f, { 0.5f, 0.0f }, OrganIndex);
    const uint32_t Right  = Site.AppendSheetVertex(Belly + Across * (0.5f * Width), Pigment, { 1.0f, 0.55f }, OrganIndex);
    const uint32_t Tip    = Site.AppendSheetVertex(Foot + Direction * Length, Pigment * 1.08f, { 0.5f, 1.0f }, OrganIndex);
    const uint32_t Left   = Site.AppendSheetVertex(Belly - Across * (0.5f * Width), Pigment, { 0.0f, 0.55f }, OrganIndex);
    Site.Foliage.AppendTriangle(Base, Right, Tip);
    Site.Foliage.AppendTriangle(Base, Tip, Left);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     WHORLED BLOOM
//------------------------------------------------------------------------------------------------------------------------

void WhorledBloom::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t  FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t  FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const LeafBasis Pose        = Bloom.Basis;
    const float     Openness    = std::clamp(Random.SampleInterval(Profile.Openness), 0.04f, 1.0f);
    const uint32_t  RowCount    = Site.ResolveSegments(7u, 3u);
    const uint32_t  PetalOrgan  = Site.RegisterOrgan(OrganCategory::Petal, Bloom.ShootIndex);

    for (std::size_t WhorlIndex = 0u; WhorlIndex < Profile.Whorls.size(); ++WhorlIndex)
    {
        const PetalWhorl& Whorl = Profile.Whorls[WhorlIndex];
        const float       Turn  = 0.5f * τ / static_cast<float>(std::max(1u, Whorl.Count)) * static_cast<float>(WhorlIndex & 1u) + 0.12f * Random.NextSigned();
        for (uint32_t PetalIndex = 0u; PetalIndex < Whorl.Count; ++PetalIndex)
        {
            const float  Azimuth  = Turn + τ * (static_cast<float>(PetalIndex) + 0.10f * Random.NextSigned()) / static_cast<float>(Whorl.Count);
            const Axis3D Radial   = Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
            const float  Opening  = std::max(3.0f, Whorl.OpeningAngle * Openness + 5.0f * Random.NextSigned()) * RadiansPerDegree;
            const float  Length   = Whorl.Length * Bloom.Scale * Random.NextBetween(0.92f, 1.07f);
            const float  Width    = Whorl.Width * Bloom.Scale * Random.NextBetween(0.92f, 1.08f);
            const float  Curl     = Whorl.CurlAngle * RadiansPerDegree * Random.NextBetween(0.8f, 1.2f) / static_cast<float>(RowCount);

            // 📝 Upper side of a petal faces the flower axis
            LeafBasis Petal {};
            Petal.Origin   = Pose.Origin + Radial * (0.72f * Profile.DiscRadius * Bloom.Scale) - Pose.Heading * (0.0015f * static_cast<float>(Profile.Whorls.size() - WhorlIndex));
            Petal.Heading  = Pose.Heading * std::cos(Opening) + Radial * std::sin(Opening);
            Petal.Facing   = Pose.Heading * std::sin(Opening) - Radial * std::cos(Opening);
            Petal.Sideways = EvaluateCross(Petal.Heading, Petal.Facing);
            std::array<uint32_t, 5u> Preceding {};
            for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
            {
                const float Fraction = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
                const float Outline  = Fraction <= Whorl.WidestPosition
                    ? Blend(0.26f, 1.0f, std::sin(0.5f * π * Fraction / Whorl.WidestPosition))
                    : std::pow(std::max(0.0f, std::cos(0.5f * π * (Fraction - Whorl.WidestPosition) / (1.0f - Whorl.WidestPosition))), Whorl.TipShape);
                const Axis3D Pigment = Blend(Whorl.FootPigment, Whorl.Pigment, EvaluateRamp(0.05f, 0.62f, Fraction));
                std::array<uint32_t, 5u> Present {};
                for (uint32_t ColumnIndex = 0u; ColumnIndex < 5u; ++ColumnIndex)
                {
                    const float Across = (static_cast<float>(ColumnIndex) - 2.0f) * 0.5f;
                    const float Hollow = Whorl.Cup * Width * (Across * Across - 0.35f) * Outline;
                    Present[ColumnIndex] = Site.AppendSheetVertex(
                        Petal.Origin + Petal.Sideways * (0.5f * Width * Outline * Across) + Petal.Facing * Hollow,
                        Pigment * (1.0f - 0.07f * static_cast<float>(ColumnIndex & 1u)), { 0.5f + 0.5f * Across, Fraction }, PetalOrgan);
                }
                for (uint32_t ColumnIndex = 0u; ColumnIndex < 4u && RowIndex > 0u; ++ColumnIndex)
                {
                    Site.Foliage.AppendQuad(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Present[ColumnIndex + 1u], Present[ColumnIndex]);
                }
                Preceding = Present;
                PitchBasis(Petal, Curl);
                Petal.Origin = Petal.Origin + Petal.Heading * (Length / static_cast<float>(RowCount));
            }
        }
    }

    const float DiscRadius = Profile.DiscRadius * Bloom.Scale;
    const float DiscHeight = Profile.DiscHeight * Bloom.Scale;
    if (DiscRadius > 0.0f)
    {
        const std::array<TubeStation, 5u> Receptacle
        {{
            { Pose.Origin - Pose.Heading * (0.25f * DiscHeight), 0.45f * Profile.DiscFoot * DiscRadius, Profile.DiscPigment * 0.75f },
            { Pose.Origin, Profile.DiscFoot * DiscRadius, Profile.DiscPigment * 0.85f },
            { Pose.Origin + Pose.Heading * (0.70f * DiscHeight), 0.94f * DiscRadius, Profile.DiscPigment },
            { Pose.Origin + Pose.Heading * (0.97f * DiscHeight), DiscRadius, Profile.DiscPigment * 1.08f },
            { Pose.Origin + Pose.Heading * DiscHeight, 0.72f * DiscRadius, Profile.DiscPigment * 0.9f },
        }};
        Site.ConstructTube(Receptacle, Site.ResolveSegments(18u, 6u), Site.RegisterOrgan(Profile.Whorls.empty() ? OrganCategory::Fruit : OrganCategory::Fertile, Bloom.ShootIndex));
    }
    if (Profile.StamenCount > 0u && Openness > 0.3f)
    {
        const uint32_t StamenOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
        const uint32_t StamenCount = Site.ResolveSegments(Profile.StamenCount, 8u);
        for (uint32_t StamenIndex = 0u; StamenIndex < StamenCount; ++StamenIndex)
        {
            const float  Rank      = std::sqrt((static_cast<float>(StamenIndex) + 0.5f) / static_cast<float>(StamenCount));
            const float  Azimuth   = DivergenceAngle * static_cast<float>(StamenIndex);
            const Axis3D Radial    = Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
            const Axis3D Direction = NormalizeAxis(Pose.Heading + Radial * (0.85f * Rank * Openness), Pose.Heading);
            const Axis3D Foot      = Pose.Origin + Pose.Heading * (0.6f * DiscHeight) + Radial * (Blend(0.55f, 1.05f, Rank) * DiscRadius);
            AppendScale(Site, Foot, Direction, Radial * -1.0f, Profile.StamenLength * Bloom.Scale * Random.NextBetween(0.75f, 1.12f), 0.0026f * Bloom.Scale / std::sqrt(Site.Resolution), Profile.StamenPigment * Random.NextBetween(0.88f, 1.10f), StamenOrgan);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      VELVET SPIKE
//------------------------------------------------------------------------------------------------------------------------

void VelvetSpike::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t  OrganIndex = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const LeafBasis Pose       = Bloom.Basis;
    const float     Length     = Profile.Length * Bloom.Scale * Random.NextBetween(0.80f, 1.18f);
    const float     Radius     = Profile.Radius * Bloom.Scale * Random.NextBetween(0.86f, 1.12f);
    const uint32_t  Rows       = Site.ResolveSegments(26u, 6u);
    const uint32_t  Seed       = Random.NextBits();

    // ① Seed cylinder with rounded shoulders
    std::vector<TubeStation> Cylinder;
    for (uint32_t RowIndex = 0u; RowIndex <= Rows; ++RowIndex)
    {
        const float Fraction = static_cast<float>(RowIndex) / static_cast<float>(Rows);
        const float Shoulder = std::sqrt(Saturate(1.0f - std::pow(std::abs(2.0f * Fraction - 1.0f), 9.0f)));
        const float Bump     = 1.0f + Profile.Fuzz * EvaluateLatticeNoise({ Fraction * 19.0f, 0.4f, 0.8f }, Seed);
        Cylinder.push_back({ Pose.Origin + Pose.Heading * (Length * Fraction), std::max(0.0022f * Bloom.Scale, Radius * Shoulder * Bump), Profile.Pigment * (0.92f + 0.22f * Bump * Random.NextBetween(0.85f, 1.0f)) });
    }
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    Site.ConstructTube(Cylinder, Site.ResolveSegments(20u, 6u), OrganIndex);
    for (std::size_t VertexIndex = FirstVertex; VertexIndex < Site.Stems.Vertices.size(); ++VertexIndex)
    {
        Site.Stems.Vertices[VertexIndex].Albedo = Site.Stems.Vertices[VertexIndex].Albedo * (1.0f + 0.16f * EvaluateLatticeNoise(Site.Stems.Vertices[VertexIndex].Position * 160.0f, Seed + 3u));
    }

    // ② Bare gap and male spike
    const Axis3D Summit = Pose.Origin + Pose.Heading * Length;
    const std::array<TubeStation, 5u> Male
    {{
        { Summit, 0.0020f * Bloom.Scale, Profile.MalePigment * 0.8f },
        { Summit + Pose.Heading * ((0.16f * Profile.MaleLength + Profile.BareGap) * Bloom.Scale), 0.0020f * Bloom.Scale, Profile.MalePigment * 0.8f },
        { Summit + Pose.Heading * ((0.24f * Profile.MaleLength + Profile.BareGap) * Bloom.Scale), Profile.MaleRadius * Bloom.Scale, Profile.MalePigment },
        { Summit + Pose.Heading * ((0.75f * Profile.MaleLength + Profile.BareGap) * Bloom.Scale), 0.8f * Profile.MaleRadius * Bloom.Scale, Profile.MalePigment * 1.1f },
        { Summit + Pose.Heading * ((Profile.MaleLength + Profile.BareGap) * Bloom.Scale), 0.25f * Profile.MaleRadius * Bloom.Scale, Profile.MalePigment },
    }};
    Site.ConstructTube(Male, Site.ResolveSegments(7u, 3u), OrganIndex);

    // ③ Ripe spikes tear open and shed tufts of down
    if (Random.NextChance(Profile.FluffShare * (0.5f + 2.0f * Site.Configuration.Senescence)))
    {
        const uint32_t SheetVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        const uint32_t SheetFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
        const float    TornAzimuth = Random.NextUnit() * τ;
        const float    TornCentre  = Random.NextBetween(0.3f, 0.8f);
        for (uint32_t TuftIndex = 0u; TuftIndex < Site.ResolveSegments(260u, 50u); ++TuftIndex)
        {
            const float  Azimuth = TornAzimuth + 1.5f * Random.NextSigned() * Random.NextUnit();
            const float  Along   = TornCentre + 0.26f * Random.NextSigned() * Random.NextUnit();
            const Axis3D Radial  = Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
            const Axis3D Foot    = Pose.Origin + Pose.Heading * (Length * Saturate(Along)) + Radial * (Radius * 0.9f);
            const Axis3D Drift   = NormalizeAxis(Radial + Pose.Heading * (0.8f * Random.NextSigned()) + Pose.Sideways * (0.7f * Random.NextSigned()), Radial);
            AppendScale(Site, Foot, Drift, Pose.Heading, Radius * Random.NextBetween(0.7f, 2.0f), 0.0024f, Profile.FluffPigment * Random.NextBetween(0.8f, 1.1f), OrganIndex);
        }
        Site.Foliage.EvaluateNormals(SheetVertex, SheetFace);
    }
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLORET SPIKE
//------------------------------------------------------------------------------------------------------------------------

void FloretSpike::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const uint32_t FloretCount = Site.ResolveSegments(Profile.FloretCount, 16u);
    const float    Thickening  = std::sqrt(static_cast<float>(Profile.FloretCount) / static_cast<float>(FloretCount));

    ArcProfile Arc {};
    Arc.Length    = Profile.Length * Bloom.Scale * Random.NextBetween(0.85f, 1.15f);
    Arc.Bend      = Random.SampleInterval(Profile.NodAngle) * RadiansPerDegree;
    Arc.Onset     = 1.8f;
    Arc.StepCount = Site.ResolveSegments(12u, 5u);
    const std::vector<LeafBasis> Poses = PlantSite::TraceArc(Bloom.Basis, Arc, Random);
    std::vector<TubeStation>     Core;
    for (std::size_t PoseIndex = 0u; PoseIndex < Poses.size(); ++PoseIndex)
    {
        Core.push_back({ Poses[PoseIndex].Origin, Profile.CoreRadius * Bloom.Scale * Blend(1.0f, 0.35f, static_cast<float>(PoseIndex) / static_cast<float>(Arc.StepCount)), Profile.CorePigment });
    }
    Site.ConstructTube(Core, Site.ResolveSegments(7u, 3u), OrganIndex);

    for (uint32_t FloretIndex = 0u; FloretIndex < FloretCount; ++FloretIndex)
    {
        const float     Fraction = (static_cast<float>(FloretIndex) + 0.5f) / static_cast<float>(FloretCount);
        const LeafBasis Pose     = Poses[std::min(static_cast<std::size_t>(Fraction * static_cast<float>(Arc.StepCount) + 0.5f), Poses.size() - 1u)];
        const Axis3D    Axis     = Pose.Origin + Pose.Heading * (Arc.Length / static_cast<float>(Arc.StepCount) * 0.5f * Random.NextSigned());
        const float     Azimuth  = DivergenceAngle * static_cast<float>(FloretIndex);
        const Axis3D    Radial   = Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
        const Axis3D    Outward  = NormalizeAxis(Radial + Pose.Heading * Blend(0.15f, 0.9f, Fraction), Radial);
        const float     Size     = Bloom.Scale * Blend(1.0f, Profile.TipTaper, EvaluateRamp(0.35f, 1.0f, Fraction)) * Random.NextBetween(0.85f, 1.12f) * Thickening;
        const float     Opened   = EvaluateRamp(1.02f, 0.72f, Fraction + 0.10f * Random.NextSigned());
        const Axis3D    Tint     = Blend(Profile.BudPigment, Profile.Pigment, Opened) * Random.NextBetween(0.88f, 1.10f);
        const Axis3D    Side     = NormalizeAxis(EvaluateCross(Pose.Heading, Outward), Pose.Sideways);
        const Axis3D    Rise     = EvaluateCross(Outward, Side);
        const Axis3D    Foot     = Axis + Radial * (0.8f * Profile.CoreRadius * Bloom.Scale);
        for (uint32_t PetalIndex = 0u; PetalIndex < Profile.PetalCount; ++PetalIndex)
        {
            const float  Turn      = τ * (static_cast<float>(PetalIndex) + 0.25f) / static_cast<float>(Profile.PetalCount);
            const Axis3D Splay     = Side * std::cos(Turn) + Rise * std::sin(Turn);
            const Axis3D Direction = NormalizeAxis(Outward + Splay * (0.95f * Opened + 0.12f), Outward);
            AppendScale(Site, Foot, Direction, NormalizeAxis(RejectFrom(Outward - Splay, Direction), Outward), Profile.FloretLength * Size, Profile.FloretWidth * Size, Tint, OrganIndex);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PANICLE
//------------------------------------------------------------------------------------------------------------------------

void PanicleBloom::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex   = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace     = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex    = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    const uint32_t BranchCount   = Site.ResolveSegments(Profile.BranchCount, 9u);
    const uint32_t SpikeletCount = Site.ResolveSegments(Profile.SpikeletCount, 4u);
    const float    Thickening    = std::sqrt(static_cast<float>(Profile.BranchCount * Profile.SpikeletCount) / static_cast<float>(BranchCount * SpikeletCount));
    const float    Lee           = Random.NextUnit() * τ;
    const Axis3D   Maturity      = Blend(Profile.Pigment, Profile.AgedPigment, Random.NextUnit());

    ArcProfile Arc {};
    Arc.Length    = Profile.Length * Bloom.Scale * Random.NextBetween(0.85f, 1.15f);
    Arc.Bend      = Random.SampleInterval(Profile.NodAngle) * RadiansPerDegree;
    Arc.Onset     = 1.6f;
    Arc.StepCount = 10u;
    const std::vector<LeafBasis> Poses = PlantSite::TraceArc(Bloom.Basis, Arc, Random);
    std::vector<TubeStation>     Axis;
    for (std::size_t PoseIndex = 0u; PoseIndex < Poses.size(); ++PoseIndex) Axis.push_back({ Poses[PoseIndex].Origin, 0.0016f * Bloom.Scale * Blend(1.0f, 0.4f, 0.1f * static_cast<float>(PoseIndex)), Maturity * 0.9f });
    Site.ConstructTube(Axis, 4u, OrganIndex);

    for (uint32_t BranchIndex = 0u; BranchIndex < BranchCount; ++BranchIndex)
    {
        const float  Fraction = (static_cast<float>(BranchIndex) + 0.5f * Random.NextUnit()) / static_cast<float>(BranchCount);
        LeafBasis    Pose     = Poses[std::min(static_cast<std::size_t>(Fraction * 10.0f + 0.5f), Poses.size() - 1u)];
        const float  Azimuth  = DivergenceAngle * static_cast<float>(BranchIndex);
        const float  Gathered = Azimuth + WrapAngle(Lee - Azimuth) * Profile.Leeward;
        const Axis3D Radial   = Pose.Facing * std::cos(Gathered) + Pose.Sideways * std::sin(Gathered);
        const float  Opening  = Profile.BranchAngle * Blend(1.1f, 0.45f, Fraction) * RadiansPerDegree;
        const float  Reach    = Profile.BranchLength * Bloom.Scale * Blend(0.72f, 1.0f, EvaluateRamp(0.0f, 0.3f, Fraction)) * Blend(1.0f, 0.34f, EvaluateRamp(0.35f, 1.0f, Fraction)) * Random.NextBetween(0.75f, 1.12f);
        Pose.Heading  = NormalizeAxis(Pose.Heading * std::cos(Opening) + Radial * std::sin(Opening), Pose.Heading);
        Pose.Facing   = NormalizeAxis(RejectFrom(Pose.Facing, Pose.Heading), SelectPerpendicular(Pose.Heading));
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);

        ArcProfile Sweep {};
        Sweep.Length    = Reach;
        Sweep.Bend      = Profile.BranchDroop * Random.NextBetween(0.6f, 1.3f) * RadiansPerDegree;
        Sweep.Onset     = 1.4f;
        Sweep.StepCount = SpikeletCount;
        const std::vector<LeafBasis> Branch = PlantSite::TraceArc(Pose, Sweep, Random);
        const std::array<TubeStation, 4u> Wire
        {{
            { Branch[0].Origin, 0.0006f * Bloom.Scale, Maturity },
            { Branch[SpikeletCount / 3u].Origin, 0.0005f * Bloom.Scale, Maturity },
            { Branch[2u * SpikeletCount / 3u].Origin, 0.0004f * Bloom.Scale, Maturity },
            { Branch[SpikeletCount].Origin, 0.0003f * Bloom.Scale, Maturity },
        }};
        if (Site.Resolution > 0.5f) Site.ConstructTube(Wire, 3u, OrganIndex);
        for (uint32_t SpikeletIndex = 1u; SpikeletIndex <= SpikeletCount; ++SpikeletIndex)
        {
            const LeafBasis& Row = Branch[SpikeletIndex];
            for (const float Side : { 1.0f, -1.0f })
            {
                const Axis3D Direction = NormalizeAxis(Row.Heading + Row.Sideways * (0.42f * Side) + Axis3D { Random.NextSigned(), Random.NextSigned(), Random.NextSigned() } * 0.28f, Row.Heading);
                AppendScale(Site, Row.Origin, Direction, Row.Facing, Profile.SpikeletLength * Bloom.Scale * Random.NextBetween(0.8f, 1.2f), Profile.SpikeletWidth * Bloom.Scale * Thickening, Maturity * Random.NextBetween(0.80f, 1.18f), OrganIndex);
            }
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
