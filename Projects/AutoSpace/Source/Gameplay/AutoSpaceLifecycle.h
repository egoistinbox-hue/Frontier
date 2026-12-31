/*============================================================================================================================================
                                                          AUTOSPACELIFECYCLE.H
============================================================================================================================================*/
// 🧩 Top-level project runtime lifecycle for AutoSpace orchestrating RuntimeLifecycle, WorldHost, and LobbyLifecycle inside MainWorld

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Configuration/BuildConfiguration.h"
#include "Engine/Lifecycle/RuntimeLifecycle.h"
#include "Engine/Lifecycle/RuntimeWorldHost.h"
#include "Source/Gameplay/LobbyLifecycle.h"
#include "Source/Policies/AutoSpacePolicies.h"

#if FRONTIER_PROFILE_EDITOR
#include "Engine/Components/Panes/OutlinerPanel.h"
#endif

#include <cstdint>
#include <filesystem>
#include <memory>
#include <mutex>
#include <optional>
#include <string>
#include <thread>

namespace AutoSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct AutoSpaceLoopMetrics
{
    uint64_t                TotalFixedStepsExecuted  = 0ull; // [count] - Total deterministic fixed simulation steps completed
    uint64_t                PresentationTicksCount   = 0ull; // [count] - Total outer presentation ticks completed
    double                  SimulatedElapsedSeconds  = 0.0;  // [s]     - Cumulative deterministic simulated time
    double                  LastInterpolationAlpha   = 0.0;  // [-]     - Last presentation blend factor [0..1)
    uint32_t                LoadedGeometryInstances  = 0u;   // [count] - Baked geometry count in MainWorld.WorldSpace (0)
    bool                    SunEnabled               = false;// [-]     - True when Solar ephemeris is active in MainWorld.WorldSpace
    bool                    SkyAtmosphereEnabled     = false;// [-]     - True when Rayleigh/Mie sky medium is active in MainWorld.WorldSpace
    bool                    BootLoadedFromDisk       = false;// [-]     - True when Projects/AutoSpace/ TOML chain loaded cleanly
    bool                    MainWorldLoaded          = false;// [-]     - True when Content/Worlds/MainWorld.WorldSpace loaded cleanly
    bool                    WorkerChannelsRunning    = false;// [-]     - True when opt-in ExecutionChannels are active
    bool                    AssetStreamRunning       = false;// [-]     - True when opt-in DocumentStreamThread is active
    bool                    NetworkingRunning        = false;// [-]     - True when opt-in NetworkingExtension (EOS + Photon + UDP) is active
    LobbyLifecycleTelemetry LobbyTelemetry           {};   // [-]     - Active LobbyPolicy geometry, lights, particles & Outliner counts
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    AUTOSPACELIFECYCLE
//------------------------------------------------------------------------------------------------------------------------

class AutoSpaceLifecycle
{
public:
    AutoSpaceLifecycle() noexcept = default;
    ~AutoSpaceLifecycle() noexcept;

    AutoSpaceLifecycle(const AutoSpaceLifecycle&)            = delete;
    AutoSpaceLifecycle& operator=(const AutoSpaceLifecycle&) = delete;

    [[nodiscard]] bool Initialize(
        const std::filesystem::path& ProjectRootPath,
        bool                         ForceHeadlessWindow,
        std::string&                 OutDiagnostic,
        StudioLobbyId                InitialLobby = StudioLobbyId::StudioLobby1Cyclorama);

    // Switches active lobby inside the same MainWorld.WorldSpace level (zero level switching).
    // Synchronous; boot and verify paths only. Interactive switching uses RequestStudioLobby.
    [[nodiscard]] bool SelectStudioLobby(StudioLobbyId Lobby, std::string& OutDiagnostic);

    // Starts building a lobby on the loader thread; the active lobby keeps running until HarvestStudioLobby swaps it in
    void RequestStudioLobby(StudioLobbyId Lobby);

    // Returns true once per completed switch, on the calling (main) thread
    [[nodiscard]] bool HarvestStudioLobby();

