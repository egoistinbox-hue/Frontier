/*============================================================================================================================================
                                                          PROWCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Knee of the head, swept head rails, beakheads, xebec spur, ram patterns, toothed maw, catheads and bower anchors

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/ProwConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/FigureheadSculpture.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr Axis3 Up { 0.0, 0.0, 1.0 };
constexpr Axis3 IronTint { 0.05, 0.047, 0.045 };
constexpr std::array<double, 2u> BothSides { 1.0, -1.0 };

using BendTriple = std::array<Axis3, 3u>;

// Solid knee between an upper and a lower sweep.
void ConstructKnee(TimberLedger& L, const BendTriple& Upper, const BendTriple& Lower, double Root, double Tip)
{
    L.Timber(TraceRings(11, [&](int i)
    {
        const double s = i / 10.0;
        const Axis3  a = Arc(Upper[0], Upper[1], Upper[2], s), b = Arc(Lower[0], Lower[1], Lower[2], s), D = a - b;
        return TimberLedger::Section(Between(a, b, 0.5), { 0, 1, 0 }, Unit(D, Up), Blend(Root, Tip, s), std::max(0.05, std::hypot(D.X, D.Z) / 2.0), 0.035);
    }));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          RAMS
//------------------------------------------------------------------------------------------------------------------------

void ConstructRam(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    constexpr double z = 0.15;
    constexpr Axis3  Iron { 0.055, 0.051, 0.048 };
    const Axis3  Root { F.StemLine(F.Relative(1.0, z)) - 0.2, 0.0, z };
    const double Long = S.Length * 0.085, k = 0.75 + S.Breadth * 0.03;
    L.Locate = [](const Axis3&) { return std::string("N|2"); };
    Plan.Fasten("N|2", Plan.KeelKey({ Root.X - 0.5, 0.0, z }), 0.22, Root, "Bolted");

    // Diagonal shores carry the blow back into the wales
    L.Appear(Finish::Tarred, { 0.03, 0.022, 0.017 }, Duty::Prow, 0.62);
    for (const double s : BothSides)
    {
        for (const double h : { -0.5, 0.75 })
        {
            const Axis3 p = F.Point(0.9, z + h), n = F.Outward(0.9, z + h);
            L.Member({ Mirror(Offset(p, n, 0.12), s), Mirror(Offset(F.Point(0.96, z + h * 0.7), F.Outward(0.96, z + h * 0.7), 0.2), s), Offset(Root, { 1.0, s * 0.12, h * 0.25 }, 0.9) }, Up, 0.24, 0.28, 0.04, true);
        }
    }
    L.Spar({ Root.X - 0.4, 0.0, z }, { Root.X + Long * 0.86, 0.0, z - 0.08 }, 0.36 * k, 0.36 * k * 0.6, 3, 16, true);
    L.Begin(FittingCategory::RamIron);
    L.Appear(Finish::Iron, Iron, Duty::Prow, 0.65);
    for (int i = 0; i < 5; ++i)
    {
        const double x = Root.X + 0.3 + (i * Long * 0.5) / 4.0, r = 0.37 * k * (1.0 - 0.055 * i);
        L.Lathe({ x - 0.07, 0.0, z - 0.01 * i }, { 1.0, 0.0, -0.01 }, { { r, 0.0 }, { r + 0.03, 0.015 }, { r + 0.03, 0.125 }, { r, 0.14 } }, 22);
        for (int j = 0; j < 10; ++j)
        {
            const double θ = (j / 10.0) * τ;
            L.Ball({ x, std::cos(θ) * (r + 0.03), z + std::sin(θ) * (r + 0.03) }, 0.035, 8, 6);
        }
    }
    const Axis3 T { Root.X + Long * 0.84, 0.0, z - 0.05 };
    if (S.Prow == ProwStyle::IronSpike)
    {
        L.Lathe(T, { 1.0, 0.0, -0.02 }, { { 0.24 * k, -0.1 }, { 0.27 * k, 0.0 }, { 0.2 * k, 0.16 }, { 0.16 * k, 0.3 }, { 0.004, Long * 0.62 } }, 18);
        for (int i = 0; i < 6; ++i)
        {
            const double θ = (i / 6.0) * τ + 0.4;
            L.Lathe({ T.X - 0.1, std::cos(θ) * 0.24 * k, T.Z + std::sin(θ) * 0.24 * k }, { 0.8, std::cos(θ) * 0.5, std::sin(θ) * 0.5 }, { { 0.07 * k, 0.0 }, { 0.004, 0.62 * k } }, 9);
        }
    }
    else if (S.Prow == ProwStyle::TripleFin)
    {
        for (const double h : { -0.32, 0.0, 0.32 })
        {
            RingList Rings;
            for (const double s : { 0.0, 0.35, 0.75, 1.0 })
            {
                const Axis3  c = Offset(T, { 1, 0, 0 }, -0.5 + s * Long * 0.42);
                const double w = Blend(0.46, 0.1, s) * k;
                Rings.push_back({ { c.X, -w, c.Z + h * k }, { c.X, 0.0, c.Z + h * k - 0.07 }, { c.X, w, c.Z + h * k }, { c.X, 0.0, c.Z + h * k + 0.07 } });
            }
            L.Loft(Rings);
        }
    }
    else
    {
        L.Loft(TraceRings(3, [&](int i) { const double s = i * 0.5; return TimberLedger::Section({ T.X - 0.5 + s * Long * 0.4, 0.0, T.Z }, { 0, 1, 0 }, Up, Blend(0.34, 0.05, s) * k, Blend(0.42, 0.62, s) * k, 0.03); }));
        for (int i = 0; i < 4; ++i)
        {
            for (int j = -2; j <= 2; ++j)
            {
                for (const double s : BothSides) L.Lathe({ T.X - 0.42 + i * 0.26, s * Blend(0.33, 0.1, i / 3.6) * k, T.Z + j * 0.18 * k }, { 0.4, s, 0.0 }, { { 0.05, 0.0 }, { 0.004, 0.15 } }, 8);
            }
        }
    }
    L.Finalize(900.0);
}

// Drowned-ship maw: the forefoot opens into two toothed jaws around the ram.
void ConstructMaw(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const double z = S.Freeboard * 0.34, X = F.StemLine(F.Relative(1.0, z)), Long = S.Length * 0.11, Wide = S.Breadth * 0.2;
    L.Locate = [](const Axis3&) { return std::string("N|2"); };
    Plan.Fasten("N|2", Plan.KeelKey({ X - 0.5, 0.0, z }), 0.2, { X, 0.0, z }, "Bolted");
    const auto Jaw = [&](double Lift, double s, double k) -> Axis3
    {
        const double Gape = 0.95 + Long * 0.16;
        return { X - 1.2 + (Long + 1.2) * std::sin(k * π * 0.5), s * Wide * std::pow(std::cos(k * π * 0.5), 0.8) * (Lift > 0.0 ? 1.12 : 0.95), z + Lift * Gape * (0.55 + 0.5 * k) + (Lift > 0.0 ? 0.42 * k * k : -0.12 * k) };
    };
    for (const double Lift : BothSides)
    {
        for (const double s : BothSides)
        {
            L.Appear(Finish::Tarred, L.Vary(S.Pigments.Wale, 0.3), Duty::Prow, 0.62);
            for (int r = 0; r < 3; ++r) L.Member(TracePath(12, [&](int i) -> Axis3 { const Axis3 q = Jaw(Lift, s, i / 11.0); return { q.X - r * 0.1, q.Y + s * 0.05 * r, q.Z + Lift * r * 0.24 }; }), Up, [](double k) { return 0.36 - 0.12 * k; }, 0.26, 0.05, true);
        }
        L.Begin(FittingCategory::Teeth);
        L.Appear(Finish::Bone, { 0.44, 0.38, 0.27 }, Duty::Prow, 0.65);
        for (const double s : BothSides)
        {
            for (int i = 0; i < 13; ++i)
            {
                const double k = 0.1 + (i / 12.0) * 0.88;
                const Axis3  q = Jaw(Lift, s, k);
                const double h = (0.34 + 0.4 * Plan.Random.NextUnit()) * (0.7 + 0.5 * k) * (i % 3 == 0 ? 1.35 : 1.0), Lean = Plan.Random.NextSigned() * 0.14;
                L.Lathe({ q.X, q.Y * 0.96, q.Z - Lift * 0.1 }, { 0.16 + Lean, -s * 0.12, -Lift }, { { 0.1, -0.06 }, { 0.105, 0.04 }, { 0.07, h * 0.5 }, { 0.004, h } }, 9);
            }
        }
        L.Finalize(80.0);
    }
    L.Begin(FittingCategory::MawEyes);
    L.Appear(Finish::Lamp, { 0.45, 0.95, 0.6 }, Duty::Prow, 0.66);
    for (const double s : BothSides) { const Axis3 q = Jaw(1.0, s, 0.42); L.Ball({ q.X - 0.35, q.Y + s * 0.2, q.Z + 0.92 }, 0.13, 14, 10); }
    L.Finalize(8.0);
    L.Begin(FittingCategory::Brows);
    L.Appear(Finish::Bone, { 0.3, 0.26, 0.2 }, Duty::Prow, 0.66);
    for (const double s : BothSides) { const Axis3 q = Jaw(1.0, s, 0.42); L.Sweep({ { q.X - 1.1, q.Y + s * 0.42, q.Z + 1.35 }, { q.X - 0.4, q.Y + s * 0.34, q.Z + 1.22 }, { q.X + 0.35, q.Y + s * 0.02, q.Z + 0.82 } }, [](double k) { return 0.17 - 0.09 * k; }, 10); }
    L.Finalize(30.0);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     GROUND TACKLE
//------------------------------------------------------------------------------------------------------------------------

void ConstructAnchor(TimberLedger& L, const Axis3& Ring, double k, double Side)
{
    constexpr Axis3 Iron { 0.05, 0.047, 0.044 }, Arm { 0.93, 0.0, -0.16 };
    const Axis3 Down = Unit({ -0.16, Side * 0.03, -1.0 }), Crown = Offset(Ring, Down, 2.15 * k);
    L.Begin(FittingCategory::Anchor);
    L.Appear(Finish::Iron, Iron, Duty::Gun, 0.7);
    L.Ring(Offset(Ring, Up, 0.12 * k), { 0, 1, 0 }, 0.16 * k, 0.028 * k, 20, 8);
    L.Spar(Ring, Crown, 0.062 * k, 0.095 * k, 2, 12);
    PathList Curve;
    for (const double s : { -1.0, -0.8, -0.55, -0.25, 0.0, 0.25, 0.55, 0.8, 1.0 }) Curve.push_back(Offset(Offset(Crown, Arm, s * 0.78 * k), Down, -0.44 * k * s * s));
    L.Sweep(Curve, [&](double s) { return (0.095 - 0.045 * std::abs(s * 2.0 - 1.0)) * k; }, 10);
    for (const double s : { -1.0, 1.0 })
    {
        const Axis3 E = Offset(Offset(Crown, Arm, s * 0.68 * k), Down, -0.34 * k), T = Unit(Offset(Arm * s, Down, -0.85));
        L.Blade(Offset(E, T, -0.17 * k), Offset(E, T, 0.05 * k), Offset(E, T, 0.4 * k), Offset(Arm * -s, Down, -1.0), 0.17 * k, 0.03 * k, 6);
    }
    L.Appear(Finish::Dark, { 0.08, 0.05, 0.03 }, Duty::Gun, 0.7);
    const Axis3 St = Offset(Ring, Down, 0.24 * k);
    for (const double s : { -1.0, 1.0 }) L.Loft(TraceRings(3, [&](int i) { const double u = i * 0.5; return TimberLedger::Section({ St.X, St.Y + s * u * 0.98 * k, St.Z }, { 1, 0, 0 }, Up, 0.09 * k * (1.0 - 0.45 * u), 0.1 * k * (1.0 - 0.45 * u), 0.012); }));
    L.Appear(Finish::Iron, Iron, Duty::Gun, 0.7);
    for (const double s : { -0.7, -0.35, 0.35, 0.7 }) L.Box({ St.X - 0.09 * k, St.Y + s * k - 0.025, St.Z - 0.1 * k }, { St.X + 0.09 * k, St.Y + s * k + 0.025, St.Z + 0.1 * k }, 0.006);
    L.Finalize(420.0 * k * k * k, true);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void ConstructProw(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const double z1 = F.Sheer(1.0), x1 = F.StemLine(1.0) + 0.2, Reach = S.ProwReach;
    const double Long = S.Prow == ProwStyle::GalleonBeak ? 1.35 : S.Prow == ProwStyle::XebecSpur ? 1.7 : S.Prow == ProwStyle::KneeProw ? 0.72 : 1.0;
    const Axis3  Tip { x1 + Reach * Long, 0.0, z1 + (S.Prow == ProwStyle::XebecSpur ? 0.55 : S.Prow == ProwStyle::GalleonBeak ? 0.15 : -0.1) + Reach * 0.12 };
    L.Locate = [Middle = x1 + Reach * Long * 0.5](const Axis3& C) { return std::string(C.X < Middle ? "N|0" : "N|1"); };
    Plan.Fasten("N|0", Plan.KeelKey({ x1 - 0.6, 0.0, z1 - 0.6 }), 0.16, { x1, 0.0, z1 - 0.5 }, "Bolted");

    // ① Knee of the head sweeps from the forefoot to the figure
    const double Heel = S.Freeboard * (S.Prow == ProwStyle::GalleonBeak ? 0.42 : 0.12), hx = F.StemLine(F.Relative(1.0, Heel)) + 0.2;
    L.Appear(Finish::Tarred, L.Vary(g.Wale, 0.2), Duty::Prow, 0.61);
    ConstructKnee(L, { Axis3 { x1 - 0.1, 0.0, z1 - 0.15 }, Axis3 { x1 + Reach * Long * 0.5, 0.0, z1 - 0.62 }, Offset(Tip, Up, -0.12) }, { Axis3 { hx, 0.0, Heel }, Axis3 { x1 + Reach * Long * 0.42, 0.0, Heel + 0.42 }, Offset(Tip, { -0.35, 0.0, -1.0 }, 0.52) }, 0.2, 0.1);
    if (S.Ornament > 0.35)
    {
        L.Begin(FittingCategory::CheekScrolls);
        L.Appear(Finish::Gilding, g.Trim, Duty::Prow, 0.63);
        for (const double s : BothSides)
        {
            L.Sweep({ { x1 - 0.4, s * 0.55, z1 - 0.72 }, { x1 + Reach * Long * 0.3, s * 0.3, z1 - 0.84 }, { x1 + Reach * Long * 0.72, s * 0.2, z1 - 0.52 } }, [](double k) { return 0.07 - 0.03 * k; }, 9);
            L.Scroll({ x1 + Reach * Long * 0.8, s * 0.17, z1 - 0.38 }, { 1, 0, 0 }, Up, 0.24, 1.5, 0.05, 3.4);
        }
        L.Finalize(40.0);
    }

    // ② Head rails, their brackets and the seat grating
    if (S.Prow != ProwStyle::KneeProw)
    {
        constexpr double Side = 0.93;
        const int    Rails = S.Prow == ProwStyle::GalleonBeak ? 3 : 2;
        const double zs = F.Sheer(Side);
        const Axis3  Hull = F.Point(Side, zs);
        for (const double s : BothSides)
        {
            const auto Curve = [&](int r, double k)
            {
                const double Drop = 0.05 + r * 0.42;
                const Axis3  A { Hull.X - 0.2, s * (Hull.Y + 0.12), zs + 0.5 - Drop }, B { Tip.X - 0.25 - r * 0.12, s * (0.12 + r * 0.02), Tip.Z + 0.12 - Drop * 0.78 }, M { Blend(A.X, B.X, 0.52), s * Hull.Y * 0.62, std::min(A.Z, B.Z) - 0.38 - Reach * 0.05 };
                return Arc(A, M, B, k);
            };
            for (int r = 0; r < Rails; ++r)
            {
                L.Appear(r == 0 ? Finish::Gilding : Finish::Painted, r == 0 ? g.Trim : g.Band, Duty::Prow, 0.64);
                L.Member(TracePath(13, [&](int i) { return Curve(r, i / 12.0); }), Up, 0.12, 0.17 - r * 0.02, 0.03, true);
            }
            L.Begin(FittingCategory::HeadTimbers);
            L.Appear(Finish::Dark, L.Vary({ 0.13, 0.08, 0.04 }, 0.1), Duty::Prow, 0.63);
            for (int i = 1; i <= 5; ++i)
            {
                const double k = 0.18 + i * 0.135;
                const Axis3  A = Curve(0, k), B = Curve(Rails - 1, k), Foot { A.X - 0.05, s * 0.18, std::max(Heel + 0.2, B.Z - 0.5) };
                L.Sweep({ Offset(A, Up, 0.07), Between(A, B, 0.6), B, Foot }, [](double q) { return 0.075 - 0.02 * q; }, 8, 0.8);
            }
            L.Finalize(70.0);
        }
        L.Begin(FittingCategory::HeadGrating);
        L.Appear(Finish::Deck, g.Deck, Duty::Prow, 0.64);
        const double x0 = x1 + 0.15, xe = Tip.X - Reach * 0.35, y0 = Hull.Y * 0.5, zf = z1 - 0.2;
        const int    n = std::max(4, static_cast<int>(RoundHalfUp((xe - x0) / 0.17)));
        for (int i = 0; i <= n; ++i)
        {
            const double k = i / static_cast<double>(n), w = Blend(y0, 0.24, std::pow(k, 0.8));
            L.Box({ Blend(x0, xe, k) - 0.035, -w, zf + k * 0.12 }, { Blend(x0, xe, k) + 0.035, w, zf + k * 0.12 + 0.055 }, 0.008);
        }
        for (int i = -3; i <= 3; ++i) L.Strut({ x0 - 0.1, (i / 3.0) * y0 * 0.95, zf - 0.02 }, { xe, (i / 3.0) * 0.22, zf + 0.1 }, Up, 0.05, 0.06, 0.008);
        L.Finalize(120.0);
    }
    if (S.Prow == ProwStyle::XebecSpur)
    {
        const Axis3 End = Offset(Tip, { 0.94, 0.0, 0.18 }, S.Length * 0.06);
        L.Appear(Finish::Dark, { 0.1, 0.06, 0.03 }, Duty::Prow, 0.64);
        L.Spar({ x1 - 1.5, 0.0, z1 + 0.25 }, End, 0.16, 0.05, 6, 14, true);
        L.Begin(FittingCategory::SpurCap);
        L.Appear(Finish::Iron, IronTint, Duty::Prow, 0.65);
        L.Lathe(End, { 0.98, 0.0, 0.18 }, { { 0.07, 0.0 }, { 0.075, 0.1 }, { 0.05, 0.2 }, { 0.004, 0.62 } }, 12);
        L.Finalize(25.0);
    }

    if (S.Prow == ProwStyle::IronSpike || S.Prow == ProwStyle::TripleFin || S.Prow == ProwStyle::StuddedChisel) ConstructRam(Plan);
    if (S.Prow == ProwStyle::ToothedRam) ConstructMaw(Plan);

    // ③ Catheads swing the bowers clear of the planking
    const double     tc = S.ForeRise > 0.0 ? 0.925 : 0.905;
    const DeckLevel& D  = Plan.TopDeck(tc);
    const double     zc = Plan.Floor(D, tc) + (D.Category == DeckCategory::Fore ? 0.36 : S.Bulwark * 0.86);
    for (const double s : BothSides)
    {
        const Axis3 p = F.Point(tc, zc), Dir = Unit({ 0.62, s, 0.2 }), Root { p.X - 0.7, s * (p.Y - 1.0), zc - 0.16 }, End = Offset({ p.X, s * p.Y, zc }, Dir, 0.95 + S.Breadth * 0.05);
        const std::string Seat = Plan.SkinKey({ p.X, s * p.Y, zc - 0.3 });
        L.Locate = [Seat](const Axis3&) { return Seat; };
        L.Begin(FittingCategory::Cathead);
        L.Appear(Finish::Dark, g.Wale, Duty::Prow, 0.66);
        L.Strut(Root, End, Up, 0.24, 0.26, 0.03);
        L.Sweep({ Offset(End, Dir, -0.5), { p.X + 0.12, s * (p.Y + 0.32), zc - 0.6 }, { p.X + 0.05, s * (p.Y + 0.12), zc - 1.05 } }, 0.09, 9);
        L.Appear(Finish::Gilding, g.Trim, Duty::Prow, 0.66);
        L.Lathe(End, Dir, { { 0.15, 0.0 }, { 0.16, 0.04 }, { 0.1, 0.07 }, { 0.05, 0.1 }, { 0.002, 0.12 } }, 16);
        L.Finalize(120.0);
        ConstructAnchor(L, Offset(End, Up, -0.62), 0.62 + S.Length * 0.0125, s);
        L.Begin(FittingCategory::Hawse);
        L.Appear(Finish::Iron, IronTint, Duty::Prow, 0.66);
        const Axis3 h = F.Point(0.965, z1 - 0.62), n = F.Outward(0.965, z1 - 0.62);
        L.Ring(Mirror(Offset(h, n, 0.1), s), Mirror(n, s), 0.2, 0.055, 20, 9);
        L.Finalize(30.0);
    }

    // ④ The figure rides on the end of the knee
    L.Locate = [](const Axis3&) { return std::string("N|1"); };
    if (S.Figurehead != FigureheadCategory::Absent) ConstructFigurehead(L, S.Figurehead, Plan.Random.Derive(77), Tip, Unit({ 1.0, 0.0, 0.18 }), S.FigureScale, g.Figure);
}

} // namespace Frontier::GeometrySpace::Nautical
