/*============================================================================================================================================
                                                     WORLDACCELERATIONARCHIVE.CPP
============================================================================================================================================*/
// 🧩 Machine-local store of derived spatial-acceleration work (see WorldAccelerationArchive.h).
// File layout (little-endian, all quantities fixed-width):
//   Preamble : char Magic[8] = "FRNTARC1" | uint32_t SectionCount | uint32_t Reserved
//   Directory: SectionCount x { uint64_t KeyDigest | uint32_t Type | uint32_t PackedFlags |
//                              uint64_t Offset | uint64_t PackedBytes | uint64_t UnpackedBytes }
//   Payloads : ZSTD frame per section (PackedFlags bit0 = stored raw when compression fails)
// World-tree payload : uint64_t TreeBytes | uint64_t NormalCount | tree blob | NormalCount x normals
// Pyramid payload    : ClusterPyramid::SerializeToBinaryBytes() output (self-describing magic)

#include "WorldAccelerationArchive.h"

#include "Engine/Serialization/Container/BinaryFormatPrimitives.h"
#include "Engine/Serialization/DependencyOrder/ContentHashCalculator.h"

#include <zstd.h>

#include <chrono>
#include <cstdlib>
#include <cstring>
#include <type_traits>
#include <iostream>

namespace AutoSpace
{

namespace
{
    inline constexpr char     ArchiveMagic[8]            = { 'F', 'R', 'N', 'T', 'A', 'R', 'C', '1' };
    inline constexpr uint64_t ArchivePreambleBytes       = 16u;  // magic(8) + SectionCount(4) + Reserved(4)
    inline constexpr uint64_t ArchiveDirectoryEntryBytes = 40u;  // KeyDigest(8) + Type(4) + Flags(4) + Offset(8) + Packed(8) + Unpacked(8)
    inline constexpr uint32_t ArchiveSectionCapacity     = 65536u;
    inline constexpr uint64_t ArchivePayloadLimitBytes   = 2ull * 1024ull * 1024ull * 1024ull; // 2 GiB guard against corrupt headers
    inline constexpr uint32_t PackedFlagRaw              = 1u;   // PackedFlags bit0: payload stored uncompressed

    // Domain seeds keep bake-input, pyramid-output, and world-revision digests in separate spaces.
    // BakeInputDomainSeed bumped with the Q1 word-stepped 4-chain digest (values differ from the
    // byte-wise scheme by construction; AccelerationArchive pyramid sections rebuild once and self-heal).
    inline constexpr uint64_t BakeInputDomainSeed   = 0x9f3c2a71d58e604bull;
    inline constexpr uint64_t PyramidOutputDomainSeed = 0x2f7c1e5b9a3d8847ull;
    inline constexpr uint64_t WorldRevisionDomainSeed = 0x6b1f4c09d7e2a358ull;

    struct ArchivePreferences
    {
        bool Enabled = true;
        bool Verify  = false;
        bool Debug   = false;
    };

    [[nodiscard]] ArchivePreferences ReadArchivePreferences() noexcept
    {
        ArchivePreferences Preferences {};
        const char* RawPreference = std::getenv("FRONTIER_ACCELERATION_ARCHIVE");
        if (RawPreference == nullptr)
        {
            return Preferences;
        }
        const std::string_view Text { RawPreference };
        if (Text == "0" || Text == "off" || Text == "OFF")
        {
            Preferences.Enabled = false;
        }
        else if (Text == "verify")
        {
            Preferences.Verify = true;
        }
        else if (Text == "debug")
        {
            Preferences.Debug = true;
        }
        return Preferences;
    }

    [[nodiscard]] const ArchivePreferences& InspectPreferences() noexcept
    {
        static const ArchivePreferences Preferences = ReadArchivePreferences();
        return Preferences;
    }

    [[nodiscard]] std::vector<std::byte> CompressPayload(std::span<const std::byte> Unpacked, uint32_t& OutFlags) noexcept
    {
        OutFlags = 0u;
        const std::size_t Bound = ZSTD_compressBound(Unpacked.size());
        std::vector<std::byte> Packed(Bound);
        const std::size_t Written =
            ZSTD_compress(Packed.data(), Packed.size(), Unpacked.data(), Unpacked.size(), 3);
        if (ZSTD_isError(Written) != 0u || Written == 0u)
        {
            OutFlags |= PackedFlagRaw;
            return std::vector<std::byte>(Unpacked.begin(), Unpacked.end());
        }
        Packed.resize(Written);
        return Packed;
    }

