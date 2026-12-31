/*============================================================================================================================================
                                                             TIMBERJOINERY.CPP
============================================================================================================================================*/
// 🧩 Lattice layouts and the admission of joined members into the building register

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/TimberJoinery.h"

#include <tuple>

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr std::array<Axis3D, 3> WorldDirections { Axis3D { 1.0f, 0.0f, 0.0f }, Axis3D { 0.0f, 1.0f, 0.0f }, Axis3D { 0.0f, 0.0f, 1.0f } };

// Split a convex opening again and again to craze it like ice.
void SplitIce(std::vector<LatticeBar>& Bars, const std::vector<Axis2D>& Loop, float SmallestArea, uint32_t Depth, ConstructionRandom& Random)
{
    float Area = 0.0f;
    const size_t Count = Loop.size();
    for (size_t Index = 0u; Index < Count; ++Index) Area += Loop[Index].X * Loop[(Index + 1u) % Count].Y - Loop[(Index + 1u) % Count].X * Loop[Index].Y;
    if (Depth == 0u || std::fabs(Area) * 0.5f < SmallestArea) return;
    const auto Length = [&](size_t Side) { const Axis2D Run = Loop[(Side + 1u) % Count] - Loop[Side]; return std::hypot(Run.X, Run.Y); };
    size_t Longest = 0u;
    for (size_t Side = 1u; Side < Count; ++Side) if (Length(Side) > Length(Longest)) Longest = Side;
    size_t Second = (Longest + Count / 2u) % Count;
    for (size_t Side = 0u; Side < Count; ++Side)
    {
        const bool Touching = Side == Longest || (Count > 3u && (Side == (Longest + 1u) % Count || Side == (Longest + Count - 1u) % Count));
        if (!Touching && Length(Side) > Length(Second)) Second = Side;
    }
    const auto   Along = [&](size_t Side, float Fraction) { return Loop[Side] * (1.0f - Fraction) + Loop[(Side + 1u) % Count] * Fraction; };
    const Axis2D P = Along(Longest, Random.NextBetween(0.3f, 0.7f)), Q = Along(Second, Random.NextBetween(0.3f, 0.7f));
    Bars.push_back({ P, Q });
    std::vector<Axis2D> First { P }, Other { Q };
    for (size_t Corner = (Longest + 1u) % Count; Corner != (Second + 1u) % Count; Corner = (Corner + 1u) % Count) First.push_back(Loop[Corner]);
    First.push_back(Q);
    for (size_t Corner = (Second + 1u) % Count; Corner != (Longest + 1u) % Count; Corner = (Corner + 1u) % Count) Other.push_back(Loop[Corner]);
    Other.push_back(P);
    SplitIce(Bars, First, SmallestArea, Depth - 1u, Random);
    SplitIce(Bars, Other, SmallestArea, Depth - 1u, Random);
}

// Clip an endless line to the opening. Returns false when it misses.
[[nodiscard]] bool ClipLine(Axis2D Point, Axis2D Heading, float X, float Y, LatticeBar& Bar)
{
    float Low = -1.0e9f, High = 1.0e9f;
    for (const auto& [Position, Slope, Limit] : { std::tuple { Point.X, Heading.X, X }, std::tuple { Point.Y, Heading.Y, Y } })
    {
        if (std::fabs(Slope) < 1.0e-9f)
        {
            if (std::fabs(Position) > Limit) return false;
            continue;
        }
        const float A = (-Limit - Position) / Slope, B = (Limit - Position) / Slope;
        Low  = std::max(Low, std::min(A, B));
        High = std::min(High, std::max(A, B));
    }
    if (High - Low < 1.0e-4f) return false;
    Bar = { Point + Heading * Low, Point + Heading * High };
    return true;
}

