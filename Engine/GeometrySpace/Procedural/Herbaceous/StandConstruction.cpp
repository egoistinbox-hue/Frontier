/*============================================================================================================================================
                                                           STANDCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Shoot placement, rule execution, canopy light and statistics of one plant stand

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConstruction.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/FoliageArrangement.h"

#include <algorithm>
#include <array>
#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Spread shoots over a disc. The best of several candidates keeps its distance from earlier shoots, as rhizomes do.
[[nodiscard]] std::vector<ShootSite> PlaceShoots(const PlantSite& Site, GrowthRandom Random)
{
    const StandProfile&       Stand    = Site.Species.Stand;
    const StandConfiguration& Settings = Site.Configuration;
    const uint32_t Count  = std::max(1u, static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Stand.ShootCount, 1u)) * Settings.ShootCount + 0.5f));
    const float    Radius = Stand.Radius * Settings.Spread;
    const uint32_t CandidateCount = 1u + static_cast<uint32_t>(11.0f * Stand.Evenness);

    std::vector<ShootSite> Shoots;
    Shoots.reserve(Count);
    for (uint32_t ShootIndex = 0u; ShootIndex < Count; ++ShootIndex)
    {
        Axis3D Selected {};
        float  Widest = -1.0f;
        for (uint32_t CandidateIndex = 0u; CandidateIndex < CandidateCount && Count > 1u; ++CandidateIndex)
        {
            const float  Distance  = std::sqrt(Random.NextUnit()) * Radius;
            const Axis3D Candidate = FormulateHorizontal(Random.NextUnit() * τ) * Distance;
            float        Nearest   = 4.0f * Radius * Radius;
            for (const ShootSite& Entry : Shoots)
            {
                const float OffsetX = Entry.Position.X - Candidate.X;
                const float OffsetY = Entry.Position.Y - Candidate.Y;
                Nearest = std::min(Nearest, OffsetX * OffsetX + OffsetY * OffsetY);
            }
            if (Nearest > Widest)
            {
                Widest   = Nearest;
                Selected = Candidate;
            }
        }

        ShootSite Shoot {};
        Shoot.Position   = Selected;
        Shoot.Position.Z = Stand.Anchor == ShootAnchor::WaterSurface ? Site.WaterElevation : Site.EvaluateGround(Selected.X, Selected.Y);
        Shoot.Azimuth    = Random.NextUnit() * τ;
        Shoot.Remoteness = Radius > 0.0f ? Saturate(std::hypot(Selected.X, Selected.Y) / Radius) : 0.0f;
        Shoot.Vigour     = std::max(0.35f, Blend(1.0f, Stand.EdgeVigour, Shoot.Remoteness * Shoot.Remoteness) * (1.0f + Stand.VigourSpread * Settings.Variation * Random.NextSigned()));
        Shoot.ShootIndex = ShootIndex;
        Shoots.push_back(Shoot);
    }
    return Shoots;
}

// Write sky exposure into both surfaces. Exposure is solved on lattice corners once and interpolated for every vertex.
void SolveExposure(PlantSite& Site, Axis3D Minimum, Axis3D Maximum)
{
    ExposureField Field(Minimum, Maximum);
    for (const SurfaceFace& Entry : Site.Foliage.Faces)
    {
        const Axis3D First  = Site.Foliage.Vertices[Entry.Corners[0]].Position;
        const Axis3D Second = Site.Foliage.Vertices[Entry.Corners[1]].Position;
        const Axis3D Third  = Site.Foliage.Vertices[Entry.Corners[2]].Position;
        const float  Area   = 0.5f * EvaluateLength(EvaluateCross(Second - First, Third - First)) * (Entry.Corners[3] == VacantCorner ? 1.0f : 2.0f);
        Field.Deposit((First + Second + Third) * (1.0f / 3.0f), Area);
    }
    Field.Finalize();

    const Axis3D  Extent  = Maximum - Minimum;
    const float   Spacing = std::max(0.02f, std::max({ Extent.X, Extent.Y, Extent.Z }) / 38.0f);
    const int32_t CountX  = static_cast<int32_t>(Extent.X / Spacing) + 3;
    const int32_t CountY  = static_cast<int32_t>(Extent.Y / Spacing) + 3;
    const int32_t CountZ  = static_cast<int32_t>(Extent.Z / Spacing) + 3;
    std::vector<float> Solved(static_cast<std::size_t>(CountX) * static_cast<std::size_t>(CountY) * static_cast<std::size_t>(CountZ), -1.0f);
    const auto Corner = [&](int32_t X, int32_t Y, int32_t Z)
    {
        X = std::clamp(X, 0, CountX - 1);
        Y = std::clamp(Y, 0, CountY - 1);
        Z = std::clamp(Z, 0, CountZ - 1);
        float& Entry = Solved[static_cast<std::size_t>(X) + static_cast<std::size_t>(CountX) * (static_cast<std::size_t>(Y) + static_cast<std::size_t>(CountY) * static_cast<std::size_t>(Z))];
        if (Entry < 0.0f) Entry = Field.EvaluateExposure(Minimum + Axis3D { static_cast<float>(X), static_cast<float>(Y), static_cast<float>(Z) } * Spacing);
        return Entry;
    };
    for (PolygonSurface* Surface : { &Site.Stems, &Site.Foliage })
    {
        for (SurfaceVertex& Entry : Surface->Vertices)
        {
            const Axis3D  Local = (Entry.Position - Minimum) * (1.0f / Spacing);
            const int32_t X     = static_cast<int32_t>(Local.X);
            const int32_t Y     = static_cast<int32_t>(Local.Y);
            const int32_t Z     = static_cast<int32_t>(Local.Z);
            const float   U     = Local.X - static_cast<float>(X);
            const float   V     = Local.Y - static_cast<float>(Y);
            const float   W     = Local.Z - static_cast<float>(Z);
            const auto    Plane = [&](int32_t Level)
            {
                return Blend(Blend(Corner(X, Y, Level), Corner(X + 1, Y, Level), U), Blend(Corner(X, Y + 1, Level), Corner(X + 1, Y + 1, Level), U), V);
            };
            Entry.Exposure = Saturate(Blend(Plane(Z), Plane(Z + 1), W));
        }
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

StandGeometry ConstructStand(const PlantSpecies& Species, const StandConfiguration& Configuration)
{
    const StandConfiguration Settings = ConstrainConfiguration(Configuration);
    const GrowthRandom       Random   = GrowthRandom(Settings.Seed).Derive(0x57A9Dull);

    // ① Placement and growth: every shoot and every rule owns a private random stream
    PlantSite              Site(Species, Settings);
    std::vector<ShootSite> Shoots = PlaceShoots(Site, Random.Derive(1u));
    for (ShootSite& Shoot : Shoots)
    {
        const GrowthRandom Private = Random.Derive(256u + Shoot.ShootIndex);
        for (std::size_t RuleIndex = 0u; RuleIndex < Species.ShootSequence.size(); ++RuleIndex)
        {
            Species.ShootSequence[RuleIndex]->Grow(Site, Shoot, Private.Derive(RuleIndex));
        }
    }

    StandGeometry Geometry {};
    if (Site.Stems.Vertices.empty() && Site.Foliage.Vertices.empty()) return Geometry;

    // ② Bounds and light
    Axis3D Minimum = Site.Foliage.Vertices.empty() ? Site.Stems.Vertices.front().Position : Site.Foliage.Vertices.front().Position;
    Axis3D Maximum = Minimum;
    for (const PolygonSurface* Surface : { &Site.Stems, &Site.Foliage })
    {
        for (const SurfaceVertex& Entry : Surface->Vertices)
        {
            Minimum = { std::min(Minimum.X, Entry.Position.X), std::min(Minimum.Y, Entry.Position.Y), std::min(Minimum.Z, Entry.Position.Z) };
            Maximum = { std::max(Maximum.X, Entry.Position.X), std::max(Maximum.Y, Entry.Position.Y), std::max(Maximum.Z, Entry.Position.Z) };
        }
    }
    SolveExposure(Site, Minimum, Maximum);

    Site.Statistics.ShootCount       = static_cast<uint32_t>(Shoots.size());
    Site.Statistics.StemTriangles    = Site.Stems.CountTriangles();
    Site.Statistics.FoliageTriangles = Site.Foliage.CountTriangles();
    Site.Statistics.WaterElevation   = Site.WaterElevation;
    Site.Statistics.Height           = Maximum.Z - Site.EvaluateGround(0.0f, 0.0f);
    Site.Statistics.Spread           = 0.5f * (Maximum.X - Minimum.X + Maximum.Y - Minimum.Y);
    Geometry.Stems      = std::move(Site.Stems);
    Geometry.Foliage    = std::move(Site.Foliage);
    Geometry.Organs     = std::move(Site.Organs);
    Geometry.Statistics = Site.Statistics;
    Geometry.Minimum    = Minimum;
    Geometry.Maximum    = Maximum;
    return Geometry;
}

} // namespace Frontier::GeometrySpace::Herbaceous
