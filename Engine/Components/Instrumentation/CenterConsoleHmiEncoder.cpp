/*============================================================================================================================================
                                                   CENTERCONSOLEHMIENCODER.CPP
============================================================================================================================================*/
// 🧩 Modular GPU primitive encoder for Surface 3: Frontier OS v3.7.2 ("Graphite") HMI & Interactive Application Suite

#include "Engine/Components/Instrumentation/CenterConsoleHmiEncoder.h"
#include "Engine/Components/Instrumentation/FrontierOsApps.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace Frontier::Components::Instrumentation
{

void CenterConsoleHmiEncoder::Initialize() noexcept
{
    PageSlideMotion_.ResetToTarget(0.0f);
    ArcadeLaneMotion_.ResetToTarget(0.0f);
    SampleAccumSeconds_ = 0.0;
    RingSamples_.fill(0.0f);
    WaveformTexelsRgba8_.assign(static_cast<std::size_t>(WaveformSampleCount) * WaveformChannelCount * 4u, 0u);
    EnsureAssetsLoaded();
}

void CenterConsoleHmiEncoder::EnsureAssetsLoaded() noexcept
{
    if (AssetsAttempted_)
    {
        return;
    }
    AssetsAttempted_ = true;
    OsAtlas_.Initialize();
    Os3dScene_.Initialize();
}

void CenterConsoleHmiEncoder::AdvanceWaveformSamples(const VehicleInstrumentReading& Reading) noexcept
{
    if (WaveformTexelsRgba8_.size() != static_cast<std::size_t>(WaveformSampleCount) * WaveformChannelCount * 4u)
    {
        WaveformTexelsRgba8_.assign(static_cast<std::size_t>(WaveformSampleCount) * WaveformChannelCount * 4u, 0u);
    }

    SampleAccumSeconds_ += std::clamp(Reading.DeltaSeconds, 0.0f, 0.1f);
    if (SampleAccumSeconds_ < 0.032)
    {
        return;
    }
    SampleAccumSeconds_ = 0.0;

    const float S0 = std::clamp(Reading.SpeedKph / 320.0f, 0.0f, 1.0f);
    const float S1 = std::clamp(Reading.EngineRpm / std::max(1000.0f, Reading.MaximumRpm), 0.0f, 1.0f);
    const float S2 = std::clamp(std::fabs(Reading.LateralG) / 2.2f, 0.0f, 1.0f);
    const float S3 = std::clamp(Reading.Throttle01, 0.0f, 1.0f);
    const float Vals[4] = { S0, S1, S2, S3 };

    for (uint32_t Ch = 0u; Ch < WaveformChannelCount; ++Ch)
    {
        for (uint32_t Col = 0u; Col + 1u < WaveformSampleCount; ++Col)
        {
            RingSamples_[Ch * WaveformSampleCount + Col] = RingSamples_[Ch * WaveformSampleCount + Col + 1u];
        }
        RingSamples_[Ch * WaveformSampleCount + (WaveformSampleCount - 1u)] = Vals[Ch];
        for (uint32_t Col = 0u; Col < WaveformSampleCount; ++Col)
        {
            const uint8_t Q = static_cast<uint8_t>(std::clamp(std::lround(RingSamples_[Ch * WaveformSampleCount + Col] * 255.0f), 0l, 255l));
            const std::size_t Off = (static_cast<std::size_t>(Ch) * WaveformSampleCount + Col) * 4u;
            WaveformTexelsRgba8_[Off + 0u] = Q;
            WaveformTexelsRgba8_[Off + 1u] = Q;
            WaveformTexelsRgba8_[Off + 2u] = Q;
            WaveformTexelsRgba8_[Off + 3u] = 255u;
        }
    }
}

void CenterConsoleHmiEncoder::AdvanceApplicationTimeline(
    float                        DeltaSeconds,
    HmiInteractiveConfiguration& InOutConfiguration) noexcept
{
    InOutConfiguration.MarketDownloadProgress01 =
        std::clamp(InOutConfiguration.MarketDownloadProgress01 + DeltaSeconds * 0.25f, 0.0f, 1.0f);
}

void CenterConsoleHmiEncoder::RefreshDynamicViewportIfNeeded(const HmiInteractiveConfiguration&) noexcept
{
    if (!OsAtlas_.QueryLoaded())
    {
        return;
    }

    const bool NeedScreensaver = (OsState_.ShellMode == FrontierOs::ShellLayerMode::Screensaver);
    const bool Need3dVehicle =
        (OsState_.ShellMode == FrontierOs::ShellLayerMode::Home && OsState_.Settings.HomeWall == FrontierOs::HomeWallSource::Vehicle) ||
        (OsState_.ShellMode == FrontierOs::ShellLayerMode::AppWindow &&
         (OsState_.ForegroundApp == FrontierOs::AppId::Configurator ||
          OsState_.ForegroundApp == FrontierOs::AppId::Paint ||
          OsState_.ForegroundApp == FrontierOs::AppId::Lighting));

    if (!NeedScreensaver && !Need3dVehicle)
    {
        return;
    }

    auto Mix = [](uint64_t H, uint64_t V) noexcept -> uint64_t { return (H ^ V) * 1099511628211ull; };
    uint64_t Sig = 14695981039346656037ull;
    Sig = Mix(Sig, NeedScreensaver ? 1ull : 2ull);
    if (NeedScreensaver)
    {
        Sig = Mix(Sig, OsState_.Settings.ScreensaverScene);
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.ScreensaverTimeSec * 100.0f)));
    }
    else
    {
        const bool Xray = (OsState_.ForegroundApp == FrontierOs::AppId::Configurator) &&
                          (OsState_.ActiveTuneSection != FrontierOs::TuneSection::Overview || OsState_.TuneXrayEnabled);
        const bool Night = (OsState_.ForegroundApp == FrontierOs::AppId::Lighting);
        Sig = Mix(Sig, Xray ? 1ull : 0ull);
        Sig = Mix(Sig, Night ? 1ull : 0ull);
        Sig = Mix(Sig, static_cast<uint64_t>(OsState_.ForegroundApp));
        Sig = Mix(Sig, static_cast<uint64_t>(OsState_.ActiveTuneSection));
        Sig = Mix(Sig, static_cast<uint64_t>(OsState_.Tune.RideFrontMm + 100));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.CameraYawRad * 100.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.CameraPitchRad * 100.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.CameraZoom * 100.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.Paint.Body.Color.Red * 255.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.Paint.Body.Color.Green * 255.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(std::lround(OsState_.Paint.Body.Color.Blue * 255.0f)));
        Sig = Mix(Sig, static_cast<uint64_t>(OsState_.Paint.Body.Finish));
        Sig = Mix(Sig, static_cast<uint64_t>(OsState_.Lighting.HeadlampMode));
        Sig = Mix(Sig, OsState_.Lighting.TailLights ? 1ull : 0ull);
    }

    if (Sig == LastViewportSig_ && !ViewportScratchRgba8_.empty())
    {
        return;
    }
    LastViewportSig_ = Sig;

    if (NeedScreensaver)
    {
        FrontierOs::FrontierOs3dScene::RenderScreensaverRgba8(
            OsState_.Settings.ScreensaverScene,
            OsState_.ScreensaverTimeSec,
            FrontierOs::FrontierOsAtlas::ViewportSlotWidth,
            FrontierOs::FrontierOsAtlas::ViewportSlotHeight,
            ViewportScratchRgba8_);
    }
    else
    {
        const bool Xray = (OsState_.ForegroundApp == FrontierOs::AppId::Configurator) &&
                          (OsState_.ActiveTuneSection != FrontierOs::TuneSection::Overview || OsState_.TuneXrayEnabled);
        const bool Night = (OsState_.ForegroundApp == FrontierOs::AppId::Lighting);
        uint32_t Mask = 0u;
        switch (OsState_.ActiveTuneSection)
        {
            case FrontierOs::TuneSection::Suspension: Mask = (1u << 14u); break;                          // PART_SUSPENSION
            case FrontierOs::TuneSection::Drivetrain: Mask = (1u << 11u) | (1u << 12u) | (1u << 13u); break; // DRIVESHAFT|DIFF|AXLE
            case FrontierOs::TuneSection::Gearbox:    Mask = (1u << 10u); break;                          // PART_GEARBOX
            case FrontierOs::TuneSection::Tires:      Mask = (1u << 4u) | (1u << 5u); break;              // PART_TIRE | PART_RIM
            case FrontierOs::TuneSection::Brakes:     Mask = (1u << 15u) | (1u << 6u); break;             // PART_DISC | PART_CALIPER
            case FrontierOs::TuneSection::Aero:       Mask = (1u << 16u); break;                          // PART_WING
            case FrontierOs::TuneSection::Engine:     Mask = (1u << 9u) | (1u << 18u) | (1u << 19u); break; // ENGINE|COOLING|EXHAUST
            default: break;
        }
        Os3dScene_.RenderVehicleViewportRgba8(
            OsState_,
            Xray,
            Night,
            Mask,
            FrontierOs::FrontierOsAtlas::ViewportSlotWidth,
            FrontierOs::FrontierOsAtlas::ViewportSlotHeight,
            ViewportScratchRgba8_);
    }

    OsAtlas_.UpdateLiveViewportSlot(
        ViewportScratchRgba8_,
        FrontierOs::FrontierOsAtlas::ViewportSlotWidth,
        FrontierOs::FrontierOsAtlas::ViewportSlotHeight);
}

