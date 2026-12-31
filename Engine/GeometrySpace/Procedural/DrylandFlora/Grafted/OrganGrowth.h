/*============================================================================================================================================
                                                              ORGANGROWTH.H
============================================================================================================================================*/
// 🧩 Organs that grow from a seat: spines, areoles, blades, flowers, fruits, racemes and roots

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedSpecies.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROFILES
//------------------------------------------------------------------------------------------------------------------------

struct SpineProfile
{
    uint32_t Count         = 0u;       // [cnt] - Spines per areole
    float    Length        = 0.020f;   // [m]
    float    LengthSpread  = 0.25f;    // [-]   - Relative variation
    float    Radius        = 0.0005f;  // [m]   - At the foot
    float    Opening       = 70.0f;    // [°]   - From the areole axis
    float    OpeningSpread = 10.0f;    // [°]
    float    Curve         = 0.0f;     // [°]   - Bend toward the plant
    float    Crook          = 0.0f;     // [°]   - Additional bend of the last fifth
    float    Flatness      = 1.0f;     // [-]   - Thickness relative to width
    float    Droop         = 0.0f;     // [-]   - Pull toward the ground
    Axis3D   Foot          {};
    Axis3D   Shaft         {};
    Axis3D   Tip           {};
    float    Banding       = 0.0f;     // [0-1] - Contrast of growth rings
};

struct AreoleProfile
{
    float        Radius  = 0.0040f; // [m]
    float        Height  = 0.0020f; // [m] - Cushion of felt
    Axis3D       Wool    {};
    SpineProfile Radial  {};
    SpineProfile Central {};
};

// 📝 Every flat organ. The blade is a closed body with two faces and a real edge, never a sheet
struct BladeProfile
{
    float  Length       = 0.10f;  // [m]
    float  Width        = 0.02f;  // [m]
    float  FootWidth    = 0.35f;  // [-]   - Relative to Width
    float  Widest       = 0.45f;  // [0-1] - Position of the largest width
    float  TipShape     = 1.0f;   // [-]   - Below 1 blunt, above 1 drawn out
    float  Notch        = 0.0f;   // [-]   - Depth of an indented tip relative to Length
    float  Thickness    = 0.0010f;// [m]   - At the middle of the foot
    float  TipThickness = 0.5f;   // [-]   - Relative to Thickness
    float  Channel      = 0.10f;  // [-]   - Raised margins relative to the half width
    float  Keel         = 0.0f;   // [-]   - Midrib relief below relative to Thickness
    float  Fall         = 0.0f;   // [°]   - Bend toward the ground, negative rises
    float  FallOnset    = 1.4f;   // [-]
    float  Curl         = 0.0f;   // [°]   - Bend toward the lower side of the blade
    float  Ruffle       = 0.0f;   // [-]   - Waves of the margin relative to the width
    float  Wander       = 0.0f;   // [rad]
    float  Twist        = 0.0f;   // [°]
    Axis3D Foot         {};
    Axis3D Body         {};
    Axis3D Tip          {};
    Axis3D Margin       {};
    float  MarginShare  = 0.0f;   // [0-1] - Strength of the margin pigment
    Axis3D Underside    {};
    float  UnderShare   = 0.0f;   // [0-1]
    float  Streaks      = 0.0f;   // [0-1] - Contrast of longitudinal veins
    float  Imprint      = 0.0f;   // [0-1] - Pressed outline of younger leaves (agaves)
    float  Speckle      = 0.0f;   // [0-1] - Pale spots (aloes)
    float  Rows         = 12.0f;  // [cnt] - Hero segments along
    float  Columns      = 10.0f;  // [cnt] - Hero vertices around
    float  Roughness    = 0.45f;
    float  Translucency = 0.35f;
    float  Grain        = 0.35f;
    // Armed margins and tip
    uint32_t ToothCount   = 0u;      // [cnt] - Per side
    float    ToothLength  = 0.0f;    // [m]
    float    ToothCrook    = 0.0f;    // [°]   - Positive points to the tip
    Axis3D   ToothPigment {};
    float    TerminalSpine = 0.0f;   // [m]
    Axis3D   TerminalPigment {};
    uint32_t FilamentCount = 0u;     // [cnt] - Curling margin fibres per side
    float    FilamentLength = 0.0f;  // [m]
};

