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
        if (cross > 0.005) {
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
  } = opts;

  const toV3 = (u: number, v: number, side: 1 | -1, push: number): THREE.Vector3 => {
    const p = ev.evalPt(u, v, side);
    const n = ev.evalNormal(u, v, side);
    return v3(p.x + n.x * push, p.y + n.y * push, p.z + n.z * push);
  };

  const addQuadOut = (mat: MaterialKey, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3, refN: THREE.Vector3) => {
    const triN = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    if (triN.dot(refN) >= 0) b.addFlatQuad(mat, a, c, d, e);
    else b.addFlatQuad(mat, a, e, d, c);
  };

  for (const side of [-1, 1] as const) {
    // Smooth dark interior backing cavity strip directly behind the whole windshield band (strictly inside fuselage!)
    for (let pi = 0; pi < panes.length; pi++) {
      const pn = panes[pi];
      const o0 = toV3(pn.bl[0], pn.bl[1], side, 0.028);
      const o1 = toV3(pn.br[0], pn.br[1], side, 0.028);
      const o2 = toV3(pn.tr[0], pn.tr[1], side, 0.028);
      const o3 = toV3(pn.tl[0], pn.tl[1], side, 0.028);

      const center = o0.clone().add(o1).add(o2).add(o3).multiplyScalar(0.25);
      // Uniform slim aluminum pillar inset (so glass panes stay large, bold & iconic, NEVER buried!)
      const insetFrac = 0.085;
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

      // Deeply recessed inner glass plane corners (clamped cleanly so glass never crosses opposite side!)
      const effDepth = Math.min(depth, 0.14);
      const g0 = f0.clone().addScaledVector(avgN, -effDepth);
      const g1 = f1.clone().addScaledVector(avgN, -effDepth);
      const g2 = f2.clone().addScaledVector(avgN, -effDepth);
      const g3 = f3.clone().addScaledVector(avgN, -effDepth);

      const outerLoop = [o0, o1, o2, o3];
      const rimLoop = [f0, f1, f2, f3];
      const glassLoop = [g0, g1, g2, g3];

      // 4 crisp painted structural bezel bars + 4 deep dark beveled recess jamb walls + chrome inner trim bead!
      // NEVER expand across neighboring panes — adjacent panes share exact o1==next.o0, o2==next.o3!
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        addQuadOut(frameMat, outerLoop[k], outerLoop[kn], rimLoop[kn], rimLoop[k], avgN);
        const edgeMid = rimLoop[k].clone().add(rimLoop[kn]).multiplyScalar(0.5);
        const inward = center.clone().sub(edgeMid).normalize();
        addQuadOut(k === 0 ? 'air_cockpit_dash' : 'air_alu_dark', rimLoop[k], rimLoop[kn], glassLoop[kn], glassLoop[k], inward);
        b.addTube(pal.polished, [rimLoop[k], rimLoop[kn]], Math.max(0.010, collarWidth * 0.14), 4, false, false);
        b.addTube(frameMat, [outerLoop[k], outerLoop[kn]], Math.max(0.022, collarWidth * 0.34), 4, false, false);
      }

      // Perimeter apron skirt computed strictly outward perpendicular to each outer edge (seals the +0.005 cell pad, zero bleed!)
      const addApron = (uvA: [number, number], uvB: [number, number], ptA: THREE.Vector3, ptB: THREE.Vector3, du: number, dv: number) => {
        const qA = toV3(clamp(uvA[0] + du, 0.02, 0.996), clamp(uvA[1] + dv, 0.02, 1.0), side, 0.012);
        const qB = toV3(clamp(uvB[0] + du, 0.02, 0.996), clamp(uvB[1] + dv, 0.02, 1.0), side, 0.012);
        addQuadOut(frameMat, qA, qB, ptB, ptA, avgN);
      };
      const padEdge = (uvA: [number, number], uvB: [number, number], ptA: THREE.Vector3, ptB: THREE.Vector3, dist: number) => {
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
        addApron(uvA, uvB, ptA, ptB, nu * dist * 0.55, nv * dist);
      };
      padEdge(pn.bl, pn.br, o0, o1, 0.036); // lower sill skirt
      padEdge(pn.tl, pn.tr, o3, o2, 0.038); // upper brow skirt
      if (pi === panes.length - 1) padEdge(pn.br, pn.tr, o1, o2, 0.034); // rear aft pillar skirt

      // Glossy slanted deeply-recessed dark glass pane (with opaque dark interior shadow backing behind it!)
      const isBroken = side > 0 ? pn.brokenPort : pn.brokenStbd;
      if (!isBroken) {
        addQuadOut(glassMat, g0, g1, g2, g3, avgN);
      } else {
        addQuadOut('interior_void', g0, g1, g2, g3, avgN);
        const mid01 = g0.clone().lerp(g1, 0.34);
        const mid03 = g0.clone().lerp(g3, 0.48);
        b.addFlatTri(glassMat, g0, mid01, mid03);
      }

      // Articulated black windshield wiper arm & blade resting flush along lower glass sill
      if (pn.wiper) {
        const pivot = f0.clone().lerp(f1, 0.14).addScaledVector(avgN, -effDepth * 0.35);
        const elbow = f0.clone().lerp(f1, 0.62).addScaledVector(f3.clone().sub(f0), 0.16).addScaledVector(avgN, -effDepth * 0.62);
        const blade = f0.clone().lerp(f1, 0.90).addScaledVector(f3.clone().sub(f0), 0.22).addScaledVector(avgN, -effDepth * 0.68);
        b.addTube('air_gunmetal', [pivot, elbow, blade], 0.015, 4, true, true);
      }

      // Optional iconic 737/ATR eyebrow window right above pane 1, hugging the upper windshield brow tightly!
      if (eyebrows && pi === 1) {
        const eb0 = toV3(lerp(pn.tl[0], pn.tr[0], 0.14) - 0.004, clamp(lerp(pn.tl[1], pn.tr[1], 0.14) + 0.030, 0, 0.95), side, 0.026);
        const eb1 = toV3(lerp(pn.tl[0], pn.tr[0], 0.86) - 0.004, clamp(lerp(pn.tl[1], pn.tr[1], 0.86) + 0.030, 0, 0.95), side, 0.026);
        const eb2 = toV3(lerp(pn.tl[0], pn.tr[0], 0.82) - 0.010, clamp(lerp(pn.tl[1], pn.tr[1], 0.82) + 0.068, 0, 0.96), side, 0.026);
        const eb3 = toV3(lerp(pn.tl[0], pn.tr[0], 0.18) - 0.010, clamp(lerp(pn.tl[1], pn.tr[1], 0.18) + 0.068, 0, 0.96), side, 0.026);
        b.addTube(pal.polished, [eb0, eb1, eb2, eb3, eb0], 0.013, 4, false, false);
        addQuadOut(glassMat, eb0, eb1, eb2, eb3, avgN);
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
    /** Wide paddle-chord ratio (default 0.145). */
    chordMul?: number;
  } = {}
): void {
  const {
    spinnerLen = radius * 0.34,
    spinnerR = radius * 0.17,
    bentSeed = 0,
    yawOffset = 0.32,
    scimitar = false,
    exposedHub = false,
    chordMul = 0.145,
  } = opts;
  const rng = createRng(bentSeed + 911);
  b.pushTransform([hubPos.x, hubPos.y, hubPos.z], [0, 0, yawOffset]);

  if (exposedHub) {
    // Classic WW1 Sopwith Camel bolted steel hub flange (8 bolts!)
    b.pushTransform([0, 0, 0.04], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_alu_polished', spinnerR * 0.78, spinnerR * 0.84, 0.12, 16);
    b.addCylinder('air_gunmetal', spinnerR * 0.36, spinnerR * 0.36, 0.15, 10);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      b.addCylinder('air_gunmetal', spinnerR * 0.08, spinnerR * 0.08, 0.14, 5, Math.cos(a) * spinnerR * 0.58, 0.01, Math.sin(a) * spinnerR * 0.58);
    }
    b.popMatrix();
  } else {
    // Smooth 20-seg parabolic nose spinner cone pointing +Z with backing plate ring
    b.pushTransform([0, 0, -spinnerLen * 0.25], [Math.PI * 0.5, 0, 0]);
    b.addLathe(
      spinnerMat,
      [
        [spinnerR * 0.94, 0],
        [spinnerR * 1.02, spinnerLen * 0.18],
        [spinnerR * 0.92, spinnerLen * 0.44],
        [spinnerR * 0.68, spinnerLen * 0.70],
        [spinnerR * 0.34, spinnerLen * 0.90],
        [0.01, spinnerLen],
      ],
      20,
      true,
      false
    );
    b.addCylinder('air_alu_seam', spinnerR * 1.03, spinnerR * 1.03, 0.025, 20, 0, spinnerLen * 0.06, 0);
    b.popMatrix();
  }

  // True lofted twisted NACA-airfoil paddle / scimitar blades!
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const isBent = bentSeed > 0 && rng() < 0.52;
    const bendDir = isBent ? (rng() < 0.5 ? -1 : 1) * lerp(0.16, 0.38, rng()) : 0;
    const lenMul = isBent && rng() < 0.22 ? lerp(0.62, 0.84, rng()) : 1.0;
    b.pushTransform([0, 0, 0], [0, 0, a]);

    // Cylindrical steel blade-root retention cuff collar
    b.addCylinder('air_gunmetal', spinnerR * 0.24, spinnerR * 0.29, radius * 0.14, 8, 0, spinnerR * 0.82, 0);

    const buildBladeSpan = (mat: MaterialKey, t0: number, t1: number, steps: number) => {
      const rings: Vec3[][] = [];
      for (let s = 0; s <= steps; s++) {
        const t = lerp(t0, t1, s / steps);
        const r = lerp(spinnerR * 0.72, radius * lenMul, t);
        // Wide authentic Hamilton Standard paddle planform (rounded tip!)
        const chordEnv = Math.sin(Math.pow(clamp(t, 0.04, 0.999), 0.58) * Math.PI * 0.94);
        const chord = radius * chordMul * Math.max(0.28, chordEnv);
        const thick = lerp(0.26, 0.09, t);
        const pitch = lerp(0.76, 0.24, t); // 43 deg at root -> 14 deg at tip!
        const sweepX = scimitar ? -Math.pow(t, 2.2) * radius * 0.18 + Math.sin(t * Math.PI) * radius * 0.04 : 0;
        const curlZ = t > 0.48 ? Math.pow(t - 0.48, 2) * radius * bendDir * 2.1 : 0;
        const prof = nacaAirfoilRing(chord, thick, 0.02, 10);
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        // Reverse order for upward +Y loft -> outward normals!
        const pts: Vec3[] = [];
        for (let k = prof.length - 1; k >= 0; k--) {
          const [pz, py] = prof[k];
          pts.push({
            x: sweepX + pz * cp - py * sp,
            y: r,
            z: curlZ + pz * sp + py * cp,
          });
        }
        rings.push(pts);
      }
      b.addLoftRings(mat, rings, true, true, t0 <= 0.01, t1 >= 0.99, mat, mat);
    };

    if (lenMul > 0.95) {
      buildBladeSpan(bladeMat, 0.0, 0.88, 6);
      buildBladeSpan(tipMat, 0.87, 1.0, 2);
    } else {
      buildBladeSpan(bladeMat, 0.0, 1.0, 6);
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
  // Main painted oleo cylinder + mirror-chrome telescoping piston
  b.addCylinder(strutMat, wheelR * 0.18, wheelR * 0.16, strutLen * 0.64, 10, 0, -strutLen * 0.32, 0);
  b.addCylinder('air_alu_polished', wheelR * 0.125, wheelR * 0.125, strutLen * 0.44, 10, 0, -strutLen * 0.78, 0);
  // Collars & articulated V-shaped torque scissor link (rear of strut!)
  b.addCylinder('air_alu_seam', wheelR * 0.21, wheelR * 0.21, strutLen * 0.06, 10, 0, -strutLen * 0.58, 0);
  const sTop = v3(0, -strutLen * 0.56, -wheelR * 0.14);
  const sMid = v3(0, -strutLen * 0.74, -wheelR * 0.52);
  const sBot = v3(0, -strutLen * 0.92, -wheelR * 0.12);
  b.addTube(strutMat, [sTop, sMid, sBot], wheelR * 0.048, 5, true, true);
  // Diagonal A-frame drag brace & retraction hydraulic actuator
  for (const dx of [-1, 1]) {
    b.addTube(strutMat, [v3(dx * wheelR * 0.24, -strutLen * 0.08, strutLen * 0.48), v3(0, -strutLen * 0.56, 0)], wheelR * 0.055, 5);
  }
  b.addTube('air_alu_polished', [v3(wheelR * 0.18, -strutLen * 0.18, strutLen * 0.26), v3(wheelR * 0.12, -strutLen * 0.42, 0.05)], wheelR * 0.036, 4);

  const xs = wheels === 2 ? [-(wheelW * 0.68 + wheelR * 0.16), wheelW * 0.68 + wheelR * 0.16] : [0];
  if (wheels === 2) {
    b.pushTransform([0, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    b.addCylinder(strutMat, wheelR * 0.13, wheelR * 0.13, Math.abs(xs[1]) * 2.15, 10);
    b.popMatrix();
  }
  for (const wx of xs) {
    b.pushTransform([wx, -strutLen, 0], [0, 0, Math.PI * 0.5]);
    // Plump sculpted 20-seg radial tire lathe profile
    b.addLathe(
      tireMat,
      [
        [wheelR * 0.48, -wheelW * 0.46],
        [wheelR * 0.78, -wheelW * 0.50],
        [wheelR * 0.96, -wheelW * 0.36],
        [wheelR, -wheelW * 0.18],
        [wheelR, wheelW * 0.18],
        [wheelR * 0.96, wheelW * 0.36],
        [wheelR * 0.78, wheelW * 0.50],
        [wheelR * 0.48, wheelW * 0.46],
      ],
      20,
      false,
      false
    );
    // Deep recessed alloy wheel hub + dark brake drum + center axle cap
    b.addCylinder(hubMat, wheelR * 0.50, wheelR * 0.50, wheelW * 0.68, 14);
    b.addCylinder('air_gunmetal', wheelR * 0.36, wheelR * 0.36, wheelW * 0.76, 12);
    b.addCylinder('air_alu_polished', wheelR * 0.16, wheelR * 0.16, wheelW * 0.86, 10);
    b.popMatrix();
  }
  b.popMatrix();
}

/** Crisp surface-normal-aligned beveled oval/rounded-rect passenger windows! */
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
  brokenSeed = 0
): void {
  const m = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const rng = createRng(brokenSeed + 303);
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < count; i++) {
      const u = lerp(u0, u1, (i + 0.5) / count);
      if (evalDamageSDF(u, vPos, side, zones) < 0.16) continue;
      const p = ev.evalPt(u, vPos, side);
      const pv = ev.evalPt(u, clamp(vPos + 0.02, 0, 1), side);
      const outN = ev.evalNormal(u, vPos, side);
      const up = v3(pv.x - p.x, pv.y - p.y, pv.z - p.z).addScaledVector(outN, 0);
      up.addScaledVector(outN, -up.dot(outN)).normalize();
      const right = new THREE.Vector3().crossVectors(up, outN).normalize();
      m.makeBasis(right, up, outN);
      euler.setFromRotationMatrix(m);

      const shattered = brokenSeed > 0 && rng() < 0.14;
      b.pushTransform([p.x + outN.x * 0.018, p.y + outN.y * 0.018, p.z + outN.z * 0.018], euler);
      if (oval) {
        b.pushTransform([0, 0, 0], [Math.PI * 0.5, 0, 0], [wZ / hY, 1, 1]);
        b.addCylinder('air_alu_seam', hY * 0.56, hY * 0.56, 0.026, 12);
        b.addCylinder('air_alu_polished', hY * 0.49, hY * 0.49, 0.036, 12);
        b.addCylinder(shattered ? 'interior_void' : glassMat, hY * 0.42, hY * 0.42, 0.048, 12);
        b.popMatrix();
      } else {
        b.addBox('air_alu_seam', wZ + 0.06, hY + 0.06, 0.026);
        b.addBox(shattered ? 'interior_void' : glassMat, wZ, hY, 0.048);
      }
      b.popMatrix();
    }
  }
}

