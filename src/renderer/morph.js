// ─────────────────────────────────────────────────────────────
//  Morphology
//  Turns a compact species description into a riggable body:
//   • dense side-profile outline (top + bottom curves)
//   • a spine of stations used by the swim solver
//   • thickness profile for lateral shading / ridge highlights
//  All coordinates are in "body lengths": snout ≈ +0.5, tail ≈ -0.5.
// ─────────────────────────────────────────────────────────────
import { sampleCurve, clamp, lerp, smoothstep } from '../lib/math.js';

const STATIONS = 46;

// Monotone cubic (Fritsch–Carlson) interpolation keeps the silhouette
// smooth without the overshoot a plain spline would introduce.
function makeProfile(ctrl) {
  const n = ctrl.length;
  const xs = ctrl.map((c) => c[0]);
  const ys = ctrl.map((c) => c[1]);
  const d = [];
  const m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-6));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m.push(0);
    else m.push((d[i - 1] + d[i]) / 2);
  }
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      m[i] = (3 * a * d[i]) / h;
      m[i + 1] = (3 * b * d[i]) / h;
    }
  }
  return (u) => {
    if (u <= xs[0]) return ys[0];
    if (u >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && u > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (u - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

// Build the body rig from a species `shape` block.
// shape = { top:[[u,h]], bottom:[[u,h]], width:[[u,w]], nose, peduncle }
export function buildBody(shape) {
  const fTop = makeProfile(shape.top);
  const fBot = makeProfile(shape.bottom);
  const fW = makeProfile(shape.width);
  const nose = shape.nose ?? 0.5; // 0 = razor snout, 1 = fully round snout

  // x runs from snout (+0.5) to caudal base (-0.5)
  const xAt = (u) => 0.5 - u;

  const top = [];
  const bottom = [];
  const spine = [];

  for (let i = 0; i <= STATIONS; i++) {
    const u = i / STATIONS;
    const ht = fTop(u);
    const hb = fBot(u);
    const w = fW(u);
    const x = xAt(u);
    top.push([x, -ht]);
    bottom.push([x, hb]);
    spine.push({ u, x, ht, hb, w, mid: (hb - ht) / 2 });
  }

  // Dense outline: top curve (snout → tail), round tail post, bottom back.
  const topPts = sampleCurve(top, STATIONS * 2);
  const botPts = sampleCurve(bottom, STATIONS * 2);

  const h0t = top[0][1];
  const h0b = bottom[0][1];
  const capBulge = (shape.noseBulge ?? 0.012) * (0.35 + nose);

  // Rounded snout cap: an elliptical arc joining the brow to the chin.
  // Vertical tangents at both ends keep the silhouette seamless.
  const cap = [];
  const CAPN = 14;
  const cy = (h0t + h0b) * 0.5;
  const ry = (h0b - h0t) * 0.5;
  for (let i = 1; i < CAPN; i++) {
    const t = i / CAPN;
    const ang = -Math.PI / 2 + Math.PI * t;
    cap.push([0.5 + Math.cos(ang) * capBulge * 0.98, cy + Math.sin(ang) * ry]);
  }

  // Traversal order matters: nose→tail along the top, tail→nose along the
  // bottom, then the snout cap closes the loop from belly to brow.
  const outline = [...topPts, ...[...botPts].reverse(), ...[...cap].reverse()];

  return { spine, outline, top, bottom, shape };
}

const quadratic = (a, b, c, t) => {
  const it = 1 - t;
  return it * it * a + 2 * it * t * b + t * t * c;
};

// ── Swim deformation ─────────────────────────────────────────
// Real fish: a traveling wave runs down the body from head to tail.
// The head is the most stable part of the body; amplitude grows
// toward the caudal peduncle. `C` (a curvature offset) is used for
// turning / C-starts. Length foreshortening is included so a hard
// bend does not look like stretched rubber.
export function makeDef() {
  return {
    amp: 0,
    phase: 0,
    k: 2.05, // wave number along the body
    C: 0, // extra bend (turns)
    twist: 0, // 0..1 roll toward the viewer
    yaw: 0, // apparent heading shift (used for pitch/roll illusion)
    fin: 0, // caudal fin extra lag
    flex: 0,
  };
}

export function envelope(u) {
  // No motion at the snout, small through the head, large at the tail.
  return smoothstep(clamp((u - 0.08) / 0.92)) ** 2 * (0.55 + 0.45 * u);
}

// Lateral offset of the midline at station u (body-length units)
export function lateral(spine, def, u, t) {
  const env = envelope(u);
  const wave = Math.sin(def.phase - def.k * u);
  const bend = def.C * smoothstep(clamp((u - 0.12) / 0.88)) ** 1.5;
  return (def.amp * env * wave + bend) * 1.0;
}

// Deform every outline point according to the spine.
// In a side view, a fish's lateral undulation reads as a vertical wave
// running from head to tail — the whole cross-section shifts together,
// and the body foreshortens where the bend is strongest.
export function deform(outline, spine, def) {
  const out = new Array(outline.length);
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i];
    const u = clamp(0.5 - p[0], 0, 1);
    const dy = lateral(spine, def, u, 0);
    // horizontal foreshortening: pulling toward the mid-body so the
    // fish does not look like it is made of stretched rubber.
    const k = 0.06 * Math.abs(dy) * (0.3 + u);
    const x = p[0] + (0.5 - p[0]) * k; // pull toward the snout
    out[i] = [x, p[1] + dy];
  }
  return out;
}
