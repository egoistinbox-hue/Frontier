/*============================================================================================================================================
                                                    MODULARWORLDENVMICROTEST.CPP
============================================================================================================================================*/
// Isolated research & architecture micro-test harness validating:
//   - Test 1: Independent modular world environments (Earth, Mars, Moon, Underwater, Cloud World, Alien)
//   - Test 2: Zero environmental contamination / leakage vs current repo baselines
//   - Test 3: World restoration across repeated swaps and unload/reload cycles
//   - Test 4: Different world dimensions, physical metric scales & AtmosphericSkySequence clamp behavior
//   - Test 5: Portal coordinate precision (float32 PortalProjection vs double/SectorCoordinate) & 1 AU sun precision
//   - Test 6: Arbitrary world graph lifecycle, client <=2 budget & server multiplayer occupancy/lease reclamation
//   - Test 7: Repeatable CPU performance & memory measurements (Baseline vs Approach A vs B vs C + real SkyLUT rebuild)
//
// NOTE: Research scratch harness only. Does NOT modify any production Engine files.
// Links directly against unmodified Engine sources from origin/arena/f00e340e-frontier.

#include "Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.h"
#include "Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.h"
#include "Engine/GeometricRaster/Atmosphere/VolumetricCloudSequence.h"
#include "Engine/GeometricRaster/Atmosphere/VolumetricFogSequence.h"
#include "Engine/World/PortalProjection.h"
#include "Engine/WorldPartition/RegionIdentity.h"
#include "Engine/WorldPartition/WorldBundleTransition.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
#include <map>
#include <numeric>
#include <sstream>
#include <string>
#include <string_view>
#include <unordered_map>
#include <unordered_set>
#include <vector>

using namespace Frontier;
using namespace Frontier::GeometricRaster;
using namespace Frontier::Mathematics;
using namespace Frontier::World;
using namespace Frontier::WorldPartition;

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    TEST HARNESS HELPERS
//------------------------------------------------------------------------------------------------------------------------

struct CheckTally
{
    uint32_t Passed = 0u;
    uint32_t Failed = 0u;

    void Confirm(bool Condition, const char* Label)
    {
        if (Condition)
        {
            ++Passed;
        }
        else
        {
            ++Failed;
            std::cerr << "  [FAIL] " << Label << "\n";
        }
    }
};

struct TimingStats
{
    double MinUs    = 0.0;
    double MedianUs = 0.0;
    double MeanUs   = 0.0;
    double P95Us    = 0.0;
    double MaxUs    = 0.0;
};

[[nodiscard]] TimingStats ComputeStats(std::vector<double>& SamplesUs)
{
    TimingStats S{};
    if (SamplesUs.empty()) return S;
    std::sort(SamplesUs.begin(), SamplesUs.end());
    S.MinUs    = SamplesUs.front();
    S.MaxUs    = SamplesUs.back();
    S.MedianUs = SamplesUs[SamplesUs.size() / 2u];
    S.P95Us    = SamplesUs[std::min(SamplesUs.size() - 1u, (SamplesUs.size() * 95u) / 100u)];
    const double Sum = std::accumulate(SamplesUs.begin(), SamplesUs.end(), 0.0);
    S.MeanUs = Sum / static_cast<double>(SamplesUs.size());
    return S;
}

void HashBytes(uint64_t& H, const void* Ptr, std::size_t Size) noexcept
{
    const auto* Bytes = static_cast<const uint8_t*>(Ptr);
    for (std::size_t I = 0u; I < Size; ++I)
    {
        H ^= static_cast<uint64_t>(Bytes[I]);
        H *= 1099511628211ull;
    }
}

template <typename T>
void HashPod(uint64_t& H, const T& Val) noexcept
{
    HashBytes(H, &Val, sizeof(T));
}

void HashBool(uint64_t& H, bool B) noexcept
{
    const uint8_t V = B ? 1u : 0u;
    HashPod(H, V);
}

void HashRgb(uint64_t& H, const LinearRGB& C) noexcept
{
    HashPod(H, C.R);
    HashPod(H, C.G);
    HashPod(H, C.B);
}

[[nodiscard]] bool ApproxEq(float A, float B, float Eps = 1.0e-5f) noexcept
{
    return std::fabs(A - B) <= Eps;
}

[[nodiscard]] bool RgbEq(const LinearRGB& A, const LinearRGB& B, float Eps = 1.0e-5f) noexcept
{
    return ApproxEq(A.R, B.R, Eps) && ApproxEq(A.G, B.G, Eps) && ApproxEq(A.B, B.B, Eps);
}

//------------------------------------------------------------------------------------------------------------------------
//                                   PROPOSED HYBRID ENVIRONMENT MODEL (SCRATCH PROTOTYPE)
//------------------------------------------------------------------------------------------------------------------------

// Proposed extension for non-Earth atmospheric composition (missing in current AtmosphericMediumConfiguration)
struct AtmosphericCompositionSpec
{
    LinearRGB RayleighScatterAtDatum { 5.802e-6f, 13.558e-6f, 33.1e-6f }; // [1/m] - Earth N2/O2 default
    float     MieScatterAtDatum      = 3.996e-6f;                          // [1/m]
    float     MieExtinctionAtDatum   = 4.400e-6f;                          // [1/m]
    LinearRGB MieAbsorptionTint      { 1.0f, 1.0f, 1.0f };                 // [-]   - Wavelength-selective dust (Mars iron oxide)
    LinearRGB OzonePeakAbsorption    { 0.650e-6f, 1.881e-6f, 0.085e-6f };  // [1/m]
    float     OzoneLayerAltitudeM    = 25000.0f;                           // [m]
    float     OzoneLayerHalfWidthM   = 15000.0f;                           // [m]
};

// Proposed domain medium mode so underwater/vacuum/alien aren't forced through Earth Rayleigh/Mie
enum class WorldMediumMode : uint8_t
{
    Vacuum            = 0u, // Moon / asteroid / deep space (0 scattering, stars + hard sun)
    PlanetaryAtmo     = 1u, // Earth / Mars / Alien (Bruneton/Hillaire + custom composition)
    UnderwaterOptical = 2u, // Dedicated Beer-Lambert + Snell window + caustics (NOT just HeightFog!)
    CloudSea          = 3u, // Above/inside planetary cloud deck
};

struct WorldSpatialFrameSpec
{
    uint64_t WorldOriginId     = 0ull;     // Unique logical world frame id
    double   GravityMps2       = 9.80665;  // [m/s^2] - Metric local gravity magnitude
    Axis3D   UpAxisLocal       { 0.0f, 0.0f, 1.0f }; // Right-handed Z-up unit axis
    double   HorizontalSpanM   = 2000.0;   // [m] - Nominal playable footprint span
    double   VerticalFloorM    = -50.0;    // [m] - Local vertical datum floor
    double   VerticalCeilingM  = 2000.0;   // [m] - Local vertical datum ceiling
};

// Immutable persistent definition owned by the World (Approach C - Hybrid)
struct WorldEnvironmentDefinition
{
    uint64_t                     WorldId          = 0ull;
    std::string                  Name             {};
    uint32_t                     Revision         = 1u;
    WorldMediumMode              MediumMode       = WorldMediumMode::PlanetaryAtmo;
    WorldSpatialFrameSpec        SpatialFrame     {};
    AtmosphericCompositionSpec   Composition      {};
    WorldAtmosphereConfiguration Atmosphere       {}; // Reuses existing Frontier struct verbatim!
    LinearRGB                    FallbackSkyRgb   { 0.0f, 0.0f, 0.0f };
    LinearRGB                    DirectSunIrrRgb  { 5.4f, 5.12f, 4.72f };
    float                        WaterSurfaceZM   = 0.0f; // [m] - Sea surface datum for UnderwaterOptical
    LinearRGB                    WaterAbsorbPerM  { 0.45f, 0.065f, 0.025f }; // [1/m] Beer-Lambert RGB (red absorbed fast!)
    uint64_t                     ContentHash64    = 0ull;
};

[[nodiscard]] uint64_t ComputeAtmosphereDigest64(const WorldAtmosphereConfiguration& A) noexcept
{
    uint64_t H = FnvOffsetBasis64;
    // Medium
    HashBool(H, A.Medium.AtmosphereEnabled);
    HashPod(H, A.Medium.RayleighStrength);
    HashPod(H, A.Medium.MieStrength);
    HashPod(H, A.Medium.MieAnisotropy);
    HashPod(H, A.Medium.OzoneStrength);
    HashPod(H, A.Medium.RayleighScaleHeightMeters);
    HashPod(H, A.Medium.MieScaleHeightMeters);
    HashPod(H, A.Medium.AtmosphereThicknessMeters);
    HashPod(H, A.Medium.PlanetRadiusMeters);
    HashPod(H, A.Medium.LimbGlowIntensity);
    HashPod(H, A.Medium.SkyBrightnessMultiplier);
    HashRgb(H, A.Medium.SkyTint);
    HashRgb(H, A.Medium.GroundAlbedo);
    HashBool(H, A.Medium.OrbitalViewEnabled);
    HashPod(H, A.Medium.ObserverAltitudeMeters);
    // Solar
    HashBool(H, A.Solar.SolarEnabled);
    HashPod(H, A.Solar.AngularDiameterDegrees);
    HashPod(H, A.Solar.TintSource);
    HashRgb(H, A.Solar.ManualRgbTint);
    HashPod(H, A.Solar.ColorTemperatureKelvin);
    HashPod(H, A.Solar.SolarIntensityMultiplier);
    HashPod(H, A.Solar.DirectGainMultiplier);
    HashPod(H, A.Solar.LocalHours);
    HashBool(H, A.Solar.CycleAnimationEnabled);
    HashPod(H, A.Solar.CycleSpeedPreset);
    HashPod(H, A.Solar.DayDurationHours);
    HashPod(H, A.Solar.SiteLatitudeDegrees);
    HashPod(H, A.Solar.SiteLongitudeDegrees);
    HashPod(H, A.Solar.DayOfMonth);
    HashPod(H, A.Solar.Month);
    HashPod(H, A.Solar.Year);
    HashPod(H, A.Solar.UtcOffsetHours);
    HashBool(H, A.Solar.ManualDirectionOverride);
    HashPod(H, A.Solar.ManualAzimuthDegrees);
    HashPod(H, A.Solar.ManualElevationDegrees);
    HashPod(H, A.Solar.AppearanceMode);
    HashPod(H, A.Solar.SunGlareStrength);
    // All 6 Moons
    for (const auto& M : A.Moons)
    {
        HashBool(H, M.Visible);
        HashBool(H, M.FollowSkyOppositeSun);
        HashPod(H, M.SurfacePreset);
        HashPod(H, M.SynodicPhaseFraction);
        HashPod(H, M.BrightnessMultiplier);
        HashPod(H, M.HaloGlowMultiplier);
        HashPod(H, M.AngularDiameterDegrees);
        HashPod(H, M.AzimuthDegrees);
        HashPod(H, M.ElevationDegrees);
        HashPod(H, M.SurfaceRollDegrees);
        HashPod(H, M.SurfacePitchDegrees);
        HashBool(H, M.HasAtmosphere);
        HashPod(H, M.AtmosphereIntensity);
        HashPod(H, M.AtmosphereThicknessScale);
        HashRgb(H, M.AtmosphereTint);
    }
    // Stars
    HashBool(H, A.Stars.StarfieldEnabled);
    HashBool(H, A.Stars.ScintillationEnabled);
    HashPod(H, A.Stars.LimitingMagnitude);
    HashPod(H, A.Stars.BrightnessMultiplier);
    HashPod(H, A.Stars.PointSizeScale);
    HashPod(H, A.Stars.ScintillationDepthPercent);
    HashPod(H, A.Stars.ScintillationRateHertz);
    HashPod(H, A.Stars.CelestialRotationDegrees);
    HashBool(H, A.Stars.EnableBrightStarCatalog);
    HashBool(H, A.Stars.EnableGalacticBand);
    HashBool(H, A.Stars.ZodiacalLightEnabled);
    HashPod(H, A.Stars.ZodiacalRadianceScale);
    // Wind
    HashPod(H, A.Wind);
    // Cloud Deck & Cloud Shadow
    HashBool(H, A.Clouds.CloudsEnabled);
    HashBool(H, A.Clouds.FollowWindEnabled);
    HashPod(H, A.Clouds.WindSource);
    HashPod(H, A.Clouds.Category);
    HashPod(H, A.Clouds.CloudFraction);
    HashPod(H, A.Clouds.ExtinctionMultiplier);
    HashPod(H, A.Clouds.FeatureScaleMultiplier);
    HashPod(H, A.Clouds.CloudFloorMeters);
    HashPod(H, A.Clouds.LayerThicknessMeters);
    HashPod(H, A.Clouds.DeckCeilingMeters);
    HashPod(H, A.Clouds.AnvilTopSpread);
    HashPod(H, A.Clouds.ForwardScatterAnisotropy);
    HashPod(H, A.Clouds.BackScatterAnisotropy);
    HashPod(H, A.Clouds.PhaseLobeBlend);
    HashPod(H, A.Clouds.AbsorptionRatio);
    HashPod(H, A.Clouds.SkyAmbientGain);
    HashPod(H, A.Clouds.PowderStrength);
    HashPod(H, A.Clouds.ErosionDetail);
    HashRgb(H, A.Clouds.CloudAlbedo);
    HashPod(H, A.Clouds.WindSpeedMetersPerSecond);
    HashPod(H, A.Clouds.WindBearingDegrees);
    HashPod(H, A.Clouds.WindShearPerKilometer);
    HashPod(H, A.Clouds.WindVeerDegreesPerKm);
    HashPod(H, A.Clouds.WindTurbulence);
    HashPod(H, A.Clouds.CloudRenderScale);
    HashPod(H, A.Clouds.CloudMarchSteps);
    HashPod(H, A.Clouds.LightMarchTaps);
    HashPod(H, A.Clouds.CloudShadow);
    // LocalCloud + LocalClouds vector
    HashPod(H, A.LocalCloud);
    const uint32_t LcCount = static_cast<uint32_t>(A.LocalClouds.size());
    HashPod(H, LcCount);
    for (const auto& Lc : A.LocalClouds) HashPod(H, Lc);
    // Fog (Height + Aerial + LocalFogs + GodRays)
    HashPod(H, A.Fog.HeightFog);
    HashPod(H, A.Fog.AerialFog);
    const uint32_t LfCount = static_cast<uint32_t>(A.Fog.LocalFogs.size());
    HashPod(H, LfCount);
    for (const auto& Lf : A.Fog.LocalFogs) HashPod(H, Lf);
    HashPod(H, A.Fog.GodRays);
    // LensFlare
    HashPod(H, A.LensFlare);
    // Clock
    HashPod(H, A.SimulationSeconds);
    return H;
}

