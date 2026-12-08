// ─────────────────────────────────────────────────────────────
//  Fin geometry
//  Each fin is built from a base line on the body, a leading edge
//  and a trailing edge. A travelling flutter wave runs down the
//  fin rays, and caudal lobes lag behind the body's beat.
// ─────────────────────────────────────────────────────────────
import { P } from './kit.js';
import { clamp, lerp, smoothstep } from '../lib/math.js';

export function stationAt(rig, u) {
  const s = rig.spine;
  const f = clamp(u) * (s.length - 1);
  const i = Math.min(s.length - 2, Math.floor(f));
  const t = f - i;
  return {
    x: lerp(s[i].x, s[i + 1].x, t),
    ht: lerp(s[i].ht, s[i + 1].ht, t),
    hb: lerp(s[i].hb, s[i + 1].hb, t),
    w: lerp(s[i].w, s[i + 1].w, t),
  };
}

// Height multiplier along a fin (f = 0 front → 1 rear).
export function heightProfile(shape, f, spec) {
  switch (shape) {
    case 'spiny': {
      // picket fence of spines with a low membrane between
      const n = spec.rays || 12;
      const s = Math.sin(f * n * Math.PI);
      return 0.45 + 0.55 * Math.pow(Math.abs(s), 0.5);
    }
    case 'long': {
      // long low dorsal: rises quickly, holds, tapers
      return smoothstep(clamp(f / 0.12)) * (1 - 0.55 * smoothstep(clamp((f - 0.4) / 0.6)));
    }
    case 'flowing': {
      const rise = smoothstep(clamp(f / 0.25));
      const fall = 1 - 0.35 * smoothstep(clamp((f - 0.45) / 0.55));
      return rise * fall;
    }
    case 'adipose':
      // small fleshy flap, no rays
      return Math.sin(Math.PI * Math.pow(clamp(f * 1.05), 0.7)) * 0.9;
    case 'paddle':
      return 0.78 + 0.22 * Math.sin(Math.PI * f);
    case 'sickle':
      return smoothstep(clamp(f / 0.35)) * (1 - 0.55 * f);
    case 'fan':
      return 0.5 + 0.5 * Math.sin(Math.PI * Math.pow(f, 0.75));
    default: {
      // rayed sail: steep leading edge, soft notch behind the front third
      const rise = smoothstep(clamp(f / 0.05));
      const a = Math.sin(Math.PI * Math.pow(f, 0.82));
      const notch = (spec.notch ?? 0.1) * Math.exp(-Math.pow((f - 0.34) / 0.12, 2));
      return Math.max(0.02, rise * a * (1.05 - notch));
    }
  }
}

// Dorsal / anal fin that sits on the body's back or belly.
export function buildMedianFin(rig, spec, side, dy, t, opt = {}) {
  const u1 = spec.u1;
  const u2 = spec.u2;
  const rays = spec.rays || 12;
  const H = spec.height;
  const shape = spec.shape || 'rayed';
  const flow = spec.flowing ?? (shape === 'flowing' ? 1 : 0);
  const flutterAmp = opt.flutterAmp ?? 0.004;
  const fSpeed = opt.flutterSpeed ?? 5;

  const N = Math.max(18, Math.min(30, rays * 2));
  const base = [];
  const outer = [];
  const at = (u) => {
    const st = stationAt(rig, u);
    return { st, bx: st.x, by: (side < 0 ? -st.ht : st.hb) + dy(u) };
  };

  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const u = lerp(u1, u2, f);
    const { bx, by } = at(u);
    base.push([bx, by]);
    let h = H * heightProfile(shape, f, spec);
    if (shape === 'spiny' && (spec.membrane ?? 1) < 1) {
      const spike = Math.abs(Math.sin(f * rays * Math.PI));
      h = H * (spec.membrane + (1 - spec.membrane) * Math.pow(spike, 3));
    }
    // travelling flutter: rear of the fin lags and waves more
    const w = Math.sin(t * fSpeed - f * 4.6 + (opt.seed ?? 0));
    const fl = w * flutterAmp * (0.1 + f * f) * (1 + flow * 0.6);
    // trailing skirt droops backwards on flowing fins
    const trail = (spec.trail ?? 0) * h * 1.4;
    const sweep = (spec.sweep ?? 0.012) * f * f + flow * 0.018 * f * f + trail;
    outer.push([bx - sweep, by + side * (h + fl)]);
  }

  const p = new P();
  p.m(base[0][0], base[0][1]);
  for (let i = 1; i < base.length; i++) p.l(base[i][0], base[i][1]);
  for (let i = outer.length - 1; i >= 0; i--) p.l(outer[i][0], outer[i][1]);
  p.close();

  const rayLines = [];
  for (let r = 0; r < rays; r++) {
    const f = rays === 1 ? 0.5 : r / (rays - 1);
    const u = lerp(u1, u2, f);
    const { bx, by } = at(u);
    const o = outer[Math.round(f * N)];
    rayLines.push({ bx, by, ox: o[0], oy: o[1], f });
  }

  return { path: p, rays: rayLines, outer, base, side };
}

