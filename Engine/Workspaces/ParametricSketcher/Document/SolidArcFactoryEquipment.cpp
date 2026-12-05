/*============================================================================================================================================
                                                     SOLIDARCFACTORYEQUIPMENT.CPP
============================================================================================================================================*/
// 🏭 Mega-Factory modular registry & dispatch: CMAA / DIN 15401 cranes (SolidArcFactoryCranes.cpp), EN ISO 14122 access
//    systems (SolidArcFactoryAccess.cpp) & plant equipment (SolidArcFactoryPlantProps.cpp) sharing SolidArcFactoryDetail.h.
//    Researched dimensions & 2D schematics: Documentation/Plans/SolidArcMegaFactoryResearch.md + Automation/BuildFactorySchematics.py.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcFactoryEquipment.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcArchitecturalProps.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcFactoryDetail.h"

#include <algorithm>
#include <utility>
#include <vector>

namespace Frontier::Workspaces::Sketcher
{

namespace
{

using namespace ModularSchema;

} // namespace

namespace
{

std::vector<SketcherColourChannel> CraneChannels()
{
    return {
        ConstructSrgbColourChannel("CraneYellow",   "Safety Yellow Enamel (RAL 1007)", 0.96f, 0.73f, 0.06f, 0.25f, 0.36f),
        ConstructSrgbColourChannel("StructureGrey", "Graphite Structural Steel",       0.43f, 0.47f, 0.53f, 0.35f, 0.40f),
        ConstructSrgbColourChannel("StructureBlue", "Machinery Blue (RAL 5010)",       0.16f, 0.40f, 0.78f, 0.20f, 0.38f),
        ConstructSrgbColourChannel("MachinedSteel", "Forged / Machined Steel",         0.50f, 0.53f, 0.58f, 0.65f, 0.28f),
        ConstructSrgbColourChannel("Galvanized",    "Hot-Dip Galvanized Grating",      0.68f, 0.72f, 0.76f, 0.85f, 0.32f),
        ConstructSrgbColourChannel("DarkRubber",    "Rubber & Cable",                  0.11f, 0.11f, 0.12f, 0.00f, 0.80f),
        ConstructSrgbColourChannel("GlassDark",     "Cab Glazing / Screen Glass",      0.07f, 0.15f, 0.20f, 0.20f, 0.08f),
        ConstructSrgbColourChannel("Hardware",      "Fasteners & Base Plates",         0.50f, 0.53f, 0.57f, 0.55f, 0.32f),
        ConstructSrgbColourChannel("SignalRed",     "Safety Red",                      0.85f, 0.08f, 0.06f, 0.10f, 0.35f),
        ConstructSrgbColourChannel("Concrete",      "Reinforced Concrete Piers",       0.60f, 0.59f, 0.56f, 0.00f, 0.88f),
        ConstructSrgbColourChannel("RopeSteel",     "Bright Wire Rope & Load Chain",   0.56f, 0.59f, 0.63f, 0.75f, 0.38f),
    };
}

std::vector<SketcherColourChannel> AccessChannels()
{
    return {
        ConstructSrgbColourChannel("StructureGrey", "Structural Stringers & Columns",  0.44f, 0.48f, 0.54f, 0.35f, 0.40f),
        ConstructSrgbColourChannel("Galvanized",    "Hot-Dip Galvanized Grating",      0.68f, 0.72f, 0.76f, 0.85f, 0.32f),
        ConstructSrgbColourChannel("CraneYellow",   "Safety Yellow Guardrails",        0.96f, 0.74f, 0.08f, 0.30f, 0.36f),
        ConstructSrgbColourChannel("SafetyNosing",  "Contrast Anti-Slip Nosing",       0.98f, 0.86f, 0.18f, 0.20f, 0.48f),
        ConstructSrgbColourChannel("Hardware",      "Base & Head Plates",              0.50f, 0.53f, 0.57f, 0.55f, 0.32f),
        ConstructSrgbColourChannel("SignalRed",     "Self-Closing Gate Red",           0.85f, 0.08f, 0.06f, 0.10f, 0.35f),
        ConstructSrgbColourChannel("Concrete",      "Reinforced Concrete Footings",    0.60f, 0.59f, 0.56f, 0.00f, 0.88f),
        ConstructSrgbColourChannel("StructureBlue", "Underpass Conveyor Blue",         0.16f, 0.40f, 0.78f, 0.20f, 0.38f),
        ConstructSrgbColourChannel("MachinedSteel", "Drums & Machined Hardware",       0.50f, 0.53f, 0.58f, 0.65f, 0.28f),
        ConstructSrgbColourChannel("DarkRubber",    "Conveyor Belt Rubber",            0.11f, 0.11f, 0.12f, 0.00f, 0.80f),
    };
}

} // namespace

std::vector<ModularComponentDescriptor> QueryFactoryEquipmentDescriptors()
{
    using namespace ModularSchema;
    std::vector<ModularComponentDescriptor> Out;
    const auto Crane  = CraneChannels();
    const auto Access = AccessChannels();

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.BridgeCrane";
        D.Caption     = "Double-Girder EOT Crane";
        D.Category    = "Factory";
        D.Summary     = "CMAA Spec 70 / QD 10-20 t top-running double box-girder overhead crane: H-column runway + P43 rails, end trucks, crab drum hoist, 4-fall DIN 15401 hook block, ISO walkway & glazed cab";
        D.Controls    = {
            Scalar("Span", "Clear span S (rail CL)", "Envelope", "m", 6.0, 24.0, 12.0, 0.5),
            Scalar("RunwayHeight", "Runway rail top height", "Envelope", "m", 4.0, 14.0, 7.0, 0.1),
            Scalar("RunwayLength", "Runway bay length", "Envelope", "m", 6.0, 30.0, 14.0, 0.5),
            Scalar("GirderDepth", "Box girder depth H", "Bridge", "m", 0.70, 1.90, 1.20, 0.05),
            Toggle("RunwayColumnsEnabled", "Runway H-columns & corbels", "Runway", true),
            Toggle("PortalTiesEnabled", "Eave portal struts & haunches", "Runway", true,
                   ModularVisibilityRule::Equals, "RunwayColumnsEnabled", 1.0),
            Scalar("BridgePosition", "Bridge travel along runway", "Hoist & Travel", "", -0.85, 0.85, 0.0, 0.05),
            Scalar("TrolleyPosition", "Crab trolley across span", "Hoist & Travel", "", -0.80, 0.80, 0.15, 0.05),
            Scalar("HookDrop", "Hook drop below drum", "Hoist & Travel", "m", 0.50, 11.0, 3.50, 0.1),
            Toggle("ServiceWalkwayEnabled", "ISO service walkway + railing", "Access & Cab", true),
            Scalar("WalkwayWidth", "Walkway clear width", "Access & Cab", "m", 0.60, 1.20, 0.80, 0.05,
                   ModularVisibilityRule::Equals, "ServiceWalkwayEnabled", 1.0),
            Toggle("OperatorCabEnabled", "Suspended glazed operator cab", "Access & Cab", false),
        };
        D.ColourChannels   = Crane;
        D.OrbitYawRadians  = -0.78;
        D.OrbitPitchRadians = 0.24;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.JibCrane";
        D.Caption     = "Pillar Jib Crane";
        D.Category    = "Factory";
        D.Summary     = "Gorbel FS300 / Spanco 2 t 360 deg jib: hexagonal base + 12 anchors + 6 knee gussets, 406 mm pipe mast, W16 I-beam boom, tie-rod / underbrace / cantilever, chain hoist + DIN hook";
        D.Controls    = {
            Scalar("HeightUnderBoom", "Height under boom (HUB)", "Envelope", "m", 2.40, 6.50, 4.20, 0.05),
            Scalar("BoomSpan", "Boom span (mast CL to tip)", "Envelope", "m", 2.00, 6.00, 4.50, 0.10),
            Scalar("MastDiameter", "Pipe mast OD", "Envelope", "m", 0.25, 0.55, 0.406, 0.01),
            Scalar("BoomYawDeg", "Slew angle (360 deg)", "Hoist & Slew", "deg", -180.0, 180.0, 25.0, 5.0),
            Scalar("HoistPosition", "Hoist trolley along boom", "Hoist & Slew", "", 0.15, 0.95, 0.80, 0.05),
            Scalar("ChainDrop", "Hook drop below hoist", "Hoist & Slew", "m", 0.30, 5.50, 1.80, 0.05),
            Choice("BraceStyle", "Boom support style", "Structure", { "Overhead tie-rod", "Underbrace strut", "Cantilever haunch" }, 0),
            Scalar("TieRodRadius", "Tie-rod bar radius", "Structure", "m", 0.020, 0.060, 0.032, 0.002,
                   ModularVisibilityRule::Equals, "BraceStyle", 0.0),
            Toggle("FestoonEnabled", "Festoon power cable loops", "Electrification", true),
        };
        D.ColourChannels   = Crane;
        D.OrbitYawRadians  = -0.85;
        D.OrbitPitchRadians = 0.26;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.GantryCrane";
        D.Caption     = "Portal Gantry Crane";
        D.Category    = "Factory";
        D.Summary     = "Heavy-bay portal gantry: battered box legs + knee braces + side X-lattice, 4-bogie rail sills w/ sweeps, twin cantilevered box girders, drum crab + DIN hook, caged access ladder";
        D.Controls    = {
            Scalar("ClearSpan", "Clear span between legs", "Envelope", "m", 4.0, 20.0, 8.0, 0.5),
            Scalar("ClearHeight", "Height under girders", "Envelope", "m", 3.0, 12.0, 5.5, 0.1),
            Scalar("GirderOverhang", "Cantilever overhang each end", "Envelope", "m", 0.0, 3.0, 1.20, 0.1),
            Scalar("BogieWheelbase", "Sill bogie wheelbase", "Portal & Bogies", "m", 2.0, 6.0, 3.20, 0.1),
            Toggle("FloorRailsEnabled", "Floor crane rails", "Portal & Bogies", true),
            Toggle("PortalBracingEnabled", "Side X-lattice bracing", "Portal & Bogies", true),
            Scalar("TrolleyPosition", "Crab trolley position", "Hoist", "", -0.80, 0.80, -0.10, 0.05),
            Scalar("HookDrop", "Hook drop below drum", "Hoist", "m", 0.50, 10.0, 2.50, 0.1),
            Toggle("AccessLadderEnabled", "Caged leg access ladder", "Access", true),
        };
        D.ColourChannels   = Crane;
        D.OrbitYawRadians  = -0.85;
        D.OrbitPitchRadians = 0.24;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.IndustrialStair";
        D.Caption     = "ISO 14122 Access Stair";
        D.Category    = "Factory";
        D.Summary     = "EN ISO 14122-2/-3 steel stair: 30-45 deg pitch, C-channel stringers, 30x3 grating treads + serrated contrast nosings, 1100 mm top + knee rails (posts <=1.35 m), 100 mm toeboards, gated top landing";
        D.Controls    = {
            Scalar("TotalRise", "Total floor-to-landing rise", "Flight", "m", 1.00, 6.00, 2.80, 0.05),
            Scalar("InclineDeg", "Stair pitch (30-45 deg)", "Flight", "deg", 30.0, 45.0, 40.0, 1.0),
            Scalar("ClearWidth", "Clear tread width (>=600 mm)", "Flight", "m", 0.60, 1.60, 1.00, 0.05),
            Scalar("GuardrailHeight", "Guardrail height (>=1100 mm)", "Guardrails", "m", 1.00, 1.20, 1.10, 0.01),
            Choice("RailSides", "Flight handrail sides", "Guardrails", { "Both sides", "Right (descending)", "Left only", "None" }, 0),
            Toggle("ToeBoardsEnabled", "100 mm toeboards", "Guardrails", true),
            Toggle("TopLandingEnabled", "Top bar-grating landing", "Top Landing", true),
            Scalar("LandingDepth", "Landing depth along X", "Top Landing", "m", 0.80, 2.40, 1.20, 0.05,
                   ModularVisibilityRule::Equals, "TopLandingEnabled", 1.0),
            Toggle("LandingSupportPosts", "Landing HSS support columns", "Top Landing", true,
                   ModularVisibilityRule::Equals, "TopLandingEnabled", 1.0),
        };
        D.ColourChannels   = Access;
        D.OrbitYawRadians  = -0.95;
        D.OrbitPitchRadians = 0.30;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.CrossoverPlatform";
        D.Caption     = "Crossover Stair Bridge";
        D.Category    = "Factory";
        D.Summary     = "Opposed ISO 14122 flights + elevated bar-grating crossover deck over conveyors/pipework: HSS columns, C230 edge channels, 1100 mm perimeter guardrails + 100 mm toeboards, X-braced bents";
        D.Controls    = {
            Scalar("ClearanceHeight", "Clear height under deck", "Bridge Deck", "m", 1.40, 4.20, 2.20, 0.05),
            Scalar("BridgeSpan", "Bridge span between flights", "Bridge Deck", "m", 1.00, 8.00, 3.00, 0.10),
            Scalar("DeckWidth", "Clear deck & tread width", "Bridge Deck", "m", 0.80, 2.00, 1.20, 0.05),
            Scalar("InclineDeg", "Stair pitch (30-45 deg)", "Flights", "deg", 30.0, 45.0, 42.0, 1.0),
            Toggle("ToeBoardsEnabled", "100 mm toeboards", "Guardrails", true),
            Toggle("ColumnBracingEnabled", "Support bent X-bracing", "Substructure", true),
            Toggle("UnderpassConveyorEnabled", "Reference underpass conveyor", "Substructure", true),
        };
        D.ColourChannels   = Access;
        D.OrbitYawRadians  = -0.88;
        D.OrbitPitchRadians = 0.28;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.CagedLadder";
        D.Caption     = "ISO 14122-4 Caged Ladder";
        D.Category    = "Factory";
        D.Summary     = "EN ISO 14122-4 fixed ladder: 30x30 SHS flat rungs @ 280 mm, 500 mm clear width, 1100 mm walk-through grab extensions, 750 mm C-hoops (6 straps <=300 mm) from 2.4 m, arrival deck + gated rest platform";
        D.Controls    = {
            Scalar("ClimbHeight", "Climb height to arrival", "Ladder", "m", 2.50, 12.00, 6.00, 0.10),
            Scalar("RungPitch", "Rung pitch (225-300 mm)", "Ladder", "m", 0.225, 0.30, 0.28, 0.005),
            Scalar("ClearWidth", "Clear width between stiles", "Ladder", "m", 0.40, 0.60, 0.50, 0.01),
            Toggle("CageEnabled", "Safety cage (>3 m fall)", "Safety Cage", true),
            Scalar("CageDiameter", "Hoop inside diameter", "Safety Cage", "m", 0.65, 0.85, 0.75, 0.01,
                   ModularVisibilityRule::Equals, "CageEnabled", 1.0),
            Scalar("HoopSpacing", "Hoop vertical spacing (<=1.5 m)", "Safety Cage", "m", 0.60, 1.50, 1.00, 0.05,
                   ModularVisibilityRule::Equals, "CageEnabled", 1.0),
            Toggle("RestPlatformEnabled", "Intermediate rest platform", "Rest Platform", false),
            Scalar("RestPlatformHeight", "Rest platform elevation", "Rest Platform", "m", 2.00, 10.00, 3.60, 0.10,
                   ModularVisibilityRule::Equals, "RestPlatformEnabled", 1.0),
            Toggle("SelfClosingGateEnabled", "Self-closing safety gate bar", "Rest Platform", true,
                   ModularVisibilityRule::Equals, "RestPlatformEnabled", 1.0),
            Toggle("HostSupportFrameEnabled", "Anchored host support frame", "Host & Landing", true),
        };
        D.ColourChannels   = Access;
        D.OrbitYawRadians  = -0.95;
        D.OrbitPitchRadians = 0.22;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.BeltConveyor";
        D.Caption     = "CEMA Belt Conveyor";
        D.Category    = "Factory";
        D.Summary     = "CEMA lattice-truss belt conveyor: 0/20/35/45 deg 3-roll troughing idlers + return rollers, 400 mm head/tail drums, carrying & return belt runs, shaft gearmotor + guard, 0-20 deg incline, weather hood";
        D.Controls    = {
            Scalar("Length", "Conveyor length (head to tail)", "Envelope", "m", 3.00, 24.00, 9.00, 0.25),
            Scalar("BeltWidth", "Belt width", "Envelope", "m", 0.40, 1.60, 0.80, 0.05),
            Scalar("BeltHeight", "Tail-end carrying height", "Envelope", "m", 0.80, 4.00, 1.60, 0.05),
            Scalar("InclineDeg", "Conveyor incline (0-20 deg)", "Envelope", "deg", 0.0, 20.0, 0.0, 1.0),
            Count("SupportBays", "Floor support bents", "Substructure", 2, 6, 3),
            Choice("TroughAngleDeg", "CEMA troughing angle", "Idlers & Drive", { "0 deg (flat)", "20 deg", "35 deg", "45 deg" }, 2),
            Toggle("DriveGuardEnabled", "Drive coupling guard", "Idlers & Drive", true),
            Toggle("WeatherHoodEnabled", "Galvanized weather hood", "Idlers & Drive", false),
        };
        D.ColourChannels   = Crane;
        D.OrbitYawRadians  = -0.85;
        D.OrbitPitchRadians = 0.30;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.StorageSilo";
        D.Caption     = "Bulk Silo + Hopper";
        D.Category    = "Factory";
        D.Summary     = "Bolted vertical bulk silo: cylindrical shell w/ course bands, 45-70 deg mass-flow conical hopper + slide gate, ring girder on X-braced legs, 20 deg roof + fill/vent, torus roof railing & caged ladder";
        D.Controls    = {
            Scalar("Diameter", "Shell diameter", "Vessel", "m", 1.50, 6.00, 3.00, 0.10),
            Scalar("CylinderHeight", "Cylindrical shell height", "Vessel", "m", 2.50, 12.00, 6.00, 0.25),
            Scalar("HopperAngleDeg", "Hopper cone angle from horiz.", "Vessel", "deg", 45.0, 70.0, 60.0, 1.0),
            Scalar("GroundClearance", "Outlet ground clearance", "Substructure", "m", 0.80, 3.00, 1.40, 0.05),
            Count("SupportLegs", "Support legs (4-8)", "Substructure", 4, 8, 4),
            Toggle("RoofGuardrailEnabled", "Roof perimeter guardrail", "Access & Roof", true),
            Toggle("RoofVentEnabled", "Pressure-relief vent", "Access & Roof", true),
            Toggle("LadderEnabled", "Side fixed ladder", "Access & Roof", true),
            Toggle("LadderCageEnabled", "Ladder safety cage", "Access & Roof", true,
                   ModularVisibilityRule::Equals, "LadderEnabled", 1.0),
        };
        auto Channels = Access;
        Channels.push_back(ConstructSrgbColourChannel("SiloShell", "Epoxy Silo Shell (RAL 9002)", 0.88f, 0.89f, 0.86f, 0.35f, 0.38f));
        Channels.push_back(ConstructSrgbColourChannel("SiloTrim",  "Roof & Course Bands",         0.62f, 0.66f, 0.70f, 0.80f, 0.30f));
        Channels.push_back(ConstructSrgbColourChannel("MachinedSteel", "Outlet & Vent Hardware", 0.50f, 0.53f, 0.58f, 0.65f, 0.28f));
        D.ColourChannels   = std::move(Channels);
        D.OrbitYawRadians  = -0.95;
        D.OrbitPitchRadians = 0.24;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.SwitchgearLineup";
        D.Caption     = "MCC Switchgear Lineup";
        D.Category    = "Factory";
        D.Summary     = "ABB MNS-MCC class Form 4b motor control centre: 2200 mm bays on 100 mm plinth, segregated busbar & vertical wireway doors, 12E withdrawable starter drawers, R/Y/G pilot lamps, incomer HMI + E-stop";
        D.Controls    = {
            Count("BayCount", "Lineup bay count", "Lineup", 2, 8, 4),
            Scalar("BayWidth", "Section width", "Lineup", "m", 0.50, 1.00, 0.60, 0.05),
            Scalar("Height", "Enclosure height", "Lineup", "m", 2.00, 2.40, 2.20, 0.05),
            Scalar("Depth", "Enclosure depth", "Lineup", "m", 0.50, 1.00, 0.60, 0.05),
            Toggle("PlinthEnabled", "100 mm channel plinth", "Lineup", true),
            Toggle("IncomerHmiEnabled", "Main incomer HMI + E-stop", "Instrumentation", true),
            Toggle("StatusLampsLit", "Energized R/Y/G pilot lamps", "Instrumentation", true),
            Toggle("TopCableTrunkingEnabled", "Roof cable trunking", "Instrumentation", false),
        };
        D.ColourChannels = {
            ConstructSrgbColourChannel("CabinetGrey",  "RAL 7035 Carcass",        0.72f, 0.74f, 0.75f, 0.25f, 0.42f),
            ConstructSrgbColourChannel("CabinetDoor",  "RAL 7035 Doors",          0.78f, 0.80f, 0.80f, 0.25f, 0.38f),
            ConstructSrgbColourChannel("DrawerFace",   "Withdrawable Drawer Fronts", 0.66f, 0.69f, 0.71f, 0.30f, 0.40f),
            ConstructSrgbColourChannel("StructureGrey","Plinth & Lifting Eyes",   0.42f, 0.45f, 0.50f, 0.30f, 0.42f),
            ConstructSrgbColourChannel("Hardware",     "Handles & Hinges",        0.22f, 0.23f, 0.26f, 0.35f, 0.36f),
            ConstructSrgbColourChannel("CraneYellow",  "Safety Yellow Bezels",    0.96f, 0.74f, 0.08f, 0.10f, 0.40f),
            ConstructSrgbColourChannel("SignalRed",    "E-Stop Mushroom",         0.85f, 0.06f, 0.05f, 0.05f, 0.32f),
            ConstructSrgbColourChannel("Galvanized",   "Cable Trunking",          0.68f, 0.72f, 0.76f, 0.85f, 0.32f),
            ConstructSrgbColourChannel("LampRed",      "Red Pilot (Lit)",         1.00f, 0.10f, 0.08f, 0.00f, 0.25f, 2.2f),
            ConstructSrgbColourChannel("LampAmber",    "Amber Pilot (Lit)",       1.00f, 0.65f, 0.05f, 0.00f, 0.25f, 2.2f),
            ConstructSrgbColourChannel("LampGreen",    "Green Pilot (Lit)",       0.10f, 1.00f, 0.25f, 0.00f, 0.25f, 2.2f),
            ConstructSrgbColourChannel("HmiGlow",      "HMI Status Screen",       0.10f, 0.75f, 0.90f, 0.00f, 0.15f, 1.4f),
            ConstructSrgbColourChannel("GlassDark",    "Meter Display Glass",     0.07f, 0.15f, 0.20f, 0.20f, 0.08f),
            ConstructSrgbColourChannel("MachinedSteel","Chrome Lamp Bezels",      0.58f, 0.61f, 0.65f, 0.80f, 0.24f),
        };
        D.OrbitYawRadians  = -0.72;
        D.OrbitPitchRadians = 0.22;
        Out.push_back(std::move(D));
    }

