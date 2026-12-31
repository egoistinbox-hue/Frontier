/** Spacing of rail samples in metres. */
export const STEP = 0.6;
/** Rail samples carry a position and a dorsal vector. */
export const RAIL = 6;

/** Height gained by a circular arc that turns from pitch `a` to pitch `b`. */
export const climbOf = (a: number, b: number, rho: number) => rho * (b >= a ? Math.cos(a) - Math.cos(b) : Math.cos(b) - Math.cos(a));
/** Ground covered by the same arc. */
export const runOf = (a: number, b: number, rho: number) => rho * Math.abs(Math.sin(b) - Math.sin(a));

/**
 * Draws a route out of arcs and straights. Because every turn has an explicit
 * radius, a body that follows the route can never fold tighter than its armour.
 */
export class Turtle {
  readonly pts: number[] = [];
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  len = 0;
  constructor(x: number, y: number, z: number, yaw: number, pitch: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.pitch = pitch;
    this.mark();
  }
  private mark() {
    const c = Math.cos(this.pitch),
      s = Math.sin(this.pitch);
    this.pts.push(this.x, this.y, this.z, -Math.sin(this.yaw) * s, c, -Math.cos(this.yaw) * s);
  }
  /** Move `len` metres, changing pitch and yaw evenly on the way. */
  go(len: number, dPitch = 0, dYaw = 0) {
    if (len < 1e-3) {
      this.pitch += dPitch;
      this.yaw += dYaw;
      return this;
    }
    const n = Math.max(1, Math.round(len / STEP)),
      d = len / n;
    for (let i = 0; i < n; i++) {
      this.pitch += dPitch / n / 2;
      this.yaw += dYaw / n / 2;
      const c = Math.cos(this.pitch);
      this.x += Math.sin(this.yaw) * c * d;
      this.y += Math.sin(this.pitch) * d;
      this.z += Math.cos(this.yaw) * c * d;
      this.pitch += dPitch / n / 2;
      this.yaw += dYaw / n / 2;
      this.mark();
    }
    this.len += len;
    return this;
  }
  /** Turn to an absolute pitch along an arc of radius `rho`. */
  arc(to: number, rho: number, dYaw = 0) {
    return this.go(Math.abs(to - this.pitch) * rho, to - this.pitch, dYaw);
  }
  /** Spread a small height correction over the last part of the route. */
  land(y: number) {
    const n = this.pts.length / RAIL,
      e = y - this.y,
      from = Math.floor(n * 0.45);
    for (let i = from; i < n; i++) {
      const t = (i - from) / Math.max(1, n - 1 - from);
      this.pts[i * RAIL + 1] += e * t * t * (3 - 2 * t);
    }
    this.y = y;
    return this;
  }
}

/** Evenly spaced copy of a polyline of rail samples. */
export function resample(raw: number[], step = STEP) {
  const out = raw.slice(0, RAIL);
  let acc = 0,
    len = 0;
  for (let i = RAIL; i < raw.length; i += RAIL) {
    const o = i - RAIL,
      d = Math.hypot(raw[i] - raw[o], raw[i + 1] - raw[o + 1], raw[i + 2] - raw[o + 2]);
    if (d < 1e-6) continue;
    while (acc + step <= len + d) {
      acc += step;
      const t = (acc - len) / d;
      for (let q = 0; q < RAIL; q++) out.push(raw[o + q] + (raw[i + q] - raw[o + q]) * t);
    }
    len += d;
  }
  return out;
}

function ease(p: number[], rho: number, step: number, passes: number) {
  const n = p.length / RAIL,
    lim = (step * step) / rho;
  for (let it = 0; it < passes; it++) {
    let worst = 0;
    for (let i = 2; i < n - 1; i++) {
      const b = i * RAIL,
        a = b - RAIL,
        c = b + RAIL;
      const dx = p[a] + p[c] - 2 * p[b],
        dy = p[a + 1] + p[c + 1] - 2 * p[b + 1],
        dz = p[a + 2] + p[c + 2] - 2 * p[b + 2],
        d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d <= lim) continue;
      const k = 0.5 * (1 - lim / d);
      p[b] += dx * k;
      p[b + 1] += dy * k;
      p[b + 2] += dz * k;
      if (d > worst) worst = d;
    }
    if (worst <= lim * 1.06) return;
  }
}
/**
 * Opens up every corner sharper than `rho` and leaves gentle stretches alone.
 * A coarse pass spreads wide turns quickly, a fine pass cleans up after it. The
 * first two samples never move, so the route always leaves along the body.
 */
export function relax(p: number[], rho: number) {
  let sharp = false;
  const lim = (STEP * STEP) / rho;
  for (let b = RAIL * 2; b < p.length - RAIL && !sharp; b += RAIL) sharp = Math.hypot(p[b - RAIL] + p[b + RAIL] - 2 * p[b], p[b - RAIL + 1] + p[b + RAIL + 1] - 2 * p[b + 1], p[b - RAIL + 2] + p[b + RAIL + 2] - 2 * p[b + 2]) > lim * 1.1;
  if (!sharp) return p;
  const wide = STEP * 4,
    c = resample(p, wide);
  if (c.length >= RAIL * 5) {
    c.push(...p.slice(p.length - RAIL));
    ease(c, rho, wide, 160);
    // keep the original departure, then rejoin the opened-up route
    p = resample([...p.slice(0, RAIL * 2), ...c.slice(RAIL)], STEP);
  }
  ease(p, rho, STEP, 110);
  return resample(p, STEP);
}
