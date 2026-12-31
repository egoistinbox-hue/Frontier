import { clamp, sat } from "../core/util";
import { HALF, type BiomeId } from "../world/data";
import type { Blast, Level, Loose, Obst } from "../world/level";
import { crush, fell } from "./destruction";
import type { Emit } from "./events";
import type { Leviathan } from "./leviathan";
import type { Sim } from "./sim";
import type { Vehicle } from "./vehicle";

const near: Obst[] = [];
/** Suction at the lip in m/s². A car at full throttle can only just hold its own two thirds of the way out. */
const PULL = 60;
const MAX_FIRES = 44,
  MAX_BURNING = 30,
  MAX_LOOSE = 16;
/** How readily fire jumps between trees. */
const TINDER: Record<BiomeId, number> = { forest: 0.55, canyon: 0.35, desert: 0.3, isles: 0.28, city: 0.2, volcanic: 0.2, tundra: 0.12, dunes: 0.15, swamp: 0.06 };

export function ignite(L: Level, x: number, z: number, r: number, life: number, emit: Emit) {
  if (Math.abs(x) > HALF - 14 || Math.abs(z) > HALF - 14) return;
  const y = L.heightAt(x, z);
  if (!L.lava && L.water > y - 0.05) return; // wet ground will not burn
  for (const f of L.fires)
    if (Math.hypot(f.x - x, f.z - z) < (f.r + r) * 0.45) {
      f.until = Math.max(f.until, L.time + life);
      f.r = Math.min(4.4, f.r + 0.2);
      return;
    }
  if (L.fires.length >= MAX_FIRES) L.fires.shift();
  L.fires.push({ x, y, z, r, t0: L.time, until: L.time + life });
  L.scorch(x, z, r * 1.7, 0.6);
  emit({ k: "ignite", x, y, z, r });
}
function kindle(L: Level, i: number) {
  const t = L.trees[i];
  if (t.burn > 0 || t.char || t.state > 1 || t.kind === "cactus" || L.burning.length >= MAX_BURNING) return;
  t.burn = 0.01;
  L.burning.push(i);
}
function burnAround(L: Level, x: number, z: number, r: number, p: number, dt: number) {
  for (const o of L.obst.query(x, z, r, near)) if (o.type === "tree" && Math.random() < p) kindle(L, o.ref);
  for (const c of L.covers) {
    if (c.gone || c.kind === "rockarch" || c.kind === "drift" || c.kind === "wreck" || Math.hypot(c.x - x, c.z - z) > r + c.r * 0.6) continue;
    c.root -= dt * 0.7;
    if (c.root <= 0) {
      // a burnt thicket hides nobody
      c.gone = true;
      L.clutterVersion++;
      L.scorch(c.x, c.z, c.r * 1.2, 0.8);
    }
  }
}

/** Distance along the axis and off it, or null when the point is outside the cone. */
function inCone(b: Blast, x: number, y: number, z: number, pad: number) {
  const rx = x - b.x,
    ry = y - b.y,
    rz = z - b.z,
    along = rx * b.dx + ry * b.dy + rz * b.dz;
  if (along < -1 || along > b.len + pad) return null;
  const off = Math.sqrt(Math.max(0, rx * rx + ry * ry + rz * rz - along * along));
  return off < pad + along * Math.tan(b.half) ? { along, off } : null;
}

