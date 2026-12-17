#pragma once
// Frontier C++20 Construction Equipment, Scaffolding, Rebar Cages & Tower Cranes
// Modeled directly after user reference images 1–5:
//   - Protruding RC column & shear-wall rebar starter cages (vertical bars + stirrup hoops)
//   - Dense orange & yellow telescopic Acrow shoring props + timber H20 formwork beams
//   - Perimeter guardrails, translucent orange safety debris netting & cantilever catch fans
//   - Modular galvanized ringlock/H-frame facade scaffolding with terracotta-red toe-boards
//   - Hammerhead tower cranes (Red-Orange, Potain Yellow, Cobalt Blue) with slab tie-in struts,
//     climbing cage, A-frame cathead, pendant tie-rods, triangular lattice jib, glazed cab,
//     counterweights, animated `CraneSlewPivot_*` & `CraneTrolleyPivot_*` + hanging hook
//   - Red articulated folding concrete placing boom on yellow lattice pedestal
//   - External galvanized Alimak-style construction hoist mast & double cage car
//   - Ground-level site gear (hoarding, rebar bundles, timber crates, skip, site office)
//   - Toppled/snapped tower crane for the Nuclear / Apocalypse City scene

#include "comms_math.hpp"
#include "comms_mesh.hpp"

#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

