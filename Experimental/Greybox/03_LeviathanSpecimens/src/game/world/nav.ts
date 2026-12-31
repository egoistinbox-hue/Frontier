import { clamp } from "../core/util";
import { HALF, NAV, NAV_CELL, Surf, type Tyre } from "./data";
import { gap, type Level, type Obst } from "./level";

const N2 = NAV * NAV;

// Scratch buffers are shared by every query on every level: A* never allocates.
const gCost = new Float32Array(N2);
const came = new Int32Array(N2);
const seen = new Uint32Array(N2);
const closed = new Uint32Array(N2);
let run = 0;
const heapF = new Float32Array(N2 * 4);
const heapI = new Int32Array(N2 * 4);
let heapN = 0;
function push(f: number, i: number) {
  let k = heapN++;
  while (k > 0) {
    const p = (k - 1) >> 1;
    if (heapF[p] <= f) break;
    heapF[k] = heapF[p];
    heapI[k] = heapI[p];
    k = p;
  }
  heapF[k] = f;
  heapI[k] = i;
}
function pop() {
  const top = heapI[0];
  const f = heapF[--heapN],
    i = heapI[heapN];
  let k = 0;
  for (;;) {
    let c = k * 2 + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++;
    if (heapF[c] >= f) break;
    heapF[k] = heapF[c];
    heapI[k] = heapI[c];
    k = c;
  }
  heapF[k] = f;
  heapI[k] = i;
  return top;
}

export interface NavProfile {
  /** Cost multiplier per surface, Infinity when impassable. */
  surf: Float32Array;
  climb: number;
}
export function profileFor(t: Tyre, winch: boolean): NavProfile {
  const surf = new Float32Array(12);
  for (let i = 0; i < 12; i++) surf[i] = t.grip[i] > 0.01 ? Math.min(6, 1 / (t.grip[i] * t.top)) : Infinity;
  return { surf, climb: Math.max(t.climb, winch ? 1.05 : 0) };
}

/** 4 m navigation grid: traversal cost, occluder heights and openness. */
export class NavGrid {
  private level: Level;
  readonly hgt = new Float32Array(N2);
  readonly slope = new Float32Array(N2);
  /** Slope as generated; craters may roughen drivable ground but never wall it off. */
  private slope0: Float32Array | null = null;
  readonly surf = new Uint8Array(N2);
  /** 1 where a solid obstacle fills the cell. */
  readonly solid = new Uint8Array(N2);
  /** Extra cost from rubble, trees and clutter. */
  readonly clutter = new Float32Array(N2);
  /** Highest opaque point in the cell (terrain, rock, building). */
  readonly top = new Float32Array(N2);
  readonly foliage = new Float32Array(N2);
  readonly canopy = new Float32Array(N2);
  /** Fraction of nearby cells that are drivable: low values are chokepoints. */
  readonly open = new Float32Array(N2);
  readonly trail = new Float32Array(N2).fill(99);
  readonly reach = new Uint8Array(N2);

