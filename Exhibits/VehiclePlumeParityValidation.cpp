/*============================================================================================================================================
                                                    VEHICLEPLUMEPARITYVALIDATION.CPP
============================================================================================================================================*/
// Headless C++20 parity validation for VehiclePlumeSpace (1:1 mirror of Experimental/VehicleHmiPrototype).

#include "Engine/SimulationSpace/Fluid/VehiclePlumeSpace.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace Frontier::SimulationSpace::Fluid;
using namespace Frontier::GeometricRaster;
using namespace Frontier::Mathematics;

namespace
{
int gPassCount = 0;
int gFailCount = 0;

void Check(bool Cond, const char* Name)
{
    if (Cond)
    {
        ++gPassCount;
    }
    else
    {
        ++gFailCount;
        std::fprintf(stderr, "[FAIL] %s\n", Name);
    }
}

VehiclePlumeFrameInput MakeNeutralInput(float X, float Y, float YawRad = 0.0f)
{
    VehiclePlumeFrameInput in {};
    in.VehiclePositionZUp   = { X, Y, 0.42f };
    in.VehicleVelocityZUp   = { 0.0f, 0.0f, 0.0f };
    in.VehicleYawRadiansZUp = YawRad;
    in.VehicleHalfExtentsM  = { 2.25f, 0.96f, 0.58f };
    in.SunDirectionZUp      = { 0.4f, -0.3f, 0.86f };
    in.SunIlluminance       = { 2.4f, 2.25f, 2.0f };
    in.DisplayExposure      = 1.05f;

    const float wx[4] = {  1.35f,  1.35f, -1.35f, -1.35f };
    const float wy[4] = {  0.80f, -0.80f,  0.80f, -0.80f };
    const float c = std::cos(YawRad);
    const float s = std::sin(YawRad);
    for (uint32_t i = 0u; i < 4u; ++i)
    {
        auto& w = in.Wheels[i];
        w.InContact           = true;
        w.RadiusMeters        = 0.33f;
        w.SurfaceTemperatureK = 310.0f;
        w.ContactPointZUp     = { X + wx[i] * c - wy[i] * s, Y + wx[i] * s + wy[i] * c, 0.0f };
        w.HubPositionZUp      = { w.ContactPointZUp.X, w.ContactPointZUp.Y, 0.33f };
        w.LongitudinalZUp     = { c, s, 0.0f };
    }
    return in;
}
} // namespace

