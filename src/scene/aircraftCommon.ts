import * as THREE from 'three';
import { addCurledSteelPetals, evalDamageSDF, inRaceTunnelCore, type DamageZone } from './damage';
import { MeshBatcher, catenaryPoints, v3, type Vec3 } from './geom';
import type { MaterialKey } from './materials';
import { clamp, createRng, lerp, noise2D } from './rng';
import type { AircraftVariant } from './types';

export interface AircraftPalette {
  /** Primary fuselage upper skin. */
  skinA: MaterialKey;
  /** Secondary mottled weathered/camo skin. */
  skinB: MaterialKey;
  /** Bare / belly aluminum. */
  belly: MaterialKey;
  /** Oxidized / aged edge metal. */
  dull: MaterialKey;
  /** Livery accent stripe (crimson/navy/teal/ochre). */
  stripe: MaterialKey;
  /** Exposed structural interior ring-frames & spars (zinc chromate / dull). */
  rib: MaterialKey;
  /** Dark interior cabin liner. */
  interior: MaterialKey;
  /** Environmental weathering patch (sand/moss/snow/soot/rust). */
  weather: MaterialKey;
  /** Torn steel/aluminum curled rim edge. */
  rim: MaterialKey;
  /** Cockpit & passenger glazing. */
  glass: MaterialKey;
  /** Scorch / soot marks. */
  scorch: MaterialKey;
  /** Propeller blade black/chipped metal. */
  prop: MaterialKey;
  /** Propeller yellow tip stripe. */
  propTip: MaterialKey;
  /** Tire rubber. */
  tire: MaterialKey;
  /** Wood spruce spars (WW1). */
  wood: MaterialKey;
  /** Doped linen fabric (WW1). */
  linen: MaterialKey;
  linenDark: MaterialKey;
}

export function getAircraftPalette(
  variant: AircraftVariant,
  scheme: 'commercial' | 'olive' | 'stealth' | 'cargo' | 'ww1'
): AircraftPalette {
  const weather: MaterialKey =
    variant === 'jungle' ? 'jungle_moss' :
    variant === 'arctic' ? 'arctic_snow' :
    variant === 'city' ? 'air_white_soot' :
    variant === 'ocean' ? 'steel_rust_ocean' : 'air_ochre';

  const base: AircraftPalette = {
    skinA: 'air_white',
    skinB: 'air_white_dirty',
    belly: 'air_alu_bare',
    dull: 'air_alu_dull',
    stripe: variant === 'jungle' ? 'air_crimson' : variant === 'city' ? 'air_navy' : 'air_teal',
    rib: 'air_alu_rib',
    interior: 'air_alu_dark',
    weather,
    rim: variant === 'ocean' ? 'steel_rust_ocean' : variant === 'city' ? 'air_alu_dull' : 'air_alu_bare',
    glass: 'glass_dark',
    scorch: 'air_scorch',
    prop: 'air_prop_black',
    propTip: 'air_prop_yellow',
    tire: 'rubber_black',
    wood: 'air_wood_spruce',
    linen: variant === 'jungle' || variant === 'ocean' ? 'air_linen_dark' : 'air_linen',
    linenDark: 'air_linen_dark',
  };

  if (scheme === 'olive') {
    return {
      ...base,
      skinA: 'air_olive',
      skinB: variant === 'desert' ? 'air_ochre' : variant === 'arctic' ? 'air_white_dirty' : 'air_olive_dark',
      belly: variant === 'ocean' ? 'air_alu_dull' : 'air_alu_bare',
      stripe: 'air_prop_yellow',
    };
  }
  if (scheme === 'stealth') {
    return {
      ...base,
      skinA: 'air_stealth_grey',
      skinB: 'air_stealth_dark',
      belly: 'air_stealth_grey',
      stripe: 'air_stealth_dark',
      glass: 'air_canopy_gold',
    };
  }
  if (scheme === 'cargo') {
    return {
      ...base,
      skinA: variant === 'desert' ? 'air_white_dirty' : 'air_cargo_grey',
      skinB: 'air_alu_dull',
      belly: 'air_alu_dull',
      stripe: 'air_stealth_dark',
    };
  }
  if (scheme === 'ww1') {
    return {
      ...base,
      skinA: base.linen,
      skinB: base.linenDark,
      belly: base.linenDark,
      stripe: variant === 'arctic' ? 'air_roundel_red' : 'air_olive',
      rib: 'air_wood_spruce',
      rim: 'air_wood_spruce',
    };
  }
  // Commercial: slight grime/soot in city/jungle/desert
  return {
    ...base,
    skinA: variant === 'city' ? 'air_white_dirty' : 'air_white',
    skinB: variant === 'city' ? 'air_white_soot' : 'air_white_dirty',
    belly: variant === 'jungle' ? 'air_alu_dull' : 'air_alu_bare',
  };
}

export interface FuselageStation {
  u: number;          // 0 = tail, 1 = nose
  z: number;          // local meters
  cy: number;         // centerline Y
  rx: number;         // half-width X
  ryTop: number;      // upper half-height above cy
  ryBot: number;      // lower half-height below cy
  /** Optional angular chine sharpness (0 = smooth ellipse, 1 = stealth diamond chine). */
  chine?: number;
  /** Optional flat belly factor (0..0.4). */
  flatBot?: number;
}

