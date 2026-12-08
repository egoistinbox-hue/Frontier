/*====================================================================================================================================
                                                    CARRIERTRACKARENABUILDER.JS
====================================================================================================================================*/
// Procedural 1:1 SI-metric Naval Supercarrier Motorsport Training Arena ("CVN-74" Flight-Deck Circuit).
// Inspired by Nimitz/Ford-class carrier naval architecture & the iconic "Ultimate Racetrack" carrier circuit:
//   - Realistic flared Haze-Grey warship hull, bulbous bow, boot-top waterline, cantilevered sponson ribs, flush deck-edge
//     elevators, recessed perimeter catwalks, steel safety nets, life-raft canisters, Phalanx CIWS & RAM sponsons, JBDs.
//   - Multi-tier Starboard Island Superstructure with angled dark-glass Pri-Fly & Navigation Bridge, floodlit "74" hull
//     numeral boards, lattice radar mast, planar phased-array radars, SATCOM radomes, and aviation obstruction beacons.
//   - Zero aircraft: full closed-loop 8.4m FIA/motorsport training circuit with continuous white boundary lines, dashed
//     centerline, 3D beveled red-and-white sawtooth apex/exit curbs, braking-zone markers, rubber racing groove & drift
//     skid arcs, checkered Start/Finish line, FIA overhead light gantry, P1-P6 starting grid boxes, and Starboard Pit Lane.

import { StudioMeshBuilder } from "./StudioProceduralSurface.js";
import { StudioMaterialCode } from "../Levels/StudioMaterialPalette.js";

const TAU = Math.PI * 2.0;
const DEG2RAD = Math.PI / 180.0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(t) {
  return t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
}

function piecewiseLinear(z, knots) {
  if (z <= knots[0][0]) return knots[0][1];
  for (let i = 0; i + 1 < knots.length; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z <= z1) {
      const t = clamp01((z - z0) / Math.max(1e-6, z1 - z0));
      // Smoothstep blend near corners so hull & deck planform stay crisp yet organic
      const s = t * t * (3.0 - 2.0 * t);
      return lerp(v0, v1, 0.72 * t + 0.28 * s);
    }
  }
  return knots[knots.length - 1][1];
}

// Asymmetric Nimitz/Ford-inspired Flight Deck Half-Beam Profiles (z in [-92, +92], -Z = Bow, +Z = Stern)
const PORT_DECK_KNOTS = [
  [-92.0,  -8.8],
  [-74.0, -13.2],
  [-56.0, -17.8],
  [-42.0, -25.8], // Port angled-deck forward waist corner
  [-14.0, -28.2], // Maximum port angled-deck overhang
  [ 28.0, -22.8], // ~9-deg angled-deck recovery cant
  [ 58.0, -18.4],
  [ 78.0, -15.6],
  [ 92.0, -12.8],
];

const STARBOARD_DECK_KNOTS = [
  [-92.0,   8.8],
  [-72.0,  14.8],
  [-50.0,  21.8],
  [-36.0,  23.6], // Forward Pit & Elevator #1 zone
  [ 42.0,  23.6], // Island & Elevator #2 zone
  [ 66.0,  19.8],
  [ 82.0,  16.2],
  [ 92.0,  12.8],
];

// Hull Waterline Half-Beam (symmetric sleek naval hull beneath the overhanging sponsons)
const HULL_WATERLINE_KNOTS = [
  [-96.0,  0.35], // Raked stem / bulbous bow tip
  [-86.0,  3.80],
  [-68.0,  9.20],
  [-42.0, 13.80],
  [  0.0, 14.80],
  [ 44.0, 14.40],
  [ 74.0, 11.80],
  [ 92.0,  8.20], // Transom fantail stern
];

export function evalCarrierPortDeckX(z) {
  return piecewiseLinear(z, PORT_DECK_KNOTS);
}

export function evalCarrierStarboardDeckX(z) {
  return piecewiseLinear(z, STARBOARD_DECK_KNOTS);
}

export function evalCarrierWaterlineHalfBeam(z) {
  return piecewiseLinear(z, HULL_WATERLINE_KNOTS);
}

/**
 * Clamps WASD driving coordinates so the controllable car can roam the entire 184m flight deck & pit lane
 * without driving off the catwalks into the sea or clipping through the Starboard Island Superstructure.
 */
export function clampCarrierDeckDrivePosition(x, z) {
  const cz = Math.max(-89.0, Math.min(89.0, z));
  const minX = evalCarrierPortDeckX(cz) + 1.55;
  let maxX = evalCarrierStarboardDeckX(cz) - 1.55;
  // Keep clear of Starboard Island footprint (x in [16.4, 23.2], z in [-14.8, +14.8])
  if (cz > -15.6 && cz < 15.6 && x > 15.2) {
    maxX = Math.min(maxX, 15.2);
  }
  const cx = Math.max(minX, Math.min(maxX, x));
  return [cx, cz];
}

// Closed-loop Catmull-Rom Track Control Waypoints (Counter-Clockwise around the Flight Deck)
const TRACK_CONTROL_POINTS = [
  [  5.2,  44.0], // P0  Main Straight entry
  [  5.2,  20.0], // P1  Starting Grid
  [  5.2,  -4.0], // P2  Abeam Pri-Fly & Island "74"
  [  5.2, -32.0], // P3  Bow Braking Zone
  [  4.8, -56.0], // P4  Turn 1 Bow Hairpin turn-in
  [  2.4, -74.5], // P5  Bow Hairpin approach
  [ -2.6, -78.2], // P6  Hurricane Bow Hairpin Apex (just aft of giant "74" bow stencil)
  [ -8.0, -69.5], // P7  Bow Hairpin exit near port coaming
  [ -8.8, -50.0], // P8  Short chute into Port Sponson Esses
  [-19.2, -34.0], // P9  Turn 2 Port Angled-Deck Sponson Sweep
  [-20.6, -14.0], // P10 Turn 3 Outer Sponson Apex overhanging the ocean
  [ -8.4,   2.0], // P11 Esses switchback right-hander
  [-15.8,  20.0], // P12 Turn 4 Waist Chicane left apex
  [ -9.4,  40.0], // P13 Stern approach chute
  [ -8.4,  62.5], // P14 Turn 5 Fantail Hairpin turn-in
  [ -1.6,  76.5], // P15 Turn 6 Fantail Wake Apex
  [  4.6,  65.5], // P16 Exit onto Starboard Main Straight
];

