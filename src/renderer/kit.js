// ─────────────────────────────────────────────────────────────
//  Tiny canvas-agnostic path kit.
//  Records path commands so they can be replayed onto any 2D
//  context (browser canvas or a node-side rasteriser).
// ─────────────────────────────────────────────────────────────
export class P {
  constructor() {
    this.cmd = [];
  }
  m(x, y) {
    this.cmd.push(0, x, y);
    return this;
  }
  l(x, y) {
    this.cmd.push(1, x, y);
    return this;
  }
  q(cx, cy, x, y) {
    this.cmd.push(2, cx, cy, x, y);
    return this;
  }
  c(c1x, c1y, c2x, c2y, x, y) {
    this.cmd.push(3, c1x, c1y, c2x, c2y, x, y);
    return this;
  }
  close() {
    this.cmd.push(4);
    return this;
  }
  // Move through a list of points. With smooth=true this is a
  // Catmull-Rom spline converted to cubic beziers, so the curve
  // passes *through* every point (corners stay sharp where needed).
  poly(pts, smooth = true) {
    if (!pts.length) return this;
    if (!smooth || pts.length < 3) {
      this.m(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) this.l(pts[i][0], pts[i][1]);
      return this;
    }
    const n = pts.length;
    this.m(pts[0][0], pts[0][1]);
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(n - 1, i + 2)];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      this.c(c1x, c1y, c2x, c2y, p2[0], p2[1]);
    }
    return this;
  }
  replay(ctx) {
    ctx.beginPath();
    const c = this.cmd;
    let i = 0;
    while (i < c.length) {
      const op = c[i++];
      if (op === 0) {
        ctx.moveTo(c[i++], c[i++]);
      } else if (op === 1) {
        ctx.lineTo(c[i++], c[i++]);
      } else if (op === 2) {
        ctx.quadraticCurveTo(c[i++], c[i++], c[i++], c[i++]);
      } else if (op === 3) {
        ctx.bezierCurveTo(c[i++], c[i++], c[i++], c[i++], c[i++], c[i++]);
      } else {
        ctx.closePath();
      }
    }
  }
  fill(ctx) {
    this.replay(ctx);
    ctx.fill();
  }
  stroke(ctx) {
    this.replay(ctx);
    ctx.stroke();
  }
  clip(ctx) {
    this.replay(ctx);
    ctx.clip();
  }
}

export function pathFromPoints(pts, smooth = true, close = true) {
  const p = new P();
  p.poly(pts, smooth);
  if (close) p.close();
  return p;
}

// Deterministic random
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function createCanvas(w, h) {
  // A plain document canvas is the most portable drawImage() source,
  // so prefer it; fall back to OffscreenCanvas, then a host hook.
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return globalThis.__makeCanvas(w, h);
}