/** Evaluates a smooth interpolated fuselage half-cross-section (v=0 keel, v=1 crown). */
export function makeFuselageEvaluator(stations: readonly FuselageStation[]) {
  const sampleStation = (u: number): FuselageStation => {
    const uc = clamp(u, 0, 1);
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i];
      const b = stations[i + 1];
      if (uc <= b.u || i === stations.length - 2) {
        const t = clamp((uc - a.u) / Math.max(1e-5, b.u - a.u), 0, 1);
        const s = t * t * (3 - 2 * t);
        return {
          u: uc,
          z: lerp(a.z, b.z, t),
          cy: lerp(a.cy, b.cy, s),
          rx: lerp(a.rx, b.rx, s),
          ryTop: lerp(a.ryTop, b.ryTop, s),
          ryBot: lerp(a.ryBot, b.ryBot, s),
          chine: lerp(a.chine ?? 0, b.chine ?? 0, s),
          flatBot: lerp(a.flatBot ?? 0, b.flatBot ?? 0, s),
        };
      }
    }
    return stations[stations.length - 1];
  };

  const evalPt = (u: number, v: number, side: 1 | -1): Vec3 => {
    const st = sampleStation(u);
    const vc = clamp(v, 0, 1);
    const ang = -Math.PI * 0.5 + vc * Math.PI; // -pi/2 (bottom) -> 0 (mid) -> +pi/2 (top)
    let sx = Math.cos(ang);
    let sy = Math.sin(ang);
    const ch = st.chine ?? 0;
    if (ch > 0) {
      // Blend toward a crisp chined aerospace cross-section
      const dx = 1 - Math.abs(vc - 0.45) / (vc < 0.45 ? 0.45 : 0.55);
      const dy = (vc - 0.45) * 2.0;
      sx = lerp(sx, Math.pow(clamp(dx, 0, 1), 0.72), ch);
      sy = lerp(sy, dy, ch * 0.65);
    }
    let y = st.cy + (sy >= 0 ? sy * st.ryTop : sy * st.ryBot);
    const fb = st.flatBot ?? 0;
    if (fb > 0 && sy < -0.6) {
      const floorY = st.cy - st.ryBot * (1 - fb * 0.35);
      if (y < floorY) y = lerp(y, floorY, 0.75);
    }
    return { x: side * Math.max(0.002, sx * st.rx), y, z: st.z };
  };

  return { sampleStation, evalPt };
}

export interface LoftedFuselageOpts {
  nu?: number;
  nv?: number;
  uMin?: number;
  uMax?: number;
  thickness?: number;
  stripeV?: [number, number] | null;
  bellyV?: number;
  ringCount?: number;
  stringerCount?: number;
  floorV?: number | null;
  floorHoleU?: [number, number] | null;
  weatherSeed?: number;
  weatherAmount?: number;
  camoScale?: number;
  petals?: boolean;
  severity?: number;
  capTail?: boolean;
  capNose?: boolean;
}

/**
 * Builds a thick-shelled, smooth lofted pressurized/tubular aircraft fuselage with:
 * - Procedural warped SDF skin breaches & unobstructed through-cabin tunnels
 * - Automatic mottled flat-PBR camo/weathering/livery-stripe/belly-aluminum panel assignment
 * - Internal curved circular/chined aluminum ring-frames (cleared inside race tunnels!)
 * - Internal longitudinal stringers & cabin floor deck
 * - Contour-anchored outward-curled torn aluminum petals around every breach rim
 */
