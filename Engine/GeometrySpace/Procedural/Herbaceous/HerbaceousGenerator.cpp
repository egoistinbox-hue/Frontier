/*============================================================================================================================================
                                                          HERBACEOUSGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Parameter schema, half-edge conversion and registration of herbaceous generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/HerbaceousGenerator.h"

#include <algorithm>
#include <array>
#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint16_t StemPartGroup  = 0u; // [idx] - Stems, stalks, tussocks
constexpr uint16_t LeafPartGroup  = 1u; // [idx] - Laminae, pads, fronds
constexpr uint16_t BloomPartGroup = 2u; // [idx] - Petals, spikes, plumes, pods

[[nodiscard]] uint16_t ResolvePartGroup(OrganCategory Category) noexcept
{
    switch (Category)
    {
        case OrganCategory::Lamina:  return LeafPartGroup;
        case OrganCategory::Petal:
        case OrganCategory::Fertile:
        case OrganCategory::Fruit:   return BloomPartGroup;
        default:                     return StemPartGroup;
    }
}

// Append one surface. Mirrored sheets reverse the winding and use their own vertices, so both sides keep a clean normal.
void AppendSurface(const PolygonSurface& Surface, const std::vector<OrganEntry>& Organs, bool TubeCondition, bool MirrorEnabled, PolygonNetwork& Network)
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Network.Vertices.size());
    for (const Arboreal::SurfaceVertex& Entry : Surface.Vertices) (void)Network.AppendVertex(Entry.Position);

    for (const Arboreal::SurfaceFace& Entry : Surface.Faces)
    {
        const uint32_t                       CornerCount = Entry.Corners[3] == Arboreal::VacantCorner ? 3u : 4u;
        std::array<uint32_t, 4u>             Loop        {};
        std::array<Mathematics::UVAxes, 4u>  Parameters  {};
        Axis3D                               Albedo      {};
        float                                Lowest      = 1.0e6f;
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
        {
            const uint32_t                 Source = Entry.Corners[MirrorEnabled ? CornerCount - 1u - CornerIndex : CornerIndex];
            const Arboreal::SurfaceVertex& Corner = Surface.Vertices[Source];
            Loop[CornerIndex]       = FirstVertex + Source;
            Parameters[CornerIndex] = Corner.Parameter;
            Albedo                  = Albedo + Corner.Albedo * (1.0f / static_cast<float>(CornerCount));
            Lowest                  = std::min(Lowest, Corner.Parameter.U);
        }
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount && TubeCondition; ++CornerIndex)
        {
            // 📝 Close the turn: the last column joins fraction 1 instead of jumping back to 0
            if (Lowest < 0.25f && Parameters[CornerIndex].U > 0.75f) Parameters[CornerIndex].U -= 1.0f;
        }

        const OrganEntry&     Organ     = Organs[Surface.Vertices[Entry.Corners[0]].LimbIndex];
        const uint16_t        PartGroup = ResolvePartGroup(Organ.Category);
        if (MirrorEnabled) Albedo = Arboreal::Blend(Albedo, Organ.Underside, Organ.UndersideShare); // 📝 Mirrored sheets are the lower side of a leaf
        FaceShadingAssignment Shading   {};
        Shading.AlbedoLinearRGB = Albedo;
        Shading.Metallic        = 0.0f;
        Shading.Roughness       = PartGroup == LeafPartGroup ? 0.42f : 0.62f;
        Shading.Specular        = PartGroup == LeafPartGroup ? 0.50f : 0.38f;
        (void)Network.AppendFace({ Loop.data(), CornerCount }, { Parameters.data(), CornerCount }, Shading, 0u, PartGroup);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

StandConfiguration InterpretParameters(const ProceduralParameterSet& Params)
{
    StandConfiguration Configuration {};
    Configuration.Seed   = Params.GetSeed("seed", Configuration.Seed);
    Configuration.Detail = static_cast<DetailTier>(std::min(Params.GetEnum("detail_tier", static_cast<uint32_t>(DetailTier::Hero)), 3u));
    for (const StandParameterEntry& Entry : QueryStandParameters())
    {
        Configuration.*Entry.Field = Params.GetFloat(Entry.Key, Configuration.*Entry.Field);
    }
    return Configuration;
}

void ConvertToPolygonNetwork(const StandGeometry& Geometry, bool TwoSidedFoliage, PolygonNetwork& Network)
{
    const std::size_t Sheets      = TwoSidedFoliage ? 2u : 1u;
    const std::size_t VertexCount = Geometry.Stems.Vertices.size() + Sheets * Geometry.Foliage.Vertices.size();
    const std::size_t FaceCount   = Geometry.Stems.Faces.size() + Sheets * Geometry.Foliage.Faces.size();
    Network.Reset();
    Network.ReserveStorage(static_cast<uint32_t>(VertexCount), static_cast<uint32_t>(4u * FaceCount), static_cast<uint32_t>(FaceCount));

    AppendSurface(Geometry.Stems, Geometry.Organs, true, false, Network);
    AppendSurface(Geometry.Foliage, Geometry.Organs, false, false, Network);
    if (TwoSidedFoliage) AppendSurface(Geometry.Foliage, Geometry.Organs, false, true, Network);

    Network.LinkOppositeEdges();
    Network.RecomputeNormals();
}

HerbaceousGenerator::HerbaceousGenerator(const PlantSpecies& SpeciesDefinition)
    : Species(SpeciesDefinition)
    , TypeToken("herbaceous." + SpeciesDefinition.Token)
{
    Schema.push_back({ "seed", "Stand seed", "", "Individual", ProceduralParameterType::Seed, 1.0f, 999999.0f, 1.0f, 1, false });
    ProceduralParameterDescriptor Detail { "detail_tier", "Detail tier", "", "Individual", ProceduralParameterType::Enum, 0.0f, 3.0f, 2.0f, 2, false };
    Detail.EnumLabels = { "Distant", "Standard", "Hero", "Cinematic" };
    Schema.push_back(std::move(Detail));

    const StandConfiguration Typical {};
    for (const StandParameterEntry& Entry : QueryStandParameters())
    {
        Schema.push_back({ std::string(Entry.Key), std::string(Entry.Label), "", std::string(Entry.Group), ProceduralParameterType::Float, Entry.Minimum, Entry.Maximum, Typical.*Entry.Field, 0, false });
    }
    Schema.push_back({ "two_sided_foliage", "Two-sided foliage", "", "Leaves", ProceduralParameterType::Bool, 0.0f, 1.0f, 0.0f, 0, false });
}

ProceduralParameterSet HerbaceousGenerator::BuildDefaultParameters() const
{
    ProceduralParameterSet Defaults {};
    for (const ProceduralParameterDescriptor& Entry : Schema)
    {
        switch (Entry.Type)
        {
            case ProceduralParameterType::Seed: Defaults.SetSeed(Entry.Key, static_cast<uint32_t>(Entry.DefaultInt)); break;
            case ProceduralParameterType::Enum: Defaults.SetEnum(Entry.Key, static_cast<uint32_t>(Entry.DefaultInt)); break;
            case ProceduralParameterType::Bool: Defaults.SetBool(Entry.Key, Entry.DefaultBool); break;
            default:                            Defaults.SetFloat(Entry.Key, Entry.DefaultFloat); break;
        }
    }
    return Defaults;
}

bool HerbaceousGenerator::Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const
{
    OutResult = {};
    const StandGeometry Geometry = ConstructStand(Species, InterpretParameters(Params));
    if (Geometry.Stems.Faces.empty() && Geometry.Foliage.Faces.empty())
    {
        OutResult.DiagnosticMessage = "Species '" + Species.Token + "' grew no geometry; its shoot sequence never appended an organ.";
        return false;
    }

    ConvertToPolygonNetwork(Geometry, Params.GetBool("two_sided_foliage", false), OutResult.Network);
    OutResult.Network.NetworkTitle = Species.VernacularName;
    OutResult.SubParts =
    {
        { "Stems",   "HerbaceousStem",   StemPartGroup,  1001u },
        { "Leaves",  "HerbaceousLeaf",   LeafPartGroup,  1002u },
        { "Flowers", "HerbaceousFlower", BloomPartGroup, 1003u },
    };
    OutResult.BoundsMin     = Geometry.Minimum;
    OutResult.BoundsMax     = Geometry.Maximum;
    OutResult.VertexCount   = static_cast<uint32_t>(OutResult.Network.Vertices.size());
    OutResult.TriangleCount = 0u;
    for (const Face& Entry : OutResult.Network.Faces) OutResult.TriangleCount += Entry.CornerCount - 2u;
    OutResult.ContentHash   = Params.ComputeHash();
    return true;
}

uint32_t RegisterHerbaceousGenerators(ProceduralGeometryRegistry& Registry, const PlantSpeciesRegistry& Species)
{
    uint32_t AcceptedCount = 0u;
    for (const std::unique_ptr<const PlantSpecies>& Entry : Species.QuerySpecies())
    {
        if (Registry.RegisterGenerator(std::make_unique<HerbaceousGenerator>(*Entry))) ++AcceptedCount;
    }
    return AcceptedCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
