/*============================================================================================================================================
                                                         AUTOSPACELIFECYCLE.CPP
============================================================================================================================================*/
// 🧩 Top-level project runtime lifecycle delegating policy-driven single-level Studio Lobbies to LobbyLifecycle

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Source/Gameplay/AutoSpaceLifecycle.h"

#include "Engine/Codecs/PhotometrySpaceCodec.h"
#include "Engine/Codecs/VolumetricSpaceCodec.h"
#include "Engine/Codecs/WorldSpaceCodec.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <exception>
#include <string>
#include <utility>

namespace AutoSpace
{

namespace
{

[[nodiscard]] std::filesystem::path LocateFrontierRepositoryRoot(const std::filesystem::path& StartDir)
{
    std::error_code Ec {};
    std::filesystem::path Cursor = StartDir.empty() ? std::filesystem::current_path(Ec) : StartDir;
    for (int Depth = 0; Depth < 8; ++Depth)
    {
        if (std::filesystem::exists(Cursor / "Content" / "Environment" / "Skies" / "ClearSkyDaylight.VolumetricSpace", Ec))
        {
            return Cursor;
        }
        if (!Cursor.has_parent_path() || Cursor.parent_path() == Cursor)
        {
            break;
        }
        Cursor = Cursor.parent_path();
    }
    return std::filesystem::current_path(Ec);
}

} // namespace

AutoSpaceLifecycle::~AutoSpaceLifecycle() noexcept
{
    Finalize();
}

bool AutoSpaceLifecycle::Initialize(
    const std::filesystem::path& ProjectRootPath,
    bool                         ForceHeadlessWindow,
    std::string&                 OutDiagnostic,
    StudioLobbyId                InitialLobby)
{
    Finalize();

    Policies = BuildAutoSpacePolicyBundle(0x4155544Full, InitialLobby);
    LobbyPolicyEngine::ClampToSafeBounds(Policies.Lobby);
    Metrics = {};

    std::filesystem::path EffectiveProjectRoot = ProjectRootPath;
    if (EffectiveProjectRoot.empty())
    {
#ifdef AUTOSPACE_PROJECT_ROOT_DIR
        EffectiveProjectRoot = std::filesystem::path(AUTOSPACE_PROJECT_ROOT_DIR);
#else
        EffectiveProjectRoot = std::filesystem::path("Projects") / "AutoSpace";
#endif
    }
    RepositoryRoot = LocateFrontierRepositoryRoot(EffectiveProjectRoot);

    if (!RuntimeLoop.BootFromProjectRoot(
            EffectiveProjectRoot,
            OutDiagnostic,
            ForceHeadlessWindow,
            Policies.ExecutionPolicy.EnabledDomains))
    {
        return false;
    }

    Policies.ExecutionPolicy = RuntimeLoop.InspectExecutionPolicy();
    Policies.GameplayPolicy.FixedSimulationHz =
        static_cast<uint32_t>(std::lround(1.0 / std::max(0.001, Policies.ExecutionPolicy.FixedStepSeconds)));
    Frontier::SimulationSpace::Policies::GameplayRulePolicyEngine::ClampToSafeBounds(Policies.GameplayPolicy);

    (void)WorldHost.Initialize();
    const std::filesystem::path StartupWorldPath = EffectiveProjectRoot / "Content" / "Worlds" / "MainWorld.WorldSpace";
    std::string WorldDiag {};
    if (!WorldHost.LoadWorldSpaceFile(StartupWorldPath, WorldDiag))
    {
        OutDiagnostic = "AutoSpaceLifecycle failed to load startup MainWorld.WorldSpace (" +
                        StartupWorldPath.generic_string() + "): " + WorldDiag;
        RuntimeLoop.Finalize();
        return false;
    }

    Frontier::Codecs::WorldSpaceDocumentModel WorldDoc {};
    if (Frontier::Codecs::WorldSpaceDecoder::DecodeFromFile(StartupWorldPath, WorldDoc, WorldDiag))
    {
        if (!WorldDoc.EnvironmentVolumetricPath.empty())
        {
            Frontier::Codecs::VolumetricSpaceDocumentModel VolDoc {};
            std::string                                    VolDiag {};
            if (Frontier::Codecs::VolumetricSpaceDecoder::DecodeFromFile(
                    RepositoryRoot / WorldDoc.EnvironmentVolumetricPath, VolDoc, VolDiag))
            {
                WorldHost.AccessActiveScene().Atmosphere  = VolDoc.Atmosphere;
                WorldHost.AccessActiveScene().SkyRadiance = VolDoc.FallbackSkyRadiance;
                Metrics.SkyAtmosphereEnabled              = VolDoc.Atmosphere.Medium.AtmosphereEnabled;
            }
        }
        if (!WorldDoc.SolarPhotometryPath.empty())
        {
            Frontier::Codecs::PhotometrySpaceDocumentModel SunDoc {};
            std::string                                    SunDiag {};
            if (Frontier::Codecs::PhotometrySpaceDecoder::DecodeFromFile(
                    RepositoryRoot / WorldDoc.SolarPhotometryPath, SunDoc, SunDiag))
            {
                WorldHost.AccessActiveScene().Atmosphere.Solar = SunDoc.SolarEphemeris;
                WorldHost.AccessActiveScene().Sun              = SunDoc.SolarSource;
                Metrics.SunEnabled                             = SunDoc.SolarEphemeris.SolarEnabled;
            }
        }
        Metrics.LoadedGeometryInstances = static_cast<uint32_t>(WorldDoc.GeometryPlacements.size());
        Metrics.MainWorldLoaded         = true;
    }

    Lobby = std::make_unique<LobbyLifecycle>();

#if FRONTIER_PROFILE_EDITOR
    EditorOutliner.ClearAll();
    Lobby->AttachOutliner(&EditorOutliner);
#endif

    if (!Lobby->InitializeSceneLayout(RepositoryRoot, Policies.Lobby, OutDiagnostic))
    {
        Finalize();
        return false;
    }

    const auto Reading            = RuntimeLoop.InspectReading();
    Metrics.BootLoadedFromDisk    = Reading.BootLoadedFromDisk;
    Metrics.WorkerChannelsRunning = Reading.CadenceMetrics.WorkerChannelsActive;
    Metrics.AssetStreamRunning    = Reading.CadenceMetrics.AssetStreamActive;
    Metrics.NetworkingRunning     = Reading.CadenceMetrics.NetworkingActive;
    Metrics.LobbyTelemetry        = Lobby->InspectTelemetry();
    Initialized                   = true;
    OutDiagnostic.clear();
    return true;
}

bool AutoSpaceLifecycle::SelectStudioLobby(StudioLobbyId LobbyId, std::string& OutDiagnostic)
{
    if (!Initialized || Lobby == nullptr)
    {
        OutDiagnostic = "AutoSpaceLifecycle is not initialized.";
        return false;
    }
    Policies.Lobby = LobbyPolicyEngine::BuildDefault(LobbyId);
    LobbyPolicyEngine::ClampToSafeBounds(Policies.Lobby);
    if (!Lobby->InitializeSceneLayout(RepositoryRoot, Policies.Lobby, OutDiagnostic))
    {
        return false;
    }
    Metrics.LobbyTelemetry = Lobby->InspectTelemetry();
    return true;
}

void AutoSpaceLifecycle::RequestStudioLobby(StudioLobbyId LobbyId)
{
    if (!Initialized)
    {
        return;
    } // End if (initialized check)
    std::scoped_lock Lock(LobbyLoadMutex);
    // The active lobby, the queued build and an unharvested result already cover this request
    if (QueuedLobby.has_value() && *QueuedLobby == LobbyId)
    {
        return;
    } // End if (queued request check)
    if (FinishedLobby != nullptr && FinishedLobbyId == LobbyId)
    {
        return;
    } // End if (finished request check)
    if (FinishedLobby == nullptr && !QueuedLobby.has_value() && Lobby != nullptr &&
        Lobby->InspectTelemetry().ActiveLobby == LobbyId)
    {
        return;
    } // End if (active lobby check)
    QueuedLobby        = LobbyId;
    DiscardLobbyResult = LobbyLoaderRunning;
    // A running loader picks up the queued request by itself
    if (!LobbyLoaderRunning)
    {
        LobbyLoaderRunning  = true;
        LobbyLoaderThread   = std::jthread([this](std::stop_token StopToken) { RunLobbyLoads(StopToken); });
    } // End if (idle loader check)
}

bool AutoSpaceLifecycle::HarvestStudioLobby()
{
    std::unique_ptr<LobbyLifecycle> Built {};
    StudioLobbyId                   BuiltId        = StudioLobbyId::StudioLobby1Cyclorama;
    bool                            BuiltSucceeded = false; // [-]
    std::string                     BuiltDiagnostic {};
    {
        std::scoped_lock Lock(LobbyLoadMutex);
        if (FinishedLobby == nullptr)
        {
            return false;
        } // End if (finished build check)
        Built                   = std::move(FinishedLobby);
        BuiltId                 = FinishedLobbyId;
        BuiltSucceeded          = FinishedLobbySucceeded;
        BuiltDiagnostic         = std::move(FinishedLobbyDiagnostic);
        FinishedLobbyDiagnostic.clear();
    }
    if (!BuiltSucceeded)
    {
        // The active lobby stays; the loader thread is free for the next request
        LobbyLoadDiagnostic = BuiltDiagnostic;
        std::fprintf(stderr, "[AutoSpace] lobby build failed: %s\n", BuiltDiagnostic.c_str());
        return false;
    } // End if (failed build check)
    // The pointer swap is the whole switch on this thread; the old lobby is destroyed here
    Lobby                  = std::move(Built);
    Policies.Lobby         = LobbyPolicyEngine::BuildDefault(BuiltId);
    LobbyPolicyEngine::ClampToSafeBounds(Policies.Lobby);
    Metrics.LobbyTelemetry = Lobby->InspectTelemetry();
    LobbyLoadDiagnostic    = {};
#if FRONTIER_PROFILE_EDITOR
    // The background build ran without the outliner so the UI was never touched from the loader thread
    Lobby->AttachOutliner(&EditorOutliner);
#endif
    return true;
}

bool AutoSpaceLifecycle::QueryStudioLobbyLoadRunning() const
{
    std::scoped_lock Lock(LobbyLoadMutex);
    return FinishedLobby != nullptr || QueuedLobby.has_value() || (LobbyLoaderRunning && !DiscardLobbyResult);
}

void AutoSpaceLifecycle::RunLobbyLoads(std::stop_token StopToken)
{
    while (!StopToken.stop_requested())
    {
        StudioLobbyId LobbyId = StudioLobbyId::StudioLobby1Cyclorama;
        {
            std::scoped_lock Lock(LobbyLoadMutex);
            if (!QueuedLobby.has_value())
            {
                LobbyLoaderRunning = false;
                return;
            } // End if (queued request check)
            LobbyId            = *QueuedLobby;
            QueuedLobby.reset();
            DiscardLobbyResult = false;
        }
        // The build touches only the new lobby and files: no shared runtime state, so the active lobby keeps ticking
        auto        Built     = std::make_unique<LobbyLifecycle>();
        LobbyPolicy Policy    = LobbyPolicyEngine::BuildDefault(LobbyId);
        LobbyPolicyEngine::ClampToSafeBounds(Policy);
        std::string Diagnostic {};
        bool        Succeeded = false; // [-]
        const auto  BuildStart = std::chrono::steady_clock::now();
        try
        {
            Succeeded = Built->InitializeSceneLayout(RepositoryRoot, Policy, Diagnostic);
        }
        catch (const std::exception& Failure)
        {
            Succeeded  = false;
            Diagnostic = Failure.what();
        }
        const double BuildMilliseconds = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - BuildStart).count(); // [ms]
        std::fprintf(stderr, "[AutoSpace] lobby %u built on loader thread in %.1f ms (%s)\n",
            static_cast<unsigned>(LobbyId), BuildMilliseconds, Succeeded ? "ok" : Diagnostic.c_str());
        std::scoped_lock Lock(LobbyLoadMutex);
        if (!DiscardLobbyResult)
        {
            FinishedLobby           = std::move(Built);
            FinishedLobbyId         = LobbyId;
            FinishedLobbySucceeded  = Succeeded;
            FinishedLobbyDiagnostic = std::move(Diagnostic);
        } // End if (wanted result check)
    }
}

