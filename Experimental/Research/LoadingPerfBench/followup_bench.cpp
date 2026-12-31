// Follow-up targeted diagnostic & optimization proof benchmark on real Gen-2 Frontier assets.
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
#include <cstring>
#include <dlfcn.h>
#include <fcntl.h>
#include <fstream>
#include <memory>
#include <mutex>
#include <numeric>
#include <queue>
#include <sstream>
#include <string>
#include <thread>
#include <time.h>
#include <unistd.h>
#include <vector>

namespace
{
using Xxh64Fn = uint64_t (*)(const void*, std::size_t, uint64_t);
Xxh64Fn gXxh64 = nullptr;

double NowMs() noexcept
{
    return std::chrono::duration<double, std::milli>(
               std::chrono::steady_clock::now().time_since_epoch())
        .count();
}
double ThreadCpuMs() noexcept
{
    struct timespec Ts {};
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &Ts);
    return static_cast<double>(Ts.tv_sec) * 1000.0 + static_cast<double>(Ts.tv_nsec) * 1.0e-6;
}
double ProcessCpuMs() noexcept
{
    struct timespec Ts {};
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &Ts);
    return static_cast<double>(Ts.tv_sec) * 1000.0 + static_cast<double>(Ts.tv_nsec) * 1.0e-6;
}
struct Stats { double Med, P95; };
Stats Calc(std::vector<double> V)
{
    std::sort(V.begin(), V.end());
    std::size_t N = V.size();
    double Med = (N & 1u) ? V[N/2] : 0.5 * (V[N/2-1] + V[N/2]);
    std::size_t P = static_cast<std::size_t>(std::floor(0.95 * (N - 1)));
    return { Med, V[P] };
}
struct GeoEntry { std::string Rel, Full; std::size_t Size, CpOff, CpLen, PgnOff, PgnLen; };
std::vector<GeoEntry> LoadManifest(const std::string& P)
{
    std::vector<GeoEntry> Out;
    std::ifstream In(P);
    std::string L;
    while (std::getline(In, L))
    {
        if (L.empty()) continue;
        std::istringstream S(L);
        GeoEntry E {};
        std::getline(S, E.Rel, '\t');
        std::getline(S, E.Full, '\t');
        S >> E.Size >> E.CpOff >> E.CpLen >> E.PgnOff >> E.PgnLen;
        Out.push_back(std::move(E));
    }
    return Out;
}
bool ReadAll(const std::string& P, std::vector<std::byte>& Out)
{
    std::ifstream In(P, std::ios::binary | std::ios::ate);
    if (!In) return false;
    auto N = In.tellg();
    if (N <= 0) return false;
    Out.resize(static_cast<std::size_t>(N));
    In.seekg(0);
    In.read(reinterpret_cast<char*>(Out.data()), N);
    return true;
}

