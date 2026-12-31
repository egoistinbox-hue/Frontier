/*============================================================================================================================================
                                                      PORTALTRANSITIONVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Validation for portal-swapped WorldBundles (Lobby 1 -> Dunes #13 Sunset -> Maze #101): zero bleed, <=2 resident & replicated swap

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/WorldBundleTransition.h"

#include <cstdint>
#include <iostream>
#include <vector>

using namespace Frontier::WorldPartition;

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

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    CheckTally Tally{};
    std::cout << "=== Frontier PortalTransitionSequence Validation ===\n";

    const std::vector<WorldBundleDescriptor> Lineup = BuildCanonicalPortalWorldLineup();

    auto SetupSequence = [&](PortalTransitionSequence& Sequence, SharedAssetRetentionTable& Cache)
    {
        for (const WorldBundleDescriptor& Bundle : Lineup)
        {
            Tally.Confirm(Sequence.RegisterBundleDescriptor(Bundle), "Register world bundle descriptor.");
        }
        Tally.Confirm(Sequence.ActivateInitialWorld(1u, Cache), "Boot Lobby 1 Cyclorama.");
    };

    PortalTransitionSequence  HostSeq{}, PeerUsSeq{}, PeerEgyptSeq{}, LateJoinSeq{};
    SharedAssetRetentionTable HostCache{}, PeerUsCache{}, PeerEgyptCache{}, LateJoinCache{};
    SetupSequence(HostSeq, HostCache);
    SetupSequence(PeerUsSeq, PeerUsCache);
    SetupSequence(PeerEgyptSeq, PeerEgyptCache);

    Tally.Confirm(HostSeq.QueryResidentWorldCount() == 1u, "Only Lobby 1 resident initially.");
    Tally.Confirm(HostCache.CacheMissCount == 3u && HostCache.CacheHitCount == 0u, "Lobby loads 3 shared vehicle assets once.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->Clouds.CloudsEnabled == 0u, "Lobby has zero clouds.");

    std::vector<uint8_t> WireBytes{};
    PortalTransitionDirective Decoded{};

    // Jump 1: Lobby 1 -> Dunes #13 Sunset
    Tally.Confirm(HostSeq.BeginPortalPrefetch(13u, 1u, HostCache), "Host starts prefetching Dunes #13.");
    Tally.Confirm(HostSeq.QueryResidentWorldCount() == 2u, "Exactly 2 worlds resident during prefetch.");
    Tally.Confirm(HostCache.CacheHitCount == 3u, "Shared vehicle assets hit RAM cache on Dunes #13 prefetch (0 re-bake).");

    PortalTransitionDirective Prefetch1{ TransitionPacketCategory::PrefetchHint, 0u, 1u, 13u, 13u, 13042u, 1u, 1u };
    Tally.Confirm(EncodePortalTransitionPacket(Prefetch1, WireBytes), "Encode 40 B prefetch hint.");
    Tally.Confirm(WireBytes.size() == 40u, "Prefetch packet strictly 40 bytes.");
    Tally.Confirm(DecodePortalTransitionPacket(WireBytes, Decoded), "Decode prefetch hint.");
    Tally.Confirm(PeerUsSeq.ApplyReplicatedDirective(Decoded, PeerUsCache), "US applies prefetch hint.");
    Tally.Confirm(PeerEgyptSeq.ApplyReplicatedDirective(Decoded, PeerEgyptCache), "Egypt applies prefetch hint.");

    Tally.Confirm(HostSeq.ExecuteAtomicSwap(13u, 1u), "Host atomically swaps to Dunes #13 Sunset.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->Atmosphere.SunElevationDegrees == 12.0f, "Dunes sunset elevation swapped atomically.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->Clouds.CloudsEnabled == 1u, "Dunes clouds enabled with zero Lobby bleed.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->ParticlesAudio.ParticlePresetOrdinal == 13u, "Dunes blowing sand particles active.");
    Tally.Confirm(HostSeq.InspectRetiringWorld() != nullptr && HostSeq.InspectRetiringWorld()->WorldIdentifier == 1u, "Lobby queued for deferred GPU reclaim.");

    PortalTransitionDirective Swap1{ TransitionPacketCategory::SwapDirective, HostSeq.QueryTransitionSequence(), 1u, 13u, 13u, 13042u, 1u, HostSeq.QueryWorldRevision() };
    Tally.Confirm(EncodePortalTransitionPacket(Swap1, WireBytes), "Encode 40 B atomic swap directive.");
    Tally.Confirm(DecodePortalTransitionPacket(WireBytes, Decoded), "Decode swap directive.");
    Tally.Confirm(PeerUsSeq.ApplyReplicatedDirective(Decoded, PeerUsCache), "US swaps atomically to Dunes #13.");
    Tally.Confirm(PeerEgyptSeq.ApplyReplicatedDirective(Decoded, PeerEgyptCache), "Egypt swaps atomically to Dunes #13.");

    // Cannot reclaim before GPU timeline retires
    Tally.Confirm(!HostSeq.CompleteDeferredReclaim(1ull, HostCache), "Refuse premature free before GPU timeline tick.");
    Tally.Confirm(HostSeq.CompleteDeferredReclaim(3ull, HostCache), "Reclaim Lobby 1 after GPU timeline tick.");
    Tally.Confirm(HostSeq.QueryResidentWorldCount() == 1u, "Only Dunes #13 resident after Lobby reclaimed.");
    Tally.Confirm(HostCache.WorldOnlyPurgeCount == 1u, "Lobby world-only resources reclaimed safely.");

    // Jump 2: Dunes #13 Sunset -> Level 1 Inverted Underwater Maze #101
    Tally.Confirm(HostSeq.BeginPortalPrefetch(101u, 2u, HostCache), "Host starts prefetching Maze #101.");
    Tally.Confirm(HostCache.CacheHitCount == 6u, "Shared vehicle assets hit RAM cache again on Maze #101.");
    Tally.Confirm(HostSeq.ExecuteAtomicSwap(101u, 2u), "Host swaps atomically to Maze #101.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->Atmosphere.OceanCeilingMeters == 46.0f, "Maze overhead Snell ceiling active.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->Clouds.CloudsEnabled == 0u, "Dunes clouds cleared completely on Maze entry.");
    Tally.Confirm(HostSeq.InspectActiveWorld()->ParticlesAudio.ParticlePresetOrdinal == 101u, "Maze caustic motes active.");
    Tally.Confirm(HostSeq.CompleteDeferredReclaim(5ull, HostCache), "Reclaim Dunes #13 after GPU timeline tick.");
    Tally.Confirm(HostSeq.QueryResidentWorldCount() == 1u, "Only Maze #101 resident after Dunes reclaimed.");
    Tally.Confirm(HostSeq.QueryPeakResidentWorldCount() == 2u, "Peak resident world count strictly <= 2.");

    PortalTransitionDirective Swap2{ TransitionPacketCategory::SwapDirective, HostSeq.QueryTransitionSequence(), 13u, 101u, 101u, 10101u, 2u, HostSeq.QueryWorldRevision() };
    Tally.Confirm(EncodePortalTransitionPacket(Swap2, WireBytes), "Encode Maze #101 swap directive.");
    Tally.Confirm(DecodePortalTransitionPacket(WireBytes, Decoded), "Decode Maze #101 swap directive.");
    Tally.Confirm(PeerUsSeq.ApplyReplicatedDirective(Decoded, PeerUsCache), "US swaps to Maze #101.");
    Tally.Confirm(PeerEgyptSeq.ApplyReplicatedDirective(Decoded, PeerEgyptCache), "Egypt swaps to Maze #101.");

    // Late joiner boots straight into active Maze #101 (never loads Lobby 1 or Dunes #13!)
    for (const WorldBundleDescriptor& Bundle : Lineup)
    {
        Tally.Confirm(LateJoinSeq.RegisterBundleDescriptor(Bundle), "Late joiner registers metadata directory.");
    }
    Tally.Confirm(LateJoinSeq.ActivateInitialWorld(HostSeq.InspectActiveWorld()->WorldIdentifier, LateJoinCache), "Late joiner boots straight into Maze #101.");
    Tally.Confirm(LateJoinSeq.QueryResidentWorldCount() == 1u, "Late joiner holds only 1 active world.");

    const uint64_t HostDigest = HostSeq.ComputeActiveWorldDigest64();
    Tally.Confirm(PeerUsSeq.ComputeActiveWorldDigest64() == HostDigest, "US matches Host active Maze digest.");
    Tally.Confirm(PeerEgyptSeq.ComputeActiveWorldDigest64() == HostDigest, "Egypt matches Host active Maze digest.");
    Tally.Confirm(LateJoinSeq.ComputeActiveWorldDigest64() == HostDigest, "Late joiner matches Host active Maze digest.");

    // Security checks: CRC bit-flip & stale sequence rejection
    std::vector<uint8_t> BadBytes = WireBytes;
    BadBytes[10] ^= 0x20u;
    Tally.Confirm(!DecodePortalTransitionPacket(BadBytes, Decoded), "CRC32C rejects corrupted portal packet.");
    Tally.Confirm(!PeerUsSeq.ApplyReplicatedDirective(Swap1, PeerUsCache), "Stale transition sequence rejected.");

    std::cout << "Checks: " << Tally.Passed << " PASSED / " << Tally.Failed << " FAILED\n";
    std::cout << "Peak resident worlds:   " << HostSeq.QueryPeakResidentWorldCount() << "\n";
    std::cout << "Shared asset cache hits:" << HostCache.CacheHitCount << " / misses: " << HostCache.CacheMissCount << "\n";
    std::cout << "World-only purges:      " << HostCache.WorldOnlyPurgeCount << "\n";
    std::cout << "Portal wire datagram:   " << WireBytes.size() << " B\n";
    std::cout << "Active world digest:    0x" << std::hex << HostDigest << std::dec << "\n";
    return (Tally.Failed == 0u) ? 0 : 1;
}
