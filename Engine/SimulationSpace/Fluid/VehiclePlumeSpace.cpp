/*============================================================================================================================================
                                                         VEHICLEPLUMESPACE.CPP
============================================================================================================================================*/
// Native C++20 + Vulkan 1.2 1:1 mirror of Experimental/VehicleHmiPrototype PlumeSpace.js + PlumeSourceProjection.js.

#include "Engine/SimulationSpace/Fluid/VehiclePlumeSpace.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

namespace Frontier::SimulationSpace::Fluid
{
namespace
{

// Exact SmokeSpecification & PlumeSourceProjection.js constants
constexpr float kSourcePowerOnset      = 200.0f;    // [W]
constexpr float kSourceReleaseRatio    = 0.60f;     // [-]
constexpr float kSourceOnsetSeconds    = 0.05f;     // [s]
constexpr float kSourceReleaseSeconds  = 0.08f;     // [s]
constexpr float kSourcePowerFull       = 18000.0f;  // [W]
constexpr float kMinimumSlipSpeed      = 0.35f;     // [m/s]
constexpr float kDensityRate           = 18.0f;     // [1/s]
constexpr float kCarrierVelocityShare  = 0.15f;     // [-]
constexpr float kSmokeHeatRate         = 0.04f;     // [K/s]
constexpr float kFireHeatPowerScale    = 0.001f;    // [K/J]
constexpr float kPatchRadius           = 0.16f;     // [m]

constexpr float kWarmBaseK             = 333.15f;   // [K]
constexpr float kWarmSpanK             = 190.0f;    // [K]
constexpr float kFlingShare            = 0.35f;     // [-]
constexpr float kFlingCeilingMps       = 9.0f;      // [m/s]
constexpr float kArchShare             = 0.35f;     // [-]
constexpr float kFireLightGain         = 0.00042f;  // [lx*m^2/W]
constexpr float kFlameSidewallReachM   = 0.24f;     // [m]
constexpr float kFlameRiseMps          = 2.6f;      // [m/s]
constexpr std::array<float, 3u> kFireColour { 1.0f, 0.46f, 0.14f };

constexpr float kPiFloat               = 3.14159265358979323846f;
constexpr float kDegToRad              = kPiFloat / 180.0f;

constexpr std::array<int32_t, 8u> kCoverageResetData {
    0x7FFFFFFF, 0x7FFFFFFF, 0x7FFFFFFF, 0,
   -0x7FFFFFFF, -0x7FFFFFFF, -0x7FFFFFFF, 0
};

inline float Dot3(const Mathematics::Axis3D& a, const Mathematics::Axis3D& b) noexcept
{
    return a.X * b.X + a.Y * b.Y + a.Z * b.Z;
}

inline Mathematics::Axis3D NormalizeSafe3(const Mathematics::Axis3D& v, const Mathematics::Axis3D& fallback) noexcept
{
    const float lenSq = v.X * v.X + v.Y * v.Y + v.Z * v.Z;
    if (lenSq <= 1.0e-10f) return fallback;
    const float inv = 1.0f / std::sqrt(lenSq);
    return { v.X * inv, v.Y * inv, v.Z * inv };
}

inline float HashPeriodic(int32_t x, int32_t y, int32_t z, int32_t period, uint32_t seed) noexcept
{
    const uint32_t wx = static_cast<uint32_t>(((x % period) + period) % period);
    const uint32_t wy = static_cast<uint32_t>(((y % period) + period) % period);
    const uint32_t wz = static_cast<uint32_t>(((z % period) + period) % period);
    uint32_t word = (wx * 73856093u) ^ (wy * 19349663u) ^ (wz * 83492791u) ^ (seed * 2654435761u);
    word = (word ^ (word >> 15u)) * 0x2C1B3C6Du;
    word = (word ^ (word >> 12u)) * 0x297A2D39u;
    return static_cast<float>(word ^ (word >> 15u)) / 4294967296.0f;
}

inline float SmoothUnit(float t) noexcept
{
    return t * t * (3.0f - 2.0f * t);
}

float SamplePeriodicValue(int32_t x, int32_t y, int32_t z, int32_t edge, int32_t period, uint32_t seed) noexcept
{
    const float scale = static_cast<float>(period) / static_cast<float>(edge);
    const float u = static_cast<float>(x) * scale;
    const float v = static_cast<float>(y) * scale;
    const float w = static_cast<float>(z) * scale;
    const int32_t i = static_cast<int32_t>(std::floor(u));
    const int32_t j = static_cast<int32_t>(std::floor(v));
    const int32_t k = static_cast<int32_t>(std::floor(w));
    const float a = SmoothUnit(u - static_cast<float>(i));
    const float b = SmoothUnit(v - static_cast<float>(j));
    const float c = SmoothUnit(w - static_cast<float>(k));
    float sum = 0.0f;
    for (int32_t corner = 0; corner < 8; ++corner)
    {
        const int32_t dx = corner & 1;
        const int32_t dy = (corner >> 1) & 1;
        const int32_t dz = (corner >> 2) & 1;
        sum += HashPeriodic(i + dx, j + dy, k + dz, period, seed)
             * (dx ? a : (1.0f - a))
             * (dy ? b : (1.0f - b))
             * (dz ? c : (1.0f - c));
    }
    return sum;
}

float SamplePeriodicWorley(int32_t x, int32_t y, int32_t z, int32_t edge, int32_t period, uint32_t seed) noexcept
{
    const float scale = static_cast<float>(period) / static_cast<float>(edge);
    const float u = static_cast<float>(x) * scale;
    const float v = static_cast<float>(y) * scale;
    const float w = static_cast<float>(z) * scale;
    const int32_t i = static_cast<int32_t>(std::floor(u));
    const int32_t j = static_cast<int32_t>(std::floor(v));
    const int32_t k = static_cast<int32_t>(std::floor(w));
    float nearest = 9.0f;
    for (int32_t dz = -1; dz <= 1; ++dz)
    {
        for (int32_t dy = -1; dy <= 1; ++dy)
        {
            for (int32_t dx = -1; dx <= 1; ++dx)
            {
                const int32_t cx = i + dx;
                const int32_t cy = j + dy;
                const int32_t cz = k + dz;
                const float px = static_cast<float>(cx) + HashPeriodic(cx, cy, cz, period, seed);
                const float py = static_cast<float>(cy) + HashPeriodic(cx, cy, cz, period, seed + 1u);
                const float pz = static_cast<float>(cz) + HashPeriodic(cx, cy, cz, period, seed + 2u);
                const float distSq = (px - u) * (px - u) + (py - v) * (py - v) + (pz - w) * (pz - w);
                if (distSq < nearest) nearest = distSq;
            }
        }
    }
    return std::max(0.0f, 1.0f - std::sqrt(nearest));
}

} // namespace

VehiclePlumeGradeSpec QueryVehiclePlumeGradeSpec(VehiclePlumeGrade grade) noexcept
{
    switch (grade)
    {
    case VehiclePlumeGrade::Low:    return { {  64u,  64u, 20u }, 0.40f,  8u, 32u };
    case VehiclePlumeGrade::High:   return { { 128u, 128u, 32u }, 0.25f, 16u, 48u };
    case VehiclePlumeGrade::Ultra:  return { { 160u, 160u, 48u }, 0.20f, 20u, 64u };
    case VehiclePlumeGrade::Medium:
    default:                        return { {  96u,  96u, 24u }, 0.30f, 12u, 40u };
    }
}

void BuildVehiclePlumeDetailNoise32(std::vector<uint8_t>& outRgba8)
{
    constexpr int32_t kEdge = static_cast<int32_t>(VehiclePlumeSpace::kDetailExtent);
    outRgba8.resize(static_cast<size_t>(kEdge * kEdge * kEdge * 4));
    for (int32_t z = 0; z < kEdge; ++z)
    {
        for (int32_t y = 0; y < kEdge; ++y)
        {
            for (int32_t x = 0; x < kEdge; ++x)
            {
                const size_t offset = static_cast<size_t>(((z * kEdge + y) * kEdge + x) * 4);
                const float billow = SamplePeriodicWorley(x, y, z, kEdge, 4, 11u);
                const float c0 = 0.55f * SamplePeriodicValue(x, y, z, kEdge, 4, 1u) + 0.45f * billow;
                const float c1 = 0.60f * SamplePeriodicValue(x, y, z, kEdge, 8, 2u)
                               + 0.40f * SamplePeriodicWorley(x, y, z, kEdge, 8, 21u);
                const float c2 = SamplePeriodicValue(x, y, z, kEdge, 16, 3u);
                const float c3 = SamplePeriodicValue(x, y, z, kEdge, 8, 4u);
                outRgba8[offset + 0u] = static_cast<uint8_t>(std::clamp(std::lround(255.0f * c0), 0l, 255l));
                outRgba8[offset + 1u] = static_cast<uint8_t>(std::clamp(std::lround(255.0f * c1), 0l, 255l));
                outRgba8[offset + 2u] = static_cast<uint8_t>(std::clamp(std::lround(255.0f * c2), 0l, 255l));
                outRgba8[offset + 3u] = static_cast<uint8_t>(std::clamp(std::lround(255.0f * c3), 0l, 255l));
            }
        }
    }
}

void VehiclePlumeSpace::Configure(const VehiclePlumeSettings& settings) noexcept
{
    Settings_       = settings;
    GradeSpec_      = QueryVehiclePlumeGradeSpec(settings.Grade);
    ThermoExtent_   = GradeSpec_.ThermoExtent;
    VelocityExtent_ = { ThermoExtent_[0] / 2u, ThermoExtent_[1] / 2u, ThermoExtent_[2] / 2u };
    CoarseEdgeM_    = 2.0f * GradeSpec_.CellExtentM;

    const uint64_t fineCells   = static_cast<uint64_t>(ThermoExtent_[0]) * ThermoExtent_[1] * ThermoExtent_[2];
    const uint64_t coarseCells = static_cast<uint64_t>(VelocityExtent_[0]) * VelocityExtent_[1] * VelocityExtent_[2];
    // 2x RGBA16F fine (16 B/cell) + 2x RGBA16F vel + 1x RGBA16F light + curl(16B) + div(4B) + 2x press(8B) = 52 B/coarse + 131 KB detail
    Telemetry_.EstimatedVramBytes = fineCells * 16ull + coarseCells * 52ull + (32ull * 32ull * 32ull * 4ull);
}

void VehiclePlumeSpace::ResetPlume() noexcept
{
    Resident_      = false;
    StepPending_   = false;
    QuietSeconds_  = 0.0f;
    QuietPrior_    = 0.0f;
    Accumulator_   = 0.0f;
    PriorOriginXY_ = { kRestartOrigin, kRestartOrigin };
    for (auto& o : WheelOnsets_) o = {};
    PrevBurstState_ = { false, false, false, false };
    Bursts_.clear();
    FireLights_.clear();
    ActiveSourceCount_ = 0u;
    Telemetry_.Resident         = false;
    Telemetry_.ActiveSourceCount = 0u;
    Telemetry_.ActiveTyres      = 0u;
    Telemetry_.ActiveFireLights = 0u;
    Telemetry_.QuietSeconds     = 0.0f;
}

void VehiclePlumeSpace::Teardown() noexcept
{
#if FRONTIER_PLUME_HAS_VULKAN
    ReleaseVulkanResources();
#endif
    ResetPlume();
    GpuReady_ = false;
    Telemetry_.GpuLiveReady = false;
}

void VehiclePlumeSpace::QueueBurst(const VehiclePlumeBurst& burst) noexcept
{
    VehiclePlumeBurst copy = burst;
    copy.RemainingSec = std::max(0.01f, burst.DurationSec);
    Bursts_.push_back(copy);
    if (Bursts_.size() > 4u)
    {
        Bursts_.erase(Bursts_.begin());
    }
}

bool VehiclePlumeSpace::AdvanceOnset(
    WheelOnsetState& onset,
    float            powerW,
    float            slipSpeedMps,
    bool             inContact,
    float            dt) noexcept
{
    if (!inContact || !(dt > 0.0f))
    {
        onset = {};
        return false;
    }
    const bool aboveEntry   = (powerW > kSourcePowerOnset) && (slipSpeedMps >= kMinimumSlipSpeed);
    const bool aboveRelease = (powerW > kSourcePowerOnset * kSourceReleaseRatio) && (slipSpeedMps >= kMinimumSlipSpeed);
    if (aboveEntry)
    {
        onset.RequestSeconds += dt;
        onset.QuietSeconds    = 0.0f;
        if (onset.RequestSeconds + 1.0e-6f >= kSourceOnsetSeconds)
        {
            onset.Active = true;
        }
    }
    else if (onset.Active && aboveRelease)
    {
        onset.QuietSeconds = 0.0f;
    }
    else
    {
        onset.RequestSeconds = 0.0f;
        onset.QuietSeconds  += dt;
        if (onset.QuietSeconds >= kSourceReleaseSeconds)
        {
            onset.Active = false;
        }
    }
    return onset.Active;
}

void VehiclePlumeSpace::ProjectSources(const VehiclePlumeFrameInput& frame, float dt) noexcept
{
    const float rate       = std::max(0.0f, Settings_.EmissionRate);
    const float smokeYield = std::max(0.0f, Settings_.DensityYield) * rate;
    const float heatYield  = std::max(0.0f, Settings_.HeatYield) * rate;
    const float sootYield  = std::max(0.0f, Settings_.SootYield) * rate;

    ActiveSourceCount_ = 0u;
    uint32_t activeTyres = 0u;
    FireLights_.clear();
    ElapsedSeconds_ += dt;

    auto emitSource = [&](const Mathematics::Axis3D& pos,
                          float                      radiusM,
                          const Mathematics::Axis3D& vel,
                          float                      smoke,
                          float                      heat,
                          float                      flame,
                          float                      soot) noexcept
    {
        if (ActiveSourceCount_ >= kSourceCapacity) return;
        if (smoke <= 0.0f && heat <= 0.0f && flame <= 0.0f && soot <= 0.0f) return;
        VehiclePlumeSourceRecord& dst = Sources_[ActiveSourceCount_++];
        dst.PositionRadius = { pos.X, pos.Y, pos.Z, radiusM };
        dst.Velocity       = { vel.X, vel.Y, vel.Z, 0.0f };
        dst.Rates          = { smoke, heat, flame, soot };
    };

    // 1. Four wheels: onset hysteresis, tread surface-slip fling, wheel-arch cloud, open-air sidewall+trailing flames
    for (uint32_t i = 0u; i < 4u; ++i)
    {
        const VehiclePlumeWheelTelemetry& w = frame.Wheels[i];

        // One-shot blowout rubber/dust burst on transition into Burst state
        if (w.Burst && !PrevBurstState_[i])
        {
            VehiclePlumeBurst pop {};
            pop.PositionZUp = { w.HubPositionZUp.X, w.HubPositionZUp.Y, std::max(0.18f, w.HubPositionZUp.Z) };
            pop.RadiusM     = 0.42f;
            pop.VelocityZUp = { w.ContactVelocityZUp.X * 0.25f, w.ContactVelocityZUp.Y * 0.25f, 3.2f };
            pop.SmokeRate   = 22.0f;
            pop.HeatRate    = 18.0f;
            pop.FlameRate   = w.Ignited ? 8.0f : 0.0f;
            pop.SootRate    = 14.0f;
            pop.DurationSec = 0.28f;
            QueueBurst(pop);
        }
        PrevBurstState_[i] = w.Burst;

        const bool  burning = !w.Shredded && w.Ignited && (w.CombustionPowerW > 0.0f);
        const float power   = w.Shredded ? 0.0f : w.SlidingPowerWatts;
        const bool  sliding = AdvanceOnset(WheelOnsets_[i], power, w.SlipSpeedMps, w.InContact, dt);
        if (!sliding && !burning)
        {
            continue;
        }
        ++activeTyres;

        const Mathematics::Axis3D anchor = (burning && !w.InContact) ? w.HubPositionZUp : w.ContactPointZUp;
        const Mathematics::Axis3D patchPos { anchor.X, anchor.Y, anchor.Z + 0.04f };
        const float strength = sliding
            ? std::clamp((power - kSourcePowerOnset) / std::max(1.0f, kSourcePowerFull - kSourcePowerOnset), 0.0f, 4.0f)
            : 0.0f;
        const float warm  = std::clamp((w.SurfaceTemperatureK - kWarmBaseK) / kWarmSpanK, 0.0f, 1.0f);
        const float smoke = kDensityRate * strength * (0.35f + 0.65f * warm) * (w.Burst ? 0.25f : 1.0f);

        const Mathematics::Axis3D heading = NormalizeSafe3(w.LongitudinalZUp, { 1.0f, 0.0f, 0.0f });
        const float surfaceSlip = w.SurfaceSpeedMps - Dot3(w.ContactVelocityZUp, heading);
        const float fling       = std::clamp(kFlingShare * surfaceSlip, -kFlingCeilingMps, kFlingCeilingMps);

        const Mathematics::Axis3D thrown {
            w.ContactVelocityZUp.X * kCarrierVelocityShare - heading.X * fling,
            w.ContactVelocityZUp.Y * kCarrierVelocityShare - heading.Y * fling,
            w.ContactVelocityZUp.Z * kCarrierVelocityShare - heading.Z * fling + 0.35f
        };
        emitSource(patchPos, kPatchRadius * 1.4f, thrown, smoke * smokeYield, kSmokeHeatRate * strength * heatYield, 0.0f, 0.0f);

        // Secondary wheel-arch emitter: 35% of patch smoke carried round on the spinning tread & rolled out behind/above hub
        if (sliding && std::fabs(fling) > 1.0f && w.RadiusMeters > 0.05f)
        {
            const float backSign = (fling >= 0.0f) ? -1.0f : 1.0f;
            const Mathematics::Axis3D back { heading.X * backSign, heading.Y * backSign, heading.Z * backSign };
            const Mathematics::Axis3D archPos {
                w.HubPositionZUp.X + back.X * (w.RadiusMeters * 0.85f),
                w.HubPositionZUp.Y + back.Y * (w.RadiusMeters * 0.85f),
                w.HubPositionZUp.Z + back.Z * (w.RadiusMeters * 0.85f) + w.RadiusMeters * 0.35f
            };
            const float absFling = std::fabs(fling);
            const Mathematics::Axis3D archVel {
                back.X * (0.45f * absFling),
                back.Y * (0.45f * absFling),
                back.Z * (0.45f * absFling) + 1.0f
            };
            emitSource(archPos, 0.28f, archVel, kArchShare * smoke * smokeYield, 0.0f, 0.0f, 0.0f);
        }

        // Open-air outer sidewall & trailing tread flame seats so burning rubber rises cleanly beside the body
        if (burning)
        {
            const float sideSign = (i & 1u) ? -1.0f : 1.0f; // Left = +Y outward, Right = -Y outward
            const Mathematics::Axis3D outward = NormalizeSafe3({ -heading.Y * sideSign, heading.X * sideSign, 0.0f }, { 0.0f, sideSign, 0.0f });
            const float radius = (w.RadiusMeters > 0.05f) ? w.RadiusMeters : 0.34f;
            const Mathematics::Axis3D sidewall {
                w.HubPositionZUp.X + outward.X * kFlameSidewallReachM,
                w.HubPositionZUp.Y + outward.Y * kFlameSidewallReachM,
                w.HubPositionZUp.Z - 0.30f * radius
            };
            const Mathematics::Axis3D trailing {
                w.HubPositionZUp.X - heading.X * (radius + 0.12f),
                w.HubPositionZUp.Y - heading.Y * (radius + 0.12f),
                w.HubPositionZUp.Z - 0.15f * radius
            };
            const Mathematics::Axis3D carried {
                w.ContactVelocityZUp.X * kCarrierVelocityShare,
                w.ContactVelocityZUp.Y * kCarrierVelocityShare,
                w.ContactVelocityZUp.Z * kCarrierVelocityShare
            };
            const float heat = w.CombustionPowerW * kFireHeatPowerScale * heatYield;
            emitSource(sidewall, 0.30f, { carried.X + outward.X * 0.4f, carried.Y + outward.Y * 0.4f, carried.Z + kFlameRiseMps },
                       0.6f * smokeYield, 0.6f * heat, 7.0f * rate, 8.0f * sootYield);
            emitSource(trailing, 0.28f, { carried.X, carried.Y, carried.Z + kFlameRiseMps },
                       0.4f * smokeYield, 0.4f * heat, 5.0f * rate, 6.0f * sootYield);

            const float flicker = 0.78f + 0.22f
                * std::sin(ElapsedSeconds_ * 17.0f + static_cast<float>(i) * 2.1f)
                * std::sin(ElapsedSeconds_ * 6.3f + static_cast<float>(i));
            const float intensity = w.CombustionPowerW * kFireLightGain * Settings_.FireLightScale * flicker;
            VehiclePlumeFireLight fl {};
            fl.PositionZUp = { sidewall.X, sidewall.Y, sidewall.Z + 0.45f };
            fl.RadiusM     = 0.40f;
            fl.Radiance    = { kFireColour[0] * intensity, kFireColour[1] * intensity, kFireColour[2] * intensity };
            FireLights_.push_back(fl);
        }
    }

    // 2. Transient bursts (blowout pops / debris bursts)
    for (auto it = Bursts_.begin(); it != Bursts_.end();)
    {
        const float share = std::clamp(it->RemainingSec / std::max(it->DurationSec, 1.0e-3f), 0.0f, 1.0f);
        emitSource(it->PositionZUp, it->RadiusM, it->VelocityZUp,
                   it->SmokeRate * share * rate, it->HeatRate * share * heatYield,
                   it->FlameRate * share * rate, it->SootRate * share * sootYield);
        it->RemainingSec -= dt;
        if (it->RemainingSec <= 0.0f) it = Bursts_.erase(it);
        else ++it;
    }

    // Sort fire lights brightest-first and pack UBO
    std::sort(FireLights_.begin(), FireLights_.end(),
              [](const VehiclePlumeFireLight& a, const VehiclePlumeFireLight& b)
              {
                  return (a.Radiance[0] + a.Radiance[1]) > (b.Radiance[0] + b.Radiance[1]);
              });

    LastFireLights_ = {};
    const uint32_t lightCount = static_cast<uint32_t>(std::min<size_t>(FireLights_.size(), kFireLightLimit));
    LastFireLights_.Count[0] = lightCount;
    for (uint32_t i = 0u; i < lightCount; ++i)
    {
        LastFireLights_.PositionRadius[i] = {
            FireLights_[i].PositionZUp.X,
            FireLights_[i].PositionZUp.Y,
            FireLights_[i].PositionZUp.Z,
            FireLights_[i].RadiusM
        };
        LastFireLights_.Radiance[i] = {
            FireLights_[i].Radiance[0],
            FireLights_[i].Radiance[1],
            FireLights_[i].Radiance[2],
            0.0f
        };
    }

    Telemetry_.ActiveSourceCount = ActiveSourceCount_;
    Telemetry_.ActiveTyres       = activeTyres;
    Telemetry_.ActiveFireLights  = lightCount;
}

void VehiclePlumeSpace::RecentreWindow(const Mathematics::Axis3D& focusZUp, bool force) noexcept
{
    const int32_t cellX = static_cast<int32_t>(std::floor(focusZUp.X / std::max(CoarseEdgeM_, 0.05f)));
    const int32_t cellY = static_cast<int32_t>(std::floor(focusZUp.Y / std::max(CoarseEdgeM_, 0.05f)));
    const int32_t halfX = static_cast<int32_t>(VelocityExtent_[0] >> 1u);
    const int32_t halfY = static_cast<int32_t>(VelocityExtent_[1] >> 1u);
    const int32_t centreX = OriginXY_[0] + halfX;
    const int32_t centreY = OriginXY_[1] + halfY;
    if (force ||
        std::abs(cellX - centreX) > (halfX / 2) ||
        std::abs(cellY - centreY) > (halfY / 2))
    {
        const int32_t newOriginX = cellX - halfX;
        const int32_t newOriginY = cellY - halfY;
        if (!force && (newOriginX != OriginXY_[0] || newOriginY != OriginXY_[1]))
        {
            ++Telemetry_.WindowRelocations;
        }
        OriginXY_ = { newOriginX, newOriginY };
        Telemetry_.CoarseOriginXY = OriginXY_;
    }
}

void VehiclePlumeSpace::EncodeUniformRecord(float stepDt, float frameDt, const VehiclePlumeFrameInput& frame) noexcept
{
    const float edge = GradeSpec_.CellExtentM;
    float fade = 1.0f;
    if (QuietSeconds_ > 0.0f)
    {
        const float remaining = std::max(0.0f, kFadeCeiling - QuietSeconds_);
        fade = remaining / std::max(stepDt, kFadeCeiling - QuietPrior_);
    }
    QuietPrior_ = QuietSeconds_;

    const float dissipation = std::clamp(Settings_.Dissipation, 0.0f, 0.95f);
    const float cooling     = std::clamp(Settings_.Cooling, 0.0f, 0.95f);
    const float windRad     = Settings_.WindDirectionDeg * kDegToRad;
    const float windX       = std::cos(windRad) * Settings_.WindSpeedMps;
    const float windY       = std::sin(windRad) * Settings_.WindSpeedMps;

    std::array<float, 3u> srcMin {
         std::numeric_limits<float>::infinity(),
         std::numeric_limits<float>::infinity(),
         std::numeric_limits<float>::infinity()
    };
    std::array<float, 3u> srcMax {
        -std::numeric_limits<float>::infinity(),
        -std::numeric_limits<float>::infinity(),
        -std::numeric_limits<float>::infinity()
    };
    for (uint32_t i = 0u; i < ActiveSourceCount_; ++i)
    {
        const float reach = std::max(Sources_[i].PositionRadius[3], 0.30f) * 3.5f;
        for (uint32_t a = 0u; a < 3u; ++a)
        {
            srcMin[a] = std::min(srcMin[a], Sources_[i].PositionRadius[a] - reach);
            srcMax[a] = std::max(srcMax[a], Sources_[i].PositionRadius[a] + reach);
        }
    }
    for (uint32_t a = 0u; a < 3u; ++a)
    {
        if (!std::isfinite(srcMin[a])) srcMin[a] = 0.0f;
        if (!std::isfinite(srcMax[a])) srcMax[a] = 0.0f;
    }

    const Mathematics::Axis3D sunDir = NormalizeSafe3(frame.SunDirectionZUp, { 0.42f, -0.35f, 0.84f });

    LastRecord_.VelocityOrigin      = { OriginXY_[0], OriginXY_[1], 0, StepOrdinal_++ };
    LastRecord_.PriorVelocityOrigin = { PriorOriginXY_[0], PriorOriginXY_[1], 0, static_cast<int32_t>(ActiveSourceCount_) };
    LastRecord_.VelocityExtent      = { VelocityExtent_[0], VelocityExtent_[1], VelocityExtent_[2], 0u };
    LastRecord_.ThermoExtent        = { ThermoExtent_[0], ThermoExtent_[1], ThermoExtent_[2], 0u };
    LastRecord_.Lattice             = { edge, 2.0f * edge, kFloorHeight, stepDt };
    LastRecord_.Forces              = { Settings_.Buoyancy, 0.12f, Settings_.Vorticity, Settings_.Turbulence };
    LastRecord_.Retention           = {
        std::pow(1.0f - dissipation, stepDt) * fade,
        std::pow(1.0f - cooling, stepDt) * fade,
        std::exp(-Settings_.FlameDecay * stepDt) * fade,
        std::pow(1.0f - 0.08f, stepDt)
    };
    LastRecord_.Wind                = { windX, windY, 0.0f, ElapsedSeconds_ };
    LastRecord_.SourceMinimum       = { srcMin[0], srcMin[1], srcMin[2], std::max(frameDt, 1.0e-3f) };
    LastRecord_.SourceMaximum       = { srcMax[0], srcMax[1], srcMax[2], kFlameScale * Settings_.FireIntensity };
    LastRecord_.Optical             = {
        Settings_.Extinction,
        Settings_.Albedo,
        3.0f * Settings_.Extinction,
        static_cast<float>(GradeSpec_.MarchSamples)
    };
    LastRecord_.Sun                 = { sunDir.X, sunDir.Y, sunDir.Z, Settings_.SootAlbedo };
    LastRecord_.Combustion          = {
        2.4f * Settings_.SootYield,
        25.0f * Settings_.HeatYield,
        std::pow(1.0f - 0.8f * dissipation, stepDt) * fade,
        0.0f
    };
    LastRecord_.Scattering          = { Settings_.MultiScatter, Settings_.Anisotropy, Settings_.AmbientScale, Settings_.FireLightScale };
    LastRecord_.Detail              = { Settings_.DetailStrength, Settings_.DetailScale, Settings_.TurbulenceScale, 0.0f };
    LastRecord_.Flame               = { Settings_.FlameCoreKelvin, Settings_.FlameTipKelvin, 30.0f, 0.0f };
    LastRecord_.VehicleCenterYaw    = {
        frame.VehiclePositionZUp.X,
        frame.VehiclePositionZUp.Y,
        frame.VehiclePositionZUp.Z + frame.VehicleHalfExtentsM.Z + 0.14f,
        frame.VehicleYawRadiansZUp
    };
    LastRecord_.VehicleHalfExtents  = {
        frame.VehicleHalfExtentsM.X,
        frame.VehicleHalfExtentsM.Y,
        frame.VehicleHalfExtentsM.Z,
        1.0f
    };
    LastRecord_.VehicleVelocity     = {
        frame.VehicleVelocityZUp.X,
        frame.VehicleVelocityZUp.Y,
        frame.VehicleVelocityZUp.Z,
        frame.VehicleYawRateRadS
    };
    LastRecord_.SunRadianceExposure = {
        frame.SunIlluminance.R,
        frame.SunIlluminance.G,
        frame.SunIlluminance.B,
        std::clamp(frame.DisplayExposure, 0.25f, 3.0f)
    };

    PriorOriginXY_ = OriginXY_;
}

void VehiclePlumeSpace::ClearGiFireLights(GeometricRaster::WorldSceneSpecification& scene) const noexcept
{
    auto& lights = scene.PointLights;
    const size_t before = lights.size();
    lights.erase(
        std::remove_if(
            lights.begin(),
            lights.end(),
            [](const GeometricRaster::DirectPointLightSpec& l) noexcept
            {
                return l.LightRigGroupId == kFireLightRigTag;
            }),
        lights.end());
    if (lights.size() != before)
    {
        ++scene.DynamicLightGeneration;
    }
}

void VehiclePlumeSpace::SyncGiFireLights(GeometricRaster::WorldSceneSpecification& scene) const noexcept
{
    if (!Settings_.EnableGiFireLights) return;
    auto& lights = scene.PointLights;
    const size_t before = lights.size();
    lights.erase(
        std::remove_if(
            lights.begin(),
            lights.end(),
            [](const GeometricRaster::DirectPointLightSpec& l) noexcept
            {
                return l.LightRigGroupId == kFireLightRigTag;
            }),
        lights.end());

    const bool hadFireLights = (lights.size() != before);
    if (FireLights_.empty())
    {
        if (hadFireLights) ++scene.DynamicLightGeneration;
        return;
    }

    const size_t count = std::min<size_t>(FireLights_.size(), kFireLightLimit);
    for (size_t i = 0u; i < count; ++i)
    {
        const VehiclePlumeFireLight& fl = FireLights_[i];
        GeometricRaster::DirectPointLightSpec spec {};
        spec.PositionWorld   = fl.PositionZUp;
        const float r = std::clamp(fl.Radiance[0] * 1.4f, 0.0f, 36.0f);
        const float g = std::clamp(fl.Radiance[1] * 1.4f, 0.0f, 24.0f);
        const float b = std::clamp(fl.Radiance[2] * 1.4f, 0.0f, 12.0f);
        const float peak = std::max({ r, g, b, 1.0e-4f });
        spec.Color           = { r / peak, g / peak, b / peak };
        spec.Intensity       = peak;
        spec.RadiusMeters    = fl.RadiusM;
        spec.RangeMeters     = 14.0f;
        spec.Mobility        = GeometricRaster::LightMobility::Dynamic;
        spec.LightRigGroupId = kFireLightRigTag;
        lights.push_back(spec);
    }
    ++scene.DynamicLightGeneration;
}

void VehiclePlumeSpace::StepFromVehicle(
    const VehiclePlumeFrameInput&             frame,
    float                                     deltaTimeSeconds,
    GeometricRaster::WorldSceneSpecification* optionalScene) noexcept
{
    const float clampedDt = std::clamp(deltaTimeSeconds, 0.0f, 0.10f);
    ProjectSources(frame, clampedDt);

    if (optionalScene != nullptr)
    {
        SyncGiFireLights(*optionalScene);
    }

    StepPending_ = false;
    const bool active = Settings_.Enabled && (ActiveSourceCount_ > 0u);
    if (active)
    {
        QuietSeconds_ = 0.0f;
        if (!Resident_)
        {
            Resident_      = true;
            PriorOriginXY_ = { kRestartOrigin, kRestartOrigin };
            Accumulator_   = kStepSeconds;
            QuietPrior_    = 0.0f;
            RecentreWindow(frame.VehiclePositionZUp, true);
        }
    }
    else if (Resident_)
    {
        QuietSeconds_ += clampedDt;
        if (QuietSeconds_ >= kFadeCeiling || !Settings_.Enabled)
        {
            Resident_ = false;
        }
    }

    Telemetry_.Resident     = Resident_;
    Telemetry_.QuietSeconds = QuietSeconds_;
    if (!Resident_)
    {
        Accumulator_ = 0.0f;
        return;
    }

    Accumulator_ += clampedDt;
    if (Accumulator_ < kStepSeconds)
    {
        return;
    }
    const float stepDt = std::min(Accumulator_, kStepCeiling);
    Accumulator_ = 0.0f;
    RecentreWindow(frame.VehiclePositionZUp, false);
    EncodeUniformRecord(stepDt, clampedDt, frame);
    StepPending_ = true;

#if FRONTIER_PLUME_HAS_VULKAN
    if (GpuReady_)
    {
        DispatchTransportStepGpu();
    }
    else
#endif
    {
        StateParity_ = 1u - StateParity_;
        StepPending_ = false;
        ++Telemetry_.StepsTaken;
    }
}

//========================================================================================================================
//                                            VULKAN 1.2 ZERO-ALLOCATION BACKEND
//========================================================================================================================

#if FRONTIER_PLUME_HAS_VULKAN

void VehiclePlumeSpace::DestroyUnit(ComputeUnit& u) noexcept
{
    if (Interchange_ != nullptr && Interchange_->Ready())
    {
        VkDevice dev = Interchange_->AccessDevice();
        if (u.Pipeline   != VK_NULL_HANDLE) vkDestroyPipeline(dev, u.Pipeline, nullptr);
        if (u.PipeLayout != VK_NULL_HANDLE) vkDestroyPipelineLayout(dev, u.PipeLayout, nullptr);
        if (u.Module     != VK_NULL_HANDLE) vkDestroyShaderModule(dev, u.Module, nullptr);
    }
    u = {};
}

bool VehiclePlumeSpace::BuildComputePipelines(const std::filesystem::path& shaderDir)
{
    VkDevice dev = Interchange_->AccessDevice();

    auto makeLayout = [&](std::span<const VkDescriptorType> types, VkDescriptorSetLayout& outLayout) -> bool
    {
        std::vector<VkDescriptorSetLayoutBinding> bindings(types.size());
        for (size_t i = 0u; i < types.size(); ++i)
        {
            bindings[i].binding         = static_cast<uint32_t>(i);
            bindings[i].descriptorType  = types[i];
            bindings[i].descriptorCount = 1u;
            bindings[i].stageFlags      = VK_SHADER_STAGE_COMPUTE_BIT;
        }
        VkDescriptorSetLayoutCreateInfo ci {};
        ci.sType        = VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO;
        ci.bindingCount = static_cast<uint32_t>(bindings.size());
        ci.pBindings    = bindings.data();
        return vkCreateDescriptorSetLayout(dev, &ci, nullptr, &outLayout) == VK_SUCCESS;
    };

    const std::array<VkDescriptorType, 7u> advTypes {
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER,
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,
        VK_DESCRIPTOR_TYPE_SAMPLER,
        VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER
    };
    const std::array<VkDescriptorType, 4u> vortTypes {
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER,
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER,
        VK_DESCRIPTOR_TYPE_STORAGE_IMAGE
    };
    const std::array<VkDescriptorType, 6u> pressTypes {
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER,
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER,
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER,
        VK_DESCRIPTOR_TYPE_STORAGE_IMAGE
    };
    const std::array<VkDescriptorType, 11u> marchTypes {
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 0 uCamera
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 1 uPlume
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 2 tThermoState
        VK_DESCRIPTOR_TYPE_SAMPLER,        // 3 sLatticeSampler
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 4 tGBufPosMat
        VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, // 5 bCoverage
        VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  // 6 uPlumeTarget
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 7 tLightState
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 8 uFireLights
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 9 tDetailState
        VK_DESCRIPTOR_TYPE_SAMPLER         // 10 sDetailSampler
    };
    const std::array<VkDescriptorType, 10u> compTypes {
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 0 uCamera
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 1 uPlume
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 2 tWorldDisplay
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 3 tPlumeMarch
        VK_DESCRIPTOR_TYPE_SAMPLER,        // 4 sLinearClamp
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 5 tGBufPosMat
        VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  // 6 tLightState
        VK_DESCRIPTOR_TYPE_SAMPLER,        // 7 sLatticeSampler
        VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, // 8 uFireLights
        VK_DESCRIPTOR_TYPE_STORAGE_IMAGE   // 9 uOutputDisplay
    };

    if (!makeLayout(advTypes, LayoutAdvection_) ||
        !makeLayout(vortTypes, LayoutVorticity_) ||
        !makeLayout(pressTypes, LayoutPressure_) ||
        !makeLayout(marchTypes, LayoutMarch_) ||
        !makeLayout(compTypes, LayoutComposite_))
    {
        return false;
    }

    auto makePipe = [&](const char* spvName, const char* entryName, VkDescriptorSetLayout layout, ComputeUnit& out) -> bool
    {
        const auto spvPath = shaderDir / spvName;
        if (!std::filesystem::exists(spvPath)) return false;
        out.Module = Interchange_->LoadShaderBinary(spvPath);
        if (out.Module == VK_NULL_HANDLE) return false;

        VkPipelineLayoutCreateInfo plCi {};
        plCi.sType          = VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO;
        plCi.setLayoutCount = 1u;
        plCi.pSetLayouts    = &layout;
        if (vkCreatePipelineLayout(dev, &plCi, nullptr, &out.PipeLayout) != VK_SUCCESS) return false;

        VkComputePipelineCreateInfo cpCi {};
        cpCi.sType        = VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO;
        cpCi.stage.sType  = VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO;
        cpCi.stage.stage  = VK_SHADER_STAGE_COMPUTE_BIT;
        cpCi.stage.module = out.Module;
        cpCi.stage.pName  = entryName;
        cpCi.layout       = out.PipeLayout;
        return vkCreateComputePipelines(dev, Interchange_->AccessSharedPipelineCache(), 1u, &cpCi, nullptr, &out.Pipeline) == VK_SUCCESS;
    };

    return makePipe("VehiclePlumeAdvectVelocity.comp.spv",   "AdvectVelocityEntry",          LayoutAdvection_, PipeAdvectVelocity_) &&
           makePipe("VehiclePlumeAdvectThermo.comp.spv",     "AdvectThermoEntry",            LayoutAdvection_, PipeAdvectThermo_) &&
           makePipe("VehiclePlumeSunTransmittance.comp.spv", "ResolveSunTransmittanceEntry", LayoutAdvection_, PipeSunLight_) &&
           makePipe("VehiclePlumeCurl.comp.spv",             "ResolveCurlEntry",             LayoutVorticity_, PipeCurl_) &&
           makePipe("VehiclePlumeConfineVorticity.comp.spv", "ConfineVorticityEntry",        LayoutVorticity_, PipeConfine_) &&
           makePipe("VehiclePlumeDivergence.comp.spv",       "ResolveDivergenceEntry",       LayoutPressure_,  PipeDivergence_) &&
           makePipe("VehiclePlumeRelaxPressure.comp.spv",    "RelaxPressureEntry",           LayoutPressure_,  PipeRelaxPressure_) &&
           makePipe("VehiclePlumeProjectVelocity.comp.spv",  "ProjectVelocityEntry",         LayoutPressure_,  PipeProjectVelocity_) &&
           makePipe("VehiclePlumeMarch.comp.spv",            "MarchPlumeEntry",              LayoutMarch_,     PipeMarch_) &&
           makePipe("VehiclePlumeComposite.comp.spv",        "CompositePlumeEntry",          LayoutComposite_, PipeComposite_);
}

bool VehiclePlumeSpace::AllocateLatticesAndStaticSets()
{
    VkDevice dev = Interchange_->AccessDevice();

    // 1. Samplers: toroidal lattice (REPEAT U/V, CLAMP W), periodic 3D detail (REPEAT XYZ), linear clamp 2D
    VkSamplerCreateInfo sc {};
    sc.sType        = VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO;
    sc.magFilter    = VK_FILTER_LINEAR;
    sc.minFilter    = VK_FILTER_LINEAR;
    sc.mipmapMode   = VK_SAMPLER_MIPMAP_MODE_NEAREST;
    sc.addressModeU = VK_SAMPLER_ADDRESS_MODE_REPEAT;
    sc.addressModeV = VK_SAMPLER_ADDRESS_MODE_REPEAT;
    sc.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
    if (vkCreateSampler(dev, &sc, nullptr, &LatticeSampler_) != VK_SUCCESS) return false;

    sc.addressModeW = VK_SAMPLER_ADDRESS_MODE_REPEAT;
    if (vkCreateSampler(dev, &sc, nullptr, &DetailSampler_) != VK_SUCCESS) return false;

    sc.addressModeU = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
    sc.addressModeV = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
    sc.addressModeW = VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE;
    if (vkCreateSampler(dev, &sc, nullptr, &LinearClampSampler_) != VK_SUCCESS) return false;

    // 2. Fixed static descriptor pool (only 16 static sets total -> ZERO per-frame allocations!)
    const std::array<VkDescriptorPoolSize, 5u> poolSizes {{
        { VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, 32u },
        { VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  64u },
        { VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  32u },
        { VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, 48u },
        { VK_DESCRIPTOR_TYPE_SAMPLER,        32u }
    }};
    VkDescriptorPoolCreateInfo poolCi {};
    poolCi.sType         = VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO;
    poolCi.maxSets       = 32u;
    poolCi.poolSizeCount = static_cast<uint32_t>(poolSizes.size());
    poolCi.pPoolSizes    = poolSizes.data();
    if (vkCreateDescriptorPool(dev, &poolCi, nullptr, &StaticDescPool_) != VK_SUCCESS) return false;

    // 3. Allocate dual toroidal 3D textures + 32^3 detail noise + 1x1 dummy G-Buffer pos fallback
    const VkImageUsageFlags latticeUsage =
        VK_IMAGE_USAGE_STORAGE_BIT | VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT;
    for (uint32_t i = 0u; i < 2u; ++i)
    {
        ImgVelocity_[i] = Interchange_->AllocateImage3D(
            VelocityExtent_[0], VelocityExtent_[1], VelocityExtent_[2],
            VK_FORMAT_R16G16B16A16_SFLOAT, latticeUsage, VK_IMAGE_ASPECT_COLOR_BIT);
        ImgThermo_[i] = Interchange_->AllocateImage3D(
            ThermoExtent_[0], ThermoExtent_[1], ThermoExtent_[2],
            VK_FORMAT_R16G16B16A16_SFLOAT, latticeUsage, VK_IMAGE_ASPECT_COLOR_BIT);
        if (ImgVelocity_[i].ImageHandle == VK_NULL_HANDLE || ImgThermo_[i].ImageHandle == VK_NULL_HANDLE) return false;
    }
    ImgLight_ = Interchange_->AllocateImage3D(
        VelocityExtent_[0], VelocityExtent_[1], VelocityExtent_[2],
        VK_FORMAT_R16G16B16A16_SFLOAT, latticeUsage, VK_IMAGE_ASPECT_COLOR_BIT);
    ImgDetail_ = Interchange_->AllocateImage3D(
        kDetailExtent, kDetailExtent, kDetailExtent,
        VK_FORMAT_R8G8B8A8_UNORM, VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT, VK_IMAGE_ASPECT_COLOR_BIT);
    ImgDummyPos_ = Interchange_->AllocateImage2D(
        1u, 1u, VK_FORMAT_R32G32B32A32_SFLOAT,
        VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT, VK_IMAGE_ASPECT_COLOR_BIT);
    if (ImgLight_.ImageHandle == VK_NULL_HANDLE || ImgDetail_.ImageHandle == VK_NULL_HANDLE ||
        ImgDummyPos_.ImageHandle == VK_NULL_HANDLE)
    {
        return false;
    }

    // 4. Allocate coarse SSBOs (curl, divergence, ping-pong warm-started pressure) & host-visible UBOs/sources
    const uint64_t coarseCells = static_cast<uint64_t>(VelocityExtent_[0]) * VelocityExtent_[1] * VelocityExtent_[2];
    const VkMemoryPropertyFlags devMem  = VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT;
    const VkMemoryPropertyFlags hostMem = VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT;

    BufCurl_        = Interchange_->AllocateBuffer(coarseCells * 16ull, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, devMem);
    BufDivergence_  = Interchange_->AllocateBuffer(coarseCells *  4ull, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, devMem);
    BufPressure_[0] = Interchange_->AllocateBuffer(coarseCells *  4ull, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, devMem);
    BufPressure_[1] = Interchange_->AllocateBuffer(coarseCells *  4ull, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, devMem);

    BufPlumeUbo_      = Interchange_->AllocateBuffer(sizeof(VehiclePlumeUniformRecord), VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT, hostMem);
    BufFireLightUbo_  = Interchange_->AllocateBuffer(sizeof(VehiclePlumeFireLightRecord), VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT, hostMem);
    BufSources_       = Interchange_->AllocateBuffer(static_cast<uint64_t>(kSourceCapacity) * sizeof(VehiclePlumeSourceRecord),
                                                     VK_BUFFER_USAGE_STORAGE_BUFFER_BIT, hostMem);
    BufCoverage_      = Interchange_->AllocateBuffer(32ull, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, devMem);
    BufCoverageReset_ = Interchange_->AllocateBuffer(32ull, VK_BUFFER_USAGE_TRANSFER_SRC_BIT, hostMem);

    for (uint32_t s = 0u; s < kViewportSlots; ++s)
    {
        BufCameraUbo_[s] = Interchange_->AllocateBuffer(sizeof(VehiclePlumeCameraRecord), VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT, hostMem);
    }

    if (BufCurl_.BufferHandle == VK_NULL_HANDLE || BufDivergence_.BufferHandle == VK_NULL_HANDLE ||
        BufPressure_[0].BufferHandle == VK_NULL_HANDLE || BufPressure_[1].BufferHandle == VK_NULL_HANDLE ||
        BufPlumeUbo_.HostAddress == nullptr || BufFireLightUbo_.HostAddress == nullptr ||
        BufSources_.HostAddress == nullptr || BufCoverage_.BufferHandle == VK_NULL_HANDLE ||
        BufCoverageReset_.HostAddress == nullptr)
    {
        return false;
    }

    std::memcpy(BufCoverageReset_.HostAddress, kCoverageResetData.data(), sizeof(kCoverageResetData));
    std::memset(BufFireLightUbo_.HostAddress, 0, sizeof(VehiclePlumeFireLightRecord));
    std::memset(BufSources_.HostAddress, 0, static_cast<size_t>(kSourceCapacity) * sizeof(VehiclePlumeSourceRecord));

    // 5. Upload 32^3 periodic detail noise & transition/zero-clear all lattice images in one startup command buffer
    std::vector<uint8_t> detailBytes;
    BuildVehiclePlumeDetailNoise32(detailBytes);
    auto detailStage = Interchange_->AllocateBuffer(detailBytes.size(), VK_BUFFER_USAGE_TRANSFER_SRC_BIT, hostMem);
    if (detailStage.HostAddress == nullptr) return false;
    std::memcpy(detailStage.HostAddress, detailBytes.data(), detailBytes.size());

    VkCommandBuffer cmd = Interchange_->BeginSingleTimeCommands();
    if (cmd == VK_NULL_HANDLE)
    {
        Interchange_->ReleaseBuffer(detailStage);
        return false;
    }

    const std::array<VkImage, 6u> clearImages {
        ImgVelocity_[0].ImageHandle, ImgVelocity_[1].ImageHandle,
        ImgThermo_[0].ImageHandle,   ImgThermo_[1].ImageHandle,
        ImgLight_.ImageHandle,       ImgDummyPos_.ImageHandle
    };
    const VkImageSubresourceRange sub { VK_IMAGE_ASPECT_COLOR_BIT, 0u, 1u, 0u, 1u };
    std::array<VkImageMemoryBarrier, 7u> initBarriers {};
    for (size_t i = 0u; i < clearImages.size(); ++i)
    {
        initBarriers[i].sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
        initBarriers[i].dstAccessMask       = VK_ACCESS_TRANSFER_WRITE_BIT;
        initBarriers[i].oldLayout           = VK_IMAGE_LAYOUT_UNDEFINED;
        initBarriers[i].newLayout           = VK_IMAGE_LAYOUT_GENERAL;
        initBarriers[i].srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        initBarriers[i].dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
        initBarriers[i].image               = clearImages[i];
        initBarriers[i].subresourceRange    = sub;
    }
    initBarriers[6].sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
    initBarriers[6].dstAccessMask       = VK_ACCESS_TRANSFER_WRITE_BIT;
    initBarriers[6].oldLayout           = VK_IMAGE_LAYOUT_UNDEFINED;
    initBarriers[6].newLayout           = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
    initBarriers[6].srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    initBarriers[6].dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    initBarriers[6].image               = ImgDetail_.ImageHandle;
    initBarriers[6].subresourceRange    = sub;

    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT,
                         0u, 0u, nullptr, 0u, nullptr, static_cast<uint32_t>(initBarriers.size()), initBarriers.data());

