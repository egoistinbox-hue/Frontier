// RootGenerator.js — procedural root shape generation (pure data, no scene graph).
// Produces a spine (centerline points), a radius profile, tendrils and collider segments.
// This mirrors the future C++ RootGenerator component 1:1: same inputs (rng stream, kind,
// difficulty), same outputs (spine + radii + colliders), so the port is mechanical.

import * as THREE from 'three';

// Deterministic rng (mulberry32) — one stream per root so shapes are reproducible per seed.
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

// Radius profile helpers -------------------------------------------------------
function taperEnds(base, tip, crownDip) {
  // Thick at both ground entries, slightly slimmer at the crown (arch), or pure taper (spear/crawler).
  return (t) => {
    const endThick = 0.62 + 0.38 * Math.pow(Math.abs(2 * t - 1), 1.5);
    return base * endThick * (1 - crownDip * Math.sin(Math.PI * t)) + tip * t;
  };
}
function taperTip(base, tip) {
  return (t) => base * Math.pow(1 - t, 0.72) + tip * t;
}

// Spine builders (local space: +Z = root travel direction, Y up, origin at eruption point) --------
function arcSpine(rng) {
  const L = 5.5 + rng() * 3.5;          // [m] ground-to-ground span (drive-through opening)
  const H = 2.1 + rng() * 1.3;          // [m] crown height (car is ~1.35 m tall -> clears)
  const N = 26;
  const ph = rng() * Math.PI * 2, ph2 = rng() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = -0.55 + (H + 0.55) * Math.pow(Math.sin(Math.PI * t), 0.9) + (t - 0.5) * 0.06;
    const lat = Math.sin(t * 5.1 + ph) * 0.22 * (0.3 + 0.7 * Math.sin(Math.PI * t))
              + Math.sin(t * 11.7 + ph2) * 0.055;
    pts.push(new THREE.Vector3(lat, y, t * L));
  }
  return { pts, radiusAt: taperEnds(0.30 + rng() * 0.14, 0.02, 0.10), length: L };
}

function spearSpine(rng) {
  // Shoots up steeply (stays near-vertical for most of its length), hooks over at the
  // crown, then the tip dives back toward the soil.
  const total = 5.6 + rng() * 2.2;
  const step = 0.28;
  const N = Math.max(12, Math.round(total / step));
  const pts = [new THREE.Vector3(0, -0.55, 0)];
  let p = new THREE.Vector3(0, -0.55, 0);
  const a0 = 0.16 + rng() * 0.20;       // initial tilt from vertical
  const a1 = 2.10 + rng() * 0.35;       // final dive angle
  for (let i = 1; i < N; i++) {
    const t = i / (N - 1);
    const bend = Math.pow(t, 2.6);      // stay vertical early, hook late
    const a = a0 + (a1 - a0) * bend;
    p = p.clone().add(new THREE.Vector3(
      Math.sin(t * 6.0 + rng() * 0.4) * 0.03,
      Math.cos(a) * step,
      Math.sin(a) * step));
    pts.push(p);
  }
  return { pts, radiusAt: taperTip(0.26 + rng() * 0.12, 0.035), length: total };
}

function crawlerSpine(rng) {
  // Low snaking root that mostly hugs the soil, rising over small humps.
  const L = 6.0 + rng() * 5.0;
  const N = 24;
  const ph = rng() * Math.PI * 2, ph2 = rng() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const lat = Math.sin(t * 4.3 + ph) * 0.55 * t + Math.sin(t * 9.1 + ph2) * 0.14;
    const y = -0.06 + 0.30 * (0.5 + 0.5 * Math.sin(t * 7.0 + ph2)) * (1 - t * 0.55);
    pts.push(new THREE.Vector3(lat, y, t * L));
  }
  const knuckle = 0.85 + 0.30 * Math.sin(rng() * 20.0);
  return { pts, radiusAt: (t) => (0.155 * Math.pow(1 - t, 0.6) + 0.03 * t) * knuckle, length: L };
}

// Tendrils: short feeder rootlets branching off the lower third of the spine.
function makeTendrils(rng, spine, radiusAt, count) {
  const out = [];
  const N = spine.length;
  for (let k = 0; k < count; k++) {
    const idx = 2 + Math.floor(rng() * Math.max(2, N * 0.35));
    const base = spine[Math.min(idx, N - 1)].clone();
    const side = rng() > 0.5 ? 1 : -1;
    const len = 0.8 + rng() * 1.1;
    const dir = new THREE.Vector3(side * (0.55 + rng() * 0.5), -0.25 - rng() * 0.3, (rng() - 0.3) * 0.8).normalize();
    const pts = [];
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(base.clone().addScaledVector(dir, t * len).add(new THREE.Vector3(0, -0.22 * t * t, 0)));
    }
    out.push({ pts, r0: Math.max(0.028, radiusAt(idx / (N - 1)) * 0.34), attachT: idx / (N - 1) });
  }
  return out;
}

// generateRootSpec: one root in local space.
// kind: 'arc' | 'spear' | 'crawler'   (a 'tangle' is 3-4 arms spawned by RootField at one origin)
export function generateRootSpec(rng, kind) {
  const built = kind === 'arc' ? arcSpine(rng) : kind === 'spear' ? spearSpine(rng) : crawlerSpine(rng);
  const spine = built.pts;
  // Arc-length table for growth reveal + collider extraction.
  const cum = [0];
  for (let i = 1; i < spine.length; i++) cum.push(cum[i - 1] + spine[i].distanceTo(spine[i - 1]));
  const totalLen = cum[cum.length - 1];
  const tendrilCount = kind === 'crawler' ? 2 : 3;
  return {
    kind,
    spine,
    cum,
    totalLen,
    radiusAt: (t) => built.radiusAt(clamp01(t)),
    radiusAtDist: (d) => built.radiusAt(clamp01(d / Math.max(totalLen, 0.001))),
    tendrils: makeTendrils(rng, spine, built.radiusAt, tendrilCount),
    baseRadius: built.radiusAt(0),
  };
}

// Parallel-transport frames along a spine (twist-free tube) --------------------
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
