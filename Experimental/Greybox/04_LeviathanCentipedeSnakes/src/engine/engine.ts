/** Renderer, camera rigs, input and adaptive quality. */
import * as T from "three";
import { Sound } from "./audio";
import { clamp, damp, lerp, smooth, wrap } from "./core";
import { detailTexture, scaleTexture, U } from "./gfx";
import type { Leviathan } from "./leviathan/entity";
import { BURROW, K } from "./leviathan/spine";
import type { Racer } from "./racers";
import { makePlan, Plan, Sim, Snapshot } from "./sim";

export type Mode = "broadcast" | "racer" | "leviathan" | "free" | "inspect";
export type Focus = "face" | "mouth" | "scales" | "body" | "tail";

const v = new T.Vector3(),
  w = new T.Vector3(),
  X = new T.Vector3(),
  m4 = new T.Matrix4();

export class Engine {
  readonly renderer: T.WebGLRenderer;
  readonly camera = new T.PerspectiveCamera(58, 1, 0.35, 2600);
  sim: Sim | null = null;
  plan: Plan | null = null;
  mode: Mode = "broadcast";
  paused = false;
  rate = 1;
  levi = 0;
  racer = 0;
  focus: Focus = "face";
  jaws = 0.55;
  flare = 0.1;
  fps = 60;
  readonly sound = new Sound();
  onFrame: (() => void) | null = null;
  onMode: ((m: Mode) => void) | null = null;
  onPause: ((p: boolean) => void) | null = null;
  private scaleTex = scaleTexture();
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = -0.15;
  private vel = new T.Vector3();
  private fly = 42;
  private orbit = { yaw: 0.6, pitch: 0.12, dist: 1 };
  private look = new T.Vector3();
  private drag: { x: number; y: number; id: number } | null = null;
  private pinch = 0;
  private touches = new Map<number, { x: number; y: number }>();
  private shot = { kind: 0, until: 0, levi: 0, racer: 0, side: 1 };
  private last = 0;
  private raf = 0;
  private dpr = 1;
  private maxDpr: number;
  private slow = 0;
  private quick = 0;
  private cut = true;
  private hidden = 0;
  private lost = 0;
  private shown = -1;
  private putBack: (() => void) | null = null;
  private disposers: (() => void)[] = [];
  auto = true;
  /** Reduced-motion preference: no camera shake. */
  still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.info.autoReset = true;
    U.uDetail.value = detailTexture();
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.dpr = Math.min(this.maxDpr, 1.25);
    this.resize();
    this.bind();
  }

  load(seed: string, difficulty: number, override?: Partial<Plan>) {
    this.putBack = null;
    this.shown = -1;
    this.sim?.dispose();
    this.plan = { ...makePlan(seed, difficulty), ...override };
    this.sim = new Sim(this.plan, this.renderer, this.scaleTex);
    this.sim.onCue = (k, x, z, g) => this.sound.cue(k, x, z, g);
    this.renderer.toneMappingExposure = this.sim.scenery.mood.exposure;
    this.levi = 0;
    this.racer = 0;
    this.cut = true;
    this.shot.until = 0;
    this.sim.step(1 / 60, this.camera);
    this.sim.fleet.sync(this.sim.racers);
    // Upload every detail level behind the loading screen: no hitches when a creature first gets close.
    for (let n = 0; n < 3; n++) {
      this.sim.levis.forEach((l) => l.warm(n));
      this.sim.scenery.aimShadow(this.camera.position, 118);
      this.renderer.render(this.sim.scene, this.camera);
    }
  }
  snapshot(): Snapshot | null {
    return this.sim?.snapshot() ?? null;
  }

  start() {
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016);
      this.last = now;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  frame(dt: number) {
    const sim = this.sim;
    if (!sim) return;
    this.fps = lerp(this.fps, 1 / Math.max(dt, 0.001), 0.06);
    this.adapt(dt);
    const run = this.paused ? 0 : Math.min(dt, 0.05) * this.rate;
    if (run > 0) {
      const n = Math.ceil(run / (1 / 58));
      this.camera.updateMatrixWorld();
      sim.frustum.setFromProjectionMatrix(m4.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
      for (let i = 0; i < n; i++) sim.step(run / n, i === n - 1 ? this.camera : null);
      sim.fleet.sync(sim.racers);
      U.uTime.value = sim.time;
    } else if (this.mode === "inspect") {
      this.show(sim);
      // Time is frozen, but the inspected creature still breathes and answers the jaw and scale controls.
      const l = sim.levis[this.levi];
      if (l) {
        const keep = [l.gapeGoal, l.v];
        l.gapeGoal = this.jaws;
        l.v = 0;
        l.present(sim, dt * 0.7, this.camera);
        l.gapeGoal = keep[0];
        l.v = keep[1];
        l.setFlare(this.flare);
        sim.atlas.tex.needsUpdate = true;
      }
    }
    this.rig(sim, dt);
    sim.eye.copy(this.camera.position);
    this.sound.update(sim, this.camera, run > 0);
    const f = this.camera.getWorldDirection(v),
      near = this.mode === "inspect";
    const reach = near ? 14 : 62,
      ext = near ? 42 : 118;
    sim.scenery.aimShadow(w.copy(this.camera.position).addScaledVector(f, reach).setY(near ? this.look.y : Math.min(this.camera.position.y, sim.world.surface(this.camera.position.x + f.x * reach, this.camera.position.z + f.z * reach) + 6)), ext);
    sim.fx.flush(this.renderer, run);
    this.renderer.render(sim.scene, this.camera);
    this.onFrame?.();
  }

  private adapt(dt: number) {
    if (!this.auto) return;
    if (dt > 0.026) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 1.5);
    if (dt < 0.0145) this.quick += dt;
    else this.quick = Math.max(0, this.quick - dt * 3);
    if (this.slow > 1.1 && this.dpr > 0.55) {
      this.dpr = Math.max(0.55, this.dpr * 0.86);
      this.slow = 0;
      if (this.sim) {
        this.sim.detail = Math.max(0.55, this.sim.detail * 0.9);
        this.sim.fx.quality = Math.max(0.5, this.sim.fx.quality - 0.1);
      }
      this.resize();
    } else if (this.quick > 6 && this.dpr < this.maxDpr) {
      this.dpr = Math.min(this.maxDpr, this.dpr * 1.1);
      this.quick = 0;
      this.resize();
    }
  }
  setDpr(d: number) {
    this.auto = false;
    this.dpr = d;
    this.resize();
  }
  resize() {
    const r = this.canvas.parentElement?.getBoundingClientRect(),
      W = Math.max(1, r?.width ?? innerWidth),
      H = Math.max(1, r?.height ?? innerHeight);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    this.camera.fov = W < H ? 72 : 58;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------- control surface
  setMode(m: Mode) {
    if (m === this.mode) return;
    if (m === "free") this.syncFree();
    if (m === "inspect") {
      this.pickInspect();
      this.setPaused(true);
      this.setFocus(this.focus);
    } else if (this.mode === "inspect" && m !== "free") this.setPaused(false);
    this.mode = m;
    this.cut = m !== "free";
    this.shot.until = 0;
    this.onMode?.(m);
  }
  setPaused(p: boolean) {
    if (!p) this.unshow();
    this.paused = p;
    this.onPause?.(p);
  }
  /** Resuming from a close-up carries on following the same creature. */
  togglePause() {
    if (this.paused && this.mode === "inspect") this.setMode("leviathan");
    else this.setPaused(!this.paused);
  }
  setFocus(f: Focus) {
    this.focus = f;
    const o = this.orbit;
    if (f === "face") Object.assign(o, { yaw: 0.62, pitch: 0.1, dist: 1 });
    if (f === "mouth") Object.assign(o, { yaw: 0.12, pitch: -0.02, dist: 0.72 });
    if (f === "scales") Object.assign(o, { yaw: 1.25, pitch: 0.55, dist: 0.62 });
    if (f === "body") Object.assign(o, { yaw: 1.1, pitch: 0.38, dist: 3.1 });
    if (f === "tail") Object.assign(o, { yaw: 2.4, pitch: 0.35, dist: 1.4 });
    this.cut = true;
  }
  cycle(step: number) {
    if (!this.sim) return;
    if (this.mode === "racer") this.racer = (this.racer + step + this.sim.racers.length) % this.sim.racers.length;
    else this.levi = (this.levi + step + this.sim.levis.length) % this.sim.levis.length;
    this.cut = true;
  }
  /** Keep the inspected creature on display: buried ones are raised, and returned once the view moves on. */
  private show(sim: Sim) {
    if (this.shown === this.levi) return;
    this.unshow();
    const l = sim.levis[this.levi];
    if (!l) return;
    this.shown = this.levi;
    l.reveal = 0;
    this.putBack = l.exhibit(sim);
    if (this.putBack) for (let i = 0; i < 30; i++) l.present(sim, 0.05, null);
    this.cut = true;
  }
  private unshow() {
    this.putBack?.();
    this.putBack = null;
    this.shown = -1;
  }
  /** Prefer a creature that is actually above ground. */
  private pickInspect() {
    const s = this.sim;
    if (!s) return;
    const l = s.levis[this.levi];
    if (l && l.medium !== BURROW && l.mind.state !== "dormant") return;
    let best = 1e9;
    for (const q of s.levis) {
      if (q.medium === BURROW || q.mind.state === "dormant") continue;
      const d = q.H.distanceTo(this.camera.position);
      if (d < best) {
        best = d;
        this.levi = q.id;
      }
    }
  }
  /** Jump the camera to its new subject instead of gliding across the map. */
  recut() {
    this.cut = true;
  }
  /** On-screen flight controls for touch. */
  press(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }
  private syncFree() {
    this.camera.getWorldDirection(v);
    this.yaw = Math.atan2(v.x, v.z);
    this.pitch = Math.asin(clamp(v.y, -1, 1));
    this.vel.set(0, 0, 0);
  }

  // ------------------------------------------------------------- cameras
  private rig(sim: Sim, dt: number) {
    const c = this.camera;
    if (this.mode === "free") this.freeFly(sim, dt);
    else if (this.mode === "inspect") this.inspect(sim, dt);
    else {
      let l = sim.levis[this.levi],
        r = sim.racers[this.racer];
      let kind = this.mode === "racer" ? 3 : this.mode === "leviathan" ? 4 : this.shot.kind;
      if (this.mode === "broadcast") {
        this.direct(sim);
        kind = this.shot.kind;
        l = sim.levis[this.shot.levi];
        r = sim.racers[this.shot.racer];
      }
      this.follow(sim, kind, l, r, dt);
    }
    if (sim.fx.shake > 0.01 && !this.paused && !this.still) {
      const k = sim.fx.shake * 0.55,
        t = sim.time * 31;
      c.position.x += Math.sin(t * 1.1) * k * 0.4;
      c.position.y += Math.sin(t * 1.7 + 2) * k * 0.4;
      c.rotateZ(Math.sin(t * 0.9) * k * 0.008);
    }
    c.updateMatrixWorld();
  }

  private freeFly(sim: Sim, dt: number) {
    const k = this.keys,
      c = this.camera;
    const s = this.fly * (k.has("ShiftLeft") || k.has("ShiftRight") ? 3 : 1),
      f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0),
      r = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0),
      u = (k.has("KeyE") ? 1 : 0) - (k.has("KeyQ") ? 1 : 0);
    const cp = Math.cos(this.pitch);
    v.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    w.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    X.set(0, 0, 0).addScaledVector(v, f).addScaledVector(w, r);
    X.y += u;
    if (X.lengthSq() > 0) X.normalize().multiplyScalar(s);
    this.vel.lerp(X, 1 - Math.exp(-9 * dt));
    c.position.addScaledVector(this.vel, dt);
    c.position.y = Math.max(c.position.y, sim.world.surface(c.position.x, c.position.z) + 0.8);
    c.lookAt(w.copy(c.position).add(v));
  }

  private inspect(sim: Sim, dt: number) {
    const l = sim.levis[this.levi];
    if (!l) return;
    const s = l.spine,
      o = this.orbit;
    let k = 0,
      base = l.r0 * 6.2;
    if (this.focus === "face" || this.focus === "mouth") {
      v.set(s.nx[0], s.ny[0], s.nz[0]).addScaledVector(l.headF, l.headLen * 0.58);
      X.copy(l.headF);
    } else {
      k = this.focus === "scales" ? 11 : this.focus === "body" ? 25 : K - 9;
      v.set(s.nx[k], s.ny[k], s.nz[k]);
      X.set(s.nx[k - 1] - s.nx[k + 1], 0, s.nz[k - 1] - s.nz[k + 1]).normalize();
      base = l.R * 5;
    }
    const from = Math.atan2(X.x, X.z),
      cp = Math.cos(o.pitch),
      d = base * o.dist;
    const lens = (yaw: number) => {
      const a = from + yaw;
      w.set(v.x + Math.sin(a) * cp * d, v.y + Math.sin(o.pitch) * d, v.z + Math.cos(a) * cp * d);
      w.y = Math.max(w.y, sim.world.surface(w.x, w.z) + 0.5);
    };
    if (this.cut) {
      // First look at a part: step round until no rock, tower or culvert is in the way.
      const start = o.yaw;
      for (const step of [0, -1.24, 0.5, -0.6, 1.1, -1.9, 1.7, -2.6, 2.5]) {
        lens(start + step);
        o.yaw = start + step;
        if (!this.blocked(sim, w, v)) break;
        o.yaw = start;
      }
    }
    lens(o.yaw);
    const e = this.cut ? 1 : 1 - Math.exp(-9 * dt);
    this.camera.position.lerp(w, e);
    this.look.lerp(v, e);
    this.camera.lookAt(this.look);
    this.cut = false;
  }

  /** Broadcast director: finds the closest pursuit and frames hunter and hunted together. */
  private direct(sim: Sim) {
    const q = this.shot,
      r = sim.racers[q.racer],
      l = sim.levis[q.levi];
    // Drop a shot early when its subject dies, goes underground or outruns the frame.
    const gone = !r?.alive || !l || (l.medium === BURROW && q.kind !== 3) || Math.hypot(l.H.x - r.x, l.H.z - r.z) > 150;
    this.lost = gone && q.kind !== 3 ? this.lost + 1 : 0;
    if (sim.time < q.until && this.lost < 75) return;
    this.lost = 0;
    let best = -1e9,
      bl = 0,
      br = 0;
    for (const a of sim.levis) {
      if (a.mind.state === "dormant" || a.medium === BURROW) continue;
      for (const b of sim.racers) {
        if (!b.alive) continue;
        const d = Math.hypot(a.H.x - b.x, a.H.z - b.z);
        let s = -d / 40;
        if (a.mind.target === b.id) s += 1;
        if (["strike", "breach", "feeding", "block"].includes(a.mind.state)) s += 1.6;
        if (a.id === q.levi) s -= 0.9;
        if (s > best) {
          best = s;
          bl = a.id;
          br = b.id;
        }
      }
    }
    if (best < -4.5) {
      // Quiet field: ride with the leader.
      q.kind = 3;
      q.racer = sim.racers.reduce((a, b) => (b.alive && b.place < a.place ? b : a)).id;
      q.until = sim.time + 3.5;
    } else {
      q.levi = bl;
      q.racer = br;
      this.compose(sim, sim.levis[bl], sim.racers[br]);
      q.until = sim.time + 6 + Math.random() * 3;
      this.levi = bl;
      this.racer = br;
    }
    this.cut = true;
  }

  /** True when rock, tower or terrain sits between the lens and its subject. */
  private blocked(sim: Sim, a: T.Vector3, b: T.Vector3): boolean {
    let hit = false;
    for (let i = 0; i < 7 && !hit; i++) {
      const t = (i / 7) * 0.85,
        x = lerp(a.x, b.x, t),
        y = lerp(a.y, b.y, t),
        z = lerp(a.z, b.z, t);
      if (Math.max(sim.world.height(x, z), sim.world.cover(x, z, 0)) > y - 0.4) hit = true;
      sim.world.near(x, z, 0.8, (c) => {
        if (c.top > y - 0.5) hit = true;
      });
    }
    return hit;
  }

  /** Lens position in v and aim point in w for one kind of shot. */
  private frameFor(sim: Sim, kind: number, side: number, l: Leviathan, r: Racer) {
    const o = this.orbit;
    if (kind === 0) {
      // Ahead of the racer looking back at what is behind it.
      const y = r.yaw,
        d = Math.hypot(l.H.x - r.x, l.H.z - r.z);
      v.set(r.x + Math.sin(y) * 15 - Math.cos(y) * side * 7.5, r.y + 4.6, r.z + Math.cos(y) * 15 + Math.sin(y) * side * 7.5);
      w.set(lerp(r.x, l.H.x, clamp(24 / Math.max(d, 24), 0.25, 0.62)), lerp(r.y + 1.5, l.H.y + l.R, 0.5), lerp(r.z, l.H.z, clamp(24 / Math.max(d, 24), 0.25, 0.62)));
    } else if (kind === 1) {
      const y = l.yaw;
      v.set(l.H.x + Math.sin(y) * 13 - Math.cos(y) * side * l.R * 9.5, l.H.y + l.R * 3.4, l.H.z + Math.cos(y) * 13 + Math.sin(y) * side * l.R * 9.5);
      w.set(l.H.x - Math.sin(y) * l.R * 2.4, l.H.y + l.R * 0.6 + l.raise * 0.6, l.H.z - Math.cos(y) * l.R * 2.4);
    } else if (kind === 2) {
      const y = Math.atan2(r.x - l.H.x, r.z - l.H.z);
      v.set(l.H.x - Math.sin(y) * 34 + Math.cos(y) * side * 15, l.H.y + 23, l.H.z - Math.cos(y) * 34 - Math.sin(y) * side * 15);
      w.set(lerp(l.H.x, r.x, 0.5), lerp(l.H.y, r.y, 0.5) + 1, lerp(l.H.z, r.z, 0.5));
    } else if (kind === 3) {
      const y = r.yaw + (this.mode === "racer" ? wrap(o.yaw - 0.62) : 0),
        d = 13 * (this.mode === "racer" ? clamp(o.dist, 0.5, 5) : 1);
      v.set(r.x - Math.sin(y) * d, r.y + 4.4 + (d - 13) * 0.35, r.z - Math.cos(y) * d);
      w.set(r.x + Math.sin(y) * 9, r.y + 1.4, r.z + Math.cos(y) * 9);
      if (!r.alive) v.y += 10;
    } else {
      const y = l.yaw + Math.PI + wrap(o.yaw - 0.62) - 0.42,
        d = l.R * 11 * clamp(o.dist, 0.35, 5);
      const under = l.medium === BURROW ? sim.world.height(l.H.x, l.H.z) + 2 : l.H.y;
      v.set(l.H.x + Math.sin(y) * d, under + d * 0.42, l.H.z + Math.cos(y) * d);
      w.set(l.H.x + l.F.x * l.R * 1.5, under + l.R * 0.5 + l.raise * 0.7, l.H.z + l.F.z * l.R * 1.5);
    }
  }

  /** Score every framing of this hunter and its prey, and cut to the one that shows both best. */
  private compose(sim: Sim, l: Leviathan, r: Racer) {
    const prev = this.shot.kind,
      eye = new T.Vector3(),
      aim = new T.Vector3(),
      head = new T.Vector3(l.mouth.x, l.mouth.y + 1, l.mouth.z),
      prey = new T.Vector3(r.x, r.y + 1, r.z),
      q = new T.Vector3();
    let best = -1e9;
    for (let kind = 0; kind < 3; kind++)
      for (const side of [-1, 1]) {
        this.frameFor(sim, kind, side, l, r);
        v.y = Math.max(v.y, sim.world.surface(v.x, v.z) + 2.2, sim.world.cover(v.x, v.z, 0) + 2);
        eye.copy(v);
        aim.copy(w).sub(eye).normalize();
        let score = Math.random() * 0.5 - (kind === prev ? 0.35 : 0);
        if (this.blocked(sim, eye, head)) score -= 2.4;
        if (this.blocked(sim, eye, prey)) score -= 0.9;
        const dh = eye.distanceTo(head);
        score -= smooth(48, 95, dh) * 1.4 + smooth(13, 6, dh) * 1.5;
        score -= smooth(0.3, 0.62, aim.angleTo(q.copy(head).sub(eye))) * 1.8;
        score -= smooth(0.35, 0.8, aim.angleTo(q.copy(prey).sub(eye))) * 0.8;
        // A flank filling the lens hides the story.
        let near = 1e9;
        for (const o of sim.levis) {
          if (o.medium === BURROW) continue;
          const n = o.spine;
          for (let k = 4; k < K; k += 3) near = Math.min(near, Math.hypot(n.nx[k] - eye.x, n.ny[k] - eye.y, n.nz[k] - eye.z) - n.r[k]);
        }
        score -= smooth(9, 2.5, near) * 2;
        if (score > best) {
          best = score;
          this.shot.kind = kind;
          this.shot.side = side;
        }
      }
  }

  private follow(sim: Sim, kind: number, l: Leviathan, r: Racer, dt: number) {
    const c = this.camera;
    this.frameFor(sim, kind, this.shot.side, l, r);
    v.y = Math.max(v.y, sim.world.surface(v.x, v.z) + 2.2, sim.world.cover(v.x, v.z, 0) + 2);
    // Keep the lens out of towers and out of bodies.
    sim.world.near(v.x, v.z, 2.5, (q) => {
      if (v.y > q.top + 1) return;
      const dx = v.x - q.x,
        dz = v.z - q.z,
        d = Math.hypot(dx, dz) || 1,
        n = q.r + 2.5;
      if (q.top - v.y < 7) v.y = q.top + 2;
      else {
        v.x = q.x + (dx / d) * n;
        v.z = q.z + (dz / d) * n;
      }
    });
    for (const q of sim.levis) {
      if (q.medium === BURROW) continue;
      const s = q.spine;
      if (v.x < s.minX - 8 || v.x > s.maxX + 8 || v.z < s.minZ - 8 || v.z > s.maxZ + 8) continue;
      for (let k = 0; k < K; k += 2) {
        const dx = v.x - s.nx[k],
          dy = v.y - s.ny[k],
          dz = v.z - s.nz[k],
          d = Math.hypot(dx, dy, dz) || 1,
          n = s.r[k] + 3;
        if (d < n) {
          v.x = s.nx[k] + (dx / d) * n;
          v.y = s.ny[k] + Math.max(dy / d, 0.3) * n;
          v.z = s.nz[k] + (dz / d) * n;
        }
      }
    }
    if (this.mode === "broadcast" && !this.paused) {
      this.hidden = this.blocked(sim, this.cut ? v : c.position, w) ? this.hidden + dt : 0;
      if (this.hidden > 0.45 && kind !== 3) {
        this.hidden = 0;
        this.compose(sim, l, r);
        this.cut = true;
        this.frameFor(sim, this.shot.kind, this.shot.side, l, r);
        v.y = Math.max(v.y, sim.world.surface(v.x, v.z) + 2.2, sim.world.cover(v.x, v.z, 0) + 2);
      }
    }
    if (this.cut) {
      c.position.copy(v);
      this.look.copy(w);
      this.cut = false;
    } else if (!this.paused) {
      // Match subject motion first, then ease, so fast chases stay framed without lag or jitter.
      const sp = kind === 1 || kind === 4 ? l.v : r.speed,
        k = 5.5 + smooth(10, 60, sp) * 5;
      c.position.x = damp(c.position.x, v.x, k, dt);
      c.position.y = damp(c.position.y, v.y, 3.6, dt);
      c.position.z = damp(c.position.z, v.z, k, dt);
      this.look.lerp(w, 1 - Math.exp(-7.5 * dt));
    }
    c.position.y = Math.max(c.position.y, sim.world.surface(c.position.x, c.position.z) + 1.6);
    c.lookAt(this.look);
  }

  // ------------------------------------------------------------- input
  private bind() {
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(n, f as EventListener, o);
      this.disposers.push(() => t.removeEventListener(n, f as EventListener, o));
    };
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    on<KeyboardEvent>(window, "keydown", (e) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"].includes(e.code) && this.mode !== "free") this.setMode("free");
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === "Space") {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur?.();
        this.togglePause();
      }
      const i = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(e.code);
      if (i >= 0) this.setMode((["broadcast", "leviathan", "racer", "free", "inspect"] as Mode[])[i]);
      if (e.code === "BracketRight") this.cycle(1);
      if (e.code === "BracketLeft") this.cycle(-1);
    });
    on<KeyboardEvent>(window, "keyup", (e) => this.keys.delete(e.code));
    on(window, "blur", () => this.keys.clear());
    on(window, "resize", () => this.resize());
    const el = this.canvas;
    on<PointerEvent>(el, "pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    on<PointerEvent>(el, "pointermove", (e) => {
      const p = this.touches.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.touches.size === 2) {
        const [a, b] = [...this.touches.values()],
          d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.zoom((this.pinch - d) * 3);
        this.pinch = d;
        return;
      }
      if (!this.drag || this.drag.id !== e.pointerId) return;
      const dx = e.clientX - this.drag.x,
        dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      if (this.mode === "broadcast") {
        if (Math.abs(dx) + Math.abs(dy) > 2) this.setMode("free");
        return;
      }
      if (this.mode === "free") {
        this.yaw -= dx * 0.0034;
        this.pitch = clamp(this.pitch - dy * 0.0034, -1.5, 1.5);
      } else {
        this.orbit.yaw -= dx * 0.006;
        this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.005, -0.5, 1.45);
      }
    });
    const up = (e: PointerEvent) => {
      this.touches.delete(e.pointerId);
      this.pinch = 0;
      if (this.drag?.id === e.pointerId) this.drag = null;
    };
    on<PointerEvent>(el, "pointerup", up);
    on<PointerEvent>(el, "pointercancel", up);
    on<WheelEvent>(
      el,
      "wheel",
      (e) => {
        e.preventDefault();
        this.zoom(e.deltaY);
      },
      { passive: false },
    );
  }
  private zoom(d: number) {
    if (this.mode === "free") this.fly = clamp(this.fly * Math.exp(-d * 0.0012), 3, 260);
    else this.orbit.dist = clamp(this.orbit.dist * Math.exp(d * 0.0011), 0.22, 6);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((f) => f());
    this.sim?.dispose();
    this.sound.dispose();
    this.renderer.dispose();
  }
}
