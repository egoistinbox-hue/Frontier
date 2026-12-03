/*============================================================================================================================================
                                                          VEHICLEPLUMESPACE.H
============================================================================================================================================*/
// Native C++20 + Vulkan 1.2 1:1 mirror of Experimental/VehicleHmiPrototype's tyre smoke & fire plume system
// (PlumeSpace.js + PlumeSourceProjection.js + PlumeAdvection/Vorticity/Pressure/March.wgsl):
//   - Native Frontier Z-Up dual toroidal lattices (coarse 2h velocity/pressure/vorticity/light + fine h thermo)
//   - Zero-copy toroidal relabelling (O(1) infinite world-space tracking as the vehicle drifts & turns)
//   - Pre-allocated fixed Vulkan descriptor sets (ZERO per-frame descriptor allocations -> never exhausts GPU budget)
//   - 32^3 periodic Value+Worley sub-cell detail noise with edge erosion
//   - Half-resolution coverage-clipped raymarch with exact G-Buffer opaque depth occlusion & bilinear composite
//   - Automatic dynamic GI fire lighting ('TFIR') and 0.000 ms idle cost when quiet past FadeCeiling (12 s)

#pragma once

#include <array>
#include <cstdint>
#include <filesystem>
#include <span>
#include <vector>

#include "Engine/GeometricRaster/GlobalIllumination/TieredWorldRenderSequence.h"
#include "Engine/GeometricRaster/Visibility/DepthPyramidSequence.h"
#include "Engine/Mathematics/AxisCoordinates.h"
#include "Engine/Mathematics/LinearColors.h"

#if !defined(FRONTIER_PLUME_HAS_VULKAN)
#if __has_include(<volk.h>)
#define FRONTIER_PLUME_HAS_VULKAN 1
#else
#define FRONTIER_PLUME_HAS_VULKAN 0
#endif
#endif

#if FRONTIER_PLUME_HAS_VULKAN
#include "Engine/GeometricRaster/VulkanInterchange.h"
#endif

