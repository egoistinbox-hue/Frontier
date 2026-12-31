/*============================================================================================================================================
                                                            LAMINABLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of ribbons and polar laminae; every call samples its own curvature, folds, damage and margins

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/LaminaBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                     RIBBON LAMINA
//------------------------------------------------------------------------------------------------------------------------

void RibbonLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t RowCount    = Site.ResolveSegments(Profile.SegmentCount, 5u);
    const float    Length      = Profile.Length * Leaf.Scale * Random.NextBetween(0.88f, 1.08f);
    const float    HalfWidth   = 0.5f * Profile.Width * std::sqrt(Leaf.Scale) * Site.Configuration.LeafWidth * Random.NextBetween(0.84f, 1.14f) / std::sqrt(Site.Resolution);
    const float    Twist       = Profile.TwistAngle * RadiansPerDegree * Random.NextSigned();
    const float    Fold        = Profile.FoldAngle * RadiansPerDegree * Random.NextBetween(0.7f, 1.3f);

    ArcProfile Arc {};
    Arc.Length    = Length;
    Arc.Bend      = Random.SampleInterval(Profile.ArchAngle) * Site.Configuration.Arch * RadiansPerDegree;
    Arc.Onset     = Profile.ArchOnset;
    Arc.Sway      = 0.10f;
    Arc.StepCount = RowCount;
    std::vector<LeafBasis> Poses = PlantSite::TraceArc(Leaf.Basis, Arc, Random);

    // 📝 A broken blade folds sharply and its outer part swings down as one piece
    if (Random.NextChance(Profile.BrokenShare * (1.0f + 3.0f * Leaf.Withering)))
    {
        const std::size_t Break = static_cast<std::size_t>(static_cast<float>(RowCount) * Random.NextBetween(0.42f, 0.78f));
        const Axis3D      Pivot = Poses[Break].Origin;
        const Axis3D      Level = EvaluateCross(Poses[Break].Heading, SkywardAxis);
        const Axis3D      Hinge = NormalizeAxis(EvaluateLengthSquared(Level) > 0.01f ? Level * -1.0f : Poses[Break].Sideways * -1.0f, { 1.0f, 0.0f, 0.0f });
        const float       Swing = Random.NextBetween(1.3f, 2.3f);
        for (std::size_t PoseIndex = Break + 1u; PoseIndex < Poses.size(); ++PoseIndex)
        {
            LeafBasis& Pose = Poses[PoseIndex];
            Pose.Origin   = Pivot + RotateAround(Pose.Origin - Pivot, Hinge, Swing);
            Pose.Heading  = RotateAround(Pose.Heading, Hinge, Swing);
            Pose.Facing   = RotateAround(Pose.Facing, Hinge, Swing);
            Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        }
    }

    std::array<uint32_t, 3u> Preceding {};
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float      Fraction = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const LeafBasis& Pose     = Poses[RowIndex];
        const float      Outline  = Fraction <= Profile.WidestPosition
            ? Blend(Profile.FootWidth, 1.0f, EvaluateRamp(0.0f, Profile.WidestPosition, Fraction))
            : std::pow(std::max(0.0f, 1.0f - std::pow((Fraction - Profile.WidestPosition) / (1.0f - Profile.WidestPosition), 2.0f)), Profile.TipShape);
        const float      Tooth    = 1.0f + Profile.ToothDepth * ((RowIndex & 1u) != 0u ? 1.0f : -1.0f);
        const float      Width    = std::max(0.0004f, HalfWidth * Outline * Tooth);
        const float      Turn     = Twist * Fraction * Fraction;
        const Axis3D     Across   = Pose.Sideways * std::cos(Turn) + Pose.Facing * std::sin(Turn);
        const Axis3D     Upward   = Pose.Facing * std::cos(Turn) - Pose.Sideways * std::sin(Turn);
        const float      Opening  = Fold * Blend(1.9f, 0.55f, EvaluateRamp(0.0f, 0.4f, Fraction)); // 📝 Blades clasp the stem at their foot and flatten above
        const Axis3D     Spread   = Across * (Width * std::cos(Opening));
        const Axis3D     Lift     = Upward * (Width * std::sin(Opening));
        const Axis3D     Living   = Leaf.Pigment * Blend(1.18f, 1.0f, EvaluateRamp(0.0f, 0.22f, Fraction));
        const Axis3D     Margin   = WitherToward(Leaf, Living, Fraction + 0.05f);
        const Axis3D     Midrib   = WitherToward(Leaf, HadamardMultiply(Living, Profile.MidribTint), Fraction);
        const std::array<uint32_t, 3u> Present
        {
            Site.AppendSheetVertex(Pose.Origin - Spread + Lift, Margin, { 0.0f, Fraction }, OrganIndex),
            Site.AppendSheetVertex(Pose.Origin, Midrib, { 0.5f, Fraction }, OrganIndex),
            Site.AppendSheetVertex(Pose.Origin + Spread + Lift, Margin, { 1.0f, Fraction }, OrganIndex),
        };
        if (RowIndex > 0u)
        {
            Site.Foliage.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
            Site.Foliage.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
        }
        Preceding = Present;
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      POLAR LAMINA
//------------------------------------------------------------------------------------------------------------------------

float PolarLamina::EvaluateReach(float Angle) const noexcept
{
    const std::vector<OutlineKnot>& Knots = Profile.Outline;
    std::size_t Upper = 1u;
    while (Upper + 1u < Knots.size() && Knots[Upper].Angle < Angle) ++Upper;
    const std::size_t Lower = Upper - 1u;

    // 📝 Finite-difference Hermite through the knots; the free slope at 0° yields a pointed tip where the table asks for one
    const auto  Slope    = [&](std::size_t KnotIndex)
    {
        const OutlineKnot& Before = Knots[KnotIndex > 0u ? KnotIndex - 1u : 0u];
        const OutlineKnot& After  = Knots[std::min(KnotIndex + 1u, Knots.size() - 1u)];
        return (After.Reach - Before.Reach) / std::max(1.0e-3f, After.Angle - Before.Angle);
    };
    const float Span     = std::max(1.0e-3f, Knots[Upper].Angle - Knots[Lower].Angle);
    const float Fraction = Saturate((Angle - Knots[Lower].Angle) / Span);
    const float Square   = Fraction * Fraction;
    const float Cube     = Square * Fraction;
    const float Reach    = Knots[Lower].Reach * (2.0f * Cube - 3.0f * Square + 1.0f) + Slope(Lower) * Span * (Cube - 2.0f * Square + Fraction)
                         + Knots[Upper].Reach * (3.0f * Square - 2.0f * Cube) + Slope(Upper) * Span * (Cube - Square);
    return std::max(0.02f, Reach);
}

void PolarLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const float    Length      = Profile.Length * Leaf.Scale;
    const uint32_t RingCount   = std::max(Site.ResolveSegments(Profile.RingCount, 2u), Site.ResolveDivisions(Length, 2u, 34u, 2.6f));
    const uint32_t Refinement  = std::max(Site.ResolveSegments(Profile.Refinement, 1u), Site.ResolveDivisions(π * Length / static_cast<float>(Profile.Outline.size() - 1u), 1u, 26u, 2.6f));
    const float    Slimness    = Site.Configuration.LeafWidth * Random.NextBetween(0.92f, 1.08f);
    const float    Cup         = Random.SampleInterval(Profile.Cup);
    const float    Droop       = Random.SampleInterval(Profile.Droop) * Site.Configuration.Arch;
    const float    Lean        = 0.05f * Random.NextSigned();
    const float    WavePhase   = Random.NextUnit() * τ;
    const uint32_t MarginSeed  = Random.NextBits();

    // ① Directions around the petiole: one half from the table, mirrored to the other side
    std::vector<float> Angles;
    for (std::size_t KnotIndex = 0u; KnotIndex + 1u < Profile.Outline.size(); ++KnotIndex)
    {
        for (uint32_t StepIndex = 0u; StepIndex < Refinement; ++StepIndex)
        {
            Angles.push_back(Blend(Profile.Outline[KnotIndex].Angle, Profile.Outline[KnotIndex + 1u].Angle, static_cast<float>(StepIndex) / static_cast<float>(Refinement)));
        }
    }
    Angles.push_back(Profile.Outline.back().Angle);
    std::vector<float> Directions;
    for (std::size_t AngleIndex = Angles.size(); AngleIndex-- > 1u;) Directions.push_back(-Angles[AngleIndex]);
    for (const float Angle : Angles) Directions.push_back(Angle);
    if (Profile.ShieldEnabled) Directions.pop_back();
    const uint32_t SectorCount = static_cast<uint32_t>(Directions.size());

    // ② Rings from petiole to margin; relief is expressed in units of the leaf length
    const auto Place = [&](float Angle, float Share)
    {
        const float θ       = Angle * RadiansPerDegree;
        const float Reach   = EvaluateReach(std::abs(Angle)) * (1.0f + 0.035f * EvaluateLatticeNoise({ std::cos(θ) * 1.7f, std::sin(θ) * 1.7f, 0.3f }, MarginSeed));
        const float Planar  = Share > Profile.RimStart ? Profile.RimStart + (Share - Profile.RimStart) * (1.0f - Profile.RimUpright) : Share;
        const float Across  = std::sin(θ) * Reach * Planar * Slimness;
        const float Along   = std::cos(θ) * Reach * Planar;
        const float Radius  = Reach * Planar;
        const float Vein    = 0.5f + 0.5f * std::cos(θ * static_cast<float>(Profile.VeinCount));
        const float Height  = Cup * Radius * Radius + Profile.Fold * std::abs(Across) - Droop * Along * Along + Lean * Across
                            + Profile.RimCurl * (Profile.RimUpright > 0.0f ? Saturate((Share - Profile.RimStart) / (1.0f - Profile.RimStart)) : EvaluateRamp(Profile.RimStart, 1.0f, Share))
                            + Profile.Quilting * (1.0f - Vein) * std::pow(std::sin(9.0f * π * Share + 2.0f * Vein), 2.0f) * EvaluateRamp(1.0f, 0.92f, Share)
                            + Profile.Undulation * Share * Share * std::sin(θ * Profile.WaveCount + WavePhase)
                            - Profile.VeinRelief * Vein * EvaluateRamp(0.0f, 0.25f, Share);
        const Axis3D Living = HadamardMultiply(Leaf.Pigment, Blend(Blend({ 1.0f, 1.0f, 1.0f }, Profile.VeinTint, std::pow(Vein, 5.0f) * (1.0f - 0.55f * Share)), Profile.RimTint, EvaluateRamp(0.82f, 1.0f, Share)));
        const float  Spot   = 0.10f * EvaluateLatticeNoise({ Across * 7.0f, Along * 7.0f, 1.7f }, MarginSeed);
        return Site.AppendSheetVertex(
            Leaf.Basis.Origin + (Leaf.Basis.Heading * Along + Leaf.Basis.Sideways * Across + Leaf.Basis.Facing * Height) * Length,
            WitherToward(Leaf, Living * (1.0f + Spot), Share + Spot), { 0.5f + 0.5f * Across, Along }, OrganIndex);
    };
    const uint32_t Junction = Site.AppendSheetVertex(Leaf.Basis.Origin, HadamardMultiply(Leaf.Pigment, Profile.VeinTint) * 1.1f, { 0.5f, 0.0f }, OrganIndex);
    uint32_t       Inner    = 0u;
    for (uint32_t RingIndex = 1u; RingIndex <= RingCount; ++RingIndex)
    {
        // 📝 An upright rim needs rings of its own, or the wall would be a single band
        const uint32_t WallCount = Profile.RimUpright > 0.0f ? std::max(1u, RingCount / 5u) : 0u;
        const uint32_t FlatCount = RingCount - WallCount;
        const float    Share     = WallCount == 0u ? std::pow(static_cast<float>(RingIndex) / static_cast<float>(RingCount), 0.85f)
            : (RingIndex <= FlatCount ? Profile.RimStart * std::pow(static_cast<float>(RingIndex) / static_cast<float>(FlatCount), 0.85f) : Blend(Profile.RimStart, 1.0f, static_cast<float>(RingIndex - FlatCount) / static_cast<float>(WallCount)));
        const uint32_t Outer = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        for (const float Direction : Directions) (void)Place(Direction, Share);
        for (uint32_t SectorIndex = 0u; SectorIndex < (Profile.ShieldEnabled ? SectorCount : SectorCount - 1u); ++SectorIndex)
        {
            const uint32_t Successor = (SectorIndex + 1u) % SectorCount;
            if (RingIndex == 1u) Site.Foliage.AppendTriangle(Junction, Outer + Successor, Outer + SectorIndex);
            else                 Site.Foliage.AppendQuad(Inner + SectorIndex, Inner + Successor, Outer + Successor, Outer + SectorIndex);
        }
        Inner = Outer;
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BLADE LAMINA
//------------------------------------------------------------------------------------------------------------------------

void BladeLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t   FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t   FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t   OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    SegmentPlacement Place       {};
    Place.Basis     = Leaf.Basis;
    Place.Length    = Profile.Length * Leaf.Scale * Random.NextBetween(0.90f, 1.08f);
    Place.HalfWidth = 0.5f * Place.Length * Profile.Tissue.Width * Site.Configuration.LeafWidth * Random.NextBetween(0.92f, 1.08f);
    Place.Pigment   = Leaf.Pigment;
    Place.Wither    = 0.92f;
    AppendSegment(Site, Leaf, Profile.Tissue, Place, Random, OrganIndex, OrganIndex);
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
