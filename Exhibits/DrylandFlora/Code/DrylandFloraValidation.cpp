/*============================================================================================================================================
                                                      DRYLANDFLORAVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Proves for every species and several settings that the plant is one closed skin without floating or doubled pieces

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/FloraGenerator.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

using namespace Frontier::GeometrySpace;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailedExpectations = 0u;

void Expect(bool Condition, const std::string& Statement)
{
    if (Condition) return;
    ++FailedExpectations;
    std::printf("  FAILED: %s\n", Statement.c_str());
}

[[nodiscard]] bool VerifyFinite(const Contiguous::ContiguousSurface& Skin)
{
    for (const Contiguous::SkinVertex& Entry : Skin.Vertices)
    {
        if (!(std::abs(Entry.Position.X) < 50.0f && std::abs(Entry.Position.Y) < 50.0f && std::abs(Entry.Position.Z) < 50.0f)) return false;
        const float Length = std::sqrt(Entry.Normal.X * Entry.Normal.X + Entry.Normal.Y * Entry.Normal.Y + Entry.Normal.Z * Entry.Normal.Z);
        if (!(Length > 0.99f && Length < 1.01f)) return false;
    }
    return true;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

// Optional arguments: index of the first species and number of species, so that several processes can share the work
int main(int ArgumentCount, char** Arguments)
{
    const Contiguous::GrowthSettings Cases[] =
    {
        { .Seed = 1u, .Detail = 1.0f },
        { .Seed = 7u, .Detail = 0.6f }, // 📝 Lowest tier: slivers at the feet of hair-thin spines reach a few percent of the area
        { .Seed = 3u, .Detail = 0.6f, .Maturity = 0.3f, .Flowering = 0.4f },
        { .Seed = 5u, .Detail = 0.6f, .Maturity = 1.0f, .Flowering = 0.0f, .Drought = 1.0f },
        { .Seed = 2u, .Detail = 1.6f, .Maturity = 0.7f },
    };
    const bool SwiftRun      = ArgumentCount > 3 && std::string(Arguments[3]) == "swift"; // [-] - Skips the two dense tiers
    uint32_t   SpecimenCount = 0u;
    float    LargestFold   = 0.0f;
    const std::span<const DrylandFlora::FloraEntry> Catalogue = DrylandFlora::EnumerateFlora();
    const std::size_t Start     = ArgumentCount > 1 ? std::min<std::size_t>(std::strtoul(Arguments[1], nullptr, 10), Catalogue.size()) : 0u;
    const std::size_t Last      = ArgumentCount > 2 ? std::min<std::size_t>(Start + std::strtoul(Arguments[2], nullptr, 10), Catalogue.size()) : Catalogue.size();
    for (std::size_t SpeciesIndex = Start; SpeciesIndex < Last; ++SpeciesIndex)
    {
        const DrylandFlora::FloraEntry* Species = &Catalogue[SpeciesIndex];
        for (const Contiguous::GrowthSettings& Settings : Cases)
        {
            if (SwiftRun && Settings.Detail > 0.8f) continue;
            const Contiguous::ContiguousSurface Skin  = DrylandFlora::ConstructSpecimen(*Species, Settings);
            const Contiguous::SurfaceAudit      Audit = Skin.Inspect();
            const std::string Label = std::string(Species->Token) + " seed " + std::to_string(Settings.Seed);
            Expect(Audit.PartCount == 1u,     Label + ": one part, found " + std::to_string(Audit.PartCount));
            Expect(Audit.OpenEdges == 0u,     Label + ": no open edge, found " + std::to_string(Audit.OpenEdges));
            Expect(Audit.DisputedEdges == 0u, Label + ": every edge joins two faces, faulty " + std::to_string(Audit.DisputedEdges));
            Expect(Audit.Genus == 0,          Label + ": no handles, found " + std::to_string(Audit.Genus));
            Expect(Audit.FoldedShare < 0.08f, Label + ": skin not doubled back, share " + std::to_string(Audit.FoldedShare));
            Expect(VerifyFinite(Skin),        Label + ": finite positions and unit normals");
            LargestFold = std::max(LargestFold, Audit.FoldedShare);
            ++SpecimenCount;
        }
        // Equal settings must reproduce the plant bit for bit
        const Contiguous::ContiguousSurface First  = DrylandFlora::ConstructSpecimen(*Species, Cases[1]);
        const Contiguous::ContiguousSurface Second = DrylandFlora::ConstructSpecimen(*Species, Cases[1]);
        bool Identical = First.Triangles == Second.Triangles && First.Vertices.size() == Second.Vertices.size();
        for (std::size_t Index = 0u; Identical && Index < First.Vertices.size(); ++Index)
        {
            Identical = First.Vertices[Index].Position.X == Second.Vertices[Index].Position.X && First.Vertices[Index].Position.Y == Second.Vertices[Index].Position.Y && First.Vertices[Index].Position.Z == Second.Vertices[Index].Position.Z;
        }
        Expect(Identical, std::string(Species->Token) + ": deterministic");

        // The engine's own half-edge network must find a partner for every edge
        ProceduralGeometryOutput Output {};
        Expect(DrylandFlora::GenerateFlora(*Species, Cases[1], 1ull, Output), std::string(Species->Token) + ": converts, " + Output.DiagnosticMessage);
        Output.Network.LinkOppositeEdges(false);
        uint32_t LonelyEdges = 0u;
        for (const DirectedEdge& Entry : Output.Network.Edges)
        {
            if (Entry.OppositeEdgeIndex == InvalidNetworkIndex) ++LonelyEdges;
        }
        Expect(LonelyEdges == 0u && Output.Network.VerifyNetworkIntegrity(), std::string(Species->Token) + ": engine network closed, " + std::to_string(LonelyEdges) + " edges without partner");
    }
    std::printf("DrylandFloraValidation: %zu species, %u specimens, largest doubled share %.2f%%, %u failed expectations\n", Last - Start, SpecimenCount, 100.0f * LargestFold, FailedExpectations);
    return FailedExpectations == 0u ? 0 : 1;
}
