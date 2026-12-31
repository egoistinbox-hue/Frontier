/*============================================================================================================================================
                                                             VESSELREGISTRY.CPP
============================================================================================================================================*/
// 🧩 The combined fleet: twenty-one designs, each stating only what sets it apart from the proportions derived for its length and breadth

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       PIGMENTS
//------------------------------------------------------------------------------------------------------------------------

constexpr Axis3 Ash      { 0.13, 0.12, 0.105 };
constexpr Axis3 Black    { 0.013, 0.012, 0.011 };
constexpr Axis3 Bone     { 0.36, 0.3, 0.205 };
constexpr Axis3 Bottle   { 0.012, 0.042, 0.022 };
constexpr Axis3 Copper   { 0.055, 0.16, 0.13 };
constexpr Axis3 Cream    { 0.56, 0.475, 0.34 };
constexpr Axis3 Crimson  { 0.3, 0.022, 0.014 };
constexpr Axis3 Drowned  { 0.1, 0.11, 0.082 };
constexpr Axis3 Flax     { 0.4, 0.32, 0.21 };
constexpr Axis3 Gold     { 0.62, 0.38, 0.085 };
constexpr Axis3 Navy     { 0.01, 0.02, 0.052 };
constexpr Axis3 Oak      { 0.085, 0.05, 0.026 };
constexpr Axis3 Ochre    { 0.3, 0.165, 0.036 };
constexpr Axis3 Oxblood  { 0.115, 0.014, 0.01 };
constexpr Axis3 Rust     { 0.16, 0.048, 0.018 };
constexpr Axis3 Seagrey  { 0.2, 0.2, 0.17 };
constexpr Axis3 Soot     { 0.036, 0.034, 0.033 };
constexpr Axis3 Tanbark  { 0.2, 0.066, 0.03 };
constexpr Axis3 Tar      { 0.032, 0.021, 0.014 };
constexpr Axis3 Teal     { 0.01, 0.052, 0.056 };
constexpr Axis3 Umber    { 0.05, 0.029, 0.016 };

//------------------------------------------------------------------------------------------------------------------------
//                                                SOURCE SET: SIMULATION
//------------------------------------------------------------------------------------------------------------------------

VesselSpecification DesignSaltAdder()
{
    VesselSpecification S = DeriveProportions("salt-adder", 22.5, 6.1);
    S.Name = "Salt Adder"; S.Class = HullClass::Sloop; S.Title = "Cutter sloop"; S.SourceSet = "Simulation"; S.Programme = "CutterSloop"; S.Seed = 7;
    S.Light = "Trade noon";
    S.Story = "One tall raked mast and a bowsprit half her own length. She draws so little that she hides behind sandbars.";
    S.Draft = 2.35; S.Freeboard = 1.85; S.SheerFore = 0.95; S.SheerAft = 0.8; S.StemRake = 3.1; S.StemCurve = 2.6; S.SternOverhang = 2.1;
    S.TransomFraction = 0.7; S.Tumblehome = 0.05; S.BowFullness = 1.95; S.EntryFineness = 1.4; S.BowFlare = 0.16; S.QuarterReach = 0.27;
    S.QuarterRise = 1.05; S.Bulwark = 0.95; S.WaistGuns = 5; S.CannonScale = 0.72; S.Swivels = 2; S.Bowsprit = 9.5; S.BowspritPitch = 0.15;
    S.Jibboom = 2.6; S.Headsails = 3; S.Prow = ProwStyle::KneeProw; S.ProwReach = 2.1; S.Figurehead = FigureheadCategory::SeaSerpent;
    S.FigureScale = 0.72; S.Stern = SternStyle::LuteStern; S.WindowColumns = 4; S.Crest = CrestStyle::TwinScroll; S.Boats = 0;
    S.Sign = SailSign::Serpent; S.Weathering = 0.4; S.Tatter = 0.12; S.Ornament = 0.45;
    S.Masts = {
        DescribeMast(MastRig::GaffTopsail, 0.62, 27, 0.13, 0, 1, MastTop::Basket),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Teal; S.Pigments.Trim = Gold; S.Pigments.Sail = Tanbark; S.Pigments.Accent = Copper;
    return S;
}

VesselSpecification DesignLaughingMagpie()
{
    VesselSpecification S = DeriveProportions("laughing-magpie", 30, 6.9);
    S.Name = "Laughing Magpie"; S.Class = HullClass::Schooner; S.Title = "Raider schooner"; S.SourceSet = "Simulation";
    S.Programme = "RaiderSchooner"; S.Seed = 11;
    S.Story = "Two masts raked so hard they look blown over. Low, narrow and all sail, she was built to leave.";
    S.Draft = 2.8; S.Freeboard = 1.9; S.SheerFore = 1.25; S.SheerAft = 0.75; S.StemRake = 4.6; S.StemCurve = 2.9; S.SternOverhang = 3.3;
    S.TransomFraction = 0.62; S.Tumblehome = 0.04; S.BowFullness = 1.75; S.EntryFineness = 1.35; S.BowFlare = 0.2; S.BilgeRoundness = 1.9;
    S.QuarterReach = 0.22; S.QuarterRise = 0.95; S.Bulwark = 0.95; S.WaistGuns = 6; S.CannonScale = 0.76; S.Bowsprit = 8.5; S.BowspritPitch = 0.11;
    S.Jibboom = 5.5; S.Headsails = 3; S.Prow = ProwStyle::KneeProw; S.ProwReach = 2.7; S.Figurehead = FigureheadCategory::Eagle; S.FigureScale = 0.74;
    S.Stern = SternStyle::LuteStern; S.WindowColumns = 5; S.Crest = CrestStyle::Arch; S.Boats = 1; S.Sign = SailSign::Hourglass; S.Weathering = 0.62;
    S.Tatter = 0.55; S.Ornament = 0.3;
    S.Masts = {
        DescribeMast(MastRig::GaffTopsail, 0.7, 28, 0.2, 1, 0.92, MastTop::Bare),
        DescribeMast(MastRig::GaffTopsail, 0.41, 30, 0.23, 0, 1, MastTop::Basket),
    };
    S.Pigments.Topside = Umber; S.Pigments.Band = Black; S.Pigments.Trim = Ochre; S.Pigments.Sail = Crimson; S.Pigments.Accent = Oxblood;
    return S;
}

VesselSpecification DesignCrimsonTithe()
{
    VesselSpecification S = DeriveProportions("crimson-tithe", 31, 8);
    S.Name = "Crimson Tithe"; S.Class = HullClass::Brigantine; S.Title = "Brigantine"; S.SourceSet = "Simulation"; S.Programme = "Brigantine";
    S.Seed = 4;
    S.Story = "Square yards forward for the chase, a big gaff aft for the turn. The red stripes are meant to be recognised.";
    S.Draft = 3.3; S.Freeboard = 2.6; S.SheerFore = 1.3; S.SheerAft = 1.45; S.StemRake = 3.2; S.SternOverhang = 1.9; S.QuarterReach = 0.29;
    S.QuarterRise = 2; S.ForeReach = 0.81; S.ForeRise = 1; S.WaistGuns = 6; S.CannonScale = 0.86; S.Bowsprit = 8.4; S.BowspritPitch = 0.33;
    S.Jibboom = 4.4; S.Headsails = 2; S.Prow = ProwStyle::HeadRails; S.Figurehead = FigureheadCategory::Lion; S.Stern = SternStyle::SquareTuck;
    S.WindowColumns = 5; S.Crest = CrestStyle::ShellCrest; S.Lanterns = 2; S.Sign = SailSign::Stripes; S.Weathering = 0.35; S.Tatter = 0.08;
    S.Ornament = 0.55;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.74, 31, 0.05, 3, 1, MastTop::Platform),
        DescribeMast(MastRig::GaffTopsail, 0.42, 32, 0.09, 0, 1, MastTop::Platform),
    };
    S.Pigments.Topside = Oak; S.Pigments.Band = Ochre; S.Pigments.Trim = Gold; S.Pigments.Sail = Cream; S.Pigments.Accent = Oxblood;
    S.Pigments.Wale = Black;
    return S;
}

