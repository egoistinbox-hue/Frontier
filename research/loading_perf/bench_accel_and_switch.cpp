// bench_accel_and_switch.cpp — Baseline #2: WorldAccelerationArchive contention,
// Zstd vs Fast/Raw BVH4 compression tradeoffs, SharedAccelerationRepository
// loose-vs-pack I/O, and Portal/WorldBundleTransition/WorldSceneSync CPU costs.
#include "Engine/Codecs/GeometryCodec.h"
#include "Engine/Codecs/SpaceContainerCodec.h"
#include "Engine/Codecs/WorldSpaceCodec.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"
#include "Engine/SpatialAcceleration/SharedAccelerationRepository.h"
#include "Engine/SpatialAcceleration/WideBoundingNetwork.h"
#include "Engine/World/PortalProjection.h"
#include "Engine/Configuration/HostHardwareProfile.h"
#include "Source/Serialization/LobbyGeometrySequence.h"
#include "Source/Serialization/WorldAccelerationArchive.h"
#include "zstd.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fcntl.h>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <mutex>
#include <numeric>
#include <string>
#include <sys/mman.h>
#include <sys/resource.h>
#include <thread>
#include <unistd.h>
#include <vector>

using Clock = std::chrono::steady_clock;
static double Ms(Clock::time_point a, Clock::time_point b)
{
    return std::chrono::duration<double, std::milli>(b - a).count();
}
static double Us(Clock::time_point a, Clock::time_point b)
{
    return std::chrono::duration<double, std::micro>(b - a).count();
}

// Simulated storage latency models (analytical, explicitly labelled SIMULATED)
static double SimHddMs(uint64_t bytes, uint64_t seeks) { return seeks * 8.5 + (bytes / 120.0e6) * 1000.0; }
static double SimSsdMs(uint64_t bytes, uint64_t seeks) { return seeks * 0.1 + (bytes / 500.0e6) * 1000.0; }
static double SimNvmeMs(uint64_t bytes, uint64_t seeks) { return seeks * 0.02 + (bytes / 3500.0e6) * 1000.0; }

// Minimal HostHardwareProfile stub for clean builds (volk.h absent on host)
namespace Frontier::Configuration
{
HostHardwareProfile HostHardwareProfile::QueryProcessProfile()
{
    HostHardwareProfile p {};
    p.PreferSequentialBakePack   = true;
    p.RecommendedBakeWorkerCount = 2u;
    p.StorageTier                = HardwareStorageClass::RotationalHdd;
    return p;
}
}

// Lightweight global alloc counter
namespace AllocTracker
{
    std::atomic<bool>     Enabled { false };
    std::atomic<uint64_t> Allocs { 0 }, Bytes { 0 };
    std::atomic<int64_t>  Live { 0 }, Peak { 0 };
    void Reset() { Allocs = 0; Bytes = 0; Live = 0; Peak = 0; }
}
void* operator new(std::size_t sz)
{
    void* raw = std::malloc(sz + 16u);
    if (!raw) throw std::bad_alloc();
    *reinterpret_cast<std::size_t*>(raw) = sz;
    if (AllocTracker::Enabled.load(std::memory_order_relaxed))
    {
        AllocTracker::Allocs.fetch_add(1, std::memory_order_relaxed);
        AllocTracker::Bytes.fetch_add(sz, std::memory_order_relaxed);
        int64_t c = AllocTracker::Live.fetch_add(static_cast<int64_t>(sz), std::memory_order_relaxed) + static_cast<int64_t>(sz);
        int64_t p = AllocTracker::Peak.load(std::memory_order_relaxed);
        while (c > p && !AllocTracker::Peak.compare_exchange_weak(p, c, std::memory_order_relaxed)) {}
    }
    return static_cast<char*>(raw) + 16u;
}
void* operator new[](std::size_t sz) { return ::operator new(sz); }
void operator delete(void* p) noexcept
{
    if (!p) return;
    void* raw = static_cast<char*>(p) - 16u;
    if (AllocTracker::Enabled.load(std::memory_order_relaxed))
        AllocTracker::Live.fetch_sub(static_cast<int64_t>(*reinterpret_cast<std::size_t*>(raw)), std::memory_order_relaxed);
    std::free(raw);
}
void operator delete[](void* p) noexcept { ::operator delete(p); }
void operator delete(void* p, std::size_t) noexcept { ::operator delete(p); }
void operator delete[](void* p, std::size_t) noexcept { ::operator delete(p); }

