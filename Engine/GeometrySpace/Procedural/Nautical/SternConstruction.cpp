/*============================================================================================================================================
                                                         STERNCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Planked transom with real window openings, pilasters, balcony, quarter galleries, carved taffrail crests and great stern lanterns

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/SternConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/FigureheadSculpture.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr Axis3 Up { 0.0, 0.0, 1.0 };

using TransomPoint = std::function<Axis3(double, double)>;
struct WindowBand { double z0 = 0.0, z1 = 0.0; };

void ConstructBalcony(ConstructionPlan& Plan, const TransomPoint& At, double z)
{
    const VesselSpecification& S = Plan.Form.Spec;
    TimberLedger& L = Plan.Ledger;
    constexpr double Out = 0.95;
    constexpr int    n = 10;
    const PathList Rim = TracePath(n + 1, [&](int i) -> Axis3 { const double u = Blend(-0.98, 0.98, i / 10.0); const Axis3 p = At(u, z); return { p.X - Out * (0.72 + 0.28 * std::cos(u * 1.4)), p.Y * 1.03, z }; });
    L.Begin(FittingCategory::Balcony);
    L.Appear(Finish::Deck, S.Pigments.Deck, Duty::Stern, 0.61);
    for (std::size_t i = 0u; i < static_cast<std::size_t>(n); ++i)
    {
        const Axis3 a = At(Blend(-0.98, 0.98, (static_cast<double>(i) + 0.5) / n), z), b = Between(Rim[i], Rim[i + 1u], 0.5);
        L.Strut({ a.X, a.Y, z }, { b.X - 0.04, b.Y, z }, Up, std::abs(Rim[i + 1u].Y - Rim[i].Y) * 0.985, 0.06, 0.01);
    }
    L.Appear(Finish::Gilding, S.Pigments.Trim, Duty::Stern, 0.61);
    for (int i = 0; i <= 4; ++i)
    {
        const Axis3  a = At(Blend(-0.9, 0.9, i / 4.0), z);
        const double R = Out * 0.74;
        L.Sweep({ { a.X - 0.05, a.Y, z - 0.72 }, { a.X - 0.16, a.Y, z - 0.44 }, { a.X - R * 0.5, a.Y, z - 0.2 }, { a.X - R, a.Y, z - 0.08 } }, [](double s) { return 0.075 - 0.03 * s; }, 10, 0.8);
        L.Scroll({ a.X - 0.22, a.Y, z - 0.6 }, { -1, 0, 0 }, Up, 0.17, 1.2, 0.034);
    }
    L.Sweep(TracePath(n + 1, [&](int i) -> Axis3 { const Axis3& p = Rim[static_cast<std::size_t>(i)]; return { p.X, p.Y, z - 0.02 }; }), 0.075, 10);
    L.Finalize(240.0);
    ConstructBalustrade(Plan, TracePath(n + 1, [&](int i) -> Axis3 { const Axis3& p = Rim[static_cast<std::size_t>(i)]; return { p.X + 0.05, p.Y, z + 0.03 }; }), 0.74, 0.21, S.Pigments.Trim, 0.62);
}

// Bay of windows on the quarter, closed by a leaded cupola above and a carved drop below.
void ConstructQuarterGallery(ConstructionPlan& Plan, double Side)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    constexpr int n = 12;
    const double Long = 3.1 / S.Length, z0 = F.Sheer(0.0) + 0.5, z1 = F.Sheer(0.0) + S.QuarterRise - 0.18, Out = 0.42 + S.Breadth * 0.03, Tall = z1 - z0;
    const auto At = [&](double s, double z, double k) -> Axis3
    {
        const double t = 0.006 + s * Long, h = std::min(z, F.TopLine(t)), b = Out * k * std::pow(std::sin(π * std::min(0.999, s * 0.86 + 0.14)), 0.62);
        const Axis3  p = F.Point(t, h);
        return Mirror({ p.X, p.Y + 0.09 + b, z }, Side);
    };
    L.Locate = Plan.NameSkin();
    L.Begin(FittingCategory::QuarterGallery);
    const auto Wall = [&](double a, double b, double k0, double k1, Finish Surface, const Axis3& Tint)
    {
        constexpr int m = 3;
        L.Appear(Surface, Tint, Duty::Stern, 0.61);
        const uint32_t First = L.Lanes.CountVertices();
        for (int j = 0; j <= m; ++j)
        {
            for (int i = 0; i <= n; ++i)
            {
                const double s = i / 12.0, z = Blend(a, b, j / 3.0), k = Blend(k0, k1, j / 3.0);
                const Axis3  p = At(s, z, k), q = At(std::min(1.0, s + 0.02), z, k), r = At(std::max(0.0, s - 0.02), z, k), u = At(s, z + 0.05, Blend(k0, k1, j / 3.0 + 0.05 / (b - a)));
                Axis3 N = Unit(Cross(q - r, u - p));
                if (N.Y * Side < 0.0) N = { -N.X, -N.Y, -N.Z };
                L.AppendVertex(p, N, s * 3.0, z);
            }
        }
        for (uint32_t j = 0u; j < static_cast<uint32_t>(m); ++j)
        {
            for (uint32_t i = 0u; i < static_cast<uint32_t>(n); ++i)
            {
                const uint32_t v = First + j * (n + 1u) + i, w = v + n + 1u;
                if (Side > 0.0)
                {
                    L.AppendTriangle(v, v + 1u, w + 1u);
                    L.AppendTriangle(v, w + 1u, w);
                }
                else
                {
                    L.AppendTriangle(v, w + 1u, v + 1u);
                    L.AppendTriangle(v, w, w + 1u);
                }
            }
        }
    };
    Wall(z0 - 1.1, z0 - 0.02, 0.16, 1.0, Finish::Painted, g.Band);
    Wall(z0, z1, 1.0, 1.0, Finish::Lit, { 0.62, 0.36, 0.12 });
    Wall(z1, z1 + 0.95, 1.04, 0.02, Finish::Copper, { 0.07, 0.17, 0.14 });
    L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.62);
    for (const auto& [z, r] : { std::pair { z0 - 0.05, 0.07 }, std::pair { z1 + 0.03, 0.08 }, std::pair { z0 - 0.62, 0.05 } })
    {
        const double Height = z;
        L.Sweep(TracePath(n + 1, [&](int i) { return At(i / 12.0, Height, Height < z0 - 0.3 ? 0.64 : 1.05); }), r, 9);
    }
    for (int i = 0; i <= 6; ++i)
    {
        const Axis3 A = At(i / 6.0, z0, 1.03), B = At(i / 6.0, z1, 1.03);
        L.Lathe(A, B - A, { { 0.055, 0.0 }, { 0.055, 0.05 }, { 0.034, 0.1 }, { 0.05, Tall * 0.35 }, { 0.03, Tall * 0.5 }, { 0.036, z1 - z0 - 0.1 }, { 0.06, z1 - z0 - 0.03 }, { 0.06, z1 - z0 } }, 9);
    }
    L.Appear(Finish::Iron, { 0.045, 0.042, 0.04 }, Duty::Stern, 0.62);
    for (int r = 1; r < 5; ++r) L.Sweep(TracePath(n + 1, [&](int i) { return At(i / 12.0, Blend(z0, z1, r / 5.0), 1.015); }), 0.011, 5);
    for (int i = 1; i < 18; ++i) L.Rod(At(i / 18.0, z0, 1.015), At(i / 18.0, z1, 1.015), 0.009, 5);
    L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.62);
    L.Lathe(Offset(At(0.42, z0 - 1.12, 0.2), Up, -0.5), Up, { { 0.01, 0.0 }, { 0.09, 0.06 }, { 0.11, 0.13 }, { 0.05, 0.22 }, { 0.16, 0.36 }, { 0.24, 0.5 } }, 14);
    L.Lathe(At(0.42, z1 + 0.9, 0.05), Up, { { 0.12, 0.0 }, { 0.05, 0.12 }, { 0.085, 0.22 }, { 0.01, 0.36 } }, 12);
    L.Finalize(420.0);
}

void ConstructPlatform(ConstructionPlan& Plan, const TransomPoint& At, double Top)
{
    const VesselSpecification& S = Plan.Form.Spec;
    TimberLedger& L = Plan.Ledger;
    const double z = Top - 0.42, a = At(0.0, z).X, Long = S.Length * 0.085, b = At(1.0, z).Y;
    L.Begin(FittingCategory::SternPlatform);
    L.Appear(Finish::Dark, { 0.13, 0.08, 0.04 }, Duty::Stern, 0.61);
    for (const double u : { -0.94, -0.33, 0.33, 0.94 }) L.Strut({ a + 0.5, u * b, z }, { a - Long, u * b * 0.62, z + 0.34 }, Up, 0.13, 0.17, 0.02);
    L.Appear(Finish::Deck, S.Pigments.Deck, Duty::Stern, 0.62);
    const int n = static_cast<int>(RoundHalfUp(Long / 0.16));
    for (int i = 0; i < n; ++i)
    {
        const double s = (i + 0.5) / n, w = b * Blend(1.0, 0.66, s);
        L.Box({ a - Long * s - 0.05, -w, z + 0.09 + 0.34 * s }, { a - Long * s + 0.05, w, z + 0.14 + 0.34 * s }, 0.01);
    }
    for (const double u : { -1.0, 1.0 }) L.Strut({ a + 0.2, (u * b) / 2.0, z - 0.9 }, { a - Long * 0.72, (u * b) / 2.6, z + 0.2 }, Up, 0.1, 0.14, 0.02);
    L.Finalize(300.0);
    const PathList Rim { { a + 0.1, b * 1.0, z + 0.16 }, { a - Long * 0.5, b * 0.82, z + 0.33 }, { a - Long, b * 0.63, z + 0.5 }, { a - Long, 0.0, z + 0.5 }, { a - Long, -b * 0.63, z + 0.5 }, { a - Long * 0.5, -b * 0.82, z + 0.33 }, { a + 0.1, -b * 1.0, z + 0.16 } };
    ConstructBalustrade(Plan, Rim, 0.55, 0.26, S.Pigments.Trim, 0.63);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        TAFFRAIL
//------------------------------------------------------------------------------------------------------------------------

// Carved skull facing along the given direction, cut from an implicit solid.
void ConstructSkull(TimberLedger& L, const Axis3& C, const Axis3& Forward, double k)
{
    SculptField F;
    F.AddBall({ -0.12, 0, 0.18 }, { 0.62, 0.52, 0.56 }, 0.05);
    F.AddBall({ 0.3, 0, -0.16 }, { 0.3, 0.34, 0.26 }, 0.14);
    F.AddLimb({ 0.34, -0.12, -0.5 }, { 0.34, 0.12, -0.5 }, 0.17, 0.17, 0.1);
    F.AddLimb({ -0.05, -0.34, -0.3 }, { 0.3, -0.2, -0.52 }, 0.08, 0.1, 0.06);
    F.AddLimb({ -0.05, 0.34, -0.3 }, { 0.3, 0.2, -0.52 }, 0.08, 0.1, 0.06);
    for (const double s : { -1.0, 1.0 })
    {
        F.AddLimb({ 0.42, s * 0.08, 0.13 }, { 0.36, s * 0.38, 0.1 }, 0.09, 0.08, 0.08);
        F.AddLimb({ 0.36, s * 0.4, -0.12 }, { -0.05, s * 0.47, -0.08 }, 0.07, 0.05, 0.06);
        F.Carve({ 0.62, s * 0.2, -0.04 }, { 0.28, s * 0.19, -0.03 }, 0.155, 0.13, 0.03);
    }
    F.Carve({ 0.68, 0, -0.24 }, { 0.4, 0, -0.18 }, 0.09, 0.03, 0.02);
    for (int i = -3; i <= 3; ++i) F.Carve({ 0.62, i * 0.075, -0.36 }, { 0.5, i * 0.07, -0.58 }, 0.018, 0.018, 0.012);
    F.Carve({ 0.66, -0.26, -0.435 }, { 0.66, 0.26, -0.435 }, 0.022, 0.022, 0.012);
    PolygoniseSculpture(L, F, C, Forward, Up, k, 46);
}

void ConstructTaffrail(ConstructionPlan& Plan, const TransomPoint& At, const TransomPoint& Normal, double Top)
{
    const VesselSpecification& S = Plan.Form.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const double k = 0.55 + S.Breadth * 0.055, Big = S.Stern == SternStyle::CathedralStern || S.Stern == SternStyle::GalleryStern ? 1.25 : 1.0;
    const auto Height = [&](double u)
    {
        const double a = std::min(1.0, std::abs(u));
        return k * Big * (S.Crest == CrestStyle::BrokenCrest ? 0.28 + 0.5 * std::pow(a, 3.0) + 0.35 * SmoothRamp(0.35, 0.15, a) * SmoothRamp(0.0, 0.12, a)
                                                              : 0.26 + 0.74 * std::pow(std::cos(a * π * 0.5), 1.4) + 0.2 * SmoothRamp(0.78, 1.0, a) - 0.18 * SmoothRamp(0.35, 0.55, a) * SmoothRamp(0.8, 0.6, a));
    };
    const Axis3 Lean = Normal(0.0, Top);
    const auto  Foot = [&](double u) { return Offset(At(std::max(-1.0, std::min(1.0, u)), Top), Lean, 0.05); };
    L.Appear(Finish::Painted, g.Band, Duty::Stern, 0.63);
    L.Timber(TraceRings(29, [&](int i) -> SectionRing
    {
        const double u = Blend(-1.02, 1.02, i / 28.0), h = Height(u);
        Axis3 f = Foot(u);
        f.Y = u * std::abs(At(1.0, Top).Y) * 1.03;
        const Axis3 a { f.X + 0.07, f.Y, f.Z - 0.05 }, b { f.X - 0.06, f.Y, f.Z - 0.05 };
        return { a, b, { b.X + Lean.X * h * 0.16, b.Y, b.Z + h }, { a.X + Lean.X * h * 0.16, a.Y, a.Z + h } };
    }));
    L.Begin(FittingCategory::Crest);
    L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.64);
    const double b = std::abs(At(1.0, Top).Y);
    const auto   Edge = [&](double u, double Lift = 0.0) -> Axis3 { const Axis3 f = Foot(u); return { f.X + Lean.X * Height(u) * 0.16, u * b * 1.03, f.Z + Height(u) + Lift }; };
    L.Sweep(TracePath(57, [&](int i) { return Edge(Blend(-1.02, 1.02, i / 56.0), -0.03); }), 0.075, 10);
    L.Sweep(TracePath(41, [&](int i) -> Axis3 { const Axis3 p = Edge(Blend(-0.94, 0.94, i / 40.0), -0.2 - 0.12 * k); return { p.X - 0.09, p.Y, std::max(Top + 0.04, p.Z) }; }), 0.03, 7);
    for (const double s : { -1.0, 1.0 })
    {
        L.Scroll({ Edge(s * 0.86).X - 0.12, s * b * 0.84, Top + 0.24 * k }, { 0, s, 0 }, Up, 0.24 * k, 1.6, 0.045 * k, 2.4);
        L.Scroll({ Edge(s * 0.55).X - 0.12, s * b * 0.5, Top + 0.3 * k }, { 0, -s, 0 }, Up, 0.3 * k, 1.8, 0.05 * k, 2.8);
        for (int i = 0; S.Ornament > 0.4 && i < 5; ++i)
        {
            const double θ = 0.3 + i * 0.36;
            const Axis3  C { Edge(0.0).X - 0.13, s * 0.36 * k, Top + 0.3 * k };
            L.Blade(C, { C.X - 0.05, C.Y + s * std::cos(θ) * 0.35 * k, C.Z + std::sin(θ) * 0.3 * k }, { C.X, C.Y + s * std::cos(θ) * 0.68 * k, C.Z + std::sin(θ) * 0.52 * k - 0.06 }, { -1, 0, 0 }, 0.075 * k, 0.026);
        }
    }

    // Central device
    const Axis3 C { Edge(0.0).X - 0.16, 0.0, Top + 0.52 * k * Big };
    if (S.Crest == CrestStyle::SkullCrest)
    {
        L.Appear(Finish::Bone, { 0.42, 0.36, 0.26 }, Duty::Figure, 0.65);
        ConstructSkull(L, C, { -1, 0, 0 }, 0.46 * k);
        L.Appear(Finish::Bone, { 0.4, 0.34, 0.24 }, Duty::Figure, 0.65);
        for (const double s : { -1.0, 1.0 })
        {
            L.Sweep({ { C.X, -s * 0.7 * k, C.Z - 0.52 * k }, { C.X + 0.04, 0.0, C.Z - 0.3 * k }, { C.X, s * 0.7 * k, C.Z - 0.02 * k } }, 0.05 * k, 9);
            for (const double e : { -1.0, 1.0 }) L.Ball({ C.X, e * s * 0.71 * k, C.Z + (e > 0.0 ? 0.0 : -0.53 * k) }, 0.09 * k, 12, 8);
        }
    }
    else if (S.Crest == CrestStyle::ShellCrest)
    {
        for (int i = -5; i <= 5; ++i)
        {
            const double θ = (i / 5.0) * 1.35;
            L.Blade({ C.X, 0.0, C.Z - 0.3 * k }, { C.X - 0.16, std::sin(θ) * 0.3 * k, C.Z - 0.3 * k + std::cos(θ) * 0.34 * k }, { C.X - 0.02, std::sin(θ) * 0.52 * k, C.Z - 0.3 * k + std::cos(θ) * 0.78 * k }, { -1, 0, 0 }, 0.085 * k, 0.045);
        }
    }
    else if (S.Crest == CrestStyle::CrownCrest)
    {
        L.Ring({ C.X, 0.0, C.Z - 0.18 * k }, Up, 0.36 * k, 0.05 * k, 28, 9);
        for (int i = 0; i < 8; ++i)
        {
            const double θ = (i / 8.0) * τ;
            const Axis3  a { C.X + std::cos(θ) * 0.36 * k, std::sin(θ) * 0.36 * k, C.Z - 0.16 * k };
            L.Sweep({ a, { C.X + std::cos(θ) * 0.42 * k, std::sin(θ) * 0.42 * k, C.Z + 0.14 * k }, { C.X, 0.0, C.Z + 0.36 * k } }, 0.03 * k, 7);
            L.Ball({ a.X, a.Y, a.Z + 0.02 }, 0.07 * k, 10, 7);
        }
        L.Ball({ C.X, 0.0, C.Z + 0.42 * k }, 0.09 * k, 12, 8);
    }
    else
    {
        L.Ball(C, { 0.1, 0.24 * k, 0.32 * k }, 18, 12);
        L.Ring(C, { 1, 0, 0 }, 0.36 * k, 0.045 * k, 30, 8);
    }
    L.Finalize(190.0);

    // Great lanterns stand clear of the crest on iron cranes
    const std::vector<double> Seats = S.Lanterns >= 5 ? std::vector<double> { 0.0, -0.5, 0.5, -0.94, 0.94 } : S.Lanterns >= 3 ? std::vector<double> { 0.0, -0.86, 0.86 } : S.Lanterns == 2 ? std::vector<double> { -0.8, 0.8 } : std::vector<double> { 0.0 };
    for (std::size_t i = 0u; i < std::min(Seats.size(), static_cast<std::size_t>(std::max(0, S.Lanterns))); ++i)
    {
        const double u = Seats[i], q = (u == 0.0 ? 1.12 : 0.86) * (0.62 + S.Breadth * 0.042);
        const Axis3  e = Edge(u, 0.02), Seat { e.X - 0.42, e.Y, e.Z + (u == 0.0 ? 0.5 : 0.36) };
        L.Begin(FittingCategory::LanternCrane);
        L.Appear(Finish::Iron, { 0.05, 0.046, 0.043 }, Duty::Fitting, 0.69);
        L.Sweep({ { e.X + 0.05, e.Y, e.Z - 0.3 }, { e.X - 0.1, e.Y, e.Z + 0.1 }, { e.X - 0.36, e.Y, e.Z + 0.12 }, Seat }, 0.03, 8);
        L.Finalize(14.0, false, Axis3 { e.X + 0.1, e.Y, Top - 0.2 });
        ConstructLantern(Plan, Seat, q, u == 0.0 ? 1.25 : 0.9);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Six-sided lantern: foot, glazed body, ribbed roof and finial.
void ConstructLantern(ConstructionPlan& Plan, const Axis3& Foot, double k, double Power, bool Hanging)
{
    TimberLedger& L = Plan.Ledger;
    const Axis3 B = Hanging ? Offset(Foot, Up, -1.05 * k) : Foot;
    L.Begin(FittingCategory::Lantern);
    L.Appear(Finish::Gilding, Plan.Form.Spec.Pigments.Trim, Duty::Fitting, 0.7);
    L.Lathe(B, Up, { { 0.02, 0.0 }, { 0.09 * k, 0.02 * k }, { 0.05 * k, 0.1 * k }, { 0.2 * k, 0.17 * k }, { 0.24 * k, 0.24 * k }, { 0.21 * k, 0.27 * k } }, 12);
    L.Lathe(B, Up, { { 0.31 * k, 0.78 * k }, { 0.33 * k, 0.82 * k }, { 0.2 * k, 0.94 * k }, { 0.09 * k, 1.02 * k }, { 0.05 * k, 1.06 * k }, { 0.065 * k, 1.1 * k }, { 0.02 * k, 1.17 * k }, { 0.004, 1.2 * k } }, 12);
    L.Appear(Finish::Iron, { 0.05, 0.045, 0.04 }, Duty::Fitting, 0.7);
    for (int i = 0; i < 6; ++i)
    {
        const double θ = (i / 6.0) * τ, c = std::cos(θ), s = std::sin(θ);
        L.Rod({ B.X + c * 0.21 * k, B.Y + s * 0.21 * k, B.Z + 0.25 * k }, { B.X + c * 0.3 * k, B.Y + s * 0.3 * k, B.Z + 0.8 * k }, 0.012 * k + 0.004, 6);
    }
    L.Appear(Finish::Lamp, { 1.0, 0.56, 0.2 }, Duty::Fitting, 0.7);
    L.Lathe(B, Up, { { 0.19 * k, 0.26 * k }, { 0.28 * k, 0.79 * k } }, 6);
    const uint32_t Fit = L.Finalize(24.0 * k, false, Foot);
    L.Lamps.push_back({ Offset(B, Up, 0.52 * k), L.Fittings[Fit].Cell, Power });
}

void ConstructStern(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const double Bow = S.Breadth * 0.035;
    const TransomPoint At = [&F, Bow](double u, double z) -> Axis3 { return { F.CounterLine(F.Relative(0.0, z)) - Bow * (1.0 - u * u), u * F.HalfBreadth(0.0, z), z }; };
    const TransomPoint Normal = [&At](double u, double z) -> Axis3
    {
        const Axis3 n = Unit(Cross(At(std::min(1.0, u + 0.02), z) - At(std::max(-1.0, u - 0.02), z), At(u, z + 0.05) - At(u, z - 0.05)));
        return n.X > 0.0 ? Axis3 { -n.X, -n.Y, -n.Z } : n;
    };
    const double Sheer = F.Sheer(0.0), Top = F.TopLine(0.0), Tuck = F.KeelLine(0.0) + (Sheer - F.KeelLine(0.0)) * 0.37;
    const auto   Key = [&F, Tuck](const Axis3& C)
    {
        return "T|" + std::to_string(std::min(2, static_cast<int>(std::floor((C.Y / (F.HalfBreadth(0.0, C.Z) + 0.05) + 1.0) * 1.5)))) + "|" + std::to_string(static_cast<int>(std::floor((C.Z - Tuck) / 1.5)));
    };
    L.Locate = Key;

    // ① Window bands: great cabin first, then the poop cabin, then the wardroom on the gun deck
    const bool Arched = S.Stern == SternStyle::CathedralStern || S.Stern == SternStyle::PearStern;
    std::vector<WindowBand> Bands;
    if (S.WindowRows > 0) Bands.push_back({ Sheer + 0.62, Sheer + S.QuarterRise - 0.24 });
    if (S.WindowRows > 1 && S.PoopReach > 0.0) Bands.push_back({ Sheer + S.QuarterRise + 0.55, Sheer + S.QuarterRise + S.PoopRise - 0.2 });
    if (S.WindowRows > (S.PoopReach > 0.0 ? 2 : 1) && S.GunDecks > 0) Bands.push_back({ Sheer - S.DeckSpacing + 0.62, Sheer - 0.42 });
    std::stable_sort(Bands.begin(), Bands.end(), [](const WindowBand& A, const WindowBand& B) { return A.z0 < B.z0; });
    std::vector<double> Lines { Tuck };
    for (const WindowBand& b : Bands) Lines.insert(Lines.end(), { b.z0, b.z1 });
    Lines.push_back(Top);
    constexpr double Wide = 0.88;
    const double Pitch = (2.0 * Wide) / S.WindowColumns;
    std::vector<std::array<double, 2u>> Edges;
    for (int i = 0; i < S.WindowColumns; ++i) Edges.push_back({ -Wide + Pitch * (i + 0.15), -Wide + Pitch * (i + 0.85) });

    // ② Planking stops at the reveals instead of running behind the glass
    for (std::size_t i = 0u; i + 1u < Lines.size(); ++i)
    {
        const bool Glazed = std::any_of(Bands.begin(), Bands.end(), [&](const WindowBand& b) { return std::abs(b.z0 - Lines[i]) < 1.0e-6; });
        const int  n = std::max(1, static_cast<int>(RoundHalfUp((Lines[i + 1u] - Lines[i]) / 0.27)));
        for (int r = 0; r < n; ++r)
        {
            const double z0 = Blend(Lines[i], Lines[i + 1u], r / static_cast<double>(n)) + 0.003, z1 = Blend(Lines[i], Lines[i + 1u], (r + 1) / static_cast<double>(n)) - 0.003;
            std::vector<double> Marks;
            if (Glazed)
            {
                Marks.push_back(-1.0);
                for (const auto& Edge : Edges) Marks.insert(Marks.end(), { Edge[0], Edge[1] });
                Marks.push_back(1.0);
            }
            else for (int k = 0; k <= 10; ++k) Marks.push_back(Blend(-1.0, 1.0, k / 10.0));
            RingList Rings;
            const auto Flush = [&]
            {
                if (Rings.size() > 1u)
                {
                    L.Appear(Finish::Painted, L.Vary(z0 < Sheer - 0.4 ? g.Topside : std::fmod(std::floor(z0 / 0.8), 2.0) != 0.0 ? g.Band : g.Topside, 0.14), Duty::Stern, 0.54 + 0.06 * (z0 - Tuck) / (Top - Tuck));
                    L.Timber(Rings);
                }
                Rings.clear();
            };
            const auto Ring = [&](double u) -> SectionRing
            {
                constexpr double c = 0.012;
                const Axis3 a = At(u, z0), b = At(u, z1), m = Normal(u, z0), q = Normal(u, z1);
                return { Offset(a, m, -0.02), Offset(a, m, 0.07), Offset(Between(a, b, c * 4.0), m, 0.07 + c), Offset(Between(b, a, c * 4.0), q, 0.07 + c), Offset(b, q, 0.07), Offset(b, q, -0.02) };
            };
            for (std::size_t k = 0u; k + 1u < Marks.size(); ++k)
            {
                const double um = (Marks[k] + Marks[k + 1u]) / 2.0;
                if (Glazed && std::any_of(Edges.begin(), Edges.end(), [&](const auto& Edge) { return um > Edge[0] && um < Edge[1]; }))
                {
                    Flush();
                    continue;
                }
                if (Rings.empty()) Rings.push_back(Ring(Marks[k]));
                Rings.push_back(Ring(Marks[k + 1u]));
            }
            Flush();
        }
    }
    for (int h = 0; h * 1.5 + Tuck < Top; ++h)
    {
        for (const double s : { 1.0, -1.0 })
        {
            const double z = Tuck + (h + 0.5) * 1.5;
            const Axis3  p = At(s * 0.97, z);
            Plan.Fasten(Key(p), Plan.SkinKey({ p.X + 0.5, p.Y, std::min(z, Top - 0.2) }), 0.05, p, "Fashion");
        }
    }
    for (const DeckLevel& D : Plan.Decks)
    {
        if (D.Low >= 0.02) continue;
        const double z = Plan.Floor(D, 0.01);
        const Axis3  p = At(0.0, z);
        Plan.Fasten(Key(p), Plan.DeckKey(D, { p.X + 0.5, 0.3, z }), 0.05, p, "Transom");
    }

    // ③ Glazing, architraves and pilasters
    for (const WindowBand& b : Bands)
    {
        const int Rows = std::max(3, static_cast<int>(RoundHalfUp((b.z1 - b.z0) / 0.26)));
        L.Begin(FittingCategory::SternWindows);
        for (const auto& [a, c] : Edges)
        {
            const double u = (a + c) / 2.0, z = (b.z0 + b.z1) / 2.0, High = (b.z1 - b.z0) / 2.0;
            const Axis3  N = Normal(u, z), C = Offset(At(u, z), N, 0.015), X = Unit(At(c, z) - At(a, z)), Z = Unit(At(u, b.z1) - At(u, b.z0));
            const double Half = std::abs(At(c, z).Y - At(a, z).Y) / 2.0;
            ConstructGlazing(L, C, X, Z, Half * 0.94, High * 0.97, Half > 0.45 ? 4 : 3, Rows, Arched);
            L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.6);
            for (const double s : { -1.0, 1.0 }) L.Strut(Offset(Offset(Offset(C, X, s * Half), Z, -High), N, 0.05), Offset(Offset(Offset(C, X, s * Half), Z, High), N, 0.05), N, 0.07, 0.11, 0.015);
            if (Arched)
            {
                L.Sweep(TracePath(13, [&](int i) { const double x = Blend(-1.0, 1.0, i / 12.0) * Half; return Offset(Offset(Offset(C, X, x), Z, High - (x / Half) * (x / Half) * Half * 0.62), N, 0.07); }), 0.05, 8);
                L.Appear(Finish::Painted, g.Topside, Duty::Stern, 0.6);
                for (const double s : { -1.0, 1.0 }) L.Block(Offset(Offset(Offset(C, X, s * Half * 0.86), Z, High * 0.99), Z, -Half * 0.17), X, Z, N, { Half * 0.16, Half * 0.2, 0.04 }, 0.01);
            }
            L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.6);
            L.Strut(Offset(Offset(Offset(C, X, -Half * 1.12), Z, -High - 0.03), N, 0.08), Offset(Offset(Offset(C, X, Half * 1.12), Z, -High - 0.03), N, 0.08), N, 0.075, 0.17, 0.02);
        }
        for (int i = 0; i <= S.WindowColumns; ++i) // Turned pilaster on its own plinth between neighbouring lights
        {
            const double u = -Wide + Pitch * i, H = b.z1 - b.z0 + 0.08, r = 0.052 + 0.02 * S.Ornament;
            const Axis3  A = Offset(At(u, b.z0 - 0.06), Normal(u, b.z0), 0.13), B = Offset(At(u, b.z1 + 0.02), Normal(u, b.z1), 0.13), D = Unit(B - A);
            L.Lathe(A, D, { { r * 1.7, 0.0 }, { r * 1.7, 0.07 }, { r, 0.12 }, { r * 1.25, H * 0.3 }, { r * 0.85, H * 0.42 }, { r * 1.05, H * 0.75 }, { r * 0.9, H - 0.16 }, { r * 1.9, H - 0.07 }, { r * 1.9, H } }, 12);
            if (S.Ornament > 0.55) L.Ball(Offset(A, D, H * 0.36), Axis3 { r * 1.5, r * 1.6, r * 1.9 }, 12, 8);
        }
        L.Finalize(160.0);
        for (const double z : { b.z0 - 0.13, b.z1 + 0.1 })
        {
            L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.6);
            L.Member(TracePath(13, [&](int i) { const double u = Blend(-1.01, 1.01, i / 12.0); return Offset(At(u, z), Normal(u, z), 0.12); }), Up, 0.17, 0.12, 0.03, true);
        }
    }
    // Quarter timbers hide the ends of the side planking
    for (const double s : { 1.0, -1.0 })
    {
        L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.61);
        L.Member(TracePath(13, [&](int i) -> Axis3 { const double z = Blend(Tuck + 0.1, Top + 0.12, i / 12.0); const Axis3 p = At(s, z); return { p.X - 0.03, p.Y + s * 0.07, z }; }), { 1, 0, 0 }, 0.2, 0.24, 0.05, true);
    }

    // ④ Name board with raised mouldings on the counter
    const double Board = !Bands.empty() ? Bands.front().z0 - 0.46 : Sheer + 0.2;
    const Axis3  Face = Normal(0.0, Board);
    L.Begin(FittingCategory::NameBoard);
    L.Appear(Finish::Painted, g.Accent, Duty::Stern, 0.61);
    L.Strut(Offset(At(-0.56, Board), Face, 0.12), Offset(At(0.56, Board), Face, 0.12), Up, 0.05, 0.3, 0.02);
    L.Appear(Finish::Gilding, g.Trim, Duty::Stern, 0.61);
    for (const double s : { -1.0, 1.0 }) L.Scroll(Offset(At(s * 0.66, Board), Face, 0.15), { 0, s, 0 }, Up, 0.2, 1.3, 0.036, 0.4);
    L.Finalize(30.0);

    if (S.BalconyFitted && !Bands.empty()) ConstructBalcony(Plan, At, Bands.back().z0 - 0.52);
    if (S.QuarterGalleriesFitted)
    {
        for (const double Side : { 1.0, -1.0 }) ConstructQuarterGallery(Plan, Side);
    }
    if (S.Stern == SternStyle::XebecPlatform) ConstructPlatform(Plan, At, Top);
    ConstructTaffrail(Plan, At, Normal, Top);
}

} // namespace Frontier::GeometrySpace::Nautical