function catmullRom2D(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function sampleClosedCarrierTrack(sampleCount = 288) {
  const nCtrl = TRACK_CONTROL_POINTS.length;
  const raw = [];
  const rawSteps = nCtrl * 24;
  for (let i = 0; i < rawSteps; i++) {
    const u = (i / rawSteps) * nCtrl;
    const seg = Math.floor(u) % nCtrl;
    const t = u - Math.floor(u);
    const p0 = TRACK_CONTROL_POINTS[(seg + nCtrl - 1) % nCtrl];
    const p1 = TRACK_CONTROL_POINTS[seg];
    const p2 = TRACK_CONTROL_POINTS[(seg + 1) % nCtrl];
    const p3 = TRACK_CONTROL_POINTS[(seg + 2) % nCtrl];
    raw.push(catmullRom2D(p0, p1, p2, p3, t));
  }

  // Arc-length parameterization for uniform curbing, dashes, and smooth normals
  const cumLen = [0.0];
  for (let i = 1; i <= rawSteps; i++) {
    const a = raw[i - 1];
    const b = raw[i % rawSteps];
    cumLen.push(cumLen[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLen = cumLen[rawSteps];

  const pts = [];
  let cursor = 0;
  for (let k = 0; k < sampleCount; k++) {
    const targetS = (k / sampleCount) * totalLen;
    while (cursor + 1 < rawSteps && cumLen[cursor + 1] < targetS) cursor++;
    const s0 = cumLen[cursor];
    const s1 = cumLen[cursor + 1];
    const f = clamp01((targetS - s0) / Math.max(1e-6, s1 - s0));
    const a = raw[cursor];
    const b = raw[(cursor + 1) % rawSteps];
    pts.push({ x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), s: targetS });
  }

  // Compute tangent (tx, tz), right-hand outward normal (rx, rz), and signed curvature kappa
  for (let k = 0; k < sampleCount; k++) {
    const prev = pts[(k + sampleCount - 1) % sampleCount];
    const next = pts[(k + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1.0;
    const tx = dx / len;
    const tz = dz / len;
    // In right-handed Y-up (forward = [tx, 0, tz], up = [0, 1, 0]): right = forward x up = [-tz, 0, tx]
    pts[k].tx = tx;
    pts[k].tz = tz;
    pts[k].rx = -tz;
    pts[k].rz =  tx;
  }
  const ds = totalLen / sampleCount;
  for (let k = 0; k < sampleCount; k++) {
    const prev = pts[(k + sampleCount - 1) % sampleCount];
    const next = pts[(k + 1) % sampleCount];
    const dtx = (next.tx - prev.tx) / (2.0 * ds);
    const dtz = (next.tz - prev.tz) / (2.0 * ds);
    // Signed curvature (> 0 curves toward +right, < 0 curves toward -right / left)
    pts[k].kappa = dtx * pts[k].rx + dtz * pts[k].rz;
  }

  return { samples: pts, totalLength: totalLen, stepMeters: ds };
}

/**
 * Helper to draw crisp naval block numerals "7" and "4" either flat on the deck (horizontal) or on vertical plates.
 */
function addStencilDigits74(B, mode, origin, height, thickness, matSlot) {
  const stroke = height * 0.16;
  const charW  = height * 0.56;
  const gap    = height * 0.18;

  const emitRect = (u0, v0, u1, v1) => {
    const cu = 0.5 * (u0 + u1), cv = 0.5 * (v0 + v1);
    const hu = 0.5 * Math.abs(u1 - u0), hv = 0.5 * Math.abs(v1 - v0);
    if (mode === "deckBow") {
      // Flat on Y = origin[1], u along +X, v along -Z (readable from bow/above looking forward)
      B.addBox([origin[0] + cu, origin[1], origin[2] - cv], [hu, thickness, hv], matSlot);
    } else if (mode === "islandPort") {
      // Vertical on port side of Island (-X normal): u along +Z, v along +Y
      B.addBox([origin[0], origin[1] + cv, origin[2] + cu], [thickness, hv, hu], matSlot);
    } else if (mode === "islandStarboard") {
      // Vertical on starboard side of Island (+X normal): u along -Z, v along +Y
      B.addBox([origin[0], origin[1] + cv, origin[2] - cu], [thickness, hv, hu], matSlot);
    }
  };

  // Digit "7" (left character: u in [-charW - gap*0.5, -gap*0.5], v in [0, height])
  const x7L = -charW - gap * 0.5;
  const x7R = -gap * 0.5;
  emitRect(x7L, height - stroke, x7R, height);                       // Top horizontal bar
  emitRect(x7R - stroke, height * 0.52, x7R, height - stroke * 0.5); // Upper-right stem
  emitRect(x7L + charW * 0.24, 0.0, x7L + charW * 0.24 + stroke, height * 0.58); // Lower-center stem
  emitRect(x7L + charW * 0.34, height * 0.44, x7R - stroke * 0.2, height * 0.62); // Diagonal bridge

  // Digit "4" (right character: u in [+gap*0.5, +gap*0.5 + charW], v in [0, height])
  const x4L = gap * 0.5;
  const x4R = gap * 0.5 + charW;
  emitRect(x4R - stroke * 1.15, 0.0, x4R - stroke * 0.15, height);   // Full vertical right stem
  emitRect(x4L, height * 0.34, x4R, height * 0.34 + stroke * 0.92);  // Horizontal crossbar
  emitRect(x4L, height * 0.34 + stroke * 0.8, x4L + stroke, height * 0.88); // Left upper vertical/angled leg
}

/*====================================================================================================================================
  1. EXTERIOR: ENDLESS OCEAN, CHURNING BOW/STERN WAKE, HORIZON SKY DOME & LOWER FLARED WARSHIP HULL
====================================================================================================================================*/
export function buildCarrierOceanAndHullSurface(mats) {
  const C = StudioMaterialCode;
  const B = new StudioMeshBuilder("CarrierOceanAndHull");
  const waterY = -14.5;

  // 1A. Deep Maritime Ocean Plane (460m x 460m subdivided grid so distance specular glints nicely)
  const oceanHalf = 240.0;
  const oceanGrid = 14;
  for (let gz = 0; gz < oceanGrid; gz++) {
    const z0 = lerp(-oceanHalf, oceanHalf, gz / oceanGrid);
    const z1 = lerp(-oceanHalf, oceanHalf, (gz + 1) / oceanGrid);
    for (let gx = 0; gx < oceanGrid; gx++) {
      const x0 = lerp(-oceanHalf, oceanHalf, gx / oceanGrid);
      const x1 = lerp(-oceanHalf, oceanHalf, (gx + 1) / oceanGrid);
      B.addQuadFlat([x0, waterY, z1], [x1, waterY, z1], [x1, waterY, z0], [x0, waterY, z0], mats.oceanDeep);
    }
  }

  // 1B. Foaming White Bow Kelvin V-Wave & Twin-Screw Churning Stern Wake (y = -14.44m)
  for (const side of [-1, 1]) {
    // V-shaped bow wave peeling back from z = -96m
    B.addQuadFlat(
      [side * 0.8, waterY + 0.05, -96.5],
      [side * 4.5, waterY + 0.05, -94.0],
      [side * 28.0, waterY + 0.04, -22.0],
      [side * 21.5, waterY + 0.04, -22.0],
      mats.oceanFoam
    );
    // Hull-side whitewater foam collar
    B.addQuadFlat(
      [side * 9.5, waterY + 0.05, -68.0],
      [side * 16.8, waterY + 0.05, -36.0],
      [side * 16.8, waterY + 0.05,  64.0],
      [side * 10.5, waterY + 0.05,  92.0],
      mats.oceanFoam
    );
  }
  // Wide twin-propeller stern wake trail (z = +92m -> +225m)
  for (const sx of [-5.2, 5.2]) {
    B.addQuadFlat(
      [sx - 3.6, waterY + 0.06,  91.5],
      [sx + 3.6, waterY + 0.06,  91.5],
      [sx + 12.5, waterY + 0.03, 225.0],
      [sx - 12.5, waterY + 0.03, 225.0],
      mats.oceanFoam
    );
  }

  // 1C. Maritime Horizon Sky Dome (radius 235m)
  const skyR = 235.0;
  const skySegs = 28;
  const skyRings = 7;
  for (let r = 0; r < skyRings; r++) {
    const el0 = (r / skyRings) * (Math.PI * 0.48);
    const el1 = ((r + 1) / skyRings) * (Math.PI * 0.48);
    const y0 = waterY - 2.0 + Math.sin(el0) * skyR;
    const y1 = waterY - 2.0 + Math.sin(el1) * skyR;
    const r0 = Math.cos(el0) * skyR;
    const r1 = Math.cos(el1) * skyR;
    const ringMat = r < 2 ? mats.skyHorizon : mats.skyZenith;
    for (let s = 0; s < skySegs; s++) {
      const a0 = (s / skySegs) * TAU;
      const a1 = ((s + 1) / skySegs) * TAU;
      // Inward-facing dome quads
      B.addQuadFlat(
        [Math.cos(a0) * r0, y0, Math.sin(a0) * r0],
        [Math.cos(a1) * r0, y0, Math.sin(a1) * r0],
        [Math.cos(a1) * r1, y1, Math.sin(a1) * r1],
        [Math.cos(a0) * r1, y1, Math.sin(a0) * r1],
        ringMat
      );
    }
  }

  // 1D. Lofted Multi-Station Haze-Grey Warship Hull + Boot-Top Waterline + Sponson Undersides
  const zStations = [-95.5, -88.0, -76.0, -60.0, -44.0, -24.0, -4.0, 16.0, 36.0, 56.0, 76.0, 92.0];
  const bootTopY = -13.2;
  const sponsonKnuckleY = -4.2;
  const deckUndersideY = -0.75;

  for (let i = 0; i + 1 < zStations.length; i++) {
    const z0 = zStations[i];
    const z1 = zStations[i + 1];
    const wl0 = evalCarrierWaterlineHalfBeam(z0);
    const wl1 = evalCarrierWaterlineHalfBeam(z1);
    const kn0 = wl0 * 1.14 + 0.9;
    const kn1 = wl1 * 1.14 + 0.9;
    const pDeck0 = evalCarrierPortDeckX(Math.max(-92, z0));
    const pDeck1 = evalCarrierPortDeckX(Math.max(-92, z1));
    const sDeck0 = evalCarrierStarboardDeckX(Math.max(-92, z0));
    const sDeck1 = evalCarrierStarboardDeckX(Math.max(-92, z1));

    // Port (-X) & Starboard (+X) hull strakes
    // Black waterline boot-topping band (waterY -> bootTopY)
    B.addQuadFlat([-wl0, waterY, z0], [-wl1, waterY, z1], [-wl1 * 1.03, bootTopY, z1], [-wl0 * 1.03, bootTopY, z0], C.BlackFlag);
    B.addQuadFlat([ wl1, waterY, z1], [ wl0, waterY, z0], [ wl0 * 1.03, bootTopY, z0], [ wl1 * 1.03, bootTopY, z1], C.BlackFlag);

    // Lower Haze-Grey armored hull belt (bootTopY -> sponsonKnuckleY)
    B.addQuadFlat([-wl0 * 1.03, bootTopY, z0], [-wl1 * 1.03, bootTopY, z1], [-kn1, sponsonKnuckleY, z1], [-kn0, sponsonKnuckleY, z0], mats.hazeGreyHull);
    B.addQuadFlat([ wl1 * 1.03, bootTopY, z1], [ wl0 * 1.03, bootTopY, z0], [ kn0, sponsonKnuckleY, z0], [ kn1, sponsonKnuckleY, z1], mats.hazeGreyHull);

    // Upper flared sponson underside (sponsonKnuckleY -> deckUndersideY)
    if (z1 >= -92.0) {
      B.addQuadFlat([-kn0, sponsonKnuckleY, z0], [-kn1, sponsonKnuckleY, z1], [pDeck1, deckUndersideY, z1], [pDeck0, deckUndersideY, z0], mats.hazeGreyDark);
      B.addQuadFlat([ kn1, sponsonKnuckleY, z1], [ kn0, sponsonKnuckleY, z0], [sDeck0, deckUndersideY, z0], [sDeck1, deckUndersideY, z1], mats.hazeGreyDark);
    }
  }

  // Forward Hurricane Bow Stem Closure & Oxide-Red Bulbous Bow Forefoot
  B.addTube([0.0, waterY - 0.6, -98.5], [0.0, waterY + 0.8, -90.0], 1.65, 2.85, 12, C.CherryRedTool);
  B.addBox([0.0, -3.6, -92.4], [8.6, 3.2, 1.2], mats.hazeGreyHull, 0.28, 0, 0);
  // Twin Anchor Hawsepipes & Forged Navy Stockless Anchor on forward bow flare
  for (const sx of [-4.2, 4.2]) {
    B.addBox([sx, -5.2, -85.5], [0.85, 1.35, 0.45], C.DarkMetal, 0.22, sx < 0 ? 0.35 : -0.35, 0);
    B.addTube([sx, -4.4, -85.2], [sx * 1.06, -7.2, -85.8], 0.22, 0.18, 8, C.DarkMetal);
  }

  // Stern Transom & Recessed Hangar-Deck Fantail Gallery
  B.addBox([0.0, -7.5, 91.6], [11.2, 6.8, 0.8], mats.hazeGreyHull);
  B.addBox([0.0, -4.4, 92.05], [8.2, 1.85, 0.35], C.BlackFlag); // Stern fantail gallery opening

  // Cantilevered Under-Deck Steel Sponson Web Girders & Hangar Bay Roller Doors
  for (let z = -52.0; z <= 52.0; z += 10.4) {
    const px = evalCarrierPortDeckX(z);
    const sx = evalCarrierStarboardDeckX(z);
    const wx = evalCarrierWaterlineHalfBeam(z) * 1.12;
    if (px < -wx - 1.5) {
      B.addBox([(px - wx) * 0.5, -2.4, z], [Math.abs(px + wx) * 0.48, 1.45, 0.22], mats.hazeGreyDark);
    }
    if (sx > wx + 1.5) {
      B.addBox([(sx + wx) * 0.5, -2.4, z], [Math.abs(sx - wx) * 0.48, 1.45, 0.22], mats.hazeGreyDark);
    }
  }

  return B.finish();
}

/*====================================================================================================================================
  2. ARCHITECTURE: FLIGHT DECK, CLOSED-LOOP FIA CIRCUIT, SAWTOOTH CURBS, GRID/CHECKERED MARKINGS & PIT LANE
====================================================================================================================================*/
export function buildCarrierDeckAndTrackSurface(mats) {
  const C = StudioMaterialCode;
  const B = new StudioMeshBuilder("CarrierDeckAndTrack");

  // 2A. Base Non-Skid Carrier Steel Flight Deck (Y = 0.000m, z in [-92, +92]) + Vertical Deck Fascia
  const deckZSteps = 72;
  for (let i = 0; i < deckZSteps; i++) {
    const z0 = lerp(-92.0, 92.0, i / deckZSteps);
    const z1 = lerp(-92.0, 92.0, (i + 1) / deckZSteps);
    const p0 = evalCarrierPortDeckX(z0), p1 = evalCarrierPortDeckX(z1);
    const s0 = evalCarrierStarboardDeckX(z0), s1 = evalCarrierStarboardDeckX(z1);

    // Subdivide laterally across 6 strips for crisp per-vertex GI & deck-seam alignment
    for (let k = 0; k < 6; k++) {
      const u0 = k / 6, u1 = (k + 1) / 6;
      const x00 = lerp(p0, s0, u0), x10 = lerp(p0, s0, u1);
      const x01 = lerp(p1, s1, u0), x11 = lerp(p1, s1, u1);
      B.addQuadFlat([x01, 0.0, z1], [x11, 0.0, z1], [x10, 0.0, z0], [x00, 0.0, z0], mats.nonSkidDeck);
    }

    // Deck-edge vertical steel fascia (-0.75m -> 0.0m) + Raised 0.18m Safety Yellow Deck-Edge Coaming Curb!
    B.addQuadFlat([p0, -0.75, z0], [p1, -0.75, z1], [p1, 0.0, z1], [p0, 0.0, z0], mats.hazeGreyHull);
    B.addQuadFlat([s1, -0.75, z1], [s0, -0.75, z0], [s0, 0.0, z0], [s1, 0.0, z1], mats.hazeGreyHull);

    const pMid = 0.5 * (p0 + p1), sMid = 0.5 * (s0 + s1), zMid = 0.5 * (z0 + z1);
    const dzSeg = Math.hypot(p1 - p0, z1 - z0) * 0.52;
    const pYaw = Math.atan2(p1 - p0, z1 - z0);
    const sYaw = Math.atan2(s1 - s0, z1 - z0);
    B.addBox([pMid + 0.22, 0.09, zMid], [0.18, 0.09, dzSeg], mats.safetyYellow, 0, pYaw, 0);
    // Leave elevator openings flush on starboard side
    const inElev1 = zMid > -38.0 && zMid < -22.0;
    const inElev2 = zMid >  20.0 && zMid <  36.0;
    if (!inElev1 && !inElev2) {
      B.addBox([sMid - 0.22, 0.09, zMid], [0.18, 0.09, dzSeg], mats.safetyYellow, 0, sYaw, 0);
    }
  }
  // Bow & Stern Transverse Deck Coaming Lips
  B.addBox([0.0, 0.10, -91.82], [8.7, 0.10, 0.20], mats.safetyYellow);
  B.addBox([0.0, 0.10,  91.82], [12.7, 0.10, 0.20], mats.safetyYellow);

  // Two Flush-Locked Starboard Deck-Edge Aircraft Elevators (used as Paddock Staging Platforms!)
  for (const ez of [-30.0, 28.0]) {
    B.addBox([26.0, -0.36, ez], [2.45, 0.36, 7.8], mats.nonSkidDeck);
    // Yellow/black hazard threshold stripes around elevator perimeter
    B.addBox([23.62, 0.005, ez], [0.18, 0.005, 7.8], mats.safetyYellow);
    B.addBox([28.32, 0.08,  ez], [0.14, 0.08,  7.8], mats.safetyYellow);
  }

  // Giant Naval Stencil "74" on the Forward Hurricane Bow Deck (z = -85.8m) + Bow Center Threshold Stripes
  addStencilDigits74(B, "deckBow", [0.0, 0.008, -88.2], 5.6, 0.006, mats.trackPaintWhite);
  B.addBox([-5.8, 0.007, -85.5], [0.22, 0.005, 5.2], mats.safetyYellow);
  B.addBox([ 5.8, 0.007, -85.5], [0.22, 0.005, 5.2], mats.safetyYellow);

  // 2B. Closed-Loop 8.4m Motorsport Circuit Surface, Edge Lines, Center Dashes, Groove, Drift Marks & 3D FIA Curbs
  const track = sampleClosedCarrierTrack(288);
  const pts = track.samples;
  const N = pts.length;
  const halfW = 4.20;
  const lineW = 0.18;
  const yTrack = 0.007;
  const yGroove = 0.010;
  const yLine = 0.013;

  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % N];

    const aLx = a.x - a.rx * halfW, aLz = a.z - a.rz * halfW;
    const aRx = a.x + a.rx * halfW, aRz = a.z + a.rz * halfW;
    const bLx = b.x - b.rx * halfW, bLz = b.z - b.rz * halfW;
    const bRx = b.x + b.rx * halfW, bRz = b.z + b.rz * halfW;

    // Prepared high-grip tarmac track surface (split left/right of centerline for smooth curvature triangulation)
    B.addQuadFlat([aLx, yTrack, aLz], [a.x, yTrack, a.z], [b.x, yTrack, b.z], [bLx, yTrack, bLz], mats.trackAsphalt);
    B.addQuadFlat([a.x, yTrack, a.z], [aRx, yTrack, aRz], [bRx, yTrack, bRz], [b.x, yTrack, b.z], mats.trackAsphalt);

    // Rubberized dark racing line groove shifting naturally toward inside apexes
    const apexShiftA = clamp01(Math.abs(a.kappa) * 14.0) * Math.sign(a.kappa) * 2.25;
    const apexShiftB = clamp01(Math.abs(b.kappa) * 14.0) * Math.sign(b.kappa) * 2.25;
    const gAx = a.x + a.rx * apexShiftA, gAz = a.z + a.rz * apexShiftA;
    const gBx = b.x + b.rx * apexShiftB, gBz = b.z + b.rz * apexShiftB;
    B.addQuadFlat(
      [gAx - a.rx * 1.15, yGroove, gAz - a.rz * 1.15],
      [gAx + a.rx * 1.15, yGroove, gAz + a.rz * 1.15],
      [gBx + b.rx * 1.15, yGroove, gBz + b.rz * 1.15],
      [gBx - b.rx * 1.15, yGroove, gBz - b.rz * 1.15],
      mats.rubberGroove
    );

    // Twin black tire drift marks in high-curvature hairpin & sponson corners (|kappa| > 0.036)
    if (Math.abs(a.kappa) > 0.036) {
      for (const treadOff of [-0.74, 0.74]) {
        const dOffA = apexShiftA * 0.65 + treadOff;
        const dOffB = apexShiftB * 0.65 + treadOff;
        B.addQuadFlat(
          [a.x + a.rx * (dOffA - 0.13), yGroove + 0.0015, a.z + a.rz * (dOffA - 0.13)],
          [a.x + a.rx * (dOffA + 0.13), yGroove + 0.0015, a.z + a.rz * (dOffA + 0.13)],
          [b.x + b.rx * (dOffB + 0.13), yGroove + 0.0015, b.z + b.rz * (dOffB + 0.13)],
          [b.x + b.rx * (dOffB - 0.13), yGroove + 0.0015, b.z + b.rz * (dOffB - 0.13)],
          C.RubberMat
        );
      }
    }

    // Continuous Crisp White Left & Right Track Boundary Stripes (0.18m wide)
    B.addQuadFlat(
      [aLx, yLine, aLz],
      [aLx + a.rx * lineW, yLine, aLz + a.rz * lineW],
      [bLx + b.rx * lineW, yLine, bLz + b.rz * lineW],
      [bLx, yLine, bLz],
      mats.trackPaintWhite
    );
    B.addQuadFlat(
      [aRx - a.rx * lineW, yLine, aRz - a.rz * lineW],
      [aRx, yLine, aRz],
      [bRx, yLine, bRz],
      [bRx - b.rx * lineW, yLine, bRz - b.rz * lineW],
      mats.trackPaintWhite
    );

    // Dashed White Centerline (every other pair of segments, pausing across the Start/Finish & Grid zone)
    const inStartGridZone = a.x > 1.0 && a.z > 1.5 && a.z < 43.0;
    if (!inStartGridZone && (i % 5 < 2)) {
      const cw = 0.065;
      B.addQuadFlat(
        [a.x - a.rx * cw, yLine, a.z - a.rz * cw],
        [a.x + a.rx * cw, yLine, a.z + a.rz * cw],
        [b.x + b.rx * cw, yLine, b.z + b.rz * cw],
        [b.x - b.rx * cw, yLine, b.z - b.rz * cw],
        mats.trackPaintWhite
      );
    }

    // 3D Beveled Red-and-White FIA Sawtooth Rumble Curbs (Kerbs) on all corner apexes & corner exits!
    const prev4 = pts[(i + N - 4) % N];
    const curbMat = (i % 2 === 0) ? mats.curbRed : mats.trackPaintWhite;
    const curbW = 0.88;
    const curbPeakY = 0.042;

    // Inside Left Curb when turning Left (kappa < -0.020) or exiting a Right-hander (prev4.kappa > 0.024)
    if (a.kappa < -0.020 || prev4.kappa > 0.024) {
      const oAx = aLx - a.rx * curbW, oAz = aLz - a.rz * curbW;
      const oBx = bLx - b.rx * curbW, oBz = bLz - b.rz * curbW;
      const mAx = aLx - a.rx * (curbW * 0.72), mAz = aLz - a.rz * (curbW * 0.72);
      const mBx = bLx - b.rx * (curbW * 0.72), mBz = bLz - b.rz * (curbW * 0.72);
      B.addQuadFlat([mAx, curbPeakY, mAz], [aLx, yTrack + 0.004, aLz], [bLx, yTrack + 0.004, bLz], [mBx, curbPeakY, mBz], curbMat);
      B.addQuadFlat([oAx, 0.004, oAz], [mAx, curbPeakY, mAz], [mBx, curbPeakY, mBz], [oBx, 0.004, oBz], curbMat);
    }

    // Inside Right Curb when turning Right (kappa > +0.020) or exiting a Left-hander (prev4.kappa < -0.024)
    if (a.kappa > 0.020 || prev4.kappa < -0.024) {
      const oAx = aRx + a.rx * curbW, oAz = aRz + a.rz * curbW;
      const oBx = bRx + b.rx * curbW, oBz = bRz + b.rz * curbW;
      const mAx = aRx + a.rx * (curbW * 0.72), mAz = aRz + a.rz * (curbW * 0.72);
      const mBx = bRx + b.rx * (curbW * 0.72), mBz = bRz + b.rz * (curbW * 0.72);
      B.addQuadFlat([aRx, yTrack + 0.004, aRz], [mAx, curbPeakY, mAz], [mBx, curbPeakY, mBz], [bRx, yTrack + 0.004, bRz], curbMat);
      B.addQuadFlat([mAx, curbPeakY, mAz], [oAx, 0.004, oAz], [oBx, 0.004, oBz], [mBx, curbPeakY, mBz], curbMat);
    }
  }

  // 2C. Checkered Black-and-White Start/Finish Line (z = +4.2m across Main Straight x in [1.0, 9.4])
  const sfZ = 4.20;
  const cols = 18;
  const cellW = (halfW * 2.0 - lineW * 2.0) / cols;
  for (let row = 0; row < 2; row++) {
    const z0 = sfZ + row * 0.44;
    const z1 = z0 + 0.44;
    for (let col = 0; col < cols; col++) {
      const x0 = (5.2 - halfW + lineW) + col * cellW;
      const x1 = x0 + cellW;
      const sqMat = ((row + col) % 2 === 0) ? mats.trackPaintWhite : C.BlackFlag;
      B.addQuadFlat([x0, 0.015, z1], [x1, 0.015, z1], [x1, 0.015, z0], [x0, 0.015, z0], sqMat);
    }
  }

  // 2D. Staggered FIA Starting Grid Boxes (P1..P6 crisp white U-brackets on Main Straight)
  for (let g = 0; g < 6; g++) {
    const gx = (g % 2 === 0) ? 3.55 : 6.85;
    const gz = 9.4 + g * 5.6;
    B.addBox([gx, 0.014, gz - 1.35], [1.12, 0.003, 0.08], mats.trackPaintWhite); // Front stop bar
    B.addBox([gx - 1.04, 0.014, gz - 0.55], [0.08, 0.003, 0.85], mats.trackPaintWhite); // Left leg
    B.addBox([gx + 1.04, 0.014, gz - 0.55], [0.08, 0.003, 0.85], mats.trackPaintWhite); // Right leg
  }

  // 2E. Braking-Zone Distance Hash Bars Approaching Turn 1 Bow Hairpin (150m=3 bars, 100m=2 bars, 50m=1 bar)
  const brakeZones = [
    { z: -22.0, bars: 3 },
    { z: -34.0, bars: 2 },
    { z: -46.0, bars: 1 },
  ];
  for (const bz of brakeZones) {
    for (let b = 0; b < bz.bars; b++) {
      B.addBox([9.95, 0.013, bz.z - b * 0.68], [0.42, 0.003, 0.16], mats.trackPaintWhite);
      // Matching vertical FIA distance marker board on starboard runoff
      B.addBox([10.95, 0.48, bz.z], [0.05, 0.46, 0.34], mats.curbRed);
    }
    for (let b = 0; b < bz.bars; b++) {
      B.addBox([10.89, 0.66 - b * 0.20, bz.z], [0.02, 0.05, 0.24], mats.trackPaintWhite);
    }
  }

  // 2F. Starboard Pit Lane, Armored Pit Wall, Naval Foul Line & Tactical Training Bays (x in [11.0, 16.2], z in [-34, +36])
  // Prepared Pit Lane apron surface
  B.addQuadFlat([10.8, 0.005, 36.0], [16.3, 0.005, 36.0], [16.3, 0.005, -34.0], [10.8, 0.005, -34.0], mats.trackAsphalt);
  // Naval Red-and-White Alternating Foul Line along Island / Pit Apron edge (x = 16.15m)
  for (let z = -34.0; z < 36.0; z += 1.4) {
    const idx = Math.round((z + 34.0) / 1.4);
    B.addBox([16.12, 0.012, z + 0.7], [0.14, 0.003, 0.7], (idx % 2 === 0) ? mats.curbRed : mats.trackPaintWhite);
  }
  // Dashed Yellow Pit Entry / Exit Blend Lines & Pit Speed Limit Line
  for (let k = 0; k < 7; k++) {
    B.addBox([9.8 + k * 0.32, 0.012, 35.5 - k * 1.15], [0.09, 0.003, 0.42], mats.safetyYellow, 0, -0.26, 0);
    B.addBox([11.8 - k * 0.32, 0.012, -26.5 - k * 1.15], [0.09, 0.003, 0.42], mats.safetyYellow, 0, 0.26, 0);
  }
  // 3 Painted Yellow Pit Bay Boxes ("BAY 01..03") along x = 14.1m
  for (const bz of [-16.0, -2.0, 12.0]) {
    B.addBox([14.15, 0.012, bz - 3.1], [1.45, 0.003, 0.07], mats.safetyYellow);
    B.addBox([14.15, 0.012, bz + 3.1], [1.45, 0.003, 0.07], mats.safetyYellow);
    B.addBox([12.75, 0.012, bz], [0.07, 0.003, 3.1], mats.safetyYellow);
  }

  // Armored Concrete/Steel Pit Wall (x = 11.15m, z in [-25.0, +27.0]) + Blue/White Stripe + Catch-Fence Stanchions
  B.addBox([11.15, 0.48, 1.0], [0.24, 0.48, 26.0], mats.hazeGreyHull);
  B.addBox([10.90, 0.74, 1.0], [0.02, 0.11, 25.9], mats.curbRed);
  B.addBox([10.90, 0.52, 1.0], [0.02, 0.11, 25.9], mats.trackPaintWhite);
  for (let z = -24.0; z <= 26.0; z += 5.0) {
    B.addTube([11.15, 0.96, z], [11.15, 2.35, z], 0.045, 0.040, 8, C.DarkMetal);
  }
  B.addTube([11.15, 2.28, -24.0], [11.15, 2.28, 26.0], 0.032, 0.032, 8, C.ChromeMetal);
  B.addTube([11.15, 1.62, -24.0], [11.15, 1.62, 26.0], 0.024, 0.024, 8, C.ChromeMetal);

  // Energy-Absorbing Red/White TecPro Runoff Barriers at High-Speed Braking Zones (Bow, Sponson Waist, Stern)
  const tecProRuns = [
    { x0: -5.5, z0: -84.2, x1:  5.5, z1: -84.2, blocks: 8 }, // Bow runoff cushion in front of "74" stencil
    { x0: -26.85, z0: -26.0, x1: -26.85, z1: -8.0, blocks: 10 }, // Port angled-deck outer drift guardrail
    { x0: -5.5, z0:  83.6, x1:  5.5, z1:  83.6, blocks: 8 }, // Fantail stern runoff cushion
  ];
  for (const run of tecProRuns) {
    const yaw = Math.atan2(run.x1 - run.x0, run.z1 - run.z0);
    const segLen = Math.hypot(run.x1 - run.x0, run.z1 - run.z0) / run.blocks;
    for (let k = 0; k < run.blocks; k++) {
      const t = (k + 0.5) / run.blocks;
      const bx = lerp(run.x0, run.x1, t);
      const bz = lerp(run.z0, run.z1, t);
      B.addBox([bx, 0.44, bz], [0.38, 0.44, segLen * 0.48], (k % 2 === 0) ? mats.curbRed : mats.trackPaintWhite, 0, yaw, 0);
    }
  }

  // Two Raised 42-deg Naval Jet-Blast Deflectors (JBDs) framing the Starboard Paddock (z = -39m and z = +41m)
  for (const [jz, jSign] of [[-39.5, 1], [41.5, -1]]) {
    B.addBox([18.5, 1.45, jz], [3.6, 0.12, 1.95], mats.hazeGreyHull, jSign * 0.72, 0, 0);
    B.addBox([18.5, 1.48, jz + jSign * 0.08], [3.45, 0.04, 1.80], mats.safetyYellow, jSign * 0.72, 0, 0);
    for (const sx of [15.8, 18.5, 21.2]) {
      B.addTube([sx, 0.02, jz - jSign * 1.35], [sx, 2.25, jz + jSign * 0.35], 0.08, 0.06, 8, C.ChromeMetal);
    }
  }

  return B.finish();
}

/*====================================================================================================================================
  3. ISLAND SUPERSTRUCTURE ("CVN-74"), START GANTRY, PERIMETER CATWALKS, PHALANX CIWS & FLOODLIGHT TOWERS
====================================================================================================================================*/
export function buildCarrierIslandAndRiggingSurface(mats) {
  const C = StudioMaterialCode;
  const B = new StudioMeshBuilder("CarrierIslandAndRigging");
  const E = new StudioMeshBuilder("CarrierEmissivePanels");

  // 3A. Multi-Tier Starboard Island Superstructure (x in [16.6, 22.8], z in [-13.5, +13.5])
  const ix = 19.7;
  // Tier 1: Lower Armored Citadel (01-03 Levels, y = 0..7.2m)
  B.addBox([ix, 3.60,  0.0], [3.05, 3.60, 13.2], mats.hazeGreyHull);
  // Recessed blast doors, ventilation louvers & fire stations along track-facing port bulkhead
  for (const dz of [-9.5, -3.5, 3.5, 9.5]) {
    B.addBox([16.60, 1.15, dz], [0.08, 1.05, 0.62], C.DarkMetal);
    B.addBox([16.60, 4.80, dz], [0.08, 0.75, 1.45], mats.hazeGreyDark);
  }

  // Tier 2: Flag Bridge & Combat Operations House (04-06 Levels, y = 7.2..12.6m)
  B.addBox([ix, 9.90, -0.6], [2.75, 2.70, 9.8], mats.hazeGreyHull);

  // Giant Crisp White "74" Naval Hull Numerals on BOTH Port (Track-Facing) & Starboard Island Walls + Floodlight Bars!
  B.addBox([16.92, 9.75, -0.8], [0.06, 2.15, 3.45], mats.hazeGreyDark); // Framing backing plate
  addStencilDigits74(B, "islandPort", [16.84, 8.05, -0.8], 3.35, 0.06, mats.islandNumeralWhite);
  addStencilDigits74(B, "islandStarboard", [22.54, 8.05, -0.8], 3.35, 0.06, mats.islandNumeralWhite);
  // Top & Bottom Floodlight Batten Hoods framing "74" (just like the CVN-74 Ultimate Racetrack shot!)
  B.addBox([16.68, 12.10, -0.8], [0.24, 0.12, 3.55], C.DarkMetal);
  E.addBox([16.68, 11.96, -0.8], [0.16, 0.05, 3.40], mats.floodEmissive);
  B.addBox([16.68,  7.42, -0.8], [0.24, 0.10, 3.55], C.DarkMetal);
  E.addBox([16.68,  7.54, -0.8], [0.14, 0.04, 3.40], mats.floodEmissive);

  // Tier 3: Overhanging Navigation Bridge (Forward) & Cantilevered Primary Track/Flight Control ("Pri-Fly", Port Side, y = 12.6..16.2m)
  B.addBox([ix - 0.35, 13.35, -1.2], [3.25, 0.75, 8.4], mats.hazeGreyHull); // Lower bridge sill
  // Sloped Dark-Tinted Armored Glass Windows wrapping Navigation Bridge & Pri-Fly + Interior Console Glow!
  B.addBox([16.22, 14.55, -1.2], [0.10, 0.72, 7.8], C.VehicleGlass, 0, 0, -0.16);
  B.addBox([ix - 0.35, 14.55, -9.45], [3.05, 0.72, 0.10], C.VehicleGlass, 0.16, 0, 0);
  E.addBox([16.75, 14.35, -1.2], [0.12, 0.36, 6.9], mats.priFlyConsoleGlow);
  // Bridge Vulture's Row Roof Cap (y = 15.35..16.15m)
  B.addBox([ix - 0.35, 15.75, -1.2], [3.40, 0.42, 8.6], mats.hazeGreyHull);

  // Tier 4: Aft Funnel / Radar Pedestal + Tapered Lattice Mainmast + Yardarms + Phased-Array Radars + SATCOM Radomes (y = 16.1..28.8m)
  B.addBox([ix + 0.2, 17.8, 4.8], [1.85, 2.2, 2.6], mats.hazeGreyDark);
  // AN/SPS-49 Rotating Long-Range Air-Search Radar Dish on Aft Pedestal
  B.addTube([ix + 0.2, 20.0, 4.8], [ix + 0.2, 21.4, 4.8], 0.32, 0.26, 10, mats.hazeGreyHull);
  B.addBox([ix + 0.2, 22.1, 4.8], [2.45, 0.95, 0.22], C.DarkMetal, 0.12, 0.42, 0);

  // Forward Tapered 4-Leg Steel Lattice Mainmast (y = 16.1..28.2m)
  const mBase = [[-1.05, -1.8], [1.05, -1.8], [1.05, 0.4], [-1.05, 0.4]];
  const mTop  = [[-0.28, -0.95], [0.28, -0.95], [0.28, -0.35], [-0.28, -0.35]];
  for (let c = 0; c < 4; c++) {
    B.addTube([ix + mBase[c][0], 16.1, mBase[c][1]], [ix + mTop[c][0], 28.2, mTop[c][1]], 0.14, 0.07, 8, mats.hazeGreyHull);
  }
  // Signal Yardarms & AN/SPS-48 Planar Radar Array
  B.addTube([ix - 4.2, 23.6, -0.7], [ix + 4.2, 23.6, -0.7], 0.08, 0.08, 8, mats.hazeGreyHull);
  B.addTube([ix - 2.8, 26.4, -0.7], [ix + 2.8, 26.4, -0.7], 0.06, 0.06, 8, mats.hazeGreyHull);
  B.addBox([ix - 0.1, 20.6, -2.1], [1.55, 1.55, 0.24], mats.hazeGreyDark, -0.18, -0.35, 0);
  // White Spherical SATCOM Radomes on Cantilevered Sponsons
  B.addSphere([ix - 2.6, 17.3, -6.8], 1.05, 14, 10, mats.trackPaintWhite);
  B.addSphere([ix + 2.4, 17.3,  7.6], 0.95, 14, 10, mats.trackPaintWhite);
  // Glowing Red Aviation Obstruction Beacons at Masthead & Yardarms
  E.addSphere([ix, 28.55, -0.65], 0.18, 10, 8, mats.redBeaconGlow);
  E.addSphere([ix - 4.2, 23.78, -0.7], 0.12, 8, 6, mats.redBeaconGlow);
  E.addSphere([ix + 4.2, 23.78, -0.7], 0.12, 8, 6, mats.redBeaconGlow);

  // 3B. Overhead Start/Finish FIA Timing Gantry (spanning Main Straight x in [0.1, 10.3] at z = +4.2m)
  for (const gx of [0.25, 10.15]) {
    B.addTube([gx, 0.0, 3.85], [gx, 5.65, 3.85], 0.12, 0.11, 8, C.DarkMetal);
    B.addTube([gx, 0.0, 4.55], [gx, 5.65, 4.55], 0.12, 0.11, 8, C.DarkMetal);
    B.addTube([gx, 2.8, 3.85], [gx, 4.6, 4.55], 0.05, 0.05, 6, C.DarkMetal);
  }
  B.addBox([5.20, 5.45, 4.20], [5.15, 0.42, 0.46], C.DarkMetal);
  B.addBox([5.20, 5.48, 4.68], [3.60, 0.30, 0.04], mats.safetyYellow);
  // 5-Pod FIA Start Signal Lights (Green "TRACK HOT" lights active!)
  for (let p = -2; p <= 2; p++) {
    const px = 5.20 + p * 0.85;
    B.addBox([px, 4.82, 4.52], [0.22, 0.36, 0.14], C.BlackFlag);
    E.addSphere([px, 4.96, 4.65], 0.09, 8, 6, mats.curbRed);
    E.addSphere([px, 4.68, 4.65], 0.10, 8, 6, mats.greenStartGlow);
  }

  // 3C. 4 High-Mast Naval Motorsport Stadium Floodlight Towers (illuminating Bow, Port Esses & Stern!)
  const floodTowers = [
    { pos: [ 12.8, 0.0, -56.0], aim: [  0.0, 0.0, -72.0] }, // Bow Hairpin Mast
    { pos: [-25.2, 0.0, -40.0], aim: [-15.0, 0.0, -24.0] }, // Port Sponson Esses Mast
    { pos: [ -1.8, 0.0,  -8.0], aim: [-14.0, 0.0,   6.0] }, // Central Median Mast
    { pos: [ 12.8, 0.0,  56.0], aim: [ -1.0, 0.0,  72.0] }, // Stern Fantail Mast
  ];
  for (const ft of floodTowers) {
    const yaw = Math.atan2(ft.aim[0] - ft.pos[0], ft.aim[2] - ft.pos[2]);
    B.addBox([ft.pos[0], 0.35, ft.pos[2]], [0.55, 0.35, 0.55], mats.safetyYellow);
    B.addTube([ft.pos[0], 0.65, ft.pos[2]], [ft.pos[0], 11.6, ft.pos[2]], 0.20, 0.13, 10, mats.hazeGreyHull);
    B.addBox([ft.pos[0], 11.85, ft.pos[2]], [1.35, 0.42, 0.28], C.DarkMetal, 0.42, yaw, 0);
    E.addBox([ft.pos[0] + Math.sin(yaw) * 0.16, 11.78, ft.pos[2] + Math.cos(yaw) * 0.16], [1.22, 0.32, 0.06], mats.floodEmissive, 0.42, yaw, 0);
  }

  // 3D. Recessed Perimeter Catwalks, Steel Safety Nets, Life-Raft Canisters & Phalanx CIWS / RAM Sponsons!
  for (let z = -82.0; z <= 82.0; z += 16.4) {
    const px = evalCarrierPortDeckX(z);
    const sx = evalCarrierStarboardDeckX(z);
    // Recessed catwalk grating & outboard safety-net frame on Port side
    B.addBox([px - 0.68, -0.82, z], [0.62, 0.08, 7.8], mats.hazeGreyDark);
    B.addBox([px - 1.32, -0.35, z], [0.05, 0.46, 7.8], mats.hazeGreyHull);
    // White Mk-6 cylindrical life-raft canisters along catwalk railing
    B.addTube([px - 1.18, -0.52, z - 2.4], [px - 1.18, -0.52, z - 0.9], 0.28, 0.28, 10, mats.trackPaintWhite);

    const inElev = (z > -40.0 && z < -20.0) || (z > 18.0 && z < 38.0);
    if (!inElev) {
      B.addBox([sx + 0.68, -0.82, z], [0.62, 0.08, 7.8], mats.hazeGreyDark);
      B.addBox([sx + 1.32, -0.35, z], [0.05, 0.46, 7.8], mats.hazeGreyHull);
      B.addTube([sx + 1.18, -0.52, z + 0.9], [sx + 1.18, -0.52, z + 2.4], 0.28, 0.28, 10, mats.trackPaintWhite);
    }
  }

  // Two Signature Mk-15 Phalanx 20mm CIWS Turrets (White Radome "R2-D2" Domes on Outboard Sponsons!)
  const ciwsMounts = [
    [evalCarrierPortDeckX(-64.0) - 2.4, -1.35, -64.0],     // Port Forward Bow Sponson
    [evalCarrierStarboardDeckX(70.0) + 2.4, -1.35, 70.0],  // Starboard Aft Fantail Sponson
  ];
  for (const [cx, cy, cz] of ciwsMounts) {
    B.addBox([cx, cy - 0.45, cz], [1.85, 0.45, 2.15], mats.hazeGreyHull); // Sponson tub
    B.addTube([cx, cy, cz], [cx, cy + 1.35, cz], 0.78, 0.72, 12, mats.hazeGreyHull); // Pedestal
    B.addTube([cx, cy + 1.35, cz], [cx, cy + 2.85, cz], 0.68, 0.68, 14, mats.trackPaintWhite); // White cylindrical radome
    B.addSphere([cx, cy + 2.85, cz], 0.68, 14, 10, mats.trackPaintWhite); // Hemispherical white radome cap
    B.addTube([cx, cy + 1.15, cz], [cx + (cx < 0 ? -1.65 : 1.65), cy + 1.35, cz - 0.6], 0.14, 0.11, 8, C.DarkMetal); // 20mm Gatling barrel
  }

  // Two RIM-116 RAM 21-Cell Armored Missile Box Launchers on Opposite Sponsons
  const ramMounts = [
    [evalCarrierStarboardDeckX(-62.0) + 2.3, -1.35, -62.0],
    [evalCarrierPortDeckX(68.0) - 2.3, -1.35, 68.0],
  ];
  for (const [rx, ry, rz] of ramMounts) {
    B.addBox([rx, ry - 0.45, rz], [1.85, 0.45, 2.15], mats.hazeGreyHull);
    B.addTube([rx, ry, rz], [rx, ry + 1.15, rz], 0.62, 0.56, 10, mats.hazeGreyHull);
    B.addBox([rx, ry + 1.65, rz], [0.85, 0.58, 1.05], mats.hazeGreyHull, -0.32, rx < 0 ? 0.6 : -0.6, 0);
  }

  return {
    islandAndRiggingMesh: B.finish(),
    emissivePanelsMesh: E.finish(),
  };
}
