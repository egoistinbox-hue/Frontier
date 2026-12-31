/*============================================================================================================================================
                                                         FIBROUSSPLINTERING.CPP
============================================================================================================================================*/
// 🧩 Strip splitting along the fibres, flaw-staggered tears across them and shard generation

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FibrousSplintering.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Fracture
{

namespace
{

using Lane3 = std::array<double, 3u>;

[[nodiscard]] double Dot(const Lane3& A, const Lane3& B) noexcept { return A[0] * B[0] + A[1] * B[1] + A[2] * B[2]; }
[[nodiscard]] Lane3  Cross(const Lane3& A, const Lane3& B) noexcept { return { A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0] }; }
[[nodiscard]] Lane3  Combine(const Lane3& A, double a, const Lane3& B, double b, const Lane3& C, double c) noexcept { return { A[0] * a + B[0] * b + C[0] * c, A[1] * a + B[1] * b + C[1] * c, A[2] * a + B[2] * b + C[2] * c }; }

[[nodiscard]] Lane3 Unit(const Lane3& A) noexcept
{
    const double n = std::sqrt(Dot(A, A));
    return n > 1.0e-12 ? Lane3 { A[0] / n, A[1] / n, A[2] / n } : Lane3 { 1.0, 0.0, 0.0 };
}

[[nodiscard]] Lane3 Perpendicular(const Lane3& D) noexcept { return Unit(Cross(std::abs(D[2]) < 0.9 ? Lane3 { 0.0, 0.0, 1.0 } : Lane3 { 1.0, 0.0, 0.0 }, D)); }
[[nodiscard]] Lane3 Middle(const FlatConvexCell& Cell) noexcept { return { Cell.CentroidX, Cell.CentroidY, Cell.CentroidZ }; }

[[nodiscard]] std::array<double, 2u> MeasureSpan(const FlatConvexCell& Cell, const Lane3& D) noexcept
{
    std::array<double, 2u> Out { 1.0e30, -1.0e30 };
    for (uint32_t i = 0u; i < Cell.VertexCount; ++i)
    {
        const double h = Cell.Vertices[i * 3u] * D[0] + Cell.Vertices[i * 3u + 1u] * D[1] + Cell.Vertices[i * 3u + 2u] * D[2];
        Out[0] = std::min(Out[0], h);
        Out[1] = std::max(Out[1], h);
    }
    return Out;
}

} // namespace

FibrousSplintering::FibrousSplintering(DeterministicRandomStream Stream) : Random(Stream), Scratch(std::make_unique<FlatClipScratch>()) {}

FlatConvexCell FibrousSplintering::ConstructPrism(std::span<const Lane3> NearRing, std::span<const Lane3> FarRing)
{
    FlatConvexCell Cell {};
    const int32_t  n = static_cast<int32_t>(NearRing.size());
    Lane3 Centre {};
    for (const auto& Ring : { NearRing, FarRing })
    {
        for (const Lane3& P : Ring)
        {
            Cell.Vertices.insert(Cell.Vertices.end(), { P[0], P[1], P[2] });
            for (std::size_t c = 0u; c < 3u; ++c) Centre[c] += P[c] / (2.0 * n);
        }
    }
    Cell.VertexCount = static_cast<uint32_t>(2 * n);
    Cell.FaceOffsets.push_back(0);
    const auto At = [&](int32_t i) -> Lane3 { const std::size_t o = static_cast<std::size_t>(i) * 3u; return { Cell.Vertices[o], Cell.Vertices[o + 1u], Cell.Vertices[o + 2u] }; };
    const auto Append = [&](std::vector<int32_t> Loop)
    {
        // Every loop is turned outward, whatever way the member was lofted
        const Lane3 A = At(Loop[0]), B = At(Loop[1]), C = At(Loop[2]);
        Lane3 M {};
        for (const int32_t i : Loop) for (std::size_t c = 0u; c < 3u; ++c) M[c] += At(i)[c] / static_cast<double>(Loop.size());
        const Lane3 N = Cross({ B[0] - A[0], B[1] - A[1], B[2] - A[2] }, { C[0] - A[0], C[1] - A[1], C[2] - A[2] });
        if (Dot(N, { M[0] - Centre[0], M[1] - Centre[1], M[2] - Centre[2] }) < 0.0) std::reverse(Loop.begin(), Loop.end());
        Cell.FaceIndices.insert(Cell.FaceIndices.end(), Loop.begin(), Loop.end());
        Cell.FaceOffsets.push_back(static_cast<int32_t>(Cell.FaceIndices.size()));
        Cell.FaceTokens.push_back(0);
        ++Cell.FaceCount;
    };
    std::vector<int32_t> NearLoop, FarLoop;
    for (int32_t i = 0; i < n; ++i)
    {
        NearLoop.push_back(i);
        FarLoop.push_back(n + i);
    }
    Append(NearLoop);
    Append(FarLoop);
    for (int32_t i = 0; i < n; ++i)
    {
        const int32_t j = (i + 1) % n;
        Append({ i, j, n + j });
        Append({ i, n + j, n + i });
    }
    FastRuntimeFracture::ComputeFlatCellMetrics(Cell);
    return Cell;
}

