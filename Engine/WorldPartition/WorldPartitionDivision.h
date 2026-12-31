/*============================================================================================================================================
                                                        WORLDPARTITIONDIVISION.H
============================================================================================================================================*/
// 🧩 Single unified multi-region world division: SoA storage, O(1) vacancy recycling, AOI residency hysteresis, sparse edits & alignment digest

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionIdentity.h"

#include <array>
#include <cstdint>
#include <span>
#include <vector>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ObserverAnchor
{
    uint32_t         PeerIdentifier  = 0u;      // [-]   - Stable peer identifier [0..63]
    uint8_t          ActiveEnabled   = 0u;      // [-]   - 1 when connected and tracking interest
    uint8_t          ReservedPad[3]  { 0u, 0u, 0u };
    SectorCoordinate Position        {};        // [m]   - Sector-relative observer coordinate
    float            InterestRadiusM = 1600.0f; // [m]   - Spatial replication interest radius
};

struct ResidencyRefreshSummary
{
    uint32_t ActiveRegionCount   = 0u; // [count] - Regions currently in Active phase
    uint32_t PrefetchRegionCount = 0u; // [count] - Regions currently in Prefetch phase
    uint32_t TransitionCount     = 0u; // [count] - Regions whose phase changed this refresh
    uint32_t ResidentByteBudget  = 0u; // [B]     - Estimated local procedural scratch footprint
};

// 📝 Contiguous Structure-of-Arrays backing all regions inside one single world (zero virtual tables, linear cache streaming)
struct RegionPartitionStore
{
    std::vector<RegionToken>              Tokens            {}; // [8 B]  - Current generation-checked token per slot
    std::vector<uint16_t>                 Generations       {}; // [ver]  - Monotonic slot generation
    std::vector<uint8_t>                  OccupiedEnabled   {}; // [-]    - 1 while slot holds a live region
    std::vector<uint32_t>                 PresetOrdinals    {}; // [idx]  - RegionCatalogue preset ordinal
    std::vector<uint32_t>                 GenerationSeeds   {}; // [-]    - Deterministic reconstruction seed
    std::vector<uint32_t>                 Revisions         {}; // [-]    - Per-region monotonic mutation revision
    std::vector<uint32_t>                 MutationMasks     {}; // [mask] - Accumulated FieldMutationMask since clear
    std::vector<uint64_t>                 ContentHashes     {}; // [hash] - Digest of authored content / preset
    std::vector<SectorCoordinate>         Origins           {}; // [24 B] - Sector-relative world anchor
    std::vector<RegionExtentMeters>       Extents           {}; // [16 B] - Local axis-aligned envelope
    std::vector<RegionEnvironmentProfile> Environments      {}; // [16 B] - Sun, ceiling, wind baseline
    std::vector<RegionHydrologyProfile>   Hydrologies       {}; // [8 B]  - Water table, oasis, dune morphology
    std::vector<float>                    PrefetchRadiiM    {}; // [m]    - Distance ring entering Prefetch
    std::vector<float>                    ActiveRadiiM      {}; // [m]    - Distance ring entering Active
    std::vector<ResidencyPhase>           Phases            {}; // [-]    - Current residency phase
    std::vector<uint64_t>                 InterestPeerMasks {}; // [mask] - Bit i = peer i within interest range
    std::vector<uint32_t>                 PortalCounts      {}; // [cnt]  - Number of active portal links [0..4]
    std::vector<std::array<RegionPortalLink, MaximumRegionPortals>> Portals {}; // [-] - Region-to-region links
    std::vector<std::vector<RegionSparseEdit>> SparseEdits  {}; // [-]    - Sparse edits diverging from seed

    void ReserveCapacity(uint32_t RegionCapacity);
    void ClearAll() noexcept;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                 WORLD PARTITION DIVISION
//------------------------------------------------------------------------------------------------------------------------

class WorldPartitionDivision final
{
public:
    WorldPartitionDivision() = default;
    ~WorldPartitionDivision() = default;

    WorldPartitionDivision(const WorldPartitionDivision&)            = delete;
    WorldPartitionDivision& operator=(const WorldPartitionDivision&) = delete;

    void ReserveCapacity(uint32_t RegionCapacity);
    void ClearAll() noexcept;

    // Host/authoritative slot issuance (O(1) vacancy table recycle)
    [[nodiscard]] RegionToken IssueRegionSlot(const RegionGenesisDescriptor& Descriptor);
    bool                      ReclaimRegionSlot(RegionToken Token) noexcept;