    VkClearColorValue zero {};
    for (VkImage img : clearImages)
    {
        vkCmdClearColorImage(cmd, img, VK_IMAGE_LAYOUT_GENERAL, &zero, 1u, &sub);
    }
    vkCmdFillBuffer(cmd, BufCurl_.BufferHandle,       0ull, VK_WHOLE_SIZE, 0u);
    vkCmdFillBuffer(cmd, BufDivergence_.BufferHandle, 0ull, VK_WHOLE_SIZE, 0u);
    vkCmdFillBuffer(cmd, BufPressure_[0].BufferHandle, 0ull, VK_WHOLE_SIZE, 0u);
    vkCmdFillBuffer(cmd, BufPressure_[1].BufferHandle, 0ull, VK_WHOLE_SIZE, 0u);
    VkBufferCopy covCopy { 0ull, 0ull, 32ull };
    vkCmdCopyBuffer(cmd, BufCoverageReset_.BufferHandle, BufCoverage_.BufferHandle, 1u, &covCopy);

    VkBufferImageCopy detailCopy {};
    detailCopy.imageSubresource = { VK_IMAGE_ASPECT_COLOR_BIT, 0u, 0u, 1u };
    detailCopy.imageExtent      = { kDetailExtent, kDetailExtent, kDetailExtent };
    vkCmdCopyBufferToImage(cmd, detailStage.BufferHandle, ImgDetail_.ImageHandle,
                           VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1u, &detailCopy);

