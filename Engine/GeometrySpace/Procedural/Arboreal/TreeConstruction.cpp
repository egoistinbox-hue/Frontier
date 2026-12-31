/*============================================================================================================================================
                                                            TREECONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Runs the growth sequence of a species and converts the resulting limb network into finished geometry

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeConstruction.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/FoliageArrangement.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LimbSurfaceWelder.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/VascularSolver.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

TreeGeometry ConstructTree(const TreeSpecies& Species, const GrowthConfiguration& Configuration)
{
    const GrowthConfiguration Settings   = ConstrainConfiguration(Configuration);
    const SurfaceResolution   Resolution = ResolveSurfaceResolution(Settings.Detail);
    const GrowthRandom        Random     = GrowthRandom(Settings.Seed);

    // ① Topology: every rule appends limbs using its own private random stream
    GrowthSite Site(Species, Settings);
    for (std::size_t RuleIndex = 0u; RuleIndex < Species.GrowthSequence.size(); ++RuleIndex)
    {
        Species.GrowthSequence[RuleIndex]->Grow(Site, Random.Derive(1024u + RuleIndex));
    }

    TreeGeometry Geometry {};
    if (Site.Limbs.QueryLimbCount() == 0u) return Geometry;

    // ② Girth, ③ welded wood, ④ light and leaves
    SolveLimbRadii(Site);
    LimbSurfaceWelder    Welder(Site, Resolution, Geometry.Wood);
    const WeldStatistics Welds = Welder.WeldNetwork();
    const FoliagePlan    Plan  = ArrangeFoliage(Site, Welder, Resolution, Geometry.Wood, Random.Derive(2048u));

    const GrowthRandom LeafStream = Random.Derive(4096u);
    for (std::size_t LeafIndex = 0u; LeafIndex < Plan.Leaves.size(); ++LeafIndex)
    {
        if (LeafIndex == 128u && Plan.Leaves.size() > 2048u)
        {
            // 📝 The first leaves reveal the size of all others. One reservation spares a giant crown from being copied while it doubles
            const double Expected = 1.06 * static_cast<double>(Plan.Leaves.size()) / 128.0;
            Geometry.Foliage.Vertices.reserve(static_cast<std::size_t>(Expected * static_cast<double>(Geometry.Foliage.Vertices.size())));
            Geometry.Foliage.Faces.reserve(static_cast<std::size_t>(Expected * static_cast<double>(Geometry.Foliage.Faces.size())));
        }
        Species.Foliage.Blueprint->ConstructLeaf(Plan.Leaves[LeafIndex], Resolution.LeafResolution, LeafStream.Derive(LeafIndex), Geometry.Foliage);
    }

    const GrowthRandom FruitStream = Random.Derive(8192u);
    for (std::size_t ClusterIndex = 0u; ClusterIndex < Plan.Clusters.size(); ++ClusterIndex)
    {
        Geometry.Statistics.FruitCount += Species.Fruiting.Blueprint->ConstructCluster(Plan.Clusters[ClusterIndex], Resolution.LeafResolution, FruitStream.Derive(ClusterIndex), Geometry.Fruit);
    }

    // ⑤ Bounds and statistics
    Geometry.Minimum = Geometry.Wood.Vertices.front().Position;
    Geometry.Maximum = Geometry.Minimum;
    for (const PolygonSurface* Surface : { &Geometry.Wood, &Geometry.Foliage, &Geometry.Fruit })
    {
        for (const SurfaceVertex& Entry : Surface->Vertices)
        {
            Geometry.Minimum = { std::min(Geometry.Minimum.X, Entry.Position.X), std::min(Geometry.Minimum.Y, Entry.Position.Y), std::min(Geometry.Minimum.Z, Entry.Position.Z) };
            Geometry.Maximum = { std::max(Geometry.Maximum.X, Entry.Position.X), std::max(Geometry.Maximum.Y, Entry.Position.Y), std::max(Geometry.Maximum.Z, Entry.Position.Z) };
        }
    }
    Geometry.Statistics.LimbCount         = Site.Limbs.QueryLimbCount();
    Geometry.Statistics.LeafCount         = static_cast<uint32_t>(Plan.Leaves.size());
    Geometry.Statistics.WoodTriangles     = Geometry.Wood.CountTriangles();
    Geometry.Statistics.FoliageTriangles  = Geometry.Foliage.CountTriangles();
    Geometry.Statistics.FruitTriangles    = Geometry.Fruit.CountTriangles();
    Geometry.Statistics.WeldedJunctions   = Welds.WeldedJunctions;
    Geometry.Statistics.FreestandingLimbs = Welds.FreestandingLimbs;
    Geometry.Statistics.RetiredLimbs      = Welds.RetiredLimbs;
    Geometry.Statistics.Height            = Geometry.Maximum.Z - Site.EvaluateGround(0.0f, 0.0f);
    Geometry.Statistics.Spread            = 0.5f * (Geometry.Maximum.X - Geometry.Minimum.X + Geometry.Maximum.Y - Geometry.Minimum.Y);
    Geometry.Limbs                        = std::move(Site.Limbs);
    return Geometry;
}

} // namespace Frontier::GeometrySpace::Arboreal