namespace Frontier::SimulationSpace::Fluid
{

enum class VehiclePlumeGrade : uint8_t
{
    Low    = 0u, //  64 x  64 x 20 @ 0.40 m,  8 sweeps, 32 samples (~1.5 MB VRAM)
    Medium = 1u, //  96 x  96 x 24 @ 0.30 m, 12 sweeps, 40 samples (~5.2 MB VRAM, default)
    High   = 2u, // 128 x 128 x 32 @ 0.25 m, 16 sweeps, 48 samples (~12.4 MB VRAM)
    Ultra  = 3u, // 160 x 160 x 48 @ 0.20 m, 20 sweeps, 64 samples (~29.0 MB VRAM)
};

struct VehiclePlumeGradeSpec
{
    std::array<uint32_t, 3u> ThermoExtent   { 96u, 96u, 24u };
    float                    CellExtentM    = 0.30f;
    uint32_t                 PressureSweeps = 12u;
    uint32_t                 MarchSamples   = 40u;
};

struct VehiclePlumeSettings
{
    bool              Enabled          = true;
    VehiclePlumeGrade Grade            = VehiclePlumeGrade::Medium;
    float             EmissionRate     = 1.0f;
    float             DensityYield     = 1.2f;
    float             HeatYield        = 1.0f;
    float             SootYield        = 1.0f;
    float             Buoyancy         = 2.4f;
    float             Extinction       = 3.6f;
    float             Albedo           = 0.88f;
    float             FireIntensity    = 1.0f;
    float             SootAlbedo       = 0.05f;
    float             Vorticity        = 3.0f;
    float             Turbulence       = 0.60f;
    float             TurbulenceScale  = 3.7f;
    float             Dissipation      = 0.10f;
    float             Cooling          = 0.55f;
    float             FlameDecay       = 4.0f;
    float             WindSpeedMps     = 0.8f;
    float             WindDirectionDeg = 30.0f;
    float             MultiScatter     = 0.75f;
    float             Anisotropy       = 0.38f;
    float             AmbientScale     = 1.0f;
    float             FireLightScale   = 1.0f;
    float             DetailStrength   = 0.70f;
    float             DetailScale      = 2.2f;
    float             FlameCoreKelvin  = 1800.0f;
    float             FlameTipKelvin   = 1150.0f;
    bool              EnableGiFireLights = true;
};

struct VehiclePlumeWheelTelemetry
{
    bool                 InContact           = false;
    bool                 Shredded            = false;
    bool                 Burst               = false;
    bool                 Ignited             = false;
    float                SlidingPowerWatts   = 0.0f;   // |Fx*Vsx| + |Fy*Vsy| [W]
    float                SlipSpeedMps        = 0.0f;   // [m/s]
    float                SurfaceTemperatureK = 293.15f;// [K]
    float                CombustionPowerW    = 0.0f;   // [W]
    float                RadiusMeters        = 0.34f;  // [m]
    float                SurfaceSpeedMps     = 0.0f;   // Wheel.Spin * Wheel.Radius [m/s]
    Mathematics::Axis3D  ContactPointZUp     {};       // [m] Frontier Z-Up
    Mathematics::Axis3D  HubPositionZUp      {};       // [m] Frontier Z-Up
    Mathematics::Axis3D  ContactVelocityZUp  {};       // [m/s] Frontier Z-Up
    Mathematics::Axis3D  LongitudinalZUp     { 1.0f, 0.0f, 0.0f }; // Unit wheel heading in Z-Up
};

struct VehiclePlumeFrameInput
{
    Mathematics::Axis3D                        VehiclePositionZUp    {};
    Mathematics::Axis3D                        VehicleVelocityZUp    {};
    float                                      VehicleYawRadiansZUp  = 0.0f;
    float                                      VehicleYawRateRadS    = 0.0f;
    Mathematics::Axis3D                        VehicleHalfExtentsM   { 2.25f, 0.96f, 0.58f };
    Mathematics::Axis3D                        SunDirectionZUp       { 0.42f, -0.35f, 0.84f };
    Mathematics::LinearRGB                     SunIlluminance        { 3.2f, 3.05f, 2.85f };
    float                                      DisplayExposure       = 1.05f;
    std::array<VehiclePlumeWheelTelemetry, 4u> Wheels                {};
};

// Matches VehiclePlumeCommon.slang VehiclePlumeRecord (320 bytes, 20 x 16B)
struct alignas(16) VehiclePlumeUniformRecord
{
    std::array<int32_t, 4u>  VelocityOrigin      { 0, 0, 0, 0 };
    std::array<int32_t, 4u>  PriorVelocityOrigin { 1 << 24, 1 << 24, 0, 0 };
    std::array<uint32_t, 4u> VelocityExtent      { 48u, 48u, 12u, 0u };
    std::array<uint32_t, 4u> ThermoExtent        { 96u, 96u, 24u, 0u };
    std::array<float, 4u>    Lattice             { 0.30f, 0.60f, -0.5f, 1.0f / 60.0f };
    std::array<float, 4u>    Forces              { 2.4f, 0.12f, 3.0f, 0.60f };
    std::array<float, 4u>    Retention           { 1.0f, 1.0f, 1.0f, 1.0f };
    std::array<float, 4u>    Wind                { 0.69f, 0.40f, 0.0f, 0.0f };
    std::array<float, 4u>    SourceMinimum       { 0.0f, 0.0f, 0.0f, 1.0f / 60.0f };
    std::array<float, 4u>    SourceMaximum       { 0.0f, 0.0f, 0.0f, 80.0f };
    std::array<float, 4u>    Optical             { 3.6f, 0.88f, 10.8f, 40.0f };
    std::array<float, 4u>    Sun                 { 0.42f, -0.35f, 0.84f, 0.05f };
    std::array<float, 4u>    Combustion          { 2.4f, 25.0f, 1.0f, 0.0f };
    std::array<float, 4u>    Scattering          { 0.75f, 0.38f, 1.0f, 1.0f };
    std::array<float, 4u>    Detail              { 0.70f, 2.2f, 3.7f, 0.0f };
    std::array<float, 4u>    Flame               { 1800.0f, 1150.0f, 30.0f, 0.0f };
    std::array<float, 4u>    VehicleCenterYaw    { 0.0f, 0.0f, 0.72f, 0.0f };
    std::array<float, 4u>    VehicleHalfExtents  { 2.25f, 0.96f, 0.58f, 1.0f };
    std::array<float, 4u>    VehicleVelocity     { 0.0f, 0.0f, 0.0f, 0.0f };
    std::array<float, 4u>    SunRadianceExposure { 3.2f, 3.05f, 2.85f, 1.05f };
};
static_assert(sizeof(VehiclePlumeUniformRecord) == 320u, "VehiclePlumeUniformRecord must be 320 bytes");

// Matches VehiclePlumeCommon.slang VehiclePlumeSource (48 bytes)
struct alignas(16) VehiclePlumeSourceRecord
{
    std::array<float, 4u> PositionRadius { 0.0f, 0.0f, 0.0f, 0.25f };
    std::array<float, 4u> Velocity       { 0.0f, 0.0f, 0.0f, 0.0f };
    std::array<float, 4u> Rates          { 0.0f, 0.0f, 0.0f, 0.0f }; // smoke, heat, flame, soot
};
static_assert(sizeof(VehiclePlumeSourceRecord) == 48u, "VehiclePlumeSourceRecord must be 48 bytes");

// Matches VehiclePlumeCommon.slang VehiclePlumeFireLights (144 bytes)
struct alignas(16) VehiclePlumeFireLightRecord
{
    std::array<uint32_t, 4u>             Count          { 0u, 0u, 0u, 0u };
    std::array<std::array<float, 4u>, 4u> PositionRadius {};
    std::array<std::array<float, 4u>, 4u> Radiance       {};
};
static_assert(sizeof(VehiclePlumeFireLightRecord) == 144u, "VehiclePlumeFireLightRecord must be 144 bytes");

// Matches VehiclePlumeMarch.slang VehiclePlumeCameraRecord (112 bytes)
struct alignas(16) VehiclePlumeCameraRecord
{
    std::array<float, 4u>    CamOriginTanX   { 0.0f, 0.0f, 0.0f, 1.0f };
    std::array<float, 4u>    CamRightTanY    { 1.0f, 0.0f, 0.0f, 1.0f };
    std::array<float, 4u>    CamUpNearZ      { 0.0f, 0.0f, 1.0f, 0.1f };
    std::array<float, 4u>    CamForwardFarZ  { 0.0f, 1.0f, 0.0f, 500.0f };
    std::array<float, 4u>    SkyAmbientPad   { 0.35f, 0.45f, 0.62f, 0.0f };
    std::array<uint32_t, 4u> ExtentsAndFrame { 1280u, 720u, 640u, 360u };
    std::array<uint32_t, 4u> FrameAndScale   { 0u, 2u, 0u, 0u };
};
static_assert(sizeof(VehiclePlumeCameraRecord) == 112u, "VehiclePlumeCameraRecord must be 112 bytes");

struct VehiclePlumeBurst
{
    Mathematics::Axis3D PositionZUp {};
    float               RadiusM     = 0.35f;
    Mathematics::Axis3D VelocityZUp {};
    float               SmokeRate   = 0.0f;
    float               HeatRate    = 0.0f;
    float               FlameRate   = 0.0f;
    float               SootRate    = 0.0f;
    float               DurationSec = 0.25f;
    float               RemainingSec = 0.25f;
};

struct VehiclePlumeFireLight
{
    Mathematics::Axis3D PositionZUp {};
    float               RadiusM     = 0.40f;
    std::array<float, 3u> Radiance  { 0.0f, 0.0f, 0.0f };
};

struct VehiclePlumeTelemetry
{
    bool                    Resident          = false;
    bool                    GpuLiveReady      = false;
    uint32_t                ActiveSourceCount = 0u;
    uint32_t                ActiveTyres       = 0u;
    uint32_t                ActiveFireLights  = 0u;
    uint64_t                StepsTaken        = 0ull;
    uint64_t                WindowRelocations = 0ull;
    std::array<int32_t, 2u> CoarseOriginXY    { 0, 0 };
    uint64_t                EstimatedVramBytes = 0ull;
    float                   QuietSeconds      = 0.0f;
};

[[nodiscard]] VehiclePlumeGradeSpec QueryVehiclePlumeGradeSpec(VehiclePlumeGrade grade) noexcept;

// Generates the 32^3 periodic RGBA8 Value+Worley sub-cell detail noise volume (exact PlumeSpace.js port)
void BuildVehiclePlumeDetailNoise32(std::vector<uint8_t>& outRgba8);

class VehiclePlumeSpace
{
public:
    static constexpr uint32_t kSourceCapacity  = 24u;
    static constexpr uint32_t kFireLightLimit  = 4u;
    static constexpr uint32_t kDetailExtent    = 32u;
    static constexpr uint32_t kFireLightRigTag = 0x54464952u; // 'TFIR'
    static constexpr float    kStepSeconds     = 1.0f / 60.0f;
    static constexpr float    kStepCeiling     = 1.0f / 30.0f;
    static constexpr float    kFadeCeiling     = 12.0f;
    static constexpr float    kFloorHeight     = -0.5f;
    static constexpr float    kFlameScale      = 80.0f;
    static constexpr int32_t  kRestartOrigin   = 1 << 24;

