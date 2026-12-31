/*============================================================================================================================================
                                                             SHEATHSURFACE.CPP
============================================================================================================================================*/
// 🧩 Construction of crescent walls, scarred trunks and stem blotches

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathSurface.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                     CRESCENT WALL
//------------------------------------------------------------------------------------------------------------------------

void ConstructSheath(
    PlantSite&                     Site,
    std::span<const SheathStation> Stations,
    uint32_t                       ColumnCount,
    uint32_t                       OrganIndex)
{
    if (Stations.size() < 2u) return;

    ColumnCount = std::max(2u, ColumnCount);
    PolygonSurface& Stems       = Site.Stems;
    const uint32_t  FirstVertex = static_cast<uint32_t>(Stems.Vertices.size());
    const uint32_t  FirstFace   = static_cast<uint32_t>(Stems.Faces.size());
    const uint32_t  Stride      = 2u * (ColumnCount + 1u);
    float           ArcLength   = 0.0f;
    for (std::size_t StationIndex = 0u; StationIndex < Stations.size(); ++StationIndex)
    {
        const SheathStation& Station = Stations[StationIndex];
        const Axis3D         Centre  = Station.Pose.Origin + Station.Pose.Facing * Station.Radius;
        if (StationIndex > 0u) ArcLength += Mathematics::EvaluateDistance(Stations[StationIndex - 1u].Pose.Origin, Station.Pose.Origin);

        // ① One loop: across the outer face from margin to margin, then back along the inner face
        for (uint32_t LoopIndex = 0u; LoopIndex < Stride; ++LoopIndex)
        {
            const bool    OuterCondition = LoopIndex <= ColumnCount;
            const float   Share          = static_cast<float>(OuterCondition ? LoopIndex : LoopIndex - ColumnCount - 1u) / static_cast<float>(ColumnCount);
            const float   Turn           = OuterCondition ? 1.0f - 2.0f * Share : 2.0f * Share - 1.0f;
            const float   θ              = Turn * Station.HalfOpening;
            const float   Wall           = std::min(0.985f * Station.Radius, Blend(Station.Thickness, Station.MarginThickness, Turn * Turn));
            const float   Reach          = OuterCondition ? Station.Radius : Station.Radius - Wall;
            SurfaceVertex Entry          {};
            Entry.Position  = Centre - Station.Pose.Facing * (Reach * std::cos(θ)) + Station.Pose.Sideways * (Reach * std::sin(θ));
            Entry.Albedo    = OuterCondition ? Station.OuterPigment : Station.InnerPigment;
            Entry.Parameter = { static_cast<float>(LoopIndex) / static_cast<float>(Stride), ArcLength };
            Entry.LimbIndex = OrganIndex;
            (void)Stems.AppendVertex(Entry);
        }
        if (StationIndex == 0u) continue;
        const uint32_t Present   = FirstVertex + static_cast<uint32_t>(StationIndex) * Stride;
        const uint32_t Preceding = Present - Stride;
        for (uint32_t LoopIndex = 0u; LoopIndex < Stride; ++LoopIndex)
        {
            const uint32_t Successor = (LoopIndex + 1u) % Stride;
            Stems.AppendQuad(Preceding + LoopIndex, Preceding + Successor, Present + Successor, Present + LoopIndex);
        }
    }

    // ② Both ends are closed rung by rung, because a fan would span the hollow of an open sheath
    const uint32_t Last = FirstVertex + static_cast<uint32_t>(Stations.size() - 1u) * Stride;
    for (uint32_t RungIndex = 0u; RungIndex < ColumnCount; ++RungIndex)
    {
        const uint32_t Opposite = 2u * ColumnCount + 1u - RungIndex;
        Stems.AppendQuad(FirstVertex + RungIndex + 1u, FirstVertex + RungIndex, FirstVertex + Opposite, FirstVertex + Opposite - 1u);
        Stems.AppendQuad(Last + RungIndex, Last + RungIndex + 1u, Last + Opposite - 1u, Last + Opposite);
    }
    Stems.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SCARRED TRUNK
//------------------------------------------------------------------------------------------------------------------------

void ConstructScarredTrunk(
    PlantSite&          Site,
    const TrunkProfile& Profile,
    const AxisTrace&    Axis,
    float               Height,
    float               Scale,
    GrowthRandom&       Random,
    uint32_t            OrganIndex)
{
    if (Height <= 0.01f) return;

    constexpr float Burial = 0.10f; // [m] - Part of the trunk hidden in the soil
    const uint32_t  RowCount    = Site.ResolveDivisions(Height, 12u, 320u, 1.6f);
    const uint32_t  SideCount   = Site.ResolveDivisions(τ * Profile.FootRadius * Scale, 14u, 96u, 1.6f);
    const uint32_t  FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    const uint32_t  FirstFace   = static_cast<uint32_t>(Site.Stems.Faces.size());
    const uint32_t  Seed        = Random.NextBits();
    const float     Divergence  = Profile.Divergence * RadiansPerDegree;
    const float     Pitch       = std::max(0.004f, Profile.ScarPitch * Scale);
    const int32_t   Reach       = static_cast<int32_t>(std::ceil(1.4f * Profile.ScarHeight / std::max(0.004f, Profile.ScarPitch))) + 1;

    std::vector<LeafBasis> Poses;
    std::vector<float>     Radii;
    std::vector<Axis3D>    Pigments;
    LeafBasis              Foot = Axis.EvaluatePose(0.0f);
    Foot.Origin = Foot.Origin - Foot.Heading * Burial;
    Poses.push_back(Foot);
    Radii.push_back(Profile.FootRadius * Scale);
    Pigments.push_back(Profile.Pigment * 0.7f);
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float s = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        Poses.push_back(Axis.EvaluatePose(s * Height / Axis.Length));
        Radii.push_back(Blend(Profile.FootRadius, Profile.TipRadius, s) * Scale * (s > 0.985f ? 0.86f : 1.0f));
        Pigments.push_back(Profile.Pigment);
    }
    Site.ConstructSectionedStem(Poses, Radii, Pigments, {}, SideCount, OrganIndex);

    // 📝 Every vertex looks for the nearest scar on the unrolled cylinder and takes its relief and colour from it
    for (std::size_t VertexIndex = FirstVertex + 1u; VertexIndex + 1u < Site.Stems.Vertices.size(); ++VertexIndex)
    {
        SurfaceVertex&    Entry     = Site.Stems.Vertices[VertexIndex];
        const std::size_t PoseIndex = (VertexIndex - FirstVertex - 1u) / SideCount;
        const LeafBasis&  Pose      = Poses[std::min(PoseIndex, Poses.size() - 1u)];
        const float       Climb     = std::max(0.0f, Entry.Parameter.V - Burial);
        const float       Turn      = τ * Entry.Parameter.U;
        const float       Girth     = Radii[std::min(PoseIndex, Radii.size() - 1u)];
        const int32_t     Middle    = static_cast<int32_t>(Climb / Pitch);
        float             Nearest   = 4.0f;
        float             Eye       = 4.0f;
        for (int32_t Offset = -Reach; Offset <= Reach; ++Offset)
        {
            const float Ordinal = static_cast<float>(Middle + Offset);
            const float Rise    = Climb - Ordinal * Pitch - 0.10f * Pitch * EvaluateLatticeNoise({ Ordinal * 1.7f, 0.4f, 0.2f }, Seed);
            const float Swing   = WrapAngle(Turn - Ordinal * Divergence) * Girth;
            const float Remote  = std::hypot(Rise / (Profile.ScarHeight * Scale), Swing / (Profile.ScarWidth * Scale));
            if (Remote >= Nearest) continue;
            Nearest = Remote;
            Eye     = std::hypot(Rise / (0.34f * Profile.ScarHeight * Scale), Swing / (0.30f * std::min(Profile.ScarWidth, 0.03f) * Scale));
        }
        const Axis3D Outward = NormalizeAxis(RejectFrom(Entry.Position - Pose.Origin, Pose.Heading), Pose.Facing);
        const float  Scar    = EvaluateRamp(1.04f, 0.84f, Nearest);
        const float  Rim     = std::exp(-std::pow((Nearest - 1.0f) / 0.12f, 2.0f));
        const float  Fibre   = EvaluateFractalNoise({ Outward.X * 9.0f, Outward.Y * 9.0f, Climb * 14.0f }, 3u, Seed + 1u);
        Entry.Position = Entry.Position + Outward * (Scale * Profile.ScarRelief * (0.9f * Rim - 0.7f * Scar + 0.8f * Fibre * (1.0f - Scar)));
        Entry.Albedo   = Blend(Profile.Pigment * (1.0f + 0.7f * Fibre), Profile.ScarPigment * (1.0f + 0.25f * Fibre), Scar);
        Entry.Albedo   = Blend(Entry.Albedo, Profile.EyePigment, 0.85f * EvaluateRamp(1.1f, 0.6f, Eye) * Scar);
        Entry.Albedo   = Blend(Entry.Albedo, Profile.Pigment * 0.45f, 0.6f * Rim);
    }

    // 📝 Strands of rotted sheaths point upward and lean away from the stem
    const uint32_t StrandCount = Site.ResolveSegments(static_cast<uint32_t>(520.0f * Profile.FibreShare * Height), 0u);
    for (uint32_t StrandIndex = 0u; StrandIndex < StrandCount; ++StrandIndex)
    {
        const float     s       = std::sqrt(Random.NextUnit());
        const LeafBasis Pose    = Axis.EvaluatePose(s * Height / Axis.Length);
        const float     Turn    = τ * Random.NextUnit();
        const Axis3D    Outward = Pose.Facing * std::cos(Turn) + Pose.Sideways * std::sin(Turn);
        const float     Length  = Scale * Random.NextBetween(0.03f, 0.12f);
        const Axis3D    Origin  = Pose.Origin + Outward * (Blend(Profile.FootRadius, Profile.TipRadius, s) * Scale);
        const std::array<TubeStation, 3u> Strand
        {{
            { Origin, 0.0011f * Scale, Profile.Pigment * 1.2f },
            { Origin + Pose.Heading * (0.55f * Length) + Outward * (0.10f * Length), 0.0009f * Scale, Profile.Pigment * 1.5f },
            { Origin + Pose.Heading * Length + Outward * (0.34f * Length * Random.NextUnit()), 0.0004f * Scale, Profile.Pigment * 1.8f },
        }};
        Site.ConstructTube(Strand, 4u, OrganIndex);
    }
    Site.Stems.EvaluateNormals(FirstVertex, FirstFace);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        BLOTCHES
//------------------------------------------------------------------------------------------------------------------------

void MottleStem(
    PlantSite&           Site,
    const MottleProfile& Profile,
    uint32_t             FirstVertex,
    uint32_t             Seed)
{
    if (Profile.Share <= 0.0f) return;

    const float Threshold = Blend(0.46f, -0.30f, Profile.Share);
    const float Inverse   = 1.0f / std::max(0.002f, Profile.Extent);
    for (std::size_t VertexIndex = FirstVertex; VertexIndex < Site.Stems.Vertices.size(); ++VertexIndex)
    {
        SurfaceVertex& Entry = Site.Stems.Vertices[VertexIndex];
        const Axis3D   Place { Entry.Position.X * Inverse, Entry.Position.Y * Inverse, Entry.Position.Z * Inverse / Profile.Stretch };
        const float    Noise = EvaluateFractalNoise(Place, 3u, Seed);
        Entry.Albedo = Blend(Entry.Albedo, Profile.Pigment, EvaluateRamp(Threshold - 0.09f, Threshold + 0.13f, Noise));
    }
}

} // namespace Frontier::GeometrySpace::Herbaceous
