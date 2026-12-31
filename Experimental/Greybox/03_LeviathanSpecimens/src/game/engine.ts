import * as THREE from "three";
import { clamp, damp, Rng, sat } from "./core/util";
import { makeGenome, makeStrain, segmentOffsets, SPECIES, type Genome, type SpeciesId, type Strain } from "./creatures/species";
import type { RigSource } from "./creatures/rig";
import { CameraRig, typing, type CamMode, type Part, type Subject } from "./render/camera";
import { Deform } from "./render/deform";
import { Fx } from "./render/fx";
import { GatesView } from "./render/gates";
import { Labels } from "./render/labels";
import { LeviathanView } from "./render/leviathans";
import { Overlay } from "./render/overlay";
import { Post } from "./render/post";
import { P } from "./render/particles";
import { PropsView } from "./render/props";
import { G, MAX_PULSE } from "./render/shared";
import { Sky, skyLook, type SkyLook } from "./render/sky";
import { LiquidView, TerrainView } from "./render/terrain";
import { VehiclesView } from "./render/vehicles";
import { Sim, type SimOptions } from "./sim/sim";
import { Trail } from "./sim/trail";
import { BIOMES, DIFFICULTIES } from "./world/data";
import { generateLevel, planCampaign } from "./world/generate";

export interface Toggles {
  sight: boolean;
  mind: boolean;
  belief: boolean;
  xray: boolean;
  labels: boolean;
}
export interface InspectState {
  part: Part;
  explode: number;
  /** null lets the creature move its own jaws. */
  jaw: number | null;
}
export interface Hud {
  loading: { label: string; at: number } | null;
  paused: boolean;
  speed: number;
  mode: CamMode;
  view: number;
  sel: Subject | null;
  bay: SpeciesId | null;
  fps: number;
  scale: number;
  toggles: Toggles;
  inspect: InspectState;
  tick: number;
}
interface BayActor extends RigSource {
  id: number;
}