// Corner points of one run of a plan, from one creased corner to the next.
[[nodiscard]] std::vector<std::vector<Axis3D>> TraceSides(const PlanFigure& Plan, float Offset, float Height)
{
    std::vector<std::vector<Axis3D>> Runs {};
    const std::vector<uint32_t>      Posts = Plan.ListPostCorners();
    const uint32_t                   Count = Plan.CountCorners();
    if (Posts.empty())
    {
        Runs.emplace_back();
        for (uint32_t Corner = 0u; Corner < Count; ++Corner) Runs.back().push_back(Plan.LocateCorner(Corner, Offset, Height));
        return Runs;
    }
    for (size_t Post = 0u; Post < Posts.size(); ++Post)
    {
        const uint32_t Finish = Post + 1u < Posts.size() ? Posts[Post + 1u] : Posts[0] + Count;
        Runs.emplace_back();
        for (uint32_t Corner = Posts[Post]; Corner <= Finish; ++Corner) Runs.back().push_back(Plan.LocateCorner(Corner, Offset, Height));
    }
    return Runs;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        LATTICES
//------------------------------------------------------------------------------------------------------------------------

const char* DescribeLattice(LatticeCategory Category) noexcept
{
    static constexpr const char* Names[] { "stepped brocade", "cracked ice", "water chestnut", "meander fret", "lantern light", "upright sticks", "square grid", "tortoise shell" };
    return Names[static_cast<size_t>(Category)];
}

std::vector<LatticeBar> FormulateLattice(LatticeCategory Category, float Width, float Height, ConstructionRandom& Random)
{
    const float             X = Width * 0.5f, Y = Height * 0.5f;
    std::vector<LatticeBar> Bars {};
    const auto Line      = [&](float X0, float Y0, float X1, float Y1) { Bars.push_back({ { X0, Y0 }, { X1, Y1 } }); };
    const auto Rectangle = [&](float A, float B) { Line(-A, -B, A, -B); Line(-A, B, A, B); Line(-A, -B, -A, B); Line(A, -B, A, B); };
    switch (Category)
    {
        case LatticeCategory::SteppedBrocade:
        {
            const int Count = Height > Width * 1.25f ? 3 : 2;
            for (int Step = 1; Step <= Count; ++Step)
            {
                const float Inner = 1.0f - static_cast<float>(Step) / (static_cast<float>(Count) + 0.9f), Outer = 1.0f - static_cast<float>(Step - 1) / (static_cast<float>(Count) + 0.9f);
                Rectangle(X * Inner, Y * Inner);
                for (const float Tie : { -0.42f, 0.0f, 0.42f })
                {
                    if ((Step % 2 == 1) == (Tie == 0.0f)) continue;
                    for (const float Side : { -1.0f, 1.0f })
                    {
                        Line(Tie * X * Inner, Side * Y * Inner, Tie * X * Inner, Side * Y * Outer);
                        Line(Side * X * Inner, Tie * Y * Inner, Side * X * Outer, Tie * Y * Inner);
                    }
                }
            }
            break;
        }
        case LatticeCategory::CrackedIce:
            SplitIce(Bars, { { -X, -Y }, { X, -Y }, { X, Y }, { -X, Y } }, Width * Height / 26.0f, 6u, Random);
            break;
        case LatticeCategory::WaterChestnut:
        {
            const float Pitch = Width / 4.0f, Rise = Pitch * 1.4f;
            const int   Reach = static_cast<int>(std::ceil(Height / Rise)) + 4;
            for (const float Lean : { 1.0f, -1.0f })
            {
                for (int Step = -Reach; Step <= Reach; ++Step)
                {
                    LatticeBar Bar {};
                    if (ClipLine({ 0.0f, static_cast<float>(Step) * Rise }, { 1.0f, Lean * 1.4f }, X, Y, Bar) && std::hypot(Bar.Finish.X - Bar.Start.X, Bar.Finish.Y - Bar.Start.Y) > Width * 0.12f) Bars.push_back(Bar);
                }
            }
            break;
        }
        case LatticeCategory::MeanderFret:
        {
            const float B = std::min(Width, Height) * 0.17f;
            Rectangle(X - B, Y - B);
            for (const float SX : { -1.0f, 1.0f })
            {
                for (const float SY : { -1.0f, 1.0f })
                {
                    Line(SX * (X - B * 2.4f), SY * Y, SX * (X - B * 2.4f), SY * (Y - B));
                    Line(SX * X, SY * (Y - B * 2.4f), SX * (X - B), SY * (Y - B * 2.4f));
                    Line(SX * (X - B), SY * (Y - B * 2.6f), SX * (X - B * 2.2f), SY * (Y - B * 2.6f));
                    Line(SX * (X - B * 2.2f), SY * (Y - B * 2.6f), SX * (X - B * 2.2f), SY * (Y - B * 1.7f));
                }
            }
            Line(0.0f, Y, 0.0f, Y - B);
            Line(0.0f, -Y, 0.0f, -Y + B);
            break;
        }
        case LatticeCategory::LanternLight:
        {
            const float A = X * 0.52f, B = Y * 0.56f;
            Rectangle(A, B);
            for (const float Side : { -1.0f, 1.0f })
            {
                Line(Side * A * 0.5f, B, Side * A * 0.5f, Y);
                Line(Side * A * 0.5f, -B, Side * A * 0.5f, -Y);
                for (const float Tier : { -1.0f, 1.0f })
                {
                    Line(Side * A, Tier * B * 0.45f, Side * X, Tier * B * 0.45f);
                    Line(Side * A * 1.5f, Tier * B * 0.45f, Side * A * 1.5f, Tier * Y);
                }
            }
            break;
        }
        case LatticeCategory::UprightSticks:
        {
            const int Count = std::max(4, static_cast<int>(std::lround(6.0f * Width / std::max(Height, Width * 0.6f)) + 3));
            for (int Step = 1; Step < Count; ++Step) Line(Blend(-X, X, static_cast<float>(Step) / static_cast<float>(Count)), -Y, Blend(-X, X, static_cast<float>(Step) / static_cast<float>(Count)), Y);
            for (const float Tier : { -0.62f, -0.5f, 0.5f, 0.62f }) Line(-X, Tier * Y, X, Tier * Y);
            break;
        }
        case LatticeCategory::SquareGrid:
        {
            const int Columns = std::max(2, static_cast<int>(std::lround(Width / std::min(Width, Height) * 3.0f))), Rows = std::max(2, static_cast<int>(std::lround(Height / std::min(Width, Height) * 3.0f)));
            for (int Step = 1; Step < Columns; ++Step) Line(Blend(-X, X, static_cast<float>(Step) / static_cast<float>(Columns)), -Y, Blend(-X, X, static_cast<float>(Step) / static_cast<float>(Columns)), Y);
            for (int Step = 1; Step < Rows; ++Step) Line(-X, Blend(-Y, Y, static_cast<float>(Step) / static_cast<float>(Rows)), X, Blend(-Y, Y, static_cast<float>(Step) / static_cast<float>(Rows)));
            break;
        }
        case LatticeCategory::TortoiseHexagon:
        {
            const float Side = Width / 5.2f, Rise = Side * std::sqrt(3.0f) * 0.5f;
            const int   Rows = static_cast<int>(std::ceil(Y / Rise)) + 1;
            for (int Column = -3; Column <= 3; ++Column)
            {
                for (int Row = -Rows; Row <= Rows; ++Row)
                {
                    if ((Column + Row) % 2 != 0) continue;
                    const Axis2D Centre { static_cast<float>(Column) * Side * 1.5f, static_cast<float>(Row) * Rise };
                    for (int Spoke = 0; Spoke < 3; ++Spoke) // 📝 Three edges per cell; its neighbours supply the others
                    {
                        const float θ = π / 3.0f * static_cast<float>(Spoke);
                        const Axis2D A { Centre.X + Side * std::cos(θ), Centre.Y + Side * std::sin(θ) }, B { Centre.X + Side * std::cos(θ + π / 3.0f), Centre.Y + Side * std::sin(θ + π / 3.0f) };
                        LatticeBar Bar {};
                        const Axis2D Run = B - A;
                        if (!ClipLine(A, Run, X, Y, Bar)) continue;
                        const auto Fraction = [&](Axis2D Point) { return EvaluateDot(Point - A, Run) / EvaluateDot(Run, Run); };
                        const float Start = std::max(0.0f, Fraction(Bar.Start)), Finish = std::min(1.0f, Fraction(Bar.Finish));
                        if (Finish - Start > 0.05f) Bars.push_back({ A + Run * Start, A + Run * Finish });
                    }
                }
            }
            break;
        }
    }
    return Bars;
}

void AdmitLattice(JoineryBench& Bench, const PlaneSeat& Seat, float Width, float Height, LatticeCategory Category, float BarBreadth, float BarDepth)
{
    const std::vector<LatticeBar> Bars = FormulateLattice(Category, Width, Height, Bench.Random);
    Bench.Assembly.AdmitShaped("Lattice panel", StockCategory::LatticePanel, LoadDuty::Cladding, Seat.Directions(), Bench.Group, Bench.Timber, [&](BuildingSurface& Surface)
    {
        for (const LatticeBar& Bar : Bars)
        {
            // 📝 Every bar runs a little past its ends: halved over a crossing bar, or housed in the surrounding timber
            const Axis2D Run    = Bar.Finish - Bar.Start;
            const float  Length = std::max(1.0e-5f, std::hypot(Run.X, Run.Y));
            const Axis2D Past   = Run * (BarBreadth * 0.6f / Length);
            const Axis2D Start  = Bar.Start - Past, Finish = Bar.Finish + Past;
            const float  Sink   = std::fabs(Run.X) > std::fabs(Run.Y) ? BarDepth * 0.04f : 0.0f;
            AuthorBar(Surface, Seat.Locate(Start.X, Start.Y, -Sink), Seat.Locate(Finish.X, Finish.Y, -Sink), BarBreadth, BarDepth, Seat.Outward);
        }
    });
}

void AdmitLatticeRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float PostBreadth, LatticeCategory Category, float BarBreadth, float BarDepth)
{
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side) AdmitLattice(Bench, Plan.SeatSide(Side, Offset, (Low + High) * 0.5f), Plan.MeasureSide(Side, Offset) - PostBreadth * 0.8f, High - Low, Category, BarBreadth, BarDepth);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    MEMBERS ON A PLAN
//------------------------------------------------------------------------------------------------------------------------

