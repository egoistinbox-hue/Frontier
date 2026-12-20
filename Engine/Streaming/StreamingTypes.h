/*============================================================================================================================================
                                                            STREAMINGTYPES.H
============================================================================================================================================*/
// 🧩 Non-blocking world-building vocabulary: manifests, frame budgets, residency states, portal gates and frame-timing records

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

namespace Frontier::Streaming
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr uint32_t MaximumTrackedWorlds     = 64u;  // [count]  - Worlds addressable by one runtime
inline constexpr uint32_t MaximumWorldPortals      = 8u;   // [count]  - Portal apertures authored per world
inline constexpr uint32_t MaximumSharedAssetHashes = 16u;  // [count]  - Process-wide hashes retained across gates
inline constexpr uint32_t MaximumStreamingPeers    = 64u;  // [count]  - Peers tracked by a listen/dedicated host
inline constexpr uint32_t MaximumStreamingWorkers  = 16u;  // [count]  - Hard ceiling on loader threads
inline constexpr uint32_t MaximumReadyChunksHeld   = 4096u; // [count]  - Staged slices awaiting main-thread commit

//------------------------------------------------------------------------------------------------------------------------
//                                                       VECTORS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Minimal 3-component vector so the streaming core stays free of renderer/UI dependencies.
struct StreamingVector
{
    float X = 0.0f; // [m]
    float Y = 0.0f; // [m]
    float Z = 0.0f; // [m]
};

[[nodiscard]] inline float Dot(const StreamingVector& Left, const StreamingVector& Right) noexcept
{
    return (Left.X * Right.X) + (Left.Y * Right.Y) + (Left.Z * Right.Z);
}

[[nodiscard]] inline StreamingVector Subtract(const StreamingVector& Left, const StreamingVector& Right) noexcept
{
    return StreamingVector{ Left.X - Right.X, Left.Y - Right.Y, Left.Z - Right.Z };
}

[[nodiscard]] inline float Length(const StreamingVector& Value) noexcept
{
    return std::sqrt(Dot(Value, Value));
}

