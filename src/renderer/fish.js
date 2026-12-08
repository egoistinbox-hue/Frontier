// ─────────────────────────────────────────────────────────────
//  Fish compositor
//  Builds a species model once, then draws it every frame:
//   far fins → median fins → body (+paint) → near fins → face
// ─────────────────────────────────────────────────────────────
import { buildBody, deform, lateral, makeDef, envelope } from './morph.js';
import { buildMedianFin, buildCaudal, buildPectoral, buildPelvic, stationAt } from './fins.js';
import { paintBody } from './paint.js';
import { pathFromPoints, P, rng, createCanvas } from './kit.js';
import { rgba } from '../lib/color.js';
import { clamp, lerp, smoothstep, mixAngle } from '../lib/math.js';

const COLOR_KEYS = new Set(['belly', 'mid', 'back', 'edge', 'fin', 'finTip', 'eye', 'iris']);

// Fin specs name palette entries ('fin', 'finTip', …); resolve them once
// so nothing downstream ever sees a non-colour string.
function resolveFinColors(fins, pal) {
  const out = {};
  for (const [k, f] of Object.entries(fins || {})) {
    const g = { ...f };
    for (const key of ['color', 'tip', 'outline', 'rayColor', 'spots', 'dots']) {
      if (typeof g[key] === 'string' && COLOR_KEYS.has(g[key])) g[key] = pal[g[key]];
    }
    out[k] = g;
  }
  return out;
}

export function buildModel(species, variantIndex = 0) {
  const rig = buildBody(species.shape);
  const variant = species.variants ? species.variants[variantIndex % species.variants.length] : null;
  const palette = { ...species.palette, ...(variant?.palette || {}) };
  const patterns = variant ? variant.pattern : species.pattern;
  const fins = resolveFinColors(species.fins, palette);
  return {
    species,
    rig,
    palette,
    patterns,
    variant,
    fins,
    def: makeDef(),
    // per-instance slight asymmetry so a school is not a clone army
    seed: 1,
    eyeR: 0,
  };
}

// ── painted-body cache ───────────────────────────────────────
// Scale fields and stipple patterns are expensive, and they do not
// change between frames. Paint them once per species into an
// offscreen bitmap, then shear that bitmap into the deformed body.
const CACHE_SPAN = 1.14; // body-space width covered by the bitmap
const SLICES = 16;

// Three resolutions: small fish are drawn from a small bitmap, which is
// far cheaper to downscale than a large one, and the biggest animals get
// a high-resolution sheet.
const TIERS = [192, 320, 512];
function tierFor(px) {
  return px > 300 ? 2 : px > 140 ? 1 : 0;
}

function getBodyCache(m, px = 200) {
  const tier = tierFor(px);
  m.__cache = m.__cache || {};
  if (m.__cache[tier]) return m.__cache[tier];
  const H = TIERS[tier];
  const W = Math.round((H * CACHE_SPAN) / 0.76);
  const c = createCanvas(W, H);
  const g = c.getContext('2d');
  const scale = W / CACHE_SPAN;
  g.setTransform(scale, 0, 0, scale, W / 2, H / 2);

  // clip to the undeformed silhouette so nothing bleeds
  pathFromPoints(m.rig.outline, true, true).clip(g);
  paintBody(g, m.rig, m.palette, m.patterns, { seed: m.seed });
  paintStaticShading(g, m.rig, m.palette);

  m.__cache[tier] = { canvas: c, scale, w: W, h: H };
  return m.__cache[tier];
}

