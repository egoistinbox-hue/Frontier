/*============================================================================================================================================
                                                              HULLFORM.CPP
============================================================================================================================================*/
// 🧩 Longitudinal lines, section shape and inverse station lookup of the analytic hull surface

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/HullForm.h"

#include <array>

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr double WidestHeight = 0.7;  // [-] - Fraction of moulded depth carrying the greatest breadth
constexpr double StemHalf     = 0.17; // [m] - Half thickness of the stem

} // namespace

HullForm::HullForm(const VesselSpecification& Specification)
    : Spec(Specification), Lookup(static_cast<std::size_t>(LookupX * LookupZ), 0.0f)
{
    LowX  = CounterLine(2.2) - 0.6;
    HighX = StemLine(1.7) + 0.6;
    LowZ  = -Spec.Draft * 1.08;
    HighZ = Spec.Freeboard + Spec.SheerAft + Spec.QuarterRise + Spec.PoopRise + Spec.Bulwark + 1.0;
    for (int r = 0; r < LookupZ; ++r)
    {
        const double z = Blend(LowZ, HighZ, r / static_cast<double>(LookupZ - 1));
        for (int c = 0; c < LookupX; ++c)
        {
            const double x = Blend(LowX, HighX, c / static_cast<double>(LookupX - 1)), t = StationAt(x, z);
            if (t >= 0.0 && t <= 1.0 && z >= KeelLine(t) && z <= TopLine(t)) Lookup[static_cast<std::size_t>(r * LookupX + c)] = static_cast<float>(HalfBreadth(t, z));
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   LONGITUDINAL LINES
//------------------------------------------------------------------------------------------------------------------------

double HullForm::Sheer(double t) const noexcept
{
    constexpr double Middle = 0.47;
    return t > Middle ? Spec.Freeboard + Spec.SheerFore * std::pow((t - Middle) / (1.0 - Middle), 2.1) : Spec.Freeboard + Spec.SheerAft * std::pow((Middle - t) / Middle, 1.8);
}

double HullForm::KeelLine(double t) const noexcept { return -Spec.Draft * (1.0 + 0.07 * (0.5 - t)); }

double HullForm::TopLine(double t) const noexcept
{
    const VesselSpecification& S = Spec;
    const double w = 1.7 / S.Length;
    double Rise = S.Bulwark + (S.QuarterRise + 0.42 - S.Bulwark) * (S.QuarterReach > 0.0 ? 1.0 - SmoothRamp(S.QuarterReach - w * 0.25, S.QuarterReach + w, t) : 0.0);
    if (S.PoopReach > 0.0) Rise += S.PoopRise * (1.0 - SmoothRamp(S.PoopReach - w * 0.25, S.PoopReach + w * 0.8, t));
    if (S.ForeRise > 0.0) Rise += (S.ForeRise + 0.34 - S.Bulwark) * SmoothRamp(S.ForeReach - w, S.ForeReach + w * 0.25, t);
    return Sheer(t) + Rise;
}

double HullForm::StemLine(double v) const noexcept
{
    return Spec.Length * 0.5 - Spec.StemRake * std::pow(1.0 - std::min(1.0, std::max(0.0, v)), Spec.StemCurve) + std::max(0.0, v - 1.0) * (0.7 + Spec.StemRake * 0.16);
}

double HullForm::CounterLine(double v) const noexcept
{
    return -Spec.Length * 0.5 + Spec.SternOverhang * 0.85 - 0.25 * v - SmoothRamp(0.5, 1.04, v) * Spec.SternOverhang - std::max(0.0, v - 1.0) * (1.1 + Spec.SternOverhang * 0.28);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        SURFACE
//------------------------------------------------------------------------------------------------------------------------

double HullForm::Relative(double t, double z) const noexcept
{
    const double k = KeelLine(t);
    return (z - k) / (Sheer(t) - k);
}

double HullForm::HalfBreadth(double t, double z) const noexcept
{
    const VesselSpecification& S = Spec;
    const double v = Relative(t, z), Tm = S.WidestStation;
    double Plan = 0.0;
    if (t >= Tm)
    {
        const double u = (t - Tm) / (1.0 - Tm), n = Blend(S.EntryFineness, S.BowFullness, SmoothRamp(0.1, 0.95, v));
        Plan = std::pow(std::max(0.0, 1.0 - std::pow(u, n)), Blend(1.02, 0.66, Saturate(v)));
    }
    else
    {
        const double u = (Tm - t) / Tm, Tail = S.TransomFraction * SmoothRamp(0.34, 0.88, v), n = Blend(1.7, 2.7, SmoothRamp(0.2, 0.9, v));
        Plan = Tail + (1.0 - Tail) * std::pow(std::max(0.0, 1.0 - std::pow(u, n)), 0.86);
    }
    const double Ends = std::pow(std::abs(2.0 * t - 1.0), 2.1);
    double Section = 0.0;
    if (v <= WidestHeight)
    {
        const double w = std::max(0.0, v) / WidestHeight;
        Section = std::pow(1.0 - std::pow(1.0 - w, Blend(S.BilgeRoundness, 1.35, Ends)), Blend(0.56, 0.98, Ends));
    }
    else
    {
        const double w    = (v - WidestHeight) / (1.0 - WidestHeight);
        const double Lean = S.Tumblehome * 0.42 * (w < 1.6 ? std::pow(w, 1.7) : std::pow(1.6, 1.7) + (w - 1.6) * 1.35);
        Section = std::max(0.34, 1.0 - Lean * (1.0 - SmoothRamp(0.78, 1.0, t)) + S.BowFlare * SmoothRamp(0.6, 0.95, t) * w);
    }
    return StemHalf + (S.Breadth * 0.5 - StemHalf) * Plan * Section;
}

Axis3 HullForm::Point(double t, double z, double Side) const noexcept
{
    const double v = Relative(t, z);
    return { Blend(CounterLine(v), StemLine(v), t), Side * HalfBreadth(t, z), z };
}

Axis3 HullForm::Outward(double t, double z, double Side) const noexcept
{
    constexpr double d = 0.006;
    const Axis3 Fore = Point(std::min(1.0, t + d), z) - Point(std::max(0.0, t - d), z), Rise = Point(t, z + 0.06) - Point(t, z - 0.06);
    const Axis3 n    = Unit(Cross(Rise, Fore), { 0.0, 1.0, 0.0 });
    return n.Y < 0.0 ? Axis3 { -n.X, -n.Y * Side, -n.Z } : Axis3 { n.X, n.Y * Side, n.Z };
}

double HullForm::StationAt(double x, double z) const noexcept
{
    double t = Saturate((x + Spec.Length * 0.5) / Spec.Length);
    for (int i = 0; i < 6; ++i)
    {
        const double v = Relative(Saturate(t), z), Aft = CounterLine(v);
        t = (x - Aft) / (StemLine(v) - Aft);
    }
    return t;
}

double HullForm::BreadthAt(double x, double z) const noexcept
{
    if (x < LowX || x > HighX || z < LowZ || z > HighZ) return 0.0;
    const double Fx = ((x - LowX) / (HighX - LowX)) * (LookupX - 1), Fz = ((z - LowZ) / (HighZ - LowZ)) * (LookupZ - 1);
    const int    i = std::min(LookupX - 2, static_cast<int>(std::floor(Fx))), j = std::min(LookupZ - 2, static_cast<int>(std::floor(Fz)));
    const std::size_t a = static_cast<std::size_t>(j * LookupX + i);
    const auto   Read = [&](std::size_t Slot) { return static_cast<double>(Lookup[Slot]); };
    return Blend(Blend(Read(a), Read(a + 1u), Fx - i), Blend(Read(a + LookupX), Read(a + LookupX + 1u), Fx - i), Fz - j);
}

double HullForm::DeckBreadth(double x, double z, double Inset) const noexcept { return std::max(0.0, HalfBreadth(Saturate(StationAt(x, z)), z) - Inset); }

double HullForm::GirthHeight(double t, double Low, double High, double Fraction) const noexcept
{
    constexpr int n = 18;
    std::array<double, n + 1> Run {};
    double y0 = HalfBreadth(t, Low), z0 = Low;
    for (int i = 1; i <= n; ++i)
    {
        const double z = Blend(Low, High, i / static_cast<double>(n)), y = HalfBreadth(t, z);
        Run[static_cast<std::size_t>(i)] = Run[static_cast<std::size_t>(i - 1)] + std::hypot(y - y0, z - z0);
        y0 = y;
        z0 = z;
    }
    const double Goal = Fraction * Run[n];
    for (int i = 1; i <= n; ++i)
    {
        const double Here = Run[static_cast<std::size_t>(i)], Before = Run[static_cast<std::size_t>(i - 1)];
        if (Here >= Goal) return Blend(Low, High, (i - 1 + (Goal - Before) / std::max(1.0e-6, Here - Before)) / n);
    }
    return High;
}

} // namespace Frontier::GeometrySpace::Nautical
