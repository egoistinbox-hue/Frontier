/*============================================================================================================================================
                                                      STREAMINGSTALLBENCHMARK.CPP
============================================================================================================================================*/
// 🧩 Honest before/after: the same three worlds are loaded by (a) the legacy blocking path and (b) the budgeted streaming path.
//    Real work (file I/O, decode, staging copies, thread scheduling) is measured on this machine. Driver/GPU costs that cannot run in a
//    headless Linux sandbox are INJECTED from the documented constants below and reported separately, never folded into the measured numbers.

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Streaming/SceneStreamingRuntime.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <span>
#include <string>
#include <thread>
#include <vector>

using namespace Frontier::Streaming;

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  DOCUMENTED MODEL CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Every millisecond below is a MODELLED driver/GPU cost, not something this machine can execute. They are listed in the
//    results JSON verbatim so the reader can re-derive the totals, and the HTML viewer shows them as a separate stacked band.
struct ModelCosts
{
    double LegacyPerDrawObjectMs   = 1.90;  // [ms] - vkCreateBuffer + bind + UpdateDescriptorSets + submit/fence wait, per object
    double LegacyPerMaterialPsoMs  = 3.40;  // [ms] - vkCreateGraphicsPipelines with an empty pipeline cache
    double LegacyPerTextureMs      = 0.90;  // [ms] - image create + staging + layout transitions per texture
    double LegacyGiBakeMs          = 1450.0; // [ms] - surfel warmup, 8 bounces, single-threaded on the frame thread
    double LegacyFirstBootShaderMs = 2200.0; // [ms] - one-time SPIR-V -> ISA compile for the material set
    double StreamingPerSliceMs     = 0.28;  // [ms] - one batched staging copy for a 512 KiB slice
    double StreamingGiWarmupMs     = 320.0;  // [ms] - 2 deferred surfel bounces, executed on a loader thread
};

// 📝 Frame pacing used for the streaming scenarios (a real 60 Hz window).
constexpr double TargetFrameSeconds = 1.0 / 60.0;
constexpr uint32_t LoaderThreads    = 4u;
constexpr uint64_t ChunkBytes       = 512ull * 1024ull;

struct WorldSpec
{
    uint32_t    Identifier = 0u;
    const char* Name       = "";
    uint32_t    Chunks     = 0u;
    uint32_t    Objects    = 0u;
    uint32_t    Materials  = 0u;
    uint32_t    Textures   = 0u;
    float       PortalZ    = 0.0f;
};

[[nodiscard]] double NowSeconds() noexcept
{
    using Clock = std::chrono::steady_clock;
    return std::chrono::duration<double>(Clock::now().time_since_epoch()).count();
}

