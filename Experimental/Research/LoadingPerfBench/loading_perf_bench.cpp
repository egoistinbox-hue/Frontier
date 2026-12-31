// Controlled, reproducible before/after loading & archive benchmark on real Gen-2 Frontier assets.
// Links unmodified ContentHashCalculator.o, MemoryMappedFileView.o, WideBoundingNetwork.o, ClusterPyramid.o.

#include "Engine/GeometricRaster/GlobalIllumination/CachedLocalSmoothTriangle.h"
#include "Engine/Serialization/Container/BinaryFormatPrimitives.h"
#include "Engine/Serialization/Container/MemoryMappedFileView.h"
#include "Engine/Serialization/DependencyOrder/ContentHashCalculator.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"
#include "Engine/SpatialAcceleration/WideBoundingNetwork.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <dlfcn.h>
#include <fcntl.h>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <mutex>
#include <new>
#include <numeric>
#include <sstream>
#include <string>
#include <sys/resource.h>
#include <thread>
#include <time.h>
#include <unistd.h>
#include <vector>

namespace
{
// ---------- Allocation counter (enabled around single-threaded measurement scopes) ----------
std::atomic<uint64_t> gAllocCount { 0u };
std::atomic<uint64_t> gAllocBytes { 0u };
std::atomic<bool>     gCountAllocs { false };

void ResetAllocCounters() noexcept
{
    gAllocCount.store(0u, std::memory_order_relaxed);
    gAllocBytes.store(0u, std::memory_order_relaxed);
}

struct Stats
{
    double Median = 0.0;
    double P95    = 0.0;
    double Min    = 0.0;
    double Max    = 0.0;
    double Mean   = 0.0;
};

Stats ComputeStats(std::vector<double> Samples)
{
    Stats S {};
    if (Samples.empty()) return S;
    std::sort(Samples.begin(), Samples.end());
    const std::size_t N = Samples.size();
    S.Min = Samples.front();
    S.Max = Samples.back();
    S.Median = (N % 2u == 1u) ? Samples[N / 2u] : 0.5 * (Samples[N / 2u - 1u] + Samples[N / 2u]);
    const double P95Idx = 0.95 * static_cast<double>(N - 1u);
    const std::size_t Lo = static_cast<std::size_t>(std::floor(P95Idx));
    const std::size_t Hi = std::min(N - 1u, Lo + 1u);
    const double Frac = P95Idx - static_cast<double>(Lo);
    S.P95 = Samples[Lo] * (1.0 - Frac) + Samples[Hi] * Frac;
    S.Mean = std::accumulate(Samples.begin(), Samples.end(), 0.0) / static_cast<double>(N);
    return S;
}

double NowMs() noexcept
{
    return std::chrono::duration<double, std::milli>(
               std::chrono::steady_clock::now().time_since_epoch())
        .count();
}

double ProcessCpuMs() noexcept
{
    struct timespec Ts {};
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &Ts);
    return static_cast<double>(Ts.tv_sec) * 1000.0 + static_cast<double>(Ts.tv_nsec) * 1.0e-6;
}

long PeakRssKb() noexcept
{
    struct rusage Ru {};
    getrusage(RUSAGE_SELF, &Ru);
    return Ru.ru_maxrss;
}

struct GeoEntry
{
    std::string RelPath;
    std::string FullPath;
    std::size_t FileSize = 0u;
    std::size_t CpOffset = 0u;
    std::size_t CpLength = 0u;
    std::size_t PgnOffset = 0u;
    std::size_t PgnLength = 0u;
};

std::vector<GeoEntry> LoadManifest(const std::string& Path)
{
    std::vector<GeoEntry> Out;
    std::ifstream In(Path);
    std::string Line;
    while (std::getline(In, Line))
    {
        if (Line.empty()) continue;
        std::istringstream Iss(Line);
        GeoEntry E {};
        std::getline(Iss, E.RelPath, '\t');
        std::getline(Iss, E.FullPath, '\t');
        Iss >> E.FileSize >> E.CpOffset >> E.CpLength >> E.PgnOffset >> E.PgnLength;
        Out.push_back(std::move(E));
    }
    return Out;
}

// Dynamic loaders for system libxxhash0 & libzstd1
using Xxh64Fn = uint64_t (*)(const void*, std::size_t, uint64_t);
using ZstdBoundFn = std::size_t (*)(std::size_t);
using ZstdCompFn = std::size_t (*)(void*, std::size_t, const void*, std::size_t, int);
using ZstdDecompFn = std::size_t (*)(void*, std::size_t, const void*, std::size_t);
using ZstdIsErrFn = unsigned (*)(std::size_t);

Xxh64Fn      gXxh64      = nullptr;
ZstdBoundFn  gZstdBound  = nullptr;
ZstdCompFn   gZstdComp   = nullptr;
ZstdDecompFn gZstdDecomp = nullptr;
ZstdIsErrFn  gZstdIsErr  = nullptr;

uint64_t FastXxh64(const void* Ptr, std::size_t Len, uint64_t Seed = 0u) noexcept
{
    if (gXxh64 != nullptr) return gXxh64(Ptr, Len, Seed);
    return Frontier::Serialization::ComputeXxHash64(
        { reinterpret_cast<const std::byte*>(Ptr), Len }, Seed);
}

// ---------- Optimized bulk-memcpy ClusterPyramid deserializer ----------
bool DeserializeClusterPyramidBulk(
    std::span<const std::byte> RawBytes,
    Frontier::SpatialAcceleration::ClusterPyramid& Out)
{
    using namespace Frontier::SpatialAcceleration;
    Out.Reset();
    std::span<const std::byte> Cursor = RawBytes;
    uint32_t Magic = 0u, Version = 0u, PosCount = 0u, TriCount = 0u, ClsCount = 0u;
    constexpr uint32_t ClusterBinaryMagic   = 0x434C5059u; // "CLPY"
    constexpr uint32_t ClusterBinaryVersion = 2u;
    if (!Frontier::Serialization::ReadPodBytes(Cursor, Magic) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Version) ||
        Magic != ClusterBinaryMagic || (Version != 1u && Version != ClusterBinaryVersion) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Out.HierarchyDepth) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Out.FinestClusterCount) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, PosCount) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, TriCount) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, ClsCount))
    {
        return false;
    }
    if (Version >= 2u && !Frontier::Serialization::ReadPodBytes(Cursor, Out.CoarsestAllowedLevel))
    {
        Out.Reset();
        return false;
    }
    const std::size_t PosBytes = static_cast<std::size_t>(PosCount) * sizeof(Frontier::Mathematics::Axis3D);
    const std::size_t TriBytes = static_cast<std::size_t>(TriCount) * sizeof(ClusterTriangleEntry);
    const std::size_t ClsBytes = static_cast<std::size_t>(ClsCount) * sizeof(ClusterHeaderEntry);
    if (Cursor.size() < PosBytes + TriBytes + ClsBytes)
    {
        Out.Reset();
        return false;
    }
    Out.Positions.resize(PosCount);
    Out.Triangles.resize(TriCount);
    Out.Clusters.resize(ClsCount);
    if (PosBytes > 0u) std::memcpy(Out.Positions.data(), Cursor.data(), PosBytes);
    Cursor = Cursor.subspan(PosBytes);
    if (TriBytes > 0u) std::memcpy(Out.Triangles.data(), Cursor.data(), TriBytes);
    Cursor = Cursor.subspan(TriBytes);
    if (ClsBytes > 0u) std::memcpy(Out.Clusters.data(), Cursor.data(), ClsBytes);
    for (uint32_t Idx = 0u; Idx < ClsCount; ++Idx)
    {
        ClusterHeaderEntry& Cls = Out.Clusters[Idx];
        if (Cls.SelfLodSphereRadiusMeters <= 0.0f)
        {
            Cls.SelfLodSphereCenter       = Cls.SphereCenter;
            Cls.SelfLodSphereRadiusMeters = Cls.SphereRadiusMeters;
        }
        if (Cls.CoarserGroupSphereRadiusMeters <= 0.0f)
        {
            Cls.CoarserGroupSphereCenter       = Cls.SphereCenter;
            Cls.CoarserGroupSphereRadiusMeters = Cls.SphereRadiusMeters;
        }
    }
    return true;
}

