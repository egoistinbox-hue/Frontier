/*============================================================================================================================================
                                                         COMPOUNDLEAFBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of palm fans, palm feathers, pinnate leaves and scale sprays

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/CompoundLeafBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafGeometry.h"

#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       FAN FROND
//------------------------------------------------------------------------------------------------------------------------

void FanFrond::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex  = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace    = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t SegmentCount = std::max(14u, static_cast<uint32_t>(static_cast<float>(Profile.SegmentCount) * std::min(1.0f, Resolution) + 0.5f));
    const uint32_t RowCount     = Resolution > 0.7f ? 7u : 4u;
    const float    Droop        = Profile.TipDroop * Random.NextBetween(0.7f, 1.3f) * RadiansPerDegree;

    LeafBasis Basis = FormulateBasis(Site);
    ConstructPetiole(Target, Site, Basis, std::max(0.3f, Random.SampleInterval(Profile.PetioleLength)) * Site.Scale, Profile.PetioleRadius, Profile.PetioleSag * RadiansPerDegree, Site.Pigment * 1.10f, Resolution > 0.7f ? 8u : 4u, Resolution > 0.7f ? 7u : 4u);

    // ① March along the costa once; every segment later reads the pose where it leaves the midrib
    constexpr uint32_t CostaSteps = 8u; // [cnt] - Poses along the midrib
    std::array<LeafBasis, CostaSteps + 1u> Costa {};
    Costa[0] = Basis;
    for (uint32_t StepIndex = 1u; StepIndex <= CostaSteps; ++StepIndex)
    {
        PitchBasis(Basis, Profile.CostaCurl * RadiansPerDegree / static_cast<float>(CostaSteps));
        Basis.Origin     = Basis.Origin + Basis.Heading * (Profile.CostaLength * Site.Scale / static_cast<float>(CostaSteps));
        Costa[StepIndex] = Basis;
    }

    // ② Pleated segments: joined to their neighbours near the costa, free and drooping toward the tips
    const float Spread = Profile.FanSpread * RadiansPerDegree;
    const float Pitch  = 2.0f * Spread / static_cast<float>(SegmentCount);
    for (uint32_t SegmentIndex = 0u; SegmentIndex < SegmentCount; ++SegmentIndex)
    {
        const float      Turn    = -Spread + (static_cast<float>(SegmentIndex) + 0.5f) * Pitch;
        const float      Along   = 0.5f + 0.5f * std::cos(Turn);
        const LeafBasis& Root    = Costa[static_cast<std::size_t>(Along * static_cast<float>(CostaSteps) + 0.5f)];
        const float      Extent  = Profile.SegmentLength * Site.Scale * Blend(0.62f, 1.0f, Along) * Random.NextBetween(0.90f, 1.06f);
        const Axis3D     Pigment = Site.Pigment * Random.NextBetween(0.86f, 1.12f);
        LeafBasis        Pose    {};
        Pose.Origin   = Root.Origin;
        Pose.Heading  = Root.Heading * std::cos(Turn) + Root.Sideways * std::sin(Turn);
        Pose.Facing   = Root.Facing;
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);

        std::array<uint32_t, 3u> Preceding {};
        const float Δv = 1.0f / static_cast<float>(RowCount);
        for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
        {
            const float Fraction  = static_cast<float>(RowIndex) * Δv;
            const float Fused     = Extent * std::min(Fraction, Profile.FusedShare) * std::tan(0.52f * Pitch);
            const float HalfWidth = std::max(0.0006f, Fused * std::pow(1.0f - EvaluateRamp(Profile.FusedShare, 1.02f, Fraction), 0.75f)) + 0.0012f * (1.0f - Fraction);
            const float Pleat     = 0.42f * HalfWidth;
            const std::array<uint32_t, 3u> Present
            {
                AppendLeafVertex(Target, Site, Pose.Origin - Pose.Sideways * HalfWidth + Pose.Facing * Pleat, Pigment, { 0.0f, Fraction }),
                AppendLeafVertex(Target, Site, Pose.Origin - Pose.Facing * Pleat, Pigment * 1.12f, { 0.5f, Fraction }),
                AppendLeafVertex(Target, Site, Pose.Origin + Pose.Sideways * HalfWidth + Pose.Facing * Pleat, Pigment, { 1.0f, Fraction }),
            };
            if (RowIndex > 0u)
            {
                Target.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
                Target.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
            }
            Preceding = Present;
            PitchBasis(Pose, Droop * Δv * 2.0f * EvaluateRamp(0.15f, 0.95f, Fraction));
            Pose.Origin = Pose.Origin + Pose.Heading * (Extent * Δv);
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     FEATHER FROND
//------------------------------------------------------------------------------------------------------------------------

void FeatherFrond::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t PairCount   = std::max(12u, static_cast<uint32_t>(static_cast<float>(Profile.LeafletPairs) * std::min(1.0f, Resolution) + 0.5f));
    const uint32_t RowCount    = Resolution > 0.7f ? 6u : 3u;
    const uint32_t RachisSteps = Resolution > 0.7f ? 30u : 14u;
    const float    Widening    = std::sqrt(static_cast<float>(Profile.LeafletPairs) / static_cast<float>(PairCount));
    const float    Petiole     = std::max(0.05f, Random.SampleInterval(Profile.PetioleLength)) * Site.Scale;
    const float    Rachis      = Profile.RachisLength * Site.Scale * Random.NextBetween(0.92f, 1.06f);
    const float    Sag         = Random.SampleInterval(Profile.RachisSag) * RadiansPerDegree;
    const float    Twist       = Profile.RachisTwist * Random.NextSigned();

    // ① One continuous stalk: petiole and rachis bend together, ever more toward the tip
    const uint32_t         StalkSteps = RachisSteps + (Resolution > 0.7f ? 8u : 3u);
    const float            Total      = Petiole + Rachis;
    std::vector<LeafBasis> Poses { FormulateBasis(Site) };
    std::vector<float>     Radii { 1.5f * Profile.PetioleRadius };
    for (uint32_t StepIndex = 1u; StepIndex <= StalkSteps; ++StepIndex)
    {
        const float Fraction = static_cast<float>(StepIndex) / static_cast<float>(StalkSteps);
        LeafBasis   Pose     = Poses.back();
        SagBasis(Pose, Sag * (0.35f + 1.3f * Fraction) / static_cast<float>(StalkSteps));
        Pose.Facing   = RotateAround(Pose.Facing, Pose.Heading, Twist / static_cast<float>(StalkSteps));
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        Pose.Origin   = Pose.Origin + Pose.Heading * (Total / static_cast<float>(StalkSteps));
        Poses.push_back(Pose);
        Radii.push_back(Profile.PetioleRadius * Blend(1.15f, 0.10f, std::pow(Fraction, 0.8f)));
    }
    AppendStalk(Target, Site, Poses, Radii, Blend(Site.Pigment, { 0.36f, 0.38f, 0.12f }, 0.45f), Resolution > 0.7f ? 8u : 4u);

    // ② Leaflets: folded ribbons that bend toward the ground, not toward the rachis, so hanging fronds stay believable
    const float FootShare = Petiole / Total;
    for (uint32_t PairIndex = 0u; PairIndex < PairCount; ++PairIndex)
    {
        const float     Fraction = (static_cast<float>(PairIndex) + 0.5f) / static_cast<float>(PairCount);
        const float     Outline  = Fraction < Profile.WidestPosition
            ? Blend(Profile.FootShare, 1.0f, EvaluateRamp(0.0f, Profile.WidestPosition, Fraction))
            : Blend(1.0f, Profile.TipShare, std::pow((Fraction - Profile.WidestPosition) / (1.0f - Profile.WidestPosition), 1.6f));
        const bool      Spine    = PairIndex < static_cast<uint32_t>(static_cast<float>(Profile.SpinePairs) * std::min(1.0f, Resolution));
        for (const float Side : { 1.0f, -1.0f })
        {
            const float     Row      = Saturate(FootShare + (1.0f - FootShare) * (Fraction + 0.25f * Random.NextSigned() / static_cast<float>(PairCount))) * static_cast<float>(StalkSteps);
            const uint32_t  Lower    = std::min(static_cast<uint32_t>(Row), StalkSteps - 1u);
            const LeafBasis Root     = Poses[Lower];
            const Axis3D    Foot     = Blend(Poses[Lower].Origin, Poses[Lower + 1u].Origin, Row - static_cast<float>(Lower));
            const float     Opening  = (Profile.LeafletAngle * Blend(1.15f, 0.48f, Fraction) + 5.0f * Random.NextSigned()) * RadiansPerDegree;
            const float     Plane    = Profile.PlaneSpread * Random.NextSigned() * RadiansPerDegree;
            const float     Length   = Profile.LeafletLength * Site.Scale * Outline * (Spine ? 0.22f : 1.0f) * Random.NextBetween(0.90f, 1.07f);
            const float     Width    = Profile.LeafletWidth * std::sqrt(Outline) * Widening * (Spine ? 0.22f : 1.0f);
            const Axis3D    Pigment  = Site.Pigment * Random.NextBetween(0.88f, 1.10f);
            LeafBasis       Pose     {};
            Pose.Origin   = Foot;
            Pose.Heading  = NormalizeAxis(Root.Heading * std::cos(Opening) + (Root.Sideways * (Side * std::cos(Plane)) + Root.Facing * (Profile.LeafletLift + std::sin(Plane))) * std::sin(Opening), Root.Heading);
            Pose.Facing   = NormalizeAxis(RejectFrom(Root.Facing, Pose.Heading), SelectPerpendicular(Pose.Heading));
            Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);

            const float              LeafletSag = Spine ? 0.0f : Profile.LeafletSag * Random.NextBetween(0.6f, 1.4f) * RadiansPerDegree;
            std::array<uint32_t, 3u> Preceding  {};
            for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
            {
                const float Share     = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
                const float HalfWidth = std::max(0.0006f, 0.5f * Width * Blend(0.55f, 1.0f, EvaluateRamp(0.0f, 0.25f, Share)) * std::pow(std::max(0.0f, 1.0f - std::pow(Share, 2.6f)), 0.7f));
                const float Fold      = 0.42f * HalfWidth;
                const std::array<uint32_t, 3u> Present
                {
                    AppendLeafVertex(Target, Site, Pose.Origin - Pose.Sideways * HalfWidth - Pose.Facing * Fold, Pigment, { 0.0f, Share }),
                    AppendLeafVertex(Target, Site, Pose.Origin + Pose.Facing * Fold, Pigment * 1.14f, { 0.5f, Share }),
                    AppendLeafVertex(Target, Site, Pose.Origin + Pose.Sideways * HalfWidth - Pose.Facing * Fold, Pigment, { 1.0f, Share }),
                };
                if (RowIndex > 0u)
                {
                    Target.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
                    Target.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
                }
                Preceding = Present;
                SagBasis(Pose, LeafletSag * (0.4f + 1.2f * Share) / static_cast<float>(RowCount));
                Pose.Origin = Pose.Origin + Pose.Heading * (Length / static_cast<float>(RowCount));
            }
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      PINNATE LEAF
//------------------------------------------------------------------------------------------------------------------------

void PinnateLeaf::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const float    Curl        = Random.SampleInterval(Profile.CurlAngle) * RadiansPerDegree;
    const float    Interval    = Profile.RachisLength * Site.Scale / static_cast<float>(Profile.PairCount);
    const float    Radius      = Profile.RachisRadius * std::sqrt(Site.Scale);

    LeafBasis              Basis = FormulateBasis(Site);
    std::vector<LeafBasis> Poses;
    ConstructPetiole(Target, Site, Basis, Profile.PetioleLength * Site.Scale, Radius, 0.15f, Site.Pigment * 1.15f, 1u);
    for (uint32_t PairIndex = 0u; PairIndex < Profile.PairCount; ++PairIndex)
    {
        Poses.push_back(Basis);
        const float Slimming = 1.0f - 0.55f * static_cast<float>(PairIndex + 1u) / static_cast<float>(Profile.PairCount);
        ConstructPetiole(Target, Site, Basis, Interval, Radius * Slimming, Curl / static_cast<float>(Profile.PairCount), Site.Pigment * 1.15f, 1u);
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);

    const auto PlaceLeaflet = [&](const LeafBasis& Pose, float Side, float Share, uint64_t Salt)
    {
        GrowthRandom Stream  = Random.Derive(Salt);
        const float  Opening = Side == 0.0f ? 0.0f : (Profile.LeafletAngle + 8.0f * Stream.NextSigned()) * RadiansPerDegree;
        LeafSite     Leaf    = Site;
        Leaf.Position = Pose.Origin;
        Leaf.Heading  = NormalizeAxis(Pose.Heading * std::cos(Opening) + Pose.Sideways * (Side * std::sin(Opening)) + Pose.Facing * (0.10f * Stream.NextSigned()), Pose.Heading);
        Leaf.Facing   = Pose.Facing;
        Leaf.Scale    = Site.Scale * Share * Stream.NextBetween(0.88f, 1.10f);
        Leaf.Pigment  = Site.Pigment * Stream.NextBetween(0.90f, 1.10f);
        Leaflet.ConstructLeaf(Leaf, Resolution, Stream, Target);
    };
    for (uint32_t PairIndex = 0u; PairIndex < Profile.PairCount; ++PairIndex)
    {
        const float Share = Blend(Profile.ProximalShare, 1.0f, EvaluateRamp(0.0f, 0.75f, static_cast<float>(PairIndex + 1u) / static_cast<float>(Profile.PairCount)));
        PlaceLeaflet(Poses[PairIndex],  1.0f, Share, 2u * PairIndex);
        PlaceLeaflet(Poses[PairIndex], -1.0f, Share, 2u * PairIndex + 1u);
    }
    PlaceLeaflet(Basis, 0.0f, 0.95f, 101u);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SCALE SPRAY
//------------------------------------------------------------------------------------------------------------------------

void ScaleSpray::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t SideCount   = std::max(5u, static_cast<uint32_t>(static_cast<float>(Profile.SideCount) * std::min(1.0f, Resolution) + 0.5f));
    const float    Thickening  = std::sqrt(static_cast<float>(Profile.SideCount) / static_cast<float>(SideCount));
    const float    Curl        = Random.SampleInterval(Profile.CurlAngle) * RadiansPerDegree;
    const float    HalfWidth   = 0.5f * Profile.AxisWidth * Thickening * std::sqrt(Site.Scale);

    // 📝 One scale-clad axis: a keeled ribbon whose width beats with every scale pair
    const auto ConstructAxis = [&](LeafBasis Pose, float Length, uint32_t ScaleCount, float Width, Axis3D Pigment)
    {
        std::array<uint32_t, 3u> Preceding {};
        for (uint32_t RowIndex = 0u; RowIndex <= ScaleCount; ++RowIndex)
        {
            const float Fraction = static_cast<float>(RowIndex) / static_cast<float>(ScaleCount);
            const float Beat     = Width * ((RowIndex & 1u) != 0u ? 1.0f : 0.72f) * Blend(1.0f, 0.35f, Fraction * Fraction);
            const Axis3D Shade   = Pigment * ((RowIndex & 1u) != 0u ? 1.10f : 0.86f);
            const std::array<uint32_t, 3u> Present
            {
                AppendLeafVertex(Target, Site, Pose.Origin - Pose.Sideways * Beat, Shade, { 0.0f, Fraction }),
                AppendLeafVertex(Target, Site, Pose.Origin + Pose.Facing * (0.45f * Beat), Shade * 1.08f, { 0.5f, Fraction }),
                AppendLeafVertex(Target, Site, Pose.Origin + Pose.Sideways * Beat, Shade, { 1.0f, Fraction }),
            };
            if (RowIndex > 0u)
            {
                Target.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
                Target.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
            }
            Preceding   = Present;
            Pose.Origin = Pose.Origin + Pose.Heading * (Length / static_cast<float>(ScaleCount));
        }
    };

    LeafBasis   Basis = FormulateBasis(Site);
    const float Step  = Profile.Length * Site.Scale / static_cast<float>(SideCount);
    for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
    {
        const float  Fraction = static_cast<float>(SideIndex) / static_cast<float>(SideCount);
        const float  Side     = (SideIndex & 1u) != 0u ? 1.0f : -1.0f;
        const float  Opening  = (Profile.SideAngle + 8.0f * Random.NextSigned()) * RadiansPerDegree;
        const float  Extent   = Profile.SideLength * Site.Scale * Blend(0.70f, 1.0f, EvaluateRamp(0.0f, 0.35f, Fraction)) * Blend(1.0f, 0.30f, EvaluateRamp(0.4f, 1.0f, Fraction)) * Random.NextBetween(0.8f, 1.15f);
        const Axis3D Pigment  = Site.Pigment * Random.NextBetween(0.86f, 1.14f);
        ConstructAxis(Basis, Step * 1.05f, 1u, HalfWidth, Site.Pigment * 0.92f);

        LeafBasis Lateral = Basis;
        Lateral.Heading   = NormalizeAxis(Basis.Heading * std::cos(Opening) + Basis.Sideways * (Side * std::sin(Opening)) - Basis.Facing * (0.10f + 0.10f * Random.NextUnit()), Basis.Heading);
        Lateral.Sideways  = EvaluateCross(Lateral.Heading, Lateral.Facing);
        ConstructAxis(Lateral, Extent, Resolution > 0.7f ? 3u : 2u, HalfWidth * 0.86f, Pigment);
        if (Resolution > 0.5f)
        {
            // 📝 Second order leaves the outer edge of each side axis, never the inner one
            for (uint32_t BranchIndex = 0u; BranchIndex < 2u; ++BranchIndex)
            {
                LeafBasis   Outer  = Lateral;
                const float Offset = Blend(0.30f, 0.62f, static_cast<float>(BranchIndex));
                Outer.Origin   = Lateral.Origin + Lateral.Heading * (Extent * Offset);
                Outer.Heading  = NormalizeAxis(Lateral.Heading * 0.80f - Lateral.Sideways * (Side * (BranchIndex == 0u ? -0.60f : 0.60f)), Lateral.Heading);
                Outer.Sideways = EvaluateCross(Outer.Heading, Outer.Facing);
                ConstructAxis(Outer, Extent * (0.46f - 0.14f * static_cast<float>(BranchIndex)), 1u, HalfWidth * 0.74f, Pigment * 1.05f);
            }
        }
        PitchBasis(Basis, Curl / static_cast<float>(SideCount));
        Basis.Origin = Basis.Origin + Basis.Heading * Step;
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

} // namespace Frontier::GeometrySpace::Arboreal