VesselSpecification DesignThirstyAdder()
{
    VesselSpecification S = DeriveProportions("thirsty-adder", 37, 7.3);
    S.Name = "Thirsty Dragon"; S.Class = HullClass::Xebec; S.Title = "Corsair xebec"; S.SourceSet = "Simulation"; S.Programme = "CorsairXebec";
    S.Seed = 9; S.Light = "Trade noon";
    S.Story = "A galley that learned to sail. Three lateens on a hull five times as long as it is wide, with a deck hung out over the wake.";
    S.Draft = 2.55; S.Freeboard = 2.15; S.SheerFore = 1.7; S.SheerAft = 1.6; S.StemRake = 6.6; S.StemCurve = 2.7; S.SternOverhang = 4.6;
    S.TransomFraction = 0.5; S.Tumblehome = 0.02; S.BowFullness = 1.7; S.EntryFineness = 1.35; S.BowFlare = 0.26; S.QuarterReach = 0.29;
    S.QuarterRise = 1.95; S.PoopReach = 0.13; S.PoopRise = 1.35; S.WaistGuns = 8; S.CannonScale = 0.82; S.Swivels = 4; S.Bowsprit = 5.5;
    S.BowspritPitch = 0.1; S.Jibboom = 0; S.Headsails = 1; S.Prow = ProwStyle::XebecSpur; S.ProwReach = 3.6;
    S.Figurehead = FigureheadCategory::Dragon; S.FigureScale = 0.8; S.Stern = SternStyle::XebecPlatform; S.WindowColumns = 4;
    S.Crest = CrestStyle::TwinScroll; S.Lanterns = 3; S.Boats = 1; S.Sweeps = 12; S.Sign = SailSign::Plain; S.Weathering = 0.3; S.Tatter = 0.06;
    S.Ornament = 0.75;
    S.Masts = {
        DescribeMast(MastRig::Lateen, 0.79, 23, -0.24, 0, 1.02, MastTop::Bare),
        DescribeMast(MastRig::Lateen, 0.53, 27, 0.03, 0, 1.04, MastTop::Basket),
        DescribeMast(MastRig::Lateen, 0.23, 18, 0.1, 0, 0.9, MastTop::Bare),
    };
    S.Pigments.Topside = Oxblood; S.Pigments.Band = Bone; S.Pigments.Trim = Gold; S.Pigments.Sail = Cream; S.Pigments.Accent = Teal;
    S.Pigments.Lining = Teal;
    return S;
}

VesselSpecification DesignMercifulBargain()
{
    VesselSpecification S = DeriveProportions("merciful-bargain", 34, 9.3);
    S.Name = "Merciful Bargain"; S.Class = HullClass::Fluyt; S.Title = "Armed fluyt"; S.SourceSet = "Simulation"; S.Programme = "MerchantFluyt";
    S.Seed = 5; S.Light = "Pale dawn";
    S.Story = "Pear-shaped to cheat the toll keepers, then taken by her own crew. They cut gun ports, bolted on a studded chisel and tarred over the owner's name.";
    S.Draft = 3.9; S.Freeboard = 4.15; S.SheerFore = 1.5; S.SheerAft = 2.5; S.StemRake = 2.6; S.StemCurve = 1.8; S.SternOverhang = 1.8;
    S.TransomFraction = 0.47; S.Tumblehome = 0.36; S.BowFullness = 3.3; S.BilgeRoundness = 2.9; S.QuarterReach = 0.31; S.QuarterRise = 2;
    S.PoopReach = 0.16; S.PoopRise = 1.85; S.ForeReach = 0.82; S.ForeRise = 1.7; S.GunDecks = 1; S.PortsPerSide = 8; S.WaistGuns = 3;
    S.CannonScale = 0.9; S.Bowsprit = 9; S.BowspritPitch = 0.5; S.Jibboom = 0; S.SpritsailCarried = true; S.Headsails = 1;
    S.Prow = ProwStyle::StuddedChisel; S.Figurehead = FigureheadCategory::Unicorn; S.Stern = SternStyle::PearStern; S.WindowRows = 2;
    S.WindowColumns = 3; S.Crest = CrestStyle::BrokenCrest; S.Lanterns = 1; S.Sign = SailSign::Cross; S.Weathering = 0.72; S.Tatter = 0.25;
    S.Ornament = 0.35;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.8, 30, 0.01, 2, 0.9, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.52, 36, 0.03, 3, 0.95, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.2, 21, 0.06, 0, 0.9, MastTop::Platform),
    };
    S.Pigments.Topside = Tar; S.Pigments.Band = Bottle; S.Pigments.Trim = Ochre; S.Pigments.Sail = Flax; S.Pigments.Accent = Umber;
    S.Pigments.Bottom = Axis3 { 0.13, 0.11, 0.08 };
    return S;
}

