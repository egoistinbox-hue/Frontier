/*============================================================================================================================================
                                                             SUCCULENTGROWTH.H
============================================================================================================================================*/
// 🧩 Water-storing shoots: ribbed and tubercled bodies, flat pads, leaf rosettes and the crown from which several shoots rise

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

struct SeatRequest
{
    float Along  = 0.5f; // [0-1] - Share of the way from foot to tip
    float Turn   = 0.0f; // [0-1] - Around the body
    float Radius = 0.0f; // [m]   - Size of the opening
};

struct BlossomPlacement
{
    const FlowerProfile* Flower = nullptr;
    const FruitProfile*  Fruit  = nullptr;
    float                From   = 0.80f; // [0-1] - Zone of the body that flowers
    float                To     = 0.95f; // [0-1]
    float                Share  = 0.30f; // [0-1] - Areoles of the zone that bear a flower at full flowering
    float                Scale  = 1.0f;
};

struct BodyProfile
{
    float         Height        = 1.0f;   // [m]
    float         Radius        = 0.15f;  // [m]
    float         FootShare     = 0.70f;  // [-]   - Radius at the foot relative to Radius
    float         FootLength    = 0.20f;  // [-]   - Relative to Height
    float         DomeHeight    = 1.0f;   // [-]   - Relative to Radius
    float         Dent          = 0.0f;   // [-]   - Sunken crown relative to Radius
    uint32_t      RibCount      = 12u;    // [cnt]
    float         RibDepth      = 0.18f;  // [-]
    float         RibSharpness  = 1.5f;   // [-]   - 1 acute, 2 rounded
    float         RibTwist      = 0.0f;   // [1/m] - Turns per metre
    float         Spacing       = 0.030f; // [m]   - Between areoles of one rib
    float         Notch         = 0.04f;  // [-]   - Constriction between areoles; high settings divide a rib into tubercles
    float         Constriction  = 0.0f;   // [-]   - Annual growth joints
    float         ConstrictionSpacing = 0.5f; // [m]
    float         ColumnsPerRib = 8.0f;   // [cnt]
    Axis3D        Crest         {};
    Axis3D        Furrow        {};
    Axis3D        Young         {};
    Axis3D        Cork          {};
    float         CorkShare     = 0.10f;  // [0-1] - Part of the body turned to bark
    float         Mottle        = 0.0f;   // [0-1] - Pale flecks (Astrophytum)
    float         BandShare     = 0.0f;   // [0-1] - Strength of cross bands (Euphorbia obesa)
    Axis3D        Band          {};
    float         Roughness     = 0.50f;
    float         Grain         = 0.35f;
    AreoleProfile Areole        {};
    float         BareBelow     = 0.0f;   // [0-1] - Old areoles that lost their spines
    float         CrownWool     = 0.0f;   // [0-1] - Share of the body wrapped in felt at the tip
    float         TipShare      = 1.0f;   // [-]   - Radius below the dome relative to Radius
    bool          OpenCrown     = false;  // [-]   - Append the seat at the tip to the results instead of closing it
};

struct PadProfile
{
    float         Length      = 0.24f;  // [m]
    float         Width       = 0.18f;  // [m]
    float         Thickness   = 0.020f; // [m]
    float         FootWidth   = 0.035f; // [m]
    float         Obovate     = 0.18f;  // [-]   - Widest above the middle
    float         Spacing     = 0.028f; // [m]   - Between areoles
    float         Relief      = 0.10f;  // [-]   - Bumps under the areoles relative to Thickness
    float         Wrinkle     = 0.0f;   // [-]
    Axis3D        Body        {};
    Axis3D        Young       {};
    Axis3D        Margin      {};
    AreoleProfile Areole      {};
    float         SpinyFrom   = 0.0f;   // [0-1] - Lower areoles without spines
};

struct RosetteProfile
{
    uint32_t     LeafCount   = 36u;
    float        StemRadius  = 0.05f;  // [m]
    float        StemHeight  = 0.04f;  // [m]
    float        DomeHeight  = 0.9f;   // [-]   - Relative to StemRadius
    float        OuterAngle  = 8.0f;   // [°]   - Elevation of the oldest leaves
    float        InnerAngle  = 82.0f;  // [°]   - Elevation of the youngest leaves
    float        AngleSpread = 5.0f;   // [°]
    float        OuterScale  = 0.85f;
    float        InnerScale  = 0.35f;
    float        TurnStep    = 0.381966f; // [-] - Phyllotaxis; 0.5 makes two ranks, 0.34 three spiral ranks
    BladeProfile Leaf        {};
    float        DryShare    = 0.0f;   // [0-1] - Dead leaves that stay on the stem
    Axis3D       DryPigment  {};
    float        DryAngle    = -65.0f; // [°]
    Axis3D       StemPigment {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Grow a ribbed body from Seat along Course. Returns one seat per request, vacant where no space was left.
[[nodiscard]] std::vector<GraftSeat> GrowBody(GraftedSite& Site, const GraftSeat& Seat, const BodyProfile& Profile, AxisCourse Course, const BlossomPlacement& Blossom, std::span<const SeatRequest> Requests, GrowthRandom& Random);

[[nodiscard]] std::vector<GraftSeat> GrowPad(GraftedSite& Site, const GraftSeat& Seat, const PadProfile& Profile, Axis3D Aim, Axis3D Flank, std::span<const SeatRequest> Requests, GrowthRandom& Random);

// Leaves on a short dome. Returns the seat in the centre, from which an inflorescence may rise. It must be used or closed.
[[nodiscard]] GraftSeat GrowRosette(GraftedSite& Site, const GraftSeat& Seat, const RosetteProfile& Profile, float Scale, GrowthRandom& Random);

// A low dome divided into cells: the common foot of tussocks, shrubs, clumps and herbs.
[[nodiscard]] LoftGrid GrowCrown(GraftedSite& Site, const GraftSeat& Seat, float Radius, float Height, uint32_t Columns, uint32_t Rows, Axis3D Pigment, TissueCategory Category);

} // namespace Frontier::GeometrySpace::Grafted
