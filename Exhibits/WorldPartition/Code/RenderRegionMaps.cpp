/*============================================================================================================================================
                                                          RENDERREGIONMAPS.CPP
============================================================================================================================================*/
// 🧩 Renders actual 256x256 PPM elevation/water/wet-film/ceiling maps directly from C++20 RegionFieldSampler for visual proof

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionCatalogue.h"
#include "Engine/WorldPartition/RegionFieldSampler.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

using namespace Frontier::WorldPartition;

namespace
{

[[nodiscard]] uint8_t ToByte(float Unit) noexcept
{
    return static_cast<uint8_t>(std::clamp(Unit, 0.0f, 1.0f) * 255.0f + 0.5f);
}

void WriteLevelMapPpm(
    const RegionPresetSpecification& Preset,
    const std::string&               OutputPath,
    const RegionHydrologyProfile&    HydroOverride,
    const RegionEnvironmentProfile&  EnvOverride,
    std::span<const RegionSparseEdit> Edits)
{
    constexpr uint32_t Resolution = 256u;
    std::vector<uint8_t> Pixels(static_cast<std::size_t>(Resolution) * Resolution * 3u, 0u);

    // Measure elevation range for crisp relief shading
    const float HalfSpan = Preset.WorldSpanMeters * 0.5f;
    float MinElev = 1.0e9f;
    float MaxElev = -1.0e9f;
    std::vector<RegionSurfaceSample> Grid(static_cast<std::size_t>(Resolution) * Resolution);

    for (uint32_t Row = 0u; Row < Resolution; ++Row)
    {
        const float LocalY = ((static_cast<float>(Row) + 0.5f) / static_cast<float>(Resolution) * 2.0f - 1.0f) * HalfSpan;
        for (uint32_t Col = 0u; Col < Resolution; ++Col)
        {
            const float LocalX = ((static_cast<float>(Col) + 0.5f) / static_cast<float>(Resolution) * 2.0f - 1.0f) * HalfSpan;
            const RegionSurfaceSample Sample = SampleRegionSurface(
                Preset, Preset.DefaultSeed, EnvOverride, HydroOverride, Edits, LocalX, LocalY);
            Grid[Row * Resolution + Col] = Sample;
            MinElev = std::min(MinElev, Sample.ElevationMeters);
            MaxElev = std::max(MaxElev, Sample.ElevationMeters);
        }
    }

    const float ElevSpan = std::max(1.0f, MaxElev - MinElev);
    for (uint32_t Row = 0u; Row < Resolution; ++Row)
    {
        for (uint32_t Col = 0u; Col < Resolution; ++Col)
        {
            const RegionSurfaceSample& Sample = Grid[Row * Resolution + Col];
            const float HeightT = std::clamp((Sample.ElevationMeters - MinElev) / ElevSpan, 0.0f, 1.0f);

            // Simple hillshade from neighbor elevation gradient
            const uint32_t RightCol = std::min(Col + 1u, Resolution - 1u);
            const uint32_t DownRow  = std::min(Row + 1u, Resolution - 1u);
            const float Dx = (Grid[Row * Resolution + RightCol].ElevationMeters - Sample.ElevationMeters) / (Preset.WorldSpanMeters / Resolution);
            const float Dy = (Grid[DownRow * Resolution + Col].ElevationMeters - Sample.ElevationMeters) / (Preset.WorldSpanMeters / Resolution);
            const float Shade = std::clamp(0.68f + (-Dx * 0.65f - Dy * 0.45f) * 0.55f, 0.25f, 1.25f);

            // Blend sand/fine vs rock/bedrock using actual C++ linear palette (gamma 1/2.2 approximation via sqrt)
            const float MixRock = Sample.RockExposure;
            float R = (Preset.Fine.Red   * (1.0f - MixRock) + Preset.RockLit.Red   * MixRock) * (0.45f + 0.65f * HeightT);
            float G = (Preset.Fine.Green * (1.0f - MixRock) + Preset.RockLit.Green * MixRock) * (0.45f + 0.65f * HeightT);
            float B = (Preset.Fine.Blue  * (1.0f - MixRock) + Preset.RockLit.Blue  * MixRock) * (0.45f + 0.65f * HeightT);

            // Apply continuous wet-sand shoreline rim
            if (Sample.WetFilmFraction > 0.01f)
            {
                const float Damp = 1.0f - 0.52f * Sample.WetFilmFraction;
                R *= Damp; G *= Damp; B *= Damp;
            }

            // Apply shallow water / oasis pool tint
            if (Sample.WaterDepthMeters > 0.02f)
            {
                const float DepthT = std::clamp(Sample.WaterDepthMeters / 4.5f, 0.0f, 1.0f);
                const float WaterR = 0.03f * (1.0f - DepthT) + 0.01f * DepthT;
                const float WaterG = 0.48f * (1.0f - DepthT) + 0.20f * DepthT;
                const float WaterB = 0.52f * (1.0f - DepthT) + 0.34f * DepthT;
                const float Blend  = std::clamp(0.45f + 0.50f * DepthT, 0.0f, 0.95f);
                R = R * (1.0f - Blend) + WaterR * Blend;
                G = G * (1.0f - Blend) + WaterG * Blend;
                B = B * (1.0f - Blend) + WaterB * Blend;
            }

            // Inverted Underwater Maze: subtle teal glow where overhead Snell skylights open
            if (Preset.InvertedCeilingEnabled != 0u)
            {
                const float Light = 0.60f + 0.65f * Sample.SkylightFraction;
                R *= Light * 0.72f;
                G *= Light * 0.96f;
                B *= Light * 1.12f;
            }

            const std::size_t BaseOffset = (static_cast<std::size_t>(Row) * Resolution + Col) * 3u;
            Pixels[BaseOffset + 0u] = ToByte(std::sqrt(std::max(0.0f, R * Shade)));
            Pixels[BaseOffset + 1u] = ToByte(std::sqrt(std::max(0.0f, G * Shade)));
            Pixels[BaseOffset + 2u] = ToByte(std::sqrt(std::max(0.0f, B * Shade)));
        }
    }

    std::ofstream Out(OutputPath, std::ios::binary | std::ios::trunc);
    Out << "P6\n" << Resolution << " " << Resolution << "\n255\n";
    Out.write(reinterpret_cast<const char*>(Pixels.data()), static_cast<std::streamsize>(Pixels.size()));
    std::cout << "Rendered " << OutputPath << " | elev=[" << MinElev << "m.." << MaxElev << "m]\n";
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    std::filesystem::create_directories("Exhibits/WorldPartition/Images/Regions");
    const std::array<uint32_t, 6u> PresetIds = { 1u, 10u, 11u, 12u, 13u, 101u };
    for (uint32_t PresetId : PresetIds)
    {
        const RegionPresetSpecification* Preset = ResolveRegionPresetByOrdinal(PresetId);
        if (Preset == nullptr) continue;

        RegionHydrologyProfile Hydro = Preset->DefaultHydrology;
        std::vector<RegionSparseEdit> Edits{};
        if (PresetId == 13u)
        {
            // Match our validated multi-oasis + sparse crater state so the visual matches BenchmarkResults.json!
            Hydro.OasisCount             = 4u;
            Hydro.OasisStyle             = OasisFormation::TwinLagoon;
            Hydro.WaterLevelOffsetMeters = 1.25f;

            RegionSparseEdit Crater{};
            Crater.Category     = SurfaceEditCategory::TerrainCrater;
            Crater.LocalX       = 120.0f;
            Crater.LocalY       = -80.0f;
            Crater.LocalZ       = 16.0f;
            Crater.RadiusMeters = 88.0f;
            Crater.Magnitude    = -12.5f;
            Edits.push_back(Crater);
        }

        const std::string Path = "Exhibits/WorldPartition/Images/Regions/Region_" + std::to_string(PresetId) + ".ppm";
        WriteLevelMapPpm(*Preset, Path, Hydro, Preset->DefaultEnvironment, Edits);
    }
    return 0;
}
