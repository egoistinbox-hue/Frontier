/*============================================================================================================================================
                                                            PLANTAINGROWTH.H
============================================================================================================================================*/
// 🧩 Banana plants as one closed skin: cord roots, corm, suckers, sheathed column, torn blades, hands of fruit and bud

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/SucculentGrowth.h"

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PlantainPlan
{
    float    StemHeight     = 2.45f;  // [m]
    float    FootRadius     = 0.125f; // [m]
    float    TopRadius      = 0.066f; // [m]
    float    Belly          = 0.0f;   // [-]   - Swollen foot of Ensete
    uint32_t Leaves         = 9u;
    uint32_t DeadLeaves     = 2u;
    float    Divergence     = 2.65f;  // [rad] - 152° between leaves
    float    BladeLength    = 1.95f;  // [m]
    float    BladeWidth     = 0.56f;  // [m]
    float    PetioleLength  = 0.42f;  // [m]
    float    InnerAngle     = 0.10f;  // [rad]
    float    OuterAngle     = 0.95f;  // [rad]
    float    Fall           = 1.15f;  // [rad] - Drop of the blade under its own weight
    float    PanelWidth     = 0.16f;  // [m]   - Mean distance between tears
    float    TearDepth      = 1.0f;   // [0-1] - Share of the half blade that is torn
    uint32_t Suckers        = 3u;
    float    SuckerReach    = 0.40f;  // [m]
    float    SuckerScale    = 0.48f;  // [-]
    float    PeduncleLength = 1.55f;  // [m]
    uint32_t Hands          = 8u;
    uint32_t FingersPerRow  = 8u;
    float    FingerLength   = 0.155f; // [m]
    float    FingerRadius   = 0.0165f;// [m]
    float    BudLength      = 0.21f;  // [m]
    float    BudRadius      = 0.055f; // [m]
    bool     PersistentBracts = false;// [-]   - Ensete keeps every bract
    uint32_t CordRoots      = 64u;
    float    CordLength     = 0.85f;  // [m]
    float    BlotchShare    = 0.40f;  // [0-1] - Dark spots on the sheaths
    Axis3D   SheathPigment  {};
    Axis3D   DryPigment     {};
    Axis3D   BlotchPigment  {};
    Axis3D   RibPigment     {};
    Axis3D   LaminaPigment  {};
    Axis3D   YoungPigment   {};
    Axis3D   UndersidePigment {};
    Axis3D   BractPigment   {};
    Axis3D   BractTipPigment {};
    Axis3D   FruitPigment   {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] PlantainPlan FormulateEthiopianBanana();

void GrowPlantain(ContiguousSurface& Skin, const GrowthSettings& Settings, const PlantainPlan& Plan, GrowthRandom Random);

} // namespace Frontier::GeometrySpace::Contiguous