// Caudal fin at the peduncle.
// spec.height = half-span, spec.fork = notch depth (0 = round/fan),
// spec.upper/lower = lobe multipliers (heterocercal sharks).
export function buildCaudal(rig, spec, dy, t, tailAngle, opt = {}) {
  const end = stationAt(rig, 1.0);
  const inner = stationAt(rig, 0.93);
  const yEnd = (end.hb - end.ht) / 2 + dy(1.0);
  const yIn = (inner.hb - inner.ht) / 2 + dy(0.93);
  // x decreases toward the tail, so measure the slope with a forward dx
  const slope = Math.atan2(yEnd - yIn, Math.max(1e-4, inner.x - end.x));

  const baseH = Math.max(end.ht, end.hb) * 1.05;
  const inset = spec.inset ?? -0.02; // overlap into the body, hidden by it
  const Ht = spec.height * 0.88 * (spec.upper ?? 1);
  const Hb = spec.height * 0.88 * (spec.lower ?? 1);
  const fork = spec.fork ?? 0.3;
  const flow = spec.flowing ?? 0;
  const L = spec.height * (spec.lengthMul ?? 1.12) * (1 + flow * 0.14);

  // rotation: follow the body slope, plus a lag that makes the fin
  // trail the beat instead of snapping with it.
  const lag = clamp(opt.lag ?? 0.34, -0.6, 0.6);
  const a = slope * lag;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const ox = end.x - inset;
  const oy = yEnd;
  const T = (x, y) => [ox + x * cos - y * sin, oy + x * sin + y * cos];

  const flutter = (f) => Math.sin(t * (opt.flutterSpeed ?? 4.4) - f * 3.6) * (0.004 + 0.012 * flow) * f;

  // trailing edge anchors in local space
  const tipX = -L;
  const notchX = fork > 0.03 ? -L * (1 - fork) : -L * 1.03;
  const upperExt = spec.hetero ? 1 + (spec.upper ?? 1.3) * 0.22 : 1;
  const topTip = [tipX * upperExt, -Ht];
  const botTip = [tipX * (spec.crescent ? 0.92 : 1), Hb];
  const notch = [notchX, 0];

  // control points shape the fork: concave sweep for a fork,
  // convex bulge for a round tail.
  const ctrl = (from, to, bulge) => {
    const mx = (from[0] + to[0]) / 2 + bulge;
    const my = (from[1] + to[1]) / 2;
    return [mx, my];
  };
  const conv = fork > 0.03 ? -L * 0.1 : L * 0.06;

  const lead = []; // leading edge top, base → tip
  const leadB = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    // swept leading edge
    const x = lerp(0, tipX * (spec.crescent ? 1.0 : 0.94), smoothstep(f) * 0.98 + f * 0.02);
    const y = lerp(-baseH, -Ht, Math.pow(f, 0.9));
    lead.push([x, y]);
    const xb = lerp(0, botTip[0] * 0.94, smoothstep(f) * 0.98 + f * 0.02);
    const yb = lerp(baseH, Hb, Math.pow(f, 0.9));
    leadB.push([xb, yb]);
  }

  const pts = [];
  // top leading edge
  for (const p of lead) pts.push(p);
  // trailing edge: top tip → notch → bottom tip
  const TRAIL = 16;
  const c1 = [tipX * 0.72 + conv, -Ht * 0.42];
  for (let i = 1; i <= TRAIL; i++) {
    const f = i / TRAIL;
    const x = bez(topTip[0], c1[0], notch[0], f);
    const y = bez(topTip[1], c1[1], notch[1], f);
    pts.push([x + flutter(f * 0.5), y]);
  }
  const c2 = [tipX * 0.72 + conv, Hb * 0.42];
  for (let i = 1; i <= TRAIL; i++) {
    const f = i / TRAIL;
    const x = bez(notch[0], c2[0], botTip[0], f);
    const y = bez(notch[1], c2[1], botTip[1], f);
    pts.push([x + flutter(f * 0.5), y]);
  }
  // bottom leading edge back to base
  for (let i = leadB.length - 1; i >= 0; i--) pts.push(leadB[i]);

  const world = pts.map(([x, y]) => T(x, y));
  const p = new P();
  p.poly(world, true);
  p.close();

  // rays fan from the peduncle out to the trailing edge
  const raysOut = [];
  const R = spec.rays || 16;
  const trailPts = [];
  for (let i = 0; i <= 24; i++) {
    const f = i / 24;
    let x, y;
    if (f < 0.5) {
      const g = f * 2;
      x = bez(topTip[0], c1[0], notch[0], g);
      y = bez(topTip[1], c1[1], notch[1], g);
    } else {
      const g = (f - 0.5) * 2;
      x = bez(notch[0], c2[0], botTip[0], g);
      y = bez(notch[1], c2[1], botTip[1], g);
    }
    trailPts.push([x, y]);
  }
  for (let r = 0; r < R; r++) {
    const f = r / (R - 1);
    const tgt = trailPts[Math.round(f * (trailPts.length - 1))];
    raysOut.push({
      bx: T(0, lerp(-baseH * 0.5, baseH * 0.5, f))[0],
      by: T(0, lerp(-baseH * 0.5, baseH * 0.5, f))[1],
      ox: T(tgt[0] * 0.94, tgt[1] * 0.94)[0],
      oy: T(tgt[0] * 0.94, tgt[1] * 0.94)[1],
    });
  }

  return { path: p, pts: world, rays: raysOut, px: ox, py: oy, len: L, Ht, Hb, angle: a, trail: trailPts.map(([x, y]) => T(x, y)) };
}

