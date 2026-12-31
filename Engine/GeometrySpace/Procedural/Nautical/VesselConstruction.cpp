/*============================================================================================================================================
                                                         VESSELCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Runs the builders in the order a yard would, adds the camera stations and packs the ledger

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/OutfitConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/ProwConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/SternConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

[[nodiscard]] VesselPackage PackVessel(ConstructionPlan& Plan, std::vector<MastReading> Masts)
{
    constexpr int Samples = 160;
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    VesselPackage Out {};
    Out.Low  = { 1.0e9, 1.0e9, 1.0e9 };
    Out.High = { -1.0e9, -1.0e9, -1.0e9 };

    // Everything under a deck and inside the planking is marked as enclosed; shading keeps sky light out of it
    std::array<float, Samples> Roof {};
    for (int i = 0; i < Samples; ++i)
    {
        const double x = F.LowX + ((F.HighX - F.LowX) * i) / (Samples - 1.0), t = Clamp(F.StationAt(x, S.Freeboard), 0.0, 1.0);
        Roof[static_cast<std::size_t>(i)] = static_cast<float>(Plan.Floor(Plan.TopDeck(t), t));
    }
    TimberSurface& Lanes = L.Lanes;
    for (std::size_t i = 0u; i < Lanes.CountVertices(); ++i)
    {
        const Axis3 P = Lanes.ReadPosition(i);
        for (int k = 0; k < 3; ++k)
        {
            Out.Low[k]  = std::min(Out.Low[k], P[k]);
            Out.High[k] = std::max(Out.High[k], P[k]);
        }
        const double r = Roof[static_cast<std::size_t>(Clamp(RoundHalfUp(((P.X - F.LowX) / (F.HighX - F.LowX)) * (Samples - 1.0)), 0.0, Samples - 1.0))];
        if (P.Z < r - 0.03 && std::abs(P.Y) < F.BreadthAt(P.X, P.Z) + 0.015) Lanes.Mark[i * 4u + 2u] = static_cast<uint8_t>(RoundHalfUp(255.0 * Clamp((r - 0.03 - P.Z) / 0.5, 0.35, 1.0)));
    }

    Out.Spec          = S;
    Out.Surface       = std::move(L.Lanes);
    Out.Spans         = std::move(L.Spans);
    Out.CellNames     = std::move(L.CellNames);
    Out.Fastenings    = std::move(L.Fastenings);
    Out.Fittings      = std::move(L.Fittings);
    Out.Strands       = std::move(L.Strands);
    Out.Sails         = std::move(L.Sails);
    Out.Lamps         = std::move(L.Lamps);
    Out.Views         = std::move(L.Views);
    Out.Guns          = std::move(L.Guns);
    Out.Masts         = std::move(Masts);
    Out.Breadth       = F.Lookup;
    Out.BreadthExtent = { F.LowX, F.HighX, F.LowZ, F.HighZ };
    Out.TimberCount   = L.RunCount;
    return Out;
}

} // namespace

VesselPackage ConstructVessel(const VesselSpecification& Specification, const WarpBuilder& Warp, const PlanAddition& Addition)
{
    ConstructionPlan Plan(Specification);
    if (Warp) Plan.Ledger.Warp = Warp(Plan.Form);
    ConstructHull(Plan);
    ConstructStern(Plan);
    ConstructProw(Plan);
    std::vector<MastReading> Masts = ConstructRig(Plan);
    ConstructOutfit(Plan);

    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const double x1 = F.StemLine(1.0), z1 = F.Sheer(1.0), z0 = F.Sheer(0.0), Reach = S.ProwReach;
    const MastReading& Main = *std::max_element(Masts.begin(), Masts.end(), [](const MastReading& A, const MastReading& B) { return A.Height < B.Height; });
    const std::vector<ViewEntry> Stations {
        { "Figurehead", { x1 + Reach + 5.2, 4.4, z1 + 0.6 }, { x1 + Reach * 0.55, 0.0, z1 + 0.5 } },
        { "Stern gallery", { F.CounterLine(1.6) - 9.0, 5.2, z0 + 2.6 }, { F.CounterLine(1.0), 0.0, z0 + 1.4 } },
        { "Broadside guns", { F.Point(0.7, 0.0).X + 3.4, S.Breadth * 0.5 + 4.6, S.Freeboard + 0.7 }, { F.Point(0.45, 0.0).X, S.Breadth * 0.46, S.Freeboard + 0.1 } },
        { "Weather deck", { F.Point(S.QuarterReach * 0.8, 0.0).X, 0.7, z0 + S.QuarterRise + 1.9 }, { F.Point(0.72, 0.0).X, 0.0, S.Freeboard + 1.0 } },
        { "Fighting top", { Main.Foot.X - 5.5, 4.2, Main.Foot.Z + Main.TopAt + 3.4 }, { Main.Foot.X + 0.6, 0.0, Main.Foot.Z + Main.TopAt + 0.2 } },
    };
    Plan.Ledger.Views.insert(Plan.Ledger.Views.begin(), Stations.begin(), Stations.end());
    if (Addition) Addition(Plan);
    return PackVessel(Plan, std::move(Masts));
}

} // namespace Frontier::GeometrySpace::Nautical
