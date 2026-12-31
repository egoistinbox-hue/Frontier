/*============================================================================================================================================
                                                               PLANTSITE.CPP
============================================================================================================================================*/
// 🧩 Site queries, water-surface claims, arc tracing and the closed tube primitive

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                      SITE QUERIES
//------------------------------------------------------------------------------------------------------------------------

Axis3D WitherToward(const LaminaSite& Leaf, Axis3D Living, float Fraction) noexcept
{
    const float Front = 1.0f - Leaf.Withering;
    return Blend(Living, Leaf.WitheredTint, 0.92f * EvaluateRamp(Front - 0.06f, Front + 0.10f, Fraction));
}

LeafBasis FormulateTilted(Axis3D Origin, Axis3D Axis, Axis3D Radial, float Opening) noexcept
{
    LeafBasis Basis {};
    Basis.Origin   = Origin;
    Basis.Heading  = NormalizeAxis(Axis * std::cos(Opening) + Radial * std::sin(Opening), Axis);
    Basis.Facing   = NormalizeAxis(Axis * std::sin(Opening) - Radial * std::cos(Opening), Radial * -1.0f);
    Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
    return Basis;
}

PlantSite::PlantSite(const PlantSpecies& SpeciesDefinition, const StandConfiguration& StandSettings)
    : Species(SpeciesDefinition)
    , Configuration(StandSettings)
{
    WaterElevation = StandSettings.WaterElevation.value_or(EvaluateGround(0.0f, 0.0f) + SpeciesDefinition.WaterDepth * StandSettings.WaterDepth);
    Resolution     = StandSettings.Detail == DetailTier::Hero ? 1.0f : (StandSettings.Detail == DetailTier::Standard ? 0.62f : 0.34f);
    EdgeTarget     = StandSettings.Detail == DetailTier::Hero ? 0.0030f : (StandSettings.Detail == DetailTier::Standard ? 0.0065f : 0.0150f);
    if (StandSettings.Detail == DetailTier::Cinematic)
    {
        // 📝 Organ counts are already natural at hero detail, so the macro tier only refines their surfaces
        Resolution = 1.0f;
        EdgeTarget = 0.0015f;
    }

    // 📝 Larger plants and denser crowns spend the same tissue budget, so extreme settings can never exhaust memory
    EdgeTarget *= std::max(1.0f, StandSettings.Stature) * std::sqrt(std::max(1.0f, StandSettings.LeafCount * StandSettings.ShootCount));
}

float PlantSite::EvaluateGround(float X, float Y) const
{
    return Configuration.GroundElevation ? Configuration.GroundElevation(X, Y) : 0.0f;
}

float PlantSite::MeasureDepth(Axis3D Position) const
{
    return std::max(0.0f, WaterElevation - EvaluateGround(Position.X, Position.Y));
}

uint32_t PlantSite::RegisterOrgan(OrganCategory Category, uint32_t ShootIndex)
{
    OrganEntry Entry {};
    Entry.Category   = Category;
    Entry.ShootIndex = ShootIndex;
    Organs.push_back(Entry);
    return static_cast<uint32_t>(Organs.size() - 1u);
}

uint32_t PlantSite::ResolveSegments(uint32_t HeroCount, uint32_t Minimum) const noexcept
{
    return std::max(Minimum, static_cast<uint32_t>(static_cast<float>(HeroCount) * Resolution + 0.5f));
}

uint32_t PlantSite::ResolveDivisions(float Extent, uint32_t Minimum, uint32_t Maximum, float Coarseness) const noexcept
{
    return std::clamp(static_cast<uint32_t>(std::max(0.0f, Extent) / (EdgeTarget * Coarseness) + 0.5f), Minimum, Maximum);
}

