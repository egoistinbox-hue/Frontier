/*============================================================================================================================================
                                                        SCENESTREAMINGRUNTIME.H
============================================================================================================================================*/
// 🧩 Frame-budgeted, cancellable world streaming: loader threads stage slices, the main thread uploads them inside a fixed micro-budget,
//    portals gate into an already-resident world, and hosts hold the union of every level their peers occupy.

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Streaming/StreamingTypes.h"

#include <atomic>
#include <condition_variable>
#include <deque>
#include <mutex>
#include <span>
#include <string>
#include <thread>
#include <vector>

namespace Frontier::Streaming
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   FRAME STALL METER
//------------------------------------------------------------------------------------------------------------------------

// 📝 The only metric that answers "does the application freeze": the wall-clock gap between consecutive frames.
class FrameStallMeter
{
  public:
    void   Reset();
    void   RecordFrame(double FrameSeconds);            // [s] - Call once per presented frame
    void   RecordFrozenSpan(double Seconds);            // [s] - Call for work known to have blocked the window

    [[nodiscard]] uint32_t QuerySampleCount() const noexcept { return static_cast<uint32_t>(SamplesMilliseconds.size()); }
    [[nodiscard]] double   QueryLongestFrameMs() const noexcept { return LongestFrameMs; }
    [[nodiscard]] double   QueryP99FrameMs() const noexcept;
    [[nodiscard]] double   QueryMeanFrameMs() const noexcept;
    [[nodiscard]] uint32_t QueryOverBudgetFrames(double BudgetMs) const noexcept;
    [[nodiscard]] uint32_t QueryFrozenFrames(double RespondingThresholdMs = 100.0) const noexcept;
    [[nodiscard]] double   QueryTotalFrozenMs(double RespondingThresholdMs = 100.0) const noexcept;
    [[nodiscard]] double   QueryTotalWallSeconds() const noexcept { return TotalWallSeconds; }

    // Frames bucketed as <4, <8, <16.7, <33.3, <66.7, <100, <250 and >=250 ms (the last bucket is "window not responding").
    [[nodiscard]] std::array<uint32_t, 8> QueryHistogram() const noexcept { return Histogram; }

  private:
    std::vector<double> SamplesMilliseconds {};   // [ms]  - Every recorded frame
    std::array<uint32_t, 8> Histogram {};
    double   LongestFrameMs  = 0.0;               // [ms]
    double   TotalFrozenMs   = 0.0;               // [ms]
    double   TotalWallSeconds = 0.0;              // [s]
    uint32_t FrozenSpans     = 0u;                // [count]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  LOADER / GPU CONTRACTS
//------------------------------------------------------------------------------------------------------------------------

// Worker-thread contract. Implementations must be re-entrant across distinct (World, ChunkOrdinal) pairs and must not touch the GPU.
class IWorldPayloadSource
{
  public:
    virtual ~IWorldPayloadSource() = default;

    // Reads and decodes exactly one slice. Returns false when the slice is absent or the read failed.
    [[nodiscard]] virtual bool LoadChunk(const WorldManifest& World, uint32_t ChunkOrdinal, std::vector<uint8_t>& OutBytes) = 0;

    // Frees a staged slice. Default drops the allocation; a pool-backed source can recycle it.
    virtual void ReleaseChunk(std::vector<uint8_t>& Bytes)
    {
        Bytes.clear();
        Bytes.shrink_to_fit();
    }
};

// Main-thread contract. Every call must be a bounded copy/record; it is called inside the frame budget and is never allowed to wait.
class IGpuUploadSink
{
  public:
    virtual ~IGpuUploadSink() = default;

    virtual void UploadChunk(const WorldManifest& World, uint32_t ChunkOrdinal, std::span<const uint8_t> Bytes) = 0;
    virtual void ReleaseWorldGpu(const WorldManifest& World) = 0;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                SCENE STREAMING RUNTIME
//------------------------------------------------------------------------------------------------------------------------

class SceneStreamingRuntime
{
  public:
    SceneStreamingRuntime(StreamingBudget Budget, HostRole Role, uint32_t LoaderThreadCount, IWorldPayloadSource& Source, IGpuUploadSink& UploadSink);
    ~SceneStreamingRuntime();

    SceneStreamingRuntime(const SceneStreamingRuntime&)            = delete;
    SceneStreamingRuntime& operator=(const SceneStreamingRuntime&) = delete;

