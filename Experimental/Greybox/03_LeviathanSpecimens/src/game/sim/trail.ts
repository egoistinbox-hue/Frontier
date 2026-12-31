/**
 * Path memory of a leviathan's head, stored at uniform arc-length steps.
 * The body simply re-lives the head's journey, so a creature that steered
 * around a tree, wound up a cliff or dived through a hole keeps every coil
 * exactly on that route. Sampling is a direct index: O(1) per segment.
 */
export class Trail {
  readonly ds: number;
  readonly cap: number;
  private b: Float32Array;
  /** 1 where the body grips something (a cliff, a tower) and must not sag. */
  private grip: Uint8Array;
  private moved: Uint8Array;
  private head = 0;
  private n = 0;
  hx = 0;
  hy = 0;
  hz = 0;
  nx = 0;
  ny = 1;
  nz = 0;
  private rest = 0;
  constructor(length: number, ds = 0.45) {
    this.ds = ds;
    this.cap = Math.ceil(length / ds) + 8;
    this.b = new Float32Array(this.cap * 6);
    this.grip = new Uint8Array(this.cap);
    this.moved = new Uint8Array(this.cap);
  }
  /** Lay the whole body out behind the head along a direction. */
  reset(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    this.n = this.cap;
    this.head = 0;
    for (let i = 0; i < this.cap; i++) this.put(i, x - dx * i * this.ds, y - dy * i * this.ds, z - dz * i * this.ds, 0, 1, 0, 0);
    this.hx = x;
    this.hy = y;
    this.hz = z;
    this.nx = 0;
    this.ny = 1;
    this.nz = 0;
    this.rest = 0;
  }
  private put(i: number, x: number, y: number, z: number, a: number, b: number, c: number, g: number) {
    const k = i * 6,
      q = this.b;
    q[k] = x;
    q[k + 1] = y;
    q[k + 2] = z;
    q[k + 3] = a;
    q[k + 4] = b;
    q[k + 5] = c;
    this.grip[i] = g;
  }
  push(x: number, y: number, z: number, nx: number, ny: number, nz: number, grip = 0) {
    const k = this.head * 6;
    let lx = this.b[k],
      ly = this.b[k + 1],
      lz = this.b[k + 2];
    let dx = x - lx,
      dy = y - ly,
      dz = z - lz,
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let guard = 0;
    while (d >= this.ds && guard++ < 400) {
      const f = this.ds / d;
      lx += dx * f;
      ly += dy * f;
      lz += dz * f;
      this.head = (this.head + this.cap - 1) % this.cap;
      this.put(this.head, lx, ly, lz, nx, ny, nz, grip);
      if (this.n < this.cap) this.n++;
      dx = x - lx;
      dy = y - ly;
      dz = z - lz;
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    this.rest = d;
    this.hx = x;
    this.hy = y;
    this.hz = z;
    this.nx = nx;
    this.ny = ny;
    this.nz = nz;
  }
  /** Position (and up vector) at distance `s` behind the head. */
  at(s: number, out: Float32Array | number[], o = 0) {
    const q = this.b;
    if (s <= this.rest) {
      const k = this.head * 6,
        t = this.rest > 1e-5 ? s / this.rest : 0;
      out[o] = this.hx + (q[k] - this.hx) * t;
      out[o + 1] = this.hy + (q[k + 1] - this.hy) * t;
      out[o + 2] = this.hz + (q[k + 2] - this.hz) * t;
      out[o + 3] = this.nx + (q[k + 3] - this.nx) * t;
      out[o + 4] = this.ny + (q[k + 4] - this.ny) * t;
      out[o + 5] = this.nz + (q[k + 5] - this.nz) * t;
      return;
    }
    const f = (s - this.rest) / this.ds;
    let i = f | 0,
      t = f - i;
    if (i >= this.n - 1) {
      i = this.n - 2;
      t = 1;
    }
    const a = ((this.head + i) % this.cap) * 6,
      b = ((this.head + i + 1) % this.cap) * 6;
    for (let k = 0; k < 6; k++) out[o + k] = q[a + k] + (q[b + k] - q[a + k]) * t;
  }
  /**
   * Gravity for a body that has stopped moving: coils hanging in the air sink
   * onto whatever `support` reports beneath them, then kinks are ironed out.
   */
  settle(from: number, drop: number, support: (x: number, y: number, z: number, s: number) => number) {
    const q = this.b,
      i0 = Math.max(2, Math.ceil((from - this.rest) / this.ds)),
      m = this.moved;
    let any = false;
    for (let i = i0; i < this.n - 1; i++) {
      const c = (this.head + i) % this.cap,
        k = c * 6;
      m[c] = 0;
      if (this.grip[c]) continue;
      const y = q[k + 1],
        s = support(q[k], y, q[k + 2], this.rest + i * this.ds);
      if (y - s < 0.06) continue;
      q[k + 1] = Math.max(s, y - Math.min(drop, (y - s) * 0.4 + 0.01));
      q[k + 4] += (1 - q[k + 4]) * 0.1;
      m[c] = 1;
      any = true;
    }
    if (!any) return;
    for (let i = i0 + 1; i < this.n - 2; i++) {
      const c = (this.head + i) % this.cap;
      if (!m[c]) continue;
      const a = ((this.head + i - 1) % this.cap) * 6 + 1,
        b = ((this.head + i + 1) % this.cap) * 6 + 1;
      q[c * 6 + 1] += (q[a] + q[b] - 2 * q[c * 6 + 1]) * 0.3;
    }
  }
}
