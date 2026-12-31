import { clamp, wrapA } from "../core/util";
import type { Building, Level, Obst } from "../world/level";
import type { Emit, Shard } from "./events";

const near: Obst[] = [];

const cellPos = (b: Building, a: number, f: number, c: number) => ({
  x: b.x + (a - (b.nx - 1) / 2) * b.cw,
  y: b.y + (f + 0.5) * b.ch,
  z: b.z + (c - (b.nz - 1) / 2) * b.cw,
});

/**
 * Break every building cell touched by a moving sphere, then check what the
 * remaining structure can still carry. Undermined floors topple toward the
 * weak side or pancake straight down.
 */
export function crush(L: Level, x: number, y: number, z: number, r: number, vx: number, vy: number, vz: number, emit: Emit, chance = 1) {
  let broken = 0;
  L.obst.query(x, z, r, near);
  for (let q = 0; q < near.length; q++) {
    const o = near[q];
    if (o.type !== "building") continue;
    const b = L.buildings[o.ref];
    if (b.collapsed || b.fall) continue;
    const a0 = clamp(Math.floor((x - r - b.x) / b.cw + b.nx / 2), 0, b.nx - 1),
      a1 = clamp(Math.floor((x + r - b.x) / b.cw + b.nx / 2), 0, b.nx - 1),
      c0 = clamp(Math.floor((z - r - b.z) / b.cw + b.nz / 2), 0, b.nz - 1),
      c1 = clamp(Math.floor((z + r - b.z) / b.cw + b.nz / 2), 0, b.nz - 1),
      f0 = clamp(Math.floor((y - r - b.y) / b.ch), 0, b.ny - 1),
      f1 = clamp(Math.floor((y + r - b.y) / b.ch), 0, b.ny - 1);
    if (y - r > b.y + b.ny * b.ch) continue;
    const shards: Shard[] = [];
    let lowest = 99;
    for (let f = f0; f <= f1; f++)
      for (let c = c0; c <= c1; c++)
        for (let a = a0; a <= a1; a++) {
          const k = (f * b.nz + c) * b.nx + a;
          if (!b.cells[k]) continue;
          if (chance < 1 && Math.random() > chance) continue;
          const p = cellPos(b, a, f, c);
          const dx = Math.max(Math.abs(p.x - x) - b.cw / 2, 0),
            dy = Math.max(Math.abs(p.y - y) - b.ch / 2, 0),
            dz = Math.max(Math.abs(p.z - z) - b.cw / 2, 0);
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          b.cells[k] = 0;
          b.alive--;
          broken++;
          lowest = Math.min(lowest, f);
          const ox = p.x - x,
            oz = p.z - z,
            l = Math.hypot(ox, oz) || 1;
          shards.push({ x: p.x, y: p.y, z: p.z, vx: vx * 0.55 + (ox / l) * 5, vy: 3 + Math.random() * 5 + vy * 0.4, vz: vz * 0.55 + (oz / l) * 5, s: b.cw, style: b.style, tint: b.tint });
        }
    if (shards.length) {
      L.buildingVersion++;
      emit({ k: "shatter", x, y, z, shards, big: false });
      stability(L, b, vx, vz);
    }
  }
  return broken;
}

function stability(L: Level, b: Building, vx: number, vz: number) {
  const per = b.nx * b.nz;
  let above = 0;
  for (let f = b.ny - 1; f >= 0; f--) {
    let n = 0,
      sx = 0,
      sz = 0;
    for (let k = 0; k < per; k++)
      if (b.cells[f * per + k]) {
        n++;
        sx += (k % b.nx) - (b.nx - 1) / 2;
        sz += ((k / b.nx) | 0) - (b.nz - 1) / 2;
      }
    // Load carried by the surviving cells of this floor.
    if (above > 0 && n < per * 0.55 && above > n * 1.2) {
      let dx = n ? -sx / n : 0,
        dz = n ? -sz / n : 0;
      const v = Math.hypot(vx, vz) || 1;
      dx += (vx / v) * 0.7;
      dz += (vz / v) * 0.7;
      const l = Math.hypot(dx, dz) || 1;
      b.fall = { from: f + 1, ang: 0.004, vel: 0.05, dx: dx / l, dz: dz / l, drop: 0, topple: b.ny - f > 4 && Math.max(b.nx, b.nz) <= 4, t: 0 };
      L.buildingVersion++;
      return;
    }
    above += n;
  }
  settleObstacle(L, b);
}

function settleObstacle(L: Level, b: Building) {
  const per = b.nx * b.nz;
  let top = 0;
  for (let f = 0; f < b.ny; f++) for (let k = 0; k < per; k++) if (b.cells[f * per + k]) top = f + 1;
  let ground = 0;
  for (let k = 0; k < per; k++) ground += b.cells[k];
  b.obst.top = b.y + top * b.ch;
  if (b.alive === 0 || ground < per * 0.2) {
    b.obst.alive = false;
    if (b.alive === 0) b.collapsed = true;
  }
  L.nav.refresh(b.x, b.z, Math.max(b.nx, b.nz) * b.cw * 0.5 + 9);
}

