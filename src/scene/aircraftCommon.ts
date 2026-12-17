import * as THREE from 'three';
import { addCurledSteelPetals, evalDamageSDF, inRaceTunnelCore, type DamageZone } from './damage';
import { MeshBatcher, catenaryPoints, v3, type Vec3 } from './geom';
import type { MaterialKey } from './materials';
import { clamp, createRng, lerp } from './rng';
import type { AircraftVariant } from './types';

export interface AircraftPalette {
  skinA: MaterialKey;
  skinB: MaterialKey;
  panel: MaterialKey;
  belly: MaterialKey;
  dull: MaterialKey;
  polished: MaterialKey;
  seam: MaterialKey;
  stripe: MaterialKey;
  rib: MaterialKey;
  interior: MaterialKey;
  weather: MaterialKey;
  rim: MaterialKey;
  glass: MaterialKey;
  scorch: MaterialKey;
  prop: MaterialKey;
  propTip: MaterialKey;
  tire: MaterialKey;
  wood: MaterialKey;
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
    skinA: variant === 'city' ? 'air_white_dirty' : 'air_white',
    skinB: variant === 'city' ? 'air_white_soot' : 'air_white_dirty',
    panel: variant === 'city' ? 'air_white_soot' : 'air_alu_panel',
    belly: variant === 'jungle' ? 'air_alu_dull' : 'air_alu_bare',
    dull: 'air_alu_dull',
    polished: variant === 'ocean' ? 'air_alu_dull' : 'air_alu_polished',
    seam: 'air_alu_seam',
    stripe: variant === 'jungle' ? 'air_crimson' : variant === 'city' ? 'air_navy' : 'air_teal',
    rib: 'air_alu_rib',
    interior: 'air_alu_dark',
    weather,
    rim: variant === 'ocean' ? 'steel_rust_ocean' : variant === 'city' ? 'air_alu_dull' : 'air_alu_bare',
    glass: 'air_cockpit_glass',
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
      panel: 'air_olive_dark',
      belly: variant === 'ocean' ? 'air_alu_dull' : 'air_alu_bare',
      stripe: 'air_prop_yellow',
    };
  }
  if (scheme === 'stealth') {
    return {
      ...base,
      skinA: 'air_stealth_grey',
      skinB: 'air_stealth_dark',
      panel: 'air_stealth_ram',
      belly: 'air_stealth_grey',
      stripe: 'air_stealth_dark',
      seam: 'air_stealth_dark',
      glass: 'air_canopy_gold',
    };
  }
  if (scheme === 'cargo') {
    return {
      ...base,
      skinA: variant === 'desert' ? 'air_white_dirty' : 'air_cargo_grey',
      skinB: 'air_alu_dull',
      panel: 'air_stealth_grey',
      belly: 'air_alu_dull',
      stripe: 'air_stealth_dark',
      seam: 'air_alu_dark',
    };
  }
  if (scheme === 'ww1') {
    return {
      ...base,
      skinA: 'air_olive',
      skinB: base.linen,
      panel: 'air_mahogany',
      belly: base.linen,
      stripe: variant === 'arctic' ? 'air_roundel_red' : 'air_olive_dark',
      rib: 'air_wood_spruce',
      rim: 'air_wood_spruce',
      seam: 'air_mahogany',
    };
  }
  return base;
}

/* ============================================================================
 * 1. FRITSCH-CARLSON MONOTONE CUBIC HERMITE FUSELAGE LOFT
 * ============================================================================ */

export interface FuselageStation {
  u: number;          // 0 = tail, 1 = nose
  z: number;          // local meters
  cy: number;         // centerline Y
  rx: number;         // half-width X
  ryTop: number;      // upper half-height above cy
  ryBot: number;      // lower half-height below cy
  /** 0 = smooth ellipse, 1 = sharp stealth diamond chine. */
  chine?: number;
  /** Vertical position (0..1) of chine crease (default 0.45). */
  chineV?: number;
  /** Flat lower belly blend (0..1). */
  flatBot?: number;
  /** Superellipse boxiness (0 = ellipse n=2, 1 = rounded box n=4.2). */
  boxy?: number;
  /** Optional double-bubble waist width bulge (-0.1..0.2). */
  shoulder?: number;
}

/** Computes overshoot-free monotone cubic Hermite tangents for a 1D curve (xs strictly increasing). */
function monotoneTangents(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const m = new Array<number>(n).fill(0);
  if (n < 2) return m;
  const d = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i++) {
    d[i] = (ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const h0 = xs[i] - xs[i - 1];
      const h1 = xs[i + 1] - xs[i];
      m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
  }
  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[i] = tau * a * d[i];
        m[i + 1] = tau * b * d[i];
      }
    }
  }
  return m;
}

function evalHermite(xs: number[], ys: number[], ms: number[], x: number): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i++;
  const h = Math.max(1e-6, xs[i + 1] - xs[i]);
  const t = (x - xs[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * ms[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * ms[i + 1];
}

export interface FuselageEvaluator {
  sampleStation: (u: number) => FuselageStation;
  evalPt: (u: number, v: number, side: 1 | -1) => Vec3;
  evalNormal: (u: number, v: number, side: 1 | -1) => THREE.Vector3;
  zMin: number;
  zMax: number;
}

/** Smooth C1 monotone cubic Hermite fuselage cross-section evaluator (v=0 keel, v=1 crown). */
export function makeFuselageEvaluator(stations: readonly FuselageStation[]): FuselageEvaluator {
  const us = stations.map((s) => s.u);
  const zs = stations.map((s) => s.z);
  const cys = stations.map((s) => s.cy);
  const rxs = stations.map((s) => s.rx);
  const rts = stations.map((s) => s.ryTop);
  const rbs = stations.map((s) => s.ryBot);
  const chs = stations.map((s) => s.chine ?? 0);
  const cvs = stations.map((s) => s.chineV ?? 0.45);
  const fbs = stations.map((s) => s.flatBot ?? 0);
  const bxs = stations.map((s) => s.boxy ?? 0);
  const shs = stations.map((s) => s.shoulder ?? 0);

  const mZ = monotoneTangents(us, zs);
  const mCy = monotoneTangents(us, cys);
  const mRx = monotoneTangents(us, rxs);
  const mRt = monotoneTangents(us, rts);
  const mRb = monotoneTangents(us, rbs);
  const mCh = monotoneTangents(us, chs);
  const mCv = monotoneTangents(us, cvs);
  const mFb = monotoneTangents(us, fbs);
  const mBx = monotoneTangents(us, bxs);
  const mSh = monotoneTangents(us, shs);

  const sampleStation = (u: number): FuselageStation => {
    const uc = clamp(u, us[0], us[us.length - 1]);
    return {
      u: uc,
      z: evalHermite(us, zs, mZ, uc),
      cy: evalHermite(us, cys, mCy, uc),
      rx: Math.max(0, evalHermite(us, rxs, mRx, uc)),
      ryTop: Math.max(0, evalHermite(us, rts, mRt, uc)),
      ryBot: Math.max(0, evalHermite(us, rbs, mRb, uc)),
      chine: clamp(evalHermite(us, chs, mCh, uc), 0, 1),
      chineV: clamp(evalHermite(us, cvs, mCv, uc), 0.15, 0.85),
      flatBot: clamp(evalHermite(us, fbs, mFb, uc), 0, 1),
      boxy: clamp(evalHermite(us, bxs, mBx, uc), 0, 1),
      shoulder: evalHermite(us, shs, mSh, uc),
    };
  };

  const evalPt = (u: number, v: number, side: 1 | -1): Vec3 => {
    const st = sampleStation(u);
    const vc = clamp(v, 0, 1);
    const ang = -Math.PI * 0.5 + vc * Math.PI;
    let sx = Math.max(0, Math.cos(ang));
    let sy = Math.sin(ang);

    const bx = st.boxy ?? 0;
    if (bx > 0.001) {
      const p = lerp(1.0, 0.46, bx);
      sx = Math.pow(sx, p);
      sy = Math.sign(sy) * Math.pow(Math.abs(sy), p);
    }

    const sh = st.shoulder ?? 0;
    if (Math.abs(sh) > 0.001) {
      sx *= 1 + sh * Math.sin(vc * Math.PI) * Math.sin(vc * Math.PI * 2);
    }

    const ch = st.chine ?? 0;
    if (ch > 0.001) {
      const cv = st.chineV ?? 0.45;
      let dx: number;
      let dy: number;
      if (vc < cv) {
        const t = vc / cv; // 0 keel -> 1 chine tip
        dx = Math.pow(t, 0.88);
        dy = -1 + Math.pow(t, 0.72) * 1.02;
      } else {
        const t = (vc - cv) / (1 - cv); // 0 chine tip -> 1 crown
        dx = Math.pow(1 - t, 0.68);
        dy = 0.02 + Math.sin(t * Math.PI * 0.5) * 0.98;
      }
      sx = lerp(sx, dx, ch);
      sy = lerp(sy, dy, ch);
    }

    let y = st.cy + (sy >= 0 ? sy * st.ryTop : sy * st.ryBot);
    const fb = st.flatBot ?? 0;
    if (fb > 0.001 && sy < -0.55) {
      const floorY = st.cy - st.ryBot * (1 - fb * 0.28);
      if (y < floorY) y = lerp(y, floorY, 0.85);
    }
    const xAbs = vc <= 1e-4 || vc >= 1 - 1e-4 ? 0 : Math.max(0.001, sx * st.rx);
    return { x: side * xAbs, y, z: st.z };
  };

  const evalNormal = (u: number, v: number, side: 1 | -1): THREE.Vector3 => {
    const du = 0.004;
    const dv = 0.01;
    const u0 = clamp(u - du, 0, 1);
    const u1 = clamp(u + du, 0, 1);
    const v0 = clamp(v - dv, 0, 1);
    const v1 = clamp(v + dv, 0, 1);
    const pu0 = evalPt(u0, v, side);
    const pu1 = evalPt(u1, v, side);
    const pv0 = evalPt(u, v0, side);
    const pv1 = evalPt(u, v1, side);
    const tu = v3(pu1.x - pu0.x, pu1.y - pu0.y, pu1.z - pu0.z);
    const tv = v3(pv1.x - pv0.x, pv1.y - pv0.y, pv1.z - pv0.z);
    const n = new THREE.Vector3().crossVectors(tu, tv);
    if (side > 0) n.negate();
    if (n.lengthSq() < 1e-10) return v3(side, 0, 0);
    return n.normalize();
  };

  return { sampleStation, evalPt, evalNormal, zMin: zs[0], zMax: zs[zs.length - 1] };
}

/** Builds a non-uniform u array clustered densely at nose (u~1), tail (u~0), & optional focal points. */
function buildClusteredU(uMin: number, uMax: number, count: number, clusterNose = true, clusterTail = true): number[] {
  const arr: number[] = [];
  for (let i = 0; i <= count; i++) {
    let t = i / count;
    if (clusterNose && uMax > 0.9 && t > 0.65) {
      const k = (t - 0.65) / 0.35;
      t = 0.65 + 0.35 * Math.pow(k, 0.72);
    }
    if (clusterTail && uMin < 0.1 && t < 0.25) {
      const k = t / 0.25;
      t = 0.25 * (1 - Math.pow(1 - k, 0.78));
    }
    arr.push(lerp(uMin, uMax, t));
  }
  return arr;
}

export interface CockpitHoleSpec {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  /** Optional swept bottom-sill lift toward nose or aft: returns min v at given u. */
  vMinFn?: (u: number) => number;
  /** Optional top-brow curve: returns max v at given u. */
  vMaxFn?: (u: number) => number;
  /** Exact 2D parametric polygon inclusion test (handles arbitrary slanted V-chevron panes!). */
  contains?: (u: number, v: number) => boolean;
}

export interface LoftedFuselageOpts {
  nu?: number;
  nv?: number;
  uMin?: number;
  uMax?: number;
  thickness?: number;
  stripeV?: [number, number] | null;
  stripeU?: [number, number];
  /** Optional secondary thin pinstripe above/below cheatline. */
  pinStripe?: boolean;
  bellyV?: number | ((u: number) => number);
  /** Optional smooth custom outer skin classifier (replaces default blocky camo!). */
  customMat?: (u: number, v: number, side: 1 | -1) => MaterialKey | null;
  /** Optional recessed open cockpit windshield cavity. */
  cockpitHole?: CockpitHoleSpec | null;
  /** Optional radome seam ring station u (e.g. 0.92). */
  radomeSeamU?: number | null;
  /** Number of thin circumferential fuselage panel-line seam rings. */
  panelRingCount?: number;
  /** Internal structural ring-frames (visible through breaches!). */
  ringCount?: number;
  /** Internal longitudinal Z-stringers. */
  stringerCount?: number;
  /** Optional max u for stringers so none poke through tapered noses. */
  stringerUMax?: number;
  /** Cabin floor height v (null to omit). */
  floorV?: number | null;
  floorHoleU?: [number, number] | null;
  /** Add curved overhead luggage stowage bins & insulation inside commercial breaches. */
  overheadBins?: boolean;
  /** Add subtle alternate panel-tone fuselage rings for realism. */
  panelVariation?: boolean;
  petals?: boolean;
  severity?: number;
  capTail?: boolean;
  capNose?: boolean;
  /** Add rounded hemispherical nose dome if uMax=1. */
  noseDome?: boolean;
  /** Open-split fracture crown at uMin or uMax. */
  fractureAtUMin?: boolean;
  fractureAtUMax?: boolean;
  /** Darkening material for nose cone ahead of radomeSeamU (e.g. stealth/cargo). */
  radomeMat?: MaterialKey | null;
}

export function addLoftedFuselage(
  b: MeshBatcher,
  stations: readonly FuselageStation[],
  zones: readonly DamageZone[],
  pal: AircraftPalette,
  opts: LoftedFuselageOpts = {}
): FuselageEvaluator {
  const {
    nu = 68,
    nv = 28,
    uMin = 0,
    uMax = 1,
    thickness = 0.09,
    stripeV = [0.47, 0.54],
    stripeU = [0.08, 0.87],
    pinStripe = true,
    bellyV = 0.34,
    customMat = null,
    cockpitHole = null,
    radomeSeamU = null,
    panelRingCount = 12,
    ringCount = 26,
    stringerCount = 10,
    stringerUMax = Math.min(uMax - 0.05, 0.90),
    floorV = 0.28,
    floorHoleU = null,
    overheadBins = false,
    panelVariation = true,
    petals = true,
    severity = 0.62,
    capTail = false,
    capNose = false,
    fractureAtUMin = false,
    fractureAtUMax = false,
    radomeMat = null,
  } = opts;

  const ev = makeFuselageEvaluator(stations);
  const segsU = Math.max(8, Math.round(nu * (uMax - uMin)));
  const uVals = buildClusteredU(uMin, uMax, segsU, uMax > 0.92, uMin < 0.08);

  const inCockpitHole = (u: number, v: number): number => {
    if (!cockpitHole) return 1.0;
    if (cockpitHole.contains) return cockpitHole.contains(u, v) ? -1.0 : 1.0;
    const vLo = cockpitHole.vMinFn ? cockpitHole.vMinFn(u) : cockpitHole.v0;
    const vHi = cockpitHole.vMaxFn ? cockpitHole.vMaxFn(u) : cockpitHole.v1;
    const du = Math.max(cockpitHole.u0 - u, u - cockpitHole.u1) / Math.max(0.015, (cockpitHole.u1 - cockpitHole.u0) * 0.5);
    const dv = Math.max(vLo - v, v - vHi) / Math.max(0.03, (vHi - vLo) * 0.5);
    return Math.max(du, dv);
  };

  for (const side of [-1, 1] as const) {
    const grid: Vec3[][] = [];
    for (let i = 0; i <= segsU; i++) {
      const u = uVals[i];
      const row: Vec3[] = [];
      for (let j = 0; j <= nv; j++) {
        row.push(ev.evalPt(u, j / nv, side));
      }
      grid.push(row);
    }

    const maskAt = (u: number, v: number): number => {
      const ch = inCockpitHole(u, v);
      if (u <= 0.01 || u >= 0.992) return Math.min(1.0, ch);
      return Math.min(evalDamageSDF(u, v, side, zones), ch);
    };

    b.addThickShellGrid(
      grid,
      (i, j) => {
        const u = uVals[i];
        const v = j / nv;
        if (cockpitHole && inCockpitHole(u, v) < 0.15) return thickness * 1.9;
        return thickness;
      },
      (i, j) => maskAt((uVals[i] + uVals[i + 1]) * 0.5, (j + 0.5) / nv) >= 0,
      (i, j) => {
        const u = (uVals[i] + uVals[i + 1]) * 0.5;
        const v = (j + 0.5) / nv;
        const d = evalDamageSDF(u, v, side, zones);
        if (d < 0.09) return pal.scorch;
        if (d < 0.18) return pal.dull;
        if (radomeMat && radomeSeamU && u >= radomeSeamU) return radomeMat;
        if (customMat) {
          const cm = customMat(u, v, side);
          if (cm) return cm;
        }
        if (stripeV && u >= stripeU[0] && u <= stripeU[1]) {
          if (v >= stripeV[0] && v <= stripeV[1]) return pal.stripe;
          if (pinStripe && Math.abs(v - (stripeV[1] + 0.022)) < 0.008) return pal.dull;
        }
        const bv = typeof bellyV === 'function' ? bellyV(u) : bellyV;
        if (v < bv) return pal.belly;
        if (panelVariation && u > 0.14 && u < 0.84) {
          const band = Math.floor(u * 14);
          if (band % 5 === 2 && v > 0.58 && v < 0.82) return pal.panel;
        }
        return pal.skinA;
      },
      pal.interior,
      pal.rim,
      side > 0,
      { u0: capTail && uMin > 0.01, u1: capNose && uMax < 0.99, v0: false, v1: false },
      (i, j) => maskAt(uVals[i], j / nv)
    );
  }

  // Subtle thin circumferential riveted skin-panel seam rings (gives real stressed-skin scale!)
  const addSeamRing = (u: number, rad: number, mat: MaterialKey) => {
    const st = ev.sampleStation(u);
    if (st.rx < 0.25) return;
    for (const side of [-1, 1] as const) {
      let run: THREE.Vector3[] = [];
      const flush = () => {
        if (run.length >= 2) b.addTube(mat, run, rad, 4, false, false);
        run = [];
      };
      const steps = 20;
      for (let k = 0; k <= steps; k++) {
        const v = k / steps;
        if (evalDamageSDF(u, v, side, zones) < 0.16 || inCockpitHole(u, v) < 0.12) {
          flush();
          continue;
        }
        const p = ev.evalPt(u, v, side);
        const n = ev.evalNormal(u, v, side);
        run.push(v3(p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006));
      }
      flush();
    }
  };
  if (panelRingCount > 0) {
    for (let r = 1; r < panelRingCount; r++) {
      const u = lerp(Math.max(uMin + 0.04, 0.12), Math.min(uMax - 0.06, 0.84), r / panelRingCount);
      if (inRaceTunnelCore(u, zones, 0.96)) continue;
      addSeamRing(u, Math.max(0.004, thickness * 0.055), pal.panel);
    }
  }
  if (radomeSeamU && radomeSeamU > uMin + 0.01 && radomeSeamU < uMax - 0.01) {
    addSeamRing(radomeSeamU, Math.max(0.009, thickness * 0.13), pal.seam);
  }

  // Dense internal C-channel aluminum ring-frames (only emitted near damage or open ends to stay crisp & lean!)
  const isNearBreach = (u: number): boolean => {
    if (fractureAtUMin && u < uMin + 0.12) return true;
    if (fractureAtUMax && u > uMax - 0.12) return true;
    for (const z of zones) {
      if (Math.abs(u - z.u) < z.ru * 2.15) return true;
    }
    return false;
  };
  if (ringCount > 0) {
    for (let r = 1; r < ringCount; r++) {
      const u = lerp(uMin + 0.015, Math.min(uMax - 0.015, stringerUMax + 0.03), r / ringCount);
      if (inRaceTunnelCore(u, zones, 0.92) || !isNearBreach(u)) continue;
      const st = ev.sampleStation(u);
      if (st.rx < 0.28) continue;
      const pts: THREE.Vector3[] = [];
      const steps = 22;
      for (let k = 0; k <= steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const side: 1 | -1 = Math.sin(a) >= 0 ? 1 : -1;
        const v = 0.5 - 0.5 * Math.cos(a);
        const p = ev.evalPt(u, v, side);
        pts.push(v3(p.x * 0.92, lerp(st.cy, p.y, 0.92), p.z));
      }
      b.addTube(pal.rib, pts, Math.max(0.026, thickness * 0.48), 5, false, false);
    }
  }

  // Dense internal longitudinal Z-stringers (strictly clipped inside stringerUMax & only around breaches!)
  if (stringerCount > 0) {
    const sMax = Math.min(uMax - 0.015, stringerUMax);
    for (const side of [-1, 1] as const) {
      for (let s = 1; s <= stringerCount; s++) {
        const v = lerp(0.14, 0.92, s / (stringerCount + 1));
        let run: THREE.Vector3[] = [];
        const flush = () => {
          if (run.length >= 2) b.addTube(pal.rib, run, Math.max(0.016, thickness * 0.26), 4, false, false);
          run = [];
        };
        const samples = 48;
        for (let i = 0; i <= samples; i++) {
          const u = lerp(uMin + 0.01, sMax, i / samples);
          const st = ev.sampleStation(u);
          if (st.rx < 0.30 || inRaceTunnelCore(u, zones, 0.89) || !isNearBreach(u)) {
            flush();
            continue;
          }
          const p = ev.evalPt(u, v, side);
          run.push(v3(p.x * 0.91, lerp(st.cy, p.y, 0.91), p.z));
        }
        flush();
      }
    }
  }

  // Cabin floor deck + longitudinal under-floor keel beams
  if (floorV !== null) {
    for (let i = 0; i < segsU; i++) {
      const u0 = uVals[i];
      const u1 = uVals[i + 1];
      const um = (u0 + u1) * 0.5;
      if (um < 0.14 || um > 0.88) continue;
      if (floorHoleU && um > floorHoleU[0] && um < floorHoleU[1]) continue;
      const pL0 = ev.evalPt(u0, floorV, 1);
      const pL1 = ev.evalPt(u1, floorV, 1);
      const pR0 = ev.evalPt(u0, floorV, -1);
      const pR1 = ev.evalPt(u1, floorV, -1);
      if (Math.abs(pL0.x) < 0.30 || Math.abs(pL1.x) < 0.30) continue;
      b.addFlatQuad(
        pal.interior,
        { x: pR0.x * 0.92, y: pR0.y, z: pR0.z },
        { x: pR1.x * 0.92, y: pR1.y, z: pR1.z },
        { x: pL1.x * 0.92, y: pL1.y, z: pL1.z },
        { x: pL0.x * 0.92, y: pL0.y, z: pL0.z }
      );
      if (overheadBins && i % 2 === 0 && !inRaceTunnelCore(um, zones, 0.96) && isNearBreach(um)) {
        for (const side of [-1, 1] as const) {
          const ob0 = ev.evalPt(um, 0.80, side);
          const dz = Math.abs(pL1.z - pL0.z) * 1.95;
          if (Math.abs(ob0.x) > 0.75) {
            b.pushTransform([ob0.x * 0.76, ob0.y - 0.14, ob0.z], [0, 0, side * 0.35]);
            b.addBox('air_alu_panel', 0.42, 0.28, dz);
            b.popMatrix();
          }
        }
      }
    }
  }

  // Contour-anchored curled torn-aluminum petals
  if (petals && zones.length > 0) {
    const clipZones = zones.filter((z) => z.u >= uMin + 0.02 && z.u <= uMax - 0.02);
    if (clipZones.length > 0) {
      addCurledSteelPetals(b, ev.evalPt, clipZones, pal.skinA, pal.interior, pal.rim, severity * 0.88);
    }
  }

  // Rich ragged fracture crowns at split-fuselage ends (Refs 4 & 6!)
  if (fractureAtUMin) addFractureCrown(b, ev, uMin, -1, pal, 411);
  if (fractureAtUMax) addFractureCrown(b, ev, uMax, 1, pal, 422);

  return ev;
}

/** Dense Hollywood-grade jagged torn-fuselage end crown: protruding stringers, bent skin tongues, insulation & cables! */
export function addFractureCrown(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  uEdge: number,
  dirZ: 1 | -1,
  pal: AircraftPalette,
  seed: number
): void {
  const rng = createRng(seed);
  const st = ev.sampleStation(uEdge);
  if (st.rx < 0.35) return;
  const rAvg = (st.rx + st.ryTop) * 0.5;

  // 18 protruding twisted stringer ribs
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const side: 1 | -1 = Math.sin(a) >= 0 ? 1 : -1;
    const v = 0.5 - 0.5 * Math.cos(a);
    const p0 = ev.evalPt(uEdge, v, side);
    const n = ev.evalNormal(uEdge, v, side);
    const len = rAvg * lerp(0.28, 0.92, rng());
    const bend = (rng() - 0.42) * rAvg * 0.36;
    const p1 = v3(p0.x + n.x * bend * 0.4, p0.y + n.y * bend * 0.4 - len * 0.14, p0.z + dirZ * len * 0.55);
    const p2 = v3(p0.x + n.x * bend + (rng() - 0.5) * 0.25, p0.y + n.y * bend - len * 0.32, p0.z + dirZ * len);
    b.addTube(i % 3 === 0 ? pal.dull : pal.rib, [v3(p0.x, p0.y, p0.z), p1, p2], lerp(0.022, 0.044, rng()), 4, true, true);
  }

  // 12 torn bent outward-curled aluminum skin tongues + tan insulation wedges
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng() * 0.4;
    const side: 1 | -1 = Math.sin(a) >= 0 ? 1 : -1;
    const v0 = clamp(0.5 - 0.5 * Math.cos(a - 0.14), 0.04, 0.96);
    const v1 = clamp(0.5 - 0.5 * Math.cos(a + 0.14), 0.04, 0.96);
    const p0 = ev.evalPt(uEdge, v0, side);
    const p1 = ev.evalPt(uEdge, v1, side);
    const n = ev.evalNormal(uEdge, (v0 + v1) * 0.5, side);
    const len = rAvg * lerp(0.22, 0.68, rng());
    const curl = lerp(-0.18, 0.45, rng()) * rAvg;
    const mid = v3((p0.x + p1.x) * 0.5 + n.x * curl, (p0.y + p1.y) * 0.5 + n.y * curl, p0.z + dirZ * len);
    const mat: MaterialKey = i % 4 === 0 ? 'air_insulation' : i % 3 === 0 ? pal.scorch : pal.skinA;
    b.addFlatTri(mat, v3(p0.x, p0.y, p0.z), v3(p1.x, p1.y, p1.z), mid);
    b.addFlatTri(pal.interior, v3(p1.x, p1.y, p1.z), v3(p0.x, p0.y, p0.z), mid.clone().addScaledVector(n, -0.04));
  }

  // 8 drooping wiring harnesses & hydraulic hoses
  for (let i = 0; i < 8; i++) {
    const side: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const v = lerp(0.45, 0.92, rng());
    const p0 = ev.evalPt(uEdge, v, side);
    const p1 = v3(p0.x * lerp(0.5, 0.95, rng()), st.cy - st.ryBot * lerp(0.1, 0.75, rng()), p0.z + dirZ * lerp(0.15, 1.1, rng()));
    addDanglingCable(b, v3(p0.x * 0.92, p0.y, p0.z), p1, lerp(0.35, 0.95, rng()), lerp(0.018, 0.032, rng()), i % 3 === 0 ? 'air_alu_dull' : 'steel_cable');
  }
}