    VkImageMemoryBarrier detailReady {};
    detailReady.sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
    detailReady.srcAccessMask       = VK_ACCESS_TRANSFER_WRITE_BIT;
    detailReady.dstAccessMask       = VK_ACCESS_SHADER_READ_BIT;
    detailReady.oldLayout           = VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL;
    detailReady.newLayout           = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
    detailReady.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    detailReady.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    detailReady.image               = ImgDetail_.ImageHandle;
    detailReady.subresourceRange    = sub;
    VkMemoryBarrier postClear {};
    postClear.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    postClear.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
    postClear.dstAccessMask = VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         0u, 1u, &postClear, 0u, nullptr, 1u, &detailReady);

    const uint64_t initTick = Interchange_->DispatchCommandBufferAsync(cmd);
    (void)Interchange_->AwaitTimelineTick(initTick);
    Interchange_->FreeCommandBuffer(cmd);
    Interchange_->ReleaseBuffer(detailStage);

    // 6. Allocate & permanently bind all static descriptor sets (16 sets total!)
    auto allocSet = [&](VkDescriptorSetLayout layout, VkDescriptorSet& outSet) -> bool
    {
        VkDescriptorSetAllocateInfo ai {};
        ai.sType              = VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO;
        ai.descriptorPool     = StaticDescPool_;
        ai.descriptorSetCount = 1u;
        ai.pSetLayouts        = &layout;
        return vkAllocateDescriptorSets(dev, &ai, &outSet) == VK_SUCCESS;
    };

    for (uint32_t s = 0u; s < 2u; ++s)
    {
        if (!allocSet(LayoutAdvection_, SetsAdvectVelocity_[s]) ||
            !allocSet(LayoutAdvection_, SetsAdvectThermo_[s]) ||
            !allocSet(LayoutAdvection_, SetsLight_[s]) ||
            !allocSet(LayoutVorticity_, SetsVorticity_[s]) ||
            !allocSet(LayoutPressure_,  SetsPressure_[s][0]) ||
            !allocSet(LayoutPressure_,  SetsPressure_[s][1]))
        {
            return false;
        }
    }
    for (uint32_t s = 0u; s < kViewportSlots; ++s)
    {
        if (!allocSet(LayoutMarch_, SetsMarch_[s]) ||
            !allocSet(LayoutComposite_, SetsComposite_[s]))
        {
            return false;
        }
    }

    const VkDescriptorBufferInfo uboPlume { BufPlumeUbo_.BufferHandle, 0ull, sizeof(VehiclePlumeUniformRecord) };
    const VkDescriptorBufferInfo bufSrc   { BufSources_.BufferHandle,  0ull, VK_WHOLE_SIZE };
    const VkDescriptorBufferInfo bufCov   { BufCoverage_.BufferHandle, 0ull, VK_WHOLE_SIZE };
    const VkDescriptorBufferInfo bufCurl  { BufCurl_.BufferHandle,     0ull, VK_WHOLE_SIZE };
    const VkDescriptorBufferInfo bufDiv   { BufDivergence_.BufferHandle, 0ull, VK_WHOLE_SIZE };
    const VkDescriptorImageInfo  sampLat  { LatticeSampler_, VK_NULL_HANDLE, VK_IMAGE_LAYOUT_UNDEFINED };

    auto writeAdvectSet = [&](VkDescriptorSet dstSet, VkImageView velView, VkImageView thermoView, VkImageView targetView)
    {
        VkDescriptorImageInfo iVel    { VK_NULL_HANDLE, velView,    VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo iThermo { VK_NULL_HANDLE, thermoView, VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo iTarget { VK_NULL_HANDLE, targetView, VK_IMAGE_LAYOUT_GENERAL };
        std::array<VkWriteDescriptorSet, 7u> ws {};
        ws[0] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 0u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr,  &uboPlume, nullptr };
        ws[1] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 1u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iVel,    nullptr,   nullptr };
        ws[2] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 2u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iThermo, nullptr,   nullptr };
        ws[3] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 3u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLER,        &sampLat, nullptr,   nullptr };
        ws[4] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 4u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  &iTarget, nullptr,   nullptr };
        ws[5] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 5u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bufSrc,   nullptr };
        ws[6] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, dstSet, 6u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bufCov,   nullptr };
        vkUpdateDescriptorSets(dev, static_cast<uint32_t>(ws.size()), ws.data(), 0u, nullptr);
    };

    // Exact parity wiring from PlumeSpace.js: step reads [state], leaves next state in [1 - state]
    for (uint32_t st = 0u; st < 2u; ++st)
    {
        const uint32_t nxt = 1u - st;
        writeAdvectSet(SetsAdvectVelocity_[st], ImgVelocity_[st].ViewHandle,  ImgThermo_[st].ViewHandle,  ImgVelocity_[nxt].ViewHandle);
        writeAdvectSet(SetsAdvectThermo_[st],   ImgVelocity_[nxt].ViewHandle, ImgThermo_[st].ViewHandle,  ImgThermo_[nxt].ViewHandle);
        writeAdvectSet(SetsLight_[st],          ImgVelocity_[nxt].ViewHandle, ImgThermo_[nxt].ViewHandle, ImgLight_.ViewHandle);

        // Vorticity: reads V[nxt], writes Curl, then confines to V[st]
        {
            VkDescriptorImageInfo iVel    { VK_NULL_HANDLE, ImgVelocity_[nxt].ViewHandle, VK_IMAGE_LAYOUT_GENERAL };
            VkDescriptorImageInfo iTarget { VK_NULL_HANDLE, ImgVelocity_[st].ViewHandle,  VK_IMAGE_LAYOUT_GENERAL };
            std::array<VkWriteDescriptorSet, 4u> ws {};
            ws[0] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsVorticity_[st], 0u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr,  &uboPlume, nullptr };
            ws[1] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsVorticity_[st], 1u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iVel,    nullptr,   nullptr };
            ws[2] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsVorticity_[st], 2u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bufCurl,  nullptr };
            ws[3] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsVorticity_[st], 3u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  &iTarget, nullptr,   nullptr };
            vkUpdateDescriptorSets(dev, static_cast<uint32_t>(ws.size()), ws.data(), 0u, nullptr);
        }

        // Pressure: reads V[st], projects to V[nxt]; ping-pong P[0] <-> P[1]
        for (uint32_t p = 0u; p < 2u; ++p)
        {
            VkDescriptorImageInfo  iVel    { VK_NULL_HANDLE, ImgVelocity_[st].ViewHandle,  VK_IMAGE_LAYOUT_GENERAL };
            VkDescriptorImageInfo  iTarget { VK_NULL_HANDLE, ImgVelocity_[nxt].ViewHandle, VK_IMAGE_LAYOUT_GENERAL };
            VkDescriptorBufferInfo bPSrc   { BufPressure_[p].BufferHandle,      0ull, VK_WHOLE_SIZE };
            VkDescriptorBufferInfo bPDst   { BufPressure_[1u - p].BufferHandle, 0ull, VK_WHOLE_SIZE };
            std::array<VkWriteDescriptorSet, 6u> ws {};
            ws[0] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 0u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr,  &uboPlume, nullptr };
            ws[1] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 1u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iVel,    nullptr,   nullptr };
            ws[2] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 2u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bufDiv,   nullptr };
            ws[3] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 3u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bPSrc,    nullptr };
            ws[4] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 4u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr,  &bPDst,    nullptr };
            ws[5] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsPressure_[st][p], 5u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  &iTarget, nullptr,   nullptr };
            vkUpdateDescriptorSets(dev, static_cast<uint32_t>(ws.size()), ws.data(), 0u, nullptr);
        }
    }

    return true;
}

