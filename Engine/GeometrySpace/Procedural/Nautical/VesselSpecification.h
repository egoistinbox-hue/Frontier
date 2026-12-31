/*============================================================================================================================================
                                                          VESSELSPECIFICATION.H
============================================================================================================================================*/
// 🧩 Unified vessel specification: every proportion a hull, rig or outfit builder reads, proportion defaults and seeded sister ships

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class HullClass : uint8_t { Sloop, Schooner, Brigantine, Xebec, Fluyt, Merchantman, Frigate, Galleon, ManOfWar };
enum class ProwStyle : uint8_t { KneeProw, HeadRails, GalleonBeak, XebecSpur, IronSpike, TripleFin, StuddedChisel, ToothedRam };
enum class FigureheadCategory : uint8_t { Absent, Eagle, Dragon, Siren, Lion, Reaper, SeaSerpent, Unicorn, Kraken };
enum class SternStyle : uint8_t { LuteStern, SquareTuck, GalleryStern, CathedralStern, XebecPlatform, PearStern };
enum class CrestStyle : uint8_t { Arch, TwinScroll, SkullCrest, ShellCrest, CrownCrest, BrokenCrest };
enum class MastRig : uint8_t { Square, Gaff, GaffTopsail, Lateen };
enum class MastTop : uint8_t { Platform, Basket, Bare };
enum class SailSign : uint8_t { Plain, Skull, Cross, Stripes, Hourglass, Serpent };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct MastSpecification
{
    MastRig Rig     = MastRig::Square;   // [-]     - Sail plan carried by this mast
    double  Station = 0.5;               // [0-1]   - 0 stern, 1 bow
    double  Height  = 30.0;              // [m]     - Weather deck to truck
    double  Rake    = 0.0;               // [rad]   - Positive leans aft
    int     Yards   = 0;                 // [count] - Square yards
    double  Spread  = 1.0;               // [-]     - Multiplier on yard length
    MastTop Top     = MastTop::Platform; // [-]     - Fighting platform, basket or bare pole
};

struct VesselPigments
{
    Axis3 Topside { 0.075, 0.046, 0.026 }; // [linear] - Side planking
    Axis3 Band    { 0.16, 0.09, 0.03 };    // [linear] - Painted gun band
    Axis3 Wale    { 0.018, 0.015, 0.013 }; // [linear] - Heavy strakes
    Axis3 Bottom  { 0.1, 0.082, 0.06 };    // [linear] - Below the waterline
    Axis3 Deck    { 0.25, 0.18, 0.112 };   // [linear] - Deck planking
    Axis3 Lining  { 0.13, 0.03, 0.02 };    // [linear] - Inner bulwark
    Axis3 Trim    { 0.3, 0.18, 0.045 };    // [linear] - Mouldings and gilding
    Axis3 Spar    { 0.2, 0.118, 0.055 };   // [linear] - Masts and yards
    Axis3 Sail    { 0.5, 0.42, 0.3 };      // [linear] - Canvas
    Axis3 Accent  { 0.02, 0.018, 0.017 };  // [linear] - Upper works
    Axis3 Figure  { 0.5, 0.31, 0.08 };     // [linear] - Figurehead
};

struct VesselSpecification
{
    std::string Key       {}; // [-] - Stable identifier
    std::string Name      {}; // [-] - Name on the counter
    HullClass   Class     = HullClass::Frigate;
    std::string Title     {}; // [-] - Rate or trade
    std::string SourceSet {}; // [-] - Generator the design was first drawn in
    std::string Programme {}; // [-] - Type name inside that generator
    std::string Story     {}; // [-] - Caption
    std::string Light     { "Ember dusk" }; // [-] - Atmosphere that suits her
    int64_t     Seed      = 7;

    double Length = 40.0, Breadth = 10.0, Draft = 4.0, Freeboard = 3.6;     // [m]
    double SheerFore = 1.2, SheerAft = 1.44;                                // [m]   - Rise of the deck line at the ends
    double StemRake = 3.6;                                                  // [m]
    double StemCurve = 2.1;                                                 // [-]
    double SternOverhang = 2.2;                                             // [m]
    double TransomFraction = 0.64;                                          // [-]
    double Tumblehome = 0.12;                                               // [-]
    double BilgeRoundness = 2.3;                                            // [-]   - Section exponent amidships
    double EntryFineness = 1.6;                                             // [-]   - Waterline exponent at the keel
    double BowFullness = 2.35;                                              // [-]   - Waterline exponent at the deck
    double BowFlare = 0.1;                                                  // [-]
    double WidestStation = 0.55;                                            // [0-1]
    double Bulwark = 1.15;                                                  // [m]

    double QuarterReach = 0.29, QuarterRise = 2.05;                         // [0-1], [m] - Quarterdeck
    double PoopReach = 0.0, PoopRise = 0.0;                                 // [0-1], [m] - Poop
    double ForeReach = 1.0, ForeRise = 0.0;                                 // [0-1], [m] - Forecastle
    double DeckSpacing = 2.1;                                               // [m]

    int    GunDecks = 0, PortsPerSide = 8, WaistGuns = 4, Swivels = 3, Chasers = 1; // [count]
    double CannonScale = 1.0;                                               // [-]

    std::vector<MastSpecification> Masts {};
    double Bowsprit = 10.8, BowspritPitch = 0.36, Jibboom = 5.6;            // [m], [rad], [m]
    int    Headsails = 2;                                                   // [count]
    bool   SpritsailCarried = false;

    ProwStyle          Prow       = ProwStyle::HeadRails;
    double             ProwReach  = 3.4;                                    // [m]
    FigureheadCategory Figurehead = FigureheadCategory::Eagle;
    double             FigureScale = 1.06;                                  // [-]

    SternStyle Stern = SternStyle::SquareTuck;
    int        WindowRows = 1, WindowColumns = 6, Lanterns = 1;             // [count]
    bool       BalconyFitted = false, QuarterGalleriesFitted = false;
    CrestStyle Crest = CrestStyle::Arch;
    int        Boats = 1, Sweeps = 0;                                       // [count]

    VesselPigments Pigments {};
    SailSign       Sign = SailSign::Plain;
    double Weathering = 0.45, Tatter = 0.12, Ornament = 0.5, Overgrowth = 0.0; // [0-1]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] MastSpecification DescribeMast(MastRig Rig, double Station, double Height, double Rake, int Yards = 0, double Spread = 1.0, MastTop Top = MastTop::Platform);

// Fill every proportion from the hull that is given, so a new design only states what sets it apart.
[[nodiscard]] VesselSpecification DeriveProportions(const std::string& Key, double Length, double Breadth);

// Correlated variation around a registered design. The silhouette survives; no two hulls share a line.
[[nodiscard]] VesselSpecification VarySpecification(const VesselSpecification& Source, int64_t Seed);

} // namespace Frontier::GeometrySpace::Nautical
