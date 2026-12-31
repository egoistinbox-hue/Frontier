import { clamp, lerp, noise2, smooth } from '../math';

/** The level is a 5.4 km strip running along +Z that winds left and right around `center(z)`. */
export const FINISH_Z = 5400;
export const WORLD_MIN = -400;
export const WORLD_MAX = 6160;

export type HerdMode = 'flank' | 'with' | 'against' | 'boss';
export interface Act { name: string; line: string; from: number; to: number; herd: HerdMode }
export const ACTS: Act[] = [
  { name: 'The Gathering', line: 'Race the flank. Run close to fill Nerve.', from: 0, to: 1050, herd: 'flank' },
  { name: 'River of Horns', line: 'The herd takes the track. Weave through it.', from: 1050, to: 2350, herd: 'with' },
  { name: 'The Narrows', line: 'Canyon squeeze. Watch the walls.', from: 2350, to: 3400, herd: 'with' },
  { name: 'Against the Grain', line: 'Second herd. Dead ahead.', from: 3400, to: 4500, herd: 'against' },
  { name: 'Thunderhead', line: 'The white bull is hunting. Keep moving.', from: 4500, to: FINISH_Z + 1000, herd: 'boss' },
];
export const actAt = (z: number) => {
  for (let i = ACTS.length - 1; i > 0; i--) if (z >= ACTS[i].from) return i;
  return 0;
};

/* ---- baked 1D tables: every height query needs these, so keep them cheap ---- */
const STEP = 4, N = Math.ceil((WORLD_MAX - WORLD_MIN) / STEP) + 3;
const CEN = new Float32Array(N), WID = new Float32Array(N), CLF = new Float32Array(N), ELE = new Float32Array(N);
function keyed(keys: [number, number][], z: number) {
  if (z <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (z < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], smooth(keys[i - 1][0], keys[i][0], z));
  return keys[keys.length - 1][1];
}
const rawCenter = (z: number) => 64 * Math.sin(z * 0.0021 + 0.5) + 26 * Math.sin(z * 0.0057 + 2.1) + 7 * Math.sin(z * 0.0133 + 0.7);
const C0 = rawCenter(0);
for (let i = 0; i < N; i++) {
  const z = WORLD_MIN + i * STEP;
  CEN[i] = rawCenter(z) - C0;
  WID[i] = keyed([[-300, 78], [900, 80], [1300, 60], [2120, 56], [2420, 26], [3180, 25], [3480, 50], [4300, 52], [4720, 42], [5250, 52], [5800, 64]], z);
  CLF[i] = keyed([[0, 0.05], [1200, 0.2], [2080, 0.3], [2420, 1], [3230, 1], [3500, 0.55], [4350, 0.45], [4720, 0.8], [5250, 0.6], [5700, 0.3]], z);
  ELE[i] = 9 * Math.sin(z * 0.0013 + 0.6) + 4.2 * Math.sin(z * 0.0043 + 1) + 1.5 * Math.sin(z * 0.0127);
}
const look = (t: Float32Array, z: number) => {
  const f = clamp((z - WORLD_MIN) / STEP, 0, N - 2.001), i = f | 0;
  return t[i] + (t[i + 1] - t[i]) * (f - i);
};
export const center = (z: number) => look(CEN, z);
export const half = (z: number) => look(WID, z);
export const cliff = (z: number) => look(CLF, z);
/** Half-width animals and cars can actually use: canyon walls stop them, open hills merely slow them. */
export const edge = (z: number) => half(z) + lerp(6, -6.2, smooth(0.2, 0.6, cliff(z)));
/** dx/dz of the centreline */
export const bendAt = (z: number) => (look(CEN, z + 4) - look(CEN, z - 4)) / 8;
/** yaw that follows the route: forward = (sin, 0, cos) */
export const headingAt = (z: number) => Math.atan(bendAt(z));