    {
        ModularComponentDescriptor D {};
        D.GeneratorId = "Factory.PalletRack";
        D.Caption     = "Heavy-Duty Pallet Rack";
        D.Category    = "Factory";
        D.Summary     = "Selective teardrop racking: 90x70 blue braced upright frames + anchored footplates, 2700 mm orange box beams + wire decks, yellow end protectors, gated EUR-1200x800 pallet loads (cartons / drums / crates)";
        D.Controls    = {
            Count("BayCount", "Rack bay count", "Rack Structure", 1, 5, 2),
            Scalar("BayWidth", "Clear beam length", "Rack Structure", "m", 1.80, 3.60, 2.70, 0.10),
            Scalar("RackDepth", "Frame depth", "Rack Structure", "m", 0.80, 1.40, 1.10, 0.05),
            Count("LevelCount", "Beam levels above floor", "Rack Structure", 2, 5, 3),
            Scalar("LevelPitch", "Beam level pitch", "Rack Structure", "m", 0.80, 2.00, 1.35, 0.05),
            Toggle("FrameGuardsEnabled", "Yellow upright protectors", "Rack Structure", true),
            Toggle("LoadedPalletsEnabled", "Load EUR pallets", "Pallet Loads", true),
            Choice("LoadStyle", "Pallet load type", "Pallet Loads", { "Shrink-wrapped cartons", "200 L steel drums", "Export timber crates" }, 0,
                   ModularVisibilityRule::Equals, "LoadedPalletsEnabled", 1.0),
        };
        D.ColourChannels = {
            ConstructSrgbColourChannel("StructureBlue", "RAL 5010 Upright Frames", 0.16f, 0.40f, 0.80f, 0.20f, 0.38f),
            ConstructSrgbColourChannel("BeamOrange",    "Safety Orange Box Beams", 0.95f, 0.40f, 0.05f, 0.30f, 0.38f),
            ConstructSrgbColourChannel("Galvanized",    "Wire-Mesh Decks",         0.66f, 0.70f, 0.74f, 0.85f, 0.32f),
            ConstructSrgbColourChannel("CraneYellow",   "Upright Protectors",      0.96f, 0.74f, 0.08f, 0.25f, 0.38f),
            ConstructSrgbColourChannel("Hardware",      "Anchored Footplates",     0.50f, 0.53f, 0.57f, 0.55f, 0.32f),
            ConstructSrgbColourChannel("TimberPallet",  "EUR Pine Pallets",        0.74f, 0.56f, 0.35f, 0.00f, 0.75f),
            ConstructSrgbColourChannel("CartonKraft",   "Wrapped Kraft Cartons",   0.66f, 0.50f, 0.32f, 0.00f, 0.65f),
            ConstructSrgbColourChannel("DrumBlue",      "200 L Steel Drums",       0.12f, 0.32f, 0.68f, 0.55f, 0.32f),
            ConstructSrgbColourChannel("TimberCrate",   "Export Timber Crates",    0.80f, 0.66f, 0.46f, 0.00f, 0.72f),
            ConstructSrgbColourChannel("SignalRed",     "Beam Safety Lock Pins",   0.85f, 0.08f, 0.06f, 0.10f, 0.35f),
            ConstructSrgbColourChannel("WrapFilm",      "Clear Shrink-Wrap Band",  0.82f, 0.87f, 0.90f, 0.05f, 0.18f),
        };
        D.OrbitYawRadians  = -0.85;
        D.OrbitPitchRadians = 0.26;
        Out.push_back(std::move(D));
    }