export function addLoftedFuselage(
  b: MeshBatcher,
  stations: readonly FuselageStation[],
  zones: readonly DamageZone[],
  pal: AircraftPalette,
  opts: LoftedFuselageOpts = {}
): ReturnType<typeof makeFuselageEvaluator> {
  const {
    nu = 36,
    nv = 16,
    uMin = 0,
    uMax = 1,
    thickness = 0.085,
    stripeV = [0.46, 0.56],
    bellyV = 0.34,
    ringCount = 20,
    stringerCount = 6,
    floorV = 0.30,
    floorHoleU = null,
    weatherSeed = 17,
    weatherAmount = 0.32,
    camoScale = 4.2,
    petals = true,
    severity = 0.62,
    capTail = true,
    capNose = true,
  } = opts;

  const ev = makeFuselageEvaluator(stations);
  const segsU = Math.max(4, Math.round(nu * (uMax - uMin)));

  // Left (+1) & Right (-1) thick-shelled fuselage halves
  for (const side of [-1, 1] as const) {
    const grid: Vec3[][] = [];
    for (let i = 0; i <= segsU; i++) {
      const u = lerp(uMin, uMax, i / segsU);
      const row: Vec3[] = [];
      for (let j = 0; j <= nv; j++) {
        row.push(ev.evalPt(u, j / nv, side));
      }
      grid.push(row);
    }
    const sdfAt = (i: number, j: number): number => {
      const u = lerp(uMin, uMax, i / segsU);
      const v = j / nv;
      if (u <= 0.015 || u >= 0.985) return 1.0;
      return evalDamageSDF(u, v, side, zones);
    };
    b.addThickShellGrid(
      grid,
      thickness,
      (i, j) => {
        const u = lerp(uMin, uMax, (i + 0.5) / segsU);
        const v = (j + 0.5) / nv;
        return evalDamageSDF(u, v, side, zones) >= 0;
      },
      (i, j) => {
        const u = lerp(uMin, uMax, (i + 0.5) / segsU);
        const v = (j + 0.5) / nv;
        const d = evalDamageSDF(u, v, side, zones);
        if (d < 0.14) return pal.scorch;
        if (d < 0.28) return pal.dull;
        const n = noise2D(u * camoScale + side * 0.4, v * camoScale * 0.8, weatherSeed);
        if (n > 0.72 - weatherAmount * 0.35 && v > 0.22) return pal.weather;
        if (stripeV && v >= stripeV[0] && v <= stripeV[1] && u > 0.08 && u < 0.88) return pal.stripe;
        if (v < bellyV) return pal.belly;
        if (n < -0.18) return pal.skinB;
        return pal.skinA;
      },
      pal.interior,
      pal.rim,
      side > 0,
      { u0: capTail && uMin > 0.01, u1: capNose && uMax < 0.99, v0: false, v1: false },
      sdfAt
    );
  }

  // Internal curved ring-frames (automatically cleared inside race tunnels!)
  if (ringCount > 0) {
    for (let r = 1; r < ringCount; r++) {
      const u = lerp(uMin + 0.02, uMax - 0.02, r / ringCount);
      if (inRaceTunnelCore(u, zones, 0.90)) continue;
      const st = ev.sampleStation(u);
      if (st.rx < 0.22) continue;
      const pts: THREE.Vector3[] = [];
      const steps = 16;
      for (let k = 0; k <= steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const side: 1 | -1 = Math.sin(a) >= 0 ? 1 : -1;
        const v = 0.5 - 0.5 * Math.cos(a);
        const p = ev.evalPt(u, v, side);
        pts.push(v3(p.x * 0.94, lerp(st.cy, p.y, 0.94), p.z));
      }
      b.addTube(pal.rib, pts, Math.max(0.028, thickness * 0.55), 5, false, false);
    }
  }

  // Internal longitudinal stringers (visible right through torn skin breaches!)
  if (stringerCount > 0) {
    for (const side of [-1, 1] as const) {
      for (let s = 1; s <= stringerCount; s++) {
        const v = lerp(0.18, 0.90, s / (stringerCount + 1));
        let run: THREE.Vector3[] = [];
        const flush = () => {
          if (run.length >= 2) b.addTube(pal.rib, run, Math.max(0.018, thickness * 0.30), 4, false, false);
          run = [];
        };
        for (let i = 0; i <= segsU; i += 2) {
          const u = lerp(uMin + 0.02, uMax - 0.02, i / segsU);
          const st = ev.sampleStation(u);
          if (st.rx < 0.25 || inRaceTunnelCore(u, zones, 0.88)) {
            flush();
            continue;
          }
          const p = ev.evalPt(u, v, side);
          run.push(v3(p.x * 0.93, lerp(st.cy, p.y, 0.93), p.z));
        }
        flush();
      }
    }
  }

  // Flat interior cabin floor deck (with optional open hole for breakable deck gap!)
  if (floorV !== null) {
    for (let i = 0; i < segsU; i++) {
      const u0 = lerp(uMin, uMax, i / segsU);
      const u1 = lerp(uMin, uMax, (i + 1) / segsU);
      const um = (u0 + u1) * 0.5;
      if (um < 0.12 || um > 0.89) continue;
      if (floorHoleU && um > floorHoleU[0] && um < floorHoleU[1]) continue;
      const pL0 = ev.evalPt(u0, floorV, 1);
      const pL1 = ev.evalPt(u1, floorV, 1);
      const pR0 = ev.evalPt(u0, floorV, -1);
      const pR1 = ev.evalPt(u1, floorV, -1);
      if (Math.abs(pL0.x) < 0.22 || Math.abs(pL1.x) < 0.22) continue;
      b.addFlatQuad(
        pal.interior,
        { x: pR0.x * 0.92, y: pR0.y, z: pR0.z },
        { x: pR1.x * 0.92, y: pR1.y, z: pR1.z },
        { x: pL1.x * 0.92, y: pL1.y, z: pL1.z },
        { x: pL0.x * 0.92, y: pL0.y, z: pL0.z }
      );
    }
  }

  // Contour-anchored curled torn-aluminum petals
  if (petals && zones.length > 0) {
    const clipZones = zones.filter((z) => z.u >= uMin + 0.02 && z.u <= uMax - 0.02);
    if (clipZones.length > 0) {
      addCurledSteelPetals(b, ev.evalPt, clipZones, pal.skinA, pal.interior, pal.rim, severity * 0.72);
    }
  }

  return ev;
}

