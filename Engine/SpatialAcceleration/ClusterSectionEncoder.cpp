/*============================================================================================================================================
                                                      CLUSTERSECTIONENCODER.CPP
============================================================================================================================================*/
// Converts a ClusterPyramid into the exact bytes the GPU reads and splits them into sections, coarsest section first.

#include "Engine/SpatialAcceleration/ClusterSectionEncoder.h"

#include <algorithm>
#include <atomic>
#include <bit>
#include <cmath>
#include <cstring>
#include <thread>

namespace Frontier::SpatialAcceleration
{

namespace
{

/** Objects below this size arrive in one piece, because a second blend would cost more than it saves. */
constexpr std::size_t SmallObjectTriangles = 2048u; // [-]

[[nodiscard]] uint16_t PackIeeeFloat16(float Number) noexcept
{
    const uint32_t Bits = std::bit_cast<uint32_t>(Number);
    const uint32_t Sign = (Bits >> 16u) & 0x8000u;
    const int32_t  Exp  = static_cast<int32_t>((Bits >> 23u) & 0xFFu) - 127;
    const uint32_t Mant = Bits & 0x007FFFFFu;
    // Large numbers clamp to the largest finite half
    if (Exp > 15)
    {
        return static_cast<uint16_t>(Sign | 0x7BFFu);
    } // End if (overflow check)
    if (Exp < -14)
    {
        if (Exp < -24)
        {
            return static_cast<uint16_t>(Sign);
        } // End if (underflow check)
        const uint32_t SubMant = (Mant | 0x00800000u) >> static_cast<uint32_t>(-14 - Exp + 13);
        return static_cast<uint16_t>(Sign | SubMant);
    } // End if (subnormal check)
    const uint32_t HalfExp  = static_cast<uint32_t>(Exp + 15) << 10u;
    const uint32_t HalfMant = (Mant + 0x00001000u) >> 13u;
    return static_cast<uint16_t>(Sign | (HalfExp + HalfMant));
}

[[nodiscard]] uint32_t PackUvHalf2(float U, float V) noexcept
{
    const float SafeU = std::isfinite(U) ? std::clamp(U, -65000.0f, 65000.0f) : 0.0f;
    const float SafeV = std::isfinite(V) ? std::clamp(V, -65000.0f, 65000.0f) : 0.0f;
    return static_cast<uint32_t>(PackIeeeFloat16(SafeU)) | (static_cast<uint32_t>(PackIeeeFloat16(SafeV)) << 16u);
}

struct EdgeReading
{
    uint64_t Key   = UINT64_MAX;
    uint32_t Count = 0u;
    uint16_t Mat   = 0u;
    bool     Seam  = false;
    float    Ua = 0.0f, Va = 0.0f, Ub = 0.0f, Vb = 0.0f;
};

/** Open addressing in one allocation; std::unordered_map spent most of the encode time on nodes. */
class EdgeRegister
{
public:
    explicit EdgeRegister(std::size_t EdgeCapacity) : Slots(std::bit_ceil(std::max<std::size_t>(16u, EdgeCapacity * 2u))), Mask(Slots.size() - 1u) {}

