/*============================================================================================================================================
                                                         OUTFITCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Guns bored through their own ports, carriages seated on the cambered deck, port lids, helm, capstan, boats, hatches and cabin fittings

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/OutfitConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/SternConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr Axis3 Up { 0.0, 0.0, 1.0 };
constexpr Axis3 Iron { 0.045, 0.042, 0.04 };
constexpr std::array<double, 2u> BothSides { 1.0, -1.0 };
constexpr std::array<double, 2u> LeftRight { -1.0, 1.0 };

using Profile = std::vector<std::array<double, 2u>>;

[[nodiscard]] Profile ScaleProfile(Profile Shape, double k)
{
    for (auto& [r, h] : Shape)
    {
        r *= k;
        h *= k;
    }
    return Shape;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       ARTILLERY
//------------------------------------------------------------------------------------------------------------------------

// The bore axis is taken from the port centre, then the carriage is cut to fit the deck below it, so no gun can sit off its opening.
void ConstructGun(ConstructionPlan& Plan, const PortOpening& o, double Side)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const double k = o.Scale, z = Plan.Floor(*o.Deck, o.t) + 0.87 * k;
    const Axis3  p = F.Point(o.t, z), n = F.Outward(o.t, z), D = Mirror(Unit({ n.X * 0.55, n.Y, 0.0 }), Side), W = Cross(Up, D), C = Mirror(p, Side), Muzzle = Offset(C, D, 0.62 * k), Breech = Offset(Muzzle, D, -(2.7 * k));
    const bool   Bronze = S.Ornament > 0.8;
    L.Locate = Plan.NameDeck(*o.Deck);
    L.Begin(FittingCategory::Gun);
    L.Appear(Bronze ? Finish::Bronze : Finish::Iron, Bronze ? Axis3 { 0.2, 0.12, 0.04 } : Iron, Duty::Gun, 0.7);
    L.Lathe(Breech, D, ScaleProfile({ { 0.004, -0.3 }, { 0.05, -0.285 }, { 0.068, -0.24 }, { 0.045, -0.19 }, { 0.045, -0.15 }, { 0.13, -0.1 }, { 0.19, -0.03 }, { 0.21, 0.0 }, { 0.21, 0.07 }, { 0.192, 0.08 }, { 0.186, 0.62 }, { 0.2, 0.64 }, { 0.2, 0.7 }, { 0.172, 0.72 }, { 0.15, 1.3 },
        { 0.163, 1.32 }, { 0.163, 1.38 }, { 0.142, 1.4 }, { 0.112, 2.4 }, { 0.13, 2.47 }, { 0.148, 2.6 }, { 0.142, 2.68 }, { 0.12, 2.7 }, { 0.066, 2.7 }, { 0.062, 2.66 }, { 0.06, 2.25 }, { 0.002, 2.25 } }, k), 26);
    const Axis3 T = Offset(Breech, D, 1.18 * k);
    L.Spar(Offset(T, W, -0.3 * k), Offset(T, W, 0.3 * k), 0.06 * k, 0.06 * k, 1, 12);
    for (const double s : LeftRight)
    {
        PathList Dolphin { Offset(Offset(T, D, 0.1 * k), Up, 0.15 * k), Offset(Offset(T, D, 0.02 * k), Up, 0.23 * k), Offset(Offset(T, D, -0.1 * k), Up, 0.17 * k) };
        for (Axis3& q : Dolphin) q = Offset(q, W, s * 0.03 * k);
        L.Sweep(Dolphin, 0.018 * k, 6);
    }

    // Stepped cheeks on four trucks
    const Axis3  Mid = Offset(T, D, -0.42 * k), Wood = S.Pigments.Lining;
    const double Floor = Plan.FloorAt(*o.Deck, Mid.X, Mid.Y), High = T.Z - Floor;
    for (const double s : LeftRight)
    {
        L.Appear(Finish::Painted, Wood, Duty::Gun, 0.69);
        for (const std::array<double, 3u>& Step : { std::array<double, 3u> { 0.28, -0.22, 1.0 }, std::array<double, 3u> { -0.22, -0.56, 0.84 }, std::array<double, 3u> { -0.56, -0.9, 0.68 }, std::array<double, 3u> { -0.9, -1.24, 0.52 } })
        {
            const double a = Step[0], b = Step[1], Low = 0.17 * k, Top = std::max(Low + 0.1, (High - Low) * Step[2] + Low);
            const Axis3  c = Offset(Offset(T, D, ((a + b) / 2.0) * k), W, s * 0.235 * k);
            L.Block({ c.X, c.Y, Floor + (Low + Top) / 2.0 }, D, W, Up, { ((a - b) / 2.0) * k + 0.004, 0.052 * k, (Top - Low) / 2.0 }, 0.014);
        }
        for (const auto& [d, r] : { std::pair { 0.12, 0.17 }, std::pair { -1.05, 0.15 } })
        {
            const Axis3 c = Offset(Offset(T, D, d * k), W, s * 0.36 * k);
            L.Appear(Finish::Dark, { 0.09, 0.055, 0.03 }, Duty::Gun, 0.69);
            L.Lathe({ c.X - W.X * 0.055 * k * s, c.Y - W.Y * 0.055 * k * s, Floor + r * k }, { W.X * s, W.Y * s, 0.0 }, { { 0.03 * k, 0.0 }, { r * k * 0.96, 0.002 }, { r * k, 0.02 }, { r * k, 0.1 * k }, { r * k * 0.94, 0.115 * k }, { 0.05 * k, 0.118 * k }, { 0.045 * k, 0.17 * k }, { 0.002, 0.172 * k } }, 20);
        }
    }
    L.Appear(Finish::Dark, { 0.1, 0.06, 0.034 }, Duty::Gun, 0.69);
    for (const auto& [d, r] : { std::pair { 0.12, 0.17 }, std::pair { -1.05, 0.15 } })
    {
        const Axis3 c = Offset(T, D, d * k);
        L.Block({ c.X, c.Y, Floor + r * k }, W, D, Up, { 0.36 * k, 0.075 * k, 0.075 * k }, 0.012);
    }
    L.Block({ Breech.X + D.X * 0.26 * k, Breech.Y + D.Y * 0.26 * k, Floor + (High - 0.2 * k) * 0.5 + 0.2 * k }, D, W, Up, { 0.2 * k, 0.1 * k, std::max(0.05, (High - 0.2 * k) * 0.5 - 0.1 * k) }, 0.012);
    const uint32_t Fit = L.Finalize(2300.0 * k * k * k, true), Cell = L.Fittings[Fit].Cell;
    L.Guns.push_back({ Muzzle, D, Cell, Fit, Side });
    for (const double s : LeftRight) // Breeching rope to the ship's side
    {
        const Axis3 E = Offset(Offset(Offset(C, D, -0.32), W, s * (o.Half + 0.28)), Up, -0.12);
        L.Strand(StrandCategory::Slack, Offset(Breech, D, -0.17 * k), Cell, E, L.AcquireCell(Plan.SkinKey({ E.X, E.Y + Side * 0.3, E.Z })), 0.07, 0.022 * k, 0.72);
    }
}

void ConstructPort(ConstructionPlan& Plan, const PortOpening& o, double Side)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const double zl = F.Sheer(o.t) + o.Low, zh = F.Sheer(o.t) + o.High, Tall = zh - zl, h = o.Half;
    const Axis3  n = Mirror(F.Outward(o.t, (zl + zh) / 2.0), Side), a = Mirror(F.Point(o.t, zl), Side), b = Mirror(F.Point(o.t, zh), Side);
    const Axis3  X = Unit({ 1.0, Side * (F.Point(o.t + 0.01, zl).Y - F.Point(o.t - 0.01, zl).Y) / (0.02 * S.Length), 0.0 }), V = Unit(b - a), C = Offset(a, V, Tall / 2.0);
    const auto   In = [&](const Axis3& q, double d) { return Offset(q, n, d); };
    L.Locate = Plan.NameSkin();
    // The reveal lines the full thickness of the side, inboard of the planking face
    L.Begin(FittingCategory::PortFraming);
    L.Appear(Finish::Painted, g.Lining, Duty::Rail, 0.64);
    for (const double s : LeftRight) L.Block(In(Offset(C, X, s * (h - 0.018)), -0.1), V, X, n, { Tall / 2.0, 0.02, 0.18 }, 0.006);
    for (const double s : LeftRight) L.Block(In(Offset(C, V, s * (Tall / 2.0 - 0.018)), -0.1), X, V, n, { h, 0.02, 0.18 }, 0.006);
    L.Finalize(30.0, false, a);
    if (!o.Lidded) return;
    const Axis3  D = Unit({ n.X, n.Y, 0.42 }), N = Unit(Cross(X, D)), M = Offset(In(b, 0.12), D, Tall / 2.0 + 0.03);
    const double q = N.Z > 0.0 ? 1.0 : -1.0;
    L.Begin(FittingCategory::PortLid);
    L.Appear(Finish::Painted, g.Band, Duty::Rail, 0.7);
    L.Block(Offset(M, N, q * 0.03), X, D, N, { h + 0.02, Tall / 2.0, 0.028 }, 0.01);
    L.Appear(Finish::Painted, g.Lining, Duty::Rail, 0.7);
    L.Block(Offset(M, N, q * -0.022), X, D, N, { h - 0.03, Tall / 2.0 - 0.05, 0.026 }, 0.01);
    L.Appear(Finish::Iron, Iron, Duty::Rail, 0.7);
    for (const double s : { -0.55, 0.55 }) L.Block(Offset(Offset(M, X, s * h), N, q * 0.062), D, X, N, { Tall / 2.0 - 0.05, 0.028, 0.008 }, 0.003);
    L.Appear(Finish::Cordage, { 0.14, 0.105, 0.065 }, Duty::Rig, 0.7);
    for (const double s : { -0.6, 0.6 }) L.Rod(Offset(Offset(M, X, s * h), D, Tall * 0.42), In(Offset(Offset(b, X, s * h), Up, 0.62), 0.12), 0.011, 5);
    L.Finalize(34.0, false, b);
}

void ConstructSwivels(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    if (S.QuarterReach <= 0.0) return;
    for (int i = 0; i < S.Swivels; ++i)
    {
        for (const double s : BothSides)
        {
            const double t = Blend(std::max(0.05, S.PoopReach + 0.03), S.QuarterReach - 0.035, S.Swivels > 1 ? i / static_cast<double>(S.Swivels - 1) : 0.5), z = F.TopLine(t) + 0.66;
            const Axis3  p = Mirror(F.Point(t, z), s), D = Unit({ 0.12, s, -0.05 }), W = Cross(Up, D), C { p.X, p.Y - s * 0.05, z + 0.24 };
            L.Locate = Plan.NameSkin();
            L.Begin(FittingCategory::Swivel);
            L.Appear(Finish::Iron, Iron, Duty::Gun, 0.71);
            L.Lathe(Offset(C, D, -0.42), D, { { 0.004, -0.24 }, { 0.022, -0.2 }, { 0.02, -0.02 }, { 0.055, 0.0 }, { 0.062, 0.03 }, { 0.05, 0.3 }, { 0.04, 0.62 }, { 0.055, 0.72 }, { 0.05, 0.74 }, { 0.024, 0.74 }, { 0.022, 0.6 } }, 16);
            for (const double q : LeftRight) L.Sweep({ Offset(C, W, q * 0.075), Offset(Offset(C, W, q * 0.075), Up, -0.1), Offset(C, Up, -0.17) }, 0.014, 7);
            L.Rod(Offset(C, Up, -0.3), Offset(C, Up, -0.16), 0.024, 8);
            L.Finalize(60.0, true, Axis3 { p.X, p.Y, z - 0.8 });
        }
    }
}

void ConstructCoil(TimberLedger& L, const Axis3& C, double r)
{
    L.Appear(Finish::Cordage, L.Vary({ 0.19, 0.15, 0.095 }, 0.2), Duty::Rig, 0.74);
    for (int i = 0; i < 6; ++i)
    {
        const double x = C.X + L.Random.NextSigned() * 0.02, y = C.Y + L.Random.NextSigned() * 0.02;
        L.Ring({ x, y, C.Z + 0.03 + i * 0.05 }, Up, r * (1.0 - 0.03 * i), 0.03, 26, 7);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        DECK GEAR
//------------------------------------------------------------------------------------------------------------------------

void ConstructBoat(TimberLedger& L, const Axis3& C, double Long, const Axis3& Tint)
{
    constexpr int n = 18, m = 12;
    const double Wide = Long * 0.17, Deep = Long * 0.12;
    const auto At = [&](double i, double j, double k) -> Axis3
    {
        const double s = (i / n) * 2.0 - 1.0, φ = (j / m) * π, w = Wide * k * std::pow(std::max(0.0001, 1.0 - std::pow(std::abs(s), 2.6)), 0.6), Sheer = Deep * 0.32 * s * s;
        return { C.X + s * (Long / 2.0) * k, C.Y + std::cos(φ) * w * (s < -0.8 ? 1.15 : 1.0), C.Z + Deep + Sheer - std::pow(std::sin(φ), 0.75) * (Deep + Sheer * 0.6) * k };
    };
    L.Begin(FittingCategory::Boat);
    for (const double Out : BothSides)
    {
        const double k = Out > 0.0 ? 1.0 : 0.965;
        L.Appear(Out > 0.0 ? Finish::Painted : Finish::Bare, Out > 0.0 ? Tint : Axis3 { 0.2, 0.14, 0.08 }, Duty::Fitting, 0.73);
        const uint32_t First = L.Lanes.CountVertices();
        for (int i = 0; i <= n; ++i)
        {
            for (int j = 0; j <= m; ++j)
            {
                const Axis3  p = At(i, j, k), N = Unit(Cross(At(std::min<double>(n, i + 0.5), j, k) - At(std::max(0.0, i - 0.5), j, k), At(i, std::min<double>(m, j + 0.5), k) - At(i, std::max(0.0, j - 0.5), k)), { 0.0, 0.0, -1.0 });
                const double f = N.Z * (p.Z - C.Z - Deep) + N.Y * (p.Y - C.Y) >= 0.0 ? Out : -Out;
                const int    e = j % 2 ? 40 : 0;
                L.AppendVertex(p, N * f, i * 0.3, j * 0.13, e, 40 - e);
            }
        }
        for (uint32_t i = 0u; i < static_cast<uint32_t>(n); ++i)
        {
            for (uint32_t j = 0u; j < static_cast<uint32_t>(m); ++j)
            {
                const uint32_t v = First + i * (m + 1u) + j, w = v + m + 1u;
                if (Out > 0.0)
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
    }
    L.Appear(Finish::Dark, { 0.12, 0.072, 0.036 }, Duty::Fitting, 0.73);
    for (const int j : { 0, m }) L.Sweep(TracePath(n + 1, [&](int i) { return At(i, j, 1.0); }), 0.035, 7);
    for (const double s : { -0.45, -0.1, 0.25, 0.55 })
    {
        const double w = Wide * 0.93 * std::pow(1.0 - std::pow(std::abs(s), 2.6), 0.6);
        L.Box({ C.X + (s * Long) / 2.0 - 0.1, C.Y - w, C.Z + Deep * 0.72 }, { C.X + (s * Long) / 2.0 + 0.1, C.Y + w, C.Z + Deep * 0.72 + 0.03 }, 0.008);
    }
    for (const double s : LeftRight) L.Strut({ C.X - Long * 0.36, C.Y + s * 0.16, C.Z + Deep * 0.86 }, { C.X + Long * 0.36, C.Y + s * 0.2, C.Z + Deep * 0.84 }, Up, 0.055, 0.055, 0.01);
    for (const double s : { -0.5, 0.5 }) L.Box({ C.X + (s * Long) / 2.0 - 0.09, C.Y - Wide * 0.7, C.Z - 0.32 }, { C.X + (s * Long) / 2.0 + 0.09, C.Y + Wide * 0.7, C.Z + 0.03 }, 0.015);
    L.Finalize(420.0, true);
}

void ConstructHelm(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    // Under the poop break on a tall ship, right aft on a flush one
    const DeckLevel* Quarter = Plan.QueryDeck(DeckCategory::Quarter);
    const DeckLevel& Q  = Quarter ? *Quarter : *Plan.Weather;
    const double     th = !Quarter ? 0.1 : S.PoopReach > 0.0 ? S.PoopReach + 2.0 / S.Length : S.QuarterReach * 0.42, x = F.Point(th, S.Freeboard).X, z = Plan.FloorAt(Q, x), r = 0.62 + S.Length * 0.004;
    L.Locate = Plan.NameDeck(Q);
    L.Begin(FittingCategory::Helm);
    L.Appear(Finish::Dark, { 0.12, 0.066, 0.03 }, Duty::Fitting, 0.72);
    for (const double s : LeftRight) L.Loft(TraceRings(3, [&](int i) { const double k = i * 0.5; return TimberLedger::Section({ x + s * 0.34, 0.0, z + k * 1.12 }, { 0, 1, 0 }, { 1, 0, 0 }, Blend(0.3, 0.12, k), 0.045, 0.012); }));
    L.Spar({ x - 0.42, 0.0, z + 1.06 }, { x + 0.6, 0.0, z + 1.06 }, 0.1, 0.1, 1, 16);
    for (const double wx : S.Length > 34.0 ? std::vector<double> { 0.5, -0.5 } : std::vector<double> { 0.5 })
    {
        const Axis3 c { x + wx, 0.0, z + 1.06 };
        L.Appear(Finish::Dark, { 0.14, 0.074, 0.032 }, Duty::Fitting, 0.73);
        L.Ring(c, { 1, 0, 0 }, r * 0.72, 0.042, 34, 9);
        L.Ring(c, { 1, 0, 0 }, r * 0.6, 0.02, 34, 7);
        L.Lathe({ c.X - 0.06, 0.0, c.Z }, { 1, 0, 0 }, { { 0.02, 0.0 }, { 0.13, 0.01 }, { 0.14, 0.06 }, { 0.13, 0.11 }, { 0.02, 0.12 } }, 20);
        for (int i = 0; i < 8; ++i)
        {
            const double θ = (i / 8.0) * τ;
            const Axis3  d { 0.0, std::cos(θ), std::sin(θ) };
            L.Lathe(Offset(c, d, 0.1), d, { { 0.024, 0.0 }, { 0.034, r * 0.25 }, { 0.02, r * 0.42 }, { 0.026, r * 0.6 }, { 0.018, r * 0.68 }, { 0.026, r * 0.78 }, { 0.022, r * 0.92 }, { 0.004, r * 0.96 } }, 9);
        }
    }
    L.Appear(Finish::Gilding, S.Pigments.Trim, Duty::Fitting, 0.73);
    L.Lathe({ x + 0.56, 0.0, z + 1.06 }, { 1, 0, 0 }, { { 0.06, 0.0 }, { 0.05, 0.03 }, { 0.002, 0.045 } }, 14);
    L.Finalize(190.0);
    L.Begin(FittingCategory::Binnacle);
    L.Appear(Finish::Dark, { 0.12, 0.066, 0.03 }, Duty::Fitting, 0.73);
    const double bx = x + 1.35;
    L.Box({ bx - 0.2, -0.36, z }, { bx + 0.2, 0.36, z + 0.92 }, 0.02);
    L.Box({ bx - 0.25, -0.41, z + 0.92 }, { bx + 0.25, 0.41, z + 0.98 }, 0.015);
    L.Appear(Finish::Lit, { 0.7, 0.4, 0.14 }, Duty::Fitting, 0.73);
    L.Box({ bx - 0.212, -0.12, z + 0.5 }, { bx - 0.198, 0.12, z + 0.8 }, 0.0);
    L.Finalize(70.0, true);
    L.Views.push_back({ "Helm", { x + 4.3, 1.5, z + 1.95 }, { x - 1.2, -0.1, z + 1.15 } });
}

void ConstructDeckGear(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    const DeckLevel& W = *Plan.Weather;
    TimberLedger& L = Plan.Ledger;
    SeededStream  R = Plan.Random.Derive(505);
    std::vector<double> MastX;
    for (const MastSpecification& M : S.Masts) MastX.push_back(F.Point(M.Station, S.Freeboard).X);
    const auto Clear = [&](double x, double r)
    {
        return std::all_of(MastX.begin(), MastX.end(), [&](double m) { return std::abs(m - x) > r + 0.6; }) && std::all_of(Plan.Hatches.begin(), Plan.Hatches.end(), [&](const HatchOpening& h) { return x < h.x0 - r || x > h.x1 + r; });
    };
    L.Locate = Plan.NameDeck(W);
    for (std::size_t Number = 0u; Number < Plan.Hatches.size(); ++Number) // Coaming proud of the deck, grating dropped into it
    {
        const HatchOpening& h = Plan.Hatches[Number];
        const double z = Plan.FloorAt(W, (h.x0 + h.x1) / 2.0);
        L.Begin(FittingCategory::Hatch);
        L.Appear(Finish::Dark, { 0.11, 0.07, 0.038 }, Duty::Fitting, 0.68);
        for (const double s : LeftRight)
        {
            const double e = s > 0.0 ? h.x1 + 0.06 : h.x0 - 0.06;
            L.Box({ h.x0 - 0.12, s * (h.Half + 0.05) - 0.06, z - 0.06 }, { h.x1 + 0.12, s * (h.Half + 0.05) + 0.06, z + 0.24 }, 0.018);
            L.Box({ e - 0.06, -h.Half, z - 0.06 }, { e + 0.06, h.Half, z + 0.24 }, 0.018);
        }
        L.Appear(Finish::Deck, g.Deck * 0.8, Duty::Fitting, 0.69);
        const int    n = static_cast<int>(RoundHalfUp((h.x1 - h.x0) / 0.12)), m = static_cast<int>(RoundHalfUp((2.0 * h.Half) / 0.12));
        const double Open = Number == 1u ? 0.5 : 1.0;
        for (int k = 1; k < n * Open; ++k) { const double q = Blend(h.x0, h.x1, k / static_cast<double>(n)); L.Box({ q - 0.026, -h.Half, z + 0.14 }, { q + 0.026, h.Half, z + 0.2 }, 0.0); }
        for (int k = 1; k < m; ++k) { const double q = Blend(-h.Half, h.Half, k / static_cast<double>(m)); L.Box({ h.x0, q - 0.026, z + 0.1 }, { Blend(h.x0, h.x1, Open), q + 0.026, z + 0.185 }, 0.0); }
        L.Finalize(150.0);
    }
    // Fife rails and belaying pins gather the running rigging
    for (std::size_t i = 0u; i < S.Masts.size(); ++i)
    {
        const MastSpecification& M = S.Masts[i];
        const DeckLevel& D = Plan.TopDeck(M.Station);
        const double x = MastX[i], z = Plan.FloorAt(D, x), r = 0.62 + M.Height * 0.008;
        L.Locate = Plan.NameDeck(D);
        L.Begin(FittingCategory::FifeRail);
        L.Appear(Finish::Dark, g.Trim * 0.4, Duty::Fitting, 0.76);
        for (const double s : LeftRight)
        {
            L.Strut({ x - r, s * r, z + 0.84 }, { x + r * 0.7, s * r, z + 0.84 }, Up, 0.17, 0.085, 0.015);
            for (const double q : { -r, r * 0.7 }) L.Lathe({ x + q, s * r, z }, Up, { { 0.07, 0.0 }, { 0.07, 0.1 }, { 0.04, 0.17 }, { 0.065, 0.45 }, { 0.045, 0.7 }, { 0.07, 0.8 }, { 0.07, 0.95 }, { 0.02, 1.02 } }, 12);
        }
        L.Strut({ x + r * 0.7, -r, z + 0.84 }, { x + r * 0.7, r, z + 0.84 }, Up, 0.17, 0.085, 0.015);
        L.Appear(Finish::Spar, { 0.2, 0.12, 0.055 }, Duty::Fitting, 0.77);
        for (const double s : LeftRight)
        {
            for (int k = 0; k < 6; ++k) L.Lathe({ Blend(x - r * 0.85, x + r * 0.55, k / 5.0), s * r, z + 0.64 }, Up, { { 0.013, 0.0 }, { 0.016, 0.2 }, { 0.022, 0.25 }, { 0.026, 0.36 }, { 0.014, 0.44 }, { 0.002, 0.45 } }, 8);
        }
        L.Finalize(60.0);
    }
    ConstructHelm(Plan);

    // Capstan, belfry, boats and lashed provisions
    L.Locate = Plan.NameDeck(W);
    const double SpanLow = F.Point(S.QuarterReach + 0.02, S.Freeboard).X + 2.6, SpanHigh = F.Point(std::min(0.9, S.ForeReach) - 0.02, S.Freeboard).X - 1.4;
    for (double q = SpanHigh; q > SpanLow; q -= 0.4)
    {
        if (!Clear(q, 0.8)) continue;
        const double h = Plan.FloorAt(W, q);
        L.Begin(FittingCategory::Capstan);
        L.Appear(Finish::Dark, { 0.13, 0.076, 0.036 }, Duty::Fitting, 0.7);
        L.Lathe({ q, 0.0, h }, Up, { { 0.56, 0.0 }, { 0.56, 0.08 }, { 0.44, 0.12 }, { 0.36, 0.3 }, { 0.26, 0.55 }, { 0.34, 0.76 }, { 0.48, 0.82 }, { 0.5, 0.98 }, { 0.44, 1.02 }, { 0.002, 1.05 } }, 26);
        for (int i = 0; i < 8; ++i)
        {
            const double θ = (i / 8.0) * τ, c = std::cos(θ), s = std::sin(θ);
            L.Strut({ q + c * 0.4, s * 0.4, h + 0.14 }, { q + c * 0.3, s * 0.3, h + 0.76 }, { c, s, 0.0 }, 0.09, 0.12, 0.015);
            L.Rod({ q + c * 0.42, s * 0.42, h + 0.9 }, { q + c * 1.75, s * 1.75, h + 0.9 }, 0.045, 8);
        }
        L.Finalize(420.0);
        break;
    }
    if (S.ForeRise > 0.0)
    {
        const DeckLevel& D = *Plan.QueryDeck(DeckCategory::Fore);
        const double q = F.Point(S.ForeReach + 0.02, S.Freeboard).X, h = Plan.FloorAt(D, q);
        L.Locate = Plan.NameDeck(D);
        L.Begin(FittingCategory::Belfry);
        L.Appear(Finish::Painted, g.Band, Duty::Fitting, 0.72);
        for (const double s : LeftRight) L.Box({ q - 0.08, s * 0.42 - 0.06, h }, { q + 0.08, s * 0.42 + 0.06, h + 1.5 }, 0.015);
        L.Sweep(TracePath(13, [&](int i) -> Axis3 { const double u = Blend(-1.0, 1.0, i / 12.0); return { q, u * 0.62, h + 1.5 + 0.34 * std::cos((u * π) / 2.0) }; }), 0.085, 9);
        L.Appear(Finish::Bronze, { 0.32, 0.19, 0.06 }, Duty::Fitting, 0.73);
        L.Lathe({ q, 0.0, h + 1.5 }, { 0, 0, -1 }, { { 0.03, -0.02 }, { 0.09, 0.02 }, { 0.12, 0.1 }, { 0.14, 0.26 }, { 0.2, 0.38 }, { 0.21, 0.4 }, { 0.18, 0.4 }, { 0.12, 0.25 }, { 0.02, 0.1 } }, 24);
        L.Finalize(150.0, true);
    }
    L.Locate = Plan.NameDeck(W);
    const double BoatLong = Clamp(S.Length * 0.15, 3.4, 7.0);
    for (int b = 0; b < S.Boats && !Plan.Hatches.empty(); ++b)
    {
        const HatchOpening& h = static_cast<std::size_t>(b) < Plan.Hatches.size() ? Plan.Hatches[static_cast<std::size_t>(b)] : Plan.Hatches.front();
        const double q = (h.x0 + h.x1) / 2.0;
        if (h.x1 - h.x0 + 1.0 < BoatLong && std::any_of(MastX.begin(), MastX.end(), [&](double m) { return std::abs(m - q) < BoatLong / 2.0 + 0.2; })) continue;
        ConstructBoat(L, { q, 0.0, Plan.FloorAt(W, q) + 0.62 }, BoatLong, g.Band);
        break;
    }
    std::vector<const PortOpening*> Waist;
    for (const PortOpening& o : Plan.Ports)
    {
        if (o.Deck == &W) Waist.push_back(&o);
    }
    for (std::size_t i = 0u; i + 1u < Waist.size(); ++i)
    {
        for (const double s : BothSides)
        {
            if (!R.NextChance(0.62)) continue;
            const double q = (Waist[i]->x + Waist[i + 1u]->x) / 2.0, b = F.DeckBreadth(q, S.Freeboard + 0.3, 0.34), h = Plan.FloorAt(W, q, b * 0.9), k = R.NextUnit();
            L.Begin(FittingCategory::Provisions);
            if (k < 0.45)
            {
                ConstructBarrel(L, { q - 0.3, s * (b - 0.42), h }, Up, 0.86, 0.34);
                if (R.NextChance(0.6)) ConstructBarrel(L, { q + 0.42, s * (b - 0.4), h }, Up, 0.74, 0.29);
            }
            else if (k < 0.75) ConstructCoil(L, { q, s * (b - 0.5), h }, 0.36);
            else ConstructCrate(L, { q, s * (b - 0.5), h + 0.32 }, 0.32, R.NextSigned() * 0.3);
            L.Finalize(130.0, true);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       BELOW DECKS
//------------------------------------------------------------------------------------------------------------------------

void ConstructInterior(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    SeededStream  R = Plan.Random.Derive(606);
    const DeckLevel& H = *Plan.QueryDeck(DeckCategory::Hold);
    const DeckLevel *Berth = Plan.QueryDeck(DeckCategory::Berth), *Gun = Plan.QueryDeck(DeckCategory::Gun), *Crew = Berth ? Berth : Gun;
    std::vector<double> MastX;
    for (const MastSpecification& M : S.Masts) MastX.push_back(F.Point(M.Station, 0.0).X);
    const auto   Clear = [&](double x, double y) { return std::abs(y) > 0.9 || std::all_of(MastX.begin(), MastX.end(), [&](double m) { return std::abs(m - x) > 0.9; }); };
    const double Flat = *H.Flat;
    L.Locate = Plan.NameDeck(H);
    for (double t = H.Low + 0.03; t < H.High - 0.03; t += 1.05 / S.Length)
    {
        const double x = F.Point(t, Flat).X, b = F.DeckBreadth(x, Flat + 0.5, 0.45);
        for (double y = 0.55; y < b - 0.3; y += 0.86)
        {
            for (const double s : BothSides)
            {
                if (!Clear(x, y) || R.NextChance(0.22)) continue;
                const double k = R.NextUnit();
                L.Begin(FittingCategory::Provisions);
                if (k < 0.72) ConstructBarrel(L, { x - 0.46, s * y, Flat + 0.4 }, { 1, 0, 0 }, 0.92, 0.36);
                else if (k < 0.92) ConstructCrate(L, { x, s * y, Flat + 0.38 }, 0.34, R.NextSigned() * 0.2);
                else ConstructChest(L, { x, s * y, Flat }, 0.36, R.NextSigned(), true);
                L.Finalize(190.0, true);
            }
        }
    }
    for (double t = Crew ? std::max(0.36, Crew->Low + 0.05) : 1.0; Crew && t < Crew->High - 0.14; t += 3.1 / S.Length)
    {
        for (const double s : BothSides)
        {
            const double x = F.Point(t, S.Freeboard + Crew->Offset).X, b = F.DeckBreadth(x, Plan.FloorAt(*Crew, x) + 1.4, 0.8);
            for (double y = 0.75; y < b; y += 1.05)
            {
                if (R.NextChance(0.3)) continue;
                const double z = Plan.FloorAt(*Crew, x, y) + 1.6;
                L.Locate = Plan.NameDeck(*Crew);
                L.Begin(FittingCategory::Hammock);
                L.Appear(Finish::Canvas, L.Vary({ 0.36, 0.3, 0.2 }, 0.2), Duty::Interior, 0.74);
                L.Sweep(TracePath(11, [&](int i) -> Axis3 { const double u = i / 10.0; return { x + u * 2.3, s * y, z - 0.42 * 4.0 * u * (1.0 - u) }; }), [](double u) { return 0.03 + 0.27 * std::pow(std::sin(π * u), 0.7); }, 12, 0.62);
                L.Finalize(12.0, true);
            }
        }
    }
    // Great cabin
    if (S.QuarterReach > 0.0 && S.QuarterRise > 1.7)
    {
        const double t = std::max(0.09, S.QuarterReach * 0.38), x = F.Point(t, S.Freeboard).X, z = Plan.FloorAt(*Plan.Weather, x);
        L.Locate = Plan.NameDeck(*Plan.Weather);
        L.Begin(FittingCategory::Cabin);
        L.Appear(Finish::Dark, { 0.13, 0.062, 0.026 }, Duty::Interior, 0.72);
        L.Box({ x - 0.5, -0.95, z + 0.72 }, { x + 0.5, 0.95, z + 0.79 }, 0.015);
        for (const double s : LeftRight) L.Box({ x - 0.42, s * 0.68 - 0.22, z }, { x + 0.42, s * 0.68 + 0.22, z + 0.72 }, 0.015);
        L.Appear(Finish::Canvas, { 0.5, 0.42, 0.28 }, Duty::Interior, 0.73);
        L.Box({ x - 0.34, -0.5, z + 0.791 }, { x + 0.32, 0.55, z + 0.797 }, 0.0);
        L.Appear(Finish::Gilding, S.Pigments.Trim, Duty::Interior, 0.73);
        L.Ring({ x + 0.1, 0.72, z + 0.81 }, Up, 0.07, 0.012, 16, 6);
        L.Lathe({ x - 0.2, -0.7, z + 0.79 }, Up, { { 0.09, 0.0 }, { 0.05, 0.02 }, { 0.02, 0.05 }, { 0.02, 0.2 }, { 0.04, 0.22 } }, 12);
        L.Appear(Finish::Lamp, { 1.0, 0.6, 0.25 }, Duty::Interior, 0.73);
        L.Ball({ x - 0.2, -0.7, z + 1.08 }, Axis3 { 0.018, 0.018, 0.045 }, 8, 6);
        L.Appear(Finish::Dark, { 0.1, 0.05, 0.022 }, Duty::Interior, 0.73);
        L.Box({ x - 1.35, -0.3, z + 0.42 }, { x - 0.85, 0.3, z + 0.48 }, 0.01);
        L.Box({ x - 1.39, -0.3, z + 0.48 }, { x - 1.32, 0.3, z + 1.3 }, 0.012);
        for (const double a : { -1.31, -0.89 })
        {
            for (const double b : { -0.26, 0.26 }) L.Box({ x + a - 0.025, b - 0.025, z }, { x + a + 0.025, b + 0.025, z + 0.42 }, 0.006);
        }
        L.Finalize(150.0, true);
        ConstructLantern(Plan, { x + 0.2, 0.0, z + S.QuarterRise - 0.32 }, 0.42, 0.7, true);
        L.Views.push_back({ "Great cabin", { x + 2.4, 0.9, z + 1.55 }, { x - 2.4, -0.3, z + 0.95 } });
    }
    if (Gun)
    {
        const double x = F.Point(0.32, S.Freeboard).X, z = Plan.FloorAt(*Gun, x);
        L.Views.push_back({ "Gun deck", { x, 0.5, z + 1.45 }, { x + 9.0, 1.8, z + 0.8 } });
        L.Locate = Plan.NameDeck(*Gun);
        for (const double t : { 0.36, 0.52, 0.7 })
        {
            const double q = F.Point(t, S.Freeboard).X;
            if (std::all_of(MastX.begin(), MastX.end(), [&](double m) { return std::abs(m - q) > 0.7; })) ConstructLantern(Plan, { q, 0.5, Plan.FloorAt(*Gun, q) + S.DeckSpacing - 0.42 }, 0.34, 0.45, true);
        }
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void ConstructBarrel(TimberLedger& L, const Axis3& Foot, const Axis3& Axis, double h, double r, const Axis3& Tint)
{
    const auto q = [&](double s) -> std::array<double, 2u> { return { r * (0.8 + 0.2 * std::sin(π * s)), h * s }; };
    L.Appear(Finish::Bare, L.Vary(Tint, 0.25), Duty::Interior, 0.73);
    L.Lathe(Foot, Axis, { { r * 0.72, h * 0.04 }, { r * 0.76, 0.0 }, q(0.0), q(0.12), q(0.3), q(0.5), q(0.7), q(0.88), q(1.0), { r * 0.76, h }, { r * 0.72, h * 0.96 }, { 0.002, h * 0.96 } }, 22);
    L.Appear(Finish::Iron, { 0.05, 0.043, 0.037 }, Duty::Interior, 0.73);
    for (const double s : { 0.05, 0.24, 0.76, 0.95 })
    {
        const double a = q(s)[0], b = q(s + 0.05)[0];
        L.Lathe(Foot, Axis, { { a, h * (s - 0.001) }, { a + 0.011, h * s }, { b + 0.011, h * (s + 0.05) }, { b, h * (s + 0.051) } }, 22);
    }
}

void ConstructCrate(TimberLedger& L, const Axis3& C, double h, double Turn)
{
    const Axis3 X { std::cos(Turn), std::sin(Turn), 0.0 }, Y { -X.Y, X.X, 0.0 };
    L.Appear(Finish::Bare, L.Vary({ 0.19, 0.125, 0.065 }, 0.25), Duty::Interior, 0.73);
    for (int i = -2; i <= 2; ++i)
    {
        const double o = (i * h * 2.0) / 5.0;
        for (const double s : LeftRight)
        {
            L.Block(Offset(Offset(C, Y, s * h), Up, o), X, Up, Y, { h, h / 5.2, 0.018 }, 0.005);
            L.Block(Offset(Offset(C, X, s * h), Up, o), Y, Up, X, { h, h / 5.2, 0.018 }, 0.005);
        }
        L.Block(Offset(Offset(C, Up, h), Y, o), X, Y, Up, { h, h / 5.2, 0.018 }, 0.005);
    }
    L.Appear(Finish::Dark, { 0.1, 0.064, 0.036 }, Duty::Interior, 0.73);
    for (const double s : LeftRight)
    {
        for (const double q : LeftRight) L.Block(Offset(Offset(C, X, s * h), Y, q * h), Up, X, Y, { h * 1.02, 0.034, 0.034 }, 0.008);
    }
}

void ConstructChest(TimberLedger& L, const Axis3& C, double h, double Turn, bool Brimming)
{
    const Axis3 X { std::cos(Turn), std::sin(Turn), 0.0 }, Y { -X.Y, X.X, 0.0 };
    L.Appear(Finish::Dark, { 0.11, 0.062, 0.03 }, Duty::Interior, 0.74);
    L.Block(Offset(C, Up, h * 0.55), X, Y, Up, { h, h * 0.62, h * 0.55 }, 0.02);
    const double Tip = Brimming ? 1.15 : 0.0;
    const Axis3  Hinge = Offset(Offset(C, Up, h * 1.1), Y, h * 0.62);
    const auto   Lid = [&](double s)
    {
        SectionRing Out;
        for (int i = 0; i <= 8; ++i)
        {
            const double θ = π * (i / 8.0), a = -h * 0.62 + std::cos(θ) * h * 0.62, b = std::sin(θ) * h * 0.42;
            Out.Append(Offset(Offset(Offset(Hinge, Y, a * std::cos(Tip) + b * std::sin(Tip)), Up, -a * std::sin(Tip) + b * std::cos(Tip)), X, s * h));
        }
        return Out;
    };
    L.Loft({ Lid(-1.0), Lid(1.0) });
    L.Appear(Finish::Iron, Iron, Duty::Interior, 0.74);
    for (const double s : { -0.72, 0.0, 0.72 }) L.Block(Offset(Offset(C, Up, h * 0.55), X, s * h), Up, Y, X, { h * 0.56, h * 0.635, 0.03 }, 0.005);
    if (!Brimming) return;
    L.Appear(Finish::Gilding, { 0.72, 0.45, 0.1 }, Duty::Interior, 0.74);
    L.Ball(Offset(C, Up, h * 1.02), Axis3 { h * 0.86, h * 0.5, h * 0.24 }, 18, 9);
    for (int i = 0; i < 26; ++i)
    {
        const double θ = L.Random.NextUnit() * τ, q = std::sqrt(L.Random.NextUnit()), Lx = L.Random.NextSigned(), Ly = L.Random.NextSigned();
        L.Lathe(Offset(Offset(Offset(C, X, std::cos(θ) * q * h * 0.95), Y, std::sin(θ) * q * h * 0.6), Up, h * (1.24 - 0.22 * q * q)), Unit({ Lx, Ly, 1.4 }), { { 0.002, 0.0 }, { 0.045, 0.0 }, { 0.048, 0.006 }, { 0.002, 0.008 } }, 9);
    }
}

void ConstructOutfit(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    for (const PortOpening& o : Plan.Ports)
    {
        for (const double s : BothSides)
        {
            ConstructPort(Plan, o, s);
            ConstructGun(Plan, o, s);
        }
    }
    ConstructSwivels(Plan);
    ConstructDeckGear(Plan);
    ConstructInterior(Plan);
    if (S.QuarterReach <= 0.0 || S.QuarterRise <= 1.7) return;
    const double t = S.QuarterReach + 0.012, x = F.Point(t, S.Freeboard).X + 0.22;
    for (const double s : BothSides)
    {
        Plan.Ledger.Locate = Plan.NameDeck(*Plan.Weather);
        ConstructLantern(Plan, { x, s * F.DeckBreadth(x, S.Freeboard + 1.0, 0.3) * 0.46, F.Sheer(t) + S.QuarterRise - 0.06 }, 0.4, 0.8, true);
    }
}

} // namespace Frontier::GeometrySpace::Nautical
