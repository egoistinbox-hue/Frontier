/*============================================================================================================================================
                                                             PREVIEWEXPORT.CPP
============================================================================================================================================*/
// 🧩 C interface compiled to WebAssembly so the browser preview displays geometry grown by the engine sources themselves

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeConstruction.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConstruction.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Tightly packed streams that a browser uploads to the graphics device without further conversion
struct PreviewPart
{
    std::vector<float>    Positions  {}; // [m]   - X, Y, Z per vertex
    std::vector<int8_t>   Normals    {}; // [-]   - Signed normalised X, Y, Z, spare
    std::vector<int16_t>  Smooth     {}; // [-]   - The same with 16 bits, for front ends that light glossy leaves
    std::vector<uint8_t>  Pigments   {}; // [0-1] - Square-root encoded albedo, exposure in the last channel
    std::vector<uint8_t>  Attributes {}; // [idx] - Limb category, ramification order, limb hash, entry of the underside register
    std::vector<uint32_t> Triangles  {}; // [idx] - Triangle corners
    std::vector<uint32_t> Edges      {}; // [idx] - Polygon edges without quad diagonals
};

// 📝 Lets a front end aim its camera at one leaf, flower or root system without reading the geometry back
struct OrganBox
{
    uint32_t Category = 0u;                         // [idx] - Organ category
    uint32_t Shoot    = 0u;                         // [idx] - Bearing shoot
    float    Area     = 0.0f;                       // [m²]  - Surface
    Axis3D   Lower    {  1.0e9f,  1.0e9f,  1.0e9f }; // [m]  - Lower bounds
    Axis3D   Upper    { -1.0e9f, -1.0e9f, -1.0e9f }; // [m]  - Upper bounds
    Axis3D   Normal   {};                           // [-]   - Mean normal
};

constexpr uint32_t TreeLibrary        = 0u;  // [idx] - Every other index addresses the plant library
constexpr uint8_t  FruitCategory      = 7u;  // [idx] - Follows the last LimbCategory
constexpr uint8_t  PlantCategoryStart = 16u; // [idx] - Offset separating plant organs from limb categories

GrowthConfiguration            PendingTree      {};
Herbaceous::StandConfiguration PendingStand     {};
std::array<float, 10u>         LatestStatistics {};
std::vector<PreviewPart>       LatestParts(2u);     // [-] - 0 wood or stems, 1 foliage
std::string                    TextFootprint    {}; // [-] - Backing store of the latest published text
std::vector<OrganBox>          LatestBoxes      {};     // [-] - Plant organs, largest first
std::vector<float>             LatestUndersides {};     // [-] - Red, green, blue and share of every distinct lower leaf side; entry 0 = both sides alike
bool                           SmoothEnabled    = false; // [-] - Publish 16-bit normals instead of 8-bit ones
bool                           EdgesEnabled     = true; // [-] - Wireframe edges; front ends without a wireframe save their memory

[[nodiscard]] uint8_t EncodeUnit(float Operand) noexcept
{
    return static_cast<uint8_t>(std::clamp(Operand, 0.0f, 1.0f) * 255.0f + 0.5f);
}

