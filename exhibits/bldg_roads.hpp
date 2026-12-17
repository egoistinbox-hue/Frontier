#pragma once
// ============================================================================
// Frontier Building Engine v17 — Spline-Based Procedural Road & Street System
//
// Features:
//  - 2D Catmull-Rom / cubic Bezier road splines with automatic curve-curve
//    intersection detection and N-way hub clustering (2, 3, 4, 5, 6+ curves
//    meeting at a single point form one unified N-way junction).
//  - Automatic per-arm curb-edge trimming & quadratic Bezier fillet curb returns
//    supporting sharp acute (25°-90°) crisscrossing roads without self-overlap.
//  - Continuous heightFn(x, z) incline/hill/mountain conformity (Flat,
//    GentleSlope, SteepRidge) with crowned asphalt, concrete cutaway diorama
//    skirt, retaining walls, and building lot foundation-depth solver.
//  - Segmented alternating granite curbstones, concrete gutter pans, running-bond
//    tiled sidewalk paving (auto-culled at overlapping corridors/junctions),
//    dropped-curb ADA ramps with raised yellow tactile dome strips.
//  - Parallel & 45-degree angled parking bays (including blue accessible stalls,
//    wheel stops, crisp stall dividers & protective curb bulb-outs).
//  - Recessed cast-iron stormwater drain grates w/ curb-inlet hoods, circular
//    bolted utility manholes, and flush sidewalk handhole hatches.
//  - Real 3D multi-layered potholes (jagged cracked asphalt rim, recessed gravel
//    sub-base, loose aggregate chunks, optional physical wet puddle water)
//    emitted into toggleable `Potholes_Light` and `Potholes_Extra` nodes.
//  - Crisp road markings (dashed white, double yellow, zebra crosswalks, stop
//    bars, lane arrows, yield triangles) and strictly upright city props
//    (curved LED streetlamps, mast-arm traffic signals, fire hydrants, benches,
//    bins, bike racks, utility cabinets, postboxes, STOP/street/speed signs,
//    parking pay-station, glass bus shelter, tree pits w/ grates, cones).
//  - Toggleable `RoadSplineViz` overlay displaying spline curves & hub beacons.
// ============================================================================

#include "comms_mesh.hpp"
#include "bldg_materials.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <functional>
#include <limits>
#include <string>
#include <vector>

namespace frontier::bldg {

struct Vec2 {
    double x = 0.0;
    double z = 0.0;
};

inline Vec2 operator+(const Vec2& a, const Vec2& b) { return {a.x + b.x, a.z + b.z}; }
inline Vec2 operator-(const Vec2& a, const Vec2& b) { return {a.x - b.x, a.z - b.z}; }
inline Vec2 operator*(const Vec2& a, double s) { return {a.x * s, a.z * s}; }
inline Vec2 operator/(const Vec2& a, double s) { return {a.x / s, a.z / s}; }
inline double dot2(const Vec2& a, const Vec2& b) { return a.x * b.x + a.z * b.z; }
inline double cross2(const Vec2& a, const Vec2& b) { return a.x * b.z - a.z * b.x; }
inline double len2Sq(const Vec2& a) { return a.x * a.x + a.z * a.z; }
inline double len2(const Vec2& a) { return std::sqrt(len2Sq(a)); }
inline Vec2 norm2(const Vec2& a) {
    const double l = len2(a);
    return (l > 1e-9) ? Vec2{a.x / l, a.z / l} : Vec2{1.0, 0.0};
}
inline Vec2 rightPerp(const Vec2& t) { return {-t.z, t.x}; } // right of +t in XZ when +Y is up
inline Vec2 lerp2(const Vec2& a, const Vec2& b, double u) { return {a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u}; }

// Emit a quad strictly guaranteed to face upward (+Y > 0) — prevents inverted faces on arbitrary angles/slopes!
inline void addQuad4Up(MeshBuilder& mb, const std::string& mat,
                       const Vec3& a, const Vec3& b, const Vec3& c, const Vec3& d) {
    const Vec3 ab{b.x - a.x, b.y - a.y, b.z - a.z};
    const Vec3 ac{c.x - a.x, c.y - a.y, c.z - a.z};
    const double ny = ab.z * ac.x - ab.x * ac.z;
    if (ny >= 0.0) mb.addQuad4(mat, a, b, c, d);
    else           mb.addQuad4(mat, a, d, c, b);
}

// Emit an oriented extruded curb/block prism with top sloping smoothly across endpoints (a0->a1) and side width (inner->outer)
inline void addOrientedPrism(MeshBuilder& mb, const std::string& mat,
                             const Vec3& in0, const Vec3& out0,
                             const Vec3& out1, const Vec3& in1,
                             double yBot0, double yBot1) {
    // Choose ordering matching addHexI: (x0,z0),(x1,z0),(x1,z1),(x0,z1) so top normal points +Y
    const Vec3 e1{out0.x - in0.x, 0, out0.z - in0.z};
    const Vec3 e2{in1.x - in0.x, 0, in1.z - in0.z};
    const double ny = e1.z * e2.x - e1.x * e2.z;
    Vec3 t0 = in0, t1 = out0, t2 = out1, t3 = in1;
    Vec3 b0{t0.x, yBot0, t0.z}, b1{t1.x, yBot0, t1.z}, b2{t2.x, yBot1, t2.z}, b3{t3.x, yBot1, t3.z};
    if (ny > 0.0) {
        std::swap(t1, t3);
        std::swap(b1, b3);
    }
    mb.addHexI(mat, b0, b1, b2, b3, t0, t1, t2, t3);
}

// ---------------------------------------------------------------------------
// Terrain Height Profile Functions (Flat / GentleSlope / SteepRidge)
// ---------------------------------------------------------------------------
enum class TerrainProfile : uint8_t {
    Flat = 0,
    GentleSlope = 1,
    SteepRidge = 2,
};

using HeightFn = std::function<double(double, double)>;

inline HeightFn makeTerrainHeightFn(TerrainProfile profile, double halfExtent = 30.0) {
    switch (profile) {
        case TerrainProfile::Flat:
            return [](double, double) { return 0.0; };
        case TerrainProfile::GentleSlope:
            // Smooth ~12% incline rising toward -Z (plus subtle rolling cross-contour)
            return [halfExtent](double x, double z) {
                const double u = clamp((-z + halfExtent * 0.65) / (halfExtent * 1.45), 0.0, 1.25);
                const double ramp = u * u * (3.0 - 2.0 * std::min(1.0, u)) * 5.2 + std::max(0.0, u - 1.0) * 1.6;
                const double roll = 0.55 * std::sin(x * 0.095) * std::cos(z * 0.065);
                return ramp + roll;
            };
        case TerrainProfile::SteepRidge:
            // Dramatic ~18% hillside + gentle rounded saddle climbing from SE (+X,+Z) up to NW (-X,-Z)
            return [](double x, double z) {
                const double diag = (-0.68 * z - 0.52 * x + 20.0) * 0.145;
                const double ridge = 1.65 * std::exp(-((x + 12.0) * (x + 12.0) + (z + 12.0) * (z + 12.0)) / 360.0);
                const double swell = 0.45 * std::sin(x * 0.11 + 0.5) * std::sin(z * 0.09);
                return std::max(0.0, diag + ridge + swell);
            };
    }
    return [](double, double) { return 0.0; };
}

struct LotElevation {
    double minY = 0.0;
    double maxY = 0.0;
    double centerY = 0.0;
    double avgY = 0.0;
};

inline LotElevation sampleLotElevation(const HeightFn& hfn, double cx, double cz, double hw, double hd) {
    LotElevation e;
    e.centerY = hfn(cx, cz);
    e.minY = 1e9;
    e.maxY = -1e9;
    double sum = 0.0;
    int cnt = 0;
    for (int ix = -1; ix <= 1; ++ix) {
        for (int iz = -1; iz <= 1; ++iz) {
            const double y = hfn(cx + ix * hw, cz + iz * hd);
            e.minY = std::min(e.minY, y);
            e.maxY = std::max(e.maxY, y);
            sum += y;
            ++cnt;
        }
    }
    e.avgY = sum / std::max(1, cnt);
    return e;
}

// ---------------------------------------------------------------------------
// Strictly Upright City Street Props (seated at y = terrain/sidewalk top)
// ---------------------------------------------------------------------------
inline void addStreetLampCurved(MeshBuilder& mb, double x, double y, double z, double yaw, double h = 6.4, double armL = 1.85) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    // Cast-iron fluted base plinth extending slightly below y so hill slopes never show a gap
    mb.addCylinder("bldg_cast_iron", 0.24, 0.20, 0.42, 8, 0, -0.02, 0);
    mb.addCylinder("bldg_cast_iron", 0.16, 0.12, 0.72, 8, 0, 0.52, 0);
    mb.addCylinder("bldg_frame_dark", 0.095, 0.062, h - 0.85, 8, 0, 0.88 + (h - 0.85) * 0.5, 0);
    // Graceful 3-segment swept gooseneck cantilever arm reaching toward +Z (over roadway)
    const Vec3 p0{0, h - 0.15, 0.0};
    const Vec3 p1{0, h + 0.34, armL * 0.36};
    const Vec3 p2{0, h + 0.48, armL * 0.76};
    const Vec3 p3{0, h + 0.42, armL};
    mb.addBar4("bldg_frame_dark", p0, p1, 0.044, true);
    mb.addBar4("bldg_frame_dark", p1, p2, 0.038, true);
    mb.addBar4("bldg_frame_dark", p2, p3, 0.034, true);
    // Sculpted modern LED cobra-head luminaire + glowing warm underside lens
    mb.addBoxI("bldg_frame_dark", 0.34, 0.12, 0.66, 0, h + 0.42, armL + 0.18);
    mb.addBoxI("bldg_light_warm", 0.26, 0.04, 0.48, 0, h + 0.35, armL + 0.18);
    mb.pop();
}

inline void addTrafficSignalMast(MeshBuilder& mb, double x, double y, double z, double yaw, double armL = 4.2, int activeAspect = 2) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    const double poleH = 5.45;
    mb.addCylinder("bldg_cast_iron", 0.26, 0.22, 0.48, 8, 0, 0.02, 0);
    mb.addCylinder("bldg_frame_dark", 0.125, 0.088, poleH, 8, 0, 0.26 + poleH * 0.5, 0);
    // Tapered horizontal cantilever mast arm reaching over +Z lane
    mb.addBar4("bldg_frame_dark", {0, poleH - 0.22, 0}, {0, poleH + 0.14, armL}, 0.072, true);
    // Helper for a 3-aspect vertical traffic signal head (red / amber / green + visors) facing -X (oncoming)
    auto addHead = [&](double hx, double hy, double hz, double headYaw) {
        mb.pushTRS({hx, hy, hz}, {0, headYaw, 0});
        mb.addBoxI("bldg_cast_iron", 0.32, 0.92, 0.28, 0, 0, 0);
        mb.addBoxI("bldg_road_yellow", 0.36, 0.96, 0.04, 0, 0, 0.13); // crisp high-vis backplate border
        const char* mats[3] = {
            activeAspect == 0 ? "bldg_signal_red" : "bldg_interior_dark",
            activeAspect == 1 ? "bldg_signal_amber" : "bldg_interior_dark",
            activeAspect == 2 ? "bldg_signal_green" : "bldg_interior_dark",
        };
        for (int k = 0; k < 3; ++k) {
            const double ly = 0.27 - k * 0.27;
            mb.addBoxI(mats[k], 0.18, 0.18, 0.06, 0, ly, -0.14);
            mb.addBoxI("bldg_frame_dark", 0.22, 0.04, 0.16, 0, ly + 0.10, -0.19); // sun visor hood
        }
        mb.pop();
    };
    addHead(0.0, poleH - 0.42, armL * 0.54, kPi * 0.5);
    addHead(0.0, poleH - 0.34, armL * 0.92, kPi * 0.5);
    addHead(0.24, 3.05, 0.0, kPi * 0.5); // lower near-side head
    // Pedestrian crosswalk signal box + yellow push-button module
    mb.addBoxI("bldg_frame_dark", 0.26, 0.30, 0.20, 0, 2.55, 0.18);
    mb.addBoxI("bldg_light_cool", 0.16, 0.16, 0.03, 0, 2.55, 0.29);
    mb.addBoxI("bldg_road_yellow", 0.10, 0.18, 0.06, 0, 1.15, 0.14);
    mb.pop();
}