void CenterConsoleHmiEncoder::EncodeSurface(
    InstrumentPrimitiveBuffer&         OutBuffer,
    const ProceduralTypefaceSheet&     Typeface,
    const VehicleInstrumentReading&    Reading,
    const HmiInteractiveConfiguration& Configuration)
{
    EnsureAssetsLoaded();
    RefreshDynamicViewportIfNeeded(Configuration);

    LastWidthPx_  = std::max(1u, OutBuffer.QueryWidthPx());
    LastHeightPx_ = std::max(1u, OutBuffer.QueryHeightPx());
    OutBuffer.ResetEntries();
    HitRegions_.clear();
    OsHits_.clear();

    const float Scale = std::min(static_cast<float>(LastWidthPx_) / 1920.0f, static_cast<float>(LastHeightPx_) / 1080.0f);
    const FrontierOs::ThemePalette Palette = FrontierOs::ResolveThemePalette(
        OsState_.Settings.Theme,
        OsState_.Settings.Accent,
        OsState_.Settings.HighContrast);

    FrontierOs::UiContext Ctx {
        OutBuffer,
        Typeface,
        OsAtlas_,
        Palette,
        OsHits_,
        Scale,
        static_cast<float>(LastWidthPx_),
        static_cast<float>(LastHeightPx_),
    };

    using Mode = FrontierOs::ShellLayerMode;
    using App  = FrontierOs::AppId;

    if (OsState_.ShellMode == Mode::Boot)
    {
        FrontierOs::EncodeBootScreen(Ctx, 1.0f);
        return;
    }

    if (OsState_.ShellMode == Mode::Screensaver)
    {
        FrontierOs::DrawAtlasQuad(Ctx, 0.0f, 0.0f, 1920.0f, 1080.0f, OsAtlas_.QueryLiveViewportUv());
        FrontierOs::EncodeScreensaverHud(Ctx, OsState_);
        return;
    }

    const bool OnApp = (OsState_.ShellMode == Mode::AppWindow ||
                        OsState_.ShellMode == Mode::Drawer ||
                        OsState_.ShellMode == Mode::Shade);

    if (OsState_.ShellMode == Mode::Lock)
    {
        FrontierOs::EncodeLockScreen(Ctx, OsState_, Reading);
        FrontierOs::EncodeStatusBar(Ctx, OsState_, Reading, false);
        FrontierOs::EncodeOverlays(Ctx, OsState_);
        return;
    }

    if (OsState_.ShellMode == Mode::Home)
    {
        FrontierOs::EncodeHomeScreen(Ctx, OsState_, Reading);
    }
    else if (OsState_.ShellMode == Mode::Overview)
    {
        FrontierOs::EncodeRecentsOverview(Ctx, OsState_);
    }
    else if (OsState_.ShellMode == Mode::Drawer)
    {
        FrontierOs::EncodeAppDrawer(Ctx, OsState_);
    }
    else if (OsState_.ShellMode == Mode::Shade)
    {
        FrontierOs::EncodeShadeControlCenter(Ctx, OsState_, Reading);
    }
    else if (OsState_.ShellMode == Mode::AppWindow)
    {
        switch (OsState_.ForegroundApp)
        {
            case App::Configurator: FrontierOs::EncodeAppTune(Ctx, OsState_, Reading); break;
            case App::Paint:        FrontierOs::EncodeAppPaint(Ctx, OsState_); break;
            case App::Lighting:     FrontierOs::EncodeAppLighting(Ctx, OsState_); break;
            case App::Telemetry:    FrontierOs::EncodeAppTelemetry(Ctx, OsState_, Reading); break;
            case App::Cockpit:      FrontierOs::EncodeAppCockpit(Ctx, OsState_, Reading); break;
            case App::Energy:       FrontierOs::EncodeAppEnergy(Ctx, OsState_, Reading); break;
            case App::Store:        FrontierOs::EncodeAppStore(Ctx, OsState_); break;
            case App::Settings:     FrontierOs::EncodeAppSettings(Ctx, OsState_); break;
            case App::Gallery:      FrontierOs::EncodeAppGallery(Ctx, OsState_); break;
            case App::Radio:        FrontierOs::EncodeAppRadio(Ctx, OsState_); break;
            case App::Messaging:    FrontierOs::EncodeAppMessaging(Ctx, OsState_); break;
            case App::Exchange:     FrontierOs::EncodeAppExchange(Ctx, OsState_); break;
            case App::Online:       FrontierOs::EncodeAppOnline(Ctx, OsState_); break;
            case App::Finance:      FrontierOs::EncodeAppFinance(Ctx, OsState_); break;
            case App::Newsstand:    FrontierOs::EncodeAppNewsstand(Ctx, OsState_); break;
            case App::NeonDrift:
            case App::LaneRush:
            case App::Breaker:
            case App::Tiles2048:    FrontierOs::EncodeAppArcadeGame(Ctx, OsState_, Configuration); break;
            default:                FrontierOs::EncodeHomeScreen(Ctx, OsState_, Reading); break;
        }
    }

    if (OsState_.ShellMode != Mode::Shade)
    {
        FrontierOs::EncodeStatusBar(Ctx, OsState_, Reading, OnApp);
        FrontierOs::EncodeNavBar(Ctx, OsState_, OnApp);
    }

    FrontierOs::EncodeOverlays(Ctx, OsState_);

    // Display brightness & Night light stage post-filter
    if (OsState_.Settings.NightLight)
    {
        FrontierOs::DrawBox(Ctx, 0.0f, 0.0f, 1920.0f, 1080.0f, 0.0f, { 1.0f, 0.55f, 0.16f, 0.12f });
    }
    if (OsState_.Settings.Brightness < 0.99f)
    {
        FrontierOs::DrawBox(Ctx, 0.0f, 0.0f, 1920.0f, 1080.0f, 0.0f, { 0.0f, 0.0f, 0.0f, 1.0f - std::clamp(OsState_.Settings.Brightness, 0.15f, 1.0f) });
    }
}