uint32_t AutoSpaceLifecycle::RunBoundedTicks(uint32_t MaximumOuterTicks, double WallStepSeconds) noexcept
{
    if (!Initialized)
    {
        return 0u;
    }
    return RuntimeLoop.ExecuteBoundedFixedLoop(
        MaximumOuterTicks,
        WallStepSeconds,
        &AutoSpaceLifecycle::DispatchFixedStep,
        &AutoSpaceLifecycle::DispatchPresentationStep,
        this);
}

bool AutoSpaceLifecycle::ExecuteInteractiveTick(double WallStepSeconds) noexcept
{
    if (!Initialized)
    {
        return false;
    }
    return RuntimeLoop.ExecuteFixedCadenceTick(
        WallStepSeconds,
        &AutoSpaceLifecycle::DispatchFixedStep,
        &AutoSpaceLifecycle::DispatchPresentationStep,
        this);
}

bool AutoSpaceLifecycle::VerifyProjectContracts(std::string& OutDiagnostic) const
{
    using namespace Frontier::SimulationSpace::Policies;

    if (!Metrics.MainWorldLoaded)
    {
        OutDiagnostic = "AutoSpace MainWorld.WorldSpace was not loaded.";
        return false;
    }
    if (!Metrics.SunEnabled || !Metrics.SkyAtmosphereEnabled)
    {
        OutDiagnostic = "AutoSpace MainWorld.WorldSpace must have both Sun and Sky enabled.";
        return false;
    }
    if (Metrics.LoadedGeometryInstances != 0u)
    {
        OutDiagnostic = "AutoSpace base MainWorld.WorldSpace must remain single-level with zero baked disk placements.";
        return false;
    }

    if (Lobby == nullptr)
    {
        OutDiagnostic = "AutoSpaceLifecycle has no active lobby.";
        return false;
    }
    const auto Telemetry = Lobby->InspectTelemetry();
    if (!Telemetry.VehicleDecoderLoaded || !Telemetry.PhotometryLoaded)
    {
        OutDiagnostic = "AutoSpace LobbyLifecycle failed to load ControlVehicle or PhotometrySuite.";
        return false;
    }
    const bool IsTrainingGround = (Telemetry.ActiveLobby == StudioLobbyId::StudioLobby4TrainingGround);
    const uint32_t MinVehicles  = IsTrainingGround ? 1u : 3u;
    const uint32_t MinSurfaces  = IsTrainingGround ? 2u : 6u;
    if (Telemetry.VehicleCount < MinVehicles || Telemetry.SurfaceInstanceCount < MinSurfaces)
    {
        OutDiagnostic = "AutoSpace LobbyLifecycle produced fewer vehicles or surfaces than expected.";
        return false;
    }
#if FRONTIER_PROFILE_EDITOR
    if (Telemetry.OutlinerRowCount < 10u)
    {
        OutDiagnostic = "AutoSpace Editor Outliner hierarchy was not populated via WorldInstanceEditorAdapter.";
        return false;
    }
#endif

    std::array<std::byte, GameplayRulePolicy::WirePayloadBytes> RuleWire {};
    if (!GameplayRulePolicyEngine::EncodePolicyWireBytes(Policies.GameplayPolicy, RuleWire))
    {
        OutDiagnostic = "AutoSpace GameplayRulePolicy wire encode failed.";
        return false;
    }
    GameplayRulePolicy DecodedRule {};
    if (!GameplayRulePolicyEngine::DecodePolicyWireBytes(RuleWire, DecodedRule, OutDiagnostic))
    {
        return false;
    }
    if (DecodedRule.FixedSimulationHz != Policies.GameplayPolicy.FixedSimulationHz)
    {
        OutDiagnostic = "AutoSpace GameplayRulePolicy wire FixedSimulationHz mismatch.";
        return false;
    }

    OutDiagnostic.clear();
    return true;
}

