/*============================================================================================================================================
                                                   VEHICLETYREFLUIDCOUPLING.CPP
============================================================================================================================================*/
// 🧩 High-FPS Infinite World-Space 4-Wheel Tyre Smoke & Fire Coupling + Automatic Dynamic GI Fire Lighting

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/Fluid/VehicleTyreFluidCoupling.h"
#include "Engine/SimulationSpace/PhysicsSpace/RigidBodyDynamics.h"

#include <algorithm>
#include <cmath>

namespace Frontier::SimulationSpace::Fluid
{

//------------------------------------------------------------------------------------------------------------------------
//                                                LIFECYCLE & CONFIGURATION
//------------------------------------------------------------------------------------------------------------------------

VehicleTyreFluidCoupling::~VehicleTyreFluidCoupling()
{
    Teardown();
}

#if FRONTIER_FLUID_HAS_VULKAN
bool VehicleTyreFluidCoupling::AttachVulkanInterchange(GeometricRaster::VulkanInterchange* interchange) noexcept
{
    return Executor_.AttachVulkanInterchange(interchange);
}
#endif

void VehicleTyreFluidCoupling::ConfigureTyreFluidStepSettings() noexcept
{
    StepSettings_ = {};
    StepSettings_.Boundary             = FluidBoundaryOrdinal::InfiniteFloor;
    StepSettings_.Dissipation          = 0.986f; // Lingering rubber smoke trail in world space
    StepSettings_.Buoyancy             = 2.15f;  // Hot tyre smoke & flames rise cleanly off the tarmac
    StepSettings_.Gravity              = 0.14f;  // Cool dense tyre smoke hugs asphalt before lifting
    StepSettings_.AmbientTemperature   = 0.0f;
    StepSettings_.Cooling              = 0.58f;  // Natural flame-to-soot thermal cooling
    StepSettings_.Combustion           = 1.65f;  // Volatile rubber fuel ignites into hot buoyant flames
    StepSettings_.Expansion            = 0.85f;  // Thermal expansion pressure impulse in burning rubber
    StepSettings_.FireThreshold        = 1.15f;
    StepSettings_.FireSoftness         = 2.65f;
    StepSettings_.Vorticity            = Config_.VorticityConfinement;
    StepSettings_.ForceResponse        = 1.0f;
    StepSettings_.PressureIterations   = std::clamp(Config_.PressureIterations, 4u, 24u);
}

bool VehicleTyreFluidCoupling::Initialize(
    const VehicleTyreFluidConfiguration& config,
    const std::array<float, 3>& initialVehiclePosZUp,
    const std::filesystem::path& compiledShaderDirectory)
{
    Teardown();
    Config_ = config;
    ConfigureTyreFluidStepSettings();

    const float halfHeightY = static_cast<float>(Config_.GridCells[1]) * Config_.CellSizeMeters * 0.5f;
    const std::array<float, 3> initialCentreYUp {
        initialVehiclePosZUp[0],
        initialVehiclePosZUp[2] + halfHeightY - Config_.CellSizeMeters * 0.5f,
        -initialVehiclePosZUp[1]
    };

    if (!Executor_.Initialize(Config_.GridCells, Config_.CellSizeMeters, initialCentreYUp, compiledShaderDirectory))
    {
        return false;
    }
    Executor_.SetUseMacCormackAdvection(Config_.UseMacCormack);
    Executor_.SetIdleEarlyOutEnabled(Config_.EnableIdleEarlyOut, Config_.IdleSleepGraceSec);
    Executor_.SetFixedStepRateHz(Config_.FixedFluidStepHz);

    // Initialize headless CPU fallback state lazily only if not GPU-backed (keeps GPU-backed memory footprint tiny)
    if (!Executor_.InspectTelemetry().RealGpuDispatched &&
        Executor_.InspectTelemetry().Route == FluidExecutionRoute::HeadlessCpuMirror)
    {
        HeadlessState_.InitializeFixed(Config_.GridCells, Config_.CellSizeMeters, initialCentreYUp);
    }

    PrevBlowoutActive_  = { false, false, false, false };
    BlowoutBurstTimer_  = { 0.0f, 0.0f, 0.0f, 0.0f };
    SimClockSeconds_    = 0.0;
    LastGiLightCount_   = 0u;
    Telemetry_          = {};
    Telemetry_.GridCentreYUp = initialCentreYUp;
    Initialized_        = true;
    return true;
}

void VehicleTyreFluidCoupling::Teardown() noexcept
{
    Executor_.Teardown();
    HeadlessState_       = {};
    ActiveSourceCount_   = 0u;
    ActiveColliderCount_ = 0u;
    Telemetry_           = {};
    LastGiLightCount_    = 0u;
    Initialized_         = false;
}

//------------------------------------------------------------------------------------------------------------------------
//                                           4-WHEEL TYRE-TO-FLUID COUPLING
//------------------------------------------------------------------------------------------------------------------------

void VehicleTyreFluidCoupling::StepFromVehicleReading(
    const PhysicsSpace::VehicleReading& vehicleReading,
    float deltaTimeSeconds,
    GeometricRaster::WorldSceneSpecification* optionalWorldScene)
{
    StepFromVehicleCorners(
        vehicleReading.WorldPositionMeters,
        vehicleReading.WorldOrientation,
        vehicleReading.LinearVelocityWorldMps,
        std::span<const PhysicsSpace::WheelCornerReading, 4u>(vehicleReading.Corners),
        deltaTimeSeconds,
        optionalWorldScene);
}

void VehicleTyreFluidCoupling::StepFromVehicleCorners(
    const Mathematics::Axis3D& chassisPosZUp,
    const PhysicsSpace::RigidOrientationQuaternion& chassisOrientZUp,
    const Mathematics::Axis3D& chassisLinearVelZUp,
    std::span<const PhysicsSpace::WheelCornerReading, 4u> corners,
    float deltaTimeSeconds,
    GeometricRaster::WorldSceneSpecification* optionalWorldScene)
{
    if (!Initialized_ || deltaTimeSeconds <= 0.0f)
    {
        return;
    }

    const float dt = std::clamp(deltaTimeSeconds, 1.0f / 240.0f, 1.0f / 15.0f);
    SimClockSeconds_ += static_cast<double>(dt);

    // 1. Build 2 moving vehicle fuselage colliders in Y-up fluid coordinates so smoke wraps around fenders & cabin
    ActiveColliderCount_ = 0u;
    if (Config_.EnableChassisColliders)
    {
        const Mathematics::Axis3D fwdWorldZUp = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
            chassisOrientZUp, Mathematics::Axis3D{ 1.0f, 0.0f, 0.0f });
        const Mathematics::Axis3D upWorldZUp  = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
            chassisOrientZUp, Mathematics::Axis3D{ 0.0f, 0.0f, 1.0f });

