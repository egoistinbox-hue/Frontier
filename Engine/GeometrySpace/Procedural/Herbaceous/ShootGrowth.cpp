/*============================================================================================================================================
                                                              SHOOTGROWTH.CPP
============================================================================================================================================*/
// 🧩 Rosettes, culms, scapes, floating mats and tussocks; all of them follow the sampled ground and the actual water surface

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/ShootGrowth.h"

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

// Pigment of a stem at one height: pale or dark foot below water, living colour above.
[[nodiscard]] Axis3D EvaluateStemPigment(const PlantSite& Site, Axis3D Position) noexcept
{
    const float Emerged = EvaluateRamp(Site.WaterElevation - 0.10f, Site.WaterElevation + 0.12f, Position.Z);
    return Blend(Site.Species.Pigment.StemFoot, Site.Species.Pigment.Stem, Emerged);
}

// Loft the stalk of a leaf or flower through traced poses.
void ConstructStalk(PlantSite& Site, const std::vector<LeafBasis>& Poses, float FootRadius, float TipRadius, float Bulge, OrganCategory Category, uint32_t ShootIndex)
{
    std::vector<TubeStation> Stations;
    Stations.reserve(Poses.size());
    for (std::size_t PoseIndex = 0u; PoseIndex < Poses.size(); ++PoseIndex)
    {
        const float Fraction = static_cast<float>(PoseIndex) / static_cast<float>(Poses.size() - 1u);
        const float Inflated = 1.0f + Bulge * std::exp(-std::pow((Fraction - 0.36f) / 0.21f, 2.0f));
        Stations.push_back({ Poses[PoseIndex].Origin, Blend(FootRadius, TipRadius, Fraction) * Inflated, EvaluateStemPigment(Site, Poses[PoseIndex].Origin) });
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(FootRadius > 0.004f || Bulge > 0.0f ? 10u : 7u, 4u), Site.RegisterOrgan(Category, ShootIndex));
}

// Route a flexible stalk from the submerged crown to a point on the water film.
[[nodiscard]] std::vector<LeafBasis> RouteFloatingStalk(Axis3D Crown, Axis3D Landing, uint32_t StepCount, GrowthRandom& Random)
{
    // 📝 Slack stalks rise first and trail the pad last, so they enter it from below
    const float  Depth   = std::max(0.02f, Landing.Z - Crown.Z);
    const Axis3D Drift   = FormulateHorizontal(Random.NextUnit() * τ) * (0.16f * Depth);
    const Axis3D Rising  = Crown + SkywardAxis * (0.55f * Depth) + Drift;
    const Axis3D Falling = Landing - SkywardAxis * (0.50f * Depth) + (Crown - Landing) * 0.12f + Drift;
    std::vector<LeafBasis> Poses(StepCount + 1u);
    for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
    {
        const float Fraction  = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
        const float Remainder = 1.0f - Fraction;
        Poses[StepIndex].Origin = Crown * (Remainder * Remainder * Remainder) + Rising * (3.0f * Remainder * Remainder * Fraction)
                                + Falling * (3.0f * Remainder * Fraction * Fraction) + Landing * (Fraction * Fraction * Fraction);
    }
    return Poses;
}

