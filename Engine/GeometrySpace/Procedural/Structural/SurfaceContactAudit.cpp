/*============================================================================================================================================
                                                          SURFACECONTACTAUDIT.CPP
============================================================================================================================================*/
// 🧩 Triangle grid, segment and point tests between components, breadth-first support search, plumb and footprint rules

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/SurfaceContactAudit.h"

#include <numeric>
#include <unordered_map>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct TriangleEntry
{
    Axis3D   A {}, B {}, C {};
    uint32_t Component = 0u;
};

[[nodiscard]] uint64_t EncodeCell(int64_t X, int64_t Y, int64_t Z) noexcept
{
    return (static_cast<uint64_t>(X + 1048576) << 42u) ^ (static_cast<uint64_t>(Y + 1048576) << 21u) ^ static_cast<uint64_t>(Z + 1048576);
}

// Squared distance from a point to a triangle, after Ericson.
[[nodiscard]] float EvaluatePointDistance(Axis3D P, const TriangleEntry& Face) noexcept
{
    const Axis3D AB = Face.B - Face.A, AC = Face.C - Face.A, AP = P - Face.A;
    const auto   Measure = [&](Axis3D Nearest) { return Mathematics::EvaluateLengthSquared(P - Nearest); };
    const float  D1 = EvaluateDot(AB, AP), D2 = EvaluateDot(AC, AP);
    if (D1 <= 0.0f && D2 <= 0.0f) return Measure(Face.A);
    const Axis3D BP = P - Face.B;
    const float  D3 = EvaluateDot(AB, BP), D4 = EvaluateDot(AC, BP);
    if (D3 >= 0.0f && D4 <= D3) return Measure(Face.B);
    const float VC = D1 * D4 - D3 * D2;
    if (VC <= 0.0f && D1 >= 0.0f && D3 <= 0.0f) return Measure(Face.A + AB * (D1 / std::max(1.0e-20f, D1 - D3)));
    const Axis3D CP = P - Face.C;
    const float  D5 = EvaluateDot(AB, CP), D6 = EvaluateDot(AC, CP);
    if (D6 >= 0.0f && D5 <= D6) return Measure(Face.C);
    const float VB = D5 * D2 - D1 * D6;
    if (VB <= 0.0f && D2 >= 0.0f && D6 <= 0.0f) return Measure(Face.A + AC * (D2 / std::max(1.0e-20f, D2 - D6)));
    const float VA = D3 * D6 - D5 * D4;
    if (VA <= 0.0f && D4 - D3 >= 0.0f && D5 - D6 >= 0.0f) return Measure(Face.B + (Face.C - Face.B) * ((D4 - D3) / std::max(1.0e-20f, (D4 - D3) + (D5 - D6))));
    const float Total = 1.0f / std::max(1.0e-20f, VA + VB + VC);
    return Measure(Face.A + AB * (VB * Total) + AC * (VC * Total));
}

// Report whether the segment P → Q pierces a triangle.
[[nodiscard]] bool PiercedCondition(Axis3D P, Axis3D Q, const TriangleEntry& Face) noexcept
{
    const Axis3D Along  = Q - P;
    const Axis3D E1     = Face.B - Face.A, E2 = Face.C - Face.A;
    const Axis3D H      = EvaluateCross(Along, E2);
    const float  Volume = EvaluateDot(E1, H);
    if (std::fabs(Volume) < 1.0e-18f) return false;
    const float  Scale = 1.0f / Volume;
    const Axis3D S     = P - Face.A;
    const float  U     = EvaluateDot(S, H) * Scale;
    if (U < 0.0f || U > 1.0f) return false;
    const Axis3D K = EvaluateCross(S, E1);
    const float  V = EvaluateDot(Along, K) * Scale;
    if (V < 0.0f || U + V > 1.0f) return false;
    const float  T = EvaluateDot(E2, K) * Scale;
    return T >= 0.0f && T <= 1.0f;
}

