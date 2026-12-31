/*============================================================================================================================================
                                                              LANTERNLIBRARY.H
============================================================================================================================================*/
// 🧩 Shared pigments, the prism body and the suspension used by the four lantern libraries

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/EavesConstruction.h"
#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGenerator.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr std::array<Axis3D, 3> WorldDirections { Axis3D { 1.0f, 0.0f, 0.0f }, Axis3D { 0.0f, 1.0f, 0.0f }, Axis3D { 0.0f, 0.0f, 1.0f } };

// 📝 Scene-linear pigments
inline constexpr StockAppearance Rosewood     { { 0.170f, 0.034f, 0.016f }, FinishCategory::Lacquer, 0.05f };
inline constexpr StockAppearance Zitan        { { 0.070f, 0.015f, 0.009f }, FinishCategory::Lacquer, 0.05f };
inline constexpr StockAppearance RedLacquer   { { 0.330f, 0.022f, 0.010f }, FinishCategory::Lacquer, 0.05f };
inline constexpr StockAppearance BlackLacquer { { 0.010f, 0.008f, 0.007f }, FinishCategory::Lacquer, 0.02f };
inline constexpr StockAppearance GreenLacquer { { 0.018f, 0.110f, 0.075f }, FinishCategory::Lacquer, 0.05f };
inline constexpr StockAppearance Cedar        { { 0.360f, 0.225f, 0.115f }, FinishCategory::RawTimber, 0.25f };
inline constexpr StockAppearance Cypress      { { 0.520f, 0.330f, 0.150f }, FinishCategory::RawTimber, 0.08f };
inline constexpr StockAppearance GoldLeaf     { { 0.860f, 0.520f, 0.130f }, FinishCategory::Gilding, 0.05f };
inline constexpr StockAppearance Brass        { { 0.640f, 0.400f, 0.120f }, FinishCategory::CastBronze, 0.12f };
inline constexpr StockAppearance Bronze       { { 0.270f, 0.170f, 0.075f }, FinishCategory::CastBronze, 0.30f };
inline constexpr StockAppearance Iron         { { 0.060f, 0.055f, 0.050f }, FinishCategory::WroughtIron, 0.25f };
inline constexpr StockAppearance Marble       { { 0.560f, 0.540f, 0.490f }, FinishCategory::DressedStone, 0.12f };
inline constexpr StockAppearance Granite      { { 0.250f, 0.245f, 0.225f }, FinishCategory::DressedStone, 0.35f };
inline constexpr StockAppearance GreyTile     { { 0.052f, 0.057f, 0.064f }, FinishCategory::ClayTile, 0.25f };
inline constexpr StockAppearance GreenTile    { { 0.014f, 0.125f, 0.058f }, FinishCategory::GlazedCeramic, 0.08f };
inline constexpr StockAppearance SplitBamboo  { { 0.560f, 0.340f, 0.115f }, FinishCategory::BambooStrip, 0.10f };
inline constexpr StockAppearance PaintedSilk  { { 0.880f, 0.770f, 0.540f }, FinishCategory::SilkCloth, 0.0f };
inline constexpr StockAppearance EmberSilk    { { 0.700f, 0.170f, 0.050f }, FinishCategory::SilkCloth, 0.0f };
inline constexpr StockAppearance ScarletSilk  { { 0.720f, 0.045f, 0.022f }, FinishCategory::SilkCloth, 0.0f };
inline constexpr StockAppearance WhitePaper   { { 0.900f, 0.820f, 0.640f }, FinishCategory::HandmadePaper, 0.0f };
inline constexpr StockAppearance OiledPaper   { { 0.820f, 0.530f, 0.210f }, FinishCategory::HandmadePaper, 0.0f };
inline constexpr StockAppearance OxHorn       { { 0.820f, 0.500f, 0.180f }, FinishCategory::HornPane, 0.0f };

inline constexpr Axis3D CrimsonThread { 0.420f, 0.022f, 0.016f };
inline constexpr Axis3D AmberThread   { 0.560f, 0.270f, 0.040f };
inline constexpr Axis3D IndigoThread  { 0.030f, 0.075f, 0.260f };
inline constexpr Axis3D JadeThread    { 0.040f, 0.190f, 0.100f };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 The joined body shared by most framed lanterns: posts, rails, latticed bands and skins, straight or tapering
struct PrismSpecification
{
    float           Low          = -0.18f;  // [m] - Lower rail
    float           High         = 0.18f;   // [m] - Upper rail
    float           UpperOffset  = 0.0f;    // [m] - Positive bodies widen upward
    float           PostBreadth  = 0.0155f; // [m]
    float           PostFoot     = 0.045f;  // [m] - Post length below the lower rail
    float           PostHead     = 0.006f;  // [m] - Post length above the upper rail
    float           FootBand     = 0.050f;  // [m] - Latticed band above the lower rail; 0 leaves it out
    float           HeadBand     = 0.060f;  // [m] - Latticed band below the upper rail; 0 leaves it out
    bool            FieldLatticed = false;  // [-] - Cover the main field with lattice as well
    bool            CarvingEnabled = true;  // [-] - Aprons, spandrels, post drops
    LatticeCategory BandLattice  = LatticeCategory::LanternLight;
    LatticeCategory FieldLattice = LatticeCategory::SteppedBrocade;
    StockAppearance FieldSkin    = PaintedSilk;
    StockAppearance BandSkin     = EmberSilk;
    std::vector<MotifCategory> Motifs {};
};