Axis3D PlantSite::ClaimWaterSurface(Axis3D Wanted, float Radius, GrowthRandom& Random)
{
    // 📝 Pads drift apart while there is room. The candidate with the least overlap wins, so crowded water fills evenly
    Axis3D Selected = Wanted;
    float  Lowest   = 1.0e9f;
    for (uint32_t Attempt = 0u; Attempt < 28u && Lowest > 0.0f; ++Attempt)
    {
        const float  Drift     = Radius * 0.32f * static_cast<float>(Attempt);
        const Axis3D Candidate = Wanted + FormulateHorizontal(Random.NextUnit() * τ) * (Drift * Random.NextBetween(0.5f, 1.0f));
        float        Overlap   = 0.04f * Drift;
        for (const WaterClaim& Claim : WaterClaims)
        {
            const float Distance = std::hypot(Claim.Centre.X - Candidate.X, Claim.Centre.Y - Candidate.Y);
            Overlap += std::max(0.0f, 0.94f * (Claim.Radius + Radius) - Distance);
        }
        if (Overlap < Lowest)
        {
            Lowest   = Overlap;
            Selected = Candidate;
        }
    }

    uint32_t Layer = 0u;
    for (const WaterClaim& Claim : WaterClaims)
    {
        if (std::hypot(Claim.Centre.X - Selected.X, Claim.Centre.Y - Selected.Y) < Claim.Radius + Radius) Layer = std::max(Layer, Claim.Layer + 1u);
    }
    Layer      = std::min(Layer, 6u);
    Selected.Z = WaterElevation + 0.003f + 0.0055f * static_cast<float>(Layer);
    WaterClaims.push_back({ Selected, Radius, Layer });
    return Selected;
}

bool PlantSite::ClaimFilm(Axis3D Position, float Radius)
{
    const int32_t CellX = static_cast<int32_t>(std::floor(Position.X / FilmCellExtent));
    const int32_t CellY = static_cast<int32_t>(std::floor(Position.Y / FilmCellExtent));
    const auto    Pack  = [](int32_t X, int32_t Y) { return (static_cast<uint64_t>(static_cast<uint32_t>(X)) << 32u) | static_cast<uint32_t>(Y); };
    for (int32_t OffsetY = -1; OffsetY <= 1; ++OffsetY)
    {
        for (int32_t OffsetX = -1; OffsetX <= 1; ++OffsetX)
        {
            const auto Occupied = FilmCells.find(Pack(CellX + OffsetX, CellY + OffsetY));
            if (Occupied == FilmCells.end()) continue;
            for (const FilmClaim& Claim : Occupied->second)
            {
                const float DistanceX = Claim.X - Position.X;
                const float DistanceY = Claim.Y - Position.Y;
                const float Reach     = Claim.Radius + Radius;
                if (DistanceX * DistanceX + DistanceY * DistanceY < Reach * Reach) return false;
            }
        }
    }
    FilmCells[Pack(CellX, CellY)].push_back({ Position.X, Position.Y, Radius });
    return true;
}

