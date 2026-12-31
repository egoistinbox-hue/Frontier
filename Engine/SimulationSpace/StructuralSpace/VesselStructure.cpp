/*============================================================================================================================================
                                                           VESSELSTRUCTURE.CPP
============================================================================================================================================*/
// 🧩 Measures units and joints from convex timber cells, merges slivers, stows ballast and designates break sites

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/VesselStructure.h"

#include <map>
#include <numeric>
#include <unordered_map>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;

namespace
{

[[nodiscard]] StructuralRegion ResolveRegion(const std::string& Name) noexcept
{
    switch (Name.empty() ? '?' : Name[0])
    {
        case 'S': return StructuralRegion::Skin;
        case 'D': return StructuralRegion::Deck;
        case 'T': return StructuralRegion::Transom;
        case 'M': return StructuralRegion::Mast;
        case 'Y':
        case 'L': return StructuralRegion::Yard;
        case 'J': return StructuralRegion::Bowsprit;
        case 'N': return StructuralRegion::Prow;
        case 'B': return StructuralRegion::Bulkhead;
        case 'R': return StructuralRegion::Rudder;
        case 'G':
        case 'U': return StructuralRegion::Boom;
        default: return StructuralRegion::Keel;
    }
}

struct SpanReading { Axis3 Mid {}, Head {}, Tail {}; double Long = 0.0; }; // Stored in single precision, like the lanes they come from

[[nodiscard]] Axis3 RoundToSingle(const Axis3& A) noexcept { return { static_cast<float>(A.X), static_cast<float>(A.Y), static_cast<float>(A.Z) }; }

struct Fibre { Axis3 Place {}; double Area = 0.0; };
struct RawJoint
{
    uint32_t A = 0u, B = 0u;
    double   Area = 0.0, Spar = 0.0, Bolt = 0.0;
    Axis3    P {}, N {};
    std::vector<Fibre>    Fibres   {};
    std::vector<uint32_t> Crossing {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       MEASUREMENT
//------------------------------------------------------------------------------------------------------------------------

// Cell mass, volume, centre, skin panel and inertia from every convex timber cell and fitting.
[[nodiscard]] std::vector<StructuralUnit> MeasureCells(const VesselPackage& V, std::vector<SpanReading>& Readings)
{
    std::vector<StructuralUnit> Cells(V.CellNames.size());
    for (std::size_t i = 0u; i < Cells.size(); ++i)
    {
        Cells[i].Name   = V.CellNames[i];
        Cells[i].Region = ResolveRegion(V.CellNames[i]);
        Cells[i].Mass = Cells[i].Turning = Cells[i].Reach = 0.0;
    }
    Readings.resize(V.Spans.CountSpans());
    for (std::size_t s = 0u; s < Readings.size(); ++s)
    {
        const std::size_t k = V.Spans.Sides[s], r = V.Spans.Ring[s];
        Axis3 a {}, b {};
        for (std::size_t i = 0u; i < k; ++i)
        {
            const Axis3 p = V.Spans.ReadCorner(r + i), q = V.Spans.ReadCorner(r + k + i);
            const double n = static_cast<double>(k);
            a = a + Axis3 { p.X / n, p.Y / n, p.Z / n };
            b = b + Axis3 { q.X / n, q.Y / n, q.Z / n };
        }
        const double l = Distance(b, a), v = V.Spans.Area[s] * l;
        const Duty   Purpose = static_cast<Duty>(V.Spans.Duty[s]);
        const double m = v * (Purpose == Duty::Spar || Purpose == Duty::Deck ? ShipTimber::PineDensity : ShipTimber::OakDensity);
        Readings[s] = { RoundToSingle((a + b) * 0.5), RoundToSingle(a), RoundToSingle(b), static_cast<double>(static_cast<float>(l)) };
        StructuralUnit& Cell = Cells[V.Spans.Cell[s]];
        Cell.Centre = Cell.Centre + Readings[s].Mid * m;
        Cell.Mass  += m;
        Cell.Volume += v;
        if (Purpose == Duty::Strake)
        {
            Axis3 N = Cross(b - a, V.Spans.ReadCorner(r + 3u) - V.Spans.ReadCorner(r + 2u));
            if (N.Y * a.Y < 0.0) N = N * -1.0;
            Cell.PanelNormal = Cell.PanelNormal + N;
        }
    }
    for (const FittingEntry& F : V.Fittings)
    {
        StructuralUnit& Cell = Cells[F.Cell];
        Cell.Centre  = Cell.Centre + F.Centre * F.Mass;
        Cell.Mass   += F.Mass;
        Cell.Volume += F.Mass / 2600.0;
    }
    for (StructuralUnit& Cell : Cells)
    {
        const double m = Cell.Mass != 0.0 ? Cell.Mass : 1.0;
        Cell.Mass      = std::max(1.0, Cell.Mass);
        Cell.Centre    = { Cell.Centre.X / m, Cell.Centre.Y / m, Cell.Centre.Z / m };
        Cell.PanelArea = Extent(Cell.PanelNormal);
        if (Cell.PanelArea > 0.0) Cell.PanelNormal = { Cell.PanelNormal.X / Cell.PanelArea, Cell.PanelNormal.Y / Cell.PanelArea, Cell.PanelNormal.Z / Cell.PanelArea };
    }
    for (std::size_t s = 0u; s < Readings.size(); ++s)
    {
        StructuralUnit& Cell = Cells[V.Spans.Cell[s]];
        const Axis3  o = Readings[s].Mid - Cell.Centre;
        const double Long = Readings[s].Long, m = V.Spans.Area[s] * Long * 700.0, d = Dot(o, o);
        Cell.Turning  += m * ((d * 2.0) / 3.0 + (Long * Long) / 12.0);
        Cell.Reach     = std::max(Cell.Reach, std::sqrt(d) + Long * 0.35);
        Cell.PanelRise = std::max(Cell.PanelRise, std::abs(o.Z) * 2.0 + 0.3);
    }
    for (const FittingEntry& F : V.Fittings)
    {
        Cells[F.Cell].Turning += F.Mass * F.Radius * F.Radius * 0.35;
        Cells[F.Cell].Reach    = std::max(Cells[F.Cell].Reach, 0.4);
    }
    for (StructuralUnit& Cell : Cells)
    {
        Cell.Turning = std::max(Cell.Turning, Cell.Mass * 0.05);
        Cell.Reach   = std::max(0.3, std::min(1.6, Cell.Reach));
    }
    return Cells;
}

// Slivers below a few parts in ten thousand of the ship ride on the neighbour they are most strongly fastened to.
void CondenseCells(const VesselPackage& V, const std::vector<StructuralUnit>& Cells, BondedStructure& Out)
{
    const uint32_t n = static_cast<uint32_t>(Cells.size());
    std::vector<std::vector<std::pair<uint32_t, double>>> Ties(n); // In order of first contact
    const auto Tie = [&](uint32_t a, uint32_t b, double w)
    {
        for (const auto& [p, q] : { std::pair { a, b }, std::pair { b, a } })
        {
            const uint32_t Far = q;
            auto Entry = std::find_if(Ties[p].begin(), Ties[p].end(), [&](const auto& T) { return T.first == Far; });
            if (Entry == Ties[p].end()) Ties[p].push_back({ q, w });
            else Entry->second += w;
        }
    };
    const TimberSpans& S = V.Spans;
    for (std::size_t s = 0u; s + 1u < S.CountSpans(); ++s)
    {
        if (S.Run[s] == S.Run[s + 1u] && S.Cell[s] != S.Cell[s + 1u]) Tie(S.Cell[s], S.Cell[s + 1u], std::min(S.Area[s], S.Area[s + 1u]));
    }
    for (const FasteningEntry& F : V.Fastenings) Tie(F.A, F.B, F.Area);

    std::vector<uint32_t> Link(n), Order(n);
    std::vector<double>   Load(n);
    std::iota(Link.begin(), Link.end(), 0u);
    std::iota(Order.begin(), Order.end(), 0u);
    double Whole = 0.0;
    for (uint32_t i = 0u; i < n; ++i)
    {
        Load[i] = Cells[i].Mass;
        Whole  += Cells[i].Mass;
    }
    const auto Resolve = [&](uint32_t i)
    {
        while (Link[i] != i) i = Link[i] = Link[Link[i]];
        return i;
    };
    const double Least = std::max(70.0, Whole * 3.2e-4);
    std::stable_sort(Order.begin(), Order.end(), [&](uint32_t a, uint32_t b) { return Cells[a].Mass < Cells[b].Mass; });
    for (const uint32_t i : Order)
    {
        const uint32_t r = Resolve(i);
        if (Load[r] >= Least) continue;
        int64_t Best = -1;
        double  w = 0.0;
        for (uint32_t k = 0u; k < n; ++k)
        {
            if (Resolve(k) != r) continue;
            for (const auto& [q, a] : Ties[k])
            {
                if (Resolve(q) == r || a <= w) continue;
                w    = a;
                Best = Resolve(q);
            }
            if (r == i) break;
        }
        if (Best < 0) continue;
        const uint32_t b = static_cast<uint32_t>(Best), Keep = Load[b] >= Load[r] ? b : r, Drop = Load[b] >= Load[r] ? r : b;
        Link[Drop]  = Keep;
        Load[Keep] += Load[Drop];
    }

    // Rebuild every lane for the condensed units
    std::unordered_map<uint32_t, uint32_t> Slot;
    Out.UnitOfCell.resize(n);
    for (uint32_t i = 0u; i < n; ++i) Out.UnitOfCell[i] = Slot.try_emplace(Resolve(i), static_cast<uint32_t>(Slot.size())).first->second;
    Out.Units.resize(Slot.size());
    std::vector<double> Heaviest(Slot.size(), 0.0);
    for (StructuralUnit& U : Out.Units) U.Mass = U.Turning = U.Reach = 0.0;
    for (uint32_t i = 0u; i < n; ++i)
    {
        const StructuralUnit& Cell = Cells[i];
        StructuralUnit&       U    = Out.Units[Out.UnitOfCell[i]];
        U.Mass       += Cell.Mass;
        U.Volume     += Cell.Volume;
        U.Centre      = U.Centre + Cell.Centre * Cell.Mass;
        U.PanelNormal = U.PanelNormal + Cell.PanelNormal * Cell.PanelArea;
        U.PanelRise   = std::max(U.PanelRise, Cell.PanelRise);
        if (Cell.Mass <= Heaviest[Out.UnitOfCell[i]]) continue;
        Heaviest[Out.UnitOfCell[i]] = Cell.Mass;
        U.Region = Cell.Region;
        U.Name   = Cell.Name;
    }
    for (StructuralUnit& U : Out.Units)
    {
        U.Centre    = { U.Centre.X / U.Mass, U.Centre.Y / U.Mass, U.Centre.Z / U.Mass };
        U.PanelArea = Extent(U.PanelNormal);
        if (U.PanelArea > 0.0) U.PanelNormal = { U.PanelNormal.X / U.PanelArea, U.PanelNormal.Y / U.PanelArea, U.PanelNormal.Z / U.PanelArea };
    }
    for (uint32_t i = 0u; i < n; ++i)
    {
        StructuralUnit& U = Out.Units[Out.UnitOfCell[i]];
        const double    d = Distance(Cells[i].Centre, U.Centre);
        U.Turning += Cells[i].Turning + Cells[i].Mass * d * d;
        U.Reach    = std::max(U.Reach, Cells[i].Reach + d * 0.5);
    }
    for (StructuralUnit& U : Out.Units)
    {
        U.Reach   = std::min(1.7, U.Reach);
        U.Turning = std::max(U.Turning, U.Mass * 0.11);
    }
}

// Joints exist wherever a timber runs from one unit into the next. Their stiffness is the measured section, not a guess.
void MeasureJoints(const VesselPackage& V, const std::vector<SpanReading>& Readings, BondedStructure& Out)
{
    const TimberSpans& S = V.Spans;
    std::vector<RawJoint> Raws;
    std::unordered_map<uint64_t, std::size_t> Slots;
    const auto Seek = [&](uint32_t a, uint32_t b) -> RawJoint&
    {
        const uint32_t Low = std::min(a, b), High = std::max(a, b);
        const auto [Entry, Inserted] = Slots.try_emplace((static_cast<uint64_t>(Low) << 32u) | High, Raws.size());
        if (Inserted) Raws.push_back({ .A = Low, .B = High });
        return Raws[Entry->second];
    };
    for (std::size_t s = 0u; s + 1u < S.CountSpans(); ++s)
    {
        const uint32_t Here = Out.UnitOfCell[S.Cell[s]], Next = Out.UnitOfCell[S.Cell[s + 1u]];
        if (S.Run[s] != S.Run[s + 1u] || Here == Next) continue;
        RawJoint&    r = Seek(Here, Next);
        const double a = std::min(S.Area[s], S.Area[s + 1u]), f = r.A == Here ? 1.0 : -1.0, l = Readings[s].Long != 0.0 ? Readings[s].Long : 1.0;
        const Axis3  Along = Readings[s].Tail - Readings[s].Head;
        r.Area += a;
        r.P     = r.P + Readings[s].Tail * a;
        r.N     = r.N + Axis3 { (f * a * Along.X) / l, (f * a * Along.Y) / l, (f * a * Along.Z) / l };
        r.Fibres.push_back({ Readings[s].Tail, a });
        r.Crossing.push_back(static_cast<uint32_t>(s));
        if (static_cast<Duty>(S.Duty[s]) == Duty::Spar) r.Spar += a;
    }
    for (const FasteningEntry& F : V.Fastenings)
    {
        const uint32_t Fa = Out.UnitOfCell[F.A], Fb = Out.UnitOfCell[F.B];
        if (Fa == Fb) continue;
        RawJoint&    r = Seek(Fa, Fb);
        const double f = r.A == Fa ? 1.0 : -1.0, q = std::sqrt(F.Area) * 0.9;
        const Axis3  d = Unit(Out.Units[Fb].Centre - Out.Units[Fa].Centre);
        r.Area += F.Area;
        r.Bolt += F.Area;
        r.P     = r.P + F.Place * F.Area;
        r.N     = r.N + Axis3 { f * F.Area * d.X, f * F.Area * d.Y, f * F.Area * d.Z };
        for (const double u : { -q, q }) r.Fibres.push_back({ { F.Place.X, F.Place.Y + u, F.Place.Z + u * 0.4 }, F.Area / 2.0 });
    }

    SeededStream R(V.Spec.Seed * 97 + 5);
    for (RawJoint& r : Raws)
    {
        if (r.Area <= 1.0e-5) continue;
        StructuralJoint J {};
        J.A      = r.A;
        J.B      = r.B;
        J.Place  = { r.P.X / r.Area, r.P.Y / r.Area, r.P.Z / r.Area };
        J.Normal = Unit(r.N, { 1.0, 0.0, 0.0 });
        double I = 0.0, D = 0.05;
        for (const Fibre& F : r.Fibres)
        {
            const Axis3  d = F.Place - J.Place;
            const double h = Dot(d, J.Normal), q = std::max(0.0, Dot(d, d) - h * h);
            I += F.Area * (q / 2.0 + F.Area / 11.0);
            D  = std::max(D, std::sqrt(q) * 0.8 + std::sqrt(F.Area) * 0.5);
        }
        // Ceiling planking, riders and doubled futtocks are not modelled, but they carry load: girth joints of the hull get them as section
        const StructuralUnit &Ua = Out.Units[r.A], &Ub = Out.Units[r.B];
        const bool   Skin = Ua.Region <= StructuralRegion::Keel && Ub.Region <= StructuralRegion::Keel, Girthwise = std::abs(J.Normal.X) < 0.7;
        const double Ka = Skin ? (Girthwise ? 1.9 : 1.3) : 1.0, Ki = Skin ? (Girthwise ? 3.4 : 1.4) : 1.0;
        J.Area   = r.Area * Ka;
        J.Bend   = I * Ki;
        J.Depth  = D * (Skin && Girthwise ? 1.12 : 1.0);
        J.Long   = std::max(0.55, std::abs(Dot(Ub.Centre - Ua.Centre, J.Normal)));
        J.Bolted = r.Bolt > r.Area * 0.5;
        const double Draw = std::pow(-std::log(1.0 - 0.998 * R.NextUnit() - 0.001), 1.0 / ShipTimber::Weibull) / 0.932;
        // Futtocks are lapped and doubled, planks are butted
        J.Strength = std::max(0.45, std::min(1.5, Draw)) * (r.Spar > r.Area * 0.5 ? ShipTimber::SparEfficiency : J.Bolted ? 0.5 : Skin && Girthwise ? ShipTimber::RibEfficiency : ShipTimber::HullEfficiency);
        J.Crossing = std::move(r.Crossing);
        Out.Joints.push_back(std::move(J));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       HYDROSTATICS
//------------------------------------------------------------------------------------------------------------------------

// Ballast closes the gap between structure and displacement and is stowed so that she floats level on her marks.
void StowBallast(BondedStructure& Out)
{
    double Lift = 0.0, MomentX = 0.0, W = 0.0, Wx = 0.0;
    std::vector<uint32_t> Keel;
    for (uint32_t i = 0u; i < Out.Units.size(); ++i)
    {
        const StructuralUnit& U = Out.Units[i];
        W  += U.Mass;
        Wx += U.Mass * U.Centre.X;
        if (U.Region == StructuralRegion::Keel && std::abs(U.Centre.X) < Out.Length * 0.36) Keel.push_back(i);
        if (U.PanelArea <= 0.0) continue;
        const double f = -(SeaDensity * Gravity * PressureHead(-U.Centre.Z, U.PanelRise)) * U.PanelArea * U.PanelNormal.Z;
        Lift    += f;
        MomentX += f * U.Centre.X;
    }
    Out.Displacement = Lift / Gravity;
    Out.Ballast      = Out.Displacement - W;
    if (Out.Ballast <= 0.0)
    {
        const double k = (Out.Displacement * 0.97) / W;
        for (StructuralUnit& U : Out.Units)
        {
            U.Mass    *= k;
            U.Turning *= k;
        }
        Out.Ballast = Out.Displacement * 0.03;
        return;
    }
    const double Goal = (MomentX / Gravity - Wx) / Out.Ballast, Count = static_cast<double>(Keel.size());
    double Mean = 0.0, Variance = 0.0, Total = 0.0;
    for (const uint32_t i : Keel) Mean += Out.Units[i].Centre.X;
    Mean /= Count;
    for (const uint32_t i : Keel) Variance += (Out.Units[i].Centre.X - Mean) * (Out.Units[i].Centre.X - Mean);
    Variance /= Count;
    const double Tilt = (Goal - Mean) / Variance;
    std::vector<double> Share;
    for (const uint32_t i : Keel)
    {
        Share.push_back(std::max(0.05, 1.0 + Tilt * (Out.Units[i].Centre.X - Mean)));
        Total += Share.back();
    }
    for (std::size_t k = 0u; k < Keel.size(); ++k)
    {
        const double m = (Out.Ballast * Share[k]) / Total;
        Out.Units[Keel[k]].Mass    += m;
        Out.Units[Keel[k]].Turning += m * 0.4;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       BREAK SITES
//------------------------------------------------------------------------------------------------------------------------

// Sections where a break location is known in advance, with area and bending capacity.
void DesignateSites(const VesselPackage& V, BondedStructure& Out)
{
    const VesselSpecification& S = V.Spec;
    std::vector<std::pair<int, std::vector<uint32_t>>> Bins; // In order of first contact
    const auto Hull = [&](uint32_t i) { return Out.Units[i].Region <= StructuralRegion::Deck; };
    for (uint32_t b = 0u; b < Out.Joints.size(); ++b)
    {
        const StructuralJoint& J = Out.Joints[b];
        if (!Hull(J.A) || !Hull(J.B) || std::abs(J.Normal.X) <= 0.75) continue;
        const int p = static_cast<int>(RoundHalfUp(J.Place.X / 1.65));
        auto Entry = std::find_if(Bins.begin(), Bins.end(), [&](const auto& B) { return B.first == p; });
        if (Entry == Bins.end()) Bins.push_back({ p, { b } });
        else Entry->second.push_back(b);
    }
    const auto MeasureSection = [&](const std::vector<uint32_t>& List)
    {
        double A = 0.0, Az = 0.0, I = 0.0, c = 0.1;
        for (const uint32_t b : List)
        {
            A  += Out.Joints[b].Area;
            Az += Out.Joints[b].Area * Out.Joints[b].Place.Z;
        }
        for (const uint32_t b : List)
        {
            const double d = Out.Joints[b].Place.Z - Az / A;
            I += Out.Joints[b].Area * d * d + Out.Joints[b].Bend;
            c  = std::max(c, std::abs(d));
        }
        return std::pair { A, ((ShipTimber::Tension * ShipTimber::HullEfficiency * I) / c) / 1000.0 };
    };
    for (const auto& [Label, t] : { std::pair { "Main hatch", 0.62 }, std::pair { "Quarterdeck step", std::max(0.24, S.QuarterReach) }, std::pair { "Foremast step", 0.79 } })
    {
        const double x = (t - 0.5) * S.Length;
        std::vector<const std::pair<int, std::vector<uint32_t>>*> Near;
        for (const auto& Bin : Bins)
        {
            if (Bin.second.size() > 8u) Near.push_back(&Bin);
        }
        std::stable_sort(Near.begin(), Near.end(), [&](const auto* A, const auto* B) { return std::abs(A->first * 1.65 - x) < std::abs(B->first * 1.65 - x); });
        if (Near.size() > 2u) Near.resize(2u);
        const BreakSite* Weakest = nullptr;
        BreakSite Candidate {};
        for (const auto* Bin : Near)
        {
            const auto [Area, Capacity] = MeasureSection(Bin->second);
            if (Weakest && Capacity >= Candidate.Capacity) continue;
            Candidate = { Label, BreakSite::SiteCategory::Hull, Bin->first * 1.65, Bin->second, Area, Capacity };
            Weakest   = &Candidate;
        }
        if (Weakest) Out.Sites.push_back(Candidate);
    }
    const auto SparCapacity = [&](uint32_t b) { return ((ShipTimber::Tension * ShipTimber::SparEfficiency * Out.Joints[b].Bend) / Out.Joints[b].Depth) / 1000.0; };
    const std::size_t MastCount = V.Masts.size();
    const std::array<const char*, 4u> Names = MastCount == 1u ? std::array<const char*, 4u> { "Mast", "", "", "" } : std::array<const char*, 4u> { "Foremast", "Mainmast", "Mizzen", "Bonaventure" };
    for (std::size_t i = 0u; i < MastCount; ++i)
    {
        const MastReading& M = V.Masts[i];
        const std::string  Prefix = "M|" + std::to_string(i) + "|";
        for (const auto& [Tag, h] : { std::pair { "", 1.6 }, std::pair { " topmast", M.TopAt + M.Height * 0.1 } })
        {
            int64_t Best = -1;
            double  d0 = 1.0e9;
            for (uint32_t b = 0u; b < Out.Joints.size(); ++b)
            {
                const StructuralJoint& J = Out.Joints[b];
                if (Out.Units[J.A].Region != StructuralRegion::Mast || Out.Units[J.B].Region != StructuralRegion::Mast || !Out.Units[J.A].Name.starts_with(Prefix)) continue;
                const double d = std::abs(J.Place.Z - M.Foot.Z - h);
                if (d >= d0) continue;
                d0   = d;
                Best = b;
            }
            if (Best >= 0) Out.Sites.push_back({ std::string(Names[std::min<std::size_t>(i, 3u)]) + Tag, BreakSite::SiteCategory::Mast, M.Foot.X, { static_cast<uint32_t>(Best) }, Out.Joints[static_cast<std::size_t>(Best)].Area, SparCapacity(static_cast<uint32_t>(Best)) });
        }
    }
    std::vector<uint32_t> Sprit;
    for (uint32_t b = 0u; b < Out.Joints.size(); ++b)
    {
        if (Out.Units[Out.Joints[b].A].Region == StructuralRegion::Bowsprit && Out.Units[Out.Joints[b].B].Region == StructuralRegion::Bowsprit) Sprit.push_back(b);
    }
    std::stable_sort(Sprit.begin(), Sprit.end(), [&](uint32_t a, uint32_t b) { return Out.Joints[a].Place.X < Out.Joints[b].Place.X; });
    if (Sprit.size() > 1u) Out.Sites.push_back({ "Bowsprit", BreakSite::SiteCategory::Bowsprit, Out.Joints[Sprit[1]].Place.X, { Sprit[1] }, Out.Joints[Sprit[1]].Area, SparCapacity(Sprit[1]) });
}

// Taut rigging and the canvas that drives it, for solvers that load the masts.
void GatherRigging(const VesselPackage& V, BondedStructure& Out)
{
    for (uint32_t i = 0u; i < V.Strands.size(); ++i)
    {
        const StrandEntry& s = V.Strands[i];
        const bool Taut = s.Category == StrandCategory::Shroud || s.Category == StrandCategory::Stay || (s.Category == StrandCategory::Running && s.Radius > 0.012);
        const uint32_t A = Out.UnitOfCell[s.CellA], B = Out.UnitOfCell[s.CellB];
        if (Taut && A != B) Out.Cables.push_back({ A, B, s.A, s.B, Distance(s.A, s.B) * (1.0 + s.Slack * 0.4), π * s.Radius * s.Radius * 0.82, i });
    }
    for (const SailEntry& q : V.Sails)
    {
        if (q.Category == SailCategory::Ensign) continue;
        CanvasLoad Load { (Distance(q.Corners[0], q.Corners[1]) + Distance(q.Corners[3], q.Corners[2])) / 2.0 * Distance(q.Corners[0], q.Corners[3]) * 0.9, {} };
        std::vector<uint32_t> Cells = q.HeadCells;
        Cells.insert(Cells.end(), { q.Cells[2], q.Cells[3] });
        for (const uint32_t Cell : Cells)
        {
            const uint32_t u = Out.UnitOfCell[Cell];
            if (std::find(Load.Units.begin(), Load.Units.end(), u) == Load.Units.end()) Load.Units.push_back(u);
        }
        Out.Canvas.push_back(std::move(Load));
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

BondedStructure MeasureVessel(const VesselPackage& Vessel)
{
    BondedStructure Out {};
    Out.Length    = Vessel.Spec.Length;
    Out.Breadth   = Vessel.Spec.Breadth;
    Out.Draft     = Vessel.Spec.Draft;
    Out.Freeboard = Vessel.Spec.Freeboard;
    std::vector<SpanReading> Readings;
    const std::vector<StructuralUnit> Cells = MeasureCells(Vessel, Readings);
    CondenseCells(Vessel, Cells, Out);
    MeasureJoints(Vessel, Readings, Out);
    StowBallast(Out);
    DesignateSites(Vessel, Out);
    GatherRigging(Vessel, Out);
    return Out;
}

std::vector<std::vector<Axis3>> GatherUnitPoints(const VesselPackage& Vessel, const BondedStructure& Structure)
{
    std::vector<std::vector<Axis3>> Out(Structure.Units.size());
    for (std::size_t s = 0u; s < Vessel.Spans.CountSpans(); ++s)
    {
        std::vector<Axis3>& Points = Out[Structure.UnitOfCell[Vessel.Spans.Cell[s]]];
        for (std::size_t i = 0u; i < 2u * Vessel.Spans.Sides[s]; ++i) Points.push_back(Vessel.Spans.ReadCorner(Vessel.Spans.Ring[s] + i));
    }
    return Out;
}

} // namespace Frontier::SimulationSpace::StructuralSpace