VesselSpecification DesignStormPetrel()
{
    VesselSpecification S = DeriveProportions("storm-petrel", 43, 10.7);
    S.Name = "Storm Petrel"; S.Class = HullClass::Frigate; S.Title = "Light frigate"; S.SourceSet = "Simulation"; S.Programme = "LightFrigate";
    S.Seed = 12; S.Light = "Trade noon";
    S.Story = "Stolen from a navy and kept to a navy's standard. One long gun deck, a clean run aft, and she out-points everything that hunts her.";
    S.Draft = 4.3; S.Freeboard = 3.65; S.SheerFore = 1.25; S.SheerAft = 1.35; S.StemRake = 3.4; S.SternOverhang = 2.5; S.TransomFraction = 0.66;
    S.Tumblehome = 0.15; S.BowFullness = 2.5; S.QuarterReach = 0.33; S.QuarterRise = 2.05; S.ForeReach = 0.8; S.ForeRise = 1.95; S.GunDecks = 1;
    S.PortsPerSide = 11; S.WaistGuns = 4; S.CannonScale = 0.98; S.Swivels = 4; S.Bowsprit = 11; S.BowspritPitch = 0.36; S.Jibboom = 7;
    S.Headsails = 2; S.Prow = ProwStyle::HeadRails; S.Figurehead = FigureheadCategory::Eagle; S.Stern = SternStyle::GalleryStern; S.WindowColumns = 6;
    S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::Arch; S.Lanterns = 3; S.Sign = SailSign::Plain; S.Weathering = 0.22; S.Tatter = 0.03;
    S.Ornament = 0.7;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.8, 38, 0.02, 3, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.53, 43, 0.04, 4, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.22, 33, 0.06, 2, 0.78, MastTop::Platform),
    };
    S.Pigments.Topside = Navy; S.Pigments.Band = Bone; S.Pigments.Trim = Gold; S.Pigments.Sail = Cream; S.Pigments.Accent = Navy;
    S.Pigments.Wale = Black;
    return S;
}

VesselSpecification DesignLeewardLantern()
{
    VesselSpecification S = DeriveProportions("leeward-lantern", 41, 11.4);
    S.Name = "Leeward Lantern"; S.Class = HullClass::Galleon; S.Title = "Treasure galleon"; S.SourceSet = "Simulation";
    S.Programme = "TreasureGalleon"; S.Seed = 21;
    S.Story = "Castles stacked like a cathedral front over a gilded siren. She was the plate fleet's flagship until the plate fleet lost her.";
    S.Draft = 4.6; S.Freeboard = 4; S.SheerFore = 1.9; S.SheerAft = 2.7; S.StemRake = 4.2; S.StemCurve = 1.9; S.SternOverhang = 3;
    S.TransomFraction = 0.62; S.Tumblehome = 0.24; S.BowFullness = 2.9; S.QuarterReach = 0.36; S.QuarterRise = 2.2; S.PoopReach = 0.2;
    S.PoopRise = 2.05; S.ForeReach = 0.79; S.ForeRise = 2.05; S.GunDecks = 1; S.PortsPerSide = 9; S.WaistGuns = 4; S.CannonScale = 1; S.Swivels = 5;
    S.Bowsprit = 12.5; S.BowspritPitch = 0.5; S.Jibboom = 0; S.SpritsailCarried = true; S.Headsails = 1; S.Prow = ProwStyle::GalleonBeak;
    S.ProwReach = 3.7; S.Figurehead = FigureheadCategory::Siren; S.FigureScale = 1.12; S.Stern = SternStyle::CathedralStern; S.WindowRows = 3;
    S.WindowColumns = 6; S.BalconyFitted = true; S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::CrownCrest; S.Lanterns = 3;
    S.Sign = SailSign::Cross; S.Weathering = 0.4; S.Tatter = 0.1; S.Ornament = 1;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.81, 36, 0, 3, 0.95, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.55, 42, 0.03, 3, 1.05, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.24, 27, 0.07, 0, 0.95, MastTop::Platform),
    };
    S.Pigments.Topside = Umber; S.Pigments.Band = Oxblood; S.Pigments.Trim = Gold; S.Pigments.Sail = Cream; S.Pigments.Accent = Oxblood;
    return S;
}

VesselSpecification DesignHollowRequiem()
{
    VesselSpecification S = DeriveProportions("hollow-requiem", 48, 12);
    S.Name = "Hollow Requiem"; S.Class = HullClass::Galleon; S.Title = "Phantom galleon"; S.SourceSet = "Simulation"; S.Programme = "PhantomGalleon";
    S.Seed = 13; S.Light = "Moonlit fog";
    S.Story = "She opens her bow like a jaw. Weed hangs from every line, the planks have sprung, and still she makes way against the wind.";
    S.Draft = 5; S.Freeboard = 4.05; S.SheerFore = 2.5; S.SheerAft = 3.2; S.StemRake = 5.8; S.StemCurve = 2.2; S.SternOverhang = 4.4;
    S.TransomFraction = 0.58; S.Tumblehome = 0.2; S.BowFullness = 2.4; S.BowFlare = 0.2; S.QuarterReach = 0.35; S.QuarterRise = 2.25;
    S.PoopReach = 0.19; S.PoopRise = 2.1; S.ForeReach = 0.81; S.ForeRise = 2; S.GunDecks = 1; S.PortsPerSide = 10; S.WaistGuns = 4;
    S.CannonScale = 1.05; S.Swivels = 2; S.Bowsprit = 14; S.BowspritPitch = 0.42; S.Jibboom = 5; S.Headsails = 2; S.Prow = ProwStyle::ToothedRam;
    S.ProwReach = 3.6; S.Figurehead = FigureheadCategory::Reaper; S.FigureScale = 1.25; S.Stern = SternStyle::CathedralStern; S.WindowRows = 3;
    S.WindowColumns = 7; S.BalconyFitted = true; S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::SkullCrest; S.Lanterns = 3;
    S.Sign = SailSign::Plain; S.Weathering = 1; S.Tatter = 0.85; S.Ornament = 0.7; S.Overgrowth = 1;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.81, 40, 0.03, 3, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.54, 46, 0.06, 4, 1, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.23, 30, 0.12, 0, 1, MastTop::Platform),
    };
    S.Pigments.Topside = Axis3 { 0.03, 0.034, 0.024 }; S.Pigments.Band = Axis3 { 0.045, 0.052, 0.036 }; S.Pigments.Trim = Axis3 { 0.12, 0.12, 0.075 };
    S.Pigments.Sail = Drowned; S.Pigments.Accent = Axis3 { 0.024, 0.03, 0.022 }; S.Pigments.Wale = Axis3 { 0.014, 0.016, 0.012 };
    S.Pigments.Deck = Axis3 { 0.09, 0.085, 0.062 }; S.Pigments.Figure = Axis3 { 0.3, 0.27, 0.19 }; S.Pigments.Bottom = Axis3 { 0.06, 0.07, 0.045 };
    S.Pigments.Lining = Axis3 { 0.05, 0.05, 0.035 }; S.Pigments.Spar = Axis3 { 0.07, 0.066, 0.046 };
    return S;
}

