/*============================================================================================================================================
                                                           CONTIGUOUSSURFACE.H
============================================================================================================================================*/
// 🧩 One closed skin per plant: organs grow out of openings cut into the skin that bears them, so nothing is ever placed beside or inside it

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"

#include <cstdint>
#include <span>
#include <vector>

namespace Frontier::GeometrySpace::Contiguous
{

using Arboreal::Axis3D;
using Arboreal::Blend;
using Arboreal::DecodePigment;
using Arboreal::EvaluateCross;
using Arboreal::EvaluateDot;
using Arboreal::EvaluateLatticeNoise;
using Arboreal::EvaluateLength;
using Arboreal::EvaluateRamp;
using Arboreal::GrowthRandom;
using Arboreal::NormalizeAxis;
using Arboreal::RejectFrom;
using Arboreal::RotateAround;
using Arboreal::Saturate;
using Arboreal::SelectPerpendicular;
using Arboreal::SkywardAxis;
using Arboreal::SteerToward;
using Arboreal::π;
using Arboreal::τ;

inline constexpr float GoldenDivergence = Arboreal::DivergenceAngle; // [rad] - 137.5° between successive organs

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class TissueCategory : uint8_t
{
    Epidermis = 0u, // [-] - Waxy succulent skin
    Bark      = 1u, // [-] - Cork, wood, old leaf bases
    Lamina    = 2u, // [-] - Thin green leaves
    Petal     = 3u, // [-] - Petals, sepals, coloured bracts
    Thorn     = 4u, // [-] - Spines, prickles, awns
    Wool      = 5u, // [-] - Areole felt, crown wool, plumose hair
    Root      = 6u, // [-] - Anything that lives below the soil
    Fruit     = 7u, // [-] - Berries, pods, capsules
    Anther    = 8u, // [-] - Stamens, styles, disc florets
    Papery    = 9u, // [-] - Dead leaves, dry sheaths, chaff
};

enum class FeatureCategory : uint8_t
{
    Habit    = 0u, // [-] - Whole plant
    Junction = 1u, // [-] - Place where one organ grows out of another
    Leaf     = 2u, // [-] - Leaf, pad or stem surface
    Thorn    = 3u, // [-] - Spines, teeth, awns
    Flower   = 4u, // [-] - Flower or flower head
    Fruit    = 5u, // [-] - Fruit or seed head
    Root     = 6u, // [-] - Root system
    Collar   = 7u, // [-] - Where stem and root meet
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SkinVertex
{
    Axis3D         Position {};                            // [m]   - World position, Z up
    Axis3D         Pigment  {};                            // [0-1] - Scene-linear colour
    TissueCategory Tissue   = TissueCategory::Epidermis;   // [-]   - Optical response
    Axis3D         Normal   {};                            // [-]   - Filled by ResolveNormals
    float          Grain    = 0.0f;                        // [cnt] - Parallel veins counted across the blade; 0 = none
};

// Closed loop of vertex indices, counter-clockwise around the direction in which the next organ grows.
using Rim = std::vector<uint32_t>;

// Position with a right-handed basis: Side × Facing = Heading.
struct Carriage
{
    Axis3D Position {};                       // [m] - Origin
    Axis3D Heading  { 0.0f, 0.0f, 1.0f };     // [-] - Growth direction
    Axis3D Facing   { 0.0f, 1.0f, 0.0f };     // [-] - Upper side of a leaf

    [[nodiscard]] Axis3D QuerySide() const noexcept { return EvaluateCross(Facing, Heading); }
};

// Rows of rings. Cells stay unwritten until Enclose, which is what lets an organ open some of them first.
struct Lattice
{
    uint32_t             First    = 0u; // [idx] - First vertex
    uint32_t             Rows     = 0u; // [cnt] - Rings along the axis
    uint32_t             Columns  = 0u; // [cnt] - Vertices around the axis
    std::vector<uint8_t> Openings {};   // [-]   - 1 where an organ grows instead of a face

    [[nodiscard]] uint32_t Locate(uint32_t Row, uint32_t Column) const noexcept { return First + Row * Columns + Column % Columns; }
};

// Opening together with the seat of the organ that will fill it.
struct Port
{
    Rim      Loop   {};     // [idx] - Boundary to be bridged
    Carriage Seat   {};     // [m]   - Centre, outward normal, reference up
    float    Extent = 0.0f; // [m]   - Mean radius of the opening
};

struct Vantage
{
    FeatureCategory Feature = FeatureCategory::Habit; // [-] - What is worth looking at
    Axis3D          Focus   {};                       // [m] - Centre
    Axis3D          Outward {};                       // [-] - Side from which it is seen best
    float           Extent  = 0.1f;                   // [m] - Radius to fit into the picture
};

// Result of walking every edge. A plant passes with one part, no open edge and no disputed edge.
struct SurfaceAudit
{
    uint32_t VertexCount    = 0u; // [cnt] - Referenced vertices
    uint32_t TriangleCount  = 0u; // [cnt] - Faces
    uint32_t PartCount      = 0u; // [cnt] - Pieces that share no vertex
    uint32_t OpenEdges      = 0u; // [cnt] - Edges with a single face: holes
    uint32_t DisputedEdges  = 0u; // [cnt] - Edges with three faces or more, or with opposed winding
    int32_t  Genus          = 0;  // [cnt] - Handles; 0 = a sphere drawn out into a plant
    float    FoldedShare    = 0.0f; // [0-1] - Area whose winding opposes its own smooth normals: skin doubled back on itself

