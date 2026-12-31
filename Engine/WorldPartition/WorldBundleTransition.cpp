/*============================================================================================================================================
                                                        WORLDBUNDLETRANSITION.CPP
============================================================================================================================================*/
// 🧩 Atomic portal world swapping (1 Active + 1 Prefetch), deferred reclaim, shared asset retention & CRC32C transition replication

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/WorldBundleTransition.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace Frontier::WorldPartition
{

namespace
{

constexpr uint8_t  PortalWireMagic0       = 'F'; // [-] - Frontier signature
constexpr uint8_t  PortalWireMagic1       = 'P'; // [-] - Portal signature
constexpr uint8_t  PortalWireMagic2       = 'T'; // [-] - Transition signature
constexpr uint8_t  PortalWireMagic3       = '1'; // [-] - Revision 1
constexpr std::size_t PortalWireByteCount = 40u; // [B] - 8 B header + 28 B fields + 4 B CRC32C

void WriteLe32(std::vector<uint8_t>& Dest, uint32_t Dword)
{
    Dest.push_back(static_cast<uint8_t>(Dword & 0xFFu));
    Dest.push_back(static_cast<uint8_t>((Dword >> 8u) & 0xFFu));
    Dest.push_back(static_cast<uint8_t>((Dword >> 16u) & 0xFFu));
    Dest.push_back(static_cast<uint8_t>((Dword >> 24u) & 0xFFu));
}

[[nodiscard]] bool ExtractLe32(std::span<const uint8_t> Src, std::size_t& Cursor, uint32_t& OutDword) noexcept
{
    if (Cursor + 4u > Src.size()) return false;
    OutDword = static_cast<uint32_t>(Src[Cursor]) |
               (static_cast<uint32_t>(Src[Cursor + 1u]) << 8u) |
               (static_cast<uint32_t>(Src[Cursor + 2u]) << 16u) |
               (static_cast<uint32_t>(Src[Cursor + 3u]) << 24u);
    Cursor += 4u;
    return true;
}

void MixU32(uint64_t& Digest, uint32_t Word) noexcept
{
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Word), sizeof(Word));
}

void MixU64(uint64_t& Digest, uint64_t Qword) noexcept
{
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Qword), sizeof(Qword));
}

void MixMilli(uint64_t& Digest, float Quantity) noexcept
{
    const int32_t Quant = static_cast<int32_t>(std::lround(static_cast<double>(Quantity) * 1000.0));
    Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(&Quant), sizeof(Quant));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                              SHARED ASSET RETENTION
//------------------------------------------------------------------------------------------------------------------------

void SharedAssetRetentionTable::ResetAll() noexcept
{
    RetainedAssetHashes.clear();
    CacheHitCount       = 0u;
    CacheMissCount      = 0u;
    WorldOnlyPurgeCount = 0u;
}

//------------------------------------------------------------------------------------------------------------------------
//                                              PORTAL TRANSITION SEQUENCE
//------------------------------------------------------------------------------------------------------------------------

bool PortalTransitionSequence::RegisterBundleDescriptor(const WorldBundleDescriptor& Descriptor)
{
    if (Descriptor.WorldIdentifier == 0u || Directory.size() >= MaximumBundleCatalogSlots)
    {
        return false;
    }
    for (WorldBundleDescriptor& Existing : Directory)
    {
        if (Existing.WorldIdentifier == Descriptor.WorldIdentifier)
        {
            Existing = Descriptor;
            return true;
        }
    }
    Directory.push_back(Descriptor);
    return true;
}

const WorldBundleDescriptor* PortalTransitionSequence::ResolveBundleById(uint32_t WorldIdentifier) const noexcept
{
    for (const WorldBundleDescriptor& Entry : Directory)
    {
        if (Entry.WorldIdentifier == WorldIdentifier)
        {
            return &Entry;
        }
    }
    return nullptr;
}

