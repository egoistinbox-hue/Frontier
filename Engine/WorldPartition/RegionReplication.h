/*============================================================================================================================================
                                                           REGIONREPLICATION.H
============================================================================================================================================*/
// 🧩 Zero-waste delta replication codec (CRC32C framed), per-peer revision/AOI tracking, late-join genesis & targeted single-region resync

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/WorldPartitionDivision.h"

#include <cstdint>
#include <span>
#include <vector>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ReplicationPeerTracker
{
    uint32_t              PeerIdentifier            = 0u;     // [-]     - Stable peer ordinal [0..63]
    uint32_t              LastAcknowledgedRevision  = 0u;     // [-]     - Highest world revision confirmed by peer
    uint8_t               GenesisCompleteEnabled    = 0u;     // [-]     - 1 once initial world manifest sent
    uint8_t               InterestFilterEnabled     = 1u;     // [-]     - 1 to suppress mutable deltas outside AOI
    uint8_t               ReservedPad[2]            { 0u, 0u };
    std::vector<uint32_t> SyncedRegionRevisions     {};       // [-]     - Per-slot last sent region revision
    uint64_t              TotalBytesDispatched      = 0ull;   // [B]     - Cumulative wire bytes sent to this peer
    uint32_t              TotalPacketsDispatched    = 0u;     // [count] - Cumulative packets sent to this peer
    uint32_t              SuppressedOutOfAoiCount   = 0u;     // [count] - Dirty region updates skipped due to AOI
    uint32_t              SuppressedIdleTickCount   = 0u;     // [count] - Zero-byte ticks skipped when nothing changed

    void ResetForFreshJoin() noexcept;
};

struct EncodedPacketMetrics
{
    uint32_t ByteCount             = 0u; // [B]     - Total framed wire bytes including envelope & CRC32C
    uint32_t IncludedRegionCount   = 0u; // [count] - Regions serialized into this packet
    uint32_t IncludedEditCount     = 0u; // [count] - Sparse edits serialized into this packet
    uint32_t SuppressedRegionCount = 0u; // [count] - Changed regions skipped because peer was out of AOI
};

struct DecodedPacketSummary
{
    WirePacketCategory Category               = WirePacketCategory::GenesisManifest; // [-]     - Decoded packet category
    uint32_t           AuthoritativeRevision  = 0u;                                  // [-]     - Host world revision
    uint32_t           AppliedRegionCount     = 0u;                                  // [count] - Regions updated/synced
    uint32_t           RemovedRegionCount     = 0u;                                  // [count] - Regions reclaimed
    uint32_t           AppliedEditCount       = 0u;                                  // [count] - Sparse edits integrated
    uint64_t           CarriedAlignmentDigest = 0ull;                                // [hash]  - Digest in AlignmentDigest packets
    RegionToken        ResyncTargetToken      {};                                    // [-]     - Region token in ResyncDirective
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  INTEGRITY & CODEC API
//------------------------------------------------------------------------------------------------------------------------

// Castagnoli CRC32C protecting every framed replication datagram against truncation and bit corruption
[[nodiscard]] uint32_t ComputeCastagnoliCrc32c(std::span<const uint8_t> Bytes) noexcept;

// Encodes compact genesis manifest (sent once on join or late join — reconstructs entire world from tiny seeds)
[[nodiscard]] bool EncodeGenesisManifestPacket(
    const WorldPartitionDivision& Division,
    std::vector<uint8_t>&         OutPacketBytes,
    EncodedPacketMetrics*         OutMetrics = nullptr);

// Encodes ONLY changed fields & newly appended sparse edits within peer interest (0 bytes emitted when idle!)
[[nodiscard]] bool EncodeIncrementalDeltaPacket(
    const WorldPartitionDivision& Division,
    ReplicationPeerTracker&       PeerTracker,
    std::vector<uint8_t>&         OutPacketBytes,
    EncodedPacketMetrics*         OutMetrics = nullptr);

// Encodes 8-byte global digest verification pulse (28 B total on wire)
[[nodiscard]] bool EncodeAlignmentDigestPacket(
    const WorldPartitionDivision& Division,
    std::vector<uint8_t>&         OutPacketBytes);

// Encodes targeted single-region resync directive when one peer diverges (never reloads whole world!)
[[nodiscard]] bool EncodeSingleRegionResyncPacket(
    const WorldPartitionDivision& Division,
    RegionToken                   TargetToken,
    std::vector<uint8_t>&         OutPacketBytes);

// Validates magic, version, bounds, and CRC32C, then applies genesis/delta/resync strictly onto client division
[[nodiscard]] bool DecodeAndApplyReplicationPacket(
    std::span<const uint8_t> PacketBytes,
    WorldPartitionDivision&  TargetDivision,
    DecodedPacketSummary&    OutSummary);

// Estimates naive uncompressed full-snapshot byte cost for reproducible bandwidth comparison metrics
[[nodiscard]] uint64_t EstimateNaiveFullWorldSnapshotBytes(
    const WorldPartitionDivision& Division,
    uint32_t                      HeightmapResolution = 64u) noexcept;

} // namespace Frontier::WorldPartition