// Uniform grid over all triangles, stored as sorted cell entries.
class TriangleGrid
{
public:
    TriangleGrid(const std::vector<TriangleEntry>& Source, float Spacing) : Faces(Source), CellSize(Spacing)
    {
        for (uint32_t Index = 0u; Index < Faces.size(); ++Index)
        {
            const TriangleEntry& Face = Faces[Index];
            const auto Low  = [&](float A, float B, float C) { return static_cast<int64_t>(std::floor(std::min({ A, B, C }) / CellSize)); };
            const auto High = [&](float A, float B, float C) { return static_cast<int64_t>(std::floor(std::max({ A, B, C }) / CellSize)); };
            for (int64_t X = Low(Face.A.X, Face.B.X, Face.C.X); X <= High(Face.A.X, Face.B.X, Face.C.X); ++X)
                for (int64_t Y = Low(Face.A.Y, Face.B.Y, Face.C.Y); Y <= High(Face.A.Y, Face.B.Y, Face.C.Y); ++Y)
                    for (int64_t Z = Low(Face.A.Z, Face.B.Z, Face.C.Z); Z <= High(Face.A.Z, Face.B.Z, Face.C.Z); ++Z)
                        Cells[EncodeCell(X, Y, Z)].push_back(Index);
        }
    }

    template <typename FaceVisitor>
    void VisitAround(Axis3D Point, float Reach, FaceVisitor&& Visit) const
    {
        const auto Cell = [&](float Coordinate) { return static_cast<int64_t>(std::floor(Coordinate / CellSize)); };
        for (int64_t X = Cell(Point.X - Reach); X <= Cell(Point.X + Reach); ++X)
            for (int64_t Y = Cell(Point.Y - Reach); Y <= Cell(Point.Y + Reach); ++Y)
                for (int64_t Z = Cell(Point.Z - Reach); Z <= Cell(Point.Z + Reach); ++Z)
                {
                    const auto Found = Cells.find(EncodeCell(X, Y, Z));
                    if (Found == Cells.end()) continue;
                    for (const uint32_t Index : Found->second) Visit(Faces[Index]);
                }
    }

private:
    const std::vector<TriangleEntry>&                   Faces;
    float                                               CellSize = 0.02f; // [m]
    std::unordered_map<uint64_t, std::vector<uint32_t>> Cells {};
};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

