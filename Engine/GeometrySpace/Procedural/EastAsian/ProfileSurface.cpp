/*============================================================================================================================================
                                                             PROFILESURFACE.CPP
============================================================================================================================================*/
// 🧩 Sections, splines and the sweep, turning, course, silhouette and petal authors

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/ProfileSurface.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr float CreaseAngle = 0.60f; // [rad] - Profiles that turn more than this keep a sharp arris

struct ProfileRun
{
    size_t First = 0u; // [idx]
    size_t Final = 0u; // [idx] - Inclusive
};

// Divide a profile wherever it turns sharply, so each run can be shaded smoothly.
[[nodiscard]] std::vector<ProfileRun> PartitionProfile(std::span<const Axis2D> Profile)
{
    std::vector<ProfileRun> Runs {};
    size_t                  First = 0u;
    for (size_t Index = 1u; Index + 1u < Profile.size(); ++Index)
    {
        const Axis2D Before = Profile[Index] - Profile[Index - 1u], After = Profile[Index + 1u] - Profile[Index];
        const float  Turn   = std::fabs(std::atan2(Before.X * After.Y - Before.Y * After.X, EvaluateDot(Before, After)));
        if (Turn < CreaseAngle) continue;
        Runs.push_back({ First, Index });
        First = Index;
    }
    Runs.push_back({ First, Profile.size() - 1u });
    return Runs;
}