//------------------------------------------------------------------------------------------------------------------------
//                                              SOURCE SET: SIMULATION (1)
//------------------------------------------------------------------------------------------------------------------------

VesselSpecification DesignBitterGannet()
{
    VesselSpecification S = DeriveProportions("bitter-gannet", 20, 5.9);
    S.Name = "Bitter Gannet"; S.Class = HullClass::Sloop; S.Title = "Square-topsail sloop"; S.SourceSet = "Simulation (1)"; S.Programme = "Sloop";
    S.Seed = 5; S.Light = "Gale";
    S.Story = "The smallest hull in the fleet, over-gunned and over-canvassed. A square topsail lets her run down on anything to leeward.";
    S.Draft = 2.3; S.Freeboard = 2; S.SheerFore = 0.95; S.SheerAft = 1.15; S.StemRake = 2; S.SternOverhang = 1.2; S.TransomFraction = 0.74;
    S.BowFullness = 2.4; S.QuarterReach = 0.31; S.QuarterRise = 1.75; S.WaistGuns = 4; S.CannonScale = 0.78; S.Bulwark = 1; S.Bowsprit = 7;
    S.BowspritPitch = 0.34; S.Jibboom = 2.4; S.Headsails = 2; S.Prow = ProwStyle::HeadRails; S.ProwReach = 1.7;
    S.Figurehead = FigureheadCategory::Siren; S.FigureScale = 0.72; S.Stern = SternStyle::SquareTuck; S.WindowColumns = 3;
    S.Crest = CrestStyle::ShellCrest; S.Boats = 0; S.Lanterns = 1; S.Sign = SailSign::Hourglass; S.Weathering = 0.55; S.Tatter = 0.22;
    S.Ornament = 0.5;
    S.Masts = {
        DescribeMast(MastRig::GaffTopsail, 0.61, 24, 0.05, 2, 1.12, MastTop::Platform),
    };
    S.Pigments.Topside = Oxblood; S.Pigments.Band = Black; S.Pigments.Trim = Bone; S.Pigments.Sail = Seagrey; S.Pigments.Accent = Black;
    return S;
}

VesselSpecification DesignRaggedHeron()
{
    VesselSpecification S = DeriveProportions("ragged-heron", 29, 7.8);
    S.Name = "Ragged Heron"; S.Class = HullClass::Brigantine; S.Title = "Ram brigantine"; S.SourceSet = "Simulation (1)"; S.Programme = "Brigantine";
    S.Seed = 8;
    S.Story = "Bone and black chequers over an iron spike. She fires one broadside, then puts the spike where the smoke was.";
    S.Draft = 3.2; S.Freeboard = 2.65; S.SheerFore = 1.35; S.SheerAft = 1.5; S.StemRake = 2.4; S.SternOverhang = 1.7; S.QuarterReach = 0.3;
    S.QuarterRise = 1.95; S.ForeReach = 0.8; S.ForeRise = 1.8; S.WaistGuns = 5; S.CannonScale = 0.9; S.Bowsprit = 8; S.BowspritPitch = 0.42;
    S.Jibboom = 3.6; S.Headsails = 2; S.Prow = ProwStyle::IronSpike; S.ProwReach = 2.5; S.Figurehead = FigureheadCategory::Reaper;
    S.FigureScale = 0.86; S.Stern = SternStyle::SquareTuck; S.WindowColumns = 5; S.Crest = CrestStyle::SkullCrest; S.Lanterns = 2;
    S.Sign = SailSign::Skull; S.Weathering = 0.6; S.Tatter = 0.42; S.Ornament = 0.45;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.76, 28, 0.03, 3, 1.04, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.42, 31, 0.07, 3, 0.98, MastTop::Platform),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Bone; S.Pigments.Trim = Bone; S.Pigments.Sail = Soot; S.Pigments.Accent = Black;
    S.Pigments.Figure = Axis3 { 0.42, 0.36, 0.25 };
    return S;
}

VesselSpecification DesignScarletSerpent()
{
    VesselSpecification S = DeriveProportions("scarlet-serpent", 34, 7.7);
    S.Name = "Scarlet Serpent"; S.Class = HullClass::Xebec; S.Title = "Polacre xebec"; S.SourceSet = "Simulation (1)"; S.Programme = "Xebec";
    S.Seed = 14;
    S.Story = "Square canvas on the main, lateens either side. The foremast leans into the wind like a dog on a lead.";
    S.Draft = 2.9; S.Freeboard = 3.35; S.SheerFore = 2.1; S.SheerAft = 2.2; S.StemRake = 4.8; S.StemCurve = 2.5; S.SternOverhang = 3.3;
    S.TransomFraction = 0.54; S.Tumblehome = 0.05; S.BowFullness = 1.85; S.BowFlare = 0.22; S.QuarterReach = 0.32; S.QuarterRise = 1.95;
    S.PoopReach = 0.15; S.PoopRise = 1.6; S.GunDecks = 1; S.PortsPerSide = 9; S.WaistGuns = 3; S.CannonScale = 0.84; S.Bowsprit = 7;
    S.BowspritPitch = 0.18; S.Jibboom = 2.5; S.Headsails = 2; S.Prow = ProwStyle::XebecSpur; S.ProwReach = 3;
    S.Figurehead = FigureheadCategory::SeaSerpent; S.FigureScale = 0.92; S.Stern = SternStyle::XebecPlatform; S.WindowColumns = 5;
    S.Crest = CrestStyle::ShellCrest; S.Lanterns = 3; S.Sweeps = 8; S.Sign = SailSign::Serpent; S.Weathering = 0.3; S.Tatter = 0.1; S.Ornament = 0.8;
    S.Masts = {
        DescribeMast(MastRig::Lateen, 0.8, 23, -0.17, 0, 1, MastTop::Bare),
        DescribeMast(MastRig::Square, 0.52, 34, 0.02, 4, 1.05, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.21, 20, 0.1, 0, 0.95, MastTop::Bare),
    };
    S.Pigments.Topside = Teal; S.Pigments.Band = Ochre; S.Pigments.Trim = Gold; S.Pigments.Sail = Crimson; S.Pigments.Accent = Oxblood;
    return S;
}