bool VehiclePlumeSpace::InitializeVulkan(
    GeometricRaster::VulkanInterchange* interchange,
    const std::filesystem::path&        shaderDir,
    const VehiclePlumeSettings&         settings)
{
    Teardown();
    Configure(settings);
    if (interchange == nullptr || !interchange->Ready())
    {
        return false;
    }
    Interchange_ = interchange;
    if (!BuildComputePipelines(shaderDir) || !AllocateLatticesAndStaticSets())
    {
        ReleaseVulkanResources();
        return false;
    }
    GpuReady_ = true;
    Telemetry_.GpuLiveReady = true;
    return true;
}

bool VehiclePlumeSpace::EnsureViewportTargets(uint32_t widthPx, uint32_t heightPx)
{
    const uint32_t safeW = std::max(16u, widthPx);
    const uint32_t safeH = std::max(16u, heightPx);
    if (ViewportW_ == safeW && ViewportH_ == safeH &&
        ImgMarch_[0].ImageHandle != VK_NULL_HANDLE &&
        ImgCompositeOut_[0].ImageHandle != VK_NULL_HANDLE)
    {
        return true;
    }
    ReleaseViewportTargets();

    ViewportW_ = safeW;
    ViewportH_ = safeH;
    TraceW_    = std::max(8u, (safeW + 1u) / 2u);
    TraceH_    = std::max(8u, (safeH + 1u) / 2u);

    for (uint32_t s = 0u; s < kViewportSlots; ++s)
    {
        ImgMarch_[s] = Interchange_->AllocateImage2D(
            TraceW_, TraceH_,
            VK_FORMAT_R16G16B16A16_SFLOAT,
            VK_IMAGE_USAGE_STORAGE_BIT | VK_IMAGE_USAGE_SAMPLED_BIT,
            VK_IMAGE_ASPECT_COLOR_BIT);
        ImgCompositeOut_[s] = Interchange_->AllocateImage2D(
            ViewportW_, ViewportH_,
            VK_FORMAT_R8G8B8A8_UNORM,
            VK_IMAGE_USAGE_STORAGE_BIT | VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_SRC_BIT,
            VK_IMAGE_ASPECT_COLOR_BIT);
        CompositeLayoutInit_[s] = false;
        if (ImgMarch_[s].ImageHandle == VK_NULL_HANDLE || ImgCompositeOut_[s].ImageHandle == VK_NULL_HANDLE)
        {
            ReleaseViewportTargets();
            return false;
        }
    }

    // Transition ImgMarch_[0..1] once to GENERAL
    if (VkCommandBuffer cmd = Interchange_->BeginSingleTimeCommands(); cmd != VK_NULL_HANDLE)
    {
        std::array<VkImageMemoryBarrier, kViewportSlots> bs {};
        for (uint32_t s = 0u; s < kViewportSlots; ++s)
        {
            bs[s].sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
            bs[s].dstAccessMask       = VK_ACCESS_SHADER_WRITE_BIT | VK_ACCESS_SHADER_READ_BIT;
            bs[s].oldLayout           = VK_IMAGE_LAYOUT_UNDEFINED;
            bs[s].newLayout           = VK_IMAGE_LAYOUT_GENERAL;
            bs[s].srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
            bs[s].dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
            bs[s].image               = ImgMarch_[s].ImageHandle;
            bs[s].subresourceRange    = { VK_IMAGE_ASPECT_COLOR_BIT, 0u, 1u, 0u, 1u };
        }
        vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                             0u, 0u, nullptr, 0u, nullptr, kViewportSlots, bs.data());
        const uint64_t tick = Interchange_->DispatchCommandBufferAsync(cmd);
        (void)Interchange_->AwaitTimelineTick(tick);
        Interchange_->FreeCommandBuffer(cmd);
    }
    return true;
}

