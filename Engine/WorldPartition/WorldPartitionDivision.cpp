/*============================================================================================================================================
                                                       WORLDPARTITIONDIVISION.CPP
============================================================================================================================================*/
// 🧩 Single unified multi-region world owner with O(1) slot recycling, hysteresis residency refresh, sparse mutations & digest convergence

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/WorldPartitionDivision.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace Frontier::WorldPartition
{

namespace
{

constexpr uint32_t EstimatedResidentBytesPerRegion = 2u * 1024u * 1024u; // [B] - Nominal GPU/CPU heightfield cache budget when resident

void MixQuantizedAngle16(uint64_t& Digest, float Degrees) noexcept
{
    float Wrapped = std::fmod(Degrees, 360.0f);
    if (Wrapped < 0.0f) Wrapped += 360.0f;
    const uint16_t Code = static_cast<uint16_t>(std::lround((Wrapped / 360.0f) * 65535.0f));
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Code), sizeof(Code));
}

void MixQuantizedCentimeters16(uint64_t& Digest, float Meters) noexcept
{
    const uint16_t Code = static_cast<uint16_t>(std::lround(std::clamp(Meters, 0.0f, 655.0f) * 100.0f));
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Code), sizeof(Code));
}

void MixQuantizedMillimeters16(uint64_t& Digest, float Meters) noexcept
{
    const int16_t Code = static_cast<int16_t>(std::lround(std::clamp(Meters, -32.7f, 32.7f) * 1000.0f));
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Code), sizeof(Code));
}

void MixScalarFloat(uint64_t& Digest, float Metric) noexcept
{
    const int32_t Quantized = static_cast<int32_t>(std::lround(static_cast<double>(Metric) * 1000.0)); // [mm]
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Quantized), sizeof(Quantized));
}

void MixUnsigned32(uint64_t& Digest, uint32_t Word) noexcept
{
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Word), sizeof(Word));
}

void MixUnsigned64(uint64_t& Digest, uint64_t Qword) noexcept
{
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Qword), sizeof(Qword));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                REGION PARTITION STORE
//------------------------------------------------------------------------------------------------------------------------

void RegionPartitionStore::ReserveCapacity(uint32_t RegionCapacity)
{
    Tokens.reserve(RegionCapacity);
    Generations.reserve(RegionCapacity);
    OccupiedEnabled.reserve(RegionCapacity);
    PresetOrdinals.reserve(RegionCapacity);
    GenerationSeeds.reserve(RegionCapacity);
    Revisions.reserve(RegionCapacity);
    MutationMasks.reserve(RegionCapacity);
    ContentHashes.reserve(RegionCapacity);
    Origins.reserve(RegionCapacity);
    Extents.reserve(RegionCapacity);
    Environments.reserve(RegionCapacity);
    Hydrologies.reserve(RegionCapacity);
    PrefetchRadiiM.reserve(RegionCapacity);
    ActiveRadiiM.reserve(RegionCapacity);
    Phases.reserve(RegionCapacity);
    InterestPeerMasks.reserve(RegionCapacity);
    PortalCounts.reserve(RegionCapacity);
    Portals.reserve(RegionCapacity);
    SparseEdits.reserve(RegionCapacity);
}

void RegionPartitionStore::ClearAll() noexcept
{
    Tokens.clear();
    Generations.clear();
    OccupiedEnabled.clear();
    PresetOrdinals.clear();
    GenerationSeeds.clear();
    Revisions.clear();
    MutationMasks.clear();
    ContentHashes.clear();
    Origins.clear();
    Extents.clear();
    Environments.clear();
    Hydrologies.clear();
    PrefetchRadiiM.clear();
    ActiveRadiiM.clear();
    Phases.clear();
    InterestPeerMasks.clear();
    PortalCounts.clear();
    Portals.clear();
    SparseEdits.clear();
}

//------------------------------------------------------------------------------------------------------------------------
//                                               LIFECYCLE & SLOT ISSUANCE
//------------------------------------------------------------------------------------------------------------------------

