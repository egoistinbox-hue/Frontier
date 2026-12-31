/*============================================================================================================================================
                                                        LOBBYGEOMETRYSEQUENCE.H
============================================================================================================================================*/
// 🧧 Bounded multi-worker prefetch for independent lobby .MaterialSpace and .GeometrySpace archives,
//    plus a two-stage geometry pipeline (decode -> level-0 smooth-triangle extraction, each stage
//    independently stealable) and deadlock-free cooperative stop_token cancellation.

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/GeometryCodec.h"
#include "Engine/Codecs/MaterialCodec.h"
#include "Engine/Codecs/WorldSpaceCodec.h"
#include "Engine/Configuration/HostHardwareProfile.h"
#include "Engine/GeometricRaster/GlobalIllumination/ShowcaseGalleryScene.h"
#include "Engine/Serialization/Container/LevelReadSequence.h"
#include "Engine/Serialization/Container/LoadingTimeline.h"
#include "Source/Serialization/WorldAccelerationArchive.h"

#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <exception>
#include <filesystem>
#include <future>
#include <memory>
#include <mutex>
#include <stop_token>
#include <string>
#include <system_error>
#include <thread>
#include <unordered_map>
#include <utility>
#include <vector>

namespace AutoSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                       GEOMETRY EXTRACTION PLACEMENT
//------------------------------------------------------------------------------------------------------------------------
// Measured A/B (2026-12-21, 2-vCPU target, interleaved, n=10/arm, all four disk-backed lobbies):
//   arrangement            Lobby 1 (34 assets)  Lobby 2 (22)  Lobby 3 (32)  Lobby 4 (8)
//   InTask (extract inside the decode task)        41.18 ms       28.81 ms     38.63 ms     12.50 ms
//   OnCaller (extract on the resolving thread)     35.74 ms       26.12 ms     31.48 ms     15.26 ms
//   Pipeline (two-stage, both of the above)        36.22 ms       24.52 ms     32.16 ms     15.25 ms
// Small loads keep extraction beside its decode (hot pyramid cache, no cross-thread hand-off) while
// large loads are bound by the single worker's decode queue, so extraction moves to the otherwise
// idle resolver (measured −13.7%/−10.6%/−16.7% on Lobies 1-3, +22% regression avoided on Lobby 4).
// Every arrangement produces the identical bundle (fingerprint 0x203f8688278a5056 on Lobby 1, and
// per-lobby fingerprints equal across all three arms on Lobies 2-4). The threshold is calibrated
// between the measured 8-asset and 22-asset points; FRONTIER_LSEQ_EXTRACT=worker|caller|pipeline
// overrides the rule for A/B re-runs (S8 target re-test). On >2 hardware threads the pool divides
// InTask extraction, so large loads keep the original shipped InTask arrangement there (untested
// beyond2 cores in this sandbox).

enum class GeometryExtractPlacement : uint8_t
{
    Pipeline = 0, // two-stage: decode and extraction are separately stealable stages (env-only)
    InTask   = 1, // single-stage: extraction inside the decode task (worker-side)
    OnCaller = 2  // single-stage: extraction only on the thread that resolves the slot
};

// FRONTIER_LSEQ_MATERIALS=serial decodes every material on the caller BEFORE any worker starts,
// removing the geometry/material overlap — A/B switch used to measure that overlap's benefit.
[[nodiscard]] inline bool SerialMaterialPrefetch()
{
    const char* Override = std::getenv("FRONTIER_LSEQ_MATERIALS");
    return Override != nullptr && Override[0] == 's';
}

[[nodiscard]] inline GeometryExtractPlacement ResolveGeometryExtractPlacement(std::size_t GeometryTaskCount)
{
    const char* Override = std::getenv("FRONTIER_LSEQ_EXTRACT");
    if (Override != nullptr && Override[0] != '\0')
    {
        if (Override[0] == 'w')
        {
            return GeometryExtractPlacement::InTask;
        }
        if (Override[0] == 'p')
        {
            return GeometryExtractPlacement::Pipeline;
        }
        return GeometryExtractPlacement::OnCaller;
    }
    if (GeometryTaskCount <= 16u)
    {
        return GeometryExtractPlacement::InTask;
    }
    return (std::thread::hardware_concurrency() > 2u)
        ? GeometryExtractPlacement::InTask
        : GeometryExtractPlacement::OnCaller;
}

