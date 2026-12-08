/*====================================================================================================================================
                                                    CARRIERTRACKARENABUILDER.JS
====================================================================================================================================*/
// Procedural 1:1 SI-metric Naval Supercarrier Motorsport Training Arena ("CVN-74" Open-Ocean Flight-Deck Circuit).
// Modeled on Nimitz-class nuclear supercarrier naval architecture (CVN-74 USS John C. Stennis) & the iconic carrier racetrack:
//   - 212m x 58m asymmetric warship on living open Pacific Ocean (y = -13.5m freeboard) with 28-station flared Haze-Grey hull,
//     submerged anti-fouling red lower hull + bulbous bow, matte-black waterline boot-topping, 22 heavy under-deck cantilevered
//     sponson structural ribs, 3 recessed open Hangar Bay portals with warm interior lighting, 3 lowered deck-edge aircraft
//     elevators with diagonal steel support trusses, twin bow stockless anchors, 56 white MK-6 life-raft canisters along full
//     perimeter catwalks & safety-net frames, 3 Phalanx CIWS + RAM sponsons, and port IFLOLS "Meatball" LSO platform.
//   - 5-tier stepped Starboard Island Superstructure with 16-deg outward-slanted multi-mullion Navigation Bridge, Flag Bridge &
//     Pri-Fly glasshouse, shadowed white "74" numerals on port & starboard faces, 4 spherical AN/WSC-6 SATCOM radomes, planar
//     AN/SPS-48E & AN/SPS-49 radars, X-braced 4-chord lattice radar mast, yardarms, and tilted deck-edge HF whip antennas.
//   - Zero aircraft: full closed-loop 9.2m FIA motorsport training circuit (~378m lap) with dynamic rubbered-in racing groove,
//     tire drift marks in Bow Hairpin & Port Sponson Esses, crisp white track edges, 3D beveled red/white FIA rumble kerbs,
//     150m/100m/50m braking boards, TecPro barriers, 4-chord box-truss Start/Finish gantry, P1-P6 grid boxes & Island Pit Lane.

import { StudioMeshBuilder, computeFlatNormal } from "./StudioProceduralSurface.js";
import { StudioMaterialCode } from "../Levels/StudioMaterialPalette.js";

const TAU = Math.PI * 2.0;

class CarrierBuilder extends StudioMeshBuilder {
  constructor() {
    super("CVN74");
  }
  addTri(a, b, c, matSlot) {
    const n = computeFlatNormal(a, b, c);
    this.pushTri(a, b, c, n, n, n, matSlot);
  }
  addQuad(a, b, c, d, matSlot) {
    this.addQuadFlat(a, b, c, d, matSlot);
  }
  addBox(x0, x1, y0, y1, z0, z1, matSlot) {
    const cx = 0.5 * (x0 + x1), cy = 0.5 * (y0 + y1), cz = 0.5 * (z0 + z1);
    const hx = 0.5 * Math.abs(x1 - x0), hy = 0.5 * Math.abs(y1 - y0), hz = 0.5 * Math.abs(z1 - z0);
    super.addBox([cx, cy, cz], [hx, hy, hz], matSlot);
  }
  addCylinderY(cx, cz, radius, y0, y1, segs, matSlot) {
    super.addTube([cx, y0, cz], [cx, y1, cz], radius, radius, segs, matSlot, true);
  }
}

export const CARRIER_OCEAN_Y = -13.5;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function clamp01(t) {
  return t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3.0 - 2.0 * t);
}

function piecewiseSmooth(z, knots) {
  if (z <= knots[0][0]) return knots[0][1];
  for (let i = 0; i + 1 < knots.length; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z <= z1) {
      const t = clamp01((z - z0) / Math.max(1e-6, z1 - z0));
      const s = t * t * (3.0 - 2.0 * t);
      return lerp(v0, v1, 0.74 * t + 0.26 * s);
    }
  }
  return knots[knots.length - 1][1];
}

/*------------------------------------------------------------------------------------------------------------------------------------
  1:1 NIMITZ-INSPIRED FLIGHT DECK & WATERLINE HULL PROFILES (z in [-104 .. +102], -Z = Hurricane Bow, +Z = Stern Fantail)
------------------------------------------------------------------------------------------------------------------------------------*/
const PORT_DECK_KNOTS = [
  [-102.0,  -9.6],
  [ -82.0, -14.8],
  [ -62.0, -20.2],
  [ -46.0, -28.4], // Forward corner of angled landing deck sponson
  [ -16.0, -30.8], // Maximum port angled-deck overhang (-30.8m vs -16.8m waterline!)
  [  28.0, -25.2], // ~9-deg angled recovery waist taper
  [  62.0, -20.2],
  [  86.0, -16.8],
  [ 100.0, -13.8],
];

const STARBOARD_DECK_KNOTS = [
  [-102.0,   9.6],
  [ -80.0,  16.2],
  [ -56.0,  23.6],
  [ -40.0,  26.4], // Forward Elevator #1 & Pit Apron
  [  48.0,  26.4], // Island Superstructure & Aft Elevator #2
  [  74.0,  21.8],
  [  90.0,  17.4],
  [ 100.0,  13.8],
];

export function evalCarrierPortDeckX(z) {
  return piecewiseSmooth(z, PORT_DECK_KNOTS);
}

export function evalCarrierStarboardDeckX(z) {
  return piecewiseSmooth(z, STARBOARD_DECK_KNOTS);
}

/**
 * Exact waterline half-beam matching `CarrierWaterlineHalfBeamWgsl(z)` in `CommonMathBvh4.wgsl` 1:1!
 */
export function evalCarrierWaterlineHalfBeam(z) {
  const u = clamp01((z + 104.0) / 206.0);
  const bowGrow = Math.pow(Math.sin(Math.min(1.0, u / 0.38) * (Math.PI * 0.5)), 0.82);
  const sternTaper = 1.0 - 0.19 * smoothstep(0.76, 1.0, u);
  return 0.55 + 16.25 * bowGrow * sternTaper;
}

/**
 * Clamps WASD drivable Hero Vehicle safely inside the flight deck boundary and outside the Island & Pit Wall.
 */
export function clampCarrierDeckDrivePosition(x, z) {
  const cz = clamp(z, -97.5, 95.5);
  const minX = evalCarrierPortDeckX(cz) + 2.4;
  const maxX = evalCarrierStarboardDeckX(cz) - 2.4;
  let cx = clamp(x, minX, maxX);

  // Starboard Island Superstructure exclusion box (x in [18.6 .. 26.2], z in [-13.5 .. +19.5])
  if (cz > -14.8 && cz < 20.8 && cx > 17.2) {
    cx = 17.2;
  }
  return [cx, cz];
}

/*------------------------------------------------------------------------------------------------------------------------------------
  CLOSED CATMULL-ROM FIA CARRIER CIRCUIT (~378m Lap, 9.2m Track Width)
------------------------------------------------------------------------------------------------------------------------------------*/
// Counter-clockwise closed loop:
//   Main Straight (+X = 4.6, heading -Z past Start/Finish Gantry at z = +8.0 & Pit Wall) ->
//   150m/100m/50m Braking Zone -> Turn 1-2 Hurricane Bow Cliff Hairpin (z = -87.5) ->
//   Turn 3-4 Port Angled-Deck Sponson Drift Esses (x = -21.8) ->
//   Turn 5-6 Stern Fantail Double-Apex Sweeper (z = +83.5) -> Main Straight!
const CARRIER_TRACK_WAYPOINTS = [
  [  4.60,  56.0], // Main Straight South Exit
  [  4.60,  16.0], // Starting Grid Zone
  [  4.60, -24.0], // Mid Main Straight (beside Island '74' & Pit Lane)
  [  4.60, -64.0], // Heavy Braking Zone (150m / 100m / 50m boards)
  [  2.40, -83.5], // Turn 1 Entry
  [ -2.40, -87.5], // Bow Cliff Hairpin Apex (meters from raked bow edge above bow spray!)
  [ -7.85, -78.5], // Turn 2 Exit
  [-12.80, -59.0], // Bow-to-Waist Transition Chute
  [-20.40, -36.5], // Turn 3 Outer Port Angled-Deck Sponson Apex (cantilevered over ocean!)
  [-19.80, -14.0], // Port Sponson Drift Switchback
  [-12.60,   7.5], // Turn 4 Inner Chicane Apex
  [-16.40,  31.0], // Aft Waist Sweeper
  [-12.20,  57.0], // Approach to Fantail
  [ -6.60,  77.5], // Turn 5 Fantail Entry
  [ -0.60,  83.0], // Stern Fantail Apex
  [  4.10,  75.5], // Turn 6 Slingshot onto Main Straight
];

function catmullRom2(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2.0 * p1[0]) + (-p0[0] + p2[0]) * t + (2.0 * p0[0] - 5.0 * p1[0] + 4.0 * p2[0] - p3[0]) * t2 + (-p0[0] + 3.0 * p1[0] - 3.0 * p2[0] + p3[0]) * t3),
    0.5 * ((2.0 * p1[1]) + (-p0[1] + p2[1]) * t + (2.0 * p0[1] - 5.0 * p1[1] + 4.0 * p2[1] - p3[1]) * t2 + (-p0[1] + 3.0 * p1[1] - 3.0 * p2[1] + p3[1]) * t3),
  ];
}