/* ============================================================================
 * 2. SCULPTED RECESSED MULTI-PANE COCKPIT GREENHOUSE + FULL FLIGHT DECK INTERIOR
 * ============================================================================ */

export interface CockpitPaneSpec {
  /** 4 corners (u, v) on starboard/port (side applied automatically): bottom-inner, bottom-outer, top-outer, top-inner. */
  bl: [number, number];
  br: [number, number];
  tr: [number, number];
  tl: [number, number];
  /** Optional broken/missing pane (shows dark cockpit directly inside!). */
  brokenPort?: boolean;
  brokenStbd?: boolean;
  /** Add articulated windshield wiper parked along lower sill. */
  wiper?: boolean;
}

/**
 * Builds a precision 3D deeply-recessed faceted cockpit windshield right over `cockpitHole`!
 * Features thick beveled aluminum pillars (zero floating boxes!), polished inner chrome trim,
 * 0.24 m deep dark window-well jambs, flat glossy slanted glazing (with optional shattered panes),
 * articulated black wipers, plus a complete flight-deck interior (glareshield, dash, pedestal,
 * twin contoured pilot seats, yokes, overhead panel, & rear bulkhead).
 */
/** Computes an exact 2D parametric quad-union fuselage cutout for arbitrary slanted V-chevron cockpit panes! */
export function cockpitHoleFromPanes(panes: readonly CockpitPaneSpec[]): CockpitHoleSpec {
  let u0 = 1;
  let u1 = 0;
  let v0 = 1;
  let v1 = 0;
  for (const pn of panes) {
    for (const [u, v] of [pn.bl, pn.br, pn.tr, pn.tl]) {
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
  }
  const quads = panes.map((pn) => {
    const pts: Array<[number, number]> = [
      [pn.bl[0], pn.bl[1] > 0.94 ? 1.02 : pn.bl[1]],
      [pn.br[0], pn.br[1]],
      [pn.tr[0], pn.tr[1]],
      [pn.tl[0], pn.tl[1] > 0.94 ? 1.02 : pn.tl[1]],
    ];
    // Ensure consistent CCW winding in (u, v) plane
    let area2 = 0;
    for (let i = 0; i < 4; i++) {
      const a = pts[i], c = pts[(i + 1) % 4];
      area2 += a[0] * c[1] - c[0] * a[1];
    }
    if (area2 < 0) pts.reverse();
    return pts;
  });
  // Slight pad (+0.004 in u,v edge distance) so every fuselage cell overlapping a pane is culled; perimeter apron seals the seam!
  const contains = (u: number, v: number): boolean => {
    for (const q of quads) {
      let inside = true;
      for (let i = 0; i < 4; i++) {
        const a = q[i], c = q[(i + 1) % 4];
        const eu = c[0] - a[0], ev = c[1] - a[1];
        const len = Math.hypot(eu, ev) || 1;
        const cross = ((u - a[0]) * ev - (v - a[1]) * eu) / len;
        if (cross > 0.004) {
          inside = false;
          break;
        }
      }
      if (inside) return true;
    }
    return false;
  };
  return { u0, u1, v0, v1: v1 > 0.94 ? 1.02 : v1, contains };
}

/** Generates a smooth C1-continuous rounded-corner 3D polygon from 4 quad corners using quadratic fillet arcs. */
function roundQuadCorners3D(
  pts: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
  cornerFrac = 0.22,
  arcSegs = 4
): THREE.Vector3[][] {
  const corners: THREE.Vector3[][] = [];
  for (let k = 0; k < 4; k++) {
    const prev = pts[(k + 3) % 4];
    const cur = pts[k];
    const next = pts[(k + 1) % 4];
    const dPrev = new THREE.Vector3().subVectors(prev, cur);
    const dNext = new THREE.Vector3().subVectors(next, cur);
    const lPrev = dPrev.length();
    const lNext = dNext.length();
    const rad = cornerFrac * Math.min(lPrev, lNext);
    const pIn = cur.clone().addScaledVector(dPrev, rad / Math.max(1e-5, lPrev));
    const pOut = cur.clone().addScaledVector(dNext, rad / Math.max(1e-5, lNext));
    const arc: THREE.Vector3[] = [];
    for (let s = 0; s <= arcSegs; s++) {
      const t = s / arcSegs;
      const it = 1 - t;
      arc.push(
        v3(
          it * it * pIn.x + 2 * it * t * cur.x + t * t * pOut.x,
          it * it * pIn.y + 2 * it * t * cur.y + t * t * pOut.y,
          it * it * pIn.z + 2 * it * t * cur.z + t * t * pOut.z
        )
      );
    }
    corners.push(arc);
  }
  return corners;
}

export function addSculptedCockpit(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  panes: readonly CockpitPaneSpec[],
  pal: AircraftPalette,
  opts: {
    depth?: number;
    collarWidth?: number;
    frameMat?: MaterialKey;
    glassMat?: MaterialKey;
    interiorU?: number;
    floorY?: number;
    eyebrows?: boolean;
    /** Fractional corner fillet radius for each pane's inner glass aperture (default 0.22). */
    cornerFrac?: number;
  } = {}
): void {
  const {
    depth = 0.22,
    collarWidth = 0.085,
    frameMat = pal.skinA,
    glassMat = pal.glass,
    interiorU = panes[0].bl[0] - 0.025,
    floorY = ev.sampleStation(panes[0].bl[0]).cy - ev.sampleStation(panes[0].bl[0]).ryBot * 0.25,
    eyebrows = false,
    cornerFrac = 0.22,
  } = opts;

  const toV3 = (u: number, v: number, side: 1 | -1, push: number): THREE.Vector3 => {
    const p = ev.evalPt(u, v, side);
    const n = ev.evalNormal(u, v, side);
    return v3(p.x + n.x * push, p.y + n.y * push, p.z + n.z * push);
  };

  const addTriOut = (mat: MaterialKey, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, refN: THREE.Vector3) => {
    const triN = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    if (triN.dot(refN) >= 0) b.addFlatTri(mat, a, c, d);
    else b.addFlatTri(mat, a, d, c);
  };
  const addQuadOut = (mat: MaterialKey, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3, refN: THREE.Vector3) => {
    const triN = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    if (triN.dot(refN) >= 0) b.addFlatQuad(mat, a, c, d, e);
    else b.addFlatQuad(mat, a, e, d, c);
  };

  for (const side of [-1, 1] as const) {
    let prevSillEnd: THREE.Vector3 | null = null;
    let prevBrowEnd: THREE.Vector3 | null = null;

    for (let pi = 0; pi < panes.length; pi++) {
      const pn = panes[pi];
      const o0 = toV3(pn.bl[0], pn.bl[1], side, 0.032);
      const o1 = toV3(pn.br[0], pn.br[1], side, 0.032);
      const o2 = toV3(pn.tr[0], pn.tr[1], side, 0.032);
      const o3 = toV3(pn.tl[0], pn.tl[1], side, 0.032);
      const outerCorners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [o0, o1, o2, o3];

      const center = o0.clone().add(o1).add(o2).add(o3).multiplyScalar(0.25);
      // Slim machined structural pillar inset so panes stay wide, bold & crisp
      const insetFrac = 0.088;
      const shrink = (pt: THREE.Vector3, frac: number) => pt.clone().lerp(center, frac);
      const f0 = shrink(o0, insetFrac);
      const f1 = shrink(o1, insetFrac);
      const f2 = shrink(o2, insetFrac);
      const f3 = shrink(o3, insetFrac);

      const avgN = new THREE.Vector3()
        .add(ev.evalNormal(pn.bl[0], pn.bl[1], side))
        .add(ev.evalNormal(pn.br[0], pn.br[1], side))
        .add(ev.evalNormal(pn.tr[0], pn.tr[1], side))
        .add(ev.evalNormal(pn.tl[0], pn.tl[1], side))
        .normalize();

      // Smooth 20-point rounded-corner inner glass aperture (real pressurized cockpit fillet corners!)
      const arcSegs = 4;
      const roundedCorners = roundQuadCorners3D([f0, f1, f2, f3], cornerFrac, arcSegs);
      const rLoop: THREE.Vector3[] = [];
      for (const arc of roundedCorners) rLoop.push(...arc);
      const effDepth = Math.min(depth, 0.13);
      const gLoop = rLoop.map((pt) => pt.clone().addScaledVector(avgN, -effDepth));
      const gCenter = center.clone().addScaledVector(avgN, -effDepth);

      // Machined painted surround gussets fanning seamlessly from sharp shared outer pillar nodes to smooth rounded glass corners!
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        const ok = outerCorners[k];
        const okn = outerCorners[kn];
        const arc = roundedCorners[k];
        const nextArc = roundedCorners[kn];
        for (let s = 0; s < arcSegs; s++) {
          addTriOut(frameMat, ok, arc[s], arc[s + 1], avgN);
        }
        addQuadOut(frameMat, ok, okn, nextArc[0], arc[arcSegs], avgN);
        // Smooth rounded structural pillar spine beam along shared outer boundary
        b.addTube(frameMat, [ok, okn], Math.max(0.022, collarWidth * 0.34), 6, false, false);
      }

      // Smooth 20-segment deeply recessed beveled jamb walls + continuous rubber gasket + chrome retainer bead!
      const nR = rLoop.length;
      for (let m = 0; m < nR; m++) {
        const mn = (m + 1) % nR;
        const edgeMid = rLoop[m].clone().add(rLoop[mn]).multiplyScalar(0.5);
        const inward = center.clone().sub(edgeMid).normalize();
        const isSill = m < arcSegs + 1 || m >= nR - 1;
        addQuadOut(isSill ? 'air_cockpit_dash' : 'air_alu_dark', rLoop[m], rLoop[mn], gLoop[mn], gLoop[m], inward);
      }
      const closedRim = [...rLoop, rLoop[0].clone()];
      const closedSeal = closedRim.map((pt) => pt.clone().addScaledVector(avgN, -0.012));
      b.addTube(pal.polished, closedRim, Math.max(0.010, collarWidth * 0.13), 5, false, false);
      b.addTube('air_rubber_seal', closedSeal, Math.max(0.011, collarWidth * 0.14), 4, false, false);

      // Miter-sealed continuous outer perimeter apron skirt (ZERO V-notch gaps between slanted panes!)
      const padEdge = (
        uvA: [number, number],
        uvB: [number, number],
        ptA: THREE.Vector3,
        ptB: THREE.Vector3,
        dist: number
      ): [THREE.Vector3, THREE.Vector3] => {
        const cu = (pn.bl[0] + pn.br[0] + pn.tr[0] + pn.tl[0]) * 0.25;
        const cv = (pn.bl[1] + pn.br[1] + pn.tr[1] + pn.tl[1]) * 0.25;
        const eu = uvB[0] - uvA[0];
        const evp = uvB[1] - uvA[1];
        const len = Math.hypot(eu, evp) || 1;
        let nu = evp / len;
        let nv = -eu / len;
        const mu = (uvA[0] + uvB[0]) * 0.5;
        const mv = (uvA[1] + uvB[1]) * 0.5;
        if (nu * (mu - cu) + nv * (mv - cv) < 0) {
          nu = -nu;
          nv = -nv;
        }
        const du = nu * dist * 0.64;
        const dv = nv * dist;
        const qA = toV3(clamp(uvA[0] + du, 0.02, 0.996), uvA[1] > 0.95 ? 1.0 : clamp(uvA[1] + dv, 0.02, 1.0), side, 0.012);
        const qB = toV3(clamp(uvB[0] + du, 0.02, 0.996), uvB[1] > 0.95 ? 1.0 : clamp(uvB[1] + dv, 0.02, 1.0), side, 0.012);
        addQuadOut(frameMat, qA, qB, ptB, ptA, avgN);
        return [qA, qB];
      };
      const [sillA, sillB] = padEdge(pn.bl, pn.br, o0, o1, 0.048);
      const [browA, browB] = padEdge(pn.tl, pn.tr, o3, o2, 0.050);
      if (prevSillEnd) addTriOut(frameMat, prevSillEnd, sillA, o0, avgN);
      if (prevBrowEnd) addTriOut(frameMat, prevBrowEnd, browA, o3, avgN);
      prevSillEnd = sillB;
      prevBrowEnd = browB;
      if (pi === panes.length - 1) {
        const [rearA, rearB] = padEdge(pn.br, pn.tr, o1, o2, 0.044);
        addTriOut(frameMat, sillB, rearA, o1, avgN);
        addTriOut(frameMat, rearB, browB, o2, avgN);
      }

      // Glossy slanted deeply-recessed rounded dark glass pane (20-tri smooth fan; jagged corner shard if shattered!)
      const isBroken = side > 0 ? pn.brokenPort : pn.brokenStbd;
      const paneMat = isBroken ? 'interior_void' : glassMat;
      for (let m = 0; m < nR; m++) {
        addTriOut(paneMat, gCenter, gLoop[m], gLoop[(m + 1) % nR], avgN);
      }
      if (isBroken) {
        const s0 = gLoop[2].clone().addScaledVector(avgN, 0.008);
        const s1 = gLoop[2].clone().lerp(gLoop[7], 0.58).addScaledVector(avgN, 0.008);
        const s2 = gLoop[2].clone().lerp(gLoop[nR - 3], 0.56).addScaledVector(avgN, 0.008);
        addTriOut(glassMat, s0, s1, s2, avgN);
      }

      // Articulated black windshield wiper arm & blade resting flush along lower rounded glass sill
      if (pn.wiper) {
        const pivot = f0.clone().lerp(f1, 0.16).addScaledVector(avgN, -effDepth * 0.30);
        const elbow = f0.clone().lerp(f1, 0.60).addScaledVector(f3.clone().sub(f0), 0.15).addScaledVector(avgN, -effDepth * 0.60);
        const blade = f0.clone().lerp(f1, 0.88).addScaledVector(f3.clone().sub(f0), 0.21).addScaledVector(avgN, -effDepth * 0.66);
        b.addCylinder('air_gunmetal', 0.022, 0.026, 0.04, 6, pivot.x, pivot.y, pivot.z);
        b.addTube('air_gunmetal', [pivot, elbow, blade], 0.014, 5, true, true);
      }

      // Optional iconic 737/ATR smoothly-rounded pill-shaped eyebrow window hugging the upper brow (Ref 3!)
      if (eyebrows && pi === 1) {
        const eb0 = toV3(lerp(pn.tl[0], pn.tr[0], 0.14) - 0.004, clamp(lerp(pn.tl[1], pn.tr[1], 0.14) + 0.028, 0, 0.95), side, 0.026);
        const eb1 = toV3(lerp(pn.tl[0], pn.tr[0], 0.86) - 0.004, clamp(lerp(pn.tl[1], pn.tr[1], 0.86) + 0.028, 0, 0.95), side, 0.026);
        const eb2 = toV3(lerp(pn.tl[0], pn.tr[0], 0.82) - 0.010, clamp(lerp(pn.tl[1], pn.tr[1], 0.82) + 0.068, 0, 0.96), side, 0.026);
        const eb3 = toV3(lerp(pn.tl[0], pn.tr[0], 0.18) - 0.010, clamp(lerp(pn.tl[1], pn.tr[1], 0.18) + 0.068, 0, 0.96), side, 0.026);
        const ebArcs = roundQuadCorners3D([eb0, eb1, eb2, eb3], 0.36, 4);
        const ebLoop: THREE.Vector3[] = [];
        for (const arc of ebArcs) ebLoop.push(...arc);
        const ebCenter = eb0.clone().add(eb1).add(eb2).add(eb3).multiplyScalar(0.25);
        const ebInner = ebLoop.map((pt) => pt.clone().lerp(ebCenter, 0.14).addScaledVector(avgN, -0.018));
        const ebIC = ebCenter.clone().addScaledVector(avgN, -0.018);
        for (let m = 0; m < ebLoop.length; m++) {
          const mn = (m + 1) % ebLoop.length;
          addQuadOut('air_rubber_seal', ebLoop[m], ebLoop[mn], ebInner[mn], ebInner[m], avgN);
          addTriOut(glassMat, ebIC, ebInner[m], ebInner[mn], avgN);
        }
        b.addTube(pal.polished, [...ebLoop, ebLoop[0].clone()], 0.012, 5, false, false);
      }
    }
  }

  // Strictly-contained interior flight deck (clamped tightly INSIDE the fuselage crown so ZERO box ever pokes out!)
  const st = ev.sampleStation(interiorU);
  const w = Math.max(0.55, st.rx * 0.56);
  const z = st.z;
  const maxCeil = st.cy + st.ryTop * 0.52;
  const baseFloor = Math.min(floorY, maxCeil - 0.58);
  const deckH = Math.max(0.32, maxCeil - baseFloor - 0.12);
  // Dark anti-glare shield & main instrument dashboard (tucked strictly inside nose!)
  b.addBox('air_cockpit_dash', w * 1.45, Math.min(0.36, deckH * 0.52), 0.42, 0, baseFloor + 0.24, z + 0.28);
  // Thin rear cockpit bulkhead wall blocking cabin daylight through the windshield
  b.addBox('interior_void', w * 1.55, deckH, 0.12, 0, baseFloor + deckH * 0.5, z - 0.48);
  // Center throttle pedestal & twin pilot seats (clamped strictly under maxCeil!)
  b.addBox('air_cockpit_dash', w * 0.32, Math.min(0.32, deckH * 0.45), 0.56, 0, baseFloor + 0.18, z + 0.12);
  for (const s of [-1, 1]) {
    const sx = s * w * 0.38;
    b.addBox('air_alu_dark', 0.32, 0.10, 0.34, sx, baseFloor + 0.12, z - 0.08);
    b.pushTransform([sx, Math.min(maxCeil - 0.22, baseFloor + 0.36), z - 0.24], [-0.14, 0, 0]);
    b.addBox('air_alu_dark', 0.32, Math.min(0.42, deckH * 0.65), 0.09);
    b.popMatrix();
  }
}

