/*============================================================================================================================================
                                                    VEHICLETYRESMOKEVALIDATION.CPP
============================================================================================================================================*/
// 🧩 End-to-end validation harness for Phases 1-5:
//    1) Complete 4-node thermal, Ideal-Gas pressure, pyrolysis smoke, self-sustaining tyre fire & blowout physics
//    2) Budgeted 3D FEM softbody tyres (live PSI, thermal softening, drift sidewall shear, blowout collapse, sleep cache, LOD)
//    3) Infinite world-space rolling fluid grid + SparseTileBank + 0.00 ms idle early-out + 30 Hz cadence
//    4) 4-wheel tyre-to-fluid coupling + moving chassis colliders + automatic Dynamic GI fire light registration (0 static rebakes)
//    5) Volumetric smoke shadow optical depth & fire lighting verification

#include "Engine/GeometricRaster/GlobalIllumination/TieredWorldRenderSequence.h"
#include "Engine/SimulationSpace/Deformable/VehicleTireDeformBridge.h"
#include "Engine/SimulationSpace/Fluid/FluidVolumeRenderer.h"
#include "Engine/SimulationSpace/Fluid/VehicleTyreFluidCoupling.h"
#include "Engine/SimulationSpace/PhysicsSpace/VehicleDynamicsSolver.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <iostream>
#include <vector>

namespace
{

int gFailures = 0;

void Check(bool condition, const char* label)
{
    if (!condition)
    {
        std::cerr << "  [FAIL] " << label << "\n";
        ++gFailures;
    }
    else
    {
        std::cout << "  [PASS] " << label << "\n";
    }
}

Frontier::SimulationSpace::PhysicsSpace::WheelCornerReading MakeCorner(
    float posX, float posY, float posZ,
    float treadTempK, float flashTempK, float carcassTempK, float gasTempK,
    float pressurePsi, float smokeRate, float fireFuel, float fireIntensity,
    float slipVelX, float slipVelY, float loadN, float fyN, float omegaRadS, bool blowout)
{
    Frontier::SimulationSpace::PhysicsSpace::WheelCornerReading w {};
    w.InContact                  = true;
    w.ContactPointWorldM         = { posX, posY, posZ };
    w.VerticalLoadNewtons        = loadN;
    w.LateralForceN              = fyN;
    w.LongitudinalForceN         = 1800.0f;
    w.AngularVelocityRadS        = omegaRadS;
    w.TreadTempKelvin            = treadTempK;
    w.FlashTempKelvin            = flashTempK;
    w.CarcassTempKelvin          = carcassTempK;
    w.GasTempKelvin              = gasTempK;
    w.InflationPressurePsi       = pressurePsi;
    w.SmokeEmissionRate          = smokeRate;
    w.FireFuelRate               = fireFuel;
    w.TireFireIntensity01        = fireIntensity;
    w.BlowoutActive              = blowout;
    w.GroundSlipVelocityWorldMps = { slipVelX, slipVelY, 0.0f };
    w.SlipSpeedMps               = std::hypot(slipVelX, slipVelY);
    return w;
}

} // namespace

