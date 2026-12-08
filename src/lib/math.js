// ─────────────────────────────────────────────────────────────
//  Small math toolbox shared by the rig, the renderer and the sim.
// ─────────────────────────────────────────────────────────────

export const TAU = Math.PI * 2;

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));
export const smoothstep = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const ease = (t) => t * t * (3 - 2 * t);
export const mixAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % TAU) - Math.PI;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
};

// Deterministic hash noise — same scene every reload, no dependencies.
export function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
export function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u) * 2 - 1;
}
export function fbm1(x, oct = 3) {
  let a = 0.5;
  let s = 0;
  for (let i = 0; i < oct; i++) {
    s += noise1(x * (1 << i)) * a;
    a *= 0.5;
  }
  return s;
}
export const noise2 = (x, y) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a * 127.1 + b * 311.7);
  const a = h(i, j);
  const b = h(i + 1, j);
  const c = h(i, j + 1);
  const d = h(i + 1, j + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
};

// Value-noise image sampler used for the scale / mottling shader.
export function fbm2(x, y, oct = 4) {
  let amp = 0.5;
  let sum = 0;
  for (let i = 0; i < oct; i++) {
    sum += noise2(x, y) * amp;
    x *= 2.02;
    y *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

// Catmull-Rom through [x,y] points → smooth, dense polyline.
export function sampleCurve(points, n = 64) {
  const out = [];
  const p = points;
  const m = p.length;
  for (let i = 0; i < m - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(m - 1, i + 2)];
    const steps = Math.max(2, Math.round(n / (m - 1)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  out.push([p[m - 1][0], p[m - 1][1]]);
  return out;
}