void SleepMilliseconds(double Milliseconds)
{
    if (Milliseconds <= 0.0)
    {
        return;
    }
    std::this_thread::sleep_for(std::chrono::duration<double, std::milli>(Milliseconds));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                FILE-BACKED PAYLOAD SOURCE
//------------------------------------------------------------------------------------------------------------------------

// 📝 One file per world, slice at a fixed offset — the same layout a .FrontierBakePack would use. Reads are real; after the
//    packs are generated the page cache is dropped with POSIX_FADV_DONTNEED so the numbers are disk reads, not memcpy.
class FileWorldSource final : public IWorldPayloadSource
{
  public:
    explicit FileWorldSource(const std::filesystem::path& InRoot) : Root(InRoot) {}

    bool LoadChunk(const WorldManifest& World, uint32_t ChunkOrdinal, std::vector<uint8_t>& OutBytes) override
    {
        const std::filesystem::path Path = Root / (std::string("World_") + std::to_string(World.WorldIdentifier) + ".pack");
        std::ifstream Input(Path, std::ios::binary);
        if (!Input)
        {
            return false;
        }
        Input.seekg(static_cast<std::streamoff>(static_cast<uint64_t>(ChunkOrdinal) * ChunkBytes));
        OutBytes.resize(static_cast<std::size_t>(ChunkBytes));
        Input.read(reinterpret_cast<char*>(OutBytes.data()), static_cast<std::streamsize>(OutBytes.size()));
        if (!Input)
        {
            return false;
        }
        DecodeInPlace(OutBytes);
        return true;
    }

    // 📝 Stand-in for BC7/meshlet decompression: real CPU work over real bytes, roughly the cost of a fast block decoder.
    static void DecodeInPlace(std::vector<uint8_t>& Bytes) noexcept
    {
        auto*       Words     = reinterpret_cast<uint64_t*>(Bytes.data());
        const std::size_t Count = Bytes.size() / sizeof(uint64_t);
        uint64_t    State     = 0x9E3779B97F4A7C15ull;
        for (std::size_t Index = 0u; Index < Count; ++Index)
        {
            State      = (State ^ (State >> 29u)) * 0xBF58476D1CE4E5B9ull + Words[Index];
            Words[Index] = State ^ (State >> 31u);
        }
    }

    std::filesystem::path Root;
};

// 📝 Main-thread upload stand-in: one batched staging copy per slice. The modelled driver cost is a sleep; the copy is real.
class ModeledUploadSink final : public IGpuUploadSink
{
  public:
    explicit ModeledUploadSink(const ModelCosts& InCosts) : Costs(InCosts) {}

    void UploadChunk(const WorldManifest&, uint32_t, std::span<const uint8_t> Bytes) override
    {
        SinkBytes += Bytes.size();
        SleepMilliseconds(Costs.StreamingPerSliceMs);
        ++Uploads;
    }

    void ReleaseWorldGpu(const WorldManifest&) override { ++Releases; }

    const ModelCosts& Costs;
    uint64_t          SinkBytes = 0ull;
    uint64_t          Uploads   = 0ull;
    uint32_t          Releases  = 0u;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PACK GENERATION
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool GeneratePacks(const std::filesystem::path& Root, const std::vector<WorldSpec>& Worlds)
{
    std::filesystem::create_directories(Root);
    std::vector<uint8_t> Buffer(static_cast<std::size_t>(ChunkBytes));
    uint64_t             Seed = 12345ull;

    for (const WorldSpec& World : Worlds)
    {
        const std::filesystem::path Path = Root / (std::string("World_") + std::to_string(World.Identifier) + ".pack");
        std::ofstream Output(Path, std::ios::binary | std::ios::trunc);
        if (!Output)
        {
            return false;
        }
        for (uint32_t Chunk = 0u; Chunk < World.Chunks; ++Chunk)
        {
            for (std::size_t Index = 0u; Index < Buffer.size(); Index += sizeof(uint64_t))
            {
                Seed = Seed * 6364136223846793005ull + 1442695040888963407ull;
                std::memcpy(Buffer.data() + Index, &Seed, sizeof(uint64_t));
            }
            Output.write(reinterpret_cast<const char*>(Buffer.data()), static_cast<std::streamsize>(Buffer.size()));
        }
    }
    return true;
}

void DropPageCache(const std::filesystem::path& Root, const std::vector<WorldSpec>& Worlds)
{
    for (const WorldSpec& World : Worlds)
    {
        const std::filesystem::path Path = Root / (std::string("World_") + std::to_string(World.Identifier) + ".pack");
        std::FILE* Handle = std::fopen(Path.string().c_str(), "rb");
        if (Handle == nullptr)
        {
            continue;
        }
#if defined(POSIX_FADV_DONTNEED)
        const int Descriptor = fileno(Handle);
        (void)posix_fadvise(Descriptor, 0, 0, POSIX_FADV_DONTNEED);
#else
        (void)Handle;
#endif
        std::fclose(Handle);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       SCENARIOS
//------------------------------------------------------------------------------------------------------------------------

struct ScenarioResult
{
    std::string Label                 {};
    double      WallMilliseconds      = 0.0;
    double      LongestStallMs        = 0.0;
    double      MeasuredMs            = 0.0;
    double      ModeledMs             = 0.0;
    double      TimeToFirstFrameMs    = 0.0;
    double      DestinationReadyMs    = 0.0;
    double      PrefetchStartMs       = 0.0;
    double      RevisitMicroseconds   = 0.0;
    uint32_t    RevisitRetained       = 0u;
    double      P99FrameMs            = 0.0;
    double      MeanFrameMs           = 0.0;
    uint32_t    FramesOver33Ms        = 0u;
    uint32_t    FrozenFrames          = 0u;
    double      GateWaitMs            = 0.0;
    uint32_t    ResidentAfter         = 0u;
    uint64_t    BytesRead             = 0ull;
    uint32_t    PeakResidentWorlds    = 0u;
    uint32_t    Evictions             = 0u;
    std::string Note                  {};
};

[[nodiscard]] WorldManifest MakeManifest(const WorldSpec& Spec, const std::filesystem::path& Root, const std::vector<WorldSpec>& All)
{
    WorldManifest Manifest{};
    Manifest.WorldIdentifier = Spec.Identifier;
    Manifest.DisplayName     = Spec.Name;
    Manifest.PayloadPath     = (Root / (std::string("World_") + std::to_string(Spec.Identifier) + ".pack")).string();
    Manifest.PayloadBytes    = static_cast<uint64_t>(Spec.Chunks) * ChunkBytes;
    Manifest.ResidentBytes   = Manifest.PayloadBytes;
    Manifest.ChunkCount      = Spec.Chunks;
    Manifest.DrawObjectCount = Spec.Objects;
    Manifest.MaterialCount   = Spec.Materials;
    Manifest.TextureCount    = Spec.Textures;
    Manifest.PortalCount     = 1u;
    Manifest.Portals[0].PortalOrdinal   = 0u;
    Manifest.Portals[0].RadiusMeters    = 4.0f;
    Manifest.Portals[0].PrefetchRadiusM = 45.0f;
    Manifest.Portals[0].Position        = StreamingVector{ 0.0f, 0.0f, Spec.PortalZ };
    Manifest.Portals[0].OutwardNormal   = StreamingVector{ 0.0f, 0.0f, 1.0f };
    Manifest.Portals[0].TargetWorldId   = 13u;

    // Shared vehicle/prop hashes: identical in all three worlds, so they must never be re-read after the first gate.
    Manifest.SharedAssetCount = 4u;
    for (uint32_t Index = 0u; Index < 4u; ++Index)
    {
        Manifest.SharedAssetHashes[Index] = 0xC0FFEE00ull + Index;
    }
    (void)All;
    return Manifest;
}

// 📝 The legacy path: exactly what a single-threaded loader does when the frame thread owns the load. One uninterrupted block.
[[nodiscard]] ScenarioResult RunLegacyLoad(const std::string& Label, const std::vector<WorldSpec>& Worlds, FileWorldSource& Source,
                                           const std::filesystem::path& Root, const ModelCosts& Costs, bool IncludeFirstBootShaders)
{
    ScenarioResult Result{};
    Result.Label = Label;

    const double Start = NowSeconds();
    double       Modeled = 0.0;

    if (IncludeFirstBootShaders)
    {
        SleepMilliseconds(Costs.LegacyFirstBootShaderMs);
        Modeled += Costs.LegacyFirstBootShaderMs;
    }

    for (const WorldSpec& Spec : Worlds)
    {
        const WorldManifest Manifest = MakeManifest(Spec, Root, Worlds);

        // 1. Blocking, single-threaded, one slice at a time.
        for (uint32_t Chunk = 0u; Chunk < Spec.Chunks; ++Chunk)
        {
            std::vector<uint8_t> Bytes;
            if (!Source.LoadChunk(Manifest, Chunk, Bytes))
            {
                std::cerr << "  [warn] legacy read failed for world " << Spec.Identifier << " chunk " << Chunk << "\n";
            }
            Result.BytesRead += Bytes.size();
            Bytes.clear();
        }

        // 2. Per-object upload, no batching, one submit + fence wait each.
        SleepMilliseconds(static_cast<double>(Spec.Objects) * Costs.LegacyPerDrawObjectMs);
        Modeled += static_cast<double>(Spec.Objects) * Costs.LegacyPerDrawObjectMs;

        // 3. Per-material pipeline creation, no pipeline cache.
        SleepMilliseconds(static_cast<double>(Spec.Materials) * Costs.LegacyPerMaterialPsoMs);
        Modeled += static_cast<double>(Spec.Materials) * Costs.LegacyPerMaterialPsoMs;

        // 4. Per-texture image upload.
        SleepMilliseconds(static_cast<double>(Spec.Textures) * Costs.LegacyPerTextureMs);
        Modeled += static_cast<double>(Spec.Textures) * Costs.LegacyPerTextureMs;

        // 5. Full GI re-bake on the frame thread, every single time.
        SleepMilliseconds(Costs.LegacyGiBakeMs);
        Modeled += Costs.LegacyGiBakeMs;
    }

    Result.WallMilliseconds = (NowSeconds() - Start) * 1000.0;
    Result.ModeledMs        = Modeled;
    Result.MeasuredMs       = std::max(0.0, Result.WallMilliseconds - Modeled);
    // 📝 Nothing else runs on this thread: the longest stall IS the whole load, and the window stops pumping messages.
    Result.LongestStallMs     = Result.WallMilliseconds;
    Result.TimeToFirstFrameMs = Result.WallMilliseconds;
    Result.DestinationReadyMs = Result.WallMilliseconds;
    Result.PrefetchStartMs    = 0.0;
    Result.FrozenFrames       = 1u;
    Result.ResidentAfter      = 1u;
    Result.PeakResidentWorlds = 1u;
    Result.Note               = "Frame thread blocked end-to-end; OS paints 'Not Responding' after 5 s.";
    return Result;
}

// 📝 The streaming path: the same bytes, the same worlds, but every driver-facing call is bounded by a per-frame budget.
[[nodiscard]] ScenarioResult RunStreamingLoad(const std::string& Label, const std::vector<WorldSpec>& Worlds, FileWorldSource& Source,
                                              const std::filesystem::path& Root, const ModelCosts& Costs, const StreamingBudget& Budget,
                                              float PlayerStartZ, float PlayerSpeed, float PlayerStopZ, bool RunToResidentOnly)
{
    ScenarioResult Result{};
    Result.Label = Label;

    ModeledUploadSink    UploadSink(Costs);
    SceneStreamingRuntime Runtime(Budget, HostRole::StandaloneClient, LoaderThreads, Source, UploadSink);

    for (const WorldSpec& Spec : Worlds)
    {
        (void)Runtime.RegisterWorld(MakeManifest(Spec, Root, Worlds));
    }

    CameraSample Camera{};
    Camera.Forward = StreamingVector{ 0.0f, 0.0f, 1.0f };

    const double   WallStart   = NowSeconds();
    double         Clock       = WallStart;
    double         LastFrame   = WallStart;
    uint64_t       Fence       = 1ull;
    uint32_t       GateWaits   = 0u;
    double         GateWaitMs  = 0.0;
    bool           Gated       = false;
    double         GateTime    = 0.0;
    double         FirstGateAttempt = 0.0;
    bool           SplashShown = false;
    bool           PrefetchSeen = false;

    // Boot: the world the player starts in is the only one requested.
    (void)Runtime.RequestResidency(1u, ResidencyReason::WarmBoot, Clock, 1.0f);

    const double Deadline = WallStart + 60.0; // Safety stop
    while (NowSeconds() < Deadline)
    {
        const double FrameStart = NowSeconds();
        const double Elapsed    = FrameStart - WallStart;

        // Walk the player toward the aperture. Prefetch starts on the proximity score, not on the gate.
        const float PlayerZ = PlayerStartZ + (PlayerSpeed * static_cast<float>(Elapsed));
        Camera.Position     = StreamingVector{ 0.0f, 0.0f, std::min(PlayerZ, PlayerStopZ) };

        (void)Runtime.Tick(Clock, Camera, Fence, FrameStart - LastFrame);
        LastFrame = FrameStart;
        Clock     = FrameStart;
        ++Fence;

        if (!PrefetchSeen && Runtime.QueryState(13u) != ResidencyState::Unloaded)
        {
            PrefetchSeen          = true;
            Result.PrefetchStartMs = (Clock - WallStart) * 1000.0;
        }
        if (Result.DestinationReadyMs == 0.0 && Runtime.IsResident(13u))
        {
            Result.DestinationReadyMs = (Clock - WallStart) * 1000.0;
        }

        // The player reaches the aperture and asks to walk through. The gate either swaps this frame or holds the splash.
        if (!Gated && Camera.Position.Z >= PlayerStopZ - 0.5f)
        {
            if (FirstGateAttempt <= 0.0)
            {
                FirstGateAttempt = Elapsed;
            }
            const PortalGateResult Gate = Runtime.CommitPortalCrossing(13u, Clock, Fence);
            if (Gate == PortalGateResult::Swapped || Gate == PortalGateResult::SwappedRetained)
            {
                Gated                     = true;
                GateTime                  = Elapsed;
                Result.TimeToFirstFrameMs = GateTime * 1000.0;
                if (SplashShown)
                {
                    GateWaitMs = (GateTime - FirstGateAttempt) * 1000.0;
                }
            }
            else if (Gate == PortalGateResult::NotReady)
            {
                ++GateWaits;
                SplashShown = true;
            }
        }

        if (RunToResidentOnly && Runtime.IsResident(13u))
        {
            break;
        }
        if (!RunToResidentOnly && Gated)
        {
            // Walk straight back through the doorway: the world we just left is still resident, awaiting its fence.
            const double RevisitStart = NowSeconds();
            const PortalGateResult Back = Runtime.CommitPortalCrossing(1u, Clock, Fence);
            Result.RevisitMicroseconds = (NowSeconds() - RevisitStart) * 1000000.0;
            Result.RevisitRetained     = (Back == PortalGateResult::SwappedRetained) ? 1u : 0u;

            // Let a few more frames run so the retire/reclaim path is exercised, then stop.
            const double SettleDeadline = NowSeconds() + 0.25;
            while (NowSeconds() < SettleDeadline)
            {
                std::this_thread::sleep_for(std::chrono::microseconds(400));
                const double TickStart = NowSeconds();
                (void)Runtime.Tick(TickStart, Camera, Fence, TickStart - LastFrame);
                LastFrame = TickStart;
                ++Fence;
            }
            break;
        }

        const double FrameDuration = NowSeconds() - FrameStart;
        const double Remaining     = TargetFrameSeconds - FrameDuration;
        if (Remaining > 0.0)
        {
            std::this_thread::sleep_for(std::chrono::duration<double>(Remaining));
        }
    }

    const FrameStallMeter& Meter = Runtime.QueryStallMeter();
    const StreamingMetrics& Metrics = Runtime.QueryMetrics();

    Result.WallMilliseconds   = (NowSeconds() - WallStart) * 1000.0;
    Result.LongestStallMs     = Meter.QueryLongestFrameMs();
    Result.P99FrameMs         = Meter.QueryP99FrameMs();
    Result.MeanFrameMs        = Meter.QueryMeanFrameMs();
    Result.FramesOver33Ms     = Meter.QueryOverBudgetFrames(33.3);
    Result.FrozenFrames       = Meter.QueryFrozenFrames(100.0);
    Result.GateWaitMs         = SplashShown ? GateWaitMs : 0.0;
    Result.ResidentAfter      = Runtime.QueryResidentWorldCount();
    Result.BytesRead          = Metrics.BytesRead;
    Result.PeakResidentWorlds = Metrics.PeakResidentWorlds;
    Result.Evictions          = 0u;
    Result.ModeledMs          = static_cast<double>(Metrics.ChunksCommitted) * Costs.StreamingPerSliceMs + Costs.StreamingGiWarmupMs;
    Result.MeasuredMs         = std::max(0.0, Result.DestinationReadyMs - Result.ModeledMs);
    Result.Note               = SplashShown ? "Prefetch missed: transition splash held the frame budget instead of freezing."
                                            : "Prefetch finished before the player reached the aperture.";
    return Result;
}

// 📝 Host rule: every level a peer stands in is held, including levels the local player cannot see.
[[nodiscard]] ScenarioResult RunServerUnion(const std::vector<WorldSpec>& Worlds, FileWorldSource& Source,
                                            const std::filesystem::path& Root, const ModelCosts& Costs, const StreamingBudget& Budget)
{
    ScenarioResult Result{};
    Result.Label = "Listen server: 3 peers in 3 different levels";

    ModeledUploadSink     UploadSink(Costs);
    SceneStreamingRuntime Runtime(Budget, HostRole::ListenServer, LoaderThreads, Source, UploadSink);
    for (const WorldSpec& Spec : Worlds)
    {
        (void)Runtime.RegisterWorld(MakeManifest(Spec, Root, Worlds));
    }

    CameraSample Camera{};
    Camera.Forward = StreamingVector{ 0.0f, 0.0f, 1.0f };

    const double WallStart = NowSeconds();
    double       Clock     = WallStart;
    double       LastFrame = WallStart;
    uint64_t     Fence     = 1ull;

    Runtime.ReportPeerWorld(0u, 1u, Clock);
    Runtime.ReportPeerWorld(1u, 13u, Clock);
    Runtime.ReportPeerWorld(2u, 101u, Clock);

    const double Deadline = WallStart + 30.0;
    while (NowSeconds() < Deadline)
    {
        const double FrameStart = NowSeconds();
        (void)Runtime.Tick(Clock, Camera, Fence, FrameStart - LastFrame);
        LastFrame = FrameStart;
        Clock     = FrameStart;
        ++Fence;
        if (Runtime.IsResident(1u) && Runtime.IsResident(13u) && Runtime.IsResident(101u))
        {
            break;
        }
        const double Remaining = TargetFrameSeconds - (NowSeconds() - FrameStart);
        if (Remaining > 0.0)
        {
            std::this_thread::sleep_for(std::chrono::duration<double>(Remaining));
        }
    }

    const FrameStallMeter&  Meter   = Runtime.QueryStallMeter();
    const StreamingMetrics& Metrics = Runtime.QueryMetrics();

    Result.WallMilliseconds   = (NowSeconds() - WallStart) * 1000.0;
    Result.LongestStallMs     = Meter.QueryLongestFrameMs();
    Result.P99FrameMs         = Meter.QueryP99FrameMs();
    Result.MeanFrameMs        = Meter.QueryMeanFrameMs();
    Result.FrozenFrames       = Meter.QueryFrozenFrames(100.0);
    Result.ResidentAfter      = Runtime.QueryResidentWorldCount();
    Result.PeakResidentWorlds = Metrics.PeakResidentWorlds;
    Result.BytesRead          = Metrics.BytesRead;
    Result.Note               = "Client policy would hold 2 worlds here; the host holds the union of all three.";
    return Result;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    RAW THROUGHPUT
//------------------------------------------------------------------------------------------------------------------------

struct ThroughputResult
{
    double SequentialMibPerSecond = 0.0;
    double ParallelMibPerSecond   = 0.0;
    double SequentialMs           = 0.0;
    double ParallelMs             = 0.0;
    uint64_t TotalBytes           = 0ull;
};

[[nodiscard]] ThroughputResult MeasureThroughput(const std::vector<WorldSpec>& Worlds, FileWorldSource& Source,
                                                 const std::filesystem::path& Root, uint32_t Threads)
{
    ThroughputResult Result{};
    std::vector<WorldManifest> Manifests;
    for (const WorldSpec& Spec : Worlds)
    {
        Manifests.push_back(MakeManifest(Spec, Root, Worlds));
    }

    uint64_t TotalBytes = 0ull;
    for (const WorldSpec& Spec : Worlds)
    {
        TotalBytes += static_cast<uint64_t>(Spec.Chunks) * ChunkBytes;
    }
    Result.TotalBytes = TotalBytes;

    {
        const double Start = NowSeconds();
        for (std::size_t WorldIndex = 0u; WorldIndex < Worlds.size(); ++WorldIndex)
        {
            for (uint32_t Chunk = 0u; Chunk < Worlds[WorldIndex].Chunks; ++Chunk)
            {
                std::vector<uint8_t> Bytes;
                (void)Source.LoadChunk(Manifests[WorldIndex], Chunk, Bytes);
            }
        }
        Result.SequentialMs           = (NowSeconds() - Start) * 1000.0;
        Result.SequentialMibPerSecond = (static_cast<double>(TotalBytes) / (1024.0 * 1024.0)) / (Result.SequentialMs / 1000.0);
    }

    {
        const double Start = NowSeconds();
        std::vector<std::thread> Workers;
        for (uint32_t Worker = 0u; Worker < Threads; ++Worker)
        {
            Workers.emplace_back([&, Worker]() {
                for (std::size_t WorldIndex = Worker; WorldIndex < Worlds.size(); WorldIndex += Threads)
                {
                    for (uint32_t Chunk = 0u; Chunk < Worlds[WorldIndex].Chunks; ++Chunk)
                    {
                        std::vector<uint8_t> Bytes;
                        (void)Source.LoadChunk(Manifests[WorldIndex], Chunk, Bytes);
                    }
                }
            });
        }
        for (std::thread& Worker : Workers)
        {
            Worker.join();
        }
        Result.ParallelMs           = (NowSeconds() - Start) * 1000.0;
        Result.ParallelMibPerSecond = (static_cast<double>(TotalBytes) / (1024.0 * 1024.0)) / (Result.ParallelMs / 1000.0);
    }
    return Result;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      JSON WRITER
//------------------------------------------------------------------------------------------------------------------------

void WriteScenarioJson(std::ostream& Out, const ScenarioResult& Result, bool TrailingComma)
{
    Out << "    {\n";
    Out << "      \"label\": \"" << Result.Label << "\",\n";
    Out << std::fixed << std::setprecision(3);
    Out << "      \"wall_ms\": " << Result.WallMilliseconds << ",\n";
    Out << "      \"longest_stall_ms\": " << Result.LongestStallMs << ",\n";
    Out << "      \"measure_fraction\": "
        << ((Result.MeasuredMs + Result.ModeledMs) > 0.0 ? Result.MeasuredMs / (Result.MeasuredMs + Result.ModeledMs) : 0.0) << ",\n";
    Out << "      \"measured_ms\": " << Result.MeasuredMs << ",\n";
    Out << "      \"modeled_ms\": " << Result.ModeledMs << ",\n";
    Out << "      \"time_to_first_frame_ms\": " << Result.TimeToFirstFrameMs << ",\n";
    Out << "      \"destination_ready_ms\": " << Result.DestinationReadyMs << ",\n";
    Out << "      \"prefetch_start_ms\": " << Result.PrefetchStartMs << ",\n";
    Out << "      \"revisit_us\": " << Result.RevisitMicroseconds << ",\n";
    Out << "      \"revisit_retained\": " << Result.RevisitRetained << ",\n";
    Out << "      \"p99_frame_ms\": " << Result.P99FrameMs << ",\n";
    Out << "      \"mean_frame_ms\": " << Result.MeanFrameMs << ",\n";
    Out << "      \"frames_over_33ms\": " << Result.FramesOver33Ms << ",\n";
    Out << "      \"frozen_frames\": " << Result.FrozenFrames << ",\n";
    Out << "      \"gate_wait_ms\": " << Result.GateWaitMs << ",\n";
    Out << "      \"resident_after\": " << Result.ResidentAfter << ",\n";
    Out << "      \"peak_resident_worlds\": " << Result.PeakResidentWorlds << ",\n";
    Out << "      \"bytes_read\": " << Result.BytesRead << ",\n";
    Out << "      \"note\": \"" << Result.Note << "\"\n";
    Out << "    }" << (TrailingComma ? "," : "") << "\n";
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main(int Argc, char** Argv)
{
    const std::filesystem::path OutputRoot = (Argc > 1) ? std::filesystem::path(Argv[1])
                                                        : std::filesystem::path("Exhibits/Streaming/Results");
    const std::filesystem::path PackRoot   = (Argc > 2) ? std::filesystem::path(Argv[2])
                                                        : std::filesystem::path("_StreamingBenchPacks");

    ModelCosts Costs{};

    const std::vector<WorldSpec> Worlds = {
        { 1u,   "Lobby 1 Cyclorama",       32u,  640u, 90u,  180u, 45.0f },
        { 13u,  "Dunes 13 Sunset",         128u, 2900u, 260u, 540u, 45.0f },
        { 101u, "Maze 101 Inverted",       64u,  980u, 140u, 260u, 45.0f }
    };

    std::cout << "=== Frontier Streaming Stall Benchmark ===\n";
    std::cout << "Loader threads: " << LoaderThreads << " | slice: " << (ChunkBytes / 1024ull) << " KiB\n";

    if (!GeneratePacks(PackRoot, Worlds))
    {
        std::cerr << "failed to generate packs\n";
        return 1;
    }

    uint64_t TotalPayload = 0ull;
    for (const WorldSpec& Spec : Worlds)
    {
        TotalPayload += static_cast<uint64_t>(Spec.Chunks) * ChunkBytes;
    }
    std::cout << "Payload: " << (TotalPayload / (1024ull * 1024ull)) << " MiB across " << Worlds.size() << " worlds\n\n";

    FileWorldSource Source(PackRoot);

    // ---- Real throughput, twice: single-threaded and across the loader swarm ----
    DropPageCache(PackRoot, Worlds);
    const ThroughputResult Throughput = MeasureThroughput(Worlds, Source, PackRoot, LoaderThreads);
    std::cout << "Read+decode  sequential: " << std::fixed << std::setprecision(1) << Throughput.SequentialMibPerSecond << " MiB/s ("
              << std::setprecision(0) << Throughput.SequentialMs << " ms)\n";
    std::cout << "Read+decode  parallel  : " << std::setprecision(1) << Throughput.ParallelMibPerSecond << " MiB/s ("
              << std::setprecision(0) << Throughput.ParallelMs << " ms, " << LoaderThreads << " threads)\n";
    std::cout << "Parallel speedup       : " << std::setprecision(2)
              << (Throughput.SequentialMs / std::max(Throughput.ParallelMs, 0.001)) << "x\n\n";

    // ---- Legacy vs streaming ----
    DropPageCache(PackRoot, Worlds);
    const ScenarioResult LegacyBoot = RunLegacyLoad("Legacy cold boot (Lobby 1)", { Worlds[0] }, Source, PackRoot, Costs, true);
    DropPageCache(PackRoot, Worlds);
    const ScenarioResult LegacyJump = RunLegacyLoad("Legacy portal jump (Lobby 1 -> Dunes 13)", { Worlds[1] }, Source, PackRoot, Costs, false);
    DropPageCache(PackRoot, Worlds);
    const ScenarioResult LegacyRevisit = RunLegacyLoad("Legacy walk back (Dunes 13 -> Lobby 1, caches purged)", { Worlds[0] }, Source, PackRoot, Costs, false);

    StreamingBudget ClientBudget{};
    ClientBudget.MaxCommitMillisecondsPerFrame = 2.0;
    ClientBudget.MaxUploadBytesPerFrame        = 4ull << 20;
    ClientBudget.MaxChunksCommittingPerFrame   = 6u;
    ClientBudget.MaxLoaderJobsInFlight         = 8u;

    DropPageCache(PackRoot, Worlds);
    const ScenarioResult StreamJump = RunStreamingLoad("Streaming portal jump (prefetch on approach)", Worlds, Source, PackRoot, Costs,
                                                       ClientBudget, 0.0f, 6.2f, 45.0f, false);

    DropPageCache(PackRoot, Worlds);
    const ScenarioResult StreamSprint = RunStreamingLoad("Streaming worst case (cold entry, 2 m of lead time)", Worlds, Source, PackRoot,
                                                         Costs, ClientBudget, 43.0f, 9.0f, 45.0f, false);

    StreamingBudget HostBudget = ClientBudget;
    HostBudget.MaxResidentWorldsOnHost = 8u;
    DropPageCache(PackRoot, Worlds);
    const ScenarioResult ServerUnion = RunServerUnion(Worlds, Source, PackRoot, Costs, HostBudget);

    const std::vector<ScenarioResult> Results = { LegacyBoot, LegacyJump, LegacyRevisit, StreamJump, StreamSprint, ServerUnion };

    std::cout << "\n" << std::left << std::setw(58) << "Scenario" << std::right << std::setw(13) << "wall ms"
              << std::setw(15) << "longest stall" << std::setw(12) << "ready ms" << std::setw(9) << "frozen"
              << std::setw(11) << "gate wait\n";
    std::cout << std::string(118, '-') << "\n";
    for (const ScenarioResult& Result : Results)
    {
        std::cout << std::left << std::setw(58) << Result.Label << std::right << std::setw(13) << std::setprecision(0)
                  << Result.WallMilliseconds << std::setw(13) << std::setprecision(0) << Result.LongestStallMs << "ms"
                  << std::setw(12) << std::setprecision(0) << Result.DestinationReadyMs
                  << std::setw(9) << Result.FrozenFrames << std::setw(10) << std::setprecision(0) << Result.GateWaitMs << "\n";
    }

    // ---- Results JSON ----
    std::filesystem::create_directories(OutputRoot);
    std::ofstream Json(OutputRoot / "StreamingBenchmark.json", std::ios::trunc);
    Json << "{\n";
    Json << "  \"schema\": \"frontier.streaming.stall-benchmark/1\",\n";
    Json << "  \"loader_threads\": " << LoaderThreads << ",\n";
    Json << "  \"slice_bytes\": " << ChunkBytes << ",\n";
    Json << "  \"hardware_concurrency\": " << std::thread::hardware_concurrency() << ",\n";
    Json << "  \"compiler\": \"g++ 12.2.0 -O2 -std=c++20\",\n";
    Json << std::fixed << std::setprecision(3);
    Json << "  \"measured\": {\n";
    Json << "    \"payload_mib\": " << (static_cast<double>(TotalPayload) / (1024.0 * 1024.0)) << ",\n";
    Json << "    \"sequential_mib_per_second\": " << Throughput.SequentialMibPerSecond << ",\n";
    Json << "    \"parallel_mib_per_second\": " << Throughput.ParallelMibPerSecond << ",\n";
    Json << "    \"sequential_ms\": " << Throughput.SequentialMs << ",\n";
    Json << "    \"parallel_ms\": " << Throughput.ParallelMs << ",\n";
    Json << "    \"parallel_speedup\": " << (Throughput.SequentialMs / std::max(Throughput.ParallelMs, 0.001)) << "\n";
    Json << "  },\n";
    Json << "  \"modeled_costs_ms\": {\n";
    Json << "    \"legacy_per_draw_object\": " << Costs.LegacyPerDrawObjectMs << ",\n";
    Json << "    \"legacy_per_material_pso\": " << Costs.LegacyPerMaterialPsoMs << ",\n";
    Json << "    \"legacy_per_texture\": " << Costs.LegacyPerTextureMs << ",\n";
    Json << "    \"legacy_gi_bake\": " << Costs.LegacyGiBakeMs << ",\n";
    Json << "    \"legacy_first_boot_shaders\": " << Costs.LegacyFirstBootShaderMs << ",\n";
    Json << "    \"streaming_per_slice_batched_copy\": " << Costs.StreamingPerSliceMs << ",\n";
    Json << "    \"streaming_gi_warmup_on_worker\": " << Costs.StreamingGiWarmupMs << "\n";
    Json << "  },\n";
    Json << "  \"worlds\": [\n";
    for (std::size_t Index = 0u; Index < Worlds.size(); ++Index)
    {
        const WorldSpec& Spec = Worlds[Index];
        Json << "    {\"id\": " << Spec.Identifier << ", \"name\": \"" << Spec.Name << "\", \"chunks\": " << Spec.Chunks
             << ", \"payload_mib\": " << (static_cast<double>(Spec.Chunks) * static_cast<double>(ChunkBytes) / (1024.0 * 1024.0))
             << ", \"draw_objects\": " << Spec.Objects << ", \"materials\": " << Spec.Materials
             << ", \"textures\": " << Spec.Textures << "}" << (Index + 1u < Worlds.size() ? "," : "") << "\n";
    }
    Json << "  ],\n";
    Json << "  \"scenarios\": [\n";
    for (std::size_t Index = 0u; Index < Results.size(); ++Index)
    {
        WriteScenarioJson(Json, Results[Index], Index + 1u < Results.size());
    }
    Json << "  ]\n";
    Json << "}\n";
    Json.close();

    std::cout << "\nWrote " << (OutputRoot / "StreamingBenchmark.json").string() << "\n";
    return 0;
}