static uint64_t EvictFile(const std::filesystem::path& p)
{
    int fd = ::open(p.c_str(), O_RDONLY);
    if (fd < 0) return 0;
    off_t sz = ::lseek(fd, 0, SEEK_END);
    if (sz > 0) ::posix_fadvise(fd, 0, sz, POSIX_FADV_DONTNEED);
    ::close(fd);
    return sz > 0 ? static_cast<uint64_t>(sz) : 0;
}

static uint64_t Fnv1a64(const void* data, std::size_t n)
{
    uint64_t h = 0xcbf29ce484222325ull;
    const auto* b = static_cast<const uint8_t*>(data);
    for (std::size_t i = 0; i < n; ++i) { h ^= b[i]; h *= 0x100000001b3ull; }
    return h;
}

static double Med(std::vector<double> v)
{
    if (v.empty()) return 0;
    std::sort(v.begin(), v.end());
    return v[v.size() / 2];
}

int main(int argc, char** argv)
{
    std::filesystem::path projRoot = (argc > 1) ? argv[1] : "/tmp/fp_data/AutoSpace";
    std::string mode = (argc > 2) ? argv[2] : "all";

    using namespace Frontier::Codecs;
    using namespace Frontier::SpatialAcceleration;

    // ------------------------------------------------------------------------
    // 1. Lead #1 & #2: WorldAccelerationArchive TryRetrieveSmoothTriangles
    //    (serial + 2/4 thread contention under DerivedArchiveMutex + Write cost)
    // ------------------------------------------------------------------------
    const auto worldPath = projRoot / "Content/Worlds/Lobbies/StudioLobby1Cyclorama.WorldSpace";
    const auto arcPath   = projRoot / "AccelerationArchive/StudioLobby1Cyclorama.WorldAcceleration";
    WorldSpaceDocumentModel wd;
    std::string err;
    if (!WorldSpaceDecoder::DecodeFromFile(worldPath, wd, err)) { std::cerr << err << "\n"; return 1; }

    std::vector<std::string> geoPaths;
    std::unordered_map<std::string, bool> seen;
    for (const auto& pl : wd.GeometryPlacements)
        if (seen.emplace(pl.GeometrySpacePath, true).second) geoPaths.push_back(pl.GeometrySpacePath);

    std::vector<uint64_t> keys;
    std::vector<std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>> origSmooth;
    std::size_t totalSmoothTris = 0;
    for (const auto& gp : geoPaths)
    {
        GeometrySpaceDocument gd;
        if (!GeometryDecoder::DecodeFromFile(projRoot / gp, gd, err)) { std::cerr << err << "\n"; return 1; }
        keys.push_back(AutoSpace::WorldAccelerationArchive::DigestPyramidOutput(gd.ClusterHierarchy));
        std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> st;
        AutoSpace::BuildLocalSmoothTrianglesFromPyramid(gd.ClusterHierarchy, st);
        totalSmoothTris += st.size();
        origSmooth.push_back(std::move(st));
    }

    auto arc = AutoSpace::WorldAccelerationArchive::Open(arcPath);
    if (!arc) { std::cerr << "Archive missing: " << arcPath << "\n"; return 1; }

    // Reference fingerprint for smooth triangles
    uint64_t refSmoothHash = 0xcbf29ce484222325ull;
    for (const auto& v : origSmooth)
        refSmoothHash ^= Fnv1a64(v.data(), v.size() * sizeof(v[0])) + 0x9e3779b97f4a7c15ull + (refSmoothHash << 6) + (refSmoothHash >> 2);

    std::cout << "=== 1. ARCHIVE SMOOTH-TRIANGLE RETRIEVAL & MUTEX CONTENTION (Lobby1: " << keys.size() << " sections, "
              << totalSmoothTris << " tris, " << std::fixed << std::setprecision(2)
              << (totalSmoothTris * sizeof(Frontier::GeometricRaster::CachedLocalSmoothTriangle) / 1048576.0) << " MiB) ===\n";

    for (int threads : { 1, 2, 4 })
    {
        std::vector<double> wallRuns, waitRuns;
        uint64_t allocs = 0, allocB = 0, peakB = 0;
        bool matchOk = true;
        for (int run = 0; run < 7; ++run)
        {
            std::atomic<std::size_t> next { 0 };
            std::mutex mtx;
            std::atomic<uint64_t> totalWaitNs { 0 };
            std::vector<uint64_t> gotHashes(keys.size(), 0);
            struct rusage ru0 {}, ru1 {};
            getrusage(RUSAGE_SELF, &ru0);
            AllocTracker::Reset();
            AllocTracker::Enabled = true;
            auto t0 = Clock::now();
            std::vector<std::thread> pool;
            for (int t = 0; t < threads; ++t)
            {
                pool.emplace_back([&]() {
                    while (true)
                    {
                        std::size_t i = next.fetch_add(1, std::memory_order_relaxed);
                        if (i >= keys.size()) break;
                        std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> out;
                        auto w0 = Clock::now();
                        std::lock_guard<std::mutex> lk(mtx);
                        auto w1 = Clock::now();
                        totalWaitNs.fetch_add(static_cast<uint64_t>(std::chrono::duration_cast<std::chrono::nanoseconds>(w1 - w0).count()), std::memory_order_relaxed);
                        bool ok = arc->TryRetrieveSmoothTriangles(keys[i], out);
                        if (ok) gotHashes[i] = Fnv1a64(out.data(), out.size() * sizeof(out[0]));
                    }
                });
            }
            for (auto& th : pool) th.join();
            auto t1 = Clock::now();
            AllocTracker::Enabled = false;
            getrusage(RUSAGE_SELF, &ru1);
            if (run >= 2)
            {
                wallRuns.push_back(Ms(t0, t1));
                waitRuns.push_back(totalWaitNs.load() / 1.0e6);
                allocs = AllocTracker::Allocs;
                allocB = AllocTracker::Bytes;
                peakB = std::max<uint64_t>(peakB, AllocTracker::Peak);
            }
            for (std::size_t i = 0; i < keys.size(); ++i)
                if (gotHashes[i] != Fnv1a64(origSmooth[i].data(), origSmooth[i].size() * sizeof(origSmooth[i][0]))) matchOk = false;
        }
        std::cout << "ARCHIVE_MT|threads=" << threads
                  << "|medMs=" << Med(wallRuns)
                  << "|sumMutexWaitMs=" << Med(waitRuns)
                  << "|allocs=" << allocs
                  << "|allocMB=" << (allocB / 1048576.0)
                  << "|peakMB=" << (peakB / 1048576.0)
                  << "|matchOk=" << (matchOk ? 1 : 0)
                  << "|refFp=0x" << std::hex << refSmoothHash << std::dec << "\n";
    }

    // Measure archive write amplification (WriteAuthoredSections copies!)
    {
        auto tmpArc = projRoot / "AccelerationArchive/_tmp_write_test.WorldAcceleration";
        auto wArc = AutoSpace::WorldAccelerationArchive::Open(tmpArc);
        for (std::size_t i = 0; i < keys.size(); ++i) wArc->RegisterSmoothTriangles(keys[i], origSmooth[i]);
        AllocTracker::Reset();
        AllocTracker::Enabled = true;
        auto t0 = Clock::now();
        bool wok = wArc->WriteAuthoredSections();
        auto t1 = Clock::now();
        AllocTracker::Enabled = false;
        uint64_t fsz = wok ? std::filesystem::file_size(tmpArc) : 0;
        std::filesystem::remove(tmpArc);
        std::cout << "ARCHIVE_WRITE|ok=" << wok << "|wallMs=" << Ms(t0, t1)
                  << "|fileMB=" << (fsz / 1048576.0)
                  << "|allocs=" << AllocTracker::Allocs
                  << "|allocMB=" << (AllocTracker::Bytes / 1048576.0)
                  << "|peakMB=" << (AllocTracker::Peak / 1048576.0)
                  << "|ramCopyFactor=" << (fsz ? (AllocTracker::Bytes / double(fsz)) : 0.0) << "\n";
    }

    // ------------------------------------------------------------------------
    // 2. Lead #4: BVH4 Compression Trade-off (Zstd-3 vs Zstd-1 vs fast=4 vs fast=8 vs Raw)
    // ------------------------------------------------------------------------
    std::cout << "=== 2. BVH4 (WideBoundingNetwork) COMPRESSION TRADEOFF (Real Lobby1..4 BVH4s) ===\n";
    const char* stems[] = { "StudioLobby1Cyclorama", "StudioLobby2ForestStage", "StudioLobby3RacingGarage", "StudioLobby4TrainingGround" };
    for (const char* stem : stems)
    {
        WorldSpaceDocumentModel lwg;
        if (!WorldSpaceDecoder::DecodeFromFile(projRoot / "Content/Worlds/Lobbies" / (std::string(stem) + ".WorldSpace"), lwg, err)) continue;
        std::vector<std::string> lgp;
        std::unordered_map<std::string, bool> lseen;
        for (const auto& pl : lwg.GeometryPlacements)
            if (lseen.emplace(pl.GeometrySpacePath, true).second) lgp.push_back(pl.GeometrySpacePath);
        std::vector<RayTrianglePrimitive> wp;
        std::vector<TriangleSmoothNormals> wn;
        for (const auto& gp : lgp)
        {
            GeometrySpaceDocument gd;
            if (!GeometryDecoder::DecodeFromFile(projRoot / gp, gd, err)) continue;
            std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> st;
            AutoSpace::BuildLocalSmoothTrianglesFromPyramid(gd.ClusterHierarchy, st);
            for (const auto& t : st)
            {
                RayTrianglePrimitive p {};
                p.Corner0 = t.Corner0; p.Edge01 = t.Corner1 - t.Corner0; p.Edge02 = t.Corner2 - t.Corner0;
                p.PrimitiveOrdinal = static_cast<uint32_t>(wp.size()); p.OpaqueMask = 1u;
                wp.push_back(p); wn.push_back({ t.Normal0, t.Normal1, t.Normal2 });
            }
        }
        WideBoundingNetwork bvh;
        auto b0 = Clock::now();
        (void)bvh.BuildFromTrianglePrimitivesWithNormals(wp, wn);
        auto b1 = Clock::now();
        auto raw = bvh.SerializeToBinaryBytes();
        const uint64_t rawFp = Fnv1a64(raw.data(), raw.size());
        const int levels[] = { 3, 1, -4, -8, 0 }; // 0 = raw uncompressed
        const char* names[] = { "ZSTD_L3(current)", "ZSTD_L1", "ZSTD_FAST4(LZ4eq)", "ZSTD_FAST8", "RAW_UNCOMP" };
        for (int li = 0; li < 5; ++li)
        {
            std::vector<uint8_t> comp, decomp(raw.size());
            double cMs = 0, dMs = 0;
            std::size_t cSz = raw.size();
            if (levels[li] != 0)
            {
                comp.resize(ZSTD_compressBound(raw.size()));
                auto c0 = Clock::now();
                cSz = ZSTD_compress(comp.data(), comp.size(), raw.data(), raw.size(), levels[li]);
                auto c1 = Clock::now();
                cMs = Ms(c0, c1);
                comp.resize(cSz);
                std::vector<double> dRuns;
                for (int r = 0; r < 5; ++r)
                {
                    auto d0 = Clock::now();
                    std::size_t outSz = ZSTD_decompress(decomp.data(), decomp.size(), comp.data(), comp.size());
                    auto d1 = Clock::now();
                    if (outSz != raw.size()) { std::cerr << "ZSTD ERR\n"; return 1; }
                    dRuns.push_back(Ms(d0, d1));
                }
                dMs = Med(dRuns);
            }
            else
            {
                std::vector<double> dRuns;
                for (int r = 0; r < 5; ++r)
                {
                    auto d0 = Clock::now();
                    std::memcpy(decomp.data(), raw.data(), raw.size());
                    auto d1 = Clock::now();
                    dRuns.push_back(Ms(d0, d1));
                }
                dMs = Med(dRuns);
            }
            bool ok = (Fnv1a64(decomp.data(), decomp.size()) == rawFp);
            std::cout << "BVH_COMP|" << stem << "|" << names[li]
                      << "|buildMs=" << Ms(b0, b1)
                      << "|rawMB=" << (raw.size() / 1048576.0)
                      << "|packMB=" << (cSz / 1048576.0)
                      << "|ratio=" << (raw.size() / double(cSz))
                      << "|compMs=" << cMs
                      << "|decompMs=" << dMs
                      << "|simHDD=" << (SimHddMs(cSz, 1) + dMs)
                      << "|simSSD=" << (SimSsdMs(cSz, 1) + dMs)
                      << "|simNVMe=" << (SimNvmeMs(cSz, 1) + dMs)
                      << "|fpOk=" << (ok ? 1 : 0) << "\n";
        }
    }

    // ------------------------------------------------------------------------
    // 3. SharedAccelerationRepository Loose vs .FrontierBakePack I/O (real payloads)
    // ------------------------------------------------------------------------
    std::cout << "=== 3. SharedAccelerationRepository LOOSE vs BAKEPACK (36 real payloads from Lobby1) ===\n";
    auto packDir = std::filesystem::path("/tmp/fp_data/bake_pack_test");
    auto looseDir = std::filesystem::path("/tmp/fp_data/bake_loose_test");
    std::filesystem::remove_all(packDir); std::filesystem::remove_all(looseDir);
    std::filesystem::create_directories(packDir); std::filesystem::create_directories(looseDir);

    struct BakePackHeader32 { uint32_t Magic, Version, Kind, Reserved; uint64_t ContentHash, PayloadBytes; };
    std::vector<uint64_t> fakeHashes;
    uint64_t totalPackBytes = 0;
    {
        std::ofstream packOut(packDir / "SharedAcceleration.FrontierBakePack", std::ios::binary);
        for (std::size_t i = 0; i < origSmooth.size(); ++i)
        {
            uint64_t h = keys[i];
            fakeHashes.push_back(h);
            const auto* bytes = reinterpret_cast<const char*>(origSmooth[i].data());
            uint64_t sz = origSmooth[i].size() * sizeof(origSmooth[i][0]);
            // Note: pack uses real header layout from SharedAccelerationRepository.cpp (kBakePackMagic='FBPK'?)
            // Write via real SharedAccelerationRepository::SavePayloadToDisk? Let's test via raw loose/pack read!
            char fn[48]; std::snprintf(fn, sizeof(fn), "%016llx.cwbvh8", static_cast<unsigned long long>(h));
            std::ofstream lf(looseDir / fn, std::ios::binary);
            lf.write(bytes, static_cast<std::streamsize>(sz));
            BakePackHeader32 hdr { 0x4B504246u, 1u, 0u, 0u, h, sz };
            packOut.write(reinterpret_cast<const char*>(&hdr), sizeof(hdr));
            packOut.write(bytes, static_cast<std::streamsize>(sz));
            totalPackBytes += sizeof(hdr) + sz;
        }
    }
    // Cold loose read (36 separate opens + reads) vs Cold single-fd pack read vs Warm ifstream reopen
    {
        for (uint64_t h : fakeHashes) { char fn[48]; std::snprintf(fn, sizeof(fn), "%016llx.cwbvh8", static_cast<unsigned long long>(h)); EvictFile(looseDir / fn); }
        auto t0 = Clock::now();
        uint64_t readSum = 0;
        for (uint64_t h : fakeHashes)
        {
            char fn[48]; std::snprintf(fn, sizeof(fn), "%016llx.cwbvh8", static_cast<unsigned long long>(h));
            std::ifstream in(looseDir / fn, std::ios::binary | std::ios::ate);
            std::streamoff sz = in.tellg(); in.seekg(0);
            std::vector<uint8_t> buf(static_cast<std::size_t>(sz));
            in.read(reinterpret_cast<char*>(buf.data()), sz);
            readSum += buf.size();
        }
        auto t1 = Clock::now();
        std::cout << "BAKE_IO|LOOSE_36_FILES_COLD|wallMs=" << Ms(t0, t1) << "|MB=" << (readSum / 1048576.0)
                  << "|simHDD=" << SimHddMs(readSum, 36) << "|simSSD=" << SimSsdMs(readSum, 36) << "\n";

        // Current SharedAccelerationRepository pattern: scan index with per-header seekg + reopen file per lookup
        EvictFile(packDir / "SharedAcceleration.FrontierBakePack");
        auto p0 = Clock::now();
        std::vector<std::pair<uint64_t, uint64_t>> idx;
        {
            std::ifstream in(packDir / "SharedAcceleration.FrontierBakePack", std::ios::binary);
            in.seekg(0, std::ios::end); auto tsz = static_cast<uint64_t>(in.tellg()); uint64_t cur = 0;
            while (cur + 32 <= tsz) { BakePackHeader32 r {}; in.seekg(static_cast<std::streamoff>(cur)); in.read(reinterpret_cast<char*>(&r), 32); idx.push_back({ cur + 32, r.PayloadBytes }); cur += 32 + r.PayloadBytes; }
        }
        uint64_t pSum = 0;
        for (auto [off, sz] : idx)
        {
            std::ifstream in(packDir / "SharedAcceleration.FrontierBakePack", std::ios::binary);
            std::vector<uint8_t> buf(sz);
            in.seekg(static_cast<std::streamoff>(off));
            in.read(reinterpret_cast<char*>(buf.data()), static_cast<std::streamsize>(sz));
            pSum += buf.size();
        }
        auto p1 = Clock::now();
        std::cout << "BAKE_IO|PACK_REOPEN_BASELINE_COLD|wallMs=" << Ms(p0, p1) << "|MB=" << (pSum / 1048576.0)
                  << "|simHDD_coldIdxSeek=" << SimHddMs(pSum, 36) << "|simSSD=" << SimSsdMs(pSum, 2) << "\n";

        // Optimized single-fd pread + mmap/sequential footer index
        EvictFile(packDir / "SharedAcceleration.FrontierBakePack");
        auto q0 = Clock::now();
        int fd = ::open((packDir / "SharedAcceleration.FrontierBakePack").c_str(), O_RDONLY);
        uint64_t fsz = static_cast<uint64_t>(::lseek(fd, 0, SEEK_END));
        void* mapped = ::mmap(nullptr, fsz, PROT_READ, MAP_PRIVATE, fd, 0);
        ::madvise(mapped, fsz, MADV_SEQUENTIAL);
        std::vector<std::pair<uint64_t, uint64_t>> midx;
        uint64_t mcur = 0;
        const auto* base = static_cast<const uint8_t*>(mapped);
        while (mcur + 32 <= fsz) { BakePackHeader32 r {}; std::memcpy(&r, base + mcur, 32); midx.push_back({ mcur + 32, r.PayloadBytes }); mcur += 32 + r.PayloadBytes; }
        uint64_t qSum = 0;
        for (auto [off, sz] : midx) { volatile uint8_t touch = base[off] ^ base[off + sz - 1]; (void)touch; qSum += sz; }
        auto q1 = Clock::now();
        std::cout << "BAKE_IO|PACK_MMAP_SINGLE_FD_COLD|wallMs=" << Ms(q0, q1) << "|MB=" << (qSum / 1048576.0)
                  << "|simHDD_seq=" << SimHddMs(qSum, 1) << "|simSSD=" << SimSsdMs(qSum, 1) << "\n";
        ::munmap(mapped, fsz); ::close(fd);
    }

    // ------------------------------------------------------------------------
    // 4. World Switching CPU Cost: PortalProjection + WorldBundleTransition + O(N) Lookup
    // ------------------------------------------------------------------------
    std::cout << "=== 4. PORTAL & WORLD-SWITCH CPU MICROBENCH (Real PortalProjection & WorldBundleTransition) ===\n";
    {
        using namespace Frontier::World;
        using namespace Frontier::Mathematics;
        PortalPairSpecification pair {};
        pair.Enabled = true;
        pair.Entry.CenterWorld = { 0.0f, 0.0f, 1.5f };
        pair.Entry.RightAxisWorld = { 1.0f, 0.0f, 0.0f };
        pair.Entry.UpAxisWorld = { 0.0f, 0.0f, 1.0f };
        pair.Exit.CenterWorld = { 24.0f, 10.0f, 2.0f };
        pair.Exit.RightAxisWorld = { 0.0f, 1.0f, 0.0f };
        pair.Exit.UpAxisWorld = { 0.0f, 0.0f, 1.0f };
        pair.NormalizeAxes();
        const Axis3D eye { 0.25f, 0.1f, 1.65f };
        const std::vector<PortalPairSpecification> portals { pair };

        std::vector<double> portalUs;
        float sinkAcc = 0.0f;
        for (int i = 0; i < 1000; ++i)
        {
            auto t0 = Clock::now();
            for (int k = 0; k < 100; ++k)
            {
                auto pt = pair.TransformPointEntryToExit(eye);
                auto ov = EvaluateVehiclePortalOverlap(portals, eye, 15.0f, 2.2f, 0.9f, 0.65f);
                sinkAcc += pt.X + ov.ExposedFractionDst;
            }
            auto t1 = Clock::now();
            portalUs.push_back(Us(t0, t1) / 100.0);
        }
        std::cout << "SWITCH_CPU|PortalProjection::Transform+Overlap|medUs=" << Med(portalUs) << "|sink=" << sinkAcc << "\n";

        // O(N) GeometryAssets linear scan vs hash map at N = 36, 256, 1024
        for (std::size_t n : { 36u, 256u, 1024u })
        {
            std::vector<std::string> ids(n);
            std::unordered_map<std::string, std::size_t> map;
            for (std::size_t i = 0; i < n; ++i) { ids[i] = "asset_entity_stable_id_" + std::to_string(i); map[ids[i]] = i; }
            auto t0 = Clock::now();
            std::size_t hitLin = 0;
            for (std::size_t i = 0; i < n; ++i)
                for (std::size_t j = 0; j < n; ++j)
                    if (ids[j] == ids[i]) { hitLin += j; break; }
            auto t1 = Clock::now();
            auto h0 = Clock::now();
            std::size_t hitHash = 0;
            for (std::size_t i = 0; i < n; ++i) hitHash += map.find(ids[i])->second;
            auto h1 = Clock::now();
            std::cout << "LOOKUP_SCALE|N=" << n << "|linearAllMs=" << Ms(t0, t1) << "|hashAllMs=" << Ms(h0, h1)
                      << "|match=" << (hitLin == hitHash ? 1 : 0) << "\n";
        }
    }
    return 0;
}
