/*============================================================================================================================================
                                                           FOLIAGEARRANGEMENT.CPP
============================================================================================================================================*/
// 🧩 Phyllotactic insertion, light extinction, shade shedding and pigment selection

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/FoliageArrangement.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      EXPOSURE FIELD
//------------------------------------------------------------------------------------------------------------------------

ExposureField::ExposureField(Axis3D Minimum, Axis3D Maximum)
{
    const Axis3D Extent  = Maximum - Minimum;
    const float  Longest = std::max({ Extent.X, Extent.Y, Extent.Z, 1.0f });
    CellExtent = std::clamp(Longest / 44.0f, 0.03f, 0.60f);
    Origin     = Minimum - Axis3D { CellExtent, CellExtent, CellExtent } * 1.5f;
    CountX     = static_cast<int32_t>(Extent.X / CellExtent) + 4;
    CountY     = static_cast<int32_t>(Extent.Y / CellExtent) + 4;
    CountZ     = static_cast<int32_t>(Extent.Z / CellExtent) + 4;
    Extinction.assign(static_cast<std::size_t>(CountX) * static_cast<std::size_t>(CountY) * static_cast<std::size_t>(CountZ), 0.0f);
}

void ExposureField::Deposit(Axis3D Position, float LaminaArea) noexcept
{
    const Axis3D  Local = (Position - Origin) * (1.0f / CellExtent);
    const int32_t CellX = std::clamp(static_cast<int32_t>(Local.X), 0, CountX - 1);
    const int32_t CellY = std::clamp(static_cast<int32_t>(Local.Y), 0, CountY - 1);
    const int32_t CellZ = std::clamp(static_cast<int32_t>(Local.Z), 0, CountZ - 1);
    Extinction[LocateCell(CellX, CellY, CellZ)] += 0.5f * LaminaArea / (CellExtent * CellExtent * CellExtent);
}

void ExposureField::Finalize()
{
    // 📝 One separable [1 2 1] sweep per direction hides the lattice from the resulting light gradient
    std::vector<float> Scratch(Extinction.size());
    const std::array<std::array<int32_t, 3u>, 3u> Directions {{ {{ 1, 0, 0 }}, {{ 0, 1, 0 }}, {{ 0, 0, 1 }} }};
    for (const std::array<int32_t, 3u>& Direction : Directions)
    {
        for (int32_t Z = 0; Z < CountZ; ++Z)
        {
            for (int32_t Y = 0; Y < CountY; ++Y)
            {
                for (int32_t X = 0; X < CountX; ++X)
                {
                    const std::size_t Before = LocateCell(std::max(0, X - Direction[0]), std::max(0, Y - Direction[1]), std::max(0, Z - Direction[2]));
                    const std::size_t After  = LocateCell(std::min(CountX - 1, X + Direction[0]), std::min(CountY - 1, Y + Direction[1]), std::min(CountZ - 1, Z + Direction[2]));
                    const std::size_t Centre = LocateCell(X, Y, Z);
                    Scratch[Centre]          = 0.25f * Extinction[Before] + 0.5f * Extinction[Centre] + 0.25f * Extinction[After];
                }
            }
        }
        Extinction.swap(Scratch);
    }
}