/* ============================================================================
 * 3. WINGS, TAILFINS (FIXED WINDING!), KARMAN FAIRINGS & CONTROL SURFACES
 * ============================================================================ */

function nacaAirfoilRing(chord: number, thicknessFrac: number, camber: number, segs = 22): Array<[number, number]> {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < segs; i++) {
    const beta = (i / segs) * Math.PI * 2;
    const t = 0.5 * (1 + Math.cos(beta));
    const yt =
      5 *
      thicknessFrac *
      (0.2969 * Math.sqrt(Math.max(0, t)) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1015 * t * t * t * t);
    const yc = camber * 4 * t * (1 - t);
    const upper = Math.sin(beta) >= 0;
    const y = (yc + (upper ? yt : -yt)) * chord;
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
  sweepZ: number;
  dihedralY: number;
  thickness?: number;
  camber?: number;
  skinMat: MaterialKey;
  ribMat: MaterialKey;
  /** Optional contrasting leading-edge polished aluminum slat or black rubber de-icer boot. */
  leadingEdgeMat?: MaterialKey | null;
  /** Fraction 0..1 where wing snaps off exposing heavy internal spars, ribs & curled skin. */
  snapFrac?: number;
  droopY?: number;
  wingletH?: number;
  /** Smooth rounded aerodynamic Hoerner/elliptical wingtip when intact (default true). */
  roundedTip?: boolean;
  /** Number of teardrop underwing flap-track canoe fairings (0..5). */
  flapTracks?: number;
  flapDeflect?: boolean;
  /** WW1 scalloped linen fabric-over-ribs ridges across span. */
  scallopRibs?: number;
  exposedRibs?: boolean;
  /** Add subtle dark flap/aileron seam lines & nav strobe pod. */
  detailLines?: boolean;
  /** Optional airfoil segment count (default 20). */
  airfoilSegs?: number;
}

export function addAirfoilWing(b: MeshBatcher, w: WingSpec): void {
  const {
    side,
    root,
    span,
    rootChord,
    tipChord,
    sweepZ,
    dihedralY,
    thickness = 0.13,
    camber = 0.025,
    skinMat,
    ribMat,
    leadingEdgeMat = null,
    snapFrac = 1.0,
    droopY = 0,
    wingletH = 0,
    roundedTip = true,
    flapTracks = 0,
    flapDeflect = false,
    scallopRibs = 0,
    exposedRibs = false,
    detailLines = true,
    airfoilSegs = 20,
  } = w;

  const endF = clamp(snapFrac, 0.14, 1.0);
  const stations = Math.max(6, Math.round((scallopRibs > 0 ? scallopRibs * 2 : 10) * endF));
  const rings: Vec3[][] = [];
  const evalAt = (f: number) => ({
    x: root.x + side * span * f,
    y: root.y + dihedralY * f + droopY * f * f,
    z: root.z + sweepZ * f,
    c: lerp(rootChord, tipChord, f),
    th: thickness * lerp(1.0, 0.68, f),
  });

  for (let i = 0; i <= stations; i++) {
    const f = (i / stations) * endF;
    const st = evalAt(f);
    // Optional WW1 subtle fabric-over-rib scallop ridges!
    const ribBoost = scallopRibs > 0 ? 1 + 0.065 * Math.pow(Math.abs(Math.sin(f * scallopRibs * Math.PI)), 0.45) : 1;
    const prof = nacaAirfoilRing(st.c, st.th * ribBoost, camber, airfoilSegs);
    const pts: Vec3[] = [];
    for (let k = 0; k < prof.length; k++) {
      const idx = side > 0 ? k : prof.length - 1 - k;
      const [pz, py] = prof[idx];
      pts.push({ x: st.x, y: st.y + py, z: st.z + pz });
    }
    rings.push(pts);
  }
  b.addLoftRings(skinMat, rings, true, true, true, endF >= 0.99 && !roundedTip && wingletH <= 0.05, ribMat, skinMat);

  // Smooth contrasting leading-edge polished aluminum slat or black rubber de-icer boot!
  if (leadingEdgeMat && endF > 0.25) {
    const leGrid: Vec3[][] = [];
    const leU = 8;
    const leV = 8;
    for (let i = 0; i <= leU; i++) {
      const f = lerp(0.06, Math.min(endF - 0.02, 0.96), i / leU);
      const st = evalAt(f);
      const row: Vec3[] = [];
      for (let j = 0; j <= leV; j++) {
        const ang = lerp(-Math.PI * 0.42, Math.PI * 0.42, j / leV);
        const t = 0.08 * (1 - Math.cos(ang)); // 0 at LE -> 0.08 aft
        const yt = 5 * st.th * (0.2969 * Math.sqrt(Math.max(1e-5, t)) - 0.126 * t) * st.c + 0.012;
        const y = st.y + Math.sin(ang) * yt * 1.15;
        const z = st.z + (0.25 - t) * st.c + 0.018;
        row.push({ x: st.x, y, z });
      }
      leGrid.push(row);
    }
    for (let i = 0; i < leU; i++) {
      for (let j = 0; j < leV; j++) {
        const a = leGrid[i][j], c = leGrid[i + 1][j], d = leGrid[i + 1][j + 1], e = leGrid[i][j + 1];
        if (side > 0) b.addFlatQuad(leadingEdgeMat, a, c, d, e);
        else b.addFlatQuad(leadingEdgeMat, a, e, d, c);
      }
    }
  }

  // Smooth rounded Hoerner/elliptical wingtip cap (no chopped-off flat plank!)
  if (endF >= 0.99 && roundedTip && wingletH <= 0.05) {
    const tip = evalAt(1.0);
    const tipLen = Math.min(tip.c * 0.34, span * 0.06);
    const tipRings: Vec3[][] = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const scale = Math.max(0.05, Math.sqrt(Math.max(0, 1 - t * t)));
      const prof = nacaAirfoilRing(tip.c * lerp(1, 0.38, t * t), tip.th * 0.9 * scale, camber * scale, airfoilSegs);
      const pts: Vec3[] = [];
      for (let k = 0; k < prof.length; k++) {
        const idx = side > 0 ? k : prof.length - 1 - k;
        const [pz, py] = prof[idx];
        pts.push({ x: tip.x + side * tipLen * t, y: tip.y + py, z: tip.z + pz - tip.c * 0.14 * t * t });
      }
      tipRings.push(pts);
    }
    b.addLoftRings(skinMat, tipRings, true, true, false, true, skinMat, skinMat);
    // Tiny glossy wingtip navigation light lens
    if (detailLines) {
      b.addSphere(side > 0 ? 'air_beacon_red' : 'air_light_lens', Math.max(0.025, tip.c * tip.th * 0.28), 6, 5, tip.x + side * tipLen * 0.92, tip.y, tip.z + tip.c * 0.06);
    }
  } else if (endF >= 0.99 && wingletH > 0.05) {
    // Sleek blended upturned sharklet/winglet (fixed outward winding for both port & starboard!)
    const tip = evalAt(1.0);
    const wlRings: Vec3[][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const ang = t * Math.PI * 0.44;
      const c = lerp(tip.c * 0.96, tip.c * 0.30, t);
      const wx = tip.x + side * wingletH * (0.28 * Math.sin(ang) + 0.14 * t);
      const wy = tip.y + wingletH * (1 - Math.cos(ang)) * 1.15;
      const wz = tip.z - tip.c * 0.56 * t;
      const prof = nacaAirfoilRing(c, 0.085 * lerp(1, 0.65, t), 0.0, 14);
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      const pts: Vec3[] = [];
      for (let k = 0; k < prof.length; k++) {
        const idx = side > 0 ? k : prof.length - 1 - k;
        const [pz, py] = prof[idx];
        pts.push({ x: wx - side * py * sn, y: wy + py * cs, z: wz + pz });
      }
      wlRings.push(pts);
    }
    b.addLoftRings(skinMat, wlRings, true, true, false, true, skinMat, skinMat);
  }

  // Heavy realistic snapped wing-box wreckage (I-beam spars, dense ribs, curled skin tongues!)
  if (endF < 0.98) {
    const sparEnd = Math.min(1.0, endF + (exposedRibs ? 0.13 : 0.10));
    for (const sparChordFrac of [0.08, -0.18, -0.42]) {
      const p0 = evalAt(Math.max(0.05, endF - 0.05));
      const p1 = evalAt(sparEnd + (sparChordFrac < -0.3 ? -0.03 : 0));
      b.addTube(
        ribMat,
        [
          v3(p0.x, p0.y, p0.z + p0.c * sparChordFrac),
          v3(p1.x, p1.y - 0.12 * (1 - Math.abs(sparChordFrac)), p1.z + p1.c * sparChordFrac + 0.04),
        ],
        Math.max(0.024, p0.c * p0.th * (sparChordFrac === 0.08 ? 0.24 : 0.17)),
        5,
        true,
        true
      );
    }
    const nRibs = exposedRibs ? 5 : 4;
    for (let r = 0; r < nRibs; r++) {
      const f = lerp(endF - 0.008, sparEnd - 0.015, r / Math.max(1, nRibs - 1));
      const st = evalAt(f);
      const prof = nacaAirfoilRing(st.c * 0.96, st.th * 0.88, camber, 12);
      const drop = (f - endF) * 0.85;
      const loop = prof.map(([pz, py]) => v3(st.x, st.y + py - drop, st.z + pz));
      loop.push(loop[0].clone());
      b.addTube(ribMat, loop, Math.max(0.022, st.c * 0.014), 4, false, false);
    }
    // Curled torn aluminum upper/lower skin tongues scaled proportionally to airfoil chord!
    const cut = evalAt(endF);
    const curlH = Math.min(0.22, cut.c * cut.th * 0.95);
    for (let t = 0; t < 4; t++) {
      const cf = lerp(0.18, -0.58, t / 3);
      const up = t % 2 === 0 ? 1 : -1;
      const p0 = v3(cut.x, cut.y + up * cut.c * cut.th * 0.42, cut.z + cut.c * cf);
      const p1 = v3(cut.x, cut.y + up * cut.c * cut.th * 0.42, cut.z + cut.c * (cf - 0.14));
      const tipP = v3(cut.x + side * cut.c * lerp(0.12, 0.24, (t % 3) / 2), p0.y + up * curlH, p0.z - 0.04);
      b.addFlatTri(t === 1 ? 'air_alu_dull' : skinMat, p0, p1, tipP);
      b.addFlatTri('air_alu_dark', p1, p0, tipP.clone().add(v3(0, -up * 0.02, 0)));
    }
  }

  // Aerodynamic teardrop underwing flap-track canoe fairings (signature jetliner/cargo detail!)
  if (flapTracks > 0 && endF > 0.28) {
    for (let i = 0; i < flapTracks; i++) {
      const f = lerp(0.18, Math.min(endF - 0.08, 0.72), flapTracks === 1 ? 0.5 : i / (flapTracks - 1));
      const st = evalAt(f);
      const len = st.c * 0.52;
      const r = Math.max(0.075, st.c * 0.044);
      b.pushTransform([st.x, st.y - st.c * st.th * 0.52 - r * 0.45, st.z - st.c * 0.56], [Math.PI * 0.5, 0, 0]);
      b.addLathe(
        skinMat,
        [
          [0.01, -len * 0.55],
          [r * 0.58, -len * 0.25],
          [r, len * 0.12],
          [r * 0.88, len * 0.36],
          [0.01, len * 0.50],
        ],
        8,
        false,
        false
      );
      b.popMatrix();
    }
  }

  // Deflected Fowler slotted flap + dark hinge-seam line
  if (flapDeflect && endF > 0.32) {
    const f0 = 0.14;
    const f1 = Math.min(endF - 0.06, 0.60);
    const a = evalAt(f0);
    const c = evalAt(f1);
    const mid = v3((a.x + c.x) * 0.5, (a.y + c.y) * 0.5 - 0.14, (a.z + c.z) * 0.5 - lerp(a.c, c.c, 0.5) * 0.72);
    const len = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
    const yaw = Math.atan2(c.z - a.z, Math.abs(c.x - a.x)) * -side;
    b.pushTransform([mid.x, mid.y, mid.z], [0.28, yaw, side * Math.atan2(dihedralY, span)]);
    b.addBox(skinMat, len, Math.max(0.055, a.c * 0.026), a.c * 0.22);
    b.popMatrix();
  }
  if (detailLines && endF > 0.35) {
    // Crisp dark spoiler/aileron panel hinge seam on upper wing surface
    const a = evalAt(0.14);
    const c = evalAt(Math.min(endF - 0.04, 0.90));
    b.addTube(
      'air_alu_seam',
      [
        v3(a.x, a.y + a.c * a.th * 0.44, a.z - a.c * 0.44),
        v3(c.x, c.y + c.c * c.th * 0.44, c.z - c.c * 0.44),
      ],
      Math.max(0.009, a.c * 0.004),
      4,
      false,
      false
    );
  }
}