    [[nodiscard]] bool QueryStudioLobbyLoadRunning() const;
    [[nodiscard]] const std::string& QueryStudioLobbyLoadDiagnostic() const noexcept { return LobbyLoadDiagnostic; }

    uint32_t RunBoundedTicks(uint32_t MaximumOuterTicks, double WallStepSeconds = 1.0 / 60.0) noexcept;
    [[nodiscard]] bool ExecuteInteractiveTick(double WallStepSeconds) noexcept;

    [[nodiscard]] bool VerifyProjectContracts(std::string& OutDiagnostic) const;

    [[nodiscard]] bool Suspend() noexcept;
    [[nodiscard]] bool Resume() noexcept;
    void               Finalize() noexcept;

    [[nodiscard]] AutoSpaceLoopMetrics                   InspectMetrics() const noexcept;
    [[nodiscard]] const AutoSpacePolicyBundle&           InspectPolicies() const noexcept { return Policies; }
    [[nodiscard]] const std::filesystem::path&           InspectRepositoryRoot() const noexcept { return RepositoryRoot; }
    [[nodiscard]] LobbyLifecycle&                        AccessLobbyLifecycle() noexcept { return *Lobby; }
    [[nodiscard]] const LobbyLifecycle&                  InspectLobbyLifecycle() const noexcept { return *Lobby; }
    [[nodiscard]] Frontier::Lifecycle::RuntimeLifecycle& AccessRuntimeLoop() noexcept { return RuntimeLoop; }
    [[nodiscard]] Frontier::Lifecycle::RuntimeWorldHost& AccessWorldHost() noexcept { return WorldHost; }
#if FRONTIER_PROFILE_EDITOR
    [[nodiscard]] const Frontier::OutlinerPanel&         InspectOutliner() const noexcept { return EditorOutliner; }
#endif

private:
    static void DispatchFixedStep(double FixedDeltaSeconds, uint64_t FixedStepOrdinal, void* Payload) noexcept;
    static void DispatchPresentationStep(double InterpolationAlpha, double WallDeltaSeconds, void* Payload) noexcept;

    void OnFixedSimulationStep(double FixedDeltaSeconds, uint64_t FixedStepOrdinal) noexcept;
    void OnPresentationStep(double InterpolationAlpha, double WallDeltaSeconds) noexcept;

    void RunLobbyLoads(std::stop_token StopToken);

    Frontier::Lifecycle::RuntimeLifecycle RuntimeLoop    {};
    Frontier::Lifecycle::RuntimeWorldHost WorldHost      {};
    // Heap-held so a finished background build can replace the active lobby by pointer swap on the main thread
    std::unique_ptr<LobbyLifecycle>       Lobby          {};
#if FRONTIER_PROFILE_EDITOR
    Frontier::OutlinerPanel               EditorOutliner {};
#endif
    std::filesystem::path                 RepositoryRoot {};
    AutoSpacePolicyBundle                 Policies       {};
    AutoSpaceLoopMetrics                  Metrics        {};
    bool                                  Initialized    = false;

    // Background lobby build: one loader thread, newest request wins, result harvested on the main thread
    mutable std::mutex                    LobbyLoadMutex        {};
    std::optional<StudioLobbyId>          QueuedLobby           {};
    std::unique_ptr<LobbyLifecycle>       FinishedLobby         {};
    StudioLobbyId                         FinishedLobbyId       = StudioLobbyId::StudioLobby1Cyclorama;
    bool                                  FinishedLobbySucceeded = false; // [-]
    std::string                           FinishedLobbyDiagnostic {}; // [-] - Reason when the finished build failed
    std::string                           LobbyLoadDiagnostic    {}; // [-] - Last harvest failure, empty after a success
    bool                                  LobbyLoaderRunning     = false; // [-]
    bool                                  DiscardLobbyResult     = false; // [-] - A newer request superseded the running build

    /** Declared last, so the thread has ended before the data above is released. */
    std::jthread                          LobbyLoaderThread {};
};

} // namespace AutoSpace
