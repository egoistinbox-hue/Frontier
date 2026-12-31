/*============================================================================================================================================
                                                          CONTIGUOUSSURFACE.CPP
============================================================================================================================================*/
// 🧩 Bridging, openings, forks, normals and the edge walk that proves a plant is one closed skin

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousSurface.h"

#include <algorithm>
#include <cmath>
#include <numeric>

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Accumulate the walked length around a loop, scaled to [0, 1].
void MeasureSpans(const std::vector<SkinVertex>& Vertices, std::span<const uint32_t> Loop, std::vector<float>& Spans)
{
    const std::size_t Count = Loop.size();
    Spans.assign(Count + 1u, 0.0f);
    for (std::size_t Index = 0u; Index < Count; ++Index)
    {
        const Axis3D Step = Vertices[Loop[(Index + 1u) % Count]].Position - Vertices[Loop[Index]].Position;
        Spans[Index + 1u] = Spans[Index] + EvaluateLength(Step) + 1.0e-9f;
    }
    const float Total = Spans[Count];
    for (float& Entry : Spans) Entry /= Total;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        VERTICES
//------------------------------------------------------------------------------------------------------------------------

uint32_t ContiguousSurface::Refine(float Count, uint32_t Minimum) const noexcept
{
    return std::max(Minimum, static_cast<uint32_t>(Count * Fineness + 0.5f));
}

uint32_t ContiguousSurface::Append(const SkinVertex& Entry)
{
    Vertices.push_back(Entry);
    return static_cast<uint32_t>(Vertices.size() - 1u);
}

void ContiguousSurface::AppendTriangle(uint32_t First, uint32_t Second, uint32_t Third)
{
    Triangles.push_back(First);
    Triangles.push_back(Second);
    Triangles.push_back(Third);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        BRIDGING
//------------------------------------------------------------------------------------------------------------------------

void ContiguousSurface::Weld(std::span<const uint32_t> Foot, std::span<const uint32_t> Next)
{
    for (std::size_t Index = 0u; Index < Foot.size(); ++Index)
    {
        const std::size_t Following = (Index + 1u) % Foot.size();
        AppendTriangle(Foot[Index], Foot[Following], Next[Following]);
        AppendTriangle(Foot[Index], Next[Following], Next[Index]);
    }
}

void ContiguousSurface::Bridge(std::span<const uint32_t> Foot, std::span<const uint32_t> Next)
{
    const std::size_t FootCount = Foot.size();
    const std::size_t NextCount = Next.size();

    // 📝 Turn the foot loop so that both loops start at the pair of corners closest to each other
    std::size_t  Nearest  = 0u;
    float        Shortest = 1.0e30f;
    const Axis3D Origin   = Vertices[Next[0]].Position;
    for (std::size_t Index = 0u; Index < FootCount; ++Index)
    {
        const Axis3D Gap    = Vertices[Foot[Index]].Position - Origin;
        const float  Square = EvaluateDot(Gap, Gap);
        if (Square < Shortest) { Shortest = Square; Nearest = Index; }
    }
    Turned.resize(FootCount);
    for (std::size_t Index = 0u; Index < FootCount; ++Index) Turned[Index] = Foot[(Index + Nearest) % FootCount];

    if (FootCount == NextCount)
    {
        for (std::size_t Index = 0u; Index < FootCount; ++Index)
        {
            const std::size_t Following = (Index + 1u) % FootCount;
            AppendTriangle(Turned[Index], Turned[Following], Next[Following]);
            AppendTriangle(Turned[Index], Next[Following], Next[Index]);
        }
        return;
    }

    MeasureSpans(Vertices, Turned, FootSpans);
    MeasureSpans(Vertices, Next, NextSpans);
    std::size_t FootIndex = 0u;
    std::size_t NextIndex = 0u;
    while (FootIndex < FootCount || NextIndex < NextCount)
    {
        const bool AdvanceFoot = NextIndex == NextCount || (FootIndex < FootCount && FootSpans[FootIndex + 1u] <= NextSpans[NextIndex + 1u]);
        if (AdvanceFoot)
        {
            AppendTriangle(Turned[FootIndex], Turned[(FootIndex + 1u) % FootCount], Next[NextIndex % NextCount]);
            ++FootIndex;
        }
        else
        {
            AppendTriangle(Turned[FootIndex % FootCount], Next[(NextIndex + 1u) % NextCount], Next[NextIndex]);
            ++NextIndex;
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        OPENINGS
//------------------------------------------------------------------------------------------------------------------------

bool ContiguousSurface::QueryVacant(const Lattice& Skin, uint32_t Row, uint32_t RowCount, int32_t Column, uint32_t ColumnCount) const noexcept
{
    if (RowCount == 0u || ColumnCount == 0u || ColumnCount >= Skin.Columns || Row + RowCount >= Skin.Rows) return false;
    const int32_t Turn = static_cast<int32_t>(Skin.Columns);
    for (uint32_t RowStep = 0u; RowStep < RowCount; ++RowStep)
    {
        for (uint32_t ColumnStep = 0u; ColumnStep < ColumnCount; ++ColumnStep)
        {
            const int32_t Wrapped = ((Column + static_cast<int32_t>(ColumnStep)) % Turn + Turn) % Turn;
            if (Skin.Openings[static_cast<std::size_t>(Row + RowStep) * Skin.Columns + static_cast<std::size_t>(Wrapped)] != 0u) return false;
        }
    }
    return true;
}

Port ContiguousSurface::Open(Lattice& Skin, uint32_t Row, uint32_t RowCount, int32_t Column, uint32_t ColumnCount, Axis3D Upward) const
{
    if (!QueryVacant(Skin, Row, RowCount, Column, ColumnCount)) return {};
    const int32_t Turn = static_cast<int32_t>(Skin.Columns);
    const auto    Wrap = [Turn](int32_t Index) { return static_cast<uint32_t>((Index % Turn + Turn) % Turn); };
    for (uint32_t RowStep = 0u; RowStep < RowCount; ++RowStep)
    {
        for (uint32_t ColumnStep = 0u; ColumnStep < ColumnCount; ++ColumnStep)
        {
            Skin.Openings[static_cast<std::size_t>(Row + RowStep) * Skin.Columns + Wrap(Column + static_cast<int32_t>(ColumnStep))] = 1u;
        }
    }

    Rim Loop {};
    Loop.reserve(2u * (RowCount + ColumnCount));
    const int32_t  LastColumn = Column + static_cast<int32_t>(ColumnCount);
    const uint32_t LastRow    = Row + RowCount;
    for (int32_t Step = Column; Step < LastColumn; ++Step) Loop.push_back(Skin.Locate(Row, Wrap(Step)));
    for (uint32_t Step = Row; Step < LastRow; ++Step)      Loop.push_back(Skin.Locate(Step, Wrap(LastColumn)));
    for (int32_t Step = LastColumn; Step > Column; --Step) Loop.push_back(Skin.Locate(LastRow, Wrap(Step)));
    for (uint32_t Step = LastRow; Step > Row; --Step)      Loop.push_back(Skin.Locate(Step, Wrap(Column)));
    return Seat(std::move(Loop), Upward);
}

Port ContiguousSurface::Seat(Rim Loop, Axis3D Upward) const
{
    Port              Result {};
    Axis3D            Centre {};
    Axis3D            Normal {};
    const std::size_t Count  = Loop.size();
    if (Count == 0u) return Result;
    for (const uint32_t Corner : Loop) Centre = Centre + Vertices[Corner].Position * (1.0f / static_cast<float>(Count));
    for (std::size_t Index = 0u; Index < Count; ++Index)
    {
        const Axis3D Corner    = Vertices[Loop[Index]].Position - Centre;
        const Axis3D Following = Vertices[Loop[(Index + 1u) % Count]].Position - Centre;
        Normal        = Normal + EvaluateCross(Corner, Following);
        Result.Extent += EvaluateLength(Corner) / static_cast<float>(Count);
    }
    // 📝 Openings on millimetre organs span areas near 1e-10 m²; scale before normalizing
    const float Longest   = std::max({ std::abs(Normal.X), std::abs(Normal.Y), std::abs(Normal.Z), 1.0e-30f });
    Result.Seat.Position  = Centre;
    Result.Seat.Heading   = NormalizeAxis(Normal * (1.0f / Longest), SkywardAxis);
    Result.Seat.Facing    = NormalizeAxis(RejectFrom(Upward, Result.Seat.Heading), SelectPerpendicular(Result.Seat.Heading));
    if (std::abs(EvaluateDot(NormalizeAxis(Upward, SkywardAxis), Result.Seat.Heading)) > 0.9995f) Result.Seat.Facing = SelectPerpendicular(Result.Seat.Heading);
    Result.Loop           = std::move(Loop);
    return Result;
}

Rim ContiguousSurface::Summit(const Lattice& Skin) const
{
    Rim Loop(Skin.Columns);
    for (uint32_t Column = 0u; Column < Skin.Columns; ++Column) Loop[Column] = Skin.Locate(Skin.Rows - 1u, Column);
    return Loop;
}

Rim ContiguousSurface::Footing(const Lattice& Skin) const
{
    Rim Loop(Skin.Columns);
    for (uint32_t Column = 0u; Column < Skin.Columns; ++Column) Loop[Column] = Skin.Locate(0u, Skin.Columns - 1u - Column);
    return Loop;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        CLOSING
//------------------------------------------------------------------------------------------------------------------------

void ContiguousSurface::Enclose(const Lattice& Skin)
{
    for (uint32_t Row = 0u; Row + 1u < Skin.Rows; ++Row)
    {
        for (uint32_t Column = 0u; Column < Skin.Columns; ++Column)
        {
            if (Skin.Openings[static_cast<std::size_t>(Row) * Skin.Columns + Column] != 0u) continue;
            const uint32_t LowerLeft  = Skin.Locate(Row, Column);
            const uint32_t LowerRight = Skin.Locate(Row, Column + 1u);
            const uint32_t UpperRight = Skin.Locate(Row + 1u, Column + 1u);
            const uint32_t UpperLeft  = Skin.Locate(Row + 1u, Column);
            const Axis3D   Rising     = Vertices[UpperRight].Position - Vertices[LowerLeft].Position;
            const Axis3D   Falling    = Vertices[UpperLeft].Position - Vertices[LowerRight].Position;
            if (EvaluateDot(Rising, Rising) <= EvaluateDot(Falling, Falling)) // 📝 The short diagonal keeps ribs and folds crisp
            {
                AppendTriangle(LowerLeft, LowerRight, UpperRight);
                AppendTriangle(LowerLeft, UpperRight, UpperLeft);
            }
            else
            {
                AppendTriangle(LowerLeft, LowerRight, UpperLeft);
                AppendTriangle(LowerRight, UpperRight, UpperLeft);
            }
        }
    }
}

void ContiguousSurface::SealFan(std::span<const uint32_t> Loop, const SkinVertex& Tip)
{
    const uint32_t TipIndex = Append(Tip);
    for (std::size_t Index = 0u; Index < Loop.size(); ++Index) AppendTriangle(Loop[Index], Loop[(Index + 1u) % Loop.size()], TipIndex);
}

void ContiguousSurface::SealFlat(std::span<const uint32_t> Loop)
{
    std::size_t Lower = 0u;
    std::size_t Upper = Loop.size() - 1u;
    AppendTriangle(Loop[0], Loop[1], Loop[Upper]);
    Lower = 1u;
    while (Upper - Lower >= 2u)
    {
        AppendTriangle(Loop[Lower], Loop[Lower + 1u], Loop[Upper]);
        ++Lower;
        if (Upper - Lower < 2u) break;
        AppendTriangle(Loop[Lower], Loop[Upper - 1u], Loop[Upper]);
        --Upper;
    }
}

std::vector<Rim> ContiguousSurface::Fork(const Rim& Loop, const SkinVertex& Crotch, uint32_t Count)
{
    const uint32_t   Centre  = Append(Crotch);
    const uint32_t   Corners = static_cast<uint32_t>(Loop.size());
    std::vector<Rim> Result(Count);
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        const uint32_t Start  = Index * Corners / Count;
        const uint32_t Finish = (Index + 1u) * Corners / Count;
        Result[Index].push_back(Centre);
        for (uint32_t Corner = Start; Corner <= Finish; ++Corner) Result[Index].push_back(Loop[Corner % Corners]);
    }
    return Result;
}

std::pair<Rim, Rim> ContiguousSurface::Cleave(const Rim& Loop, uint32_t Start, uint32_t Finish, std::span<const uint32_t> Chain) const
{
    std::pair<Rim, Rim> Result {};
    const uint32_t      Corners = static_cast<uint32_t>(Loop.size());
    for (uint32_t Corner = Start; Corner <= Finish; ++Corner) Result.first.push_back(Loop[Corner % Corners]);
    for (std::size_t Index = Chain.size(); Index > 0u; --Index) Result.first.push_back(Chain[Index - 1u]);
    for (uint32_t Corner = Finish; Corner <= Start + Corners; ++Corner) Result.second.push_back(Loop[Corner % Corners]);
    for (const uint32_t Entry : Chain) Result.second.push_back(Entry);
    return Result;
}

void ContiguousSurface::Remark(FeatureCategory Feature, Axis3D Focus, Axis3D Outward, float Extent)
{
    Vantages.push_back({ Feature, Focus, Outward, Extent });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    NORMALS AND AUDIT
//------------------------------------------------------------------------------------------------------------------------

void ContiguousSurface::ResolveNormals()
{
    for (SkinVertex& Entry : Vertices) Entry.Normal = {};
    for (std::size_t Index = 0u; Index + 2u < Triangles.size(); Index += 3u)
    {
        const uint32_t Corners[3] = { Triangles[Index], Triangles[Index + 1u], Triangles[Index + 2u] };
        // 📝 Millimetres keep the products of hair-thin organs inside the comfortable range of single precision
        const Axis3D   Points[3]  = { Vertices[Corners[0]].Position * 1000.0f, Vertices[Corners[1]].Position * 1000.0f, Vertices[Corners[2]].Position * 1000.0f };
        const Axis3D   Face       = EvaluateCross(Points[1] - Points[0], Points[2] - Points[0]);
        const float    Magnitude  = std::sqrt(EvaluateDot(Face, Face));
        if (Magnitude < 1.0e-12f) continue;
        const Axis3D   Unit       = Face * (1.0f / Magnitude);
        for (uint32_t Corner = 0u; Corner < 3u; ++Corner)
        {
            const Axis3D First  = Points[(Corner + 1u) % 3u] - Points[Corner];
            const Axis3D Second = Points[(Corner + 2u) % 3u] - Points[Corner];
            const float  Opening = std::atan2(Magnitude, EvaluateDot(First, Second));
            Vertices[Corners[Corner]].Normal = Vertices[Corners[Corner]].Normal + Unit * Opening;
        }
    }
    for (SkinVertex& Entry : Vertices)
    {
        const float Magnitude = std::sqrt(EvaluateDot(Entry.Normal, Entry.Normal));
        Entry.Normal = Magnitude > 1.0e-9f ? Entry.Normal * (1.0f / Magnitude) : SkywardAxis;
    }
}

SurfaceAudit ContiguousSurface::Inspect() const
{
    SurfaceAudit          Result {};
    std::vector<uint32_t> Links(Vertices.size());
    std::iota(Links.begin(), Links.end(), 0u);
    const auto Trace = [&Links](uint32_t Index)
    {
        while (Links[Index] != Index)
        {
            Links[Index] = Links[Links[Index]];
            Index        = Links[Index];
        }
        return Index;
    };

    // 📝 Every edge is written once per face with its direction in the lowest bit; a sound edge holds exactly {0, 1}
    std::vector<uint64_t> Edges {};
    std::vector<uint8_t>  Referenced(Vertices.size(), 0u);
    Edges.reserve(Triangles.size());
    for (std::size_t Index = 0u; Index + 2u < Triangles.size(); Index += 3u)
    {
        for (uint32_t Corner = 0u; Corner < 3u; ++Corner)
        {
            const uint32_t Start  = Triangles[Index + Corner];
            const uint32_t Finish = Triangles[Index + (Corner + 1u) % 3u];
            const uint64_t Lower  = std::min(Start, Finish);
            const uint64_t Upper  = std::max(Start, Finish);
            Edges.push_back((Lower << 33u) | (Upper << 1u) | (Start < Finish ? 0u : 1u));
            Referenced[Start] = 1u;
            Links[Trace(Start)] = Trace(Finish);
        }
    }
    std::sort(Edges.begin(), Edges.end());
    uint32_t EdgeCount = 0u;
    for (std::size_t Index = 0u; Index < Edges.size();)
    {
        std::size_t Finish = Index;
        while (Finish < Edges.size() && (Edges[Finish] >> 1u) == (Edges[Index] >> 1u)) ++Finish;
        const std::size_t Uses = Finish - Index;
        if (Uses == 1u) ++Result.OpenEdges;
        else if (Uses != 2u || ((Edges[Index] ^ Edges[Index + 1u]) & 1u) == 0u) ++Result.DisputedEdges;
        ++EdgeCount;
        Index = Finish;
    }
    for (uint32_t Index = 0u; Index < Vertices.size(); ++Index)
    {
        if (Referenced[Index] == 0u) continue;
        ++Result.VertexCount;
        if (Trace(Index) == Index) ++Result.PartCount;
    }
    Result.TriangleCount = static_cast<uint32_t>(Triangles.size() / 3u);
    double Folded = 0.0;
    double Whole  = 0.0;
    for (std::size_t Index = 0u; Index + 2u < Triangles.size(); Index += 3u)
    {
        const SkinVertex& First  = Vertices[Triangles[Index]];
        const SkinVertex& Second = Vertices[Triangles[Index + 1u]];
        const SkinVertex& Third  = Vertices[Triangles[Index + 2u]];
        const Axis3D      Face   = EvaluateCross((Second.Position - First.Position) * 1000.0f, (Third.Position - First.Position) * 1000.0f);
        const double      Area   = std::sqrt(static_cast<double>(EvaluateDot(Face, Face)));
        Whole += Area;
        if (EvaluateDot(Face, First.Normal + Second.Normal + Third.Normal) < 0.0f) Folded += Area;
    }
    Result.FoldedShare = Whole > 0.0 ? static_cast<float>(Folded / Whole) : 0.0f;
    const int64_t Characteristic = static_cast<int64_t>(Result.VertexCount) - static_cast<int64_t>(EdgeCount) + static_cast<int64_t>(Result.TriangleCount);
    Result.Genus = static_cast<int32_t>((2 * static_cast<int64_t>(Result.PartCount) - Characteristic) / 2);
    return Result;
}

} // namespace Frontier::GeometrySpace::Contiguous