VesselSpecification DesignRoyalMarrow()
{
    VesselSpecification S = DeriveProportions("royal-marrow", 38, 10.9);
    S.Name = "Royal Marrow"; S.Class = HullClass::Merchantman; S.Title = "Retaken Indiaman"; S.SourceSet = "Simulation (1)";
    S.Programme = "Merchantman"; S.Seed = 6; S.Light = "Pale dawn";
    S.Story = "Deep-bellied and slow to anger. Her new owners knocked ports through the cargo deck and nailed their own flag over the company's.";
    S.Draft = 4.8; S.Freeboard = 3.95; S.SheerFore = 1.3; S.SheerAft = 1.9; S.StemRake = 2.7; S.StemCurve = 1.8; S.SternOverhang = 2.1;
    S.TransomFraction = 0.66; S.Tumblehome = 0.18; S.BowFullness = 3.2; S.BilgeRoundness = 3; S.QuarterReach = 0.32; S.QuarterRise = 2.1;
    S.PoopReach = 0.16; S.PoopRise = 1.95; S.ForeReach = 0.8; S.ForeRise = 1.9; S.GunDecks = 1; S.PortsPerSide = 9; S.WaistGuns = 3;
    S.CannonScale = 0.94; S.Bowsprit = 11; S.BowspritPitch = 0.44; S.Jibboom = 5; S.Headsails = 2; S.Prow = ProwStyle::HeadRails;
    S.Figurehead = FigureheadCategory::Lion; S.FigureScale = 1.08; S.Stern = SternStyle::SquareTuck; S.WindowRows = 2; S.WindowColumns = 6;
    S.BalconyFitted = true; S.Crest = CrestStyle::SkullCrest; S.Lanterns = 2; S.Sign = SailSign::Skull; S.Weathering = 0.78; S.Tatter = 0.35;
    S.Ornament = 0.5;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.81, 34, 0.01, 3, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.52, 39, 0.02, 3, 1.05, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.21, 30, 0.04, 2, 0.76, MastTop::Platform),
    };
    S.Pigments.Topside = Oak; S.Pigments.Band = Tar; S.Pigments.Trim = Ochre; S.Pigments.Sail = Flax; S.Pigments.Accent = Rust;
    S.Pigments.Wale = Black;
    return S;
}

VesselSpecification DesignMidnightReckoning()
{
    VesselSpecification S = DeriveProportions("midnight-reckoning", 47, 10.6);
    S.Name = "Midnight Reckoning"; S.Class = HullClass::Frigate; S.Title = "Black frigate"; S.SourceSet = "Simulation (1)"; S.Programme = "Frigate";
    S.Seed = 3;
    S.Story = "Black hull, black yards, black canvas worn to lace. Long, low forward and high aft, she is the fastest thing on this list.";
    S.Draft = 4.5; S.Freeboard = 3.7; S.SheerFore = 2; S.SheerAft = 3; S.StemRake = 5.6; S.StemCurve = 2.4; S.SternOverhang = 4.1;
    S.TransomFraction = 0.6; S.Tumblehome = 0.17; S.BowFullness = 2.05; S.EntryFineness = 1.45; S.BowFlare = 0.18; S.QuarterReach = 0.35;
    S.QuarterRise = 2.15; S.PoopReach = 0.17; S.PoopRise = 1.95; S.ForeReach = 0.82; S.ForeRise = 1.85; S.GunDecks = 1; S.PortsPerSide = 12;
    S.WaistGuns = 4; S.CannonScale = 1; S.Swivels = 4; S.Bowsprit = 13.5; S.BowspritPitch = 0.4; S.Jibboom = 7.5; S.Headsails = 2;
    S.Prow = ProwStyle::GalleonBeak; S.ProwReach = 3.7; S.Figurehead = FigureheadCategory::Siren; S.FigureScale = 1.08;
    S.Stern = SternStyle::GalleryStern; S.WindowRows = 2; S.WindowColumns = 6; S.BalconyFitted = true; S.QuarterGalleriesFitted = true;
    S.Crest = CrestStyle::TwinScroll; S.Lanterns = 3; S.Sign = SailSign::Plain; S.Weathering = 0.66; S.Tatter = 0.5; S.Ornament = 0.85;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.79, 40, 0.05, 3, 1.02, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.53, 46, 0.075, 4, 1.06, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.23, 35, 0.11, 2, 0.84, MastTop::Platform),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Axis3 { 0.02, 0.016, 0.013 }; S.Pigments.Trim = Axis3 { 0.13, 0.085, 0.036 };
    S.Pigments.Sail = Soot; S.Pigments.Accent = Black; S.Pigments.Wale = Axis3 { 0.009, 0.0085, 0.008 };
    S.Pigments.Deck = Axis3 { 0.13, 0.098, 0.066 }; S.Pigments.Spar = Axis3 { 0.042, 0.03, 0.021 }; S.Pigments.Lining = Axis3 { 0.03, 0.02, 0.014 };
    S.Pigments.Figure = Axis3 { 0.2, 0.145, 0.075 }; S.Pigments.Bottom = Axis3 { 0.05, 0.042, 0.032 };
    return S;
}

