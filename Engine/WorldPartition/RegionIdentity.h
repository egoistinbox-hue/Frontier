/*============================================================================================================================================
                                                            REGIONIDENTITY.H
============================================================================================================================================*/
// 🧩 Compact 8-byte RegionToken, 256 m sector coordinates, residency phases, mutation bitmasks, and replication packet constants

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <array>
#include <cstdint>
#include <limits>
#include <string_view>
#include <type_traits>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr uint32_t InvalidRegionSlot           = std::numeric_limits<uint32_t>::max(); // [idx]   - Absent slot marker
inline constexpr float    SectorSpanMeters            = 256.0f;                               // [m]     - Width of one sector cell
inline constexpr uint32_t MaximumReplicatedPeers      = 64u;                                  // [count] - Bit width of observer mask
inline constexpr uint32_t MaximumRegionPortals        = 4u;                                   // [count] - Compact portal links per region
inline constexpr uint32_t MaximumWireDatagramBytes    = 1360u;                                // [B]     - Safe UDP/EOS/Photon MTU ceiling
inline constexpr uint32_t WireEnvelopeByteCount       = 20u;                                  // [B]     - Magic, version, category, lengths, CRC32C
inline constexpr uint16_t WireProtocolRevision        = 1u;                                   // [ver]   - Wire compatibility revision
inline constexpr float    ResidencyHysteresisMeters   = 96.0f;                                // [m]     - Exit margin preventing thrashing
inline constexpr uint64_t FnvOffsetBasis64            = 14695981039346656037ull;              // [hash]  - FNV-1a 64-bit seed
inline constexpr uint64_t FnvPrime64                  = 1099511628211ull;                     // [hash]  - FNV-1a 64-bit multiplier

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class RegionCategory : uint16_t
{
    Unassigned              = 0u, // [-] - Empty slot marker
    DesertCanyonHeightfield = 1u, // [-] - Stratified canyon heightfield + erosion presets
    StratifiedGorgeGeometry = 2u, // [-] - Polygon/ClusterPyramid canyon, arch & overhang gorge (zero C++ SDF)
    SandDunesErg            = 3u, // [-] - Vast asymmetric dune erg with 0..6 oases
    InvertedUnderwaterMaze  = 4u, // [-] - Dry-seabed karst canyon beneath overhead ocean ceiling
    AuthoredRegion          = 5u  // [-] - External authored region referenced by ContentHash64
};

enum class ResidencyPhase : uint8_t
{
    Dormant   = 0u, // [-] - Manifest known globally; zero heavy terrain/geometry resident
    Prefetch  = 1u, // [-] - Within prefetch ring; deterministic terrain synthesis queued
    Active    = 2u, // [-] - Within active ring; simulation, collision, and replication live
    Suspended = 3u  // [-] - Outside hysteresis margin; retained briefly before reclamation
};

enum class DuneMorphology : uint8_t
{
    TransverseErg = 0u, // [-] - Sweeping parallel asymmetric slipface ridges
    BarchanField  = 1u, // [-] - Isolated crescent dunes over calcrete floor
    StarComplex   = 2u, // [-] - Multi-armed radial crest junctions
    LinearSeif    = 3u  // [-] - Long sinuous wind-aligned sand corridors
};

enum class OasisFormation : uint8_t
{
    None           = 0u, // [-] - Dry hyper-arid erg (zero water table exposure)
    BraidedChannel = 1u, // [-] - Winding shallow oasis channel with damp shoreline
    SpringBasin    = 2u, // [-] - Enclosed deep spring pool framed by palms
    TwinLagoon     = 3u  // [-] - Paired interconnected pools separated by sand bar
};