/** Dirt kickers on the track. [z, lateral offset, height] */
export const RAMPS: [number, number, number][] = [
  [470, 4, 1.7], [905, -5, 1.9], [1490, 0, 1.8], [1960, 6, 2.0], [2700, 0, 1.5], [3560, -4, 2.1], [3990, 5, 1.9], [4640, 0, 2.0], [5060, -3, 2.3],
];

export function height(x: number, z: number) {
  const f = clamp((z - WORLD_MIN) / STEP, 0, N - 2.001), i = f | 0, t = f - i;
  const c = CEN[i] + (CEN[i + 1] - CEN[i]) * t, w = WID[i] + (WID[i + 1] - WID[i]) * t, k = CLF[i] + (CLF[i + 1] - CLF[i]) * t;
  const lat = x - c, al = Math.abs(lat), d = al - w;
  let h = ELE[i] + (ELE[i + 1] - ELE[i]) * t;
  h += noise2(x * 0.019, z * 0.019) * 1.25 * (1 - k * 0.6);
  h += noise2(x * 0.062 + 9.4, z * 0.062) * 0.36 * lerp(0.3, 1, smooth(4, 16, al));
  h -= 0.18 * (1 - smooth(3.5, 9, al));
  for (let r = 0; r < RAMPS.length; r++) {
    const dz = z - RAMPS[r][0];
    if (dz > -18 && dz < 8) {
      const s = dz < 0 ? smooth(-18, 0, dz) : 1 - smooth(0, 8, dz);
      h += RAMPS[r][2] * s * (1 - smooth(5, 10, Math.abs(lat - RAMPS[r][1])));
    }
  }
  if (d > -7) {
    const run = lerp(95, 19, k), u = clamp((d + 7) / run), H = lerp(17, 47, k);
    const hill = smooth(0, 1, u), terr = smooth(0, 0.3, u) * 0.44 + smooth(0.38, 0.62, u) * 0.32 + smooth(0.72, 1, u) * 0.24;
    h += H * lerp(hill, terr, k) * (1 + 0.32 * noise2(x * 0.012 + 4, z * 0.012)) + noise2(x * 0.07, z * 0.07) * 1.8 * u;
  }
  return h;
}
/** Unnormalised gradient. */
export function gradient(x: number, z: number, out: { x: number; z: number }, e = 0.7) {
  out.x = (height(x + e, z) - height(x - e, z)) / (2 * e);
  out.z = (height(x, z + e) - height(x, z - e)) / (2 * e);
}

/* ---- static obstacle hash shared by herd steering and vehicle physics ---- */
export interface Collider { x: number; z: number; r: number; top: number; solid: boolean; ref: number; alive: boolean }
const CELL = 14;
export class ColliderGrid {
  private map = new Map<number, Collider[]>();
  private key = (cx: number, cz: number) => (cx + 512) * 8192 + (cz + 1024);
  add(c: Collider) {
    const r = Math.max(c.r, 0.5);
    for (let cx = Math.floor((c.x - r) / CELL); cx <= Math.floor((c.x + r) / CELL); cx++) {
      for (let cz = Math.floor((c.z - r) / CELL); cz <= Math.floor((c.z + r) / CELL); cz++) {
        const k = this.key(cx, cz), l = this.map.get(k);
        if (l) l.push(c); else this.map.set(k, [c]);
      }
    }
    return c;
  }
  /** Visits every live collider whose circle may touch the query circle. */
  query(x: number, z: number, r: number, fn: (c: Collider) => void) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const l = this.map.get(this.key(cx, cz));
      if (!l) continue;
      for (const c of l) {
        // a collider spans several cells: report it only from the first one inside this query
        if (!c.alive || (cx > x0 && Math.floor((c.x - Math.max(c.r, 0.5)) / CELL) < cx) || (cz > z0 && Math.floor((c.z - Math.max(c.r, 0.5)) / CELL) < cz)) continue;
        const dx = c.x - x, dz = c.z - z, rr = r + c.r;
        if (dx * dx + dz * dz < rr * rr) fn(c);
      }
    }
  }
}