export function sampleClosedCarrierTrack(sampleCount = 320) {
  const N = CARRIER_TRACK_WAYPOINTS.length;
  const raw = [];
  const denseCount = sampleCount * 4;
  for (let i = 0; i < denseCount; i++) {
    const u = (i / denseCount) * N;
    const seg = Math.floor(u) % N;
    const t = u - Math.floor(u);
    const p0 = CARRIER_TRACK_WAYPOINTS[(seg + N - 1) % N];
    const p1 = CARRIER_TRACK_WAYPOINTS[seg];
    const p2 = CARRIER_TRACK_WAYPOINTS[(seg + 1) % N];
    const p3 = CARRIER_TRACK_WAYPOINTS[(seg + 2) % N];
    raw.push(catmullRom2(p0, p1, p2, p3, t));
  }

  const cumLen = new Float64Array(denseCount + 1);
  for (let i = 0; i < denseCount; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % denseCount];
    cumLen[i + 1] = cumLen[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const totalLength = cumLen[denseCount];

  // Uniform arc-length resample
  const pts = [];
  let cursor = 0;
  for (let s = 0; s < sampleCount; s++) {
    const targetS = (s / sampleCount) * totalLength;
    while (cursor + 1 < denseCount && cumLen[cursor + 1] < targetS) cursor++;
    const segLen = Math.max(1e-6, cumLen[cursor + 1] - cumLen[cursor]);
    const f = clamp01((targetS - cumLen[cursor]) / segLen);
    const a = raw[cursor];
    const b = raw[(cursor + 1) % denseCount];
    pts.push({ x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), s: targetS });
  }

  // Compute tangent, outward right/left normals, and signed curvature kappa
  for (let i = 0; i < sampleCount; i++) {
    const prev = pts[(i + sampleCount - 1) % sampleCount];
    const next = pts[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1.0;
    const tx = dx / len;
    const tz = dz / len;
    // Right-hand perpendicular in XZ when looking along (tx, tz) with +Y up: (-tz, tx)
    pts[i].tx = tx;
    pts[i].tz = tz;
    pts[i].rx = -tz;
    pts[i].rz = tx;
  }

  const ds = totalLength / sampleCount;
  for (let i = 0; i < sampleCount; i++) {
    const prev = pts[(i + sampleCount - 2) % sampleCount];
    const next = pts[(i + 2) % sampleCount];
    const dtx = next.tx - prev.tx;
    const dtz = next.tz - prev.tz;
    // Signed curvature (+ = curving right, - = curving left)
    pts[i].curvature = (dtx * pts[i].rx + dtz * pts[i].rz) / Math.max(0.2, 4.0 * ds);
  }
  return { points: pts, totalLength, step: ds };
}

/*------------------------------------------------------------------------------------------------------------------------------------
  GEOMETRY HELPERS (ORIENTED BOXES, STRUTS, GEODESIC RADOMES, 7-SEGMENT HULL NUMERALS)
------------------------------------------------------------------------------------------------------------------------------------*/
function addStrut3D(B, p0, p1, radius, mat) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const dir = [dx / len, dy / len, dz / len];
  const ref = Math.abs(dir[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  let ux = ref[1] * dir[2] - ref[2] * dir[1];
  let uy = ref[2] * dir[0] - ref[0] * dir[2];
  let uz = ref[0] * dir[1] - ref[1] * dir[0];
  const ul = Math.hypot(ux, uy, uz) || 1.0;
  ux = (ux / ul) * radius; uy = (uy / ul) * radius; uz = (uz / ul) * radius;
  const vx = (dir[1] * uz - dir[2] * uy);
  const vy = (dir[2] * ux - dir[0] * uz);
  const vz = (dir[0] * uy - dir[1] * ux);

  const c0 = [
    [p0[0] - ux - vx, p0[1] - uy - vy, p0[2] - uz - vz],
    [p0[0] + ux - vx, p0[1] + uy - vy, p0[2] + uz - vz],
    [p0[0] + ux + vx, p0[1] + uy + vy, p0[2] + uz + vz],
    [p0[0] - ux + vx, p0[1] - uy + vy, p0[2] - uz + vz],
  ];
  const c1 = [
    [p1[0] - ux - vx, p1[1] - uy - vy, p1[2] - uz - vz],
    [p1[0] + ux - vx, p1[1] + uy - vy, p1[2] + uz - vz],
    [p1[0] + ux + vx, p1[1] + uy + vy, p1[2] + uz + vz],
    [p1[0] - ux + vx, p1[1] - uy + vy, p1[2] - uz + vz],
  ];
  for (let s = 0; s < 4; s++) {
    const n = (s + 1) & 3;
    B.addQuad(c0[s], c0[n], c1[n], c1[s], mat);
  }
}

function addUvSphere(B, cx, cy, cz, rx, ry, rz, uSegs, vSegs, mat, yClipMin = -1e9) {
  for (let iv = 0; iv < vSegs; iv++) {
    const v0 = (iv / vSegs) * Math.PI;
    const v1 = ((iv + 1) / vSegs) * Math.PI;
    const y0 = cy + Math.cos(v0) * ry;
    const y1 = cy + Math.cos(v1) * ry;
    if (y0 < yClipMin && y1 < yClipMin) continue;
    const r0 = Math.sin(v0);
    const r1 = Math.sin(v1);
    for (let iu = 0; iu < uSegs; iu++) {
      const u0 = (iu / uSegs) * TAU;
      const u1 = ((iu + 1) / uSegs) * TAU;
      const p00 = [cx + Math.cos(u0) * r0 * rx, Math.max(yClipMin, y0), cz + Math.sin(u0) * r0 * rz];
      const p10 = [cx + Math.cos(u1) * r0 * rx, Math.max(yClipMin, y0), cz + Math.sin(u1) * r0 * rz];
      const p11 = [cx + Math.cos(u1) * r1 * rx, Math.max(yClipMin, y1), cz + Math.sin(u1) * r1 * rz];
      const p01 = [cx + Math.cos(u0) * r1 * rx, Math.max(yClipMin, y1), cz + Math.sin(u0) * r1 * rz];
      if (iv === 0) {
        B.addTri(p00, p11, p01, mat);
      } else if (iv === vSegs - 1) {
        B.addTri(p00, p10, p11, mat);
      } else {
        B.addQuad(p00, p10, p11, p01, mat);
      }
    }
  }
}

/**
 * Renders bold US Navy hull numerals "74" onto an arbitrary 3D plane (origin + uRight * u + vUp * v + outN * relief).
 */
function addHull74Graphic(B, origin, uRight, vUp, outN, height, matMain, matShadow = null) {
  const wDigit = height * 0.48;
  const stroke = height * 0.125;
  const gap = height * 0.16;

  const emitRect = (u0, v0, u1, v1, lift, mat) => {
    const pt = (u, v) => [
      origin[0] + uRight[0] * u + vUp[0] * v + outN[0] * lift,
      origin[1] + uRight[1] * u + vUp[1] * v + outN[1] * lift,
      origin[2] + uRight[2] * u + vUp[2] * v + outN[2] * lift,
    ];
    B.addQuad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), mat);
  };

  const emitPoly = (uvQuad, lift, mat) => {
    const pts = uvQuad.map(([u, v]) => [
      origin[0] + uRight[0] * u + vUp[0] * v + outN[0] * lift,
      origin[1] + uRight[1] * u + vUp[1] * v + outN[1] * lift,
      origin[2] + uRight[2] * u + vUp[2] * v + outN[2] * lift,
    ]);
    B.addQuad(pts[0], pts[1], pts[2], pts[3], mat);
  };

  const drawLayer = (du, dv, lift, mat) => {
    // Digit '7' on left: [-wDigit - gap*0.5 .. -gap*0.5]
    const x7L = -wDigit - gap * 0.5 + du;
    const x7R = -gap * 0.5 + du;
    emitRect(x7L, height - stroke + dv, x7R, height + dv, lift, mat); // Top horizontal bar
    emitRect(x7L, height * 0.74 + dv, x7L + stroke * 0.9, height - stroke + dv, lift, mat); // Navy serif drop
    emitPoly([
      [x7L + wDigit * 0.24, 0.0 + dv],
      [x7L + wDigit * 0.24 + stroke * 1.12, 0.0 + dv],
      [x7R, height - stroke + dv],
      [x7R - stroke * 1.12, height - stroke + dv],
    ], lift, mat); // Diagonal stem of '7'

    // Digit '4' on right: [+gap*0.5 .. +gap*0.5 + wDigit]
    const x4L = gap * 0.5 + du;
    const x4R = gap * 0.5 + wDigit + du;
    const stemU0 = x4R - stroke * 1.45;
    const stemU1 = stemU0 + stroke;
    const crossV = height * 0.34 + dv;
    emitRect(stemU0, 0.0 + dv, stemU1, height + dv, lift, mat); // Vertical post of '4'
    emitRect(x4L, crossV, x4R, crossV + stroke * 0.92, lift, mat); // Horizontal crossbar of '4'
    emitPoly([
      [x4L, crossV + stroke * 0.92],
      [x4L + stroke * 1.08, crossV + stroke * 0.92],
      [stemU1, height + dv],
      [stemU0, height + dv],
    ], lift, mat); // Diagonal ascender of '4'
  };

  if (matShadow !== null) {
    drawLayer(stroke * 0.34, -stroke * 0.34, 0.018, matShadow);
  }
  drawLayer(0.0, 0.0, 0.036, matMain);
}

