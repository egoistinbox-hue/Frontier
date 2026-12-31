/*============================================================================================================================================
                                                             VESSELDAMAGE.CPP
============================================================================================================================================*/
// 🧩 Torn timbers along parted joints, shot holes, sprung planks and guns that break loose, written straight into the surface lanes

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"

#include <algorithm>
#include <array>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;
using GeometrySpace::Fracture::DeterministicRandomStream;
using GeometrySpace::Fracture::FlatConvexCell;
using GeometrySpace::Fracture::SplinterPiece;

namespace
{

[[nodiscard]] Axis3 CentreOf(const FlatConvexCell& Solid) noexcept { return { Solid.CentroidX, Solid.CentroidY, Solid.CentroidZ }; }

} // namespace

VesselDamage::VesselDamage(const VesselPackage& Package, int64_t Seed)
    : Surface(Package.Surface), Placement(Package.CountCells() + DebrisCapacity), Vessel(&Package), Random(Seed * 13 + 1), Shade(Seed + 71),
      Splinters(DeterministicRandomStream(static_cast<uint32_t>(Seed) | 1u)), Retired(Package.Spans.CountSpans(), 0u), Torn(Package.Spans.CountSpans(), 0u), Freed(Package.Fittings.size(), 0u)
{
    SpanMiddle.resize(Package.Spans.CountSpans());
    for (std::size_t s = 0u; s < SpanMiddle.size(); ++s)
    {
        const std::size_t k = 2u * Package.Spans.Sides[s];
        for (std::size_t i = 0u; i < k; ++i) SpanMiddle[s] = SpanMiddle[s] + Package.Spans.ReadCorner(Package.Spans.Ring[s] + i) * (1.0 / static_cast<double>(k));
    }
    DrainedVertices = Surface.CountVertices();
    DrainedIndices  = static_cast<uint32_t>(Surface.Index.size());
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SINGLE TIMBERS
//------------------------------------------------------------------------------------------------------------------------

FlatConvexCell VesselDamage::ExtractSpan(uint32_t Span) const
{
    const TimberSpans& S = Vessel->Spans;
    const std::size_t  n = S.Sides[Span], r = S.Ring[Span];
    std::array<std::array<double, 3u>, 2u * SectionRing::Capacity> Corners {};
    for (std::size_t i = 0u; i < 2u * n; ++i)
    {
        const Axis3 P = S.ReadCorner(r + i);
        Corners[i] = { P.X, P.Y, P.Z };
    }
    return GeometrySpace::Fracture::FibrousSplintering::ConstructPrism({ Corners.data(), n }, { Corners.data() + n, n });
}

Axis3 VesselDamage::MeasureGrain(uint32_t Span) const
{
    const TimberSpans& S = Vessel->Spans;
    const std::size_t  n = S.Sides[Span], r = S.Ring[Span];
    Axis3 D {};
    for (std::size_t i = 0u; i < n; ++i) D = D + (S.ReadCorner(r + n + i) - S.ReadCorner(r + i));
    return Unit(D);
}

void VesselDamage::RetireSpan(uint32_t Span)
{
    if (Retired[Span]) return;
    Retired[Span] = 1u;
    const uint32_t First = Vessel->Spans.Index[Span], Count = Vessel->Spans.IndexCount[Span];
    std::fill_n(Surface.Index.begin() + First, Count, 0u);
    Pending.RetiredIndices.push_back({ First, Count });
}

void VesselDamage::RetireFitting(uint32_t Fitting)
{
    const FittingEntry& F = Vessel->Fittings[Fitting];
    std::fill_n(Surface.Index.begin() + F.IndexFirst, F.IndexCount, 0u);
    Pending.RetiredIndices.push_back({ F.IndexFirst, F.IndexCount });
}

int64_t VesselDamage::AcquireDebris(const Axis3& Centre, double Mass, double Reach, uint32_t Carrier)
{
    if (DebrisCount >= DebrisCapacity) return -1;
    const uint32_t Slot = Vessel->CountCells() + DebrisCount++;
    Placement[Slot] = Placement[Carrier];
    if (ReleaseDebris) ReleaseDebris({ Slot, Centre, Mass, Reach, Carrier });
    return Slot;
}

// Append one closed solid with weathered outer faces and pale fresh fracture faces.
void VesselDamage::AppendPiece(const FlatConvexCell& Solid, uint32_t Source, uint32_t Cell, const Axis3& Grain)
{
    const std::size_t w = Vessel->Spans.Vertex[Source];
    const Axis3       U = Perpendicular(Grain);
    const auto        At = [&](int32_t i) -> Axis3 { const std::size_t o = static_cast<std::size_t>(i) * 3u; return { Solid.Vertices[o], Solid.Vertices[o + 1u], Solid.Vertices[o + 2u] }; };
    for (uint32_t f = 0u; f < Solid.FaceCount; ++f)
    {
        const int32_t Begin = Solid.FaceOffsets[f], End = Solid.FaceOffsets[f + 1u];
        if (End - Begin < 3) continue;
        const bool     Fresh = Solid.FaceTokens[f] > 0;
        const Axis3    A = At(Solid.FaceIndices[static_cast<std::size_t>(Begin)]), N = Unit(Cross(At(Solid.FaceIndices[static_cast<std::size_t>(Begin + 1)]) - A, At(Solid.FaceIndices[static_cast<std::size_t>(Begin + 2)]) - A)), W = Unit(Cross(N, Grain), U);
        const uint32_t First = Surface.CountVertices();
        for (int32_t c = Begin; c < End; ++c)
        {
            const Axis3 p = At(Solid.FaceIndices[static_cast<std::size_t>(c)]);
            Surface.Position.insert(Surface.Position.end(), { static_cast<float>(p.X), static_cast<float>(p.Y), static_cast<float>(p.Z) });
            Surface.Normal.insert(Surface.Normal.end(), { static_cast<int16_t>(N.X * 32767.0), static_cast<int16_t>(N.Y * 32767.0), static_cast<int16_t>(N.Z * 32767.0), int16_t { 0 } });
            if (Fresh)
            {
                const double t = std::sqrt((0.75 + 0.5 * Shade.NextUnit()) * Freshness);
                Surface.Tint.insert(Surface.Tint.end(), { static_cast<uint8_t>(168.0 * t), static_cast<uint8_t>(132.0 * t), static_cast<uint8_t>(88.0 * t), uint8_t { 150 } });
                Surface.Mark.insert(Surface.Mark.end(), { static_cast<uint8_t>(Finish::Rotten), static_cast<uint8_t>(Duty::Fitting), uint8_t { 0 }, uint8_t { 0 } });
            }
            else
            {
                for (std::size_t k = 0u; k < 4u; ++k) Surface.Tint.push_back(Vessel->Surface.Tint[w * 4u + k]);
                Surface.Mark.insert(Surface.Mark.end(), { Vessel->Surface.Mark[w * 4u], Vessel->Surface.Mark[w * 4u + 1u], uint8_t { 0 }, uint8_t { 0 } });
            }
            Surface.Grain.insert(Surface.Grain.end(), { static_cast<float>(Dot(p, Grain)), static_cast<float>(Dot(p, W) + (Fresh ? 3.3 : 0.0)) });
            Surface.Edge.insert(Surface.Edge.end(), 4u, uint8_t { 255 });
            Surface.Cell.push_back(static_cast<uint16_t>(Cell));
        }
        for (uint32_t i = 1u; i + 1u < static_cast<uint32_t>(End - Begin); ++i) Surface.Index.insert(Surface.Index.end(), { First, First + i, First + i + 1u });
    }
}

void VesselDamage::TearSpan(uint32_t Span, int64_t FarCell, bool TowardEnd, double Violence)
{
    if (Retired[Span] || Torn[Span]) return;
    Torn[Span] = 1u;
    const uint32_t Own = Vessel->Spans.Cell[Span];
    const Axis3    G   = MeasureGrain(Span) * (TowardEnd ? 1.0 : -1.0);
    const std::vector<SplinterPiece>& Pieces = Splinters.Tear(ExtractSpan(Span), { G.X, G.Y, G.Z });
    if (Pieces.empty()) return;
    RetireSpan(Span);
    for (const SplinterPiece& Piece : Pieces)
    {
        if (!Piece.FarSide)
        {
            AppendPiece(Piece.Solid, Span, Own, G);
            continue;
        }
        if (FarCell < 0) continue;
        int64_t Cell = FarCell;
        if (Random.NextChance(0.16 * Violence) && Piece.Solid.VolumeM3 < 0.05)
        {
            const int64_t Slot = AcquireDebris(CentreOf(Piece.Solid), Piece.Solid.VolumeM3 * 720.0, Piece.Solid.RadiusM * 0.8, Own);
            if (Slot >= 0) Cell = Slot;
        }
        AppendPiece(Piece.Solid, Span, static_cast<uint32_t>(Cell), G);
    }
}

void VesselDamage::ShatterSpan(uint32_t Span, uint32_t PieceCount)
{
    if (Retired[Span]) return;
    const Axis3 G = MeasureGrain(Span);
    const std::vector<SplinterPiece>& Pieces = Splinters.Shatter(ExtractSpan(Span), { G.X, G.Y, G.Z }, PieceCount);
    RetireSpan(Span);
    for (const SplinterPiece& Piece : Pieces)
    {
        const int64_t Slot = AcquireDebris(CentreOf(Piece.Solid), Piece.Solid.VolumeM3 * 740.0, 0.35, Vessel->Spans.Cell[Span]);
        if (Slot >= 0) AppendPiece(Piece.Solid, Span, static_cast<uint32_t>(Slot), G);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     STRUCTURAL EVENTS
//------------------------------------------------------------------------------------------------------------------------

void VesselDamage::PartJoint(const StructuralJoint& Joint, double Violence)
{
    for (const uint32_t s : Joint.Crossing)
    {
        const bool     First = Random.NextChance(0.5);
        const uint32_t a = First ? s : s + 1u, b = First ? s + 1u : s;
        if (Retired[a] || Retired[b]) continue;
        TearSpan(a, Vessel->Spans.Cell[b], First, Violence);
        ++TimbersParted;
    }
}

void VesselDamage::Perforate(const Axis3& P, double Core, double Rim, uint32_t Limit)
{
    std::vector<std::pair<double, uint32_t>> Near;
    for (uint32_t s = 0u; s < SpanMiddle.size(); ++s)
    {
        const Axis3  o = SpanMiddle[s] - P;
        const double d = std::sqrt(o.X * o.X * 0.45 + o.Y * o.Y + o.Z * o.Z);
        if (d < Rim && !Retired[s]) Near.push_back({ d, s });
    }
    std::stable_sort(Near.begin(), Near.end(), [](const auto& A, const auto& B) { return A.first < B.first; });
    if (Near.size() > Limit) Near.resize(Limit);
    for (const auto& [d, s] : Near)
    {
        if (d < Core) ShatterSpan(s, 3u + static_cast<uint32_t>(Random.NextIndex(3)));
        else if (static_cast<Duty>(Vessel->Spans.Duty[s]) == Duty::Strake || static_cast<Duty>(Vessel->Spans.Duty[s]) == Duty::Rib)
        {
            const bool Toward = (SpanMiddle[s].X - P.X) * (Vessel->Spans.ReadCorner(Vessel->Spans.Ring[s]).X - SpanMiddle[s].X) > 0.0;
            if (Random.NextChance(0.55)) TearSpan(s, Vessel->Spans.Cell[s], !Toward, 1.6);
        }
        ++TimbersParted;
    }
}

void VesselDamage::FreeFittings(const Axis3& P, double Reach, uint32_t Limit)
{
    uint32_t Count = 0u;
    for (std::size_t i = 0u; i < Vessel->Fittings.size() && Count < Limit; ++i)
    {
        const FittingEntry& F = Vessel->Fittings[i];
        if (!F.Loose || Freed[i] || Distance(F.Centre, P) > Reach) continue;
        const int64_t Slot = AcquireDebris(F.Centre, F.Mass, std::min(1.2, F.Radius), F.Cell);
        if (Slot < 0) return;
        ++Count;
        Freed[i] = 1u;
        std::fill_n(Surface.Cell.begin() + F.VertexFirst, F.VertexCount, static_cast<uint16_t>(Slot));
        Pending.RecelledVertices.push_back({ F.VertexFirst, F.VertexCount });
    }
}

SurfaceRevision VesselDamage::DrainRevision()
{
    SurfaceRevision Out = std::move(Pending);
    Pending = {};
    Out.AppendedVertices = { DrainedVertices, Surface.CountVertices() - DrainedVertices };
    Out.AppendedIndices  = { DrainedIndices, static_cast<uint32_t>(Surface.Index.size()) - DrainedIndices };
    DrainedVertices = Surface.CountVertices();
    DrainedIndices  = static_cast<uint32_t>(Surface.Index.size());
    return Out;
}

TimberSurface ResolveStaticSurface(const VesselDamage& Damage)
{
    const TimberSurface&  In = Damage.Surface;
    TimberSurface         Out {};
    std::vector<uint32_t> Moved(In.CountVertices(), ~0u);
    for (std::size_t t = 0u; t + 2u < In.Index.size(); t += 3u)
    {
        if (In.Index[t] == In.Index[t + 1u] || In.Index[t] == In.Index[t + 2u]) continue; // Retired
        for (std::size_t c = 0u; c < 3u; ++c)
        {
            const uint32_t v = In.Index[t + c];
            if (Moved[v] == ~0u)
            {
                Moved[v] = Out.CountVertices();
                const RigidPlacement& Seat = Damage.Placement[In.Cell[v]];
                const Axis3 P = Seat.Locate(In.ReadPosition(v)), N = TurnVector(Seat.Turn, { static_cast<double>(In.Normal[v * 4u]), static_cast<double>(In.Normal[v * 4u + 1u]), static_cast<double>(In.Normal[v * 4u + 2u]) });
                Out.Position.insert(Out.Position.end(), { static_cast<float>(P.X), static_cast<float>(P.Y), static_cast<float>(P.Z) });
                Out.Normal.insert(Out.Normal.end(), { static_cast<int16_t>(Clamp(N.X, -32767.0, 32767.0)), static_cast<int16_t>(Clamp(N.Y, -32767.0, 32767.0)), static_cast<int16_t>(Clamp(N.Z, -32767.0, 32767.0)), int16_t { 0 } });
                Out.Tint.insert(Out.Tint.end(), In.Tint.begin() + static_cast<std::ptrdiff_t>(v) * 4, In.Tint.begin() + static_cast<std::ptrdiff_t>(v) * 4 + 4);
                Out.Grain.insert(Out.Grain.end(), { In.Grain[v * 2u], In.Grain[v * 2u + 1u] });
                Out.Edge.insert(Out.Edge.end(), In.Edge.begin() + static_cast<std::ptrdiff_t>(v) * 4, In.Edge.begin() + static_cast<std::ptrdiff_t>(v) * 4 + 4);
                Out.Mark.insert(Out.Mark.end(), In.Mark.begin() + static_cast<std::ptrdiff_t>(v) * 4, In.Mark.begin() + static_cast<std::ptrdiff_t>(v) * 4 + 4);
                Out.Cell.push_back(In.Cell[v]);
            }
            Out.Index.push_back(Moved[v]);
        }
    }
    return Out;
}

} // namespace Frontier::SimulationSpace::StructuralSpace
