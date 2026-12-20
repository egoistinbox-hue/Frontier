/*============================================================================================================================================
                                                        SCENESTREAMINGRUNTIME.CPP
============================================================================================================================================*/
// 🧩 Frame-budgeted cancellable streaming: loader swarm → staged slices → main-thread micro-commits → atomic portal gate → fence-captured retire

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Streaming/SceneStreamingRuntime.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <limits>
#include <mutex>
#include <string>
#include <utility>

namespace Frontier::Streaming
{

namespace
{

constexpr uint64_t MaximumStagedBytes      = 96ull << 20; // [B]     - Hard RAM ceiling for staged slices
constexpr double   SplashFadeSeconds       = 0.25;        // [s]     - Fade-out once the target reports resident
constexpr float    UrgentPriority          = 1.0f;        // [0-1]   - A crossed aperture outranks every prefetch
constexpr float    ActivePriority          = 0.95f;       // [0-1]   - The world the player stands in

[[nodiscard]] double NowMilliseconds() noexcept
{
    using Clock = std::chrono::steady_clock;
    return std::chrono::duration<double, std::milli>(Clock::now().time_since_epoch()).count();
}

[[nodiscard]] uint32_t HistogramBucketFor(double FrameMilliseconds) noexcept
{
    if (FrameMilliseconds < 4.0)   return 0u;
    if (FrameMilliseconds < 8.0)   return 1u;
    if (FrameMilliseconds < 16.7)  return 2u;
    if (FrameMilliseconds < 33.3)  return 3u;
    if (FrameMilliseconds < 66.7)  return 4u;
    if (FrameMilliseconds < 100.0) return 5u;
    if (FrameMilliseconds < 250.0) return 6u;
    return 7u;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     FRAME STALL METER
//------------------------------------------------------------------------------------------------------------------------

void FrameStallMeter::Reset()
{
    SamplesMilliseconds.clear();
    Histogram.fill(0u);
    LongestFrameMs   = 0.0;
    TotalFrozenMs    = 0.0;
    TotalWallSeconds = 0.0;
    FrozenSpans      = 0u;
}

void FrameStallMeter::RecordFrame(double FrameSeconds)
{
    if (FrameSeconds < 0.0)
    {
        return;
    }
    const double FrameMilliseconds = FrameSeconds * 1000.0;
    SamplesMilliseconds.push_back(FrameMilliseconds);
    TotalWallSeconds += FrameSeconds;
    LongestFrameMs    = std::max(LongestFrameMs, FrameMilliseconds);
    ++Histogram[HistogramBucketFor(FrameMilliseconds)];

    if (FrameMilliseconds >= 100.0)
    {
        TotalFrozenMs += FrameMilliseconds;
        ++FrozenSpans;
    }
}

void FrameStallMeter::RecordFrozenSpan(double Seconds)
{
    if (Seconds <= 0.0)
    {
        return;
    }
    const double Milliseconds = Seconds * 1000.0;
    LongestFrameMs = std::max(LongestFrameMs, Milliseconds);
    TotalFrozenMs += Milliseconds;
    TotalWallSeconds += Seconds;
    ++Histogram[HistogramBucketFor(Milliseconds)];
    ++FrozenSpans;
}

double FrameStallMeter::QueryP99FrameMs() const noexcept
{
    if (SamplesMilliseconds.empty())
    {
        return 0.0;
    }
    std::vector<double> Sorted = SamplesMilliseconds;
    std::sort(Sorted.begin(), Sorted.end());
    const std::size_t Index = static_cast<std::size_t>(static_cast<double>(Sorted.size() - 1u) * 0.99);
    return Sorted[Index];
}

double FrameStallMeter::QueryMeanFrameMs() const noexcept
{
    if (SamplesMilliseconds.empty())
    {
        return 0.0;
    }
    double Sum = 0.0;
    for (const double Sample : SamplesMilliseconds)
    {
        Sum += Sample;
    }
    return Sum / static_cast<double>(SamplesMilliseconds.size());
}

uint32_t FrameStallMeter::QueryOverBudgetFrames(double BudgetMs) const noexcept
{
    uint32_t Count = 0u;
    for (const double Sample : SamplesMilliseconds)
    {
        if (Sample > BudgetMs)
        {
            ++Count;
        }
    }
    return Count;
}

uint32_t FrameStallMeter::QueryFrozenFrames(double RespondingThresholdMs) const noexcept
{
    uint32_t Count = 0u;
    for (const double Sample : SamplesMilliseconds)
    {
        if (Sample >= RespondingThresholdMs)
        {
            ++Count;
        }
    }
    return Count;
}

double FrameStallMeter::QueryTotalFrozenMs(double RespondingThresholdMs) const noexcept
{
    double Sum = 0.0;
    for (const double Sample : SamplesMilliseconds)
    {
        if (Sample >= RespondingThresholdMs)
        {
            Sum += Sample;
        }
    }
    return Sum;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                SCENE STREAMING RUNTIME
//------------------------------------------------------------------------------------------------------------------------

SceneStreamingRuntime::SceneStreamingRuntime(
    StreamingBudget      InBudget,
    HostRole             Role,
    uint32_t             LoaderThreadCount,
    IWorldPayloadSource& InSource,
    IGpuUploadSink&      InUploadSink)
    : Budget(InBudget), CurrentRole(Role), Source(InSource), UploadSink(InUploadSink)
{
    Slots.reserve(MaximumTrackedWorlds);
    ReadyQueue.reserve(MaximumReadyChunksHeld);

    const uint32_t ThreadCount = std::max(1u, std::min(LoaderThreadCount, MaximumStreamingWorkers));
    Loaders.reserve(ThreadCount);
    for (uint32_t Index = 0u; Index < ThreadCount; ++Index)
    {
        Loaders.emplace_back([this]() { LoaderMain(); });
    }
}

SceneStreamingRuntime::~SceneStreamingRuntime()
{
    {
        const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
        Stopping.store(true);
    }
    JobAvailable.notify_all();
    CompletionAvailable.notify_all();
    for (std::thread& Loader : Loaders)
    {
        if (Loader.joinable())
        {
            Loader.join();
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     AUTHORING
//------------------------------------------------------------------------------------------------------------------------

bool SceneStreamingRuntime::RegisterWorld(const WorldManifest& Manifest)
{
    if (Manifest.WorldIdentifier == 0u || Manifest.ChunkCount == 0u || Slots.size() >= MaximumTrackedWorlds)
    {
        return false;
    }

    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    for (WorldSlot& Existing : Slots)
    {
        if (Existing.Manifest.WorldIdentifier == Manifest.WorldIdentifier)
        {
            Existing.Manifest = Manifest;
            return true;
        }
    }

    WorldSlot Fresh{};
    Fresh.Manifest = Manifest;
    Fresh.State    = ResidencyState::Unloaded;
    Slots.push_back(std::move(Fresh));
    return true;
}

const WorldManifest* SceneStreamingRuntime::ResolveWorld(uint32_t WorldIdentifier) const noexcept
{
    const WorldSlot* Slot = FindSlot(WorldIdentifier);
    return (Slot == nullptr) ? nullptr : &Slot->Manifest;
}

SceneStreamingRuntime::WorldSlot* SceneStreamingRuntime::FindSlot(uint32_t WorldIdentifier) noexcept
{
    for (WorldSlot& Slot : Slots)
    {
        if (Slot.Manifest.WorldIdentifier == WorldIdentifier)
        {
            return &Slot;
        }
    }
    return nullptr;
}

const SceneStreamingRuntime::WorldSlot* SceneStreamingRuntime::FindSlot(uint32_t WorldIdentifier) const noexcept
{
    for (const WorldSlot& Slot : Slots)
    {
        if (Slot.Manifest.WorldIdentifier == WorldIdentifier)
        {
            return &Slot;
        }
    }
    return nullptr;
}

SceneStreamingRuntime::WorldSlot& SceneStreamingRuntime::SlotByOrdinal(uint32_t WorldOrdinal) noexcept
{
    return Slots[WorldOrdinal];
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      ROLES
//------------------------------------------------------------------------------------------------------------------------

void SceneStreamingRuntime::ConfigureBudget(const StreamingBudget& NewBudget)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    Budget = NewBudget;
}

void SceneStreamingRuntime::ReportPeerWorld(uint32_t PeerIdentifier, uint32_t WorldIdentifier, double NowSeconds)
{
    if (PeerIdentifier >= MaximumStreamingPeers)
    {
        return;
    }
    PeerWorldOccupancy& Peer = PeerTable[PeerIdentifier];
    Peer.PeerIdentifier  = PeerIdentifier;
    Peer.WorldIdentifier = WorldIdentifier;
    Peer.LastSeenSeconds = NowSeconds;
    Peer.Connected       = WorldIdentifier != 0u;
}

void SceneStreamingRuntime::DisconnectPeer(uint32_t PeerIdentifier)
{
    if (PeerIdentifier >= MaximumStreamingPeers)
    {
        return;
    }
    PeerTable[PeerIdentifier].Connected       = false;
    PeerTable[PeerIdentifier].WorldIdentifier = 0u;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    RESIDENCY
//------------------------------------------------------------------------------------------------------------------------

bool SceneStreamingRuntime::RequestResidency(uint32_t WorldIdentifier, ResidencyReason Reason, double NowSeconds, float PriorityOverride)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    WorldSlot* Slot = FindSlot(WorldIdentifier);
    if (Slot == nullptr)
    {
        return false;
    }
    if (Slot->State == ResidencyState::Resident || Slot->State == ResidencyState::Retiring)
    {
        Slot->LastTouchedSeconds = NowSeconds;
        if (Reason == ResidencyReason::ActiveWorld || Reason == ResidencyReason::WarmBoot)
        {
            ActiveWorldIdentifier = WorldIdentifier;
            Slot->Reason          = Reason;
            Slot->Priority        = ActivePriority;
        }
        return true;
    }

    // 📝 Client residency ceiling: one active world + at most one prefetch. A second prefetch is bandwidth theft,
    //    so the older one is cancelled before the new one is admitted.
    if (IsClientRole() && Reason == ResidencyReason::PortalPrefetch)
    {
        for (WorldSlot& Other : Slots)
        {
            const bool LoadingOther = Other.State == ResidencyState::Queued ||
                                      Other.State == ResidencyState::Loading ||
                                      Other.State == ResidencyState::ReadyToCommit;
            if (LoadingOther && Other.Reason == ResidencyReason::PortalPrefetch &&
                Other.Manifest.WorldIdentifier != WorldIdentifier)
            {
                CancelResidency(Other.Manifest.WorldIdentifier);
            }
        }
        ++Metrics.PrefetchActivations;
    }

    if (Slot->State == ResidencyState::Unloaded)
    {
        ++Slot->Generation;
        Slot->State              = ResidencyState::Queued;
        Slot->Reason             = Reason;
        Slot->ChunksDispatched   = 0u;
        Slot->ChunksInFlight     = 0u;
        Slot->ChunksStaged       = 0u;
        Slot->ChunksCommitted    = 0u;
        Slot->RequestedAtSeconds = NowSeconds;
        Slot->LastTouchedSeconds = NowSeconds;
        Metrics.ChunksRequested += Slot->Manifest.ChunkCount;
    }

    Slot->Reason   = Reason;
    Slot->Priority = std::clamp(PriorityOverride >= 0.0f ? PriorityOverride : 0.5f, 0.0f, UrgentPriority);

    if (Reason == ResidencyReason::ActiveWorld || Reason == ResidencyReason::WarmBoot)
    {
        ActiveWorldIdentifier = WorldIdentifier;
    }

    if (Slot->Manifest.SharedAssetCount > 0u)
    {
        TouchSharedAssets(Slot->Manifest);
    }
    return true;
}

void SceneStreamingRuntime::CancelResidency(uint32_t WorldIdentifier)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    WorldSlot* Slot = FindSlot(WorldIdentifier);
    if (Slot == nullptr)
    {
        return;
    }
    if (Slot->State == ResidencyState::Resident || Slot->State == ResidencyState::Retiring ||
        Slot->State == ResidencyState::Unloaded)
    {
        return;
    }

    // 📝 Generation bump is the whole cancellation mechanism: in-flight loader results become stale and are
    //    dropped on arrival. No thread is ever joined, no lock is ever held across I/O.
    ++Slot->Generation;
    Slot->State       = ResidencyState::Unloaded;
    Slot->Reason      = ResidencyReason::None;
    Slot->Priority    = 0.0f;
    Slot->ChunksStaged = 0u;

    // Drop anything already staged for this world.
    for (std::size_t Index = 0u; Index < ReadyQueue.size();)
    {
        if (ReadyQueue[Index].WorldOrdinal == static_cast<uint32_t>(Slot - Slots.data()))
        {
            StagedBytes.fetch_sub(ReadyQueue[Index].Bytes.size());
            Source.ReleaseChunk(ReadyQueue[Index].Bytes);
            ReadyQueue[Index] = std::move(ReadyQueue.back());
            ReadyQueue.pop_back();
            ++Metrics.CancelledSlices;
            continue;
        }
        ++Index;
    }
}

bool SceneStreamingRuntime::IsResident(uint32_t WorldIdentifier) const noexcept
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    const WorldSlot* Slot = FindSlot(WorldIdentifier);
    return Slot != nullptr && Slot->State == ResidencyState::Resident;
}

ResidencyState SceneStreamingRuntime::QueryState(uint32_t WorldIdentifier) const noexcept
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    const WorldSlot* Slot = FindSlot(WorldIdentifier);
    return (Slot == nullptr) ? ResidencyState::Unloaded : Slot->State;
}

float SceneStreamingRuntime::QueryProgress(uint32_t WorldIdentifier) const noexcept
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    const WorldSlot* Slot = FindSlot(WorldIdentifier);
    if (Slot == nullptr || Slot->Manifest.ChunkCount == 0u)
    {
        return 0.0f;
    }
    if (Slot->State == ResidencyState::Resident)
    {
        return 1.0f;
    }
    return static_cast<float>(Slot->ChunksCommitted) / static_cast<float>(Slot->Manifest.ChunkCount);
}

const WorldManifest* SceneStreamingRuntime::QueryActiveWorld() const noexcept
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    const WorldSlot* Slot = FindSlot(ActiveWorldIdentifier);
    return (Slot == nullptr) ? nullptr : &Slot->Manifest;
}

uint32_t SceneStreamingRuntime::QueryResidentWorldCount() const noexcept
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    uint32_t Count = 0u;
    for (const WorldSlot& Slot : Slots)
    {
        if (Slot.State == ResidencyState::Resident)
        {
            ++Count;
        }
    }
    return Count;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  PORTAL SCORING
//------------------------------------------------------------------------------------------------------------------------

double SceneStreamingRuntime::ScorePortal(const CameraSample& Camera, const PortalLink& Portal) const noexcept
{
    const StreamingVector ToPortal = Subtract(Portal.Position, Camera.Position);
    const float            Distance = Length(ToPortal);
    const float            Radius   = std::max(Portal.PrefetchRadiusM, 1.0f);

    // 📝 Proximity ramps from 0 at the prefetch radius to 1 at the aperture itself.
    const float Proximity = std::clamp(1.0f - (Distance / Radius), 0.0f, 1.0f);
    if (Proximity <= 0.0f)
    {
        return 0.0;
    }

    // 📝 Gaze test: a portal behind the player is a bad investment, one filling the frustum is a free win.
    const StreamingVector Direction = Normalize(ToPortal);
    const float            Facing    = Dot(Direction, Normalize(Camera.Forward));
    const float            Gaze      = std::clamp((Facing - 0.25f) / 0.75f, 0.0f, 1.0f);

    const bool InsideAperture = Distance <= std::max(Portal.RadiusMeters * 1.5f, 4.0f);
    if (InsideAperture)
    {
        return 1.0;
    }

    const double Score = (static_cast<double>(Proximity) * 0.7) + (static_cast<double>(Gaze) * 0.3);
    return std::clamp(Score, 0.0, 1.0);
}

void SceneStreamingRuntime::RefreshPrefetchFromCamera(const CameraSample& Camera, double NowSeconds)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    const WorldSlot* Active = FindSlot(ActiveWorldIdentifier);
    if (Active == nullptr)
    {
        return;
    }

