/*============================================================================================================================================
                                                      VEGETATIONPORTRAITVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Renders the fern, redwood and wetland proofs into Exhibits/Images/Vegetation and checks that every portrait shows a readable plant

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
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <string>

#ifndef FRONTIER_REPO_ROOT_DIR
#define FRONTIER_REPO_ROOT_DIR "."
#endif

using namespace Frontier;
using namespace Frontier::GeometrySpace;
using namespace Frontier::Exhibits;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailureCount = 0u; // [cnt] - Failed expectations

void Confirm(bool Condition, const char* Expectation, const std::string& Subject)
{
    if (Condition) return;
    ++FailureCount;
    std::printf("FAILED  %s  [%s]\n", Expectation, Subject.c_str());
}

// Aim at the whole specimen, render it and report the share of pixels that differ from backdrop and soil.
void RenderPortrait(const PortraitScene& Scene, PortraitSettings Settings, const std::string& Token)
{
    const Axis3D   Minimum = Scene.QueryMinimum();
    const Axis3D   Maximum = Scene.QueryMaximum();
    const float    Broad   = 0.76f * std::hypot(Maximum.X - Minimum.X, Maximum.Y - Minimum.Y);
    const float    Tall    = Maximum.Z - std::max(Minimum.Z, -0.05f);
    PortraitCamera Camera  {};
    Camera.Yaw         = 0.70f;
    Camera.Pitch       = Broad > Tall ? 0.30f : 0.10f;
    Camera.FieldOfView = 0.49f;
    Camera.Distance    = 0.56f * std::max(Tall, Broad) / std::tan(0.5f * Camera.FieldOfView) + 0.28f * Broad;
    Camera.Focus       = { 0.5f * (Minimum.X + Maximum.X), 0.5f * (Minimum.Y + Maximum.Y), 0.5f * (std::max(0.0f, Minimum.Z) + Maximum.Z) };
    Settings.Width     = 640u;
    Settings.Height    = 640u;
    Settings.SkyDirections = 20u;

    const std::vector<uint8_t> Pixels = Scene.Rasterize(Camera, Settings);
    std::size_t                Contrasted = 0u;
    for (std::size_t Cursor = 0u; Cursor + 3u < Pixels.size(); Cursor += 4u)
    {
        // 📝 The framing leaves the right margin empty, so the last pixel of a row shows what the row looks like without a plant
        const std::size_t Margin = (Cursor / (4u * Settings.Width) + 1u) * 4u * Settings.Width - 4u;
        int32_t           Remote = 0;
        for (std::size_t Channel = 0u; Channel < 3u; ++Channel) Remote = std::max(Remote, std::abs(static_cast<int32_t>(Pixels[Cursor + Channel]) - static_cast<int32_t>(Pixels[Margin + Channel])));
        if (Remote > 34) ++Contrasted;
    }
    const std::filesystem::path Folder = std::filesystem::path(FRONTIER_REPO_ROOT_DIR) / "Exhibits" / "Images" / "Vegetation";
    std::filesystem::create_directories(Folder);
    Confirm(Codecs::WriteLosslessRgba8PngFile(Folder / (Token + ".png"), Settings.Width, Settings.Height, Pixels), "portrait is written", Token);
    Confirm(Contrasted * 100u > Pixels.size() / 4u, "the specimen stands out from its surroundings", Token);
    std::printf("%-22s %8zu triangles | %4.1f %% of the picture\n", Token.c_str(), Scene.CountTriangles(), 400.0 * static_cast<double>(Contrasted) / static_cast<double>(Pixels.size()));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    for (const char* Token : { "coast_redwood", "giant_sequoia", "dawn_redwood", "bald_cypress", "pond_cypress", "water_tupelo", "swamp_tupelo", "black_willow" })
    {
        const Arboreal::TreeSpecies* Species = Arboreal::TreeSpeciesRegistry::Global().FindSpecies(Token);
        Confirm(Species != nullptr, "species is registered", Token);
        if (Species == nullptr) continue;
        Arboreal::GrowthConfiguration Configuration {};
        Configuration.Detail = Arboreal::DetailTier::Standard;
        const Arboreal::TreeGeometry Geometry = Arboreal::ConstructTree(*Species, Configuration);
        PortraitScene                Scene    {};
        Scene.AppendSurface(Geometry.Wood, {}, [](uint32_t) { return TissueCategory::Opaque; });
        Scene.AppendSurface(Geometry.Foliage, {}, [](uint32_t) { return TissueCategory::Lamina; });
        Scene.AppendSurface(Geometry.Fruit, {}, [](uint32_t) { return TissueCategory::Opaque; });
        RenderPortrait(Scene, {}, Token);
    }
    for (const std::unique_ptr<const Herbaceous::PlantSpecies>& Species : Herbaceous::PlantSpeciesRegistry::Global().QuerySpecies())
    {
        Herbaceous::StandConfiguration Configuration {};
        if (Species->Assemblage == "Tree ferns") Configuration.Detail = Arboreal::DetailTier::Standard;
        const Herbaceous::StandGeometry Geometry = Herbaceous::ConstructStand(*Species, Configuration);
        const auto                      Resolve  = [&](uint32_t OrganIndex)
        {
            const Herbaceous::OrganCategory Category = Geometry.Organs[OrganIndex].Category;
            return Category == Herbaceous::OrganCategory::Lamina ? TissueCategory::Lamina : (Category == Herbaceous::OrganCategory::Petal ? TissueCategory::Petal : TissueCategory::Opaque);
        };
        const auto Shade = [&](uint32_t OrganIndex, Axis3D Upper)
        {
            const Herbaceous::OrganEntry& Organ = Geometry.Organs[OrganIndex];
            return Arboreal::Blend(Upper, Organ.Underside, Organ.UndersideShare);
        };
        PortraitScene    Scene    {};
        PortraitSettings Settings {};
        Scene.AppendSurface(Geometry.Stems, {}, Resolve);
        Scene.AppendSurface(Geometry.Foliage, {}, Resolve, Shade);
        Settings.WaterEnabled   = Geometry.Statistics.WaterElevation > 0.01f;
        Settings.WaterElevation = Geometry.Statistics.WaterElevation;
        RenderPortrait(Scene, Settings, Species->Token);
    }
    std::printf("%s: %u failed expectations\n", FailureCount == 0u ? "PASSED" : "FAILED", FailureCount);
    return FailureCount == 0u ? 0 : 1;
}