namespace frontier::bldg {

using namespace frontier::comms;

// ---------------------------------------------------------------------------
// 1. Rebar Starter Cages (ONLY emitted on active construction tops!)
// ---------------------------------------------------------------------------
inline void addRebarCageColumn(MeshBuilder& mb, double cx, double yBase, double cz,
                               double w, double d, double h, int nx = 3, int nz = 3,
                               double stirrupStep = 0.48, bool rustMix = true) {
    const double hx = std::max(0.06, w * 0.5 - 0.045);
    const double hz = std::max(0.06, d * 0.5 - 0.045);
    const double rV = 0.016;
    const double rH = 0.011;
    const std::string mV = rustMix ? "bldg_rebar_dark" : "bldg_rebar_rust";
    const std::string mH = "bldg_rebar_rust";

    // Perimeter longitudinal vertical bars
    for (int ix = 0; ix < nx; ++ix) {
        const double x = cx + ((nx == 1) ? 0.0 : lerp(-hx, hx, static_cast<double>(ix) / (nx - 1)));
        for (int iz = 0; iz < nz; ++iz) {
            if (ix > 0 && ix < nx - 1 && iz > 0 && iz < nz - 1) continue;
            const double z = cz + ((nz == 1) ? 0.0 : lerp(-hz, hz, static_cast<double>(iz) / (nz - 1)));
            // Slight realistic stagger at top lap-splice height
            const double dh = ((ix + iz) % 2 == 0) ? 0.0 : -0.18;
            mb.addBar4(mV, {x, yBase, z}, {x, yBase + std::max(0.5, h + dh), z}, rV);
        }
    }
    // Horizontal rectangular stirrup hoops (concentrated on lower 65% where tied)
    const double hoopTop = yBase + h * 0.68;
    for (double y = yBase + 0.14; y <= hoopTop; y += stirrupStep) {
        const Vec3 p0{cx - hx, y, cz - hz}, p1{cx + hx, y, cz - hz};
        const Vec3 p2{cx + hx, y, cz + hz}, p3{cx - hx, y, cz + hz};
        mb.addBar4(mH, p0, p1, rH);
        mb.addBar4(mH, p1, p2, rH);
        mb.addBar4(mH, p2, p3, rH);
        mb.addBar4(mH, p3, p0, rH);
    }
}

inline void addRebarCageWall(MeshBuilder& mb, const Vec3& a, const Vec3& b, double yBase,
                             double thickness, double h, double barStep = 0.44) {
    const Vec3 d = b - a;
    const double len = length(d);
    if (len < 0.25) return;
    const Vec3 tang = d / len;
    const Vec3 norm{-tang.z, 0, tang.x};
    const double off = std::max(0.04, thickness * 0.5 - 0.04);
    const int n = std::max(2, static_cast<int>(std::round(len / barStep)) + 1);
    for (int i = 0; i < n; ++i) {
        const Vec3 base = lerp(a, b, static_cast<double>(i) / (n - 1));
        const double dh = (i % 2 == 0) ? 0.0 : -0.15;
        mb.addBar4("bldg_rebar_dark", {base.x + norm.x * off, yBase, base.z + norm.z * off},
                   {base.x + norm.x * off, yBase + h + dh, base.z + norm.z * off}, 0.014);
        mb.addBar4("bldg_rebar_dark", {base.x - norm.x * off, yBase, base.z - norm.z * off},
                   {base.x - norm.x * off, yBase + h - dh * 0.5, base.z - norm.z * off}, 0.014);
    }
    for (double y = yBase + 0.22; y <= yBase + h * 0.62; y += 0.48) {
        mb.addBar4("bldg_rebar_rust", {a.x + norm.x * off, y, a.z + norm.z * off},
                   {b.x + norm.x * off, y, b.z + norm.z * off}, 0.010);
        mb.addBar4("bldg_rebar_rust", {a.x - norm.x * off, y, a.z - norm.z * off},
                   {b.x - norm.x * off, y, b.z - norm.z * off}, 0.010);
    }
}

// ---------------------------------------------------------------------------
// 2. Telescopic Acrow Shoring Props & H20 Timber Formwork (Images 1–3)
// ---------------------------------------------------------------------------
inline void addAcrowProp(MeshBuilder& mb, double x, double yBot, double yTop, double z,
                         const std::string& sleeveMat, bool tripod = false) {
    const double h = yTop - yBot;
    if (h < 0.4) return;
    const double yMid = yBot + h * 0.54;
    // Outer painted lower sleeve + silver inner threaded extension tube + U-head fork
    mb.addBar4(sleeveMat, {x, yBot, z}, {x, yMid, z}, 0.032);
    mb.addBar4("bldg_scaffold_galv", {x, yMid, z}, {x, yTop - 0.06, z}, 0.022);
    mb.addBoxI(sleeveMat, 0.14, 0.05, 0.14, x, yTop - 0.025, z);
    if (tripod) {
        for (int k = 0; k < 3; ++k) {
            const double a = k * (kTwoPi / 3.0) + 0.3;
            mb.addBar4(sleeveMat, {x + std::cos(a) * 0.34, yBot, z + std::sin(a) * 0.34},
                       {x, yBot + 0.58, z}, 0.018);
        }
    }
}

inline void addShoringFloor(MeshBuilder& mb, double w, double d, double yBot, double yTop,
                            const std::string& propMat, bool dense = true) {
    const double hx = w * 0.5 - 0.45;
    const double hz = d * 0.5 - 0.45;
    const double step = dense ? 1.55 : 2.35;
    const int nx = std::max(2, static_cast<int>(std::round((hx * 2.0) / step)) + 1);
    const int nz = std::max(2, static_cast<int>(std::round((hz * 2.0) / step)) + 1);
    for (int ix = 0; ix < nx; ++ix) {
        const double x = lerp(-hx, hx, static_cast<double>(ix) / (nx - 1));
        for (int iz = 0; iz < nz; ++iz) {
            const bool edge = (ix == 0 || ix == nx - 1 || iz == 0 || iz == nz - 1);
            // Keep perimeter & alternating interior lines dense for authentic silhouette at modest tri count
            if (!edge && ((ix + iz) % 2 != 0)) continue;
            const double z = lerp(-hz, hz, static_cast<double>(iz) / (nz - 1));
            addAcrowProp(mb, x, yBot, yTop - 0.16, z, propMat, edge && ((ix + iz) % 2 == 0));
        }
    }
    // Primary H20 timber/aluminum formwork ledger beams running along X beneath the curing slab
    for (int iz = 0; iz < nz; ++iz) {
        const double z = lerp(-hz, hz, static_cast<double>(iz) / (nz - 1));
        mb.addBoxI("bldg_formwork_wood", w + 0.4, 0.14, 0.10, 0, yTop - 0.09, z);
    }
    // Perimeter plywood formwork edge skirt
    mb.addBoxI("bldg_formwork_wood", w + 0.25, 0.28, 0.05, 0, yTop + 0.08, d * 0.5 + 0.10);
    mb.addBoxI("bldg_formwork_wood", w + 0.25, 0.28, 0.05, 0, yTop + 0.08, -d * 0.5 - 0.10);
    mb.addBoxI("bldg_formwork_wood", 0.05, 0.28, d + 0.25, w * 0.5 + 0.10, yTop + 0.08, 0);
    mb.addBoxI("bldg_formwork_wood", 0.05, 0.28, d + 0.25, -w * 0.5 - 0.10, yTop + 0.08, 0);
}

// Perimeter guardrails + bright-orange safety debris netting (Image 1)
inline void addEdgeProtection(MeshBuilder& mb, double w, double d, double ySlab, bool orangeNet, bool loadingBay = false) {
    const double hx = w * 0.5 - 0.08;
    const double hz = d * 0.5 - 0.08;
    const double h = 1.12;
    auto railSide = [&](const Vec3& a, const Vec3& b) {
        const double len = length(b - a);
        const int posts = std::max(2, static_cast<int>(std::round(len / 2.2)) + 1);
        for (int i = 0; i < posts; ++i) {
            const Vec3 p = lerp(a, b, static_cast<double>(i) / (posts - 1));
            mb.addBar4("bldg_shore_orange", {p.x, ySlab, p.z}, {p.x, ySlab + h, p.z}, 0.022);
        }
        mb.addBar4("bldg_shore_orange", {a.x, ySlab + h, a.z}, {b.x, ySlab + h, b.z}, 0.022);
        mb.addBar4("bldg_shore_orange", {a.x, ySlab + h * 0.52, a.z}, {b.x, ySlab + h * 0.52, b.z}, 0.018);
        if (orangeNet) {
            mb.addQuad4("bldg_net_orange",
                        {a.x, ySlab + 0.04, a.z}, {b.x, ySlab + 0.04, b.z},
                        {b.x, ySlab + h * 0.96, b.z}, {a.x, ySlab + h * 0.96, a.z});
        }
    };
    railSide({-hx, 0, hz}, {hx, 0, hz});
    railSide({hx, 0, -hz}, {-hx, 0, -hz});
    railSide({hx, 0, hz}, {hx, 0, -hz});
    railSide({-hx, 0, -hz}, {-hx, 0, hz});

    // Optional projecting orange cantilever loading bay / skip platform (Image 1 right side!)
    if (loadingBay) {
        const double bx = hx * 0.35, bz = hz + 0.95;
        mb.addBoxI("bldg_shore_orange", 2.4, 0.14, 1.9, bx, ySlab + 0.02, bz);
        mb.addBoxI("bldg_shore_orange", 0.08, 1.25, 1.9, bx - 1.16, ySlab + 0.68, bz);
        mb.addBoxI("bldg_shore_orange", 0.08, 1.25, 1.9, bx + 1.16, ySlab + 0.68, bz);
        mb.addBar4("bldg_frame_dark", {bx - 1.16, ySlab + 0.02, bz + 0.88}, {bx - 1.16, ySlab + 2.4, hz - 0.8}, 0.026);
        mb.addBar4("bldg_frame_dark", {bx + 1.16, ySlab + 0.02, bz + 0.88}, {bx + 1.16, ySlab + 2.4, hz - 0.8}, 0.026);
    }
}

// ---------------------------------------------------------------------------
// 3. Modular Galvanized Facade Scaffolding w/ Terracotta-Red Toe-Boards (Img 5)
// ---------------------------------------------------------------------------
// Draws a multi-lift scaffold run along local +X from x0..x1 at z = 0..depth, y = yBase..yTop.
inline void addScaffoldRun(MeshBuilder& mb, double x0, double x1, double yBase, double yTop,
                           double depth = 1.05, double bayW = 2.45, double liftH = 2.15) {
    const double len = x1 - x0;
    const double totH = yTop - yBase;
    if (len < 1.0 || totH < 1.0) return;
    const int nb = std::max(1, static_cast<int>(std::round(len / bayW)));
    const int nl = std::max(1, static_cast<int>(std::round(totH / liftH)));
    const double dx = len / nb;
    const double dy = totH / nl;

    // Vertical standards (inner z=0, outer z=depth) + base jacks
    for (int i = 0; i <= nb; ++i) {
        const double x = x0 + i * dx;
        mb.addBar4("bldg_scaffold_galv", {x, yBase, 0.0}, {x, yTop + 1.15, 0.0}, 0.026);
        mb.addBar4("bldg_scaffold_galv", {x, yBase, depth}, {x, yTop + 1.15, depth}, 0.026);
        mb.addBoxI("bldg_formwork_wood", 0.22, 0.05, depth + 0.22, x, yBase + 0.025, depth * 0.5);
    }
    // Lifts: steel deck planks, transoms, twin guardrails, terracotta-red toe-boards, diagonal braces
    for (int l = 1; l <= nl; ++l) {
        const double y = yBase + l * dy;
        // Continuous horizontal ledgers & outer guardrails
        mb.addBar4("bldg_scaffold_galv", {x0, y, 0.0}, {x1, y, 0.0}, 0.022);
        mb.addBar4("bldg_scaffold_galv", {x0, y, depth}, {x1, y, depth}, 0.022);
        mb.addBar4("bldg_scaffold_galv", {x0, y + 1.02, depth}, {x1, y + 1.02, depth}, 0.022);
        mb.addBar4("bldg_scaffold_galv", {x0, y + 0.52, depth}, {x1, y + 0.52, depth}, 0.017);
        // Steel perforated deck plank
        mb.addBoxI("bldg_scaffold_galv", len - 0.06, 0.055, depth - 0.14, (x0 + x1) * 0.5, y - 0.01, depth * 0.5);
        // Iconic terracotta-red wooden toe-board (Image 5!)
        mb.addBoxI("bldg_toeboard_red", len - 0.04, 0.17, 0.032, (x0 + x1) * 0.5, y + 0.095, depth - 0.03);
        // Transoms & alternating X-facade diagonal sway braces
        for (int i = 0; i <= nb; ++i) {
            const double x = x0 + i * dx;
            mb.addBar4("bldg_scaffold_galv", {x, y, 0.0}, {x, y, depth}, 0.020);
            if (i < nb && ((i + l) % 2 == 0)) {
                mb.addBar4("bldg_scaffold_galv", {x, y - dy, depth}, {x + dx, y, depth}, 0.018);
            }
        }
        // Internal diagonal access ladder in bay 0
        if (nb >= 1) {
            const double lx0 = x0 + 0.45, lx1 = x0 + dx - 0.45;
            mb.addBar4("bldg_scaffold_galv", {lx0, y - dy, depth * 0.42}, {lx1, y, depth * 0.42}, 0.016);
            mb.addBar4("bldg_scaffold_galv", {lx0, y - dy, depth * 0.68}, {lx1, y, depth * 0.68}, 0.016);
        }
    }
    // Top lift end tie-bars
    for (int i : {0, nb}) {
        const double x = x0 + i * dx;
        mb.addBar4("bldg_scaffold_galv", {x, yTop + 1.02, 0.0}, {x, yTop + 1.02, depth}, 0.020);
    }
}

// ---------------------------------------------------------------------------
// 4. Square Lattice Mast Helper (shared by Tower Cranes, Hoists & Pump Booms)
// ---------------------------------------------------------------------------
inline void addSquareLatticeMast(MeshBuilder& mb, const std::string& mat,
                                 const Vec3& base, double h, double w, int bays,
                                 double rChord = 0.075, double rDiag = 0.036, bool xBrace = false) {
    const double hw = w * 0.5;
    const Vec3 off[4] = {{-hw, 0, -hw}, {hw, 0, -hw}, {hw, 0, hw}, {-hw, 0, hw}};
    for (int c = 0; c < 4; ++c) {
        mb.addBar4(mat, base + off[c], base + off[c] + Vec3{0, h, 0}, rChord, true);
    }
    const double dy = h / std::max(1, bays);
    for (int b = 0; b <= bays; ++b) {
        const double y = base.y + b * dy;
        for (int c = 0; c < 4; ++c) {
            const Vec3 p0{base.x + off[c].x, y, base.z + off[c].z};
            const Vec3 p1{base.x + off[(c + 1) % 4].x, y, base.z + off[(c + 1) % 4].z};
            mb.addBar4(mat, p0, p1, rDiag);
            if (b < bays) {
                const Vec3 q0 = p0 + Vec3{0, dy, 0};
                const Vec3 q1 = p1 + Vec3{0, dy, 0};
                if ((b + c) % 2 == 0) mb.addBar4(mat, p0, q1, rDiag * 0.9);
                else mb.addBar4(mat, p1, q0, rDiag * 0.9);
                if (xBrace) {
                    if ((b + c) % 2 == 0) mb.addBar4(mat, p1, q0, rDiag * 0.78);
                    else mb.addBar4(mat, p0, q1, rDiag * 0.78);
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// 5. Hammerhead Tower Crane (Red-Orange / Potain Yellow / Cobalt Blue, Img 1–5)
// ---------------------------------------------------------------------------
inline ExhibitNode buildTowerCrane(
    const std::string& idSuffix,
    const std::string& paintMat,
    const Vec3& basePos,
    double mastH,
    double jibLen,
    double counterLen,
    double initialYawRad = 0.4,
    const std::vector<Vec3>& buildingTieTargets = {}
) {
    ExhibitNode root{"Crane_" + idSuffix, basePos, {}, {}, {0, 0, 0, 1}};
    const double mw = 1.65;

    // Concrete cruciform ballast footing pad + steel anchor base
    root.mesh.addBoxI("bldg_concrete_dark", 5.2, 0.72, 1.85, 0, 0.36, 0);
    root.mesh.addBoxI("bldg_concrete_dark", 1.85, 0.72, 5.2, 0, 0.36, 0);
    for (int k = 0; k < 4; ++k) {
        const double a = k * kPi * 0.5;
        root.mesh.addBoxI("bldg_concrete_slab", 1.25, 0.92, 1.25, std::cos(a) * 1.95, 1.18, std::sin(a) * 1.95);
    }

    // Main square lattice tower mast
    const int bays = std::max(6, static_cast<int>(std::round(mastH / 2.1)));
    addSquareLatticeMast(root.mesh, paintMat, {0, 0.72, 0}, mastH - 0.72, mw, bays, 0.088, 0.040);

    // Hydraulic telescoping climbing cage collar + railed maintenance platform near top (Image 2!)
    const double cageY = mastH - 4.2;
    addSquareLatticeMast(root.mesh, paintMat, {0, cageY, 0}, 2.6, mw + 0.58, 2, 0.055, 0.028);
    root.mesh.addBoxI("bldg_scaffold_galv", mw + 1.45, 0.12, mw + 1.45, 0, cageY + 2.65, 0);
    root.mesh.addHandrailLoop("bldg_scaffold_galv", {
        {-(mw * 0.5 + 0.68), cageY + 2.71, -(mw * 0.5 + 0.68)},
        { (mw * 0.5 + 0.68), cageY + 2.71, -(mw * 0.5 + 0.68)},
        { (mw * 0.5 + 0.68), cageY + 2.71,  (mw * 0.5 + 0.68)},
        {-(mw * 0.5 + 0.68), cageY + 2.71,  (mw * 0.5 + 0.68)},
    }, 1.0, true, 0.08);

    // Tie-in collar frames + diagonal struts anchoring mast directly to adjacent building slabs (Image 4!)
    for (const auto& wt : buildingTieTargets) {
        const Vec3 lt = wt - basePos;
        const double ty = lt.y;
        const double ch = mw * 0.5 + 0.24;
        root.mesh.addBoxI("bldg_frame_dark", ch * 2.0, 0.28, ch * 2.0, 0, ty, 0);
        const Vec3 dir = normalize({lt.x, 0, lt.z});
        const Vec3 perp{-dir.z, 0, dir.x};
        root.mesh.addBar4("bldg_frame_dark", perp * ch + Vec3{0, ty, 0}, lt + perp * 1.45, 0.075, true);
        root.mesh.addBar4("bldg_frame_dark", -perp * ch + Vec3{0, ty, 0}, lt - perp * 1.45, 0.075, true);
        root.mesh.addBar4("bldg_frame_dark", Vec3{0, ty, 0}, lt, 0.068, true);
    }

    // --- SLEWING PIVOT (child at top of mast; smoothly slews in WebGL!) ---
    ExhibitNode slew{"CraneSlewPivot_" + idSuffix, {0, mastH, 0}, {}, {},
                     {0, std::sin(initialYawRad * 0.5), 0, std::cos(initialYawRad * 0.5)}};
    MeshBuilder& sm = slew.mesh;
    // Slewing bearing ring + turntable box
    sm.addBoxI("bldg_frame_dark", mw + 0.35, 0.58, mw + 0.35, 0, 0.29, 0);
    sm.addBoxI(paintMat, mw + 0.55, 0.85, mw + 0.55, 0, 0.98, 0);

    // Panoramic glazed operator cab slung beside the slewing turntable (Images 2 & 3!)
    const double cabX = 1.65, cabY = 0.05, cabZ = 0.65;
    sm.addBoxI(paintMat, 0.95, 0.35, 0.35, 1.05, 0.65, cabZ);
    sm.addBoxI("bldg_precast_white", 1.18, 0.22, 1.62, cabX, cabY + 0.92, cabZ);
    sm.addBoxI("bldg_frame_dark", 1.18, 0.26, 1.62, cabX, cabY - 0.82, cabZ);
    sm.addBoxI("bldg_precast_white", 1.18, 1.55, 0.18, cabX, cabY + 0.05, cabZ - 0.72);
    sm.addBoxI("bldg_glass_curtain", 1.10, 1.48, 1.40, cabX, cabY + 0.05, cabZ + 0.04);
    for (double sx : {-0.55, 0.55}) {
        sm.addBar4("bldg_frame_dark", {cabX + sx, cabY - 0.72, cabZ + 0.78}, {cabX + sx, cabY + 0.84, cabZ + 0.78}, 0.042);
        sm.addBar4("bldg_frame_dark", {cabX + sx, cabY - 0.72, cabZ - 0.62}, {cabX + sx, cabY + 0.84, cabZ - 0.62}, 0.042);
    }

    // A-frame cathead / apex tower rising above slewing turntable
    const double apexH = 6.2;
    const Vec3 aTop{0, 1.35 + apexH, 0};
    const double ah = mw * 0.52;
    const Vec3 aBot[4] = {{-ah, 1.35, -ah}, {ah, 1.35, -ah}, {ah, 1.35, ah}, {-ah, 1.35, ah}};
    for (int i = 0; i < 4; ++i) {
        sm.addBar4(paintMat, aBot[i], aTop + Vec3{aBot[i].x * 0.22, 0, aBot[i].z * 0.22}, 0.085, true);
        const Vec3 m0 = lerp(aBot[i], aTop, 0.5);
        const Vec3 m1 = lerp(aBot[(i + 1) % 4], aTop, 0.5);
        sm.addBar4(paintMat, m0, m1, 0.042);
        sm.addBar4(paintMat, aBot[i], m1, 0.036);
    }
    sm.addBoxI(paintMat, 0.72, 0.45, 0.95, 0, apexH + 1.48, 0);
    // Red aviation obstruction beacon on cathead peak
    sm.addBoxI("comms_beacon_emitter", 0.24, 0.34, 0.24, 0, apexH + 1.92, 0);

    // Triangular lattice horizontal jib extending along +Z
    const int jBays = std::max(8, static_cast<int>(std::round(jibLen / 2.2)));
    const double jdz = jibLen / jBays;
    const double jw = 1.28, jh = 1.55, jy = 0.85;
    for (double sx : {-jw * 0.5, jw * 0.5}) {
        sm.addBar4(paintMat, {sx, jy, 0.6}, {sx, jy, jibLen}, 0.072, true);
    }
    sm.addBar4(paintMat, {0, jy + jh, 0.6}, {0, jy + jh, jibLen}, 0.078, true);
    for (int b = 0; b <= jBays; ++b) {
        const double z = lerp(0.6, jibLen, static_cast<double>(b) / jBays);
        const Vec3 l{ -jw * 0.5, jy, z }, r{ jw * 0.5, jy, z }, t{ 0, jy + jh, z };
        sm.addBar4(paintMat, l, r, 0.036);
        sm.addBar4(paintMat, l, t, 0.036);
        sm.addBar4(paintMat, r, t, 0.036);
        if (b < jBays) {
            const double zn = z + jdz;
            const Vec3 ln{ -jw * 0.5, jy, zn }, rn{ jw * 0.5, jy, zn }, tn{ 0, jy + jh, zn };
            sm.addBar4(paintMat, l, rn, 0.028);
            if (b % 2 == 0) { sm.addBar4(paintMat, l, tn, 0.030); sm.addBar4(paintMat, r, tn, 0.030); }
            else            { sm.addBar4(paintMat, t, ln, 0.030); sm.addBar4(paintMat, t, rn, 0.030); }
        }
    }

    // Counter-jib extending along -Z + hoist winch drum + stacked precast concrete counterweight slabs
    const int cBays = std::max(4, static_cast<int>(std::round(counterLen / 2.1)));
    const double cw = 1.38;
    for (double sx : {-cw * 0.5, cw * 0.5}) {
        sm.addBar4(paintMat, {sx, jy, -0.6}, {sx, jy, -counterLen}, 0.088, true);
    }
    sm.addBoxI("bldg_scaffold_galv", cw - 0.1, 0.08, counterLen - 0.8, 0, jy + 0.04, -counterLen * 0.5);
    sm.addHandrailLoop("bldg_scaffold_galv", {
        {-cw * 0.5, jy + 0.08, -1.0}, {-cw * 0.5, jy + 0.08, -counterLen + 2.4}
    }, 0.92, false, 0.0);
    sm.addHandrailLoop("bldg_scaffold_galv", {
        { cw * 0.5, jy + 0.08, -1.0}, { cw * 0.5, jy + 0.08, -counterLen + 2.4}
    }, 0.92, false, 0.0);
    for (int b = 1; b <= cBays; ++b) {
        const double z = lerp(-0.6, -counterLen, static_cast<double>(b) / cBays);
        sm.addBar4(paintMat, {-cw * 0.5, jy, z}, {cw * 0.5, jy, z}, 0.042);
    }
    // Winch machinery house + 4 hanging precast counterweight blocks
    sm.addBoxI("bldg_hvac_grey", 1.15, 0.92, 1.45, 0, jy + 0.52, -counterLen * 0.48);
    for (int k = 0; k < 4; ++k) {
        const double kz = -counterLen + 0.52 + k * 0.46;
        sm.addBoxI("bldg_concrete_light", 1.78, 2.35, 0.36, 0, jy + 0.15, kz);
    }

    // Twin steel pendant tie-rods from cathead apex to jib & counter-jib
    sm.addBar4("bldg_frame_dark", aTop + Vec3{0, 0, 0.25}, {0, jy + jh, jibLen * 0.42}, 0.036);
    sm.addBar4("bldg_frame_dark", aTop + Vec3{0, 0, 0.25}, {0, jy + jh, jibLen * 0.80}, 0.034);
    for (double sx : {-cw * 0.42, cw * 0.42}) {
        sm.addBar4("bldg_frame_dark", aTop + Vec3{sx * 0.3, 0, -0.25}, {sx, jy + 0.25, -counterLen * 0.82}, 0.036);
    }

    // --- TROLLEY + HANGING HOOK BLOCK (child of slew; rolls & hook sways in WebGL!) ---
    ExhibitNode trolley{"CraneTrolleyPivot_" + idSuffix, {0, jy - 0.12, jibLen * 0.58}, {}, {}, {0, 0, 0, 1}};
    trolley.mesh.addBoxI("bldg_frame_dark", jw + 0.18, 0.34, 1.25, 0, 0, 0);
    const double dropL = std::min(12.5, mastH * 0.34);
    ExhibitNode hook{"CraneHookPivot_" + idSuffix, {0, -0.18, 0}, {}, {}, {0, 0, 0, 1}};
    hook.mesh.addBar4("bldg_frame_dark", {-0.18, 0, 0}, {-0.10, -dropL, 0}, 0.018);
    hook.mesh.addBar4("bldg_frame_dark", { 0.18, 0, 0}, { 0.10, -dropL, 0}, 0.018);
    // Sheave pulley block + hanging hook
    hook.mesh.addBoxI(paintMat, 0.48, 0.62, 0.28, 0, -dropL - 0.28, 0);
    hook.mesh.addBoxI("bldg_frame_dark", 0.14, 0.46, 0.12, 0, -dropL - 0.78, 0);
    hook.mesh.addBoxI("bldg_frame_dark", 0.32, 0.12, 0.12, 0.10, -dropL - 0.96, 0);
    trolley.children.push_back(std::move(hook));
    slew.children.push_back(std::move(trolley));
    root.children.push_back(std::move(slew));
    return root;
}

// ---------------------------------------------------------------------------
// 6. Red Articulated Concrete Placing Boom on Yellow Pedestal (Img 1, 2, 4)
// ---------------------------------------------------------------------------
inline void addConcretePlacingBoom(MeshBuilder& mb, const Vec3& base, double mastH, double yawRad) {
    mb.pushTRS(base, {0, yawRad, 0});
    addSquareLatticeMast(mb, "bldg_crane_yellow", {0, 0, 0}, mastH, 1.05, std::max(3, static_cast<int>(mastH / 1.4)), 0.058, 0.026);
    mb.addBoxI("bldg_crane_yellow", 1.55, 0.14, 1.55, 0, mastH, 0);
    mb.addHandrailLoop("bldg_scaffold_galv", {
        {-0.76, mastH + 0.07, -0.76}, {0.76, mastH + 0.07, -0.76},
        {0.76, mastH + 0.07, 0.76}, {-0.76, mastH + 0.07, 0.76}
    }, 0.88, true, 0.0);
    // Turret + counterweight box
    mb.addBoxI("bldg_crane_red", 0.95, 0.95, 1.25, 0, mastH + 0.62, 0);
    mb.addBar4("bldg_crane_red", {0, mastH + 0.75, -0.4}, {0, mastH + 0.75, -3.1}, 0.20, true);
    mb.addBoxI("bldg_concrete_light", 0.95, 1.15, 0.72, 0, mastH + 0.75, -3.25);
    // 3-stage folded red placing boom + hydraulic piston + drop hose
    const Vec3 j0{0, mastH + 1.05, 0.35};
    const Vec3 j1{0, mastH + 3.15, 5.2};
    const Vec3 j2{0, mastH + 1.15, 2.2};
    mb.addBar4("bldg_crane_red", j0, j1, 0.22, true);
    mb.addBar4("bldg_crane_red", j1, j2, 0.17, true);
    mb.addBar4("bldg_scaffold_galv", {0, mastH + 0.45, 0.65}, lerp(j0, j1, 0.45), 0.068);
    // Steel delivery pipeline running alongside boom + black rubber drop hose
    mb.addBar4("bldg_frame_dark", j0 + Vec3{0.26, 0, 0}, j1 + Vec3{0.26, 0, 0}, 0.065);
    mb.addBar4("bldg_frame_dark", j2, j2 + Vec3{0, -2.6, -0.35}, 0.068);
    mb.pop();
}

// ---------------------------------------------------------------------------
// 7. External Galvanized Construction Hoist (Alimak-style, Image 1)
// ---------------------------------------------------------------------------
inline void addExternalHoist(MeshBuilder& mb, const Vec3& base, double yawRad, double h, double carFrac = 0.38) {
    mb.pushTRS(base, {0, yawRad, 0});
    addSquareLatticeMast(mb, "bldg_scaffold_galv", {0, 0, 0}, h, 0.68, std::max(5, static_cast<int>(h / 1.4)), 0.042, 0.020, true);
    // Tie-back struts into building (-Z)
    for (double y = 4.2; y < h - 1.5; y += 5.4) {
        mb.addBar4("bldg_frame_dark", {-0.32, y, -0.32}, {-0.65, y, -1.35}, 0.032);
        mb.addBar4("bldg_frame_dark", { 0.32, y, -0.32}, { 0.65, y, -1.35}, 0.032);
    }
    // Hoist passenger/material cage car
    const double cy = clamp(carFrac, 0.08, 0.85) * h;
    mb.addBoxI("bldg_shore_orange", 1.55, 2.35, 1.35, 0, cy + 1.18, 0.98);
    mb.addBoxI("bldg_frame_dark", 1.62, 0.14, 1.42, 0, cy + 0.07, 0.98);
    mb.addBoxI("bldg_scaffold_galv", 1.62, 0.12, 1.42, 0, cy + 2.38, 0.98);
    mb.addBoxI("bldg_glass_curtain", 0.55, 0.95, 0.06, 0, cy + 1.45, 1.66);
    mb.pop();
}

// ---------------------------------------------------------------------------
// 8. Ground-Level Site Gear & Toppled Apocalypse Crane
// ---------------------------------------------------------------------------
inline void addSiteGearCluster(MeshBuilder& mb, const Vec3& pos, double yawRad = 0.0) {
    mb.pushTRS(pos, {0, yawRad, 0});
    // Stacked rebar bundle on timber dunnage
    for (double sx : {-1.4, 0.0, 1.4}) mb.addBoxI("bldg_formwork_wood", 0.16, 0.14, 0.72, sx, 0.07, 0);
    for (int r = 0; r < 4; ++r) {
        for (int c = 0; c < 3; ++c) {
            mb.addBar4("bldg_rebar_rust", {-2.4, 0.18 + c * 0.08, -0.22 + r * 0.14},
                       {2.4, 0.18 + c * 0.08, -0.22 + r * 0.14}, 0.026, true);
        }
    }
    // Open wooden formwork crate (Image 5!)
    mb.addBoxI("bldg_formwork_wood", 2.2, 0.85, 1.15, 0.2, 0.425, 1.85);
    mb.addBoxI("bldg_concrete_dark", 1.98, 0.72, 0.94, 0.2, 0.54, 1.85);
    // Blue steel construction dump skip
    mb.addBoxI("bldg_site_blue", 2.4, 1.05, 1.45, -2.9, 0.525, 1.75);
    mb.addBoxI("bldg_concrete_broken", 2.1, 0.55, 1.2, -2.9, 0.88, 1.75);
    mb.pop();
}

inline void addSitePortacabin(MeshBuilder& mb, const Vec3& pos, double yawRad = 0.0) {
    mb.pushTRS(pos, {0, yawRad, 0});
    mb.addBoxI("bldg_precast_shade", 5.8, 2.55, 2.45, 0, 1.38, 0);
    mb.addBoxI("bldg_site_blue", 5.92, 0.22, 2.58, 0, 2.68, 0);
    mb.addBoxI("bldg_frame_dark", 5.88, 0.16, 2.54, 0, 0.08, 0);
    mb.addBoxI("bldg_frame_dark", 0.92, 2.02, 0.08, -1.85, 1.18, 1.24);
    for (double wx : {0.1, 1.65}) {
        mb.addBoxI("bldg_frame_dark", 1.05, 0.95, 0.08, wx, 1.52, 1.24);
        mb.addBoxI("bldg_glass_curtain", 0.90, 0.80, 0.05, wx, 1.52, 1.26);
    }
    mb.pop();
}

inline void addToppledCrane(MeshBuilder& mb, const Vec3& base, double yawRad) {
    mb.pushTRS(base, {0, yawRad, 0});
    // Concrete ballast pad & snapped standing lower stump (7.2 m)
    mb.addBoxI("bldg_concrete_dark", 3.6, 0.55, 3.6, 0, 0.275, 0);
    addSquareLatticeMast(mb, "bldg_crane_yellow", {0, 0.4, 0}, 6.8, 1.55, 3, 0.085, 0.038);
    // Bent crumpled upper mast fallen diagonally DOWN into the rubble street (+Y pitched 116 deg forward!)
    mb.pushTRS({0, 7.0, 0.25}, {2.02, 0.14, -0.06});
    addSquareLatticeMast(mb, "bldg_crane_yellow", {0, 0, 0}, 14.2, 1.55, 6, 0.082, 0.036);
    // Mangled jib resting nearly flat across the intersection asphalt
    mb.pushTRS({0, 14.0, 0}, {-0.46, 0.72, 0.12});
    addSquareLatticeMast(mb, "bldg_crane_yellow", {0, 0, 0}, 10.5, 1.15, 5, 0.064, 0.030);
    mb.pop();
    mb.pop();
    // Fallen concrete counterweight slabs strewn next to the crash point
    mb.pushTRS({2.2, 0.48, 11.4}, {0.22, 0.68, 1.24});
    mb.addBoxI("bldg_concrete_light", 1.75, 2.1, 0.42, 0, 0, 0);
    mb.pop();
    mb.pushTRS({-0.8, 0.36, 12.8}, {-0.14, 1.42, 1.48});
    mb.addBoxI("bldg_concrete_light", 1.65, 2.0, 0.40, 0, 0, 0);
    mb.pop();
    mb.pop();
}

} // namespace frontier::bldg