ContactReport AuditSurfaceContact(BuildingAssembly& Assembly, const ContactPolicy& Policy)
{
    ContactReport  Report {};
    const uint32_t Count  = static_cast<uint32_t>(Assembly.Components.size());
    Report.ComponentCount = Count;
    if (Count == 0u) return Report;

    // ① Gather triangles, bounds and signed volume per component
    const BuildingSurface&     Surface = Assembly.Surface;
    std::vector<TriangleEntry> Faces {};
    std::vector<double>        Enclosed(Count, 0.0);
    Faces.reserve(Surface.Triangles.size() / 3u);
    for (const SurfacePoint& Entry : Surface.Points)
    {
        if (!std::isfinite(Entry.Position.X) || !std::isfinite(Entry.Position.Y) || !std::isfinite(Entry.Position.Z)) ++Report.BrokenCount;
    }
    if (Report.BrokenCount > 0u) return Report;
    double Extent = 0.0;
    for (size_t Index = 0u; Index + 2u < Surface.Triangles.size(); Index += 3u)
    {
        const SurfacePoint& A = Surface.Points[Surface.Triangles[Index]];
        TriangleEntry       Face { A.Position, Surface.Points[Surface.Triangles[Index + 1u]].Position, Surface.Points[Surface.Triangles[Index + 2u]].Position, A.Component };
        const Axis3D        Origin = Assembly.Components[A.Component].Envelope.Centre;
        Enclosed[A.Component]     += static_cast<double>(EvaluateDot(Face.A - Origin, EvaluateCross(Face.B - Origin, Face.C - Origin))) / 6.0;
        Extent                    += static_cast<double>(EvaluateLength(Face.B - Face.A));
        Faces.push_back(Face);
    }
    const float        Typical = static_cast<float>(Extent / static_cast<double>(std::max<size_t>(1u, Faces.size())));
    const TriangleGrid Grid(Faces, std::clamp(Typical * 2.0f, Policy.Reach * 4.0f, 0.2f));

    // ② Touching pairs. A pair is tested only until it is proven, so dense work costs little
    std::vector<uint32_t> Leader(Count);
    std::iota(Leader.begin(), Leader.end(), 0u);
    const auto Resolve = [&](uint32_t Index)
    {
        while (Leader[Index] != Index) Index = Leader[Index] = Leader[Leader[Index]];
        return Index;
    };
    std::vector<std::vector<uint32_t>> Links(Count);
    const float  Limit   = Policy.Reach * Policy.Reach;
    const float  Stride  = std::clamp(Typical, Policy.Reach * 2.0f, 0.06f);
    const auto   Connect = [&](uint32_t First, uint32_t Second)
    {
        const uint32_t A = Resolve(First), B = Resolve(Second);
        if (A == B) return;
        Leader[A] = B;
        Links[First].push_back(Second);
        Links[Second].push_back(First);
        ++Report.LinkCount;
    };
    for (const TriangleEntry& Face : Faces)
    {
        const std::array<Axis3D, 3> Corners { Face.A, Face.B, Face.C };
        for (int Edge = 0; Edge < 3; ++Edge)
        {
            const Axis3D   Start  = Corners[static_cast<size_t>(Edge)], Finish = Corners[static_cast<size_t>((Edge + 1) % 3)];
            const uint32_t Pieces = std::max(1u, static_cast<uint32_t>(std::ceil(EvaluateLength(Finish - Start) / Stride)));
            for (uint32_t Piece = 0u; Piece < Pieces; ++Piece)
            {
                const Axis3D P = Blend(Start, Finish, static_cast<float>(Piece) / static_cast<float>(Pieces));
                const Axis3D Q = Blend(Start, Finish, static_cast<float>(Piece + 1u) / static_cast<float>(Pieces));
                Grid.VisitAround((P + Q) * 0.5f, EvaluateLength(Q - P) * 0.5f + Policy.Reach, [&](const TriangleEntry& Other)
                {
                    if (Other.Component == Face.Component || Resolve(Other.Component) == Resolve(Face.Component)) return;
                    if (EvaluatePointDistance(P, Other) <= Limit || PiercedCondition(P, Q, Other)) Connect(Face.Component, Other.Component);
                });
            }
        }
    }

    // ③ Support search from the components that touch the anchor
    std::vector<uint32_t> Frontline {};
    std::vector<uint8_t>  Anchored(Count, 0u);
    std::vector<float>    Buried(Count, 0.0f);
    for (const SurfacePoint& Entry : Surface.Points)
    {
        const bool Touching = Policy.Support == SupportCategory::Ground ? Entry.Position.Z <= Policy.AnchorHeight + Policy.Reach
            : (Policy.Support == SupportCategory::Suspension ? Entry.Position.Z >= Policy.AnchorHeight - Policy.Reach : Entry.Position.Y >= Policy.AnchorHeight - Policy.Reach);
        if (Touching) Anchored[Entry.Component] = 1u;
        if (Policy.Support == SupportCategory::Ground) Buried[Entry.Component] = std::max(Buried[Entry.Component], Policy.AnchorHeight - Entry.Position.Z);
        if (Policy.Support == SupportCategory::Wall) Buried[Entry.Component] = std::max(Buried[Entry.Component], Entry.Position.Y - Policy.AnchorHeight);
    }
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        ComponentEntry& Entry    = Assembly.Components[Index];
        Entry.SupportedCondition = Anchored[Index] != 0u;
        Entry.GroundCondition    = Entry.SupportedCondition;
        Entry.SupportComponent   = -1;
        Entry.PathDepth          = 0u;
        if (!Entry.SupportedCondition) continue;
        ++Report.AnchoredCount;
        Frontline.push_back(Index);
    }
    for (size_t Cursor = 0u; Cursor < Frontline.size(); ++Cursor)
    {
        for (const uint32_t Reached : Links[Frontline[Cursor]])
        {
            ComponentEntry& Entry = Assembly.Components[Reached];
            if (Entry.SupportedCondition) continue;
            Entry.SupportedCondition = true;
            Entry.SupportComponent   = static_cast<int32_t>(Frontline[Cursor]);
            Entry.PathDepth          = Assembly.Components[Frontline[Cursor]].PathDepth + 1u;
            Frontline.push_back(Reached);
        }
    }

    // ④ Weight, balance and orientation
    double SumX = 0.0, SumY = 0.0, SumZ = 0.0, Mass = 0.0;
    Axis3D Low { 1.0e9f, 1.0e9f, 0.0f }, High { -1.0e9f, -1.0e9f, 0.0f };
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        const ComponentEntry& Entry = Assembly.Components[Index];
        const double          Share = static_cast<double>(Entry.MassKg);
        SumX += Share * static_cast<double>(Entry.Envelope.Centre.X);
        SumY += Share * static_cast<double>(Entry.Envelope.Centre.Y);
        SumZ += Share * static_cast<double>(Entry.Envelope.Centre.Z);
        Mass += Share;
        if (Anchored[Index] != 0u)
        {
            const float ReachX = Entry.Envelope.ReachAlong({ 1, 0, 0 }), ReachY = Entry.Envelope.ReachAlong({ 0, 1, 0 });
            Low  = { std::min(Low.X, Entry.Envelope.Centre.X - ReachX), std::min(Low.Y, Entry.Envelope.Centre.Y - ReachY), 0.0f };
            High = { std::max(High.X, Entry.Envelope.Centre.X + ReachX), std::max(High.Y, Entry.Envelope.Centre.Y + ReachY), 0.0f };
        }
        if (!Entry.SupportedCondition)
        {
            ++Report.DetachedCount;
            Report.Findings.push_back({ "Detached component", static_cast<int32_t>(Index), -1, 0.0f });
        }
        if (Buried[Index] > Policy.Reach * 2.0f)
        {
            ++Report.BuriedCount;
            Report.Findings.push_back({ "Reaches through its support", static_cast<int32_t>(Index), -1, Buried[Index] });
        }
        if (Enclosed[Index] < 0.0)
        {
            ++Report.InvertedCount;
            Report.Findings.push_back({ "Surface faces inward", static_cast<int32_t>(Index), -1, static_cast<float>(Enclosed[Index]) });
        }
    }
    Mass                   = std::max(1.0e-6, Mass);
    Report.TotalMassKg     = static_cast<float>(Mass);
    Report.CentreOfMass    = { static_cast<float>(SumX / Mass), static_cast<float>(SumY / Mass), static_cast<float>(SumZ / Mass) };
    Report.PlumbOffset     = std::hypot(Report.CentreOfMass.X, Report.CentreOfMass.Y);
    Report.StabilityMargin = std::min({ Report.CentreOfMass.X - Low.X, High.X - Report.CentreOfMass.X, Report.CentreOfMass.Y - Low.Y, High.Y - Report.CentreOfMass.Y });
    if (Policy.Support == SupportCategory::Suspension && Report.PlumbOffset > Policy.PlumbLimit) Report.Findings.push_back({ "Hangs out of plumb", -1, -1, Report.PlumbOffset });
    if (Policy.Support == SupportCategory::Ground && Report.StabilityMargin <= 0.0f) Report.Findings.push_back({ "Overturning", -1, -1, Report.StabilityMargin });
    return Report;
}

} // namespace Frontier::GeometrySpace::Structural