    const WorldManifest& Manifest = Active->Manifest;
    double BestScore = 0.0;
    const PortalLink* BestPortal = nullptr;
    for (uint32_t Index = 0u; Index < Manifest.PortalCount && Index < MaximumWorldPortals; ++Index)
    {
        const PortalLink& Portal = Manifest.Portals[Index];
        const double      Score  = ScorePortal(Camera, Portal);
        if (Score > BestScore)
        {
            BestScore  = Score;
            BestPortal = &Portal;
        }
    }

    if (BestPortal == nullptr)
    {
        return;
    }

    WorldSlot* Target = FindSlot(BestPortal->TargetWorldId);
    if (Target == nullptr)
    {
        return;
    }
    if (Target->State == ResidencyState::Resident)
    {
        return; // Already warm: the gate will be a zero-cost pointer swap.
    }

    if (BestScore >= Budget.PrefetchScoreThreshold)
    {
        if (Target->State == ResidencyState::Unloaded)
        {
            (void)RequestResidency(BestPortal->TargetWorldId, ResidencyReason::PortalPrefetch, NowSeconds,
                                   static_cast<float>(std::clamp(BestScore, 0.0, 0.94)));
        }
        else if (Target->Reason != ResidencyReason::GateUrgent)
        {
            Target->Priority = std::max(Target->Priority, static_cast<float>(std::clamp(BestScore, 0.0, 0.94)));
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  SERVER RESIDENCY UNION
//------------------------------------------------------------------------------------------------------------------------

void SceneStreamingRuntime::RefreshServerUnion(double NowSeconds)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);

    for (WorldSlot& Slot : Slots)
    {
        Slot.ReferenceCount = 0u;
    }

    for (const PeerWorldOccupancy& Peer : PeerTable)
    {
        if (!Peer.Connected || Peer.WorldIdentifier == 0u)
        {
            continue;
        }
        WorldSlot* Slot = FindSlot(Peer.WorldIdentifier);
        if (Slot == nullptr)
        {
            continue;
        }
        ++Slot->ReferenceCount;
        Slot->LastTouchedSeconds = NowSeconds;
    }

    // 📝 A host holds every level any connected peer is inside — that is the whole difference from a client.
    for (WorldSlot& Slot : Slots)
    {
        if (Slot.ReferenceCount == 0u)
        {
            continue;
        }
        if (Slot.State == ResidencyState::Resident || Slot.State == ResidencyState::Retiring)
        {
            continue;
        }
        (void)RequestResidency(Slot.Manifest.WorldIdentifier, ResidencyReason::ServerPeerUnion, NowSeconds, 0.8f);
    }
}

void SceneStreamingRuntime::EvictIfOverHostCeiling(double NowSeconds)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);

