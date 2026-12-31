/*============================================================================================================================================
                                                           SUCCULENTGROWTH.H
============================================================================================================================================*/
// 🧩 Ribbed and tubercled bodies, areoles, pads, jointed chollas and living stones

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/OrganGrowth.h"

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        SETTINGS
//------------------------------------------------------------------------------------------------------------------------

struct GrowthSettings
{
    uint32_t Seed      = 1u;    // [-]   - Individual
    float    Detail    = 1.0f;  // [-]   - Multiplier on ring and column counts
    float    Maturity  = 1.0f;  // [0-1] - Size and number of organs
    float    Flowering = 1.0f;  // [0-1] - Share of flowers and fruit
    float    Drought   = 0.0f;  // [0-1] - Shrunken tissue, lost leaves, bleached colour
};

//------------------------------------------------------------------------------------------------------------------------
//                                                         AREOLES
//------------------------------------------------------------------------------------------------------------------------

struct AreoleShape
{
    float      Radius        = 0.005f;                  // [m]
    float      Relief        = 0.35f;                   // [-]   - Height of the felt pad over Radius
    Axis3D     Wool          { 0.45f, 0.36f, 0.24f };   // [0-1]
    uint32_t   Radials       = 8u;                      // [cnt] - Spines around the edge
    uint32_t   Centrals      = 2u;                      // [cnt] - Spines on the pad
    bool       Principal     = true;                    // [-]   - One strong spine from the middle
    ThornShape Radial        {};
    ThornShape Central       {};
    ThornShape Main          {};
    float      RadialSpread  = 1.25f;                   // [rad] - Against the surface normal
    float      CentralSpread = 0.65f;                   // [rad]
    float      MainLean      = 0.35f;                   // [rad] - Downward lean of the principal spine
    float      SpreadNoise   = 0.12f;                   // [rad]
};

