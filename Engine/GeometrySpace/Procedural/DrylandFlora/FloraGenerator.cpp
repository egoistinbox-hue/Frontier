/*============================================================================================================================================
                                                         FLORAGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Parameter schema, conversion to the half-edge network and registration of one-skin generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/FloraGenerator.h"

#include <algorithm>
#include <array>
#include <memory>

namespace Frontier::GeometrySpace::DrylandFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint16_t StemPartGroup  = 0u; // [idx] - Stems, bark, wool, thorns, roots
constexpr uint16_t LeafPartGroup  = 1u; // [idx] - Leaves
constexpr uint16_t BloomPartGroup = 2u; // [idx] - Petals, stamens, fruit

struct TissueResponse
{
    uint16_t PartGroup = StemPartGroup;
    float    Roughness = 0.6f;
    float    Specular  = 0.4f;
};

// Indexed by TissueCategory
constexpr std::array<TissueResponse, 10u> Responses
{{
    { StemPartGroup,  0.44f, 0.50f }, // Epidermis
    { StemPartGroup,  0.92f, 0.30f }, // Bark
    { LeafPartGroup,  0.46f, 0.50f }, // Lamina
    { BloomPartGroup, 0.52f, 0.45f }, // Petal
    { StemPartGroup,  0.36f, 0.50f }, // Thorn
    { StemPartGroup,  0.95f, 0.25f }, // Wool
    { StemPartGroup,  0.88f, 0.30f }, // Root
    { BloomPartGroup, 0.30f, 0.55f }, // Fruit
    { BloomPartGroup, 0.60f, 0.40f }, // Anther
    { LeafPartGroup,  0.82f, 0.30f }, // Papery
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

FloraGenerator::FloraGenerator(const FloraEntry& SpeciesDefinition)
    : Species(SpeciesDefinition)
    , TypeToken("flora." + std::string(SpeciesDefinition.Token))
{
    const GrowthSettings Typical {};
    Schema.push_back({ "seed", "Seed", "", "Growth", ProceduralParameterType::Seed, 0.0f, 0.0f, 0.0f, static_cast<int32_t>(Typical.Seed), false });
    Schema.push_back({ "detail", "Detail", "", "Growth", ProceduralParameterType::Float, 0.4f, 2.0f, Typical.Detail, 0, false });
    Schema.push_back({ "maturity", "Maturity", "", "Growth", ProceduralParameterType::Float, 0.3f, 1.0f, Typical.Maturity, 0, false });
    Schema.push_back({ "flowering", "Flowers and fruit", "", "Growth", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Flowering, 0, false });
    Schema.push_back({ "drought", "Drought", "", "Growth", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Drought, 0, false });
}

ProceduralParameterSet FloraGenerator::BuildDefaultParameters() const
{
    ProceduralParameterSet Defaults {};
    for (const ProceduralParameterDescriptor& Entry : Schema)
    {
        if (Entry.Type == ProceduralParameterType::Seed) Defaults.SetSeed(Entry.Key, static_cast<uint32_t>(Entry.DefaultInt));
        else                                             Defaults.SetFloat(Entry.Key, Entry.DefaultFloat);
    }
    return Defaults;
}

GrowthSettings InterpretGrowthSettings(const ProceduralParameterSet& Params)
{
    GrowthSettings Settings {};
    Settings.Seed      = Params.GetSeed("seed", Settings.Seed);
    Settings.Detail    = Params.GetFloat("detail", Settings.Detail);
    Settings.Maturity  = Params.GetFloat("maturity", Settings.Maturity);
    Settings.Flowering = Params.GetFloat("flowering", Settings.Flowering);
    Settings.Drought   = Params.GetFloat("drought", Settings.Drought);
    return Settings;
}

bool GenerateFlora(const FloraEntry& Species, const GrowthSettings& Settings, uint64_t ContentHash, ProceduralGeometryOutput& OutResult)
{
    OutResult = {};
    const ContiguousSurface Skin  = ConstructSpecimen(Species, Settings);
    const SurfaceAudit      Audit = Skin.Inspect();
    if (!Audit.VerifyContiguous())
    {
        OutResult.DiagnosticMessage = "Species '" + std::string(Species.Token) + "' is not one closed skin: " + std::to_string(Audit.PartCount) + " parts, " + std::to_string(Audit.OpenEdges) + " open and " + std::to_string(Audit.DisputedEdges) + " disputed edges.";
        return false;
    }

    PolygonNetwork& Network = OutResult.Network;
    const uint32_t  FaceCount = static_cast<uint32_t>(Skin.Triangles.size() / 3u);
    Network.Reset();
    Network.ReserveStorage(static_cast<uint32_t>(Skin.Vertices.size()), 3u * FaceCount, FaceCount);
    Axis3D Lower {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D Upper { -1.0e9f, -1.0e9f, -1.0e9f };
    for (const SkinVertex& Entry : Skin.Vertices)
    {
        (void)Network.AppendVertex(Entry.Position);
        Lower = { std::min(Lower.X, Entry.Position.X), std::min(Lower.Y, Entry.Position.Y), std::min(Lower.Z, Entry.Position.Z) };
        Upper = { std::max(Upper.X, Entry.Position.X), std::max(Upper.Y, Entry.Position.Y), std::max(Upper.Z, Entry.Position.Z) };
    }
    for (uint32_t FaceIndex = 0u; FaceIndex < FaceCount; ++FaceIndex)
    {
        const std::array<uint32_t, 3u>            Loop       { Skin.Triangles[3u * FaceIndex], Skin.Triangles[3u * FaceIndex + 1u], Skin.Triangles[3u * FaceIndex + 2u] };
        std::array<Mathematics::UVAxes, 3u>       Parameters {};
        Axis3D                                    Albedo     {};
        for (uint32_t Corner = 0u; Corner < 3u; ++Corner)
        {
            const SkinVertex& Entry = Skin.Vertices[Loop[Corner]];
            Albedo             = Albedo + Entry.Pigment * (1.0f / 3.0f);
            Parameters[Corner] = { Entry.Grain, Entry.Position.Z };
        }
        const TissueResponse& Response = Responses[static_cast<std::size_t>(Skin.Vertices[Loop[2]].Tissue)];
        FaceShadingAssignment Shading {};
        Shading.AlbedoLinearRGB = Albedo;
        Shading.Metallic        = 0.0f;
        Shading.Roughness       = Response.Roughness;
        Shading.Specular        = Response.Specular;
        (void)Network.AppendFace({ Loop.data(), 3u }, { Parameters.data(), 3u }, Shading, 0u, Response.PartGroup);
    }

    Network.NetworkTitle = std::string(Species.VernacularName);
    OutResult.SubParts =
    {
        { "Stems",   "ContiguousStem",   StemPartGroup,  1001u },
        { "Leaves",  "ContiguousLeaf",   LeafPartGroup,  1002u },
        { "Flowers", "ContiguousFlower", BloomPartGroup, 1003u },
    };
    OutResult.BoundsMin     = Lower;
    OutResult.BoundsMax     = Upper;
    OutResult.VertexCount   = static_cast<uint32_t>(Network.Vertices.size());
    OutResult.TriangleCount = FaceCount;
    OutResult.ContentHash   = ContentHash;
    return true;
}

bool FloraGenerator::Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const
{
    return GenerateFlora(Species, InterpretGrowthSettings(Params), Params.ComputeHash(), OutResult);
}

uint32_t RegisterFloraGenerators(ProceduralGeometryRegistry& Registry)
{
    uint32_t AcceptedCount = 0u;
    for (const FloraEntry& Entry : EnumerateFlora())
    {
        if (Registry.RegisterGenerator(std::make_unique<FloraGenerator>(Entry))) ++AcceptedCount;
    }
    return AcceptedCount;
}

} // namespace Frontier::GeometrySpace::DrylandFlora