inline void addFireHydrant(MeshBuilder& mb, double x, double y, double z, double yaw = 0.0) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addCylinder("bldg_cast_iron", 0.18, 0.16, 0.24, 8, 0, -0.02, 0);
    mb.addCylinder("bldg_hydrant_red", 0.135, 0.135, 0.52, 8, 0, 0.34, 0);
    mb.addCylinder("bldg_hydrant_red", 0.175, 0.155, 0.08, 8, 0, 0.62, 0);
    mb.addCylinder("bldg_hydrant_red", 0.125, 0.055, 0.12, 8, 0, 0.72, 0);
    mb.addCylinder("bldg_brass_warm", 0.048, 0.048, 0.06, 6, 0, 0.80, 0); // top pentagon operating nut
    // Twin side hose discharge nozzles + front pumper steamer nozzle
    mb.pushTRS({0, 0.44, 0}, {0, 0, kPi * 0.5});
    mb.addCylinder("bldg_hydrant_red", 0.055, 0.055, 0.38, 6, 0, 0, 0);
    mb.addCylinder("bldg_brass_warm", 0.062, 0.062, 0.04, 6, 0,  0.19, 0);
    mb.addCylinder("bldg_brass_warm", 0.062, 0.062, 0.04, 6, 0, -0.19, 0);
    mb.pop();
    mb.pushTRS({0, 0.42, 0.12}, {kPi * 0.5, 0, 0});
    mb.addCylinder("bldg_brass_warm", 0.068, 0.068, 0.10, 6, 0, 0, 0);
    mb.pop();
    mb.pop();
}

inline void addParkBench(MeshBuilder& mb, double x, double y, double z, double yaw) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    for (double sx : {-0.68, 0.68}) {
        mb.addBoxI("bldg_cast_iron", 0.08, 0.62, 0.46, sx, 0.14, 0.0);
        mb.addBoxI("bldg_cast_iron", 0.07, 0.52, 0.07, sx, 0.64, -0.22);
        mb.addBoxI("bldg_cast_iron", 0.07, 0.22, 0.42, sx, 0.54, 0.0); // armrest
    }
    for (int i = 0; i < 4; ++i) {
        mb.addBoxI("bldg_timber_warm", 1.58, 0.045, 0.085, 0, 0.44, -0.15 + i * 0.105);
    }
    for (int i = 0; i < 3; ++i) {
        mb.addBoxI("bldg_timber_warm", 1.58, 0.085, 0.042, 0, 0.58 + i * 0.11, -0.22 - i * 0.02);
    }
    mb.pop();
}

inline void addTrashBin(MeshBuilder& mb, double x, double y, double z, double yaw = 0.0) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addCylinder("bldg_cast_iron", 0.24, 0.22, 0.18, 8, 0, -0.02, 0);
    mb.addCylinder("bldg_frame_dark", 0.22, 0.23, 0.72, 8, 0, 0.42, 0);
    mb.addCylinder("bldg_sign_green", 0.235, 0.235, 0.08, 8, 0, 0.68, 0);
    mb.addCylinder("bldg_cast_iron", 0.25, 0.18, 0.14, 8, 0, 0.85, 0);
    mb.pop();
}

inline void addStreetBikeRack(MeshBuilder& mb, double x, double y, double z, double yaw, int hoops = 3) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addBoxI("bldg_cast_iron", hoops * 0.58 + 0.22, 0.10, 0.68, 0, -0.02, 0);
    for (int i = 0; i < hoops; ++i) {
        const double hx = -(hoops - 1) * 0.29 + i * 0.58;
        mb.addBar4("bldg_scaffold_galv", {hx, 0.0, -0.24}, {hx, 0.74, -0.24}, 0.022, true);
        mb.addBar4("bldg_scaffold_galv", {hx, 0.0,  0.24}, {hx, 0.74,  0.24}, 0.022, true);
        mb.addBar4("bldg_scaffold_galv", {hx, 0.74, -0.24}, {hx, 0.74,  0.24}, 0.022, true);
    }
    mb.pop();
}

inline void addUtilityCabinet(MeshBuilder& mb, double x, double y, double z, double yaw) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addBoxI("bldg_concrete_dark", 1.12, 0.36, 0.62, 0, -0.02, 0);
    mb.addBoxI("bldg_hvac_grey", 0.96, 1.32, 0.48, 0, 0.82, 0);
    mb.addBoxI("bldg_frame_dark", 1.00, 0.06, 0.52, 0, 1.50, 0);
    mb.addBoxI("bldg_frame_dark", 0.03, 1.18, 0.03, 0, 0.82, 0.25);
    mb.addBoxI("bldg_road_yellow", 0.14, 0.14, 0.02, 0.24, 1.12, 0.25); // high-voltage badge
    mb.pop();
}

inline void addParkingPayStation(MeshBuilder& mb, double x, double y, double z, double yaw) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addBoxI("bldg_cast_iron", 0.44, 0.26, 0.38, 0, -0.02, 0);
    mb.addBoxI("bldg_frame_dark", 0.36, 1.52, 0.28, 0, 0.86, 0);
    mb.addBoxI("bldg_parking_blue", 0.38, 0.24, 0.30, 0, 1.54, 0);
    mb.addBoxI("bldg_light_cool", 0.20, 0.16, 0.03, 0, 1.18, 0.15);
    mb.addBoxI("bldg_frame_dark", 0.34, 0.05, 0.34, 0, 1.72, 0); // solar cap
    mb.pop();
}

inline void addStreetSignPost(MeshBuilder& mb, double x, double y, double z, double yaw, int kind) {
    // kind: 0 = STOP sign + dual green street-name blades, 1 = speed limit white sign, 2 = blue parking "P" sign
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addCylinder("bldg_cast_iron", 0.10, 0.08, 0.22, 6, 0, -0.04, 0);
    mb.addCylinder("bldg_scaffold_galv", 0.035, 0.035, 2.95, 6, 0, 1.48, 0);
    if (kind == 0) {
        mb.pushTRS({0, 2.28, 0.05}, {kPi * 0.5, 0, 0});
        mb.addCylinder("bldg_hydrant_red", 0.34, 0.34, 0.03, 8, 0, 0, 0);
        mb.pop();
        mb.addBoxI("bldg_precast_white", 0.42, 0.08, 0.04, 0, 2.28, 0.07);
        // Crossed green street-name blades on top
        mb.addBoxI("bldg_sign_green", 0.78, 0.17, 0.03, 0, 2.86, 0);
        mb.addBoxI("bldg_sign_green", 0.03, 0.17, 0.78, 0, 3.04, 0);
    } else if (kind == 1) {
        mb.addBoxI("bldg_precast_white", 0.48, 0.62, 0.03, 0, 2.38, 0.05);
        mb.addBoxI("bldg_frame_dark", 0.40, 0.05, 0.04, 0, 2.58, 0.06);
        mb.addBoxI("bldg_frame_dark", 0.24, 0.22, 0.04, 0, 2.28, 0.06);
    } else {
        mb.addBoxI("bldg_parking_blue", 0.46, 0.56, 0.03, 0, 2.36, 0.05);
        mb.addBoxI("bldg_precast_white", 0.22, 0.30, 0.04, 0, 2.38, 0.06);
    }
    mb.pop();
}

inline void addBusShelter(MeshBuilder& mb, double x, double y, double z, double yaw) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    const double w = 3.2, d = 1.25, h = 2.48;
    // Sub-plinth extending down for sloped sidewalks
    mb.addBoxI("bldg_curb_light", w + 0.36, 0.36, d + 0.36, 0, -0.14, 0);
    for (double sx : {-w * 0.5, 0.0, w * 0.5}) {
        mb.addBoxI("bldg_frame_dark", 0.09, h, 0.09, sx, h * 0.5, -d * 0.5);
    }
    mb.addBoxI("bldg_frame_dark", 0.09, h, 0.09, -w * 0.5, h * 0.5, d * 0.5);
    // Slim cantilevered dark-steel roof w/ glass skylight & glowing strip
    mb.addBoxI("bldg_frame_dark", w + 0.45, 0.14, d + 0.55, 0, h, 0.08);
    mb.addBoxI("bldg_glass_balustrade", w + 0.20, 0.04, d + 0.25, 0, h + 0.08, 0.08);
    mb.addBoxI("bldg_light_warm", w * 0.65, 0.03, 0.14, 0, h - 0.08, 0.05);
    // Rear glass panels & backlit city ad/map lightbox on left side
    mb.addBoxI("bldg_glass_balustrade", w * 0.96, h - 0.32, 0.04, 0, h * 0.5 + 0.08, -d * 0.5);
    mb.addBoxI("bldg_frame_dark", 0.20, h - 0.24, d * 0.92, -w * 0.5, h * 0.5 + 0.06, 0);
    mb.addBoxI("bldg_light_cool", 0.22, h * 0.62, d * 0.66, -w * 0.5, h * 0.52, 0);
    // Warm timber interior bench
    mb.addBoxI("bldg_timber_warm", 1.85, 0.06, 0.42, 0.35, 0.46, -0.22);
    mb.addBoxI("bldg_cast_iron", 0.08, 0.44, 0.38, -0.35, 0.22, -0.22);
    mb.addBoxI("bldg_cast_iron", 0.08, 0.44, 0.38,  1.05, 0.22, -0.22);
    mb.pop();
}

inline void addStreetTreePit(MeshBuilder& mb, double x, double y, double z, double scale, uint64_t seed) {
    mb.pushTranslate(x, y, z);
    // Cast-iron perimeter frame + slotted grate + dark soil bed
    mb.addBoxI("bldg_cast_iron", 1.48, 0.18, 1.48, 0, -0.07, 0);
    mb.addBoxI("bldg_soil_dark", 1.24, 0.19, 1.24, 0, -0.065, 0);
    for (int i = -2; i <= 2; ++i) {
        if (i == 0) continue;
        mb.addBoxI("bldg_cast_iron", 1.32, 0.03, 0.06, 0, 0.03, i * 0.26);
        mb.addBoxI("bldg_cast_iron", 0.06, 0.03, 1.32, i * 0.26, 0.03, 0);
    }
    const double th = 2.6 * scale;
    mb.addCylinder("bldg_trunk_bark", 0.16 * scale, 0.10 * scale, th, 7, 0, th * 0.5, 0);
    const char* fMat = (seed % 4 == 0) ? "bldg_foliage_autumn" : "bldg_foliage_green";
    const double cr = 1.25 * scale;
    mb.pushTranslate(0, th + cr * 0.65, 0);
    mb.addGeodesicDome(fMat, cr, 1);
    mb.pop();
    mb.pushTranslate(cr * 0.52, th + cr * 0.42, cr * 0.28);
    mb.addGeodesicDome(fMat, cr * 0.72, 1);
    mb.pop();
    mb.pushTranslate(-cr * 0.48, th + cr * 0.50, -cr * 0.30);
    mb.addGeodesicDome(fMat, cr * 0.76, 1);
    mb.pop();
    mb.pop();
}

inline void addTrafficCone(MeshBuilder& mb, double x, double y, double z) {
    mb.addBoxI("bldg_frame_dark", 0.34, 0.05, 0.34, x, y + 0.025, z);
    mb.addCylinder("bldg_shore_orange", 0.13, 0.035, 0.58, 7, x, y + 0.33, z);
    mb.addCylinder("bldg_precast_white", 0.088, 0.072, 0.10, 7, x, y + 0.38, z);
}

inline void addDrainGrate(MeshBuilder& mb, double x, double y, double z, double yaw, bool curbInlet = true) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addBoxI("bldg_asphalt_patch", 0.78, 0.03, 0.48, 0, 0.005, 0);
    mb.addBoxI("bldg_cast_iron", 0.70, 0.036, 0.40, 0, 0.010, 0);
    for (int i = -2; i <= 2; ++i) {
        mb.addBoxI("bldg_concrete_charred", 0.044, 0.042, 0.32, i * 0.115, 0.014, 0);
    }
    if (curbInlet) {
        // Curb-face recessed dark stormwater throat + cast-iron hood lintel right beside the grate (+Z side)
        mb.addBoxI("bldg_concrete_charred", 0.72, 0.12, 0.08, 0, 0.07, 0.24);
        mb.addBoxI("bldg_cast_iron", 0.80, 0.05, 0.14, 0, 0.15, 0.25);
    }
    mb.pop();
}

inline void addManholeCover(MeshBuilder& mb, double x, double y, double z, double r = 0.46) {
    mb.addCylinder("bldg_asphalt_patch", r + 0.10, r + 0.10, 0.024, 8, x, y + 0.006, z);
    mb.addCylinder("bldg_cast_iron", r, r, 0.032, 8, x, y + 0.011, z);
    mb.addCylinder("bldg_frame_dark", r * 0.78, r * 0.78, 0.036, 8, x, y + 0.013, z);
    // Crisp cast-iron cross ribs
    mb.addBoxI("bldg_cast_iron", r * 1.12, 0.040, 0.055, x, y + 0.015, z);
    mb.addBoxI("bldg_cast_iron", 0.055, 0.040, r * 1.12, x, y + 0.015, z);
}