enum class FieldMutationMask : uint32_t
{
    None               = 0u,        // [mask] - No field modified since baseline
    OriginChanged      = 1u << 0u,  // [mask] - World sector anchor shifted
    BoundsChanged      = 1u << 1u,  // [mask] - Local half-extents or vertical envelope changed
    PresetChanged      = 1u << 2u,  // [mask] - Region preset ordinal or category changed
    SeedChanged        = 1u << 3u,  // [mask] - Deterministic generation seed changed
    ResidencyChanged   = 1u << 4u,  // [mask] - Host-authoritative residency phase changed
    EnvironmentChanged = 1u << 5u,  // [mask] - Sun azimuth/elevation, haze, or ocean ceiling changed
    HydrologyChanged   = 1u << 6u,  // [mask] - Water table offset, oasis count, or wetness changed
    ContentChanged     = 1u << 7u,  // [mask] - External ContentHash64 replaced
    PortalChanged      = 1u << 8u,  // [mask] - Region aperture link enabled/retargeted
    SurfaceEditAdded   = 1u << 9u,  // [mask] - Compact sparse terrain/world mutation appended
    RegionRemoved      = 1u << 10u  // [mask] - Slot reclaimed; peers drop region cleanly
};

enum class WirePacketCategory : uint8_t
{
    GenesisManifest   = 1u, // [-] - Compact full world-region directory for initial/late join
    IncrementalDelta  = 2u, // [-] - Dirty-bitfield delta for changed regions within peer interest
    SparseSurfaceEdit = 3u, // [-] - Individual crater/prop/gate mutation appended to region log
    AlignmentDigest   = 4u, // [-] - 64-bit FNV-1a world digest verification pulse
    ResyncDirective   = 5u  // [-] - Targeted single-region repair request on digest mismatch
};

enum class SurfaceEditCategory : uint8_t
{
    TerrainCrater      = 1u, // [-] - Local radial elevation carve or mound
    WaterLevelShift    = 2u, // [-] - Regional water-table delta override
    ApertureToggle     = 3u, // [-] - Portal / gate open-or-sealed toggle
    MonumentPlacement  = 4u  // [-] - Static deterministic prop/marker anchor
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    BITMASK OPERATORS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] constexpr FieldMutationMask operator|(FieldMutationMask Left, FieldMutationMask Right) noexcept
{
    return static_cast<FieldMutationMask>(static_cast<uint32_t>(Left) | static_cast<uint32_t>(Right));
}

[[nodiscard]] constexpr FieldMutationMask operator&(FieldMutationMask Left, FieldMutationMask Right) noexcept
{
    return static_cast<FieldMutationMask>(static_cast<uint32_t>(Left) & static_cast<uint32_t>(Right));
}