bool PortalTransitionSequence::ActivateInitialWorld(uint32_t WorldIdentifier, SharedAssetRetentionTable& RetentionCache)
{
    const WorldBundleDescriptor* Target = ResolveBundleById(WorldIdentifier);
    if (Target == nullptr) return false;

    ActiveWorldPtr         = Target;
    PrefetchWorldPtr       = nullptr;
    RetiringWorldPtr       = nullptr;
    CurrentPhase           = TransitionPhase::IdleInActiveWorld;
    PeakResidentWorldCount = std::max(PeakResidentWorldCount, QueryResidentWorldCount());
    TouchSharedAssets(*Target, RetentionCache);
    return true;
}

bool PortalTransitionSequence::BeginPortalPrefetch(
    uint32_t                   TargetWorldId,
    uint32_t                   PortalOrdinal,
    SharedAssetRetentionTable& RetentionCache)
{
    (void)PortalOrdinal;
    const WorldBundleDescriptor* Target = ResolveBundleById(TargetWorldId);
    if (Target == nullptr || ActiveWorldPtr == nullptr || Target == ActiveWorldPtr)
    {
        return false;
    }
    if (CurrentPhase == TransitionPhase::DeferredReclaimPrevious)
    {
        return false; // Finish reclaiming World A before starting another prefetch (strict <= 2 budget)
    }

    PrefetchWorldPtr       = Target;
    CurrentPhase           = TransitionPhase::PrefetchingTarget;
    PeakResidentWorldCount = std::max(PeakResidentWorldCount, QueryResidentWorldCount());
    TouchSharedAssets(*Target, RetentionCache);
    return true;
}

bool PortalTransitionSequence::ExecuteAtomicSwap(uint32_t TargetWorldId, uint32_t PortalOrdinal)
{
    (void)PortalOrdinal;
    const WorldBundleDescriptor* Target = ResolveBundleById(TargetWorldId);
    if (Target == nullptr || ActiveWorldPtr == nullptr || Target == ActiveWorldPtr)
    {
        return false;
    }
    if (PrefetchWorldPtr != Target)
    {
        return false; // Prefetch target first so atomic swap hits 0 ms stall
    }

    // 📝 Atomic one-frame pointer swap — World B owns sky/sunset/clouds/particles/surfels instantly
    RetiringWorldPtr        = ActiveWorldPtr;
    ActiveWorldPtr          = PrefetchWorldPtr;
    PrefetchWorldPtr        = nullptr;
    RetireAfterTimelineTick = static_cast<uint64_t>(TransitionSequence) + 2ull;
    CurrentPhase            = TransitionPhase::DeferredReclaimPrevious;
    ++TransitionSequence;
    ++AuthoritativeRevision;
    PeakResidentWorldCount  = std::max(PeakResidentWorldCount, QueryResidentWorldCount());
    return true;
}

bool PortalTransitionSequence::CompleteDeferredReclaim(
    uint64_t                   CompletedTimelineTick,
    SharedAssetRetentionTable& RetentionCache) noexcept
{
    if (CurrentPhase != TransitionPhase::DeferredReclaimPrevious || RetiringWorldPtr == nullptr)
    {
        return false;
    }
    if (CompletedTimelineTick < RetireAfterTimelineTick)
    {
        return false; // GPU timeline not retired yet — never vkDeviceWaitIdle mid-frame
    }

    // 📝 Drop previous world's unique terrain/sky/clouds/particles/surfels; keep shared props in RetentionCache
    RetiringWorldPtr = nullptr;
    CurrentPhase     = TransitionPhase::IdleInActiveWorld;
    ++RetentionCache.WorldOnlyPurgeCount;
    return true;
}