// Draw the cached body across the current deformation. Each vertical
// slice shifts by the lateral offset of the spine at that station,
// which is exactly what the outline is doing.
function drawCachedBody(ctx, m, dy, flat, pxLen) {
  const { canvas, scale, w: CACHE_W, h: CACHE_H } = getBodyCache(m, pxLen);
  // a nearly-still body needs no slicing at all
  if (flat) {
    ctx.drawImage(canvas, -CACHE_SPAN / 2, -CACHE_SPAN / 2, CACHE_SPAN, CACHE_SPAN);
    return;
  }
  const step = 1 / SLICES;
  const pxPerUnit = scale;
  for (let i = 0; i < SLICES; i++) {
    const u0 = i * step;
    const u1 = (i + 1) * step;
    const um = (u0 + u1) * 0.5;
    const xa = 0.5 - u0;
    const xb = 0.5 - u1;
    const offset = dy(um);
    // slight horizontal compression where the body bends hard
    const squash = 1 - Math.min(0.05, Math.abs(offset) * 0.35);
    // source rect (overlap by a pixel to avoid seams)
    const x0 = Math.min(xa, xb);
    const wWorld = Math.abs(xa - xb);
    const sx = Math.max(0, (x0 + CACHE_SPAN / 2) * pxPerUnit - 1.5);
    const sw = Math.min(CACHE_W - sx, wWorld * pxPerUnit + 3);
    if (sw <= 0) continue;
    // overlap destinations by ~1.5 device px so rounded slice edges
    // cannot leave a hairline seam
    const pad = 1.5 / pxPerUnit;
    ctx.drawImage(
      canvas,
      sx, 0, sw, CACHE_H,
      x0 - pad, -CACHE_SPAN / 2 + offset,
      wWorld * squash + pad * 2, CACHE_SPAN,
    );
  }
}

