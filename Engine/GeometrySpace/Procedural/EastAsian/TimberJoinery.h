/*============================================================================================================================================
                                                              TIMBERJOINERY.H
============================================================================================================================================*/
// 🧩 Posts, columns, tenoned rails, boards, lattices, aprons, spandrels, balustrades and arched spines raised on any plan figure

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/SculptedOrnament.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class LatticeCategory : uint8_t
{
    SteppedBrocade  = 0u, // [-] - Nested rectangles joined by short ties, 步步锦
    CrackedIce      = 1u, // [-] - Random splits, 冰裂纹
    WaterChestnut   = 2u, // [-] - Crossed diagonals, 菱花
    MeanderFret     = 3u, // [-] - Corner keys, 回纹
    LanternLight    = 4u, // [-] - Central light tied to the edges, 灯笼锦
    UprightSticks   = 5u, // [-] - Close uprights with paired crossbars, 直棂
    SquareGrid      = 6u, // [-] - Shoji squares, 格子
    TortoiseHexagon   = 7u, // [-] - Hexagons, 龟背锦
};

inline constexpr uint32_t LatticeCategoryCount = 8u;

enum class SpineOrnament : uint8_t { RuyiScroll = 0u, DragonHead = 1u };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Everything a joiner needs at hand. Hand the same bench from unit to unit; none of them keeps anything of its own
struct JoineryBench
{
    BuildingAssembly&  Assembly;
    ConstructionRandom Random;
    uint32_t           Group  = 0u;
    StockAppearance    Timber { { 0.20f, 0.035f, 0.018f }, FinishCategory::Lacquer, 0.05f }; // [-] - Posts, rails, boards
    StockAppearance    Accent { { 0.86f, 0.52f, 0.13f }, FinishCategory::Gilding, 0.05f };   // [-] - Pegs, carvings, ornaments
    StockAppearance    Metal  { { 0.62f, 0.40f, 0.12f }, FinishCategory::CastBronze, 0.15f };// [-] - Eyes, caps, prickets
};

struct LatticeBar
{
    Axis2D Start  {}; // [m] - From the panel centre
    Axis2D Finish {}; // [m]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] const char* DescribeLattice(LatticeCategory Category) noexcept;

// Centre lines of a lattice inside a Width × Height opening. Bars always reach the opening or another bar.
[[nodiscard]] std::vector<LatticeBar> FormulateLattice(LatticeCategory Category, float Width, float Height, ConstructionRandom& Random);

// Square posts on every creased corner. UpperOffset differs from Offset when the posts lean.
void AdmitPosts(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float Breadth, float UpperOffset);
void AdmitPosts(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float Breadth);

// Round columns with a slight taper, each on a turned stone foot. The building counterpart of AdmitPosts.
void AdmitColumns(JoineryBench& Bench, const PlanFigure& Plan, float Low, float High, float Radius, const StockAppearance& Stone);

// Rails run from post centre to post centre, so their ends are housed in the posts. Curved plans get bent rails.
void AdmitRails(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, float Breadth, float Depth, bool MouldedCondition = true, bool PegCondition = false);

void AdmitBoard(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float Thickness);
void AdmitSpokes(JoineryBench& Bench, const PlanFigure& Plan, float InnerRadius, float Offset, float Height, float Breadth, float Depth);

// One lattice panel as a single component. The bars reach BarBreadth beyond the opening, into the members around it.
void AdmitLattice(JoineryBench& Bench, const PlaneSeat& Seat, float Width, float Height, LatticeCategory Category, float BarBreadth, float BarDepth);
void AdmitLatticeRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float PostBreadth, LatticeCategory Category, float BarBreadth, float BarDepth);

// Cusped skirt board beneath a rail, and carved brackets in the angle between post and rail.
void AdmitAprons(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float UpperHeight, float Depth, float Thickness);
void AdmitSpandrels(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float UpperHeight, float Reach, float PostBreadth);

void AdmitBalustrade(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float Height, float PostBreadth);

// Turned drops beneath the posts.
void AdmitPostDrops(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, float Radius);

// Arched spine from a boss outward, ending in an ornament. Returns the point where a pendant hangs.
[[nodiscard]] Axis3D AdmitSpine(JoineryBench& Bench, std::span<const Axis3D> Controls, float Breadth, float Depth, SpineOrnament Ornament, float Scale);

} // namespace Frontier::GeometrySpace::EastAsian
