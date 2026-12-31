/*==========================================================================================================================================
                                                          WINDREGIME.JS
==========================================================================================================================================*/
// Time-varying prevailing-wind regimes for aeolian erosion & Rock Studio 2.0 real-time simulation.
// Exact port of Reference-5079e133-TerrainStudio/src/erosion/wind-regime.js.
//
// Real desert and mountain wind fields are rarely locked to a single compass
// bearing over geological timescales: synoptic weather systems, seasonal
// monsoons, and diurnal mountain-valley circulations sweep the wind across a
// directional sector or full wind rose. When a single fixed vector is used,
// only one windward face is abraded while opposite faces remain permanently
// sheltered. This module provides a deterministic, continuous wind-direction
// schedule shared by:
//   - the real-time Rock Studio 2.0 3D SDF wind simulation stepper,
//   - the 3D SDF particle wind erosion pass (`erodeSdfWithWind`), and
//   - the Wind Flow Debug vector-field overlay.

export const WIND_SHIFT_MODES = Object.freeze({
  FIXED: 0,
  VARIABLE: 1,
  SECTORS: 2,
  ROTATE: 3,
});

const MODE_BY_NAME = Object.freeze({
  '0': WIND_SHIFT_MODES.FIXED,
  fixed: WIND_SHIFT_MODES.FIXED,
  steady: WIND_SHIFT_MODES.FIXED,
  none: WIND_SHIFT_MODES.FIXED,
  '1': WIND_SHIFT_MODES.VARIABLE,
  variable: WIND_SHIFT_MODES.VARIABLE,
  oscillate: WIND_SHIFT_MODES.VARIABLE,
  seasonal: WIND_SHIFT_MODES.VARIABLE,
  '2': WIND_SHIFT_MODES.SECTORS,
  sectors: WIND_SHIFT_MODES.SECTORS,
  fronts: WIND_SHIFT_MODES.SECTORS,
  multimodal: WIND_SHIFT_MODES.SECTORS,
  '3': WIND_SHIFT_MODES.ROTATE,
  rotate: WIND_SHIFT_MODES.ROTATE,
  rose: WIND_SHIFT_MODES.ROTATE,
  all: WIND_SHIFT_MODES.ROTATE,
});

const NAME_BY_MODE = Object.freeze({
  [WIND_SHIFT_MODES.FIXED]: 'fixed',
  [WIND_SHIFT_MODES.VARIABLE]: 'variable',
  [WIND_SHIFT_MODES.SECTORS]: 'sectors',
  [WIND_SHIFT_MODES.ROTATE]: 'rotate',
});

// Eight compass sectors relative to the prevailing azimuth (degrees).
const ROSE_SECTOR_CENTRES_DEG = Object.freeze([-180, -135, -90, -45, 0, 45, 90, 135]);

// Total integer quota units per full weather-pattern cycle in the variable
// and weather-fronts regimes (32 spells per cycle). Using integer quotas
// guarantees every compass sector gets its exact share of every cycle rather
// than relying on short pseudo-random runs that can starve opposite faces.
const REGIME_QUOTA_TOTAL = 32;

