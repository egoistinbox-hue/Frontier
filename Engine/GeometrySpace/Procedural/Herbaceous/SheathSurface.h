/*============================================================================================================================================
                                                              SHEATHSURFACE.H
============================================================================================================================================*/
// 🧩 Closed walls that wrap around an axis: leaf sheaths, gutter-shaped petioles, midribs, scarred trunks and the blotches colouring them

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FrondAxis.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <cstdint>
#include <span>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 💡 A sheath hugging a pseudostem, the gutter of a banana petiole, a midrib and a solid round stalk are one section at different openings,
//    so a leaf can be lofted from the corm to its tip as a single wall without a seam
struct SheathStation
{
    LeafBasis Pose            {};       // [m]   - Middle of the outer face; Facing points to the centre of the arc
    float     Radius          = 0.020f; // [m]   - Outer radius of the arc
    float     HalfOpening     = 2.0f;   // [rad] - Half of the angle covered by the wall; close to π the section is a round stalk
    float     Thickness       = 0.004f; // [m]   - Wall at its middle
    float     MarginThickness = 0.001f; // [m]   - Wall at both free margins
    Axis3D    OuterPigment    {};       // [0-1] - Outer or lower face
    Axis3D    InnerPigment    {};       // [0-1] - Inner or upper face
};

struct MottleProfile
{
    Axis3D Pigment {};       // [0-1] - Colour of the blotches
    float  Share   = 0.0f;   // [0-1] - Covered surface; 0 omits them
    float  Extent  = 0.040f; // [m]   - Size of one blotch
    float  Stretch = 2.4f;   // [-]   - Elongation along the vertical
};

// 📝 A true stem that has dropped its older leaves. Broad scars merge into rings (elephant ears), narrow ones stay separate eyes (tree philodendron)
struct TrunkProfile
{
    GrowthInterval Height        { 0.0f, 0.0f }; // [m]   - Bare stem below the crown; 0 omits it
    float          FootRadius    = 0.050f;       // [m]   - Stem at the ground
    float          TipRadius     = 0.045f;       // [m]   - Stem below the crown
    float          ScarPitch     = 0.020f;       // [m]   - Rise from one leaf scar to the next
    float          ScarHeight    = 0.016f;       // [m]   - Half height of a scar
    float          ScarWidth     = 0.200f;       // [m]   - Half width of a scar measured around the stem
    float          ScarRelief    = 0.0030f;      // [m]   - Step between scar and bark
    float          Divergence    = 137.5f;       // [°]   - Angle between successive scars
    float          FibreShare    = 0.0f;         // [0-1] - Rotted sheath fibres still clinging to the stem
    Axis3D         Pigment       {};             // [0-1] - Bark
    Axis3D         ScarPigment   {};             // [0-1] - Leaf scars
    Axis3D         EyePigment    {};             // [0-1] - Vascular mark in the middle of a scar
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Loft a closed crescent wall through at least two stations.
void ConstructSheath(
    PlantSite&                     Site,
    std::span<const SheathStation> Stations,
    uint32_t                       ColumnCount,
    uint32_t                       OrganIndex);

// Loft a bare trunk along the first Height metres of an axis and imprint its leaf scars.
void ConstructScarredTrunk(
    PlantSite&          Site,
    const TrunkProfile& Profile,
    const AxisTrace&    Axis,
    float               Height,
    float               Scale,
    GrowthRandom&       Random,
    uint32_t            OrganIndex);

// Blend blotches into every stem vertex appended since FirstVertex.
void MottleStem(
    PlantSite&           Site,
    const MottleProfile& Profile,
    uint32_t             FirstVertex,
    uint32_t             Seed);

} // namespace Frontier::GeometrySpace::Herbaceous
