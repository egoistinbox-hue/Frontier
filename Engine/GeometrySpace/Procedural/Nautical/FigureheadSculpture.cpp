/*============================================================================================================================================
                                                        FIGUREHEADSCULPTURE.CPP
============================================================================================================================================*/
// 🧩 Eight figures modelled stroke by stroke from tapered limbs, then extracted as one closed surface

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/FigureheadSculpture.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     IMPLICIT SOLIDS
//------------------------------------------------------------------------------------------------------------------------

void SculptField::Append(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften, const Axis3& Squash, bool Carving)
{
    const double m = std::max(Ra, Rb) + Soften + 0.05, k = std::min({ Squash.X, Squash.Y, Squash.Z }), r = m / std::max(0.2, k);
    Limbs.push_back({ A, B, Ra, Rb, Soften, Squash, Carving, { std::min(A.X, B.X) - r, std::min(A.Y, B.Y) - r, std::min(A.Z, B.Z) - r }, { std::max(A.X, B.X) + r, std::max(A.Y, B.Y) + r, std::max(A.Z, B.Z) + r } });
}

void SculptField::AddLimb(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften, const Axis3& Squash) { Append(A, B, Ra, Rb, Soften, Squash, false); }
void SculptField::Carve(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften) { Append(A, B, Ra, Rb, Soften, { 1, 1, 1 }, true); }

void SculptField::AddBall(const Axis3& C, const Axis3& r, double Soften)
{
    const double R = std::max({ r.X, r.Y, r.Z });
    Append(C, C, R, R, Soften, { R / r.X, R / r.Y, R / r.Z }, false);
}

void SculptField::AddChain(const std::vector<Axis3>& Points, double Ra, double Rb, double Soften, int Refine)
{
    const int n = (static_cast<int>(Points.size()) - 1) * Refine;
    for (int i = 0; i < n; ++i) AddLimb(Spline(Points, i / static_cast<double>(n)), Spline(Points, (i + 1) / static_cast<double>(n)), Ra + ((Rb - Ra) * i) / n, Ra + ((Rb - Ra) * (i + 1)) / n, Soften);
}