void AdmitPosts(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float Breadth, float UpperOffset)
{
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const PlaneSeat             Seat = Plan.SeatCorner(Corner, Offset, Low);
        const std::array<Axis3D, 2> Path { Plan.LocateCorner(Corner, Offset, Low), Plan.LocateCorner(Corner, UpperOffset, High) };
        SweepDirective              Directive {};
        Directive.Upright = Seat.Outward;
        Bench.Assembly.AdmitShaped("Post", StockCategory::CarvedTimber, LoadDuty::Upright, { Seat.Upright, Seat.Right, Seat.Outward }, Bench.Group, Bench.Timber,
            [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateRectangleSection(Breadth, Breadth), Directive); });
    }
}

void AdmitPosts(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float Breadth) { AdmitPosts(Bench, Plan, Offset, Low, High, Breadth, Offset); }

void AdmitColumns(JoineryBench& Bench, const PlanFigure& Plan, float Low, float High, float Radius, const StockAppearance& Stone)
{
    const float FootHeight = Radius * 1.1f;
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const Axis3D Foot = Plan.LocateCorner(Corner, 0.0f, Low);
        Bench.Assembly.AdmitShaped("Column foot", StockCategory::CarvedStone, LoadDuty::Masonry, WorldDirections, Bench.Group, Stone, [&](BuildingSurface& Surface)
        {
            const std::array<Axis2D, 7> Profile { Axis2D { Radius * 1.75f, 0.0f }, { Radius * 1.75f, FootHeight * 0.32f }, { Radius * 1.5f, FootHeight * 0.38f }, { Radius * 1.62f, FootHeight * 0.62f }, { Radius * 1.5f, FootHeight * 0.86f }, { Radius * 1.3f, FootHeight * 0.95f }, { Radius * 1.3f, FootHeight } };
            AuthorTurning(Surface, Foot, Profile);
        });
        Bench.Assembly.AdmitShaped("Column", StockCategory::TurnedTimber, LoadDuty::Upright, { Axis3D { 0, 0, 1 }, Axis3D { 1, 0, 0 }, Axis3D { 0, 1, 0 } }, Bench.Group, Bench.Timber, [&](BuildingSurface& Surface)
        {
            // 📝 Shuttle taper, 梭柱: fullest a third of the way up
            std::vector<Axis2D> Profile {};
            for (int Step = 0; Step <= 8; ++Step)
            {
                const float Fraction = static_cast<float>(Step) / 8.0f;
                Profile.push_back({ Radius * (1.0f - 0.10f * std::pow(std::max(0.0f, Fraction - 0.33f) / 0.67f, 2.0f) - 0.03f * std::pow(std::max(0.0f, 0.33f - Fraction) / 0.33f, 2.0f)), Blend(FootHeight * 0.98f, High - Low, Fraction) });
            }
            AuthorTurning(Surface, Foot, Profile, { 28u, 0u, 0.0f });
        });
    }
}