// ---------- Optimized bulk-memcpy WideBoundingNetwork deserializer ----------
bool DeserializeWideTreeBulk(
    std::span<const std::byte> RawBytes,
    Frontier::SpatialAcceleration::WideBoundingNetwork& Out)
{
    using namespace Frontier::SpatialAcceleration;
    Out.Reset();
    std::span<const std::byte> Cursor = RawBytes;
    uint32_t Magic = 0u, Version = 0u, EntryCount = 0u, PrimCount = 0u;
    constexpr uint32_t WideTreeBinaryMagic   = 0x34485642u; // 'BVH4'
    constexpr uint32_t WideTreeBinaryVersion = 1u;
    if (!Frontier::Serialization::ReadPodBytes(Cursor, Magic) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Version) ||
        Magic != WideTreeBinaryMagic || Version != WideTreeBinaryVersion ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Out.RootBoundsMin) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Out.RootBoundsMax) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, Out.MaxTreeDepth) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, EntryCount) ||
        !Frontier::Serialization::ReadPodBytes(Cursor, PrimCount))
    {
        return false;
    }
    const std::size_t EntryBytes = static_cast<std::size_t>(EntryCount) * sizeof(WideTreeEntry);
    const std::size_t PrimBytes  = static_cast<std::size_t>(PrimCount) * sizeof(RayTrianglePrimitive);
    if (Cursor.size() < EntryBytes + PrimBytes)
    {
        Out.Reset();
        return false;
    }
    Out.WideEntries.resize(EntryCount);
    Out.Primitives.resize(PrimCount);
    if (EntryBytes > 0u) std::memcpy(Out.WideEntries.data(), Cursor.data(), EntryBytes);
    Cursor = Cursor.subspan(EntryBytes);
    if (PrimBytes > 0u) std::memcpy(Out.Primitives.data(), Cursor.data(), PrimBytes);
    return true;
}

uint64_t DigestPyramid(const Frontier::SpatialAcceleration::ClusterPyramid& P) noexcept
{
    uint64_t H = 0x2f7c1e5b9a3d8847ull;
    H = FastXxh64(P.Positions.data(), P.Positions.size() * sizeof(Frontier::Mathematics::Axis3D), H);
    H = FastXxh64(P.Triangles.data(), P.Triangles.size() * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry), H);
    H = FastXxh64(P.Clusters.data(),  P.Clusters.size()  * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry), H);
    return H;
}

uint64_t DigestPyramidPortable(const Frontier::SpatialAcceleration::ClusterPyramid& P) noexcept
{
    uint64_t H = 0x2f7c1e5b9a3d8847ull;
    const auto Mix = [&](const void* Ptr, std::size_t Bytes)
    {
        H = Frontier::Serialization::ComputeXxHash64(
            { reinterpret_cast<const std::byte*>(Ptr), Bytes }, H + Bytes);
    };
    Mix(P.Positions.data(), P.Positions.size() * sizeof(Frontier::Mathematics::Axis3D));
    Mix(P.Triangles.data(), P.Triangles.size() * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry));
    Mix(P.Clusters.data(),  P.Clusters.size()  * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry));
    Mix(&P.HierarchyDepth, sizeof(P.HierarchyDepth));
    Mix(&P.FinestClusterCount, sizeof(P.FinestClusterCount));
    Mix(&P.CoarsestAllowedLevel, sizeof(P.CoarsestAllowedLevel));
    return H;
}

// ---------- Smooth triangle extraction (matches LobbyGeometrySequence.h) ----------
void ExtractSmoothTriangles(
    const Frontier::SpatialAcceleration::ClusterPyramid& Pyramid,
    std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>& Out)
{
    using namespace Frontier::Mathematics;
    using namespace Frontier::SpatialAcceleration;
    Out.clear();
    std::size_t Count = 0u;
    for (const auto& C : Pyramid.Clusters)
        if (C.HierarchyLevel == 0u) Count += C.TriangleCount;
    Out.reserve(Count);
    for (const auto& C : Pyramid.Clusters)
    {
        if (C.HierarchyLevel != 0u) continue;
        for (uint32_t T = 0u; T < C.TriangleCount; ++T)
        {
            const auto& Tri = Pyramid.Triangles[C.TriangleStartOffset + T];
            const Axis3D P0 = Pyramid.Positions[Tri.VertexIndex0];
            const Axis3D P1 = Pyramid.Positions[Tri.VertexIndex1];
            const Axis3D P2 = Pyramid.Positions[Tri.VertexIndex2];
            const Axis3D CrossN = EvaluateCross(P1 - P0, P2 - P0);
            if (EvaluateLengthSquared(CrossN) <= 1.0e-12f) continue;
            const Axis3D FlatN = NormalizeAxis(CrossN, { 0.0f, 0.0f, 1.0f });
            Frontier::GeometricRaster::CachedLocalSmoothTriangle E {};
            E.Corner0 = P0; E.Corner1 = P1; E.Corner2 = P2;
            E.Normal0 = (Tri.PackedNormal0 != 0u) ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal0), FlatN) : FlatN;
            E.Normal1 = (Tri.PackedNormal1 != 0u) ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal1), FlatN) : FlatN;
            E.Normal2 = (Tri.PackedNormal2 != 0u) ? NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal2), FlatN) : FlatN;
            E.MaterialSlotOverride = (Tri.MaterialOrdinal != 0u) ? static_cast<uint16_t>(Tri.MaterialOrdinal) : static_cast<uint16_t>(0xFFFFu);
            Out.push_back(E);
        }
    }
}

// ---------- DecodePolygonNetworkBinary (baseline per-face alloc vs hoisted scratch) ----------
struct PgnStats { uint64_t Verts = 0u; uint64_t Faces = 0u; uint64_t Digest = 0u; };