uint64_t HashOnePgn(const std::vector<std::byte>& Raw, bool Hoisted, uint64_t& OutV, uint64_t& OutF, bool& OutOk)
{
    std::span<const std::byte> Cur = Raw;
    uint32_t Magic = 0u, Ver = 0u, VC = 0u, FC = 0u;
    uint64_t R1 = 0u, R2 = 0u, R3 = 0u;
    OutOk = false;
    if (!Frontier::Serialization::ReadPodBytes(Cur, Magic) ||
        !Frontier::Serialization::ReadPodBytes(Cur, Ver) ||
        Magic != 0x314E4750u || Ver != 1u ||
        !Frontier::Serialization::ReadPodBytes(Cur, VC) ||
        !Frontier::Serialization::ReadPodBytes(Cur, FC) ||
        !Frontier::Serialization::ReadPodBytes(Cur, R1) ||
        !Frontier::Serialization::ReadPodBytes(Cur, R2) ||
        !Frontier::Serialization::ReadPodBytes(Cur, R3)) return 0u;
    OutV = VC; OutF = FC;
    std::vector<Frontier::Mathematics::Axis3D> Verts(VC);
    if (Hoisted)
    {
        const std::size_t VB = static_cast<std::size_t>(VC) * sizeof(Frontier::Mathematics::Axis3D);
        if (Cur.size() < VB) return 0u;
        if (VB > 0u) std::memcpy(Verts.data(), Cur.data(), VB);
        Cur = Cur.subspan(VB);
    }
    else
    {
        for (uint32_t I = 0u; I < VC; ++I)
            if (!Frontier::Serialization::ReadPodBytes(Cur, Verts[I])) return 0u;
    }
    uint64_t D = 0x12345678ull;
    std::vector<uint32_t> LV;
    std::vector<Frontier::Mathematics::UVAxes> LUV;
    std::vector<uint8_t> LM;
    for (uint32_t F = 0u; F < FC; ++F)
    {
        uint16_t C = 0u, La = 0u, Pa = 0u, Slot = 0u;
        Frontier::Mathematics::Axis3D Alb {};
        float Met = 0, Rgh = 0, Spc = 0, Mcb = 0;
        if (!Frontier::Serialization::ReadPodBytes(Cur, C) ||
            !Frontier::Serialization::ReadPodBytes(Cur, La) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Pa) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Alb) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Met) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Rgh) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Spc) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Mcb) ||
            !Frontier::Serialization::ReadPodBytes(Cur, Slot)) return 0u;
        if (Hoisted)
        {
            LV.resize(C); LUV.resize(C); LM.resize(C);
            for (uint16_t K = 0u; K < C; ++K)
            {
                if (!Frontier::Serialization::ReadPodBytes(Cur, LV[K]) ||
                    !Frontier::Serialization::ReadPodBytes(Cur, LUV[K]) ||
                    !Frontier::Serialization::ReadPodBytes(Cur, LM[K])) return 0u;
                D ^= static_cast<uint64_t>(LV[K]) + LM[K];
                D *= 0x100000001b3ull;
            }
        }
        else
        {
            std::vector<uint32_t> V(C);
            std::vector<Frontier::Mathematics::UVAxes> U(C);
            std::vector<uint8_t> M(C);
            for (uint16_t K = 0u; K < C; ++K)
            {
                if (!Frontier::Serialization::ReadPodBytes(Cur, V[K]) ||
                    !Frontier::Serialization::ReadPodBytes(Cur, U[K]) ||
                    !Frontier::Serialization::ReadPodBytes(Cur, M[K])) return 0u;
                D ^= static_cast<uint64_t>(V[K]) + M[K];
                D *= 0x100000001b3ull;
            }
        }
    }
    OutOk = true;
    return D;
}
} // namespace

