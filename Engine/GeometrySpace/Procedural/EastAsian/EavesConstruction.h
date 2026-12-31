/*============================================================================================================================================
                                                            EAVESCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Bracket clusters, swept tiled roofs with lifted corners, and carved pedestals: the parts a lantern shares with a hall

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/TimberJoinery.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Sized by one timber grade, as the building manuals do: every block and arm is a multiple of it
struct BracketSpecification
{
    float           TimberGrade    = 0.10f; // [m]   - Breadth of an arm. About 0.10 for a hall, 0.004 for a lantern
    uint32_t        TierCount      = 1u;    // [cnt] - Arms stepping outward, one above the other
    float           LateralReach   = 3.2f;  // [-]   - Half length of the arms along the wall, in timber grades
    StockAppearance ArmPigment     { { 0.030f, 0.115f, 0.085f }, FinishCategory::Lacquer, 0.08f };
};

// 📝 Works on any convex plan. A rectangle whose crown offset reaches half its depth closes into a hipped ridge
struct EavesSpecification
{
    float           EavesOffset     = 0.9f;   // [m]   - Overhang beyond the plan
    float           CrownOffset     = -1.0f;  // [m]   - Where the slope ends, measured inward from the plan
    float           EavesHeight     = 3.0f;   // [m]   - Upper face of the tiles at the middle of a side
    float           CrownHeight     = 4.6f;   // [m]
    float           CornerLift      = 0.35f;  // [m]   - Rise of the corner tips
    float           CornerFlare     = 0.10f;  // [-]   - Extra reach of the corner tips
    float           Straightness    = 0.42f;  // [0-1] - 1 gives a flat slope, 0 the deepest sag
    uint32_t        TileCount       = 14u;    // [cnt] - Tile rolls on the longest side
    float           BoardThickness  = 0.05f;  // [m]
    uint32_t        FirstSide       = 0u;     // [idx] - A lean-to against a wall covers only some of the sides
    uint32_t        SideCount       = 0u;     // [cnt] - 0 covers every side
    bool            RaftersEnabled  = true;   // [-]
    bool            BeastsEnabled   = false;  // [-]   - Dragon heads on the hips
    StockAppearance Tile            { { 0.052f, 0.057f, 0.064f }, FinishCategory::ClayTile, 0.25f };
    StockAppearance Ridge           { { 0.052f, 0.057f, 0.064f }, FinishCategory::ClayTile, 0.25f };
};

struct EavesOutline
{
    std::vector<Axis3D> CornerTips {}; // [m] - Underside of each lifted corner, where wind bells hang
    float               RollRadius = 0.0f; // [m]
};

struct PedestalSpecification
{
    float           Height       = 0.9f; // [m]
    float           WaistInset   = 0.16f;// [m]   - How far the waist stands back
    uint32_t        PetalCount   = 24u;  // [cnt] - Lotus petals above and below the waist
    StockAppearance Stone        { { 0.56f, 0.54f, 0.49f }, FinishCategory::DressedStone, 0.12f };
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] float MeasureBracketHeight(const BracketSpecification& Specification) noexcept;    // [m] - Seat to the top of the uppermost blocks
[[nodiscard]] float MeasureBracketReach(const BracketSpecification& Specification) noexcept;     // [m] - Outward projection

// One cluster, standing on Seat.Origin and stepping towards Seat.Outward.
void AdmitBracketCluster(JoineryBench& Bench, const PlaneSeat& Seat, const BracketSpecification& Specification);

// Clusters on every post corner plus IntermediateCount more on each side.
void AdmitBracketRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, uint32_t IntermediateCount, const BracketSpecification& Specification);

// A point on the upper roof surface. Lateral runs from −1 to 1 along the side, Descent from 0 at the crown to 1 at the eaves.
[[nodiscard]] Axis3D EvaluateEaves(const PlanFigure& Plan, const EavesSpecification& Specification, uint32_t Side, float Lateral, float Descent) noexcept;

[[nodiscard]] EavesOutline AdmitEaves(JoineryBench& Bench, const PlanFigure& Plan, const EavesSpecification& Specification);

// Sumeru pedestal, 须弥座: plinth, falling lotus, waist, rising lotus, cornice. Returns its upper height.
float AdmitPedestal(JoineryBench& Bench, const PlanFigure& Plan, float Low, const PedestalSpecification& Specification);

} // namespace Frontier::GeometrySpace::EastAsian