[[nodiscard]] inline StreamingVector Normalize(const StreamingVector& Value) noexcept
{
    const float Magnitude = Length(Value);
    if (Magnitude <= 1.0e-6f)
    {
        return StreamingVector{ 0.0f, 0.0f, 1.0f };
    }
    const float Inverse = 1.0f / Magnitude;
    return StreamingVector{ Value.X * Inverse, Value.Y * Inverse, Value.Z * Inverse };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

// Which residency policy the runtime obeys (the client/host split the look-ahead depends on).
enum class HostRole : uint8_t
{
    StandaloneClient = 0u, // [-] - 1 visible world + 1 portal prefetch, never more
    ListenServer     = 1u, // [-] - Own player's window + every level a connected peer occupies (RefCount > 0)
    DedicatedServer  = 2u  // [-] - No local player at all; every occupied level is held, nothing else
};

// Lifecycle of one world's bytes. Only Resident is safe to render.
enum class ResidencyState : uint8_t
{
    Unloaded       = 0u, // [-] - Never touched this session
    Queued         = 1u, // [-] - Requested; slices not yet dispatched to loader threads
    Loading        = 2u, // [-] - Loader threads are reading/decoding slices right now
    ReadyToCommit  = 3u, // [-] - Every slice staged in RAM, waiting for main-thread upload budget
    Resident       = 4u, // [-] - Fully uploaded; safe to render or gate into
    Retiring       = 5u  // [-] - No longer visible; GPU still reading it, freed after the captured fence value
};

// Why a world was requested (drives priority and eviction order).
enum class ResidencyReason : uint8_t
{
    None            = 0u, // [-] - Not requested
    ActiveWorld     = 1u, // [-] - The world the local player is inside
    PortalPrefetch  = 2u, // [-] - Player is close to / looking through a portal
    GateUrgent      = 3u, // [-] - Player crossed the aperture; go now, ahead of everything else
    ReplicatedHint  = 4u, // [-] - Host said a peer is about to enter it
    ServerPeerUnion = 5u, // [-] - Some connected peer is inside it (must stay resident)
    WarmBoot        = 6u  // [-] - First world of the session
};

// Result of asking to walk through a portal this frame.
enum class PortalGateResult : uint8_t
{
    Rejected        = 0u, // [-] - Unknown world, or the gate is already the active world
    NotReady        = 1u, // [-] - Target still loading; caller must keep the transition visual up
    Swapped         = 2u, // [-] - Target was Resident: swapped this frame with zero stall
    SwappedRetained = 3u  // [-] - Target was still resident from an earlier visit: zero read, zero decode
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 One authored portal aperture inside a world.
struct PortalLink
{
    uint32_t         PortalOrdinal    = 0u;                // [idx] - Authoring ordinal
    uint32_t         TargetWorldId    = 0u;                // [-]   - World behind the aperture
    StreamingVector  Position         {};                  // [m]   - Aperture centre in world space
    StreamingVector  OutwardNormal    { 0.0f, 0.0f, 1.0f }; // [-]   - Aperture facing direction
    float            RadiusMeters     = 3.0f;              // [m]   - Aperture radius
    float            PrefetchRadiusM  = 45.0f;             // [m]   - Start loading when the player is this close
};

// 📝 Everything the streamer needs to know about a world before touching a byte of it.
struct WorldManifest
{
    uint32_t                                            WorldIdentifier = 0u;  // [-]     - Stable world id
    uint32_t                                            PresetOrdinal   = 0u;  // [idx]   - RegionCatalogue preset
    std::string                                         DisplayName     {};    // [-]     - Human label for logs/UI
    std::string                                         PayloadPath     {};    // [-]     - Pack/bake container path
    uint64_t                                            PayloadBytes    = 0ull;// [B]     - Compressed bytes on disk
    uint64_t                                            ResidentBytes   = 0ull;// [B]     - Uploaded bytes once resident
    uint32_t                                            ChunkCount      = 1u;  // [count] - Addressable load slices
    uint32_t                                            DrawObjectCount = 0u;  // [count] - Renderables to instance
    uint32_t                                            MaterialCount   = 0u;  // [count] - Pipeline-state objects needed
    uint32_t                                            TextureCount    = 0u;  // [count] - Textures to transcode
    uint32_t                                            PortalCount     = 0u;  // [count] - Authored apertures
    std::array<PortalLink, MaximumWorldPortals>         Portals         {};    // [-]     - Apertures (only PortalCount valid)
    uint32_t                                            SharedAssetCount = 0u; // [count] - Hashes shared with sibling worlds
    std::array<uint64_t, MaximumSharedAssetHashes>      SharedAssetHashes {};  // [hash]  - Retained across a gate
    uint64_t                                            ContentHash64   = 0ull;// [hash]  - Pack digest for logs
};

// 📝 One camera sample per frame; the only thing the prefetch scorer needs.
struct CameraSample
{
    StreamingVector Position {};                 // [m] - Eye position
    StreamingVector Forward  { 0.0f, 0.0f, 1.0f }; // [-] - Unit gaze direction
    float           FieldOfViewDegrees = 80.0f;  // [deg] - Horizontal FOV used for the look-cone test
};

// 📝 Per-frame upload allowance. This is the contract that removes the freeze.
struct StreamingBudget
{
    double   MaxCommitMillisecondsPerFrame = 2.0;       // [ms]    - Hard cap on main-thread upload time
    uint64_t MaxUploadBytesPerFrame        = 4ull << 20; // [B]     - Hard cap on bytes copied per frame
    uint32_t MaxChunksCommittingPerFrame   = 6u;        // [count] - Round-robin fairness across worlds
    uint32_t MaxLoaderJobsInFlight         = 6u;        // [count] - Loader queue depth
    double   TargetFrameMilliseconds       = 16.7;      // [ms]    - Frame time the budget is proportioned against
    double   OverrunRecoveryFactor         = 1.6;       // [x]     - Skip commits when the last frame exceeded target * this
    double   PrefetchScoreThreshold        = 0.15;      // [0-1]   - Portal proximity score that starts a prefetch
    double   ServerRetentionSeconds        = 6.0;       // [s]     - Host keeps an emptied level this long (hysteresis)
    uint32_t MaxResidentWorldsOnHost       = 8u;        // [count] - Host VRAM ceiling before LRU eviction
    uint32_t RetireGraceTimelineTicks      = 2u;        // [tick]  - GPU frames to let the retiring world drain
};

// 📝 Why a world is currently kept resident (server bookkeeping + diagnostics).
struct PeerWorldOccupancy
{
    uint32_t PeerIdentifier = 0u;  // [-] - Stable peer ordinal
    uint32_t WorldIdentifier = 0u; // [-] - 0 = peer has no world
    double   LastSeenSeconds = 0.0;// [s] - Timestamp of the last report
    bool     Connected = false;    // [-] - Peer still connected
};

// 📝 Cumulative counters, reported per frame and dumped to the benchmark JSON.
struct StreamingMetrics
{
    uint64_t ChunksRequested        = 0ull; // [count] - Slices dispatched to loaders
    uint64_t ChunksCompleted        = 0ull; // [count] - Slices returned by loaders
    uint64_t ChunksCommitted        = 0ull; // [count] - Slices uploaded on the main thread
    uint64_t BytesRead              = 0ull; // [B]     - Compressed bytes pulled from disk
    uint64_t BytesUploaded          = 0ull; // [B]     - Bytes copied into device memory
    uint64_t CancelledSlices        = 0ull; // [count] - Loader results thrown away (portals re-crossed)
    uint64_t StaleCompletions       = 0ull; // [count] - Completions from an older generation
    uint64_t PrefetchActivations    = 0ull; // [count] - Portal proximity prefetches started
    uint64_t PortalSwaps            = 0ull; // [count] - Successful gates
    uint64_t RetainedSwaps          = 0ull; // [count] - Gates that hit a still-resident world
    uint64_t GateWaits              = 0ull; // [count] - Frames spent waiting because a prefetch missed
    uint64_t HostEvictions          = 0ull; // [count] - Host worlds dropped by LRU under the ceiling
    uint64_t HostOverSubscription   = 0ull; // [count] - Frames where peer demand exceeded the ceiling
    uint64_t SharedCacheHits        = 0ull; // [count] - Shared asset hashes already warm
    uint64_t SharedCacheMisses      = 0ull; // [count] - Shared asset hashes first seen
    uint64_t LoadFailures           = 0ull; // [count] - Slices the payload source could not deliver
    double   LongestCommitMillisec  = 0.0;  // [ms]    - Worst single-frame commit window
    double   TotalCommitMillisec    = 0.0;  // [ms]    - Sum of every commit window
    uint64_t PeakStagedBytes        = 0ull; // [B]     - High-water mark of RAM held by staged slices
    uint32_t PeakResidentWorlds     = 0u;   // [count] - High-water mark of Resident worlds
};

// 📝 What one Tick() did, returned to the frame loop.
struct StreamingTickReport
{
    double   CommitMilliseconds   = 0.0; // [ms]    - Time spent uploading this frame
    uint32_t ChunksCommitted      = 0u;  // [count] - Slices uploaded this frame
    uint32_t WorldsResident       = 0u;  // [count] - Resident worlds after the tick
    uint32_t WorldsInFlight       = 0u;  // [count] - Worlds loading or staged
    bool     CommitBudgetSkipped  = false;// [-]     - True when overrun recovery sat this frame out
    double   StagedBytes          = 0.0; // [B]     - RAM currently held by staged slices
};

// 📝 Explicit split so no claim in the results is ambiguous about what was measured vs modelled.
struct CostAccounting
{
    double MeasuredMilliseconds = 0.0; // [ms] - Real work on this machine (I/O, decode, memcpy, upload copies)
    double ModeledMilliseconds  = 0.0; // [ms] - Injected driver/GPU latencies (documented constants)
};

} // namespace Frontier::Streaming