void WorldPartitionDivision::ReserveCapacity(uint32_t RegionCapacity)
{
    Store.ReserveCapacity(RegionCapacity);
    VacancyStack.reserve(RegionCapacity);
    DirtySlots.reserve(RegionCapacity);
    DirtyQueuedMask.reserve(RegionCapacity);
    RemovedTokens.reserve(32u);
}

void WorldPartitionDivision::ClearAll() noexcept
{
    Store.ClearAll();
    VacancyStack.clear();
    DirtySlots.clear();
    DirtyQueuedMask.clear();
    RemovedTokens.clear();
    ActiveRegionCount = 0u;
    WorldRevision     = 1u;
}

RegionToken WorldPartitionDivision::IssueRegionSlot(const RegionGenesisDescriptor& Descriptor)
{
    uint32_t SlotIndex = InvalidRegionSlot;
    if (!VacancyStack.empty())
    {
        SlotIndex = VacancyStack.back();
        VacancyStack.pop_back();
    }
    else
    {
        SlotIndex = static_cast<uint32_t>(Store.Tokens.size());
        Store.Tokens.emplace_back();
        Store.Generations.push_back(0u);
        Store.OccupiedEnabled.push_back(0u);
        Store.PresetOrdinals.push_back(0u);
        Store.GenerationSeeds.push_back(0u);
        Store.Revisions.push_back(0u);
        Store.MutationMasks.push_back(0u);
        Store.ContentHashes.push_back(0ull);
        Store.Origins.emplace_back();
        Store.Extents.emplace_back();
        Store.Environments.emplace_back();
        Store.Hydrologies.emplace_back();
        Store.PrefetchRadiiM.push_back(0.0f);
        Store.ActiveRadiiM.push_back(0.0f);
        Store.Phases.push_back(ResidencyPhase::Dormant);
        Store.InterestPeerMasks.push_back(0ull);
        Store.PortalCounts.push_back(0u);
        Store.Portals.emplace_back();
        Store.SparseEdits.emplace_back();
        DirtyQueuedMask.push_back(0u);
    }

    uint16_t NextGeneration = static_cast<uint16_t>(Store.Generations[SlotIndex] + 1u);
    if (NextGeneration == 0u)
    {
        NextGeneration = 1u; // Never issue generation 0 (invalid marker)
    }

    const RegionToken IssuedToken{ SlotIndex, NextGeneration, Descriptor.Token.CategoryOrdinal };
    Store.Generations[SlotIndex]       = NextGeneration;
    Store.Tokens[SlotIndex]            = IssuedToken;
    Store.OccupiedEnabled[SlotIndex]   = 1u;
    Store.PresetOrdinals[SlotIndex]    = Descriptor.PresetOrdinal;
    Store.GenerationSeeds[SlotIndex]   = Descriptor.GenerationSeed;
    Store.Revisions[SlotIndex]         = ++WorldRevision;
    Store.ContentHashes[SlotIndex]     = Descriptor.ContentHash64;
    Store.Origins[SlotIndex]           = Descriptor.Origin;
    Store.Extents[SlotIndex]           = Descriptor.Extent;
    Store.Environments[SlotIndex]      = Descriptor.Environment;
    Store.Hydrologies[SlotIndex]       = Descriptor.Hydrology;
    Store.PrefetchRadiiM[SlotIndex]    = Descriptor.PrefetchRadiusM;
    Store.ActiveRadiiM[SlotIndex]      = Descriptor.ActiveRadiusM;
    Store.Phases[SlotIndex]            = Descriptor.Phase;
    Store.InterestPeerMasks[SlotIndex] = 0ull;
    Store.PortalCounts[SlotIndex]      = 0u;
    Store.Portals[SlotIndex]           = {};
    Store.SparseEdits[SlotIndex].clear();
    Store.MutationMasks[SlotIndex]     = 0u;
    DirtyQueuedMask[SlotIndex]         = 0u;
    ++ActiveRegionCount;

    MarkSlotMutated(SlotIndex,
        FieldMutationMask::OriginChanged |
        FieldMutationMask::BoundsChanged |
        FieldMutationMask::PresetChanged |
        FieldMutationMask::SeedChanged |
        FieldMutationMask::EnvironmentChanged |
        FieldMutationMask::HydrologyChanged |
        FieldMutationMask::ContentChanged);
    return IssuedToken;
}