    [[nodiscard]] EdgeReading& Access(uint64_t Key) noexcept
    {
        std::size_t Position = static_cast<std::size_t>((Key * 0x9E3779B97F4A7C15ull) >> 20u) & Mask;
        while (Slots[Position].Key != Key && Slots[Position].Key != UINT64_MAX)
        {
            Position = (Position + 1u) & Mask;
        }
        Slots[Position].Key = Key;
        return Slots[Position];
    }

private:
    std::vector<EdgeReading> Slots;
    std::size_t              Mask;
};

[[nodiscard]] uint64_t EdgeKey(uint32_t First, uint32_t Second) noexcept
{
    return (First < Second) ? ((static_cast<uint64_t>(First) << 32u) | Second) : ((static_cast<uint64_t>(Second) << 32u) | First);
}

void EncodeTriangles(const ClusterPyramid& Pyramid, EncodedClusterContent& Content)
{
    EdgeRegister Edges(Pyramid.Triangles.size() * 3u);
    for (const auto& Tri : Pyramid.Triangles)
    {
        const uint32_t              Corners[3] = { Tri.VertexIndex0, Tri.VertexIndex1, Tri.VertexIndex2 };
        const Mathematics::UVAxes   Uvs[3]     = { Tri.CornerUV0, Tri.CornerUV1, Tri.CornerUV2 };
        for (uint32_t Edge = 0u; Edge < 3u; ++Edge)
        {
            const uint32_t A       = Corners[Edge];
            const uint32_t B       = Corners[(Edge + 1u) % 3u];
            const bool     Swapped = A > B;
            const auto     Low     = Swapped ? Uvs[(Edge + 1u) % 3u] : Uvs[Edge];
            const auto     High    = Swapped ? Uvs[Edge] : Uvs[(Edge + 1u) % 3u];
            EdgeReading&   Reading = Edges.Access(EdgeKey(A, B));
            if (Reading.Count == 0u)
            {
                Reading.Mat = Tri.MaterialOrdinal;
                Reading.Ua  = Low.U;
                Reading.Va  = Low.V;
                Reading.Ub  = High.U;
                Reading.Vb  = High.V;
            }
            else
            {
                const float JumpLow  = std::fabs(Reading.Ua - Low.U) + std::fabs(Reading.Va - Low.V);
                const float JumpHigh = std::fabs(Reading.Ub - High.U) + std::fabs(Reading.Vb - High.V);
                Reading.Seam |= Reading.Mat != Tri.MaterialOrdinal || std::max(JumpLow, JumpHigh) > 2.0e-3f;
            } // End if (first visit check)
            ++Reading.Count;
        }
    }

    const uint32_t LastVertex = static_cast<uint32_t>(Pyramid.Positions.size()) - 1u; // [-]
    Content.Indices.reserve(Pyramid.Triangles.size() * 3u);
    Content.Attributes.reserve(Pyramid.Triangles.size());
    for (const auto& Tri : Pyramid.Triangles)
    {
        const uint32_t Corners[3] = { std::min(Tri.VertexIndex0, LastVertex), std::min(Tri.VertexIndex1, LastVertex), std::min(Tri.VertexIndex2, LastVertex) };
        Content.Indices.insert(Content.Indices.end(), { Corners[0], Corners[1], Corners[2] });
        uint32_t SeamMask = 0u; // [-]
        for (uint32_t Edge = 0u; Edge < 3u; ++Edge)
        {
            const EdgeReading& Reading = Edges.Access(EdgeKey(Corners[Edge], Corners[(Edge + 1u) % 3u]));
            SeamMask |= (Reading.Count != 2u || Reading.Seam) ? (1u << Edge) : 0u;
        }
        GpuClusterTriAttrib32 Attribute {};
        Attribute.PackedNormal0   = Tri.PackedNormal0;
        Attribute.PackedNormal1   = Tri.PackedNormal1;
        Attribute.PackedNormal2   = Tri.PackedNormal2;
        Attribute.PackedMetaMat   = (static_cast<uint32_t>(Tri.MaterialOrdinal) & 0xFFFFu) | ((SeamMask & 0x7u) << 16u);
        Attribute.PackedUv0       = PackUvHalf2(Tri.CornerUV0.U, Tri.CornerUV0.V);
        Attribute.PackedUv1       = PackUvHalf2(Tri.CornerUV1.U, Tri.CornerUV1.V);
        Attribute.PackedUv2       = PackUvHalf2(Tri.CornerUV2.U, Tri.CornerUV2.V);
        Attribute.SourceFaceIndex = Tri.SourceFaceIndex;
        Content.Attributes.push_back(Attribute);
    }
}

void EncodeHeaders(const ClusterPyramid& Pyramid, EncodedClusterContent& Content)
{
    const uint32_t DepthLimit  = (Pyramid.HierarchyDepth > 0u) ? (Pyramid.HierarchyDepth - 1u) : 0u; // [-]
    const uint32_t ObjectLimit = std::min(Pyramid.CoarsestAllowedLevel, DepthLimit); // [-]
    Content.Headers.resize(Pyramid.Clusters.size());
    for (uint32_t Ordinal = 0u; Ordinal < static_cast<uint32_t>(Pyramid.Clusters.size()); ++Ordinal)
    {
        const auto&    Cluster  = Pyramid.Clusters[Ordinal];
        const uint32_t MetaWord = (static_cast<uint32_t>(Cluster.TriangleCount) & 0xFFFFu) | ((static_cast<uint32_t>(Cluster.HierarchyLevel) & 0xFFu) << 16u) | ((static_cast<uint32_t>(Cluster.DominantMaterialOrdinal) & 0xFFu) << 24u);
        const bool     HasSelf  = Cluster.SelfLodSphereRadiusMeters > 0.0f;
        const bool     HasUpper = Cluster.CoarserGroupSphereRadiusMeters > 0.0f;
        const auto     Self     = HasSelf ? Cluster.SelfLodSphereCenter : Cluster.SphereCenter;
        const auto     Upper    = HasUpper ? Cluster.CoarserGroupSphereCenter : Cluster.SphereCenter;
        const auto     Write    = [](float (&Target)[4], const Mathematics::Axis3D& Axis, float Last) { Target[0] = Axis.X; Target[1] = Axis.Y; Target[2] = Axis.Z; Target[3] = Last; };

        GpuClusterHeader128& Header = Content.Headers[Ordinal];
        Write(Header.SphereCenterRadius, Cluster.SphereCenter, Cluster.SphereRadiusMeters);
        Write(Header.BoundsMinTriStart, Cluster.BoundsMinimum, std::bit_cast<float>(Cluster.TriangleStartOffset));
        Write(Header.BoundsMaxMeta, Cluster.BoundsMaximum, std::bit_cast<float>(MetaWord));
        Write(Header.NormalConeSinCutoff, Cluster.NormalConeDirection, Cluster.NormalConeSinCutoff);
        Write(Header.SelfLodSphere, Self, HasSelf ? Cluster.SelfLodSphereRadiusMeters : Cluster.SphereRadiusMeters);
        Write(Header.CoarserLodSphere, Upper, HasUpper ? Cluster.CoarserGroupSphereRadiusMeters : Cluster.SphereRadiusMeters);
        Header.ErrorsAndGroups[0] = Cluster.FinerSelfErrorMeters;
        Header.ErrorsAndGroups[1] = Cluster.CoarserThresholdErrorMeters;
        Header.ErrorsAndGroups[2] = std::bit_cast<float>(Cluster.ProducingGroupOrdinal);
        Header.ErrorsAndGroups[3] = std::bit_cast<float>(Cluster.EnclosingGroupOrdinal);
        Header.PoolOffsets[1]     = DepthLimit;
        Header.PoolOffsets[2]     = Ordinal;
        Header.PoolOffsets[3]     = std::min(ObjectLimit, Pyramid.MaterialCoarsestAllowedLevels[Cluster.DominantMaterialOrdinal]);
    }
}

void SplitSections(const ClusterPyramid& Pyramid, EncodedClusterContent& Content)
{
    const uint32_t LevelCount = std::max(1u, Pyramid.HierarchyDepth); // [-]
    const bool     OnePiece   = Pyramid.Triangles.size() <= SmallObjectTriangles || LevelCount == 1u; // [-]
    std::vector<std::vector<TriangleSpan>> LevelSpans(LevelCount + 1u);
    std::vector<float>                     LevelErrors(LevelCount + 1u, 0.0f);
    for (std::size_t Ordinal = 0u; Ordinal < Pyramid.Clusters.size(); ++Ordinal)
    {
        const auto& Cluster = Pyramid.Clusters[Ordinal];
        // A cluster without a coarser replacement belongs to the first section, whatever its level; without it the object would have holes
        const bool     Topmost = Cluster.CoarserThresholdErrorMeters >= 1.0e20f || Cluster.HierarchyLevel >= Content.Headers[Ordinal].PoolOffsets[3];
        const uint32_t Group   = (OnePiece || Topmost) ? LevelCount : std::min<uint32_t>(Cluster.HierarchyLevel, LevelCount - 1u); // [-]
        auto&          Spans   = LevelSpans[Group];
        LevelErrors[Group]     = std::max(LevelErrors[Group], Topmost ? 0.0f : Cluster.CoarserThresholdErrorMeters);
        // Clusters next to each other in memory become one copy
        if (!Spans.empty() && Spans.back().FirstTriangle + Spans.back().TriangleCount == Cluster.TriangleStartOffset)
        {
            Spans.back().TriangleCount += Cluster.TriangleCount;
        }
        else
        {
            Spans.push_back({ Cluster.TriangleStartOffset, Cluster.TriangleCount });
        } // End if (adjacent run check)
    }
    for (uint32_t Group = LevelCount + 1u; Group-- > 0u;)
    {
        if (LevelSpans[Group].empty() && Group != LevelCount)
        {
            continue;
        } // End if (empty level check)
        ClusterSection Section {};
        Section.Spans          = std::move(LevelSpans[Group]);
        Section.GeometricError = LevelErrors[Group];
        // Empty levels below this one need no upload, so the limit can drop past them
        uint32_t Finest = Group; // [-]
        while (Finest > 0u && LevelSpans[Finest - 1u].empty())
        {
            --Finest;
        }
        Section.FinestLevel = Finest;
        Content.Sections.push_back(std::move(Section));
    }
}

} // namespace

std::shared_ptr<const EncodedClusterContent> EncodeClusterContent(const ClusterPyramid& Pyramid)
{
    auto Content = std::make_shared<EncodedClusterContent>();
    if (Pyramid.Positions.empty() || Pyramid.Triangles.empty() || Pyramid.Clusters.empty())
    {
        return Content;
    } // End if (usable geometry check)
    Content->Vertices.reserve(Pyramid.Positions.size());
    for (const Mathematics::Axis3D& Position : Pyramid.Positions)
    {
        Content->Vertices.push_back({ Position.X, Position.Y, Position.Z, 1.0f });
    }
    EncodeTriangles(Pyramid, *Content);
    EncodeHeaders(Pyramid, *Content);
    SplitSections(Pyramid, *Content);
    return Content;
}

void PreparedClusterContent::Prepare(std::span<const ClusterPyramid* const> Pyramids, uint32_t ThreadCount)
{
    // Large objects first, so that one late large object does not keep a single thread busy at the end
    std::vector<const ClusterPyramid*> Order(Pyramids.begin(), Pyramids.end());
    std::sort(Order.begin(), Order.end(), [](const ClusterPyramid* First, const ClusterPyramid* Second) { return First->Triangles.size() > Second->Triangles.size(); });
    std::atomic<std::size_t> Cursor { 0u };
    const auto Encode = [&]()
    {
        for (std::size_t Position = Cursor.fetch_add(1u); Position < Order.size(); Position = Cursor.fetch_add(1u))
        {
            auto Content = EncodeClusterContent(*Order[Position]);
            std::scoped_lock Lock(ContentMutex);
            Contents[Order[Position]] = std::move(Content);
        }
    };
    std::vector<std::jthread> Threads {};
    for (uint32_t Index = 1u; Index < std::min<std::size_t>(ThreadCount, Order.size()); ++Index)
    {
        Threads.emplace_back(Encode);
    }
    Encode();
}

std::shared_ptr<const EncodedClusterContent> PreparedClusterContent::Take(const ClusterPyramid& Pyramid)
{
    {
        std::scoped_lock Lock(ContentMutex);
        const auto Found = Contents.find(&Pyramid);
        if (Found != Contents.end())
        {
            auto Content = std::move(Found->second);
            Contents.erase(Found);
            return Content;
        } // End if (prepared content check)
    }
    return EncodeClusterContent(Pyramid);
}

} // namespace Frontier::SpatialAcceleration
