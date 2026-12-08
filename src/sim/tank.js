// ─────────────────────────────────────────────────────────────
//  The tank: water column, light, floating motes, surface caustics.
// ─────────────────────────────────────────────────────────────
import { clamp, lerp, noise1, hash, TAU } from '../lib/math.js';
import { rgba } from '../lib/color.js';
import { rng, createCanvas } from '../renderer/kit.js';

export class Tank {
  constructor(biome = 'reef') {
    this.w = 1000;
    this.h = 620;
    this.biome = biome;
    this.t = 0;
    this.motes = [];
    this.plankton = [];
    this.bubbles = [];
    this.ripples = [];
    this.school = [];
    this.rocks = [];
    this.weeds = [];
    this.pads = [];
    this.resize(1000, 620);
  }

  // body length in world pixels for a species of `size` metres
  lenFor(size) {
    const pxPerM = clamp(Math.min(this.w, this.h) / 2.9, 90, 260);
    const base = Math.log10(1 + size * 3.2);
    const len = (0.16 + base * 0.92) * pxPerM;
    return clamp(len, 34, this.h * 0.66);
  }
  pxSpeed(v) {
    return clamp((this.h / 620) * 46 * (0.35 + v), 18, 190);
  }
  margin(len) {
    return clamp(len * 0.75, 60, 240);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.buildAtmosphere();
    this.buildLayers();
  }

  // Static or slow-moving art is baked once per resize: the water
  // gradient, the vignette, the caustics tile and the rocks. Repainting
  // full-canvas gradients every frame is what kills the frame rate.
  buildLayers() {
    const c = this.ambient();
    // backdrop: water gradient + sun glow
    const bg = createCanvas(this.w, this.h);
    const g = bg.getContext('2d');
    const wg = g.createLinearGradient(0, 0, 0, this.h);
    wg.addColorStop(0, c.shallow);
    wg.addColorStop(0.32, c.mid);
    wg.addColorStop(1, c.deep);
    g.fillStyle = wg;
    g.fillRect(0, 0, this.w, this.h);
    const sg = g.createRadialGradient(this.w * 0.68, -this.h * 0.22, 10, this.w * 0.68, -this.h * 0.22, this.h * 1.05);
    sg.addColorStop(0, rgba(c.light, 0.42));
    sg.addColorStop(0.35, rgba(c.light, 0.12));
    sg.addColorStop(1, rgba(c.light, 0));
    g.fillStyle = sg;
    g.fillRect(0, 0, this.w, this.h);
    this.backdrop = bg;

    // vignette
    const ov = createCanvas(this.w, this.h);
    const o = ov.getContext('2d');
    const vg = o.createRadialGradient(this.w * 0.5, this.h * 0.45, this.h * 0.2, this.w * 0.5, this.h * 0.5, this.h * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.7, `rgba(0,0,0,${c.vignette * 0.18})`);
    vg.addColorStop(1, `rgba(0,0,0,${c.vignette})`);
    o.fillStyle = vg;
    o.fillRect(0, 0, this.w, this.h);
    this.vignette = ov;

    // rocks, baked flat
    const rk = createCanvas(this.w, this.h);
    const r = rk.getContext('2d');
    this.paintRocks(r);
    this.rockLayer = rk;
  }