// Base integer spell quotas corresponding to ROSE_SECTOR_CENTRES_DEG:
//   [-180, -135, -90, -45, 0, +45, +90, +135]
// Variable wind rose: prevailing bias (0° gets 6/32 ≈ 19%) with balanced
// cross-winds (±45°/±90° get 4/32 each = 12.5%), oblique reversals (±135°
// get 3/32 each ≈ 9.4%) and full reversals (-180° gets 4/32 = 12.5%).
const VARIABLE_BASE_QUOTAS = Object.freeze([4, 3, 4, 4, 6, 4, 4, 3]);
// Weather fronts: bimodal primary + opposite reversal with frontal cross-winds.
const SECTORS_BASE_QUOTAS = Object.freeze([5, 3, 4, 3, 6, 3, 4, 4]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function finite(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function hash11(x) {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Normalise a mode identifier (numeric slider value or string name) to one of
 * `'fixed' | 'variable' | 'sectors' | 'rotate'`.
 */
export function normalizeWindShiftMode(mode) {
  if (typeof mode === 'string') {
    const key = mode.trim().toLowerCase();
    if (key in MODE_BY_NAME) return NAME_BY_MODE[MODE_BY_NAME[key]];
    const asNum = Number(key);
    if (Number.isFinite(asNum)) return NAME_BY_MODE[clamp(Math.round(asNum), 0, 3)];
    return 'variable';
  }
  if (Number.isFinite(mode)) {
    return NAME_BY_MODE[clamp(Math.round(mode), 0, 3)];
  }
  return 'variable';
}

export function windShiftModeValue(mode) {
  const name = normalizeWindShiftMode(mode);
  return MODE_BY_NAME[name] ?? WIND_SHIFT_MODES.VARIABLE;
}

export function windShiftModeLabel(mode) {
  switch (normalizeWindShiftMode(mode)) {
    case 'fixed': return 'Fixed prevailing wind';
    case 'variable': return 'Variable wind rose';
    case 'sectors': return 'Shifting weather fronts';
    case 'rotate': return 'Full 360° wind rose';
    default: return 'Variable wind rose';
  }
}

/** Wrap any angle in degrees into `[-180, 180)`. */
export function normalizeWindAzimuthDeg(deg) {
  const d = finite(deg, 0);
  let w = ((d + 180) % 360 + 360) % 360 - 180;
  if (Object.is(w, -0)) w = 0;
  return w;
}

/** Shortest signed angular difference `b - a` in degrees (`[-180, 180)`). */
export function windAngleDeltaDeg(aDeg, bDeg) {
  return normalizeWindAzimuthDeg(finite(bDeg, 0) - finite(aDeg, 0));
}

function smoothstep01(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

function smootherstep01(t) {
  const u = clamp(t, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

function shiftSpreadDeg(params = {}) {
  const raw = params.windShiftRange ?? params.shiftRangeDeg ?? params.directionSpreadDeg ?? 180;
  return clamp(finite(raw, 180), 0, 180);
}

function shiftSeed(params = {}) {
  return finite(params.seed ?? params.windSeed, 1337);
}

/**
 * Integer spell quotas for the 8 compass sectors `[-180, -135, -90, -45, 0, +45, +90, +135]`,
 * scaled to the configured directional spread so narrow spreads collapse cleanly
 * onto the allowed sectors while full spreads (`180°`) use the balanced 8-sector rose.
 */
function sectorQuotasForRegime(mode, spreadDeg) {
  const base = mode === 'sectors' ? SECTORS_BASE_QUOTAS : VARIABLE_BASE_QUOTAS;
  if (spreadDeg >= 168) return [...base];
  if (spreadDeg <= 1e-3) return [0, 0, 0, 0, REGIME_QUOTA_TOTAL, 0, 0, 0];

  const rawWeights = ROSE_SECTOR_CENTRES_DEG.map((centre, i) => {
    const absC = Math.abs(centre);
    if (absC <= spreadDeg) return base[i];
    const falloff = 1 - clamp((absC - spreadDeg) / 45, 0, 1);
    return base[i] * falloff;
  });
  const totalW = rawWeights.reduce((acc, v) => acc + v, 0) || 1;
  const scaled = rawWeights.map((w) => (w / totalW) * REGIME_QUOTA_TOTAL);
  const quotas = scaled.map((v) => Math.floor(v));
  let remainder = REGIME_QUOTA_TOTAL - quotas.reduce((acc, v) => acc + v, 0);
  const order = scaled
    .map((v, i) => ({ i, frac: v - quotas[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    quotas[order[k % order.length].i] += 1;
  }
  return quotas;
}

/**
 * Relative wind-rose weights across the 8 compass sectors `[-180..+135]`
 * (normalised to sum to 1). Exposed so tests and UI diagnostics can inspect
 * the directional coverage of a regime.
 */
export function windRoseWeightsDeg(params = {}) {
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = shiftSpreadDeg(params);
  if (mode === 'fixed' || spread <= 1e-4) {
    return ROSE_SECTOR_CENTRES_DEG.map((deg) => ({
      offsetDeg: deg,
      weight: deg === 0 ? 1 : 0,
    }));
  }
  if (mode === 'rotate') {
    const scale = spread / 180;
    const raw = ROSE_SECTOR_CENTRES_DEG.map((deg) => (Math.abs(deg) <= spread + 22.5 ? 1 : 0));
    const sum = raw.reduce((a, b) => a + b, 0) || 1;
    return ROSE_SECTOR_CENTRES_DEG.map((deg, i) => ({
      offsetDeg: deg * scale,
      weight: raw[i] / sum,
    }));
  }
  const quotas = sectorQuotasForRegime(mode, spread);
  const sum = quotas.reduce((a, b) => a + b, 0) || 1;
  return ROSE_SECTOR_CENTRES_DEG.map((deg, i) => ({
    offsetDeg: deg,
    weight: quotas[i] / sum,
  }));
}

/**
 * Build the deterministic 32-spell directional schedule (offsets in degrees
 * from the prevailing azimuth) for a weather-pattern cycle `cycleIndex`.
 *
 * Uses a Golden-Ratio / quasi-random low-discrepancy ordering of the exact
 * sector quotas so spells are interleaved across windward, cross-wind, and
 * leeward sectors without clumping all same-sector spells together.
 */
export function windDirectionScheduleDeg(params = {}, cycleIndex = 0) {
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = shiftSpreadDeg(params);
  const seed = shiftSeed(params);
  const cyc = Math.floor(finite(cycleIndex, 0));

  if (mode === 'fixed' || spread <= 1e-4) {
    return new Array(REGIME_QUOTA_TOTAL).fill(0);
  }

  if (mode === 'rotate') {
    const scale = spread / 180;
    const out = new Array(REGIME_QUOTA_TOTAL);
    for (let i = 0; i < REGIME_QUOTA_TOTAL; i++) {
      const u = (i + 0.5) / REGIME_QUOTA_TOTAL;
      out[i] = normalizeWindAzimuthDeg((u * 360 - 180) * scale);
    }
    return out;
  }

  const quotas = sectorQuotasForRegime(mode, spread);
  const items = [];
  let ticket = 0;
  for (let sIdx = 0; sIdx < ROSE_SECTOR_CENTRES_DEG.length; sIdx++) {
    const count = quotas[sIdx];
    if (count <= 0) continue;
    const centre = ROSE_SECTOR_CENTRES_DEG[sIdx];
    const phase = hash11(seed * 0.173 + cyc * 19.7 + sIdx * 7.31);
    for (let k = 0; k < count; k++) {
      // Quasi-uniform rank in [0, 1) across the cycle so every sector's
      // occurrences are evenly spaced in time, with a small deterministic jitter.
      const rank = ((k + phase) / count + sIdx * 0.03125) % 1;
      const subJitter = (hash11(seed * 0.419 + cyc * 53.1 + ticket * 13.7) - 0.5) * 28.0;
      const rawOffset = clamp(centre + subJitter, -spread, spread);
      items.push({
        rank,
        sectorIdx: sIdx,
        offsetDeg: normalizeWindAzimuthDeg(rawOffset),
      });
      ticket++;
    }
  }

  items.sort((a, b) => a.rank - b.rank);

  // Avoid back-to-back identical sectors when a neighbor swap can separate them.
  for (let i = 1; i < items.length - 1; i++) {
    if (items[i].sectorIdx === items[i - 1].sectorIdx && items[i + 1].sectorIdx !== items[i].sectorIdx) {
      const tmp = items[i];
      items[i] = items[i + 1];
      items[i + 1] = tmp;
    }
  }

  return items.map((it) => it.offsetDeg);
}

/**
 * Build the continuous time-segmented weather-pattern timeline for a cycle
 * `cycleIndex`.
 *
 * A real wind regime does not teleport between compass bearings or spend equal
 * time at every spell:
 *   1. Each weather spell has its own dwell duration (`dwellUnits` in `[0.65, 1.55]`),
 *      while summing across each compass sector to that sector's exact quota
 *      so multi-directional coverage remains balanced.
 *   2. Between consecutive spells, a dedicated synoptic transition segment
 *      (`kind: 'transition'`) smoothly veers or backs the wind across all
 *      intermediate bearings over a turn duration proportional to the angular
 *      change (`turnUnits`), rather than snapping in a few frames.
 *   3. Within each dwell segment (`kind: 'dwell'`), the wind holds near the
 *      spell's bearing with a gentle continuous meso-scale drift (`±driftDeg`).
 *
 * All segment `t0`/`t1` bounds are normalized to `[0, 1]` across the cycle.
 */
export function windDirectionTimelineDeg(params = {}, cycleIndex = 0) {
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = shiftSpreadDeg(params);
  const seed = shiftSeed(params);
  const cyc = Math.floor(finite(cycleIndex, 0));

  if (mode === 'fixed' || spread <= 1e-4) {
    return [{
      kind: 'dwell',
      spellIndex: 0,
      t0: 0,
      t1: 1,
      startDeg: 0,
      endDeg: 0,
      centreDeg: 0,
      driftDeg: 0,
    }];
  }

  const schedule = windDirectionScheduleDeg(params, cyc);
  const nextSchedule = windDirectionScheduleDeg(params, cyc + 1);
  const n = schedule.length;

  // Give each spell a natural variable duration while preserving the mean
  // weight of each compass sector across the cycle.
  const rawDwells = new Array(n);
  const rawTurns = new Array(n);
  const endDrifts = new Array(n);
  const isFronts = mode === 'sectors';

  for (let i = 0; i < n; i++) {
    const hDur = hash11(seed * 0.271 + cyc * 41.3 + i * 17.9);
    const hDrift = hash11(seed * 0.613 + cyc * 29.1 + i * 31.7) - 0.5;
    // Dwell duration varies ~2.3x between shorter passing spells and longer
    // established spells.
    rawDwells[i] = 0.66 + 0.88 * hDur;
    endDrifts[i] = hDrift * Math.min(spread * 0.12, isFronts ? 9.0 : 12.0);
  }

  for (let i = 0; i < n; i++) {
    const a0 = normalizeWindAzimuthDeg(schedule[i] + endDrifts[i]);
    const a1 = i + 1 < n
      ? normalizeWindAzimuthDeg(schedule[i + 1] - endDrifts[i + 1])
      : normalizeWindAzimuthDeg(nextSchedule[0] - (hash11(seed * 0.613 + (cyc + 1) * 29.1) - 0.5) * Math.min(spread * 0.12, isFronts ? 9.0 : 12.0));
    const turnAbs = Math.abs(windAngleDeltaDeg(a0, a1));
    // Larger angular shifts take longer to veer/back through intermediate
    // compass points, ensuring smooth real-time transitions and full angular
    // coverage between spells.
    const baseTurn = isFronts ? 0.34 : 0.44;
    const angleTurn = (turnAbs / 180) * (isFronts ? 0.62 : 0.78);
    rawTurns[i] = baseTurn + angleTurn;
  }

  let totalUnits = 0;
  for (let i = 0; i < n; i++) totalUnits += rawDwells[i] + rawTurns[i];
  const invTotal = 1 / (totalUnits || 1);

  const segments = [];
  let cursor = 0;
  for (let i = 0; i < n; i++) {
    const dwellDt = rawDwells[i] * invTotal;
    const turnDt = rawTurns[i] * invTotal;
    const centre = schedule[i];
    const drift = endDrifts[i];
    const dwellStart = normalizeWindAzimuthDeg(centre - drift);
    const dwellEnd = normalizeWindAzimuthDeg(centre + drift);
    const nextCentre = i + 1 < n ? schedule[i + 1] : nextSchedule[0];
    const nextDrift = i + 1 < n
      ? endDrifts[i + 1]
      : (hash11(seed * 0.613 + (cyc + 1) * 29.1) - 0.5) * Math.min(spread * 0.12, isFronts ? 9.0 : 12.0);
    const nextDwellStart = normalizeWindAzimuthDeg(nextCentre - nextDrift);

    const tDwell0 = cursor;
    const tDwell1 = cursor + dwellDt;
    segments.push({
      kind: 'dwell',
      spellIndex: i,
      t0: tDwell0,
      t1: tDwell1,
      startDeg: dwellStart,
      endDeg: dwellEnd,
      centreDeg: centre,
      driftDeg: drift,
    });

    const tTurn0 = tDwell1;
    const tTurn1 = i === n - 1 ? 1.0 : (tDwell1 + turnDt);
    segments.push({
      kind: 'transition',
      spellIndex: i,
      t0: tTurn0,
      t1: tTurn1,
      startDeg: dwellEnd,
      endDeg: nextDwellStart,
      centreDeg: normalizeWindAzimuthDeg(dwellEnd + 0.5 * windAngleDeltaDeg(dwellEnd, nextDwellStart)),
      driftDeg: 0,
    });
    cursor = tTurn1;
  }

  return segments;
}

/**
 * Compute the directional offset (in degrees) from the user's base
 * `windAzimuth` at a given normalised regime phase `t` (`1.0` = one full
 * weather-pattern cycle of 32 spells, default `720` simulation steps).
 *
 * - `'fixed'`: `0°` (strictly unidirectional).
 * - `'variable'`: Quota-balanced 8-sector wind rose with variable-length spell
 *   dwells and continuous synoptic veering/backing transitions across all
 *   intermediate compass points.
 * - `'sectors'`: Bimodal/frontal weather systems with variable spell dwells
 *   and smooth frontal passage turns.
 * - `'rotate'`: Continuous rotation through `[-spread, +spread]` (`360°` when
 *   `spread = 180°`), giving every aspect uniform windward exposure.
 */
export function windShiftOffsetDeg(params = {}, phaseCycles = 0) {
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = shiftSpreadDeg(params);
  if (mode === 'fixed' || spread <= 1e-4) return 0;

  const seed = shiftSeed(params);
  const t = Math.max(0, finite(phaseCycles, 0));

  if (mode === 'rotate') {
    const u = t - Math.floor(t);
    const scale = spread / 180;
    const sweep = (u * 360 - 180) * scale;
    const wobble = Math.sin((t * 3.0 + hash11(seed * 0.31)) * Math.PI * 2) * Math.min(14, spread * 0.08);
    return clamp(sweep + wobble, -180, 180);
  }

  const cyc = Math.floor(t);
  const u = clamp(t - cyc, 0, 0.999999);
  const timeline = windDirectionTimelineDeg(params, cyc);

  // Binary search the timeline segments [t0, t1].
  let lo = 0;
  let hi = timeline.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (u < timeline[mid].t1) hi = mid;
    else lo = mid + 1;
  }
  const seg = timeline[lo];
  const span = Math.max(1e-6, seg.t1 - seg.t0);
  const localU = clamp((u - seg.t0) / span, 0, 1);

  if (seg.kind === 'dwell') {
    // Gentle continuous meso-scale wander during an established weather spell.
    const delta = windAngleDeltaDeg(seg.startDeg, seg.endDeg);
    const sway = Math.sin(localU * Math.PI) * seg.driftDeg * 0.35;
    return normalizeWindAzimuthDeg(seg.startDeg + delta * smoothstep01(localU) + sway);
  }

  // Synoptic transition: C2-smooth quintic interpolation across the shortest
  // angular arc from the outgoing spell to the incoming spell, sweeping
  // smoothly through all intermediate compass bearings.
  const delta = windAngleDeltaDeg(seg.startDeg, seg.endDeg);
  return normalizeWindAzimuthDeg(seg.startDeg + delta * smootherstep01(localU));
}

/**
 * Effective instantaneous wind azimuth (degrees in `[-180, 180)`) at regime
 * phase `phaseCycles`.
 */
export function effectiveWindAzimuthDeg(params = {}, phaseCycles = 0) {
  const base = finite(params.windAzimuth ?? params.azimuthDeg, -28);
  const offset = windShiftOffsetDeg(params, phaseCycles);
  return normalizeWindAzimuthDeg(base + offset);
}

/**
 * Generate a sequence of `count` wind azimuths (degrees) representative of the
 * configured wind regime over `cycles` weather-pattern periods.
 *
 * Samples the continuous weather-pattern timeline (`windDirectionTimelineDeg`)
 * so both spell dwells and intermediate frontal transitions are represented.
 */
export function sampleWindDirectionSequenceDeg(params = {}, count = 16, cycles = 1.0) {
  const n = Math.max(1, Math.floor(finite(count, 16)));
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = shiftSpreadDeg(params);
  const base = finite(params.windAzimuth ?? params.azimuthDeg, -28);

  if (mode === 'fixed' || spread <= 1e-4 || n === 1) {
    return new Array(n).fill(normalizeWindAzimuthDeg(base));
  }

  const totalCycles = Math.max(1, finite(cycles, 1.0));
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const phase = ((i + 0.5) / n) * totalCycles;
    out[i] = effectiveWindAzimuthDeg(params, phase);
  }
  return out;
}

/**
 * Convert a discrete simulation step counter into normalised weather-pattern
 * cycles (`phaseCycles`). Default period is `720` simulation steps per full
 * 32-spell weather cycle (~22.5 steps per spell + smooth transition).
 */
export function windCyclesAtStep(params = {}, step = 0) {
  const periodSteps = clamp(finite(params.windShiftPeriod ?? params.shiftPeriodSteps, 720), 120, 20000);
  return Math.max(0, finite(step, 0)) / periodSteps;
}

export function effectiveWindAzimuthAtStep(params = {}, step = 0) {
  return effectiveWindAzimuthDeg(params, windCyclesAtStep(params, step));
}

/**
 * Human-readable summary of the active wind regime for UI readouts.
 */
export function describeWindRegime(params = {}, step = 0) {
  const mode = normalizeWindShiftMode(params.windShiftMode ?? params.shiftMode ?? 'variable');
  const spread = Math.round(shiftSpreadDeg(params));
  const currentDeg = effectiveWindAzimuthAtStep(params, step);
  if (mode === 'fixed' || spread <= 0) {
    return {
      mode,
      spreadDeg: 0,
      currentAzimuthDeg: currentDeg,
      summary: 'Fixed single-direction wind',
    };
  }
  if (mode === 'rotate') {
    return {
      mode,
      spreadDeg: spread,
      currentAzimuthDeg: currentDeg,
      summary: spread >= 175
        ? 'Full 360° rotating wind rose (all faces exposed)'
        : `Rotating wind sweep (±${spread}° around prevailing)`,
    };
  }
  if (mode === 'sectors') {
    return {
      mode,
      spreadDeg: spread,
      currentAzimuthDeg: currentDeg,
      summary: `Shifting weather fronts (±${spread}° multi-sector spells)`,
    };
  }
  return {
    mode,
    spreadDeg: spread,
    currentAzimuthDeg: currentDeg,
    summary: `Variable wind rose (±${spread}° multi-directional spells)`,
  };
}
