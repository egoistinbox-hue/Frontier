/*============================================================================================================================================
                                                          STREETLANTERNLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Standing lights: marble and bronze palace lamps, lantern masts, Kasuga stone lantern, Edo street-corner lamp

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

void AdmitStoneCourse(JoineryBench& Bench, const char* Label, const PlanFigure& Plan, std::span<const Axis2D> Profile, const StockAppearance& Stone)
{
    Bench.Assembly.AdmitShaped(Label, StockCategory::CarvedStone, LoadDuty::Masonry, WorldDirections, Bench.Group, Stone, [&](BuildingSurface& Surface) { AuthorCourse(Surface, Plan, Profile); });
}

// Gilt pavilion glazed with horn, the head of both palace lamps. Returns the height of its finial.
float AdmitLampPavilion(LanternBench& Bench, const PlanFigure& Plan, float Low, float Height, LatticeCategory Lattice, uint32_t EavesCount, float Intensity)
{
    JoineryBench&         Work = Bench.Joinery;
    const StockAppearance Gilt { { 0.70f, 0.40f, 0.095f }, FinishCategory::Gilding, 0.12f };
    Work.Timber = Gilt; Work.Accent = Gilt; Work.Metal = Brass;
    const float Reach = Plan.MeasureReach(), Post = Reach * 0.082f, High = Low + Height;
    AdmitBoard(Work, Plan, Reach * 0.10f, Low - Post * 1.7f, Post * 1.1f);
    PrismSpecification Body {};
    Body.Low = Low; Body.High = High; Body.PostBreadth = Post; Body.PostFoot = Post * 0.9f; Body.PostHead = Post * 0.4f; Body.FootBand = Height * 0.20f; Body.HeadBand = Height * 0.16f; Body.FieldLatticed = true; Body.FieldLattice = Lattice; Body.BandLattice = LatticeCategory::LanternLight; Body.FieldSkin = OxHorn; Body.BandSkin = OxHorn; Body.CarvingEnabled = false;
    AdmitPrismBody(Work, Plan, Body);
    AdmitSpandrels(Work, Plan, Post * 0.2f, High - Body.HeadBand - Post * 0.36f, Post * 1.9f, Post);

    BracketSpecification Cluster {};
    Cluster.TimberGrade = Reach * 0.030f; Cluster.LateralReach = 2.8f; Cluster.ArmPigment = Gilt;
    AdmitBoard(Work, Plan, Post * 0.65f, High + Post * 0.28f, Post * 0.5f);
    const float Seat = High + Post * 0.76f, Bracket = MeasureBracketHeight(Cluster);
    AdmitBracketRing(Work, Plan, 0.0f, Seat, 2u, Cluster);
    const PlanFigure Beam = Plan.Enlarge(MeasureBracketReach(Cluster) * 0.95f);
    AdmitRails(Work, Beam, 0.0f, Seat + Bracket + Reach * 0.010f, Reach * 0.045f, Reach * 0.045f, false);
    EavesSpecification Eaves {};
    Eaves.Tile = Gilt; Eaves.Ridge = Gilt; Eaves.TileCount = Plan.CountCorners() == 4u ? 13u : 9u; Eaves.CornerFlare = 0.07f; Eaves.BoardThickness = Reach * 0.020f; Eaves.CornerLift = Reach * 0.15f; Eaves.BeastsEnabled = EavesCount == 1u && Plan.CountCorners() == 4u;
    float Crown = Seat + Bracket;
    for (uint32_t Tier = 0u; Tier < EavesCount; ++Tier)
    {
        const bool LastCondition = Tier + 1u == EavesCount;
        Eaves.EavesOffset = Reach * (Tier == 0u ? 0.40f : 0.05f); Eaves.CrownOffset = LastCondition ? -Plan.MeasureApothem() + Reach * 0.07f : -Plan.MeasureApothem() * 0.52f;
        Eaves.EavesHeight = Crown + Reach * 0.055f; Eaves.CrownHeight = Eaves.EavesHeight + Reach * (LastCondition ? (EavesCount == 1u ? 0.52f : 0.36f) : 0.20f);
        const EavesOutline Tips = AdmitEaves(Work, Plan, Eaves);
        if (Tier == 0u) for (const Axis3D& Tip : Tips.CornerTips) AdmitBell(Work, Tip, Reach * 0.17f);
        Crown = Eaves.CrownHeight;
        if (LastCondition) break;
        const PlanFigure Neck = Plan.Enlarge(-Plan.MeasureApothem() * 0.50f);
        AdmitBoard(Work, Neck, 0.0f, Crown - Reach * 0.030f, Reach * 0.14f);
        Crown += Reach * 0.075f;
    }
    // 📝 The king post ties the roof to the ceiling board, as in a full-size pavilion
    AdmitTurning(Work, "King post", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 4> { Axis2D { Reach * 0.080f, High + Post * 0.5f }, { Reach * 0.080f, Seat + Bracket }, { Reach * 0.090f, Crown - Reach * 0.04f }, { Reach * 0.105f, Crown + Reach * 0.01f } }, Gilt, StockCategory::TurnedTimber, { 20u, 0u, 0.0f });
    LightStation Light = AdmitCandle(Work, { 0.0f, 0.0f, Low + Post * 0.05f }, Height * 0.42f, Reach * 0.075f);
    Bench.AppendLight(Light, Reach * 1.02f, Intensity);
    return AdmitFinial(Work, Crown, Reach * 0.105f, FinialCategory::FlamingJewel, false);
}

// Timber mast clamped between two stones, with iron straps. Returns nothing; the mast stands on the pad at PadHeight.
void AdmitMast(JoineryBench& Bench, float Height, float Radius, float PadHeight, bool DrumCondition)
{
    AdmitStoneCourse(Bench, "Paving pad", PlanFigure::FormulateRectangle(0.72f, 0.72f), std::array<Axis2D, 5> { Axis2D { 0.0f, 0.0f }, { 0.006f, 0.012f }, { 0.006f, PadHeight * 0.62f }, { -0.010f, PadHeight * 0.70f }, { -0.070f, PadHeight } }, Granite);
    AdmitTurning(Bench, "Mast", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 4> { Axis2D { Radius, PadHeight - 0.002f }, { Radius * 1.02f, 0.9f }, { Radius * 0.90f, Height * 0.75f }, { Radius * 0.84f, Height } }, Bench.Timber, StockCategory::TurnedTimber, { 36u, 0u, 0.0f });
    for (const float Side : { -1.0f, 1.0f })
    {
        const float Y = Side * (Radius + 0.060f);
        Bench.Assembly.AdmitShaped("Clamp stone", StockCategory::CarvedStone, LoadDuty::Masonry, WorldDirections, Bench.Group, Granite, [&](BuildingSurface& Surface)
        {
            if (DrumCondition)
            {
                AuthorBar(Surface, { 0.0f, Y, PadHeight - 0.002f }, { 0.0f, Y, PadHeight + 0.17f }, 0.30f, 0.116f, { 0, 1, 0 });
                AuthorTurning(Surface, { 0.0f, Y, PadHeight + 0.30f }, std::array<Axis2D, 7> { Axis2D { 0.150f, -0.058f }, { 0.168f, -0.050f }, { 0.176f, -0.040f }, { 0.186f, 0.0f }, { 0.176f, 0.040f }, { 0.168f, 0.050f }, { 0.150f, 0.058f } }, { 56u, 0u, 0.0f }, { 0, 1, 0 });
                for (int Stud = 0; Stud < 24; ++Stud) for (const float Face : { -0.044f, 0.044f }) AuthorEllipsoid(Surface, { 0.178f * std::cos(τ * static_cast<float>(Stud) / 24.0f), Y + Face, PadHeight + 0.30f + 0.178f * std::sin(τ * static_cast<float>(Stud) / 24.0f) }, { 0.009f, 0.008f, 0.009f }, 8u);
                for (const float Face : { -1.0f, 1.0f }) { AuthorHoop(Surface, { 0.0f, Y + Face * 0.057f, PadHeight + 0.30f }, { 0, 1, 0 }, 0.128f, 0.0072f, 48u); AuthorEllipsoid(Surface, { 0.0f, Y + Face * 0.057f, PadHeight + 0.30f }, { 0.034f, 0.013f, 0.034f }, 14u); }
            }
            else
            {
                const PlaneSeat Seat { { 0.0f, Y, PadHeight - 0.002f } };
                AuthorSilhouette(Surface, Seat, std::array<Axis2D, 9> { Axis2D { -0.115f, 0.0f }, { -0.085f, 0.0f }, { -0.055f, 0.0f }, { -0.028f, 0.0f }, { 0.0f, 0.0f }, { 0.028f, 0.0f }, { 0.055f, 0.0f }, { 0.085f, 0.0f }, { 0.115f, 0.0f } }, std::array<Axis2D, 9> { Axis2D { -0.115f, 0.50f }, { -0.085f, 0.555f }, { -0.055f, 0.585f }, { -0.028f, 0.600f }, { 0.0f, 0.606f }, { 0.028f, 0.600f }, { 0.055f, 0.585f }, { 0.085f, 0.555f }, { 0.115f, 0.50f } }, 0.116f);
            }
        });
    }
    for (const float Level : { PadHeight + 0.17f, PadHeight + 0.42f })
    {
        Bench.Assembly.AdmitShaped("Iron strap", StockCategory::CastMetal, LoadDuty::Span, WorldDirections, Bench.Group, Iron, [&](BuildingSurface& Surface)
        {
            for (const float Hand : { -1.0f, 1.0f })
            {
                AuthorBar(Surface, { Hand * (Radius + 0.004f), -Radius - 0.128f, Level }, { Hand * (Radius + 0.004f), Radius + 0.128f, Level }, 0.012f, 0.030f, { 0, 0, 1 });
                AuthorBar(Surface, { -Radius - 0.030f, Hand * (Radius + 0.122f), Level }, { Radius + 0.030f, Hand * (Radius + 0.122f), Level }, 0.014f, 0.032f, { 0, 0, 1 });
            }
        });
    }
    for (const float Level : { 0.90f, Height * 0.55f, Height - 0.60f }) AdmitTurning(Bench, "Iron band", { 0.0f, 0.0f, Level }, std::array<Axis2D, 4> { Axis2D { Radius * 1.07f, -0.015f }, { Radius * 1.09f, -0.011f }, { Radius * 1.09f, 0.011f }, { Radius * 1.07f, 0.015f } }, Iron, StockCategory::CastMetal, { 36u, 0u, 0.0f });
}

// Small tiled cap that keeps rain from the end grain.
void AdmitMastCap(JoineryBench& Bench, float Height, float Radius, const StockAppearance& Tile)
{
    const PlanFigure Plan = PlanFigure::FormulateRectangle(Radius * 2.2f, Radius * 2.2f);
    AdmitBoard(Bench, Plan, 0.028f, Height - 0.030f, 0.022f);
    BracketSpecification Cluster {};
    Cluster.TimberGrade = 0.0105f; Cluster.LateralReach = 2.8f; Cluster.ArmPigment = GreenLacquer;
    AdmitBracketRing(Bench, Plan, 0.0f, Height - 0.009f, 0u, Cluster);
    const float Upper = Height - 0.009f + MeasureBracketHeight(Cluster);
    AdmitRails(Bench, Plan.Enlarge(MeasureBracketReach(Cluster) * 0.90f), 0.0f, Upper + 0.004f, 0.015f, 0.014f, false);
    EavesSpecification Eaves {};
    Eaves.EavesOffset = 0.125f; Eaves.CrownOffset = -Radius * 1.1f + 0.018f; Eaves.EavesHeight = Upper + 0.012f; Eaves.CrownHeight = Upper + 0.125f; Eaves.CornerLift = 0.036f; Eaves.TileCount = 9u; Eaves.BoardThickness = 0.0085f; Eaves.Tile = Tile; Eaves.Ridge = Tile;
    (void)AdmitEaves(Bench, Plan, Eaves);
    AdmitTurning(Bench, "King post", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 3> { Axis2D { 0.024f, Height - 0.012f }, { 0.024f, Upper }, { 0.022f, Upper + 0.124f } }, Bench.Timber, StockCategory::TurnedTimber, { 18u, 0u, 0.0f });
    const StockAppearance Kept = Bench.Accent;
    Bench.Accent = Tile;
    (void)AdmitFinial(Bench, Upper + 0.119f, 0.026f, FinialCategory::Gourd, false);
    Bench.Accent = Kept;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       PALACE LAMPS
//------------------------------------------------------------------------------------------------------------------------

void ConstructPalaceRoadLamp(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    const uint32_t Sides  = Random.NextChance(0.5f) ? 4u : 8u, Head = Random.NextChance(0.67f) ? 6u : 4u, EavesCount = Random.NextChance(0.65f) ? 2u : 1u;
    const float    Shaft  = Random.NextBetween(0.34f, 0.46f);
    AdmitStoneCourse(Work, "Paving kerb", PlanFigure::FormulateRectangle(0.78f, 0.78f), std::array<Axis2D, 3> { Axis2D { 0.0f, 0.0f }, { 0.0f, 0.062f }, { -0.008f, 0.070f } }, Granite);
    const PlanFigure Plan = Sides == 4u ? PlanFigure::FormulateRectangle(0.46f, 0.46f) : PlanFigure::FormulatePolygon(8u, 0.25f, π / 8.0f);
    PedestalSpecification Pedestal {};
    Pedestal.Height = 0.36f; Pedestal.WaistInset = 0.060f; Pedestal.PetalCount = 24u;
    const float Upper = AdmitPedestal(Work, Plan, 0.0695f, Pedestal), Column = Upper + Shaft;
    // Cloud-wrapped column between two lotus collars
    AdmitTurning(Work, "Column", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 5> { Axis2D { 0.096f, Upper - 0.001f }, { 0.088f, Upper + 0.03f }, { 0.082f, Blend(Upper, Column, 0.5f) }, { 0.086f, Column - 0.03f }, { 0.094f, Column + 0.001f } }, Marble, StockCategory::CarvedStone, { 48u, 0u, 0.0f });
    for (int Cloud = 0; Cloud < 12; ++Cloud)
    {
        const float θ = τ * static_cast<float>(Cloud) * 0.382f, Level = Blend(Upper + 0.05f, Column - 0.05f, static_cast<float>(Cloud) / 11.0f);
        const PlaneSeat Seat { { 0.0f, 0.0f, Level } };
        Work.Assembly.AdmitShaped("Cloud relief", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Work.Group, Marble, [&](BuildingSurface& Surface)
        {
            std::vector<Axis3D> Path {};
            for (const Axis2D& Point : FormulateVolute({ 0.0f, 0.0f }, 0.026f, 0.006f, static_cast<float>(Cloud), 1.4f, 24u)) { const float Turn = θ + Point.X / 0.085f; Path.push_back({ 0.0845f * std::cos(Turn), 0.0845f * std::sin(Turn), Seat.Origin.Z + Point.Y }); }
            AuthorTube(Surface, Path, 0.0068f, 6u, 0.6f);
        });
    }
    for (const float Direction : { 1.0f, -1.0f }) Work.Assembly.AdmitShaped("Lotus collar", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Work.Group, Marble, [&](BuildingSurface& Surface) { AuthorLotusRing(Surface, 12u, 0.088f, Direction > 0.0f ? Column - 0.055f : Upper + 0.050f, 0.050f, Direction, 0.042f, 0.008f); });
    AdmitStoneCourse(Work, "Capital slab", PlanFigure::FormulatePolygon(Head, 0.158f, π / static_cast<float>(Head)), std::array<Axis2D, 5> { Axis2D { -0.030f, Column - 0.001f }, { 0.0f, Column + 0.014f }, { 0.010f, Column + 0.020f }, { 0.010f, Column + 0.034f }, { 0.004f, Column + 0.040f } }, Marble);
    const LatticeCategory Lattice = std::array<LatticeCategory, 3> { LatticeCategory::SquareGrid, LatticeCategory::SteppedBrocade, LatticeCategory::LanternLight }[Random.NextBits() % 3u];
    const float           Reach   = 0.140f;
    AdmitLampPavilion(Bench, PlanFigure::FormulatePolygon(Head, Reach, π / static_cast<float>(Head)), Column + 0.039f + Reach * 0.082f * 1.7f, 0.215f, Lattice, EavesCount, 1.4f);
    Work.Assembly.Traits = { Sides == 4u ? "Square pedestal" : "Octagonal pedestal", std::string("Leaves: ") + DescribeLattice(Lattice), EavesCount == 2u ? "Double eaves" : "Single eaves" };
}

void ConstructImperialSquare(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    const float    B = Random.NextBetween(0.30f, 0.33f), Shaft = Random.NextBetween(0.42f, 0.56f);
    const uint32_t Sides = Random.NextChance(0.5f) ? 4u : 8u, EavesCount = Random.NextChance(0.5f) ? 2u : 1u;
    const PlanFigure Plan = PlanFigure::FormulateRectangle(B * 2.0f, B * 2.0f);
    PedestalSpecification Pedestal {};
    Pedestal.Height = 0.46f; Pedestal.WaistInset = 0.085f; Pedestal.PetalCount = Random.NextChance(0.5f) ? 20u : 24u;
    const float Upper = AdmitPedestal(Work, Plan, 0.0f, Pedestal), Column = Upper + Shaft, S = B * 0.62f;
    const PlanFigure Post = Sides == 4u ? PlanFigure::FormulateRectangle(S * 2.0f, S * 2.0f) : PlanFigure::FormulatePolygon(8u, S * 1.06f, π / 8.0f);
    AdmitStoneCourse(Work, "Shaft", Post, std::array<Axis2D, 6> { Axis2D { 0.012f, Upper - 0.001f }, { 0.012f, Upper + 0.020f }, { 0.0f, Upper + 0.032f }, { -0.012f, Column - 0.040f }, { 0.004f, Column - 0.024f }, { 0.004f, Column + 0.001f } }, Marble);
    // Scrolling vine in low relief on every face
    for (uint32_t Side = 0u; Side < Post.CountCorners(); ++Side)
    {
        const PlaneSeat Seat = Post.SeatSide(Side, -0.0055f, (Upper + Column) * 0.5f);
        const float     Span = std::min(Post.MeasureSide(Side) * 0.30f, Shaft * 0.16f);
        Work.Assembly.AdmitShaped("Vine relief", StockCategory::CarvedStone, LoadDuty::Fitting, Seat.Directions(), Work.Group, Marble, [&](BuildingSurface& Surface)
        {
            for (int Curl = 0; Curl < 4; ++Curl)
            {
                const float Hand = Curl % 2 == 0 ? 1.0f : -1.0f, Level = (static_cast<float>(Curl) - 1.5f) * Shaft * 0.20f;
                std::vector<Axis3D> Path {};
                for (const Axis2D& Point : FormulateVolute({ Hand * Span * 0.35f, Level }, Span, Span * 0.16f, Hand > 0.0f ? π : 0.0f, Hand * 1.3f, 26u)) Path.push_back(Seat.Locate(Point.X, Point.Y));
                AuthorTube(Surface, Path, 0.0068f, 6u, 0.6f);
            }
        });
    }
    const float R = B * 0.98f;
    AdmitStoneCourse(Work, "Capital slab", PlanFigure::FormulateRectangle(S * 2.0f, S * 2.0f), std::array<Axis2D, 6> { Axis2D { 0.0f, Column - 0.001f }, { 0.010f, Column + 0.018f }, { 0.046f, Column + 0.050f }, { 0.056f, Column + 0.058f }, { 0.056f, Column + 0.078f }, { 0.048f, Column + 0.084f } }, Marble);
    Work.Assembly.AdmitShaped("Capital petals", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Work.Group, Marble, [&](BuildingSurface& Surface) { AuthorLotusCourse(Surface, PlanFigure::FormulateRectangle(S * 2.0f, S * 2.0f), Pedestal.PetalCount, 0.001f, Column + 0.004f, 0.050f, 1.0f, 0.044f, 0.010f); });
    const LatticeCategory Lattice = std::array<LatticeCategory, 3> { LatticeCategory::WaterChestnut, LatticeCategory::SteppedBrocade, LatticeCategory::LanternLight }[Random.NextBits() % 3u];
    AdmitLampPavilion(Bench, PlanFigure::FormulatePolygon(4u, R, π / 4.0f), Column + 0.083f + R * 0.082f * 1.7f, 0.33f, Lattice, EavesCount, 2.2f);
    Work.Assembly.Traits = { Sides == 4u ? "Square shaft" : "Octagonal shaft", std::string("Leaves: ") + DescribeLattice(Lattice), EavesCount == 2u ? "Double eaves" : "Single eaves with beasts" };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          MASTS
//------------------------------------------------------------------------------------------------------------------------

void ConstructTwinArmMast(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    Work.Timber = RedLacquer;
    const float Height = Random.NextBetween(2.45f, 2.70f), Radius = 0.052f, Reach = Random.NextBetween(0.44f, 0.52f), Arm = Height - 0.30f, Pad = 0.11f;
    AdmitMast(Work, Height, Radius, Pad, false);
    std::vector<Axis3D> Beam {};
    for (int Step = 0; Step <= 30; ++Step) { const float X = Blend(-Reach, Reach, static_cast<float>(Step) / 30.0f), T = std::fabs(X) / Reach; Beam.push_back({ X, 0.0f, Arm + 0.050f * std::pow(T, 6.0f) }); }
    Work.Assembly.AdmitShaped("Cross arm", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, RedLacquer, [&](BuildingSurface& Surface) { AuthorSweep(Surface, Beam, FormulateRectangleSection(0.042f, 0.058f, 0.006f)); });
    for (const float Side : { -1.0f, 1.0f })
    {
        Work.Assembly.AdmitShaped("Fret bracket", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, RedLacquer, [&](BuildingSurface& Surface)
        {
            const auto Path = [&](std::vector<Axis2D> Points) { std::vector<Axis3D> Line {}; for (const Axis2D& Point : Points) Line.push_back({ Side * Point.X, 0.0f, Arm + Point.Y }); return Line; };
            AuthorTube(Surface, Path(SampleSpline(std::array<Axis2D, 5> { Axis2D { 0.045f, -0.24f }, { 0.070f, -0.17f }, { 0.110f, -0.10f }, { 0.170f, -0.065f }, { 0.215f, -0.020f } }, 22u)), 0.0125f, 8u);
            AuthorTube(Surface, Path(FormulateVolute({ 0.095f, -0.052f }, 0.046f, 0.010f, 3.6f, -1.2f, 20u)), 0.0095f, 7u, 0.6f);
        });
        AdmitTurning(Work, "Arm cap", { Side * Reach, 0.0f, Arm + 0.018f }, std::array<Axis2D, 5> { Axis2D { 0.018f, 0.0f }, { 0.030f, 0.012f }, { 0.032f, 0.045f }, { 0.022f, 0.062f }, { 0.006f, 0.074f } }, GoldLeaf, StockCategory::CastMetal, { 24u, 0u, 0.0f });
        const Axis3D Ring { Side * (Reach - 0.045f), 0.0f, Arm - 0.0180f };
        Work.Assembly.AdmitShaped("Hanging ring", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorHoop(Surface, Ring, { 0, 1, 0 }, 0.0150f, 0.0030f, 20u); });

        // Everyday wind-proof lantern in oiled paper, tapering to the foot
        const float  H = 0.235f, Head = 0.090f, Foot = 0.066f, Drop = 0.20f;
        const Axis3D Eye = Ring - Axis3D { 0.0f, 0.0f, Drop };
        AdmitChain(Work, Ring - Axis3D { 0, 0, 0.0130f }, Eye - Axis3D { 0, 0, 0.0060f }, 0.0026f);
        const uint32_t Enclosing = Work.Assembly.QueryActiveVolume();
        const Axis3D   Seat      = Eye - Axis3D { 0.0f, 0.0f, H * 0.5f + 0.0570f + 0.0120f * 2.82f };
        Work.Assembly.OpenVolume({ Seat, 0 }, {});
        const PlanFigure Plan = PlanFigure::FormulatePolygon(6u, Foot, π / 6.0f), Mouth = Plan.Enlarge(Head - Foot);
        PrismSpecification Body {};
        Body.Low = -H * 0.5f; Body.High = H * 0.5f; Body.UpperOffset = Head - Foot; Body.PostBreadth = 0.0092f; Body.PostFoot = 0.012f; Body.PostHead = 0.004f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.FieldSkin = OiledPaper; Body.FieldLatticed = true; Body.FieldLattice = LatticeCategory::UprightSticks;
        AdmitPrismBody(Work, Plan, Body);
        AdmitBoard(Work, Mouth, 0.008f, H * 0.5f + 0.002f, 0.009f);
        AdmitTurning(Work, "Vent cap", { 0.0f, 0.0f, H * 0.5f + 0.0100f }, std::array<Axis2D, 7> { Axis2D { 0.036f, 0.0f }, { 0.036f, 0.018f }, { 0.050f, 0.021f }, { 0.050f, 0.025f }, { 0.030f, 0.037f }, { 0.012f, 0.046f }, { 0.010f, 0.050f } }, RedLacquer, StockCategory::TurnedTimber, { 28u, 0u, 0.0f });
        (void)AdmitFinial(Work, H * 0.5f + 0.0585f, 0.0120f, FinialCategory::LotusBud);
        LightStation Light = AdmitOilDish(Work, { 0.0f, 0.0f, -H * 0.5f + 0.0012f }, 0.030f);
        Light.Position     = Light.Position + Seat;
        Bench.AppendLight(Light, Head, 1.0f);
        AdmitTassel(Work, { 0.0f, 0.0f, -H * 0.5f - 0.0055f }, { 0.030f, 0.0f, 0.0120f, 0.085f, 34u, false, CrimsonThread });
        Work.Assembly.ReopenVolume(Enclosing);
    }
    AdmitMastCap(Work, Height, Radius, GreenTile);
    Work.Assembly.Traits = { "One timber forms both arms", "Mast " + std::to_string(static_cast<int>(Height * 100.0f)) + " cm" };
}

void ConstructDragonMast(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    Work.Timber = Rosewood;
    const float    Height = Random.NextBetween(2.75f, 3.0f), Radius = 0.056f, Reach = Random.NextBetween(0.52f, 0.62f), Arm = Height - 0.36f, Pad = 0.17f, BodyH = Random.NextBetween(0.36f, 0.44f);
    const uint32_t Ribs = Random.NextChance(0.5f) ? 12u : 16u;
    AdmitMast(Work, Height, Radius, Pad, true);
    std::vector<Axis3D> Beam {};
    for (int Step = 0; Step <= 36; ++Step) { const float X = Blend(-Reach, Reach, static_cast<float>(Step) / 36.0f); Beam.push_back({ X, 0.0f, Arm + 0.050f * std::pow(std::fabs(X) / Reach, 2.2f) }); }
    Work.Assembly.AdmitShaped("Bowed beam", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Rosewood, [&](BuildingSurface& Surface) { AuthorSweep(Surface, Beam, FormulateRectangleSection(0.042f, 0.062f, 0.007f)); });
    for (const float Side : { -1.0f, 1.0f })
    {
        Axis3D Mouth {};
        Work.Assembly.AdmitShaped("Dragon head", StockCategory::CarvedTimber, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { Mouth = AuthorSculpture(Surface, RetrieveDragonHead(), { Side * Reach, 0.0f, Arm + 0.050f }, { Side, 0.0f, 0.16f }, { 0, 0, 1 }, 0.24f); });
        Work.Assembly.AdmitShaped("Vine brace", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, { { 0.30f, 0.13f, 0.045f }, FinishCategory::Lacquer, 0.08f }, [&](BuildingSurface& Surface)
        {
            const auto Lay = [&](std::vector<Axis2D> Points, float Thick, float Finish) { std::vector<Axis3D> Path {}; for (const Axis2D& Point : Points) Path.push_back({ Side * Point.X, 0.0f, Arm + Point.Y }); AuthorTube(Surface, Path, Thick, 8u, Finish); };
            Lay(SampleSpline(std::array<Axis2D, 6> { Axis2D { 0.048f, -0.36f }, { 0.090f, -0.30f }, { 0.100f, -0.21f }, { 0.170f, -0.13f }, { 0.280f, -0.10f }, { 0.360f, -0.012f } }, 34u), 0.0140f, 1.0f);
            Lay(FormulateVolute({ 0.135f, -0.245f }, 0.050f, 0.011f, 2.35f, -1.4f, 24u), 0.0120f, 0.6f);
            Lay(FormulateVolute({ 0.160f, -0.078f }, 0.052f, 0.010f, -1.3f, 1.4f, 24u), 0.0120f, 0.6f);
            Lay(FormulateVolute({ 0.295f, -0.145f }, 0.046f, 0.010f, 1.9f, -1.35f, 24u), 0.0120f, 0.6f);
        });
        const Axis3D Ring = Mouth - Axis3D { 0.0f, 0.0f, 0.011f };
        Work.Assembly.AdmitShaped("Hoist ring", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorHoop(Surface, Ring, { 0, 1, 0 }, 0.0160f, 0.0036f, 22u); });

        // Tall ribbed barrel in oiled paper under a bamboo rain shade
        const float  R = 0.125f, Rim = R * 0.72f, Low = -BodyH * 0.5f, High = BodyH * 0.5f;
        const Axis3D Eye = Ring - Axis3D { 0.0f, 0.0f, 0.0160f + 0.140f }, Seat = Eye - Axis3D { 0.0f, 0.0f, High + 0.0760f };
        AdmitCord(Work, Ring - Axis3D { 0, 0, 0.0135f }, Eye - Axis3D { 0, 0, 0.0050f }, 0.0036f, { 0.10f, 0.06f, 0.03f });
        const uint32_t Enclosing = Work.Assembly.QueryActiveVolume();
        Work.Assembly.OpenVolume({ Seat, 0 }, {});
        std::vector<Axis2D> Profile {};
        for (int Step = 0; Step <= 24; ++Step) { const float t = static_cast<float>(Step) / 24.0f; Profile.push_back({ Blend(Rim, R, std::pow(std::sin(π * (0.03f + 0.94f * t)), 0.62f)), Blend(Low, High, t) }); }
        AdmitRevolvedSkin(Work, Profile, Ribs, 0.0045f, OiledPaper);
        AdmitRibs(Work, Profile, Ribs, 0.0024f, 0.0046f, SplitBamboo);
        for (int Hoop = 1; Hoop < 7; ++Hoop) AdmitHoop(Work, Profile[static_cast<size_t>(Hoop * 24 / 7)].X - 0.0056f, Profile[static_cast<size_t>(Hoop * 24 / 7)].Y, 0.0015f, SplitBamboo);
        AdmitTurning(Work, "Turned foot", { 0.0f, 0.0f, Low }, std::array<Axis2D, 5> { Axis2D { Rim * 1.02f, -0.016f }, { Rim * 1.10f, -0.010f }, { Rim * 1.10f, 0.006f }, { Rim * 1.04f, 0.010f }, { Rim * 0.90f, 0.010f } }, Rosewood, StockCategory::TurnedTimber, { 48u, 0u, 0.0f });
        AdmitTurning(Work, "Turned head", { 0.0f, 0.0f, High }, std::array<Axis2D, 5> { Axis2D { Rim * 1.04f, -0.008f }, { Rim * 1.13f, -0.002f }, { Rim * 1.13f, 0.012f }, { Rim * 1.04f, 0.018f }, { Rim * 0.70f, 0.018f } }, Rosewood, StockCategory::TurnedTimber, { 48u, 0u, 0.0f });
        Work.Assembly.AdmitShaped("Shade struts", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface)
        {
            for (int Leg = 0; Leg < 4; ++Leg) { const float θ = τ * static_cast<float>(Leg) / 4.0f + 0.4f; const Axis3D O { std::cos(θ), std::sin(θ), 0.0f }; AuthorTube(Surface, SampleSpline(std::array<Axis3D, 3> { O * (Rim * 0.90f) + Axis3D { 0, 0, High + 0.016f }, O * (Rim * 0.84f) + Axis3D { 0, 0, High + 0.034f }, O * 0.010f + Axis3D { 0, 0, High + 0.056f } }, 10u), 0.0026f, 6u); }
        });
        AdmitTurning(Work, "Rain shade", { 0.0f, 0.0f, High }, std::array<Axis2D, 5> { Axis2D { Rim * 1.40f, 0.0262f }, { Rim * 1.46f, 0.0285f }, { Rim * 1.05f, 0.0425f }, { Rim * 0.55f, 0.0560f }, { 0.012f, 0.0640f } }, { { 0.30f, 0.155f, 0.050f }, FinishCategory::BambooStrip, 0.2f }, StockCategory::BambooStrip, { 48u, 16u, 0.02f });
        Work.Assembly.AdmitShaped("Shade eye", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorHoop(Surface, { 0.0f, 0.0f, High + 0.0690f }, { 0, 1, 0 }, 0.0062f, 0.0018f, 18u); });
        LightStation Light = AdmitCandle(Work, { 0.0f, 0.0f, Low + 0.0096f }, 0.120f, 0.0130f);
        Light.Position     = Light.Position + Seat;
        Bench.AppendLight(Light, R, 1.3f);
        AdmitTassel(Work, { 0.0f, 0.0f, Low - 0.0150f }, { 0.045f, 0.028f, 0.0190f, 0.18f, 64u, false, CrimsonThread });
        Work.Assembly.ReopenVolume(Enclosing);
    }
    // Halyard between its cleats
    const float Cleat = -Radius * 0.98f;
    Work.Assembly.AdmitShaped("Halyard", StockCategory::Cord, LoadDuty::Fitting, WorldDirections, Work.Group, { { 0.13f, 0.080f, 0.040f }, FinishCategory::Cordage, 0.2f }, [&](BuildingSurface& Surface)
    {
        AuthorTube(Surface, SampleSpline(std::array<Axis3D, 5> { Axis3D { Cleat + 0.008f, 0.0f, Arm - 0.100f }, { Cleat - 0.018f, 0.0f, Arm - 0.112f }, { Cleat - 0.026f, 0.004f, Blend(Arm, 1.24f, 0.5f) }, { Cleat - 0.022f, 0.0f, 1.26f }, { Cleat + 0.008f, 0.0f, 1.235f } }, 40u), 0.0034f, 6u);
    });
    AdmitMastCap(Work, Height, Radius, GreyTile);
    Work.Assembly.Traits = { "Mast " + std::to_string(static_cast<int>(Height * 100.0f)) + " cm", std::to_string(Ribs) + "-rib barrels", "Drum stones, iron strapped" };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       STONE AND CEDAR
//------------------------------------------------------------------------------------------------------------------------

void ConstructKasugaStone(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    const StockAppearance Stone { { 0.215f, 0.215f, 0.185f }, FinishCategory::DressedStone, 0.60f };
    const float Shaft = Random.NextBetween(0.62f, 0.78f), Spread = Random.NextBetween(0.96f, 1.06f);
    Work.Timber = Stone; Work.Accent = Stone;
    const auto Hexagon = [&](float Radius) { return PlanFigure::FormulatePolygon(6u, Radius * Spread, π / 6.0f); };
    // Six members, dry-stacked: foot, shaft, platform, fire-box, roof, jewel
    AdmitStoneCourse(Work, "Foot slab", Hexagon(0.36f), std::array<Axis2D, 4> { Axis2D { 0.0f, 0.0f }, { 0.0f, 0.085f }, { -0.012f, 0.100f }, { -0.020f, 0.102f } }, Stone);
    AdmitTurning(Work, "Foot lotus", { 0.0f, 0.0f, 0.100f }, std::array<Axis2D, 6> { Axis2D { 0.265f, 0.0f }, { 0.262f, 0.020f }, { 0.225f, 0.058f }, { 0.160f, 0.082f }, { 0.150f, 0.092f }, { 0.140f, 0.094f } }, Stone, StockCategory::CarvedStone, { 48u, 12u, 0.05f });
    const float S0 = 0.192f, S1 = S0 + Shaft;
    AdmitTurning(Work, "Shaft", { 0.0f, 0.0f, S0 }, std::array<Axis2D, 12> { Axis2D { 0.116f, 0.0f }, { 0.106f, Shaft * 0.05f }, { 0.102f, Shaft * 0.46f }, { 0.114f, Shaft * 0.470f }, { 0.119f, Shaft * 0.485f }, { 0.119f, Shaft * 0.515f }, { 0.114f, Shaft * 0.530f }, { 0.101f, Shaft * 0.54f }, { 0.102f, Shaft * 0.92f }, { 0.114f, Shaft * 0.935f }, { 0.118f, Shaft * 0.97f }, { 0.118f, Shaft } }, Stone, StockCategory::CarvedStone, { 48u, 0u, 0.0f });
    AdmitStoneCourse(Work, "Platform", Hexagon(0.315f), std::array<Axis2D, 6> { Axis2D { -0.170f, S1 - 0.001f }, { -0.130f, S1 + 0.022f }, { -0.040f, S1 + 0.062f }, { 0.0f, S1 + 0.074f }, { 0.0f, S1 + 0.122f }, { -0.010f, S1 + 0.132f } }, Stone);
    Work.Assembly.AdmitShaped("Platform petals", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Work.Group, Stone, [&](BuildingSurface& Surface) { AuthorLotusRing(Surface, 12u, 0.125f * Spread, S1 + 0.012f, 0.052f, 1.0f, 0.090f, 0.014f); });

    // Hollow fire-box: six stone posts, two papered windows, a deer and the sun and moon openings
    const PlanFigure Box = Hexagon(0.205f);
    const float      F0 = S1 + 0.131f, F1 = F0 + 0.225f, Middle = (F0 + F1) * 0.5f;
    AdmitStoneCourse(Work, "Fire-box sill", Box, std::array<Axis2D, 3> { Axis2D { 0.004f, F0 }, { 0.004f, F0 + 0.026f }, { 0.0f, F0 + 0.030f } }, Stone);
    AdmitStoneCourse(Work, "Fire-box lintel", Box, std::array<Axis2D, 3> { Axis2D { 0.0f, F1 - 0.028f }, { 0.004f, F1 - 0.024f }, { 0.004f, F1 } }, Stone);
    AdmitPosts(Work, Box, -0.012f, F0 + 0.028f, F1 - 0.026f, 0.034f);
    for (uint32_t Side = 0u; Side < 6u; ++Side)
    {
        const PlaneSeat Seat    = Box.SeatSide(Side, -0.018f, Middle);
        const float     Breadth = Box.MeasureSide(Side), Tall = F1 - F0 - 0.050f;
        if (Side % 3u == 0u)
        {
            AdmitPane(Work, Seat.Shift(0.0f, 0.0f, -0.006f), Breadth * 0.86f, Breadth * 0.86f, Tall, 0.0f, WhitePaper);
            const StockAppearance Kept = Work.Timber;
            Work.Timber = Cedar;
            AdmitLattice(Work, Seat, Breadth * 0.82f, Tall, LatticeCategory::SquareGrid, 0.0085f, 0.0110f);
            Work.Timber = Kept;
            continue;
        }
        // 📝 A round opening: the slab is a ring of stone from the window edge to the box edge
        const float Opening = Side % 3u == 1u ? 0.042f : 0.036f;
        Work.Assembly.AdmitShaped(Side % 3u == 1u ? "Sun leaf" : "Moon leaf", StockCategory::CarvedStone, LoadDuty::Cladding, Seat.Directions(), Work.Group, Stone, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, 40u, 3u, 0.5f, 0.06f, 0.022f, true, [&](float s, float t)
            {
                const float θ = τ * s, X = std::cos(θ), Y = std::sin(θ), HX = Breadth * 0.44f, HY = Tall * 0.52f;
                const float Border = std::min(HX / std::max(1.0e-4f, std::fabs(X)), HY / std::max(1.0e-4f, std::fabs(Y)));
                const float Inner  = Side % 3u == 1u ? Opening : Opening * (X > 0.0f ? 1.0f : 1.0f - 0.75f * std::fabs(X));
                return Seat.Locate(X * Blend(Border, Inner, t), Y * Blend(Border, Inner, t), 0.010f);
            });
        });
        AdmitPane(Work, Seat.Shift(0.0f, 0.0f, -0.0118f), Breadth * 0.80f, Breadth * 0.80f, Tall, 0.0f, WhitePaper);
    }
    Bench.AppendLight(AdmitOilDish(Work, { 0.0f, 0.0f, F0 + 0.0295f }, 0.046f), 0.21f, 2.0f);

    // Heavy roof with fern curls, then the jewel on its lotus
    EavesSpecification Eaves {};
    Eaves.EavesOffset = 0.165f * Spread; Eaves.CrownOffset = -Box.MeasureApothem() + 0.055f; Eaves.EavesHeight = F1 + 0.052f; Eaves.CrownHeight = F1 + 0.205f; Eaves.CornerLift = 0.030f; Eaves.CornerFlare = 0.05f; Eaves.TileCount = 3u; Eaves.BoardThickness = 0.050f; Eaves.RaftersEnabled = false; Eaves.Tile = Stone; Eaves.Ridge = Stone;
    for (uint32_t Side = 0u; Side < 6u; ++Side)
    {
        // 📝 Stone roofs carry no tiles, so the slope is laid directly from the shared surface
        Work.Assembly.AdmitShaped("Roof stone", StockCategory::CarvedStone, LoadDuty::Cladding, Box.SeatSide(Side, 0.0f, 0.0f).Directions(), Work.Group, Stone, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, 20u, 12u, 0.4f, 0.3f, Eaves.BoardThickness, false, [&](float s, float t) { return EvaluateEaves(Box, Eaves, Side, s * 2.0f - 1.0f, 1.0f - t); });
        });
        std::vector<Axis3D> Ridge {};
        for (int Row = 0; Row <= 12; ++Row) Ridge.push_back(EvaluateEaves(Box, Eaves, Side, -1.0f, static_cast<float>(Row) / 12.0f * 0.97f) + Axis3D { 0, 0, 0.004f });
        const Axis3D Tip = Ridge.back(), Outward = NormalizeAxis({ Tip.X, Tip.Y, 0.0f });
        for (const Axis2D& Point : FormulateVolute({ 0.018f, 0.050f }, 0.046f, 0.012f, -1.2f, 1.05f, 22u)) Ridge.push_back(Tip + Outward * Point.X + Axis3D { 0, 0, Point.Y });
        Work.Assembly.AdmitShaped("Fern curl", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Work.Group, Stone, [&](BuildingSurface& Surface) { AuthorTube(Surface, Ridge, 0.0190f, 9u, 0.62f); });
    }
    AdmitStoneCourse(Work, "Roof heart", Box, std::array<Axis2D, 4> { Axis2D { 0.0f, F1 - 0.001f }, { 0.0f, F1 + 0.060f }, { -0.070f, F1 + 0.110f }, { -0.130f, F1 + 0.190f } }, Stone);
    AdmitTurning(Work, "Jewel seat", { 0.0f, 0.0f, F1 + 0.186f }, std::array<Axis2D, 6> { Axis2D { 0.070f, 0.0f }, { 0.066f, 0.022f }, { 0.046f, 0.030f }, { 0.052f, 0.042f }, { 0.072f, 0.056f }, { 0.066f, 0.066f } }, Stone, StockCategory::CarvedStone, { 32u, 8u, 0.06f });
    AdmitTurning(Work, "Jewel", { 0.0f, 0.0f, F1 + 0.250f }, std::array<Axis2D, 8> { Axis2D { 0.030f, 0.0f }, { 0.050f, 0.018f }, { 0.060f, 0.044f }, { 0.056f, 0.070f }, { 0.040f, 0.094f }, { 0.020f, 0.112f }, { 0.007f, 0.126f }, { 0.002f, 0.134f } }, Stone, StockCategory::CarvedStone, { 32u, 0u, 0.0f });
    Work.Assembly.Traits = { "Six members stacked dry", "Sun and moon openings" };
}

void ConstructStreetCorner(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    Bench.Settle(SupportCategory::Ground);
    Work.Timber = Cedar;
    const float Post = Random.NextBetween(1.18f, 1.34f), Wide = Random.NextBetween(0.24f, 0.28f), Tall = Random.NextBetween(0.40f, 0.46f), Low = Post + 0.050f, High = Low + Tall;
    AdmitTurning(Work, "Ground stone", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 5> { Axis2D { 0.215f, 0.0f }, { 0.225f, 0.030f }, { 0.205f, 0.062f }, { 0.150f, 0.082f }, { 0.080f, 0.088f } }, Granite, StockCategory::CarvedStone, { 40u, 7u, 0.05f });
    Work.Assembly.AdmitShaped("Lamp post", StockCategory::CarvedTimber, LoadDuty::Upright, WorldDirections, Work.Group, Cedar, [&](BuildingSurface& Surface) { AuthorBar(Surface, { 0, 0, 0.060f }, { 0, 0, Post + 0.045f }, 0.066f, 0.066f, { 0, 1, 0 }); });
    for (int Side = 0; Side < 4; ++Side)
    {
        const float  θ = π * 0.5f * static_cast<float>(Side);
        const Axis3D O { std::cos(θ), std::sin(θ), 0.0f };
        Work.Assembly.AdmitShaped("Raking brace", StockCategory::CarvedTimber, LoadDuty::Upright, WorldDirections, Work.Group, Cedar, [&](BuildingSurface& Surface) { AuthorBar(Surface, O * 0.150f + Axis3D { 0, 0, 0.066f }, O * 0.026f + Axis3D { 0, 0, 0.36f }, 0.034f, 0.034f, { 0, 0, 1 }); });
        Work.Assembly.AdmitShaped("Tray bracket", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Cedar, [&](BuildingSurface& Surface) { AuthorBar(Surface, O * 0.026f + Axis3D { 0, 0, Post - 0.130f }, O * (Wide * 0.42f) + Axis3D { 0, 0, Post + 0.024f }, 0.026f, 0.030f, { 0, 0, 1 }); });
    }
    const PlanFigure Plan = PlanFigure::FormulateRectangle(Wide, Wide);
    AdmitBoard(Work, Plan, 0.026f, Post + 0.018f, 0.020f);
    PrismSpecification Body {};
    Body.Low = Low; Body.High = High; Body.PostBreadth = 0.0230f; Body.PostFoot = 0.016f; Body.PostHead = 0.010f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.FieldSkin = WhitePaper; Body.FieldLatticed = true; Body.FieldLattice = LatticeCategory::SquareGrid;
    AdmitPrismBody(Work, Plan, Body);
    // Notice brushed on the front paper: three strokes stand for "beware of fire"
    const PlaneSeat Front = Plan.SeatSide(0u, -0.0048f, (Low + High) * 0.5f);
    Work.Assembly.AdmitShaped("Brushed notice", StockCategory::StretchedSkin, LoadDuty::Fitting, Front.Directions(), Work.Group, { { 0.020f, 0.017f, 0.015f }, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
    {
        for (int Sign = 0; Sign < 3; ++Sign)
        {
            const float Level = (1.0f - static_cast<float>(Sign)) * Tall * 0.24f, U = Wide * 0.13f;
            for (const std::array<Axis2D, 3>& Stroke : { std::array<Axis2D, 3> { Axis2D { -U, U * 0.55f }, { 0.0f, U * 0.65f }, { U, U * 0.5f } }, std::array<Axis2D, 3> { Axis2D { 0.0f, U }, { -U * 0.05f, 0.0f }, { -U * 0.9f, -U } }, std::array<Axis2D, 3> { Axis2D { 0.0f, U * 0.1f }, { U * 0.45f, -U * 0.55f }, { U, -U } } })
            {
                std::vector<Axis3D> Path {};
                for (const Axis2D& Point : SampleSpline(Stroke, 8u)) Path.push_back(Front.Locate(Point.X, Level + Point.Y, 0.0006f));
                AuthorTube(Surface, Path, 0.0036f, 5u, 0.45f);
            }
        }
    });
    Bench.AppendLight(AdmitOilDish(Work, { 0.0f, 0.0f, Low + 0.0010f }, 0.040f), Wide * 0.72f, 1.6f);

    // Gabled board roof on a ridge beam
    const float Ridge = High + 0.135f, Eave = High + 0.014f, Run = Wide * 0.5f + 0.082f, Length = Wide * 0.5f + 0.070f;
    for (const float Side : { -1.0f, 1.0f })
    {
        const PlaneSeat Gable { { 0.0f, Side * (Wide * 0.5f - 0.004f), High + 0.004f }, { Side < 0.0f ? 1.0f : -1.0f, 0, 0 }, { 0, 0, 1 }, { 0, Side, 0 } };
        Work.Assembly.AdmitShaped("Gable board", StockCategory::CarvedTimber, LoadDuty::Cladding, Gable.Directions(), Work.Group, Cedar, [&](BuildingSurface& Surface) { AuthorSilhouette(Surface, Gable, std::array<Axis2D, 3> { Axis2D { -Wide * 0.5f, -0.012f }, { 0.0f, -0.012f }, { Wide * 0.5f, -0.012f } }, std::array<Axis2D, 3> { Axis2D { -Wide * 0.5f, 0.054f }, { 0.0f, 0.128f }, { Wide * 0.5f, 0.054f } }, 0.014f); });
        const Axis3D Low0 { Side * Run, 0.0f, Eave }, High0 { Side * -0.004f, 0.0f, Ridge }, Slope = NormalizeAxis(Low0 - High0), Normal = NormalizeAxis(Axis3D { -Slope.Z * Side, 0.0f, Slope.X * Side });
        for (int Board = 0; Board < 4; ++Board)
        {
            const float T0 = static_cast<float>(Board) / 4.0f, T1 = static_cast<float>(Board + 1) / 4.0f + 0.035f;
            const Axis3D Middle = Blend(High0, Low0, (T0 + T1) * 0.5f) + Normal * (0.0060f + (Board % 2 == 0 ? 0.0f : 0.0052f));
            Work.Assembly.AdmitShaped("Roof board", StockCategory::CarvedTimber, LoadDuty::Cladding, { Axis3D { 0, 1, 0 }, Slope, Normal }, Work.Group, Cedar, [&](BuildingSurface& Surface) { AuthorBar(Surface, Middle - Axis3D { 0, Length, 0 }, Middle + Axis3D { 0, Length, 0 }, EvaluateLength(Low0 - High0) * (T1 - T0), 0.0110f, Normal); });
        }
    }
    Work.Assembly.AdmitShaped("Ridge beam", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Cedar, [&](BuildingSurface& Surface)
    {
        AuthorBar(Surface, { 0.0f, -Length - 0.012f, Ridge + 0.014f }, { 0.0f, Length + 0.012f, Ridge + 0.014f }, 0.044f, 0.028f, { 0, 0, 1 });
        AuthorBar(Surface, { 0.0f, -Wide * 0.5f, High + 0.112f }, { 0.0f, Wide * 0.5f, High + 0.112f }, 0.022f, 0.026f, { 0, 0, 1 });
    });
    Work.Assembly.Traits = { "Cedar joinery, papered sashes", "Post " + std::to_string(static_cast<int>(Post * 100.0f)) + " cm" };
}

} // namespace Frontier::GeometrySpace::EastAsian
