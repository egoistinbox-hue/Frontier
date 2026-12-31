/*============================================================================================================================================
                                                       ARBOREALGROWTHVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Validates determinism, welded topology, natural variation, registry integration and runtime extension of the arboreal generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/ArborealGenerator.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/ConiferBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/CrownGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LeafBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/SurfaceRelief.h"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <set>
#include <string>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailureCount = 0u; // [cnt] - Failed expectations

void Confirm(bool Condition, const char* Expectation, const char* Subject)
{
    if (Condition) return;
    ++FailureCount;
    std::printf("FAILED  %s  [%s]\n", Expectation, Subject);
}

[[nodiscard]] uint64_t DigestGeometry(const TreeGeometry& Geometry)
{
    uint64_t Digest = 0xCBF29CE484222325ull;
    for (const PolygonSurface* Surface : { &Geometry.Wood, &Geometry.Foliage, &Geometry.Fruit })
    {
        for (const SurfaceVertex& Entry : Surface->Vertices)
        {
            uint32_t Bits[3];
            std::memcpy(Bits, &Entry.Position, sizeof(Bits));
            for (const uint32_t Word : Bits) Digest = (Digest ^ Word) * 0x100000001B3ull;
        }
    }
    return Digest;
}

[[nodiscard]] bool FiniteCondition(const PolygonSurface& Surface)
{
    for (const SurfaceVertex& Entry : Surface.Vertices)
    {
        const bool Finite = std::isfinite(Entry.Position.X) && std::isfinite(Entry.Position.Y) && std::isfinite(Entry.Position.Z)
                         && std::abs(EvaluateLength(Entry.Normal) - 1.0f) < 1.0e-2f && Entry.Albedo.X >= 0.0f && Entry.Exposure >= 0.0f && Entry.Exposure <= 1.0f;
        if (!Finite) return false;
    }
    return true;
}

// 📝 No limb may be longer than its girth can plausibly carry. The ceilings are length : diameter; a dropper under tension may be slimmest
void ValidateProportions(const TreeGeometry& Geometry, const TreeSpecies& Species)
{
    for (uint32_t LimbIndex = 0u; LimbIndex < Geometry.Limbs.QueryLimbCount(); ++LimbIndex)
    {
        const Limb& Entry   = Geometry.Limbs.QueryLimb(LimbIndex);
        const float Length  = Geometry.Limbs.MeasureLength(LimbIndex);
        const float Ratio   = Length / (2.0f * Geometry.Limbs.ExtractStations(LimbIndex).front().Radius);
        float       Ceiling = 200.0f;
        switch (Entry.Category)
        {
            case LimbCategory::Bole:        Ceiling = Entry.Termination == LimbTermination::Rounded ? 105.0f : 52.0f; break; // 📝 Palm stems are the slimmest columns in nature
            case LimbCategory::Bough:       Ceiling = Length > 2.0f ? 105.0f : 150.0f; break;
            case LimbCategory::SurfaceRoot: Ceiling = 40.0f;  break;
            case LimbCategory::PropRoot:    Ceiling = 135.0f; break;
            case LimbCategory::AerialRoot:  Ceiling = 225.0f; break;
            default:                        break;
        }
        if (Ratio > Ceiling)
        {
            std::printf("  limb %u, category %u: %.2f m long, ratio %.0f\n", LimbIndex, static_cast<uint32_t>(Entry.Category), static_cast<double>(Length), static_cast<double>(Ratio));
            Confirm(false, "limb girth suits limb length", Species.Token.c_str());
            return;
        }
    }
}

// 📝 A rule defined outside the engine: one tilted, leafless pole. It proves that new habits need no pipeline change
class LeaningPoleGrowth final : public IGrowthRule
{
public:
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "leaning_pole"; }

    void Grow(GrowthSite& Site, GrowthRandom Random) const override
    {
        const Axis3D Path[] = { { 0.0f, 0.0f, -0.3f }, { 0.1f, 0.0f, 1.0f }, { 0.4f, 0.1f * Random.NextSigned(), 2.4f } };
        Limb Pole {};
        Pole.Category         = LimbCategory::Bole;
        Pole.PrescribedRadius = 0.08f;
        Site.Limbs.AppendLimb(Pole, Path);
    }
};

void ValidateSpecies(const TreeSpecies& Species)
{
    constexpr uint32_t SeedCount = 6u; // [cnt] - Individuals grown per species
    uint64_t FirstDigest = 0u;
    for (uint32_t Seed = 1u; Seed <= SeedCount; ++Seed)
    {
        GrowthConfiguration Configuration {};
        Configuration.Seed = Seed;

        const auto         Began      = std::chrono::steady_clock::now();
        const TreeGeometry Geometry   = ConstructTree(Species, Configuration);
        const double       Elapsed    = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Began).count();
        const SurfaceAudit Audit      = AuditSurface(Geometry.Wood);
        const uint64_t     Digest     = DigestGeometry(Geometry);
        const TreeStatistics& Counted = Geometry.Statistics;
        std::printf("%-16s %2u | %5.1f m x %5.1f m | %6u limbs | %6u leaves | %7u + %7u tris | %5u welds %3u free %3u retired | %3u parts, Euler %4d, open %u, bad %u | %5.0f ms\n",
            Species.Token.c_str(), Seed, static_cast<double>(Counted.Height), static_cast<double>(Counted.Spread), Counted.LimbCount, Counted.LeafCount, Counted.WoodTriangles, Counted.FoliageTriangles,
            Counted.WeldedJunctions, Counted.FreestandingLimbs, Counted.RetiredLimbs, Audit.ComponentCount, Audit.EulerCharacteristic, Audit.BoundaryEdges,
            Audit.NonManifoldEdges + Audit.InconsistentEdges + Audit.DegenerateFaces, Elapsed);

        Confirm(Audit.ClosedManifoldCondition(), "wood is a closed, consistently wound manifold", Species.Token.c_str());
        Confirm(Audit.ComponentCount == Counted.FreestandingLimbs + 1u, "every closed surface is accounted for", Species.Token.c_str());
        Confirm(FiniteCondition(Geometry.Wood) && FiniteCondition(Geometry.Foliage) && FiniteCondition(Geometry.Fruit), "vertices are finite with unit normals", Species.Token.c_str());
        Confirm(Counted.RetiredLimbs * 20u < Counted.LimbCount, "fewer than 5 % of limbs are lost", Species.Token.c_str());
        Confirm(Species.Foliage.Blueprint == nullptr || Counted.FoliageTriangles > 6000u, "living species carry a full canopy", Species.Token.c_str());
        Confirm(Species.Fruiting.Blueprint == nullptr || Counted.FruitCount > 0u || Seed > 1u, "fruit-bearing species carry fruit", Species.Token.c_str());
        Confirm(!Species.Assemblage.empty(), "species belongs to a group", Species.Token.c_str());
        ValidateProportions(Geometry, Species);

        if (Seed == 1u)
        {
            FirstDigest = Digest;
        }
        else
        {
            Confirm(Digest != FirstDigest, "different seeds grow different trees", Species.Token.c_str());
        }
    }
    Confirm(DigestGeometry(ConstructTree(Species, {})) == FirstDigest, "equal seeds reproduce the tree exactly", Species.Token.c_str());
}

// 📝 Requested trees exist once. The dead cypress snag shares its species with the living tree and says so in its name
void ValidateRegister()
{
    const TreeSpeciesRegistry& Registry = TreeSpeciesRegistry::Global();
    for (const char* Token : { "coast_redwood", "giant_sequoia", "dawn_redwood", "bald_cypress", "pond_cypress", "water_tupelo", "swamp_tupelo", "black_willow" }) Confirm(Registry.FindSpecies(Token) != nullptr, "requested species is registered", Token);
    std::set<std::string> ScientificNames;
    for (const std::unique_ptr<const TreeSpecies>& Species : Registry.QuerySpecies()) Confirm(ScientificNames.insert(Species->BotanicalName).second, "no scientific name appears twice", Species->Token.c_str());
    Confirm(Registry.QuerySpecies().size() == 27u, "twenty-two earlier trees, two swamp trees and three redwoods are registered", "register");
}

// 📝 Redwoods are defined by their dimensions. Height, girth at 1.4 m and bark resolution at eye level are checked on several individuals
void ValidateRedwoods()
{
    struct Expectation
    {
        const char* Token;
        float       LowestHeight;  // [m]
        float       HighestHeight; // [m]
        float       LeastDiameter; // [m] - Bark to bark at 1.4 m
    };
    for (const Expectation& Entry : { Expectation { "coast_redwood", 52.0f, 82.0f, 2.8f }, Expectation { "giant_sequoia", 45.0f, 70.0f, 4.6f }, Expectation { "dawn_redwood", 20.0f, 32.0f, 0.9f } })
    {
        for (uint32_t Seed = 1u; Seed <= 4u; ++Seed)
        {
            GrowthConfiguration Configuration {};
            Configuration.Seed   = Seed;
            Configuration.Detail = DetailTier::Standard;
            const TreeGeometry Geometry = ConstructTree(*TreeSpeciesRegistry::Global().FindSpecies(Entry.Token), Configuration);
            float Reach = 0.0f;
            float Count = 0.0f;
            for (const SurfaceVertex& Vertex : Geometry.Wood.Vertices)
            {
                if (Vertex.LimbIndex != 0u || std::abs(Vertex.Position.Z - 1.4f) > 0.10f) continue;
                Reach += std::hypot(Vertex.Position.X, Vertex.Position.Y);
                Count += 1.0f;
            }
            const float Diameter = 2.0f * Reach / std::max(1.0f, Count);
            std::printf("%-16s %2u | %5.1f m tall | %4.2f m across at 1.4 m\n", Entry.Token, Seed, static_cast<double>(Geometry.Statistics.Height), static_cast<double>(Diameter));
            Confirm(Geometry.Statistics.Height > Entry.LowestHeight && Geometry.Statistics.Height < Entry.HighestHeight, "redwood height lies inside its natural range", Entry.Token);
            Confirm(Diameter > Entry.LeastDiameter, "redwood girth matches old growth", Entry.Token);
        }
        const TreeGeometry Geometry = ConstructTree(*TreeSpeciesRegistry::Global().FindSpecies(Entry.Token), {});
        double Accumulated = 0.0;
        double Edges       = 0.0;
        for (const SurfaceFace& Face : Geometry.Wood.Faces)
        {
            const SurfaceVertex& First  = Geometry.Wood.Vertices[Face.Corners[0]];
            const SurfaceVertex& Second = Geometry.Wood.Vertices[Face.Corners[1]];
            if (First.LimbIndex != 0u || First.Position.Z < 0.5f || First.Position.Z > 2.0f) continue;
            Accumulated += static_cast<double>(EvaluateLength(Second.Position - First.Position));
            Edges       += 1.0;
        }
        std::printf("%-16s bark edge at eye level %.1f mm\n", Entry.Token, 1000.0 * Accumulated / std::max(1.0, Edges));
        Confirm(Accumulated / std::max(1.0, Edges) < 0.034, "bark at eye level is resolved below 34 mm", Entry.Token);
    }
}

// 📝 One blueprint serves crowns and macro shots: natural needle density must appear only when it is asked for
void ValidateConiferOrgans()
{
    LeafSite Site {};
    Site.Pigment = { 0.1f, 0.2f, 0.05f };
    const auto Measure = [&](const ILeafBlueprint& Blueprint, float Resolution)
    {
        PolygonSurface Organ {};
        Blueprint.ConstructLeaf(Site, Resolution, GrowthRandom(3u), Organ);
        Confirm(FiniteCondition(Organ), "conifer organs are finite with unit normals", "conifer");
        return Organ.CountTriangles();
    };
    const NeedleSpray Feather(NeedleSprayProfile {});
    const CordSpray   Cord(CordSprayProfile {});
    Confirm(Measure(Feather, 2.5f) > 8u * Measure(Feather, 1.0f) && Measure(Feather, 0.6f) < Measure(Feather, 1.0f), "needle sprays refine from crown to macro range", "conifer");
    Confirm(Measure(Cord, 2.5f) > 8u * Measure(Cord, 1.0f), "awl cords refine from crown to macro range", "conifer");

    PolygonSurface Cluster {};
    const ScaledCone Cone(ConeProfile { .ScaleCount = 20u, .ClusterCount = { 2.0f, 0.0f } });
    Confirm(Cone.ConstructCluster(Site, 2.5f, GrowthRandom(9u), Cluster) == 2u && FiniteCondition(Cluster) && Cluster.CountTriangles() > 2000u, "cones are built scale by scale", "conifer");
}

void ValidateEngineIntegration()
{
    const ProceduralGeometryRegistry& Registry = ProceduralGeometryRegistry::Global();
    for (const std::unique_ptr<const TreeSpecies>& Species : TreeSpeciesRegistry::Global().QuerySpecies())
    {
        const std::string                   TypeToken = "arboreal." + Species->Token;
        const IProceduralGeometryGenerator* Generator = Registry.FindGenerator(TypeToken);
        Confirm(Generator != nullptr, "species is reachable through ProceduralGeometryRegistry", TypeToken.c_str());
        if (Generator == nullptr) continue;

        ProceduralGeometryAsset Asset(TypeToken);
        Asset.AccessParameters().SetSeed("seed", 7u);
        Asset.AccessParameters().SetEnum("detail_tier", 0u);
        Confirm(Asset.EnsureUpToDate(), "asset builds through the engine interface", TypeToken.c_str());
        Confirm(!Asset.EnsureUpToDate(), "unchanged parameters hit the asset memory", TypeToken.c_str());
        const ProceduralGeometryOutput& Output = Asset.QueryOutput();
        Confirm(Output.Network.VerifyNetworkIntegrity(), "half-edge network passes VerifyNetworkIntegrity", TypeToken.c_str());
        Confirm(Output.SubParts.size() == 5u && Output.TriangleCount > 1000u, "five part groups are published", TypeToken.c_str());
        std::printf("%-26s engine network: %7u vertices, %7u triangles, %.1f m tall\n", TypeToken.c_str(), Output.VertexCount, Output.TriangleCount, static_cast<double>(Output.DimensionsMeters().Z));
    }
}

void ValidateExtension()
{
    TreeSpecies Species {};
    Species.Token          = "leaning_pole";
    Species.GrowthSequence = { std::make_shared<LeaningPoleGrowth>() };

    TreeSpeciesRegistry Registry {};
    Confirm(Registry.RegisterSpecies(Species), "external species registers", "extension");
    Confirm(!Registry.RegisterSpecies(Species), "duplicate tokens are rejected", "extension");
    const SurfaceAudit Audit = AuditSurface(ConstructTree(*Registry.FindSpecies("leaning_pole"), {}).Wood);
    Confirm(Audit.ClosedManifoldCondition() && Audit.ComponentCount == 1u, "external rule yields a closed surface", "extension");
}

// 📝 Spindly stems used to appear in about one willow out of twenty, so proportions are checked over many individuals
void ValidateManySeeds()
{
    for (const std::unique_ptr<const TreeSpecies>& Species : TreeSpeciesRegistry::Global().QuerySpecies())
    {
        for (uint32_t Seed = 7u; Seed <= 60u; ++Seed)
        {
            GrowthConfiguration Configuration {};
            Configuration.Seed           = Seed;
            Configuration.Detail         = DetailTier::Distant;
            Configuration.FoliageDensity = 0.0f;
            ValidateProportions(ConstructTree(*Species, Configuration), *Species);
        }
    }
}

void ValidateConfigurationExtremes()
{
    for (const std::unique_ptr<const TreeSpecies>& Species : TreeSpeciesRegistry::Global().QuerySpecies())
    {
        for (const bool Upper : { false, true })
        {
            GrowthConfiguration Configuration {};
            Configuration.Seed   = 11u;
            Configuration.Detail = DetailTier::Distant;
            for (const GrowthParameterEntry& Entry : QueryGrowthParameters()) Configuration.*Entry.Field = Upper ? Entry.Maximum : Entry.Minimum;
            const TreeGeometry Geometry = ConstructTree(*Species, Configuration);
            Confirm(AuditSurface(Geometry.Wood).ClosedManifoldCondition() && FiniteCondition(Geometry.Wood) && FiniteCondition(Geometry.Foliage), Upper ? "largest settings stay valid" : "smallest settings stay valid", Species->Token.c_str());
        }
        GrowthConfiguration Malformed {};
        Malformed.Stature         = std::nanf("");
        Malformed.Detail          = DetailTier::Distant;
        Malformed.GroundElevation = [](float X, float Y) { return 0.25f * std::sin(X) * std::cos(Y); };
        Confirm(AuditSurface(ConstructTree(*Species, Malformed).Wood).ClosedManifoldCondition(), "malformed input and uneven ground stay valid", Species->Token.c_str());
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    (void)std::setvbuf(stdout, nullptr, _IOLBF, 4096u); // 📝 Long runs stay readable when their output is redirected
    for (const std::unique_ptr<const TreeSpecies>& Species : TreeSpeciesRegistry::Global().QuerySpecies()) ValidateSpecies(*Species);
    ValidateRegister();
    ValidateRedwoods();
    ValidateConiferOrgans();
    ValidateEngineIntegration();
    ValidateExtension();
    ValidateManySeeds();
    ValidateConfigurationExtremes();
    std::printf("%s: %u failed expectations\n", FailureCount == 0u ? "PASSED" : "FAILED", FailureCount);
    return FailureCount == 0u ? 0 : 1;
}
