/*============================================================================================================================================
                                                               WOODYGROWTH.H
============================================================================================================================================*/
// 🧩 Branching shoots of shrubs, desert trees and herbs, and the tussocks of dryland grasses

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/SucculentGrowth.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROFILES
//------------------------------------------------------------------------------------------------------------------------

struct LimbLevel
{
    uint32_t Count         = 6u;     // [cnt] - Limbs of this level per bearing limb; level 0 counts the stems
    float    Length        = 0.50f;  // [m]
    float    LengthSpread  = 0.25f;  // [-]
    float    Radius        = 0.006f; // [m]   - At the foot
    float    Opening       = 45.0f;  // [°]   - From the bearing limb
    float    OpeningSpread = 12.0f;  // [°]
    float    From          = 0.25f;  // [0-1] - Zone of the bearing limb
    float    To            = 0.95f;  // [0-1]
    float    Fall          = 0.0f;   // [°]   - Negative rises
    float    Wander        = 0.05f;  // [rad]
    float    Taper         = 0.45f;  // [-]   - Tip radius relative to the foot
};

struct FoliageProfile
{
    BladeProfile Leaf         {};
    uint32_t     PerLimb      = 0u;    // [cnt] - Leaves per bearing limb
    uint32_t     FromLevel    = 2u;    // [idx]
    uint32_t     Cluster      = 1u;    // [cnt] - Leaves per place: 2 = opposite, more = tufts
    float        Opening      = 50.0f; // [°]
    float        From         = 0.15f; // [0-1]
    float        SizeSpread   = 0.25f; // [-]
    uint32_t     LeafletPairs = 0u;    // [cnt] - Above 0 the blade profile describes one leaflet of a feathered leaf
    float        RachisLength = 0.03f; // [m]
};

struct WoodProfile
{
    std::vector<LimbLevel> Levels        {};
    float                  CrownRadius   = 0.03f;  // [m]   - Woody foot of a many-stemmed shrub
    float                  CrownHeight   = 0.02f;  // [m]
    bool                   SingleTrunk   = false;  // [-]   - Level 0 continues the taproot
    float                  StemLean      = 30.0f;  // [°]   - Outermost stems
    Axis3D                 Bark          {};
    Axis3D                 YoungBark     {};
    Axis3D                 Shoot         {};
    float                  Furrows       = 0.0f;   // [cnt] - Longitudinal ridges
    float                  FurrowDepth   = 0.0f;   // [-]
    float                  Gnarl         = 0.10f;  // [-]
    float                  Bands         = 0.0f;   // [0-1] - Dark nodes across the stem
    float                  CanopyTop     = 0.0f;   // [m]   - Height at which a flat crown stops rising; 0 = free
    bool                   Creeping      = false;  // [-]   - Stems lie on the sand; racemes and leaves stand up from them
    FoliageProfile         Foliage       {};
    SpineProfile           Thorn         {};
    uint32_t               ThornsPerLimb = 0u;
    uint32_t               ThornFrom     = 0u;     // [idx] - First level with thorns
    uint32_t               ThornTo       = 9u;     // [idx]
    uint32_t               ThornPairs    = 1u;     // [cnt] - 2 = paired stipular thorns
    FlowerProfile          Flower        {};
    uint32_t               FlowersPerLimb = 0u;
    uint32_t               FlowerFrom    = 9u;     // [idx] - First level with flowers
    float                  FlowerScale   = 1.0f;
    float                  FlowerZone    = 0.25f;  // [0-1] - Lower end of the flowering zone
    FruitProfile           Fruit         {};
    uint32_t               FruitsPerLimb = 0u;
    uint32_t               FruitFrom     = 9u;     // [idx]
    RacemeProfile          TipRaceme     {};
    float                  TipRacemeShare = 0.0f;  // [0-1] - Limb ends of the last level that carry a raceme
    uint32_t               TipRacemeLevel = 9u;    // [idx]
    RootProfile            Root          {};
};

struct TuftProfile
{
    uint32_t      BladeCount   = 600u;
    BladeProfile  Blade        {};
    float         CrownRadius  = 0.06f;   // [m]
    float         CrownHeight  = 0.03f;   // [m]
    float         InnerOpening = 4.0f;    // [°]  - From the vertical
    float         OuterOpening = 70.0f;   // [°]
    float         LengthSpread = 0.30f;
    float         DryShare     = 0.25f;   // [0-1]
    Axis3D        Dry          {};
    uint32_t      CulmCount    = 20u;
    RacemeProfile Culm         {};
    float         CulmOpening  = 24.0f;   // [°]  - Outermost culms
    RootProfile   Root         {};
    Axis3D        CrownPigment {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

using TipRule = std::function<void(const GraftSeat& Seat, Axis3D Heading, uint32_t Level, GrowthRandom& Random)>;

// Grow one limb with everything it carries. Tip, when present, receives the open end of limbs of the last level.
void GrowLimb(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const WoodProfile& Profile, uint32_t Level, float Length, float Radius, const TipRule& Tip, GrowthRandom& Random);

// Taproot, crown or trunk, and all limbs.
void GrowWoodyPlant(GraftedSite& Site, const WoodProfile& Profile, const TipRule& Tip = {});

void GrowTuft(GraftedSite& Site, const TuftProfile& Profile);

} // namespace Frontier::GeometrySpace::Grafted
