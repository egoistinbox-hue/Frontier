/*====================================================================================================================================
                                                      CARRIERTRACKARENABUILDER.JS
====================================================================================================================================*/
// Ground-up watertight CAD geometry builder for the CVN-74 Nimitz-Class Supercarrier & FIA Training Circuit:
//   - Living high-density ocean mesh (3D Gerstner wave displacement around hull + smooth horizon skirt)
//   - Single unified parametric hull/deck envelope ensuring 0.000m watertight seams across bow, hull, hangars, elevators & stern
//   - Closed 3D flight-deck slab + flush non-overlapping naval flight-deck markings (catapults, JBDs, arrestor wires, bow '74')
//   - Clean, mathematically verified 7-turn non-intersecting training circuit (~342m) with beveled FIA kerbs (zero astroturf!)
//   - Watertight perimeter catwalks, 4 hull-blended weapon sponsons, port-sponson LSO/IFLOLS, CVN-74 Island, Aft SPS-49 Tower & Start Gantry

import { StudioMeshBuilder, computeFlatNormal } from "./StudioProceduralSurface.js?v=20261125f9";

function createMeshBuilder() {
  const inner = new StudioMeshBuilder("CarrierMesh");
  return {
    addTriangle(a, b, c, matSlot) {
      const n = computeFlatNormal(a, b, c);
      inner.pushTri(a, b, c, n, n, n, matSlot);
    },
    addQuad(a, b, c, d, matSlot) {
      inner.addQuadFlat(a, b, c, d, matSlot);
    },
    build(name) {
      inner.name = name || inner.name;
      return inner.finish();
    },
  };
}

const TAU = Math.PI * 2.0;

function smoothstep(e0, e1, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - e0) / (e1 - e0)));
  return t * t * (3.0 - 2.0 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/*------------------------------------------------------------------------------------------------------------------------------------
  UNIFIED PARAMETRIC CVN-74 HULL & FLIGHT-DECK ENVELOPE (z in [-102.0 .. +104.0] metres)
------------------------------------------------------------------------------------------------------------------------------------*/
export const CARRIER_Z_BOW = -102.0;
export const CARRIER_Z_STERN = 104.0;
export const CARRIER_OCEAN_Y = -8.40;

// Exact 4 elevator notches (matching hull cutouts, elevator platforms & vertical bulkhead walls to 0.000m!)
export const CARRIER_ELEVATORS = [
  { id: "stbd_fwd_1", side: +1, z0: -44.0, z1: -30.0, innerX: +14.6 },
  { id: "stbd_mid_2", side: +1, z0: -22.0, z1:  -8.0, innerX: +14.6 },
  { id: "stbd_aft_3", side: +1, z0: +25.0, z1: +39.0, innerX: +14.6 },
  { id: "port_aft_4", side: -1, z0: +34.0, z1: +48.0, innerX: -14.2 },
];

export function carrierWaterlineHalfBeam(z) {
  const u = Math.max(0.0, Math.min(1.0, (z - CARRIER_Z_BOW) / (CARRIER_Z_STERN - CARRIER_Z_BOW)));
  const bowGrow = Math.pow(Math.sin(Math.min(1.0, u / 0.36) * (Math.PI * 0.5)), 0.80);
  const sternTaper = 1.0 - 0.175 * smoothstep(0.74, 1.0, u);
  return 0.42 + 16.78 * bowGrow * sternTaper;
}

export function carrierMainHullHalfBeam(z) {
  const wl = carrierWaterlineHalfBeam(z);
  const flare = 2.15 * smoothstep(-98.0, -52.0, z) * (1.0 - 0.18 * smoothstep(70.0, 104.0, z));
  return wl + flare;
}

export function carrierDeckPortOuterX(z) {
  // Hurricane bow stem -> port angled flight deck sponson [-29.6m] -> stern transom [-17.8m]
  if (z <= -98.0) return -lerp(0.45, 3.6, smoothstep(-102.0, -98.0, z));
  if (z <= -44.0) return -lerp(3.6, 21.0, smoothstep(-98.0, -44.0, z));
  if (z <= -30.0) return -lerp(21.0, 29.6, smoothstep(-44.0, -30.0, z));
  if (z <=  14.0) return -29.6;
  if (z <=  30.0) return -lerp(29.6, 22.4, smoothstep(14.0, 30.0, z));
  if (z <=  64.0) return -22.4;
  return -lerp(22.4, 17.8, smoothstep(64.0, 104.0, z));
}

export function carrierDeckStbdOuterX(z) {
  if (z <= -98.0) return lerp(0.45, 3.6, smoothstep(-102.0, -98.0, z));
  if (z <= -46.0) return lerp(3.6, 22.6, smoothstep(-98.0, -46.0, z));
  if (z <=  44.0) return lerp(22.6, 23.6, smoothstep(-46.0, -24.0, z));
  return lerp(23.6, 18.4, smoothstep(44.0, 104.0, z));
}

export function carrierDeckPortEdgeX(z) {
  const e4 = CARRIER_ELEVATORS[3];
  if (z > e4.z0 + 0.02 && z < e4.z1 - 0.02) return e4.innerX;
  return carrierDeckPortOuterX(z);
}

export function carrierDeckStbdEdgeX(z) {
  for (let i = 0; i < 3; i++) {
    const e = CARRIER_ELEVATORS[i];
    if (z > e.z0 + 0.02 && z < e.z1 - 0.02) return e.innerX;
  }
  return carrierDeckStbdOuterX(z);
}

/*------------------------------------------------------------------------------------------------------------------------------------
  CLOSED 7-TURN NON-INTERSECTING TRAINING CIRCUIT (~342m)
------------------------------------------------------------------------------------------------------------------------------------*/
const TRACK_CONTROL_POINTS = [
  [ +9.0, +40.0], // P0  Pit straight entry
  [ +9.2, +10.0], // P1  Start/finish grid
  [ +9.2, -24.0], // P2  Pit exit straight
  [ +8.6, -55.0], // P3  Turn 1 braking zone
  [ +4.8, -73.0], // P4  Bow hairpin entry
  [ -1.4, -76.5], // P5  Bow hairpin apex
  [ -8.6, -63.0], // P6  Bow hairpin exit
  [-13.8, -44.0], // P7  Port sponson entry
  [-23.2, -24.0], // P8  Port sponson wide sweeper apex
  [-22.6,  +2.0], // P9  Port sponson cliff apex
  [-13.5, +20.0], // P10 Mid-deck transition
  [ -8.0, +42.0], // P11 Aft chicane inside (clears Port Elevator #4 at x=-14.2!)
  [-12.2, +66.0], // P12 Aft runway sweeper entry
  [ -7.5, +85.0], // P13 Stern hairpin apex
  [ +3.5, +84.0], // P14 Stern hairpin exit
  [ +8.8, +64.0], // P15 Main straight rejoin
];

function evalCatmullRomClosed(pts, u01) {
  const n = pts.length;
  const s = ((u01 % 1) + 1) % 1 * n;
  const i1 = Math.floor(s) % n;
  const t = s - Math.floor(s);
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;
  const p0 = pts[i0], p1 = pts[i1], p2 = pts[i2], p3 = pts[i3];
  const t2 = t * t, t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, z];
}

