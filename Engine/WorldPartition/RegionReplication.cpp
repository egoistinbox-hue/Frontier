/*============================================================================================================================================
                                                          REGIONREPLICATION.CPP
============================================================================================================================================*/
// 🧩 Bounds-checked little-endian delta replication wire codec, CRC32C verification, AOI gating & targeted single-region resync

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionReplication.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>

namespace Frontier::WorldPartition
{

namespace
{

constexpr uint8_t WireMagic0 = 'F'; // [-] - Frontier wire signature byte 0
constexpr uint8_t WireMagic1 = 'W'; // [-] - WorldPartition wire signature byte 1
constexpr uint8_t WireMagic2 = 'P'; // [-] - Partition wire signature byte 2
constexpr uint8_t WireMagic3 = '1'; // [-] - Protocol revision signature byte 3

//------------------------------------------------------------------------------------------------------------------------
//                                              LITTLE-ENDIAN SERIALIZATION
//------------------------------------------------------------------------------------------------------------------------

void AppendByte(std::vector<uint8_t>& Buffer, uint8_t Octet)
{
    Buffer.push_back(Octet);
}

void AppendLe16(std::vector<uint8_t>& Buffer, uint16_t Word)
{
    Buffer.push_back(static_cast<uint8_t>(Word & 0xFFu));
    Buffer.push_back(static_cast<uint8_t>((Word >> 8u) & 0xFFu));
}

void AppendLe32(std::vector<uint8_t>& Buffer, uint32_t Dword)
{
    Buffer.push_back(static_cast<uint8_t>(Dword & 0xFFu));
    Buffer.push_back(static_cast<uint8_t>((Dword >> 8u) & 0xFFu));
    Buffer.push_back(static_cast<uint8_t>((Dword >> 16u) & 0xFFu));
    Buffer.push_back(static_cast<uint8_t>((Dword >> 24u) & 0xFFu));
}

void AppendLe64(std::vector<uint8_t>& Buffer, uint64_t Qword)
{
    for (uint32_t Shift = 0u; Shift < 64u; Shift += 8u)
    {
        Buffer.push_back(static_cast<uint8_t>((Qword >> Shift) & 0xFFu));
    }
}

void AppendFloat32(std::vector<uint8_t>& Buffer, float Metric)
{
    uint32_t RawBits = 0u;
    std::memcpy(&RawBits, &Metric, sizeof(RawBits));
    AppendLe32(Buffer, RawBits);
}

void AppendQuantizedAngle16(std::vector<uint8_t>& Buffer, float Degrees)
{
    float Wrapped = std::fmod(Degrees, 360.0f);
    if (Wrapped < 0.0f) Wrapped += 360.0f;
    const uint16_t Code = static_cast<uint16_t>(std::lround((Wrapped / 360.0f) * 65535.0f));
    AppendLe16(Buffer, Code);
}

[[nodiscard]] bool ReadByte(std::span<const uint8_t> Source, std::size_t& Cursor, uint8_t& OutOctet) noexcept
{
    if (Cursor + 1u > Source.size()) return false;
    OutOctet = Source[Cursor++];
    return true;
}

[[nodiscard]] bool ReadLe16(std::span<const uint8_t> Source, std::size_t& Cursor, uint16_t& OutWord) noexcept
{
    if (Cursor + 2u > Source.size()) return false;
    OutWord = static_cast<uint16_t>(Source[Cursor]) |
              static_cast<uint16_t>(Source[Cursor + 1u] << 8u);
    Cursor += 2u;
    return true;
}

[[nodiscard]] bool ReadLe32(std::span<const uint8_t> Source, std::size_t& Cursor, uint32_t& OutDword) noexcept
{
    if (Cursor + 4u > Source.size()) return false;
    OutDword = static_cast<uint32_t>(Source[Cursor]) |
               (static_cast<uint32_t>(Source[Cursor + 1u]) << 8u) |
               (static_cast<uint32_t>(Source[Cursor + 2u]) << 16u) |
               (static_cast<uint32_t>(Source[Cursor + 3u]) << 24u);
    Cursor += 4u;
    return true;
}

[[nodiscard]] bool ReadLe64(std::span<const uint8_t> Source, std::size_t& Cursor, uint64_t& OutQword) noexcept
{
    if (Cursor + 8u > Source.size()) return false;
    OutQword = 0ull;
    for (uint32_t Index = 0u; Index < 8u; ++Index)
    {
        OutQword |= (static_cast<uint64_t>(Source[Cursor + Index]) << (Index * 8u));
    }
    Cursor += 8u;
    return true;
}

[[nodiscard]] bool ReadFloat32(std::span<const uint8_t> Source, std::size_t& Cursor, float& OutMetric) noexcept
{
    uint32_t RawBits = 0u;
    if (!ReadLe32(Source, Cursor, RawBits)) return false;
    std::memcpy(&OutMetric, &RawBits, sizeof(OutMetric));
    return std::isfinite(OutMetric);
}

[[nodiscard]] bool ReadQuantizedAngle16(std::span<const uint8_t> Source, std::size_t& Cursor, float& OutDegrees) noexcept
{
    uint16_t Code = 0u;
    if (!ReadLe16(Source, Cursor, Code)) return false;
    OutDegrees = (static_cast<float>(Code) / 65535.0f) * 360.0f;
    return true;
}

void AppendToken(std::vector<uint8_t>& Buffer, RegionToken Token)
{
    AppendLe32(Buffer, Token.SlotIndex);
    AppendLe16(Buffer, Token.Generation);
    AppendLe16(Buffer, Token.CategoryOrdinal);
}

[[nodiscard]] bool ReadToken(std::span<const uint8_t> Source, std::size_t& Cursor, RegionToken& OutToken) noexcept
{
    return ReadLe32(Source, Cursor, OutToken.SlotIndex) &&
           ReadLe16(Source, Cursor, OutToken.Generation) &&
           ReadLe16(Source, Cursor, OutToken.CategoryOrdinal);
}

void AppendOrigin(std::vector<uint8_t>& Buffer, const SectorCoordinate& Origin)
{
    AppendLe32(Buffer, static_cast<uint32_t>(Origin.SectorX));
    AppendLe32(Buffer, static_cast<uint32_t>(Origin.SectorY));
    AppendLe32(Buffer, static_cast<uint32_t>(Origin.SectorZ));
    AppendFloat32(Buffer, Origin.LocalX);
    AppendFloat32(Buffer, Origin.LocalY);
    AppendFloat32(Buffer, Origin.LocalZ);
}

[[nodiscard]] bool ReadOrigin(std::span<const uint8_t> Source, std::size_t& Cursor, SectorCoordinate& OutOrigin) noexcept
{
    uint32_t RawX = 0u;
    uint32_t RawY = 0u;
    uint32_t RawZ = 0u;
    if (!ReadLe32(Source, Cursor, RawX) ||
        !ReadLe32(Source, Cursor, RawY) ||
        !ReadLe32(Source, Cursor, RawZ) ||
        !ReadFloat32(Source, Cursor, OutOrigin.LocalX) ||
        !ReadFloat32(Source, Cursor, OutOrigin.LocalY) ||
        !ReadFloat32(Source, Cursor, OutOrigin.LocalZ))
    {
        return false;
    }
    OutOrigin.SectorX = static_cast<int32_t>(RawX);
    OutOrigin.SectorY = static_cast<int32_t>(RawY);
    OutOrigin.SectorZ = static_cast<int32_t>(RawZ);
    return true;
}

void AppendEnvironmentCompact(std::vector<uint8_t>& Buffer, const RegionEnvironmentProfile& Env)
{
    // Quantize angles to 16-bit (0.0055 deg precision) — 8 bytes total instead of 16 bytes
    AppendQuantizedAngle16(Buffer, Env.SunAzimuthDegrees);
    AppendQuantizedAngle16(Buffer, Env.SunElevationDegrees);
    AppendQuantizedAngle16(Buffer, Env.WindAzimuthDegrees);
    const uint16_t CeilingCentimeters = static_cast<uint16_t>(std::lround(std::clamp(Env.CeilingHeightMeters, 0.0f, 655.0f) * 100.0f));
    AppendLe16(Buffer, CeilingCentimeters);
}

[[nodiscard]] bool ReadEnvironmentCompact(
    std::span<const uint8_t>  Source,
    std::size_t&              Cursor,
    RegionEnvironmentProfile& OutEnv) noexcept
{
    uint16_t CeilingCentimeters = 0u;
    if (!ReadQuantizedAngle16(Source, Cursor, OutEnv.SunAzimuthDegrees) ||
        !ReadQuantizedAngle16(Source, Cursor, OutEnv.SunElevationDegrees) ||
        !ReadQuantizedAngle16(Source, Cursor, OutEnv.WindAzimuthDegrees) ||
        !ReadLe16(Source, Cursor, CeilingCentimeters))
    {
        return false;
    }
    OutEnv.CeilingHeightMeters = static_cast<float>(CeilingCentimeters) * 0.01f;
    return true;
}

void AppendHydrologyCompact(std::vector<uint8_t>& Buffer, const RegionHydrologyProfile& Hydro)
{
    // 6 bytes total (quantized millimeter offset up to ±32.7 m + compact style bytes)
    const int16_t OffsetMm = static_cast<int16_t>(std::lround(std::clamp(Hydro.WaterLevelOffsetMeters, -32.7f, 32.7f) * 1000.0f));
    AppendLe16(Buffer, static_cast<uint16_t>(OffsetMm));
    AppendByte(Buffer, Hydro.OasisCount);
    AppendByte(Buffer, static_cast<uint8_t>(Hydro.OasisStyle));
    AppendByte(Buffer, static_cast<uint8_t>(Hydro.DuneStyle));
    AppendByte(Buffer, 0u);
}

[[nodiscard]] bool ReadHydrologyCompact(
    std::span<const uint8_t> Source,
    std::size_t&             Cursor,
    RegionHydrologyProfile&  OutHydro) noexcept
{
    uint16_t RawOffsetMm = 0u;
    uint8_t  RawOasis    = 0u;
    uint8_t  RawDune     = 0u;
    uint8_t  PadByte     = 0u;
    if (!ReadLe16(Source, Cursor, RawOffsetMm) ||
        !ReadByte(Source, Cursor, OutHydro.OasisCount) ||
        !ReadByte(Source, Cursor, RawOasis) ||
        !ReadByte(Source, Cursor, RawDune) ||
        !ReadByte(Source, Cursor, PadByte))
    {
        return false;
    }
    OutHydro.WaterLevelOffsetMeters = static_cast<float>(static_cast<int16_t>(RawOffsetMm)) * 0.001f;
    OutHydro.OasisStyle             = static_cast<OasisFormation>(RawOasis);
    OutHydro.DuneStyle              = static_cast<DuneMorphology>(RawDune);
    OutHydro.ReservedPad            = 0u;
    return true;
}

void AppendSparseEdit(std::vector<uint8_t>& Buffer, const RegionSparseEdit& Edit)
{
    AppendLe32(Buffer, Edit.EditSequence);
    AppendLe32(Buffer, Edit.RegionRevision);
    AppendByte(Buffer, static_cast<uint8_t>(Edit.Category));
    AppendFloat32(Buffer, Edit.LocalX);
    AppendFloat32(Buffer, Edit.LocalY);
    AppendFloat32(Buffer, Edit.LocalZ);
    AppendFloat32(Buffer, Edit.RadiusMeters);
    AppendFloat32(Buffer, Edit.Magnitude);
}

[[nodiscard]] bool ReadSparseEdit(std::span<const uint8_t> Source, std::size_t& Cursor, RegionSparseEdit& OutEdit) noexcept
{
    uint8_t RawCategory = 0u;
    if (!ReadLe32(Source, Cursor, OutEdit.EditSequence) ||
        !ReadLe32(Source, Cursor, OutEdit.RegionRevision) ||
        !ReadByte(Source, Cursor, RawCategory) ||
        !ReadFloat32(Source, Cursor, OutEdit.LocalX) ||
        !ReadFloat32(Source, Cursor, OutEdit.LocalY) ||
        !ReadFloat32(Source, Cursor, OutEdit.LocalZ) ||
        !ReadFloat32(Source, Cursor, OutEdit.RadiusMeters) ||
        !ReadFloat32(Source, Cursor, OutEdit.Magnitude))
    {
        return false;
    }
    OutEdit.Category = static_cast<SurfaceEditCategory>(RawCategory);
    return true;
}

void AppendGenesisDescriptor(std::vector<uint8_t>& Buffer, const RegionGenesisDescriptor& Descriptor)
{
    AppendToken(Buffer, Descriptor.Token);
    AppendLe32(Buffer, Descriptor.PresetOrdinal);
    AppendLe32(Buffer, Descriptor.GenerationSeed);
    AppendLe32(Buffer, Descriptor.Revision);
    AppendLe64(Buffer, Descriptor.ContentHash64);
    AppendOrigin(Buffer, Descriptor.Origin);
    AppendFloat32(Buffer, Descriptor.Extent.HalfWidthX);
    AppendFloat32(Buffer, Descriptor.Extent.HalfDepthY);
    AppendFloat32(Buffer, Descriptor.Extent.FloorZ);
    AppendFloat32(Buffer, Descriptor.Extent.CeilingZ);
    AppendEnvironmentCompact(Buffer, Descriptor.Environment);
    AppendHydrologyCompact(Buffer, Descriptor.Hydrology);
    AppendFloat32(Buffer, Descriptor.PrefetchRadiusM);
    AppendFloat32(Buffer, Descriptor.ActiveRadiusM);
    AppendByte(Buffer, static_cast<uint8_t>(Descriptor.Phase));
}

[[nodiscard]] bool ReadGenesisDescriptor(
    std::span<const uint8_t> Source,
    std::size_t&             Cursor,
    RegionGenesisDescriptor& OutDescriptor) noexcept
{
    uint8_t RawPhase = 0u;
    if (!ReadToken(Source, Cursor, OutDescriptor.Token) ||
        !ReadLe32(Source, Cursor, OutDescriptor.PresetOrdinal) ||
        !ReadLe32(Source, Cursor, OutDescriptor.GenerationSeed) ||
        !ReadLe32(Source, Cursor, OutDescriptor.Revision) ||
        !ReadLe64(Source, Cursor, OutDescriptor.ContentHash64) ||
        !ReadOrigin(Source, Cursor, OutDescriptor.Origin) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.Extent.HalfWidthX) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.Extent.HalfDepthY) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.Extent.FloorZ) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.Extent.CeilingZ) ||
        !ReadEnvironmentCompact(Source, Cursor, OutDescriptor.Environment) ||
        !ReadHydrologyCompact(Source, Cursor, OutDescriptor.Hydrology) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.PrefetchRadiusM) ||
        !ReadFloat32(Source, Cursor, OutDescriptor.ActiveRadiusM) ||
        !ReadByte(Source, Cursor, RawPhase))
    {
        return false;
    }
    OutDescriptor.Phase = static_cast<ResidencyPhase>(RawPhase);
    return OutDescriptor.Token.QueryValid();
}

