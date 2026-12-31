/*============================================================================================================================================
                                                             FRUITBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of single fruits, hanging bunches, bracts and packed fruit heads

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/FruitBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafGeometry.h"

#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Model one closed fruit hanging from Stalk along Direction. Its resolution follows its size, so berries stay cheap.
void ConstructFruit(PolygonSurface& Target, const LeafSite& Site, const FruitBody& Body, Axis3D Stalk, Axis3D Direction, float Radius, float Resolution, GrowthRandom& Random)
{
    const float    Fineness  = Resolution > 0.7f ? 1.0f : 0.6f;
    const float    Desired   = Radius < 0.009f ? 6.0f : (Radius < 0.018f ? 9.0f : (Radius < 0.06f ? 16.0f : 24.0f));
    const uint32_t Meridians = std::max(5u, static_cast<uint32_t>(Desired * Fineness + 0.5f));
    const uint32_t Parallels = std::max(4u, static_cast<uint32_t>(Desired * Fineness * std::clamp(0.62f * std::sqrt(Body.Elongation), 0.62f, 1.4f) + 0.5f));
    const float    Extent    = Radius * Body.Elongation;
    const Axis3D   Across    = SelectPerpendicular(Direction);
    const Axis3D   Aside     = EvaluateCross(Direction, Across);
    const Axis3D   Centre    = Stalk + Direction * (0.96f * Extent);
    const float    Ripeness  = Random.NextChance(Body.RipeShare) ? Random.NextBetween(0.75f, 1.0f) : Random.NextBetween(0.0f, 0.35f);
    const Axis3D   Skin      = Blend(Body.Pigment, Body.RipePigment, Ripeness) * Random.NextBetween(0.86f, 1.14f);
    const uint32_t Seed      = Random.NextBits();
    const float    Turn      = Random.NextUnit() * τ;

    const uint32_t Crown = AppendLeafVertex(Target, Site, Centre - Direction * Extent, Body.CalyxPigment, { 0.5f, 0.0f });
    uint32_t       Ring  = 0u;
    for (uint32_t RowIndex = 1u; RowIndex < Parallels; ++RowIndex)
    {
        const float    Share   = static_cast<float>(RowIndex) / static_cast<float>(Parallels);
        const float    Along   = -std::cos(π * Share);
        const float    Breadth = std::sin(π * Share) * (1.0f - Body.Taper * Along);
        const uint32_t Present = static_cast<uint32_t>(Target.Vertices.size());
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Meridians; ++ColumnIndex)
        {
            const float  θ       = Turn + τ * static_cast<float>(ColumnIndex) / static_cast<float>(Meridians);
            const float  Ridge   = 1.0f + Body.Ridges * (std::pow(0.5f + 0.5f * std::cos(3.0f * θ), 2.0f) - 0.4f);
            const bool   Raised  = ((RowIndex + ColumnIndex) & 1u) != 0u;
            const float  Relief  = 1.0f + Body.ScaleRelief * (Raised ? 1.0f : -1.0f);
            const Axis3D Outward = Across * std::cos(θ) + Aside * std::sin(θ);
            const float  Lump    = Radius > 0.018f ? 1.0f + 0.05f * EvaluateLatticeNoise(Outward * 1.6f + Direction * (1.6f * Along), Seed) : 1.0f;
            const Axis3D Tint    = Blend(Body.CalyxPigment, Skin, EvaluateRamp(0.10f, 0.24f, Share)) * (Body.ScaleRelief > 0.0f && !Raised ? 0.62f : 1.0f);
            (void)AppendLeafVertex(Target, Site, Centre + Direction * (Along * Extent) + Outward * (Radius * Breadth * Ridge * Relief * Lump), Tint, { θ / τ, Share });
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Meridians; ++ColumnIndex)
        {
            const uint32_t Successor = (ColumnIndex + 1u) % Meridians;
            if (RowIndex == 1u) Target.AppendTriangle(Crown, Present + Successor, Present + ColumnIndex);
            else                Target.AppendQuad(Ring + ColumnIndex, Ring + Successor, Present + Successor, Present + ColumnIndex);
        }
        Ring = Present;
    }
    const uint32_t Tip = AppendLeafVertex(Target, Site, Centre + Direction * Extent, Skin * 0.8f, { 0.5f, 1.0f });
    for (uint32_t ColumnIndex = 0u; ColumnIndex < Meridians; ++ColumnIndex)
    {
        Target.AppendTriangle(Ring + ColumnIndex, Ring + (ColumnIndex + 1u) % Meridians, Tip);
    }
}

// Trace a stalk that bends toward the ground by Sag in total.
[[nodiscard]] std::vector<LeafBasis> TraceStalk(LeafBasis Basis, float Length, float Sag, uint32_t StepCount)
{
    std::vector<LeafBasis> Poses { Basis };
    for (uint32_t StepIndex = 0u; StepIndex < StepCount; ++StepIndex)
    {
        SagBasis(Basis, Sag / static_cast<float>(StepCount));
        Basis.Origin = Basis.Origin + Basis.Heading * (Length / static_cast<float>(StepCount));
        Poses.push_back(Basis);
    }
    return Poses;
}

[[nodiscard]] std::vector<float> TaperRadii(std::size_t Count, float Start, float Finish)
{
    std::vector<float> Radii(Count);
    for (std::size_t Index = 0u; Index < Count; ++Index) Radii[Index] = Blend(Start, Finish, static_cast<float>(Index) / static_cast<float>(Count - 1u));
    return Radii;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     INFRUCTESCENCE
//------------------------------------------------------------------------------------------------------------------------

uint32_t Infructescence::ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const float    Peduncle    = std::max(0.005f, Random.SampleInterval(Profile.PeduncleLength)) * Site.Scale;
    const float    Axis        = Profile.AxisLength * Site.Scale;
    const uint32_t StepCount   = Resolution > 0.7f ? 14u : 7u;
    const uint32_t BranchCount = std::max(1u, static_cast<uint32_t>(static_cast<float>(Profile.BranchCount) * std::sqrt(std::min(1.0f, Resolution)) + 0.5f));
    const float    BareShare   = Peduncle / std::max(1.0e-4f, Peduncle + Axis);

    // ① Stalk and flowering axis
    const std::vector<LeafBasis> Poses = TraceStalk(FormulateBasis(Site), Peduncle + Axis, Profile.PeduncleSag * RadiansPerDegree, StepCount);
    AppendStalk(Target, Site, Poses, TaperRadii(Poses.size(), 1.2f * Profile.PeduncleRadius, 0.45f * Profile.PeduncleRadius), Profile.StalkPigment, Resolution > 0.7f ? 7u : 4u);

    // ② Woody bract: half a canoe hanging above the bunch
    if (Profile.BractLength > 0.0f)
    {
        constexpr uint32_t Rows    = 12u; // [cnt] - Along the bract
        constexpr uint32_t Columns = 6u;  // [cnt] - Across the bract
        LeafBasis Bract = Poses.front();
        uint32_t  Before = 0u;
        for (uint32_t RowIndex = 0u; RowIndex <= Rows; ++RowIndex)
        {
            const float    Share   = static_cast<float>(RowIndex) / static_cast<float>(Rows);
            const float    Beam    = 0.105f * Profile.BractLength * std::pow(std::sin(π * Blend(0.06f, 0.985f, Share)), 0.75f);
            const uint32_t Present = static_cast<uint32_t>(Target.Vertices.size());
            for (uint32_t ColumnIndex = 0u; ColumnIndex <= Columns; ++ColumnIndex)
            {
                const float Across = 2.0f * static_cast<float>(ColumnIndex) / static_cast<float>(Columns) - 1.0f;
                (void)AppendLeafVertex(Target, Site, Bract.Origin + Bract.Sideways * (Beam * std::sin(1.25f * Across)) + Bract.Facing * (Profile.PeduncleRadius + Beam * std::cos(1.25f * Across)), Profile.BractPigment * (1.0f - 0.25f * std::abs(Across)), { 0.5f + 0.5f * Across, Share });
            }
            for (uint32_t ColumnIndex = 0u; ColumnIndex < Columns && RowIndex > 0u; ++ColumnIndex)
            {
                Target.AppendQuad(Before + ColumnIndex, Before + ColumnIndex + 1u, Present + ColumnIndex + 1u, Present + ColumnIndex);
            }
            Before = Present;
            SagBasis(Bract, 0.35f * Profile.PeduncleSag * RadiansPerDegree / static_cast<float>(Rows));
            Bract.Origin = Bract.Origin + Bract.Heading * (Profile.BractLength * Site.Scale / static_cast<float>(Rows));
        }
    }

    // ③ Branches and their fruits
    uint32_t FruitCount = 0u;
    for (uint32_t BranchIndex = 0u; BranchIndex < BranchCount; ++BranchIndex)
    {
        const float     Fraction = (static_cast<float>(BranchIndex) + 0.5f) / static_cast<float>(BranchCount);
        const float     Row      = (BareShare + (1.0f - BareShare) * Fraction) * static_cast<float>(StepCount);
        const uint32_t  Lower    = std::min(static_cast<uint32_t>(Row), StepCount - 1u);
        LeafBasis       Pose     = Poses[Lower];
        const float     Azimuth  = DivergenceAngle * static_cast<float>(BranchIndex) + 0.4f * Random.NextSigned();
        const float     Opening  = Profile.BranchAngle * Blend(1.15f, 0.55f, Fraction) * RadiansPerDegree;
        const Axis3D    Radial   = Pose.Facing * std::cos(Azimuth) + Pose.Sideways * std::sin(Azimuth);
        const float     Length   = Profile.BranchLength * Site.Scale * Blend(1.0f, 0.62f, Fraction) * Random.NextBetween(0.80f, 1.12f);
        Pose.Origin   = Blend(Poses[Lower].Origin, Poses[Lower + 1u].Origin, Row - static_cast<float>(Lower));
        Pose.Heading  = NormalizeAxis(Pose.Heading * std::cos(Opening) + Radial * std::sin(Opening), Pose.Heading);
        Pose.Facing   = NormalizeAxis(RejectFrom(Radial, Pose.Heading), SelectPerpendicular(Pose.Heading));
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);

        const uint32_t               BranchSteps = Resolution > 0.7f ? 8u : 4u;
        const std::vector<LeafBasis> Branch      = TraceStalk(Pose, Length, Profile.BranchSag * Random.NextBetween(0.8f, 1.2f) * RadiansPerDegree, BranchSteps);
        AppendStalk(Target, Site, Branch, TaperRadii(Branch.size(), Profile.BranchRadius, 0.5f * Profile.BranchRadius), Profile.StalkPigment, 3u);

        const uint32_t Fruits = std::max(1u, static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Profile.FruitsPerBranch, 1u)) * std::sqrt(std::min(1.0f, Resolution)) + 0.5f));
        for (uint32_t FruitIndex = 0u; FruitIndex < Fruits; ++FruitIndex)
        {
            const float      Share   = Fruits > 1u ? Blend(Profile.BareShare, 1.0f, (static_cast<float>(FruitIndex) + 0.4f * Random.NextUnit()) / static_cast<float>(Fruits)) : 1.0f;
            const float      Station = Share * static_cast<float>(BranchSteps);
            const uint32_t   Below   = std::min(static_cast<uint32_t>(Station), BranchSteps - 1u);
            const LeafBasis& Local   = Branch[Below];
            const float      Turn    = DivergenceAngle * static_cast<float>(FruitIndex) + 0.5f * Random.NextSigned();
            const Axis3D     Out     = Local.Facing * std::cos(Turn) + Local.Sideways * std::sin(Turn);
            const Axis3D     Foot    = Blend(Branch[Below].Origin, Branch[Below + 1u].Origin, Station - static_cast<float>(Below));
            const Axis3D     Toward  = Fruits > 1u ? NormalizeAxis(Out + Local.Heading * 0.35f - SkywardAxis * 0.25f, Out) : NormalizeAxis(Local.Heading - SkywardAxis * 0.6f, -SkywardAxis);
            const float      Radius  = Profile.Fruit.Radius * std::sqrt(Site.Scale) * Random.NextBetween(0.84f, 1.10f) / std::sqrt(std::sqrt(std::min(1.0f, Resolution)));
            ConstructFruit(Target, Site, Profile.Fruit, Foot + Toward * (0.6f * Profile.BranchRadius), Toward, Radius, Resolution, Random);
            ++FruitCount;
        }
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
    return FruitCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       FRUIT HEAD
//------------------------------------------------------------------------------------------------------------------------

uint32_t FruitHead::ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    const std::vector<LeafBasis> Poses = TraceStalk(FormulateBasis(Site), std::max(0.1f, Random.SampleInterval(Profile.StalkLength)) * Site.Scale, Profile.StalkSag * RadiansPerDegree, 10u);
    AppendStalk(Target, Site, Poses, TaperRadii(Poses.size(), 1.15f * Profile.StalkRadius, 0.9f * Profile.StalkRadius), Profile.StalkPigment, Resolution > 0.7f ? 9u : 5u);

    // 📝 A Fibonacci sphere spreads the nuts evenly; each points outward and wedges against its neighbours
    const LeafBasis& Summit = Poses.back();
    const float      Radius = Profile.HeadRadius * Site.Scale;
    const float      Nut    = 1.95f * Radius / std::sqrt(static_cast<float>(Profile.FruitCount)) * 0.98f;
    const Axis3D     Centre = Summit.Origin + Summit.Heading * (0.72f * Radius);
    for (uint32_t FruitIndex = 0u; FruitIndex < Profile.FruitCount; ++FruitIndex)
    {
        const float  Height    = 1.0f - 2.0f * (static_cast<float>(FruitIndex) + 0.5f) / static_cast<float>(Profile.FruitCount);
        const float  Azimuth   = DivergenceAngle * static_cast<float>(FruitIndex);
        const float  Breadth   = std::sqrt(std::max(0.0f, 1.0f - Height * Height));
        const Axis3D Direction = Summit.Heading * Height + (Summit.Facing * std::cos(Azimuth) + Summit.Sideways * std::sin(Azimuth)) * Breadth;
        ConstructFruit(Target, Site, Profile.Fruit, Centre + Direction * (Radius - 1.9f * Nut * Profile.Fruit.Elongation * 0.55f), Direction, Nut * Random.NextBetween(0.93f, 1.05f), Resolution, Random);
    }
    Target.EvaluateNormals(FirstVertex, FirstFace);
    return Profile.FruitCount;
}

} // namespace Frontier::GeometrySpace::Arboreal
