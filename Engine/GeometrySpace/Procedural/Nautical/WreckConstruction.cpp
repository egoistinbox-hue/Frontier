/*============================================================================================================================================
                                                          WRECKCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Ageing warp, cargo scatter, section settlement, mast fates, timber losses and the life that moves in

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/WreckConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/OutfitConstruction.h"
#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"

#include <unordered_map>

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr Axis3  Up { 0.0, 0.0, 1.0 };
constexpr double Rad = π / 180.0;

//------------------------------------------------------------------------------------------------------------------------
//                                                     AGEING AND SCATTER
//------------------------------------------------------------------------------------------------------------------------

// Hogged keel, sides leaning out as the beams let go, and the slow wander every old timber takes.
[[nodiscard]] WarpBuilder AgeWarp(const WreckSpecification& W)
{
    return [&W](const HullForm& F) -> std::function<Axis3(const Axis3&)>
    {
        const double Length = F.Spec.Length, Draft = F.Spec.Draft, Freeboard = F.Spec.Freeboard;
        return [&W, Length, Draft, Freeboard](const Axis3& P) -> Axis3
        {
            const double t = Clamp(P.X / Length + 0.5, -0.1, 1.1), h = Clamp((P.Z + Draft) / (Draft + Freeboard + 1.5), 0.0, 1.6), s = P.Y >= 0.0 ? 1.0 : -1.0, Hull = P.Z < Freeboard + 7.0 ? 1.0 : 0.0;
            const double Lean = Hull * W.Splay * std::pow(h, 1.7) * (0.75 + 0.7 * LatticeNoise(t * 4.1, s * 2.3, 0.5, W.Seed)), k = W.Age * 0.07, u = 2.0 * t - 1.0;
            return { P.X + k * LatticeNoise(P.X * 0.3, P.Y * 0.4, P.Z * 0.4, W.Seed + 1), P.Y * (1.0 + Lean * 1.9) + k * LatticeNoise(P.X * 0.35, P.Z * 0.5, 1.7, W.Seed + 2),
                     P.Z - W.Hog * 2.1 * (u * u) * Hull - std::abs(P.Y) * Lean * 0.75 + k * LatticeNoise(P.X * 0.28, P.Y * 0.3, 7.1, W.Seed + 3) };
        };
    };
}

// Guns, casks, planks and treasure thrown clear, laid straight onto the ground.
void ScatterField(TimberLedger& L, const WreckSpecification& W, double Length, const GroundReader& Seat)
{
    SeededStream R(W.Seed * 71 + 9);
    const int n = static_cast<int>(RoundHalfUp(58.0 * W.Scatter));
    L.Warp = {};
    int Number = 0;
    for (int i = 0; i < n; ++i)
    {
        const double a = R.NextUnit() * π * 2.0, r = Length * (0.12 + 0.62 * std::sqrt(R.NextUnit())), x = std::cos(a) * r * 1.1, y = std::sin(a) * r * 0.75 + (R.NextChance(0.5) ? 1.0 : -1.0) * 4.0, z = Seat(x, y);
        if (W.Ground == GroundCategory::Swell && i % 3) continue;
        const auto   g = [&](double dx, double dy) { return Seat(x + dx, y + dy); };
        const Axis3  Rise = Unit({ g(-0.6, 0.0) - g(0.6, 0.0), g(0.0, -0.6) - g(0.0, 0.6), 1.2 }), D = Unit(Cross(Rise, { std::sin(a * 3.0), std::cos(a * 3.0), 0.05 }));
        const double k = R.NextUnit();
        const Axis3  Wood { 0.13 * (1.0 - 0.4 * W.Age), 0.09 * (1.0 - 0.35 * W.Age), 0.055 };
        const std::string Key = "X|" + std::to_string(++Number);
        L.Locate = [Key](const Axis3&) { return Key; };
        if (k < 0.56)
        {
            const double Long = R.NextBetween(1.4, 6.5), Wide = R.NextBetween(0.18, 0.34), Tx = R.NextSigned() * 0.35, Ty = R.NextSigned() * 0.35;
            const Axis3  Face = Unit(Rise + Axis3 { Tx, Ty, 0.0 }), C { x, y, z + 0.03 };
            const int    m = std::max(2, static_cast<int>(RoundHalfUp(Long / 0.8)));
            const double B = R.NextSigned() * 0.12;
            L.Appear(W.Age > 0.4 ? Finish::Rotten : Finish::Bare, L.Vary(Wood, 0.3), Duty::Fitting, 0.0);
            L.Member(TracePath(m + 1, [&](int q) -> Axis3 { const double s = q / static_cast<double>(m) - 0.5; return { C.X + D.X * s * Long, C.Y + D.Y * s * Long, C.Z + D.Z * s * Long + B * s * s * 4.0 }; }), Face, Wide, R.NextBetween(0.06, 0.24), 0.012, true);
            continue;
        }
        L.Begin(FittingCategory::Scatter);
        if (k < 0.72)
        {
            ConstructBarrel(L, { x, y, z + 0.16 * (1.0 - W.Age) }, Unit(D + Axis3 { 0.0, 0.0, R.NextUnit() * 0.7 }), 0.9, 0.35, Wood);
            L.Finalize(60.0, true);
        }
        else if (k < 0.82)
        {
            ConstructCrate(L, { x, y, z + 0.18 }, 0.36, a);
            L.Finalize(40.0, true);
        }
        else if (k < 0.93)
        {
            const double s = 0.9 + 0.3 * R.NextUnit();
            std::vector<std::array<double, 2u>> Barrel { { 0.004, -0.3 }, { 0.068, -0.24 }, { 0.045, -0.17 }, { 0.2, -0.02 }, { 0.21, 0.07 }, { 0.19, 0.1 }, { 0.186, 0.62 }, { 0.2, 0.66 }, { 0.17, 0.72 }, { 0.15, 1.3 }, { 0.163, 1.35 }, { 0.112, 2.4 }, { 0.148, 2.6 }, { 0.12, 2.7 }, { 0.062, 2.7 }, { 0.06, 2.3 }, { 0.002, 2.3 } };
            for (auto& Step : Barrel) Step = { Step[0] * s, Step[1] * s };
            L.Appear(Finish::Iron, { 0.05, 0.044, 0.038 }, Duty::Gun, 0.0);
            L.Lathe({ x, y, z + 0.13 }, Unit(D + Axis3 { 0.0, 0.0, R.NextSigned() * 0.22 }), Barrel, 22);
            L.Finalize(1800.0, false);
        }
        else
        {
            ConstructChest(L, { x, y, z - 0.05 }, 0.42, a, R.NextChance(0.7));
            L.Finalize(90.0, true);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       SETTLEMENT
//------------------------------------------------------------------------------------------------------------------------

struct FallenMast
{
    MastFate       Fate = MastFate::Gone;
    double         Height = 0.0;                    // [m] - Where the mast parted
    RigidPlacement Seat {};                         // Section the stump still stands in
    std::optional<RigidPlacement> Fallen {};
};

[[nodiscard]] int ParseNumber(const std::string& Name, int Field)
{
    std::size_t Place = 0u;
    for (int i = 0; i < Field; ++i)
    {
        Place = Name.find('|', Place);
        if (Place == std::string::npos) return 0;
        ++Place;
    }
    return std::atoi(Name.c_str() + Place);
}

[[nodiscard]] int MastOf(const std::string& Name) { return Name.size() > 1u && Name[1] == '|' && std::string_view("MYLGU").find(Name[0]) != std::string_view::npos ? ParseNumber(Name, 1) : -1; }

class WreckBuilder
{
public:
    WreckBuilder(const WreckSpecification& Specification, const GroundReader& Terrain);
    [[nodiscard]] WreckPackage Build();

private:
    [[nodiscard]] int    SectionAt(const Axis3& P) const;
    [[nodiscard]] double Patch(const Axis3& P, double k) const { return FractalNoise(P.X * 0.13 * k, (P.Y > 0.0 ? 7.0 : 0.0) + P.Z * 0.21 * k, 2.2, 3, W.Seed + 40); }
    [[nodiscard]] double RailHeight(double x) const { return Form.TopLine(Clamp(Form.StationAt(x, S.Freeboard), 0.0, 1.0)); }
    [[nodiscard]] double Rise(std::size_t Mast, double x, double z) const { const MastReading& m = V.Masts[Mast]; return (x - m.Foot.X) * m.Dir.X + (z - m.Foot.Z) * m.Dir.Z; }
    [[nodiscard]] bool   QueryLost(std::size_t Span) const;

    void MeasureMiddles();
    void SettleSections();
    void FellMasts();
    void PlaceCells();
    void StripTimbers();
    void ShedFittings();
    void TrimRigging();
    void GrowColonies();

    const WreckSpecification W;
    const VesselSpecification S;
    SeededStream              R;
    GroundReader              Ground;
    bool                      Afloat = false;
    VesselPackage             V;
    HullForm                  Form;
    std::vector<HullCut>      Cuts {};
    int                       MainSection = 0;
    std::vector<std::array<float, 3u>> CellMiddle {}, SpanMiddle {}; // Single precision, like the surface lanes
    std::vector<float>        CellShare {};
    std::vector<RigidPlacement> Sections {};
    std::vector<FallenMast>   Masts {};
    std::vector<uint8_t>      Gone {}, CellKept {};
    WreckLayout               Layout {};
};

[[nodiscard]] VesselSpecification AgeSpecification(const WreckSpecification& W)
{
    VesselSpecification S = QueryVessel(W.Vessel);
    S.Seed       = W.Seed + 100;
    S.Weathering = Clamp(std::max(S.Weathering * 0.8, 0.35) + W.Age * 0.65, 0.0, 1.0);
    S.Tatter     = Clamp(0.45 + W.Age * 0.6, 0.0, 1.0);
    S.Overgrowth = W.Growth;
    if (W.Age > 0.4) S.Swivels = 0;
    return S;
}

WreckBuilder::WreckBuilder(const WreckSpecification& Specification, const GroundReader& Terrain)
    : W(Specification), S(AgeSpecification(Specification)), R(Specification.Seed * 29 + 3), Ground(Terrain ? Terrain : ResolveGround(Specification.Ground, Specification.Seed, S.Length, Specification.Bury)), Afloat(Specification.Ground == GroundCategory::Swell),
      V(ConstructVessel(S, AgeWarp(W), [this](ConstructionPlan& Plan) { ScatterField(Plan.Ledger, W, S.Length, Afloat ? GroundReader([](double, double) { return 0.05; }) : Ground); })), Form(S), Cuts(Specification.Cuts)
{
    std::stable_sort(Cuts.begin(), Cuts.end(), [](const HullCut& A, const HullCut& B) { return A.Station < B.Station; });
    MainSection = SectionAt({});
}

// Cells sort themselves along a wandering surface, never one flat cut.
int WreckBuilder::SectionAt(const Axis3& P) const
{
    int n = 0;
    for (const HullCut& c : Cuts)
    {
        if (P.X > (c.Station - 0.5) * S.Length + 2.1 * FractalNoise(3.1 + c.Station * 9.0, P.Y * 0.34, P.Z * 0.4, 2, W.Seed)) ++n;
    }
    return n;
}

void WreckBuilder::MeasureMiddles()
{
    CellMiddle.assign(V.CountCells(), {});
    CellShare.assign(V.CountCells(), 0.0f);
    SpanMiddle.assign(V.Spans.CountSpans(), {});
    for (std::size_t s = 0u; s < SpanMiddle.size(); ++s)
    {
        const std::size_t k = 2u * V.Spans.Sides[s], c = V.Spans.Cell[s];
        for (std::size_t i = 0u; i < k; ++i)
        {
            for (std::size_t a = 0u; a < 3u; ++a) SpanMiddle[s][a] = static_cast<float>(SpanMiddle[s][a] + static_cast<double>(V.Spans.RingCorner[(V.Spans.Ring[s] + i) * 3u + a]) / static_cast<double>(k));
        }
        for (std::size_t a = 0u; a < 3u; ++a) CellMiddle[c][a] += SpanMiddle[s][a];
        ++CellShare[c];
    }
    for (const FittingEntry& f : V.Fittings)
    {
        for (std::size_t a = 0u; a < 3u; ++a) CellMiddle[f.Cell][a] = static_cast<float>(CellMiddle[f.Cell][a] + f.Centre[static_cast<int>(a)]);
        ++CellShare[f.Cell];
    }
    for (std::size_t c = 0u; c < CellMiddle.size(); ++c)
    {
        for (std::size_t a = 0u; a < 3u; ++a) CellMiddle[c][a] = static_cast<float>(CellMiddle[c][a] / (CellShare[c] != 0.0f ? static_cast<double>(CellShare[c]) : 1.0));
    }
}

[[nodiscard]] Axis3 Widen(const std::array<float, 3u>& P) noexcept { return { P[0], P[1], P[2] }; }

void WreckBuilder::SettleSections()
{
    const Turn4 List = TurnProduct(TurnAbout(Up, W.Yaw * Rad), TurnProduct(TurnAbout({ 0, 1, 0 }, W.Pitch * Rad), TurnAbout({ 1, 0, 0 }, W.Roll * Rad)));
    for (int n = 0; n <= static_cast<int>(Cuts.size()); ++n)
    {
        Turn4 q = List;
        Axis3 Pivot {}, Move {};
        const int Step = n > MainSection ? 1 : -1;
        for (int k = MainSection; k != n; k += Step)
        {
            const HullCut& c = Cuts[static_cast<std::size_t>(Step > 0 ? k : k - 1)];
            Pivot = { (c.Station - 0.5) * S.Length, 0.0, -S.Draft };
            Move  = { Move.X + Step * c.Gap, Move.Y, Move.Z - c.Drop };
            q     = TurnProduct(q, TurnProduct(TurnAbout(Up, c.Yaw * Step * Rad), TurnProduct(TurnAbout({ 0, 1, 0 }, c.Pitch * Step * Rad), TurnAbout({ 1, 0, 0 }, c.Roll * Rad))));
        }
        Sections.push_back({ q, TurnVector(List, Pivot + Move) - TurnVector(q, Pivot) });
    }
    for (int n = 0; n <= static_cast<int>(Cuts.size()); ++n) // Each section finds its own bed
    {
        RigidPlacement& Pose = Sections[static_cast<std::size_t>(n)];
        if (Afloat)
        {
            Pose.Shift.Z -= S.Freeboard * 0.42 - (n == MainSection ? 0.0 : 0.5);
            continue;
        }
        std::vector<double> Gaps;
        for (std::size_t c = 0u; c < CellMiddle.size(); ++c)
        {
            if (CellShare[c] == 0.0f || std::string_view("SKDTBR").find(V.CellNames[c][0]) == std::string_view::npos || SectionAt(Widen(CellMiddle[c])) != n) continue;
            const Axis3 p = Pose.Locate(Widen(CellMiddle[c]));
            Gaps.push_back(Ground(p.X, p.Y) - p.Z);
        }
        std::stable_sort(Gaps.begin(), Gaps.end(), std::greater<>());
        if (!Gaps.empty()) Pose.Shift.Z += Gaps[static_cast<std::size_t>(std::floor(static_cast<double>(Gaps.size()) * 0.035))] - W.Bury;
    }
}

void WreckBuilder::FellMasts()
{
    for (std::size_t i = 0u; i < V.Masts.size(); ++i)
    {
        const MastReading& m = V.Masts[i];
        FallenMast Out {};
        Out.Fate   = i < W.Masts.size() ? W.Masts[i] : MastFate::Gone;
        Out.Seat   = Sections[static_cast<std::size_t>(SectionAt({ m.Foot.X, 0.0, m.Foot.Z }))];
        Out.Height = Out.Fate == MastFate::Standing ? m.Height * Blend(0.98, 0.74, W.Age) : Out.Fate == MastFate::Leaning ? m.Height * Blend(0.9, 0.55, W.Age) : R.NextBetween(1.6, std::min(6.0, m.Height * 0.2));
        const double s = (W.Roll > 0.0 ? 1.0 : -1.0) * (R.NextChance(0.85) ? 1.0 : -1.0) * -1.0, h = Out.Height;
        if (Out.Fate == MastFate::Leaning)
        {
            const double Skew = 0.3 * R.NextSigned();
            const Turn4  q = TurnProduct(Out.Seat.Turn, TurnAbout({ 1.0, Skew, 0.0 }, s * -R.NextBetween(9.0, 21.0) * Rad));
            const Axis3  Foot { m.Foot.X, 0.0, m.Foot.Z - 1.0 };
            Out.Fallen = RigidPlacement { q, Out.Seat.Locate(Foot) - TurnVector(q, Foot) };
        }
        if (Out.Fate == MastFate::Overside || Out.Fate == MastFate::Gone) // Tops rest on the ground or the water, the heel on the rail or beside the hull
        {
            const bool   Side = Out.Fate == MastFate::Overside;
            const double Long = m.Height - h;
            Axis3 Heel {}, Out2 {};
            if (Side) Heel = Out.Seat.Locate({ m.Foot.X, s * Form.BreadthAt(m.Foot.X, S.Freeboard) * 0.55, Form.TopLine(S.Masts[i].Station) + 0.5 });
            else
            {
                Heel.X = m.Foot.X + R.NextSigned() * 5.0;
                Heel.Y = s * (S.Breadth * 0.8 + R.NextBetween(2.0, 8.0));
            }
            if (Side) Out2 = TurnVector(TurnAbout(Up, (W.Yaw + R.NextSigned() * 26.0) * Rad), { 0.0, s, 0.0 });
            else
            {
                Out2.X = R.NextSigned();
                Out2.Y = 0.5 * R.NextSigned();
            }
            Out2 = Unit(Out2);
            if (!Side) Heel.Z = Ground(Heel.X, Heel.Y) + 0.35;
            const double Tx = Heel.X + Out2.X * Long, Ty = Heel.Y + Out2.Y * Long, zt = Afloat ? 0.2 : std::max(Ground(Tx, Ty) + 0.4, W.Ground == GroundCategory::Abyss || W.Ground == GroundCategory::Dunes ? -99.0 : -1.5);
            const Axis3  D = Unit({ Out2.X * Long, Out2.Y * Long, zt - Heel.Z }), Axis = Cross(m.Dir, D), Break { m.Foot.X + m.Dir.X * h, 0.0, m.Foot.Z + m.Dir.Z * h };
            const Turn4  q = TurnUnit(TurnProduct(TurnAbout(D, R.NextSigned() * 0.8), TurnUnit({ Axis.X, Axis.Y, Axis.Z, 1.0 + Dot(m.Dir, D) })));
            Out.Fallen = RigidPlacement { q, Heel - TurnVector(q, Break) };
        }
        Masts.push_back(Out);
    }
}

void WreckBuilder::PlaceCells()
{
    Layout.Placement.resize(V.CountCells());
    Layout.GroupOfCell.assign(V.CountCells(), 0);
    for (std::size_t c = 0u; c < V.CountCells(); ++c)
    {
        const std::string& Name = V.CellNames[c];
        const Axis3 P = Widen(CellMiddle[c]);
        const int   i = MastOf(Name);
        RigidPlacement Pose {};
        if (Name.starts_with("X|")) {} // Scatter was laid where it rests
        else if (i >= 0 && i < static_cast<int>(Masts.size()))
        {
            const FallenMast& m = Masts[static_cast<std::size_t>(i)];
            const bool Moved = (m.Fate == MastFate::Leaning || Rise(static_cast<std::size_t>(i), P.X, P.Z) > m.Height) && m.Fallen;
            Pose = Moved ? *m.Fallen : m.Seat;
            Layout.GroupOfCell[c] = 100 + i * 2 + (Moved ? 1 : 0);
            if (Name[0] != 'M' && m.Fate != MastFate::Gone) // Yards cock on their parrels
            {
                const int    Number = ParseNumber(Name, 2);
                const double Cock = (LatticeNoise(i * 3.3, Number * 5.1, 0.2, W.Seed) * 26.0 * (0.3 + W.Age)) * Rad;
                const Turn4  q = TurnProduct(Pose.Turn, TurnAbout({ 1, 0, 0 }, Cock));
                const Axis3  k { V.Masts[static_cast<std::size_t>(i)].Foot.X, 0.0, P.Z };
                Pose = { q, Pose.Locate(k) - TurnVector(q, k) };
                Layout.GroupOfCell[c] = 300 + i * 20 + Number;
            }
        }
        else
        {
            const int n = SectionAt(P);
            Pose = Sections[static_cast<std::size_t>(n)];
            Layout.GroupOfCell[c] = n;
        }
        Layout.Placement[c] = Pose;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         LOSSES
//------------------------------------------------------------------------------------------------------------------------

// Patches of planking go first, castles next, ribs last and at uneven heights.
bool WreckBuilder::QueryLost(std::size_t s) const
{
    const Axis3  P = Widen(SpanMiddle[s]);
    const std::size_t c = V.Spans.Cell[s];
    const std::string& Name = V.CellNames[c];
    const Duty   d = static_cast<Duty>(V.Spans.Duty[s]);
    const double x = P.X, y = P.Y, z = P.Z, h = (z + S.Draft) / (RailHeight(x) + S.Draft), n = Patch(P, 1.0);
    const int    i = MastOf(Name);
    if (Name.starts_with("X|")) return false;
    if (d == Duty::Strake || d == Duty::Rib || d == Duty::Rail)
    {
        for (const HullBreach& b : W.Breaches)
        {
            if (y * b.Side > 0.0 && std::hypot((x - (b.Station - 0.5) * S.Length) * 0.7, z - b.Height) < b.Radius * (1.0 + 0.55 * LatticeNoise(x * 0.9, z * 1.1, b.Station * 9.0, W.Seed)) * (d == Duty::Rib ? 0.72 : 1.0)) return true;
        }
    }
    if (i >= 0 && i < static_cast<int>(Masts.size()))
    {
        const FallenMast& m = Masts[static_cast<std::size_t>(i)];
        const double r = Rise(static_cast<std::size_t>(i), x, z);
        const bool   Yard = Name[0] != 'M';
        if (Yard && (m.Fate == MastFate::Stump || R.Derive(static_cast<double>(c)).NextChance(0.25 + 0.55 * W.Age))) return r > m.Height || m.Fate != MastFate::Standing;
        if (m.Fate == MastFate::Gone) return r > m.Height && W.Seed % 2 == 0;
        if (m.Fate == MastFate::Stump) return r > m.Height;
        if (m.Fate == MastFate::Standing || m.Fate == MastFate::Leaning) return r > m.Height && !Yard;
        return false;
    }
    if (Name[0] == 'J') return W.Age > 0.5 && ParseNumber(Name, 1) > 3;
    if (Name[0] == 'Y') return W.Age > 0.3;
    switch (d)
    {
        case Duty::Strake: return W.Strip * (0.36 + 0.95 * h) + n * 0.62 - (V.Spans.Area[s] > 0.035f ? 0.13 : 0.0) > 0.60;
        case Duty::Rib:
        {
            const double Tall = 1.12 - W.Strip * (0.30 + 0.62 * std::abs(LatticeNoise(x * 0.62, y > 0.0 ? 3.0 : 9.0, 1.1, W.Seed + 5)) + 0.16 * std::abs(LatticeNoise(x * 2.7, y > 0.0 ? 5.0 : 1.0, 0.3, W.Seed)));
            return h > Tall || (W.Strip > 0.7 && LatticeNoise(x * 1.55, y > 0.0 ? 2.0 : 6.0, 4.4, W.Seed) > 0.62);
        }
        case Duty::Deck: return W.DeckLoss * (0.55 + 0.5 * h) + Patch(P, 1.7) * 0.6 > 0.52;
        case Duty::Beam: return W.DeckLoss * (0.4 + 0.55 * h) + LatticeNoise(x * 0.9, z * 0.5, 3.3, W.Seed) * 0.35 > 0.62;
        case Duty::Stern: return W.Age * (0.35 + 0.6 * h) + n * 0.5 > 0.66;
        case Duty::Rail: return W.Strip * 0.75 + W.Age * 0.35 + n * 0.55 > 0.58;
        case Duty::Prow: return W.Age > 0.6 && LatticeNoise(x, y * 2.0, z, W.Seed) > 0.5 - W.Age * 0.4;
        default: return false;
    }
}

void WreckBuilder::StripTimbers()
{
    const std::size_t n = V.Spans.CountSpans();
    Gone.assign(n, 0u);
    for (std::size_t s = 0u; s < n; ++s)
    {
        if (!QueryLost(s)) continue;
        Gone[s] = 1u;
        Layout.RemovedSpans.push_back(static_cast<uint32_t>(s));
    }
    for (uint32_t s = 0u; s + 1u < n; ++s)
    {
        if (V.Spans.Run[s] != V.Spans.Run[s + 1u]) continue;
        const bool a = Gone[s] != 0u, b = Gone[s + 1u] != 0u;
        if (a != b) Layout.Tears.push_back({ a ? s + 1u : s, -1, !a });
        else if (!a && Layout.GroupOfCell[V.Spans.Cell[s]] != Layout.GroupOfCell[V.Spans.Cell[s + 1u]])
        {
            if (R.NextChance(0.5)) Layout.Tears.push_back({ s, V.Spans.Cell[s + 1u], true });
            else Layout.Tears.push_back({ s + 1u, V.Spans.Cell[s], false });
        }
    }
}

// Joinery needs something left to hang on: count surviving timber close to each fitting.
void WreckBuilder::ShedFittings()
{
    std::unordered_map<int64_t, int> Holds;
    const auto Slot = [](double x, double y, double z) { return static_cast<int64_t>((std::floor(x) + 200.0) * 160000.0 + (std::floor(y) + 200.0) * 400.0 + std::floor(z) + 100.0); };
    for (std::size_t s = 0u; s < Gone.size(); ++s)
    {
        if (!Gone[s] && static_cast<Duty>(V.Spans.Duty[s]) != Duty::Spar) ++Holds[Slot(SpanMiddle[s][0], SpanMiddle[s][1], SpanMiddle[s][2])];
    }
    const auto Support = [&](const Axis3& P)
    {
        int n = 0;
        for (int a = -1; a <= 1; ++a) for (int b = -1; b <= 1; ++b) for (int c = -1; c <= 1; ++c)
        {
            const auto Entry = Holds.find(Slot(P.X + a * 0.8, P.Y + b * 0.8, P.Z + c * 0.8));
            if (Entry != Holds.end()) n += Entry->second;
        }
        return n;
    };
    using Fit = FittingCategory;
    for (std::size_t i = 0u; i < V.Fittings.size(); ++i)
    {
        const FittingEntry& f = V.Fittings[i];
        const Axis3& P = f.Centre;
        const double h = (P.Z + S.Draft) / (RailHeight(P.X) + S.Draft), n = Patch(P, 1.0), q = R.NextUnit();
        const int    m = MastOf(V.CellNames[f.Cell]);
        const bool   Aloft = m >= 0 && m < static_cast<int>(Masts.size());
        bool Out = false;
        if (f.Category == Fit::Scatter) continue;
        if (Aloft)
        {
            const FallenMast& T = Masts[static_cast<std::size_t>(m)];
            const double r = Rise(static_cast<std::size_t>(m), P.X, P.Z);
            Out = (T.Fate == MastFate::Stump && r > T.Height - 0.3) || (T.Fate == MastFate::Gone && W.Seed % 2 == 0 && r > T.Height - 0.3) || ((T.Fate == MastFate::Standing || T.Fate == MastFate::Leaning) && r > T.Height - 0.5) || (f.Category == Fit::YardIron && q < 0.4 + W.Age * 0.5);
        }
        else switch (f.Category)
        {
            case Fit::Gun: Out = q < 0.25 + 0.6 * W.Age || W.DeckLoss * 0.75 + n * 0.5 > 0.5; break;
            case Fit::PortFraming: case Fit::PortLid: case Fit::Swivel: Out = W.Strip * (0.36 + 0.95 * h) + n * 0.62 > 0.52; break;
            case Fit::Balustrade: case Fit::Stair: case Fit::Belfry: case Fit::Deadeyes: case Fit::Lantern: case Fit::LanternCrane: case Fit::Cathead: case Fit::Hammock: case Fit::Cabin: case Fit::Provisions: case Fit::Boat: case Fit::Helm:
            case Fit::Binnacle: case Fit::Hatch: case Fit::FifeRail: case Fit::Capstan: case Fit::Pillar: case Fit::Joinery: case Fit::HeadTimbers: case Fit::HeadGrating: Out = q < W.Age * 0.75 + W.DeckLoss * 0.3 + n * 0.3; break;
            case Fit::SternWindows: case Fit::SternPlatform: case Fit::QuarterGallery: case Fit::Balcony: case Fit::Crest: case Fit::NameBoard: Out = W.Age > 0.8; break;
            case Fit::Anchor: Out = q < 0.4; break;
            default: break;
        }
        if (!Out && !Aloft && Support(P) < 5.0 + f.Radius * 5.0 + W.Age * 6.0) Out = true;
        if (Out) Layout.RemovedFittings.push_back(static_cast<uint32_t>(i));
    }
}

// Rigging and canvas that still have both ends.
void WreckBuilder::TrimRigging()
{
    CellKept.assign(V.CountCells(), 0u);
    for (std::size_t s = 0u; s < Gone.size(); ++s)
    {
        if (!Gone[s]) CellKept[V.Spans.Cell[s]] = 1u;
    }
    const auto& G = Layout.GroupOfCell;
    std::vector<int32_t>     Moved(V.Strands.size(), -1);
    std::vector<StrandEntry> Lines;
    std::vector<std::size_t> Kept;
    for (std::size_t i = 0u; i < V.Strands.size(); ++i)
    {
        const StrandEntry& q = V.Strands[i];
        if (q.Category == StrandCategory::Ratline || !CellKept[q.CellA] || !CellKept[q.CellB]) continue;
        const int A = G[q.CellA], B = G[q.CellB];
        if (A != B && !(A < 50 && B >= 100 && B % 2 == 0 && B < 300)) continue;
        if (R.NextUnit() <= 0.2 + W.Age * 0.62) continue;
        Moved[i] = static_cast<int32_t>(Kept.size());
        Kept.push_back(i);
    }
    for (const std::size_t i : Kept)
    {
        Lines.push_back(V.Strands[i]);
        Lines.back().Slack = V.Strands[i].Slack + 0.01 + 0.12 * R.NextUnit() * (0.3 + W.Age);
    }
    for (const StrandEntry& q : V.Strands)
    {
        if (q.Category != StrandCategory::Ratline || Moved[static_cast<std::size_t>(q.LinkA)] < 0 || Moved[static_cast<std::size_t>(q.LinkB)] < 0 || R.NextUnit() <= 0.3 + W.Age * 0.5) continue;
        StrandEntry Step = q;
        Step.Slack = 0.05;
        Step.LinkA = Moved[static_cast<std::size_t>(q.LinkA)];
        Step.LinkB = Moved[static_cast<std::size_t>(q.LinkB)];
        Lines.push_back(Step);
    }
    V.Strands = std::move(Lines);

    std::vector<SailEntry> Canvas;
    for (const SailEntry& q : V.Sails)
    {
        if (CellKept[q.HeadCells.front()] && (q.Category == SailCategory::Ensign ? R.NextChance(0.6) : R.NextUnit() < W.Canvas)) Canvas.push_back(q);
    }
    for (SailEntry& q : Canvas)
    {
        q.Tatter = Clamp(0.4 + W.Age * 0.6 + 0.25 * R.NextUnit(), 0.0, 1.0);
        q.Tint   = q.Tint * (1.0 - 0.45 * W.Age);
    }
    V.Sails = std::move(Canvas);

    std::vector<LampEntry> Lamps;
    for (const LampEntry& l : V.Lamps) // One inland wreck still has fresh lamps in her stern
    {
        if (W.Key == "marrow-dunes" ? l.Place.X < -S.Length * 0.3 : W.Age < 0.2 && R.NextChance(0.4)) Lamps.push_back(l);
    }
    V.Lamps = std::move(Lamps);
}

// Shells and weed choose surfaces that survived.
void WreckBuilder::GrowColonies()
{
    const int Want = static_cast<int>(RoundHalfUp(W.Growth * 9000.0)), Spans = static_cast<int>(V.Spans.CountSpans());
    int Count = 0;
    for (int Tries = 0; Tries < Want * 5 && Count < Want; ++Tries)
    {
        const std::size_t s = static_cast<std::size_t>(R.NextIndex(Spans));
        if (Gone[s] || (static_cast<Duty>(V.Spans.Duty[s]) == Duty::Spar && R.NextChance(0.6))) continue;
        const std::size_t v = V.Spans.Vertex[s] + static_cast<std::size_t>(R.NextIndex(V.Spans.VertexCount[s])), u = V.Spans.Vertex[s] + static_cast<std::size_t>(R.NextIndex(V.Spans.VertexCount[s]));
        const RigidPlacement& Exact = Layout.Placement[V.Spans.Cell[s]];
        const Turn4 q { static_cast<float>(Exact.Turn.X), static_cast<float>(Exact.Turn.Y), static_cast<float>(Exact.Turn.Z), static_cast<float>(Exact.Turn.W) };
        const Axis3 t { static_cast<float>(Exact.Shift.X), static_cast<float>(Exact.Shift.Y), static_cast<float>(Exact.Shift.Z) };
        const auto  NormalOf = [&](std::size_t i) -> Axis3 { return { static_cast<double>(V.Surface.Normal[i * 4u]), static_cast<double>(V.Surface.Normal[i * 4u + 1u]), static_cast<double>(V.Surface.Normal[i * 4u + 2u]) }; };
        const Axis3 Nv = NormalOf(v), N = TurnVector(q, { Nv.X / 32767.0, Nv.Y / 32767.0, Nv.Z / 32767.0 });
        if (Dot(Nv, NormalOf(u)) < 1.0e9) continue;
        const Axis3 Rest = Between(V.Surface.ReadPosition(v), V.Surface.ReadPosition(u), R.NextUnit()), P = TurnVector(q, Rest) + t;
        if (!(W.Ground == GroundCategory::Abyss || P.Z < 0.5) || FractalNoise(Rest.X * 0.3, Rest.Y * 0.4, Rest.Z * 0.4, 2, W.Seed + 77) < -0.28 + 0.2 * (1.0 - W.Growth)) continue;
        const bool   Weed = N.Z > -0.2 && R.NextChance(0.16);
        double       Size = Weed ? R.NextBetween(0.4, 1.7) : R.NextBetween(0.025, 0.1);
        if (!Weed && R.NextChance(0.12)) Size *= 2.4;
        const double Species = Weed ? 1.0 : R.NextChance(0.22) ? 2.0 : 0.0;
        for (const double Lane : { P.X, P.Y, P.Z, Size, N.X, N.Y, N.Z, Species }) Layout.Growth.push_back(static_cast<float>(Lane));
        ++Count;
    }
}

WreckPackage WreckBuilder::Build()
{
    MeasureMiddles();
    SettleSections();
    FellMasts();
    PlaceCells();
    StripTimbers();
    ShedFittings();
    TrimRigging();
    GrowColonies();
    Layout.Centre = Sections[static_cast<std::size_t>(MainSection)].Shift;
    return { std::move(V), std::move(Layout) };
}

} // namespace

WreckPackage ConstructWreck(const WreckSpecification& Specification, const GroundReader& Terrain) { return WreckBuilder(Specification, Terrain).Build(); }

} // namespace Frontier::GeometrySpace::Nautical
