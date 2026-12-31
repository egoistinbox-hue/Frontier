/*============================================================================================================================================
                                                        REFERENCEPARITYTOOL.CPP
============================================================================================================================================*/
// 🧩 Compares C++ construction, measured structures and wreck layouts with buffers dumped from the reference implementation, lane by lane

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"
#include "Engine/GeometrySpace/Procedural/Nautical/WreckConstruction.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselStructure.h"

#include <chrono>
#include <cstdio>
#include <fstream>
#include <string>

using namespace Frontier::GeometrySpace::Nautical;

namespace
{

template <typename LaneType>
std::vector<LaneType> LoadLane(const std::string& Path)
{
    std::ifstream File(Path, std::ios::binary | std::ios::ate);
    if (!File) return {};
    std::vector<LaneType> Out(static_cast<std::size_t>(File.tellg()) / sizeof(LaneType));
    File.seekg(0);
    File.read(reinterpret_cast<char*>(Out.data()), static_cast<std::streamsize>(Out.size() * sizeof(LaneType)));
    return Out;
}

struct LaneDifference { std::size_t Count = 0u, Differing = 0u; double Largest = 0.0; bool SizesMatch = false; };

template <typename LaneType>
LaneDifference CompareLane(const std::vector<LaneType>& Actual, const std::vector<LaneType>& Reference)
{
    LaneDifference Out { Reference.size(), 0u, 0.0, Actual.size() == Reference.size() };
    for (std::size_t i = 0u; i < std::min(Actual.size(), Reference.size()); ++i)
    {
        const double Gap = std::abs(static_cast<double>(Actual[i]) - static_cast<double>(Reference[i]));
        if (Gap != 0.0) ++Out.Differing;
        Out.Largest = std::max(Out.Largest, Gap);
    }
    return Out;
}

template <typename LaneType, typename ListType, typename ReaderType>
std::vector<LaneType> Gather(const ListType& List, const ReaderType& Read)
{
    std::vector<LaneType> Out;
    for (const auto& Entry : List) Read(Entry, Out);
    return Out;
}

// Largest relative difference between two lanes; infinite when their sizes differ.
double CompareRelative(const std::vector<double>& Actual, const std::vector<double>& Reference)
{
    if (Actual.size() != Reference.size()) return 1.0e30;
    double Scale = 1.0e-12, Gap = 0.0;
    for (const double x : Reference) Scale = std::max(Scale, std::abs(x));
    for (std::size_t i = 0u; i < Actual.size(); ++i) Gap = std::max(Gap, std::abs(Actual[i] - Reference[i]) / Scale);
    return Gap;
}

int CompareStructures(const std::string& Root)
{
    using namespace Frontier::SimulationSpace::StructuralSpace;
    int Failures = 0;
    std::printf("\n%-20s %6s %7s | largest relative difference in: %-9s %-9s %-9s %-9s %-9s %-9s\n", "structure", "units", "joints", "mass", "centre", "inertia", "area", "bending", "strength");
    for (const VesselSpecification& Entry : EnumerateVessels())
    {
        const BondedStructure B   = MeasureVessel(ConstructVessel(Entry));
        const std::string     Dir = Root + "/" + Entry.Key + "/net/";
        const auto Unit  = [&](const char* File, const auto& Read) { return CompareRelative(Gather<double>(B.Units, Read), LoadLane<double>(Dir + File)); };
        const auto Joint = [&](const char* File, const auto& Read) { return CompareRelative(Gather<double>(B.Joints, Read), LoadLane<double>(Dir + File)); };
        const std::array<double, 6u> Gaps {
            Unit("Mass.bin", [](const StructuralUnit& U, auto& Out) { Out.push_back(U.Mass); }), Unit("Centre.bin", [](const StructuralUnit& U, auto& Out) { Out.insert(Out.end(), { U.Centre.X, U.Centre.Y, U.Centre.Z }); }),
            Unit("Turning.bin", [](const StructuralUnit& U, auto& Out) { Out.push_back(U.Turning); }), Joint("Area.bin", [](const StructuralJoint& J, auto& Out) { Out.push_back(J.Area); }),
            Joint("Bend.bin", [](const StructuralJoint& J, auto& Out) { Out.push_back(J.Bend); }), Joint("Strength.bin", [](const StructuralJoint& J, auto& Out) { Out.push_back(J.Strength); }),
        };
        const bool Passed = std::all_of(Gaps.begin(), Gaps.end(), [](double Gap) { return Gap < 1.0e-6; });
        if (!Passed) ++Failures;
        std::printf("%-20s %6zu %7zu |                                 ", Entry.Key.c_str(), B.Units.size(), B.Joints.size());
        for (const double Gap : Gaps) std::printf("%-9.1e ", Gap);
        std::printf("%s\n", Passed ? "" : " <-- FAILED");
    }
    return Failures;
}

int CompareWrecks(const std::string& Root)
{
    int Failures = 0;
    std::printf("\n%-18s %8s %8s %9s %9s | %-9s %-9s %-9s %-10s %-10s\n", "wreck", "removed", "torn", "fittings", "colonies", "removed", "torn", "fittings", "pose", "growth");
    for (const WreckSpecification& Entry : EnumerateWrecks())
    {
        const WreckLayout P   = ConstructWreck(Entry).Layout;
        const std::string Dir = Root + "/wreck-" + Entry.Key + "/";
        const std::vector<int32_t> Tears = Gather<int32_t>(P.Tears, [](const TornSpan& T, auto& Out) { Out.insert(Out.end(), { static_cast<int32_t>(T.Span), static_cast<int32_t>(T.FarCell), T.TowardEnd ? 1 : 0 }); });
        const std::vector<float>   Poses = Gather<float>(P.Placement, [](const RigidPlacement& S, auto& Out) { for (const double x : { S.Shift.X, S.Shift.Y, S.Shift.Z, 0.0, S.Turn.X, S.Turn.Y, S.Turn.Z, S.Turn.W }) Out.push_back(static_cast<float>(x)); });
        const LaneDifference Removed = CompareLane(P.RemovedSpans, LoadLane<uint32_t>(Dir + "Removed.bin")), Torn = CompareLane(Tears, LoadLane<int32_t>(Dir + "Tears.bin")), Fittings = CompareLane(P.RemovedFittings, LoadLane<uint32_t>(Dir + "RemovedFittings.bin"));
        const LaneDifference Pose = CompareLane(Poses, LoadLane<float>(Dir + "Poses.bin")), Growth = CompareLane(P.Growth, LoadLane<float>(Dir + "Growth.bin"));
        const auto Same   = [](const LaneDifference& D) { return D.SizesMatch && D.Differing == 0u; };
        const bool Passed = Same(Removed) && Same(Torn) && Same(Fittings) && Pose.SizesMatch && Pose.Largest < 1.0e-4 && Growth.SizesMatch && Growth.Largest < 1.0e-4;
        if (!Passed) ++Failures;
        std::printf("%-18s %8zu %8zu %9zu %9zu | %-9s %-9s %-9s %-10.1e %-10.1e%s\n", Entry.Key.c_str(), P.RemovedSpans.size(), P.Tears.size(), P.RemovedFittings.size(), P.Growth.size() / 8u, Same(Removed) ? "identical" : "differs", Same(Torn) ? "identical" : "differs", Same(Fittings) ? "identical" : "differs", Pose.Largest, Growth.Largest, Passed ? "" : "  <-- FAILED");
        if (!Passed) std::printf("    reference sizes: removed %zu torn %zu fittings %zu growth %zu\n", Removed.Count, Torn.Count / 3u, Fittings.Count, Growth.Count / 8u);
    }
    return Failures;
}

} // namespace

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 2)
    {
        std::printf("usage: ReferenceParityTool <reference directory> [vessel key]\n");
        return 2;
    }
    const std::string Root = Arguments[1];
    int Failures = 0;
    std::printf("%-20s %9s %9s %6s | %-11s %-10s %-9s | %9s %9s | %7s\n", "vessel", "vertices", "triangles", "cells", "topology", "worst mm", "moved", "tint", "normal", "ms");
    for (const VesselSpecification& Entry : EnumerateVessels())
    {
        if (ArgumentCount > 2 && Entry.Key != Arguments[2]) continue;
        const auto          Start = std::chrono::steady_clock::now();
        const VesselPackage V     = ConstructVessel(Entry);
        const double        Spent = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Start).count();
        const std::string   Dir   = Root + "/" + Entry.Key + "/";
        const LaneDifference Position = CompareLane(V.Surface.Position, LoadLane<float>(Dir + "Position.bin")), Index = CompareLane(V.Surface.Index, LoadLane<uint32_t>(Dir + "Index.bin")), Cell = CompareLane(V.Surface.Cell, LoadLane<uint16_t>(Dir + "Cell.bin"));
        const LaneDifference Tint = CompareLane(V.Surface.Tint, LoadLane<uint8_t>(Dir + "Tint.bin")), Normal = CompareLane(V.Surface.Normal, LoadLane<int16_t>(Dir + "Normal.bin")), Mark = CompareLane(V.Surface.Mark, LoadLane<uint8_t>(Dir + "Mark.bin")), Grain = CompareLane(V.Surface.Grain, LoadLane<float>(Dir + "Grain.bin"));
        const LaneDifference Edge = CompareLane(V.Surface.Edge, LoadLane<uint8_t>(Dir + "Edge.bin")), Span = CompareLane(V.Spans.Cell, LoadLane<uint16_t>(Dir + "SpanCell.bin")), Ring = CompareLane(V.Spans.RingCorner, LoadLane<float>(Dir + "RingCorner.bin"));
        const bool Topology = Position.SizesMatch && Index.SizesMatch && Index.Differing == 0u && Cell.SizesMatch && Cell.Differing == 0u && Span.SizesMatch && Span.Differing == 0u && Ring.SizesMatch;
        const bool Passed   = Topology && Position.Largest < 1.0e-4 && Tint.Largest <= 1.0;
        if (!Passed) ++Failures;
        std::printf("%-20s %9u %9u %6u | %-11s %-10.5f %-9zu | %9zu %9zu | %7.0f  mark %zu edge %zu grain %.2g ring %.2g%s\n", Entry.Key.c_str(), V.CountVertices(), V.CountTriangles(), V.CountCells(), Topology ? "identical" : "DIFFERS", Position.Largest * 1000.0, Position.Differing, Tint.Differing, Normal.Differing, Spent, Mark.Differing, Edge.Differing, Grain.Largest, Ring.Largest * 1000.0, Passed ? "" : "  <-- FAILED");
        if (!Topology)
        {
            std::printf("    sizes: position %zu/%zu index %zu/%zu\n", V.Surface.Position.size(), Position.Count, V.Surface.Index.size(), Index.Count);
            const std::vector<float> Reference = LoadLane<float>(Dir + "Position.bin");
            for (std::size_t i = 0u; i + 2u < std::min(Reference.size(), V.Surface.Position.size()); i += 3u)
            {
                if (std::abs(Reference[i] - V.Surface.Position[i]) + std::abs(Reference[i + 1u] - V.Surface.Position[i + 1u]) + std::abs(Reference[i + 2u] - V.Surface.Position[i + 2u]) < 1.0e-3f) continue;
                std::printf("    first divergence at vertex %zu: duty %u, reference (%.3f %.3f %.3f) actual (%.3f %.3f %.3f)\n", i / 3u, V.Surface.Mark[i / 3u * 4u + 1u], Reference[i], Reference[i + 1u], Reference[i + 2u], V.Surface.Position[i], V.Surface.Position[i + 1u], V.Surface.Position[i + 2u]);
                break;
            }
        }
    }
    if (ArgumentCount == 2) Failures += CompareStructures(Root) + CompareWrecks(Root);
    std::printf("%s\n", Failures ? "PARITY FAILED" : "PARITY HELD");
    return Failures ? 1 : 0;
}