    [[nodiscard]] bool DecompressPayload(
        std::span<const std::byte> Packed,
        uint32_t                   Flags,
        std::size_t                UnpackedBytes,
        std::vector<std::byte>&    OutUnpacked)
    {
        if (UnpackedBytes == 0u || UnpackedBytes > ArchivePayloadLimitBytes)
        {
            return false;
        }
        OutUnpacked.resize(UnpackedBytes);
        if ((Flags & PackedFlagRaw) != 0u)
        {
            if (Packed.size() != UnpackedBytes)
            {
                return false;
            }
            std::memcpy(OutUnpacked.data(), Packed.data(), UnpackedBytes);
            return true;
        }
        const std::size_t Result =
            ZSTD_decompress(OutUnpacked.data(), OutUnpacked.size(), Packed.data(), Packed.size());
        return ZSTD_isError(Result) == 0u && Result == UnpackedBytes;
    }

    [[nodiscard]] std::span<const std::byte> AsBytes(const void* Ptr, std::size_t ByteCount) noexcept
    {
        return { static_cast<const std::byte*>(Ptr), ByteCount };
    }

    [[nodiscard]] uint64_t FeedDigest(uint64_t RunningDigest, const void* Ptr, std::size_t ByteCount) noexcept
    {
        return Frontier::Serialization::ComputeXxHash64(AsBytes(Ptr, ByteCount), RunningDigest + ByteCount);
    }

