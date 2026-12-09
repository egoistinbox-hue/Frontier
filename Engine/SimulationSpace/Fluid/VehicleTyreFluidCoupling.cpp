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
    StepSettings_.Dissipation          = 0.988f; // Natural lingering rubber smoke trail (rises & vents cleanly through open sky)
    StepSettings_.VelocityDissipation  = 0.984f; // Essential momentum decay so vortices settle smoothly after drifting stops
    StepSettings_.Buoyancy             = 11.20f; // Genuine Boussinesq thermal convection so warm rubber smoke billows upward
    StepSettings_.Gravity              = 0.030f; // Keeps cool heavy vapour grounded briefly at contact before buoyant lift dominates
    StepSettings_.AmbientTemperature   = 0.0f;
    StepSettings_.Cooling              = 0.30f;  // Sustains thermal buoyancy across 3+ seconds of rising drift wake
    StepSettings_.Combustion           = 1.65f;  // Volatile rubber fuel ignites into hot buoyant flames
    StepSettings_.Expansion            = 0.85f;  // Thermal expansion pressure impulse in burning rubber
    StepSettings_.FireThreshold        = 1.15f;
    StepSettings_.FireSoftness         = 2.65f;
    StepSettings_.Vorticity            = Config_.VorticityConfinement;
    StepSettings_.ForceResponse        = 0.68f;  // Self-saturating eddy & wheel-spin force ceiling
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

    PrevBlowoutActive_     = { false, false, false, false };
    BlowoutBurstTimer_     = { 0.0f, 0.0f, 0.0f, 0.0f };
    PrevWheelEmitPosYUp_   = {};
    PrevBurnAnchorYUp_     = {};
    PrevArchEmitPosYUp_    = {};
    WheelEmitStreakActive_ = { false, false, false, false };
    BurnStreakActive_      = { false, false, false, false };
    ArchEmitStreakActive_  = { false, false, false, false };
    LastCommittedSteps_    = 0ull;
    WheelEmission_         = {};
    ActiveForceRecords_    = {};
    ActiveForceCount_      = 0u;
    TurbulenceEnvelope_    = 0.0f;
    SimClockSeconds_       = 0.0;
    LastGiLightCount_      = 0u;
    Telemetry_             = {};
    Telemetry_.GridCentreYUp = initialCentreYUp;
    Initialized_           = true;
    return true;
}

void VehicleTyreFluidCoupling::ConfigurePresentationOrdinal(const uint64_t Ordinal) noexcept
{
    Executor_.ConfigurePresentationOrdinal(Ordinal);
}

