// ============================================================================
// bench_disk_lobby.cpp — Real Frontier Disk-Backed Lobby Loading Profiler
// Links unmodified (baseline) or overlaid (experiment) AutoSpace/Engine sources
// Measures: wall ms, CPU user/sys ms, /proc/self/io (rchar/syscr/read_bytes),
//           getrusage page faults/RSS, global operator new count/bytes/peak,
//           exact content fingerprint across all geometry/materials/BVH4/lights.
// ============================================================================

#include "Source/Serialization/AutoSpaceSpaceResourceRepository.h"
#include "Source/Serialization/WorldAccelerationArchive.h"
#include "Engine/GeometricRaster/GlobalIllumination/ShowcaseGalleryScene.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fcntl.h>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <mutex>
#include <numeric>
#include <sstream>
#include <string>
#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>
#include <vector>

// ----------------------------------------------------------------------------
// Global allocation tracker (lightweight atomic counters; enabled per phase)
// ----------------------------------------------------------------------------
namespace AllocTracker
{
    std::atomic<bool>     Enabled { false };
    std::atomic<uint64_t> AllocCount { 0 };
    std::atomic<uint64_t> AllocBytes { 0 };
    std::atomic<uint64_t> FreeCount { 0 };
    std::atomic<int64_t>  LiveBytes { 0 };
    std::atomic<int64_t>  PeakLiveBytes { 0 };

    void Reset() noexcept
    {
        AllocCount.store(0, std::memory_order_relaxed);
        AllocBytes.store(0, std::memory_order_relaxed);
        FreeCount.store(0, std::memory_order_relaxed);
        LiveBytes.store(0, std::memory_order_relaxed);
        PeakLiveBytes.store(0, std::memory_order_relaxed);
    }

    inline void RecordAlloc(std::size_t n) noexcept
    {
        if (!Enabled.load(std::memory_order_relaxed)) return;
        AllocCount.fetch_add(1, std::memory_order_relaxed);
        AllocBytes.fetch_add(static_cast<uint64_t>(n), std::memory_order_relaxed);
        int64_t cur = LiveBytes.fetch_add(static_cast<int64_t>(n), std::memory_order_relaxed) + static_cast<int64_t>(n);
        int64_t prev = PeakLiveBytes.load(std::memory_order_relaxed);
        while (cur > prev && !PeakLiveBytes.compare_exchange_weak(prev, cur, std::memory_order_relaxed)) {}
    }

    inline void RecordFree(std::size_t n) noexcept
    {
        if (!Enabled.load(std::memory_order_relaxed)) return;
        FreeCount.fetch_add(1, std::memory_order_relaxed);
        LiveBytes.fetch_sub(static_cast<int64_t>(n), std::memory_order_relaxed);
    }
}

void* operator new(std::size_t sz)
{
    std::size_t total = sz + 16u;
    void* raw = std::malloc(total);
    if (!raw) throw std::bad_alloc();
    *reinterpret_cast<std::size_t*>(raw) = sz;
    AllocTracker::RecordAlloc(sz);
    return static_cast<char*>(raw) + 16u;
}
void* operator new[](std::size_t sz) { return ::operator new(sz); }
void operator delete(void* p) noexcept
{
    if (!p) return;
    void* raw = static_cast<char*>(p) - 16u;
    std::size_t sz = *reinterpret_cast<std::size_t*>(raw);
    AllocTracker::RecordFree(sz);
    std::free(raw);
}
void operator delete[](void* p) noexcept { ::operator delete(p); }
void operator delete(void* p, std::size_t) noexcept { ::operator delete(p); }
void operator delete[](void* p, std::size_t) noexcept { ::operator delete(p); }

// ----------------------------------------------------------------------------
// Kernel I/O & CPU/RSS snapshot helpers
// ----------------------------------------------------------------------------
struct ProcIoSnap
{
    uint64_t Rchar = 0, Wchar = 0, Syscr = 0, Syscw = 0, ReadBytes = 0, WriteBytes = 0;
};

static ProcIoSnap ReadProcIo()
{
    ProcIoSnap s {};
    std::ifstream in("/proc/self/io");
    std::string k; uint64_t v;
    while (in >> k >> v)
    {
        if (k == "rchar:") s.Rchar = v;
        else if (k == "wchar:") s.Wchar = v;
        else if (k == "syscr:") s.Syscr = v;
        else if (k == "syscw:") s.Syscw = v;
        else if (k == "read_bytes:") s.ReadBytes = v;
        else if (k == "write_bytes:") s.WriteBytes = v;
    }
    return s;
}

