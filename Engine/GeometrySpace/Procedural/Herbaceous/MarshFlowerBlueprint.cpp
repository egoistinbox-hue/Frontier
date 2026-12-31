/*============================================================================================================================================
                                                          MARSHFLOWERBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of spadices, two-lipped racemes and pitcher leaves

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/MarshFlowerBlueprint.h"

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
//                                                      SPADIX BLOOM
//------------------------------------------------------------------------------------------------------------------------

void SpadixBloom::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t  FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t  FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t  SpadixOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Bloom.ShootIndex);
    LeafBasis       Pose        = Bloom.Basis;
    PitchBasis(Pose, -Profile.SpadixTilt * RadiansPerDegree);
    const float     Length      = Profile.SpadixLength * Bloom.Scale * Random.NextBetween(0.85f, 1.15f);
    const float     Radius      = Profile.SpadixRadius * Bloom.Scale;
    const float     Collar      = Profile.CollarLength * Bloom.Scale * Random.NextBetween(0.8f, 1.2f);

    // ① Fleshy axis. The flowers cover it completely, so it only shows between them
    std::vector<TubeStation> Stations;
    if (Collar > 0.0f)
    {
        Stations.push_back({ Pose.Origin - Pose.Heading * 0.004f, 0.9f * Profile.CollarRadius * Bloom.Scale, Profile.CollarPigment * 0.8f });
        Stations.push_back({ Pose.Origin + Pose.Heading * (0.25f * Collar), Profile.CollarRadius * Bloom.Scale, Profile.CollarPigment });
        Stations.push_back({ Pose.Origin + Pose.Heading * (0.96f * Collar), 1.02f * Profile.CollarRadius * Bloom.Scale, Profile.CollarPigment });
    }
    const auto EvaluateGirth = [&](float Extent, float s)
    {
        // 📝 The sterile zone is the waist of the spadix; the spathe is constricted at the same height
        const float Waist = Profile.SterileShare > 0.0f ? 0.30f * std::exp(-std::pow((s - Profile.FemaleShare - 0.5f * Profile.SterileShare) / (0.55f * Profile.SterileShare), 2.0f)) : 0.0f;
        return Extent * std::sqrt(std::max(0.02f, 1.0f - std::pow(s, 6.0f))) * Blend(1.0f, Profile.Taper, s) * (1.0f - Waist);
    };
    const uint32_t RowCount = Site.ResolveSegments(Profile.Spathe != nullptr ? 30u : 14u, 6u);
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float s      = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const bool  Smooth = Profile.AppendixShare > 0.0f && s > 1.0f - Profile.AppendixShare;
        Stations.push_back({ Pose.Origin + Pose.Heading * (Collar + Length * s), std::max(0.0006f, EvaluateGirth((Smooth ? 1.0f : 0.90f) * Radius, s)), Smooth ? Profile.AppendixPigment : Profile.SpadixPigment * 0.72f });
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(14u, 6u), SpadixOrgan);
    const uint32_t FloretCount = Site.ResolveSegments(Profile.FloretCount, 40u);
    const float    Floret      = 0.62f * std::sqrt(τ * Radius * Length / static_cast<float>(FloretCount));
    for (uint32_t FloretIndex = 0u; FloretIndex < FloretCount; ++FloretIndex)
    {
        const float  s      = (static_cast<float>(FloretIndex) + 0.5f) / static_cast<float>(FloretCount);
        const float  Turn   = DivergenceAngle * static_cast<float>(FloretIndex);
        const Axis3D Radial = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
        const float  Girth  = EvaluateGirth(Radius, s);
        if (Profile.AppendixShare > 0.0f && s > 1.0f - Profile.AppendixShare) break;
        const Axis3D Colour = s < Profile.FemaleShare ? Profile.FemalePigment : Profile.SpadixPigment;
        AppendGrain(Site, Pose.Origin + Pose.Heading * (Collar + Length * s) + Radial * (0.88f * Girth), Radial, Floret, Profile.FloretRelief, Colour * Random.NextBetween(0.84f, 1.16f), SpadixOrgan);
    }

    // ② Rolled spathe of the tropical arums. Its inner side faces the spadix
    if (Profile.Spathe != nullptr)
    {
        LeafBasis Foot = Bloom.Basis;
        PitchBasis(Foot, Profile.SpatheTilt * RadiansPerDegree);
        Foot.Origin = Foot.Origin - Foot.Facing * (Profile.SpatheTilt < 45.0f ? 1.15f * Profile.SpadixRadius * Bloom.Scale : 0.0f) - Bloom.Basis.Heading * (0.006f * Bloom.Scale);
        AppendBract(Site, *Profile.Spathe, Foot, Bloom.Scale, Random, RegisterBract(Site, *Profile.Spathe, OrganCategory::Petal, Bloom.ShootIndex));
    }

    // ③ Hood: a boat that clasps the stalk at its foot and opens toward the front
    if (Profile.SpatheLength > 0.0f && Profile.Spathe == nullptr)
    {
        const uint32_t SpatheOrgan = Site.RegisterOrgan(OrganCategory::Petal, Bloom.ShootIndex);
        const float    Hood        = Profile.SpatheLength * Bloom.Scale * Random.NextBetween(0.90f, 1.10f);
        const uint32_t Rows        = Site.ResolveDivisions(Hood, 8u, 40u, 2.4f);
        const uint32_t Columns     = Site.ResolveDivisions(Profile.SpatheWidth * Bloom.Scale, 6u, 24u, 2.4f);
        const float    Recline     = Profile.SpatheRecline * RadiansPerDegree * Random.NextBetween(0.6f, 1.4f);
        uint32_t       Preceding   = 0u;
        for (uint32_t RowIndex = 0u; RowIndex <= Rows; ++RowIndex)
        {
            const float    s       = static_cast<float>(RowIndex) / static_cast<float>(Rows);
            const float    Outline = 0.5f * Profile.SpatheWidth * Bloom.Scale * EvaluateReach(s, 0.30f, 0.52f, 0.85f, 1.8f, 0.82f);
            const float    Wrap    = Blend(2.75f, 0.85f, EvaluateRamp(0.0f, 0.62f, s));
            const float    Bend    = Outline / std::max(0.35f, std::sin(std::min(1.45f, 0.5f * Wrap)));
            const float    Lean    = Recline * s * s;
            const uint32_t Present = static_cast<uint32_t>(Site.Foliage.Vertices.size());
            for (uint32_t ColumnIndex = 0u; ColumnIndex <= Columns; ++ColumnIndex)
            {
                const float  u      = 2.0f * static_cast<float>(ColumnIndex) / static_cast<float>(Columns) - 1.0f;
                const float  φ      = u * Wrap;
                const float  Girth  = Blend(1.25f * Profile.CollarRadius * Bloom.Scale + 0.55f * Outline, 0.9f * Bend, EvaluateRamp(0.0f, 0.5f, s));
                const Axis3D Point  = Pose.Origin + Pose.Heading * (Hood * s * std::cos(Lean) - 0.012f * Bloom.Scale) - Pose.Facing * (Girth * std::cos(φ) - Girth * EvaluateRamp(0.1f, 0.9f, s) * 0.55f + Hood * s * std::sin(Lean)) + Pose.Sideways * (Girth * std::sin(φ));
                const float  Vein   = 0.05f * std::cos(16.0f * u);
                (void)Site.AppendSheetVertex(Point, Profile.SpathePigment * (Blend(0.80f, 1.04f, EvaluateRamp(0.0f, 0.35f, s)) + Vein), { 0.5f + 0.5f * u, s }, SpatheOrgan);
            }
            for (uint32_t ColumnIndex = 0u; ColumnIndex < Columns && RowIndex > 0u; ++ColumnIndex)
            {
                Site.Foliage.AppendQuad(Preceding + ColumnIndex, Preceding + ColumnIndex + 1u, Present + ColumnIndex + 1u, Present + ColumnIndex);
            }
            Preceding = Present;
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      LIPPED SPIKE
//------------------------------------------------------------------------------------------------------------------------

void LippedSpike::ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t PetalOrgan  = Site.RegisterOrgan(OrganCategory::Petal, Bloom.ShootIndex);
    const uint32_t AxisOrgan   = Site.RegisterOrgan(OrganCategory::Stem, Bloom.ShootIndex);
    AxisPosture    Posture     {};
    Posture.Wander = 0.10f;
    const AxisTrace Axis = TraceAxis(Bloom.Basis, Profile.Length * Bloom.Scale, 12u, Posture, Random);
    AppendCosta(Site, Axis, Profile.AxisRadius * Bloom.Scale, 0.45f * Profile.AxisRadius * Bloom.Scale, Profile.AxisPigment, Profile.AxisPigment, 6u, AxisOrgan);

    SegmentProfile Lobe {};
    Lobe.WidestPosition = 0.55f;
    Lobe.FootWidth      = 0.30f;
    Lobe.TipShape       = 2.2f;
    Lobe.TipPoint       = 0.70f;
    Lobe.Fold           = 6.0f;
    Lobe.VeinPairs      = 0u;
    Lobe.VeinTint       = { 0.86f, 0.86f, 0.86f };
    LaminaSite Living {};
    for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.FlowerCount; ++FlowerIndex)
    {
        const float     Rank    = (static_cast<float>(FlowerIndex) + 0.3f) / static_cast<float>(Profile.FlowerCount);
        const LeafBasis Stem    = Axis.EvaluatePose(Rank);
        const float     Turn    = DivergenceAngle * static_cast<float>(FlowerIndex);
        const Axis3D    Radial  = Stem.Facing * std::cos(Turn) + Stem.Sideways * std::sin(Turn);
        const bool      Bud     = Rank > 1.0f - Profile.BudShare;
        const float     Size    = Bloom.Scale * Blend(1.0f, 0.42f, EvaluateRamp(1.0f - 1.3f * Profile.BudShare, 1.0f, Rank)) * Random.NextBetween(0.9f, 1.08f);
        LeafBasis       Flower  {};
        Flower.Origin   = Stem.Origin + Radial * (Profile.AxisRadius * Bloom.Scale);
        Flower.Heading  = NormalizeAxis(Radial * (Bud ? 0.55f : 0.90f) + Stem.Heading * (Bud ? 1.0f : 0.55f), Radial);
        Flower.Facing   = NormalizeAxis(RejectFrom(Stem.Heading, Flower.Heading), SkywardAxis);
        Flower.Sideways = EvaluateCross(Flower.Heading, Flower.Facing);

        // ① Calyx and split tube
        const AxisTrace Tube = TraceAxis(Flower, Profile.TubeLength * Size, 5u, {}, Random);
        AppendGrain(Site, Flower.Origin + Flower.Heading * (0.004f * Size), Flower.Heading, 0.0030f * Size, 1.5f, Profile.AxisPigment, AxisOrgan);
        for (uint32_t SepalIndex = 0u; SepalIndex < 5u; ++SepalIndex)
        {
            const float  φ       = τ * static_cast<float>(SepalIndex) / 5.0f;
            const Axis3D Outward = Flower.Facing * std::cos(φ) + Flower.Sideways * std::sin(φ);
            AppendChaff(Site, Flower.Origin + Flower.Heading * (0.006f * Size) + Outward * (0.0024f * Size), NormalizeAxis(Flower.Heading + Outward * 0.35f, Flower.Heading), Outward, 0.011f * Size, 0.0016f * Size, 0.2f, Profile.AxisPigment * 1.1f, AxisOrgan);
        }
        AppendCosta(Site, Tube, Profile.TubeRadius * Size, 1.25f * Profile.TubeRadius * Size, Profile.Pigment * 0.72f, Profile.Pigment, 6u, PetalOrgan);
        if (Bud) continue;

        // ② Lips and the arching column of fused stamens
        const LeafBasis Mouth = Tube.EvaluatePose(1.0f);
        const auto AppendLobe = [&](float Bearing, float Opening, float Length, float Width, float Droop)
        {
            const Axis3D     Outward = Mouth.Facing * std::cos(Bearing) + Mouth.Sideways * std::sin(Bearing);
            SegmentPlacement Place   {};
            Place.Basis.Origin   = Mouth.Origin + Outward * (0.8f * Profile.TubeRadius * Size);
            Place.Basis.Heading  = NormalizeAxis(Mouth.Heading * std::cos(Opening) + Outward * std::sin(Opening), Outward);
            Place.Basis.Facing   = NormalizeAxis(Mouth.Heading * std::sin(Opening) - Outward * std::cos(Opening), Mouth.Heading);
            Place.Basis.Sideways = EvaluateCross(Place.Basis.Heading, Place.Basis.Facing);
            Place.Length         = Length * Size;
            Place.HalfWidth      = 0.5f * Width * Size;
            Place.Pigment        = Profile.Pigment * Random.NextBetween(0.92f, 1.08f);
            SegmentProfile Shape = Lobe;
            Shape.Droop          = Droop;
            AppendSegment(Site, Living, Shape, Place, Random, PetalOrgan, PetalOrgan);
        };
        for (const float Side : { -1.0f, 1.0f }) AppendLobe(Side * 0.75f, 1.05f, 0.85f * Profile.LobeLength, 0.36f * Profile.LobeWidth, 0.55f);
        for (const float Side : { -1.0f, 0.0f, 1.0f }) AppendLobe(π + 0.62f * Side, 0.95f, Profile.LobeLength, Profile.LobeWidth, 0.22f);
        AxisPosture Arching {};
        Arching.Fall = 0.5f;
        LeafBasis Column = Mouth;
        Column.Heading   = NormalizeAxis(Mouth.Heading + Mouth.Facing * 0.55f, Mouth.Heading);
        Column.Facing    = NormalizeAxis(RejectFrom(Mouth.Facing, Column.Heading), Mouth.Facing);
        Column.Sideways  = EvaluateCross(Column.Heading, Column.Facing);
        const AxisTrace Style = TraceAxis(Column, 0.80f * Profile.LobeLength * Size, 5u, Arching, Random);
        AppendCosta(Site, Style, 0.0007f * Size, 0.0010f * Size, Profile.Pigment * 0.8f, Profile.ColumnPigment, 5u, PetalOrgan);
        AppendGrain(Site, Style.EvaluatePose(1.0f).Origin, Style.EvaluatePose(1.0f).Heading, 0.0013f * Size, 1.8f, Profile.ColumnPigment, PetalOrgan);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.BloomCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PITCHER LAMINA
//------------------------------------------------------------------------------------------------------------------------

void PitcherLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const float    Height      = Profile.Height * Leaf.Scale * Random.NextBetween(0.86f, 1.12f);
    const float    Girth       = std::sqrt(Leaf.Scale) * Site.Configuration.LeafWidth * Random.NextBetween(0.88f, 1.10f);
    const float    Flush       = Random.NextBetween(0.55f, 1.0f); // 📝 Plants differ widely in how far the red veins spread
    AxisPosture    Posture     {};
    Posture.Fall   = Profile.Arch * RadiansPerDegree * Site.Configuration.Arch * Random.NextBetween(0.2f, 1.8f);
    Posture.Wander = 0.07f;
    const uint32_t  RowCount  = Site.ResolveDivisions(Height, 14u, 90u, 3.0f);
    const uint32_t  SideCount = Site.ResolveDivisions(τ * Profile.MouthRadius * Girth, 10u, 48u, 2.2f);
    const AxisTrace Tube      = TraceAxis(Leaf.Basis, Height, RowCount, Posture, Random);

    // ① Trumpet. Azimuth 0 is the front seam, which faces the centre of the clump; the mouth is cut obliquely, higher at the back
    const auto EvaluateGirth = [&](float s)
    {
        return Girth * (Blend(Profile.FootRadius, Profile.MouthRadius, std::pow(EvaluateRamp(-0.12f, 1.04f, s), 1.35f)) * (1.0f - 0.10f * std::exp(-std::pow((s - 0.90f) / 0.05f, 2.0f))));
    };
    uint32_t Preceding = 0u;
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount + 2u; ++RowIndex)
    {
        const bool     Rolled  = RowIndex > RowCount;
        const float    s       = std::min(1.0f, static_cast<float>(RowIndex) / static_cast<float>(RowCount));
        const float    Beyond  = Rolled ? static_cast<float>(RowIndex - RowCount) : 0.0f;
        const uint32_t Present = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex <= SideCount; ++SideIndex)
        {
            const float     φ      = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            const float     Front  = 0.5f + 0.5f * std::cos(φ);
            const float     Cut    = 0.030f * Girth * (Front - 0.5f) * EvaluateRamp(0.72f, 1.0f, s);
            const LeafBasis Pose   = Tube.EvaluatePose(s);
            const Axis3D    Radial = Pose.Facing * std::cos(φ) + Pose.Sideways * std::sin(φ);
            const float     Wing   = Profile.WingDepth * Girth * std::exp(-std::pow(WrapAngle(φ) / 0.13f, 2.0f)) * EvaluateRamp(1.0f, 0.62f, s) * EvaluateRamp(0.0f, 0.12f, s);
            const float     Lip    = Rolled ? 0.0036f * Girth * Beyond * EvaluateRamp(0.12f, 0.45f, Front) : 0.0f;
            const float     Radius = EvaluateGirth(s) + Wing + Lip;
            const float     Vein   = std::pow(0.5f + 0.5f * std::cos(φ * 13.0f), 5.0f);
            Axis3D          Living = Leaf.Pigment * (Blend(0.78f, 1.10f, EvaluateRamp(0.0f, 0.85f, s)) * (1.0f + 0.04f * std::cos(φ * 26.0f)));
            Living = Blend(Living, Profile.VeinPigment, Flush * Vein * EvaluateRamp(0.70f, 0.97f, s) * 0.75f);
            (void)Site.AppendSheetVertex(Pose.Origin + Radial * Radius - Pose.Heading * (Cut + (Rolled ? 0.0030f * Girth * Beyond * Beyond * Front : 0.0f)), WitherToward(Leaf, Living, 0.5f + 0.5f * s), { φ / τ, s }, OrganIndex);
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount && RowIndex > 0u; ++SideIndex)
        {
            Site.Foliage.AppendQuad(Preceding + SideIndex, Preceding + SideIndex + 1u, Present + SideIndex + 1u, Present + SideIndex);
        }
        Preceding = Present;
    }

    // ② Lid on a narrow column, arching forward above the mouth
    const LeafBasis Rim       = Tube.EvaluatePose(1.0f);
    const float     LidLength = Profile.LidLength * Girth * Random.NextBetween(0.90f, 1.12f);
    const uint32_t  LidRows   = Site.ResolveDivisions(LidLength, 8u, 36u, 2.0f);
    const uint32_t  Columns   = 2u * Site.ResolveDivisions(0.5f * Profile.LidWidth * Girth, 3u, 12u, 2.0f);
    const float     WavePhase = τ * Random.NextUnit();
    Axis3D          Point     = Rim.Origin - Rim.Facing * (0.98f * EvaluateGirth(1.0f)) + Rim.Heading * (0.013f * Girth);
    float           Tilt      = -0.30f;
    const float     Turn      = Random.NextBetween(1.25f, 1.75f) / static_cast<float>(LidRows);
    for (uint32_t RowIndex = 0u; RowIndex <= LidRows; ++RowIndex)
    {
        const float    s       = static_cast<float>(RowIndex) / static_cast<float>(LidRows);
        const Axis3D   Along   = Rim.Heading * std::cos(Tilt) + Rim.Facing * std::sin(Tilt);
        const Axis3D   Inner   = Rim.Facing * std::cos(Tilt) - Rim.Heading * std::sin(Tilt);
        const float    Lobe    = EvaluateReach(EvaluateRamp(0.16f, 1.0f, s), 0.0f, 0.42f, 0.70f, 2.6f, 0.56f);
        const float    Beam    = 0.5f * Girth * Blend(Profile.NeckWidth * Blend(1.35f, 1.0f, EvaluateRamp(0.0f, 0.14f, s)), Profile.LidWidth, s < 0.16f ? 0.0f : Lobe) * (s > 0.985f ? 0.12f : 1.0f);
        const uint32_t Present = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        for (uint32_t ColumnIndex = 0u; ColumnIndex <= Columns; ++ColumnIndex)
        {
            const float  u      = 2.0f * static_cast<float>(ColumnIndex) / static_cast<float>(Columns) - 1.0f;
            const float  Ruffle = 0.10f * Beam * u * u * std::sin(9.0f * s + 2.4f * u + WavePhase) - 0.20f * Beam * u * u;
            const float  Vein   = std::pow(0.5f + 0.5f * std::cos(u * 15.0f), 4.0f);
            Axis3D       Living = Leaf.Pigment * (1.10f + 0.05f * std::cos(u * 30.0f));
            Living = Blend(Living, Profile.VeinPigment, Flush * Saturate(0.80f * Vein * EvaluateRamp(0.85f, 0.10f, s) + 0.75f * EvaluateRamp(0.26f, 0.06f, s)));
            (void)Site.AppendSheetVertex(Point + Rim.Sideways * (Beam * u) + Inner * (0.55f * Beam * (1.0f - u * u) * EvaluateRamp(0.30f, 0.0f, s) * -1.0f + Ruffle), WitherToward(Leaf, Living, 1.0f), { 0.5f + 0.5f * u, s }, OrganIndex);
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Columns && RowIndex > 0u; ++ColumnIndex)
        {
            Site.Foliage.AppendQuad(Preceding + ColumnIndex, Preceding + ColumnIndex + 1u, Present + ColumnIndex + 1u, Present + ColumnIndex);
        }
        Preceding = Present;
        Tilt  += Turn;
        Point  = Point + Along * (LidLength / static_cast<float>(LidRows));
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
