/*============================================================================================================================================
                                                         WORLDBUNDLETRANSITION.H
============================================================================================================================================*/
// 🧩 Portal-swapped complete WorldBundle descriptor (1 Active + 1 Prefetch) with own sky/sunset/clouds/particles/surfels & replicated swap

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionCatalogue.h"
#include "Engine/WorldPartition/RegionReplication.h"

#include <array>
#include <cstdint>
#include <span>
#include <string_view>
#include <vector>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr uint32_t MaximumBundleSharedAssets = 16u; // [count] - Compact asset hash references per bundle
inline constexpr uint32_t MaximumBundleCatalogSlots = 32u; // [count] - Static catalogue capacity

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class TransitionPhase : uint8_t
{
    IdleInActiveWorld       = 0u, // [-] - Only Active world resident (previous reclaimed)
    PrefetchingTarget       = 1u, // [-] - Active world runs live while Target loads asynchronously
    AtomicWorldSwap         = 2u, // [-] - One-frame atomic pointer swap promoting Target to Active
    DeferredReclaimPrevious = 3u  // [-] - Previous world awaiting GPU timeline tick before free
};

enum class TransitionPacketCategory : uint8_t
{
    PrefetchHint  = 1u, // [-] - Tiny advisory telling peers to pre-warm Target world locally
    SwapDirective = 2u  // [-] - Authoritative atomic switch to Target world bundle
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Per-world sky & sunset profile (never bleeds from World A into World B)
struct WorldAtmosphereBundle
{
    float          SunAzimuthDegrees     = 52.0f;  // [deg]   - Solar compass azimuth
    float          SunElevationDegrees   = 26.0f;  // [deg]   - Solar elevation (low = sunset)
    float          SolarIrradiance       = 5.5f;   // [W/m^2] - Relative solar irradiance scale
    float          RayleighScaleMeters   = 8000.0f;// [m]     - Rayleigh exponential scale height
    float          MieDensityScale       = 1.0f;   // [x]     - Aerosol scattering multiplier
    LinearColorRgb SkyZenithRgb          { 0.16f, 0.42f, 0.80f }; // [lin] - Zenith radiance tint
    LinearColorRgb SkyHorizonRgb         { 0.90f, 0.80f, 0.66f }; // [lin] - Horizon/sunset radiance tint
    float          OceanCeilingMeters    = 0.0f;   // [m]     - Overhead ocean ceiling (>0 for inverted maze)

    [[nodiscard]] bool operator==(const WorldAtmosphereBundle& Other) const noexcept = default;
};

// 📝 Per-world volumetric cloud deck configuration
struct WorldCloudBundle
{
    uint8_t CloudsEnabled      = 1u;     // [-]   - 1 when volumetric clouds active
    uint8_t ReservedPad[3]     { 0u, 0u, 0u };
    float   BaseAltitudeMeters = 1200.0f;// [m]   - Bottom of cloud deck
    float   ThicknessMeters    = 450.0f; // [m]   - Vertical cloud deck span
    float   CoverageFraction   = 0.35f;  // [0-1] - Cloud fill fraction
    float   WindSpeedMetersS   = 12.0f;  // [m/s] - Horizontal cloud drift speed

    [[nodiscard]] bool operator==(const WorldCloudBundle& Other) const noexcept = default;
};

// 📝 Per-world GPU particle & ambience bundle
struct WorldParticleAudioBundle
{
    uint32_t ParticlePresetOrdinal = 0u;   // [idx] - Sand dust / sea spray / fog motes / studio dust
    float    ParticleRatePerSecond = 0.0f; // [1/s] - Active particle generation rate
    uint32_t AudioAmbienceOrdinal  = 0u;   // [idx] - Wind / surf / garage hum ambience profile
    float    AmbienceGain          = 0.8f; // [0-1] - Ambience mix gain

    [[nodiscard]] bool operator==(const WorldParticleAudioBundle& Other) const noexcept = default;
};

// 📝 Surfel warmup split preventing frame-0 stall during portal jump
struct WorldSurfelWarmupProfile
{
    uint8_t InitialWarmupBounces  = 2u; // [count] - Bounces run before revealing World B
    uint8_t DeferredWarmupBounces = 6u; // [count] - Remaining bounces amortized over post-swap ticks
    uint8_t PreserveSharedCache   = 1u; // [-]     - Keep process-wide .cwbvh8/.fslh entries warm
    uint8_t ReservedPad           = 0u; // [-]     - Alignment padding

