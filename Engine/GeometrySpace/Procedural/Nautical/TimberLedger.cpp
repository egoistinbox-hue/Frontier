/*============================================================================================================================================
                                                             TIMBERLEDGER.CPP
============================================================================================================================================*/
// 🧩 Lofting, turned work, sweeps and carved ornament appended to the shared surface lanes

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/TimberLedger.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr double EdgeScale = 128.0; // [1/m] - Edge distances fit in 8 bits, so 2 m is the longest distance that matters

[[nodiscard]] uint8_t EncodeShade(double x) noexcept { return static_cast<uint8_t>(std::max(0.0, std::min(255.0, RoundHalfUp(std::sqrt(std::max(0.0, x)) * 255.0)))); }
[[nodiscard]] int     QuantizeEdge(double d) noexcept { return static_cast<int>(std::max(0.0, std::min(255.0, RoundHalfUp(d * EdgeScale)))); }

} // namespace

TimberLedger::TimberLedger(SeededStream Stream) : Locate([](const Axis3&) { return std::string("Hull"); }), Random(Stream)
{
    constexpr std::size_t Expected = 1u << 20u;
    Lanes.Position.reserve(Expected * 3u);
    Lanes.Normal.reserve(Expected * 4u);
    Lanes.Tint.reserve(Expected * 4u);
    Lanes.Grain.reserve(Expected * 2u);
    Lanes.Edge.reserve(Expected * 4u);
    Lanes.Mark.reserve(Expected * 4u);
    Lanes.Cell.reserve(Expected);
    Lanes.Index.reserve(Expected * 3u);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       APPEARANCE
//------------------------------------------------------------------------------------------------------------------------

void TimberLedger::Appear(Finish Surface, const Axis3& Tint, Duty Purpose, double Order)
{
    ActiveFinish = Surface;
    ActiveDuty   = Purpose;
    ActiveOrder  = Order;
    Encoded      = { EncodeShade(Tint.X), EncodeShade(Tint.Y), EncodeShade(Tint.Z) };
}

Axis3 TimberLedger::Vary(const Axis3& Tint, double Amount)
{
    const double k = 1.0 + Random.NextSigned() * Amount, w = Random.NextSigned() * Amount * 0.3;
    return { Tint.X * (k + w), Tint.Y * k, Tint.Z * (k - w) };
}

uint32_t TimberLedger::AcquireCell(const std::string& Key)
{
    const auto [Entry, Inserted] = CellKeys.try_emplace(Key, static_cast<uint32_t>(CellNames.size()));
    if (Inserted) CellNames.push_back(Key);
    return Entry->second;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      RAW GEOMETRY
//------------------------------------------------------------------------------------------------------------------------

uint32_t TimberLedger::AppendVertex(const Axis3& P, const Axis3& N, double Along, double Across, int E0, int E1, int E2, int E3, uint32_t Cell)
{
    const uint32_t Slot = Lanes.CountVertices();
    const Axis3    Q    = Warp ? Warp(P) : P;
    Lanes.Position.insert(Lanes.Position.end(), { static_cast<float>(Q.X), static_cast<float>(Q.Y), static_cast<float>(Q.Z) });
    Lanes.Normal.insert(Lanes.Normal.end(), { static_cast<int16_t>(N.X * 32767.0), static_cast<int16_t>(N.Y * 32767.0), static_cast<int16_t>(N.Z * 32767.0), int16_t { 0 } });
    Lanes.Tint.insert(Lanes.Tint.end(), { Encoded[0], Encoded[1], Encoded[2], static_cast<uint8_t>(ActiveTone) });
    Lanes.Grain.insert(Lanes.Grain.end(), { static_cast<float>(Along), static_cast<float>(Across) });
    Lanes.Edge.insert(Lanes.Edge.end(), { static_cast<uint8_t>(E0), static_cast<uint8_t>(E1), static_cast<uint8_t>(E2), static_cast<uint8_t>(E3) });
    Lanes.Mark.insert(Lanes.Mark.end(), { static_cast<uint8_t>(ActiveFinish), static_cast<uint8_t>(ActiveDuty), uint8_t { 0 }, static_cast<uint8_t>(std::max(0.0, std::min(255.0, ActiveOrder * 255.0))) });
    Lanes.Cell.push_back(static_cast<uint16_t>(Cell));
    return Slot;
}

void TimberLedger::AppendTriangle(uint32_t A, uint32_t B, uint32_t C) { Lanes.Index.insert(Lanes.Index.end(), { A, B, C }); }

//------------------------------------------------------------------------------------------------------------------------
//                                                     LOFTED TIMBER
//------------------------------------------------------------------------------------------------------------------------

uint32_t TimberLedger::Loft(const RingList& Rings, const LoftOptions& Options)
{
    const std::size_t n = Rings.front().Count, Count = Rings.size();
    std::vector<Axis3>  Centres(Count);
    std::vector<double> Reach(Count);
    for (std::size_t r = 0u; r < Count; ++r) Centres[r] = Rings[r].Centre();
    const double Shift = Random.NextUnit() * 37.0, Skew = Random.NextUnit() * 11.0;
    ActiveTone = Options.Tone ? *Options.Tone : static_cast<int>(std::floor(Random.NextBetween(48.0, 208.0)));

    Reach[0] = Options.Along;
    for (std::size_t r = 1u; r < Count; ++r) Reach[r] = Reach[r - 1u] + Distance(Centres[r], Centres[r - 1u]);
    const double Total = Reach[Count - 1u] - Reach[0];
    std::array<double, SectionRing::Capacity + 1u> Around {};
    for (std::size_t s = 0u; s < n; ++s) Around[s + 1u] = Around[s] + Distance(Rings[0][s], Rings[0][(s + 1u) % n]);

    // ① One outward normal per side and gap, then average along the run so gentle curves stay smooth
    SideNormals.resize((Count - 1u) * n);
    const auto Side = [&](std::size_t r, std::size_t s) -> Axis3& { return SideNormals[r * n + s]; };
    for (std::size_t r = 0u; r + 1u < Count; ++r)
    {
        const SectionRing &A = Rings[r], &B = Rings[r + 1u];
        const Axis3 C = Between(Centres[r], Centres[r + 1u], 0.5);
        for (std::size_t s = 0u; s < n; ++s)
        {
            const std::size_t q = (s + 1u) % n;
            Axis3 N = Unit(Cross(B[q] - A[s], B[s] - A[q]), { 0.0, 0.0, 1.0 });
            const Axis3 M = ((A[s] + A[q]) + (B[s] + B[q])) * 0.25;
            if (Dot(N, M - C) < 0.0) N = N * -1.0;
            Side(r, s) = N;
        }
    }
    const auto NormalAt = [&](std::size_t r, std::size_t s, std::size_t Corner) -> Axis3
    {
        if (Options.RoundEnabled)
        {
            const Axis3 Axis = Unit(Centres[std::min(Count - 1u, r + 1u)] - Centres[r > 0u ? r - 1u : 0u]), d = Rings[r][Corner] - Centres[r];
            return Unit(Offset(d, Axis, -Dot(d, Axis)), Side(std::min(r, Count - 2u), s));
        }
        const Axis3 &a = Side(r > 0u ? r - 1u : 0u, s), &b = Side(std::min(Count - 2u, r), s);
        return Dot(a, b) > 0.8 ? Unit(a + b) : b;
    };

    const uint32_t Run = RunCount;
    uint32_t RingFirst = 0u;
    if (Options.CellsRegistered)
    {
        ++RunCount;
        RingFirst = static_cast<uint32_t>(Spans.RingCorner.size() / 3u);
        for (const SectionRing& Ring : Rings)
        {
            for (std::size_t s = 0u; s < n; ++s)
            {
                const Axis3 P = Warp ? Warp(Ring[s]) : Ring[s];
                Spans.RingCorner.insert(Spans.RingCorner.end(), { static_cast<float>(P.X), static_cast<float>(P.Y), static_cast<float>(P.Z) });
            }
        }
    }

    // ② Each gap owns its vertices, so any gap can leave the vessel on its own body
    for (std::size_t r = 0u; r + 1u < Count; ++r)
    {
        const SectionRing &A = Rings[r], &B = Rings[r + 1u];
        const uint32_t V0 = Lanes.CountVertices(), I0 = static_cast<uint32_t>(Lanes.Index.size());
        const uint32_t Cell = Open ? 0u : AcquireCell(Locate(Between(Centres[r], Centres[r + 1u], 0.5)));
        const std::size_t Next = (r + 1u < Count - 1u || Options.RoundEnabled) ? r + 1u : r;
        const int s0 = QuantizeEdge(Reach[r] - Reach[0]), s1 = QuantizeEdge(Reach[r + 1u] - Reach[0]);
        const int f0 = QuantizeEdge(Total - (Reach[r] - Reach[0])), f1 = QuantizeEdge(Total - (Reach[r + 1u] - Reach[0]));
        for (std::size_t s = 0u; s < n; ++s)
        {
            const std::size_t q = (s + 1u) % n;
            const double u0 = Around[s] + Skew, u1 = Around[s + 1u] + Skew;
            const Axis3  Na = NormalAt(r, s, s), Nb = NormalAt(Next, s, s), Nc = NormalAt(Next, s, q), Nd = NormalAt(r, s, q);
            const int    w = Options.RoundEnabled ? 255 : QuantizeEdge(Distance(A[s], A[q])), z = Options.RoundEnabled ? 255 : 0;
            const uint32_t a = AppendVertex(A[s], Na, Reach[r] + Shift, u0, z, w, s0, f0, Cell);
            const uint32_t b = AppendVertex(B[s], Nb, Reach[r + 1u] + Shift, u0, z, w, s1, f1, Cell);
            const uint32_t c = AppendVertex(B[q], Nc, Reach[r + 1u] + Shift, u1, w, z, s1, f1, Cell);
            const uint32_t d = AppendVertex(A[q], Nd, Reach[r] + Shift, u1, w, z, s0, f0, Cell);
            if (Dot(Cross(B[s] - A[s], B[q] - A[s]), Side(r, s)) >= 0.0)
            {
                AppendTriangle(a, b, c);
                AppendTriangle(a, c, d);
            }
            else
            {
                AppendTriangle(a, c, b);
                AppendTriangle(a, d, c);
            }
        }
        for (std::size_t End = 0u; Options.CapsEnabled && End < 2u; ++End)
        {
            if (End == 0u ? r != 0u : r + 2u != Count) continue;
            const SectionRing& Ring = End ? B : A;
            const Axis3    D = Unit(Centres[r + 1u] - Centres[r]), N = D * (End ? 1.0 : -1.0), U = Perpendicular(D), W = Cross(D, U);
            const uint32_t First = Lanes.CountVertices();
            for (std::size_t s = 0u; s < n; ++s)
            {
                const Axis3 d = Ring[s] - Centres[r + End];
                AppendVertex(Ring[s], N, Dot(d, U) * 7.0, Dot(d, W) * 7.0 + Shift, 0, 90, 90, 0, Cell);
            }
            const bool Forward = Dot(Cross(Ring[1] - Ring[0], Ring[2] - Ring[0]), N) >= 0.0;
            for (uint32_t s = 1u; s + 1u < n; ++s) Forward ? AppendTriangle(First, First + s, First + s + 1u) : AppendTriangle(First, First + s + 1u, First + s);
        }
        if (Options.CellsRegistered)
        {
            Spans.Cell.push_back(static_cast<uint16_t>(Cell));
            Spans.Run.push_back(Run);
            Spans.Duty.push_back(static_cast<uint8_t>(ActiveDuty));
            Spans.Vertex.push_back(V0);
            Spans.VertexCount.push_back(static_cast<uint16_t>(Lanes.CountVertices() - V0));
            Spans.Index.push_back(I0);
            Spans.IndexCount.push_back(static_cast<uint16_t>(Lanes.Index.size() - I0));
            Spans.Ring.push_back(RingFirst + static_cast<uint32_t>(r * n));
            Spans.Sides.push_back(static_cast<uint8_t>(n));
            Spans.Area.push_back(static_cast<float>(MeasureRingArea(A)));
        }
    }
    return Run;
}

uint32_t TimberLedger::Timber(const RingList& Rings, double Along) { return Loft(Rings, { .Along = Along, .CellsRegistered = true }); }

uint32_t TimberLedger::Member(const PathList& Path, const Axis3& Up, const SectionTaper& Width, const SectionTaper& Depth, double Bevel, bool Registered)
{
    const int n = static_cast<int>(Path.size());
    return Loft(TraceRings(n, [&](int i)
    {
        const Axis3  D = Unit(Path[static_cast<std::size_t>(std::min(n - 1, i + 1))] - Path[static_cast<std::size_t>(std::max(0, i - 1))]), V = Perpendicular(D, Up), U = Cross(V, D);
        const double s = i / static_cast<double>(n - 1);
        return Section(Path[static_cast<std::size_t>(i)], U, V, Width(s) / 2.0, Depth(s) / 2.0, Bevel);
    }), { .CellsRegistered = Registered });
}

uint32_t TimberLedger::Spar(const Axis3& A, const Axis3& B, double Ra, double Rb, int Cells, int Sides, bool Registered, double Swell)
{
    const Axis3 Axis = Unit(B - A);
    return Loft(TraceRings(Cells + 1, [&](int i)
    {
        const double s = i / static_cast<double>(Cells);
        return Circle(Between(A, B, s), Axis, Ra + (Rb - Ra) * s + Swell * std::sin(π * s), Sides);
    }), { .RoundEnabled = true, .CellsRegistered = Registered });
}

SectionRing TimberLedger::Section(const Axis3& C, const Axis3& U, const Axis3& V, double A, double B, double Bevel)
{
    const auto At = [&](double p, double q) { return Offset(Offset(C, U, p), V, q); };
    if (Bevel <= 0.0) return { At(-1.0 * A, -1.0 * B), At(1.0 * A, -1.0 * B), At(1.0 * A, 1.0 * B), At(-1.0 * A, 1.0 * B) };
    const double k = std::min({ Bevel, A * 0.45, B * 0.45 });
    return { At(-A + k, -B), At(A - k, -B), At(A, -B + k), At(A, B - k), At(A - k, B), At(-A + k, B), At(-A, B - k), At(-A, -B + k) };
}

PathList TimberLedger::CirclePath(const Axis3& C, const Axis3& Axis, double Radius, int Sides)
{
    const Axis3 U = Perpendicular(Axis), V = Cross(Axis, U);
    return TracePath(Sides, [&](int i) { const double θ = (i / static_cast<double>(Sides)) * τ; return Offset(Offset(C, U, std::cos(θ) * Radius), V, std::sin(θ) * Radius); });
}

SectionRing TimberLedger::Circle(const Axis3& C, const Axis3& Axis, double Radius, int Sides)
{
    const Axis3 U = Perpendicular(Axis), V = Cross(Axis, U);
    SectionRing Out;
    for (int i = 0; i < Sides; ++i)
    {
        const double θ = (i / static_cast<double>(Sides)) * τ;
        Out.Append(Offset(Offset(C, U, std::cos(θ) * Radius), V, std::sin(θ) * Radius));
    }
    return Out;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        FITTINGS
//------------------------------------------------------------------------------------------------------------------------

void TimberLedger::Begin(FittingCategory Category) { Open = OpenFitting { Category, Lanes.CountVertices(), static_cast<uint32_t>(Lanes.Index.size()) }; }

uint32_t TimberLedger::Finalize(double Mass, bool Loose, std::optional<Axis3> Seat)
{
    const OpenFitting Entry = *Open;
    Open.reset();
    Axis3 Low { 1.0e9, 1.0e9, 1.0e9 }, High { -1.0e9, -1.0e9, -1.0e9 };
    for (std::size_t i = Entry.Vertex; i < Lanes.CountVertices(); ++i)
    {
        const Axis3 P = Lanes.ReadPosition(i);
        for (int k = 0; k < 3; ++k)
        {
            Low[k]  = std::min(Low[k], P[k]);
            High[k] = std::max(High[k], P[k]);
        }
    }
    const Axis3    Centre = Between(Low, High, 0.5);
    const uint32_t Cell   = AcquireCell(Locate(Seat ? *Seat : Centre));
    std::fill(Lanes.Cell.begin() + Entry.Vertex, Lanes.Cell.end(), static_cast<uint16_t>(Cell));
    Fittings.push_back({ Entry.Category, Cell, Entry.Vertex, Lanes.CountVertices() - Entry.Vertex, Entry.Index, static_cast<uint32_t>(Lanes.Index.size()) - Entry.Index, Centre, Distance(Low, High) / 2.0, Mass, Loose });
    return static_cast<uint32_t>(Fittings.size()) - 1u;
}

void TimberLedger::Block(const Axis3& C, const Axis3& X, const Axis3& Y, const Axis3& Z, const Axis3& h, double Bevel)
{
    const double k = std::min({ Bevel, h.X * 0.4, h.Y * 0.4, h.Z * 0.4 });
    if (k < 0.002)
    {
        Loft({ Section(Offset(C, X, -h.X), Y, Z, h.Y, h.Z, 0.0), Section(Offset(C, X, h.X), Y, Z, h.Y, h.Z, 0.0) });
        return;
    }
    Loft({ Section(Offset(C, X, -h.X), Y, Z, h.Y - k, h.Z - k, k * 0.5), Section(Offset(C, X, -h.X + k), Y, Z, h.Y, h.Z, k), Section(Offset(C, X, h.X - k), Y, Z, h.Y, h.Z, k), Section(Offset(C, X, h.X), Y, Z, h.Y - k, h.Z - k, k * 0.5) });
}

void TimberLedger::Box(const Axis3& Low, const Axis3& High, double Bevel)
{
    // 📝 The grain follows the longest side
    const Axis3 C = Between(Low, High, 0.5), h { (High.X - Low.X) / 2.0, (High.Y - Low.Y) / 2.0, (High.Z - Low.Z) / 2.0 };
    if (h.X >= h.Y && h.X >= h.Z) Block(C, { 1, 0, 0 }, { 0, 1, 0 }, { 0, 0, 1 }, h, Bevel);
    else if (h.Y >= h.Z) Block(C, { 0, 1, 0 }, { 0, 0, 1 }, { 1, 0, 0 }, { h.Y, h.Z, h.X }, Bevel);
    else Block(C, { 0, 0, 1 }, { 1, 0, 0 }, { 0, 1, 0 }, { h.Z, h.X, h.Y }, Bevel);
}

void TimberLedger::Strut(const Axis3& A, const Axis3& B, const Axis3& Up, double Width, double Depth, double Bevel)
{
    const Axis3 D = Unit(B - A), V = Perpendicular(D, Up), U = Cross(V, D);
    Block(Between(A, B, 0.5), D, U, V, { Distance(A, B) / 2.0, Width / 2.0, Depth / 2.0 }, Bevel);
}

void TimberLedger::Rod(const Axis3& A, const Axis3& B, double Radius, int Sides) { Spar(A, B, Radius, Radius, 1, Sides); }

void TimberLedger::Lathe(const Axis3& Foot, const Axis3& Axis, const std::vector<std::array<double, 2u>>& Profile, int Sides)
{
    const Axis3 D = Unit(Axis), U = Perpendicular(D), V = Cross(D, U);
    const std::size_t n = Profile.size();
    ActiveTone = static_cast<int>(std::floor(Random.NextBetween(60.0, 200.0)));
    std::vector<std::array<double, 2u>> Slope(n - 1u);
    for (std::size_t i = 0u; i + 1u < n; ++i)
    {
        const double Dr = Profile[i + 1u][0] - Profile[i][0], Dh = Profile[i + 1u][1] - Profile[i][1], Long = std::hypot(Dr, Dh), l = Long > 0.0 ? Long : 1.0;
        Slope[i] = { Dh / l, -Dr / l };
    }
    const auto Soft = [](const std::array<double, 2u>& a, const std::array<double, 2u>& b) { return a[0] * b[0] + a[1] * b[1] > 0.72; };
    double Run = Random.NextUnit() * 9.0;
    for (std::size_t i = 0u; i + 1u < n; ++i)
    {
        const std::array<double, 2u> s = Slope[i];
        const std::array<double, 2u> p = i > 0u && Soft(Slope[i - 1u], s) ? std::array<double, 2u> { Slope[i - 1u][0] + s[0], Slope[i - 1u][1] + s[1] } : s;
        const std::array<double, 2u> q = i + 2u < n && Soft(s, Slope[i + 1u]) ? std::array<double, 2u> { Slope[i + 1u][0] + s[0], Slope[i + 1u][1] + s[1] } : s;
        const double   Long  = std::hypot(Profile[i + 1u][0] - Profile[i][0], Profile[i + 1u][1] - Profile[i][1]);
        const uint32_t First = Lanes.CountVertices();
        for (int j = 0; j <= Sides; ++j)
        {
            const double θ = (j / static_cast<double>(Sides)) * τ, c = std::cos(θ), k = std::sin(θ);
            const Axis3  Out { U.X * c + V.X * k, U.Y * c + V.Y * k, U.Z * c + V.Z * k };
            for (std::size_t e = 0u; e < 2u; ++e)
            {
                const std::array<double, 2u>& m = e ? q : p;
                AppendVertex(Offset(Offset(Foot, D, Profile[i + e][1]), Out, Profile[i + e][0]), Unit(Out * m[0] + D * m[1]), Run + static_cast<double>(e) * Long, (j / static_cast<double>(Sides)) * std::max(0.05, Profile[i][0]) * 6.0);
            }
        }
        for (uint32_t j = 0u; j < static_cast<uint32_t>(Sides); ++j)
        {
            const uint32_t a = First + j * 2u;
            AppendTriangle(a, a + 2u, a + 3u);
            AppendTriangle(a, a + 3u, a + 1u);
        }
        Run += Long;
    }
}

void TimberLedger::Ball(const Axis3& C, const Axis3& R, int Sides, int Rows)
{
    const uint32_t First = Lanes.CountVertices(), Stride = static_cast<uint32_t>(Sides) + 1u;
    ActiveTone = static_cast<int>(std::floor(Random.NextBetween(60.0, 200.0)));
    for (int i = 0; i <= Rows; ++i)
    {
        for (int j = 0; j <= Sides; ++j)
        {
            const double φ = (i / static_cast<double>(Rows)) * π, θ = (j / static_cast<double>(Sides)) * τ;
            const Axis3  d { std::sin(φ) * std::cos(θ), std::sin(φ) * std::sin(θ), std::cos(φ) };
            AppendVertex({ C.X + d.X * R.X, C.Y + d.Y * R.Y, C.Z + d.Z * R.Z }, Unit({ d.X / R.X, d.Y / R.Y, d.Z / R.Z }), (i / static_cast<double>(Rows)) * R.Z * 3.0, (j / static_cast<double>(Sides)) * R.X * 6.0);
        }
    }
    for (uint32_t i = 0u; i < static_cast<uint32_t>(Rows); ++i)
    {
        for (uint32_t j = 0u; j < static_cast<uint32_t>(Sides); ++j)
        {
            const uint32_t a = First + i * Stride + j, b = a + Stride;
            AppendTriangle(a, b, b + 1u);
            AppendTriangle(a, b + 1u, a + 1u);
        }
    }
}

void TimberLedger::Sweep(const PathList& Path, const SectionTaper& Radius, int Sides, double Flat, const Axis3& Guide)
{
    const std::size_t n = Path.size();
    const uint32_t First = Lanes.CountVertices(), Stride = static_cast<uint32_t>(Sides) + 1u;
    ActiveTone = static_cast<int>(std::floor(Random.NextBetween(60.0, 200.0)));
    Axis3  U   = Perpendicular(Unit(Path[1] - Path[0]), Guide);
    double Run = Random.NextUnit() * 9.0;
    for (std::size_t i = 0u; i < n; ++i)
    {
        // 📝 Parallel transport: the previous ring direction is only corrected, so the tube never twists
        const Axis3 D = Unit(Path[std::min(n - 1u, i + 1u)] - Path[i > 0u ? i - 1u : 0u]);
        U = Unit(Offset(U, D, -Dot(U, D)), U);
        const Axis3  V = Cross(D, U);
        const double r = Radius(static_cast<double>(i) / static_cast<double>(n - 1u));
        if (i) Run += Distance(Path[i], Path[i - 1u]);
        for (int j = 0; j <= Sides; ++j)
        {
            const double θ = (j / static_cast<double>(Sides)) * τ, c = std::cos(θ), s = std::sin(θ);
            AppendVertex(Offset(Offset(Path[i], U, c * r), V, s * r * Flat), Unit(U * c + V * (s / Flat)), Run, (j / static_cast<double>(Sides)) * r * 6.0);
        }
    }
    for (uint32_t i = 0u; i + 1u < n; ++i)
    {
        for (uint32_t j = 0u; j < static_cast<uint32_t>(Sides); ++j)
        {
            const uint32_t a = First + i * Stride + j, b = a + Stride;
            AppendTriangle(a, b, b + 1u);
            AppendTriangle(a, b + 1u, a + 1u);
        }
    }
    for (const std::size_t End : { std::size_t { 0u }, n - 1u })
    {
        const Axis3    D = Unit(Path[std::min(n - 1u, End + 1u)] - Path[End > 0u ? End - 1u : 0u]);
        const uint32_t Rim = First + static_cast<uint32_t>(End) * Stride, Tip = AppendVertex(Path[End], D * (End ? 1.0 : -1.0), Run, 0.0);
        for (uint32_t j = 0u; j < static_cast<uint32_t>(Sides); ++j) End ? AppendTriangle(Tip, Rim + j, Rim + j + 1u) : AppendTriangle(Tip, Rim + j + 1u, Rim + j);
    }
}

void TimberLedger::Ring(const Axis3& C, const Axis3& Axis, double Radius, double Thick, int Sides, int Tube)
{
    PathList Path = CirclePath(C, Unit(Axis), Radius, Sides);
    Path.push_back(Path.front());
    Sweep(Path, Thick, Tube, 1.0, Unit(Axis));
}

void TimberLedger::Scroll(const Axis3& C, const Axis3& U, const Axis3& V, double Radius, double Turns, double Thick, double Start)
{
    const int      n    = static_cast<int>(std::ceil(20.0 * std::abs(Turns)));
    const PathList Path = TracePath(n + 1, [&](int i)
    {
        const double s = i / static_cast<double>(n), θ = Start + s * Turns * τ, r = Radius * (1.0 - 0.84 * std::pow(s, 0.8));
        return Offset(Offset(C, U, std::cos(θ) * r), V, std::sin(θ) * r);
    });
    Sweep(Path, [&](double s) { return Thick * (1.0 - 0.55 * s); }, 8, 0.75, Cross(U, V));
    Ball(Path.back(), Thick * 0.95, 10, 7);
}

void TimberLedger::Blade(const Axis3& A, const Axis3& Bend, const Axis3& B, const Axis3& Out, double Wide, double Thick, int Count)
{
    Loft(TraceRings(Count + 1, [&](int i) -> SectionRing
    {
        const double s = i / static_cast<double>(Count);
        const Axis3  P = Arc(A, Bend, B, s), D = Unit(Arc(A, Bend, B, std::min(1.0, s + 0.05)) - Arc(A, Bend, B, std::max(0.0, s - 0.05))), N = Perpendicular(D, Out), W = Cross(N, D);
        const double w = Wide * (s < 0.4 ? 0.55 + 0.45 * (s / 0.4) : std::sqrt(std::max(0.004, 1.0 - std::pow((s - 0.4) / 0.6, 2.0)))), t = Thick * (1.0 - s * 0.7);
        return { Offset(P, W, -w), Offset(P, N, t), Offset(P, W, w), Offset(P, N, -t) };
    }));
}

void TimberLedger::Surface(const PathList& Points, const PathList& Normals, const std::vector<uint32_t>& Triangles, const Axis3& GrainAxis)
{
    const uint32_t First = Lanes.CountVertices();
    const Axis3    W     = Perpendicular(GrainAxis);
    ActiveTone = 128;
    for (std::size_t i = 0u; i < Points.size(); ++i) AppendVertex(Points[i], Normals[i], Dot(Points[i], GrainAxis), Dot(Points[i], W));
    for (const uint32_t i : Triangles) Lanes.Index.push_back(First + i);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   RIGGING AND JOINTS
//------------------------------------------------------------------------------------------------------------------------

uint32_t TimberLedger::Strand(StrandCategory Category, Axis3 A, uint32_t CellA, Axis3 B, uint32_t CellB, double Slack, double Radius, double Order, int32_t LinkA, int32_t LinkB, double LinkShare)
{
    if (Warp)
    {
        A = Warp(A);
        B = Warp(B);
    }
    Strands.push_back({ Category, A, B, CellA, CellB, Slack, Radius, Order, LinkA, LinkB, LinkShare });
    return static_cast<uint32_t>(Strands.size()) - 1u;
}

void TimberLedger::Fasten(uint32_t A, uint32_t B, double Area, const Axis3& Place, const char* Label)
{
    if (A != B) Fastenings.push_back({ A, B, Area, Place, Label });
}

double MeasureRingArea(const SectionRing& Ring) noexcept
{
    Axis3 Total {};
    for (std::size_t i = 1u; i + 1u < Ring.Count; ++i) Total = Total + Cross(Ring[i] - Ring[0], Ring[i + 1u] - Ring[0]);
    return Extent(Total) / 2.0;
}

const char* DescribeFitting(FittingCategory Category) noexcept
{
    static constexpr const char* Labels[] = {
        "Ironwork", "Pillar", "Joinery", "Stair", "Balustrade", "Lantern", "SternWindows", "NameBoard", "Balcony", "QuarterGallery", "SternPlatform", "Crest", "LanternCrane",
        "CheekScrolls", "HeadTimbers", "HeadGrating", "SpurCap", "Cathead", "Hawse", "RamIron", "Teeth", "MawEyes", "Brows", "Anchor", "Figurehead", "MastBand", "MastCollar",
        "FightingTop", "CrowsNest", "MastCap", "Crosstrees", "Truck", "BowspritBand", "BowspritIron", "YardIron", "EnsignStaff", "Deadeyes", "Gun", "PortFraming", "PortLid",
        "Swivel", "Boat", "Hatch", "FifeRail", "Helm", "Binnacle", "Capstan", "Belfry", "Provisions", "Hammock", "Cabin", "Scatter",
    };
    return Labels[static_cast<std::size_t>(Category)];
}

} // namespace Frontier::GeometrySpace::Nautical