void AdmitRails(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, float Breadth, float Depth, bool MouldedCondition, bool PegCondition)
{
    const SectionOutline Section = MouldedCondition ? FormulateMouldedSection(Breadth, Depth) : FormulateRectangleSection(Breadth, Depth);
    SweepDirective       Directive {};
    Directive.LoopCondition = Plan.ListPostCorners().empty();
    for (const std::vector<Axis3D>& Path : TraceSides(Plan, Offset, Height))
    {
        const Axis3D Along = NormalizeAxis(Path[Path.size() / 2u] - Path.front(), { 1.0f, 0.0f, 0.0f });
        Bench.Assembly.AdmitShaped("Rail", StockCategory::CarvedTimber, LoadDuty::Span, { Along, EvaluateCross({ 0, 0, 1 }, Along), Axis3D { 0, 0, 1 } }, Bench.Group, Bench.Timber,
            [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, Section, Directive); });
    }
    if (!PegCondition) return;
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const PlaneSeat Seat = Plan.SeatCorner(Corner, Offset + Breadth * 0.5f, Height);
        Bench.Assembly.AdmitShaped("Peg", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Bench.Group, Bench.Accent,
            [&](BuildingSurface& Surface) { AuthorEllipsoid(Surface, Seat.Origin, Axis3D { 1, 1, 1 } * (Depth * 0.16f), 8u); });
    }
}