void GrowAreole(ContiguousSurface& Skin, const Port& Opening, const AreoleShape& Shape, Axis3D Upward, float Scale, GrowthRandom& Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                         BODIES
//------------------------------------------------------------------------------------------------------------------------

struct BodyShape
{
    float    Height         = 0.30f;  // [m]     - Along the axis
    float    Radius         = 0.10f;  // [m]     - Over the ribs
    float    FootRatio      = 0.60f;  // [-]     - Girth where the body starts
    float    WidestPosition = 0.35f;  // [0-1]   - Below it the body narrows toward the foot
    float    DomeShare      = 0.40f;  // [0-1]   - Part of the height that closes the top
    float    DomePower      = 2.0f;   // [-]     - Higher = flatter top
    float    ApexSink       = 0.10f;  // [-]     - Depth of the woolly centre over Radius
    uint32_t Ribs           = 13u;
    uint32_t Finesse        = 1u;     // [-]     - Extra rings and columns per areole for small bodies seen up close
    float    RibDepth       = 0.18f;  // [-]     - Over Radius
    float    RibPower       = 1.25f;  // [-]     - 1 = sharp crest, 2 = round crest
    float    Spacing        = 0.02f;  // [m]     - Between areoles along a rib
    bool     Staggered      = false;  // [-]     - Every second tier turns by half a rib
    float    Tubercle       = 0.04f;  // [-]     - Swelling below each areole over Radius
    float    Spiral         = 0.0f;   // [rad/m] - Slow turn of the ribs
    float    Rise           = 0.0f;   // [rad/m] - Turn toward the sky, for arms
    float    RiseOnset      = 0.0f;   // [0-1]   - Part of the axis that stays straight before the turn
    bool     Prostrate      = false;  // [-]     - The axis never sinks below its own radius
    float    Wander         = 0.02f;  // [rad]   - Unevenness of the axis
    float    Constriction   = 0.0f;   // [-]     - Depth of yearly growth rings
    float    ConstrictionSpacing = 0.25f; // [m]
    Axis3D   Pigment        { 0.10f, 0.19f, 0.07f };
    Axis3D   ValleyPigment  { 0.06f, 0.13f, 0.05f };
    Axis3D   YoungPigment   { 0.16f, 0.28f, 0.09f };
    Axis3D   CorkPigment    { 0.28f, 0.21f, 0.14f };
    float    CorkHeight     = 0.03f;  // [m]     - Old bark at the foot
    Axis3D   FleckPigment   { 0.6f, 0.6f, 0.52f };
    float    FleckShare     = 0.0f;   // [0-1]   - Area under woolly flecks
    float    FleckSize      = 0.0015f;// [m]
    float    BandShare      = 0.0f;   // [0-1]   - Cross bands, as on Euphorbia obesa
    Axis3D   BandPigment    { 0.2f, 0.1f, 0.08f };
    float    WoolHeight     = 0.10f;  // [-]     - Crown wool over Radius
    Axis3D   WoolPigment    { 0.55f, 0.48f, 0.36f };
    float    CephaliumRadius = 0.0f;  // [-]     - Cylindrical woolly cap over Radius; 0 = none
    uint32_t CephaliumBristles = 0u;  // [cnt]
    ThornShape CephaliumBristle {};
};

struct Body
{
    Lattice               Skin      {};
    std::vector<Carriage> Rings     {};  // [m]   - Centre of every ring
    std::vector<float>    Radii     {};  // [m]
    uint32_t              Tiers     = 0u; // [cnt] - Areoles along a rib
    uint32_t              TierRows  = 4u; // [cnt] - Rings per areole
    uint32_t              RibCells  = 6u; // [cnt] - Columns per rib
    uint32_t              Ribs      = 0u;
    uint32_t              Finesse   = 1u; // [-]  - Half width of an areole opening in cells
    bool                  Staggered = false;
    float                 Radius    = 0.0f; // [m]
    float                 RowRise   = 0.0f; // [m] - Distance between rings along the surface
};

[[nodiscard]] Body GrowBody(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const BodyShape& Shape, GrowthRandom Random);
[[nodiscard]] Port OpenAreole(const ContiguousSurface& Skin, Body& Bearer, uint32_t Tier, uint32_t Rib);
void GrowAreoles(ContiguousSurface& Skin, Body& Bearer, const AreoleShape& Shape, uint32_t FirstTier, float FootShare, GrowthRandom Random);
void FinishBody(ContiguousSurface& Skin, Body& Bearer, const BodyShape& Shape);

//------------------------------------------------------------------------------------------------------------------------
//                                                      GROWTH PLANS
//------------------------------------------------------------------------------------------------------------------------

// One or many ribbed stems, with arms, joints, flowers and fruit.
struct CereusPlan
{
    BodyShape   Stem          {};
    AreoleShape Areole        {};
    uint32_t    Stems         = 1u;
    float       StandRadius   = 0.10f; // [m]
    float       Splay         = 0.35f; // [rad] - Lean of the outermost stem
    float       EdgeHeight    = 0.70f; // [-]   - Height of the outermost stem
    uint32_t    Arms          = 0u;
    float       ArmFrom       = 0.40f; // [0-1] - Along the stem
    float       ArmTo         = 0.70f;
    float       ArmLength     = 1.2f;  // [m]
    float       ArmRadius     = 0.12f; // [m]
    float       ArmSweep      = 3.9f;  // [-]   - Radius of the bend at the foot of an arm over ArmRadius
    float       ArmSpines     = 1.0f;  // [-]   - Spine length on the arms over the stem
    bool        Creeping      = false; // [-]   - Stems lie on the soil and lift only their tips
    uint32_t    JointTiers    = 0u;    // [cnt] - Generations of joints for chollas
    uint32_t    JointsPerTier = 3u;
    float       JointLength   = 0.12f; // [m]
    float       JointRadius   = 0.022f;// [m]
    float       JointAngle    = 0.9f;  // [rad]
    FlowerShape Flower        {};
    uint32_t    Flowers       = 0u;    // [cnt] - Per stem
    float       FlowerShare   = 1.0f;  // [0-1] - Stems that flower at all
    uint32_t    FlowerTier    = 2u;    // [cnt] - Areoles below the crown
    float       FlowerLift    = 0.5f;  // [-]   - 0 = along the surface normal, 1 = along the stem
    FruitShape  Fruit         {};
    uint32_t    Fruits        = 0u;
    uint32_t    FruitChain    = 0u;    // [cnt] - Fruits that grow from fruits
    float       BeardFrom     = 1.0f;  // [0-1] - Upper share of the stem that switches to BeardAreole
    AreoleShape BeardAreole   {};
    float       Creep         = 0.0f;  // [0-1] - Prostrate stems that hug the sand and lift their tips
    RootShape   Root          {};
};
void GrowCereus(ContiguousSurface& Skin, const GrowthSettings& Settings, const CereusPlan& Plan, GrowthRandom Random);

struct PaddlePlan
{
    float       PadLength   = 0.24f; // [m]
    float       PadWidth    = 0.18f; // [m]
    float       PadDepth    = 0.024f;// [m]
    float       Shoulder    = 0.58f; // [0-1] - Widest place along the pad
    uint32_t    BasePads    = 3u;
    uint32_t    Tiers       = 3u;    // [cnt] - Pads on pads
    uint32_t    PadsPerPad  = 3u;
    float       Splay       = 0.55f; // [rad]
    float       StandRadius = 0.12f; // [m]
    uint32_t    AreolesAcross = 5u;
    AreoleShape Areole      {};
    float       SpineShare  = 1.0f;  // [0-1] - Areoles that carry long spines
    Axis3D      Pigment     { 0.14f, 0.24f, 0.10f };
    Axis3D      EdgePigment { 0.18f, 0.22f, 0.10f };
    Axis3D      YoungPigment{ 0.20f, 0.34f, 0.12f };
    Axis3D      CorkPigment { 0.27f, 0.21f, 0.14f };
    FlowerShape Flower      {};
    uint32_t    Flowers     = 6u;    // [cnt] - On all youngest pads together
    FruitShape  Fruit       {};
    uint32_t    Fruits      = 6u;
    RootShape   Root        {};
};
void GrowOpuntia(ContiguousSurface& Skin, const GrowthSettings& Settings, const PaddlePlan& Plan, GrowthRandom Random);

struct StonePlan
{
    uint32_t    Heads        = 5u;
    float       Radius       = 0.016f; // [m]
    float       Height       = 0.028f; // [m]
    float       StandRadius  = 0.034f; // [m]
    Axis3D      FlankPigment { 0.42f, 0.33f, 0.24f };
    Axis3D      FacePigment  { 0.40f, 0.24f, 0.14f };
    Axis3D      WindowPigment{ 0.12f, 0.055f, 0.03f };
    float       WindowShare  = 0.45f;  // [0-1]
    FlowerShape Flower       {};
    uint32_t    Flowers      = 2u;
    RootShape   Root         {};
};
void GrowLivingStone(ContiguousSurface& Skin, const GrowthSettings& Settings, const StonePlan& Plan, GrowthRandom Random);

} // namespace Frontier::GeometrySpace::Contiguous
