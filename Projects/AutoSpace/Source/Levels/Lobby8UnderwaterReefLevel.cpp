/*============================================================================================================================================
                                                      LOBBY8UNDERWATERREEFLEVEL.CPP
============================================================================================================================================*/
// 🧩 Lobby 8 · Underwater reef population inside single MainWorld.WorldSpace level (shallow teal reef, 18–45 m band)

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Source/Levels/WorkspaceLobbyWorldBuilder.h"

#include "Engine/Constants/MathConstants.h"

namespace AutoSpace
{

void BuildLobby8UnderwaterReefLevel(IStudioLobbySceneBuilderContext& Ctx, const LobbyPolicy& Policy)
{
    using namespace Frontier;
    using namespace Frontier::GeometricRaster;
    using namespace Frontier::Mathematics;
    using namespace Frontier::World;

    const auto& VehicleTemplate = Ctx.InspectControlVehicle();
    (void)VehicleTemplate;
    const auto& Palette = Ctx.InspectMaterialPalette();
    auto&       Scene   = Ctx.AccessWorldScene();

    // Depth placement: one shared constant so seabed, ridge, scatter & prop seating stay coherent
    constexpr float SeabedDepthMeters  = 24.0f;
    constexpr float PropSeatingSinkMeters = 0.06f;

    // Analytic seabed height sampling keeps every seated prop flush with the dunes
    const auto SeabedY = [SeabedDepthMeters](float HtmlX, float HtmlZ) -> float
    {
        return EvaluateReefSeabedHeightMeters(HtmlX, HtmlZ, {}) - SeabedDepthMeters - PropSeatingSinkMeters;
    };

    // 1. Vehicles Folder (hero research skiff parked on the sandy channel; reef lobbies are non-driving sandboxes)
    const InstanceToken VehiclesFolder = Ctx.CreateFolderEntry("Vehicles", "Reef lineup · 1 parked hero vehicle on the sandy channel", {});
    {
        const uint16_t ReefPaint  = RegisterVehicleBodyPaintMaterial(Scene.MaterialRegister, "ReefAqua", SrgbHexToLinearRgb(0x2f8f86), 0.55f, 0.30f, 0.94f);
        const uint16_t ReefBrake  = RegisterVehicleBodyPaintMaterial(Scene.MaterialRegister, "ReefCoralCaliper", SrgbHexToLinearRgb(0xc4573a), 0.35f, 0.28f, 0.85f);
        const float    HeroX      = -2.0f;
        const float    HeroZ      =  1.5f;
        AppendSplitControlVehicleToLobby(
            Ctx, "vehicle-hero", "Hero Vehicle · Reef Shallows", "ControlledIntegrator · Parked on the sand channel",
            Axis3D{ HeroX, HeroZ, SeabedY(HeroX, HeroZ) }, { 0.78f, 14.0f, 0.0f, 0.0f },
            ReefPaint, ReefBrake, VehiclesFolder, true);
        Ctx.IncrementVehicleCount();
    }

    // 2. Reef Terrain Folder (heightfield seabed, rim ridge outcrops, scattered boulders, Gerstner water surface)
    const InstanceToken TerrainFolder = Ctx.CreateFolderEntry("Reef Terrain", "Seabed heightfield, rim spires, boulder scatter & sea-surface canopy", {});
    {
        (void)Ctx.AppendSurfaceEntity(
            "reef-seabed", "Seabed Sand Heightfield",
            "Procedural reef.seabed · FBM dunes, ripple field & meandering sandy wreck channel",
            BuildReefSeabedSurface({}, Palette),
            Axis3D{ 0.0f, 0.0f, -SeabedDepthMeters },
            Palette.Resolve(StudioMaterialCode::ReefSand), TerrainFolder, false);

        (void)Ctx.AppendSurfaceEntity(
            "reef-ridge-outcrops", "Reef Rim Rock Spires",
            "Procedural reef.ridge · noise-displaced karst spires ringing the reef patch",
            BuildReefRidgeOutcropSurface({}, Palette),
            Axis3D{ 0.0f, 0.0f, -SeabedDepthMeters },
            Palette.Resolve(StudioMaterialCode::ReefRockDark), TerrainFolder, true);

        (void)Ctx.AppendSurfaceEntity(
            "reef-boulders", "Scattered Reef Boulders",
            "Procedural reef.boulders · half-sunken displaced boulder scatter across the patch",
            BuildReefBoulderScatterSurface({}, Palette),
            Axis3D{ 0.0f, 0.0f, -SeabedDepthMeters },
            Palette.Resolve(StudioMaterialCode::ReefRockPale), TerrainFolder, true);

        // Only entity authored at sea level (World Z = 0): the Gerstner swell underside seen from below
        (void)Ctx.AppendSurfaceEntity(
            "reef-water-surface", "Sea Surface · Gerstner Underside",
            "Procedural reef.watersurface · 4-wave Gerstner swell canopy at sea level",
            BuildReefWaterSurfaceUndersideSurface({}, Palette),
            Axis3D{ 0.0f, 0.0f, 0.0f },
            Palette.Resolve(StudioMaterialCode::WaterSurfaceUnderside), TerrainFolder, false);
    }

    // 3. Coral Colony Folder (staghorn thickets, brain-coral domes, violet sea fans & ochre tube-sponge clusters)
    const InstanceToken CoralFolder = Ctx.CreateFolderEntry("Coral Colonies", "Staghorn, brain coral, sea fans & tube sponges seated on the seabed", {});
    {
        struct ReefColonySeed
        {
            float HtmlX {}; // [m]   - Local HTML X metres
            float HtmlZ {}; // [m]   - Local HTML Z metres
            float YawDeg {}; // [deg] - Seated yaw rotation
            float Scale {}; // [x]   - Colony size multiplier
        };
        const ReefColonySeed StaghornSeeds[] = {
            {  10.5f,  -6.0f,  38.0f, 1.35f }, {  16.0f,   2.5f, 122.0f, 1.05f },
            {  -8.5f,  12.0f, 264.0f, 1.55f }, { -15.0f,  -3.5f,  84.0f, 1.20f },
            {   4.0f,  17.5f, 176.0f, 0.85f }, { -21.5f,   8.0f, 310.0f, 1.10f },
            {  22.0f, -10.5f,  18.0f, 0.95f }, {  -3.0f, -14.5f, 226.0f, 1.30f },
        };
        const ReefColonySeed BrainSeeds[] = {
            {   7.0f,   5.5f,  55.0f, 1.20f }, { -11.5f,  -9.0f, 205.0f, 0.90f },
            {  19.5f,   9.5f, 320.0f, 1.45f }, {  -4.5f,   6.5f, 140.0f, 0.80f },
            {  25.5f,  -1.0f,  95.0f, 1.10f }, { -18.0f,  15.5f, 262.0f, 1.30f },
        };
        const ReefColonySeed SeaFanSeeds[] = {
            {   9.0f,  -12.0f,  72.0f, 1.25f }, { -13.5f,   4.0f, 288.0f, 1.00f },
            {  14.0f,  14.0f, 165.0f, 1.40f }, {  -6.5f, -17.5f,  35.0f, 0.90f },
        };
        const ReefColonySeed SpongeSeeds[] = {
            {  12.5f,   8.5f,  200.0f, 1.15f }, {  -9.0f, -13.0f, 118.0f, 1.35f },
            {  20.0f,  -6.5f,  64.0f, 0.95f },
        };

        for (std::size_t Index = 0; Index < std::size(StaghornSeeds); ++Index)
        {
            const auto& Seed = StaghornSeeds[Index];
            (void)Ctx.AppendSurfaceEntity(
                "reef-staghorn-" + std::to_string(Index), "Staghorn Coral Colony",
                "Procedural reef.staghorn · recursive phototropic branching thicket",
                BuildReefStaghornCoralSurface(
                    { Seed.Scale * 1.70f, 3u, 0x37a9c1u + static_cast<uint32_t>(Index) * 131u },
                    Palette, {}),
                Axis3D{ Seed.HtmlX, Seed.HtmlZ, SeabedY(Seed.HtmlX, Seed.HtmlZ) },
                Palette.Resolve(StudioMaterialCode::CoralStaghorn), CoralFolder, true,
                Axis3D{ 0.0f, 0.0f, Seed.YawDeg });
        }
        for (std::size_t Index = 0; Index < std::size(BrainSeeds); ++Index)
        {
            const auto& Seed = BrainSeeds[Index];
            (void)Ctx.AppendSurfaceEntity(
                "reef-brain-" + std::to_string(Index), "Brain Coral Dome",
                "Procedural reef.brain · groove-labyrinth hemisphere with smooth dome normals",
                BuildReefBrainCoralSurface({ Seed.Scale * 1.15f, 0x62b41du + static_cast<uint32_t>(Index) * 211u }, Palette),
                Axis3D{ Seed.HtmlX, Seed.HtmlZ, SeabedY(Seed.HtmlX, Seed.HtmlZ) },
                Palette.Resolve(StudioMaterialCode::CoralBrain), CoralFolder, true,
                Axis3D{ 0.0f, 0.0f, Seed.YawDeg });
        }
        for (std::size_t Index = 0; Index < std::size(SeaFanSeeds); ++Index)
        {
            const auto& Seed = SeaFanSeeds[Index];
            (void)Ctx.AppendSurfaceEntity(
                "reef-seafan-" + std::to_string(Index), "Violet Sea Fan Plume",
                "Procedural reef.seafan · lobed gorgonian rib plume on a holdfast stub",
                BuildReefSeaFanSurface({ Seed.Scale * 1.45f, 0x19f3abu + static_cast<uint32_t>(Index) * 307u }, Palette),
                Axis3D{ Seed.HtmlX, Seed.HtmlZ, SeabedY(Seed.HtmlX, Seed.HtmlZ) },
                Palette.Resolve(StudioMaterialCode::SeaFanViolet), CoralFolder, true,
                Axis3D{ 0.0f, 0.0f, Seed.YawDeg });
        }
        for (std::size_t Index = 0; Index < std::size(SpongeSeeds); ++Index)
        {
            const auto& Seed = SpongeSeeds[Index];
            (void)Ctx.AppendSurfaceEntity(
                "reef-sponge-" + std::to_string(Index), "Ochre Tube Sponge Cluster",
                "Procedural reef.sponge · open truncated-cone sponge cluster with inner lips",
                BuildReefTubeSpongeSurface({ 5u + static_cast<uint32_t>(Index) % 4u, 0x74c2e9u + static_cast<uint32_t>(Index) * 173u }, Palette),
                Axis3D{ Seed.HtmlX, Seed.HtmlZ, SeabedY(Seed.HtmlX, Seed.HtmlZ) },
                Palette.Resolve(StudioMaterialCode::SpongeOchre), CoralFolder, true,
                Axis3D{ 0.0f, 0.0f, Seed.YawDeg });
        }
    }

    // 4. Underwater Light Rigs (raking teal sun + caustic shimmer fill; reef lobbies skip studio rigs)
    const InstanceToken LightFolder = Ctx.CreateFolderEntry("Lights", "Sub-surface sun shaft & turquoise caustic fill luminaires", {});
    if (Policy.EnableStudioLightingRigs)
    {
        const Axis3D SunPos   = Axis3D{ -6.0f, 4.0f, -1.5f };
        const Axis3D CausticPos = Axis3D{ 7.5f, -5.0f, -3.2f };

        const LinearRGB SunLamp { 0.55f, 0.92f, 1.05f };
        const auto SunQuad = ConstructAimedAreaQuadLight(SunPos, Axis3D{ 0.0f, 0.0f, -22.0f }, 9.0f, 7.0f, SunLamp);
        Scene.AreaLights.push_back(SunQuad);
        (void)Ctx.AppendLuminaireEntity("Filtered Sun Surface Light", "Rect Area Light · sun disk refracted through 24 m of water", "light:area", SunPos,
            { 2u, 0.55f, 0.92f, 1.05f, 60.0f, 55.0f, true }, LightFolder, ComputeAreaQuadEulerDegrees(SunQuad));

        const LinearRGB CausticLamp { 0.18f, 0.62f, 0.66f };
        const auto CausticQuad = ConstructAimedAreaQuadLight(CausticPos, Axis3D{ 2.0f, -1.0f, -23.0f }, 6.0f, 5.0f, CausticLamp);
        Scene.AreaLights.push_back(CausticQuad);
        (void)Ctx.AppendLuminaireEntity("Caustic Shimmer Fill Light", "Rect Area Light · turquoise caustic bounce fill from the channel", "light:area", CausticPos,
            { 2u, 0.18f, 0.62f, 0.66f, 42.0f, 62.0f, true }, LightFolder, ComputeAreaQuadEulerDegrees(CausticQuad));
    }

    // 5. Camera Rigs & Presets (editor fly camera above the channel + hero seabed waypoint)
    const InstanceToken CamFolder = Ctx.CreateFolderEntry("Camera Rigs", "Editor reef navigation camera & hero seabed waypoint", {});
    const Axis3D EditorCamPos = Axis3D{ 14.0f, -18.0f, -13.0f };
    (void)Ctx.AppendCameraEntity("Editor Camera", "Unrestricted 3D editor navigation camera", EditorCamPos,
        { 35.0f, 36.0f, 0.1f, 2500.0f, true }, CamFolder, true);

    {
        PerspectiveCameraBasis HeroCam {};
        HeroCam.CameraOrigin       = Axis3D{ 9.5f, -12.5f, SeabedY(9.5f, -12.5f) + 1.65f };
        HeroCam.TargetPoint        = Axis3D{ -2.0f, 1.5f, SeabedY(-2.0f, 1.5f) + 1.05f };
        HeroCam.WorldUpAxis        = { 0.0f, 0.0f, 1.0f };
        HeroCam.VerticalFovRadians = 42.0f * Constants::DegToRadFloat;
        HeroCam.ViewportWidthPx    = 1280u;
        HeroCam.ViewportHeightPx   = 720u;
        HeroCam.NearClipMeters     = 0.10f;
        Ctx.AppendCameraPreset({ "reef-hero", "Hero · Reef Channel Vantage", HeroCam });

        PerspectiveCameraBasis OverviewCam {};
        OverviewCam.CameraOrigin       = Axis3D{ 30.0f, -34.0f, -15.5f };
        OverviewCam.TargetPoint        = Axis3D{ -4.0f, 6.0f, SeabedY(-4.0f, 6.0f) + 2.2f };
        OverviewCam.WorldUpAxis        = { 0.0f, 0.0f, 1.0f };
        OverviewCam.VerticalFovRadians = 52.0f * Constants::DegToRadFloat;
        OverviewCam.ViewportWidthPx    = 1280u;
        OverviewCam.ViewportHeightPx   = 720u;
        OverviewCam.NearClipMeters     = 0.10f;
        Ctx.AppendCameraPreset({ "reef-overview", "Overview · Rim Ridge Panorama", OverviewCam });
    }

    // 6. Shallow Reef Water Column Atmosphere (teal absorption sky, green-cyan height fog, crepuscular surface shafts)
    const InstanceToken SkyFolder = Ctx.CreateFolderEntry("Water Column Atmosphere", "Submerged teal medium with god-ray surface shafts & height fog", {});
    {
        constexpr float SunAzimuthDeg   = 118.0f;
        constexpr float SunElevationDeg = 62.0f; // Near-overhead tropical sun for crisp shafts
        const float AzRad = SunAzimuthDeg * Constants::DegToRadFloat;
        const float ElRad = SunElevationDeg * Constants::DegToRadFloat;
        const Axis3D SunDir = NormalizeAxis(
            { std::cos(ElRad) * std::cos(AzRad),
              std::cos(ElRad) * std::sin(AzRad),
              std::sin(ElRad) },
            { -0.5f, 0.6f, 0.6f });

        for (auto& M : Scene.Atmosphere.Moons)
        {
            M.Visible = false;
        }
        Scene.Atmosphere.Stars.StarfieldEnabled           = false;
        Scene.Atmosphere.LocalCloud.LocalEnabled          = false;
        Scene.Atmosphere.Clouds.CloudShadow.ShadowEnabled = false;
        Scene.Atmosphere.Clouds.CloudsEnabled             = false;
        Scene.Atmosphere.Medium.AtmosphereEnabled         = true;
        Scene.Atmosphere.Medium.SkyTint                   = { 0.52f, 0.88f, 0.96f }; // Green-cyan water-column tint
        Scene.Atmosphere.Medium.SkyBrightnessMultiplier   = 0.85f;
        Scene.Atmosphere.Solar.SolarEnabled               = true;
        Scene.Atmosphere.Solar.ManualDirectionOverride    = true;
        Scene.Atmosphere.Solar.ManualAzimuthDegrees       = SunAzimuthDeg;
        Scene.Atmosphere.Solar.ManualElevationDegrees     = SunElevationDeg;
        Scene.Atmosphere.Solar.SolarIntensityMultiplier   = 14.0f; // Surface-filtered, red-band absorbed
        Scene.Atmosphere.Solar.DirectGainMultiplier       = 2.2f;

        // Height fog = water-column murk (dense teal extinction e-folding over 30 m from the seabed datum)
        Scene.Atmosphere.Fog.HeightFog.Enabled                = true;
        Scene.Atmosphere.Fog.HeightFog.Density                = 0.052f;
        Scene.Atmosphere.Fog.HeightFog.FalloffHeightMeters    = 30.0f;
        Scene.Atmosphere.Fog.HeightFog.BaseAltitudeMeters     = -SeabedDepthMeters - 2.0f;
        Scene.Atmosphere.Fog.HeightFog.SunScatterIntensity    = 0.85f;
        Scene.Atmosphere.Fog.HeightFog.HeightColour           = { 0.10f, 0.42f, 0.46f };
        // Aerial fog = long-range turbidity fading to deep teal
        Scene.Atmosphere.Fog.AerialFog.Enabled                = true;
        Scene.Atmosphere.Fog.AerialFog.DensityMultiplier      = 1.35f;
        Scene.Atmosphere.Fog.AerialFog.StartDistanceMeters    = 12.0f;
        Scene.Atmosphere.Fog.AerialFog.MieBlend               = 0.52f;
        Scene.Atmosphere.Fog.AerialFog.ScaleHeightMeters      = 42.0f;
        Scene.Atmosphere.Fog.AerialFog.AnisotropyG            = 0.62f;
        Scene.Atmosphere.Fog.AerialFog.AerialTint             = { 0.14f, 0.48f, 0.52f };
        // God rays = crepuscular surface shafts raking down through the water column
        Scene.Atmosphere.Fog.GodRays.Enabled                  = true;
        Scene.Atmosphere.Fog.GodRays.Intensity                = 1.55f;
        Scene.Atmosphere.Fog.GodRays.AnisotropyG              = 0.86f;
        Scene.Atmosphere.Fog.GodRays.Decay                    = 0.95f;
        Scene.Atmosphere.Fog.GodRays.Density                  = 0.78f;
        Scene.Atmosphere.Fog.GodRays.MaxDistanceMeters        = 46.0f;
        Scene.Atmosphere.Fog.GodRays.SampleSteps              = 26u;
        Scene.Atmosphere.Fog.GodRays.InteractWithClouds       = false;
        Scene.Atmosphere.Fog.GodRays.ShaftTint                = { 0.62f, 0.94f, 1.00f };
        Scene.Atmosphere.Fog.LocalFogs.clear();

        Scene.Sun.DirectionToSun  = SunDir;
        Scene.Sun.SolarIrradiance = { 0.62f, 1.38f, 1.62f }; // Red band already absorbed by the water column
        Scene.SkyRadiance         = { 0.09f, 0.34f, 0.40f };

        AtmosphereInstanceParameters AtmoParams {};
        AtmoParams.VisibilityEnabled = true;
        Ctx.AppendAtmosphereEntity(
            "Reef Water Column Sky",
            "Submerged teal medium · filtered near-overhead tropical sun",
            AtmoParams,
            SkyFolder);
    }

    // Suspension particles: slow marine-snow drift above the sandy channel
    Ctx.AppendParticleEmitter(
        "reef-marine-snow", "Marine Snow Drift",
        "Frontier::ParticleSpace (ground-dust) · 220 slow drifting detritus motes",
        "ground-dust", Axis3D{ 0.0f, 0.0f, -SeabedDepthMeters + 6.0f }, 220u, 26.0f, CoralFolder);
}

} // namespace AutoSpace