// Append one surface to a part. Resolve returns category, order, hash and underside entry for the limb or organ behind a vertex.
template <typename ResolverType>
void PackSurface(const PolygonSurface& Surface, const ResolverType& Resolve, bool FoliageCondition, PreviewPart& Part)
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Part.Positions.size() / 3u);
    Part.Positions.reserve(Surface.Vertices.size() * 3u);
    if (SmoothEnabled) Part.Smooth.reserve(Surface.Vertices.size() * 4u);
    else               Part.Normals.reserve(Surface.Vertices.size() * 4u);
    Part.Pigments.reserve(Surface.Vertices.size() * 4u);
    Part.Attributes.reserve(Surface.Vertices.size() * 4u);
    Part.Triangles.reserve(Surface.Faces.size() * 6u);
    const auto EncodeSigned = [](float Operand) { return static_cast<int8_t>(std::lround(Operand * 127.0f)); };
    const auto EncodeSmooth = [](float Operand) { return static_cast<int16_t>(std::lround(std::clamp(Operand, -1.0f, 1.0f) * 32767.0f)); };
    const auto EncodeAlbedo = [](float Operand) { return EncodeUnit(std::sqrt(std::max(0.0f, Operand))); };
    for (const SurfaceVertex& Entry : Surface.Vertices)
    {
        const std::array<uint8_t, 4u> Traits = Resolve(Entry.LimbIndex);
        Part.Positions.insert(Part.Positions.end(), { Entry.Position.X, Entry.Position.Y, Entry.Position.Z });
        if (SmoothEnabled) Part.Smooth.insert(Part.Smooth.end(), { EncodeSmooth(Entry.Normal.X), EncodeSmooth(Entry.Normal.Y), EncodeSmooth(Entry.Normal.Z), int16_t { 0 } });
        else               Part.Normals.insert(Part.Normals.end(), { EncodeSigned(Entry.Normal.X), EncodeSigned(Entry.Normal.Y), EncodeSigned(Entry.Normal.Z), int8_t { 0 } });
        Part.Pigments.insert(Part.Pigments.end(), { EncodeAlbedo(Entry.Albedo.X), EncodeAlbedo(Entry.Albedo.Y), EncodeAlbedo(Entry.Albedo.Z), EncodeUnit(Entry.Exposure) });
        Part.Attributes.insert(Part.Attributes.end(), { Traits[0], Traits[1], Traits[2], Traits[3] });
    }
    for (const SurfaceFace& Entry : Surface.Faces)
    {
        Part.Triangles.insert(Part.Triangles.end(), { FirstVertex + Entry.Corners[0], FirstVertex + Entry.Corners[1], FirstVertex + Entry.Corners[2] });
        const uint32_t CornerCount = Entry.Corners[3] == VacantCorner ? 3u : 4u;
        if (CornerCount == 4u) Part.Triangles.insert(Part.Triangles.end(), { FirstVertex + Entry.Corners[0], FirstVertex + Entry.Corners[2], FirstVertex + Entry.Corners[3] });
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount && EdgesEnabled; ++CornerIndex)
        {
            const uint32_t Origin      = Entry.Corners[CornerIndex];
            const uint32_t Destination = Entry.Corners[(CornerIndex + 1u) % CornerCount];
            // 📝 Closed wood visits every edge twice in opposite directions; leaf sheets have open margins and keep all edges
            if (FoliageCondition || Origin < Destination) Part.Edges.insert(Part.Edges.end(), { FirstVertex + Origin, FirstVertex + Destination });
        }
    }
}

// Keep only the faces of a contiguous organ region: one fern frond registers its tissue, spores and stalk in sequence.
[[nodiscard]] PolygonSurface ExtractOrgans(const PolygonSurface& Surface, uint32_t FirstOrgan, uint32_t LastOrgan)
{
    PolygonSurface        Kept {};
    std::vector<uint32_t> Links(Surface.Vertices.size(), VacantCorner);
    for (const SurfaceFace& Entry : Surface.Faces)
    {
        const uint32_t Organ = Surface.Vertices[Entry.Corners[0]].LimbIndex;
        if (Organ < FirstOrgan || Organ > LastOrgan) continue;
        SurfaceFace Face = Entry;
        for (uint32_t& Corner : Face.Corners)
        {
            if (Corner == VacantCorner) continue;
            if (Links[Corner] == VacantCorner) Links[Corner] = Kept.AppendVertex(Surface.Vertices[Corner]);
            Corner = Links[Corner];
        }
        Kept.Faces.push_back(Face);
    }
    return Kept;
}