void VehiclePlumeSpace::ReleaseViewportTargets() noexcept
{
    if (Interchange_ != nullptr && Interchange_->Ready())
    {
        for (uint32_t s = 0u; s < kViewportSlots; ++s)
        {
            if (ViewportCmd_[s].CmdBuffer != VK_NULL_HANDLE)
            {
                if (ViewportCmd_[s].TimelineSignal > 0ull)
                {
                    (void)Interchange_->AwaitTimelineTick(ViewportCmd_[s].TimelineSignal);
                }
                Interchange_->FreeCommandBuffer(ViewportCmd_[s].CmdBuffer);
                ViewportCmd_[s] = {};
            }
            if (ImgMarch_[s].ImageHandle != VK_NULL_HANDLE)        Interchange_->ReleaseImage2D(ImgMarch_[s]);
            if (ImgCompositeOut_[s].ImageHandle != VK_NULL_HANDLE) Interchange_->ReleaseImage2D(ImgCompositeOut_[s]);
            CompositeLayoutInit_[s] = false;
        }
    }
    ViewportW_ = ViewportH_ = TraceW_ = TraceH_ = 0u;
}

void VehiclePlumeSpace::ReleaseVulkanResources() noexcept
{
    if (Interchange_ != nullptr && Interchange_->Ready())
    {
        if (LastStepCmd_.CmdBuffer != VK_NULL_HANDLE)
        {
            if (LastStepCmd_.TimelineSignal > 0ull) (void)Interchange_->AwaitTimelineTick(LastStepCmd_.TimelineSignal);
            Interchange_->FreeCommandBuffer(LastStepCmd_.CmdBuffer);
            LastStepCmd_ = {};
        }
        ReleaseViewportTargets();

        DestroyUnit(PipeAdvectVelocity_);
        DestroyUnit(PipeAdvectThermo_);
        DestroyUnit(PipeSunLight_);
        DestroyUnit(PipeCurl_);
        DestroyUnit(PipeConfine_);
        DestroyUnit(PipeDivergence_);
        DestroyUnit(PipeRelaxPressure_);
        DestroyUnit(PipeProjectVelocity_);
        DestroyUnit(PipeMarch_);
        DestroyUnit(PipeComposite_);

        VkDevice dev = Interchange_->AccessDevice();
        if (StaticDescPool_     != VK_NULL_HANDLE) vkDestroyDescriptorPool(dev, StaticDescPool_, nullptr);
        if (LayoutAdvection_    != VK_NULL_HANDLE) vkDestroyDescriptorSetLayout(dev, LayoutAdvection_, nullptr);
        if (LayoutVorticity_    != VK_NULL_HANDLE) vkDestroyDescriptorSetLayout(dev, LayoutVorticity_, nullptr);
        if (LayoutPressure_     != VK_NULL_HANDLE) vkDestroyDescriptorSetLayout(dev, LayoutPressure_, nullptr);
        if (LayoutMarch_        != VK_NULL_HANDLE) vkDestroyDescriptorSetLayout(dev, LayoutMarch_, nullptr);
        if (LayoutComposite_    != VK_NULL_HANDLE) vkDestroyDescriptorSetLayout(dev, LayoutComposite_, nullptr);
        if (LatticeSampler_     != VK_NULL_HANDLE) vkDestroySampler(dev, LatticeSampler_, nullptr);
        if (DetailSampler_      != VK_NULL_HANDLE) vkDestroySampler(dev, DetailSampler_, nullptr);
        if (LinearClampSampler_ != VK_NULL_HANDLE) vkDestroySampler(dev, LinearClampSampler_, nullptr);

        StaticDescPool_     = VK_NULL_HANDLE;
        LayoutAdvection_    = LayoutVorticity_ = LayoutPressure_ = LayoutMarch_ = LayoutComposite_ = VK_NULL_HANDLE;
        LatticeSampler_     = DetailSampler_   = LinearClampSampler_ = VK_NULL_HANDLE;

        auto relImg = [&](GeometricRaster::DeviceImageResource& img)
        {
            if (img.ImageHandle != VK_NULL_HANDLE) Interchange_->ReleaseImage2D(img);
        };
        relImg(ImgVelocity_[0]); relImg(ImgVelocity_[1]);
        relImg(ImgThermo_[0]);   relImg(ImgThermo_[1]);
        relImg(ImgLight_);       relImg(ImgDetail_);
        relImg(ImgDummyPos_);

        auto relBuf = [&](GeometricRaster::DeviceBufferResource& b)
        {
            if (b.BufferHandle != VK_NULL_HANDLE) Interchange_->ReleaseBuffer(b);
        };
        relBuf(BufCurl_);        relBuf(BufDivergence_);
        relBuf(BufPressure_[0]); relBuf(BufPressure_[1]);
        relBuf(BufPlumeUbo_);    relBuf(BufFireLightUbo_);
        relBuf(BufSources_);     relBuf(BufCoverage_);
        relBuf(BufCoverageReset_);
        for (uint32_t s = 0u; s < kViewportSlots; ++s) relBuf(BufCameraUbo_[s]);
    }
    Interchange_ = nullptr;
    GpuReady_    = false;
    Telemetry_.GpuLiveReady = false;
}