/** Generates a closed CCW 2D NACA 4-digit cambered airfoil point ring (x = chord aft->fwd, y = up). */
function nacaAirfoilRing(chord: number, thicknessFrac: number, camber: number, segs = 14): Array<[number, number]> {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < segs; i++) {
    const beta = (i / segs) * Math.PI * 2;
    const t = 0.5 * (1 + Math.cos(beta)); // 1 (TE) -> 0 (LE) -> 1 (TE)
    const yt =
      5 *
      thicknessFrac *
      (0.2969 * Math.sqrt(Math.max(0, t)) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1036 * t * t * t * t);
    const yc = camber * 4 * t * (1 - t);
    const upper = Math.sin(beta) >= 0;
    const y = (yc + (upper ? yt : -yt)) * chord;
    // Quarter-chord at z = 0; LE at +0.25*chord (+Z forward), TE at -0.75*chord (-Z aft)
    const z = (0.25 - t) * chord;
    ring.push([z, y]);
  }
  return ring;
}

export interface WingSpec {
  side: 1 | -1;
  root: THREE.Vector3;
  span: number;
  rootChord: number;
  tipChord: number;
  sweepZ: number;         // negative = swept aft
  dihedralY: number;      // positive = angled up, negative = anhedral down
  thickness?: number;
  camber?: number;
  skinMat: MaterialKey;
  ribMat: MaterialKey;
  /** Fraction 0..1 where wing snaps off cleanly exposing skeletal airfoil ribs & twin spars! */
  snapFrac?: number;
  /** Optional droop/twist angle (radians) at tip for crashed bending. */
  droopY?: number;
  wingletH?: number;
  flapDeflect?: boolean;
  /** Optional WW1 linen/wood rib exposure near tip. */
  exposedRibs?: boolean;
}

/** Smooth NACA-airfoil lofted wing with optional snapped skeletal tip (ribs + twin spars!), flap, & winglet. */
export function addAirfoilWing(b: MeshBatcher, w: WingSpec): void {
  const {
    side,
    root,
    span,
    rootChord,
    tipChord,
    sweepZ,
    dihedralY,
    thickness = 0.12,
    camber = 0.025,
    skinMat,
    ribMat,
    snapFrac = 1.0,
    droopY = 0,
    wingletH = 0,
    flapDeflect = false,
    exposedRibs = false,
  } = w;

  const endF = clamp(snapFrac, 0.15, 1.0);
  const stations = Math.max(4, Math.round(7 * endF));
  const rings: Vec3[][] = [];
  const evalAt = (f: number) => ({
    x: root.x + side * span * f,
    y: root.y + dihedralY * f + droopY * f * f,
    z: root.z + sweepZ * f,
    c: lerp(rootChord, tipChord, f),
  });

  for (let i = 0; i <= stations; i++) {
    const f = (i / stations) * endF;
    const st = evalAt(f);
    const prof = nacaAirfoilRing(st.c, thickness * lerp(1.0, 0.72, f), camber, 12);
    // Keep ring winding outward-facing for addLoftRings along +side*X
    const pts: Vec3[] = [];
    for (let k = 0; k < prof.length; k++) {
      const idx = side > 0 ? k : prof.length - 1 - k;
      const [pz, py] = prof[idx];
      pts.push({ x: st.x, y: st.y + py, z: st.z + pz });
    }
    rings.push(pts);
  }
  b.addLoftRings(skinMat, rings, true, true, true, endF >= 0.99, ribMat, skinMat);

  // If snapped off, build exposed skeletal wing-box spars & protruding NACA ribs!
  if (endF < 0.98) {
    const sparEnd = Math.min(1.0, endF + 0.18);
    for (const sparChordFrac of [0.06, -0.34]) {
      const p0 = evalAt(Math.max(0.05, endF - 0.06));
      const p1 = evalAt(sparEnd - (sparChordFrac < 0 ? 0.04 : 0));
      b.addTube(
        ribMat,
        [
          v3(p0.x, p0.y, p0.z + p0.c * sparChordFrac),
          v3(p1.x, p1.y - 0.18, p1.z + p1.c * sparChordFrac + 0.08),
        ],
        Math.max(0.035, p0.c * thickness * 0.24),
        5,
        true,
        true
      );
    }
    const nRibs = exposedRibs ? 5 : 3;
    for (let r = 0; r < nRibs; r++) {
      const f = lerp(endF - 0.01, sparEnd - 0.02, r / Math.max(1, nRibs - 1));
      const st = evalAt(f);
      const prof = nacaAirfoilRing(st.c * 0.96, thickness * 0.85, camber, 10);
      const loop = prof.map(([pz, py]) => v3(st.x, st.y + py - (f - endF) * 0.7, st.z + pz));
      loop.push(loop[0].clone());
      b.addTube(ribMat, loop, Math.max(0.022, st.c * 0.014), 4, false, false);
    }
  } else if (wingletH > 0.05) {
    // Sleek blended upturned winglet
    const tip = evalAt(1.0);
    const wlRings: Vec3[][] = [];
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const c = lerp(tip.c * 0.86, tip.c * 0.34, t);
      const wx = tip.x + side * wingletH * 0.22 * t;
      const wy = tip.y + wingletH * t;
      const wz = tip.z - tip.c * 0.48 * t;
      const prof = nacaAirfoilRing(c, 0.09, 0.0, 10);
      wlRings.push(prof.map(([pz, py]) => ({ x: wx - side * py, y: wy, z: wz + pz })));
    }
    b.addLoftRings(skinMat, wlRings, true, true, false, true, skinMat, skinMat);
  }

  // Deflected trailing-edge slotted flap
  if (flapDeflect && endF > 0.32) {
    const f0 = 0.14;
    const f1 = Math.min(endF - 0.05, 0.62);
    const a = evalAt(f0);
    const c = evalAt(f1);
    const mid = v3((a.x + c.x) * 0.5, (a.y + c.y) * 0.5 - 0.14, (a.z + c.z) * 0.5 - lerp(a.c, c.c, 0.5) * 0.72);
    const len = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
    const yaw = Math.atan2(c.z - a.z, Math.abs(c.x - a.x)) * -side;
    b.pushTransform([mid.x, mid.y, mid.z], [0.28, yaw, side * Math.atan2(dihedralY, span)]);
    b.addBox(skinMat, len, Math.max(0.06, a.c * 0.03), a.c * 0.24);
    b.popMatrix();
  }
}