static double TimevalMs(const struct timeval& tv)
{
    return static_cast<double>(tv.tv_sec) * 1000.0 + static_cast<double>(tv.tv_usec) / 1000.0;
}

// Evict OS page cache for all files under a directory tree using posix_fadvise(DONTNEED)
static std::pair<uint64_t, uint64_t> EvictPageCacheTree(const std::filesystem::path& root, std::size_t& outFiles)
{
    uint64_t totalPages = 0, residentAfter = 0;
    outFiles = 0;
    const long pageSize = ::sysconf(_SC_PAGESIZE);
    if (pageSize <= 0) return { 0, 0 };
    std::error_code ec;
    if (!std::filesystem::exists(root, ec)) return { 0, 0 };
    auto evictOne = [&](const std::filesystem::path& p)
    {
        int fd = ::open(p.c_str(), O_RDONLY);
        if (fd < 0) return;
        const off_t sz = ::lseek(fd, 0, SEEK_END);
        if (sz > 0)
        {
            ::posix_fadvise(fd, 0, sz, POSIX_FADV_DONTNEED);
            void* m = ::mmap(nullptr, static_cast<std::size_t>(sz), PROT_NONE, MAP_SHARED, fd, 0);
            if (m != MAP_FAILED)
            {
                const std::size_t np = (static_cast<std::size_t>(sz) + static_cast<std::size_t>(pageSize) - 1u) / static_cast<std::size_t>(pageSize);
                std::vector<unsigned char> vec(np, 0);
                if (::mincore(m, static_cast<std::size_t>(sz), vec.data()) == 0)
                {
                    totalPages += np;
                    for (unsigned char b : vec) if (b & 1u) ++residentAfter;
                }
                ::munmap(m, static_cast<std::size_t>(sz));
            }
            ++outFiles;
        }
        ::close(fd);
    };
    if (std::filesystem::is_regular_file(root, ec)) evictOne(root);
    else
    {
        for (const auto& entry : std::filesystem::recursive_directory_iterator(root, ec))
        {
            if (entry.is_regular_file(ec)) evictOne(entry.path());
        }
    }
    return { totalPages, residentAfter };
}

// ----------------------------------------------------------------------------
// Deterministic full-content fingerprint (quality-preservation contract)
// ----------------------------------------------------------------------------
static inline uint64_t HashMix(uint64_t h, const void* data, std::size_t n) noexcept
{
    const auto* b = static_cast<const uint8_t*>(data);
    for (std::size_t i = 0; i < n; ++i)
    {
        h ^= b[i];
        h *= 0x100000001b3ull;
    }
    return h;
}

template <typename T>
static inline uint64_t HashPod(uint64_t h, const T& v) noexcept
{
    return HashMix(h, &v, sizeof(T));
}

struct BundleFingerprint
{
    uint64_t Hash = 0;
    uint32_t Placements = 0;
    uint32_t UniqueAssets = 0;
    uint32_t Materials = 0;
    uint64_t SmoothTriangles = 0;
    uint64_t PyramidTriangles = 0;
    uint32_t AreaLights = 0;
    uint32_t IesLights = 0;
    uint32_t Bvh4Nodes = 0;
    uint32_t Bvh4Prims = 0;
};

