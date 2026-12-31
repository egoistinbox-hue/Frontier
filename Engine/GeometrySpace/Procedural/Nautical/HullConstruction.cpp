/*============================================================================================================================================
                                                          HULLCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Strakes set out from the port lines, paired ribs trimmed around every opening, backbone, cambered decks, bulkheads, stairs and rails

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/HullConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    CONSTRUCTION PLAN
//------------------------------------------------------------------------------------------------------------------------

ConstructionPlan::ConstructionPlan(const VesselSpecification& Specification)
    : Form(Specification), Random(Specification.Seed * 7919 + static_cast<int64_t>(Specification.Key.size())), Ledger(Random.Derive(1))
{
    const VesselSpecification& S = Form.Spec;
    StationBins = std::max(10, static_cast<int>(RoundHalfUp(S.Length / 1.65)));
    GirthBins   = std::max(3, static_cast<int>(RoundHalfUp((S.Draft + S.Freeboard) / 1.35)));
    Bore        = 0.87 * S.CannonScale;
    SillRise    = Bore - 0.4 * S.CannonScale;
    HeadRise    = Bore + 0.42 * S.CannonScale;

    Decks.reserve(16u); // 🔴 Openings keep pointers into this list, so it must never reallocate
    Decks.push_back({ "W", DeckCategory::Weather, 0.0, 0.006, 0.982, {} });
    Weather = &Decks.front();
    for (int g = 1; g <= S.GunDecks; ++g) Decks.push_back({ "G" + std::to_string(g), DeckCategory::Gun, -g * S.DeckSpacing, 0.05, 0.93, {} });
    const double Berth = -(S.GunDecks + 1) * S.DeckSpacing;
    if (S.Freeboard + Berth + S.Draft > 2.3) Decks.push_back({ "B", DeckCategory::Berth, Berth, 0.14, 0.88, {} });
    Decks.push_back({ "H", DeckCategory::Hold, 0.0, 0.24, 0.8, -S.Draft + 0.85 });
    if (S.QuarterReach > 0.0) Decks.push_back({ "Q", DeckCategory::Quarter, S.QuarterRise, 0.004, S.QuarterReach, {} });
    if (S.PoopReach > 0.0) Decks.push_back({ "P", DeckCategory::Poop, S.QuarterRise + S.PoopRise, 0.004, S.PoopReach, {} });
    if (S.ForeRise > 0.0) Decks.push_back({ "F", DeckCategory::Fore, S.ForeRise, S.ForeReach, 0.982, {} });
    ArrangePorts();
    ArrangeHatches();
}

void ConstructionPlan::ArrangePorts()
{
    const VesselSpecification& S = Form.Spec;
    const auto Spread = [&](int Count, double a, double b, const DeckLevel& Deck, bool Lidded, double Scale, double Phase)
    {
        for (int i = 0; i < Count; ++i)
        {
            const double t = Blend(a, b, Count > 1 ? (i + Phase) / (Count - 1 + Phase) : 0.5), z = Floor(Deck, t) + 0.87 * Scale;
            Ports.push_back({ t, Form.Point(t, z).X, 0.42 * Scale, Deck.Offset + SillRise, Deck.Offset + HeadRise, &Deck, Lidded, Scale });
        }
    };
    for (const DeckLevel& Deck : Decks)
    {
        if (Deck.Category != DeckCategory::Gun) continue;
        const int g = -static_cast<int>(RoundHalfUp(Deck.Offset / S.DeckSpacing));
        Spread(S.PortsPerSide - (g == 1 && S.GunDecks > 1 ? 1 : 0), 0.12, 0.845, Deck, true, S.CannonScale * (g < S.GunDecks ? 0.94 : 1.0), g % 2 ? 0.0 : 0.5);
    }
    const double a = S.QuarterReach + 0.055, b = std::min(0.87, S.ForeReach - 0.05);
    if (S.WaistGuns > 0 && b > a) Spread(S.WaistGuns, a + 0.02, b, *Weather, false, S.CannonScale * 0.86, 0.0);
}

void ConstructionPlan::ArrangeHatches()
{
    const VesselSpecification& S = Form.Spec;
    const double Reach = 2.5 / S.Length;
    for (const double Wanted : { 0.66, 0.44 })
    {
        double t = std::max(Wanted, S.QuarterReach + 3.3 / S.Length);
        for (const MastSpecification& M : S.Masts)
        {
            if (std::abs(M.Station - t) < Reach) t = M.Station + (t >= M.Station ? Reach : -Reach);
        }
        if (t > std::min(0.86, S.ForeReach) - 1.6 / S.Length || t < S.QuarterReach + 1.6 / S.Length) continue;
        const double x = Form.Point(t, S.Freeboard).X;
        if (std::all_of(Hatches.begin(), Hatches.end(), [&](const HatchOpening& H) { return std::abs((H.x0 + H.x1) / 2.0 - x) > 3.0; }))
        {
            Hatches.push_back({ x - 0.95, x + 0.95, PlankWidth * (RoundHalfUp(Clamp(S.Breadth * 0.13, 0.7, 1.3) / PlankWidth) + 0.5) });
        }
    }
}

double ConstructionPlan::Floor(const DeckLevel& Deck, double t) const noexcept { return Deck.Flat ? *Deck.Flat : Form.Sheer(t) + Deck.Offset; }
double ConstructionPlan::Camber(double y, double b) const noexcept { return b > 0.2 ? 0.014 * Form.Spec.Breadth * (1.0 - std::min(1.0, (y / b) * (y / b))) : 0.0; }

double ConstructionPlan::FloorAt(const DeckLevel& Deck, double x, double y) const noexcept
{
    const double t = Clamp(Form.StationAt(x, Form.Spec.Freeboard + Deck.Offset), 0.0, 1.0), z = Floor(Deck, t);
    return z + Camber(y, Form.HalfBreadth(t, z));
}

const DeckLevel& ConstructionPlan::TopDeck(double t) const noexcept
{
    const DeckLevel* Best = Weather;
    for (const DeckLevel& Deck : Decks)
    {
        if (t >= Deck.Low && t <= Deck.High && !Deck.Flat && Deck.Offset > Best->Offset) Best = &Deck;
    }
    return *Best;
}

const DeckLevel* ConstructionPlan::QueryDeck(DeckCategory Category) const noexcept
{
    for (const DeckLevel& Deck : Decks)
    {
        if (Deck.Category == Category) return &Deck;
    }
    return nullptr;
}

int ConstructionPlan::Bin(double t) const noexcept { return static_cast<int>(Clamp(std::floor(t * StationBins), 0.0, StationBins - 1.0)); }

std::string ConstructionPlan::SkinKey(const Axis3& C) const
{
    const double t = Clamp(Form.StationAt(C.X, C.Z), 0.0, 1.0), v = Form.Relative(t, C.Z);
    if (v < 0.07 || std::abs(C.Y) < 0.2) return "K|" + std::to_string(Bin(t));
    const int j = v < 1.0 ? static_cast<int>(std::floor(v * GirthBins)) : GirthBins + static_cast<int>(std::floor((C.Z - Form.Sheer(t)) / 1.4));
    return (C.Y > 0.0 ? "S|P|" : "S|S|") + std::to_string(Bin(t)) + "|" + std::to_string(j);
}

std::string ConstructionPlan::KeelKey(const Axis3& C) const { return "K|" + std::to_string(Bin(Clamp(Form.StationAt(C.X, C.Z), 0.0, 1.0))); }

std::string ConstructionPlan::DeckKey(const DeckLevel& Deck, const Axis3& C) const
{
    const double t = Clamp(Form.StationAt(C.X, C.Z), 0.0, 1.0), b = std::max(0.3, Form.HalfBreadth(t, C.Z));
    const int    Patch = b < 1.4 ? 1 : static_cast<int>(Clamp(std::floor((C.Y / b + 1.0) * 2.0), 0.0, 3.0));
    return "D|" + Deck.Key + "|" + std::to_string(Bin(t)) + "|" + std::to_string(Patch);
}

void ConstructionPlan::Fasten(const std::string& KeyA, const std::string& KeyB, double Area, const Axis3& Place, const char* Label)
{
    const uint32_t A = Ledger.AcquireCell(KeyA), B = Ledger.AcquireCell(KeyB); // 🔴 Cell numbers follow this order
    Ledger.Fasten(A, B, Area, Place, Label);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PLANKING
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr Axis3 Up { 0.0, 0.0, 1.0 };
constexpr std::array<double, 2u> BothSides { 1.0, -1.0 };

enum class CoursePaint : uint8_t { Bottom, Side, Band, Wale, Upper, Castle };

struct Course
{
    std::function<double(double)>            Low {}, High {}; // [m] - Seam heights by station
    std::optional<std::array<double, 2u>>    Rise {};         // [m] - Offsets from the deck line when the seams run parallel to it
    double                                   Thick = 0.08;    // [m]
    CoursePaint                              Paint = CoursePaint::Side;
};

void ConstructStrakes(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const double Drop = S.GunDecks > 0 ? -S.GunDecks * S.DeckSpacing + Plan.SillRise - 0.2 : -S.Freeboard * 0.4, WaleLow = Drop - 0.46;
    std::vector<Course> Courses;

    // ① Below the main wale the seams split the girth evenly; above it every seam runs parallel to the ports it has to meet
    constexpr double Mid = 0.52;
    const double MidLow = F.KeelLine(Mid), MidHigh = F.Sheer(Mid) + WaleLow;
    const int    BottomCount = std::max(6, static_cast<int>(RoundHalfUp((F.HalfBreadth(Mid, MidHigh) + (MidHigh - MidLow) * 0.8) / 0.31)));
    const auto   Seam = [&F, WaleLow, BottomCount](int k) { return [&F, WaleLow, Share = k / static_cast<double>(BottomCount)](double t) { return F.GirthHeight(t, F.KeelLine(t) + 0.05, F.Sheer(t) + WaleLow, Share); }; };
    for (int r = 0; r < BottomCount; ++r) Courses.push_back({ Seam(r), Seam(r + 1), {}, r == 0 ? 0.13 : 0.085, CoursePaint::Bottom });

    std::vector<std::pair<double, CoursePaint>> Lines { { WaleLow, CoursePaint::Wale }, { Drop, CoursePaint::Side } };
    for (int g = S.GunDecks; g >= 1; --g)
    {
        const double o = -g * S.DeckSpacing;
        Lines.push_back({ o + Plan.SillRise, CoursePaint::Band });
        Lines.push_back({ o + Plan.HeadRise, CoursePaint::Side });
        if (g > 1)
        {
            Lines.push_back({ o + S.DeckSpacing + Plan.SillRise - 0.52, CoursePaint::Wale });
            Lines.push_back({ o + S.DeckSpacing + Plan.SillRise - 0.2, CoursePaint::Side });
        }
    }
    const double Ceiling = S.QuarterRise + S.PoopRise + S.SheerAft + 1.2;
    Lines.insert(Lines.end(), { { -0.18, CoursePaint::Wale }, { 0.1, CoursePaint::Upper }, { Plan.SillRise, CoursePaint::Upper }, { Plan.HeadRise, CoursePaint::Upper },
                                { std::max(S.Bulwark, Plan.HeadRise + 0.12), CoursePaint::Castle }, { std::max(S.Bulwark, S.QuarterRise) + S.PoopRise + 0.9, CoursePaint::Castle } });
    for (std::size_t i = 0u; i + 1u < Lines.size(); ++i)
    {
        const auto [a, Paint] = Lines[i];
        const double b = Lines[i + 1u].first;
        if (b - a < 0.04 || a > Ceiling) continue;
        const int n = std::max(1, static_cast<int>(RoundHalfUp((b - a) / (Paint == CoursePaint::Wale ? 0.24 : 0.27))));
        for (int k = 0; k < n; ++k)
        {
            const double o0 = Blend(a, b, k / static_cast<double>(n)), o1 = Blend(a, b, (k + 1) / static_cast<double>(n));
            Courses.push_back({ [&F, o0](double t) { return F.Sheer(t) + o0; }, [&F, o1](double t) { return F.Sheer(t) + o1; }, std::array<double, 2u> { o0, o1 }, Paint == CoursePaint::Wale ? 0.155 : 0.082, Paint });
        }
    }

    std::vector<double> Regular;
    const int Count = static_cast<int>(RoundHalfUp(S.Length / 0.95));
    for (int i = 0; i <= Count; ++i) Regular.push_back(i / static_cast<double>(Count));
    for (const double r : { S.QuarterReach, S.PoopReach, S.ForeReach })
    {
        if (r <= 0.02 || r >= 0.98) continue;
        for (int k = -2; k <= 6; ++k) Regular.push_back(Clamp(r + ((r == S.ForeReach ? -k : k) * 0.3) / S.Length, 0.0, 1.0));
    }

    L.Locate = Plan.NameSkin();
    const VesselPigments& g = S.Pigments;
    for (std::size_t Row = 0u; Row < Courses.size(); ++Row)
    {
        const Course& C = Courses[Row];
        std::vector<const PortOpening*> Pierced;
        for (const PortOpening& o : Plan.Ports)
        {
            if (C.Rise && o.Low < (*C.Rise)[1] - 0.02 && o.High > (*C.Rise)[0] + 0.02) Pierced.push_back(&o);
        }
        const auto Margin = [&](const PortOpening& o) { return o.Half / S.Length; };
        std::vector<double> Cuts;
        for (const double t : Regular)
        {
            if (std::all_of(Pierced.begin(), Pierced.end(), [&](const PortOpening* o) { return std::abs(t - o->t) > Margin(*o) + 0.004; })) Cuts.push_back(t);
        }
        for (const PortOpening* o : Pierced) Cuts.insert(Cuts.end(), { o->t - Margin(*o), o->t + Margin(*o) });
        std::stable_sort(Cuts.begin(), Cuts.end());

        for (const double Side : BothSides)
        {
            SeededStream R = Plan.Random.Derive(400.0 + static_cast<double>(Row) * 2.0 + (Side > 0.0 ? 1.0 : 0.0));
            RingList Rings;
            double Reach = 0.0, Goal = R.NextBetween(1.5, 8.0), Proud = 0.0;
            const auto Ring = [&](double t, double Shift) -> SectionRing
            {
                const double w  = LatticeNoise(t * S.Length * 0.55, static_cast<double>(Row) * 1.7, Side * 3.1, S.Seed) * 0.007, zl = C.Low(t) + 0.003;
                const double zh = std::max(zl + 0.02, std::min(C.High(t), F.TopLine(t)) - 0.003), c = std::min(0.013, (zh - zl) * 0.3), T = C.Thick + Proud + w;
                const Axis3  n0 = F.Outward(t, zl), n1 = F.Outward(t, zh), a = F.Point(t, zl), b = F.Point(t, zh), a2 = F.Point(t, zl + c), b2 = F.Point(t, zh - c);
                return SectionRing { a, Offset(a, n0, T - c), Offset(a2, n0, T), Offset(b2, n1, T), Offset(b, n1, T - c), b }.Transform([&](const Axis3& q) { return Mirror({ q.X + Shift, q.Y, q.Z }, Side); });
            };
            const auto Flush = [&]
            {
                if (Rings.size() > 1u)
                {
                    const double t = Plan.Station(Rings[0][0].X), z = Rings[0][2].Z;
                    const Axis3& Tint = C.Paint == CoursePaint::Wale ? g.Wale : C.Paint == CoursePaint::Band ? g.Band : C.Paint == CoursePaint::Upper ? g.Accent
                                      : C.Paint == CoursePaint::Castle ? (std::fmod(std::floor((z - F.Sheer(t) - S.Bulwark) / 0.54), 2.0) != 0.0 ? g.Band : g.Topside) : z < 0.25 ? g.Bottom : g.Topside;
                    const bool Repair = S.Weathering > 0.35 && R.NextChance(0.05 * S.Weathering);
                    L.Appear(C.Paint == CoursePaint::Wale || C.Paint == CoursePaint::Bottom ? Finish::Tarred : Repair ? Finish::Bare : Finish::Painted,
                             L.Vary(Repair ? Axis3 { 0.17, 0.11, 0.06 } : Tint, 0.1 + 0.16 * S.Weathering), Duty::Strake, 0.3 + 0.2 * (static_cast<double>(Row) / static_cast<double>(Courses.size())));
                    L.Timber(Rings, Rings[0][0].X);
                }
                Rings.clear();
                Reach = 0.0;
                Goal  = R.NextBetween(4.2, 8.4);
                Proud = R.NextSigned() * 0.005;
            };
            for (std::size_t i = 0u; i + 1u < Cuts.size(); ++i)
            {
                const double t0 = Cuts[i], t1 = Cuts[i + 1u], tm = (t0 + t1) / 2.0;
                if (t1 - t0 < 1.0e-4) continue;
                const double Low   = C.Low(tm);
                const bool   Clear = F.TopLine(tm) - Low > 0.06 && (!C.Rise || F.TopLine(t0) > C.Low(t0) + 0.03 || F.TopLine(t1) > C.Low(t1) + 0.03);
                if (!Clear || std::any_of(Pierced.begin(), Pierced.end(), [&](const PortOpening* o) { return std::abs(tm - o->t) < Margin(*o); }))
                {
                    Flush();
                    continue;
                }
                // Haunted hulls have sprung whole planks above the water, which shows the ribs behind
                if (S.Overgrowth > 0.6 && Rings.empty() && Low > 0.8 && C.Paint != CoursePaint::Wale && R.NextChance(0.035))
                {
                    ++i;
                    continue;
                }
                if (Rings.empty()) Rings.push_back(Ring(t0, 0.004));
                Reach += (t1 - t0) * S.Length;
                const bool Close = Reach > Goal;
                Rings.push_back(Ring(t1, Close ? -0.004 : 0.0));
                if (Close) Flush();
            }
            Flush();
        }
    }
}

// Bulwark lining, cap rails and mouldings that follow the swept sheer.
void ConstructTrim(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const double n = RoundHalfUp(S.Length / 0.55);
    L.Locate = Plan.NameSkin();
    for (const double Side : BothSides)
    {
        const auto Follow = [&](const std::function<double(double)>& Height, double Out, double a, double b, double Width, double Depth, Finish Surface, const Axis3& Tint, double Order)
        {
            const int m = std::max(2, static_cast<int>(RoundHalfUp((b - a) * n)));
            const PathList Path = TracePath(m + 1, [&](int i) { const double t = Blend(a, b, i / static_cast<double>(m)), z = Height(t); return Mirror(Offset(F.Point(t, z), F.Outward(t, z), Out), Side); });
            L.Appear(Surface, Tint, Duty::Rail, Order);
            L.Member(Path, Up, Width, Depth, std::min(Width, Depth) * 0.22, true);
        };
        Follow([&](double t) { return F.TopLine(t) + 0.035; }, -0.04, 0.0, 0.995, 0.36, 0.085, Finish::Dark, g.Trim * 0.35, 0.66);
        Follow([&](double t) { return F.TopLine(t) - 0.09; }, 0.1, 0.0, 0.99, 0.07, 0.07, Finish::Gilding, g.Trim, 0.67);
        Follow([&](double t) { return F.Sheer(t) + 0.13; }, 0.12, 0.0, 0.99, 0.1, 0.075, Finish::Gilding, g.Trim, 0.66);
        for (int d = 1; d <= S.GunDecks; ++d)
        {
            for (const double o : { Plan.SillRise - 0.03, Plan.HeadRise + 0.03 }) Follow([&](double t) { return F.Sheer(t) - d * S.DeckSpacing + o; }, 0.1, 0.01, 0.985, 0.06, 0.055, Finish::Painted, g.Trim, 0.65);
        }
        // Inner lining of the waist, split around the guns
        for (int r = 0; r < 4; ++r)
        {
            const double a = S.QuarterReach + 0.012, b = std::min(0.955, S.ForeReach - 0.012), z0 = 0.1 + r * 0.25, z1 = z0 + 0.243;
            const int    m = static_cast<int>(RoundHalfUp(((b - a) * S.Length) / 1.1));
            RingList Rings;
            const auto Flush = [&]
            {
                if (Rings.size() > 1u)
                {
                    L.Appear(Finish::Painted, L.Vary(g.Lining, 0.12), Duty::Rail, 0.52);
                    L.Timber(Rings);
                }
                Rings.clear();
            };
            for (int i = 0; i <= m; ++i)
            {
                const double t = Blend(a, b, i / static_cast<double>(m));
                if (std::any_of(Plan.Ports.begin(), Plan.Ports.end(), [&](const PortOpening& o) { return o.Deck == Plan.Weather && o.Low < z1 && o.High > z0 && std::abs(t - o.t) * S.Length < o.Half + 0.02; }))
                {
                    Flush();
                    continue;
                }
                const double za = F.Sheer(t) + z0, zb = F.Sheer(t) + z1;
                const Axis3  pa = F.Point(t, za), na = F.Outward(t, za), pb = F.Point(t, zb), nb = F.Outward(t, zb);
                Rings.push_back(SectionRing { Offset(pa, na, -0.27), Offset(pa, na, -0.23), Offset(pb, nb, -0.23), Offset(pb, nb, -0.27) }.Transform([&](const Axis3& p) { return Mirror(p, Side); }));
            }
            Flush();
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         RIBS
//------------------------------------------------------------------------------------------------------------------------

void ConstructRibs(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const int Count = static_cast<int>(RoundHalfUp(S.Length / 0.64));
    L.Locate = Plan.NameSkin();
    for (int i = 1; i < Count; ++i)
    {
        const double t = Clamp((i + Plan.Random.NextSigned() * 0.07) / Count, 0.012, 0.988), Sided = Plan.Random.NextBetween(0.095, 0.125), Low = F.KeelLine(t) + 0.1, High = F.TopLine(t) - 0.04;
        // 💡 Port trimmers: a rib that would stand in an opening is cut above and below it instead of crossing it
        std::vector<std::array<double, 2u>> Gaps, Pieces;
        for (const PortOpening& o : Plan.Ports)
        {
            if (std::abs(o.t - t) * S.Length < o.Half + Sided * 0.8) Gaps.push_back({ F.Sheer(t) + o.Low - 0.02, F.Sheer(t) + o.High + 0.02 });
        }
        std::stable_sort(Gaps.begin(), Gaps.end(), [](const auto& A, const auto& B) { return A[0] < B[0]; });
        double z = Low;
        for (const auto& [a, b] : Gaps)
        {
            if (a > z) Pieces.push_back({ z, a });
            z = b;
        }
        if (High > z) Pieces.push_back({ z, High });
        for (const double Side : BothSides)
        {
            for (const auto& Piece : Pieces)
            {
                const double a = Piece[0], b = Piece[1];
                const int    m = std::max(1, static_cast<int>(RoundHalfUp((b - a) / 0.62)));
                const RingList Rings = TraceRings(m + 1, [&](int k)
                {
                    const double h = Blend(a, b, k / static_cast<double>(m));
                    const Axis3  p = F.Point(t, h), n = F.Outward(t, h);
                    const double Deep = Blend(0.27, 0.13, SmoothRamp(Low, High, h)) * (1.0 + 0.1 * LatticeNoise(i * 3.1, h * 0.8, Side, S.Seed));
                    const Axis3  U = Unit(Axis3 { 1.0, 0.0, 0.0 } - Axis3 { n.X * n.X, n.X * n.Y, n.X * n.Z });
                    Axis3 Outer = Offset(p, n, -0.008), Inner = Offset(p, n, -Deep);
                    Inner.Y = std::max(0.03, Inner.Y);
                    Outer.Y = std::max(0.05, Outer.Y);
                    return SectionRing { Offset(Outer, U, -Sided), Offset(Outer, U, Sided), Offset(Offset(Inner, n, 0.025), U, Sided), Offset(Inner, U, Sided - 0.025), Offset(Inner, U, -Sided + 0.025), Offset(Offset(Inner, n, 0.025), U, -Sided) }
                        .Transform([&](const Axis3& q) { return Mirror(q, Side); });
                });
                L.Appear(Finish::Dark, L.Vary({ 0.115, 0.072, 0.04 }, 0.22), Duty::Rib, 0.08 + 0.16 * std::abs(t - 0.5) * 2.0);
                L.Timber(Rings);
            }
        }
    }
}

void ConstructBackbone(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    PathList Path, Inner;
    const int n = static_cast<int>(RoundHalfUp(S.Length / 1.5));
    L.Locate = Plan.NameKeel();
    for (int i = 0; i <= n; ++i)
    {
        const double t = i / static_cast<double>(n), z = F.KeelLine(t), x = F.Point(t, z).X;
        Path.push_back({ x, 0.0, z - 0.17 });
        if (t > 0.1 && t < 0.9) Inner.push_back({ x, 0.0, z + 0.34 });
    }
    L.Appear(Finish::Dark, { 0.085, 0.055, 0.032 }, Duty::Keel, 0.01);
    L.Member(Path, Up, 0.38, 0.46, 0.03, true);
    L.Appear(Finish::Dark, { 0.1, 0.066, 0.038 }, Duty::Keel, 0.26);
    L.Member(Inner, Up, 0.36, 0.34, 0.03, true);

    const double   Top  = F.TopLine(1.0) + 0.35, Tuck = F.KeelLine(0.0) + (F.Sheer(0.0) - F.KeelLine(0.0)) * 0.62;
    const PathList Stem = TracePath(17, [&](int i) -> Axis3 { const double z = Blend(F.KeelLine(1.0) - 0.3, Top, i / 16.0); return { F.StemLine(F.Relative(1.0, z)) + 0.13, 0.0, z }; });
    L.Appear(Finish::Tarred, S.Pigments.Wale, Duty::Keel, 0.05);
    L.Member(Stem, { 1, 0, 0 }, [](double s) { return 0.4 - 0.08 * s; }, 0.56, 0.04, true);
    const PathList Post = TracePath(10, [&](int i) -> Axis3 { const double z = Blend(F.KeelLine(0.0) - 0.35, Tuck, i / 9.0); return { F.CounterLine(F.Relative(0.0, z)) - 0.14, 0.0, z }; });
    L.Member(Post, { 1, 0, 0 }, 0.36, 0.5, 0.04, true);

    // Rudder hangs from the post on iron pintles
    L.Locate = [](const Axis3&) { return std::string("R|0"); };
    const auto Hinge = [&](double z) -> Axis3 { return { F.CounterLine(F.Relative(0.0, z)) - 0.44, 0.0, z }; };
    const RingList Rings = TraceRings(9, [&](int i) -> SectionRing
    {
        const double s = i / 8.0, z = Blend(F.KeelLine(0.0) - 0.2, Tuck + 0.5, s), x = Hinge(z).X, Wide = S.Draft * (0.36 - 0.24 * std::pow(s, 0.8));
        return { { x, -0.13, z }, { x, 0.13, z }, { x - Wide * 0.96, 0.075, z }, { x - Wide, 0.05, z }, { x - Wide, -0.05, z }, { x - Wide * 0.96, -0.075, z } };
    });
    L.Appear(Finish::Tarred, S.Pigments.Bottom, Duty::Keel, 0.62);
    L.Timber(Rings);
    L.Begin(FittingCategory::Ironwork);
    L.Appear(Finish::Iron, { 0.06, 0.055, 0.05 }, Duty::Fitting, 0.63);
    for (int i = 0; i < 4; ++i)
    {
        const double z = Blend(F.KeelLine(0.0) + 0.3, Tuck - 0.1, i / 3.0), w = S.Draft * (0.34 - 0.2 * (i / 3.0));
        const Axis3  h = Hinge(z);
        for (const double y : { 0.14, -0.14 }) L.Strut({ h.X + 0.45, y * 1.4, z }, { h.X - w * 0.75, y * 0.72, z }, Up, 0.03, 0.09, 0.005);
    }
    L.Finalize(90.0);
    Plan.Fasten("R|0", "K|0", 0.045, Hinge(-1.0), "Iron");
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         DECKS
//------------------------------------------------------------------------------------------------------------------------

void ConstructDeck(ConstructionPlan& Plan, const DeckLevel& D)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const bool   Fine = D.Category != DeckCategory::Hold && D.Category != DeckCategory::Berth;
    const double w = Fine ? PlankWidth : PlankWidth * 1.5, DeckHeight = S.Freeboard + D.Offset, zRef = D.Flat ? *D.Flat : DeckHeight;
    const double x0 = F.Point(D.Low, zRef).X + 0.06, x1 = F.Point(D.High, zRef).X, Order = D.Offset > 0.0 ? 0.56 : D.Offset < 0.0 || D.Flat ? 0.4 : 0.5;
    const int    n = std::max(3, static_cast<int>(RoundHalfUp((x1 - x0) / 1.1)));
    const std::vector<HatchOpening> Cut = D.Category == DeckCategory::Hold || D.Offset > 0.0 ? std::vector<HatchOpening> {} : Plan.Hatches;
    const auto Level = [&](double x) { return Plan.Floor(D, Clamp(F.StationAt(x, zRef), 0.0, 1.0)); };
    const auto Edge  = [&](double x) { return std::max(0.04, F.DeckBreadth(x, Level(x), D.Offset > 0.0 ? 0.2 : 0.26)); };
    double Most = 0.0;
    for (int i = 0; i <= n; ++i) Most = std::max(Most, Edge(Blend(x0, x1, i / static_cast<double>(n))));
    L.Locate = Plan.NameDeck(D);

    const int Rows = static_cast<int>(std::ceil(Most / w));
    for (int r = -Rows; r <= Rows; ++r)
    {
        const double a = (r - 0.5) * w + 0.0022, b = (r + 0.5) * w - 0.0022;
        SeededStream R = Plan.Random.Derive(9000.0 + r + static_cast<double>(D.Key[0]) * 300.0 + D.Offset * 10.0);
        std::vector<HatchOpening> Holes;
        for (const HatchOpening& h : Cut)
        {
            if (a > -h.Half - 0.01 && b < h.Half + 0.01) Holes.push_back(h);
        }
        std::vector<double> Marks;
        for (int i = 0; i <= n; ++i)
        {
            const double x = Blend(x0, x1, i / static_cast<double>(n));
            if (std::all_of(Holes.begin(), Holes.end(), [&](const HatchOpening& h) { return x < h.x0 - 0.2 || x > h.x1 + 0.2; })) Marks.push_back(x);
        }
        for (const HatchOpening& h : Holes) Marks.insert(Marks.end(), { h.x0, h.x1 });
        std::stable_sort(Marks.begin(), Marks.end());

        RingList Rings;
        double Reach = 0.0, Goal = R.NextBetween(1.0, 7.0);
        const auto Ring = [&](double x, double Shift) -> SectionRing
        {
            constexpr double c = 0.006, T = 0.075;
            const double e = Edge(x), z = Level(x), p = Clamp(a, -e, e), q = Clamp(b, -e, e), X = x + Shift;
            const auto   h = [&](double y) { return z + Plan.Camber(y, e + 0.3); };
            return { { X, p, h(p) - T }, { X, q, h(q) - T }, { X, q, h(q) - c }, { X, std::max(p, q - c), h(q) }, { X, std::min(q, p + c), h(p) }, { X, p, h(p) - c } };
        };
        const auto Flush = [&]
        {
            if (Rings.size() > 1u)
            {
                L.Appear(Finish::Deck, L.Vary(S.Pigments.Deck, 0.16), Duty::Deck, Order);
                L.Timber(Rings);
            }
            Rings.clear();
            Reach = 0.0;
            Goal  = R.NextBetween(4.0, 8.0);
        };
        for (std::size_t i = 0u; i + 1u < Marks.size(); ++i)
        {
            const double u = Marks[i], v = Marks[i + 1u], e = std::max(Edge(u), Edge(v)), m = (u + v) / 2.0;
            if (std::min(std::abs(a), std::abs(b)) > e - 0.02 || std::any_of(Holes.begin(), Holes.end(), [&](const HatchOpening& h) { return m > h.x0 && m < h.x1; }))
            {
                Flush();
                continue;
            }
            if (Rings.empty()) Rings.push_back(Ring(u, 0.002));
            Reach += v - u;
            const bool Close = Reach > Goal;
            Rings.push_back(Ring(v, Close ? -0.002 : 0.0));
            if (Close) Flush();
        }
        Flush();
    }

    // Waterway closes the deck edge against the ribs
    for (const double Side : BothSides)
    {
        const PathList Path = TracePath(n + 1, [&](int i) -> Axis3 { const double x = Blend(x0, x1, i / static_cast<double>(n)); return { x, Side * (Edge(x) + 0.05), Level(x) + 0.05 }; });
        L.Appear(Finish::Dark, S.Pigments.Lining * 0.6, Duty::Deck, Order + 0.01);
        L.Member(Path, Up, 0.22, 0.15, 0.02, true);
    }
    if (D.Category == DeckCategory::Hold) return;

    // Beams with hanging knees; a hatch turns one beam into two half beams
    const int Beams = std::max(2, static_cast<int>(RoundHalfUp((x1 - x0) / 1.3)));
    for (int i = 0; i <= Beams; ++i)
    {
        constexpr double Depth = 0.21;
        const double x = Blend(x0 + 0.2, x1 - 0.3, i / static_cast<double>(Beams)), e = Edge(x) + 0.08, z = Level(x);
        const auto   Hole = std::find_if(Cut.begin(), Cut.end(), [&](const HatchOpening& h) { return x > h.x0 - 0.1 && x < h.x1 + 0.1; });
        if (e < 0.5) continue;
        L.Appear(Finish::Dark, L.Vary({ 0.13, 0.082, 0.046 }, 0.18), Duty::Beam, Order - 0.12);
        const auto Lay = [&](double a, double b, int m)
        {
            L.Member(TracePath(m + 1, [&](int k) -> Axis3 { const double y = Blend(a, b, k / static_cast<double>(m)); return { x, y, z + Plan.Camber(y, e + 0.2) - 0.075 - Depth / 2.0 }; }), Up, 0.2, Depth, 0.015, true);
        };
        if (Hole != Cut.end())
        {
            Lay(-e, -Hole->Half - 0.06, 2);
            Lay(Hole->Half + 0.06, e, 2);
        }
        else Lay(-e, e, 4);
        for (const double Side : BothSides)
        {
            const double Drop = std::min(0.85, S.DeckSpacing * 0.4), y = e - 0.04, Foot = F.DeckBreadth(x, z - Drop - 0.2, 0.26);
            L.Timber(TraceRings(5, [&](int k)
            {
                const double s = k * 0.25;
                const Axis3  q { x + 0.17, Side * Blend(y - 0.75, std::min(y, Foot + 0.05), 1.0 - (1.0 - s) * (1.0 - s)), z - 0.29 - Drop * s * s };
                return TimberLedger::Section(q, { 1, 0, 0 }, Unit({ 0.0, Side * (s - 1.05), -s - 0.02 }), 0.06, 0.1, 0.012);
            }));
        }
    }

    // Pillars carry the beams along the centreline
    std::vector<const DeckLevel*> Lower;
    for (const DeckLevel& d : Plan.Decks)
    {
        if ((d.Flat ? *d.Flat : DeckHeight + d.Offset) < DeckHeight && &d != &D && d.Low < D.High) Lower.push_back(&d);
    }
    const auto Rank = [](const DeckLevel* d) { return d->Flat ? *d->Flat : d->Offset; };
    std::stable_sort(Lower.begin(), Lower.end(), [&](const DeckLevel* A, const DeckLevel* B) { return Rank(A) > Rank(B); });
    const auto Below = std::find_if(Lower.begin(), Lower.end(), [&](const DeckLevel* d) { return d->Flat || d->Offset < D.Offset; });
    if (Below != Lower.end() && D.Category != DeckCategory::Berth)
    {
        for (int i = 1; i < Beams; i += 2)
        {
            const double x = Blend(x0 + 0.2, x1 - 0.3, i / static_cast<double>(Beams)), t = F.StationAt(x, zRef);
            if (t < (*Below)->Low + 0.03 || t > (*Below)->High - 0.03) continue;
            if (std::any_of(Cut.begin(), Cut.end(), [&](const HatchOpening& h) { return x > h.x0 - 0.4 && x < h.x1 + 0.4; })) continue;
            if (std::any_of(S.Masts.begin(), S.Masts.end(), [&](const MastSpecification& M) { return std::abs(F.Point(M.Station, S.Freeboard).X - x) < 0.8; })) continue;
            const double Foot = Plan.FloorAt(**Below, x), Head = Level(x) - 0.22, h = Head - Foot;
            if (h < 1.0) continue;
            L.Begin(FittingCategory::Pillar);
            L.Appear(Finish::Dark, { 0.14, 0.09, 0.05 }, Duty::Beam, Order - 0.1);
            L.Lathe({ x, 0.0, Foot }, Up, { { 0.12, 0.0 }, { 0.12, 0.12 }, { 0.075, 0.2 }, { 0.09, h * 0.5 }, { 0.07, h - 0.16 }, { 0.11, h - 0.08 }, { 0.11, h } }, 12);
            L.Finalize(40.0);
        }
    }

    // Knees and waterway bolts join the deck to the side of the vessel
    for (int i = 0; i < Plan.StationBins; ++i)
    {
        const double t = (i + 0.5) / Plan.StationBins;
        if (t < D.Low || t > D.High) continue;
        const double z = Plan.Floor(D, t);
        const Axis3  p = F.Point(t, z);
        for (const double Side : BothSides) Plan.Fasten(Plan.DeckKey(D, { p.X, Side * (p.Y - 0.2), z }), Plan.SkinKey({ p.X, Side * p.Y, z - 0.02 }), 0.034, { p.X, Side * p.Y, z }, "Knee");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        JOINERY
//------------------------------------------------------------------------------------------------------------------------

// Boarded wall across the vessel, with panelled doors and leaded lights.
void ConstructBulkhead(ConstructionPlan& Plan, double x, const DeckLevel& Low, double Height, const std::vector<WallOpening>& Openings, const Axis3& Tint, double Facing, const std::string& Key)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    TimberLedger& L = Plan.Ledger;
    const double Foot = Plan.FloorAt(Low, x) - 0.05, Half = F.DeckBreadth(x, Foot + 0.4, 0.16);
    const int    Count = static_cast<int>(std::ceil((Half * 2.0) / 0.23));
    const double w = (Half * 2.0) / Count;
    const std::string PortKey = "B|" + Key + "|1", StarKey = "B|" + Key + "|0";
    L.Locate = [PortKey, StarKey](const Axis3& C) { return C.Y > 0.0 ? PortKey : StarKey; };
    for (int i = 0; i < Count; ++i)
    {
        const double y = -Half + (i + 0.5) * w, Top = Foot + Height;
        const auto   Hole = std::find_if(Openings.begin(), Openings.end(), [&](const WallOpening& o) { return y > o.y0 && y < o.y1; });
        std::vector<std::array<double, 2u>> Boards { { Foot, Top } };
        if (Hole != Openings.end()) Boards = { { Foot, Foot + Hole->z0 }, { Foot + Hole->z1, Top } };
        for (const auto& [a, b] : Boards)
        {
            if (b - a < 0.06) continue;
            L.Appear(Finish::Painted, L.Vary(Tint, 0.14), Duty::Stern, 0.55);
            const double k = Plan.Random.NextSigned() * 0.004;
            L.Timber({ TimberLedger::Section({ x + k, y, a }, { 1, 0, 0 }, { 0, 1, 0 }, 0.032, w / 2.0 - 0.003, 0.007), TimberLedger::Section({ x + k, y, b }, { 1, 0, 0 }, { 0, 1, 0 }, 0.032, w / 2.0 - 0.003, 0.007) });
        }
    }
    for (const double Side : BothSides)
    {
        const Axis3 Place { x, Side * Half, Foot + 1.0 }, Seat { x, Side * Half * 0.5, Foot };
        Plan.Fasten(Side > 0.0 ? PortKey : StarKey, Plan.SkinKey(Place), 0.03, Place, "Knee");
        Plan.Fasten(Side > 0.0 ? PortKey : StarKey, Plan.DeckKey(Low, Seat), 0.03, Seat, "Knee");
    }
    L.Begin(FittingCategory::Joinery);
    L.Appear(Finish::Gilding, S.Pigments.Trim, Duty::Stern, 0.57);
    L.Box({ x - 0.09, -Half, Foot + Height - 0.16 }, { x + 0.09, Half, Foot + Height }, 0.02);
    for (const WallOpening& o : Openings)
    {
        constexpr double f = 0.05;
        const double z0 = Foot + o.z0, z1 = Foot + o.z1;
        L.Appear(Finish::Painted, S.Pigments.Trim * 0.8, Duty::Stern, 0.57);
        for (const double y : { o.y0, o.y1 }) L.Box({ x - 0.075, y - f, z0 }, { x + 0.075, y + f, z1 + f }, 0.012);
        L.Box({ x - 0.085, o.y0 - 0.1, z1 }, { x + 0.085, o.y1 + 0.1, z1 + 0.11 }, 0.015);
        if (o.Glazed)
        {
            L.Box({ x - 0.085, o.y0 - 0.08, z0 - 0.07 }, { x + 0.085, o.y1 + 0.08, z0 }, 0.012);
            ConstructGlazing(L, { x, (o.y0 + o.y1) / 2.0, (z0 + z1) / 2.0 }, { 0, 1, 0 }, Up, (o.y1 - o.y0) / 2.0, (z1 - z0) / 2.0, 3, 4);
            continue;
        }
        const double Swing = 0.35 + Plan.Random.NextUnit() * 0.5, Wide = o.y1 - o.y0 - 0.1;
        const Axis3  X { Facing * std::sin(Swing), std::cos(Swing), 0.0 }, N { std::cos(Swing), -Facing * std::sin(Swing), 0.0 }, C = Offset({ x, o.y0 + 0.05, (z0 + z1) / 2.0 }, X, Wide / 2.0);
        L.Appear(Finish::Dark, { 0.12, 0.066, 0.03 }, Duty::Stern, 0.58);
        L.Block(C, Up, X, N, { (z1 - z0) / 2.0 - 0.015, Wide / 2.0, 0.03 });
        L.Appear(Finish::Iron, { 0.05, 0.047, 0.044 }, Duty::Fitting, 0.58);
        for (const double k : { -0.6, 0.6 }) L.Block(Offset(C, Up, (k * (z1 - z0)) / 2.0), X, Up, N, { Wide * 0.42, 0.035, 0.036 }, 0.004);
        L.Ring(Offset(Offset(C, X, Wide * 0.36), N, Facing * 0.04), N, 0.06, 0.011, 14, 6);
    }
    L.Finalize(140.0);
}

void ConstructStair(ConstructionPlan& Plan, const Axis3& Foot, const Axis3& Head, double Width)
{
    const VesselSpecification& S = Plan.Form.Spec;
    TimberLedger& L = Plan.Ledger;
    const int   Steps = std::max(3, static_cast<int>(RoundHalfUp((Head.Z - Foot.Z) / 0.23)));
    const Axis3 D = Unit({ Head.X - Foot.X, Head.Y - Foot.Y, 0.0 }), W { -D.Y, D.X, 0.0 };
    L.Begin(FittingCategory::Stair);
    L.Appear(Finish::Dark, { 0.13, 0.078, 0.04 }, Duty::Rail, 0.6);
    for (const double s : { -1.0, 1.0 }) L.Strut(Offset({ Foot.X, Foot.Y, Foot.Z + 0.02 }, W, (s * Width) / 2.0), Offset({ Head.X, Head.Y, Head.Z - 0.05 }, W, (s * Width) / 2.0), Up, 0.055, 0.27, 0.012);
    L.Appear(Finish::Deck, S.Pigments.Deck, Duty::Rail, 0.6);
    for (int i = 1; i < Steps; ++i) L.Block(Between(Foot, Head, i / static_cast<double>(Steps)), W, D, Up, { Width / 2.0, 0.13, 0.022 }, 0.008);
    L.Appear(Finish::Dark, S.Pigments.Trim * 0.5, Duty::Rail, 0.62);
    for (const double s : { -1.0, 1.0 })
    {
        const auto At = [&](double k, double h) { return Offset(Offset(Between(Foot, Head, k), W, (s * Width) / 2.0), Up, h); };
        for (const double k : { 0.06, 0.5, 0.94 }) L.Lathe(At(k, 0.0), Up, { { 0.035, 0.0 }, { 0.035, 0.14 }, { 0.02, 0.2 }, { 0.034, 0.42 }, { 0.018, 0.68 }, { 0.03, 0.86 } }, 10);
        L.Strut(At(0.0, 0.88), At(1.0, 0.88), Up, 0.075, 0.055, 0.015);
    }
    L.Finalize(80.0);
}

void ConstructCastles(ConstructionPlan& Plan)
{
    const HullForm& F = Plan.Form;
    const VesselSpecification& S = F.Spec;
    const VesselPigments& g = S.Pigments;
    TimberLedger& L = Plan.Ledger;
    const DeckLevel *Q = Plan.QueryDeck(DeckCategory::Quarter), *Poop = Plan.QueryDeck(DeckCategory::Poop), *Fore = Plan.QueryDeck(DeckCategory::Fore), &W = *Plan.Weather;

    const auto RailSides = [&](const DeckLevel& D, double a, double b)
    {
        for (const double s : BothSides)
        {
            const int n = std::max(2, static_cast<int>(RoundHalfUp(((b - a) * S.Length) / 1.05)));
            L.Locate = Plan.NameSkin();
            ConstructBalustrade(Plan, TracePath(n + 1, [&](int i) -> Axis3
            {
                const double t = Blend(a, b, i / static_cast<double>(n)), z = F.TopLine(t) + 0.08;
                const Axis3  p = F.Point(t, z);
                return { p.X, s * (p.Y - 0.04), z };
            }), D.Category == DeckCategory::Poop ? 0.44 : 0.5, 0.3, g.Trim);
        }
    };

    // Forward face of a castle, its doors, and stairs that reach the opening in the rail
    const auto CloseFace = [&](const DeckLevel& D, const DeckLevel& Under, double t, const std::string& Key, bool Lights)
    {
        const double x = F.Point(t, S.Freeboard).X, Height = D.Offset - Under.Offset - 0.02, Half = F.DeckBreadth(x, Plan.FloorAt(Under, x) + 0.5, 0.16), Forward = D.Category == DeckCategory::Fore ? -1.0 : 1.0;
        const double Door = std::min(1.72, Height - 0.24);
        std::vector<WallOpening> Doors;
        if (Half > 2.5)
        {
            for (const double s : { -1.0, 1.0 }) Doors.push_back({ s * Half * 0.27 - 0.38, s * Half * 0.27 + 0.38, 0.06, Door, false });
            if (Lights) Doors.push_back({ -0.42, 0.42, 0.75, Door - 0.05, true });
            if (Half > 3.6)
            {
                for (const double s : { -1.0, 1.0 }) Doors.push_back({ s * Half * 0.62 - 0.36, s * Half * 0.62 + 0.36, 0.75, Door - 0.05, true });
            }
        }
        else Doors.push_back({ -0.4, 0.4, 0.06, Door, false });
        ConstructBulkhead(Plan, x, Under, Height, Doors, g.Band, Forward, Key);

        constexpr double Wide = 0.82;
        const double y = Half - Wide / 2.0 - 0.42, Run = Height * 0.72, Above = Plan.FloorAt(D, x - Forward * 0.1);
        if (Half <= 1.9)
        {
            L.Locate = Plan.NameDeck(D);
            return;
        }
        L.Locate = Plan.NameDeck(Under);
        for (const double s : Half > 2.7 ? std::vector<double> { 1.0, -1.0 } : std::vector<double> { 1.0 }) ConstructStair(Plan, { x + Forward * (Run + 0.12), s * y, Plan.FloorAt(Under, x + Forward * Run, y) }, { x + Forward * 0.08, s * y, Above }, Wide);
        L.Locate = Plan.NameDeck(D);
        const double Rail = y - Wide / 2.0 - 0.05, xr = x - Forward * 0.1;
        const int    m = std::max(2, static_cast<int>(RoundHalfUp((Rail * 2.0) / 1.2)));
        ConstructBalustrade(Plan, TracePath(m + 1, [&](int i) -> Axis3 { const double u = Blend(-Rail, Rail, i / static_cast<double>(m)); return { xr, u, Plan.FloorAt(D, xr, u) }; }), 0.86, 0.26, g.Trim);
    };
    if (Q)
    {
        RailSides(*Q, std::max(0.012, S.PoopReach + 0.035), S.QuarterReach - 0.012);
        CloseFace(*Q, W, S.QuarterReach, "Q", true);
    }
    if (Poop && Q)
    {
        RailSides(*Poop, 0.012, S.PoopReach - 0.012);
        CloseFace(*Poop, *Q, S.PoopReach, "P", true);
    }
    if (Fore)
    {
        RailSides(*Fore, S.ForeReach + 0.012, 0.955);
        CloseFace(*Fore, W, S.ForeReach, "F", false);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Leaded glass in a plane: lit pane, stout surround, square cames.
void ConstructGlazing(TimberLedger& L, const Axis3& C, const Axis3& X, const Axis3& Z, double a, double b, int Columns, int Rows, bool Arched)
{
    constexpr int n = 10;
    const Axis3 N = Unit(Cross(X, Z));
    const auto  Top = [&](double x) { return Arched ? b - (x / a) * (x / a) * a * 0.62 : b; };
    L.Appear(Finish::Lit, { 0.62, 0.36, 0.12 }, Duty::Stern, 0.6);
    const uint32_t First = L.Lanes.CountVertices();
    for (int i = 0; i <= n; ++i)
    {
        const double u = Blend(-a, a, i / static_cast<double>(n));
        for (const double w : { -b, Top(u) }) L.AppendVertex(Offset(Offset(C, X, u), Z, w), N, u, w);
    }
    for (uint32_t i = 0u; i < static_cast<uint32_t>(n); ++i)
    {
        const uint32_t k = First + i * 2u;
        L.AppendTriangle(k, k + 2u, k + 3u);
        L.AppendTriangle(k, k + 3u, k + 1u);
    }
    L.Appear(Finish::Iron, { 0.045, 0.042, 0.04 }, Duty::Fitting, 0.6);
    for (int i = 1; i < Columns; ++i)
    {
        const double u = Blend(-a, a, i / static_cast<double>(Columns));
        L.Strut(Offset(Offset(C, X, u), Z, -b), Offset(Offset(C, X, u), Z, Top(u)), N, 0.018, 0.03, 0.003);
    }
    for (int i = 1; i < Rows; ++i)
    {
        const double w = Blend(-b, b, i / static_cast<double>(Rows)), Reach = Arched && w > Top(a) ? a * std::sqrt(std::max(0.02, (b - w) / (a * 0.62))) : a;
        L.Strut(Offset(Offset(C, X, -Reach), Z, w), Offset(Offset(C, X, Reach), Z, w), N, 0.018, 0.026, 0.003);
    }
}

// Turned balusters between newels, following any path.
void ConstructBalustrade(ConstructionPlan& Plan, const PathList& Path, double Height, double Pitch, const Axis3& Tint, double Order)
{
    if (Path.size() < 2u) return;
    TimberLedger& L = Plan.Ledger;
    const double  k = Height / 0.52;
    for (std::size_t i = 0u; i + 1u < Path.size(); ++i)
    {
        const Axis3 A = Path[i], B = Path[i + 1u];
        const int   n = std::max(1, static_cast<int>(RoundHalfUp(std::hypot(B.X - A.X, B.Y - A.Y) / Pitch)));
        L.Begin(FittingCategory::Balustrade);
        L.Appear(Finish::Painted, Tint, Duty::Rail, Order);
        for (int j = 0; j < n; ++j) L.Lathe(Between(A, B, (j + 0.5) / n), Up, { { 0.036, 0.0 }, { 0.036, 0.06 * k }, { 0.019, 0.1 * k }, { 0.044, 0.22 * k }, { 0.017, 0.37 * k }, { 0.032, 0.43 * k }, { 0.032, 0.5 * k } }, 9);
        L.Appear(Finish::Dark, Tint * 0.45, Duty::Rail, Order);
        L.Strut({ A.X, A.Y, A.Z + Height + 0.02 }, { B.X, B.Y, B.Z + Height + 0.02 }, Up, 0.17, 0.075, 0.018);
        if (i == 0u || i + 2u == Path.size() || i % 3u == 0u)
        {
            const Axis3 E = i + 2u == Path.size() ? B : A;
            L.Appear(Finish::Gilding, Tint, Duty::Rail, Order);
            L.Box({ E.X - 0.065, E.Y - 0.065, E.Z - 0.03 }, { E.X + 0.065, E.Y + 0.065, E.Z + Height + 0.12 }, 0.014);
            L.Ball({ E.X, E.Y, E.Z + Height + 0.2 }, 0.085, 14, 9);
        }
        L.Finalize(18.0);
    }
}

void ConstructHull(ConstructionPlan& Plan)
{
    ConstructBackbone(Plan);
    ConstructRibs(Plan);
    for (const DeckLevel& Deck : Plan.Decks) ConstructDeck(Plan, Deck);
    ConstructStrakes(Plan);
    ConstructTrim(Plan);
    ConstructCastles(Plan);
}

} // namespace Frontier::GeometrySpace::Nautical