FibrousSplintering::ClipOutcome FibrousSplintering::Clip(const FlatConvexCell& Solid, const Lane3& Normal, double Offset, FlatConvexCell& Front, FlatConvexCell& Back)
{
    if (!FastRuntimeFracture::ClipFlatConvexCell(Solid, Normal[0], Normal[1], Normal[2], Offset, ++CutToken, *Scratch)) return Dot(Middle(Solid), Normal) >= Offset ? ClipOutcome::FrontOnly : ClipOutcome::BackOnly;
    Front = Scratch->FrontCell;
    Back  = Scratch->BackCell;
    Receipt.FreshAreaM2 += Scratch->CutAreaM2;
    return ClipOutcome::Divided;
}

void FibrousSplintering::Keep(FlatConvexCell&& Solid, bool FarSide)
{
    Receipt.KeptVolumeM3 += Solid.VolumeM3;
    ++Receipt.PieceCount;
    Pieces.push_back({ std::move(Solid), FarSide });
}

const std::vector<SplinterPiece>& FibrousSplintering::Tear(const FlatConvexCell& Solid, const Lane3& Grain)
{
    Pieces.clear();
    Parts.clear();
    if (Solid.VolumeM3 < 1.0e-6) return Pieces;
    Receipt.SourceVolumeM3 += Solid.VolumeM3;
    const auto  Signed = [&] { return Random.NextDouble() * 2.0 - 1.0; };
    const Lane3 G = Unit(Grain), U = Perpendicular(G), W = Cross(G, U);
    const auto  Su = MeasureSpan(Solid, U), Sw = MeasureSpan(Solid, W), Sg = MeasureSpan(Solid, G);
    const bool  Wide = Su[1] - Su[0] >= Sw[1] - Sw[0];
    const Lane3 &X = Wide ? U : W, &Y = Wide ? W : U;
    const auto&  Sx = Wide ? Su : Sw;
    const double Thick = Sx[1] - Sx[0], Long = Sg[1] - Sg[0];

    // ① Strips split along the fibres
    const int      Strips = std::clamp(static_cast<int>(std::lround(Thick / 0.075)) + 1, 2, 6);
    FlatConvexCell Rest = Solid, Front, Back;
    for (int i = 1; i < Strips; ++i)
    {
        const double f  = (i + Signed() * 0.32) / Strips, Slope = Signed() * 0.16, Rise = Signed() * 0.05;
        const Lane3  N  = Unit(Combine(X, 1.0, Y, Slope, G, Rise)), M = Middle(Rest);
        const double At = Dot(M, N) + (Sx[0] + f * Thick - Dot(M, X));
        if (Clip(Rest, N, At, Front, Back) != ClipOutcome::Divided) continue;
        Parts.push_back(Back);
        Rest = Front;
    }
    Parts.push_back(Rest);

    // ② Every strip tears at its own weakest section: most near the joint, a few running long
    for (FlatConvexCell& Part : Parts)
    {
        const double Flaw = std::pow(-std::log(std::max(1.0e-5, 1.0 - Random.NextDouble())), 1.0 / 2.4) - 0.88, Turn = Random.NextDouble() < 0.5 ? 1.0 : -1.0;
        const double d = std::clamp(0.62 + Flaw * 0.34 * Turn, 0.06, 0.94), Slope = Signed() * 2.1, Skew = Signed() * 0.5;
        const Lane3  N = Unit(Combine(G, 1.0, X, Slope, Y, Skew)), M = Middle(Part);
        const double Ahead = Sg[0] + d * Long - Dot(M, G);
        const Lane3  Seat { M[0] + G[0] * Ahead, M[1] + G[1] * Ahead, M[2] + G[2] * Ahead };
        switch (Clip(Part, N, Dot(Seat, N), Front, Back))
        {
            case ClipOutcome::Divided:
                Keep(std::move(Back), false);
                Keep(std::move(Front), true);
                break;
            case ClipOutcome::BackOnly: Keep(std::move(Part), false); break;
            case ClipOutcome::FrontOnly: Keep(std::move(Part), true); break;
        }
    }
    return Pieces;
}

const std::vector<SplinterPiece>& FibrousSplintering::Shatter(const FlatConvexCell& Solid, const Lane3& Grain, uint32_t PieceCount)
{
    Pieces.clear();
    Parts.clear();
    if (Solid.VolumeM3 < 1.0e-6) return Pieces;
    Receipt.SourceVolumeM3 += Solid.VolumeM3;
    const Lane3 G = Unit(Grain), U = Perpendicular(G), W = Cross(G, U);
    Parts.push_back(Solid);
    FlatConvexCell Front, Back;
    for (uint32_t Guard = 0u; Parts.size() < PieceCount && Guard < PieceCount * 4u; ++Guard)
    {
        const auto   Largest = std::max_element(Parts.begin(), Parts.end(), [](const FlatConvexCell& A, const FlatConvexCell& B) { return A.VolumeM3 < B.VolumeM3; });
        const double a = Random.NextDouble() * 6.28318530717958648, c = std::cos(a), s = std::sin(a), Skew = (Random.NextDouble() * 2.0 - 1.0) * 0.12;
        const bool   Across = Random.NextDouble() < 0.34;
        const Lane3  N = Unit(Across ? Combine(G, 1.0, U, 0.9 * c, W, 0.9 * s) : Combine(U, c, W, s, G, Skew));
        const auto   Span = MeasureSpan(*Largest, N);
        if (Clip(*Largest, N, Span[0] + (Span[1] - Span[0]) * (0.3 + 0.4 * Random.NextDouble()), Front, Back) != ClipOutcome::Divided) continue;
        *Largest = Front;
        Parts.push_back(Back);
    }
    for (FlatConvexCell& Part : Parts) Keep(std::move(Part), true);
    return Pieces;
}

} // namespace Frontier::GeometrySpace::Fracture