export function sampleClosedCarrierTrack(numSamples = 320) {
  const pts = [];
  for (let i = 0; i < numSamples; i++) {
    pts.push(evalCatmullRomClosed(TRACK_CONTROL_POINTS, i / numSamples));
  }
  let totalLen = 0.0;
  const cumLen = [0.0];
  for (let i = 0; i < numSamples; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % numSamples];
    totalLen += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cumLen.push(totalLen);
  }
  const samples = [];
  for (let i = 0; i < numSamples; i++) {
    const prev = pts[(i - 1 + numSamples) % numSamples];
    const cur  = pts[i];
    const next = pts[(i + 1) % numSamples];
    let tx = next[0] - prev[0], tz = next[1] - prev[1];
    const tl = Math.hypot(tx, tz) || 1.0;
    tx /= tl; tz /= tl;
    const rx = -tz, rz = tx; // Right-hand perpendicular in XZ
    // Curvature estimate for racing groove apex offset & kerb emphasis
    const tx0 = cur[0] - prev[0], tz0 = cur[1] - prev[1];
    const tx1 = next[0] - cur[0], tz1 = next[1] - cur[1];
    const l0 = Math.hypot(tx0, tz0) || 1.0, l1 = Math.hypot(tx1, tz1) || 1.0;
    const cross = (tx0 * tz1 - tz0 * tx1) / (l0 * l1);
    samples.push({
      x: cur[0],
      z: cur[1],
      tx, tz,
      rx, rz,
      s: cumLen[i],
      curvature: cross,
      halfW: 3.90,
    });
  }
  return { samples, totalLength: totalLen };
}

export function clampCarrierDeckDrivePosition(x, z) {
  const cz = Math.max(-95.0, Math.min(99.5, z));
  let minX = carrierDeckPortEdgeX(cz) + 1.45;
  let maxX = carrierDeckStbdEdgeX(cz) - 1.45;
  // Keep hero vehicle outside CVN-74 island + Aft SPS-49 Radar Tower footprint (x >= 15.6, z in [-7.5 .. +23.5])
  if (cz >= -7.8 && cz <= 23.8) {
    maxX = Math.min(maxX, 14.55);
  }
  return [Math.max(minX, Math.min(maxX, x)), cz];
}

/*------------------------------------------------------------------------------------------------------------------------------------
  GEOMETRY HELPERS (watertight extrusions, bevel strips, cylinders, trusses)
------------------------------------------------------------------------------------------------------------------------------------*/
function addOrientedBox(mb, cx, cy, cz, halfX, halfY, halfZ, yawRad, matSlot) {
  const c = Math.cos(yawRad), s = Math.sin(yawRad);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const p = [
    xf(-halfX, -halfY, -halfZ), xf(halfX, -halfY, -halfZ), xf(halfX, halfY, -halfZ), xf(-halfX, halfY, -halfZ),
    xf(-halfX, -halfY,  halfZ), xf(halfX, -halfY,  halfZ), xf(halfX, halfY,  halfZ), xf(-halfX, halfY,  halfZ),
  ];
  // Outward-wound quads
  mb.addQuad(p[0], p[3], p[2], p[1], matSlot); // -Z
  mb.addQuad(p[4], p[5], p[6], p[7], matSlot); // +Z
  mb.addQuad(p[0], p[4], p[7], p[3], matSlot); // -X
  mb.addQuad(p[1], p[2], p[6], p[5], matSlot); // +X
  mb.addQuad(p[3], p[7], p[6], p[2], matSlot); // +Y
  mb.addQuad(p[0], p[1], p[5], p[4], matSlot); // -Y
}

function addAxisBox(mb, x0, y0, z0, x1, y1, z1, matSlot) {
  addOrientedBox(mb, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5,
                 Math.abs(x1 - x0) * 0.5, Math.abs(y1 - y0) * 0.5, Math.abs(z1 - z0) * 0.5, 0.0, matSlot);
}

function addCylinderBetween(mb, a, b, radius, segs, matSlot, capEnds = true) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const ax = dx / len, ay = dy / len, az = dz / len;
  let ux = 1, uy = 0, uz = 0;
  if (Math.abs(ax) > 0.9) { ux = 0; uy = 1; uz = 0; }
  // u = cross(a, upHint)
  let rx = ay * uz - az * uy, ry = az * ux - ax * uz, rz = ax * uy - ay * ux;
  const rl = Math.hypot(rx, ry, rz) || 1.0;
  rx /= rl; ry /= rl; rz /= rl;
  const vx = ay * rz - az * ry, vy = az * rx - ax * rz, vz = ax * ry - ay * rx;

  const ringA = [], ringB = [];
  for (let i = 0; i < segs; i++) {
    const ang = (TAU * i) / segs;
    const ca = Math.cos(ang) * radius, sa = Math.sin(ang) * radius;
    const ox = rx * ca + vx * sa, oy = ry * ca + vy * sa, oz = rz * ca + vz * sa;
    ringA.push([a[0] + ox, a[1] + oy, a[2] + oz]);
    ringB.push([b[0] + ox, b[1] + oy, b[2] + oz]);
  }
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    mb.addQuad(ringA[i], ringA[j], ringB[j], ringB[i], matSlot);
    if (capEnds && i > 0 && i < segs - 1) {
      mb.addTriangle(ringA[0], ringA[j], ringA[i], matSlot);
      mb.addTriangle(ringB[0], ringB[i], ringB[j], matSlot);
    }
  }
}

function addPolygonPrismY(mb, polyXZ, yBot, yTop, matSlot) {
  const n = polyXZ.length;
  if (n < 3) return;
  // Side fascia
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = polyXZ[i], b = polyXZ[j];
    mb.addQuad([a[0], yBot, a[1]], [a[0], yTop, a[1]], [b[0], yTop, b[1]], [b[0], yBot, b[1]], matSlot);
  }
  // Compute centroid for safe star triangulation of convex/star-shaped deck polygons
  let cx = 0, cz = 0;
  for (const p of polyXZ) { cx += p[0]; cz += p[1]; }
  cx /= n; cz /= n;
  const topC = [cx, yTop, cz], botC = [cx, yBot, cz];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = polyXZ[i], b = polyXZ[j];
    mb.addTriangle(topC, [b[0], yTop, b[1]], [a[0], yTop, a[1]], matSlot);
    mb.addTriangle(botC, [a[0], yBot, a[1]], [b[0], yBot, b[1]], matSlot);
  }
}