inline void addSidewalkHandhole(MeshBuilder& mb, double x, double y, double z, double yaw) {
    mb.pushTRS({x, y, z}, {0, yaw, 0});
    mb.addBoxI("bldg_cast_iron", 0.68, 0.03, 0.46, 0, 0.012, 0);
    mb.addBoxI("bldg_frame_dark", 0.58, 0.034, 0.36, 0, 0.015, 0);
    mb.addBoxI("bldg_cast_iron", 0.04, 0.038, 0.36, 0, 0.017, 0);
    mb.pop();
}

// ---------------------------------------------------------------------------
// Genuine 3D Multi-Layered Pothole (cracked halo, jagged rim, gravel, wet puddle)
// ---------------------------------------------------------------------------
inline void addPothole3D(MeshBuilder& mb, double cx, double cz, double rx, double rz,
                         double yaw, bool wet, const HeightFn& hfn, uint64_t seed) {
    const int N = 8;
    const double cy = std::cos(yaw), sy = std::sin(yaw);
    auto toWorld = [&](double lx, double lz, double dy) -> Vec3 {
        const double wx = cx + lx * cy - lz * sy;
        const double wz = cz + lx * sy + lz * cy;
        return {wx, hfn(wx, wz) + dy, wz};
    };
    std::array<double, N> wob{};
    for (int i = 0; i < N; ++i) {
        wob[i] = 0.72 + (static_cast<double>(hash3(i, 19, 3, seed) % 100) / 100.0) * 0.46;
    }
    const Vec3 centerGravel = toWorld(0, 0, 0.016);
    const Vec3 centerWet    = toWorld(0, 0, 0.025);
    for (int i = 0; i < N; ++i) {
        const int j = (i + 1) % N;
        const double a0 = kTwoPi * (static_cast<double>(i) / N);
        const double a1 = kTwoPi * (static_cast<double>(j) / N);
        const double c0 = std::cos(a0), s0 = std::sin(a0);
        const double c1 = std::cos(a1), s1 = std::sin(a1);
        const double r0 = wob[i], r1 = wob[j];
        // 1. Weathered cracked asphalt outer halo (flush)
        const Vec3 h0 = toWorld(c0 * rx * r0 * 1.38, s0 * rz * r0 * 1.38, 0.018);
        const Vec3 h1 = toWorld(c1 * rx * r1 * 1.38, s1 * rz * r1 * 1.38, 0.018);
        // 2. Jagged raised/broken asphalt lip edge (gives crisp real 3D recessed rim shadow!)
        const Vec3 e0 = toWorld(c0 * rx * r0 * 1.00, s0 * rz * r0 * 1.00, 0.044);
        const Vec3 e1 = toWorld(c1 * rx * r1 * 1.00, s1 * rz * r1 * 1.00, 0.044);
        // 3. Inner broken fracture wall sloping down into crater trough
        const Vec3 t0 = toWorld(c0 * rx * r0 * 0.78, s0 * rz * r0 * 0.78, 0.017);
        const Vec3 t1 = toWorld(c1 * rx * r1 * 0.78, s1 * rz * r1 * 0.78, 0.017);
        addQuad4Up(mb, "bldg_asphalt_patch", h0, h1, e1, e0);
        addQuad4Up(mb, "bldg_concrete_charred", e0, e1, t1, t0);
        // 4. Coarse exposed gravel sub-base floor
        addQuad4Up(mb, "bldg_gravel_sub", t0, t1, centerGravel, centerGravel);
        if (wet) {
            const Vec3 w0 = toWorld(c0 * rx * r0 * 0.74, s0 * rz * r0 * 0.74, 0.028);
            const Vec3 w1 = toWorld(c1 * rx * r1 * 0.74, s1 * rz * r1 * 0.74, 0.028);
            addQuad4Up(mb, "bldg_puddle_wet", w0, w1, centerWet, centerWet);
        }
    }
    // 5. Loose broken asphalt/gravel chunk pebbles scattered near rim & basin
    for (int k = 0; k < 6; ++k) {
        const double ang = static_cast<double>(hash3(k, 7, 13, seed) % 360) * kPi / 180.0;
        const double dist = (k < 4 ? 0.42 : 0.92) + (static_cast<double>(hash3(k, 23, 5, seed) % 40) / 100.0);
        const Vec3 p = toWorld(std::cos(ang) * rx * dist, std::sin(ang) * rz * dist, k < 4 ? 0.028 : 0.048);
        const double ps = 0.065 + (k % 3) * 0.028;
        mb.addBoxI(k % 2 == 0 ? "bldg_gravel_sub" : "bldg_concrete_charred", ps, ps * 0.55, ps * 0.85, p.x, p.y, p.z);
    }
}

// ---------------------------------------------------------------------------
// Dropped-Curb ADA Paving Ramp w/ Flared Side Wings & Yellow Tactile Dome Strip
// ---------------------------------------------------------------------------
inline void addCurbRampADA(MeshBuilder& mb, const Vec2& curbCenter, const Vec2& outToRoad,
                           const HeightFn& hfn, double width = 1.65, double depth = 1.05,
                           double roadYOff = 0.008, double walkYOff = 0.145) {
    const Vec2 dir = norm2(outToRoad);
    const Vec2 tan = {-dir.z, dir.x};
    const double hw = width * 0.5;
    const double flare = 0.36;
    auto pt = [&](const Vec2& p, double dy) -> Vec3 { return {p.x, hfn(p.x, p.z) + dy, p.z}; };

    const Vec2 fL = curbCenter - tan * hw;
    const Vec2 fR = curbCenter + tan * hw;
    const Vec2 bL = fL - dir * depth;
    const Vec2 bR = fR - dir * depth;
    const Vec2 wL = fL - tan * flare;
    const Vec2 wR = fR + tan * flare;
    // Main sloped concrete ramp plane
    addQuad4Up(mb, "bldg_concrete_light", pt(bL, walkYOff), pt(bR, walkYOff), pt(fR, roadYOff), pt(fL, roadYOff));
    // Left & right sloped triangular curb flare cheeks
    addQuad4Up(mb, "bldg_curb_dark", pt(bL, walkYOff), pt(fL, roadYOff), pt(wL, walkYOff), pt(wL, walkYOff));
    addQuad4Up(mb, "bldg_curb_dark", pt(bR, walkYOff), pt(wR, walkYOff), pt(fR, roadYOff), pt(fR, roadYOff));
    // Safety-yellow tactile warning dome strip near bottom of ramp (0.10..0.52 m back from curb lip)
    const double d0 = 0.08, d1 = 0.48;
    const double y0 = lerp(roadYOff, walkYOff, d0 / depth) + 0.014;
    const double y1 = lerp(roadYOff, walkYOff, d1 / depth) + 0.014;
    const Vec2 t0L = curbCenter - tan * (hw - 0.06) - dir * d0;
    const Vec2 t0R = curbCenter + tan * (hw - 0.06) - dir * d0;
    const Vec2 t1L = curbCenter - tan * (hw - 0.06) - dir * d1;
    const Vec2 t1R = curbCenter + tan * (hw - 0.06) - dir * d1;
    addQuad4Up(mb, "bldg_tactile_yellow", pt(t1L, y1), pt(t1R, y1), pt(t0R, y0), pt(t0L, y0));
    // Crisp tactile truncated-dome ribs (1 row x 4 raised strips — clean & low-poly)
    const double dr = lerp(d0 + 0.12, d1 - 0.12, 0.5);
    const double yr = lerp(y0, y1, 0.5) + 0.008;
    for (int c = 0; c < 4; ++c) {
        const double u = lerp(-hw + 0.22, hw - 0.22, static_cast<double>(c) / 3.0);
        const Vec2 bp = curbCenter + tan * u - dir * dr;
        mb.addBoxI("bldg_tactile_yellow", 0.065, 0.020, 0.065, bp.x, hfn(bp.x, bp.z) + yr, bp.z);
    }
}

// ---------------------------------------------------------------------------
// Spline Road Network Definitions & Automatic N-Way Junction Solver
// ---------------------------------------------------------------------------
enum class ParkingMode : uint8_t {
    None = 0,
    ParallelLeft = 1,
    ParallelRight = 2,
    ParallelBoth = 3,
    AngledRight = 4,
    AngledLeft = 5,
};

struct RoadSpline {
    std::string id;
    std::vector<Vec2> ctrl;    // Catmull-Rom control points (2+ points; 2 = straight, 3+ = smooth curve)
    double halfWidth = 3.2;    // half carriageway width (excl. sidewalk & parking pocket)
    double sidewalkW = 2.4;    // sidewalk width on each side
    bool doubleYellow = true;  // double yellow centerline (vs dashed white)
    bool hasSidewalks = true;
    bool hasProps = true;
    ParkingMode parking = ParkingMode::None;
};

struct RoadNetworkSpec {
    std::string name;
    double halfExtent = 30.0;
    double sampleStep = 1.15;
    double clusterRadius = 2.55; // merges multiple intersecting/ending curves at one point into ONE N-way hub
    double filletRadius = 1.65;
    HeightFn heightFn = [](double, double) { return 0.0; };
    std::vector<RoadSpline> splines;
    int potholesLight = 5;
    int potholesExtra = 11;
    bool wetPuddles = true;
    bool emitTerrain = true;
    bool emitTrafficSignals = true;
    bool emitBusShelter = true;
    bool emitTrees = true;
    bool emitSplineViz = true;
    uint64_t seed = 1701;
};

struct SamplePt {
    Vec2 p;
    Vec2 t; // unit forward tangent
    double s = 0.0;
};

inline Vec2 catmullRom(const Vec2& p0, const Vec2& p1, const Vec2& p2, const Vec2& p3, double u) {
    const double u2 = u * u, u3 = u2 * u;
    return {
        0.5 * ((2.0 * p1.x) + (-p0.x + p2.x) * u + (2.0 * p0.x - 5.0 * p1.x + 4.0 * p2.x - p3.x) * u2 + (-p0.x + 3.0 * p1.x - 3.0 * p2.x + p3.x) * u3),
        0.5 * ((2.0 * p1.z) + (-p0.z + p2.z) * u + (2.0 * p0.z - 5.0 * p1.z + 4.0 * p2.z - p3.z) * u2 + (-p0.z + 3.0 * p1.z - 3.0 * p2.z + p3.z) * u3),
    };
}

inline std::vector<SamplePt> sampleSpline(const std::vector<Vec2>& ctrl, double step) {
    std::vector<SamplePt> out;
    if (ctrl.size() < 2) return out;
    std::vector<Vec2> raw;
    for (size_t i = 0; i + 1 < ctrl.size(); ++i) {
        const Vec2 p0 = (i == 0) ? (ctrl[0] * 2.0 - ctrl[1]) : ctrl[i - 1];
        const Vec2 p1 = ctrl[i];
        const Vec2 p2 = ctrl[i + 1];
        const Vec2 p3 = (i + 2 >= ctrl.size()) ? (ctrl.back() * 2.0 - ctrl[ctrl.size() - 2]) : ctrl[i + 2];
        const double approxLen = std::max(0.5, len2(p2 - p1) * 1.15);
        const int segs = std::max(2, static_cast<int>(std::ceil(approxLen / step)));
        for (int k = 0; k < segs; ++k) {
            raw.push_back(catmullRom(p0, p1, p2, p3, static_cast<double>(k) / segs));
        }
    }
    raw.push_back(ctrl.back());
    double acc = 0.0;
    for (size_t i = 0; i < raw.size(); ++i) {
        if (i > 0) acc += len2(raw[i] - raw[i - 1]);
        const Vec2 prev = raw[i == 0 ? 0 : i - 1];
        const Vec2 next = raw[i + 1 < raw.size() ? i + 1 : i];
        out.push_back({raw[i], norm2(next - prev), acc});
    }
    return out;
}

inline SamplePt evalPolylineAtS(const std::vector<SamplePt>& pts, double s) {
    if (pts.empty()) return {};
    if (s <= pts.front().s) return pts.front();
    if (s >= pts.back().s) return pts.back();
    size_t lo = 0, hi = pts.size() - 1;
    while (lo + 1 < hi) {
        const size_t mid = (lo + hi) / 2;
        if (pts[mid].s <= s) lo = mid; else hi = mid;
    }
    const double span = std::max(1e-9, pts[hi].s - pts[lo].s);
    const double u = (s - pts[lo].s) / span;
    return {lerp2(pts[lo].p, pts[hi].p, u), norm2(pts[hi].p - pts[lo].p), s};
}

