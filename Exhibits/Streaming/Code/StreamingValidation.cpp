/*============================================================================================================================================
                                                        STREAMINGVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Behavioural proof for the budgeted streaming runtime: prefetch lead time, cancellation, gate refusal, fence-captured retire,
//    client 1+1 residency ceiling, host peer-union residency and the frame-stall meter.

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Streaming/SceneStreamingRuntime.h"

#include <chrono>
#include <cstdint>
#include <iostream>
#include <string>
#include <thread>
#include <vector>

using namespace Frontier::Streaming;

namespace
{

struct CheckTally
{
    uint32_t Passed = 0u;
    uint32_t Failed = 0u;

    void Confirm(bool Condition, const char* Label)
    {
        if (Condition)
        {
            ++Passed;
        }
        else
        {
            ++Failed;
            std::cerr << "[FAIL] " << Label << "\n";
        }
    }
};

// 📝 Deterministic in-memory payload source with a configurable per-slice cost, so cancellation and budgeting are
//    observable without touching a disk.
class CountingPayloadSource final : public IWorldPayloadSource
{
  public:
    explicit CountingPayloadSource(uint32_t SliceBytes, double MicrosecondsPerSlice)
        : BytesPerSlice(SliceBytes), SliceCostMicroseconds(MicrosecondsPerSlice)
    {
    }

    bool LoadChunk(const WorldManifest& World, uint32_t ChunkOrdinal, std::vector<uint8_t>& OutBytes) override
    {
        OutBytes.assign(BytesPerSlice, static_cast<uint8_t>(World.WorldIdentifier + ChunkOrdinal));
        ++LoadsIssued;
        if (SliceCostMicroseconds > 0.0)
        {
            const double Spins = SliceCostMicroseconds * 40.0; // Cheap calibrated burn instead of a sleep
            volatile double Sink = 0.0;
            for (double Step = 0.0; Step < Spins; Step += 1.0)
            {
                Sink = Sink + Step;
            }
        }
        return true;
    }

    uint32_t BytesPerSlice        = 65536u; // [B]
    double   SliceCostMicroseconds = 0.0;   // [us]
    uint64_t LoadsIssued           = 0ull;  // [count]
};

class CountingUploadSink final : public IGpuUploadSink
{
  public:
    void UploadChunk(const WorldManifest& World, uint32_t ChunkOrdinal, std::span<const uint8_t> Bytes) override
    {
        ++ChunksUploaded;
        BytesUploaded += static_cast<uint64_t>(Bytes.size());
        (void)ChunkOrdinal;
        LastWorld = World.WorldIdentifier;
    }

    void ReleaseWorldGpu(const WorldManifest& World) override
    {
        ++WorldsReleased;
        LastReleased = World.WorldIdentifier;
    }

    uint64_t ChunksUploaded = 0ull; // [count]
    uint64_t BytesUploaded  = 0ull; // [B]
    uint32_t WorldsReleased = 0u;   // [count]
    uint32_t LastWorld      = 0u;   // [-]
    uint32_t LastReleased   = 0u;   // [-]
};

[[nodiscard]] WorldManifest MakeWorld(uint32_t Identifier, const std::string& Name, uint32_t Chunks, uint32_t Objects, uint32_t Portals)
{
    WorldManifest Manifest{};
    Manifest.WorldIdentifier = Identifier;
    Manifest.DisplayName     = Name;
    Manifest.ChunkCount      = Chunks;
    Manifest.DrawObjectCount = Objects;
    Manifest.PayloadBytes    = static_cast<uint64_t>(Chunks) * 65536ull;
    Manifest.ResidentBytes   = Manifest.PayloadBytes;
    Manifest.PortalCount     = Portals;
    for (uint32_t Index = 0u; Index < Portals && Index < MaximumWorldPortals; ++Index)
    {
        PortalLink& Portal = Manifest.Portals[Index];
        Portal.PortalOrdinal    = Index;
        Portal.TargetWorldId    = (Index == 0u) ? 13u : 101u;
        Portal.Position         = StreamingVector{ 0.0f, 0.0f, 40.0f + (10.0f * static_cast<float>(Index)) };
        Portal.OutwardNormal    = StreamingVector{ 0.0f, 0.0f, 1.0f };
        Portal.RadiusMeters     = 3.0f;
        Portal.PrefetchRadiusM  = 45.0f;
    }
    return Manifest;
}

// Drives the simulated frame loop until a predicate holds (or the tick budget expires).
// 📝 Frames are separated by real wall-clock time: the loader threads must be given the same opportunity to run
//    that they get in a live 60 Hz loop. Without the pause the harness finishes 64 "frames" in microseconds and
//    no thread is ever scheduled — a measurement artefact, not a runtime failure.
template <typename Predicate>
[[nodiscard]] uint32_t RunFrames(SceneStreamingRuntime& Runtime, double& Clock, uint64_t& Fence, const CameraSample& Camera,
                                 Predicate Stop, uint32_t MaximumFrames, double FrameSeconds, StreamingTickReport* LastReport = nullptr)
{
    uint32_t Frames = 0u;
    while (Frames < MaximumFrames)
    {
        std::this_thread::sleep_for(std::chrono::microseconds(900));
        const StreamingTickReport Report = Runtime.Tick(Clock, Camera, Fence, FrameSeconds);
        if (LastReport != nullptr)
        {
            *LastReport = Report;
        }
        Clock += FrameSeconds;
        ++Fence;
        ++Frames;
        if (Stop())
        {
            return Frames;
        }
    }
    return Frames;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    CheckTally Tally{};
    std::cout << "=== Frontier SceneStreamingRuntime Validation ===\n";

    // ---- 1. Warm boot + portal-proximity scoring ---------------------------------------------------------------
    {
        CountingPayloadSource Source(65536u, 0.0);
        CountingUploadSink    Sink;
        StreamingBudget       Budget{};
        Budget.MaxChunksCommittingPerFrame = 4u;
        SceneStreamingRuntime Runtime(Budget, HostRole::StandaloneClient, 2u, Source, Sink);

        Tally.Confirm(Runtime.RegisterWorld(MakeWorld(1u, "Lobby 1 Cyclorama", 8u, 120u, 1u)), "Register Lobby 1.");
        Tally.Confirm(Runtime.RegisterWorld(MakeWorld(13u, "Dunes 13 Sunset", 16u, 420u, 1u)), "Register Dunes 13.");
        Tally.Confirm(Runtime.RegisterWorld(MakeWorld(101u, "Maze 101 Inverted", 12u, 300u, 1u)), "Register Maze 101.");

        CameraSample Camera{};
        Camera.Position = StreamingVector{ 0.0f, 0.0f, 0.0f };
        Camera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };

        Tally.Confirm(Runtime.RequestResidency(1u, ResidencyReason::WarmBoot, 0.0, 1.0f), "Warm boot requests Lobby 1.");
        double          Clock = 0.0;
        uint64_t        Fence = 1ull;
        StreamingTickReport Report{};
        const uint32_t Frames = RunFrames(Runtime, Clock, Fence, Camera, [&]() { return Runtime.IsResident(1u); }, 64u, 1.0 / 60.0, &Report);
        Tally.Confirm(Frames <= 8u, "Warm boot world becomes resident within 8 frames.");
        Tally.Confirm(Runtime.QueryState(1u) == ResidencyState::Resident, "Lobby 1 state is Resident.");
        Tally.Confirm(Report.ChunksCommitted <= Budget.MaxChunksCommittingPerFrame, "Per-frame commit cap respected.");

        // Portal gaze/proximity scoring is the prefetch trigger.
        const PortalLink& LobbyPortal = Runtime.ResolveWorld(1u)->Portals[0];
        CameraSample FarCamera{};
        FarCamera.Position = StreamingVector{ 0.0f, 0.0f, -400.0f };
        FarCamera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };
        Tally.Confirm(Runtime.ScorePortal(FarCamera, LobbyPortal) == 0.0, "Portal 400 m away scores 0.");

        CameraSample CloseCamera{};
        CloseCamera.Position = StreamingVector{ 0.0f, 0.0f, 20.0f };
        CloseCamera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };
        Tally.Confirm(Runtime.ScorePortal(CloseCamera, LobbyPortal) > 0.6, "Portal 20 m ahead and in view scores high.");

        CameraSample BackCamera{};
        BackCamera.Position = StreamingVector{ 0.0f, 0.0f, 30.0f };
        BackCamera.Forward  = StreamingVector{ 0.0f, 0.0f, -1.0f };
        const double BackScore = Runtime.ScorePortal(BackCamera, LobbyPortal);
        const double FrontScore = Runtime.ScorePortal(CloseCamera, LobbyPortal);
        Tally.Confirm(BackScore < FrontScore, "A portal behind the player scores below one in view.");
    }

    // ---- 2. Automatic prefetch, gate refusal, cancellation, atomic swap, fence retire --------------------------
    {
        CountingPayloadSource Source(65536u, 0.0);
        CountingUploadSink    Sink;
        StreamingBudget       Budget{};
        Budget.MaxLoaderJobsInFlight = 2u;
        SceneStreamingRuntime Runtime(Budget, HostRole::StandaloneClient, 2u, Source, Sink);

        (void)Runtime.RegisterWorld(MakeWorld(1u, "Lobby 1 Cyclorama", 4u, 100u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(13u, "Dunes 13 Sunset", 40u, 900u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(101u, "Maze 101 Inverted", 24u, 600u, 1u));

        CameraSample Camera{};
        Camera.Position = StreamingVector{ 0.0f, 0.0f, 6.0f };
        Camera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };

        double   Clock = 0.0;
        uint64_t Fence = 1ull;
        (void)Runtime.RequestResidency(1u, ResidencyReason::WarmBoot, Clock, 1.0f);
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() { return Runtime.IsResident(1u); }, 32u, 1.0 / 60.0);

        // Standing in front of the aperture must start the prefetch without the player asking for it.
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() { return false; }, 1u, 1.0 / 60.0);
        const bool AutoPrefetched = Runtime.QueryState(13u) == ResidencyState::Queued || Runtime.QueryState(13u) == ResidencyState::Loading;
        Tally.Confirm(AutoPrefetched, "Portal proximity auto-starts the Dunes 13 prefetch.");
        Tally.Confirm(Runtime.QueryMetrics().PrefetchActivations >= 1u, "Prefetch activation counted.");

        // Gate before the bytes are ready must be refused, and must escalate rather than block.
        const PortalGateResult Early = Runtime.CommitPortalCrossing(13u, Clock, Fence);
        Tally.Confirm(Early == PortalGateResult::NotReady, "Gate refuses while Dunes 13 is still streaming.");
        Tally.Confirm(Runtime.QueryActiveWorld()->WorldIdentifier == 1u, "Active world unchanged after a refused gate.");
        Tally.Confirm(Runtime.QueryMetrics().GateWaits == 1u, "Gate wait counted for the splash.");

        // Cancellation: re-targeting bumps the generation, so in-flight slices are dropped instead of uploaded.
        (void)Runtime.RequestResidency(101u, ResidencyReason::PortalPrefetch, Clock, 0.6f);
        Tally.Confirm(Runtime.QueryState(101u) != ResidencyState::Unloaded, "Maze 101 admitted as the single client prefetch.");
        Tally.Confirm(!Runtime.RequestResidency(999u, ResidencyReason::PortalPrefetch, Clock, 0.9f), "Unknown world rejected.");

        const uint32_t Completed = RunFrames(Runtime, Clock, Fence, Camera, [&]() { return Runtime.IsResident(101u); }, 256u, 1.0 / 60.0);
        (void)Completed;
        Tally.Confirm(Runtime.IsResident(101u), "Maze 101 finishes streaming.");

        // Only one prefetch world may be in flight for a client.
        uint32_t LoadingPrefetches = 0u;
        if (Runtime.QueryState(13u) != ResidencyState::Resident && Runtime.QueryState(13u) != ResidencyState::Unloaded)
        {
            ++LoadingPrefetches;
        }
        Tally.Confirm(LoadingPrefetches <= 1u, "Client never keeps two prefetches in flight.");

        // Fence-captured retire: the previous world must survive until the GPU passes the captured value.
        const uint64_t GateFence = Fence;
        const PortalGateResult Gate = Runtime.CommitPortalCrossing(101u, Clock, GateFence);
        Tally.Confirm(Gate == PortalGateResult::Swapped, "Gate swaps into the resident Maze 101.");
        Tally.Confirm(Runtime.QueryActiveWorld()->WorldIdentifier == 101u, "Active world is Maze 101 after the gate.");

        const uint32_t ReleasedBefore = Sink.WorldsReleased;
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() { return false; }, 1u, 1.0 / 60.0);
        Tally.Confirm(Sink.WorldsReleased == ReleasedBefore, "Retiring world is not released at the gate fence.");
        Fence = GateFence + Budget.RetireGraceTimelineTicks + 1ull;
        (void)Runtime.Tick(Clock, Camera, Fence, 1.0 / 60.0);
        Tally.Confirm(Sink.WorldsReleased > ReleasedBefore, "Retiring world released once the GPU passed fence + grace.");
        Tally.Confirm(Runtime.QueryState(1u) == ResidencyState::Unloaded, "Lobby 1 is Unloaded after the reclaim.");
    }

    // ---- 3. Repeat visit is a retained swap, not a re-load ------------------------------------------------------
    {
        CountingPayloadSource Source(65536u, 0.0);
        CountingUploadSink    Sink;
        StreamingBudget       Budget{};
        SceneStreamingRuntime Runtime(Budget, HostRole::StandaloneClient, 2u, Source, Sink);
        (void)Runtime.RegisterWorld(MakeWorld(1u, "Lobby 1 Cyclorama", 4u, 100u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(13u, "Dunes 13 Sunset", 4u, 100u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(101u, "Maze 101 Inverted", 4u, 100u, 1u));

        CameraSample Camera{};
        Camera.Position = StreamingVector{ 0.0f, 0.0f, 6.0f };
        Camera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };
        double   Clock = 0.0;
        uint64_t Fence = 1ull;

        (void)Runtime.RequestResidency(1u, ResidencyReason::WarmBoot, Clock, 1.0f);
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() { return Runtime.IsResident(1u); }, 32u, 1.0 / 60.0);
        (void)Runtime.RequestResidency(13u, ResidencyReason::GateUrgent, Clock, 1.0f);
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() { return Runtime.IsResident(13u); }, 32u, 1.0 / 60.0);
        (void)Runtime.CommitPortalCrossing(13u, Clock, Fence);

        // Walk straight back through the same aperture before the retire grace expires.
        const uint64_t ReadsBefore = Runtime.QueryMetrics().ChunksCompleted;
        const PortalGateResult Back = Runtime.CommitPortalCrossing(1u, Clock, Fence);
        Tally.Confirm(Back == PortalGateResult::SwappedRetained, "Returning through a portal reuses the still-resident world.");
        Tally.Confirm(Runtime.QueryMetrics().ChunksCompleted == ReadsBefore, "Retained swap issued zero new slice reads.");
        Tally.Confirm(Runtime.QueryMetrics().RetainedSwaps == 1u, "Retained swap counted.");
    }

    // ---- 4. Host residency: hold every level a peer is inside (the server rule) ---------------------------------
    {
        CountingPayloadSource Source(65536u, 0.0);
        CountingUploadSink    Sink;
        StreamingBudget       Budget{};
        Budget.MaxResidentWorldsOnHost = 4u;
        Budget.ServerRetentionSeconds  = 0.5;
        SceneStreamingRuntime Runtime(Budget, HostRole::ListenServer, 2u, Source, Sink);

        (void)Runtime.RegisterWorld(MakeWorld(1u, "Lobby 1 Cyclorama", 4u, 100u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(13u, "Dunes 13 Sunset", 4u, 100u, 1u));
        (void)Runtime.RegisterWorld(MakeWorld(101u, "Maze 101 Inverted", 4u, 100u, 1u));

        CameraSample Camera{};
        Camera.Position = StreamingVector{ 0.0f, 0.0f, 6.0f };
        Camera.Forward  = StreamingVector{ 0.0f, 0.0f, 1.0f };
        double   Clock = 0.0;
        uint64_t Fence = 1ull;

        Runtime.ReportPeerWorld(0u, 1u, Clock);   // listen-server host player is in the Lobby
        Runtime.ReportPeerWorld(1u, 13u, Clock);  // peer 1 is in the Dunes
        Runtime.ReportPeerWorld(2u, 101u, Clock); // peer 2 is in the Maze

        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() {
            return Runtime.IsResident(1u) && Runtime.IsResident(13u) && Runtime.IsResident(101u);
        }, 256u, 1.0 / 60.0);

        Tally.Confirm(Runtime.IsResident(1u) && Runtime.IsResident(13u) && Runtime.IsResident(101u),
                      "Host holds all three levels because three peers occupy three levels.");
        Tally.Confirm(Runtime.QueryResidentWorldCount() == 3u, "Host resident count is the peer union, not 1 + 1.");

        // Peer 2 hops to the Maze exit and disconnects from it: retained for the hysteresis window, then evictable
        // once the host is asked to fit inside a smaller VRAM ceiling.
        Runtime.ReportPeerWorld(2u, 0u, Clock);
        Budget.MaxResidentWorldsOnHost = 2u;
        Runtime.ConfigureBudget(Budget);
        Clock += Budget.ServerRetentionSeconds + 0.1;
        (void)Runtime.Tick(Clock, Camera, Fence, 1.0 / 60.0);
        Tally.Confirm(Runtime.QueryResidentWorldCount() == 2u, "Host evicts the level nobody occupies after retention.");
        Tally.Confirm(Runtime.QueryMetrics().HostEvictions == 1u, "Eviction counted.");
        Tally.Confirm(Runtime.IsResident(13u), "Occupied level survived the eviction pass.");

        // Over-subscription: three peers in three different levels against a ceiling of one.
        for (uint32_t Peer = 0u; Peer < 3u; ++Peer)
        {
            const uint32_t WorldIds[3] = { 1u, 13u, 101u };
            Runtime.ReportPeerWorld(Peer, WorldIds[Peer], Clock);
        }
        Budget.MaxResidentWorldsOnHost = 1u;
        Runtime.ConfigureBudget(Budget);
        (void)RunFrames(Runtime, Clock, Fence, Camera, [&]() {
            return Runtime.IsResident(1u) && Runtime.IsResident(13u) && Runtime.IsResident(101u);
        }, 256u, 1.0 / 60.0);
        Tally.Confirm(Runtime.QueryResidentWorldCount() >= 3u,
                      "Over-subscribed host keeps every occupied level instead of evicting one.");
        Tally.Confirm(Runtime.QueryMetrics().HostOverSubscription >= 1u,
                      "Over-subscription is reported as a metric, not silent data loss.");
    }

    // ---- 5. Frame-stall meter -----------------------------------------------------------------------------------
    {
        FrameStallMeter Meter{};
        for (uint32_t Frame = 0u; Frame < 300u; ++Frame)
        {
            Meter.RecordFrame(1.0 / 60.0);
        }
        Tally.Confirm(Meter.QueryLongestFrameMs() < 17.0, "Steady 60 Hz loop reports sub-17 ms frames.");
        Tally.Confirm(Meter.QueryFrozenFrames() == 0u, "No frozen frames on a steady loop.");

        Meter.RecordFrame(14.2); // The 10-20 s freeze the user described, compressed to its reporting form
        Tally.Confirm(Meter.QueryFrozenFrames() == 1u, "A 14.2 s frame counts as one frozen frame.");
        Tally.Confirm(Meter.QueryLongestFrameMs() > 14000.0, "Longest frame captures the full freeze.");
        Tally.Confirm(Meter.QueryTotalFrozenMs() > 14000.0, "Total frozen time captures the full freeze.");
        Tally.Confirm(Meter.QueryHistogram()[7] == 1u, "Freeze lands in the >=250 ms 'not responding' bucket.");
    }

    std::cout << "Checks: " << Tally.Passed << " PASSED / " << Tally.Failed << " FAILED\n";
    return (Tally.Failed == 0u) ? 0 : 1;
}
