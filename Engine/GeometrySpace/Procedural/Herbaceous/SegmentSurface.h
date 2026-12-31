/*============================================================================================================================================
                                                              SEGMENTSURFACE.H
============================================================================================================================================*/
// 🧩 Fern leaf tissue: vein-aligned segments, lobed ribbons, fan segments, sori, chaff and spore grains

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FrondAxis.h"

#include <cstdint>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class SorusArrangement : uint8_t
{
    Absent   = 0u, // [-] - Sterile tissue
    Medial   = 1u, // [-] - Round sori in one row on each side of the midvein (sword ferns, marsh fern)
    Marginal = 2u, // [-] - One cup where each vein meets the margin (Dicksonia)
    Linear   = 3u, // [-] - Ridges along the lateral veins (bird's-nest fern, lady fern)
    Reflexed = 4u, // [-] - Margin flaps folded over the spores (maidenhair, bracken)
    Costal   = 5u, // [-] - Links of a chain pressed against the midvein (chain fern)
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 One ultimate segment: a pinna of a sword fern, a pinnule of a royal fern or a lobe of a tree fern
struct SegmentProfile
{
    float    Width          = 0.34f; // [-]   - Greatest width relative to length, or to the spacing of its neighbours when Adnation > 0
    float    Adnation       = 0.0f;  // [0-1] - Share of the spacing joined to the axis: 0 = stalked, 1 = neighbours run together
    float    StalkLength    = 0.0f;  // [-]   - Bare stalk relative to length
    float    WidestPosition = 0.30f; // [0-1] - Position of the greatest width
    float    FootWidth      = 0.55f; // [-]   - Width at the foot relative to the greatest width
    float    TipShape       = 3.0f;  // [-]   - Higher values keep the blade broad until close to its tip
    float    TipPoint       = 0.55f; // [-]   - 0.5 = rounded tip, 1 = pointed tip
    float    Acroscopic     = 1.0f;  // [-]   - Width of the half facing the end of the axis; the other half takes 2 - Acroscopic
    float    Auricle        = 0.0f;  // [-]   - Ear beside the stalk on that half, relative to the half width
    float    Sickle         = 0.10f; // [-]   - In-plane bend toward the end of the axis
    float    Fold           = 8.0f;  // [°]   - Rise of both halves above the midvein
    float    Convexity      = 0.14f; // [-]   - Swelling of the tissue between midvein and margin
    float    MarginRoll     = 0.0f;  // [-]   - Margin rolled toward the lower side
    float    Droop          = 0.10f; // [-]   - Fall of the tip relative to length
    uint32_t VeinPairs      = 6u;    // [cnt] - Lateral veins on each side; teeth and scallops sit at their ends
    float    VeinRelief     = 0.05f; // [-]   - Depth of the veins relative to the half width
    float    VeinSlant      = 0.24f; // [-]   - Forward run of a lateral vein relative to the length
    float    CutDepth       = 0.0f;  // [-]   - Depth of margin teeth or scallops relative to the half width
    float    CutRoundness   = 0.0f;  // [0-1] - 0 = sharp teeth, 1 = rounded scallops
    float    CutLean        = 0.60f; // [-]   - Forward lean of the teeth
    float    CutBias        = 1.0f;  // [0-1] - Strength of the cuts on the half facing away from the axis end
    float    Undulation     = 0.0f;  // [-]   - Margin waves relative to the half width
    float    WaveCount      = 3.0f;  // [cnt] - Margin waves along the blade
    float    Coarseness     = 1.0f;  // [-]   - Multiplier on the preferred edge length, for fronds with tens of thousands of segments
    float    FanAngle       = 0.0f;  // [°]   - Above 0 the segment is a fan with this half opening (southern maidenhair)
    Axis3D   VeinTint       { 1.22f, 1.18f, 1.08f }; // [-] - Pigment multiplier along the midvein
    Axis3D   MarginTint     { 1.0f, 1.0f, 1.0f };    // [-] - Pigment multiplier at the margin
};

struct SorusProfile
{
    SorusArrangement Arrangement = SorusArrangement::Absent;
    float            Share       = 0.60f;                   // [0-1] - Fronds that carry spores
    float            Start       = 0.35f;                   // [0-1] - Position along the blade above which sori appear
    float            Radius      = 0.0008f;                 // [m]   - Single sorus
    float            Position    = 0.50f;                   // [0-1] - Distance from midvein to margin
    Axis3D           Pigment     { 0.255f, 0.085f, 0.030f }; // [0-1] - Ripe sporangia
};

struct SegmentPlacement
{
    LeafBasis           Basis      {};         // [m]   - Foot of the segment: Heading toward the tip, Facing the upper side
    float               Length     = 0.01f;    // [m]   - Blade length
    float               HalfWidth  = 0.002f;   // [m]   - Greatest half width
    float               FootHalf   = 0.0f;     // [m]   - Half of the spacing joined to the axis; 0 = free foot
    float               Acroscopic = 1.0f;     // [-]   - Sign of Sideways that points toward the end of the supporting axis
    float               Crumple    = 0.0f;     // [0-1] - Curling of dead or unopened tissue
    float               Wither     = 0.0f;     // [0-1] - Position along the frond compared against LaminaSite::Withering
    Axis3D              Pigment    {};         // [0-1] - Living tissue
    const SorusProfile* Sorus      = nullptr;  // [-]   - Null on sterile segments
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Relative length of laterals and blades: 1 at Widest, FootShare at the foot, 0 at the tip.
[[nodiscard]] float EvaluateReach(
    float Fraction,
    float FootShare,
    float WidestPosition,
    float FootShape,
    float TipShape,
    float TipPoint) noexcept;

// Construct one segment on a grid whose rows follow the lateral veins, so relief, teeth and colour share the same lines.
void AppendSegment(
    PlantSite&              Site,
    const LaminaSite&       Leaf,
    const SegmentProfile&   Profile,
    const SegmentPlacement& Place,
    GrowthRandom&           Random,
    uint32_t                TissueOrgan,
    uint32_t                FertileOrgan);

// Construct a whole lobed axis as one ribbon. Used where single lobes would fall below the preferred edge length.
void AppendLobedRibbon(
    PlantSite&            Site,
    const LaminaSite&     Leaf,
    const SegmentProfile& Profile,
    const AxisTrace&      Axis,
    float                 StartFraction,
    uint32_t              LobeCount,
    float                 LobeLength,
    float                 LobeAngle,
    float                 FootShare,
    float                 WidestPosition,
    float                 TipShape,
    float                 Wither,
    float                 Crumple,
    Axis3D                Pigment,
    uint32_t              OrganIndex);

// Loft a slender open stalk along part of an axis: costae, pinnule stalks and hair-fine rachises.
void AppendCosta(
    PlantSite&       Site,
    const AxisTrace& Axis,
    float            FootRadius,
    float            TipRadius,
    Axis3D           FootPigment,
    Axis3D           TipPigment,
    uint32_t         SideCount,
    uint32_t         OrganIndex);

// Append one curved scale, hair or strand.
void AppendChaff(
    PlantSite& Site,
    Axis3D     Foot,
    Axis3D     Direction,
    Axis3D     Normal,
    float      Length,
    float      Width,
    float      Curl,
    Axis3D     Pigment,
    uint32_t   OrganIndex);

// Append one closed grain: sporangia, beads of sensitive fern, achenes. Elongation stretches it along Heading.
void AppendGrain(
    PlantSite& Site,
    Axis3D     Centre,
    Axis3D     Heading,
    float      Radius,
    float      Elongation,
    Axis3D     Pigment,
    uint32_t   OrganIndex);

} // namespace Frontier::GeometrySpace::Herbaceous