/**
 * Smooth symmetric NACA-0010 vertical tailfin or canted stabilizer — FIXED OUTWARD WINDING!
 * Includes optional curved dorsal root fillet, rounded tip cap, T-tail bullet fairing,
 * rudder seam line, top red beacon, & snapped skeletal tip.
 */
export function addTailFin(
  b: MeshBatcher,
  root: THREE.Vector3,
  height: number,
  rootChord: number,
  tipChord: number,
  sweepZ: number,
  skinMat: MaterialKey,
  ribMat: MaterialKey,
  opts: {
    cantRad?: number;
    snapFrac?: number;
    dorsalFillet?: boolean;
    roundedTip?: boolean;
    bulletFairing?: boolean;
    beacon?: boolean;
    leadingEdgeMat?: MaterialKey | null;
  } = {}
): void {
  const {
    cantRad = 0,
    snapFrac = 1.0,
    dorsalFillet = true,
    roundedTip = true,
    bulletFairing = false,
    beacon = false,
    leadingEdgeMat = null,
  } = opts;
  const endF = clamp(snapFrac, 0.25, 1.0);
  const rings: Vec3[][] = [];
  const cs = Math.cos(cantRad);
  const sn = Math.sin(cantRad);
  const segs = 18;

  for (let i = 0; i <= 7; i++) {
    const f = (i / 7) * endF;
    // Optional classic dorsal root strake fillet sweeping smoothly forward into fuselage spine!
    const filletExt = dorsalFillet && f < 0.34 ? Math.pow(1 - f / 0.34, 2.1) * rootChord * 0.62 : 0;
    const c = lerp(rootChord, tipChord, f) + filletExt;
    const ry = height * f;
    const rz = sweepZ * f + filletExt * 0.68;
    const prof = nacaAirfoilRing(c, 0.095 * lerp(1.0, 0.72, f), 0.0, segs);
    // Reverse profile order so ds x dr (+Z x +Y reversed) points strictly OUTWARD!
    const pts: Vec3[] = [];
    for (let k = prof.length - 1; k >= 0; k--) {
      const [pz, py] = prof[k];
      pts.push({
        x: root.x + py * cs + ry * sn,
        y: root.y - py * sn + ry * cs,
        z: root.z + rz + pz,
      });
    }
    rings.push(pts);
  }
  b.addLoftRings(skinMat, rings, true, true, true, endF >= 0.99 && !roundedTip, ribMat, skinMat);

  if (endF >= 0.99 && roundedTip) {
    const capH = Math.min(tipChord * 0.24, height * 0.06);
    const tipRings: Vec3[][] = [];
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const sc = Math.max(0.06, Math.sqrt(Math.max(0, 1 - t * t)));
      const c = tipChord * lerp(1, 0.35, t * t);
      const ry = height + capH * t;
      const rz = sweepZ - tipChord * 0.16 * t * t;
      const prof = nacaAirfoilRing(c, 0.068 * sc, 0.0, segs);
      const pts: Vec3[] = [];
      for (let k = prof.length - 1; k >= 0; k--) {
        const [pz, py] = prof[k];
        pts.push({ x: root.x + py * cs + ry * sn, y: root.y - py * sn + ry * cs, z: root.z + rz + pz });
      }
      tipRings.push(pts);
    }
    b.addLoftRings(skinMat, tipRings, true, true, false, true, skinMat, skinMat);
  }

  // Sleek leading-edge accent strip + rudder hinge seam
  if (leadingEdgeMat) {
    const f0 = dorsalFillet ? 0.22 : 0.04;
    const c0 = lerp(rootChord, tipChord, f0);
    const c1 = lerp(rootChord, tipChord, endF);
    const p0 = v3(root.x + height * f0 * sn, root.y + height * f0 * cs, root.z + sweepZ * f0 + c0 * 0.235);
    const p1 = v3(root.x + height * endF * sn, root.y + height * endF * cs, root.z + sweepZ * endF + c1 * 0.235);
    b.addTube(leadingEdgeMat, [p0, p1], Math.max(0.024, rootChord * 0.015), 5, true, true);
  }
  for (const s of [-1, 1] as const) {
    const r0 = v3(root.x + s * rootChord * 0.036 * cs, root.y + height * 0.12 * cs, root.z + sweepZ * 0.12 - rootChord * 0.42);
    const r1 = v3(root.x + s * tipChord * 0.028 * cs + height * endF * 0.94 * sn, root.y + height * endF * 0.94 * cs, root.z + sweepZ * endF * 0.94 - lerp(rootChord, tipChord, endF * 0.94) * 0.42);
    b.addTube('air_alu_seam', [r0, r1], Math.max(0.010, rootChord * 0.004), 4, false, false);
  }

  // T-tail aerodynamic torpedo bullet fairing at stabilizer junction (ATR-72 / A400M / C-17!)
  if (bulletFairing && endF >= 0.98) {
    const br = Math.max(0.24, tipChord * 0.19);
    const bl = tipChord * 1.48;
    b.pushTransform([root.x + height * sn, root.y + height * cs, root.z + sweepZ - tipChord * 0.18], [Math.PI * 0.5, 0, 0]);
    b.addLathe(
      skinMat,
      [
        [0.02, -bl * 0.52],
        [br * 0.72, -bl * 0.22],
        [br, bl * 0.10],
        [br * 0.84, bl * 0.38],
        [0.02, bl * 0.54],
      ],
      12,
      false,
      false
    );
    b.popMatrix();
  }

  if (beacon && endF >= 0.98) {
    b.addSphere('air_beacon_red', Math.max(0.06, tipChord * 0.055), 8, 6, root.x + height * sn, root.y + height * cs + (bulletFairing ? tipChord * 0.20 : tipChord * 0.10), root.z + sweepZ - tipChord * 0.12);
  }

  if (endF < 0.98) {
    const f0 = endF - 0.06;
    const f1 = Math.min(1.0, endF + 0.16);
    for (const sc of [0.06, -0.34]) {
      const c0 = lerp(rootChord, tipChord, f0);
      const c1 = lerp(rootChord, tipChord, f1);
      b.addTube(
        ribMat,
        [
          v3(root.x + height * f0 * sn, root.y + height * f0 * cs, root.z + sweepZ * f0 + c0 * sc),
          v3(root.x + height * f1 * sn + 0.12, root.y + height * f1 * cs, root.z + sweepZ * f1 + c1 * sc),
        ],
        Math.max(0.025, rootChord * 0.018),
        5,
        true,
        true
      );
    }
  }
}

/** Smoothly lofted bulging teardrop Karman wing-to-body belly/dorsal saddle fairing! */
export function addKarmanFairing(
  b: MeshBatcher,
  center: THREE.Vector3,
  halfW: number,
  height: number,
  length: number,
  mat: MaterialKey
): void {
  const rings: Vec3[][] = [];
  const segs = 18;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const z = center.z + lerp(-length * 0.5, length * 0.5, t);
    const bulge = Math.pow(Math.sin(t * Math.PI), 0.52);
    const rx = Math.max(0.04, halfW * bulge);
    const ry = Math.max(0.03, height * 0.5 * bulge);
    const pts: Vec3[] = [];
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const sx = Math.cos(a);
      const sy = Math.sin(a);
      pts.push({
        x: center.x + Math.sign(sx) * Math.pow(Math.abs(sx), 0.72) * rx,
        y: center.y + Math.sign(sy) * Math.pow(Math.abs(sy), 0.78) * ry,
        z,
      });
    }
    rings.push(pts);
  }
  b.addLoftRings(mat, rings, true, true, true, true, mat, mat);
}

/* ============================================================================
 * 4. PROPELLERS (LOFTED TWISTED NACA PADDLE/SCIMITAR), RADIALS & TURBOFANS
 * ============================================================================ */

export type PropellerBladeStyle = 'paddle' | 'scimitar' | 'hydromatic' | 'cuffed' | 'ww1';

/** Reference-accurate twisted multi-blade propeller facing +Z (hub at `hubPos`, blades radially in XY).
 *  Supports 5 distinct era planforms: Hamilton Standard hydromatic (C-47), rubber-cuffed paddle (P-51D),
 *  broad clipped-square turboprop paddle (ATR-72), swept 8-blade scimitar with nickel LE erosion strip (A400M),
 *  and asymmetric laminated mahogany WW1 blade with copper sheathing (Sopwith Camel / Gotha G.IV).
 */
