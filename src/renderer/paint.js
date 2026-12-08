// ─────────────────────────────────────────────────────────────
//  Body paint shader.
//  Applies the base dorsal→ventral gradient, then the species'
//  marking layers, clipped to the body silhouette. Everything is
//  drawn in body units; the caller has already applied the scale.
// ─────────────────────────────────────────────────────────────
import { rgba, mix } from '../lib/color.js';
import { clamp, lerp, smoothstep, fbm2 } from '../lib/math.js';
import { rng } from './kit.js';

function yTopAt(rig, u) {
  const s = rig.spine;
  const f = clamp(u) * (s.length - 1);
  const i = Math.min(s.length - 2, Math.floor(f));
  const t = f - i;
  return -lerp(s[i].ht, s[i + 1].ht, t);
}
function yBotAt(rig, u) {
  const s = rig.spine;
  const f = clamp(u) * (s.length - 1);
  const i = Math.min(s.length - 2, Math.floor(f));
  const t = f - i;
  return lerp(s[i].hb, s[i + 1].hb, t);
}
const xAt = (u) => 0.5 - u;

export function paintBody(ctx, rig, pal, patterns, opt = {}) {
  ctx.save();
  // ── base: mid-toned flank, then a dorsal cap and a belly wash.
  // Splitting them keeps the dark band on the back of both slender
  // and deep-bodied species.
  let hmax = 0.05;
  for (const st of rig.spine) hmax = Math.max(hmax, st.ht, st.hb);
  ctx.fillStyle = pal.mid;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);

  const backG = ctx.createLinearGradient(0, -hmax * 1.04, 0, hmax * 0.42);
  backG.addColorStop(0, mix(pal.back, '#000000', 0.2));
  backG.addColorStop(0.35, pal.back);
  backG.addColorStop(0.72, mix(pal.back, pal.mid, 0.7));
  backG.addColorStop(1, rgba(mix(pal.back, pal.mid, 1), 0));
  ctx.fillStyle = backG;
  ctx.fillRect(-0.6, -0.4, 1.2, hmax * 1.5 + 0.4);

  const bellyG = ctx.createLinearGradient(0, -hmax * 0.05, 0, hmax * 1.04);
  bellyG.addColorStop(0, rgba(pal.belly, 0));
  bellyG.addColorStop(0.45, rgba(pal.belly, 0.75));
  bellyG.addColorStop(1, mix(pal.belly, '#ffffff', 0.5));
  ctx.fillStyle = bellyG;
  ctx.fillRect(-0.6, -hmax * 0.06, 1.2, hmax * 1.1 + 0.4);

  // soft vertical falloff so flanks don't look like flat cardboard
  const vg = ctx.createLinearGradient(-0.5, 0, 0.55, 0);
  vg.addColorStop(0, 'rgba(0,0,0,0.18)');
  vg.addColorStop(0.22, 'rgba(0,0,0,0)');
  vg.addColorStop(0.8, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);

  const seed = opt.seed ?? 1;

  for (const p of patterns || []) {
    ctx.save();
    switch (p.type) {
      case 'scales':
        drawScales(ctx, rig, pal, p, seed);
        break;
      case 'sheen':
        drawSheen(ctx, pal, p);
        break;
      case 'mottle':
        drawMottle(ctx, rig, p, seed, 1);
        break;
      case 'patch':
        drawPatch(ctx, rig, p, seed);
        break;
      case 'stipple':
        drawStipple(ctx, rig, p, seed);
        break;
      case 'bars':
        drawBars(ctx, rig, p, seed);
        break;
      case 'bar':
        drawAngledBars(ctx, p);
        break;
      case 'band':
        drawBand(ctx, rig, p);
        break;
      case 'stripe':
        drawStripe(ctx, rig, p);
        break;
      case 'glow':
        drawStripe(ctx, rig, { ...p, glow: p.glow ?? p.color });
        break;
      case 'gradient':
        drawGradient(ctx, pal, p);
        break;
      case 'blotchBeans':
        drawBeans(ctx, rig, p, seed);
        break;
      case 'finlet':
        drawFinlets(ctx, rig, p);
        break;
      case 'mask':
        drawMask(ctx, rig, p);
        break;
      case 'spineBand':
        drawSpineBand(ctx, rig, p);
        break;
      case 'mandala':
        drawMandala(ctx, rig, p, seed);
        break;
      case 'checker':
        drawChecker(ctx, rig, p, seed);
        break;
      case 'counterShade':
        drawCounterShade(ctx, rig, p);
        break;
      case 'needleBand':
        drawStripe(ctx, rig, p);
        break;
      case 'blush':
        drawBlush(ctx, p);
        break;
      default:
        break;
    }
    ctx.restore();
  }
  ctx.restore();
}

// ── layers ───────────────────────────────────────────────────