VesselSpecification DesignGildedRevenant()
{
    VesselSpecification S = DeriveProportions("gilded-revenant", 46, 12.2);
    S.Name = "Gilded Revenant"; S.Class = HullClass::Galleon; S.Title = "Four-masted galleon"; S.SourceSet = "Simulation (1)";
    S.Programme = "Galleon"; S.Seed = 9;
    S.Story = "Four masts, two of them lateen, and a stern that climbs like a staircase. Half the gold leaf is real.";
    S.Draft = 5; S.Freeboard = 5.9; S.SheerFore = 2.3; S.SheerAft = 3.7; S.StemRake = 4.4; S.StemCurve = 1.9; S.SternOverhang = 3.6;
    S.TransomFraction = 0.6; S.Tumblehome = 0.27; S.BowFullness = 2.8; S.QuarterReach = 0.39; S.QuarterRise = 2.2; S.PoopReach = 0.22;
    S.PoopRise = 2.1; S.ForeReach = 0.79; S.ForeRise = 2.05; S.GunDecks = 2; S.PortsPerSide = 10; S.WaistGuns = 3; S.CannonScale = 0.98;
    S.Swivels = 6; S.Bowsprit = 13.5; S.BowspritPitch = 0.54; S.Jibboom = 0; S.SpritsailCarried = true; S.Headsails = 1;
    S.Prow = ProwStyle::GalleonBeak; S.ProwReach = 4.6; S.Figurehead = FigureheadCategory::Unicorn; S.FigureScale = 1.2;
    S.Stern = SternStyle::CathedralStern; S.WindowRows = 3; S.WindowColumns = 7; S.BalconyFitted = true; S.QuarterGalleriesFitted = true;
    S.Crest = CrestStyle::CrownCrest; S.Lanterns = 5; S.Boats = 2; S.Sign = SailSign::Stripes; S.Weathering = 0.32; S.Tatter = 0.05; S.Ornament = 1;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.83, 38, 0, 3, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.58, 45, 0.02, 3, 1.05, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.34, 32, 0.05, 0, 0.95, MastTop::Platform),
        DescribeMast(MastRig::Lateen, 0.13, 22, 0.1, 0, 0.85, MastTop::Bare),
    };
    S.Pigments.Topside = Oxblood; S.Pigments.Band = Ochre; S.Pigments.Trim = Gold; S.Pigments.Sail = Crimson; S.Pigments.Accent = Umber;
    S.Pigments.Wale = Tar;
    return S;
}

VesselSpecification DesignIronPenitent()
{
    VesselSpecification S = DeriveProportions("iron-penitent", 53, 14);
    S.Name = "Iron Penitent"; S.Class = HullClass::ManOfWar; S.Title = "Ram two-decker"; S.SourceSet = "Simulation (1)"; S.Programme = "ManOfWar";
    S.Seed = 2; S.Light = "Gale";
    S.Story = "Two full gun decks behind a triple iron fin. Condemned by three navies and crewed by the men they condemned.";
    S.Draft = 5.9; S.Freeboard = 6.05; S.SheerFore = 1.4; S.SheerAft = 2.1; S.StemRake = 3.8; S.SternOverhang = 2.8; S.TransomFraction = 0.66;
    S.Tumblehome = 0.22; S.BowFullness = 2.8; S.QuarterReach = 0.35; S.QuarterRise = 2.15; S.PoopReach = 0.17; S.PoopRise = 2; S.ForeReach = 0.8;
    S.ForeRise = 2; S.GunDecks = 2; S.PortsPerSide = 13; S.WaistGuns = 4; S.CannonScale = 1.06; S.Swivels = 4; S.Bowsprit = 14; S.BowspritPitch = 0.4;
    S.Jibboom = 8; S.Headsails = 2; S.Prow = ProwStyle::TripleFin; S.ProwReach = 3.9; S.Figurehead = FigureheadCategory::Reaper; S.FigureScale = 1.3;
    S.Stern = SternStyle::GalleryStern; S.WindowRows = 3; S.WindowColumns = 8; S.BalconyFitted = true; S.QuarterGalleriesFitted = true;
    S.Crest = CrestStyle::BrokenCrest; S.Lanterns = 3; S.Boats = 2; S.Sign = SailSign::Cross; S.Weathering = 0.7; S.Tatter = 0.2; S.Ornament = 0.6;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.81, 45, 0.02, 4, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.53, 51, 0.04, 4, 1.02, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.22, 39, 0.06, 3, 0.8, MastTop::Platform),
    };
    S.Pigments.Topside = Axis3 { 0.024, 0.023, 0.024 }; S.Pigments.Band = Rust; S.Pigments.Trim = Axis3 { 0.2, 0.17, 0.13 };
    S.Pigments.Sail = Seagrey; S.Pigments.Accent = Axis3 { 0.03, 0.028, 0.027 }; S.Pigments.Figure = Axis3 { 0.3, 0.27, 0.22 };
    return S;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  SOURCE SET: SYSTEM
//------------------------------------------------------------------------------------------------------------------------