void CenterConsoleHmiEncoder::HandleOsCommand(uint32_t CommandId, int32_t Arg0) noexcept
{
    using Mode = FrontierOs::ShellLayerMode;
    using App  = FrontierOs::AppId;

    if (CommandId == 1001u)
    {
        OsState_.ShellMode = (OsState_.ShellMode == Mode::Shade) ? Mode::Home : Mode::Shade;
    }
    else if (CommandId == 1002u)
    {
        OsState_.ShellMode = (OsState_.ShellMode == Mode::Drawer) ? Mode::Home : Mode::Drawer;
    }
    else if (CommandId == 1003u)
    {
        OsState_.ShellMode = (OsState_.ShellMode == Mode::Overview) ? Mode::Home : Mode::Overview;
    }
    else if (CommandId == 1004u)
    {
        OsState_.ShellMode = Mode::Home;
    }
    else if (CommandId == 1005u)
    {
        if (OsState_.ShellMode == Mode::Shade || OsState_.ShellMode == Mode::Drawer ||
            OsState_.ShellMode == Mode::Overview || OsState_.ShellMode == Mode::Screensaver)
        {
            OsState_.ShellMode = (OsState_.ForegroundApp != App::None) ? Mode::AppWindow : Mode::Home;
        }
        else if (OsState_.ShellMode == Mode::AppWindow)
        {
            OsState_.ShellMode = Mode::Home;
            OsState_.ForegroundApp = App::None;
        }
    }
    else if (CommandId == 1007u)
    {
        OsState_.Settings.MasterVolume = std::clamp(OsState_.Settings.MasterVolume + static_cast<float>(Arg0) * 0.01f, 0.0f, 1.0f);
        OsState_.Settings.VolumeMuted = false;
    }
    else if (CommandId == 1008u)
    {
        OsState_.Settings.VolumeMuted = !OsState_.Settings.VolumeMuted;
    }
    else if (CommandId == 1009u)
    {
        OsState_.ShellMode = Mode::Home;
    }
    else if (CommandId == 1010u)
    {
        OsState_.ShellMode = Mode::Lock;
    }
    else if (CommandId >= 1100u && CommandId < 1120u)
    {
        const App Target = static_cast<App>(CommandId - 1100u);
        OsState_.ForegroundApp = Target;
        OsState_.ShellMode = Mode::AppWindow;
        auto It = std::find(OsState_.RecentApps.begin(), OsState_.RecentApps.end(), Target);
        if (It != OsState_.RecentApps.end()) OsState_.RecentApps.erase(It);
        OsState_.RecentApps.insert(OsState_.RecentApps.begin(), Target);
    }
    else if (CommandId == 1201u) OsState_.Settings.WifiOn = !OsState_.Settings.WifiOn;
    else if (CommandId == 1202u) OsState_.Settings.BluetoothOn = !OsState_.Settings.BluetoothOn;
    else if (CommandId == 1203u) OsState_.Settings.DndEnabled = !OsState_.Settings.DndEnabled;
    else if (CommandId == 1204u) OsState_.Settings.NightLight = !OsState_.Settings.NightLight;
    else if (CommandId == 1205u) OsState_.Settings.LocationEnabled = !OsState_.Settings.LocationEnabled;
    else if (CommandId == 1206u) OsState_.Settings.EcoMode = !OsState_.Settings.EcoMode;
    else if (CommandId == 1207u) OsState_.Settings.SelfMicMuted = !OsState_.Settings.SelfMicMuted;
    else if (CommandId == 1208u) OsState_.ShellMode = Mode::Screensaver;
    else if (CommandId == 1209u) OsState_.Settings.Theme = (OsState_.Settings.Theme == FrontierOs::ThemeId::Day) ? FrontierOs::ThemeId::Graphite : FrontierOs::ThemeId::Day;
    else if (CommandId == 1212u) OsState_.Settings.HomeWall = (OsState_.Settings.HomeWall == FrontierOs::HomeWallSource::Vehicle) ? FrontierOs::HomeWallSource::Solid : FrontierOs::HomeWallSource::Vehicle;
    else if (CommandId == 1213u) OsState_.Settings.UiSounds = !OsState_.Settings.UiSounds;
    else if (CommandId == 1214u) OsState_.Settings.HeadsUpEnabled = !OsState_.Settings.HeadsUpEnabled;
    else if (CommandId >= 1220u && CommandId < 1229u)
    {
        OsState_.ForegroundApp = App::Settings;
        OsState_.ShellMode = Mode::AppWindow;
        OsState_.ActiveSettingsSection = static_cast<FrontierOs::SettingsSection>(CommandId - 1220u);
    }
    else if (CommandId == 1230u) OsState_.Notifications.clear();
    else if (CommandId >= 1240u && CommandId < 1250u)
    {
        const std::size_t Idx = CommandId - 1240u;
        if (Idx < OsState_.Notifications.size()) OsState_.Notifications.erase(OsState_.Notifications.begin() + static_cast<std::ptrdiff_t>(Idx));
    }
    else if (CommandId == 1270u) OsState_.RecentApps.clear();
    else if (CommandId == 1280u || CommandId == 1281u) OsState_.ActiveOverlay = FrontierOs::OverlayKind::None;
    else if (CommandId == 2001u) OsState_.TuneXrayEnabled = !OsState_.TuneXrayEnabled;
    else if (CommandId == 2010u)
    {
        OsState_.ActiveTuneSection = static_cast<FrontierOs::TuneSection>(Arg0);
        switch (OsState_.ActiveTuneSection)
        {
            case FrontierOs::TuneSection::Suspension:
            case FrontierOs::TuneSection::Tires:
                OsState_.CameraYawRad = 3.14159f; OsState_.CameraPitchRad = 0.03f; OsState_.CameraZoom = 1.07f; break;
            case FrontierOs::TuneSection::Drivetrain:
                OsState_.CameraYawRad = -1.5708f; OsState_.CameraPitchRad = 1.50f; OsState_.CameraZoom = 0.96f; break;
            case FrontierOs::TuneSection::Aero:
                OsState_.CameraYawRad = -1.5708f; OsState_.CameraPitchRad = 0.10f; OsState_.CameraZoom = 1.12f; break;
            default:
                OsState_.CameraYawRad = 2.3708f; OsState_.CameraPitchRad = 0.28f; OsState_.CameraZoom = 1.00f; break;
        }
    }
    else if (CommandId == 2020u)
    {
        static constexpr float kYaws[5]   = { 2.3708f, 3.14159f, 1.5708f, -1.5708f, -1.5708f };
        static constexpr float kPitch[5]  = { 0.28f,   0.03f,    0.08f,   0.10f,    1.50f };
        static constexpr float kZoom[5]   = { 1.00f,   1.07f,    1.12f,   1.12f,    0.96f };
        const int I = std::clamp(Arg0, 0, 4);
        OsState_.CameraYawRad = kYaws[I];
        OsState_.CameraPitchRad = kPitch[I];
        OsState_.CameraZoom = kZoom[I];
    }
    else if (CommandId == 2110u) OsState_.ActivePaintSection = static_cast<FrontierOs::PaintSection>(Arg0);
    else if (CommandId == 2120u) OsState_.Paint.ActiveZone = static_cast<FrontierOs::PaintZone>(Arg0);
    else if (CommandId == 2140u) OsState_.Paint.Body.Finish = static_cast<FrontierOs::PaintFinish>(Arg0);
    else if (CommandId == 2210u) OsState_.ActiveLightingSection = static_cast<FrontierOs::LightingSection>(Arg0);
    else if (CommandId == 2220u) OsState_.Lighting.HeadlampMode = static_cast<uint8_t>(std::clamp(Arg0, 0, 3));
    else if (CommandId == 2221u) OsState_.Lighting.DrlSignature = !OsState_.Lighting.DrlSignature;
    else if (CommandId == 2222u) OsState_.Lighting.TailLights = !OsState_.Lighting.TailLights;
    else if (CommandId == 2223u) OsState_.Lighting.UnderglowOn = !OsState_.Lighting.UnderglowOn;
    else if (CommandId == 2224u) OsState_.Lighting.AmbientOn = !OsState_.Lighting.AmbientOn;
    else if (CommandId == 2310u) OsState_.ActiveTelemetrySection = static_cast<FrontierOs::TelemetrySection>(Arg0);
    else if (CommandId == 2401u) OsState_.ClusterStartupSweep = !OsState_.ClusterStartupSweep;
    else if (CommandId == 2402u) OsState_.ClusterDriveAccents = !OsState_.ClusterDriveAccents;
    else if (CommandId == 2403u) OsState_.CockpitDisplayTab = (Arg0 != 0);
    else if (CommandId == 2410u) OsState_.SelectedClusterIdx = static_cast<uint8_t>(std::clamp(Arg0, 0, 4));
    else if (CommandId == 2510u) OsState_.ActiveEnergySection = static_cast<FrontierOs::EnergySection>(Arg0);
    else if (CommandId == 2520u) OsState_.PowertrainKind = static_cast<uint8_t>(std::clamp(Arg0, 0, 3));
    else if (CommandId == 3010u) OsState_.ActiveStoreSection = static_cast<FrontierOs::StoreSection>(Arg0);
    else if (CommandId == 3110u) OsState_.ActiveSettingsSection = static_cast<FrontierOs::SettingsSection>(Arg0);
    else if (CommandId == 3120u) OsState_.Settings.SignedIn = !OsState_.Settings.SignedIn;
    else if (CommandId == 3121u) OsState_.Settings.OnlineServices = !OsState_.Settings.OnlineServices;
    else if (CommandId == 3122u) OsState_.Settings.CloudSave = !OsState_.Settings.CloudSave;
    else if (CommandId == 3123u) OsState_.Settings.Crossplay = !OsState_.Settings.Crossplay;
    else if (CommandId == 3124u) OsState_.Settings.AppearOffline = !OsState_.Settings.AppearOffline;
    else if (CommandId == 3130u) OsState_.Settings.Theme = static_cast<FrontierOs::ThemeId>(std::clamp(Arg0, 0, 2));
    else if (CommandId == 3135u) OsState_.Settings.Accent = static_cast<FrontierOs::AccentId>(std::clamp(Arg0, 0, 6));
    else if (CommandId == 3140u) OsState_.Settings.Clock24h = !OsState_.Settings.Clock24h;
    else if (CommandId == 3141u) OsState_.Settings.MphUnits = !OsState_.Settings.MphUnits;
    else if (CommandId == 3142u) OsState_.Settings.FahrenheitUnits = !OsState_.Settings.FahrenheitUnits;
    else if (CommandId == 3210u) OsState_.SelectedGalleryIdx = static_cast<uint8_t>(std::clamp(Arg0, 0, 7));
    else if (CommandId == 3310u) OsState_.SelectedRadioChan = static_cast<uint8_t>(std::clamp(Arg0, 0, 3));
    else if (CommandId == 3410u) OsState_.SelectedChatIdx = static_cast<uint8_t>(std::clamp(Arg0, 0, 4));
    else if (CommandId == 3510u) OsState_.ActiveExchangeSection = static_cast<FrontierOs::ExchangeSection>(Arg0);
    else if (CommandId == 3520u) OsState_.SelectedCoinIdx = static_cast<uint8_t>(std::clamp(Arg0, 0, 5));
    else if (CommandId == 3610u) OsState_.ActiveOnlineSection = static_cast<FrontierOs::OnlineSection>(Arg0);
    else if (CommandId == 3710u) OsState_.ActiveFinanceSection = static_cast<FrontierOs::FinanceSection>(Arg0);
}

