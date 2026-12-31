/*============================================================================================================================================
                                                           SUSPENSIONFITTING.CPP
============================================================================================================================================*/
// 🧩 Pane and rib geometry, brush strokes as ribbons, cast and threaded fittings, candles and oil dishes

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/SuspensionFitting.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr std::array<Axis3D, 3> WorldDirections { Axis3D { 1.0f, 0.0f, 0.0f }, Axis3D { 0.0f, 1.0f, 0.0f }, Axis3D { 0.0f, 0.0f, 1.0f } };
constexpr Axis3D                InkPigment      { 0.020f, 0.017f, 0.015f };
constexpr Axis3D                PlumPigment     { 0.46f, 0.030f, 0.028f };
constexpr Axis3D                LeafPigment     { 0.030f, 0.075f, 0.035f };

// 📝 Strokes are thin ribbons with uneven width, laid on the outer face of the skin. They are geometry, like the painted signs of the Shanty unit
struct Brush
{
    BuildingSurface& Surface;
    const PlaneSeat& Seat;
    float            Lift = 0.0005f; // [m]

    void Stroke(std::span<const Axis2D> Path, float StartWidth, float FinishWidth)
    {
        const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
        for (size_t Index = 0u; Index < Path.size(); ++Index)
        {
            const Axis2D Run    = Path[std::min(Path.size() - 1u, Index + 1u)] - Path[Index == 0u ? 0u : Index - 1u];
            const float  Length = std::max(1.0e-6f, std::hypot(Run.X, Run.Y));
            const float  Half   = Blend(StartWidth, FinishWidth, static_cast<float>(Index) / static_cast<float>(Path.size() - 1u)) * 0.5f;
            const Axis2D Side   = { Run.Y / Length * Half, -Run.X / Length * Half };
            Surface.AppendPoint(Seat.Locate(Path[Index].X + Side.X, Path[Index].Y + Side.Y, Lift), 0.0f, 0.0f);
            Surface.AppendPoint(Seat.Locate(Path[Index].X - Side.X, Path[Index].Y - Side.Y, Lift), 0.0f, 0.0f);
        }
        for (uint32_t Index = 0u; Index + 1u < Path.size(); ++Index) Surface.AppendQuad(First + Index * 2u, First + Index * 2u + 2u, First + Index * 2u + 3u, First + Index * 2u + 1u);
    }

    // Lay a wash between a crest line and a level foot.
    void Fill(std::span<const Axis2D> Crest, float Foot)
    {
        const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
        for (const Axis2D& Point : Crest)
        {
            Surface.AppendPoint(Seat.Locate(Point.X, std::min(Foot, Point.Y), Lift), 0.0f, 0.0f);
            Surface.AppendPoint(Seat.Locate(Point.X, Point.Y, Lift), 0.0f, 0.0f);
        }
        for (uint32_t Index = 0u; Index + 1u < Crest.size(); ++Index) Surface.AppendQuad(First + Index * 2u, First + Index * 2u + 2u, First + Index * 2u + 3u, First + Index * 2u + 1u);
    }

    void Petal(Axis2D Centre, float Heading, float Length, float Breadth)
    {
        const uint32_t Middle = Surface.AppendPoint(Seat.Locate(Centre.X + std::cos(Heading) * Length * 0.5f, Centre.Y + std::sin(Heading) * Length * 0.5f, Lift * 1.4f), 0.0f, 0.0f);
        for (int Step = 0; Step < 9; ++Step)
        {
            const float θ = τ * static_cast<float>(Step) / 9.0f;
            const float A = Length * 0.5f * (1.0f + std::cos(θ)), B = Breadth * 0.5f * std::sin(θ);
            Surface.AppendPoint(Seat.Locate(Centre.X + std::cos(Heading) * A - std::sin(Heading) * B, Centre.Y + std::sin(Heading) * A + std::cos(Heading) * B, Lift * 1.4f), 0.0f, 0.0f);
        }
        for (uint32_t Step = 0u; Step < 9u; ++Step) Surface.AppendTriangle(Middle, Middle + 1u + Step, Middle + 1u + (Step + 1u) % 9u);
    }
};

