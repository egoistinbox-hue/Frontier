/*============================================================================================================================================
                                                        LANTERNREGISTRYVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Checks that all lanterns register beside the built-in generators and convert into sound half-edge networks. Needs the full engine library

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGeometryGenerator.h"

#include <cstdio>

using namespace Frontier::GeometrySpace;

//------------------------------------------------------------------------------------------------------------------------
//                                                           MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    ProceduralGeometryRegistry Registry {};
    const uint32_t Builtin  = Registry.GeneratorCount();
    const uint32_t Accepted = EastAsian::RegisterLanternGenerators(Registry);
    const uint32_t Repeated = EastAsian::RegisterLanternGenerators(Registry);
    uint32_t       Failures = Accepted == EastAsian::LanternProgrammeCount && Repeated == 0u && Registry.GeneratorCount() == Builtin + Accepted ? 0u : 1u;
    std::printf("built-in %u, lanterns accepted %u, repeated registration accepted %u\n", Builtin, Accepted, Repeated);
    for (const EastAsian::LanternDescriptor& Entry : EastAsian::QueryLanternRegister())
    {
        const IProceduralGeometryGenerator* Generator = Registry.FindGenerator(std::string("lantern.") + Entry.Token);
        ProceduralGeometryOutput            Output {};
        const bool Built = Generator != nullptr && Generator->QueryDomain() == ProceduralGeometryDomain::Architectural && Generator->Generate(Generator->BuildDefaultParameters(), Output);
        uint32_t   Linked = 0u;
        for (const DirectedEdge& Edge : Output.Network.Edges) Linked += Edge.OppositeEdgeIndex != InvalidNetworkIndex ? 1u : 0u;
        const bool Placed = Entry.Support == Structural::SupportCategory::Suspension ? std::abs(Output.BoundsMax.Z) < 0.010f : (Entry.Support == Structural::SupportCategory::Ground ? std::abs(Output.BoundsMin.Z) < 0.004f : std::abs(Output.BoundsMax.Y) < 0.004f);
        const bool Sound  = Built && Placed && Output.TriangleCount > 1000u && !Output.SubParts.empty() && Linked > 0u;
        std::printf("  lantern.%-12s %8u triangles %2zu parts %5.1f %% linked edges  %s\n", Entry.Token, Output.TriangleCount, Output.SubParts.size(), Output.Network.Edges.empty() ? 0.0 : 100.0 * Linked / static_cast<double>(Output.Network.Edges.size()), Sound ? "ok" : "FAILED");
        Failures += Sound ? 0u : 1u;
    }
    std::printf("%s\n", Failures == 0u ? "PASSED" : "FAILED");
    return Failures == 0u ? 0 : 1;
}