bool WorldPartitionDivision::ReclaimRegionSlot(RegionToken Token) noexcept
{
    if (!AuthenticateToken(Token))
    {
        return false;
    }

    const uint32_t SlotIndex = Token.SlotIndex;
    Store.OccupiedEnabled[SlotIndex]   = 0u;
    Store.Tokens[SlotIndex]            = RegionToken{};
    Store.MutationMasks[SlotIndex]     = static_cast<uint32_t>(FieldMutationMask::RegionRemoved);
    Store.InterestPeerMasks[SlotIndex] = 0ull;
    Store.PortalCounts[SlotIndex]      = 0u;
    Store.SparseEdits[SlotIndex].clear();
    Store.Revisions[SlotIndex]         = ++WorldRevision;

    uint16_t RetiredGeneration = static_cast<uint16_t>(Store.Generations[SlotIndex] + 1u);
    if (RetiredGeneration == 0u)
    {
        RetiredGeneration = 1u;
    }
    Store.Generations[SlotIndex] = RetiredGeneration;
    VacancyStack.push_back(SlotIndex);
    RemovedTokens.push_back(Token);
    if (ActiveRegionCount > 0u)
    {
        --ActiveRegionCount;
    }
    return true;
}

bool WorldPartitionDivision::SynchronizeGenesisSlot(const RegionGenesisDescriptor& Descriptor)
{
    if (!Descriptor.Token.QueryValid())
    {
        return false;
    }

    const uint32_t TargetSlot = Descriptor.Token.SlotIndex;
    while (Store.Tokens.size() <= TargetSlot)
    {
        Store.Tokens.emplace_back();
        Store.Generations.push_back(0u);
        Store.OccupiedEnabled.push_back(0u);
        Store.PresetOrdinals.push_back(0u);
        Store.GenerationSeeds.push_back(0u);
        Store.Revisions.push_back(0u);
        Store.MutationMasks.push_back(0u);
        Store.ContentHashes.push_back(0ull);
        Store.Origins.emplace_back();
        Store.Extents.emplace_back();
        Store.Environments.emplace_back();
        Store.Hydrologies.emplace_back();
        Store.PrefetchRadiiM.push_back(0.0f);
        Store.ActiveRadiiM.push_back(0.0f);
        Store.Phases.push_back(ResidencyPhase::Dormant);
        Store.InterestPeerMasks.push_back(0ull);
        Store.PortalCounts.push_back(0u);
        Store.Portals.emplace_back();
        Store.SparseEdits.emplace_back();
        DirtyQueuedMask.push_back(0u);
    }

    const bool WasOccupied = (Store.OccupiedEnabled[TargetSlot] != 0u);
    Store.Tokens[TargetSlot]           = Descriptor.Token;
    Store.Generations[TargetSlot]      = Descriptor.Token.Generation;
    Store.OccupiedEnabled[TargetSlot]  = 1u;
    Store.PresetOrdinals[TargetSlot]   = Descriptor.PresetOrdinal;
    Store.GenerationSeeds[TargetSlot]  = Descriptor.GenerationSeed;
    Store.Revisions[TargetSlot]        = Descriptor.Revision;
    Store.ContentHashes[TargetSlot]    = Descriptor.ContentHash64;
    Store.Origins[TargetSlot]          = Descriptor.Origin;
    Store.Extents[TargetSlot]          = Descriptor.Extent;
    Store.Environments[TargetSlot]     = Descriptor.Environment;
    Store.Hydrologies[TargetSlot]      = Descriptor.Hydrology;
    Store.PrefetchRadiiM[TargetSlot]   = Descriptor.PrefetchRadiusM;
    Store.ActiveRadiiM[TargetSlot]     = Descriptor.ActiveRadiusM;
    Store.Phases[TargetSlot]           = Descriptor.Phase;
    Store.MutationMasks[TargetSlot]    = 0u;
    Store.SparseEdits[TargetSlot].clear();

    if (!WasOccupied)
    {
        ++ActiveRegionCount;
    }
    AdvanceWorldRevisionToAtLeast(Descriptor.Revision);
    return true;
}