    VehiclePlumeSpace() = default;
    ~VehiclePlumeSpace() noexcept { Teardown(); }

    VehiclePlumeSpace(const VehiclePlumeSpace&) = delete;
    VehiclePlumeSpace& operator=(const VehiclePlumeSpace&) = delete;

    void Configure(const VehiclePlumeSettings& settings) noexcept;

#if FRONTIER_PLUME_HAS_VULKAN
    [[nodiscard]] bool InitializeVulkan(
        GeometricRaster::VulkanInterchange* interchange,
        const std::filesystem::path&        shaderDir,
        const VehiclePlumeSettings&         settings = {});
#endif

    void Teardown() noexcept;
    void ResetPlume() noexcept;

    void QueueBurst(const VehiclePlumeBurst& burst) noexcept;

    // Projects vehicle tyre/fire telemetry into sources & fire lights, updates toroidal window,
    // synchronizes dynamic GI fire lights into optional WorldSceneSpecification, and dispatches
    // at most one 60 Hz GPU transport step when resident (0.000 ms when quiet past FadeCeiling).
    void StepFromVehicle(
        const VehiclePlumeFrameInput&             frame,
        float                                     deltaTimeSeconds,
        GeometricRaster::WorldSceneSpecification* optionalScene = nullptr) noexcept;