/** Owns the renderer, the simulation clock and every view. React only talks to this object. */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly rig = new CameraRig();
  sim: Sim | null = null;
  hud: Hud = {
    loading: { label: "Waking the machine shop", at: 0 },
    paused: false,
    speed: 1,
    mode: "director",
    view: 0,
    sel: null,
    bay: null,
    fps: 60,
    scale: 1,
    toggles: { sight: false, mind: false, belief: false, xray: false, labels: true },
    inspect: { part: "maw", explode: 0, jaw: null },
    tick: 0,
  };
  onHud: () => void = () => {};
  private canvas: HTMLCanvasElement;
  private labels: Labels;
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private bayGroup = new THREE.Group();
  private sky = new Sky();
  private sun = new THREE.DirectionalLight(0xffffff, 4);
  private fill = new THREE.HemisphereLight(0xffffff, 0x444444, 0.25);
  /** Camera-mounted lamp for close-ups. */
  private lamp = new THREE.PointLight(0xfff2dc, 0, 60, 1.7);
  private post = new Post();
  private deform = new Deform();
  private terrain = new TerrainView();
  private liquid = new LiquidView();
  private props = new PropsView();
  private gates = new GatesView();
  private cars = new VehiclesView();
  private levs = new LeviathanView();
  private overlay = new Overlay();
  private fx: Fx;
  private look: SkyLook | null = null;
  private envs = new Map<number, { rt: THREE.WebGLRenderTarget; look: SkyLook }>();
  private last = 0;
  private hudT = 0;
  private echoes: { x: number; z: number; r: number; max: number }[] = [];
  private raf = 0;
  private fade = 1;
  private fadeTo = 1;
  private pendingView = -1;
  private ms = 16;
  private govT = 0;
  private base = 1;
  private job = 0;
  private bay: { actor: BayActor; strain: Strain; look: SkyLook; env: THREE.WebGLRenderTarget; t: number } | null = null;
  private flat: THREE.DataTexture;
  private visible = true;
  private count = 0;
  /** Fixed-step override for automated captures. */
  stepOverride = 0;

  constructor(canvas: HTMLCanvasElement, labelRoot: HTMLElement) {
    this.canvas = canvas;
    this.labels = new Labels(labelRoot);
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping;
    this.fx = new Fx(this.deform);
    this.flat = new THREE.DataTexture(new Float32Array(241 * 241), 241, 241, THREE.RedFormat, THREE.FloatType);
    this.flat.needsUpdate = true;
    G.uHeight.value = this.flat;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    Object.assign(s.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 1, far: 420 });
    s.shadow.normalBias = 0.16;
    s.shadow.bias = -0.0005;
    this.world.add(this.terrain.group, this.liquid.mesh, this.props.group, this.gates.group, this.cars.group, this.fx.group, this.overlay.group);
    this.scene.add(this.sky.mesh, s, s.target, this.fill, this.lamp, this.world, this.levs.group, this.bayGroup, this.fx.parts.mesh);
    this.terrain.uniforms.uBelief.value = this.overlay.belief;
    this.buildBay();
    this.rig.attach(canvas);
    this.rig.onMode = (m) => this.patch({ mode: m });
    this.rig.onPick = (x, y) => this.pick(x, y);
    this.rig.onView = (id) => this.setView(id);
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.key);
    document.addEventListener("visibilitychange", this.vis);
    this.raf = requestAnimationFrame(this.frame);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.key);
    document.removeEventListener("visibilitychange", this.vis);
    this.job++;
    this.post.dispose();
    this.renderer.dispose();
  }
  private vis = () => {
    this.visible = !document.hidden;
    this.last = 0;
  };
  patch(p: Partial<Hud>) {
    this.hud = { ...this.hud, ...p };
    this.onHud();
  }
  private key = (e: KeyboardEvent) => {
    if (typing(e) || e.repeat) return;
    if (e.code === "Space" || e.code === "KeyP") {
      e.preventDefault();
      this.setPaused(!this.hud.paused);
    } else if (e.code === "Digit1") this.setMode("director");
    else if (e.code === "Digit2") this.setMode("fly");
    else if (e.code === "Digit3") this.setMode("follow");
    else if (e.code === "Digit4" || e.code === "KeyI") this.setMode("inspect");
    else if (e.code === "KeyV") this.toggle("sight");
    else if (e.code === "KeyB") this.toggle("belief");
    else if (e.code === "KeyM") this.toggle("mind");
    else if (e.code === "KeyX") this.toggle("xray");
    else if (e.code === "KeyL") this.toggle("labels");
    else if (e.code === "Escape" && this.hud.bay) this.openBay(null);
  };

  // ------------------------------------------------------------------ commands
  async newRun(o: SimOptions) {
    const job = ++this.job;
    this.openBay(null);
    this.sim = null;
    this.world.visible = false;
    this.levs.clearRigs();
    this.patch({ loading: { label: "Plotting the portal network", at: 0.03 }, sel: null });
    const idle = () => new Promise((r) => setTimeout(r, 0));
    await idle();
    const plan = planCampaign(o.seed);
    const levels = [];
    for (const s of plan.specs) {
      if (job !== this.job) return;
      this.patch({ loading: { label: `${BIOMES[s.biome].label}: ${s.name}`, at: 0.05 + (0.55 * levels.length) / plan.specs.length } });
      await idle();
      levels.push(generateLevel(s));
    }
    if (job !== this.job) return;
    const sim = new Sim(o, plan, levels);
    // let the packs take up positions so the first shot is already part of a hunt
    for (let t = 0; t < 9; t += 0.04) sim.step(0.04, sim.runners[0].v.level);
    sim.events.length = 0;
    this.levs.retain(new Set(sim.strains.map((s) => s.key)));
    let k = 0;
    for (const s of sim.strains) {
      this.patch({ loading: { label: `Forging ${s.label}`, at: 0.62 + (0.33 * k++) / sim.strains.length } });
      await idle();
      if (job !== this.job) return;
      this.levs.kit(s);
    }
    for (const e of this.envs.values()) e.rt.dispose();
    this.envs.clear();
    this.sim = sim;
    this.last = 0;
    this.fx.shake = 0;
    this.loadView(sim.runners[0].v.level);
    this.patch({ loading: null, paused: false });
    this.rig.shot = null;
    this.rig.opening = true;
    if (this.rig.mode !== "director") this.rig.set("director");
  }
  setPaused(p: boolean) {
    this.patch({ paused: p });
  }
  setSpeed(s: number) {
    this.patch({ speed: s });
  }
  setMode(m: CamMode) {
    if ((m === "follow" || m === "inspect") && !this.hud.sel && !this.hud.bay) {
      const L = this.sim?.leviathans(this.hud.view) ?? [];
      if (!L.length) return;
      const best = [...L].sort((a, b) => this.sim!.drama(b) - this.sim!.drama(a))[0];
      this.hud = { ...this.hud, sel: { type: "lev", id: best.id } };
    }
    if (m === "inspect" && this.hud.sel?.type === "run") m = "follow";
    if (m === "director" && this.hud.bay) return;
    if (m === "follow" || m === "inspect") this.aimOrbit(m);
    this.rig.set(m);
    this.patch({ mode: m });
  }
  private aimOrbit(m: CamMode) {
    const s = this.hud.sel,
      r = this.rig;
    const f = r.anchor(this.sim, this.hud.bay ? { type: "lev", id: BAY } : s, this.levs.rigs, m === "inspect" ? this.hud.inspect.part : null);
    if (f) r.focus.copy(f);
    let h = 0,
      R = 1.5;
    if (this.hud.bay && this.bay) {
      h = Math.atan2(this.bay.actor.dx, this.bay.actor.dz);
      R = this.bay.actor.genome.R;
    } else if (s?.type === "lev") {
      const l = this.sim?.leviathans(this.hud.view).find((q) => q.id === s.id);
      if (l) {
        h = Math.atan2(l.dx, l.dz);
        R = l.R;
      }
    } else if (s) h = this.sim?.runners[s.id]?.v.yaw ?? 0;
    r.oy = h + (m === "inspect" ? 0.6 : s?.type === "run" ? Math.PI + 0.4 : 0.9);
    r.op = m === "inspect" ? 0.16 : 0.3;
    r.dist = m === "inspect" ? R * 4.6 : s?.type === "run" ? 12 : R * 11;
    r.part = this.hud.inspect.part;
  }
  setPart(p: Part) {
    this.hud = { ...this.hud, inspect: { ...this.hud.inspect, part: p } };
    this.setMode("inspect");
  }
  setInspect(p: Partial<InspectState>) {
    this.patch({ inspect: { ...this.hud.inspect, ...p } });
  }
  toggle(k: keyof Toggles) {
    this.patch({ toggles: { ...this.hud.toggles, [k]: !this.hud.toggles[k] } });
  }
  select(s: Subject | null, mode?: CamMode) {
    if (!s) return this.patch({ sel: null });
    const sim = this.sim;
    if (!sim) return;
    if (s.type === "run" && sim.runners[s.id].v.level < 0) return;
    const lv = s.type === "run" ? sim.runners[s.id].v.level : sim.packs.findIndex((p) => p.members.some((m) => m.id === s.id));
    if (lv >= 0 && lv !== this.hud.view) this.loadView(lv);
    this.hud = { ...this.hud, sel: s };
    this.setMode(mode ?? "follow");
  }
  /** Cut to another live level through a short dip to black. */
  setView(id: number) {
    if (id === this.hud.view || !this.sim) return;
    this.pendingView = id;
    this.fadeTo = 0;
  }
  viewLevel(id: number) {
    if (!this.sim || id === this.hud.view) return;
    this.loadView(id);
    const s = this.hud.sel;
    const here = s && (s.type === "run" ? this.sim.runners[s.id].v.level === id : this.sim.leviathans(id).some((l) => l.id === s.id));
    if (!here) {
      this.hud = { ...this.hud, sel: null };
      if (this.rig.mode !== "director") {
        const e = this.sim.levels[id].entrances[0];
        this.rig.pos.set(e.x + 30, e.y + 26, e.z + 30);
        this.rig.cam.position.copy(this.rig.pos);
        this.rig.cam.lookAt(e.x, e.y, e.z);
        this.rig.release();
      }
    }
    this.patch({});
  }

  private loadView(id: number) {
    // whoever asked last wins: drop any cut the director still had queued
    this.pendingView = -1;
    this.fadeTo = 1;
    const sim = this.sim!,
      L = sim.levels[id];
    let e = this.envs.get(id);
    if (!e) {
      const look = skyLook(L.biome, L.spec.mood, L.spec.key);
      this.sky.apply(look);
      e = { look, rt: this.sky.bake(this.renderer) };
      this.envs.set(id, e);
    }
    this.look = e.look;
    this.sky.apply(e.look);
    this.applyLight(e.look, e.rt.texture);
    G.uDust.value.set(L.biome.dust);
    G.uFogBase.value = L.water > -900 ? L.water : 0;
    this.terrain.load(L);
    this.liquid.load(L);
    this.props.load(L, e.look.dark);
    this.gates.load(L);
    this.cars.dark = e.look.dark;
    this.fx.load(L, e.look);
    this.deform.clear();
    this.levs.clearRigs();
    this.levs.lamps.haze = 0.24 + 0.62 * e.look.dark + (L.spec.mood === "storm" ? 0.16 : 0);
    this.echoes = [];
    this.world.visible = true;
    this.rig.shot = null;
    this.hud = { ...this.hud, view: id };
    this.onHud();
  }
  private applyLight(l: SkyLook, env: THREE.Texture) {
    this.scene.environment = env;
    this.scene.environmentIntensity = l.env;
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.power;
    this.fill.color.copy(l.horizon);
    this.fill.groundColor.copy(l.ground);
    this.fill.intensity = 0.32;
    const u = this.post.final.uniforms;
    u.uExp.value = l.exposure;
  }

  // ------------------------------------------------------------------ specimen bay
  private buildBay() {
    const g = this.bayGroup;
    g.visible = false;
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(190, 80).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uFogCol: G.uFogCol },
        vertexShader: `varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 uFogCol; varying vec3 w; void main(){ float d = length(w.xz); vec2 g = abs(fract(w.xz / 5.) - .5), f = abs(fract(w.xz) - .5); float a = fwidth(w.x) * 1.5;
          float l = smoothstep(.5 - a * .2 - .006, .5, max(g.x, g.y)) * .5 + smoothstep(.5 - a - .008, .5, max(f.x, f.y)) * .12 * smoothstep(60., 10., d); vec3 c = mix(vec3(.055, .06, .066), vec3(.2, .22, .23), l); gl_FragColor = vec4(mix(c, uFogCol, smoothstep(18., 120., d)), 1.); }`,
      }),
    );
    m.position.y = -0.02;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.55 }));
    sh.receiveShadow = true;
    g.add(m, sh);
  }
  openBay(id: SpeciesId | null, seed = "bay") {
    if (!id) {
      if (!this.bay) return;
      const env = this.sim ? this.envs.get(this.hud.view) : null;
      this.bay.env.dispose();
      this.bay = null;
      this.bayGroup.visible = false;
      this.levs.clearRigs();
      this.levs.explode = 0;
      if (this.sim && env) {
        this.world.visible = true;
        this.look = env.look;
        this.sky.apply(env.look);
        this.applyLight(env.look, env.rt.texture);
        this.levs.lamps.haze = 0.24 + 0.62 * env.look.dark;
        const L = this.sim.levels[this.hud.view];
        G.uDust.value.set(L.biome.dust);
        this.terrain.load(L);
        this.fx.load(L, env.look);
      }
      this.hud = { ...this.hud, bay: null, inspect: { part: "maw", explode: 0, jaw: null } };
      this.rig.set("director");
      this.patch({ mode: "director" });
      return;
    }
    const r = new Rng(`bay/${id}/${seed}`);
    const strain = this.sim?.strains.find((s) => s.species === id) ?? makeStrain(id, r.fork("s"));
    const g: Genome = makeGenome(strain, DIFFICULTIES.apex, r.fork("g"), new Set());
    const off = segmentOffsets(g),
      tr = new Trail(off.length + 8),
      R = g.R,
      ride = SPECIES[id].ride * R;
    // a resting coil with the neck reared out of it
    const pts: number[][] = [];
    const n = Math.ceil((off.length + 8) / 0.4);
    let a = 0,
      rad = R * (SPECIES[id].bend + 0.25); // the tightest turn it ever makes
    for (let i = 0; i < n; i++) {
      const lift = Math.max(0, 1 - i / (R * 22));
      pts.push([Math.cos(a) * rad, ride + R * 2.1 * lift * lift, Math.sin(a) * rad]);
      a += 0.4 / rad;
      rad += (0.4 / rad / (Math.PI * 2)) * R * 2.75;
    }
    for (let i = n - 1; i >= 0; i--) tr.push(pts[i][0], pts[i][1], pts[i][2], 0, 1, 0);
    const d = new THREE.Vector3(pts[0][0] - pts[4][0], 0, pts[0][2] - pts[4][2]).normalize();
    const actor: BayActor = { id: BAY, genome: g, trail: tr, dx: d.x, dy: 0, dz: d.z, travel: 0, gape: 0, clench: 0, spin: 0, threat: 0.3, gazeYaw: 0, gazePitch: 0, reach: 0, raise: 0.55, flare: 0.1, heat: 0.2, twist: 0, cloak: 0, tuck: 0, lights: 0.8, bulges: [], charge: 0 };
    const look = skyLook(BIOMES.city, "storm", "bay");
    look.zenith.set(0x54606a);
    look.horizon.set(0xb9c0c2);
    look.fog.set(0x23282c);
    look.fogSun.set(0x3a4045);
    look.sun.set(0xfff1dd);
    look.sunDir.set(d.x * 0.7 + d.z * 0.65, 0.85, d.z * 0.7 - d.x * 0.65).normalize();
    look.power = 4.4;
    look.fogDensity = 0.0032;
    look.clouds = 0.55;
    look.exposure = 1.12;
    look.env = 0.95;
    this.sky.apply(look);
    const env = this.sky.bake(this.renderer);
    this.bay?.env.dispose();
    this.bay = { actor, strain, look, env, t: 0 };
    this.applyLight(look, env.texture);
    G.uHeight.value = this.flat;
    G.uFogBase.value = 0;
    G.uDust.value.set(0x8f8a80);
    this.levs.lamps.haze = 0.3;
    this.world.visible = false;
    this.bayGroup.visible = true;
    this.fx.parts.clear();
    this.fx.parts.u.uSunCol.value.copy(look.sun).multiplyScalar(look.power * 0.3);
    this.fx.parts.u.uAmb.value.setScalar(0.5);
    this.fx.parts.u.uWater.value = -999;
    this.levs.clearRigs();
    this.levs.kit(strain);
    this.levs.update([actor], 0.016, this.rig.cam, FLAT, Infinity);
    this.hud = { ...this.hud, bay: id, sel: null, inspect: { part: "maw", explode: 0, jaw: null } };
    this.aimOrbit("inspect");
    this.rig.set("inspect");
    this.patch({ mode: "inspect" });
  }
  bayGenome() {
    return this.bay?.actor.genome ?? null;
  }

  // ------------------------------------------------------------------ frame
  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    this.base = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round(w * this.base), Math.round(h * this.base), false);
    this.rig.cam.aspect = w / h;
    this.rig.cam.updateProjectionMatrix();
    this.applyScale();
  };
  private applyScale() {
    const s = this.hud.scale;
    this.post.resize(this.renderer.domElement.width * s, this.renderer.domElement.height * s, s > 0.72 ? 4 : 2);
  }
  /** Trades resolution, detail distance and particle budget for a steady frame time. */
  private govern(dt: number) {
    this.ms = damp(this.ms, dt * 1000, 2.2, Math.min(dt, 0.1));
    this.govT += dt;
    if (this.govT < 1.4 || this.stepOverride) return;
    this.govT = 0;
    const s = this.hud.scale;
    let t = s;
    if (this.ms > 21.5) t = Math.max(0.5, s - (this.ms > 34 ? 0.16 : 0.08));
    else if (this.ms < 14.5 && s < 1) t = Math.min(1, s + 0.06);
    if (t !== s) {
      this.hud = { ...this.hud, scale: t };
      this.applyScale();
    }
    this.levs.lodScale = this.terrain.lodScale = 0.62 + 0.38 * sat((t - 0.5) / 0.4);
    this.fx.budget = 0.5 + 0.5 * sat((t - 0.5) / 0.35);
  }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.visible) return;
    if (!this.last) this.last = now;
    let dt = clamp((now - this.last) / 1000, 0, 0.12);
    this.last = now;
    if (this.stepOverride) dt = this.stepOverride;
    this.govern(dt);
    this.tick(dt);
  };
  tick(dt: number) {
    const h = this.hud,
      sim = this.sim;
    const simDt = h.paused || h.loading ? 0 : dt * h.speed;
    this.fade = damp(this.fade, this.fadeTo, 11, dt);
    if (this.pendingView >= 0 && this.fade < 0.06) {
      const v = this.pendingView;
      this.pendingView = -1;
      if (sim) this.loadView(v);
      this.fadeTo = 1;
    }
    G.uTime.value += h.bay ? dt : simDt;
    if (h.bay && this.bay) this.bayTick(dt);
    else if (sim) this.worldTick(dt, simDt, sim);
    const cam = this.rig.cam;
    this.focusSun(cam);
    const f = this.post.final.uniforms;
    f.uTime.value = G.uTime.value + now01();
    f.uExp.value = (this.look && !h.bay ? this.look.exposure : (this.bay?.look.exposure ?? 1)) * this.fade * (h.loading ? 0.5 : 1);
    // on struggling GPUs the shadow map refreshes every other frame
    const sm = this.renderer.shadowMap;
    sm.autoUpdate = false;
    sm.needsUpdate = this.count++ % (h.scale < 0.8 ? 2 : 1) === 0;
    this.renderer.info.reset();
    this.post.render(this.renderer, this.scene, cam);
    this.hudT += dt;
    if (this.hudT > 0.14) {
      this.hudT = 0;
      this.patch({ tick: h.tick + 1, fps: Math.round(1000 / Math.max(1, this.ms)) });
    }
  }
  private worldTick(dt: number, simDt: number, sim: Sim) {
    const h = this.hud,
      view = h.view,
      L = sim.levels[view];
    let left = simDt,
      guard = 0;
    while (left > 1e-5 && guard++ < 10) {
      const d = Math.min(left, 0.034);
      left -= d;
      sim.step(d, view);
    }
    for (const e of sim.events) {
      this.fx.handle(e);
      if (e.k === "echo") this.echoes.push({ x: e.x, z: e.z, r: 0, max: e.r });
    }
    sim.events.length = 0;
    const list = sim.leviathans(view),
      cam = this.rig.cam;
    // a followed driver takes the camera along through portals
    if (h.sel?.type === "run" && this.rig.mode === "follow") {
      const v = sim.runners[h.sel.id].v;
      if (v.finished < 0 && v.level !== view && this.pendingView < 0) this.setView(v.level);
    }
    const seld = h.sel?.type === "lev" ? list.find((l) => l.id === h.sel!.id) : undefined;
    // hand-operated jaws during inspection, restored right after posing
    const jaw = h.inspect.jaw;
    const keep = seld ? [seld.gape, seld.raise] : null;
    if (seld && jaw !== null && this.rig.mode === "inspect") seld.gape = jaw;
    this.levs.explode = this.rig.mode === "inspect" ? h.inspect.explode * 0.75 : 0;
    // buried subject: open a window in the ground instead of staring at dirt
    const close = this.rig.mode === "inspect" && !!seld,
      F = this.rig.focus,
      cut = G.uCut.value;
    const buried = close && F.y < L.coverAt(clamp(F.x, -239, 239), clamp(F.z, -239, 239)) + seld!.R * 0.6;
    this.rig.dig = buried;
    cut.set(F.x, F.y, F.z, damp(cut.w, buried ? Math.max(seld!.R * 4.2, this.rig.dist * 0.75) : 0, 7, dt));
    if (cut.w < 0.1) cut.w = 0;
    this.lamp.position.copy(cam.position);
    this.lamp.intensity = damp(this.lamp.intensity, close ? 18 + 46 * (this.look?.dark ?? 0) + (buried ? 40 : 0) : 0, 6, dt);
    if (seld?.under && this.rig.mode === "follow") this.levs.rigs.get(seld.id)?.sonar.fill(0.7);
    this.rig.update(dt, simDt, sim, L, h.sel, this.levs.rigs, this.fx.shake * (h.paused ? 0 : 1));
    this.sweepSonar(sim, view, simDt);
    this.levs.update(list, simDt, cam, L, close ? seld!.id : -1);
    if (seld && keep) [seld.gape, seld.raise] = keep;
    if (simDt > 0) {
      this.fx.bodies(list, this.levs.rigs, simDt, cam.position);
      this.fx.elements(list, this.levs.rigs, simDt);
      this.fx.vehicles(sim.vehicles(view), simDt);
      this.fx.ambient(simDt, cam.position);
      this.fx.update(simDt);
    }
    this.deform.flush(this.renderer, simDt);
    this.terrain.uniforms.uBeliefOn.value = h.toggles.belief ? 1 : 0;
    this.terrain.update(cam);
    this.props.update();
    this.gates.update(L);
    this.cars.update(sim.vehicles(view), L);
    this.overlay.update(L, sim.packs[view], sim.runners, { lev: h.sel?.type === "lev" ? h.sel.id : -1, run: h.sel?.type === "run" ? h.sel.id : -1 }, h.toggles);
    this.tags(sim, view);
  }
  /** Light up exactly the body segments each expanding sonar front has just crossed. */
  private sweepSonar(sim: Sim, view: number, dt: number) {
    const u = G.uPulse.value;
    let k = 0;
    for (const p of sim.pulses[view]) {
      const f = 1 - p.r / p.max;
      if (k < MAX_PULSE) u[k++].set(p.x, p.z, p.r, 0.25 + 0.75 * f);
      for (const r of this.levs.rigs.values()) {
        const n = r.src.genome.segs;
        for (let i = 0; i <= n; i++) {
          const d = Math.hypot(r.pts[i * 6] - p.x, r.pts[i * 6 + 2] - p.z);
          if (d < p.r + 1 && d > p.r - 58 * dt * 1.5 - 3) r.sonar[i] = Math.max(r.sonar[i], 0.35 + 0.65 * f);
        }
      }
    }
    for (const e of this.echoes) {
      e.r += 52 * dt;
      if (k < MAX_PULSE) u[k++].set(e.x, e.z, e.r, -(1 - e.r / e.max));
    }
    this.echoes = this.echoes.filter((e) => e.r < e.max);
    for (; k < MAX_PULSE; k++) u[k].set(0, 0, 0, 0);
    if (this.hud.toggles.xray) for (const r of this.levs.rigs.values()) r.sonar.fill(0.8);
  }
  private bayTick(dt: number) {
    const b = this.bay!,
      a = b.actor,
      h = this.hud;
    b.t += dt;
    G.uCut.value.w = 0;
    this.lamp.intensity = 0;
    this.rig.dig = false;
    const jaw = h.inspect.jaw;
    if (jaw !== null) a.gape = damp(a.gape, jaw, 9, dt);
    else {
      // idle demonstration: open, hold, strike shut
      const t = b.t % 6.5;
      const want = t < 1.2 ? 0.05 : t < 4.6 ? 1 : 0;
      if (t > 4.6 && t - dt <= 4.6) a.clench = 1;
      a.gape = damp(a.gape, want, want ? 3 : 22, dt);
      a.reach = damp(a.reach, t > 3.9 && t < 4.7 ? 1 : 0, 9, dt);
    }
    a.clench = Math.max(0, a.clench - dt * 2);
    a.spin += dt * (1 + 7 * a.gape);
    a.flare = damp(a.flare, 0.12 + 0.75 * a.gape, 3, dt);
    a.heat = damp(a.heat, 0.15 + 0.6 * a.gape, 3, dt);
    a.gazeYaw = 0.18 * Math.sin(b.t * 0.5);
    a.gazePitch = -0.04 + 0.05 * Math.sin(b.t * 0.7);
    for (let i = 0; i < a.bulges.length; i++) a.bulges[i] += dt * 11;
    if (a.bulges[0] > a.genome.segs + 4) a.bulges.shift();
    this.demo(b.actor, dt);
    this.levs.explode = h.inspect.explode * 0.75;
    this.rig.update(dt, dt, null, null, { type: "lev", id: BAY }, this.levs.rigs, 0);
    this.levs.update([a], dt, this.rig.cam, FLAT, Infinity);
    this.labels.clear();
  }
  /** On the turntable, the fire breather and the vacuum show what they do. */
  private demo(a: BayActor, dt: number) {
    const sign = SPECIES[a.genome.strain.species].signature,
      rig = this.levs.rigs.get(a.id),
      m = rig?.head.muzzle;
    const on = sign && a.gape > 0.86 && this.hud.inspect.explode < 0.05;
    a.charge = sign === "fire" ? damp(a.charge, a.gape > 0.3 ? 1 : 0, 2.6, dt) : 0;
    if (on && rig && m) {
      const p = rig.bonePoint(m.bone, m.p, V),
        x = p.x,
        y = p.y,
        z = p.z,
        f = rig.forward(m.bone, W);
      if (sign === "fire") this.fx.flame(x, y, z, f.x, f.y - 0.05, f.z, 26, 0.8, dt);
      else
        for (let i = 150 * dt + Math.random(); i > 1; i--) {
          const s = 5 + Math.random() * 16,
            q = (Math.random() - 0.5) * s * 0.9;
          const from = [x + f.x * s + f.z * q, Math.max(0.3, y + f.y * s + (Math.random() - 0.5) * s * 0.7), z + f.z * s - f.x * q] as const;
          this.fx.parts.add(P.INFLOW, ...from, x, y, z, 0.4 + s * 0.035, 0.09, 0.04, 1.1, 1.12, 1.15, 0.9);
          if (i % 3 < 1) this.fx.parts.add(P.DRAWN, ...from, x, y, z, 0.5 + s * 0.04, 1.3, 0.4, 0.3, 0.29, 0.27, 0.36);
        }
    }
    this.fx.parts.flush();
  }
  private focusSun(cam: THREE.PerspectiveCamera) {
    const s = this.sun,
      look = this.hud.bay && this.bay ? this.bay.look : this.look;
    if (!look) return;
    const f = V.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const c = W;
    if (this.hud.bay) c.set(0, 0, 0);
    else if (this.rig.mode === "fly") c.copy(cam.position).addScaledVector(f, clamp(26 + cam.position.y * 0.3, 26, 60));
    else c.copy(this.rig.focus).lerp(cam.position, 0.18);
    // snap to shadow texels so edges do not crawl
    const d = look.sunDir,
      right = X.crossVectors(UP, d).normalize(),
      up = Y.crossVectors(d, right),
      px = 132 / 2048;
    const a = Math.round(c.dot(right) / px) * px,
      b = Math.round(c.dot(up) / px) * px,
      e = c.dot(d);
    c.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(d, e);
    s.position.copy(c).addScaledVector(d, 210);
    s.target.position.copy(c);
    s.target.updateMatrixWorld();
  }
  private tags(sim: Sim, view: number) {
    const T = this.labels,
      cam = this.rig.cam,
      h = this.hud,
      L = sim.levels[view];
    T.begin(cam, this.canvas.clientWidth, this.canvas.clientHeight);
    for (const m of sim.markers) if (m.level === view) T.put("m" + m.id, m.x, m.y + 1.5, m.z, "ping " + m.kind, m.text, m.by, "#" + m.color.toString(16).padStart(6, "0"), 1 - sat((sim.time - m.t - 5) / 2));
    if (h.toggles.labels) {
      for (const p of L.portals) {
        const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
        if (d < 190) T.put("p" + p.id, p.x, p.y + 10.6, p.z, "gate", p.to < 0 ? "Finish" : sim.levels[p.to].spec.name, p.cost ? `${p.cost} cell${p.cost > 1 ? "s" : ""}` : "open", "#" + p.color.toString(16).padStart(6, "0"), 1);
      }
      const hunted = new Set<number>();
      for (const l of sim.leviathans(view)) if (l.lock) hunted.add(l.lock.id);
      for (const v of sim.vehicles(view)) {
        if (!v.alive || v.finished >= 0) continue;
        const d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z);
        const mine = h.sel?.type === "run" && h.sel.id === v.id,
          prey = hunted.has(v.id);
        if (d < (mine || prey ? 170 : 62)) T.put("v" + v.id, v.x, v.y + 2.9, v.z, prey ? "car prey" : "car", v.name, mine || (h.toggles.mind && d < 90) ? sim.runners[v.id].label : "", "#" + v.color.toString(16).padStart(6, "0"), 1);
      }
      for (const l of sim.leviathans(view)) {
        const on = h.toggles.mind || h.toggles.sight || (h.sel?.type === "lev" && h.sel.id === l.id);
        if (!on || this.rig.mode === "inspect") continue;
        T.put("l" + l.id, l.x, Math.max(l.eyeY(), L.coverAt(l.x, l.z)) + l.R * 1.9, l.z, "lev", l.genome.name, l.describe(), l.threat > 0.6 ? "#ff5a3c" : "#f0c878", 1);
      }
    }
    T.end();
  }
  /** Click selects the nearest creature or driver on screen. */
  private pick(cx: number, cy: number) {
    const sim = this.sim;
    if (!sim || this.hud.bay || this.hud.loading) return;
    const b = this.canvas.getBoundingClientRect(),
      cam = this.rig.cam;
    let best: Subject | null = null,
      bd = 34;
    const test = (x: number, y: number, z: number, s: Subject, w: number) => {
      V.set(x, y, z);
      const depth = V.distanceTo(cam.position);
      V.project(cam);
      if (V.z > 1) return;
      const d = Math.hypot((V.x * 0.5 + 0.5) * b.width + b.left - cx, (-V.y * 0.5 + 0.5) * b.height + b.top - cy) - (w / depth) * b.height * 0.8;
      if (d < bd) {
        bd = d;
        best = s;
      }
    };
    for (const v of sim.vehicles(this.hud.view)) if (v.alive) test(v.x, v.y + 1, v.z, { type: "run", id: v.id }, 2.4);
    for (const l of sim.leviathans(this.hud.view)) {
      const r = this.levs.rigs.get(l.id);
      if (!r) continue;
      for (let i = 0; i <= l.genome.segs; i += 2) if (!r.under[i]) test(r.pts[i * 6], r.pts[i * 6 + 1], r.pts[i * 6 + 2], { type: "lev", id: l.id }, l.R);
    }
    if (best) this.select(best, (best as Subject).type === "lev" && this.hud.paused ? "inspect" : "follow");
  }
  stats() {
    const i = this.renderer.info.render;
    return { calls: i.calls, tris: i.triangles, drawn: this.levs.drawn, ai: this.sim?.aiMs ?? 0 };
  }
}
const BAY = -77;
const FLAT = { heightAt: () => 0, water: -999 };
const V = new THREE.Vector3(),
  W = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
const now01 = () => (performance.now() % 1000) / 1000;