/** Everything the fire and suction of this step does to vehicles, scenery and pickups. */
export function stepElements(L: Level, sim: Sim, vehicles: Vehicle[], hunters: Leviathan[], dt: number, emit: Emit) {
  const now = L.time,
    beat = Math.floor(now * 9) !== Math.floor((now - dt) * 9),
    harm = sim.diff.damage;
  for (const v of vehicles) v.pulled = 0;

  for (const j of L.jets) {
    // walk the stream until it meets ground, rock or a wall
    let len = j.len;
    for (let s = 2; s < j.len; s += 1.6) {
      const x = j.x + j.dx * s,
        z = j.z + j.dz * s,
        y = j.y + j.dy * s - 0.004 * s * s;
      if (Math.abs(x) > HALF - 3 || Math.abs(z) > HALF - 3 || y < L.coverAt(x, z) + 0.3 || L.nav.top[L.nav.idx(x, z)] > y + 1) {
        len = s;
        break;
      }
    }
    j.len = len;
    const l = hunters.find((q) => q.id === j.lev);
    for (const v of vehicles) {
      if (!v.alive || v.guard > 0) continue;
      const c = inCone(j, v.x, v.y + 0.8, v.z, 1.9);
      // solid cover stops the stream; smoke and leaves do not
      if (!c || L.los(j.x, j.y, j.z, v.x, v.y + 1.1, v.z, true, true) < 0.25) continue;
      v.hurt(48 * dt * harm * (1.1 - 0.45 * (c.along / 36)));
      v.burn = 2.2;
      l?.credit(v, dt);
      if (v.hp <= 0) sim.lost(v, l ?? null, "burns");
    }
    if (Math.random() < dt * 11) {
      const s = len * (0.72 + 0.28 * Math.random()),
        w = s * Math.tan(j.half) * 0.8;
      ignite(L, j.x + j.dx * s + (Math.random() - 0.5) * w, j.z + j.dz * s + (Math.random() - 0.5) * w, 1.6 + Math.random() * 1.2, 5 + Math.random() * 4, emit);
    }
    if (beat) for (let s = 5; s < len + 3; s += 6) burnAround(L, j.x + j.dx * s, j.z + j.dz * s, 1.5 + s * Math.tan(j.half), 0.5, 0.11);
  }

  if (L.fires.length) {
    if (L.fires.some((f) => f.until < now)) L.fires = L.fires.filter((f) => f.until >= now);
    for (const f of L.fires) {
      for (const v of vehicles)
        if (v.alive && !v.air && v.guard <= 0 && Math.hypot(v.x - f.x, v.z - f.z) < f.r + 0.6) {
          v.hurt(9 * dt * harm);
          v.burn = Math.max(v.burn, 0.8);
        }
      if (beat && Math.random() < 0.12) burnAround(L, f.x, f.z, f.r + 1.5, 0.5, 0.4);
    }
  }
  if (L.burning.length) {
    const catchy = TINDER[L.spec.biome] * (L.spec.mood === "storm" ? 0.4 : 1);
    for (const i of L.burning) {
      const t = L.trees[i];
      t.burn += dt;
      if (!t.char && t.burn > 4 + (i % 5)) {
        t.char = true;
        L.treeDirty.add(i);
        L.scorch(t.x, t.z, 3, 0.55);
        if (t.state === 0 && Math.random() < 0.4) fell(L, i, Math.random() * 6.28, 1, emit);
      }
      if (beat && t.burn > 2 && Math.random() < catchy * 0.09) for (const o of L.obst.query(t.x, t.z, 7.5, near)) if (o.type === "tree" && Math.random() < 0.45) kindle(L, o.ref);
    }
    L.burning = L.burning.filter((i) => {
      if (L.trees[i].burn < 13 && L.trees[i].state !== 3) return true;
      L.trees[i].burn = 0;
      return false;
    });
  }

  for (const b of L.vortices) {
    const l = hunters.find((q) => q.id === b.lev);
    if (l) draw(L, sim, vehicles, b, l, dt, beat, emit);
  }
  // roots recover when the wind drops
  if (beat && L.leaning.size) {
    for (const i of L.leaning) {
      const t = L.trees[i];
      if (t.state !== 0) {
        L.leaning.delete(i);
        continue;
      }
      if (L.vortices.length) continue;
      t.root = Math.min(1, t.root + 0.05);
      t.fall *= 0.8;
      if (t.fall < 0.01) {
        t.fall = 0;
        L.leaning.delete(i);
      }
      L.treeDirty.add(i);
    }
  }
  if (L.loose.length) fly(L, hunters, dt, emit);
}