VesselSpecification DesignWidowsCutlass()
{
    VesselSpecification S = DeriveProportions("widows-cutlass", 23.5, 6);
    S.Name = "Widow's Cutlass"; S.Class = HullClass::Sloop; S.Title = "Sloop raider"; S.SourceSet = "System"; S.Programme = "Sloop raider";
    S.Seed = 2;
    S.Story = "A knife with a sail on it. The mast rakes until its shadow falls over the taffrail.";
    S.Draft = 2.5; S.Freeboard = 1.95; S.SheerFore = 1.5; S.SheerAft = 1.25; S.StemRake = 4.2; S.StemCurve = 3; S.SternOverhang = 2.8;
    S.TransomFraction = 0.62; S.Tumblehome = 0.08; S.BowFullness = 1.7; S.EntryFineness = 1.35; S.BowFlare = 0.22; S.BilgeRoundness = 1.9;
    S.QuarterReach = 0.3; S.QuarterRise = 1.2; S.Bulwark = 0.95; S.WaistGuns = 5; S.CannonScale = 0.74; S.Bowsprit = 8.5; S.BowspritPitch = 0.22;
    S.Jibboom = 4.2; S.Headsails = 3; S.Prow = ProwStyle::KneeProw; S.ProwReach = 2.6; S.Figurehead = FigureheadCategory::Dragon;
    S.FigureScale = 0.68; S.Stern = SternStyle::LuteStern; S.WindowColumns = 4; S.Crest = CrestStyle::SkullCrest; S.Boats = 0; S.Lanterns = 1;
    S.Sign = SailSign::Skull; S.Weathering = 0.5; S.Tatter = 0.4; S.Ornament = 0.4;
    S.Masts = {
        DescribeMast(MastRig::GaffTopsail, 0.57, 29, 0.27, 1, 1.05, MastTop::Basket),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Oxblood; S.Pigments.Trim = Axis3 { 0.22, 0.03, 0.02 }; S.Pigments.Sail = Soot;
    S.Pigments.Accent = Oxblood; S.Pigments.Spar = Axis3 { 0.06, 0.04, 0.026 };
    return S;
}

VesselSpecification DesignDrownedCrown()
{
    VesselSpecification S = DeriveProportions("drowned-crown", 30.5, 7.9);
    S.Name = "Drowned Crown"; S.Class = HullClass::Brigantine; S.Title = "Brigantine corsair"; S.SourceSet = "System";
    S.Programme = "Brigantine corsair"; S.Seed = 5; S.Light = "Moonlit fog";
    S.Story = "Raised off a reef and put straight back to work. Copper green to the gunwale, with a kraken for a face.";
    S.Draft = 3.3; S.Freeboard = 2.7; S.SheerFore = 1.7; S.SheerAft = 1.95; S.StemRake = 3.7; S.StemCurve = 2.3; S.SternOverhang = 2.4;
    S.TransomFraction = 0.64; S.QuarterReach = 0.33; S.QuarterRise = 2.05; S.ForeReach = 0.82; S.ForeRise = 0.9; S.WaistGuns = 5; S.CannonScale = 0.9;
    S.Bowsprit = 9.4; S.BowspritPitch = 0.3; S.Jibboom = 5; S.Headsails = 3; S.Prow = ProwStyle::HeadRails; S.ProwReach = 2.8;
    S.Figurehead = FigureheadCategory::Kraken; S.FigureScale = 0.92; S.Stern = SternStyle::SquareTuck; S.WindowColumns = 5;
    S.Crest = CrestStyle::TwinScroll; S.Lanterns = 2; S.QuarterGalleriesFitted = true; S.Sign = SailSign::Hourglass; S.Weathering = 0.82;
    S.Tatter = 0.35; S.Ornament = 0.65; S.Overgrowth = 0.35;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.75, 32, 0.07, 3, 1.05, MastTop::Platform),
        DescribeMast(MastRig::GaffTopsail, 0.41, 34, 0.12, 1, 0.85, MastTop::Platform),
    };
    S.Pigments.Topside = Axis3 { 0.024, 0.06, 0.052 }; S.Pigments.Band = Copper; S.Pigments.Trim = Axis3 { 0.3, 0.2, 0.075 };
    S.Pigments.Sail = Seagrey; S.Pigments.Accent = Tar; S.Pigments.Figure = Axis3 { 0.12, 0.26, 0.2 };
    return S;
}

VesselSpecification DesignAshenKestrel()
{
    VesselSpecification S = DeriveProportions("ashen-kestrel", 32, 6.4);
    S.Name = "Ashen Kestrel"; S.Class = HullClass::Xebec; S.Title = "Xebec corsair"; S.SourceSet = "System"; S.Programme = "Xebec corsair";
    S.Seed = 4; S.Light = "Pale dawn";
    S.Story = "Unpainted, unburdened and nearly silent. Two great lateens carry her in under the guns before the watch has turned.";
    S.Draft = 2.3; S.Freeboard = 2; S.SheerFore = 1.9; S.SheerAft = 1.35; S.StemRake = 6.2; S.StemCurve = 3; S.SternOverhang = 3.9;
    S.TransomFraction = 0.48; S.Tumblehome = 0.02; S.BowFullness = 1.6; S.EntryFineness = 1.3; S.BowFlare = 0.28; S.QuarterReach = 0.26;
    S.QuarterRise = 1.8; S.WaistGuns = 7; S.CannonScale = 0.74; S.Swivels = 3; S.Bowsprit = 6.5; S.BowspritPitch = 0.12; S.Jibboom = 0;
    S.Headsails = 1; S.Prow = ProwStyle::XebecSpur; S.ProwReach = 3.3; S.Figurehead = FigureheadCategory::Eagle; S.FigureScale = 0.7;
    S.Stern = SternStyle::XebecPlatform; S.WindowColumns = 3; S.Crest = CrestStyle::Arch; S.Lanterns = 1; S.Sweeps = 12; S.Sign = SailSign::Serpent;
    S.Weathering = 0.85; S.Tatter = 0.18; S.Ornament = 0.35;
    S.Masts = {
        DescribeMast(MastRig::Lateen, 0.7, 25, -0.14, 0, 1.12, MastTop::Bare),
        DescribeMast(MastRig::Lateen, 0.36, 26, 0.08, 0, 1.12, MastTop::Basket),
    };
    S.Pigments.Topside = Ash; S.Pigments.Band = Tar; S.Pigments.Trim = Bone; S.Pigments.Sail = Bone; S.Pigments.Accent = Ash;
    S.Pigments.Deck = Axis3 { 0.24, 0.21, 0.165 }; S.Pigments.Bottom = Tar; S.Pigments.Figure = Axis3 { 0.34, 0.29, 0.21 };
    return S;
}

VesselSpecification DesignBlackCovenant()
{
    VesselSpecification S = DeriveProportions("black-covenant", 42, 10.3);
    S.Name = "Black Covenant"; S.Class = HullClass::Frigate; S.Title = "Frigate hunter"; S.SourceSet = "System"; S.Programme = "Frigate hunter";
    S.Seed = 6;
    S.Story = "Built to kill other pirates, then bought by one. Dragon above, iron spike below, oxblood in between.";
    S.Draft = 4.4; S.Freeboard = 3.75; S.SheerFore = 1.75; S.SheerAft = 1.9; S.StemRake = 4; S.SternOverhang = 2.8; S.TransomFraction = 0.63;
    S.Tumblehome = 0.19; S.BowFullness = 2.2; S.BowFlare = 0.14; S.QuarterReach = 0.34; S.QuarterRise = 2.1; S.ForeReach = 0.79; S.ForeRise = 2;
    S.GunDecks = 1; S.PortsPerSide = 11; S.WaistGuns = 4; S.CannonScale = 1.03; S.Swivels = 4; S.Bowsprit = 11.5; S.BowspritPitch = 0.38;
    S.Jibboom = 6; S.Headsails = 2; S.Prow = ProwStyle::IronSpike; S.ProwReach = 3.6; S.Figurehead = FigureheadCategory::Dragon; S.FigureScale = 1.05;
    S.Stern = SternStyle::GalleryStern; S.WindowRows = 2; S.WindowColumns = 6; S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::SkullCrest;
    S.Lanterns = 3; S.Sign = SailSign::Skull; S.Weathering = 0.45; S.Tatter = 0.22; S.Ornament = 0.75;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.79, 38, 0.04, 3, 1.05, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.52, 43, 0.06, 4, 1.08, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.21, 34, 0.09, 2, 0.8, MastTop::Platform),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Oxblood; S.Pigments.Trim = Gold; S.Pigments.Sail = Tanbark; S.Pigments.Accent = Black;
    S.Pigments.Wale = Black;
    return S;
}

