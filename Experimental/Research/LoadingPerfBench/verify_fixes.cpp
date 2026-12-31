#include "Engine/GeometrySpace/Network/PolygonNetwork.h"
#include "Engine/Serialization/Container/BinaryFormatPrimitives.h"
#include "Engine/Serialization/Container/MemoryMappedFileView.h"
#include "Engine/Serialization/DependencyOrder/ContentHashCalculator.h"
#include <algorithm>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <dlfcn.h>
#include <fcntl.h>
#include <fstream>
#include <sstream>
#include <string>
#include <sys/mman.h>
#include <unistd.h>
#include <vector>

using namespace Frontier;
static double NowMs() { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
struct Stats { double Med, P95; };
static Stats Calc(std::vector<double> V) {
    std::sort(V.begin(), V.end());
    std::size_t N = V.size();
    return { (N & 1u) ? V[N/2] : 0.5*(V[N/2-1]+V[N/2]), V[static_cast<std::size_t>(0.95*(N-1))] };
}
// Exact same ComputeXxHash64 algorithm, ONLY changing ReadLittleEndian64/32 to memcpy (little-endian)!
static constexpr uint64_t XP1 = 11400714785074694791ull, XP2 = 14029467366897019727ull,
                          XP3 = 1609587929392839161ull,  XP4 = 9650029242287828579ull,
                          XP5 = 2870177450012600261ull;
static inline uint64_t RL64(const std::byte* P) noexcept { uint64_t V; std::memcpy(&V, P, 8); return V; }
static inline uint32_t RL32(const std::byte* P) noexcept { uint32_t V; std::memcpy(&V, P, 4); return V; }
static inline uint64_t XRound(uint64_t A, uint64_t I) noexcept { A += I * XP2; A = std::rotl(A, 31); return A * XP1; }
static inline uint64_t XMerge(uint64_t A, uint64_t V) noexcept { A ^= XRound(0, V); return A * XP1 + XP4; }
static uint64_t Xxh64Memcpy(std::span<const std::byte> B, uint64_t Seed = 0) noexcept {
    const std::byte* C = B.data(); const std::byte* E = C + B.size(); uint64_t H = 0;
    if (B.size() >= 32) {
        uint64_t L1 = Seed + XP1 + XP2, L2 = Seed + XP2, L3 = Seed, L4 = Seed - XP1;
        const std::byte* Lim = E - 32;
        do { L1 = XRound(L1, RL64(C)); C+=8; L2 = XRound(L2, RL64(C)); C+=8; L3 = XRound(L3, RL64(C)); C+=8; L4 = XRound(L4, RL64(C)); C+=8; } while (C <= Lim);
        H = std::rotl(L1,1)+std::rotl(L2,7)+std::rotl(L3,12)+std::rotl(L4,18);
        H = XMerge(H,L1); H = XMerge(H,L2); H = XMerge(H,L3); H = XMerge(H,L4);
    } else H = Seed + XP5;
    H += B.size();
    while (C+8<=E) { H ^= XRound(0, RL64(C)); H = std::rotl(H,27)*XP1+XP4; C+=8; }
    if (C+4<=E) { H ^= uint64_t(RL32(C))*XP1; H = std::rotl(H,23)*XP2+XP3; C+=4; }
    while (C<E) { H ^= uint64_t(std::to_integer<uint8_t>(*C))*XP5; H = std::rotl(H,11)*XP1; ++C; }
    H ^= H>>33; H *= XP2; H ^= H>>29; H *= XP3; H ^= H>>32; return H;
}

struct Geo { std::string Rel, Full; std::size_t Size, CpOff, CpLen, PgnOff, PgnLen; };
static std::vector<Geo> Load(const char* P) {
    std::vector<Geo> O; std::ifstream In(P); std::string L;
    while (std::getline(In, L)) {
        if (L.empty()) continue;
        std::istringstream S(L); Geo G{};
        std::getline(S, G.Rel, '\t'); std::getline(S, G.Full, '\t');
        S >> G.Size >> G.CpOff >> G.CpLen >> G.PgnOff >> G.PgnLen;
        O.push_back(std::move(G));
    }
    return O;
}

int main() {
    auto L1 = Load("/tmp/perf_bench/StudioLobby1Cyclorama.tsv");
    auto All = Load("/tmp/perf_bench/all_geometry.tsv");

    // 1. Verify ReadLittleEndian64 memcpy fix at -O2!
    std::vector<std::byte> Big(35318184, std::byte{0x5A});
    std::vector<double> TPort, TMem;
    uint64_t HP = 0, HM = 0;
    for (int R = 0; R < 20; ++R) {
        double t0 = NowMs(); HP = Serialization::ComputeXxHash64(Big, 0); TPort.push_back(NowMs() - t0);
        t0 = NowMs(); HM = Xxh64Memcpy(Big, 0); TMem.push_back(NowMs() - t0);
    }
    auto SP = Calc(TPort), SM = Calc(TMem);
    printf("XXH_O2_FIX match=%d | byte_loop=%.3fms(p95=%.3f, %.2f GB/s) | memcpy_RL64=%.3fms(p95=%.3f, %.2f GB/s) | speedup=%.2fx\n",
           HP == HM, SP.Med, SP.P95, (Big.size()/1e9)/(SP.Med/1e3), SM.Med, SM.P95, (Big.size()/1e9)/(SM.Med/1e3), SP.Med/SM.Med);

    // 2. Cold read: ifstream vs mmap vs mmap+MADV_SEQUENTIAL vs mmap+MADV_WILLNEED
    auto Drop = [&]() {
        for (const auto& E : L1) {
            int Fd = ::open(E.Full.c_str(), O_RDONLY);
            if (Fd >= 0) { (void)::posix_fadvise(Fd, 0, 0, POSIX_FADV_DONTNEED); ::close(Fd); }
        }
    };
    std::vector<double> CIf, CMm, CMmSeq, CMmWill;
    for (int R = 0; R < 10; ++R) {
        Drop();
        { double t0=NowMs(); uint64_t s=0; for (const auto& E:L1){ std::ifstream In(E.Full,std::ios::binary); std::vector<std::byte> B(E.Size); In.read((char*)B.data(), E.Size); s += Xxh64Memcpy({B.data()+E.CpOff, E.CpLen}); } if(!s) return 1; CIf.push_back(NowMs()-t0); }
        Drop();
        { double t0=NowMs(); uint64_t s=0; for (const auto& E:L1){ Serialization::MemoryMappedFileView V; std::string D; (void)V.Open(E.Full,D); auto Sl=V.InspectSlice(E.CpOff,E.CpLen); s += Xxh64Memcpy(Sl); } if(!s) return 1; CMm.push_back(NowMs()-t0); }
        Drop();
        { double t0=NowMs(); uint64_t s=0; for (const auto& E:L1){ Serialization::MemoryMappedFileView V; std::string D; (void)V.Open(E.Full,D); auto F=V.InspectBytes(); (void)::madvise((void*)F.data(),F.size(),MADV_SEQUENTIAL); auto Sl=V.InspectSlice(E.CpOff,E.CpLen); s += Xxh64Memcpy(Sl); } if(!s) return 1; CMmSeq.push_back(NowMs()-t0); }
        Drop();
        { double t0=NowMs(); uint64_t s=0; for (const auto& E:L1){ Serialization::MemoryMappedFileView V; std::string D; (void)V.Open(E.Full,D); auto F=V.InspectBytes(); (void)::madvise((void*)F.data(),F.size(),MADV_WILLNEED); auto Sl=V.InspectSlice(E.CpOff,E.CpLen); s += Xxh64Memcpy(Sl); } if(!s) return 1; CMmWill.push_back(NowMs()-t0); }
    }
    auto S1=Calc(CIf), S2=Calc(CMm), S3=Calc(CMmSeq), S4=Calc(CMmWill);
    printf("COLD_L1 ifstream+xxh=%.3fms(p95=%.3f) | mmap+xxh=%.3fms(p95=%.3f) | mmap_SEQ+xxh=%.3fms(p95=%.3f) | mmap_WILLNEED+xxh=%.3fms(p95=%.3f)\n",
           S1.Med,S1.P95, S2.Med,S2.P95, S3.Med,S3.P95, S4.Med,S4.P95);

    // 3. Re-test PolygonNetwork DecodePolygonNetworkBinary with CORRECT Shading.MatCapSlot type across ALL 96 files!
    using SlotT = decltype(GeometrySpace::FaceShadingAssignment::MatCapSlot);
    std::vector<std::vector<std::byte>> Pgns;
    for (const auto& E : All) {
        if (E.PgnLen == 0) continue;
        std::ifstream In(E.Full, std::ios::binary);
        std::vector<std::byte> B(E.PgnLen);
        In.seekg(E.PgnOff);
        In.read((char*)B.data(), E.PgnLen);
        Pgns.push_back(std::move(B));
    }
    auto RunPgn = [&](bool Hoist, uint64_t& OutV, uint64_t& OutF, uint64_t& OutBad, uint64_t& OutD) {
        OutV=OutF=OutBad=0; uint64_t D=0x12345678ull;
        std::vector<uint32_t> LV; std::vector<Mathematics::UVAxes> LUV; std::vector<uint8_t> LM;
        for (const auto& Raw : Pgns) {
            std::span<const std::byte> C = Raw;
            uint32_t Mg=0,Vr=0,VC=0,FC=0; uint64_t R1=0,R2=0,R3=0;
            if (!Serialization::ReadPodBytes(C,Mg)||!Serialization::ReadPodBytes(C,Vr)||Mg!=0x314E4750u||Vr!=1u||
                !Serialization::ReadPodBytes(C,VC)||!Serialization::ReadPodBytes(C,FC)||
                !Serialization::ReadPodBytes(C,R1)||!Serialization::ReadPodBytes(C,R2)||!Serialization::ReadPodBytes(C,R3)) { ++OutBad; continue; }
            OutV+=VC; OutF+=FC;
            std::vector<Mathematics::Axis3D> Vt(VC);
            if (Hoist) { std::size_t B=std::size_t(VC)*12u; if(C.size()<B){++OutBad;continue;} if(B) std::memcpy(Vt.data(),C.data(),B); C=C.subspan(B); }
            else { for (uint32_t I=0;I<VC;++I) if(!Serialization::ReadPodBytes(C,Vt[I])){++OutBad;break;} }
            bool Ok=true;
            for (uint32_t F=0;F<FC && Ok;++F) {
                uint16_t Cn=0,La=0,Pa=0; Mathematics::Axis3D Al{}; float Me=0,Rg=0,Sp=0,Mb=0; SlotT Sl{};
                if (!Serialization::ReadPodBytes(C,Cn)||!Serialization::ReadPodBytes(C,La)||!Serialization::ReadPodBytes(C,Pa)||
                    !Serialization::ReadPodBytes(C,Al)||!Serialization::ReadPodBytes(C,Me)||!Serialization::ReadPodBytes(C,Rg)||
                    !Serialization::ReadPodBytes(C,Sp)||!Serialization::ReadPodBytes(C,Mb)||!Serialization::ReadPodBytes(C,Sl)||Cn<3u) { Ok=false; break; }
                if (Hoist) {
                    LV.resize(Cn); LUV.resize(Cn); LM.resize(Cn);
                    for (uint16_t K=0;K<Cn;++K) {
                        if (!Serialization::ReadPodBytes(C,LV[K])||!Serialization::ReadPodBytes(C,LUV[K])||!Serialization::ReadPodBytes(C,LM[K])) { Ok=false; break; }
                        D ^= uint64_t(LV[K]) + LM[K]; D *= 0x100000001b3ull;
                    }
                } else {
                    std::vector<uint32_t> V(Cn); std::vector<Mathematics::UVAxes> U(Cn); std::vector<uint8_t> M(Cn);
                    for (uint16_t K=0;K<Cn;++K) {
                        if (!Serialization::ReadPodBytes(C,V[K])||!Serialization::ReadPodBytes(C,U[K])||!Serialization::ReadPodBytes(C,M[K])) { Ok=false; break; }
                        D ^= uint64_t(V[K]) + M[K]; D *= 0x100000001b3ull;
                    }
                }
            }
            if (!Ok) ++OutBad;
        }
        OutD = D;
    };
    uint64_t V1,F1,B1,D1,V2,F2,B2,D2;
    std::vector<double> TP1, TP2;
    for (int R=0;R<25;++R) {
        double t0=NowMs(); RunPgn(false,V1,F1,B1,D1); TP1.push_back(NowMs()-t0);
        t0=NowMs(); RunPgn(true,V2,F2,B2,D2); TP2.push_back(NowMs()-t0);
    }
    auto SP1=Calc(TP1), SP2=Calc(TP2);
    printf("PGN_FIXED files=%zu verts=%llu faces=%llu bad=%llu/%llu match=%d sizeof_slot=%zu | per_face=%.3fms(p95=%.3f) | hoisted=%.3fms(p95=%.3f) | speedup=%.2fx\n",
           Pgns.size(), (unsigned long long)V1, (unsigned long long)F1, (unsigned long long)B1, (unsigned long long)B2,
           D1==D2, sizeof(SlotT), SP1.Med, SP1.P95, SP2.Med, SP2.P95, SP1.Med/SP2.Med);
    return 0;
}
