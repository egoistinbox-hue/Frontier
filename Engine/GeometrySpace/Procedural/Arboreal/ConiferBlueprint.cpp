/*============================================================================================================================================
                                                            CONIFERBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of needle sprays, awl-clad cords and scaled cones from crown distance down to single needles

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/ConiferBlueprint.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Bend a pose toward the ground (positive) or the sky (negative); SagBasis alone covers only the first case.
void BendBasis(LeafBasis& Basis, float θ) noexcept
{
    if (θ >= 0.0f)
    {
        SagBasis(Basis, θ);
        return;
    }
    const Axis3D Before = Basis.Heading;
    Basis.Heading = SteerToward(Before, SkywardAxis, -θ);
    const Axis3D Hinge = EvaluateCross(Before, Basis.Heading);
    const float  Sine  = EvaluateLength(Hinge);
    if (Sine > 1.0e-6f) Basis.Facing = RotateAround(Basis.Facing, Hinge * (1.0f / Sine), std::asin(std::min(1.0f, Sine)));
    Basis.Facing   = NormalizeAxis(RejectFrom(Basis.Facing, Basis.Heading), SelectPerpendicular(Basis.Heading));
    Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
}

[[nodiscard]] LeafBasis BranchBasis(const LeafBasis& Support, float Opening, Axis3D Lateral) noexcept
{
    LeafBasis Basis = Support;
    Basis.Heading   = NormalizeAxis(Support.Heading * std::cos(Opening) + Lateral * std::sin(Opening), Lateral);
    Basis.Facing    = NormalizeAxis(RejectFrom(Support.Facing, Basis.Heading), SelectPerpendicular(Basis.Heading));
    Basis.Sideways  = EvaluateCross(Basis.Heading, Basis.Facing);
    return Basis;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      NEEDLE SPRAY
//------------------------------------------------------------------------------------------------------------------------

float NeedleSpray::EstimateLaminaArea() const noexcept
{
    const float ShootLength = Profile.Length + 1.3f * static_cast<float>(Profile.BranchletPairs) * Profile.BranchletLength;
    return 1.25f * ShootLength / Profile.NeedleSpacing * Profile.NeedleLength * Profile.NeedleWidth;
}

uint32_t NeedleSpray::EstimateTriangles() const noexcept
{
    const float ShootLength = Profile.Length + 1.3f * static_cast<float>(Profile.BranchletPairs) * Profile.BranchletLength;
    return static_cast<uint32_t>(4.6f * ShootLength / (Profile.NeedleSpacing * Profile.CrownStride)) + 8u;
}

void NeedleSpray::ConstructShoot(
    const LeafSite&  Site,
    const LeafBasis& Start,
    float            Length,
    float            Vigour,
    const Fineness&  Grade,
    GrowthRandom&    Random,
    PolygonSurface&  Target) const
{
    const uint32_t StepCount  = std::max(4u, static_cast<uint32_t>(Length / Grade.Stride + 0.5f));
    const float    Δs         = 1.0f / static_cast<float>(StepCount);
    const float    Curl       = Random.SampleInterval(Profile.CurlAngle) * RadiansPerDegree * Δs;
    const float    SideBend   = 0.26f * Random.NextSigned() * Δs;
    const float    HalfWidth  = 0.5f * Profile.NeedleWidth * Grade.Widening * std::sqrt(Site.Scale);
    const float    Radius     = Profile.ShootRadius * std::sqrt(Site.Scale);
    const uint32_t SideCount  = Grade.Macro > 0.5f ? 5u : 2u;
    const uint32_t RingStride = Grade.Macro > 0.5f ? 2u : std::max(1u, StepCount / 4u);
    const Axis3D   Bark       = HadamardMultiply(Site.Pigment, Profile.ShootTint);
    LeafBasis      Basis      = Start;
    uint32_t       Preceding  = VacantCorner;
    for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
    {
        const float s = static_cast<float>(StepIndex) * Δs;
        if (StepIndex % RingStride == 0u || StepIndex == StepCount)
        {
            const uint32_t Present = static_cast<uint32_t>(Target.Vertices.size());
            for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
            {
                const float θ = 0.5f * π + τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
                (void)AppendLeafVertex(Target, Site, Basis.Origin + (Basis.Facing * std::cos(θ) + Basis.Sideways * std::sin(θ)) * (Radius * Blend(1.25f, 0.55f, s)), Bark, { 0.5f, s });
            }
            for (uint32_t SideIndex = 0u; SideIndex < (SideCount == 2u ? 1u : SideCount) && Preceding != VacantCorner; ++SideIndex)
            {
                const uint32_t Successor = (SideIndex + 1u) % SideCount;
                Target.AppendQuad(Preceding + SideIndex, Preceding + Successor, Present + Successor, Present + SideIndex);
            }
            Preceding = Present;
        }

        // 📝 Every annual increment begins and ends with short needles, which scallops the outline of the spray
        const float Local     = s * static_cast<float>(Profile.IncrementCount) - std::floor(std::min(0.9999f, s) * static_cast<float>(Profile.IncrementCount));
        const float Increment = Blend(Profile.IncrementWaist, 1.0f, std::pow(std::max(0.0f, std::sin(π * std::clamp(Local, 0.0f, 1.0f))), 0.55f));
        const float Taper     = Blend(1.0f, 0.52f, EvaluateRamp(0.70f, 1.0f, s));
        for (uint32_t Half = 0u; Half < 2u && StepIndex < StepCount; ++Half)
        {
            const float  Side     = Half == 0u ? 1.0f : -1.0f;
            const float  Offset   = (Profile.OppositeEnabled ? 0.5f : (Half == 0u ? 0.25f : 0.75f)) + 0.10f * Random.NextSigned();
            const float  Opening  = (Profile.NeedleAngle * Blend(1.10f, 0.62f, s * s) + 5.0f * Random.NextSigned()) * RadiansPerDegree;
            const float  Lift     = (Profile.RankLift + 7.0f * Random.NextSigned()) * RadiansPerDegree;
            const float  Extent   = Profile.NeedleLength * Vigour * Increment * Taper * Random.NextBetween(0.88f, 1.08f);
            const Axis3D Lateral  = Basis.Sideways * (Side * std::cos(Lift)) + Basis.Facing * std::sin(Lift);
            const Axis3D Along    = Basis.Heading * std::cos(Opening) + Lateral * std::sin(Opening);
            const Axis3D Breadth  = NormalizeAxis(EvaluateCross(Along, Basis.Facing), Basis.Heading);
            const Axis3D Upper    = EvaluateCross(Breadth, Along);
            const Axis3D Foot     = Basis.Origin + Basis.Heading * (Length * Δs * Offset) + Lateral * (0.7f * Radius);
            const Axis3D Pigment  = Site.Pigment * Random.NextBetween(0.88f, 1.10f);
            const Axis3D Sag      = Upper * (-0.10f * Extent);
            if (Grade.Slender)
            {
                // 📝 Beyond a few metres neighbouring needles merge. One tooth stands on the whole pitch, so the feather keeps nearly its natural cover
                const Axis3D   Pitch  = Basis.Heading * (0.5f * Side * Length * Δs);
                const uint32_t First  = AppendLeafVertex(Target, Site, Foot + Pitch, Pigment * 0.94f, { 0.0f, s });
                const uint32_t Second = AppendLeafVertex(Target, Site, Foot - Pitch, Pigment * 0.90f, { 1.0f, s });
                const uint32_t Third  = AppendLeafVertex(Target, Site, Foot + Along * Extent + Sag, Pigment * 1.06f, { 0.5f, s });
                Target.AppendTriangle(First, Second, Third);
                continue;
            }
            if (Grade.Macro <= 0.5f)
            {
                const uint32_t First  = AppendLeafVertex(Target, Site, Foot, Pigment * 0.90f, { 0.5f, s });
                const uint32_t Second = AppendLeafVertex(Target, Site, Foot + Along * (0.36f * Extent) + Breadth * HalfWidth, Pigment, { 1.0f, s });
                const uint32_t Third  = AppendLeafVertex(Target, Site, Foot + Along * Extent + Sag, Pigment * 1.06f, { 0.5f, s });
                const uint32_t Fourth = AppendLeafVertex(Target, Site, Foot + Along * (0.36f * Extent) - Breadth * HalfWidth, Pigment, { 0.0f, s });
                Target.AppendTriangle(First, Second, Third);
                Target.AppendTriangle(First, Third, Fourth);
                continue;
            }

            // 📝 Macro needle: twisted narrow foot, parallel sides, abrupt point and a grooved midvein
            const std::array<std::array<float, 3u>, 4u> Rows {{ {{ 0.10f, 0.42f, 0.0f }}, {{ 0.24f, 0.96f, 0.02f }}, {{ 0.62f, 1.00f, 0.42f }}, {{ 0.90f, 0.66f, 0.84f }} }}; // [-] - Position, width, sag
            const float    Groove = Profile.Keel * Profile.NeedleWidth * std::sqrt(Site.Scale);
            const uint32_t First  = AppendLeafVertex(Target, Site, Foot, Pigment * 0.82f, { 0.5f, s });
            uint32_t       Before = 0u;
            for (std::size_t RowIndex = 0u; RowIndex < Rows.size(); ++RowIndex)
            {
                const Axis3D   Centre  = Foot + Along * (Rows[RowIndex][0] * Extent) + Sag * Rows[RowIndex][2];
                const float    Beam    = HalfWidth * Rows[RowIndex][1];
                const uint32_t Present = AppendLeafVertex(Target, Site, Centre - Breadth * Beam, Pigment, { 0.0f, Rows[RowIndex][0] });
                (void)AppendLeafVertex(Target, Site, Centre - Upper * Groove, Pigment * 1.16f, { 0.5f, Rows[RowIndex][0] });
                (void)AppendLeafVertex(Target, Site, Centre + Breadth * Beam, Pigment, { 1.0f, Rows[RowIndex][0] });
                for (uint32_t ColumnIndex = 0u; ColumnIndex < 2u; ++ColumnIndex)
                {
                    if (RowIndex == 0u) Target.AppendTriangle(First, Present + ColumnIndex + 1u, Present + ColumnIndex);
                    else                Target.AppendQuad(Before + ColumnIndex, Before + ColumnIndex + 1u, Present + ColumnIndex + 1u, Present + ColumnIndex);
                }
                Before = Present;
            }
            const uint32_t Point = AppendLeafVertex(Target, Site, Foot + Along * Extent + Sag, Pigment * 1.08f, { 0.5f, 1.0f });
            Target.AppendTriangle(Before, Before + 1u, Point);
            Target.AppendTriangle(Before + 1u, Before + 2u, Point);
        }

        BendBasis(Basis, Curl);
        Basis.Heading  = NormalizeAxis(RotateAround(Basis.Heading, Basis.Facing, SideBend), Basis.Heading);
        Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
        Basis.Origin   = Basis.Origin + Basis.Heading * (Length * Δs);
    }
}

void NeedleSpray::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    Fineness       Grade {};
    Grade.Macro    = Saturate((Resolution - 1.0f) / 1.5f);
    Grade.Slender  = Resolution < 0.80f;
    Grade.Stride   = Profile.NeedleSpacing * Blend(Profile.CrownStride, 1.0f, Grade.Macro) / (Grade.Slender ? std::clamp(1.30f * Resolution, 0.42f, 0.80f) : 1.0f);
    Grade.Widening = std::pow(Grade.Stride / Profile.NeedleSpacing, 0.74f);
    Grade.Stride  *= Blend(std::max(1.0f, Site.Scale), 1.0f, Grade.Macro); // 📝 A larger spray keeps its needle count, so crown cost depends on sprays alone

    const float     Length = Profile.Length * Site.Scale;
    const LeafBasis Basis  = FormulateBasis(Site);
    for (uint32_t BranchIndex = 0u; BranchIndex < 2u * Profile.BranchletPairs; ++BranchIndex)
    {
        // 📝 Side shoots leave in one plane and shorten toward the tip, so the spray itself is a flat triangle
        const float Side    = (BranchIndex & 1u) == 0u ? 1.0f : -1.0f;
        const float Along   = (static_cast<float>(BranchIndex / 2u) + (Profile.OppositeEnabled || Side > 0.0f ? 0.45f : 0.95f)) / (static_cast<float>(Profile.BranchletPairs) + 0.6f);
        const float Extent  = Profile.BranchletLength * Site.Scale * Blend(0.72f, 1.0f, EvaluateRamp(0.0f, 0.35f, Along)) * Blend(1.0f, 0.38f, EvaluateRamp(0.35f, 1.0f, Along)) * Random.NextBetween(0.78f, 1.14f);
        const float Opening = (Profile.BranchletAngle + 7.0f * Random.NextSigned()) * RadiansPerDegree;
        LeafBasis   Start   = Basis;
        BendBasis(Start, 0.5f * Profile.CurlAngle.Mean * RadiansPerDegree * Along);
        Start.Origin = Basis.Origin + Blend(Basis.Heading, Start.Heading, 0.5f) * (Length * Along);
        Start        = BranchBasis(Start, Opening, NormalizeAxis(Start.Sideways * Side + Start.Facing * (0.10f * Random.NextSigned()), Start.Sideways));
        ConstructShoot(Site, Start, Extent, Site.Scale * 0.90f, Grade, Random, Target);
    }
    ConstructShoot(Site, Basis, Length, Site.Scale, Grade, Random, Target);
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       CORD SPRAY
//------------------------------------------------------------------------------------------------------------------------

float CordSpray::EstimateLaminaArea() const noexcept
{
    const float CordLength = Profile.Length + static_cast<float>(Profile.BranchletCount) * Profile.BranchletLength * (0.75f + 0.35f * static_cast<float>(Profile.SecondaryCount));
    return CordLength * 2.0f * (Profile.CordRadius + 0.45f * Profile.LeafLength);
}

uint32_t CordSpray::EstimateTriangles() const noexcept
{
    const float CordLength = Profile.Length + 0.80f * static_cast<float>(Profile.BranchletCount) * Profile.BranchletLength;
    return static_cast<uint32_t>(4.0f * CordLength / (Profile.LeafSpacing * Profile.CrownStride)) + 8u + 2u * Profile.BranchletCount * Profile.SecondaryCount;
}

void CordSpray::ConstructBlade(
    const LeafSite&  Site,
    const LeafBasis& Start,
    float            Length,
    float            Vigour,
    float            Widening,
    GrowthRandom&    Random,
    PolygonSurface&  Target) const
{
    // 📝 From afar a cord is one tapering blade that bends toward the light. Many blades fill the billows of a crown that a few detailed cords would leave transparent
    const float    Breadth = Widening * (Profile.CordRadius * std::sqrt(Site.Scale) + std::sin(Profile.LeafSpread * RadiansPerDegree) * Profile.LeafLength * Vigour);
    const float    Rise    = -0.5f * Profile.Rise * RadiansPerDegree * Random.NextBetween(0.55f, 1.45f);
    const Axis3D   Pigment = Site.Pigment * Random.NextBetween(0.84f, 1.12f);
    LeafBasis      Basis   = Start;
    const uint32_t Foot    = AppendLeafVertex(Target, Site, Basis.Origin, Pigment * 0.78f, { 0.5f, 0.0f });
    BendBasis(Basis, Rise);
    const Axis3D   Middle  = Basis.Origin + Basis.Heading * (0.46f * Length);
    const uint32_t Left    = AppendLeafVertex(Target, Site, Middle - Basis.Sideways * Breadth, Pigment, { 0.0f, 0.46f });
    const uint32_t Right   = AppendLeafVertex(Target, Site, Middle + Basis.Sideways * Breadth, Pigment, { 1.0f, 0.46f });
    BendBasis(Basis, Rise);
    const uint32_t Tip     = AppendLeafVertex(Target, Site, Middle + Basis.Heading * (0.54f * Length), Pigment * 1.10f, { 0.5f, 1.0f });
    Target.AppendTriangle(Foot, Right, Left);
    Target.AppendTriangle(Left, Right, Tip);
}

void CordSpray::ConstructCord(
    const LeafSite&  Site,
    const LeafBasis& Start,
    float            Length,
    float            Resolution,
    float            Vigour,
    GrowthRandom&    Random,
    PolygonSurface&  Target) const
{
    const float Macro    = Saturate((Resolution - 1.0f) / 1.5f);
    const float Spread   = Profile.LeafSpread * RadiansPerDegree;
    const float Girth    = Profile.CordRadius * std::sqrt(Site.Scale);
    const float Rise     = -Profile.Rise * RadiansPerDegree * Random.NextBetween(0.55f, 1.45f);
    LeafBasis   Basis    = Start;
    if (Macro <= 0.5f)
    {
        // 📝 From crown distance the leaves only serrate the outline: a keeled ribbon whose width beats once per leaf group
        const float    Beat      = Profile.LeafSpacing * Profile.CrownStride / std::clamp(Resolution, 0.35f, 1.0f);
        const uint32_t RowCount  = std::max(3u, static_cast<uint32_t>(Length / Beat + 0.5f));
        const float    Breadth   = (Girth + std::sin(Spread) * Profile.LeafLength * Vigour) * 1.35f;
        std::array<uint32_t, 3u> Preceding {};
        for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
        {
            const float  s      = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
            const float  Width  = Breadth * ((RowIndex & 1u) != 0u ? 1.0f : 0.52f) * Blend(1.0f, 0.42f, s * s);
            const Axis3D Shade  = Site.Pigment * ((RowIndex & 1u) != 0u ? 1.10f : 0.80f);
            const std::array<uint32_t, 3u> Present
            {
                AppendLeafVertex(Target, Site, Basis.Origin - Basis.Sideways * Width, Shade, { 0.0f, s }),
                AppendLeafVertex(Target, Site, Basis.Origin + Basis.Facing * (0.75f * Width), Shade * 1.05f, { 0.5f, s }),
                AppendLeafVertex(Target, Site, Basis.Origin + Basis.Sideways * Width, Shade, { 1.0f, s }),
            };
            if (RowIndex > 0u)
            {
                Target.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
                Target.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
            }
            Preceding = Present;
            BendBasis(Basis, Rise / static_cast<float>(RowCount));
            Basis.Origin = Basis.Origin + Basis.Heading * (Length / static_cast<float>(RowCount));
        }
        return;
    }

    // 📝 Macro cord: a round shoot, every awl leaf fused to it at the foot and free at its keeled point
    const uint32_t LeafCount = std::max(4u, static_cast<uint32_t>(Length / Profile.LeafSpacing));
    const float    Advance   = Length / static_cast<float>(LeafCount);
    constexpr uint32_t SideCount = 6u;
    uint32_t       Preceding = VacantCorner;
    for (uint32_t LeafIndex = 0u; LeafIndex <= LeafCount; ++LeafIndex)
    {
        const float s = static_cast<float>(LeafIndex) / static_cast<float>(LeafCount);
        if (LeafIndex % 3u == 0u || LeafIndex == LeafCount)
        {
            const uint32_t Present = static_cast<uint32_t>(Target.Vertices.size());
            for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
            {
                const float θ = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
                (void)AppendLeafVertex(Target, Site, Basis.Origin + (Basis.Facing * std::cos(θ) + Basis.Sideways * std::sin(θ)) * (Girth * Blend(1.0f, 0.45f, s)), Site.Pigment * 0.86f, { 0.5f, s });
            }
            for (uint32_t SideIndex = 0u; SideIndex < SideCount && Preceding != VacantCorner; ++SideIndex)
            {
                const uint32_t Successor = (SideIndex + 1u) % SideCount;
                Target.AppendQuad(Preceding + SideIndex, Preceding + Successor, Present + Successor, Present + SideIndex);
            }
            Preceding = Present;
        }
        const float  Turn    = DivergenceAngle * static_cast<float>(LeafIndex);
        const Axis3D Radial  = Basis.Facing * std::cos(Turn) + Basis.Sideways * std::sin(Turn);
        const Axis3D Across  = EvaluateCross(Basis.Heading, Radial);
        const float  Extent  = Profile.LeafLength * Vigour * Blend(1.0f, 0.55f, s * s) * Random.NextBetween(0.86f, 1.12f);
        const float  Opening = Spread * Random.NextBetween(0.75f, 1.25f);
        const float  Beam    = 0.5f * Profile.LeafWidth * Vigour;
        const Axis3D Foot    = Basis.Origin + Radial * (0.80f * Girth);
        const Axis3D Belly   = Foot + Basis.Heading * (0.42f * Extent) + Radial * (0.30f * Extent * std::sin(Opening) + 0.35f * Beam);
        const Axis3D Point   = Foot + Basis.Heading * (Extent * std::cos(Opening)) + Radial * (Extent * std::sin(Opening));
        const Axis3D Pigment = Site.Pigment * Random.NextBetween(0.88f, 1.12f);
        const uint32_t Left   = AppendLeafVertex(Target, Site, Foot - Across * Beam, Pigment * 0.80f, { 0.0f, 0.0f });
        const uint32_t Ridge  = AppendLeafVertex(Target, Site, Belly + Radial * (0.35f * Beam), Pigment * 1.10f, { 0.5f, 0.5f });
        const uint32_t Right  = AppendLeafVertex(Target, Site, Foot + Across * Beam, Pigment * 0.80f, { 1.0f, 0.0f });
        const uint32_t WestBelly = AppendLeafVertex(Target, Site, Belly - Across * (0.78f * Beam), Pigment, { 0.0f, 0.5f });
        const uint32_t EastBelly = AppendLeafVertex(Target, Site, Belly + Across * (0.78f * Beam), Pigment, { 1.0f, 0.5f });
        const uint32_t Tip    = AppendLeafVertex(Target, Site, Point, Pigment * 1.18f, { 0.5f, 1.0f });
        Target.AppendTriangle(Left, Right, Ridge);
        Target.AppendTriangle(Left, Ridge, WestBelly);
        Target.AppendTriangle(Right, EastBelly, Ridge);
        Target.AppendTriangle(WestBelly, Ridge, Tip);
        Target.AppendTriangle(Ridge, EastBelly, Tip);
        BendBasis(Basis, Rise / static_cast<float>(LeafCount));
        Basis.Origin = Basis.Origin + Basis.Heading * Advance;
    }
}

void CordSpray::ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const float    Length      = Profile.Length * Site.Scale;
    const LeafBasis Basis      = FormulateBasis(Site);
    const bool      Slender    = Resolution < 0.80f;
    const auto      AppendCord = [&](const LeafBasis& Pose, float Extent, float Vigour, bool Detailed)
    {
        if (Detailed && !Slender) ConstructCord(Site, Pose, Extent, Resolution, Vigour, Random, Target);
        else                      ConstructBlade(Site, Pose, Extent, Vigour, Slender ? 2.9f : 1.6f, Random, Target);
    };
    AppendCord(Basis, Length, Site.Scale, true);

    const uint32_t Branchlets = std::max(3u, Profile.BranchletCount);
    for (uint32_t BranchIndex = 0u; BranchIndex < Branchlets; ++BranchIndex)
    {
        const float Along  = (static_cast<float>(BranchIndex) + 0.5f) / static_cast<float>(Branchlets);
        LeafBasis   Start  = Basis;
        BendBasis(Start, -0.5f * Profile.Rise * RadiansPerDegree * Along);
        Start.Origin = Basis.Origin + Blend(Basis.Heading, Start.Heading, 0.5f) * (Length * Along);
        const float  Turn    = Profile.PlanarEnabled ? ((BranchIndex & 1u) != 0u ? π : 0.0f) + 0.5f * π + 0.35f * Random.NextSigned() : DivergenceAngle * static_cast<float>(BranchIndex) + 0.4f * Random.NextSigned();
        const Axis3D Lateral = Start.Facing * std::cos(Turn) + Start.Sideways * std::sin(Turn);
        const float  Extent  = Profile.BranchletLength * Site.Scale * Blend(0.70f, 1.0f, EvaluateRamp(0.0f, 0.4f, Along)) * Blend(1.0f, 0.42f, EvaluateRamp(0.45f, 1.0f, Along)) * Random.NextBetween(0.72f, 1.18f);
        const LeafBasis Lateralized = BranchBasis(Start, (Profile.BranchletAngle + 9.0f * Random.NextSigned()) * RadiansPerDegree, Lateral);
        AppendCord(Lateralized, Extent, 0.88f * Site.Scale, true);

        for (uint32_t SecondaryIndex = 0u; SecondaryIndex < Profile.SecondaryCount; ++SecondaryIndex)
        {
            const float  Position = Blend(0.22f, 0.70f, (static_cast<float>(SecondaryIndex) + Random.NextUnit()) / static_cast<float>(Profile.SecondaryCount));
            LeafBasis    Outer    = Lateralized;
            BendBasis(Outer, -0.6f * Profile.Rise * RadiansPerDegree * Position);
            Outer.Origin = Lateralized.Origin + Blend(Lateralized.Heading, Outer.Heading, 0.5f) * (Extent * Position);
            const float  Bearing  = τ * Random.NextUnit();
            const Axis3D Aside    = Outer.Facing * std::cos(Bearing) + Outer.Sideways * std::sin(Bearing);
            AppendCord(BranchBasis(Outer, 0.9f * Profile.BranchletAngle * RadiansPerDegree, Aside), Extent * (0.52f - 0.24f * Position), 0.78f * Site.Scale, Resolution > 1.4f);
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SCALED CONE
//------------------------------------------------------------------------------------------------------------------------

uint32_t ScaledCone::ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const uint32_t ConeCount   = Random.SampleCount(Profile.ClusterCount, 1u);
    const uint32_t RimCount    = Resolution > 1.4f ? 16u : (Resolution > 0.7f ? 6u : 4u);
    const uint32_t FirstRing   = Resolution > 1.4f ? 0u : 1u; // 📝 The hidden flank of a shield is only modelled for macro shots
    const LeafBasis Bearing    = FormulateBasis(Site);
    for (uint32_t ConeIndex = 0u; ConeIndex < ConeCount; ++ConeIndex)
    {
        // ① Stalk, bending until the cone hangs or stands as its weight demands
        LeafBasis Pose = Bearing;
        if (ConeCount > 1u)
        {
            const float Turn = DivergenceAngle * static_cast<float>(ConeIndex) + Random.NextUnit();
            Pose = BranchBasis(Bearing, 0.75f, Bearing.Facing * std::cos(Turn) + Bearing.Sideways * std::sin(Turn));
        }
        const float StalkLength = std::max(0.002f, Random.SampleInterval(Profile.StalkLength)) * Site.Scale;
        std::array<LeafBasis, 6u> Poses {};
        std::array<float, 6u>     Radii {};
        for (uint32_t PoseIndex = 0u; PoseIndex < 6u; ++PoseIndex)
        {
            Poses[PoseIndex] = Pose;
            Radii[PoseIndex] = Profile.StalkRadius * Site.Scale * Blend(0.85f, 1.35f, static_cast<float>(PoseIndex) / 5.0f);
            BendBasis(Pose, 0.16f);
            Pose.Origin = Pose.Origin + Pose.Heading * (StalkLength / 5.0f);
        }
        AppendStalk(Target, Site, Poses, Radii, Profile.StalkPigment, Resolution > 0.7f ? 6u : 4u);

        // ② Shields. Each is lofted from the hidden stalk over its flank to a furrowed, pointed face
        const LeafBasis Seat     = Poses.back();
        const bool      Ripe     = Random.NextChance(Profile.RipeShare);
        const float     Length   = Profile.Length * Site.Scale * Random.NextBetween(0.86f, 1.10f);
        const float     Radius   = 0.5f * Profile.Width * Site.Scale * Random.NextBetween(0.90f, 1.08f);
        const float     Gape     = Ripe ? Profile.Gape * Random.NextBetween(0.8f, 1.3f) : 0.05f;
        const Axis3D    Skin     = (Ripe ? Profile.RipePigment : Profile.Pigment) * Random.NextBetween(0.88f, 1.12f);
        const Axis3D    Centre   = Seat.Origin + Seat.Heading * (0.5f * Length);
        const float     PatchArea = 4.0f * π * Radius * std::max(Radius, 0.5f * Length) / static_cast<float>(Profile.ScaleCount);
        for (uint32_t ScaleIndex = 0u; ScaleIndex < Profile.ScaleCount; ++ScaleIndex)
        {
            const uint32_t Rank    = Profile.DecussateEnabled ? ScaleIndex / 2u : ScaleIndex;
            const uint32_t Ranks   = Profile.DecussateEnabled ? (Profile.ScaleCount + 1u) / 2u : Profile.ScaleCount;
            const float    Climb   = 1.0f - 2.0f * (static_cast<float>(Rank) + 0.5f) / static_cast<float>(Ranks);
            const float    Turn    = Profile.DecussateEnabled ? 0.5f * π * static_cast<float>(Rank & 1u) + π * static_cast<float>(ScaleIndex & 1u) : DivergenceAngle * static_cast<float>(ScaleIndex);
            const float    Planar  = std::sqrt(std::max(0.0f, 1.0f - Climb * Climb));
            const Axis3D   Radial  = Seat.Facing * std::cos(Turn) + Seat.Sideways * std::sin(Turn);
            const Axis3D   Outward = NormalizeAxis(Radial * (Planar / Radius) - Seat.Heading * (Climb / (0.5f * Length)), Radial);
            const Axis3D   Surface = Centre + Radial * (Radius * Planar) - Seat.Heading * (0.5f * Length * Climb);
            const Axis3D   Across  = NormalizeAxis(EvaluateCross(Seat.Heading, Outward), Seat.Sideways);
            const Axis3D   Upright = EvaluateCross(Outward, Across);
            const float    Beam    = std::sqrt(PatchArea) * (Profile.DecussateEnabled ? 0.86f : 0.70f) * Blend(0.62f, 1.0f, std::sqrt(Planar)) * (1.0f - Gape);
            const float    Rise    = std::sqrt(PatchArea) * (Profile.DecussateEnabled ? 0.44f : 0.52f) * (1.0f - Gape);
            const Axis3D   Tone    = Skin * Random.NextBetween(0.86f, 1.12f);
            const uint32_t First   = static_cast<uint32_t>(Target.Vertices.size());
            for (uint32_t RingIndex = FirstRing; RingIndex < 3u; ++RingIndex)
            {
                // 📝 Ring 0 hides inside the cone, ring 1 is the rim of the shield, ring 2 its raised face
                const float Extent = RingIndex == 0u ? 0.36f : (RingIndex == 1u ? 1.0f : 0.70f);
                const float Depth  = RingIndex == 0u ? -0.62f * Radius : (RingIndex == 1u ? -0.05f * Radius : 0.10f * Radius);
                for (uint32_t RimIndex = 0u; RimIndex < RimCount; ++RimIndex)
                {
                    const float  θ       = τ * static_cast<float>(RimIndex) / static_cast<float>(RimCount);
                    const float  Rhombic = 1.0f / std::pow(std::pow(std::abs(std::cos(θ)), 1.45f) + std::pow(std::abs(std::sin(θ)), 1.45f), 1.0f / 1.45f);
                    const float  Notch   = RingIndex == 2u ? Profile.Furrow * Rise * std::exp(-std::pow(std::sin(θ) * 2.6f, 2.0f)) : 0.0f;
                    const Axis3D Point   = Surface + (Across * (std::cos(θ) * Beam) + Upright * (std::sin(θ) * Rise)) * (Extent * Rhombic) + Outward * (Depth - Notch);
                    (void)AppendLeafVertex(Target, Site, Point, RingIndex == 0u ? Profile.SeamPigment : (RingIndex == 1u ? Blend(Tone, Profile.SeamPigment, 0.35f) : Tone * 1.10f), { 0.5f, 0.5f });
                }
            }
            const uint32_t Point = AppendLeafVertex(Target, Site, Surface + Outward * (0.06f * Radius) - Seat.Heading * (0.06f * Rise), Tone * 0.72f, { 0.5f, 0.5f });
            for (uint32_t RimIndex = 0u; RimIndex < RimCount; ++RimIndex)
            {
                const uint32_t Successor = (RimIndex + 1u) % RimCount;
                const uint32_t Face      = First + (2u - FirstRing) * RimCount;
                for (uint32_t Lower = First; Lower < Face; Lower += RimCount) Target.AppendQuad(Lower + RimIndex, Lower + Successor, Lower + RimCount + Successor, Lower + RimCount + RimIndex);
                Target.AppendTriangle(Face + RimIndex, Face + Successor, Point);
            }
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
    return ConeCount;
}

} // namespace Frontier::GeometrySpace::Arboreal
