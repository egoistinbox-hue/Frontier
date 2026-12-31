/*============================================================================================================================================
                                                       CLUSTERSECTIONENCODER.H
============================================================================================================================================*/
// Converts a ClusterPyramid into the exact bytes the GPU reads and splits them into sections, coarsest section first.
// The work runs on loader threads, so the main thread only copies finished bytes.

#pragma once

#include "Engine/SpatialAcceleration/ClusterPyramid.h"

#include <array>
#include <cstdint>
#include <memory>
#include <mutex>
#include <span>
#include <unordered_map>
#include <vector>

namespace Frontier::SpatialAcceleration
{

struct GpuClusterTriAttrib32
{
    uint32_t PackedNormal0   = 0u;
    uint32_t PackedNormal1   = 0u;
    uint32_t PackedNormal2   = 0u;
    uint32_t PackedMetaMat   = 0u; // [0..15] = MaterialOrdinal, [16..18] = SeamMask
    uint32_t PackedUv0       = 0u;
    uint32_t PackedUv1       = 0u;
    uint32_t PackedUv2       = 0u;
    uint32_t SourceFaceIndex = 0u;
};
static_assert(sizeof(GpuClusterTriAttrib32) == 32u, "GpuClusterTriAttrib32 must equal 32 bytes.");

struct GpuClusterHeader128
{
    float    SphereCenterRadius[4]  {};
    float    BoundsMinTriStart[4]   {}; // w = bit_cast<float>(first triangle)
    float    BoundsMaxMeta[4]       {}; // w = bit_cast<float>(TriCount | Lod<<16 | DomMat<<24)
    float    NormalConeSinCutoff[4] {};
    float    SelfLodSphere[4]       {};
    float    CoarserLodSphere[4]    {};
    float    ErrorsAndGroups[4]     {}; // x = FinerSelfErr, y = CoarserThresholdErr, z = ProdGroup, w = EnclGroup
    uint32_t PoolOffsets[4]         {}; // x = first vertex, y = coarsest level, z = ordinal, w = coarsest allowed level
};
static_assert(sizeof(GpuClusterHeader128) == 128u, "GpuClusterHeader128 must equal 128 bytes.");

/** Describes a run of triangles inside the encoded content. */
struct TriangleSpan
{
    /** First triangle, counted from the start of the object. */
    uint32_t FirstTriangle = 0u; // [-]

    /** Number of triangles. */
    uint32_t TriangleCount = 0u; // [-]
};

/** Holds the triangles that arrive together, and the coarse limit that is valid once they are in VRAM. */
struct ClusterSection
{
    /** Triangle runs of this section. */
    std::vector<TriangleSpan> Spans {};

    /** Lowest hierarchy level that may be shown after this section; zero means full detail. */
    uint32_t FinestLevel = 0u; // [-]

    /** Largest error that stays visible until this section arrives. */
    float GeometricError = 0.0f; // [m]
};

/** Holds the GPU-ready bytes of one object. */
struct EncodedClusterContent
{
    std::vector<std::array<float, 4u>> Vertices {};
    std::vector<uint32_t>              Indices {};
    std::vector<GpuClusterTriAttrib32> Attributes {};

    /** Cluster headers with offsets counted from the start of the object. */
    std::vector<GpuClusterHeader128> Headers {};

    /** Sections in arrival order. The first one alone shows the whole object. */
    std::vector<ClusterSection> Sections {};
};

/** Encodes one object. The result depends only on the pyramid. */
[[nodiscard]] std::shared_ptr<const EncodedClusterContent> EncodeClusterContent(const ClusterPyramid& Pyramid);

/** Keeps encoded objects of one level from the loader thread until the renderer has uploaded them. */
class PreparedClusterContent
{
public:
    /** Encodes all objects on several threads and stores the results. */
    void Prepare(std::span<const ClusterPyramid* const> Pyramids, uint32_t ThreadCount);

    /** Returns the encoded object and forgets it, or encodes it now when the loader did not. */
    [[nodiscard]] std::shared_ptr<const EncodedClusterContent> Take(const ClusterPyramid& Pyramid);

private:
    std::mutex ContentMutex {};
    std::unordered_map<const ClusterPyramid*, std::shared_ptr<const EncodedClusterContent>> Contents {};
};

} // namespace Frontier::SpatialAcceleration