float ExposureField::EvaluateExposure(Axis3D Position) const noexcept
{
    // 📝 One overhead ray, a ring at 50° and a ring at 16° approximate the cosine-weighted hemisphere
    struct SkyRay
    {
        Axis3D Direction;
        float  Weight;
    };
    static const std::array<SkyRay, 13u> Rays = []
    {
        std::array<SkyRay, 13u> Table {};
        Table[0] = { SkywardAxis, 0.16f };
        for (uint32_t RayIndex = 0u; RayIndex < 6u; ++RayIndex)
        {
            const float Azimuth = τ * static_cast<float>(RayIndex) / 6.0f;
            Table[1u + RayIndex] = { FormulateHorizontal(Azimuth) * 0.643f + SkywardAxis * 0.766f, 0.088f };
            Table[7u + RayIndex] = { FormulateHorizontal(Azimuth + 0.5236f) * 0.961f + SkywardAxis * 0.276f, 0.052f };
        }
        return Table;
    }();

    const Axis3D Local   = (Position - Origin) * (1.0f / CellExtent);
    float        Visible = 0.0f;
    for (const SkyRay& Ray : Rays)
    {
        float  Depth = 0.0f;
        Axis3D Probe = Local + Ray.Direction * 0.75f;
        for (uint32_t StepIndex = 0u; StepIndex < 40u; ++StepIndex)
        {
            const int32_t CellX = static_cast<int32_t>(std::floor(Probe.X));
            const int32_t CellY = static_cast<int32_t>(std::floor(Probe.Y));
            const int32_t CellZ = static_cast<int32_t>(std::floor(Probe.Z));
            if (CellX < 0 || CellY < 0 || CellX >= CountX || CellY >= CountY || CellZ >= CountZ) break;
            if (CellZ >= 0) Depth += Extinction[LocateCell(CellX, CellY, CellZ)];
            Probe = Probe + Ray.Direction;
        }
        Visible += Ray.Weight * std::exp(-Depth * CellExtent);
    }
    return Saturate(Visible);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Resolve the azimuth of one leaf around its shoot. Pairs of a decussate shoot share an ordinal.
[[nodiscard]] float ResolveDivergence(LeafArrangement Arrangement, uint32_t Ordinal, float StartTurn, GrowthRandom& Random) noexcept
{
    switch (Arrangement)
    {
        case LeafArrangement::Distichous: return ((Ordinal & 1u) != 0u ? π : 0.0f) + 0.32f * Random.NextSigned();
        case LeafArrangement::Decussate:  return StartTurn + ((Ordinal & 1u) != 0u ? π : 0.0f) + ((Ordinal & 2u) != 0u ? 0.5f * π : 0.0f) + 0.30f * Random.NextSigned();
        default:                          return StartTurn + DivergenceAngle * static_cast<float>(Ordinal) + 0.35f * Random.NextSigned();
    }
}

[[nodiscard]] Axis3D SelectPigment(const GrowthSite& Site, const FoliageProfile& Foliage, Axis3D Position, float Exposure, float TipShare, GrowthRandom& Random)
{
    const float  Brightness = 1.0f + Foliage.PigmentVariation * Random.NextSigned();
    const Axis3D Mature     = Blend(Foliage.ShadePigment, Foliage.SunPigment, Saturate(Exposure * 1.25f + 0.15f * Random.NextSigned()));
    const Axis3D Living     = Blend(Mature, Foliage.YoungPigment, 0.55f * EvaluateRamp(0.55f, 1.0f, TipShare) * Random.NextUnit());

    // 📝 Autumn arrives branch by branch, so turning leaves gather in patches and favour sunlit shoots
    const uint32_t Seed   = Site.Character.AsymmetrySeed ^ 0xA07Fu;
    const float    Patch  = 0.5f + 0.72f * EvaluateFractalNoise(Position * 0.62f, 2u, Seed) + 0.22f * (Exposure - 0.5f) + 0.20f * Random.NextSigned();
    const float    Autumn = Saturate(Foliage.SenescentShare + Site.Configuration.AutumnTint);
    const float    Turned = Autumn <= 0.0f ? 0.0f : EvaluateRamp(1.0f - 1.10f * Autumn, 1.0f - 1.10f * Autumn + 0.22f, Patch);
    return Blend(Living, Foliage.SenescentPigment, Turned) * Brightness;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

FoliagePlan ArrangeFoliage(
    const GrowthSite&        Site,
    const LimbSurfaceWelder& Welder,
    const SurfaceResolution& Resolution,
    PolygonSurface&          Wood,
    GrowthRandom             Random)
{
    FoliagePlan           Plan     {};
    const FoliageProfile& Foliage  = Site.Species.Foliage;
    const float           Density  = Site.Configuration.FoliageDensity;
    const bool            Foliated = Foliage.Blueprint != nullptr && Density > 0.0f;

    Axis3D Minimum {  1.0e6f,  1.0e6f,  1.0e6f };
    Axis3D Maximum { -1.0e6f, -1.0e6f, -1.0e6f };
    const auto Enclose = [&](Axis3D Position)
    {
        Minimum = { std::min(Minimum.X, Position.X), std::min(Minimum.Y, Position.Y), std::min(Minimum.Z, Position.Z) };
        Maximum = { std::max(Maximum.X, Position.X), std::max(Maximum.Y, Position.Y), std::max(Maximum.Z, Position.Z) };
    };
    for (const SurfaceVertex& Entry : Wood.Vertices) Enclose(Entry.Position);

    const Axis3D CrownCentre = (Minimum + Maximum) * 0.5f;

    // ① Insert leaves along every living shoot; thicker limbs only bear them at their extremity
    std::vector<float> TipShares;
    for (uint32_t LimbIndex = 0u; Foliated && LimbIndex < Site.Limbs.QueryLimbCount(); ++LimbIndex)
    {
        const Limb& Entry = Site.Limbs.QueryLimb(LimbIndex);
        if (!Entry.LeafBearingEnabled || Welder.QueryRetired(LimbIndex)) continue;

        GrowthRandom Stream     = Random.Derive(LimbIndex);
        const float  Length     = Site.Limbs.MeasureLength(LimbIndex);
        const float  StartArc   = Entry.Category == LimbCategory::Twig ? Foliage.BareFraction * Length : std::max(0.45f * Length, Length - 0.9f * Foliage.ReferenceLength);
        const float  Extent     = std::pow(std::min(2.6f, (Length - StartArc) / (Foliage.ReferenceLength * (1.0f - Foliage.BareFraction))), 0.75f);
        const float  StartTurn  = Stream.NextUnit() * τ;
        uint32_t     LeafCount  = static_cast<uint32_t>(std::max(1.0f, Stream.SampleInterval(Foliage.LeavesPerTwig)) * Extent * Density + Stream.NextUnit());
        if (Foliage.Arrangement == LeafArrangement::Decussate) LeafCount = (LeafCount + 1u) & ~1u;

        for (uint32_t Ordinal = 0u; Ordinal < LeafCount; ++Ordinal)
        {
            if (!Stream.NextChance(Resolution.LeafShare)) continue;
            const uint32_t Insertion = Foliage.Arrangement == LeafArrangement::Decussate ? (Ordinal | 1u) : Ordinal;
            const float    Spread    = (static_cast<float>(Insertion) + 0.6f + 0.3f * Stream.NextSigned()) / static_cast<float>(LeafCount);
            float          Fraction  = std::pow(Saturate(Spread), 1.0f / (1.0f + 1.6f * Foliage.TipCrowding));
            float          Opening   = Stream.SampleInterval(Foliage.InsertionAngle);
            if (Foliage.Arrangement == LeafArrangement::Rosette)
            {
                // 📝 Oldest leaves sit lowest and spread widest; the youngest stand upright around the bud
                Opening  = Blend(Foliage.InsertionAngle.Mean * 1.35f, Foliage.InsertionAngle.Mean * 0.45f, Saturate(Spread)) + 9.0f * Stream.NextSigned();
                Fraction = Blend(0.80f, 1.0f, Saturate(Spread));
            }

            const LimbSample Shoot     = Site.Limbs.EvaluateSample(LimbIndex, Blend(StartArc, Length, Fraction));
            const Axis3D     Level     = EvaluateCross(Shoot.Heading, SkywardAxis);
            const Axis3D     Reference = EvaluateLengthSquared(Level) > 0.02f ? Level : Axis3D { 1.0f, 0.0f, 0.0f };
            const float      Azimuth   = ResolveDivergence(Foliage.Arrangement, Ordinal, StartTurn, Stream);
            Axis3D           Heading   = FormulateLateral(Shoot.Heading, Reference, Opening * RadiansPerDegree, Azimuth);
            const Axis3D     Radial    = NormalizeAxis(RejectFrom(Heading, Shoot.Heading), Heading);
            Heading = SteerToward(Heading, -SkywardAxis, Foliage.HangAngle * Stream.NextBetween(0.3f, 1.6f) * RadiansPerDegree);

            // 📝 The blade faces away from the shoot by birth and is turned toward the light by the petiole
            const Axis3D Outward = NormalizeAxis({ Shoot.Position.X - CrownCentre.X, Shoot.Position.Y - CrownCentre.Y, 0.0f }, SkywardAxis);
            const Axis3D Light   = NormalizeAxis(SkywardAxis + Outward * 0.45f + Axis3D { Stream.NextSigned(), Stream.NextSigned(), 0.0f } * 0.35f, SkywardAxis);
            LeafSite     Leaf    {};
            Leaf.Position  = Shoot.Position + Radial * (0.85f * Shoot.Radius);
            Leaf.Heading   = Heading;
            Leaf.Facing    = NormalizeAxis(Blend(Shoot.Heading, Light, Foliage.LightOrientation), SkywardAxis);
            Leaf.Scale     = std::max(0.35f, Stream.SampleInterval(Foliage.Scale)) * Site.Configuration.LeafScale / std::sqrt(Resolution.LeafShare);
            Leaf.LimbIndex = LimbIndex;
            Plan.Leaves.push_back(Leaf);
            TipShares.push_back(Fraction);
            Enclose(Leaf.Position);
        }
    }

    // 📝 Extreme settings multiply across every tier. Thin an oversized crown evenly and enlarge the survivors instead of exhausting memory
    const std::size_t LeafCeiling = Foliated ? FoliageTriangleCeiling / std::max(1u, Foliage.Blueprint->EstimateTriangles()) : 0u;
    if (Plan.Leaves.size() > LeafCeiling)
    {
        const std::size_t Inserted = Plan.Leaves.size();
        const float       Growth   = std::sqrt(static_cast<float>(Inserted) / static_cast<float>(LeafCeiling));
        for (std::size_t LeafIndex = 0u; LeafIndex < LeafCeiling; ++LeafIndex)
        {
            const std::size_t Source = LeafIndex * Inserted / LeafCeiling;
            Plan.Leaves[LeafIndex]        = Plan.Leaves[Source];
            Plan.Leaves[LeafIndex].Scale *= Growth;
            TipShares[LeafIndex]          = TipShares[Source];
        }
        Plan.Leaves.resize(LeafCeiling);
    }

    // ② Let the canopy shade itself
    ExposureField Field(Minimum, Maximum);
    if (Foliated)
    {
        const float NaturalArea = Foliage.Blueprint->EstimateLaminaArea();
        for (const LeafSite& Leaf : Plan.Leaves) Field.Deposit(Leaf.Position, NaturalArea * Leaf.Scale * Leaf.Scale);
    }
    Field.Finalize();

    // ③ Shed leaves that starve in the interior, then colour the survivors
    GrowthRandom Shedding = Random.Derive(0xF0117ull << 20u);
    std::size_t  Kept     = 0u;
    for (std::size_t LeafIndex = 0u; LeafIndex < Plan.Leaves.size(); ++LeafIndex)
    {
        LeafSite    Leaf     = Plan.Leaves[LeafIndex];
        const float Exposure = Field.EvaluateExposure(Leaf.Position);
        const float Survival = EvaluateRamp(0.35f * Foliage.ShadeTolerance, 1.35f * Foliage.ShadeTolerance, Exposure);
        const bool  Survived = Shedding.NextChance(Survival);
        Leaf.Exposure        = Exposure;
        Leaf.Pigment         = SelectPigment(Site, Foliage, Leaf.Position, Exposure, TipShares[LeafIndex], Shedding);
        if (Survived) Plan.Leaves[Kept++] = Leaf;
    }
    Plan.Leaves.resize(Kept);

    // ④ Hang fruit: below the crown of every palm stem, or scattered over the twigs of all other trees
    const FruitingProfile& Fruiting = Site.Species.Fruiting;
    const float            Abundance = Site.Configuration.Fruiting;
    for (uint32_t LimbIndex = 0u; Fruiting.Blueprint != nullptr && Abundance > 0.0f && LimbIndex < Site.Limbs.QueryLimbCount(); ++LimbIndex)
    {
        const Limb& Entry = Site.Limbs.QueryLimb(LimbIndex);
        if (!Entry.LeafBearingEnabled || Welder.QueryRetired(LimbIndex)) continue;

        GrowthRandom Stream    = Random.Derive(0xF2017000ull + LimbIndex);
        const float  Length    = Site.Limbs.MeasureLength(LimbIndex);
        const bool   PalmStem  = Entry.Category == LimbCategory::Bole && Entry.Termination == LimbTermination::Rounded;
        const float  FirstTurn = Stream.NextUnit() * τ;
        uint32_t     Clusters  = 0u;
        if (PalmStem) Clusters = static_cast<uint32_t>(static_cast<float>(Stream.SampleCount(Fruiting.CrownClusters)) * Abundance + 0.5f);
        else if (Entry.Category == LimbCategory::Twig) Clusters = Stream.NextChance(Fruiting.TwigShare * Abundance) ? 1u : 0u;
        for (uint32_t ClusterIndex = 0u; ClusterIndex < Clusters; ++ClusterIndex)
        {
            const float      ArcLength = PalmStem ? std::clamp(Length - Stream.SampleInterval(Fruiting.CrownDepth) * Site.Configuration.Stature, 0.4f * Length, Length) : Length * Stream.NextBetween(0.45f, 0.92f);
            const LimbSample Shoot     = Site.Limbs.EvaluateSample(LimbIndex, ArcLength);
            const float      Azimuth   = FirstTurn + τ * (static_cast<float>(ClusterIndex) + 0.25f * Stream.NextSigned()) / static_cast<float>(Clusters);
            LeafSite         Cluster   {};
            Cluster.Heading   = FormulateLateral(Shoot.Heading, { 1.0f, 0.0f, 0.0f }, std::max(4.0f, Stream.SampleInterval(Fruiting.InsertionAngle)) * RadiansPerDegree, Azimuth);
            Cluster.Position  = Shoot.Position + NormalizeAxis(RejectFrom(Cluster.Heading, Shoot.Heading), Cluster.Heading) * (0.85f * Shoot.Radius);
            Cluster.Facing    = NormalizeAxis(RejectFrom(SkywardAxis, Cluster.Heading), SelectPerpendicular(Cluster.Heading));
            Cluster.Scale     = std::max(0.5f, Stream.SampleInterval(Fruiting.Scale)) * (PalmStem ? Site.Configuration.Stature : 1.0f);
            Cluster.Exposure  = std::max(0.25f, Field.EvaluateExposure(Cluster.Position + Cluster.Heading * 0.3f));
            Cluster.LimbIndex = LimbIndex;
            Plan.Clusters.push_back(Cluster);
        }
    }

    // ⑤ Light the wood with the same field; relief cavities already sit in Exposure
    for (SurfaceVertex& Entry : Wood.Vertices)
    {
        Entry.Exposure *= Field.EvaluateExposure(Entry.Position + Entry.Normal * 0.12f);
    }
    return Plan;
}

} // namespace Frontier::GeometrySpace::Arboreal