void AdmitBoard(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float Thickness)
{
    const float                 Ease = Thickness * 0.22f;
    const std::array<Axis2D, 4> Profile { Axis2D { Offset - Ease, Low }, { Offset, Low + Ease }, { Offset, Low + Thickness - Ease }, { Offset - Ease, Low + Thickness } };
    Bench.Assembly.AdmitShaped("Board", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Bench.Group, Bench.Timber, [&](BuildingSurface& Surface) { AuthorCourse(Surface, Plan, Profile); });
}

void AdmitSpokes(JoineryBench& Bench, const PlanFigure& Plan, float InnerRadius, float Offset, float Height, float Breadth, float Depth)
{
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const Axis3D Finish = Plan.LocateCorner(Corner, Offset, Height);
        const Axis3D Along  = NormalizeAxis({ Finish.X, Finish.Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
        const Axis3D Start  = Axis3D { 0.0f, 0.0f, Height } + Along * InnerRadius;
        Bench.Assembly.AdmitShaped("Spoke", StockCategory::CarvedTimber, LoadDuty::Span, { Along, EvaluateCross({ 0, 0, 1 }, Along), Axis3D { 0, 0, 1 } }, Bench.Group, Bench.Timber,
            [&](BuildingSurface& Surface) { AuthorBar(Surface, Start, Finish, Breadth, Depth, { 0.0f, 0.0f, 1.0f }); });
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CARVING
//------------------------------------------------------------------------------------------------------------------------

void AdmitAprons(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float UpperHeight, float Depth, float Thickness)
{
    static constexpr std::array<Axis2D, 11> Half {{ { 1.0f, -1.0f }, { 0.93f, -0.98f }, { 0.86f, -0.72f }, { 0.72f, -0.56f }, { 0.60f, -0.62f }, { 0.52f, -0.78f }, { 0.42f, -0.62f }, { 0.30f, -0.42f }, { 0.16f, -0.40f }, { 0.07f, -0.50f }, { 0.0f, -0.72f } }};
    std::vector<Axis2D> Unit {};
    for (const Axis2D& Point : Half) Unit.push_back({ -Point.X, Point.Y });
    for (size_t Index = Half.size() - 1u; Index-- > 0u;) Unit.push_back(Half[Index]);
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        const PlaneSeat     Seat    = Plan.SeatSide(Side, Offset, UpperHeight);
        const float         HalfRun = Plan.MeasureSide(Side, Offset) * 0.5f;
        std::vector<Axis2D> Controls {}, Upper {};
        for (const Axis2D& Point : Unit) Controls.push_back({ Point.X * HalfRun, Point.Y * Depth });
        const std::vector<Axis2D> Lower = SampleSpline(Controls, 40u);
        for (const Axis2D& Point : Lower) Upper.push_back({ Point.X, 0.0f });
        std::vector<Axis3D> Bead {};
        for (const Axis2D& Point : Lower) Bead.push_back(Seat.Locate(Point.X, Point.Y + Thickness * 0.1f, Thickness * 0.42f));
        const uint32_t Component = Bench.Assembly.AdmitShaped("Apron", StockCategory::CarvedTimber, LoadDuty::Cladding, Seat.Directions(), Bench.Group, Bench.Timber,
            [&](BuildingSurface& Surface) { AuthorSilhouette(Surface, Seat, Lower, Upper, Thickness); });
        Bench.Assembly.DecorateShaped(Component, Bench.Accent, [&](BuildingSurface& Surface) { AuthorTube(Surface, Bead, Thickness * 0.3f, 6u); });
    }
}

void AdmitSpandrels(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float UpperHeight, float Reach, float PostBreadth)
{
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        const PlaneSeat Seat    = Plan.SeatSide(Side, Offset, UpperHeight);
        const float     HalfRun = Plan.MeasureSide(Side, Offset) * 0.5f - PostBreadth * 0.42f;
        for (const float Hand : { -1.0f, 1.0f })
        {
            Bench.Assembly.AdmitShaped("Spandrel", StockCategory::CarvedTimber, LoadDuty::Fitting, Seat.Directions(), Bench.Group, Bench.Accent, [&](BuildingSurface& Surface)
            {
                // 📝 One vine from rail to post, two curls inside the angle
                const auto Stroke = [&](std::vector<Axis2D> Points, float Start, float Finish)
                {
                    std::vector<Axis3D> Path {};
                    for (const Axis2D& Point : SampleSpline(Points, 18u)) Path.push_back(Seat.Locate(Hand * (HalfRun - Point.X * Reach), Point.Y * Reach));
                    AuthorTube(Surface, Path, Reach * 0.075f * Start, 7u, Finish / Start);
                };
                Stroke({ { 1.15f, 0.03f }, { 0.86f, -0.10f }, { 0.62f, -0.18f }, { 0.45f, -0.40f }, { 0.30f, -0.50f }, { 0.14f, -0.62f }, { -0.03f, -0.98f } }, 1.0f, 0.9f);
                Stroke(FormulateVolute({ 0.26f, -0.26f }, 0.27f, 0.05f, -0.9f, 1.4f, 14u), 0.95f, 0.5f);
                Stroke({ { 0.62f, -0.18f }, { 0.70f, -0.05f }, { 0.58f, -0.01f }, { 0.52f, -0.08f } }, 0.8f, 0.5f);
            });
        }
    }
}

void AdmitBalustrade(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float Height, float PostBreadth)
{
    AdmitPosts(Bench, Plan, Offset, Low, Low + Height * 1.12f, PostBreadth);
    AdmitRails(Bench, Plan, Offset, Low + Height, PostBreadth * 0.9f, PostBreadth * 0.7f, false);
    AdmitRails(Bench, Plan, Offset, Low + Height * 0.22f, PostBreadth * 0.7f, PostBreadth * 0.6f, false);
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        AdmitLattice(Bench, Plan.SeatSide(Side, Offset, Low + Height * 0.61f), Plan.MeasureSide(Side, Offset), Height * 0.78f, LatticeCategory::UprightSticks, PostBreadth * 0.3f, PostBreadth * 0.35f);
    }
}

