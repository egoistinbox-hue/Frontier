/*============================================================================================================================================
                                                        WORLDACCELERATIONARCHIVE.H
============================================================================================================================================*/
// 🧩 Machine-local store of derived spatial-acceleration work for one lobby: baked cluster pyramids
// (content-addressed by their bake input digest) and the finalized world ray tree (keyed by a world
// revision digest over the exact primitives it was built from).
//
// Files live under Projects/AutoSpace/AccelerationArchive/ and are gitignored — they are derived,
// per-machine artifacts, never repository content. Every retrieval is validated against the digest
// the caller passes: a stale, foreign, or truncated file can never satisfy a lookup, and any miss
// transparently rebuilds from source and rewrites the file. Retrieval can be disabled or verified
// at runtime with FRONTIER_ACCELERATION_ARCHIVE = off | verify (default: enabled).

#pragma once

#include "Engine/GeometricRaster/GlobalIllumination/CachedLocalSmoothTriangle.h"
#include "Engine/GeometrySpace/Network/PolygonNetwork.h"
#include "Engine/Serialization/Container/MemoryMappedFileView.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"
#include "Engine/SpatialAcceleration/WideBoundingNetwork.h"

#include <cstdint>
#include <filesystem>
#include <fstream>
#include <memory>
#include <span>
#include <vector>

namespace AutoSpace
{

class WorldAccelerationArchive
{
public:
    // Opens the lobby archive file when present (directory parsed, payloads read on demand);
    // returns a usable object even when the file is absent or unreadable — it then starts empty
    // and any registered section recreates the file on WriteAuthoredSections().
    [[nodiscard]] static std::unique_ptr<WorldAccelerationArchive> Open(const std::filesystem::path& ArchiveFilePath);

    // Runtime preference (read once per process): FRONTIER_ACCELERATION_ARCHIVE
    //   unset / any other value -> retrieval enabled
    //   "off" / "0"             -> retrieval disabled (rebuild every time, no file I/O)
    //   "verify"                -> retrieval enabled + every hit is rebuilt alongside and byte-compared
    [[nodiscard]] static bool RetrievalEnabled() noexcept;
    [[nodiscard]] static bool VerificationRequested() noexcept;

    // FNV-1a64 over raw bytes (word-stepped; shares the constants with HashStableId64).
    [[nodiscard]] static uint64_t DigestBytes(std::span<const std::byte> Bytes) noexcept;

    // Digest over exactly what ClusterPyramid::BuildFromPolygonNetwork reads from the network
    // (vertex / edge / face / secondary-UV arrays) plus the authored corner-normal stream.
    [[nodiscard]] static uint64_t DigestPyramidBakeInput(
        const Frontier::GeometrySpace::PolygonNetwork& Network,
        std::span<const float>                         AuthoredFaceCornerNormals) noexcept;

    // Digest over the pyramid fields the world-tree flatten reads (positions, triangle stream,
    // cluster descriptors, hierarchy scalars) — the tree revision mixes this per instance.
    [[nodiscard]] static uint64_t DigestPyramidOutput(const Frontier::SpatialAcceleration::ClusterPyramid& Pyramid) noexcept;

    // ---- retrieval / registration -------------------------------------------------------------
    // Returns true only when a section with this exact digest exists, decompresses, and decodes.
    [[nodiscard]] bool TryRetrievePyramid(
        uint64_t                                     BakeInputDigest,
        Frontier::SpatialAcceleration::ClusterPyramid& OutPyramid);

    [[nodiscard]] bool TryRetrieveWorldTree(
        uint64_t                                                    WorldRevision,
        Frontier::SpatialAcceleration::WideBoundingNetwork&         OutTree,
        std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals>& OutNormals);

    void RegisterPyramid(uint64_t BakeInputDigest, const Frontier::SpatialAcceleration::ClusterPyramid& Pyramid);

    // Q2: precomputed smooth-normal arrays extracted from a pyramid's level-0 stream, keyed by the
    // pyramid-output digest and stored RAW (derived data — warm reads are bandwidth-bound and zstd
    // decompression of the full array costs more than the extraction it replaces).
    [[nodiscard]] bool TryRetrieveSmoothTriangles(
        uint64_t                                                 PyramidOutputDigest,
        std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle>& OutTriangles);

    void RegisterSmoothTriangles(
        uint64_t                                                          PyramidOutputDigest,
        std::span<const Frontier::GeometricRaster::CachedLocalSmoothTriangle> Triangles);

    void RegisterWorldTree(
        uint64_t                                                    WorldRevision,
        const Frontier::SpatialAcceleration::WideBoundingNetwork&   Tree,
        const std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals>& Normals);

    // True when concurrent TryRetrieve* calls can run lock-free (backed by read-only mmap).
    [[nodiscard]] bool QueryMappedOpen() const noexcept { return MappedView.QueryOpen(); }

    // Rewrites the archive file with every section registered this session plus every section
    // already on disk (hit sections are copied through), atomically via a temporary file.
    // Returns false only when registration happened and the write failed; a no-op returns true.
    [[nodiscard]] bool WriteAuthoredSections();

    [[nodiscard]] const std::filesystem::path& InspectFilePath() const noexcept { return FilePath; }
    [[nodiscard]] std::size_t                  CountDiskSections() const noexcept { return DiskDirectory.size(); }

private:
    WorldAccelerationArchive() = default;

    enum class SectionType : uint32_t
    {
        WorldTree        = 0u,
        Pyramid          = 1u,
        SmoothTriangles  = 2u, // Q2 raw precomputed smooth-normal arrays
    };

    struct DirectoryEntry
    {
        uint64_t KeyDigest     = 0u;
        uint32_t Type          = 0u;
        uint32_t Reserved      = 0u;
        uint64_t Offset        = 0u;
        uint64_t PackedBytes   = 0u;
        uint64_t UnpackedBytes = 0u;
    };

    struct AuthoredSection
    {
        uint64_t                KeyDigest = 0u;
        SectionType             Type      = SectionType::WorldTree;
        std::vector<std::byte>  UnpackedBytes {};
    };

    [[nodiscard]] const DirectoryEntry* FindDiskEntry(uint64_t KeyDigest, SectionType Type) const noexcept;

    // Reads the packed payload of a directory entry and decompresses it into OutUnpacked.
    // Thread-safe & lock-free when backed by MappedView (read-only mmap).
    [[nodiscard]] bool RetrievePackedPayload(const DirectoryEntry& Entry, std::vector<std::byte>& OutUnpacked) const;

    // Returns a direct read-only slice into the memory-mapped archive payload (zero copy, lock-free).
    [[nodiscard]] std::span<const std::byte> InspectRawDiskSlice(const DirectoryEntry& Entry) const noexcept;

    std::filesystem::path             FilePath {};
    std::vector<DirectoryEntry>       DiskDirectory {};
    std::vector<AuthoredSection>      AuthoredSections {};
    Frontier::Serialization::MemoryMappedFileView MappedView {}; // read-only mmap for lock-free parallel retrieval
    mutable std::ifstream             SourceStream {}; // fallback cursor when mmap is unavailable
};

} // namespace AutoSpace