    void ClearGiFireLights(GeometricRaster::WorldSceneSpecification& scene) const noexcept;

#if FRONTIER_PLUME_HAS_VULKAN
    // Half-resolution coverage-clipped PlumeMarch + full-resolution bilinear composite with tarmac shadows.
    // Returns VK_NULL_HANDLE when !Resident or GPU unavailable (caller simply presents worldDisplayView directly!).
    [[nodiscard]] VkImageView RenderAndCompositeViewport(
        VkImageView                                    worldDisplayView,
        VkImageView                                    optionalGBufPosMatView,
        uint32_t                                       widthPx,
        uint32_t                                       heightPx,
        uint32_t                                       frameIndex,
        const GeometricRaster::PerspectiveCameraBasis& camera,
        const Mathematics::LinearRGB&                  skyAmbientRadiance) noexcept;
#endif

    [[nodiscard]] bool QueryResident() const noexcept { return Resident_; }
    [[nodiscard]] bool QueryGpuReady() const noexcept { return GpuReady_; }
    [[nodiscard]] const VehiclePlumeTelemetry& InspectTelemetry() const noexcept { return Telemetry_; }
    [[nodiscard]] const VehiclePlumeUniformRecord& InspectLastUniformRecord() const noexcept { return LastRecord_; }
    [[nodiscard]] std::span<const VehiclePlumeSourceRecord> InspectActiveSources() const noexcept
    {
        return std::span<const VehiclePlumeSourceRecord>(Sources_.data(), ActiveSourceCount_);
    }
    [[nodiscard]] std::span<const VehiclePlumeFireLight> InspectActiveFireLights() const noexcept
    {
        return std::span<const VehiclePlumeFireLight>(FireLights_.data(), FireLights_.size());
    }

private:
    struct WheelOnsetState
    {
        float RequestSeconds = 0.0f;
        float QuietSeconds   = 0.0f;
        bool  Active         = false;
    };

