#pragma once
// Frontier C++20 Parametric Building Generator
// Builds realistic urban buildings with:
//   - Proper ground floors (recessed glazed storefronts/lobbies, double entry doors, canopies,
//     granite steps, bollards, rear loading roller doors, warm-lit 3D lobby interiors)
//   - Cast-in-place RC structural frame (subdivided fracture-ready slabs, square columns,
//     central elevator/stair shear-wall core, interior floor slabs & partition walls)
//   - All 12 reference architectural facades
//   - Rooftop mechanicals (parapets, elevator overrun, HVAC chillers, duct manifolds, optional
//     setback penthouse on Emerald Cantilever)
//   - STRICT REBAR RULE: zero rebar when Completed; protruding rebar starter cages on active
//     Construction tops; plastically bent rebar ONLY along fractured concrete cut faces!

#include "bldg_construction.hpp"
#include "bldg_facades.hpp"
#include "bldg_physics.hpp"

#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

namespace frontier::bldg {

enum class BuildingState : uint8_t {
    Completed = 0,
    Construction = 1,
    Fractured = 2,
};

struct BuildingSpec {
    std::string name = "Building";
    FacadeStyle facade = FacadeStyle::CurtainTerracotta;
    int baysX = 5;
    int baysZ = 4;
    double bayW = 3.2;
    double bayD = 3.2;
    int floors = 8;          // total stories including ground floor (y=0..groundH is floor 0)
    double groundH = 4.4;
    double floorH = 3.25;
    double slabT = 0.28;
    double colW = 0.56;
    BuildingState state = BuildingState::Completed;
    double progress = 0.72;  // for Construction: fraction of facade/floors completed
    bool hasScaffold = true;
    bool scaffoldAllSides = false;
    bool hasCrane = false;
    std::string craneColor = "bldg_crane_yellow";
    Vec3 craneOffset{10.5, 0, 5.5};
    double craneYaw = 0.55;
    bool hasPumpBoom = false;
    bool hasHoist = false;
    bool yellowProps = false; // orange by default (Img 1), yellow option (Img 3)
    bool detailed = true;     // false on secondary city buildings for lean GLB size
    bool includePlinth = true;
    bool hasSetbackPenthouse = false;
    bool hasRoofComms = false;
    bool hasCornerMural = false; // crisp 3D geometric tile mural (Img 12!)
    bool emitBlastSphereViz = true;
    size_t maxPhysicsShards = 320;
    Vec3 worldPos{0, 0, 0};
    double yawRad = 0.0;
    uint64_t seed = 42;
    std::vector<NoisyBlastSphere> blasts; // in building-local coords (or world if transformed externally)
};

struct BuiltBuilding {
    ExhibitNode root;
    FractureSimulation fractureSim;
    size_t rebarBars = 0;
    size_t cutCount = 0;
    size_t detachedCount = 0;
    double totalHeight = 0.0;
    double width = 0.0;
    double depth = 0.0;
};

// Crisp 3D geometric color-blocked wall mural (pure beveled boxes, ZERO textures — Img 12!)
inline void emitGeometricMural(BldgWriter& w, double mw, double mh, double cx, double cy, double cz) {
    static constexpr const char* kCols[] = {
        "bldg_mural_purple", "bldg_cyan_reveal", "bldg_mural_teal",
        "bldg_mural_coral", "bldg_precast_white", "bldg_blue_cobalt"
    };
    w.box("bldg_frame_dark", mw, mh, 0.14, cx, cy, cz);
    const int nx = 8, ny = 5;
    const double dx = (mw - 0.16) / nx;
    const double dy = (mh - 0.16) / ny;
    for (int ix = 0; ix < nx; ++ix) {
        for (int iy = 0; iy < ny; ++iy) {
            const uint64_t h = hash3(ix, iy, 1212, 991);
            const char* col = kCols[h % 6];
            const double depth = 0.03 + (h % 3) * 0.018;
            const double tx = cx - (mw - 0.16) * 0.5 + (ix + 0.5) * dx;
            const double ty = cy - (mh - 0.16) * 0.5 + (iy + 0.5) * dy;
            w.trim(col, dx * 0.88, dy * 0.88, depth, tx, ty, cz + 0.075 + depth * 0.5);
        }
    }
}

inline BuiltBuilding generateBuilding(const BuildingSpec& spec, bool recordKeyframes = true) {
    BuiltBuilding out;
    out.root.name = "Exhibit_" + spec.name;
    const double W = spec.baysX * spec.bayW;
    const double D = spec.baysZ * spec.bayD;
    out.width = W;
    out.depth = D;
    const double upperFloors = std::max(1, spec.floors - 1);
    const double topY = spec.groundH + upperFloors * spec.floorH;
    out.totalHeight = topY + (spec.hasSetbackPenthouse ? spec.floorH * 1.15 : 2.6);

    const bool isConst = (spec.state == BuildingState::Construction);
    const bool isFrac = (spec.state == BuildingState::Fractured && !spec.blasts.empty());

    // Construction phasing thresholds (floor index 0 = ground, 1..floors-1 = upper)
    const int builtFloors = isConst
        ? std::max(3, static_cast<int>(std::round(spec.floors * clamp(spec.progress, 0.40, 0.96))))
        : spec.floors;
    const int cladTopFloor = isConst ? std::max(0, builtFloors - 4) : (spec.floors - 1);
    const int infillTopFloor = isConst ? std::max(cladTopFloor, builtFloors - 3) : (spec.floors - 1);

    ExhibitNode statNode{"Static", {}, {}, {}, {0, 0, 0, 1}};
    std::vector<SolidBlock> solids;
    BldgWriter w;
    if (isFrac) {
        w.solids = &solids;
        w.fractureDetails = spec.detailed;
    } else {
        w.direct = &statNode.mesh;
        w.fractureDetails = spec.detailed;
    }

    auto floorY = [&](int f) -> double {
        return (f == 0) ? 0.0 : (spec.groundH + (f - 1) * spec.floorH);
    };

    // 1. Optional raised sidewalk plinth + curb around standalone building
    if (spec.includePlinth) {
        const double pw = W + (spec.hasCrane ? 15.5 : 6.4), pd = D + (spec.hasCrane ? 13.5 : 6.4);
        statNode.mesh.addBoxI("bldg_sidewalk", pw, 0.22, pd, 0, -0.11, 0);
        statNode.mesh.addBoxI("bldg_curb", pw + 0.36, 0.20, pd + 0.36, 0, -0.12, 0);
        // Perimeter architectural bollards along front sidewalk (+Z), leaving a clear gap in front of entry door
        if (!isConst) {
            const int nb = std::max(4, spec.baysX + 1);
            const double entryX = -W * 0.5 + (spec.baysX / 2 + 0.5) * spec.bayW;
            for (int i = 0; i < nb; ++i) {
                const double bx = lerp(-W * 0.45, W * 0.45, static_cast<double>(i) / (nb - 1));
                if (std::abs(bx - entryX) < spec.bayW * 0.62) continue;
                statNode.mesh.addBoxI("bldg_frame_dark", 0.14, 0.78, 0.14, bx, 0.39, D * 0.5 + 2.35);
                if (spec.detailed && !isFrac) {
                    statNode.mesh.addBoxI("bldg_light_warm", 0.12, 0.08, 0.12, bx, 0.68, D * 0.5 + 2.35);
                }
            }
        }
    }

    // 2. Cast-in-place RC Structural Frame (subdivided bay-by-bay when fracturing for exact cuts!)
    const int slabSubX = isFrac ? std::max(2, spec.baysX) : 1;
    const int slabSubZ = isFrac ? std::max(2, spec.baysZ) : 1;
    for (int f = 0; f <= builtFloors; ++f) {
        const double y = floorY(f);
        const double t = (f == 0) ? 0.36 : spec.slabT;
        const double cy = (f == 0) ? (t * 0.5) : (y - t * 0.5);
        const std::string smat = (f == 0) ? "bldg_interior_floor" : (isConst && f >= builtFloors - 1 ? "bldg_concrete_raw" : "bldg_concrete_slab");
        const double dx = W / slabSubX;
        const double dz = D / slabSubZ;
        for (int ix = 0; ix < slabSubX; ++ix) {
            for (int iz = 0; iz < slabSubZ; ++iz) {
                const double sx = -W * 0.5 + (ix + 0.5) * dx;
                const double sz = -D * 0.5 + (iz + 0.5) * dz;
                w.box(smat, dx + 0.01, t, dz + 0.01, sx, cy, sz, true, isFrac, RebarAxis::SlabXZ);
            }
        }
    }

    // RC Columns on perimeter & interior structural grid
    const int colStepX = 1;
    const int colStepZ = 1;
    const int cSegY = isFrac ? 2 : 1;
    for (int f = 0; f < builtFloors; ++f) {
        const double y0 = floorY(f);
        const double fh = (f == 0) ? spec.groundH : spec.floorH;
        const double cw = (f == 0) ? (spec.colW * 1.18) : spec.colW;
        for (int ix = 0; ix <= spec.baysX; ix += colStepX) {
            const double x = -W * 0.5 + ix * spec.bayW;
            const double cx = clamp(x, -W * 0.5 + cw * 0.52, W * 0.5 - cw * 0.52);
            for (int iz = 0; iz <= spec.baysZ; iz += colStepZ) {
                const bool perim = (ix == 0 || ix == spec.baysX || iz == 0 || iz == spec.baysZ);
                if (!perim && ((ix % 2 != 0) || (iz % 2 != 0))) continue;
                const double z = -D * 0.5 + iz * spec.bayD;
                const double cz = clamp(z, -D * 0.5 + cw * 0.52, D * 0.5 - cw * 0.52);
                const std::string cmat = perim && !isConst && f == 0 ? podiumMaterialFor(spec.facade) : "bldg_concrete_raw";
                for (int sy = 0; sy < cSegY; ++sy) {
                    const double sh = fh / cSegY;
                    w.box(cmat, cw, sh, cw, cx, y0 + (sy + 0.5) * sh, cz, true, isFrac, RebarAxis::Y, false, "bldg_concrete_broken", "", 4);
                }
            }
        }
    }

    // Central RC Elevator / Stair Shear-Wall Core (visible inside open construction floors & blown-out apocalypse ruins!)
    const double coreW = clamp(W * 0.28, 2.8, 5.6);
    const double coreD = clamp(D * 0.28, 2.4, 4.8);
    const double coreT = 0.34;
    const int coreFloors = isConst ? builtFloors : spec.floors;
    for (int f = 0; f < coreFloors; ++f) {
        const double y0 = floorY(f);
        const double fh = (f == 0) ? spec.groundH : spec.floorH;
        const double cy = y0 + fh * 0.5;
        // Back (-Z) and side (+X/-X) shear walls; front (+Z) has elevator/stair door opening
        w.box("bldg_concrete_dark", coreW, fh, coreT, 0, cy, -coreD * 0.5, true, isFrac, RebarAxis::X, false, "bldg_concrete_broken", "", 4);
        w.box("bldg_concrete_dark", coreT, fh, coreD, -coreW * 0.5, cy, 0, true, isFrac, RebarAxis::Z, false, "bldg_concrete_broken", "", 4);
        w.box("bldg_concrete_dark", coreT, fh, coreD,  coreW * 0.5, cy, 0, true, isFrac, RebarAxis::Z, false, "bldg_concrete_broken", "", 4);
        const double doorW = coreW * 0.38;
        const double sw = (coreW - doorW) * 0.5;
        w.box("bldg_concrete_dark", sw, fh, coreT, -coreW * 0.5 + sw * 0.5, cy, coreD * 0.5, true, isFrac, RebarAxis::X);
        w.box("bldg_concrete_dark", sw, fh, coreT,  coreW * 0.5 - sw * 0.5, cy, coreD * 0.5, true, isFrac, RebarAxis::X);
        // Subtle interior warm ceiling light strip + partition wall on completed/fractured upper floors
        if (f <= cladTopFloor && spec.detailed && !isConst) {
            if (f == 0) {
                // Proper warm-lit lobby interior ceiling strip + reception desk!
                w.trim("bldg_light_warm", W * 0.62, 0.08, 0.36, 0, spec.groundH - spec.slabT - 0.05, D * 0.5 - 1.35);
                w.trim("bldg_light_warm", W * 0.42, 0.08, 0.28, 0, spec.groundH - spec.slabT - 0.05, 0.4);
                w.box("bldg_walnut_louver", clamp(W * 0.26, 2.2, 4.4), 1.08, 0.78, 0, 0.88, coreD * 0.5 + 1.45);
                w.box("bldg_interior_wall", coreW * 0.68, 2.1, 0.14, 0, 1.45, coreD * 0.5 + 0.22);
            } else if (!isFrac && ((f + static_cast<int>(spec.seed)) % 2 == 0)) {
                w.trim("bldg_light_warm", W * 0.38, 0.06, 0.22, ((f % 3) - 1) * W * 0.14, y0 + fh - spec.slabT - 0.04, D * 0.5 - 1.65);
            }
        }
    }

    // 3. Proper Ground Floor Envelope (when completed, fractured, or cladTopFloor >= 0 & progress > 0.55)
    const bool buildGroundEnvelope = !isConst || (spec.progress >= 0.56);
    if (buildGroundEnvelope) {
        const char* podMat = podiumMaterialFor(spec.facade);
        const double gh = spec.groundH;
        const double fasciaH = (spec.facade == FacadeStyle::OrigamiWhite) ? 0.92 : 0.72;
        const double openH = gh - fasciaH - 0.36;
        const double openY = 0.36 + openH * 0.5;
        // Ground-floor podium header fascia band around all 4 faces
        w.box(podMat, W + 0.34, fasciaH, 0.42, 0, gh - fasciaH * 0.5, D * 0.5 + 0.06);
        w.box(podMat, W + 0.34, fasciaH, 0.42, 0, gh - fasciaH * 0.5, -D * 0.5 - 0.06);
        w.box(podMat, 0.42, fasciaH, D + 0.34, W * 0.5 + 0.06, gh - fasciaH * 0.5, 0);
        w.box(podMat, 0.42, fasciaH, D + 0.34, -W * 0.5 - 0.06, gh - fasciaH * 0.5, 0);

        // Front (+Z) transparent glazed retail/storefront bays + grand double-door lobby entrance!
        const int entryBay = spec.baysX / 2;
        for (int b = 0; b < spec.baysX; ++b) {
            const double bx = -W * 0.5 + (b + 0.5) * spec.bayW;
            const double ww = spec.bayW - spec.colW * 1.15;
            // Optional 3D geometric colorful mural wall on right storefront bay (Img 12!)
            if (spec.hasCornerMural && b == spec.baysX - 1 && !isFrac) {
                emitGeometricMural(w, ww + 0.25, openH + 0.15, bx, openY, D * 0.5 - 0.04);
                continue;
            }
            if (b == entryBay) {
                // Recessed transparent double-door glazed lobby + slim steel pull handles + cantilevered canopy!
                emitWindowUnit(w, bx, openY, D * 0.5 - 0.42, ww, openH, "bldg_glass_lobby", false, true);
                w.trim("bldg_frame_dark", 0.08, openH * 0.72, 0.12, bx - 0.55, 0.36 + openH * 0.36, D * 0.5 - 0.36);
                w.trim("bldg_frame_dark", 0.08, openH * 0.72, 0.12, bx + 0.55, 0.36 + openH * 0.36, D * 0.5 - 0.36);
                w.trim("bldg_frame_alu", 0.035, 0.78, 0.08, bx - 0.10, 1.38, D * 0.5 - 0.28);
                w.trim("bldg_frame_alu", 0.035, 0.78, 0.08, bx + 0.10, 1.38, D * 0.5 - 0.28);
                // Flat cantilevered dark-steel entrance canopy awning + warm recessed soffit glow strip
                w.box("bldg_frame_dark", spec.bayW * 1.18, 0.16, 1.55, bx, gh - fasciaH - 0.04, D * 0.5 + 0.78);
                if (spec.detailed) w.trim("bldg_light_warm", spec.bayW * 0.88, 0.04, 0.18, bx, gh - fasciaH - 0.13, D * 0.5 + 0.65);
                // Low granite entry threshold step flush against the recessed lobby
                w.box("bldg_curb", spec.bayW * 1.12, 0.12, 0.86, bx, 0.06, D * 0.5 + 0.06);
            } else {
                // Transparent glazed retail storefront with bronze/dark transom + low kickplate
                const double kickH = 0.28;
                w.box("bldg_frame_dark", ww, kickH, 0.22, bx, 0.36 + kickH * 0.5, D * 0.5 - 0.16);
                emitWindowUnit(w, bx, 0.36 + kickH + (openH - kickH) * 0.5, D * 0.5 - 0.18, ww, openH - kickH, "bldg_glass_lobby", true, true);
                if (spec.facade == FacadeStyle::LimestoneBronze) {
                    w.box("bldg_bronze_anodized", ww, 0.52, 0.24, bx, gh - fasciaH - 0.26, D * 0.5 - 0.08);
                }
            }
        }
        // Rear (-Z) ground floor: solid podium wall + recessed corrugated service/loading roller door
        for (int b = 0; b < spec.baysX; ++b) {
            const double bx = -W * 0.5 + (b + 0.5) * spec.bayW;
            const double ww = spec.bayW - spec.colW * 1.15;
            if (b == spec.baysX / 2) {
                w.box("bldg_hvac_grey", ww * 0.92, openH * 0.88, 0.16, bx, 0.36 + openH * 0.44, -D * 0.5 + 0.12);
                w.box("bldg_frame_dark", ww, 0.14, 0.26, bx, 0.36 + openH * 0.90, -D * 0.5 + 0.08);
            } else {
                w.box(podMat, ww, openH, 0.24, bx, openY, -D * 0.5 + 0.06);
            }
        }
        // Left/Right (+X/-X) ground floor: alternating retail storefronts and solid podium service bays
        for (double sx : {-1.0, 1.0}) {
            w.pushTRS({sx * W * 0.5, 0, 0}, {0, sx > 0 ? kPi * 0.5 : -kPi * 0.5, 0});
            for (int b = 0; b < spec.baysZ; ++b) {
                const double bz = -D * 0.5 + (b + 0.5) * spec.bayD;
                const double ww = spec.bayD - spec.colW * 1.15;
                if (b == 0 || b == spec.baysZ - 1) {
                    emitWindowUnit(w, bz, openY, -0.18, ww, openH, "bldg_glass_lobby", false, true);
                } else {
                    w.box(podMat, ww, openH, 0.24, bz, openY, -0.06);
                }
            }
            w.pop();
        }
    }

    // 4. Upper-Floor Facade Envelopes (all 4 faces)
    auto emitWallSide = [&](const Vec3& pos, double yaw, int nb, double bw, int f) {
        w.pushTRS(pos, {0, yaw, 0});
        for (int b = 0; b < nb; ++b) {
            const double bx = -(nb * bw) * 0.5 + (b + 0.5) * bw;
            if (f <= cladTopFloor) {
                w.pushT(bx, floorY(f), 0);
                emitFacadeBay(w, spec.facade, b, nb, f, spec.floors, bw, spec.floorH, spec.slabT, spec.detailed, spec.seed);
                w.pop();
            } else if (isConst && f <= infillTopFloor) {
                // Exposed terracotta/CMU brick infill wall with empty rough window opening (Img 5!)
                const double y0 = floorY(f);
                const double fh = spec.floorH - spec.slabT;
                const double ww = bw * 0.52;
                const double sw = (bw - ww) * 0.5;
                w.box("bldg_brick_infill", sw, fh, 0.20, bx - bw * 0.5 + sw * 0.5, y0 + fh * 0.5, -0.02);
                w.box("bldg_brick_infill", sw, fh, 0.20, bx + bw * 0.5 - sw * 0.5, y0 + fh * 0.5, -0.02);
                w.box("bldg_brick_infill", ww, 0.72, 0.20, bx, y0 + 0.36, -0.02);
            }
        }
        w.pop();
    };
    for (int f = 1; f < builtFloors; ++f) {
        emitWallSide({0, 0,  D * 0.5}, 0.0,        spec.baysX, spec.bayW, f);
        emitWallSide({0, 0, -D * 0.5}, kPi,        spec.baysX, spec.bayW, f);
        emitWallSide({ W * 0.5, 0, 0},  kPi * 0.5, spec.baysZ, spec.bayD, f);
        emitWallSide({-W * 0.5, 0, 0}, -kPi * 0.5, spec.baysZ, spec.bayD, f);
    }

    // 5. Rooftop Mechanicals (Completed & Fractured only!)
    if (!isConst) {
        const double ry = floorY(spec.floors);
        const double parH = 0.96, parT = 0.28;
        const char* pMat = podiumMaterialFor(spec.facade);
        w.box(pMat, W + 0.24, parH, parT, 0, ry + parH * 0.5, D * 0.5 - parT * 0.3);
        w.box(pMat, W + 0.24, parH, parT, 0, ry + parH * 0.5, -D * 0.5 + parT * 0.3);
        w.box(pMat, parT, parH, D + 0.24, W * 0.5 - parT * 0.3, ry + parH * 0.5, 0);
        w.box(pMat, parT, parH, D + 0.24, -W * 0.5 + parT * 0.3, ry + parH * 0.5, 0);
        w.box("bldg_roof_membrane", W - 0.5, 0.06, D - 0.5, 0, ry + 0.03, 0);
        // Optional recessed dark-stone setback penthouse w/ vertical louver fins (Img 13!)
        if (spec.hasSetbackPenthouse) {
            const double phW = W * 0.56, phD = D * 0.54, phH = spec.floorH * 1.05;
            w.box("bldg_penthouse_stone", phW, phH, phD, -W * 0.10, ry + phH * 0.5, -D * 0.08, true, isFrac, RebarAxis::Y);
            emitWindowUnit(w, -W * 0.10, ry + phH * 0.52, -D * 0.08 + phD * 0.5 + 0.02, phW * 0.72, phH * 0.68, "bldg_glass_warm", true, true);
            if (!isFrac && spec.detailed) {
                for (int i = 0; i < 10; ++i) {
                    const double lx = -W * 0.10 - phW * 0.46 + i * (phW * 0.92 / 9.0);
                    w.trim("bldg_frame_dark", 0.08, 0.95, 0.18, lx, ry + 0.48, D * 0.5 - 0.85);
                }
            }
        } else {
            // Elevator overrun & stair bulkhead
            w.box("bldg_concrete_light", coreW + 0.2, 2.35, coreD + 0.2, 0, ry + 1.18, 0, true, isFrac, RebarAxis::Y);
            w.box("bldg_frame_dark", coreW + 0.36, 0.14, coreD + 0.36, 0, ry + 2.40, 0);
        }
        // Twin rooftop HVAC chiller units + galvanized duct run
        if (!isFrac || spec.detailed) {
            const double hx = W * 0.26, hz = -D * 0.22;
            w.box("bldg_hvac_grey", 2.1, 1.15, 1.35, hx, ry + 0.58, hz);
            w.box("bldg_hvac_grey", 1.8, 0.95, 1.15, hx, ry + 0.48, hz + 1.85);
            w.trim("bldg_frame_dark", 1.9, 0.72, 0.06, hx, ry + 0.62, hz + 0.69);
            w.box("bldg_scaffold_galv", 0.48, 0.42, D * 0.44, hx - 1.35, ry + 0.36, 0);
        }
        // Optional compact rooftop cellular antenna mast (ties in v15 comms!)
        if (spec.hasRoofComms && !isFrac) {
            const double mx = -W * 0.34, mz = -D * 0.30;
            statNode.mesh.addBar4("bldg_scaffold_galv", {mx, ry, mz}, {mx, ry + 4.8, mz}, 0.065, true);
            for (int k = 0; k < 3; ++k) {
                const double a = k * (kTwoPi / 3.0);
                statNode.mesh.pushTRS({mx + std::cos(a) * 0.32, ry + 4.1, mz + std::sin(a) * 0.32}, {0, -a + kPi * 0.5, 0});
                statNode.mesh.addBoxI("comms_radome_white", 0.24, 1.35, 0.10, 0, 0, 0);
                statNode.mesh.pop();
            }
            statNode.mesh.addBoxI("comms_beacon_emitter", 0.14, 0.18, 0.14, mx, ry + 4.95, mz);
        }
    }

    // 6. Construction Elements (ONLY when BuildingState::Construction!)
    if (isConst) {
        const std::string propMat = spec.yellowProps ? "bldg_crane_yellow" : "bldg_shore_orange";
        // Dense telescopic Acrow shoring props & H20 timber formwork on the top 2 curing stories (Img 1–3!)
        for (int f = std::max(1, builtFloors - 2); f < builtFloors; ++f) {
            addShoringFloor(statNode.mesh, W, D, floorY(f), floorY(f + 1) - spec.slabT, propMat, f == builtFloors - 1);
        }
        // Perimeter guardrails + orange safety debris netting on unfinished/open mid-upper stories (Img 1!)
        for (int f = std::max(1, cladTopFloor + 1); f <= builtFloors; ++f) {
            const bool net = (f < builtFloors - 1) || (f == builtFloors - 2);
            const bool bay = (f == builtFloors - 2) || (f == std::max(2, cladTopFloor + 2));
            addEdgeProtection(statNode.mesh, W, D, floorY(f), net, bay);
        }
        // Tan weather tarp draped along one upper slab edge (Img 1 left!)
        if (builtFloors >= 4) {
            const double ty = floorY(builtFloors - 1);
            statNode.mesh.addBoxI("bldg_tarp_tan", spec.bayW * 1.15, 1.18, 0.05, -W * 0.5 + spec.bayW * 0.58, ty - 0.55, D * 0.5 + 0.06);
        }

        // PROTRUDING REBAR STARTER CAGES atop every unfinished top column & central shear-wall core!
        const double topSlabY = floorY(builtFloors);
        for (int ix = 0; ix <= spec.baysX; ++ix) {
            const double x = clamp(-W * 0.5 + ix * spec.bayW, -W * 0.5 + spec.colW * 0.52, W * 0.5 - spec.colW * 0.52);
            for (int iz = 0; iz <= spec.baysZ; ++iz) {
                const bool perim = (ix == 0 || ix == spec.baysX || iz == 0 || iz == spec.baysZ);
                if (!perim && ((ix % 2 != 0) || (iz % 2 != 0))) continue;
                const double z = clamp(-D * 0.5 + iz * spec.bayD, -D * 0.5 + spec.colW * 0.52, D * 0.5 - spec.colW * 0.52);
                addRebarCageColumn(statNode.mesh, x, topSlabY, z, spec.colW, spec.colW, 2.55, 3, 3, 0.52);
                out.rebarBars += 8;
            }
        }
        addRebarCageWall(statNode.mesh, {-coreW * 0.5, 0, -coreD * 0.5}, {coreW * 0.5, 0, -coreD * 0.5}, topSlabY, coreT, 2.85, 0.48);
        addRebarCageWall(statNode.mesh, {-coreW * 0.5, 0, -coreD * 0.5}, {-coreW * 0.5, 0, coreD * 0.5}, topSlabY, coreT, 2.85, 0.48);
        addRebarCageWall(statNode.mesh, { coreW * 0.5, 0, -coreD * 0.5}, { coreW * 0.5, 0, coreD * 0.5}, topSlabY, coreT, 2.85, 0.48);
        // Blue site hopper & stacked timber on active pouring slab top
        statNode.mesh.addBoxI("bldg_site_blue", 1.35, 1.05, 1.05, -W * 0.18, topSlabY + 0.52, D * 0.24);
        statNode.mesh.addBoxI("bldg_formwork_wood", 2.2, 0.45, 0.95, W * 0.22, topSlabY + 0.22, D * 0.22);

        // Modular galvanized facade scaffolding with terracotta-red toe-boards (Img 5!)
        if (spec.hasScaffold) {
            const double scTop = floorY(std::max(2, std::min(builtFloors, infillTopFloor + 1)));
            statNode.mesh.pushTRS({0, 0, D * 0.5 + 0.28}, {0, 0, 0});
            addScaffoldRun(statNode.mesh, -W * 0.5, spec.scaffoldAllSides ? W * 0.5 : W * 0.12, 0, scTop, 1.05, 2.55, 2.25);
            statNode.mesh.pop();
            statNode.mesh.pushTRS({-W * 0.5 - 0.28, 0, 0}, {0, -kPi * 0.5, 0});
            addScaffoldRun(statNode.mesh, -D * 0.5, spec.scaffoldAllSides ? D * 0.5 : D * 0.35, 0, scTop, 1.05, 2.55, 2.25);
            statNode.mesh.pop();
            if (spec.scaffoldAllSides) {
                statNode.mesh.pushTRS({0, 0, -D * 0.5 - 0.28}, {0, kPi, 0});
                addScaffoldRun(statNode.mesh, -W * 0.5, W * 0.5, 0, scTop, 1.05, 2.55, 2.25);
                statNode.mesh.pop();
                statNode.mesh.pushTRS({W * 0.5 + 0.28, 0, 0}, {0, kPi * 0.5, 0});
                addScaffoldRun(statNode.mesh, -D * 0.5, D * 0.5, 0, scTop, 1.05, 2.55, 2.25);
                statNode.mesh.pop();
            }
        }
        // External Alimak construction hoist on right-front facade
        if (spec.hasHoist) {
            addExternalHoist(statNode.mesh, {W * 0.32, 0, D * 0.5 + 0.72}, 0.0, topSlabY + 1.8, 0.34);
        }
        // Red articulated concrete placing boom on top pouring slab
        if (spec.hasPumpBoom) {
            addConcretePlacingBoom(statNode.mesh, {0, topSlabY, -coreD * 0.15}, 4.8, 0.62);
        }
        // Tower crane with building tie-in collar struts!
        if (spec.hasCrane) {
            const double mastH = topSlabY + 12.5;
            std::vector<Vec3> ties;
            for (int f = 3; f <= builtFloors - 1; f += 3) {
                ties.push_back({clamp(spec.craneOffset.x, -W * 0.5, W * 0.5),
                                floorY(f),
                                clamp(spec.craneOffset.z, -D * 0.5, D * 0.5)});
            }
            out.root.children.push_back(buildTowerCrane(
                spec.name, spec.craneColor, spec.craneOffset, mastH,
                std::max(19.0, W * 1.15), 9.2, spec.craneYaw, ties
            ));
        }
        if (spec.includePlinth) {
            addSiteGearCluster(statNode.mesh, {-W * 0.22, 0, D * 0.5 + 1.9}, 0.15);
        }
    }

    // 7. Exact Noisy-UV-Sphere Boolean + Voronoi Fracture + Rigid-Body Collapse Physics!
    if (isFrac) {
        FractureResult fr = booleanSplitAndFracture(
            solids, spec.blasts, spec.seed, 0.0, spec.maxPhysicsShards, spec.emitBlastSphereViz
        );
        out.rebarBars = fr.rebarBars;
        out.cutCount = fr.cutCount;
        out.detachedCount = fr.detachedCount;

        // Also scatter subtle scorch disc on the ground beneath each blast projection
        for (const auto& b : spec.blasts) {
            statNode.mesh.addCylinder("bldg_asphalt_scorch", b.radius * 0.68, b.radius * 0.74, 0.02, 14, b.center.x, 0.01, b.center.z);
        }

        ExhibitNode surv{"SurvivingBuilding", {}, std::move(fr.surviving), {}, {0, 0, 0, 1}};
        ExhibitNode rebar{"ExposedRebar", {}, std::move(fr.exposedRebar), {}, {0, 0, 0, 1}};
        ExhibitNode viz{"BlastSphereViz", {}, std::move(fr.blastSphereViz), {}, {0, 0, 0, 1}};

        out.fractureSim = simulateDebrisPhysics(fr.shards, fr.colliderAABBs, 0.0, spec.seed, recordKeyframes);
        ExhibitNode settled{"SettledDebris", {}, {}, {}, {0, 0, 0, 1}};
        out.fractureSim.bakeSettled(settled.mesh);
        out.fractureSim.bakeRubbleTalus(settled.mesh, 0.0, spec.seed);

        out.root.children.push_back(std::move(surv));
        if (!rebar.mesh.empty()) out.root.children.push_back(std::move(rebar));
        if (!settled.mesh.empty()) out.root.children.push_back(std::move(settled));
        if (!viz.mesh.empty()) out.root.children.push_back(std::move(viz));
    }

    if (!statNode.mesh.empty()) {
        out.root.children.insert(out.root.children.begin(), std::move(statNode));
    }
    return out;
}

} // namespace frontier::bldg
