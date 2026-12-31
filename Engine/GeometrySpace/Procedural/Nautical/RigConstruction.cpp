/*============================================================================================================================================
                                                          RIGCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Built masts with doublings, tops and caps, braced yards, gaffs, lateen spars, sail plan, deadeyed shrouds with ratlines, stays and running rigging

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/RigConstruction.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                         LAYOUT
//------------------------------------------------------------------------------------------------------------------------

constexpr Axis3  Up { 0.0, 0.0, 1.0 };
constexpr Axis3  Iron { 0.05, 0.046, 0.043 };
constexpr double SegmentLength = 1.7; // [m] - Mast cells
constexpr std::array<double, 2u> BothSides { 1.0, -1.0 };
constexpr std::array<double, 5u> HeadSeats { 0.93, 0.5, 0.0, -0.5, -0.93 };

struct YardLayout
{
    double Height = 0.0, Half = 0.0; // [m]
    Axis3  Centre {}, Axis {};
    char   Tag    = 'Y';
    int    Mast   = 0, Number = 0;

    [[nodiscard]] std::string Key(double u) const { return std::string(1u, Tag) + "|" + std::to_string(Mast) + "|" + std::to_string(Number) + "|" + std::to_string(static_cast<int>(Clamp(std::floor((u + 1.0) * 2.5), 0.0, 4.0))); }
    [[nodiscard]] Axis3       At(double u) const { return Offset(Centre, Axis, u * Half); }
};

struct MastLayout
{
    MastSpecification       M {};
    int                     Number = 0;
    Axis3                   Foot {}, Dir {};
    double                  Girth = 0.0, Below = 0.0, TopAt = 0.0, TopHalf = 0.0; // [m]
    std::vector<YardLayout> Yards {};

    [[nodiscard]] Axis3       At(double h, double Fore = 0.0) const { return { Foot.X + Dir.X * h + Fore, Foot.Y, Foot.Z + Dir.Z * h }; }
    [[nodiscard]] std::string Key(double h) const { return MastKey(Number, Below, h); }
    [[nodiscard]] static std::string MastKey(int Number, double Below, double h) { return "M|" + std::to_string(Number) + "|" + std::to_string(std::max(0, static_cast<int>(std::floor((h + Below) / SegmentLength)))); }
};

struct RailPoint { Axis3 Place {}; std::string Key {}; };

class RigBuilder
{
public:
    explicit RigBuilder(ConstructionPlan& Construction) : Plan(Construction), F(Construction.Form), S(Construction.Form.Spec), L(Construction.Ledger) {}

    void ConstructMasts();
    void ConstructBowsprit();
    void ConstructSails();
    void ConstructStanding();
    void ConstructRunning();

    std::vector<MastLayout> Masts {};

private:
    uint32_t Rope(StrandCategory Category, const Axis3& A, const std::string& KeyA, const Axis3& B, const std::string& KeyB, double Slack, double Radius, double Order = 0.89)
    {
        const uint32_t CellA = L.AcquireCell(KeyA), CellB = L.AcquireCell(KeyB);
        return L.Strand(Category, A, CellA, B, CellB, Slack, Radius, Order);
    }
    [[nodiscard]] RailPoint Rail(double x, double s, double Rise) const
    {
        const double t = Clamp(Plan.Station(x), 0.01, 0.985), z = F.TopLine(t) + Rise;
        const Axis3  p = Mirror(F.Point(t, z), s);
        return { { p.X, p.Y - s * 0.1, p.Z }, Plan.SkinKey({ p.X, p.Y, z - 0.2 }) };
    }
    [[nodiscard]] Axis3       BowPoint(double k) const { return Offset(BowRoot, BowDir, 2.4 + (S.Bowsprit + S.Jibboom) * k); }
    [[nodiscard]] std::string BowKey(const Axis3& p) const { return "J|" + std::to_string(static_cast<int>(Clamp(std::floor(((p.X - BowRoot.X) / BowDir.X) / 2.1), 0.0, 9.0))); }
    [[nodiscard]] double      TallestMast() const { double Most = 0.0; for (const MastLayout& m : Masts) Most = std::max(Most, m.M.Height); return Most; }

    void       ConstructMastFurniture(const MastLayout& m, double Top, bool Tall, double j);
    YardLayout ConstructYard(MastLayout& m, int Number, const Axis3& Centre, const Axis3& Axis, double Half, double Radius, double Height, char Tag = 'Y');
    void       HangCanvas(SailCategory Category, const std::array<Axis3, 4u>& Corners, const std::array<std::string, 4u>& Keys, const std::vector<std::string>& HeadKeys, int Mast, double Depth, double Order, SailSign Sign = SailSign::Plain, std::optional<Axis3> Tint = {});
    void       ConstructSquareSails(MastLayout& m, bool Main, const Axis3& Axis);
    void       ConstructGaff(const MastLayout& m, bool Spanker);
    void       ConstructLateen(MastLayout& m);
    void       ConstructHeadsails();
    void       ConstructEnsigns(const MastLayout& Main);
    void       ConstructSpritsail();

    ConstructionPlan&          Plan;
    const HullForm&            F;
    const VesselSpecification& S;
    TimberLedger&              L;
    Axis3  BowRoot {}, BowDir { 1.0, 0.0, 0.0 };
    double BowLength = 1.0; // [m]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                          MASTS
//------------------------------------------------------------------------------------------------------------------------

void RigBuilder::ConstructMasts()
{
    Masts.reserve(S.Masts.size());
    for (std::size_t Number = 0u; Number < S.Masts.size(); ++Number)
    {
        const MastSpecification& M = S.Masts[Number];
        const DeckLevel& D = Plan.TopDeck(M.Station);
        const double x = F.Point(M.Station, S.Freeboard).X, Foot = Plan.FloorAt(D, x), Below = Foot - (-S.Draft + 0.5), Top = M.Rig == MastRig::Square ? 0.415 : 0.6;
        const double Girth = (0.075 + M.Height * 0.0098) * (M.Rig == MastRig::Lateen ? 1.18 : 1.0);
        const Axis3  Dir { -std::sin(M.Rake), 0.0, std::cos(M.Rake) };
        Masts.push_back({ M, static_cast<int>(Number), { x, 0.0, Foot }, Dir, Girth, Below, M.Height * Top, 0.55 + Girth * 1.9, {} });
        const MastLayout& m = Masts.back();
        L.Locate = [Index = m.Number, Below, Foot, Rise = Dir.Z](const Axis3& C) { return MastLayout::MastKey(Index, Below, (C.Z - Foot) / Rise); };
        const auto Pole = [&](double h0, double h1, double r0, double r1, double Fore, const Axis3& Tint, double Order)
        {
            L.Appear(Finish::Spar, L.Vary(Tint, 0.08), Duty::Spar, Order);
            L.Spar(m.At(h0, Fore), m.At(h1, Fore), r0, r1, std::max(2, static_cast<int>(RoundHalfUp((h1 - h0) / 1.15))), 22, true, 0.012);
        };
        const double H = M.Height, j = Girth * 1.35; // Doubling: each upper mast stands ahead of the one below, held by the top and the cap
        const Axis3  Dark = S.Pigments.Spar * 0.8;
        const bool   Tall = M.Rig == MastRig::Square && M.Yards > 2;
        Pole(-Below, H * (Top + 0.065), Girth * 1.04, Girth * 0.8, 0.0, S.Pigments.Spar, 0.74);
        if (Tall)
        {
            Pole(H * (Top - 0.012), H * 0.765, Girth * 0.62, Girth * 0.45, j, Dark, 0.77);
            Pole(H * 0.705, H, Girth * 0.36, Girth * 0.13, j * 1.65, Dark, 0.79);
        }
        else Pole(H * (Top - 0.012), H, Girth * 0.55, Girth * 0.14, j, Dark, 0.78);
        ConstructMastFurniture(m, Top, Tall, j);

        // The mast is wedged at each deck and stepped on the keelson
        Plan.Fasten(m.Key(-Below + 0.4), Plan.KeelKey({ x, 0.0, -S.Draft }), 0.2, m.At(-Below), "Step");
        for (const DeckLevel& Deck : Plan.Decks)
        {
            if (Deck.Flat || M.Station < Deck.Low || M.Station > Deck.High) continue;
            const double z = Plan.FloorAt(Deck, x);
            Plan.Fasten(m.Key((z - Foot) / Dir.Z), Plan.DeckKey(Deck, { x, 0.3, z - 0.05 }), 0.12, { x, 0.0, z }, "Partner");
        }
    }
}

void RigBuilder::ConstructMastFurniture(const MastLayout& m, double Top, bool Tall, double j)
{
    const double H = m.M.Height, G = m.Girth, r = m.TopHalf;
    const Axis3  Trim = S.Pigments.Trim, Seat = m.At(m.TopAt), Timber { 0.12, 0.075, 0.04 }, Black { 0.1, 0.062, 0.034 };
    for (double h = 1.1; h < m.TopAt - 0.7; h += 1.25)
    {
        const double q = Blend(G, G * 0.82, h / m.TopAt) + 0.012;
        L.Begin(FittingCategory::MastBand);
        L.Appear(Finish::Iron, Iron, Duty::Spar, 0.75);
        L.Lathe(m.At(h), m.Dir, { { q, -0.05 }, { q + 0.018, -0.045 }, { q + 0.018, 0.045 }, { q, 0.05 } }, 22);
        L.Finalize(9.0);
    }
    L.Begin(FittingCategory::MastCollar);
    L.Appear(Finish::Dark, Timber, Duty::Spar, 0.75);
    L.Lathe(m.At(0.02), Up, { { G + 0.17, -0.04 }, { G + 0.17, 0.05 }, { G + 0.09, 0.13 }, { G - 0.01, 0.15 } }, 22);
    L.Finalize(40.0, false, m.At(0.3));

    if (m.M.Top == MastTop::Platform)
    {
        L.Begin(FittingCategory::FightingTop);
        L.Appear(Finish::Dark, Timber, Duty::Spar, 0.8);
        for (const double s : BothSides)
        {
            L.Strut(Offset(Seat, { -1, 0, 0 }, r * 0.86), Offset(Seat, { 1, 0, 0 }, r * 0.9), Up, 0.12, 0.2, 0.02);
            L.Strut({ Seat.X - r * 0.86, s * (G + 0.05), Seat.Z - 0.12 }, { Seat.X + r * 0.9, s * (G + 0.05), Seat.Z - 0.12 }, Up, 0.12, 0.2, 0.02);
        }
        for (const double x : { -0.42, 0.42 }) L.Strut({ Seat.X + x * r, -r * 1.02, Seat.Z - 0.0 }, { Seat.X + x * r, r * 1.02, Seat.Z - 0.0 }, Up, 0.12, 0.13, 0.02);
        constexpr int n = 13;
        L.Appear(Finish::Deck, S.Pigments.Deck, Duty::Spar, 0.8);
        for (int i = 0; i < n; ++i)
        {
            const double y = Blend(-r, r, (i + 0.5) / n), a = y / r, Fore = r * std::sqrt(std::max(0.05, 1.0 - 0.8 * a * a));
            const auto   Plank = [&](double x0, double x1) { if (x1 > x0) L.Box({ Seat.X + x0, y - r / n + 0.006, Seat.Z + 0.07 }, { Seat.X + x1, y + r / n - 0.006, Seat.Z + 0.125 }, 0.01); };
            if (std::abs(y) < G * 1.5)
            {
                Plank(-r * 0.8, -G * 1.35);
                Plank(j + G * 0.9, Fore);
            }
            else Plank(-r * 0.8, Fore);
        }
        PathList Rim { { Seat.X - r * 0.82, -r, Seat.Z + 0.13 } };
        for (int i = 0; i <= 22; ++i)
        {
            const double a = Blend(-1.0, 1.0, i / 22.0);
            Rim.push_back({ Seat.X + r * std::sqrt(std::max(0.05, 1.0 - 0.8 * a * a)), a * r, Seat.Z + 0.13 });
        }
        Rim.push_back({ Seat.X - r * 0.82, r, Seat.Z + 0.13 });
        L.Appear(Finish::Dark, Trim * 0.5, Duty::Spar, 0.8);
        L.Sweep(Rim, 0.05, 8);
        PathList Handrail = Rim;
        for (Axis3& p : Handrail) p.Z += 0.82;
        L.Sweep(Handrail, 0.035, 8);
        for (std::size_t i = 0u; i < Rim.size(); i += 3u) L.Rod(Rim[i], Handrail[i], 0.024, 7);
        L.Rod(Rim.back(), Handrail.back(), 0.024, 7);
        L.Appear(Finish::Cordage, { 0.15, 0.115, 0.07 }, Duty::Rig, 0.8);
        for (std::size_t i = 0u; i + 1u < Rim.size(); ++i)
        {
            L.Rod(Rim[i], Handrail[i + 1u], 0.008, 4);
            L.Rod(Rim[i + 1u], Handrail[i], 0.008, 4);
        }
        L.Finalize(420.0, false, Seat);
    }
    else if (m.M.Top == MastTop::Basket) // Crow's nest coopered like a cask
    {
        const double q = r * 0.78;
        L.Begin(FittingCategory::CrowsNest);
        for (int i = 0; i < 18; ++i)
        {
            const double θ = ((i + 0.5) / 18.0) * τ;
            const Axis3  d { std::cos(θ), std::sin(θ), 0.0 };
            L.Appear(Finish::Dark, L.Vary({ 0.13, 0.08, 0.04 }, 0.2), Duty::Spar, 0.8);
            L.Loft(TraceRings(3, [&](int Step) { const double k = Step * 0.5; return TimberLedger::Section({ Seat.X + d.X * q * (0.86 + 0.2 * k), d.Y * q * (0.86 + 0.2 * k), Seat.Z + k * 1.12 }, { -d.Y, d.X, 0.0 }, d, (q * π) / 18.6, 0.022, 0.006); }));
        }
        L.Appear(Finish::Deck, S.Pigments.Deck, Duty::Spar, 0.8);
        L.Lathe({ Seat.X, 0.0, Seat.Z }, Up, { { G, -0.05 }, { q * 0.86, -0.05 }, { q * 0.86, 0.03 }, { G * 0.7, 0.03 } }, 24);
        L.Appear(Finish::Iron, Iron, Duty::Spar, 0.8);
        for (const double k : { 0.14, 0.62, 1.05 }) L.Ring({ Seat.X, 0.0, Seat.Z + k }, Up, q * (0.86 + 0.2 * (k / 1.12)) + 0.03, 0.022, 30, 6);
        L.Finalize(190.0, false, Seat);
    }

    const auto Cap = [&](double h, double w, double Fore)
    {
        const Axis3 c = m.At(h);
        L.Begin(FittingCategory::MastCap);
        L.Appear(Finish::Dark, Black, Duty::Spar, 0.8);
        L.Box({ c.X - w * 1.3, -w * 1.15, c.Z - 0.1 }, { c.X + Fore + w * 1.1, w * 1.15, c.Z + 0.12 }, 0.03);
        L.Finalize(55.0, false, c);
    };
    Cap(H * (Top + 0.062), G, j);
    if (Tall)
    {
        Cap(H * 0.762, G * 0.62, j * 1.65);
        const Axis3 c = m.At(H * 0.71, j);
        L.Begin(FittingCategory::Crosstrees);
        L.Appear(Finish::Dark, Black, Duty::Spar, 0.8);
        for (const double x : { -0.3, 0.3 }) L.Strut({ c.X + x, -r * 0.66, c.Z }, { c.X + x, r * 0.66, c.Z }, Up, 0.08, 0.1, 0.015);
        for (const double y : { -0.2, 0.2 }) L.Strut({ c.X - 0.45, y, c.Z - 0.08 }, { c.X + 0.45, y, c.Z - 0.08 }, Up, 0.07, 0.1, 0.015);
        L.Finalize(45.0, false, c);
    }
    L.Begin(FittingCategory::Truck);
    L.Appear(Finish::Gilding, Trim, Duty::Spar, 0.8);
    L.Ball(m.At(H + 0.05, Tall ? j * 1.65 : j), Axis3 { 0.12, 0.12, 0.07 }, 14, 8);
    L.Finalize(4.0, false, m.At(H - 0.2));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        BOWSPRIT
//------------------------------------------------------------------------------------------------------------------------

void RigBuilder::ConstructBowsprit()
{
    const double a = S.BowspritPitch, x = F.StemLine(1.0), r = 0.1 + S.Bowsprit * 0.0165;
    BowRoot   = { x - 2.4, 0.0, F.Sheer(0.96) + 0.62 - 2.4 * std::tan(a) + 1.0 };
    BowDir    = { std::cos(a), 0.0, std::sin(a) };
    BowLength = S.Bowsprit + 2.4;
    const Axis3 D = BowDir, Root = BowRoot, Lift { -D.Z, 0.0, D.X };
    L.Locate = [this](const Axis3& C) { return BowKey(C); };
    L.Appear(Finish::Spar, S.Pigments.Spar, Duty::Spar, 0.81);
    L.Spar(Root, Offset(Root, D, BowLength), r, r * 0.62, static_cast<int>(RoundHalfUp(BowLength / 1.05)), 22, true);
    if (S.Jibboom > 0.0)
    {
        const Axis3 A = Offset(Offset(Root, D, BowLength * 0.74), Lift, r * 1.5);
        L.Appear(Finish::Spar, S.Pigments.Spar * 0.8, Duty::Spar, 0.82);
        L.Spar(A, Offset(A, D, BowLength * 0.26 + S.Jibboom), r * 0.55, r * 0.24, static_cast<int>(RoundHalfUp((BowLength * 0.26 + S.Jibboom) / 1.1)), 16, true);
    }
    Plan.Fasten("J|0", Plan.KeelKey({ x - 0.7, 0.0, F.Sheer(0.97) }), 0.2, Root, "Gammon");
    Plan.Fasten("J|1", Plan.KeelKey({ x - 0.4, 0.0, F.Sheer(0.99) }), 0.14, Offset(Root, D, 2.4), "Gammon");
    for (double h = 3.3; h < BowLength * 0.72; h += 1.2)
    {
        const double q = Blend(r, r * 0.62, h / BowLength) + 0.01;
        L.Begin(FittingCategory::BowspritBand);
        L.Appear(Finish::Iron, Iron, Duty::Spar, 0.82);
        L.Lathe(Offset(Root, D, h), D, { { q, -0.045 }, { q + 0.016, -0.04 }, { q + 0.016, 0.04 }, { q, 0.045 } }, 20);
        L.Finalize(6.0);
    }
    L.Begin(FittingCategory::BowspritIron);
    L.Appear(Finish::Cordage, { 0.13, 0.1, 0.06 }, Duty::Rig, 0.83);
    for (int i = 0; i < 9; ++i) L.Ring(Offset(Root, D, 2.72 + i * 0.055), D, r + 0.02, 0.026, 20, 6);
    L.Appear(Finish::Dark, { 0.1, 0.062, 0.034 }, Duty::Spar, 0.82);
    const Axis3 Cap = Offset(Root, D, BowLength - 0.1);
    L.Block(Offset(Cap, Lift, r * 0.75), D, { 0, 1, 0 }, Lift, { 0.12, r * 1.05, r * 2.0 }, 0.03);
    L.Rod(Cap, Offset(Cap, { 0.1, 0.0, -1.0 }, 1.7), 0.05, 9);
    L.Finalize(110.0, false, Offset(Root, D, 4.0));
    for (const double s : BothSides)
    {
        const Axis3 A = Offset(Root, D, BowLength * 0.9), B = Mirror(F.Point(0.955, F.Sheer(0.955) - 0.5), s);
        Rope(StrandCategory::Stay, A, BowKey(A), B, Plan.SkinKey(B), 0.004, 0.024);
    }
    constexpr double Low = 0.25;
    const Axis3 A = Offset(Root, D, BowLength * 0.93);
    Rope(StrandCategory::Stay, A, BowKey(A), { F.StemLine(F.Relative(1.0, Low)) + 0.4, 0.0, Low }, Plan.KeelKey({ F.StemLine(F.Relative(1.0, Low)), 0.0, Low }), 0.003, 0.03);
    if (S.Jibboom > 0.0)
    {
        const Axis3 Tip = Offset(Offset(Root, D, BowLength + S.Jibboom * 0.96), Lift, r * 1.5);
        Rope(StrandCategory::Stay, Tip, BowKey(Tip), Offset(Cap, { 0.1, 0.0, -1.0 }, 1.66), BowKey(Cap), 0.004, 0.018);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     YARDS AND SAILS
//------------------------------------------------------------------------------------------------------------------------

YardLayout RigBuilder::ConstructYard(MastLayout& m, int Number, const Axis3& Centre, const Axis3& Axis, double Half, double Radius, double Height, char Tag)
{
    const YardLayout Lay { Height, Half, Centre, Axis, Tag, m.Number, Number };
    const auto Girth = [&](double u) { return Radius * (1.0 - 0.62 * std::pow(std::abs(u), 1.6)); };
    L.Locate = [Lay](const Axis3& C) { return Lay.Key(((C.X - Lay.Centre.X) * Lay.Axis.X + (C.Y - Lay.Centre.Y) * Lay.Axis.Y + (C.Z - Lay.Centre.Z) * Lay.Axis.Z) / Lay.Half); };
    L.Appear(Finish::Spar, L.Vary(S.Pigments.Spar * 0.62, 0.12), Duty::Spar, 0.83);
    L.Loft(TraceRings(11, [&](int i) { const double u = Blend(-1.0, 1.0, i / 10.0); return TimberLedger::Circle(Lay.At(u), Axis, Girth(u), 14); }), { .RoundEnabled = true, .CellsRegistered = true });
    Plan.Fasten(Lay.Key(0.0), m.Key(Height), 0.03, Centre, "Parrel");
    L.Begin(FittingCategory::YardIron);
    L.Appear(Finish::Iron, Iron, Duty::Spar, 0.84);
    for (const double u : { -0.94, -0.3, 0.3, 0.94 })
    {
        const double q = Girth(u) + 0.008;
        L.Lathe(Lay.At(u), Axis, { { q, -0.035 }, { q + 0.014, -0.03 }, { q + 0.014, 0.03 }, { q, 0.035 } }, 14);
    }
    L.Appear(Finish::Cordage, { 0.12, 0.09, 0.055 }, Duty::Rig, 0.84);
    for (int i = -3; i <= 3; ++i) L.Ring(Offset(Centre, Axis, i * 0.06), Axis, Radius + 0.02, 0.024, 16, 6);
    L.Finalize(18.0, false, Centre);
    m.Yards.push_back(Lay);
    return Lay;
}

void RigBuilder::HangCanvas(SailCategory Category, const std::array<Axis3, 4u>& Corners, const std::array<std::string, 4u>& Keys, const std::vector<std::string>& HeadKeys, int Mast, double Depth, double Order, SailSign Sign, std::optional<Axis3> Tint)
{
    const int64_t Seed = Plan.Random.NextBits() % 9973u;
    const double  k    = 1.0 + (Plan.Random.NextUnit() - 0.5) * 0.16;
    SailEntry Sail {};
    Sail.Category = Category;
    Sail.Corners  = Corners;
    if (L.Warp)
    {
        for (Axis3& Corner : Sail.Corners) Corner = L.Warp(Corner);
    }
    for (std::size_t i = 0u; i < 4u; ++i) Sail.Cells[i] = L.AcquireCell(Keys[i]);
    for (const std::string& Key : HeadKeys) Sail.HeadCells.push_back(L.AcquireCell(Key));
    Sail.Mast   = Mast;
    Sail.Depth  = Depth;
    Sail.Tint   = Tint ? *Tint : S.Pigments.Sail * k;
    Sail.Accent = S.Pigments.Accent;
    Sail.Sign   = Sign;
    Sail.Tatter = S.Tatter * (0.6 + 0.8 * Plan.Random.NextUnit());
    Sail.Seed   = Seed;
    Sail.Order  = Order;
    L.Sails.push_back(std::move(Sail));
}

void RigBuilder::ConstructSquareSails(MastLayout& m, bool Main, const Axis3& Axis)
{
    const bool   Ship = m.M.Rig == MastRig::Square;
    const double H = m.M.Height, j = m.Girth * 1.35;
    const std::array<double, 4u> Heights = Ship ? std::array<double, 4u> { 0.385, 0.67, 0.86, 0.965 } : std::array<double, 4u> { 0.74, 0.9, 0.97, 0.99 };
    const std::array<double, 4u> Spans   = Ship ? std::array<double, 4u> { 1.03, 0.78, 0.53, 0.36 } : std::array<double, 4u> { 0.72, 0.5, 0.36, 0.3 };
    for (int y = 0; y < m.M.Yards; ++y)
    {
        const double h = Heights[static_cast<std::size_t>(y)] * H, r = Spans[static_cast<std::size_t>(y)] * S.Breadth * m.M.Spread, Radius = 0.05 + r * 0.0205;
        ConstructYard(m, y, m.At(h, (y == 0 && Ship ? m.Girth : j + m.Girth * 0.55) + Radius + 0.05), Axis, r, Radius, h);
    }
    for (int y = 0; y < m.M.Yards; ++y)
    {
        const YardLayout  Head = m.Yards[static_cast<std::size_t>(y)];
        const YardLayout* Low  = y > 0 ? &m.Yards[static_cast<std::size_t>(y - 1)] : nullptr;
        constexpr double  u = 0.93;
        const Axis3 HeadA = Offset(Head.At(u), Up, -0.16), HeadB = Offset(Head.At(-u), Up, -0.16);
        Axis3       FootA, FootB;
        std::string KeyA, KeyB;
        if (Low)
        {
            FootA = Offset(Low->At(0.93), Up, 0.24);
            FootB = Offset(Low->At(-0.93), Up, 0.24);
            KeyA  = Low->Key(0.93);
            KeyB  = Low->Key(-0.93);
        }
        else
        {
            const double z = Ship ? std::max(2.7, Plan.TopDeck(m.M.Station + 0.04).Offset - (m.Foot.Z - F.Sheer(m.M.Station)) + 2.2) : H * 0.56, w = Head.Half * (Ship ? 0.9 : 1.06);
            const Axis3  C = m.At(z, m.Girth + 0.35);
            FootA = Offset(C, Axis, w);
            FootB = Offset(C, Axis, -w);
            KeyA  = Ship ? Rail(FootA.X, 1.0, 0.0).Key : m.Key(z);
            KeyB  = Ship ? Rail(FootB.X, -1.0, 0.0).Key : KeyA;
        }
        const double   Tall = HeadA.Z - FootA.Z;
        const SailSign Sign = Main && y == (m.M.Yards > 1 ? 1 : 0) ? S.Sign : S.Sign == SailSign::Stripes ? SailSign::Stripes : SailSign::Plain;
        std::vector<std::string> HeadKeys;
        for (const double q : HeadSeats) HeadKeys.push_back(Head.Key(q));
        HangCanvas(SailCategory::Square, { HeadA, HeadB, FootB, FootA }, { Head.Key(u), Head.Key(-u), KeyB, KeyA }, HeadKeys, m.Number, Tall * 0.26, 0.93 + 0.018 * y, Sign);
        if (Low || !Ship) continue;
        for (const double s : BothSides)
        {
            const Axis3 Clew = s > 0.0 ? FootA : FootB;
            for (const double dx : { 5.2, -5.6 })
            {
                const RailPoint E = Rail(Clew.X + dx, s, 0.05);
                Rope(StrandCategory::Running, Clew, s > 0.0 ? KeyA : KeyB, E.Place, E.Key, 0.02, 0.017, 0.92);
            }
        }
    }
}

void RigBuilder::ConstructSails()
{
    std::size_t Main = 0u;
    for (std::size_t i = 1u; i < Masts.size(); ++i)
    {
        if (Masts[i].M.Height > Masts[Main].M.Height) Main = i;
    }
    const double Brace = 0.2 + Plan.Random.NextUnit() * 0.12;
    const Axis3  Axis { -std::sin(Brace), std::cos(Brace), 0.0 };
    for (std::size_t i = 0u; i < Masts.size(); ++i)
    {
        MastLayout&   m   = Masts[i];
        const MastRig Rig = m.M.Rig;
        if (m.M.Yards > 0) ConstructSquareSails(m, i == Main, Axis);
        if (Rig == MastRig::Gaff || Rig == MastRig::GaffTopsail || (Rig == MastRig::Square && i + 1u == Masts.size() && Masts.size() > 1u)) ConstructGaff(m, Rig == MastRig::Square);
        if (Rig == MastRig::Lateen) ConstructLateen(m);
    }
    ConstructHeadsails();
    ConstructEnsigns(Masts[Main]);
    if (S.SpritsailCarried) ConstructSpritsail();
}

void RigBuilder::ConstructSpritsail()
{
    const Axis3  p = BowPoint(0.42);
    const double r = S.Breadth * 0.56, z = std::max(1.6, p.Z - 4.4);
    MastLayout Holder = Masts.front();
    Holder.Number = 90;
    Holder.Yards.clear();
    const YardLayout y = ConstructYard(Holder, 0, Offset(p, Up, -0.42), { 0, 1, 0 }, r, 0.05 + r * 0.021, 0.0);
    Plan.Fasten(y.Key(0.0), BowKey(p), 0.03, p, "Parrel");
    std::vector<std::string> HeadKeys;
    for (const double q : HeadSeats) HeadKeys.push_back(y.Key(q));
    HangCanvas(SailCategory::Square, { Axis3 { p.X, r * 0.93, p.Z - 0.58 }, Axis3 { p.X, -r * 0.93, p.Z - 0.58 }, Axis3 { p.X + 0.4, -r * 0.82, z }, Axis3 { p.X + 0.4, r * 0.82, z } }, { y.Key(0.93), y.Key(-0.93), y.Key(-0.93), y.Key(0.93) }, HeadKeys, 90, (p.Z - z) * 0.24, 0.95);
    for (const double s : BothSides)
    {
        const RailPoint E = Rail(F.StemLine(1.0) - 2.5, s, 0.05);
        Rope(StrandCategory::Running, { p.X + 0.4, s * r * 0.82, z }, y.Key(s * 0.93), E.Place, E.Key, 0.03, 0.014, 0.92);
    }
}

void RigBuilder::ConstructGaff(const MastLayout& m, bool Spanker)
{
    const std::size_t Next = static_cast<std::size_t>(m.Number) + 1u;
    const double H = m.M.Height, Room = Next < Masts.size() ? m.Foot.X - Masts[Next].Foot.X - 0.8 : m.Foot.X - F.CounterLine(1.6) + S.Length * 0.09;
    double zb = 1.7;
    for (int i = 0; i < 9; ++i) zb = std::max(zb, F.TopLine((m.M.Station * i) / 9.0) + (i == 0 ? 0.75 + S.Breadth * 0.09 : 0.85) - m.Foot.Z);
    const double hg = std::max(zb + H * 0.16, Spanker ? H * 0.4 : H * 0.575), Peak = Spanker ? 0.72 : 0.62, Boom = std::min(Room, H * 0.62), Gaff = Boom * (Spanker ? 0.8 : 0.72), y = 0.14;
    const Axis3  Jaw = m.At(hg, -m.Girth - 0.1), Tack = m.At(zb, -m.Girth - 0.1), GD = Unit({ -std::cos(Peak), y, std::sin(Peak) }), BD = Unit({ -1.0, y * 1.3, 0.05 });
    const std::string Mast = "|" + std::to_string(m.Number) + "|", GaffKey = "G" + Mast, BoomKey = "U" + Mast;
    const auto Spar = [&](const std::string& Prefix, const Axis3& A, const Axis3& D, double Long, double r, double h)
    {
        L.Locate = [Prefix, A, Long](const Axis3& C) { return Prefix + std::to_string(static_cast<int>(Clamp(std::floor((Distance(C, A) / Long) * 4.0), 0.0, 3.0))); };
        L.Appear(Finish::Spar, S.Pigments.Spar, Duty::Spar, 0.84);
        L.Spar(A, Offset(A, D, Long), r, r * 0.5, 8, 14, true, r * 0.12);
        Plan.Fasten(Prefix + "0", m.Key(h), 0.03, A, "Parrel");
    };
    Spar(GaffKey, Jaw, GD, Gaff * 1.05, 0.05 + Gaff * 0.014, hg);
    Spar(BoomKey, Tack, BD, Boom * 1.05, 0.06 + Boom * 0.014, zb);
    const Axis3 PeakEnd = Offset(Jaw, GD, Gaff), Clew = Offset(Tack, BD, Boom * 0.97);
    HangCanvas(SailCategory::Gaff, { Offset(Jaw, Up, -0.12), Offset(PeakEnd, Up, -0.14), Offset(Clew, Up, 0.16), Offset(Tack, Up, 0.16) }, { GaffKey + "0", GaffKey + "3", BoomKey + "3", BoomKey + "0" }, { GaffKey + "0", GaffKey + "1", GaffKey + "2", GaffKey + "3" }, m.Number, Gaff * 0.2, 0.94,
               S.Sign == SailSign::Stripes ? SailSign::Stripes : Spanker ? SailSign::Plain : S.Sign);
    if (m.M.Rig == MastRig::GaffTopsail && m.M.Yards == 0)
    {
        HangCanvas(SailCategory::Stay, { Offset(Jaw, Up, 0.6), m.At(H * 0.95, m.Girth), Offset(PeakEnd, Up, 0.35), Offset(PeakEnd, Up, 0.35) }, { m.Key(hg), m.Key(H * 0.95), GaffKey + "3", GaffKey + "3" }, { m.Key(hg), m.Key(H * 0.76), m.Key(H * 0.95) }, m.Number, 0.5, 0.96);
    }
    Rope(StrandCategory::Running, PeakEnd, GaffKey + "3", m.At(H * 0.72), m.Key(H * 0.72), 0.01, 0.017);
    Rope(StrandCategory::Running, Offset(Jaw, GD, Gaff * 0.5), GaffKey + "2", m.At(H * 0.7), m.Key(H * 0.7), 0.01, 0.016);
    const RailPoint E = Rail(std::max(F.CounterLine(1.0) + 0.8, Clew.X + 1.2), 1.0, 0.1);
    Rope(StrandCategory::Running, Clew, BoomKey + "3", E.Place, E.Key, 0.03, 0.022);
    Rope(StrandCategory::Running, Offset(Tack, BD, Boom), BoomKey + "3", m.At(H * 0.66), m.Key(H * 0.66), 0.015, 0.018);
}

void RigBuilder::ConstructLateen(MastLayout& m)
{
    const double H = m.M.Height, a = 0.86 + (m.Number % 2) * 0.05, Long = H * 1.12 * m.M.Spread, hs = H * 0.6, y = m.Girth + 0.22, Deck = Plan.FloorAt(Plan.TopDeck(m.M.Station), m.Foot.X);
    const Axis3  D = Unit({ -std::cos(a), 0.05, std::sin(a) }), Sling = Offset(m.At(hs, 0.0), { 0, 1, 0 }, y);
    const double Low = std::min(Long * 0.44, (Sling.Z - Deck - 1.5) / D.Z), Half = Long / 2.0;
    const Axis3  Centre = Offset(Sling, D, Half - Low);
    const YardLayout Yard = ConstructYard(m, 0, Centre, D, Half, 0.07 + Half * 0.0165, hs, 'L');
    const Axis3  Tack = Offset(Centre, D, -Half * 0.97), Peak = Offset(Centre, D, Half * 0.97), Clew { Peak.X + Long * 0.06, y + 0.5, std::max(Deck, m.Foot.Z) + 2.1 };
    const RailPoint E = Rail(std::max(F.CounterLine(1.0) + 0.5, Clew.X - 1.8), 1.0, 0.05);
    std::vector<std::string> HeadKeys;
    for (const double q : { -0.97, -0.5, 0.0, 0.5, 0.97 }) HeadKeys.push_back(Yard.Key(q));
    HangCanvas(SailCategory::Lateen, { Offset(Tack, Up, -0.14), Offset(Peak, Up, -0.14), Clew, Clew }, { Yard.Key(-0.97), Yard.Key(0.97), E.Key, E.Key }, HeadKeys, m.Number, Long * 0.1, 0.94, S.Sign == SailSign::Stripes ? SailSign::Stripes : m.M.Height == TallestMast() ? S.Sign : SailSign::Plain);
    Rope(StrandCategory::Running, Clew, E.Key, E.Place, E.Key, 0.02, 0.02);
    const RailPoint Aft = Rail(Tack.X + 1.0, -1.0, 0.05);
    Rope(StrandCategory::Running, Tack, Yard.Key(-0.97), Aft.Place, Aft.Key, 0.02, 0.018);
    Rope(StrandCategory::Running, Peak, Yard.Key(0.97), m.At(H * 0.97), m.Key(H * 0.97), 0.02, 0.013);
    Rope(StrandCategory::Running, Offset(Centre, D, Half * 0.45), Yard.Key(0.45), m.At(H * 0.9), m.Key(H * 0.9), 0.01, 0.015);
}

void RigBuilder::ConstructHeadsails()
{
    const MastLayout& m = Masts.front();
    const double H = m.M.Height;
    const int    n = S.Headsails;
    const std::array<double, 3u> Hoist = m.M.Rig == MastRig::Square ? std::array<double, 3u> { 0.42, 0.7, 0.86 } : std::array<double, 3u> { 0.56, 0.74, 0.9 };
    for (int i = 0; i < n; ++i)
    {
        const double k = n == 1 ? 0.8 : Blend(0.44, 0.97, i / static_cast<double>(n - 1)), h = H * Hoist[static_cast<std::size_t>(std::min(i, 2))];
        const Axis3  T = BowPoint(k), Top = m.At(h, m.Girth), A = Between(T, Top, 0.05), B = Between(T, Top, 0.9), Clew { Blend(T.X, m.Foot.X, 0.7), 1.1 + i * 0.35, Blend(T.Z, Top.Z, 0.1 + 0.03 * i) };
        const std::string KT = BowKey(T), KH = m.Key(h);
        const RailPoint   E  = Rail(m.Foot.X - 1.4 - i, 1.0, 0.05);
        Rope(StrandCategory::Stay, T, KT, Top, KH, 0.003, 0.022);
        HangCanvas(SailCategory::Stay, { A, B, Clew, Clew }, { KT, KH, E.Key, E.Key }, { KT, KH }, 80 + i, Distance(T, Clew) * 0.13, 0.95 + i * 0.01);
        Rope(StrandCategory::Running, Clew, E.Key, E.Place, E.Key, 0.02, 0.016, 0.93);
    }
}

void RigBuilder::ConstructEnsigns(const MastLayout& Main)
{
    const double H = Main.M.Height, w = 1.7 + S.Breadth * 0.12;
    const auto Hoist = [&](const Axis3& Head, const std::string& Key, double Tall, double Long, const Axis3& Tint, SailSign Sign)
    {
        const Axis3 Low = Offset(Head, Up, -Tall);
        HangCanvas(SailCategory::Ensign, { Head, Offset(Head, { -0.9, 0.42, 0.0 }, Long), Offset(Low, { -0.9, 0.42, 0.0 }, Long), Low }, { Key, Key, Key, Key }, { Key }, 95, 0.2, 0.99, Sign, Tint);
    };
    Hoist(Main.At(H - 0.15, Main.Girth * 2.2), Main.Key(H - 0.3), w * 0.72, w * 1.12, { 0.02, 0.018, 0.018 }, SailSign::Skull);
    if (S.Breadth < 7.4 && Main.M.Rig != MastRig::Square && S.Masts.size() == 1u) return;
    const double x = F.CounterLine(1.75) + 0.1, z = F.TopLine(0.0) + 0.6, Tall = 3.2 + S.Breadth * 0.22;
    const Axis3  Lean = Unit({ -0.34, 0.0, 1.0 });
    L.Locate = [](const Axis3&) { return std::string("T|1|2"); };
    L.Begin(FittingCategory::EnsignStaff);
    L.Appear(Finish::Spar, S.Pigments.Spar, Duty::Spar, 0.85);
    L.Spar({ x, 0.0, z - 0.9 }, Offset({ x, 0.0, z }, Lean, Tall), 0.065, 0.032, 3, 12);
    L.Appear(Finish::Gilding, S.Pigments.Trim, Duty::Spar, 0.85);
    L.Ball(Offset({ x, 0.0, z }, Lean, Tall + 0.05), 0.08, 12, 8);
    L.Finalize(40.0, false, Axis3 { x, 0.0, z - 1.0 });
    const Axis3& Band = S.Pigments.Band;
    Hoist(Offset({ x, 0.0, z }, Lean, Tall * 0.97), "T|1|2", w * 0.86, w * 1.5, { Band.X * 1.1, Band.Y * 0.7, Band.Z * 0.7 }, S.Sign == SailSign::Plain ? SailSign::Cross : S.Sign);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     STANDING RIGGING
//------------------------------------------------------------------------------------------------------------------------

void RigBuilder::ConstructStanding()
{
    for (std::size_t Number = 0u; Number < Masts.size(); ++Number)
    {
        const MastLayout& m = Masts[Number];
        constexpr double  Pitch = 0.74, Out = 0.62;
        const bool   Lateen = m.M.Rig == MastRig::Lateen, Tall = m.M.Rig == MastRig::Square && m.M.Yards > 2;
        const double H = m.M.Height, t0 = Plan.Station(m.Foot.X + 0.1), Rise = std::max(0.2, Plan.TopDeck(m.M.Station).Offset * 0.5), j = m.Girth * 1.35, Upper = Tall ? H * 0.735 : H * 0.9;
        const int    n = Lateen ? 3 : static_cast<int>(Clamp(RoundHalfUp(H / 5.2), 3.0, 8.0));
        const auto   At = [&](double x, double o, double s, double dz = 0.0) -> Axis3
        {
            const double t = Clamp(Plan.Station(x), 0.01, 0.98), z = F.Sheer(t) + Rise + dz;
            const Axis3  p = F.Point(t, z);
            return { p.X, s * (p.Y + 0.09 + o), z };
        };
        const double First = std::min(m.Foot.X + 0.15, F.Point(t0, S.Freeboard).X), Last = First - (n - 1) * Pitch;
        for (const double s : BothSides)
        {
            const auto KeyAt = [&](double x) { return Plan.SkinKey(At(x, -0.2, s)); };
            L.Locate = [this, s](const Axis3& C) { return Plan.SkinKey({ C.X, C.Y - s * 0.7, C.Z }); };
            L.Appear(Finish::Dark, S.Pigments.Wale, Duty::Rail, 0.85);
            L.Member(TracePath(7, [&](int i) { return At(Blend(First + 0.4, Last - (Lateen ? 0.4 : 2.0), i / 6.0), Out / 2.0, s); }), Up, Out, 0.085, 0.02, true);
            std::vector<uint32_t> Shrouds;
            const Axis3 Head = m.At(m.TopAt - 0.3);
            for (int i = 0; i < n; ++i)
            {
                const double x = First - i * Pitch;
                const Axis3  a = At(x, Out - 0.06, s, 0.17), Goal { Head.X - i * 0.02, s * m.Girth * 0.9, Head.Z - 0.03 * i }, d = Unit(Goal - a), b = Offset(a, d, 0.78), W = Unit(Cross(d, { 1, 0, 0 }));
                L.Begin(FittingCategory::Deadeyes);
                L.Appear(Finish::Dark, { 0.09, 0.056, 0.03 }, Duty::Rig, 0.86);
                for (const Axis3& c : { a, b }) L.Lathe(Offset(c, W, -0.045), W, { { 0.02, 0.0 }, { 0.09, 0.004 }, { 0.13, 0.025 }, { 0.13, 0.065 }, { 0.09, 0.086 }, { 0.02, 0.09 } }, 16);
                L.Appear(Finish::Cordage, { 0.15, 0.115, 0.07 }, Duty::Rig, 0.87);
                for (const double k : { -0.055, 0.0, 0.055 }) L.Rod(Offset(Offset(a, { 1, 0, 0 }, k), W, 0.02), Offset(Offset(b, { 1, 0, 0 }, k), W, 0.02), 0.011, 5);
                L.Appear(Finish::Iron, Iron, Duty::Rig, 0.86);
                const Axis3 Foot = At(x + 0.1, 0.0, s, -1.0);
                L.Strut(Offset(a, Up, -0.13), { Foot.X, Foot.Y + s * 0.03, Foot.Z }, { 1, 0, 0 }, 0.02, 0.05, 0.004);
                L.Finalize(9.0, false, a);
                Shrouds.push_back(Rope(StrandCategory::Shroud, Offset(b, d, 0.1), KeyAt(x), Goal, m.Key(m.TopAt - 0.3), 0.0025, 0.024 + H * 0.00022, 0.87));
            }
            const auto Ladder = [&](const std::vector<uint32_t>& Set, int Steps, double Radius, double Order, bool Drawn)
            {
                for (std::size_t i = 0u; i + 1u < Set.size(); ++i)
                {
                    for (int k = 1; k < Steps - 1; ++k)
                    {
                        const double      f = k / static_cast<double>(Steps), Slack = Drawn ? 0.012 + Plan.Random.NextUnit() * 0.01 : 0.01;
                        const StrandEntry A = L.Strands[Set[i]], B = L.Strands[Set[i + 1u]];
                        L.Strands.push_back({ StrandCategory::Ratline, L.Warp ? L.Warp(Between(A.A, A.B, f)) : Between(A.A, A.B, f), L.Warp ? L.Warp(Between(B.A, B.B, f)) : Between(B.A, B.B, f), A.CellA, B.CellA, Slack, Radius, Order, static_cast<int32_t>(Set[i]), static_cast<int32_t>(Set[i + 1u]), f });
                    }
                }
            };
            if (!Lateen) Ladder(Shrouds, static_cast<int>(std::floor(Distance(At(First, Out, s), Head) / 0.4)), 0.0095, 0.88, true);

            // Topmast shrouds spread from the rim of the top; backstays run to the channel
            const Axis3 Seat = m.At(m.TopAt);
            if (m.M.Top == MastTop::Platform)
            {
                std::vector<uint32_t> Set;
                const Axis3 Goal = m.At(Upper, j);
                for (int i = 0; i < 4; ++i) Set.push_back(Rope(StrandCategory::Shroud, { Seat.X + 0.25 - i * 0.36, s * m.TopHalf * 0.97, Seat.Z + 0.18 }, m.Key(m.TopAt), { Goal.X - i * 0.015, s * m.Girth * 0.5, Goal.Z }, m.Key(Upper), 0.002, 0.02, 0.88));
                Ladder(Set, static_cast<int>(std::floor((Upper - m.TopAt) / 0.42)), 0.0085, 0.885, false);
                for (int i = 0; i < 4; ++i) Rope(StrandCategory::Shroud, { Seat.X + 0.25 - i * 0.36, s * m.TopHalf * 0.97, Seat.Z }, m.Key(m.TopAt), Offset(m.At(m.TopAt - 1.5), { 0, s, 0 }, m.Girth), m.Key(m.TopAt - 1.5), 0.002, 0.018, 0.88);
            }
            const std::vector<double> Backstays = Tall ? std::vector<double> { 0.75, 0.93 } : std::vector<double> { 0.94 };
            for (std::size_t i = 0u; i < Backstays.size(); ++i)
            {
                const double x = Last - 0.75 - static_cast<double>(i) * 0.62;
                Rope(StrandCategory::Stay, At(x, Out - 0.1, s, 0.1), KeyAt(x), m.At(H * Backstays[i], j), m.Key(H * Backstays[i]), 0.003, 0.021, 0.89);
            }
            for (int i = 0; Tall && i < 2; ++i) Rope(StrandCategory::Shroud, { m.At(H * 0.71, j).X + (i ? -0.3 : 0.3), s * m.TopHalf * 0.64, m.At(H * 0.712).Z }, m.Key(H * 0.71), m.At(H * 0.93, j * 1.65), m.Key(H * 0.93), 0.002, 0.014, 0.89);
        }
        // Stays run forward to the next mast or the bowsprit
        for (const auto& [h, g] : { std::pair { 0.44, 0.02 }, std::pair { 0.75, 0.42 }, std::pair { 0.96, 0.74 } })
        {
            const Axis3 Top = m.At(H * h, m.Girth);
            if (Number > 0u)
            {
                const MastLayout& Fore = Masts[Number - 1u];
                const double f = std::max(1.2, Fore.M.Height * g);
                Rope(StrandCategory::Stay, Top, m.Key(H * h), Fore.At(f, -Fore.Girth), Fore.Key(f), 0.004, 0.026 - h * 0.009);
            }
            else if (S.Headsails < 3)
            {
                const Axis3 To = BowPoint(h < 0.5 ? 0.3 : h < 0.8 ? 0.6 : 0.98);
                Rope(StrandCategory::Stay, Top, m.Key(H * h), To, BowKey(To), 0.003, 0.026 - h * 0.008);
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     RUNNING RIGGING
//------------------------------------------------------------------------------------------------------------------------

void RigBuilder::ConstructRunning()
{
    SeededStream R = Plan.Random.Derive(808);
    for (std::size_t Number = 0u; Number < Masts.size(); ++Number)
    {
        const MastLayout& m = Masts[Number];
        const double H = m.M.Height;
        for (const YardLayout& y : m.Yards)
        {
            if (m.M.Rig == MastRig::Lateen || y.Tag == 'L') continue;
            for (const double s : BothSides)
            {
                const Axis3       Arm = Offset(y.Centre, y.Axis, s * y.Half * 0.95);
                const std::string K   = y.Key(s * 0.95);
                Rope(StrandCategory::Running, Arm, K, m.At(std::min(H * 0.985, y.Height + H * 0.085)), m.Key(y.Height + H * 0.08), 0.006, 0.013, 0.9); // Lift
                if (Number + 1u < Masts.size() && Masts[Number + 1u].M.Rig == MastRig::Square)
                {
                    const MastLayout& Aft = Masts[Number + 1u];
                    const double h = std::max(2.0, std::min(Aft.M.Height * 0.8, y.Height * 0.86));
                    Rope(StrandCategory::Running, Arm, K, Aft.At(h, Aft.Girth), Aft.Key(h), 0.018, 0.013, 0.9); // Brace
                }
                else
                {
                    const RailPoint E = Rail(std::max(F.CounterLine(1.0) + 0.7, m.Foot.X - 9.0 - y.Height * 0.1), s, 0.1);
                    Rope(StrandCategory::Running, Arm, K, E.Place, E.Key, 0.022, 0.013, 0.9);
                }
                for (const auto& [a, b] : { std::pair { 0.05, 0.5 }, std::pair { 0.46, 0.96 } }) // Foot rope
                {
                    Rope(StrandCategory::Slack, Offset(Offset(y.Centre, y.Axis, s * y.Half * a), Up, -0.08), y.Key(s * a), Offset(Offset(y.Centre, y.Axis, s * y.Half * b), Up, -0.06), y.Key(s * b), 0.075, 0.012, 0.9);
                }
            }
        }
        for (int i = 0; i < 7; ++i)
        {
            const double θ = (i / 7.0) * τ + 0.3, h = H * (0.3 + 0.42 * R.NextUnit());
            const Axis3  a = m.At(h), Foot { m.Foot.X + std::cos(θ) * (m.Girth + 0.55), std::sin(θ) * (m.Girth + 0.55), m.Foot.Z + 0.85 };
            Rope(StrandCategory::Slack, { a.X + std::cos(θ) * m.Girth, std::sin(θ) * m.Girth, a.Z }, m.Key(h), Foot, m.Key(0.6), 0.008 + R.NextUnit() * 0.012, 0.012, 0.91);
        }
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::vector<MastReading> ConstructRig(ConstructionPlan& Plan)
{
    RigBuilder Builder(Plan);
    Builder.ConstructMasts();
    Builder.ConstructBowsprit();
    Builder.ConstructSails();
    Builder.ConstructStanding();
    Builder.ConstructRunning();
    std::vector<MastReading> Out;
    for (const MastLayout& m : Builder.Masts) Out.push_back({ m.Foot, m.Dir, m.M.Height, m.TopAt, m.Girth });
    return Out;
}

} // namespace Frontier::GeometrySpace::Nautical