/** World transform of a cell inside a falling section. */
export function fallen(b: Building, x: number, y: number, z: number, out: { x: number; y: number; z: number }) {
  const F = b.fall!;
  if (!F.topple) {
    out.x = x + F.dx * F.drop * 0.08;
    out.y = y - F.drop;
    out.z = z + F.dz * F.drop * 0.08;
    return out;
  }
  const half = (Math.abs(F.dx) * b.nx + Math.abs(F.dz) * b.nz) * b.cw * 0.5,
    py = b.y + F.from * b.ch;
  const rx = x - b.x,
    rz = z - b.z,
    along = rx * F.dx + rz * F.dz - half,
    up = y - py,
    c = Math.cos(F.ang),
    s = Math.sin(F.ang);
  const na = along * c + up * s,
    nu = up * c - along * s;
  out.x = x + (na - along) * F.dx;
  out.z = z + (na - along) * F.dz;
  out.y = py + nu - F.drop;
  return out;
}

const T = { x: 0, y: 0, z: 0 };
function burst(L: Level, b: Building, emit: Emit) {
  const F = b.fall!,
    per = b.nx * b.nz,
    shards: Shard[] = [];
  let cx = 0,
    cy = 0,
    cz = 0;
  const h = (b.ny - F.from) * b.ch;
  for (let f = F.from; f < b.ny; f++)
    for (let k = 0; k < per; k++) {
      const i = f * per + k;
      if (!b.cells[i]) continue;
      b.cells[i] = 0;
      b.alive--;
      const p = cellPos(b, k % b.nx, f, (k / b.nx) | 0);
      fallen(b, p.x, p.y, p.z, T);
      const lever = (f - F.from + 0.5) * b.ch;
      const v = F.topple ? F.vel * lever : 0;
      shards.push({
        x: T.x,
        y: T.y,
        z: T.z,
        vx: F.dx * v * Math.cos(F.ang) + (Math.random() - 0.5) * 4,
        vy: F.topple ? -v * Math.sin(F.ang) - 1 : -F.vel * 0.7,
        vz: F.dz * v * Math.cos(F.ang) + (Math.random() - 0.5) * 4,
        s: b.cw,
        style: b.style,
        tint: b.tint,
      });
      cx += T.x;
      cy += T.y;
      cz += T.z;
      // where this piece will come to rest
      const reach = F.topple ? lever * 0.85 + 2 : 1.5;
      L.addRubble(T.x + F.dx * reach * 0.6 + (Math.random() - 0.5) * 6, T.z + F.dz * reach * 0.6 + (Math.random() - 0.5) * 6, 0.42, 2.6);
    }
  const n = Math.max(1, shards.length);
  emit({ k: "shatter", x: cx / n, y: cy / n, z: cz / n, shards, big: true });
  L.emitNoise(b.x, b.z, 130, -1, "blast");
  b.fall = null;
  L.buildingVersion++;
  settleObstacle(L, b);
  L.nav.refresh(b.x + F.dx * h * 0.5, b.z + F.dz * h * 0.5, h * 0.6 + 8);
}

export function fell(L: Level, i: number, dir: number, power: number, emit: Emit) {
  const t = L.trees[i];
  if (t.state !== 0) return;
  t.state = 1;
  t.fallDir = dir;
  t.fallV = 0.25 + power * 0.05;
  t.obst.alive = false;
  L.treeVersion++;
  emit({ k: "tree", x: t.x, y: t.y, z: t.z, h: t.h });
}

export function stepDestruction(L: Level, dt: number, emit: Emit) {
  for (const b of L.buildings) {
    const F = b.fall;
    if (!F) continue;
    F.t += dt;
    if (F.topple) {
      F.vel += (0.1 + 1.5 * Math.sin(F.ang)) * dt;
      F.ang += F.vel * dt;
      F.drop += dt * F.vel * 2.2;
      if (F.ang > 0.62) burst(L, b, emit);
    } else {
      F.vel += 13 * dt;
      F.drop += F.vel * dt;
      if (F.drop > Math.max(1.4, F.from * b.ch * 0.75)) burst(L, b, emit);
    }
  }
  for (const t of L.trees) {
    if (t.state !== 1) continue;
    t.fallV += (0.35 + 2.4 * Math.sin(t.fall)) * dt;
    t.fall += t.fallV * dt;
    const rest = 1.5;
    if (t.fall >= rest) {
      t.fall = rest;
      if (t.fallV > 0.6) {
        emit({ k: "crash", x: t.x + Math.sin(t.fallDir) * t.h * 0.5, y: t.y, z: t.z + Math.cos(t.fallDir) * t.h * 0.5, power: t.h * 0.12 });
        t.fallV *= -0.12;
        t.fall += t.fallV * 0.05;
      } else {
        t.state = 2;
        L.nav.refresh(t.x, t.z, 5);
      }
    }
    L.treeVersion++;
  }
}
export const angleTo = (a: number, b: number) => wrapA(b - a);