export function addPropeller(
  b: MeshBatcher,
  hubPos: THREE.Vector3,
  radius: number,
  blades: number,
  bladeMat: MaterialKey,
  spinnerMat: MaterialKey,
  tipMat: MaterialKey,
  opts: {
    spinnerLen?: number;
    spinnerR?: number;
    bentSeed?: number;
    yawOffset?: number;
    scimitar?: boolean;
    /** WW1 exposed 8-bolt steel propeller hub boss instead of spinner cone. */
    exposedHub?: boolean;
    /** Wide paddle-chord ratio (defaults per bladeStyle). */
    chordMul?: number;
    /** Exact historical blade planform & hub silhouette. */
    bladeStyle?: PropellerBladeStyle;
    /** Rubber root cuff / de-icer boot material. */
    cuffMat?: MaterialKey;
    /** Optional inner tip warning stripe material (e.g. 'air_white' on ATR-72). */
    stripeMat?: MaterialKey;
    /** Maximum number of lower blades gently curled aft from belly strike (default 1 when bentSeed > 0). */
    maxBent?: number;
  } = {}
): void {
  const {
    spinnerLen = radius * 0.34,
    spinnerR = radius * 0.17,
    bentSeed = 0,
    yawOffset = 0.32,
    scimitar = false,
    exposedHub = false,
    chordMul: chordOverride,
    bladeStyle = exposedHub ? 'ww1' : scimitar ? 'scimitar' : 'paddle',
    cuffMat = 'air_deice_black',
    stripeMat,
    maxBent = bentSeed > 0 ? 1 : 0,
  } = opts;

  const isWood = bladeStyle === 'ww1';
  const isHydromatic = bladeStyle === 'hydromatic';
  const isScimitar = bladeStyle === 'scimitar';
  const isCuffed = bladeStyle === 'cuffed';
  const defaultChord = isScimitar ? 0.215 : isCuffed ? 0.195 : isHydromatic ? 0.184 : isWood ? 0.188 : 0.196;
  const chordMul = chordOverride ?? defaultChord;
  const sm = (e0: number, e1: number, x: number) => {
    const k = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
    return k * k * (3 - 2 * k);
  };

  const rng = createRng(bentSeed + 911);
  b.pushTransform([hubPos.x, hubPos.y, hubPos.z], [0, 0, yawOffset]);

  // --- 1. Era-accurate hub / spinner assembly ---
  if (isWood) {
    // Classic WW1 carved laminated mahogany hub boss + 8-bolt polished steel front flange plate + center locknut
    b.pushTransform([0, 0, -0.02], [Math.PI * 0.5, 0, 0]);
    b.addCylinder(bladeMat, spinnerR * 0.96, spinnerR * 1.06, Math.max(0.14, spinnerLen * 0.42), 16);
    b.addCylinder('air_alu_polished', spinnerR * 0.86, spinnerR * 0.88, 0.055, 16, 0, Math.max(0.08, spinnerLen * 0.24), 0);
    b.addCylinder('air_gunmetal', spinnerR * 0.34, spinnerR * 0.40, 0.10, 6, 0, Math.max(0.11, spinnerLen * 0.30), 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      b.addCylinder('air_gunmetal', spinnerR * 0.075, spinnerR * 0.075, 0.075, 6, Math.cos(a) * spinnerR * 0.64, Math.max(0.09, spinnerLen * 0.25), Math.sin(a) * spinnerR * 0.64);
    }
    b.popMatrix();
  } else if (isHydromatic) {
    // Authentic C-47/DC-3 Hamilton Standard Hydromatic exposed 3-way spider barrel + domed pitch-control nose cap!
    b.pushTransform([0, 0, -spinnerLen * 0.16], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_gunmetal', spinnerR * 0.84, spinnerR * 0.92, spinnerLen * 0.72, 18);
    b.addCylinder('air_alu_bare', spinnerR * 0.96, spinnerR * 0.96, spinnerLen * 0.12, 18, 0, -spinnerLen * 0.28, 0);
    const domeR = spinnerR * 0.58;
    const domeLen = spinnerLen * 1.08;
    const dProf: Array<[number, number]> = [[domeR * 1.08, spinnerLen * 0.14]];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const r = domeR * Math.pow(Math.max(0.002, Math.cos(t * Math.PI * 0.495)), 0.70);
      dProf.push([r, spinnerLen * 0.18 + t * domeLen]);
    }
    b.addLathe('air_alu_polished', dProf, 20, true, false);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      b.addCylinder('air_gunmetal', spinnerR * 0.05, spinnerR * 0.05, 0.05, 6, Math.cos(a) * spinnerR * 0.66, spinnerLen * 0.16, Math.sin(a) * spinnerR * 0.66);
    }
    b.popMatrix();
  } else {
    // Plump 24-seg aerodynamic blunted-ogive bullet-egg spinner (matches A400M TP400 / ATR-72 / P-51D — NEVER a pointy cone!)
    const noseExp = isScimitar ? 0.44 : isCuffed ? 0.54 : 0.58;
    const prof: Array<[number, number]> = [[spinnerR * 0.96, -spinnerLen * 0.08]];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = spinnerR * Math.pow(Math.max(0.002, Math.cos(t * Math.PI * 0.498)), noseExp);
      prof.push([r, t * spinnerLen]);
    }
    b.pushTransform([0, 0, -spinnerLen * 0.24], [Math.PI * 0.5, 0, 0]);
    b.addLathe(spinnerMat, prof, 24, true, false);
    b.addCylinder('air_alu_dark', spinnerR * 1.03, spinnerR * 1.03, Math.max(0.03, spinnerLen * 0.09), 24, 0, -spinnerLen * 0.04, 0);
    b.pushTransform([0, spinnerLen * 0.06, 0], [0, 0, 0]);
    b.addTorus('air_alu_seam', spinnerR * 0.995, Math.max(0.009, spinnerR * 0.022), 24, 5);
    b.popMatrix();
    b.popMatrix();
  }

  // Pick at most `maxBent` lowest blades for realistic gentle aft belly-strike curl
  const bentIndices = new Set<number>();
  if (bentSeed > 0 && maxBent > 0) {
    const order = Array.from({ length: blades }, (_, i) => {
      const a = (i / blades) * Math.PI * 2 + yawOffset;
      return { i, down: -Math.sin(a) + (rng() - 0.5) * 0.3 };
    }).sort((p, q) => q.down - p.down);
    for (let k = 0; k < Math.min(maxBent, order.length); k++) {
      // Only bend blades actually pointing downward toward the ground (never horizontal blades!)
      if (order[k].down > 0.35) bentIndices.add(order[k].i);
    }
  }

  const evalPlanform = (t: number): { chordF: number; thickF: number; sweepF: number; circ: number; camber: number; pitch: number } => {
    const clipTip = (s: number, power: number) =>
      s > 0.87 ? Math.pow(Math.max(0.025, 1 - Math.pow((s - 0.87) / 0.13, power)), 0.56) : 1.0;
    if (isScimitar) {
      // A400M TP400 8-blade scimitar: flares wide right out of spinner, sweeps gently forward then cleanly aft to rounded-square tip!
      const rootFlare = 0.70 + 0.30 * sm(0.0, 0.22, t);
      const midTaper = 1.0 - 0.26 * Math.pow(clamp((t - 0.36) / 0.64, 0, 1), 1.35);
      const chordF = rootFlare * midTaper * clipTip(t, 2.3);
      const thickF = lerp(0.28, 0.075, Math.pow(t, 0.58));
      const sweepF = 0.048 * Math.sin(clamp(t / 0.42, 0, 1) * Math.PI) - 0.165 * Math.pow(clamp((t - 0.28) / 0.72, 0, 1), 1.62);
      return { chordF, thickF, sweepF, circ: 1 - sm(0.0, 0.10, t), camber: 0.028, pitch: lerp(0.86, 0.40, t) };
    }
    if (isHydromatic) {
      // C-47/DC-3 Hamilton Standard: cylindrical aluminum shank -> broad flat paddle -> full rounded elliptical thumb-tip!
      const body = 0.30 + 0.70 * sm(0.06, 0.30, t);
      const taper = 1.0 - 0.20 * Math.pow(clamp((t - 0.52) / 0.48, 0, 1), 1.55);
      const tip = t > 0.82 ? Math.pow(Math.max(0.025, 1 - Math.pow((t - 0.82) / 0.18, 2.15)), 0.52) : 1.0;
      const thickF = lerp(0.92, 0.085, Math.pow(sm(0.04, 0.48, t), 0.72));
      return { chordF: body * taper * tip, thickF, sweepF: 0, circ: 1 - sm(0.08, 0.24, t), camber: 0.022, pitch: lerp(0.80, 0.32, t) };
    }
    if (isCuffed) {
      // P-51D Hamilton Standard cuffed 4-blade paddle: chunky molded root cuff -> ultra-broad full paddle -> rounded tip!
      const cuffBoost = 1.0 + 0.18 * (1 - sm(0.18, 0.30, t));
      const body = (0.78 + 0.22 * sm(0.0, 0.20, t)) * cuffBoost;
      const taper = 1.0 - 0.15 * Math.pow(clamp((t - 0.56) / 0.44, 0, 1), 1.65);
      const tip = t > 0.84 ? Math.pow(Math.max(0.025, 1 - Math.pow((t - 0.84) / 0.16, 2.25)), 0.52) : 1.0;
      return { chordF: body * taper * tip, thickF: lerp(0.42, 0.085, Math.pow(t, 0.62)), sweepF: 0, circ: 1 - sm(0.0, 0.12, t), camber: 0.022, pitch: lerp(0.82, 0.32, t) };
    }
    if (isWood) {
      // WW1 Sopwith Camel / Gotha G.IV: asymmetric curved teardrop-paddle (straight LE, sweeping convex TE belly, rounded thumb-tip!)
      const body = 0.42 + 0.58 * Math.sin(Math.pow(clamp(t, 0, 1), 0.62) * Math.PI * 0.88 + 0.12);
      const tip = t > 0.82 ? Math.pow(Math.max(0.025, 1 - Math.pow((t - 0.82) / 0.18, 2.1)), 0.52) : 1.0;
      return { chordF: body * tip, thickF: lerp(0.58, 0.095, Math.pow(t, 0.56)), sweepF: -0.055 * Math.sin(t * Math.PI), circ: 1 - sm(0.0, 0.16, t), camber: 0.026, pitch: lerp(0.60, 0.24, t) };
    }
    // ATR-72 / Regional turboprop: wide straight-edged broad paddle with clipped rounded-square tip (Ref 2!)
    const rootFlare = 0.58 + 0.42 * sm(0.04, 0.24, t);
    const body = rootFlare * (1.0 - 0.08 * clamp((t - 0.55) / 0.45, 0, 1));
    return { chordF: body * clipTip(t, 3.1), thickF: lerp(0.44, 0.082, Math.pow(t, 0.58)), sweepF: -0.018 * Math.pow(t, 2.2), circ: 1 - sm(0.0, 0.14, t), camber: 0.024, pitch: lerp(0.82, 0.34, t) };
  };

  // --- 2. Lofted twisted airfoil blades ---
  const segs = isScimitar ? 10 : 12;
  const maxChord = radius * chordMul;
  const rootR = isHydromatic ? spinnerR * 0.56 : isWood ? spinnerR * 0.60 : isScimitar ? spinnerR * 0.70 : spinnerR * 0.78;
  const zHub = isHydromatic ? -spinnerLen * 0.10 : isWood ? -0.02 : 0;

  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const isBent = bentIndices.has(i);
    const bendAmt = isBent ? -lerp(0.18, 0.34, rng()) * radius : 0; // curl cleanly aft (-Z)
    const bendStart = isBent ? lerp(0.50, 0.70, rng()) : 1.2;
    b.pushTransform([0, 0, 0], [0, 0, a]);

    // Blade-root clamp collar / retention socket / spinner cutout gasket
    if (isHydromatic) {
      // Exposed Hamilton Standard 3-way spider socket + chunky machined ribbed steel clamp collar + bolted pitch gear!
      b.addCylinder('air_gunmetal', maxChord * 0.24, maxChord * 0.29, rootR * 0.62, 12, 0, rootR * 0.66, zHub);
      b.addCylinder('air_alu_bare', maxChord * 0.28, maxChord * 0.26, radius * 0.048, 12, 0, rootR * 0.98, zHub);
      b.addCylinder('air_gunmetal', maxChord * 0.30, maxChord * 0.30, radius * 0.022, 12, 0, rootR * 0.94, zHub);
      b.addCylinder('air_alu_polished', maxChord * 0.21, maxChord * 0.23, radius * 0.056, 10, 0, rootR * 1.14, zHub);
    } else if (isScimitar) {
      // Recessed dark rubber/alu blade-root cutout gasket bezel right on the plump A400M spinner!
      b.addCylinder('air_rubber_seal', maxChord * 0.34, maxChord * 0.39, radius * 0.036, 12, 0, rootR * 1.04, 0);
      b.addCylinder('air_alu_dark', maxChord * 0.30, maxChord * 0.33, radius * 0.050, 12, 0, rootR * 1.10, 0);
    } else if (!isWood) {
      b.addCylinder(cuffMat, maxChord * (isCuffed ? 0.42 : 0.34), maxChord * (isCuffed ? 0.48 : 0.38), radius * (isCuffed ? 0.065 : 0.046), 12, 0, rootR * 1.06, 0);
    }

    const buildBladeSpan = (mat: MaterialKey, t0: number, t1: number, steps: number, inflate = 1.0) => {
      const rings: Vec3[][] = [];
      for (let s = 0; s <= steps; s++) {
        const t = lerp(t0, t1, s / steps);
        const r = lerp(rootR, radius, t);
        const { chordF, thickF, sweepF, circ, camber, pitch } = evalPlanform(t);
        const chord = Math.max(0.014, maxChord * chordF * inflate);
        const sweepX = sweepF * radius;
        const curlZ = isBent && t > bendStart ? Math.pow((t - bendStart) / Math.max(0.12, 1 - bendStart), 1.65) * bendAmt : 0;
        // Arc-length-preserving radial shortening so a bent lower blade curls cleanly off the ground instead of clipping the plinth!
        const rEff = r - Math.abs(curlZ) * 0.44;
        const prof = nacaAirfoilRing(chord, thickF, camber, segs);
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const circR = chord * 0.44;
        // nacaAirfoilRing spans [-0.75*c, +0.25*c] (center -0.25*c) via z = -0.25*c - 0.5*c*cos(beta) -> exact center & phase lock!
        const pts: Vec3[] = [];
        for (let k = prof.length - 1; k >= 0; k--) {
          const [az, ay] = prof[k];
          const angK = (k / prof.length) * Math.PI * 2;
          const pz = lerp(az, -0.25 * chord - Math.cos(angK) * circR, circ);
          const py = lerp(ay, Math.sin(angK) * circR, circ);
          pts.push({
            x: sweepX + pz * cp - py * sp,
            y: rEff,
            z: zHub + curlZ + pz * sp + py * cp,
          });
        }
        rings.push(pts);
      }
      b.addLoftRings(mat, rings, true, true, t0 <= 0.005, t1 >= 0.995, mat, mat);
    };

    // Gleaming brushed-nickel/copper leading-edge erosion sheath hugging the forward (+pz) airfoil edge!
    const buildLeadingEdgeStrip = (mat: MaterialKey, t0: number, t1: number, steps: number, tubeR: number) => {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= steps; s++) {
        const t = lerp(t0, t1, s / steps);
        const r = lerp(rootR, radius, t);
        const { chordF, sweepF, pitch } = evalPlanform(t);
        const chord = Math.max(0.014, maxChord * chordF);
        const prof = nacaAirfoilRing(chord, 0.10, 0.02, 8);
        // Find max +pz (leading edge vertex of nacaAirfoilRing)
        let leZ = prof[0][0];
        let leY = prof[0][1];
        for (const [az, ay] of prof) {
          if (az > leZ) {
            leZ = az;
            leY = ay;
          }
        }
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const curlZ = isBent && t > bendStart ? Math.pow((t - bendStart) / Math.max(0.12, 1 - bendStart), 1.65) * bendAmt : 0;
        const rEff = r - Math.abs(curlZ) * 0.44;
        const ez = leZ + tubeR * 0.65;
        pts.push(v3(sweepF * radius + ez * cp - leY * sp, rEff, zHub + curlZ + ez * sp + leY * cp));
      }
      b.addTube(mat, pts, tubeR, 5, true, true);
    };

    if (isScimitar) {
      buildBladeSpan(cuffMat, 0.0, 0.34, 4, 1.0);
      buildBladeSpan(bladeMat, 0.34, 0.87, 6);
      buildBladeSpan(tipMat, 0.87, 0.916, 2);
      buildBladeSpan(bladeMat, 0.916, 0.948, 1);
      buildBladeSpan(tipMat, 0.948, 1.0, 3);
      buildLeadingEdgeStrip('air_alu_polished', 0.35, 0.945, 8, Math.max(0.011, maxChord * 0.036));
    } else if (isHydromatic) {
      buildBladeSpan('air_alu_bare', 0.0, 0.16, 3);
      buildBladeSpan(bladeMat, 0.16, 0.895, 7);
      buildBladeSpan(tipMat, 0.895, 1.0, 4);
    } else if (isCuffed) {
      buildBladeSpan(cuffMat, 0.0, 0.28, 4, 1.0);
      buildBladeSpan(bladeMat, 0.28, 0.895, 6);
      buildBladeSpan(tipMat, 0.895, 1.0, 4);
    } else if (isWood) {
      buildBladeSpan(bladeMat, 0.0, 0.83, 8);
      buildBladeSpan(tipMat, 0.83, 1.0, 4);
      buildLeadingEdgeStrip(tipMat, 0.44, 0.88, 7, Math.max(0.009, maxChord * 0.034));
    } else {
      buildBladeSpan(cuffMat, 0.0, 0.28, 4, 1.0);
      if (stripeMat) {
        buildBladeSpan(bladeMat, 0.28, 0.862, 6);
        buildBladeSpan(stripeMat, 0.862, 0.895, 1);
        buildBladeSpan(tipMat, 0.895, 1.0, 4);
      } else {
        buildBladeSpan(bladeMat, 0.28, 0.89, 6);
        buildBladeSpan(tipMat, 0.89, 1.0, 4);
      }
    }
    b.popMatrix();
  }
  b.popMatrix();
}

/** High-detail 28-seg NACA radial engine nacelle facing +Z: finned twin-row cylinders, pushrods, cowl flaps & scoops! */
export function addRadialEngine(
  b: MeshBatcher,
  pos: THREE.Vector3,
  radius: number,
  length: number,
  cowlMat: MaterialKey,
  metalMat: MaterialKey,
  cylCount = 9,
  opts: { lipMat?: MaterialKey; scoops?: boolean; cowlFlaps?: boolean; bellyMat?: MaterialKey } = {}
): void {
  const { lipMat = cowlMat, scoops = true, cowlFlaps = true, bellyMat } = opts;
  b.pushTransform([pos.x, pos.y, pos.z], [0, 0, 0]);
  b.pushTransform([0, 0, -length], [Math.PI * 0.5, 0, 0]);

  // Smooth 26-seg plump curved NACA cowling
  b.addLathe(
    cowlMat,
    [
      [radius * 0.64, 0],
      [radius * 0.96, length * 0.22],
      [radius * 1.05, length * 0.58],
      [radius * 1.03, length * 0.82],
      [radius * 0.94, length * 0.93],
    ],
    26,
    true,
    false
  );
  // Rounded anti-ice/spun-aluminum nose lip rolling smoothly inward
  b.addLathe(
    lipMat,
    [
      [radius * 0.94, length * 0.93],
      [radius * 0.84, length * 0.995],
      [radius * 0.72, length * 0.97],
      [radius * 0.66, length * 0.86],
      [radius * 0.69, length * 0.60],
    ],
    26,
    false,
    false
  );
  if (bellyMat) {
    // Subtle lower brushed aluminum cowl chin accent
    b.addCylinder('air_alu_seam', radius * 1.045, radius * 1.045, 0.018, 26, 0, length * 0.72, 0);
  }
  // Dark baffle firewall disc + ignition harness ring + bolted bell crankcase dome (positioned RIGHT at cowl mouth!)
  const engDepth = Math.min(length * 0.22, radius * 0.34);
  const bafY = length - engDepth * 1.65;
  const engY = length - engDepth;
  b.addCylinder('interior_void', radius * 0.70, radius * 0.70, 0.08, 22, 0, bafY, 0);
  b.pushTransform([0, engY + radius * 0.08, 0], [Math.PI * 0.5, 0, 0]);
  b.addTorus('air_alu_polished', radius * 0.38, radius * 0.026, 20, 6);
  b.popMatrix();
  b.addLathe(
    'air_alu_dull',
    [
      [radius * 0.38, bafY],
      [radius * 0.35, engY + radius * 0.06],
      [radius * 0.22, length - radius * 0.06],
      [radius * 0.14, length + 0.01],
    ],
    14,
    false,
    true
  );
  b.popMatrix();

  // Finned radial cylinders + twin silver pushrod tubes + dark rocker boxes (gleaming right at cowl opening!)
  for (let i = 0; i < cylCount; i++) {
    const a = (i / cylCount) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    b.pushTransform([ca * radius * 0.48, sa * radius * 0.48, -engDepth], [0, 0, a - Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', radius * 0.105, radius * 0.12, radius * 0.38, 8);
    // 3 stacked bright cooling-fin collars
    for (const fy of [-0.08, 0.02, 0.12]) {
      b.addCylinder(metalMat, radius * 0.14, radius * 0.14, radius * 0.026, 8, 0, radius * fy, 0);
    }
    b.addBox('air_alu_dull', radius * 0.22, radius * 0.08, radius * 0.18, 0, radius * 0.20, 0); // rocker head
    // Twin silver pushrod tubes facing forward
    for (const px of [-0.045, 0.045]) {
      b.addCylinder('air_alu_polished', radius * 0.018, radius * 0.018, radius * 0.34, 4, radius * px, -radius * 0.02, radius * 0.12);
    }
    b.popMatrix();
  }

  // Flared ring of trailing-edge cooling cowl flaps
  if (cowlFlaps) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.pushTransform([Math.cos(a) * radius * 1.01, Math.sin(a) * radius * 1.01, -length * 0.42], [0.16, 0, a - Math.PI * 0.5]);
      b.addBox(cowlMat, radius * 0.42, 0.028, length * 0.16);
      b.popMatrix();
    }
  }
  // Top carburetor air scoop & bottom oil-cooler scoop + exhaust collector stub
  if (scoops) {
    b.pushTransform([0, radius * 1.04, -length * 0.36]);
    b.addBox(cowlMat, radius * 0.32, radius * 0.24, length * 0.48);
    b.addBox('interior_void', radius * 0.24, radius * 0.16, 0.06, 0, 0, length * 0.23);
    b.popMatrix();
    b.pushTransform([0, -radius * 1.04, -length * 0.42]);
    b.addBox(metalMat, radius * 0.36, radius * 0.26, length * 0.54);
    b.addBox('interior_void', radius * 0.28, radius * 0.18, 0.06, 0, 0, length * 0.26);
    b.popMatrix();
    b.addTube('air_exhaust_hot', [v3(radius * 0.88, -radius * 0.45, -length * 0.32), v3(radius * 1.08, -radius * 0.56, -length * 0.72)], radius * 0.095, 7, true, true);
  }
  b.popMatrix();
}

