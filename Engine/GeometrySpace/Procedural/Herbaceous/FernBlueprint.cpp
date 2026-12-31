/*============================================================================================================================================
                                                             FERNBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of fern fronds: recursive pinnation, unrolling croziers, contracted fertile pinnae, pedate fans and straps

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FernBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   FROND CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct LateralSpan
{
    float               StartFraction  = 0.0f;    // [0-1] - First lateral along the supporting axis
    float               NaturalLength  = 1.0f;    // [m]   - Bearing length to which PinnationProfile::PairCount refers
    float               FootRadius     = 0.001f;  // [m]   - Supporting axis at its insertion
    float               TipRadius      = 0.0003f; // [m]   - Supporting axis at its tip
    float               Release        = 1.0f;    // [0-1] - 0 = folded inside a crozier, 1 = expanded
    float               Wither         = 0.0f;    // [0-1] - Position along the whole frond
    float               BasiscopicSide = 0.0f;    // [-]   - Side of the axis that points toward the frond foot; 0 on the rachis
    float               Enlargement    = 1.0f;    // [-]   - Multiplier on lateral length
    Axis3D              Pigment        {};        // [0-1] - Living tissue
    const SorusProfile* Sorus          = nullptr; // [-]   - Null on sterile axes
};

// 📝 Working memory of one frond. Every pinna draws from its own stream, so editing one never disturbs its neighbours
class FrondConstruction
{
public:
    FrondConstruction(PlantSite& GrowingSite, const FrondProfile& Settings, const LaminaSite& LeafSettings)
        : Site(GrowingSite)
        , Profile(Settings)
        , Leaf(LeafSettings)
        , TissueOrgan(GrowingSite.RegisterOrgan(OrganCategory::Lamina, LeafSettings.ShootIndex))
        , FertileOrgan(GrowingSite.RegisterOrgan(OrganCategory::Fertile, LeafSettings.ShootIndex))
        , StalkOrgan(GrowingSite.RegisterOrgan(OrganCategory::Petiole, LeafSettings.ShootIndex))
        , Crumple(LeafSettings.Withering > 1.0f ? 0.42f : 0.0f)
    {
    }

    void Construct(GrowthRandom Random);

private:
    void GrowLaterals(const AxisTrace& Support, const LateralSpan& Span, uint32_t OrderIndex, GrowthRandom Random);
    void AppendFertilePinna(const LeafBasis& Start, float Length, GrowthRandom& Random);
    void AppendStalk(const AxisTrace& Rachis, float StipeShare, float Radius);
    void AppendIndument(const AxisTrace& Rachis, float Radius, GrowthRandom Random);

    PlantSite&          Site;
    const FrondProfile& Profile;
    const LaminaSite&   Leaf;
    uint32_t            TissueOrgan  = 0u;    // [idx]
    uint32_t            FertileOrgan = 0u;    // [idx]
    uint32_t            StalkOrgan   = 0u;    // [idx]
    float               Crumple      = 0.0f;  // [0-1] - Curling of dead tissue
    float               Unrolled     = 2.0f;  // [-]   - Share of the rachis released from the crozier
    bool                Contracted   = false; // [-]   - This frond carries contracted fertile pinnae
};

void FrondConstruction::Construct(GrowthRandom Random)
{
    // ① Age decides how far the crozier has opened; an unopened frond has not reached its full length either
    const bool Coiled = Leaf.Age < UnrollingAge && Crumple <= 0.0f;
    if (Coiled) Unrolled = std::clamp(Blend(0.16f, 0.94f, Leaf.Age / UnrollingAge) + 0.10f * Random.NextSigned(), 0.12f, 0.95f);
    const float Elongation  = Coiled ? Blend(0.46f, 1.0f, std::min(1.0f, Unrolled)) : 1.0f;
    const float StipeLength = std::max(0.004f, Random.SampleInterval(Profile.StipeLength)) * Leaf.Scale * Elongation + Leaf.Submersion;
    const float BladeLength = std::max(0.020f, Random.SampleInterval(Profile.BladeLength)) * Leaf.Scale * Elongation;
    const float Total       = StipeLength + BladeLength;
    const float StipeShare  = StipeLength / Total;
    const float Wildness    = Site.Configuration.Variation;
    const float Radius      = Profile.StipeRadius * std::sqrt(Leaf.Scale);
    Contracted = Random.NextChance(Profile.Fertile.Share * std::min(1.0f, Site.Configuration.Flowering)) && !Coiled;

    // ② Rachis
    AxisPosture Posture {};
    Posture.Fall          = (Random.SampleInterval(Profile.Arch) * Site.Configuration.Arch * (Coiled ? 0.20f : 1.0f) + 34.0f * Crumple) * RadiansPerDegree;
    Posture.Onset         = Profile.ArchOnset;
    Posture.Rise          = Profile.Rise * RadiansPerDegree * Random.NextBetween(0.6f, 1.4f);
    Posture.Elbow         = Profile.Elbow * RadiansPerDegree * Random.NextBetween(0.75f, 1.2f) * (Coiled ? 0.4f : 1.0f);
    Posture.ElbowPosition = StipeShare;
    Posture.Twist         = Profile.Twist * RadiansPerDegree * Random.NextSigned() * Wildness;
    Posture.Wander        = 0.17f * Wildness;
    Posture.Sweep         = 0.14f * Random.NextSigned() * Wildness;
    Posture.Unrolled      = Unrolled;
    Posture.CoilRadius    = Profile.CoilRadius * std::sqrt(Leaf.Scale);
    const uint32_t  StepCount = Coiled ? AxisTrace::Capacity - 1u : Site.ResolveDivisions(Total, 14u, 64u, 5.0f);
    const AxisTrace Rachis    = TraceAxis(Leaf.Basis, Total, StepCount, Posture, Random);
    AppendStalk(Rachis, StipeShare, Radius);

    // ③ Pinnae
    LateralSpan Span {};
    Span.StartFraction = StipeShare;
    Span.NaturalLength = Profile.BladeLength.Mean;
    Span.FootRadius    = Radius;
    Span.TipRadius     = 0.16f * Radius;
    Span.Enlargement   = Leaf.Scale;
    Span.Pigment       = Leaf.Pigment;
    if (Profile.Sorus.Arrangement != SorusArrangement::Absent && !Coiled && Leaf.Age > 0.25f && Random.NextChance(Profile.Sorus.Share * std::min(1.0f, Site.Configuration.Flowering))) Span.Sorus = &Profile.Sorus;
    GrowLaterals(Rachis, Span, 0u, Random.Derive(1u));

    // ④ Leafy wing between the upper pinnae
    if (Profile.RachisWing > 0.0f && !Contracted)
    {
        const uint32_t RowCount = Site.ResolveDivisions(BladeLength, 12u, 60u, 4.0f);
        std::array<uint32_t, 3u> Preceding {};
        for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
        {
            const float     Local = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
            const LeafBasis Pose  = Rachis.EvaluatePose(Blend(StipeShare, 0.995f, Local));
            const float     Width = Profile.RachisWing * Leaf.Scale * EvaluateRamp(0.10f, 0.72f, Local) * Blend(1.0f, 0.35f, EvaluateRamp(0.85f, 1.0f, Local)) + 0.0004f;
            const std::array<uint32_t, 3u> Present
            {
                Site.AppendSheetVertex(Pose.Origin - Pose.Sideways * Width + Pose.Facing * (0.10f * Width), Leaf.Pigment, { 0.0f, Local }, TissueOrgan),
                Site.AppendSheetVertex(Pose.Origin, Leaf.Pigment * 1.1f, { 0.5f, Local }, TissueOrgan),
                Site.AppendSheetVertex(Pose.Origin + Pose.Sideways * Width + Pose.Facing * (0.10f * Width), Leaf.Pigment, { 1.0f, Local }, TissueOrgan),
            };
            if (RowIndex > 0u)
            {
                Site.Foliage.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
                Site.Foliage.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
            }
            Preceding = Present;
        }
    }
    AppendIndument(Rachis, Radius, Random.Derive(2u));
}

void FrondConstruction::AppendStalk(const AxisTrace& Rachis, float StipeShare, float Radius)
{
    std::vector<float>  Radii(Rachis.PoseCount);
    std::vector<Axis3D> Pigments(Rachis.PoseCount);
    for (uint32_t PoseIndex = 0u; PoseIndex < Rachis.PoseCount; ++PoseIndex)
    {
        const float s     = static_cast<float>(PoseIndex) / static_cast<float>(Rachis.PoseCount - 1u);
        const float Swell = 1.0f + (Profile.StipeSwell - 1.0f) * std::exp(-s / 0.045f);
        Radii[PoseIndex]  = Radius * Swell * Blend(1.0f, 0.15f, std::pow(s, 0.85f));
        const Axis3D Lower = Blend(Profile.FootPigment, Profile.StipePigment, EvaluateRamp(0.0f, std::max(0.05f, 0.75f * StipeShare), s));
        Pigments[PoseIndex] = WitherToward(Leaf, Blend(Lower, Profile.RachisPigment, EvaluateRamp(0.8f * StipeShare, 1.5f * StipeShare + 0.12f, s)), 0.80f * s);
    }
    const StemSection Section { .GrooveDepth = Profile.GrooveDepth, .GrooveWidth = 0.62f, .Flatness = 0.92f };
    const uint32_t    SideCount = Site.ResolveDivisions(τ * Radius, 5u, 14u, 0.8f);
    Site.ConstructSectionedStem({ Rachis.Poses.data(), Rachis.PoseCount }, Radii, Pigments, Section, SideCount, StalkOrgan);
}

void FrondConstruction::GrowLaterals(const AxisTrace& Support, const LateralSpan& Span, uint32_t OrderIndex, GrowthRandom Random)
{
    const PinnationProfile& Order    = Profile.Orders[OrderIndex];
    const SegmentProfile&   Tissue   = Profile.Segment;
    const bool              Ultimate = OrderIndex + 1u == Profile.Orders.size();
    const float             Edge     = Site.EdgeTarget * Tissue.Coarseness;
    const float             Bearing  = Support.Length * (1.0f - Span.StartFraction);
    const float             Ratio    = std::max(0.02f, Bearing / Span.NaturalLength);
    const float             Wildness = Site.Configuration.Variation * Order.Irregularity;
    const float             Enlarged = OrderIndex == 0u ? Span.Enlargement : std::pow(Ratio, 0.92f);
    uint32_t                PairCount = OrderIndex == 0u
        ? std::max(3u, static_cast<uint32_t>(static_cast<float>(Order.PairCount) * Random.NextBetween(0.93f, 1.07f) + 0.5f))
        : std::max(2u, static_cast<uint32_t>(static_cast<float>(Order.PairCount) * std::pow(Ratio, 0.86f) + 0.5f));
    const float             Pitch    = Bearing / static_cast<float>(PairCount);

    // 📝 Lobes smaller than the active resolution share one ribbon; their count, angle and outline stay those of the species
    if (OrderIndex > 0u && ((Ultimate && Tissue.Adnation > 0.3f && Pitch < 2.0f * Edge) || Pitch < 1.0f * Edge))
    {
        const uint32_t LobeCount = std::clamp(static_cast<uint32_t>(Bearing / (0.42f * Edge)), 2u, PairCount);
        AppendLobedRibbon(Site, Leaf, Tissue, Support, Span.StartFraction, LobeCount, Order.Length * Enlarged * Site.Configuration.LeafWidth, Blend(Order.FootAngle, Order.TipAngle, 0.35f) * RadiansPerDegree,
            Order.FootShare, Order.WidestPosition, Order.TipShape, Span.Wither, std::max(Crumple, 0.8f * (1.0f - Span.Release)), Span.Pigment, TissueOrgan);
        return;
    }

    const uint32_t ToneSeed = Random.NextBits();
    float          Closing  = 0.0f;
    for (uint32_t LateralIndex = 0u; LateralIndex < 2u * PairCount; ++LateralIndex)
    {
        GrowthRandom Stream   = Random.Derive(LateralIndex);
        const float  Side     = (LateralIndex & 1u) == 0u ? 1.0f : -1.0f;
        const float  Even     = (static_cast<float>(LateralIndex / 2u) + 0.32f + Order.Alternation * static_cast<float>(LateralIndex & 1u)) / static_cast<float>(PairCount);
        const float  Position = 1.0f - std::pow(std::max(0.0f, 1.0f - Even), Order.DistalCrowding);
        const float  Along    = Span.StartFraction + (1.0f - Span.StartFraction) * Position;
        const float  Release  = OrderIndex == 0u ? EvaluateRamp(Unrolled + 0.05f, Unrolled - 0.30f, Along) : Span.Release;
        const float  Tone     = EvaluateLatticeNoise({ 5.3f * Position + 0.5f, 0.5f + Side, 0.35f }, ToneSeed);
        const float  Outline  = std::max(0.035f, EvaluateReach(Position, Order.FootShare, Order.WidestPosition, Order.FootShape, Order.TipShape, Order.TipPoint));
        float        Length   = Order.Length * Enlarged * Outline * (1.0f + Wildness * (0.07f * Tone + 0.045f * Stream.NextSigned())) * (OrderIndex == 0u ? Blend(0.15f, 1.0f, Release) : 1.0f);
        if (Side == Span.BasiscopicSide) Length *= Blend(Order.BasalBias, 1.0f, EvaluateRamp(0.0f, 0.32f, Position));
        if (OrderIndex == 0u && Stream.NextChance(Profile.Wear * Wildness))
        {
            if (Stream.NextChance(0.4f)) continue;
            Length *= Stream.NextBetween(0.35f, 0.75f);
        }
        Closing = Length;

        const float     Opening = (Blend(Order.FootAngle, Order.TipAngle, std::pow(Position, 1.1f)) + Wildness * (3.2f * Stream.NextSigned() + 2.6f * Tone)) * RadiansPerDegree;
        const float     Lift    = (Order.Lift + Wildness * 4.0f * Stream.NextSigned()) * RadiansPerDegree + (OrderIndex == 0u ? 1.0f - Release : 0.0f) + 0.5f * Crumple * Stream.NextSigned();
        const float     Roll    = (Order.Roll + Wildness * 4.5f * Stream.NextSigned()) * RadiansPerDegree * Release + 0.6f * Crumple * Stream.NextSigned();
        const float     Radius  = Blend(Span.FootRadius, Span.TipRadius, Along);
        const LeafBasis Start   = FormulateLateralPose(Support.EvaluatePose(Along), Side, Opening, Lift, Roll, Radius);
        const Axis3D    Pigment = Span.Pigment * (1.0f + (OrderIndex == 0u ? 0.055f : 0.030f) * Wildness * (Tone + 0.7f * Stream.NextSigned()));
        const float     Wither  = OrderIndex == 0u ? 0.88f * Along : Span.Wither;
        const SorusProfile* Sorus = Span.Sorus != nullptr && (OrderIndex > 0u || Position > Span.Sorus->Start) ? Span.Sorus : nullptr;

        // ① Contracted fertile pinnae replace green ones
        if (OrderIndex == 0u && Contracted && Position >= Profile.Fertile.Start + 0.05f * Stream.NextSigned() && Position <= Profile.Fertile.Finish)
        {
            AppendFertilePinna(Start, Length * Profile.Fertile.Contraction, Stream);
            continue;
        }

        // ② Leaf tissue at the last order
        if (Ultimate)
        {
            const float      Spacing = Pitch * Order.DistalCrowding * std::pow(std::max(0.02f, 1.0f - Even), Order.DistalCrowding - 1.0f);
            SegmentPlacement Place {};
            Place.Basis      = Start;
            Place.Length     = Length;
            Place.HalfWidth  = 0.5f * (Tissue.Adnation > 0.0f ? std::min(Spacing, 0.95f * Length) : Length) * Tissue.Width * Site.Configuration.LeafWidth * Stream.NextBetween(0.94f, 1.06f);
            Place.FootHalf   = 0.52f * Spacing * Tissue.Adnation / std::max(0.45f, std::sin(Opening));
            Place.Acroscopic = -Side;
            Place.Crumple    = std::max(Crumple * Stream.NextBetween(0.6f, 1.5f), 0.9f * (1.0f - Release));
            Place.Wither     = Wither;
            Place.Pigment    = Pigment;
            Place.Sorus      = Sorus;
            if (Tissue.StalkLength > 0.0f)
            {
                AxisPosture     Bare  {};
                const float     Stalk = Tissue.StalkLength * Length;
                const AxisTrace Wire  = TraceAxis(Start, Stalk, 2u, Bare, Stream);
                AppendCosta(Site, Wire, 0.50f * Radius, 0.32f * Radius, Profile.RachisPigment, Blend(Profile.RachisPigment, Pigment, 0.35f), 3u, TissueOrgan);
                Place.Basis   = Wire.EvaluatePose(1.0f);
                Place.Length -= Stalk;
            }
            AppendSegment(Site, Leaf, Tissue, Place, Stream, TissueOrgan, FertileOrgan);
        }
        // ③ Further axes at every other order
        else
        {
            AxisPosture Posture {};
            Posture.Fall       = (Order.Droop * Site.Configuration.Arch * Stream.NextBetween(0.6f, 1.4f) + 60.0f * Crumple) * RadiansPerDegree;
            Posture.Onset      = 1.5f;
            Posture.Sweep      = Side * Order.Sweep * RadiansPerDegree;
            Posture.Wander     = (0.07f + 0.8f * Crumple) * Wildness;
            Posture.Unrolled   = Release < 0.96f ? 0.18f + 0.82f * Release : 2.0f;
            Posture.CoilRadius = 0.055f * Order.Length * Enlarged;
            const uint32_t  StepCount = Release < 0.96f ? 26u : Site.ResolveDivisions(Length, 4u, 30u, 3.2f * Tissue.Coarseness);
            const AxisTrace Axis      = TraceAxis(Start, Length, StepCount, Posture, Stream);
            const float     Foot      = Radius * (OrderIndex == 0u ? 0.40f : 0.48f);
            const Axis3D    Stem      = WitherToward(Leaf, Blend(Profile.RachisPigment, Pigment, 0.22f + 0.25f * static_cast<float>(OrderIndex)), Wither);
            AppendCosta(Site, Axis, Foot, 0.18f * Foot, Stem, Blend(Stem, Pigment, 0.7f), OrderIndex == 0u && Site.EdgeTarget < 0.004f ? 5u : 3u, TissueOrgan);

            LateralSpan Inner {};
            Inner.StartFraction  = Order.StalkShare;
            Inner.NaturalLength  = Order.Length * (1.0f - Order.StalkShare);
            Inner.FootRadius     = Foot;
            Inner.TipRadius      = 0.18f * Foot;
            Inner.Release        = Release;
            Inner.Wither         = Wither;
            Inner.BasiscopicSide = Side;
            Inner.Pigment        = Pigment;
            Inner.Sorus          = Sorus;
            GrowLaterals(Axis, Inner, OrderIndex + 1u, Stream.Derive(3u));
        }

        // ④ Wool in the axils
        for (uint32_t HairIndex = 0u; HairIndex < Profile.Indument.AxilCount && OrderIndex == 0u; ++HairIndex)
        {
            const Axis3D Direction = NormalizeAxis(Start.Heading * Stream.NextBetween(0.2f, 1.0f) - Start.Facing * Stream.NextBetween(0.2f, 1.1f) + Start.Sideways * (0.9f * Stream.NextSigned()), Start.Heading);
            AppendChaff(Site, Start.Origin - Start.Facing * (0.4f * Radius), Direction, Start.Facing, Profile.Indument.Length * Stream.NextBetween(0.3f, 0.7f), 0.0006f, Stream.NextSigned(), Profile.Indument.Pigment * Stream.NextBetween(0.8f, 1.3f), StalkOrgan);
        }
    }

    // ⑤ One segment continues the line of the axis
    if (OrderIndex == 0u && Contracted && Profile.Fertile.Finish >= 0.99f) return;
    SegmentPlacement Last {};
    Last.Basis     = Support.EvaluatePose(1.0f);
    Last.Length    = std::max(1.2f * Closing, Order.Length * Enlarged * Order.TerminalShare) * (OrderIndex == 0u && Unrolled < 1.0f ? 0.2f : 1.0f);
    Last.HalfWidth = 0.5f * Last.Length * (Tissue.Adnation > 0.0f ? 0.36f : 1.05f * Tissue.Width) * Site.Configuration.LeafWidth;
    Last.Crumple   = std::max(Crumple, 0.8f * (1.0f - Span.Release));
    Last.Wither    = OrderIndex == 0u ? 0.95f : Span.Wither;
    Last.Pigment   = Span.Pigment * 1.03f;
    AppendSegment(Site, Leaf, Tissue, Last, Random, TissueOrgan, FertileOrgan);
}

void FrondConstruction::AppendFertilePinna(const LeafBasis& Start, float Length, GrowthRandom& Random)
{
    const FertileProfile& Fertile = Profile.Fertile;
    const float           Grain   = Fertile.GrainRadius * std::sqrt(Leaf.Scale);
    AxisPosture           Posture {};
    Posture.Wander = 0.22f;
    Posture.Rise   = 0.30f;
    if (Length < 3.0f * Grain) return;

    if (Fertile.Form == FertileForm::Podded)
    {
        // 📝 The pinna margin rolls around the spores and is pinched between them, like a string of short pods
        const uint32_t  PodCount = std::max(3u, static_cast<uint32_t>(Length / (2.5f * Grain)));
        const uint32_t  RowCount = std::min(AxisTrace::Capacity - 1u, PodCount * Site.ResolveSegments(4u, 2u));
        const AxisTrace Axis     = TraceAxis(Start, Length, RowCount, Posture, Random);
        std::vector<TubeStation> Stations(Axis.PoseCount);
        for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
        {
            const float Fraction = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
            const float Pinch    = std::abs(std::sin(π * Fraction * static_cast<float>(PodCount)));
            Stations[PoseIndex]  = { Axis.Poses[PoseIndex].Origin, Grain * Blend(0.62f, 1.0f, Pinch) * Blend(1.0f, 0.55f, std::pow(Fraction, 5.0f)), Fertile.Pigment * (Blend(0.72f, 1.12f, Pinch) * Random.NextBetween(0.92f, 1.08f)) };
        }
        Site.ConstructTube(Stations, Site.ResolveSegments(8u, 4u), FertileOrgan);
        return;
    }

    const AxisTrace Axis = TraceAxis(Start, Length, Site.ResolveDivisions(Length, 4u, 20u, 3.0f), Posture, Random);
    AppendCosta(Site, Axis, 0.55f * Grain, 0.30f * Grain, Fertile.Pigment * 0.8f, Fertile.Pigment, 3u, FertileOrgan);
    if (Fertile.Form == FertileForm::Beaded)
    {
        const uint32_t BeadCount = std::max(2u, static_cast<uint32_t>(Length / (1.75f * Grain)));
        for (uint32_t BeadIndex = 0u; BeadIndex < BeadCount; ++BeadIndex)
        {
            const float     Fraction = (static_cast<float>(BeadIndex) + 0.5f) / static_cast<float>(BeadCount);
            const LeafBasis Pose     = Axis.EvaluatePose(Fraction);
            for (const float Flank : { -1.0f, 1.0f })
            {
                const float Size = Grain * Random.NextBetween(0.82f, 1.14f) * Blend(1.0f, 0.62f, Fraction * Fraction);
                AppendGrain(Site, Pose.Origin + Pose.Sideways * (Flank * 0.92f * Grain) + Pose.Facing * (0.30f * Grain * Random.NextSigned()), Pose.Heading, Size, 1.0f, Fertile.Pigment * Random.NextBetween(0.72f, 1.25f), FertileOrgan);
            }
        }
        return;
    }

    // 📝 Osmunda keeps no leaf tissue at all: branchlets are crusted with naked sporangia
    const float    Spread      = std::clamp(0.30f * Length, 3.0f * Grain, 0.017f * Leaf.Scale);
    const uint32_t BranchCount = Site.ResolveSegments(static_cast<uint32_t>(std::clamp(Length / (4.2f * Grain), 4.0f, 26.0f)), 3u);
    for (uint32_t BranchIndex = 0u; BranchIndex < 2u * BranchCount; ++BranchIndex)
    {
        const float     Fraction = (static_cast<float>(BranchIndex) + 0.5f) / static_cast<float>(2u * BranchCount);
        const float     Side     = (BranchIndex & 1u) == 0u ? 1.0f : -1.0f;
        const LeafBasis Pose     = Axis.EvaluatePose(0.06f + 0.94f * Fraction);
        const Axis3D    Outward  = NormalizeAxis(Pose.Sideways * (Side * 0.85f) + Pose.Heading * 0.62f + Pose.Facing * (0.35f * Random.NextSigned()), Pose.Heading);
        const float     Reach    = Spread * Blend(1.0f, 0.34f, Fraction * Fraction) * Random.NextBetween(0.7f, 1.15f);
        const uint32_t  RowCount = std::max(2u, static_cast<uint32_t>(Reach / (1.45f * Grain)));
        const Axis3D    Across   = SelectPerpendicular(Outward);
        for (uint32_t RowIndex = 0u; RowIndex < RowCount; ++RowIndex)
        {
            const float Along = (static_cast<float>(RowIndex) + 0.6f) / static_cast<float>(RowCount);
            for (uint32_t GrainIndex = 0u; GrainIndex < Site.ResolveSegments(3u, 1u); ++GrainIndex)
            {
                const Axis3D Around = RotateAround(Across, Outward, τ * (static_cast<float>(GrainIndex) / 3.0f) + 1.9f * static_cast<float>(RowIndex) + Random.NextUnit());
                const float  Size   = Grain * Random.NextBetween(0.72f, 1.18f) * (Site.Resolution < 0.9f ? 1.5f : 1.0f);
                AppendGrain(Site, Pose.Origin + Outward * (Reach * Along) + Around * (0.95f * Grain * Blend(1.1f, 0.5f, Along)), Around, std::min(Size, 0.49f * Site.EdgeTarget + 0.0006f), 1.0f, Fertile.Pigment * Random.NextBetween(0.62f, 1.34f), FertileOrgan);
            }
        }
    }
}

void FrondConstruction::AppendIndument(const AxisTrace& Rachis, float Radius, GrowthRandom Random)
{
    const IndumentProfile& Indument = Profile.Indument;
    const uint32_t         Count    = Site.ResolveSegments(Indument.Count, 0u);
    for (uint32_t ScaleIndex = 0u; ScaleIndex < Count; ++ScaleIndex)
    {
        // 📝 Young croziers are wrapped along their whole length; expanded fronds keep chaff near the foot
        const float     Along  = Unrolled < 1.0f ? Random.NextUnit() : Indument.Reach * std::pow(Random.NextUnit(), 1.7f);
        const LeafBasis Pose   = Rachis.EvaluatePose(Along);
        const Axis3D    Radial = RotateAround(Pose.Facing, Pose.Heading, τ * Random.NextUnit());
        const float     Local  = Radius * (1.0f + (Profile.StipeSwell - 1.0f) * std::exp(-Along / 0.045f)) * Blend(1.0f, 0.15f, Along) * 0.86f;
        const Axis3D    Lying  = NormalizeAxis(Radial * Random.NextBetween(0.25f, 0.95f) + Pose.Heading * Random.NextBetween(0.3f, 1.2f), Radial);
        AppendChaff(Site, Pose.Origin + Radial * Local, Lying, Radial, Indument.Length * Random.NextBetween(0.45f, 1.25f) * Blend(1.0f, 0.55f, Along), Indument.Width * Random.NextBetween(0.6f, 1.2f), 0.9f * Random.NextSigned(), Indument.Pigment * Random.NextBetween(0.68f, 1.36f), StalkOrgan);
    }
}

} // namespace

void FrondLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    if (Profile.Orders.empty()) return;

    const uint32_t    FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t    FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    FrondConstruction Frond(Site, Profile, Leaf);
    Frond.Construct(Random);
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PEDATE LAMINA
//------------------------------------------------------------------------------------------------------------------------

void PedateLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex  = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace    = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t TissueOrgan  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t FertileOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Leaf.ShootIndex);
    const uint32_t StalkOrgan   = Site.RegisterOrgan(OrganCategory::Petiole, Leaf.ShootIndex);
    const float    Wildness     = Site.Configuration.Variation;
    const float    Radius       = Profile.StipeRadius * std::sqrt(Leaf.Scale);
    const bool     Spored       = Random.NextChance(Profile.Sorus.Share * std::min(1.0f, Site.Configuration.Flowering));

    // ① Stipe
    AxisPosture Stance {};
    Stance.Fall   = 13.0f * RadiansPerDegree * Site.Configuration.Arch * Random.NextBetween(0.3f, 1.7f);
    Stance.Onset  = 2.2f;
    Stance.Rise   = 9.0f * RadiansPerDegree;
    Stance.Wander = 0.10f * Wildness;
    const float     StipeLength = std::max(0.06f, Random.SampleInterval(Profile.StipeLength)) * Leaf.Scale;
    const AxisTrace Stipe       = TraceAxis(Leaf.Basis, StipeLength, Site.ResolveDivisions(StipeLength, 8u, 40u, 4.0f), Stance, Random);
    std::vector<float>  Radii(Stipe.PoseCount);
    std::vector<Axis3D> Pigments(Stipe.PoseCount);
    for (uint32_t PoseIndex = 0u; PoseIndex < Stipe.PoseCount; ++PoseIndex)
    {
        const float s       = static_cast<float>(PoseIndex) / static_cast<float>(Stipe.PoseCount - 1u);
        Radii[PoseIndex]    = Radius * Blend(1.25f, 0.82f, s);
        Pigments[PoseIndex] = Blend(Profile.StipePigment * 0.8f, Profile.StipePigment * 1.6f, s);
    }
    Site.ConstructSectionedStem({ Stipe.Poses.data(), Stipe.PoseCount }, Radii, Pigments, { .GrooveDepth = 0.12f }, 7u, StalkOrgan);

    // ② Fan plane: level or slightly tipped, opening away from the crown centre
    const LeafBasis Top     = Stipe.EvaluatePose(1.0f);
    const float     Tilt    = Random.SampleInterval(Profile.Tilt) * RadiansPerDegree;
    const Axis3D    Outward = NormalizeAxis(Top.Heading * std::cos(Tilt) - Top.Facing * std::sin(Tilt), Top.Heading);
    const Axis3D    Across  = Top.Sideways;
    Axis3D          Upper   = NormalizeAxis(EvaluateCross(Outward, Across), SkywardAxis);
    if (Upper.Z < 0.0f) Upper = Upper * -1.0f;
    const float     ArmRadius = Profile.ArmRadius * Leaf.Scale;
    const auto      LocateArm = [&](float Side, float φ)
    {
        const Axis3D Radial = Outward * std::cos(φ) + Across * (Side * std::sin(φ));
        return Top.Origin + Outward * (-ArmRadius) + Radial * (ArmRadius * Blend(1.0f, 1.9f, φ * φ / (π * π))) - Upper * (0.10f * ArmRadius * φ * φ);
    };

    for (const float Side : { 1.0f, -1.0f })
    {
        // ③ Both arms of the horseshoe
        const float ArmTurn = Profile.ArmTurn * RadiansPerDegree * Random.NextBetween(0.90f, 1.08f);
        AxisTrace   Arm {};
        Arm.PoseCount = Site.ResolveDivisions(ArmRadius * ArmTurn, 8u, 30u, 1.6f);
        for (uint32_t PoseIndex = 0u; PoseIndex < Arm.PoseCount; ++PoseIndex)
        {
            const float φ    = ArmTurn * static_cast<float>(PoseIndex) / static_cast<float>(Arm.PoseCount - 1u);
            LeafBasis&  Pose = Arm.Poses[PoseIndex];
            Pose.Origin   = LocateArm(Side, φ);
            Pose.Heading  = NormalizeAxis(LocateArm(Side, φ + 0.02f) - LocateArm(Side, φ - 0.02f), Outward);
            Pose.Facing   = NormalizeAxis(RejectFrom(Upper, Pose.Heading), Upper);
            Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        }
        AppendCosta(Site, Arm, 0.80f * Radius, 0.42f * Radius, Profile.StipePigment * 1.5f, Profile.StipePigment * 2.0f, 6u, StalkOrgan);

        // ④ Pinnae radiate from the outer side of the arm and shorten with every step
        for (uint32_t PinnaIndex = 0u; PinnaIndex < Profile.PinnaCount; ++PinnaIndex)
        {
            GrowthRandom Stream = Random.Derive(32u + 2u * PinnaIndex + (Side > 0.0f ? 0u : 1u));
            const float  Rank   = static_cast<float>(PinnaIndex) / static_cast<float>(std::max(1u, Profile.PinnaCount - 1u));
            const float  φ      = Blend(0.14f, ArmTurn, std::pow(Rank, 0.94f));
            const Axis3D Radial = NormalizeAxis(Outward * std::cos(φ) + Across * (Side * std::sin(φ)), Outward);
            LeafBasis    Start  {};
            Start.Origin   = LocateArm(Side, φ);
            Start.Heading  = NormalizeAxis(Radial + Upper * Stream.NextBetween(0.02f, 0.16f) + Outward * 0.10f, Radial);
            Start.Facing   = NormalizeAxis(RejectFrom(Upper, Start.Heading), Upper);
            Start.Facing   = RotateAround(Start.Facing, Start.Heading, 0.14f * Stream.NextSigned() * Wildness);
            Start.Sideways = EvaluateCross(Start.Heading, Start.Facing);

            const float Length  = Profile.PinnaLength * Leaf.Scale * Blend(1.0f, Profile.LastShare, std::pow(Rank, 1.15f)) * Stream.NextBetween(0.92f, 1.08f);
            AxisPosture Posture {};
            Posture.Fall   = Profile.Droop * RadiansPerDegree * Site.Configuration.Arch * Stream.NextBetween(0.6f, 1.4f);
            Posture.Onset  = 1.6f;
            Posture.Sweep  = 0.10f * Stream.NextSigned();
            Posture.Wander = 0.07f * Wildness;
            const AxisTrace Axis = TraceAxis(Start, Length, Site.ResolveDivisions(Length, 6u, 40u, 3.0f), Posture, Stream);
            AppendCosta(Site, Axis, 0.42f * Radius, 0.14f * Radius, Profile.StipePigment * 1.8f, Profile.StipePigment * 3.0f, 4u, StalkOrgan);

            // ⑤ Pinnules overlap like shingles; the midvein of each runs along its lower margin
            const PinnationProfile& Order     = Profile.Pinnules;
            const uint32_t          PairCount = std::max(4u, static_cast<uint32_t>(static_cast<float>(Order.PairCount) * std::pow(Length / Profile.PinnaLength, 0.90f) + 0.5f));
            const Axis3D            Living    = Leaf.Pigment * Stream.NextBetween(0.94f, 1.06f);
            for (uint32_t LateralIndex = 0u; LateralIndex <= 2u * PairCount; ++LateralIndex)
            {
                const bool       Closing  = LateralIndex == 2u * PairCount;
                const float      Flank    = (LateralIndex & 1u) == 0u ? 1.0f : -1.0f;
                const float      Position = Closing ? 1.0f : (static_cast<float>(LateralIndex / 2u) + 0.4f + Order.Alternation * static_cast<float>(LateralIndex & 1u)) / static_cast<float>(PairCount);
                const float      Along    = 0.03f + 0.97f * Position;
                const float      Outline  = Closing ? 0.62f : EvaluateReach(Position, Order.FootShare, Order.WidestPosition, 1.0f, Order.TipShape, Order.TipPoint);
                const float      Opening  = Closing ? 0.0f : (Blend(Order.FootAngle, Order.TipAngle, Position) + 5.0f * Stream.NextSigned() * Wildness) * RadiansPerDegree;
                SegmentPlacement Place    {};
                Place.Basis      = FormulateLateralPose(Axis.EvaluatePose(std::min(1.0f, Along)), Flank, Opening, (Order.Lift + 5.0f * Stream.NextSigned() * Wildness) * RadiansPerDegree, (Order.Roll + 6.0f * Stream.NextSigned() * Wildness) * RadiansPerDegree, 0.3f * Radius);
                Place.Length     = Order.Length * std::sqrt(Leaf.Scale) * std::max(0.22f, Outline) * std::pow(Length / Profile.PinnaLength, 0.22f) * Stream.NextBetween(0.92f, 1.08f);
                Place.HalfWidth  = 0.5f * Place.Length * Profile.Segment.Width * Site.Configuration.LeafWidth;
                Place.Acroscopic = -Flank;
                Place.Wither     = 0.35f + 0.6f * Position;
                Place.Pigment    = Living * Stream.NextBetween(0.95f, 1.05f);
                Place.Sorus      = Spored ? &Profile.Sorus : nullptr;
                const float Stalk = Profile.Segment.StalkLength * Place.Length;
                if (Stalk > 0.0f)
                {
                    const AxisTrace Wire = TraceAxis(Place.Basis, Stalk, 2u, {}, Stream);
                    AppendCosta(Site, Wire, 0.16f * Radius, 0.13f * Radius, Profile.StipePigment * 2.0f, Profile.StipePigment * 3.0f, 3u, StalkOrgan);
                    Place.Basis = Wire.EvaluatePose(1.0f);
                }
                AppendSegment(Site, Leaf, Profile.Segment, Place, Stream, TissueOrgan, FertileOrgan);
            }
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      STRAP LAMINA
//------------------------------------------------------------------------------------------------------------------------

void StrapLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex  = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace    = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t TissueOrgan  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t FertileOrgan = Site.RegisterOrgan(OrganCategory::Fertile, Leaf.ShootIndex);
    const bool     Dead         = Leaf.Withering > 1.0f;
    const bool     Coiled       = Leaf.Age < UnrollingAge && !Dead;
    const float    Unrolled     = Coiled ? std::clamp(Blend(0.25f, 0.92f, Leaf.Age / UnrollingAge) + 0.12f * Random.NextSigned(), 0.2f, 0.94f) : 2.0f;
    const float    Length       = std::max(0.08f, Random.SampleInterval(Profile.Length)) * Leaf.Scale * (Coiled ? Blend(0.45f, 0.95f, Unrolled) : 1.0f);
    const float    HalfWidth    = 0.5f * Profile.Width * std::pow(Leaf.Scale, 0.8f) * Site.Configuration.LeafWidth * Random.NextBetween(0.88f, 1.10f) * (Dead ? 0.55f : 1.0f);
    const uint32_t WaveSeed     = Random.NextBits();
    const float    WavePhase    = 20.0f * Random.NextUnit();
    const bool     Spored       = !Coiled && !Dead && Leaf.Age > 0.3f && Random.NextChance(Profile.SporedShare * std::min(1.0f, Site.Configuration.Flowering));

    AxisPosture Posture {};
    Posture.Fall       = Random.SampleInterval(Profile.Arch) * Site.Configuration.Arch * RadiansPerDegree * (Coiled ? 0.15f : 1.0f);
    Posture.Onset      = Profile.ArchOnset;
    Posture.Twist      = 0.42f * Random.NextSigned() * Site.Configuration.Variation;
    Posture.Sweep      = 0.18f * Random.NextSigned() * Site.Configuration.Variation;
    Posture.Wander     = 0.14f * Site.Configuration.Variation;
    Posture.Unrolled   = Unrolled;
    Posture.CoilRadius = Profile.CoilRadius * std::sqrt(Leaf.Scale);
    const AxisTrace Midrib = TraceAxis(Leaf.Basis, Length, Coiled ? AxisTrace::Capacity - 1u : 72u, Posture, Random);

    // ① Keeled midrib, almost black toward its foot
    std::vector<float>  Radii(Midrib.PoseCount);
    std::vector<Axis3D> Pigments(Midrib.PoseCount);
    for (uint32_t PoseIndex = 0u; PoseIndex < Midrib.PoseCount; ++PoseIndex)
    {
        const float s       = static_cast<float>(PoseIndex) / static_cast<float>(Midrib.PoseCount - 1u);
        Radii[PoseIndex]    = Profile.MidribRadius * std::sqrt(Leaf.Scale) * Blend(1.0f, 0.12f, std::pow(s, 0.8f));
        Pigments[PoseIndex] = WitherToward(Leaf, Blend(Profile.MidribPigment, Leaf.Pigment * 0.8f, EvaluateRamp(0.55f, 1.0f, s)), 0.5f * s);
    }
    Site.ConstructSectionedStem({ Midrib.Poses.data(), Midrib.PoseCount }, Radii, Pigments, { .GrooveDepth = 0.10f, .Flatness = 1.18f }, Site.ResolveSegments(9u, 5u), Site.RegisterOrgan(OrganCategory::Petiole, Leaf.ShootIndex));

    // ② Blade: rows follow the parallel veins, columns resolve waves and the shallow trough
    const uint32_t RowCount    = std::max(24u, std::min(2u * Profile.VeinPairs, static_cast<uint32_t>(Length / (1.7f * Site.EdgeTarget))));
    const uint32_t Flank       = Site.ResolveDivisions(HalfWidth, 3u, 9u, 3.2f);
    const uint32_t ColumnCount = 2u * Flank + 1u;
    const auto     EvaluateHalfWidth = [&](float Along)
    {
        return HalfWidth * EvaluateReach(Along, Profile.FootWidth, Profile.WidestPosition, 1.25f, Profile.TipShape, 0.86f);
    };
    const auto Locate = [&](float Along, float Across, float Lift)
    {
        const LeafBasis Pose    = Midrib.EvaluatePose(Along);
        const float     Outward = std::abs(Across);
        const float     Width   = EvaluateHalfWidth(Along);
        const float     Turn    = Profile.WaveCount * Along + (Across > 0.0f ? 0.37f : 0.0f) + 0.55f * EvaluateWander(WavePhase + 3.0f * Along, WaveSeed);
        const float     Wave    = std::sin(τ * Turn) * (0.55f + 0.75f * EvaluateWander(WavePhase + 7.0f + 2.0f * Along + Across, WaveSeed + 1u));
        const float     Curl    = Coiled ? EvaluateRamp(Unrolled - 0.2f, Unrolled + 0.1f, Along) : 0.0f;
        const float     Trough  = Profile.Trough * RadiansPerDegree * Blend(1.7f, 0.45f, EvaluateRamp(0.0f, 0.75f, Along)) + 1.0f * Curl + (Dead ? 0.8f : 0.0f);
        const float     Height  = Width * (std::sin(Trough) * (Outward - 0.22f * Outward * Outward) + Profile.Undulation * Outward * Outward * Wave * (1.0f - Curl));
        return Pose.Origin + Pose.Sideways * (Width * Across * std::cos(Trough)) + Pose.Facing * (Height + Lift);
    };
    std::vector<uint32_t> Preceding(ColumnCount);
    std::vector<uint32_t> Present(ColumnCount);
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float Along = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const float Vein  = (RowIndex & 1u) != 0u ? 0.5f : -0.5f;
        for (uint32_t ColumnIndex = 0u; ColumnIndex < ColumnCount; ++ColumnIndex)
        {
            const float Across  = static_cast<float>(ColumnIndex) / static_cast<float>(Flank) - 1.0f;
            const float Outward = std::abs(Across);
            const float Slanted = std::min(1.0f, Along + 0.035f * Outward * (1.0f - Along) * std::min(1.0f, 12.0f * Along));
            const float Mottle  = 0.05f * EvaluateLatticeNoise({ 9.0f * Along, 2.4f * Across, 0.7f }, WaveSeed);
            Axis3D      Living  = Leaf.Pigment * (1.0f + 0.05f * Vein + Mottle + 0.06f * Outward);
            if (ColumnIndex == Flank) Living = Blend(Profile.MidribPigment * 2.0f, Living, EvaluateRamp(0.6f, 1.0f, Along));
            Present[ColumnIndex] = Site.AppendSheetVertex(Locate(Slanted, Across, Profile.VeinRelief * Vein * std::min(1.0f, 3.0f * Outward)), WitherToward(Leaf, Living, 0.95f * Along + 0.05f * Outward), { 0.5f + 0.5f * Across, Along }, TissueOrgan);
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex + 1u < ColumnCount && RowIndex > 0u; ++ColumnIndex)
        {
            Site.Foliage.AppendQuad(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Present[ColumnIndex + 1u], Present[ColumnIndex]);
        }
        Preceding.swap(Present);
    }

    // ③ Spore lines follow the veins from the midrib halfway to the margin
    const uint32_t LineCount = Spored ? RowCount / 2u : 0u;
    for (uint32_t LineIndex = 0u; LineIndex < 2u * LineCount; ++LineIndex)
    {
        const float  Along   = Blend(0.42f, 0.95f, (static_cast<float>(LineIndex / 2u) + 0.5f) / static_cast<float>(LineCount));
        const float  Flanking = (LineIndex & 1u) == 0u ? 1.0f : -1.0f;
        const float  Finish  = Random.NextBetween(0.48f, 0.68f);
        const float  Breadth = 0.26f * Length * 0.53f / static_cast<float>(LineCount);
        const Axis3D Ripe    = Profile.SporePigment * Random.NextBetween(0.8f, 1.2f);
        std::array<uint32_t, 4u> Corners {};
        for (uint32_t CornerIndex = 0u; CornerIndex < 4u; ++CornerIndex)
        {
            const float Share  = CornerIndex == 0u || CornerIndex == 3u ? 0.07f : Finish;
            const float Offset = (CornerIndex < 2u ? -Breadth : Breadth) / Length;
            Corners[CornerIndex] = Site.AppendSheetVertex(Locate(std::min(1.0f, Along + 0.035f * Share * (1.0f - Along) + Offset), Flanking * Share, -1.3f * Profile.VeinRelief), Ripe, { Share, Along }, FertileOrgan);
        }
        Site.Foliage.AppendQuad(Corners[0], Corners[1], Corners[2], Corners[3]);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