Axis3D PlantSite::SelectLaminaPigment(float Age, GrowthRandom& Random, float& Withering) const noexcept
{
    const PlantPigmentProfile& Pigment    = Species.Pigment;
    const float                Senescence = Configuration.Senescence;
    const float                Brightness = 1.0f + Pigment.Variation * Random.NextSigned();
    const Axis3D               Living     = Blend(Pigment.YoungLamina, Pigment.Lamina, Blend(0.35f, 1.0f, EvaluateRamp(0.0f, 0.42f, Age + 0.18f * Random.NextSigned())));

    // 📝 The oldest leaves die first; a dying leaf browns from the tip toward its foot
    const float Mortality = Saturate(Pigment.WitheredShare + 0.92f * Senescence) * 2.2f * Age * Age;
    const bool  Dying     = Random.NextChance(Mortality);
    Withering = Dying ? Random.NextBetween(0.45f, 1.15f) : (Pigment.TipWithering + 0.30f * Senescence) * Random.NextBetween(0.0f, 1.8f);
    return Blend(Living, Pigment.Withered, Dying ? Random.NextBetween(0.25f, 0.75f) : 0.35f * Senescence * Random.NextUnit()) * Brightness;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  GEOMETRY PRIMITIVES
//------------------------------------------------------------------------------------------------------------------------

std::vector<LeafBasis> PlantSite::TraceArc(const LeafBasis& Start, const ArcProfile& Arc, GrowthRandom& Random)
{
    std::vector<LeafBasis> Poses;
    Poses.reserve(Arc.StepCount + 1u);
    Poses.push_back(Start);
    LeafBasis      Basis    = Start;
    const float    Δv       = 1.0f / static_cast<float>(Arc.StepCount);
    const uint32_t SwaySeed = Random.NextBits();
    const float    Phase    = Random.NextUnit() * 16.0f;
    for (uint32_t StepIndex = 0u; StepIndex < Arc.StepCount; ++StepIndex)
    {
        const float  Fraction = (static_cast<float>(StepIndex) + 0.5f) * Δv;
        const Axis3D Level    = EvaluateCross(Basis.Heading, SkywardAxis);
        const float  Steep    = EvaluateLength(Level);

        // 📝 Gravity acts in the vertical plane and fades once the blade already hangs
        const Axis3D Hinge = Steep > 0.02f ? Level * (-1.0f / Steep) : Basis.Sideways * -1.0f;
        const float  Turn  = Arc.Bend * Δv * Arc.Onset * std::pow(Fraction, Arc.Onset - 1.0f) * (Basis.Heading.Z < -0.75f ? 0.15f : 1.0f);
        Basis.Heading = NormalizeAxis(RotateAround(Basis.Heading, Hinge, Turn), Basis.Heading);
        Basis.Facing  = RotateAround(Basis.Facing, Hinge, Turn);
        if (Arc.Sway != 0.0f)
        {
            const float Wander = EvaluateWander(Phase + Fraction * 2.2f, SwaySeed) * Arc.Sway * Δv * 2.0f;
            Basis.Heading = NormalizeAxis(RotateAround(Basis.Heading, Basis.Facing, Wander), Basis.Heading);
        }
        Basis.Facing   = NormalizeAxis(RejectFrom(Basis.Facing, Basis.Heading), SelectPerpendicular(Basis.Heading));
        Basis.Sideways = EvaluateCross(Basis.Heading, Basis.Facing);
        Basis.Origin   = Basis.Origin + Basis.Heading * (Arc.Length * Δv);
        Poses.push_back(Basis);
    }
    return Poses;
}

uint32_t PlantSite::AppendSheetVertex(Axis3D Position, Axis3D Pigment, UVAxes Parameter, uint32_t OrganIndex)
{
    SurfaceVertex Entry {};
    Entry.Position  = Position;
    Entry.Albedo    = Pigment;
    Entry.Parameter = Parameter;
    Entry.LimbIndex = OrganIndex;
    return Foliage.AppendVertex(Entry);
}

void PlantSite::ConstructTube(std::span<const TubeStation> Stations, uint32_t SideCount, uint32_t OrganIndex)
{
    if (Stations.size() < 2u) return;

    const uint32_t FirstVertex = static_cast<uint32_t>(Stems.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Stems.Faces.size());
    const auto     Append      = [&](Axis3D Position, Axis3D Pigment, float Turn, float ArcLength)
    {
        SurfaceVertex Entry {};
        Entry.Position  = Position;
        Entry.Albedo    = Pigment;
        Entry.Parameter = { Turn, ArcLength };
        Entry.LimbIndex = OrganIndex;
        return Stems.AppendVertex(Entry);
    };

    Axis3D   Carried   = SelectPerpendicular(NormalizeAxis(Stations[1].Position - Stations[0].Position, SkywardAxis));
    float    ArcLength = 0.0f;
    uint32_t Ring      = 0u;
    for (std::size_t StationIndex = 0u; StationIndex < Stations.size(); ++StationIndex)
    {
        const TubeStation& Station = Stations[StationIndex];
        const Axis3D       Before  = Stations[StationIndex > 0u ? StationIndex - 1u : 0u].Position;
        const Axis3D       After   = Stations[std::min(StationIndex + 1u, Stations.size() - 1u)].Position;
        const Axis3D       Tangent = NormalizeAxis(After - Before, SkywardAxis);
        Carried   = NormalizeAxis(RejectFrom(Carried, Tangent), SelectPerpendicular(Tangent));
        ArcLength += Mathematics::EvaluateDistance(Before, Station.Position);
        const Axis3D Binormal = EvaluateCross(Tangent, Carried);

        uint32_t Foot = 0u;
        if (StationIndex == 0u) Foot = Append(Station.Position - Tangent * (0.5f * Station.Radius), Station.Pigment, 0.5f, 0.0f);
        const uint32_t Present = static_cast<uint32_t>(Stems.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float Turn = static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            (void)Append(Station.Position + (Carried * std::cos(τ * Turn) + Binormal * std::sin(τ * Turn)) * Station.Radius, Station.Pigment, Turn, ArcLength);
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            if (StationIndex == 0u) Stems.AppendTriangle(Foot, Present + Successor, Present + SideIndex);
            else                    Stems.AppendQuad(Ring + SideIndex, Ring + Successor, Present + Successor, Present + SideIndex);
        }
        Ring = Present;
        if (StationIndex + 1u == Stations.size())
        {
            const uint32_t Tip = Append(Station.Position + Tangent * (0.7f * Station.Radius), Station.Pigment, 0.5f, ArcLength);
            for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex) Stems.AppendTriangle(Ring + SideIndex, Ring + (SideIndex + 1u) % SideCount, Tip);
        }
    }
    Stems.EvaluateNormals(FirstVertex, FirstFace);
}