static BundleFingerprint ComputeFingerprint(const Frontier::GeometricRaster::ShowcaseWorldSceneBundle& b)
{
    BundleFingerprint fp {};
    uint64_t h = 0xcbf29ce484222325ull;
    fp.Placements   = static_cast<uint32_t>(b.Objects.size());
    fp.UniqueAssets = static_cast<uint32_t>(b.DynamicGeometryAssets.size());
    fp.Materials    = b.Scene.MaterialRegister.QuerySlotCount();
    fp.AreaLights   = static_cast<uint32_t>(b.Scene.AreaLights.size());
    fp.IesLights    = static_cast<uint32_t>(b.Scene.PhotometricRadiators.size());
    fp.Bvh4Nodes    = static_cast<uint32_t>(b.Scene.SceneTree.WideEntries.size());
    fp.Bvh4Prims    = static_cast<uint32_t>(b.Scene.SceneTree.Primitives.size());

    h = HashPod(h, fp.Placements);
    h = HashPod(h, fp.UniqueAssets);
    h = HashPod(h, fp.Materials);
    h = HashPod(h, fp.AreaLights);
    h = HashPod(h, fp.IesLights);
    h = HashPod(h, fp.Bvh4Nodes);
    h = HashPod(h, fp.Bvh4Prims);

    for (const auto& a : b.DynamicGeometryAssets)
    {
        if (!a) continue;
        fp.PyramidTriangles += a->Pyramid.Triangles.size();
        const uint64_t pc = a->Pyramid.Positions.size();
        const uint64_t tc = a->Pyramid.Triangles.size();
        const uint64_t cc = a->Pyramid.Clusters.size();
        h = HashPod(h, pc); h = HashPod(h, tc); h = HashPod(h, cc);
        if (pc) h = HashMix(h, a->Pyramid.Positions.data(), pc * sizeof(a->Pyramid.Positions[0]));
        if (tc) h = HashMix(h, a->Pyramid.Triangles.data(), tc * sizeof(a->Pyramid.Triangles[0]));
    }
    for (const auto& o : b.Objects)
    {
        fp.SmoothTriangles += o.LocalSmoothTriangles.size();
        h = HashMix(h, o.StableIdentifier.data(), o.StableIdentifier.size());
        h = HashPod(h, o.CenterWorld);
        h = HashPod(h, o.RotationXDegrees);
        h = HashPod(h, o.RotationYDegrees);
        h = HashPod(h, o.RotationZDegrees);
        h = HashPod(h, o.MaterialSlot);
        const uint64_t sc = o.LocalSmoothTriangles.size();
        h = HashPod(h, sc);
        // Hash every field explicitly (skipping 2 uninitialized trailing padding bytes at offset 74..75 of sizeof=76!)
        for (const auto& t : o.LocalSmoothTriangles)
        {
            h = HashPod(h, t.Corner0);
            h = HashPod(h, t.Corner1);
            h = HashPod(h, t.Corner2);
            h = HashPod(h, t.Normal0);
            h = HashPod(h, t.Normal1);
            h = HashPod(h, t.Normal2);
            h = HashPod(h, t.MaterialSlotOverride);
        }
    }
    for (uint32_t m = 0; m < fp.Materials; ++m)
    {
        const auto& mat = b.Scene.MaterialRegister.InspectAuthoredMaterial(static_cast<uint16_t>(m));
        h = HashMix(h, mat.MaterialName.data(), mat.MaterialName.size());
        h = HashPod(h, mat.Diffuse);
        h = HashPod(h, mat.Specular);
    }
    if (fp.Bvh4Nodes)
    {
        h = HashMix(h, b.Scene.SceneTree.WideEntries.data(), fp.Bvh4Nodes * sizeof(b.Scene.SceneTree.WideEntries[0]));
    }
    if (fp.Bvh4Prims)
    {
        h = HashMix(h, b.Scene.SceneTree.Primitives.data(), fp.Bvh4Prims * sizeof(b.Scene.SceneTree.Primitives[0]));
    }
    h = HashPod(h, b.Scene.Sun);
    h = HashPod(h, b.Scene.SkyRadiance);
    fp.Hash = h;
    return fp;
}

struct RunSample
{
    double WallMs = 0, UserMs = 0, SysMs = 0;
    uint64_t Rchar = 0, Syscr = 0, ReadBytes = 0, MinFlt = 0, MajFlt = 0;
    uint64_t AllocCount = 0, AllocBytes = 0, PeakLive = 0;
    long MaxRssKb = 0;
};

static double Percentile(std::vector<double> v, double p)
{
    if (v.empty()) return 0.0;
    std::sort(v.begin(), v.end());
    const double idx = p * static_cast<double>(v.size() - 1u);
    const std::size_t lo = static_cast<std::size_t>(std::floor(idx));
    const std::size_t hi = std::min(v.size() - 1u, lo + 1u);
    const double frac = idx - static_cast<double>(lo);
    return v[lo] * (1.0 - frac) + v[hi] * frac;
}