    // ---- Authoring ----------------------------------------------------------------------------------------------------
    [[nodiscard]] bool RegisterWorld(const WorldManifest& Manifest);
    [[nodiscard]] const WorldManifest* ResolveWorld(uint32_t WorldIdentifier) const noexcept;
    [[nodiscard]] uint32_t QueryWorldCount() const noexcept { return static_cast<uint32_t>(Slots.size()); }

    // ---- Roles --------------------------------------------------------------------------------------------------------
    void SetHostRole(HostRole Role) noexcept { CurrentRole = Role; }

    // Live budget retune (quality menu / laptop on battery). Takes effect on the next Tick.
    void ConfigureBudget(const StreamingBudget& NewBudget);
    [[nodiscard]] HostRole QueryHostRole() const noexcept { return CurrentRole; }
    void ReportPeerWorld(uint32_t PeerIdentifier, uint32_t WorldIdentifier, double NowSeconds);
    void DisconnectPeer(uint32_t PeerIdentifier);

    // ---- Residency ----------------------------------------------------------------------------------------------------
    [[nodiscard]] bool RequestResidency(uint32_t WorldIdentifier, ResidencyReason Reason, double NowSeconds, float PriorityOverride = -1.0f);
    void               CancelResidency(uint32_t WorldIdentifier);
    [[nodiscard]] bool IsResident(uint32_t WorldIdentifier) const noexcept;
    [[nodiscard]] ResidencyState QueryState(uint32_t WorldIdentifier) const noexcept;
    [[nodiscard]] float          QueryProgress(uint32_t WorldIdentifier) const noexcept; // [0-1] committed slices / total
    [[nodiscard]] const WorldManifest* QueryActiveWorld() const noexcept;

    // ---- Frame loop ---------------------------------------------------------------------------------------------------
    // Call exactly once per frame, after the camera is known and before recording draw calls.
    StreamingTickReport Tick(double NowSeconds, const CameraSample& Camera, uint64_t GpuTimelineValue, double FrameSeconds);

    // Call on the frame the player crosses (or a host directs) a portal. Requires the target to be Resident.
    PortalGateResult CommitPortalCrossing(uint32_t TargetWorldIdentifier, double NowSeconds, uint64_t GpuTimelineValue, uint32_t PortalOrdinal = 0u);

    // ---- Diagnostics --------------------------------------------------------------------------------------------------
    [[nodiscard]] const FrameStallMeter&     QueryStallMeter() const noexcept { return Meter; }
    [[nodiscard]] const StreamingMetrics&    QueryMetrics() const noexcept { return Metrics; }
    [[nodiscard]] uint32_t                   QueryResidentWorldCount() const noexcept;
    [[nodiscard]] uint64_t                   QueryStagedBytes() const noexcept { return StagedBytes.load(); }
    [[nodiscard]] std::vector<std::string>   QueryResidencyReport() const;
    [[nodiscard]] double                     ScorePortal(const CameraSample& Camera, const PortalLink& Portal) const noexcept; // [0-1]

  private:
    // ---- Internal records ---------------------------------------------------------------------------------------------
    struct ReadyChunk
    {
        uint32_t              WorldOrdinal = 0u;
        uint32_t              ChunkOrdinal = 0u;
        uint32_t              Generation   = 0u;
        std::vector<uint8_t>  Bytes        {};
    };

    struct WorldSlot
    {
        WorldManifest     Manifest           {};
        ResidencyState    State              = ResidencyState::Unloaded;
        ResidencyReason   Reason             = ResidencyReason::None;
        uint32_t          Generation         = 0u;   // [-]   - Bumped on every re-request; stale loader results are dropped
        uint32_t          ChunksDispatched   = 0u;   // [count] - Slices handed to loader threads since the last request
        uint32_t          ChunksInFlight     = 0u;   // [count]
        uint32_t          ChunksCommitted    = 0u;   // [count]
        uint32_t          ChunksStaged       = 0u;   // [count]
        float             Priority           = 0.0f; // [0-1] - Higher loads first
        uint32_t          ReferenceCount     = 0u;   // [count] - Peers currently inside (host policy)
        double            RequestedAtSeconds = 0.0;  // [s]
        double            ResidentAtSeconds  = 0.0;  // [s]
        double            LastTouchedSeconds = 0.0;  // [s] - Hysteresis / LRU clock
        uint64_t          RetireAtTimeline   = 0ull; // [fence] - Captured GPU value; reclaim only once the GPU has passed it
        uint64_t          VisitCount         = 0ull; // [count] - 0 = never resident, >1 = repeat visit (cache hit)
    };

    struct LoaderJob
    {
        uint32_t WorldOrdinal = 0u;
        uint32_t ChunkOrdinal = 0u;
        uint32_t Generation   = 0u;
    };