// Loft a fibrous barrel and roughen it with vertical strands and lumps.
void ConstructPedestal(PlantSite& Site, Axis3D Foot, float Height, float Radius, Axis3D Pigment, uint32_t Seed, uint32_t OrganIndex)
{
    const uint32_t RowCount    = Site.ResolveSegments(static_cast<uint32_t>(std::clamp(Height / 0.024f, 14.0f, 80.0f)), 6u);
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Stems.Faces.size());
    std::vector<TubeStation> Stations;
    Stations.push_back({ Foot - SkywardAxis * 0.05f, 0.92f * Radius, Pigment * 0.55f });
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float Fraction = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const float Barrel   = Blend(0.95f, 1.12f, std::sin(π * std::min(1.0f, 1.2f * Fraction))) * std::sqrt(std::max(0.03f, 1.0f - std::pow(Fraction, 7.0f)));
        Stations.push_back({ Foot + SkywardAxis * (Height * Fraction), Radius * Barrel, Pigment * Blend(0.60f, 1.05f, Fraction) });
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(44u, 10u), OrganIndex);
    for (std::size_t VertexIndex = FirstVertex; VertexIndex < Site.Stems.Vertices.size(); ++VertexIndex)
    {
        SurfaceVertex& Entry  = Site.Stems.Vertices[VertexIndex];
        const Axis3D   Offset = Entry.Position - Foot;
        const float    Strand = EvaluateLatticeNoise({ Offset.X * 62.0f, Offset.Y * 62.0f, Offset.Z * 7.0f }, Seed);
        const float    Lump   = EvaluateLatticeNoise(Offset * 9.0f, Seed + 1u);
        Entry.Position = Entry.Position + NormalizeAxis({ Offset.X, Offset.Y, 0.0f }, SkywardAxis) * (Radius * (0.10f * Strand + 0.26f * Lump));
        Entry.Albedo   = Entry.Albedo * (1.0f + 0.22f * Strand + 0.18f * Lump);
    }
    Site.Stems.EvaluateNormals(FirstVertex, FirstFace);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      LEAF ROSETTE
//------------------------------------------------------------------------------------------------------------------------

void RosetteGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Lamina == nullptr || !Random.NextChance(Profile.Share)) return;

    const float    Stature   = Site.Configuration.Stature * Shoot.Vigour;
    const float    Depth     = Site.Species.Stand.Anchor == ShootAnchor::WaterSurface ? 0.0f : std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
    const uint32_t LeafCount = std::max(1u, static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Profile.LeafCount, 1u)) * Site.Configuration.LeafCount + 0.5f));
    const float    Wildness  = Site.Configuration.Variation;
    for (uint32_t LeafIndex = 0u; LeafIndex < LeafCount; ++LeafIndex)
    {
        GrowthRandom Stream  = Random.Derive(LeafIndex);
        const float  Age     = (static_cast<float>(LeafIndex) + 0.5f) / static_cast<float>(LeafCount);
        const float  Azimuth = Shoot.Azimuth + (Profile.Arrangement == RosetteArrangement::Fan
            ? ((LeafIndex & 1u) != 0u ? π : 0.0f) + 0.16f * Stream.NextSigned() * Wildness
            : DivergenceAngle * static_cast<float>(LeafIndex) + 0.40f * Stream.NextSigned() * Wildness);
        const Axis3D Radial  = FormulateHorizontal(Azimuth);
        const float  Opening = std::max(0.5f, Blend(Profile.YoungOpening, Profile.OldOpening, std::pow(Age, 0.8f)) + 7.0f * Stream.NextSigned() * Wildness) * RadiansPerDegree;

        LaminaSite Leaf {};
        Leaf.ShootIndex   = Shoot.ShootIndex;
        Leaf.Age          = Age;
        Leaf.Scale        = Stature * std::max(0.35f, Profile.LeafScale.Mean + Profile.LeafScale.Deviation * Wildness * Stream.NextSigned()) * Blend(0.70f, 1.0f, EvaluateRamp(0.0f, 0.30f, Age));
        Leaf.Pigment      = Site.SelectLaminaPigment(Age, Stream, Leaf.Withering);
        if (Profile.LaminaPigment.has_value()) Leaf.Pigment = *Profile.LaminaPigment * Stream.NextBetween(0.86f, 1.14f);
        Leaf.WitheredTint = Site.Species.Pigment.Withered * Stream.NextBetween(0.8f, 1.15f);
        const Axis3D Foot = Shoot.Position + Radial * (Profile.FootSpread * Stature * std::sqrt(Age));

        // ① Floating pads claim open water first; the stalk then finds its way up to them
        if (Stream.NextChance(Profile.FloatingShare))
        {
            const float  Reach   = std::max(0.02f, Stream.SampleInterval(Profile.FloatingReach)) * Stature;
            const float  Radius  = Profile.Lamina->EstimateRadius() * Leaf.Scale;
            const Axis3D Landing = Site.ClaimWaterSurface(Shoot.Position + Radial * Reach, Radius, Stream);
            const Axis3D Outward = NormalizeAxis({ Landing.X - Shoot.Position.X, Landing.Y - Shoot.Position.Y, 0.0f }, Radial);
            Leaf.Basis.Origin   = Landing;
            Leaf.Basis.Facing   = NormalizeAxis(SkywardAxis + Axis3D { Stream.NextSigned(), Stream.NextSigned(), 0.0f } * 0.014f, SkywardAxis);
            Leaf.Basis.Heading  = NormalizeAxis(RejectFrom(RotateAround(Outward, SkywardAxis, 0.6f * Stream.NextSigned()), Leaf.Basis.Facing), Outward);
            Leaf.Basis.Sideways = EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
            if (Landing.Z - Foot.Z > 0.03f)
            {
                ConstructStalk(Site, RouteFloatingStalk(Foot, Landing - SkywardAxis * (0.7f * Profile.PetioleRadius), Site.ResolveSegments(16u, 6u), Stream),
                    Profile.PetioleRadius * Stature, 0.8f * Profile.PetioleRadius * Stature, 0.0f, OrganCategory::Petiole, Shoot.ShootIndex);
            }
            Profile.Lamina->ConstructLamina(Site, Leaf, Stream.Derive(1u));
            continue;
        }

        // ② Sessile blades start at the crown itself
        const LeafBasis Start = FormulateTilted(Foot, SkywardAxis, Radial, Opening);
        if (Profile.PetioleLength.Mean <= 0.0f)
        {
            Leaf.Basis = Start;
            Profile.Lamina->ConstructLamina(Site, Leaf, Stream.Derive(1u));
            continue;
        }

        // ③ Stalked leaves grow until they clear the water
        ArcProfile Arc {};
        Arc.Length    = std::max(0.02f, Stream.SampleInterval(Profile.PetioleLength)) * Stature * Blend(0.72f, 1.0f, EvaluateRamp(0.0f, 0.35f, Age)) + Depth / std::max(0.5f, std::cos(Opening));
        Arc.Bend      = Profile.PetioleArch * Site.Configuration.Arch * Stream.NextBetween(0.5f, 1.5f) * RadiansPerDegree;
        Arc.Onset     = 1.5f;
        Arc.Sway      = 0.12f * Wildness;
        Arc.StepCount = Site.ResolveSegments(12u, 5u);
        const std::vector<LeafBasis> Poses = PlantSite::TraceArc(Start, Arc, Stream);
        ConstructStalk(Site, Poses, Profile.PetioleRadius * std::sqrt(Leaf.Scale) * 1.12f, Profile.PetioleRadius * std::sqrt(Leaf.Scale) * 0.72f, Profile.PetioleBulge, OrganCategory::Petiole, Shoot.ShootIndex);

        const LeafBasis& Summit = Poses.back();
        const Axis3D     Level  = NormalizeAxis(Radial + SkywardAxis * (0.10f * Stream.NextSigned()), Radial);
        const Axis3D     Upper  = NormalizeAxis(SkywardAxis + Axis3D { Stream.NextSigned(), Stream.NextSigned(), 0.0f } * (0.24f * Wildness), SkywardAxis);
        Leaf.Basis.Origin   = Summit.Origin;
        Leaf.Basis.Heading  = NormalizeAxis(Blend(Summit.Heading, Level, Profile.LevelShare), Level);
        Leaf.Basis.Facing   = NormalizeAxis(RejectFrom(Blend(Summit.Facing, Upper, Profile.LevelShare), Leaf.Basis.Heading), SelectPerpendicular(Leaf.Basis.Heading));
        Leaf.Basis.Sideways = EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
        Profile.Lamina->ConstructLamina(Site, Leaf, Stream.Derive(1u));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      JOINTED CULM
//------------------------------------------------------------------------------------------------------------------------

void CulmGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float  Stature = Site.Configuration.Stature * Shoot.Vigour;
    const float  Depth   = std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
    const float  Lean    = std::max(0.2f, Random.SampleInterval(Profile.LeanAngle)) * (0.4f + 0.6f * Site.Configuration.Variation) * RadiansPerDegree;
    const Axis3D Radial  = FormulateHorizontal(Shoot.Azimuth);
    const uint32_t JointCount = std::max(3u, Profile.JointCount);
    const uint32_t PerJoint   = Site.Resolution > 0.5f ? 3u : 1u;

    ArcProfile Arc {};
    Arc.Length    = std::max(0.08f, Random.SampleInterval(Profile.Height)) * Stature + Depth;
    Arc.Bend      = Random.SampleInterval(Profile.NodAngle) * Site.Configuration.Arch * RadiansPerDegree;
    Arc.Onset     = 2.0f;
    Arc.Sway      = 0.10f * Site.Configuration.Variation;
    Arc.StepCount = JointCount * PerJoint;
    const std::vector<LeafBasis> Poses = PlantSite::TraceArc(FormulateTilted(Shoot.Position, SkywardAxis, Radial, Lean), Arc, Random);

    // ① Stem: every joint swells and darkens slightly, which reads as internodes even from a distance
    std::vector<TubeStation> Stations;
    const float Girth = std::sqrt(Stature);
    for (std::size_t PoseIndex = 0u; PoseIndex < Poses.size(); ++PoseIndex)
    {
        const float Fraction = static_cast<float>(PoseIndex) / static_cast<float>(Arc.StepCount);
        const bool  Joint    = PoseIndex % PerJoint == 0u && PoseIndex > 0u && PoseIndex + 1u < Poses.size();
        Stations.push_back({ Poses[PoseIndex].Origin, Blend(Profile.FootRadius, Profile.TipRadius, Fraction) * Girth * (Joint ? 1.0f + Profile.JointSwelling : 1.0f), EvaluateStemPigment(Site, Poses[PoseIndex].Origin) * (Joint ? 0.80f : 1.0f) });
    }
    Site.ConstructTube(Stations, Site.ResolveSegments(Profile.FootRadius > 0.0045f ? 11u : 8u, 4u), Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex));

    // ② Leaves at the joints
    for (uint32_t JointIndex = 1u; JointIndex < JointCount && Profile.Lamina != nullptr; ++JointIndex)
    {
        const float      Fraction = static_cast<float>(JointIndex) / static_cast<float>(JointCount);
        const LeafBasis& Pose     = Poses[JointIndex * PerJoint];
        if (Fraction < Profile.LeafStart || Fraction > Profile.LeafFinish || Pose.Origin.Z < Site.WaterElevation + 0.03f) continue;
        for (uint32_t LeafIndex = 0u; LeafIndex < Profile.LeavesPerJoint; ++LeafIndex)
        {
            GrowthRandom Stream = Random.Derive(1024u * JointIndex + LeafIndex);
            if (!Stream.NextChance(Site.Configuration.LeafCount)) continue;
            const float  Turn    = Profile.LeavesPerJoint > 1u
                ? τ * (static_cast<float>(LeafIndex) + 0.5f * static_cast<float>(JointIndex & 1u)) / static_cast<float>(Profile.LeavesPerJoint)
                : (Profile.RankedEnabled ? π * static_cast<float>(JointIndex & 1u) + 0.35f * Stream.NextSigned() : DivergenceAngle * static_cast<float>(JointIndex) + 0.3f * Stream.NextSigned());
            const Axis3D Outward = Pose.Sideways * std::cos(Turn) + Pose.Facing * std::sin(Turn);
            const float  Climb   = Saturate((Fraction - Profile.LeafStart) / std::max(0.05f, Profile.LeafFinish - Profile.LeafStart));
            LaminaSite   Leaf    {};
            Leaf.Basis        = FormulateTilted(Pose.Origin + Outward * (0.7f * Profile.FootRadius * Girth), Pose.Heading, Outward, (Profile.LeafOpening + 8.0f * Stream.NextSigned()) * RadiansPerDegree);
            Leaf.Scale        = Stature * Blend(Profile.LeafFootScale, Profile.LeafTipScale, Climb) * Blend(1.0f, 1.25f, std::sin(π * Climb)) * Stream.NextBetween(0.85f, 1.12f);
            Leaf.ShootIndex   = Shoot.ShootIndex;
            Leaf.Pigment      = Site.SelectLaminaPigment(1.0f - Climb, Stream, Leaf.Withering);
            Leaf.WitheredTint = Site.Species.Pigment.Withered * Stream.NextBetween(0.8f, 1.15f);
            if (Profile.PetioleLength > 0.0f)
            {
                ArcProfile Stalk {};
                Stalk.Length    = Profile.PetioleLength * Leaf.Scale;
                Stalk.Bend      = 24.0f * RadiansPerDegree;
                Stalk.StepCount = 4u;
                const std::vector<LeafBasis> Route = PlantSite::TraceArc(Leaf.Basis, Stalk, Stream);
                ConstructStalk(Site, Route, 0.0016f * Girth, 0.0011f * Girth, 0.0f, OrganCategory::Petiole, Shoot.ShootIndex);
                Leaf.Basis = Route.back();
            }
            Profile.Lamina->ConstructLamina(Site, Leaf, Stream.Derive(1u));
        }
    }

    // ③ Terminal flower head
    if (Profile.Bloom != nullptr && Random.NextChance(Profile.BloomShare * Site.Configuration.Flowering))
    {
        Profile.Bloom->ConstructBloom(Site, { Poses.back(), std::sqrt(Stature) * Random.NextBetween(0.85f, 1.15f), Shoot.ShootIndex }, Random.Derive(7u));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLOWER SCAPE
//------------------------------------------------------------------------------------------------------------------------

void ScapeGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Bloom == nullptr || !Random.NextChance(Profile.Share * Site.Configuration.Flowering)) return;

    const float    Stature = Site.Configuration.Stature * Shoot.Vigour;
    const float    Scale   = std::sqrt(Stature);
    const float    Depth   = Site.Species.Stand.Anchor == ShootAnchor::WaterSurface ? 0.0f : std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
    const uint32_t Count   = Random.SampleCount(Profile.Count, 1u);
    for (uint32_t ScapeIndex = 0u; ScapeIndex < Count; ++ScapeIndex)
    {
        GrowthRandom Stream = Random.Derive(16u + ScapeIndex);
        const Axis3D Radial = FormulateHorizontal(Stream.NextUnit() * τ);
        BloomSite    Bloom  {};
        Bloom.Scale      = Scale * Stream.NextBetween(0.84f, 1.16f);
        Bloom.ShootIndex = Shoot.ShootIndex;
        if (Profile.FloatingEnabled)
        {
            const Axis3D Landing = Site.ClaimWaterSurface(Shoot.Position + Radial * (0.22f * Stature * Stream.NextBetween(0.3f, 1.6f)), 0.055f * Bloom.Scale, Stream) + SkywardAxis * (0.012f * Bloom.Scale);
            ConstructStalk(Site, RouteFloatingStalk(Shoot.Position, Landing, Site.ResolveSegments(16u, 6u), Stream), Profile.Radius * Scale, Profile.Radius * Scale, 0.0f, OrganCategory::Stem, Shoot.ShootIndex);
            Bloom.Basis = FormulateTilted(Landing, SkywardAxis, Radial, 0.16f * Stream.NextUnit());
            Profile.Bloom->ConstructBloom(Site, Bloom, Stream.Derive(1u));
            continue;
        }

        ArcProfile Arc {};
        Arc.Length    = std::max(0.04f, Stream.SampleInterval(Profile.Height)) * Stature + Depth;
        Arc.Bend      = Stream.SampleInterval(Profile.NodAngle) * RadiansPerDegree;
        Arc.Onset     = 1.8f;
        Arc.Sway      = 0.08f * Site.Configuration.Variation;
        Arc.StepCount = Site.ResolveSegments(14u, 6u);
        const std::vector<LeafBasis> Poses = PlantSite::TraceArc(FormulateTilted(Shoot.Position, SkywardAxis, Radial, std::max(0.0f, Stream.SampleInterval(Profile.LeanAngle)) * RadiansPerDegree), Arc, Stream);
        ConstructStalk(Site, Poses, Profile.Radius * Scale * 1.15f, Profile.Radius * Scale * 0.75f, 0.0f, OrganCategory::Stem, Shoot.ShootIndex);

        Bloom.Basis         = Poses.back();
        Bloom.Basis.Heading = NormalizeAxis(Blend(Bloom.Basis.Heading, SkywardAxis, Profile.UprightShare), SkywardAxis);
        Bloom.Basis.Facing  = NormalizeAxis(RejectFrom(Bloom.Basis.Facing, Bloom.Basis.Heading), SelectPerpendicular(Bloom.Basis.Heading));
        Bloom.Basis.Sideways = EvaluateCross(Bloom.Basis.Heading, Bloom.Basis.Facing);
        Profile.Bloom->ConstructBloom(Site, Bloom, Stream.Derive(1u));

        for (uint32_t TierIndex = 0u; TierIndex < Profile.TierCount; ++TierIndex)
        {
            const float Drop = static_cast<float>(TierIndex + 1u) * Profile.TierSpacing * Stature / Arc.Length;
            const std::size_t PoseIndex = static_cast<std::size_t>(std::max(0.0f, 1.0f - Drop) * static_cast<float>(Arc.StepCount) + 0.5f);
            const LeafBasis&  Pose      = Poses[std::min(PoseIndex, Poses.size() - 1u)];
            const Axis3D      Axis      = Blend(Poses.back().Origin, Poses.front().Origin, 0.0f) - (Poses.back().Origin - Pose.Origin);
            for (uint32_t FlowerIndex = 0u; FlowerIndex < Profile.TierSize; ++FlowerIndex)
            {
                const float     Turn    = τ * (static_cast<float>(FlowerIndex) + 0.5f * static_cast<float>(TierIndex & 1u)) / static_cast<float>(Profile.TierSize) + 0.2f * Stream.NextSigned();
                const Axis3D    Outward = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
                const LeafBasis Start   = FormulateTilted(Axis, Pose.Heading, Outward, 1.05f);
                const std::array<TubeStation, 2u> Pedicel {{ { Axis, 0.0011f * Scale, Site.Species.Pigment.Stem }, { Axis + Start.Heading * (Profile.PedicelLength * Stature), 0.0009f * Scale, Site.Species.Pigment.Stem } }};
                Site.ConstructTube(Pedicel, 4u, Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex));
                BloomSite Lateral = Bloom;
                Lateral.Basis        = Start;
                Lateral.Basis.Origin = Pedicel[1].Position;
                Lateral.Scale        = Bloom.Scale * Stream.NextBetween(0.88f, 1.08f);
                Profile.Bloom->ConstructBloom(Site, Lateral, Stream.Derive(64u + 16u * TierIndex + FlowerIndex));
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLOATING MAT
//------------------------------------------------------------------------------------------------------------------------

void FloatingMatGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Floatlet == nullptr) return;

    const float    Radius    = Profile.Radius * Site.Configuration.Spread;
    const float    Enlarged  = std::sqrt(1.0f / Site.Resolution) * Site.Configuration.Stature;
    const uint32_t DriftSeed = Random.NextBits();
    const uint32_t Sought    = Site.ResolveSegments(static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Profile.PlantCount, 20u)) * Site.Configuration.ShootCount), 20u);

    uint32_t Placed = 0u;
    for (uint32_t Attempt = 0u; Attempt < Sought * 7u && Placed < Sought; ++Attempt)
    {
        const float  Distance = std::sqrt(Random.NextUnit());
        const Axis3D Plan     = FormulateHorizontal(Random.NextUnit() * τ) * (Distance * Radius);
        const float  Drift    = 0.5f + 0.62f * EvaluateFractalNoise({ Plan.X * Profile.DriftScale, Plan.Y * Profile.DriftScale, 0.5f }, 3u, DriftSeed);
        const float  Density  = EvaluateRamp(Profile.Openness - 0.05f, Profile.Openness + 0.07f, Drift - 0.50f * EvaluateRamp(0.60f, 1.0f, Distance));
        if (!Random.NextChance(Density)) continue;

        LaminaSite Plant {};
        Plant.Scale        = Enlarged * Random.NextBetween(0.72f, 1.16f);
        Plant.ShootIndex   = Shoot.ShootIndex;
        const float  Depth = Profile.SubmergedDepth * Random.NextBetween(0.25f, 1.0f);
        const Axis3D Position { Shoot.Position.X + Plan.X, Shoot.Position.Y + Plan.Y, Site.WaterElevation + 0.0007f - Depth };
        if (Profile.SubmergedDepth <= 0.0f && !Site.ClaimFilm(Position, Profile.Packing * Profile.Floatlet->EstimateRadius() * Plant.Scale)) continue;
        ++Placed;

        Plant.Pigment      = Site.SelectLaminaPigment(Random.NextUnit(), Random, Plant.Withering);
        if (Profile.Pigment.has_value()) Plant.Pigment = *Profile.Pigment * Random.NextBetween(0.84f, 1.16f);
        Plant.WitheredTint = Site.Species.Pigment.Withered;
        Plant.Basis.Origin   = Position;
        Plant.Basis.Heading  = FormulateHorizontal(Random.NextUnit() * τ);
        Plant.Basis.Facing   = SkywardAxis;
        Plant.Basis.Sideways = EvaluateCross(Plant.Basis.Heading, SkywardAxis);
        Profile.Floatlet->ConstructLamina(Site, Plant, Random.Derive(Attempt));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        TUSSOCK
//------------------------------------------------------------------------------------------------------------------------

void TussockGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    const float    Stature    = Site.Configuration.Stature * Shoot.Vigour;
    const float    Height     = std::max(0.05f, Random.SampleInterval(Profile.Height)) * Stature + 0.7f * std::max(0.0f, Site.WaterElevation - Shoot.Position.Z);
    const float    Radius     = std::max(0.04f, Random.SampleInterval(Profile.Radius)) * Stature;
    // ① Fibrous pedestal
    ConstructPedestal(Site, Shoot.Position, Height, Radius, Profile.Pigment, Random.NextBits(), Site.RegisterOrgan(OrganCategory::Stool, Shoot.ShootIndex));

    // ② Last year's blades hang over the pedestal
    const uint32_t ThatchCount = Site.ResolveSegments(Random.SampleCount(Profile.ThatchCount), 10u);
    for (uint32_t BladeIndex = 0u; BladeIndex < ThatchCount && Profile.Thatch != nullptr; ++BladeIndex)
    {
        GrowthRandom Stream = Random.Derive(BladeIndex);
        const Axis3D Radial = FormulateHorizontal(Stream.NextUnit() * τ);
        LaminaSite   Blade  {};
        Blade.Basis        = FormulateTilted(Shoot.Position + SkywardAxis * (Height * Stream.NextBetween(0.82f, 0.98f)) + Radial * (Radius * Stream.NextBetween(0.55f, 0.95f)), SkywardAxis, Radial, Stream.NextBetween(1.05f, 1.65f));
        Blade.Scale        = Stature * Stream.NextBetween(0.55f, 1.05f);
        Blade.Pigment      = Site.Species.Pigment.Withered * Stream.NextBetween(0.72f, 1.18f);
        Blade.WitheredTint = Blade.Pigment;
        Blade.ShootIndex   = Shoot.ShootIndex;
        Profile.Thatch->ConstructLamina(Site, Blade, Stream.Derive(1u));
    }

    Shoot.Position = Shoot.Position + SkywardAxis * (0.96f * Height);
}

} // namespace Frontier::GeometrySpace::Herbaceous