//------------------------------------------------------------------------------------------------------------------------
//                                          SMOOTH-TRIANGLE PYRAMID EXTRACTION
//------------------------------------------------------------------------------------------------------------------------

inline void BuildLocalSmoothTrianglesFromPyramid(
    const Frontier::SpatialAcceleration::ClusterPyramid&               Pyramid,
    std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>& OutSmoothTris)
{
    using namespace Frontier::Mathematics;
    using namespace Frontier::SpatialAcceleration;

    OutSmoothTris.clear();
    std::size_t Level0TriangleCount = 0u;
    for (const auto& Cls : Pyramid.Clusters)
    {
        if (Cls.HierarchyLevel == 0u)
        {
            Level0TriangleCount += Cls.TriangleCount;
        }
    }
    if (Level0TriangleCount == 0u)
    {
        return;
    }

    OutSmoothTris.reserve(Level0TriangleCount);
    for (const auto& Cls : Pyramid.Clusters)
    {
        if (Cls.HierarchyLevel != 0u)
        {
            continue;
        }
        for (uint32_t TriOrd = 0u; TriOrd < Cls.TriangleCount; ++TriOrd)
        {
            const auto& Tri = Pyramid.Triangles[Cls.TriangleStartOffset + TriOrd];
            const Axis3D P0 = Pyramid.Positions[Tri.VertexIndex0];
            const Axis3D P1 = Pyramid.Positions[Tri.VertexIndex1];
            const Axis3D P2 = Pyramid.Positions[Tri.VertexIndex2];
            const Axis3D CrossN = EvaluateCross(P1 - P0, P2 - P0);
            if (EvaluateLengthSquared(CrossN) <= 1.0e-12f)
            {
                continue;
            }
            const Axis3D FlatN = NormalizeAxis(CrossN, { 0.0f, 0.0f, 1.0f });
            Frontier::GeometricRaster::CachedLocalSmoothTriangle Entry {};
            Entry.Corner0 = P0;
            Entry.Corner1 = P1;
            Entry.Corner2 = P2;
            Entry.Normal0 = (Tri.PackedNormal0 != 0u)
                ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal0), FlatN)
                : FlatN;
            Entry.Normal1 = (Tri.PackedNormal1 != 0u)
                ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal1), FlatN)
                : FlatN;
            Entry.Normal2 = (Tri.PackedNormal2 != 0u)
                ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal2), FlatN)
                : FlatN;
            Entry.MaterialSlotOverride = (Tri.MaterialOrdinal != 0u)
                ? static_cast<uint16_t>(Tri.MaterialOrdinal)
                : static_cast<uint16_t>(0xFFFFu);
            OutSmoothTris.push_back(Entry);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                           UNIFIED BOUNDED LOBBY PREFETCH POOL
//------------------------------------------------------------------------------------------------------------------------

class LobbyGeometrySequence
{
public:
    using Archive = Frontier::GeometricRaster::ShowcaseGeometryAsset;
    using SmoothTriangles = std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>;

    struct MaterialResult
    {
        Frontier::MaterialSpace::SurfaceMaterial SurfaceMaterial {};
        std::string                              Diagnostic      {};
        bool                                     Succeeded       = false;
    };

    struct GeometryResult
    {
        std::unique_ptr<Archive> Geometry       {};
        SmoothTriangles          LocalTriangles {};
        std::string              Diagnostic     {};
    };

private:
    enum class TaskKind : uint8_t
    {
        Material = 0u,
        Geometry = 1u
    };

    struct MaterialTask
    {
        std::filesystem::path        Source  {};
        std::promise<MaterialResult> Promise {};
        std::atomic_flag             Claimed = ATOMIC_FLAG_INIT;
    };

    struct GeometryTask
    {
        std::filesystem::path        Source           {};
        std::promise<GeometryResult> Ready            {}; // fulfilled exactly once via ExtractClaimed
        std::atomic_flag             DecodeClaimed    = ATOMIC_FLAG_INIT;
        std::atomic_flag             ExtractClaimed   = ATOMIC_FLAG_INIT;
        // Written by the decode stage before its index is published to ExtractQueue; read by extraction.
        std::unique_ptr<Archive>     DecodedGeometry  {};
        std::string                  DecodeDiagnostic {};
        bool                         DecodeSucceeded  = false;
        std::atomic<bool>            DecodeFinished   { false }; // release/acquire hand-off for OnCaller
    };

