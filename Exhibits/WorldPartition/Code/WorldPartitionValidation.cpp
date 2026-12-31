/*============================================================================================================================================
                                                      WORLDPARTITIONVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Validation & benchmark suite for WorldPartitionDivision: 6 ported levels, O(1) slots, AOI hysteresis, zero-waste replication & convergence

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionCatalogue.h"
#include "Engine/WorldPartition/RegionFieldSampler.h"
#include "Engine/WorldPartition/RegionManifestToml.h"
#include "Engine/WorldPartition/RegionReplication.h"
#include "Engine/WorldPartition/WorldPartitionDivision.h"

#include <chrono>
#include <cmath>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <string>
#include <vector>

using namespace Frontier::WorldPartition;

namespace
{

struct ValidationCounter
{
    uint32_t PassedCount = 0u;
    uint32_t FailedCount = 0u;

    void Confirm(bool Condition, const char* Description)
    {
        if (Condition)
        {
            ++PassedCount;
        }
        else
        {
            ++FailedCount;
            std::cerr << "[FAIL] " << Description << "\n";
        }
    }
};

struct BenchmarkMetrics
{
    uint64_t NaiveFullSnapshotBytes    = 0ull;
    uint64_t GenesisManifestBytes      = 0ull;
    uint64_t IdleTickBytes             = 0ull;
    uint64_t SingleEnvMutationBytes    = 0ull;
    uint64_t SingleHydroMutationBytes  = 0ull;
    uint64_t SingleCraterEditBytes     = 0ull;
    uint64_t SuppressedOutOfAoiBytes   = 0ull;
    uint64_t ResyncSingleRegionBytes   = 0ull;
    uint64_t AlignmentPulseBytes       = 0ull;
    uint64_t TomlManifestBytes         = 0ull;
    double   RefreshMeanMicroseconds   = 0.0;
    double   DeltaEncodeMicroseconds   = 0.0;
    double   Sample64x64Milliseconds   = 0.0;
    uint32_t StressRegionCount         = 1024u;
    uint32_t StressObserverCount       = 16u;
    uint32_t StressTickCount           = 2000u;
    uint64_t HostFinalDigest           = 0ull;
    uint32_t AllPeersConvergedEnabled  = 0u;
};

[[nodiscard]] SectorCoordinate MakeSectorOrigin(int32_t SectorX, int32_t SectorY, int32_t SectorZ = 0) noexcept
{
    return SectorCoordinate{ SectorX, SectorY, SectorZ, 0.0f, 0.0f, 0.0f };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    ValidationCounter Checks{};
    BenchmarkMetrics  Metrics{};

    std::cout << "=== Frontier WorldPartitionDivision Validation & Benchmark ===\n";

    // ① Token layout, O(1) vacancy recycling, and stale-generation rejection
    WorldPartitionDivision HostWorld{};
    HostWorld.ReserveCapacity(16u);

    const std::array<uint32_t, 6u> PresetOrder = { 1u, 10u, 11u, 12u, 13u, 101u };
    const std::array<SectorCoordinate, 6u> SectorLayout = {
        MakeSectorOrigin(0, 0),    // #01 Red-Rock Wash Canyon
        MakeSectorOrigin(8, 0),    // #10 Crescent Dunes & Oasis
        MakeSectorOrigin(16, 0),   // #11 S-Bend Cathedral Canyon
        MakeSectorOrigin(24, 0),   // #12 Overhanging Gorge & Arch Pass
        MakeSectorOrigin(0, 12),   // #13 Sand Dunes & Multi-Oasis (2.2 km erg)
        MakeSectorOrigin(12, 12)   // #101 Level 1 Inverted Underwater Maze
    };

    std::array<RegionToken, 6u> RegionTokens{};
    for (std::size_t Index = 0u; Index < PresetOrder.size(); ++Index)
    {
        const RegionGenesisDescriptor Desc = FormulatePresetGenesisDescriptor(PresetOrder[Index], SectorLayout[Index]);
        RegionTokens[Index] = HostWorld.IssueRegionSlot(Desc);
        Checks.Confirm(RegionTokens[Index].QueryValid(), "Issued preset region token valid.");
    }
    Checks.Confirm(HostWorld.QueryActiveRegionCount() == 6u, "All 6 ported levels coexist inside 1 world.");

    // Dynamic slot recycle + stale handle safety
    const RegionGenesisDescriptor TempDesc = FormulatePresetGenesisDescriptor(12u, MakeSectorOrigin(40, 40), 7777u);
    const RegionToken TempFirst = HostWorld.IssueRegionSlot(TempDesc);
    Checks.Confirm(HostWorld.ReclaimRegionSlot(TempFirst), "Reclaim temporary region slot.");
    Checks.Confirm(!HostWorld.AuthenticateToken(TempFirst), "Reclaimed token immediately invalidated.");
    const RegionToken TempReused = HostWorld.IssueRegionSlot(TempDesc);
    Checks.Confirm(TempReused.SlotIndex == TempFirst.SlotIndex, "O(1) vacancy stack recycled exact slot index.");
    Checks.Confirm(TempReused.Generation != TempFirst.Generation, "Recycled slot bumped generation counter.");
    Checks.Confirm(!HostWorld.AuthenticateToken(TempFirst), "Stale handle rejected after slot reuse.");
    Checks.Confirm(HostWorld.ReclaimRegionSlot(TempReused), "Reclaim reused temporary slot.");
    HostWorld.ClearPendingMutations();

    // ② Portal aperture links inside 1 unified world + residency hysteresis anti-thrashing
    Checks.Confirm(HostWorld.AttachPortalLink(RegionTokens[2], RegionPortalLink{ RegionTokens[3], 420.0f, 0.0f, 18.0f, 12.0f, 1u, 1u }),
        "Link Canyon #11 to Gorge #12 via portal aperture.");
    Checks.Confirm(HostWorld.AttachPortalLink(RegionTokens[4], RegionPortalLink{ RegionTokens[5], 0.0f, 800.0f, 16.0f, 14.0f, 1u, 1u }),
        "Link Sand Dunes #13 to Inverted Underwater Maze #101.");

    const RegionToken DunesToken = RegionTokens[4]; // Preset #13 at sector (0, 12), active radius = 1260 m
    ObserverAnchor WalkingPeer{ 0u, 1u, { 0u, 0u, 0u }, MakeSectorOrigin(0, 12), 1800.0f };
    ResidencyRefreshSummary RefreshA = HostWorld.RefreshObserverResidency(std::span<const ObserverAnchor>(&WalkingPeer, 1u));
    Checks.Confirm(HostWorld.QueryResidencyPhase(DunesToken) == ResidencyPhase::Active, "Observer at Dunes #13 activates region.");
    Checks.Confirm(RefreshA.ActiveRegionCount >= 1u, "At least one region Active.");

    // Step just past ActiveRadius (1260 m) but inside hysteresis band (+96 m = 1356 m): must STAY Active!
    WalkingPeer.Position = SectorCoordinate{ 0, 17, 0, 0.0f, 20.0f, 0.0f }; // 5*256 + 20 = 1300 m
    (void)HostWorld.RefreshObserverResidency(std::span<const ObserverAnchor>(&WalkingPeer, 1u));
    Checks.Confirm(HostWorld.QueryResidencyPhase(DunesToken) == ResidencyPhase::Active, "Hysteresis prevents border thrashing.");

    // ③ Multi-peer zero-waste replication simulation (US, Egypt, China + Late Joiner)
    WorldPartitionDivision ClientUs{};
    WorldPartitionDivision ClientEgypt{};
    WorldPartitionDivision ClientChina{};
    WorldPartitionDivision ClientLateJoin{};

    std::vector<ObserverAnchor> MultiPeers = {
        ObserverAnchor{ 0u, 1u, { 0u, 0u, 0u }, MakeSectorOrigin(0, 12),  1800.0f }, // US near Dunes #13
        ObserverAnchor{ 1u, 1u, { 0u, 0u, 0u }, MakeSectorOrigin(2, 12),  1800.0f }, // Egypt near Dunes #13
        ObserverAnchor{ 2u, 1u, { 0u, 0u, 0u }, MakeSectorOrigin(24, 0),  1200.0f }  // China far away at Gorge #12
    };
    (void)HostWorld.RefreshObserverResidency(MultiPeers);
    HostWorld.ClearPendingMutations();

    Metrics.NaiveFullSnapshotBytes = EstimateNaiveFullWorldSnapshotBytes(HostWorld, 64u);

    std::vector<uint8_t> WirePacket{};
    EncodedPacketMetrics EncMetrics{};
    DecodedPacketSummary DecSummary{};

    Checks.Confirm(EncodeGenesisManifestPacket(HostWorld, WirePacket, &EncMetrics), "Encode initial Genesis manifest.");
    Metrics.GenesisManifestBytes = WirePacket.size();

    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientUs, DecSummary), "US decodes Genesis manifest.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientEgypt, DecSummary), "Egypt decodes Genesis manifest.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientChina, DecSummary), "China decodes Genesis manifest.");

    const uint64_t InitialDigest = HostWorld.ComputeWorldAlignmentDigest();
    Checks.Confirm(ClientUs.ComputeWorldAlignmentDigest() == InitialDigest, "US matches Host genesis digest.");
    Checks.Confirm(ClientEgypt.ComputeWorldAlignmentDigest() == InitialDigest, "Egypt matches Host genesis digest.");
    Checks.Confirm(ClientChina.ComputeWorldAlignmentDigest() == InitialDigest, "China matches Host genesis digest.");

    // Initialize peer trackers at genesis revision
    std::array<ReplicationPeerTracker, 3u> Trackers{};
    for (uint32_t PeerIndex = 0u; PeerIndex < 3u; ++PeerIndex)
    {
        Trackers[PeerIndex].PeerIdentifier         = PeerIndex;
        Trackers[PeerIndex].GenesisCompleteEnabled = 1u;
        Trackers[PeerIndex].InterestFilterEnabled  = 1u;
        Trackers[PeerIndex].SyncedRegionRevisions.resize(HostWorld.QueryAllocatedSlotCount(), 0u);
        for (uint32_t SlotIndex = 0u; SlotIndex < HostWorld.QueryAllocatedSlotCount(); ++SlotIndex)
        {
            Trackers[PeerIndex].SyncedRegionRevisions[SlotIndex] = HostWorld.InspectStore().Revisions[SlotIndex];
        }
        Trackers[PeerIndex].LastAcknowledgedRevision = HostWorld.QueryWorldRevision();
    }

    // Idle ticks: MUST emit literally 0 bytes!
    for (uint32_t Tick = 0u; Tick < 100u; ++Tick)
    {
        Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[0], WirePacket, &EncMetrics), "Idle tick delta encode.");
        Metrics.IdleTickBytes += EncMetrics.ByteCount;
    }
    Checks.Confirm(Metrics.IdleTickBytes == 0ull, "100 consecutive idle ticks emit exactly 0 bytes.");

    // Single-field environment change on Dunes #13
    RegionEnvironmentProfile DesertDusk = HostWorld.InspectStore().Environments[DunesToken.SlotIndex];
    DesertDusk.SunElevationDegrees = 12.0f;
    DesertDusk.SunAzimuthDegrees   = 168.0f;
    Checks.Confirm(HostWorld.ReconfigureEnvironment(DunesToken, DesertDusk), "Host updates Dunes #13 sun angle.");

    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[0], WirePacket, &EncMetrics), "Encode env delta for US.");
    Metrics.SingleEnvMutationBytes = EncMetrics.ByteCount;
    Checks.Confirm(EncMetrics.IncludedRegionCount == 1u, "Only Dunes #13 serialized on 1-region env change.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientUs, DecSummary), "US applies env delta.");

    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[1], WirePacket, &EncMetrics), "Encode env delta for Egypt.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientEgypt, DecSummary), "Egypt applies env delta.");

    // China is far away at Gorge #12 — mutation MUST be suppressed!
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[2], WirePacket, &EncMetrics), "Encode env delta for China.");
    Checks.Confirm(EncMetrics.ByteCount == 0u && EncMetrics.SuppressedRegionCount == 1u, "China out-of-AOI mutation suppressed (0 B).");
    Metrics.SuppressedOutOfAoiBytes += Metrics.SingleEnvMutationBytes;

    // Single-field hydrology change (multi-oasis expansion: 1 -> 4 oases)
    RegionHydrologyProfile ExpandedOasis = HostWorld.InspectStore().Hydrologies[DunesToken.SlotIndex];
    ExpandedOasis.OasisCount             = 4u;
    ExpandedOasis.OasisStyle             = OasisFormation::TwinLagoon;
    ExpandedOasis.WaterLevelOffsetMeters = 1.25f;
    Checks.Confirm(HostWorld.ReconfigureHydrology(DunesToken, ExpandedOasis), "Host expands Dunes #13 to 4 oases.");

    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[0], WirePacket, &EncMetrics), "Encode hydro delta for US.");
    Metrics.SingleHydroMutationBytes = EncMetrics.ByteCount;
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientUs, DecSummary), "US applies hydro delta.");
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[1], WirePacket, &EncMetrics), "Encode hydro delta for Egypt.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientEgypt, DecSummary), "Egypt applies hydro delta.");
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[2], WirePacket, &EncMetrics), "Suppress hydro delta for far China.");
    Checks.Confirm(EncMetrics.ByteCount == 0u, "China hydro delta suppressed while out of AOI.");
    Metrics.SuppressedOutOfAoiBytes += Metrics.SingleHydroMutationBytes;

    // Sparse terrain edit (crater carved inside Dunes #13 — 32 B struct, NOT heightmap!)
    RegionSparseEdit Crater{};
    Crater.Category     = SurfaceEditCategory::TerrainCrater;
    Crater.LocalX       = 120.0f;
    Crater.LocalY       = -80.0f;
    Crater.LocalZ       = 16.0f;
    Crater.RadiusMeters = 48.0f;
    Crater.Magnitude    = -7.5f;
    Checks.Confirm(HostWorld.AppendSparseEdit(DunesToken, Crater), "Host appends sparse terrain crater.");

    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[0], WirePacket, &EncMetrics), "Encode sparse crater for US.");
    Metrics.SingleCraterEditBytes = EncMetrics.ByteCount;
    Checks.Confirm(EncMetrics.IncludedEditCount == 1u, "Only 1 sparse edit sent on wire.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientUs, DecSummary), "US applies crater edit.");
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[1], WirePacket, &EncMetrics), "Encode sparse crater for Egypt.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientEgypt, DecSummary), "Egypt applies crater edit.");
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[2], WirePacket, &EncMetrics), "Suppress crater edit for far China.");
    Checks.Confirm(EncMetrics.ByteCount == 0u, "China crater delta suppressed while out of AOI.");
    Metrics.SuppressedOutOfAoiBytes += Metrics.SingleCraterEditBytes;

    // Now China drives into Dunes #13 interest range — MUST automatically catch up to exact Host digest!
    MultiPeers[2].Position = MakeSectorOrigin(1, 12);
    (void)HostWorld.RefreshObserverResidency(MultiPeers);
    Checks.Confirm(EncodeIncrementalDeltaPacket(HostWorld, Trackers[2], WirePacket, &EncMetrics), "Encode catch-up delta for China.");
    Checks.Confirm(EncMetrics.ByteCount > 0u && EncMetrics.IncludedRegionCount >= 1u, "China automatically receives missed deltas on AOI entry.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientChina, DecSummary), "China applies catch-up delta.");

    // Late joiner joins AFTER all edits — MUST match exact 1-world digest!
    Checks.Confirm(EncodeGenesisManifestPacket(HostWorld, WirePacket, &EncMetrics), "Encode late-join Genesis manifest.");
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientLateJoin, DecSummary), "Late joiner decodes Genesis manifest.");

    const uint64_t FinalHostDigest = HostWorld.ComputeWorldAlignmentDigest();
    Metrics.HostFinalDigest = FinalHostDigest;
    const bool AllConverged =
        (ClientUs.ComputeWorldAlignmentDigest() == FinalHostDigest) &&
        (ClientEgypt.ComputeWorldAlignmentDigest() == FinalHostDigest) &&
        (ClientChina.ComputeWorldAlignmentDigest() == FinalHostDigest) &&
        (ClientLateJoin.ComputeWorldAlignmentDigest() == FinalHostDigest);
    Metrics.AllPeersConvergedEnabled = AllConverged ? 1u : 0u;
    Checks.Confirm(ClientUs.ComputeWorldAlignmentDigest() == FinalHostDigest, "US converged to exact Host digest.");
    Checks.Confirm(ClientEgypt.ComputeWorldAlignmentDigest() == FinalHostDigest, "Egypt converged to exact Host digest.");
    Checks.Confirm(ClientChina.ComputeWorldAlignmentDigest() == FinalHostDigest, "China caught up & converged to exact Host digest.");
    Checks.Confirm(ClientLateJoin.ComputeWorldAlignmentDigest() == FinalHostDigest, "Late joiner converged to exact Host digest.");

    // ④ Alignment pulse + corruption rejection + targeted single-region resync
    Checks.Confirm(EncodeAlignmentDigestPacket(HostWorld, WirePacket), "Encode 8-byte alignment pulse.");
    Metrics.AlignmentPulseBytes = WirePacket.size();
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientUs, DecSummary), "US decodes alignment pulse.");
    Checks.Confirm(DecSummary.CarriedAlignmentDigest == FinalHostDigest, "Alignment pulse carries exact host digest.");

    // Flip 1 bit -> MUST reject cleanly
    std::vector<uint8_t> Corrupted = WirePacket;
    Corrupted.back() ^= 0x04u;
    Checks.Confirm(!DecodeAndApplyReplicationPacket(Corrupted, ClientUs, DecSummary), "CRC32C rejects 1-bit corrupted packet.");

    // Truncate -> MUST reject cleanly
    std::vector<uint8_t> Truncated(WirePacket.begin(), WirePacket.begin() + 10);
    Checks.Confirm(!DecodeAndApplyReplicationPacket(Truncated, ClientUs, DecSummary), "Bounds check rejects truncated packet.");

    // Deliberately desync 1 region on ClientChina, then repair ONLY that 1 region!
    ClientChina.ReconfigureEnvironment(DunesToken, RegionEnvironmentProfile{ 12.0f, 88.0f, 0.0f, 45.0f });
    Checks.Confirm(ClientChina.ComputeWorldAlignmentDigest() != FinalHostDigest, "Detected single-region divergence.");
    Checks.Confirm(EncodeSingleRegionResyncPacket(HostWorld, DunesToken, WirePacket), "Encode single-region resync directive.");
    Metrics.ResyncSingleRegionBytes = WirePacket.size();
    Checks.Confirm(DecodeAndApplyReplicationPacket(WirePacket, ClientChina, DecSummary), "China applies single-region resync.");
    Checks.Confirm(ClientChina.ComputeWorldAlignmentDigest() == FinalHostDigest, "China restored to exact Host digest.");

    // ⑤ Bit-identical procedural terrain reconstruction across all 6 ported levels
    const auto SampleStart = std::chrono::steady_clock::now();
    for (std::size_t Index = 0u; Index < PresetOrder.size(); ++Index)
    {
        const RegionPresetSpecification* Preset = ResolveRegionPresetByOrdinal(PresetOrder[Index]);
        Checks.Confirm(Preset != nullptr, "Resolved ported level preset.");
        if (Preset == nullptr) continue;

        RegionGenesisDescriptor HostDesc{};
        RegionGenesisDescriptor PeerDesc{};
        Checks.Confirm(HostWorld.ExtractGenesisDescriptor(RegionTokens[Index], HostDesc), "Extract Host region descriptor.");
        Checks.Confirm(ClientLateJoin.ExtractGenesisDescriptor(RegionTokens[Index], PeerDesc), "Extract Peer region descriptor.");

        const uint64_t HostSurfaceDigest = ComputeRegionSurfaceDigest64(
            *Preset, HostDesc.GenerationSeed, HostDesc.Environment, HostDesc.Hydrology,
            HostWorld.InspectSparseEdits(RegionTokens[Index]), 64u);
        const uint64_t PeerSurfaceDigest = ComputeRegionSurfaceDigest64(
            *Preset, PeerDesc.GenerationSeed, PeerDesc.Environment, PeerDesc.Hydrology,
            ClientLateJoin.InspectSparseEdits(RegionTokens[Index]), 64u);
        Checks.Confirm(HostSurfaceDigest == PeerSurfaceDigest, "Bit-identical procedural heightfield across Host & Peer.");
    }
    const auto SampleEnd = std::chrono::steady_clock::now();
    Metrics.Sample64x64Milliseconds = std::chrono::duration<double, std::milli>(SampleEnd - SampleStart).count() / 6.0;

    // ⑥ TOML manifest round-trip check
    const std::string TomlManifest = EncodeWorldManifestToml(HostWorld);
    Metrics.TomlManifestBytes = TomlManifest.size();
    WorldPartitionDivision LoadedWorld{};
    std::string TomlDiagnostic{};
    Checks.Confirm(DecodeWorldManifestToml(TomlManifest, LoadedWorld, TomlDiagnostic), "Decode TOML world manifest cleanly.");
    Checks.Confirm(LoadedWorld.ComputeWorldAlignmentDigest() == FinalHostDigest, "TOML round-trip preserves exact alignment digest.");

    // ⑦ 1,024-region × 16-observer × 2,000-tick performance benchmark
    WorldPartitionDivision StressWorld{};
    StressWorld.ReserveCapacity(Metrics.StressRegionCount);
    for (uint32_t Index = 0u; Index < Metrics.StressRegionCount; ++Index)
    {
        const int32_t GridX = static_cast<int32_t>(Index % 32u) * 8;
        const int32_t GridY = static_cast<int32_t>(Index / 32u) * 8;
        const uint32_t PresetId = PresetOrder[Index % PresetOrder.size()];
        (void)StressWorld.IssueRegionSlot(FormulatePresetGenesisDescriptor(PresetId, MakeSectorOrigin(GridX, GridY)));
    }
    StressWorld.ClearPendingMutations();

    std::vector<ObserverAnchor> StressObservers{};
    for (uint32_t PeerId = 0u; PeerId < Metrics.StressObserverCount; ++PeerId)
    {
        StressObservers.push_back(ObserverAnchor{
            PeerId, 1u, { 0u, 0u, 0u },
            MakeSectorOrigin(static_cast<int32_t>(PeerId * 12u % 256u), static_cast<int32_t>((PeerId * 24u) % 256u)),
            1800.0f
        });
    }

    const auto RefreshStart = std::chrono::steady_clock::now();
    for (uint32_t Tick = 0u; Tick < Metrics.StressTickCount; ++Tick)
    {
        (void)StressWorld.RefreshObserverResidency(StressObservers);
    }
    const auto RefreshEnd = std::chrono::steady_clock::now();
    Metrics.RefreshMeanMicroseconds =
        std::chrono::duration<double, std::micro>(RefreshEnd - RefreshStart).count() /
        static_cast<double>(Metrics.StressTickCount);

    ReplicationPeerTracker StressTracker{};
    StressTracker.PeerIdentifier         = 0u;
    StressTracker.GenesisCompleteEnabled = 1u;
    StressTracker.InterestFilterEnabled  = 1u;
    StressTracker.SyncedRegionRevisions.resize(StressWorld.QueryAllocatedSlotCount(), 1u);
    for (uint32_t SlotIndex = 0u; SlotIndex < StressWorld.QueryAllocatedSlotCount(); ++SlotIndex)
    {
        StressTracker.SyncedRegionRevisions[SlotIndex] = StressWorld.InspectStore().Revisions[SlotIndex];
    }
    StressWorld.ClearPendingMutations();

    const auto DeltaStart = std::chrono::steady_clock::now();
    for (uint32_t Tick = 0u; Tick < Metrics.StressTickCount; ++Tick)
    {
        (void)EncodeIncrementalDeltaPacket(StressWorld, StressTracker, WirePacket, &EncMetrics);
    }
    const auto DeltaEnd = std::chrono::steady_clock::now();
    Metrics.DeltaEncodeMicroseconds =
        std::chrono::duration<double, std::micro>(DeltaEnd - DeltaStart).count() /
        static_cast<double>(Metrics.StressTickCount);

    // Emit reproducible JSON results report
    std::filesystem::create_directories("Exhibits/WorldPartition/Results");
    std::ofstream JsonOut("Exhibits/WorldPartition/Results/BenchmarkResults.json");
    JsonOut << std::fixed << std::setprecision(3);
    JsonOut << "{\n";
    JsonOut << "  \"passed_checks\": " << Checks.PassedCount << ",\n";
    JsonOut << "  \"failed_checks\": " << Checks.FailedCount << ",\n";
    JsonOut << "  \"region_token_bytes\": " << sizeof(RegionToken) << ",\n";
    JsonOut << "  \"sparse_edit_bytes\": " << sizeof(RegionSparseEdit) << ",\n";
    JsonOut << "  \"naive_full_snapshot_bytes\": " << Metrics.NaiveFullSnapshotBytes << ",\n";
    JsonOut << "  \"genesis_manifest_bytes\": " << Metrics.GenesisManifestBytes << ",\n";
    JsonOut << "  \"idle_tick_bytes\": " << Metrics.IdleTickBytes << ",\n";
    JsonOut << "  \"single_env_mutation_bytes\": " << Metrics.SingleEnvMutationBytes << ",\n";
    JsonOut << "  \"single_hydro_mutation_bytes\": " << Metrics.SingleHydroMutationBytes << ",\n";
    JsonOut << "  \"single_crater_edit_bytes\": " << Metrics.SingleCraterEditBytes << ",\n";
    JsonOut << "  \"suppressed_out_of_aoi_bytes\": " << Metrics.SuppressedOutOfAoiBytes << ",\n";
    JsonOut << "  \"resync_single_region_bytes\": " << Metrics.ResyncSingleRegionBytes << ",\n";
    JsonOut << "  \"alignment_pulse_bytes\": " << Metrics.AlignmentPulseBytes << ",\n";
    JsonOut << "  \"toml_manifest_bytes\": " << Metrics.TomlManifestBytes << ",\n";
    JsonOut << "  \"refresh_1024r_16p_us\": " << Metrics.RefreshMeanMicroseconds << ",\n";
    JsonOut << "  \"idle_delta_1024r_us\": " << Metrics.DeltaEncodeMicroseconds << ",\n";
    JsonOut << "  \"procedural_sample_64x64_ms\": " << Metrics.Sample64x64Milliseconds << ",\n";
    JsonOut << "  \"all_peers_converged\": " << (Metrics.AllPeersConvergedEnabled ? "true" : "false") << ",\n";
    JsonOut << "  \"host_alignment_digest_hex\": \"0x" << std::hex << Metrics.HostFinalDigest << std::dec << "\"\n";
    JsonOut << "}\n";
    JsonOut.close();

    // Console summary table
    std::cout << "\nChecks: " << Checks.PassedCount << " PASSED / " << Checks.FailedCount << " FAILED\n";
    std::cout << "Naive 6-region full snapshot (64x64): " << Metrics.NaiveFullSnapshotBytes << " B\n";
    std::cout << "Genesis manifest (all 6 levels):      " << Metrics.GenesisManifestBytes << " B ("
              << std::fixed << std::setprecision(1)
              << (static_cast<double>(Metrics.NaiveFullSnapshotBytes) / static_cast<double>(Metrics.GenesisManifestBytes))
              << "x smaller)\n";
    std::cout << "100 idle ticks wire bytes:            " << Metrics.IdleTickBytes << " B\n";
    std::cout << "Single sun/weather mutation:          " << Metrics.SingleEnvMutationBytes << " B\n";
    std::cout << "Single oasis/hydrology mutation:      " << Metrics.SingleHydroMutationBytes << " B\n";
    std::cout << "Single sparse terrain crater edit:    " << Metrics.SingleCraterEditBytes << " B\n";
    std::cout << "Single-region resync directive:       " << Metrics.ResyncSingleRegionBytes << " B\n";
    std::cout << "Alignment digest pulse:               " << Metrics.AlignmentPulseBytes << " B\n";
    std::cout << "Out-of-AOI bytes saved (China peer):  " << Metrics.SuppressedOutOfAoiBytes << " B\n";
    std::cout << "TOML manifest (6 levels + edits):     " << Metrics.TomlManifestBytes << " B\n";
    std::cout << std::setprecision(3);
    std::cout << "1,024 regions x 16 observers refresh: " << Metrics.RefreshMeanMicroseconds << " us/tick\n";
    std::cout << "1,024 regions idle delta encode:      " << Metrics.DeltaEncodeMicroseconds << " us/tick\n";
    std::cout << "64x64 deterministic terrain sample:   " << Metrics.Sample64x64Milliseconds << " ms/level\n";
    std::cout << "Host alignment digest:                0x" << std::hex << Metrics.HostFinalDigest << std::dec << "\n";
    std::cout << "All 4 peers + Late Joiner converged:  " << (Metrics.AllPeersConvergedEnabled ? "YES" : "NO") << "\n";

    return (Checks.FailedCount == 0u) ? 0 : 1;
}