// Measure every organ of a stand.
void MeasureOrgans(const Herbaceous::StandGeometry& Geometry)
{
    LatestBoxes.assign(Geometry.Organs.size(), {});
    for (std::size_t OrganIndex = 0u; OrganIndex < Geometry.Organs.size(); ++OrganIndex)
    {
        LatestBoxes[OrganIndex].Category = static_cast<uint32_t>(Geometry.Organs[OrganIndex].Category);
        LatestBoxes[OrganIndex].Shoot    = Geometry.Organs[OrganIndex].ShootIndex;
    }
    for (const PolygonSurface* Surface : { &Geometry.Stems, &Geometry.Foliage })
    {
        for (const SurfaceVertex& Entry : Surface->Vertices)
        {
            OrganBox& Box = LatestBoxes[Entry.LimbIndex];
            Box.Lower = { std::min(Box.Lower.X, Entry.Position.X), std::min(Box.Lower.Y, Entry.Position.Y), std::min(Box.Lower.Z, Entry.Position.Z) };
            Box.Upper = { std::max(Box.Upper.X, Entry.Position.X), std::max(Box.Upper.Y, Entry.Position.Y), std::max(Box.Upper.Z, Entry.Position.Z) };
        }
        for (const SurfaceFace& Entry : Surface->Faces)
        {
            const Axis3D First = Surface->Vertices[Entry.Corners[0]].Position;
            const Axis3D Cross = EvaluateCross(Surface->Vertices[Entry.Corners[1]].Position - First, Surface->Vertices[Entry.Corners[2]].Position - First);
            OrganBox&    Box   = LatestBoxes[Surface->Vertices[Entry.Corners[0]].LimbIndex];
            Box.Area  += 0.5f * EvaluateLength(Cross) * (Entry.Corners[3] == VacantCorner ? 1.0f : 2.0f);
            Box.Normal = Box.Normal + Cross;
        }
    }
    std::erase_if(LatestBoxes, [](const OrganBox& Box) { return Box.Area <= 0.0f; });
    std::sort(LatestBoxes.begin(), LatestBoxes.end(), [](const OrganBox& Left, const OrganBox& Right) { return Left.Area > Right.Area; });
}

// Find or add the lower side of an organ. Stands hold a handful of them, because one species shares its colours.
[[nodiscard]] uint8_t RegisterUnderside(const Herbaceous::OrganEntry& Organ)
{
    if (Organ.UndersideShare <= 0.0f) return 0u;
    const std::array<float, 4u> Wanted { Organ.Underside.X, Organ.Underside.Y, Organ.Underside.Z, Organ.UndersideShare };
    std::size_t                 Nearest  = 0u;
    float                       Smallest = 1.0e9f;
    for (std::size_t Entry = 1u; Entry < LatestUndersides.size() / 4u; ++Entry)
    {
        float Remote = 0.0f;
        for (std::size_t Channel = 0u; Channel < 4u; ++Channel) Remote += std::abs(LatestUndersides[4u * Entry + Channel] - Wanted[Channel]);
        if (Remote >= Smallest) continue;
        Smallest = Remote;
        Nearest  = Entry;
    }
    if (Smallest < 0.012f || LatestUndersides.size() >= 4u * 64u) return static_cast<uint8_t>(Nearest);
    LatestUndersides.insert(LatestUndersides.end(), Wanted.begin(), Wanted.end());
    return static_cast<uint8_t>(LatestUndersides.size() / 4u - 1u);
}

[[nodiscard]] const char* PublishText(std::string_view Text)
{
    TextFootprint.assign(Text);
    return TextFootprint.c_str();
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

#define ARBOREAL_EXPORT(Symbol) extern "C" __attribute__((export_name(#Symbol), used))

// 📝 Library 0 holds the trees, library 1 the swamp plants; both answer the same questions
ARBOREAL_EXPORT(QuerySpeciesCount) uint32_t QuerySpeciesCount(uint32_t Library)
{
    return static_cast<uint32_t>(Library == TreeLibrary ? TreeSpeciesRegistry::Global().QuerySpecies().size() : Herbaceous::PlantSpeciesRegistry::Global().QuerySpecies().size());
}

// Field: 0 token, 1 vernacular name, 2 botanical name, 3 habit summary, 4 assemblage.
ARBOREAL_EXPORT(QuerySpeciesText) const char* QuerySpeciesText(uint32_t Library, uint32_t SpeciesIndex, uint32_t Field)
{
    const auto Select = [Field](const auto& Species)
    {
        const std::string* Texts[] = { &Species.Token, &Species.VernacularName, &Species.BotanicalName, &Species.HabitSummary, &Species.Assemblage };
        return PublishText(*Texts[std::min(Field, 4u)]);
    };
    return Library == TreeLibrary ? Select(*TreeSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex]) : Select(*Herbaceous::PlantSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex]);
}

// Report whether a tree species bears fruit, so front ends can hide controls without effect.
ARBOREAL_EXPORT(QueryFruitBearing) uint32_t QueryFruitBearing(uint32_t Library, uint32_t SpeciesIndex)
{
    return Library == TreeLibrary && TreeSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex]->Fruiting.Blueprint != nullptr ? 1u : 0u;
}