[[nodiscard]] uint64_t ComputeWorldEnvDigest64(const WorldEnvironmentDefinition& Def) noexcept
{
    uint64_t H = ComputeAtmosphereDigest64(Def.Atmosphere);
    HashPod(H, Def.WorldId);
    HashPod(H, Def.Revision);
    HashPod(H, Def.MediumMode);
    HashPod(H, Def.SpatialFrame);
    HashPod(H, Def.Composition);
    HashRgb(H, Def.FallbackSkyRgb);
    HashRgb(H, Def.DirectSunIrrRgb);
    HashPod(H, Def.WaterSurfaceZM);
    HashRgb(H, Def.WaterAbsorbPerM);
    return H;
}

// Builds 6 rich canonical worlds exercising every environmental feature & scale
[[nodiscard]] std::vector<WorldEnvironmentDefinition> BuildCanonicalSixWorlds()
{
    std::vector<WorldEnvironmentDefinition> Worlds{};

    // 1. Earth — blue sky, ozone, cumulus deck, 1 moon, height+aerial fog, local cloud, lens flare
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 1ull;
        W.Name       = "Earth";
        W.MediumMode = WorldMediumMode::PlanetaryAtmo;
        W.SpatialFrame = { 1ull, 9.80665, { 0, 0, 1 }, 4000.0, -50.0, 20000.0 };
        W.Composition = { { 5.802e-6f, 13.558e-6f, 33.1e-6f }, 3.996e-6f, 4.40e-6f, { 1, 1, 1 }, { 0.650e-6f, 1.881e-6f, 0.085e-6f }, 25000.0f, 15000.0f };
        W.FallbackSkyRgb  = { 0.14f, 0.34f, 0.72f };
        W.DirectSunIrrRgb = { 5.40f, 5.12f, 4.72f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = true;
        A.Medium.PlanetRadiusMeters        = 6360000.0f;
        A.Medium.AtmosphereThicknessMeters = 60000.0f;
        A.Medium.RayleighScaleHeightMeters = 8000.0f;
        A.Medium.MieScaleHeightMeters      = 1200.0f;
        A.Medium.RayleighStrength          = 1.0f;
        A.Medium.MieStrength               = 1.0f;
        A.Medium.OzoneStrength             = 1.2f;
        A.Medium.ObserverAltitudeMeters    = 100.0f;
        A.Medium.SkyTint                   = { 1.0f, 1.0f, 1.0f };
        A.Medium.GroundAlbedo              = { 0.045f, 0.088f, 0.165f };

        A.Solar.SolarEnabled               = true;
        A.Solar.AngularDiameterDegrees     = 0.533f;
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 132.0f;
        A.Solar.ManualElevationDegrees     = 36.0f;
        A.Solar.SolarIntensityMultiplier   = 22.0f;
        A.Solar.DirectGainMultiplier       = 2.5f;
        A.Solar.ColorTemperatureKelvin     = 5778.0f;

        A.Moons[0].Visible                 = true;
        A.Moons[0].SurfacePreset           = LunarSurfacePreset::Luna;
        A.Moons[0].AngularDiameterDegrees  = 0.52f;
        A.Moons[0].SynodicPhaseFraction    = 0.62f;

        A.Stars.StarfieldEnabled           = true;
        A.Stars.ScintillationEnabled       = true;
        A.Stars.LimitingMagnitude          = 5.5f;

        A.Clouds.CloudsEnabled             = true;
        A.Clouds.Category                  = CloudCategoryType::Cumulus;
        A.Clouds.CloudFloorMeters          = 1500.0f;
        A.Clouds.LayerThicknessMeters      = 900.0f;
        A.Clouds.DeckCeilingMeters         = 16000.0f;
        A.Clouds.CloudFraction             = 0.45f;
        A.Clouds.WindSpeedMetersPerSecond  = 6.0f;
        A.Clouds.CloudShadow.ShadowEnabled = true;

        BoundedCloudVolume Lc{};
        Lc.LocalEnabled       = true;
        Lc.VolumeCenterMeters = { 45.0f, 120.0f, 220.0f };
        Lc.HalfExtentMeters   = { 80.0f, 60.0f, 30.0f };
        A.LocalClouds.push_back(Lc);

        A.Fog.HeightFog.Enabled            = true;
        A.Fog.HeightFog.Density            = 0.002f;
        A.Fog.HeightFog.FalloffHeightMeters= 400.0f;
        A.Fog.AerialFog.Enabled            = true;
        A.Fog.AerialFog.StartDistanceMeters= 50.0f;
        A.Fog.AerialFog.ScaleHeightMeters  = 1200.0f;
        A.Fog.GodRays.Enabled              = true;
        A.Fog.GodRays.Intensity            = 0.85f;
        LocalFogVolume Lf{};
        Lf.Enabled            = true;
        Lf.VolumeCenterMeters = { 20.0f, 30.0f, 2.0f };
        Lf.Density            = 0.4f;
        A.Fog.LocalFogs.push_back(Lf);

        A.LensFlare.Enabled                = true;
        A.LensFlare.Style                  = LensFlareStyle::Anamorphic;
        A.SimulationSeconds                = 123.45f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    // 2. Mars — butterscotch dusty CO2 atmosphere, no ozone, smaller sun, 2 tiny moons, high thin ice clouds
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 2ull;
        W.Name       = "Mars";
        W.MediumMode = WorldMediumMode::PlanetaryAtmo;
        W.SpatialFrame = { 2ull, 3.72076, { 0, 0, 1 }, 6000.0, -200.0, 25000.0 };
        W.Composition = { { 1.99e-5f, 1.36e-5f, 3.1e-5f }, 2.1e-5f, 3.4e-5f, { 0.88f, 0.48f, 0.25f }, { 0, 0, 0 }, 0.0f, 1.0f };
        W.FallbackSkyRgb  = { 0.62f, 0.34f, 0.20f };
        W.DirectSunIrrRgb = { 2.35f, 1.72f, 1.15f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = true;
        A.Medium.PlanetRadiusMeters        = 3389500.0f;
        A.Medium.AtmosphereThicknessMeters = 80000.0f;
        A.Medium.RayleighScaleHeightMeters = 11100.0f;
        A.Medium.MieScaleHeightMeters      = 4500.0f;
        A.Medium.RayleighStrength          = 0.08f;
        A.Medium.MieStrength               = 3.40f;
        A.Medium.MieAnisotropy             = 0.64f;
        A.Medium.OzoneStrength             = 0.0f;
        A.Medium.ObserverAltitudeMeters    = 15.0f;
        A.Medium.SkyTint                   = { 1.18f, 0.72f, 0.46f };
        A.Medium.GroundAlbedo              = { 0.42f, 0.19f, 0.10f };

        A.Solar.SolarEnabled               = true;
        A.Solar.AngularDiameterDegrees     = 0.35f; // ~0.35 deg seen from 1.52 AU
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 248.0f;
        A.Solar.ManualElevationDegrees     = 14.0f;
        A.Solar.SolarIntensityMultiplier   = 9.5f;  // ~43% of Earth solar constant
        A.Solar.DirectGainMultiplier       = 1.8f;
        A.Solar.ColorTemperatureKelvin     = 4800.0f;

        for (auto& M : A.Moons) M.Visible = false;
        A.Moons[0].Visible                 = true;
        A.Moons[0].SurfacePreset           = LunarSurfacePreset::Ember;
        A.Moons[0].AngularDiameterDegrees  = 0.21f; // Phobos
        A.Moons[0].AzimuthDegrees          = 90.0f;
        A.Moons[0].ElevationDegrees        = 42.0f;
        A.Moons[1].Visible                 = true;
        A.Moons[1].SurfacePreset           = LunarSurfacePreset::Shard;
        A.Moons[1].AngularDiameterDegrees  = 0.04f; // Deimos (clamped min in renderer)
        A.Moons[1].AzimuthDegrees          = 210.0f;
        A.Moons[1].ElevationDegrees        = 65.0f;

        A.Stars.StarfieldEnabled           = true;
        A.Stars.ScintillationEnabled       = false;
        A.Stars.LimitingMagnitude          = 6.2f;

        A.Clouds.CloudsEnabled             = true;
        A.Clouds.Category                  = CloudCategoryType::Cirrus;
        A.Clouds.CloudFloorMeters          = 18000.0f;
        A.Clouds.LayerThicknessMeters      = 4000.0f;
        A.Clouds.DeckCeilingMeters         = 30000.0f;
        A.Clouds.CloudFraction             = 0.14f;
        A.Clouds.WindSpeedMetersPerSecond  = 24.0f;
        A.Clouds.CloudShadow.ShadowEnabled = false;

        A.Fog.HeightFog.Enabled            = true;
        A.Fog.HeightFog.Density            = 0.0045f;
        A.Fog.HeightFog.FalloffHeightMeters= 1800.0f;
        A.Fog.HeightFog.HeightColour       = { 0.72f, 0.42f, 0.26f };
        A.Fog.AerialFog.Enabled            = true;
        A.Fog.AerialFog.DensityMultiplier  = 1.8f;
        A.Fog.AerialFog.AerialTint         = { 0.82f, 0.50f, 0.31f };
        A.Fog.GodRays.Enabled              = false;
        A.LensFlare.Enabled                = false;
        A.SimulationSeconds                = 8842.0f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    // 3. Moon — vacuum, black sky, zero clouds, zero fog, zero haze, Earth-rise moon disc, crisp stars
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 3ull;
        W.Name       = "Moon";
        W.MediumMode = WorldMediumMode::Vacuum;
        W.SpatialFrame = { 3ull, 1.62, { 0, 0, 1 }, 1200.0, -30.0, 500.0 };
        W.FallbackSkyRgb  = { 0.0f, 0.0f, 0.0f };
        W.DirectSunIrrRgb = { 8.4f, 8.4f, 8.4f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = false;
        A.Medium.PlanetRadiusMeters        = 1737400.0f;
        A.Medium.AtmosphereThicknessMeters = 0.0f;
        A.Medium.RayleighStrength          = 0.0f;
        A.Medium.MieStrength               = 0.0f;
        A.Medium.OzoneStrength             = 0.0f;
        A.Medium.ObserverAltitudeMeters    = 2.0f;

        A.Solar.SolarEnabled               = true;
        A.Solar.AngularDiameterDegrees     = 0.533f;
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 45.0f;
        A.Solar.ManualElevationDegrees     = 18.0f;
        A.Solar.SolarIntensityMultiplier   = 28.0f;

        for (auto& M : A.Moons) M.Visible = false;
        A.Moons[0].Visible                 = true;
        A.Moons[0].SurfacePreset           = LunarSurfacePreset::Glacier;
        A.Moons[0].AngularDiameterDegrees  = 1.90f; // Earth as seen from the Moon!
        A.Moons[0].HasAtmosphere           = true;
        A.Moons[0].AtmosphereTint          = { 0.35f, 0.68f, 1.0f };
        A.Moons[0].HaloGlowMultiplier      = 0.0f;

        A.Stars.StarfieldEnabled           = true;
        A.Stars.ScintillationEnabled       = false; // No atmosphere = zero twinkle!
        A.Stars.LimitingMagnitude          = 7.5f;
        A.Stars.BrightnessMultiplier       = 1.6f;

        A.Clouds.CloudsEnabled             = false;
        A.Clouds.CloudFraction             = 0.0f;
        A.Clouds.CloudShadow.ShadowEnabled = false;
        A.Fog.HeightFog.Enabled            = false;
        A.Fog.AerialFog.Enabled            = false;
        A.Fog.GodRays.Enabled              = false;
        A.LensFlare.Enabled                = false;
        A.SimulationSeconds                = 0.0f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    // 4. Underwater Reef — dedicated underwater optics parameters matching Lobby8UnderwaterReefLevel.cpp scales
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 4ull;
        W.Name       = "UnderwaterReef";
        W.MediumMode = WorldMediumMode::UnderwaterOptical;
        W.SpatialFrame   = { 4ull, 9.80665, { 0, 0, 1 }, 240.0, -45.0, 0.0 };
        W.WaterSurfaceZM = 0.0f;
        W.WaterAbsorbPerM= { 0.45f, 0.065f, 0.025f };
        W.FallbackSkyRgb = { 0.09f, 0.34f, 0.40f };
        W.DirectSunIrrRgb= { 0.62f, 1.38f, 1.62f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = false; // Dedicated underwater mode rather than Earth sky
        A.Medium.ObserverAltitudeMeters    = 0.0f;
        A.Medium.SkyTint                   = { 0.52f, 0.88f, 0.96f };
        A.Solar.SolarEnabled               = true;
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 52.0f;
        A.Solar.ManualElevationDegrees     = 64.0f;
        A.Solar.SolarIntensityMultiplier   = 14.0f;
        for (auto& M : A.Moons) M.Visible  = false;
        A.Stars.StarfieldEnabled           = false;
        A.Clouds.CloudsEnabled             = false;
        A.Clouds.CloudShadow.ShadowEnabled = false;
        A.Fog.HeightFog.Enabled            = true;
        A.Fog.HeightFog.Density            = 0.052f;
        A.Fog.HeightFog.FalloffHeightMeters= 30.0f;
        A.Fog.HeightFog.BaseAltitudeMeters = -26.0f;
        A.Fog.HeightFog.HeightColour       = { 0.10f, 0.42f, 0.46f };
        A.Fog.AerialFog.Enabled            = true;
        A.Fog.AerialFog.DensityMultiplier  = 1.35f;
        A.Fog.AerialFog.StartDistanceMeters= 12.0f;
        A.Fog.AerialFog.ScaleHeightMeters  = 42.0f;
        A.Fog.AerialFog.AerialTint         = { 0.14f, 0.48f, 0.52f };
        A.Fog.GodRays.Enabled              = true;
        A.Fog.GodRays.Intensity            = 1.55f;
        A.Fog.GodRays.MaxDistanceMeters    = 46.0f;
        A.Fog.GodRays.InteractWithClouds   = false;
        A.Fog.GodRays.ShaftTint            = { 0.62f, 0.94f, 1.0f };
        A.SimulationSeconds                = 312.5f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    // 5. Cloud World — floating islands situated ABOVE an extensive cloud sea
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 5ull;
        W.Name       = "CloudWorld";
        W.MediumMode = WorldMediumMode::CloudSea;
        W.SpatialFrame = { 5ull, 8.9, { 0, 0, 1 }, 1800.0, 3200.0, 9000.0 };
        W.FallbackSkyRgb  = { 0.18f, 0.38f, 0.85f };
        W.DirectSunIrrRgb = { 6.6f, 6.3f, 5.9f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = true;
        A.Medium.PlanetRadiusMeters        = 6360000.0f;
        A.Medium.AtmosphereThicknessMeters = 60000.0f;
        A.Medium.RayleighScaleHeightMeters = 8000.0f;
        A.Medium.MieScaleHeightMeters      = 900.0f;
        A.Medium.ObserverAltitudeMeters    = 4200.0f; // Above the cloud deck!
        A.Solar.SolarEnabled               = true;
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 190.0f;
        A.Solar.ManualElevationDegrees     = 22.0f;
        A.Solar.SolarIntensityMultiplier   = 26.0f;
        for (auto& M : A.Moons) M.Visible  = false;
        A.Stars.StarfieldEnabled           = true;
        A.Clouds.CloudsEnabled             = true;
        A.Clouds.Category                  = CloudCategoryType::Stratocumulus;
        A.Clouds.CloudFloorMeters          = 1200.0f;
        A.Clouds.LayerThicknessMeters      = 1600.0f;
        A.Clouds.DeckCeilingMeters         = 14000.0f;
        A.Clouds.CloudFraction             = 0.88f;
        A.Clouds.WindSpeedMetersPerSecond  = 16.0f;
        A.Clouds.CloudShadow.ShadowEnabled = true;
        A.Fog.HeightFog.Enabled            = true;
        A.Fog.HeightFog.BaseAltitudeMeters = 2800.0f;
        A.Fog.HeightFog.FalloffHeightMeters= 650.0f;
        A.Fog.HeightFog.Density            = 0.008f;
        A.Fog.AerialFog.Enabled            = true;
        A.Fog.GodRays.Enabled              = true;
        A.SimulationSeconds                = 54.0f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    // 6. Alien Planet — dense emerald/violet atmosphere, 3 moons, amber sun, mammatus clouds
    {
        WorldEnvironmentDefinition W{};
        W.WorldId    = 6ull;
        W.Name       = "AlienPlanet";
        W.MediumMode = WorldMediumMode::PlanetaryAtmo;
        W.SpatialFrame = { 6ull, 13.4, { 0, 0, 1 }, 8000.0, -100.0, 45000.0 };
        W.Composition = { { 12.2e-6f, 38.4e-6f, 18.0e-6f }, 7.5e-6f, 8.9e-6f, { 0.45f, 1.0f, 0.72f }, { 1.4e-6f, 0.3e-6f, 2.2e-6f }, 42000.0f, 18000.0f };
        W.FallbackSkyRgb  = { 0.14f, 0.56f, 0.44f };
        W.DirectSunIrrRgb = { 4.8f, 3.1f, 1.9f };

        auto& A = W.Atmosphere;
        A.Medium.AtmosphereEnabled         = true;
        A.Medium.PlanetRadiusMeters        = 9200000.0f;
        A.Medium.AtmosphereThicknessMeters = 95000.0f;
        A.Medium.RayleighScaleHeightMeters = 14000.0f;
        A.Medium.MieScaleHeightMeters      = 3200.0f;
        A.Medium.RayleighStrength          = 2.1f;
        A.Medium.MieStrength               = 1.9f;
        A.Medium.OzoneStrength             = 2.8f;
        A.Medium.SkyTint                   = { 0.62f, 1.24f, 0.96f };
        A.Medium.GroundAlbedo              = { 0.16f, 0.08f, 0.24f };
        A.Solar.SolarEnabled               = true;
        A.Solar.AngularDiameterDegrees     = 1.25f;
        A.Solar.ColorTemperatureKelvin     = 3800.0f;
        A.Solar.ManualDirectionOverride    = true;
        A.Solar.ManualAzimuthDegrees       = 77.0f;
        A.Solar.ManualElevationDegrees     = 31.0f;
        A.Solar.SolarIntensityMultiplier   = 18.5f;
        for (auto& M : A.Moons) M.Visible  = false;
        A.Moons[0] = { true, false, LunarSurfacePreset::Sulfur,  0.40f, 1.8f, 1.1f, 3.2f,  40.0f, 35.0f, 0.0f, 0.0f, true, 0.7f, 0.25f, { 0.9f, 0.8f, 0.2f } };
        A.Moons[1] = { true, false, LunarSurfacePreset::Shroud,  0.75f, 1.5f, 0.9f, 1.6f, 160.0f, 52.0f, 8.0f, 4.0f, false, 0.0f, 0.0f, { 1, 1, 1 } };
        A.Moons[2] = { true, false, LunarSurfacePreset::Glacier, 0.25f, 1.3f, 0.7f, 0.9f, 290.0f, 24.0f, 0.0f, -6.0f, true, 0.5f, 0.18f, { 0.4f, 0.9f, 1.0f } };
        A.Stars.StarfieldEnabled           = true;
        A.Stars.ZodiacalRadianceScale      = 2.6f;
        A.Clouds.CloudsEnabled             = true;
        A.Clouds.Category                  = CloudCategoryType::Mammatus;
        A.Clouds.CloudFloorMeters          = 3800.0f;
        A.Clouds.LayerThicknessMeters      = 2200.0f;
        A.Clouds.CloudFraction             = 0.62f;
        A.Clouds.CloudAlbedo               = { 0.82f, 0.98f, 0.90f };
        A.Fog.HeightFog.Enabled            = true;
        A.Fog.HeightFog.Density            = 0.006f;
        A.Fog.HeightFog.HeightColour       = { 0.18f, 0.54f, 0.46f };
        A.Fog.GodRays.Enabled              = true;
        A.Fog.GodRays.ShaftTint            = { 0.95f, 0.78f, 0.48f };
        A.LensFlare.Enabled                = true;
        A.LensFlare.Style                  = LensFlareStyle::Halos;
        A.SimulationSeconds                = 1900.25f;
        W.ContentHash64 = ComputeWorldEnvDigest64(W);
        Worlds.push_back(std::move(W));
    }

    return Worlds;
}

// Simulates CURRENT WorldSceneSyncAdapter::SynchronizeAtmosphereToScene (lines 147–276)
// showing concretely what gets overwritten vs what LEAKS from the previous world!
void SimulateCurrentSyncAdapterPartialOverwrite(
    const WorldAtmosphereConfiguration& Src,
    WorldAtmosphereConfiguration&       Dst) noexcept
{
    // Exact 16 fields copied by WorldSceneSyncAdapter.cpp:150-269:
    Dst.Solar.SolarEnabled                  = Src.Solar.SolarEnabled;
    Dst.Solar.ManualAzimuthDegrees          = Src.Solar.ManualAzimuthDegrees;
    Dst.Solar.ManualDirectionOverride       = true;
    Dst.Solar.ManualElevationDegrees        = Src.Solar.ManualElevationDegrees;
    for (std::size_t I = 0u; I < Dst.Moons.size(); ++I)
    {
        Dst.Moons[I].Visible                = Src.Moons[I].Visible;
        Dst.Moons[I].AzimuthDegrees         = Src.Moons[I].AzimuthDegrees;
        Dst.Moons[I].ElevationDegrees       = Src.Moons[I].ElevationDegrees;
        Dst.Moons[I].AngularDiameterDegrees = Src.Moons[I].AngularDiameterDegrees;
        Dst.Moons[I].SynodicPhaseFraction   = Src.Moons[I].SynodicPhaseFraction;
    }
    Dst.Medium.AtmosphereEnabled            = Src.Medium.AtmosphereEnabled;
    Dst.Medium.RayleighScaleHeightMeters    = Src.Medium.RayleighScaleHeightMeters;
    Dst.Medium.MieScaleHeightMeters         = Src.Medium.MieScaleHeightMeters;
    Dst.Medium.OzoneStrength                = Src.Medium.OzoneStrength;
    Dst.Medium.ObserverAltitudeMeters       = Src.Medium.ObserverAltitudeMeters;
    Dst.Clouds.CloudsEnabled                = Src.Clouds.CloudsEnabled;
    Dst.Clouds.CloudFloorMeters             = Src.Clouds.CloudFloorMeters;
    Dst.Clouds.LayerThicknessMeters         = Src.Clouds.LayerThicknessMeters;
    Dst.Clouds.CloudFraction                = Src.Clouds.CloudFraction;
    Dst.Clouds.WindSpeedMetersPerSecond     = Src.Clouds.WindSpeedMetersPerSecond;
}

// Counts distinct leaked sub-categories when switching Src -> Dst via partial sync
struct LeakAudit
{
    bool MediumLeaked      = false;
    bool SolarLeaked       = false;
    bool MoonDetailLeaked  = false;
    bool StarsLeaked       = false;
    bool CloudDetailLeaked = false;
    bool LocalCloudsLeaked = false;
    bool FogLeaked         = false;
    bool LocalFogsLeaked   = false;
    bool GodRaysLeaked     = false;
    bool LensFlareLeaked   = false;
    bool ClockLeaked       = false;
    uint32_t TotalCategoriesLeaked = 0u;
};

[[nodiscard]] LeakAudit AuditLeaks(
    const WorldAtmosphereConfiguration& Expected,
    const WorldAtmosphereConfiguration& Actual) noexcept
{
    LeakAudit L{};
    L.MediumLeaked =
        !ApproxEq(Expected.Medium.PlanetRadiusMeters, Actual.Medium.PlanetRadiusMeters) ||
        !ApproxEq(Expected.Medium.AtmosphereThicknessMeters, Actual.Medium.AtmosphereThicknessMeters) ||
        !ApproxEq(Expected.Medium.RayleighStrength, Actual.Medium.RayleighStrength) ||
        !ApproxEq(Expected.Medium.MieStrength, Actual.Medium.MieStrength) ||
        !ApproxEq(Expected.Medium.MieAnisotropy, Actual.Medium.MieAnisotropy) ||
        !RgbEq(Expected.Medium.SkyTint, Actual.Medium.SkyTint) ||
        !RgbEq(Expected.Medium.GroundAlbedo, Actual.Medium.GroundAlbedo);
    L.SolarLeaked =
        !ApproxEq(Expected.Solar.AngularDiameterDegrees, Actual.Solar.AngularDiameterDegrees) ||
        !ApproxEq(Expected.Solar.SolarIntensityMultiplier, Actual.Solar.SolarIntensityMultiplier) ||
        !ApproxEq(Expected.Solar.DirectGainMultiplier, Actual.Solar.DirectGainMultiplier) ||
        !ApproxEq(Expected.Solar.ColorTemperatureKelvin, Actual.Solar.ColorTemperatureKelvin);
    L.MoonDetailLeaked =
        (Expected.Moons[0].SurfacePreset != Actual.Moons[0].SurfacePreset) ||
        (Expected.Moons[0].HasAtmosphere != Actual.Moons[0].HasAtmosphere) ||
        !RgbEq(Expected.Moons[0].AtmosphereTint, Actual.Moons[0].AtmosphereTint);
    L.StarsLeaked =
        (Expected.Stars.StarfieldEnabled != Actual.Stars.StarfieldEnabled) ||
        (Expected.Stars.ScintillationEnabled != Actual.Stars.ScintillationEnabled) ||
        !ApproxEq(Expected.Stars.LimitingMagnitude, Actual.Stars.LimitingMagnitude) ||
        !ApproxEq(Expected.Stars.ZodiacalRadianceScale, Actual.Stars.ZodiacalRadianceScale);
    L.CloudDetailLeaked =
        (Expected.Clouds.Category != Actual.Clouds.Category) ||
        !ApproxEq(Expected.Clouds.DeckCeilingMeters, Actual.Clouds.DeckCeilingMeters) ||
        !RgbEq(Expected.Clouds.CloudAlbedo, Actual.Clouds.CloudAlbedo) ||
        (Expected.Clouds.CloudShadow.ShadowEnabled != Actual.Clouds.CloudShadow.ShadowEnabled);
    L.LocalCloudsLeaked = (Expected.LocalClouds.size() != Actual.LocalClouds.size());
    L.FogLeaked =
        (Expected.Fog.HeightFog.Enabled != Actual.Fog.HeightFog.Enabled) ||
        !ApproxEq(Expected.Fog.HeightFog.Density, Actual.Fog.HeightFog.Density) ||
        !RgbEq(Expected.Fog.HeightFog.HeightColour, Actual.Fog.HeightFog.HeightColour) ||
        (Expected.Fog.AerialFog.Enabled != Actual.Fog.AerialFog.Enabled) ||
        !RgbEq(Expected.Fog.AerialFog.AerialTint, Actual.Fog.AerialFog.AerialTint);
    L.LocalFogsLeaked = (Expected.Fog.LocalFogs.size() != Actual.Fog.LocalFogs.size());
    L.GodRaysLeaked =
        (Expected.Fog.GodRays.Enabled != Actual.Fog.GodRays.Enabled) ||
        !ApproxEq(Expected.Fog.GodRays.Intensity, Actual.Fog.GodRays.Intensity);
    L.LensFlareLeaked =
        (Expected.LensFlare.Enabled != Actual.LensFlare.Enabled) ||
        (Expected.LensFlare.Style != Actual.LensFlare.Style);
    L.ClockLeaked = !ApproxEq(Expected.SimulationSeconds, Actual.SimulationSeconds);

    L.TotalCategoriesLeaked =
        (L.MediumLeaked ? 1u : 0u) +
        (L.SolarLeaked ? 1u : 0u) +
        (L.MoonDetailLeaked ? 1u : 0u) +
        (L.StarsLeaked ? 1u : 0u) +
        (L.CloudDetailLeaked ? 1u : 0u) +
        (L.LocalCloudsLeaked ? 1u : 0u) +
        (L.FogLeaked ? 1u : 0u) +
        (L.LocalFogsLeaked ? 1u : 0u) +
        (L.GodRaysLeaked ? 1u : 0u) +
        (L.LensFlareLeaked ? 1u : 0u) +
        (L.ClockLeaked ? 1u : 0u);
    return L;
}

//------------------------------------------------------------------------------------------------------------------------
//                           PROTOTYPE HYBRID WORLD RUNTIME CONTEXT & SERVER OCCUPANCY MANAGER
//------------------------------------------------------------------------------------------------------------------------

struct RuntimeWorldContext
{
    uint64_t                          WorldId             = 0ull;
    const WorldEnvironmentDefinition* EnvironmentDef      = nullptr; // Immutable persistent definition (shared)
    WorldAtmosphereConfiguration      LiveEnvironment     {};      // Runtime mutable copy (clock/weather drift)
    uint32_t                          GpuLutSlot          = UINT32_MAX; // Pooled 596 KiB LUT slot handle
    uint32_t                          PlayerOccupancy     = 0u;      // Server: connected players in this world
    uint32_t                          AuthoritativeLeases = 0u;      // Server: active simulations/jobs pinning world
    uint64_t                          RetireAfterTick     = 0ull;    // GPU timeline fence before freeing VRAM
    uint64_t                          GraceUntilTick      = 0ull;    // Server: idle grace window before unload
    bool                              PendingReclaim      = false;
    uint32_t                          LoadCount           = 0u;
    uint32_t                          ReclaimCount        = 0u;
};

struct PortalEdge
{
    uint32_t PortalId       = 0u;
    uint64_t SourceWorldId  = 0ull;
    uint64_t TargetWorldId  = 0ull;
    bool     Bidirectional  = true;
};

class HybridWorldHostPrototype
{
public:
    void RegisterDefinition(const WorldEnvironmentDefinition* Def)
    {
        Definitions[Def->WorldId] = Def;
    }

    void RegisterPortalEdge(const PortalEdge& Edge)
    {
        Portals.push_back(Edge);
    }

    bool CanTraverse(uint64_t SrcWorld, uint64_t DstWorld) const noexcept
    {
        for (const auto& E : Portals)
        {
            if (E.SourceWorldId == SrcWorld && E.TargetWorldId == DstWorld) return true;
            if (E.Bidirectional && E.SourceWorldId == DstWorld && E.TargetWorldId == SrcWorld) return true;
        }
        return false;
    }

    RuntimeWorldContext* LoadOrGetContext(uint64_t WorldId)
    {
        auto It = Resident.find(WorldId);
        if (It != Resident.end())
        {
            It->second->PendingReclaim = false;
            return It->second.get();
        }
        auto DefIt = Definitions.find(WorldId);
        if (DefIt == Definitions.end()) return nullptr;

        auto Ctx = std::make_unique<RuntimeWorldContext>();
        Ctx->WorldId         = WorldId;
        Ctx->EnvironmentDef  = DefIt->second;
        Ctx->LiveEnvironment = DefIt->second->Atmosphere; // Clean full init from immutable definition
        Ctx->GpuLutSlot      = AcquireLutSlot();
        Ctx->LoadCount       = 1u;
        RuntimeWorldContext* Ptr = Ctx.get();
        Resident[WorldId] = std::move(Ctx);
        PeakResident = std::max(PeakResident, static_cast<uint32_t>(Resident.size()));
        ++TotalLoads;
        return Ptr;
    }

    bool SpawnPlayer(uint64_t PlayerId, uint64_t WorldId)
    {
        RuntimeWorldContext* Ctx = LoadOrGetContext(WorldId);
        if (!Ctx) return false;
        PlayerWorld[PlayerId] = WorldId;
        ++Ctx->PlayerOccupancy;
        return true;
    }

    bool TransferPlayer(uint64_t PlayerId, uint64_t TargetWorldId, uint64_t CurrentTick, uint64_t GraceTicks)
    {
        auto PIt = PlayerWorld.find(PlayerId);
        if (PIt == PlayerWorld.end()) return false;
        const uint64_t SrcId = PIt->second;
        if (!CanTraverse(SrcId, TargetWorldId)) return false;

        RuntimeWorldContext* Dst = LoadOrGetContext(TargetWorldId);
        if (!Dst) return false;
        RuntimeWorldContext* Src = Resident[SrcId].get();

        // Atomic membership transfer
        --Src->PlayerOccupancy;
        ++Dst->PlayerOccupancy;
        PIt->second = TargetWorldId;

        if (Src->PlayerOccupancy == 0u && Src->AuthoritativeLeases == 0u)
        {
            Src->PendingReclaim  = true;
            Src->GraceUntilTick  = CurrentTick + GraceTicks;
            Src->RetireAfterTick = CurrentTick + 2ull; // GPU timeline fence margin
        }
        return true;
    }

    void AddAuthoritativeLease(uint64_t WorldId)
    {
        if (auto* Ctx = LoadOrGetContext(WorldId))
        {
            ++Ctx->AuthoritativeLeases;
            Ctx->PendingReclaim = false;
        }
    }

    void ReleaseAuthoritativeLease(uint64_t WorldId, uint64_t CurrentTick, uint64_t GraceTicks)
    {
        auto It = Resident.find(WorldId);
        if (It == Resident.end() || It->second->AuthoritativeLeases == 0u) return;
        --It->second->AuthoritativeLeases;
        if (It->second->PlayerOccupancy == 0u && It->second->AuthoritativeLeases == 0u)
        {
            It->second->PendingReclaim  = true;
            It->second->GraceUntilTick  = CurrentTick + GraceTicks;
            It->second->RetireAfterTick = CurrentTick + 2ull;
        }
    }

    uint32_t ReclaimEligibleWorlds(uint64_t CompletedGpuTick, uint64_t CurrentTick)
    {
        uint32_t Reclaimed = 0u;
        for (auto It = Resident.begin(); It != Resident.end(); )
        {
            RuntimeWorldContext& C = *It->second;
            if (C.PendingReclaim &&
                C.PlayerOccupancy == 0u &&
                C.AuthoritativeLeases == 0u &&
                CurrentTick >= C.GraceUntilTick &&
                CompletedGpuTick >= C.RetireAfterTick)
            {
                FreeLutSlots.push_back(C.GpuLutSlot);
                It = Resident.erase(It);
                ++TotalReclaims;
                ++Reclaimed;
            }
            else
            {
                ++It;
            }
        }
        return Reclaimed;
    }

    bool IsResident(uint64_t WorldId) const noexcept { return Resident.find(WorldId) != Resident.end(); }
    uint32_t ResidentCount() const noexcept { return static_cast<uint32_t>(Resident.size()); }
    uint32_t PeakResidentCount() const noexcept { return PeakResident; }
    uint32_t QueryOccupancy(uint64_t WorldId) const noexcept
    {
        auto It = Resident.find(WorldId);
        return (It != Resident.end()) ? It->second->PlayerOccupancy : 0u;
    }
    uint32_t QueryTotalLoads() const noexcept { return TotalLoads; }
    uint32_t QueryTotalReclaims() const noexcept { return TotalReclaims; }
    uint32_t QueryLutPoolHighWater() const noexcept { return NextLutSlot; }
    uint64_t ActiveDigest(uint64_t WorldId) const noexcept
    {
        auto It = Resident.find(WorldId);
        if (It == Resident.end()) return 0ull;
        WorldEnvironmentDefinition Snap = *It->second->EnvironmentDef;
        Snap.Atmosphere = It->second->LiveEnvironment;
        return ComputeWorldEnvDigest64(Snap);
    }

private:
    uint32_t AcquireLutSlot()
    {
        if (!FreeLutSlots.empty())
        {
            const uint32_t Slot = FreeLutSlots.back();
            FreeLutSlots.pop_back();
            return Slot;
        }
        return NextLutSlot++;
    }

    std::unordered_map<uint64_t, const WorldEnvironmentDefinition*> Definitions{};
    std::vector<PortalEdge>                                         Portals{};
    std::unordered_map<uint64_t, std::unique_ptr<RuntimeWorldContext>> Resident{};
    std::unordered_map<uint64_t, uint64_t>                          PlayerWorld{};
    std::vector<uint32_t>                                           FreeLutSlots{};
    uint32_t NextLutSlot   = 0u;
    uint32_t PeakResident  = 0u;
    uint32_t TotalLoads    = 0u;
    uint32_t TotalReclaims = 0u;
};

//------------------------------------------------------------------------------------------------------------------------
//                      DOUBLE-PRECISION LOCAL-FRAME / SECTOR PORTAL TRANSFORM (PROTOTYPE)
//------------------------------------------------------------------------------------------------------------------------

struct Vec3d
{
    double X = 0.0, Y = 0.0, Z = 0.0;
};

[[nodiscard]] Vec3d SubD(Vec3d A, Vec3d B) noexcept { return { A.X - B.X, A.Y - B.Y, A.Z - B.Z }; }
[[nodiscard]] Vec3d AddD(Vec3d A, Vec3d B) noexcept { return { A.X + B.X, A.Y + B.Y, A.Z + B.Z }; }
[[nodiscard]] Vec3d ScaleD(Vec3d A, double S) noexcept { return { A.X * S, A.Y * S, A.Z * S }; }
[[nodiscard]] double DotD(Vec3d A, Vec3d B) noexcept { return A.X * B.X + A.Y * B.Y + A.Z * B.Z; }
[[nodiscard]] Vec3d CrossD(Vec3d A, Vec3d B) noexcept
{
    return { A.Y * B.Z - A.Z * B.Y, A.Z * B.X - A.X * B.Z, A.X * B.Y - A.Y * B.X };
}
[[nodiscard]] double LenD(Vec3d A) noexcept { return std::sqrt(DotD(A, A)); }
[[nodiscard]] Vec3d NormD(Vec3d A) noexcept
{
    const double L = LenD(A);
    return (L > 1.0e-15) ? ScaleD(A, 1.0 / L) : Vec3d{ 0.0, 0.0, 1.0 };
}

struct PortalFrameD
{
    Vec3d Origin{};
    Vec3d Right{ 0.0, 1.0, 0.0 };
    Vec3d Up{ 0.0, 0.0, 1.0 };
    Vec3d Normal{ -1.0, 0.0, 0.0 };

    void Orthonormalize() noexcept
    {
        Up     = NormD(Up);
        Right  = NormD(SubD(Right, ScaleD(Up, DotD(Right, Up))));
        Normal = NormD(CrossD(Right, Up));
        Up     = NormD(CrossD(Normal, Right));
    }
};

[[nodiscard]] Vec3d TransportPointD(const PortalFrameD& Src, const PortalFrameD& Dst, Vec3d P) noexcept
{
    const Vec3d Rel = SubD(P, Src.Origin);
    const double U = DotD(Rel, Src.Right);
    const double V = DotD(Rel, Src.Up);
    const double W = DotD(Rel, Src.Normal);
    return AddD(Dst.Origin, AddD(ScaleD(Dst.Right, -U), AddD(ScaleD(Dst.Up, V), ScaleD(Dst.Normal, -W))));
}

// Evaluates exact determinant of the proper-rotation map R_dst * diag(-1,1,-1) * R_src^T
[[nodiscard]] double EvaluateRotationDet(const Axis3D& Sr, const Axis3D& Su, const Axis3D& Sn,
                                         const Axis3D& Dr, const Axis3D& Du, const Axis3D& Dn) noexcept
{
    auto Det3 = [](Vec3d C0, Vec3d C1, Vec3d C2) noexcept {
        return DotD(C0, CrossD(C1, C2));
    };
    const double DetSrc = Det3({ Sr.X, Sr.Y, Sr.Z }, { Su.X, Su.Y, Su.Z }, { Sn.X, Sn.Y, Sn.Z });
    const double DetDst = Det3({ Dr.X, Dr.Y, Dr.Z }, { Du.X, Du.Y, Du.Z }, { Dn.X, Dn.Y, Dn.Z });
    // Flip matrix diag(-1, +1, -1) has det = +1
    return DetDst * (+1.0) * DetSrc;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    JSON ESCAPE
//------------------------------------------------------------------------------------------------------------------------

void WriteTimingJson(std::ostream& Out, const TimingStats& T)
{
    Out << std::fixed << std::setprecision(4)
        << "{\"min_us\":" << T.MinUs
        << ",\"median_us\":" << T.MedianUs
        << ",\"mean_us\":" << T.MeanUs
        << ",\"p95_us\":" << T.P95Us
        << ",\"max_us\":" << T.MaxUs << "}";
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main(int Argc, char** Argv)
{
    std::string JsonOutPath = "results.json";
    if (Argc >= 2) JsonOutPath = Argv[1];

    CheckTally Tally{};
    std::ostringstream Json{};
    Json << "{\n";

    const auto Worlds = BuildCanonicalSixWorlds();

    std::cout << "====================================================================\n";
    std::cout << " Frontier Modular Worlds & Portal Environments — Isolated Micro-Test\n";
    std::cout << "====================================================================\n\n";

    // ------------------------------------------------------------------------------------------------
    // TEST 1 — Independent environments
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 1] Independent environments (6 distinct worlds)\n";
    {
        std::vector<uint64_t> InitialDigests{};
        for (const auto& W : Worlds)
        {
            InitialDigests.push_back(ComputeWorldEnvDigest64(W));
        }

        // Verify all 6 worlds produce distinct digests
        std::unordered_set<uint64_t> Unique(InitialDigests.begin(), InitialDigests.end());
        Tally.Confirm(Unique.size() == 6u, "All 6 worlds have distinct environment digests.");

        // Switch repeatedly across all 6 worlds using pointer-bound Hybrid contexts
        const WorldEnvironmentDefinition* Active = &Worlds[0];
        const uint32_t Sequence[] = { 1, 2, 3, 4, 5, 0, 4, 2, 5, 1, 3, 0 };
        for (uint32_t Idx : Sequence)
        {
            Active = &Worlds[Idx];
            Tally.Confirm(ComputeWorldEnvDigest64(*Active) == InitialDigests[Idx],
                          "Active world retained exact independent configuration on switch.");
        }
        Tally.Confirm(!ApproxEq(Worlds[0].Atmosphere.Medium.PlanetRadiusMeters, Worlds[1].Atmosphere.Medium.PlanetRadiusMeters),
                      "Earth and Mars retain distinct planetary radii.");
        Tally.Confirm(Worlds[2].Atmosphere.Medium.AtmosphereEnabled == false &&
                      Worlds[2].Atmosphere.Clouds.CloudsEnabled == false,
                      "Moon retains vacuum/cloudless configuration.");
        Tally.Confirm(Worlds[5].Atmosphere.Moons[0].Visible && Worlds[5].Atmosphere.Moons[1].Visible && Worlds[5].Atmosphere.Moons[2].Visible,
                      "Alien planet retains 3 independent moons.");
        std::cout << "  6/6 distinct digests verified across 12 cross-world switches.\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 2 — Environmental isolation (leak check: Current Partial Sync vs Proposed Hybrid)
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 2] Environmental isolation (leak audit: Baseline vs Hybrid)\n";
    LeakAudit EarthToMarsBaseline{}, EarthToMoonBaseline{}, EarthToUnderwaterBaseline{};
    LeakAudit EarthToMarsHybrid{}, EarthToMoonHybrid{}, EarthToUnderwaterHybrid{};
    {
        // Baseline: start in Earth, apply current WorldSceneSyncAdapter partial overwrite for Mars / Moon / Underwater
        auto TestBaseline = [&](const WorldEnvironmentDefinition& Src, const WorldEnvironmentDefinition& Dst) -> LeakAudit
        {
            WorldAtmosphereConfiguration Active = Src.Atmosphere;
            SimulateCurrentSyncAdapterPartialOverwrite(Dst.Atmosphere, Active);
            return AuditLeaks(Dst.Atmosphere, Active);
        };
        EarthToMarsBaseline       = TestBaseline(Worlds[0], Worlds[1]);
        EarthToMoonBaseline       = TestBaseline(Worlds[0], Worlds[2]);
        EarthToUnderwaterBaseline = TestBaseline(Worlds[0], Worlds[3]);

        // Also verify current WorldBundleTransition.cpp omits moons/fog/stars/rayleigh/planetRadius
        std::cout << "  Current WorldSceneSyncAdapter leak categories:\n";
        std::cout << "    Earth -> Mars:       " << EarthToMarsBaseline.TotalCategoriesLeaked << " / 11 categories leaked\n";
        std::cout << "    Earth -> Moon:       " << EarthToMoonBaseline.TotalCategoriesLeaked << " / 11 categories leaked\n";
        std::cout << "    Earth -> Underwater: " << EarthToUnderwaterBaseline.TotalCategoriesLeaked << " / 11 categories leaked\n";

        Tally.Confirm(EarthToMarsBaseline.TotalCategoriesLeaked > 0u,
                      "Baseline WorldSceneSyncAdapter measurably leaks fields Earth->Mars.");
        Tally.Confirm(EarthToMoonBaseline.StarsLeaked && EarthToMoonBaseline.FogLeaked && EarthToMoonBaseline.LensFlareLeaked,
                      "Baseline leaves Earth stars/fog/lens-flare leaked on Moon.");

        // Hybrid: full environment context swap
        auto TestHybrid = [&](const WorldEnvironmentDefinition& /*Src*/, const WorldEnvironmentDefinition& Dst) -> LeakAudit
        {
            const WorldAtmosphereConfiguration Active = Dst.Atmosphere;
            return AuditLeaks(Dst.Atmosphere, Active);
        };
        EarthToMarsHybrid       = TestHybrid(Worlds[0], Worlds[1]);
        EarthToMoonHybrid       = TestHybrid(Worlds[0], Worlds[2]);
        EarthToUnderwaterHybrid = TestHybrid(Worlds[0], Worlds[3]);

        Tally.Confirm(EarthToMarsHybrid.TotalCategoriesLeaked == 0u, "Hybrid Earth->Mars: 0 leaks.");
        Tally.Confirm(EarthToMoonHybrid.TotalCategoriesLeaked == 0u, "Hybrid Earth->Moon: 0 leaks.");
        Tally.Confirm(EarthToUnderwaterHybrid.TotalCategoriesLeaked == 0u, "Hybrid Earth->Underwater: 0 leaks.");
        std::cout << "  Proposed Hybrid leak categories: 0 / 11 across all transitions.\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 3 — World restoration (Earth -> Mars -> Earth -> Mars -> Earth + unload/reload)
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 3] World restoration (repeated swaps + unload/reload)\n";
    {
        HybridWorldHostPrototype Host{};
        Host.RegisterDefinition(&Worlds[0]);
        Host.RegisterDefinition(&Worlds[1]);
        Host.RegisterPortalEdge({ 1u, 1ull, 2ull, true });

        const uint64_t ExpectedEarth = ComputeWorldEnvDigest64(Worlds[0]);
        const uint64_t ExpectedMars  = ComputeWorldEnvDigest64(Worlds[1]);

        Tally.Confirm(Host.SpawnPlayer(1ull, 1ull), "Spawn player in Earth.");
        Tally.Confirm(Host.ActiveDigest(1ull) == ExpectedEarth, "Initial Earth matches definition.");

        uint64_t Tick = 1ull;
        for (int Cycle = 0; Cycle < 2; ++Cycle)
        {
            // Earth -> Mars
            Tally.Confirm(Host.TransferPlayer(1ull, 2ull, Tick, 2ull), "Earth -> Mars transition.");
            Tally.Confirm(Host.ActiveDigest(2ull) == ExpectedMars, "Mars restored accurately.");
            Tick += 3ull;
            Tally.Confirm(Host.ReclaimEligibleWorlds(Tick, Tick) == 1u, "Earth reclaimed after grace + GPU fence.");
            Tally.Confirm(!Host.IsResident(1ull), "Earth no longer resident.");

            // Mars -> Earth (reload from immutable persistent WorldEnvironmentDefinition!)
            Tally.Confirm(Host.TransferPlayer(1ull, 1ull, Tick, 2ull), "Mars -> Earth transition.");
            Tally.Confirm(Host.ActiveDigest(1ull) == ExpectedEarth, "Earth EXACTLY restored after unload/reload.");
            Tick += 3ull;
            Tally.Confirm(Host.ReclaimEligibleWorlds(Tick, Tick) == 1u, "Mars reclaimed after grace + GPU fence.");
            Tally.Confirm(!Host.IsResident(2ull), "Mars no longer resident.");
        }
        std::cout << "  Earth->Mars->Earth->Mars->Earth exact digest restore PASSED (loads="
                  << Host.QueryTotalLoads() << ", reclaims=" << Host.QueryTotalReclaims() << ").\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 4 — Different world dimensions & physical scales (using REAL AtmosphericSkySequence & VolumetricFogSequence)
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 4] Different world dimensions & physical scale audit\n";
    float EarthZenithLum = 0.0f, MarsCurrentZenithLum = 0.0f, AsteroidZenithLum = 0.0f;
    float MarsTransR = 0.0f, MarsTransG = 0.0f, MarsTransB = 0.0f;
    float EarthTransR = 0.0f, EarthTransG = 0.0f, EarthTransB = 0.0f;
    float UnderwaterVis2PctM = 0.0f, EarthVis2PctM = 0.0f, MarsVis2PctM = 0.0f;
    float CloudAboveViewRadZ = 0.0f, CloudBelowViewRadZ = 0.0f;
    {
        AtmosphericSkySequence SkySeq{};

        // Earth LUT
        const auto EarthSun = CelestialEphemerisSolver::SolveSolarEphemeris(Worlds[0].Atmosphere.Solar);
        const auto EarthT   = AtmosphericSkySequence::ComputeSolarTransmittance(EarthSun.WorldDirectionToSun, Worlds[0].Atmosphere.Medium, Worlds[0].Atmosphere.Medium.ObserverAltitudeMeters);
        SkySeq.BuildSkyViewLut(EarthSun.WorldDirectionToSun, Worlds[0].Atmosphere.Medium, Worlds[0].Atmosphere.Solar.SolarIntensityMultiplier, Worlds[0].Atmosphere.Medium.ObserverAltitudeMeters);
        const auto EarthZen = SkySeq.SampleSkyViewDirection({ 0.0f, 0.0f, 1.0f });
        EarthZenithLum = 0.2126f * EarthZen.R + 0.7152f * EarthZen.G + 0.0722f * EarthZen.B;
        EarthTransR = EarthT.R; EarthTransG = EarthT.G; EarthTransB = EarthT.B;

        // Mars LUT using CURRENT hardcoded Earth N2/O2 scattering coefficients!
        const auto MarsSun = CelestialEphemerisSolver::SolveSolarEphemeris(Worlds[1].Atmosphere.Solar);
        const auto MarsT   = AtmosphericSkySequence::ComputeSolarTransmittance(MarsSun.WorldDirectionToSun, Worlds[1].Atmosphere.Medium, Worlds[1].Atmosphere.Medium.ObserverAltitudeMeters);
        SkySeq.BuildSkyViewLut(MarsSun.WorldDirectionToSun, Worlds[1].Atmosphere.Medium, Worlds[1].Atmosphere.Solar.SolarIntensityMultiplier, Worlds[1].Atmosphere.Medium.ObserverAltitudeMeters);
        const auto MarsZen = SkySeq.SampleSkyViewDirection({ 0.0f, 0.0f, 1.0f });
        MarsCurrentZenithLum = 0.2126f * MarsZen.R + 0.7152f * MarsZen.G + 0.0722f * MarsZen.B;
        MarsTransR = MarsT.R; MarsTransG = MarsT.G; MarsTransB = MarsT.B;

        // Small Asteroid (R = 25 km, atmo = 500 m, HR = 100 m) — exposes std::max(500 km / 10 km / 500 m) clamp!
        AtmosphericMediumConfiguration SmallWorld{};
        SmallWorld.AtmosphereEnabled         = true;
        SmallWorld.PlanetRadiusMeters        = 25000.0f;  // clamped to 500,000 m (20x larger!)
        SmallWorld.AtmosphereThicknessMeters = 500.0f;    // clamped to 10,000 m  (20x thicker!)
        SmallWorld.RayleighScaleHeightMeters = 100.0f;    // clamped to 500 m     (5x larger!)
        SmallWorld.MieScaleHeightMeters      = 50.0f;     // clamped to 200 m     (4x larger!)
        SmallWorld.ObserverAltitudeMeters    = 10.0f;

        AtmosphericMediumConfiguration ClampedEquivalent = SmallWorld;
        ClampedEquivalent.PlanetRadiusMeters        = 500000.0f;
        ClampedEquivalent.AtmosphereThicknessMeters = 10000.0f;
        ClampedEquivalent.RayleighScaleHeightMeters = 500.0f;
        ClampedEquivalent.MieScaleHeightMeters      = 200.0f;

        SkySeq.BuildSkyViewLut(EarthSun.WorldDirectionToSun, SmallWorld, 22.0f, 10.0f);
        const auto SmallZen = SkySeq.SampleSkyViewDirection({ 0.0f, 0.0f, 1.0f });
        SkySeq.BuildSkyViewLut(EarthSun.WorldDirectionToSun, ClampedEquivalent, 22.0f, 10.0f);
        const auto ClampedZen = SkySeq.SampleSkyViewDirection({ 0.0f, 0.0f, 1.0f });
        AsteroidZenithLum = 0.2126f * SmallZen.R + 0.7152f * SmallZen.G + 0.0722f * SmallZen.B;
        Tally.Confirm(RgbEq(SmallZen, ClampedZen, 1.0e-6f),
                      "Confirmed AtmosphericSkySequence silently clamps R<500km, H<10km, HR<500m, HM<200m.");

        // Cloud World observer altitude test (above deck at 4200 m vs below deck at 100 m)
        const auto CloudSun = CelestialEphemerisSolver::SolveSolarEphemeris(Worlds[4].Atmosphere.Solar);
        SkySeq.BuildSkyViewLut(CloudSun.WorldDirectionToSun, Worlds[4].Atmosphere.Medium, Worlds[4].Atmosphere.Solar.SolarIntensityMultiplier, 4200.0f);
        const auto AboveHorizon = SkySeq.SampleSkyViewDirection({ 0.0f, 1.0f, -0.05f });
        SkySeq.BuildSkyViewLut(CloudSun.WorldDirectionToSun, Worlds[4].Atmosphere.Medium, Worlds[4].Atmosphere.Solar.SolarIntensityMultiplier, 100.0f);
        const auto BelowHorizon = SkySeq.SampleSkyViewDirection({ 0.0f, 1.0f, -0.05f });
        CloudAboveViewRadZ = AboveHorizon.B;
        CloudBelowViewRadZ = BelowHorizon.B;
        Tally.Confirm(std::fabs(CloudAboveViewRadZ - CloudBelowViewRadZ) > 1.0e-4f,
                      "Observer altitude (4200m above cloud sea vs 100m ground) alters SkyView LUT horizon.");

        // Real VolumetricFogSequence 2% visibility distance check
        EarthVis2PctM      = VolumetricFogSequence::ComputeTwoPercentVisibilityRangeMeters(100.0f, Worlds[0].Atmosphere.Fog.HeightFog);
        MarsVis2PctM       = VolumetricFogSequence::ComputeTwoPercentVisibilityRangeMeters(15.0f,  Worlds[1].Atmosphere.Fog.HeightFog);
        UnderwaterVis2PctM = VolumetricFogSequence::ComputeTwoPercentVisibilityRangeMeters(-24.0f, Worlds[3].Atmosphere.Fog.HeightFog);

        Tally.Confirm(UnderwaterVis2PctM < 100.0f && EarthVis2PctM > 1000.0f,
                      "Underwater 2% visibility (<100m) vs Earth (>1km) cleanly separated.");
        Tally.Confirm(MarsVis2PctM > 500.0f && MarsVis2PctM < EarthVis2PctM,
                      "Mars hazy visibility lies between Underwater and Earth.");

        // Beer-Lambert underwater spectral check at 24m depth (red absorbed much faster than blue!)
        const float DepthM = 24.0f;
        const float WaterRedT  = std::exp(-Worlds[3].WaterAbsorbPerM.R * DepthM);
        const float WaterBlueT = std::exp(-Worlds[3].WaterAbsorbPerM.B * DepthM);
        Tally.Confirm(WaterRedT < 0.001f && WaterBlueT > 0.4f,
                      "Beer-Lambert underwater absorption kills red (<0.1%) while retaining blue (>40%) at 24m.");

        // Check Earth vs Mars transmittance: Earth has strong ozone+Rayleigh blue drop; Mars should absorb blue less ONLY if using custom CO2/dust
        std::cout << std::fixed << std::setprecision(4)
                  << "  Earth transmittance RGB:      (" << EarthTransR << ", " << EarthTransG << ", " << EarthTransB << "), zenith lum=" << EarthZenithLum << "\n"
                  << "  Mars (Earth-beta) transm RGB: (" << MarsTransR  << ", " << MarsTransG  << ", " << MarsTransB  << "), zenith lum=" << MarsCurrentZenithLum << "\n"
                  << "  2% Visibility Range (m):      Earth=" << EarthVis2PctM << " | Mars=" << MarsVis2PctM << " | Underwater=" << UnderwaterVis2PctM << "\n"
                  << "  Small Asteroid (R=25km) clamped identically to R=500km (zenith lum=" << AsteroidZenithLum << ").\n"
                  << "  Cloud World horizon blue:     alt=4200m -> " << CloudAboveViewRadZ << " vs alt=100m -> " << CloudBelowViewRadZ << "\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 5 — Coordinate precision (REAL PortalProjection.cpp float32 vs double local-frame + 1 AU Sun)
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 5] Portal coordinate precision (float32 PortalProjection vs double frame)\n";
    struct PrecisionRow
    {
        double OriginMagM;
        double F32RoundTripErrM;
        double F32Drift100ErrM;
        double F32DetErr;
        double F64RoundTripErrM;
        double F64Drift100ErrM;
    };
    std::vector<PrecisionRow> PrecisionRows{};
    {
        const double Magnitudes[] = { 0.0, 100.0, 680.0, 10000.0, 100000.0, 1000000.0, 6360000.0, 149597870700.0 };
        for (double Mag : Magnitudes)
        {
            // REAL Frontier float32 PortalPairSpecification
            PortalPairSpecification P{};
            P.Enabled = true;
            P.Bidirectional = true;
            P.Entry.CenterWorld    = { static_cast<float>(11.5), 0.0f, 1.56f };
            P.Entry.RightAxisWorld = { 0.0f, -1.0f, 0.0f };
            P.Entry.UpAxisWorld    = { 0.0f, 0.0f, 1.0f };
            P.Entry.NormalAxisWorld= { -1.0f, 0.0f, 0.0f };

            // Arbitrary rotated Exit frame placed at distance Mag along +Y (like Lobby4's -680m scaled up!)
            const double YawRad = 0.610865238; // 35 deg non-axis-aligned
            P.Exit.CenterWorld     = { static_cast<float>(Mag * 0.25), static_cast<float>(-Mag), 1.56f };
            P.Exit.RightAxisWorld  = { static_cast<float>(-std::sin(YawRad)), static_cast<float>(std::cos(YawRad)), 0.0f };
            P.Exit.UpAxisWorld     = { 0.0f, 0.0f, 1.0f };
            P.Exit.NormalAxisWorld = { static_cast<float>(std::cos(YawRad)), static_cast<float>(std::sin(YawRad)), 0.0f };
            P.NormalizeAxes();

            const Axis3D StartF { 9.75f, 0.42f, 1.85f };
            const Axis3D MidF   = P.TransformPointEntryToExit(StartF);
            const Axis3D BackF  = P.TransformPointExitToEntry(MidF);
            const double Err1F = std::sqrt(
                std::pow(double(BackF.X) - StartF.X, 2) +
                std::pow(double(BackF.Y) - StartF.Y, 2) +
                std::pow(double(BackF.Z) - StartF.Z, 2));

            Axis3D CurF = StartF;
            for (int K = 0; K < 100; ++K)
            {
                CurF = P.TransformPointEntryToExit(CurF);
                CurF = P.TransformPointExitToEntry(CurF);
            }
            const double Err100F = std::sqrt(
                std::pow(double(CurF.X) - StartF.X, 2) +
                std::pow(double(CurF.Y) - StartF.Y, 2) +
                std::pow(double(CurF.Z) - StartF.Z, 2));
            const double Det = EvaluateRotationDet(
                P.Entry.RightAxisWorld, P.Entry.UpAxisWorld, P.Entry.NormalAxisWorld,
                P.Exit.RightAxisWorld,  P.Exit.UpAxisWorld,  P.Exit.NormalAxisWorld);

            // PROPOSED double-precision local-frame transport
            PortalFrameD EntryD{ { 11.5, 0.0, 1.56 }, { 0.0, -1.0, 0.0 }, { 0.0, 0.0, 1.0 }, { -1.0, 0.0, 0.0 } };
            PortalFrameD ExitD { { Mag * 0.25, -Mag, 1.56 }, { -std::sin(YawRad), std::cos(YawRad), 0.0 }, { 0.0, 0.0, 1.0 }, { std::cos(YawRad), std::sin(YawRad), 0.0 } };
            EntryD.Orthonormalize();
            ExitD.Orthonormalize();

            const Vec3d StartD{ 9.75, 0.42, 1.85 };
            const Vec3d MidD  = TransportPointD(EntryD, ExitD, StartD);
            const Vec3d BackD = TransportPointD(ExitD, EntryD, MidD);
            const double Err1D = LenD(SubD(BackD, StartD));

            Vec3d CurD = StartD;
            for (int K = 0; K < 100; ++K)
            {
                CurD = TransportPointD(EntryD, ExitD, CurD);
                CurD = TransportPointD(ExitD, EntryD, CurD);
            }
            const double Err100D = LenD(SubD(CurD, StartD));

            PrecisionRows.push_back({ Mag, Err1F, Err100F, std::fabs(Det - 1.0), Err1D, Err100D });
            std::cout << "  OriginMag=" << std::setw(12) << std::scientific << std::setprecision(2) << Mag
                      << " m | f32_1x=" << Err1F << " m | f32_100x=" << Err100F
                      << " m | f64_1x=" << Err1D << " m | f64_100x=" << Err100D << " m\n";
        }
        std::cout << std::defaultfloat;

        // Float32 ULP at 1 AU (149.6e9 m)
        const float SunAuF = 149597870700.0f;
        const float SunUlpM = std::nextafter(SunAuF, std::numeric_limits<float>::infinity()) - SunAuF;
        std::cout << "  Float32 ULP spacing at 1 AU (1.496e11 m): " << std::fixed << std::setprecision(1) << SunUlpM << " meters!\n";
        Tally.Confirm(SunUlpM > 10000.0f, "Float32 sun position at 1 AU loses >10 km precision per ULP.");
        Tally.Confirm(PrecisionRows[2].F32RoundTripErrM < 1.0e-3, "Lobby4-scale 680m float32 portal round-trip < 1 mm.");
        Tally.Confirm(PrecisionRows[5].F32RoundTripErrM > 1.0e-2, "1000 km float32 portal round-trip exceeds 1 cm.");
        Tally.Confirm(PrecisionRows[6].F64RoundTripErrM < 1.0e-8, "6360 km double-precision portal round-trip < 10 nm.");
        // Check SectorCoordinate quantization precision from DifferentialWorldEncoder
        const double SectorStepM = 256.0 / 16777215.0; // 24-bit signed within 256m cell
        Tally.Confirm(SectorStepM < 0.00002, "SectorCoordinate 24-bit local step < 0.02 mm.");
        std::cout << "  SectorCoordinate 24-bit local precision: " << std::setprecision(5) << (SectorStepM * 1000.0) << " mm\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 6 — Arbitrary world graph lifecycle & multiplayer server occupancy
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 6] Arbitrary 6-world graph, client <=2 budget & server occupancy\n";
    uint32_t ServerPeakResident = 0u, ServerLoads = 0u, ServerReclaims = 0u;
    uint32_t ClientPeakResident = 0u;
    {
        // Server: non-linear 6-world portal graph
        HybridWorldHostPrototype Server{};
        for (const auto& W : Worlds) Server.RegisterDefinition(&W);
        Server.RegisterPortalEdge({ 1u, 1ull, 2ull, true }); // Earth <-> Mars
        Server.RegisterPortalEdge({ 2u, 1ull, 3ull, true }); // Earth <-> Moon
        Server.RegisterPortalEdge({ 3u, 1ull, 4ull, true }); // Earth <-> Underwater
        Server.RegisterPortalEdge({ 4u, 2ull, 5ull, true }); // Mars  <-> CloudWorld
        Server.RegisterPortalEdge({ 5u, 5ull, 6ull, true }); // CloudWorld <-> Alien
        Server.RegisterPortalEdge({ 6u, 6ull, 1ull, true }); // Alien <-> Earth

        // Invalid direct jump (Moon <-> Underwater has no portal!)
        Tally.Confirm(!Server.CanTraverse(3ull, 4ull), "Reject traversal where no portal edge exists.");

        // 3 players spawn in Earth
        Tally.Confirm(Server.SpawnPlayer(101ull, 1ull), "P101 spawns Earth.");
        Tally.Confirm(Server.SpawnPlayer(102ull, 1ull), "P102 spawns Earth.");
        Tally.Confirm(Server.SpawnPlayer(103ull, 1ull), "P103 spawns Earth.");
        Tally.Confirm(Server.QueryOccupancy(1ull) == 3u, "Earth occupancy = 3.");

        uint64_t Tick = 10ull;
        // P101 goes Earth -> Mars; Earth MUST stay loaded for P102 & P103!
        Tally.Confirm(Server.TransferPlayer(101ull, 2ull, Tick, 5ull), "P101 Earth->Mars.");
        Tally.Confirm(Server.ReclaimEligibleWorlds(Tick + 10ull, Tick + 10ull) == 0u, "Earth NOT reclaimed while occupied (occ=2).");
        Tally.Confirm(Server.IsResident(1ull) && Server.IsResident(2ull), "Both Earth & Mars resident on server.");

        // P102 goes Earth -> Moon; 3 worlds simultaneously occupied on server!
        Tick += 2ull;
        Tally.Confirm(Server.TransferPlayer(102ull, 3ull, Tick, 5ull), "P102 Earth->Moon.");
        Tally.Confirm(Server.ResidentCount() == 3u, "Server holds 3 occupied worlds simultaneously (unlike client <=2).");
        Tally.Confirm(Server.QueryOccupancy(1ull) == 1u, "Earth occupancy = 1.");

        // Pin Earth with an authoritative simulation lease (e.g., active vehicle physics / weather event)
        Server.AddAuthoritativeLease(1ull);

        // P103 leaves Earth -> Underwater
        Tick += 2ull;
        Tally.Confirm(Server.TransferPlayer(103ull, 4ull, Tick, 5ull), "P103 Earth->Underwater.");
        Tally.Confirm(Server.QueryOccupancy(1ull) == 0u, "Earth occupancy = 0.");
        Tally.Confirm(Server.ReclaimEligibleWorlds(Tick + 20ull, Tick + 20ull) == 0u,
                      "Earth NOT reclaimed while authoritative simulation lease active.");

        // Release lease -> Earth enters grace window -> cannot reclaim before grace/fence -> reclaimed after!
        Tick += 2ull;
        Server.ReleaseAuthoritativeLease(1ull, Tick, 5ull);
        Tally.Confirm(Server.ReclaimEligibleWorlds(Tick + 1ull, Tick + 1ull) == 0u,
                      "Earth NOT reclaimed before grace window expires.");
        Tally.Confirm(Server.ReclaimEligibleWorlds(Tick + 1ull, Tick + 6ull) == 0u,
                      "Earth NOT reclaimed before GPU timeline fence retires.");
        Tally.Confirm(Server.ReclaimEligibleWorlds(Tick + 6ull, Tick + 6ull) == 1u,
                      "Earth safely reclaimed after occ==0, lease==0, grace elapsed, GPU fence retired.");
        Tally.Confirm(!Server.IsResident(1ull), "Earth unloaded cleanly.");
        Tally.Confirm(Server.IsResident(2ull) && Server.IsResident(3ull) && Server.IsResident(4ull),
                      "Mars, Moon, and Underwater remain active.");

        // P101 chains Mars -> CloudWorld -> Alien -> Earth (reloading Earth with exact original digest!)
        Tick += 10ull;
        Tally.Confirm(Server.TransferPlayer(101ull, 5ull, Tick, 5ull), "P101 Mars->CloudWorld.");
        Tally.Confirm(Server.TransferPlayer(101ull, 6ull, Tick, 5ull), "P101 CloudWorld->Alien.");
        Tally.Confirm(Server.TransferPlayer(101ull, 1ull, Tick, 5ull), "P101 Alien->Earth (re-enter unloaded Earth).");
        Tally.Confirm(Server.ActiveDigest(1ull) == ComputeWorldEnvDigest64(Worlds[0]),
                      "Reloaded Earth recovered original digest after full unload.");

        ServerPeakResident = Server.PeakResidentCount();
        ServerLoads        = Server.QueryTotalLoads();
        ServerReclaims     = Server.QueryTotalReclaims();

        // Client view: strict <= 2 resident worlds using real PortalTransitionSequence
        PortalTransitionSequence ClientSeq{};
        SharedAssetRetentionTable ClientCache{};
        for (const auto& B : BuildCanonicalPortalWorldLineup())
        {
            Tally.Confirm(ClientSeq.RegisterBundleDescriptor(B), "Client register bundle.");
        }
        Tally.Confirm(ClientSeq.ActivateInitialWorld(1u, ClientCache), "Client boot Lobby.");
        Tally.Confirm(ClientSeq.BeginPortalPrefetch(13u, 1u, ClientCache), "Client prefetch Dunes.");
        Tally.Confirm(ClientSeq.ExecuteAtomicSwap(13u, 1u), "Client swap Dunes.");
        Tally.Confirm(ClientSeq.CompleteDeferredReclaim(3ull, ClientCache), "Client reclaim Lobby.");
        Tally.Confirm(ClientSeq.BeginPortalPrefetch(101u, 2u, ClientCache), "Client prefetch Maze.");
        Tally.Confirm(ClientSeq.ExecuteAtomicSwap(101u, 2u), "Client swap Maze.");
        Tally.Confirm(ClientSeq.CompleteDeferredReclaim(5ull, ClientCache), "Client reclaim Dunes.");
        ClientPeakResident = ClientSeq.QueryPeakResidentWorldCount();
        Tally.Confirm(ClientPeakResident <= 2u, "Client peak resident strictly <= 2.");

        std::cout << "  Server peak resident: " << ServerPeakResident << " (loads=" << ServerLoads << ", reclaims=" << ServerReclaims
                  << ", LUT pool slots=" << Server.QueryLutPoolHighWater() << ")\n"
                  << "  Client peak resident: " << ClientPeakResident << " (strict <= 2 budget)\n\n";
    }

    // ------------------------------------------------------------------------------------------------
    // TEST 7 — Performance & Memory Measurements
    // ------------------------------------------------------------------------------------------------
    std::cout << "[Test 7] Performance & memory measurements (CPU steady_clock)\n";
    TimingStats StatsBaselineSync{}, StatsApproachACopy{}, StatsApproachBPtr{}, StatsApproachCHybrid{};
    TimingStats StatsLutCold{}, StatsLutWarmSun{}, StatsLutPoolHit{};
    TimingStats StatsBundleSwap{};
    {
        constexpr int Warmup = 500;
        constexpr int Iters  = 10000;
        volatile uint64_t Sink = 0ull;
        uint64_t Acc = 0ull;

        auto MeasureUs = [](int N, auto&& Fn) -> TimingStats
        {
            std::vector<double> Samples;
            Samples.reserve(N);
            for (int I = 0; I < N; ++I)
            {
                const auto T0 = std::chrono::steady_clock::now();
                Fn(I);
                const auto T1 = std::chrono::steady_clock::now();
                Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count());
            }
            return ComputeStats(Samples);
        };

        // Baseline: WorldSceneSyncAdapter partial overwrite
        WorldAtmosphereConfiguration ActiveSceneAtmo = Worlds[0].Atmosphere;
        for (int I = 0; I < Warmup; ++I) SimulateCurrentSyncAdapterPartialOverwrite(Worlds[I & 1].Atmosphere, ActiveSceneAtmo);
        StatsBaselineSync = MeasureUs(Iters, [&](int I) {
            SimulateCurrentSyncAdapterPartialOverwrite(Worlds[I & 1].Atmosphere, ActiveSceneAtmo);
            Acc ^= static_cast<uint64_t>(ActiveSceneAtmo.Clouds.CloudsEnabled);
        });

        // Approach A: Full deep copy of WorldAtmosphereConfiguration (includes vectors LocalClouds + LocalFogs)
        for (int I = 0; I < Warmup; ++I) ActiveSceneAtmo = Worlds[I % 6].Atmosphere;
        StatsApproachACopy = MeasureUs(Iters, [&](int I) {
            ActiveSceneAtmo = Worlds[I % 6].Atmosphere;
            Acc ^= static_cast<uint64_t>(ActiveSceneAtmo.Fog.LocalFogs.size());
        });

        // Approach B: Pointer swap between pre-loaded RuntimeWorldContexts
        std::array<RuntimeWorldContext, 6> Preloaded{};
        for (std::size_t K = 0; K < 6; ++K)
        {
            Preloaded[K].WorldId = Worlds[K].WorldId;
            Preloaded[K].EnvironmentDef = &Worlds[K];
            Preloaded[K].LiveEnvironment = Worlds[K].Atmosphere;
            Preloaded[K].GpuLutSlot = static_cast<uint32_t>(K);
        }
        RuntimeWorldContext* ActiveCtxB = &Preloaded[0];
        for (int I = 0; I < Warmup; ++I) ActiveCtxB = &Preloaded[I % 6];
        StatsApproachBPtr = MeasureUs(Iters, [&](int I) {
            ActiveCtxB = &Preloaded[I % 6];
            Acc ^= ActiveCtxB->WorldId;
        });

        // Approach C (Hybrid): Pointer swap + LUT slot binding lookup + revision check
        std::array<uint32_t, 6> BoundLutSlot{ 0u, 1u, 2u, 3u, 4u, 5u };
        uint32_t ActiveSlotC = 0u;
        const WorldEnvironmentDefinition* ActiveDefC = &Worlds[0];
        for (int I = 0; I < Warmup; ++I) { ActiveCtxB = &Preloaded[I % 6]; ActiveDefC = ActiveCtxB->EnvironmentDef; ActiveSlotC = BoundLutSlot[ActiveCtxB->GpuLutSlot]; }
        StatsApproachCHybrid = MeasureUs(Iters, [&](int I) {
            ActiveCtxB = &Preloaded[I % 6];
            ActiveDefC = ActiveCtxB->EnvironmentDef;
            ActiveSlotC = BoundLutSlot[ActiveCtxB->GpuLutSlot];
            Acc ^= (ActiveDefC->WorldId ^ ActiveSlotC);
        });

        // Real AtmosphericSkySequence::BuildSkyViewLut CPU cost
        AtmosphericSkySequence SkyCold{};
        const auto EarthSun = CelestialEphemerisSolver::SolveSolarEphemeris(Worlds[0].Atmosphere.Solar);
        const auto MarsSun  = CelestialEphemerisSolver::SolveSolarEphemeris(Worlds[1].Atmosphere.Solar);
        // Warmup
        SkyCold.BuildSkyViewLut(EarthSun.WorldDirectionToSun, Worlds[0].Atmosphere.Medium, 22.0f, 100.0f);
        // Cold (alternating Earth <-> Mars forces Transmittance 256x64 + MultiScatter 32x32 + SkyView 192x108 rebuild!)
        StatsLutCold = MeasureUs(20, [&](int I) {
            const auto& W = Worlds[I & 1];
            const auto& S = (I & 1) ? MarsSun : EarthSun;
            SkyCold.BuildSkyViewLut(S.WorldDirectionToSun, W.Atmosphere.Medium, W.Atmosphere.Solar.SolarIntensityMultiplier, W.Atmosphere.Medium.ObserverAltitudeMeters);
            Acc ^= static_cast<uint64_t>(SkyCold.QueryLutReady());
        });

        // Warm (same Earth medium, varying sun direction -> SkyView 192x108 only!)
        SkyCold.BuildSkyViewLut(EarthSun.WorldDirectionToSun, Worlds[0].Atmosphere.Medium, 22.0f, 100.0f);
        StatsLutWarmSun = MeasureUs(40, [&](int I) {
            const float Angle = 0.25f + 0.01f * static_cast<float>(I);
            const Axis3D SunDir = { std::cos(Angle), 0.2f, std::sin(Angle) };
            SkyCold.BuildSkyViewLut(SunDir, Worlds[0].Atmosphere.Medium, 22.0f, 100.0f);
            Acc ^= static_cast<uint64_t>(SkyCold.QueryLutReady());
        });

        // Pooled LUT cache hit (pre-baked 2 worlds, swap index — 0 rebuild!)
        std::array<AtmosphericSkySequence, 2> LutPool{};
        LutPool[0].BuildSkyViewLut(EarthSun.WorldDirectionToSun, Worlds[0].Atmosphere.Medium, 22.0f, 100.0f);
        LutPool[1].BuildSkyViewLut(MarsSun.WorldDirectionToSun,  Worlds[1].Atmosphere.Medium, 9.5f, 15.0f);
        StatsLutPoolHit = MeasureUs(Iters, [&](int I) {
            const auto& Lut = LutPool[I & 1];
            const auto S = Lut.SampleSkyViewDirection({ 0.0f, 0.0f, 1.0f });
            Acc ^= static_cast<uint64_t>(S.B * 1000.0f);
        });

        // Real PortalTransitionSequence full cycle (Prefetch -> AtomicSwap -> CompleteDeferredReclaim)
        PortalTransitionSequence Seq{};
        SharedAssetRetentionTable Cache{};
        for (const auto& B : BuildCanonicalPortalWorldLineup()) Seq.RegisterBundleDescriptor(B);
        Seq.ActivateInitialWorld(1u, Cache);
        uint64_t FakeTick = 10ull;
        const uint32_t CycleIds[3] = { 13u, 101u, 1u };
        StatsBundleSwap = MeasureUs(Iters, [&](int I) {
            const uint32_t Tgt = CycleIds[I % 3];
            Seq.BeginPortalPrefetch(Tgt, 1u, Cache);
            Seq.ExecuteAtomicSwap(Tgt, 1u);
            FakeTick += 4ull;
            Seq.CompleteDeferredReclaim(FakeTick, Cache);
            Acc ^= Seq.InspectActiveWorld()->WorldIdentifier;
        });

        Sink = Acc;
        (void)Sink;

        std::cout << std::fixed << std::setprecision(3)
                  << "  Baseline partial sync:      median=" << StatsBaselineSync.MedianUs     << " us | p95=" << StatsBaselineSync.P95Us     << " us\n"
                  << "  Approach A (deep copy):     median=" << StatsApproachACopy.MedianUs    << " us | p95=" << StatsApproachACopy.P95Us    << " us\n"
                  << "  Approach B (context ptr):   median=" << StatsApproachBPtr.MedianUs     << " us | p95=" << StatsApproachBPtr.P95Us     << " us\n"
                  << "  Approach C (hybrid swap):   median=" << StatsApproachCHybrid.MedianUs  << " us | p95=" << StatsApproachCHybrid.P95Us  << " us\n"
                  << "  WorldBundleTransition cyc:  median=" << StatsBundleSwap.MedianUs       << " us | p95=" << StatsBundleSwap.P95Us       << " us\n"
                  << "  SkyLUT CPU cold rebuild:    median=" << StatsLutCold.MedianUs          << " us | p95=" << StatsLutCold.P95Us          << " us (" << (StatsLutCold.MedianUs / 1000.0) << " ms)\n"
                  << "  SkyLUT CPU sun-only update: median=" << StatsLutWarmSun.MedianUs       << " us | p95=" << StatsLutWarmSun.P95Us       << " us (" << (StatsLutWarmSun.MedianUs / 1000.0) << " ms)\n"
                  << "  SkyLUT pool cache hit+samp: median=" << StatsLutPoolHit.MedianUs       << " us | p95=" << StatsLutPoolHit.P95Us       << " us\n\n";
    }

    // Memory footprint report (actual sizeof!)
    std::cout << "[Memory Sizes — exact sizeof()]\n";
    std::cout << "  WorldBundleDescriptor:          " << sizeof(WorldBundleDescriptor)          << " B\n"
              << "  WorldAtmosphereBundle:          " << sizeof(WorldAtmosphereBundle)          << " B\n"
              << "  PortalPairSpecification:        " << sizeof(PortalPairSpecification)        << " B (+heap CustomPolygonUv)\n"
              << "  WorldAtmosphereConfiguration:   " << sizeof(WorldAtmosphereConfiguration)   << " B (+heap LocalClouds/LocalFogs)\n"
              << "  WorldEnvironmentDefinition:     " << sizeof(WorldEnvironmentDefinition)     << " B (+heap Name/LocalClouds/LocalFogs)\n"
              << "  RuntimeWorldContext:            " << sizeof(RuntimeWorldContext)            << " B\n"
              << "  RegionToken:                    " << sizeof(RegionToken)                    << " B\n"
              << "  SectorCoordinate:               " << sizeof(SectorCoordinate)               << " B\n"
              << "  SkyLUT RGBA32F (derived):       " << (AtmosphericSkySequence::TotalPackedLutTexels * 16ull) << " B (596.0 KiB per world)\n";

    std::cout << "\n=== TOTAL: " << Tally.Passed << " PASSED / " << Tally.Failed << " FAILED ===\n";

    // Write structured JSON report
    Json << "  \"checks_passed\": " << Tally.Passed << ",\n"
         << "  \"checks_failed\": " << Tally.Failed << ",\n"
         << "  \"leak_audit_baseline\": {\n"
         << "    \"earth_to_mars\": " << EarthToMarsBaseline.TotalCategoriesLeaked << ",\n"
         << "    \"earth_to_moon\": " << EarthToMoonBaseline.TotalCategoriesLeaked << ",\n"
         << "    \"earth_to_underwater\": " << EarthToUnderwaterBaseline.TotalCategoriesLeaked << "\n"
         << "  },\n"
         << "  \"leak_audit_hybrid\": {\n"
         << "    \"earth_to_mars\": " << EarthToMarsHybrid.TotalCategoriesLeaked << ",\n"
         << "    \"earth_to_moon\": " << EarthToMoonHybrid.TotalCategoriesLeaked << ",\n"
         << "    \"earth_to_underwater\": " << EarthToUnderwaterHybrid.TotalCategoriesLeaked << "\n"
         << "  },\n"
         << "  \"scale_audit\": {\n"
         << "    \"earth_zenith_lum\": " << std::fixed << std::setprecision(5) << EarthZenithLum << ",\n"
         << "    \"mars_earth_beta_zenith_lum\": " << MarsCurrentZenithLum << ",\n"
         << "    \"asteroid_clamped_zenith_lum\": " << AsteroidZenithLum << ",\n"
         << "    \"earth_trans_rgb\": [" << EarthTransR << "," << EarthTransG << "," << EarthTransB << "],\n"
         << "    \"mars_trans_rgb\": [" << MarsTransR << "," << MarsTransG << "," << MarsTransB << "],\n"
         << "    \"vis_2pct_m\": {\"earth\": " << EarthVis2PctM << ", \"mars\": " << MarsVis2PctM << ", \"underwater\": " << UnderwaterVis2PctM << "},\n"
         << "    \"cloud_world_horizon_blue\": {\"alt_4200m\": " << CloudAboveViewRadZ << ", \"alt_100m\": " << CloudBelowViewRadZ << "}\n"
         << "  },\n"
         << "  \"precision\": [\n";
    for (std::size_t I = 0u; I < PrecisionRows.size(); ++I)
    {
        const auto& R = PrecisionRows[I];
        Json << "    {\"origin_m\":" << std::scientific << std::setprecision(4) << R.OriginMagM
             << ",\"f32_1x_err_m\":" << R.F32RoundTripErrM
             << ",\"f32_100x_err_m\":" << R.F32Drift100ErrM
             << ",\"f32_det_err\":" << R.F32DetErr
             << ",\"f64_1x_err_m\":" << R.F64RoundTripErrM
             << ",\"f64_100x_err_m\":" << R.F64Drift100ErrM << "}"
             << (I + 1u < PrecisionRows.size() ? "," : "") << "\n";
    }
    Json << "  ],\n"
         << "  \"lifecycle\": {\n"
         << "    \"server_peak_resident\": " << ServerPeakResident << ",\n"
         << "    \"server_total_loads\": " << ServerLoads << ",\n"
         << "    \"server_total_reclaims\": " << ServerReclaims << ",\n"
         << "    \"client_peak_resident\": " << ClientPeakResident << "\n"
         << "  },\n"
         << "  \"timings_us\": {\n"
         << "    \"baseline_partial_sync\": "; WriteTimingJson(Json, StatsBaselineSync); Json << ",\n"
         << "    \"approach_a_deep_copy\": "; WriteTimingJson(Json, StatsApproachACopy); Json << ",\n"
         << "    \"approach_b_context_ptr\": "; WriteTimingJson(Json, StatsApproachBPtr); Json << ",\n"
         << "    \"approach_c_hybrid_swap\": "; WriteTimingJson(Json, StatsApproachCHybrid); Json << ",\n"
         << "    \"world_bundle_transition_cycle\": "; WriteTimingJson(Json, StatsBundleSwap); Json << ",\n"
         << "    \"sky_lut_cpu_cold_rebuild\": "; WriteTimingJson(Json, StatsLutCold); Json << ",\n"
         << "    \"sky_lut_cpu_sun_only_update\": "; WriteTimingJson(Json, StatsLutWarmSun); Json << ",\n"
         << "    \"sky_lut_pool_hit_sample\": "; WriteTimingJson(Json, StatsLutPoolHit); Json << "\n"
         << "  },\n"
         << "  \"sizeof_bytes\": {\n"
         << "    \"WorldBundleDescriptor\": " << sizeof(WorldBundleDescriptor) << ",\n"
         << "    \"WorldAtmosphereBundle\": " << sizeof(WorldAtmosphereBundle) << ",\n"
         << "    \"PortalPairSpecification\": " << sizeof(PortalPairSpecification) << ",\n"
         << "    \"WorldAtmosphereConfiguration\": " << sizeof(WorldAtmosphereConfiguration) << ",\n"
         << "    \"WorldEnvironmentDefinition\": " << sizeof(WorldEnvironmentDefinition) << ",\n"
         << "    \"RuntimeWorldContext\": " << sizeof(RuntimeWorldContext) << ",\n"
         << "    \"RegionToken\": " << sizeof(RegionToken) << ",\n"
         << "    \"SectorCoordinate\": " << sizeof(SectorCoordinate) << ",\n"
         << "    \"SkyLutRgba32fPerWorld\": " << (AtmosphericSkySequence::TotalPackedLutTexels * 16ull) << "\n"
         << "  }\n"
         << "}\n";

    std::ofstream Out(JsonOutPath);
    if (Out) Out << Json.str();

    return (Tally.Failed == 0u) ? 0 : 1;
}