/** High-bypass CFM56 / V2500 / A400M turbofan nacelle with 28-seg contour, optional 737 hamster-pouch, 24 fan blades, & torn top cowl! */
export function addTurbofanNacelle(
  b: MeshBatcher,
  pos: THREE.Vector3,
  radius: number,
  length: number,
  cowlMat: MaterialKey,
  lipMat: MaterialKey,
  coreMat: MaterialKey,
  opts: {
    bladeCount?: number;
    hamsterPouch?: boolean;
    tornTop?: boolean;
    pylon?: { topY: number; shiftZ?: number; mat?: MaterialKey } | null;
    strakeSide?: 1 | -1 | 0;
  } = {}
): void {
  const { bladeCount = 24, hamsterPouch = false, tornTop = false, pylon = null, strakeSide = 0 } = opts;
  b.pushTransform([pos.x, pos.y, pos.z], [0, 0, 0]);

  const segs = 28;
  const shapePt = (r: number, a: number): [number, number] => {
    let x = Math.cos(a) * r;
    let y = Math.sin(a) * r;
    if (hamsterPouch && y < -r * 0.55) {
      y = lerp(y, -r * 0.80, 0.55);
      x *= 1.05;
    }
    return [x, y];
  };

  const loftTube = (mat: MaterialKey, profile: Array<[number, number]>) => {
    const rings: Vec3[][] = [];
    for (const [r, zFrac] of profile) {
      const z = (zFrac - 0.5) * length;
      const pts: Vec3[] = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const [px, py] = shapePt(r, a);
        pts.push({ x: px, y: py, z });
      }
      rings.push(pts);
    }
    b.addLoftRings(mat, rings, true, true, false, false);
  };

  // Outer curved bypass cowl barrel
  loftTube(cowlMat, [
    [radius * 0.72, 0.04],
    [radius * 0.88, 0.18],
    [radius * 1.01, 0.42],
    [radius * 1.04, 0.64],
    [radius * 1.01, 0.84],
    [radius * 0.92, 0.94],
  ]);
  // Polished thick rounded anti-ice intake lip curling cleanly inside
  loftTube(lipMat, [
    [radius * 0.92, 0.94],
    [radius * 0.85, 0.995],
    [radius * 0.77, 0.975],
    [radius * 0.76, 0.88],
    [radius * 0.79, 0.74],
  ]);
  // Subtle circumferential fan-cowl / thrust-reverser panel seam rings
  for (const zf of [0.34, 0.76]) {
    const loop: THREE.Vector3[] = [];
    const r = zf < 0.5 ? radius * 0.99 : radius * 1.03;
    for (let k = 0; k <= segs; k++) {
      const [px, py] = shapePt(r + 0.01, (k / segs) * Math.PI * 2);
      loop.push(v3(px, py, (zf - 0.5) * length));
    }
    b.addTube('air_alu_seam', loop, 0.014, 4, false, false);
  }

  // Dark acoustic interior fan duct + pointed black spinner with bright white tip cap
  b.pushTransform([0, 0, -length * 0.5], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('interior_void', radius * 0.77, radius * 0.77, length * 0.54, 24, 0, length * 0.48, 0);
  b.addLathe(
    'air_prop_black',
    [
      [radius * 0.27, length * 0.66],
      [radius * 0.22, length * 0.78],
      [radius * 0.12, length * 0.88],
    ],
    14,
    false,
    false
  );
  b.addLathe(
    'air_white',
    [
      [radius * 0.12, length * 0.88],
      [0.015, length * 0.95],
    ],
    12,
    false,
    false
  );
  // Hot-section core nozzle + pointed exhaust plug aft
  b.addLathe(
    coreMat,
    [
      [radius * 0.42, -length * 0.18],
      [radius * 0.54, 0.04],
      [radius * 0.58, 0.12],
    ],
    18,
    false,
    false
  );
  b.addLathe(
    'air_exhaust_hot',
    [
      [0.02, -length * 0.36],
      [radius * 0.22, -length * 0.18],
      [radius * 0.26, -length * 0.02],
    ],
    14,
    false,
    false
  );
  b.addCylinder('interior_void', radius * 0.40, radius * 0.40, 0.10, 16, 0, -length * 0.14, 0);
  b.popMatrix();

  // 24 twisted wide-chord titanium fan blades!
  const fanZ = length * 0.24;
  for (let i = 0; i < bladeCount; i++) {
    const a = (i / bladeCount) * Math.PI * 2;
    b.pushTransform([Math.cos(a) * radius * 0.51, Math.sin(a) * radius * 0.51, fanZ], [0.46, 0.34, a]);
    b.addBox('air_titanium', radius * 0.54, radius * 0.145, radius * 0.024);
    b.popMatrix();
  }

  // Optional nacelle vortex-generator chine strake (signature 737/A320 inboard cowl blade!)
  if (strakeSide !== 0) {
    b.pushTransform([strakeSide * radius * 1.05, radius * 0.32, length * 0.24], [0, 0, strakeSide * 0.22]);
    b.addBox(cowlMat, radius * 0.22, 0.024, length * 0.28);
    b.popMatrix();
  }

  // Exposed torn top engine plumbing & compressor drum (for detached engines in Refs 3 & 4!)
  if (tornTop) {
    b.addBox('air_scorch', radius * 0.88, radius * 0.24, length * 0.58, 0, radius * 0.86, -length * 0.02);
    b.pushTransform([0, radius * 0.90, -length * 0.02], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_gunmetal', radius * 0.30, radius * 0.34, length * 0.56, 12);
    b.popMatrix();
    for (let k = -1; k <= 1; k++) {
      b.addTube(
        'air_alu_polished',
        [v3(k * radius * 0.24, radius * 0.98, length * 0.22), v3(k * radius * 0.30, radius * 1.16, 0), v3(k * radius * 0.22, radius * 0.95, -length * 0.28)],
        radius * 0.042,
        5,
        true,
        true
      );
    }
    b.addBox('air_titanium', radius * 0.42, radius * 0.24, length * 0.28, 0, radius * 1.02, -length * 0.16);
    addDanglingCable(b, v3(radius * 0.32, radius * 1.04, 0.1), v3(radius * 0.88, radius * 0.35, -0.45), 0.32, 0.026);
  }

  // Sleek aerodynamic swept blade pylon connecting upward to the wing!
  if (pylon) {
    const h = Math.max(0.35, pylon.topY - radius * 0.72);
    const sz = pylon.shiftZ ?? -length * 0.28;
    addTailFin(b, v3(0, radius * 0.72, -length * 0.08), h, length * 0.92, length * 0.78, sz, pylon.mat ?? cowlMat, 'air_titanium', {
      dorsalFillet: false,
      roundedTip: false,
      leadingEdgeMat: 'air_titanium',
    });
  }
  b.popMatrix();
}

/* ============================================================================
 * 5. EXPOSED GEODESIC RADOME (REF 3), LANDING GEAR, WINDOWS, DOORS & SEATS
 * ============================================================================ */

export function addExposedRadome(
  b: MeshBatcher,
  basePos: THREE.Vector3,
  rx: number,
  ry: number,
  length: number,
  ribMat: MaterialKey,
  dishMat: MaterialKey,
  shellOuterMat: MaterialKey
): void {
  b.pushTransform([basePos.x, basePos.y, basePos.z], [0, 0, 0]);
  const radAt = (t: number) => Math.pow(Math.max(0, 1 - t * 0.97), 0.56);

  // Riveted circular pressure bulkhead + avionics boxes
  b.pushTransform([0, 0, 0.04], [Math.PI * 0.5, 0, 0], [1, 1, ry / rx]);
  b.addCylinder('air_alu_dark', rx * 0.97, rx * 0.97, 0.14, 24);
  b.popMatrix();
  for (const [bx, by] of [[-0.36, -0.34], [0.36, -0.34], [0, 0.38]] as const) {
    b.addBox('air_gunmetal', rx * 0.28, ry * 0.22, 0.24, bx * rx, by * ry, 0.22);
  }
  // Detailed flat-plate slotted-array weather radar antenna dish on gimbal tripod!
  b.pushTransform([0, 0.02, 0.62], [Math.PI * 0.5 - 0.12, 0.10, 0]);
  b.addCylinder('air_alu_polished', rx * 0.56, rx * 0.56, 0.06, 20);
  b.addCylinder(dishMat, rx * 0.52, rx * 0.38, 0.09, 18, 0, -0.05, 0);
  b.popMatrix();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    b.addTube('air_alu_dull', [v3(Math.cos(a) * rx * 0.28, Math.sin(a) * ry * 0.28, 0.08), v3(0, 0.02, 0.52)], 0.026, 4);
  }

  // 16 parabolic meridian ribs + 5 concentric hoop rings
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const sc = radAt(t);
      pts.push(v3(Math.cos(a) * rx * sc, Math.sin(a) * ry * sc, t * length));
    }
    b.addTube(i % 2 === 0 ? ribMat : 'air_alu_dull', pts, i % 2 === 0 ? 0.028 : 0.018, 4, true, true);
  }
  for (const t of [0.16, 0.36, 0.56, 0.76, 0.90]) {
    const sc = radAt(t);
    const loop: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      loop.push(v3(Math.cos(a) * rx * sc, Math.sin(a) * ry * sc, t * length));
    }
    b.addTube(ribMat, loop, 0.024, 4, false, false);
  }

  // Smooth jagged upper-hemisphere remaining curved fiberglass radome shell (real paraboloid grid!)
  const nu = 7;
  const nv = 10;
  const grid: Vec3[][] = [];
  for (let i = 0; i <= nu; i++) {
    const t = lerp(0.02, 0.94, i / nu);
    const sc = radAt(t) * 1.02;
    const row: Vec3[] = [];
    for (let j = 0; j <= nv; j++) {
      const a = lerp(0.25, Math.PI * 0.92, j / nv);
      row.push({ x: Math.cos(a) * rx * sc, y: Math.sin(a) * ry * sc, z: t * length });
    }
    grid.push(row);
  }
  b.addThickShellGrid(
    grid,
    0.045,
    (i, j) => {
      const t = i / nu;
      const v = j / nv;
      return v > 0.12 + 0.42 * Math.sin(t * Math.PI * 1.3 + 0.5);
    },
    () => shellOuterMat,
    'air_radome_tan',
    'air_scorch',
    false,
    { u0: true, u1: true, v0: true, v1: true }
  );
  // Nose lightning-diverter tip cap
  b.addSphere('air_alu_dull', rx * 0.14, 8, 6, 0, 0, length * 0.98, 1, 1, 0.65);
  b.popMatrix();
}

export type LandingGearStyle = 'nose' | 'main' | 'fighter' | 'twin-fork' | 'tailwheel';

export interface LandingGearOpts {
  style?: LandingGearStyle;
  /** Optional curved ribbed inner/center landing-gear door + control rod. */
  doorSide?: 1 | -1 | 0;
  /** Door skin material (defaults to strutMat). */
  doorMat?: MaterialKey;
  /** Show dual round taxi/runway-turnoff lamps on the strut (auto-true for nose gear). */
  taxiLights?: boolean;
  /** Show torn dangling brake hoses (e.g. detached crash bogie). */
  detached?: boolean;
  /** Side-brace horizontal anchor direction (+1 port, -1 stbd, 0 none). */
  sideBraceDir?: 1 | -1 | 0;
  /** Lean geometry for partially-tucked multi-wheel tandem bogies (e.g. A400M sponsons). */
  compact?: boolean;
}