bool PortalTransitionSequence::ApplyReplicatedDirective(
    const PortalTransitionDirective& Directive,
    SharedAssetRetentionTable&       RetentionCache)
{
    if (Directive.TransitionSequence < TransitionSequence)
    {
        return false; // Ignore stale out-of-order transition
    }

    if (Directive.Category == TransitionPacketCategory::PrefetchHint)
    {
        if (CurrentPhase == TransitionPhase::DeferredReclaimPrevious)
        {
            (void)CompleteDeferredReclaim(RetireAfterTimelineTick, RetentionCache);
        }
        return BeginPortalPrefetch(Directive.TargetWorldId, Directive.PortalOrdinal, RetentionCache);
    }

    if (Directive.Category == TransitionPacketCategory::SwapDirective)
    {
        if (PrefetchWorldPtr == nullptr || PrefetchWorldPtr->WorldIdentifier != Directive.TargetWorldId)
        {
            if (CurrentPhase == TransitionPhase::DeferredReclaimPrevious)
            {
                (void)CompleteDeferredReclaim(RetireAfterTimelineTick, RetentionCache);
            }
            if (!BeginPortalPrefetch(Directive.TargetWorldId, Directive.PortalOrdinal, RetentionCache))
            {
                return false;
            }
        }
        if (!ExecuteAtomicSwap(Directive.TargetWorldId, Directive.PortalOrdinal))
        {
            return false;
        }
        TransitionSequence    = Directive.TransitionSequence;
        AuthoritativeRevision = std::max(AuthoritativeRevision, Directive.WorldRevision);
        return true;
    }
    return false;
}

uint32_t PortalTransitionSequence::QueryResidentWorldCount() const noexcept
{
    uint32_t Count = 0u;
    if (ActiveWorldPtr != nullptr)   ++Count;
    if (PrefetchWorldPtr != nullptr) ++Count;
    if (RetiringWorldPtr != nullptr) ++Count;
    return Count;
}

uint64_t PortalTransitionSequence::ComputeActiveWorldDigest64() const noexcept
{
    uint64_t Digest = FnvOffsetBasis64;
    if (ActiveWorldPtr == nullptr)
    {
        return Digest;
    }
    const WorldBundleDescriptor& Bundle = *ActiveWorldPtr;
    MixU32(Digest, Bundle.WorldIdentifier);
    MixU32(Digest, Bundle.PresetOrdinal);
    MixU32(Digest, Bundle.GenerationSeed);
    MixU64(Digest, Bundle.ContentHash64);
    MixMilli(Digest, Bundle.Atmosphere.SunAzimuthDegrees);
    MixMilli(Digest, Bundle.Atmosphere.SunElevationDegrees);
    MixMilli(Digest, Bundle.Atmosphere.OceanCeilingMeters);
    MixU32(Digest, static_cast<uint32_t>(Bundle.Clouds.CloudsEnabled));
    MixMilli(Digest, Bundle.Clouds.CoverageFraction);
    MixU32(Digest, Bundle.ParticlesAudio.ParticlePresetOrdinal);
    MixU32(Digest, Bundle.ParticlesAudio.AudioAmbienceOrdinal);
    return Digest;
}