int main()
{
    if (void* H = dlopen("libxxhash.so.0", RTLD_LAZY))
        gXxh64 = reinterpret_cast<Xxh64Fn>(dlsym(H, "XXH64"));

    const auto L1 = LoadManifest("/tmp/perf_bench/StudioLobby1Cyclorama.tsv");
    const auto All = LoadManifest("/tmp/perf_bench/all_geometry.tsv");

    std::vector<std::vector<std::byte>> L1Cp(L1.size()), AllPgn(All.size());
    for (std::size_t I = 0; I < L1.size(); ++I)
    {
        std::vector<std::byte> B; ReadAll(L1[I].Full, B);
        L1Cp[I].assign(B.begin() + L1[I].CpOff, B.begin() + L1[I].CpOff + L1[I].CpLen);
    }
    for (std::size_t I = 0; I < All.size(); ++I)
    {
        std::vector<std::byte> B; ReadAll(All[I].Full, B);
        AllPgn[I].assign(B.begin() + All[I].PgnOff, B.begin() + All[I].PgnOff + All[I].PgnLen);
    }

    // 1. Bit-exactness check: Frontier portable ComputeXxHash64 vs libxxhash0 XXH64
    int XxhMismatch = 0;
    for (std::size_t Len = 0; Len <= 96; ++Len)
    {
        std::vector<std::byte> Buf(Len);
        for (std::size_t I = 0; I < Len; ++I) Buf[I] = static_cast<std::byte>((I * 37 + 13) & 0xFF);
        for (uint64_t Seed : { 0ull, 0x9e3779b97f4a7c15ull })
        {
            uint64_t A = Frontier::Serialization::ComputeXxHash64(Buf, Seed);
            uint64_t B = gXxh64(Buf.data(), Buf.size(), Seed);
            if (A != B) ++XxhMismatch;
        }
    }
    for (const auto& Raw : L1Cp)
    {
        uint64_t A = Frontier::Serialization::ComputeXxHash64(Raw, 0ull);
        uint64_t B = gXxh64(Raw.data(), Raw.size(), 0ull);
        if (A != B) ++XxhMismatch;
    }
    std::printf("CHECK_XXH64_MISMATCHES=%d (across 0..96B + 36 real Gen-2 ClusterPyramids)\n", XxhMismatch);

    // 2. Diagnose Exp 3 PGN mismatch!
    int PgnBad = 0, PgnDiff = 0;
    for (std::size_t I = 0; I < All.size(); ++I)
    {
        uint64_t V1=0,F1=0,V2=0,F2=0; bool Ok1=false, Ok2=false;
        uint64_t D1 = HashOnePgn(AllPgn[I], false, V1, F1, Ok1);
        uint64_t D2 = HashOnePgn(AllPgn[I], true, V2, F2, Ok2);
        if (!Ok1 || !Ok2) ++PgnBad;
        if (D1 != D2 || Ok1 != Ok2)
        {
            ++PgnDiff;
            std::printf("PGN_DIFF idx=%zu rel=%s len=%zu ok=%d/%d V=%llu/%llu F=%llu/%llu\n",
                        I, All[I].Rel.c_str(), AllPgn[I].size(), Ok1, Ok2,
                        (unsigned long long)V1, (unsigned long long)V2,
                        (unsigned long long)F1, (unsigned long long)F2);
        }
    }
    std::printf("CHECK_PGN_BAD=%d PGN_DIFF=%d / %zu\n", PgnBad, PgnDiff, All.size());

    // 3. Re-check ClusterPyramid deserialize: vector::resize (zero-init) vs make_unique_for_overwrite (no zero-init)!
    constexpr int Reps = 25;
    std::vector<double> VecZero, NoZero, BaseDes;
    uint64_t DZero = 0, DNoZero = 0;
    for (int R = 0; R < Reps; ++R)
    {
        double T0 = NowMs(); uint64_t S = 0;
        for (const auto& Raw : L1Cp)
        {
            Frontier::SpatialAcceleration::ClusterPyramid P {};
            (void)P.DeserializeFromBinaryBytes(Raw);
            S += P.Triangles.size();
        }
        BaseDes.push_back(NowMs() - T0);
        if (S == 0) std::abort();

        T0 = NowMs(); uint64_t H = 0;
        for (const auto& Raw : L1Cp)
        {
            uint32_t Hdr[8]{};
            std::memcpy(Hdr, Raw.data(), 32);
            const std::size_t PB = std::size_t(Hdr[4]) * sizeof(Frontier::Mathematics::Axis3D);
            const std::size_t TB = std::size_t(Hdr[5]) * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry);
            const std::size_t CB = std::size_t(Hdr[6]) * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry);
            std::vector<std::byte> VP(PB), VT(TB), VC(CB);
            std::memcpy(VP.data(), Raw.data() + 32, PB);
            std::memcpy(VT.data(), Raw.data() + 32 + PB, TB);
            std::memcpy(VC.data(), Raw.data() + 32 + PB + TB, CB);
            H ^= gXxh64(VT.data(), TB, 0);
        }
        VecZero.push_back(NowMs() - T0); DZero = H;

        T0 = NowMs(); H = 0;
        for (const auto& Raw : L1Cp)
        {
            uint32_t Hdr[8]{};
            std::memcpy(Hdr, Raw.data(), 32);
            const std::size_t PB = std::size_t(Hdr[4]) * sizeof(Frontier::Mathematics::Axis3D);
            const std::size_t TB = std::size_t(Hdr[5]) * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry);
            const std::size_t CB = std::size_t(Hdr[6]) * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry);
            auto VP = std::make_unique_for_overwrite<std::byte[]>(PB);
            auto VT = std::make_unique_for_overwrite<std::byte[]>(TB);
            auto VC = std::make_unique_for_overwrite<std::byte[]>(CB);
            std::memcpy(VP.get(), Raw.data() + 32, PB);
            std::memcpy(VT.get(), Raw.data() + 32 + PB, TB);
            std::memcpy(VC.get(), Raw.data() + 32 + PB + TB, CB);
            H ^= gXxh64(VT.get(), TB, 0);
        }
        NoZero.push_back(NowMs() - T0); DNoZero = H;
    }
    auto SB = Calc(BaseDes), SV = Calc(VecZero), SN = Calc(NoZero);
    std::printf("DESER_ZERO_INIT_CHECK match=%d base_per_rec=%.3fms(p95=%.3f) vec_zero_memcpy=%.3fms(p95=%.3f) no_zero_memcpy=%.3fms(p95=%.3f)\n",
                DZero == DNoZero, SB.Med, SB.P95, SV.Med, SV.P95, SN.Med, SN.P95);

    // 4. Cold-ish check: posix_fadvise(POSIX_FADV_DONTNEED) before ifstream vs mmap
    std::vector<double> WarmRead, FadviseRead, FadviseMmap;
    for (int R = 0; R < 10; ++R)
    {
        for (const auto& E : L1)
        {
            int Fd = ::open(E.Full.c_str(), O_RDONLY);
            if (Fd >= 0) { (void)::posix_fadvise(Fd, 0, 0, POSIX_FADV_DONTNEED); ::close(Fd); }
        }
        double T0 = NowMs(); uint64_t Sink = 0;
        for (const auto& E : L1)
        {
            std::vector<std::byte> B; ReadAll(E.Full, B);
            Sink += B.size();
        }
        FadviseRead.push_back(NowMs() - T0);
        if (Sink == 0) std::abort();

        T0 = NowMs(); Sink = 0;
        for (const auto& E : L1)
        {
            std::vector<std::byte> B; ReadAll(E.Full, B);
            Sink += B.size();
        }
        WarmRead.push_back(NowMs() - T0);

        for (const auto& E : L1)
        {
            int Fd = ::open(E.Full.c_str(), O_RDONLY);
            if (Fd >= 0) { (void)::posix_fadvise(Fd, 0, 0, POSIX_FADV_DONTNEED); ::close(Fd); }
        }
        T0 = NowMs(); Sink = 0;
        for (const auto& E : L1)
        {
            Frontier::Serialization::MemoryMappedFileView V; std::string D;
            (void)V.Open(E.Full, D);
            auto S = V.InspectSlice(E.CpOff, E.CpLen);
            Sink += gXxh64(S.data(), S.size(), 0);
        }
        FadviseMmap.push_back(NowMs() - T0);
    }
    auto SW = Calc(WarmRead), SF = Calc(FadviseRead), SM = Calc(FadviseMmap);
    std::printf("FADVISE_CHECK warm_ifstream=%.3fms(p95=%.3f) fadvise_ifstream=%.3fms(p95=%.3f) fadvise_mmap_xxh=%.3fms(p95=%.3f)\n",
                SW.Med, SW.P95, SF.Med, SF.P95, SM.Med, SM.P95);

    // 5. Spin-yield() vs condition_variable CPU time while waiting on 1-worker Lobby 1 decode!
    std::vector<double> YieldWall, YieldCpu, CvWall, CvCpu;
    for (int R = 0; R < 15; ++R)
    {
        // Arm A: spin-yield (mirrors LobbyGeometrySequence.h:593-605)
        {
            std::vector<std::atomic<bool>> Done(L1.size());
            for (auto& D : Done) D.store(false, std::memory_order_relaxed);
            std::atomic<uint64_t> Sink { 0 };
            double W0 = NowMs();
            double C0 = ThreadCpuMs();
            std::jthread Worker([&]() {
                for (std::size_t I = 0; I < L1.size(); ++I)
                {
                    Frontier::Serialization::MemoryMappedFileView V; std::string D;
                    (void)V.Open(L1[I].Full, D);
                    auto S = V.InspectSlice(L1[I].CpOff, L1[I].CpLen);
                    Sink.fetch_xor(gXxh64(S.data(), S.size(), 0), std::memory_order_relaxed);
                    Done[I].store(true, std::memory_order_release);
                }
            });
            for (std::size_t I = 0; I < L1.size(); ++I)
                while (!Done[I].load(std::memory_order_acquire)) std::this_thread::yield();
            double C1 = ThreadCpuMs();
            double W1 = NowMs();
            YieldCpu.push_back(C1 - C0);
            YieldWall.push_back(W1 - W0);
        }
        // Arm B: condition_variable / blocking wait
        {
            std::vector<bool> Done(L1.size(), false);
            std::mutex M;
            std::condition_variable Cv;
            std::atomic<uint64_t> Sink { 0 };
            double W0 = NowMs();
            double C0 = ThreadCpuMs();
            std::jthread Worker([&]() {
                for (std::size_t I = 0; I < L1.size(); ++I)
                {
                    Frontier::Serialization::MemoryMappedFileView V; std::string D;
                    (void)V.Open(L1[I].Full, D);
                    auto S = V.InspectSlice(L1[I].CpOff, L1[I].CpLen);
                    Sink.fetch_xor(gXxh64(S.data(), S.size(), 0), std::memory_order_relaxed);
                    { std::lock_guard L(M); Done[I] = true; }
                    Cv.notify_one();
                }
            });
            for (std::size_t I = 0; I < L1.size(); ++I)
            {
                std::unique_lock L(M);
                Cv.wait(L, [&]{ return Done[I]; });
            }
            double C1 = ThreadCpuMs();
            double W1 = NowMs();
            CvCpu.push_back(C1 - C0);
            CvWall.push_back(W1 - W0);
        }
    }
    auto SYW = Calc(YieldWall), SYC = Calc(YieldCpu), SCW = Calc(CvWall), SCC = Calc(CvCpu);
    std::printf("WAIT_SYNC spin_yield_wall=%.3fms caller_cpu=%.3fms | condvar_wall=%.3fms caller_cpu=%.3fms\n",
                SYW.Med, SYC.Med, SCW.Med, SCC.Med);
    return 0;
}