inline std::vector<SamplePt> slicePolyline(const std::vector<SamplePt>& pts, double s0, double s1, double step) {
    std::vector<SamplePt> out;
    if (s1 <= s0 + 0.15 || pts.size() < 2) return out;
    const int n = std::max(2, static_cast<int>(std::ceil((s1 - s0) / step)));
    for (int i = 0; i <= n; ++i) {
        out.push_back(evalPolylineAtS(pts, lerp(s0, s1, static_cast<double>(i) / n)));
    }
    for (size_t i = 0; i < out.size(); ++i) {
        const Vec2 prev = out[i == 0 ? 0 : i - 1].p;
        const Vec2 next = out[i + 1 < out.size() ? i + 1 : i].p;
        out[i].t = norm2(next - prev);
    }
    return out;
}

inline bool segmentIntersect2D(const Vec2& a0, const Vec2& a1, const Vec2& b0, const Vec2& b1,
                               double& tA, double& tB, Vec2& hit) {
    const Vec2 r = a1 - a0;
    const Vec2 s = b1 - b0;
    const double denom = cross2(r, s);
    if (std::abs(denom) < 1e-8) return false;
    const Vec2 qp = b0 - a0;
    tA = cross2(qp, s) / denom;
    tB = cross2(qp, r) / denom;
    if (tA >= -1e-4 && tA <= 1.0001 && tB >= -1e-4 && tB <= 1.0001) {
        tA = clamp(tA, 0.0, 1.0);
        tB = clamp(tB, 0.0, 1.0);
        hit = a0 + r * tA;
        return true;
    }
    return false;
}

struct BuiltRoadNetwork {
    ExhibitNode root;
    int junctionCount = 0;
    int maxJunctionDegree = 0;
    int segmentCount = 0;
};

struct RoadSegInternal {
    int splineIdx = 0;
    double halfW = 3.2;
    double sideW = 2.4;
    double sStart = 0.0;
    double sEnd = 0.0;
    int hubStart = -1;
    int hubEnd = -1;
    double trimStart = 0.0;
    double trimEnd = 0.0;
    std::vector<SamplePt> fullPts;
};

struct HubArm {
    int segIdx = -1;
    bool atStart = true;   // true = seg departs hub along +s; false = enters hub (outward dir is -t)
    double angle = 0.0;    // atan2(outDir.z, outDir.x)
    Vec2 outDir;
    double halfW = 3.2;
    double sideW = 2.4;
    double trimDist = 0.0;
    Vec2 cutCenter;
    Vec2 cutLeft;
    Vec2 cutRight;
};

struct RoadHub {
    Vec2 pos;
    double maxR = 0.0;
    std::vector<HubArm> arms;
};