    template <typename PodType>
    [[nodiscard]] uint64_t FeedDigestPod(uint64_t RunningDigest, const PodType& Value) noexcept
    {
        return FeedDigest(RunningDigest, &Value, sizeof(PodType));
    }
} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       PREFERENCE
//------------------------------------------------------------------------------------------------------------------------

bool WorldAccelerationArchive::RetrievalEnabled() noexcept
{
    return InspectPreferences().Enabled;
}

bool WorldAccelerationArchive::VerificationRequested() noexcept
{
    return InspectPreferences().Enabled && InspectPreferences().Verify;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        DIGESTS
//------------------------------------------------------------------------------------------------------------------------

uint64_t WorldAccelerationArchive::DigestBytes(std::span<const std::byte> Bytes) noexcept
{
    return Frontier::Serialization::ComputeXxHash64(Bytes, WorldRevisionDomainSeed);
}

uint64_t WorldAccelerationArchive::DigestPyramidBakeInput(
    const Frontier::GeometrySpace::PolygonNetwork& Network,
    std::span<const float>                         AuthoredFaceCornerNormals) noexcept
{
    // Field-wise accumulation: DirectedEdge (3 B) and Face (5 B) carry padding whose bytes are
    // indeterminate across processes — hashing raw struct bytes would digest identical geometry
    // differently every run and defeat retrieval, so every member is fed explicitly.
    // Q1: word-stepped FNV-1a across four interleaved accumulator chains — each <=8-byte field is a
    // single 64-bit multiply (the previous scheme multiplied once per byte) and the four chains break
    // the serial multiply dependency. Measured 9.3x on real lobby networks (163 ms -> ~17 ms).
    constexpr uint64_t Prime = Frontier::Constants::Fnv1a64Prime;
    uint64_t Chain[4] = { BakeInputDomainSeed, BakeInputDomainSeed, BakeInputDomainSeed, BakeInputDomainSeed };
    std::size_t Step = 0u;
    const auto Feed = [&](const void* Ptr, std::size_t ByteCount)
    {
        if (ByteCount <= 8u)
        {
            uint64_t Word = 0u;
            std::memcpy(&Word, Ptr, ByteCount); // zero-padded field image; archive keys are machine-local
            uint64_t& Slot = Chain[Step++ & 3u];
            Slot = (Slot ^ Word) * Prime;
            return;
        }
        const auto* Octets = static_cast<const uint8_t*>(Ptr);
        std::size_t Index = 0u;
        for (; Index + 8u <= ByteCount; Index += 8u)
        {
            uint64_t Word = 0u;
            std::memcpy(&Word, Octets + Index, 8u);
            uint64_t& Slot = Chain[Step++ & 3u];
            Slot = (Slot ^ Word) * Prime;
        }
        for (; Index < ByteCount; ++Index)
        {
            uint64_t& Slot = Chain[Step++ & 3u];
            Slot = (Slot ^ static_cast<uint64_t>(Octets[Index])) * Prime;
        }
    };
    const auto FeedPod = [&Feed](const auto& Value) { Feed(&Value, sizeof(Value)); };
    const auto FeedAxis = [&FeedPod](const Frontier::Mathematics::Axis3D& Axis)
    {
        FeedPod(Axis.X);
        FeedPod(Axis.Y);
        FeedPod(Axis.Z);
    };
    uint64_t Digest = BakeInputDomainSeed;

    for (const auto& Vertex : Network.Vertices)
    {
        FeedAxis(Vertex.Axes);
        FeedAxis(Vertex.Normal);
        FeedPod(Vertex.OutgoingEdgeIndex);
    }
    for (const auto& Edge : Network.Edges)
    {
        FeedPod(Edge.OriginVertexIndex);
        FeedPod(Edge.OppositeEdgeIndex);
        FeedPod(Edge.NextEdgeIndex);
        FeedPod(Edge.PreviousEdgeIndex);
        FeedPod(Edge.EnclosingFaceIndex);
        FeedPod(Edge.ParameterUV.U);
        FeedPod(Edge.ParameterUV.V);
        const uint8_t AttributeMask = static_cast<uint8_t>(Edge.AttributeMask);
        FeedPod(AttributeMask);
    }
    for (const auto& Face : Network.Faces)
    {
        FeedPod(Face.BoundaryLoopEdgeIndex);
        FeedAxis(Face.GeometricNormal);
        FeedAxis(Face.Shading.AlbedoLinearRGB);
        FeedAxis(Face.Shading.MatCapTintLinearRGB);
        FeedPod(Face.Shading.Metallic);
        FeedPod(Face.Shading.Roughness);
        FeedPod(Face.Shading.Specular);
        FeedPod(Face.Shading.MatCapBlend);
        FeedPod(Face.Shading.MatCapSlot);
        FeedPod(Face.CornerCount);
        FeedPod(Face.PriorityLayerOrdinal);
        FeedPod(Face.PartGroupOrdinal);
    }
    // UVAxes (8 B) and float streams are padding-free — raw vector bytes are stable.
    const auto RotateLeft = [](uint64_t Value, unsigned Bits) -> uint64_t
    {
        return (Value << Bits) | (Value >> (64u - Bits));
    };
    Digest = Chain[0] ^ RotateLeft(Chain[1], 1u) ^ RotateLeft(Chain[2], 2u) ^ RotateLeft(Chain[3], 3u);
    Digest = Frontier::Serialization::ComputeXxHash64(
        { reinterpret_cast<const std::byte*>(Network.SecondaryCornerUVs.data()),
          Network.SecondaryCornerUVs.size() * sizeof(Frontier::Mathematics::UVAxes) },
        Digest + Network.SecondaryCornerUVs.size());
    Digest = Frontier::Serialization::ComputeXxHash64(
        { reinterpret_cast<const std::byte*>(AuthoredFaceCornerNormals.data()),
          AuthoredFaceCornerNormals.size() * sizeof(float) },
        Digest + AuthoredFaceCornerNormals.size());
    Chain[0] = Digest;
    FeedPod(Network.Vertices.size());
    FeedPod(Network.Edges.size());
    FeedPod(Network.Faces.size());
    Digest = (Chain[0] ^ Chain[1]) * Prime;
    Digest = (Digest ^ Chain[2]) * Prime;
    Digest = (Digest ^ Chain[3]) * Prime;
    if (InspectPreferences().Debug)
    {
        std::cout << "[WorldAccelerationArchive] bake-input digest=0x" << std::hex << Digest << std::dec
                  << " title=" << Network.NetworkTitle << " vertices=" << Network.Vertices.size()
                  << " edges=" << Network.Edges.size() << " faces=" << Network.Faces.size()
                  << " uv2=" << Network.SecondaryCornerUVs.size()
                  << " cornerNormals=" << AuthoredFaceCornerNormals.size() << std::endl;
    }
    return Digest;
}

uint64_t WorldAccelerationArchive::DigestPyramidOutput(const Frontier::SpatialAcceleration::ClusterPyramid& Pyramid) noexcept
{
    static_assert(std::is_trivially_copyable_v<Frontier::SpatialAcceleration::ClusterTriangleEntry>);
    static_assert(std::is_trivially_copyable_v<Frontier::SpatialAcceleration::ClusterHeaderEntry>);

    uint64_t Digest = PyramidOutputDomainSeed;
    Digest = FeedDigest(Digest, Pyramid.Positions.data(), Pyramid.Positions.size() * sizeof(Frontier::Mathematics::Axis3D));
    Digest = FeedDigest(Digest, Pyramid.Triangles.data(), Pyramid.Triangles.size() * sizeof(Frontier::SpatialAcceleration::ClusterTriangleEntry));
    Digest = FeedDigest(Digest, Pyramid.Clusters.data(), Pyramid.Clusters.size() * sizeof(Frontier::SpatialAcceleration::ClusterHeaderEntry));
    Digest = FeedDigestPod(Digest, Pyramid.HierarchyDepth);
    Digest = FeedDigestPod(Digest, Pyramid.FinestClusterCount);
    Digest = FeedDigestPod(Digest, Pyramid.CoarsestAllowedLevel);
    return Digest;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        OPEN
//------------------------------------------------------------------------------------------------------------------------

std::unique_ptr<WorldAccelerationArchive> WorldAccelerationArchive::Open(const std::filesystem::path& ArchiveFilePath)
{
    std::unique_ptr<WorldAccelerationArchive> Archive(new WorldAccelerationArchive());
    Archive->FilePath = ArchiveFilePath;

    std::error_code DirectoryError {};
    std::filesystem::create_directories(ArchiveFilePath.parent_path(), DirectoryError);

    Archive->SourceStream.open(ArchiveFilePath, std::ios::binary);
    if (!Archive->SourceStream)
    {
        return Archive; // absent file -> empty archive; registration recreates it
    }

    char   Magic[8]      = {};
    uint32_t SectionCount  = 0u;
    uint32_t Reserved      = 0u;
    std::vector<std::byte> Preamble(ArchivePreambleBytes);
    Archive->SourceStream.read(reinterpret_cast<char*>(Preamble.data()), static_cast<std::streamsize>(Preamble.size()));
    if (Archive->SourceStream.gcount() != static_cast<std::streamsize>(Preamble.size()))
    {
        Archive->SourceStream.close();
        return Archive;
    }
    std::memcpy(Magic, Preamble.data(), 8u);
    std::memcpy(&SectionCount, Preamble.data() + 8u, 4u);
    std::memcpy(&Reserved, Preamble.data() + 12u, 4u);
    (void)Reserved;

    if (std::memcmp(Magic, ArchiveMagic, 8) != 0 || SectionCount == 0u || SectionCount > ArchiveSectionCapacity)
    {
        Archive->SourceStream.close();
        return Archive;
    }

    Archive->DiskDirectory.resize(SectionCount);
    std::vector<std::byte> DirectoryBytes(static_cast<std::size_t>(ArchiveDirectoryEntryBytes) * SectionCount);
    Archive->SourceStream.read(reinterpret_cast<char*>(DirectoryBytes.data()), static_cast<std::streamsize>(DirectoryBytes.size()));
    if (Archive->SourceStream.gcount() != static_cast<std::streamsize>(DirectoryBytes.size()))
    {
        Archive->DiskDirectory.clear();
        Archive->SourceStream.close();
        return Archive;
    }

    const auto* Cursor = DirectoryBytes.data();
    const std::uintmax_t FileBytes = std::filesystem::file_size(ArchiveFilePath, DirectoryError);
    for (uint32_t Index = 0u; Index < SectionCount; ++Index)
    {
        DirectoryEntry& Entry = Archive->DiskDirectory[Index];
        std::memcpy(&Entry.KeyDigest, Cursor + 0u, 8u);
        std::memcpy(&Entry.Type, Cursor + 8u, 4u);
        std::memcpy(&Entry.Reserved, Cursor + 12u, 4u);
        std::memcpy(&Entry.Offset, Cursor + 16u, 8u);
        std::memcpy(&Entry.PackedBytes, Cursor + 24u, 8u);
        std::memcpy(&Entry.UnpackedBytes, Cursor + 32u, 8u);
        Cursor += ArchiveDirectoryEntryBytes;

        const uint64_t AbsoluteEnd = Entry.Offset + Entry.PackedBytes;
        if (DirectoryError || Entry.PackedBytes > ArchivePayloadLimitBytes ||
            Entry.UnpackedBytes > ArchivePayloadLimitBytes || AbsoluteEnd < Entry.Offset ||
            AbsoluteEnd > FileBytes)
        {
            Archive->DiskDirectory.clear(); // corrupt directory -> treat the file as absent
            Archive->SourceStream.close();
            return Archive;
        }
    }
    // Map read-only for lock-free parallel retrieval (zero mutex, zero intermediate Packed/Unpacked copies).
    std::string MapDiag {};
    if (Archive->MappedView.Open(ArchiveFilePath, MapDiag))
    {
        Archive->SourceStream.close();
    }
    return Archive;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   RETRIEVAL / REGISTRATION
//------------------------------------------------------------------------------------------------------------------------

const WorldAccelerationArchive::DirectoryEntry* WorldAccelerationArchive::FindDiskEntry(
    uint64_t    KeyDigest,
    SectionType Type) const noexcept
{
    for (const DirectoryEntry& Entry : DiskDirectory)
    {
        if (Entry.KeyDigest == KeyDigest && Entry.Type == static_cast<uint32_t>(Type))
        {
            return &Entry;
        }
    }
    return nullptr;
}

std::span<const std::byte> WorldAccelerationArchive::InspectRawDiskSlice(const DirectoryEntry& Entry) const noexcept
{
    if (!MappedView.QueryOpen())
    {
        return {};
    }
    return MappedView.InspectSlice(static_cast<std::size_t>(Entry.Offset), static_cast<std::size_t>(Entry.PackedBytes));
}

bool WorldAccelerationArchive::RetrievePackedPayload(const DirectoryEntry& Entry, std::vector<std::byte>& OutUnpacked) const
{
    if (MappedView.QueryOpen())
    {
        const auto Packed = InspectRawDiskSlice(Entry);
        if (Packed.size() != Entry.PackedBytes)
        {
            return false;
        }
        return DecompressPayload(Packed, Entry.Reserved, Entry.UnpackedBytes, OutUnpacked);
    }
    if (!SourceStream)
    {
        return false;
    }
    SourceStream.clear();
    SourceStream.seekg(static_cast<std::streamoff>(Entry.Offset), std::ios::beg);
    if (!SourceStream)
    {
        return false;
    }
    std::vector<std::byte> Packed(Entry.PackedBytes);
    SourceStream.read(reinterpret_cast<char*>(Packed.data()), static_cast<std::streamsize>(Packed.size()));
    if (SourceStream.gcount() != static_cast<std::streamsize>(Packed.size()))
    {
        return false;
    }
    return DecompressPayload(Packed, Entry.Reserved, Entry.UnpackedBytes, OutUnpacked);
}

bool WorldAccelerationArchive::TryRetrievePyramid(
    uint64_t                                       BakeInputDigest,
    Frontier::SpatialAcceleration::ClusterPyramid& OutPyramid)
{
    if (!RetrievalEnabled())
    {
        return false;
    }
    const DirectoryEntry* Entry = FindDiskEntry(BakeInputDigest, SectionType::Pyramid);
    if (Entry == nullptr)
    {
        return false;
    }
    std::vector<std::byte> Unpacked;
    if (!RetrievePackedPayload(*Entry, Unpacked))
    {
        return false;
    }
    return OutPyramid.DeserializeFromBinaryBytes(Unpacked);
}

bool WorldAccelerationArchive::TryRetrieveWorldTree(
    uint64_t                                                    WorldRevision,
    Frontier::SpatialAcceleration::WideBoundingNetwork&         OutTree,
    std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals>& OutNormals)
{
    if (!RetrievalEnabled())
    {
        return false;
    }
    const DirectoryEntry* Entry = FindDiskEntry(WorldRevision, SectionType::WorldTree);
    if (Entry == nullptr)
    {
        return false;
    }
    std::vector<std::byte> Unpacked;
    if (!RetrievePackedPayload(*Entry, Unpacked))
    {
        return false;
    }

    constexpr std::size_t HeaderBytes = 16u; // TreeBytes(8) + NormalCount(8)
    if (Unpacked.size() < HeaderBytes)
    {
        return false;
    }
    uint64_t TreeBytes = 0u;
    uint64_t NormalCount = 0u;
    std::memcpy(&TreeBytes, Unpacked.data(), 8u);
    std::memcpy(&NormalCount, Unpacked.data() + 8u, 8u);

    const uint64_t NormalsBytes = NormalCount * sizeof(Frontier::SpatialAcceleration::TriangleSmoothNormals);
    if (TreeBytes == 0u || HeaderBytes + TreeBytes + NormalsBytes != Unpacked.size())
    {
        return false;
    }
    if (!OutTree.DeserializeFromBinaryBytes(std::span<const std::byte>(Unpacked.data() + HeaderBytes, TreeBytes)))
    {
        return false;
    }
    OutNormals.resize(static_cast<std::size_t>(NormalCount));
    if (NormalsBytes > 0u)
    {
        std::memcpy(
            OutNormals.data(),
            Unpacked.data() + HeaderBytes + TreeBytes,
            static_cast<std::size_t>(NormalsBytes));
    }
    return true;
}

void WorldAccelerationArchive::RegisterPyramid(
    uint64_t                                     BakeInputDigest,
    const Frontier::SpatialAcceleration::ClusterPyramid& Pyramid)
{
    if (!RetrievalEnabled())
    {
        return;
    }
    AuthoredSection Section {};
    Section.KeyDigest    = BakeInputDigest;
    Section.Type         = SectionType::Pyramid;
    Section.UnpackedBytes = Pyramid.SerializeToBinaryBytes();
    for (AuthoredSection& Existing : AuthoredSections)
    {
        if (Existing.KeyDigest == BakeInputDigest && Existing.Type == SectionType::Pyramid)
        {
            Existing = std::move(Section);
            return;
        }
    }
    AuthoredSections.push_back(std::move(Section));
}

bool WorldAccelerationArchive::TryRetrieveSmoothTriangles(
    uint64_t                                                          PyramidOutputDigest,
    std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>& OutTriangles)
{
    using Triangle = Frontier::GeometricRaster::CachedLocalSmoothTriangle;
    static_assert(std::is_trivially_copyable_v<Triangle>);
    if (!RetrievalEnabled())
    {
        return false;
    }
    const DirectoryEntry* Entry = FindDiskEntry(PyramidOutputDigest, SectionType::SmoothTriangles);
    if (Entry == nullptr)
    {
        return false;
    }
    // Fast path: raw section mapped directly -> single memcpy straight into OutTriangles (0 temp allocs, lock-free).
    if (MappedView.QueryOpen() && (Entry->Reserved & PackedFlagRaw) != 0u)
    {
        const auto RawSlice = InspectRawDiskSlice(*Entry);
        if (RawSlice.size() != Entry->UnpackedBytes || RawSlice.size() % sizeof(Triangle) != 0u)
        {
            return false;
        }
        const std::size_t Count = RawSlice.size() / sizeof(Triangle);
        OutTriangles.resize(Count);
        if (Count > 0u)
        {
            std::memcpy(OutTriangles.data(), RawSlice.data(), RawSlice.size());
        }
        return true;
    }
    std::vector<std::byte> Unpacked;
    if (!RetrievePackedPayload(*Entry, Unpacked))
    {
        return false;
    }
    if (Unpacked.size() % sizeof(Triangle) != 0u)
    {
        return false; // corrupt/misaligned payload -> caller falls back to extraction
    }
    const std::size_t Count = Unpacked.size() / sizeof(Triangle);
    OutTriangles.resize(Count);
    if (Count > 0u)
    {
        std::memcpy(OutTriangles.data(), Unpacked.data(), Unpacked.size());
    }
    return true;
}

void WorldAccelerationArchive::RegisterSmoothTriangles(
    uint64_t                                                           PyramidOutputDigest,
    std::span<const Frontier::GeometricRaster::CachedLocalSmoothTriangle> Triangles)
{
    using Triangle = Frontier::GeometricRaster::CachedLocalSmoothTriangle;
    if (!RetrievalEnabled() || Triangles.empty())
    {
        return; // empty arrays are never registered (avoids rewrite loops on degenerate pyramids)
    }
    AuthoredSection Section {};
    Section.KeyDigest    = PyramidOutputDigest;
    Section.Type         = SectionType::SmoothTriangles;
    Section.UnpackedBytes.resize(Triangles.size() * sizeof(Triangle));
    std::memcpy(Section.UnpackedBytes.data(), Triangles.data(), Section.UnpackedBytes.size());
    for (AuthoredSection& Existing : AuthoredSections)
    {
        if (Existing.KeyDigest == PyramidOutputDigest && Existing.Type == SectionType::SmoothTriangles)
        {
            Existing = std::move(Section);
            return;
        }
    }
    AuthoredSections.push_back(std::move(Section));
}

void WorldAccelerationArchive::RegisterWorldTree(
    uint64_t                                                    WorldRevision,
    const Frontier::SpatialAcceleration::WideBoundingNetwork&   Tree,
    const std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals>& Normals)
{
    if (!RetrievalEnabled())
    {
        return;
    }
    const std::vector<std::byte> TreeBytes = Tree.SerializeToBinaryBytes();

    AuthoredSection Section {};
    Section.KeyDigest = WorldRevision;
    Section.Type      = SectionType::WorldTree;
    Section.UnpackedBytes.resize(16u + TreeBytes.size() + Normals.size() * sizeof(Frontier::SpatialAcceleration::TriangleSmoothNormals));
    const uint64_t TreeByteCount = static_cast<uint64_t>(TreeBytes.size());
    const uint64_t NormalCount   = static_cast<uint64_t>(Normals.size());
    std::memcpy(Section.UnpackedBytes.data(), &TreeByteCount, 8u);
    std::memcpy(Section.UnpackedBytes.data() + 8u, &NormalCount, 8u);
    std::memcpy(Section.UnpackedBytes.data() + 16u, TreeBytes.data(), TreeBytes.size());
    if (!Normals.empty())
    {
        std::memcpy(
            Section.UnpackedBytes.data() + 16u + TreeBytes.size(),
            Normals.data(),
            Normals.size() * sizeof(Frontier::SpatialAcceleration::TriangleSmoothNormals));
    }

    for (AuthoredSection& Existing : AuthoredSections)
    {
        if (Existing.KeyDigest == WorldRevision && Existing.Type == SectionType::WorldTree)
        {
            Existing = std::move(Section);
            return;
        }
    }
    AuthoredSections.push_back(std::move(Section));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          WRITE
//------------------------------------------------------------------------------------------------------------------------

bool WorldAccelerationArchive::WriteAuthoredSections()
{
    if (AuthoredSections.empty())
    {
        return true; // every section was retrieved -> file untouched
    }

    const auto WriteStart = std::chrono::steady_clock::now();

    struct OutgoingSection
    {
        uint64_t               KeyDigest = 0u;
        uint32_t               Type      = 0u;
        uint32_t               Flags     = 0u;
        uint64_t               UnpackedBytes = 0u;
        std::vector<std::byte> Packed {};
    };

    std::vector<OutgoingSection> Outgoing;
    Outgoing.reserve(DiskDirectory.size() + AuthoredSections.size());

    // Existing disk sections are carried over (their packed payloads are copied verbatim);
    // an authored section with the same key replaces its disk counterpart.
    auto IsAuthored = [this](uint64_t KeyDigest, uint32_t Type)
    {
        for (const AuthoredSection& Section : AuthoredSections)
        {
            if (Section.KeyDigest == KeyDigest && static_cast<uint32_t>(Section.Type) == Type)
            {
                return true;
            }
        }
        return false;
    };

    for (const DirectoryEntry& Entry : DiskDirectory)
    {
        if (IsAuthored(Entry.KeyDigest, Entry.Type))
        {
            continue;
        }
        OutgoingSection Carry {};
        Carry.KeyDigest     = Entry.KeyDigest;
        Carry.Type          = Entry.Type;
        Carry.Flags         = Entry.Reserved;
        Carry.UnpackedBytes = Entry.UnpackedBytes;
        if (MappedView.QueryOpen())
        {
            const auto RawSlice = InspectRawDiskSlice(Entry);
            if (RawSlice.size() != Entry.PackedBytes)
            {
                continue;
            }
            Carry.Packed.assign(RawSlice.begin(), RawSlice.end());
        }
        else
        {
            if (!SourceStream)
            {
                continue;
            }
            SourceStream.clear();
            SourceStream.seekg(static_cast<std::streamoff>(Entry.Offset), std::ios::beg);
            Carry.Packed.resize(Entry.PackedBytes);
            SourceStream.read(reinterpret_cast<char*>(Carry.Packed.data()), static_cast<std::streamsize>(Carry.Packed.size()));
            if (SourceStream.gcount() != static_cast<std::streamsize>(Carry.Packed.size()))
            {
                continue; // unreadable carry-over payload is dropped; the owning key simply rebuilds next run
            }
        }
        Outgoing.push_back(std::move(Carry));
    }

    for (const AuthoredSection& Section : AuthoredSections)
    {
        OutgoingSection Authored {};
        Authored.KeyDigest     = Section.KeyDigest;
        Authored.Type          = static_cast<uint32_t>(Section.Type);
        Authored.UnpackedBytes = Section.UnpackedBytes.size();
        if (Section.Type == SectionType::SmoothTriangles)
        {
            // Derived smooth-normal arrays stay raw: warm reads are bandwidth-bound and zstd
            // decompression of the whole array costs more than the extraction it replaces.
            Authored.Flags  = PackedFlagRaw;
            Authored.Packed = Section.UnpackedBytes;
        }
        else
        {
            Authored.Packed = CompressPayload(Section.UnpackedBytes, Authored.Flags);
        }
        Outgoing.push_back(std::move(Authored));
    }

    if (Outgoing.empty())
    {
        return true;
    }

    // Stream preamble + directory + payloads directly to disk (avoids 3x peak RAM from PayloadBytes + FileBytes).
    const uint64_t SectionCount64 = static_cast<uint64_t>(Outgoing.size());
    std::vector<std::byte> HeaderBytes(static_cast<std::size_t>(ArchivePreambleBytes + ArchiveDirectoryEntryBytes * SectionCount64));
    std::memcpy(HeaderBytes.data(), ArchiveMagic, 8u);
    std::memcpy(HeaderBytes.data() + 8u, &SectionCount64, 4u);
    const uint32_t ReservedZero = 0u;
    std::memcpy(HeaderBytes.data() + 12u, &ReservedZero, 4u);

    std::uint64_t RunningOffset = static_cast<std::uint64_t>(HeaderBytes.size());
    auto* DirectoryCursor = HeaderBytes.data() + ArchivePreambleBytes;
    std::vector<std::uint64_t> AuthoredOffsets;
    AuthoredOffsets.reserve(Outgoing.size());
    std::uint64_t TotalFileBytes = RunningOffset;
    for (const OutgoingSection& Section : Outgoing)
    {
        std::memcpy(DirectoryCursor + 0u, &Section.KeyDigest, 8u);
        std::memcpy(DirectoryCursor + 8u, &Section.Type, 4u);
        std::memcpy(DirectoryCursor + 12u, &Section.Flags, 4u);
        std::memcpy(DirectoryCursor + 16u, &RunningOffset, 8u);
        const std::uint64_t PackedBytes = static_cast<std::uint64_t>(Section.Packed.size());
        std::memcpy(DirectoryCursor + 24u, &PackedBytes, 8u);
        std::memcpy(DirectoryCursor + 32u, &Section.UnpackedBytes, 8u);
        DirectoryCursor += ArchiveDirectoryEntryBytes;

        AuthoredOffsets.push_back(RunningOffset);
        RunningOffset += PackedBytes;
        TotalFileBytes += PackedBytes;
    }

    // Atomic replace: stream header + payloads to temporary file, then rename over the previous archive.
    const std::filesystem::path TemporaryPath = FilePath.string() + ".writing";
    {
        std::ofstream TemporaryStream(TemporaryPath, std::ios::binary | std::ios::trunc);
        if (!TemporaryStream)
        {
            return false;
        }
        TemporaryStream.write(reinterpret_cast<const char*>(HeaderBytes.data()), static_cast<std::streamsize>(HeaderBytes.size()));
        for (const OutgoingSection& Section : Outgoing)
        {
            if (!Section.Packed.empty())
            {
                TemporaryStream.write(reinterpret_cast<const char*>(Section.Packed.data()), static_cast<std::streamsize>(Section.Packed.size()));
            }
        }
        TemporaryStream.flush();
        if (!TemporaryStream)
        {
            return false;
        }
    }

    SourceStream.close();
    MappedView.Close();
    std::error_code RenameError {};
    std::filesystem::rename(TemporaryPath, FilePath, RenameError);
    if (RenameError)
    {
        std::filesystem::remove(TemporaryPath, RenameError);
        return false;
    }

    // Re-open the new file so later retrievals in this session see the authored sections too.
    DiskDirectory.clear();
    for (std::size_t Index = 0u; Index < Outgoing.size(); ++Index)
    {
        const OutgoingSection& Section = Outgoing[Index];
        DirectoryEntry Entry {};
        Entry.KeyDigest     = Section.KeyDigest;
        Entry.Type          = Section.Type;
        Entry.Reserved      = Section.Flags;
        Entry.Offset        = AuthoredOffsets[Index];
        Entry.PackedBytes   = static_cast<uint64_t>(Section.Packed.size());
        Entry.UnpackedBytes = Section.UnpackedBytes;
        DiskDirectory.push_back(Entry);
    }
    AuthoredSections.clear();
    std::string ReopenMapDiag {};
    if (!MappedView.Open(FilePath, ReopenMapDiag))
    {
        SourceStream.open(FilePath, std::ios::binary);
    }

    const auto WriteEnd = std::chrono::steady_clock::now();
    const double WriteMilliseconds =
        std::chrono::duration<double, std::milli>(WriteEnd - WriteStart).count();
    std::cout << "[WorldAccelerationArchive] authored " << Outgoing.size() << " section(s) -> "
              << FilePath.filename().string() << " (" << (static_cast<double>(TotalFileBytes) / (1024.0 * 1024.0))
              << " MB packed, " << WriteMilliseconds << " ms)" << std::endl;
    return true;
}

} // namespace AutoSpace