  constructor(level: Level) {
    this.level = level;
  }
  idx(x: number, z: number) {
    const i = clamp(((x + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      j = clamp(((z + HALF) / NAV_CELL) | 0, 0, NAV - 1);
    return j * NAV + i;
  }
  cx(i: number) {
    return ((i % NAV) + 0.5) * NAV_CELL - HALF;
  }
  cz(i: number) {
    return (((i / NAV) | 0) + 0.5) * NAV_CELL - HALF;
  }

  rebuild() {
    const L = this.level;
    for (let c = 0; c < N2; c++) this.cell(c);
    for (const o of L.obst.all) if (o.alive) this.stampObstacle(o);
    this.openness();
  }
  private cell(c: number) {
    const L = this.level,
      x = this.cx(c),
      z = this.cz(c),
      e = NAV_CELL / 2;
    const h = L.heightAt(x, z);
    const a = L.heightAt(x - e, z),
      b = L.heightAt(x + e, z),
      d = L.heightAt(x, z - e),
      f = L.heightAt(x, z + e);
    this.hgt[c] = h;
    let sl = Math.max(Math.abs(b - a), Math.abs(f - d)) / NAV_CELL;
    if (this.slope0 && this.slope0[c] < 0.6 && sl > 0.58) sl = 0.58;
    this.slope[c] = sl;
    this.surf[c] = L.surfAt(x, z);
    this.solid[c] = 0;
    this.clutter[c] = 0;
    this.foliage[c] = 0;
    this.canopy[c] = -99;
    this.top[c] = h;
  }
  stampObstacle(o: Obst) {
    const r = Math.max(o.r, o.hx, o.hz) + 2.2;
    const i0 = clamp(((o.x - r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      i1 = clamp(((o.x + r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      j0 = clamp(((o.z - r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      j1 = clamp(((o.z + r + HALF) / NAV_CELL) | 0, 0, NAV - 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * NAV + i;
        const g = gap(o, this.cx(c), this.cz(c));
        if (o.type === "tree") {
          if (g < 2.4) {
            this.clutter[c] += 0.45;
            this.foliage[c] = Math.min(1.6, this.foliage[c] + 0.55);
            this.canopy[c] = Math.max(this.canopy[c], o.top);
          }
        } else {
          if (g < 1.7) this.solid[c] = 1;
          else if (g < 3) this.clutter[c] += 0.7;
          if (g < 0.6) this.top[c] = Math.max(this.top[c], o.top);
        }
      }
  }
  /** Recompute one neighbourhood after destruction. */
  refresh(x: number, z: number, r: number) {
    const i0 = clamp(((x - r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      i1 = clamp(((x + r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      j0 = clamp(((z - r + HALF) / NAV_CELL) | 0, 0, NAV - 1),
      j1 = clamp(((z + r + HALF) / NAV_CELL) | 0, 0, NAV - 1);
    const L = this.level;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * NAV + i;
        this.cell(c);
        const rub = L.rubbleAt(this.cx(c), this.cz(c));
        this.top[c] += rub * 0.7;
        this.clutter[c] += rub * 0.9;
      }
    const out: Obst[] = [];
    for (const o of L.obst.query(x, z, r + 4, out)) this.stampObstacle(o);
  }
  private openness() {
    const R = 3;
    for (let j = 0; j < NAV; j++)
      for (let i = 0; i < NAV; i++) {
        let n = 0,
          t = 0;
        for (let b = -R; b <= R; b++)
          for (let a = -R; a <= R; a++) {
            const x = i + a,
              z = j + b;
            t++;
            if (x < 0 || z < 0 || x >= NAV || z >= NAV) continue;
            const c = z * NAV + x;
            if (!this.solid[c] && this.slope[c] < 0.7 && this.surf[c] !== Surf.Deep && this.surf[c] !== Surf.Lava) n++;
          }
        this.open[j * NAV + i] = n / t;
      }
  }
  /** Call once generation is final. */
  freeze() {
    this.slope0 = this.slope.slice();
  }
  walkable(c: number, climb = 0.62) {
    return !this.solid[c] && this.slope[c] <= climb && this.surf[c] !== Surf.Deep && this.surf[c] !== Surf.Lava;
  }
  flood(x: number, z: number, climb = 0.62) {
    this.reach.fill(0);
    const stack = [this.idx(x, z)];
    this.reach[stack[0]] = 1;
    let n = 0;
    while (stack.length) {
      const c = stack.pop()!;
      n++;
      const i = c % NAV,
        j = (c / NAV) | 0;
      for (let k = 0; k < 4; k++) {
        const a = i + (k === 0 ? 1 : k === 1 ? -1 : 0),
          b = j + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (a < 0 || b < 0 || a >= NAV || b >= NAV) continue;
        const q = b * NAV + a;
        if (!this.reach[q] && this.walkable(q, climb)) {
          this.reach[q] = 1;
          stack.push(q);
        }
      }
    }
    return n;
  }
  measureTrails() {
    // Two-pass chamfer distance (in metres) from the carved trail cells.
    const t = this.trail;
    for (let j = 0; j < NAV; j++)
      for (let i = 0; i < NAV; i++) {
        const c = j * NAV + i;
        if (i > 0) t[c] = Math.min(t[c], t[c - 1] + NAV_CELL);
        if (j > 0) t[c] = Math.min(t[c], t[c - NAV] + NAV_CELL);
        if (i > 0 && j > 0) t[c] = Math.min(t[c], t[c - NAV - 1] + NAV_CELL * 1.41);
        if (i < NAV - 1 && j > 0) t[c] = Math.min(t[c], t[c - NAV + 1] + NAV_CELL * 1.41);
      }
    for (let j = NAV - 1; j >= 0; j--)
      for (let i = NAV - 1; i >= 0; i--) {
        const c = j * NAV + i;
        if (i < NAV - 1) t[c] = Math.min(t[c], t[c + 1] + NAV_CELL);
        if (j < NAV - 1) t[c] = Math.min(t[c], t[c + NAV] + NAV_CELL);
        if (i < NAV - 1 && j < NAV - 1) t[c] = Math.min(t[c], t[c + NAV + 1] + NAV_CELL * 1.41);
        if (i > 0 && j < NAV - 1) t[c] = Math.min(t[c], t[c + NAV - 1] + NAV_CELL * 1.41);
      }
  }

  /**
   * A* with a surface/slope profile and an optional threat field. When `force`
   * is set, impassable cells become expensive instead (used to carve trails).
   */
  path(ax: number, az: number, bx: number, bz: number, prof: NavProfile, threat: Float32Array | null, out: number[], force = 0) {
    out.length = 0;
    const start = this.idx(ax, az);
    let goal = this.idx(bx, bz);
    if (!force && !this.passable(goal, prof)) goal = this.nearest(goal, prof);
    if (goal < 0) return false;
    run++;
    heapN = 0;
    gCost[start] = 0;
    came[start] = -1;
    seen[start] = run;
    const gx = goal % NAV,
      gz = (goal / NAV) | 0;
    push(0, start);
    let found = false;
    let steps = 0;
    while (heapN > 0) {
      const c = pop();
      if (c === goal) {
        found = true;
        break;
      }
      if (closed[c] === run) continue;
      closed[c] = run;
      if (++steps > 9000) break;
      const i = c % NAV,
        j = (c / NAV) | 0;
      for (let k = 0; k < 8; k++) {
        const di = DX[k],
          dj = DZ[k];
        const a = i + di,
          b = j + dj;
        if (a < 1 || b < 1 || a >= NAV - 1 || b >= NAV - 1) continue;
        const q = b * NAV + a;
        if (closed[q] === run) continue;
        let w = this.cost(q, prof);
        if (w === Infinity) {
          if (!force) continue;
          w = force;
        }
        if (k > 3 && !force && (this.solid[c + di] || this.solid[c + dj * NAV])) continue;
        if (threat) w += threat[q];
        const g = gCost[c] + w * (k > 3 ? 1.4142 : 1);
        if (seen[q] !== run || g < gCost[q]) {
          seen[q] = run;
          gCost[q] = g;
          came[q] = c;
          const ex = Math.abs(a - gx),
            ez = Math.abs(b - gz);
          push(g + (Math.max(ex, ez) + 0.4142 * Math.min(ex, ez)) * 0.82, q);
        }
      }
    }
    if (!found) return false;
    let c = goal;
    while (c >= 0) {
      out.push(this.cx(c), this.cz(c));
      c = came[c];
    }
    // reverse pairs in place
    for (let a = 0, b = out.length - 2; a < b; a += 2, b -= 2) {
      const x = out[a],
        z = out[a + 1];
      out[a] = out[b];
      out[a + 1] = out[b + 1];
      out[b] = x;
      out[b + 1] = z;
    }
    if (!force) this.simplify(out, prof, threat);
    return true;
  }
  passable(c: number, p: NavProfile) {
    return !this.solid[c] && this.slope[c] <= p.climb && p.surf[this.surf[c]] !== Infinity;
  }
  private cost(c: number, p: NavProfile) {
    if (this.solid[c]) return Infinity;
    const s = this.slope[c];
    if (s > p.climb) return Infinity;
    return p.surf[this.surf[c]] * (1 + s * 1.7) + this.clutter[c];
  }
  nearest(c: number, p: NavProfile) {
    const i = c % NAV,
      j = (c / NAV) | 0;
    for (let r = 1; r < 9; r++) {
      let best = -1,
        bd = 1e9;
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
          const x = i + a,
            z = j + b;
          if (x < 1 || z < 1 || x >= NAV - 1 || z >= NAV - 1) continue;
          const q = z * NAV + x;
          if (this.passable(q, p) && a * a + b * b < bd) {
            bd = a * a + b * b;
            best = q;
          }
        }
      if (best >= 0) return best;
    }
    return -1;
  }
  /** Greedy string pulling: keep only the corners that matter. */
  private simplify(pts: number[], p: NavProfile, threat: Float32Array | null) {
    if (pts.length < 6) return;
    const out = [pts[0], pts[1]];
    let a = 0;
    const n = pts.length / 2;
    while (a < n - 1) {
      let b = Math.min(n - 1, a + 9);
      while (b > a + 1 && !this.clear(pts[a * 2], pts[a * 2 + 1], pts[b * 2], pts[b * 2 + 1], p, threat)) b--;
      out.push(pts[b * 2], pts[b * 2 + 1]);
      a = b;
    }
    pts.length = 0;
    for (const v of out) pts.push(v);
  }
  private clear(ax: number, az: number, bx: number, bz: number, p: NavProfile, threat: Float32Array | null) {
    const d = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(d / 2.2);
    const ref = this.cost(this.idx(ax, az), p) + 0.7;
    for (let i = 1; i <= n; i++) {
      const f = i / n,
        c = this.idx(ax + (bx - ax) * f, az + (bz - az) * f);
      const w = this.cost(c, p);
      if (w === Infinity || w > ref + 0.6) return false;
      if (threat && threat[c] > 1.5) return false;
    }
    return true;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