static RunSample ExecuteOneLoad(
    const std::filesystem::path& projectRoot,
    AutoSpace::StudioLobbyId lobbyId,
    BundleFingerprint& outFp,
    std::string& outErr)
{
    using namespace AutoSpace;
    Frontier::GeometricRaster::ShowcaseWorldSceneBundle bundle {};
    std::vector<LobbyLoadedCameraPreset> extraCams {};
    LobbyArchiveSummary summary {};

    struct rusage ru0 {}, ru1 {};
    ProcIoSnap io0 = ReadProcIo();
    getrusage(RUSAGE_SELF, &ru0);
    AllocTracker::Reset();
    AllocTracker::Enabled.store(true, std::memory_order_release);
    const auto t0 = std::chrono::steady_clock::now();

    const bool ok = AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk(
        projectRoot, lobbyId, 1280u, 720u, bundle, extraCams, summary, outErr);

    const auto t1 = std::chrono::steady_clock::now();
    AllocTracker::Enabled.store(false, std::memory_order_release);
    getrusage(RUSAGE_SELF, &ru1);
    ProcIoSnap io1 = ReadProcIo();

    if (!ok) return {};

    RunSample s {};
    s.WallMs     = std::chrono::duration<double, std::milli>(t1 - t0).count();
    s.UserMs     = TimevalMs(ru1.ru_utime) - TimevalMs(ru0.ru_utime);
    s.SysMs      = TimevalMs(ru1.ru_stime) - TimevalMs(ru0.ru_stime);
    s.Rchar      = io1.Rchar - io0.Rchar;
    s.Syscr      = io1.Syscr - io0.Syscr;
    s.ReadBytes  = io1.ReadBytes - io0.ReadBytes;
    s.MinFlt     = static_cast<uint64_t>(ru1.ru_minflt - ru0.ru_minflt);
    s.MajFlt     = static_cast<uint64_t>(ru1.ru_majflt - ru0.ru_majflt);
    s.AllocCount = AllocTracker::AllocCount.load(std::memory_order_relaxed);
    s.AllocBytes = AllocTracker::AllocBytes.load(std::memory_order_relaxed);
    s.PeakLive   = static_cast<uint64_t>(std::max<int64_t>(0, AllocTracker::PeakLiveBytes.load(std::memory_order_relaxed)));
    s.MaxRssKb   = ru1.ru_maxrss;

    outFp = ComputeFingerprint(bundle);
    return s;
}