bool AutoSpaceLifecycle::Suspend() noexcept
{
    return Initialized && RuntimeLoop.Suspend();
}

bool AutoSpaceLifecycle::Resume() noexcept
{
    return Initialized && RuntimeLoop.Resume();
}

void AutoSpaceLifecycle::Finalize() noexcept
{
    // The loader thread ends before any lobby data it could touch is released
    if (LobbyLoaderThread.joinable())
    {
        LobbyLoaderThread.request_stop();
        LobbyLoaderThread.join();
    } // End if (loader thread check)
    {
        std::scoped_lock Lock(LobbyLoadMutex);
        QueuedLobby.reset();
        FinishedLobby.reset();
        LobbyLoaderRunning = false;
        DiscardLobbyResult = false;
    }
    if (Lobby != nullptr)
    {
        Lobby->Shutdown();
    } // End if (active lobby check)
    RuntimeLoop.Finalize();
    WorldHost.ClearWorld();
    Initialized = false;
}

AutoSpaceLoopMetrics AutoSpaceLifecycle::InspectMetrics() const noexcept
{
    AutoSpaceLoopMetrics Snapshot = Metrics;
    Snapshot.LobbyTelemetry = (Lobby != nullptr) ? Lobby->InspectTelemetry() : LobbyLifecycleTelemetry {};
    return Snapshot;
}