struct LanternBench
{
    LanternWork&  Work;
    JoineryBench  Joinery;

    explicit LanternBench(LanternWork& Owner) : Work(Owner), Joinery { Owner.Assembly, Owner.Assembly.Random.Derive(0x1A7Eu) } {}

    [[nodiscard]] ConstructionRandom& Chance() noexcept { return Joinery.Random; }

    void AppendLight(LightStation Station, float EnvelopeRadius, float Intensity = 1.0f)
    {
        Station.EnvelopeRadius = EnvelopeRadius;
        Station.Intensity     *= Intensity;
        Work.Lights.push_back(Station);
    }

    // Tie the work to its support. EyeTop is the upper face of the suspension eye.
    void Suspend(float EyeTop, float WireRadius, float Length = 0.12f, bool ChainCondition = false)
    {
        const float Bite = WireRadius * 2.6f; // 📝 The cord passes through the eye, not over it
        if (ChainCondition) AdmitChain(Joinery, { 0.0f, 0.0f, EyeTop + Length }, { 0.0f, 0.0f, EyeTop - Bite }, WireRadius);
        else                AdmitCord(Joinery, { 0.0f, 0.0f, EyeTop + Length }, { 0.0f, 0.0f, EyeTop - Bite }, WireRadius, { 0.13f, 0.018f, 0.012f });
        Work.Policy.Support      = SupportCategory::Suspension;
        Work.Policy.AnchorHeight = EyeTop + Length;
        Work.Policy.Reach        = 0.0016f;
    }

    void Settle(SupportCategory Support)
    {
        Work.Policy.Support      = Support;
        Work.Policy.AnchorHeight = 0.0f;
        Work.Policy.Reach        = 0.0016f;
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    SHARED CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

void AdmitPrismBody(JoineryBench& Bench, const PlanFigure& Plan, const PrismSpecification& Specification);

// Turned boss carried on spokes, the seat of finials and spines.
void AdmitBoss(JoineryBench& Bench, const PlanFigure& Plan, float SpokeOffset, float SpokeHeight, float Top, float Radius);

// Wax candle standing on the lower board, with its light recorded.
void AdmitBodyLight(LanternBench& Bench, float Seat, float Height, float EnvelopeRadius, float Intensity = 1.0f);

// Centre drop with a large tassel below the lower board.
void AdmitCentreTassel(JoineryBench& Bench, float Height, float CapRadius, float ThreadLength, Axis3D Pigment, float KnotSize = 0.040f);

//------------------------------------------------------------------------------------------------------------------------
//                                                        LIBRARIES
//------------------------------------------------------------------------------------------------------------------------

void ConstructHexagonalPalace(LanternBench& Bench);
void ConstructSpinedPalace(LanternBench& Bench);
void ConstructOctagonalLattice(LanternBench& Bench);
void ConstructRibbedOctagon(LanternBench& Bench);
void ConstructRamsHorn(LanternBench& Bench);
void ConstructInterlockedLozenge(LanternBench& Bench);

void ConstructPagodaTower(LanternBench& Bench);
void ConstructSatelliteBearer(LanternBench& Bench);
void ConstructRitualCanopy(LanternBench& Bench);
void ConstructTrottingHorse(LanternBench& Bench);
void ConstructLotusOffering(LanternBench& Bench);
void ConstructObonKiriko(LanternBench& Bench);
void ConstructWeddingSilk(LanternBench& Bench);

void ConstructWovenGate(LanternBench& Bench);
void ConstructHuizhouFish(LanternBench& Bench);
void ConstructHoiAnSilk(LanternBench& Bench);
void ConstructBowPaper(LanternBench& Bench);
void ConstructGifuPaper(LanternBench& Bench);
void ConstructLanternString(LanternBench& Bench);
void ConstructDragonBracket(LanternBench& Bench);
void ConstructWallOriel(LanternBench& Bench);
void ConstructHangingBronze(LanternBench& Bench);

void ConstructPalaceRoadLamp(LanternBench& Bench);
void ConstructImperialSquare(LanternBench& Bench);
void ConstructTwinArmMast(LanternBench& Bench);
void ConstructDragonMast(LanternBench& Bench);
void ConstructKasugaStone(LanternBench& Bench);
void ConstructStreetCorner(LanternBench& Bench);

} // namespace Frontier::GeometrySpace::EastAsian
