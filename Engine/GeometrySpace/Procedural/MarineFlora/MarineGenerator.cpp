/*============================================================================================================================================
                                                            MARINEGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Parameter schema, conversion to the half-edge network and registration of marine generators

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineGenerator.h"

#include <algorithm>
#include <array>
#include <memory>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                 INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint16_t StipePartGroup    = 0u; // [idx] - Stipes, branches, chalk segments
constexpr uint16_t BladePartGroup    = 1u; // [idx] - Blades and leaves
constexpr uint16_t FloatPartGroup    = 2u; // [idx] - Bladders, receptacles, spikes
constexpr uint16_t HoldfastPartGroup = 3u; // [idx] - Haptera, rhizomes, roots

struct TissueResponse
{
    uint16_t PartGroup = StipePartGroup;
    float    Roughness = 0.5f;
    float    Specular  = 0.4f;
};

// Indexed by TissueCategory; the marine meaning of every category is listed in MarineSpecies.h
constexpr std::array<TissueResponse, 10u> Responses
{{
    { StipePartGroup,    0.34f, 0.50f }, // Epidermis: rubbery stipe
    { StipePartGroup,    0.86f, 0.30f }, // Bark: woody stem
    { BladePartGroup,    0.30f, 0.50f }, // Lamina: slick blade
    { FloatPartGroup,    0.45f, 0.45f }, // Petal
    { StipePartGroup,    0.40f, 0.50f }, // Thorn
    { BladePartGroup,    0.78f, 0.30f }, // Wool: filaments and velvet
    { HoldfastPartGroup, 0.74f, 0.35f }, // Root: haptera and rhizomes
    { FloatPartGroup,    0.16f, 0.55f }, // Fruit: gas-filled floats
    { FloatPartGroup,    0.42f, 0.45f }, // Anther: receptacles
    { StipePartGroup,    0.90f, 0.30f }, // Papery: calcite and aragonite
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

MarineGenerator::MarineGenerator(const MarineEntry& SpeciesDefinition)
    : Species(SpeciesDefinition)
    , TypeToken("marine." + std::string(SpeciesDefinition.Token))
{
    const MarineSettings Typical {};
    Schema.push_back({ "seed", "Seed", "", "Growth", ProceduralParameterType::Seed, 0.0f, 0.0f, 0.0f, static_cast<int32_t>(Typical.Seed), false });
    Schema.push_back({ "detail", "Detail", "", "Growth", ProceduralParameterType::Float, 0.4f, 2.0f, Typical.Detail, 0, false });
    Schema.push_back({ "maturity", "Maturity", "", "Growth", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Maturity, 0, false });
    Schema.push_back({ "fertility", "Fertile tips and flowers", "", "Growth", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Fertility, 0, false });
    Schema.push_back({ "current", "Steady current", "m/s", "Water", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Current, 0, false });
    Schema.push_back({ "wear", "Grazing and wear", "", "Water", ProceduralParameterType::Float, 0.0f, 1.0f, Typical.Wear, 0, false });
}

ProceduralParameterSet MarineGenerator::BuildDefaultParameters() const
{
    ProceduralParameterSet Defaults {};
    for (const ProceduralParameterDescriptor& Entry : Schema)
    {
        if (Entry.Type == ProceduralParameterType::Seed) Defaults.SetSeed(Entry.Key, static_cast<uint32_t>(Entry.DefaultInt));
        else                                             Defaults.SetFloat(Entry.Key, Entry.DefaultFloat);
    }
    return Defaults;
}

MarineSettings InterpretMarineSettings(const ProceduralParameterSet& Params)
{
    MarineSettings Settings {};
    Settings.Seed      = Params.GetSeed("seed", Settings.Seed);
    Settings.Detail    = Params.GetFloat("detail", Settings.Detail);
    Settings.Maturity  = Params.GetFloat("maturity", Settings.Maturity);
    Settings.Fertility = Params.GetFloat("fertility", Settings.Fertility);
    Settings.Current   = Params.GetFloat("current", Settings.Current);
    Settings.Wear      = Params.GetFloat("wear", Settings.Wear);
    return Settings;
}

bool GenerateMarineFlora(const MarineEntry& Species, const MarineSettings& Settings, uint64_t ContentHash, ProceduralGeometryOutput& OutResult)
{
    OutResult = {};
    const MarineSpecimen     Specimen = ConstructMarineSpecimen(Species, Settings);
    const ContiguousSurface& Skin     = Specimen.Skin;
    const SurfaceAudit       Audit    = Skin.Inspect();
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
        { "Stipes",  "MarineStipe",    StipePartGroup,    1101u },
        { "Blades",  "MarineBlade",    BladePartGroup,    1102u },
        { "Floats",  "MarineFloat",    FloatPartGroup,    1103u },
        { "Anchors", "MarineHoldfast", HoldfastPartGroup, 1104u },
    };
    OutResult.BoundsMin     = Lower;
    OutResult.BoundsMax     = Upper;
    OutResult.VertexCount   = static_cast<uint32_t>(Network.Vertices.size());
    OutResult.TriangleCount = FaceCount;
    OutResult.ContentHash   = ContentHash;
    return true;
}

bool MarineGenerator::Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const
{
    return GenerateMarineFlora(Species, InterpretMarineSettings(Params), Params.ComputeHash(), OutResult);
}

uint32_t RegisterMarineGenerators(ProceduralGeometryRegistry& Registry)
{
    uint32_t RegisteredCount = 0u;
    for (const MarineEntry& Entry : EnumerateMarineFlora())
    {
        if (Registry.RegisterGenerator(std::make_unique<MarineGenerator>(Entry))) ++RegisteredCount;
    }
    return RegisteredCount;
}

} // namespace Frontier::GeometrySpace::MarineFlora