        const Mathematics::Axis3D frontSphereZUp = chassisPosZUp + fwdWorldZUp * 0.95f + upWorldZUp * 0.55f;
        const Mathematics::Axis3D rearSphereZUp  = chassisPosZUp - fwdWorldZUp * 0.95f + upWorldZUp * 0.62f;

        ActiveColliders_[0u] = { WorldZUpToFluidYUp(frontSphereZUp), 0.88f };
        ActiveColliders_[1u] = { WorldZUpToFluidYUp(rearSphereZUp),  0.92f };
        ActiveColliderCount_ = 2u;
    }

    // 2. Relocate the infinite rolling world-space volume by exact whole-cell integer shifts (keeps smoke anchored in world!)
    const float halfHeightY = static_cast<float>(Config_.GridCells[1]) * Config_.CellSizeMeters * 0.5f;
    const std::array<float, 3> targetCentreYUp {
        chassisPosZUp.X,
        chassisPosZUp.Z + halfHeightY - Config_.CellSizeMeters * 0.5f,
        -chassisPosZUp.Y
    };
    const auto colliderSpan = std::span<const FluidColliderSphere>(ActiveColliders_.data(), ActiveColliderCount_);
    (void)Executor_.RelocateWorldGrid(HeadlessState_, targetCentreYUp, StepSettings_.Boundary, colliderSpan);

    // 3. Build per-wheel contact-patch pyrolysis smoke & tyre fire sources (up to 4 wheels + 1 rear slipstream wake)
    static constexpr const char* kCornerSourceIds[4u] = {
        "tyre_fl", "tyre_fr", "tyre_rl", "tyre_rr"
    };

    ActiveSourceCount_               = 0u;
    uint32_t activeSmokeWheels       = 0u;
    uint32_t activeFireWheels        = 0u;
    float    totalSmokeFlux          = 0.0f;
    float    peakFireIntensity01     = 0.0f;
    float    peakTreadTempK          = 293.15f;

    for (uint32_t i = 0u; i < 4u; ++i)
    {
        const PhysicsSpace::WheelCornerReading& w = corners[i];
        peakTreadTempK      = std::max(peakTreadTempK, w.TreadTempKelvin);
        peakFireIntensity01 = std::max(peakFireIntensity01, w.TireFireIntensity01);

        // Detect blowout edge trigger for short high-pressure pneumatic burst puff
        if (w.BlowoutActive && !PrevBlowoutActive_[i])
        {
            BlowoutBurstTimer_[i] = 0.55f;
        }
        PrevBlowoutActive_[i] = w.BlowoutActive;
        if (BlowoutBurstTimer_[i] > 0.0f)
        {
            BlowoutBurstTimer_[i] = std::max(0.0f, BlowoutBurstTimer_[i] - dt);
        }

        const float smokeFlux  = std::max(0.0f, w.SmokeEmissionRate) + ((BlowoutBurstTimer_[i] > 0.0f) ? 1.45f : 0.0f);
        const float fireLevel  = std::clamp(w.TireFireIntensity01, 0.0f, 1.0f);
        const float fuelFlux   = std::max(0.0f, w.FireFuelRate);
        const bool  isSmoking  = smokeFlux > 0.015f;
        const bool  isBurning  = (fireLevel > 0.015f) || (fuelFlux > 0.03f);

        if (isSmoking) ++activeSmokeWheels;
        if (isBurning) ++activeFireWheels;
        totalSmokeFlux += smokeFlux;

        if (!isSmoking && !isBurning)
        {
            continue;
        }

        // World contact patch position (fallback to rotated wheel hub if momentarily airborne while burning!)
        Mathematics::Axis3D emitPosZUp = w.InContact
            ? (w.ContactPointWorldM + Mathematics::Axis3D{ 0.0f, 0.0f, 0.14f })
            : (chassisPosZUp + PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(chassisOrientZUp, w.WheelHubLocalMeters));

        // Ejection velocity: opposite contact-patch slip direction + wheel-spin aerodynamic lift + buoyant rise
        const Mathematics::Axis3D slipVelZUp = w.GroundSlipVelocityWorldMps;
        const float wheelLiftMps = std::clamp(std::fabs(w.AngularVelocityRadS) * 0.06f, 0.35f, 3.8f) + fireLevel * 2.4f;
        Mathematics::Axis3D ejectVelZUp {
            chassisLinearVelZUp.X * 0.25f - slipVelZUp.X * 0.42f,
            chassisLinearVelZUp.Y * 0.25f - slipVelZUp.Y * 0.42f,
            wheelLiftMps
        };

        // Clamp ejection speed for CFL numerical stability on the rolling world grid
        const float velMag = std::sqrt(ejectVelZUp.X * ejectVelZUp.X + ejectVelZUp.Y * ejectVelZUp.Y + ejectVelZUp.Z * ejectVelZUp.Z);
        if (velMag > 14.0f)
        {
            const float invScale = 14.0f / velMag;
            ejectVelZUp.X *= invScale;
            ejectVelZUp.Y *= invScale;
            ejectVelZUp.Z *= invScale;
        }

        // Thermal buoyancy + ignition temperature rate (FluidInjectCompute integrates state += dt * mask * rate)
        const float tempExcessNorm = std::clamp((w.FlashTempKelvin - 400.0f) / 260.0f, 0.0f, 1.0f);
        const float fluidTemp      = isBurning
            ? (6.0f + fireLevel * Config_.FireTempGain)
            : (1.2f + tempExcessNorm * 2.6f);
        const float fluidFuel      = isBurning
            ? std::clamp(fuelFlux * Config_.FireFuelGain + fireLevel * 6.5f, 1.0f, 18.0f)
            : 0.0f;

        FluidReleaseSourceParameters& src = ActiveSources_[ActiveSourceCount_++];
        src                = {};
        src.SourceId       = kCornerSourceIds[i];
        src.Enabled        = true;
        src.Shape          = ReleaseSourceShapeOrdinal::Sphere;
        src.PositionMeters = WorldZUpToFluidYUp(emitPosZUp);
        src.RadiusMeters   = std::clamp(0.42f + smokeFlux * 0.10f + fireLevel * 0.16f, 0.36f, 0.72f);
        src.VelocityMps    = WorldZUpToFluidYUp(ejectVelZUp);
        src.Orientation    = { 0.0f, 1.0f, 0.0f };
        src.Density        = std::clamp(smokeFlux * Config_.SmokeGain + fireLevel * 3.5f, 0.0f, 18.0f);
        src.Temperature    = fluidTemp;
        src.Fuel           = fluidFuel;
        src.Jitter         = 0.35f + fireLevel * 0.25f;
        src.PulseSeconds   = (BlowoutBurstTimer_[i] > 0.0f) ? 0.12f : 0.0f;
        src.EnvelopeWeight = 1.0f;
    }

    // 4. Optional rear aerodynamic slipstream wake source when car is moving while smoking
    const float speedMps = std::sqrt(
        chassisLinearVelZUp.X * chassisLinearVelZUp.X +
        chassisLinearVelZUp.Y * chassisLinearVelZUp.Y);
    if (Config_.WakeSlipstreamGain > 1.0e-4f && speedMps > 6.0f &&
        (ActiveSourceCount_ > 0u || Executor_.QueryHasActiveFluid()) && ActiveSourceCount_ < ActiveSources_.size())
    {
        const Mathematics::Axis3D fwdWorldZUp = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
            chassisOrientZUp, Mathematics::Axis3D{ 1.0f, 0.0f, 0.0f });
        const Mathematics::Axis3D wakePosZUp  = chassisPosZUp - fwdWorldZUp * 2.15f + Mathematics::Axis3D{ 0.0f, 0.0f, 0.55f };
        const Mathematics::Axis3D wakeVelZUp  {
            chassisLinearVelZUp.X * Config_.WakeSlipstreamGain,
            chassisLinearVelZUp.Y * Config_.WakeSlipstreamGain,
            std::clamp(speedMps * 0.07f, 0.3f, 2.2f)
        };

        FluidReleaseSourceParameters& wake = ActiveSources_[ActiveSourceCount_++];
        wake                = {};
        wake.SourceId       = "chassis_rear_wake";
        wake.Enabled        = true;
        wake.Shape          = ReleaseSourceShapeOrdinal::Sphere;
        wake.PositionMeters = WorldZUpToFluidYUp(wakePosZUp);
        wake.RadiusMeters   = 0.72f;
        wake.VelocityMps    = WorldZUpToFluidYUp(wakeVelZUp);
        wake.Orientation    = { 0.0f, 1.0f, 0.0f };
        wake.Density        = 0.0f; // Velocity-only wake vortex (adds zero spurious smoke!)
        wake.Temperature    = 0.08f;
        wake.Fuel           = 0.0f;
        wake.Jitter         = 0.25f;
        wake.EnvelopeWeight = 1.0f;
    }

    // 5. Step FluidVulkanGpuExecutor (0.00 ms early-out when idle; 30 Hz decoupled compute when active)
    const auto sourceSpan = std::span<const FluidReleaseSourceParameters>(ActiveSources_.data(), ActiveSourceCount_);
    Executor_.ExecuteStep(HeadlessState_, StepSettings_, sourceSpan, {}, colliderSpan, dt);

    // 6. Automatically register / update / remove burning-tyre dynamic GI point lights in WorldSceneSpecification
    uint32_t giLightCount = 0u;
    if (Config_.EnableGiFireLights && optionalWorldScene != nullptr)
    {
        giLightCount = SynchronizeGiFireLights(corners, *optionalWorldScene);
    }

    // 7. Export live telemetry
    const auto& execTel               = Executor_.InspectTelemetry();
    Telemetry_.ActiveSmokeWheels      = activeSmokeWheels;
    Telemetry_.ActiveFireWheels       = activeFireWheels;
    Telemetry_.RegisteredGiFireLights = giLightCount;
    Telemetry_.ActiveSourceCount      = ActiveSourceCount_;
    Telemetry_.ActiveColliderCount    = ActiveColliderCount_;
    Telemetry_.ResidentSparseTiles    = execTel.ResidentSparseTiles;
    Telemetry_.RelocationCount        = execTel.RelocationCount;
    Telemetry_.FluidStepCount         = execTel.CompletedTicks;
    Telemetry_.IdleSkippedTicks       = execTel.IdleSkippedTicks;
    Telemetry_.TotalSmokeFlux         = totalSmokeFlux;
    Telemetry_.PeakFireIntensity01    = peakFireIntensity01;
    Telemetry_.PeakTreadTempKelvin    = peakTreadTempK;
    Telemetry_.FluidActive            = execTel.HasActiveFluid;
    Telemetry_.GpuResident            = execTel.RealGpuDispatched;
    Telemetry_.GridCentreYUp          = Executor_.QueryCentreMeters();
}

