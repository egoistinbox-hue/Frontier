/*============================================================================================================================================
                                                         ASIANLANTERNSVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Sweeps seeds through all 28 lanterns, audits real surface contact, proves that broken work is rejected and that the foundation scales to a building

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGenerator.h"
#include "Exhibits/AsianLanterns/Code/PavilionProof.h"

#include <cstdio>
#include <cstdlib>
#include <map>
#include <set>

using namespace Frontier;
using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::EastAsian;
using namespace Frontier::GeometrySpace::Structural;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailureCount = 0u;

void Require(bool Condition, const char* Rule)
{
    std::printf("  %-86s %s\n", Rule, Condition ? "ok" : "FAILED");
    if (!Condition) ++FailureCount;
}

[[nodiscard]] uint64_t HashSurface(const BuildingSurface& Surface)
{
    uint64_t Hash = 0xCBF29CE484222325ull;
    for (const SurfacePoint& Entry : Surface.Points)
    {
        for (const float Coordinate : { Entry.Position.X, Entry.Position.Y, Entry.Position.Z, Entry.Pigment.X }) Hash = (Hash ^ static_cast<uint64_t>(static_cast<int64_t>(Coordinate * 100000.0f))) * 0x100000001B3ull;
    }
    return Hash;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                           MAIN
//------------------------------------------------------------------------------------------------------------------------

int main(int ArgumentCount, char** Arguments)
{
    const uint32_t SeedCount = ArgumentCount > 1 ? static_cast<uint32_t>(std::atoi(Arguments[1])) : 6u;
    std::map<std::string, uint32_t>    Tally {};
    std::map<std::string, std::string> Example {};
    uint32_t PassedTotal = 0u, BuiltTotal = 0u;

    std::printf("lantern      support     seeds  pass  parts  links  triangles   mass kg  plumb mm  depth  distinct\n");
    for (const LanternDescriptor& Descriptor : QueryLanternRegister())
    {
        uint32_t Passed = 0u, Parts = 0u, Links = 0u, Triangles = 0u, Deepest = 0u;
        float    Mass = 0.0f, Plumb = 0.0f;
        std::set<uint64_t> Distinct {};
        for (uint32_t Seed = 1u; Seed <= SeedCount; ++Seed)
        {
            LanternWork         Work   = ConstructLantern(Descriptor.Programme, Seed);
            const ContactReport Report = AuditSurfaceContact(Work.Assembly, Work.Policy);
            const bool          Lit    = !Work.Lights.empty();
            Passed    += Report.PassedCondition() && Lit ? 1u : 0u;
            Parts     += Report.ComponentCount;
            Links     += Report.LinkCount;
            Triangles += static_cast<uint32_t>(Work.Assembly.Surface.Triangles.size() / 3u);
            Mass      += Report.TotalMassKg;
            Plumb      = std::max(Plumb, Report.PlumbOffset);
            for (const ComponentEntry& Entry : Work.Assembly.Components) Deepest = std::max(Deepest, Entry.PathDepth);
            Distinct.insert(HashSurface(Work.Assembly.Surface));
            if (Report.BrokenCount > 0u) ++Tally[std::string(Descriptor.Token) + ": broken points"];
            for (const AuditFinding& Finding : Report.Findings)
            {
                const std::string Rule = std::string(Descriptor.Token) + ": " + Finding.Rule + (Finding.First >= 0 ? " / " + Work.Assembly.Components[static_cast<size_t>(Finding.First)].Label : std::string());
                ++Tally[Rule];
                Example.emplace(Rule, "seed " + std::to_string(Seed) + " #" + std::to_string(Finding.First) + " " + std::to_string(Finding.Magnitude));
            }
        }
        const char* Support = Descriptor.Support == SupportCategory::Suspension ? "hanging" : (Descriptor.Support == SupportCategory::Wall ? "wall" : "standing");
        std::printf("%-12s %-10s %6u %5u %6u %6u %10u %9.2f %9.1f %6u %9zu\n", Descriptor.Token, Support, SeedCount, Passed, Parts / SeedCount, Links / SeedCount, Triangles / SeedCount, static_cast<double>(Mass / static_cast<float>(SeedCount)),
            Descriptor.Support == SupportCategory::Suspension ? static_cast<double>(Plumb * 1000.0f) : 0.0, Deepest, Distinct.size());
        PassedTotal += Passed;
        BuiltTotal  += SeedCount;
    }
    for (const auto& [Rule, Count] : Tally) std::printf("  %4u x %-62s e.g. %s\n", Count, Rule.c_str(), Example[Rule].c_str());

    std::printf("\nregister and determinism\n");
    Require(PassedTotal == BuiltTotal, "every lantern hangs or stands together through touching surfaces");
    {
        std::set<std::string> Tokens {};
        bool                  OrderCondition = QueryLanternRegister().size() == LanternProgrammeCount;
        for (size_t Index = 0u; Index < QueryLanternRegister().size(); ++Index)
        {
            const LanternDescriptor& Entry = QueryLanternRegister()[Index];
            Tokens.insert(Entry.Token);
            OrderCondition = OrderCondition && static_cast<size_t>(Entry.Programme) == Index && ResolveLantern(Entry.Token) == &Entry;
        }
        Require(OrderCondition && Tokens.size() == LanternProgrammeCount, "28 programmes, each with its own token, in register order");
        Require(HashSurface(ConstructLantern(LanternProgramme::SpinedPalace, 7u).Assembly.Surface) == HashSurface(ConstructLantern(LanternProgramme::SpinedPalace, 7u).Assembly.Surface), "identical seeds reproduce identical geometry");
        Require(HashSurface(ConstructLantern(LanternProgramme::SpinedPalace, 7u).Assembly.Surface) != HashSurface(ConstructLantern(LanternProgramme::SpinedPalace, 8u).Assembly.Surface), "another seed gives another lantern");
    }

    std::printf("\nrejection checks\n");
    {
        LanternWork Broken = ConstructLantern(LanternProgramme::HexagonalPalace, 3u);
        JoineryBench Bench { Broken.Assembly, Broken.Assembly.Random };
        AdmitBell(Bench, { 0.9f, 0.0f, 0.0f }, 0.03f);
        Require(AuditSurfaceContact(Broken.Assembly, Broken.Policy).DetachedCount == 1u, "a bell that touches nothing is reported as detached");
    }
    {
        LanternWork Broken = ConstructLantern(LanternProgramme::TwinArmMast, 3u);
        for (size_t Index = 0u; Index < Broken.Assembly.Components.size(); ++Index)
        {
            if (Broken.Assembly.Components[Index].Label != "Hanging ring") continue;
            for (SurfacePoint& Entry : Broken.Assembly.Surface.Points) if (Entry.Component == Index) Entry.Position.Z += 0.4f;
            break;
        }
        Require(AuditSurfaceContact(Broken.Assembly, Broken.Policy).DetachedCount > 5u, "moving one ring away drops the whole lantern below it");
    }
    {
        LanternWork Broken = ConstructLantern(LanternProgramme::GifuPaper, 3u);
        for (SurfacePoint& Entry : Broken.Assembly.Surface.Points) if (Entry.Component == 0u) std::swap(Entry.Position.X, Entry.Position.Y);
        Require(AuditSurfaceContact(Broken.Assembly, Broken.Policy).InvertedCount > 0u, "a mirrored part is reported as facing inward");
    }
    {
        LanternWork Broken = ConstructLantern(LanternProgramme::RamsHorn, 3u);
        JoineryBench Bench { Broken.Assembly, Broken.Assembly.Random };
        AdmitTurning(Bench, "Ballast", { 0.135f, 0.0f, 0.0f }, std::array<Axis2D, 3> { Axis2D { 0.05f, -0.05f }, { 0.05f, 0.0f }, { 0.05f, 0.05f } }, { {}, FinishCategory::WroughtIron, 0.0f }, StockCategory::CastMetal);
        const ContactReport Report = AuditSurfaceContact(Broken.Assembly, Broken.Policy);
        Require(!Report.PassedCondition() && Report.PlumbOffset > Broken.Policy.PlumbLimit, "a weight on one side is reported as hanging out of plumb");
    }

    std::printf("\nfoundation at building scale\n");
    {
        uint32_t Passed = 0u, Parts = 0u;
        float    Tons = 0.0f;
        for (uint32_t Seed = 1u; Seed <= 3u; ++Seed)
        {
            Exhibits::PavilionWork Pavilion = Exhibits::ConstructPavilionProof(Seed);
            const ContactReport    Report   = AuditSurfaceContact(Pavilion.Assembly, Pavilion.Policy);
            Passed += Report.PassedCondition() ? 1u : 0u;
            Parts   = Report.ComponentCount;
            Tons    = Report.TotalMassKg * 0.001f;
            for (const AuditFinding& Finding : Report.Findings) std::printf("    pavilion seed %u: %s / %s %.4f\n", Seed, Finding.Rule.c_str(), Finding.First >= 0 ? Pavilion.Assembly.Components[static_cast<size_t>(Finding.First)].Label.c_str() : "", static_cast<double>(Finding.Magnitude));
        }
        std::printf("  pavilion bay: %u parts, %.1f t\n", Parts, static_cast<double>(Tons));
        Require(Passed == 3u, "the same units raise a pavilion bay that stands together");
    }
    std::printf("\n%s: %u of %u lanterns, %u failing checks\n", FailureCount == 0u ? "PASSED" : "FAILED", PassedTotal, BuiltTotal, FailureCount);
    return FailureCount == 0u ? 0 : 1;
}