    uint32_t ResidentCount = 0u;
    for (const WorldSlot& Slot : Slots)
    {
        if (Slot.State == ResidencyState::Resident)
        {
            ++ResidentCount;
        }
    }
    if (ResidentCount <= Budget.MaxResidentWorldsOnHost)
    {
        return;
    }

    while (ResidentCount > Budget.MaxResidentWorldsOnHost)
    {
        WorldSlot* Victim      = nullptr;
        double     OldestTouch = std::numeric_limits<double>::max();
        for (WorldSlot& Slot : Slots)
        {
            const bool Evictable = Slot.State == ResidencyState::Resident &&
                                   Slot.ReferenceCount == 0u &&
                                   Slot.Manifest.WorldIdentifier != ActiveWorldIdentifier &&
                                   (NowSeconds - Slot.LastTouchedSeconds) >= Budget.ServerRetentionSeconds;
            if (!Evictable)
            {
                continue;
            }
            if (Slot.LastTouchedSeconds < OldestTouch)
            {
                OldestTouch = Slot.LastTouchedSeconds;
                Victim      = &Slot;
            }
        }
        if (Victim == nullptr)
        {
            ++Metrics.HostOverSubscription;
            return;
        }
        UploadSink.ReleaseWorldGpu(Victim->Manifest);
        Victim->State  = ResidencyState::Unloaded;
        Victim->Reason = ResidencyReason::None;
        --ResidentCount;
        ++Metrics.HostEvictions;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SHARED ASSETS
//------------------------------------------------------------------------------------------------------------------------

void SceneStreamingRuntime::TouchSharedAssets(const WorldManifest& Manifest)
{
    for (uint32_t Index = 0u; Index < Manifest.SharedAssetCount && Index < MaximumSharedAssetHashes; ++Index)
    {
        const uint64_t Hash   = Manifest.SharedAssetHashes[Index];
        const auto     Found  = std::find(RetainedSharedHashes.begin(), RetainedSharedHashes.end(), Hash);
        if (Found == RetainedSharedHashes.end())
        {
            RetainedSharedHashes.push_back(Hash);
            ++Metrics.SharedCacheMisses;
        }
        else
        {
            ++Metrics.SharedCacheHits;
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    LOADER SWARM
//------------------------------------------------------------------------------------------------------------------------

void SceneStreamingRuntime::PushJob(const LoaderJob& Job)
{
    {
        const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
        JobQueue.push_back(Job);
    }
    JobAvailable.notify_one();
}


void SceneStreamingRuntime::LoaderMain()
{
    for (;;)
    {
        LoaderJob                      Job{};
        WorldManifest                  Manifest{};
        {
            std::unique_lock<std::recursive_mutex> Lock(QueueMutex);
            JobAvailable.wait(Lock, [this]() { return Stopping.load() || !JobQueue.empty(); });
            if (JobQueue.empty())
            {
                return; // Stopping and drained
            }
            Job                                    = JobQueue.front();
            JobQueue.pop_front();
            const WorldSlot& Slot                  = SlotByOrdinal(Job.WorldOrdinal);
            if (Slot.Generation != Job.Generation || Stopping.load())
            {
                WorldSlot& Mutable = SlotByOrdinal(Job.WorldOrdinal);
                if (Mutable.ChunksInFlight > 0u)
                {
                    --Mutable.ChunksInFlight;
                }
                ++Metrics.CancelledSlices;
                continue;
            }
            Manifest = Slot.Manifest; // Copy before releasing the lock: the load itself must never hold it.
        }

        std::vector<uint8_t> Bytes;
        const bool           Loaded = Source.LoadChunk(Manifest, Job.ChunkOrdinal, Bytes);

        {
            const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
            WorldSlot& Slot = SlotByOrdinal(Job.WorldOrdinal);
            if (Slot.ChunksInFlight > 0u)
            {
                --Slot.ChunksInFlight;
            }

            const bool Stale = Slot.Generation != Job.Generation || Slot.State == ResidencyState::Unloaded;
            if (Stale)
            {
                Source.ReleaseChunk(Bytes);
                ++Metrics.CancelledSlices;
                ++Metrics.StaleCompletions;
            }
            else if (!Loaded)
            {
                Source.ReleaseChunk(Bytes);
                ++Metrics.LoadFailures;
                Slot.State  = ResidencyState::Unloaded;
                Slot.Reason = ResidencyReason::None;
            }
            else
            {
                const uint64_t Staged = static_cast<uint64_t>(Bytes.size());
                Metrics.BytesRead += Staged;
                StagedBytes.fetch_add(Staged);
                if (StagedBytes.load() > Metrics.PeakStagedBytes)
                {
                    Metrics.PeakStagedBytes = StagedBytes.load();
                }
                ++Slot.ChunksStaged;
                ++Metrics.ChunksCompleted;
                ReadyChunk Chunk{};
                Chunk.WorldOrdinal = Job.WorldOrdinal;
                Chunk.ChunkOrdinal = Job.ChunkOrdinal;
                Chunk.Generation   = Job.Generation;
                Chunk.Bytes        = std::move(Bytes);
                ReadyQueue.push_back(std::move(Chunk));
            }
        }
        CompletionAvailable.notify_all();
    }
}

void SceneStreamingRuntime::DispatchLoaderJobs()
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);

    if (StagedBytes.load() >= MaximumStagedBytes)
    {
        return; // Staging ceiling: stop reading ahead until the main thread drains RAM.
    }

    uint32_t InFlight = 0u;
    for (const WorldSlot& Slot : Slots)
    {
        InFlight += Slot.ChunksInFlight;
    }

    while (InFlight < Budget.MaxLoaderJobsInFlight)
    {
        WorldSlot* Best        = nullptr;
        float      BestPriority = 0.0f;
        for (WorldSlot& Slot : Slots)
        {
            const bool Loadable = Slot.State == ResidencyState::Queued || Slot.State == ResidencyState::Loading;
            if (!Loadable || Slot.ChunksDispatched >= Slot.Manifest.ChunkCount)
            {
                continue;
            }
            if (Slot.Priority > BestPriority)
            {
                BestPriority = Slot.Priority;
                Best         = &Slot;
            }
        }
        if (Best == nullptr)
        {
            return;
        }

        LoaderJob Job{};
        Job.WorldOrdinal = static_cast<uint32_t>(Best - Slots.data());
        Job.ChunkOrdinal = Best->ChunksDispatched;
        Job.Generation   = Best->Generation;
        ++Best->ChunksDispatched;
        ++Best->ChunksInFlight;
        Best->State = ResidencyState::Loading;

        {
            JobQueue.push_back(Job);
        }
        ++InFlight;
        JobAvailable.notify_one();
    }
}

void SceneStreamingRuntime::DrainCompletions(double NowSeconds)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    (void)NowSeconds;

    for (WorldSlot& Slot : Slots)
    {
        const bool AllRead = Slot.ChunksDispatched >= Slot.Manifest.ChunkCount && Slot.ChunksInFlight == 0u;
        if (AllRead && Slot.ChunksCommitted < Slot.Manifest.ChunkCount && Slot.State == ResidencyState::Loading)
        {
            Slot.State = ResidencyState::ReadyToCommit;
        }
    }
}

void SceneStreamingRuntime::PromoteStagedWorlds()
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    uint32_t ResidentCount = 0u;
    for (WorldSlot& Slot : Slots)
    {
        if (Slot.State == ResidencyState::Resident)
        {
            ++ResidentCount;
            continue;
        }
        if (Slot.State != ResidencyState::ReadyToCommit && Slot.State != ResidencyState::Loading)
        {
            continue;
        }
        if (Slot.ChunksCommitted >= Slot.Manifest.ChunkCount)
        {
            Slot.State              = ResidencyState::Resident;
            Slot.ResidentAtSeconds  = Slot.LastTouchedSeconds;
            ++Slot.VisitCount;
            ++ResidentCount;
        }
    }
    Metrics.PeakResidentWorlds = std::max(Metrics.PeakResidentWorlds, ResidentCount);
}

void SceneStreamingRuntime::RetireDueWorlds(uint64_t GpuTimelineValue)
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    for (WorldSlot& Slot : Slots)
    {
        if (Slot.State != ResidencyState::Retiring)
        {
            continue;
        }
        // 📝 The reclaim deadline is a captured GPU fence value, not a frame counter and not a transition ordinal:
        //    comparing unlike counters is exactly the bug that made the previous attempt release a world the GPU
        //    was still sampling.
        if (GpuTimelineValue >= Slot.RetireAtTimeline + Budget.RetireGraceTimelineTicks)
        {
            UploadSink.ReleaseWorldGpu(Slot.Manifest);
            Slot.State  = ResidencyState::Unloaded;
            Slot.Reason = ResidencyReason::None;
            if (RetiringWorldIdentifier == Slot.Manifest.WorldIdentifier)
            {
                RetiringWorldIdentifier = 0u;
            }
        }
    }
}

