/*============================================================================================================================================
                                                             LEAFBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Leaf construction; every call samples its own size, curl, fold, twist and margin, so no two leaves share a shape

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafGeometry.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      SIMPLE LAMINA
//------------------------------------------------------------------------------------------------------------------------

float SimpleLamina::EvaluateHalfWidth(float Fraction) const noexcept
{
    const float Widest = Profile.WidestPosition;
    const float Shape  = Fraction <= Widest
        ? std::pow(std::sin(0.5f * π * Fraction / Widest), Profile.BasalShape)
        : std::pow(std::max(0.0f, std::cos(0.5f * π * (Fraction - Widest) / (1.0f - Widest))), Profile.TipShape);
    return 0.5f * Profile.WidthRatio * Shape;
}

void SimpleLamina::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex  = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace    = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t SegmentCount = std::max(3u, static_cast<uint32_t>(static_cast<float>(Profile.SegmentCount) * Resolution + 0.5f));
    const float    Length       = Profile.Length * Site.Scale;
    const float    Slimness     = Random.NextBetween(0.86f, 1.15f);
    const float    Curl         = Random.SampleInterval(Profile.CurlAngle) * RadiansPerDegree;
    const float    Fold         = Profile.FoldAngle * Random.NextBetween(0.45f, 1.60f) * RadiansPerDegree;
    const float    Twist        = 0.42f * Random.NextSigned();
    const float    Sickle       = Profile.SideCurve * Random.NextBetween(0.3f, 1.2f) * (Random.NextChance(0.5f) ? 1.0f : -1.0f) * RadiansPerDegree;
    const float    WavePhase    = Random.NextUnit() * τ;
    const float    Lopsided     = 1.0f + 0.10f * Random.NextSigned();

    LeafBasis Basis = FormulateBasis(Site);
    if (Profile.PetioleLength > 0.0f)
    {
        ConstructPetiole(Target, Site, Basis, Profile.PetioleLength * Site.Scale, Profile.PetioleRadius * std::sqrt(Site.Scale), 0.30f, Site.Pigment * 1.12f, Resolution > 0.7f ? 2u : 1u);
    }

    const float         Δv = 1.0f / static_cast<float>(SegmentCount);
    std::array<uint32_t, 3u> Preceding {};
    for (uint32_t RowIndex = 0u; RowIndex <= SegmentCount; ++RowIndex)
    {
        const float  Fraction = static_cast<float>(RowIndex) * Δv;
        const Axis3D Midrib   = HadamardMultiply(Site.Pigment, Profile.MidribTint);
        if (RowIndex == 0u || RowIndex == SegmentCount)
        {
            const uint32_t Point = AppendLeafVertex(Target, Site, Basis.Origin, Midrib, { 0.5f, Fraction });
            if (RowIndex > 0u)
            {
                Target.AppendTriangle(Preceding[1], Preceding[2], Point);
                Target.AppendTriangle(Preceding[0], Preceding[1], Point);
            }
            Preceding = { Point, Point, Point };
        }
        else
        {
            const float  HalfWidth = EvaluateHalfWidth(Fraction) * Length * Slimness;
            const float  Roll      = Twist * (Fraction - 0.3f);
            const Axis3D Across    = Basis.Sideways * std::cos(Roll) + Basis.Facing * std::sin(Roll);
            const Axis3D Upward    = Basis.Facing * std::cos(Roll) - Basis.Sideways * std::sin(Roll);
            const float  Tooth     = Profile.ToothDepth * ((RowIndex & 1u) != 0u ? 1.0f : -1.0f);
            const float  WaveRight = Profile.Undulation * HalfWidth * 2.0f * std::sin(τ * Profile.WaveCount * Fraction + WavePhase);
            const float  WaveLeft  = Profile.Undulation * HalfWidth * 2.0f * std::sin(τ * Profile.WaveCount * Fraction + WavePhase + 2.2f);
            const float  Shading   = Random.NextBetween(0.90f, 1.08f);

            const Axis3D RightMargin = Basis.Origin + Across * (HalfWidth * std::cos(Fold) * (1.0f + Tooth) * Lopsided) + Upward * (HalfWidth * std::sin(Fold) + WaveRight);
            const Axis3D LeftMargin  = Basis.Origin - Across * (HalfWidth * std::cos(Fold) * (1.0f + Tooth) / Lopsided) + Upward * (HalfWidth * std::sin(Fold) + WaveLeft);
            const std::array<uint32_t, 3u> Present
            {
                AppendLeafVertex(Target, Site, LeftMargin, Site.Pigment * Shading, { 0.0f, Fraction }),
                AppendLeafVertex(Target, Site, Basis.Origin, Midrib, { 0.5f, Fraction }),
                AppendLeafVertex(Target, Site, RightMargin, Site.Pigment * Shading, { 1.0f, Fraction }),
            };
            if (RowIndex == 1u)
            {
                Target.AppendTriangle(Preceding[1], Present[2], Present[1]);
                Target.AppendTriangle(Preceding[1], Present[1], Present[0]);
            }
            else
            {
                Target.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
                Target.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
            }
            Preceding = Present;
        }

        // 📝 Curl gathers toward the tip, where the blade is thinnest
        PitchBasis(Basis, Curl * Δv * (0.45f + 1.1f * Fraction));
        if (Sickle != 0.0f)
        {
            Basis.Heading  = RotateAround(Basis.Heading, Basis.Facing, Sickle * Δv);
            Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
        }
        Basis.Origin = Basis.Origin + Basis.Heading * (Length * Δv);
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      PALMATE LAMINA
//------------------------------------------------------------------------------------------------------------------------

void PalmateLamina::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t MarginSteps = Resolution > 0.75f ? 4u : (Resolution > 0.5f ? 3u : 2u);
    const float    Length      = Profile.Length * Site.Scale;
    const float    Cup         = Random.SampleInterval(Profile.CupAngle) * RadiansPerDegree;
    const float    Roll        = 0.35f * Random.NextSigned();

    LeafBasis Basis = FormulateBasis(Site);
    ConstructPetiole(Target, Site, Basis, Profile.PetioleLength * Site.Scale, Profile.PetioleRadius * std::sqrt(Site.Scale), 0.55f, Profile.PetiolePigment, Resolution > 0.7f ? 2u : 1u);

    // 📝 The leaf is drawn flat in units of its length, then bent into space: Across to the right, Along toward the tip
    const auto Embed = [&](float Across, float Along, float Lift)
    {
        const float Distance = std::sqrt(Across * Across + Along * Along);
        const float Droop    = std::sin(Cup) * Distance * Distance * 0.75f;
        return Basis.Origin
             + Basis.Heading  * (Along * Length * std::cos(0.6f * Cup * Distance))
             + Basis.Sideways * (Across * Length)
             + Basis.Facing   * ((Lift - Droop + Roll * Across * Along) * Length);
    };
    const Axis3D   VeinPigment = Site.Pigment * 1.22f;
    const uint32_t Junction    = AppendLeafVertex(Target, Site, Embed(0.0f, 0.0f, 0.0f), VeinPigment, { 0.5f, 0.0f });

    const uint32_t       LobeCount = Profile.LobeCount >= 5u ? 5u : 3u;
    const int32_t        Middle    = static_cast<int32_t>(LobeCount / 2u);
    std::array<float, 5> Angles    {};
    std::array<float, 5> Extents   {};
    for (uint32_t LobeIndex = 0u; LobeIndex < LobeCount; ++LobeIndex)
    {
        const int32_t Rank  = std::abs(static_cast<int32_t>(LobeIndex) - Middle);
        Angles[LobeIndex]   = (static_cast<float>(static_cast<int32_t>(LobeIndex) - Middle) * Profile.LobeSpread + 5.0f * Random.NextSigned()) * RadiansPerDegree;
        Extents[LobeIndex]  = (Rank == 0 ? 1.0f : (Rank == 1 ? Profile.LateralShare : Profile.BasalShare)) * Random.NextBetween(0.90f, 1.08f);
    }

    // 📝 Notches are shared between neighbouring lobes; the outermost two form the shoulders beside the petiole
    std::array<uint32_t, 6> Notches {};
    std::array<UVAxes, 6>   NotchPlans {};
    for (uint32_t NotchIndex = 0u; NotchIndex <= LobeCount; ++NotchIndex)
    {
        float Angle  = 0.0f;
        float Extent = 0.0f;
        if (NotchIndex == 0u || NotchIndex == LobeCount)
        {
            const uint32_t LobeIndex = NotchIndex == 0u ? 0u : LobeCount - 1u;
            Angle  = Angles[LobeIndex] + (NotchIndex == 0u ? -1.0f : 1.0f) * 0.85f;
            Extent = 0.40f * Extents[LobeIndex];
        }
        else
        {
            Angle  = 0.5f * (Angles[NotchIndex - 1u] + Angles[NotchIndex]);
            Extent = (1.0f - Profile.SinusDepth) * 0.5f * (Extents[NotchIndex - 1u] + Extents[NotchIndex]) * Random.NextBetween(0.92f, 1.08f);
        }
        NotchPlans[NotchIndex] = { std::sin(Angle) * Extent, std::cos(Angle) * Extent };
        Notches[NotchIndex]    = AppendLeafVertex(
            Target, Site, Embed(NotchPlans[NotchIndex].U, NotchPlans[NotchIndex].V, Profile.Pleat * Extent), Site.Pigment, { 0.5f + 0.5f * NotchPlans[NotchIndex].U, NotchPlans[NotchIndex].V });
    }

    for (uint32_t LobeIndex = 0u; LobeIndex < LobeCount; ++LobeIndex)
    {
        const float    AxisAcross = std::sin(Angles[LobeIndex]);
        const float    AxisAlong  = std::cos(Angles[LobeIndex]);
        const float    Extent     = Extents[LobeIndex];
        const uint32_t Tip        = AppendLeafVertex(Target, Site, Embed(AxisAcross * Extent, AxisAlong * Extent, 0.0f), Site.Pigment * 0.96f, { 0.5f + 0.5f * AxisAcross * Extent, AxisAlong * Extent });

        std::array<uint32_t, 5> Veins {};
        Veins[0] = Junction;
        for (uint32_t StepIndex = 1u; StepIndex < MarginSteps; ++StepIndex)
        {
            const float Fraction = Extent * (0.22f + 0.78f * static_cast<float>(StepIndex) / static_cast<float>(MarginSteps));
            Veins[StepIndex] = AppendLeafVertex(Target, Site, Embed(AxisAcross * Fraction, AxisAlong * Fraction, 0.0f), VeinPigment, { 0.5f + 0.5f * AxisAcross * Fraction, AxisAlong * Fraction });
        }

        for (uint32_t Half = 0u; Half < 2u; ++Half)
        {
            const float    Side       = Half == 0u ? -1.0f : 1.0f;
            const UVAxes   StartPlan  = NotchPlans[LobeIndex + Half];
            const UVAxes   FinishPlan { AxisAcross * Extent, AxisAlong * Extent };
            uint32_t       Preceding  = Notches[LobeIndex + Half];
            for (uint32_t StepIndex = 1u; StepIndex <= MarginSteps; ++StepIndex)
            {
                const float    Fraction  = static_cast<float>(StepIndex) / static_cast<float>(MarginSteps);
                const uint32_t LowerVein = Veins[StepIndex - 1u];
                uint32_t       Margin    = Tip;
                if (StepIndex < MarginSteps)
                {
                    const float Bulge  = Profile.LobeFullness * Extent * std::sin(π * Fraction) + Profile.ToothDepth * ((StepIndex & 1u) != 0u ? 1.0f : -0.6f) * Random.NextBetween(0.5f, 1.3f);
                    const float Across = Blend(StartPlan.U, FinishPlan.U, Fraction) + AxisAlong * Side * Bulge;
                    const float Along  = Blend(StartPlan.V, FinishPlan.V, Fraction) - AxisAcross * Side * Bulge;
                    Margin = AppendLeafVertex(Target, Site, Embed(Across, Along, Profile.Pleat * Extent * (1.0f - Fraction)), Site.Pigment * Random.NextBetween(0.90f, 1.05f), { 0.5f + 0.5f * Across, Along });
                }
                if (Side > 0.0f)
                {
                    if (StepIndex < MarginSteps) Target.AppendQuad(LowerVein, Preceding, Margin, Veins[StepIndex]);
                    else                         Target.AppendTriangle(LowerVein, Preceding, Tip);
                }
                else
                {
                    if (StepIndex < MarginSteps) Target.AppendQuad(Preceding, LowerVein, Veins[StepIndex], Margin);
                    else                         Target.AppendTriangle(Preceding, LowerVein, Tip);
                }
                Preceding = Margin;
            }
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     DISTICHOUS SPRAY
//------------------------------------------------------------------------------------------------------------------------

void DistichousSpray::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t PairCount   = std::max(5u, static_cast<uint32_t>(static_cast<float>(Profile.PairCount) * std::min(1.0f, Resolution) * Random.NextBetween(0.85f, 1.12f) + 0.5f));
    const float    Thickening  = static_cast<float>(Profile.PairCount) / static_cast<float>(PairCount); // 📝 Fewer needles grow wider at coarse tiers
    const float    Length      = Profile.Length * Site.Scale;
    const float    Curl        = Random.SampleInterval(Profile.CurlAngle) * RadiansPerDegree;
    const float    SideBend    = 0.30f * Random.NextSigned();
    const float    RankLift    = Profile.RankLift * RadiansPerDegree;

    LeafBasis      Basis     = FormulateBasis(Site);
    const float    Δv        = 1.0f / static_cast<float>(PairCount);
    const uint32_t RibbonGap = std::max(1u, PairCount / 4u);
    const Axis3D   RachisPigment = Site.Pigment * 1.08f;
    uint32_t       RibbonLeft  = 0u;
    uint32_t       RibbonRight = 0u;
    bool           RibbonBegun = false;

    for (uint32_t PairIndex = 0u; PairIndex <= PairCount; ++PairIndex)
    {
        const float Fraction = static_cast<float>(PairIndex) * Δv;
        if (PairIndex % RibbonGap == 0u || PairIndex == PairCount)
        {
            const float    HalfWidth = Profile.RachisRadius * std::sqrt(Site.Scale) * Blend(1.5f, 0.6f, Fraction);
            const uint32_t Left      = AppendLeafVertex(Target, Site, Basis.Origin - Basis.Sideways * HalfWidth, RachisPigment, { 0.48f, Fraction });
            const uint32_t Right     = AppendLeafVertex(Target, Site, Basis.Origin + Basis.Sideways * HalfWidth, RachisPigment, { 0.52f, Fraction });
            if (RibbonBegun) Target.AppendQuad(RibbonLeft, RibbonRight, Right, Left);
            RibbonLeft  = Left;
            RibbonRight = Right;
            RibbonBegun = true;
        }

        // 📝 Needles are longest below the middle and shorten to both ends, which gives the feather its outline
        const float Outline = Blend(0.62f, 1.0f, EvaluateRamp(0.0f, 0.30f, Fraction)) * Blend(1.0f, 0.34f, EvaluateRamp(0.45f, 1.0f, Fraction));
        for (uint32_t Half = 0u; Half < 2u && PairIndex > 0u; ++Half)
        {
            const float  Side         = Half == 0u ? 1.0f : -1.0f;
            const float  Opening      = (Profile.NeedleAngle * Blend(1.12f, 0.62f, Fraction) + 9.0f * Random.NextSigned()) * RadiansPerDegree;
            const float  Lift         = RankLift + 0.22f * Random.NextSigned();
            const float  NeedleLength = Profile.NeedleLength * Site.Scale * Outline * Random.NextBetween(0.80f, 1.14f);
            const float  HalfWidth    = 0.5f * Profile.NeedleWidth * std::sqrt(Site.Scale) * Thickening;
            const Axis3D Lateral      = Basis.Sideways * (Side * std::cos(Lift)) + Basis.Facing * std::sin(Lift);
            const Axis3D Direction    = Basis.Heading * std::cos(Opening) + Lateral * std::sin(Opening);
            const Axis3D Breadth      = NormalizeAxis(EvaluateCross(Direction, Basis.Facing), Basis.Heading);
            const Axis3D Foot         = Basis.Origin + Basis.Heading * (Length * Δv * 0.45f * Random.NextSigned());
            const Axis3D Belly        = Foot + Direction * (NeedleLength * 0.42f) - Basis.Facing * (Profile.Keel * HalfWidth * 2.0f);
            const Axis3D Point        = Foot + Direction * NeedleLength - Basis.Facing * (NeedleLength * 0.13f);
            const Axis3D Pigment      = Site.Pigment * Random.NextBetween(0.84f, 1.14f);

            const uint32_t FootVertex  = AppendLeafVertex(Target, Site, Foot, Pigment * 0.92f, { 0.5f, Fraction });
            const uint32_t RightVertex = AppendLeafVertex(Target, Site, Belly + Breadth * HalfWidth, Pigment, { 1.0f, Fraction });
            const uint32_t PointVertex = AppendLeafVertex(Target, Site, Point, Pigment * 1.10f, { 0.5f, Fraction });
            const uint32_t LeftVertex  = AppendLeafVertex(Target, Site, Belly - Breadth * HalfWidth, Pigment, { 0.0f, Fraction });
            Target.AppendTriangle(FootVertex, RightVertex, PointVertex);
            Target.AppendTriangle(FootVertex, PointVertex, LeftVertex);
        }

        PitchBasis(Basis, Curl * Δv * (0.5f + Fraction));
        Basis.Heading  = RotateAround(Basis.Heading, Basis.Facing, SideBend * Δv);
        Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
        Basis.Origin   = Basis.Origin + Basis.Heading * (Length * Δv);
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

} // namespace Frontier::GeometrySpace::Arboreal