    [[nodiscard]] bool operator==(const WorldSurfelWarmupProfile& Other) const noexcept = default;
};

// 📝 Complete, self-contained world bundle swapped atomically through a portal (zero C++ SDF dependency)
struct WorldBundleDescriptor
{
    uint32_t                                           WorldIdentifier    = 0u;   // [-]     - Stable world id
    uint32_t                                           PresetOrdinal      = 0u;   // [idx]   - RegionCatalogue preset ordinal
    uint32_t                                           GenerationSeed     = 0u;   // [-]     - Deterministic seed
    uint32_t                                           BundleRevision     = 1u;   // [-]     - Authoritative revision
    uint64_t                                           ContentHash64      = 0ull; // [hash]  - Authored bundle digest
    std::string_view                                   Title              {};     // [-]     - Display title (non-owning)
    WorldAtmosphereBundle                              Atmosphere         {};     // [-]     - Own sun/sunset/sky
    WorldCloudBundle                                   Clouds             {};     // [-]     - Own cloud deck
    WorldParticleAudioBundle                           ParticlesAudio     {};     // [-]     - Own particles & ambience
    WorldSurfelWarmupProfile                           SurfelWarmup       {};     // [-]     - Progressive warmup config
    uint32_t                                           SharedAssetCount   = 0u;   // [count] - Number of shared hashes
    std::array<uint64_t, MaximumBundleSharedAssets>    SharedAssetHashes  {};     // [hash]  - Vehicles/props kept warm across jumps
    uint32_t                                           ExitPortalOrdinal  = 0u;   // [idx]   - Default outgoing portal id
    uint32_t                                           ExitTargetWorldId  = 0u;   // [-]     - Destination world id across exit portal
};

// 📝 Tiny replicated portal transition message (prefetch ~36 B, atomic swap ~44 B)
struct PortalTransitionDirective
{
    TransitionPacketCategory Category            = TransitionPacketCategory::PrefetchHint; // [-]   - Prefetch vs Swap
    uint32_t                 TransitionSequence  = 0u;   // [-]   - Monotonic transition counter
    uint32_t                 SourceWorldId       = 0u;   // [-]   - World being exited
    uint32_t                 TargetWorldId       = 0u;   // [-]   - World being entered
    uint32_t                 TargetPresetOrdinal = 0u;   // [idx] - Target RegionCatalogue preset
    uint32_t                 TargetSeed          = 0u;   // [-]   - Deterministic target seed
    uint32_t                 PortalOrdinal       = 0u;   // [idx] - Aperture crossed
    uint32_t                 WorldRevision       = 0u;   // [-]   - Authoritative revision
};

// 📝 Process-wide shared asset retention tracker (simulates SharedAccelerationRepository staying warm across portal swaps)
struct SharedAssetRetentionTable
{
    std::vector<uint64_t> RetainedAssetHashes {}; // [hash]  - Shared .cwbvh8/.fslh hashes kept resident
    uint32_t              CacheHitCount       = 0u; // [count] - Hits avoided re-baking/re-reading on portal jump
    uint32_t              CacheMissCount      = 0u; // [count] - First-time loads registered into cache
    uint32_t              WorldOnlyPurgeCount = 0u; // [count] - Per-world resources reclaimed safely

    void ResetAll() noexcept;
};

//------------------------------------------------------------------------------------------------------------------------
//                                              PORTAL TRANSITION SEQUENCE
//------------------------------------------------------------------------------------------------------------------------

class PortalTransitionSequence final
{
public:
    PortalTransitionSequence() = default;

    // Registers a world bundle descriptor into the lightweight static directory (does NOT load heavy geometry/VRAM)
    bool RegisterBundleDescriptor(const WorldBundleDescriptor& Descriptor);
    [[nodiscard]] const WorldBundleDescriptor* ResolveBundleById(uint32_t WorldIdentifier) const noexcept;