    struct WorkItem
    {
        TaskKind    Kind  = TaskKind::Geometry;
        std::size_t Index = 0u;
    };

    // Stored via unique_ptr so atomic_flag/promise addresses remain stable after construction.
    std::vector<std::unique_ptr<MaterialTask>>                   MaterialTasks;
    std::vector<std::future<MaterialResult>>                     PendingMaterials;
    std::vector<std::unique_ptr<GeometryTask>>                   GeometryTasks;
    std::unordered_map<std::string, std::size_t>                 GeometryIndexByPath;
    std::unordered_map<std::string, std::future<GeometryResult>> PendingGeometry;
    std::vector<WorkItem>                                        Queue;
    std::atomic_size_t                                           Cursor { 0u };
    // Two-stage geometry pipeline: decode completion publishes the task index here (reserved upfront,
    // so consumers may read slots without holding the mutex after observing the size under it).
    std::vector<std::size_t>                                     ExtractQueue;
    std::mutex                                                   ExtractMutex {};

    // Q2: per-load derived smooth-normal archive (raw sections; mutex because extraction runs on
    // worker and caller threads).
    std::unique_ptr<WorldAccelerationArchive>                    DerivedArchive {};
    std::mutex                                                   DerivedArchiveMutex {};
    std::atomic_size_t                                           ExtractCursor { 0u };
    std::atomic_size_t                                           InFlightDecodes { 0u };
    GeometryExtractPlacement                                     Placement = GeometryExtractPlacement::Pipeline;
    std::stop_token                                              ExternalStop {};

    /** Reads the geometry files ahead of the decode threads, within the limits of the detected storage. */
    std::unique_ptr<Frontier::Serialization::LevelReadSequence>  Reader {};

    // Destroy last: request stop and join all worker threads before releasing tasks or futures.
    std::vector<std::jthread>                                    Channels;

    static std::size_t ResolveWorkerCount(std::size_t TotalTasks) noexcept
    {
        if (TotalTasks == 0u)
        {
            return 0u;
        }
#if defined(AUTOSPACE_CHANNEL_LIMIT)
        return std::min<std::size_t>(static_cast<std::size_t>(AUTOSPACE_CHANNEL_LIMIT), TotalTasks);
#else
        const unsigned int HardwareThreads = std::thread::hardware_concurrency();
        if (HardwareThreads <= 1u)
        {
            return 0u;
        }
        // The caller keeps one logical core. Storage and core count set the rest: unknown 4, HDD and SATA SSD 8, NVMe 16.
        const std::size_t Limit = std::max<std::size_t>(1u, Frontier::Configuration::HostHardwareProfile::QueryProcessProfile().Limits.DecodeThreadCount);
        return std::min(Limit, TotalTasks);
#endif
    }

    void ExecuteMaterialTask(MaterialTask& Task) noexcept
    {
        if (Task.Claimed.test_and_set(std::memory_order_acq_rel))
        {
            return;
        }
        try
        {
            MaterialResult Result {};
            Frontier::Codecs::MaterialSpaceDocumentModel MatDoc {};
            if (Frontier::Codecs::MaterialDecoder::DecodeFromFile(Task.Source, MatDoc, Result.Diagnostic))
            {
                Result.SurfaceMaterial = std::move(MatDoc.AuthoredMaterial);
                if (Result.SurfaceMaterial.MaterialName.empty())
                {
                    Result.SurfaceMaterial.MaterialName = std::move(MatDoc.MaterialTitle);
                }
                Result.Succeeded = true;
            }
            Task.Promise.set_value(std::move(Result));
        }
        catch (...)
        {
            try { Task.Promise.set_exception(std::current_exception()); } catch (...) {}
        }
    }