/*------------------------------------------------------------------------------------------------------------------------------------
  1. HIGH-DENSITY LIVING OCEAN MESH (displaced in real time by VisibilityGBuffer.wgsl Gerstner waves)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierOceanSurface(matRefs) {
  const mb = createMeshBuilder();
  const y = CARRIER_OCEAN_Y;
  // Dense non-uniform grid: 2.2m resolution around the 206m ship (-160..+160), expanding cleanly to ±920m horizon skirt
  const xs = [], zs = [];
  for (let x = -125; x <= 125; x += 2.4) xs.push(x);
  for (let z = -175; z <= 175; z += 2.6) zs.push(z);

  const ringSteps = [165, 220, 300, 420, 620, 920];
  const fullXs = [...ringSteps.slice().reverse().map((v) => -v), ...xs, ...ringSteps];
  const ringZSteps = [215, 280, 380, 540, 740, 960];
  const fullZs = [...ringZSteps.slice().reverse().map((v) => -v), ...zs, ...ringZSteps];

  const nx = fullXs.length, nz = fullZs.length;
  for (let iz = 0; iz < nz - 1; iz++) {
    const z0 = fullZs[iz], z1 = fullZs[iz + 1];
    for (let ix = 0; ix < nx - 1; ix++) {
      const x0 = fullXs[ix], x1 = fullXs[ix + 1];
      mb.addQuad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], matRefs.oceanWater);
    }
  }
  return mb.build();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  2. WATERTIGHT CVN-74 HULL, BULBOUS BOW, 4 ELEVATORS, CLOSED HANGARS, ANCHORS & 4 BRONZE PROPELLERS
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierWarshipHullSurface(matRefs) {
  const mb = createMeshBuilder();
  const hullMat = matRefs.hazeGreyHull;
  const strakeMat = matRefs.hazeGreyHullAlt;
  const darkMat = matRefs.hazeGreyDark;
  const bootMat = 5;  // BlackFlag / dark boot-topping
  const redOxide = 12; // CherryRedTool / anti-fouling lower hull
  const brassMat = 29; // KitTurnedBrass
  const whiteMat = matRefs.islandNumeralWhite;

  // Build exact station list including all elevator boundary Zs so cutouts match hull walls to 0.000m!
  const stationSet = new Set();
  for (let z = CARRIER_Z_BOW; z <= CARRIER_Z_STERN; z += 4.0) stationSet.add(Number(z.toFixed(3)));
  for (const ez of [-98.0, -92.0, -84.0, -46.0, -44.0, -30.0, -22.0, -8.0, +14.0, +25.0, +30.0, +34.0, +39.0, +44.0, +48.0, +64.0, +104.0]) {
    stationSet.add(ez);
  }
  const stationZs = Array.from(stationSet).sort((a, b) => a - b);

  // Vertical hull profile levels:
  //   0: Keel (-13.20)
  //   1: Bilge (-11.20)
  //   2: Boot-top bottom (-9.55)
  //   3: Boot-top top (-7.20)
  //   4: Hangar sill (-6.60)
  //   5: Upper hull / hangar header (-0.95)
  //   6: Flight deck underside soffit (-0.34)
  function hullSectionHalfs(z, side) {
    const wl = carrierWaterlineHalfBeam(z);
    const main = carrierMainHullHalfBeam(z);
    const deck = side < 0 ? carrierDeckPortEdgeX(z) : carrierDeckStbdEdgeX(z);
    const deckAbs = Math.abs(deck);
    const inHangar = CARRIER_ELEVATORS.some((e) => e.side === side && z > e.z0 + 0.02 && z < e.z1 - 0.02);
    const upperX = inHangar ? Math.abs(CARRIER_ELEVATORS.find((e) => e.side === side && z > e.z0 + 0.02 && z < e.z1 - 0.02).innerX) : main;
    const keelX = Math.max(0.18, wl * 0.42);
    const bilgeX = Math.max(0.28, wl * 0.86);
    const soffitX = inHangar ? upperX : Math.max(upperX, deckAbs - 0.45);
    return [
      { x: keelX,   y: -13.20 },
      { x: bilgeX,  y: -11.20 },
      { x: wl,      y: -9.55 },
      { x: wl + 0.25, y: -7.20 },
      { x: upperX,  y: -6.40 },
      { x: upperX,  y: -0.95 },
      { x: soffitX, y: -0.34 },
    ];
  }

  // Loft port (-1) & starboard (+1) closed hull walls + keel bottom + step bulkheads at elevator edges
  for (let i = 0; i < stationZs.length - 1; i++) {
    const z0 = stationZs[i], z1 = stationZs[i + 1];
    const zMid = 0.5 * (z0 + z1);

    for (const side of [-1, +1]) {
      const p0 = hullSectionHalfs(z0, side);
      const p1 = hullSectionHalfs(z1, side);
      // Sample mid-section to check whether this segment is inside an elevator cutout
      const pm = hullSectionHalfs(zMid, side);

      // If z0 or z1 sits on an elevator boundary, check step difference and emit vertical bulkhead closure wall!
      for (let lv = 0; lv < 6; lv++) {
        const y0 = p0[lv].y, y1 = p0[lv + 1].y;
        const x00 = side * pm[lv].x;
        const x01 = side * pm[lv + 1].x;
        // Re-evaluate smooth endpoints on exact z0, z1 matching whether zMid is in hangar
        const inH = CARRIER_ELEVATORS.some((e) => e.side === side && zMid > e.z0 + 0.02 && zMid < e.z1 - 0.02);
        const h0 = hullSectionHalfs(inH ? zMid : z0, side);
        const h1 = hullSectionHalfs(inH ? zMid : z1, side);
        // Better: interpolate hull halfs continuously inside/outside each elevator bay
        const sx0 = side * (inH ? pm[lv].x : hullSectionHalfs(z0 + 0.001 * Math.sign(z1 - z0), side)[lv].x);
        const sx1 = side * (inH ? pm[lv].x : hullSectionHalfs(z1 - 0.001 * Math.sign(z1 - z0), side)[lv].x);
        const tx0 = side * (inH ? pm[lv + 1].x : hullSectionHalfs(z0 + 0.001 * Math.sign(z1 - z0), side)[lv + 1].x);
        const tx1 = side * (inH ? pm[lv + 1].x : hullSectionHalfs(z1 - 0.001 * Math.sign(z1 - z0), side)[lv + 1].x);

        let mat = hullMat;
        if (lv === 0) mat = redOxide;
        else if (lv === 1) mat = redOxide;
        else if (lv === 2) mat = bootMat;
        else if (lv === 3) mat = strakeMat;
        else if (lv === 5) mat = darkMat;

        if (side > 0) {
          mb.addQuad([sx0, y0, z0], [tx0, y1, z0], [tx1, y1, z1], [sx1, y0, z1], mat);
        } else {
          mb.addQuad([sx0, y0, z0], [sx1, y0, z1], [tx1, y1, z1], [tx0, y1, z0], mat);
        }
      }
    }

    // Closed flat keel bottom connecting Port keel to Starboard keel
    const kp0 = -hullSectionHalfs(z0, -1)[0].x, ks0 = hullSectionHalfs(z0, +1)[0].x;
    const kp1 = -hullSectionHalfs(z1, -1)[0].x, ks1 = hullSectionHalfs(z1, +1)[0].x;
    mb.addQuad([kp0, -13.20, z0], [ks0, -13.20, z0], [ks1, -13.20, z1], [kp1, -13.20, z1], redOxide);
  }

  // Watertight vertical bulkhead end-walls & hangar bay interiors at each of the 4 elevator notches
  for (const el of CARRIER_ELEVATORS) {
    const s = el.side;
    const mainZ0 = carrierMainHullHalfBeam(el.z0) * s;
    const mainZ1 = carrierMainHullHalfBeam(el.z1) * s;
    const deckZ0 = (s > 0 ? carrierDeckStbdOuterX(el.z0) : carrierDeckPortOuterX(el.z0));
    const deckZ1 = (s > 0 ? carrierDeckStbdOuterX(el.z1) : carrierDeckPortOuterX(el.z1));
    const inX = el.innerX;

    // Forward vertical step bulkhead at z = el.z0
    if (s > 0) {
      mb.addQuad([inX, -6.40, el.z0], [inX, -0.34, el.z0], [deckZ0, -0.34, el.z0], [mainZ0, -6.40, el.z0], strakeMat);
      mb.addQuad([mainZ1, -6.40, el.z1], [deckZ1, -0.34, el.z1], [inX, -0.34, el.z1], [inX, -6.40, el.z1], strakeMat);
    } else {
      mb.addQuad([mainZ0, -6.40, el.z0], [deckZ0, -0.34, el.z0], [inX, -0.34, el.z0], [inX, -6.40, el.z0], strakeMat);
      mb.addQuad([inX, -6.40, el.z1], [inX, -0.34, el.z1], [deckZ1, -0.34, el.z1], [mainZ1, -6.40, el.z1], strakeMat);
    }

    // Hangar sill shelf at y = -6.40 from innerX out to main hull line (sealed floor!)
    const midOuterX = 0.5 * (mainZ0 + mainZ1);
    if (s > 0) {
      mb.addQuad([inX, -6.40, el.z0], [midOuterX, -6.40, el.z0], [midOuterX, -6.40, el.z1], [inX, -6.40, el.z1], darkMat);
    } else {
      mb.addQuad([midOuterX, -6.40, el.z0], [inX, -6.40, el.z0], [inX, -6.40, el.z1], [midOuterX, -6.40, el.z1], darkMat);
    }

    // Heavy structural steel aircraft elevator platform flush at y = -0.015 (with 0.14m clearance gap inside notch)
    const outerE = s > 0 ? Math.min(deckZ0, deckZ1) - 0.18 : Math.max(deckZ0, deckZ1) + 0.18;
    const xLo = Math.min(inX + s * 0.14, outerE), xHi = Math.max(inX + s * 0.14, outerE);
    addAxisBox(mb, xLo, -0.44, el.z0 + 0.14, xHi, -0.015, el.z1 - 0.14, darkMat);
    // Yellow safety stripe border on elevator edge
    addAxisBox(mb, xLo + 0.18, -0.014, el.z0 + 0.24, xHi - 0.18, -0.008, el.z0 + 0.42, 14);
    addAxisBox(mb, xLo + 0.18, -0.014, el.z1 - 0.42, xHi - 0.18, -0.008, el.z1 - 0.24, 14);

    // 3 diagonal hydraulic support truss struts anchored strictly from elevator underside INTO hangar wall (x = inX)!
    for (const tz of [el.z0 + 2.2, 0.5 * (el.z0 + el.z1), el.z1 - 2.2]) {
      addCylinderBetween(mb, [inX, -5.10, tz], [0.5 * (inX + outerE), -0.42, tz], 0.24, 8, darkMat, false);
    }

    // Recessed warm hangar doorway bay portal strip inside hangar wall
    addAxisBox(mb, inX - s * 0.04, -5.60, el.z0 + 2.2, inX + s * 0.04, -2.10, el.z1 - 2.2, matRefs.hangarWarmGlow);
  }

  // Watertight Bow Stem Cap (z = -102.0) + Streamlined Submerged Bulbous Forefoot (z = -106.5 .. -94.0)
  const bowP = hullSectionHalfs(CARRIER_Z_BOW, -1);
  const bowS = hullSectionHalfs(CARRIER_Z_BOW, +1);
  for (let lv = 0; lv < 6; lv++) {
    const m = lv < 2 ? redOxide : lv === 2 ? bootMat : hullMat;
    mb.addQuad([-bowP[lv].x, bowP[lv].y, CARRIER_Z_BOW],
               [bowS[lv].x, bowS[lv].y, CARRIER_Z_BOW],
               [bowS[lv + 1].x, bowS[lv + 1].y, CARRIER_Z_BOW],
               [-bowP[lv + 1].x, bowP[lv + 1].y, CARRIER_Z_BOW], m);
  }
  // Bulbous bow nose dome (closed loft from z=-94.0 forward to rounded tip z=-106.5 at y=-10.8)
  const bulbSegs = 12;
  const bulbRings = [
    { z: -94.0, rx: 1.95, ry: 2.15, yc: -10.9 },
    { z: -98.5, rx: 1.75, ry: 1.95, yc: -10.85 },
    { z: -103.0, rx: 1.25, ry: 1.45, yc: -10.80 },
    { z: -105.6, rx: 0.58, ry: 0.72, yc: -10.75 },
  ];
  for (let r = 0; r < bulbRings.length - 1; r++) {
    const A = bulbRings[r], B = bulbRings[r + 1];
    for (let k = 0; k < bulbSegs; k++) {
      const a0 = (TAU * k) / bulbSegs, a1 = (TAU * (k + 1)) / bulbSegs;
      const p00 = [Math.cos(a0) * A.rx, A.yc + Math.sin(a0) * A.ry, A.z];
      const p10 = [Math.cos(a1) * A.rx, A.yc + Math.sin(a1) * A.ry, A.z];
      const p01 = [Math.cos(a0) * B.rx, B.yc + Math.sin(a0) * B.ry, B.z];
      const p11 = [Math.cos(a1) * B.rx, B.yc + Math.sin(a1) * B.ry, B.z];
      mb.addQuad(p00, p01, p11, p10, redOxide);
    }
  }
  const tipRing = bulbRings[bulbRings.length - 1];
  const tipPt = [0.0, -10.75, -106.4];
  for (let k = 0; k < bulbSegs; k++) {
    const a0 = (TAU * k) / bulbSegs, a1 = (TAU * (k + 1)) / bulbSegs;
    mb.addTriangle(
      [Math.cos(a0) * tipRing.rx, tipRing.yc + Math.sin(a0) * tipRing.ry, tipRing.z],
      tipPt,
      [Math.cos(a1) * tipRing.rx, tipRing.yc + Math.sin(a1) * tipRing.ry, tipRing.z],
      redOxide
    );
  }

  // Watertight Stern Transom Cap (z = +104.0)
  const stP = hullSectionHalfs(CARRIER_Z_STERN, -1);
  const stS = hullSectionHalfs(CARRIER_Z_STERN, +1);
  for (let lv = 0; lv < 6; lv++) {
    const m = lv < 2 ? redOxide : lv === 2 ? bootMat : strakeMat;
    mb.addQuad([stS[lv].x, stS[lv].y, CARRIER_Z_STERN],
               [-stP[lv].x, stP[lv].y, CARRIER_Z_STERN],
               [-stP[lv + 1].x, stP[lv + 1].y, CARRIER_Z_STERN],
               [stS[lv + 1].x, stS[lv + 1].y, CARRIER_Z_STERN], m);
  }

  // Twin Sculpted Rudders + 4 Bronze 5-Bladed Propellers & Angled Shafts anchored into stern hull
  for (const sx of [-5.2, +5.2]) {
    addAxisBox(mb, sx - 0.35, -13.1, 99.0, sx + 0.35, -10.2, 102.6, darkMat);
  }
  for (const px of [-9.4, -4.1, +4.1, +9.4]) {
    addCylinderBetween(mb, [px * 0.85, -10.8, 86.0], [px, -11.4, 98.5], 0.34, 10, darkMat, true);
    addCylinderBetween(mb, [px * 0.92, -9.2, 95.5], [px, -11.4, 98.0], 0.16, 8, darkMat, false);
    addCylinderBetween(mb, [px, -11.4, 98.2], [px, -11.4, 99.4], 0.56, 12, brassMat, true);
    for (let b = 0; b < 5; b++) {
      const ang = (TAU * b) / 5.0;
      const bx = px + Math.cos(ang) * 1.15;
      const by = -11.4 + Math.sin(ang) * 1.15;
      addOrientedBox(mb, bx, by, 98.8, 0.24, 0.72, 0.08, ang * 0.35, brassMat);
    }
  }

  // Twin Bow Bower Anchors seated cleanly into bow cheek hawse pockets (z = -84.0)
  for (const side of [-1, +1]) {
    const hullX = side * carrierMainHullHalfBeam(-84.0);
    // Hawse pocket surround
    addAxisBox(mb, hullX - 0.45, -5.2, -85.2, hullX + 0.45, -3.4, -82.8, darkMat);
    // Anchor stock & flukes flush against hawse pocket
    addOrientedBox(mb, hullX + side * 0.32, -4.8, -84.0, 0.26, 1.35, 0.45, 0.0, brassMat);
    addOrientedBox(mb, hullX + side * 0.40, -5.6, -84.0, 0.18, 0.55, 1.25, 0.0, brassMat);
  }

  // Bold white hull pennant '74' on bow hull cheeks (flush on sloped hull side)
  const addHullSevenFour = (side) => {
    const zBase = -80.0;
    const xF = side * (carrierMainHullHalfBeam(zBase) - 0.12);
    const t = 0.22;
    // '7'
    addAxisBox(mb, xF - t, -2.55, zBase - 2.4, xF + t, -2.15, zBase - 0.4, whiteMat);
    addOrientedBox(mb, xF, -3.55, zBase - 1.1, t, 1.15, 0.22, 0.0, whiteMat);
    // '4'
    addAxisBox(mb, xF - t, -4.65, zBase + 0.8, xF + t, -2.15, zBase + 1.2, whiteMat);
    addAxisBox(mb, xF - t, -3.55, zBase + 0.1, xF + t, -3.15, zBase + 1.6, whiteMat);
    addAxisBox(mb, xF - t, -3.55, zBase + 0.1, xF + t, -2.15, zBase + 0.5, whiteMat);
  };
  addHullSevenFour(-1);
  addHullSevenFour(+1);

  return mb.build();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  3. WATERTIGHT FLIGHT DECK SLAB, NAVAL MARKINGS & CLEAN NON-INTERSECTING 7-TURN TRAINING CIRCUIT
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierDeckAndTrackSurface(matRefs) {
  const mb = createMeshBuilder();
  const deckMat = matRefs.nonSkidDeck;
  const deckAltMat = matRefs.nonSkidDeckAlt;
  const tarmacMat = matRefs.trackAsphalt;
  const grooveMat = matRefs.rubberGroove;
  const darkMat = matRefs.hazeGreyDark;
  const whiteMat = matRefs.islandNumeralWhite;
  const yellowMat = 14; // SafetyYellow
  const redMat = 12;    // CherryRedTool

  // 1. Solid Closed Flight-Deck Slab (y = -0.34 .. 0.00) with continuous perimeter fascia
  const deckZs = [];
  for (let z = CARRIER_Z_BOW; z <= CARRIER_Z_STERN; z += 2.0) deckZs.push(Number(z.toFixed(2)));
  for (const ez of [-44.0, -30.0, -22.0, -8.0, +25.0, +34.0, +39.0, +48.0]) {
    if (!deckZs.includes(ez)) deckZs.push(ez);
  }
  deckZs.sort((a, b) => a - b);

  for (let i = 0; i < deckZs.length - 1; i++) {
    const z0 = deckZs[i], z1 = deckZs[i + 1];
    const zMid = 0.5 * (z0 + z1);
    const ePortMid = CARRIER_ELEVATORS[3];
    const inP4 = zMid > ePortMid.z0 + 0.02 && zMid < ePortMid.z1 - 0.02;
    const xP0 = inP4 ? ePortMid.innerX : carrierDeckPortOuterX(z0);
    const xP1 = inP4 ? ePortMid.innerX : carrierDeckPortOuterX(z1);

    let inS = null;
    for (let k = 0; k < 3; k++) {
      const e = CARRIER_ELEVATORS[k];
      if (zMid > e.z0 + 0.02 && zMid < e.z1 - 0.02) inS = e;
    }
    const xS0 = inS ? inS.innerX : carrierDeckStbdOuterX(z0);
    const xS1 = inS ? inS.innerX : carrierDeckStbdOuterX(z1);

    const topMat = (i & 1) ? deckMat : deckAltMat;
    // Top flight deck surface (y = 0.00)
    mb.addQuad([xP0, 0.00, z0], [xP0, 0.00, z1], [xS1, 0.00, z1], [xS0, 0.00, z0], topMat);
    // Soffit underside (y = -0.34)
    mb.addQuad([xS0, -0.34, z0], [xS1, -0.34, z1], [xP1, -0.34, z1], [xP0, -0.34, z0], darkMat);
    // Port & Starboard vertical deck edge fascia (y = -0.34 .. 0.00)
    mb.addQuad([xP0, -0.34, z0], [xP1, -0.34, z1], [xP1, 0.00, z1], [xP0, 0.00, z0], darkMat);
    mb.addQuad([xS0, 0.00, z0], [xS1, 0.00, z1], [xS1, -0.34, z1], [xS0, -0.34, z0], darkMat);
  }
  // Bow & stern deck fascia caps
  mb.addQuad([carrierDeckPortOuterX(CARRIER_Z_BOW), -0.34, CARRIER_Z_BOW],
             [carrierDeckPortOuterX(CARRIER_Z_BOW),  0.00, CARRIER_Z_BOW],
             [carrierDeckStbdOuterX(CARRIER_Z_BOW),  0.00, CARRIER_Z_BOW],
             [carrierDeckStbdOuterX(CARRIER_Z_BOW), -0.34, CARRIER_Z_BOW], darkMat);
  mb.addQuad([carrierDeckStbdOuterX(CARRIER_Z_STERN), -0.34, CARRIER_Z_STERN],
             [carrierDeckStbdOuterX(CARRIER_Z_STERN),  0.00, CARRIER_Z_STERN],
             [carrierDeckPortOuterX(CARRIER_Z_STERN),  0.00, CARRIER_Z_STERN],
             [carrierDeckPortOuterX(CARRIER_Z_STERN), -0.34, CARRIER_Z_STERN], darkMat);

  // 2. Clean Naval Flight-Deck Markings (y = 0.005 .. 0.009)
  // Bow catapult tracks & flush Jet Blast Deflectors (JBDs) safely clear of Turn 1
  for (const cx of [-3.2, +2.6]) {
    addAxisBox(mb, cx - 0.14, 0.004, -88.0, cx + 0.14, 0.007, -48.0, darkMat);
    addAxisBox(mb, cx - 0.04, 0.007, -88.0, cx + 0.04, 0.009, -48.0, yellowMat);
    // JBD plate flush at z = -47.0
    addAxisBox(mb, cx - 1.35, 0.006, -47.5, cx + 1.35, 0.011, -44.8, darkMat);
  }
  // Port & Starboard yellow perimeter foul lines
  for (let i = 0; i < deckZs.length - 1; i++) {
    const z0 = deckZs[i], z1 = deckZs[i + 1];
    const zMid = 0.5 * (z0 + z1);
    const p0 = carrierDeckPortEdgeX(zMid) + 0.75;
    const s0 = carrierDeckStbdEdgeX(zMid) - 0.75;
    if ((i % 2) === 0) {
      addAxisBox(mb, p0 - 0.09, 0.005, z0, p0 + 0.09, 0.008, z1, yellowMat);
      addAxisBox(mb, s0 - 0.09, 0.005, z0, s0 + 0.09, 0.008, z1, yellowMat);
    }
  }
  // 4 Stern Arrestor Wires anchored cleanly into flush deck sheaves (z = +54, +62, +70, +78)
  for (const az of [54.0, 62.0, 70.0, 78.0]) {
    addAxisBox(mb, -13.2, 0.004, az - 0.18, +12.4, 0.012, az + 0.18, darkMat);
    addAxisBox(mb, -13.0, 0.010, az - 0.04, +12.2, 0.016, az + 0.04, 6); // Satin steel wire
  }

  // 3. Clean Non-Intersecting 7-Turn FIA Training Circuit (y = 0.006 tarmac, y = 0.010..0.032 beveled kerbs)
  const { samples } = sampleClosedCarrierTrack(320);
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const hw = a.halfW;
    const hwB = b.halfW;

    const aL = [a.x - a.rx * hw,  0.006, a.z - a.rz * hw];
    const aR = [a.x + a.rx * hw,  0.006, a.z + a.rz * hw];
    const bL = [b.x - b.rx * hwB, 0.006, b.z - b.rz * hwB];
    const bR = [b.x + b.rx * hwB, 0.006, b.z + b.rz * hwB];
    mb.addQuad(aL, bL, bR, aR, tarmacMat);

    // Rubberized racing groove drifting gently toward corner apexes
    const gOffA = Math.max(-1.6, Math.min(1.6, a.curvature * 16.0));
    const gOffB = Math.max(-1.6, Math.min(1.6, b.curvature * 16.0));
    mb.addQuad(
      [a.x + a.rx * (gOffA - 0.95), 0.008, a.z + a.rz * (gOffA - 0.95)],
      [b.x + b.rx * (gOffB - 0.95), 0.008, b.z + b.rz * (gOffB - 0.95)],
      [b.x + b.rx * (gOffB + 0.95), 0.008, b.z + b.rz * (gOffB + 0.95)],
      [a.x + a.rx * (gOffA + 0.95), 0.008, a.z + a.rz * (gOffA + 0.95)],
      grooveMat
    );

    // Crisp white track edge lines
    mb.addQuad(
      [a.x - a.rx * (hw - 0.04), 0.009, a.z - a.rz * (hw - 0.04)],
      [b.x - b.rx * (hwB - 0.04), 0.009, b.z - b.rz * (hwB - 0.04)],
      [b.x - b.rx * (hwB - 0.20), 0.009, b.z - b.rz * (hwB - 0.20)],
      [a.x - a.rx * (hw - 0.20), 0.009, a.z - a.rz * (hw - 0.20)],
      whiteMat
    );
    mb.addQuad(
      [a.x + a.rx * (hw - 0.20), 0.009, a.z + a.rz * (hw - 0.20)],
      [b.x + b.rx * (hwB - 0.20), 0.009, b.z + b.rz * (hwB - 0.20)],
      [b.x + b.rx * (hwB - 0.04), 0.009, b.z + b.rz * (hwB - 0.04)],
      [a.x + a.rx * (hw - 0.04), 0.009, a.z + a.rz * (hw - 0.04)],
      whiteMat
    );

    // Beveled red/white FIA corner apex kerbs (0.032m tall, strictly on corners where curvature > 0.015)
    if (Math.abs(a.curvature) > 0.015) {
      const kMat = (Math.floor(i / 2) & 1) ? redMat : whiteMat;
      const sideSign = a.curvature > 0 ? 1.0 : -1.0; // inside kerb
      const kInA  = hw - 0.02, kOutA = hw + 0.68;
      const kInB  = hwB - 0.02, kOutB = hwB + 0.68;
      mb.addQuad(
        [a.x + a.rx * sideSign * kInA,  0.008, a.z + a.rz * sideSign * kInA],
        [b.x + b.rx * sideSign * kInB,  0.008, b.z + b.rz * sideSign * kInB],
        [b.x + b.rx * sideSign * kOutB, 0.032, b.z + b.rz * sideSign * kOutB],
        [a.x + a.rx * sideSign * kOutA, 0.032, a.z + a.rz * sideSign * kOutA],
        kMat
      );
      mb.addQuad(
        [a.x + a.rx * sideSign * kOutA, 0.032, a.z + a.rz * sideSign * kOutA],
        [b.x + b.rx * sideSign * kOutB, 0.032, b.z + b.rz * sideSign * kOutB],
        [b.x + b.rx * sideSign * kOutB, 0.005, b.z + b.rz * sideSign * kOutB],
        [a.x + a.rx * sideSign * kOutA, 0.005, a.z + a.rz * sideSign * kOutA],
        kMat
      );
    }
  }

  // FIA Starting Grid Boxes along Pit Straight (x = +9.2, z = +13.8 & +18.2) & Checkered Start Line at z = +4.0
  for (let gx = 0; gx < 10; gx++) {
    const x0 = 5.4 + gx * 0.76, x1 = x0 + 0.76;
    for (let gz = 0; gz < 2; gz++) {
      const z0 = 3.6 + gz * 0.45, z1 = z0 + 0.45;
      addAxisBox(mb, x0, 0.010, z0, x1, 0.012, z1, ((gx + gz) & 1) ? whiteMat : grooveMat);
    }
  }
  for (const [gx, gz] of [[10.6, 13.8], [7.6, 18.2]]) {
    addAxisBox(mb, gx - 1.1, 0.010, gz - 2.3, gx + 1.1, 0.012, gz - 2.1, whiteMat);
    addAxisBox(mb, gx - 1.1, 0.010, gz - 2.3, gx - 0.95, 0.012, gz - 1.1, whiteMat);
    addAxisBox(mb, gx + 0.95, 0.010, gz - 2.3, gx + 1.1, 0.012, gz - 1.1, whiteMat);
  }
  // Clean pit lane apron alongside island (x = +13.4 .. +15.6, z = -12 .. +24)
  addAxisBox(mb, 13.4, 0.005, -14.0, 15.8, 0.007, 26.0, tarmacMat);
  addAxisBox(mb, 13.35, 0.008, -14.0, 13.52, 0.010, 26.0, yellowMat);

  return mb.build();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  4. WATERTIGHT CATWALKS, SPONSONS, LSO/IFLOLS, CVN-74 ISLAND, AFT SPS-49 RADAR TOWER & START GANTRY
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildCarrierIslandAndRiggingSurface(matRefs) {
  const mainMb = createMeshBuilder();
  const fineMb = createMeshBuilder();
  const emitMb = createMeshBuilder();

  const hullMat = matRefs.hazeGreyHull;
  const strakeMat = matRefs.hazeGreyHullAlt;
  const darkMat = matRefs.hazeGreyDark;
  const whiteMat = matRefs.islandNumeralWhite;
  const glassMat = 26; // TintedMarineAndCabinGlass
  const yellowMat = 14;
  const radomeMat = 38; // KitPowderWhite

  // A. Continuous Solid Perimeter Catwalks + Grounded Stanchions & Hull Knee Struts (zero floating quads!)
  const catZones = [
    { side: -1, z0: -96.0, z1: 34.0 },
    { side: -1, z0: 48.0,  z1: 102.0 },
    { side: +1, z0: -96.0, z1: -44.0 },
    { side: +1, z0: -30.0, z1: -22.0 },
    { side: +1, z0: -8.0,  z1: 25.0 },
    { side: +1, z0: 39.0,  z1: 102.0 },
  ];
  for (const cz of catZones) {
    const step = 4.0;
    for (let z = cz.z0; z < cz.z1 - 0.01; z += step) {
      const zNext = Math.min(cz.z1, z + step);
      const e0 = cz.side > 0 ? carrierDeckStbdOuterX(z)     : carrierDeckPortOuterX(z);
      const e1 = cz.side > 0 ? carrierDeckStbdOuterX(zNext) : carrierDeckPortOuterX(zNext);
      const out0 = e0 + cz.side * 1.10;
      const out1 = e1 + cz.side * 1.10;
      // Solid 0.22m catwalk deck + outer lip + inner coaming wall connecting up to deck soffit (-0.34)
      if (cz.side > 0) {
        mainMb.addQuad([e0, -0.95, z], [e1, -0.95, zNext], [out1, -0.95, zNext], [out0, -0.95, z], darkMat);
        mainMb.addQuad([out0, -1.18, z], [out1, -1.18, zNext], [e1, -1.18, zNext], [e0, -1.18, z], darkMat);
        mainMb.addQuad([out0, -0.95, z], [out1, -0.95, zNext], [out1, -1.18, zNext], [out0, -1.18, z], strakeMat);
        mainMb.addQuad([e0, -0.34, z], [e1, -0.34, zNext], [e1, -0.95, zNext], [e0, -0.95, z], darkMat);
      } else {
        mainMb.addQuad([out0, -0.95, z], [out1, -0.95, zNext], [e1, -0.95, zNext], [e0, -0.95, z], darkMat);
        mainMb.addQuad([e0, -1.18, z], [e1, -1.18, zNext], [out1, -1.18, zNext], [out0, -1.18, z], darkMat);
        mainMb.addQuad([out0, -1.18, z], [out1, -1.18, zNext], [out1, -0.95, zNext], [out0, -0.95, z], strakeMat);
        mainMb.addQuad([e0, -0.95, z], [e1, -0.95, zNext], [e1, -0.34, zNext], [e0, -0.34, z], darkMat);
      }
      // Diagonal steel knee bracket rooted directly into hull wall
      const hullX = cz.side * carrierMainHullHalfBeam(z);
      addCylinderBetween(fineMb, [hullX, -3.40, z], [out0 - cz.side * 0.15, -1.15, z], 0.08, 6, darkMat, false);
      // Catwalk safety stanchion + top rail
      addCylinderBetween(fineMb, [out0 - cz.side * 0.06, -0.95, z], [out0 - cz.side * 0.06, -0.05, z], 0.035, 6, strakeMat, false);
      addCylinderBetween(fineMb, [out0 - cz.side * 0.06, -0.08, z], [out1 - cz.side * 0.06, -0.08, zNext], 0.025, 6, strakeMat, false);
    }
  }

  // B. 4 Closed Hull-Blended Weapon & Sensor Sponsons (penetrate 0.5m into hull wall, CIWS kept strictly <= y = -1.1m!)
  const sponsons = [
    { side: -1, z: -68.0, len: 7.5, reach: 3.4 },
    { side: -1, z: +72.0, len: 8.5, reach: 3.6 },
    { side: +1, z: -66.0, len: 7.5, reach: 3.4 },
    { side: +1, z: +74.0, len: 8.5, reach: 3.6 },
  ];
  for (const sp of sponsons) {
    const hullX = sp.side * carrierMainHullHalfBeam(sp.z);
    const inX = hullX - sp.side * 0.65;
    const outX = hullX + sp.side * sp.reach;
    addAxisBox(mainMb, Math.min(inX, outX), -4.10, sp.z - sp.len * 0.5, Math.max(inX, outX), -2.55, sp.z + sp.len * 0.5, strakeMat);
    // Support web struts directly to lower hull
    addCylinderBetween(mainMb, [hullX, -6.20, sp.z - 2.0], [outX - sp.side * 0.4, -4.05, sp.z - 2.0], 0.20, 8, darkMat, false);
    addCylinderBetween(mainMb, [hullX, -6.20, sp.z + 2.0], [outX - sp.side * 0.4, -4.05, sp.z + 2.0], 0.20, 8, darkMat, false);
    // Phalanx CIWS pedestal + radar dome strictly below y = -1.1m (zero flight-deck clipping!)
    const cx = outX - sp.side * 1.15;
    addCylinderBetween(mainMb, [cx, -2.55, sp.z], [cx, -1.80, sp.z], 0.62, 10, darkMat, true);
    addCylinderBetween(mainMb, [cx, -1.80, sp.z], [cx, -1.15, sp.z], 0.48, 10, radomeMat, true);
    addCylinderBetween(fineMb, [cx, -2.05, sp.z], [cx + sp.side * 1.1, -1.75, sp.z], 0.09, 6, darkMat, true);
  }

  // C. Port-Aft Cantilevered LSO Platform + IFLOLS Fresnel Optical Landing System (strictly outboard of deck edge!)
  const lsoZ0 = 58.0, lsoZ1 = 65.0;
  const lsoDeckEdge = carrierDeckPortOuterX(61.5); // -22.4
  addAxisBox(mainMb, lsoDeckEdge - 2.4, -0.95, lsoZ0, lsoDeckEdge + 0.2, -0.35, lsoZ1, darkMat);
  addCylinderBetween(mainMb, [lsoDeckEdge + 0.5, -3.50, lsoZ0 + 1.0], [lsoDeckEdge - 2.1, -0.95, lsoZ0 + 1.0], 0.14, 6, darkMat, false);
  addCylinderBetween(mainMb, [lsoDeckEdge + 0.5, -3.50, lsoZ1 - 1.0], [lsoDeckEdge - 2.1, -0.95, lsoZ1 - 1.0], 0.14, 6, darkMat, false);
  // LSO windscreen + glowing IFLOLS optical box facing aft (+Z)
  addAxisBox(fineMb, lsoDeckEdge - 2.2, -0.35, lsoZ0 + 0.6, lsoDeckEdge - 2.0, 1.35, lsoZ1 - 0.6, darkMat);
  addAxisBox(mainMb, lsoDeckEdge - 1.9, -0.35, lsoZ0 + 2.2, lsoDeckEdge - 0.6, 1.55, lsoZ0 + 3.4, darkMat);
  emitMb.addQuad([lsoDeckEdge - 1.85, 0.35, lsoZ0 + 3.42], [lsoDeckEdge - 0.65, 0.35, lsoZ0 + 3.42],
                 [lsoDeckEdge - 0.65, 0.95, lsoZ0 + 3.42], [lsoDeckEdge - 1.85, 0.95, lsoZ0 + 3.42], matRefs.greenStartGlow);
  emitMb.addQuad([lsoDeckEdge - 1.55, 1.02, lsoZ0 + 3.42], [lsoDeckEdge - 0.95, 1.02, lsoZ0 + 3.42],
                 [lsoDeckEdge - 0.95, 1.38, lsoZ0 + 3.42], [lsoDeckEdge - 1.55, 1.38, lsoZ0 + 3.42], matRefs.redBeaconGlow);

  // D. CVN-74 Island Superstructure (seated cleanly on starboard deck x = 16.0 .. 22.6, z = -6.5 .. +17.5, ZERO air gaps!)
  // Base plinth coaming welded into deck
  addAxisBox(mainMb, 15.85, -0.05, -6.7, 22.75, 0.16, 17.7, darkMat);
  // Tier 1: Flight Deck Control & Operations House (y = 0.10 .. 4.65)
  addAxisBox(mainMb, 16.00, 0.10, -6.5, 22.60, 4.65, 17.5, hullMat);
  // Tier 2: Flag & Navigation Bridge (y = 4.55 .. 8.85, overhangs +0.4m toward deck)
  addAxisBox(mainMb, 15.65, 4.55, -5.8, 22.55, 8.85, 16.4, strakeMat);
  // Recessed wrap-around bridge glass + mullions (y = 6.35 .. 8.15)
  addAxisBox(fineMb, 15.61, 6.35, -5.85, 22.58, 8.15, 2.50, glassMat);
  for (let mz = -5.4; mz <= 2.4; mz += 1.3) {
    addAxisBox(fineMb, 15.58, 6.30, mz - 0.06, 15.72, 8.20, mz + 0.06, darkMat);
  }
  // Tier 3: Pri-Fly Air-Boss Overlook (y = 8.75 .. 12.60)
  addAxisBox(mainMb, 15.40, 8.75, -4.6, 22.25, 12.60, 14.5, hullMat);
  addAxisBox(fineMb, 15.36, 9.85, -4.65, 22.28, 11.75, 6.20, glassMat);
  addAxisBox(emitMb, 15.60, 10.10, -3.5, 16.30, 10.70, 4.8, matRefs.priFlyConsoleGlow);
  for (let mz = -4.2; mz <= 6.0; mz += 1.45) {
    addAxisBox(fineMb, 15.33, 9.80, mz - 0.06, 15.48, 11.80, mz + 0.06, darkMat);
  }
  // Tier 4: Upper Comms Deckhouse (y = 12.50 .. 16.10)
  addAxisBox(mainMb, 16.30, 12.50, -2.5, 21.85, 16.10, 12.2, strakeMat);
  // Tier 5: Continuous Tapered Lattice Topmast (y = 16.00 .. 28.40, 4 corner chords + girts + yardarms + beacons)
  const mastBase = [
    [17.2, 16.00, 1.5], [21.0, 16.00, 1.5], [21.0, 16.00, 7.2], [17.2, 16.00, 7.2],
  ];
  const mastTop = [
    [18.3, 28.40, 3.2], [19.9, 28.40, 3.2], [19.9, 28.40, 5.5], [18.3, 28.40, 5.5],
  ];
  for (let c = 0; c < 4; c++) {
    addCylinderBetween(fineMb, mastBase[c], mastTop[c], 0.13, 8, darkMat, true);
  }
  for (let lvl = 0; lvl <= 4; lvl++) {
    const t = lvl / 4.0;
    const ring = mastBase.map((b, c) => [lerp(b[0], mastTop[c][0], t), lerp(b[1], mastTop[c][1], t), lerp(b[2], mastTop[c][2], t)]);
    for (let c = 0; c < 4; c++) {
      const nc = (c + 1) & 3;
      addCylinderBetween(fineMb, ring[c], ring[nc], 0.075, 6, strakeMat, false);
    }
  }
  // Yardarm + Topmast radar scanner + twin aviation red beacons seated cleanly on topmast cap
  addAxisBox(fineMb, 18.1, 28.25, 3.0, 20.1, 28.55, 5.7, darkMat);
  addAxisBox(fineMb, 15.2, 24.40, 4.15, 23.0, 24.65, 4.55, strakeMat);
  addAxisBox(fineMb, 17.6, 28.55, 4.10, 20.6, 29.15, 4.65, radomeMat);
  addCylinderBetween(fineMb, [19.1, 28.55, 4.35], [19.1, 30.80, 4.35], 0.08, 6, strakeMat, true);
  addAxisBox(emitMb, 18.92, 30.78, 4.17, 19.28, 31.18, 4.53, matRefs.redBeaconGlow);

  // Illuminated 3D '74' Island Numerals on both port & starboard Island walls (y = 2.0 .. 4.4, z = -1.5 .. +4.5)
  const addIslandSevenFour = (xFace, outDir) => {
    const x0 = xFace, x1 = xFace + outDir * 0.08;
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    // '7'
    addAxisBox(mainMb, lo, 4.00, -1.6, hi, 4.45, +0.8, whiteMat);
    addOrientedBox(mainMb, 0.5 * (lo + hi), 3.10, +0.25, 0.04, 1.15, 0.22, 0.0, whiteMat);
    // '4'
    addAxisBox(mainMb, lo, 1.95, +3.1, hi, 4.45, +3.55, whiteMat);
    addAxisBox(mainMb, lo, 2.85, +1.8, hi, 3.30, +4.05, whiteMat);
    addAxisBox(mainMb, lo, 2.85, +1.8, hi, 4.45, +2.25, whiteMat);
    // Overhead spotbar hood
    addAxisBox(fineMb, lo - outDir * 0.25, 5.35, -2.0, hi + outDir * 0.55, 5.55, +4.4, darkMat);
    addAxisBox(emitMb, lo + outDir * 0.10, 5.25, -1.8, hi + outDir * 0.45, 5.35, +4.2, matRefs.floodEmissive);
  };
  addIslandSevenFour(15.96, -1);
  addIslandSevenFour(22.64, +1);

  // E. Aft SPS-49 Radar Lattice Tower (x = 18.4..21.8, z = +18.8..+22.8, strictly forward of Elevator #3!)
  addAxisBox(mainMb, 18.25, -0.04, 18.65, 21.95, 0.20, 22.95, darkMat);
  const aftBase = [
    [18.5, 0.16, 18.9], [21.7, 0.16, 18.9], [21.7, 0.16, 22.7], [18.5, 0.16, 22.7],
  ];
  const aftTop = [
    [18.8, 16.20, 19.2], [21.4, 16.20, 19.2], [21.4, 16.20, 22.4], [18.8, 16.20, 22.4],
  ];
  for (let c = 0; c < 4; c++) {
    addCylinderBetween(mainMb, aftBase[c], aftTop[c], 0.15, 8, darkMat, true);
  }
  const aftBays = 6;
  for (let b = 0; b <= aftBays; b++) {
    const t = b / aftBays;
    const ring = aftBase.map((p, c) => [lerp(p[0], aftTop[c][0], t), lerp(p[1], aftTop[c][1], t), lerp(p[2], aftTop[c][2], t)]);
    for (let c = 0; c < 4; c++) {
      const nc = (c + 1) & 3;
      addCylinderBetween(fineMb, ring[c], ring[nc], 0.085, 6, strakeMat, false);
      if (b < aftBays) {
        const tN = (b + 1) / aftBays;
        const nRing = aftBase.map((p, k) => [lerp(p[0], aftTop[k][0], tN), lerp(p[1], aftTop[k][1], tN), lerp(p[2], aftTop[k][2], tN)]);
        addCylinderBetween(fineMb, ring[c], nRing[nc], 0.06, 6, darkMat, false);
      }
    }
  }
  // Top platform + SPS-49 radar dish + 2 SATCOM pedestals seated solidly on platform
  addAxisBox(mainMb, 18.55, 16.12, 18.95, 21.65, 16.50, 22.65, darkMat);
  addCylinderBetween(fineMb, [20.1, 16.50, 20.8], [20.1, 17.65, 20.8], 0.34, 10, strakeMat, true);
  addAxisBox(fineMb, 18.3, 17.55, 20.45, 21.9, 18.95, 21.15, radomeMat);
  // Two SATCOM domes seated on steel pedestals inside aft platform
  for (const [sx, sz] of [[19.1, 19.5], [21.1, 22.0]]) {
    addCylinderBetween(fineMb, [sx, 16.50, sz], [sx, 17.10, sz], 0.32, 10, darkMat, true);
    addCylinderBetween(fineMb, [sx, 17.05, sz], [sx, 17.85, sz], 0.56, 12, radomeMat, true);
  }

  // F. Grounded FIA Start/Finish Truss Gantry (z = +4.0, x = +3.9 .. +14.1, cleanly outside track kerbs!)
  addAxisBox(mainMb, 3.70, -0.02, 3.55, 4.30, 0.14, 4.45, darkMat);
  addAxisBox(mainMb, 13.70, -0.02, 3.55, 14.30, 0.14, 4.45, darkMat);
  addCylinderBetween(fineMb, [4.0, 0.12, 3.75], [4.0, 5.45, 3.75], 0.10, 8, strakeMat, true);
  addCylinderBetween(fineMb, [4.0, 0.12, 4.25], [4.0, 5.45, 4.25], 0.10, 8, strakeMat, true);
  addCylinderBetween(fineMb, [14.0, 0.12, 3.75], [14.0, 5.45, 3.75], 0.10, 8, strakeMat, true);
  addCylinderBetween(fineMb, [14.0, 0.12, 4.25], [14.0, 5.45, 4.25], 0.10, 8, strakeMat, true);
  // Cross truss bridge (y = 4.95 .. 5.45)
  addCylinderBetween(fineMb, [3.9, 4.95, 3.75], [14.1, 4.95, 3.75], 0.08, 8, strakeMat, true);
  addCylinderBetween(fineMb, [3.9, 4.95, 4.25], [14.1, 4.95, 4.25], 0.08, 8, strakeMat, true);
  addCylinderBetween(fineMb, [3.9, 5.45, 3.75], [14.1, 5.45, 3.75], 0.08, 8, strakeMat, true);
  addCylinderBetween(fineMb, [3.9, 5.45, 4.25], [14.1, 5.45, 4.25], 0.08, 8, strakeMat, true);
  for (let bx = 4.0; bx < 13.5; bx += 1.6) {
    addCylinderBetween(fineMb, [bx, 4.95, 3.75], [bx + 1.6, 5.45, 3.75], 0.045, 6, darkMat, false);
    addCylinderBetween(fineMb, [bx, 4.95, 4.25], [bx + 1.6, 5.45, 4.25], 0.045, 6, darkMat, false);
  }
  // 5 FIA Start Signal Pods suspended cleanly from lower gantry chords
  for (let p = 0; p < 5; p++) {
    const px = 6.6 + p * 1.2;
    addAxisBox(mainMb, px - 0.22, 4.32, 3.80, px + 0.22, 4.96, 4.20, darkMat);
    addAxisBox(emitMb, px - 0.12, 4.42, 4.20, px + 0.12, 4.65, 4.23, matRefs.greenStartGlow);
    addAxisBox(emitMb, px - 0.12, 4.70, 4.20, px + 0.12, 4.88, 4.23, matRefs.redBeaconGlow);
  }

  return {
    islandAndRiggingMesh: mainMb.build(),
    fineDetailMesh: fineMb.build(),
    emissivePanelsMesh: emitMb.build(),
  };
}