/** Suction: pulls on vehicles, pickups, smoke, plants, boulders and loose masonry. */
function draw(L: Level, sim: Sim, vehicles: Vehicle[], b: Blast, l: Leviathan, dt: number, beat: boolean, emit: Emit) {
  const now = L.time;
  const toward = (x: number, y: number, z: number) => {
    const dx = b.x - x,
      dy = b.y - y,
      dz = b.z - z,
      d = Math.hypot(dx, dy, dz) || 1;
    return { d, x: dx / d, y: dy / d, z: dz / d };
  };
  for (const v of vehicles) {
    if (!v.alive || v.guard > 0) continue;
    const c = inCone(b, v.x, v.y + 0.8, v.z, 3);
    if (!c) continue;
    // anything solid in between breaks the airflow
    if (L.los(b.x, b.y, b.z, v.x, v.y + 1, v.z, true, true) < 0.2) continue;
    const q = toward(v.x, v.y + 0.8, v.z),
      anchored = v.winch && v.winch.tow < 0,
      f = b.power * PULL * sat(1.2 - q.d / b.len) * (anchored ? 0.1 : 1) * (v.tyre === "crawler" ? 0.75 : 1);
    v.pulled = Math.max(v.pulled, f / PULL);
    v.pullX = b.x;
    v.pullZ = b.z;
    v.vx += q.x * f * dt;
    v.vz += q.z * f * dt;
    if (q.d < l.R * 4.2 && !anchored) {
      // close in it leaves the ground and tumbles toward the fans
      const k = Math.min(1, dt * 5);
      v.air = true;
      v.throwT = 0.35;
      v.vx += (q.x * 17 - v.vx) * k;
      v.vy += (q.y * 17 + 2 - v.vy) * k;
      v.vz += (q.z * 17 - v.vz) * k;
    }
    if (q.d < l.R * 1.5 + 0.8) sim.swallowed(v, l);
  }
  for (const it of L.items) {
    if (it.taken || it.bait !== undefined || !inCone(b, it.x, it.y + 1, it.z, 3)) continue;
    const q = toward(it.x, it.y, it.z),
      s = 15 * b.power * sat(1.2 - q.d / b.len) * dt;
    it.x += q.x * s;
    it.z += q.z * s;
    const g = L.coverAt(it.x, it.z);
    it.y = q.d < 12 ? Math.max(g, it.y + q.y * s) : g;
    if (q.d < l.R * 1.6) {
      it.taken = true;
      it.respawn = sim.director.supply();
      l.swallow(false);
      emit({ k: "gulp", x: b.x, y: b.y, z: b.z, r: l.R, big: false });
    }
  }
  for (const s of L.smokes) {
    if (!inCone(b, s.x, s.y, s.z, s.r * 0.6)) continue;
    const q = toward(s.x, s.y, s.z);
    s.x += q.x * 9 * dt;
    s.z += q.z * 9 * dt;
    s.until -= dt * 2; // a smoke screen does not last long in this wind
  }
  for (const d of L.decoys) {
    if (!inCone(b, d.x, d.y, d.z, 2)) continue;
    const q = toward(d.x, d.y, d.z);
    d.x += q.x * 15 * dt;
    d.z += q.z * 15 * dt;
    if (q.d < l.R * 1.7) d.until = now - 0.01;
  }
  if (!beat) return;
  const tan = Math.tan(b.half);
  for (const o of L.obst.query(b.x + b.dx * b.len * 0.5, b.z + b.dz * b.len * 0.5, b.len * 0.62, near)) {
    if (o.type !== "tree" && o.type !== "rock") continue;
    const rx = o.x - b.x,
      rz = o.z - b.z,
      h = Math.hypot(b.dx, b.dz) || 1,
      along = (rx * b.dx + rz * b.dz) / h;
    if (along < 1 || along > b.len || Math.abs(rx * b.dz - rz * b.dx) / h > 3 + along * tan) continue;
    const f = b.power * sat(1.15 - along / b.len) * 0.111;
    if (o.type === "tree") {
      const t = L.trees[o.ref];
      if (t.state !== 0) continue;
      t.root -= (f * 0.85) / t.scale;
      t.fallDir = Math.atan2(-rx, -rz);
      t.fall = (1 - Math.max(0, t.root)) * 0.55;
      L.leaning.add(o.ref);
      L.treeDirty.add(o.ref);
      if (t.root <= 0 && L.loose.length < MAX_LOOSE) {
        t.state = 4;
        o.alive = false;
        L.leaning.delete(o.ref);
        L.nav.refresh(o.x, o.z, 5);
        L.loose.push(torn("tree", o.ref, t.x, t.y + 0.5, t.z, t.h * 0.25, t.rot));
        emit({ k: "uproot", x: t.x, y: t.y, z: t.z, r: 2.4 });
      }
    } else {
      const r = L.rocks[o.ref];
      if (r.gone || r.r > 1.7 || along > b.len * 0.6 || L.loose.length >= MAX_LOOSE || Math.random() > f * 5) continue;
      r.gone = true;
      o.alive = false;
      L.nav.refresh(o.x, o.z, 4);
      L.clutterVersion++;
      L.loose.push(torn("rock", o.ref, r.x, r.y + 0.6, r.z, r.r, r.rot));
      emit({ k: "uproot", x: r.x, y: r.y, z: r.z, r: r.r });
    }
  }
  for (let i = 0; i < L.covers.length; i++) {
    const c = L.covers[i];
    if (c.gone || c.kind === "rockarch" || c.kind === "wreck" || !inCone(b, c.x, c.y + 1, c.z, c.r)) continue;
    const q = toward(c.x, c.y, c.z);
    // hiding in the bushes only works until the bushes leave
    c.root -= b.power * sat(1.15 - q.d / b.len) * 0.075;
    if (c.root > 0 || L.loose.length >= MAX_LOOSE) continue;
    c.gone = true;
    L.clutterVersion++;
    L.loose.push(torn("cover", i, c.x, c.y + 0.5, c.z, c.r * 0.5, c.rot));
    emit({ k: "uproot", x: c.x, y: c.y, z: c.z, r: c.r });
  }
  if (L.buildings.length) {
    // peel facades: find what the airflow is pressing against and strip loose cells off it
    const a = (Math.random() - 0.5) * b.half * 1.3,
      ca = Math.cos(a),
      sa = Math.sin(a),
      dx = b.dx * ca - b.dz * sa,
      dz = b.dz * ca + b.dx * sa;
    for (let s = 5; s < b.len * 0.72; s += 2.5) {
      const x = b.x + dx * s,
        z = b.z + dz * s;
      if (!L.obst.query(x, z, 0.5, near).some((o) => o.type === "building")) continue;
      const y = L.heightAt(x, z) + 1.5 + Math.random() * 8;
      crush(L, x, y, z, 2.7, -dx * 24, 4, -dz * 24, emit, 0.4);
      break;
    }
  }
}
const torn = (kind: Loose["kind"], ref: number, x: number, y: number, z: number, size: number, turn: number): Loose => ({ kind, ref, x, y, z, vx: 0, vy: 5, vz: 0, turn, spin: 0, size, t: 0 });

