/*============================================================================================================================================
                                                         MARINEFLORAVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Audits every marine species: one closed skin, sound edges, handles only where a blade is perforated, determinism, surge and registry output

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/CurrentDeformation.h"
#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineGenerator.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <set>
#include <string>

using namespace Frontier::GeometrySpace;

//------------------------------------------------------------------------------------------------------------------------
//                                                 INTERNAL FUNCTIONS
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

[[nodiscard]] bool VerifyFinite(const MarineFlora::MarineSpecimen& Specimen)
{
    for (const Contiguous::SkinVertex& Entry : Specimen.Skin.Vertices)
    {
        if (!(std::abs(Entry.Position.X) < 50.0f && std::abs(Entry.Position.Y) < 50.0f && std::abs(Entry.Position.Z) < 50.0f)) return false;
        const float Length = MarineFlora::EvaluateLength(Entry.Normal);
        if (!(Length > 0.99f && Length < 1.01f)) return false;
        if (!(Entry.Pigment.X >= 0.0f && Entry.Pigment.X <= 1.0f && Entry.Pigment.Y >= 0.0f && Entry.Pigment.Y <= 1.0f && Entry.Pigment.Z >= 0.0f && Entry.Pigment.Z <= 1.0f)) return false;
    }
    return std::all_of(Specimen.Reaches.begin(), Specimen.Reaches.end(), [](float Reach) { return Reach >= 0.0f && Reach < 60.0f; });
}

// The anchorage must not move, and no vertex may travel farther than the thallus is long.
void InspectSurge(const MarineFlora::MarineEntry& Species, const MarineFlora::MarineSpecimen& Specimen, const std::string& Label)
{
    const float Stature = *std::max_element(Specimen.Reaches.begin(), Specimen.Reaches.end());
    float       Largest = 0.0f;
    float       Rooted  = 0.0f;
    for (const float Elapsed : { 0.0f, 1.7f, 4.1f, 9.3f })
    {
        const MarineFlora::SurgeReading Reading { .Elapsed = Elapsed, .Strength = 1.0f, .Pliancy = Species.Pliancy, .Stature = Stature };
        for (std::size_t Index = 0u; Index < Specimen.Reaches.size(); ++Index)
        {
            const float Travel = MarineFlora::EvaluateLength(MarineFlora::EvaluateSurgeOffset(Specimen.Skin.Vertices[Index].Position, Specimen.Reaches[Index], Reading));
            Largest = std::max(Largest, Travel);
            if (Specimen.Reaches[Index] == 0.0f) Rooted = std::max(Rooted, Travel);
        }
    }
    Expect(Rooted < 1.0e-6f, Label + ": anchorage at rest");
    Expect(Largest <= Stature, Label + ": surge shorter than the thallus, " + std::to_string(Largest) + " of " + std::to_string(Stature) + " m");
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

// Optional arguments: index of the first species, number of species, and "swift" to leave out the two dense tiers
int main(int ArgumentCount, char** Arguments)
{
    const MarineFlora::MarineSettings Cases[] =
    {
        { .Seed = 1u, .Detail = 1.0f },
        { .Seed = 7u, .Detail = 0.6f },
        { .Seed = 3u, .Detail = 0.4f, .Maturity = 0.0f, .Fertility = 0.0f, .Current = 0.0f, .Wear = 0.0f },
        { .Seed = 5u, .Detail = 0.6f, .Maturity = 0.6f, .Fertility = 1.0f, .Current = 1.0f, .Wear = 1.0f },
        { .Seed = 2u, .Detail = 1.6f },
    };
    const std::span<const MarineFlora::MarineEntry> Species = MarineFlora::EnumerateMarineFlora();
    const std::size_t Start     = ArgumentCount > 1 ? std::min<std::size_t>(std::strtoul(Arguments[1], nullptr, 10), Species.size()) : 0u;
    const std::size_t Last      = ArgumentCount > 2 ? std::min<std::size_t>(Start + std::strtoul(Arguments[2], nullptr, 10), Species.size()) : Species.size();
    const bool        SwiftRun  = ArgumentCount > 3 && std::string_view(Arguments[3]) == "swift";
    uint32_t          SpecimenCount = 0u;
    uint64_t          TriangleTotal = 0u;

    std::set<std::string_view> Tokens {};
    for (const MarineFlora::MarineEntry& Entry : Species)
    {
        Expect(Tokens.insert(Entry.Token).second, std::string(Entry.Token) + ": token used once");
        Expect(!Entry.BotanicalName.empty() && !Entry.Diagnosis.empty() && Entry.ShallowDepth < Entry.DeepDepth, std::string(Entry.Token) + ": complete entry");
    }

    for (std::size_t SpeciesIndex = Start; SpeciesIndex < Last; ++SpeciesIndex)
    {
        const MarineFlora::MarineEntry& Entry      = Species[SpeciesIndex];
        const bool                      Perforated = Entry.Token == "sea_colander";
        for (const MarineFlora::MarineSettings& Settings : Cases)
        {
            if (SwiftRun && Settings.Detail > 0.8f) continue;
            const MarineFlora::MarineSpecimen Specimen = MarineFlora::ConstructMarineSpecimen(Entry, Settings);
            const Contiguous::SurfaceAudit    Audit    = Specimen.Skin.Inspect();
            const std::string                 Label    = std::string(Entry.Token) + " seed " + std::to_string(Settings.Seed);
            Expect(Specimen.Reaches.size() == Specimen.Skin.Vertices.size(), Label + ": one reach per vertex");
            Expect(Audit.PartCount == 1u,     Label + ": one part, found " + std::to_string(Audit.PartCount));
            Expect(Audit.OpenEdges == 0u,     Label + ": no open edge, found " + std::to_string(Audit.OpenEdges));
            Expect(Audit.DisputedEdges == 0u, Label + ": every edge joins two faces, faulty " + std::to_string(Audit.DisputedEdges));
            Expect(Perforated ? Audit.Genus >= 0 : Audit.Genus == 0, Label + ": handles " + std::to_string(Audit.Genus));
            Expect(Audit.FoldedShare < 0.08f, Label + ": skin not doubled back, share " + std::to_string(Audit.FoldedShare));
            Expect(VerifyFinite(Specimen),    Label + ": finite positions, unit normals, pigment in range");
            InspectSurge(Entry, Specimen, Label);
            TriangleTotal += Audit.TriangleCount;
            ++SpecimenCount;
            if (&Settings == &Cases[SwiftRun ? 1 : 0])
            {
                float Height = 0.0f;
                for (const Contiguous::SkinVertex& Vertex : Specimen.Skin.Vertices) Height = std::max(Height, Vertex.Position.Z);
                std::printf("%-24s %8u triangles  genus %3d  folded %.3f  height %6.3f m\n", std::string(Entry.Token).c_str(), Audit.TriangleCount, Audit.Genus, static_cast<double>(Audit.FoldedShare), static_cast<double>(Height));
            }
        }

        // Equal settings must reproduce the plant bit for bit
        const MarineFlora::MarineSpecimen First  = MarineFlora::ConstructMarineSpecimen(Entry, Cases[2]);
        const MarineFlora::MarineSpecimen Second = MarineFlora::ConstructMarineSpecimen(Entry, Cases[2]);
        bool Equal = First.Skin.Vertices.size() == Second.Skin.Vertices.size() && First.Skin.Triangles == Second.Skin.Triangles && First.Reaches == Second.Reaches;
        for (std::size_t Index = 0u; Equal && Index < First.Skin.Vertices.size(); ++Index) Equal = std::memcmp(&First.Skin.Vertices[Index].Position, &Second.Skin.Vertices[Index].Position, sizeof(MarineFlora::Axis3D)) == 0;
        Expect(Equal, std::string(Entry.Token) + ": deterministic");

        // The registry path must deliver the same faces as PolygonNetwork
        const MarineFlora::MarineGenerator Generator(Entry);
        ProceduralParameterSet             Params = Generator.BuildDefaultParameters();
        Params.SetFloat("detail", 0.4f);
        ProceduralGeometryOutput           Output {};
        const bool                         Grown  = Generator.Generate(Params, Output);
        Expect(Grown, std::string(Entry.Token) + ": registry output, " + Output.DiagnosticMessage);
        Expect(Output.TriangleCount > 0u && Output.Network.Faces.size() == Output.TriangleCount, std::string(Entry.Token) + ": PolygonNetwork holds every face");
    }
    std::printf("%u specimens of %zu species, %llu triangles audited, %u failures\n", SpecimenCount, Last - Start, static_cast<unsigned long long>(TriangleTotal), FailedExpectations);
    return FailedExpectations == 0u ? EXIT_SUCCESS : EXIT_FAILURE;
}
