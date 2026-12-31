import * as THREE from "three";
import { clamp, damp, wrapA } from "../core/util";
import type { Leviathan } from "../sim/leviathan";
import { BODY } from "../sim/mover";
import type { Sim } from "../sim/sim";
import { gap, type Level, type Obst } from "../world/level";
import type { SpineRig } from "../creatures/rig";

export type CamMode = "director" | "fly" | "follow" | "inspect";
export type Part = "maw" | "neck" | "mid" | "tail";
export interface Subject {
  type: "lev" | "run";
  id: number;
}
interface Shot {
  subj: Subject;
  t: number;
  len: number;
  az: number;
  el: number;
  dist: number;
  drift: number;
  fov: number;
  /** Fixed tripod position, when the shot does not travel. */
  tripod: THREE.Vector3 | null;
  blocked: number;
}
const near: Obst[] = [];
/** Pull a camera that ended up inside rock, a building or a hill back toward what it is looking at. */
export function escape(L: Level, p: THREE.Vector3, f: THREE.Vector3) {
  for (let k = 0; k < 24; k++) {
    const x = clamp(p.x, -239, 239),
      z = clamp(p.z, -239, 239);
    let stuck = p.y < L.heightAt(x, z) + 0.5;
    if (!stuck)
      for (const o of L.obst.query(x, z, 2.6, near)) {
        const g = gap(o, x, z);
        // foliage only gets in the way at its own height; shafts are wider at the foot than their collision circle
        if (o.type === "tree") stuck ||= g < 2.4 && p.y > o.base + (o.top - o.base) * 0.22 && p.y < o.top + 0.5;
        else if (p.y < o.top + 1.2 && g < (o.type === "pillar" ? 1.4 : o.type === "rock" ? 1.1 : 0.6)) stuck = true;
      }
    if (!stuck) return;
    p.lerp(f, 0.09);
    p.y += 0.12;
  }
}
/** Hold the lens clear of any creature's body, sliding it out over the nearest side. */
export function clearBodies(p: THREE.Vector3, bodies: Float32Array[], room: number) {
  for (let pass = 0; pass < 3; pass++) {
    let hit = false;
    for (const b of bodies)
      for (let i = 0; i < b.length; i += BODY) {
        const lim = b[i + 3] * 1.35 + room,
          dx = p.x - b[i],
          dy = p.y - b[i + 1],
          dz = p.z - b[i + 2],
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > lim * lim) continue;
        const d = Math.sqrt(d2) || 0.01,
          k = (lim - d) / d;
        p.x += dx * k;
        p.y += Math.abs(dy) * k + 0.25 * (lim - d);
        p.z += dz * k;
        hit = true;
      }
    if (!hit) return;
  }
}
const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyR", "KeyF", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/** Free flight, orbiting inspection and an automatic cinematographer behind one camera. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(56, 1, 0.25, 2600);
  mode: CamMode = "director";
  readonly pos = new THREE.Vector3(0, 30, 60);
  yaw = 0;
  pitch = -0.2;
  dist = 24;
  oy = 0.6;
  op = 0.25;
  part: Part = "maw";
  fly = 30;
  readonly focus = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private keys = new Set<string>();
  private drag: { x: number; y: number; moved: number } | null = null;
  private look = new THREE.Vector3();
  private fov = 56;
  shot: Shot | null = null;
  private lastCut = 0;
  onMode: (m: CamMode) => void = () => {};
  onPick: (x: number, y: number) => void = () => {};
  /** Director asks to watch another level. */
  onView: (id: number) => void = () => {};
  private seed = 0;
  /** Bodies on the watched level, kept out of the lens. */
  private bodies: Float32Array[] = [];
  /** The first shot of a run always introduces a creature. */
  opening = true;
  /** Lets the inspection orbit follow a creature underground. */
  dig = false;

  attach(el: HTMLElement) {
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      window.focus();
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    el.addEventListener("pointermove", (e) => {
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.moved < 5) return;
      if (this.mode === "director") this.release();
      if (this.mode === "fly") {
        this.yaw -= dx * 0.0032;
        this.pitch = clamp(this.pitch - dy * 0.0032, -1.5, 1.5);
      } else {
        this.oy -= dx * 0.0062;
        this.op = clamp(this.op + dy * 0.0052, -1.2, 1.5);
      }
    });
    const up = (e: PointerEvent) => {
      if (this.drag && this.drag.moved < 5) this.onPick(e.clientX, e.clientY);
      this.drag = null;
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", () => (this.drag = null));
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const k = Math.exp(clamp(e.deltaY, -120, 120) * 0.0014);
        if (this.mode === "fly" || this.mode === "director") this.fly = clamp(this.fly / k, 4, 160);
        else this.dist = clamp(this.dist * k, 2.2, 170);
      },
      { passive: false },
    );
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => {
      if (typing(e)) return;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.keys.add("Shift");
      if (!KEYS.has(e.code) || e.ctrlKey || e.metaKey) return;
      this.keys.add(e.code);
      if (this.mode !== "fly") this.release();
    });
    window.addEventListener("keyup", (e) => {
      if (e.code.startsWith("Shift")) this.keys.delete("Shift");
      this.keys.delete(e.code);
    });
    window.addEventListener("blur", () => this.keys.clear());
  }
  /** Hand control to free flight from wherever the camera is. */
  release() {
    const d = new THREE.Vector3();
    this.cam.getWorldDirection(d);
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.asin(clamp(d.y, -1, 1));
    this.pos.copy(this.cam.position);
    this.vel.set(0, 0, 0);
    this.set("fly");
  }
  set(m: CamMode) {
    if (m === this.mode) return;
    if (m === "fly" && this.mode !== "fly") {
      const d = new THREE.Vector3();
      this.cam.getWorldDirection(d);
      this.yaw = Math.atan2(-d.x, -d.z);
      this.pitch = Math.asin(clamp(d.y, -1, 1));
      this.pos.copy(this.cam.position);
      this.vel.set(0, 0, 0);
    }
    this.mode = m;
    this.shot = null;
    this.onMode(m);
  }

  update(dt: number, simDt: number, sim: Sim | null, L: Level | null, sel: Subject | null, rigs: Map<number, SpineRig>, shake: number) {
    const c = this.cam;
    this.bodies = sim && L ? sim.leviathans(L.spec.id).map((l) => l.body) : [];
    if (this.mode === "fly") this.flight(dt, L);
    else if (this.mode === "director" && sim && L) this.direct(simDt, sim, L, rigs);
    else {
      const f = this.anchor(sim, sel, rigs, this.mode === "inspect" ? this.part : null);
      if (f) this.focus.lerp(f, this.mode === "inspect" ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 9));
      const cp = Math.cos(this.op);
      this.pos.set(this.focus.x + Math.sin(this.oy) * cp * this.dist, this.focus.y + Math.sin(this.op) * this.dist, this.focus.z + Math.cos(this.oy) * cp * this.dist);
      if (L && !this.dig) this.pos.y = Math.max(this.pos.y, L.coverAt(clamp(this.pos.x, -239, 239), clamp(this.pos.z, -239, 239)) + 0.7);
      else if (!L) this.pos.y = Math.max(this.pos.y, 0.3);
      if (L && !this.dig) escape(L, this.pos, this.focus);
      if (this.mode === "follow") clearBodies(this.pos, this.bodies, 1.2);
      c.position.copy(this.pos);
      c.lookAt(this.focus);
      this.fov = damp(this.fov, this.mode === "inspect" ? 42 : 54, 6, dt);
    }
    if (this.mode === "fly") this.fov = damp(this.fov, 58, 5, dt);
    // handheld weight on impacts
    if (shake > 0.004) {
      const t = performance.now() * 0.001;
      const n = (k: number) => Math.sin(t * 31 + k * 7.1) * 0.6 + Math.sin(t * 53 + k * 3.7) * 0.4;
      c.position.x += n(1) * shake * 0.34;
      c.position.y += n(2) * shake * 0.4;
      c.position.z += n(3) * shake * 0.34;
      c.rotateZ(n(4) * shake * 0.012);
    }
    if (Math.abs(c.fov - this.fov) > 0.02) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  private flight(dt: number, L: Level | null) {
    const k = this.keys,
      f = +(k.has("KeyW") || k.has("ArrowUp")) - +(k.has("KeyS") || k.has("ArrowDown")),
      s = +(k.has("KeyD") || k.has("ArrowRight")) - +(k.has("KeyA") || k.has("ArrowLeft")),
      u = +(k.has("KeyE") || k.has("KeyR")) - +(k.has("KeyQ") || k.has("KeyF"));
    const v = this.fly * (k.has("Shift") ? 3 : 1),
      cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      (-Math.sin(this.yaw) * cp * f + Math.cos(this.yaw) * s) * v,
      (Math.sin(this.pitch) * f + u) * v,
      (-Math.cos(this.yaw) * cp * f - Math.sin(this.yaw) * s) * v,
    );
    this.vel.lerp(want, 1 - Math.exp(-dt * 7));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = clamp(this.pos.x, -420, 420);
    this.pos.z = clamp(this.pos.z, -420, 420);
    this.pos.y = clamp(this.pos.y, L ? L.heightAt(clamp(this.pos.x, -239, 239), clamp(this.pos.z, -239, 239)) + 0.8 : 0.3, 320);
    this.cam.position.copy(this.pos);
    this.cam.rotation.set(this.pitch, this.yaw, 0, "YXZ");
  }
  private readonly out = new THREE.Vector3();
  /** Point of interest on the selected subject. */
  anchor(sim: Sim | null, s: Subject | null, rigs: Map<number, SpineRig>, part: Part | null): THREE.Vector3 | null {
    if (!s) return null;
    if (s.type === "run") {
      const v = sim?.runners[s.id]?.v;
      return v ? this.out.set(v.x, v.y + 1.1, v.z) : null;
    }
    const r = rigs.get(s.id);
    if (!r) {
      const l = sim?.packs.flatMap((p) => p.members).find((m) => m.id === s.id);
      return l ? this.out.set(l.x, l.y, l.z) : null;
    }
    const P = r.pts,
      n = r.src.genome.segs;
    if (part === null) {
      const k = 4 * 6;
      return this.out.set((P[0] + P[k]) / 2, (P[1] + P[k + 1]) / 2 + 1, (P[2] + P[k + 2]) / 2);
    }
    if (part === "maw") {
      r.bonePoint(0, [0, 0, r.head.reach * 0.42], this.out);
      return this.out;
    }
    const i = part === "neck" ? 5 : part === "mid" ? Math.floor(n * 0.45) : n - 2;
    return this.out.set(P[i * 6], P[i * 6 + 1], P[i * 6 + 2]);
  }

  // --- automatic cinematography -------------------------------------------------
  private direct(dt: number, sim: Sim, L: Level, rigs: Map<number, SpineRig>) {
    const now = sim.time;
    let s = this.shot;
    if (s) {
      s.t += dt;
      const f = this.anchor(sim, s.subj, rigs, null);
      const gone = s.subj.type === "run" && (!sim.runners[s.subj.id].v.alive || sim.runners[s.subj.id].v.level !== L.spec.id || sim.runners[s.subj.id].v.finished >= 0);
      if (!f || gone || s.t > s.len || s.blocked > 0.9) s = null;
    }
    // cut to a strike the moment it is telegraphed
    if (!s || s.t > 2.2) {
      const hot = sim.leviathans(L.spec.id).find((l) => l.act === "strike" && l.telling && l.phaseT < 0.25);
      if (hot && (!s || s.subj.type !== "lev" || s.subj.id !== hot.id)) {
        const q = L.tremors.find((t) => t.lev === hot.id);
        s = this.compose(sim, L, { type: "lev", id: hot.id }, rigs, q ? new THREE.Vector3(q.x, L.coverAt(q.x, q.z), q.z) : null);
        s.len = 6.5;
        this.shot = s;
        this.cut(sim, L, s, rigs);
        return;
      }
    }
    if (!s) {
      const next = this.choose(sim, L, now);
      if (!next) return;
      s = this.compose(sim, L, next, rigs, null);
      this.shot = s;
      this.cut(sim, L, s, rigs);
      return;
    }
    this.frame(dt, sim, L, s, rigs, false);
  }
  private choose(sim: Sim, L: Level, now: number): Subject | null {
    let best: Subject | null = null,
      bs = -1,
      lvl = L.spec.id;
    for (let i = 0; i < sim.levels.length; i++) {
      const crowd = sim.vehicles(i).filter((v) => v.alive).length;
      if (!crowd && i !== L.spec.id) continue;
      const stay = i === L.spec.id ? (now - this.lastCut < 16 ? 0.9 : 0.12) : 0;
      for (const l of sim.leviathans(i)) {
        const v = sim.drama(l) + stay + Math.random() * 0.45 - (crowd ? 0 : 0.6) - (this.shot?.subj.type === "lev" && this.shot.subj.id === l.id ? 0.25 : 0) + (this.opening && !l.under ? 2 : 0);
        if (v > bs) {
          bs = v;
          best = { type: "lev", id: l.id };
          lvl = i;
        }
      }
      for (const r of sim.runners) {
        if (r.v.level !== i || !r.v.alive || r.v.finished >= 0) continue;
        const near = Math.min(...sim.leviathans(i).map((l) => Math.hypot(l.x - r.v.x, l.z - r.v.z)));
        const v = 0.42 + (r.v.winch ? 0.5 : 0) + (r.goal === "hide" || r.goal === "freeze" ? 0.4 : 0) + 0.4 * clamp(1 - near / 70, 0, 1) + stay + Math.random() * 0.5;
        if (v > bs) {
          bs = v;
          best = { type: "run", id: r.v.id };
          lvl = i;
        }
      }
    }
    this.opening = false;
    if (best && lvl !== L.spec.id) {
      this.lastCut = now;
      this.onView(lvl);
    }
    return best;
  }
  private compose(sim: Sim, L: Level, subj: Subject, rigs: Map<number, SpineRig>, tremor: THREE.Vector3 | null): Shot {
    this.seed++;
    const run = subj.type === "run";
    const l: Leviathan | undefined = run ? undefined : sim.leviathans(L.spec.id).find((m) => m.id === subj.id);
    const R = l?.R ?? 1.4;
    const f = this.anchor(sim, subj, rigs, null)?.clone() ?? new THREE.Vector3();
    const wide = Math.random();
    const base: Shot = {
      subj,
      t: 0,
      len: 5 + Math.random() * 4.5,
      az: 0,
      el: run ? 0.16 + Math.random() * 0.3 : 0.08 + Math.random() * 0.42,
      dist: run ? 9 + Math.random() * 9 : R * (5.5 + wide * 8) + 4,
      drift: (Math.random() - 0.5) * 0.22,
      fov: run ? 50 : 42 + Math.random() * 18,
      tripod: null,
      blocked: 0,
    };
    const heading = run ? sim.runners[subj.id].v.yaw : l ? Math.atan2(l.dx, l.dz) : 0;
    const tries = [0.55, -0.55, 1.2, -1.2, 2.1, -2.1, 2.8, 3.6];
    const start = Math.floor(Math.random() * 4);
    const target = tremor ?? f;
    if (tremor) {
      base.dist = R * 11 + 6;
      base.el = 0.14 + Math.random() * 0.16;
      base.fov = 56;
    }
    for (let k = 0; k < tries.length; k++) {
      const az = heading + tries[(k + start) % tries.length];
      const p = this.place(L, target, az, base.el, base.dist);
      base.az = az;
      if (this.clear(L, p, target)) {
        if (tremor || (!run && Math.random() < 0.28)) base.tripod = p;
        break;
      }
    }
    return base;
  }
  private place(L: Level, f: THREE.Vector3, az: number, el: number, d: number) {
    const x = clamp(f.x + Math.sin(az) * Math.cos(el) * d, -226, 226),
      z = clamp(f.z + Math.cos(az) * Math.cos(el) * d, -226, 226);
    const g = L.coverAt(x, z);
    const p = new THREE.Vector3(x, Math.max(f.y + Math.sin(el) * d, g + 2.4), z);
    escape(L, p, f);
    clearBodies(p, this.bodies, 3);
    return p;
  }
  private clear(L: Level, a: THREE.Vector3, b: THREE.Vector3) {
    return L.los(a.x, a.y, a.z, b.x, b.y + 1.5, b.z, true) > 0.45;
  }
  private cut(sim: Sim, L: Level, s: Shot, rigs: Map<number, SpineRig>) {
    this.frame(0, sim, L, s, rigs, true);
    this.fov = s.fov;
  }
  private frame(dt: number, sim: Sim, L: Level, s: Shot, rigs: Map<number, SpineRig>, snap: boolean) {
    const f = this.anchor(sim, s.subj, rigs, null);
    if (!f) return;
    s.az += s.drift * dt;
    const aim = f.clone();
    // stay above ground so a submerged subject is framed by the soil it is moving
    aim.y = Math.max(aim.y, L.coverAt(clamp(f.x, -238, 238), clamp(f.z, -238, 238)) + 0.5);
    const p = s.tripod ?? this.place(L, aim, s.az, s.el, s.dist);
    if (snap) {
      this.pos.copy(p);
      this.look.copy(aim);
    } else {
      this.pos.lerp(p, 1 - Math.exp(-dt * 2.3));
      this.look.lerp(aim, 1 - Math.exp(-dt * 5.5));
    }
    this.pos.y = Math.max(this.pos.y, L.coverAt(clamp(this.pos.x, -238, 238), clamp(this.pos.z, -238, 238)) + 1.7);
    clearBodies(this.pos, this.bodies, 2);
    s.blocked = this.clear(L, this.pos, aim) ? 0 : s.blocked + dt;
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.look);
    const d = this.pos.distanceTo(this.look);
    this.fov = damp(this.fov, clamp(s.fov * (s.tripod ? clamp(s.dist / d, 0.45, 1.1) : 1), 24, 66), 1.8, Math.max(dt, snap ? 1 : 0));
    this.focus.copy(this.look);
  }
  headingTo(x: number, z: number) {
    return wrapA(Math.atan2(x - this.pos.x, z - this.pos.z));
  }
}
export function typing(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA") && (t as HTMLInputElement).type !== "range" && (t as HTMLInputElement).type !== "checkbox";
}