/** Smooth symmetric NACA-0010 vertical fin or canted stabilizer with optional snapped skeletal tip. */
export function addTailFin(
  b: MeshBatcher,
  root: THREE.Vector3,
  height: number,
  rootChord: number,
  tipChord: number,
  sweepZ: number,
  skinMat: MaterialKey,
  ribMat: MaterialKey,
  opts: { cantRad?: number; snapFrac?: number; stripeMat?: MaterialKey } = {}
): void {
  const { cantRad = 0, snapFrac = 1.0 } = opts;
  const endF = clamp(snapFrac, 0.25, 1.0);
  const rings: Vec3[][] = [];
  const cs = Math.cos(cantRad);
  const sn = Math.sin(cantRad);
  for (let i = 0; i <= 5; i++) {
    const f = (i / 5) * endF;
    const c = lerp(rootChord, tipChord, f);
    const ry = height * f;
    const rz = sweepZ * f;
    const prof = nacaAirfoilRing(c, 0.095, 0.0, 10);
    // Rotate vertically: airfoil thickness along X, chord along Z
    rings.push(
      prof.map(([pz, py]) => ({
        x: root.x + py * cs + ry * sn,
        y: root.y - py * sn + ry * cs,
        z: root.z + rz + pz,
      }))
    );
  }
  b.addLoftRings(skinMat, rings, true, true, true, endF >= 0.99, ribMat, skinMat);
  if (endF < 0.98) {
    const f0 = endF - 0.06;
    const f1 = Math.min(1.0, endF + 0.16);
    for (const sc of [0.05, -0.35]) {
      const c0 = lerp(rootChord, tipChord, f0);
      const c1 = lerp(rootChord, tipChord, f1);
      b.addTube(
        ribMat,
        [
          v3(root.x + height * f0 * sn, root.y + height * f0 * cs, root.z + sweepZ * f0 + c0 * sc),
          v3(root.x + height * f1 * sn + 0.12, root.y + height * f1 * cs, root.z + sweepZ * f1 + c1 * sc),
        ],
        Math.max(0.025, rootChord * 0.018),
        4,
        true,
        true
      );
    }
  }
}

/** Sculpted twisted propeller with optional yellow tips & crash-bent/curled blades! (Axis +Z) */
export function addPropeller(
  b: MeshBatcher,
  hubPos: THREE.Vector3,
  radius: number,
  blades: number,
  bladeMat: MaterialKey,
  spinnerMat: MaterialKey,
  tipMat: MaterialKey,
  opts: { spinnerLen?: number; spinnerR?: number; bentSeed?: number; yawOffset?: number } = {}
): void {
  const { spinnerLen = radius * 0.34, spinnerR = radius * 0.17, bentSeed = 0, yawOffset = 0.25 } = opts;
  const rng = createRng(bentSeed + 911);
  b.pushTransform([hubPos.x, hubPos.y, hubPos.z], [0, 0, yawOffset]);
  // Sleek lathe nose spinner cone pointing +Z
  b.pushTransform([0, 0, -spinnerLen * 0.25], [Math.PI * 0.5, 0, 0]);
  b.addLathe(
    spinnerMat,
    [
      [spinnerR * 0.96, 0],
      [spinnerR, spinnerLen * 0.25],
      [spinnerR * 0.72, spinnerLen * 0.65],
      [spinnerR * 0.26, spinnerLen * 0.92],
      [0.01, spinnerLen],
    ],
    12,
    true,
    false
  );
  b.popMatrix();

  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const isBent = bentSeed > 0 && rng() < 0.55;
    const bendDir = isBent ? (rng() < 0.5 ? -1 : 1) * lerp(0.18, 0.42, rng()) : 0;
    const lenMul = isBent && rng() < 0.25 ? lerp(0.58, 0.80, rng()) : 1.0;
    b.pushTransform([0, 0, 0], [0, 0, a]);
    const segs = 4;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(spinnerR * 0.75, radius * lenMul, t);
      const curl = t > 0.5 ? (t - 0.5) * (t - 0.5) * radius * bendDir * 2.2 : 0;
      pts.push(v3(0, r, curl));
    }
    b.addCurvedBeam(
      bladeMat,
      pts,
      (t) => radius * (0.055 + Math.sin(t * Math.PI * 0.85) * 0.078),
      (t) => radius * lerp(0.034, 0.014, t),
      undefined,
      true,
      true
    );
    if (lenMul > 0.95) {
      const tipP = pts[segs];
      const prevP = pts[segs - 1];
      b.addCurvedBeam(
        tipMat,
        [prevP.clone().lerp(tipP, 0.62), tipP.clone().add(v3(0, radius * 0.03, 0))],
        radius * 0.088,
        radius * 0.011,
        undefined,
        true,
        true
      );
    }
    b.popMatrix();
  }
  b.popMatrix();
}