void SceneStreamingRuntime::ReclaimWorld(WorldSlot& Slot)
{
    UploadSink.ReleaseWorldGpu(Slot.Manifest);
    Slot.State  = ResidencyState::Unloaded;
    Slot.Reason = ResidencyReason::None;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      FRAME TICK
//------------------------------------------------------------------------------------------------------------------------

StreamingTickReport SceneStreamingRuntime::Tick(double NowSeconds, const CameraSample& Camera, uint64_t GpuTimelineValue, double FrameSeconds)
{
    Meter.RecordFrame(FrameSeconds);
    LastFrameMilliseconds = FrameSeconds * 1000.0;

    StreamingTickReport Report{};

    RetireDueWorlds(GpuTimelineValue);

    if (IsClientRole())
    {
        RefreshPrefetchFromCamera(Camera, NowSeconds);
    }
    else
    {
        RefreshServerUnion(NowSeconds);
        EvictIfOverHostCeiling(NowSeconds);
    }

    DrainCompletions(NowSeconds);
    DispatchLoaderJobs();

    // 📝 Overrun recovery: if the previous frame already blew the target, this frame uploads nothing at all.
    //    The streaming work continues on the loader threads; only the main-thread copy is deferred.
    const bool SkipCommits = LastFrameMilliseconds > (Budget.TargetFrameMilliseconds * Budget.OverrunRecoveryFactor);
    if (SkipCommits)
    {
        Report.CommitBudgetSkipped = true;
    }

    if (!SkipCommits)
    {
        const double StartMilliseconds = NowMilliseconds();
        uint32_t     ChunksCommittedThisFrame = 0u;
        uint64_t     BytesThisFrame           = 0u;

        for (;;)
        {
            if (ChunksCommittedThisFrame >= Budget.MaxChunksCommittingPerFrame)
            {
                break;
            }
            if (BytesThisFrame >= Budget.MaxUploadBytesPerFrame)
            {
                break;
            }
            if ((NowMilliseconds() - StartMilliseconds) >= Budget.MaxCommitMillisecondsPerFrame)
            {
                break;
            }

            ReadyChunk Chunk{};
            {
                const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
                if (ReadyQueue.empty())
                {
                    break;
                }

                // 📝 Fair rotation: always take a slice from the world with the lowest completion ratio so a
                //    large prefetch cannot starve the gate-critical world.
                std::size_t Chosen = 0u;
                float       Worst  = 2.0f;
                for (std::size_t Index = 0u; Index < ReadyQueue.size(); ++Index)
                {
                    const WorldSlot& Slot  = SlotByOrdinal(ReadyQueue[Index].WorldOrdinal);
                    const float      Ratio = static_cast<float>(Slot.ChunksCommitted) / static_cast<float>(std::max(Slot.Manifest.ChunkCount, 1u));
                    if (Ratio < Worst)
                    {
                        Worst  = Ratio;
                        Chosen = Index;
                    }
                }

                Chunk = std::move(ReadyQueue[Chosen]);
                ReadyQueue[Chosen] = std::move(ReadyQueue.back());
                ReadyQueue.pop_back();

                WorldSlot& Slot = SlotByOrdinal(Chunk.WorldOrdinal);
                if (Slot.Generation != Chunk.Generation || Slot.State == ResidencyState::Unloaded)
                {
                    StagedBytes.fetch_sub(static_cast<uint64_t>(Chunk.Bytes.size()));
                    Source.ReleaseChunk(Chunk.Bytes);
                    ++Metrics.CancelledSlices;
                    continue;
                }
                if (Slot.ChunksStaged > 0u)
                {
                    --Slot.ChunksStaged;
                }
            }

            // 📝 Manifest is copied so the upload runs outside the state lock and stays valid even if a
            //    world is re-registered mid-frame.
            const WorldManifest ManifestCopy = SlotByOrdinal(Chunk.WorldOrdinal).Manifest;
            UploadSink.UploadChunk(ManifestCopy, Chunk.ChunkOrdinal, std::span<const uint8_t>(Chunk.Bytes.data(), Chunk.Bytes.size()));

            {
                const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
                WorldSlot& Mutable = SlotByOrdinal(Chunk.WorldOrdinal);
                ++Mutable.ChunksCommitted;
                ++Metrics.ChunksCommitted;
                Metrics.BytesUploaded += static_cast<uint64_t>(Chunk.Bytes.size());
            }

            StagedBytes.fetch_sub(static_cast<uint64_t>(Chunk.Bytes.size()));
            BytesThisFrame += static_cast<uint64_t>(Chunk.Bytes.size());
            Source.ReleaseChunk(Chunk.Bytes);
            ++ChunksCommittedThisFrame;
        }

        const double CommitMilliseconds = NowMilliseconds() - StartMilliseconds;
        Report.CommitMilliseconds       = CommitMilliseconds;
        Metrics.TotalCommitMillisec += CommitMilliseconds;
        Metrics.LongestCommitMillisec = std::max(Metrics.LongestCommitMillisec, CommitMilliseconds);
        Report.ChunksCommitted        = ChunksCommittedThisFrame;
    }

    PromoteStagedWorlds();

    Report.WorldsResident = QueryResidentWorldCount();
    uint32_t InFlight     = 0u;
    for (const WorldSlot& Slot : Slots)
    {
        if (Slot.State == ResidencyState::Queued || Slot.State == ResidencyState::Loading ||
            Slot.State == ResidencyState::ReadyToCommit)
        {
            ++InFlight;
        }
    }
    Report.WorldsInFlight = InFlight;
    Report.StagedBytes    = static_cast<double>(StagedBytes.load());
    return Report;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PORTAL GATE
//------------------------------------------------------------------------------------------------------------------------

PortalGateResult SceneStreamingRuntime::CommitPortalCrossing(
    uint32_t TargetWorldIdentifier,
    double   NowSeconds,
    uint64_t GpuTimelineValue,
    uint32_t PortalOrdinal)
{
    (void)PortalOrdinal;

    ResidencyState State = ResidencyState::Unloaded;
    bool           Retained = false;
    {
        const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
        WorldSlot* Slot = FindSlot(TargetWorldIdentifier);
        if (Slot == nullptr || TargetWorldIdentifier == ActiveWorldIdentifier)
        {
            return PortalGateResult::Rejected;
        }
        State = Slot->State;

        // 📝 Walking straight back through the aperture you just came from must not re-stream the world you are
        //    standing in the doorway of: a world waiting on its retire fence is still fully resident, so resurrect it.
        if (State == ResidencyState::Retiring)
        {
            Slot->State            = ResidencyState::Resident;
            Slot->RetireAtTimeline = 0ull;
            Slot->VisitCount      += 1ull;
            if (RetiringWorldIdentifier == TargetWorldIdentifier)
            {
                RetiringWorldIdentifier = 0u;
            }
            State = ResidencyState::Resident;
        }

        if (State != ResidencyState::Resident)
        {
            // 📝 The gate never blocks the frame. It escalates the target to urgent and tells the caller to keep
            //    the transition splash up for a few hundred milliseconds while the remaining slices stream in.
            (void)RequestResidency(TargetWorldIdentifier, ResidencyReason::GateUrgent, NowSeconds, UrgentPriority);
            for (WorldSlot& Other : Slots)
            {
                if (Other.Manifest.WorldIdentifier != TargetWorldIdentifier &&
                    Other.Reason == ResidencyReason::PortalPrefetch)
                {
                    CancelResidency(Other.Manifest.WorldIdentifier);
                }
            }
            ++Metrics.GateWaits;
            ++GateWaitFrames;
            return PortalGateResult::NotReady;
        }

        Retained = Slot->VisitCount > 1u;

        if (ActiveWorldIdentifier != 0u)
        {
            WorldSlot* Previous = FindSlot(ActiveWorldIdentifier);
            if (Previous != nullptr)
            {
                Previous->State = ResidencyState::Retiring;
                Previous->RetireAtTimeline = GpuTimelineValue; // [fence] - Captured now, honoured by RetireDueWorlds
                if (RetiringWorldIdentifier != 0u && RetiringWorldIdentifier != Previous->Manifest.WorldIdentifier)
                {
                    WorldSlot* Stale = FindSlot(RetiringWorldIdentifier);
                    if (Stale != nullptr)
                    {
                        ReclaimWorld(*Stale); // A second gate before the first drained: force the oldest out.
                    }
                }
                RetiringWorldIdentifier = Previous->Manifest.WorldIdentifier;
            }
        }

        ActiveWorldIdentifier = TargetWorldIdentifier;
        Slot->Reason          = ResidencyReason::ActiveWorld;
        Slot->Priority        = ActivePriority;
        Slot->LastTouchedSeconds = NowSeconds;
        ++Metrics.PortalSwaps;
        if (Retained)
        {
            ++Metrics.RetainedSwaps;
        }
    }

    return Retained ? PortalGateResult::SwappedRetained : PortalGateResult::Swapped;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      DIAGNOSTICS
//------------------------------------------------------------------------------------------------------------------------

std::vector<std::string> SceneStreamingRuntime::QueryResidencyReport() const
{
    const std::lock_guard<std::recursive_mutex> Lock(QueueMutex);
    std::vector<std::string> Lines;
    Lines.reserve(Slots.size());

    constexpr const char* StateNames[] = { "Unloaded", "Queued", "Loading", "ReadyToCommit", "Resident", "Retiring" };
    constexpr const char* ReasonNames[] = { "none", "active", "portal-prefetch", "gate-urgent", "replicated-hint", "server-peer-union", "warm-boot" };

    for (const WorldSlot& Slot : Slots)
    {
        std::string Line = "  #" + std::to_string(Slot.Manifest.WorldIdentifier) + " " + Slot.Manifest.DisplayName + " -> ";
        Line += StateNames[static_cast<std::size_t>(Slot.State)];
        Line += " reason=";
        Line += ReasonNames[static_cast<std::size_t>(Slot.Reason)];
        Line += " chunks=" + std::to_string(Slot.ChunksCommitted) + "/" + std::to_string(Slot.Manifest.ChunkCount);
        Line += " priority=" + std::to_string(Slot.Priority).substr(0u, 4u);
        Line += " refs=" + std::to_string(Slot.ReferenceCount);
        Line += " visits=" + std::to_string(Slot.VisitCount);
        Lines.push_back(std::move(Line));
    }
    return Lines;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  PORTAL GATE SPLASH
//------------------------------------------------------------------------------------------------------------------------

void PortalGateSplash::Begin(uint32_t TargetWorldIdentifier, double NowSeconds, double MinimumVisibleSeconds)
{
    TargetWorld    = TargetWorldIdentifier;
    Visible        = true;
    StartedAt      = NowSeconds;
    CompletedAt    = -1.0;
    MinimumVisible = MinimumVisibleSeconds;
    LoadFraction   = 0.0;
}

void PortalGateSplash::Update(const SceneStreamingRuntime& Runtime, double NowSeconds)
{
    if (!Visible)
    {
        return;
    }
    LoadFraction = static_cast<double>(Runtime.QueryProgress(TargetWorld));
    if (Runtime.IsResident(TargetWorld))
    {
        Complete(NowSeconds);
    }
}

void PortalGateSplash::Complete(double NowSeconds)
{
    if (!Visible || CompletedAt >= 0.0)
    {
        return;
    }
    CompletedAt = NowSeconds;
    LoadFraction = 1.0;
}

double PortalGateSplash::QueryVisibleSeconds(double NowSeconds) const noexcept
{
    if (!Visible)
    {
        return 0.0;
    }
    return NowSeconds - StartedAt;
}

double PortalGateSplash::QueryFadeAlpha(double NowSeconds) const noexcept
{
    if (!Visible)
    {
        return 0.0;
    }
    const double Elapsed = NowSeconds - StartedAt;
    if (Elapsed < MinimumVisible)
    {
        return 1.0;
    }
    if (CompletedAt < 0.0)
    {
        // Still streaming: hold at full opacity, showing honest progress rather than a frozen black screen.
        return 1.0;
    }
    const double Fading = NowSeconds - CompletedAt;
    if (Fading >= SplashFadeSeconds)
    {
        return 0.0;
    }
    return std::clamp(1.0 - (Fading / SplashFadeSeconds), 0.0, 1.0);
}

} // namespace Frontier::Streaming