    bool AdvanceOnset(WheelOnsetState& onset, float powerW, float slipSpeedMps, bool inContact, float dt) noexcept;
    void ProjectSources(const VehiclePlumeFrameInput& frame, float dt) noexcept;
    void RecentreWindow(const Mathematics::Axis3D& focusZUp, bool force) noexcept;
    void EncodeUniformRecord(float stepDt, float frameDt, const VehiclePlumeFrameInput& frame) noexcept;
    void SyncGiFireLights(GeometricRaster::WorldSceneSpecification& scene) const noexcept;

    VehiclePlumeSettings  Settings_    {};
    VehiclePlumeGradeSpec GradeSpec_   {};
    std::array<uint32_t, 3u> VelocityExtent_ { 48u, 48u, 12u };
    std::array<uint32_t, 3u> ThermoExtent_   { 96u, 96u, 24u };
    float                 CoarseEdgeM_ = 0.60f;

    bool  GpuReady_        = false;
    bool  Resident_        = false;
    bool  StepPending_     = false;
    uint32_t StateParity_  = 0u;
    float Accumulator_     = 0.0f;
    float QuietSeconds_    = 0.0f;
    float QuietPrior_      = 0.0f;
    float ElapsedSeconds_  = 0.0f;
    int32_t StepOrdinal_   = 0;

    std::array<int32_t, 2u> OriginXY_      { 0, 0 };
    std::array<int32_t, 2u> PriorOriginXY_ { kRestartOrigin, kRestartOrigin };

    std::array<WheelOnsetState, 4u>                   WheelOnsets_       {};
    std::array<bool, 4u>                              PrevBurstState_    { false, false, false, false };
    std::array<VehiclePlumeSourceRecord, kSourceCapacity> Sources_       {};
    uint32_t                                          ActiveSourceCount_ = 0u;
    std::vector<VehiclePlumeBurst>                    Bursts_            {};
    std::vector<VehiclePlumeFireLight>                FireLights_        {};

    VehiclePlumeUniformRecord   LastRecord_     {};
    VehiclePlumeFireLightRecord LastFireLights_ {};
    VehiclePlumeTelemetry       Telemetry_      {};

#if FRONTIER_PLUME_HAS_VULKAN
    struct ComputeUnit
    {
        VkShaderModule        Module     = VK_NULL_HANDLE;
        VkPipelineLayout      PipeLayout = VK_NULL_HANDLE;
        VkPipeline            Pipeline   = VK_NULL_HANDLE;
    };

    struct PendingCmd
    {
        VkCommandBuffer CmdBuffer      = VK_NULL_HANDLE;
        uint64_t        TimelineSignal = 0ull;
    };

    bool BuildComputePipelines(const std::filesystem::path& shaderDir);
    bool AllocateLatticesAndStaticSets();
    bool EnsureViewportTargets(uint32_t widthPx, uint32_t heightPx);
    void ReleaseViewportTargets() noexcept;
    void ReleaseVulkanResources() noexcept;
    void DispatchTransportStepGpu() noexcept;
    void DestroyUnit(ComputeUnit& u) noexcept;

    GeometricRaster::VulkanInterchange* Interchange_ = nullptr;
    VkDescriptorPool                    StaticDescPool_ = VK_NULL_HANDLE;
    VkSampler                           LatticeSampler_ = VK_NULL_HANDLE; // REPEAT XY, CLAMP Z
    VkSampler                           DetailSampler_  = VK_NULL_HANDLE; // REPEAT XYZ
    VkSampler                           LinearClampSampler_ = VK_NULL_HANDLE;