template <typename PointType>
[[nodiscard]] std::vector<PointType> SampleCentripetal(std::span<const PointType> Controls, uint32_t Count, bool LoopCondition)
{
    std::vector<PointType> Samples {};
    const int              Size     = static_cast<int>(Controls.size());
    const int              Segments = LoopCondition ? Size : Size - 1;
    const auto             Fetch    = [&](int Index) -> PointType
    {
        if (LoopCondition) return Controls[static_cast<size_t>((Index % Size + Size) % Size)];
        if (Index < 0) return Controls[0] * 2.0f - Controls[1];
        if (Index >= Size) return Controls[static_cast<size_t>(Size - 1)] * 2.0f - Controls[static_cast<size_t>(Size - 2)];
        return Controls[static_cast<size_t>(Index)];
    };
    const auto Spacing = [](PointType A, PointType B) { const PointType D = B - A; return std::max(1.0e-4f, std::pow(EvaluateDot(D, D), 0.25f)); };
    const uint32_t Total = LoopCondition ? Count : Count + 1u;
    Samples.reserve(Total);
    for (uint32_t Step = 0u; Step < Total; ++Step)
    {
        const float     Position = static_cast<float>(Step) / static_cast<float>(Count) * static_cast<float>(Segments);
        const int       Segment  = std::min(Segments - 1, static_cast<int>(Position));
        const float     u        = Position - static_cast<float>(Segment);
        const PointType P0 = Fetch(Segment - 1), P1 = Fetch(Segment), P2 = Fetch(Segment + 1), P3 = Fetch(Segment + 2);
        const float     D0 = Spacing(P0, P1), D1 = Spacing(P1, P2), D2 = Spacing(P2, P3);
        const PointType M1 = ((P1 - P0) * (1.0f / D0) - (P2 - P0) * (1.0f / (D0 + D1)) + (P2 - P1) * (1.0f / D1)) * D1;
        const PointType M2 = ((P2 - P1) * (1.0f / D1) - (P3 - P1) * (1.0f / (D1 + D2)) + (P3 - P2) * (1.0f / D2)) * D1;
        const float     u2 = u * u, u3 = u2 * u;
        Samples.push_back(P1 * (2.0f * u3 - 3.0f * u2 + 1.0f) + M1 * (u3 - 2.0f * u2 + u) + P2 * (3.0f * u2 - 2.0f * u3) + M2 * (u3 - u2));
    }
    return Samples;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       CURVES
//------------------------------------------------------------------------------------------------------------------------

SectionOutline FormulateRectangleSection(float Breadth, float Depth, float Chamfer)
{
    const float X = Breadth * 0.5f, Y = Depth * 0.5f;
    const float C = Chamfer >= 0.0f ? Chamfer : std::min(Breadth, Depth) * 0.12f;
    return { { { -X + C, -Y }, { X - C, -Y }, { X, -Y + C }, { X, Y - C }, { X - C, Y }, { -X + C, Y }, { -X, Y - C }, { -X, -Y + C } }, { 1u, 1u, 1u, 1u, 1u, 1u, 1u, 1u } };
}

SectionOutline FormulateEllipseSection(float RadiusX, float RadiusY, uint32_t Divisions)
{
    SectionOutline Section {};
    for (uint32_t Index = 0u; Index < Divisions; ++Index)
    {
        const float θ = τ * static_cast<float>(Index) / static_cast<float>(Divisions);
        Section.Points.push_back({ RadiusX * std::cos(θ), RadiusY * std::sin(θ) });
        Section.Creases.push_back(0u);
    }
    return Section;
}

SectionOutline FormulateMouldedSection(float Breadth, float Depth)
{
    const float X = Breadth * 0.5f, Y = Depth * 0.5f, C = std::min(Breadth, Depth) * 0.1f;
    SectionOutline Section { { { -X + C, -Y }, { X - C, -Y }, { X, -Y + C }, { X, -Depth * 0.27f }, { X - Breadth * 0.12f, -Depth * 0.23f } }, { 1u, 1u, 1u, 1u, 1u } };
    for (int Step = 0; Step <= 5; ++Step)
    {
        const float θ = -π * 0.5f + π * static_cast<float>(Step) / 5.0f;
        Section.Points.push_back({ X - Breadth * 0.12f + std::cos(θ) * Breadth * 0.16f, std::sin(θ) * Depth * 0.2f });
        Section.Creases.push_back(Step == 0 || Step == 5 ? 1u : 0u);
    }
    for (const Axis2D& Point : { Axis2D { X - Breadth * 0.12f, Depth * 0.23f }, Axis2D { X, Depth * 0.27f }, Axis2D { X, Y - C }, Axis2D { X - C, Y }, Axis2D { -X + C, Y }, Axis2D { -X, Y - C }, Axis2D { -X, -Y + C } })
    {
        Section.Points.push_back(Point);
        Section.Creases.push_back(1u);
    }
    return Section;
}

std::vector<Axis3D> SampleSpline(std::span<const Axis3D> Controls, uint32_t Count, bool LoopCondition) { return SampleCentripetal<Axis3D>(Controls, Count, LoopCondition); }

std::vector<Axis2D> SampleSpline(std::span<const Axis2D> Controls, uint32_t Count) { return SampleCentripetal<Axis2D>(Controls, Count, false); }

std::vector<Axis2D> FormulateVolute(Axis2D Centre, float StartRadius, float FinishRadius, float θ, float TurnCount, uint32_t Count)
{
    std::vector<Axis2D> Points {};
    for (uint32_t Step = 0u; Step <= Count; ++Step)
    {
        const float Fraction = static_cast<float>(Step) / static_cast<float>(Count);
        const float Radius   = StartRadius * std::pow(FinishRadius / StartRadius, Fraction);
        const float Heading  = θ + τ * TurnCount * Fraction;
        Points.push_back({ Centre.X + Radius * std::cos(Heading), Centre.Y + Radius * std::sin(Heading) });
    }
    return Points;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        SWEEPS
//------------------------------------------------------------------------------------------------------------------------

void AuthorSweep(BuildingSurface& Surface, std::span<const Axis3D> Path, const SectionOutline& Section, const SweepDirective& Directive)
{
    const size_t Count = Path.size(), Corners = Section.Points.size();
    if (Count < 2u || Corners < 3u) return;

    // ① One right-handed triple per station: Across × Rise = −Along
    std::vector<Axis3D> Across(Count), Rise(Count), Along(Count);
    std::vector<float>  Travel(Count, 0.0f), Scale(Count, 1.0f);
    Axis3D              Reference = Directive.Upright;
    for (size_t Index = 0u; Index < Count; ++Index)
    {
        const Axis3D Before = Path[Directive.LoopCondition ? (Index + Count - 1u) % Count : (Index == 0u ? 0u : Index - 1u)];
        const Axis3D After  = Path[Directive.LoopCondition ? (Index + 1u) % Count : std::min(Count - 1u, Index + 1u)];
        Along[Index]        = NormalizeAxis(After - Before, { 1.0f, 0.0f, 0.0f });
        Axis3D Side         = EvaluateCross(Along[Index], Reference);
        if (EvaluateLength(Side) < 0.02f) Side = EvaluateCross(Along[Index], std::fabs(Along[Index].X) < 0.8f ? Axis3D { 1.0f, 0.0f, 0.0f } : Axis3D { 0.0f, 1.0f, 0.0f });
        Across[Index] = NormalizeAxis(Side);
        Rise[Index]   = EvaluateCross(Across[Index], Along[Index]);
        if (Index > 0u) Travel[Index] = Travel[Index - 1u] + EvaluateLength(Path[Index] - Path[Index - 1u]);
        Scale[Index] = Blend(1.0f, Directive.FinishScale, std::pow(static_cast<float>(Index) / static_cast<float>(Count - 1u), Directive.ScaleExponent));
    }
    const auto Locate = [&](size_t Station, size_t Corner)
    {
        const Axis2D Point = Section.Points[Corner % Corners] * Scale[Station];
        return Path[Station] + Across[Station] * Point.X + Rise[Station] * Point.Y;
    };

    // ② Walls, one smooth run between creases
    std::vector<size_t> Breaks {};
    for (size_t Corner = 0u; Corner < Corners; ++Corner) if (Section.Creases[Corner] != 0u) Breaks.push_back(Corner);
    if (Breaks.empty()) Breaks.push_back(0u);
    const size_t Stations = Directive.LoopCondition ? Count + 1u : Count;
    const float  Closing  = Directive.LoopCondition ? EvaluateLength(Path[0] - Path[Count - 1u]) : 0.0f;
    for (size_t Break = 0u; Break < Breaks.size(); ++Break)
    {
        const size_t Start  = Breaks[Break];
        const size_t Finish = Break + 1u < Breaks.size() ? Breaks[Break + 1u] : Breaks[0] + Corners;
        float        Girth  = 0.0f;
        uint32_t     Before = 0u;
        for (size_t Corner = Start; Corner <= Finish; ++Corner)
        {
            const uint32_t Row = static_cast<uint32_t>(Surface.Points.size());
            if (Corner > Start) Girth += EvaluateLength(Locate(0u, Corner) - Locate(0u, Corner - 1u));
            for (size_t Station = 0u; Station < Stations; ++Station)
            {
                Surface.AppendPoint(Locate(Station % Count, Corner), Station < Count ? Travel[Station] : Travel[Count - 1u] + Closing, Girth);
            }
            for (uint32_t Station = 0u; Corner > Start && Station + 1u < Stations; ++Station) Surface.AppendQuad(Before + Station, Before + Station + 1u, Row + Station + 1u, Row + Station);
            Before = Row;
        }
    }
    if (Directive.LoopCondition) return;

    // ③ End faces
    for (const size_t Station : { size_t { 0u }, Count - 1u })
    {
        const uint32_t Middle = Surface.AppendPoint(Path[Station], 0.0f, 0.0f, 0.9f);
        for (size_t Corner = 0u; Corner < Corners; ++Corner) Surface.AppendPoint(Locate(Station, Corner), 0.0f, Section.Points[Corner].X, 0.9f);
        for (uint32_t Corner = 0u; Corner < Corners; ++Corner)
        {
            const uint32_t A = Middle + 1u + Corner, B = Middle + 1u + (Corner + 1u) % static_cast<uint32_t>(Corners);
            if (Station == 0u) Surface.AppendTriangle(Middle, A, B);
            else               Surface.AppendTriangle(Middle, B, A);
        }
    }
}

void AuthorTube(BuildingSurface& Surface, std::span<const Axis3D> Path, float Radius, uint32_t Divisions, float FinishScale)
{
    // 📝 A tube has no preferred side, so any reference that is not parallel to its first step will do
    const Axis3D First = NormalizeAxis(Path[1] - Path[0]);
    SweepDirective Directive {};
    Directive.Upright     = std::fabs(First.Z) > 0.8f ? Axis3D { 1.0f, 0.0f, 0.0f } : Axis3D { 0.0f, 0.0f, 1.0f };
    Directive.FinishScale = FinishScale;
    AuthorSweep(Surface, Path, FormulateEllipseSection(Radius, Radius, Divisions), Directive);
}

void AuthorBar(BuildingSurface& Surface, Axis3D Start, Axis3D Finish, float Breadth, float Depth, Axis3D Upright)
{
    const std::array<Axis3D, 2> Path { Start, Finish };
    SweepDirective Directive {};
    Directive.Upright = Upright;
    AuthorSweep(Surface, Path, FormulateRectangleSection(Breadth, Depth), Directive);
}

void AuthorHoop(BuildingSurface& Surface, Axis3D Centre, Axis3D Spindle, float Radius, float WireRadius, uint32_t Divisions)
{
    const Axis3D Turn  = NormalizeAxis(Spindle);
    const Axis3D First = NormalizeAxis(EvaluateCross(Turn, std::fabs(Turn.X) < 0.8f ? Axis3D { 1.0f, 0.0f, 0.0f } : Axis3D { 0.0f, 1.0f, 0.0f }));
    const Axis3D Second = EvaluateCross(Turn, First);
    std::vector<Axis3D> Path {};
    for (uint32_t Step = 0u; Step < Divisions; ++Step)
    {
        const float θ = τ * static_cast<float>(Step) / static_cast<float>(Divisions);
        Path.push_back(Centre + (First * std::cos(θ) + Second * std::sin(θ)) * Radius);
    }
    SweepDirective Directive {};
    Directive.Upright       = Turn;
    Directive.LoopCondition = true;
    AuthorSweep(Surface, Path, FormulateEllipseSection(WireRadius, WireRadius, 8u), Directive);
}

void AuthorEllipsoid(BuildingSurface& Surface, Axis3D Centre, Axis3D Radii, uint32_t Divisions)
{
    Surface.AppendPatch(Divisions, Divisions / 2u, τ * Radii.X, π * Radii.Z, [&](float s, float t)
    {
        const float θ = τ * s, ϕ = π * (t - 0.5f);
        return Centre + Axis3D { Radii.X * std::cos(θ) * std::cos(ϕ), Radii.Y * std::sin(θ) * std::cos(ϕ), Radii.Z * std::sin(ϕ) };
    });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  TURNINGS AND COURSES
//------------------------------------------------------------------------------------------------------------------------

void AuthorTurning(BuildingSurface& Surface, Axis3D Centre, std::span<const Axis2D> Profile, const TurningDirective& Directive, Axis3D Spindle)
{
    const Axis3D Turn   = NormalizeAxis(Spindle);
    const Axis3D First  = NormalizeAxis(EvaluateCross(std::fabs(Turn.Y) < 0.8f ? Axis3D { 0.0f, 1.0f, 0.0f } : Axis3D { 1.0f, 0.0f, 0.0f }, Turn));
    const Axis3D Second = EvaluateCross(Turn, First);
    std::vector<Axis2D> Closed(Profile.begin(), Profile.end());
    if (Closed.front().X > 1.0e-5f) Closed.insert(Closed.begin(), { 0.0f, Closed.front().Y });
    if (Closed.back().X > 1.0e-5f) Closed.push_back({ 0.0f, Closed.back().Y });
    for (const ProfileRun& Run : PartitionProfile(Closed))
    {
        float Length = 0.0f, Widest = 0.0f;
        for (size_t Index = Run.First; Index <= Run.Final; ++Index)
        {
            Widest = std::max(Widest, Closed[Index].X);
            if (Index > Run.First) Length += std::sqrt(EvaluateDot(Closed[Index] - Closed[Index - 1u], Closed[Index] - Closed[Index - 1u]));
        }
        const uint32_t Rows = static_cast<uint32_t>(Run.Final - Run.First);
        Surface.AppendPatch(Directive.SectorCount, Rows, τ * Widest, Length, [&](float s, float t)
        {
            const Axis2D Point = Closed[Run.First + static_cast<size_t>(t * static_cast<float>(Rows) + 0.5f)];
            const float  θ     = s >= 1.0f ? 0.0f : τ * s;
            const float  Lobe  = Directive.LobeCount == 0u ? 1.0f : 1.0f - Directive.LobeDepth * (1.0f - std::fabs(std::cos(θ * static_cast<float>(Directive.LobeCount) * 0.5f)));
            return Centre + (First * std::cos(θ) + Second * std::sin(θ)) * (Point.X * Lobe) + Turn * Point.Y;
        });
    }
}

void AuthorCourse(BuildingSurface& Surface, const PlanFigure& Plan, std::span<const Axis2D> Profile)
{
    const uint32_t Count = Plan.CountCorners();

    // ① Smooth plans share points across sides; creased corners start a fresh run
    std::vector<uint32_t> Breaks = Plan.ListPostCorners();
    if (Breaks.empty()) Breaks.push_back(0u);
    for (const ProfileRun& Run : PartitionProfile(Profile))
    {
        const uint32_t Rows = static_cast<uint32_t>(Run.Final - Run.First);
        for (size_t Break = 0u; Break < Breaks.size(); ++Break)
        {
            const uint32_t Start   = Breaks[Break];
            const uint32_t Columns = (Break + 1u < Breaks.size() ? Breaks[Break + 1u] : Breaks[0] + Count) - Start;
            float          Breadth = 0.0f;
            for (uint32_t Side = 0u; Side < Columns; ++Side) Breadth += Plan.MeasureSide(Start + Side);
            Surface.AppendPatch(Columns, Rows, Breadth, std::fabs(Profile[Run.Final].Y - Profile[Run.First].Y) + std::fabs(Profile[Run.Final].X - Profile[Run.First].X), [&](float s, float t)
            {
                const Axis2D Point = Profile[Run.First + static_cast<size_t>(t * static_cast<float>(Rows) + 0.5f)];
                return Plan.LocateCorner(Start + static_cast<uint32_t>(s * static_cast<float>(Columns) + 0.5f), Point.X, Point.Y);
            });
        }
    }

    // ② Level faces above and below
    for (const bool UpperCondition : { false, true })
    {
        const Axis2D   Edge   = UpperCondition ? Profile.back() : Profile.front();
        Axis3D         Centre {};
        for (uint32_t Corner = 0u; Corner < Count; ++Corner) Centre = Centre + Plan.LocateCorner(Corner, Edge.X, Edge.Y) * (1.0f / static_cast<float>(Count));
        const uint32_t Middle = Surface.AppendPoint(Centre, 0.0f, 0.0f);
        for (uint32_t Corner = 0u; Corner < Count; ++Corner)
        {
            const Axis3D Point = Plan.LocateCorner(Corner, Edge.X, Edge.Y);
            Surface.AppendPoint(Point, Point.X, Point.Y);
        }
        for (uint32_t Corner = 0u; Corner < Count; ++Corner)
        {
            const uint32_t A = Middle + 1u + Corner, B = Middle + 1u + (Corner + 1u) % Count;
            if (UpperCondition) Surface.AppendTriangle(Middle, A, B);
            else                Surface.AppendTriangle(Middle, B, A);
        }
    }
}

void AuthorSilhouette(BuildingSurface& Surface, const PlaneSeat& Seat, std::span<const Axis2D> Lower, std::span<const Axis2D> Upper, float Thickness)
{
    const uint32_t Columns = static_cast<uint32_t>(std::min(Lower.size(), Upper.size())) - 1u;
    const float    Breadth = std::fabs(Lower.back().X - Lower.front().X), Half = Thickness * 0.5f;
    const auto     Pick    = [&](std::span<const Axis2D> Edge, float s) { return Edge[static_cast<size_t>(s * static_cast<float>(Columns) + 0.5f)]; };
    const auto     Face    = [&](float s, float t, float Side)
    {
        const Axis2D Point = Pick(Lower, s) * (1.0f - t) + Pick(Upper, s) * t;
        return Seat.Locate(Point.X, Point.Y, Side);
    };
    const float Height = std::fabs(Upper[Columns / 2u].Y - Lower[Columns / 2u].Y);
    Surface.AppendPatch(Columns, 3u, Breadth, Height, [&](float s, float t) { return Face(s, t, Half); });
    Surface.AppendPatch(Columns, 3u, Breadth, Height, [&](float s, float t) { return Face(1.0f - s, t, -Half); });
    Surface.AppendPatch(Columns, 1u, Breadth, Thickness, [&](float s, float t) { return Face(s, 0.0f, Blend(-Half, Half, t)); });
    Surface.AppendPatch(Columns, 1u, Breadth, Thickness, [&](float s, float t) { return Face(s, 1.0f, Blend(Half, -Half, t)); });
    Surface.AppendPatch(1u, 3u, Thickness, Height, [&](float s, float t) { return Face(0.0f, t, Blend(-Half, Half, s)); });
    Surface.AppendPatch(1u, 3u, Thickness, Height, [&](float s, float t) { return Face(1.0f, t, Blend(Half, -Half, s)); });
}

std::vector<uint32_t> PartitionOutline(std::span<const Axis2D> Outline)
{
    std::vector<uint32_t> Remaining(Outline.size()), Corners {};
    for (uint32_t Index = 0u; Index < Remaining.size(); ++Index) Remaining[Index] = Index;
    const auto Turn = [&](uint32_t A, uint32_t B, uint32_t C) { return (Outline[B].X - Outline[A].X) * (Outline[C].Y - Outline[A].Y) - (Outline[B].Y - Outline[A].Y) * (Outline[C].X - Outline[A].X); };
    size_t Idle = 0u;
    for (size_t Cursor = 0u; Remaining.size() > 3u && Idle <= Remaining.size();)
    {
        const size_t   Count = Remaining.size();
        const uint32_t A = Remaining[(Cursor + Count - 1u) % Count], B = Remaining[Cursor % Count], C = Remaining[(Cursor + 1u) % Count];
        bool EarCondition = Turn(A, B, C) > 0.0f;
        for (size_t Index = 0u; EarCondition && Index < Count; ++Index)
        {
            const uint32_t Other = Remaining[Index];
            if (Other == A || Other == B || Other == C) continue;
            EarCondition = !(Turn(A, B, Other) >= 0.0f && Turn(B, C, Other) >= 0.0f && Turn(C, A, Other) >= 0.0f);
        }
        if (!EarCondition)
        {
            Cursor = (Cursor + 1u) % Count;
            ++Idle;
            continue;
        }
        Corners.insert(Corners.end(), { A, B, C });
        Remaining.erase(Remaining.begin() + static_cast<std::ptrdiff_t>(Cursor % Count));
        Cursor = Cursor % Remaining.size();
        Idle   = 0u;
    }
    if (Remaining.size() == 3u) Corners.insert(Corners.end(), { Remaining[0], Remaining[1], Remaining[2] });
    return Corners;
}

void AuthorLotusRing(BuildingSurface& Surface, uint32_t PetalCount, float Radius, float Height, float PetalLength, float Direction, float Flare, float Belly)
{
    const float HalfAngle = π / static_cast<float>(PetalCount) * 1.05f;
    for (uint32_t Petal = 0u; Petal < PetalCount; ++Petal)
    {
        const float Middle = τ * static_cast<float>(Petal) / static_cast<float>(PetalCount);
        const auto  Locate = [&](float s, float t)
        {
            const float Side   = Direction > 0.0f ? s * 2.0f - 1.0f : 1.0f - s * 2.0f; // 📝 Falling petals are walked the other way so they still face out
            const float Narrow = t < 0.55f ? 1.0f : std::sqrt(std::max(0.0f, 1.0f - std::pow((t - 0.55f) / 0.45f, 2.2f)));
            const float θ      = Middle + Side * HalfAngle * Narrow;
            const float Reach  = Radius + Belly * std::sin(π * Saturate(t * 0.85f + 0.08f)) * (0.35f + 0.65f * std::sqrt(std::max(0.0f, 1.0f - Side * Side))) + Flare * t * t;
            return Axis3D { Reach * std::cos(θ), Reach * std::sin(θ), Height + Direction * t * PetalLength };
        };
        AuthorSheet(Surface, 8u, 8u, 2.0f * HalfAngle * Radius, PetalLength, std::max(0.0006f, PetalLength * 0.10f), false, Locate);
    }
}

void AuthorLotusCourse(BuildingSurface& Surface, const PlanFigure& Plan, uint32_t PetalCount, float Offset, float Height, float PetalLength, float Direction, float Flare, float Belly)
{
    if (PetalCount == 0u) return;
    if (Plan.ListPostCorners().size() != Plan.CountCorners())
    {
        AuthorLotusRing(Surface, PetalCount, Plan.MeasureApothem() + Offset, Height, PetalLength, Direction, Flare, Belly);
        return;
    }
    float Perimeter = 0.0f;
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side) Perimeter += Plan.MeasureSide(Side, Offset);
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        const PlaneSeat Seat  = Plan.SeatSide(Side, Offset, Height);
        const float     Run   = Plan.MeasureSide(Side, Offset);
        const uint32_t  Count = std::max(1u, static_cast<uint32_t>(std::lround(static_cast<float>(PetalCount) * Run / Perimeter)));
        const float     Pitch = Run / static_cast<float>(Count);
        for (uint32_t Petal = 0u; Petal <= Count; ++Petal)
        {
            // 📝 The first and last petals fold round the corners, so neighbouring sides share them
            const float Middle = -Run * 0.5f + Pitch * static_cast<float>(Petal);
            const auto  Locate = [&](float s, float t)
            {
                const float Hand   = Direction > 0.0f ? s * 2.0f - 1.0f : 1.0f - s * 2.0f;
                const float Narrow = t < 0.55f ? 1.0f : std::sqrt(std::max(0.0f, 1.0f - std::pow((t - 0.55f) / 0.45f, 2.2f)));
                const float Reach  = Belly * std::sin(π * Saturate(t * 0.85f + 0.08f)) * (0.35f + 0.65f * std::sqrt(std::max(0.0f, 1.0f - Hand * Hand))) + Flare * t * t;
                const float X      = Middle + Hand * Narrow * Pitch * 0.52f, Limit = Run * 0.5f + Reach;
                return Seat.Locate(std::clamp(X, -Limit, Limit), Direction * t * PetalLength, Reach);
            };
            AuthorSheet(Surface, 8u, 8u, Pitch, PetalLength, std::max(0.0006f, PetalLength * 0.10f), false, Locate);
        }
    }
}

} // namespace Frontier::GeometrySpace::EastAsian