int main()
{
    // 1. Exact GPU uniform / storage record ABI sizes
    Check(sizeof(VehiclePlumeUniformRecord)   == 320u, "VehiclePlumeUniformRecord == 320B");
    Check(sizeof(VehiclePlumeSourceRecord)    ==  48u, "VehiclePlumeSourceRecord == 48B");
    Check(sizeof(VehiclePlumeFireLightRecord) == 144u, "VehiclePlumeFireLightRecord == 144B");
    Check(sizeof(VehiclePlumeCameraRecord)    == 112u, "VehiclePlumeCameraRecord == 112B");

    // 2. Grade specification parity against PlumeSpace.js
    {
        const auto lo = QueryVehiclePlumeGradeSpec(VehiclePlumeGrade::Low);
        const auto md = QueryVehiclePlumeGradeSpec(VehiclePlumeGrade::Medium);
        const auto hi = QueryVehiclePlumeGradeSpec(VehiclePlumeGrade::High);
        const auto ul = QueryVehiclePlumeGradeSpec(VehiclePlumeGrade::Ultra);
        Check(lo.ThermoExtent[0] == 64u  && lo.ThermoExtent[2] == 20u && std::fabs(lo.CellExtentM - 0.40f) < 1e-5f && lo.PressureSweeps == 8u  && lo.MarchSamples == 32u, "Grade Low parity");
        Check(md.ThermoExtent[0] == 96u  && md.ThermoExtent[2] == 24u && std::fabs(md.CellExtentM - 0.30f) < 1e-5f && md.PressureSweeps == 12u && md.MarchSamples == 40u, "Grade Medium parity");
        Check(hi.ThermoExtent[0] == 128u && hi.ThermoExtent[2] == 32u && std::fabs(hi.CellExtentM - 0.25f) < 1e-5f && hi.PressureSweeps == 16u && hi.MarchSamples == 48u, "Grade High parity");
        Check(ul.ThermoExtent[0] == 160u && ul.ThermoExtent[2] == 48u && std::fabs(ul.CellExtentM - 0.20f) < 1e-5f && ul.PressureSweeps == 20u && ul.MarchSamples == 64u, "Grade Ultra parity");
    }

    // 3. Stationary cold car -> strictly idle (0 sources, not resident, 0 GI fire lights)
    VehiclePlumeSpace plume {};
    VehiclePlumeSettings cfg {};
    cfg.Enabled            = true;
    cfg.Grade              = VehiclePlumeGrade::Medium;
    cfg.EnableGiFireLights = true;
    plume.Configure(cfg);

    WorldSceneSpecification scene {};
    for (int i = 0; i < 10; ++i)
    {
        plume.StepFromVehicle(MakeNeutralInput(0.0f, 0.0f), 1.0f / 60.0f, &scene);
    }
    {
        const auto tel = plume.InspectTelemetry();
        Check(!tel.Resident, "Cold idle car is not resident");
        Check(tel.ActiveSourceCount == 0u, "Cold idle car emits 0 sources");
        Check(tel.ActiveFireLights == 0u, "Cold idle car emits 0 fire lights");
        Check(scene.PointLights.empty(), "Cold idle car injects 0 GI point lights");
    }

    // 4. Sustained rear-wheel burnout/drift -> hysteresis onset engages, tread + arch sources emitted, resident=true
    for (int i = 0; i < 12; ++i)
    {
        auto drift = MakeNeutralInput(static_cast<float>(i) * 0.25f, 0.0f);
        drift.VehicleVelocityZUp = { 15.0f, 3.0f, 0.0f };
        for (uint32_t c = 2u; c < 4u; ++c)
        {
            drift.Wheels[c].SlidingPowerWatts   = 14000.0f;
            drift.Wheels[c].SlipSpeedMps        = 11.5f;
            drift.Wheels[c].SurfaceTemperatureK = 490.0f;
            drift.Wheels[c].SurfaceSpeedMps     = 26.0f;
            drift.Wheels[c].ContactVelocityZUp  = { 15.0f, 3.0f, 0.0f };
        }
        plume.StepFromVehicle(drift, 1.0f / 60.0f, &scene);
    }
    {
        const auto tel = plume.InspectTelemetry();
        Check(tel.Resident, "Drifting rear wheels activate plume residency");
        Check(tel.ActiveSourceCount >= 4u, "Drifting 2 rear wheels emit >= 4 sources (contact + arch)");
        Check(tel.ActiveFireLights == 0u, "Hot unignited rubber emits 0 fire lights");
        Check(tel.StepsTaken > 0ull, "Drifting advances simulation step counter");
    }

    // 5. Toroidal window shifts cleanly as vehicle drives 8 meters (no full-plume teleport reset)
    const int32_t originBefore = plume.InspectTelemetry().CoarseOriginXY[0];
    for (int i = 0; i < 32; ++i)
    {
        auto drift = MakeNeutralInput(3.0f + static_cast<float>(i) * 0.25f, 0.0f);
        drift.VehicleVelocityZUp = { 15.0f, 0.0f, 0.0f };
        drift.Wheels[2].SlidingPowerWatts   = 12000.0f;
        drift.Wheels[2].SlipSpeedMps        = 9.0f;
        drift.Wheels[2].SurfaceTemperatureK = 480.0f;
        drift.Wheels[2].SurfaceSpeedMps     = 24.0f;
        plume.StepFromVehicle(drift, 1.0f / 60.0f, &scene);
    }
    {
        const auto tel = plume.InspectTelemetry();
        Check(tel.CoarseOriginXY[0] > originBefore, "Toroidal CoarseOriginXY[0] advances smoothly with vehicle");
        Check(tel.WindowRelocations > 0ull, "Toroidal window relocations counted cleanly");
        Check(tel.Resident, "Plume stays resident across toroidal window scroll");
    }

    // 6. Ignited rear tyres -> flame seats + dynamic orange GI fire lights synced to WorldScene ('TFIR')
    {
        auto fire = MakeNeutralInput(11.0f, 0.0f);
        for (uint32_t c = 2u; c < 4u; ++c)
        {
            fire.Wheels[c].Ignited             = true;
            fire.Wheels[c].CombustionPowerW    = 48000.0f;
            fire.Wheels[c].SurfaceTemperatureK = 740.0f;
            fire.Wheels[c].SlidingPowerWatts   = 8000.0f;
            fire.Wheels[c].SlipSpeedMps        = 6.0f;
        }
        plume.StepFromVehicle(fire, 1.0f / 60.0f, &scene);
        const auto tel = plume.InspectTelemetry();
        Check(tel.ActiveFireLights == 2u, "2 ignited wheels produce 2 fire lights");
        Check(scene.PointLights.size() == 2u, "2 dynamic GI fire lights injected into WorldScene");
        Check(scene.DynamicLightGeneration > 0ull, "DynamicLightGeneration incremented on GI fire-light sync");
        Check(!scene.PointLights.empty() && scene.PointLights[0].Color.R > scene.PointLights[0].Color.B, "Fire GI light is warm orange");
    }

    // 7. Idle sleep after FadeCeiling (12.0 s) -> drops residency back to false and clears GI fire lights
    for (int i = 0; i < 420; ++i)
    {
        plume.StepFromVehicle(MakeNeutralInput(11.0f, 0.0f), 1.0f / 30.0f, &scene);
    }
    {
        const auto tel = plume.InspectTelemetry();
        Check(!tel.Resident, "Plume sleeps after FadeCeiling (12 s quiet) -> 0.000 ms GPU idle");
        Check(tel.ActiveSourceCount == 0u, "Idle sleep has 0 active sources");
        Check(tel.ActiveFireLights == 0u, "Idle sleep has 0 active fire lights");
        Check(scene.PointLights.empty(), "Idle sleep clears all 'TFIR' GI point lights from WorldScene");
    }

    // 8. 32^3 periodic Value+Worley detail noise determinism & dynamic range
    {
        std::vector<uint8_t> texA;
        std::vector<uint8_t> texB;
        BuildVehiclePlumeDetailNoise32(texA);
        BuildVehiclePlumeDetailNoise32(texB);
        Check(texA.size() == 32u * 32u * 32u * 4u, "Detail noise 32^3 RGBA8 exact byte size");
        Check(texA == texB, "Detail noise generation is deterministic");
        uint8_t minR = 255u, maxR = 0u, minG = 255u, maxG = 0u;
        for (size_t i = 0u; i < texA.size(); i += 4u)
        {
            if (texA[i]     < minR) minR = texA[i];
            if (texA[i]     > maxR) maxR = texA[i];
            if (texA[i + 1] < minG) minG = texA[i + 1];
            if (texA[i + 1] > maxG) maxG = texA[i + 1];
        }
        Check((maxR - minR) > 120 && (maxG - minG) > 120, "Detail noise R/G channels span rich dynamic range");
    }

    std::printf("VehiclePlumeParityValidation: %d passed, %d failed\n", gPassCount, gFailCount);
    return (gFailCount == 0) ? 0 : 1;
}