int main()
{
    using namespace Frontier::SimulationSpace;
    using namespace Frontier::SimulationSpace::Fluid;
    using namespace Frontier::SimulationSpace::Deformable;
    using namespace Frontier::SimulationSpace::PhysicsSpace;
    using namespace Frontier::GeometricRaster;
    using namespace Frontier::Mathematics;

    std::cout << "=== Frontier Vehicle Tyre Physics + 3D FEM + Infinite World Smoke/Fire + GI Validation ===\n";

    // -----------------------------------------------------------------------------------------------------------------
    // TEST 1: Phase 1 Tyre Specification & Physical Constants Sanity
    // -----------------------------------------------------------------------------------------------------------------
    std::cout << "\n[Test 1] Phase 1 PacejkaTireSpecification 4-Node Thermal & Pyrolysis Defaults\n";
    {
        PacejkaTireSpecification spec {};
        Check(spec.ColdInflationPsi > 25.0f && spec.ColdInflationPsi < 50.0f, "ColdInflationPsi realistic (35 PSI)");
        Check(spec.SmokeOnsetTempK < spec.SmokeFullTempK, "Pyrolysis smoke onset < full temp");
        Check(spec.SmokeFullTempK < spec.IgnitionTempK, "Smoke full temp < rubber vapour ignition temp");
        Check(spec.IgnitionTempK < spec.BlowoutTempK, "Ignition temp < blowout temp");
        Check(spec.FlashThermalMassJPerK < spec.TreadThermalMassJPerK && spec.TreadThermalMassJPerK < spec.CarcassThermalMassJPerK,
              "4-node thermal mass hierarchy (C_flash < C_tread < C_carcass)");
    }

    // -----------------------------------------------------------------------------------------------------------------
    // TEST 2: Phase 2 3D Neo-Hookean FEM Softbody Tyres (Live PSI, Sidewall Shear, Blowout, Sleep Cache, LOD)
    // -----------------------------------------------------------------------------------------------------------------
    std::cout << "\n[Test 2] Phase 2 3D FEM Softbody Tyres (Live PSI, Shear, Blowout, Sleep Cache, LOD)\n";
    {
        VehicleTireDeformBridge fem {};
        VehicleTireLodPolicy policy {};
        policy.LiveFemMaxDistanceMeters  = 18.0f;
        policy.LiveXpbdMaxDistanceMeters = 45.0f;
        policy.MaxRealtimeSubsteps       = 4u;
        policy.AllowStationarySleepCache = true;
        fem.Initialize(policy, nullptr);
        Check(fem.Initialized(), "VehicleTireDeformBridge initialized");

        std::array<VehicleWheelDeformInput, 4u> inputs {};
        for (uint32_t i = 0u; i < 4u; ++i)
        {
            inputs[i].InContact           = true;
            inputs[i].VerticalLoadNewtons = 4200.0f;
            inputs[i].AngularVelocityRadS = 0.0f;
            inputs[i].CarcassTempKelvin   = 300.0f;
            inputs[i].ColdPressurePsi     = 35.0f;
            inputs[i].LivePressurePsi     = 35.0f;
            inputs[i].LateralForceNewtons = 0.0f;
            inputs[i].BlowoutActive       = false;
        }

        // First solve settles parked wheels
        fem.StepAllWheels(inputs, 1.0f / 60.0f, 0.016f, 8.0f);
        const auto telFirst = fem.InspectTelemetry(WheelCornerOrdinal::RearLeft);
        Check(telFirst.ActiveTier == WheelSolverTier::LiveFem3D, "Close camera (8m) selects LiveFem3D");
        Check(std::fabs(telFirst.EffectivePressurePsi - 35.0f) < 0.1f, "Live Ideal-Gas PSI fed directly into FEM");
        Check(!telFirst.SkippedViaSleepCache, "Initial solve runs FEM");

        // Second parked frame MUST hit stationary sleep cache (0.00 ms!)
        const auto tSleep0 = std::chrono::steady_clock::now();
        fem.StepAllWheels(inputs, 1.0f / 60.0f, 0.033f, 8.0f);
        const auto tSleep1 = std::chrono::steady_clock::now();
        const double sleepUs = std::chrono::duration<double, std::micro>(tSleep1 - tSleep0).count();
        const auto telParked = fem.InspectTelemetry(WheelCornerOrdinal::RearLeft);
        Check(telParked.SkippedViaSleepCache, "Parked wheel hits stationary sleep cache (0.00 ms)");
        std::cout << "    [Info] Parked 4-wheel FEM sleep-cache time = " << sleepUs << " us\n";

        // High-G drift with hot tyre + lateral load + pressure rise
        for (uint32_t i = 0u; i < 4u; ++i)
        {
            inputs[i].AngularVelocityRadS = 24.0f;
            inputs[i].CarcassTempKelvin   = 445.0f;
            inputs[i].LivePressurePsi     = 41.5f;
            inputs[i].LateralForceNewtons = 3900.0f;
        }
        const auto tDrift0 = std::chrono::steady_clock::now();
        fem.StepAllWheels(inputs, 1.0f / 60.0f, 0.050f, 8.0f);
        const auto tDrift1 = std::chrono::steady_clock::now();
        const double driftMs = std::chrono::duration<double, std::milli>(tDrift1 - tDrift0).count();
        const auto telDrift = fem.InspectTelemetry(WheelCornerOrdinal::RearLeft);
        Check(!telDrift.SkippedViaSleepCache, "Active drifting wheel wakes FEM solver");
        Check(telDrift.SidewallShearMeters > 0.01f, "Drift lateral force generates realistic sidewall shear");
        Check(std::fabs(telDrift.EffectivePressurePsi - 41.5f) < 0.1f, "Hot Ideal-Gas PSI propagated to FEM");
        std::cout << "    [Info] Active 4-wheel 3D FEM drift step = " << driftMs << " ms, shear = "
                  << (telDrift.SidewallShearMeters * 1000.0f) << " mm\n";

        // Blowout collapse test
        inputs[2].BlowoutActive   = true;
        inputs[2].LivePressurePsi = 0.0f;
        fem.StepAllWheels(inputs, 1.0f / 60.0f, 0.066f, 8.0f);
        const auto telBlowout = fem.InspectTelemetry(WheelCornerOrdinal::RearLeft);
        Check(telBlowout.EffectivePressurePsi <= 0.01f, "Blowout collapses FEM pneumatic pressure to 0 PSI");
        Check(telBlowout.SidewallShearMeters > telDrift.SidewallShearMeters, "Blowout softens lateral sidewall stiffness");

        // Distance LOD test
        fem.StepAllWheels(inputs, 1.0f / 60.0f, 0.083f, 30.0f);
        Check(fem.InspectTelemetry(WheelCornerOrdinal::FrontLeft).ActiveTier == WheelSolverTier::LivePneumaticXpbd,
              "Mid-distance (30m) auto-switches to LivePneumaticXpbd");
        Check(fem.SelectTierForDistance(60.0f) == WheelSolverTier::LivePneumaticXpbd,
              "Far distance (60m) safely falls back to LivePneumaticXpbd when no baked VAT atlas is bound");
    }

    // -----------------------------------------------------------------------------------------------------------------
    // TEST 3 & 4: Infinite World-Space Tyre Smoke & Fire + 0.00 ms Idle Early-Out + Dynamic GI Fire Lights
    // -----------------------------------------------------------------------------------------------------------------
    std::cout << "\n[Test 3 & 4] Infinite World-Space Smoke/Fire, Idle Early-Out, World Relocation & GI Fire Lights\n";
    {
        VehicleTyreFluidCoupling coupling {};
        VehicleTyreFluidConfiguration cfg {};
        cfg.GridCells          = { 32u, 14u, 32u }; // Fast headless CPU validation resolution
        cfg.CellSizeMeters     = 0.35f;
        cfg.FixedFluidStepHz   = 30.0f;
        cfg.PressureIterations = 10u;
        cfg.EnableGiFireLights = true;
        cfg.EnableIdleEarlyOut = true;

        Check(coupling.Initialize(cfg, { 0.0f, 0.0f, 0.0f }), "VehicleTyreFluidCoupling initialized");

        WorldSceneSpecification worldScene {};
        const uint64_t initialStaticGen  = worldScene.StaticLightGeneration;
        const uint64_t initialDynamicGen = worldScene.DynamicLightGeneration;

        // 3A. Cold idle driving: MUST skip 100% of fluid dispatches (0.00 ms!) and add 0 GI lights
        std::array<WheelCornerReading, 4u> coldCorners {
            MakeCorner( 1.3f,  0.8f, 0.0f, 305.0f, 308.0f, 302.0f, 300.0f, 35.2f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 4000.0f, 0.0f, 20.0f, false),
            MakeCorner( 1.3f, -0.8f, 0.0f, 305.0f, 308.0f, 302.0f, 300.0f, 35.2f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 4000.0f, 0.0f, 20.0f, false),
            MakeCorner(-1.3f,  0.8f, 0.0f, 305.0f, 308.0f, 302.0f, 300.0f, 35.2f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 4000.0f, 0.0f, 20.0f, false),
            MakeCorner(-1.3f, -0.8f, 0.0f, 305.0f, 308.0f, 302.0f, 300.0f, 35.2f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 4000.0f, 0.0f, 20.0f, false)
        };
        const RigidOrientationQuaternion identQ { 0.0f, 0.0f, 0.0f, 1.0f };

        const auto tIdle0 = std::chrono::steady_clock::now();
        for (int f = 0; f < 120; ++f)
        {
            coupling.StepFromVehicleCorners(
                { static_cast<float>(f) * 0.25f, 0.0f, 0.45f },
                identQ,
                { 15.0f, 0.0f, 0.0f },
                coldCorners,
                1.0f / 60.0f,
                &worldScene);
        }
        const auto tIdle1 = std::chrono::steady_clock::now();
        const double idleUsPerFrame = std::chrono::duration<double, std::micro>(tIdle1 - tIdle0).count() / 120.0;
        const auto telIdle = coupling.InspectTelemetry();
        Check(telIdle.FluidStepCount == 0ull, "Idle early-out executes 0 fluid steps when tyres are cold");
        Check(telIdle.IdleSkippedTicks == 120ull, "All 120 cold ticks skipped cleanly");
        Check(!telIdle.FluidActive, "FluidActive is false when idle (0.00 ms raymarch skip)");
        Check(worldScene.PointLights.empty(), "Zero GI fire lights registered when tyres are cold");
        Check(worldScene.StaticLightGeneration == initialStaticGen, "StaticLightGeneration untouched (0 clipmap rebakes)");
        std::cout << "    [Info] Idle cruising overhead = " << idleUsPerFrame << " us/frame\n";

        // 3B. Rear-tyre burnout + drift turn + tyre fire ignition
        const float startX = 30.0f;
        std::array<WheelCornerReading, 4u> burnCorners {
            MakeCorner(startX + 1.3f,  0.8f, 0.0f, 360.0f, 375.0f, 340.0f, 330.0f, 38.2f, 0.0f,  0.0f,  0.0f,  0.0f,  0.0f, 3800.0f,  400.0f, 18.0f, false),
            MakeCorner(startX + 1.3f, -0.8f, 0.0f, 360.0f, 375.0f, 340.0f, 330.0f, 38.2f, 0.0f,  0.0f,  0.0f,  0.0f,  0.0f, 3800.0f,  400.0f, 18.0f, false),
            MakeCorner(startX - 1.3f,  0.8f, 0.0f, 625.0f, 650.0f, 540.0f, 470.0f, 51.4f, 1.35f, 1.25f, 0.82f, 14.0f, 6.5f, 4400.0f, 3400.0f, 88.0f, false),
            MakeCorner(startX - 1.3f, -0.8f, 0.0f, 635.0f, 660.0f, 550.0f, 480.0f, 52.1f, 1.45f, 1.35f, 0.88f, 14.0f, 6.5f, 4400.0f, 3400.0f, 92.0f, false)
        };

        // Step 12 frames (0.2s) while turning & drifting across multiple world cells
        for (int f = 0; f < 12; ++f)
        {
            const float dx = static_cast<float>(f) * 0.30f;
            const float dy = static_cast<float>(f) * 0.22f;
            for (uint32_t c = 0u; c < 4u; ++c)
            {
                burnCorners[c].ContactPointWorldM.X += 0.30f;
                burnCorners[c].ContactPointWorldM.Y += 0.22f;
            }
            const float yaw = static_cast<float>(f) * 0.14f;
            const RigidOrientationQuaternion turnQ { 0.0f, 0.0f, std::sin(yaw * 0.5f), std::cos(yaw * 0.5f) };
            coupling.StepFromVehicleCorners(
                { startX + dx, dy, 0.45f },
                turnQ,
                { 9.0f, 6.5f, 0.0f },
                burnCorners,
                1.0f / 60.0f,
                &worldScene);
        }

        const auto telBurn = coupling.InspectTelemetry();
        Check(telBurn.FluidActive, "FluidActive transitions true during burnout/fire");
        Check(telBurn.ActiveSmokeWheels == 2u, "Both smoking rear tyres coupled (ActiveSmokeWheels == 2)");
        Check(telBurn.ActiveFireWheels == 2u, "Both burning rear tyres coupled (ActiveFireWheels == 2)");
        Check(telBurn.ActiveColliderCount == 2u, "2 moving vehicle fuselage colliders active");
        Check(telBurn.FluidStepCount >= 5ull, "30 Hz fluid cadence stepped smoothly during 60 Hz ticks");
        Check(telBurn.RelocationCount > 0ull, "Infinite world-space grid relocated by whole cells as car turned");
        Check(telBurn.ResidentSparseTiles > 0u, "SparseTileBank pinned active world tiles");

        // Verify world-space smoke density & temperature actually accumulated in the fluid volume!
        float peakDensity = 0.0f;
        float peakTemp    = 0.0f;
        for (const auto& cell : coupling.InspectHeadlessState().State.Cells)
        {
            peakDensity = std::max(peakDensity, cell[0]);
            peakTemp    = std::max(peakTemp, cell[1]);
        }
        Check(peakDensity > 0.25f, "Dense rubber pyrolysis smoke accumulated in world-space volume");
        Check(peakTemp > 1.15f, "Burning tyre flame temperature exceeds combustion threshold in volume");
        std::cout << "    [Info] World-space volume peakDensity = " << peakDensity
                  << ", peakTemp = " << peakTemp
                  << ", relocations = " << telBurn.RelocationCount
                  << ", sparseTiles = " << telBurn.ResidentSparseTiles << "\n";

        // Verify GI Dynamic Fire Lights registered properly!
        Check(telBurn.RegisteredGiFireLights == 2u, "2 burning rear tyres registered 2 dynamic GI point lights");
        Check(worldScene.PointLights.size() == 2u, "WorldSceneSpecification::PointLights holds both tyre fire lights");
        Check(worldScene.DynamicLightGeneration > initialDynamicGen, "DynamicLightGeneration incremented for live GI updates");
        Check(worldScene.StaticLightGeneration == initialStaticGen, "StaticLightGeneration UNCHANGED (0 static clipmap invalidations!)");
        if (worldScene.PointLights.size() == 2u)
        {
            const auto& L0 = worldScene.PointLights[0];
            Check(L0.Mobility == LightMobility::Dynamic, "Fire point light mobility is LightMobility::Dynamic");
            Check(L0.LightRigGroupId == VehicleTyreFluidCoupling::kTyreFireLightRigGroupId, "Fire light tagged with 'TFIR' rig group");
            Check(L0.Intensity > 20.0f && L0.RangeMeters > 10.0f, "Fire light has realistic blazing intensity & range");
            Check(L0.Color.R > L0.Color.G && L0.Color.G > L0.Color.B, "Fire light has warm blackbody flame chromaticity");
        }

        // Verify Volumetric Shadowing (SunOpticalDepth) & Fire Radiance on active volume (Phase 5!)
        const auto& cpuSim = coupling.InspectHeadlessState();
        FluidVolumeRenderSettings renderCfg {};
        renderCfg.DensityScale   = 2.35f;
        renderCfg.Absorption     = 1.35f;
        renderCfg.FireIntensity  = 2.85f;
        renderCfg.FireThreshold  = 0.85f;
        renderCfg.ShadowSteps    = 8u;
        const auto volUbo = cpuSim.TileBank.BuildVolumeUniforms(FluidBoundaryOrdinal::InfiniteFloor, {});
        const auto cam    = BuildFluidPerspectiveCamera(
            { startX + 3.0f, 3.5f, 6.0f },
            { startX + 2.0f, 0.8f, 1.5f },
            0.785398f,
            640u,
            360u);
        const auto rayUbo = BuildFluidVolumeRaymarchUniforms(volUbo, renderCfg, cam, false, 1u);
        const std::array<float, 3> halfExt {
            static_cast<float>(volUbo.GridBoundary[0]) * volUbo.GridCentreCellSize[3] * 0.5f,
            static_cast<float>(volUbo.GridBoundary[1]) * volUbo.GridCentreCellSize[3] * 0.5f,
            static_cast<float>(volUbo.GridBoundary[2]) * volUbo.GridCentreCellSize[3] * 0.5f
        };
        const std::array<float, 3> boxMin {
            volUbo.GridCentreCellSize[0] - halfExt[0],
            volUbo.GridCentreCellSize[1] - halfExt[1],
            volUbo.GridCentreCellSize[2] - halfExt[2]
        };
        const std::array<float, 3> boxMax {
            volUbo.GridCentreCellSize[0] + halfExt[0],
            volUbo.GridCentreCellSize[1] + halfExt[1],
            volUbo.GridCentreCellSize[2] + halfExt[2]
        };
        const std::array<float, 3> shadowSampleWorld {
            burnCorners[2].ContactPointWorldM.X,
            0.05f,
            -burnCorners[2].ContactPointWorldM.Y
        };
        const float sunTau = EvaluateSunOpticalDepthCpu(rayUbo, cpuSim.State, shadowSampleWorld, boxMin, boxMax);
        const auto fireRgb = EvaluateFireRadianceCpu(rayUbo, peakTemp);
        Check(sunTau > 0.01f, "Volumetric smoke casts nonzero sun optical-depth shadow onto tarmac below tyre");
        Check(fireRgb[0] > 0.5f && fireRgb[0] > fireRgb[2], "Volumetric fire radiance outputs hot orange-yellow flame emission");
        std::cout << "    [Info] Tarmac cast smoke shadow optical depth tau = " << sunTau
                  << " (transmittance = " << std::exp(-sunTau) << "), fireRadiance = ("
                  << fireRgb[0] << ", " << fireRgb[1] << ", " << fireRgb[2] << ")\n";

        // 3C. Extinguish fire -> verify clean GI point light removal without touching static lights
        coupling.StepFromVehicleCorners({ startX + 4.0f, 2.8f, 0.45f }, identQ, { 10.0f, 0.0f, 0.0f }, coldCorners, 1.0f / 60.0f, &worldScene);
        Check(worldScene.PointLights.empty(), "Extinguished tyre fire cleanly removes dynamic GI point lights");
        Check(worldScene.StaticLightGeneration == initialStaticGen, "StaticLightGeneration still untouched after fire extinguish");
    }

    std::cout << "\n=== Validation Complete: failures=" << gFailures << " ===\n";
    return (gFailures == 0) ? 0 : 1;
}
