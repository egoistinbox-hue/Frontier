/*============================================================================================================================================
                                                            PSEUDOSTEMGROWTH.H
============================================================================================================================================*/
// 🧩 Banana plants as one closed body: corm, cord roots, rhizomes, sheathed pseudostem, petioles, torn blades, bunch and bud

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/OrganGrowth.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROFILES
//------------------------------------------------------------------------------------------------------------------------

struct PaddleProfile
{
    float  PetioleLength = 0.42f;   // [m]
    float  PetioleWidth  = 0.036f;  // [m]   - Half width of the channel at the foot
    float  BladeLength   = 2.00f;   // [m]
    float  BladeWidth    = 0.58f;   // [m]
    float  Widest        = 0.45f;   // [0-1]
    float  Outer         = 14.0f;   // [°]   - Elevation of the oldest living leaf
    float  Inner         = 80.0f;   // [°]   - Elevation of the youngest
    float  OuterFall     = 82.0f;   // [°]   - Arch of the oldest living leaf
    float  InnerFall     = 26.0f;   // [°]
    float  TearCount     = 13.0f;   // [cnt] - Per side
    float  TearDepth     = 0.80f;   // [0-1]
    float  Droop         = 34.0f;   // [°]   - Wings below the midrib
    Axis3D Channel       {};
    Axis3D Rib           {};        // [0-1] - Midrib, seen from below
    Axis3D Upper         {};
    Axis3D Young         {};
    Axis3D Lower         {};
    Axis3D Dry           {};
};

struct BunchProfile
{
    float        PeduncleLength = 0.55f;  // [m]   - Before the first hand
    float        FruitLength    = 0.72f;  // [m]   - Part that carries hands
    float        BareLength     = 0.46f;  // [m]   - Between fruit and bud
    float        Radius         = 0.030f; // [m]
    float        Hang           = 168.0f; // [°]
    uint32_t     HandCount      = 8u;
    uint32_t     FingerCount    = 18u;    // [cnt] - Per hand, in two rows
    FruitProfile Finger         {};
    float        BudLength      = 0.19f;  // [m]
    float        BudRadius      = 0.052f; // [m]
    uint32_t     LiftedBracts   = 3u;
    BladeProfile Bract          {};
    Axis3D       Stalk          {};
    Axis3D       Bud            {};
    Axis3D       BudTip         {};
};

struct PseudostemProfile
{
    float         Height       = 2.60f;   // [m]
    float         FootRadius   = 0.140f;  // [m]
    float         CrownRadius  = 0.078f;  // [m]
    float         FootSwelling = 0.0f;    // [-]   - Swollen base (Ensete)
    uint32_t      LeafCount    = 10u;
    float         LeafZone     = 0.27f;   // [0-1] - Upper part of the stem that releases petioles
    float         Divergence   = 0.4222f; // [-]   - Turns between leaves
    uint32_t      StubCount    = 9u;      // [cnt] - Dry sheaths of lost leaves
    uint32_t      DeadLeaves   = 2u;
    Axis3D        Sheath       {};
    Axis3D        SheathFoot   {};
    Axis3D        Blotch       {};
    float         BlotchShare  = 0.40f;   // [0-1]
    Axis3D        DrySheath    {};
    PaddleProfile Paddle       {};
    uint32_t      SuckerCount  = 3u;
    float         SuckerReach  = 0.42f;   // [m]   - Length of the rhizome
    float         SuckerScale  = 0.62f;
    BunchProfile  Bunch        {};
    float         BunchShare   = 1.0f;    // [0-1] - Chance that the main stem fruits at full fruiting
    RootProfile   Root         {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void GrowBananaClump(GraftedSite& Site, const PseudostemProfile& Profile);

[[nodiscard]] PseudostemProfile FormulateDessertBanana();   // Musa acuminata
[[nodiscard]] PseudostemProfile FormulateJapaneseBanana();  // Musa basjoo
[[nodiscard]] PseudostemProfile FormulateEthiopianBanana(); // Ensete ventricosum

} // namespace Frontier::GeometrySpace::Grafted
