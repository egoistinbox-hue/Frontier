// RootGenerator.js — procedural REAL root growth (pure data, no scene graph).
//
// This is NOT a tube bent along a formula curve. A root here is grown the way roots
// actually grow: a tip advances step by step, its direction a persistent random walk
// pulled by gravity/geotropism biases, and at nodes it FORKS — daughter roots leave
// the parent at 25–55°, thinner than the parent (Murray's law: r_parent^3 ≈ Σ r_child^3,
// so a fork costs the parent almost nothing and daughters start at ~0.55× parent radius).
// Radius tapers continuously to a pointed tip; the base flares where it leaves the soil.
//
// Output per eruption: a small root SYSTEM — a list of strands. Each strand is a
// resampled centerline with per-sample radius, arc-length table and an attach point
// (how far along its parent it forks off) so growth/collision can be revealed in
// growth order. Deterministic per seed. Mirrors the future C++ RootGenerator 1:1.

import * as THREE from 'three';

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Deterministic 1D value noise (for organic — not sinusoidal — radius/direction wobble).
function vnoise(x) {
  const i = Math.floor(x), f = x - i;
  const h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u; // [0,1]
}
export function noise1(x) { return vnoise(x) * 0.65 + vnoise(x * 2.13 + 7.7) * 0.35; }

// Rotate a direction by `angle` around a random perpendicular axis (organic steering).
function perturb(rng, dir, angle) {
  const axis = V3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(dir);
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  axis.normalize();
  return dir.clone().applyAxisAngle(axis, (rng() * 2 - 1) * angle);
}

// ── One strand grown tip-first ────────────────────────────────────────────────
// cfg: { length, baseR, wander, bias(t, dir, pos) -> Vector3|null, branchProb, depth }
// Returns raw control points + per-point radius + fork records.
function growStrand(rng, origin, dir0, cfg, forks) {
  const step = 0.24 + rng() * 0.08;
  const steps = Math.max(6, Math.round(cfg.length / step));
  const pts = [origin.clone()];
  const radii = [cfg.baseR];
  const dir = dir0.clone().normalize();
  let pos = origin.clone();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    // 1) persistent direction + organic wander (random walk, never a sine)
    dir.copy(perturb(rng, dir, cfg.wander));
    // 2) environmental bias (gravity / surface-seeking), strength ramps with t if asked
    const bias = cfg.bias ? cfg.bias(t, dir, pos) : null;
    if (bias) dir.lerp(bias, cfg.biasStrength ?? 0.16).normalize();
    // 3) advance
    pos = pos.clone().addScaledVector(dir, step);
    pts.push(pos.clone());
    // radius: continuous taper to a pointed tip; slight mid swell where forks leave
    radii.push(Math.max(0.010, cfg.baseR * Math.pow(1 - t, 0.78) + 0.010));
    // 4) fork? daughters are recorded, grown after the parent finishes
    if (cfg.depth < 2 && i > 2 && i < steps - 3 && radii[i] > 0.045 && rng() < cfg.branchProb) {
      const side = rng() > 0.5 ? 1 : -1;
      const axis = V3(side, 0.15 * (rng() - 0.5), (rng() - 0.5) * 0.4).cross(dir).normalize();
      const childDir = dir.clone().applyAxisAngle(axis.lengthSq() > 0.1 ? axis : V3(1, 0, 0),
        (25 + rng() * 30) * Math.PI / 180);
      forks.push({
        atIndex: i, atPos: pos.clone(), dir: childDir,
        baseR: radii[i] * (0.50 + rng() * 0.14),          // Murray-ish thinning
        length: cfg.length * (0.34 + rng() * 0.30) * (1 - t * 0.4),
        depth: cfg.depth + 1,
      });
    }
  }
  return { pts, radii };
}

// Resample a raw strand onto evenly spaced samples (smooth curve through the grown
// points — growth is jagged at step scale, real roots are not), carrying radius along.
function resample(raw, spacing = 0.16) {
  const curve = new THREE.CatmullRomCurve3(raw.pts, false, 'centripetal', 0.1);
  const approxLen = curve.getLength();
  const n = Math.max(4, Math.min(72, Math.ceil(approxLen / spacing)));
  const pts = curve.getSpacedPoints(n);
  // radius at arc fraction: interpolate the raw per-point radii
  const radii = [], cum = [0];
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * (raw.radii.length - 1);
    const i0 = Math.floor(f), i1 = Math.min(raw.radii.length - 1, i0 + 1);
    radii.push(raw.radii[i0] * (1 - (f - i0)) + raw.radii[i1] * (f - i0));
    if (i > 0) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  return { pts, radii, cum, totalLen: cum[cum.length - 1] };
}

