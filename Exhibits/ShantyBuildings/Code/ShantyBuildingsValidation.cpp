/*============================================================================================================================================
                                                       SHANTYBUILDINGSVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Sweeps seeds through every programme, audits each assembly and drape, and proves that broken assemblies are rejected

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Shanty/ShantyGenerator.h"
#include "Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.h"
#include "Engine/GeometrySpace/Procedural/Structural/LoosePlastic.h"
#include "Engine/GeometrySpace/Procedural/Structural/StoreroomGenerator.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <map>
#include <set>
#include <string>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::Structural;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailureCount = 0u;

void Require(bool Condition, const char* Rule)
{
    std::printf("  %-74s %s\n", Rule, Condition ? "ok" : "FAILED");
    if (!Condition) ++FailureCount;
}

[[nodiscard]] uint64_t HashSurface(const BuildingSurface& Surface)
{
    uint64_t Hash = 0xCBF29CE484222325ull;
    for (const SurfacePoint& Entry : Surface.Points)
    {
        for (const float Coordinate : { Entry.Position.X, Entry.Position.Y, Entry.Position.Z, Entry.Pigment.X })
        {
            Hash = (Hash ^ static_cast<uint64_t>(static_cast<int64_t>(Coordinate * 10000.0f))) * 0x100000001B3ull;
        }
    }
    return Hash;
}

// Summarise what a seed built, ignoring sizes and colours, so variation can be counted honestly.
[[nodiscard]] std::string FormArchitecture(const BuildingAssembly& Assembly)
{
    std::map<std::string, uint32_t> Tally {};
    for (const ComponentEntry& Entry : Assembly.Components) ++Tally[Entry.Label.substr(0u, Entry.Label.find(':'))];
    std::string Signature = std::to_string(Assembly.Volumes.size()) + "v" + std::to_string(Assembly.Sheets.size()) + "s:";
    for (const auto& [Label, Count] : Tally) Signature += Label + ";";
    return Signature;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                           MAIN
//------------------------------------------------------------------------------------------------------------------------

int main(int ArgumentCount, char** Arguments)
{
    const uint32_t SeedCount  = ArgumentCount > 1 ? static_cast<uint32_t>(std::atoi(Arguments[1])) : 40u;
    const uint32_t DrapeEvery = ArgumentCount > 2 ? static_cast<uint32_t>(std::atoi(Arguments[2])) : 8u;
    const bool     Verbose    = ArgumentCount > 3;

    std::printf("programme               seeds  pass  parts  joints  pairs     deepest  util  sheets  tris     distinct\n");
    std::map<std::string, uint32_t> RuleTally {};
    std::map<std::string, std::string> Example {};
    float WorstContact = 0.0f, WorstDrift = 0.0f, WorstStretch = 0.0f;
    for (uint32_t Programme = 0u; Programme <= Shanty::ShantyProgrammeCount; ++Programme)
    {
        uint32_t Passed = 0u, Parts = 0u, JointTotal = 0u, Pairs = 0u, SheetTotal = 0u, Triangles = 0u;
        float    Deepest = 0.0f, Utilisation = 0.0f;
        std::set<std::string> Architectures {};
        const char* Name = "";
        for (uint32_t Seed = 1u; Seed <= SeedCount; ++Seed)
        {
            BuildingAssembly Assembly = Programme < Shanty::ShantyProgrammeCount ? Shanty::ConstructShanty(static_cast<Shanty::ShantyProgramme>(Programme), Seed) : ConstructStoreroom(Seed);
            const AssemblyReport Report = AuditAssembly(Assembly);
            Assembly.FinalizeGeometry();
            Name = Programme < Shanty::ShantyProgrammeCount ? Shanty::DescribeProgramme(static_cast<Shanty::ShantyProgramme>(Programme)) : "Brick storeroom";
            Passed      += Report.PassedCondition() ? 1u : 0u;
            Parts       += static_cast<uint32_t>(Assembly.Components.size());
            JointTotal  += static_cast<uint32_t>(Assembly.Joints.size());
            Pairs       += Report.PairsMeasured;
            SheetTotal  += static_cast<uint32_t>(Assembly.Sheets.size());
            Triangles   += static_cast<uint32_t>(Assembly.Surface.Triangles.size() / 3u);
            Deepest      = std::max(Deepest, Report.DeepestOverlap);
            Utilisation  = std::max(Utilisation, Report.LargestUtilisation);
            Architectures.insert(FormArchitecture(Assembly));
            for (const AuditFinding& Finding : Report.Findings)
            {
                std::string Rule = Finding.Rule + ": " + Assembly.Components[static_cast<size_t>(Finding.First)].Label + (Finding.Second >= 0 ? " / " + Assembly.Components[static_cast<size_t>(Finding.Second)].Label : std::string());
                ++RuleTally[Rule];
                char Detail[128];
                std::snprintf(Detail, sizeof(Detail), "p%u s%u #%d/%d %.4f", Programme, Seed, Finding.First, Finding.Second, static_cast<double>(Finding.Magnitude));
                Example.emplace(Rule, Detail);
            }
            if (Report.StabilityMargin <= 0.0f) ++RuleTally["Overturning"];
            if (Report.SmallestJacobian <= 0.0f) ++RuleTally["Folded settlement"];
            if (DrapeEvery > 0u && Seed % DrapeEvery == 1u && !Assembly.Sheets.empty())
            {
                LoosePlastic Plastic(Assembly);
                Plastic.Settle(50u, 1.5f);
                for (int Interval = 0; Interval < 60; ++Interval) Plastic.Advance(1.0f / 60.0f, 6.0f, 2.0f);
                const PlasticStatistics Measured = Plastic.Measure();
                WorstContact = std::max(WorstContact, Measured.DeepestContact);
                WorstDrift   = std::max(WorstDrift, Measured.LargestAnchorDrift);
                WorstStretch = std::max(WorstStretch, Measured.LargestStretch);
                if (Verbose) std::printf("   drape p%u s%u: %u particles, %u constraints, %u anchored, contact %.4f, stretch %.3f\n", Programme, Seed, Measured.ParticleCount, Measured.ConstraintCount, Measured.AnchoredCount, static_cast<double>(Measured.DeepestContact), static_cast<double>(Measured.LargestStretch));
            }
        }
        std::printf("%-22s  %5u %5u %6u %7u %8u  %5.2f mm  %.2f  %5.1f  %7u  %5zu\n", Name, SeedCount, Passed, Parts / SeedCount, JointTotal / SeedCount, Pairs / SeedCount, static_cast<double>(Deepest * 1000.0f), static_cast<double>(Utilisation),
            static_cast<double>(SheetTotal) / static_cast<double>(SeedCount), Triangles / SeedCount, Architectures.size());
        if (Passed != SeedCount) ++FailureCount;
    }
    for (const auto& [Rule, Count] : RuleTally) std::printf("  %5u x %-60s e.g. %s\n", Count, Rule.c_str(), Example[Rule].c_str());

    std::printf("\nplastic after 1 s of 6 m/s gusts: contact %.2f mm, anchor drift %.4f mm, stretch %.1f %%\n", static_cast<double>(WorstContact * 1000.0f), static_cast<double>(WorstDrift * 1000.0f), static_cast<double>(WorstStretch * 100.0f));
    if (DrapeEvery > 0u)
    {
        Require(WorstDrift < 1.0e-5f, "secured plastic never leaves its anchors");
        Require(WorstContact < 0.02f, "plastic stays outside rigid components (20 mm)");
    }

    std::printf("\nrejection checks\n");
    {
        BuildingAssembly First  = Shanty::ConstructShanty(Shanty::ShantyProgramme::ElevatedTimber, 7u);
        BuildingAssembly Second = Shanty::ConstructShanty(Shanty::ShantyProgramme::ElevatedTimber, 7u);
        First.FinalizeGeometry();
        Second.FinalizeGeometry();
        Require(HashSurface(First.Surface) == HashSurface(Second.Surface), "identical seeds reproduce identical geometry");
    }
    {
        BuildingAssembly Broken = Shanty::ConstructShanty(Shanty::ShantyProgramme::GroundShack, 3u);
        Broken.OpenVolume({}, {});
        Broken.Admit("Hovering plank", StockCategory::Plank, LoadDuty::Fitting, SpanBlock({ 0, 0, 6.0f }, { 1.0f, 0.1f, 6.02f }), 0u, {});
        Broken.DeriveJoints();
        Require(AuditAssembly(Broken).FloatingCount == 1u, "a hovering plank is reported as floating");
    }
    {
        BuildingAssembly Broken = Shanty::ConstructShanty(Shanty::ShantyProgramme::GroundShack, 3u);
        for (ComponentEntry& Entry : Broken.Components) if (Entry.Label == "Rafter") { Entry.Envelope.Centre.Z -= 0.03f; break; }
        Broken.DeriveJoints();
        Require(AuditAssembly(Broken).PenetrationCount > 0u, "a rafter sunk 30 mm into its plate is reported as penetration");
    }
    {
        BuildingAssembly Broken = Shanty::ConstructShanty(Shanty::ShantyProgramme::TowerSupported, 2u);
        for (ComponentEntry& Entry : Broken.Components) if (Entry.Duty == LoadDuty::Upright && Entry.Label.rfind("Stilt", 0) == 0) { Entry.Envelope.Half[1] = 0.018f; Entry.Envelope.Half[2] = 0.018f; }
        Broken.DeriveJoints();
        Require(AuditAssembly(Broken).OverloadedCount > 0u, "tower legs thinned to 36 mm are reported as overloaded");
    }
    std::printf("\n%s (%u failing checks)\n", FailureCount == 0u ? "PASSED" : "FAILED", FailureCount);
    return FailureCount == 0u ? 0 : 1;
}