const bez = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

// Pectoral fin — a broad, thin blade anchored at the shoulder.
// It sweeps back and forth through the stroke cycle and turns
// edge-on (foreshortening) twice per beat.
export function buildPectoral(rig, spec, dy, t, stroke, opt = {}) {
  const st = stationAt(rig, spec.u);
  const bx = st.x;
  const by = (spec.y ?? 0.08) + dy(spec.u);
  const L = spec.length;
  const long = spec.fan ? 0.62 : 0.68; // how teardrop-like the blade is
  const fan = spec.fan ? 1.25 : 1;

  // blade geometry: widest at f = 0.55, fully rounded at the tip
  const widthAt = (f) => Math.pow(Math.sin(Math.PI * clamp(f) ** 0.72), 0.95) * (1 - 0.25 * f);

  // The stroke: the blade sweeps back and forth and turns edge-on.
  const swing = Math.sin(stroke * Math.PI * 2);
  const sweep = (spec.angle ?? 0.4) + swing * (opt.swing ?? 0.28);
  const fore = 0.34 + 0.66 * Math.abs(Math.cos(stroke * Math.PI * 2));

  // local frame, then rotate. +x runs back along the body.
  const ca = Math.cos(sweep);
  const sa = Math.sin(sweep);
  const W = L * (spec.fan ? 0.4 : spec.stiff ? 0.3 : 0.24) * fan;
  const M = (u, v) => {
    // u: along the blade, v: across (squashed by foreshortening)
    const vv = v * fore;
    const x = -u * ca - vv * sa;
    const y = u * sa + vv * ca;
    return [bx + x, by + y];
  };

  const N = 14;
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const u = L * f * long * 1.32;
    const w = widthAt(f) * W;
    // gentle ripple riding along the fin ray tips
    const fl = Math.sin(t * 6 - f * 3.4) * 0.012 * L * f * (opt.ripple ?? 1);
    top.push(M(u, -w + fl));
    bot.push(M(u * 0.99, w * 1.02 + fl));
  }
  const root = M(0, -L * 0.13);
  const rootB = M(0, L * 0.13);
  const pts = [root, ...top.slice(1), ...bot.slice().reverse(), rootB];
  const p = new P();
  p.poly(pts, true);
  p.close();

  // fin rays fanning from the joint
  const rays = [];
  const R = spec.rays || 10;
  for (let r = 0; r < R; r++) {
    const f = r / (R - 1);
    const a = M(L * 0.05, lerp(-L * 0.09, L * 0.09, f));
    const ang = lerp(-0.42, 0.42, f);
    const b = M(L * 0.86, Math.sin(ang) * W * 0.95);
    rays.push({ bx: a[0], by: a[1], ox: b[0], oy: b[1] });
  }
  return { path: p, pts, rays, bx, by, len: L, sweep, fore };
}

// Pelvic fins — small paired flaps under the belly.
export function buildPelvic(rig, spec, dy, t) {
  const st = stationAt(rig, spec.u);
  const bx = st.x;
  const by = st.hb + dy(spec.u) - 0.006;
  const L = spec.length;
  const filament = spec.filament;
  const tilt = 0.62;
  const tx = bx - Math.sin(tilt) * L;
  const ty = by + Math.cos(tilt) * L;
  const N = 10;
  const left = [];
  const right = [];
  const wMax = filament ? 0.009 : L * 0.34;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const x = lerp(bx + 0.006, tx, f) + Math.sin(t * 4.0 - f * 2.4) * 0.005 * f;
    const y = lerp(by, ty, f);
    const w = wMax * Math.sin(Math.PI * Math.pow(f, filament ? 0.35 : 0.8)) + 0.0015;
    left.push([x - w, y]);
    right.push([x + w * 0.7, y + 0.003]);
  }
  const p = new P();
  p.poly([...left, ...[...right].reverse()], true);
  p.close();
  return { path: p };
}