    // Boots initial world (e.g. Lobby 1 Cyclorama) as the single Active resident world
    bool ActivateInitialWorld(uint32_t WorldIdentifier, SharedAssetRetentionTable& RetentionCache);

    // Phase 1 -> 2: Player approaches portal -> start background prefetch of World B (World A remains live)
    bool BeginPortalPrefetch(uint32_t TargetWorldId, uint32_t PortalOrdinal, SharedAssetRetentionTable& RetentionCache);

    // Phase 2 -> 3: Player crosses portal -> atomic pointer swap promotes World B & marks World A for deferred reclaim
    bool ExecuteAtomicSwap(uint32_t TargetWorldId, uint32_t PortalOrdinal);

    // Phase 3 -> 4 -> 1: GPU timeline tick finished -> safely reclaim World A while keeping shared props warm
    bool CompleteDeferredReclaim(uint64_t CompletedTimelineTick, SharedAssetRetentionTable& RetentionCache) noexcept;

    // Applies an authoritative replicated directive received from Host (never loads unvisited worlds!)
    bool ApplyReplicatedDirective(
        const PortalTransitionDirective& Directive,
        SharedAssetRetentionTable&       RetentionCache);

    [[nodiscard]] TransitionPhase              QueryPhase() const noexcept { return CurrentPhase; }
    [[nodiscard]] uint32_t                     QueryResidentWorldCount() const noexcept;
    [[nodiscard]] uint32_t                     QueryPeakResidentWorldCount() const noexcept { return PeakResidentWorldCount; }
    [[nodiscard]] uint32_t                     QueryTransitionSequence() const noexcept { return TransitionSequence; }
    [[nodiscard]] uint32_t                     QueryWorldRevision() const noexcept { return AuthoritativeRevision; }
    [[nodiscard]] const WorldBundleDescriptor* InspectActiveWorld() const noexcept { return ActiveWorldPtr; }
    [[nodiscard]] const WorldBundleDescriptor* InspectPrefetchWorld() const noexcept { return PrefetchWorldPtr; }
    [[nodiscard]] const WorldBundleDescriptor* InspectRetiringWorld() const noexcept { return RetiringWorldPtr; }
    [[nodiscard]] uint64_t                     ComputeActiveWorldDigest64() const noexcept;

private:
    void TouchSharedAssets(const WorldBundleDescriptor& Bundle, SharedAssetRetentionTable& RetentionCache);

    std::vector<WorldBundleDescriptor> Directory              {}; // [-]     - Lightweight metadata only (zero VRAM)
    const WorldBundleDescriptor*       ActiveWorldPtr         = nullptr; // [-] - Currently live single world
    const WorldBundleDescriptor*       PrefetchWorldPtr       = nullptr; // [-] - Optional target loading asynchronously
    const WorldBundleDescriptor*       RetiringWorldPtr       = nullptr; // [-] - Previous world awaiting timeline reclaim
    uint64_t                           RetireAfterTimelineTick = 0ull;   // [tick] - Safe GPU fence tick before free
    TransitionPhase                    CurrentPhase           = TransitionPhase::IdleInActiveWorld;
    uint32_t                           TransitionSequence     = 0u;      // [-]     - Monotonic transition counter
    uint32_t                           AuthoritativeRevision  = 1u;      // [-]     - Monotonic world revision
    uint32_t                           PeakResidentWorldCount = 0u;      // [count] - Watermark confirming <= 2 live
};

//------------------------------------------------------------------------------------------------------------------------
//                                           WIRE ENCODER / DECODER (CRC32C)
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool EncodePortalTransitionPacket(
    const PortalTransitionDirective& Directive,
    std::vector<uint8_t>&            OutPacketBytes);

[[nodiscard]] bool DecodePortalTransitionPacket(
    std::span<const uint8_t>   PacketBytes,
    PortalTransitionDirective& OutDirective);

// Builds 3 representative complete world bundles (Lobby 1 Cyclorama -> Dunes #13 Sunset -> Inverted Underwater Maze #101)
[[nodiscard]] std::vector<WorldBundleDescriptor> BuildCanonicalPortalWorldLineup();

} // namespace Frontier::WorldPartition