int main(int argc, char** argv)
{
    std::string mode = (argc > 1) ? argv[1] : "warm";
    std::string label = (argc > 2) ? argv[2] : "baseline";
    std::filesystem::path projectRoot = (argc > 3) ? argv[3] : "/tmp/frontier-perf-ws/Projects/AutoSpace";
    int iters = (argc > 4) ? std::atoi(argv[4]) : 10;

    // Ensure clean archive path test dir is isolated from source clone
    const struct { AutoSpace::StudioLobbyId id; const char* name; } lobbies[] = {
        { AutoSpace::StudioLobbyId::StudioLobby1Cyclorama,      "Lobby1_Cyclorama" },
        { AutoSpace::StudioLobbyId::StudioLobby2ForestStage,    "Lobby2_ForestStage" },
        { AutoSpace::StudioLobbyId::StudioLobby3RacingGarage,   "Lobby3_RacingGarage" },
        { AutoSpace::StudioLobbyId::StudioLobby4TrainingGround, "Lobby4_TrainingGround" },
    };

    const auto archiveDir = projectRoot / "AccelerationArchive";
    if (mode == "clean_archive")
    {
        std::error_code ec;
        std::filesystem::remove_all(archiveDir, ec);
        std::cout << "[" << label << "] Removed " << archiveDir << "\n";
        return 0;
    }

    if (mode == "prime_archive")
    {
        for (const auto& l : lobbies)
        {
            BundleFingerprint fp {}; std::string err {};
            RunSample s = ExecuteOneLoad(projectRoot, l.id, fp, err);
            if (!err.empty()) { std::cerr << "FAIL " << l.name << ": " << err << "\n"; return 1; }
            std::cout << "[" << label << "] PRIME " << l.name
                      << " wall=" << std::fixed << std::setprecision(2) << s.WallMs << "ms"
                      << " fp=0x" << std::hex << fp.Hash << std::dec << "\n";
        }
        return 0;
    }

    if (mode == "cold_one")
    {
        int idx = (argc > 5) ? std::atoi(argv[5]) : 0;
        if (idx < 0 || idx >= 4) return 2;
        const auto& l = lobbies[idx];
        std::size_t nFiles = 0;
        auto [totP, resP] = EvictPageCacheTree(projectRoot / "Content", nFiles);
        std::size_t nArc = 0;
        auto [totA, resA] = EvictPageCacheTree(archiveDir, nArc);
        BundleFingerprint fp {}; std::string err {};
        RunSample s = ExecuteOneLoad(projectRoot, l.id, fp, err);
        if (!err.empty()) { std::cerr << "FAIL " << l.name << ": " << err << "\n"; return 1; }
        std::cout << std::fixed << std::setprecision(2)
                  << "COLD|" << label << "|" << l.name
                  << "|wall=" << s.WallMs << "|user=" << s.UserMs << "|sys=" << s.SysMs
                  << "|rchar=" << s.Rchar << "|syscr=" << s.Syscr << "|readB=" << s.ReadBytes
                  << "|minflt=" << s.MinFlt << "|majflt=" << s.MajFlt
                  << "|allocs=" << s.AllocCount << "|allocMB=" << (s.AllocBytes / 1048576.0)
                  << "|peakMB=" << (s.PeakLive / 1048576.0) << "|rssMB=" << (s.MaxRssKb / 1024.0)
                  << "|evictedResPages=" << (resP + resA) << "/" << (totP + totA)
                  << "|fp=0x" << std::hex << fp.Hash << std::dec
                  << "|pl=" << fp.Placements << "|assets=" << fp.UniqueAssets
                  << "|smoothTris=" << fp.SmoothTriangles << "|pyrTris=" << fp.PyramidTriangles
                  << "|bvhNodes=" << fp.Bvh4Nodes << "|bvhPrims=" << fp.Bvh4Prims
                  << "|mats=" << fp.Materials << "|area=" << fp.AreaLights << "|ies=" << fp.IesLights
                  << "\n";
        return 0;
    }

    // Default: "warm" mode — 2 warmup loads per lobby, then `iters` measured loads
    for (const auto& l : lobbies)
    {
        std::string err {};
        BundleFingerprint refFp {};
        for (int w = 0; w < 2; ++w)
        {
            BundleFingerprint wfp {};
            (void)ExecuteOneLoad(projectRoot, l.id, wfp, err);
            if (!err.empty()) { std::cerr << "FAIL " << l.name << ": " << err << "\n"; return 1; }
            if (w == 0) refFp = wfp;
        }
        std::vector<double> walls, users, syss;
        uint64_t sumRchar = 0, sumSyscr = 0, sumReadB = 0, sumAllocs = 0, sumAllocB = 0, maxPeak = 0, sumMinF = 0;
        long maxRss = 0;
        bool fpOk = true;
        for (int i = 0; i < iters; ++i)
        {
            BundleFingerprint fp {};
            RunSample s = ExecuteOneLoad(projectRoot, l.id, fp, err);
            if (!err.empty()) { std::cerr << "FAIL " << l.name << ": " << err << "\n"; return 1; }
            if (fp.Hash != refFp.Hash) fpOk = false;
            walls.push_back(s.WallMs);
            users.push_back(s.UserMs);
            syss.push_back(s.SysMs);
            sumRchar += s.Rchar; sumSyscr += s.Syscr; sumReadB += s.ReadBytes;
            sumAllocs += s.AllocCount; sumAllocB += s.AllocBytes;
            maxPeak = std::max(maxPeak, s.PeakLive);
            sumMinF += s.MinFlt;
            maxRss = std::max(maxRss, s.MaxRssKb);
        }
        const double meanWall = std::accumulate(walls.begin(), walls.end(), 0.0) / static_cast<double>(iters);
        std::cout << std::fixed << std::setprecision(2)
                  << "WARM|" << label << "|" << l.name
                  << "|n=" << iters
                  << "|med=" << Percentile(walls, 0.50)
                  << "|p95=" << Percentile(walls, 0.95)
                  << "|min=" << *std::min_element(walls.begin(), walls.end())
                  << "|mean=" << meanWall
                  << "|userMed=" << Percentile(users, 0.50)
                  << "|sysMed=" << Percentile(syss, 0.50)
                  << "|rcharMB=" << ((sumRchar / (double)iters) / 1048576.0)
                  << "|syscr=" << (sumSyscr / iters)
                  << "|readKB=" << ((sumReadB / (double)iters) / 1024.0)
                  << "|minflt=" << (sumMinF / iters)
                  << "|allocs=" << (sumAllocs / iters)
                  << "|allocMB=" << ((sumAllocB / (double)iters) / 1048576.0)
                  << "|peakMB=" << (maxPeak / 1048576.0)
                  << "|rssMB=" << (maxRss / 1024.0)
                  << "|fpOk=" << (fpOk ? 1 : 0)
                  << "|fp=0x" << std::hex << refFp.Hash << std::dec
                  << "|pl=" << refFp.Placements << "|assets=" << refFp.UniqueAssets
                  << "|smoothTris=" << refFp.SmoothTriangles << "|pyrTris=" << refFp.PyramidTriangles
                  << "|bvhNodes=" << refFp.Bvh4Nodes << "|bvhPrims=" << refFp.Bvh4Prims
                  << "|mats=" << refFp.Materials << "|area=" << refFp.AreaLights << "|ies=" << refFp.IesLights
                  << "\n";
    }
    return 0;
}