  paintRocks(ctx) {
    for (const r of this.rocks) {
      const x = r.x * this.w;
      const y = this.h * 1.02;
      const w = r.w * this.w;
      const h = r.h * this.h;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      const n = r.dent;
      for (let i = 0; i <= n; i++) {
        const p = i / n;
        const px = x - w + p * w * 2;
        const py = y - Math.sin(Math.PI * Math.pow(p, 0.9)) * h * (0.7 + 0.3 * Math.sin(p * 9 + r.seed));
        ctx.lineTo(px, py);
      }
      ctx.lineTo(x + w, y);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, y - h, 0, y);
      g.addColorStop(0, 'rgba(22,52,58,0.55)');
      g.addColorStop(1, 'rgba(6,20,26,0.8)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = `rgba(150,205,200,${0.06 + r.hue * 0.05})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  buildAtmosphere() {
    const rand = rng(1337);
    this.motes = [];
    const n = Math.round((this.w * this.h) / 16000);
    for (let i = 0; i < n; i++) {
      this.motes.push({
        x: rand() * this.w,
        y: rand() * this.h,
        r: 0.5 + rand() * 2.2,
        a: 0.06 + rand() * 0.3,
        sp: 2 + rand() * 9,
        ph: rand() * TAU,
        drift: (rand() - 0.5) * 6,
      });
    }
    this.plankton = [];
    const pn = Math.round((this.w * this.h) / 26000);
    for (let i = 0; i < pn; i++) {
      this.plankton.push({
        x: rand() * this.w,
        y: this.h * (0.15 + rand() * 0.8),
        r: 1 + rand() * 2.6,
        ph: rand() * TAU,
        sp: 0.2 + rand() * 0.6,
      });
    }
    this.ripples = [];
    for (let i = 0; i < 7; i++) {
      this.ripples.push({ x: rand(), y: rand(), r: 40 + rand() * 160, sp: 0.4 + rand() * 0.8, a: 0.02 + rand() * 0.03 });
    }
    this.bubbles = [];

    // ── scenery: a distant bait ball, bottom rocks, swaying weeds
    this.school = [];
    const sn = 46;
    for (let i = 0; i < sn; i++) {
      this.school.push({
        x: rand(),
        y: 0.18 + rand() * 0.5,
        a: rand() * TAU,
        sp: 0.35 + rand() * 0.4,
        ph: rand() * TAU,
        r: 0.7 + rand() * 1.5,
        sc: 0.5 + rand() * 0.7,
        rad: 0.04 + rand() * 0.09,
        centre: rand() * 0.16,
      });
    }
    this.rocks = [];
    const rn = this.biome === 'deep' ? 3 : 6;
    for (let i = 0; i < rn; i++) {
      const cx = rand();
      const w = 0.04 + rand() * 0.09;
      this.rocks.push({
        x: cx,
        w: w,
        h: 0.012 + rand() * 0.03,
        hue: rand(),
        dent: 3 + Math.floor(rand() * 4),
        seed: rand() * 100,
      });
    }
    this.weeds = [];
    const wn = this.biome === 'deep' ? 6 : 22;
    for (let i = 0; i < wn; i++) {
      this.weeds.push({
        x: rand(),
        h: 0.05 + rand() * 0.16,
        w: 2 + rand() * 4,
        ph: rand() * TAU,
        sp: 0.5 + rand() * 0.9,
        twist: (rand() - 0.5) * 0.5,
        hue: rand(),
      });
    }
    this.pads = [];
    if (this.biome === 'pond') {
      for (let i = 0; i < 5; i++) this.pads.push({ x: rand(), r: 0.02 + rand() * 0.03, ph: rand() * TAU });
    }
  }

  ambient() {
    // returns the water colours for this biome
    switch (this.biome) {
      case 'river':
        return { deep: '#0a2a26', mid: '#12574a', shallow: '#2b7f5e', light: '#a8e6b0', vignette: 0.55 };
      case 'deep':
        return { deep: '#02080f', mid: '#062231', shallow: '#0d4257', light: '#7fd6e0', vignette: 0.86 };
      case 'pond':
        return { deep: '#122513', mid: '#244a1e', shallow: '#4d7c2c', light: '#d9efa0', vignette: 0.62 };
      case 'reef':
      default:
        return { deep: '#041a28', mid: '#083f52', shallow: '#0f6b7c', light: '#9fe8ee', vignette: 0.7 };
    }
  }

  update(dt) {
    this.t += dt;
    const t = this.t;
    for (const m of this.motes) {
      m.y -= m.sp * dt * 0.35;
      m.x += (m.drift + Math.sin(t * 0.5 + m.ph) * 4) * dt;
      if (m.y < -6) {
        m.y = this.h + 6;
        m.x = Math.random() * this.w;
      }
      if (m.x < -6) m.x = this.w + 6;
      if (m.x > this.w + 6) m.x = -6;
    }
    for (const p of this.plankton) {
      p.y += Math.sin(t * p.sp + p.ph) * 3 * dt;
      p.x += Math.cos(t * p.sp * 0.7 + p.ph) * 3 * dt;
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.sp * dt;
      b.x += Math.sin(t * 3 + b.ph) * 14 * dt;
      b.life -= dt;
      if (b.y < -20 || b.life <= 0) this.bubbles.splice(i, 1);
    }
  }

  bubble(x, y) {
    if (this.bubbles.length > 90) return;
    this.bubbles.push({
      x, y,
      r: 1.5 + Math.random() * 4,
      sp: 20 + Math.random() * 55,
      ph: Math.random() * TAU,
      life: 3 + Math.random() * 5,
    });
  }

  // ── background water + light
  drawWater(ctx) {
    if (this.backdrop) {
      ctx.drawImage(this.backdrop, 0, 0);
      return;
    }
    const c = this.ambient();
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, c.shallow);
    g.addColorStop(0.32, c.mid);
    g.addColorStop(1, c.deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  drawRays(ctx) {
    const c = this.ambient();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = 5;
    for (let i = 0; i < n; i++) {
      const seed = i * 12.9898;
      const baseX = ((hash(seed) * 1.2 - 0.1) * this.w);
      const sway = Math.sin(this.t * 0.19 + i * 1.7) * this.w * 0.035;
      const width = this.w * (0.05 + hash(seed + 4) * 0.09);
      const a = 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(this.t * 0.24 + i * 2.1));
      const g = ctx.createLinearGradient(baseX, 0, baseX + width * 1.6, this.h);
      g.addColorStop(0, rgba(c.light, a));
      g.addColorStop(0.45, rgba(c.light, a * 0.55));
      g.addColorStop(1, rgba(c.light, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(baseX - width * 0.35 + sway, -30);
      ctx.lineTo(baseX + width * 0.35 + sway, -30);
      ctx.lineTo(baseX + width * 1.9 + sway * 1.6, this.h);
      ctx.lineTo(baseX + width * 0.3 + sway * 1.5, this.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawCaustics(ctx) {
    // A sparse lattice of soft, drifting highlights. Cheap (a few dozen
    // ellipse fills) and it fades out with depth instead of banding.
    const step = 82;
    const depth = this.h * 0.5;
    const t = this.t;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let y = 0; y < depth; y += step) {
      const rowFade = Math.pow(1 - y / depth, 1.9) * 0.1;
      if (rowFade < 0.004) continue;
      for (let x = -step; x < this.w + step; x += step) {
        const n1 = noise1(x * 0.0075 + t * 0.33);
        const n2 = noise1(y * 0.011 - t * 0.27 + 31);
        const v = Math.max(0, n1 * 0.6 + n2 * 0.6) ** 2;
        if (v < 0.015) continue;
        const a = v * rowFade;
        ctx.fillStyle = `rgba(210,255,248,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(
          x + step * 0.5 + n1 * step * 0.5,
          y + step * 0.5 + n2 * step * 0.4,
          9 + v * 22,
          3 + v * 7,
          n2 * 1.2,
          0,
          TAU,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPlankton(ctx) {
    ctx.save();
    for (const p of this.plankton) {
      const a = 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(this.t * p.sp * 2 + p.ph));
      ctx.fillStyle = `rgba(210,245,240,${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawMotes(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      const a = m.a * (0.55 + 0.45 * Math.sin(this.t * 0.8 + m.ph));
      ctx.fillStyle = `rgba(200,240,235,${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBubbles(ctx) {
    ctx.save();
    for (const b of this.bubbles) {
      ctx.strokeStyle = `rgba(210,250,250,${0.35 * clamp(b.life / 2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = `rgba(230,255,255,${0.12 * clamp(b.life / 2)})`;
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.5 * clamp(b.life / 2)})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ── distant school: tiny silhouettes that give the water depth
  drawSchool(ctx) {
    const t = this.t;
    ctx.save();
    for (const f of this.school) {
      const cx = (f.centre + 0.5 + Math.sin(t * 0.06 + f.ph) * 0.18) * this.w;
      const cy = (f.y + Math.sin(t * 0.13 + f.ph * 2) * 0.02) * this.h;
      const x = cx + Math.cos(f.a + t * f.sp * 0.12) * f.rad * this.w;
      const y = cy + Math.sin(f.a + t * f.sp * 0.12) * f.rad * this.h * 0.5;
      const dir = Math.cos(f.a + t * f.sp * 0.12) > 0 ? 1 : -1;
      const len = 7 * f.sc;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      ctx.fillStyle = `rgba(170,225,225,${0.05 + 0.05 * Math.sin(t * f.sp + f.ph)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.5, len * 0.16, 0, 0, TAU);
      ctx.moveTo(-len * 0.45, 0);
      ctx.lineTo(-len * 0.85, -len * 0.22);
      ctx.lineTo(-len * 0.85, len * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ── bottom scenery: rocks and swaying weeds
  drawScenery(ctx) {
    const t = this.t;
    // baked rocks
    if (this.rockLayer) ctx.drawImage(this.rockLayer, 0, 0);
    // weeds
    for (const w of this.weeds) {
      const x = w.x * this.w;
      const base = this.h * 1.02;
      const h = w.h * this.h;
      ctx.beginPath();
      ctx.moveTo(x - w.w * 0.5, base);
      const segs = 12;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const p = i / segs;
        const sway = Math.sin(t * w.sp * 1.6 + w.ph + p * 2.4) * h * 0.09 * p * p + w.twist * h * 0.06 * p;
        pts.push([x + sway, base - p * h]);
      }
      for (const [px, py] of pts) ctx.lineTo(px - w.w * 0.5 * (1 - (base - py) / h), py);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = i / segs;
        ctx.lineTo(pts[i][0] + w.w * 0.5 * (1 - p), pts[i][1]);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(${30 + w.hue * 34},${92 + w.hue * 44},${62 + w.hue * 26},0.42)`;
      ctx.fill();
    }
    // lily pads for the pond
    for (const p of this.pads) {
      const x = (p.x + Math.sin(t * 0.1 + p.ph) * 0.01) * this.w;
      const y = this.h * 0.04 + Math.sin(t * 0.3 + p.ph) * 3;
      const r = p.r * this.w;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 0.2 + p.ph) * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.42, 0, 0.28, TAU - 0.28);
      ctx.closePath();
      ctx.fillStyle = 'rgba(58,110,54,0.5)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,200,120,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawVignette(ctx) {
    if (this.vignette) {
      ctx.drawImage(this.vignette, 0, 0);
      return;
    }
    const c = this.ambient();
    const g = ctx.createRadialGradient(this.w * 0.5, this.h * 0.45, this.h * 0.2, this.w * 0.5, this.h * 0.5, this.h * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.7, `rgba(0,0,0,${c.vignette * 0.18})`);
    g.addColorStop(1, `rgba(0,0,0,${c.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
  }
}