/** Realistic contoured passenger boarding door / overwing exit with seam frame, handle & porthole! */
export function addCabinDoor(
  b: MeshBatcher,
  ev: FuselageEvaluator,
  zones: readonly DamageZone[],
  u: number,
  vCenter: number,
  side: 1 | -1,
  wZ: number,
  hY: number,
  pal: AircraftPalette
): void {
  if (evalDamageSDF(u, vCenter, side, zones) < 0.22) return;
  const p = ev.evalPt(u, vCenter, side);
  const pv = ev.evalPt(u, clamp(vCenter + 0.04, 0, 1), side);
  const outN = ev.evalNormal(u, vCenter, side);
  const up = v3(pv.x - p.x, pv.y - p.y, pv.z - p.z);
  up.addScaledVector(outN, -up.dot(outN)).normalize();
  const right = new THREE.Vector3().crossVectors(up, outN).normalize();
  const m = new THREE.Matrix4().makeBasis(right, up, outN);
  const euler = new THREE.Euler().setFromRotationMatrix(m);
  b.pushTransform([p.x + outN.x * 0.02, p.y + outN.y * 0.02, p.z + outN.z * 0.02], euler);
  b.addBox(pal.seam, wZ + 0.06, hY + 0.06, 0.022);
  b.addBox(pal.panel, wZ, hY, 0.036);
  // Chrome recessed pull handle & tiny oval viewing porthole
  b.addBox('air_alu_dark', wZ * 0.14, hY * 0.18, 0.048, -side * wZ * 0.30, -hY * 0.04, 0);
  b.addBox(pal.polished, wZ * 0.06, hY * 0.14, 0.056, -side * wZ * 0.30, -hY * 0.04, 0);
  b.pushTransform([0, hY * 0.26, 0.01], [Math.PI * 0.5, 0, 0], [0.72, 1, 1]);
  b.addCylinder('air_cockpit_glass', hY * 0.095, hY * 0.095, 0.042, 10);
  b.popMatrix();
  b.popMatrix();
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