struct PetalWhorl
{
    uint32_t     Count   = 5u;    // [cnt]
    float        Opening = 60.0f; // [°]   - From the flower axis
    float        Spread  = 6.0f;  // [°]   - Random opening
    BladeProfile Shape   {};
    float        Turn    = -1.0f; // [0-1] - Fixed place of the first petal, 0.25 = skyward; negative alternates with the whorl before
};

struct FlowerProfile
{
    float                   TubeLength     = 0.010f;  // [m]
    float                   FootRadius     = 0.0020f; // [m]
    float                   ThroatRadius   = 0.0040f; // [m]
    float                   TubeBulge      = 0.0f;    // [-]  - Swollen ovary
    float                   TubeFall       = 0.0f;    // [°]
    Axis3D                  TubePigment    {};
    Axis3D                  ThroatPigment  {};
    std::vector<PetalWhorl> Whorls         {};        // [-]  - Outer to inner
    float                   FusedRadius    = 0.0f;    // [m]  - Corolla grown together into one saucer; 0 = free petals
    float                   FusedRise      = 0.0f;    // [m]  - Height of its rim above the throat
    uint32_t                FusedLobes     = 5u;      // [cnt] - Points on the rim
    Axis3D                  FusedPigment   {};
    Axis3D                  FusedRim       {};
    float                   DiscRadius     = 0.0f;    // [m]  - Capitulum disc; replaces the cup
    float                   DiscHeight     = 0.0f;    // [m]
    float                   DiscCells      = 0.0f;    // [cnt] - Florets around the rim of the disc
    Axis3D                  DiscPigment    {};
    Axis3D                  DiscCentre     {};
    uint32_t                StamenCount    = 0u;
    float                   StamenLength   = 0.010f;
    float                   StamenRadius   = 0.00025f;
    float                   StamenOpening  = 25.0f;   // [°]
    Axis3D                  Filament       {};
    Axis3D                  Anther         {};
    float                   StyleLength    = 0.0f;
    float                   StyleRadius    = 0.0006f;
    uint32_t                StigmaCount    = 0u;
    Axis3D                  Stigma         {};
};

struct FruitProfile
{
    float  Length      = 0.030f; // [m]
    float  Radius      = 0.012f; // [m]
    float  Widest      = 0.50f;  // [0-1]
    float  NeckRadius  = 0.25f;  // [-]  - Foot relative to Radius
    float  TipRadius   = 0.25f;  // [-]  - Before the end closes; larger leaves a flat scar
    float  Ribs        = 0.0f;   // [cnt]
    float  RibRelief   = 0.0f;   // [-]
    float  Flatness    = 1.0f;   // [-]  - Pods are flat
    float  Bend        = 0.0f;   // [°]  - Toward the ground
    float  Wobble      = 0.0f;   // [-]  - Swellings over the seeds
    float  WobbleCount = 0.0f;   // [cnt]
    Axis3D Foot        {};
    Axis3D Body        {};
    Axis3D Tip         {};
    float  Stripes     = 0.0f;   // [0-1] - Contrast of longitudinal stripes
    float  Roughness   = 0.35f;
    float  Rows        = 12.0f;
    float  Columns     = 14.0f;
};