// ── Archetype growth configs (local space: +Z = travel, Y up, origin underground) ──
function archetype(kind, rng) {
  if (kind === 'riser') {
    // Bursts up out of the soil, leans, hooks over late; the classic trap pillar.
    const lean = V3((rng() - 0.5) * 0.5, 1, 0.25 + rng() * 0.35).normalize();
    return {
      dir0: lean,
      length: 3.4 + rng() * 2.0,
      baseR: 0.21 + rng() * 0.10,
      wander: 0.10,
      branchProb: 0.16,
      biasStrength: 0.20,
      bias: (t) => t < 0.55
        ? V3(lean.x * 0.4, 1, lean.z * 0.4).normalize()                       // keep climbing
        : V3(lean.x, 0.15 - t * 0.55, lean.z + 0.5).normalize(),              // hook over & dive
    };
  }
  if (kind === 'arch') {
    // Rises, travels, and dives back into the ground — a drive-under gate with
    // rootlets dropping off its underside. Guaranteed clearance is enforced after growth.
    const fwd = 0.55 + rng() * 0.25;
    return {
      dir0: V3((rng() - 0.5) * 0.2, 0.85, fwd).normalize(),
      length: 6.4 + rng() * 3.0,
      baseR: 0.26 + rng() * 0.12,
      wander: 0.085,
      branchProb: 0.13,
      biasStrength: 0.24,
      bias: (t, dir, pos) => {
        if (pos.y < -0.35 && t > 0.6) return V3(0, -1, 0);                    // stay buried at the end
        if (t < 0.30) return V3(0, 0.9, fwd).normalize();                     // climb out
        if (t < 0.62) return V3(0, 0.05, 1).normalize();                      // travel across
        return V3(0, -0.85, 0.55).normalize();                                // dive back in
      },
    };
  }
  // 'surface' — a surface root: erupts, then runs along the soil undulating over it,
  // forking feeder rootlets as it goes. The maze-maker.
  return {
    dir0: V3((rng() - 0.5) * 0.3, 0.55, 1).normalize(),
    length: 6.5 + rng() * 4.5,
    baseR: 0.14 + rng() * 0.07,
    wander: 0.17,
    branchProb: 0.20,
    biasStrength: 0.30,
    bias: (t, dir, pos) => {
      // seek the soil surface: ride at roughly one radius above ground, dipping in/out
      const targetY = pos.y > 0.42 ? -0.55 : pos.y < 0.02 ? 0.55 : 0.0;
      return V3(dir.x * 0.4, targetY, 1).normalize();
    },
  };
}

// generateRootSpec(rng, kind) -> { kind, strands, baseRadius, totalLen }
// strands[0] is the primary; the rest are forked daughters (depth 1–2).
export function generateRootSpec(rng, kind) {
  const cfg = archetype(kind, rng);
  const forks = [];
  const rawMain = growStrand(rng, V3(0, -0.55, 0), cfg.dir0,
    { ...cfg, depth: 0 }, forks);
  const main = resample(rawMain);

  // Clearance guarantee for arches: the crown must clear a car (~1.5 m + margin).
  if (kind === 'arch') {
    let maxY = -Infinity; for (const p of main.pts) maxY = Math.max(maxY, p.y);
    if (maxY < 2.05) {
      const s = 2.05 / Math.max(0.4, maxY);
      for (const p of main.pts) if (p.y > 0) p.y *= s;
    }
  }

  // A real root system always branches: top up to at least two laterals
  // (still Murray-thinned) so no eruption is ever a bare pole.
  for (const frac of [0.45, 0.68]) {
    if (forks.length >= 2) break;
    const i = Math.max(2, Math.floor(rawMain.pts.length * frac));
    const dir = rawMain.pts[i].clone().sub(rawMain.pts[i - 1]).normalize();
    const axis = V3(frac > 0.5 ? -1 : 1, 0.1, 0.2).cross(dir).normalize();
    forks.push({
      atIndex: i, atPos: rawMain.pts[i].clone(),
      dir: dir.clone().applyAxisAngle(axis, 0.65 + frac * 0.3),
      baseR: rawMain.radii[i] * 0.55, length: cfg.length * 0.45, depth: 1,
    });
  }

  const strands = [{ ...main, attachT: 0, depth: 0 }];
  // Grow daughters (and grand-daughters) from the recorded forks, in growth order.
  const queue = forks.slice(0, 6);
  while (queue.length && strands.length < 8) {
    const f = queue.shift();
    const childForks = [];
    const raw = growStrand(rng, f.atPos, f.dir, {
      length: f.length, baseR: f.baseR, wander: 0.15, branchProb: 0.10,
      depth: f.depth, biasStrength: 0.22,
      // daughters dive toward / along the soil like real laterals
      bias: (t, dir, pos) => pos.y > 0.30 ? V3(dir.x, -0.6, dir.z).normalize()
        : V3(dir.x * 0.5, pos.y < 0.02 ? 0.3 : -0.1, dir.z).normalize(),
    }, childForks);
    const s = resample(raw);
    // attachT: fraction of the PARENT strand's growth at which this fork appears
    s.attachT = clamp01((f.atIndex / Math.max(1, rawMain.pts.length - 1)) * 0.92);
    s.depth = f.depth;
    strands.push(s);
    for (const cf of childForks) if (strands.length + queue.length < 8) queue.push(cf);
  }

  // Base flare: roots swell where they leave the ground (only for soil-born strands).
  for (const s of strands) {
    if (s.depth > 0) continue;
    for (let i = 0; i < s.radii.length; i++) {
      const d = s.cum[i];
      s.radii[i] *= 1 + 0.85 * Math.exp(-d * 2.4);
    }
  }

  return {
    kind,
    strands,
    baseRadius: strands[0].radii[0],
    totalLen: strands[0].totalLen,
  };
}

// Parallel-transport frames along a sample polyline (twist-free tube building).
export function computeFrames(spine) {
  const n = spine.length;
  const tangents = [], normals = [], binormals = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    tangents.push(b.clone().sub(a).normalize());
  }
  let normal = new THREE.Vector3(0, 0, 1);
  if (Math.abs(tangents[0].z) > 0.9) normal.set(1, 0, 0);
  normal.sub(tangents[0].clone().multiplyScalar(normal.dot(tangents[0]))).normalize();
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      normal = normal.clone().sub(tangents[i].clone().multiplyScalar(normal.dot(tangents[i])));
      if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1).sub(tangents[i].clone().multiplyScalar(tangents[i].z));
      normal.normalize();
    }
    normals.push(normal.clone());
    binormals.push(new THREE.Vector3().crossVectors(tangents[i], normal).normalize());
  }
  return { tangents, normals, binormals };
}