void PortalTransitionSequence::TouchSharedAssets(
    const WorldBundleDescriptor& Bundle,
    SharedAssetRetentionTable&   RetentionCache)
{
    for (uint32_t Index = 0u; Index < Bundle.SharedAssetCount && Index < MaximumBundleSharedAssets; ++Index)
    {
        const uint64_t AssetHash = Bundle.SharedAssetHashes[Index];
        const auto Found = std::find(
            RetentionCache.RetainedAssetHashes.begin(),
            RetentionCache.RetainedAssetHashes.end(),
            AssetHash);
        if (Found != RetentionCache.RetainedAssetHashes.end())
        {
            ++RetentionCache.CacheHitCount;
        }
        else
        {
            RetentionCache.RetainedAssetHashes.push_back(AssetHash);
            ++RetentionCache.CacheMissCount;
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                           WIRE ENCODER / DECODER
//------------------------------------------------------------------------------------------------------------------------

bool EncodePortalTransitionPacket(
    const PortalTransitionDirective& Directive,
    std::vector<uint8_t>&            OutPacketBytes)
{
    OutPacketBytes.clear();
    OutPacketBytes.reserve(PortalWireByteCount);

    OutPacketBytes.push_back(PortalWireMagic0);
    OutPacketBytes.push_back(PortalWireMagic1);
    OutPacketBytes.push_back(PortalWireMagic2);
    OutPacketBytes.push_back(PortalWireMagic3);
    OutPacketBytes.push_back(static_cast<uint8_t>(Directive.Category));
    OutPacketBytes.push_back(0u);
    OutPacketBytes.push_back(0u);
    OutPacketBytes.push_back(0u);

    WriteLe32(OutPacketBytes, Directive.TransitionSequence);
    WriteLe32(OutPacketBytes, Directive.SourceWorldId);
    WriteLe32(OutPacketBytes, Directive.TargetWorldId);
    WriteLe32(OutPacketBytes, Directive.TargetPresetOrdinal);
    WriteLe32(OutPacketBytes, Directive.TargetSeed);
    WriteLe32(OutPacketBytes, Directive.PortalOrdinal);
    WriteLe32(OutPacketBytes, Directive.WorldRevision);

    // CRC32C covers bytes [0..31] (32 bytes) -> appended as final 4 bytes = 36 bytes total
    const uint32_t Crc = ComputeCastagnoliCrc32c(std::span<const uint8_t>(OutPacketBytes.data(), OutPacketBytes.size()));
    WriteLe32(OutPacketBytes, Crc);
    return OutPacketBytes.size() == PortalWireByteCount;
}

bool DecodePortalTransitionPacket(
    std::span<const uint8_t>   PacketBytes,
    PortalTransitionDirective& OutDirective)
{
    OutDirective = PortalTransitionDirective{};
    if (PacketBytes.size() != PortalWireByteCount) return false;
    if (PacketBytes[0] != PortalWireMagic0 || PacketBytes[1] != PortalWireMagic1 ||
        PacketBytes[2] != PortalWireMagic2 || PacketBytes[3] != PortalWireMagic3)
    {
        return false;
    }

    const uint32_t ComputedCrc = ComputeCastagnoliCrc32c(PacketBytes.subspan(0u, 36u));
    std::size_t Cursor = 36u;
    uint32_t ExpectedCrc = 0u;
    if (!ExtractLe32(PacketBytes, Cursor, ExpectedCrc) || ComputedCrc != ExpectedCrc)
    {
        return false;
    }

    Cursor = 8u;
    OutDirective.Category = static_cast<TransitionPacketCategory>(PacketBytes[4]);
    return ExtractLe32(PacketBytes, Cursor, OutDirective.TransitionSequence) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.SourceWorldId) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.TargetWorldId) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.TargetPresetOrdinal) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.TargetSeed) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.PortalOrdinal) &&
           ExtractLe32(PacketBytes, Cursor, OutDirective.WorldRevision);
}

//------------------------------------------------------------------------------------------------------------------------
//                                           CANONICAL PORTAL LINEUP
//------------------------------------------------------------------------------------------------------------------------