struct RacemeProfile
{
    float         Length       = 0.60f;  // [m]
    float         Radius       = 0.0060f;// [m]
    float         FloretFrom   = 0.45f;  // [0-1] - Bare stalk below
    uint32_t      FloretCount  = 60u;
    float         FloretScale  = 1.0f;
    float         FloretOpening = 60.0f; // [°]  - From the axis; above 90 hangs
    float         YoungOpening = 25.0f;  // [°]  - At the tip
    float         TipScale     = 0.45f;  // [-]  - Buds at the tip
    float         Wander       = 0.02f;
    float         Fall         = 0.0f;   // [°]
    Axis3D        Stalk        {};
    Axis3D        StalkTip     {};
    FlowerProfile Floret       {};
    uint32_t      BranchCount  = 0u;     // [cnt] - Side branches of a panicle
    float         BranchFrom   = 0.35f;  // [0-1]
    float         BranchLength = 0.35f;  // [-]  - Relative to the axis
    float         BranchOpening = 40.0f; // [°]
    float         BranchFall   = -30.0f; // [°]
    uint32_t      BractCount   = 0u;     // [cnt] - Scale leaves on the stalk
    BladeProfile  Bract        {};
    bool          EvenAge      = false;  // [-]   - All florets open together, as in an umbel
};

struct RootProfile
{
    float    Depth         = 0.25f;  // [m]   - Taproot
    float    Taper         = 1.3f;   // [-]   - Above 1 thins early
    float    Bulge         = 0.0f;   // [-]   - Tuberous swelling relative to the crown radius
    uint32_t LateralCount  = 9u;     // [cnt]
    float    LateralLength = 0.50f;  // [m]
    float    LateralRadius = 0.0060f;// [m]
    float    LateralDip    = 14.0f;  // [°]   - Below horizontal
    uint32_t BranchCount   = 5u;     // [cnt] - Rootlets per lateral root
    Axis3D   Pigment       { 0.22f, 0.13f, 0.07f };
    Axis3D   TipPigment    { 0.42f, 0.30f, 0.18f };
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] inline float ConvertDegrees(float Degrees) noexcept { return Degrees * π / 180.0f; }

// Direction that opens from Axis toward Radial by an angle in degrees.
[[nodiscard]] inline Axis3D OpenToward(Axis3D Axis, Axis3D Radial, float Degrees) noexcept
{
    const Axis3D Outward = NormalizeAxis(RejectFrom(Radial, Axis), SelectPerpendicular(Axis));
    return NormalizeAxis(Axis * std::cos(ConvertDegrees(Degrees)) + Outward * std::sin(ConvertDegrees(Degrees)), Axis);
}

void GrowSpine(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, Axis3D Inward, float Length, const SpineProfile& Profile);
void GrowAreole(GraftedSite& Site, const GraftSeat& Seat, const AreoleProfile& Profile, float Scale, GrowthRandom& Random);
void GrowBlade(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, Axis3D UpperSide, const BladeProfile& Profile, float Scale, TissueCategory Category, GrowthRandom& Random);

// Openness 0 = bud, 1 = open flower.
void GrowFlower(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const FlowerProfile& Profile, float Scale, float Openness, GrowthRandom& Random);
void GrowFruit(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const FruitProfile& Profile, float Scale, GrowthRandom& Random);
void GrowRaceme(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, const RacemeProfile& Profile, float Scale, GrowthRandom& Random, uint32_t Level = 0u);
void GrowRoot(GraftedSite& Site, const GraftSeat& Seat, Axis3D Aim, float Length, float Radius, const RootProfile& Profile, uint32_t Level, GrowthRandom& Random);

// Taproot with lateral roots, ending in an open ring of CrownRadius at Elevation. The shoot continues from the returned seat.
// OffshootTurns asks for seats of OffshootRadius on the flank, from which rhizomes carry new shoots.
[[nodiscard]] GraftSeat GrowTaproot(GraftedSite& Site, Axis3D Origin, float CrownRadius, float Elevation, uint32_t Columns, const RootProfile& Profile, std::span<const float> OffshootTurns = {}, float OffshootRadius = 0.0f, std::vector<GraftSeat>* Offshoots = nullptr);

} // namespace Frontier::GeometrySpace::Grafted