// Build complete procedural spline road network into an ExhibitNode tree
inline BuiltRoadNetwork buildRoadNetwork(const RoadNetworkSpec& spec) {
    BuiltRoadNetwork res;
    res.root = ExhibitNode{spec.name.empty() ? "RoadNetwork" : spec.name, {0, 0, 0}, {}, {}, {0, 0, 0, 1}};
    MeshBuilder& mb = res.root.mesh;
    ExhibitNode potLightNode{"Potholes_Light", {0, 0, 0}, {}, {}, {0, 0, 0, 1}};
    ExhibitNode potExtraNode{"Potholes_Extra", {0, 0, 0}, {}, {}, {0, 0, 0, 1}};
    ExhibitNode splineVizNode{"RoadSplineViz", {0, 0, 0}, {}, {}, {0, 0, 0, 1}};

    const HeightFn& hfn = spec.heightFn;
    const size_t nSp = spec.splines.size();
    std::vector<std::vector<SamplePt>> curves(nSp);
    std::vector<std::vector<double>> splits(nSp);
    for (size_t i = 0; i < nSp; ++i) {
        curves[i] = sampleSpline(spec.splines[i].ctrl, spec.sampleStep);
        if (!curves[i].empty()) {
            splits[i].push_back(0.0);
            splits[i].push_back(curves[i].back().s);
        }
    }

    // 1. Collect all curve-curve intersections + near-endpoint hits
    std::vector<Vec2> rawNodes;
    for (size_t i = 0; i < nSp; ++i) {
        if (curves[i].size() < 2) continue;
        rawNodes.push_back(curves[i].front().p);
        rawNodes.push_back(curves[i].back().p);
        for (size_t j = i + 1; j < nSp; ++j) {
            if (curves[j].size() < 2) continue;
            for (size_t ai = 0; ai + 1 < curves[i].size(); ++ai) {
                for (size_t bj = 0; bj + 1 < curves[j].size(); ++bj) {
                    double tA = 0, tB = 0;
                    Vec2 hit;
                    if (segmentIntersect2D(curves[i][ai].p, curves[i][ai + 1].p,
                                           curves[j][bj].p, curves[j][bj + 1].p, tA, tB, hit)) {
                        splits[i].push_back(lerp(curves[i][ai].s, curves[i][ai + 1].s, tA));
                        splits[j].push_back(lerp(curves[j][bj].s, curves[j][bj + 1].s, tB));
                        rawNodes.push_back(hit);
                    }
                }
            }
        }
    }
    // Also detect near-endpoint T-junction touches (endpoint within clusterRadius of another curve interior)
    for (size_t i = 0; i < nSp; ++i) {
        if (curves[i].size() < 2) continue;
        for (const Vec2 ep : {curves[i].front().p, curves[i].back().p}) {
            for (size_t j = 0; j < nSp; ++j) {
                if (i == j || curves[j].size() < 2) continue;
                double bestD2 = spec.clusterRadius * spec.clusterRadius;
                double bestS = -1.0;
                for (size_t bj = 0; bj + 1 < curves[j].size(); ++bj) {
                    const Vec2 a = curves[j][bj].p, b = curves[j][bj + 1].p;
                    const Vec2 ab = b - a;
                    const double l2 = std::max(1e-9, len2Sq(ab));
                    const double u = clamp(dot2(ep - a, ab) / l2, 0.0, 1.0);
                    const Vec2 proj = a + ab * u;
                    const double d2 = len2Sq(ep - proj);
                    if (d2 < bestD2) {
                        bestD2 = d2;
                        bestS = lerp(curves[j][bj].s, curves[j][bj + 1].s, u);
                    }
                }
                if (bestS >= 0.0) splits[j].push_back(bestS);
            }
        }
    }

    // 2. Cluster raw node points into unified N-way hubs (greedy centroid clustering)
    std::vector<RoadHub> hubs;
    std::vector<int> hubCounts;
    for (const Vec2& p : rawNodes) {
        int found = -1;
        double bestD = spec.clusterRadius;
        for (size_t h = 0; h < hubs.size(); ++h) {
            const double d = len2(hubs[h].pos - p);
            if (d < bestD) { bestD = d; found = static_cast<int>(h); }
        }
        if (found < 0) {
            hubs.push_back({p, 0.0, {}});
            hubCounts.push_back(1);
        } else {
            const int c = hubCounts[found];
            hubs[found].pos = (hubs[found].pos * c + p) / (c + 1);
            hubCounts[found] = c + 1;
        }
    }
    auto findHub = [&](const Vec2& p) -> int {
        int best = -1;
        double bestD = spec.clusterRadius * 1.45;
        for (size_t h = 0; h < hubs.size(); ++h) {
            const double d = len2(hubs[h].pos - p);
            if (d < bestD) { bestD = d; best = static_cast<int>(h); }
        }
        return best;
    };

    // 3. Sort/dedup split s-values on each spline and create road segments
    std::vector<RoadSegInternal> segs;
    for (size_t i = 0; i < nSp; ++i) {
        if (curves[i].size() < 2) continue;
        auto& sp = splits[i];
        std::sort(sp.begin(), sp.end());
        std::vector<double> uniq;
        for (double s : sp) {
            if (uniq.empty() || s - uniq.back() > 0.75) uniq.push_back(s);
            else uniq.back() = 0.5 * (uniq.back() + s);
        }
        for (size_t k = 0; k + 1 < uniq.size(); ++k) {
            const double s0 = uniq[k], s1 = uniq[k + 1];
            if (s1 - s0 < 1.2) continue;
            const Vec2 p0 = evalPolylineAtS(curves[i], s0).p;
            const Vec2 p1 = evalPolylineAtS(curves[i], s1).p;
            const int h0 = findHub(p0);
            const int h1 = findHub(p1);
            if (h0 >= 0 && h0 == h1) continue;
            RoadSegInternal seg;
            seg.splineIdx = static_cast<int>(i);
            seg.halfW = spec.splines[i].halfWidth;
            seg.sideW = spec.splines[i].hasSidewalks ? spec.splines[i].sidewalkW : 0.0;
            seg.sStart = s0;
            seg.sEnd = s1;
            seg.hubStart = h0;
            seg.hubEnd = h1;
            seg.fullPts = slicePolyline(curves[i], s0, s1, spec.sampleStep);
            if (seg.fullPts.size() < 2) continue;
            segs.push_back(std::move(seg));
        }
    }

    // 4. Attach directed arms to every hub & sort CCW by departure angle
    for (size_t si = 0; si < segs.size(); ++si) {
        const auto& seg = segs[si];
        if (seg.hubStart >= 0) {
            const Vec2 d = norm2(seg.fullPts[std::min<size_t>(2, seg.fullPts.size() - 1)].p - hubs[seg.hubStart].pos);
            hubs[seg.hubStart].arms.push_back({static_cast<int>(si), true, std::atan2(d.z, d.x), d, seg.halfW, seg.sideW, 0, {}, {}, {}});
        }
        if (seg.hubEnd >= 0) {
            const size_t n = seg.fullPts.size();
            const Vec2 d = norm2(seg.fullPts[n > 2 ? n - 3 : 0].p - hubs[seg.hubEnd].pos);
            hubs[seg.hubEnd].arms.push_back({static_cast<int>(si), false, std::atan2(d.z, d.x), d, seg.halfW, seg.sideW, 0, {}, {}, {}});
        }
    }
    for (auto& hub : hubs) {
        std::sort(hub.arms.begin(), hub.arms.end(), [](const HubArm& a, const HubArm& b) {
            return a.angle < b.angle;
        });
        const size_t m = hub.arms.size();
        if (m >= 2) {
            res.junctionCount++;
            res.maxJunctionDegree = std::max(res.maxJunctionDegree, static_cast<int>(m));
            for (size_t k = 0; k < m; ++k) {
                const auto& a = hub.arms[k];
                const auto& b = hub.arms[(k + 1) % m];
                double dAng = b.angle - a.angle;
                if (dAng <= 0.0) dAng += kTwoPi;
                const double sTheta = std::sin(dAng);
                double needA = a.halfW + spec.filletRadius;
                double needB = b.halfW + spec.filletRadius;
                if (sTheta > 0.22 && dAng < kPi - 0.12) {
                    needA = std::max(needA, (a.halfW * std::cos(dAng) + b.halfW) / sTheta + spec.filletRadius * 0.72);
                    needB = std::max(needB, (b.halfW * std::cos(dAng) + a.halfW) / sTheta + spec.filletRadius * 0.72);
                } else if (dAng <= 0.22) {
                    needA = std::max(needA, (a.halfW + b.halfW) * 2.1);
                    needB = std::max(needB, (a.halfW + b.halfW) * 2.1);
                }
                const double maxT = std::max(a.halfW, b.halfW) * (m >= 5 ? 3.25 : 2.75) + 1.8;
                hub.arms[k].trimDist = std::max(hub.arms[k].trimDist, clamp(needA, a.halfW * 0.95, maxT));
                hub.arms[(k + 1) % m].trimDist = std::max(hub.arms[(k + 1) % m].trimDist, clamp(needB, b.halfW * 0.95, maxT));
            }
            for (auto& arm : hub.arms) {
                auto& seg = segs[arm.segIdx];
                const double segLen = seg.sEnd - seg.sStart;
                // Keep at least 0.5 m if two hubs sit very close together
                const double clampedTrim = std::min(arm.trimDist, std::max(1.2, segLen * 0.44));
                arm.trimDist = clampedTrim;
                const double hubOff = len2((arm.atStart ? seg.fullPts.front().p : seg.fullPts.back().p) - hub.pos);
                const double localTrim = std::max(0.25, clampedTrim - hubOff * 0.45);
                if (arm.atStart) seg.trimStart = std::max(seg.trimStart, localTrim);
                else             seg.trimEnd   = std::max(seg.trimEnd, localTrim);
                const double sCut = arm.atStart ? (seg.sStart + seg.trimStart) : (seg.sEnd - seg.trimEnd);
                const SamplePt sp = evalPolylineAtS(curves[seg.splineIdx], sCut);
                arm.cutCenter = sp.p;
                const Vec2 outT = arm.atStart ? sp.t : (sp.t * -1.0);
                arm.outDir = outT;
                const Vec2 rP = rightPerp(outT);
                arm.cutLeft = sp.p - rP * arm.halfW;
                arm.cutRight = sp.p + rP * arm.halfW;
                hub.maxR = std::max(hub.maxR, clampedTrim + arm.halfW * 0.45);
            }
        }
    }

    // Helper: check if a 2D sidewalk/prop point falls inside any asphalt road carriageway or junction disk
    auto isInsideAnyRoad = [&](const Vec2& p, int skipSegIdx, double margin = 0.08) -> bool {
        for (const auto& hub : hubs) {
            if (hub.arms.size() < 2) continue;
            const double r = hub.maxR * 0.88 + margin;
            if (len2Sq(p - hub.pos) < r * r) {
                // Fine radial test against trimmed arm distances
                const Vec2 d = p - hub.pos;
                const double dist = len2(d);
                if (dist < 2.2) return true;
                bool closeArm = false;
                for (const auto& arm : hub.arms) {
                    const double along = dot2(d, arm.outDir);
                    const double perp = std::abs(cross2(d, arm.outDir));
                    if (along >= -1.0 && along <= arm.trimDist + margin && perp <= arm.halfW + margin) {
                        closeArm = true; break;
                    }
                }
                if (closeArm) return true;
                // Inside junction center polygon approximation
                if (dist < hub.maxR * 0.68) return true;
            }
        }
        for (size_t si = 0; si < segs.size(); ++si) {
            if (static_cast<int>(si) == skipSegIdx) continue;
            const auto& seg = segs[si];
            const double rw = seg.halfW + margin;
            const double rw2 = rw * rw;
            for (size_t k = 0; k + 1 < seg.fullPts.size(); ++k) {
                const Vec2 a = seg.fullPts[k].p, b = seg.fullPts[k + 1].p;
                const Vec2 ab = b - a;
                const double l2 = std::max(1e-9, len2Sq(ab));
                const double u = clamp(dot2(p - a, ab) / l2, 0.0, 1.0);
                if (len2Sq(p - (a + ab * u)) < rw2) return true;
            }
        }
        return false;
    };

    // 5. Continuous Sloped / Flat Terrain Base Sheet + Clean Architectural Diorama Cutaway Skirt
    if (spec.emitTerrain) {
        const double E = spec.halfExtent;
        const int G = 34;
        const double cell = (2.0 * E) / G;
        double minTerrainY = 1e9;
        for (int ix = 0; ix <= G; ++ix) {
            for (int iz = 0; iz <= G; ++iz) {
                minTerrainY = std::min(minTerrainY, hfn(-E + ix * cell, -E + iz * cell));
            }
        }
        const double skirtBot = minTerrainY - 2.6;
        for (int ix = 0; ix < G; ++ix) {
            for (int iz = 0; iz < G; ++iz) {
                const double x0 = -E + ix * cell, x1 = x0 + cell;
                const double z0 = -E + iz * cell, z1 = z0 + cell;
                const double y00 = hfn(x0, z0) - 0.14;
                const double y10 = hfn(x1, z0) - 0.14;
                const double y11 = hfn(x1, z1) - 0.14;
                const double y01 = hfn(x0, z1) - 0.14;
                const double avgH = 0.25 * (y00 + y10 + y11 + y01);
                const double slope = (std::abs(y10 - y00) + std::abs(y01 - y00)) / cell;
                const char* tMat = (slope > 0.30 || avgH > 5.8) ? "bldg_terrain_rock"
                                 : (spec.heightFn(spec.halfExtent * 0.5, -spec.halfExtent * 0.5) > 0.35 || avgH > 0.05
                                    ? "bldg_terrain_grass" : "bldg_paver_border");
                addQuad4Up(mb, tMat, {x0, y01, z1}, {x1, y11, z1}, {x1, y10, z0}, {x0, y00, z0});
            }
        }
        // Solid architectural concrete/rock cutaway vertical walls wrapping the 4 diorama edges
        auto emitSkirtEdge = [&](Vec2 a, Vec2 b) {
            for (int i = 0; i < G; ++i) {
                const Vec2 p0 = lerp2(a, b, static_cast<double>(i) / G);
                const Vec2 p1 = lerp2(a, b, static_cast<double>(i + 1) / G);
                const double y0 = hfn(p0.x, p0.z) - 0.14;
                const double y1 = hfn(p1.x, p1.z) - 0.14;
                mb.addQuad4("bldg_granite_plinth", {p0.x, skirtBot, p0.z}, {p1.x, skirtBot, p1.z},
                            {p1.x, y1, p1.z}, {p0.x, y0, p0.z});
            }
        };
        emitSkirtEdge({-E,  E}, { E,  E});
        emitSkirtEdge({ E,  E}, { E, -E});
        emitSkirtEdge({ E, -E}, {-E, -E});
        emitSkirtEdge({-E, -E}, {-E,  E});
    }

    // Helper: emit segmented alternating granite curbstones along a polyline (p0..pn), with +rightSide pointing toward sidewalk
    auto emitSegmentedCurb = [&](const std::vector<Vec2>& edgePts, const std::vector<Vec2>& toSidewalk,
                                 const std::vector<bool>& dropMask, double roadYOff, double walkYOff, bool cullOther, int skipSeg) {
        if (edgePts.size() < 2) return;
        const double cw = 0.19;
        for (size_t i = 0; i + 1 < edgePts.size(); ++i) {
            const Vec2 a = edgePts[i], b = edgePts[i + 1];
            const Vec2 mid = (a + b) * 0.5;
            if (cullOther && isInsideAnyRoad(mid, skipSeg, 0.04)) continue;
            const bool drop = (i < dropMask.size() && dropMask[i]);
            const double topH = drop ? (roadYOff + 0.012) : (walkYOff + 0.015);
            const Vec2 s0 = toSidewalk[i], s1 = toSidewalk[i + 1];
            const Vec2 o0 = a + s0 * cw, o1 = b + s1 * cw;
            const double ya = hfn(a.x, a.z), yb = hfn(b.x, b.z);
            const char* cm = drop ? "bldg_concrete_light" : ((i % 2 == 0) ? "bldg_curb_light" : "bldg_curb_dark");
            addOrientedPrism(mb, cm,
                             {a.x, ya + topH - 0.01, a.z}, {o0.x, hfn(o0.x, o0.z) + topH, o0.z},
                             {o1.x, hfn(o1.x, o1.z) + topH, o1.z}, {b.x, yb + topH - 0.01, b.z},
                             ya - 0.12, yb - 0.12);
        }
    };

    // 6. Emit Unified N-Way Junction Polygons + Curved Fillet Curb Returns + Crosswalks + Stop Bars + Signals!
    int signalCounter = 0;
    for (const auto& hub : hubs) {
        const size_t m = hub.arms.size();
        if (m < 2) continue;
        // Ring around the hub polygon (arms sorted CCW by atan2(z, x))
        std::vector<Vec2> ring;
        for (size_t k = 0; k < m; ++k) {
            const auto& a = hub.arms[k];
            const auto& b = hub.arms[(k + 1) % m];
            // In XZ with rightPerp = (-t.z, t.x), increasing angle atan2(z,x) moves from cutLeft -> cutRight across arm 'a'
            ring.push_back(a.cutLeft);
            ring.push_back(a.cutRight);
            // Smooth quadratic Bezier fillet return from arm a.cutRight -> arm b.cutLeft!
            const Vec2 p0 = a.cutRight;
            const Vec2 p2 = b.cutLeft;
            // Control point = intersection of tangent lines back along -a.outDir and -b.outDir (clamped toward midpoint)
            double t0 = 0, t1 = 0;
            Vec2 ctrl = (p0 + p2) * 0.5;
            const Vec2 d0 = a.outDir * -1.0;
            const Vec2 d1 = b.outDir * -1.0;
            const double det = cross2(d0, d1);
            if (std::abs(det) > 0.15) {
                t0 = cross2(p2 - p0, d1) / det;
                t1 = cross2(p2 - p0, d0) / det;
                if (t0 > 0.05 && t0 < 8.5 && t1 > 0.05 && t1 < 8.5) {
                    const Vec2 cand = p0 + d0 * t0;
                    if (len2(cand - ctrl) < 6.0) ctrl = cand;
                }
            } else {
                // Smoothly pull fillet slightly inward toward hub center
                ctrl = lerp2(ctrl, hub.pos, 0.22);
            }
            const int fSteps = 6;
            std::vector<Vec2> filletEdge;
            std::vector<Vec2> filletOut;
            std::vector<bool> filletDrop(fSteps, false);
            filletEdge.push_back(p0);
            filletOut.push_back(rightPerp(a.outDir));
            for (int f = 1; f < fSteps; ++f) {
                const double u = static_cast<double>(f) / fSteps;
                const Vec2 q = p0 * ((1.0 - u) * (1.0 - u)) + ctrl * (2.0 * (1.0 - u) * u) + p2 * (u * u);
                const Vec2 qTan = norm2((ctrl - p0) * (2.0 * (1.0 - u)) + (p2 - ctrl) * (2.0 * u));
                ring.push_back(q);
                filletEdge.push_back(q);
                Vec2 outN = rightPerp(qTan * -1.0);
                if (dot2(outN, q - hub.pos) < 0.0) outN = outN * -1.0;
                filletOut.push_back(outN);
            }
            filletEdge.push_back(p2);
            filletOut.push_back(rightPerp(b.outDir) * -1.0);
            // Emit curved granite curbstone return & sidewalk corner apron fan (if degree >= 3 or sharp bend)
            double dAng = b.angle - a.angle;
            if (dAng <= 0.0) dAng += kTwoPi;
            if (dAng > 0.28 && a.sideW > 0.2 && b.sideW > 0.2) {
                emitSegmentedCurb(filletEdge, filletOut, filletDrop, 0.015, 0.145, false, -1);
                const double chord = len2(p2 - p0);
                const double sw = std::min(std::min(a.sideW, b.sideW), std::max(0.42, chord * 0.52));
                const double apronY = 0.132; // 8 mm below segment paver tops (0.140) to eliminate acute-corner z-fighting
                for (int f = 0; f < fSteps; ++f) {
                    const Vec2 e0 = filletEdge[f] + filletOut[f] * 0.19;
                    const Vec2 e1 = filletEdge[f + 1] + filletOut[f + 1] * 0.19;
                    const Vec2 o0 = filletEdge[f] + filletOut[f] * (sw + 0.15);
                    const Vec2 o1 = filletEdge[f + 1] + filletOut[f + 1] * (sw + 0.15);
                    if (!isInsideAnyRoad((o0 + o1) * 0.5, -1, 0.05) && len2(o1 - o0) > 0.04) {
                        const char* pMat = (f % 2 == 0) ? "bldg_paver_a" : "bldg_paver_b";
                        addQuad4Up(mb, pMat,
                                   {e0.x, hfn(e0.x, e0.z) + apronY, e0.z}, {e1.x, hfn(e1.x, e1.z) + apronY, e1.z},
                                   {o1.x, hfn(o1.x, o1.z) + apronY, o1.z}, {o0.x, hfn(o0.x, o0.z) + apronY, o0.z});
                    }
                }
                // Place a mast-arm traffic signal OR STOP sign + street-name post on major junction corners!
                if (m >= 3 && dAng > 0.72) {
                    const Vec2 cornerPt = filletEdge[fSteps / 2] + filletOut[fSteps / 2] * 0.85;
                    if (!isInsideAnyRoad(cornerPt, -1, 0.15) && std::abs(cornerPt.x) < spec.halfExtent - 2.0 && std::abs(cornerPt.z) < spec.halfExtent - 2.0) {
                        const double cy = hfn(cornerPt.x, cornerPt.z) + 0.145;
                        const double yawToRoad = std::atan2(-filletOut[fSteps / 2].x, -filletOut[fSteps / 2].z);
                        if (spec.emitTrafficSignals && m <= 4 && (k % 2 == 0)) {
                            addTrafficSignalMast(mb, cornerPt.x, cy, cornerPt.z, yawToRoad, std::min(4.0, a.halfW + 0.65), (signalCounter++ % 2 == 0) ? 2 : 0);
                        } else if (k % 2 == 1) {
                            addStreetSignPost(mb, cornerPt.x, cy, cornerPt.z, yawToRoad, 0);
                        }
                        // Fire hydrant or trash bin tucked neatly onto every other corner apron
                        if (k == 0 && m >= 3) {
                            const Vec2 hp = filletEdge[1] + filletOut[1] * 0.68;
                            if (!isInsideAnyRoad(hp, -1, 0.12)) {
                                addFireHydrant(mb, hp.x, hfn(hp.x, hp.z) + 0.145, hp.z, yawToRoad);
                            }
                        }
                    }
                }
            }
        }
        // Unified asphalt hub fan (subdivided slightly on slopes for crisp hill conformity!)
        const Vec3 hCenter{hub.pos.x, hfn(hub.pos.x, hub.pos.z) + 0.022, hub.pos.z};
        for (size_t i = 0; i < ring.size(); ++i) {
            const Vec2 a = ring[i], b = ring[(i + 1) % ring.size()];
            const Vec2 ma = lerp2(hub.pos, a, 0.5), mb2 = lerp2(hub.pos, b, 0.5);
            const Vec3 pA{a.x, hfn(a.x, a.z) + 0.016, a.z};
            const Vec3 pB{b.x, hfn(b.x, b.z) + 0.016, b.z};
            const Vec3 pMA{ma.x, hfn(ma.x, ma.z) + 0.020, ma.z};
            const Vec3 pMB{mb2.x, hfn(mb2.x, mb2.z) + 0.020, mb2.z};
            addQuad4Up(mb, "bldg_asphalt", hCenter, pMA, pMB, pMB);
            addQuad4Up(mb, "bldg_asphalt", pMA, pA, pB, pMB);
        }
        // Central painted mini-roundabout / box-junction ring on 5+ way starburst hubs + bolted manhole cover!
        if (m >= 5) {
            const double rr = 1.65;
            for (int k = 0; k < 16; ++k) {
                const double a0 = kTwoPi * (k / 16.0), a1 = kTwoPi * ((k + 1) / 16.0);
                const Vec2 i0 = hub.pos + Vec2{std::cos(a0), std::sin(a0)} * (rr - 0.34);
                const Vec2 i1 = hub.pos + Vec2{std::cos(a1), std::sin(a1)} * (rr - 0.34);
                const Vec2 o0 = hub.pos + Vec2{std::cos(a0), std::sin(a0)} * rr;
                const Vec2 o1 = hub.pos + Vec2{std::cos(a1), std::sin(a1)} * rr;
                addQuad4Up(mb, (k % 2 == 0) ? "bldg_road_stripe" : "bldg_road_yellow",
                           {i0.x, hfn(i0.x, i0.z) + 0.036, i0.z}, {i1.x, hfn(i1.x, i1.z) + 0.036, i1.z},
                           {o1.x, hfn(o1.x, o1.z) + 0.036, o1.z}, {o0.x, hfn(o0.x, o0.z) + 0.036, o0.z});
            }
        }
        addManholeCover(mb, hub.pos.x, hfn(hub.pos.x, hub.pos.z) + 0.018, hub.pos.z, 0.48);

        // Zebra crosswalk stripes + crisp white stop bar + dropped-curb ADA ramps on every trimmed junction arm!
        if (m >= 3) {
            for (const auto& arm : hub.arms) {
                const auto& aSeg = segs[arm.segIdx];
                const double aTrimLen = (aSeg.sEnd - aSeg.trimEnd) - (aSeg.sStart + aSeg.trimStart);
                if (aTrimLen < 4.8) continue; // prevent overlapping crosswalks on tightly linked inter-hub stubs
                const Vec2 outT = arm.outDir;
                const Vec2 rP = rightPerp(outT);
                const Vec2 xwC = arm.cutCenter + outT * 1.15;
                const double xwLen = 1.85;
                const int nStripes = std::max(4, static_cast<int>(std::round((arm.halfW * 2.0 - 0.5) / 0.78)));
                for (int s = 0; s < nStripes; ++s) {
                    const double u = lerp(-arm.halfW + 0.48, arm.halfW - 0.48, static_cast<double>(s) / (nStripes - 1));
                    const Vec2 sc = xwC + rP * u;
                    const Vec2 p0 = sc - rP * 0.21 - outT * (xwLen * 0.5);
                    const Vec2 p1 = sc + rP * 0.21 - outT * (xwLen * 0.5);
                    const Vec2 p2 = sc + rP * 0.21 + outT * (xwLen * 0.5);
                    const Vec2 p3 = sc - rP * 0.21 + outT * (xwLen * 0.5);
                    addQuad4Up(mb, "bldg_road_stripe",
                               {p0.x, hfn(p0.x, p0.z) + 0.036, p0.z}, {p1.x, hfn(p1.x, p1.z) + 0.036, p1.z},
                               {p2.x, hfn(p2.x, p2.z) + 0.036, p2.z}, {p3.x, hfn(p3.x, p3.z) + 0.036, p3.z});
                }
                // White stop bar on approaching right lane just outside the crosswalk
                const Vec2 sbC = arm.cutCenter + outT * 2.55 + rP * (arm.halfW * 0.48);
                const Vec2 q0 = sbC - rP * (arm.halfW * 0.42) - outT * 0.22;
                const Vec2 q1 = sbC + rP * (arm.halfW * 0.42) - outT * 0.22;
                const Vec2 q2 = sbC + rP * (arm.halfW * 0.42) + outT * 0.22;
                const Vec2 q3 = sbC - rP * (arm.halfW * 0.42) + outT * 0.22;
                addQuad4Up(mb, "bldg_road_stripe",
                           {q0.x, hfn(q0.x, q0.z) + 0.036, q0.z}, {q1.x, hfn(q1.x, q1.z) + 0.036, q1.z},
                           {q2.x, hfn(q2.x, q2.z) + 0.036, q2.z}, {q3.x, hfn(q3.x, q3.z) + 0.036, q3.z});
                // Dropped-curb ADA tactile ramps on BOTH ends of the crosswalk!
                if (arm.sideW > 0.8) {
                    const Vec2 rampL = xwC - rP * arm.halfW;
                    const Vec2 rampR = xwC + rP * arm.halfW;
                    if (!isInsideAnyRoad(rampL - rP * 0.45, arm.segIdx, 0.05)) {
                        addCurbRampADA(mb, rampL, rP, hfn, 1.55, std::min(1.05, arm.sideW * 0.55));
                    }
                    if (!isInsideAnyRoad(rampR + rP * 0.45, arm.segIdx, 0.05)) {
                        addCurbRampADA(mb, rampR, rP * -1.0, hfn, 1.55, std::min(1.05, arm.sideW * 0.55));
                    }
                }
            }
        }
    }

    // 7. Emit Trimmed Road Segments: Crowned Asphalt, Gutters, Curbs, Tiled Sidewalks, Parking, Markings, Drainage & Props!
    struct PotholeCand { Vec2 p; double yaw; };
    std::vector<PotholeCand> potCands;
    bool placedBusShelter = false;
    static constexpr const char* kPaverMats[3] = {"bldg_paver_a", "bldg_paver_b", "bldg_paver_c"};

    for (size_t si = 0; si < segs.size(); ++si) {
        const auto& seg = segs[si];
        const auto& sp = spec.splines[seg.splineIdx];
        const double s0 = seg.sStart + seg.trimStart;
        const double s1 = seg.sEnd - seg.trimEnd;
        if (s1 <= s0 + 0.45) continue;
        res.segmentCount++;
        const auto pts = slicePolyline(curves[seg.splineIdx], s0, s1, 1.38);
        if (pts.size() < 2) continue;
        const double segLen = s1 - s0;
        const double hw = seg.halfW;
        const double gutterW = 0.36;
        const double crown = 0.028;

        // Check parking bay availability on left (-1) and right (+1)
        const bool parkL = (sp.parking == ParkingMode::ParallelLeft || sp.parking == ParkingMode::ParallelBoth || sp.parking == ParkingMode::AngledLeft) && segLen >= 13.0;
        const bool parkR = (sp.parking == ParkingMode::ParallelRight || sp.parking == ParkingMode::ParallelBoth || sp.parking == ParkingMode::AngledRight) && segLen >= 13.0;
        const bool angledL = (sp.parking == ParkingMode::AngledLeft);
        const bool angledR = (sp.parking == ParkingMode::AngledRight);

        // Asphalt crowned carriageway (2 transverse strips: left->center, center->right)
        for (size_t i = 0; i + 1 < pts.size(); ++i) {
            const Vec2 c0 = pts[i].p, c1 = pts[i + 1].p;
            const Vec2 r0 = rightPerp(pts[i].t), r1 = rightPerp(pts[i + 1].t);
            const Vec2 l0 = c0 - r0 * hw, l1 = c1 - r1 * hw;
            const Vec2 rt0 = c0 + r0 * hw, rt1 = c1 + r1 * hw;
            const Vec2 gl0 = c0 - r0 * (hw - gutterW), gl1 = c1 - r1 * (hw - gutterW);
            const Vec2 gr0 = c0 + r0 * (hw - gutterW), gr1 = c1 + r1 * (hw - gutterW);
            addQuad4Up(mb, "bldg_asphalt",
                       {gl0.x, hfn(gl0.x, gl0.z), gl0.z}, {c0.x, hfn(c0.x, c0.z) + crown, c0.z},
                       {c1.x, hfn(c1.x, c1.z) + crown, c1.z}, {gl1.x, hfn(gl1.x, gl1.z), gl1.z});
            addQuad4Up(mb, "bldg_asphalt",
                       {c0.x, hfn(c0.x, c0.z) + crown, c0.z}, {gr0.x, hfn(gr0.x, gr0.z), gr0.z},
                       {gr1.x, hfn(gr1.x, gr1.z), gr1.z}, {c1.x, hfn(c1.x, c1.z) + crown, c1.z});
            // Concrete gutter pans on both edges
            addQuad4Up(mb, "bldg_gutter_conc",
                       {l0.x, hfn(l0.x, l0.z) - 0.006, l0.z}, {gl0.x, hfn(gl0.x, gl0.z), gl0.z},
                       {gl1.x, hfn(gl1.x, gl1.z), gl1.z}, {l1.x, hfn(l1.x, l1.z) - 0.006, l1.z});
            addQuad4Up(mb, "bldg_gutter_conc",
                       {gr0.x, hfn(gr0.x, gr0.z), gr0.z}, {rt0.x, hfn(rt0.x, rt0.z) - 0.006, rt0.z},
                       {rt1.x, hfn(rt1.x, rt1.z) - 0.006, rt1.z}, {gr1.x, hfn(gr1.x, gr1.z), gr1.z});
        }

        // Centerline road markings (double yellow or dashed white) + periodic manhole covers & pothole candidates
        const double markS0 = (seg.hubStart >= 0 && hubs[seg.hubStart].arms.size() >= 3) ? 2.8 : 0.4;
        const double markS1 = segLen - ((seg.hubEnd >= 0 && hubs[seg.hubEnd].arms.size() >= 3) ? 2.8 : 0.4);
        if (markS1 > markS0 + 0.8) {
            if (sp.doubleYellow) {
                for (double off : {-0.11, 0.11}) {
                    for (double ds = markS0; ds < markS1; ds += 1.4) {
                        const double de = std::min(markS1, ds + 1.42);
                        const auto a = evalPolylineAtS(pts, s0 + ds), b = evalPolylineAtS(pts, s0 + de);
                        const Vec2 ra = rightPerp(a.t), rb = rightPerp(b.t);
                        const Vec2 p0 = a.p + ra * (off - 0.048), p1 = a.p + ra * (off + 0.048);
                        const Vec2 p2 = b.p + rb * (off + 0.048), p3 = b.p + rb * (off - 0.048);
                        addQuad4Up(mb, "bldg_road_yellow",
                                   {p0.x, hfn(p0.x, p0.z) + crown + 0.022, p0.z}, {p1.x, hfn(p1.x, p1.z) + crown + 0.022, p1.z},
                                   {p2.x, hfn(p2.x, p2.z) + crown + 0.022, p2.z}, {p3.x, hfn(p3.x, p3.z) + crown + 0.022, p3.z});
                    }
                }
            } else {
                for (double ds = markS0; ds < markS1; ds += 3.6) {
                    const double de = std::min(markS1, ds + 1.9);
                    const auto a = evalPolylineAtS(pts, s0 + ds), b = evalPolylineAtS(pts, s0 + de);
                    const Vec2 ra = rightPerp(a.t), rb = rightPerp(b.t);
                    const Vec2 p0 = a.p - ra * 0.06, p1 = a.p + ra * 0.06;
                    const Vec2 p2 = b.p + rb * 0.06, p3 = b.p - rb * 0.06;
                    addQuad4Up(mb, "bldg_road_stripe",
                               {p0.x, hfn(p0.x, p0.z) + crown + 0.022, p0.z}, {p1.x, hfn(p1.x, p1.z) + crown + 0.022, p1.z},
                               {p2.x, hfn(p2.x, p2.z) + crown + 0.022, p2.z}, {p3.x, hfn(p3.x, p3.z) + crown + 0.022, p3.z});
                }
            }
            // Forward lane-direction arrow near approach ends on longer segments (clear of stop bar & crosswalk)
            if (segLen >= 14.5) {
                for (int end = 0; end < 2; ++end) {
                    const double ds = (end == 0) ? (markS0 + 3.2) : (markS1 - 3.2);
                    if (ds <= markS0 || ds >= markS1) continue;
                    const auto a = evalPolylineAtS(pts, s0 + ds);
                    const Vec2 dir = (end == 0) ? (a.t * -1.0) : a.t;
                    const Vec2 side = rightPerp(dir);
                    const Vec2 ac = a.p + side * (hw * 0.50);
                    const double ay = hfn(ac.x, ac.z) + crown * 0.65 + 0.018;
                    const Vec2 s0p = ac - dir * 1.15 - side * 0.09, s1p = ac - dir * 1.15 + side * 0.09;
                    const Vec2 s2p = ac + dir * 0.35 + side * 0.09, s3p = ac + dir * 0.35 - side * 0.09;
                    addQuad4Up(mb, "bldg_road_stripe", {s0p.x, ay, s0p.z}, {s1p.x, ay, s1p.z}, {s2p.x, ay, s2p.z}, {s3p.x, ay, s3p.z});
                    const Vec2 hL = ac + dir * 0.25 - side * 0.36, hR = ac + dir * 0.25 + side * 0.36, hT = ac + dir * 1.05;
                    addQuad4Up(mb, "bldg_road_stripe", {hL.x, ay, hL.z}, {hR.x, ay, hR.z}, {hT.x, ay, hT.z}, {hT.x, ay, hT.z});
                }
            }
            // Mid-segment manhole cover
            if (segLen >= 9.0) {
                const auto mPt = evalPolylineAtS(pts, s0 + segLen * 0.52);
                const Vec2 mp = mPt.p - rightPerp(mPt.t) * (hw * 0.36);
                addManholeCover(mb, mp.x, hfn(mp.x, mp.z) + crown * 0.72, mp.z, 0.42);
            }
            // Collect clean candidate pothole positions along lane tracks
            for (double ds = markS0 + 1.8; ds < markS1 - 1.8; ds += 4.2) {
                const auto pPt = evalPolylineAtS(pts, s0 + ds);
                const double laneOff = ((static_cast<int>(ds) + si) % 2 == 0 ? 1.0 : -1.0) * (hw * 0.48);
                const Vec2 pp = pPt.p + rightPerp(pPt.t) * laneOff;
                potCands.push_back({pp, std::atan2(pPt.t.x, pPt.t.z)});
            }
        }

        // Left (-1) & Right (+1) sides: optional parking bay pocket, segmented curbstones, tiled sidewalk, drains & props!
        for (int side : {-1, 1}) {
            const bool hasPark = (side < 0) ? parkL : parkR;
            const bool isAngled = (side < 0) ? angledL : angledR;
            const double parkDepth = hasPark ? (isAngled ? 3.35 : 2.35) : 0.0;
            const double parkMargin = 3.8;
            const double sw = seg.sideW;

            std::vector<Vec2> curbEdge;
            std::vector<Vec2> curbOut;
            std::vector<bool> curbDrop;
            for (size_t i = 0; i < pts.size(); ++i) {
                const double ds = pts[i].s - s0;
                const Vec2 outN = rightPerp(pts[i].t) * static_cast<double>(side);
                // Smooth tapered bulb-out transition into/out of parking pocket!
                double pOff = 0.0;
                if (hasPark) {
                    const double tIn = clamp((ds - parkMargin) / 1.4, 0.0, 1.0);
                    const double tOut = clamp((segLen - parkMargin - ds) / 1.4, 0.0, 1.0);
                    const double f = std::min(tIn, tOut);
                    pOff = parkDepth * (f * f * (3.0 - 2.0 * f));
                }
                curbEdge.push_back(pts[i].p + outN * (hw + pOff));
                curbOut.push_back(outN);
                // Drop curb slightly right at crosswalk ramp zones (0.4..2.0 m from trimmed junction ends)
                const bool nearRamp = (seg.hubStart >= 0 && hubs[seg.hubStart].arms.size() >= 3 && ds < 2.1)
                                   || (seg.hubEnd >= 0 && hubs[seg.hubEnd].arms.size() >= 3 && (segLen - ds) < 2.1);
                curbDrop.push_back(nearRamp);
                // Fill asphalt pocket strip between main road edge and shifted parking curb
                if (i + 1 < pts.size() && pOff > 0.05) {
                    const double dsN = pts[i + 1].s - s0;
                    const Vec2 outNN = rightPerp(pts[i + 1].t) * static_cast<double>(side);
                    const double fN = std::min(clamp((dsN - parkMargin) / 1.4, 0.0, 1.0), clamp((segLen - parkMargin - dsN) / 1.4, 0.0, 1.0));
                    const double pOffN = parkDepth * (fN * fN * (3.0 - 2.0 * fN));
                    const Vec2 a0 = pts[i].p + outN * hw, b0 = pts[i].p + outN * (hw + pOff);
                    const Vec2 a1 = pts[i + 1].p + outNN * hw, b1 = pts[i + 1].p + outNN * (hw + pOffN);
                    addQuad4Up(mb, "bldg_asphalt_patch",
                               {a0.x, hfn(a0.x, a0.z) - 0.004, a0.z}, {b0.x, hfn(b0.x, b0.z) - 0.008, b0.z},
                               {b1.x, hfn(b1.x, b1.z) - 0.008, b1.z}, {a1.x, hfn(a1.x, a1.z) - 0.004, a1.z});
                }
            }
            if (sw > 0.2) {
                emitSegmentedCurb(curbEdge, curbOut, curbDrop, 0.002, 0.145, true, static_cast<int>(si));
                // Running-bond multi-tone granite tiled sidewalk paving (2–3 rows deep, dark mortar joints!)
                const int rows = std::max(2, static_cast<int>(std::round(sw / 0.92)));
                const double rw = sw / rows;
                for (size_t i = 0; i + 1 < pts.size(); ++i) {
                    const Vec2 e0 = curbEdge[i] + curbOut[i] * 0.19;
                    const Vec2 e1 = curbEdge[i + 1] + curbOut[i + 1] * 0.19;
                    const Vec2 o0 = curbEdge[i] + curbOut[i] * (0.19 + sw);
                    const Vec2 o1 = curbEdge[i + 1] + curbOut[i + 1] * (0.19 + sw);
                    const Vec2 mid = (e0 + e1 + o0 + o1) * 0.25;
                    if (isInsideAnyRoad(mid, static_cast<int>(si), 0.10)) continue;
                    // Continuous recessed dark mortar sub-base
                    addQuad4Up(mb, "bldg_paver_border",
                               {e0.x, hfn(e0.x, e0.z) + 0.115, e0.z}, {o0.x, hfn(o0.x, o0.z) + 0.115, o0.z},
                               {o1.x, hfn(o1.x, o1.z) + 0.115, o1.z}, {e1.x, hfn(e1.x, e1.z) + 0.115, e1.z});
                    for (int r = 0; r < rows; ++r) {
                        const double u0 = (r * rw + 0.025) / sw;
                        const double u1 = ((r + 1) * rw - 0.025) / sw;
                        const Vec2 q0 = lerp2(e0, o0, u0), q1 = lerp2(e0, o0, u1);
                        const Vec2 q2 = lerp2(e1, o1, u1), q3 = lerp2(e1, o1, u0);
                        // Slight longitudinal grout inset along segment
                        const Vec2 t0 = lerp2(q0, q3, 0.03), t3 = lerp2(q0, q3, 0.97);
                        const Vec2 t1 = lerp2(q1, q2, 0.03), t2 = lerp2(q1, q2, 0.97);
                        const char* pMat = (r == 0) ? "bldg_curb_light"
                                         : kPaverMats[hash3(static_cast<int>(i), r, side + 3, spec.seed + si) % 3];
                        addQuad4Up(mb, pMat,
                                   {t0.x, hfn(t0.x, t0.z) + 0.140, t0.z}, {t1.x, hfn(t1.x, t1.z) + 0.140, t1.z},
                                   {t2.x, hfn(t2.x, t2.z) + 0.140, t2.z}, {t3.x, hfn(t3.x, t3.z) + 0.140, t3.z});
                    }
                    // On steeper slopes (>10%), add crisp vertical outer retaining curb backing along the sidewalk back edge
                    const double outerY0 = hfn(o0.x, o0.z), outerY1 = hfn(o1.x, o1.z);
                    if (std::abs(outerY1 - outerY0) > 0.14) {
                        addOrientedPrism(mb, "bldg_concrete_dark",
                                         {o0.x, outerY0 + 0.16, o0.z}, {o0.x + curbOut[i].x * 0.18, outerY0 + 0.16, o0.z + curbOut[i].z * 0.18},
                                         {o1.x + curbOut[i + 1].x * 0.18, outerY1 + 0.16, o1.z + curbOut[i + 1].z * 0.18}, {o1.x, outerY1 + 0.16, o1.z},
                                         outerY0 - 0.55, outerY1 - 0.55);
                    }
                }
            }

            // Parking bay stall dividers, wheel-stop bumpers & blue accessible stall (with adjacent curb ramp!)
            if (hasPark) {
                const double usable = segLen - 2.0 * (parkMargin + 1.4);
                if (!isAngled) {
                    const double stallL = 5.2;
                    const int nStalls = std::max(1, static_cast<int>(std::floor(usable / stallL)));
                    for (int k = 0; k <= nStalls; ++k) {
                        const double ds = parkMargin + 1.4 + k * stallL;
                        const auto a = evalPolylineAtS(pts, s0 + ds);
                        const Vec2 outN = rightPerp(a.t) * static_cast<double>(side);
                        const Vec2 p0 = a.p + outN * (hw + 0.08), p1 = a.p + outN * (hw + parkDepth - 0.08);
                        addQuad4Up(mb, "bldg_road_stripe",
                                   {p0.x - a.t.x * 0.06, hfn(p0.x, p0.z) + 0.014, p0.z - a.t.z * 0.06},
                                   {p1.x - a.t.x * 0.06, hfn(p1.x, p1.z) + 0.014, p1.z - a.t.z * 0.06},
                                   {p1.x + a.t.x * 0.06, hfn(p1.x, p1.z) + 0.014, p1.z + a.t.z * 0.06},
                                   {p0.x + a.t.x * 0.06, hfn(p0.x, p0.z) + 0.014, p0.z + a.t.z * 0.06});
                        if (k < nStalls) {
                            const auto mA = evalPolylineAtS(pts, s0 + ds + stallL * 0.5);
                            const Vec2 mOut = rightPerp(mA.t) * static_cast<double>(side);
                            // Dashed outer longitudinal bay line
                            const Vec2 b0 = a.p + outN * (hw + 0.08), b1 = evalPolylineAtS(pts, s0 + ds + stallL).p + outN * (hw + 0.08);
                            addQuad4Up(mb, "bldg_road_stripe",
                                       {b0.x, hfn(b0.x, b0.z) + 0.014, b0.z}, {b1.x, hfn(b1.x, b1.z) + 0.014, b1.z},
                                       {b1.x + outN.x * 0.09, hfn(b1.x, b1.z) + 0.014, b1.z + outN.z * 0.09},
                                       {b0.x + outN.x * 0.09, hfn(b0.x, b0.z) + 0.014, b0.z + outN.z * 0.09});
                            // First stall is an ADA blue accessible parking bay + crisp white border + dropped ramp!
                            if (k == 0) {
                                const Vec2 c = mA.p + mOut * (hw + parkDepth * 0.5);
                                const double cy = hfn(c.x, c.z) + 0.013;
                                const Vec2 uT = mA.t * (stallL * 0.36), uO = mOut * (parkDepth * 0.34);
                                addQuad4Up(mb, "bldg_parking_blue",
                                           {c.x - uT.x - uO.x, cy, c.z - uT.z - uO.z}, {c.x + uT.x - uO.x, cy, c.z + uT.z - uO.z},
                                           {c.x + uT.x + uO.x, cy, c.z + uT.z + uO.z}, {c.x - uT.x + uO.x, cy, c.z - uT.z + uO.z});
                                addQuad4Up(mb, "bldg_precast_white",
                                           {c.x - mA.t.x * 0.32 - mOut.x * 0.32, cy + 0.004, c.z - mA.t.z * 0.32 - mOut.z * 0.32},
                                           {c.x + mA.t.x * 0.32 - mOut.x * 0.32, cy + 0.004, c.z + mA.t.z * 0.32 - mOut.z * 0.32},
                                           {c.x + mA.t.x * 0.32 + mOut.x * 0.32, cy + 0.004, c.z + mA.t.z * 0.32 + mOut.z * 0.32},
                                           {c.x - mA.t.x * 0.32 + mOut.x * 0.32, cy + 0.004, c.z - mA.t.z * 0.32 + mOut.z * 0.32});
                                const Vec2 signP = mA.p + mOut * (hw + parkDepth + 0.55);
                                addStreetSignPost(mb, signP.x, hfn(signP.x, signP.z) + 0.145, signP.z, std::atan2(-mOut.x, -mOut.z), 2);
                                if (sw > 1.2) addCurbRampADA(mb, mA.p + mOut * (hw + parkDepth), mOut * -1.0, hfn, 1.35, 0.95);
                            }
                        }
                    }
                    // Parking pay-station kiosk next to the parallel stalls
                    const auto kp = evalPolylineAtS(pts, s0 + segLen * 0.5);
                    const Vec2 kOut = rightPerp(kp.t) * static_cast<double>(side);
                    const Vec2 kPos = kp.p + kOut * (hw + parkDepth + 0.65);
                    if (sw > 1.1 && !isInsideAnyRoad(kPos, static_cast<int>(si), 0.1)) {
                        addParkingPayStation(mb, kPos.x, hfn(kPos.x, kPos.z) + 0.145, kPos.z, std::atan2(-kOut.x, -kOut.z));
                    }
                } else {
                    // 45-degree angled echelon parking stalls w/ concrete wheel-stop bumpers!
                    const double stallPitch = 3.15;
                    const int nStalls = std::max(1, static_cast<int>(std::floor((usable - 1.5) / stallPitch)));
                    for (int k = 0; k <= nStalls; ++k) {
                        const double ds = parkMargin + 1.4 + k * stallPitch;
                        const auto a = evalPolylineAtS(pts, s0 + ds);
                        const Vec2 outN = rightPerp(a.t) * static_cast<double>(side);
                        const Vec2 angDir = norm2(outN * 0.78 + a.t * 0.62);
                        const Vec2 p0 = a.p + outN * (hw + 0.08);
                        const Vec2 p1 = p0 + angDir * (parkDepth * 1.18);
                        const Vec2 pSide = rightPerp(angDir) * 0.06;
                        addQuad4Up(mb, "bldg_road_stripe",
                                   {p0.x - pSide.x, hfn(p0.x, p0.z) + 0.015, p0.z - pSide.z},
                                   {p1.x - pSide.x, hfn(p1.x, p1.z) + 0.015, p1.z - pSide.z},
                                   {p1.x + pSide.x, hfn(p1.x, p1.z) + 0.015, p1.z + pSide.z},
                                   {p0.x + pSide.x, hfn(p0.x, p0.z) + 0.015, p0.z + pSide.z});
                        if (k < nStalls) {
                            const Vec2 wc = p0 + a.t * (stallPitch * 0.48) + angDir * (parkDepth * 0.88);
                            const double wy = hfn(wc.x, wc.z) + 0.06;
                            mb.pushTRS({wc.x, wy, wc.z}, {0, std::atan2(angDir.x, angDir.z), 0});
                            mb.addBoxI(k == 0 ? "bldg_parking_blue" : "bldg_concrete_light", 1.55, 0.13, 0.18, 0, 0, 0);
                            mb.pop();
                        }
                    }
                }
            }

            // Stormwater drain grates tucked into the concrete gutter pan (every ~12 m)
            for (double ds = 3.6; ds < segLen - 3.2; ds += 12.0) {
                const auto a = evalPolylineAtS(pts, s0 + ds);
                const Vec2 outN = rightPerp(a.t) * static_cast<double>(side);
                if (hasPark && ds > parkMargin && ds < segLen - parkMargin) continue;
                const Vec2 gp = a.p + outN * (hw - 0.22);
                addDrainGrate(mb, gp.x, hfn(gp.x, gp.z) - 0.008, gp.z, std::atan2(outN.x, outN.z), sw > 0.2);
            }

            // Strictly upright city props distributed gracefully along the sidewalk!
            if (sp.hasProps && sw >= 1.5 && segLen >= 7.5) {
                int propIdx = 0;
                for (double ds = 4.6; ds < segLen - 3.8; ds += 6.2, ++propIdx) {
                    const auto a = evalPolylineAtS(pts, s0 + ds);
                    const Vec2 outN = rightPerp(a.t) * static_cast<double>(side);
                    const bool inPark = hasPark && ds > parkMargin - 0.6 && ds < segLen - parkMargin + 0.6;
                    const double pShift = inPark ? parkDepth : 0.0;
                    const Vec2 pp = a.p + outN * (hw + pShift + std::min(0.68, sw * 0.34));
                    if (isInsideAnyRoad(pp, static_cast<int>(si), 0.25)) continue;
                    if (std::abs(pp.x) > spec.halfExtent - 2.2 || std::abs(pp.z) > spec.halfExtent - 2.2) continue;
                    const double py = hfn(pp.x, pp.z) + 0.145;
                    const double yawRoad = std::atan2(-outN.x, -outN.z);
                    const int slot = (propIdx + static_cast<int>(si) * 2 + (side > 0 ? 1 : 0)) % 6;
                    if (slot == 0) {
                        addStreetLampCurved(mb, pp.x, py, pp.z, yawRoad, 6.1, 1.75);
                    } else if (slot == 1 && !inPark && spec.emitBusShelter && !placedBusShelter && sw >= 2.1 && segLen >= 13.0) {
                        const Vec2 bp = a.p + outN * (hw + pShift + sw * 0.56);
                        addBusShelter(mb, bp.x, hfn(bp.x, bp.z) + 0.145, bp.z, yawRoad);
                        placedBusShelter = true;
                    } else if (slot == 2) {
                        addParkBench(mb, pp.x + outN.x * 0.45, py, pp.z + outN.z * 0.45, yawRoad);
                    } else if (slot == 3) {
                        addFireHydrant(mb, pp.x, py, pp.z, yawRoad);
                    } else if (slot == 4 && spec.emitTrees && sw >= 2.1) {
                        addStreetTreePit(mb, pp.x + outN.x * 0.35, py, pp.z + outN.z * 0.35, 0.88 + ((propIdx + si) % 3) * 0.08, spec.seed + propIdx * 19 + si * 7);
                    } else {
                        if ((propIdx + si) % 3 == 0) addStreetBikeRack(mb, pp.x + outN.x * 0.42, py, pp.z + outN.z * 0.42, yawRoad, 3);
                        else if ((propIdx + si) % 3 == 1) addTrashBin(mb, pp.x, py, pp.z, yawRoad);
                        else addUtilityCabinet(mb, pp.x + outN.x * 0.55, py, pp.z + outN.z * 0.55, yawRoad);
                        addSidewalkHandhole(mb, pp.x + a.t.x * 1.6, hfn(pp.x + a.t.x * 1.6, pp.z + a.t.z * 1.6) + 0.135, pp.z + a.t.z * 1.6, yawRoad);
                    }
                }
            }
        }
    }

    // 8. Emit real 3D potholes into toggleable `Potholes_Light` and `Potholes_Extra` child nodes!
    // Deterministic permutation of candidate spots so potholes spread nicely across the whole network
    const int totalPots = spec.potholesLight + spec.potholesExtra;
    for (int k = 0; k < totalPots && !potCands.empty(); ++k) {
        const size_t idx = (static_cast<size_t>(k) * 3 + hash3(k, 5, 9, spec.seed)) % potCands.size();
        const auto cand = potCands[idx];
        potCands.erase(potCands.begin() + static_cast<std::ptrdiff_t>(idx));
        const double rx = 0.46 + (hash3(k, 1, 2, spec.seed) % 35) * 0.012;
        const double rz = 0.36 + (hash3(k, 3, 4, spec.seed) % 28) * 0.011;
        const bool wet = spec.wetPuddles && ((k % 3) != 1);
        MeshBuilder& target = (k < spec.potholesLight) ? potLightNode.mesh : potExtraNode.mesh;
        addPothole3D(target, cand.p.x, cand.p.z, rx, rz, cand.yaw + (k % 5) * 0.25, wet, hfn, spec.seed + k * 97);
    }

    // 9. Emit toggleable `RoadSplineViz` overlay (cyan spline ribbons + amber N-way junction hub beacons!)
    if (spec.emitSplineViz) {
        for (size_t i = 0; i < nSp; ++i) {
            const auto& pts = curves[i];
            for (size_t k = 0; k + 1 < pts.size(); k += 2) {
                const size_t kn = std::min(pts.size() - 1, k + 2);
                const Vec3 a{pts[k].p.x, hfn(pts[k].p.x, pts[k].p.z) + 0.65, pts[k].p.z};
                const Vec3 b{pts[kn].p.x, hfn(pts[kn].p.x, pts[kn].p.z) + 0.65, pts[kn].p.z};
                splineVizNode.mesh.addBar4("bldg_spline_cyan", a, b, 0.095, true);
            }
            // Control-point vertical pins
            for (const Vec2& cp : spec.splines[i].ctrl) {
                const double cy = hfn(cp.x, cp.z);
                splineVizNode.mesh.addCylinder("bldg_spline_cyan", 0.22, 0.22, 0.85, 6, cp.x, cy + 0.42, cp.z);
            }
        }
        for (const auto& hub : hubs) {
            if (hub.arms.size() < 2) continue;
            const double hy = hfn(hub.pos.x, hub.pos.z);
            const double r = 0.55 + hub.arms.size() * 0.14;
            splineVizNode.mesh.addCylinder("bldg_spline_hub", r, r * 0.72, 1.45, 8, hub.pos.x, hy + 0.75, hub.pos.z);
        }
    }

    res.root.children.push_back(std::move(potLightNode));
    res.root.children.push_back(std::move(potExtraNode));
    res.root.children.push_back(std::move(splineVizNode));
    return res;
}