void VehiclePlumeSpace::DispatchTransportStepGpu() noexcept
{
    if (!GpuReady_ || !StepPending_ || Interchange_ == nullptr || !Interchange_->Ready()) return;

    // Wait for prior transport step (from ~16.6 ms ago -> returns immediately) before overwriting host UBO/sources
    if (LastStepCmd_.CmdBuffer != VK_NULL_HANDLE)
    {
        if (LastStepCmd_.TimelineSignal > 0ull)
        {
            (void)Interchange_->AwaitTimelineTick(LastStepCmd_.TimelineSignal);
        }
        Interchange_->FreeCommandBuffer(LastStepCmd_.CmdBuffer);
        LastStepCmd_ = {};
    }

    std::memcpy(BufPlumeUbo_.HostAddress, &LastRecord_, sizeof(LastRecord_));
    std::memcpy(BufFireLightUbo_.HostAddress, &LastFireLights_, sizeof(LastFireLights_));
    if (ActiveSourceCount_ > 0u)
    {
        std::memcpy(BufSources_.HostAddress, Sources_.data(),
                    static_cast<size_t>(ActiveSourceCount_) * sizeof(VehiclePlumeSourceRecord));
    }

    VkCommandBuffer cmd = Interchange_->BeginSingleTimeCommands();
    if (cmd == VK_NULL_HANDLE) return;

    // Ensure any prior frame's raymarch/composite compute pass has finished reading Coverage/Thermo/Light
    VkMemoryBarrier priorCompBarrier {};
    priorCompBarrier.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    priorCompBarrier.srcAccessMask = VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
    priorCompBarrier.dstAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT | VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         VK_PIPELINE_STAGE_TRANSFER_BIT | VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         0u, 1u, &priorCompBarrier, 0u, nullptr, 0u, nullptr);

    // Reset atomic coverage AABB before AdvectThermo
    VkBufferCopy covCopy { 0ull, 0ull, 32ull };
    vkCmdCopyBuffer(cmd, BufCoverageReset_.BufferHandle, BufCoverage_.BufferHandle, 1u, &covCopy);

    VkMemoryBarrier xferToComp {};
    xferToComp.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    xferToComp.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
    xferToComp.dstAccessMask = VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         0u, 1u, &xferToComp, 0u, nullptr, 0u, nullptr);

    auto barrier = [&]()
    {
        VkMemoryBarrier mb {};
        mb.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
        mb.srcAccessMask = VK_ACCESS_SHADER_WRITE_BIT;
        mb.dstAccessMask = VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
        vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                             0u, 1u, &mb, 0u, nullptr, 0u, nullptr);
    };

    const uint32_t cx = (VelocityExtent_[0] + 3u) / 4u;
    const uint32_t cy = (VelocityExtent_[1] + 3u) / 4u;
    const uint32_t cz = (VelocityExtent_[2] + 3u) / 4u;
    const uint32_t fx = (ThermoExtent_[0]   + 3u) / 4u;
    const uint32_t fy = (ThermoExtent_[1]   + 3u) / 4u;
    const uint32_t fz = (ThermoExtent_[2]   + 3u) / 4u;
    const uint32_t st = StateParity_;

    // 1. AdvectVelocity (coarse 2h)
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeAdvectVelocity_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeAdvectVelocity_.PipeLayout, 0u, 1u, &SetsAdvectVelocity_[st], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);
    barrier();

    // 2. Vorticity confinement: ResolveCurl + ConfineVorticity (coarse 2h)
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeCurl_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeCurl_.PipeLayout, 0u, 1u, &SetsVorticity_[st], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);
    barrier();

    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeConfine_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeConfine_.PipeLayout, 0u, 1u, &SetsVorticity_[st], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);
    barrier();

    // 3. Warm-started toroidal Jacobi pressure projection (coarse 2h)
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeDivergence_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeDivergence_.PipeLayout, 0u, 1u, &SetsPressure_[st][0], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);
    barrier();

    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeRelaxPressure_.Pipeline);
    const uint32_t sweeps = std::max(4u, (GradeSpec_.PressureSweeps & ~1u));
    for (uint32_t sw = 0u; sw < sweeps; ++sw)
    {
        vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeRelaxPressure_.PipeLayout, 0u, 1u, &SetsPressure_[st][sw & 1u], 0u, nullptr);
        vkCmdDispatch(cmd, cx, cy, cz);
        barrier();
    }

    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeProjectVelocity_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeProjectVelocity_.PipeLayout, 0u, 1u, &SetsPressure_[st][0], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);
    barrier();

    // 4. AdvectThermo (fine h) + atomic GPU Coverage AABB
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeAdvectThermo_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeAdvectThermo_.PipeLayout, 0u, 1u, &SetsAdvectThermo_[st], 0u, nullptr);
    vkCmdDispatch(cmd, fx, fy, fz);
    barrier();

    // 5. Precompute coarse 3D Sun + Zenith Transmittance LightState
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeSunLight_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeSunLight_.PipeLayout, 0u, 1u, &SetsLight_[st], 0u, nullptr);
    vkCmdDispatch(cmd, cx, cy, cz);

    LastStepCmd_.CmdBuffer      = cmd;
    LastStepCmd_.TimelineSignal = Interchange_->DispatchCommandBufferAsync(cmd);

    StateParity_ = 1u - st;
    StepPending_ = false;
    ++Telemetry_.StepsTaken;
}