ARBOREAL_EXPORT(QueryParameterCount) uint32_t QueryParameterCount(uint32_t Library)
{
    return static_cast<uint32_t>(Library == TreeLibrary ? QueryGrowthParameters().size() : Herbaceous::QueryStandParameters().size());
}

// Field: 0 key, 1 label, 2 group.
ARBOREAL_EXPORT(QueryParameterText) const char* QueryParameterText(uint32_t Library, uint32_t ParameterIndex, uint32_t Field)
{
    const auto Select = [Field](const auto& Entry) { return PublishText(Field == 0u ? Entry.Key : (Field == 1u ? Entry.Label : Entry.Group)); };
    return Library == TreeLibrary ? Select(QueryGrowthParameters()[ParameterIndex]) : Select(Herbaceous::QueryStandParameters()[ParameterIndex]);
}

// Field: 0 minimum, 1 maximum, 2 typical setting.
ARBOREAL_EXPORT(QueryParameterBound) float QueryParameterBound(uint32_t Library, uint32_t ParameterIndex, uint32_t Field)
{
    const auto Select = [Field](const auto& Entry, float Typical) { return Field == 0u ? Entry.Minimum : (Field == 1u ? Entry.Maximum : Typical); };
    if (Library == TreeLibrary)
    {
        const GrowthParameterEntry& Entry = QueryGrowthParameters()[ParameterIndex];
        return Select(Entry, GrowthConfiguration {}.*Entry.Field);
    }
    const Herbaceous::StandParameterEntry& Entry = Herbaceous::QueryStandParameters()[ParameterIndex];
    return Select(Entry, Herbaceous::StandConfiguration {}.*Entry.Field);
}

ARBOREAL_EXPORT(ConfigureParameter) void ConfigureParameter(uint32_t Library, uint32_t ParameterIndex, float Setting)
{
    if (Library == TreeLibrary) PendingTree.*QueryGrowthParameters()[ParameterIndex].Field = Setting;
    else                        PendingStand.*Herbaceous::QueryStandParameters()[ParameterIndex].Field = Setting;
}

ARBOREAL_EXPORT(GrowSpecimen) void GrowSpecimen(uint32_t Library, uint32_t SpeciesIndex, uint32_t Seed, uint32_t Detail)
{
    const DetailTier Tier = static_cast<DetailTier>(std::min(Detail, 3u));
    const auto       Count = [](uint32_t Entry) { return static_cast<float>(Entry); };
    LatestParts.assign(2u, {});
    LatestUndersides.assign(4u, 0.0f);
    if (Library == TreeLibrary)
    {
        PendingTree.Seed   = Seed;
        PendingTree.Detail = Tier;
        TreeGeometry          Geometry = ConstructTree(*TreeSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex], PendingTree);
        const TreeStatistics& Entry    = Geometry.Statistics;
        const auto            Resolve  = [&](uint32_t LimbIndex)
        {
            const Limb& Bearer = Geometry.Limbs.QueryLimb(LimbIndex);
            return std::array<uint8_t, 4u> { static_cast<uint8_t>(Bearer.Category), Bearer.RamificationOrder, static_cast<uint8_t>(Bearer.StreamSalt), uint8_t { 0 } };
        };
        LatestStatistics = { Count(Entry.LimbCount), Count(Entry.LeafCount), Count(Entry.WoodTriangles), Count(Entry.FoliageTriangles + Entry.FruitTriangles), Count(Entry.WeldedJunctions), Count(Entry.FruitCount), 0.0f, Entry.Height, Entry.Spread, Count(Entry.FruitTriangles) };
        PackSurface(Geometry.Wood, Resolve, false, LatestParts[0]);
        Geometry.Wood = {}; // 📝 Every surface is released once packed; browsers on small devices have little memory
        PackSurface(Geometry.Foliage, Resolve, true, LatestParts[1]);
        Geometry.Foliage = {};
        PackSurface(Geometry.Fruit, [](uint32_t) { return std::array<uint8_t, 4u> { FruitCategory, uint8_t { 0 }, uint8_t { 0 }, uint8_t { 0 } }; }, true, LatestParts[1]);
        return;
    }

    PendingStand.Seed   = Seed;
    PendingStand.Detail = Tier;
    Herbaceous::StandGeometry          Geometry = Herbaceous::ConstructStand(*Herbaceous::PlantSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex], PendingStand);
    const Herbaceous::StandStatistics& Entry    = Geometry.Statistics;
    std::vector<uint8_t>               Undersides;
    Undersides.reserve(Geometry.Organs.size());
    for (const Herbaceous::OrganEntry& Organ : Geometry.Organs) Undersides.push_back(RegisterUnderside(Organ));
    const auto                         Resolve  = [&](uint32_t OrganIndex)
    {
        const Herbaceous::OrganEntry& Organ = Geometry.Organs[OrganIndex];
        return std::array<uint8_t, 4u> { static_cast<uint8_t>(PlantCategoryStart + static_cast<uint8_t>(Organ.Category)), uint8_t { 0 }, static_cast<uint8_t>(Organ.ShootIndex), Undersides[OrganIndex] };
    };
    LatestStatistics = { Count(Entry.ShootCount), Count(Entry.LaminaCount), Count(Entry.StemTriangles), Count(Entry.FoliageTriangles), 0.0f, Count(Entry.BloomCount), Entry.WaterElevation, Entry.Height, Entry.Spread, 0.0f };
    MeasureOrgans(Geometry);
    PackSurface(Geometry.Stems, Resolve, false, LatestParts[0]);
    Geometry.Stems = {};
    PackSurface(Geometry.Foliage, Resolve, true, LatestParts[1]);
}