    // Client-side exact token mirroring so all peers share identical slot indices & generations
    bool                      SynchronizeGenesisSlot(const RegionGenesisDescriptor& Descriptor);

    [[nodiscard]] bool        AuthenticateToken(RegionToken Token) const noexcept;
    [[nodiscard]] uint32_t    QueryActiveRegionCount() const noexcept { return ActiveRegionCount; }
    [[nodiscard]] uint32_t    QueryAllocatedSlotCount() const noexcept { return static_cast<uint32_t>(Store.Tokens.size()); }
    [[nodiscard]] uint32_t    QueryWorldRevision() const noexcept { return WorldRevision; }
    [[nodiscard]] uint32_t    QueryPendingMutationCount() const noexcept { return static_cast<uint32_t>(DirtySlots.size()); }

    // Targeted mutations: set ONLY the corresponding FieldMutationMask bit & increment revision
    bool RelocateRegionOrigin(RegionToken Token, const SectorCoordinate& NewOrigin) noexcept;
    bool ReconfigureEnvironment(RegionToken Token, const RegionEnvironmentProfile& NewEnvironment) noexcept;
    bool ReconfigureHydrology(RegionToken Token, const RegionHydrologyProfile& NewHydrology) noexcept;
    bool OverrideResidencyPhase(RegionToken Token, ResidencyPhase NewPhase) noexcept;
    bool AttachPortalLink(RegionToken SourceToken, const RegionPortalLink& Link) noexcept;
    bool AppendSparseEdit(RegionToken Token, const RegionSparseEdit& Edit, uint32_t* OutEditSequence = nullptr);
    bool ApplyAuthoritativeSparseEdit(RegionToken Token, const RegionSparseEdit& Edit);

    // Distance-based AOI + hysteresis residency refresh (zero per-tick heap allocations)
    [[nodiscard]] ResidencyRefreshSummary RefreshObserverResidency(std::span<const ObserverAnchor> Observers) noexcept;

    // Extracts compact descriptor for genesis / late-join / targeted resync
    [[nodiscard]] bool ExtractGenesisDescriptor(RegionToken Token, RegionGenesisDescriptor& OutDescriptor) const noexcept;
    [[nodiscard]] std::span<const RegionSparseEdit> InspectSparseEdits(RegionToken Token) const noexcept;
    [[nodiscard]] uint64_t QueryInterestPeerMask(RegionToken Token) const noexcept;
    [[nodiscard]] uint32_t QueryRegionRevision(RegionToken Token) const noexcept;
    [[nodiscard]] ResidencyPhase QueryResidencyPhase(RegionToken Token) const noexcept;

    // Single 64-bit FNV-1a digest over all live regions, seeds, origins, profiles & sparse edits
    [[nodiscard]] uint64_t ComputeWorldAlignmentDigest() const noexcept;
    [[nodiscard]] uint64_t ComputeRegionAlignmentDigest(RegionToken Token) const noexcept;

    // Dirty queue management for zero-cost idle replication ticks
    [[nodiscard]] std::span<const uint32_t> InspectDirtySlots() const noexcept { return DirtySlots; }
    [[nodiscard]] std::span<const RegionToken> InspectRemovedTokens() const noexcept { return RemovedTokens; }
    void ClearPendingMutations() noexcept;

    [[nodiscard]] const RegionPartitionStore& InspectStore() const noexcept { return Store; }
    void AdvanceWorldRevisionToAtLeast(uint32_t TargetRevision) noexcept;

private:
    void MarkSlotMutated(uint32_t SlotIndex, FieldMutationMask MutationBit) noexcept;
    [[nodiscard]] static double EvaluateHorizontalDistanceMeters(
        const SectorCoordinate& FirstAnchor,
        const SectorCoordinate& SecondAnchor) noexcept;

    RegionPartitionStore      Store             {}; // [-]     - Dense SoA backing store
    std::vector<uint32_t>     VacancyStack      {}; // [idx]   - O(1) LIFO free-slot indices
    std::vector<uint32_t>     DirtySlots        {}; // [idx]   - Unique slots mutated since last clear
    std::vector<uint8_t>      DirtyQueuedMask   {}; // [-]     - 1 when slot is already queued in DirtySlots
    std::vector<RegionToken>  RemovedTokens     {}; // [-]     - Reclaimed tokens awaiting broadcast
    uint32_t                  ActiveRegionCount = 0u; // [count] - Live occupied regions
    uint32_t                  WorldRevision     = 1u; // [-]     - Monotonic authoritative world revision
};

} // namespace Frontier::WorldPartition
