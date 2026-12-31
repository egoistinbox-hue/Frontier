/*============================================================================================================================================
                                                           THALLUSGROWTH.H
============================================================================================================================================*/
// 🧩 Recursive growth of stipes, blades, bladders, holdfasts and rhizomes: every organ leaves an opening of its bearer, so a plant is one skin

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineSpecies.h"

#include <memory>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       KNOT CURVES
//------------------------------------------------------------------------------------------------------------------------

struct Knot
{
    float Along   = 0.0f; // [0-1] - Position on the axis
    float Measure = 1.0f; // [-]   - Multiplier at that position
};

using KnotCurve = std::vector<Knot>; // 📝 Ascending in Along; empty = 1 everywhere

// Monotone cubic through the knots: never overshoots, so a width cannot turn negative between two knots.
[[nodiscard]] float EvaluateKnots(const KnotCurve& Curve, float Along) noexcept;

//------------------------------------------------------------------------------------------------------------------------
//                                                        AXIS SHAPE
//------------------------------------------------------------------------------------------------------------------------

// One tube of rings. Equal half width and depth give a stipe or branch, a small depth gives a two-sided blade.
struct AxisShape
{
    // Extent
    float     Length       = 0.20f;  // [m]
    float     LengthSpread = 0.15f;  // [-]   - Random share of Length
    float     HalfWidth    = 0.01f;  // [m]   - Across the blade
    float     HalfDepth    = 0.01f;  // [m]   - Through the blade
    KnotCurve WidthCurve   {};       // [-]   - Along the axis
    KnotCurve DepthCurve   {};       // [-]   - Along the axis
    float     Fan          = 0.0f;   // [rad] - Half opening of a fan whose rows are arcs around the foot; 0 = strap

    // Course through the water
    float     Bend         = 0.0f;   // [rad] - Turn away from the upper side
    float     Twist        = 0.0f;   // [rad] - Turn around the axis
    float     Wander       = 0.25f;  // [rad] - Smooth random turn
    float     WanderCount  = 2.0f;   // [cnt] - Random bends along the length
    float     Buoyancy     = 0.0f;   // [-]   - Positive = lifted, negative = sinks
    float     Compliance   = 0.0f;   // [-]   - Share of the current in the target heading
    float     Steering     = 0.0f;   // [rad] - Largest turn toward the target heading over the length
    bool      Prostrate    = false;  // [-]   - Rests on the ground instead of growing into it

    // Margin
    float     Ruffle       = 0.0f;   // [-]   - Ruffle height over half width
    float     RuffleCount  = 6.0f;   // [cnt] - Ruffles along the blade
    float     RuffleReach  = 2.4f;   // [-]   - Higher = only the margin is ruffled
    float     Lobing       = 0.0f;   // [-]   - Depth of lobes or teeth over half width
    float     LobeCount    = 0.0f;   // [cnt] - Lobes per side
    float     LobePoint    = 0.0f;   // [0-1] - 0 = rounded lobes, 1 = saw teeth pointing to the tip

    // Face
    float     Channel      = 0.0f;   // [rad] - Half angle of a gutter; positive folds toward the upper side
    float     Midrib       = 0.0f;   // [m]   - Extra half depth on the midline
    float     MidribShare  = 0.10f;  // [-]   - Width of the midrib over half width
    float     Bullation    = 0.0f;   // [m]   - Height of blisters
    float     BullationSize = 0.03f; // [m]   - Spacing of blisters
    float     Relief       = 0.0f;   // [m]   - Warts, pores, bark
    float     ReliefSize   = 0.01f;  // [m]
    float     Articulation = 0.0f;   // [0-1] - Constriction between segments
    float     SegmentCount = 0.0f;   // [cnt] - Segments along the axis
    float     SegmentPower = 5.0f;   // [-]   - Higher = shorter joints
    uint32_t  VesiclePairs = 0u;     // [cnt] - Air vesicles on both sides of the midrib
    float     VesicleRadius = 0.0f;  // [m]
    uint32_t  Rays         = 0u;     // [cnt] - Radial chambers of a cap
    float     RayDepth     = 0.0f;   // [m]
    float     TipRise      = 0.45f;  // [-]   - Height of the closing tip over the last half width; negative = a hollow
    uint32_t  Perforations = 0u;     // [cnt] - Holes through a blade; each adds one handle to the skin

