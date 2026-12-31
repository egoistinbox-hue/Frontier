/*============================================================================================================================================
                                                             ORGANGROWTH.H
============================================================================================================================================*/
// 🧩 Organs that fill an opening in a contiguous skin: thorns, blades, flowers, fruits, limbs, crowns and roots

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousSurface.h"

namespace Frontier::GeometrySpace::Contiguous
{

inline constexpr float ϱ = Arboreal::RadiansPerDegree; // [rad/°] - Degree conversion

//------------------------------------------------------------------------------------------------------------------------
//                                                         THORNS
//------------------------------------------------------------------------------------------------------------------------

struct ThornShape
{
    float          Length       = 0.02f;                   // [m]   - Along the curve
    float          LengthSpread = 0.20f;                   // [-]   - Random share of Length
    float          Radius       = 0.0006f;                 // [m]   - At the foot
    float          Hook         = 0.0f;                    // [rad] - Bend beyond HookOnset
    float          HookOnset    = 0.75f;                   // [0-1] - Where the hook begins
    float          Flatness     = 1.0f;                    // [-]   - Thickness over width; daggers are below 0.5
    float          Sway         = 0.10f;                   // [rad] - Random bend per segment
    float          Droop        = 0.0f;                    // [rad] - Fall toward the ground over the whole length
    float          KnobRadius   = 0.0f;                    // [m]   - Anther or head at the tip; 0 = pointed
    float          KnobLength   = 0.0f;                    // [m]   - Length of the knob
    uint32_t       Sides        = 4u;                      // [cnt] - Vertices per ring
    uint32_t       Segments     = 3u;                      // [cnt] - Rings
    TissueCategory Tissue       = TissueCategory::Thorn;   // [-]   - Optical response
    Axis3D         FootPigment  { 0.45f, 0.38f, 0.28f };   // [0-1] - Near the skin
    Axis3D         TipPigment   { 0.25f, 0.18f, 0.12f };   // [0-1] - Near the point
    Axis3D         KnobPigment  { 0.70f, 0.50f, 0.10f };   // [0-1] - Pollen
};

void GrowThorn(ContiguousSurface& Skin, std::span<const uint32_t> Foot, Axis3D Position, Axis3D Heading, Axis3D Curl, const ThornShape& Shape, GrowthRandom& Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                         BLADES
//------------------------------------------------------------------------------------------------------------------------

// Closed lamina with two sides and a real margin. Covers petals, grass blades, succulent leaves and spathes.
struct BladeShape
{
    float          Length         = 0.10f;   // [m]     - Along the midrib
    float          Width          = 0.02f;   // [m]     - Widest place, measured flat
    float          Thickness      = 0.0006f; // [m]     - At the midrib
    float          FootWidth      = 0.40f;   // [-]     - Width at the foot over Width
    float          WidestPosition = 0.45f;   // [0-1]   - Along the length
    float          TipPower       = 2.0f;    // [-]     - Higher = blunter shoulders
    float          TipExponent    = 0.90f;   // [-]     - Higher = longer point
    float          Keel           = 0.0f;    // [m]     - Extra depth below the midrib
    float          Bend           = 0.0f;    // [rad]   - Total bend away from the upper side
    float          BendOnset      = 1.3f;    // [-]     - Higher = bends near the tip
    float          Droop          = 0.0f;    // [rad]   - Fall toward the ground
    float          Fold           = 0.0f;    // [rad]   - Half angle of the gutter at the foot; π rolls the blade shut
    float          FoldTip        = 0.0f;    // [rad]   - The same at the tip
    float          Undulation     = 0.0f;    // [-]     - Ruffle height over half width
    float          Waves          = 5.0f;    // [cnt]   - Ruffles per side
    float          Twist          = 0.0f;    // [rad]   - Turn around the midrib
    float          Notch          = 0.0f;    // [-]     - Depth of a cleft at the tip over Length
    float          Lobing         = 0.0f;    // [-]     - Depth of marginal lobes over half width
    float          LobeCount      = 0.0f;    // [cnt]   - Lobes per side
    float          Ribbing        = 0.0f;    // [m]     - Height of parallel veins
    float          VeinSpacing    = 0.0f;    // [m]     - Between parallel veins; 0 = no visible venation
    uint32_t       ToothCount     = 0u;      // [cnt]   - Marginal teeth per side
    float          ToothFinish    = 0.92f;   // [0-1]   - Last tooth along the length
    ThornShape     Tooth          {};        // [-]     - One marginal tooth
    float          ToothRake      = 0.3f;    // [rad]   - Lean toward the tip; negative teeth point back
    float          SpineLength    = 0.0f;    // [m]     - Terminal spine
    Axis3D         SpinePigment   { 0.03f, 0.018f, 0.012f }; // [0-1]
    uint32_t       ThreadCount    = 0u;      // [cnt]   - Curled marginal fibres per side
    uint32_t       Rows           = 8u;      // [cnt]   - Before Refine
    uint32_t       Columns        = 8u;      // [cnt]   - Around the section, before Refine
    TissueCategory Tissue         = TissueCategory::Lamina;
    Axis3D         FootPigment    { 0.20f, 0.28f, 0.10f };
    Axis3D         Pigment        { 0.10f, 0.20f, 0.06f };
    Axis3D         TipPigment     { 0.12f, 0.20f, 0.06f };
    float          FootFrom       = 0.0f;    // [0-1]   - Foot colour is pure up to here
    float          FootUntil      = 0.42f;   // [0-1]   - and gone from here on
    Axis3D         MarginPigment  { 0.12f, 0.20f, 0.06f };
    float          MarginShare    = 0.0f;    // [0-1]   - Strength of the margin colour
    Axis3D         RibPigment     { 0.20f, 0.28f, 0.12f };
    float          RibShare       = 0.0f;    // [0-1]   - Strength of the midrib colour
    Axis3D         SpeckPigment   { 0.6f, 0.65f, 0.5f };
    float          SpeckShare     = 0.0f;    // [0-1]   - Area covered by pale spots
    float          SpeckSize      = 0.006f;  // [m]     - Diameter of a spot
    float          Variation      = 0.12f;   // [-]     - Brightness noise
    float          WindowShare    = 0.0f;    // [0-1]   - Truncated translucent window at the tip; 0 = pointed
    Axis3D         WindowPigment  { 0.04f, 0.09f, 0.04f }; // [0-1]
};

void GrowBlade(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const BladeShape& Shape, GrowthRandom Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                         LIMBS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr float CaudexFootShare = 0.88f; // [-] - Girth of a swollen trunk at the soil over its widest place
inline constexpr float MeanCrackShare = 0.22f; // [0-1] - Average of the bark furrows; the tone on which a fork ends

struct LimbShape
{
    float          Length      = 0.30f;   // [m]   - Along the axis
    float          FootRadius  = 0.01f;   // [m]
    float          TipRadius   = 0.004f;  // [m]
    float          Taper       = 1.0f;    // [-]   - Exponent of the taper
    float          Flare       = 0.45f;   // [-]   - Widening where the limb leaves its bearer
    float          Wander      = 0.35f;   // [rad] - Random turn over the length
    float          Rise        = 0.0f;    // [rad] - Turn toward Pull over the length
    float          RiseOnset   = 0.0f;    // [0-1] - Part of the length that stays straight before the turn
    Axis3D         Pull        { 0.0f, 0.0f, 1.0f }; // [-] - Direction of the turn
    float          Relief      = 0.0f;    // [-]   - Bark height over radius
    float          ReliefSize  = 0.02f;   // [m]   - Bark plate size
    bool           UprightFoot = false;   // [-]   - The flare begins parallel to the axis, so a trunk continues its root collar without a crease
    float          ReliefLead  = 0.0f;    // [m]   - Smooth start, where the limb continues the skin of a fork
    float          Swelling    = 0.0f;    // [-]   - Bottle shape: extra girth in the lower half
    float          Ringing     = 0.0f;    // [-]   - Height of leaf scars over radius
    float          RingSpacing = 0.03f;   // [m]
    uint32_t       Rows        = 12u;
    uint32_t       Columns     = 10u;
    TissueCategory Tissue      = TissueCategory::Bark;
    Axis3D         FootPigment { 0.20f, 0.16f, 0.12f };
    Axis3D         TipPigment  { 0.18f, 0.20f, 0.10f };
    Axis3D         CrackPigment{ 0.05f, 0.04f, 0.03f };
    float          CrackShare  = 0.4f;    // [0-1] - Darkening in the bark furrows
};

struct Limb
{
    Lattice               Skin  {};
    std::vector<Carriage> Path  {}; // [m] - One per ring
    std::vector<float>    Radii {}; // [m] - One per ring

    [[nodiscard]] Carriage QueryTip() const noexcept { return Path.back(); }
};

[[nodiscard]] Limb GrowLimb(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const LimbShape& Shape, GrowthRandom Random);
[[nodiscard]] Port OpenLimb(ContiguousSurface& Skin, Limb& Bearer, uint32_t Row, Axis3D Outward, float Radius);
void FinishLimb(ContiguousSurface& Skin, Limb& Bearer, float TipLength);

// Direction that leaves a limb at Angle from its axis on the side of Outward.
[[nodiscard]] Axis3D FormulateBranchHeading(const Carriage& Bearer, Axis3D Outward, float Angle) noexcept;

//------------------------------------------------------------------------------------------------------------------------
//                                                        FLOWERS
//------------------------------------------------------------------------------------------------------------------------

struct FlowerShape
{
    float      TubeLength    = 0.004f;  // [m]   - Ovary and floral tube
    float      TubeRadius    = 0.0015f; // [m]   - At the foot
    float      ThroatRadius  = 0.003f;  // [m]   - Where the petals leave
    float      TubeBulge     = 0.0f;    // [-]   - Swollen ovary
    Axis3D     TubePigment   { 0.12f, 0.20f, 0.06f };
    Axis3D     ThroatPigment { 0.16f, 0.22f, 0.06f };
    uint32_t   ScaleCount    = 0u;      // [cnt] - Bracts on the tube
    BladeShape Scale         {};
    uint32_t   Petals        = 5u;      // [cnt] - Per whorl
    uint32_t   Whorls        = 1u;      // [cnt]
    float      Opening       = 1.2f;    // [rad] - Outer petals against the axis
    float      OpeningStep   = 0.30f;   // [rad] - Each inner whorl stands steeper
    float      InnerScale    = 0.92f;   // [-]   - Length of each inner whorl over the one outside it
    BladeShape Petal         { .Rows = 7u, .Columns = 8u, .Tissue = TissueCategory::Petal };
    Axis3D     InnerPigment  { 0.0f, 0.0f, 0.0f }; // [0-1] - Colour of inner whorls; black = as outside
    float      UpperScale    = 1.0f;    // [-]   - Pea flowers: standard,
    float      LateralScale  = 1.0f;    // [-]   -              wings,
    float      LowerScale    = 1.0f;    // [-]   -              keel
    Axis3D     BossPigment   { 0.0f, 0.0f, 0.0f }; // [0-1] - Dark swelling at the foot of the upper petal
    bool       BossEnabled   = false;   // [-]
    uint32_t   Stamens       = 5u;
    ThornShape Stamen        { .Length = 0.008f, .Radius = 0.0002f, .KnobRadius = 0.0005f, .KnobLength = 0.0012f, .Segments = 2u, .Tissue = TissueCategory::Anther };
    float      StamenSpread  = 0.5f;    // [rad]
    float      StyleLength   = 0.0f;    // [m]
    float      StyleRadius   = 0.0005f; // [m]
    uint32_t   StigmaLobes   = 0u;
    float      StigmaLength  = 0.003f;  // [m]
    Axis3D     StylePigment  { 0.5f, 0.5f, 0.25f };
    Axis3D     StigmaPigment { 0.35f, 0.5f, 0.15f };
    float      DiscHeight    = 0.0f;    // [m]   - Dome of disc florets; 0 = open cup
    Axis3D     DiscPigment   { 0.55f, 0.30f, 0.02f };
    float      FloretLength  = 0.0f;    // [m]   - Height of one disc floret
};

void GrowFlower(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const FlowerShape& Shape, GrowthRandom Random, float Scale = 1.0f, float Openness = 1.0f);

//------------------------------------------------------------------------------------------------------------------------
//                                                         FRUITS
//------------------------------------------------------------------------------------------------------------------------

struct FruitShape
{
    float          Length       = 0.02f;
    float          Radius       = 0.008f;
    float          FootRatio    = 0.45f;  // [-]   - Neck over Radius
    float          TipRatio     = 0.35f;  // [-]   - Navel or beak over Radius
    float          Curve        = 0.0f;   // [rad] - Bend toward the facing side
    float          Flatness     = 1.0f;   // [-]   - Pods are far below 1
    uint32_t       Ribs         = 0u;
    float          RibDepth     = 0.0f;   // [-]
    uint32_t       Seeds        = 0u;     // [cnt] - Constrictions of a pod
    float          SeedRelief   = 0.0f;   // [-]
    float          Coil         = 0.0f;   // [rad] - Sideways coil of a pod
    float          BeakLength   = 0.0f;   // [m]   - Withered flower or style
    float          BeakRadius   = 0.0f;   // [m]
    uint32_t       ThornCount   = 0u;     // [cnt] - Spines or hairs all over
    ThornShape     Thorn        {};
    uint32_t       Rows         = 9u;
    uint32_t       Columns      = 10u;
    TissueCategory Tissue       = TissueCategory::Fruit;
    Axis3D         FootPigment  { 0.10f, 0.20f, 0.05f };
    Axis3D         Pigment      { 0.30f, 0.05f, 0.05f };
    Axis3D         TipPigment   { 0.25f, 0.08f, 0.05f };
    Axis3D         BeakPigment  { 0.05f, 0.035f, 0.02f };
    Axis3D         StripePigment{ 0.0f, 0.0f, 0.0f };
    float          StripeShare  = 0.0f;   // [0-1] - Broken stripes along the fruit
};

void GrowFruit(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const FruitShape& Shape, GrowthRandom Random, float Scale = 1.0f);

//------------------------------------------------------------------------------------------------------------------------
//                                                    CROWNS AND ROOTS
//------------------------------------------------------------------------------------------------------------------------

// Low dome that opens upward into shoots and downward into roots. Rows run from the soil edge to the centre.
struct Crown
{
    Lattice Skin    {};
    Axis3D  Centre  {};       // [m]
    float   Radius  = 0.1f;   // [m]
    float   Height  = 0.02f;  // [m]
    Axis3D  Pigment {};
};

[[nodiscard]] Crown GrowCrown(ContiguousSurface& Skin, Axis3D Centre, float Radius, float Height, uint32_t Rows, uint32_t Columns, Axis3D Pigment, TissueCategory Tissue, GrowthRandom Random);
[[nodiscard]] Port OpenCrown(ContiguousSurface& Skin, Crown& Bearer, float Remoteness, float Azimuth, float Radius);
void FinishCrown(ContiguousSurface& Skin, Crown& Bearer);

struct RootShape
{
    float    TapLength     = 0.40f;  // [m]
    float    TapSpread     = 1.0f;   // [-]   - Girth of the root crown over the footing
    float    TapTip        = 0.12f;  // [-]   - Girth at the tip over the footing
    uint32_t LateralCount  = 10u;
    float    LateralLength = 0.50f;  // [m]
    float    LateralRadius = 0.10f;  // [-]   - Over the footing radius
    float    LateralDip    = 0.25f;  // [rad] - Below the horizontal
    uint32_t BranchCount   = 3u;     // [cnt] - Side roots per lateral
    Axis3D   Pigment       { 0.23f, 0.15f, 0.09f };
    Axis3D   TipPigment    { 0.42f, 0.32f, 0.20f };
};

void GrowRoots(ContiguousSurface& Skin, const Rim& Footing, Axis3D Centre, float Radius, const RootShape& Shape, GrowthRandom Random);

} // namespace Frontier::GeometrySpace::Contiguous