void FinalizeEnvelope(
    std::vector<uint8_t>& OutPacketBytes,
    WirePacketCategory    Category,
    uint32_t              AuthoritativeRevision,
    std::span<const uint8_t> BodyBytes)
{
    OutPacketBytes.clear();
    OutPacketBytes.reserve(WireEnvelopeByteCount + BodyBytes.size());

    // 20-byte envelope: [0..3] Magic, [4..5] ProtocolRev, [6] Category, [7] Reserved, [8..11] WorldRev, [12..15] BodyLen, [16..19] CRC32C
    AppendByte(OutPacketBytes, WireMagic0);
    AppendByte(OutPacketBytes, WireMagic1);
    AppendByte(OutPacketBytes, WireMagic2);
    AppendByte(OutPacketBytes, WireMagic3);
    AppendLe16(OutPacketBytes, WireProtocolRevision);
    AppendByte(OutPacketBytes, static_cast<uint8_t>(Category));
    AppendByte(OutPacketBytes, 0u);
    AppendLe32(OutPacketBytes, AuthoritativeRevision);
    AppendLe32(OutPacketBytes, static_cast<uint32_t>(BodyBytes.size()));
    AppendLe32(OutPacketBytes, ComputeCastagnoliCrc32c(BodyBytes));
    OutPacketBytes.insert(OutPacketBytes.end(), BodyBytes.begin(), BodyBytes.end());
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  TRACKER & CRC32C
//------------------------------------------------------------------------------------------------------------------------

void ReplicationPeerTracker::ResetForFreshJoin() noexcept
{
    LastAcknowledgedRevision = 0u;
    GenesisCompleteEnabled   = 0u;
    SyncedRegionRevisions.clear();
    TotalBytesDispatched     = 0ull;
    TotalPacketsDispatched   = 0u;
    SuppressedOutOfAoiCount  = 0u;
    SuppressedIdleTickCount  = 0u;
}

uint32_t ComputeCastagnoliCrc32c(std::span<const uint8_t> Bytes) noexcept
{
    uint32_t CrcAccumulator = 0xFFFFFFFFu;
    for (uint8_t Octet : Bytes)
    {
        CrcAccumulator ^= static_cast<uint32_t>(Octet);
        for (uint32_t Bit = 0u; Bit < 8u; ++Bit)
        {
            const uint32_t Mask = -(CrcAccumulator & 1u);
            CrcAccumulator = (CrcAccumulator >> 1u) ^ (0x82F63B78u & Mask);
        }
    }
    return ~CrcAccumulator;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PACKET ENCODERS
//------------------------------------------------------------------------------------------------------------------------

bool EncodeGenesisManifestPacket(
    const WorldPartitionDivision& Division,
    std::vector<uint8_t>&         OutPacketBytes,
    EncodedPacketMetrics*         OutMetrics)
{
    const RegionPartitionStore& Store = Division.InspectStore();
    std::vector<uint8_t> Body{};
    Body.reserve(256u);

    const uint32_t LiveCount = Division.QueryActiveRegionCount();
    AppendLe32(Body, LiveCount);

    uint32_t EditTotal = 0u;
    for (std::size_t SlotIndex = 0u; SlotIndex < Store.Tokens.size(); ++SlotIndex)
    {
        if (Store.OccupiedEnabled[SlotIndex] == 0u)
        {
            continue;
        }
        RegionGenesisDescriptor Descriptor{};
        if (!Division.ExtractGenesisDescriptor(Store.Tokens[SlotIndex], Descriptor))
        {
            return false;
        }
        AppendGenesisDescriptor(Body, Descriptor);

        const auto& Edits = Store.SparseEdits[SlotIndex];
        AppendLe16(Body, static_cast<uint16_t>(std::min<std::size_t>(Edits.size(), 65535u)));
        for (std::size_t EditIndex = 0u; EditIndex < Edits.size() && EditIndex < 65535u; ++EditIndex)
        {
            AppendSparseEdit(Body, Edits[EditIndex]);
            ++EditTotal;
        }
    }

    FinalizeEnvelope(OutPacketBytes, WirePacketCategory::GenesisManifest, Division.QueryWorldRevision(), Body);
    if (OutMetrics != nullptr)
    {
        OutMetrics->ByteCount             = static_cast<uint32_t>(OutPacketBytes.size());
        OutMetrics->IncludedRegionCount   = LiveCount;
        OutMetrics->IncludedEditCount     = EditTotal;
        OutMetrics->SuppressedRegionCount = 0u;
    }
    return true;
}

bool EncodeIncrementalDeltaPacket(
    const WorldPartitionDivision& Division,
    ReplicationPeerTracker&       PeerTracker,
    std::vector<uint8_t>&         OutPacketBytes,
    EncodedPacketMetrics*         OutMetrics)
{
    OutPacketBytes.clear();
    const RegionPartitionStore& Store = Division.InspectStore();
    if (PeerTracker.SyncedRegionRevisions.size() < Store.Tokens.size())
    {
        PeerTracker.SyncedRegionRevisions.resize(Store.Tokens.size(), 0u);
    }

    const uint64_t PeerBit = (PeerTracker.PeerIdentifier < MaximumReplicatedPeers)
        ? (1ull << PeerTracker.PeerIdentifier)
        : 0ull;

    std::vector<uint8_t> DeltaEntries{};
    DeltaEntries.reserve(128u);
    uint32_t IncludedCount   = 0u;
    uint32_t IncludedEdits   = 0u;
    uint32_t SuppressedCount = 0u;
    uint32_t HighestSentRev  = PeerTracker.LastAcknowledgedRevision;

    for (std::size_t SlotIndex = 0u; SlotIndex < Store.Tokens.size(); ++SlotIndex)
    {
        if (Store.OccupiedEnabled[SlotIndex] == 0u)
        {
            continue;
        }
        const uint32_t RegionRev = Store.Revisions[SlotIndex];
        const uint32_t PeerRev   = PeerTracker.SyncedRegionRevisions[SlotIndex];
        if (RegionRev <= PeerRev)
        {
            continue; // Zero-waste skip: peer already holds this exact revision
        }

        // Spatial interest gating: skip mutable updates outside peer AOI until peer moves closer
        if (PeerTracker.InterestFilterEnabled != 0u &&
            PeerTracker.GenesisCompleteEnabled != 0u &&
            (Store.InterestPeerMasks[SlotIndex] & PeerBit) == 0ull)
        {
            ++SuppressedCount;
            ++PeerTracker.SuppressedOutOfAoiCount;
            continue;
        }

        uint32_t MaskToSend = Store.MutationMasks[SlotIndex];
        if (MaskToSend == 0u || PeerRev == 0u)
        {
            // Catch-up for a peer that missed earlier edits while outside AOI
            MaskToSend = static_cast<uint32_t>(
                FieldMutationMask::OriginChanged |
                FieldMutationMask::EnvironmentChanged |
                FieldMutationMask::HydrologyChanged |
                FieldMutationMask::ResidencyChanged |
                FieldMutationMask::SurfaceEditAdded);
        }

        AppendToken(DeltaEntries, Store.Tokens[SlotIndex]);
        AppendLe32(DeltaEntries, RegionRev);
        AppendLe32(DeltaEntries, MaskToSend);

        if (QueryMutationBit(MaskToSend, FieldMutationMask::OriginChanged))
        {
            AppendOrigin(DeltaEntries, Store.Origins[SlotIndex]);
        }
        if (QueryMutationBit(MaskToSend, FieldMutationMask::EnvironmentChanged))
        {
            AppendEnvironmentCompact(DeltaEntries, Store.Environments[SlotIndex]);
        }
        if (QueryMutationBit(MaskToSend, FieldMutationMask::HydrologyChanged))
        {
            AppendHydrologyCompact(DeltaEntries, Store.Hydrologies[SlotIndex]);
        }
        if (QueryMutationBit(MaskToSend, FieldMutationMask::ResidencyChanged))
        {
            AppendByte(DeltaEntries, static_cast<uint8_t>(Store.Phases[SlotIndex]));
        }
        if (QueryMutationBit(MaskToSend, FieldMutationMask::SurfaceEditAdded))
        {
            // Transmit ONLY sparse edits newer than PeerRev
            std::vector<const RegionSparseEdit*> PendingEdits{};
            for (const RegionSparseEdit& Edit : Store.SparseEdits[SlotIndex])
            {
                if (Edit.RegionRevision > PeerRev)
                {
                    PendingEdits.push_back(&Edit);
                }
            }
            AppendLe16(DeltaEntries, static_cast<uint16_t>(std::min<std::size_t>(PendingEdits.size(), 65535u)));
            for (std::size_t Index = 0u; Index < PendingEdits.size() && Index < 65535u; ++Index)
            {
                AppendSparseEdit(DeltaEntries, *PendingEdits[Index]);
                ++IncludedEdits;
            }
        }

        PeerTracker.SyncedRegionRevisions[SlotIndex] = RegionRev;
        HighestSentRev = std::max(HighestSentRev, RegionRev);
        ++IncludedCount;
    }

    const std::span<const RegionToken> Removed = Division.InspectRemovedTokens();
    if (IncludedCount == 0u && Removed.empty())
    {
        ++PeerTracker.SuppressedIdleTickCount;
        if (OutMetrics != nullptr)
        {
            *OutMetrics = EncodedPacketMetrics{ 0u, 0u, 0u, SuppressedCount };
        }
        return true; // Zero bytes emitted when idle or all mutations outside peer AOI
    }

    std::vector<uint8_t> Body{};
    Body.reserve(8u + DeltaEntries.size() + Removed.size() * 8u);
    AppendLe16(Body, static_cast<uint16_t>(IncludedCount));
    AppendLe16(Body, static_cast<uint16_t>(std::min<std::size_t>(Removed.size(), 65535u)));
    Body.insert(Body.end(), DeltaEntries.begin(), DeltaEntries.end());
    for (std::size_t Index = 0u; Index < Removed.size() && Index < 65535u; ++Index)
    {
        AppendToken(Body, Removed[Index]);
    }

    FinalizeEnvelope(OutPacketBytes, WirePacketCategory::IncrementalDelta, Division.QueryWorldRevision(), Body);
    PeerTracker.LastAcknowledgedRevision = HighestSentRev;
    PeerTracker.TotalBytesDispatched    += OutPacketBytes.size();
    ++PeerTracker.TotalPacketsDispatched;

    if (OutMetrics != nullptr)
    {
        OutMetrics->ByteCount             = static_cast<uint32_t>(OutPacketBytes.size());
        OutMetrics->IncludedRegionCount   = IncludedCount;
        OutMetrics->IncludedEditCount     = IncludedEdits;
        OutMetrics->SuppressedRegionCount = SuppressedCount;
    }
    return true;
}

bool EncodeAlignmentDigestPacket(
    const WorldPartitionDivision& Division,
    std::vector<uint8_t>&         OutPacketBytes)
{
    std::vector<uint8_t> Body{};
    Body.reserve(8u);
    AppendLe64(Body, Division.ComputeWorldAlignmentDigest());
    FinalizeEnvelope(OutPacketBytes, WirePacketCategory::AlignmentDigest, Division.QueryWorldRevision(), Body);
    return true;
}

bool EncodeSingleRegionResyncPacket(
    const WorldPartitionDivision& Division,
    RegionToken                   TargetToken,
    std::vector<uint8_t>&         OutPacketBytes)
{
    RegionGenesisDescriptor Descriptor{};
    if (!Division.ExtractGenesisDescriptor(TargetToken, Descriptor))
    {
        return false;
    }

    std::vector<uint8_t> Body{};
    Body.reserve(128u);
    AppendGenesisDescriptor(Body, Descriptor);

    const std::span<const RegionSparseEdit> Edits = Division.InspectSparseEdits(TargetToken);
    AppendLe16(Body, static_cast<uint16_t>(std::min<std::size_t>(Edits.size(), 65535u)));
    for (std::size_t Index = 0u; Index < Edits.size() && Index < 65535u; ++Index)
    {
        AppendSparseEdit(Body, Edits[Index]);
    }

    FinalizeEnvelope(OutPacketBytes, WirePacketCategory::ResyncDirective, Division.QueryWorldRevision(), Body);
    return true;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PACKET DECODER
//------------------------------------------------------------------------------------------------------------------------

bool DecodeAndApplyReplicationPacket(
    std::span<const uint8_t> PacketBytes,
    WorldPartitionDivision&  TargetDivision,
    DecodedPacketSummary&    OutSummary)
{
    OutSummary = DecodedPacketSummary{};
    if (PacketBytes.size() < WireEnvelopeByteCount) return false;
    if (PacketBytes[0] != WireMagic0 || PacketBytes[1] != WireMagic1 ||
        PacketBytes[2] != WireMagic2 || PacketBytes[3] != WireMagic3)
    {
        return false;
    }

    std::size_t Cursor = 4u;
    uint16_t ProtocolRev = 0u;
    uint8_t  RawCategory = 0u;
    uint8_t  Reserved    = 0u;
    uint32_t WorldRev    = 0u;
    uint32_t BodyLength  = 0u;
    uint32_t ExpectedCrc = 0u;
    if (!ReadLe16(PacketBytes, Cursor, ProtocolRev) ||
        !ReadByte(PacketBytes, Cursor, RawCategory) ||
        !ReadByte(PacketBytes, Cursor, Reserved) ||
        !ReadLe32(PacketBytes, Cursor, WorldRev) ||
        !ReadLe32(PacketBytes, Cursor, BodyLength) ||
        !ReadLe32(PacketBytes, Cursor, ExpectedCrc))
    {
        return false;
    }
    if (ProtocolRev != WireProtocolRevision) return false;
    if (WireEnvelopeByteCount + static_cast<std::size_t>(BodyLength) != PacketBytes.size()) return false;

    const std::span<const uint8_t> Body = PacketBytes.subspan(WireEnvelopeByteCount, BodyLength);
    if (ComputeCastagnoliCrc32c(Body) != ExpectedCrc)
    {
        return false; // Reject corrupted packet cleanly without mutating TargetDivision
    }

    OutSummary.Category              = static_cast<WirePacketCategory>(RawCategory);
    OutSummary.AuthoritativeRevision = WorldRev;
    std::size_t BodyCursor = 0u;

    if (OutSummary.Category == WirePacketCategory::GenesisManifest)
    {
        uint32_t RegionCount = 0u;
        if (!ReadLe32(Body, BodyCursor, RegionCount)) return false;

        TargetDivision.ClearAll();
        TargetDivision.ReserveCapacity(RegionCount);

        for (uint32_t Index = 0u; Index < RegionCount; ++Index)
        {
            RegionGenesisDescriptor Descriptor{};
            if (!ReadGenesisDescriptor(Body, BodyCursor, Descriptor)) return false;
            if (!TargetDivision.SynchronizeGenesisSlot(Descriptor)) return false;

            uint16_t EditCount = 0u;
            if (!ReadLe16(Body, BodyCursor, EditCount)) return false;
            for (uint16_t EditIndex = 0u; EditIndex < EditCount; ++EditIndex)
            {
                RegionSparseEdit Edit{};
                if (!ReadSparseEdit(Body, BodyCursor, Edit)) return false;
                if (!TargetDivision.ApplyAuthoritativeSparseEdit(Descriptor.Token, Edit)) return false;
                ++OutSummary.AppliedEditCount;
            }
            ++OutSummary.AppliedRegionCount;
        }
        TargetDivision.AdvanceWorldRevisionToAtLeast(WorldRev);
        return BodyCursor == Body.size();
    }

    if (OutSummary.Category == WirePacketCategory::IncrementalDelta)
    {
        uint16_t ChangedCount = 0u;
        uint16_t RemovedCount = 0u;
        if (!ReadLe16(Body, BodyCursor, ChangedCount) ||
            !ReadLe16(Body, BodyCursor, RemovedCount))
        {
            return false;
        }

        for (uint16_t Index = 0u; Index < ChangedCount; ++Index)
        {
            RegionToken Token{};
            uint32_t    RegionRev = 0u;
            uint32_t    Mask      = 0u;
            if (!ReadToken(Body, BodyCursor, Token) ||
                !ReadLe32(Body, BodyCursor, RegionRev) ||
                !ReadLe32(Body, BodyCursor, Mask))
            {
                return false;
            }
            if (!TargetDivision.AuthenticateToken(Token))
            {
                return false; // Reject stale generation or unknown slot
            }

            if (QueryMutationBit(Mask, FieldMutationMask::OriginChanged))
            {
                SectorCoordinate Origin{};
                if (!ReadOrigin(Body, BodyCursor, Origin)) return false;
                TargetDivision.RelocateRegionOrigin(Token, Origin);
            }
            if (QueryMutationBit(Mask, FieldMutationMask::EnvironmentChanged))
            {
                RegionEnvironmentProfile Env{};
                if (!ReadEnvironmentCompact(Body, BodyCursor, Env)) return false;
                TargetDivision.ReconfigureEnvironment(Token, Env);
            }
            if (QueryMutationBit(Mask, FieldMutationMask::HydrologyChanged))
            {
                RegionHydrologyProfile Hydro{};
                if (!ReadHydrologyCompact(Body, BodyCursor, Hydro)) return false;
                TargetDivision.ReconfigureHydrology(Token, Hydro);
            }
            if (QueryMutationBit(Mask, FieldMutationMask::ResidencyChanged))
            {
                uint8_t RawPhase = 0u;
                if (!ReadByte(Body, BodyCursor, RawPhase)) return false;
                TargetDivision.OverrideResidencyPhase(Token, static_cast<ResidencyPhase>(RawPhase));
            }
            if (QueryMutationBit(Mask, FieldMutationMask::SurfaceEditAdded))
            {
                uint16_t EditCount = 0u;
                if (!ReadLe16(Body, BodyCursor, EditCount)) return false;
                for (uint16_t EditIndex = 0u; EditIndex < EditCount; ++EditIndex)
                {
                    RegionSparseEdit Edit{};
                    if (!ReadSparseEdit(Body, BodyCursor, Edit)) return false;
                    TargetDivision.ApplyAuthoritativeSparseEdit(Token, Edit);
                    ++OutSummary.AppliedEditCount;
                }
            }
            ++OutSummary.AppliedRegionCount;
        }

        for (uint16_t Index = 0u; Index < RemovedCount; ++Index)
        {
            RegionToken RemovedToken{};
            if (!ReadToken(Body, BodyCursor, RemovedToken)) return false;
            if (TargetDivision.ReclaimRegionSlot(RemovedToken))
            {
                ++OutSummary.RemovedRegionCount;
            }
        }
        TargetDivision.AdvanceWorldRevisionToAtLeast(WorldRev);
        return BodyCursor == Body.size();
    }

    if (OutSummary.Category == WirePacketCategory::AlignmentDigest)
    {
        if (!ReadLe64(Body, BodyCursor, OutSummary.CarriedAlignmentDigest)) return false;
        return BodyCursor == Body.size();
    }

    if (OutSummary.Category == WirePacketCategory::ResyncDirective)
    {
        RegionGenesisDescriptor Descriptor{};
        if (!ReadGenesisDescriptor(Body, BodyCursor, Descriptor)) return false;
        if (!TargetDivision.SynchronizeGenesisSlot(Descriptor)) return false;

        uint16_t EditCount = 0u;
        if (!ReadLe16(Body, BodyCursor, EditCount)) return false;
        for (uint16_t EditIndex = 0u; EditIndex < EditCount; ++EditIndex)
        {
            RegionSparseEdit Edit{};
            if (!ReadSparseEdit(Body, BodyCursor, Edit)) return false;
            TargetDivision.ApplyAuthoritativeSparseEdit(Descriptor.Token, Edit);
            ++OutSummary.AppliedEditCount;
        }
        OutSummary.ResyncTargetToken  = Descriptor.Token;
        OutSummary.AppliedRegionCount = 1u;
        TargetDivision.AdvanceWorldRevisionToAtLeast(WorldRev);
        return BodyCursor == Body.size();
    }

    return false;
}

uint64_t EstimateNaiveFullWorldSnapshotBytes(
    const WorldPartitionDivision& Division,
    uint32_t                      HeightmapResolution) noexcept
{
    const uint64_t RegionCount = Division.QueryActiveRegionCount();
    const uint64_t SamplesPerRegion = static_cast<uint64_t>(HeightmapResolution) * static_cast<uint64_t>(HeightmapResolution);
    // Naive snapshot sends float32 height + float32 water per texel + 128 B region header
    const uint64_t BytesPerRegion = 128ull + SamplesPerRegion * 8ull;
    return RegionCount * BytesPerRegion;
}

} // namespace Frontier::WorldPartition