    // Colour
    Axis3D    FootPigment   { 0.12f, 0.08f, 0.02f }; // [0-1]
    Axis3D    MiddlePigment { 0.16f, 0.10f, 0.02f }; // [0-1]
    Axis3D    TipPigment    { 0.22f, 0.15f, 0.03f }; // [0-1]
    float     PigmentFrom   = 0.0f;  // [0-1] - Part of the gradient at the foot; lets a forked thallus share one gradient
    float     PigmentUntil  = 1.0f;  // [0-1] - Part of the gradient at the tip
    Axis3D    MarginPigment { 0.2f, 0.12f, 0.03f };
    float     MarginShare   = 0.0f;  // [0-1]
    Axis3D    RibPigment    { 0.08f, 0.05f, 0.01f };
    float     RibShare      = 0.0f;  // [0-1]
    Axis3D    MottlePigment { 0.06f, 0.04f, 0.01f };
    float     MottleShare   = 0.0f;  // [0-1]
    float     MottleSize    = 0.02f; // [m]
    Axis3D    BandPigment   { 0.5f, 0.5f, 0.4f };
    float     BandShare     = 0.0f;  // [0-1] - Growth bands or pale joints
    float     BandCount     = 0.0f;  // [cnt]
    float     Variation     = 0.14f; // [-]   - Brightness noise
    float     Veins         = 0.0f;  // [cnt] - Parallel veins across the blade

    // Tissue and resolution
    TissueCategory Tissue   = StipeTissue;
    uint32_t  Rows          = 10u;   // [cnt] - Rings before the detail tier
    uint32_t  Columns       = 10u;   // [cnt] - Vertices around the section before the detail tier
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        ORGAN PLAN
//------------------------------------------------------------------------------------------------------------------------

enum class ArrayOrder : uint8_t
{
    Spiral     = 0u, // [-] - Golden angle
    Distichous = 1u, // [-] - Alternating on both margins
    Opposite   = 2u, // [-] - Pairs on both margins
    Whorled    = 3u, // [-] - WhorlSize organs share one ring
    Dorsal     = 4u, // [-] - Single file on the upper side
    Ventral    = 5u, // [-] - Single file on the lower side
    Secund     = 6u, // [-] - Single file on one margin
};

// Row of like organs on one axis.
struct OrganArray
{
    std::shared_ptr<const OrganPlan> Organ {}; // [-]   - What grows out of every opening
    ArrayOrder Order       = ArrayOrder::Spiral;
    uint32_t   Count       = 0u;     // [cnt] - Openings, or whorls
    uint32_t   WhorlSize   = 1u;     // [cnt] - Organs per whorl
    float      From        = 0.1f;   // [0-1] - First organ along the axis
    float      Until       = 0.95f;  // [0-1] - Last organ along the axis
    float      Crowding    = 1.0f;   // [-]   - Above 1 = denser toward Until
    float      FootAngle   = 0.9f;   // [rad] - Away from the axis at From
    float      TipAngle    = 0.6f;   // [rad] - Away from the axis at Until
    float      AngleSpread = 0.15f;  // [rad]
    KnotCurve  LengthCurve {};       // [-]   - Organ size between From (0) and Until (1)
    float      LengthSpread = 0.15f; // [-]
    float      SkipChance  = 0.0f;   // [0-1] - Lost organs
    bool       Coplanar    = false;  // [-]   - Organ keeps the plane of its bearer
};

struct OrganPlan
{
    Carriage                         Launch     {}; // [m]   - Where the first organ of a plant starts; ignored for every other organ
    AxisShape                        Shape      {};
    std::vector<OrganArray>          Arrays     {}; // [-]   - Organs along the axis
    std::shared_ptr<const OrganPlan> Summit     {}; // [-]   - Continues from the last ring
    uint32_t                         Straps     = 1u;   // [cnt] - Divide the last ring; every strap grows Summit
    float                            StrapAngle = 0.4f; // [rad] - Between the outermost straps and the axis
    float                            StrapSpread = 0.12f; // [rad]
    float                            PlaneTurn  = 0.0f; // [rad] - Straps turn around their own axis, which makes a thallus bushy
    float                            EndChance  = 0.0f; // [0-1] - A strap grows Terminal instead
    std::shared_ptr<const OrganPlan> Terminal   {}; // [-]   - Short last segment
};

[[nodiscard]] inline std::shared_ptr<const OrganPlan> Share(OrganPlan Plan) { return std::make_shared<const OrganPlan>(std::move(Plan)); }

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Grow one organ and everything it bears. An empty Foot starts a new closed skin.
void GrowOrgan(MarineSpecimen& Specimen, std::span<const uint32_t> Foot, const Carriage& Start, const OrganPlan& Plan, float Scale, float ReachStart, const MarineSettings& Settings, GrowthRandom Random);

} // namespace Frontier::GeometrySpace::MarineFlora