//------------------------------------------------------------------------------------------------------------------------
//                                       AUTOMATIC DYNAMIC GI FIRE LIGHT REGISTRATION
//------------------------------------------------------------------------------------------------------------------------

uint32_t VehicleTyreFluidCoupling::SynchronizeGiFireLights(
    std::span<const PhysicsSpace::WheelCornerReading, 4u> corners,
    GeometricRaster::WorldSceneSpecification& worldScene) noexcept
{
    // Remove previous tick's tyre-fire lights only (leaves all scene lamps, headlights, sun, and static probes intact!)
    auto& lights = worldScene.PointLights;
    const size_t prevSize = lights.size();
    lights.erase(
        std::remove_if(
            lights.begin(),
            lights.end(),
            [](const GeometricRaster::DirectPointLightSpec& light) noexcept
            {
                return light.LightRigGroupId == kTyreFireLightRigGroupId;
            }),
        lights.end());
    const bool removedAny = (lights.size() != prevSize);

    uint32_t addedLights = 0u;
    const float t = static_cast<float>(SimClockSeconds_);

    for (uint32_t i = 0u; i < 4u; ++i)
    {
        const PhysicsSpace::WheelCornerReading& w = corners[i];
        // Emit dynamic GI light for burning rubber flames (TireFireIntensity01 > 0.01) OR glowing red-hot embers (>585 K)
        const float emberGlow = std::clamp((w.TreadTempKelvin - 585.0f) / 110.0f, 0.0f, 0.25f);
        const float firePower = std::max(std::clamp(w.TireFireIntensity01, 0.0f, 1.0f), emberGlow);
        if (firePower <= 0.01f)
        {
            continue;
        }

        // Organic multi-harmonic flame flicker (distinct phase per wheel corner)
        const float phase = static_cast<float>(i) * 1.93f;
        const float flicker = 0.84f
            + 0.11f * std::sin(t * 17.3f + phase)
            + 0.05f * std::sin(t * 31.7f + phase * 2.1f);

        GeometricRaster::DirectPointLightSpec fireLight {};
        fireLight.PositionWorld = {
            w.ContactPointWorldM.X,
            w.ContactPointWorldM.Y,
            w.ContactPointWorldM.Z + 0.34f + firePower * 0.22f
        };
        fireLight.RangeMeters     = 5.5f + firePower * 12.5f; // Up to 18 m dynamic illumination over tarmac, fenders & surroundings
        fireLight.Color           = {
            1.00f,
            0.36f + firePower * 0.22f,
            0.07f + firePower * 0.09f
        };
        fireLight.Intensity       = (6.0f + firePower * 54.0f) * flicker;
        fireLight.RadiusMeters    = 0.28f + firePower * 0.18f; // Soft GGX area-sphere reflection on wet tarmac & car paint
        fireLight.Mobility        = GeometricRaster::LightMobility::Dynamic;
        fireLight.LightRigGroupId = kTyreFireLightRigGroupId;

        lights.push_back(fireLight);
        ++addedLights;
    }

    // Increment DynamicLightGeneration whenever fire lights are active or just extinguished — 0 StaticLightGeneration rebake!
    if (addedLights > 0u || removedAny)
    {
        worldScene.DynamicLightGeneration += 1ull;
    }
    LastGiLightCount_ = addedLights;
    return addedLights;
}

void VehicleTyreFluidCoupling::ClearGiFireLights(GeometricRaster::WorldSceneSpecification& worldScene) noexcept
{
    auto& lights = worldScene.PointLights;
    const size_t prevSize = lights.size();
    lights.erase(
        std::remove_if(
            lights.begin(),
            lights.end(),
            [](const GeometricRaster::DirectPointLightSpec& light) noexcept
            {
                return light.LightRigGroupId == kTyreFireLightRigGroupId;
            }),
        lights.end());
    if (lights.size() != prevSize)
    {
        worldScene.DynamicLightGeneration += 1ull;
    }
    LastGiLightCount_ = 0u;
}

} // namespace Frontier::SimulationSpace::Fluid
