/*============================================================================================================================================
                                                          PALACELANTERNLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Court lanterns: hexagon, dragon spines, latticed octagon, ribbed octagon, blown horn, interlocked lozenge

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternLibrary.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Arched spines from the boss over the cap, each ending in a head with a tassel.
void AdmitSpineRing(LanternBench& Bench, const PlanFigure& Plan, std::span<const Axis2D> Profile, float Breadth, float Depth, SpineOrnament Ornament, float Scale, const TasselSpecification& Tassel)
{
    const float Reach = Plan.MeasureReach();
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const Axis2D        Point   = Plan.LocateCorner(Corner);
        const Axis3D        Outward { Point.X / Reach, Point.Y / Reach, 0.0f };
        std::vector<Axis3D> Controls {};
        for (const Axis2D& Station : Profile) Controls.push_back(Outward * Station.X + Axis3D { 0.0f, 0.0f, Station.Y });
        AdmitTassel(Bench.Joinery, AdmitSpine(Bench.Joinery, Controls, Breadth, Depth, Ornament, Scale), Tassel);
    }
}

[[nodiscard]] std::vector<MotifCategory> SelectMotifs(ConstructionRandom& Random)
{
    static const std::array<std::vector<MotifCategory>, 4> Choices {{
        { MotifCategory::WinterPlum, MotifCategory::Bamboo },
        { MotifCategory::Mountains, MotifCategory::WinterPlum },
        { MotifCategory::WinterPlum, MotifCategory::AutumnGrass, MotifCategory::Bamboo },
        { MotifCategory::Mountains, MotifCategory::Bamboo }
    }};
    return Choices[Random.NextBits() % Choices.size()];
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      FRAMED BODIES
//------------------------------------------------------------------------------------------------------------------------

void ConstructHexagonalPalace(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float R = Random.NextBetween(0.225f, 0.25f), H = Random.NextBetween(0.29f, 0.35f), UpperR = R * Random.NextBetween(0.60f, 0.69f), UpperH = Random.NextBetween(0.075f, 0.10f);
    Work.Timber = Random.NextChance(0.6f) ? Zitan : (Random.NextChance(0.5f) ? Rosewood : BlackLacquer);
    const PlanFigure Plan = PlanFigure::FormulatePolygon(6u, R, π / 6.0f), Upper = PlanFigure::FormulatePolygon(6u, UpperR, π / 6.0f);
    const float Low = -H * 0.5f, High = H * 0.5f, Neck = High + 0.042f, Crown = Neck + UpperH;

    PrismSpecification Body {};
    Body.Low = Low; Body.High = High; Body.HeadBand = 0.045f; Body.FootBand = 0.045f;
    Body.BandLattice = LatticeCategory::MeanderFret;
    Body.Motifs      = SelectMotifs(Random);
    AdmitPrismBody(Work, Plan, Body);

    // Sloping shoulder of pierced fretwork between the two carcases
    for (uint32_t Side = 0u; Side < 6u; ++Side)
    {
        const PlaneSeat Foot = Plan.SeatSide(Side, 0.0f, High + 0.004f), Head = Upper.SeatSide(Side, 0.0f, Neck);
        PlaneSeat       Seat { (Foot.Origin + Head.Origin) * 0.5f, Foot.Right, NormalizeAxis(Head.Origin - Foot.Origin), {} };
        Seat.Outward = EvaluateCross(Seat.Right, Seat.Upright);
        const float Slope = EvaluateLength(Head.Origin - Foot.Origin);
        AdmitPane(Work, Seat, Plan.MeasureSide(Side), Upper.MeasureSide(Side), Slope, 0.0f, EmberSilk);
        AdmitLattice(Work, Seat.Shift(0.0f, 0.0f, 0.003f), Upper.MeasureSide(Side), Slope, LatticeCategory::MeanderFret, 0.0036f, 0.006f);
    }
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const Axis3D Start = Plan.LocateCorner(Corner, 0.0f, High), Finish = Upper.LocateCorner(Corner, 0.0f, Neck);
        Work.Assembly.AdmitShaped("Shoulder hip", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Work.Timber, [&](BuildingSurface& Surface) { AuthorBar(Surface, Start, Finish, 0.011f, 0.012f, { 0.0f, 0.0f, 1.0f }); });
    }

    PrismSpecification Vent {};
    Vent.Low = Neck; Vent.High = Crown; Vent.PostBreadth = 0.0125f; Vent.PostFoot = 0.010f; Vent.PostHead = 0.012f; Vent.FootBand = 0.0f; Vent.HeadBand = 0.0f;
    Vent.FieldLatticed = true; Vent.FieldSkin = PaintedSilk; Vent.CarvingEnabled = false;
    Vent.FieldLattice  = static_cast<LatticeCategory>(Random.NextBits() % 3u);
    AdmitPrismBody(Work, Upper, Vent);
    AdmitBoss(Work, Upper, 0.0f, Crown, Crown + 0.055f, 0.024f);
    AdmitSpandrels(Work, Upper, 0.004f, Neck - 0.002f, 0.020f, 0.0125f);

    // A dragon head at each corner holds a tassel in its jaws
    TasselSpecification Tassel {};
    Tassel.Pigment = Random.NextChance(0.5f) ? AmberThread : CrimsonThread; Tassel.CordLength = 0.06f; Tassel.BeadEnabled = true; Tassel.ThreadLength = Random.NextBetween(0.16f, 0.21f);
    AdmitSpineRing(Bench, Plan, std::array<Axis2D, 3> { Axis2D { R * 0.80f, High + 0.018f }, { R * 0.98f, High + 0.012f }, { R * 1.10f, High + 0.018f } }, 0.0125f, 0.0125f, SpineOrnament::DragonHead, 0.115f, Tassel);

    AdmitBodyLight(Bench, Low + 0.002f, 0.085f, R * 0.95f);
    AdmitCentreTassel(Work, Low - 0.011f, 0.024f, 0.22f, Tassel.Pigment, 0.0f);
    Bench.Suspend(AdmitFinial(Work, Crown + 0.053f, 0.022f, FinialCategory::LotusBud), 0.0045f);
    Work.Assembly.Traits = { std::string("Upper lattice: ") + DescribeLattice(Vent.FieldLattice), "Two stacked carcases on a fretwork shoulder" };
}

void ConstructSpinedPalace(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float R = Random.NextBetween(0.185f, 0.215f), H = Random.NextBetween(0.36f, 0.45f), CapR = R * Random.NextBetween(1.30f, 1.45f), CapH = Random.NextBetween(0.095f, 0.125f), Rise = Random.NextBetween(0.12f, 0.165f);
    Work.Timber = Random.NextChance(0.5f) ? Rosewood : Zitan;
    const PlanFigure Plan = PlanFigure::FormulatePolygon(6u, R, π / 6.0f), Cap = PlanFigure::FormulatePolygon(6u, CapR, π / 6.0f);
    const float Low = -H * 0.5f, High = H * 0.5f, CapLow = High + 0.03f, CapHigh = CapLow + CapH, Top = CapHigh + Rise;

    PrismSpecification Body {};
    Body.Low = Low; Body.High = High; Body.HeadBand = 0.066f; Body.FootBand = 0.052f; Body.PostBreadth = 0.0165f;
    Body.PostHead = CapHigh - High; // 📝 Corner posts run unbroken up into the cap
    Body.Motifs   = SelectMotifs(Random);
    AdmitPrismBody(Work, Plan, Body);

    PrismSpecification Hood {};
    Hood.Low = CapLow; Hood.High = CapHigh; Hood.PostBreadth = 0.0155f; Hood.FootBand = 0.0f; Hood.HeadBand = 0.0f; Hood.PostFoot = 0.045f; Hood.FieldLatticed = true; Hood.FieldSkin = EmberSilk; Hood.CarvingEnabled = false;
    Hood.FieldLattice = std::array<LatticeCategory, 4> { LatticeCategory::SteppedBrocade, LatticeCategory::CrackedIce, LatticeCategory::WaterChestnut, LatticeCategory::LanternLight }[Random.NextBits() % 4u];
    AdmitPrismBody(Work, Cap, Hood);
    AdmitPostDrops(Work, Cap, 0.0f, CapLow - 0.045f, 0.010f);
    AdmitSpandrels(Work, Cap, 0.003f, CapLow - 0.006f, 0.034f, 0.0155f);
    AdmitBoss(Work, Cap, 0.0f, CapHigh, Top, 0.027f);

    TasselSpecification Tassel {};
    Tassel.CordLength = Random.NextBetween(0.07f, 0.10f); Tassel.KnotSize = Random.NextChance(0.6f) ? 0.028f : 0.0f; Tassel.BeadEnabled = Random.NextChance(0.5f); Tassel.ThreadLength = Random.NextBetween(0.20f, 0.26f);
    AdmitSpineRing(Bench, Plan, std::array<Axis2D, 6> { Axis2D { 0.012f, Top - 0.016f }, { CapR * 0.32f, Top + 0.006f }, { CapR * 0.70f, CapHigh + Rise * 0.42f }, { CapR * 0.98f, CapHigh + 0.012f }, { CapR * 1.18f, CapHigh + 0.013f }, { CapR * 1.34f, CapHigh + 0.045f } }, 0.0125f, 0.017f, SpineOrnament::DragonHead, Random.NextBetween(0.125f, 0.145f), Tassel);

    AdmitBodyLight(Bench, Low + 0.002f, 0.085f, CapR * 0.98f, 1.1f);
    AdmitCentreTassel(Work, Low - 0.012f, 0.027f, 0.27f, CrimsonThread, 0.042f);
    Bench.Suspend(AdmitFinial(Work, Top - 0.002f, 0.027f, static_cast<FinialCategory>(Random.NextBits() % 3u)), 0.0050f);
    Work.Assembly.Traits = { std::string("Cap lattice: ") + DescribeLattice(Hood.FieldLattice), "Six arched spines" };
}

void ConstructOctagonalLattice(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float UpperR = Random.NextBetween(0.128f, 0.142f), LowerR = Random.NextBetween(0.172f, 0.19f), UpperH = Random.NextBetween(0.085f, 0.11f), LowerH = Random.NextBetween(0.19f, 0.235f);
    Work.Timber = Random.NextChance(0.65f) ? RedLacquer : Zitan;
    const PlanFigure Upper = PlanFigure::FormulatePolygon(8u, UpperR, π / 8.0f), Lower = PlanFigure::FormulatePolygon(8u, LowerR, π / 8.0f);
    const float Low = -LowerH * 0.5f, High = LowerH * 0.5f, Deck = High + 0.010f, Crown = Deck + UpperH;
    const std::array<LatticeCategory, 6> Choices { LatticeCategory::SteppedBrocade, LatticeCategory::TortoiseHexagon, LatticeCategory::CrackedIce, LatticeCategory::LanternLight, LatticeCategory::MeanderFret, LatticeCategory::WaterChestnut };
    const uint32_t Pick = Random.NextBits() % 6u;

    PrismSpecification Drum {};
    Drum.Low = Low; Drum.High = High; Drum.PostBreadth = 0.0125f; Drum.FootBand = 0.0f; Drum.HeadBand = 0.0f; Drum.PostFoot = 0.022f; Drum.FieldLatticed = true; Drum.FieldSkin = OiledPaper; Drum.CarvingEnabled = false;
    Drum.FieldLattice = Choices[Pick];
    AdmitPrismBody(Work, Lower, Drum);
    AdmitAprons(Work, Lower, 0.0f, Low - 0.005f, 0.020f, 0.006f);
    AdmitBoard(Work, Lower, 0.012f, High, 0.012f);
    AdmitBalustrade(Work, Lower, 0.004f, High + 0.011f, 0.030f, 0.0072f);

    PrismSpecification Storey = Drum;
    Storey.Low = Deck; Storey.High = Crown; Storey.PostBreadth = 0.0105f; Storey.PostFoot = 0.004f; Storey.PostHead = 0.014f; Storey.FieldLattice = Choices[(Pick + 1u + Random.NextBits() % 5u) % 6u];
    AdmitPrismBody(Work, Upper, Storey);

    EavesSpecification Eaves {};
    Eaves.EavesOffset = UpperR * 0.56f; Eaves.CrownOffset = -Upper.MeasureApothem() + 0.012f; Eaves.EavesHeight = Crown + 0.014f; Eaves.CrownHeight = Crown + 0.080f; Eaves.CornerLift = Random.NextBetween(0.022f, 0.034f); Eaves.CornerFlare = 0.08f;
    Eaves.TileCount = 7u; Eaves.BoardThickness = 0.0045f; Eaves.Tile = RedLacquer; Eaves.Ridge = GoldLeaf; Eaves.RaftersEnabled = false;
    const EavesOutline Tips = AdmitEaves(Work, Upper, Eaves);
    AdmitBoss(Work, Upper, 0.0f, Crown + 0.008f, Crown + 0.088f, 0.020f);
    for (const Axis3D& Tip : Tips.CornerTips) AdmitBeadString(Work, Tip + Axis3D { 0.0f, 0.0f, 0.001f }, 7u, 0.0030f);

    AdmitBodyLight(Bench, Low + 0.002f, 0.070f, LowerR);
    Bench.AppendLight(AdmitCandle(Work, { 0.0f, 0.0f, High + 0.011f }, 0.040f, 0.0075f), UpperR, 0.6f);
    AdmitCentreTassel(Work, Low - 0.009f, 0.022f, 0.20f, AmberThread, 0.0f);
    Bench.Suspend(AdmitFinial(Work, Crown + 0.086f, 0.020f, FinialCategory::Gourd), 0.0024f, 0.12f, true);
    Work.Assembly.Traits = { std::string("Lower lattice: ") + DescribeLattice(Drum.FieldLattice), std::string("Upper lattice: ") + DescribeLattice(Storey.FieldLattice) };
}

void ConstructRibbedOctagon(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float H = Random.NextBetween(0.36f, 0.44f), Belly = Random.NextBetween(0.205f, 0.235f), Fullest = Random.NextBetween(0.48f, 0.66f), FootR = Belly * Random.NextBetween(0.62f, 0.74f), NeckR = Belly * Random.NextBetween(0.66f, 0.80f), InwardPull = Belly * Random.NextBetween(0.05f, 0.085f);
    Work.Timber = std::array<StockAppearance, 3> { RedLacquer, Rosewood, BlackLacquer }[Random.NextBits() % 3u];
    const float Low = -H * 0.5f, High = H * 0.5f;
    std::vector<Axis2D> Profile {};
    for (int Step = 0; Step <= 20; ++Step)
    {
        const float t = static_cast<float>(Step) / 20.0f;
        Profile.push_back({ t < Fullest ? Blend(FootR, Belly, std::sin(t / Fullest * π * 0.5f)) : Blend(NeckR, Belly, std::cos((t - Fullest) / (1.0f - Fullest) * π * 0.5f)), Low + H * t });
    }
    // 📝 One silk over eight steam-bent ribs, so it pulls slightly inward between each pair
    AdmitRevolvedSkin(Work, Profile, 8u, InwardPull, PaintedSilk);
    AdmitRibs(Work, Profile, 8u, -0.0012f, 0.0135f, Work.Timber);
    const PlanFigure Foot = PlanFigure::FormulatePolygon(8u, FootR), Neck = PlanFigure::FormulatePolygon(8u, NeckR);
    AdmitBoard(Work, Foot, 0.002f, Low - 0.008f, 0.014f);
    AdmitRails(Work, Foot, 0.0f, Low + 0.004f, 0.013f, 0.013f, true, true);
    AdmitRails(Work, Neck, 0.0f, High - 0.003f, 0.013f, 0.014f, true, true);
    AdmitHoop(Work, Belly - 0.004f, Low + H * Fullest, 0.0022f, SplitBamboo);

    const float GalleryH = Random.NextBetween(0.055f, 0.075f), GalleryLow = High + 0.022f, GalleryHigh = GalleryLow + GalleryH, Top = GalleryHigh + Random.NextBetween(0.10f, 0.14f);
    const PlanFigure Gallery = PlanFigure::FormulatePolygon(8u, NeckR * 1.18f);
    AdmitPosts(Work, Neck, 0.0f, High - 0.008f, GalleryHigh, 0.011f, NeckR * 0.02f);
    PrismSpecification Hood {};
    Hood.Low = GalleryLow; Hood.High = GalleryHigh; Hood.PostBreadth = 0.0125f; Hood.PostFoot = 0.018f; Hood.FootBand = 0.0f; Hood.HeadBand = 0.0f; Hood.FieldLatticed = true; Hood.FieldSkin = ScarletSilk; Hood.CarvingEnabled = false;
    Hood.FieldLattice = std::array<LatticeCategory, 3> { LatticeCategory::MeanderFret, LatticeCategory::LanternLight, LatticeCategory::WaterChestnut }[Random.NextBits() % 3u];
    AdmitPrismBody(Work, Gallery, Hood);
    AdmitPostDrops(Work, Gallery, 0.0f, GalleryLow - 0.018f, 0.0075f);
    AdmitBoss(Work, Gallery, 0.0f, GalleryHigh, Top, 0.025f);

    TasselSpecification Tassel {};
    Tassel.CordLength = 0.09f; Tassel.KnotSize = 0.026f; Tassel.BeadEnabled = true; Tassel.Pigment = Random.NextChance(0.6f) ? CrimsonThread : IndigoThread;
    const PlanFigure Arms = PlanFigure::FormulatePolygon(4u, NeckR * 1.18f);
    const float A = NeckR * 1.18f;
    AdmitSpineRing(Bench, Arms, std::array<Axis2D, 5> { Axis2D { 0.012f, Top - 0.016f }, { A * 0.45f, Top - 0.008f }, { A * 0.95f, GalleryHigh + 0.014f }, { A * 1.25f, GalleryHigh + 0.012f }, { A * 1.48f, GalleryHigh + 0.030f } }, 0.0115f, 0.0145f, SpineOrnament::RuyiScroll, 0.070f, Tassel);

    for (uint32_t Side = 0u; Side < 8u; ++Side) for (int Step = 0; Step < 5; ++Step)
    {
        const PlaneSeat Seat = Foot.SeatSide(Side, -0.002f, Low - 0.0065f);
        AdmitBeadString(Work, Seat.Locate(Foot.MeasureSide(Side) * (static_cast<float>(Step) - 2.0f) * 0.2f, 0.0f), 11u, 0.0032f);
    }
    AdmitBodyLight(Bench, Low + 0.005f, 0.080f, Belly * 0.98f, 1.1f);
    AdmitCentreTassel(Work, Low - 0.007f, 0.025f, 0.26f, Tassel.Pigment, 0.036f);
    Bench.Suspend(AdmitFinial(Work, Top - 0.002f, 0.024f, FinialCategory::FlamingJewel), 0.0050f);
    Work.Assembly.Traits = { "One silk over eight bent ribs", std::string("Gallery lattice: ") + DescribeLattice(Hood.FieldLattice) };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     HORN AND LOZENGE
//------------------------------------------------------------------------------------------------------------------------

void ConstructRamsHorn(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t Form = Random.NextBits() % 3u; // 📝 0 olive, 1 double gourd, 2 shouldered jar
    const float H = Form == 1u ? Random.NextBetween(0.42f, 0.48f) : Random.NextBetween(0.36f, 0.44f), B = Random.NextBetween(0.132f, 0.152f), N = 0.055f;
    static const std::array<std::vector<Axis2D>, 3> Fractions {{
        { { 0.0f, 0.0f }, { 0.55f, 0.14f }, { 0.97f, 0.40f }, { 1.0f, 0.56f }, { 0.72f, 0.82f }, { 0.0f, 1.0f } },
        { { 0.0f, 0.0f }, { 0.78f, 0.10f }, { 1.0f, 0.26f }, { 0.70f, 0.46f }, { 0.10f, 0.60f }, { 0.28f, 0.74f }, { 0.34f, 0.84f }, { 0.0f, 1.0f } },
        { { 0.0f, 0.0f }, { 0.36f, 0.12f }, { 0.58f, 0.36f }, { 1.0f, 0.68f }, { 0.80f, 0.88f }, { 0.04f, 1.0f } }
    }};
    std::vector<Axis2D> Controls {};
    for (const Axis2D& Point : Fractions[Form]) Controls.push_back({ Blend(N, B, Point.X), (Point.Y - 0.5f) * H });
    const std::vector<Axis2D> Profile = SampleSpline(Controls, 30u);
    const float Low = -H * 0.5f, High = H * 0.5f;
    Work.Accent = Brass; Work.Timber = Brass;
    AdmitRevolvedSkin(Work, Profile, 0u, 0.0f, OxHorn);
    AdmitTurning(Work, "Foot collar", { 0.0f, 0.0f, Low }, std::array<Axis2D, 7> { Axis2D { 0.012f, -0.026f }, { 0.034f, -0.020f }, { N * 1.02f, -0.008f }, { N * 1.10f, 0.002f }, { N * 1.02f, 0.010f }, { N * 0.80f, 0.010f }, { N * 0.76f, 0.004f } }, Brass, StockCategory::CastMetal);

    // Chased petals clasp foot and shoulder, cut to the exact curve of the horn
    const auto Clasp = [&](float Direction, uint32_t PetalCount, float Length, float Turn)
    {
        const float Start = Direction > 0.0f ? 0.0f : 1.0f;
        Work.Assembly.AdmitShaped("Clasping petals", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Brass, [&](BuildingSurface& Surface)
        {
            for (uint32_t Petal = 0u; Petal < PetalCount; ++Petal)
            {
                const float Middle = τ * (static_cast<float>(Petal) + Turn) / static_cast<float>(PetalCount);
                AuthorSheet(Surface, 8u, 10u, 0.05f, Length * H, 0.0012f, false, [&](float s, float t)
                {
                    const float  Side = Direction > 0.0f ? s * 2.0f - 1.0f : 1.0f - s * 2.0f, Narrow = t < 0.5f ? 1.0f : std::sqrt(std::max(0.0f, 1.0f - std::pow((t - 0.5f) * 2.0f, 1.8f)));
                    const float  Fraction = Saturate(Start + Direction * t * Length) * static_cast<float>(Profile.size() - 1u);
                    const size_t Row = std::min(Profile.size() - 2u, static_cast<size_t>(Fraction));
                    const Axis2D Point = Profile[Row] * (1.0f - Fraction + static_cast<float>(Row)) + Profile[Row + 1u] * (Fraction - static_cast<float>(Row));
                    const float  θ = Middle + Side * Narrow * π / static_cast<float>(PetalCount), Reach = Point.X + 0.0011f + 0.0022f * std::exp(-std::pow((std::max(std::fabs(Side), t) - 0.9f) / 0.08f, 2.0f));
                    return Axis3D { Reach * std::cos(θ), Reach * std::sin(θ), Point.Y };
                });
            }
        });
    };
    const uint32_t Petals = Random.NextChance(0.5f) ? 6u : 8u;
    Clasp(-1.0f, Petals, 0.19f, 0.0f);
    Clasp(1.0f, Petals, 0.13f, 0.5f);

    // Vented brass dome lets the smoke out
    AdmitTurning(Work, "Shoulder collar", { 0.0f, 0.0f, High }, std::array<Axis2D, 6> { Axis2D { N * 0.80f, -0.006f }, { N * 1.12f, -0.006f }, { N * 1.20f, 0.003f }, { N * 1.12f, 0.010f }, { N * 0.95f, 0.020f }, { N * 0.90f, 0.022f } }, Brass, StockCategory::CastMetal);
    Work.Assembly.AdmitShaped("Vent bars", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Brass, [&](BuildingSurface& Surface)
    {
        for (int Bar = 0; Bar < 10; ++Bar)
        {
            const float θ = τ * static_cast<float>(Bar) / 10.0f;
            const std::array<Axis3D, 2> Path { Axis3D { std::cos(θ) * N * 0.84f, std::sin(θ) * N * 0.84f, High + 0.018f }, Axis3D { std::cos(θ) * N * 0.84f, std::sin(θ) * N * 0.84f, High + 0.050f } };
            AuthorTube(Surface, Path, 0.0028f, 8u);
        }
    });
    AdmitTurning(Work, "Vent dome", { 0.0f, 0.0f, High }, std::array<Axis2D, 9> { Axis2D { N * 0.70f, 0.047f }, { N * 1.12f, 0.046f }, { N * 1.30f, 0.052f }, { N * 1.30f, 0.058f }, { N * 1.16f, 0.064f }, { N * 0.90f, 0.082f }, { N * 0.50f, 0.098f }, { N * 0.34f, 0.112f }, { N * 0.36f, 0.122f } }, Brass, StockCategory::CastMetal, { 48u, 12u, 0.035f });

    TasselSpecification Tassel {};
    Tassel.CordLength = 0.13f; Tassel.KnotSize = 0.022f; Tassel.CapRadius = 0.0135f; Tassel.ThreadLength = 0.22f; Tassel.BeadEnabled = true;
    const PlanFigure Arms = PlanFigure::FormulatePolygon(Random.NextChance(0.5f) ? 4u : 3u, B * 1.2f, 0.4f);
    AdmitSpineRing(Bench, Arms, std::array<Axis2D, 4> { Axis2D { N * 1.02f, High + 0.005f }, { N * 1.50f, High + 0.026f }, { B * 0.95f, High + 0.022f }, { B * 1.20f, High + 0.038f } }, 0.0062f, 0.0080f, SpineOrnament::RuyiScroll, 0.055f, Tassel);
    AdmitBodyLight(Bench, Low + 0.0045f, Form == 1u ? 0.045f : 0.090f, B, 1.1f);
    AdmitCentreTassel(Work, Low - 0.024f, 0.022f, 0.24f, CrimsonThread, 0.034f);
    Bench.Suspend(AdmitFinial(Work, High + 0.120f, 0.026f, FinialCategory::LotusBud), 0.0026f, 0.20f, true);
    Work.Assembly.Traits = { std::array<const char*, 3> { "Olive form", "Double-gourd form", "Shouldered-jar form" }[Form], "One seamless body of fused horn" };
}

void ConstructInterlockedLozenge(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float D = Random.NextBetween(0.15f, 0.165f), E = D * Random.NextBetween(0.50f, 0.62f), H = Random.NextBetween(0.24f, 0.29f);
    Work.Timber = std::array<StockAppearance, 3> { Zitan, BlackLacquer, Rosewood }[Random.NextBits() % 3u];
    // 📝 Two overlapping lozenges become the floor plan; every post stands on a corner of the figure
    const PlanFigure Plan = PlanFigure::FormulateOutline({ { E + D, 0.0f }, { E, D }, { 0.0f, D - E }, { -E, D }, { -E - D, 0.0f }, { -E, -D }, { 0.0f, E - D }, { E, -D } });
    const float Low = -H * 0.5f, High = H * 0.5f, Yoke = High + 0.235f;
    PrismSpecification Body {};
    Body.Low = Low; Body.High = High; Body.PostBreadth = 0.0125f; Body.PostFoot = 0.020f; Body.FootBand = 0.030f; Body.HeadBand = 0.034f; Body.BandLattice = LatticeCategory::LanternLight; Body.BandSkin = PaintedSilk;
    Body.Motifs = { MotifCategory::Bamboo, MotifCategory::WinterPlum };
    AdmitPrismBody(Work, Plan, Body);

    // Cross-beams carry the figure on two cords from a cloud yoke
    for (const float Side : { -1.0f, 1.0f })
    {
        Work.Assembly.AdmitShaped("Cross beam", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Work.Timber, [&](BuildingSurface& Surface) { AuthorBar(Surface, { Side * E, -D, High + 0.002f }, { Side * E, D, High + 0.002f }, 0.0095f, 0.0115f, { 0, 0, 1 }); });
        AdmitTurning(Work, "Cord cap", { Side * E, 0.0f, High + 0.006f }, std::array<Axis2D, 5> { Axis2D { 0.0105f, 0.0f }, { 0.0110f, 0.006f }, { 0.0065f, 0.012f }, { 0.0075f, 0.020f }, { 0.0035f, 0.027f } }, Brass, StockCategory::CastMetal, { 20u, 0u, 0.0f });
        AdmitCord(Work, { Side * E, 0.0f, Yoke - 0.004f }, { Side * E, 0.0f, High + 0.026f }, 0.0026f, CrimsonThread);
        Bench.AppendLight(AdmitCandle(Work, { Side * E, 0.0f, Low + 0.0012f }, 0.066f, 0.0095f), D * 1.35f, 0.7f);
    }
    std::vector<Axis2D> Lower {}, Upper {};
    for (int Step = 0; Step <= 32; ++Step)
    {
        const float s = static_cast<float>(Step) / 16.0f - 1.0f, X = s * (E + 0.034f);
        Lower.push_back({ X, -0.008f - 0.006f * std::pow(std::fabs(std::cos(s * π * 2.5f)), 2.0f) });
        Upper.push_back({ X, 0.007f + 0.016f * std::exp(-s * s * 26.0f) + 0.007f * std::fabs(std::sin(s * π * 2.0f)) });
    }
    const PlaneSeat Front { { 0.0f, 0.0f, Yoke } };
    Work.Assembly.AdmitShaped("Cloud yoke", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Work.Timber, [&](BuildingSurface& Surface) { AuthorSilhouette(Surface, Front, Lower, Upper, 0.011f); });

    TasselSpecification Tassel {};
    Tassel.CordLength = 0.05f; Tassel.CapRadius = 0.0130f; Tassel.ThreadLength = 0.13f; Tassel.BeadEnabled = true; Tassel.ThreadCount = 44u;
    for (const uint32_t Corner : { 0u, 1u, 3u, 4u, 5u, 7u }) AdmitTassel(Work, Plan.LocateCorner(Corner, 0.0f, Low - 0.040f), Tassel);
    Bench.Suspend(AdmitFinial(Work, Yoke + 0.020f, 0.015f, FinialCategory::LotusBud), 0.0040f);
    Work.Assembly.Traits = { "Two linked lozenges in plan", "Carried on a cloud yoke by two cords" };
}

} // namespace Frontier::GeometrySpace::EastAsian
