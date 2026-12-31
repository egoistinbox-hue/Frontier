import { clamp } from "../core/util";
import { HALF } from "../world/data";
import type { Level } from "../world/level";

export const BN = 40;
export const BC = (HALF * 2) / BN;

/**
 * Probabilistic occupancy map (after Isla). When prey is lost its probability
 * mass spreads over drivable ground; whatever the pack looks at is emptied.
 * Hunters walk the peaks, which reads as methodical searching without a
 * single trained weight. One 40x40 grid per pack, a few microseconds a tick.
 */
export class Belief {
  readonly p = new Float32Array(BN * BN);
  private q = new Float32Array(BN * BN);
  private open = new Uint8Array(BN * BN);
  mass = 0;
  constructor(L: Level) {
    for (let j = 0; j < BN; j++)
      for (let i = 0; i < BN; i++) {
        let n = 0;
        for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) if (L.nav.walkable(L.nav.idx((i + (a + 0.5) / 3) * BC - HALF, (j + (b + 0.5) / 3) * BC - HALF), 0.8)) n++;
        this.open[j * BN + i] = n >= 3 ? 1 : 0;
      }
  }
  idx(x: number, z: number) {
    return clamp(((z + HALF) / BC) | 0, 0, BN - 1) * BN + clamp(((x + HALF) / BC) | 0, 0, BN - 1);
  }
  deposit(x: number, z: number, m: number) {
    const c = this.idx(x, z);
    this.p[c] = Math.min(1.2, this.p[c] + m);
    if (this.p[c] > 0.002 && !this.open[c]) this.open[c] = 1;
  }
  clear(x: number, z: number, keep: number) {
    this.p[this.idx(x, z)] *= keep;
  }
  spread(k: number, decay: number) {
    const { p, q, open } = this;
    let m = 0;
    for (let j = 0; j < BN; j++)
      for (let i = 0; i < BN; i++) {
        const c = j * BN + i;
        if (!open[c]) {
          q[c] = 0;
          continue;
        }
        let flow = 0;
        if (i > 0 && open[c - 1]) flow += p[c - 1] - p[c];
        if (i < BN - 1 && open[c + 1]) flow += p[c + 1] - p[c];
        if (j > 0 && open[c - BN]) flow += p[c - BN] - p[c];
        if (j < BN - 1 && open[c + BN]) flow += p[c + BN] - p[c];
        const v = (p[c] + flow * k) * decay;
        q[c] = v > 1e-4 ? v : 0;
        m += q[c];
      }
    p.set(q);
    this.mass = m;
  }
  /** Best cell to check from here, discounting cells already claimed by pack mates. */
  peak(x: number, z: number, claims: { x: number; z: number }[]) {
    let best = -1,
      bs = 0.0025;
    for (let c = 0; c < BN * BN; c++) {
      if (this.p[c] < 0.004) continue;
      const cx = ((c % BN) + 0.5) * BC - HALF,
        cz = (((c / BN) | 0) + 0.5) * BC - HALF;
      let s = this.p[c] / (22 + Math.hypot(cx - x, cz - z));
      for (const q of claims) if (Math.hypot(q.x - cx, q.z - cz) < 45) s *= 0.25;
      if (s > bs * 0.02 && s > (best < 0 ? 0 : bs)) {
        bs = s;
        best = c;
      }
    }
    return best < 0 ? null : { x: ((best % BN) + 0.5) * BC - HALF, z: (((best / BN) | 0) + 0.5) * BC - HALF, v: this.p[best] };
  }
}