VesselSpecification DesignScarletSovereign()
{
    VesselSpecification S = DeriveProportions("scarlet-sovereign", 38.5, 11);
    S.Name = "Scarlet Sovereign"; S.Class = HullClass::Galleon; S.Title = "Red-sailed galleon"; S.SourceSet = "System";
    S.Programme = "Treasure galleon"; S.Seed = 3;
    S.Story = "The ship on the wanted posters. Scarlet canvas, a gilt eagle at the knee and enough rope to hang the whole fleet.";
    S.Draft = 4.5; S.Freeboard = 3.95; S.SheerFore = 1.7; S.SheerAft = 3.1; S.StemRake = 4.4; S.StemCurve = 2; S.SternOverhang = 3.1;
    S.TransomFraction = 0.6; S.Tumblehome = 0.22; S.BowFullness = 2.6; S.QuarterReach = 0.37; S.QuarterRise = 2.2; S.PoopReach = 0.18; S.PoopRise = 2;
    S.ForeReach = 0.79; S.ForeRise = 1.95; S.GunDecks = 1; S.PortsPerSide = 9; S.WaistGuns = 3; S.CannonScale = 0.98; S.Swivels = 4; S.Bowsprit = 12;
    S.BowspritPitch = 0.46; S.Jibboom = 4; S.Headsails = 2; S.Prow = ProwStyle::GalleonBeak; S.ProwReach = 3.5;
    S.Figurehead = FigureheadCategory::Eagle; S.FigureScale = 1.05; S.Stern = SternStyle::CathedralStern; S.WindowRows = 2; S.WindowColumns = 6;
    S.BalconyFitted = true; S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::ShellCrest; S.Lanterns = 3; S.Sign = SailSign::Plain;
    S.Weathering = 0.5; S.Tatter = 0.14; S.Ornament = 0.95;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.8, 35, 0.02, 3, 1.02, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.54, 41, 0.04, 3, 1.1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.22, 31, 0.08, 2, 0.8, MastTop::Platform),
    };
    S.Pigments.Topside = Oak; S.Pigments.Band = Oxblood; S.Pigments.Trim = Gold; S.Pigments.Sail = Crimson; S.Pigments.Accent = Oxblood;
    S.Pigments.Wale = Tar;
    return S;
}

VesselSpecification DesignDevilsTempest()
{
    VesselSpecification S = DeriveProportions("devils-tempest", 57, 15);
    S.Name = "Devil's Tempest"; S.Class = HullClass::ManOfWar; S.Title = "Three-decker"; S.SourceSet = "System"; S.Programme = "Man-of-war";
    S.Seed = 8; S.Light = "Gale";
    S.Story = "Three gun decks, five lanterns and a crew that needs a parliament. Nobody has ever asked her to surrender twice.";
    S.Draft = 6.3; S.Freeboard = 8.1; S.SheerFore = 1.6; S.SheerAft = 2.6; S.StemRake = 3.9; S.SternOverhang = 3; S.TransomFraction = 0.65;
    S.Tumblehome = 0.27; S.BowFullness = 2.9; S.QuarterReach = 0.36; S.QuarterRise = 2.15; S.PoopReach = 0.18; S.PoopRise = 2.05; S.ForeReach = 0.8;
    S.ForeRise = 2; S.GunDecks = 3; S.PortsPerSide = 14; S.WaistGuns = 4; S.CannonScale = 1.04; S.Swivels = 4; S.DeckSpacing = 2.12; S.Bowsprit = 15;
    S.BowspritPitch = 0.42; S.Jibboom = 9; S.Headsails = 2; S.Prow = ProwStyle::HeadRails; S.ProwReach = 4.3; S.Figurehead = FigureheadCategory::Lion;
    S.FigureScale = 1.42; S.Stern = SternStyle::GalleryStern; S.WindowRows = 3; S.WindowColumns = 8; S.BalconyFitted = true;
    S.QuarterGalleriesFitted = true; S.Crest = CrestStyle::CrownCrest; S.Lanterns = 5; S.Boats = 2; S.Sign = SailSign::Stripes; S.Weathering = 0.35;
    S.Tatter = 0.06; S.Ornament = 0.9;
    S.Masts = {
        DescribeMast(MastRig::Square, 0.81, 48, 0.02, 4, 1, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.53, 54, 0.03, 4, 1.02, MastTop::Platform),
        DescribeMast(MastRig::Square, 0.22, 41, 0.05, 3, 0.78, MastTop::Platform),
    };
    S.Pigments.Topside = Black; S.Pigments.Band = Ochre; S.Pigments.Trim = Gold; S.Pigments.Sail = Cream; S.Pigments.Accent = Black;
    S.Pigments.Wale = Black;
    return S;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

const std::vector<VesselSpecification>& EnumerateVessels()
{
    static const std::vector<VesselSpecification> Fleet {
        DesignSaltAdder(),
        DesignLaughingMagpie(),
        DesignCrimsonTithe(),
        DesignThirstyAdder(),
        DesignMercifulBargain(),
        DesignStormPetrel(),
        DesignLeewardLantern(),
        DesignHollowRequiem(),
        DesignBitterGannet(),
        DesignRaggedHeron(),
        DesignScarletSerpent(),
        DesignRoyalMarrow(),
        DesignMidnightReckoning(),
        DesignGildedRevenant(),
        DesignIronPenitent(),
        DesignWidowsCutlass(),
        DesignDrownedCrown(),
        DesignAshenKestrel(),
        DesignBlackCovenant(),
        DesignScarletSovereign(),
        DesignDevilsTempest(),
    };
    return Fleet;
}

const VesselSpecification& QueryVessel(std::string_view Key)
{
    for (const VesselSpecification& Entry : EnumerateVessels())
    {
        if (Entry.Key == Key) return Entry;
    }
    return EnumerateVessels().front();
}

} // namespace Frontier::GeometrySpace::Nautical