    // ---- Worker swarm -------------------------------------------------------------------------------------------------
    void LoaderMain();
    void PushJob(const LoaderJob& Job);
    void DrainCompletions(double NowSeconds);
    void RetireDueWorlds(uint64_t GpuTimelineValue);
    void RefreshServerUnion(double NowSeconds);
    void RefreshPrefetchFromCamera(const CameraSample& Camera, double NowSeconds);
    void DispatchLoaderJobs();
    void PushReadyChunk(ReadyChunk&& Chunk);
    [[nodiscard]] WorldSlot& SlotByOrdinal(uint32_t WorldOrdinal) noexcept;
    void EvictIfOverHostCeiling(double NowSeconds);
    void TouchSharedAssets(const WorldManifest& Manifest);
    void PromoteStagedWorlds();
    void ReclaimWorld(WorldSlot& Slot);

    [[nodiscard]] WorldSlot*       FindSlot(uint32_t WorldIdentifier) noexcept;
    [[nodiscard]] const WorldSlot* FindSlot(uint32_t WorldIdentifier) const noexcept;
    [[nodiscard]] bool             IsClientRole() const noexcept { return CurrentRole == HostRole::StandaloneClient; }

    // ---- Configuration ------------------------------------------------------------------------------------------------
    StreamingBudget Budget          {};
    HostRole        CurrentRole     = HostRole::StandaloneClient;
    IWorldPayloadSource& Source;
    IGpuUploadSink&      UploadSink;

    // ---- State --------------------------------------------------------------------------------------------------------
    std::vector<WorldSlot>              Slots                 {};    // [-] - Registered worlds
    std::vector<ReadyChunk>             ReadyQueue            {};    // [-] - Staged slices (mutex guarded)
    std::deque<LoaderJob>               JobQueue              {};    // [-] - Pending slices (mutex guarded)
    std::vector<std::thread>            Loaders               {};
    // 📝 Single recursive state lock: every slot field and both queues live behind it. It is only ever held for
    //    bookkeeping, never across I/O, decode or GPU work, so contention is a handful of microseconds per frame.
    mutable std::recursive_mutex        QueueMutex            {};
    std::condition_variable_any         JobAvailable          {}; // [-] - Pairs with the recursive state lock
    std::condition_variable_any         CompletionAvailable   {}; // [-] - Wakes the main thread when a slice lands
    std::atomic<bool>                   Stopping              { false };
    std::atomic<uint64_t>               StagedBytes           { 0ull };
    std::array<PeerWorldOccupancy, MaximumStreamingPeers> PeerTable {};
    std::vector<uint64_t>               RetainedSharedHashes  {};    // [hash] - Process-wide shared assets kept warm

    FrameStallMeter   Meter   {};
    StreamingMetrics  Metrics {};

    uint32_t ActiveWorldIdentifier  = 0u;    // [-] - World the local player occupies
    uint32_t RetiringWorldIdentifier = 0u;   // [-] - World being drained
    double   LastFrameMilliseconds  = 16.7;  // [ms]
    uint32_t GateWaitFrames         = 0u;    // [count]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  PORTAL TRANSITION SPLASH
//------------------------------------------------------------------------------------------------------------------------

// 📝 The gate's user-facing half: if a prefetch missed, the runtime never blocks the frame — the caller keeps this splash up
//    while the target streams in. It reports honest progress so the splash can be a short, deterministic fade instead of a freeze.
class PortalGateSplash
{
  public:
    void   Begin(uint32_t TargetWorldIdentifier, double NowSeconds, double MinimumVisibleSeconds = 0.35);
    void   Update(const SceneStreamingRuntime& Runtime, double NowSeconds);
    void   Complete(double NowSeconds);
    [[nodiscard]] bool   IsVisible() const noexcept { return Visible; }
    [[nodiscard]] double QueryFadeAlpha(double NowSeconds) const noexcept;  // [0-1]
    [[nodiscard]] double QueryLoadFraction() const noexcept { return LoadFraction; } // [0-1]
    [[nodiscard]] double QueryVisibleSeconds(double NowSeconds) const noexcept;

  private:
    uint32_t TargetWorld     = 0u;    // [-]
    bool     Visible         = false; // [-]
    double   StartedAt       = 0.0;   // [s]
    double   CompletedAt     = -1.0;  // [s]
    double   MinimumVisible  = 0.35;  // [s]
    double   LoadFraction    = 0.0;   // [0-1]
};

} // namespace Frontier::Streaming
