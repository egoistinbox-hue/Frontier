/*============================================================================================================================================
                                                          VESSELCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Ordered construction of one vessel and the package that rendering, every destruction solver and the wreck builder share

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/RigConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct VesselPackage
{
    VesselSpecification         Spec       {};
    TimberSurface               Surface    {}; // [-] - Visible surface with a structural cell per vertex
    TimberSpans                 Spans      {}; // [-] - Convex timber cells behind that surface
    std::vector<std::string>    CellNames  {}; // [-] - "S|P|12|3": region, side, station, girth
    std::vector<FasteningEntry> Fastenings {}; // [-] - Bolted joints that no single timber runs across
    std::vector<FittingEntry>   Fittings   {};
    std::vector<StrandEntry>    Strands    {};
    std::vector<SailEntry>      Sails      {};
    std::vector<LampEntry>      Lamps      {};
    std::vector<ViewEntry>      Views      {};
    std::vector<GunEntry>       Guns       {};
    std::vector<MastReading>    Masts      {};
    std::vector<float>          Breadth    {}; // [m] - Half-breadth lookup of the hull form
    std::array<double, 4u>      BreadthExtent {}; // [m] - Low x, high x, low z, high z
    Axis3                       Low {}, High {}; // [m] - Bounds
    uint32_t                    TimberCount = 0u;

    [[nodiscard]] uint32_t CountVertices() const noexcept { return Surface.CountVertices(); }
    [[nodiscard]] uint32_t CountTriangles() const noexcept { return static_cast<uint32_t>(Surface.Index.size() / 3u); }
    [[nodiscard]] uint32_t CountCells() const noexcept { return static_cast<uint32_t>(CellNames.size()); }
};

using WarpBuilder  = std::function<std::function<Axis3(const Axis3&)>(const HullForm&)>;
using PlanAddition = std::function<void(ConstructionPlan&)>;

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Construct a complete vessel. A warp deforms every timber as it is laid, which is how old wrecks sag and splay without seams.
[[nodiscard]] VesselPackage ConstructVessel(const VesselSpecification& Specification, const WarpBuilder& Warp = {}, const PlanAddition& Addition = {});

} // namespace Frontier::GeometrySpace::Nautical