bool CenterConsoleHmiEncoder::DispatchFrontierOsTap(float NormalizedU, float NormalizedV) noexcept
{
    const float Px = std::clamp(NormalizedU, 0.0f, 1.0f) * static_cast<float>(LastWidthPx_);
    const float Py = std::clamp(NormalizedV, 0.0f, 1.0f) * static_cast<float>(LastHeightPx_);
    for (auto It = OsHits_.rbegin(); It != OsHits_.rend(); ++It)
    {
        if (Px >= It->X0 && Px <= It->X1 && Py >= It->Y0 && Py <= It->Y1)
        {
            HandleOsCommand(It->CommandId, It->Arg0);
            return true;
        }
    }
    return false;
}

HmiTouchCommand CenterConsoleHmiEncoder::ResolveTouchCommand(float, float) const noexcept
{
    return HmiTouchCommand::None;
}

bool CenterConsoleHmiEncoder::ApplyScrollDelta(float, float, float, HmiInteractiveConfiguration&) const noexcept
{
    return false;
}

void CenterConsoleHmiEncoder::ApplyTouchCommandAt(HmiTouchCommand Command, float, HmiInteractiveConfiguration& InOutConfiguration) const noexcept
{
    ApplyTouchCommand(Command, InOutConfiguration);
}

void CenterConsoleHmiEncoder::ApplyTouchCommand(HmiTouchCommand Command, HmiInteractiveConfiguration& InOutConfiguration) noexcept
{
    switch (Command)
    {
        case HmiTouchCommand::OpenAppLauncherGrid:
        case HmiTouchCommand::OpenAllAppsDrawer:
            InOutConfiguration.ActivePage = HmiPageCategory::AppLauncherHome;
            break;
        default:
            break;
    }
}

std::span<const uint8_t> CenterConsoleHmiEncoder::InspectWaveformTexelsRgba8() const noexcept
{
    return WaveformTexelsRgba8_;
}

std::span<const uint8_t> CenterConsoleHmiEncoder::InspectCompositeAuxAtlasRgba8(uint32_t& OutW, uint32_t& OutH) const noexcept
{
    if (!OsAtlas_.QueryLoaded())
    {
        OutW = 0u;
        OutH = 0u;
        return {};
    }
    OutW = OsAtlas_.QueryAtlasWidthPx();
    OutH = OsAtlas_.QueryAtlasHeightPx();
    return OsAtlas_.InspectAtlasRgba8();
}

} // namespace Frontier::Components::Instrumentation
