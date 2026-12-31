/*============================================================================================================================================
                                                       VEGETATIONPORTRAITLAUNCH.CPP
============================================================================================================================================*/
// 🧩 Grows one registered species and writes a lit .png portrait; usage: <arboreal|herbaceous>.<token> <file.png> [key=number ...]

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/LosslessPngEncoder.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeConstruction.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConstruction.h"
#include "Exhibits/VegetationPortraits/Code/PortraitRasterizer.h"

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

using namespace Frontier;
using namespace Frontier::GeometrySpace;
using namespace Frontier::Exhibits;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Append a measuring staff with alternating decimetre bands, so every portrait carries a readable scale.
void AppendStaff(PortraitScene& Scene, Axis3D Foot, float Height)
{
    PolygonSurface Staff {};
    const float    Radius    = 0.011f * std::max(1.0f, Height);
    const uint32_t BandCount = static_cast<uint32_t>(Height * 10.0f + 0.5f);
    for (uint32_t BandIndex = 0u; BandIndex < BandCount; ++BandIndex)
    {
        const Axis3D Pigment = (BandIndex & 1u) != 0u ? Axis3D { 0.62f, 0.10f, 0.07f } : Axis3D { 0.80f, 0.79f, 0.76f };
        for (uint32_t SideIndex = 0u; SideIndex < 12u; ++SideIndex)
        {
            const auto Append = [&](uint32_t Corner, uint32_t Level)
            {
                const float             θ = Arboreal::τ * static_cast<float>(Corner) / 12.0f;
                Arboreal::SurfaceVertex Entry {};
                Entry.Normal   = { std::cos(θ), std::sin(θ), 0.0f };
                Entry.Position = Foot + Entry.Normal * Radius + Axis3D { 0.0f, 0.0f, 0.1f * static_cast<float>(BandIndex + Level) };
                Entry.Albedo   = Pigment;
                return Staff.AppendVertex(Entry);
            };
            const uint32_t First = Append(SideIndex, 0u);
            const uint32_t Right = Append(SideIndex + 1u, 0u);
            const uint32_t Upper = Append(SideIndex + 1u, 1u);
            const uint32_t Left  = Append(SideIndex, 1u);
            Staff.AppendQuad(First, Right, Upper, Left);
        }
    }
    Scene.AppendSurface(Staff, {}, [](uint32_t) { return TissueCategory::Opaque; });
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 3)
    {
        std::printf("usage: vegetation_portrait <arboreal|herbaceous>.<token> <file.png> [seed= detail= yaw= pitch= fov= distance= fx= fy= fz= organ= pick= zoom= soil= isolate= along= side= under= width= height= sky= staff= <parameter>=]\n");
        return 2;
    }
    const std::string                      Identity = Arguments[1];
    std::unordered_map<std::string, float> Requests;
    for (int ArgumentIndex = 3; ArgumentIndex < ArgumentCount; ++ArgumentIndex)
    {
        const std::string Entry = Arguments[ArgumentIndex];
        const std::size_t Split = Entry.find('=');
        if (Split != std::string::npos) Requests[Entry.substr(0u, Split)] = std::strtof(Entry.c_str() + Split + 1u, nullptr);
    }
    const auto Read = [&](const char* Key, float Typical)
    {
        const auto Entry = Requests.find(Key);
        return Entry == Requests.end() ? Typical : Entry->second;
    };
    const std::string          Token  = Identity.substr(Identity.find('.') + 1u);
    const Arboreal::DetailTier Detail = static_cast<Arboreal::DetailTier>(static_cast<uint8_t>(Read("detail", 2.0f)));
    const auto                 Began  = std::chrono::steady_clock::now();

    // ① Growth
    PortraitScene    Scene    {};
    PortraitSettings Settings {};
    bool             Studied     = false;
    Axis3D           StudyNormal {};
    Axis3D           StudyFocus  {};
    Axis3D           StudyAcross {};
    bool             OrganAimed  = false;
    Axis3D           OrganLower  {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D           OrganUpper  { -1.0e9f, -1.0e9f, -1.0e9f };
    if (Identity.starts_with("arboreal."))
    {
        const Arboreal::TreeSpecies* Species = Arboreal::TreeSpeciesRegistry::Global().FindSpecies(Token);
        if (Species == nullptr) return 3;
        Arboreal::GrowthConfiguration Configuration {};
        Configuration.Seed   = static_cast<uint32_t>(Read("seed", 1.0f));
        Configuration.Detail = Detail;
        for (const Arboreal::GrowthParameterEntry& Entry : Arboreal::QueryGrowthParameters()) Configuration.*Entry.Field = Read(std::string(Entry.Key).c_str(), Configuration.*Entry.Field);
        if (Read("study", 0.0f) > 0.0f)
        {
            // 📝 One spray or fruit cluster at natural needle density, laid out like a herbarium specimen
            const Arboreal::GrowthRandom Random(Configuration.Seed);
            PolygonSurface               Organ {};
            Arboreal::LeafSite           Site  {};
            Site.Facing  = { 0.0f, 0.0f, 1.0f };
            Site.Pigment = Species->Foliage.SunPigment;
            const bool Fruiting = Read("study", 0.0f) > 1.5f && Species->Fruiting.Blueprint != nullptr;
            if (Fruiting) (void)Species->Fruiting.Blueprint->ConstructCluster(Site, 2.5f, Random.Derive(3u), Organ);
            else          Species->Foliage.Blueprint->ConstructLeaf(Site, 2.5f, Random.Derive(1u), Organ);
            Scene.AppendSurface(Organ, {}, [&](uint32_t) { return Fruiting ? TissueCategory::Opaque : TissueCategory::Lamina; });
            Settings.GroundEnabled = false;
        }
        const Arboreal::TreeGeometry Geometry = Read("study", 0.0f) > 0.0f ? Arboreal::TreeGeometry {} : Arboreal::ConstructTree(*Species, Configuration);
        Scene.AppendSurface(Geometry.Wood, {}, [](uint32_t) { return TissueCategory::Opaque; });
        Scene.AppendSurface(Geometry.Foliage, {}, [](uint32_t) { return TissueCategory::Lamina; });
        Scene.AppendSurface(Geometry.Fruit, {}, [](uint32_t) { return TissueCategory::Opaque; });
        std::printf("%s: %.1f m x %.1f m, %u limbs, %u leaves, %u + %u tris", Token.c_str(), static_cast<double>(Geometry.Statistics.Height), static_cast<double>(Geometry.Statistics.Spread), Geometry.Statistics.LimbCount, Geometry.Statistics.LeafCount, Geometry.Statistics.WoodTriangles, Geometry.Statistics.FoliageTriangles);
    }
    else
    {
        const Herbaceous::PlantSpecies* Species = Herbaceous::PlantSpeciesRegistry::Global().FindSpecies(Token);
        if (Species == nullptr) return 3;
        Herbaceous::StandConfiguration Configuration {};
        Configuration.Seed   = static_cast<uint32_t>(Read("seed", 1.0f));
        Configuration.Detail = Detail;
        for (const Herbaceous::StandParameterEntry& Entry : Herbaceous::QueryStandParameters()) Configuration.*Entry.Field = Read(std::string(Entry.Key).c_str(), Configuration.*Entry.Field);
        const Herbaceous::StandGeometry Geometry = Herbaceous::ConstructStand(*Species, Configuration);
        const auto Resolve = [&](uint32_t OrganIndex)
        {
            switch (Geometry.Organs[OrganIndex].Category)
            {
                case Herbaceous::OrganCategory::Lamina: return TissueCategory::Lamina;
                case Herbaceous::OrganCategory::Petal:  return TissueCategory::Petal;
                default:                                return TissueCategory::Opaque;
            }
        };
        const auto Shade = [&](uint32_t OrganIndex, Axis3D Upper)
        {
            const Herbaceous::OrganEntry& Organ = Geometry.Organs[OrganIndex];
            return Arboreal::Blend(Upper, Organ.Underside, Organ.UndersideShare);
        };
        const int32_t Isolated = static_cast<int32_t>(Read("isolate", -1.0f));
        if (Isolated >= 0)
        {
            // 📝 A fern frond registers three consecutive organs: tissue, spores and stalk
            uint32_t Remaining = static_cast<uint32_t>(Isolated);
            uint32_t Selected  = 0u;
            for (uint32_t OrganIndex = 0u; OrganIndex < Geometry.Organs.size(); ++OrganIndex)
            {
                if (Geometry.Organs[OrganIndex].Category != Herbaceous::OrganCategory::Lamina) continue;
                Selected = OrganIndex;
                if (Remaining-- == 0u) break;
            }
            const auto Extract = [&](const PolygonSurface& Surface)
            {
                PolygonSurface        Kept {};
                std::vector<uint32_t> Links(Surface.Vertices.size(), Arboreal::VacantCorner);
                for (const Arboreal::SurfaceFace& Entry : Surface.Faces)
                {
                    const uint32_t Organ = Surface.Vertices[Entry.Corners[0]].LimbIndex;
                    if (Organ < Selected || Organ > Selected + static_cast<uint32_t>(Read("span", 2.0f))) continue;
                    Arboreal::SurfaceFace Face = Entry;
                    for (uint32_t& Corner : Face.Corners)
                    {
                        if (Corner == Arboreal::VacantCorner) continue;
                        if (Links[Corner] == Arboreal::VacantCorner) Links[Corner] = Kept.AppendVertex(Surface.Vertices[Corner]);
                        Corner = Links[Corner];
                    }
                    Kept.Faces.push_back(Face);
                }
                return Kept;
            };
            const PolygonSurface Stalk  = Extract(Geometry.Stems);
            const PolygonSurface Tissue = Extract(Geometry.Foliage);
            Scene.AppendSurface(Stalk, {}, Resolve);
            Scene.AppendSurface(Tissue, {}, Resolve, Shade);
            Axis3D Mean {};
            for (const Arboreal::SurfaceVertex& Entry : Tissue.Vertices) Mean = Mean + Entry.Normal;
            Studied      = true;
            StudyNormal  = Arboreal::NormalizeAxis(Mean, Arboreal::SkywardAxis);
            float Climb  = 0.0f;
            for (const Arboreal::SurfaceVertex& Entry : Stalk.Vertices) Climb = std::max(Climb, Entry.Parameter.V);
            float Weight = 0.0f;
            for (const Arboreal::SurfaceVertex& Entry : Stalk.Vertices)
            {
                const float Share = std::exp(-std::pow((Entry.Parameter.V / std::max(0.001f, Climb) - Read("along", 0.55f)) / 0.03f, 2.0f));
                StudyFocus = StudyFocus + Entry.Position * Share;
                Weight    += Share;
            }
            StudyFocus = StudyFocus * (1.0f / std::max(1.0e-6f, Weight));
            StudyAcross = Arboreal::NormalizeAxis(Arboreal::EvaluateCross(StudyNormal, Stalk.Vertices.back().Position - Stalk.Vertices.front().Position), { 1.0f, 0.0f, 0.0f });
            Settings.GroundEnabled = false;
        }
        else
        {
            Scene.AppendSurface(Geometry.Stems, {}, Resolve);
            Scene.AppendSurface(Geometry.Foliage, {}, Resolve, Shade);
        }
        if (Read("organ", -1.0f) >= 0.0f)
        {
            // 📝 Organs of the requested category compete by surface; pick=0 frames the largest one while the rest of the stand stays visible
            std::vector<std::pair<float, uint32_t>> Ranking;
            std::vector<float>                      Extents(Geometry.Organs.size(), 0.0f);
            for (const PolygonSurface* Surface : { &Geometry.Stems, &Geometry.Foliage })
            {
                for (const Arboreal::SurfaceFace& Entry : Surface->Faces)
                {
                    const Axis3D First = Surface->Vertices[Entry.Corners[0]].Position;
                    Extents[Surface->Vertices[Entry.Corners[0]].LimbIndex] += Arboreal::EvaluateLength(Arboreal::EvaluateCross(Surface->Vertices[Entry.Corners[1]].Position - First, Surface->Vertices[Entry.Corners[2]].Position - First));
                }
            }
            for (uint32_t OrganIndex = 0u; OrganIndex < Extents.size(); ++OrganIndex)
            {
                if (static_cast<uint32_t>(Geometry.Organs[OrganIndex].Category) == static_cast<uint32_t>(Read("organ", 0.0f))) Ranking.push_back({ Extents[OrganIndex], OrganIndex });
            }
            std::sort(Ranking.rbegin(), Ranking.rend());
            const std::size_t Picked = static_cast<std::size_t>(Read("pick", 0.0f));
            if (Picked < Ranking.size())
            {
                OrganAimed = true;
                for (const PolygonSurface* Surface : { &Geometry.Stems, &Geometry.Foliage })
                {
                    for (const Arboreal::SurfaceVertex& Entry : Surface->Vertices)
                    {
                        if (Entry.LimbIndex != Ranking[Picked].second) continue;
                        OrganLower = { std::min(OrganLower.X, Entry.Position.X), std::min(OrganLower.Y, Entry.Position.Y), std::min(OrganLower.Z, Entry.Position.Z) };
                        OrganUpper = { std::max(OrganUpper.X, Entry.Position.X), std::max(OrganUpper.Y, Entry.Position.Y), std::max(OrganUpper.Z, Entry.Position.Z) };
                    }
                }
            }
        }
        if (Read("soil", 1.0f) < 0.5f) Settings.GroundEnabled = false;
        Settings.WaterEnabled   = Geometry.Statistics.WaterElevation > 0.01f;
        Settings.WaterElevation = Geometry.Statistics.WaterElevation;
        std::printf("%s: %.2f m x %.2f m, %u shoots, %u leaves, %u blooms, %u + %u tris", Token.c_str(), static_cast<double>(Geometry.Statistics.Height), static_cast<double>(Geometry.Statistics.Spread), Geometry.Statistics.ShootCount, Geometry.Statistics.LaminaCount, Geometry.Statistics.BloomCount, Geometry.Statistics.StemTriangles, Geometry.Statistics.FoliageTriangles);
    }
    const auto Grown = std::chrono::steady_clock::now();

    // ② Framing: the whole specimen unless a focus is requested
    Settings.Width         = static_cast<uint32_t>(Read("width", 900.0f));
    Settings.Height        = static_cast<uint32_t>(Read("height", 900.0f));
    Settings.Supersampling = static_cast<uint32_t>(Read("samples", 2.0f));
    Settings.SkyDirections = static_cast<uint32_t>(Read("sky", 32.0f));
    Settings.SunAzimuth    = Read("sunyaw", 2.3f);
    Settings.SunElevation  = Read("sunpitch", 0.85f);
    Settings.Exposure      = Read("exposure", Settings.Exposure);
    const Axis3D Minimum = Scene.QueryMinimum();
    const Axis3D Maximum = Scene.QueryMaximum();
    const float  Broad   = std::hypot(Maximum.X - Minimum.X, Maximum.Y - Minimum.Y) * 0.76f;
    const float  Tall    = Maximum.Z - std::max(Minimum.Z, -0.05f);
    PortraitCamera Camera {};
    Camera.FieldOfView = Read("fov", 28.0f) * Arboreal::RadiansPerDegree;
    Camera.Yaw         = Read("yaw", 40.0f) * Arboreal::RadiansPerDegree;
    Camera.Pitch       = Read("pitch", 12.0f) * Arboreal::RadiansPerDegree;
    const float Aspect = static_cast<float>(Settings.Width) / static_cast<float>(Settings.Height);
    Camera.Distance    = Read("distance", 0.54f * std::max(Tall + 0.35f * Broad * std::sin(Camera.Pitch), Broad / Aspect) / std::tan(0.5f * Camera.FieldOfView) + 0.28f * Broad);
    Camera.Focus       = { Read("fx", 0.5f * (Minimum.X + Maximum.X)), Read("fy", 0.5f * (Minimum.Y + Maximum.Y)), Read("fz", 0.5f * (std::max(Minimum.Z, 0.0f) + Maximum.Z)) };
    if (OrganAimed)
    {
        Camera.Focus    = (OrganLower + OrganUpper) * 0.5f;
        Camera.Distance = 0.62f * Arboreal::EvaluateLength(OrganUpper - OrganLower) / std::tan(0.5f * Camera.FieldOfView) / Read("zoom", 1.0f);
    }
    if (Studied)
    {
        const float Side = Read("under", 0.0f) > 0.0f ? -1.0f : 1.0f;
        Camera.Focus = StudyFocus + StudyAcross * Read("side", 0.0f);
        Camera.Yaw   = std::atan2(Side * StudyNormal.Y, Side * StudyNormal.X) + (Read("yaw", 0.0f)) * Arboreal::RadiansPerDegree;
        Camera.Pitch = std::asin(std::clamp(Side * StudyNormal.Z, -0.999f, 0.999f)) + Read("pitch", 0.0f) * Arboreal::RadiansPerDegree;
        Settings.WaterEnabled = false;

        // 📝 The sun follows the leaf, so two revisions of one frond are lit alike however each of them leans
        const Axis3D Lamp     = Arboreal::NormalizeAxis(StudyNormal * (0.62f * Side) + StudyAcross * 0.58f + Arboreal::EvaluateCross(StudyAcross, StudyNormal) * 0.52f, StudyNormal);
        Settings.SunAzimuth   = std::atan2(Lamp.Y, Lamp.X);
        Settings.SunElevation = std::asin(std::clamp(Lamp.Z, -0.999f, 0.999f));
    }
    if (Read("staff", 0.0f) > 0.0f)
    {
        const Axis3D Side { -std::sin(Camera.Yaw), std::cos(Camera.Yaw), 0.0f };
        AppendStaff(Scene, Side * (0.56f * Broad), Read("staff", 0.0f));
    }

    const std::vector<uint8_t> Pixels = Scene.Rasterize(Camera, Settings);
    const bool Written = Codecs::WriteLosslessRgba8PngFile(Arguments[2], Settings.Width, Settings.Height, Pixels);
    std::printf(" | growth %.2f s, render %.2f s\n", std::chrono::duration<double>(Grown - Began).count(), std::chrono::duration<double>(std::chrono::steady_clock::now() - Grown).count());
    return Written ? 0 : 4;
}