/** Sculpted radial piston engine nacelle (C-47 / WW1-WW2) facing +Z with visible cylinder ring! */
export function addRadialEngine(
  b: MeshBatcher,
  pos: THREE.Vector3,
  radius: number,
  length: number,
  cowlMat: MaterialKey,
  metalMat: MaterialKey,
  cylCount = 9
): void {
  b.pushTransform([pos.x, pos.y, pos.z], [0, 0, 0]);
  // Outer curved cowling (lathe along +Z)
  b.pushTransform([0, 0, -length], [Math.PI * 0.5, 0, 0]);
  b.addLathe(
    cowlMat,
    [
      [radius * 0.72, 0],
      [radius * 0.98, length * 0.25],
      [radius * 1.04, length * 0.72],
      [radius * 0.92, length * 0.94],
      [radius * 0.76, length],
      [radius * 0.70, length * 0.86],
      [radius * 0.72, length * 0.62],
    ],
    16,
    true,
    false
  );
  // Dark engine baffle disk
  b.addCylinder('interior_void', radius * 0.70, radius * 0.70, 0.06, 14, 0, length * 0.64, 0);
  // Central reduction gear crankcase dome
  b.addLathe(
    metalMat,
    [
      [radius * 0.34, length * 0.64],
      [radius * 0.30, length * 0.82],
      [radius * 0.14, length * 0.98],
    ],
    10,
    false,
    true
  );
  b.popMatrix();
  // Radial cylinders
  for (let i = 0; i < cylCount; i++) {
    const a = (i / cylCount) * Math.PI * 2;
    b.pushTransform([Math.cos(a) * radius * 0.48, Math.sin(a) * radius * 0.48, -length * 0.22], [0, 0, a - Math.PI * 0.5]);
    b.addCylinder(metalMat, radius * 0.11, radius * 0.13, radius * 0.40, 7);
    b.popMatrix();
  }
  b.popMatrix();
}

/** High-bypass commercial/military turbofan nacelle facing +Z with twisted fan blades & spinner! */
export function addTurbofanNacelle(
  b: MeshBatcher,
  pos: THREE.Vector3,
  radius: number,
  length: number,
  cowlMat: MaterialKey,
  lipMat: MaterialKey,
  coreMat: MaterialKey,
  bladeCount = 16
): void {
  b.pushTransform([pos.x, pos.y, pos.z], [0, 0, 0]);
  b.pushTransform([0, 0, -length * 0.5], [Math.PI * 0.5, 0, 0]);
  // Outer curved bypass cowl (with thick rounded silver lip & inner intake barrel)
  b.addLathe(
    cowlMat,
    [
      [radius * 0.74, 0.04],
      [radius * 0.92, length * 0.22],
      [radius * 1.03, length * 0.55],
      [radius * 1.00, length * 0.86],
      [radius * 0.90, length * 0.94],
    ],
    18,
    false,
    false
  );
  // Metallic rounded anti-ice intake lip
  b.addLathe(
    lipMat,
    [
      [radius * 0.90, length * 0.94],
      [radius * 0.84, length * 1.0],
      [radius * 0.76, length * 0.95],
      [radius * 0.78, length * 0.78],
    ],
    18,
    false,
    false
  );
  // Dark interior fan duct
  b.addCylinder('interior_void', radius * 0.76, radius * 0.76, length * 0.48, 16, 0, length * 0.52, 0);
  // Central pointed spinner cone
  b.addLathe(
    'air_prop_black',
    [
      [radius * 0.25, length * 0.68],
      [radius * 0.19, length * 0.80],
      [0.02, length * 0.93],
    ],
    10,
    false,
    false
  );
  // Hot-section inner exhaust nozzle + center plug aft
  b.addLathe(
    coreMat,
    [
      [radius * 0.24, -length * 0.28],
      [radius * 0.44, -length * 0.14],
      [radius * 0.54, 0.06],
    ],
    14,
    false,
    false
  );
  b.addCylinder('interior_void', radius * 0.42, radius * 0.42, 0.08, 12, 0, -length * 0.10, 0);
  b.popMatrix();

  // Twisted turbofan compressor blades
  const fanZ = length * 0.24;
  for (let i = 0; i < bladeCount; i++) {
    const a = (i / bladeCount) * Math.PI * 2;
    b.pushTransform([Math.cos(a) * radius * 0.49, Math.sin(a) * radius * 0.49, fanZ], [0, 0.42, a]);
    b.addBox('air_alu_dull', radius * 0.52, radius * 0.13, radius * 0.028);
    b.popMatrix();
  }
  b.popMatrix();
}