PgnStats DecodePgnBaseline(const std::vector<std::vector<std::byte>>& Payloads)
{
    PgnStats S {};
    uint64_t Digest = 0x12345678ull;
    for (const auto& Raw : Payloads)
    {
        std::span<const std::byte> Cur = Raw;
        uint32_t Magic = 0u, Ver = 0u, VCount = 0u, FCount = 0u;
        uint64_t R1 = 0u, R2 = 0u, R3 = 0u;
        if (!Frontier::Serialization::ReadPodBytes(Cur, Magic) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Ver) ||
            Magic != 0x314E4750u || Ver != 1u ||
            !Frontier::Serialization::ReadPodBytes(Cur, VCount) ||
            !Frontier::Serialization::ReadPodBytes(Cur, FCount) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R1) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R2) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R3)) continue;
        std::vector<Frontier::Mathematics::Axis3D> Verts(VCount);
        for (uint32_t I = 0u; I < VCount; ++I)
            (void)Frontier::Serialization::ReadPodBytes(Cur, Verts[I]);
        S.Verts += VCount;
        S.Faces += FCount;
        for (uint32_t F = 0u; F < FCount; ++F)
        {
            uint16_t Corners = 0u, Layer = 0u, Part = 0u;
            Frontier::Mathematics::Axis3D Alb {};
            float Met = 0.0f, Rgh = 0.0f, Spc = 0.0f, Mcb = 0.0f;
            uint16_t Slot = 0u;
            (void)Frontier::Serialization::ReadPodBytes(Cur, Corners);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Layer);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Part);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Alb);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Met);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Rgh);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Spc);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Mcb);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Slot);
            // Matches GeometryCodec.cpp:114-116: 3 heap allocations per face!
            std::vector<uint32_t> LoopV(Corners);
            std::vector<Frontier::Mathematics::UVAxes> LoopUV(Corners);
            std::vector<uint8_t> LoopMask(Corners);
            for (uint16_t K = 0u; K < Corners; ++K)
            {
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopV[K]);
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopUV[K]);
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopMask[K]);
                Digest ^= static_cast<uint64_t>(LoopV[K]) + LoopMask[K];
                Digest *= 0x100000001b3ull;
            }
        }
    }
    S.Digest = Digest;
    return S;
}

PgnStats DecodePgnHoisted(const std::vector<std::vector<std::byte>>& Payloads)
{
    PgnStats S {};
    uint64_t Digest = 0x12345678ull;
    std::vector<uint32_t> LoopV;
    std::vector<Frontier::Mathematics::UVAxes> LoopUV;
    std::vector<uint8_t> LoopMask;
    LoopV.reserve(64u);
    LoopUV.reserve(64u);
    LoopMask.reserve(64u);
    for (const auto& Raw : Payloads)
    {
        std::span<const std::byte> Cur = Raw;
        uint32_t Magic = 0u, Ver = 0u, VCount = 0u, FCount = 0u;
        uint64_t R1 = 0u, R2 = 0u, R3 = 0u;
        if (!Frontier::Serialization::ReadPodBytes(Cur, Magic) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Ver) ||
            Magic != 0x314E4750u || Ver != 1u ||
            !Frontier::Serialization::ReadPodBytes(Cur, VCount) ||
            !Frontier::Serialization::ReadPodBytes(Cur, FCount) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R1) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R2) ||
            !Frontier::Serialization::ReadPodBytes(Cur, R3)) continue;
        std::vector<Frontier::Mathematics::Axis3D> Verts(VCount);
        const std::size_t VBytes = static_cast<std::size_t>(VCount) * sizeof(Frontier::Mathematics::Axis3D);
        if (Cur.size() >= VBytes && VBytes > 0u) std::memcpy(Verts.data(), Cur.data(), VBytes);
        Cur = Cur.subspan(VBytes);
        S.Verts += VCount;
        S.Faces += FCount;
        for (uint32_t F = 0u; F < FCount; ++F)
        {
            uint16_t Corners = 0u, Layer = 0u, Part = 0u;
            Frontier::Mathematics::Axis3D Alb {};
            float Met = 0.0f, Rgh = 0.0f, Spc = 0.0f, Mcb = 0.0f;
            uint16_t Slot = 0u;
            (void)Frontier::Serialization::ReadPodBytes(Cur, Corners);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Layer);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Part);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Alb);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Met);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Rgh);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Spc);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Mcb);
            (void)Frontier::Serialization::ReadPodBytes(Cur, Slot);
            LoopV.resize(Corners);
            LoopUV.resize(Corners);
            LoopMask.resize(Corners);
            for (uint16_t K = 0u; K < Corners; ++K)
            {
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopV[K]);
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopUV[K]);
                (void)Frontier::Serialization::ReadPodBytes(Cur, LoopMask[K]);
                Digest ^= static_cast<uint64_t>(LoopV[K]) + LoopMask[K];
                Digest *= 0x100000001b3ull;
            }
        }
    }
    S.Digest = Digest;
    return S;
}

void PrintStatRow(const std::string& Name, const Stats& S, uint64_t Allocs = 0u, uint64_t Bytes = 0u, double BaseMed = 0.0)
{
    std::printf("  \"%s\": {\"median_ms\": %.4f, \"p95_ms\": %.4f, \"min_ms\": %.4f, \"max_ms\": %.4f, \"mean_ms\": %.4f",
                Name.c_str(), S.Median, S.P95, S.Min, S.Max, S.Mean);
    if (Allocs > 0u) std::printf(", \"alloc_count\": %llu, \"alloc_bytes\": %llu", (unsigned long long)Allocs, (unsigned long long)Bytes);
    if (BaseMed > 0.0) std::printf(", \"speedup\": %.3f, \"delta_pct\": %.2f", BaseMed / S.Median, (S.Median - BaseMed) / BaseMed * 100.0);
    std::printf("}");
}

// Reads entire file via ifstream into zero-init vector (mirrors SpaceContainerDecoder::DecodeFromFile)
bool ReadFileIfstream(const std::string& Path, std::vector<std::byte>& Out)
{
    std::ifstream In(Path, std::ios::binary | std::ios::ate);
    if (!In.is_open()) return false;
    const auto Len = In.tellg();
    if (Len <= 0) return false;
    Out.resize(static_cast<std::size_t>(Len));
    In.seekg(0, std::ios::beg);
    In.read(reinterpret_cast<char*>(Out.data()), Len);
    return In.good() || In.eof();
}

} // namespace

// Global new/delete overrides to measure exact heap allocation counts & bytes
void* operator new(std::size_t Size)
{
    if (gCountAllocs.load(std::memory_order_relaxed))
    {
        gAllocCount.fetch_add(1u, std::memory_order_relaxed);
        gAllocBytes.fetch_add(Size, std::memory_order_relaxed);
    }
    void* P = std::malloc(Size == 0u ? 1u : Size);
    if (!P) throw std::bad_alloc();
    return P;
}
void operator delete(void* P) noexcept { std::free(P); }
void operator delete(void* P, std::size_t) noexcept { std::free(P); }