bool WorldPartitionDivision::AuthenticateToken(RegionToken Token) const noexcept
{
    if (!Token.QueryValid() || Token.SlotIndex >= Store.Tokens.size())
    {
        return false;
    }
    return (Store.OccupiedEnabled[Token.SlotIndex] != 0u) &&
           (Store.Tokens[Token.SlotIndex] == Token);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 TARGETED MUTATIONS
//------------------------------------------------------------------------------------------------------------------------

bool WorldPartitionDivision::RelocateRegionOrigin(RegionToken Token, const SectorCoordinate& NewOrigin) noexcept
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    if (Store.Origins[SlotIndex] == NewOrigin) return true; // Zero-waste skip when unchanged
    Store.Origins[SlotIndex] = NewOrigin;
    MarkSlotMutated(SlotIndex, FieldMutationMask::OriginChanged);
    return true;
}

bool WorldPartitionDivision::ReconfigureEnvironment(RegionToken Token, const RegionEnvironmentProfile& NewEnvironment) noexcept
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    if (Store.Environments[SlotIndex] == NewEnvironment) return true;
    Store.Environments[SlotIndex] = NewEnvironment;
    MarkSlotMutated(SlotIndex, FieldMutationMask::EnvironmentChanged);
    return true;
}

bool WorldPartitionDivision::ReconfigureHydrology(RegionToken Token, const RegionHydrologyProfile& NewHydrology) noexcept
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    if (Store.Hydrologies[SlotIndex] == NewHydrology) return true;
    Store.Hydrologies[SlotIndex] = NewHydrology;
    MarkSlotMutated(SlotIndex, FieldMutationMask::HydrologyChanged);
    return true;
}

bool WorldPartitionDivision::OverrideResidencyPhase(RegionToken Token, ResidencyPhase NewPhase) noexcept
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    if (Store.Phases[SlotIndex] == NewPhase) return true;
    Store.Phases[SlotIndex] = NewPhase;
    MarkSlotMutated(SlotIndex, FieldMutationMask::ResidencyChanged);
    return true;
}

bool WorldPartitionDivision::AttachPortalLink(RegionToken SourceToken, const RegionPortalLink& Link) noexcept
{
    if (!AuthenticateToken(SourceToken) || !AuthenticateToken(Link.TargetRegion)) return false;
    const uint32_t SlotIndex = SourceToken.SlotIndex;
    const uint32_t ExistingCount = Store.PortalCounts[SlotIndex];
    if (ExistingCount >= MaximumRegionPortals) return false;

    Store.Portals[SlotIndex][ExistingCount] = Link;
    Store.PortalCounts[SlotIndex]           = ExistingCount + 1u;
    MarkSlotMutated(SlotIndex, FieldMutationMask::PortalChanged);
    return true;
}

bool WorldPartitionDivision::AppendSparseEdit(RegionToken Token, const RegionSparseEdit& Edit, uint32_t* OutEditSequence)
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    RegionSparseEdit Authored = Edit;
    Authored.EditSequence   = static_cast<uint32_t>(Store.SparseEdits[SlotIndex].size()) + 1u;
    Authored.RegionRevision = WorldRevision + 1u;
    Store.SparseEdits[SlotIndex].push_back(Authored);
    MarkSlotMutated(SlotIndex, FieldMutationMask::SurfaceEditAdded);
    if (OutEditSequence != nullptr)
    {
        *OutEditSequence = Authored.EditSequence;
    }
    return true;
}

