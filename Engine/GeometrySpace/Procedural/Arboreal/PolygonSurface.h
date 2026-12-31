/*============================================================================================================================================
                                                             POLYGONSURFACE.H
============================================================================================================================================*/
// 🧩 Indexed quad-dominant surface written by the welder and leaf blueprints, plus the closed-manifold audit proving its topology

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"

#include <array>
#include <cstdint>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr uint32_t VacantCorner = 0xFFFFFFFFu; // [idx] - Fourth corner of a triangular face

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SurfaceVertex
{
    Axis3D   Position  {};                   // [m]   - Rest position
    Axis3D   Normal    { 0.0f, 0.0f, 1.0f }; // [-]   - Area-weighted smooth normal
    Axis3D   Albedo    { 0.3f, 0.3f, 0.3f }; // [0-1] - Scene-linear pigment; no texture is referenced anywhere
    UVAxes   Parameter {};                   // [-]   - Wood: turn fraction, arc length [m]. Leaf: across, along
    float    Exposure  = 1.0f;               // [0-1] - Sky visibility through the surrounding foliage
    uint32_t LimbIndex = 0u;                 // [idx] - Limb the vertex was grown on
};

// 📝 Corners wind counter-clockwise seen from outside; Corners[3] == VacantCorner marks a triangle
struct SurfaceFace
{
    std::array<uint32_t, 4> Corners { 0u, 0u, 0u, VacantCorner }; // [idx] - Vertex loop
};

struct PolygonSurface
{
    std::vector<SurfaceVertex> Vertices {}; // [-] - Shared vertices
    std::vector<SurfaceFace>   Faces    {}; // [-] - Quads and triangles

    uint32_t AppendVertex(const SurfaceVertex& Entry)
    {
        Vertices.push_back(Entry);
        return static_cast<uint32_t>(Vertices.size() - 1u);
    }

    void AppendQuad(uint32_t First, uint32_t Second, uint32_t Third, uint32_t Fourth)
    {
        Faces.push_back({ { First, Second, Third, Fourth } });
    }

    void AppendTriangle(uint32_t First, uint32_t Second, uint32_t Third)
    {
        Faces.push_back({ { First, Second, Third, VacantCorner } });
    }

    [[nodiscard]] uint32_t CountTriangles() const noexcept;

    // Recompute area-weighted normals for a contiguous vertex and face region.
    void EvaluateNormals(uint32_t FirstVertex, uint32_t FirstFace) noexcept;
};

// 📝 A welded tree reports zero boundary, non-manifold and inconsistent edges, and EulerCharacteristic == 2 × ComponentCount
struct SurfaceAudit
{
    uint32_t VertexCount         = 0u; // [cnt] - Referenced vertices
    uint32_t EdgeCount           = 0u; // [cnt] - Undirected edges
    uint32_t FaceCount           = 0u; // [cnt] - Quads plus triangles
    uint32_t BoundaryEdges       = 0u; // [cnt] - Edges used by a single face (holes)
    uint32_t NonManifoldEdges    = 0u; // [cnt] - Edges used by more than two faces
    uint32_t InconsistentEdges   = 0u; // [cnt] - Shared edges whose faces wind the same way
    uint32_t DegenerateFaces     = 0u; // [cnt] - Faces repeating a corner
    uint32_t ComponentCount      = 0u; // [cnt] - Edge-connected closed surfaces
    int32_t  EulerCharacteristic = 0;  // [-]   - V − E + F

    [[nodiscard]] bool ClosedManifoldCondition() const noexcept
    {
        return BoundaryEdges == 0u && NonManifoldEdges == 0u && InconsistentEdges == 0u && DegenerateFaces == 0u
            && EulerCharacteristic == static_cast<int32_t>(2u * ComponentCount);
    }
};

[[nodiscard]] SurfaceAudit AuditSurface(const PolygonSurface& Surface);

} // namespace Frontier::GeometrySpace::Arboreal