function drawScales(ctx, rig, pal, p, seed) {
  const step = p.size ?? 0.025;
  const rows = Math.ceil(0.66 / (step * 0.8)) + 3;
  const cols = Math.ceil(1.08 / step) + 3;
  const base = p.edge ?? pal.edge;
  ctx.lineCap = 'round';
  for (let r = 0; r < rows; r++) {
    const y = -0.33 + r * step * 0.8;
    const off = (r % 2) * step * 0.5;
    for (let c = 0; c < cols; c++) {
      const x = -0.54 + c * step + off;
      const u = 0.5 - x;
      if (u < 0.015 || u > 0.995) continue;
      const top = yTopAt(rig, u);
      const bot = yBotAt(rig, u);
      if (y < top + step * 0.15 || y > bot - step * 0.1) continue;
      // fade out toward snout & tail, and near the belly line
      const fadeX = smoothstep(clamp(u / 0.1)) * smoothstep(clamp((1 - u) / 0.06));
      const n = fbm2(x * 26 + seed * 3.3, y * 26);
      const a = p.alpha * (0.35 + 0.75 * n) * fadeX;
      if (a < 0.004) continue;
      const s = step * (0.5 + n * 0.12);
      // a scale: two soft arcs (the exposed edge of the overlapping plate)
      ctx.strokeStyle = rgba(base, a * 0.9);
      ctx.lineWidth = step * (0.1 + n * 0.05);
      ctx.beginPath();
      ctx.arc(x, y - s * 0.55, s, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      if (p.contrast) {
        ctx.strokeStyle = `rgba(255,255,255,${0.09 * p.contrast * (0.4 + n)})`;
        ctx.lineWidth = step * 0.07;
        ctx.beginPath();
        ctx.arc(x, y - s * 0.42, s, Math.PI * 0.22, Math.PI * 0.78);
        ctx.stroke();
      }
    }
  }
}

function drawSheen(ctx, pal, p) {
  const g = ctx.createLinearGradient(-0.1, -0.22, 0.25, 0.12);
  const c = p.color ?? '#ffffff';
  g.addColorStop(0, `rgba(255,255,255,0)`);
  g.addColorStop(0.35, rgba(c, p.alpha));
  g.addColorStop(0.62, `rgba(255,255,255,${p.alpha * 0.25})`);
  g.addColorStop(1, `rgba(255,255,255,0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
  // specular band along the upper flank
  const s = ctx.createLinearGradient(0, -0.14, 0, -0.04);
  s.addColorStop(0, 'rgba(255,255,255,0)');
  s.addColorStop(0.5, `rgba(255,255,255,${0.16 + p.alpha * 0.2})`);
  s.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = s;
  ctx.fillRect(-0.5, -0.16, 1.0, 0.12);
}

function blob(ctx, x, y, rx, ry, rot, color, alpha, soft = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  if (soft) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(0.7, rgba(color, alpha * 0.85));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
  } else ctx.fillStyle = rgba(color, alpha);
  ctx.fill();
  ctx.restore();
}

function drawMottle(ctx, rig, p, seed, mul) {
  const r = rng(seed * 977 + (p.seed ?? 1));
  for (let i = 0; i < (p.count ?? 60) * mul; i++) {
    const u = r();
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    const y = lerp(top, bot, 0.12 + r() * 0.82);
    const rad = (p.radius ?? 0.012) * (0.5 + r());
    blob(ctx, xAt(u), y, rad * (0.8 + r() * 0.6), rad, r() * Math.PI, p.color, p.alpha * (0.5 + r() * 0.5));
  }
}

function drawPatch(ctx, rig, p, seed) {
  if (p.at) {
    blob(ctx, p.at[0], p.at[1], p.size, p.size * 0.8, 0, p.color, p.alpha, false);
    return;
  }
  const r = rng(seed * 131 + (p.seed ?? 1));
  const n = p.count ?? 3;
  for (let i = 0; i < n; i++) {
    const u = 0.12 + r() * 0.74;
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    const y = lerp(top, bot, 0.2 + r() * 0.5);
    const rad = (p.size ?? 0.16) * (0.55 + r() * 0.7);
    // irregular koi patch: a cluster of overlapping soft-edged blobs
    const k = 4 + Math.floor(r() * 4);
    for (let j = 0; j < k; j++) {
      const a = r() * Math.PI * 2;
      const d = rad * 0.5 * r();
      blob(ctx, xAt(u) + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, rad * (0.6 + r() * 0.5), rad * (0.35 + r() * 0.35), r() * 3, p.color, p.alpha, false);
    }
  }
}

function drawStipple(ctx, rig, p, seed) {
  const r = rng(seed * 733 + (p.seed ?? 1));
  const n = p.count ?? 200;
  for (let i = 0; i < n; i++) {
    const u = r();
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    let y = lerp(top, bot, r());
    if (p.upperOnly && y > 0.02) y = lerp(top, 0.02, r());
    const rad = (p.radius ?? 0.006) * (0.6 + r() * 0.7);
    ctx.fillStyle = rgba(p.color, p.alpha * (0.55 + r() * 0.45));
    ctx.beginPath();
    ctx.arc(xAt(u), y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBars(ctx, rig, p, seed) {
  const n = p.count ?? 8;
  const width = p.width ?? 0.02;
  for (let i = 0; i < n; i++) {
    const u = 0.04 + i * (0.92 / n);
    const x = xAt(u);
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    ctx.beginPath();
    const wob = p.wavy ?? 0.3;
    ctx.moveTo(x - width, top - 0.02);
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const y = lerp(top - 0.02, bot + 0.02, t);
      const dx = Math.sin(t * 5 + i * 1.7) * width * wob + (p.tilt ?? 0) * t;
      ctx.lineTo(x + dx, y);
    }
    for (let s = 8; s >= 0; s--) {
      const t = s / 8;
      const y = lerp(top - 0.02, bot + 0.02, t);
      const dx = Math.sin(t * 5 + i * 1.7) * width * wob + (p.tilt ?? 0) * t;
      ctx.lineTo(x + dx + width, y);
    }
    ctx.closePath();
    ctx.fillStyle = rgba(p.color, p.alpha);
    ctx.fill();
  }
}

function drawAngledBars(ctx, p) {
  const n = p.count ?? 12;
  for (let i = 0; i < n; i++) {
    const x = -0.4 + i * (0.85 / n);
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(p.tilt ?? 0.3);
    ctx.fillStyle = rgba(p.color, p.alpha);
    ctx.beginPath();
    const c = p.curve ?? 0;
    ctx.moveTo(0, -0.35);
    ctx.quadraticCurveTo(c, 0, 0, 0.35);
    ctx.lineTo((p.width ?? 0.02), 0.35);
    ctx.quadraticCurveTo((p.width ?? 0.02) + c, 0, (p.width ?? 0.02), -0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawBand(ctx, rig, p) {
  const u = p.u;
  const x = xAt(u);
  const top = yTopAt(rig, u);
  const bot = yBotAt(rig, u);
  const w = p.width;
  const tilt = p.tilt ?? 0;
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = lerp(top - 0.03, bot + 0.03, t);
    pts.push([x - w / 2 + tilt * t + Math.sin(t * 3) * w * 0.12, y]);
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const y = lerp(top - 0.03, bot + 0.03, t);
    pts.push([x + w / 2 + tilt * t + Math.sin(t * 3) * w * 0.12, y]);
  }
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = rgba(p.color, p.alpha);
  ctx.fill();
  if (p.outline) {
    ctx.lineWidth = 0.008;
    ctx.strokeStyle = rgba(p.outline, 0.85);
    ctx.stroke();
  }
}

function drawStripe(ctx, rig, p, seed) {
  const y = p.y ?? 0;
  const th = p.thickness ?? 0.02;
  const soft = p.soft ?? true;
  const pts = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const u = 0.02 + (i / N) * 0.96;
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    const yy = y + Math.sin(u * 3.4 + (seed ?? 0)) * 0.003;
    pts.push([xAt(u), Math.min(Math.max(yy, top + 0.006), bot - 0.006), u]);
  }
  // taper: thin at the head, widest at mid-body, fading into the peduncle
  const wAt = (u) => th * (0.22 + 0.78 * Math.sin(Math.PI * Math.pow(clamp((u - 0.03) / 0.94), 0.7)));
  ctx.beginPath();
  pts.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy - wAt(pts[i][2]) / 2) : ctx.moveTo(x, yy - wAt(pts[i][2]) / 2)));
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] + wAt(pts[i][2]) / 2);
  ctx.closePath();

  const g = ctx.createLinearGradient(-0.4, 0, 0.5, 0);
  g.addColorStop(0, rgba(p.color, 0.1));
  g.addColorStop(0.35, rgba(p.color, p.alpha));
  g.addColorStop(0.85, rgba(p.color, p.alpha * 0.85));
  g.addColorStop(1, rgba(p.color, 0.15));
  ctx.fillStyle = g;
  if (p.glow) {
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 0.06;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  if (soft) {
    // feather the edges with a second, narrower pass
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawGradient(ctx, pal, p) {
  const g = ctx.createLinearGradient(0, -0.3, 0, 0.3);
  g.addColorStop(0, rgba(p.from, p.alpha));
  g.addColorStop(0.55, rgba(p.from, p.alpha * 0.4));
  g.addColorStop(1, rgba(p.to, p.alpha));
  ctx.fillStyle = g;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
}

function drawBeans(ctx, rig, p, seed) {
  // pike: pale bean-shaped blotches arranged along the flank
  const r = rng(seed * 313 + (p.seed ?? 1));
  const n = p.count ?? 40;
  for (let i = 0; i < n; i++) {
    const u = 0.06 + (i / n) * 0.9 + r() * 0.02;
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    const row = r();
    const y = lerp(top, bot, 0.25 + row * 0.55);
    const rad = (p.radius ?? 0.02) * (0.6 + r() * 0.8);
    ctx.save();
    ctx.translate(xAt(u), y);
    ctx.rotate((r() - 0.5) * 0.7);
    ctx.beginPath();
    // bean: two lobes
    ctx.ellipse(-rad * 0.5, 0, rad * 0.62, rad * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(rad * 0.5, 0, rad * 0.62, rad * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(p.color, p.alpha * (0.6 + r() * 0.4));
    ctx.fill();
    ctx.restore();
  }
}

function drawFinlets(ctx, rig, p) {
  const n = p.count ?? 7;
  for (let i = 0; i < n; i++) {
    const u = 0.9 + (i / n) * 0.07;
    const top = yTopAt(rig, u);
    ctx.fillStyle = rgba(p.color, p.alpha);
    ctx.beginPath();
    ctx.moveTo(xAt(u) - 0.008, top + 0.004);
    ctx.lineTo(xAt(u) + 0.004, top - 0.035);
    ctx.lineTo(xAt(u) + 0.012, top + 0.004);
    ctx.closePath();
    ctx.fill();
  }
}

function drawMask(ctx, rig, p) {
  const u = p.u;
  const x = xAt(u);
  const top = yTopAt(rig, 0) - 0.03;
  const bot = yBotAt(rig, 0) + 0.03;
  ctx.beginPath();
  ctx.moveTo(0.62, top);
  ctx.lineTo(x + 0.03, top);
  ctx.quadraticCurveTo(x - 0.015, 0, x + 0.03, bot);
  ctx.lineTo(0.62, bot);
  ctx.closePath();
  ctx.fillStyle = rgba(p.color, p.alpha);
  ctx.fill();
}

function drawSpineBand(ctx, rig, p) {
  ctx.save();
  ctx.translate(xAt(p.u), 0);
  ctx.rotate(p.angle ?? 0.4);
  ctx.fillStyle = rgba(p.color, p.alpha);
  ctx.beginPath();
  const w = p.width;
  ctx.moveTo(-w / 2, -0.4);
  ctx.quadraticCurveTo(0, 0, -w / 2, 0.4);
  ctx.lineTo(w / 2, 0.4);
  ctx.quadraticCurveTo(w * 0.2, 0, w / 2, -0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMandala(ctx, rig, p, seed) {
  const r = rng(seed * 211 + (p.seed ?? 1));
  const n = p.count ?? 50;
  ctx.lineWidth = 0.0035;
  for (let i = 0; i < n; i++) {
    const u = r();
    const top = yTopAt(rig, u);
    const bot = yBotAt(rig, u);
    const y = lerp(top, bot, r());
    const size = (p.size ?? 0.04) * (0.35 + r() * 0.65);
    ctx.strokeStyle = rgba(p.color, p.alpha * (0.4 + r() * 0.6));
    const cx = xAt(u);
    ctx.beginPath();
    ctx.arc(cx, y, size, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y, size * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawChecker(ctx, rig, p, seed) {
  const r = rng(seed * 97 + (p.seed ?? 1));
  const step = p.size ?? 0.03;
  for (let row = -14; row <= 14; row++) {
    for (let col = -18; col <= 18; col++) {
      const x = col * step * 0.86 + (row % 2) * step * 0.43;
      const y = row * step * 0.62;
      if (Math.abs(x) > 0.55 || Math.abs(y) > 0.35) continue;
      if (hash2(row, col, r) > 0.62) continue;
      const rad = step * (0.18 + hash2(row, col, r) * 0.16);
      ctx.fillStyle = rgba(p.color, p.alpha * (0.6 + hash2(col, row, r) * 0.4));
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
function hash2(a, b, r) {
  const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5453;
  return v - Math.floor(v);
}

function drawCounterShade(ctx, rig, p) {
  const g = ctx.createLinearGradient(0, -0.22, 0, 0.05);
  g.addColorStop(0, rgba(p.color, p.alpha));
  g.addColorStop(0.55, rgba(p.color, p.alpha * 0.25));
  g.addColorStop(1, rgba(p.color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.6);
}

function drawBlush(ctx, p) {
  const g = ctx.createRadialGradient(0.1, p.y, 0, 0.1, p.y, p.radius);
  g.addColorStop(0, rgba(p.color, p.alpha));
  g.addColorStop(1, rgba(p.color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
}