// Shading that belongs to the body itself (not to its pose).
function paintStaticShading(ctx, rig, pal) {
  // domed falloff: bright flank, darker rim top and bottom
  const g = ctx.createRadialGradient(0.02, -0.03, 0.04, 0.02, -0.03, 0.62);
  g.addColorStop(0, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.55, 'rgba(0,0,0,0)');
  g.addColorStop(0.84, 'rgba(0,0,0,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);

  // specular band along the upper flank
  const rim = ctx.createLinearGradient(0, -0.24, 0, -0.06);
  rim.addColorStop(0, 'rgba(255,255,255,0.18)');
  rim.addColorStop(0.4, 'rgba(255,255,255,0.05)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.36);

  // bounce light on the belly
  const bel = ctx.createLinearGradient(0, 0.06, 0, 0.3);
  bel.addColorStop(0, 'rgba(255,255,255,0)');
  bel.addColorStop(1, 'rgba(255,255,255,0.2)');
  ctx.fillStyle = bel;
  ctx.fillRect(-0.6, 0.04, 1.2, 0.36);
}

// lateral deformation of the body midline at station u
const dyAt = (rig, def) => (u) => lateral(rig.spine, def, u, 0);

function bodyPathPts(rig, def) {
  return deform(rig.outline, rig.spine, def);
}

export function drawFish(ctx, m, v) {
  const { rig, palette: pal, patterns } = m;
  const def = v.def || m.def;
  const t = v.t || 0;
  const dy = dyAt(rig, def);
  const body = bodyPathPts(rig, def);
  const bodyPath = pathFromPoints(body, true, true);
  const spec = m.species;
  const fins = m.fins || spec.fins || {};

  // tail beat angle from the peduncle slope
  const l1 = lateral(rig.spine, def, 1.0, 0);
  const l0 = lateral(rig.spine, def, 0.9, 0);
  const tailAngle = Math.atan2(l1 - l0, 0.1);

  // ── far side pectoral (dimmed, behind body)
  if (fins.pectoral) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    const far = buildPectoral(rig, { ...fins.pectoral, length: fins.pectoral.length * 0.9 }, dy, t, (v.stroke ?? 0) + 0.5, { swing: 0.4 });
    ctx.fillStyle = rgba(pal.fin, 0.55);
    ctx.fillStyle = mixFin(pal, 0.35);
    far.path.fill(ctx);
    ctx.restore();
  }

  // ── median + caudal fins behind the body
  const finList = [];
  if (fins.dorsal2) finList.push({ s: fins.dorsal2, side: -1, key: 'dorsal2' });
  if (fins.dorsal) finList.push({ s: fins.dorsal, side: -1, key: 'dorsal' });
  if (fins.anal2) finList.push({ s: fins.anal2, side: 1, key: 'anal2' });
  if (fins.anal) finList.push({ s: fins.anal, side: 1, key: 'anal' });

  for (const f of finList) {
    const built = buildMedianFin(rig, f.s, f.side, dy, t, {
      flutterAmp: spec.swim?.amp ? spec.swim.amp * 0.22 : 0.006,
      flutterSpeed: 4.2 + (spec.swim?.cadence ?? 0.8),
      seed: f.side * 1.7,
    });
    drawFin(ctx, built, pal, f.s, t);
  }

  if (fins.caudal) {
    const caud = buildCaudal(rig, fins.caudal, dy, t, tailAngle, {});
    drawFin(ctx, caud, pal, fins.caudal, t, true);
  }

  // ── pelvis (both, behind body)
  if (fins.pelvic) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const pv = buildPelvic(rig, fins.pelvic, dy, t);
    ctx.fillStyle = rgba(pal.fin, 0.8);
    pv.path.fill(ctx);
    ctx.restore();
  }

  // ── bill (swordfish)
  if (fins.bill) drawBill(ctx, rig, pal, fins.bill, dy);

  // ── BARBELS
  if (fins.barbels) drawBarbels(ctx, rig, pal, fins.barbels, t, dy);

  // ── body
  ctx.save();
  bodyPath.clip(ctx);
  drawCachedBody(ctx, m, dy, Math.abs(def.amp) < 0.004 && Math.abs(def.C) < 0.002, v.pxLen || 200);
  // curvature shading: subtle darkening where the body bends away
  const curveShade = clamp(-def.C * 0.9 + def.amp * 2.0, -0.35, 0.35);
  if (Math.abs(curveShade) > 0.01) {
    const g = ctx.createLinearGradient(-0.5, 0, 0.5, 0);
    const a = Math.abs(curveShade) * 0.5;
    g.addColorStop(0, curveShade > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.5})`);
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, curveShade > 0 ? `rgba(255,255,255,${a * 0.5})` : `rgba(0,0,0,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
  }
  ctx.restore();

  // ── bend shading: the flank in shadow turns away from the light
  if (Math.abs(def.C) > 0.004 || Math.abs(def.amp) > 0.02) {
    ctx.save();
    bodyPath.clip(ctx);
    const a = clamp(Math.abs(def.C) * 1.4, 0, 0.22);
    if (a > 0.004) {
      const gg = ctx.createLinearGradient(-0.5, 0, 0.5, 0);
      gg.addColorStop(0, `rgba(0,0,0,${a})`);
      gg.addColorStop(0.45, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
    }
    ctx.restore();
  }

  // ── outline
  ctx.save();
  bodyPath.replay(ctx);
  ctx.lineWidth = 0.008;
  ctx.strokeStyle = rgba(pal.edge, 0.55);
  ctx.stroke();
  ctx.restore();

  // ── gill cover
  drawGills(ctx, rig, pal, dy, fins.shark, spec);

  // ── lateral line
  drawLateralLine(ctx, rig, pal, dy);

  // ── mouth
  if (fins.shark) { m0gentle = !!fins.shark.gentle; drawSharkMouth(ctx, rig, pal, dy, v); }
  else drawMouth(ctx, rig, pal, v, dy);

  // ── eye
  drawEye(ctx, m, v, dy);

  // ── near-side pectoral (in front of the body, translucent)
  if (fins.pectoral) {
    ctx.save();
    ctx.globalAlpha = 0.96;
    const pe = buildPectoral(rig, fins.pectoral, dy, t, v.stroke ?? 0, { swing: 0.4 });
    drawFin(ctx, pe, pal, fins.pectoral, t, true);
    ctx.restore();
  }


  // ── special silhouette ornaments
  if (fins.caudal?.banner) drawBanner(ctx, rig, pal, fins.caudal, dy, t, tailAngle);
}

function mixFin(pal, k) {
  return rgba(pal.fin, 0.5);
}

// ── fin painting ─────────────────────────────────────────────
function drawFin(ctx, built, pal, spec, t, clip) {
  const fill = spec.color && spec.color !== 'fin' ? spec.color : pal.fin;
  const tipC = spec.tip ?? pal.finTip ?? fill;
  ctx.save();

  // membrane: denser at the base, translucent and lighter toward the edge
  const y0 = built.side === undefined ? (built.py ?? 0) : built.side * 0.02;
  const g = ctx.createLinearGradient(0, y0, 0, (built.side ?? 1) * 0.28);
  g.addColorStop(0, rgba(fill, (spec.alpha ?? 0.9) * 0.98));
  g.addColorStop(0.55, rgba(fill, (spec.alpha ?? 0.9) * 0.92));
  g.addColorStop(1, rgba(tipC, (spec.alpha ?? 0.9) * 0.72));
  ctx.fillStyle = g;
  built.path.fill(ctx);

  // shadow where the fin meets the body — grounds it (median fins only)
  if (!clip) {
  ctx.save();
  built.path.clip(ctx);
  const sg = ctx.createLinearGradient(0, (built.side ?? -1) * 0.0, 0, (built.side ?? -1) * 0.09);
  sg.addColorStop(0, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(-0.8, -0.5, 1.6, 1.0);
  ctx.restore();
  }

  // rays
  ctx.strokeStyle = rgba(spec.rayColor ?? mixHex(pal.edge, pal.fin, 0.35), (spec.rayAlpha ?? 0.34));
  ctx.lineWidth = 0.0038;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const rayLines = spec.shape === 'adipose' ? [] : built.rays || [];
  for (const r of rayLines) {
    ctx.moveTo(r.bx, r.by);
    if (r.tip) ctx.lineTo(r.tip[0], r.tip[1]);
    else if (r.ox !== undefined) ctx.lineTo(r.ox, r.oy);
  }
  ctx.stroke();

  // fin edge
  ctx.strokeStyle = rgba(spec.outline ?? pal.edge, 0.34);
  ctx.lineWidth = 0.0035;
  built.path.stroke(ctx);

  // spots
  if (spec.spots) {
    built.path.replay(ctx);
    ctx.clip();
    const r = rng(11);
    const pts = built.pts || [];
    for (let i = 0; i < 30; i++) {
      const q = pts[Math.floor(r() * pts.length)];
      if (!q) break;
      ctx.fillStyle = rgba(spec.spots, 0.42 * r());
      ctx.beginPath();
      ctx.arc(q[0], q[1], 0.007 * (0.5 + r()), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (spec.dots) {
    built.path.replay(ctx);
    ctx.clip();
    const r = rng(5);
    const pts = built.base || [];
    const outs = built.outer || [];
    for (let i = 0; i < 16; i++) {
      const k = Math.floor(r() * pts.length);
      if (!pts[k]) break;
      const o = outs[k] || pts[k];
      ctx.fillStyle = rgba(spec.dots, 0.5);
      ctx.beginPath();
      ctx.arc(lerp(pts[k][0], o[0], r() * 0.9), lerp(pts[k][1], o[1], r() * 0.9), 0.0055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function shadeFin(edge) {
  return edge;
}

// ── face parts ───────────────────────────────────────────────
function drawEye(ctx, m, v, dy) {
  const { rig, palette: pal, species } = m;
  const u = species.shape.eyeU ?? 0.085;
  const st = stationAt(rig, u);
  const headH = st.ht + st.hb;
  const sharkish = !!species.fins?.shark;
  const r = species.eyeSize ?? clamp(headH * (sharkish ? 0.085 : 0.155), 0.009, 0.042);
  const cx = st.x + (species.eyeDx ?? (sharkish ? -0.012 : -0.004));
  const cy = -st.ht * 0.24 + dy(u);
  const blink = clamp(v.blink ?? 0);

  // soft socket shading
  const sg = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 2.4);
  sg.addColorStop(0, 'rgba(0,0,0,0.22)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.08)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.5, 0, Math.PI * 2);
  ctx.fill();

  const open = 1 - blink * 0.94;

  ctx.save();
  // clip to the lid opening so a blink reads as a closing slit
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.02, r * 1.02 * Math.max(0.06, open), 0, 0, Math.PI * 2);
  ctx.clip();

  // sclera / iris field
  const eard = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
  eard.addColorStop(0, '#ffffff');
  eard.addColorStop(0.45, pal.eye || '#e8e0cc');
  eard.addColorStop(1, mixHex(pal.eye || '#e8e0cc', pal.edge, 0.55));
  ctx.fillStyle = eard;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // iris ring
  const ir = r * 0.86;
  const ig = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.18, r * 0.05, cx, cy, ir);
  ig.addColorStop(0, pal.iris || '#2a2418');
  ig.addColorStop(0.7, pal.iris || '#2a2418');
  ig.addColorStop(1, 'rgba(0,0,0,0.9)');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(cx, cy, ir, 0, Math.PI * 2);
  ctx.fill();

  // pupil
  ctx.fillStyle = '#08070a';
  ctx.beginPath();
  ctx.arc(cx + r * 0.05, cy, r * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // catchlights
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.34, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(cx + r * 0.34, cy + r * 0.32, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // lid rim
  ctx.strokeStyle = rgba(pal.edge, 0.55);
  ctx.lineWidth = 0.0045;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.02, r * 1.02 * Math.max(0.06, open), 0, 0, Math.PI * 2);
  ctx.stroke();

  if (blink > 0.55) {
    ctx.fillStyle = rgba(pal.mid, 0.9);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.05, r * 1.05 * (blink - 0.5) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function mixHex(a, b, t) {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawGills(ctx, rig, pal, dy, shark, species) {
  if (shark?.gills) {
    // shark: a row of gill slits behind the head
    for (let i = 0; i < shark.gills; i++) {
      const u = 0.21 + i * 0.026;
      const st = stationAt(rig, u);
      const top = -st.ht * 0.62 + dy(u);
      const bot = st.hb * 0.52 + dy(u);
      ctx.beginPath();
      ctx.moveTo(st.x + 0.006, top);
      ctx.quadraticCurveTo(st.x - 0.014, (top + bot) * 0.5, st.x + 0.002, bot);
      ctx.lineWidth = shark.gentle ? 0.0035 : 0.0055;
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(20,32,40,${shark.gentle ? 0.35 : 0.55})`;
      ctx.stroke();
    }
  } else {
    // bony fish: operculum edge — a rounded hook, high at the back,
    // curving forward and down over the cheek
    const st = stationAt(rig, 0.175);
    const wa = stationAt(rig, 0.2);
    const top = -st.ht * 0.9 + dy(0.175);
    const bot = st.hb * 0.72 + dy(0.175);
    ctx.beginPath();
    ctx.moveTo(st.x + 0.012, top);
    ctx.bezierCurveTo(
      st.x - 0.03, top + (bot - top) * 0.3,
      wa.x - 0.03, bot - (bot - top) * 0.18,
      st.x + 0.006, bot,
    );
    ctx.lineWidth = 0.008;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(pal.edge, 0.34);
    ctx.stroke();
    // soft highlight just in front of the operculum
    ctx.lineWidth = 0.006;
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(st.x + 0.02, top + 0.01);
    ctx.bezierCurveTo(
      st.x - 0.02, top + (bot - top) * 0.3,
      wa.x - 0.02, bot - (bot - top) * 0.2,
      st.x + 0.014, bot - 0.005,
    );
    ctx.stroke();
  }
  // pectoral base crease
  const st2 = stationAt(rig, 0.235);
  ctx.beginPath();
  ctx.moveTo(st2.x + 0.01, -st2.ht * 0.66 + dy(0.235));
  ctx.quadraticCurveTo(st2.x - 0.018, 0.02, st2.x - 0.004, st2.hb * 0.6 + dy(0.235));
  ctx.lineWidth = 0.009;
  ctx.strokeStyle = rgba(pal.edge, 0.16);
  ctx.stroke();
}

function drawLateralLine(ctx, rig, pal, dy) {
  ctx.save();
  ctx.setLineDash?.([0.006, 0.02]);
  ctx.beginPath();
  for (let u = 0.24; u < 0.96; u += 0.03) {
    const st = stationAt(rig, u);
    const y = -st.ht * 0.2 + dy(u);
    if (u === 0.24) ctx.moveTo(st.x, y);
    else ctx.lineTo(st.x, y);
  }
  ctx.lineWidth = 0.004;
  ctx.strokeStyle = rgba(pal.edge, 0.22);
  ctx.stroke();
  ctx.restore();
}

function drawMouth(ctx, rig, pal, v, dy) {
  const st = stationAt(rig, 0.03);
  const open = v.mouth ?? 0;
  const x = st.x + 0.004;
  const y = -st.ht * 0.1 + dy(0.03);
  ctx.save();
  ctx.lineCap = 'round';
  // upper jaw line, sweeping back toward the eye
  ctx.beginPath();
  ctx.moveTo(x, y - 0.004 - open * 0.012);
  ctx.quadraticCurveTo(x - 0.022, y + 0.004, x - 0.042, y + 0.012);
  ctx.lineWidth = 0.0075;
  ctx.strokeStyle = rgba(pal.edge, 0.55);
  ctx.stroke();
  // gape
  if (open > 0.02) {
    ctx.beginPath();
    ctx.moveTo(x, y - 0.002);
    ctx.quadraticCurveTo(x - 0.016, y + 0.004 + open * 0.012, x - 0.05, y + 0.012 + open * 0.02);
    ctx.quadraticCurveTo(x - 0.02, y + 0.006 - open * 0.004, x, y + 0.002);
    ctx.fillStyle = 'rgba(36,14,14,0.6)';
    ctx.fill();
  }
  ctx.restore();
}

let m0gentle = false;
function drawSharkMouth(ctx, rig, pal, dy, v) {
  // In profile a shark's gape reads as a long dark crescent running
  // back from the snout tip under the jaw, with a picket of teeth.
  const st0 = stationAt(rig, 0.0);
  const st1 = stationAt(rig, 0.12);
  const x0 = st0.x + 0.004;
  const y0 = (st0.hb - st0.ht) * 0.5 + 0.012 + dy(0.0);
  const x1 = st1.x + 0.02;
  const y1 = st1.hb - 0.008 + dy(0.12);
  const gentle = !!m0gentle;
  const open = (m0gentle ? 0.3 : 0.45) + (v.mouth ?? 0) * (m0gentle ? 0.3 : 0.55);
  const cx = (x0 + x1) * 0.5 - 0.01;
  const cy = (y0 + y1) * 0.5 + 0.03 * open;

  // the mouth itself
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx + 0.01, cy - 0.004, x1, y1);
  ctx.quadraticCurveTo(cx - 0.012, cy + 0.012 + 0.012 * open, x0 - 0.006, y0 + 0.02);
  ctx.closePath();
  ctx.fillStyle = 'rgba(40,18,20,0.86)';
  ctx.fill();

  // teeth along the upper jaw
  const N = 6;
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N;
    const t = f;
    const px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (cx + 0.01) + t * t * x1;
    const py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (cy - 0.004) + t * t * y1;
    const sz = 0.0058 * (0.65 + 0.5 * Math.sin(Math.PI * f));
    ctx.beginPath();
    ctx.moveTo(px - sz * 0.45, py + 0.001);
    ctx.lineTo(px + sz * 0.45, py + 0.001);
    ctx.lineTo(px, py + sz);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,238,228,0.8)';
    ctx.fill();
  }

  // jaw line highlight
  ctx.beginPath();
  ctx.moveTo(x0 - 0.002, y0 + 0.021);
  ctx.quadraticCurveTo(cx - 0.01, cy + 0.015 + 0.012 * open, x1 + 0.004, y1 + 0.004);
  ctx.strokeStyle = rgba(pal.belly, 0.45);
  ctx.lineWidth = 0.004;
  ctx.stroke();
}

function drawBarbels(ctx, rig, pal, spec, t, dy) {
  const st = stationAt(rig, 0.022);
  const y = st.hb * 0.2 + dy(0.03);
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    const L = spec.length * (k ? 1.3 : 0.8);
    ctx.moveTo(st.x + 0.012, y + k * 0.008);
    const wob = Math.sin(t * 2.4 + k) * 0.006;
    ctx.quadraticCurveTo(st.x - L * 0.5 + wob, y + L * 0.4, st.x - L + wob * 2, y + L * 0.85);
    ctx.lineWidth = 0.0055;
    ctx.strokeStyle = rgba(pal.belly, 0.9);
    ctx.stroke();
    ctx.lineWidth = 0.003;
    ctx.strokeStyle = rgba(pal.edge, 0.5);
    ctx.stroke();
  }
}

function drawBill(ctx, rig, pal, bill, dy) {
  // attaches at the very snout tip, on the body's midline
  const st = stationAt(rig, 0.0);
  const y = (st.hb - st.ht) * 0.5 * 0.35 + dy(0.0);
  const L = bill.length;
  const th = bill.thickness;
  ctx.beginPath();
  ctx.moveTo(st.x - 0.01, y - th * 0.9);
  ctx.bezierCurveTo(st.x + L * 0.45, y - th * 0.72, st.x + L * 0.8, y - th * 0.42, st.x + L, y);
  ctx.bezierCurveTo(st.x + L * 0.8, y + th * 0.4, st.x + L * 0.45, y + th * 0.68, st.x - 0.01, y + th * 0.9);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - th, 0, y + th);
  g.addColorStop(0, '#20323f');
  g.addColorStop(0.45, '#4a6274');
  g.addColorStop(1, '#93a2ad');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,26,0.6)';
  ctx.lineWidth = 0.003;
  ctx.stroke();
}

function drawTeeth(ctx, rig, dy) {
  // a small picket of teeth just inside the gape
  const st = stationAt(rig, 0.05);
  const y0 = -st.ht * 0.08 + dy(0.05) + 0.006;
  ctx.fillStyle = 'rgba(246,244,236,0.85)';
  for (let i = 0; i < 7; i++) {
    const x = st.x - 0.004 - i * 0.0085;
    const s = 0.0075 * (1 - i * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x - s * 0.55, y0 + s);
    ctx.lineTo(x + s * 0.35, y0 + s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBanner(ctx, rig, pal, spec, dy, t, tailAngle) {
  // long trailing white filament of the moorish idol
  const st = stationAt(rig, 0.3);
  const bx = st.x;
  const by = -st.ht - spec.height * 0.85 + dy(0.3);
  const L = spec.banner;
  ctx.beginPath();
  ctx.moveTo(bx + 0.01, by);
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    const x = bx - f * L * 0.9 - 0.02 * f;
    const y = by - f * L * 0.15 + Math.sin(t * 2.2 - f * 3) * 0.02 * f;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  for (let i = 10; i >= 0; i--) {
    const f = i / 10;
    const x = bx - f * L * 0.9 - 0.02 * f;
    const y = by - f * L * 0.15 + Math.sin(t * 2.2 - f * 3) * 0.02 * f - 0.02 * (1 - f) - 0.006;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(250,248,238,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,190,160,0.7)';
  ctx.lineWidth = 0.004;
  ctx.stroke();
}

export { stationAt, envelope };