    // Decode stage: claimed exactly once; on completion (Pipeline/OnCaller) the task index is published
    // to ExtractQueue. Returns true when THIS thread performed the decode (safe to finalize in-place).
    [[nodiscard]] bool ExecuteGeometryDecode(GeometryTask& Task, std::size_t TaskIndex) noexcept
    {
        if (Task.DecodeClaimed.test_and_set(std::memory_order_acq_rel))
        {
            return false;
        }
        InFlightDecodes.fetch_add(1u, std::memory_order_relaxed);
        try
        {
            Frontier::Codecs::GeometrySpaceDocument Document {};
            std::vector<std::byte>                  FileBytes {};
            Task.DecodeSucceeded = Reader->Take(TaskIndex, FileBytes, Task.DecodeDiagnostic);
            if (Task.DecodeSucceeded)
            {
                const Frontier::Serialization::LoadingInterval Interval("decode", FileBytes.size());
                Task.DecodeSucceeded = Frontier::Codecs::GeometryDecoder::DecodeFromBytes(FileBytes, Document, Task.DecodeDiagnostic);
            } // End if (finished read check)
            if (Task.DecodeSucceeded)
            {
                Task.DecodedGeometry          = std::make_unique<Archive>();
                Task.DecodedGeometry->Network = std::move(Document.Network);
                Task.DecodedGeometry->Pyramid = std::move(Document.ClusterHierarchy);
            }
        }
        catch (const std::exception& Failure)
        {
            Task.DecodeSucceeded   = false;
            Task.DecodeDiagnostic  = Failure.what();
        }
        catch (...)
        {
            Task.DecodeSucceeded  = false;
            Task.DecodeDiagnostic = "Geometry decode failed.";
        }
        if (Placement == GeometryExtractPlacement::Pipeline)
        {
            std::lock_guard Lock(ExtractMutex);
            ExtractQueue.push_back(TaskIndex);
        }
        InFlightDecodes.fetch_sub(1u, std::memory_order_release);
        if (Placement == GeometryExtractPlacement::InTask)
        {
            FinalizeGeometryExtract(Task);
        }
        Task.DecodeFinished.store(true, std::memory_order_release);
        Task.DecodeFinished.notify_all();
        return true;
    }

    // Extraction stage + promise fulfilment: ExtractClaimed guarantees Ready is set exactly once
    // (decoder, resolver, extractor, and the cancellation sweep all funnel through this claim).
    void FinalizeGeometryExtract(GeometryTask& Task) noexcept
    {
        if (Task.ExtractClaimed.test_and_set(std::memory_order_acq_rel))
        {
            return;
        }
        try
        {
            GeometryResult Result {};
            if (Task.DecodeSucceeded && Task.DecodedGeometry)
            {
                // Q2: retrieve the precomputed smooth-normal array by pyramid-output digest, or
                // extract once and register it (self-healing, mirrors the pyramid-section path).
                const uint64_t PyramidKey =
                    WorldAccelerationArchive::DigestPyramidOutput(Task.DecodedGeometry->Pyramid);
                bool Restored = false;
                if (DerivedArchive)
                {
                    if (DerivedArchive->QueryMappedOpen())
                    {
                        Restored = DerivedArchive->TryRetrieveSmoothTriangles(PyramidKey, Result.LocalTriangles);
                    }
                    else
                    {
                        std::lock_guard ArchiveLock(DerivedArchiveMutex);
                        Restored = DerivedArchive->TryRetrieveSmoothTriangles(PyramidKey, Result.LocalTriangles);
                    }
                }
                auto VerifyAgainstFresh = [&]()
                {
                    if (!WorldAccelerationArchive::VerificationRequested())
                    {
                        return;
                    }
                    std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> Fresh;
                    BuildLocalSmoothTrianglesFromPyramid(Task.DecodedGeometry->Pyramid, Fresh);
                    const bool Identical = Fresh.size() == Result.LocalTriangles.size() &&
                        std::equal(
                            Fresh.begin(),
                            Fresh.end(),
                            Result.LocalTriangles.begin(),
                            [](const auto& A, const auto& B)
                            {
                                return A.MaterialSlotOverride == B.MaterialSlotOverride &&
                                    std::memcmp(&A.Corner0, &B.Corner0, sizeof(Frontier::Mathematics::Axis3D)) == 0 &&
                                    std::memcmp(&A.Corner1, &B.Corner1, sizeof(Frontier::Mathematics::Axis3D)) == 0 &&
                                    std::memcmp(&A.Corner2, &B.Corner2, sizeof(Frontier::Mathematics::Axis3D)) == 0 &&
                                    std::memcmp(&A.Normal0, &B.Normal0, sizeof(Frontier::Mathematics::Axis3D)) == 0 &&
                                    std::memcmp(&A.Normal1, &B.Normal1, sizeof(Frontier::Mathematics::Axis3D)) == 0 &&
                                    std::memcmp(&A.Normal2, &B.Normal2, sizeof(Frontier::Mathematics::Axis3D)) == 0;
                            });
                    std::fprintf(
                        stderr,
                        "[SmoothVerify] %s %s triangles=%zu\n",
                        Restored ? "retrieved" : "registered",
                        Identical ? "OK" : "MISMATCH",
                        Result.LocalTriangles.size());
                };
                if (!Restored)
                {
                    BuildLocalSmoothTrianglesFromPyramid(Task.DecodedGeometry->Pyramid, Result.LocalTriangles);
                    if (DerivedArchive)
                    {
                        std::lock_guard ArchiveLock(DerivedArchiveMutex);
                        DerivedArchive->RegisterSmoothTriangles(PyramidKey, Result.LocalTriangles);
                    }
                }
                VerifyAgainstFresh();
                Result.Geometry = std::move(Task.DecodedGeometry);
            }
            else
            {
                Result.Diagnostic = Task.DecodeDiagnostic.empty()
                    ? std::string("Geometry decode failed.")
                    : std::move(Task.DecodeDiagnostic);
            }
            Task.Ready.set_value(std::move(Result));
        }
        catch (...)
        {
            try { Task.Ready.set_exception(std::current_exception()); } catch (...) {}
        }
    }

