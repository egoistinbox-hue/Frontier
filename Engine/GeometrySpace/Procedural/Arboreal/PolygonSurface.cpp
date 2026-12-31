/*============================================================================================================================================
                                                            POLYGONSURFACE.CPP
============================================================================================================================================*/
// 🧩 Smooth normal evaluation and closed-manifold audit of generated surfaces

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"

#include <algorithm>
#include <numeric>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] uint32_t CountCorners(const SurfaceFace& Entry) noexcept
{
    return Entry.Corners[3] == VacantCorner ? 3u : 4u;
}

// 📝 Union-find with halving keeps component discovery close to linear
[[nodiscard]] uint32_t ResolveRepresentative(std::vector<uint32_t>& Links, uint32_t VertexIndex) noexcept
{
    while (Links[VertexIndex] != VertexIndex)
    {
        Links[VertexIndex] = Links[Links[VertexIndex]];
        VertexIndex        = Links[VertexIndex];
    }
    return VertexIndex;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

uint32_t PolygonSurface::CountTriangles() const noexcept
{
    uint32_t TriangleCount = 0u;
    for (const SurfaceFace& Entry : Faces) TriangleCount += CountCorners(Entry) - 2u;
    return TriangleCount;
}

void PolygonSurface::EvaluateNormals(uint32_t FirstVertex, uint32_t FirstFace) noexcept
{
    for (std::size_t VertexIndex = FirstVertex; VertexIndex < Vertices.size(); ++VertexIndex)
    {
        Vertices[VertexIndex].Normal = { 0.0f, 0.0f, 0.0f };
    }
    for (std::size_t FaceIndex = FirstFace; FaceIndex < Faces.size(); ++FaceIndex)
    {
        const SurfaceFace& Entry       = Faces[FaceIndex];
        const uint32_t     CornerCount = CountCorners(Entry);
        const Axis3D       First       = Vertices[Entry.Corners[0]].Position;
        const Axis3D       Second      = Vertices[Entry.Corners[1]].Position;
        const Axis3D       Third       = Vertices[Entry.Corners[2]].Position;

        // 📝 The cross product of quad diagonals equals twice the vector area, so large faces weigh more
        const Axis3D VectorArea = CornerCount == 4u
            ? EvaluateCross(Third - First, Vertices[Entry.Corners[3]].Position - Second)
            : EvaluateCross(Second - First, Third - First);
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
        {
            Axis3D& Normal = Vertices[Entry.Corners[CornerIndex]].Normal;
            Normal         = Normal + VectorArea;
        }
    }
    for (std::size_t VertexIndex = FirstVertex; VertexIndex < Vertices.size(); ++VertexIndex)
    {
        Vertices[VertexIndex].Normal = NormalizeAxis(Vertices[VertexIndex].Normal, SkywardAxis);
    }
}

SurfaceAudit AuditSurface(const PolygonSurface& Surface)
{
    struct EdgeUsage
    {
        uint32_t Lower;   // [idx] - Smaller endpoint
        uint32_t Upper;   // [idx] - Larger endpoint
        uint32_t Forward; // [-]   - 1 when the face walks Lower → Upper
    };

    SurfaceAudit           Audit {};
    std::vector<EdgeUsage> Usages;
    std::vector<uint32_t>  Links(Surface.Vertices.size());
    std::vector<uint8_t>   Referenced(Surface.Vertices.size(), 0u);
    std::iota(Links.begin(), Links.end(), 0u);
    Usages.reserve(Surface.Faces.size() * 4u);

    for (const SurfaceFace& Entry : Surface.Faces)
    {
        const uint32_t CornerCount = CountCorners(Entry);
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
        {
            const uint32_t Origin      = Entry.Corners[CornerIndex];
            const uint32_t Destination = Entry.Corners[(CornerIndex + 1u) % CornerCount];
            if (Origin == Destination) ++Audit.DegenerateFaces;
            Referenced[Origin] = 1u;
            Usages.push_back({ std::min(Origin, Destination), std::max(Origin, Destination), Origin < Destination ? 1u : 0u });
            Links[ResolveRepresentative(Links, Origin)] = ResolveRepresentative(Links, Destination);
        }
    }

    std::sort(Usages.begin(), Usages.end(), [](const EdgeUsage& Left, const EdgeUsage& Right)
    {
        return Left.Lower != Right.Lower ? Left.Lower < Right.Lower : Left.Upper < Right.Upper;
    });
    for (std::size_t Cursor = 0u; Cursor < Usages.size();)
    {
        std::size_t Finish       = Cursor;
        uint32_t    ForwardCount = 0u;
        while (Finish < Usages.size() && Usages[Finish].Lower == Usages[Cursor].Lower && Usages[Finish].Upper == Usages[Cursor].Upper)
        {
            ForwardCount += Usages[Finish++].Forward;
        }
        const std::size_t UsageCount = Finish - Cursor;
        ++Audit.EdgeCount;
        if (UsageCount == 1u) ++Audit.BoundaryEdges;
        if (UsageCount > 2u) ++Audit.NonManifoldEdges;
        if (UsageCount == 2u && ForwardCount != 1u) ++Audit.InconsistentEdges;
        Cursor = Finish;
    }

    for (uint32_t VertexIndex = 0u; VertexIndex < static_cast<uint32_t>(Surface.Vertices.size()); ++VertexIndex)
    {
        if (Referenced[VertexIndex] == 0u) continue;
        ++Audit.VertexCount;
        if (ResolveRepresentative(Links, VertexIndex) == VertexIndex) ++Audit.ComponentCount;
    }
    Audit.FaceCount           = static_cast<uint32_t>(Surface.Faces.size());
    Audit.EulerCharacteristic = static_cast<int32_t>(Audit.VertexCount) - static_cast<int32_t>(Audit.EdgeCount) + static_cast<int32_t>(Audit.FaceCount);
    return Audit;
}

} // namespace Frontier::GeometrySpace::Arboreal
