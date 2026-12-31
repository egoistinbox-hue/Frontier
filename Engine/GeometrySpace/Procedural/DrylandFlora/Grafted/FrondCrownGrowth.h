/*============================================================================================================================================
                                                            FRONDCROWNGROWTH.H
============================================================================================================================================*/
// 🧩 Palms as one closed body: scarred trunk, feather or fan fronds, petiole spines, fruit bunches, offshoots and fibrous roots

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROFILES
//------------------------------------------------------------------------------------------------------------------------

struct PalmProfile
{
    float        Height          = 6.0f;    // [m]   - Trunk below the crown
    float        TrunkRadius     = 0.20f;   // [m]
    float        FootSwelling    = 0.20f;   // [-]
    bool         DiamondBases    = true;    // [-]   - Cut leaf bases; otherwise smooth rings
    Axis3D       Bark            {};
    Axis3D       Groove          {};
    float        CrownLength     = 0.70f;   // [m]
    uint32_t     FrondCount      = 34u;     // [cnt]
    uint32_t     DeadFronds      = 8u;      // [cnt] - Oldest fronds, dry and hanging
    float        Outer           = -15.0f;  // [°]   - Elevation of the oldest living frond
    float        Inner           = 80.0f;   // [°]   - Elevation of the youngest
    float        PetioleLength   = 0.65f;   // [m]
    float        PetioleRadius   = 0.034f;  // [m]
    float        BladeLength     = 2.60f;   // [m]   - Rachis of a feather frond
    float        Arch            = 62.0f;   // [°]   - Bend of the frond toward the ground
    bool         Fan             = false;   // [-]   - Fan frond instead of feather frond
    uint32_t     LeafletPairs    = 56u;     // [cnt]
    BladeProfile Leaflet         {};
    float        LeafletAngle    = 46.0f;   // [°]   - Forward from the rachis
    float        Lift            = 24.0f;   // [°]   - Leaflets raised into a V
    uint32_t     Segments        = 30u;     // [cnt] - Folds of a fan
    float        FanRadius       = 1.15f;   // [m]
    float        FanSpan         = 140.0f;  // [°]   - Half angle of the fan
    float        FanUnited       = 0.52f;   // [0-1] - Share of the radius that stays undivided
    float        Filaments       = 0.0f;    // [0-1] - Share of segments that end in a curling thread
    Axis3D       Rachis          {};
    Axis3D       Leaf            {};        // [0-1] - Fan blade
    Axis3D       Dry             {};
    SpineProfile Spine           {};
    uint32_t     SpinePairs      = 0u;      // [cnt] - Thorns on the petiole
    uint32_t     Bunches         = 0u;      // [cnt]
    uint32_t     Strands         = 22u;     // [cnt] - Per bunch
    uint32_t     FruitsPerStrand = 10u;     // [cnt]
    FruitProfile Fruit           {};
    Axis3D       Stalk           {};
    uint32_t     Offshoots       = 0u;      // [cnt]
    RootProfile  Root            {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Crown shaft with all fronds and bunches, grown from an open trunk end.
void GrowPalmCrown(GraftedSite& Site, const GraftSeat& Seat, const PalmProfile& Profile, float Scale, GrowthRandom& Random);

// Fibrous roots, trunk, crown and offshoots.
void GrowPalm(GraftedSite& Site, const PalmProfile& Profile);

} // namespace Frontier::GeometrySpace::Grafted