/*------------------------------------------------------------------------------------------------------------------------------------
  1. NEAR-SHIP SHADOWED & REFLECTIVE PACIFIC OCEAN SURFACE (`MAT_FLAG_OCEAN_WATER`)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierOceanSurface(mats) {
  const B = new CarrierBuilder();
  // Graded grid out to +-440m at y = CARRIER_OCEAN_Y (-13.5m) so hull, sponsons & island cast crisp BVH4 shadows onto the sea,
  // handing off seamlessly at +-440m to the infinite analytical sea horizon in SurfelGiSpecularResolve.wgsl!
  const xs = [-440, -240, -130, -75, -45, -28, -14, 0, 14, 28, 45, 75, 130, 240, 440];
  const zs = [-440, -260, -155, -112, -80, -40, 0, 40, 80, 112, 155, 260, 440];
  const y = CARRIER_OCEAN_Y;
  for (let iz = 0; iz + 1 < zs.length; iz++) {
    const z0 = zs[iz], z1 = zs[iz + 1];
    for (let ix = 0; ix + 1 < xs.length; ix++) {
      const x0 = xs[ix], x1 = xs[ix + 1];
      B.addQuad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], mats.oceanWater);
    }
  }
  return B.finish();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  2. WARSHIP HULL, BULBOUS BOW, OPEN HANGAR BAYS, ELEVATORS & CANTILEVERED SPONSON RIBS (`castShadows = true`)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierWarshipHullSurface(mats) {
  const B = new CarrierBuilder();
  const C = StudioMaterialCode;

  // 28 Longitudinal Hull Stations from raked stem (z = -104m) to transom (z = +102m)
  const stationZs = [
    -104.0, -100.5, -96.0, -90.5, -84.0, -76.0, -67.0, -58.0, -49.0, -41.0,
    -33.0,  -25.0,  -17.0,  -9.0,  -1.0,   7.0,  15.0,  23.0,  31.0,  39.0,
     47.0,   56.0,   65.0,  74.0,  82.0,  89.5,  96.5, 102.0,
  ];

  // Hangar bay hull-side portal openings (recessed 6.4m deep into the ship!)
  // Starboard Bay #1: z in [-39 .. -21], Starboard Bay #2: z in [+25 .. +43], Port Bay #3: z in [+31 .. +47]
  const inStbdHangarPortal = (z0, z1) => {
    const zm = 0.5 * (z0 + z1);
    return (zm > -39.0 && zm < -21.0) || (zm > 25.0 && zm < 43.0);
  };
  const inPortHangarPortal = (z0, z1) => {
    const zm = 0.5 * (z0 + z1);
    return zm > 31.0 && zm < 47.0;
  };

  // Evaluate multi-knuckle cross-section half-breadths at each vertical level:
  //   yKeel  = -16.6m (submerged anti-fouling red lower hull visible through wave troughs)
  //   yBoot0 = -14.1m (bottom of black waterline boot-topping)
  //   yBoot1 = -12.3m (top of black waterline boot-topping)
  //   yMid   =  -7.4m (hangar deck sill level)
  //   ySpon  =  -1.35m (sponson / gallery-deck underside)
  //   yDeck  =   0.00m (flight deck edge fascia)
  function stationProfile(z) {
    const wl = evalCarrierWaterlineHalfBeam(z);
    const portDeck = evalCarrierPortDeckX(z);   // negative
    const stbdDeck = evalCarrierStarboardDeckX(z); // positive
    // Raked Hurricane Bow stem overhang: at z = -104, waterline is sharp while deck overhangs forward to z = -102
    const bowFactor = 1.0 - smoothstep(-104.0, -76.0, z);
    const portMid = lerp(-wl * 1.09, portDeck * 0.62, 0.36 + 0.34 * bowFactor);
    const stbdMid = lerp( wl * 1.09, stbdDeck * 0.62, 0.36 + 0.34 * bowFactor);
    const portSpon = portDeck + 0.45;
    const stbdSpon = stbdDeck - 0.45;
    return {
      z,
      wl,
      keelW: Math.max(0.35, wl * 0.84),
      bootTopW: wl * 1.04,
      portMid,
      stbdMid,
      portSpon,
      stbdSpon,
      portDeck,
      stbdDeck,
    };
  }

  const profs = stationZs.map(stationProfile);
  const yKeel = -16.6, yBoot0 = -14.1, yBoot1 = -12.3, yMid = -7.4, yHangarTop = -1.55, yDeck = -0.02;

  for (let i = 0; i + 1 < profs.length; i++) {
    const a = profs[i];
    const b = profs[i + 1];
    // Alternate subtle hull plating strake shade slightly for authentic welded plate definition
    const plateMat = (i & 1) === 0 ? mats.hazeGreyHull : mats.hazeGreyHullAlt;

    // 1. Submerged Oxide-Red Anti-Fouling Lower Hull (Port & Starboard)
    B.addQuad([-a.keelW, yKeel, a.z], [-b.keelW, yKeel, b.z], [-b.wl, yBoot0, b.z], [-a.wl, yBoot0, a.z], C.CherryRedTool);
    B.addQuad([ a.wl, yBoot0, a.z], [ b.wl, yBoot0, b.z], [ b.keelW, yKeel, b.z], [ a.keelW, yKeel, a.z], C.CherryRedTool);

    // 2. Matte-Black Waterline Boot-Topping Belt
    B.addQuad([-a.wl, yBoot0, a.z], [-b.wl, yBoot0, b.z], [-b.bootTopW, yBoot1, b.z], [-a.bootTopW, yBoot1, a.z], C.RubberMat);
    B.addQuad([ a.bootTopW, yBoot1, a.z], [ b.bootTopW, yBoot1, b.z], [ b.wl, yBoot0, b.z], [ a.wl, yBoot0, a.z], C.RubberMat);

    // 3. Lower Freeboard Hull Plating (Boot-Top -> Hangar Deck Sill y = -7.4m)
    B.addQuad([-a.bootTopW, yBoot1, a.z], [-b.bootTopW, yBoot1, b.z], [b.portMid, yMid, b.z], [a.portMid, yMid, a.z], plateMat);
    B.addQuad([ a.stbdMid, yMid, a.z], [ b.stbdMid, yMid, b.z], [ b.bootTopW, yBoot1, b.z], [ a.bootTopW, yBoot1, a.z], plateMat);

    // 4. Upper Hull / Hangar Freeboard Band (y = -7.4m -> y = -1.55m), skipping open Hangar Bay portals!
    if (!inPortHangarPortal(a.z, b.z)) {
      B.addQuad([a.portMid, yMid, a.z], [b.portMid, yMid, b.z], [b.portSpon, yHangarTop, b.z], [a.portSpon, yHangarTop, a.z], mats.hazeGreyHull);
    }
    if (!inStbdHangarPortal(a.z, b.z)) {
      B.addQuad([a.stbdSpon, yHangarTop, a.z], [b.stbdSpon, yHangarTop, b.z], [b.stbdMid, yMid, b.z], [a.stbdMid, yMid, a.z], mats.hazeGreyHull);
    }

    // 5. Cantilevered Sponson Underside Soffit & Flight-Deck Edge Fascia (y = -1.55m -> 0.0m)
    B.addQuad([a.portSpon, yHangarTop, a.z], [b.portSpon, yHangarTop, b.z], [b.portDeck, yDeck, b.z], [a.portDeck, yDeck, a.z], mats.hazeGreyDark);
    B.addQuad([a.stbdDeck, yDeck, a.z], [b.stbdDeck, yDeck, b.z], [b.stbdSpon, yHangarTop, b.z], [a.stbdSpon, yHangarTop, a.z], mats.hazeGreyDark);
  }

  // Forward Stem Closure & Submerged Hydrodynamic Bulbous Bow (z = -108.2 .. -95.0m)
  const pStem = profs[0];
  B.addQuad([-pStem.keelW, yKeel, pStem.z], [pStem.keelW, yKeel, pStem.z], [pStem.wl, yBoot0, pStem.z], [-pStem.wl, yBoot0, pStem.z], C.CherryRedTool);
  B.addQuad([-pStem.wl, yBoot0, pStem.z], [pStem.wl, yBoot0, pStem.z], [pStem.bootTopW, yBoot1, pStem.z], [-pStem.bootTopW, yBoot1, pStem.z], C.RubberMat);
  B.addQuad([-pStem.bootTopW, yBoot1, pStem.z], [pStem.bootTopW, yBoot1, pStem.z], [pStem.stbdMid, yMid, pStem.z], [pStem.portMid, yMid, pStem.z], mats.hazeGreyHull);
  // Hurricane Bow enclosed ramp below flight deck (-104 -> -102m)
  B.addQuad([pStem.portMid, yMid, pStem.z], [pStem.stbdMid, yMid, pStem.z], [9.6, yDeck, -102.0], [-9.6, yDeck, -102.0], mats.hazeGreyHull);
  addUvSphere(B, 0.0, -14.8, -104.2, 2.55, 1.95, 5.4, 14, 8, C.CherryRedTool);

  // Stern Transom & Recessed Fantail Mooring Gallery (z = +102m)
  const pStern = profs[profs.length - 1];
  B.addQuad([pStern.keelW, yKeel, pStern.z], [-pStern.keelW, yKeel, pStern.z], [-pStern.wl, yBoot0, pStern.z], [pStern.wl, yBoot0, pStern.z], C.CherryRedTool);
  B.addQuad([pStern.wl, yBoot0, pStern.z], [-pStern.wl, yBoot0, pStern.z], [-pStern.bootTopW, yBoot1, pStern.z], [pStern.bootTopW, yBoot1, pStern.z], C.RubberMat);
  B.addQuad([pStern.bootTopW, yBoot1, pStern.z], [-pStern.bootTopW, yBoot1, pStern.z], [pStern.portMid, yMid, pStern.z], [pStern.stbdMid, yMid, pStern.z], mats.hazeGreyHull);
  // Recessed stern mooring gallery cavity (y = -7.4 .. -2.1m) + structural mullions
  B.addBox(-11.5, 11.5, -7.4, -7.0, 97.5, 102.0, mats.nonSkidDeck);
  B.addBox(-11.8, 11.8, -7.4, -1.5, 97.2, 97.6, mats.hazeGreyDark);
  B.addBox(-13.8, -11.4, -7.4, -0.02, 99.6, 102.0, mats.hazeGreyHull);
  B.addBox( 11.4,  13.8, -7.4, -0.02, 99.6, 102.0, mats.hazeGreyHull);
  B.addBox(-13.8,  13.8, -2.0, -0.02, 99.6, 100.2, mats.hazeGreyHull);
  for (const mx of [-6.5, 0.0, 6.5]) {
    B.addBox(mx - 0.35, mx + 0.35, -7.2, -2.0, 99.5, 100.3, mats.hazeGreyDark);
  }
  // Stern Transom "74" Hull Numeral
  addHull74Graphic(B, [9.2, -5.6, 102.05], [-1, 0, 0], [0, 1, 0], [0, 0, 1], 2.1, C.TrackPaintWhite, mats.hazeGreyDark);

  // 22 Heavy Structural Under-Deck Sponson Cantilever Gusset Ribs (cast dramatic raking shadows along hull!)
  for (let rz = -74.0; rz <= 78.0; rz += 7.6) {
    const pr = stationProfile(rz);
    // Port cantilevered angled-deck triangular web rib
    if (!inPortHangarPortal(rz - 0.5, rz + 0.5) && pr.portSpon < pr.portMid - 1.4) {
      B.addTri([pr.portMid, yMid + 0.6, rz - 0.24], [pr.portSpon + 0.2, yHangarTop, rz - 0.24], [pr.portMid, yHangarTop, rz - 0.24], mats.hazeGreyDark);
      B.addTri([pr.portMid, yMid + 0.6, rz + 0.24], [pr.portMid, yHangarTop, rz + 0.24], [pr.portSpon + 0.2, yHangarTop, rz + 0.24], mats.hazeGreyDark);
      B.addQuad([pr.portMid, yMid + 0.6, rz - 0.24], [pr.portMid, yMid + 0.6, rz + 0.24], [pr.portSpon + 0.2, yHangarTop, rz + 0.24], [pr.portSpon + 0.2, yHangarTop, rz - 0.24], mats.hazeGreyDark);
    }
    // Starboard sponson web rib
    if (!inStbdHangarPortal(rz - 0.5, rz + 0.5) && pr.stbdSpon > pr.stbdMid + 1.4) {
      B.addTri([pr.stbdMid, yMid + 0.6, rz - 0.24], [pr.stbdMid, yHangarTop, rz - 0.24], [pr.stbdSpon - 0.2, yHangarTop, rz - 0.24], mats.hazeGreyDark);
      B.addTri([pr.stbdMid, yMid + 0.6, rz + 0.24], [pr.stbdSpon - 0.2, yHangarTop, rz + 0.24], [pr.stbdMid, yHangarTop, rz + 0.24], mats.hazeGreyDark);
      B.addQuad([pr.stbdSpon - 0.2, yHangarTop, rz - 0.24], [pr.stbdSpon - 0.2, yHangarTop, rz + 0.24], [pr.stbdMid, yMid + 0.6, rz + 0.24], [pr.stbdMid, yMid + 0.6, rz - 0.24], mats.hazeGreyDark);
    }
  }

  // 3 Open Hangar Bay Interiors + Sliding Hangar Bay Doors + 3 Lowered Deck-Edge Aircraft Elevators!
  function buildHangarBayAndElevator(z0, z1, sideSign, elevY) {
    const zm = 0.5 * (z0 + z1);
    const pr = stationProfile(zm);
    const outerX = sideSign > 0 ? pr.stbdMid + 1.2 : pr.portMid - 1.2;
    const innerX = outerX - sideSign * 7.2;
    const xMin = Math.min(innerX, outerX);
    const xMax = Math.max(innerX, outerX);

    // Hangar Deck Floor, Rear Armored Bulkhead, Fore/Aft Jambs & Overhead Ribbed Hangar Ceiling
    B.addBox(xMin, xMax, yMid - 0.35, yMid, z0 - 1.2, z1 + 1.2, mats.nonSkidDeck);
    B.addBox(innerX - sideSign * 0.4, innerX, yMid, yHangarTop + 0.1, z0 - 1.2, z1 + 1.2, mats.hazeGreyHullAlt);
    B.addBox(xMin, xMax, yMid, yHangarTop + 0.1, z0 - 1.4, z0 - 0.8, mats.hazeGreyDark);
    B.addBox(xMin, xMax, yMid, yHangarTop + 0.1, z1 + 0.8, z1 + 1.4, mats.hazeGreyDark);
    B.addBox(xMin, xMax, yHangarTop - 0.35, yHangarTop + 0.1, z0 - 1.2, z1 + 1.2, mats.hazeGreyDark);
    // Partially slid armored Hangar Bay Doors (2.6m panels on each side of opening with vertical ribs)
    for (const [dz0, dz1] of [[z0 - 0.8, z0 + 2.1], [z1 - 2.1, z1 + 0.8]]) {
      B.addBox(outerX - sideSign * 0.45, outerX + sideSign * 0.05, yMid, yHangarTop - 0.2, dz0, dz1, mats.hazeGreyDark);
    }
    // Safety yellow boundary stripe along hangar sill
    B.addBox(outerX - sideSign * 0.55, outerX, yMid + 0.01, yMid + 0.04, z0 + 2.1, z1 - 2.1, C.SafetyYellow);

    // Deck-Edge Aircraft Elevator Platform (cantilevered 9.8m out over the ocean!)
    const elInX = outerX - sideSign * 0.4;
    const elOutX = outerX + sideSign * 9.8;
    const ex0 = Math.min(elInX, elOutX);
    const ex1 = Math.max(elInX, elOutX);
    const ez0 = z0 + 1.2;
    const ez1 = z1 - 1.2;
    B.addBox(ex0, ex1, elevY - 0.55, elevY, ez0, ez1, mats.nonSkidDeck);
    // Alternating yellow/black hazard comb stripes around elevator edges
    for (let s = 0; s < 10; s++) {
      const sz0 = lerp(ez0, ez1, s / 10);
      const sz1 = lerp(ez0, ez1, (s + 1) / 10);
      const combMat = (s & 1) === 0 ? C.SafetyYellow : C.RubberMat;
      B.addBox(elOutX - sideSign * 0.42, elOutX + sideSign * 0.02, elevY - 0.56, elevY + 0.02, sz0, sz1, combMat);
    }
    // Heavy steel diagonal support trusses underneath the cantilevered elevator platform
    for (const tz of [ez0 + 1.4, zm, ez1 - 1.4]) {
      addStrut3D(B, [outerX - sideSign * 0.2, yBoot1 + 1.6, tz], [elOutX - sideSign * 0.9, elevY - 0.5, tz], 0.22, mats.hazeGreyDark);
      addStrut3D(B, [outerX - sideSign * 0.2, elevY - 2.6, tz], [0.5 * (elInX + elOutX), elevY - 0.5, tz], 0.18, mats.hazeGreyDark);
    }
    // Twin vertical elevator guide tracks up hull side
    for (const gz of [ez0 + 0.35, ez1 - 0.35]) {
      B.addBox(outerX - 0.25, outerX + 0.25, yMid - 0.5, -0.05, gz - 0.22, gz + 0.22, mats.hazeGreyDark);
    }
  }

  buildHangarBayAndElevator(-39.0, -21.0, +1, -7.35); // Starboard Fwd Elevator #1 at Hangar Level
  buildHangarBayAndElevator( 25.0,  43.0, +1, -4.40); // Starboard Aft Elevator #2 mid-lift
  buildHangarBayAndElevator( 31.0,  47.0, -1, -7.35); // Port Aft Elevator #3 at Hangar Level

  // Twin Bow Hawsepipes & Heavy US Navy Stockless Anchors (Port & Starboard at z = -92.5m)
  for (const side of [-1, +1]) {
    const ax = side * 6.85;
    const ay = -5.6;
    const az = -92.5;
    // Recessed dark hawsepipe bolster
    B.addBox(ax - side * 0.15, ax + side * 0.42, ay - 0.85, ay + 1.35, az - 0.95, az + 0.95, C.RubberMat);
    // Anchor shank, crown & twin flukes
    B.addBox(ax + side * 0.25, ax + side * 0.62, ay - 2.55, ay + 0.65, az - 0.24, az + 0.24, mats.hazeGreyDark);
    B.addBox(ax + side * 0.20, ax + side * 0.72, ay - 2.85, ay - 2.25, az - 1.35, az + 1.35, mats.hazeGreyDark);
    B.addBox(ax + side * 0.28, ax + side * 0.68, ay - 2.25, ay - 0.95, az - 1.25, az - 0.78, mats.hazeGreyDark);
    B.addBox(ax + side * 0.28, ax + side * 0.68, ay - 2.25, ay - 0.95, az + 0.78, az + 1.25, mats.hazeGreyDark);
  }

  // Bold Shadowed White "74" Bow Hull Numerals on BOTH Port & Starboard Flared Bows (z = -95.5 .. -88.5m)
  {
    const pA = stationProfile(-96.0);
    const pB = stationProfile(-88.5);
    // Port bow flare plane (outward normal pointing -X / -Y / -Z)
    const portOrigin = [0.5 * (pA.portSpon + pB.portSpon) + 1.15, -4.85, -93.8];
    const portU = [0.46, 0.0, 0.888];
    const portV = [-0.36, 0.91, 0.18];
    const portN = [-0.81, -0.41, 0.42];
    addHull74Graphic(B, portOrigin, portU, portV, portN, 3.65, C.TrackPaintWhite, C.RubberMat);

    // Starboard bow flare plane
    const stbdOrigin = [0.5 * (pA.stbdSpon + pB.stbdSpon) - 0.55, -4.85, -90.2];
    const stbdU = [-0.46, 0.0, -0.888];
    const stbdV = [ 0.36, 0.91, 0.18];
    const stbdN = [ 0.81, -0.41, 0.42];
    addHull74Graphic(B, stbdOrigin, stbdU, stbdV, stbdN, 3.65, C.TrackPaintWhite, C.RubberMat);
  }

  return B.finish();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  3. FLIGHT DECK, NAVAL CATAPULTS/JBDs, 378m FIA CIRCUIT, 3D KERBS & STARBOARD PIT LANE
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierDeckAndTrackSurface(mats) {
  const B = new CarrierBuilder();
  const C = StudioMaterialCode;

  // 1. Asymmetric Non-Skid Flight Deck Planform (z = -102 .. +100m, subtle longitudinal paving strip variation)
  const zDeckSegs = 68;
  const xStrips = 8;
  for (let i = 0; i < zDeckSegs; i++) {
    const z0 = lerp(-102.0, 100.0, i / zDeckSegs);
    const z1 = lerp(-102.0, 100.0, (i + 1) / zDeckSegs);
    const pL0 = evalCarrierPortDeckX(z0), pR0 = evalCarrierStarboardDeckX(z0);
    const pL1 = evalCarrierPortDeckX(z1), pR1 = evalCarrierStarboardDeckX(z1);

    for (let sx = 0; sx < xStrips; sx++) {
      const f0 = sx / xStrips, f1 = (sx + 1) / xStrips;
      const x00 = lerp(pL0, pR0, f0), x10 = lerp(pL0, pR0, f1);
      const x01 = lerp(pL1, pR1, f0), x11 = lerp(pL1, pR1, f1);
      const deckMat = (sx & 1) === 0 ? mats.nonSkidDeck : mats.nonSkidDeckAlt;
      B.addQuad([x00, 0.0, z0], [x01, 0.0, z1], [x11, 0.0, z1], [x10, 0.0, z0], deckMat);
    }

    // Flight deck perimeter steel combing & alternating red/yellow deck-edge foul stripe
    const edgeMat = (i & 1) === 0 ? C.SafetyYellow : C.CherryRedTool;
    B.addQuad([pL0, 0.005, z0], [pL1, 0.005, z1], [pL1 + 0.42, 0.005, z1], [pL0 + 0.42, 0.005, z0], edgeMat);
    B.addQuad([pR0 - 0.42, 0.005, z0], [pR1 - 0.42, 0.005, z1], [pR1, 0.005, z1], [pR0, 0.005, z0], edgeMat);
    // Steel deck-edge lip
    B.addBox(pL0 - 0.18, pL0 + 0.06, -0.26, 0.08, z0, z1, mats.hazeGreyDark);
  }

  // 2. Authentic Naval Steam Catapult Shuttle Tracks & Flush Lowered Jet Blast Deflector (JBD) Assemblies (Zero Aircraft!)
  const catapultSpecs = [
    // Bow Catapult #1 (port bow) & Catapult #2 (starboard bow), plus Waist Catapult #3
    { x0: -5.8, z0: -18.0, x1: -6.4, z1: -98.5, jbdZ: -14.5 },
    { x0:  9.2, z0: -26.0, x1:  6.2, z1: -98.5, jbdZ: -22.5 },
    { x0: -13.5, z0: 36.0, x1: -26.8, z1: -36.0, jbdZ:  39.5 },
  ];
  for (const cat of catapultSpecs) {
    const dx = cat.x1 - cat.x0, dz = cat.z1 - cat.z0;
    const len = Math.hypot(dx, dz);
    const nx = -dz / len, nz = dx / len;
    const hw = 0.16;
    B.addQuad(
      [cat.x0 - nx * hw, 0.004, cat.z0 - nz * hw],
      [cat.x1 - nx * hw, 0.004, cat.z1 - nz * hw],
      [cat.x1 + nx * hw, 0.004, cat.z1 + nz * hw],
      [cat.x0 + nx * hw, 0.004, cat.z0 + nz * hw],
      C.KitBrushedSteel
    );
    // Flush lowered JBD steel deck panel frame behind catapult start
    B.addBox(cat.x0 - 2.6, cat.x0 + 2.6, 0.002, 0.007, cat.jbdZ - 1.9, cat.jbdZ + 1.9, mats.hazeGreyDark);
    B.addBox(cat.x0 - 2.75, cat.x0 + 2.75, 0.001, 0.005, cat.jbdZ - 2.05, cat.jbdZ - 1.88, C.SafetyYellow);
    B.addBox(cat.x0 - 2.75, cat.x0 + 2.75, 0.001, 0.005, cat.jbdZ + 1.88, cat.jbdZ + 2.05, C.SafetyYellow);
  }

  // 4 Arresting-Gear Deck Sheave Housings on the Aft Recovery Deck (cables retracted clear for motorsport!)
  for (const az of [44.0, 52.0, 60.0, 68.0]) {
    B.addBox(-17.8, -16.8, 0.0, 0.18, az - 0.42, az + 0.42, C.SafetyYellow);
    B.addBox(  9.4,  10.4, 0.0, 0.18, az - 0.42, az + 0.42, C.SafetyYellow);
  }

  // 3. Closed 9.2m FIA Carrier Motorsport Circuit (`sampleClosedCarrierTrack`)
  const track = sampleClosedCarrierTrack(320);
  const pts = track.points;
  const N = pts.length;
  const halfW = 4.60; // 9.20m wide FIA asphalt ribbon!
  const lineW = 0.24;
  const yAsphalt = 0.014;
  const yGroove  = 0.017;
  const yLine    = 0.020;

  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % N];

    const aL = [a.x - a.rx * halfW, yAsphalt, a.z - a.rz * halfW];
    const aR = [a.x + a.rx * halfW, yAsphalt, a.z + a.rz * halfW];
    const bL = [b.x - b.rx * halfW, yAsphalt, b.z - b.rz * halfW];
    const bR = [b.x + b.rx * halfW, yAsphalt, b.z + b.rz * halfW];

    // Subtle beveled asphalt shoulder skirt down to non-skid deck
    B.addQuad(
      [a.x - a.rx * (halfW + 0.35), 0.003, a.z - a.rz * (halfW + 0.35)],
      [b.x - b.rx * (halfW + 0.35), 0.003, b.z - b.rz * (halfW + 0.35)],
      bL, aL, mats.hazeGreyDark
    );
    B.addQuad(
      aR, bR,
      [b.x + b.rx * (halfW + 0.35), 0.003, b.z + b.rz * (halfW + 0.35)],
      [a.x + a.rx * (halfW + 0.35), 0.003, a.z + a.rz * (halfW + 0.35)],
      mats.hazeGreyDark
    );

    // Primary 9.2m motorsport grip tarmac
    B.addQuad(aL, bL, bR, aR, mats.trackAsphalt);

    // Dynamic dark rubbered-in racing-line groove (shifts smoothly toward inside apex based on signed curvature!)
    const shiftA = clamp(a.curvature * 58.0, -2.55, 2.55);
    const shiftB = clamp(b.curvature * 58.0, -2.55, 2.55);
    const grooveHalfW = 1.65;
    B.addQuad(
      [a.x + a.rx * (shiftA - grooveHalfW), yGroove, a.z + a.rz * (shiftA - grooveHalfW)],
      [b.x + b.rx * (shiftB - grooveHalfW), yGroove, b.z + b.rz * (shiftB - grooveHalfW)],
      [b.x + b.rx * (shiftB + grooveHalfW), yGroove, b.z + b.rz * (shiftB + grooveHalfW)],
      [a.x + a.rx * (shiftA + grooveHalfW), yGroove, a.z + a.rz * (shiftA + grooveHalfW)],
      mats.rubberGroove
    );

    // Continuous crisp white left & right FIA track boundary lines
    const edgeIn = halfW - 0.42;
    B.addQuad(
      [a.x - a.rx * (edgeIn + lineW), yLine, a.z - a.rz * (edgeIn + lineW)],
      [b.x - b.rx * (edgeIn + lineW), yLine, b.z - b.rz * (edgeIn + lineW)],
      [b.x - b.rx * edgeIn, yLine, b.z - b.rz * edgeIn],
      [a.x - a.rx * edgeIn, yLine, a.z - a.rz * edgeIn],
      C.TrackPaintWhite
    );
    B.addQuad(
      [a.x + a.rx * edgeIn, yLine, a.z + a.rz * edgeIn],
      [b.x + b.rx * edgeIn, yLine, b.z + b.rz * edgeIn],
      [b.x + b.rx * (edgeIn + lineW), yLine, b.z + b.rz * (edgeIn + lineW)],
      [a.x + a.rx * (edgeIn + lineW), yLine, a.z + a.rz * (edgeIn + lineW)],
      C.TrackPaintWhite
    );

    // Dashed centerline timing guide
    if ((i % 7) < 3) {
      const cw = 0.085;
      B.addQuad(
        [a.x - a.rx * cw, yLine, a.z - a.rz * cw],
        [b.x - b.rx * cw, yLine, b.z - b.rz * cw],
        [b.x + b.rx * cw, yLine, b.z + b.rz * cw],
        [a.x + a.rx * cw, yLine, a.z + a.rz * cw],
        C.TrackPaintWhite
      );
    }

    // 4. Raised 3D Beveled Red-and-White FIA Serrated Rumble Kerbs on all high-G apexes & corner exits!
    //   Left side (-rx) kerbs when curving left (curvature < -0.022) or right-turn exit
    //   Right side (+rx) kerbs when curving right (curvature > +0.022) or left-turn exit
    const kerbMat = (i & 1) === 0 ? C.CherryRedTool : C.TrackPaintWhite;
    const addKerbSegment = (sideSign) => {
      const kIn = halfW - 0.16;
      const kMid = halfW + 0.42;
      const kOut = halfW + 0.96;
      const kH = 0.075;
      const pA0 = [a.x + a.rx * sideSign * kIn,  yAsphalt, a.z + a.rz * sideSign * kIn];
      const pB0 = [b.x + b.rx * sideSign * kIn,  yAsphalt, b.z + b.rz * sideSign * kIn];
      const pA1 = [a.x + a.rx * sideSign * kMid, kH,       a.z + a.rz * sideSign * kMid];
      const pB1 = [b.x + b.rx * sideSign * kMid, kH,       b.z + b.rz * sideSign * kMid];
      const pA2 = [a.x + a.rx * sideSign * kOut, kH * 0.7, a.z + a.rz * sideSign * kOut];
      const pB2 = [b.x + b.rx * sideSign * kOut, kH * 0.7, b.z + b.rz * sideSign * kOut];
      const pA3 = [a.x + a.rx * sideSign * (kOut + 0.14), 0.005, a.z + a.rz * sideSign * (kOut + 0.14)];
      const pB3 = [b.x + b.rx * sideSign * (kOut + 0.14), 0.005, b.z + b.rz * sideSign * (kOut + 0.14)];
      if (sideSign > 0) {
        B.addQuad(pA0, pB0, pB1, pA1, kerbMat);
        B.addQuad(pA1, pB1, pB2, pA2, kerbMat);
        B.addQuad(pA2, pB2, pB3, pA3, mats.hazeGreyDark);
        // Green synthetic FIA astroturf runoff strip outside kerb
        const pA4 = [a.x + a.rx * (kOut + 0.85), 0.008, a.z + a.rz * (kOut + 0.85)];
        const pB4 = [b.x + b.rx * (kOut + 0.85), 0.008, b.z + b.rz * (kOut + 0.85)];
        B.addQuad(pA3, pB3, pB4, pA4, C.TrackGrass);
      } else {
        B.addQuad(pB0, pA0, pA1, pB1, kerbMat);
        B.addQuad(pB1, pA1, pA2, pB2, kerbMat);
        B.addQuad(pB2, pA2, pA3, pB3, mats.hazeGreyDark);
        const pA4 = [a.x - a.rx * (kOut + 0.85), 0.008, a.z - a.rz * (kOut + 0.85)];
        const pB4 = [b.x - b.rx * (kOut + 0.85), 0.008, b.z - b.rz * (kOut + 0.85)];
        B.addQuad(pB3, pA3, pA4, pB4, C.TrackGrass);
      }
    };

    if (a.curvature < -0.020) addKerbSegment(-1); // Inside left apex kerb
    if (a.curvature >  0.020) addKerbSegment(+1); // Inside right apex kerb
    // Outside exit rumble kerbs on Bow Hairpin exit, Port Sponson Esses & Main Straight entry
    if (a.z < -68.0 && a.x < -6.0 && a.curvature < -0.006) addKerbSegment(+1);
    if (a.z > 58.0 && a.x > 1.5) addKerbSegment(+1);
  }

  // 5. Checkered Start / Finish Line (z = +8.0m across Main Straight x in [0.4 .. 8.8m]) + 6 Staggered FIA Grid Boxes!
  const sfZ = 8.0;
  const cols = 16;
  for (let r = 0; r < 2; r++) {
    const cz0 = sfZ + r * 0.52;
    const cz1 = cz0 + 0.52;
    for (let c = 0; c < cols; c++) {
      const cx0 = lerp(0.45, 8.75, c / cols);
      const cx1 = lerp(0.45, 8.75, (c + 1) / cols);
      const tileMat = ((r + c) & 1) === 0 ? C.TrackPaintWhite : C.RubberMat;
      B.addQuad([cx0, 0.023, cz0], [cx0, 0.023, cz1], [cx1, 0.023, cz1], [cx1, 0.023, cz0], tileMat);
    }
  }

  // 6 Staggered FIA Starting Grid Boxes (P1 Pole at [6.35, 13.8], P2 at [2.85, 17.8], ... P6 at [2.85, 33.8])
  for (let g = 0; g < 6; g++) {
    const gx = (g & 1) === 0 ? 6.35 : 2.85;
    const gz = 13.8 + g * 4.4;
    const hw = 1.22, bw = 0.14;
    // Front start bar + left/right side wings
    B.addQuad([gx - hw, 0.023, gz - 2.35], [gx - hw, 0.023, gz - 2.35 + bw], [gx + hw, 0.023, gz - 2.35 + bw], [gx + hw, 0.023, gz - 2.35], C.TrackPaintWhite);
    B.addQuad([gx - hw, 0.023, gz - 2.35], [gx - hw, 0.023, gz - 0.75], [gx - hw + bw, 0.023, gz - 0.75], [gx - hw + bw, 0.023, gz - 2.35], C.TrackPaintWhite);
    B.addQuad([gx + hw - bw, 0.023, gz - 2.35], [gx + hw - bw, 0.023, gz - 0.75], [gx + hw, 0.023, gz - 0.75], [gx + hw, 0.023, gz - 2.35], C.TrackPaintWhite);
  }

  // 6. 150m / 100m / 50m FIA Braking Zone Boards & Deck Braking Chevrons approaching Turn 1 Bow Hairpin!
  const brakeMarkers = [
    { z: -36.0, bars: 3 }, // 150m
    { z: -52.0, bars: 2 }, // 100m
    { z: -68.0, bars: 1 }, // 50m
  ];
  for (const bm of brakeMarkers) {
    const bx = 10.35;
    B.addBox(bx - 0.08, bx + 0.08, 0.0, 1.35, bm.z - 0.55, bm.z + 0.55, C.TrackGrass);
    B.addBox(bx - 0.10, bx - 0.07, 0.22, 1.25, bm.z - 0.48, bm.z + 0.48, C.TrackPaintWhite);
    for (let k = 0; k < bm.bars; k++) {
      const vy = 0.34 + k * 0.28;
      B.addBox(bx - 0.11, bx - 0.08, vy, vy + 0.12, bm.z - 0.38, bm.z + 0.38, C.RubberMat);
    }
    // Painted white braking chevron across tarmac
    B.addQuad([2.8, 0.022, bm.z - 0.6], [4.6, 0.022, bm.z - 1.5], [4.6, 0.022, bm.z - 1.1], [2.8, 0.022, bm.z - 0.2], C.TrackPaintWhite);
    B.addQuad([4.6, 0.022, bm.z - 1.5], [6.4, 0.022, bm.z - 0.6], [6.4, 0.022, bm.z - 0.2], [4.6, 0.022, bm.z - 1.1], C.TrackPaintWhite);
  }

  // 7. Segmented TecPro Energy-Absorbing Safety Barrier Runs (Bow Cliff, Port Angled-Deck Sponson & Stern Fantail)
  function addTecProRun(pathPts, altBlue = false) {
    for (let s = 0; s + 1 < pathPts.length; s++) {
      const [x0, z0] = pathPts[s];
      const [x1, z1] = pathPts[s + 1];
      const dx = x1 - x0, dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      const blocks = Math.max(2, Math.round(segLen / 1.45));
      const nx = -dz / segLen, nz = dx / segLen;
      const hw = 0.46, bh = 0.94;
      for (let b = 0; b < blocks; b++) {
        const ax = lerp(x0, x1, b / blocks), az = lerp(z0, z1, b / blocks);
        const bx = lerp(x0, x1, (b + 1) / blocks), bz = lerp(z0, z1, (b + 1) / blocks);
        const mBlock = (b & 1) === 0 ? (altBlue ? C.KitAnodizedBlue : C.CherryRedTool) : C.TrackPaintWhite;
        const p00 = [ax - nx * hw, 0.0, az - nz * hw], p01 = [ax + nx * hw, 0.0, az + nz * hw];
        const p10 = [bx - nx * hw, 0.0, bz - nz * hw], p11 = [bx + nx * hw, 0.0, bz + nz * hw];
        const t00 = [ax - nx * (hw * 0.86), bh, az - nz * (hw * 0.86)];
        const t01 = [ax + nx * (hw * 0.86), bh, az + nz * (hw * 0.86)];
        const t10 = [bx - nx * (hw * 0.86), bh, bz - nz * (hw * 0.86)];
        const t11 = [bx + nx * (hw * 0.86), bh, bz + nz * (hw * 0.86)];
        B.addQuad(p00, p10, t10, t00, mBlock);
        B.addQuad(p11, p01, t01, t11, mBlock);
        B.addQuad(t00, t10, t11, t01, mBlock);
        // Black nylon TecPro tension strap mid-height
        const m00 = [ax - nx * (hw + 0.02), bh * 0.46, az - nz * (hw + 0.02)];
        const m10 = [bx - nx * (hw + 0.02), bh * 0.46, bz - nz * (hw + 0.02)];
        const m01 = [ax - nx * (hw + 0.02), bh * 0.58, az - nz * (hw + 0.02)];
        const m11 = [bx - nx * (hw + 0.02), bh * 0.58, bz - nz * (hw + 0.02)];
        B.addQuad(m00, m10, m11, m01, C.RubberMat);
      }
    }
  }
  // Bow Cliff Hairpin Barrier
  addTecProRun([[8.8, -83.5], [5.4, -92.0], [-2.4, -95.2], [-9.2, -91.2], [-12.6, -81.5]], false);
  // Port Angled-Deck Sponson Outer Cliff Barrier
  addTecProRun([[-23.8, -45.0], [-27.4, -34.0], [-27.6, -13.0], [-24.5, 4.0]], true);
  // Stern Fantail Sweeper Barrier
  addTecProRun([[-12.2, 83.0], [-6.8, 91.5], [2.2, 92.5], [8.8, 86.0]], false);

  // 8. Starboard Island FIA Pit & Telemetry Lane (x in [11.6 .. 18.2m], z in [-28 .. +28m]) + Concrete Pit Wall!
  B.addQuad([11.2, 0.011, -30.0], [11.2, 0.011, 30.0], [18.4, 0.011, 30.0], [18.4, 0.011, -30.0], mats.trackAsphalt);
  // Yellow Naval/FIA Pit Foul Line & Pit Entry/Exit Merge Stripes
  B.addQuad([11.55, 0.019, -30.0], [11.55, 0.019, 30.0], [11.82, 0.019, 30.0], [11.82, 0.019, -30.0], C.SafetyYellow);
  B.addQuad([18.10, 0.019, -28.0], [18.10, 0.019, 28.0], [18.35, 0.019, 28.0], [18.35, 0.019, -28.0], C.SafetyYellow);
  // Pit Entry & Exit Blend Lanes connecting Main Straight to Pit Apron
  B.addQuad([9.2, 0.012, 44.0], [11.6, 0.012, 30.0], [16.2, 0.012, 30.0], [9.2, 0.012, 52.0], mats.trackAsphalt);
  B.addQuad([11.6, 0.012, -30.0], [9.2, 0.012, -48.0], [9.2, 0.012, -40.0], [16.2, 0.012, -30.0], mats.trackAsphalt);
  // 3 Painted FIA Pit Stall Boxes (z = -12, +2, +16m)
  for (const pz of [-12.0, 2.0, 16.0]) {
    B.addQuad([13.2, 0.020, pz - 3.4], [13.2, 0.020, pz - 3.2], [17.8, 0.020, pz - 3.2], [17.8, 0.020, pz - 3.4], C.TrackPaintWhite);
    B.addQuad([13.2, 0.020, pz + 3.2], [13.2, 0.020, pz + 3.4], [17.8, 0.020, pz + 3.4], [17.8, 0.020, pz + 3.2], C.TrackPaintWhite);
    B.addQuad([13.2, 0.020, pz - 3.4], [13.2, 0.020, pz + 3.4], [13.4, 0.020, pz + 3.4], [13.4, 0.020, pz - 3.4], C.TrackPaintWhite);
    B.addQuad([14.4, 0.021, pz - 2.3], [14.4, 0.021, pz - 1.9], [16.8, 0.021, pz - 1.9], [16.8, 0.021, pz - 2.3], C.CherryRedTool);
  }
  // 3D Concrete FIA Pit Wall (x = 10.55 .. 11.15m, z = -26 .. +26m, height = 1.06m) with blue/white FIA coping
  for (let s = 0; s < 20; s++) {
    const wz0 = lerp(-26.0, 26.0, s / 20);
    const wz1 = lerp(-26.0, 26.0, (s + 1) / 20);
    const wallMat = (s & 1) === 0 ? C.ConcreteGarage : C.KitAnodizedBlue;
    B.addBox(10.55, 11.15, 0.0, 0.96, wz0, wz1, C.ConcreteGarage);
    B.addBox(10.50, 11.20, 0.96, 1.08, wz0, wz1, wallMat);
  }

  return B.finish();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  4. STARBOARD CVN-74 ISLAND SUPERSTRUCTURE, CATWALKS, LIFE-RAFT CANISTERS, CIWS SPONSONS, MASTS & GANTRY
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierIslandAndRiggingSurface(mats) {
  const M = new CarrierBuilder(); // Macro island, catwalks, canisters & CIWS (included in Surfel GI)
  const F = new CarrierBuilder(); // Fine lattice masts, gantry truss, handrails, whip antennas & skid marks (BVH shadows + raster, zero surfel bloat!)
  const E = new CarrierBuilder(); // Emissive floodlights, hangar strips, gantry pods & beacons
  const C = StudioMaterialCode;

  /*----------------------------------------------------------------------------------------------------------------------------------
    A. 5-TIER STEPPED STARBOARD CVN-74 ISLAND SUPERSTRUCTURE (x in [19.0 .. 25.8m], z in [-12.5 .. +18.5m])
  ----------------------------------------------------------------------------------------------------------------------------------*/
  // Tier 1 (01-03 Levels): Armored Island Base House with chamfered forward prow & recessed blast doors
  M.addBox(19.0, 25.8, 0.0, 6.2, -10.5, 18.2, mats.hazeGreyHull);
  // Forward angled armored prow (-12.8 -> -10.5m)
  M.addQuad([19.6, 0.0, -12.8], [25.2, 0.0, -12.8], [25.8, 0.0, -10.5], [19.0, 0.0, -10.5], mats.hazeGreyHull);
  M.addQuad([19.0, 0.0, -10.5], [19.0, 6.2, -10.5], [19.6, 6.2, -12.8], [19.6, 0.0, -12.8], mats.hazeGreyHullAlt);
  M.addQuad([19.6, 0.0, -12.8], [19.6, 6.2, -12.8], [25.2, 6.2, -12.8], [25.2, 0.0, -12.8], mats.hazeGreyHull);
  M.addQuad([25.2, 0.0, -12.8], [25.2, 6.2, -12.8], [25.8, 6.2, -10.5], [25.8, 0.0, -10.5], mats.hazeGreyHullAlt);
  M.addQuad([19.6, 6.2, -12.8], [19.0, 6.2, -10.5], [25.8, 6.2, -10.5], [25.2, 6.2, -12.8], mats.hazeGreyDark);
  // Flight-deck level armored watertight doors, ventilation louver banks & yellow/black hazard base trim
  M.addBox(18.92, 19.02, 0.0, 0.32, -10.5, 18.2, C.SafetyYellow);
  for (const dz of [-6.5, 0.5, 8.5, 14.2]) {
    M.addBox(18.88, 19.02, 0.25, 2.35, dz - 0.65, dz + 0.65, mats.hazeGreyDark);
  }
  for (const lz of [-3.0, 4.5, 11.5]) {
    M.addBox(18.90, 19.02, 3.4, 5.1, lz - 1.4, lz + 1.4, C.RubberMat);
  }

  // Tier 2 (04-06 Levels): Mid-Island Radar & Operations Deckhouse (y = 6.2 .. 12.2m)
  M.addBox(19.25, 25.55, 6.2, 12.2, -11.2, 14.8, mats.hazeGreyHullAlt);
  // Aft Auxiliary Uptake / Equipment House (z = 11.0 .. 17.8m, y = 6.2 .. 15.6m) with blackened top stack cap
  M.addBox(19.8, 25.1, 6.2, 15.2, 11.0, 17.6, mats.hazeGreyHull);
  M.addBox(20.6, 24.3, 15.2, 16.8, 12.2, 16.4, C.RubberMat);

  // Bold US Navy Shadowed White "74" Island Numerals on BOTH Port (track-facing) & Starboard (ocean-facing) upper walls!
  addHull74Graphic(M, [19.22, 7.1, 1.2], [0, 0, -1], [0, 1, 0], [-1, 0, 0], 4.25, mats.islandNumeralWhite, C.RubberMat);
  addHull74Graphic(M, [25.58, 7.1, -1.2], [0, 0, 1], [0, 1, 0], [ 1, 0, 0], 4.25, mats.islandNumeralWhite, C.RubberMat);
  // Twin Floodlight Hoods illuminating the Port & Starboard "74" numerals
  M.addBox(18.35, 19.25, 11.65, 11.95, -2.6, 4.8, mats.hazeGreyDark);
  E.addQuad([18.42, 11.64, -2.4], [18.42, 11.64, 4.6], [18.88, 11.64, 4.6], [18.88, 11.64, -2.4], mats.floodEmissive);
  M.addBox(25.55, 26.35, 11.65, 11.95, -4.8, 2.6, mats.hazeGreyDark);
  E.addQuad([25.90, 11.64, -4.6], [26.30, 11.64, -4.6], [26.30, 11.64, 2.4], [25.90, 11.64, 2.4], mats.floodEmissive);

  // Helper to build authentic 16-deg outward-slanted Naval Bridge / Pri-Fly Glasshouse with individual steel mullions!
  function buildSlantedBridgeTier(x0, x1, z0, z1, yBot, yTop, overhang, windowPanesZ, windowPanesX) {
    // Lower solid bulwark (40% height)
    const ySill = lerp(yBot, yTop, 0.38);
    M.addBox(x0, x1, yBot, ySill, z0, z1, mats.hazeGreyHull);
    // Outward-slanted tinted marine glasshouse (ySill -> yTop flares outward by `overhang`)
    const gx0 = x0 - overhang, gx1 = x1 + overhang;
    const gz0 = z0 - overhang, gz1 = z1 + overhang;
    // Port (-X) slanted glass wall (facing the flight deck & racetrack!)
    M.addQuad([x0, ySill, z0], [x0, ySill, z1], [gx0, yTop, gz1], [gx0, yTop, gz0], C.VehicleGlass);
    // Forward (-Z) slanted glass wall (facing the Hurricane Bow!)
    M.addQuad([x1, ySill, z0], [x0, ySill, z0], [gx0, yTop, gz0], [gx1, yTop, gz0], C.VehicleGlass);
    // Starboard (+X) slanted glass wall (facing the ocean!)
    M.addQuad([x1, ySill, z1], [x1, ySill, z0], [gx1, yTop, gz0], [gx1, yTop, gz1], C.VehicleGlass);
    // Aft (+Z) solid bulkhead
    M.addQuad([x0, ySill, z1], [x1, ySill, z1], [gx1, yTop, gz1], [gx0, yTop, gz1], mats.hazeGreyHullAlt);
    // Sun-visor eyebrow roof overhang
    M.addBox(gx0 - 0.38, gx1 + 0.38, yTop, yTop + 0.34, gz0 - 0.38, gz1 + 0.25, mats.hazeGreyDark);
    // Interior glowing cyan/emerald radar consoles visible through the slanted marine glass!
    E.addBox(x0 + 0.9, x1 - 0.9, ySill + 0.08, ySill + 0.48, z0 + 0.9, z1 - 1.2, mats.priFlyConsoleGlow);

    // Individual slanted steel window mullions (in Fine Detail mesh for razor-clean crispness!)
    for (let k = 0; k <= windowPanesZ; k++) {
      const f = k / windowPanesZ;
      addStrut3D(F, [x0 - 0.03, ySill, lerp(z0, z1, f)], [gx0 - 0.03, yTop, lerp(gz0, gz1, f)], 0.055, mats.hazeGreyDark);
      addStrut3D(F, [x1 + 0.03, ySill, lerp(z0, z1, f)], [gx1 + 0.03, yTop, lerp(gz0, gz1, f)], 0.055, mats.hazeGreyDark);
    }
    for (let k = 0; k <= windowPanesX; k++) {
      const f = k / windowPanesX;
      addStrut3D(F, [lerp(x0, x1, f), ySill, z0 - 0.03], [lerp(gx0, gx1, f), yTop, gz0 - 0.03], 0.055, mats.hazeGreyDark);
    }
  }

  // Tier 3 (07 Level): Flag Bridge (-11.8 .. -1.5m) & Tier 4 (08 Level): Navigation Bridge + Cantilevered Pri-Fly Tower!
  buildSlantedBridgeTier(19.0, 25.4, -11.6,  6.2, 12.2, 14.8, 0.48, 9, 4); // Flag & Navigation Bridge
  buildSlantedBridgeTier(17.7, 25.2,  -9.8,  8.6, 15.14, 17.9, 0.56, 10, 4); // Cantilevered Pri-Fly Air-Boss Glasshouse!
  // Upper Radar & Signal House Roof Cap (09-10 Level: y = 18.24 .. 20.4m)
  M.addBox(19.6, 24.8, 18.24, 20.4, -7.2, 7.8, mats.hazeGreyHull);

  // Exterior Island Walkways (Catwalks on Levels 02, 05, 07) + Handrails & Inclined Companionway Ladders
  for (const wy of [3.2, 6.25, 12.25, 15.15]) {
    M.addBox(17.95, 19.05, wy - 0.16, wy, -11.4, 10.5, mats.nonSkidDeck);
    addStrut3D(F, [18.02, wy + 1.02, -11.3], [18.02, wy + 1.02, 10.4], 0.04, mats.hazeGreyHull);
    addStrut3D(F, [18.02, wy + 0.52, -11.3], [18.02, wy + 0.52, 10.4], 0.03, mats.hazeGreyHull);
    for (let sz = -11.0; sz <= 10.0; sz += 2.6) {
      addStrut3D(F, [18.02, wy, sz], [18.02, wy + 1.05, sz], 0.035, mats.hazeGreyDark);
    }
  }
  // Inclined exterior companionway stairs on port/aft island face
  addStrut3D(F, [18.45, 0.0, 14.8], [18.45, 3.2, 10.2], 0.14, mats.hazeGreyDark);
  addStrut3D(F, [18.45, 3.2, 10.2], [18.45, 6.25, 5.8], 0.14, mats.hazeGreyDark);

  // 4 Iconic White Spherical AN/WSC-6 SATCOM Radomes on Cantilevered Sponsons around the Island!
  const satcomMounts = [
    [17.6, 19.8, -8.4, 1.35],  // Fwd Port Pri-Fly Radome
    [26.6, 14.2, -6.2, 1.55],  // Fwd Starboard Ocean-Side Radome
    [26.4, 17.8,  9.8, 1.45],  // Aft Starboard Radome
    [22.2, 22.8,  6.6, 1.20],  // Upper Aft Pedestal Radome
  ];
  for (const [sx, sy, sz, sr] of satcomMounts) {
    M.addBox(Math.min(sx, 22.2), Math.max(sx, 22.2), sy - sr - 0.55, sy - sr - 0.15, sz - 0.45, sz + 0.45, mats.hazeGreyDark);
    M.addCylinderY(sx, sz, sr * 0.48, sy - sr - 0.45, sy - sr * 0.55, 10, mats.hazeGreyDark);
    addUvSphere(M, sx, sy, sz, sr, sr, sr, 14, 10, C.KitPowderWhite);
  }

  // Forward AN/SPS-48E Planar 3D Air-Search Radar + Aft AN/SPS-49 Slatted Long-Range Radar
  M.addCylinderY(22.2, -4.6, 0.85, 20.4, 22.2, 12, mats.hazeGreyDark);
  // Tilted planar phased-array face
  M.addQuad([20.1, 22.0, -5.2], [24.3, 22.0, -4.0], [24.3, 25.4, -3.4], [20.1, 25.4, -4.6], C.PelicanCase);
  M.addQuad([24.3, 22.0, -4.0], [20.1, 22.0, -5.2], [20.1, 25.4, -4.6], [24.3, 25.4, -3.4], mats.hazeGreyHull);
  // Aft AN/SPS-49 dish on pedestal (z = +13.8m)
  M.addCylinderY(22.4, 13.8, 0.78, 16.8, 19.2, 12, mats.hazeGreyDark);
  M.addBox(19.6, 25.2, 19.2, 21.6, 13.45, 14.15, mats.hazeGreyDark);

  // Tapered 4-Chord X-Braced Main Lattice Radar Mast (y = 20.4 .. 38.2m) + Signal Yardarms (in Fine Detail Mesh!)
  const mastBaseY = 20.4, mastTopY = 37.6;
  const mastLevels = 7;
  const mCx = 22.2, mCz = 1.2;
  for (let lv = 0; lv < mastLevels; lv++) {
    const t0 = lv / mastLevels, t1 = (lv + 1) / mastLevels;
    const y0 = lerp(mastBaseY, mastTopY, t0), y1 = lerp(mastBaseY, mastTopY, t1);
    const w0 = lerp(1.55, 0.42, t0), w1 = lerp(1.55, 0.42, t1);
    const c0 = [[mCx - w0, y0, mCz - w0], [mCx + w0, y0, mCz - w0], [mCx + w0, y0, mCz + w0], [mCx - w0, y0, mCz + w0]];
    const c1 = [[mCx - w1, y1, mCz - w1], [mCx + w1, y1, mCz - w1], [mCx + w1, y1, mCz + w1], [mCx - w1, y1, mCz + w1]];
    for (let s = 0; s < 4; s++) {
      const n = (s + 1) & 3;
      addStrut3D(F, c0[s], c1[s], 0.085, mats.hazeGreyHull); // Corner chord
      addStrut3D(F, c1[s], c1[n], 0.060, mats.hazeGreyDark); // Horizontal girt
      addStrut3D(F, c0[s], c1[n], 0.048, mats.hazeGreyDark); // X-brace A
      addStrut3D(F, c0[n], c1[s], 0.048, mats.hazeGreyDark); // X-brace B
    }
  }
  // Wide Port-to-Starboard Signal Yardarms + Surface-Search Radar Crossbar + Twin Red Obstruction Beacons
  addStrut3D(F, [15.8, 29.5, mCz], [28.6, 29.5, mCz], 0.09, mats.hazeGreyHull);
  addStrut3D(F, [17.8, 33.8, mCz], [26.6, 33.8, mCz], 0.075, mats.hazeGreyHull);
  M.addBox(19.9, 24.5, 34.4, 34.85, mCz - 1.1, mCz - 0.75, C.TrackPaintWhite); // Surface navigation radar bar
  addStrut3D(F, [mCx, mastTopY, mCz], [mCx, 41.2, mCz], 0.06, C.ChromeMetal); // TACAN spire
  E.addBox(mCx - 0.18, mCx + 0.18, 41.2, 41.55, mCz - 0.18, mCx * 0 + mCz + 0.18, mats.redBeaconGlow);
  E.addBox(15.7, 16.0, 29.6, 29.9, mCz - 0.15, mCz + 0.15, mats.redBeaconGlow);
  E.addBox(28.4, 28.7, 29.6, 29.9, mCz - 0.15, mCz + 0.15, mats.redBeaconGlow);

  /*----------------------------------------------------------------------------------------------------------------------------------
    B. PERIMETER CATWALKS, GUARDRAILS, SAFETY NETS, 56 WHITE MK-6 LIFE-RAFT CANISTERS, WHIP ANTENNAS & 3 CIWS SPONSONS
  ----------------------------------------------------------------------------------------------------------------------------------*/
  const catSegs = 40;
  for (let i = 0; i < catSegs; i++) {
    const z0 = lerp(-96.0, 94.0, i / catSegs);
    const z1 = lerp(-96.0, 94.0, (i + 1) / catSegs);
    const zm = 0.5 * (z0 + z1);
    const pL0 = evalCarrierPortDeckX(z0), pL1 = evalCarrierPortDeckX(z1);
    const pR0 = evalCarrierStarboardDeckX(z0), pR1 = evalCarrierStarboardDeckX(z1);

    // Skip starboard elevator cutouts (-39..-21 and +25..+43) & port elevator cutout (+31..+47)
    const skipPort = zm > 31.0 && zm < 47.0;
    const skipStbd = (zm > -39.0 && zm < -21.0) || (zm > 25.0 && zm < 43.0);

    if (!skipPort) {
      // Port recessed gallery-deck catwalk (y = -1.25m, 1.35m wide) + outer guardrail + safety net frame
      M.addQuad([pL0 - 1.35, -1.25, z0], [pL1 - 1.35, -1.25, z1], [pL1, -1.25, z1], [pL0, -1.25, z0], mats.hazeGreyDark);
      addStrut3D(F, [pL0 - 1.30, -0.22, z0], [pL1 - 1.30, -0.22, z1], 0.04, mats.hazeGreyHull);
      addStrut3D(F, [pL0 - 1.30, -0.72, z0], [pL1 - 1.30, -0.72, z1], 0.03, mats.hazeGreyHull);
      addStrut3D(F, [pL0 - 1.30, -1.25, z0], [pL0 - 1.30, -0.18, z0], 0.038, mats.hazeGreyDark);
      // Angled outer safety net outrigger strut
      addStrut3D(F, [pL0 - 0.2, -1.25, z0], [pL0 - 2.05, -0.35, z0], 0.035, mats.hazeGreyDark);
      addStrut3D(F, [pL0 - 2.05, -0.35, z0], [pL1 - 2.05, -0.35, z1], 0.025, C.ChromeMetal);

      // Pair of White Cylindrical MK-6 Inflatable Life-Raft Canisters in steel cradles every 2nd bay!
      if ((i & 1) === 0) {
        for (const dz of [-0.85, 0.85]) {
          M.addCylinderY(pL0 - 0.72, zm + dz, 0.34, -1.08, -0.32, 10, C.KitPowderWhite);
          M.addBox(pL0 - 1.12, pL0 - 0.32, -1.24, -1.04, zm + dz - 0.22, zm + dz + 0.22, mats.hazeGreyDark);
        }
      }
    }

    if (!skipStbd) {
      M.addQuad([pR0, -1.25, z0], [pR1, -1.25, z1], [pR1 + 1.35, -1.25, z1], [pR0 + 1.35, -1.25, z0], mats.hazeGreyDark);
      addStrut3D(F, [pR0 + 1.30, -0.22, z0], [pR1 + 1.30, -0.22, z1], 0.04, mats.hazeGreyHull);
      addStrut3D(F, [pR0 + 1.30, -0.72, z0], [pR1 + 1.30, -0.72, z1], 0.03, mats.hazeGreyHull);
      addStrut3D(F, [pR0 + 1.30, -1.25, z0], [pR0 + 1.30, -0.18, z0], 0.038, mats.hazeGreyDark);
      if ((i & 1) === 1) {
        for (const dz of [-0.85, 0.85]) {
          M.addCylinderY(pR0 + 0.72, zm + dz, 0.34, -1.08, -0.32, 10, C.KitPowderWhite);
          M.addBox(pR0 + 0.32, pR0 + 1.12, -1.24, -1.04, zm + dz - 0.22, zm + dz + 0.22, mats.hazeGreyDark);
        }
      }
    }

    // Deck-edge blue/amber naval marker lamps every 4th bay
    if ((i % 4) === 0) {
      if (!skipPort) E.addBox(pL0 - 0.14, pL0 + 0.04, 0.08, 0.20, zm - 0.08, zm + 0.08, mats.priFlyConsoleGlow);
      if (!skipStbd) E.addBox(pR0 - 0.04, pR0 + 0.14, 0.08, 0.20, zm - 0.08, zm + 0.08, mats.hangarWarmGlow);
    }
  }

  // Tilted Deck-Edge HF Whip Antennas (8 slender 8m whips angled outward over the ocean — iconic US Navy carrier detail!)
  for (const [wz, side] of [[-68, -1], [-48, -1], [14, -1], [68, -1], [-62, +1], [-44, +1], [54, +1], [76, +1]]) {
    const wx = side < 0 ? evalCarrierPortDeckX(wz) - 1.1 : evalCarrierStarboardDeckX(wz) + 1.1;
    addStrut3D(F, [wx, -0.9, wz], [wx + side * 6.8, 3.8, wz], 0.035, mats.hazeGreyHull);
  }

  // 3 Cantilevered Defensive Weapon Sponsons (Phalanx MK-15 CIWS White Radomes + RIM-116 RAM Launchers)
  const ciwsSponsons = [
    { x: evalCarrierPortDeckX(-66.0) - 2.6, y: -3.2, z: -66.0, side: -1 },      // Port Bow CIWS Sponson
    { x: evalCarrierPortDeckX( 74.0) - 2.6, y: -3.2, z:  74.0, side: -1 },      // Port Fantail CIWS + RAM Sponson
    { x: evalCarrierStarboardDeckX(64.0) + 2.6, y: -3.2, z:  64.0, side: +1 },  // Starboard Quarter CIWS Sponson
  ];
  for (const sp of ciwsSponsons) {
    // Armored sponson tub + diagonal hull gusset
    M.addBox(sp.x - 2.1, sp.x + 2.1, sp.y - 0.65, sp.y, sp.z - 3.2, sp.z + 3.2, mats.hazeGreyHull);
    M.addBox(sp.x - 2.2, sp.x + 2.2, sp.y, sp.y + 0.95, sp.z - 3.3, sp.z - 3.05, mats.hazeGreyDark);
    M.addBox(sp.x - 2.2, sp.x + 2.2, sp.y, sp.y + 0.95, sp.z + 3.05, sp.z + 3.3, mats.hazeGreyDark);
    addStrut3D(M, [sp.x - sp.side * 1.9, sp.y - 3.4, sp.z], [sp.x + sp.side * 1.4, sp.y - 0.5, sp.z], 0.34, mats.hazeGreyDark);
    // Phalanx MK-15 CIWS: octagonal barbette + trunnion + tall white cylindrical radome + 20mm Gatling barrel!
    M.addCylinderY(sp.x, sp.z - 1.1, 0.76, sp.y, sp.y + 1.05, 10, mats.hazeGreyHullAlt);
    M.addCylinderY(sp.x, sp.z - 1.1, 0.62, sp.y + 1.05, sp.y + 2.65, 14, C.KitPowderWhite);
    addUvSphere(M, sp.x, sp.y + 2.65, sp.z - 1.1, 0.62, 0.56, 0.62, 12, 8, C.KitPowderWhite, sp.y + 2.55);
    addStrut3D(M, [sp.x, sp.y + 1.15, sp.z - 1.1], [sp.x + sp.side * 1.45, sp.y + 1.35, sp.z - 1.5], 0.11, C.RubberMat);
    // Adjacent RIM-116 SeaRAM / RAM 21-cell angular launcher box
    M.addBox(sp.x - 0.85, sp.x + 0.85, sp.y, sp.y + 1.35, sp.z + 0.85, sp.z + 2.35, mats.hazeGreyHullAlt);
  }

  // Port-Side LSO Platform & IFLOLS ("Meatball" Optical Landing System) Indicator Box at z = +22m
  {
    const lx = evalCarrierPortDeckX(22.0) + 1.15;
    M.addBox(lx - 0.55, lx + 0.55, 0.0, 2.35, 21.3, 22.7, mats.hazeGreyDark);
    E.addQuad([lx + 0.56, 0.95, 21.45], [lx + 0.56, 0.95, 22.55], [lx + 0.56, 1.35, 22.55], [lx + 0.56, 1.35, 21.45], mats.greenStartGlow);
    E.addQuad([lx + 0.57, 1.35, 21.88], [lx + 0.57, 1.35, 22.12], [lx + 0.57, 1.95, 22.12], [lx + 0.57, 1.95, 21.88], mats.hangarWarmGlow);
  }

  /*----------------------------------------------------------------------------------------------------------------------------------
    C. 4-CHORD ALUMINUM BOX-TRUSS FIA START/FINISH GANTRY (z = +8.0m) + PIT CATCH FENCE + FLOODLIGHT TOWERS + TIRE DRIFT MARKS
  ----------------------------------------------------------------------------------------------------------------------------------*/
  // 4-Chord Cross-Braced Space-Frame Start/Finish Gantry spanning Main Straight (x = -0.85 .. +10.25m, y = 0 .. 6.2m)
  const gZ = 8.0, gY0 = 5.45, gY1 = 6.25;
  for (const gx of [-0.85, 10.25]) {
    // Vertical 4-post box-truss towers
    for (const dx of [-0.32, 0.32]) {
      for (const dz of [-0.32, 0.32]) {
        addStrut3D(F, [gx + dx, 0.0, gZ + dz], [gx + dx, gY1, gZ + dz], 0.055, C.ChromeMetal);
      }
    }
    for (let y = 0.0; y < gY0; y += 1.1) {
      addStrut3D(F, [gx - 0.32, y, gZ - 0.32], [gx + 0.32, y + 1.1, gZ + 0.32], 0.035, mats.hazeGreyDark);
      addStrut3D(F, [gx + 0.32, y, gZ - 0.32], [gx - 0.32, y + 1.1, gZ + 0.32], 0.035, mats.hazeGreyDark);
    }
  }
  // Horizontal box-truss span across track
  const trussSegs = 10;
  for (let s = 0; s < trussSegs; s++) {
    const xA = lerp(-1.15, 10.55, s / trussSegs);
    const xB = lerp(-1.15, 10.55, (s + 1) / trussSegs);
    for (const ty of [gY0, gY1]) {
      for (const tz of [gZ - 0.34, gZ + 0.34]) {
        addStrut3D(F, [xA, ty, tz], [xB, ty, tz], 0.05, C.ChromeMetal);
      }
    }
    addStrut3D(F, [xA, gY0, gZ - 0.34], [xB, gY1, gZ - 0.34], 0.035, mats.hazeGreyDark);
    addStrut3D(F, [xA, gY1, gZ + 0.34], [xB, gY0, gZ + 0.34], 0.035, mats.hazeGreyDark);
  }
  // Overhead FIA Timing Fascia Board + 5 Red Start Signal Pods + 2 Green Track-Live Signal Pods (facing +Z toward the Grid!)
  M.addBox(1.1, 8.1, 4.55, 5.42, gZ - 0.18, gZ + 0.18, C.RubberMat);
  for (let p = 0; p < 5; p++) {
    const px = 2.15 + p * 0.95;
    M.addBox(px - 0.24, px + 0.24, 4.66, 5.32, gZ + 0.16, gZ + 0.30, mats.hazeGreyDark);
    E.addQuad([px - 0.16, 4.74, gZ + 0.31], [px + 0.16, 4.74, gZ + 0.31], [px + 0.16, 5.24, gZ + 0.31], [px - 0.16, 5.24, gZ + 0.31], mats.redBeaconGlow);
  }
  for (const gx of [1.42, 7.78]) {
    E.addQuad([gx - 0.16, 4.74, gZ + 0.22], [gx + 0.16, 4.74, gZ + 0.22], [gx + 0.16, 5.24, gZ + 0.22], [gx - 0.16, 5.24, gZ + 0.22], mats.greenStartGlow);
  }

  // Pit-Wall Steel Debris Catch-Fence Stanchions & Horizontal Cables (x = 10.85m, z = -26 .. +26m)
  for (let fz = -26.0; fz <= 26.0; fz += 3.25) {
    addStrut3D(F, [10.85, 1.08, fz], [10.85, 3.15, fz], 0.042, mats.hazeGreyDark);
    addStrut3D(F, [10.85, 3.15, fz], [10.30, 3.65, fz], 0.038, mats.hazeGreyDark);
  }
  addStrut3D(F, [10.85, 2.15, -26.0], [10.85, 2.15, 26.0], 0.025, C.ChromeMetal);
  addStrut3D(F, [10.85, 3.15, -26.0], [10.85, 3.15, 26.0], 0.030, C.ChromeMetal);
  addStrut3D(F, [10.30, 3.65, -26.0], [10.30, 3.65, 26.0], 0.030, C.ChromeMetal);

  // 4 Tall Naval/Motorsport Stadium Floodlight Towers (Bow, Port Waist, Aft Island, Fantail)
  const floodTowers = [
    { x:  11.8, z: -74.0, h: 14.5, aimX: -2.0, aimZ: -84.0 }, // Bow Hairpin Flood Tower
    { x: -24.5, z:   8.5, h: 14.0, aimX: -16.0, aimZ: -16.0 }, // Port Angled-Deck Sponson Flood Tower
    { x:  18.2, z:  23.5, h: 15.5, aimX:  4.6, aimZ:  14.0 }, // Grid & Start/Finish Flood Tower
    { x:  10.8, z:  74.0, h: 14.0, aimX: -2.0, aimZ:  82.0 }, // Stern Fantail Flood Tower
  ];
  for (const ft of floodTowers) {
    M.addBox(ft.x - 0.55, ft.x + 0.55, 0.0, 0.65, ft.z - 0.55, ft.z + 0.55, C.SafetyYellow);
    addStrut3D(F, [ft.x - 0.26, 0.65, ft.z - 0.26], [ft.x - 0.12, ft.h, ft.z - 0.12], 0.065, mats.hazeGreyHull);
    addStrut3D(F, [ft.x + 0.26, 0.65, ft.z - 0.26], [ft.x + 0.12, ft.h, ft.z - 0.12], 0.065, mats.hazeGreyHull);
    addStrut3D(F, [ft.x + 0.26, 0.65, ft.z + 0.26], [ft.x + 0.12, ft.h, ft.z + 0.12], 0.065, mats.hazeGreyHull);
    addStrut3D(F, [ft.x - 0.26, 0.65, ft.z + 0.26], [ft.x - 0.12, ft.h, ft.z + 0.12], 0.065, mats.hazeGreyHull);
    const dx = ft.aimX - ft.x, dz = ft.aimZ - ft.z;
    const dl = Math.hypot(dx, dz) || 1.0;
    const rx = -dz / dl, rz = dx / dl;
    M.addBox(ft.x - 1.15, ft.x + 1.15, ft.h - 0.15, ft.h + 0.85, ft.z - 1.15, ft.z + 1.15, mats.hazeGreyDark);
    E.addQuad(
      [ft.x - rx * 1.05 + (dx / dl) * 0.55, ft.h - 0.05, ft.z - rz * 1.05 + (dz / dl) * 0.55],
      [ft.x + rx * 1.05 + (dx / dl) * 0.55, ft.h - 0.05, ft.z + rz * 1.05 + (dz / dl) * 0.55],
      [ft.x + rx * 1.05 + (dx / dl) * 0.35, ft.h + 0.78, ft.z + rz * 1.05 + (dz / dl) * 0.35],
      [ft.x - rx * 1.05 + (dx / dl) * 0.35, ft.h + 0.78, ft.z - rz * 1.05 + (dz / dl) * 0.35],
      mats.floodEmissive
    );
  }

  // Open Hangar Bay Warm Overhead Light Strips (inside all 3 open Hangar Bay cavities -> warm glow on elevators & sea!)
  for (const [hx, hz0, hz1] of [[14.2, -37.0, -23.0], [14.2, 27.0, 41.0], [-14.2, 33.0, 45.0]]) {
    E.addQuad([hx - 1.2, -1.62, hz0], [hx - 1.2, -1.62, hz1], [hx + 1.2, -1.62, hz1], [hx + 1.2, -1.62, hz0], mats.hangarWarmGlow);
  }

  // Twin Black Tire Drift / Oversteer Skid Arcs in Bow Cliff Hairpin & Port Sponson Esses!
  const track = sampleClosedCarrierTrack(320);
  const tPts = track.points;
  for (let i = 0; i < tPts.length; i++) {
    const a = tPts[i];
    const b = tPts[(i + 1) % tPts.length];
    const inBowDrift = a.z < -74.0;
    const inSponsonDrift = a.x < -17.5 && a.z > -42.0 && a.z < -4.0;
    if (!inBowDrift && !inSponsonDrift) continue;
    const driftOff = inBowDrift ? -0.95 : 1.15;
    for (const trackWheel of [-0.74, 0.74]) {
      const oA = driftOff + trackWheel;
      const oB = driftOff + trackWheel + 0.22 * Math.sin(i * 0.22);
      F.addQuad(
        [a.x + a.rx * (oA - 0.13), 0.021, a.z + a.rz * (oA - 0.13)],
        [b.x + b.rx * (oB - 0.13), 0.021, b.z + b.rz * (oB - 0.13)],
        [b.x + b.rx * (oB + 0.13), 0.021, b.z + b.rz * (oB + 0.13)],
        [a.x + a.rx * (oA + 0.13), 0.021, a.z + a.rz * (oA + 0.13)],
        C.VehicleTireRubber
      );
    }
  }

  return {
    islandAndRiggingMesh: M.finish(),
    fineDetailMesh: F.finish(),
    emissivePanelsMesh: E.finish(),
  };
}
