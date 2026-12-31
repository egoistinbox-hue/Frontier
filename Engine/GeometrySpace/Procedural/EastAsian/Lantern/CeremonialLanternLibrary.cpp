/*============================================================================================================================================
                                                        CEREMONIALLANTERNLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Festival and temple lanterns: pagoda, satellite bearer, ritual canopy, trotting horse, lotus, Obon kiriko, Korean wedding silk

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternLibrary.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     TIERED WORK
//------------------------------------------------------------------------------------------------------------------------

void ConstructPagodaTower(LanternBench& Bench)
{
    ConstructionRandom& Random  = Bench.Chance();
    JoineryBench&       Work    = Bench.Joinery;
    const uint32_t Sides   = Random.NextChance(0.5f) ? 6u : 8u, Storeys = Random.NextChance(0.67f) ? 5u : 7u;
    const float    Foot    = 0.128f * (Storeys == 7u ? 0.94f : 1.0f), Rise = (Storeys == 7u ? 0.074f : 0.090f) * Random.NextBetween(0.96f, 1.05f);
    const StockAppearance Tile = std::array<StockAppearance, 3> { GreenTile, StockAppearance { { 0.52f, 0.23f, 0.02f }, FinishCategory::GlazedCeramic, 0.06f }, GreyTile }[Random.NextBits() % 3u];
    const LatticeCategory Window = std::array<LatticeCategory, 3> { LatticeCategory::SquareGrid, LatticeCategory::WaterChestnut, LatticeCategory::SteppedBrocade }[Random.NextBits() % 3u];
    Work.Timber = RedLacquer;
    const auto PlanAt = [&](uint32_t Storey) { return PlanFigure::FormulatePolygon(Sides, Foot * (1.0f - 0.44f * std::pow(static_cast<float>(Storey) / static_cast<float>(Storeys - 1u), 1.15f)), π / static_cast<float>(Sides)); };

    // Gilt lotus foot under a moulded plinth
    const PlanFigure Ground = PlanAt(0u);
    Work.Assembly.AdmitShaped("Lotus foot", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface)
    {
        AuthorCourse(Surface, Ground, std::array<Axis2D, 5> { Axis2D { 0.006f, -0.008f }, { 0.014f, -0.004f }, { 0.014f, 0.002f }, { 0.010f, 0.005f }, { 0.004f, 0.005f } });
        AuthorTurning(Surface, { 0.0f, 0.0f, -0.006f }, std::array<Axis2D, 5> { Axis2D { 0.010f, -0.040f }, { Foot * 0.35f, -0.034f }, { Foot * 0.62f, -0.024f }, { Foot * 0.72f, -0.010f }, { Foot * 0.74f, 0.0f } });
        AuthorLotusRing(Surface, Sides * 3u, Foot * 0.70f, -0.034f, 0.029f, 1.0f, Foot * 0.26f, 0.006f);
    });

    float Level = 0.004f;
    for (uint32_t Storey = 0u; Storey < Storeys; ++Storey)
    {
        const PlanFigure Plan  = PlanAt(Storey);
        const float      Scale = Plan.MeasureReach() / Foot, High = Rise * (1.0f - 0.16f * static_cast<float>(Storey) / static_cast<float>(Storeys - 1u)), Wall = High * 0.60f, Post = 0.0074f * (1.0f - 0.25f * (1.0f - Scale));
        AdmitBoard(Work, Plan, 0.007f * Scale, Level - 0.0012f, 0.0034f);
        PrismSpecification Body {};
        Body.Low = Level + 0.003f; Body.High = Level + Wall; Body.PostBreadth = Post; Body.PostFoot = 0.004f; Body.PostHead = 0.002f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.FieldSkin = WhitePaper; Body.FieldLatticed = true;
        Body.FieldLattice = Storey % 2u == 0u ? Window : LatticeCategory::UprightSticks;
        AdmitPrismBody(Work, Plan, Body);
        AdmitBalustrade(Work, Plan, 0.0075f * Scale, Level + 0.0015f, Wall * 0.24f, Post * 0.55f);

        const PlanFigure Next = Storey + 1u < Storeys ? PlanAt(Storey + 1u) : PlanFigure::FormulatePolygon(Sides, Foot * 0.16f, π / static_cast<float>(Sides));
        BracketSpecification Cluster {};
        Cluster.TimberGrade = 0.0021f * Scale; Cluster.LateralReach = 2.6f; Cluster.ArmPigment = GreenLacquer;
        AdmitBracketRing(Work, Plan, 0.0f, Level + Wall + Post * 0.40f, 1u, Cluster);
        EavesSpecification Eaves {};
        Eaves.EavesOffset = 0.040f * Scale; Eaves.CrownOffset = -(Plan.MeasureApothem() - Next.MeasureApothem()) - 0.001f; Eaves.EavesHeight = Level + Wall + High * 0.145f; Eaves.CrownHeight = Level + High * (Storey + 1u < Storeys ? 1.0f : 1.22f) + 0.0008f;
        Eaves.CornerLift = 0.013f * Scale; Eaves.CornerFlare = 0.10f; Eaves.TileCount = 9u; Eaves.BoardThickness = 0.0030f; Eaves.Tile = Tile; Eaves.Ridge = Tile;
        const EavesOutline Outline = AdmitEaves(Work, Plan, Eaves);
        for (const Axis3D& Tip : Outline.CornerTips) AdmitBell(Work, Tip, 0.0125f * Scale);
        if (Storey % 2u == 0u) Bench.AppendLight(AdmitCandle(Work, { Plan.MeasureReach() * 0.42f, 0.0f, Level + 0.0018f }, Wall * 0.32f, 0.0050f), Plan.MeasureReach(), Storey == 0u ? 0.5f : 0.38f);
        Level += High;
    }

    // Spire with wheels, 相轮
    const float    Crown  = Level + Rise * 0.16f;
    // 📝 A heart pillar, 心柱, runs from the foot to the spire and carries every floor, as in the timber towers
    AdmitTurning(Work, "Heart pillar", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 3> { Axis2D { 0.0048f, -0.0070f }, { 0.0044f, Level * 0.5f }, { 0.0040f, Crown + 0.0060f } }, RedLacquer, StockCategory::TurnedTimber, { 14u, 0u, 0.0f });
    const uint32_t Wheels = Random.NextChance(0.5f) ? 7u : 9u;
    AdmitTurning(Work, "Spire", { 0.0f, 0.0f, Crown }, std::array<Axis2D, 8> { Axis2D { Foot * 0.30f, -0.026f }, { Foot * 0.27f, -0.006f }, { Foot * 0.12f, 0.004f }, { Foot * 0.16f, 0.012f }, { Foot * 0.06f, 0.020f }, { 0.0036f, 0.026f }, { 0.0030f, 0.112f }, { 0.0026f, 0.116f } }, GoldLeaf, StockCategory::CastMetal, { 24u, 0u, 0.0f });
    for (uint32_t Wheel = 0u; Wheel < Wheels; ++Wheel)
    {
        const float Fraction = static_cast<float>(Wheel) / static_cast<float>(Wheels - 1u), R = Blend(0.0150f, 0.0075f, Fraction), Height = Crown + Blend(0.032f, 0.092f, Fraction);
        AdmitTurning(Work, "Spire wheel", { 0.0f, 0.0f, Height }, std::array<Axis2D, 4> { Axis2D { R * 0.9f, -0.0011f }, { R, -0.0004f }, { R, 0.0004f }, { R * 0.9f, 0.0011f } }, GoldLeaf, StockCategory::CastMetal, { 22u, 0u, 0.0f });
    }
    AdmitCentreTassel(Work, -0.044f, 0.018f, 0.17f, CrimsonThread, 0.026f);
    Bench.Suspend(AdmitFinial(Work, Crown + 0.110f, 0.0095f, FinialCategory::LotusBud), 0.0020f, 0.13f, true);
    Work.Assembly.Traits = { std::to_string(Storeys) + " storeys on a " + (Sides == 6u ? "hexagon" : "octagon"), std::string("Windows: ") + DescribeLattice(Window), std::to_string(Wheels) + "-wheel spire" };
}

void ConstructSatelliteBearer(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t Lobes = 4u + Random.NextBits() % 3u;
    const float    R = Random.NextBetween(0.185f, 0.21f), H = Random.NextBetween(0.30f, 0.36f), Cusp = Random.NextBetween(0.12f, 0.17f), CapR = R * 1.24f, Phase = π * 0.5f + π / static_cast<float>(Lobes);
    Work.Timber = Rosewood;
    const PlanFigure Plan = PlanFigure::FormulateLobed(Lobes, R, Cusp, Phase), Cap = PlanFigure::FormulateLobed(Lobes, CapR, Cusp, Phase);
    const float Low = -H * 0.5f, High = H * 0.5f, CapLow = High + 0.045f, CapHigh = CapLow + 0.070f, Top = CapHigh + Random.NextBetween(0.11f, 0.15f);

    // Bent silk follows the flower plan, one panel per lobe
    const auto Wrap = [&](const PlanFigure& Figure, float Lower, float Upper, const StockAppearance& Skin)
    {
        const uint32_t Columns = Figure.CountCorners();
        Work.Assembly.AdmitShaped("Flower skin", StockCategory::StretchedSkin, LoadDuty::Cladding, WorldDirections, Work.Group, Skin, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, Columns, 8u, 1.2f, Upper - Lower, 0.0007f, true, [&](float s, float t)
            {
                const float    Position = s * static_cast<float>(Columns);
                const uint32_t Corner   = static_cast<uint32_t>(Position) % Columns;
                return Blend(Figure.LocateCorner(Corner, -0.0040f, Blend(Lower, Upper, t)), Figure.LocateCorner(Corner + 1u, -0.0040f, Blend(Lower, Upper, t)), Position - std::floor(Position));
            });
        });
    };
    Wrap(Plan, Low, High, PaintedSilk);
    Wrap(Cap, CapLow, CapHigh, EmberSilk);
    AdmitBoard(Work, Plan, -0.001f, Low - 0.009f, 0.013f);
    for (const float Height : { Low, Low + 0.024f, High - 0.024f, High }) AdmitRails(Work, Plan, 0.0f, Height, 0.012f, Height == Low || Height == High ? 0.017f : 0.008f, false);
    for (const float Height : { CapLow, CapHigh }) AdmitRails(Work, Cap, 0.0f, Height, 0.012f, 0.015f, false);
    AdmitPosts(Work, Plan, 0.0f, Low - 0.030f, CapHigh + 0.006f, 0.0145f);
    AdmitPosts(Work, Cap, 0.0f, CapLow - 0.030f, CapHigh + 0.006f, 0.0125f);
    AdmitPostDrops(Work, Plan, 0.0f, Low - 0.030f, 0.0085f);
    AdmitPostDrops(Work, Cap, 0.0f, CapLow - 0.030f, 0.0085f);
    AdmitSpokes(Work, Cap, 0.0f, 0.0f, CapLow, 0.009f, 0.010f);
    AdmitBoss(Work, Cap, 0.0f, CapHigh, Top, 0.026f);

    // Cloud fret in the upper band
    for (uint32_t Corner = 0u; Corner < Cap.CountCorners(); Corner += 2u)
    {
        const PlaneSeat Seat = Cap.SeatSide(Corner, 0.0015f, (CapLow + CapHigh) * 0.5f);
        Work.Assembly.AdmitShaped("Cloud fret", StockCategory::LatticePanel, LoadDuty::Fitting, Seat.Directions(), Work.Group, Work.Timber, [&](BuildingSurface& Surface)
        {
            for (const float Hand : { -1.0f, 1.0f })
            {
                std::vector<Axis3D> Path {};
                for (const Axis2D& Point : SampleSpline(std::array<Axis2D, 5> { Axis2D { 0.0f, Hand * 0.031f }, { Hand * 0.011f, Hand * 0.020f }, { Hand * 0.016f, 0.0f }, { Hand * 0.006f, -Hand * 0.011f }, { -Hand * 0.002f, 0.0f } }, 14u)) Path.push_back(Seat.Locate(Point.X, Point.Y));
                AuthorTube(Surface, Path, 0.0021f, 6u);
            }
        });
    }

    // Every arm carries a lantern of its own on its own cord
    const uint32_t        Faces      = Random.NextChance(0.5f) ? 4u : 6u;
    const bool            Taper      = Random.NextChance(0.5f);
    const StockAppearance SmallSkin  = Random.NextChance(0.5f) ? ScarletSilk : OiledPaper;
    const float           SmallR = 0.047f, SmallH = 0.105f, Reach = R * 2.0f;
    for (const uint32_t Corner : Cap.ListPostCorners())
    {
        const Axis2D Point   = Cap.LocateCorner(Corner);
        const float  Length  = std::hypot(Point.X, Point.Y);
        const Axis3D Outward { Point.X / Length, Point.Y / Length, 0.0f };
        std::vector<Axis3D> Controls {};
        for (const Axis2D& Station : { Axis2D { 0.014f, Top - 0.018f }, Axis2D { Length * 0.45f, Top - 0.002f }, Axis2D { Length * 0.88f, CapHigh + 0.036f }, Axis2D { Length * 1.02f, CapHigh + 0.013f }, Axis2D { Blend(Length, Reach, 0.45f), CapHigh + 0.018f }, Axis2D { Reach, CapHigh + 0.065f } }) Controls.push_back(Outward * Station.X + Axis3D { 0.0f, 0.0f, Station.Y });
        const Axis3D Ring   = AdmitSpine(Work, Controls, 0.0125f, 0.0165f, SpineOrnament::DragonHead, 0.13f);
        const Axis3D Eye    = Ring - Axis3D { 0.0f, 0.0f, 0.075f };
        AdmitCord(Work, Ring + Axis3D { 0.0f, 0.0f, 0.003f }, Eye - Axis3D { 0.0f, 0.0f, 0.004f }, 0.0021f, CrimsonThread);

        // 📝 The small lantern is built at the origin of its own volume and moved under the ring
        const uint32_t Enclosing = Work.Assembly.QueryActiveVolume();
        Work.Assembly.OpenVolume({ Eye - Axis3D { 0.0f, 0.0f, SmallH * 0.5f + 0.054f }, 0 }, {});
        const PlanFigure Small = PlanFigure::FormulatePolygon(Faces, Taper ? SmallR * 0.74f : SmallR, π / static_cast<float>(Faces));
        PrismSpecification Body {};
        Body.Low = -SmallH * 0.5f; Body.High = SmallH * 0.5f; Body.UpperOffset = Taper ? SmallR * 0.26f * std::cos(π / static_cast<float>(Faces)) : 0.0f; Body.PostBreadth = 0.0066f; Body.PostFoot = 0.007f; Body.PostHead = 0.005f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.FieldSkin = SmallSkin; Body.FieldLatticed = !Taper; Body.FieldLattice = LatticeCategory::LanternLight;
        AdmitPrismBody(Work, Small, Body);
        const PlanFigure Mouth = Small.Enlarge(Body.UpperOffset);
        for (const uint32_t Post : Mouth.ListPostCorners())
        {
            const Axis3D Start = Mouth.LocateCorner(Post, 0.0f, SmallH * 0.5f + 0.002f);
            const std::array<Axis3D, 4> Bail { Start, Axis3D { Start.X * 0.7f, Start.Y * 0.7f, SmallH * 0.5f + 0.017f }, Axis3D { Start.X * 0.3f, Start.Y * 0.3f, SmallH * 0.5f + 0.022f }, Axis3D { 0.0f, 0.0f, SmallH * 0.5f + 0.034f } };
            Work.Assembly.AdmitShaped("Bail", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Work.Timber, [&](BuildingSurface& Surface) { AuthorTube(Surface, SampleSpline(Bail, 10u), 0.0022f, 6u); });
        }
        (void)AdmitFinial(Work, SmallH * 0.5f + 0.029f, 0.0088f, FinialCategory::LotusBud);
        LightStation Light = AdmitCandle(Work, { 0.0f, 0.0f, -SmallH * 0.5f + 0.0012f }, 0.022f, 0.0050f);
        Light.Position     = Light.Position + Eye - Axis3D { 0.0f, 0.0f, SmallH * 0.5f + 0.054f };
        Bench.AppendLight(Light, SmallR, 0.16f);
        TasselSpecification Pendant {};
        Pendant.CordLength = 0.034f; Pendant.CapRadius = 0.0110f; Pendant.ThreadLength = 0.115f; Pendant.ThreadCount = 40u;
        AdmitTassel(Work, { 0.0f, 0.0f, -SmallH * 0.5f - 0.0035f }, Pendant);
        Work.Assembly.ReopenVolume(Enclosing);
    }
    Work.Assembly.AdmitShaped("Painted roundels", StockCategory::LatticePanel, LoadDuty::Fitting, WorldDirections, Work.Group, { { 0.46f, 0.030f, 0.028f }, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
    {
        for (uint32_t Lobe = 0u; Lobe < Lobes; ++Lobe)
        {
            const uint32_t  Middle = Lobe * 14u + 7u;
            const PlaneSeat Seat   = Plan.SeatCorner(Middle, -0.0034f, 0.0f);
            for (int Petal = 0; Petal < 6; ++Petal) AuthorEllipsoid(Surface, Seat.Locate(0.024f * std::cos(τ * static_cast<float>(Petal) / 6.0f), 0.024f * std::sin(τ * static_cast<float>(Petal) / 6.0f)), Seat.Right * 0.0f + Axis3D { 0.0095f, 0.0095f, 0.0095f }, 8u);
        }
    });
    AdmitBodyLight(Bench, Low + 0.0035f, 0.075f, CapR, 1.1f);
    AdmitCentreTassel(Work, Low - 0.008f, 0.025f, 0.26f, CrimsonThread, 0.040f);
    Bench.Suspend(AdmitFinial(Work, Top - 0.002f, 0.026f, FinialCategory::Gourd), 0.0050f);
    Work.Assembly.Traits = { std::to_string(Lobes) + "-lobed flower plan", std::to_string(Lobes) + " satellite lanterns", Taper ? "Tapered satellites" : "Prism satellites" };
}

void ConstructRitualCanopy(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    R = Random.NextBetween(0.225f, 0.25f);
    const uint32_t Laps = Random.NextChance(0.5f) ? 10u : 12u;
    struct Scheme { Axis3D First, Second, Third; const char* Label; };
    const Scheme Cloth = std::array<Scheme, 3> { Scheme { { 0.72f, 0.040f, 0.018f }, { 0.80f, 0.40f, 0.045f }, { 0.020f, 0.16f, 0.32f }, "Vermilion and gold" }, Scheme { { 0.80f, 0.38f, 0.035f }, { 0.72f, 0.045f, 0.022f }, { 0.020f, 0.21f, 0.12f }, "Imperial yellow" }, Scheme { { 0.020f, 0.10f, 0.44f }, { 0.80f, 0.44f, 0.08f }, { 0.72f, 0.045f, 0.025f }, "Azure" } }[Random.NextBits() % 3u];
    Work.Timber = GoldLeaf;
    AdmitTurning(Work, "Centre rod", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 4> { Axis2D { 0.0045f, -0.392f }, { 0.0045f, -0.10f }, { 0.0045f, 0.0f }, { 0.0045f, 0.012f } }, Brass, StockCategory::CastMetal, { 12u, 0u, 0.0f });
    AdmitTurning(Work, "Crown boss", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 6> { Axis2D { 0.016f, -0.030f }, { 0.036f, -0.022f }, { 0.040f, -0.012f }, { 0.024f, -0.002f }, { 0.014f, 0.006f }, { 0.010f, 0.012f } }, GoldLeaf, StockCategory::CastMetal);

    // Three gilt hoops on curved spokes, each hung with a pleated valance and cloud-collar lappets
    const std::array<float, 3> Radii { R * 0.56f, R * 0.79f, R }, Levels { -0.040f, -0.098f, -0.158f };
    for (int Spoke = 0; Spoke < 8; ++Spoke)
    {
        const float θ = τ * static_cast<float>(Spoke) / 8.0f;
        const Axis3D Outward { std::cos(θ), std::sin(θ), 0.0f };
        const std::array<Axis3D, 5> Controls { Outward * 0.022f + Axis3D { 0, 0, -0.018f }, Outward * (Radii[0] * 0.7f) + Axis3D { 0, 0, -0.020f }, Outward * Radii[0] + Axis3D { 0, 0, Levels[0] }, Outward * Radii[1] + Axis3D { 0, 0, Levels[1] }, Outward * Radii[2] + Axis3D { 0, 0, Levels[2] } };
        Work.Assembly.AdmitShaped("Canopy spoke", StockCategory::BambooStrip, LoadDuty::Span, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface) { AuthorTube(Surface, SampleSpline(Controls, 20u), 0.0028f, 7u); });
    }
    AdmitRevolvedSkin(Work, std::array<Axis2D, 6> { Axis2D { Radii[0], Levels[0] + 0.001f }, { Radii[0] * 0.86f, -0.029f }, { Radii[0] * 0.66f, -0.021f }, { Radii[0] * 0.44f, -0.017f }, { 0.034f, -0.016f }, { 0.026f, -0.015f } }, 0u, 0.0f, { Cloth.First, FinishCategory::SilkCloth, 0.0f });
    for (size_t Tier = 0u; Tier < 3u; ++Tier)
    {
        const float Hoop = Radii[Tier], Level = Levels[Tier];
        AdmitHoop(Work, Hoop, Level, 0.0030f, GoldLeaf);
        if (Tier < 2u) AdmitRevolvedSkin(Work, std::array<Axis2D, 3> { Axis2D { Radii[Tier + 1u] - 0.002f, Levels[Tier + 1u] + 0.002f }, { (Hoop + Radii[Tier + 1u]) * 0.5f, (Level + Levels[Tier + 1u]) * 0.5f + 0.006f }, { Hoop - 0.001f, Level - 0.001f } }, 0u, 0.0f, { Tier == 0u ? Cloth.Second : Cloth.First, FinishCategory::SilkCloth, 0.0f });
        AdmitRevolvedSkin(Work, std::array<Axis2D, 4> { Axis2D { Hoop + 0.002f, Level - 0.062f }, { Hoop + 0.0015f, Level - 0.040f }, { Hoop + 0.0010f, Level - 0.018f }, { Hoop + 0.0005f, Level } }, 0u, 0.0035f, { Tier == 1u ? Cloth.First : Cloth.Second, FinishCategory::SilkCloth, 0.0f }, 48u);
        for (uint32_t Lap = 0u; Lap < Laps; ++Lap)
        {
            const float Middle = τ * (static_cast<float>(Lap) + 0.5f * static_cast<float>(Tier % 2u)) / static_cast<float>(Laps), Half = π / static_cast<float>(Laps) * 0.94f;
            Work.Assembly.AdmitShaped("Cloud lappet", StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, { Lap % 2u == 0u ? Cloth.First : Cloth.Third, FinishCategory::SilkCloth, 0.0f }, [&](BuildingSurface& Surface)
            {
                AuthorSheet(Surface, 14u, 6u, Half * 2.0f * Hoop, 0.05f, 0.0016f, false, [&](float s, float t)
                {
                    const float X = s * 2.0f - 1.0f, Drop = 0.052f * (0.55f + 0.45f * std::pow(std::max(0.0f, std::cos(X * π * 0.5f)), 0.8f) + 0.13f * std::exp(-std::pow((std::fabs(X) - 0.56f) / 0.16f, 2.0f)));
                    const float θ = Middle + X * Half, Reach = Hoop + 0.0072f + 0.006f * (1.0f - t);
                    return Axis3D { Reach * std::cos(θ), Reach * std::sin(θ), Level + 0.0015f - Drop * (1.0f - t) };
                });
                std::vector<Axis3D> Tie {};
                for (const float s : { -1.0f, -0.3f, 0.3f, 1.0f }) Tie.push_back({ (Hoop + 0.0055f) * std::cos(Middle + s * Half * 0.96f), (Hoop + 0.0055f) * std::sin(Middle + s * Half * 0.96f), Level + 0.0005f });
                AuthorTube(Surface, Tie, 0.0026f, 6u);
            });
        }
    }

    // Silk drum below, on a turned pan, with loose streamers from the outer hoop
    const PlanFigure Drum = PlanFigure::FormulatePolygon(8u, R * 0.46f, π / 8.0f);
    PrismSpecification Body {};
    Body.Low = -0.385f; Body.High = -0.185f; Body.PostBreadth = 0.0085f; Body.PostFoot = 0.006f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.Motifs = { MotifCategory::WinterPlum, MotifCategory::Bamboo }; Body.PostHead = 0.012f;
    AdmitPrismBody(Work, Drum, Body);
    AdmitSpokes(Work, Drum, 0.0f, 0.0f, Body.High, 0.0050f, 0.0060f);
    for (int Streamer = 0; Streamer < 6; ++Streamer)
    {
        const float  θ = τ * (static_cast<float>(Streamer) + 0.5f) / 6.0f, Length = Random.NextBetween(0.26f, 0.32f), Sway = Random.NextSigned() * 0.02f;
        const Axis3D Outward { std::cos(θ), std::sin(θ), 0.0f }, Side { -Outward.Y, Outward.X, 0.0f };
        const Axis3D Pigment = std::array<Axis3D, 3> { Cloth.First, Cloth.Second, Axis3D { 0.62f, 0.55f, 0.42f } }[static_cast<size_t>(Streamer % 3)];
        Work.Assembly.AdmitShaped("Streamer", StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, { Pigment, FinishCategory::SilkCloth, 0.0f }, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, 3u, 16u, 0.024f, Length, 0.0008f, false, [&](float s, float t)
            {
                const float Fall = 1.0f - t, X = (s - 0.5f) * 0.026f * (Fall > 0.86f ? 1.0f - (Fall - 0.86f) / 0.14f * 0.8f : 1.0f);
                return Outward * (R - 0.001f + 0.012f * std::sin(Fall * 4.0f) * Fall) + Side * (X + Sway * Fall * Fall) + Axis3D { 0.0f, 0.0f, Levels[2] + 0.001f - Length * Fall };
            });
        });
    }
    TasselSpecification Tassel {};
    Tassel.CordLength = 0.060f; Tassel.CapRadius = 0.0095f; Tassel.ThreadLength = 0.075f; Tassel.ThreadCount = 28u; Tassel.Pigment = AmberThread;
    for (uint32_t Lap = 0u; Lap < Laps; ++Lap)
    {
        const float θ = τ * static_cast<float>(Lap) / static_cast<float>(Laps);
        AdmitTassel(Work, { R * std::cos(θ), R * std::sin(θ), Levels[2] - 0.001f }, Tassel);
    }
    LightStation Light = AdmitCandle(Work, { 0.026f, 0.0f, Body.Low + 0.0012f }, 0.066f, 0.0100f);
    Bench.AppendLight(Light, R * 0.98f, 1.0f);
    AdmitCentreTassel(Work, Body.Low - 0.006f, 0.022f, 0.20f, CrimsonThread, 0.034f);
    Bench.Suspend(AdmitFinial(Work, 0.010f, 0.017f, FinialCategory::FlamingJewel), 0.0045f);
    Work.Assembly.Traits = { Cloth.Label, std::to_string(Laps) + " lappets to a tier" };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  TURNING AND FLOWERING
//------------------------------------------------------------------------------------------------------------------------

void ConstructTrottingHorse(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    R = Random.NextBetween(0.145f, 0.16f), H = Random.NextBetween(0.29f, 0.34f), Low = -H * 0.5f, High = H * 0.5f, RotorR = R * 0.62f;
    const uint32_t Slats = Random.NextChance(0.5f) ? 10u : 12u, Vanes = 10u + 2u * (Random.NextBits() % 3u), Riders = 5u + Random.NextBits() % 2u;
    Work.Timber = BlackLacquer;
    const std::array<Axis2D, 3> Wall { Axis2D { R, Low }, { R, 0.0f }, { R, High } };
    AdmitRevolvedSkin(Work, Wall, 0u, 0.0f, WhitePaper);
    AdmitRibs(Work, std::array<Axis2D, 2> { Axis2D { R, Low - 0.004f }, { R, High + 0.004f } }, Slats, 0.0026f, 0.0040f, SplitBamboo);
    for (const float Height : { Low, High })
    {
        Work.Assembly.AdmitShaped("Turned rim", StockCategory::TurnedTimber, LoadDuty::Span, WorldDirections, Work.Group, BlackLacquer, [&](BuildingSurface& Surface)
        {
            std::vector<Axis3D> Path {};
            for (int Step = 0; Step < 72; ++Step) Path.push_back({ (R + 0.004f) * std::cos(τ * static_cast<float>(Step) / 72.0f), (R + 0.004f) * std::sin(τ * static_cast<float>(Step) / 72.0f), Height });
            SweepDirective Directive {};
            Directive.LoopCondition = true;
            AuthorSweep(Surface, Path, FormulateRectangleSection(0.013f, 0.012f), Directive);
        });
        AdmitHoop(Work, R + 0.0110f, Height, 0.0016f, GoldLeaf);
    }
    for (int Plate = 0; Plate < 14; ++Plate)
    {
        const float θ = τ * static_cast<float>(Plate) / 14.0f;
        const PlaneSeat Seat { { (R + 0.005f) * std::cos(θ), (R + 0.005f) * std::sin(θ), High + 0.004f }, { -std::sin(θ), std::cos(θ), 0.0f }, { 0.0f, 0.0f, 1.0f }, { std::cos(θ), std::sin(θ), 0.0f } };
        std::vector<Axis2D> Lower {}, Upper {};
        for (int Step = 0; Step <= 14; ++Step)
        {
            const float s = static_cast<float>(Step) / 7.0f - 1.0f, X = s * π * (R + 0.005f) / 14.0f * 0.96f;
            Lower.push_back({ X, 0.0f });
            Upper.push_back({ X, 0.010f + 0.018f * std::pow(std::fabs(std::cos(s * π * 0.5f)), 0.8f) + 0.005f * std::cos(s * π * 3.0f) });
        }
        Work.Assembly.AdmitShaped("Cloud crest", StockCategory::CastMetal, LoadDuty::Fitting, Seat.Directions(), Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { AuthorSilhouette(Surface, Seat, Lower, Upper, 0.0034f); });
    }

    // Cross-bars carry the candle below and the needle bearing above
    for (const float Height : { Low, High })
    {
        Work.Assembly.AdmitShaped("Cross bar", StockCategory::BambooStrip, LoadDuty::Span, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface)
        {
            AuthorBar(Surface, { -R, 0.0f, Height }, { R, 0.0f, Height }, 0.010f, 0.0045f, { 0, 0, 1 });
            AuthorBar(Surface, { 0.0f, -R, Height }, { 0.0f, R, Height }, 0.010f, 0.0042f, { 0, 0, 1 });
        });
    }
    AdmitTurning(Work, "Bearing cup", { 0.0f, 0.0f, High }, std::array<Axis2D, 5> { Axis2D { 0.0070f, 0.001f }, { 0.0090f, 0.005f }, { 0.0088f, 0.010f }, { 0.0060f, 0.009f }, { 0.0010f, 0.006f } }, Brass, StockCategory::CeramicPiece, { 20u, 0u, 0.0f });
    const float Wheel = High + 0.038f, DrumLow = Low + H * 0.30f, DrumHigh = Low + H * 0.72f;
    const std::array<Axis3D, 2> Axle { Axis3D { 0.0f, 0.0f, High + 0.0062f }, Axis3D { 0.0f, 0.0f, Wheel + 0.010f } };
    Work.Assembly.AdmitShaped("Rotor needle", StockCategory::CastMetal, LoadDuty::Upright, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorTube(Surface, Axle, 0.0016f, 8u); });
    Work.Assembly.AdmitShaped("Rotor cage", StockCategory::BambooStrip, LoadDuty::Fitting, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface)
    {
        AuthorTurning(Surface, { 0.0f, 0.0f, Wheel }, std::array<Axis2D, 4> { Axis2D { 0.012f, -0.004f }, { 0.014f, -0.002f }, { 0.014f, 0.002f }, { 0.012f, 0.004f } });
        for (const float Height : { Wheel, DrumLow, DrumHigh }) AuthorHoop(Surface, { 0.0f, 0.0f, Height }, { 0, 0, 1 }, Height == Wheel ? RotorR * 1.30f : RotorR, 0.0016f, 48u);
        for (uint32_t Vane = 0u; Vane < Vanes; ++Vane)
        {
            const float θ = τ * static_cast<float>(Vane) / static_cast<float>(Vanes);
            AuthorTube(Surface, std::array<Axis3D, 2> { Axis3D { 0.010f * std::cos(θ), 0.010f * std::sin(θ), Wheel }, Axis3D { RotorR * 1.30f * std::cos(θ), RotorR * 1.30f * std::sin(θ), Wheel } }, 0.0010f, 5u);
        }
        // 📝 Stays hang the rider drum from the wheel; they clear the cross-bars by standing on the diagonals
        for (int Stay = 0; Stay < 4; ++Stay)
        {
            const float θ = τ * (static_cast<float>(Stay) + 0.5f) / 4.0f;
            AuthorTube(Surface, std::array<Axis3D, 3> { Axis3D { RotorR * std::cos(θ), RotorR * std::sin(θ), DrumLow }, Axis3D { RotorR * std::cos(θ), RotorR * std::sin(θ), DrumHigh }, Axis3D { RotorR * 1.30f * std::cos(θ), RotorR * 1.30f * std::sin(θ), Wheel } }, 0.0009f, 5u);
        }
    });
    Work.Assembly.AdmitShaped("Paper vanes", StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, WhitePaper, [&](BuildingSurface& Surface)
    {
        for (uint32_t Vane = 0u; Vane < Vanes; ++Vane)
        {
            const float  θ = τ * static_cast<float>(Vane) / static_cast<float>(Vanes);
            const Axis3D Outward { std::cos(θ), std::sin(θ), 0.0f }, Side { -Outward.Y, Outward.X, 0.0f };
            AuthorSheet(Surface, 4u, 6u, 0.03f, RotorR, 0.0005f, false, [&](float s, float t)
            {
                const float Breadth = Blend(0.008f, 0.040f * 12.0f / static_cast<float>(Vanes), t) * (s - 0.5f);
                return Outward * Blend(RotorR * 1.26f, 0.018f, 1.0f - t) + Side * (Breadth * 0.8f) + Axis3D { 0.0f, 0.0f, Wheel + 0.0012f + Breadth * 0.55f };
            });
        }
    });
    static constexpr std::array<Axis2D, 46> Rider {{
        { -0.50f, 0.33f }, { -0.42f, 0.42f }, { -0.30f, 0.44f }, { -0.16f, 0.42f }, { -0.10f, 0.48f }, { -0.13f, 0.58f }, { -0.10f, 0.70f }, { -0.13f, 0.77f }, { -0.09f, 0.86f }, { -0.02f, 0.88f }, { 0.04f, 0.83f }, { 0.03f, 0.75f }, { 0.08f, 0.69f }, { 0.20f, 0.62f }, { 0.21f, 0.58f }, { 0.10f, 0.60f }, { 0.07f, 0.52f }, { 0.09f, 0.44f }, { 0.20f, 0.47f }, { 0.28f, 0.58f }, { 0.35f, 0.69f }, { 0.39f, 0.75f }, { 0.42f, 0.68f },
        { 0.52f, 0.60f }, { 0.56f, 0.52f }, { 0.51f, 0.49f }, { 0.43f, 0.54f }, { 0.38f, 0.48f }, { 0.34f, 0.36f }, { 0.32f, 0.30f }, { 0.42f, 0.26f }, { 0.53f, 0.29f }, { 0.59f, 0.21f }, { 0.55f, 0.18f }, { 0.42f, 0.19f }, { 0.28f, 0.21f }, { 0.20f, 0.18f }, { 0.30f, 0.10f }, { 0.42f, 0.02f }, { 0.28f, 0.05f }, { 0.14f, 0.17f }, { -0.20f, 0.18f }, { -0.45f, 0.04f }, { -0.40f, 0.11f }, { -0.60f, 0.11f }, { -0.54f, 0.22f }
    }};
    std::vector<Axis2D> Outline(Rider.rbegin(), Rider.rend()); // 📝 The figure is listed clockwise
    const float Arc = τ / static_cast<float>(Riders), Tall = DrumHigh - DrumLow;
    Work.Assembly.AdmitShaped("Cut riders", StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, { { 0.015f, 0.010f, 0.007f }, FinishCategory::PaintedTimber, 0.0f }, [&](BuildingSurface& Surface)
    {
        for (uint32_t Figure = 0u; Figure < Riders; ++Figure)
        {
            const float Middle = Arc * (static_cast<float>(Figure) + 0.5f);
            AuthorCutBoard(Surface, Outline, [&](Axis2D Point, float Side)
            {
                const float θ = Middle + Point.X * Arc * 0.72f, Reach = RotorR + Side * 0.0007f;
                return Axis3D { Reach * std::cos(θ), Reach * std::sin(θ), DrumLow - Tall * 0.03f + Point.Y * Tall * 1.13f };
            });
        }
    });

    AdmitBodyLight(Bench, Low + 0.0014f, 0.050f, R * 0.99f, 1.0f);
    TasselSpecification Fringe {};
    Fringe.CordLength = 0.012f; Fringe.CapRadius = 0.0070f; Fringe.ThreadLength = 0.055f; Fringe.ThreadCount = 24u; Fringe.Pigment = AmberThread;
    for (int Hang = 0; Hang < 16; ++Hang) AdmitTassel(Work, { (R + 0.004f) * std::cos(τ * static_cast<float>(Hang) / 16.0f), (R + 0.004f) * std::sin(τ * static_cast<float>(Hang) / 16.0f), Low - 0.0052f }, Fringe);

    // Three cords gather at the eye
    const float Gather = High + 0.205f;
    for (int Cord = 0; Cord < 3; ++Cord)
    {
        const float θ = τ * static_cast<float>(Cord) / 3.0f + 0.5f;
        AdmitCord(Work, { 0.004f * std::cos(θ), 0.004f * std::sin(θ), Gather }, { (R + 0.004f) * std::cos(θ), (R + 0.004f) * std::sin(θ), High + 0.004f }, 0.0018f, CrimsonThread);
    }
    Bench.Suspend(AdmitFinial(Work, Gather - 0.006f, 0.0085f, FinialCategory::LotusBud), 0.0032f);
    Work.Assembly.Traits = { std::to_string(Riders) + " riders on the drum", std::to_string(Vanes) + " paper vanes" };
}

void ConstructLotusOffering(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t PerRing = Random.NextChance(0.67f) ? 8u : 9u, Rings = Random.NextChance(0.5f) ? 3u : 4u;
    const float    Open    = Random.NextBetween(0.85f, 1.12f);
    const uint32_t Dye     = Random.NextBits() % 3u;
    const Axis3D   Tip     = std::array<Axis3D, 3> { Axis3D { 0.76f, 0.16f, 0.20f }, Axis3D { 0.78f, 0.40f, 0.10f }, Axis3D { 0.78f, 0.72f, 0.74f } }[Dye], Heart = std::array<Axis3D, 3> { Axis3D { 0.82f, 0.62f, 0.50f }, Axis3D { 0.84f, 0.66f, 0.36f }, Axis3D { 0.84f, 0.76f, 0.62f } }[Dye];
    Work.Timber = GoldLeaf;
    AdmitTurning(Work, "Gilt pan", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 8> { Axis2D { 0.010f, -0.040f }, { 0.040f, -0.034f }, { 0.078f, -0.016f }, { 0.092f, 0.000f }, { 0.095f, 0.010f }, { 0.088f, 0.010f }, { 0.060f, 0.004f }, { 0.030f, 0.002f } }, GoldLeaf, StockCategory::CastMetal);
    AdmitTurning(Work, "Seed pod", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 6> { Axis2D { 0.020f, 0.000f }, { 0.024f, 0.012f }, { 0.040f, 0.034f }, { 0.043f, 0.042f }, { 0.038f, 0.047f }, { 0.020f, 0.048f } }, { { 0.13f, 0.21f, 0.05f }, FinishCategory::Lacquer, 0.05f }, StockCategory::TurnedTimber, { 36u, 9u, 0.05f });
    for (uint32_t Ring = 0u; Ring < Rings; ++Ring)
    {
        const float Inward = static_cast<float>(Ring) / static_cast<float>(Rings - 1u), Length = Blend(0.200f, 0.150f, Inward), Half = Blend(0.062f, 0.044f, Inward), Foot = Blend(0.084f, 0.055f, Inward), Lean = Blend(-0.10f, 0.62f, Inward) / Open, Curl = Blend(1.15f, 0.35f, Inward) * Open;
        for (uint32_t Petal = 0u; Petal < PerRing; ++Petal)
        {
            const float  θ = τ * (static_cast<float>(Petal) + 0.5f * static_cast<float>(Ring % 2u)) / static_cast<float>(PerRing) + Random.NextSigned() * 0.02f, Size = Length * Random.NextBetween(0.96f, 1.04f);
            const Axis3D Outward { std::cos(θ), std::sin(θ), 0.0f }, Side { -Outward.Y, Outward.X, 0.0f };
            // Centre line leaves the ring outward, rises, and the tip recurves
            std::vector<Axis2D> Line { { Foot, 0.0f } };
            for (int Step = 0; Step < 14; ++Step)
            {
                const float t = (static_cast<float>(Step) + 0.5f) / 14.0f, Heading = Lean + (π * 0.5f - Lean) * Arboreal::EvaluateRamp(0.0f, 0.62f, t) * 0.92f - Curl * std::pow(t, 3.2f);
                Line.push_back({ Line.back().X + std::cos(Heading) * Size / 14.0f, Line.back().Y + std::sin(Heading) * Size / 14.0f });
            }
            const auto Locate = [&](float s, float t)
            {
                const float  X = s * 2.0f - 1.0f, Breadth = Half * std::pow(std::max(0.0f, std::sin(π * std::pow(Saturate(t * 0.985f + 0.015f), 0.78f))), 0.72f) * (1.0f - 0.18f * t) + 0.006f * (1.0f - t), Cup = 0.34f * Breadth * X * X;
                const Axis2D Point = Line[static_cast<size_t>(t * 14.0f + 0.5f)];
                return Outward * (Point.X - Cup) + Side * (-X * Breadth) + Axis3D { 0.0f, 0.0f, 0.004f + 0.008f * static_cast<float>(Ring) + Point.Y + Cup * 0.35f };
            };
            const uint32_t Component = Work.Assembly.AdmitShaped("Petal", StockCategory::StretchedSkin, LoadDuty::Cladding, { Outward, Side, Axis3D { 0, 0, 1 } }, Work.Group, { Blend(Heart, Tip, 0.45f + 0.35f * (1.0f - Inward)), FinishCategory::SilkCloth, 0.0f }, [&](BuildingSurface& Surface) { AuthorSheet(Surface, 8u, 14u, Half * 2.0f, Size, 0.0006f, false, Locate); });
            Work.Assembly.DecorateShaped(Component, SplitBamboo, [&](BuildingSurface& Surface)
            {
                std::vector<Axis3D> Rim {}, Midrib {};
                for (int Step = 0; Step <= 14; ++Step) Rim.push_back(Locate(0.0f, static_cast<float>(Step) / 14.0f));
                for (int Step = 13; Step >= 0; --Step) Rim.push_back(Locate(1.0f, static_cast<float>(Step) / 14.0f));
                for (int Step = 0; Step <= 14; ++Step) Midrib.push_back(Locate(0.5f, static_cast<float>(Step) / 14.0f));
                AuthorTube(Surface, Rim, 0.0009f, 5u);
                AuthorTube(Surface, Midrib, 0.0011f, 5u);
            });
        }
    }
    Bench.AppendLight(AdmitCandle(Work, { 0.0f, 0.0f, 0.0475f }, 0.045f, 0.0120f), 0.17f, 1.1f);
    const float Gather = 0.36f;
    TasselSpecification Tassel {};
    Tassel.CordLength = 0.075f; Tassel.CapRadius = 0.0110f; Tassel.ThreadLength = 0.10f; Tassel.ThreadCount = 36u; Tassel.BeadEnabled = true;
    for (int Cord = 0; Cord < 4; ++Cord)
    {
        const float θ = τ * static_cast<float>(Cord) / 4.0f + 0.3f;
        AdmitCord(Work, { 0.004f * std::cos(θ), 0.004f * std::sin(θ), Gather }, { 0.090f * std::cos(θ), 0.090f * std::sin(θ), 0.008f }, 0.0014f, CrimsonThread);
        AdmitTassel(Work, { 0.078f * std::cos(θ), 0.078f * std::sin(θ), -0.0150f }, Tassel);
    }
    AdmitCentreTassel(Work, -0.038f, 0.017f, 0.17f, CrimsonThread, 0.022f);
    Bench.Suspend(AdmitFinial(Work, Gather - 0.006f, 0.0085f, FinialCategory::LotusBud), 0.0030f);
    Work.Assembly.Traits = { std::array<const char*, 3> { "Rose-tipped silk", "Golden silk", "White silk" }[Dye], std::to_string(PerRing * Rings) + " petals on bamboo ribs" };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PAPER AND CLOTH
//------------------------------------------------------------------------------------------------------------------------

void ConstructObonKiriko(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    A = Random.NextBetween(0.135f, 0.155f), Cut = Random.NextBetween(0.62f, 0.92f), K = 1.0f - Cut;
    const uint32_t Tails = Random.NextChance(0.5f) ? 4u : 8u;
    const float    TailLength = Random.NextBetween(0.42f, 0.55f);
    Work.Timber = Cypress;

    // A cube with its eight corners sliced away: six octagons and eight triangles
    const std::array<Axis3D, 3> Axes = WorldDirections;
    std::vector<std::vector<Axis3D>> Faces {};
    for (size_t Axis = 0u; Axis < 3u; ++Axis) for (const float Side : { -1.0f, 1.0f })
    {
        const Axis3D N = Axes[Axis] * Side, U = Axes[(Axis + 1u) % 3u], W = Axes[(Axis + 2u) % 3u];
        std::vector<Axis3D> Loop {};
        for (const Axis2D& Point : { Axis2D { 1, -K }, Axis2D { 1, K }, Axis2D { K, 1 }, Axis2D { -K, 1 }, Axis2D { -1, K }, Axis2D { -1, -K }, Axis2D { -K, -1 }, Axis2D { K, -1 } }) Loop.push_back((N + U * Point.X + W * Point.Y) * A);
        if (Side < 0.0f) std::reverse(Loop.begin(), Loop.end());
        Faces.push_back(Loop);
    }
    for (const float X : { -1.0f, 1.0f }) for (const float Y : { -1.0f, 1.0f }) for (const float Z : { -1.0f, 1.0f })
    {
        std::vector<Axis3D> Loop { Axis3D { K * X, Y, Z } * A, Axis3D { X, K * Y, Z } * A, Axis3D { X, Y, K * Z } * A };
        if (EvaluateDot(EvaluateCross(Loop[1] - Loop[0], Loop[2] - Loop[0]), Loop[0]) < 0.0f) std::swap(Loop[1], Loop[2]);
        Faces.push_back(Loop);
    }
    for (const std::vector<Axis3D>& Loop : Faces)
    {
        const size_t Count = Loop.size();
        Axis3D       Middle {};
        for (const Axis3D& Point : Loop) Middle = Middle + Point * (1.0f / static_cast<float>(Count));
        const Axis3D Outward = NormalizeAxis(Middle);
        const Axis3D Right   = NormalizeAxis(Loop[1] - Loop[0]);
        const std::array<Axis3D, 3> Directions { Right, EvaluateCross(Outward, Right), Outward };
        for (size_t Edge = 0u; Edge < Count; ++Edge)
        {
            const Axis3D Start = Loop[Edge], Finish = Loop[(Edge + 1u) % Count];
            if (Start.X + Start.Y * 1.7f + Start.Z * 2.9f > Finish.X + Finish.Y * 1.7f + Finish.Z * 2.9f && Count == 8u) continue; // 📝 Each stick belongs to two faces; admit it once
            if (Count == 3u) continue;
            Work.Assembly.AdmitShaped("Cypress stick", StockCategory::CarvedTimber, LoadDuty::Span, Directions, Work.Group, Cypress, [&](BuildingSurface& Surface)
            {
                AuthorBar(Surface, Start, Finish, 0.0062f, 0.0062f, NormalizeAxis(Start + Finish));
                AuthorEllipsoid(Surface, Start, { 0.0048f, 0.0048f, 0.0048f }, 8u);
                AuthorEllipsoid(Surface, Finish, { 0.0048f, 0.0048f, 0.0048f }, 8u);
            });
        }
        if (Count == 3u) for (size_t Edge = 0u; Edge < 3u; ++Edge) Work.Assembly.AdmitShaped("Cypress stick", StockCategory::CarvedTimber, LoadDuty::Span, Directions, Work.Group, Cypress, [&](BuildingSurface& Surface) { AuthorBar(Surface, Loop[Edge], Loop[(Edge + 1u) % 3u], 0.0062f, 0.0062f, Outward); });
        if (Outward.Z > 0.9f) continue; // 📝 The upper light stays open for the draught
        const uint32_t Component = Work.Assembly.AdmitShaped("Washi face", StockCategory::StretchedSkin, LoadDuty::Cladding, Directions, Work.Group, WhitePaper, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, static_cast<uint32_t>(Count) * 4u, 6u, 0.4f, 0.12f, 0.0005f, true, [&](float s, float t)
            {
                const float  Position = s * static_cast<float>(Count);
                const size_t Edge     = static_cast<size_t>(Position) % Count;
                const Axis3D Rim      = Blend(Loop[Edge], Loop[(Edge + 1u) % Count], Position - std::floor(Position));
                return Blend(Rim, Middle, t * 0.999f) - Outward * (0.0014f + 0.0022f * (1.0f - (1.0f - t) * (1.0f - t)));
            });
        });
        if (std::fabs(Outward.Z) > 0.2f) continue;
        // Cut-paper crest pasted over the light
        const PlaneSeat Seat { Middle - Outward * 0.0030f, Right, EvaluateCross(Outward, Right), Outward };
        const uint32_t  Petals = 5u + Random.NextBits() % 3u;
        Work.Assembly.DecorateShaped(Component, { { 0.012f, 0.026f, 0.100f }, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
        {
            const float Crest = A * 0.40f;
            for (uint32_t Petal = 0u; Petal < Petals; ++Petal)
            {
                const float θ = τ * static_cast<float>(Petal) / static_cast<float>(Petals);
                const PlaneSeat Leaf { Seat.Locate(std::cos(θ) * Crest * 0.56f, std::sin(θ) * Crest * 0.56f), Seat.Right * std::cos(θ) + Seat.Upright * std::sin(θ), Seat.Upright * std::cos(θ) - Seat.Right * std::sin(θ), Seat.Outward };
                std::vector<Axis2D> Outline {};
                for (int Step = 0; Step < 14; ++Step) Outline.push_back({ std::cos(τ * static_cast<float>(Step) / 14.0f) * Crest * 0.38f, std::sin(τ * static_cast<float>(Step) / 14.0f) * Crest * 0.24f * 5.0f / static_cast<float>(Petals) });
                AuthorCutBoard(Surface, Outline, [&](Axis2D Point, float Side) { return Leaf.Locate(Point.X, Point.Y, 0.0012f + Side * 0.0006f); });
            }
            AuthorHoop(Surface, Seat.Locate(0.0f, 0.0f, 0.0012f), Seat.Outward, Crest, 0.0020f, 40u);
        });
    }

    // Head box, floor and ring
    const float      Box = A * 0.36f;
    const PlanFigure Head = PlanFigure::FormulateRectangle(Box * 2.0f, Box * 2.0f), Rim = PlanFigure::FormulateRectangle(A * 2.0f, A * 2.0f);
    AdmitPosts(Work, Head, 0.0f, A - 0.002f, A + 0.050f, 0.0066f);
    for (const float Height : { A, A + 0.045f }) AdmitRails(Work, Head, 0.0f, Height, 0.0062f, 0.0068f, false);
    AdmitPaneRing(Work, Head, -0.0014f, A, A + 0.045f, 0.0066f, 0.0f, WhitePaper);
    for (uint32_t Side = 0u; Side < 4u; ++Side)
    {
        const PlaneSeat Inner = Head.SeatSide(Side, 0.0f, A), Outer = Rim.SeatSide(Side, 0.0f, A), Floor = Rim.SeatSide(Side, 0.0f, -A);
        Work.Assembly.AdmitShaped("Head tie", StockCategory::CarvedTimber, LoadDuty::Span, Inner.Directions(), Work.Group, Cypress, [&](BuildingSurface& Surface)
        {
            AuthorBar(Surface, Inner.Origin, Outer.Origin, 0.006f, 0.0062f, { 0, 0, 1 });
            AuthorTube(Surface, SampleSpline(std::array<Axis3D, 3> { Inner.Origin + Axis3D { 0, 0, 0.047f }, Inner.Origin * 0.7f + Axis3D { 0, 0, A * 0.3f + 0.066f }, Axis3D { 0.0f, 0.0f, A + 0.074f } }, 10u), 0.0030f, 6u);
        });
        Work.Assembly.AdmitShaped("Floor tie", StockCategory::CarvedTimber, LoadDuty::Span, Floor.Directions(), Work.Group, Cypress, [&](BuildingSurface& Surface) { AuthorBar(Surface, { 0.0f, 0.0f, -A }, Floor.Origin, 0.0070f, 0.0060f, { 0, 0, 1 }); });

        // Pierced tails, hung from a stick below each face
        const PlaneSeat Hang = Rim.SeatSide(Side, 0.0050f, -A - 0.0020f);
        Work.Assembly.AdmitShaped("Tail stick", StockCategory::CarvedTimber, LoadDuty::Span, Hang.Directions(), Work.Group, Cypress, [&](BuildingSurface& Surface) { AuthorBar(Surface, Hang.Locate(-A * 0.78f, 0.0f), Hang.Locate(A * 0.78f, 0.0f), 0.0062f, 0.0062f, { 0, 0, 1 }); });
        for (uint32_t Part = 0u; Part < Tails / 4u; ++Part)
        {
            const float Centre = Tails == 8u ? (Part == 0u ? -0.40f : 0.40f) * A : 0.0f, Half = A * (Tails == 8u ? 0.32f : 0.52f), Bend = Random.NextSigned() * 0.02f;
            Work.Assembly.AdmitShaped("Pierced tail", StockCategory::StretchedSkin, LoadDuty::Fitting, Hang.Directions(), Work.Group, { { 0.66f, 0.60f, 0.46f }, FinishCategory::HandmadePaper, 0.0f }, [&](BuildingSurface& Surface)
            {
                // 📝 Webs and bridges leave true openings between them: lozenge rows alternate with comb rows
                const auto Place = [&](float X, float Fall) { return Hang.Locate(Centre + X * Half, -Fall * TailLength, 0.0036f + Bend * Fall * Fall + 0.004f * std::sin(Fall * 7.0f) * Fall); };
                const auto Web   = [&](Axis2D A0, Axis2D A1, float Breadth)
                {
                    const Axis3D Start = Place(A0.X, A0.Y), Finish = Place(A1.X, A1.Y);
                    AuthorBar(Surface, Start, Finish, Breadth, 0.0007f, Hang.Outward);
                };
                const int Rows = 9;
                for (int Row = 0; Row <= Rows; ++Row) Web({ -1.0f, static_cast<float>(Row) / static_cast<float>(Rows) }, { 1.0f, static_cast<float>(Row) / static_cast<float>(Rows) }, 0.0085f);
                for (const float Edge : { -1.0f, 1.0f }) for (int Row = 0; Row < Rows; ++Row) Web({ Edge * 0.95f, static_cast<float>(Row) / static_cast<float>(Rows) }, { Edge * 0.95f, static_cast<float>(Row + 1) / static_cast<float>(Rows) }, 0.0075f);
                for (int Row = 0; Row < Rows; ++Row)
                {
                    const float Upper = static_cast<float>(Row) / static_cast<float>(Rows), Lower = static_cast<float>(Row + 1) / static_cast<float>(Rows);
                    const int   Count = Row % 2 == 0 ? 6 : 11;
                    for (int Step = 0; Step < Count; ++Step)
                    {
                        const float X0 = Blend(-0.95f, 0.95f, static_cast<float>(Step) / static_cast<float>(Count)), X1 = Blend(-0.95f, 0.95f, static_cast<float>(Step + 1) / static_cast<float>(Count));
                        if (Row % 2 == 0) { Web({ X0, Upper }, { X1, Lower }, 0.0042f); Web({ X1, Upper }, { X0, Lower }, 0.0042f); }
                        else              Web({ (X0 + X1) * 0.5f, Upper }, { (X0 + X1) * 0.5f, Lower }, 0.0040f);
                    }
                }
            });
        }
    }
    AdmitTurning(Work, "Candle seat", { 0.0f, 0.0f, -A }, std::array<Axis2D, 4> { Axis2D { 0.027f, -0.004f }, { 0.028f, -0.002f }, { 0.028f, 0.004f }, { 0.027f, 0.005f } }, Cypress, StockCategory::TurnedTimber);
    Bench.AppendLight(AdmitCandle(Work, { 0.0f, 0.0f, -A + 0.005f }, 0.075f, 0.0110f), A * 1.35f, 1.0f);
    Bench.Suspend(AdmitFinial(Work, A + 0.068f, 0.0100f, FinialCategory::LotusBud), 0.0026f, 0.16f);
    Work.Assembly.Traits = { "Fourteen papered faces", std::to_string(Tails) + " pierced tails" };
}

void ConstructWeddingSilk(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    R = Random.NextBetween(0.105f, 0.12f), H = Random.NextBetween(0.30f, 0.35f), Low = -H * 0.5f, High = H * 0.5f, Seam = Low + H * std::array<float, 3> { 0.33f, 0.50f, 0.42f }[Random.NextBits() % 3u];
    const uint32_t Pleats = 36u + 8u * (Random.NextBits() % 3u);
    Work.Timber = RedLacquer; Work.Accent = GoldLeaf;
    // 📝 Red over blue, for bride and groom. The cloth is gathered deep at the bindings and relaxes between them
    const auto Tube = [&](float Lower, float Upper, const StockAppearance& Skin) { AdmitRevolvedSkin(Work, std::array<Axis2D, 5> { Axis2D { R - 0.001f, Lower }, { R + 0.003f, Blend(Lower, Upper, 0.2f) }, { R + 0.004f, Blend(Lower, Upper, 0.5f) }, { R + 0.003f, Blend(Lower, Upper, 0.8f) }, { R - 0.001f, Upper } }, 0u, 0.0026f, Skin, Pleats); };
    Tube(Low + 0.004f, Seam, { { 0.050f, 0.130f, 0.52f }, FinishCategory::SilkCloth, 0.0f });
    Tube(Seam, High - 0.004f, ScarletSilk);
    AdmitHoop(Work, R - 0.0018f, Seam, 0.0030f, SplitBamboo);
    AdmitRibs(Work, std::array<Axis2D, 2> { Axis2D { R, Low }, { R, High } }, Random.NextChance(0.5f) ? 6u : 8u, 0.0080f, 0.0046f, SplitBamboo);
    for (const float Direction : { -1.0f, 1.0f })
    {
        const float Height = Direction < 0.0f ? Low : High;
        AdmitTurning(Work, "Turned ring", { 0.0f, 0.0f, Height }, std::array<Axis2D, 6> { Axis2D { R - 0.004f, -0.008f }, { R + 0.004f, -0.006f }, { R + 0.006f, 0.0f }, { R + 0.004f, 0.006f }, { R - 0.004f, 0.008f }, { R - 0.020f, 0.008f } }, RedLacquer, StockCategory::TurnedTimber, { 64u, 0u, 0.0f });
        AdmitHoop(Work, R + 0.0060f, Height, 0.0016f, GoldLeaf);
        Work.Assembly.AdmitShaped("Lotus band", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { AuthorLotusRing(Surface, 16u, R - 0.012f, Height + Direction * 0.004f, 0.022f, Direction, -R * 0.24f, 0.006f); });
    }
    AdmitTurning(Work, "Lotus cap", { 0.0f, 0.0f, High }, std::array<Axis2D, 7> { Axis2D { R * 0.92f, 0.004f }, { R * 0.84f, 0.014f }, { R * 0.62f, 0.026f }, { R * 0.42f, 0.034f }, { 0.026f, 0.042f }, { 0.016f, 0.052f }, { 0.012f, 0.066f } }, RedLacquer, StockCategory::TurnedTimber);
    Work.Assembly.AdmitShaped("Green lotus", StockCategory::CarvedTimber, LoadDuty::Fitting, WorldDirections, Work.Group, GreenLacquer, [&](BuildingSurface& Surface) { AuthorLotusRing(Surface, 10u, 0.018f, High + 0.052f, 0.018f, -1.0f, 0.040f, 0.005f); });
    AdmitTurning(Work, "Foot cap", { 0.0f, 0.0f, Low }, std::array<Axis2D, 5> { Axis2D { 0.014f, -0.034f }, { R * 0.45f, -0.028f }, { R * 0.74f, -0.016f }, { R * 0.92f, -0.004f }, { R * 0.92f, 0.002f } }, RedLacquer, StockCategory::TurnedTimber);

    TasselSpecification Tassel {};
    Tassel.CordLength = 0.050f; Tassel.KnotSize = 0.030f; Tassel.CapRadius = 0.0110f; Tassel.ThreadLength = 0.12f; Tassel.ThreadCount = 40u; Tassel.Pigment = AmberThread;
    for (int Side = 0; Side < 4; ++Side)
    {
        const float θ = τ * (static_cast<float>(Side) + 0.5f) / 4.0f;
        AdmitTassel(Work, { (R + 0.0072f) * std::cos(θ), (R + 0.0072f) * std::sin(θ), High - 0.001f }, Tassel);
    }
    AdmitBodyLight(Bench, Low + 0.0015f, 0.070f, R, 1.0f);
    AdmitCentreTassel(Work, Low - 0.032f, 0.016f, 0.17f, CrimsonThread, 0.024f);
    Bench.Suspend(AdmitFinial(Work, High + 0.062f, 0.0120f, FinialCategory::LotusBud), 0.0040f, 0.14f);
    Work.Assembly.Traits = { "Red silk over blue", std::to_string(Pleats) + " gathers" };
}

} // namespace Frontier::GeometrySpace::EastAsian