/** Oleo-strut aircraft landing gear with axle, scissor link, & 1 or 2 sculpted rubber tires! */
export function addLandingGear(
  b: MeshBatcher,
  topPos: THREE.Vector3,
  strutLen: number,
  wheelR: number,
  wheelW: number,
  wheels: 1 | 2,
  strutMat: MaterialKey,
  tireMat: MaterialKey,
  hubMat: MaterialKey,
  tilt: [number, number, number] = [0, 0, 0]
): void {
  b.pushTransform([topPos.x, topPos.y, topPos.z], tilt);
  // Main oleo cylinder + chrome piston
  b.addCylinder(strutMat, wheelR * 0.16, wheelR * 0.14, strutLen * 0.65, 8, 0, -strutLen * 0.32, 0);
  b.addCylinder('air_alu_bare', wheelR * 0.11, wheelR * 0.11, strutLen * 0.42, 8, 0, -strutLen * 0.78, 0);
  // Diagonal drag brace
  b.addTube(strutMat, [v3(0, -strutLen * 0.12, strutLen * 0.45), v3(0, -strutLen * 0.62, 0)], wheelR * 0.08, 6);
  const xs = wheels === 2 ? [-(wheelW * 0.68 + wheelR * 0.14), wheelW * 0.68 + wheelR * 0.14] : [0];
  if (wheels === 2) {
    b.pushTransform([0, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder(strutMat, wheelR * 0.12, wheelR * 0.12, Math.abs(xs[1]) * 2.1, 8);
    b.popMatrix();
  }
  for (const wx of xs) {
    b.pushTransform([wx, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    // Beveled tire lathe profile
    b.addLathe(
      tireMat,
      [
        [wheelR * 0.48, -wheelW * 0.48],
        [wheelR * 0.88, -wheelW * 0.48],
        [wheelR, -wheelW * 0.28],
        [wheelR, wheelW * 0.28],
        [wheelR * 0.88, wheelW * 0.48],
        [wheelR * 0.48, wheelW * 0.48],
      ],
      14,
      false,
      false
    );
    b.addCylinder(hubMat, wheelR * 0.49, wheelR * 0.49, wheelW * 0.72, 10);
    b.popMatrix();
  }
  b.popMatrix();
}

/** Places a crisp row of recessed oval passenger windows along both fuselage flanks, skipping damaged cells! */
export function addWindowRow(
  b: MeshBatcher,
  evalPt: (u: number, v: number, side: 1 | -1) => Vec3,
  zones: readonly DamageZone[],
  u0: number,
  u1: number,
  vPos: number,
  count: number,
  wZ: number,
  hY: number,
  glassMat: MaterialKey,
  outOffset = 0.055,
  oval = true
): void {
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < count; i++) {
      const u = lerp(u0, u1, (i + 0.5) / count);
      if (evalDamageSDF(u, vPos, side, zones) < 0.14) continue;
      const p = evalPt(u, vPos, side);
      const pu = evalPt(clamp(u + 0.008, 0, 1), vPos, side);
      const yaw = Math.atan2(pu.x - p.x, pu.z - p.z);
      b.pushTransform([p.x + side * outOffset, p.y, p.z], [0, yaw, Math.PI * 0.5], oval ? [1.0, 1.0, wZ / hY] : [1, 1, 1]);
      if (oval) {
        b.addCylinder(glassMat, hY * 0.52, hY * 0.52, 0.045, 10);
      } else {
        b.addBox(glassMat, hY, 0.045, wZ);
      }
      b.popMatrix();
    }
  }
}

/** Places a crisp wraparound multi-pane cockpit windshield strictly OUTSIDE the lofted fuselage surface! */
export function addSurfaceWindshield(
  b: MeshBatcher,
  evalPt: (u: number, v: number, side: 1 | -1) => Vec3,
  panes: Array<{ u: number; v: number; w: number; h: number }>,
  glassMat: MaterialKey = 'glass_dark',
  frameMat: MaterialKey = 'air_alu_dark',
  outOffset = 0.09
): void {
  const m = new THREE.Matrix4();
  const euler = new THREE.Euler();
  for (const side of [-1, 1] as const) {
    for (const pn of panes) {
      const p = evalPt(pn.u, pn.v, side);
      const pu = evalPt(clamp(pn.u + 0.012, 0, 1), pn.v, side);
      const pv = evalPt(pn.u, clamp(pn.v + 0.025, 0, 1), side);
      const tu = v3(pu.x - p.x, pu.y - p.y, pu.z - p.z).normalize();
      const tv = v3(pv.x - p.x, pv.y - p.y, pv.z - p.z).normalize();
      const outN = new THREE.Vector3().crossVectors(tu, tv);
      if (outN.x * side < 0 && Math.abs(outN.x) > 0.05) outN.negate();
      if (outN.z < 0 && Math.abs(outN.x) <= 0.05) outN.negate();
      outN.normalize();
      const up = tv.clone().addScaledVector(outN, -tv.dot(outN)).normalize();
      const right = new THREE.Vector3().crossVectors(up, outN).normalize();
      m.makeBasis(right, up, outN);
      euler.setFromRotationMatrix(m);
      b.pushTransform([p.x + outN.x * outOffset, p.y + outN.y * outOffset, p.z + outN.z * outOffset], [euler.x, euler.y, euler.z]);
      b.addBox(frameMat, pn.w + 0.07, pn.h + 0.07, 0.038);
      b.addBox(glassMat, pn.w, pn.h, 0.062);
      b.popMatrix();
    }
  }
}

/** Exposed curved geodesic radar-cone bulkhead frame (Reference Image 3!). */
export function addExposedRadome(
  b: MeshBatcher,
  basePos: THREE.Vector3,
  radius: number,
  length: number,
  ribMat: MaterialKey,
  dishMat: MaterialKey,
  shellMat: MaterialKey
): void {
  b.pushTransform([basePos.x, basePos.y, basePos.z], [0, 0, 0]);
  // Circular bulkhead + weather radar dish
  b.pushTransform([0, 0, 0.08], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('air_alu_dark', radius * 0.94, radius * 0.94, 0.14, 14);
  b.addCylinder(dishMat, radius * 0.68, radius * 0.52, 0.16, 14, 0, 0.34, 0);
  b.popMatrix();
  // Radar dish tripod mount
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.addTube(ribMat, [v3(Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32, 0.12), v3(0, 0, 0.45)], 0.03, 4);
  }
  // Longitudinal skeletal radome ribs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      const r = radius * Math.pow(1 - t * 0.96, 0.58);
      pts.push(v3(Math.cos(a) * r, Math.sin(a) * r, t * length));
    }
    b.addTube(ribMat, pts, 0.032, 4, true, true);
  }
  // 2 hoop rings
  for (const t of [0.35, 0.72]) {
    const r = radius * Math.pow(1 - t * 0.96, 0.58);
    const loop: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      loop.push(v3(Math.cos(a) * r, Math.sin(a) * r, t * length));
    }
    b.addTube(ribMat, loop, 0.028, 4, false, false);
  }
  // Half-peeled fiberglass skin cap on top-port only
  b.pushTransform([0, 0, length * 0.48], [Math.PI * 0.5 - 0.14, 0, 0.4]);
  b.addCylinder(shellMat, radius * 0.18, radius * 0.76, length * 0.62, 10, 0, 0, 0, false, false);
  b.popMatrix();
  b.popMatrix();
}

