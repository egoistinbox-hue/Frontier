/*============================================================================================================================================
                                                            THALLUSFORMULATION.H
============================================================================================================================================*/
// 🧩 Ready-made organs of marine plants: stipes, blades, bladders, holdfasts, crowns, rhizomes and forked thalli

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/ThallusGrowth.h"

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// Thallus that divides again and again in two or three.
struct ForkPlan
{
    AxisShape Segment     {};      // [-]   - One internode between two forks
    AxisShape Tip         {};      // [-]   - Last segment of every branch
    uint32_t  Levels      = 5u;    // [cnt] - Forks from foot to tip
    uint32_t  Straps      = 2u;    // [cnt] - Branches per fork
    float     LengthRatio = 0.85f; // [-]   - Internode over the one below
    float     WidthRatio  = 0.85f; // [-]
    float     StrapAngle  = 0.40f; // [rad]
    float     StrapSpread = 0.12f; // [rad]
    float     PlaneTurn   = 0.0f;  // [rad] - 0 = a fan in one plane
    float     EndChance   = 0.08f; // [0-1] - Branches that end early
};

// Rounded body on the ground that bears haptera on its flank and shoots or one stipe on top.
struct HoldfastPlan
{
    float     Radius        = 0.04f;    // [m]
    float     Height        = 0.03f;    // [m]
    uint32_t  HapteraTiers  = 0u;       // [cnt]
    uint32_t  HapteraWhorl  = 9u;       // [cnt]
    float     HapteraLength = 0.08f;    // [m]
    float     HapteraRadius = 0.003f;   // [m]
    uint32_t  HapteraForks  = 2u;       // [cnt]
    uint32_t  Pigment       = 0x5C4526u;
    std::shared_ptr<const OrganPlan> Summit {}; // [-]   - Single stipe
    float     SummitRadius  = 0.01f;    // [m]   - Of that stipe
    std::shared_ptr<const OrganPlan> Shoot  {}; // [-]   - Many shoots
    uint32_t  ShootTiers    = 0u;       // [cnt]
    uint32_t  ShootWhorl    = 5u;       // [cnt]
    float     OuterAngle    = 1.1f;     // [rad] - Lowest shoots
    float     InnerAngle    = 0.2f;     // [rad] - Topmost shoots
    float     ShootFrom     = 0.25f;    // [0-1]
    KnotCurve ShootCurve    {};         // [-]   - Shoot size from the flank to the top
    uint32_t  Columns       = 18u;      // [cnt]
};

// Creeping axis with shoots above and roots below.
struct RhizomePlan
{
    float     Length       = 0.40f;     // [m]
    float     Radius       = 0.003f;    // [m]
    float     Depth        = 0.015f;    // [m]   - Below the seabed; negative = creeps on top of it
    uint32_t  Pigment      = 0xA88C5Cu;
    TissueCategory Tissue  = HoldfastTissue;
    std::shared_ptr<const OrganPlan> Shoot {};
    uint32_t  Shoots       = 9u;        // [cnt]
    std::shared_ptr<const OrganPlan> Root  {};
    uint32_t  Roots        = 14u;       // [cnt]
    uint32_t  Laterals     = 2u;        // [cnt] - Pairs of side rhizomes
    float     LateralShare = 0.55f;     // [-]   - Their length over Length
    float     LateralAngle = 0.95f;     // [rad]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] AxisShape FormulateStipe(float Length, float FootRadius, float TipRadius, uint32_t FootPigment, uint32_t TipPigment, uint32_t Rows = 10u, uint32_t Columns = 10u);
[[nodiscard]] AxisShape FormulateBlade(float Length, float HalfWidth, float HalfDepth, KnotCurve WidthCurve, uint32_t FootPigment, uint32_t MiddlePigment, uint32_t TipPigment, uint32_t Rows = 24u, uint32_t Columns = 10u);
[[nodiscard]] AxisShape FormulateBladder(float Length, float Radius, uint32_t FootPigment, uint32_t TipPigment, float NeckShare = 0.25f, float TipShare = 0.25f);
[[nodiscard]] AxisShape FormulateFilament(float Length, float Radius, uint32_t FootPigment, uint32_t TipPigment, uint32_t Rows = 6u);

void AssignRoundSection(AxisShape& Shape, float Radius, const KnotCurve& Curve);
void AssignWaterCourse(AxisShape& Shape, float Buoyancy, float Compliance, float Steering);

[[nodiscard]] std::shared_ptr<const OrganPlan> FormulateForking(const ForkPlan& Plan);
[[nodiscard]] OrganPlan                        FormulateHoldfast(const HoldfastPlan& Plan);
[[nodiscard]] OrganPlan                        FormulateRhizome(const RhizomePlan& Plan);
[[nodiscard]] std::shared_ptr<const OrganPlan> FormulateRootHair(float Length, float Radius, uint32_t Pigment);

} // namespace Frontier::GeometrySpace::MarineFlora
