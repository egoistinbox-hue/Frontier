/*============================================================================================================================================
                                                        LANTERNGEOMETRYGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Finish responses, half-edge conversion and registry entries for the lantern generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGeometryGenerator.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct FinishSurfacing
{
    const char* Part      = "Timber";           // [-]   - Part name shown in the inspector
    const char* Slot      = "LanternTimber";    // [-]   - Suggested OpenPBR material slot
    float       Metallic  = 0.0f;               // [0-1]
    float       Roughness = 0.7f;               // [0-1]
    float       Specular  = 0.5f;               // [0-1]
    uint32_t    UdimTile  = 1001u;              // [code]
};

[[nodiscard]] FinishSurfacing ResolveFinish(FinishCategory Finish) noexcept
{
    switch (Finish)
    {
        case FinishCategory::Lacquer:       return { "Lacquer",  "LanternLacquer",  0.0f, 0.24f, 0.60f, 1001u };
        case FinishCategory::Gilding:       return { "Gilding",  "LanternGilding",  1.0f, 0.30f, 0.80f, 1002u };
        case FinishCategory::CastBronze:    return { "Bronze",   "LanternBronze",   1.0f, 0.42f, 0.70f, 1002u };
        case FinishCategory::WroughtIron:   return { "Iron",     "LanternIron",     1.0f, 0.62f, 0.50f, 1002u };
        case FinishCategory::SilkCloth:     return { "Silk",     "LanternSilk",     0.0f, 0.55f, 0.35f, 1003u };
        case FinishCategory::HandmadePaper: return { "Paper",    "LanternPaper",    0.0f, 0.88f, 0.20f, 1003u };
        case FinishCategory::HornPane:      return { "Horn",     "LanternHorn",     0.0f, 0.22f, 0.55f, 1003u };
        case FinishCategory::InkStroke:     return { "Brushwork", "LanternInk",     0.0f, 0.80f, 0.20f, 1003u };
        case FinishCategory::GlazedCeramic: return { "Ceramic",  "LanternCeramic",  0.0f, 0.12f, 0.65f, 1004u };
        case FinishCategory::ClayTile:      return { "Tile",     "LanternTile",     0.0f, 0.78f, 0.30f, 1004u };
        case FinishCategory::DressedStone:  return { "Stone",    "LanternStone",    0.0f, 0.82f, 0.30f, 1005u };
        case FinishCategory::BambooStrip:   return { "Bamboo",   "LanternBamboo",   0.0f, 0.50f, 0.45f, 1001u };
        case FinishCategory::CandleWax:     return { "Wax",      "LanternWax",      0.0f, 0.45f, 0.40f, 1006u };
        case FinishCategory::SilkThread:    return { "Thread",   "LanternThread",   0.0f, 0.60f, 0.35f, 1006u };
        case FinishCategory::Cordage:       return { "Cord",     "LanternCord",     0.0f, 0.80f, 0.25f, 1006u };
        case FinishCategory::FlameBody:     return { "Flame",    "LanternFlame",    0.0f, 1.00f, 0.00f, 1006u };
        default:                            return {};
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void ConvertToPolygonNetwork(const BuildingSurface& Surface, Axis3D Offset, float Scale, PolygonNetwork& Network, std::vector<ProceduralSubPartTag>& SubParts)
{
    const uint32_t FaceCount = static_cast<uint32_t>(Surface.Triangles.size() / 3u);
    Network.Reset();
    Network.ReserveStorage(static_cast<uint32_t>(Surface.Points.size()), FaceCount * 3u, FaceCount);
    for (const Structural::SurfacePoint& Entry : Surface.Points) (void)Network.AppendVertex((Entry.Position + Offset) * Scale);

    std::array<bool, 64u> Present {};
    for (size_t Index = 0u; Index + 2u < Surface.Triangles.size(); Index += 3u)
    {
        const std::array<uint32_t, 3u> Loop { Surface.Triangles[Index], Surface.Triangles[Index + 1u], Surface.Triangles[Index + 2u] };
        const Structural::SurfacePoint &A = Surface.Points[Loop[0]], &B = Surface.Points[Loop[1]], &C = Surface.Points[Loop[2]];
        if (Mathematics::EvaluateLengthSquared(EvaluateCross(B.Position - A.Position, C.Position - A.Position)) < 1.0e-24f) continue; // 📝 Poles of turned work collapse to a point
        const std::array<Mathematics::UVAxes, 3u> Parameters { Mathematics::UVAxes { A.Along, A.Across }, Mathematics::UVAxes { B.Along, B.Across }, Mathematics::UVAxes { C.Along, C.Across } };
        const FinishSurfacing   Response = ResolveFinish(A.Finish);
        FaceShadingAssignment Shading {};
        Shading.AlbedoLinearRGB = A.Pigment;
        Shading.Metallic        = Response.Metallic;
        Shading.Roughness       = Response.Roughness;
        Shading.Specular        = Response.Specular;
        const size_t Group      = static_cast<size_t>(A.Finish);
        Present[Group % Present.size()] = true;
        (void)Network.AppendFace(Loop, Parameters, Shading, 0u, static_cast<uint16_t>(Group));
    }
    SubParts.clear();
    for (size_t Group = 0u; Group < Present.size(); ++Group)
    {
        if (!Present[Group]) continue;
        const FinishSurfacing Response = ResolveFinish(static_cast<FinishCategory>(Group));
        SubParts.push_back({ Response.Part, Response.Slot, static_cast<uint16_t>(Group), Response.UdimTile });
    }
    Network.LinkOppositeEdges();
    Network.RecomputeNormals();
}

LanternGeometryGenerator::LanternGeometryGenerator(const LanternDescriptor& Definition)
    : Descriptor(Definition)
    , TypeToken(std::string("lantern.") + Definition.Token)
{
    Schema.push_back({ "seed", "Lantern seed", "", "Individual", ProceduralParameterType::Seed, 1.0f, 999999.0f, 1.0f, 3, false });
    Schema.push_back({ "scale", "Scale", "", "Placement", ProceduralParameterType::Float, 0.25f, 4.0f, 1.0f, 0, false });
    Schema.push_back({ "anchor_origin", "Origin at the support", "", "Placement", ProceduralParameterType::Bool, 0.0f, 1.0f, 1.0f, 0, true });
}

ProceduralParameterSet LanternGeometryGenerator::BuildDefaultParameters() const
{
    ProceduralParameterSet Defaults {};
    Defaults.SetSeed("seed", 3u);
    Defaults.SetFloat("scale", 1.0f);
    Defaults.SetBool("anchor_origin", true);
    return Defaults;
}

bool LanternGeometryGenerator::Generate(const ProceduralParameterSet& Parameters, ProceduralGeometryOutput& OutResult) const
{
    OutResult = {};
    LanternWork Work = ConstructLantern(Descriptor.Programme, Parameters.GetSeed("seed", 3u));
    Work.Assembly.FinalizeGeometry();
    if (Work.Assembly.Surface.Triangles.empty())
    {
        OutResult.DiagnosticMessage = std::string("Lantern '") + Descriptor.Token + "' produced no surface.";
        return false;
    }
    // 📝 Hanging work is easiest to place by the end of its cord; standing and wall work already start at their support
    const bool   Lowered = Descriptor.Support == SupportCategory::Suspension && Parameters.GetBool("anchor_origin", true);
    const float  Scale   = std::clamp(Parameters.GetFloat("scale", 1.0f), 0.25f, 4.0f);
    const Axis3D Offset { 0.0f, 0.0f, Lowered ? -Work.Policy.AnchorHeight : 0.0f };
    ConvertToPolygonNetwork(Work.Assembly.Surface, Offset, Scale, OutResult.Network, OutResult.SubParts);
    OutResult.Network.NetworkTitle = Descriptor.Title;
    OutResult.BoundsMin = {  1.0e9f,  1.0e9f,  1.0e9f };
    OutResult.BoundsMax = { -1.0e9f, -1.0e9f, -1.0e9f };
    for (const Vertex& Entry : OutResult.Network.Vertices)
    {
        OutResult.BoundsMin = { std::min(OutResult.BoundsMin.X, Entry.Axes.X), std::min(OutResult.BoundsMin.Y, Entry.Axes.Y), std::min(OutResult.BoundsMin.Z, Entry.Axes.Z) };
        OutResult.BoundsMax = { std::max(OutResult.BoundsMax.X, Entry.Axes.X), std::max(OutResult.BoundsMax.Y, Entry.Axes.Y), std::max(OutResult.BoundsMax.Z, Entry.Axes.Z) };
    }
    OutResult.VertexCount   = static_cast<uint32_t>(OutResult.Network.Vertices.size());
    OutResult.TriangleCount = static_cast<uint32_t>(OutResult.Network.Faces.size());
    OutResult.ContentHash   = Parameters.ComputeHash() ^ (static_cast<uint64_t>(Descriptor.Programme) + 1ull) * 0x9E3779B97F4A7C15ull;
    return true;
}

uint32_t RegisterLanternGenerators(ProceduralGeometryRegistry& Registry)
{
    uint32_t AcceptedCount = 0u;
    for (const LanternDescriptor& Entry : QueryLanternRegister())
    {
        if (Registry.RegisterGenerator(std::make_unique<LanternGeometryGenerator>(Entry))) ++AcceptedCount;
    }
    return AcceptedCount;
}

} // namespace Frontier::GeometrySpace::EastAsian
