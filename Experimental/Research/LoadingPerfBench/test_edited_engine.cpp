#include "Engine/GeometricRaster/GlobalIllumination/CachedLocalSmoothTriangle.h"
#include "Engine/Serialization/Container/MemoryMappedFileView.h"
#include "Engine/Serialization/DependencyOrder/ContentHashCalculator.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"
#include "Engine/SpatialAcceleration/WideBoundingNetwork.h"
#include "Projects/AutoSpace/Source/Serialization/WorldAccelerationArchive.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <dlfcn.h>
#include <fstream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

namespace
{
using XxhFn = uint64_t(*)(const void*, std::size_t, uint64_t);
XxhFn gLibXxh = nullptr;
double NowMs() { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
struct Stats { double Med, P95; };
Stats Calc(std::vector<double> V) {
    std::sort(V.begin(), V.end());
    std::size_t N = V.size();
    return { (N & 1u) ? V[N/2] : 0.5*(V[N/2-1]+V[N/2]), V[static_cast<std::size_t>(0.95*(N-1))] };
}
struct Geo { std::string Rel, Full; std::size_t Size, CpOff, CpLen; };
std::vector<Geo> Load(const char* P) {
    std::vector<Geo> O; std::ifstream In(P); std::string L;
    while (std::getline(In, L)) {
        if (L.empty()) continue;
        std::istringstream S(L); Geo G{};
        std::getline(S, G.Rel, '\t'); std::getline(S, G.Full, '\t');
        std::size_t PO = 0, PL = 0;
        S >> G.Size >> G.CpOff >> G.CpLen >> PO >> PL;
        O.push_back(std::move(G));
    }
    return O;
}
void ExtractSmooth(const Frontier::SpatialAcceleration::ClusterPyramid& P, std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>& Out) {
    using namespace Frontier::Mathematics;
    using namespace Frontier::SpatialAcceleration;
    Out.clear();
    for (const auto& C : P.Clusters) {
        if (C.HierarchyLevel != 0u) continue;
        for (uint32_t T = 0u; T < C.TriangleCount; ++T) {
            const auto& Tri = P.Triangles[C.TriangleStartOffset + T];
            const Axis3D P0 = P.Positions[Tri.VertexIndex0];
            const Axis3D P1 = P.Positions[Tri.VertexIndex1];
            const Axis3D P2 = P.Positions[Tri.VertexIndex2];
            const Axis3D Cr = EvaluateCross(P1 - P0, P2 - P0);
            if (EvaluateLengthSquared(Cr) <= 1.0e-12f) continue;
            const Axis3D Fn = NormalizeAxis(Cr, {0,0,1});
            Frontier::GeometricRaster::CachedLocalSmoothTriangle E{};
            E.Corner0=P0; E.Corner1=P1; E.Corner2=P2;
            E.Normal0 = (Tri.PackedNormal0!=0u)?NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal0),Fn):Fn;
            E.Normal1 = (Tri.PackedNormal1!=0u)?NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal1),Fn):Fn;
            E.Normal2 = (Tri.PackedNormal2!=0u)?NormalizeAxis(UnpackClusterOctahedralUnitVector(Tri.PackedNormal2),Fn):Fn;
            E.MaterialSlotOverride = (Tri.MaterialOrdinal!=0u)?uint16_t(Tri.MaterialOrdinal):uint16_t(0xFFFFu);
            Out.push_back(E);
        }
    }
}
}