int main()
{
    // Load system libxxhash.so.0 and libzstd.so.1
    if (void* H = dlopen("libxxhash.so.0", RTLD_LAZY))
        gXxh64 = reinterpret_cast<Xxh64Fn>(dlsym(H, "XXH64"));
    if (void* H = dlopen("libzstd.so.1", RTLD_LAZY))
    {
        gZstdBound  = reinterpret_cast<ZstdBoundFn>(dlsym(H, "ZSTD_compressBound"));
        gZstdComp   = reinterpret_cast<ZstdCompFn>(dlsym(H, "ZSTD_compress"));
        gZstdDecomp = reinterpret_cast<ZstdDecompFn>(dlsym(H, "ZSTD_decompress"));
        gZstdIsErr  = reinterpret_cast<ZstdIsErrFn>(dlsym(H, "ZSTD_isError"));
    }

    const auto L1 = LoadManifest("/tmp/perf_bench/StudioLobby1Cyclorama.tsv");
    const auto All = LoadManifest("/tmp/perf_bench/all_geometry.tsv");
    constexpr int Reps = 25;

    // Preload raw ClusterPyramid & PolygonNetwork slices for in-memory experiments
    std::vector<std::vector<std::byte>> L1CpRaw(L1.size());
    std::vector<std::vector<std::byte>> AllPgnRaw(All.size());
    std::size_t L1TotalFileBytes = 0u, L1TotalCpBytes = 0u;
    for (std::size_t I = 0u; I < L1.size(); ++I)
    {
        std::vector<std::byte> Buf;
        (void)ReadFileIfstream(L1[I].FullPath, Buf);
        L1TotalFileBytes += Buf.size();
        L1TotalCpBytes += L1[I].CpLength;
        L1CpRaw[I].assign(Buf.begin() + L1[I].CpOffset, Buf.begin() + L1[I].CpOffset + L1[I].CpLength);
    }
    for (std::size_t I = 0u; I < All.size(); ++I)
    {
        std::vector<std::byte> Buf;
        (void)ReadFileIfstream(All[I].FullPath, Buf);
        AllPgnRaw[I].assign(Buf.begin() + All[I].PgnOffset, Buf.begin() + All[I].PgnOffset + All[I].PgnLength);
    }

    std::printf("{\n");
    std::printf("  \"meta\": {\"lobby1_unique_files\": %zu, \"lobby1_file_bytes\": %zu, \"lobby1_cp_bytes\": %zu, \"all_files\": %zu, \"reps\": %d, \"libxxhash_loaded\": %s, \"libzstd_loaded\": %s, \"hw_threads\": %u},\n",
                L1.size(), L1TotalFileBytes, L1TotalCpBytes, All.size(), Reps,
                gXxh64 ? "true" : "false", gZstdComp ? "true" : "false", std::thread::hardware_concurrency());

    // =========================================================================
    // EXP 1: ClusterPyramid & WideBoundingNetwork Deserialization (per-record vs bulk memcpy)
    // =========================================================================
    std::vector<double> E1Base, E1Bulk;
    uint64_t E1BaseDigest = 0u, E1BulkDigest = 0u;
    uint64_t E1TotalTris = 0u, E1TotalPos = 0u, E1TotalCls = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        // Interleaved order
        auto RunBase = [&]() {
            double T0 = NowMs();
            uint64_t D = 0u;
            uint64_t Tr = 0u, Po = 0u, Cl = 0u;
            Frontier::SpatialAcceleration::ClusterPyramid P {};
            for (const auto& Raw : L1CpRaw)
            {
                (void)P.DeserializeFromBinaryBytes(Raw);
                D ^= DigestPyramid(P);
                D *= 0x100000001b3ull;
                Tr += P.Triangles.size(); Po += P.Positions.size(); Cl += P.Clusters.size();
            }
            E1Base.push_back(NowMs() - T0);
            E1BaseDigest = D; E1TotalTris = Tr; E1TotalPos = Po; E1TotalCls = Cl;
        };
        auto RunBulk = [&]() {
            double T0 = NowMs();
            uint64_t D = 0u;
            Frontier::SpatialAcceleration::ClusterPyramid P {};
            for (const auto& Raw : L1CpRaw)
            {
                (void)DeserializeClusterPyramidBulk(Raw, P);
                D ^= DigestPyramid(P);
                D *= 0x100000001b3ull;
            }
            E1Bulk.push_back(NowMs() - T0);
            E1BulkDigest = D;
        };
        if (R % 2 == 0) { RunBase(); RunBulk(); } else { RunBulk(); RunBase(); }
    }
    // Also subtract digest cost to isolate pure Deserialize!
    std::vector<double> E1BasePure, E1BulkPure;
    for (int R = 0; R < Reps; ++R)
    {
        auto RunBase = [&]() {
            double T0 = NowMs();
            uint64_t Sink = 0u;
            for (const auto& Raw : L1CpRaw)
            {
                Frontier::SpatialAcceleration::ClusterPyramid P {};
                (void)P.DeserializeFromBinaryBytes(Raw);
                Sink += P.Triangles.size();
            }
            if (Sink == 0u) std::abort();
            E1BasePure.push_back(NowMs() - T0);
        };
        auto RunBulk = [&]() {
            double T0 = NowMs();
            uint64_t Sink = 0u;
            for (const auto& Raw : L1CpRaw)
            {
                Frontier::SpatialAcceleration::ClusterPyramid P {};
                (void)DeserializeClusterPyramidBulk(Raw, P);
                Sink += P.Triangles.size();
            }
            if (Sink == 0u) std::abort();
            E1BulkPure.push_back(NowMs() - T0);
        };
        if (R % 2 == 0) { RunBase(); RunBulk(); } else { RunBulk(); RunBase(); }
    }

    // WideBoundingNetwork: build real tree from real Lobby-1 level-0 triangles (subset or full!)
    std::vector<Frontier::SpatialAcceleration::RayTrianglePrimitive> WorldPrims;
    std::vector<Frontier::SpatialAcceleration::ClusterPyramid> L1Pyramids(L1.size());
    for (std::size_t I = 0u; I < L1.size(); ++I)
    {
        (void)DeserializeClusterPyramidBulk(L1CpRaw[I], L1Pyramids[I]);
        const auto& P = L1Pyramids[I];
        for (const auto& C : P.Clusters)
        {
            if (C.HierarchyLevel != 0u) continue;
            for (uint32_t T = 0u; T < C.TriangleCount; ++T)
            {
                const auto& Tri = P.Triangles[C.TriangleStartOffset + T];
                Frontier::SpatialAcceleration::RayTrianglePrimitive RP {};
                RP.Corner0 = P.Positions[Tri.VertexIndex0];
                RP.Edge01  = P.Positions[Tri.VertexIndex1] - RP.Corner0;
                RP.Edge02  = P.Positions[Tri.VertexIndex2] - RP.Corner0;
                RP.SourceFaceIndex = Tri.SourceFaceIndex;
                RP.PrimitiveOrdinal = static_cast<uint32_t>(WorldPrims.size());
                WorldPrims.push_back(RP);
            }
        }
    }
    Frontier::SpatialAcceleration::WideBoundingNetwork Tree {};
    double TreeBuildT0 = NowMs();
    (void)Tree.BuildFromTrianglePrimitives(WorldPrims);
    double TreeBuildMs = NowMs() - TreeBuildT0;
    const auto TreeBytes = Tree.SerializeToBinaryBytes();

    std::vector<double> WbnBase, WbnBulk;
    uint64_t WbnBaseD = 0u, WbnBulkD = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        auto RunB = [&]() {
            double T0 = NowMs();
            Frontier::SpatialAcceleration::WideBoundingNetwork W {};
            (void)W.DeserializeFromBinaryBytes(TreeBytes);
            WbnBase.push_back(NowMs() - T0);
            WbnBaseD = FastXxh64(W.WideEntries.data(), W.WideEntries.size() * sizeof(W.WideEntries[0]), 0u) ^
                       FastXxh64(W.Primitives.data(), W.Primitives.size() * sizeof(W.Primitives[0]), 1u);
        };
        auto RunK = [&]() {
            double T0 = NowMs();
            Frontier::SpatialAcceleration::WideBoundingNetwork W {};
            (void)DeserializeWideTreeBulk(TreeBytes, W);
            WbnBulk.push_back(NowMs() - T0);
            WbnBulkD = FastXxh64(W.WideEntries.data(), W.WideEntries.size() * sizeof(W.WideEntries[0]), 0u) ^
                       FastXxh64(W.Primitives.data(), W.Primitives.size() * sizeof(W.Primitives[0]), 1u);
        };
        if (R % 2 == 0) { RunB(); RunK(); } else { RunK(); RunB(); }
    }

    auto S1B = ComputeStats(E1BasePure), S1K = ComputeStats(E1BulkPure);
    auto SWB = ComputeStats(WbnBase), SWK = ComputeStats(WbnBulk);
    std::printf("  \"exp1_deserialization\": {\n");
    std::printf("    \"lobby1_unique_positions\": %llu, \"lobby1_unique_triangles\": %llu, \"lobby1_unique_clusters\": %llu,\n",
                (unsigned long long)E1TotalPos, (unsigned long long)E1TotalTris, (unsigned long long)E1TotalCls);
    std::printf("    \"pyramid_digest_match\": %s, \"pyramid_digest\": \"0x%016llx\",\n",
                E1BaseDigest == E1BulkDigest ? "true" : "false", (unsigned long long)E1BaseDigest);
    PrintStatRow("pyramid_baseline_per_record", S1B); std::printf(",\n");
    PrintStatRow("pyramid_bulk_memcpy", S1K, 0u, 0u, S1B.Median); std::printf(",\n");
    std::printf("    \"world_tree_build_ms\": %.3f, \"world_tree_bytes\": %zu, \"world_tree_entries\": %zu, \"world_tree_prims\": %zu, \"world_tree_digest_match\": %s,\n",
                TreeBuildMs, TreeBytes.size(), Tree.WideEntries.size(), Tree.Primitives.size(),
                WbnBaseD == WbnBulkD ? "true" : "false");
    PrintStatRow("wbn_baseline_per_record", SWB); std::printf(",\n");
    PrintStatRow("wbn_bulk_memcpy", SWK, 0u, 0u, SWB.Median); std::printf("\n  },\n");

    // =========================================================================
    // EXP 2: Container File Read + Checksum + Section Copy Elimination (Lobby 1 = 36 files)
    // =========================================================================
    std::vector<double> E2IfstreamCopy, E2IfstreamSpan, E2MmapPortable, E2MmapLibxxh;
    uint64_t E2AllocA = 0u, E2BytesA = 0u, E2AllocB = 0u, E2BytesB = 0u, E2AllocC = 0u, E2BytesC = 0u, E2AllocD = 0u, E2BytesD = 0u;
    uint64_t E2DigestA = 0u, E2DigestD = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        auto RunA = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); uint64_t D = 0u;
            for (const auto& E : L1)
            {
                std::vector<std::byte> Buf;
                (void)ReadFileIfstream(E.FullPath, Buf);
                auto Slice = std::span<const std::byte>(Buf).subspan(E.CpOffset, E.CpLength);
                D ^= Frontier::Serialization::ComputeXxHash64(Slice);
                // Matches SpaceContainerCodec.cpp:618 Block.PayloadBytes.assign(...)
                std::vector<std::byte> Copy(Slice.begin(), Slice.end());
                D ^= static_cast<uint64_t>(Copy.size());
            }
            E2IfstreamCopy.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E2AllocA = gAllocCount.load(); E2BytesA = gAllocBytes.load(); }
            E2DigestA = D;
        };
        auto RunB = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); uint64_t D = 0u;
            for (const auto& E : L1)
            {
                std::vector<std::byte> Buf;
                (void)ReadFileIfstream(E.FullPath, Buf);
                auto Slice = std::span<const std::byte>(Buf).subspan(E.CpOffset, E.CpLength);
                D ^= Frontier::Serialization::ComputeXxHash64(Slice);
                D ^= static_cast<uint64_t>(Slice.size());
            }
            E2IfstreamSpan.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E2AllocB = gAllocCount.load(); E2BytesB = gAllocBytes.load(); }
        };
        auto RunC = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); uint64_t D = 0u;
            for (const auto& E : L1)
            {
                Frontier::Serialization::MemoryMappedFileView View;
                std::string Diag;
                (void)View.Open(E.FullPath, Diag);
                auto Slice = View.InspectSlice(E.CpOffset, E.CpLength);
                D ^= Frontier::Serialization::ComputeXxHash64(Slice);
                D ^= static_cast<uint64_t>(Slice.size());
            }
            E2MmapPortable.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E2AllocC = gAllocCount.load(); E2BytesC = gAllocBytes.load(); }
        };
        auto RunD = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); uint64_t D = 0u;
            for (const auto& E : L1)
            {
                Frontier::Serialization::MemoryMappedFileView View;
                std::string Diag;
                (void)View.Open(E.FullPath, Diag);
                auto Slice = View.InspectSlice(E.CpOffset, E.CpLength);
                D ^= FastXxh64(Slice.data(), Slice.size(), 0u);
                D ^= static_cast<uint64_t>(Slice.size());
            }
            E2MmapLibxxh.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E2AllocD = gAllocCount.load(); E2BytesD = gAllocBytes.load(); }
            E2DigestD = D;
        };
        if (R % 2 == 0) { RunA(); RunB(); RunC(); RunD(); } else { RunD(); RunC(); RunB(); RunA(); }
    }
    auto S2A = ComputeStats(E2IfstreamCopy), S2B = ComputeStats(E2IfstreamSpan);
    auto S2C = ComputeStats(E2MmapPortable), S2D = ComputeStats(E2MmapLibxxh);
    std::printf("  \"exp2_container_io_checksum\": {\n");
    std::printf("    \"digest_match\": %s,\n", E2DigestA == E2DigestD ? "true" : "false");
    PrintStatRow("ifstream_plus_section_copy_portable_xxh", S2A, E2AllocA, E2BytesA); std::printf(",\n");
    PrintStatRow("ifstream_zero_copy_span_portable_xxh", S2B, E2AllocB, E2BytesB, S2A.Median); std::printf(",\n");
    PrintStatRow("mmap_zero_copy_span_portable_xxh", S2C, E2AllocC, E2BytesC, S2A.Median); std::printf(",\n");
    PrintStatRow("mmap_zero_copy_span_libxxhash", S2D, E2AllocD, E2BytesD, S2A.Median); std::printf("\n  },\n");

    // =========================================================================
    // EXP 3: PolygonNetwork per-face heap allocs (all 96 real sections)
    // =========================================================================
    std::vector<double> E3Base, E3Opt;
    PgnStats P3B {}, P3O {};
    uint64_t E3AllocB = 0u, E3BytesB = 0u, E3AllocO = 0u, E3BytesO = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        auto RunB = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); P3B = DecodePgnBaseline(AllPgnRaw);
            E3Base.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E3AllocB = gAllocCount.load(); E3BytesB = gAllocBytes.load(); }
        };
        auto RunO = [&]() {
            if (R == Reps - 1) { ResetAllocCounters(); gCountAllocs.store(true); }
            double T0 = NowMs(); P3O = DecodePgnHoisted(AllPgnRaw);
            E3Opt.push_back(NowMs() - T0);
            if (R == Reps - 1) { gCountAllocs.store(false); E3AllocO = gAllocCount.load(); E3BytesO = gAllocBytes.load(); }
        };
        if (R % 2 == 0) { RunB(); RunO(); } else { RunO(); RunB(); }
    }
    auto S3B = ComputeStats(E3Base), S3O = ComputeStats(E3Opt);
    std::printf("  \"exp3_polygon_network_allocs\": {\n");
    std::printf("    \"verts\": %llu, \"faces\": %llu, \"digest_match\": %s,\n",
                (unsigned long long)P3B.Verts, (unsigned long long)P3B.Faces,
                P3B.Digest == P3O.Digest ? "true" : "false");
    PrintStatRow("baseline_per_face_vectors", S3B, E3AllocB, E3BytesB); std::printf(",\n");
    PrintStatRow("hoisted_scratch_vectors", S3O, E3AllocO, E3BytesO, S3B.Median); std::printf("\n  },\n");

    // =========================================================================
    // EXP 4: WorldAccelerationArchive SmoothTriangles raw retrieval & mutex contention
    // =========================================================================
    using SmoothTri = Frontier::GeometricRaster::CachedLocalSmoothTriangle;
    struct SmoothEntry { uint64_t Offset; uint64_t Bytes; std::size_t Count; uint64_t Digest; };
    const std::string ArchivePath = "/tmp/perf_bench/l1_smooth.rawarc";
    std::vector<SmoothEntry> SmoothDir;
    std::size_t SmoothTotalBytes = 0u, SmoothTotalTris = 0u;
    double SmoothExtractMs = 0.0;
    {
        std::ofstream Out(ArchivePath, std::ios::binary | std::ios::trunc);
        uint64_t Off = 0u;
        std::vector<SmoothTri> Buf;
        for (std::size_t I = 0u; I < L1Pyramids.size(); ++I)
        {
            double T0 = NowMs();
            ExtractSmoothTriangles(L1Pyramids[I], Buf);
            SmoothExtractMs += (NowMs() - T0);
            const uint64_t B = Buf.size() * sizeof(SmoothTri);
            const uint64_t D = FastXxh64(Buf.data(), B, 0u);
            Out.write(reinterpret_cast<const char*>(Buf.data()), static_cast<std::streamsize>(B));
            SmoothDir.push_back({ Off, B, Buf.size(), D });
            Off += B;
            SmoothTotalBytes += B;
            SmoothTotalTris += Buf.size();
        }
    }
    int ArcFd = ::open(ArchivePath.c_str(), O_RDONLY);
    Frontier::Serialization::MemoryMappedFileView ArcMap;
    { std::string D; (void)ArcMap.Open(ArchivePath, D); }

    auto RunSmoothBaseline = [&](int Threads, uint64_t& OutD, uint64_t& OutLockWaitNs) -> double
    {
        std::ifstream Stream(ArchivePath, std::ios::binary);
        std::mutex Mtx;
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        std::atomic<uint64_t> WaitNs { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= SmoothDir.size()) break;
                const auto& E = SmoothDir[I];
                // Mirrors WorldAccelerationArchive.cpp:372-385 + 483-489 + DerivedArchiveMutex
                auto W0 = std::chrono::steady_clock::now();
                std::lock_guard Lock(Mtx);
                auto W1 = std::chrono::steady_clock::now();
                WaitNs.fetch_add(std::chrono::duration_cast<std::chrono::nanoseconds>(W1 - W0).count(), std::memory_order_relaxed);
                Stream.clear();
                Stream.seekg(static_cast<std::streamoff>(E.Offset), std::ios::beg);
                std::vector<std::byte> Packed(E.Bytes);
                Stream.read(reinterpret_cast<char*>(Packed.data()), static_cast<std::streamsize>(E.Bytes));
                std::vector<std::byte> Unpacked(E.Bytes);
                std::memcpy(Unpacked.data(), Packed.data(), E.Bytes);
                std::vector<SmoothTri> OutTris(E.Count);
                std::memcpy(OutTris.data(), Unpacked.data(), E.Bytes);
                Digest.fetch_xor(FastXxh64(OutTris.data(), E.Bytes, 0u), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        OutLockWaitNs = WaitNs.load();
        return NowMs() - T0;
    };

    auto RunSmoothPread = [&](int Threads, uint64_t& OutD) -> double
    {
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= SmoothDir.size()) break;
                const auto& E = SmoothDir[I];
                std::vector<SmoothTri> OutTris(E.Count);
                std::size_t Done = 0u;
                while (Done < E.Bytes)
                {
                    const ssize_t Got = ::pread(ArcFd, reinterpret_cast<char*>(OutTris.data()) + Done, E.Bytes - Done, static_cast<off_t>(E.Offset + Done));
                    if (Got <= 0) break;
                    Done += static_cast<std::size_t>(Got);
                }
                Digest.fetch_xor(FastXxh64(OutTris.data(), E.Bytes, 0u), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    auto RunSmoothMmapCopy = [&](int Threads, uint64_t& OutD) -> double
    {
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= SmoothDir.size()) break;
                const auto& E = SmoothDir[I];
                std::vector<SmoothTri> OutTris(E.Count);
                std::memcpy(OutTris.data(), ArcMap.InspectSlice(E.Offset, E.Bytes).data(), E.Bytes);
                Digest.fetch_xor(FastXxh64(OutTris.data(), E.Bytes, 0u), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    auto RunSmoothMmapZeroCopy = [&](int Threads, uint64_t& OutD) -> double
    {
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= SmoothDir.size()) break;
                const auto& E = SmoothDir[I];
                auto Slice = ArcMap.InspectSlice(E.Offset, E.Bytes);
                Digest.fetch_xor(FastXxh64(Slice.data(), Slice.size(), 0u), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    std::vector<double> E4B1, E4B2, E4P1, E4P2, E4M1, E4M2, E4Z1, E4Z2;
    uint64_t D4B1 = 0u, D4P2 = 0u, D4M2 = 0u, D4Z2 = 0u, LockWaitSum1 = 0u, LockWaitSum2 = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        uint64_t W1 = 0u, W2 = 0u;
        E4B1.push_back(RunSmoothBaseline(1, D4B1, W1)); LockWaitSum1 += W1;
        E4B2.push_back(RunSmoothBaseline(2, D4B1, W2)); LockWaitSum2 += W2;
        E4P1.push_back(RunSmoothPread(1, D4P2));
        E4P2.push_back(RunSmoothPread(2, D4P2));
        E4M1.push_back(RunSmoothMmapCopy(1, D4M2));
        E4M2.push_back(RunSmoothMmapCopy(2, D4M2));
        E4Z1.push_back(RunSmoothMmapZeroCopy(1, D4Z2));
        E4Z2.push_back(RunSmoothMmapZeroCopy(2, D4Z2));
    }
    // Single-threaded alloc counts
    uint64_t A4B = 0u, B4B = 0u, A4P = 0u, B4P = 0u, A4Z = 0u, B4Z = 0u;
    { ResetAllocCounters(); gCountAllocs.store(true); uint64_t w; (void)RunSmoothBaseline(1, D4B1, w); gCountAllocs.store(false); A4B = gAllocCount.load(); B4B = gAllocBytes.load(); }
    { ResetAllocCounters(); gCountAllocs.store(true); (void)RunSmoothPread(1, D4P2); gCountAllocs.store(false); A4P = gAllocCount.load(); B4P = gAllocBytes.load(); }
    { ResetAllocCounters(); gCountAllocs.store(true); (void)RunSmoothMmapZeroCopy(1, D4Z2); gCountAllocs.store(false); A4Z = gAllocCount.load(); B4Z = gAllocBytes.load(); }

    auto S4B1 = ComputeStats(E4B1), S4B2 = ComputeStats(E4B2);
    auto S4P1 = ComputeStats(E4P1), S4P2 = ComputeStats(E4P2);
    auto S4M1 = ComputeStats(E4M1), S4M2 = ComputeStats(E4M2);
    auto S4Z1 = ComputeStats(E4Z1), S4Z2 = ComputeStats(E4Z2);
    std::printf("  \"exp4_smooth_triangles_archive\": {\n");
    std::printf("    \"total_bytes\": %zu, \"total_triangles\": %zu, \"sizeof_smooth_tri\": %zu, \"cpu_extract_1t_ms\": %.3f, \"digest_match\": %s,\n",
                SmoothTotalBytes, SmoothTotalTris, sizeof(SmoothTri), SmoothExtractMs,
                (D4B1 == D4P2 && D4B1 == D4M2 && D4B1 == D4Z2) ? "true" : "false");
    std::printf("    \"baseline_2t_avg_mutex_wait_ms\": %.3f,\n", (static_cast<double>(LockWaitSum2) / Reps) * 1.0e-6);
    PrintStatRow("baseline_3copy_mutex_1t", S4B1, A4B, B4B); std::printf(",\n");
    PrintStatRow("baseline_3copy_mutex_2t", S4B2, 0u, 0u, S4B1.Median); std::printf(",\n");
    PrintStatRow("pread_direct_1t", S4P1, A4P, B4P, S4B1.Median); std::printf(",\n");
    PrintStatRow("pread_direct_2t", S4P2, 0u, 0u, S4B2.Median); std::printf(",\n");
    PrintStatRow("mmap_1copy_1t", S4M1, A4P, B4P, S4B1.Median); std::printf(",\n");
    PrintStatRow("mmap_1copy_2t", S4M2, 0u, 0u, S4B2.Median); std::printf(",\n");
    PrintStatRow("mmap_zerocopy_1t", S4Z1, A4Z, B4Z, S4B1.Median); std::printf(",\n");
    PrintStatRow("mmap_zerocopy_2t", S4Z2, 0u, 0u, S4B2.Median); std::printf("\n  },\n");

    // =========================================================================
    // EXP 5: DigestPyramidOutput cost (portable vs libxxhash vs cached)
    // =========================================================================
    std::vector<double> E5Port, E5Lib;
    uint64_t D5P = 0u, D5L = 0u;
    for (int R = 0; R < Reps; ++R)
    {
        double T0 = NowMs(); uint64_t H = 0u;
        for (const auto& P : L1Pyramids) H ^= DigestPyramidPortable(P);
        E5Port.push_back(NowMs() - T0); D5P = H;
        T0 = NowMs(); H = 0u;
        for (const auto& P : L1Pyramids) H ^= DigestPyramid(P);
        E5Lib.push_back(NowMs() - T0); D5L = H;
    }
    auto S5P = ComputeStats(E5Port), S5L = ComputeStats(E5Lib);
    std::printf("  \"exp5_digest_pyramid_output\": {\n");
    std::printf("    \"portable_digest\": \"0x%016llx\", \"libxxhash_digest\": \"0x%016llx\",\n", (unsigned long long)D5P, (unsigned long long)D5L);
    PrintStatRow("portable_xxhash64_36_pyramids", S5P); std::printf(",\n");
    PrintStatRow("libxxhash_xxh64_36_pyramids", S5L, 0u, 0u, S5P.Median); std::printf("\n  },\n");

    // =========================================================================
    // EXP 6: End-to-End Lobby 1 Pipeline (Read + Checksum + Deserialize + SmoothTriangles)
    //        Baseline vs Combined Optimized, 1 thread & 2 threads + zstd-1 vs raw!
    // =========================================================================
    auto RunPipelineBase = [&](int Threads, uint64_t& OutD) -> double
    {
        std::ifstream Stream(ArchivePath, std::ios::binary);
        std::mutex Mtx;
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= L1.size()) break;
                const auto& E = L1[I];
                std::vector<std::byte> FileBuf;
                (void)ReadFileIfstream(E.FullPath, FileBuf);
                auto Slice = std::span<const std::byte>(FileBuf).subspan(E.CpOffset, E.CpLength);
                (void)Frontier::Serialization::ComputeXxHash64(Slice);
                std::vector<std::byte> SecCopy(Slice.begin(), Slice.end());
                Frontier::SpatialAcceleration::ClusterPyramid P {};
                (void)P.DeserializeFromBinaryBytes(SecCopy);
                const uint64_t PKey = DigestPyramidPortable(P);
                std::vector<SmoothTri> Tris;
                {
                    std::lock_guard Lock(Mtx);
                    const auto& SE = SmoothDir[I];
                    Stream.clear();
                    Stream.seekg(static_cast<std::streamoff>(SE.Offset), std::ios::beg);
                    std::vector<std::byte> Packed(SE.Bytes);
                    Stream.read(reinterpret_cast<char*>(Packed.data()), static_cast<std::streamsize>(SE.Bytes));
                    std::vector<std::byte> Unpacked(SE.Bytes);
                    std::memcpy(Unpacked.data(), Packed.data(), SE.Bytes);
                    Tris.resize(SE.Count);
                    std::memcpy(Tris.data(), Unpacked.data(), SE.Bytes);
                }
                Digest.fetch_xor(PKey ^ static_cast<uint64_t>(Tris.size()), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    auto RunPipelineOpt = [&](int Threads, uint64_t& OutD) -> double
    {
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= L1.size()) break;
                const auto& E = L1[I];
                Frontier::Serialization::MemoryMappedFileView View;
                std::string Diag;
                (void)View.Open(E.FullPath, Diag);
                auto Slice = View.InspectSlice(E.CpOffset, E.CpLength);
                (void)FastXxh64(Slice.data(), Slice.size(), 0u);
                Frontier::SpatialAcceleration::ClusterPyramid P {};
                (void)DeserializeClusterPyramidBulk(Slice, P);
                const uint64_t PKey = DigestPyramidPortable(P);
                const auto& SE = SmoothDir[I];
                auto SmoothSlice = ArcMap.InspectSlice(SE.Offset, SE.Bytes);
                Digest.fetch_xor(PKey ^ static_cast<uint64_t>(SmoothSlice.size() / sizeof(SmoothTri)), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    // Variant with cached pyramid-output digest (skips redundant re-hash on cache hit!)
    auto RunPipelineOptNoRehash = [&](int Threads, uint64_t& OutD) -> double
    {
        std::atomic<std::size_t> Cursor { 0u };
        std::atomic<uint64_t> Digest { 0u };
        double T0 = NowMs();
        auto Work = [&]() {
            while (true)
            {
                std::size_t I = Cursor.fetch_add(1u, std::memory_order_relaxed);
                if (I >= L1.size()) break;
                const auto& E = L1[I];
                Frontier::Serialization::MemoryMappedFileView View;
                std::string Diag;
                (void)View.Open(E.FullPath, Diag);
                auto Slice = View.InspectSlice(E.CpOffset, E.CpLength);
                const uint64_t Checksum = FastXxh64(Slice.data(), Slice.size(), 0u);
                Frontier::SpatialAcceleration::ClusterPyramid P {};
                (void)DeserializeClusterPyramidBulk(Slice, P);
                const auto& SE = SmoothDir[I];
                auto SmoothSlice = ArcMap.InspectSlice(SE.Offset, SE.Bytes);
                Digest.fetch_xor(Checksum ^ static_cast<uint64_t>(SmoothSlice.size() / sizeof(SmoothTri)), std::memory_order_relaxed);
            }
        };
        if (Threads == 1) Work();
        else { std::jthread W([&]{ Work(); }); Work(); }
        OutD = Digest.load();
        return NowMs() - T0;
    };

    std::vector<double> E6B1, E6B2, E6O1, E6O2, E6N2;
    uint64_t D6B = 0u, D6O = 0u, D6N = 0u;
    double CpuB2 = 0.0, CpuO2 = 0.0;
    for (int R = 0; R < Reps; ++R)
    {
        E6B1.push_back(RunPipelineBase(1, D6B));
        double C0 = ProcessCpuMs();
        E6B2.push_back(RunPipelineBase(2, D6B));
        CpuB2 += (ProcessCpuMs() - C0);
        E6O1.push_back(RunPipelineOpt(1, D6O));
        C0 = ProcessCpuMs();
        E6O2.push_back(RunPipelineOpt(2, D6O));
        CpuO2 += (ProcessCpuMs() - C0);
        E6N2.push_back(RunPipelineOptNoRehash(2, D6N));
    }

    // Zstd-1 decompress benchmark on Lobby 1 ClusterPyramids (1t vs 2t)
    std::vector<std::vector<std::byte>> L1Zstd1(L1CpRaw.size());
    std::size_t L1ZstdBytes = 0u;
    if (gZstdComp && gZstdBound && gZstdDecomp && gZstdIsErr)
    {
        for (std::size_t I = 0u; I < L1CpRaw.size(); ++I)
        {
            const std::size_t Bnd = gZstdBound(L1CpRaw[I].size());
            L1Zstd1[I].resize(Bnd);
            const std::size_t W = gZstdComp(L1Zstd1[I].data(), Bnd, L1CpRaw[I].data(), L1CpRaw[I].size(), 1);
            L1Zstd1[I].resize(W);
            L1ZstdBytes += W;
        }
    }
    std::vector<double> Zstd1T, Zstd2T;
    if (gZstdDecomp)
    {
        for (int R = 0; R < Reps; ++R)
        {
            for (int Th : { 1, 2 })
            {
                std::atomic<std::size_t> Cur { 0u };
                std::atomic<uint64_t> Sink { 0u };
                double T0 = NowMs();
                auto W = [&]() {
                    std::vector<std::byte> Out;
                    while (true)
                    {
                        std::size_t I = Cur.fetch_add(1u, std::memory_order_relaxed);
                        if (I >= L1Zstd1.size()) break;
                        Out.resize(L1CpRaw[I].size());
                        gZstdDecomp(Out.data(), Out.size(), L1Zstd1[I].data(), L1Zstd1[I].size());
                        Sink.fetch_add(Out.size(), std::memory_order_relaxed);
                    }
                };
                if (Th == 1) W(); else { std::jthread T(W); W(); }
                if (Th == 1) Zstd1T.push_back(NowMs() - T0); else Zstd2T.push_back(NowMs() - T0);
            }
        }
    }

    auto S6B1 = ComputeStats(E6B1), S6B2 = ComputeStats(E6B2);
    auto S6O1 = ComputeStats(E6O1), S6O2 = ComputeStats(E6O2), S6N2 = ComputeStats(E6N2);
    auto SZ1 = ComputeStats(Zstd1T), SZ2 = ComputeStats(Zstd2T);
    std::printf("  \"exp6_end_to_end_pipeline_l1\": {\n");
    std::printf("    \"digest_match_exact\": %s, \"avg_cpu_ms_base_2t\": %.3f, \"avg_cpu_ms_opt_2t\": %.3f, \"peak_rss_kb\": %ld,\n",
                D6B == D6O ? "true" : "false", CpuB2 / Reps, CpuO2 / Reps, PeakRssKb());
    std::printf("    \"l1_zstd1_bytes\": %zu, \"l1_zstd1_ratio\": %.4f,\n",
                L1ZstdBytes, static_cast<double>(L1ZstdBytes) / static_cast<double>(L1TotalCpBytes));
    PrintStatRow("base_1t", S6B1); std::printf(",\n");
    PrintStatRow("base_2t", S6B2, 0u, 0u, S6B1.Median); std::printf(",\n");
    PrintStatRow("opt_with_rehash_1t", S6O1, 0u, 0u, S6B1.Median); std::printf(",\n");
    PrintStatRow("opt_with_rehash_2t", S6O2, 0u, 0u, S6B2.Median); std::printf(",\n");
    PrintStatRow("opt_no_rehash_2t", S6N2, 0u, 0u, S6B2.Median); std::printf(",\n");
    PrintStatRow("zstd1_decompress_1t", SZ1); std::printf(",\n");
    PrintStatRow("zstd1_decompress_2t", SZ2, 0u, 0u, SZ1.Median); std::printf("\n  }\n");
    std::printf("}\n");

    if (ArcFd >= 0) ::close(ArcFd);
    return 0;
}