VkImageView VehiclePlumeSpace::RenderAndCompositeViewport(
    VkImageView                                    worldDisplayView,
    VkImageView                                    optionalGBufPosMatView,
    uint32_t                                       widthPx,
    uint32_t                                       heightPx,
    uint32_t                                       frameIndex,
    const GeometricRaster::PerspectiveCameraBasis& camera,
    const Mathematics::LinearRGB&                  skyAmbientRadiance) noexcept
{
    if (!GpuReady_ || !Resident_ || !Settings_.Enabled ||
        Interchange_ == nullptr || !Interchange_->Ready() ||
        worldDisplayView == VK_NULL_HANDLE || widthPx < 16u || heightPx < 16u)
    {
        return VK_NULL_HANDLE;
    }

    if (!EnsureViewportTargets(widthPx, heightPx))
    {
        return VK_NULL_HANDLE;
    }

    const uint32_t slot = ActiveViewportSlot_;
    ActiveViewportSlot_ = (ActiveViewportSlot_ + 1u) % kViewportSlots;

    // Wait only for this slot's command buffer from 2 frames ago
    if (ViewportCmd_[slot].CmdBuffer != VK_NULL_HANDLE)
    {
        if (ViewportCmd_[slot].TimelineSignal > 0ull)
        {
            (void)Interchange_->AwaitTimelineTick(ViewportCmd_[slot].TimelineSignal);
        }
        Interchange_->FreeCommandBuffer(ViewportCmd_[slot].CmdBuffer);
        ViewportCmd_[slot] = {};
    }

    // Build exact Frontier OrthonormalCameraBasis matching SurfelPrimaryCameraRay subpixel-for-subpixel
    GeometricRaster::PerspectiveCameraBasis camSized = camera;
    camSized.ViewportWidthPx  = ViewportW_;
    camSized.ViewportHeightPx = ViewportH_;
    const auto basis = GeometricRaster::ComputeCameraBasis(camSized);

    const bool hasGBuf = (optionalGBufPosMatView != VK_NULL_HANDLE);
    VehiclePlumeCameraRecord camU {};
    camU.CamOriginTanX   = { basis.CameraOrigin.X, basis.CameraOrigin.Y, basis.CameraOrigin.Z, basis.TanHalfFovX };
    camU.CamRightTanY    = { basis.RightAxis.X,    basis.RightAxis.Y,    basis.RightAxis.Z,    basis.TanHalfFovY };
    camU.CamUpNearZ      = { basis.UpAxis.X,       basis.UpAxis.Y,       basis.UpAxis.Z,       basis.NearClip };
    camU.CamForwardFarZ  = { basis.ForwardAxis.X,  basis.ForwardAxis.Y,  basis.ForwardAxis.Z,  basis.FarClip };
    camU.SkyAmbientPad   = { skyAmbientRadiance.R, skyAmbientRadiance.G, skyAmbientRadiance.B, hasGBuf ? 1.0f : 0.0f };
    camU.ExtentsAndFrame = { ViewportW_, ViewportH_, TraceW_, TraceH_ };
    camU.FrameAndScale   = { frameIndex, 2u, 0u, 0u };
    std::memcpy(BufCameraUbo_[slot].HostAddress, &camU, sizeof(camU));

    // Update static pre-allocated March + Composite sets (ZERO vkAllocateDescriptorSets!)
    VkDevice dev = Interchange_->AccessDevice();
    const VkImageView posView = hasGBuf ? optionalGBufPosMatView : ImgDummyPos_.ViewHandle;
    const uint32_t    curSt   = StateParity_;

    {
        VkDescriptorBufferInfo bCam  { BufCameraUbo_[slot].BufferHandle, 0ull, sizeof(VehiclePlumeCameraRecord) };
        VkDescriptorBufferInfo bPlm  { BufPlumeUbo_.BufferHandle,        0ull, sizeof(VehiclePlumeUniformRecord) };
        VkDescriptorImageInfo  iThm  { VK_NULL_HANDLE, ImgThermo_[curSt].ViewHandle, VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo  sLat  { LatticeSampler_, VK_NULL_HANDLE, VK_IMAGE_LAYOUT_UNDEFINED };
        VkDescriptorImageInfo  iPos  { VK_NULL_HANDLE, posView,                      VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorBufferInfo bCov  { BufCoverage_.BufferHandle,        0ull, VK_WHOLE_SIZE };
        VkDescriptorImageInfo  iDst  { VK_NULL_HANDLE, ImgMarch_[slot].ViewHandle,   VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo  iLgt  { VK_NULL_HANDLE, ImgLight_.ViewHandle,         VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorBufferInfo bFl   { BufFireLightUbo_.BufferHandle,    0ull, sizeof(VehiclePlumeFireLightRecord) };
        VkDescriptorImageInfo  iDet  { VK_NULL_HANDLE, ImgDetail_.ViewHandle,        VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL };
        VkDescriptorImageInfo  sDet  { DetailSampler_, VK_NULL_HANDLE, VK_IMAGE_LAYOUT_UNDEFINED };

        std::array<VkWriteDescriptorSet, 11u> ws {};
        ws[0]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  0u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bCam, nullptr };
        ws[1]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  1u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bPlm, nullptr };
        ws[2]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  2u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iThm,   nullptr, nullptr };
        ws[3]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  3u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLER,        &sLat,   nullptr, nullptr };
        ws[4]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  4u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iPos,   nullptr, nullptr };
        ws[5]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  5u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, nullptr, &bCov, nullptr };
        ws[6]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  6u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  &iDst,   nullptr, nullptr };
        ws[7]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  7u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iLgt,   nullptr, nullptr };
        ws[8]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  8u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bFl,  nullptr };
        ws[9]  = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot],  9u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iDet,   nullptr, nullptr };
        ws[10] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsMarch_[slot], 10u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLER,        &sDet,   nullptr, nullptr };
        vkUpdateDescriptorSets(dev, static_cast<uint32_t>(ws.size()), ws.data(), 0u, nullptr);
    }

    {
        VkDescriptorBufferInfo bCam  { BufCameraUbo_[slot].BufferHandle, 0ull, sizeof(VehiclePlumeCameraRecord) };
        VkDescriptorBufferInfo bPlm  { BufPlumeUbo_.BufferHandle,        0ull, sizeof(VehiclePlumeUniformRecord) };
        VkDescriptorImageInfo  iWld  { VK_NULL_HANDLE, worldDisplayView,                  VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL };
        VkDescriptorImageInfo  iMrc  { VK_NULL_HANDLE, ImgMarch_[slot].ViewHandle,        VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo  sClp  { LinearClampSampler_, VK_NULL_HANDLE,               VK_IMAGE_LAYOUT_UNDEFINED };
        VkDescriptorImageInfo  iPos  { VK_NULL_HANDLE, posView,                           VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo  iLgt  { VK_NULL_HANDLE, ImgLight_.ViewHandle,              VK_IMAGE_LAYOUT_GENERAL };
        VkDescriptorImageInfo  sLat  { LatticeSampler_, VK_NULL_HANDLE,                   VK_IMAGE_LAYOUT_UNDEFINED };
        VkDescriptorBufferInfo bFl   { BufFireLightUbo_.BufferHandle,    0ull, sizeof(VehiclePlumeFireLightRecord) };
        VkDescriptorImageInfo  iOut  { VK_NULL_HANDLE, ImgCompositeOut_[slot].ViewHandle, VK_IMAGE_LAYOUT_GENERAL };

        std::array<VkWriteDescriptorSet, 10u> ws {};
        ws[0] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 0u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bCam, nullptr };
        ws[1] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 1u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bPlm, nullptr };
        ws[2] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 2u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iWld,   nullptr, nullptr };
        ws[3] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 3u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iMrc,   nullptr, nullptr };
        ws[4] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 4u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLER,        &sClp,   nullptr, nullptr };
        ws[5] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 5u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iPos,   nullptr, nullptr };
        ws[6] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 6u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE,  &iLgt,   nullptr, nullptr };
        ws[7] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 7u, 0u, 1u, VK_DESCRIPTOR_TYPE_SAMPLER,        &sLat,   nullptr, nullptr };
        ws[8] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 8u, 0u, 1u, VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER, nullptr, &bFl,  nullptr };
        ws[9] = { VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, nullptr, SetsComposite_[slot], 9u, 0u, 1u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,  &iOut,   nullptr, nullptr };
        vkUpdateDescriptorSets(dev, static_cast<uint32_t>(ws.size()), ws.data(), 0u, nullptr);
    }

    VkCommandBuffer cmd = Interchange_->BeginSingleTimeCommands();
    if (cmd == VK_NULL_HANDLE) return VK_NULL_HANDLE;

    // Ensure prior transport & world render writes are visible to March + Composite
    VkMemoryBarrier preBarrier {};
    preBarrier.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    preBarrier.srcAccessMask = VK_ACCESS_SHADER_WRITE_BIT | VK_ACCESS_TRANSFER_WRITE_BIT;
    preBarrier.dstAccessMask = VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT;
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT | VK_PIPELINE_STAGE_TRANSFER_BIT,
                         VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, 0u, 1u, &preBarrier, 0u, nullptr, 0u, nullptr);

    // 1. Half-resolution coverage-clipped PlumeMarch
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeMarch_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeMarch_.PipeLayout, 0u, 1u, &SetsMarch_[slot], 0u, nullptr);
    vkCmdDispatch(cmd, (TraceW_ + 7u) / 8u, (TraceH_ + 7u) / 8u, 1u);

    // Transition ImgCompositeOut_[slot] -> GENERAL + wait for March write
    VkImageMemoryBarrier toGen {};
    toGen.sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
    toGen.srcAccessMask       = CompositeLayoutInit_[slot] ? VK_ACCESS_SHADER_READ_BIT : 0u;
    toGen.dstAccessMask       = VK_ACCESS_SHADER_WRITE_BIT;
    toGen.oldLayout           = CompositeLayoutInit_[slot] ? VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL : VK_IMAGE_LAYOUT_UNDEFINED;
    toGen.newLayout           = VK_IMAGE_LAYOUT_GENERAL;
    toGen.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    toGen.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    toGen.image               = ImgCompositeOut_[slot].ImageHandle;
    toGen.subresourceRange    = { VK_IMAGE_ASPECT_COLOR_BIT, 0u, 1u, 0u, 1u };
    VkMemoryBarrier marchToComp {};
    marchToComp.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    marchToComp.srcAccessMask = VK_ACCESS_SHADER_WRITE_BIT;
    marchToComp.dstAccessMask = VK_ACCESS_SHADER_READ_BIT;
    vkCmdPipelineBarrier(cmd,
                         VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT | VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT,
                         VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         0u, 1u, &marchToComp, 0u, nullptr, 1u, &toGen);
    CompositeLayoutInit_[slot] = true;

    // 2. Full-resolution bilinear composite + volumetric tarmac smoke shadow & fire bounce
    vkCmdBindPipeline(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeComposite_.Pipeline);
    vkCmdBindDescriptorSets(cmd, VK_PIPELINE_BIND_POINT_COMPUTE, PipeComposite_.PipeLayout, 0u, 1u, &SetsComposite_[slot], 0u, nullptr);
    vkCmdDispatch(cmd, (ViewportW_ + 7u) / 8u, (ViewportH_ + 7u) / 8u, 1u);

    // Transition ImgCompositeOut_[slot] -> SHADER_READ_ONLY_OPTIMAL for SwapchainPresenter.PresentImageView
    VkImageMemoryBarrier toPresent {};
    toPresent.sType               = VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER;
    toPresent.srcAccessMask       = VK_ACCESS_SHADER_WRITE_BIT;
    toPresent.dstAccessMask       = VK_ACCESS_SHADER_READ_BIT;
    toPresent.oldLayout           = VK_IMAGE_LAYOUT_GENERAL;
    toPresent.newLayout           = VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL;
    toPresent.srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    toPresent.dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED;
    toPresent.image               = ImgCompositeOut_[slot].ImageHandle;
    toPresent.subresourceRange    = { VK_IMAGE_ASPECT_COLOR_BIT, 0u, 1u, 0u, 1u };
    vkCmdPipelineBarrier(cmd, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT,
                         VK_PIPELINE_STAGE_FRAGMENT_SHADER_BIT | VK_PIPELINE_STAGE_TRANSFER_BIT,
                         0u, 0u, nullptr, 0u, nullptr, 1u, &toPresent);

    ViewportCmd_[slot].CmdBuffer      = cmd;
    ViewportCmd_[slot].TimelineSignal = Interchange_->DispatchCommandBufferAsync(cmd);
    return ImgCompositeOut_[slot].ViewHandle;
}
#endif

} // namespace Frontier::SimulationSpace::Fluid