bool WorldPartitionDivision::ApplyAuthoritativeSparseEdit(RegionToken Token, const RegionSparseEdit& Edit)
{
    if (!AuthenticateToken(Token)) return false;
    auto& Log = Store.SparseEdits[Token.SlotIndex];
    for (const RegionSparseEdit& Existing : Log)
    {
        if (Existing.EditSequence == Edit.EditSequence)
        {
            return true; // Idempotent duplicate ignore
        }
    }
    Log.push_back(Edit);
    std::sort(Log.begin(), Log.end(), [](const RegionSparseEdit& Left, const RegionSparseEdit& Right) noexcept
    {
        return Left.EditSequence < Right.EditSequence;
    });
    if (Edit.RegionRevision > Store.Revisions[Token.SlotIndex])
    {
        Store.Revisions[Token.SlotIndex] = Edit.RegionRevision;
    }
    AdvanceWorldRevisionToAtLeast(Edit.RegionRevision);
    return true;
}

//------------------------------------------------------------------------------------------------------------------------
//                                           AOI & HYSTERESIS RESIDENCY REFRESH
//------------------------------------------------------------------------------------------------------------------------

ResidencyRefreshSummary WorldPartitionDivision::RefreshObserverResidency(std::span<const ObserverAnchor> Observers) noexcept
{
    ResidencyRefreshSummary Summary{};
    const std::size_t SlotCount = Store.Tokens.size();

    for (std::size_t SlotIndex = 0u; SlotIndex < SlotCount; ++SlotIndex)
    {
        if (Store.OccupiedEnabled[SlotIndex] == 0u)
        {
            continue;
        }

        const SectorCoordinate& Origin = Store.Origins[SlotIndex];
        const float ActiveRadius       = Store.ActiveRadiiM[SlotIndex];
        const float PrefetchRadius     = Store.PrefetchRadiiM[SlotIndex];
        const float RegionExtentRadius = std::max(Store.Extents[SlotIndex].HalfWidthX, Store.Extents[SlotIndex].HalfDepthY);

        uint64_t InterestMask = 0ull;
        double NearestDistance = 1.0e30;
        for (const ObserverAnchor& Observer : Observers)
        {
            if (Observer.ActiveEnabled == 0u)
            {
                continue;
            }
            const double Distance = EvaluateHorizontalDistanceMeters(Origin, Observer.Position);
            NearestDistance = std::min(NearestDistance, Distance);

            if (Observer.PeerIdentifier < MaximumReplicatedPeers)
            {
                const double InterestReach = static_cast<double>(Observer.InterestRadiusM + RegionExtentRadius);
                if (Distance <= InterestReach)
                {
                    InterestMask |= (1ull << Observer.PeerIdentifier);
                }
            }
        }
        Store.InterestPeerMasks[SlotIndex] = InterestMask;

        const ResidencyPhase PreviousPhase = Store.Phases[SlotIndex];
        ResidencyPhase NextPhase = PreviousPhase;

        if (NearestDistance <= static_cast<double>(ActiveRadius))
        {
            NextPhase = ResidencyPhase::Active;
        }
        else if (NearestDistance <= static_cast<double>(ActiveRadius + ResidencyHysteresisMeters) &&
                 PreviousPhase == ResidencyPhase::Active)
        {
            NextPhase = ResidencyPhase::Active; // Hysteresis prevents boundary thrashing
        }
        else if (NearestDistance <= static_cast<double>(PrefetchRadius))
        {
            NextPhase = ResidencyPhase::Prefetch;
        }
        else if (NearestDistance <= static_cast<double>(PrefetchRadius + ResidencyHysteresisMeters) &&
                 (PreviousPhase == ResidencyPhase::Prefetch || PreviousPhase == ResidencyPhase::Active))
        {
            NextPhase = ResidencyPhase::Suspended;
        }
        else
        {
            NextPhase = ResidencyPhase::Dormant;
        }

        if (NextPhase != PreviousPhase)
        {
            Store.Phases[SlotIndex] = NextPhase;
            MarkSlotMutated(static_cast<uint32_t>(SlotIndex), FieldMutationMask::ResidencyChanged);
            ++Summary.TransitionCount;
        }

        if (NextPhase == ResidencyPhase::Active)
        {
            ++Summary.ActiveRegionCount;
            Summary.ResidentByteBudget += EstimatedResidentBytesPerRegion;
        }
        else if (NextPhase == ResidencyPhase::Prefetch || NextPhase == ResidencyPhase::Suspended)
        {
            ++Summary.PrefetchRegionCount;
            Summary.ResidentByteBudget += EstimatedResidentBytesPerRegion / 2u;
        }
    }

    return Summary;
}