/** Torn-up scenery in flight. Swallowed at the maw, or dropped when the wind stops. */
function fly(L: Level, hunters: Leviathan[], dt: number, emit: Emit) {
  L.loose = L.loose.filter((o) => {
    o.t += dt;
    let best: Blast | null = null,
      bd = 60;
    for (const b of L.vortices) {
      const d = Math.hypot(b.x - o.x, b.y - o.y, b.z - o.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    const g = L.coverAt(o.x, o.z) + o.size * 0.5;
    if (best) {
      const k = 1 / (bd || 1),
        ax = (best.x - o.x) * k,
        ay = (best.y - o.y) * k,
        az = (best.z - o.z) * k,
        f = 30 * dt;
      // a little sideways push makes the approach spiral
      o.vx += (ax - az * 0.4) * f;
      o.vy += ay * f + (o.y < g + 2 ? 16 * dt : 0);
      o.vz += (az + ax * 0.4) * f;
      const drag = Math.exp(-0.9 * dt);
      o.vx *= drag;
      o.vy *= drag;
      o.vz *= drag;
      o.spin += dt * 5;
      const l = hunters.find((q) => q.id === best!.lev);
      if (l && bd < l.R * 1.7 + 1) {
        l.swallow(false);
        emit({ k: "gulp", x: best.x, y: best.y, z: best.z, r: l.R, big: false });
        retire(L, o);
        return false;
      }
    } else o.vy -= 17 * dt;
    o.x = clamp(o.x + o.vx * dt, -215, 215);
    o.y += o.vy * dt;
    o.z = clamp(o.z + o.vz * dt, -215, 215);
    if (o.y < g) {
      if (o.vy < -6) emit({ k: "crash", x: o.x, y: g, z: o.z, power: 1 });
      o.y = g;
      o.vy = Math.max(0, -o.vy * 0.2);
      const k = Math.exp(-3 * dt);
      o.vx *= k;
      o.vz *= k;
      if (!best) o.spin += Math.hypot(o.vx, o.vz) * dt * 0.4;
    }
    // what falls short lies around for a while, then sinks away
    if (o.t < 14) return true;
    retire(L, o);
    return false;
  });
}
function retire(L: Level, o: Loose) {
  if (o.kind === "tree") {
    L.trees[o.ref].state = 3;
    L.treeDirty.add(o.ref);
  } else L.clutterVersion++;
}