    [[nodiscard]] bool VerifyContiguous() const noexcept { return PartCount == 1u && OpenEdges == 0u && DisputedEdges == 0u; }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    CONTIGUOUS SURFACE
//------------------------------------------------------------------------------------------------------------------------

class ContiguousSurface
{
public:
    explicit ContiguousSurface(float DetailScale = 1.0f) : Fineness(DetailScale) {}

    std::vector<SkinVertex> Vertices  {}; // [-]   - Shared by every organ
    std::vector<uint32_t>   Triangles {}; // [idx] - Three per face, counter-clockwise from outside
    std::vector<Vantage>    Vantages  {}; // [-]   - Places worth a picture
    float                   Fineness  = 1.0f; // [-] - Multiplier on ring and column counts

    // Scale a resolution by the detail tier.
    [[nodiscard]] uint32_t Refine(float Count, uint32_t Minimum) const noexcept;

    uint32_t Append(const SkinVertex& Entry);
    void     AppendTriangle(uint32_t First, uint32_t Second, uint32_t Third);

    // Join two loops of any vertex count. Both run counter-clockwise around the growth direction.
    void Bridge(std::span<const uint32_t> Foot, std::span<const uint32_t> Next);
    void Weld(std::span<const uint32_t> Foot, std::span<const uint32_t> Next); // Equal counts, corner by corner

    // Grow rows of rings from Foot; Place(Row, Column) returns a SkinVertex. An empty Foot starts a new skin.
    // Indexed joins corner n of Foot with column n and skips the search for the closest pair.
    template <typename PlacementType>
    [[nodiscard]] Lattice Extend(std::span<const uint32_t> Foot, uint32_t Rows, uint32_t Columns, const PlacementType& Place, bool Indexed = false);

    // Cut RowCount × ColumnCount cells. Returns an empty loop when one of them is already in use.
    [[nodiscard]] Port Open(Lattice& Skin, uint32_t Row, uint32_t RowCount, int32_t Column, uint32_t ColumnCount, Axis3D Upward = SkywardAxis) const;
    [[nodiscard]] bool QueryVacant(const Lattice& Skin, uint32_t Row, uint32_t RowCount, int32_t Column, uint32_t ColumnCount) const noexcept;

    [[nodiscard]] Rim Summit(const Lattice& Skin) const; // Last ring, seen from ahead
    [[nodiscard]] Rim Footing(const Lattice& Skin) const; // First ring, seen from below
    [[nodiscard]] Port Seat(Rim Loop, Axis3D Upward = SkywardAxis) const;

    void Enclose(const Lattice& Skin);                             // Write every cell that stayed closed
    void SealFan(std::span<const uint32_t> Loop, const SkinVertex& Tip); // Close with a tip
    void SealFlat(std::span<const uint32_t> Loop);                 // Close a flattened loop across its short side

    // Share one loop between several organs. The crotch vertex is common to all of them.
    [[nodiscard]] std::vector<Rim> Fork(const Rim& Loop, const SkinVertex& Crotch, uint32_t Count);

    // Split one loop along a chain of vertices from corner Start to corner Finish.
    [[nodiscard]] std::pair<Rim, Rim> Cleave(const Rim& Loop, uint32_t Start, uint32_t Finish, std::span<const uint32_t> Chain) const;

    void Remark(FeatureCategory Feature, Axis3D Focus, Axis3D Outward, float Extent);

    void                       ResolveNormals();
    [[nodiscard]] SurfaceAudit Inspect() const;

private:
    std::vector<uint32_t> Turned     {}; // [idx] - Reused by Bridge
    std::vector<float>    FootSpans  {}; // [-]   - Reused by Bridge
    std::vector<float>    NextSpans  {}; // [-]   - Reused by Bridge
};

//------------------------------------------------------------------------------------------------------------------------
//                                                 TEMPLATE IMPLEMENTATIONS
//------------------------------------------------------------------------------------------------------------------------

template <typename PlacementType>
Lattice ContiguousSurface::Extend(std::span<const uint32_t> Foot, uint32_t Rows, uint32_t Columns, const PlacementType& Place, bool Indexed)
{
    Lattice Skin {};
    Skin.First   = static_cast<uint32_t>(Vertices.size());
    Skin.Rows    = Rows;
    Skin.Columns = Columns;
    Skin.Openings.assign(static_cast<std::size_t>(Rows > 0u ? Rows - 1u : 0u) * Columns, 0u);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        for (uint32_t Column = 0u; Column < Columns; ++Column) Vertices.push_back(Place(Row, Column));
    }
    if (!Foot.empty())
    {
        Rim Next(Columns);
        for (uint32_t Column = 0u; Column < Columns; ++Column) Next[Column] = Skin.First + Column;
        if (Indexed) Weld(Foot, Next);
        else         Bridge(Foot, Next);
    }
    return Skin;
}

} // namespace Frontier::GeometrySpace::Contiguous