int main(int argc, char** argv)
{
    const char* Tag = (argc > 1) ? argv[1] : "run";
    gLibXxh = reinterpret_cast<XxhFn>(dlsym(dlopen("libxxhash.so.0", RTLD_LAZY), "XXH64"));
    const auto L1 = Load("/tmp/perf_bench/StudioLobby1Cyclorama.tsv");
    std::vector<std::vector<std::byte>> CpRaw(L1.size());
    std::vector<Frontier::SpatialAcceleration::ClusterPyramid> Pyramids(L1.size());
    std::vector<std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>> Smooths(L1.size());
    std::vector<Frontier::SpatialAcceleration::RayTrianglePrimitive> Prims;
    std::size_t TotalCpBytes = 0, TotalSmoothBytes = 0, TotalSmoothTris = 0;

    for (std::size_t I = 0; I < L1.size(); ++I) {
        std::ifstream In(L1[I].Full, std::ios::binary);
        std::vector<std::byte> Buf(L1[I].Size);
        In.read((char*)Buf.data(), L1[I].Size);
        CpRaw[I].assign(Buf.begin() + L1[I].CpOff, Buf.begin() + L1[I].CpOff + L1[I].CpLen);
        TotalCpBytes += CpRaw[I].size();
        if (!Pyramids[I].DeserializeFromBinaryBytes(CpRaw[I])) { std::printf("FAIL: pyramid deser %zu\n", I); return 1; }
        ExtractSmooth(Pyramids[I], Smooths[I]);
        TotalSmoothTris += Smooths[I].size();
        TotalSmoothBytes += Smooths[I].size() * sizeof(Frontier::GeometricRaster::CachedLocalSmoothTriangle);
        for (const auto& C : Pyramids[I].Clusters) {
            if (C.HierarchyLevel != 0u) continue;
            for (uint32_t T = 0; T < C.TriangleCount; ++T) {
                const auto& Tri = Pyramids[I].Triangles[C.TriangleStartOffset + T];
                Frontier::SpatialAcceleration::RayTrianglePrimitive RP{};
                RP.Corner0 = Pyramids[I].Positions[Tri.VertexIndex0];
                RP.Edge01 = Pyramids[I].Positions[Tri.VertexIndex1] - RP.Corner0;
                RP.Edge02 = Pyramids[I].Positions[Tri.VertexIndex2] - RP.Corner0;
                RP.SourceFaceIndex = Tri.SourceFaceIndex;
                RP.PrimitiveOrdinal = uint32_t(Prims.size());
                Prims.push_back(RP);
            }
        }
    }

    // 1. Verify edited ContentHashCalculator::ComputeXxHash64
    int XxhErr = 0;
    for (std::size_t L = 0; L <= 96; ++L) {
        std::vector<std::byte> B(L);
        for (std::size_t I = 0; I < L; ++I) B[I] = std::byte(uint8_t(I * 41 + 7));
        if (Frontier::Serialization::ComputeXxHash64(B, 0) != gLibXxh(B.data(), L, 0)) ++XxhErr;
    }
    std::vector<double> XxhT;
    for (int R = 0; R < 25; ++R) {
        double T0 = NowMs(); uint64_t H = 0;
        for (const auto& Raw : CpRaw) H ^= Frontier::Serialization::ComputeXxHash64(Raw, 0);
        XxhT.push_back(NowMs() - T0);
        if (H == 0) return 2;
    }

    // 2. Verify edited ClusterPyramid Deserialize + Serialize round-trip digest matches baseline golden 0x2ed1557d6c214d50
    uint64_t PyrDigest = 0;
    std::vector<double> CpT;
    for (int R = 0; R < 25; ++R) {
        double T0 = NowMs(); uint64_t D = 0;
        for (const auto& Raw : CpRaw) {
            Frontier::SpatialAcceleration::ClusterPyramid P{};
            (void)P.DeserializeFromBinaryBytes(Raw);
            uint64_t H = 0x2f7c1e5b9a3d8847ull;
            H = gLibXxh(P.Positions.data(), P.Positions.size() * sizeof(Frontier::Mathematics::Axis3D), H);
            H = gLibXxh(P.Triangles.data(), P.Triangles.size() * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry), H);
            H = gLibXxh(P.Clusters.data(),  P.Clusters.size()  * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry), H);
            D ^= H; D *= 0x100000001b3ull;
        }
        CpT.push_back(NowMs() - T0);
        PyrDigest = D;
    }
    // Round-trip check on first 5 pyramids
    int CpRtErr = 0;
    for (std::size_t I = 0; I < 5; ++I) {
        auto Ser = Pyramids[I].SerializeToBinaryBytes();
        if (Ser != CpRaw[I]) ++CpRtErr;
    }

    // 3. Verify edited WideBoundingNetwork Deserialize + Serialize round-trip
    Frontier::SpatialAcceleration::WideBoundingNetwork Tree{};
    (void)Tree.BuildFromTrianglePrimitives(Prims);
    const auto TreeBytes = Tree.SerializeToBinaryBytes();
    std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals> Normals(Prims.size());
    std::vector<double> WbnT;
    int WbnRtErr = 0;
    {
        Frontier::SpatialAcceleration::WideBoundingNetwork Check{};
        if (!Check.DeserializeFromBinaryBytes(TreeBytes) || Check.SerializeToBinaryBytes() != TreeBytes) ++WbnRtErr;
    }
    for (int R = 0; R < 25; ++R) {
        double T0 = NowMs();
        Frontier::SpatialAcceleration::WideBoundingNetwork W{};
        (void)W.DeserializeFromBinaryBytes(TreeBytes);
        WbnT.push_back(NowMs() - T0);
        if (W.WideEntries.size() != Tree.WideEntries.size()) ++WbnRtErr;
    }

    // 4. FULL REAL WorldAccelerationArchive round-trip (write -> reopen mmap -> lock-free 2-thread retrieve!)
    const std::string ArcPath = "/tmp/perf_bench/edited_real_l1.WorldAcceleration";
    std::remove(ArcPath.c_str());
    std::vector<uint64_t> PyrKeys(L1.size()), SmoothKeys(L1.size());
    double WriteMs = 0;
    {
        auto Arc = AutoSpace::WorldAccelerationArchive::Open(ArcPath);
        for (std::size_t I = 0; I < L1.size(); ++I) {
            PyrKeys[I] = 0x1000ull + I;
            SmoothKeys[I] = AutoSpace::WorldAccelerationArchive::DigestPyramidOutput(Pyramids[I]);
            Arc->RegisterPyramid(PyrKeys[I], Pyramids[I]);
            Arc->RegisterSmoothTriangles(SmoothKeys[I], Smooths[I]);
        }
        Arc->RegisterWorldTree(0xABCD1234ull, Tree, Normals);
        double T0 = NowMs();
        if (!Arc->WriteAuthoredSections()) { std::printf("FAIL: WriteAuthoredSections\n"); return 3; }
        WriteMs = NowMs() - T0;
    }
    auto Arc = AutoSpace::WorldAccelerationArchive::Open(ArcPath);
    const bool MappedOk = Arc->QueryMappedOpen();
    int ArcErr = MappedOk ? 0 : 100;
    // Verify pyramid + world tree retrieval
    for (std::size_t I = 0; I < L1.size(); ++I) {
        Frontier::SpatialAcceleration::ClusterPyramid P{};
        if (!Arc->TryRetrievePyramid(PyrKeys[I], P) || P.Triangles.size() != Pyramids[I].Triangles.size()) ++ArcErr;
    }
    {
        Frontier::SpatialAcceleration::WideBoundingNetwork RT{};
        std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals> RN;
        if (!Arc->TryRetrieveWorldTree(0xABCD1234ull, RT, RN) ||
            RT.WideEntries.size() != Tree.WideEntries.size() || RN.size() != Normals.size()) ++ArcErr;
    }
    // Verify no-op rewrite when nothing registered
    if (!Arc->WriteAuthoredSections()) ++ArcErr;

    // Benchmark lock-free 1t and 2t parallel TryRetrieveSmoothTriangles on the REAL edited WorldAccelerationArchive!
    auto BenchArc = [&](int Threads) -> Stats {
        std::vector<double> Samples;
        for (int R = 0; R < 25; ++R) {
            std::atomic<std::size_t> Cur{0};
            std::atomic<int> Bad{0};
            double T0 = NowMs();
            auto Work = [&]() {
                std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> Out;
                while (true) {
                    std::size_t I = Cur.fetch_add(1, std::memory_order_relaxed);
                    if (I >= SmoothKeys.size()) break;
                    if (!Arc->TryRetrieveSmoothTriangles(SmoothKeys[I], Out) ||
                        Out.size() != Smooths[I].size() ||
                        (!Out.empty() && std::memcmp(Out.data(), Smooths[I].data(), Out.size() * sizeof(Out[0])) != 0))
                    {
                        Bad.fetch_add(1, std::memory_order_relaxed);
                    }
                }
            };
            if (Threads == 1) Work();
            else { std::jthread W(Work); Work(); }
            Samples.push_back(NowMs() - T0);
            if (Bad.load() != 0) ArcErr += Bad.load();
        }
        return Calc(Samples);
    };
    const auto SA1 = BenchArc(1), SA2 = BenchArc(2);
    const auto SX = Calc(XxhT), SCP = Calc(CpT), SW = Calc(WbnT);

    // Print JSON record
    std::printf("{\"build\":\"%s\",\"xxh_err\":%d,\"cp_rt_err\":%d,\"wbn_rt_err\":%d,\"arc_err\":%d,\"mapped_open\":%s,\"pyr_digest\":\"0x%016llx\",\"pyr_golden_ok\":%s,\"write_ms\":%.3f,\"xxh35mb_ms\":%.3f,\"xxh35mb_p95\":%.3f,\"cp_deser_plus_hash_ms\":%.3f,\"cp_deser_plus_hash_p95\":%.3f,\"wbn_deser_ms\":%.3f,\"wbn_deser_p95\":%.3f,\"smooth_arc_1t_ms\":%.3f,\"smooth_arc_1t_p95\":%.3f,\"smooth_arc_2t_ms\":%.3f,\"smooth_arc_2t_p95\":%.3f,\"smooth_bytes\":%zu,\"smooth_tris\":%zu,\"cp_bytes\":%zu,\"wbn_bytes\":%zu}\n",
        Tag, XxhErr, CpRtErr, WbnRtErr, ArcErr, MappedOk?"true":"false",
        (unsigned long long)PyrDigest, (PyrDigest==0x2ed1557d6c214d50ull)?"true":"false",
        WriteMs, SX.Med, SX.P95, SCP.Med, SCP.P95, SW.Med, SW.P95,
        SA1.Med, SA1.P95, SA2.Med, SA2.P95,
        TotalSmoothBytes, TotalSmoothTris, TotalCpBytes, TreeBytes.size());
    return (XxhErr || CpRtErr || WbnRtErr || ArcErr || PyrDigest != 0x2ed1557d6c214d50ull) ? 1 : 0;
}