//------------------------------------------------------------------------------------------------------------------------
//                                              INSPECTION & DIGESTS
//------------------------------------------------------------------------------------------------------------------------

bool WorldPartitionDivision::ExtractGenesisDescriptor(RegionToken Token, RegionGenesisDescriptor& OutDescriptor) const noexcept
{
    if (!AuthenticateToken(Token)) return false;
    const uint32_t SlotIndex = Token.SlotIndex;
    OutDescriptor.Token           = Store.Tokens[SlotIndex];
    OutDescriptor.PresetOrdinal   = Store.PresetOrdinals[SlotIndex];
    OutDescriptor.GenerationSeed  = Store.GenerationSeeds[SlotIndex];
    OutDescriptor.Revision        = Store.Revisions[SlotIndex];
    OutDescriptor.ContentHash64   = Store.ContentHashes[SlotIndex];
    OutDescriptor.Origin          = Store.Origins[SlotIndex];
    OutDescriptor.Extent          = Store.Extents[SlotIndex];
    OutDescriptor.Environment     = Store.Environments[SlotIndex];
    OutDescriptor.Hydrology       = Store.Hydrologies[SlotIndex];
    OutDescriptor.PrefetchRadiusM = Store.PrefetchRadiiM[SlotIndex];
    OutDescriptor.ActiveRadiusM   = Store.ActiveRadiiM[SlotIndex];
    OutDescriptor.Phase           = Store.Phases[SlotIndex];
    return true;
}

std::span<const RegionSparseEdit> WorldPartitionDivision::InspectSparseEdits(RegionToken Token) const noexcept
{
    if (!AuthenticateToken(Token)) return {};
    return Store.SparseEdits[Token.SlotIndex];
}

uint64_t WorldPartitionDivision::QueryInterestPeerMask(RegionToken Token) const noexcept
{
    if (!AuthenticateToken(Token)) return 0ull;
    return Store.InterestPeerMasks[Token.SlotIndex];
}

uint32_t WorldPartitionDivision::QueryRegionRevision(RegionToken Token) const noexcept
{
    if (!AuthenticateToken(Token)) return 0u;
    return Store.Revisions[Token.SlotIndex];
}

ResidencyPhase WorldPartitionDivision::QueryResidencyPhase(RegionToken Token) const noexcept
{
    if (!AuthenticateToken(Token)) return ResidencyPhase::Dormant;
    return Store.Phases[Token.SlotIndex];
}