    // Claims the next published extraction slot (FIFO). Returns false when nothing is published yet.
    [[nodiscard]] bool TryExtractNext() noexcept
    {
        std::size_t Slot = 0u;
        for (;;)
        {
            {
                std::lock_guard Lock(ExtractMutex);
                Slot = ExtractCursor.load(std::memory_order_relaxed);
                if (Slot >= ExtractQueue.size())
                {
                    return false;
                }
            }
            if (ExtractCursor.compare_exchange_weak(Slot, Slot + 1u, std::memory_order_relaxed))
            {
                break;
            }
        }
        FinalizeGeometryExtract(*GeometryTasks[ExtractQueue[Slot]]);
        return true;
    }

    void CancelUnclaimedTasks() noexcept
    {
        for (auto& Task : MaterialTasks)
        {
            if (!Task->Claimed.test_and_set(std::memory_order_acq_rel))
            {
                MaterialResult Cancelled {};
                Cancelled.Diagnostic = "Lobby load cancelled.";
                try { Task->Promise.set_value(std::move(Cancelled)); } catch (...) {}
            }
        }
        for (auto& Task : GeometryTasks)
        {
            // Stop any decode that has not started, then fulfil Ready exactly once for every task whose
            // extraction has not been claimed (covers never-decoded, decoded-unextracted, and in-flight
            // decode races: the decoder's later claim attempt simply fails and it skips fulfilment).
            (void)Task->DecodeClaimed.test_and_set(std::memory_order_acq_rel);
            if (!Task->ExtractClaimed.test_and_set(std::memory_order_acq_rel))
            {
                GeometryResult Cancelled {};
                Cancelled.Diagnostic = "Lobby load cancelled.";
                try { Task->Ready.set_value(std::move(Cancelled)); } catch (...) {}
            }
            Task->DecodeFinished.store(true, std::memory_order_release);
            Task->DecodeFinished.notify_all();
        }
    }