double SculptField::Evaluate(const Axis3& P, const std::vector<const TaperedLimb*>& Near) const
{
    double d0 = 1.0e3;
    for (const TaperedLimb* Limb : Near)
    {
        const TaperedLimb& L = *Limb;
        const Axis3& s = L.Squash;
        const Axis3  p { (P.X - L.A.X) * s.X, (P.Y - L.A.Y) * s.Y, (P.Z - L.A.Z) * s.Z }, b { (L.B.X - L.A.X) * s.X, (L.B.Y - L.A.Y) * s.Y, (L.B.Z - L.A.Z) * s.Z };
        const double n = Dot(b, b), h = n > 1.0e-8 ? Saturate(Dot(p, b) / n) : 0.0;
        const double d = (Extent({ p.X - b.X * h, p.Y - b.Y * h, p.Z - b.Z * h }) - (L.Ra + (L.Rb - L.Ra) * h)) / (1.0 + 0.5 * (std::max({ s.X, s.Y, s.Z }) - 1.0));
        if (L.Carving)
        {
            const double w = Saturate(0.5 - (0.5 * (d0 + d)) / L.Soften);
            d0 = d0 + (-d - d0) * w + L.Soften * w * (1.0 - w);
        }
        else
        {
            const double w = Saturate(0.5 + (0.5 * (d - d0)) / L.Soften);
            d0 = d + (d0 - d) * w - L.Soften * w * (1.0 - w);
        }
    }
    return Relief ? d0 - Relief(P) : d0;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SURFACE NETS
//------------------------------------------------------------------------------------------------------------------------

void PolygoniseSculpture(TimberLedger& Ledger, const SculptField& F, const Axis3& Seat, const Axis3& Forward, const Axis3& Upward, double Scale, int Resolution)
{
    constexpr int Block = 6;
    Axis3 Low { 1.0e9, 1.0e9, 1.0e9 }, High { -1.0e9, -1.0e9, -1.0e9 };
    for (const TaperedLimb& l : F.Limbs)
    {
        for (int k = 0; !l.Carving && k < 3; ++k)
        {
            Low[k]  = std::min(Low[k], l.Low[k]);
            High[k] = std::max(High[k], l.High[k]);
        }
    }
    const double Cell = std::max({ High.X - Low.X, High.Y - Low.Y, High.Z - Low.Z }) / Resolution;
    const std::array<int, 3u> n { static_cast<int>(std::ceil((High.X - Low.X) / Cell)) + 2, static_cast<int>(std::ceil((High.Y - Low.Y) / Cell)) + 2, static_cast<int>(std::ceil((High.Z - Low.Z) / Cell)) + 2 };
    const auto At = [&](int i, int j, int k) { return static_cast<std::size_t>((k * n[1] + j) * n[0] + i); };
    std::vector<float> Lattice(static_cast<std::size_t>(n[0] * n[1] * n[2]), 1.0f);
    std::vector<const TaperedLimb*> Near;
    const auto Select = [&](const Axis3& P, double r)
    {
        Near.clear();
        for (const TaperedLimb& l : F.Limbs)
        {
            if (P.X > l.Low.X - r && P.X < l.High.X + r && P.Y > l.Low.Y - r && P.Y < l.High.Y + r && P.Z > l.Low.Z - r && P.Z < l.High.Z + r) Near.push_back(&l);
        }
    };
    for (int K = 0; K < n[2]; K += Block) for (int J = 0; J < n[1]; J += Block) for (int I = 0; I < n[0]; I += Block)
    {
        const double h = (Block / 2) * Cell;
        Select({ Low.X + I * Cell + h, Low.Y + J * Cell + h, Low.Z + K * Cell + h }, h + Cell);
        if (Near.empty()) continue;
        for (int k = K; k < std::min(n[2], K + Block); ++k) for (int j = J; j < std::min(n[1], J + Block); ++j) for (int i = I; i < std::min(n[0], I + Block); ++i)
        {
            Lattice[At(i, j, k)] = static_cast<float>(F.Evaluate({ Low.X + i * Cell, Low.Y + j * Cell, Low.Z + k * Cell }, Near));
        }
    }

    std::vector<int32_t>  Slot(Lattice.size(), -1);
    std::vector<uint32_t> Triangles;
    PathList    Points, Normals;
    const Axis3 X = Unit(Forward), Z = Perpendicular(X, Upward), Y = Cross(Z, X);
    for (int k = 0; k + 1 < n[2]; ++k) for (int j = 0; j + 1 < n[1]; ++j) for (int i = 0; i + 1 < n[0]; ++i)
    {
        int   Count = 0;
        Axis3 S {};
        const auto Test = [&](int a, int b, int c, int d, int e, int f)
        {
            const double p = Lattice[At(i + a, j + b, k + c)], q = Lattice[At(i + d, j + e, k + f)];
            if ((p < 0.0) == (q < 0.0)) return;
            const double t = p / (p - q);
            S.X += i + a + (d - a) * t;
            S.Y += j + b + (e - b) * t;
            S.Z += k + c + (f - c) * t;
            ++Count;
        };
        for (const int a : { 0, 1 }) for (const int b : { 0, 1 })
        {
            Test(0, a, b, 1, a, b);
            Test(a, 0, b, a, 1, b);
            Test(a, b, 0, a, b, 1);
        }
        if (!Count) continue;
        const Axis3 p { Low.X + (S.X / Count) * Cell, Low.Y + (S.Y / Count) * Cell, Low.Z + (S.Z / Count) * Cell };
        Select(p, Cell * 2.0);
        const double e = Cell * 0.45;
        const Axis3  g = Unit({ F.Evaluate({ p.X + e, p.Y, p.Z }, Near) - F.Evaluate({ p.X - e, p.Y, p.Z }, Near), F.Evaluate({ p.X, p.Y + e, p.Z }, Near) - F.Evaluate({ p.X, p.Y - e, p.Z }, Near), F.Evaluate({ p.X, p.Y, p.Z + e }, Near) - F.Evaluate({ p.X, p.Y, p.Z - e }, Near) });
        const double d = Clamp(F.Evaluate(p, Near), -Cell, Cell); // One projection step removes the lattice stair-stepping
        Slot[At(i, j, k)] = static_cast<int32_t>(Points.size());
        Points.push_back(Offset(Offset(Offset(Seat, X, (p.X - g.X * d) * Scale), Y, (p.Y - g.Y * d) * Scale), Z, (p.Z - g.Z * d) * Scale));
        Normals.push_back(Unit((X * g.X + Y * g.Y) + Z * g.Z));
    }
    const auto Quad = [&](int32_t a, int32_t b, int32_t c, int32_t d, bool Turned)
    {
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        const uint32_t A = static_cast<uint32_t>(a), B = static_cast<uint32_t>(b), C = static_cast<uint32_t>(c), D = static_cast<uint32_t>(d);
        if (Turned) Triangles.insert(Triangles.end(), { A, C, B, A, D, C });
        else Triangles.insert(Triangles.end(), { A, B, C, A, C, D });
    };
    for (int k = 1; k + 1 < n[2]; ++k) for (int j = 1; j + 1 < n[1]; ++j) for (int i = 1; i + 1 < n[0]; ++i)
    {
        const bool a = Lattice[At(i, j, k)] < 0.0f;
        if (a != (Lattice[At(i + 1, j, k)] < 0.0f)) Quad(Slot[At(i, j - 1, k - 1)], Slot[At(i, j, k - 1)], Slot[At(i, j, k)], Slot[At(i, j - 1, k)], !a);
        if (a != (Lattice[At(i, j + 1, k)] < 0.0f)) Quad(Slot[At(i - 1, j, k - 1)], Slot[At(i - 1, j, k)], Slot[At(i, j, k)], Slot[At(i, j, k - 1)], !a);
        if (a != (Lattice[At(i, j, k + 1)] < 0.0f)) Quad(Slot[At(i - 1, j - 1, k)], Slot[At(i, j - 1, k)], Slot[At(i, j, k)], Slot[At(i - 1, j, k)], !a);
    }
    Ledger.Surface(Points, Normals, Triangles, X);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         FIGURES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] constexpr double Mix(double A, double B, double t) noexcept { return A + (B - A) * t; }
[[nodiscard]] constexpr Axis3  Mix(const Axis3& A, const Axis3& B, double t) noexcept { return Between(A, B, t); }
[[nodiscard]] constexpr Axis3  Sum(const Axis3& A, const Axis3& B) noexcept { return A + B; }

template <typename FunctionType>
void BothSides(const FunctionType& Apply)
{
    Apply(-1.0);
    Apply(1.0);
}

// 📝 Local axes: +X outboard, +Z up, origin at the knee
[[nodiscard]] SculptField SculptFigure(FigureheadCategory Category, SeededStream& Random)
{
    SculptField  Field;
    const double Pose = Random.NextSigned();
    switch (Category)
    {
    case FigureheadCategory::Eagle:
    {
        const double Spread = 0.75 + 0.5 * Random.NextUnit(), Lift = 0.4 + 0.7 * Random.NextUnit();
        Field.AddLimb({ -0.35, 0, -0.05 }, { 0.55, 0, 0.85 }, 0.40, 0.36);
        Field.AddLimb({ 0.55, 0, 0.85 }, { 0.85, 0, 1.45 }, 0.30, 0.20, 0.16);
        Field.AddBall({ 0.95, 0, 1.58 }, { 0.27, 0.20, 0.21 }, 0.08);
        Field.AddLimb({ 1.10, 0, 1.58 }, { 1.38, 0, 1.50 }, 0.115, 0.085, 0.04);
        Field.AddLimb({ 1.38, 0, 1.50 }, { 1.44, 0, 1.30 }, 0.080, 0.035, 0.03);
        Field.AddLimb({ 1.08, 0, 1.46 }, { 1.28, 0, 1.38 }, 0.070, 0.045, 0.02);
        BothSides([&](double S)
        {
            Field.AddLimb({ 0.86, S * 0.13, 1.70 }, { 1.14, S * 0.11, 1.66 }, 0.060, 0.040, 0.02);
            const Axis3 Shoulder { 0.35, S * 0.34, 0.85 }; const Axis3 Wrist { -0.15, S * (0.55 + 0.55 * Spread), 1.05 + Lift };
            Field.AddLimb(Shoulder, Wrist, 0.19, 0.12, 0.12);
            for (int I = 0; I < 9; ++I)
            {
                const double s = I / 8.0;
                const Axis3 Root = Mix(Sum(Shoulder, { -0.1, 0, -0.1 }), Wrist, s);
                const Axis3 Tip = Sum(Root, { -1.05 - 0.75 * s, S * (0.10 + 0.30 * s * Spread), -0.42 + 0.55 * s * Lift });
                Field.AddLimb(Root, Tip, 0.105, 0.045, 0.025, { 1, 1.9, 1 });
            }
            for (int I = 0; I < 5; ++I) Field.AddLimb({ 0.45 - 0.12 * I, S * 0.30, 0.75 - 0.13 * I }, { 0.15 - 0.16 * I, S * 0.37, 0.42 - 0.10 * I }, 0.10, 0.045, 0.02);
            Field.AddLimb({ 0.25, S * 0.22, 0.25 }, { 0.62, S * 0.22, -0.05 }, 0.17, 0.08, 0.06);
            for (const double T : { -1.0, 0.0, 1.0 }) Field.AddLimb({ 0.62, S * 0.22, -0.05 }, { 0.92, S * 0.22 + T * 0.12, -0.16 }, 0.055, 0.032, 0.02);
        });
        for (int I = -2; I <= 2; ++I) Field.AddLimb({ -0.35, 0.10 * I, 0.0 }, { -1.35, 0.20 * I, -0.30 }, 0.11, 0.05, 0.03, { 1, 1, 1.7 });
        break;
    }
    case FigureheadCategory::Dragon:
    {
        const double Rise = 1.6 + 0.5 * Random.NextUnit(), Gape = 0.20 + 0.25 * Random.NextUnit();
        const Axis3 Head { 1.35, 0, Rise };
        Field.AddChain({ { -0.9, 0, -0.25 }, { 0.1, 0, 0.1 }, { 0.75, 0, 0.65 }, { 0.55, 0, Rise - 0.35 }, Head }, 0.42, 0.20, 0.10, 5);
        Field.AddBall(Sum(Head, { 0.10, 0, 0.05 }), { 0.30, 0.22, 0.20 }, 0.08);
        Field.AddLimb(Sum(Head, { 0.25, 0, 0.06 }), Sum(Head, { 0.85, 0, 0.02 + Gape * 0.4 }), 0.15, 0.095, 0.05);
        Field.AddLimb(Sum(Head, { 0.15, 0, -0.12 }), Sum(Head, { 0.72, 0, -0.16 - Gape }), 0.10, 0.060, 0.03);
        Field.AddLimb(Sum(Head, { 0.3, 0, -0.08 }), Sum(Head, { 0.95, 0, -0.05 - Gape * 0.4 }), 0.035, 0.028, 0.01);
        BothSides([&](double S)
        {
            Field.AddChain({ Sum(Head, { -0.05, S * 0.13, 0.16 }), Sum(Head, { -0.45, S * 0.27, 0.42 }), Sum(Head, { -0.95, S * 0.28, 0.42 + 0.2 * Pose }) }, 0.080, 0.030, 0.03, 4);
            Field.AddLimb(Sum(Head, { 0.18, S * 0.13, 0.20 }), Sum(Head, { 0.42, S * 0.10, 0.17 }), 0.060, 0.040, 0.02);
            Field.AddBall(Sum(Head, { 0.82, S * 0.06, 0.13 + Gape * 0.4 }), { 0.055, 0.045, 0.045 }, 0.03);
            for (int I = 0; I < 4; ++I)
            {
                const double x = 0.42 + 0.12 * I;
                Field.AddLimb(Sum(Head, { x, S * 0.085, -0.02 + Gape * 0.2 }), Sum(Head, { x + 0.02, S * 0.09, -0.13 + Gape * 0.1 }), 0.034, 0.014, 0.008);
            }
            for (int I = 0; I < 3; ++I) Field.AddLimb(Sum(Head, { -0.08, S * 0.18, -0.05 - 0.08 * I }), Sum(Head, { -0.42, S * (0.42 - 0.06 * I), 0.06 - 0.20 * I }), 0.052, 0.025, 0.02);
            const Axis3 Shoulder { -0.1, S * 0.32, 0.35 }; const Axis3 Elbow { -0.65, S * 0.85, 1.15 };
            Field.AddLimb(Shoulder, Elbow, 0.13, 0.07, 0.08);
            for (int I = 0; I < 5; ++I)
            {
                const double s = I / 4.0;
                const Axis3 Tip { -1.75 + 0.25 * s, S * (1.05 - 0.62 * s), 0.95 - 0.85 * s };
                Field.AddLimb(Elbow, Tip, 0.055, 0.028, 0.02);
                if (I > 0) Field.AddLimb(Mix(Elbow, Tip, 0.25), Sum(Tip, { 0.15, 0, 0.1 }), 0.10, 0.09, 0.03, { 1, 3.0, 1 });
            }
            Field.AddLimb({ 0.35, S * 0.28, 0.2 }, { 0.85, S * 0.34, 0.02 }, 0.15, 0.08, 0.06);
            for (const double T : { -1.0, 0.0, 1.0 }) Field.AddLimb({ 0.85, S * 0.34, 0.02 }, { 1.13, S * 0.34 + T * 0.11, -0.10 }, 0.050, 0.022, 0.015);
        });
        for (int I = 0; I < 9; ++I)
        {
            const double s = I / 8.0;
            const Axis3 P = Mix(Mix({ -0.8, 0, 0.15 }, { 0.35, 0, 0.85 }, s), Mix({ 0.3, 0, 0.85 }, Sum(Head, { -0.22, 0, 0.15 }), s), s);
            Field.AddLimb(P, Sum(P, { -0.24, 0, 0.22 }), 0.075, 0.022, 0.025, { 1, 1.6, 1 });
        }
        break;
    }
    case FigureheadCategory::Siren:
    {
        const double Arm = Random.NextUnit();
        Field.AddChain({ { 0.32, 0, 0.55 }, { 0.20, 0, 0.05 }, { -0.35, 0, -0.35 }, { -1.05, 0.15 * Pose, -0.40 }, { -1.50, 0.2 * Pose, -0.05 } }, 0.30, 0.085, 0.08, 5);
        BothSides([&](double S)
        {
            Field.AddLimb({ -1.48, 0.2 * Pose, -0.05 }, { -1.85, 0.2 * Pose + S * 0.42, 0.22 }, 0.10, 0.040, 0.04, { 1, 1, 1.5 });
        });
        Field.AddLimb({ 0.32, 0, 0.55 }, { 0.50, 0, 1.12 }, 0.235, 0.245, 0.10);
        BothSides([&](double S)
        {
            Field.AddBall({ 0.67, S * 0.115, 1.10 }, { 0.125, 0.115, 0.120 }, 0.05);
            Field.AddBall({ 0.47, S * 0.26, 1.32 }, { 0.11, 0.11, 0.11 }, 0.07);
            const Axis3 Elbow { Mix(0.05, 0.75, Arm), S * 0.46, Mix(1.02, 1.55, Arm) }; const Axis3 Hand { Mix(-0.32, 1.05, Arm), S * Mix(0.36, 0.18, Arm), Mix(0.78, 1.70, Arm) };
            Field.AddLimb({ 0.47, S * 0.27, 1.32 }, Elbow, 0.088, 0.066, 0.04);
            Field.AddLimb(Elbow, Hand, 0.066, 0.046, 0.02);
            Field.AddBall(Hand, { 0.075, 0.05, 0.06 }, 0.02);
        });
        Field.AddLimb({ 0.50, 0, 1.35 }, { 0.60, 0, 1.55 }, 0.085, 0.080, 0.04);
        Field.AddBall({ 0.66, 0, 1.74 }, { 0.165, 0.145, 0.200 }, 0.03);
        Field.AddLimb({ 0.81, 0, 1.74 }, { 0.83, 0, 1.69 }, 0.030, 0.028, 0.02);
        for (int I = 0; I < 9; ++I)
        {
            const double θ = -1.35 + 2.7 * I / 8.0;
            Field.AddChain({ { 0.62, std::sin(θ) * 0.12, 1.90 }, { 0.44, std::sin(θ) * 0.24, 1.68 }, { 0.12 + 0.1 * std::cos(θ * 3.0), std::sin(θ) * 0.34, 1.32 }, { -0.28, std::sin(θ) * 0.40, 1.05 + 0.1 * std::cos(θ * 5.0) } }, 0.085, 0.038, 0.02, 3);
        }
        break;
    }
    case FigureheadCategory::Lion:
    {
        Field.AddLimb({ -0.75, 0, 0.1 }, { 0.30, 0, 0.70 }, 0.38, 0.40, 0.1);
        Field.AddLimb({ 0.30, 0, 0.70 }, { 0.62, 0, 1.22 }, 0.34, 0.28, 0.14);
        Field.AddBall({ 0.78, 0, 1.36 }, { 0.27, 0.23, 0.25 }, 0.06);
        Field.AddLimb({ 0.95, 0, 1.28 }, { 1.16, 0, 1.23 }, 0.135, 0.105, 0.05);
        Field.AddLimb({ 0.92, 0, 1.12 }, { 1.10, 0, 1.03 }, 0.085, 0.065, 0.03);
        Field.AddBall({ 1.24, 0, 1.31 }, { 0.05, 0.065, 0.04 }, 0.02);
        for (int Ring = 0; Ring < 3; ++Ring)
        {
            for (int I = 0; I < 13; ++I)
            {
                const double θ = τ * (I + 0.5 * (Ring % 2)) / 13.0, r = 0.27 + 0.10 * Ring, x = 0.72 - 0.20 * Ring;
                const Axis3 Root { x, std::sin(θ) * r, 1.30 - 0.14 * Ring + std::cos(θ) * r };
                Field.AddLimb(Root, Sum(Root, { -0.24, std::sin(θ) * 0.14, std::cos(θ) * 0.14 - 0.09 }), 0.105, 0.035, 0.025);
            }
        }
        BothSides([&](double S)
        {
            Field.AddBall({ 0.70, S * 0.20, 1.58 }, { 0.06, 0.07, 0.08 }, 0.02);
            Field.AddLimb({ 0.38, S * 0.27, 0.62 }, { 0.88, S * 0.30, 0.45 + 0.35 * (0.5 + 0.5 * S * Pose) }, 0.17, 0.115, 0.06);
            const Axis3 Paw { 1.12, S * 0.30, 0.66 + 0.35 * S * Pose };
            Field.AddLimb({ 0.88, S * 0.30, 0.45 + 0.35 * (0.5 + 0.5 * S * Pose) }, Paw, 0.105, 0.10, 0.03);
            for (const double T : { -1.0, 0.0, 1.0 }) Field.AddLimb(Paw, Sum(Paw, { 0.13, T * 0.075, -0.02 }), 0.055, 0.038, 0.012);
            Field.AddLimb({ -0.55, S * 0.27, 0.05 }, { -0.20, S * 0.32, -0.25 }, 0.21, 0.11, 0.06);
        });
        Field.AddChain({ { -0.95, 0, 0.1 }, { -1.35, 0.1, 0.35 }, { -1.25, 0.15, 0.85 }, { -1.55, 0.1, 1.1 } }, 0.075, 0.055, 0.04, 4);
        Field.AddBall({ -1.6, 0.1, 1.18 }, { 0.13, 0.10, 0.16 }, 0.05);
        break;
    }
    case FigureheadCategory::Reaper:
    {
        Field.AddLimb({ -0.55, 0, -0.15 }, { 0.35, 0, 0.85 }, 0.30, 0.27, 0.1);
        Field.AddBall({ 0.58, 0, 1.45 }, { 0.27, 0.25, 0.31 }, 0.1);
        Field.AddChain({ { 0.55, 0, 1.72 }, { 0.30, 0, 1.75 }, { -0.05, 0, 1.45 }, { -0.35, 0, 0.95 } }, 0.19, 0.10, 0.10, 3);
        Field.Carve({ 0.85, 0, 1.42 }, { 0.62, 0, 1.44 }, 0.205, 0.16, 0.02);
        Field.AddBall({ 0.67, 0, 1.47 }, { 0.165, 0.135, 0.165 }, 0.008);
        Field.AddLimb({ 0.76, 0, 1.33 }, { 0.80, 0, 1.27 }, 0.085, 0.070, 0.02);
        BothSides([&](double S)
        {
            Field.Carve({ 0.85, S * 0.062, 1.48 }, { 0.74, S * 0.058, 1.48 }, 0.050, 0.035, 0.01);
            const Axis3 Elbow { 0.62, S * 0.48, 0.75 }; const Axis3 Hand { 1.05, S * 0.16, 0.90 + 0.15 * S };
            Field.AddLimb({ 0.35, S * 0.28, 1.08 }, Elbow, 0.14, 0.12, 0.06);
            Field.AddLimb(Elbow, Hand, 0.10, 0.045, 0.03);
            for (const double T : { -1.0, 0.0, 1.0 }) Field.AddLimb(Hand, Sum(Hand, { 0.10, -S * 0.03, T * 0.05 }), 0.032, 0.024, 0.008);
            for (int I = 0; I < 5; ++I) Field.AddLimb({ 0.28 - 0.15 * I, S * 0.22, 0.62 - 0.15 * I }, { -0.55 - 0.22 * I, S * (0.34 + 0.07 * I), 0.15 - 0.17 * I }, 0.10, 0.035, 0.04);
        });
        for (int I = 0; I < 5; ++I) BothSides([&](double S) { Field.AddChain({ { 0.50 - 0.05 * I, 0, 1.02 - 0.12 * I }, { 0.60 - 0.06 * I, S * 0.16, 0.99 - 0.12 * I }, { 0.40 - 0.05 * I, S * 0.27, 0.98 - 0.12 * I } }, 0.034, 0.030, 0.012, 3); });
        Field.AddLimb({ 1.05, -0.55, 0.05 }, { 1.05, 0.45, 1.95 }, 0.042, 0.042, 0.01);
        Field.AddChain({ { 1.05, 0.45, 1.95 }, { 1.05, 0.05, 2.12 }, { 1.05, -0.45, 1.92 } }, 0.085, 0.030, 0.01, 4);
        break;
    }
    case FigureheadCategory::SeaSerpent:
    {
        const double w = 0.32 + 0.2 * Random.NextUnit();
        Field.AddChain({ { -1.5, 0, -0.3 }, { -1.0, w, 0.35 }, { -0.45, 0, 0.10 }, { 0.05, -w, 0.55 }, { 0.55, 0, 0.25 }, { 1.0, 0.5 * w, 0.75 }, { 0.85, 0, 1.40 }, { 1.30, 0, 1.72 } }, 0.30, 0.17, 0.05, 5);
        const Axis3 Head { 1.32, 0, 1.74 };
        Field.AddBall(Sum(Head, { 0.08, 0, 0.02 }), { 0.26, 0.17, 0.16 }, 0.06);
        Field.AddLimb(Sum(Head, { 0.2, 0, 0.03 }), Sum(Head, { 0.62, 0, 0.06 }), 0.115, 0.075, 0.04);
        Field.AddLimb(Sum(Head, { 0.12, 0, -0.10 }), Sum(Head, { 0.52, 0, -0.28 }), 0.080, 0.050, 0.03);
        BothSides([&](double S)
        {
            for (int I = 0; I < 4; ++I) Field.AddLimb(Sum(Head, { -0.05, S * 0.13, 0.05 - 0.06 * I }), Sum(Head, { -0.38, S * 0.52, 0.30 - 0.22 * I }), 0.050, 0.026, 0.03);
            Field.AddBall(Sum(Head, { 0.20, S * 0.12, 0.12 }), { 0.06, 0.045, 0.05 }, 0.015);
        });
        for (int I = 0; I < 7; ++I) { const double s = I / 6.0; Field.AddLimb({ 0.62 + 0.4 * s, 0.1 * std::sin(s * 5.0), 0.95 + 0.85 * s }, { 0.32 + 0.45 * s, 0, 1.12 + 1.0 * s }, 0.070, 0.025, 0.03, { 1, 1.7, 1 }); }
        break;
    }
    case FigureheadCategory::Unicorn:
    {
        Field.AddLimb({ -0.95, 0, -0.05 }, { 0.25, 0, 0.45 }, 0.36, 0.40, 0.12);
        Field.AddLimb({ 0.30, 0, 0.55 }, { 0.72, 0, 1.40 }, 0.30, 0.17, 0.14);
        Field.AddLimb({ 0.74, 0, 1.50 }, { 1.18, 0, 1.22 }, 0.175, 0.105, 0.06);
        Field.AddBall({ 1.22, 0, 1.18 }, { 0.11, 0.095, 0.09 }, 0.04);
        Field.AddLimb({ 0.86, 0, 1.62 }, { 1.38, 0, 2.18 }, 0.055, 0.018, 0.02);
        for (int I = 0; I < 6; ++I) { const double s = I / 7.0; Field.AddBall(Mix({ 0.88, 0, 1.64 }, { 1.38, 0, 2.18 }, s), { 0.068 - 0.040 * s, 0.068 - 0.040 * s, 0.025 }, 0.01); }
        for (int I = 0; I < 8; ++I) { const double s = I / 7.0; const Axis3 P = Mix({ 0.68, 0, 1.64 }, { 0.02, 0, 0.78 }, s); Field.AddChain({ P, Sum(P, { -0.20, 0.10 * Pose, 0.05 }), Sum(P, { -0.42, 0.16 * Pose, -0.18 }) }, 0.080, 0.028, 0.02, 3); }
        BothSides([&](double S)
        {
            Field.AddLimb({ 0.70, S * 0.09, 1.62 }, { 0.66, S * 0.13, 1.83 }, 0.050, 0.024, 0.02);
            const double k = 0.5 + 0.5 * S * Pose;
            const Axis3 Knee { 0.85, S * 0.22, 0.35 + 0.35 * k }; const Axis3 Hoof { 0.98 - 0.15 * k, S * 0.20, -0.08 + 0.45 * k };
            Field.AddLimb({ 0.30, S * 0.22, 0.38 }, Knee, 0.165, 0.085, 0.06);
            Field.AddLimb(Knee, Hoof, 0.075, 0.055, 0.02);
            Field.AddLimb(Hoof, Sum(Hoof, { 0.03, 0, -0.10 }), 0.070, 0.085, 0.015);
            Field.AddChain({ { -0.70, S * 0.22, 0.0 }, { -1.20, S * 0.26, -0.12 }, { -1.70, S * 0.18, 0.05 } }, 0.22, 0.05, 0.05, 3);
        });
        break;
    }
    default:
    {
        Field.AddLimb({ 0.35, 0, 1.0 }, { -0.25, 0, 2.05 }, 0.42, 0.12, 0.10);
        Field.AddBall({ 0.45, 0, 0.80 }, { 0.36, 0.34, 0.30 }, 0.12);
        BothSides([&](double S)
        {
            Field.AddBall({ 0.70, S * 0.20, 0.88 }, { 0.10, 0.09, 0.10 }, 0.015);
            Field.AddLimb({ -0.15, S * 0.1, 1.85 }, { -0.45, S * 0.45, 1.75 }, 0.09, 0.03, 0.06, { 1, 1, 1.4 });
        });
        for (int I = 0; I < 8; ++I)
        {
            const double θ = τ * (I + 0.5) / 8.0, Curl = Random.NextSigned() * 0.5, Long = Random.NextBetween(0.8, 1.3);
            const Axis3 D { 0.35 + std::cos(θ) * 0.45, std::sin(θ), 0 };
            Field.AddChain({ Offset({ 0.45, 0, 0.62 }, D, 0.22), Offset({ 0.45, 0, 0.28 }, D, 0.55), Offset({ 0.60, 0, 0.02 + Curl * 0.4 }, D, (0.80 * Long)), Offset({ 0.75, 0, 0.35 + Curl }, D, (0.95 * Long)), Offset({ 0.72, 0, 0.58 + Curl }, D, (0.68 * Long)) }, 0.135, 0.035, 0.04, 4);
        }
        break;
    }
    }
    Field.AddLimb({ -0.9, 0, -0.42 }, { 0.35, 0, -0.05 }, 0.20, 0.14, 0.12); // Seat blending into the knee
    return Field;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void ConstructFigurehead(TimberLedger& Ledger, FigureheadCategory Category, SeededStream Random, const Axis3& Seat, const Axis3& Forward, double Scale, const Axis3& Tint)
{
    SculptField   F    = SculptFigure(Category, Random);
    const int64_t Seed = Random.NextBits() % 997u;
    // Carved relief: scales on serpents, chisel fluting on fur, feathers and hair
    const bool Scaly = Category == FigureheadCategory::Dragon || Category == FigureheadCategory::SeaSerpent || Category == FigureheadCategory::Kraken;
    if (Scaly) F.Relief = [](const Axis3& p) { return 0.011 * std::max(0.0, std::cos(p.X * 34.0 + std::sin(p.Z * 21.0) * 1.4) * std::cos(p.Z * 30.0 + p.Y * 26.0)); };
    else F.Relief = [Seed](const Axis3& p) { return 0.0075 * LatticeNoise(p.X * 7.0 + p.Z * 3.0, p.Y * 26.0, p.Z * 9.0, Seed); };
    Ledger.Begin(FittingCategory::Figurehead);
    Ledger.Appear(Category == FigureheadCategory::Reaper ? Finish::Bone : Finish::Gilding, Tint, Duty::Figure, 0.66);
    PolygoniseSculpture(Ledger, F, Seat, Forward, { 0, 0, 1 }, Scale, 104);
    Ledger.Finalize(260.0 * Scale * Scale * Scale, false, Seat);
}

} // namespace Frontier::GeometrySpace::Nautical