void PlantSite::ConstructSectionedStem(
    std::span<const LeafBasis> Poses,
    std::span<const float>     Radii,
    std::span<const Axis3D>    Pigments,
    const StemSection&         Section,
    uint32_t                   SideCount,
    uint32_t                   OrganIndex)
{
    if (Poses.size() < 2u) return;

    const uint32_t FirstVertex = static_cast<uint32_t>(Stems.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Stems.Faces.size());
    float          ArcLength   = 0.0f;
    const auto     Append      = [&](Axis3D Position, Axis3D Pigment, float Turn)
    {
        SurfaceVertex Entry {};
        Entry.Position  = Position;
        Entry.Albedo    = Pigment;
        Entry.Parameter = { Turn, ArcLength };
        Entry.LimbIndex = OrganIndex;
        return Stems.AppendVertex(Entry);
    };

    uint32_t Ring = 0u;
    for (std::size_t PoseIndex = 0u; PoseIndex < Poses.size(); ++PoseIndex)
    {
        const LeafBasis& Pose = Poses[PoseIndex];
        const uint32_t   Foot = PoseIndex == 0u ? Append(Pose.Origin - Pose.Heading * (0.5f * Radii[0]), Pigments[0], 0.5f) : 0u;
        if (PoseIndex > 0u) ArcLength += Mathematics::EvaluateDistance(Poses[PoseIndex - 1u].Origin, Pose.Origin);
        const uint32_t Present = static_cast<uint32_t>(Stems.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float Turn   = static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            const float θ      = τ * Turn;
            const float Furrow = WrapAngle(θ) / std::max(0.05f, Section.GrooveWidth);
            float       Radius = Radii[PoseIndex] * (1.0f - Section.GrooveDepth * std::exp(-Furrow * Furrow));
            if (Section.EdgeCount > 0u) Radius *= 1.0f + Section.EdgeRelief * std::cos(static_cast<float>(Section.EdgeCount) * θ);
            const Axis3D Shade = Pigments[PoseIndex] * (1.0f - 0.30f * Section.GrooveDepth * std::exp(-Furrow * Furrow));
            (void)Append(Pose.Origin + Pose.Facing * (std::cos(θ) * Radius * Section.Flatness) + Pose.Sideways * (std::sin(θ) * Radius), Shade, Turn);
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            if (PoseIndex == 0u) Stems.AppendTriangle(Foot, Present + Successor, Present + SideIndex);
            else                 Stems.AppendQuad(Ring + SideIndex, Ring + Successor, Present + Successor, Present + SideIndex);
        }
        Ring = Present;
    }
    const uint32_t Tip = Append(Poses.back().Origin + Poses.back().Heading * (0.7f * Radii.back()), Pigments.back(), 0.5f);
    for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex) Stems.AppendTriangle(Ring + SideIndex, Ring + (SideIndex + 1u) % SideCount, Tip);
    Stems.EvaluateNormals(FirstVertex, FirstFace);
}

} // namespace Frontier::GeometrySpace::Herbaceous