/** High-detail aerospace landing gear bogie (737 NG / ATR-72 / C-47 / F-22 reference-accurate!):
 *  Stepped forged oleo cylinder with collars/valves/uplock lug, gleaming chrome piston, forged triangular
 *  scissor torque links with apex knuckle & shimmy damper, folding drag-brace + side-strut + downlock actuator,
 *  looped braided hydraulic hoses, multi-disc inboard brake packs & calipers, 24-seg tires with 4 genuine
 *  recessed circumferential rain grooves, and deep concave bolted split-rim alloy hubs!
 */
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
  tilt: [number, number, number] = [0, 0, 0],
  opts: LandingGearOpts = {}
): void {
  const {
    style = wheels === 2 && wheelR < 0.42 ? 'nose' : wheels === 1 ? 'fighter' : 'main',
    doorSide = 0,
    doorMat = strutMat,
    taxiLights = style === 'nose',
    detached = false,
    sideBraceDir = style === 'main' ? 1 : 0,
    compact = false,
  } = opts;

  const isTail = style === 'tailwheel';
  const isTwinFork = style === 'twin-fork';
  const isSingleFork = wheels === 1 && !isTwinFork && !isTail;
  const rBase = Math.max(0.035, wheelR);

  b.pushTransform([topPos.x, topPos.y, topPos.z], tilt);

  // --- 1. Upper trunnion yoke, stepped forged outer oleo cylinder & chrome piston ---
  if (!isTwinFork) {
    // Upper trunnion pivot block & cross-pin
    b.addBox(strutMat, rBase * 0.62, rBase * 0.28, rBase * 0.44, 0, -strutLen * 0.04, 0);
    b.pushTransform([0, -strutLen * 0.04, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', rBase * 0.11, rBase * 0.11, rBase * 0.78, 10);
    b.popMatrix();

    // Multi-step lathed forged outer shock cylinder (upper barrel -> reinforced mid collar -> lower gland housing!)
    const cylBot = -strutLen * 0.60;
    const cylTop = -strutLen * 0.05;
    b.addLathe(
      strutMat,
      [
        [rBase * 0.16, cylBot],
        [rBase * 0.24, cylBot + strutLen * 0.02],
        [rBase * 0.22, cylBot + strutLen * 0.12],
        [rBase * 0.25, lerp(cylBot, cylTop, 0.34)],
        [rBase * 0.25, lerp(cylBot, cylTop, 0.42)],
        [rBase * 0.20, lerp(cylBot, cylTop, 0.46)],
        [rBase * 0.21, lerp(cylBot, cylTop, 0.84)],
        [rBase * 0.24, cylTop - strutLen * 0.02],
        [rBase * 0.19, cylTop],
      ],
      14,
      true,
      true
    );
    // Machined dark/chrome wiper-seal gland nut & gas/oil charging valve bosses + uplock roller lug!
    b.addCylinder('air_alu_dark', rBase * 0.23, rBase * 0.23, Math.max(0.02, strutLen * 0.045), 14, 0, cylBot, 0);
    b.addCylinder('air_rubber_seal', rBase * 0.175, rBase * 0.175, Math.max(0.014, strutLen * 0.025), 14, 0, cylBot - strutLen * 0.025, 0);
    if (!isTail) {
      b.addCylinder('air_copper', rBase * 0.04, rBase * 0.04, rBase * 0.08, 6, 0, cylBot + strutLen * 0.10, rBase * 0.22);
      b.addBox('air_alu_dull', rBase * 0.16, rBase * 0.18, rBase * 0.14, rBase * 0.24, cylBot + strutLen * 0.18, 0);
      b.pushTransform([rBase * 0.30, cylBot + strutLen * 0.18, 0], [0, 0, Math.PI * 0.5]);
      b.addCylinder('air_gunmetal', rBase * 0.06, rBase * 0.06, rBase * 0.08, 8);
      b.popMatrix();
    }

    // Gleaming mirror-chrome telescoping oleo piston
    const pistBot = isSingleFork ? -strutLen * 0.78 : -strutLen * 0.98;
    const pistH = cylBot - pistBot;
    b.addCylinder('air_alu_polished', rBase * 0.148, rBase * 0.148, Math.max(0.04, pistH), 14, 0, (cylBot + pistBot) * 0.5, 0);

    // --- 2. Forged triangular scissor torque links + apex pivot knuckle + shimmy damper! ---
    const tlTopY = cylBot + strutLen * 0.05;
    const tlBotY = pistBot + strutLen * 0.06;
    const tlMidY = (tlTopY + tlBotY) * 0.5;
    const tlOutZ = -rBase * 0.56;
    // Upper & lower forged clevis lugs projecting aft
    b.addBox(strutMat, rBase * 0.26, rBase * 0.12, rBase * 0.22, 0, tlTopY, -rBase * 0.18);
    b.addBox(strutMat, rBase * 0.26, rBase * 0.12, rBase * 0.22, 0, tlBotY, -rBase * 0.16);
    // Twin tapered cast arms per link forming a realistic perforated triangular aerospace scissor!
    for (const sx of [-1, 1]) {
      const aTop = v3(sx * rBase * 0.085, tlTopY, -rBase * 0.24);
      const aMid = v3(sx * rBase * 0.055, tlMidY, tlOutZ);
      const aBot = v3(sx * rBase * 0.085, tlBotY, -rBase * 0.22);
      b.addTube(strutMat, [aTop, aMid], rBase * 0.046, 6, true, true);
      b.addTube(strutMat, [aMid, aBot], rBase * 0.046, 6, true, true);
    }
    // Cross-web gussets + bolted apex hinge pin + cylindrical shimmy damper
    b.pushTransform([0, tlMidY, tlOutZ], [0, 0, Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', rBase * 0.078, rBase * 0.078, rBase * 0.26, 10);
    b.addCylinder('air_alu_polished', rBase * 0.048, rBase * 0.048, rBase * 0.30, 8);
    b.popMatrix();
    if (!isTail) {
      b.pushTransform([0, tlTopY + rBase * 0.06, -rBase * 0.36], [0.42, 0, 0]);
      b.addCylinder('air_alu_dull', rBase * 0.055, rBase * 0.055, rBase * 0.22, 8);
      b.popMatrix();
    }

    // --- 3. Twin steering actuators + dual round chrome-bezeled taxi lamps (nose gear!) ---
    if (style === 'nose') {
      const stY = lerp(cylBot, cylTop, 0.56);
      for (const sx of [-1, 1]) {
        b.pushTransform([sx * rBase * 0.28, stY, -rBase * 0.04], [Math.PI * 0.5, 0, 0]);
        b.addCylinder('air_alu_dull', rBase * 0.068, rBase * 0.068, rBase * 0.36, 8);
        b.addCylinder('air_alu_polished', rBase * 0.042, rBase * 0.042, rBase * 0.50, 8);
        b.popMatrix();
      }
    }
    if (taxiLights) {
      const lY = lerp(cylBot, cylTop, 0.26);
      b.addBox('air_alu_dark', rBase * 0.56, rBase * 0.08, rBase * 0.14, 0, lY, rBase * 0.26);
      for (const sx of [-1, 1]) {
        b.pushTransform([sx * rBase * 0.19, lY, rBase * 0.34], [Math.PI * 0.5, 0, 0]);
        b.addCylinder('air_gunmetal', rBase * 0.105, rBase * 0.088, rBase * 0.11, 12);
        b.addCylinder('air_alu_polished', rBase * 0.098, rBase * 0.098, rBase * 0.025, 12, 0, rBase * 0.05, 0);
        b.addCylinder('air_light_lens', rBase * 0.082, rBase * 0.082, rBase * 0.022, 12, 0, rBase * 0.056, 0);
        b.popMatrix();
      }
    }
  } else {
    // Authentic C-47/DC-3 iconic twin-leg forked dual-oleo main undercarriage straddling the huge tire!
    const forkX = wheelW * 0.62 + rBase * 0.12;
    b.pushTransform([0, -strutLen * 0.06, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder(strutMat, rBase * 0.13, rBase * 0.13, forkX * 2.2, 12);
    b.popMatrix();
    b.pushTransform([0, -strutLen * 0.42, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder(strutMat, rBase * 0.09, rBase * 0.09, forkX * 2.1, 10);
    b.popMatrix();
    for (const sx of [-1, 1]) {
      const lx = sx * forkX;
      b.addCylinder(strutMat, rBase * 0.14, rBase * 0.13, strutLen * 0.58, 12, lx, -strutLen * 0.30, 0);
      b.addCylinder('air_alu_dark', rBase * 0.16, rBase * 0.16, strutLen * 0.05, 12, lx, -strutLen * 0.58, 0);
      b.addCylinder('air_alu_polished', rBase * 0.105, rBase * 0.105, strutLen * 0.44, 12, lx, -strutLen * 0.80, 0);
      b.addTube(strutMat, [v3(lx, -strutLen * 0.10, -strutLen * 0.52), v3(lx, -strutLen * 0.58, 0)], rBase * 0.062, 6, true, true);
      b.addTube(strutMat, [v3(lx, -strutLen * 0.56, -rBase * 0.12), v3(lx, -strutLen * 0.72, -rBase * 0.36), v3(lx, -strutLen * 0.90, -rBase * 0.10)], rBase * 0.036, 5, true, true);
    }
    b.pushTransform([0, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', rBase * 0.11, rBase * 0.11, forkX * 2.18, 10);
    b.popMatrix();
  }

  // --- 4. Heavy folding drag-brace, diagonal side-strut, downlock actuator & looped hydraulic hoses ---
  if (!isTail && !isTwinFork) {
    const braceTop = v3(0, -strutLen * 0.04, strutLen * (detached ? 0.32 : 0.58));
    const braceMid = v3(0, -strutLen * 0.30, strutLen * 0.32);
    const braceBot = v3(0, -strutLen * 0.50, rBase * 0.16);
    for (const sx of [-1, 1]) {
      b.addTube(strutMat, [v3(sx * rBase * 0.16, braceTop.y, braceTop.z), v3(sx * rBase * 0.09, braceMid.y, braceMid.z)], rBase * 0.056, 6, true, true);
      b.addTube(strutMat, [v3(sx * rBase * 0.09, braceMid.y, braceMid.z), v3(sx * rBase * 0.10, braceBot.y, braceBot.z)], rBase * 0.058, 6, true, true);
    }
    // Folding drag-brace center hinge knuckle + downlock actuator piston
    b.pushTransform([0, braceMid.y, braceMid.z], [0, 0, Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', rBase * 0.075, rBase * 0.075, rBase * 0.28, 8);
    b.popMatrix();
    b.addTube('air_alu_dull', [v3(rBase * 0.08, -strutLen * 0.10, strutLen * 0.24), braceMid], rBase * 0.044, 6, true, true);
    b.addTube('air_alu_polished', [braceMid, v3(rBase * 0.06, -strutLen * 0.38, rBase * 0.22)], rBase * 0.028, 6, true, true);

    // Heavy diagonal side-strut (matches labeled 737 NG main gear photo!)
    if (sideBraceDir !== 0) {
      const sd = sideBraceDir;
      const sbBot = v3(sd * rBase * 0.22, -strutLen * 0.48, 0);
      const sbMid = v3(sd * strutLen * 0.36, -strutLen * 0.22, 0);
      const sbTop = v3(sd * strutLen * (detached ? 0.52 : 0.72), -strutLen * 0.02, 0);
      b.addTube(strutMat, [sbBot, sbMid, sbTop], rBase * 0.072, 6, true, true);
      b.pushTransform([sbMid.x, sbMid.y, 0], [Math.PI * 0.5, 0, 0]);
      b.addCylinder('air_gunmetal', rBase * 0.09, rBase * 0.09, rBase * 0.18, 8);
      b.popMatrix();
      // Vertical downlock link strut
      b.addTube('air_alu_polished', [sbMid, v3(sbMid.x, -strutLen * 0.02, 0)], rBase * 0.036, 6, true, true);
    }

    // Looped black braided hydraulic brake hoses curving gracefully down past the torque link!
    for (const sx of wheels === 2 ? [-1, 1] : [-1]) {
      const hosePts = [
        v3(sx * rBase * 0.18, -strutLen * 0.24, -rBase * 0.14),
        v3(sx * rBase * 0.20, -strutLen * 0.54, -rBase * 0.28),
        v3(sx * rBase * 0.22, -strutLen * 0.72, -rBase * 0.62),
        v3(sx * rBase * 0.26, -strutLen * 0.90, -rBase * 0.30),
        v3(sx * (wheels === 2 ? wheelW * 0.24 : rBase * 0.20), -strutLen * 0.98, -rBase * 0.06),
      ];
      b.addTube('air_rubber_seal', hosePts, Math.max(0.011, rBase * 0.022), 5, true, true);
    }
    if (detached) {
      b.addTube('air_rubber_seal', [v3(0.06, 0, 0.05), v3(0.18, 0.22, 0.14), v3(0.32, 0.16, 0.26)], Math.max(0.012, rBase * 0.022), 4, true, true);
      b.addTube('air_copper', [v3(-0.08, 0, -0.04), v3(-0.20, 0.26, -0.10), v3(-0.26, 0.18, -0.22)], Math.max(0.010, rBase * 0.018), 4, true, true);
    }
  }

  // --- 5. Optional sleek upper-half hinged ribbed inner landing-gear door + control rod ---
  if (doorSide !== 0) {
    const ds = doorSide;
    const dx = ds * (rBase * 0.44 + (wheels === 2 ? wheelW * 0.18 : 0));
    const dH = strutLen * 0.44;
    const dZ = Math.max(rBase * 0.68, wheelW * 1.35);
    b.pushTransform([dx, -strutLen * 0.24, 0], [0, 0, ds * 0.18]);
    b.addBox(doorMat, 0.028, dH, dZ);
    for (const ry of [-0.30, 0, 0.30]) {
      b.addBox('air_alu_dull', 0.044, 0.032, dZ * 0.86, -ds * 0.016, ry * dH, 0);
    }
    b.popMatrix();
    b.addTube('air_alu_polished', [v3(ds * rBase * 0.20, -strutLen * 0.42, 0), v3(dx - ds * 0.04, -strutLen * 0.42, 0)], rBase * 0.028, 5, true, true);
  }

  // --- 6. Forged axle yoke / single-wheel curved C-fork + multi-disc brake packs ---
  const xs = wheels === 2 ? [-(wheelW * 0.72 + rBase * 0.20), wheelW * 0.72 + rBase * 0.20] : [0];
  if (wheels === 2) {
    // Chunky forged central T-axle beam collar + twin horizontal tapered axles (matches 737 NG photo!)
    b.addBox(strutMat, rBase * 0.56, rBase * 0.34, rBase * 0.36, 0, -strutLen, 0);
    b.pushTransform([0, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder(strutMat, rBase * 0.16, rBase * 0.16, Math.abs(xs[1]) * 2.10, 12);
    b.popMatrix();
  } else if (isSingleFork) {
    // Sculpted curved cast C-fork wrapping cleanly down one side of the single tire (matches Oleo_torque_link ref!)
    const fX = wheelW * 0.62 + rBase * 0.10;
    const forkPts = [
      v3(0, -strutLen * 0.76, 0),
      v3(fX * 0.78, -strutLen * 0.78, 0),
      v3(fX, -strutLen * 0.86, 0),
      v3(fX, -strutLen, 0),
    ];
    b.addTube(strutMat, forkPts, rBase * 0.115, 8, true, true);
    b.pushTransform([fX * 0.35, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder('air_gunmetal', rBase * 0.12, rBase * 0.12, fX * 1.45, 10);
    b.popMatrix();
  }

  // --- 7. Hyper-detailed 24-seg grooved aviation radial tires & deep concave bolted split-rim hubs ---
  const grooves = isTail ? [-0.10, 0.10] : [-0.23, -0.078, 0.078, 0.23];
  const gHalf = wheelW * 0.020;
  const gDepth = wheelR * 0.044;
  const tireProf: Array<[number, number]> = [
    [wheelR * 0.48, -wheelW * 0.44],
    [wheelR * 0.66, -wheelW * 0.50],
    [wheelR * 0.84, -wheelW * 0.48],
    [wheelR * 0.96, -wheelW * 0.36],
  ];
  for (const gf of grooves) {
    const gy = gf * wheelW;
    tireProf.push([wheelR, gy - gHalf * 1.15]);
    tireProf.push([wheelR - gDepth, gy]);
    tireProf.push([wheelR, gy + gHalf * 1.15]);
  }
  tireProf.push(
    [wheelR * 0.96, wheelW * 0.36],
    [wheelR * 0.84, wheelW * 0.48],
    [wheelR * 0.66, wheelW * 0.50],
    [wheelR * 0.48, wheelW * 0.44]
  );

  const tireSegs = isTail ? 14 : compact ? 16 : 24;
  for (const wx of xs) {
    b.pushTransform([wx, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    // Plump grooved aviation radial tire
    b.addLathe(tireMat, tireProf, tireSegs, false, false);
    // Crisp dark circumferential rain-groove rings recessed inside each tread channel!
    if (!compact) {
      for (const gf of grooves) {
        b.pushTransform([0, gf * wheelW, 0], [0, 0, 0]);
        b.addTorus('air_tire_groove', wheelR - gDepth * 0.72, Math.max(0.004, gHalf * 0.58), tireSegs, 4);
        b.popMatrix();
      }
    }
    // Deep concave machined split-rim alloy hub (outer lip -> recessed dish -> dark barrel -> center cap!)
    b.addLathe(
      hubMat,
      [
        [wheelR * 0.22, -wheelW * 0.28],
        [wheelR * 0.44, -wheelW * 0.35],
        [wheelR * 0.52, -wheelW * 0.46],
        [wheelR * 0.54, -wheelW * 0.42],
        [wheelR * 0.54, wheelW * 0.42],
        [wheelR * 0.52, wheelW * 0.46],
        [wheelR * 0.44, wheelW * 0.35],
        [wheelR * 0.22, wheelW * 0.28],
      ],
      isTail || compact ? 12 : 18,
      true,
      true
    );
    // R_z(+90 deg) maps local +Y -> world -X, so for twin wheels outward is -sign(wx), and for single wheels brake caliper sits inboard (-X => inSide=+1 => outSide=-1)!
    const outSide = wheels === 2 ? -Math.sign(wx) : -1;
    const boltCount = isTail ? 6 : compact ? 8 : 10;
    for (const fSign of wheels === 2 ? [outSide] : [-1, 1]) {
      b.addCylinder('air_gunmetal', wheelR * 0.27, wheelR * 0.27, wheelW * 0.14, compact ? 10 : 14, 0, fSign * wheelW * 0.31, 0);
      b.addCylinder('air_alu_polished', wheelR * 0.16, wheelR * 0.14, wheelW * 0.22, compact ? 8 : 12, 0, fSign * wheelW * 0.37, 0);
      b.addCylinder('air_gunmetal', wheelR * 0.08, wheelR * 0.08, wheelW * 0.08, 6, 0, fSign * wheelW * 0.47, 0);
      for (let k = 0; k < boltCount; k++) {
        const a = (k / boltCount) * Math.PI * 2;
        b.addCylinder('air_alu_polished', wheelR * 0.026, wheelR * 0.026, wheelW * 0.09, 5, Math.cos(a) * wheelR * 0.39, fSign * wheelW * 0.36, Math.sin(a) * wheelR * 0.39);
      }
    }
    // Inboard multi-disc carbon/steel brake stack & ribbed caliper housing (visible on 737 NG & single-wheel refs!)
    if (!isTail && !compact) {
      const inSide = -outSide;
      const by = inSide * (wheelW * 0.42);
      b.addCylinder('air_titanium', wheelR * 0.44, wheelR * 0.44, wheelW * 0.16, 16, 0, by, 0);
      b.addCylinder('air_gunmetal', wheelR * 0.48, wheelR * 0.48, wheelW * 0.12, 14, 0, by + inSide * wheelW * 0.06, 0);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        b.addCylinder('air_alu_dull', wheelR * 0.055, wheelR * 0.055, wheelW * 0.18, 6, Math.cos(a) * wheelR * 0.40, by + inSide * wheelW * 0.08, Math.sin(a) * wheelR * 0.40);
      }
    }
    b.popMatrix();
  }
  b.popMatrix();
}

/** Generates a smooth 2D closed rounded-rectangle ("squircle") loop centered at (0, 0) with subdivided straight edges
 *  so that projecting onto a curved fuselage cylinder NEVER dips chords inside the skin!
 */
function roundedRectLoop2D(halfW: number, halfH: number, cornerR: number, arcSegs: number, edgeSegs = 1): Array<[number, number]> {
  const r = clamp(cornerR, 1e-4, Math.min(halfW, halfH) * 0.96);
  const cx = halfW - r;
  const cy = halfH - r;
  const corners: Array<Array<[number, number]>> = [];
  const centers: Array<[number, number, number]> = [
    [cx, -cy, -Math.PI * 0.5],
    [cx, cy, 0],
    [-cx, cy, Math.PI * 0.5],
    [-cx, -cy, Math.PI],
  ];
  for (const [qx, qy, a0] of centers) {
    const arc: Array<[number, number]> = [];
    for (let s = 0; s <= arcSegs; s++) {
      const a = a0 + (s / arcSegs) * (Math.PI * 0.5);
      arc.push([qx + Math.cos(a) * r, qy + Math.sin(a) * r]);
    }
    corners.push(arc);
  }
  const pts: Array<[number, number]> = [];
  for (let k = 0; k < 4; k++) {
    const arc = corners[k];
    const nextArc = corners[(k + 1) % 4];
    for (const p of arc) pts.push(p);
    if (edgeSegs > 1) {
      const pA = arc[arc.length - 1];
      const pB = nextArc[0];
      const dist = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
      if (dist > 1e-4) {
        for (let e = 1; e < edgeSegs; e++) {
          const t = e / edgeSegs;
          pts.push([lerp(pA[0], pB[0], t), lerp(pA[1], pB[1], t)]);
        }
      }
    }
  }
  return pts;
}

/** Evaluates a local tangent-meter offset (dx along +u forward, dy along +v upward) directly onto the curved fuselage! */
function makeSurfacePatchHelper(b: MeshBatcher, ev: FuselageEvaluator, u: number, v: number, side: 1 | -1) {
  const p0 = ev.evalPt(u, v, side);
  const n0 = ev.evalNormal(u, v, side);
  const duProbe = 0.004;
  const dvProbe = 0.012;
  const pU = ev.evalPt(clamp(u + duProbe, 0, 1), v, side);
  const pV = ev.evalPt(u, clamp(v + dvProbe, 0, 1), side);
  const duPerM = duProbe / Math.max(1e-4, Math.hypot(pU.x - p0.x, pU.y - p0.y, pU.z - p0.z));
  const dvPerM = dvProbe / Math.max(1e-4, Math.hypot(pV.x - p0.x, pV.y - p0.y, pV.z - p0.z));
  const ptN = (dx: number, dy: number, push: number): { p: THREE.Vector3; n: THREE.Vector3 } => {
    const uu = clamp(u + dx * duPerM, 0.004, 0.996);
    const vv = clamp(v + dy * dvPerM, 0.004, 0.996);
    const q = ev.evalPt(uu, vv, side);
    const n = ev.evalNormal(uu, vv, side);
    return { p: v3(q.x + n.x * push, q.y + n.y * push, q.z + n.z * push), n: v3(n.x, n.y, n.z) };
  };
  const pt = (dx: number, dy: number, push: number): THREE.Vector3 => ptN(dx, dy, push).p;
  const triOut = (mat: MaterialKey, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    const tn = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    if (tn.dot(n0) >= 0) b.addFlatTri(mat, a, c, d);
    else b.addFlatTri(mat, a, d, c);
  };
  const quadOut = (mat: MaterialKey, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3) => {
    const tn = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    if (tn.dot(n0) >= 0) b.addFlatQuad(mat, a, c, d, e);
    else b.addFlatQuad(mat, a, e, d, c);
  };
  const mapLoop = (loop: ReadonlyArray<[number, number]>, scaleX: number, scaleY: number, push: number, offX = 0, offY = 0) =>
    loop.map(([x, y]) => pt(offX + x * scaleX, offY + y * scaleY, push));
  const mapLoopN = (loop: ReadonlyArray<[number, number]>, scaleX: number, scaleY: number, push: number, offX = 0, offY = 0) =>
    loop.map(([x, y]) => ptN(offX + x * scaleX, offY + y * scaleY, push));
  const ringBand = (mat: MaterialKey, outer: readonly THREE.Vector3[], inner: readonly THREE.Vector3[]) => {
    const n = outer.length;
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      quadOut(mat, outer[i], outer[ni], inner[ni], inner[i]);
    }
  };
  const ringBandSmooth = (
    mat: MaterialKey,
    outer: ReadonlyArray<{ p: THREE.Vector3; n: THREE.Vector3 }>,
    inner: ReadonlyArray<{ p: THREE.Vector3; n: THREE.Vector3 }>
  ) => {
    const n = outer.length;
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const a = outer[i], c = outer[ni], d = inner[ni], e = inner[i];
      const tn = new THREE.Vector3().subVectors(c.p, a.p).cross(new THREE.Vector3().subVectors(d.p, a.p));
      if (tn.dot(n0) >= 0) b.addSmoothQuad(mat, a.p, c.p, d.p, e.p, a.n, c.n, d.n, e.n);
      else b.addSmoothQuad(mat, a.p, e.p, d.p, c.p, a.n, e.n, d.n, c.n);
    }
  };
  const fillFan = (mat: MaterialKey, center: THREE.Vector3, ring: readonly THREE.Vector3[]) => {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      triOut(mat, center, ring[i], ring[(i + 1) % n]);
    }
  };
  const fillFanSmooth = (
    mat: MaterialKey,
    center: { p: THREE.Vector3; n: THREE.Vector3 },
    ring: ReadonlyArray<{ p: THREE.Vector3; n: THREE.Vector3 }>
  ) => {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const c = ring[i], d = ring[(i + 1) % n];
      const tn = new THREE.Vector3().subVectors(c.p, center.p).cross(new THREE.Vector3().subVectors(d.p, center.p));
      if (tn.dot(n0) >= 0) b.addSmoothTri(mat, center.p, c.p, d.p, center.n, c.n, d.n);
      else b.addSmoothTri(mat, center.p, d.p, c.p, center.n, d.n, c.n);
    }
  };
  return { pt, ptN, n0, triOut, quadOut, mapLoop, mapLoopN, ringBand, ringBandSmooth, fillFan, fillFanSmooth };
}

export type CabinWindowShape = 'squircle' | 'rounded-rect' | 'oval' | 'porthole';

/** Crisp fuselage-conforming beveled rounded-rectangle ("squircle") / rounded-rect / porthole cabin windows!
 *  Every vertex hugs the true curved fuselage surface with a raised machined bezel, dark rubber gasket,
 *  chamfered inner metallic reveal, recessed glossy dark glass, and optional partially-pulled window shades!
 */
export function addWindowRow(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  zones: readonly DamageZone[],
  u0: number,
  u1: number,
  vPos: number,
  count: number,
  wZ: number,
  hY: number,
  glassMat: MaterialKey = 'air_cockpit_glass',
  oval = true,
  brokenSeed = 0,
  opts: {
    shape?: CabinWindowShape;
    shades?: boolean;
    bezelMat?: MaterialKey;
    cornerRatio?: number;
  } = {}
): void {
  const {
    shape = oval ? 'squircle' : 'rounded-rect',
    shades = oval,
    bezelMat = 'air_alu_polished',
    cornerRatio = shape === 'porthole' ? 0.96 : shape === 'oval' ? 0.88 : shape === 'squircle' ? 0.68 : 0.42,
  } = opts;
  const hw = wZ * 0.5;
  const hh = hY * 0.5;
  const cornerR = Math.min(hw, hh) * cornerRatio;
  const loop = roundedRectLoop2D(hw, hh, cornerR, 3, 2); // 20 smooth vertices with subdivided edges -> zero chord-pinch!
  const rng = createRng(brokenSeed + 303);

  for (const side of [-1, 1] as const) {
    for (let i = 0; i < count; i++) {
      const u = lerp(u0, u1, (i + 0.5) / count);
      if (evalDamageSDF(u, vPos, side, zones) < 0.16) continue;
      const shattered = brokenSeed > 0 && rng() < 0.14;
      const shadeFrac = shades && !shattered && rng() < 0.24 ? lerp(0.18, 0.58, rng()) : 0;
      const sp = makeSurfacePatchHelper(b, ev, u, vPos, side);

      // 1. Flush curved outer surround seam + slightly raised machined bezel lip
      const rOuter = sp.mapLoop(loop, 1.18, 1.16, 0.010);
      const rLip = sp.mapLoop(loop, 1.04, 1.03, 0.028);
      const rGlass = sp.mapLoop(loop, 0.86, 0.86, 0.015);

      sp.ringBand('air_rubber_seal', rOuter, rLip);
      // 2. Angled beveled metallic inner jamb reveal (catches crisp highlight matching 737 MAX ref!)
      sp.ringBand(bezelMat, rLip, rGlass);
      // 3. Curved smooth-shaded recessed dark glass pane (analytical fuselage normals -> zero radial faceting!)
      const paneMat = shattered ? 'interior_void' : glassMat;
      const rGlassN = sp.mapLoopN(loop, 0.86, 0.86, 0.015);
      const rMidN = sp.mapLoopN(loop, 0.44, 0.44, 0.016);
      sp.ringBandSmooth(paneMat, rGlassN, rMidN);
      sp.fillFanSmooth(paneMat, sp.ptN(0, 0, 0.016), rMidN);

      // 4. Optional pulled-down off-white inner cabin window shade tucked cleanly inside the top half!
      if (shadeFrac > 0) {
        const yCut = hh * 0.84 * (1 - 2 * shadeFrac);
        const shadePts = loop
          .map(([x, y]): [number, number] => [x * 0.83, Math.max(yCut, y * 0.83)])
          .filter(([, y], idx, arr) => y > yCut + 1e-4 || arr[(idx + 1) % arr.length][1] > yCut + 1e-4 || arr[(idx + arr.length - 1) % arr.length][1] > yCut + 1e-4);
        if (shadePts.length >= 3) {
          const sRing = shadePts.map(([x, y]) => sp.pt(x, y, 0.019));
          const sCenter = sp.pt(0, (hh * 0.82 + yCut) * 0.5, 0.019);
          sp.fillFan('air_window_shade', sCenter, sRing);
        }
      } else if (shattered) {
        // Tiny jagged glass corner shard
        sp.triOut(glassMat, rGlass[1], rGlass[4], rMidN[2].p);
      }
    }
  }
}

export type CabinDoorStyle = 'plug' | 'overwing' | 'cargo';

/** Realistic fuselage-conforming curved rounded-rectangle passenger plug door / overwing exit / C-47 cargo door!
 *  Every vertex projects onto the true curved fuselage manifold (ZERO flat corners poking out!), with generous
 *  pressurized fillet corners, crisp recessed rubber pressure-seal groove, curved multi-ring skin, recessed
 *  rounded-rect viewing porthole, chrome pull-out handle pocket, assist indicator & twin stainless hinges!
 */
export function addCabinDoor(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  zones: readonly DamageZone[],
  u: number,
  vCenter: number,
  side: 1 | -1,
  wZ: number,
  hY: number,
  pal: AircraftPalette,
  opts: {
    doorStyle?: CabinDoorStyle;
    /** Optional corner fillet ratio (default 0.44 of halfW, clamped for tall doors — matches 737 MAX ref!). */
    cornerRatio?: number;
  } = {}
): void {
  if (evalDamageSDF(u, vCenter, side, zones) < 0.22) return;
  const { doorStyle = hY < 1.25 && wZ < 0.72 ? 'overwing' : 'plug', cornerRatio = doorStyle === 'cargo' ? 0.22 : 0.46 } = opts;
  const hw = wZ * 0.5;
  const hh = hY * 0.5;
  const cornerR = Math.min(hw * cornerRatio, hh * 0.26);
  const loop = roundedRectLoop2D(hw, hh, cornerR, 4, 6); // 44 smooth vertices with subdivided straight sides -> ZERO cylinder chord-pinch!
  const sp = makeSurfacePatchHelper(b, ev, u, vCenter, side);

  // 1. Subtle flush outer doubler bezel + crisp recessed dark rubber pressure-seal groove (matches 737 MAX ref!)
  const rDoubler = sp.mapLoop(loop, 1.06, 1.03, 0.012);
  const rSeam = sp.mapLoop(loop, 1.018, 1.010, 0.022);
  const rEdge = sp.mapLoop(loop, 0.992, 0.994, 0.026);

  sp.ringBand(pal.dull, rDoubler, rSeam);
  sp.ringBand('air_rubber_seal', rSeam, rEdge);
  b.addTube('air_rubber_seal', [...rSeam, rSeam[0].clone()], 0.011, 5, false, false);

  // 2. Smoothly curved 3-ring rounded-rectangle aluminum plug door skin with analytical fuselage normals (100% silk-smooth!)
  const rEdgeN = sp.mapLoopN(loop, 0.992, 0.994, 0.026);
  const rMidAN = sp.mapLoopN(loop, 0.66, 0.66, 0.027);
  const rMidBN = sp.mapLoopN(loop, 0.33, 0.33, 0.028);
  sp.ringBandSmooth(pal.panel, rEdgeN, rMidAN);
  sp.ringBandSmooth(pal.panel, rMidAN, rMidBN);
  sp.fillFanSmooth(pal.panel, sp.ptN(0, 0, 0.028), rMidBN);

  // 3. Recessed rounded-rectangle viewing porthole(s) hugging the curved door skin!
  const addDoorWindow = (ox: number, oy: number, ww: number, wh: number) => {
    const wLoop = roundedRectLoop2D(ww * 0.5, wh * 0.5, Math.min(ww, wh) * 0.34, 3, 2);
    const wOut = sp.mapLoop(wLoop, 1.24, 1.20, 0.030, ox, oy);
    const wLip = sp.mapLoop(wLoop, 1.05, 1.04, 0.042, ox, oy);
    const wIn = sp.mapLoop(wLoop, 0.84, 0.84, 0.032, ox, oy);
    const wC = sp.pt(ox, oy, 0.032);
    sp.ringBand('air_rubber_seal', wOut, wLip);
    sp.ringBand(pal.polished, wLip, wIn);
    sp.fillFan('air_cockpit_glass', wC, wIn);
  };

  if (doorStyle === 'cargo') {
    // C-47 double paratroop door: crisp curved center vertical split seam + twin rounded-rect windows!
    const splitPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 10; s++) splitPts.push(sp.pt(0, lerp(-hh * 0.98, hh * 0.98, s / 10), 0.032));
    b.addTube('air_rubber_seal', splitPts, 0.011, 5, true, true);
    addDoorWindow(-wZ * 0.22, hY * 0.16, wZ * 0.26, hY * 0.24);
    addDoorWindow(wZ * 0.22, hY * 0.16, wZ * 0.26, hY * 0.24);
  } else if (doorStyle === 'overwing') {
    // Sleek compact overwing emergency exit: aligned rounded squircle passenger window + small top pull latch
    addDoorWindow(0, hY * 0.12, wZ * 0.52, hY * 0.36);
    const hLoop = roundedRectLoop2D(wZ * 0.12, hY * 0.038, 0.016, 2);
    sp.fillFan('air_alu_dark', sp.pt(0, hY * 0.38, 0.033), sp.mapLoop(hLoop, 1, 1, 0.033, 0, hY * 0.38));
    sp.fillFan(pal.polished, sp.pt(0, hY * 0.38, 0.038), sp.mapLoop(hLoop, 0.65, 0.50, 0.038, 0, hY * 0.38));
  } else {
    // Main L1/L2/R1/R2 passenger boarding plug door: centered rounded squircle porthole + recessed handle pocket + hinges!
    addDoorWindow(0, hY * 0.24, Math.min(0.32, wZ * 0.38), Math.min(0.40, hY * 0.23));
    const hx = -wZ * 0.27;
    const hy = -hY * 0.04;
    const hLoop = roundedRectLoop2D(wZ * 0.085, hY * 0.082, 0.026, 2);
    const hOut = sp.mapLoop(hLoop, 1.18, 1.14, 0.031, hx, hy);
    const hIn = sp.mapLoop(hLoop, 0.96, 0.96, 0.036, hx, hy);
    sp.ringBand(pal.seam, hOut, hIn);
    sp.fillFan('air_alu_dark', sp.pt(hx, hy, 0.036), hIn);
    // Satin-chrome pull-out T-bar lever + tiny push-button latch
    const leverPts = [sp.pt(hx, hy - hY * 0.055, 0.043), sp.pt(hx, hy + hY * 0.055, 0.043)];
    b.addTube(pal.polished, leverPts, 0.018, 6, true, true);
    const btnPt = sp.pt(hx, hy + hY * 0.095, 0.037);
    b.addSphere('air_beacon_red', 0.018, 6, 5, btnPt.x, btnPt.y, btnPt.z);
    // Twin curved stainless hinge knuckles along forward (+dx) door edge + sleek top/bottom assist-bar marks
    for (const ky of [-0.28, 0.28]) {
      const k0 = sp.pt(hw * 0.92, hY * ky - 0.045, 0.033);
      const k1 = sp.pt(hw * 0.92, hY * ky + 0.045, 0.033);
      b.addTube(pal.polished, [k0, k1], 0.016, 6, true, true);
    }
    // Subtle rounded hinge-flap accent band at very top & bottom of 737 plug door
    for (const fy of [-0.42, 0.42]) {
      const fPts: THREE.Vector3[] = [];
      for (let s = 0; s <= 4; s++) fPts.push(sp.pt(lerp(-hw * 0.56, hw * 0.56, s / 4), hY * fy, 0.031));
      b.addTube('air_alu_seam', fPts, 0.008, 4, true, true);
    }
  }
}

/** Adds sleek external airframe micro-details: pitot probes, AOA vanes, VHF blade antennas, SATCOM dome, beacon & APU! */
export function addAirframeAvionics(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  zones: readonly DamageZone[],
  pal: AircraftPalette,
  opts: { pitotU?: number; vhfUs?: number[]; satcomU?: number | null; beaconU?: number | null; apu?: boolean } = {}
): void {
  const { pitotU = 0.89, vhfUs = [], satcomU = null, beaconU = null, apu = false } = opts;
  // Twin L-shaped pitot tubes + AOA vane + TAT probe on both sides of nose (Boeing 737 ref!)
  for (const side of [-1, 1] as const) {
    if (evalDamageSDF(pitotU, 0.50, side, zones) > 0.2) {
      for (const dv of [0.46, 0.52]) {
        const p = ev.evalPt(pitotU, dv, side);
        b.addBox(pal.dull, 0.02, 0.055, 0.09, p.x + side * 0.01, p.y, p.z);
        b.addTube(pal.polished, [v3(p.x + side * 0.01, p.y, p.z), v3(p.x + side * 0.14, p.y, p.z), v3(p.x + side * 0.14, p.y, p.z + 0.24)], 0.011, 4, true, true);
      }
      // Small black TAT/AOA probe vane
      const pa = ev.evalPt(pitotU + 0.012, 0.41, side);
      b.addCylinder('air_gunmetal', 0.036, 0.042, 0.06, 6, pa.x + side * 0.02, pa.y, pa.z);
    }
  }
  // Swept dorsal/ventral VHF sharkfin blade antennas
  for (const vu of vhfUs) {
    if (inRaceTunnelCore(vu, zones, 1.05)) continue;
    const p = ev.evalPt(vu, 1.0, 1);
    b.pushTransform([0, p.y + 0.20, p.z], [-0.42, 0, 0]);
    b.addBox(pal.skinA, 0.04, 0.44, 0.34);
    b.popMatrix();
  }
  // Sleek dorsal SATCOM Wi-Fi radome hump
  if (satcomU && !inRaceTunnelCore(satcomU, zones, 1.1)) {
    const p = ev.evalPt(satcomU, 1.0, 1);
    b.addSphere(pal.skinA, 0.62, 12, 8, 0, p.y + 0.04, p.z, 0.92, 0.42, 2.35);
  }
  // Dorsal red anti-collision beacon dome
  if (beaconU && !inRaceTunnelCore(beaconU, zones, 1.05)) {
    const p = ev.evalPt(beaconU, 1.0, 1);
    b.addCylinder(pal.polished, 0.08, 0.10, 0.04, 8, 0, p.y + 0.02, p.z);
    b.addSphere('air_beacon_red', 0.068, 8, 6, 0, p.y + 0.06, p.z);
  }
  // Metallic APU exhaust pipe sticking out of tailcone tip
  if (apu) {
    const pt = ev.sampleStation(0.0);
    b.pushTransform([0, pt.cy, pt.z - 0.16], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_exhaust_hot', Math.max(0.14, pt.rx * 0.85), Math.max(0.16, pt.rx * 0.95), 0.42, 12);
    b.addCylinder('interior_void', Math.max(0.11, pt.rx * 0.68), Math.max(0.11, pt.rx * 0.68), 0.46, 10);
    b.popMatrix();
  }
}

export function addRoundel(b: MeshBatcher, pos: THREE.Vector3, rot: [number, number, number], r: number): void {
  b.pushTransform([pos.x, pos.y, pos.z], rot);
  b.addCylinder('air_roundel_blue', r, r, 0.02, 20, 0, 0, 0);
  b.addCylinder('air_white', r * 0.64, r * 0.64, 0.028, 18, 0, 0.004, 0);
  b.addCylinder('air_roundel_red', r * 0.30, r * 0.30, 0.036, 14, 0, 0.008, 0);
  b.popMatrix();
}

export function addDanglingCable(
  b: MeshBatcher,
  a: THREE.Vector3,
  c: THREE.Vector3,
  sag: number,
  radius = 0.022,
  mat: MaterialKey = 'steel_cable'
): void {
  b.addTube(mat, catenaryPoints(a, c, sag, 8), radius, 4, true, true);
}

/** Individual contoured airline seats (angled backrest, headrest bolster, armrest dividers & floor rails!). */
export function addCabinSeats(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  zones: readonly DamageZone[],
  u0: number,
  u1: number,
  floorV: number,
  rows: number,
  seatMat: MaterialKey,
  frameMat: MaterialKey,
  perSide = 2
): void {
  const rng = createRng(808);
  for (let i = 0; i < rows; i++) {
    const u = lerp(u0, u1, (i + 0.5) / rows);
    if (inRaceTunnelCore(u, zones, 0.96)) continue;
    // Only emit seats visible near a breach (keeps triangles super lean!)
    let near = false;
    for (const z of zones) {
      if (Math.abs(u - z.u) < z.ru * 2.2) { near = true; break; }
    }
    if (!near && i > 1 && i < rows - 2) continue;
    const edge = ev.evalPt(u, floorV, 1);
    const maxW = Math.abs(edge.x) * 0.84;
    if (maxW < 0.72) continue;
    const aisle = 0.32;
    const seatW = (maxW - aisle) / perSide;
    for (const side of [-1, 1] as const) {
      for (let s = 0; s < perSide; s++) {
        const sx = side * (aisle + seatW * (s + 0.5));
        const tilt = (rng() - 0.5) * 0.08;
        b.pushTransform([sx, edge.y + 0.36, edge.z], [0, tilt, 0]);
        b.addBox(seatMat, seatW * 0.88, 0.13, 0.44);
        b.pushTransform([0, 0.34, -0.18], [-0.18, 0, 0]);
        b.addBox(seatMat, seatW * 0.86, 0.58, 0.11);
        b.addBox('air_alu_panel', seatW * 0.62, 0.15, 0.04, 0, 0.22, 0.06); // headrest antimacassar!
        b.popMatrix();
        b.addBox(frameMat, 0.04, 0.28, 0.06, -seatW * 0.36, -0.20, 0);
        b.addBox(frameMat, 0.04, 0.28, 0.06, seatW * 0.36, -0.20, 0);
        b.addBox('air_alu_dark', 0.04, 0.05, 0.38, seatW * 0.44, 0.16, -0.02); // armrest
        b.popMatrix();
      }
    }
  }
}

/** Legacy helper kept as a thin surface-aligned decal pane if needed. */
export function addSurfaceWindshield(
  b: MeshBatcher,
  evalPt: (u: number, v: number, side: 1 | -1) => Vec3,
  panes: Array<{ u: number; v: number; w: number; h: number }>,
  glassMat: MaterialKey = 'air_cockpit_glass',
  frameMat: MaterialKey = 'air_alu_dark',
  outOffset = 0.03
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
      if (side > 0) outN.negate();
      outN.normalize();
      const up = tv.clone().addScaledVector(outN, -tv.dot(outN)).normalize();
      const right = new THREE.Vector3().crossVectors(up, outN).normalize();
      m.makeBasis(right, up, outN);
      euler.setFromRotationMatrix(m);
      b.pushTransform([p.x + outN.x * outOffset, p.y + outN.y * outOffset, p.z + outN.z * outOffset], [euler.x, euler.y, euler.z]);
      b.addBox(frameMat, pn.w + 0.07, pn.h + 0.07, 0.03);
      b.addBox(glassMat, pn.w, pn.h, 0.05);
      b.popMatrix();
    }
  }
}