void VehicleTyreFluidCoupling::Teardown() noexcept
{
    Executor_.Teardown();
    HeadlessState_       = {};
    ActiveSourceCount_   = 0u;
    ActiveForceCount_    = 0u;
    ActiveColliderCount_ = 0u;
    TurbulenceEnvelope_  = 0.0f;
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

    // 1. Project the moving chassis OBB into Y-up fluid coordinates, retaining pitch, roll and yaw.
    const Mathematics::Axis3D fwdWorldZUp = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
        chassisOrientZUp, Mathematics::Axis3D{ 1.0f, 0.0f, 0.0f });
    const Mathematics::Axis3D leftWorldZUp = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
        chassisOrientZUp, Mathematics::Axis3D{ 0.0f, 1.0f, 0.0f });
    const Mathematics::Axis3D upWorldZUp  = PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(
        chassisOrientZUp, Mathematics::Axis3D{ 0.0f, 0.0f, 1.0f });

    ActiveColliderCount_ = 0u;
    if (Config_.EnableChassisColliders)
    {
        ActiveChassisBox_.CentreMeters = WorldZUpToFluidYUp(chassisPosZUp + upWorldZUp * 0.40f);
        ActiveChassisBox_.Axes = {
            WorldZUpToFluidYUp(fwdWorldZUp), WorldZUpToFluidYUp(leftWorldZUp), WorldZUpToFluidYUp(upWorldZUp)
        };
        ActiveChassisBox_.HalfExtentMeters = { 2.15f, 0.78f, 0.48f };
        ActiveColliderCount_ = 1u;
    }

    // Forward live WorldScene sun direction into the half-res pre-integrated Sun/Zenith Transmittance pass
    if (optionalWorldScene != nullptr)
    {
        Executor_.SetSunLightParameters(
            WorldZUpToFluidYUp(optionalWorldScene->Sun.DirectionToSun),
            1.20f,
            1.95f);
    }

    // 2. Relocate the infinite rolling world-space volume by exact whole-cell integer shifts (keeps smoke anchored in world!)
    const float halfHeightY = static_cast<float>(Config_.GridCells[1]) * Config_.CellSizeMeters * 0.5f;
    const std::array<float, 3> targetCentreYUp {
        chassisPosZUp.X,
        chassisPosZUp.Z + halfHeightY - Config_.CellSizeMeters * 0.5f,
        -chassisPosZUp.Y
    };
    const FluidColliderBox* ChassisBox = InspectChassisBox();
    (void)Executor_.RelocateWorldGrid(HeadlessState_, targetCentreYUp, StepSettings_.Boundary, {}, ChassisBox);

    // 3. Build per-wheel contact-patch pyrolysis smoke & tyre fire sources using VehicleHmiPrototype's
    //    hysteresis onset (200W engage, 0.60 release, 0.05/0.08s ramp), tread fling momentum, and wheel-arch rising plumes!
    static constexpr const char* kCornerSourceIds[4u] = {
        "tyre_fl", "tyre_fr", "tyre_rl", "tyre_rr"
    };
    static constexpr const char* kArchSourceIds[4u] = {
        "arch_fl", "arch_fr", "arch_rl", "arch_rr"
    };
    ActiveSourceCount_               = 0u;
    uint32_t activeSmokeWheels       = 0u;
    uint32_t activeFireWheels        = 0u;
    uint32_t driftingWheels          = 0u;
    float    peakSmokeRate           = 0.0f;
    float    totalSmokeFlux          = 0.0f;
    float    peakFireIntensity01     = 0.0f;
    float    peakTreadTempK          = 293.15f;

    struct PendingArchPlume
    {
        uint32_t            CornerIdx = 0u;
        uint32_t            PrimarySourceIndex = 0u;
        float               Strength  = 0.0f;
        Mathematics::Axis3D PosZUp    {};
        Mathematics::Axis3D VelZUp    {};
        float               Temp      = 0.0f;
        float               Density   = 0.0f;
        float               RadiusM   = 0.38f;
    };
    std::array<PendingArchPlume, 4u> pendingArches {};
    uint32_t                         pendingArchCount = 0u;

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

        // Realistic emission (TyreSmokeEmissionLedger): genuine-slip gate with hysteresis, friction-power severity,
        // pyrolysis temperature ramp, and rubber-compound x surface-material pair yields. Grip rolling emits nothing.
        const float steerForSlipC = std::cos(w.SteerAngleRad);
        const float steerForSlipS = std::sin(w.SteerAngleRad);
        const Mathematics::Axis3D headingForSlipZUp = fwdWorldZUp * steerForSlipC + leftWorldZUp * steerForSlipS;
        const Mathematics::Axis3D slipVectorZUp = w.GroundSlipVelocityWorldMps;
        float longitudinalSlipMps = slipVectorZUp.X * headingForSlipZUp.X +
            slipVectorZUp.Y * headingForSlipZUp.Y + slipVectorZUp.Z * headingForSlipZUp.Z;
        float lateralSlipMps = slipVectorZUp.X * leftWorldZUp.X +
            slipVectorZUp.Y * leftWorldZUp.Y + slipVectorZUp.Z * leftWorldZUp.Z;
        if (std::hypot(longitudinalSlipMps, lateralSlipMps) < 1.0e-4f && w.SlipSpeedMps > 0.0f)
        {
            // Readings without a slip vector: attribute the combined speed to the dominant force direction.
            if (std::fabs(w.LateralForceN) > std::fabs(w.LongitudinalForceN)) lateralSlipMps = w.SlipSpeedMps;
            else longitudinalSlipMps = w.SlipSpeedMps;
        }

        TyreSmokeEmissionInput EmissionInput {};
        EmissionInput.ContactActive               = w.InContact;
        EmissionInput.VerticalLoadNewtons         = w.VerticalLoadNewtons;
        EmissionInput.LongitudinalSlipSpeedMps    = longitudinalSlipMps;
        EmissionInput.LateralSlipSpeedMps         = lateralSlipMps;
        EmissionInput.LongitudinalForceNewtons    = w.LongitudinalForceN;
        EmissionInput.LateralForceNewtons         = w.LateralForceN;
        EmissionInput.ContactPatchAreaSquareMeters = w.ContactPatchAreaM2;
        EmissionInput.FlashTemperatureKelvin      = w.FlashTempKelvin;
        EmissionInput.TreadTemperatureKelvin      = w.TreadTempKelvin;
        EmissionInput.UpstreamFireIntensity01     = w.TireFireIntensity01;
        EmissionInput.SurfaceCategory             = w.SurfaceCategory;
        const TyreSmokeEmissionReading Emission =
            WheelEmission_[i].Advance(EmissionInput, Config_.RubberCompound, dt);

        const float smokeFlux = Emission.RubberRatePerSecond + Emission.DustRatePerSecond +
            ((BlowoutBurstTimer_[i] > 0.0f) ? 1.45f : 0.0f);
        const float fireLevel      = std::clamp(std::max(w.TireFireIntensity01,
            Emission.FlameRatePerSecond / TyreSmokeEmissionLedger::CompactFlameRateMaximum), 0.0f, 1.0f);
        const float fuelFlux       = std::max(std::max(0.0f, w.FireFuelRate), Emission.FlameRatePerSecond);
        const bool  isSmoking      = smokeFlux > 0.015f;
        const bool  isBurning      = Emission.FireActive || (fireLevel > 0.015f) || (fuelFlux > 0.03f);
        if (isSmoking && Emission.LateralSlipShare > 0.5f) ++driftingWheels;
        peakSmokeRate = std::max(peakSmokeRate, smokeFlux);

        if (isSmoking) ++activeSmokeWheels;
        if (isBurning) ++activeFireWheels;
        totalSmokeFlux += smokeFlux;

        if (!isSmoking && !isBurning)
        {
            WheelEmitStreakActive_[i] = false;
            BurnStreakActive_[i]      = false;
            ArchEmitStreakActive_[i]  = false;
            continue;
        }
        if (!isBurning)
        {
            BurnStreakActive_[i] = false;
        }

        // Wheel heading & outward fender direction (even corners 0,2 = left +Y; odd corners 1,3 = right -Y)
        const float steerC = std::cos(w.SteerAngleRad);
        const float steerS = std::sin(w.SteerAngleRad);
        const Mathematics::Axis3D wheelHeadingZUp = fwdWorldZUp * steerC + leftWorldZUp * steerS;
        const float               sideSign        = ((i & 1u) == 0u) ? 1.0f : -1.0f;
        const Mathematics::Axis3D outwardZUp      = leftWorldZUp * sideSign;

        const float AxleOffsetSquared = w.WheelHubLocalMeters.X * w.WheelHubLocalMeters.X +
            w.WheelHubLocalMeters.Y * w.WheelHubLocalMeters.Y + w.WheelHubLocalMeters.Z * w.WheelHubLocalMeters.Z;
        const Mathematics::Axis3D axleWorldZUp = (w.InContact && AxleOffsetSquared < 1.0e-8f)
            ? w.ContactPointWorldM + upWorldZUp * 0.34f
            : chassisPosZUp + PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(chassisOrientZUp, w.WheelHubLocalMeters);

        // Guard against split-portal straddling where Jolt's ContactPointWorldM jumps 680 m into World B while chassis stays in World A
        const float contactToAxleDx = w.ContactPointWorldM.X - axleWorldZUp.X;
        const float contactToAxleDy = w.ContactPointWorldM.Y - axleWorldZUp.Y;
        const float contactToAxleDz = w.ContactPointWorldM.Z - axleWorldZUp.Z;
        const float contactToAxleDistSq = contactToAxleDx * contactToAxleDx + contactToAxleDy * contactToAxleDy + contactToAxleDz * contactToAxleDz;
        const bool  validLocalContact   = w.InContact && (AxleOffsetSquared < 1.0e-8f || contactToAxleDistSq <= (1.45f * 1.45f));
        const Mathematics::Axis3D emitPosZUp = validLocalContact
            ? (w.ContactPointWorldM + Mathematics::Axis3D{ 0.0f, 0.0f, 0.14f })
            : (axleWorldZUp - upWorldZUp * 0.20f);

        // Tread fling momentum (0.35 of surface speed, capped at 9 m/s) rearward along tread + wheel-arch outwash + spin lift
        const float estRadiusM    = 0.34f;
        const float surfaceSpeed  = w.AngularVelocityRadS * estRadiusM;
        const float CarriedSpeed = chassisLinearVelZUp.X * wheelHeadingZUp.X +
            chassisLinearVelZUp.Y * wheelHeadingZUp.Y + chassisLinearVelZUp.Z * wheelHeadingZUp.Z;
        const float treadFlingMps = std::clamp((surfaceSpeed - CarriedSpeed) * 0.35f, -9.0f, 9.0f);
        const Mathematics::Axis3D slipVelZUp = w.GroundSlipVelocityWorldMps;
        const float spinPhase     = static_cast<float>(SimClockSeconds_) *
            (9.5f + std::min(std::fabs(w.AngularVelocityRadS) * 0.24f, 18.0f)) + static_cast<float>(i) * 1.57f;
        const float wheelLiftMps  = std::clamp(std::fabs(w.AngularVelocityRadS) * 0.082f, 0.95f, 4.40f) +
            smokeFlux * 0.60f + fireLevel * 2.50f + 0.45f * std::sin(spinPhase);
        const float outwashMps    = (1.10f + smokeFlux * 0.80f + std::min(std::fabs(lateralSlipMps) * 0.16f, 2.00f)) *
            (0.85f + 0.28f * std::cos(spinPhase * 0.83f));

        Mathematics::Axis3D ejectVelZUp {
            chassisLinearVelZUp.X * 0.28f - wheelHeadingZUp.X * treadFlingMps - slipVelZUp.X * 0.30f + outwardZUp.X * outwashMps,
            chassisLinearVelZUp.Y * 0.28f - wheelHeadingZUp.Y * treadFlingMps - slipVelZUp.Y * 0.30f + outwardZUp.Y * outwashMps,
            wheelLiftMps
        };

        // Clamp ejection speed for CFL numerical stability on the rolling world grid
        const float velMag = std::sqrt(ejectVelZUp.X * ejectVelZUp.X + ejectVelZUp.Y * ejectVelZUp.Y + ejectVelZUp.Z * ejectVelZUp.Z);
        if (velMag > 15.0f)
        {
            const float invScale = 15.0f / velMag;
            ejectVelZUp.X *= invScale;
            ejectVelZUp.Y *= invScale;
            ejectVelZUp.Z *= invScale;
        }

        // Thermal buoyancy + compact flame seat heat (warm smoke stays strictly below FireThreshold * 0.65 while driving buoyant lift)
        const float tempExcessNorm = std::clamp(Emission.HeatAboveAmbientKelvin / 420.0f, 0.0f, 1.0f);
        const float fluidTemp      = isBurning
            ? (3.85f + fireLevel * (Config_.FireTempGain * 0.36f))
            : (0.58f + tempExcessNorm * 0.14f);
        const float fluidFuel      = isBurning
            ? std::clamp(fuelFlux * (Config_.FireFuelGain * 0.50f) + fireLevel * 3.20f, 0.85f, 7.80f)
            : 0.0f;
        const float totalDensity   = std::clamp(smokeFlux * Config_.SmokeGain + fireLevel * 3.8f, 0.0f, 18.0f);
        const float archShare      = (Config_.WheelArchPlumeShare > 0.01f && isSmoking)
            ? std::clamp(Config_.WheelArchPlumeShare, 0.0f, 0.45f)
            : 0.0f;

        const std::array<float, 3> currEmitYUp = WorldZUpToFluidYUp(emitPosZUp);

        FluidReleaseSourceParameters& src = ActiveSources_[ActiveSourceCount_++];
        src                = {};
        src.SourceId       = kCornerSourceIds[i];
        src.Enabled        = true;
        src.Shape          = ReleaseSourceShapeOrdinal::Sphere;
        src.PositionMeters = currEmitYUp;
        src.RadiusMeters   = std::clamp(0.44f + smokeFlux * 0.10f + fireLevel * 0.14f, 0.40f, 0.76f);
        src.VelocityMps    = WorldZUpToFluidYUp(ejectVelZUp);
        src.Orientation    = { 0.0f, 1.0f, 0.0f };
        src.Density        = totalDensity; // Transfer the arch share only when a secondary slot is available
        src.Temperature    = fluidTemp;
        src.Fuel           = fluidFuel;
        src.Jitter         = 0.42f + fireLevel * 0.25f;
        src.PulseSeconds   = (BlowoutBurstTimer_[i] > 0.0f) ? 0.12f : 0.0f;
        src.EnvelopeWeight = 1.0f;

        if (!isBurning && WheelEmitStreakActive_[i])
        {
            const std::array<float, 3> segDelta {
                PrevWheelEmitPosYUp_[i][0] - currEmitYUp[0],
                PrevWheelEmitPosYUp_[i][1] - currEmitYUp[1],
                PrevWheelEmitPosYUp_[i][2] - currEmitYUp[2]
            };
            const float segLen = std::sqrt(segDelta[0] * segDelta[0] + segDelta[1] * segDelta[1] + segDelta[2] * segDelta[2]);
            if (segLen >= 0.02f && segLen <= 2.80f)
            {
                src.Shape       = ReleaseSourceShapeOrdinal::SweptCapsule;
                src.Orientation = segDelta;
            }
        }

        if (isBurning)
        {
            // Air-facing sidewall / trailing tread seats; sweep continuously when driving at speed so burning tyres
            // never leave discrete beaded spheres, while keeping stationary SpherePair seats when parked.
            const Mathematics::Axis3D SidewallSeatZUp = axleWorldZUp + outwardZUp * 0.24f - upWorldZUp * (0.30f * estRadiusM);
            const Mathematics::Axis3D TrailingSeatZUp = axleWorldZUp - wheelHeadingZUp * (estRadiusM + 0.12f)
                - upWorldZUp * (0.15f * estRadiusM);
            const std::array<float, 3> burnAnchorYUp = WorldZUpToFluidYUp((SidewallSeatZUp + TrailingSeatZUp) * 0.5f);
            float burnSegLen = 0.0f;
            std::array<float, 3> burnSegDelta { 0.0f, 0.0f, 0.0f };
            if (BurnStreakActive_[i])
            {
                burnSegDelta = {
                    PrevBurnAnchorYUp_[i][0] - burnAnchorYUp[0],
                    PrevBurnAnchorYUp_[i][1] - burnAnchorYUp[1],
                    PrevBurnAnchorYUp_[i][2] - burnAnchorYUp[2]
                };
                burnSegLen = std::sqrt(
                    burnSegDelta[0] * burnSegDelta[0] +
                    burnSegDelta[1] * burnSegDelta[1] +
                    burnSegDelta[2] * burnSegDelta[2]);
            }

            if (burnSegLen >= 0.10f && burnSegLen <= 2.80f)
            {
                src.Shape          = ReleaseSourceShapeOrdinal::SweptCapsule;
                src.PositionMeters = burnAnchorYUp;
                src.Orientation    = burnSegDelta;
                src.RadiusMeters   = std::clamp(0.36f + fireLevel * 0.12f, 0.34f, 0.52f);
            }
            else
            {
                src.Shape          = ReleaseSourceShapeOrdinal::SpherePair;
                src.PositionMeters = burnAnchorYUp;
                src.Orientation    = WorldZUpToFluidYUp((SidewallSeatZUp - TrailingSeatZUp) * 0.5f);
                src.RadiusMeters   = std::max(Config_.CellSizeMeters, 0.32f);
            }
            src.VelocityMps    = WorldZUpToFluidYUp({
                ejectVelZUp.X * 0.85f,
                ejectVelZUp.Y * 0.85f,
                std::max(wheelLiftMps, 3.40f)
            });
        }

        // Queue secondary wheel-arch rising plume (VehicleHmiPrototype: bills out from top/side of fender!)
        if (archShare > 0.01f && pendingArchCount < 4u)
        {
            PendingArchPlume& arch = pendingArches[pendingArchCount++];
            arch.CornerIdx = i;
            arch.PrimarySourceIndex = ActiveSourceCount_ - 1u;
            arch.Strength  = smokeFlux;
            arch.PosZUp    = axleWorldZUp + upWorldZUp * (0.56f * estRadiusM) + outwardZUp * (0.40f * estRadiusM);
            arch.VelZUp    = {
                chassisLinearVelZUp.X * 0.30f + outwardZUp.X * (1.75f + smokeFlux * 0.95f),
                chassisLinearVelZUp.Y * 0.30f + outwardZUp.Y * (1.75f + smokeFlux * 0.95f),
                2.55f + smokeFlux * 1.25f + fireLevel * 2.1f
            };
            arch.Density   = totalDensity * archShare;
            arch.Temp      = isBurning ? (fluidTemp * 0.55f) : (fluidTemp * 0.92f);
            arch.RadiusM   = std::clamp(0.42f + smokeFlux * 0.08f, 0.38f, 0.64f);
        }
        else
        {
            ArchEmitStreakActive_[i] = false;
        }
    }

    // Emit the highest-intensity wheel-arch plumes into remaining source slots (up to 6 total per pass)
    if (pendingArchCount > 0u && ActiveSourceCount_ < ActiveSources_.size())
    {
        for (uint32_t a = 1u; a < pendingArchCount; ++a)
        {
            const PendingArchPlume key = pendingArches[a];
            uint32_t b = a;
            while (b > 0u && pendingArches[b - 1u].Strength < key.Strength)
            {
                pendingArches[b] = pendingArches[b - 1u];
                --b;
            }
            pendingArches[b] = key;
        }
        for (uint32_t k = 0u; k < pendingArchCount && ActiveSourceCount_ < ActiveSources_.size(); ++k)
        {
            const PendingArchPlume& arch = pendingArches[k];
            ActiveSources_[arch.PrimarySourceIndex].Density -= arch.Density;
            const std::array<float, 3> currArchYUp = WorldZUpToFluidYUp(arch.PosZUp);
            FluidReleaseSourceParameters& s = ActiveSources_[ActiveSourceCount_++];
            s                = {};
            s.SourceId       = kArchSourceIds[arch.CornerIdx];
            s.Enabled        = true;
            s.Shape          = ReleaseSourceShapeOrdinal::Sphere;
            s.PositionMeters = currArchYUp;
            s.RadiusMeters   = arch.RadiusM;
            s.VelocityMps    = WorldZUpToFluidYUp(arch.VelZUp);
            s.Orientation    = { 0.0f, 1.0f, 0.0f };
            s.Density        = arch.Density;
            s.Temperature    = arch.Temp;
            s.Fuel           = 0.0f;
            s.Jitter         = 0.34f;
            s.EnvelopeWeight = 1.0f;

            if (ArchEmitStreakActive_[arch.CornerIdx])
            {
                const std::array<float, 3> segDelta {
                    PrevArchEmitPosYUp_[arch.CornerIdx][0] - currArchYUp[0],
                    PrevArchEmitPosYUp_[arch.CornerIdx][1] - currArchYUp[1],
                    PrevArchEmitPosYUp_[arch.CornerIdx][2] - currArchYUp[2]
                };
                const float segLen = std::sqrt(segDelta[0] * segDelta[0] + segDelta[1] * segDelta[1] + segDelta[2] * segDelta[2]);
                if (segLen >= 0.02f && segLen <= 2.80f)
                {
                    s.Shape       = ReleaseSourceShapeOrdinal::SweptCapsule;
                    s.Orientation = segDelta;
                }
            }
        }
    }

    // 4. Optional rear aerodynamic slipstream wake source ONLY while tyres are actively smoking/burning
    const float speedMps = std::sqrt(
        chassisLinearVelZUp.X * chassisLinearVelZUp.X +
        chassisLinearVelZUp.Y * chassisLinearVelZUp.Y);
    if (Config_.WakeSlipstreamGain > 1.0e-4f && speedMps > 6.0f &&
        (activeSmokeWheels > 0u || activeFireWheels > 0u) && ActiveSourceCount_ < ActiveSources_.size())
    {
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
        wake.Temperature    = 0.0f; // A momentum-only wake must not refresh the smoke idle-sleep timer
        wake.Fuel           = 0.0f;
        wake.Jitter         = 0.25f;
        wake.EnvelopeWeight = 1.0f;
    }

    // 4B. Build live 3D rotational wheel-spin vortices + divergence-free 2-octave curl-noise plume turbulence +
    //     rear low-pressure aerodynamic upwash (decays smoothly to 0 once emission stops so idle dissipation stays clean!)
    ActiveForceCount_ = 0u;
    if (activeSmokeWheels > 0u || activeFireWheels > 0u)
    {
        const float targetEnv = std::clamp(
            0.50f + totalSmokeFlux * 0.34f + static_cast<float>(activeFireWheels) * 0.35f,
            0.50f,
            1.0f);
        TurbulenceEnvelope_ += (targetEnv - TurbulenceEnvelope_) * (1.0f - std::exp(-dt / 0.10f));
    }
    else if (TurbulenceEnvelope_ > 0.0f)
    {
        TurbulenceEnvelope_ *= std::exp(-dt / 1.05f);
        if (TurbulenceEnvelope_ < 0.025f)
        {
            TurbulenceEnvelope_ = 0.0f;
        }
    }

    if (TurbulenceEnvelope_ > 0.025f)
    {
        constexpr float kGasMask = static_cast<float>(static_cast<uint32_t>(ForceFields::ForceTargetChannelBits::Gas));

        // Per-wheel rotational tyre-spin + centrifugal outwash vortex (ForceModelOrdinal::Orbit = 10)
        if (activeSmokeWheels > 0u || activeFireWheels > 0u)
        {
            for (uint32_t i = 0u; i < 4u && ActiveForceCount_ < ActiveForceRecords_.size(); ++i)
            {
                const PhysicsSpace::WheelCornerReading& w = corners[i];
                const float absOmega = std::fabs(w.AngularVelocityRadS);
                if (absOmega < 6.0f)
                {
                    continue;
                }
                const float steerC = std::cos(w.SteerAngleRad);
                const float steerS = std::sin(w.SteerAngleRad);
                const Mathematics::Axis3D wheelLeftZUp = leftWorldZUp * steerC - fwdWorldZUp * steerS;
                const Mathematics::Axis3D spinAxisZUp  = wheelLeftZUp * ((w.AngularVelocityRadS >= 0.0f) ? 1.0f : -1.0f);
                const float axleOffsetSq = w.WheelHubLocalMeters.X * w.WheelHubLocalMeters.X +
                    w.WheelHubLocalMeters.Y * w.WheelHubLocalMeters.Y + w.WheelHubLocalMeters.Z * w.WheelHubLocalMeters.Z;
                const Mathematics::Axis3D axleWorldZUp = (w.InContact && axleOffsetSq < 1.0e-8f)
                    ? (w.ContactPointWorldM + upWorldZUp * 0.34f)
                    : (chassisPosZUp + PhysicsSpace::RigidBodyDynamics::RotateByQuaternion(chassisOrientZUp, w.WheelHubLocalMeters));
                const std::array<float, 3> axleYUp     = WorldZUpToFluidYUp(axleWorldZUp);
                const std::array<float, 3> spinAxisYUp = WorldZUpToFluidYUp(spinAxisZUp);
                const float spinStrength = std::clamp(absOmega * 0.34f * 1.15f, 2.5f, 16.5f) * TurbulenceEnvelope_;

                ActiveForceRecords_[ActiveForceCount_++] = ForceFields::ForceModelGpuRecord{
                    { axleYUp[0], axleYUp[1], axleYUp[2], 1.05f },
                    { spinAxisYUp[0], spinAxisYUp[1], spinAxisYUp[2], spinStrength },
                    {
                        static_cast<float>(static_cast<uint32_t>(ForceFields::ForceModelOrdinal::Orbit)),
                        static_cast<float>(static_cast<uint32_t>(ForceFields::ForceFalloffOrdinal::SmoothStep)),
                        0.0f,
                        -0.28f // Centrifugal outward fling from spinning tyre tread
                    },
                    { 0.0f, 0.0f, kGasMask, 1.0f }
                };
            }
        }

        const Mathematics::Axis3D trailBackZUp = (speedMps > 1.0f)
            ? Mathematics::Axis3D{ -chassisLinearVelZUp.X / speedMps, -chassisLinearVelZUp.Y / speedMps, 0.0f }
            : (fwdWorldZUp * -1.0f);

        // Macro 3D divergence-free CurlNoise billow field (~1.85 m rolling clouds in rising wake)
        if (ActiveForceCount_ < ActiveForceRecords_.size())
        {
            const Mathematics::Axis3D macroCentreZUp = chassisPosZUp +
                trailBackZUp * std::clamp(speedMps * 0.24f, 0.5f, 3.8f) +
                Mathematics::Axis3D{ 0.0f, 0.0f, 1.45f };
            const std::array<float, 3> macroYUp = WorldZUpToFluidYUp(macroCentreZUp);
            ActiveForceRecords_[ActiveForceCount_++] = ForceFields::ForceModelGpuRecord{
                { macroYUp[0], macroYUp[1], macroYUp[2], 10.5f },
                { 0.0f, 1.0f, 0.0f, 28.0f * TurbulenceEnvelope_ },
                {
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceModelOrdinal::CurlNoiseTurbulence)),
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceFalloffOrdinal::Plateau)),
                    0.56f,
                    1.65f
                },
                { 0.0f, 0.0f, kGasMask, 1.0f }
            };
        }

        // Meso 3D divergence-free CurlNoise shear field (~0.72 m crisp eddies tearing smooth ribbons apart)
        if (ActiveForceCount_ < ActiveForceRecords_.size())
        {
            const Mathematics::Axis3D mesoCentreZUp = chassisPosZUp +
                trailBackZUp * 0.95f +
                Mathematics::Axis3D{ 0.0f, 0.0f, 0.85f };
            const std::array<float, 3> mesoYUp = WorldZUpToFluidYUp(mesoCentreZUp);
            ActiveForceRecords_[ActiveForceCount_++] = ForceFields::ForceModelGpuRecord{
                { mesoYUp[0], mesoYUp[1], mesoYUp[2], 7.5f },
                { 0.0f, 1.0f, 0.0f, 22.0f * TurbulenceEnvelope_ },
                {
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceModelOrdinal::CurlNoiseTurbulence)),
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceFalloffOrdinal::SmoothStep)),
                    1.42f,
                    2.60f
                },
                { 0.0f, 0.0f, kGasMask, 1.0f }
            };
        }

        // Rear spoiler / Kammback low-pressure aerodynamic upwash vortex when moving
        if (speedMps > 2.5f && ActiveForceCount_ < ActiveForceRecords_.size())
        {
            const Mathematics::Axis3D wakeVortexZUp = chassisPosZUp +
                trailBackZUp * 2.30f +
                Mathematics::Axis3D{ 0.0f, 0.0f, 1.05f };
            const std::array<float, 3> wakeYUp = WorldZUpToFluidYUp(wakeVortexZUp);
            ActiveForceRecords_[ActiveForceCount_++] = ForceFields::ForceModelGpuRecord{
                { wakeYUp[0], wakeYUp[1], wakeYUp[2], 5.0f },
                {
                    0.0f,
                    1.0f,
                    0.0f,
                    std::clamp(speedMps * 0.36f, 1.4f, 5.5f) * TurbulenceEnvelope_
                },
                {
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceModelOrdinal::RotationalColumn)),
                    static_cast<float>(static_cast<uint32_t>(ForceFields::ForceFalloffOrdinal::SmoothStep)),
                    0.24f,
                    std::clamp(speedMps * 0.56f, 1.8f, 6.8f) * TurbulenceEnvelope_
                },
                { 0.0f, 0.0f, kGasMask, 1.0f }
            };
        }
    }

    // 5. Step FluidVulkanGpuExecutor (0.00 ms early-out when idle; 40 Hz decoupled compute when active)
    const uint64_t prevCompletedSteps = Executor_.InspectTelemetry().CompletedTicks;
    const auto sourceSpan = std::span<const FluidReleaseSourceParameters>(ActiveSources_.data(), ActiveSourceCount_);
    const auto forceSpan  = std::span<const ForceFields::ForceModelGpuRecord>(ActiveForceRecords_.data(), ActiveForceCount_);
    Executor_.ExecuteStep(HeadlessState_, StepSettings_, sourceSpan, forceSpan, {}, dt, ChassisBox);

    // Record committed world-space tyre & arch contact anchors whenever a fluid solve tick actually executed
    const uint64_t newCompletedSteps = Executor_.InspectTelemetry().CompletedTicks;
    if (newCompletedSteps != prevCompletedSteps || newCompletedSteps != LastCommittedSteps_)
    {
        LastCommittedSteps_ = newCompletedSteps;
        for (uint32_t sIdx = 0u; sIdx < ActiveSourceCount_; ++sIdx)
        {
            const auto& src = ActiveSources_[sIdx];
            for (uint32_t c = 0u; c < 4u; ++c)
            {
                if (src.SourceId == kCornerSourceIds[c])
                {
                    if (src.Fuel > 0.0f)
                    {
                        PrevBurnAnchorYUp_[c] = src.PositionMeters;
                        BurnStreakActive_[c]  = true;
                    }
                    else
                    {
                        PrevWheelEmitPosYUp_[c]   = src.PositionMeters;
                        WheelEmitStreakActive_[c] = true;
                    }
                }
                else if (src.SourceId == kArchSourceIds[c])
                {
                    PrevArchEmitPosYUp_[c]   = src.PositionMeters;
                    ArchEmitStreakActive_[c] = true;
                }
            }
        }
    }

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
    Telemetry_.ActiveForceCount       = ActiveForceCount_;
    Telemetry_.ActiveColliderCount    = ActiveColliderCount_;
    Telemetry_.ResidentSparseTiles    = execTel.ResidentSparseTiles;
    Telemetry_.RelocationCount        = execTel.RelocationCount;
    Telemetry_.FluidStepCount         = execTel.CompletedTicks;
    Telemetry_.IdleSkippedTicks       = execTel.IdleSkippedTicks;
    Telemetry_.TotalSmokeFlux         = totalSmokeFlux;
    Telemetry_.PeakSmokeRatePerSecond = peakSmokeRate;
    Telemetry_.DriftingWheels         = driftingWheels;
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