void PaintMotif(JoineryBench& Bench, uint32_t Component, const PlaneSeat& Seat, float Width, float Height, MotifCategory Motif)
{
    ConstructionRandom& Random = Bench.Random;
    const float         U      = std::min(Width, Height * 0.7f);
    if (Motif == MotifCategory::WinterPlum)
    {
        const float         Hand = Random.NextChance(0.5f) ? 1.0f : -1.0f;
        std::vector<Axis2D> Bough = SampleSpline(std::array<Axis2D, 4> { Axis2D { Hand * Width * 0.42f, -Height * 0.42f }, { Hand * Width * 0.12f, -Height * 0.16f }, { -Hand * Width * 0.10f, Height * 0.02f }, { -Hand * Width * 0.30f, Height * 0.30f } }, 18u);
        std::vector<Axis2D> Blossoms {};
        Bench.Assembly.DecorateShaped(Component, { InkPigment, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
        {
            Brush Ink { Surface, Seat };
            Ink.Stroke(Bough, U * 0.045f, U * 0.012f);
            for (const size_t Station : { size_t { 5u }, size_t { 9u }, size_t { 13u } })
            {
                const Axis2D Start  = Bough[Station];
                const float  Turn   = Random.NextBetween(0.5f, 1.2f) * (Station == 9u ? -Hand : Hand);
                const Axis2D Finish { Start.X + std::sin(Turn) * U * 0.30f, Start.Y + std::cos(Turn) * U * 0.30f };
                const std::array<Axis2D, 3> Twig { Start, Axis2D { (Start.X + Finish.X) * 0.5f, (Start.Y + Finish.Y) * 0.5f + U * 0.03f }, Finish };
                Ink.Stroke(Twig, U * 0.018f, U * 0.006f);
                Blossoms.push_back(Finish);
                Blossoms.push_back(Twig[1]);
            }
        });
        Blossoms.push_back(Bough.back());
        Bench.Assembly.DecorateShaped(Component, { PlumPigment, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
        {
            Brush Red { Surface, Seat, 0.0007f };
            for (const Axis2D& Blossom : Blossoms)
            {
                const float Size = U * Random.NextBetween(0.050f, 0.075f), Turn = Random.NextUnit() * τ;
                for (int Petal = 0; Petal < 5; ++Petal) Red.Petal(Blossom, Turn + τ * static_cast<float>(Petal) / 5.0f, Size, Size * 0.85f);
            }
        });
    }
    else if (Motif == MotifCategory::Bamboo || Motif == MotifCategory::AutumnGrass)
    {
        const bool GrassCondition = Motif == MotifCategory::AutumnGrass;
        Bench.Assembly.DecorateShaped(Component, { GrassCondition ? LeafPigment : InkPigment, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
        {
            Brush Ink { Surface, Seat };
            for (int Stem = 0; Stem < (GrassCondition ? 7 : 2); ++Stem)
            {
                const float Foot = GrassCondition ? Random.NextSigned() * Width * 0.18f : (static_cast<float>(Stem) - 0.4f) * Width * 0.26f;
                const float Lean = Random.NextSigned() * (GrassCondition ? 0.45f : 0.10f), Rise = Height * (GrassCondition ? Random.NextBetween(0.40f, 0.78f) : Random.NextBetween(0.78f, 0.90f));
                std::vector<Axis2D> Path {};
                for (int Step = 0; Step <= 10; ++Step)
                {
                    const float t = static_cast<float>(Step) / 10.0f;
                    Path.push_back({ std::clamp(Foot + Lean * Rise * t * t, -Width * 0.46f, Width * 0.46f), -Height * 0.46f + Rise * t });
                }
                Ink.Stroke(Path, U * (GrassCondition ? 0.014f : 0.034f), U * (GrassCondition ? 0.003f : 0.022f));
                for (int Leaf = 0; Leaf < (GrassCondition ? 1 : 7); ++Leaf)
                {
                    const Axis2D From = Path[static_cast<size_t>(4 + Leaf % 6)];
                    const float  Turn = Random.NextChance(0.5f) ? Random.NextBetween(-1.1f, -0.3f) : Random.NextBetween(3.45f, 4.25f);
                    Ink.Petal(From, Turn, U * Random.NextBetween(0.16f, 0.26f), U * 0.034f);
                }
            }
        });
    }
    else if (Motif == MotifCategory::Mountains)
    {
        // Three ranges in ink wash, palest behind
        for (int Range = 0; Range < 3; ++Range)
        {
            const float  Depth = static_cast<float>(Range);
            const Axis3D Wash  = std::array<Axis3D, 3> { Axis3D { 0.50f, 0.49f, 0.38f }, Axis3D { 0.27f, 0.31f, 0.25f }, Axis3D { 0.105f, 0.140f, 0.115f } }[static_cast<size_t>(Range)];
            Bench.Assembly.DecorateShaped(Component, { Wash, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
            {
                Brush               Ink { Surface, Seat, 0.0004f + Depth * 0.00015f };
                const float         Phase = Random.NextUnit() * 6.0f, Pitch = Random.NextBetween(1.3f, 1.9f), Foot = Height * (0.02f - Depth * 0.16f);
                std::vector<Axis2D> Crest {};
                for (int Step = 0; Step <= 24; ++Step)
                {
                    const float s = static_cast<float>(Step) / 24.0f, Peak = std::pow(std::fabs(std::sin(π * (s * Pitch + Phase))), 1.7f);
                    Crest.push_back({ (s - 0.5f) * Width * 0.94f, Foot + Height * (0.20f - Depth * 0.04f) * Peak + Height * 0.012f * std::sin(s * 40.0f + Phase * 9.0f) * Peak });
                }
                Ink.Fill(Crest, Foot - Height * 0.045f);
            });
        }
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SKINS
//------------------------------------------------------------------------------------------------------------------------

void AdmitPane(JoineryBench& Bench, const PlaneSeat& Seat, float LowerBreadth, float UpperBreadth, float Height, float Sag, const StockAppearance& Skin, MotifCategory Motif)
{
    // 📝 Painted cloth stays flat, so the brushwork lies on it; plain cloth takes the sag
    const float    Slackness      = Motif == MotifCategory::Plain ? Sag : 0.0f;
    const uint32_t Component = Bench.Assembly.AdmitShaped("Pane", StockCategory::StretchedSkin, LoadDuty::Cladding, Seat.Directions(), Bench.Group, Skin, [&](BuildingSurface& Surface)
    {
        AuthorSheet(Surface, 8u, 8u, LowerBreadth, Height, 0.0007f, false, [&](float s, float t)
        {
            const float X = s * 2.0f - 1.0f, Y = t * 2.0f - 1.0f;
            return Seat.Locate(X * Blend(LowerBreadth, UpperBreadth, t) * 0.5f, Y * Height * 0.5f, -Slackness * (1.0f - X * X) * (1.0f - Y * Y));
        });
    });
    if (Motif != MotifCategory::Plain) PaintMotif(Bench, Component, Seat, std::min(LowerBreadth, UpperBreadth), Height, Motif);
}

void AdmitPaneRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float PostBreadth, float Sag, const StockAppearance& Skin, std::span<const MotifCategory> Motifs)
{
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        const float Breadth = Plan.MeasureSide(Side, Offset) - PostBreadth * 0.5f;
        AdmitPane(Bench, Plan.SeatSide(Side, Offset, (Low + High) * 0.5f), Breadth, Breadth, High - Low, Sag, Skin, Motifs.empty() ? MotifCategory::Plain : Motifs[Side % Motifs.size()]);
    }
}

void AdmitRevolvedSkin(JoineryBench& Bench, std::span<const Axis2D> Profile, uint32_t RibCount, float InwardPull, const StockAppearance& Skin, uint32_t PleatCount)
{
    const uint32_t Rows    = static_cast<uint32_t>(Profile.size()) - 1u;
    const uint32_t Columns = std::max({ 48u, RibCount * 6u, PleatCount * 6u });
    float          Widest  = 0.0f;
    for (const Axis2D& Point : Profile) Widest = std::max(Widest, Point.X);
    Bench.Assembly.AdmitShaped("Stretched skin", StockCategory::StretchedSkin, LoadDuty::Cladding, WorldDirections, Bench.Group, Skin, [&](BuildingSurface& Surface)
    {
        AuthorSheet(Surface, Columns, Rows, τ * Widest, std::fabs(Profile.back().Y - Profile.front().Y), 0.0007f, true, [&](float s, float t)
        {
            const float  Row    = t * static_cast<float>(Rows);
            const size_t Before = std::min<size_t>(Rows - 1u, static_cast<size_t>(Row));
            const Axis2D Point  = Profile[Before] * (1.0f - Row + static_cast<float>(Before)) + Profile[Before + 1u] * (Row - static_cast<float>(Before));
            const float  θ      = τ * s, Slack = std::sin(π * t);
            float        Reach  = Point.X;
            if (RibCount > 0u) Reach -= InwardPull * Slack * std::fabs(std::sin(θ * static_cast<float>(RibCount) * 0.5f));
            if (PleatCount > 0u) Reach += InwardPull * std::sin(θ * static_cast<float>(PleatCount)) * (0.35f + 0.65f * Slack);
            return Axis3D { Reach * std::cos(θ), Reach * std::sin(θ), Point.Y };
        });
    });
}

void AdmitRibs(JoineryBench& Bench, std::span<const Axis2D> Profile, uint32_t RibCount, float Inset, float Breadth, const StockAppearance& Bamboo)
{
    for (uint32_t Rib = 0u; Rib < RibCount; ++Rib)
    {
        const float         θ = τ * static_cast<float>(Rib) / static_cast<float>(RibCount);
        const Axis3D        Outward { std::cos(θ), std::sin(θ), 0.0f };
        std::vector<Axis3D> Path {};
        for (const Axis2D& Point : Profile) Path.push_back(Outward * std::max(0.001f, Point.X - Inset) + Axis3D { 0.0f, 0.0f, Point.Y });
        SweepDirective Directive {};
        Directive.Upright = { -Outward.Y, Outward.X, 0.0f };
        Bench.Assembly.AdmitShaped("Rib", StockCategory::BambooStrip, LoadDuty::Fitting, { Axis3D { 0, 0, 1 }, Outward, EvaluateCross({ 0, 0, 1 }, Outward) }, Bench.Group, Bamboo,
            [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateRectangleSection(Breadth * 0.6f, Breadth), Directive); });
    }
}

void AdmitHoop(JoineryBench& Bench, float Radius, float Height, float WireRadius, const StockAppearance& Appearance)
{
    Bench.Assembly.AdmitShaped("Hoop", StockCategory::BambooStrip, LoadDuty::Fitting, WorldDirections, Bench.Group, Appearance,
        [&](BuildingSurface& Surface) { AuthorHoop(Surface, { 0.0f, 0.0f, Height }, { 0.0f, 0.0f, 1.0f }, Radius, WireRadius, 56u); });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        FITTINGS
//------------------------------------------------------------------------------------------------------------------------

void AdmitTurning(JoineryBench& Bench, const char* Label, Axis3D Centre, std::span<const Axis2D> Profile, const StockAppearance& Appearance, StockCategory Category, const TurningDirective& Directive)
{
    Bench.Assembly.AdmitShaped(Label, Category, LoadDuty::Fitting, WorldDirections, Bench.Group, Appearance, [&](BuildingSurface& Surface) { AuthorTurning(Surface, Centre, Profile, Directive); });
}

float AdmitFinial(JoineryBench& Bench, float Height, float Radius, FinialCategory Category, bool EyeCondition)
{
    static const std::array<std::vector<Axis2D>, 3> Silhouettes {{
        { { 1.0f, 0.0f }, { 1.05f, 0.12f }, { 0.70f, 0.24f }, { 0.42f, 0.34f }, { 0.50f, 0.46f }, { 0.90f, 0.62f }, { 1.02f, 0.86f }, { 0.98f, 1.10f }, { 0.72f, 1.45f }, { 0.40f, 1.70f }, { 0.20f, 1.95f } },
        { { 0.90f, 0.0f }, { 0.95f, 0.10f }, { 0.55f, 0.22f }, { 0.50f, 0.30f }, { 0.86f, 0.48f }, { 1.0f, 0.74f }, { 0.88f, 1.0f }, { 0.52f, 1.18f }, { 0.44f, 1.26f }, { 0.62f, 1.42f }, { 0.68f, 1.60f }, { 0.50f, 1.80f }, { 0.18f, 2.04f } },
        { { 1.0f, 0.0f }, { 1.08f, 0.10f }, { 0.94f, 0.22f }, { 0.60f, 0.30f }, { 0.52f, 0.42f }, { 0.80f, 0.54f }, { 0.50f, 0.66f }, { 0.72f, 0.84f }, { 0.92f, 1.10f }, { 0.86f, 1.38f }, { 0.60f, 1.62f }, { 0.30f, 1.82f }, { 0.12f, 2.06f } }
    }};
    std::vector<Axis2D> Profile {};
    for (const Axis2D& Point : Silhouettes[static_cast<size_t>(Category)]) Profile.push_back({ Point.X * Radius, Point.Y * Radius });
    AdmitTurning(Bench, "Finial", { 0.0f, 0.0f, Height }, SampleSpline(Profile, 26u), Bench.Accent, StockCategory::CastMetal, { 28u, 0u, 0.0f });
    const float Top = Height + Profile.back().Y;
    if (!EyeCondition) return Top;
    Bench.Assembly.AdmitShaped("Suspension eye", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Bench.Group, Bench.Metal,
        [&](BuildingSurface& Surface) { AuthorHoop(Surface, { 0.0f, 0.0f, Top + Radius * 0.36f }, { 0.0f, 1.0f, 0.0f }, Radius * 0.40f, Radius * 0.11f, 20u); });
    return Top + Radius * 0.87f;
}

void AdmitCord(JoineryBench& Bench, Axis3D Start, Axis3D Finish, float Radius, Axis3D Pigment)
{
    // 📝 Three-ply lay: strands wind round the line of the cord
    const Axis3D Along = NormalizeAxis(Finish - Start), Side = Arboreal::SelectPerpendicular(Along), Lift = EvaluateCross(Along, Side);
    const float  Length = EvaluateLength(Finish - Start);
    const uint32_t Steps = std::clamp(static_cast<uint32_t>(Length / (Radius * 2.2f)), 6u, 60u);
    Bench.Assembly.AdmitShaped("Cord", StockCategory::Cord, LoadDuty::Fitting, { Along, Side, Lift }, Bench.Group, { Pigment, FinishCategory::Cordage, 0.1f }, [&](BuildingSurface& Surface)
    {
        for (int Ply = 0; Ply < 3; ++Ply)
        {
            std::vector<Axis3D> Path {};
            for (uint32_t Step = 0u; Step <= Steps; ++Step)
            {
                const float t = static_cast<float>(Step) / static_cast<float>(Steps), θ = τ * (static_cast<float>(Ply) / 3.0f + t * Length / (Radius * 13.0f));
                Path.push_back(Start + Along * (t * Length) + (Side * std::cos(θ) + Lift * std::sin(θ)) * (Radius * 0.5f));
            }
            AuthorTube(Surface, Path, Radius * 0.56f, 5u);
        }
    });
}

void AdmitChain(JoineryBench& Bench, Axis3D Upper, Axis3D Lower, float WireRadius)
{
    const Axis3D   Along  = NormalizeAxis(Lower - Upper), Side = Arboreal::SelectPerpendicular(Along), Lift = EvaluateCross(Along, Side);
    const float    Length = EvaluateLength(Lower - Upper);
    const uint32_t Count  = std::max(2u, static_cast<uint32_t>(std::lround(Length / (WireRadius * 7.0f))));
    const float    Pitch  = Length / static_cast<float>(Count);
    for (uint32_t Link = 0u; Link < Count; ++Link)
    {
        const Axis3D Centre = Upper + Along * (Pitch * (static_cast<float>(Link) + 0.5f)), Broad = Link % 2u == 0u ? Side : Lift;
        std::vector<Axis3D> Path {};
        for (int Step = 0; Step < 20; ++Step)
        {
            const float θ = τ * static_cast<float>(Step) / 20.0f;
            Path.push_back(Centre + Along * (std::sin(θ) * (Pitch * 0.5f + WireRadius)) + Broad * (std::cos(θ) * WireRadius * 2.4f));
        }
        SweepDirective Directive {};
        Directive.Upright       = EvaluateCross(Along, Broad);
        Directive.LoopCondition = true;
        Bench.Assembly.AdmitShaped("Chain link", StockCategory::CastMetal, LoadDuty::Fitting, { Along, Side, Lift }, Bench.Group, Bench.Metal,
            [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateEllipseSection(WireRadius, WireRadius, 7u), Directive); });
    }
}

void AdmitBell(JoineryBench& Bench, Axis3D Anchor, float Size)
{
    const Axis3D Mouth = Anchor - Axis3D { 0.0f, 0.0f, Size * 0.55f };
    Bench.Assembly.AdmitShaped("Wind bell", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Bench.Group, Bench.Metal, [&](BuildingSurface& Surface)
    {
        const std::array<Axis3D, 2> Wire { Anchor + Axis3D { 0.0f, 0.0f, Size * 0.08f }, Anchor - Axis3D { 0.0f, 0.0f, Size * 2.05f } };
        AuthorTube(Surface, Wire, Size * 0.022f, 5u);
        AuthorSheet(Surface, 20u, 8u, Size * 2.0f, Size, Size * 0.04f, true, [&](float s, float t)
        {
            static constexpr std::array<Axis2D, 9> Bowl {{ { 0.42f, -0.98f }, { 0.38f, -0.84f }, { 0.34f, -0.66f }, { 0.31f, -0.48f }, { 0.28f, -0.32f }, { 0.23f, -0.18f }, { 0.16f, -0.08f }, { 0.08f, -0.03f }, { 0.012f, 0.0f } }};
            const Axis2D Point = Bowl[static_cast<size_t>(t * 8.0f + 0.5f)] * Size;
            return Mouth + Axis3D { std::cos(τ * s) * Point.X, std::sin(τ * s) * Point.X, Point.Y };
        });
        const PlaneSeat Plate { Mouth - Axis3D { 0.0f, 0.0f, Size * 1.5f } };
        const std::array<Axis2D, 5> Lower { Axis2D { -Size * 0.30f, -Size * 0.16f }, { -Size * 0.15f, -Size * 0.30f }, { 0.0f, -Size * 0.22f }, { Size * 0.15f, -Size * 0.30f }, { Size * 0.30f, -Size * 0.16f } }, Upper { Axis2D { -Size * 0.30f, -Size * 0.08f }, { -Size * 0.15f, Size * 0.10f }, { 0.0f, Size * 0.20f }, { Size * 0.15f, Size * 0.10f }, { Size * 0.30f, -Size * 0.08f } };
        AuthorSilhouette(Surface, Plate, Lower, Upper, Size * 0.05f);
    });
}

void AdmitBeadString(JoineryBench& Bench, Axis3D Anchor, uint32_t BeadCount, float BeadRadius)
{
    const float Length = BeadRadius * 2.1f * static_cast<float>(BeadCount);
    const uint32_t Component = Bench.Assembly.AdmitShaped("Bead string", StockCategory::CeramicPiece, LoadDuty::Fitting, WorldDirections, Bench.Group, { { 0.42f, 0.030f, 0.020f }, FinishCategory::GlazedCeramic, 0.0f }, [&](BuildingSurface& Surface)
    {
        const std::array<Axis3D, 2> Thread { Anchor + Axis3D { 0.0f, 0.0f, BeadRadius * 0.6f }, Anchor - Axis3D { 0.0f, 0.0f, Length + BeadRadius } };
        AuthorTube(Surface, Thread, BeadRadius * 0.22f, 5u);
        for (uint32_t Bead = 0u; Bead < BeadCount; Bead += 2u) AuthorEllipsoid(Surface, Anchor - Axis3D { 0.0f, 0.0f, BeadRadius * (1.05f + 2.1f * static_cast<float>(Bead)) }, Axis3D { 1, 1, 1 } * BeadRadius, 8u);
    });
    Bench.Assembly.DecorateShaped(Component, { { 0.16f, 0.34f, 0.20f }, FinishCategory::GlazedCeramic, 0.0f }, [&](BuildingSurface& Surface)
    {
        for (uint32_t Bead = 1u; Bead < BeadCount; Bead += 2u) AuthorEllipsoid(Surface, Anchor - Axis3D { 0.0f, 0.0f, BeadRadius * (1.05f + 2.1f * static_cast<float>(Bead)) }, Axis3D { 1, 1, 1 } * BeadRadius, 8u);
        AuthorEllipsoid(Surface, Anchor - Axis3D { 0.0f, 0.0f, Length + BeadRadius * 1.4f }, { BeadRadius * 0.9f, BeadRadius * 0.9f, BeadRadius * 1.8f }, 8u);
    });
}

void AdmitTassel(JoineryBench& Bench, Axis3D Anchor, const TasselSpecification& Specification)
{
    const float     R         = Specification.CapRadius, KnotHeight = Specification.KnotSize * 1.7f, Spread = R * 1.05f;
    const Axis3D    Down      { 0.0f, 0.0f, -1.0f };
    const Axis3D    Collar    = Anchor + Down * (Specification.CordLength + KnotHeight);
    const StockAppearance Thread { Specification.Pigment, FinishCategory::SilkThread, 0.0f };
    const uint32_t  Component = Bench.Assembly.AdmitShaped("Tassel", StockCategory::SilkTassel, LoadDuty::Fitting, WorldDirections, Bench.Group, Thread, [&](BuildingSurface& Surface)
    {
        const std::array<Axis3D, 2> Upper { Anchor - Down * (R * 0.12f), Anchor + Down * (Specification.CordLength + KnotHeight * 0.12f) }, Lower { Collar - Down * (KnotHeight * 0.12f), Collar + Down * (R * 0.4f) };
        AuthorTube(Surface, Upper, R * 0.13f, 6u);
        AuthorTube(Surface, Lower, R * 0.13f, 6u);
        if (Specification.KnotSize > 0.0f)
        {
            // 📝 Pan-chang knot: a billiard path in a 4 × 5 box closes on itself and weaves over and under
            const auto Fold = [](float x) { const float m = x - 2.0f * std::floor(x * 0.5f); return m < 1.0f ? m * 2.0f - 1.0f : 3.0f - m * 2.0f; };
            const Axis3D Middle = Anchor + Down * (Specification.CordLength + KnotHeight * 0.5f);
            std::vector<Axis3D> Path {};
            for (int Step = 0; Step < 240; ++Step)
            {
                const float t = static_cast<float>(Step) / 240.0f * 2.0f, X = Fold(t * 4.0f + 0.25f), Y = Fold(t * 5.0f);
                const float A = X * (1.0f + 0.12f * std::pow(std::fabs(X), 6.0f)), B = Y * (1.0f + 0.12f * std::pow(std::fabs(Y), 6.0f));
                Path.push_back(Middle + Axis3D { (A - B) * 0.40f, std::cos(static_cast<float>(Step) / 240.0f * π * 40.0f) * 0.06f, (A + B) * 0.52f } * Specification.KnotSize);
            }
            SweepDirective Directive {};
            Directive.Upright       = { 0.0f, 1.0f, 0.0f };
            Directive.LoopCondition = true;
            AuthorSweep(Surface, Path, FormulateEllipseSection(Specification.KnotSize * 0.062f, Specification.KnotSize * 0.062f, 6u), Directive);
        }
        for (uint32_t Strand = 0u; Strand < Specification.ThreadCount; ++Strand)
        {
            const float ρ = std::sqrt((static_cast<float>(Strand) + 0.5f) / static_cast<float>(Specification.ThreadCount)), θ = static_cast<float>(Strand) * Arboreal::DivergenceAngle;
            const float Length = Specification.ThreadLength * Bench.Random.NextBetween(0.955f, 1.0f), Wave = Bench.Random.NextUnit() * τ;
            std::vector<Axis3D> Path {};
            for (int Step = 0; Step <= 5; ++Step)
            {
                const float t = static_cast<float>(Step) / 5.0f, Reach = R * 0.62f * ρ + (Spread - R * 0.62f) * ρ * std::pow(t, 0.6f), Ripple = R * 0.05f * std::sin(Wave + t * 7.0f) * t;
                Path.push_back(Collar + Down * (R * 1.9f + Length * t) + Axis3D { std::cos(θ), std::sin(θ), 0.0f } * (Reach + Ripple));
            }
            AuthorTube(Surface, Path, R * 0.62f / std::sqrt(static_cast<float>(Specification.ThreadCount)) * 1.15f, 4u, 0.7f);
        }
        const std::array<Axis2D, 4> Whipping { Axis2D { R * 0.60f, -R * 2.5f }, { R * 0.68f, -R * 2.3f }, { R * 0.68f, -R * 1.5f }, { R * 0.60f, -R * 1.4f } };
        AuthorTurning(Surface, Collar, Whipping, { 16u, 0u, 0.0f });
    });
    Bench.Assembly.DecorateShaped(Component, Bench.Accent, [&](BuildingSurface& Surface)
    {
        const std::array<Axis2D, 8> Cap { Axis2D { R * 0.80f, -R * 1.62f }, { R * 0.92f, -R * 1.50f }, { R * 0.90f, -R * 1.24f }, { R * 0.74f, -R * 0.90f }, { R * 0.50f, -R * 0.55f }, { R * 0.28f, -R * 0.30f }, { R * 0.32f, -R * 0.12f }, { R * 0.18f, 0.0f } };
        AuthorTurning(Surface, Collar, Cap, { 18u, 8u, 0.06f });
    });
    if (!Specification.BeadEnabled) return;
    Bench.Assembly.DecorateShaped(Component, { { 0.16f, 0.34f, 0.20f }, FinishCategory::GlazedCeramic, 0.0f }, [&](BuildingSurface& Surface) { AuthorEllipsoid(Surface, Anchor + Down * (Specification.CordLength * 0.45f), { R * 0.55f, R * 0.55f, R * 0.5f }, 12u); });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         LIGHTS
//------------------------------------------------------------------------------------------------------------------------

LightStation AdmitCandle(JoineryBench& Bench, Axis3D Seat, float Height, float Radius, bool FlameCondition)
{
    const float R = Radius;
    AdmitTurning(Bench, "Pricket pan", Seat, std::array<Axis2D, 7> { Axis2D { R * 1.9f, -0.0006f }, { R * 2.0f, R * 0.15f }, { R * 0.7f, R * 0.35f }, { R * 0.6f, R * 0.9f }, { R * 2.5f, R * 1.25f }, { R * 2.7f, R * 1.65f }, { R * 2.45f, R * 1.60f } }, Bench.Metal, StockCategory::CastMetal, { 24u, 0u, 0.0f });
    const Axis3D Foot = Seat + Axis3D { 0.0f, 0.0f, R * 1.35f };
    AdmitTurning(Bench, "Candle", Foot, std::array<Axis2D, 6> { Axis2D { R * 1.05f, 0.0f }, { R, Height * 0.15f }, { R * 0.97f, Height * 0.6f }, { R * 0.96f, Height * 0.94f }, { R * 0.72f, Height }, { R * 0.3f, Height * 0.985f } }, { { 0.80f, 0.68f, 0.46f }, FinishCategory::CandleWax, 0.0f }, StockCategory::WaxCandle, { 20u, 0u, 0.0f });
    const float  Flame = std::clamp(R * 3.4f, 0.012f, 0.04f);
    const Axis3D Heart = Foot + Axis3D { 0.0f, 0.0f, Height * 0.985f + Flame * 0.5f };
    if (FlameCondition)
    {
        AdmitTurning(Bench, "Flame", Foot + Axis3D { 0.0f, 0.0f, Height * 0.985f }, std::array<Axis2D, 7> { Axis2D { 0.0002f, 0.0f }, { Flame * 0.11f, Flame * 0.10f }, { Flame * 0.17f, Flame * 0.28f }, { Flame * 0.16f, Flame * 0.46f }, { Flame * 0.10f, Flame * 0.70f }, { Flame * 0.04f, Flame * 0.90f }, { 0.0003f, Flame } }, { { 1.0f, 0.72f, 0.34f }, FinishCategory::FlameBody, 0.0f }, StockCategory::WaxCandle, { 14u, 0u, 0.0f });
    }
    return { Heart, 1.0f, 0.2f, false };
}

LightStation AdmitOilDish(JoineryBench& Bench, Axis3D Seat, float Radius)
{
    const float R = Radius;
    AdmitTurning(Bench, "Oil dish", Seat, std::array<Axis2D, 8> { Axis2D { R * 0.42f, -0.0006f }, { R * 0.45f, R * 0.10f }, { R * 0.72f, R * 0.18f }, { R, R * 0.44f }, { R * 1.03f, R * 0.54f }, { R * 0.95f, R * 0.52f }, { R * 0.62f, R * 0.28f }, { R * 0.05f, R * 0.24f } }, { { 0.72f, 0.73f, 0.68f }, FinishCategory::GlazedCeramic, 0.0f }, StockCategory::CeramicPiece);
    const float  Flame = std::clamp(R * 0.75f, 0.014f, 0.04f);
    const Axis3D Wick  = Seat + Axis3D { 0.0f, 0.0f, R * 0.20f };
    AdmitTurning(Bench, "Flame", Wick, std::array<Axis2D, 8> { Axis2D { Flame * 0.05f, 0.0f }, { Flame * 0.05f, R * 0.4f }, { Flame * 0.14f, R * 0.4f + Flame * 0.12f }, { Flame * 0.19f, R * 0.4f + Flame * 0.32f }, { Flame * 0.16f, R * 0.4f + Flame * 0.52f }, { Flame * 0.09f, R * 0.4f + Flame * 0.76f }, { Flame * 0.03f, R * 0.4f + Flame * 0.94f }, { 0.0003f, R * 0.4f + Flame } }, { { 1.0f, 0.66f, 0.28f }, FinishCategory::FlameBody, 0.0f }, StockCategory::WaxCandle, { 14u, 0u, 0.0f });
    return { Wick + Axis3D { 0.0f, 0.0f, R * 0.4f + Flame * 0.5f }, 0.9f, 0.2f, true };
}

} // namespace Frontier::GeometrySpace::EastAsian