uint64_t WorldPartitionDivision::ComputeRegionAlignmentDigest(RegionToken Token) const noexcept
{
    uint64_t Digest = FnvOffsetBasis64;
    if (!AuthenticateToken(Token))
    {
        return Digest;
    }

    const uint32_t SlotIndex = Token.SlotIndex;
    MixUnsigned32(Digest, Store.Tokens[SlotIndex].SlotIndex);
    MixUnsigned32(Digest, static_cast<uint32_t>(Store.Tokens[SlotIndex].Generation));
    MixUnsigned32(Digest, static_cast<uint32_t>(Store.Tokens[SlotIndex].CategoryOrdinal));
    MixUnsigned32(Digest, Store.PresetOrdinals[SlotIndex]);
    MixUnsigned32(Digest, Store.GenerationSeeds[SlotIndex]);
    MixUnsigned64(Digest, Store.ContentHashes[SlotIndex]);

    const SectorCoordinate& Origin = Store.Origins[SlotIndex];
    MixUnsigned32(Digest, static_cast<uint32_t>(Origin.SectorX));
    MixUnsigned32(Digest, static_cast<uint32_t>(Origin.SectorY));
    MixUnsigned32(Digest, static_cast<uint32_t>(Origin.SectorZ));
    MixScalarFloat(Digest, Origin.LocalX);
    MixScalarFloat(Digest, Origin.LocalY);
    MixScalarFloat(Digest, Origin.LocalZ);

    const RegionEnvironmentProfile& Env = Store.Environments[SlotIndex];
    MixQuantizedAngle16(Digest, Env.SunAzimuthDegrees);
    MixQuantizedAngle16(Digest, Env.SunElevationDegrees);
    MixQuantizedCentimeters16(Digest, Env.CeilingHeightMeters);
    MixQuantizedAngle16(Digest, Env.WindAzimuthDegrees);

    const RegionHydrologyProfile& Hydro = Store.Hydrologies[SlotIndex];
    MixQuantizedMillimeters16(Digest, Hydro.WaterLevelOffsetMeters);
    MixUnsigned32(Digest, static_cast<uint32_t>(Hydro.OasisCount));
    MixUnsigned32(Digest, static_cast<uint32_t>(Hydro.OasisStyle));
    MixUnsigned32(Digest, static_cast<uint32_t>(Hydro.DuneStyle));

    for (const RegionSparseEdit& Edit : Store.SparseEdits[SlotIndex])
    {
        MixUnsigned32(Digest, Edit.EditSequence);
        MixUnsigned32(Digest, static_cast<uint32_t>(Edit.Category));
        MixScalarFloat(Digest, Edit.LocalX);
        MixScalarFloat(Digest, Edit.LocalY);
        MixScalarFloat(Digest, Edit.LocalZ);
        MixScalarFloat(Digest, Edit.RadiusMeters);
        MixScalarFloat(Digest, Edit.Magnitude);
    }
    return Digest;
}

uint64_t WorldPartitionDivision::ComputeWorldAlignmentDigest() const noexcept
{
    uint64_t Digest = FnvOffsetBasis64;
    for (std::size_t SlotIndex = 0u; SlotIndex < Store.Tokens.size(); ++SlotIndex)
    {
        if (Store.OccupiedEnabled[SlotIndex] == 0u)
        {
            continue;
        }
        const uint64_t RegionDigest = ComputeRegionAlignmentDigest(Store.Tokens[SlotIndex]);
        MixUnsigned64(Digest, RegionDigest);
    }
    return Digest;
}

void WorldPartitionDivision::ClearPendingMutations() noexcept
{
    for (uint32_t SlotIndex : DirtySlots)
    {
        Store.MutationMasks[SlotIndex] = 0u;
        DirtyQueuedMask[SlotIndex]     = 0u;
    }
    DirtySlots.clear();
    RemovedTokens.clear();
}

void WorldPartitionDivision::AdvanceWorldRevisionToAtLeast(uint32_t TargetRevision) noexcept
{
    if (TargetRevision > WorldRevision)
    {
        WorldRevision = TargetRevision;
    }
}

void WorldPartitionDivision::MarkSlotMutated(uint32_t SlotIndex, FieldMutationMask MutationBit) noexcept
{
    Store.MutationMasks[SlotIndex] |= static_cast<uint32_t>(MutationBit);
    Store.Revisions[SlotIndex]      = ++WorldRevision;
    if (DirtyQueuedMask[SlotIndex] == 0u)
    {
        DirtyQueuedMask[SlotIndex] = 1u;
        DirtySlots.push_back(SlotIndex);
    }
}

double WorldPartitionDivision::EvaluateHorizontalDistanceMeters(
    const SectorCoordinate& FirstAnchor,
    const SectorCoordinate& SecondAnchor) noexcept
{
    const double SectorΔx = static_cast<double>(FirstAnchor.SectorX - SecondAnchor.SectorX) * static_cast<double>(SectorSpanMeters);
    const double SectorΔy = static_cast<double>(FirstAnchor.SectorY - SecondAnchor.SectorY) * static_cast<double>(SectorSpanMeters);
    const double TotalΔx  = SectorΔx + static_cast<double>(FirstAnchor.LocalX - SecondAnchor.LocalX);
    const double TotalΔy  = SectorΔy + static_cast<double>(FirstAnchor.LocalY - SecondAnchor.LocalY);
    return std::sqrt(TotalΔx * TotalΔx + TotalΔy * TotalΔy);
}

} // namespace Frontier::WorldPartition