[[nodiscard]] constexpr bool QueryMutationBit(uint32_t RawMask, FieldMutationMask QueryBit) noexcept
{
    return (RawMask & static_cast<uint32_t>(QueryBit)) != 0u;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  MEMORY STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Compact 8-byte generation-checked region identity (zero virtual dispatch, stale-handle safe)
struct RegionToken
{
    uint32_t SlotIndex       = InvalidRegionSlot; // [idx] - Dense slot inside RegionPartitionStore
    uint16_t Generation      = 0u;                // [ver] - Non-zero monotonic generation incremented on reclaim
    uint16_t CategoryOrdinal = 0u;                // [idx] - RegionCategory enumerator ordinal

    [[nodiscard]] constexpr bool QueryValid() const noexcept
    {
        return (SlotIndex != InvalidRegionSlot) && (Generation != 0u);
    }

    [[nodiscard]] constexpr RegionCategory QueryCategory() const noexcept
    {
        return static_cast<RegionCategory>(CategoryOrdinal);
    }

    [[nodiscard]] constexpr bool operator==(const RegionToken& Other) const noexcept = default;
};

static_assert(sizeof(RegionToken) == 8u, "RegionToken must occupy exactly 8 bytes.");
static_assert(std::is_trivially_copyable_v<RegionToken>, "RegionToken must remain trivially copyable.");

// 📝 Sector-relative anchor preserving sub-millimeter precision across kilometer-scale multi-region worlds
struct SectorCoordinate
{
    int32_t SectorX = 0;    // [sector] - Integer 256 m X cell
    int32_t SectorY = 0;    // [sector] - Integer 256 m Y cell
    int32_t SectorZ = 0;    // [sector] - Integer 256 m Z cell
    float   LocalX  = 0.0f; // [m]      - Local offset within sector [-128..+128]
    float   LocalY  = 0.0f; // [m]      - Local offset within sector [-128..+128]
    float   LocalZ  = 0.0f; // [m]      - Local offset within sector [-128..+128]

    [[nodiscard]] constexpr bool operator==(const SectorCoordinate& Other) const noexcept = default;
};

// 📝 Compact world-space axis-aligned envelope relative to region origin
struct RegionExtentMeters
{
    float HalfWidthX  = 500.0f; // [m] - Half-extent along world X
    float HalfDepthY  = 500.0f; // [m] - Half-extent along world Y
    float FloorZ      = -40.0f; // [m] - Lower vertical envelope bound
    float CeilingZ    = 360.0f; // [m] - Upper vertical envelope bound

    [[nodiscard]] constexpr bool operator==(const RegionExtentMeters& Other) const noexcept = default;
};

// 📝 Compact regional lighting / atmosphere override (quantized to 8 bytes on the wire)
struct RegionEnvironmentProfile
{
    float SunAzimuthDegrees   = 44.0f;  // [deg] - Solar compass azimuth [0..360]
    float SunElevationDegrees = 44.0f;  // [deg] - Solar elevation [-10..90]
    float CeilingHeightMeters = 0.0f;   // [m]   - Overhead ocean ceiling height (0 when open-air)
    float WindAzimuthDegrees  = 164.0f; // [deg] - Dominant aeolian wind heading [0..360]

    [[nodiscard]] constexpr bool operator==(const RegionEnvironmentProfile& Other) const noexcept = default;
};

// 📝 Compact hydrology override (water table, oasis count, dune morphology)
struct RegionHydrologyProfile
{
    float          WaterLevelOffsetMeters = 0.0f;                         // [m]     - Regional water table offset
    uint8_t        OasisCount             = 0u;                           // [count] - Active oasis basins [0..6]
    OasisFormation OasisStyle             = OasisFormation::None;         // [-]     - Basin formation style
    DuneMorphology DuneStyle              = DuneMorphology::TransverseErg;// [-]     - Dune ridge morphology
    uint8_t        ReservedPad            = 0u;                           // [-]     - Explicit padding byte

    [[nodiscard]] constexpr bool operator==(const RegionHydrologyProfile& Other) const noexcept = default;
};

// 📝 Compact portal link binding two regions in the single shared world without duplicating geometry
struct RegionPortalLink
{
    RegionToken TargetRegion       {};    // [-] - Connected destination region token
    float       AnchorLocalX       = 0.0f;// [m] - Local aperture center X inside source region
    float       AnchorLocalY       = 0.0f;// [m] - Local aperture center Y inside source region
    float       AnchorLocalZ       = 0.0f;// [m] - Local aperture center Z inside source region
    float       ApertureRadiusM    = 8.0f;// [m] - Transition aperture radius
    uint8_t     OpenEnabled        = 1u;  // [-] - 1 when traversal permitted, 0 when sealed
    uint8_t     Bidirectional      = 1u;  // [-] - 1 when destination returns to source

    [[nodiscard]] constexpr bool operator==(const RegionPortalLink& Other) const noexcept = default;
};

// 📝 Compact sparse mutation record (only deltas that diverged from deterministic seed generation)
struct RegionSparseEdit
{
    uint32_t            EditSequence     = 0u;                              // [-]  - Monotonic per-region edit index
    uint32_t            RegionRevision   = 0u;                              // [-]  - Owning region revision when appended
    SurfaceEditCategory Category         = SurfaceEditCategory::TerrainCrater;// [-] - Edit category
    uint8_t             ReservedBytes[3] { 0u, 0u, 0u };                    // [-]  - Alignment padding
    float               LocalX           = 0.0f;                            // [m]  - Local X offset from region origin
    float               LocalY           = 0.0f;                            // [m]  - Local Y offset from region origin
    float               LocalZ           = 0.0f;                            // [m]  - Local Z offset from region origin
    float               RadiusMeters     = 0.0f;                            // [m]  - Influence radius
    float               Magnitude        = 0.0f;                            // [m]  - Height delta / shift / scalar magnitude
};

static_assert(sizeof(RegionSparseEdit) == 32u, "RegionSparseEdit must remain compact at 32 bytes.");
static_assert(std::is_trivially_copyable_v<RegionSparseEdit>, "RegionSparseEdit must remain trivially copyable.");

// 📝 Immutable-until-mutated descriptor used for initial/late-join replication (~72 bytes vs MB heightmaps!)
struct RegionGenesisDescriptor
{
    RegionToken              Token              {};      // [8 B] - Generation-checked global identity
    uint32_t                 PresetOrdinal      = 0u;    // [idx] - Catalogue preset identifier (0 = custom)
    uint32_t                 GenerationSeed     = 0u;    // [-]   - Deterministic reconstruction seed
    uint32_t                 Revision           = 1u;    // [-]   - Authoritative region revision
    uint32_t                 ReservedPad        = 0u;    // [-]   - Alignment guard
    uint64_t                 ContentHash64      = 0ull;  // [hash]- Digest for authored assets or preset parameters
    SectorCoordinate         Origin             {};      // [24B] - Sector-relative world anchor
    RegionExtentMeters       Extent             {};      // [16B] - Axis-aligned envelope
    RegionEnvironmentProfile Environment        {};      // [16B] - Lighting / wind / ceiling baseline
    RegionHydrologyProfile   Hydrology          {};      // [8 B] - Water table / oasis / dune configuration
    float                    PrefetchRadiusM    = 1400.0f;// [m]  - Distance ring triggering deterministic synthesis
    float                    ActiveRadiusM      = 900.0f; // [m]  - Distance ring enabling live simulation & edits
    ResidencyPhase           Phase              = ResidencyPhase::Dormant; // [-] - Authoritative residency phase
};

//------------------------------------------------------------------------------------------------------------------------
//                                               CATEGORY & PHASE LABELS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] constexpr std::string_view QueryRegionCategoryLabel(RegionCategory Category) noexcept
{
    switch (Category)
    {
        case RegionCategory::DesertCanyonHeightfield: return "DesertCanyonHeightfield";
        case RegionCategory::StratifiedGorgeGeometry: return "StratifiedGorgeGeometry";
        case RegionCategory::SandDunesErg:            return "SandDunesErg";
        case RegionCategory::InvertedUnderwaterMaze:  return "InvertedUnderwaterMaze";
        case RegionCategory::AuthoredRegion:          return "AuthoredRegion";
        default:                                      return "Unassigned";
    }
}

[[nodiscard]] constexpr std::string_view QueryResidencyPhaseLabel(ResidencyPhase Phase) noexcept
{
    switch (Phase)
    {
        case ResidencyPhase::Dormant:   return "Dormant";
        case ResidencyPhase::Prefetch:  return "Prefetch";
        case ResidencyPhase::Active:    return "Active";
        case ResidencyPhase::Suspended: return "Suspended";
        default:                        return "Dormant";
    }
}

[[nodiscard]] constexpr uint64_t MixFnv1aBytes(uint64_t Digest, const uint8_t* Bytes, std::size_t ByteCount) noexcept
{
    uint64_t CurrentHash = Digest;
    for (std::size_t Offset = 0u; Offset < ByteCount; ++Offset)
    {
        CurrentHash ^= static_cast<uint64_t>(Bytes[Offset]);
        CurrentHash *= FnvPrime64;
    }
    return CurrentHash;
}

} // namespace Frontier::WorldPartition