// ---------------------------------------------------------------------------
// Stepped Concrete Retaining Wall Helper (for sloped/hillside building terraces)
// ---------------------------------------------------------------------------
inline void addRetainingWall(MeshBuilder& mb, const Vec2& a, const Vec2& b, double topY, const HeightFn& hfn, bool guardrail = true) {
    const Vec2 d = norm2(b - a);
    const Vec2 p = rightPerp(d) * 0.22;
    const double len = len2(b - a);
    const int segs = std::max(1, static_cast<int>(std::ceil(len / 2.5)));
    for (int i = 0; i < segs; ++i) {
        const Vec2 q0 = lerp2(a, b, static_cast<double>(i) / segs);
        const Vec2 q1 = lerp2(a, b, static_cast<double>(i + 1) / segs);
        const double b0 = hfn(q0.x, q0.z) - 0.35;
        const double b1 = hfn(q1.x, q1.z) - 0.35;
        if (topY <= std::min(b0, b1) + 0.25) continue;
        addOrientedPrism(mb, "bldg_concrete_slab",
                         {q0.x - p.x, topY, q0.z - p.z}, {q0.x + p.x, topY, q0.z + p.z},
                         {q1.x + p.x, topY, q1.z + p.z}, {q1.x - p.x, topY, q1.z - p.z}, b0, b1);
        addOrientedPrism(mb, "bldg_curb_light",
                         {q0.x - p.x * 1.25, topY + 0.14, q0.z - p.z * 1.25}, {q0.x + p.x * 1.25, topY + 0.14, q0.z + p.z * 1.25},
                         {q1.x + p.x * 1.25, topY + 0.14, q1.z + p.z * 1.25}, {q1.x - p.x * 1.25, topY + 0.14, q1.z - p.z * 1.25}, topY - 0.02, topY - 0.02);
        if (guardrail) {
            mb.addBar4("bldg_scaffold_galv", {q0.x, topY + 0.14, q0.z}, {q0.x, topY + 1.05, q0.z}, 0.028, true);
            mb.addBar4("bldg_scaffold_galv", {q0.x, topY + 1.02, q0.z}, {q1.x, topY + 1.02, q1.z}, 0.026, true);
            mb.addBar4("bldg_scaffold_galv", {q0.x, topY + 0.62, q0.z}, {q1.x, topY + 0.62, q1.z}, 0.020, true);
        }
    }
}

} // namespace frontier::bldg