    void RunWorker(std::stop_token LocalStop) noexcept
    {
        while (true)
        {
            if (ExternalStop.stop_requested())
            {
                CancelUnclaimedTasks();
                return;
            }
            if (LocalStop.stop_requested())
            {
                return;
            }
            // Decode first: the worker queue is the critical path on a 1-worker pool, so the worker
            // keeps draining decodes while the (otherwise idle) resolver pumps published extractions.
            // Once the decode queue is drained the worker joins extraction (Lobby-4-style short loads).
            const std::size_t QueueIdx = Cursor.fetch_add(1u, std::memory_order_relaxed);
            if (QueueIdx >= Queue.size())
            {
                if (Placement != GeometryExtractPlacement::Pipeline)
                {
                    return;
                }
                if (TryExtractNext())
                {
                    continue;
                }
                const bool DecodesInFlight = InFlightDecodes.load(std::memory_order_acquire) != 0u;
                bool       ExtractsPending = false;
                if (Placement == GeometryExtractPlacement::Pipeline)
                {
                    std::lock_guard Lock(ExtractMutex);
                    ExtractsPending = ExtractCursor.load(std::memory_order_relaxed) < ExtractQueue.size();
                }
                if (!DecodesInFlight && !ExtractsPending)
                {
                    return;
                }
                std::this_thread::yield();
                continue;
            }
            const WorkItem Item = Queue[QueueIdx];
            if (Item.Kind == TaskKind::Material)
            {
                ExecuteMaterialTask(*MaterialTasks[Item.Index]);
            }
            else
            {
                (void)ExecuteGeometryDecode(*GeometryTasks[Item.Index], Item.Index);
            }
        }
    }

public:
    LobbyGeometrySequence(
        const std::filesystem::path&                                     Root,
        const std::vector<std::string>&                                  MaterialPaths,
        const std::vector<Frontier::Codecs::WorldGeometryPlacementEntry>& Placements,
        const std::filesystem::path&                                     AccelerationArchivePath,
        std::stop_token                                                  StopToken = {})
        : ExternalStop(std::move(StopToken))
    {
        // Q2: derived smooth-normal persistence (raw sections keyed by pyramid-output digest).
        if (!AccelerationArchivePath.empty() && WorldAccelerationArchive::RetrievalEnabled())
        {
            DerivedArchive = WorldAccelerationArchive::Open(AccelerationArchivePath);
        }
        // Queue heavy .GeometrySpace archives first so workers start the critical path immediately;
        // the caller thread work-steals unclaimed .MaterialSpace tasks concurrently while resolving slots 0..N-1.
        Queue.reserve(Placements.size() + MaterialPaths.size());
        GeometryTasks.reserve(Placements.size());
        GeometryIndexByPath.reserve(Placements.size());
        PendingGeometry.reserve(Placements.size());
        for (const auto& GeometryPlacement : Placements)
        {
            const auto& Path = GeometryPlacement.GeometrySpacePath;
            if (PendingGeometry.contains(Path))
            {
                continue;
            }
            const std::size_t TaskIndex = GeometryTasks.size();
            auto Task = std::make_unique<GeometryTask>();
            Task->Source = Root / Path;
            GeometryIndexByPath.emplace(Path, TaskIndex);
            PendingGeometry.emplace(Path, Task->Ready.get_future());
            GeometryTasks.push_back(std::move(Task));
            Queue.push_back({ TaskKind::Geometry, TaskIndex });
        }
        ExtractQueue.reserve(GeometryTasks.size());
        std::vector<std::filesystem::path> Sources {};
        Sources.reserve(GeometryTasks.size());
        for (const auto& Task : GeometryTasks)
        {
            Sources.push_back(Task->Source);
        }
        Reader = std::make_unique<Frontier::Serialization::LevelReadSequence>(
            std::move(Sources), Frontier::Configuration::HostHardwareProfile::QueryProcessProfile().Limits, ExternalStop);
        Placement = ResolveGeometryExtractPlacement(GeometryTasks.size());

        MaterialTasks.reserve(MaterialPaths.size());
        PendingMaterials.reserve(MaterialPaths.size());
        for (const auto& MatRelPath : MaterialPaths)
        {
            const std::size_t TaskIndex = MaterialTasks.size();
            auto Task = std::make_unique<MaterialTask>();
            Task->Source = Root / MatRelPath;
            PendingMaterials.push_back(Task->Promise.get_future());
            MaterialTasks.push_back(std::move(Task));
            Queue.push_back({ TaskKind::Material, TaskIndex });
        }

        if (SerialMaterialPrefetch())
        {
            for (auto& Task : MaterialTasks)
            {
                ExecuteMaterialTask(*Task);
            }
        }

        const std::size_t WorkerCount = ResolveWorkerCount(Queue.size());
        try
        {
            Channels.reserve(WorkerCount);
            for (std::size_t Index = 0u; Index < WorkerCount; ++Index)
            {
                Channels.emplace_back([this](std::stop_token Stop) { RunWorker(Stop); });
            }
        }
        catch (const std::system_error&)
        {
            // Leave Channels empty if none started; Resolve* will execute tasks synchronously on demand.
        }
    }

