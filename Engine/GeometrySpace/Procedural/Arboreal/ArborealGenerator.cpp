/*============================================================================================================================================
                                                           ARBOREALGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Parameter schema, half-edge conversion and registration of arboreal generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/ArborealGenerator.h"

#include <algorithm>
#include <array>
#include <memory>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint16_t BolePartGroup    = 0u; // [idx] - Trunk and co-dominant stems
constexpr uint16_t BoughPartGroup   = 1u; // [idx] - Boughs and twigs
constexpr uint16_t RootPartGroup    = 2u; // [idx] - Surface, prop and aerial roots, knees
constexpr uint16_t FoliagePartGroup = 3u; // [idx] - Leaves
constexpr uint16_t FruitPartGroup   = 4u; // [idx] - Fruits, bunches, bracts

[[nodiscard]] uint16_t ResolvePartGroup(LimbCategory Category) noexcept
{
    switch (Category)
    {
        case LimbCategory::Bole:  return BolePartGroup;
        case LimbCategory::Bough:
        case LimbCategory::Twig:  return BoughPartGroup;
        default:                  return RootPartGroup;
    }
}

// Append one surface. Mirrored sheets reverse the winding and use their own vertices, so both sides keep a clean normal.
void AppendSurface(
    const PolygonSurface& Surface,
    const LimbNetwork&    Limbs,
    uint16_t              SheetGroup,
    bool                  MirrorEnabled,
    PolygonNetwork&       Network)
{
    const bool     FoliageCondition = SheetGroup >= FoliagePartGroup; // 📝 Wood derives its group per limb instead
    const uint32_t FirstVertex      = static_cast<uint32_t>(Network.Vertices.size());
    for (const SurfaceVertex& Entry : Surface.Vertices) (void)Network.AppendVertex(Entry.Position);

    FaceShadingAssignment Shading {};
    Shading.Metallic  = 0.0f;
    Shading.Roughness = FoliageCondition ? 0.46f : 0.86f;
    Shading.Specular  = FoliageCondition ? 0.50f : 0.32f;
    for (const SurfaceFace& Entry : Surface.Faces)
    {
        const uint32_t             CornerCount = Entry.Corners[3] == VacantCorner ? 3u : 4u;
        std::array<uint32_t, 4u>   Loop        {};
        std::array<UVAxes, 4u>     Parameters  {};
        Axis3D                     Albedo      {};
        float                      Lowest      = 1.0e6f;
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
        {
            const uint32_t       Source = Entry.Corners[MirrorEnabled ? CornerCount - 1u - CornerIndex : CornerIndex];
            const SurfaceVertex& Corner = Surface.Vertices[Source];
            Loop[CornerIndex]       = FirstVertex + Source;
            Parameters[CornerIndex] = Corner.Parameter;
            Albedo                  = Albedo + Corner.Albedo * (1.0f / static_cast<float>(CornerCount));
            Lowest                  = std::min(Lowest, Corner.Parameter.U);
        }
        if (!FoliageCondition)
        {
            // 📝 Close the turn: the last column joins fraction 1 instead of jumping back to 0
            for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
            {
                if (Lowest < 0.25f && Parameters[CornerIndex].U > 0.75f) Parameters[CornerIndex].U -= 1.0f;
            }
        }
        Shading.AlbedoLinearRGB  = Albedo;
        const uint32_t LimbIndex = Surface.Vertices[Entry.Corners[0]].LimbIndex;
        const uint16_t PartGroup = FoliageCondition ? SheetGroup : ResolvePartGroup(Limbs.QueryLimb(LimbIndex).Category);
        (void)Network.AppendFace({ Loop.data(), CornerCount }, { Parameters.data(), CornerCount }, Shading, 0u, PartGroup);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

GrowthConfiguration InterpretParameters(const ProceduralParameterSet& Params)
{
    GrowthConfiguration Configuration {};
    Configuration.Seed   = Params.GetSeed("seed", Configuration.Seed);
    Configuration.Detail = static_cast<DetailTier>(std::min(Params.GetEnum("detail_tier", static_cast<uint32_t>(DetailTier::Hero)), 3u));
    for (const GrowthParameterEntry& Entry : QueryGrowthParameters())
    {
        Configuration.*Entry.Field = Params.GetFloat(Entry.Key, Configuration.*Entry.Field);
    }
    return Configuration;
}

void ConvertToPolygonNetwork(const TreeGeometry& Geometry, bool TwoSidedFoliage, PolygonNetwork& Network)
{
    const std::size_t Sheets      = TwoSidedFoliage ? 2u : 1u;
    const std::size_t VertexCount = Geometry.Wood.Vertices.size() + Sheets * (Geometry.Foliage.Vertices.size() + Geometry.Fruit.Vertices.size());
    const std::size_t FaceCount   = Geometry.Wood.Faces.size() + Sheets * (Geometry.Foliage.Faces.size() + Geometry.Fruit.Faces.size());
    Network.Reset();
    Network.ReserveStorage(static_cast<uint32_t>(VertexCount), static_cast<uint32_t>(4u * FaceCount), static_cast<uint32_t>(FaceCount));

    AppendSurface(Geometry.Wood, Geometry.Limbs, BolePartGroup, false, Network);
    for (const bool MirrorEnabled : { false, true })
    {
        if (MirrorEnabled && !TwoSidedFoliage) break;
        AppendSurface(Geometry.Foliage, Geometry.Limbs, FoliagePartGroup, MirrorEnabled, Network);
        AppendSurface(Geometry.Fruit, Geometry.Limbs, FruitPartGroup, MirrorEnabled, Network);
    }

    Network.LinkOppositeEdges();
    Network.RecomputeNormals();
}

ArborealGenerator::ArborealGenerator(const TreeSpecies& SpeciesDefinition)
    : Species(SpeciesDefinition)
    , TypeToken("arboreal." + SpeciesDefinition.Token)
{
    Schema.push_back({ "seed", "Tree seed", "", "Individual", ProceduralParameterType::Seed, 1.0f, 999999.0f, 1.0f, 1, false });
    ProceduralParameterDescriptor Detail { "detail_tier", "Detail tier", "", "Individual", ProceduralParameterType::Enum, 0.0f, 3.0f, 2.0f, 2, false };
    Detail.EnumLabels = { "Distant", "Standard", "Hero", "Cinematic" };
    Schema.push_back(std::move(Detail));

    const GrowthConfiguration Typical {};
    for (const GrowthParameterEntry& Entry : QueryGrowthParameters())
    {
        Schema.push_back({ std::string(Entry.Key), std::string(Entry.Label), "", std::string(Entry.Group), ProceduralParameterType::Float, Entry.Minimum, Entry.Maximum, Typical.*Entry.Field, 0, false });
    }
    Schema.push_back({ "two_sided_foliage", "Two-sided foliage", "", "Foliage", ProceduralParameterType::Bool, 0.0f, 1.0f, 0.0f, 0, false });
}

ProceduralParameterSet ArborealGenerator::BuildDefaultParameters() const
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

bool ArborealGenerator::Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const
{
    OutResult = {};
    const TreeGeometry Geometry = ConstructTree(Species, InterpretParameters(Params));
    if (Geometry.Wood.Faces.empty())
    {
        OutResult.DiagnosticMessage = "Species '" + Species.Token + "' grew no wood; its growth sequence never appended a limb.";
        return false;
    }

    ConvertToPolygonNetwork(Geometry, Params.GetBool("two_sided_foliage", false), OutResult.Network);
    OutResult.Network.NetworkTitle = Species.VernacularName;
    OutResult.SubParts =
    {
        { "Bole",    "ArborealBark",    BolePartGroup,    1001u },
        { "Boughs",  "ArborealBark",    BoughPartGroup,   1001u },
        { "Roots",   "ArborealRoot",    RootPartGroup,    1002u },
        { "Foliage", "ArborealFoliage", FoliagePartGroup, 1003u },
        { "Fruit",   "ArborealFruit",   FruitPartGroup,   1004u },
    };
    OutResult.BoundsMin     = Geometry.Minimum;
    OutResult.BoundsMax     = Geometry.Maximum;
    OutResult.VertexCount   = static_cast<uint32_t>(OutResult.Network.Vertices.size());
    OutResult.TriangleCount = 0u;
    for (const Face& Entry : OutResult.Network.Faces) OutResult.TriangleCount += Entry.CornerCount - 2u;
    OutResult.ContentHash   = Params.ComputeHash();
    return true;
}

uint32_t RegisterArborealGenerators(ProceduralGeometryRegistry& Registry, const TreeSpeciesRegistry& Species)
{
    uint32_t AcceptedCount = 0u;
    for (const std::unique_ptr<const TreeSpecies>& Entry : Species.QuerySpecies())
    {
        if (Registry.RegisterGenerator(std::make_unique<ArborealGenerator>(*Entry))) ++AcceptedCount;
    }
    return AcceptedCount;
}

} // namespace Frontier::GeometrySpace::Arboreal