// Toggle the polygon edge stream.
ARBOREAL_EXPORT(ConfigureEdges) void ConfigureEdges(uint32_t Enabled)
{
    EdgesEnabled = Enabled != 0u;
}

// Publish 16-bit normals. The 8-bit stream then stays empty.
ARBOREAL_EXPORT(ConfigureSmoothNormals) void ConfigureSmoothNormals(uint32_t Enabled)
{
    SmoothEnabled = Enabled != 0u;
}

// Grow one organ at natural density. Trees: Study 0 = foliage spray, 1 = fruit cluster. Plants: Study 0 = one mature leaf of the stand.
// Returns 0 when the species has no such organ.
ARBOREAL_EXPORT(GrowStudy) uint32_t GrowStudy(uint32_t Library, uint32_t SpeciesIndex, uint32_t Seed, uint32_t Study)
{
    constexpr float MacroResolution = 2.5f; // [-] - Every needle, scale and awl leaf modelled on its own
    LatestParts.assign(2u, {});
    LatestUndersides.assign(4u, 0.0f);
    if (Library == TreeLibrary)
    {
        const TreeSpecies& Species = *TreeSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex];
        const GrowthRandom Random(Seed);
        PolygonSurface     Organ {};
        LeafSite           Site  {};
        Site.Facing  = { 0.0f, 0.0f, 1.0f };
        Site.Pigment = Species.Foliage.SunPigment;
        uint32_t Count = 1u;
        if (Study == 0u)
        {
            if (Species.Foliage.Blueprint == nullptr) return 0u;
            Species.Foliage.Blueprint->ConstructLeaf(Site, MacroResolution, Random.Derive(1u), Organ);
            PackSurface(Organ, [](uint32_t) { return std::array<uint8_t, 4u> { static_cast<uint8_t>(LimbCategory::Twig), uint8_t { 0 }, uint8_t { 0 }, uint8_t { 0 } }; }, true, LatestParts[1]);
        }
        else
        {
            if (Species.Fruiting.Blueprint == nullptr) return 0u;
            Count = Species.Fruiting.Blueprint->ConstructCluster(Site, MacroResolution, Random.Derive(3u), Organ);
            PackSurface(Organ, [](uint32_t) { return std::array<uint8_t, 4u> { FruitCategory, uint8_t { 0 }, uint8_t { 0 }, uint8_t { 0 } }; }, true, LatestParts[1]);
        }
        LatestStatistics    = {};
        LatestStatistics[1] = static_cast<float>(Count);
        LatestStatistics[3] = static_cast<float>(Organ.CountTriangles());
        return 1u;
    }

    PendingStand.Seed   = Seed;
    PendingStand.Detail = DetailTier::Cinematic;
    const Herbaceous::StandGeometry Geometry = Herbaceous::ConstructStand(*Herbaceous::PlantSpeciesRegistry::Global().QuerySpecies()[SpeciesIndex], PendingStand);
    std::vector<uint32_t> Laminae;
    for (uint32_t OrganIndex = 0u; OrganIndex < Geometry.Organs.size(); ++OrganIndex)
    {
        if (Geometry.Organs[OrganIndex].Category == Herbaceous::OrganCategory::Lamina) Laminae.push_back(OrganIndex);
    }
    if (Laminae.empty()) return 0u;
    const uint32_t       Selected = Laminae[Laminae.size() * 2u / 5u];
    const PolygonSurface Stalk    = ExtractOrgans(Geometry.Stems, Selected, Selected + 2u);
    const PolygonSurface Tissue   = ExtractOrgans(Geometry.Foliage, Selected, Selected + 2u);
    const auto           Resolve  = [&](uint32_t OrganIndex) { return std::array<uint8_t, 4u> { static_cast<uint8_t>(PlantCategoryStart + static_cast<uint8_t>(Geometry.Organs[OrganIndex].Category)), uint8_t { 0 }, uint8_t { 0 }, RegisterUnderside(Geometry.Organs[OrganIndex]) }; };
    PackSurface(Stalk, Resolve, false, LatestParts[0]);
    PackSurface(Tissue, Resolve, true, LatestParts[1]);
    LatestStatistics    = {};
    LatestStatistics[1] = 1.0f;
    LatestStatistics[2] = static_cast<float>(Stalk.CountTriangles());
    LatestStatistics[3] = static_cast<float>(Tissue.CountTriangles());
    return 1u;
}