/** Flat-color concentric painted military roundel disc (axis +Y when mounted flat on wing). */
export function addRoundel(b: MeshBatcher, pos: THREE.Vector3, rot: [number, number, number], r: number): void {
  b.pushTransform([pos.x, pos.y, pos.z], rot);
  b.addCylinder('air_roundel_blue', r, r, 0.02, 14, 0, 0, 0);
  b.addCylinder('air_white', r * 0.64, r * 0.64, 0.028, 14, 0, 0.005, 0);
  b.addCylinder('air_roundel_red', r * 0.30, r * 0.30, 0.036, 12, 0, 0.01, 0);
  b.popMatrix();
}

/** Adds drooping catenary snapped control cable / hydraulic hose between two points. */
export function addDanglingCable(
  b: MeshBatcher,
  a: THREE.Vector3,
  c: THREE.Vector3,
  sag: number,
  radius = 0.022,
  mat: MaterialKey = 'steel_cable'
): void {
  const pts = catenaryPoints(a, c, sag, 8);
  b.addTube(mat, pts, radius, 4, true, true);
}

/** Adds rows of simplified cabin seats inside an airliner fuselage (skips inside tunnel core!). */
export function addCabinSeats(
  b: MeshBatcher,
  evalPt: (u: number, v: number, side: 1 | -1) => Vec3,
  zones: readonly DamageZone[],
  u0: number,
  u1: number,
  floorV: number,
  rows: number,
  seatMat: MaterialKey,
  frameMat: MaterialKey,
  perSide = 2
): void {
  for (let i = 0; i < rows; i++) {
    const u = lerp(u0, u1, (i + 0.5) / rows);
    if (inRaceTunnelCore(u, zones, 0.95)) continue;
    const edge = evalPt(u, floorV, 1);
    const maxW = Math.abs(edge.x) * 0.84;
    if (maxW < 0.72) continue;
    const seatW = (maxW - 0.34) / perSide;
    for (const side of [-1, 1] as const) {
      const cx = side * (0.34 + seatW * perSide * 0.5);
      // Cushion + backrest + frame legs
      b.addBox(seatMat, seatW * perSide * 0.92, 0.14, 0.44, cx, edge.y + 0.38, edge.z);
      b.addBox(seatMat, seatW * perSide * 0.92, 0.62, 0.12, cx, edge.y + 0.72, edge.z - 0.18);
      b.addBox(frameMat, seatW * perSide * 0.78, 0.30, 0.08, cx, edge.y + 0.18, edge.z);
    }
  }
}