    VkDescriptorSetLayout LayoutAdvection_  = VK_NULL_HANDLE;
    VkDescriptorSetLayout LayoutVorticity_  = VK_NULL_HANDLE;
    VkDescriptorSetLayout LayoutPressure_   = VK_NULL_HANDLE;
    VkDescriptorSetLayout LayoutMarch_      = VK_NULL_HANDLE;
    VkDescriptorSetLayout LayoutComposite_  = VK_NULL_HANDLE;

    ComputeUnit PipeAdvectVelocity_ {};
    ComputeUnit PipeAdvectThermo_   {};
    ComputeUnit PipeSunLight_       {};
    ComputeUnit PipeCurl_           {};
    ComputeUnit PipeConfine_        {};
    ComputeUnit PipeDivergence_     {};
    ComputeUnit PipeRelaxPressure_  {};
    ComputeUnit PipeProjectVelocity_{};
    ComputeUnit PipeMarch_          {};
    ComputeUnit PipeComposite_      {};

    // Persistent dual toroidal lattices + detail noise (~5.2 MB on Medium)
    std::array<GeometricRaster::DeviceImageResource, 2u> ImgVelocity_ {};
    std::array<GeometricRaster::DeviceImageResource, 2u> ImgThermo_   {};
    GeometricRaster::DeviceImageResource                 ImgLight_    {};
    GeometricRaster::DeviceImageResource                 ImgDetail_   {};
    GeometricRaster::DeviceImageResource                 ImgDummyPos_ {}; // 1x1 RGBA32F fallback

    GeometricRaster::DeviceBufferResource BufCurl_       {};
    GeometricRaster::DeviceBufferResource BufDivergence_ {};
    std::array<GeometricRaster::DeviceBufferResource, 2u> BufPressure_ {};

    GeometricRaster::DeviceBufferResource BufPlumeUbo_     {};
    GeometricRaster::DeviceBufferResource BufFireLightUbo_ {};
    GeometricRaster::DeviceBufferResource BufSources_      {};
    GeometricRaster::DeviceBufferResource BufCoverage_     {};
    GeometricRaster::DeviceBufferResource BufCoverageReset_{};

    // Static pre-allocated descriptor sets (ZERO runtime allocations!)
    std::array<VkDescriptorSet, 2u>                 SetsAdvectVelocity_ {};
    std::array<VkDescriptorSet, 2u>                 SetsAdvectThermo_   {};
    std::array<VkDescriptorSet, 2u>                 SetsLight_          {};
    std::array<VkDescriptorSet, 2u>                 SetsVorticity_      {};
    std::array<std::array<VkDescriptorSet, 2u>, 2u> SetsPressure_       {};

    // 2-slot ping-pong viewport render & composite targets (prevents racing with SwapchainPresenter!)
    static constexpr uint32_t kViewportSlots = 2u;
    uint32_t ViewportW_ = 0u;
    uint32_t ViewportH_ = 0u;
    uint32_t TraceW_    = 0u;
    uint32_t TraceH_    = 0u;
    uint32_t ActiveViewportSlot_ = 0u;

    std::array<GeometricRaster::DeviceImageResource, kViewportSlots>  ImgMarch_           {};
    std::array<GeometricRaster::DeviceImageResource, kViewportSlots>  ImgCompositeOut_    {};
    std::array<bool, kViewportSlots>                                  CompositeLayoutInit_{ false, false };
    std::array<GeometricRaster::DeviceBufferResource, kViewportSlots> BufCameraUbo_       {};
    std::array<VkDescriptorSet, kViewportSlots>                       SetsMarch_          {};
    std::array<VkDescriptorSet, kViewportSlots>                       SetsComposite_      {};

    PendingCmd                                    InitCmd_     {};
    PendingCmd                                    LastStepCmd_ {};
    std::array<PendingCmd, kViewportSlots>        ViewportCmd_ {};
#endif
};

} // namespace Frontier::SimulationSpace::Fluid