// Count the measured organs of the latest plant.
ARBOREAL_EXPORT(QueryOrganCount) uint32_t QueryOrganCount()
{
    return static_cast<uint32_t>(LatestBoxes.size());
}

// Field: 0 category, 1 shoot, 2 surface, 3-5 lower bounds, 6-8 upper bounds, 9-11 mean normal. Organs are sorted by surface.
ARBOREAL_EXPORT(QueryOrgan) float QueryOrgan(uint32_t OrganIndex, uint32_t Field)
{
    if (OrganIndex >= LatestBoxes.size()) return 0.0f;
    const OrganBox& Box       = LatestBoxes[OrganIndex];
    const Axis3D    Normal    = NormalizeAxis(Box.Normal, SkywardAxis);
    const float     Extents[] = { static_cast<float>(Box.Category), static_cast<float>(Box.Shoot), Box.Area, Box.Lower.X, Box.Lower.Y, Box.Lower.Z, Box.Upper.X, Box.Upper.Y, Box.Upper.Z, Normal.X, Normal.Y, Normal.Z };
    return Extents[std::min(Field, 11u)];
}

// Release the streams of the latest specimen once the front end has copied them.
ARBOREAL_EXPORT(ReleaseSpecimen) void ReleaseSpecimen()
{
    LatestParts.clear();
    LatestParts.shrink_to_fit();
    LatestParts.resize(2u);
}

// Stream: 0 positions, 1 normals, 2 pigments, 3 attributes, 4 triangle corners, 5 polygon edges, 6 16-bit normals, 7 underside register shared by both parts.
ARBOREAL_EXPORT(ExtractStream) const void* ExtractStream(uint32_t PartIndex, uint32_t Stream)
{
    const PreviewPart& Part      = LatestParts[PartIndex];
    const void*        Streams[] = { Part.Positions.data(), Part.Normals.data(), Part.Pigments.data(), Part.Attributes.data(), Part.Triangles.data(), Part.Edges.data(), Part.Smooth.data(), LatestUndersides.data() };
    return Streams[std::min(Stream, 7u)];
}

// Count scalars, not bytes, of one stream.
ARBOREAL_EXPORT(MeasureStream) uint32_t MeasureStream(uint32_t PartIndex, uint32_t Stream)
{
    const PreviewPart& Part      = LatestParts[PartIndex];
    const std::size_t  Extents[] = { Part.Positions.size(), Part.Normals.size(), Part.Pigments.size(), Part.Attributes.size(), Part.Triangles.size(), Part.Edges.size(), Part.Smooth.size(), LatestUndersides.size() };
    return static_cast<uint32_t>(Extents[std::min(Stream, 7u)]);
}

// Field: 0 limbs or shoots, 1 leaves, 2 wood or stem triangles, 3 foliage triangles, 4 welded junctions, 5 flowers or fruits, 6 water elevation, 7 height, 8 spread, 9 fruit triangles, which close the foliage stream.
ARBOREAL_EXPORT(QueryStatistic) float QueryStatistic(uint32_t Field)
{
    return LatestStatistics[std::min(Field, 9u)];
}
