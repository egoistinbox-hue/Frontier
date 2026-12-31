/*============================================================================================================================================
                                                             TREECONSTRUCTION.H
============================================================================================================================================*/
// 🧩 The growth pipeline: rules → girth → welded wood → light → leaves. One call turns a species and a seed into geometry

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthConfiguration.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LimbNetwork.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct TreeStatistics
{
    uint32_t LimbCount         = 0u;   // [cnt] - Limbs grown by all rules
    uint32_t LeafCount         = 0u;   // [cnt] - Individually modelled leaves (sprays count as one)
    uint32_t WoodTriangles     = 0u;   // [cnt] - Boles, boughs, twigs and roots
    uint32_t FoliageTriangles  = 0u;   // [cnt] - Laminae, needles and petioles
    uint32_t WeldedJunctions   = 0u;   // [cnt] - Laterals sharing vertices with their support
    uint32_t FreestandingLimbs = 0u;   // [cnt] - Separate closed surfaces such as knees
    uint32_t FruitCount        = 0u;   // [cnt] - Individually modelled fruits
    uint32_t FruitTriangles    = 0u;   // [cnt] - Fruits, bunches and bracts
    uint32_t RetiredLimbs      = 0u;   // [cnt] - Limbs too short to leave their support
    float    Height            = 0.0f; // [m]   - Highest point above ground
    float    Spread            = 0.0f; // [m]   - Mean horizontal crown diameter
};

struct TreeGeometry
{
    PolygonSurface Wood       {}; // [-] - Closed quad surface of every woody limb
    PolygonSurface Foliage    {}; // [-] - Open two-sided leaf sheets
    PolygonSurface Fruit      {}; // [-] - Fruits with their stalks and bracts
    LimbNetwork    Limbs      {}; // [-] - Growth topology behind SurfaceVertex::LimbIndex
    TreeStatistics Statistics {};
    Axis3D         Minimum    {}; // [m] - Lower bounds
    Axis3D         Maximum    {}; // [m] - Upper bounds
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Grow one tree. Deterministic: equal species, configuration and ground produce identical geometry. Thread-safe.
[[nodiscard]] TreeGeometry ConstructTree(const TreeSpecies& Species, const GrowthConfiguration& Configuration);

} // namespace Frontier::GeometrySpace::Arboreal