void AdmitPostDrops(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, float Radius)
{
    const std::array<Axis2D, 9> Profile { Axis2D { Radius * 0.2f, -Radius * 2.9f }, { Radius * 0.7f, -Radius * 2.3f }, { Radius * 0.95f, -Radius * 1.6f }, { Radius * 0.75f, -Radius * 1.0f }, { Radius * 0.42f, -Radius * 0.6f }, { Radius, -Radius * 0.35f }, { Radius * 1.05f, 0.0f }, { Radius * 0.9f, Radius * 0.35f }, { Radius * 0.4f, Radius * 0.4f } };
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        Bench.Assembly.AdmitShaped("Post drop", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Bench.Group, Bench.Accent,
            [&](BuildingSurface& Surface) { AuthorTurning(Surface, Plan.LocateCorner(Corner, Offset, Height), Profile, { 16u, 0u, 0.0f }); });
    }
}

Axis3D AdmitSpine(JoineryBench& Bench, std::span<const Axis3D> Controls, float Breadth, float Depth, SpineOrnament Ornament, float Scale)
{
    const std::vector<Axis3D> Path    = SampleSpline(Controls, 26u);
    const Axis3D              Tip     = Path.back();
    const Axis3D              Outward = NormalizeAxis({ Tip.X, Tip.Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
    const Axis3D              Heading = NormalizeAxis(Tip - Path[Path.size() - 2u]);
    const Axis3D              Sideways = EvaluateCross({ 0, 0, 1 }, Outward);
    SweepDirective            Directive {};
    Directive.FinishScale   = Ornament == SpineOrnament::DragonHead ? std::clamp(Scale * 0.17f / Breadth, 0.7f, 1.6f) : 0.7f;
    Directive.ScaleExponent = 2.0f;
    const uint32_t Component = Bench.Assembly.AdmitShaped("Spine", StockCategory::CarvedTimber, LoadDuty::Span, { Outward, Sideways, Axis3D { 0, 0, 1 } }, Bench.Group, Bench.Timber,
        [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateRectangleSection(Breadth, Depth, Breadth * 0.18f), Directive); });
    Axis3D Mouth = Tip;
    Bench.Assembly.DecorateShaped(Component, Bench.Accent, [&](BuildingSurface& Surface)
    {
        if (Ornament == SpineOrnament::DragonHead)
        {
            Mouth = AuthorSculpture(Surface, RetrieveDragonHead(), Tip, NormalizeAxis(Heading + Outward * 0.8f), { 0.0f, 0.0f, 1.0f }, Scale);
        }
        else
        {
            std::vector<Axis3D> Curl { Tip - Heading * (Breadth * 0.4f) };
            for (const Axis2D& Point : FormulateVolute({ 0.0f, Scale * 0.42f }, Scale * 0.42f, Scale * 0.06f, -π * 0.5f, 1.35f, 26u)) Curl.push_back(Tip + Outward * Point.X + Axis3D { 0.0f, 0.0f, Point.Y });
            AuthorTube(Surface, Curl, Breadth * 0.42f, 8u, 0.6f);
            Mouth = Tip + Outward * (Scale * 0.2f) - Axis3D { 0.0f, 0.0f, Breadth * 0.2f };
        }
    });
    const Axis3D Ring = Mouth - Axis3D { 0.0f, 0.0f, Scale * 0.045f };
    Bench.Assembly.AdmitShaped("Pendant ring", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Bench.Group, Bench.Metal,
        [&](BuildingSurface& Surface) { AuthorHoop(Surface, Ring, Sideways, Scale * 0.055f, Scale * 0.013f, 16u); });
    return Ring - Axis3D { 0.0f, 0.0f, Scale * 0.055f };
}

} // namespace Frontier::GeometrySpace::EastAsian