    return Out;
}

void PopulateFactoryEquipmentDocument(SketcherDocument& Document, std::string& OutDiagnostic)
{
    SolidArcCadAccumulator Rec { Document, OutDiagnostic, true };
    const std::string_view Id = Document.Modular.GeneratorId;
    if (Id == "Factory.BridgeCrane")            FactoryDetail::BuildFactoryBridgeCrane(Rec);
    else if (Id == "Factory.JibCrane")          FactoryDetail::BuildFactoryJibCrane(Rec);
    else if (Id == "Factory.GantryCrane")       FactoryDetail::BuildFactoryGantryCrane(Rec);
    else if (Id == "Factory.IndustrialStair")   FactoryDetail::BuildFactoryIndustrialStair(Rec);
    else if (Id == "Factory.CrossoverPlatform") FactoryDetail::BuildFactoryCrossoverPlatform(Rec);
    else if (Id == "Factory.CagedLadder")       FactoryDetail::BuildFactoryCagedLadder(Rec);
    else if (Id == "Factory.BeltConveyor")      FactoryDetail::BuildFactoryBeltConveyor(Rec);
    else if (Id == "Factory.StorageSilo")       FactoryDetail::BuildFactoryStorageSilo(Rec);
    else if (Id == "Factory.SwitchgearLineup")  FactoryDetail::BuildFactorySwitchgearLineup(Rec);
    else if (Id == "Factory.PalletRack")        FactoryDetail::BuildFactoryPalletRack(Rec);
    else OutDiagnostic = "Unknown factory equipment generator: " + std::string(Id);
}


} // namespace Frontier::Workspaces::Sketcher
