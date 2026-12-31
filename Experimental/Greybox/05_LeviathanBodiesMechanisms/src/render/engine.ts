import * as T from 'three';
import { World } from '../sim/world';
import { TACTIC_LABEL, LEARNED, type DiffId, type Tactic } from '../sim/brain';
import { ABILITIES, SPECIES, SPECIES_IDS, liveryCount, specimen, type SpeciesId } from '../sim/species';
import { MODS, TYRES, type ModId, type TyreId } from '../sim/biomes';
import { PLAY, type Level } from '../sim/level';
import type { Leviathan } from '../sim/leviathan';
import type { Racer } from '../sim/racer';
import { clamp, lerp, smooth } from '../sim/rng';
import { LevRenderer, LevView, Specimen } from './leviathanView';
import { ROW, rigUniforms } from './rig';
import { crackTexture, detailTexture, noiseTexture, puffTexture } from './textures';
import { Sky, lookOf, type Look } from './sky';
import { Deform, Terrain, groundUniforms } from './terrain';
import { Props } from './props';
import { Garage, PORTAL_HUE, PORTAL_Y } from './vehicles';
import { Fx } from './fx';
import { Post } from './post';

export type CamMode = 'director' | 'follow' | 'free' | 'hangar';
export type Sel = { kind: 'lev' | 'racer'; id: number } | null;
interface Stage { terrain: Terrain; props: Props; look: Look; group: T.Group; work: Generator<void> | null }

export interface Toggles { senses: boolean; tracker: boolean; labels: boolean; hearing: boolean }

export class Engine {
  world!: World;
  view = 0;
  mode: CamMode = 'director';
  paused = false;
  speed = 1;
  sel: Sel = null;
  toggles: Toggles = { senses: false, tracker: false, labels: true, hearing: true };
  hangar = { species: 'hexjaw' as SpeciesId, livery: 0, gape: 0.6, auto: true, alert: 0.55 };
  stats = { fps: 60, ms: 0, sim: 0, tris: 0, calls: 0, scale: 0.85, gapO: 99, gapS: 99, worst: 99 };
  cam = new T.PerspectiveCamera(52, 1, 0.25, 1600);
  seedText = '';
  onChange: () => void = () => {};

  private r: T.WebGLRenderer;
  private scene = new T.Scene();
  private studio = new T.Scene();
  private post = new Post();
  private sky: Sky;
  private deform: Deform;
  private levs = new LevRenderer();
  private garage: Garage;
  private fx: Fx;
  private stages = new Map<number, Stage>();
  private views: LevView[] = [];
  private lamps: T.SpotLight[] = [];
  private heat: T.DataTexture;
  private spec: { view: LevView; src: Specimen; key: string } | null = null;
  private studioEnv: T.Texture | null = null;
  private t = 0;
  private wall = 0;
  private last = 0;
  private raf = 0;
  private keys = new Set<string>();
  private frustum = new T.Frustum();
  private pv = new T.Matrix4();

  // Camera state.
  private eye = new T.Vector3(0, 60, 120);
  private look = new T.Vector3();
  private vel = new T.Vector3();
  private yaw = 0;
  private pitch = 0;
  private orbit = { yaw: 0.8, pitch: 0.28, dist: 26, want: 26 };
  private shot = { t: 99, dur: 0, kind: 'wide', a: 0, d: 40, h: 12, lev: -1, racer: -1, gone: 0, block: 0 };
  private lastSwitch = 0;
  private drag: { x: number; y: number; moved: number } | null = null;
  private off: (() => void)[] = [];
  private pool: HTMLDivElement[] = [];
  private maxScale = 1;
  private slow = 0;

