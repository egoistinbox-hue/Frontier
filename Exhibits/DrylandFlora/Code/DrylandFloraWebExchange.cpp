/*============================================================================================================================================
                                                       DRYLANDFLORAWEBEXCHANGE.CPP
============================================================================================================================================*/
// 🧩 WebAssembly bridge: grows one specimen and hands packed vertices, indices, vantages and the edge audit to the browser

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/FloraCatalogue.h"

#include <algorithm>
#include <cmath>
#include <string>

using namespace Frontier::GeometrySpace;
using Frontier::GeometrySpace::Arboreal::Axis3D;

#define PREVIEW_EXPORT(Title) extern "C" __attribute__((export_name(Title)))

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 24 bytes; the vertex shader unpacks the octahedral normal and the square-root encoded pigment.
struct PackedVertex
{
    float    Position[3] {}; // [m]
    int16_t  Normal[2]   {}; // [-]   - Octahedral, signed normalized
    uint8_t  Pigment[3]  {}; // [-]   - Square root of the linear colour
    uint8_t  Tissue      = 0u; // [idx] - TissueCategory
    int16_t  Grain       = 0;  // [cnt] - Vein coordinate × 32
    uint16_t Reserved    = 0u;
};
static_assert(sizeof(PackedVertex) == 24u);

std::vector<PackedVertex> PackedVertices {};
std::vector<uint32_t>     Indices        {};
std::vector<float>        Measures       {}; // Audit and bounds, then nine numbers per vantage
std::string               Catalogue      {};

void AppendQuoted(std::string& Text, std::string_view Entry)
{
    Text += '"';
    for (const char Letter : Entry)
    {
        if (Letter == '"' || Letter == '\\') Text += '\\';
        Text += Letter;
    }
    Text += '"';
}

[[nodiscard]] int16_t EncodeSigned(float Fraction) noexcept { return static_cast<int16_t>(std::lround(std::clamp(Fraction, -1.0f, 1.0f) * 32767.0f)); }
[[nodiscard]] uint8_t EncodePigment(float Channel) noexcept { return static_cast<uint8_t>(std::lround(std::sqrt(std::clamp(Channel, 0.0f, 1.0f)) * 255.0f)); }

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    EXPORTED FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

PREVIEW_EXPORT("catalogue_address") const char* RetrieveCatalogueAddress()
{
    if (Catalogue.empty())
    {
        Catalogue = "[";
        for (const DrylandFlora::FloraEntry& Entry : DrylandFlora::EnumerateFlora())
        {
            if (Catalogue.size() > 1u) Catalogue += ',';
            AppendQuoted(Catalogue, Entry.Token);
        }
        Catalogue += ']';
    }
    return Catalogue.c_str();
}

PREVIEW_EXPORT("catalogue_length") uint32_t QueryCatalogueLength() { return static_cast<uint32_t>(Catalogue.size()); }