void AutoSpaceLifecycle::DispatchFixedStep(double FixedDeltaSeconds, uint64_t FixedStepOrdinal, void* Payload) noexcept
{
    if (auto* Self = static_cast<AutoSpaceLifecycle*>(Payload))
    {
        Self->OnFixedSimulationStep(FixedDeltaSeconds, FixedStepOrdinal);
    }
}

void AutoSpaceLifecycle::DispatchPresentationStep(double InterpolationAlpha, double WallDeltaSeconds, void* Payload) noexcept
{
    if (auto* Self = static_cast<AutoSpaceLifecycle*>(Payload))
    {
        Self->OnPresentationStep(InterpolationAlpha, WallDeltaSeconds);
    }
}

void AutoSpaceLifecycle::OnFixedSimulationStep(double FixedDeltaSeconds, uint64_t /*FixedStepOrdinal*/) noexcept
{
    (void)WorldHost.StepRuntimeWorld(FixedDeltaSeconds);
    if (Lobby != nullptr)
    {
        Lobby->ConfigureFluidPresentationOrdinal(Metrics.PresentationTicksCount);
        Lobby->TickSimulation(FixedDeltaSeconds);
    } // End if (active lobby check)
    ++Metrics.TotalFixedStepsExecuted;
    Metrics.SimulatedElapsedSeconds += FixedDeltaSeconds;
}

void AutoSpaceLifecycle::OnPresentationStep(double InterpolationAlpha, double /*WallDeltaSeconds*/) noexcept
{
    ++Metrics.PresentationTicksCount;
    Metrics.LastInterpolationAlpha = InterpolationAlpha;
}

} // namespace AutoSpace
