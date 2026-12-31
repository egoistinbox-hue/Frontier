/*============================================================================================================================================
                                                        BONDEDSTRUCTURESOLVER.CPP
============================================================================================================================================*/
// 🧩 Explicit joint integration, external loads, failure and the recording that turns one event into baked destruction

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/BondedStructureSolver.h"

#include <numeric>
#include <unordered_map>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;

namespace
{

constexpr double DampingShare = 0.055; // [-] - Share of critical in every joint; caulked, treenailed hulls are lossy
constexpr uint32_t WholeIsland = 70u;  // [cnt] - Islands larger than this still behave as a vessel with an inside

} // namespace

BondedStructureSolver::BondedStructureSolver(const BondedStructure& Structure, const StructuralEvent& Scenario)
    : M(Structure), Event(Scenario), Active(Scenario), Random(static_cast<uint32_t>(Scenario.Seed))
{
    const std::size_t n = M.Units.size();
    Units.resize(n);
    Joints.resize(M.Joints.size());
    Holed.assign(n, 0.0);
    Peak.assign(n, 0.0f);
    Island.assign(n, 0u);
    IslandSize.assign(n, static_cast<uint32_t>(n));
    Compartment.assign(n, 0u);
    RopeIntact.assign(M.Cables.size(), 1u);
    for (std::size_t i = 0u; i < n; ++i) Units[i].X = M.Units[i].Centre;

    // ① Joint stiffness from measured sections, then the stable step from the stiffest unit. No mass scaling, no softened modulus
    std::vector<double> Push(n, 0.0), Spin(n, 0.0);
    for (std::size_t k = 0u; k < Joints.size(); ++k)
    {
        const StructuralJoint& J = M.Joints[k];
        const StructuralUnit  &Ua = M.Units[J.A], &Ub = M.Units[J.B];
        const double Soft = J.Bolted ? 0.3 : 1.0, l = J.Long;
        JointLane& L = Joints[k];
        L.A        = J.A;
        L.B        = J.B;
        L.Ra       = J.Place - Ua.Centre;
        L.Rb       = J.Place - Ub.Centre;
        L.Normal   = J.Normal;
        L.Kn       = (ShipTimber::Young * Soft * J.Area) / l;
        L.Ks       = (ShipTimber::Shear * Soft * 0.85 * J.Area) / l;
        L.Kb       = (ShipTimber::Young * Soft * J.Bend) / l;
        L.Kt       = (ShipTimber::Shear * Soft * 2.0 * J.Bend) / l;
        L.Area     = J.Area;
        L.Bend     = J.Bend;
        L.Depth    = J.Depth;
        L.Strength = J.Strength * std::max(0.04, Event.Condition);
        const double r = (Ua.Mass * Ub.Mass) / (Ua.Mass + Ub.Mass), j = (Ua.Turning * Ub.Turning) / (Ua.Turning + Ub.Turning);
        L.Cn = 2.0 * DampingShare * std::sqrt(L.Kn * r);
        L.Cb = 2.0 * DampingShare * std::sqrt(L.Kb * j);
        // Row sums of the mass-normalised stiffness bound the highest frequency (Gershgorin), cross terms from the joint arms included
        const double K = L.Kn, B = std::max(L.Kb, L.Kt), la = Extent(L.Ra), lc = Extent(L.Rb), ma = std::sqrt(Ua.Mass), mc = std::sqrt(Ub.Mass), ja = std::sqrt(Ua.Turning), jc = std::sqrt(Ub.Turning), Row = 1.0 / ma + 1.0 / mc + la / ja + lc / jc;
        Push[J.A] += (K / ma) * Row;
        Push[J.B] += (K / mc) * Row;
        Spin[J.A] += (K * la) / ja * Row + (B / ja) * (1.0 / ja + 1.0 / jc);
        Spin[J.B] += (K * lc) / jc * Row + (B / jc) * (1.0 / ja + 1.0 / jc);
    }
    double Most = 1.0;
    for (std::size_t i = 0u; i < n; ++i) Most = std::max({ Most, Push[i], Spin[i] });
    const double Default = Event.Category == StructuralEventCategory::Magazine ? 0.45 : Event.Category == StructuralEventCategory::Reef || Event.Category == StructuralEventCategory::BackBreaker ? 0.7 : 1.0;
    Step = (Event.Fineness.value_or(Default) * 1.25 * (std::sqrt(1.0 + DampingShare * DampingShare) - DampingShare) * 2.0) / std::sqrt(Most);

    // ② Compartment volumes against height, from the hull skin itself
    const double Tall = M.Draft + M.Freeboard + 0.8;
    for (std::size_t i = 0u; i < n; ++i)
    {
        const StructuralUnit& U = M.Units[i];
        Compartment[i] = static_cast<uint32_t>(Clamp(std::floor((U.Centre.X / M.Length + 0.5) * static_cast<double>(Compartments)), 0.0, static_cast<double>(Compartments) - 1.0));
        if (U.PanelArea <= 0.0) continue;
        for (std::size_t r = 0u; r < Levels; ++r)
        {
            const double h = (static_cast<double>(r + 1u) / static_cast<double>(Levels)) * Tall, Cover = Clamp((h - (U.Centre.Z + M.Draft - U.PanelRise / 2.0)) / U.PanelRise, 0.0, 1.0);
            Capacity[Compartment[i]][r] += std::abs(U.Centre.Y) * U.PanelArea * std::abs(U.PanelNormal.Y) * Cover * 0.86;
        }
    }
    Prepare();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         EVENTS
//------------------------------------------------------------------------------------------------------------------------

void BondedStructureSolver::Prepare()
{
    if (Event.Category == StructuralEventCategory::Broadside)
    {
        const int Guns = static_cast<int>(RoundHalfUp(8.0 + 20.0 * Event.Severity));
        for (int i = 0; i < Guns; ++i)
        {
            IncomingShot Ball {};
            Ball.Time = 0.25 + i * 0.085 + Random.NextDouble() * 0.05;
            Ball.X    = (Random.NextDouble() - 0.5) * M.Length * 0.8;
            Ball.Z    = Random.NextDouble() < 0.24 ? M.Freeboard + 2.0 + Random.NextDouble() * M.Length * 0.34 : -0.5 + Random.NextDouble() * (M.Freeboard + 1.6);
            Balls.push_back(Ball);
        }
    }
    // Dynamic relaxation: weight and buoyancy settle into the joints before anything happens
    const int Settle = static_cast<int>(RoundHalfUp(0.9 / Step));
    Active.Category = StructuralEventCategory::Squall;
    Active.Severity = -1.0;
    for (int i = 0; i < Settle; ++i)
    {
        Gain = std::min(1.0, (i / static_cast<double>(Settle)) * 1.7);
        Integrate(true, false);
    }
    Worst = 0.0;
    for (int i = 0; i < 60; ++i) Integrate(true, false);
    RestUse = Worst;
    Active  = Event;
    Gain    = 1.0;
    for (UnitLane& U : Units) U.V = U.W = {};
    for (JointLane& L : Joints) L.Slip = L.Spin = {};
    Time  = 0.0;
    Steps = 0u;
    E     = {};
    std::fill(Peak.begin(), Peak.end(), 0.0f);
    Worst = 0.0;
    if (Event.Category == StructuralEventCategory::Reef)
    {
        for (UnitLane& U : Units) U.V.X = 2.6 + 4.2 * Event.Severity;
    }
    MeasureEnergy();
    StartEnergy = E.Kinetic + E.Strain + E.Potential;
}

double BondedStructureSolver::SurfaceHeight(double x, double y) const noexcept
{
    if (Active.Category == StructuralEventCategory::BackBreaker)
    {
        const double Fall = 1.6 + 5.2 * Active.Severity, u = Clamp((Time - 0.25) / 1.1, 0.0, 1.0);
        return -Fall * u * u * (3.0 - 2.0 * u);
    }
    return Active.Severity < 0.0 ? 0.0 : 0.35 * std::sin(0.19 * x + 0.11 * y - 1.3 * Time) * Clamp(Time, 0.0, 1.0);
}

// Round shot against oak: Poncelet resistance m·v·dv/dx = −A(a + b·v²), integrated in closed form through the side.
void BondedStructureSolver::FireShot(const IncomingShot& Ball)
{
    constexpr double Mass = 11.0, Radius = 0.069, A = π * Radius * Radius, a = 2.2e7, b = 390.0;
    double Speed = 385.0 + Random.NextDouble() * 40.0;
    std::vector<std::pair<double, uint32_t>> Hits;
    for (uint32_t i = 0u; i < Units.size(); ++i)
    {
        const StructuralRegion Region = M.Units[i].Region;
        if (Region > StructuralRegion::Bowsprit) continue;
        const double Wide = Region == StructuralRegion::Mast ? 0.42 : std::min(0.95, M.Units[i].Reach * 0.8), High = Region == StructuralRegion::Mast ? 1.0 : Region == StructuralRegion::Deck ? 0.16 : Wide;
        if (std::abs(Units[i].X.X - Ball.X) < Wide && std::abs(Units[i].X.Z - Ball.Z) < High) Hits.push_back({ Units[i].X.Y, i });
    }
    std::stable_sort(Hits.begin(), Hits.end(), [](const auto& P, const auto& Q) { return P.first < Q.first; });
    double Last = -1.0e9;
    for (const auto& [y, c] : Hits)
    {
        if (y - Last < 0.5 || Speed < 40.0) continue;
        Last = y;
        const StructuralUnit& U = M.Units[c];
        const bool   Spar  = U.Region == StructuralRegion::Mast || U.Region == StructuralRegion::Yard;
        const double Thick = Spar ? 0.62 : U.Region == StructuralRegion::Skin ? 0.34 : 0.22, v2 = (Speed * Speed + a / b) * std::exp((-2.0 * b * A * Thick) / Mass) - a / b, Out = v2 > 0.0 ? std::sqrt(v2) : 0.0;
        const double Lost  = 0.5 * Mass * (Speed * Speed - Out * Out), Kick = (Mass * (Speed - Out)) / U.Mass, Given = U.Mass * Kick * (Units[c].V.Y + Kick / 2.0);
        Units[c].V.Y += Kick;
        E.External   += Lost;
        E.Break      += Lost - Given;
        Holed[c]     += π * std::pow(Radius * (1.5 + Lost / 4.0e5), 2.0);
        Baked.Shots.push_back({ Time, c, { Ball.X, y, Ball.Z }, { 0.0, 1.0, 0.0 }, Speed, Out, Lost });
        // The hole removes section from every joint of the struck unit
        const double Cut = Spar ? 0.42 : 0.8 - 0.1 * std::min(3.0, Lost / 3.0e5);
        for (JointLane& L : Joints)
        {
            if (!L.Alive || (L.A != c && L.B != c)) continue;
            E.Break += (1.0 - Cut) * L.Held;
            L.Area  *= Cut;
            L.Bend  *= Cut * Cut;
            L.Kn    *= Cut;
            L.Ks    *= Cut;
            L.Kb    *= Cut * Cut;
            L.Kt    *= Cut * Cut;
        }
        Speed = Out;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     EXTERNAL LOADS
//------------------------------------------------------------------------------------------------------------------------

// Water, wind, blast, rock and contact change slowly beside the stress waves, so they refresh once a millisecond.
void BondedStructureSolver::ApplyLoads(double Span)
{
    const bool  Ledge = Active.Category == StructuralEventCategory::BackBreaker && Gain == 1.0, Rock = Active.Category == StructuralEventCategory::Reef || Ledge;
    const Axis3 Crag { Ledge ? -M.Length * 0.03 : M.Length * 0.41 + 3.4, 0.5, Ledge ? -M.Draft - 3.35 : -M.Draft * 0.72 - 1.4 };
    const std::array<double, Compartments> Water = SettleFloodwater();
    if (Active.Category == StructuralEventCategory::Magazine && Time > 0.3 && BlastTime == 0.0) BlastTime = Time;
    const double Charge = 60.0 + 1100.0 * std::pow(std::max(0.0, Active.Severity), 1.6), Cube = std::cbrt(Charge * 0.45);
    const Axis3  Hold { -M.Length * 0.12, 0.0, -M.Draft * 0.35 };
    for (uint32_t i = 0u; i < Units.size(); ++i)
    {
        UnitLane&             L = Units[i];
        const StructuralUnit& U = M.Units[i];
        L.G = L.H = {};
        const bool   Large = IslandSize[i] > WholeIsland;
        const double Sea = SurfaceHeight(L.X.X, L.X.Y), z = L.X.Z, a = U.PanelArea;
        if (a > 0.0 && Large) // Skin panel: outside head pushes in, flood water pushes out
        {
            const Axis3  N = TurnVector(L.Q, U.PanelNormal);
            const double Out = PressureHead(Sea - z, U.PanelRise), In = PressureHead(Water[Compartment[i]] - z, U.PanelRise), vn = Dot(L.V, N), Wet = Clamp((Sea - z) / U.PanelRise + 0.5, 0.0, 1.0);
            const double p = SeaDensity * Gravity * (Out - std::min(In, Out + 2.0)) + Wet * SeaDensity * (0.6 * std::abs(vn) + 0.8) * vn;
            L.G = Offset(L.G, N, -p * a);
            if (Out > 0.02 && Holed[i] > 0.0 && Out > In) Flooded[Compartment[i]] += 0.6 * std::min(Holed[i], a) * std::sqrt(2.0 * Gravity * (Out - In)) * Span * Gain;
            if (Wet > 0.0) L.G.X -= Wet * SeaDensity * 0.004 * a * std::abs(L.V.X) * L.V.X;
        }
        else if (!Large) // Loose timber: Archimedes on its own volume plus quadratic drag
        {
            const double h = std::max(0.3, U.Reach), Wet = Clamp((Sea - z) / (2.0 * h) + 0.5, 0.0, 1.0), k = 0.5 * (Wet * SeaDensity + 1.2) * 1.1 * std::max(0.1, a > 0.0 ? a : std::pow(U.Volume, 0.667) * 2.0) * Extent(L.V), d = std::min(k, (0.3 * U.Mass) / Span);
            L.G   = Offset(L.G, L.V, -d);
            L.G.Z += SeaDensity * Gravity * U.Volume * Wet;
            L.H   = Offset(L.H, L.W, -(Wet * U.Turning * 2.0));
        }
        if (Rock && U.Region <= StructuralRegion::Deck)
        {
            const Axis3  o { L.X.X - Crag.X, Ledge ? 0.0 : L.X.Y - Crag.Y, L.X.Z - Crag.Z };
            const double d = Extent(o), p = 2.5 + 0.5 - d;
            if (p > 0.0)
            {
                const Axis3  n { o.X / d, o.Y / d, o.Z / d };
                const double vn = Dot(L.V, n), N = std::max(0.0, std::min(5.0e7, 2.4e4 * U.Mass) * p - 60.0 * U.Mass * vn);
                const Axis3  Slide = Offset(L.V, n, -vn);
                L.G = Offset(Offset(L.G, n, N), Slide, -(0.45 * N) / (Extent(Slide) + 0.05));
                if (p > 0.45) Holed[i] = std::max(Holed[i], 0.25);
            }
        }
        if (BlastTime > 0.0) // Sadovsky overpressure with an exponential tail, then the trapped gas venting through the wreck
        {
            const Axis3  o = L.X - Hold;
            const double t = Time - BlastTime, R = std::max(1.2, Extent(o)), Z = R / Cube, Arrive = R / 900.0, Crest = (0.085 / Z + 0.3 / (Z * Z) + 0.8 / (Z * Z * Z)) * 1.0e6, Stay = 1.5e-3 * std::pow(Charge * 0.45, 1.0 / 6.0) * std::sqrt(R), u = (t - Arrive) / Stay;
            const double Gas = t > Arrive ? 3.2e5 * std::max(0.0, Active.Severity) * std::exp(-t / 0.05) * std::exp(-R / (M.Length * 0.2)) : 0.0, p = (u > 0.0 && u < 1.0 ? std::min(Crest, 9.0e6) * (1.0 - u) * std::exp(-1.4 * u) : 0.0) + Gas;
            if (p > 100.0)
            {
                const double k = (p * std::max(0.12, a > 0.0 ? a : std::pow(U.Volume, 0.667)) * std::exp(-R / 16.0) * 0.55) / R;
                L.G = L.G + Axis3 { k * o.X, k * o.Y, k * std::max(o.Z, 0.25 * R) };
            }
        }
    }
    // Canvas drives its spars
    const double Wind = Active.Severity < 0.0 ? 0.0 : Active.Category == StructuralEventCategory::Squall ? 11.0 + (24.0 + 34.0 * Active.Severity) * Clamp((Time - 0.4) / 1.4, 0.0, 1.0) * (1.0 + 0.16 * std::sin(Time * 5.3)) : 9.0, q = 0.5 * 1.225 * 1.25 * Wind * Wind;
    for (const CanvasLoad& C : M.Canvas)
    {
        const double Share = (q * std::min(C.Area, 420.0)) / static_cast<double>(C.Units.size());
        for (const uint32_t c : C.Units)
        {
            if (q <= 0.0 || IslandSize[c] <= WholeIsland) continue;
            Units[c].G.X += Share * 0.74;
            Units[c].G.Y += Share * 0.62;
        }
    }
    if (Rock || !Baked.BreakJoint.empty()) ApplyContact();
}

// Water level inside every compartment, with slow equalisation through the bulkheads.
std::array<double, BondedStructureSolver::Compartments> BondedStructureSolver::SettleFloodwater()
{
    std::array<double, Compartments> Out {}, Low {};
    Low.fill(1.0e9);
    const double Tall = M.Draft + M.Freeboard + 0.8;
    for (std::size_t i = 0u; i < Units.size(); ++i)
    {
        if (M.Units[i].PanelArea > 0.0 && IslandSize[i] > WholeIsland) Low[Compartment[i]] = std::min(Low[Compartment[i]], Units[i].X.Z - M.Units[i].PanelRise / 2.0);
    }
    for (std::size_t c = 0u; c < Compartments; ++c)
    {
        const auto&  Rows = Capacity[c];
        const double V = Flooded[c] = std::min(Flooded[c], Rows[Levels - 1u]);
        std::size_t  r = 0u;
        while (r < Levels - 1u && Rows[r] < V) ++r;
        const double a = r ? Rows[r - 1u] : 0.0;
        Out[c] = V < 0.02 ? -1.0e6 : Low[c] + ((static_cast<double>(r) + (V - a) / std::max(1.0e-6, Rows[r] - a)) / static_cast<double>(Levels)) * Tall;
    }
    for (std::size_t c = 0u; c + 1u < Compartments; ++c)
    {
        const double Ca = Capacity[c][Levels - 1u], Cb = Capacity[c + 1u][Levels - 1u], d = (Flooded[c] / (Ca != 0.0 ? Ca : 1.0) - Flooded[c + 1u] / (Cb != 0.0 ? Cb : 1.0)) * 0.0006 * std::min(Ca, Cb);
        Flooded[c]      -= d;
        Flooded[c + 1u] += d;
    }
    return Out;
}

// Penalty contact between units of different islands, over a pair list rebuilt from a uniform lattice.
void BondedStructureSolver::ApplyContact()
{
    for (const ContactPair& Pair : Pairs)
    {
        UnitLane    &A = Units[Pair.A], &B = Units[Pair.B];
        const Axis3  o = B.X - A.X;
        const double d = Extent(o);
        if (d >= Pair.Rest || d < 1.0e-4) continue;
        const double Ma = M.Units[Pair.A].Mass, Mb = M.Units[Pair.B].Mass, r = (Ma * Mb) / (Ma + Mb), k = std::min(4.0e6, 9.0e3 * r), vn = Dot(B.V - A.V, o) / d, N = std::max(0.0, k * (Pair.Rest - d) - 0.5 * std::sqrt(k * r) * vn) / d;
        A.G = Offset(A.G, o, -N);
        B.G = Offset(B.G, o, N);
    }
}

void BondedStructureSolver::RelistContacts()
{
    const uint32_t n = static_cast<uint32_t>(Units.size());
    constexpr uint32_t Crowd = 400u;
    constexpr double   H = 2.2; // [m]
    std::vector<uint8_t> Alive(Joints.size());
    for (std::size_t k = 0u; k < Joints.size(); ++k) Alive[k] = Joints[k].Alive;
    Island = LabelIslands(M, Alive);
    std::vector<uint32_t> Size(n, 0u);
    for (const uint32_t Label : Island) ++Size[Label];
    for (uint32_t i = 0u; i < n; ++i) IslandSize[i] = Size[Island[i]];
    Pairs.clear();
    std::unordered_map<int64_t, std::vector<uint32_t>> Lattice;
    const auto Key  = [](int64_t a, int64_t b, int64_t c) { return (a + 512) * 1048576 + (b + 512) * 1024 + c + 512; };
    const auto Cell = [&](double x) { return static_cast<int64_t>(std::floor(x / H)); };
    for (uint32_t i = 0u; i < n; ++i) Lattice[Key(Cell(Units[i].X.X), Cell(Units[i].X.Y), Cell(Units[i].X.Z))].push_back(i);
    for (uint32_t i = 0u; i < n; ++i)
    {
        if (IslandSize[i] > Crowd) continue;
        const int64_t a = Cell(Units[i].X.X), b = Cell(Units[i].X.Y), c = Cell(Units[i].X.Z);
        for (int64_t u = -1; u <= 1; ++u) for (int64_t v = -1; v <= 1; ++v) for (int64_t w = -1; w <= 1; ++w)
        {
            const auto Bucket = Lattice.find(Key(a + u, b + v, c + w));
            if (Bucket == Lattice.end()) continue;
            for (const uint32_t j : Bucket->second)
            {
                if (Island[j] == Island[i] || (IslandSize[j] <= Crowd && j <= i)) continue;
                Pairs.push_back({ i, j, std::min((M.Units[i].Reach + M.Units[j].Reach) * 0.62, Distance(M.Units[i].Centre, M.Units[j].Centre) * 0.9) });
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       INTEGRATION
//------------------------------------------------------------------------------------------------------------------------

void BondedStructureSolver::SolveJoints(bool Settling)
{
    double Strain = 0.0, Damp = 0.0;
    for (std::size_t k = 0u; k < Joints.size(); ++k)
    {
        JointLane& J = Joints[k];
        if (!J.Alive) continue;
        UnitLane    &A = Units[J.A], &B = Units[J.B];
        const Axis3  Ra = TurnVector(A.Q, J.Ra), Rb = TurnVector(B.Q, J.Rb), N = TurnVector(A.Q, J.Normal);
        const Axis3  d = (B.X + Rb) - A.X - Ra, u = (B.V + Cross(B.W, Rb)) - A.V - Cross(A.W, Ra), e = B.W - A.W;
        const double dn = Dot(d, N);
        const Axis3  s = Offset(d, N, -dn);
        // Relative turn as a rotation vector
        const Turn4 &q = A.Q, &p = B.Q;
        const double Sign = p.W * q.W + p.X * q.X + p.Y * q.Y + p.Z * q.Z < 0.0 ? -2.0 : 2.0;
        const Axis3  r { (-p.W * q.X + p.X * q.W - p.Y * q.Z + p.Z * q.Y) * Sign, (-p.W * q.Y + p.Y * q.W - p.Z * q.X + p.X * q.Z) * Sign, (-p.W * q.Z + p.Z * q.W - p.X * q.Y + p.Y * q.X) * Sign };
        const double rn = Dot(r, N);
        const Axis3  c = Offset(r, N, -rn);
        const Axis3  F = N * (J.Kn * dn) + s * J.Ks + u * J.Cn, T = c * J.Kb + N * (J.Kt * rn) + e * J.Cb;
        const double s2 = Dot(s, s), c2 = Dot(c, c), Held = 0.5 * (J.Kn * dn * dn + J.Ks * s2 + J.Kb * c2 + J.Kt * rn * rn);
        Damp  += 0.5 * Step * (J.Cn * Dot(J.Slip, J.Slip + u) + J.Cb * Dot(J.Spin, J.Spin + e));
        J.Slip = u;
        J.Spin = e;
        // Orthotropic check: extreme-fibre tension or crushing combined with shear
        const double Axial = (J.Kn * dn) / J.Area, Flex = (J.Kb * std::sqrt(c2) * J.Depth) / J.Bend, Slide = (J.Ks * std::sqrt(s2)) / J.Area + (J.Kt * std::abs(rn) * J.Depth) / (2.0 * J.Bend), G = J.Strength;
        const double w = std::max((Axial + Flex) / (ShipTimber::Tension * G), (Flex - Axial) / (ShipTimber::Compression * 1.6 * G)), t = Slide / (ShipTimber::ShearStrength * G), Use = std::sqrt(w * w + t * t);
        Peak[J.A] = std::max(Peak[J.A], static_cast<float>(Use));
        Peak[J.B] = std::max(Peak[J.B], static_cast<float>(Use));
        Worst     = std::max(Worst, Use);
        if (Use > 1.0 && !Settling)
        {
            J.Alive  = false;
            E.Break += Held;
            Fresh    = true;
            Baked.BreakTime.push_back(static_cast<float>(Time));
            Baked.BreakJoint.push_back(static_cast<uint32_t>(k));
            if (FirstTime < 0.0)
            {
                FirstTime  = Time;
                FirstPlace = M.Units[J.A].Name;
            }
            if (M.Units[J.A].PanelArea > 0.0 && M.Units[J.B].PanelArea > 0.0)
            {
                Holed[J.A] += 0.02;
                Holed[J.B] += 0.02;
            }
            continue;
        }
        Strain += Held;
        J.Held  = Held;
        A.F     = A.F + F;
        B.F     = B.F - F;
        A.M     = A.M + T + Cross(Ra, F);
        B.M     = B.M - T - Cross(Rb, F);
    }
    SolveCables(Settling, Strain);
    E.Strain = Strain;
    if (!Settling) E.Damp += Damp;
}

// Shrouds and stays pull but never push.
void BondedStructureSolver::SolveCables(bool Settling, double& Strain)
{
    for (std::size_t k = 0u; k < M.Cables.size(); ++k)
    {
        if (!RopeIntact[k]) continue;
        const StructuralCable& C = M.Cables[k];
        UnitLane    &A = Units[C.A], &B = Units[C.B];
        const Axis3  p = TurnVector(A.Q, C.EndA - M.Units[C.A].Centre), r = TurnVector(B.Q, C.EndB - M.Units[C.B].Centre), d = (B.X + r) - A.X - p;
        const double Long = Extent(d), z = Long - C.Rest;
        if (z <= 0.0) continue;
        const double K = (ShipTimber::Hemp * C.Section) / C.Rest, N = K * z;
        if (N > ShipTimber::HempStrength * C.Section && !Settling)
        {
            RopeIntact[k] = 0u;
            E.Break      += 0.5 * K * z * z;
            Baked.CableTime.push_back(static_cast<float>(Time));
            Baked.CableStrand.push_back(C.Strand);
            continue;
        }
        Strain += 0.5 * K * z * z;
        const Axis3 F = d * (N / Long);
        A.F = A.F + F;
        B.F = B.F - F;
        A.M = A.M + Cross(p, F);
        B.M = B.M - Cross(r, F);
    }
}

void BondedStructureSolver::Integrate(bool Settling, bool Reading)
{
    const double   dt = Step;
    const uint32_t Every = std::max(1u, static_cast<uint32_t>(RoundHalfUp(0.001 / dt)));
    if (Steps % Every == 0u) ApplyLoads(Every * dt);
    if (Fresh && Steps % 40u == 0u)
    {
        RelistContacts();
        Fresh = false;
    }
    else if (!Pairs.empty() && Steps % (Every * 30u) == 0u) RelistContacts();
    while (!Settling && NextShot < Balls.size() && Balls[NextShot].Time <= Time) FireShot(Balls[NextShot++]);
    for (UnitLane& U : Units) U.F = U.M = {};
    SolveJoints(Settling);

    const double Calm = Settling ? std::exp(-dt * 9.0) : 1.0, G = Gain != 0.0 ? Gain : 1.0;
    double Done = 0.0, Kin = 0.0, Pot = 0.0;
    for (std::size_t i = 0u; i < Units.size(); ++i)
    {
        UnitLane&    U = Units[i];
        const double Mass = M.Units[i].Mass, Turning = M.Units[i].Turning, k = dt / Mass, j = dt / Turning;
        const Axis3  V0 = U.V, W0 = U.W;
        U.V   = U.V + (U.F + U.G * G) * k;
        U.V.Z -= Gravity * G * dt;
        U.V   = U.V * Calm;
        U.W   = (U.W + (U.M + U.H) * j) * Calm;
        if (Reading)
        {
            Kin += 0.5 * Mass * Dot(V0, U.V) + 0.5 * Turning * Dot(W0, U.W);
            Pot += Mass * Gravity * U.X.Z;
        }
        Done += (Dot(U.G, V0 + U.V) + Dot(U.H, W0 + U.W)) * dt * 0.5;
        U.X   = Offset(U.X, U.V, dt);
        const Axis3 a = U.W * (dt * 0.5);
        const Turn4 q = U.Q;
        const Turn4 Next { q.X + a.X * q.W + a.Y * q.Z - a.Z * q.Y, q.Y + a.Y * q.W + a.Z * q.X - a.X * q.Z, q.Z + a.Z * q.W + a.X * q.Y - a.Y * q.X, q.W - a.X * q.X - a.Y * q.Y - a.Z * q.Z };
        const double l = 1.0 / std::sqrt(Next.X * Next.X + Next.Y * Next.Y + Next.Z * Next.Z + Next.W * Next.W);
        U.Q = { Next.X * l, Next.Y * l, Next.Z * l, Next.W * l };
    }
    if (Reading)
    {
        E.Kinetic   = Kin;
        E.Potential = Pot;
        WaterBefore = E.Water;
    }
    if (!Settling) E.Water += Done;
    Time += dt;
    ++Steps;
}

void BondedStructureSolver::MeasureEnergy()
{
    E.Kinetic = E.Potential = 0.0;
    for (std::size_t i = 0u; i < Units.size(); ++i)
    {
        E.Kinetic   += 0.5 * M.Units[i].Mass * Dot(Units[i].V, Units[i].V) + 0.5 * M.Units[i].Turning * Dot(Units[i].W, Units[i].W);
        E.Potential += M.Units[i].Mass * Gravity * Units[i].X.Z;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        RECORDING
//------------------------------------------------------------------------------------------------------------------------

void BondedStructureSolver::BeginRecording(double Rate)
{
    ReadingGoal     = std::max(2u, static_cast<uint32_t>(RoundHalfUp(Event.Duration * Rate)));
    Baked.Rate      = Rate;
    Baked.CellCount = static_cast<uint32_t>(M.UnitOfCell.size());
    Baked.Poses.reserve(static_cast<std::size_t>(ReadingGoal) * Baked.CellCount * 7u);
    Baked.Stress.reserve(static_cast<std::size_t>(ReadingGoal) * Baked.CellCount);
}

bool BondedStructureSolver::RecordNext()
{
    if (Baked.ReadingCount >= ReadingGoal) return false;
    while (Time + Step < Baked.ReadingCount / Baked.Rate) Integrate(false, false);
    Integrate(false, true);
    if (Baked.ReadingCount == 0u) OpeningEnergy = E.Kinetic + E.Strain + E.Potential;
    for (const double Lane : { E.Kinetic, E.Strain, E.Potential - StartEnergy, E.Damp, E.Break, E.Water, E.External }) Baked.Ledger.push_back(static_cast<float>(Lane));
    PeakUse = std::max(PeakUse, Worst);
    double Room = 0.0;
    for (const auto& Rows : Capacity) Room += Rows[Levels - 1u];
    Baked.Flood.push_back(static_cast<float>(std::accumulate(Flooded.begin(), Flooded.end(), 0.0) / Room));
    Baked.Parted.push_back(static_cast<float>(Baked.BreakJoint.size()));
    std::vector<Axis3> Shift(Units.size());
    for (std::size_t i = 0u; i < Units.size(); ++i) Shift[i] = Units[i].X - TurnVector(Units[i].Q, M.Units[i].Centre);
    for (const uint32_t u : M.UnitOfCell)
    {
        const Turn4& q = Units[u].Q;
        Baked.Poses.insert(Baked.Poses.end(), { static_cast<float>(Shift[u].X), static_cast<float>(Shift[u].Y), static_cast<float>(Shift[u].Z), static_cast<float>(q.X), static_cast<float>(q.Y), static_cast<float>(q.Z), static_cast<float>(q.W) });
        Baked.Stress.push_back(static_cast<uint8_t>(std::min(255.0, Peak[u] * 255.0)));
    }
    for (float& Reading : Peak) Reading *= 0.82f;
    return ++Baked.ReadingCount < ReadingGoal;
}

BakedStructuralEvent BondedStructureSolver::FinishRecording()
{
    const double Gained = E.Kinetic + E.Strain + E.Potential + E.Damp + E.Break - OpeningEnergy, Input = WaterBefore + E.External, Scale = std::max(1.0, std::abs(E.Water) + std::abs(E.External) + E.Damp + E.Break + E.Kinetic);
    RelistContacts();
    std::unordered_map<uint32_t, double> Sizes;
    for (std::size_t i = 0u; i < Units.size(); ++i) Sizes[Island[i]] += M.Units[i].Mass;
    StructuralEventReport& R = Baked.Report;
    for (const auto& [Label, Mass] : Sizes)
    {
        R.HeaviestIsland = std::max(R.HeaviestIsland, Mass);
        if (Mass > 60.0) ++R.Islands;
    }
    R.RestUse      = RestUse;
    R.Step         = Step;
    R.Steps        = Steps;
    R.Joints       = static_cast<uint32_t>(Joints.size());
    R.Broken       = static_cast<uint32_t>(Baked.BreakJoint.size());
    R.Cables       = static_cast<uint32_t>(Baked.CableStrand.size());
    R.Closure      = (Gained - Input) / Scale;
    R.PeakUse      = PeakUse;
    R.FirstFailure = FirstTime;
    R.FirstPlace   = FirstPlace;
    return std::move(Baked);
}

BakedStructuralEvent BondedStructureSolver::Solve(double Rate, const std::function<bool(double, uint32_t, double)>& Progress)
{
    BeginRecording(Rate);
    while (RecordNext())
    {
        if (Progress && !Progress(QueryShare(), QueryBroken(), Time)) break;
    }
    return FinishRecording();
}

} // namespace Frontier::SimulationSpace::StructuralSpace