PREVIEW_EXPORT("grow_specimen") int32_t GrowSpecimen(uint32_t SpeciesIndex, uint32_t Seed, float Detail, float Maturity, float Flowering, float Drought)
{
    const std::span<const DrylandFlora::FloraEntry> Species = DrylandFlora::EnumerateFlora();
    if (SpeciesIndex >= Species.size()) return 0;
    PackedVertices = {}; Indices = {}; Measures = {};

    Contiguous::GrowthSettings Settings {};
    Settings.Seed = Seed; Settings.Detail = Detail; Settings.Maturity = Maturity; Settings.Flowering = Flowering; Settings.Drought = Drought;
    Contiguous::ContiguousSurface     Skin  = DrylandFlora::ConstructSpecimen(Species[SpeciesIndex], Settings);
    const Contiguous::SurfaceAudit    Audit = Skin.Inspect();

    Axis3D Lower {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D Upper { -1.0e9f, -1.0e9f, -1.0e9f };
    float  Reach = 0.0f;
    PackedVertices.reserve(Skin.Vertices.size());
    for (const Contiguous::SkinVertex& Entry : Skin.Vertices)
    {
        PackedVertex Packed {};
        Packed.Position[0] = Entry.Position.X; Packed.Position[1] = Entry.Position.Y; Packed.Position[2] = Entry.Position.Z;
        Lower = { std::min(Lower.X, Entry.Position.X), std::min(Lower.Y, Entry.Position.Y), std::min(Lower.Z, Entry.Position.Z) };
        Upper = { std::max(Upper.X, Entry.Position.X), std::max(Upper.Y, Entry.Position.Y), std::max(Upper.Z, Entry.Position.Z) };
        if (Entry.Position.Z > 0.0f) Reach = std::max(Reach, std::hypot(Entry.Position.X, Entry.Position.Y));
        const float Sum = std::abs(Entry.Normal.X) + std::abs(Entry.Normal.Y) + std::abs(Entry.Normal.Z) + 1.0e-9f;
        float       U   = Entry.Normal.X / Sum;
        float       V   = Entry.Normal.Y / Sum;
        if (Entry.Normal.Z < 0.0f)
        {
            const float Folded = (1.0f - std::abs(V)) * (U >= 0.0f ? 1.0f : -1.0f);
            V = (1.0f - std::abs(U)) * (V >= 0.0f ? 1.0f : -1.0f);
            U = Folded;
        }
        Packed.Normal[0]  = EncodeSigned(U); Packed.Normal[1] = EncodeSigned(V);
        Packed.Pigment[0] = EncodePigment(Entry.Pigment.X); Packed.Pigment[1] = EncodePigment(Entry.Pigment.Y); Packed.Pigment[2] = EncodePigment(Entry.Pigment.Z);
        Packed.Tissue     = static_cast<uint8_t>(Entry.Tissue);
        Packed.Grain      = static_cast<int16_t>(std::clamp(Entry.Grain, 0.0f, 1023.0f) * 32.0f);
        PackedVertices.push_back(Packed);
    }
    Indices  = std::move(Skin.Triangles);
    Measures = { static_cast<float>(Audit.TriangleCount), static_cast<float>(Audit.VertexCount), static_cast<float>(Audit.PartCount), static_cast<float>(Audit.OpenEdges), static_cast<float>(Audit.DisputedEdges), static_cast<float>(Audit.Genus), Audit.FoldedShare, Reach,
                 Lower.X, Lower.Y, Lower.Z, Upper.X, Upper.Y, Upper.Z };
    for (const Contiguous::Vantage& Entry : Skin.Vantages)
    {
        for (const float Number : { static_cast<float>(Entry.Feature), Entry.Focus.X, Entry.Focus.Y, Entry.Focus.Z, Entry.Outward.X, Entry.Outward.Y, Entry.Outward.Z, Entry.Extent }) Measures.push_back(Number);
    }
    return 1;
}

PREVIEW_EXPORT("vertex_address")  const PackedVertex* RetrieveVertexAddress()  { return PackedVertices.data(); }
PREVIEW_EXPORT("vertex_count")    uint32_t            QueryVertexCount()       { return static_cast<uint32_t>(PackedVertices.size()); }
PREVIEW_EXPORT("index_address")   const uint32_t*     RetrieveIndexAddress()   { return Indices.data(); }
PREVIEW_EXPORT("index_count")     uint32_t            QueryIndexCount()        { return static_cast<uint32_t>(Indices.size()); }
PREVIEW_EXPORT("measure_address") const float*        RetrieveMeasureAddress() { return Measures.data(); }
PREVIEW_EXPORT("measure_count")   uint32_t            QueryMeasureCount()      { return static_cast<uint32_t>(Measures.size()); }
PREVIEW_EXPORT("release_specimen") void               ReleaseSpecimen()        { PackedVertices = {}; Indices = {}; Measures = {}; }