std::vector<WorldBundleDescriptor> BuildCanonicalPortalWorldLineup()
{
    constexpr uint64_t SharedHeroVehicleHash = 0x1001A1B2C3D4E5F6ull; // Shared ControlVehicle .cwbvh8/.fslh
    constexpr uint64_t SharedWheelSetHash    = 0x2002A1B2C3D4E5F6ull; // Shared 4-wheel rig .cwbvh8/.fslh
    constexpr uint64_t SharedDriverHelmetHash= 0x3003A1B2C3D4E5F6ull; // Shared driver rig

    std::vector<WorldBundleDescriptor> Lineup{};

    // World 1: Lobby 1 — Cyclorama Studio (cool neutral overhead softbox, zero clouds, zero dust)
    WorldBundleDescriptor Lobby{};
    Lobby.WorldIdentifier       = 1u;
    Lobby.PresetOrdinal         = 0u;
    Lobby.GenerationSeed        = 1001u;
    Lobby.ContentHash64         = 0xAAAA000100010001ull;
    Lobby.Title                 = "Lobby 1 · Cyclorama Studio";
    Lobby.Atmosphere            = WorldAtmosphereBundle{ 0.0f, 75.0f, 2.2f, 8000.0f, 0.05f, { 0.20f, 0.22f, 0.25f }, { 0.32f, 0.34f, 0.36f }, 0.0f };
    Lobby.Clouds                = WorldCloudBundle{ 0u, { 0u, 0u, 0u }, 0.0f, 0.0f, 0.0f, 0.0f };
    Lobby.ParticlesAudio        = WorldParticleAudioBundle{ 0u, 0.0f, 1u, 0.25f };
    Lobby.SurfelWarmup          = WorldSurfelWarmupProfile{ 2u, 6u, 1u, 0u };
    Lobby.SharedAssetCount      = 3u;
    Lobby.SharedAssetHashes[0]  = SharedHeroVehicleHash;
    Lobby.SharedAssetHashes[1]  = SharedWheelSetHash;
    Lobby.SharedAssetHashes[2]  = SharedDriverHelmetHash;
    Lobby.ExitPortalOrdinal     = 1u;
    Lobby.ExitTargetWorldId     = 13u;
    Lineup.push_back(Lobby);

    // World 13: Match — Sand Dunes & Multi-Oasis Sunset (low golden sun, warm haze, blowing dust, cirrus deck)
    WorldBundleDescriptor Dunes{};
    Dunes.WorldIdentifier       = 13u;
    Dunes.PresetOrdinal         = 13u;
    Dunes.GenerationSeed        = 13042u;
    Dunes.ContentHash64         = 0xBBBB001300130013ull;
    Dunes.Title                 = "Match · Sand Dunes Sunset";
    Dunes.Atmosphere            = WorldAtmosphereBundle{ 168.0f, 12.0f, 6.4f, 7800.0f, 1.85f, { 0.26f, 0.24f, 0.48f }, { 0.96f, 0.56f, 0.42f }, 0.0f };
    Dunes.Clouds                = WorldCloudBundle{ 1u, { 0u, 0u, 0u }, 2400.0f, 380.0f, 0.22f, 18.0f };
    Dunes.ParticlesAudio        = WorldParticleAudioBundle{ 13u, 650.0f, 13u, 0.85f };
    Dunes.SurfelWarmup          = WorldSurfelWarmupProfile{ 2u, 6u, 1u, 0u };
    Dunes.SharedAssetCount      = 3u;
    Dunes.SharedAssetHashes[0]  = SharedHeroVehicleHash;
    Dunes.SharedAssetHashes[1]  = SharedWheelSetHash;
    Dunes.SharedAssetHashes[2]  = SharedDriverHelmetHash;
    Dunes.ExitPortalOrdinal     = 2u;
    Dunes.ExitTargetWorldId     = 101u;
    Lineup.push_back(Dunes);

    // World 101: Match — Level 1 Inverted Underwater Maze (overhead ocean ceiling, Snell window, caustic motes)
    WorldBundleDescriptor Maze{};
    Maze.WorldIdentifier        = 101u;
    Maze.PresetOrdinal          = 101u;
    Maze.GenerationSeed         = 10101u;
    Maze.ContentHash64          = 0xCCCC010101010101ull;
    Maze.Title                  = "Match · Inverted Underwater Maze";
    Maze.Atmosphere             = WorldAtmosphereBundle{ 52.0f, 58.0f, 4.8f, 6200.0f, 0.90f, { 0.04f, 0.22f, 0.36f }, { 0.14f, 0.48f, 0.58f }, 46.0f };
    Maze.Clouds                 = WorldCloudBundle{ 0u, { 0u, 0u, 0u }, 0.0f, 0.0f, 0.0f, 0.0f };
    Maze.ParticlesAudio         = WorldParticleAudioBundle{ 101u, 420.0f, 101u, 0.90f };
    Maze.SurfelWarmup           = WorldSurfelWarmupProfile{ 2u, 6u, 1u, 0u };
    Maze.SharedAssetCount       = 3u;
    Maze.SharedAssetHashes[0]   = SharedHeroVehicleHash;
    Maze.SharedAssetHashes[1]   = SharedWheelSetHash;
    Maze.SharedAssetHashes[2]   = SharedDriverHelmetHash;
    Maze.ExitPortalOrdinal      = 3u;
    Maze.ExitTargetWorldId      = 1u;
    Lineup.push_back(Maze);

    return Lineup;
}

} // namespace Frontier::WorldPartition