  constructor(private canvas: HTMLCanvasElement, private labels: HTMLElement) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.toneMapping = T.NoToneMapping;
    r.info.autoReset = false;
    const noise = noiseTexture();
    rigUniforms.uDetail.value = detailTexture();
    groundUniforms.uNoise.value = noise;
    this.deform = new Deform(crackTexture());
    groundUniforms.uDeform.value = this.deform.rt.texture;
    this.heat = new T.DataTexture(new Uint8Array(22 * 22), 22, 22, T.RedFormat);
    this.heat.magFilter = this.heat.minFilter = T.LinearFilter;
    groundUniforms.uHeat.value = this.heat;
    this.sky = new Sky(r, noise);
    this.fx = new Fx(puffTexture(), this.deform);
    this.garage = new Garage();
    this.scene.add(this.sky.mesh, this.sky.sun, this.sky.sun.target, this.sky.hemi, this.levs.group, this.garage.group, this.fx.solids);
    this.fx.scene.add(this.levs.xray);
    for (let i = 0; i < 2; i++) {
      const l = new T.SpotLight(0xffe0b0, 0, 90, 0.42, 0.7, 1.1);
      this.scene.add(l, l.target);
      this.lamps.push(l);
    }
    this.buildStudio();
    this.bind();
    this.resize();
  }

  // ───────────────────────── runs and levels

  newRun(seed: string, diff: DiffId, perLevel = 20) {
    for (const s of this.stages.values()) {
      this.scene.remove(s.group);
      s.terrain.dispose();
      s.props.dispose();
    }
    this.stages.clear();
    // Species meshes are cached for good, so this cost is only ever paid behind the loading screen.
    for (const id of SPECIES_IDS) this.levs.prepare(id);
    this.seedText = seed;
    this.world = new World(seed, diff, perLevel);
    this.world.opts.hearing = this.toggles.hearing;
    this.stats.worst = 99;
    this.sel = null;
    if (this.mode !== 'hangar') this.mode = 'director';
    this.lastSwitch = this.wall;
    this.shot.t = 99;
    // Open on a start level, a few seconds in so something is already moving.
    const first = this.world.layers[0][0];
    for (let k = 0; k < 120; k++) this.world.step(1 / 30, first);
    this.show(first);
    this.onChange();
  }

  /** Start a level's scene. The heavy part runs in `work`, a slice at a time. */
  private begin(i: number): Stage {
    let s = this.stages.get(i);
    if (s) return s;
    const lv = this.world.levels[i], look = lookOf(lv), terrain = new Terrain(lv), props = new Props(lv, look.dark), group = new T.Group();
    group.add(terrain.group, props.group);
    group.visible = false;
    this.scene.add(group);
    s = { terrain, props, look, group, work: (function* () { yield* terrain.build(); yield* props.build(); })() };
    this.stages.set(i, s);
    return s;
  }
  private stage(i: number): Stage {
    const s = this.begin(i);
    if (s.work) for (const _ of s.work) void _;
    s.work = null;
    return s;
  }

  show(i: number) {
    const w = this.world, lv = w.levels[i], s = this.stage(i);
    this.view = i;
    this.stages.forEach((q, k) => (q.group.visible = k === i));
    this.views = lv.levs.map((L, k) => (this.levs.prepare(L.genome.species), new LevView(L, k)));
    lv.events.length = 0;
    s.props.resync();
    this.deform.clear(this.r);
    this.sky.apply(this.scene, s.look);
    this.fx.setLevel(lv, s.look);
    this.garage.open(lv, w.levels);
    rigUniforms.uDust.value.set(lv.biome.dust);
    rigUniforms.uDustAmt.value = lv.biome.id === 'coast' || lv.biome.id === 'swamp' ? 0.4 : 0.72;
    const u = this.post.u;
    u.uSun.value.copy(s.look.dir);
    u.uSunC.value.copy(s.look.sun).multiplyScalar(s.look.sunI);
    u.uFogD.value = s.look.fogD * 1.4;
    u.uExp.value = s.look.exposure;
    if (this.mode === 'free') {
      // Arrive looking across the level rather than at whatever was here before.
      const e = lv.entrances[0];
      this.eye.set(e.x - Math.sin(e.yaw) * 18, lv.height(e.x, e.z) + 16, e.z - Math.cos(e.yaw) * 18);
      this.yaw = e.yaw + Math.PI;
      this.pitch = -0.2;
    }
    this.shot.t = 99;
    this.onChange();
  }

  /** Prepare the other levels a few milliseconds per frame, busiest levels first. */
  private warm() {
    const t0 = performance.now(), w = this.world;
    while (performance.now() - t0 < 2.5) {
      const l = [...w.levels].sort((a, b) => Number(w.live(b.idx)) - Number(w.live(a.idx)) || a.idx - b.idx).find((v) => !this.stages.has(v.idx) || this.stages.get(v.idx)!.work);
      if (!l) return;
      const s = this.begin(l.idx);
      if (s.work?.next().done) s.work = null;
    }
  }

  // ───────────────────────── hangar

  private buildStudio() {
    const s = this.studio;
    s.background = new T.Color(0x14120f);
    s.fog = new T.Fog(0x14120f, 42, 120);
    const env = new T.Scene(), box = (x: number, y: number, z: number, w: number, h: number, c: T.Color) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    env.background = new T.Color(0x1b1917);
    box(14, 16, 8, 18, 12, new T.Color(8, 6.6, 5));
    box(-18, 8, 6, 9, 18, new T.Color(1.6, 2.2, 3));
    box(-4, 10, -20, 26, 5, new T.Color(4.2, 3.2, 2.2));
    box(0, -12, 0, 60, 60, new T.Color(0.09, 0.075, 0.06));
    const pm = new T.PMREMGenerator(this.r);
    this.studioEnv = pm.fromScene(env, 0.03).texture;
    s.environment = this.studioEnv;
    const key = new T.DirectionalLight(0xffe4c4, 3.2), rim = new T.DirectionalLight(0x9cc4e8, 1.6);
    key.position.set(16, 22, 16);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.05;
    rim.position.set(-20, 12, -14);
    const floor = new T.Mesh(new T.CircleGeometry(140, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x37322c, roughness: 0.55, metalness: 0.2 }));
    floor.receiveShadow = true;
    const grid = new T.PolarGridHelper(60, 24, 20, 96, 0x6b5a45, 0x4a4035);
    (grid.material as T.Material).transparent = true;
    (grid.material as T.Material).opacity = 0.35;
    grid.position.y = 0.02;
    s.add(key, rim, floor, grid);
  }

  private hangarFrame(dt: number) {
    const h = this.hangar, key = h.species + h.livery;
    if (this.spec?.key !== key) {
      const src = new Specimen(specimen(h.species, h.livery), SPECIES[h.species]);
      this.spec = { src, view: new LevView(src, ROW.HANGAR), key };
    }
    const { src, view } = this.spec, t = this.wall;
    if (h.auto) {
      // Idle → sense → threaten → bite, on a loop.
      const p = (t % 9) / 9;
      src.gape = p < 0.3 ? 0.06 : p < 0.5 ? smooth(0.3, 0.42, p) : p < 0.62 ? 1 : p < 0.7 ? 1 - 0.95 * smooth(0.62, 0.65, p) : p < 0.86 ? 0.75 * smooth(0.7, 0.78, p) : 0.75 * (1 - smooth(0.86, 0.96, p)) + 0.06;
      src.draw = SPECIES[h.species].base.includes('vacuum') && p > 0.36 && p < 0.62 ? 1 : 0;
      src.bite = p > 0.62 && p < 0.7 ? 0.9 * (1 - (p - 0.62) / 0.08) : 0;
      src.alert = lerp(src.alert, p > 0.28 && p < 0.8 ? 1 : 0.25, 1 - Math.exp(-dt * 3));
    } else {
      src.gape = lerp(src.gape, h.gape, 1 - Math.exp(-dt * 9));
      src.bite = 0;
      src.alert = lerp(src.alert, h.alert, 1 - Math.exp(-dt * 6));
    }
    src.travel += dt * 5;
    src.lookYaw = 0.18 * Math.sin(t * 0.6);
    view.update(t, dt);
    this.studio.add(this.levs.group);
    const o = this.orbit, c = view.head;
    o.dist = lerp(o.dist, o.want, 1 - Math.exp(-dt * 8));
    this.cam.position.set(c.x + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, Math.max(0.6, c.y + Math.sin(o.pitch) * o.dist), c.z + 1.6 + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist);
    this.cam.lookAt(c.x, c.y, c.z + 1.6);
    this.aim();
    rigUniforms.uDustAmt.value = 0.16;
    this.levs.draw([view], this.cam.position, this.frustum);
    const u = this.post.u;
    u.uFogD.value = 0;
    u.uExp.value = 1.05;
    for (const s of u.uS.value) s.w = 0;
    this.post.render(this.r, this.studio, this.cam, null);
    this.scene.add(this.levs.group);
  }

  setMode(m: CamMode) {
    if (m === this.mode) return;
    if (this.mode === 'hangar') {
      const l = this.stages.get(this.view)!.look, lv = this.world.levels[this.view];
      this.post.u.uFogD.value = l.fogD * 1.4;
      this.post.u.uExp.value = l.exposure;
      rigUniforms.uDustAmt.value = lv.biome.id === 'coast' || lv.biome.id === 'swamp' ? 0.4 : 0.72;
    }
    if (m === 'free') {
      const d = new T.Vector3();
      this.cam.getWorldDirection(d);
      this.eye.copy(this.cam.position);
      this.yaw = Math.atan2(-d.x, -d.z);
      this.pitch = Math.asin(clamp(d.y, -1, 1));
      this.vel.set(0, 0, 0);
    }
    if (m === 'hangar') Object.assign(this.orbit, { yaw: 0.62, pitch: 0.1, dist: 15, want: 15 });
    if (m === 'follow' && this.mode !== 'hangar') {
      const p = this.focus();
      if (p) {
        const d = this.cam.position.clone().sub(p), l = clamp(d.length(), 10, 60);
        Object.assign(this.orbit, { yaw: Math.atan2(d.x, d.z), pitch: clamp(Math.asin(d.y / (d.length() || 1)), 0.08, 1.1), dist: l, want: clamp(l, 14, 34) });
      }
    }
    this.mode = m;
    this.shot.t = 99;
    this.onChange();
  }

  // ───────────────────────── selection

  select(s: Sel, follow = true) {
    this.sel = s;
    if (s) {
      const lvl = s.kind === 'racer' ? this.world.racers[s.id].lvl : this.world.levels.findIndex((l) => l.levs.some((L) => L.id === s.id));
      if (lvl >= 0 && lvl !== this.view) this.show(lvl);
      if (follow) (this.mode = this.mode === 'follow' ? 'free' : this.mode), this.setMode('follow');
    }
    this.onChange();
  }
  /** Freeze and move in on a head: the selected leviathan's, or the nearest one. */
  inspect() {
    const lv = this.world.levels[this.view];
    let L = this.sel?.kind === 'lev' ? lv.levs.find((l) => l.id === this.sel!.id) : undefined;
    if (!L) L = [...lv.levs].sort((a, b) => Number(b.out) - Number(a.out) || this.dist(a) - this.dist(b))[0];
    if (!L) return;
    this.paused = true;
    this.sel = { kind: 'lev', id: L.id };
    this.mode = 'follow';
    Object.assign(this.orbit, { yaw: Math.atan2(L.dx, L.dz) + 0.55, pitch: 0.16, want: L.r * 5.2, dist: Math.min(this.orbit.dist, 60) });
    if (!L.out) this.toggles.tracker = true;
    this.onChange();
  }
  private dist(L: Leviathan) {
    return Math.hypot(L.x - this.cam.position.x, L.z - this.cam.position.z);
  }
  private focus(): T.Vector3 | null {
    const s = this.sel;
    if (!s) return null;
    if (s.kind === 'racer') {
      const r = this.world.racers[s.id];
      return new T.Vector3(r.x, r.y + 1.2, r.z);
    }
    const i = this.world.levels[this.view].levs.findIndex((L) => L.id === s.id);
    return i < 0 ? null : this.views[i].head.clone();
  }
  private pick(px: number, py: number) {
    const b = this.canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2), this.cam);
    let best = 1e9, hit: Sel = null;
    const s = new T.Sphere(), q = new T.Vector3(), lv = this.world.levels[this.view];
    const test = (x: number, y: number, z: number, r: number, v: Sel) => {
      s.center.set(x, y, z);
      s.radius = r;
      if (ray.ray.intersectSphere(s, q)) {
        const d = q.distanceTo(this.cam.position);
        if (d < best) (best = d), (hit = v);
      }
    };
    for (const r of this.world.racers) if (r.lvl === this.view && !r.gone) test(r.x, r.y + 1, r.z, 2.6, { kind: 'racer', id: r.id });
    lv.levs.forEach((L, k) => {
      const v = this.views[k];
      for (let i = 0; i < L.nSeg; i += 2) if (v.pos[i * 3 + 1] > lv.height(v.pos[i * 3], v.pos[i * 3 + 2]) - L.r || this.toggles.tracker) test(v.pos[i * 3], v.pos[i * 3 + 1], v.pos[i * 3 + 2], L.r * 1.2, { kind: 'lev', id: L.id });
    });
    if (hit) this.select(hit);
  }

  // ───────────────────────── input

  private bind() {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener));
    };
    on(window, 'keydown', (e) => {
      const el = e.target as HTMLElement;
      if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      // A button reached by keyboard keeps its normal Space behaviour.
      if (e.code === 'Space' && el.matches?.('button:focus-visible, [role=button]:focus-visible')) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
        if (this.mode !== 'free' && this.mode !== 'hangar') this.setMode('free');
        this.keys.add(e.code);
        return;
      }
      if (e.code.startsWith('Shift')) this.keys.add('Shift');
      if (e.repeat) return;
      if (e.code === 'Space') (e.preventDefault(), el.blur?.(), this.set({ paused: !this.paused }));
      else if (e.code === 'KeyF') this.inspect();
      else if (e.code === 'KeyC') this.setMode('director');
      else if (e.code === 'KeyV') this.toggle('senses');
      else if (e.code === 'KeyX') this.toggle('tracker');
      else if (e.code === 'KeyL') this.toggle('labels');
      else if (e.code === 'KeyH') this.setMode(this.mode === 'hangar' ? 'director' : 'hangar');
    });
    on(window, 'keyup', (e) => (this.keys.delete(e.code), e.code.startsWith('Shift') && this.keys.delete('Shift')));
    on(window, 'blur', () => this.keys.clear());
    on(window, 'resize', () => this.resize());
    on(this.canvas, 'pointerdown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      this.canvas.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    on(this.canvas, 'pointermove', (e) => {
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.moved < 4) return;
      if (this.mode === 'director') this.setMode(this.sel ? 'follow' : 'free');
      if (this.mode === 'free') {
        this.yaw -= dx * 0.0032;
        this.pitch = clamp(this.pitch - dy * 0.0032, -1.5, 1.5);
      } else {
        this.orbit.yaw -= dx * 0.006;
        this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.005, -0.5, 1.5);
      }
    });
    on(this.canvas, 'pointerup', (e) => {
      if (this.drag && this.drag.moved < 4 && this.mode !== 'hangar') this.pick(e.clientX, e.clientY);
      this.drag = null;
    });
    on(this.canvas, 'wheel', (e) => {
      e.preventDefault();
      const k = Math.exp(clamp(e.deltaY, -200, 200) * 0.0011);
      if (this.mode === 'director') this.setMode(this.sel ? 'follow' : 'free');
      if (this.mode === 'free') this.vel.add(this.dir(0, 0, 1).multiplyScalar((k - 1) * 90));
      else this.orbit.want = clamp(this.orbit.want * k, 4, 160);
    }, { passive: false });
    on(this.canvas, 'contextmenu' as keyof WindowEventMap, (e) => e.preventDefault());
  }
  set(p: Partial<Pick<Engine, 'paused' | 'speed'>>) {
    Object.assign(this, p);
    this.onChange();
  }
  toggle(k: keyof Toggles) {
    this.toggles = { ...this.toggles, [k]: !this.toggles[k] };
    this.world.opts.hearing = this.toggles.hearing;
    this.onChange();
  }
  private dir(x: number, y: number, z: number) {
    return new T.Vector3(x, y, z).applyEuler(new T.Euler(this.pitch, this.yaw, 0, 'YXZ'));
  }

  // ───────────────────────── cameras

  private aim() {
    this.cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
  }

  private fly(dt: number) {
    const k = this.keys, s = (k.has('Shift') ? 95 : 30), f = (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0), x = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), y = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
    const want = this.dir(x, 0, f).add(new T.Vector3(0, y, 0));
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(s);
    this.vel.lerp(want, 1 - Math.exp(-dt * 7));
    const from = this.eye.clone();
    this.eye.addScaledVector(this.vel, dt);
    const lv = this.world.levels[this.view];
    this.eye.x = clamp(this.eye.x, -PLAY - 26, PLAY + 26);
    this.eye.z = clamp(this.eye.z, -PLAY - 26, PLAY + 26);
    this.eye.y = clamp(this.eye.y, Math.max(lv.height(this.eye.x, this.eye.z), lv.water) + 0.7, 230);
    // Flying through a portal takes the camera to the level behind it.
    for (const p of lv.portals) {
      if (p.to < 0) continue;
      const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw), a = (from.x - p.x) * nx + (from.z - p.z) * nz, b = (this.eye.x - p.x) * nx + (this.eye.z - p.z) * nz;
      if (a * b >= 0 || Math.hypot(this.eye.x - p.x, this.eye.y - p.y - PORTAL_Y, this.eye.z - p.z) > 4.7) continue;
      const to = this.world.levels[p.to], e = to.entrances[p.entrance % to.entrances.length];
      this.show(p.to);
      this.eye.set(e.x, to.height(e.x, e.z) + 5, e.z);
      this.yaw = e.yaw + Math.PI;
      this.vel.set(0, 0, 0);
      return;
    }
    this.cam.position.copy(this.eye);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private follow(dt: number) {
    const s = this.sel, w = this.world;
    if (s?.kind === 'racer' && w.racers[s.id].lvl !== this.view) this.show(w.racers[s.id].lvl);
    const p = this.focus();
    if (!p) return this.setMode('director');
    const o = this.orbit, q = 1 - Math.exp(-dt * 7), snap = this.look.distanceTo(p) > 60;
    this.look.lerp(p, snap ? 1 : 1 - Math.exp(-dt * 9));
    o.dist = lerp(o.dist, o.want, q);
    const cp = Math.cos(o.pitch);
    this.cam.position.set(this.look.x + Math.sin(o.yaw) * cp * o.dist, this.look.y + Math.sin(o.pitch) * o.dist, this.look.z + Math.cos(o.yaw) * cp * o.dist);
    this.lift(1);
    this.cam.lookAt(this.look);
  }
  private lift(m: number) {
    const lv = this.world.levels[this.view], c = this.cam.position;
    c.y = Math.max(c.y, Math.max(lv.height(c.x, c.z), lv.water) + m);
  }

  /** Finds the most dramatic thing happening and films it. */
  private direct(dt: number) {
    const w = this.world, s = this.shot, lv = () => w.levels[this.view], racers = () => w.at(this.view).filter((r) => r.lvl === this.view && !r.gone);
    const heat = (i: number) => {
      const p = w.packs[i];
      if (!w.live(i)) return -1;
      const n = w.at(i).length;
      return n * 0.1 + p.brains.reduce((a, b) => a + (b.lev.rail?.kind === 'breach' || b.lev.noose || b.lev.draw > 0.3 ? 3 : b.tactic === 'coil' && b.phase > 0 ? 1.6 : b.tactic === 'chase' ? 1.5 : b.lev.out ? 0.5 : 0), 0) * (n ? 1 : 0.2);
    };
    if (!this.paused) s.t += dt;
    const L0 = lv().levs.find((l) => l.id === s.lev), breaking = lv().levs.find((l) => ((l.rail?.kind === 'breach' && l.y > lv().height(l.x, l.z) - 7) || l.noose) && l.id !== s.lev);
    const held = lv().levs.find((l) => l.id === s.lev)?.noose && s.t < 16;
    // Nothing left to film once the subject has gone to ground.
    const lost = L0 && s.kind !== 'wide' && !L0.out && L0.y < lv().height(L0.x, L0.z) - 7;
    s.gone = lost ? s.gone + (this.paused ? 0 : dt) : 0;
    const e = this.eye, l = this.look;
    s.block = lv().los(e.x, e.y, e.z, l.x, l.y + 1, l.z) < 0.25 ? s.block + (this.paused ? 0 : dt) : 0;
    if ((s.t > s.dur && !held) || s.gone > 0.9 || s.block > 0.45 || (breaking && s.t > 2.2 && !held) || (s.racer >= 0 && w.racers[s.racer].gone && s.t > 1.5)) {
      if (this.wall - this.lastSwitch > 15 && !breaking) {
        const best = w.levels.map((_, i) => i).sort((a, b) => heat(b) - heat(a))[0];
        if (best !== this.view && heat(best) > heat(this.view) + 0.8) (this.show(best), (this.lastSwitch = this.wall));
      }
      const levs = [...lv().levs], rs = racers();
      const score = (l: Leviathan) => (l.rail?.kind === 'breach' && l.y > lv().height(l.x, l.z) - 9 ? 5 : l.rail?.kind === 'coil' || (l.hold && l.y > lv().height(l.x, l.z) + 6) ? 3 : 0) + (l.noose ? 6 : 0) + (l.draw > 0.3 ? 4 : 0) + (l.alert > 0.7 && l.out ? 2.4 : 0) + (l.out ? 1 : 0) + Math.random() - (l.id === s.lev ? 1.2 : 0);
      levs.sort((a, b) => score(b) - score(a));
      const L = breaking ?? levs[0], near = L && rs.sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z))[0];
      const big = L && L.out && (L.noose || L.rail?.kind === 'breach' || L.rail?.kind === 'coil' || (L.hold && L.y > lv().height(L.x, L.z) + 4)), close = L && near && Math.hypot(near.x - L.x, near.z - L.z) < 45;
      s.t = s.gone = s.block = 0;
      s.a = Math.random() * 6.28;
      if (L && (L.out || breaking) && score(L) > 1.8) Object.assign(s, big ? { kind: 'big', d: L.noose ? L.noose.r + 26 : 30 + L.r * 3 + Math.random() * 14, h: L.noose ? 27 : 3 + Math.random() * 9, dur: 8 } : close ? { kind: 'chase', d: 15, h: 5, dur: 6 } : { kind: 'head', d: 17 + Math.random() * 10, h: 4 + Math.random() * 4, dur: 6 }, { lev: L.id, racer: close ? near!.id : -1 });
      else if (rs.length) Object.assign(s, { kind: 'car', d: 13 + Math.random() * 6, h: 4 + Math.random() * 3, dur: 6, lev: -1, racer: rs[Math.floor(Math.random() * rs.length)].id });
      else Object.assign(s, { kind: 'wide', d: 110, h: 48, dur: 7, lev: L?.id ?? -1, racer: -1 });
      this.vel.set(0, 0, 0);
      this.scout(L);
      this.frameShot(1e3, L);
      return;
    }
    this.frameShot(dt, L0);
  }
  /** Keep the camera out of trunks, cliffs and walls. */
  private clear(v: T.Vector3) {
    const lv = this.world.levels[this.view];
    for (const i of lv.near(v.x, v.z)) {
      const o = lv.obs[i], tree = o.k === 2, m = (tree ? 3.3 : o.k === 3 ? o.r * 1.05 : o.r) + 1.7, dx = v.x - o.x, dz = v.z - o.z, d = Math.hypot(dx, dz) || 1;
      if (d >= m || v.y > o.y1 + 1.5 || o.k === 4 || (o.k === 3 && lv.bldSolid(o.i) < 0.3) || (tree && lv.trees[o.i].state === 2)) continue;
      v.x = o.x + (dx / d) * m;
      v.z = o.z + (dz / d) * m;
    }
  }
  /** Try a handful of angles and keep the one with the clearest view of the subject. */
  private scout(L?: Leviathan) {
    const s = this.shot, lv = this.world.levels[this.view], r = s.racer >= 0 ? this.world.racers[s.racer] : null, x = L && s.kind !== 'car' ? L.x : (r?.x ?? 0), z = L && s.kind !== 'car' ? L.z : (r?.z ?? 0), y = Math.max(lv.height(x, z), L?.y ?? 0) + 2;
    if (s.kind === 'car' || s.kind === 'chase') return;
    const face = s.kind === 'head' && L ? Math.atan2(L.dx, L.dz) : 0;
    let best = -9;
    for (let k = 0; k < 16; k++) {
      const off = s.kind === 'head' ? (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 1.1) : Math.random() * 6.28, a = face + off, px = x + Math.sin(a) * s.d, pz = z + Math.cos(a) * s.d;
      if (Math.abs(px) > PLAY || Math.abs(pz) > PLAY) continue;
      const py = Math.max(lv.height(px, pz), lv.water) + s.h;
      let q = lv.los(px, py, pz, x, y, z) + 0.15 * Math.random();
      for (const o of lv.levs) for (let i = 0; i < o.nb; i += 3) if (Math.hypot(o.bx[i] - px, o.by[i] - py, o.bz[i] - pz) < o.r + 5) q -= 0.5;
      for (const i of lv.near(px, pz)) if (Math.hypot(lv.obs[i].x - px, lv.obs[i].z - pz) < lv.obs[i].r + 3 && py < lv.obs[i].y1) q -= 0.4;
      if (q > best) (best = q), (s.a = off);
    }
  }
  private frameShot(dt: number, L0?: Leviathan) {
    const s = this.shot, w = this.world, lv = w.levels[this.view], L = lv.levs.find((l) => l.id === s.lev) ?? L0, r = s.racer >= 0 ? w.racers[s.racer] : null;
    const tgt = new T.Vector3(), pos = new T.Vector3(), gy = (x: number, z: number) => Math.max(lv.height(x, z), lv.water);
    if (s.kind === 'car' && r) {
      tgt.set(r.x, r.y + 1.3, r.z);
      const a = r.yaw + Math.PI + 0.5 * Math.sin(s.a) + s.t * 0.08;
      pos.set(r.x + Math.sin(a) * s.d, r.y + s.h, r.z + Math.cos(a) * s.d);
    } else if (s.kind === 'chase' && r && L) {
      // From ahead of the car, looking back into the jaws.
      const dx = r.x - L.x, dz = r.z - L.z, l = Math.hypot(dx, dz) || 1, sd = Math.sin(s.a) > 0 ? 1 : -1;
      tgt.set(lerp(r.x, L.x, 0.45), Math.max(L.y, r.y) + 1, lerp(r.z, L.z, 0.45));
      pos.set(r.x + (dx / l) * s.d - (dz / l) * sd * 9, r.y + s.h, r.z + (dz / l) * s.d + (dx / l) * sd * 9);
    } else if (L) {
      const v = this.views[lv.levs.indexOf(L)];
      tgt.copy(v?.head ?? tgt.set(L.x, L.y, L.z));
      if (s.kind === 'big' || s.kind === 'wide') {
        // Frame the whole arch or coil, not just the head.
        let n = 1;
        for (let i = 0; i < L.nSeg * 0.55; i += 4) if (v && v.pos[i * 3 + 1] > gy(v.pos[i * 3], v.pos[i * 3 + 2]) - 2) (tgt.add(new T.Vector3(v.pos[i * 3], v.pos[i * 3 + 1], v.pos[i * 3 + 2])), n++);
        tgt.divideScalar(n);
      }
      if (L.noose) tgt.set(L.noose.x, gy(L.noose.x, L.noose.z), L.noose.z);
      tgt.y = Math.max(tgt.y, gy(tgt.x, tgt.z) + 1);
      const a = s.kind === 'head' ? Math.atan2(L.dx, L.dz) + s.a : s.a + s.t * 0.05;
      pos.set(tgt.x + Math.sin(a) * s.d, gy(tgt.x, tgt.z) + s.h, tgt.z + Math.cos(a) * s.d);
    }
    pos.x = clamp(pos.x, -PLAY - 10, PLAY + 10);
    pos.z = clamp(pos.z, -PLAY - 10, PLAY + 10);
    this.clear(pos);
    pos.y = Math.max(pos.y, gy(pos.x, pos.z) + 1.8);
    // Rise until the subject is not behind a hill or a wall.
    if (dt > 100) {
      for (let k = 0; k < 9 && lv.los(pos.x, pos.y, pos.z, tgt.x, tgt.y + 1.5, tgt.z) < 0.3; k++) (pos.y += 4.5), (s.h += 4.5);
      this.eye.copy(pos);
      this.look.copy(tgt);
    } else {
      this.eye.lerp(pos, 1 - Math.exp(-dt * 2.1));
      this.look.lerp(tgt, 1 - Math.exp(-dt * 4.5));
      this.clear(this.eye);
      this.eye.y = Math.max(this.eye.y, gy(this.eye.x, this.eye.z) + 1.4);
    }
    this.cam.position.copy(this.eye);
    this.cam.lookAt(this.look);
  }

  // ───────────────────────── frame

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
      this.govern(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  private n = 0;

  frame(dt: number): void {
    const { world: w, r } = this;
    this.wall += dt;
    r.info.reset();
    if (this.mode === 'hangar') {
      this.labels.style.display = 'none';
      this.hangarFrame(Math.min(dt, 0.05));
      this.stats.tris = r.info.render.triangles;
      this.stats.calls = r.info.render.calls;
      return;
    }
    const lv = w.levels[this.view], sdt = this.paused ? 0 : Math.min(dt, 0.066) * this.speed, st = this.stages.get(this.view)!;
    const t0 = performance.now();
    for (let left = sdt; left > 1e-5; ) {
      const s = Math.min(left, 1 / 45);
      w.step(s, this.view);
      left -= s;
    }
    this.stats.sim = lerp(this.stats.sim, performance.now() - t0, 0.05);
    this.t += sdt;
    this.fx.update(sdt, this.t);
    this.fx.handle(lv.events, this.cam.position);
    lv.events.length = 0;

    const wet = (x: number, y: number, z: number) => y < lv.water + 0.4 && lv.water > lv.height(x, z) + 0.4;
    for (const v of this.views) {
      v.reveal = this.toggles.tracker ? 0.32 : 0;
      v.update(this.t, sdt, lv.biome.lava ? undefined : wet);
    }
    if (sdt > 0) {
      this.fx.contacts(this.views, lv.levs, sdt, this.cam.position);
      this.fx.cars(w.at(this.view), this.view, sdt);
    }
    st.props.sync();
    this.garage.update(lv, w.at(this.view), this.t, sdt);
    this.deform.flush(r, sdt);

    if (this.mode === 'free') this.fly(dt);
    else if (this.mode === 'follow') this.follow(dt);
    else this.direct(dt);
    if (this.view !== lv.idx) return this.frame(0);
    if (this.fx.shake > 0.01 && this.mode !== 'free' && !this.paused) {
      const k = this.fx.shake * 0.02;
      this.cam.rotateX(k * Math.sin(this.wall * 47)).rotateZ(k * 0.7 * Math.sin(this.wall * 39 + 2)).rotateY(k * Math.sin(this.wall * 53 + 4));
    }
    this.aim();

    const c = this.cam.position, f = new T.Vector3();
    this.cam.getWorldDirection(f);
    const reach = clamp(f.y < -0.05 ? (c.y - lv.height(c.x, c.z)) / -f.y : 46, 14, 62), half = clamp(reach * 1.7, 44, 105);
    this.sky.follow(c.x + f.x * reach, lv.height(c.x + f.x * reach, c.z + f.z * reach), c.z + f.z * reach, half, this.t);
    this.levs.detail = this.stats.scale > 0.8 ? 1 : 0.8;
    this.levs.draw(this.views, c, this.frustum);
    this.headlamps(lv, st.look);
    this.overlays(lv);
    rigUniforms.uClock.value = this.wall;
    groundUniforms.uTime.value = this.t;
    this.post.u.uT.value = this.wall;
    this.post.render(r, this.scene, this.cam, this.fx);
    this.drawLabels(lv);
    this.stats.tris = r.info.render.triangles;
    this.stats.calls = r.info.render.calls;
    if (++this.n % 30 === 0) {
      const [a, b] = w.integrity(this.view);
      Object.assign(this.stats, { gapO: a, gapS: b, worst: Math.min(this.stats.worst, a, b) });
    }
    this.warm();
  }

  /** Hold the frame rate by trading resolution, never the leviathans' geometry. */
  private govern(dt: number) {
    const s = this.stats;
    s.fps = lerp(s.fps, 1 / Math.max(dt, 1e-3), 0.06);
    s.ms = lerp(s.ms, dt * 1000, 0.06);
    this.slow += dt;
    if (this.slow < 1.2) return;
    this.slow = 0;
    if (this.rest > 0) return void this.rest--;
    const old = s.scale;
    if (s.fps < 46) {
      if (!this.before) this.before = s.fps;
      s.scale = Math.max(0.5, s.scale - 0.1);
      if (s.scale <= 0.5 && s.fps < this.before * 1.12) {
        // Fewer pixels did not help, so the display or processor is the limit. Give the sharpness back.
        s.scale = 0.85;
        this.rest = 25;
        this.before = 0;
      }
    } else if (s.fps > 57) (s.scale = Math.min(this.maxScale, s.scale + 0.05)), (this.before = 0);
    if (Math.abs(old - s.scale) > 0.001) this.resize();
  }
  private before = 0;
  private rest = 0;
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.6);
    this.maxScale = 1;
    const k = dpr * this.stats.scale;
    this.r.setPixelRatio(1);
    this.r.setSize(Math.round(w * k) & ~1, Math.round(h * k) & ~1, false);
    this.post.size(Math.round(w * k), Math.round(h * k), this.stats.scale > 0.7 ? 4 : 0);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  /** Two real spotlights follow the heads that matter most, so searchlights fall on real ground. */
  private headlamps(lv: Level, look: Look) {
    const near = lv.levs.map((L, i) => ({ L, v: this.views[i] })).filter(({ L }) => L.out).sort((a, b) => a.v.head.distanceToSquared(this.cam.position) - b.v.head.distanceToSquared(this.cam.position)), d = new T.Vector3();
    this.lamps.forEach((l, i) => {
      const n = near[i];
      if (!n) return void (l.intensity = 0);
      d.set(0, 0, 1).applyQuaternion(n.v.headQ);
      l.position.copy(n.v.head).addScaledVector(d, n.L.r * 1.4);
      l.target.position.copy(l.position).addScaledVector(d, 20).setY(l.position.y + d.y * 20 - 5);
      l.target.updateMatrixWorld();
      l.color.set(n.L.genome.livery.glow).lerp(new T.Color(0xffffff), 0.45);
      l.intensity = (60 + 420 * look.dark) * (0.35 + 0.65 * n.L.alert);
    });
  }

  private overlays(lv: Level) {
    const w = this.world, g = groundUniforms, pack = w.packs[this.view], on = this.toggles.senses;
    g.uConeOn.value = on ? 1 : 0;
    g.uHeatAmt.value = on ? 1 : 0;
    if (on) {
      const px = this.heat.image.data as unknown as Uint8Array;
      for (let i = 0; i < px.length; i++) px[i] = Math.min(255, Math.sqrt(pack.heat[i]) * 330);
      this.heat.needsUpdate = true;
      g.uCones.value.forEach((c, i) => {
        const b = pack.brains[i], q = g.uConeB.value[i];
        if (!b || !b.above || b.lev.stun > 0) return void (c.w = 0);
        c.set(b.eye.x, b.eye.z, b.eye.yaw, b.sightR);
        const lit = [...b.mem.values()].some((m) => m.sight);
        q.set(b.fov / 2, lit ? 1 : 0, 1, 0);
      });
      // One noise ring, for the car being followed. Twenty at once would be unreadable.
      const rs = this.sel?.kind === 'racer' ? w.at(this.view).filter((r) => r.id === this.sel!.id && !r.gone) : [];
      g.uRings.value.forEach((c, i) => {
        const r = rs[i];
        c.set(r?.x ?? 0, r?.z ?? 0, r ? Math.max(r.noise, r.tremor) : 0, 1);
      });
    }
    const u = this.post.u, live = w.sonars.filter((s) => s.lvl === this.view);
    for (let i = 0; i < 6; i++) {
      const s = live[i];
      u.uS.value[i].set(s?.x ?? 0, s?.y ?? 0, s?.z ?? 0, s ? Math.min(s.t * s.speed, s.range) : 0);
      if (s) u.uSC.value[i].set(...((s.hostile ? [1.5, 0.42, 0.12] : [0.12, 1.1, 0.95]) as [number, number, number]), s.range * 1.02);
    }
    void lv;
  }

  // ───────────────────────── labels

  private drawLabels(lv: Level) {
    const w = this.world, p = new T.Vector3();
    this.labels.style.display = '';
    let n = 0;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const put = (x: number, y: number, z: number, cls: string, html: string, max: number) => {
      p.set(x, y, z);
      const d = p.distanceTo(this.cam.position);
      if (d > max) return;
      p.project(this.cam);
      if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return;
      let el = this.pool[n];
      if (!el) {
        el = document.createElement('div');
        this.labels.append(el);
        this.pool.push(el);
      }
      n++;
      if (el.dataset.h !== html) (el.innerHTML = html), (el.dataset.h = html);
      if (el.className !== cls) el.className = cls;
      el.style.display = '';
      el.style.opacity = String(clamp(1.35 - d / max, 0, 1));
      el.style.transform = `translate(${(((p.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - p.y) / 2) * H).toFixed(1)}px) translate(-50%, -100%)`;
    };
    if (this.toggles.labels) {
      const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
      const hunted = new Set(w.packs[this.view].brains.filter((b) => b.tactic === 'chase' || b.tactic === 'trap').map((b) => b.target));
      for (const r of w.at(this.view)) {
        if (r.lvl !== this.view || r.gone) continue;
        // Only cars that matter right now are named; the rest stay quiet until you get close.
        const mine = this.sel?.kind === 'racer' && this.sel.id === r.id;
        const s = r.caged ? 'trapped' : r.sucked > 0 ? 'pulled in' : r.state === 'hide' ? 'hiding' : r.state === 'winch' ? 'winching' : (r.has('cloak')?.on ?? 0) > 0 ? 'cloaked' : r.goal?.kind === 'flee' ? 'evading' : '';
        put(r.x, r.y + 3.2, r.z, 'tag', `<b style="--c:${hex(r.color)}">${r.name}</b>${s ? `<i>${s}</i>` : ''}`, mine ? 400 : hunted.has(r.id) || r.caged ? 90 : 26);
      }
      lv.levs.forEach((L, i) => {
        const v = this.views[i], known = L.out || L.ping[0] > 0 || this.toggles.tracker || (this.sel?.kind === 'lev' && this.sel.id === L.id);
        if (known) put(v.head.x, v.head.y + L.r * 2.1, v.head.z, 'tag lev', `<b>${L.genome.name}</b><i>${L.stun > 0 ? 'blinded' : TACTIC_LABEL[w.packs[this.view].brains[i].tactic].toLowerCase()}</i>`, 260);
      });
      for (const q of lv.portals) {
        const to = q.to < 0 ? 'Finish' : w.levels[q.to].name;
        put(q.x, q.y + 12.6, q.z, 'tag gate', `<b style="--c:${hex(PORTAL_HUE[q.to < 0 ? 'finish' : w.levels[q.to].biome.id])}">${to}</b><i>${q.cost} ${q.cost === 1 ? 'core' : 'cores'}</i>`, 260);
      }
      for (const q of w.pings) if (q.lvl === this.view) put(q.x, q.y + 2, q.z, `ping ${q.kind}`, `<span></span>`, 200);
      for (const it of lv.items) if (it.back <= 0 && (it.kind === 'tyre' || it.kind === 'mod')) put(it.x, it.y + 3, it.z, 'tag item', it.kind === 'tyre' ? TYRES[it.sub as TyreId].name : MODS[it.sub as ModId].name, 30);
    }
    for (; n < this.pool.length; n++) this.pool[n].style.display = 'none';
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.off.forEach((f) => f());
    this.pool.forEach((e) => e.remove());
    this.r.dispose();
  }

  // ───────────────────────── readout for the interface

  snapshot() {
    const w = this.world, lv = w.levels[this.view];
    const lev = this.sel?.kind === 'lev' ? w.packs.flatMap((p) => p.brains).find((b) => b.lev.id === this.sel!.id) : undefined;
    const car: Racer | undefined = this.sel?.kind === 'racer' ? w.racers[this.sel.id] : undefined;
    const g = lev?.lev.genome;
    return {
      seed: this.seedText, diff: w.diff.id, time: w.time, over: w.over, mode: this.mode, paused: this.paused, speed: this.speed, view: this.view, sel: this.sel, toggles: this.toggles, hangar: { ...this.hangar, liveries: liveryCount(this.hangar.species), liveryName: specimen(this.hangar.species, this.hangar.livery).livery.name },
      stats: { ...this.stats },
      level: { name: lv.name, biome: lv.biome.name, night: lv.night, racers: w.at(this.view).length, species: SPECIES[lv.levs[0]?.genome.species ?? 'hexjaw'].name, levs: w.packs[this.view].brains.map((b) => ({ id: b.lev.id, name: b.lev.genome.name, size: b.lev.genome.size, length: Math.round(b.lev.len), tactic: TACTIC_LABEL[b.tactic], hot: b.lev.alert > 0.7, out: b.lev.out })) },
      map: { layers: w.layers, nodes: w.levels.map((l) => ({ id: l.idx, name: l.name, color: '#' + PORTAL_HUE[l.biome.id].toString(16).padStart(6, '0'), night: l.night, levs: l.levs.length, species: SPECIES[l.levs[0]?.genome.species ?? 'hexjaw'].name, racers: w.at(l.idx).length, exits: l.portals.map((p) => ({ to: p.to, kind: p.kind })) })) },
      perLevel: w.perLevel, results: w.results.map((r) => ({ ...r, color: '#' + r.color.toString(16).padStart(6, '0') })),
      racers: w.racers.filter((r) => r.contender && r.state !== 'done').sort((a, b) => a.rank - b.rank).slice(0, 8).map((r) => ({ id: r.id, name: r.name, color: '#' + r.color.toString(16).padStart(6, '0'), rank: r.rank, state: r.state, level: w.levels[r.lvl].name, cores: r.cores, goal: r.goal?.kind ?? '' })),
      notes: w.notes.slice(-5).map((n) => ({ ...n, level: w.levels[n.lvl].name })),
      lev: lev && g ? {
        id: lev.lev.id, name: g.name, species: SPECIES[g.species].name, mouth: SPECIES[g.species].mouth, body: SPECIES[g.species].body, livery: g.livery.name, size: g.size, length: Math.round(g.len), abilities: g.abilities.map((a) => ({ id: a, ...ABILITIES[a] })),
        tactic: TACTIC_LABEL[lev.tactic], why: lev.why, target: lev.target >= 0 && lev.mem.has(lev.target) ? w.racers[lev.target].name : null,
        memory: [...lev.mem.values()].filter((m) => m.conf > 0.08).sort((a, b) => b.conf - a.conf).slice(0, 4).map((m) => ({ name: w.racers[m.id].name, color: '#' + w.racers[m.id].color.toString(16).padStart(6, '0'), conf: m.conf, age: w.time - m.t, src: m.src, sight: m.sight, aware: Math.min(1, m.aware) })),
        scores: Object.entries(lev.scores).map(([k, v]) => ({ k: TACTIC_LABEL[k as Tactic], v: v!, on: k === lev.tactic })).sort((a, b) => b.v - a.v).slice(0, 6),
        senses: { sight: lev.above ? Math.round(lev.sightR) : 0, fov: Math.round((lev.fov * 180) / Math.PI), hearing: lev.hearK, tremor: lev.tremK },
        speed: lev.lev.v, under: !lev.lev.out,
      } : null,
      car: car ? {
        id: car.id, name: car.name, color: '#' + car.color.toString(16).padStart(6, '0'), hull: car.hull, cores: car.cores, tyre: TYRES[car.tyre].name, spare: car.spare ? TYRES[car.spare].name : null, grip: TYRES[car.tyre].grip[lv.surf(car.x, car.z)], speed: car.v,
        mods: car.mods.map((m) => ({ id: m.id, ...MODS[m.id], left: Math.max(0, m.cd), on: m.on > 0 })), state: car.state, goal: car.goal?.kind ?? null, danger: car.danger, noise: car.noise, expo: car.expo, sonar: Math.max(0, car.sonarCd), rating: car.rating, skill: car.skill, contacts: car.contacts.size, known: car.known.size, caged: !!car.caged, contender: car.contender, deaths: car.deaths, escapes: car.escapes,
      } : null,
      learn: LEARNED.map((k) => ({ k: TACTIC_LABEL[k], v: w.learner.mean(k) })),
    };
  }
}
export type Snapshot = ReturnType<Engine['snapshot']>;
