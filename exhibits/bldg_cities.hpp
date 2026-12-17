#pragma once
// Frontier C++20 Urban Centre City Districts & Construction Equipment Kit
//   1. `city_downtown`         — Realistic Urban Centre (Completed + 1 active construction tower)
//   2. `city_construction`     — Multi-Tower Construction Canyon (Red/Yellow/Blue cranes, Img 1–5)
//   3. `city_apocalypse`       — Nuclear / Apocalypse City (Noisy-UV-sphere blast-fractured!)
//   4. `bldg_construction_kit` — Standalone showcase of cranes, scaffolding, shoring & rebar

#include "bldg_generator.hpp"

#include <cmath>
#include <string>
#include <vector>

namespace frontier::bldg {

inline std::array<double, 4> quatY(double yaw) {
    return {0.0, std::sin(yaw * 0.5), 0.0, std::cos(yaw * 0.5)};
}

inline void addStreetTree(MeshBuilder& mb, double x, double z, double h, bool dead = false, uint64_t seed = 1) {
    mb.pushTranslate(x, 0.22, z);
    mb.addBoxI("bldg_curb", 1.15, 0.08, 1.15, 0, 0.04, 0);
    mb.addBar4("bldg_trunk_bark", {0, 0, 0}, {0, h * 0.46, 0}, 0.13, true);
    if (dead) {
        mb.addBar4("bldg_concrete_charred", {0, h * 0.40, 0}, {0.95, h * 0.72, 0.35}, 0.055);
        mb.addBar4("bldg_concrete_charred", {0, h * 0.44, 0}, {-0.85, h * 0.78, -0.45}, 0.05);
        mb.addBar4("bldg_concrete_charred", {0, h * 0.36, 0}, {0.15, h * 0.68, -0.82}, 0.048);
    } else {
        const char* fMat = (seed % 3 == 0) ? "bldg_foliage_autumn" : "bldg_foliage_green";
        mb.pushTranslate(0, h * 0.66, 0);
        mb.addGeodesicDome(fMat, h * 0.29, 1);
        mb.pop();
        mb.pushTranslate(0.45, h * 0.56, 0.32);
        mb.addGeodesicDome("bldg_foliage_autumn", h * 0.19, 1);
        mb.pop();
    }
    mb.pop();
}

inline void addStreetLamp(MeshBuilder& mb, double x, double z, double yawRad, bool bent = false) {
    mb.pushTRS({x, 0.22, z}, {0, yawRad, bent ? 0.38 : 0.0});
    mb.addBar4("bldg_frame_dark", {0, 0, 0}, {0, 6.2, 0}, 0.075, true);
    mb.addBar4("bldg_frame_dark", {0, 6.2, 0}, {0, 6.55, 1.35}, 0.052, true);
    mb.addBoxI(bent ? "bldg_concrete_charred" : "bldg_light_warm", 0.28, 0.10, 0.52, 0, 6.50, 1.48);
    mb.pop();
}

// Shared realistic 4-way urban intersection ground (72 m × 62 m): asphalt roads, crosswalks, sidewalks, curbs
inline void buildUrbanStreetGrid(MeshBuilder& mb, bool ruined, bool construction) {
    const double gw = 74.0, gd = 64.0;
    const double roadW = 13.0; // central N-S & E-W avenue width
    mb.addBoxI(ruined ? "bldg_asphalt_scorch" : "bldg_asphalt", gw, 0.28, gd, 0, -0.14, 0);

    // 4 raised quadrant sidewalk city blocks
    const double qx = (gw * 0.5 + roadW * 0.5) * 0.5;
    const double qz = (gd * 0.5 + roadW * 0.5) * 0.5;
    const double qw = (gw - roadW) * 0.5;
    const double qd = (gd - roadW) * 0.5;
    for (double sx : {-1.0, 1.0}) {
        for (double sz : {-1.0, 1.0}) {
            mb.addBoxI(ruined ? "bldg_curb" : "bldg_sidewalk", qw, 0.22, qd, sx * qx, 0.11, sz * qz);
        }
    }

    // Crisp zebra crosswalk stripes & lane center dashes
    if (!ruined) {
        const double rw = roadW * 0.5;
        for (int i = -4; i <= 4; ++i) {
            const double off = i * 1.15;
            mb.addBoxI("bldg_road_stripe", 0.52, 0.02, 2.2, off, 0.01,  rw + 1.4);
            mb.addBoxI("bldg_road_stripe", 0.52, 0.02, 2.2, off, 0.01, -rw - 1.4);
            mb.addBoxI("bldg_road_stripe", 2.2, 0.02, 0.52,  rw + 1.4, 0.01, off);
            mb.addBoxI("bldg_road_stripe", 2.2, 0.02, 0.52, -rw - 1.4, 0.01, off);
        }
        for (double p = rw + 5.2; p < gw * 0.48; p += 5.2) {
            mb.addBoxI("bldg_road_stripe", 2.4, 0.02, 0.18,  p, 0.01, 0);
            mb.addBoxI("bldg_road_stripe", 2.4, 0.02, 0.18, -p, 0.01, 0);
        }
        for (double p = rw + 5.2; p < gd * 0.48; p += 5.2) {
            mb.addBoxI("bldg_road_stripe", 0.18, 0.02, 2.4, 0, 0.01,  p);
            mb.addBoxI("bldg_road_stripe", 0.18, 0.02, 2.4, 0, 0.01, -p);
        }
    } else {
        // Blast epicenter scorch crater ring & scattered cracked asphalt in intersection
        mb.addCylinder("bldg_concrete_charred", 9.5, 10.2, 0.03, 18, 0, 0.015, 0);
        mb.addCylinder("bldg_rubble_dust", 5.2, 5.8, 0.05, 14, 0, 0.025, 0);
        for (int i = -2; i <= 2; ++i) {
            mb.addBoxI("bldg_rubble_dust", 0.5, 0.02, 1.9, i * 1.6, 0.012, 8.1);
            mb.addBoxI("bldg_rubble_dust", 0.5, 0.02, 1.9, i * 1.6, 0.012, -8.1);
        }
    }

    // Streetlamps & urban trees lining the sidewalks
    const double lp = roadW * 0.5 + 1.1;
    addStreetLamp(mb, -lp - 9.0,  lp, 0.0, ruined);
    addStreetLamp(mb,  lp + 9.0,  lp, 0.0, false);
    addStreetLamp(mb, -lp - 9.0, -lp, kPi, false);
    addStreetLamp(mb,  lp + 9.0, -lp, kPi, ruined);
    addStreetLamp(mb,  lp,  lp + 11.0, -kPi * 0.5, ruined);
    addStreetLamp(mb, -lp, -lp - 11.0,  kPi * 0.5, false);

    if (!construction) {
        addStreetTree(mb, -lp - 4.0,  lp + 0.6, 5.2, ruined, 11);
        addStreetTree(mb,  lp + 4.0,  lp + 0.6, 4.8, ruined, 22);
        addStreetTree(mb, -lp - 15.0, lp + 0.6, 5.5, ruined, 33);
        addStreetTree(mb,  lp + 15.0, -lp - 0.6, 5.0, ruined, 44);
        addStreetTree(mb, -lp - 4.5, -lp - 0.6, 4.6, ruined, 55);
        addStreetTree(mb,  lp + 0.6, -lp - 16.0, 5.4, ruined, 66);
    }
}

// Helper: wrap a BuiltBuilding into a placed child ExhibitNode at (x, y, z, yaw)
inline ExhibitNode placeBuildingNode(BuiltBuilding&& bb, const std::string& label, double x, double y, double z, double yaw) {
    bb.root.name = label;
    bb.root.translation = {x, y, z};
    bb.root.rotation = quatY(yaw);
    return std::move(bb.root);
}

// ---------------------------------------------------------------------------
// 1. `city_downtown` — Urban Centre (Completed Showcase + 1 Active Build)
// ---------------------------------------------------------------------------
inline BuiltBuilding buildCityDowntown() {
    BuiltBuilding out;
    out.root.name = "Exhibit_CityDowntown";
    ExhibitNode street{"Static", {}, {}, {}, {0, 0, 0, 1}};
    buildUrbanStreetGrid(street.mesh, false, false);
    out.root.children.push_back(std::move(street));

    // NW Block: Hero 11F Terracotta-Fin Curtain-Wall Tower (Img 9!)
    {
        BuildingSpec s;
        s.name = "NW_CurtainTerra"; s.facade = FacadeStyle::CurtainTerracotta;
        s.baysX = 5; s.baysZ = 4; s.bayW = 3.1; s.bayD = 3.1; s.floors = 11; s.groundH = 4.6;
        s.detailed = false; s.includePlinth = false; s.hasRoofComms = true; s.seed = 101;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_NW_Curtain", -18.5, 0.22, -16.5, 0.0));
    }
    // NE Block: Hero 10F White Diamond-Twist Tower (Img 16!)
    {
        BuildingSpec s;
        s.name = "NE_WhiteDiamond"; s.facade = FacadeStyle::WhiteDiamond;
        s.baysX = 5; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 10; s.groundH = 4.4;
        s.detailed = false; s.includePlinth = false; s.seed = 202;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_NE_Diamond", 18.0, 0.22, -16.5, 0.0));
    }
    // SW Block: Folded Copper Origami 6F Office (Img 14!) + Charcoal-Cyan 5F Annex (Img 12!)
    {
        BuildingSpec s;
        s.name = "SW_Copper"; s.facade = FacadeStyle::CopperOrigami;
        s.baysX = 5; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 6; s.groundH = 4.2;
        s.detailed = false; s.includePlinth = false; s.seed = 303;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_SW_Copper", -17.5, 0.22, 16.0, kPi));
    }
    // SE Block: Active Construction 9F High-Rise w/ Yellow Tower Crane & Scaffolding!
    {
        BuildingSpec s;
        s.name = "SE_Const"; s.facade = FacadeStyle::EmeraldCantilever;
        s.baysX = 4; s.baysZ = 4; s.bayW = 3.1; s.bayD = 3.1; s.floors = 9; s.groundH = 4.2;
        s.state = BuildingState::Construction; s.progress = 0.78;
        s.hasScaffold = true; s.hasCrane = true; s.craneColor = "bldg_crane_yellow";
        s.craneOffset = {9.4, 0, -2.5}; s.craneYaw = -1.25; s.hasPumpBoom = true;
        s.detailed = false; s.includePlinth = false; s.seed = 404;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_SE_Const", 17.5, 0.22, 16.5, kPi));
    }
    // Extra outer flanking buildings for rich skyline silhouette
    {
        BuildingSpec s;
        s.name = "W_Origami"; s.facade = FacadeStyle::OrigamiWhite;
        s.baysX = 3; s.baysZ = 4; s.bayW = 3.1; s.bayD = 3.0; s.floors = 5; s.groundH = 4.0;
        s.detailed = false; s.includePlinth = false; s.seed = 505;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_W_Origami", -31.0, 0.22, 16.0, kPi * 0.5));
    }
    {
        BuildingSpec s;
        s.name = "E_Amber"; s.facade = FacadeStyle::AmberStagger;
        s.baysX = 3; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 7; s.groundH = 4.1;
        s.detailed = false; s.includePlinth = false; s.seed = 606;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_E_Amber", 30.8, 0.22, -16.5, -kPi * 0.5));
    }
    out.width = 74; out.depth = 64; out.totalHeight = 46;
    return out;
}

// ---------------------------------------------------------------------------
// 2. `city_construction` — Multi-Tower Construction District (Images 1–5!)
// ---------------------------------------------------------------------------
inline BuiltBuilding buildCityConstruction() {
    BuiltBuilding out;
    out.root.name = "Exhibit_CityConstruction";
    ExhibitNode street{"Static", {}, {}, {}, {0, 0, 0, 1}};
    buildUrbanStreetGrid(street.mesh, false, true);
    // Site office portacabins & material yard in foreground quadrant
    addSitePortacabin(street.mesh, {-26.5, 0.22, 23.5}, 0.0);
    addSitePortacabin(street.mesh, {-26.5, 2.95, 23.5}, 0.0);
    addSiteGearCluster(street.mesh, {-17.0, 0.22, 24.5}, 0.2);
    addSiteGearCluster(street.mesh, {24.5, 0.22, 23.5}, -0.35);
    out.root.children.push_back(std::move(street));

    // NW: 10F High-Rise @ 80% w/ RED tower crane, orange shores, netting, Alimak hoist & red pump boom (Img 1–2!)
    {
        BuildingSpec s;
        s.name = "C_NW_Red"; s.facade = FacadeStyle::TerracottaFluted;
        s.baysX = 5; s.baysZ = 4; s.bayW = 3.1; s.bayD = 3.1; s.floors = 10; s.groundH = 4.2;
        s.state = BuildingState::Construction; s.progress = 0.80;
        s.hasScaffold = true; s.hasCrane = true; s.craneColor = "bldg_crane_red";
        s.craneOffset = {9.8, 0, 4.2}; s.craneYaw = -2.1; s.hasPumpBoom = true; s.hasHoist = true;
        s.detailed = false; s.includePlinth = false; s.seed = 701;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_Const_NW", -19.5, 0.22, -16.5, 0.0));
    }
    // NE: 8F Tower @ 62% w/ YELLOW Potain crane & yellow shoring props (Img 3–4!)
    {
        BuildingSpec s;
        s.name = "C_NE_Yellow"; s.facade = FacadeStyle::LimestoneBronze;
        s.baysX = 5; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 8; s.groundH = 4.2;
        s.state = BuildingState::Construction; s.progress = 0.62; s.yellowProps = true;
        s.hasScaffold = false; s.hasCrane = true; s.craneColor = "bldg_crane_yellow";
        s.craneOffset = {-9.5, 0, 5.2}; s.craneYaw = 0.85;
        s.detailed = false; s.includePlinth = false; s.seed = 702;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_Const_NE", 20.0, 0.22, -16.5, 0.0));
    }
    // SE: 7F Block @ 90% wrapped in FULL galvanized scaffolding w/ red toe-boards & BLUE crane (Img 5!)
    {
        BuildingSpec s;
        s.name = "C_SE_Blue"; s.facade = FacadeStyle::CobaltChecker;
        s.baysX = 4; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 7; s.groundH = 4.0;
        s.state = BuildingState::Construction; s.progress = 0.90;
        s.hasScaffold = true; s.scaffoldAllSides = false; s.hasCrane = true; s.craneColor = "bldg_crane_blue";
        s.craneOffset = {-8.8, 0, 4.5}; s.craneYaw = 1.65;
        s.detailed = false; s.includePlinth = false; s.seed = 703;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_Const_SE", 19.5, 0.22, 16.0, kPi));
    }
    // SW: 6F early-stage RC frame @ 50% (bare concrete slabs, columns, yellow props, huge rebar starter cages!)
    {
        BuildingSpec s;
        s.name = "C_SW_Frame"; s.facade = FacadeStyle::CharcoalCyan;
        s.baysX = 4; s.baysZ = 3; s.bayW = 3.1; s.bayD = 3.1; s.floors = 6; s.groundH = 4.2;
        s.state = BuildingState::Construction; s.progress = 0.50;
        s.hasScaffold = false; s.hasCrane = false; s.hasPumpBoom = true;
        s.detailed = false; s.includePlinth = false; s.seed = 704;
        out.root.children.push_back(placeBuildingNode(generateBuilding(s, false), "Bldg_Const_SW", -18.5, 0.22, 14.5, kPi));
    }
    out.width = 74; out.depth = 64; out.totalHeight = 46;
    return out;
}

// ---------------------------------------------------------------------------
// 3. `city_apocalypse` — Nuclear / Apocalypse City (Noisy-UV-Sphere Fractured!)
//    Airburst centered above the intersection blows jagged craters out of all
//    4 surrounding towers, exposing bent rebar & spilling real 3D rubble piles!
//    Hero NW tower records live `*.fracture.bin` keyframes for interactive Detonate!
// ---------------------------------------------------------------------------
inline BuiltBuilding buildCityApocalypse() {
    BuiltBuilding out;
    out.root.name = "Exhibit_CityApocalypse";
    ExhibitNode street{"Static", {}, {}, {}, {0, 0, 0, 1}};
    buildUrbanStreetGrid(street.mesh, true, false);
    // Toppled snapped yellow tower crane fallen across the central asphalt intersection
    addToppledCrane(street.mesh, {11.0, 0.22, 10.5}, -2.42);
    out.root.children.push_back(std::move(street));

    // Shared airburst epicenter in world space above the intersection!
    const Vec3 airburst{0.0, 14.5, 0.0};
    auto makeLocalBlast = [&](const Vec3& bldgPos, double yaw, double radius, double yShift, uint64_t seed) {
        const Vec3 d = (airburst + Vec3{0, yShift, 0}) - bldgPos;
        const double c = std::cos(-yaw), s = std::sin(-yaw);
        NoisyBlastSphere bs;
        bs.center = {d.x * c - d.z * s, d.y, d.x * s + d.z * c};
        bs.radius = radius;
        bs.noiseAmp = 0.26;
        bs.noiseFreq = 2.05;
        bs.seed = seed;
        bs.impulse = 17.5;
        bs.glassMargin = 8.5;
        return bs;
    };

    // NW Hero Tower (10F Curtain-Terracotta) — massive corner crater facing intersection!
    {
        BuildingSpec s;
        s.name = "A_NW"; s.facade = FacadeStyle::CurtainTerracotta;
        s.baysX = 4; s.baysZ = 4; s.bayW = 3.1; s.bayD = 3.1; s.floors = 10; s.groundH = 4.4;
        s.state = BuildingState::Fractured; s.detailed = false; s.includePlinth = false;
        s.maxPhysicsShards = 190; s.seed = 901; s.emitBlastSphereViz = false;
        // Local blast centered right near the front-right (+X, +Z) corner facing intersection
        NoisyBlastSphere bs;
        bs.center = {6.8, 16.5, 6.6}; bs.radius = 9.2; bs.noiseAmp = 0.28; bs.seed = 901; bs.impulse = 18.0; bs.glassMargin = 7.5;
        s.blasts.push_back(bs);
        auto bb = generateBuilding(s, false);
        out.rebarBars += bb.rebarBars;
        out.root.children.push_back(placeBuildingNode(std::move(bb), "Bldg_Apoc_NW", -15.2, 0.22, -14.2, 0.0));
    }
    // NE Hero Tower (9F White Diamond-Twist) — punched through mid-front facing intersection!
    {
        BuildingSpec s;
        s.name = "A_NE"; s.facade = FacadeStyle::WhiteDiamond;
        s.baysX = 4; s.baysZ = 4; s.bayW = 3.0; s.bayD = 3.0; s.floors = 9; s.groundH = 4.2;
        s.state = BuildingState::Fractured; s.detailed = false; s.includePlinth = false;
        s.maxPhysicsShards = 160; s.seed = 902; s.emitBlastSphereViz = false;
        NoisyBlastSphere bs;
        bs.center = {-6.2, 13.5, 6.0}; bs.radius = 8.4; bs.noiseAmp = 0.30; bs.seed = 902; bs.impulse = 16.5; bs.glassMargin = 8.0;
        s.blasts.push_back(bs);
        auto bb = generateBuilding(s, false);
        out.rebarBars += bb.rebarBars;
        out.root.children.push_back(placeBuildingNode(std::move(bb), "Bldg_Apoc_NE", 15.2, 0.22, -14.2, 0.0));
    }
    // SW Block (6F Copper Origami) — upper half sheared off by shockwave!
    {
        BuildingSpec s;
        s.name = "A_SW"; s.facade = FacadeStyle::CopperOrigami;
        s.baysX = 4; s.baysZ = 3; s.bayW = 3.0; s.bayD = 3.0; s.floors = 6; s.groundH = 4.1;
        s.state = BuildingState::Fractured; s.detailed = false; s.includePlinth = false;
        s.maxPhysicsShards = 135; s.seed = 903; s.emitBlastSphereViz = false;
        s.blasts.push_back(makeLocalBlast({-15.5, 0.22, 14.0}, kPi, 16.5, 1.5, 903));
        auto bb = generateBuilding(s, false);
        out.rebarBars += bb.rebarBars;
        out.root.children.push_back(placeBuildingNode(std::move(bb), "Bldg_Apoc_SW", -15.5, 0.22, 14.0, kPi));
    }
    // SE Block (7F Limestone-Bronze) — blasted lower/mid corner behind toppled crane!
    {
        BuildingSpec s;
        s.name = "A_SE"; s.facade = FacadeStyle::LimestoneBronze;
        s.baysX = 4; s.baysZ = 3; s.bayW = 3.0; s.bayD = 3.0; s.floors = 7; s.groundH = 4.1;
        s.state = BuildingState::Fractured; s.detailed = false; s.includePlinth = false;
        s.maxPhysicsShards = 135; s.seed = 904; s.emitBlastSphereViz = false;
        NoisyBlastSphere bs;
        bs.center = {6.0, 12.0, 5.2}; bs.radius = 7.8; bs.noiseAmp = 0.28; bs.seed = 904; bs.impulse = 16.0; bs.glassMargin = 7.0;
        s.blasts.push_back(bs);
        auto bb = generateBuilding(s, false);
        out.rebarBars += bb.rebarBars;
        out.root.children.push_back(placeBuildingNode(std::move(bb), "Bldg_Apoc_SE", 15.8, 0.22, 14.5, kPi));
    }

    // Export one toggleable giant central noisy UV airburst sphere visualizer above the intersection!
    ExhibitNode viz{"BlastSphereViz", {}, {}, {}, {0, 0, 0, 1}};
    NoisyBlastSphere central;
    central.center = airburst; central.radius = 12.8; central.noiseAmp = 0.26; central.noiseFreq = 2.0; central.seed = 900;
    central.emitVisualizer(viz.mesh, 20, 12);
    out.root.children.push_back(std::move(viz));

    out.width = 74; out.depth = 64; out.totalHeight = 38;
    return out;
}

// ---------------------------------------------------------------------------
// 4. `bldg_construction_kit` — Standalone Equipment, Scaffolding & Rebar Kit
// ---------------------------------------------------------------------------
inline BuiltBuilding buildConstructionKit() {
    BuiltBuilding out;
    out.root.name = "Exhibit_ConstructionKit";
    ExhibitNode stat{"Static", {}, {}, {}, {0, 0, 0, 1}};
    MeshBuilder& mb = stat.mesh;

    // Clean concrete display staging plinth (22 m × 12 m)
    mb.addBoxI("bldg_sidewalk", 24.0, 0.32, 14.0, 0, -0.16, 0);
    mb.addBoxI("bldg_curb", 24.4, 0.28, 14.4, 0, -0.18, 0);

    // 1. Galvanized Facade Scaffolding 2-bay × 3-lift showcase w/ terracotta-red toe-boards
    mb.pushTranslate(-7.5, 0, -3.5);
    addScaffoldRun(mb, -2.6, 2.6, 0, 6.45, 1.05, 2.6, 2.15);
    mb.pop();

    // 2. Red Articulated Concrete Placing Boom on yellow pedestal
    addConcretePlacingBoom(mb, {-1.2, 0, -3.2}, 4.5, 0.55);

    // 3. External Alimak Construction Hoist
    addExternalHoist(mb, {4.2, 0, -3.6}, 0.0, 8.2, 0.42);

    // 4. Orange & Yellow Acrow Shoring Prop Bay + H20 Timber Formwork + Rebar Cages on top
    mb.pushTranslate(-7.5, 0, 3.2);
    mb.addBoxI("bldg_concrete_slab", 4.2, 0.24, 3.2, 0, 0.12, 0);
    mb.addBoxI("bldg_concrete_slab", 4.2, 0.26, 3.2, 0, 3.15, 0);
    addShoringFloor(mb, 4.0, 3.0, 0.24, 3.02, "bldg_shore_orange", true);
    addEdgeProtection(mb, 4.0, 3.0, 3.28, true, false);
    addRebarCageColumn(mb, -1.5, 3.28, -1.1, 0.56, 0.56, 2.1, 3, 3, 0.42);
    addRebarCageColumn(mb,  1.5, 3.28,  1.1, 0.56, 0.56, 2.1, 3, 3, 0.42);
    mb.pop();

    // 5. Standalone Column & Shear-Wall Rebar Starter Cages on concrete footing blocks
    mb.addBoxI("bldg_concrete_raw", 1.1, 0.45, 1.1, -1.8, 0.225, 3.2);
    addRebarCageColumn(mb, -1.8, 0.45, 3.2, 0.68, 0.68, 3.2, 4, 4, 0.36);
    mb.addBoxI("bldg_concrete_raw", 2.8, 0.45, 0.72, 1.2, 0.225, 3.2);
    addRebarCageWall(mb, {0.0, 0, 3.2}, {2.4, 0, 3.2}, 0.45, 0.36, 2.9, 0.36);

    // 6. Site Office Portacabin + Rebar Bundle / Crate / Blue Dump Skip
    addSiteGearCluster(mb, {7.2, 0, 2.8}, -0.2);

    out.root.children.push_back(std::move(stat));
    // 7. Compact Demo Hammerhead Tower Crane (Potain Yellow)
    out.root.children.push_back(buildTowerCrane("Kit", "bldg_crane_yellow", {8.8, 0, -3.2}, 11.8, 12.5, 6.4, -0.65));

    out.width = 24; out.depth = 14; out.totalHeight = 19;
    return out;
}

} // namespace frontier::bldg
