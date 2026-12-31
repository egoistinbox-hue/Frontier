/*============================================================================================================================================
                                                              GRAFTEDSURFACE.H
============================================================================================================================================*/
// 🧩 One closed polygon surface per plant. An organ grows from an opening cut into its bearer and shares the vertices of that opening

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <span>
#include <vector>

namespace Frontier::GeometrySpace::Grafted
{

// 📝 Algebra, random streams, surface storage and the closed-surface audit are shared with the woody module; nothing is duplicated
using Arboreal::Axis3D;
using Arboreal::Blend;
using Arboreal::EvaluateCross;
using Arboreal::EvaluateDot;
using Arboreal::EvaluateLength;
using Arboreal::EvaluateRamp;
using Arboreal::FormulateHorizontal;
using Arboreal::GrowthRandom;
using Arboreal::NormalizeAxis;
using Arboreal::PolygonSurface;
using Arboreal::RejectFrom;
using Arboreal::RotateAround;
using Arboreal::Saturate;
using Arboreal::SelectPerpendicular;
using Arboreal::SkywardAxis;
using Arboreal::SurfaceVertex;
using Arboreal::VacantCorner;
using Arboreal::DivergenceAngle;
using Arboreal::π;
using Arboreal::τ;

//------------------------------------------------------------------------------------------------------------------------
//                                                      FINE DIRECTIONS
//------------------------------------------------------------------------------------------------------------------------

// ⚠️ NormalizeAxis falls back below a length of 1e-5. The vector area of a face smaller than 10 mm² is shorter than that, so spines,
//    florets and areoles would all face the sky. Direction does not depend on size here.
[[nodiscard]] inline Axis3D ResolveDirection(Axis3D VectorArea, Axis3D Fallback) noexcept
{
    const float Largest = std::max({ std::abs(VectorArea.X), std::abs(VectorArea.Y), std::abs(VectorArea.Z) });
    if (!(Largest > 1.0e-30f)) return Fallback;
    return NormalizeAxis(VectorArea * (1.0f / Largest), Fallback);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 An open boundary of the surface, counter-clockwise seen from outside. Exactly one organ must close it.
struct GraftSeat
{
    std::vector<uint32_t> Corners {};           // [idx] - Boundary vertices
    Axis3D                Centre  {};           // [m]   - Mean position
    Axis3D                Normal  { 0, 0, 1 };  // [-]   - Outward direction
    float                 Radius  = 0.0f;       // [m]   - Mean distance of the boundary from Centre
    float                 Turn    = 0.0f;       // [0-1] - Position around the bearing organ
    float                 Along   = 0.0f;       // [0-1] - Position along the bearing organ

    [[nodiscard]] bool Vacant() const noexcept { return Corners.empty(); }
};

// 📝 Right-handed: Side × Rise = Heading. Leaves keep their upper side toward Rise.
struct AxisStation
{
    Axis3D Position {};            // [m] - Axis position
    Axis3D Heading  { 0, 0, 1 };   // [-] - Growth direction
    Axis3D Side     { 1, 0, 0 };   // [-] - Turn 0 of the section
    Axis3D Rise     { 0, 1, 0 };   // [-] - Turn 0.25 of the section
    float  Along    = 0.0f;        // [0-1] - Share of the path
    float  Arc      = 0.0f;        // [m]   - Path length so far
};

struct SectionPoint
{
    float  Side    = 0.0f; // [m]   - Offset along AxisStation::Side
    float  Rise    = 0.0f; // [m]   - Offset along AxisStation::Rise
    float  Advance = 0.0f; // [m]   - Offset along AxisStation::Heading
    Axis3D Pigment {};     // [0-1] - Scene-linear pigment
};

// 📝 Path of an organ. The heading leaves along the seat normal and turns toward Aim within EaseLength, which rounds the joint.
struct AxisCourse
{
    float    Length     = 1.0f;       // [m]   - Path length
    Axis3D   Aim        { 0, 0, 1 };  // [-]   - Direction after the joint
    float    EaseLength = 0.0f;       // [m]   - Distance over which the heading leaves the seat normal
    float    Fall       = 0.0f;       // [rad] - Turn toward the ground; negative turns skyward
    float    FallOnset  = 1.0f;       // [-]   - 1 bends evenly, higher values bend near the tip
    float    Wander     = 0.0f;       // [rad] - Random change of heading per tenth of the path
    uint32_t StepCount  = 24u;        // [cnt] - Integration steps
};

class AxisPath
{
public:
    std::vector<AxisStation> Stations {}; // [-] - Integration steps

    [[nodiscard]] static AxisPath Trace(Axis3D Origin, Axis3D Normal, Axis3D SideReference, const AxisCourse& Course, GrowthRandom& Random);
    [[nodiscard]] float           QueryLength() const noexcept { return Stations.empty() ? 0.0f : Stations.back().Arc; }
    [[nodiscard]] AxisStation     Interpolate(float Arc) const noexcept;
};

// 📝 Rows run along the axis, columns around it. A slit gives one row a second set of vertices, so tissue can part and stay closed.
struct LoftGrid
{
    uint32_t              Columns = 0u; // [cnt] - Vertices per ring
    uint32_t              Rows    = 0u; // [cnt] - Rings
    std::vector<uint32_t> Lower   {};   // [idx] - Ring vertices closing the cells below a row
    std::vector<uint32_t> Upper   {};   // [idx] - Ring vertices opening the cells above a row; equals Lower without a slit
    std::vector<uint8_t>  Opened  {};   // [-]   - Cells left out for a seat
    uint32_t              TissueIndex = 0u;

    [[nodiscard]] uint32_t Wrap(int32_t Column) const noexcept
    {
        const int32_t Count = static_cast<int32_t>(Columns);
        return static_cast<uint32_t>(((Column % Count) + Count) % Count);
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     GRAFTED SURFACE
//------------------------------------------------------------------------------------------------------------------------

class GraftedSurface
{
public:
    PolygonSurface Surface {}; // [-] - The plant

    // Grow rings along Stations. The first ring closes Seat; without a seat it is left open for CloseFoot.
    // CollarRows rings blend from the outline of the seat into the section, which forms the swelling of a natural joint.
    template <typename SectionRule>
    [[nodiscard]] LoftGrid Loft(const GraftSeat* Seat, std::span<const AxisStation> Stations, uint32_t Columns, uint32_t CollarRows, uint32_t TissueIndex, SectionRule&& Section)
    {
        LoftGrid Grid {};
        Grid.Columns     = Columns;
        Grid.Rows        = static_cast<uint32_t>(Stations.size());
        Grid.TissueIndex = TissueIndex;
        Grid.Lower.resize(static_cast<std::size_t>(Grid.Columns) * Grid.Rows);
        Grid.Opened.assign(Grid.Lower.size(), 0u);
        std::vector<Axis3D> Outline {};
        if (Seat != nullptr && CollarRows > 0u) Outline = SampleOutline(*Seat, Stations.front(), Columns);
        for (uint32_t Row = 0u; Row < Grid.Rows; ++Row)
        {
            const AxisStation& Station = Stations[Row];
            const float        Weight  = Outline.empty() || Row >= CollarRows ? 1.0f : EvaluateRamp(-0.15f, 1.0f, static_cast<float>(Row + 1u) / static_cast<float>(CollarRows + 1u));
            for (uint32_t Column = 0u; Column < Columns; ++Column)
            {
                const SectionPoint Point    = Section(Station, Row, static_cast<float>(Column) / static_cast<float>(Columns), Column);
                Axis3D             Position = Station.Position + Station.Side * Point.Side + Station.Rise * Point.Rise + Station.Heading * Point.Advance;
                if (Weight < 1.0f) Position = Blend(Outline[Column] + (Station.Position - Stations.front().Position), Position, Weight);
                SurfaceVertex Vertex {};
                Vertex.Position  = Position;
                Vertex.Albedo    = Point.Pigment;
                Vertex.Parameter = { static_cast<float>(Column) / static_cast<float>(Columns), Station.Arc };
                Vertex.LimbIndex = TissueIndex;
                Grid.Lower[static_cast<std::size_t>(Row) * Columns + Column] = Surface.AppendVertex(Vertex);
            }
        }
        Grid.Upper = Grid.Lower;
        if (Seat != nullptr) StitchSeat(*Seat, Grid, Stations.front());
        return Grid;
    }

    // Part the tissue at Row between two columns. Top and bottom columns pair up around the margin column CentreColumn.
    // Displace receives the column and returns the position of the copy above the slit.
    template <typename DisplaceRule>
    void OpenSlit(LoftGrid& Grid, uint32_t Row, uint32_t CentreColumn, uint32_t Depth, DisplaceRule&& Displace)
    {
        if (Row == 0u || Row + 1u >= Grid.Rows || Depth < 1u || 2u * Depth >= Grid.Columns) return;
        const std::size_t Offset = static_cast<std::size_t>(Row) * Grid.Columns;
        for (int32_t Step = 1 - static_cast<int32_t>(Depth); Step < static_cast<int32_t>(Depth); ++Step)
        {
            const uint32_t Column = Grid.Wrap(static_cast<int32_t>(CentreColumn) + Step);
            SurfaceVertex  Copy   = Surface.Vertices[Grid.Lower[Offset + Column]];
            Copy.Position         = Displace(Column, Copy.Position);
            Grid.Upper[Offset + Column] = Surface.AppendVertex(Copy);
        }
        for (uint32_t Step = Depth; Step >= 1u; --Step)
        {
            const uint32_t OuterA = Grid.Wrap(static_cast<int32_t>(CentreColumn - Step + Grid.Columns));
            const uint32_t InnerA = Grid.Wrap(static_cast<int32_t>(CentreColumn - Step + 1u + Grid.Columns));
            const uint32_t OuterB = Grid.Wrap(static_cast<int32_t>(CentreColumn + Step));
            const uint32_t InnerB = Grid.Wrap(static_cast<int32_t>(CentreColumn + Step - 1u));
            const auto&    Low    = Grid.Lower;
            const auto&    High   = Grid.Upper;
            if (Step == 1u)
            {
                Surface.AppendTriangle(Low[Offset + OuterA], Low[Offset + InnerA], Low[Offset + OuterB]);
                Surface.AppendTriangle(High[Offset + OuterB], High[Offset + InnerA], High[Offset + OuterA]);
            }
            else
            {
                Surface.AppendQuad(Low[Offset + OuterA], Low[Offset + InnerA], Low[Offset + InnerB], Low[Offset + OuterB]);
                Surface.AppendQuad(High[Offset + OuterB], High[Offset + InnerB], High[Offset + InnerA], High[Offset + OuterA]);
            }
        }
    }

    // Leave out a block of cells and return its outline. Vacant when the block leaves the grid or meets another opening.
    [[nodiscard]] GraftSeat OpenSeat(LoftGrid& Grid, int32_t Row, int32_t Column, uint32_t RowSpan, uint32_t ColumnSpan);

    // Look for the free block closest to a wanted place, first around the ring, then up and down.
    [[nodiscard]] GraftSeat ClaimSeat(LoftGrid& Grid, float Row, float Turn, uint32_t RowSpan, uint32_t ColumnSpan, uint32_t Reach);

    // Open the last ring, so that another organ continues the axis with its own column count.
    [[nodiscard]] GraftSeat OpenTip(LoftGrid& Grid);

    // Divide the last ring of a flat organ into strips. Cuts lists upper-side columns; every cut is one edge shared by two strips.
    [[nodiscard]] std::vector<GraftSeat> PartTip(const LoftGrid& Grid, std::span<const uint32_t> Cuts) const;

    void CloseTip(LoftGrid& Grid, float Advance);   // Close the last ring with one pole
    void CloseFoot(LoftGrid& Grid, float Advance);  // Close the first ring with one pole
    void Finalize(const LoftGrid& Grid);            // Append every cell that was not opened
    void CloseSeat(const GraftSeat& Seat);          // Close an unused seat
    void RemoveIdleVertices();                      // Drop vertices that lay inside openings and belong to no face
    void EvaluateNormals();                         // Area-weighted vertex normals that hold down to microscopic faces

private:
    [[nodiscard]] std::vector<Axis3D> SampleOutline(const GraftSeat& Seat, const AxisStation& Station, uint32_t Columns) const;
    void                              StitchSeat(const GraftSeat& Seat, const LoftGrid& Grid, const AxisStation& Station);
    [[nodiscard]] GraftSeat           MeasureSeat(std::vector<uint32_t> Corners) const;
};

} // namespace Frontier::GeometrySpace::Grafted
