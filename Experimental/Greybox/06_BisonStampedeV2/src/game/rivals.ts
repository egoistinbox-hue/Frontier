// AI drivers. They read the same herd the player does: sample a fan of lines ahead, score
// each against predicted traffic, and take the cheapest one.
import { clamp, mix } from '../bison/gait';
import type { Herd } from './herd';
import type { Props } from './props';
import { rand } from './shared';
import type { Vehicle } from './vehicle';
import type { World } from './world';

const FAN = [-11, -8, -5.5, -3, -1.2, 0, 1.2, 3, 5.5, 8, 11];
export class Driver {
  private think = 0; private line = 0; private stuck = 0; hornT = 0; finished = 0;
  constructor(readonly v: Vehicle, readonly lane: number, readonly skill: number) { this.line = lane; }
  reset() { this.think = 0; this.line = this.lane; this.stuck = 0; this.finished = 0; }
  update(dt: number, world: World, herd: Herd, props: Props, cars: Vehicle[], player: Vehicle, go: boolean) {
    const v = this.v; if (!go) { v.throttle = 0; v.brake = 1; v.steer = 0; return; } v.brake = 0; const z = v.pos.z, d = v.pos.x - world.center(z), sp = Math.max(6, v.forward), W = world.half(z, d > 0 ? 1 : -1) - 3;
    let block = 0; if ((this.think -= dt) <= 0) {
      this.think = rand(0.10, 0.18); let best = 1e9; const base = clamp(this.lane, -W + 3, W - 3);
      for (const o of FAN) {
        const c = clamp(d + o, -W, W); let cost = Math.abs(c - base) * 0.035 + Math.abs(o) * 0.055 + (Math.abs(d + o) > W ? 1.5 : 0);
        const risk = (x: number, zz: number, vx: number, vz: number, r: number, k: number) => { const dz = zz - z; if (dz < -3 || dz > 46) return; const close = v.vel.z - vz, t = clamp(dz / Math.max(3, close), 0, 2.4), px = x + vx * t, pz = zz + vz * t, lat = px - (world.center(pz) + mix(d, c, clamp((pz - z) / 16))); const g = Math.abs(lat) / (r + 1.5); if (g < 1.6) cost += k * (1.6 - g) * (1.35 - clamp(t / 2.4)) * (0.6 + 0.4 * clamp(close / 12)); };
        for (const m of herd.members) if (m.active) risk(m.b.x, m.b.z, m.vx, m.vz, 0.9, m.mode === 'charge' ? 4 : 2.6); for (const r of herd.rocks) if (r.z > z - 2 && r.z < z + 46) risk(r.x, r.z, 0, 0, r.r, 5);
        for (const g of props.activeGroups) if (!g.broken && g.type !== 'fence' && g.type !== 'tree') risk(g.x, g.z, 0, 0, Math.max(g.hx, g.hz), g.mass > 150 ? 2.4 : 0.9); for (const q of cars) if (q !== v) risk(q.pos.x, q.pos.z, q.vel.x, q.vel.z, 1.2, 1.6);
        if (cost < best) { best = cost; this.line = c; }
      } block = best;
    }
    const L = 9 + sp * 0.55, zt = z + L, xt = world.center(zt) + this.line, err = Math.atan2(xt - v.pos.x, zt - z) - v.heading, e = Math.atan2(Math.sin(err), Math.cos(err)); v.steer = clamp(e * 2.6 - v.ang.y * 0.12, -1, 1);
    const lead = player.pos.z - z; v.top = 26.5 + this.skill * 2.2 + clamp(lead * 0.055, -6, 4.8); v.throttle = v.spin > 0.35 ? 0.1 : Math.abs(e) > 0.9 ? 0.45 : block > 3.4 ? 0.55 : 1; v.boost = lead > 60;
    if (v.speed < 2 && v.spin <= 0 && v.wreck <= 0) { this.stuck += dt; if (this.stuck > 2.2) { this.stuck = 0; const nz = z + 4; v.place(world.center(nz) + clamp(this.lane * 0.5, -10, 10), nz, world.heading(nz), world, 8); } } else this.stuck = 0; this.hornT -= dt;
  }
}
