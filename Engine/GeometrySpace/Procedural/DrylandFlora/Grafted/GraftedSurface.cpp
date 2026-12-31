/*============================================================================================================================================
                                                             GRAFTEDSURFACE.CPP
============================================================================================================================================*/
// 🧩 Path integration, seats and stitching. Every operation keeps the surface closed once all seats are used

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedSurface.h"

#include <algorithm>
#include <cmath>
#include <utility>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Shares of the outline length at which its corners lie, starting where the outline crosses the Side axis of the station.
[[nodiscard]] std::vector<float> MeasureOutline(const PolygonSurface& Surface, const GraftSeat& Seat, const AxisStation& Station, float& Start)
{
    const std::size_t  Count = Seat.Corners.size();
    std::vector<float> Shares(Count + 1u, 0.0f);
    std::vector<float> Angles(Count, 0.0f);
    for (std::size_t Index = 0u; Index < Count; ++Index)
    {
        const Axis3D First  = Surface.Vertices[Seat.Corners[Index]].Position;
        const Axis3D Second = Surface.Vertices[Seat.Corners[(Index + 1u) % Count]].Position;
        const Axis3D Offset = First - Seat.Centre;
        Angles[Index]       = std::atan2(EvaluateDot(Offset, Station.Rise), EvaluateDot(Offset, Station.Side));
        Shares[Index + 1u]  = Shares[Index] + std::max(1.0e-9f, EvaluateLength(Second - First));
    }
    const float Total = Shares.back();
    for (float& Share : Shares) Share /= Total;

    Start      = 0.0f;
    float Best = 1.0e9f;
    for (std::size_t Index = 0u; Index < Count; ++Index)
    {
        const float First  = Angles[Index];
        const float Second = Angles[(Index + 1u) % Count];
        if (First <= 0.0f && Second > 0.0f && Second - First < π)
        {
            Start = Blend(Shares[Index], Shares[Index + 1u], -First / std::max(1.0e-6f, Second - First));
            return Shares;
        }
        if (std::abs(First) < Best)
        {
            Best  = std::abs(First);
            Start = Shares[Index];
        }
    }
    return Shares;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        AXIS PATH
//------------------------------------------------------------------------------------------------------------------------

AxisPath AxisPath::Trace(Axis3D Origin, Axis3D Normal, Axis3D SideReference, const AxisCourse& Course, GrowthRandom& Random)
{
    AxisPath       Path {};
    const uint32_t Steps  = std::max(2u, Course.StepCount);
    const float    Stride = Course.Length / static_cast<float>(Steps);
    const float    Ease   = Course.EaseLength / std::max(1.0e-6f, Course.Length);
    Axis3D         Side   = NormalizeAxis(RejectFrom(SideReference, Normal), SelectPerpendicular(Normal));
    Axis3D         Drift  = NormalizeAxis(Course.Aim, SkywardAxis);
    Axis3D         Position = Origin;
    Axis3D         Swerve   { Random.NextSigned(), Random.NextSigned(), Random.NextSigned() };
    Path.Stations.reserve(Steps + 1u);
    for (uint32_t Step = 0u; Step <= Steps; ++Step)
    {
        const float  Along   = static_cast<float>(Step) / static_cast<float>(Steps);
        const float  Joint   = Ease > 0.0f ? EvaluateRamp(0.0f, Ease, Along) : 1.0f;
        const Axis3D Heading = NormalizeAxis(Blend(Normal, Drift, Joint), Drift);
        Side                 = NormalizeAxis(RejectFrom(Side, Heading), SelectPerpendicular(Heading));
        Path.Stations.push_back({ Position, Heading, Side, EvaluateCross(Heading, Side), Along, Stride * static_cast<float>(Step) });
        Position = Position + Heading * Stride;

        // 📝 Integrate gravity and a smooth random swerve on the free direction, independent of the joint
        const float Onset = Course.FallOnset;
        const float Turn  = Course.Fall * (std::pow(std::min(1.0f, Along + 1.0f / static_cast<float>(Steps)), Onset) - std::pow(Along, Onset));
        Drift             = Arboreal::SteerToward(Drift, Turn > 0.0f ? -SkywardAxis : SkywardAxis, std::abs(Turn));
        if (Course.Wander > 0.0f)
        {
            Swerve = Swerve * 0.72f + Axis3D { Random.NextSigned(), Random.NextSigned(), Random.NextSigned() } * 0.62f;
            Drift  = NormalizeAxis(Drift + Swerve * (Course.Wander * 10.0f / static_cast<float>(Steps)), Drift);
        }
    }
    return Path;
}

AxisStation AxisPath::Interpolate(float Arc) const noexcept
{
    const float       Length   = std::max(1.0e-9f, QueryLength());
    const float       Cursor   = Saturate(Arc / Length) * static_cast<float>(Stations.size() - 1u);
    const std::size_t Index    = std::min(static_cast<std::size_t>(Cursor), Stations.size() - 2u);
    const float       Weight   = Cursor - static_cast<float>(Index);
    const AxisStation& First   = Stations[Index];
    const AxisStation& Second  = Stations[Index + 1u];
    AxisStation        Station {};
    Station.Position = Blend(First.Position, Second.Position, Weight) + First.Heading * std::max(0.0f, Arc - Length);
    Station.Heading  = NormalizeAxis(Blend(First.Heading, Second.Heading, Weight), First.Heading);
    Station.Side     = NormalizeAxis(RejectFrom(Blend(First.Side, Second.Side, Weight), Station.Heading), First.Side);
    Station.Rise     = EvaluateCross(Station.Heading, Station.Side);
    Station.Along    = Saturate(Arc / Length);
    Station.Arc      = Arc;
    return Station;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          SEATS
//------------------------------------------------------------------------------------------------------------------------

GraftSeat GraftedSurface::MeasureSeat(std::vector<uint32_t> Corners) const
{
    GraftSeat Seat {};
    Seat.Corners      = std::move(Corners);
    const float Share = 1.0f / static_cast<float>(Seat.Corners.size());
    for (const uint32_t Corner : Seat.Corners) Seat.Centre = Seat.Centre + Surface.Vertices[Corner].Position * Share;
    Axis3D Area {};
    for (std::size_t Index = 0u; Index < Seat.Corners.size(); ++Index)
    {
        const Axis3D First  = Surface.Vertices[Seat.Corners[Index]].Position - Seat.Centre;
        const Axis3D Second = Surface.Vertices[Seat.Corners[(Index + 1u) % Seat.Corners.size()]].Position - Seat.Centre;
        Area                = Area + EvaluateCross(First, Second);
        Seat.Radius        += EvaluateLength(First) * Share;
    }
    Seat.Normal = ResolveDirection(Area, SkywardAxis);
    return Seat;
}

GraftSeat GraftedSurface::OpenSeat(LoftGrid& Grid, int32_t Row, int32_t Column, uint32_t RowSpan, uint32_t ColumnSpan)
{
    if (Row < 0 || Row + static_cast<int32_t>(RowSpan) >= static_cast<int32_t>(Grid.Rows) || ColumnSpan >= Grid.Columns) return {};
    for (uint32_t Up = 0u; Up < RowSpan; ++Up)
    {
        for (uint32_t Across = 0u; Across < ColumnSpan; ++Across)
        {
            if (Grid.Opened[(static_cast<uint32_t>(Row) + Up) * Grid.Columns + Grid.Wrap(Column + static_cast<int32_t>(Across))] != 0u) return {};
        }
    }
    for (uint32_t Up = 0u; Up < RowSpan; ++Up)
    {
        for (uint32_t Across = 0u; Across < ColumnSpan; ++Across)
        {
            Grid.Opened[(static_cast<uint32_t>(Row) + Up) * Grid.Columns + Grid.Wrap(Column + static_cast<int32_t>(Across))] = 1u;
        }
    }

    std::vector<uint32_t> Corners {};
    Corners.reserve(2u * (RowSpan + ColumnSpan));
    // 📝 Cells below a row end on its Lower copy, cells above it begin on its Upper copy
    const auto Select = [&](uint32_t Up, uint32_t Across)
    {
        const std::size_t Position = (static_cast<std::size_t>(Row) + Up) * Grid.Columns + Grid.Wrap(Column + static_cast<int32_t>(Across));
        return Up == 0u ? Grid.Upper[Position] : Grid.Lower[Position];
    };
    for (uint32_t Across = 0u; Across < ColumnSpan; ++Across) Corners.push_back(Select(0u, Across));
    for (uint32_t Up = 0u; Up < RowSpan; ++Up) Corners.push_back(Select(Up, ColumnSpan));
    for (uint32_t Across = ColumnSpan; Across > 0u; --Across) Corners.push_back(Select(RowSpan, Across));
    for (uint32_t Up = RowSpan; Up > 0u; --Up) Corners.push_back(Select(Up, 0u));

    GraftSeat Seat = MeasureSeat(std::move(Corners));
    Seat.Turn      = (static_cast<float>(Grid.Wrap(Column)) + 0.5f * static_cast<float>(ColumnSpan)) / static_cast<float>(Grid.Columns);
    Seat.Along     = (static_cast<float>(Row) + 0.5f * static_cast<float>(RowSpan)) / static_cast<float>(Grid.Rows - 1u);
    return Seat;
}

GraftSeat GraftedSurface::ClaimSeat(LoftGrid& Grid, float Row, float Turn, uint32_t RowSpan, uint32_t ColumnSpan, uint32_t Reach)
{
    const int32_t WantedRow    = static_cast<int32_t>(std::lround(Row - 0.5f * static_cast<float>(RowSpan)));
    const int32_t WantedColumn = static_cast<int32_t>(std::lround(Turn * static_cast<float>(Grid.Columns) - 0.5f * static_cast<float>(ColumnSpan)));
    for (uint32_t Distance = 0u; Distance <= Reach; ++Distance)
    {
        const int32_t Span = static_cast<int32_t>(Distance);
        for (int32_t Up = 0; Up <= Span; ++Up)
        {
            const int32_t Across = Span - Up;
            for (const auto& [RowSign, ColumnSign] : { std::pair { 1, 1 }, std::pair { 1, -1 }, std::pair { -1, 1 }, std::pair { -1, -1 } })
            {
                GraftSeat Seat = OpenSeat(Grid, WantedRow + RowSign * Up, WantedColumn + ColumnSign * Across, RowSpan, ColumnSpan);
                if (!Seat.Vacant()) return Seat;
                if (Up == 0 && RowSign < 0) break;
            }
        }
    }
    return {};
}

GraftSeat GraftedSurface::OpenTip(LoftGrid& Grid)
{
    std::vector<uint32_t> Corners(Grid.Lower.end() - Grid.Columns, Grid.Lower.end());
    GraftSeat             Seat = MeasureSeat(std::move(Corners));
    Seat.Along                 = 1.0f;
    return Seat;
}

std::vector<GraftSeat> GraftedSurface::PartTip(const LoftGrid& Grid, std::span<const uint32_t> Cuts) const
{
    const std::size_t      Offset = Grid.Lower.size() - Grid.Columns;
    const uint32_t         Half   = Grid.Columns / 2u;
    std::vector<GraftSeat> Strips {};
    uint32_t               Start  = 0u;
    for (std::size_t Index = 0u; Index <= Cuts.size(); ++Index)
    {
        const uint32_t        Finish = Index < Cuts.size() ? Cuts[Index] : Half;
        std::vector<uint32_t> Corners {};
        for (uint32_t Column = Start; Column <= Finish; ++Column) Corners.push_back(Grid.Lower[Offset + Column]);
        for (uint32_t Column = Finish == Half ? Half + 1u : Grid.Columns - Finish; Column <= Grid.Columns - std::max(1u, Start); ++Column) Corners.push_back(Grid.Lower[Offset + Column]);
        Strips.push_back(MeasureSeat(std::move(Corners)));
        Start = Finish;
    }
    return Strips;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        STITCHING
//------------------------------------------------------------------------------------------------------------------------

std::vector<Axis3D> GraftedSurface::SampleOutline(const GraftSeat& Seat, const AxisStation& Station, uint32_t Columns) const
{
    float                    Start  = 0.0f;
    const std::vector<float> Shares = MeasureOutline(Surface, Seat, Station, Start);
    std::vector<Axis3D>      Outline(Columns);
    for (uint32_t Column = 0u; Column < Columns; ++Column)
    {
        float Share = Start + static_cast<float>(Column) / static_cast<float>(Columns);
        Share      -= std::floor(Share);
        std::size_t Index = 0u;
        while (Index + 2u < Shares.size() && Shares[Index + 1u] < Share) ++Index;
        const float  Weight = Saturate((Share - Shares[Index]) / std::max(1.0e-9f, Shares[Index + 1u] - Shares[Index]));
        const Axis3D First  = Surface.Vertices[Seat.Corners[Index]].Position;
        const Axis3D Second = Surface.Vertices[Seat.Corners[(Index + 1u) % Seat.Corners.size()]].Position;
        Outline[Column]     = Blend(Seat.Centre, Blend(First, Second, Weight), 0.93f);
    }
    return Outline;
}

void GraftedSurface::StitchSeat(const GraftSeat& Seat, const LoftGrid& Grid, const AxisStation& Station)
{
    // 💡 Both loops are measured from the same direction and merged by their share of the outline. Unequal vertex counts meet without a gap
    float                    Start  = 0.0f;
    const std::vector<float> Shares = MeasureOutline(Surface, Seat, Station, Start);
    const uint32_t           Outer  = static_cast<uint32_t>(Seat.Corners.size());
    const uint32_t           Inner  = Grid.Columns;
    uint32_t                 First  = 0u;
    float                    Nearest = 2.0f;
    for (uint32_t Index = 0u; Index < Outer; ++Index)
    {
        float Distance = Shares[Index] - Start;
        Distance       = std::abs(Distance - std::round(Distance));
        if (Distance < Nearest)
        {
            Nearest = Distance;
            First   = Index;
        }
    }
    const auto MeasureOuter = [&](uint32_t Step)
    {
        const uint32_t Index = First + Step;
        const float    Share = Shares[Index % Outer] + static_cast<float>(Index / Outer) - Start;
        return Share - std::round(Shares[First] - Start);
    };
    uint32_t OuterStep = 0u;
    uint32_t InnerStep = 0u;
    while (OuterStep < Outer || InnerStep < Inner)
    {
        const uint32_t OuterHere = Seat.Corners[(First + OuterStep) % Outer];
        const uint32_t InnerHere = Grid.Upper[InnerStep % Inner];
        const float    OuterNext = OuterStep < Outer ? MeasureOuter(OuterStep + 1u) : 9.0f;
        const float    InnerNext = InnerStep < Inner ? static_cast<float>(InnerStep + 1u) / static_cast<float>(Inner) : 9.0f;
        if (OuterStep < Outer && InnerStep < Inner && std::abs(OuterNext - InnerNext) < 0.30f / static_cast<float>(std::max(Outer, Inner)))
        {
            Surface.AppendQuad(OuterHere, Seat.Corners[(First + OuterStep + 1u) % Outer], Grid.Upper[(InnerStep + 1u) % Inner], InnerHere);
            ++OuterStep;
            ++InnerStep;
        }
        else if (OuterNext <= InnerNext)
        {
            Surface.AppendTriangle(OuterHere, Seat.Corners[(First + OuterStep + 1u) % Outer], InnerHere);
            ++OuterStep;
        }
        else
        {
            Surface.AppendTriangle(OuterHere, Grid.Upper[(InnerStep + 1u) % Inner], InnerHere);
            ++InnerStep;
        }
    }
}

void GraftedSurface::CloseTip(LoftGrid& Grid, float Advance)
{
    GraftSeat     Seat = OpenTip(Grid);
    SurfaceVertex Pole = Surface.Vertices[Seat.Corners.front()];
    Pole.Position      = Seat.Centre + Seat.Normal * Advance;
    const uint32_t PoleIndex = Surface.AppendVertex(Pole);
    for (std::size_t Index = 0u; Index < Seat.Corners.size(); ++Index)
    {
        Surface.AppendTriangle(Seat.Corners[Index], Seat.Corners[(Index + 1u) % Seat.Corners.size()], PoleIndex);
    }
}

void GraftedSurface::CloseFoot(LoftGrid& Grid, float Advance)
{
    std::vector<uint32_t> Corners(Grid.Upper.begin(), Grid.Upper.begin() + Grid.Columns);
    const GraftSeat       Seat = MeasureSeat(Corners);
    SurfaceVertex         Pole = Surface.Vertices[Corners.front()];
    Pole.Position              = Seat.Centre - Seat.Normal * Advance;
    const uint32_t PoleIndex   = Surface.AppendVertex(Pole);
    for (std::size_t Index = 0u; Index < Corners.size(); ++Index)
    {
        Surface.AppendTriangle(Corners[(Index + 1u) % Corners.size()], Corners[Index], PoleIndex);
    }
}

void GraftedSurface::CloseSeat(const GraftSeat& Seat)
{
    if (Seat.Vacant()) return;
    SurfaceVertex Pole = Surface.Vertices[Seat.Corners.front()];
    Pole.Position      = Seat.Centre;
    const uint32_t PoleIndex = Surface.AppendVertex(Pole);
    for (std::size_t Index = 0u; Index < Seat.Corners.size(); ++Index)
    {
        Surface.AppendTriangle(Seat.Corners[Index], Seat.Corners[(Index + 1u) % Seat.Corners.size()], PoleIndex);
    }
}

void GraftedSurface::RemoveIdleVertices()
{
    std::vector<uint32_t> Places(Surface.Vertices.size(), VacantCorner);
    for (const Arboreal::SurfaceFace& Face : Surface.Faces)
    {
        for (const uint32_t Corner : Face.Corners)
        {
            if (Corner != VacantCorner) Places[Corner] = 0u;
        }
    }
    uint32_t Kept = 0u;
    for (std::size_t Index = 0u; Index < Places.size(); ++Index)
    {
        if (Places[Index] == VacantCorner) continue;
        Places[Index]            = Kept;
        Surface.Vertices[Kept++] = Surface.Vertices[Index];
    }
    Surface.Vertices.resize(Kept);
    for (Arboreal::SurfaceFace& Face : Surface.Faces)
    {
        for (uint32_t& Corner : Face.Corners)
        {
            if (Corner != VacantCorner) Corner = Places[Corner];
        }
    }
}

void GraftedSurface::EvaluateNormals()
{
    std::vector<SurfaceVertex>& Vertices = Surface.Vertices;
    for (SurfaceVertex& Vertex : Vertices) Vertex.Normal = {};
    for (const Arboreal::SurfaceFace& Face : Surface.Faces)
    {
        const auto& [First, Second, Third, Fourth] = Face.Corners;
        const Axis3D Area = Fourth != VacantCorner ? EvaluateCross(Vertices[Third].Position - Vertices[First].Position, Vertices[Fourth].Position - Vertices[Second].Position)
                                                   : EvaluateCross(Vertices[Second].Position - Vertices[First].Position, Vertices[Third].Position - Vertices[First].Position);
        for (const uint32_t Corner : Face.Corners)
        {
            if (Corner != VacantCorner) Vertices[Corner].Normal = Vertices[Corner].Normal + Area;
        }
    }
    for (SurfaceVertex& Vertex : Vertices) Vertex.Normal = ResolveDirection(Vertex.Normal, SkywardAxis);
}

void GraftedSurface::Finalize(const LoftGrid& Grid)
{
    for (uint32_t Row = 0u; Row + 1u < Grid.Rows; ++Row)
    {
        const std::size_t Low  = static_cast<std::size_t>(Row) * Grid.Columns;
        const std::size_t High = Low + Grid.Columns;
        for (uint32_t Column = 0u; Column < Grid.Columns; ++Column)
        {
            if (Grid.Opened[Low + Column] != 0u) continue;
            const uint32_t Next = (Column + 1u) % Grid.Columns;
            Surface.AppendQuad(Grid.Upper[Low + Column], Grid.Upper[Low + Next], Grid.Lower[High + Next], Grid.Lower[High + Column]);
        }
    }
}

} // namespace Frontier::GeometrySpace::Grafted