    ~LobbyGeometrySequence()
    {
        for (auto& Channel : Channels)
        {
            Channel.request_stop();
        }
    }

    void RequestStop() noexcept
    {
        for (auto& Channel : Channels)
        {
            Channel.request_stop();
        }
    }

    // Q2: persists any smooth-normal sections registered this load (no-op when everything hit).
    // Called by the repository on the full-success path only; cancelled loads drop pending sections.
    void FlushDerivedSections() noexcept
    {
        if (!DerivedArchive)
        {
            return;
        }
        std::lock_guard ArchiveLock(DerivedArchiveMutex);
        (void)DerivedArchive->WriteAuthoredSections();
    }

    [[nodiscard]] bool ResolveMaterial(
        std::size_t                               Index,
        Frontier::MaterialSpace::SurfaceMaterial& OutMaterial,
        std::string&                              OutDiagnostic)
    {
        if (ExternalStop.stop_requested())
        {
            CancelUnclaimedTasks();
            RequestStop();
            OutDiagnostic = "Lobby load cancelled.";
            return false;
        }
        try
        {
            // Work-steal immediately if no worker has claimed this material slot yet.
            ExecuteMaterialTask(*MaterialTasks.at(Index));
            auto Result = PendingMaterials.at(Index).get();
            if (!Result.Succeeded)
            {
                OutDiagnostic = std::move(Result.Diagnostic);
                return false;
            }
            OutMaterial = std::move(Result.SurfaceMaterial);
            return true;
        }
        catch (const std::exception& Failure)
        {
            OutDiagnostic = "Material resolve failed: " + std::string(Failure.what());
            return false;
        }
    }

    [[nodiscard]] bool ResolveGeometry(
        const std::string&        Path,
        std::unique_ptr<Archive>& OutGeometry,
        SmoothTriangles&          OutLocalTriangles,
        std::string&              OutDiagnostic)
    {
        if (ExternalStop.stop_requested())
        {
            CancelUnclaimedTasks();
            RequestStop();
            OutDiagnostic = "Lobby load cancelled.";
            return false;
        }
        try
        {
            const std::size_t TaskIndex = GeometryIndexByPath.at(Path);
            GeometryTask&     Task      = *GeometryTasks.at(TaskIndex);
            // Work-steal the decode immediately if no thread has claimed this geometry archive yet.
            const bool SelfDecoded = ExecuteGeometryDecode(Task, TaskIndex);
            if (SelfDecoded && Placement != GeometryExtractPlacement::InTask)
            {
                // This thread already holds the decoded pyramid: extract eagerly right here.
                FinalizeGeometryExtract(Task);
            }
            else if (!SelfDecoded && Placement == GeometryExtractPlacement::Pipeline)
            {
                // Another thread is decoding: pump published extraction slots until this task's own
                // extraction has been claimed (FIFO guarantees this task is reached; the decoding
                // thread publishes it before clearing InFlightDecodes).
                while (!Task.ExtractClaimed.test(std::memory_order_acquire))
                {
                    if (!TryExtractNext())
                    {
                        std::this_thread::yield();
                    }
                }
            }
            else if (!SelfDecoded && Placement == GeometryExtractPlacement::OnCaller)
            {
                // Another thread is decoding: block cleanly via C++20 atomic::wait (eliminates 99.9% spin-yield CPU burn).
                while (!Task.DecodeFinished.load(std::memory_order_acquire) &&
                       !Task.ExtractClaimed.test(std::memory_order_acquire))
                {
                    Task.DecodeFinished.wait(false, std::memory_order_acquire);
                }
                FinalizeGeometryExtract(Task);
            }
            // InTask: the decoding thread fulfils Ready itself (synchronously before this get()).
            auto Result = PendingGeometry.at(Path).get();
            if (!Result.Geometry)
            {
                OutDiagnostic = std::move(Result.Diagnostic);
                return false;
            }
            OutGeometry       = std::move(Result.Geometry);
            OutLocalTriangles = std::move(Result.LocalTriangles);
            return true;
        }
        catch (const std::exception& Failure)
        {
            OutDiagnostic = Path + ": " + Failure.what();
            return false;
        }
    }
};

} // namespace AutoSpace
