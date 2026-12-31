import * as THREE from 'three';
import { type Assets, loadAssets } from './assets';
import { Sound } from './audio';
import { type Action as BisonAction, BisonAnimator } from './bison/animator';
import { type Bison, Herd, type HerdEvents, type RaceMode, threatLevel } from './bison/herd';
import { BisonRenderer } from './bison/renderer';
import { B, NB, REST } from './bison/rig';
import { Effects } from './fx/effects';
import { Post } from './fx/post';
import { type Action, Input } from './input';
import { TAU, angDiff, clamp, damp, lerp, noise2, rand, smooth } from './math';
import { type Loose, VehicleView } from './vehicle/model';
import { Driver, type Hit, SPECS, type Spec, Vehicle } from './vehicle/vehicle';
import { ACTS, FINISH_Z, actAt, center, cliff, edge, half, headingAt, height } from './world/route';
import { SUN, createSky } from './world/sky';
import { QUALITY, type Quality, World } from './world/world';

export type Mode = 'menu' | 'intro' | 'race' | 'finish' | 'lab';
export type Tone = 'good' | 'bad' | 'info' | 'epic';
export interface Toast { id: number; text: string; pts: number; tone: Tone }
export interface Banner { id: number; kicker: string; title: string; line: string }
export interface Results { place: number; time: number; score: number; wrecked: boolean; near: number; dodges: number; baits: number; smashed: number; hits: number; topSpeed: number; hops: number; board: { name: string; time: number; you: boolean }[]; rank: string }
export interface Marker { x: number; y: number; ang: number; off: boolean; level: number; d: number; alpha: boolean }
export interface Hud {
  speed: number; nerve: number; boost: boolean; health: number; lives: number; place: number; racers: number; progress: number; act: number; score: number; combo: number; comboT: number;
  fury: number; time: number; draft: number; horn: number; count: string; markers: Marker[]; rumble: number; rivals: number[]; fps: number; bison: number;
}
interface Racer { car: Vehicle; view: VehicleView; driver: Driver | null; name: string; color: number; health: number; wreck: number; finish: number; stuck: number; boost: number }

export const PAINTS = [0xe07a1f, 0xb9331f, 0x2f7d84, 0xd8c08a, 0x3b3f46, 0x6f8f3a];
const RIVALS: [string, number, Spec['id'], number, number][] = [['Calloway', 0x2f7d84, 'ranger', 0.86, 0.6], ['Vega', 0xd9a520, 'buggy', 0.88, 0.8], ['Dutch', 0x39424c, 'ironside', 0.87, 0.9], ['Marrow', 0x8c3a5b, 'ranger', 0.83, 0.4], ['Rook', 0x6f8f3a, 'buggy', 0.81, 0.5]];
const GAITS = ['Idle', 'Graze', 'Walk', 'Trot', 'Gallop', 'Charge', 'Drive'] as const;
export type Gait = (typeof GAITS)[number];
export { GAITS };

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), hit: Hit = { pen: 0, nx: 0, nz: 0, px: 0, pz: 0 }, vel = { x: 0, z: 0 };

export class Game {
  readonly sound = new Sound();
  readonly input = new Input();
  readonly hud: Hud = { speed: 0, nerve: 0, boost: false, health: 100, lives: 3, place: 1, racers: 6, progress: 0, act: 0, score: 0, combo: 0, comboT: 0, fury: 0, time: 0, draft: 0, horn: 1, count: '', markers: [], rumble: 0, rivals: [], fps: 60, bison: 0 };
  readonly lab = { gait: 'Gallop' as Gait, rate: 1, legacy: false, bones: false, yaw: 1.15, pitch: 0.12, dist: 5.4, steps: [] as number[][], speed: 0 };
  mode: Mode = 'menu';
  paused = false;
  onMode: (m: Mode) => void = () => {};
  onToast: (t: Toast) => void = () => {};
  onBanner: (b: Banner | null) => void = () => {};
  onResults: (r: Results) => void = () => {};
  onPause: (p: boolean) => void = () => {};
  onConfirm: () => void = () => {};

  private r!: THREE.WebGLRenderer;
  private post!: Post;
  private world!: World;
  private bisonR!: BisonRenderer;
  private herd!: Herd;
  private fx!: Effects;
  private env!: THREE.Texture;
  private q!: Quality;
  private cam = new THREE.PerspectiveCamera(60, 1, 0.25, 3200);
  private racers: Racer[] = [];
  private loose: Loose[] = [];
  private hero = new BisonAnimator();
  private bones!: THREE.LineSegments;
  private raf = 0;
  private last = 0;
  private time = 0;
  private t = 0;
  private slow = 1;
  private slowFor = 0;
  private toastId = 0;
  private race: RaceMode = 'full';
  private act = -1;
  private score = 0; private nerve = 35; private combo = 0; private comboT = 0; private fury = 0.15; private hornCd = 0; private lives = 3;
  private stat = { near: 0, dodges: 0, baits: 0, smashed: 0, hits: 0, top: 0, hops: 0 };
  private camYaw = 0; private camPos = new THREE.Vector3(); private camLook = new THREE.Vector3(); private camView = 0; private fov = 60; private cut = true; private shot = 0; private shotT = 0;
  private barnDone = false; private bossDone = false; private banged = false; private countAt = 0;
  private scale = 1; private ms = 0.016; private refMs = 0; private tries = 0; private locked = false; private slowFrames = 0; private fastFrames = 0; private w = 1; private h = 1; private fpsAvg = 60;
  private pick: { spec: Spec; color: number } = { spec: SPECS[1], color: PAINTS[1] };
  private showroom = false;

  static async create(canvas: HTMLCanvasElement, quality: Quality['name'], onProgress: (f: number) => void) {
    const g = new Game();
    const assets = await loadAssets((f) => onProgress(f * 0.7));
    await new Promise((r) => setTimeout(r, 30));
    g.build(canvas, assets, QUALITY[quality]);
    onProgress(1);
    return g;
  }
  private build(canvas: HTMLCanvasElement, assets: Assets, q: Quality) {
    this.q = q;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.r.shadowMap.enabled = true;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // the composite pass encodes
    this.world = new World(assets, q);
    const sky = new THREE.Scene(); sky.add(createSky().mesh);
    const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(sky, 0, 0.1, 100).texture; pm.dispose();
    this.post = new Post(this.r, q.samples, q.dustScale);
    this.bisonR = new BisonRenderer(assets, q.herd + 2);
    this.fx = new Effects(this.world, this.sound, q.dust); this.fx.centre = center;
    const ev: HerdEvents = {
      hoof: (k, x, y, z, p, b) => this.fx.hoof(k, x, y, z, p, b),
      hit: (b, c, h, J, cl, ch) => this.onBisonHit(b, c, h, J, cl, ch),
      graze: (b, c, gap, cl) => this.onNearMiss(b, c, gap, cl),
      hop: (_b, c) => { if (c === 0 && this.mode === 'race') { this.stat.hops++; this.award('Herd hop', 300, 'epic', 12); } },
      prop: (b, ref, s) => this.world.props.smash(ref, Math.sin(b.yaw), Math.cos(b.yaw), s * (b.alpha ? 1.5 : 1)),
      threat: (b) => { this.fx.snort(b); },
      whiff: (b, c, gap) => this.onWhiff(b, c, gap),
      crash: (b, x, z, s) => { this.fx.impact(x, height(x, z) + 1, z, 0, 0, s * 0.055 * (b.alpha ? 2 : 1), false, false); if (b.meant === 0 && this.mode === 'race' && b.dist < 90) { this.stat.baits++; this.award(b.alpha ? 'Thunderhead floored' : 'Baited into rock', b.alpha ? 1500 : 500, 'epic', 25); b.meant = -1; } },
      thud: (b, s) => { this.fx.burst(b.x, height(b.x, b.z) + 0.2, b.z, b.vx, b.vz, clamp(s * 0.09 * (b.alpha ? 1.8 : 1), 0.4, 1.8)); this.fx.trauma = Math.min(1, this.fx.trauma + (s * 0.03) / (1 + b.dist * 0.15)); },
    };
    this.herd = new Herd(q.herd, this.world.grid, ev, q.name === 'low' ? 140 : q.name === 'medium' ? 320 : 460);
    this.world.scene.add(this.bisonR.group);
    this.world.props.onBreak = (p, dx, dz, s) => { this.fx.prop(p, dx, dz, s); };
    this.world.props.onSettle = (x, y, z, s) => { for (let i = 0; i < Math.min(6, 1 + s); i++) this.world.dust.spawn(x + rand(-s, s) * 0.3, y + 0.1, z + rand(-s, s) * 0.3, rand(-1, 1), 0.6, rand(-1, 1), 1.5, 0.6, 1.5 + s * 0.5, 0.2); };
    this.world.rocks.onImpact = (b, s) => this.fx.rock(b, s);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 6), 3));
    this.bones = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x36f0ff, depthTest: false, transparent: true })); this.bones.frustumCulled = false; this.bones.visible = false; this.bones.renderOrder = 20; this.world.scene.add(this.bones);
    this.hero.scale = 3.05; this.hero.onHoof = (k, x, y, z, p) => { const b = this.herd.list[0]; b.dist = 6; b.vx = Math.sin(this.hero.yaw) * this.hero.speed; b.vz = Math.cos(this.hero.yaw) * this.hero.speed; b.yaw = this.hero.yaw; if (Math.abs(this.hero.speed) > 0.5) this.fx.hoof(k, x, y, z, p * 0.8, b); };
    this.input.onAction = (a) => this.act_(a);
    this.toMenu();
  }

  /* ================================================================ lifecycle */
  start() { this.last = performance.now(); const loop = (n: number) => { this.raf = requestAnimationFrame(loop); const raw = clamp((n - this.last) / 1000, 0, 0.05); this.last = n; this.adapt(raw); this.step(raw); }; this.raf = requestAnimationFrame(loop); }
  dispose() { cancelAnimationFrame(this.raf); this.input.dispose(); this.sound.world(0); this.sound.setMusic(0); this.r.dispose(); }
  resize(w: number, h: number) {
    this.w = w; this.h = h;
    const k = Math.min(this.q.ratio, window.devicePixelRatio * (this.q.name === 'low' ? 0.8 : 1)) * this.scale;
    this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false);
    this.post.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    if (this.cam.view?.enabled) this.cam.clearViewOffset();
    this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix();
  }
  /** Drops internal resolution when the GPU cannot keep up, and climbs back when it can. */
  private adapt(raw: number) {
    if (raw <= 0) return;
    this.fpsAvg = damp(this.fpsAvg, 1 / raw, 2, raw); this.ms = damp(this.ms, raw, 2, raw);
    if (this.locked) return;
    if (raw > 0.0215) this.slowFrames++; else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (raw < 0.0175) this.fastFrames++; else this.fastFrames = 0;
    if (this.slowFrames > 50 && this.scale > 0.55) {
      // two steps down and no faster? then pixels are not the bottleneck (30 Hz screen, busy CPU): give them back
      if (this.tries >= 2 && this.ms > this.refMs * 0.93) { this.scale = 1; this.locked = true; this.resize(this.w, this.h); return; }
      if (this.tries++ === 0) this.refMs = this.ms;
      this.scale *= 0.86; this.slowFrames = this.fastFrames = 0; this.resize(this.w, this.h); }
    else if (this.fastFrames > 900 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.1); this.fastFrames = 0; this.resize(this.w, this.h); }
  }
  private setMode(m: Mode) { this.mode = m; this.t = 0; this.cut = true; this.paused = false; this.onPause(false); this.onBanner(null); this.onMode(m); this.hud.count = ''; this.hud.markers = []; }
  setPaused(p: boolean) { if (this.mode === 'menu') return; this.paused = p; this.sound.world(p ? 0 : 1); this.onPause(p); }
  private clearCars() {
    for (const r of this.racers) { this.world.scene.remove(r.view.root); r.view.root.traverse((o) => { if (o instanceof THREE.Mesh) { (o.geometry as THREE.BufferGeometry).dispose(); const m = o.material as THREE.MeshStandardMaterial; if (m.map) m.map.dispose(); m.dispose(); } }); }
    for (const l of this.loose) this.world.scene.remove(l.mesh); this.racers = []; this.loose = []; }
  private addCar(spec: Spec, color: number, num: number, name: string, driver: ((c: Vehicle) => Driver) | null) {
    const car = new Vehicle(spec), view = new VehicleView(spec, color, num, this.env);
    this.world.scene.add(view.root);
    const r: Racer = { car, view, driver: driver?.(car) ?? null, name, color, health: 100, wreck: 0, finish: 0, stuck: 0, boost: 0 };
    this.racers.push(r);
    return r;
  }
  private refresh() { this.world.props.restore(); this.world.rocks.restore(); this.world.dust.clear(); this.world.clods.clear(); this.world.marks.clear(); }

  toMenu() {
    this.setMode('menu'); this.bones.visible = false; this.bisonR.group.visible = true;
    this.refresh(); this.race = 'full'; this.fury = 0.1;
    this.herd.reset(1180, 'full', false);
    this.showCar(this.pick.spec.id, this.pick.color);
    this.sound.world(0.35); this.sound.setMusic(0.5); this.sound.intensity = 0.16;
  }
  /** Live preview: the chosen rig runs with the herd behind the menu. */
  showCar(id: Spec['id'], color: number) {
    this.pick = { spec: SPECS.find((s) => s.id === id)!, color };
    if (this.mode !== 'menu') return;
    const old = this.racers[0], z = old?.car.pos.z ?? 1215, x = old?.car.pos.x ?? center(1215), yaw = old?.car.yaw ?? headingAt(1215), sp = old?.car.speed ?? 15;
    this.clearCars();
    this.addCar(this.pick.spec, color, 7, 'You', (c) => new Driver(c, 0.42, 1)).car.place(x, z, yaw, sp);
  }
  setShowroom(on: boolean) { if (this.showroom !== on) { this.showroom = on; this.cut = true; } }

  startRace(opts: { vehicle: Spec['id']; color: number; race: RaceMode; quick?: boolean }) {
    this.sound.start();
    this.race = opts.race; this.pick = { spec: SPECS.find((s) => s.id === opts.vehicle)!, color: opts.color };
    this.clearCars(); this.refresh();
    const grid = (i: number) => { const z = -14 - Math.floor(i / 2) * 7.5; return [center(z) + (i % 2 ? -3.1 : 3.1), z] as const; };
    const me = this.addCar(this.pick.spec, opts.color, 7, 'You', null);
    RIVALS.forEach(([name, col, id, skill, nerve], i) => { const r = this.addCar(SPECS.find((s) => s.id === id)!, col === opts.color ? 0xc9c2b4 : col, 11 + i * 13, name, (c) => new Driver(c, skill, nerve)); const [x, z] = grid(i); r.car.place(x, z, headingAt(z)); });
    const [x, z] = grid(5); me.car.place(x, z, headingAt(z));
    this.score = 0; this.nerve = 35; this.combo = 0; this.comboT = 0; this.fury = 0.15; this.hornCd = 0; this.lives = 3; this.act = -1; this.time = 0; this.barnDone = this.bossDone = this.banged = false; this.countAt = 0; this.slow = 1; this.slowFor = 0;
    this.stat = { near: 0, dodges: 0, baits: 0, smashed: 0, hits: 0, top: 0, hops: 0 };
    this.fx.trauma = this.fx.lens = this.fx.hurt = 0;
    this.herd.reset(0, this.race, !opts.quick);
    this.sound.world(1); this.sound.setMusic(0.62); this.sound.intensity = 0.06;
    this.setMode('intro');
    if (opts.quick) { this.banged = true; this.t = 5.4; }
  }
  skipIntro() { if (this.mode === 'intro' && this.t < 5.4) { if (!this.banged) this.bang(); this.t = 5.4; this.cut = true; } }
  private bang() { this.banged = true; this.sound.bang(); this.herd.startle(center(-60), -60); this.fx.trauma = 0.75; this.sound.intensity = 0.5; }

  openLab() {
    this.sound.start(); this.clearCars(); this.refresh(); this.setMode('lab');
    this.herd.reset(0, 'full', false); for (const b of this.herd.list) b.state = 'off';
    this.hero.z = 320; this.hero.x = center(320); this.hero.yaw = headingAt(320); this.setGait('Gallop');
    this.sound.world(0.6); this.sound.setMusic(0.12); this.sound.intensity = 0;
  }
  setGait(g: Gait) { this.lab.gait = g; }
  labAction(a: BisonAction) { this.hero.play(a, Math.random() < 0.5 ? 1 : -1); if (a === 'hook') this.sound.snort(4, 0, false); }

  private act_(a: Action) {
    if (a === 'mute') { this.sound.setMuted(!this.sound.muted); return; }
    if (a === 'confirm' && this.mode === 'menu') { this.onConfirm(); return; }
    if (a === 'pause' && (this.mode === 'race' || this.mode === 'intro' || this.mode === 'lab')) { if (this.mode === 'intro') this.skipIntro(); else this.setPaused(!this.paused); return; }
    if (this.mode === 'intro') { this.skipIntro(); return; }
    if (this.paused || this.mode !== 'race') return;
    if (a === 'horn') this.horn(); else if (a === 'camera') { this.camView = (this.camView + 1) % 3; this.cut = true; } else if (a === 'reset') this.respawn(this.racers[0], true);
  }
  horn() {
    if (this.hornCd > 0 || this.mode !== 'race') return;
    const c = this.racers[0].car; this.hornCd = 3.6; this.sound.horn();
    const n = this.herd.scare(c.pos.x, c.pos.z, c.fwd.x, c.fwd.z, 48);
    this.fury = Math.min(1, this.fury + 0.05 + n * 0.004);
    if (n > 4) this.award('Herd parted', 20 * n, 'info', 0);
  }
  toggleCamera() { this.act_('camera'); }
  resetCar() { this.act_('reset'); }

  /* ================================================================ scoring */
  private toast(text: string, pts: number, tone: Tone) { this.onToast({ id: ++this.toastId, text, pts, tone }); }
  private award(text: string, pts: number, tone: Tone, nerve: number) {
    if (this.mode !== 'race') return;
    this.score += pts; this.nerve = Math.min(100, this.nerve + nerve); this.toast(text, pts, tone);
  }
  private onNearMiss(b: Bison, c: number, gap: number, closing: number) {
    if (c !== 0 || this.mode !== 'race' || this.racers[0].car.loss > 0.4) return;
    this.combo = Math.min(12, this.combo + 1); this.comboT = 2.6; this.stat.near++;
    const tight = gap < 0.55, pts = Math.round((40 + Math.min(closing, 24) * 3) * (tight ? 1.6 : 1) * (1 + (this.combo - 1) * 0.25));
    this.award(tight ? 'Horn shave' : 'Near miss', pts, tight ? 'good' : 'info', 4 + closing * 0.22 + (tight ? 4 : 0));
    this.sound.chime(this.combo - 1); if (b.dist < 9) this.sound.whoosh();
  }
  private onWhiff(b: Bison, c: number, gap: number) {
    if (c !== 0 || this.mode !== 'race') return;
    if (gap < 2.4) { this.stat.dodges++; this.award('Perfect dodge', b.alpha ? 900 : 400, 'epic', 26); this.slowmo(0.34, 0.8); this.sound.whoosh(); this.combo = Math.min(12, this.combo + 2); this.comboT = 3; }
    else if (gap < 7) { this.stat.dodges++; this.award('Dodged', 150, 'good', 10); }
  }
  private slowmo(k: number, secs: number) { this.slow = Math.min(this.slow, k); this.slowFor = Math.max(this.slowFor, secs); }

  private onBisonHit(b: Bison, i: number, h: Hit, J: number, closing: number, charged: boolean) {
    const r = this.racers[i], c = r.car, mine = i === 0, y = height(h.px, h.pz) + b.scale * 0.32, power = clamp(J / c.spec.mass / 16, 0.12, 1.6);
    if (closing > 3 || charged) this.fx.impact(h.px, y, h.pz, c.v.x * 0.5 + b.vx * 0.5, c.v.z * 0.5 + b.vz * 0.5, power * (charged ? 1.25 : 1), power > 0.3, mine && this.mode === 'race');
    c.lastHit = 0;
    if (power > 0.62) this.shed(r, h.nx, h.nz, power);
    const dmg = clamp((J / c.spec.mass - 2.2) * (charged ? 1.15 : 0.9), 0, 32) * (1 - c.spec.armor);
    if (this.mode !== 'race') return;
    r.health -= dmg * 0.6;
    if (mine) {
      if (power > 0.2) { this.stat.hits++; this.combo = 0; this.nerve = Math.max(0, this.nerve - 6 - power * 10); this.fury = Math.min(1, this.fury + 0.05); this.input.rumble(power, 260); }
      if (charged) { this.herd.grace(6.5); this.toast(b.alpha ? 'Thunderhead connects' : 'Gored', 0, 'bad'); this.slowmo(0.42, 0.55); } else if (power > 0.55) this.toast('Heavy impact', 0, 'bad');
    } else if (charged && b.meant === 0) { this.stat.baits++; this.award(`${r.name} took your bull`, 600, 'epic', 30); }
    else if (charged && b.dist < 70) this.toast(`${r.name} spun out`, 0, 'info');
  }
  /** Knocks the outermost accessory off and hands it to the debris sim. */
  private shed(r: Racer, nx: number, nz: number, p: number) {
    const o = r.view.loose.shift(); if (!o) return;
    this.world.scene.attach(o);
    const bb = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), piv = new THREE.Group(); piv.position.copy(bb); this.world.scene.add(piv); piv.attach(o);
    this.loose.push({ mesh: piv, v: r.car.v.clone().multiplyScalar(0.72).add(v1.set(nx * -5 + rand(-3, 3), rand(4, 8) * p, nz * -5 + rand(-3, 3))), w: new THREE.Vector3(rand(-9, 9), rand(-6, 6), rand(-9, 9)), life: 9 });
  }

  /* ================================================================ vehicles */
  respawn(r: Racer, manual = false) {
    const c = r.car, z = Math.max(-20, c.pos.z), lat = clamp(c.pos.x - center(z), -7, 7);
    if (manual && c.ghost > 0) return;
    let x = center(z) + lat;
    this.world.grid.query(x, z, 3, (o) => { if (o.solid) x = center(z); });
    c.place(x, z, headingAt(z), 13); c.ghost = 1.8; r.wreck = 0; r.stuck = 0;
    if (r === this.racers[0]) { this.cut = true; this.fx.lens *= 0.4; if (manual) this.nerve = Math.max(0, this.nerve - 10); }
  }
  private threats = (x0: number, x1: number, z0: number, z1: number, fn: (t: { x: number; z: number; vx: number; vz: number; r: number }) => void) => {
    const t = { x: 0, z: 0, vx: 0, vz: 0, r: 0 };
    for (const b of this.herd.list) if (b.state !== 'off' && b.z > z0 && b.z < z1 && b.x > x0 && b.x < x1) { t.x = b.x; t.z = b.z; t.vx = b.vx; t.vz = b.vz; t.r = b.scale * 0.24; fn(t); }
    t.vx = t.vz = 0;
    this.world.grid.query((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2, (c) => { if (c.solid) { t.x = c.x; t.z = c.z; t.r = c.r + 0.7; fn(t); } });
    for (const b of this.world.rocks.boulders) if (b.state && b.z > z0 && b.z < z1) { t.x = b.x; t.z = b.z; t.r = b.r * 1.4; fn(t); }
    for (const o of this.racers) { t.x = o.car.pos.x; t.z = o.car.pos.z; t.vx = o.car.v.x; t.vz = o.car.v.z; t.r = 1.1; if (t.z > z0 + 6 && t.z < z1) fn(t); }
  };
  private drive(dt: number, live: boolean) {
    const me = this.racers[0];
    for (const r of this.racers) {
      const c = r.car, mine = r === me;
      if (r.wreck > 0) {
        c.throttle = 0; c.brake = 0.35; c.boost = false; r.wreck -= dt;
        if (Math.random() < dt * 26) this.fx.smoke(c.pos.x + c.fwd.x * 1.4, c.pos.y + 0.6, c.pos.z + c.fwd.z * 1.4, 1);
        if (r.wreck <= 0) { r.health = 70; this.respawn(r); }
      } else if (!live) { c.throttle = 0; c.brake = 1; c.steer = 0; c.boost = false; }
      else if (mine && this.mode === 'race' && !r.driver) {
        const n = this.input; n.poll();
        c.steer = n.steer; c.hand = n.hand;
        if (n.brake > 0 && c.speed < 1.5) { c.throttle = -n.brake; c.brake = 0; } else { c.throttle = n.throttle; c.brake = n.brake; }
        const want = n.boost && this.nerve > (c.boost ? 0 : 6) && c.loss < 0.5; if (want && !c.boost) { this.sound.whoosh(); this.fx.trauma = Math.max(this.fx.trauma, 0.2); } c.boost = want; if (want) this.nerve = Math.max(0, this.nerve - 23 * dt);
      } else if (r.driver) {
        const lead = me.car.pos.z - c.pos.z, pace = this.mode === 'menu' ? 1 : 1.03 + clamp(lead / 210, -0.2, 0.2) - 0.12 * smooth(-70, -160, lead);
        c.topScale = this.mode === 'menu' ? 1 : clamp(1 + lead / 700, 0.94, 1.14);
        r.driver.update(dt, this.threats, pace);
        r.boost -= dt; if (r.boost < -7 - r.driver.skill * 4 && c.speed > 20 && Math.abs(c.steer) < 0.25) r.boost = rand(1.2, 2.4); c.boost = r.boost > 0 && this.mode === 'race';
        if (this.mode === 'race' && lead > 260) { c.place(center(me.car.pos.z - 130), me.car.pos.z - 130, headingAt(me.car.pos.z - 130), 34); r.stuck = 0; }
        r.stuck = Math.abs(c.speed) < 2 ? r.stuck + dt : 0; if (r.stuck > 2.4) this.respawn(r);
      }
      if (!mine && c.pos.z > 5850) { c.throttle = 0; c.brake = 1; c.boost = false; }
      c.step(dt, Math.max(1, Math.ceil(dt * 115)));
      if (c.flipped > (mine ? 1.5 : 2)) this.respawn(r);
      if (r.health <= 0 && r.wreck <= 0 && this.mode === 'race') {
        r.wreck = mine ? 2.6 : 3.2; this.fx.impact(c.pos.x, c.pos.y, c.pos.z, c.v.x, c.v.z, 1.3, true, mine);
        if (mine) { this.lives--; this.toast(this.lives > 0 ? 'Wrecked' : 'Totalled', 0, 'bad'); this.combo = 0; if (this.lives <= 0) { this.finish(true); return; } }
      } else if (r.health < 40 && r.wreck <= 0 && Math.random() < dt * (r.health < 20 ? 16 : 7)) this.fx.smoke(c.pos.x + c.fwd.x * 1.5, c.pos.y + 0.5, c.pos.z + c.fwd.z * 1.5, r.health < 20 ? 0.8 : 0.2);
    }
    this.contacts();
    for (const r of this.racers) { const c = r.car; r.view.update(c, dt, c.brake > 0.1 || c.hand > 0.3); this.fx.wheels(c, dt, c.pos.distanceTo(this.camPos)); r.view.root.visible = !(c.ghost > 0 && Math.sin(c.ghost * 34) > 0.55); }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i], m = l.mesh; l.life -= dt; l.v.y -= 16 * dt; m.position.addScaledVector(l.v, dt);
      const g = height(m.position.x, m.position.z) + 0.16; if (m.position.y < g) { m.position.y = g; l.v.y = l.v.y < -2 ? -l.v.y * 0.36 : 0; l.v.x *= 0.82; l.v.z *= 0.82; l.w.multiplyScalar(0.72); }
      const w = l.w.length(); if (w > 0.05) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(v1.copy(l.w).divideScalar(w), w * dt));
      if (l.life <= 0) { this.world.scene.remove(m); this.loose.splice(i, 1); }
    }
  }
  private bounce(c: Vehicle, h: Hit, inv2: number, ox: number, oz: number, e: number) {
    c.velAt(h.px, h.pz, vel);
    const rx = vel.x - ox, rz = vel.z - oz, vn = rx * h.nx + rz * h.nz;
    if (vn <= 0) return 0;
    const J = ((1 + e) * vn) / (c.invMassAt(h.px, h.pz, h.nx, h.nz) + inv2), tx = rx - h.nx * vn, tz = rz - h.nz * vn, tl = Math.hypot(tx, tz) || 1, f = Math.min(0.28 * J, tl * c.spec.mass * 0.3);
    c.impulse(-h.nx * J - (tx / tl) * f, 0, -h.nz * J - (tz / tl) * f, h.px, c.pos.y, h.pz);
    return vn;
  }
  private contacts() {
    const R = this.racers, { grid, props, rocks } = this.world;
    R.forEach((r, i) => {
      const c = r.car, mine = i === 0;
      if (c.ghost > 0) return;
      const foot = c.pos.y - c.spec.comH, reach = c.spec.l * 0.6;
      const wall = (vn: number, x: number, z: number) => { if (vn < 3) return; const p = clamp(vn / 22, 0.15, 1.3); this.fx.impact(x, c.pos.y, z, c.v.x * 0.4, c.v.z * 0.4, p, true, mine); c.loss = Math.max(c.loss, p * 0.6); if (this.mode === 'race') { r.health -= Math.max(0, vn - 5) * 1.25 * (1 - c.spec.armor) * (mine ? 0.6 : 0.4); if (mine && p > 0.25) { this.combo = 0; this.input.rumble(p, 200); } } if (p > 0.7) this.shed(r, -hit.nx, -hit.nz, p); };
      // canyon walls: whichever corner pokes out furthest takes the hit
      const lim = edge(c.pos.z);
      if (cliff(c.pos.z) > 0.35 && Math.abs(c.pos.x - center(c.pos.z)) > lim - 3.6) {
        const sd = Math.sign(c.pos.x - center(c.pos.z)), hd = headingAt(c.pos.z), ox = Math.cos(hd) * sd, oz = -Math.sin(hd) * sd; let over = 0, qx = 0, qz = 0;
        for (let k = 0; k < 4; k++) { const lx = (k & 1 ? 0.5 : -0.5) * c.spec.w, lz = (k & 2 ? 0.5 : -0.5) * c.spec.l, x = c.pos.x + c.left.x * lx + c.fwd.x * lz, z = c.pos.z + c.left.z * lx + c.fwd.z * lz, o = (x - center(z)) * sd - lim; if (o > over) { over = o; qx = x; qz = z; } }
        if (over > 0) { c.pos.x -= ox * over; c.pos.z -= oz * over; hit.nx = ox; hit.nz = oz; hit.px = qx; hit.pz = qz; wall(this.bounce(c, hit, 0, 0, 0, 0.3), qx, qz); }
      }
      grid.query(c.pos.x, c.pos.z, reach, (o) => {
        if (foot > o.top - 0.35 || !c.hitCircle(o.x, o.z, o.r, hit)) return;
        if (o.solid) { c.pos.x -= hit.nx * hit.pen; c.pos.z -= hit.nz * hit.pen; const { px, pz } = hit; wall(this.bounce(c, hit, 0, 0, 0, 0.22), px, pz); return; }
        const s = Math.hypot(c.v.x, c.v.z), p = props.list[o.ref]; if (s < 2.5) return;
        props.smash(o.ref, c.v.x / s, c.v.z / s, s);
        c.v.multiplyScalar(1 - clamp(p.mass / (c.spec.mass * 2.6), 0.01, 0.3)); c.w.y += rand(-0.3, 0.3) * clamp(p.mass / c.spec.mass);
        if (mine && this.mode === 'race') { this.stat.smashed++; this.score += 25; this.fx.trauma = Math.min(1, this.fx.trauma + clamp(p.mass / 700, 0.08, 0.5)); r.health -= p.mass * 0.006 * (1 - c.spec.armor); if (p.kind === 'barn' || p.kind === 'tower') this.toast(p.kind === 'barn' ? 'Barnstormer' : 'Timber', 250, 'good'); }
      });
      for (const b of rocks.boulders) {
        if (!b.state || b.delay > 0 || Math.abs(b.z - c.pos.z) > 9 || Math.abs(b.x - c.pos.x) > 9) continue;
        if (b.y - b.r * 1.1 > c.pos.y + 0.75 || b.y + b.r < foot || !c.hitCircle(b.x, b.z, b.r * 1.12, hit)) continue;
        c.pos.x -= hit.nx * hit.pen; c.pos.z -= hit.nz * hit.pen;
        const { px, pz } = hit, vn = this.bounce(c, hit, 1 / (5200 * b.r ** 3), b.vx, b.vz, 0.2), k = (c.spec.mass / (5200 * b.r ** 3 + c.spec.mass)) * vn; b.vx += hit.nx * k; b.vz += hit.nz * k; if (b.state === 2 && k > 0.6) b.state = 1; wall(vn, px, pz);
      }
      for (let j = i + 1; j < R.length; j++) {
        const o = R[j].car; if (o.ghost > 0 || Math.abs(o.pos.z - c.pos.z) > 7 || Math.abs(o.pos.x - c.pos.x) > 7) continue;
        for (const k of [0.32, -0.32]) {
          if (!c.hitCircle(o.pos.x + o.fwd.x * o.spec.l * k, o.pos.z + o.fwd.z * o.spec.l * k, o.spec.w * 0.52, hit)) continue;
          const wt = o.spec.mass / (o.spec.mass + c.spec.mass); c.pos.x -= hit.nx * hit.pen * wt; c.pos.z -= hit.nz * hit.pen * wt; o.pos.x += hit.nx * hit.pen * (1 - wt); o.pos.z += hit.nz * hit.pen * (1 - wt);
          o.velAt(hit.px, hit.pz, vel); const ox = vel.x, oz = vel.z, inv = o.invMassAt(hit.px, hit.pz, hit.nx, hit.nz), { nx, nz, px, pz } = hit, vn = this.bounce(c, hit, inv, ox, oz, 0.25);
          if (vn > 0) { const J = (1.25 * vn) / (inv + c.invMassAt(px, pz, nx, nz)); o.impulse(nx * J, 0, nz * J, px, o.pos.y, pz); if (vn > 3) this.fx.impact(px, c.pos.y, pz, c.v.x * 0.5, c.v.z * 0.5, clamp(vn / 26, 0.12, 1), true, mine && vn > 8); }
        }
      }
    });
  }

  /* ================================================================ director */
  private direct(dt: number) {
    const me = this.racers[0], c = me.car, z = c.pos.z, a = actAt(Math.max(0, z));
    if (a !== this.act) {
      this.act = a; const A = ACTS[a], alt = this.race !== 'full';
      this.onBanner({ id: ++this.toastId, kicker: `Act ${['I', 'II', 'III', 'IV', 'V'][a]}`, title: A.name, line: alt && a > 0 && a < 4 ? (this.race === 'against' ? 'They are coming straight at you.' : 'Stay in the river. Find the gaps.') : A.line });
      if (a > 0) { this.sound.sting(); if (me.health < 100) { me.health = Math.min(100, me.health + 35); this.toast('Chassis patched', 0, 'good'); } }
    }
    const base = [0.14, 0.32, 0.36, 0.46, 0.55][a] + (this.race === 'against' ? 0.08 : 0);
    this.fury = this.fury > base ? damp(this.fury, base, 0.09, dt) : damp(this.fury, base, 0.3, dt);
    // the herd bursts through the barn as the leaders arrive
    if (!this.barnDone && z > 545) {
      this.barnDone = true; const i = this.world.props.nearest('barn', 655, 40);
      if (i >= 0) {
        const p = this.world.props.list[i]; this.world.props.smash(i, -0.75, 0.66, 17); let n = 0;
        for (const b of this.herd.list) if (n < 7 && !b.alpha && (b.state === 'off' || b.z < z - 25 || b.z > z + 190)) { b.state = 'run'; b.t = 0; b.x = p.x + rand(-4, 5); b.z = p.z + rand(-4, 4); b.yaw = headingAt(p.z) - 0.8; b.speed = 15; b.lane = rand(-9, 9); b.band = 1; b.dir = 1; b.spook = 1; b.px = b.pz = 0; n++; }
      }
    }
    for (const A of this.world.rocks.arches) if (!A.fallen && z > A.z - 118) { A.fallen = true; for (let i = A.from; i < A.to; i++) this.world.rocks.release(this.world.rocks.boulders[i], 2.2); this.sound.rock(1, 20); this.fx.trauma = Math.min(1, this.fx.trauma + 0.5); this.toast('The arch is coming down', 0, 'bad'); }
    for (const b of this.world.rocks.boulders) if (b.state === 0 && b.r < 2.1 && b.z > z + 18 && b.z < z + 78 && Math.random() < dt * (0.35 + this.herd.rumble)) this.world.rocks.release(b, 5);
    if (!this.bossDone && a === 4) { this.bossDone = true; const s = Math.random() < 0.5 ? -1 : 1; this.herd.summon(z + 26, s * 30); this.sound.bellow(1); this.slowmo(0.45, 1.1); this.fx.trauma = 0.7; }
  }
  private placing() { const me = this.racers[0], z = me.car.pos.z; return 1 + this.racers.slice(1).filter((r) => r.finish || r.car.pos.z > z).length; }
  private finish(wrecked: boolean) {
    const me = this.racers[0], place = wrecked ? 6 : this.placing(); me.finish = this.time;
    if (!wrecked) { this.score += [2500, 1600, 1000, 600, 300, 100][place - 1]; me.driver = new Driver(me.car, 0.55, 1); }
    me.car.boost = false; if (this.herd.alphaMode !== 'off') this.herd.alphaMode = 'leave';
    const est = (r: Racer) => r.finish || this.time + Math.max(0.6, (FINISH_Z - r.car.pos.z) / 33);
    const board = this.racers.map((r) => ({ name: r.name, time: r === me && wrecked ? Infinity : est(r), you: r === me })).sort((x, y) => x.time - y.time);
    const s = this.score / (this.race === 'against' ? 2 : 1), rank = wrecked ? 'Trampled' : s > 26000 ? 'Herd King' : s > 17000 ? 'Bull Runner' : s > 10000 ? 'Outrider' : 'Greenhorn';
    this.setMode('finish'); this.sound.setMusic(0.4); this.sound.intensity = 0.2; if (!wrecked) { this.slowmo(0.3, 1.2); this.sound.sting(); }
    this.onResults({ place, time: this.time, score: Math.round(this.score), wrecked, near: this.stat.near, dodges: this.stat.dodges, baits: this.stat.baits, smashed: this.stat.smashed, hits: this.stat.hits, topSpeed: this.stat.top * 3.6, hops: this.stat.hops, board, rank });
  }

  /* ================================================================ frame */
  step(raw: number) {
    if (this.paused) { this.draw(0, raw); return; }
    this.slowFor -= raw; this.slow = this.slowFor > 0 ? this.slow : damp(this.slow, 1, 4.5, raw);
    const dt = raw * (this.mode === 'lab' ? this.lab.rate : this.slow);
    this.t += this.mode === 'intro' ? raw : dt;
    if (this.mode === 'lab') this.stepLab(dt); else this.stepWorld(dt);
    this.draw(dt, raw);
  }
  private stepWorld(dt: number) {
    const me = this.racers[0], c = me.car, live = this.mode !== 'intro';
    if (this.mode === 'intro') {
      if (!this.banged && this.t > 2.7) this.bang();
      const n = Math.floor((this.t - 5.4) / 0.85); // 3 · 2 · 1 · go
      const label = this.t < 5.4 ? '' : ['3', '2', '1'][n] ?? 'GO';
      if (label !== this.hud.count) { this.hud.count = label; if (label) this.sound.beep(label === 'GO'); }
      if (label === 'GO') { this.setMode('race'); this.hud.count = 'GO'; this.countAt = 0.9; this.cut = false; this.sound.intensity = 0.55; }
    }
    if (this.mode === 'race') {
      this.time += dt; this.countAt -= dt; if (this.countAt < 0 && this.hud.count) this.hud.count = '';
      this.direct(dt);
      this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; this.hornCd -= dt;
      // running shoulder to shoulder with the stampede feeds Nerve
      let n = 0; for (const b of this.herd.list) if (b.state === 'run' && Math.abs(b.z - c.pos.z) < 11 && Math.abs(b.x - c.pos.x) < 11 && b.dir > 0) n++;
      const d = c.speed > 11 ? clamp(n / 6) : 0; this.hud.draft = damp(this.hud.draft, d, 5, dt); this.nerve = Math.min(100, this.nerve + d * 9.5 * dt + dt * 0.8); this.score += d * 45 * dt;
      if (c.grounded > 2 && c.loss < 0.2) this.stat.top = Math.max(this.stat.top, c.speed); this.sound.intensity = damp(this.sound.intensity, clamp(0.42 + this.fury * 0.6), 0.6, dt);
      for (const r of this.racers) if (!r.finish && r.car.pos.z >= FINISH_Z && r !== me) r.finish = this.time;
    }
    this.drive(dt, live);
    if (this.mode === 'race' && c.pos.z >= FINISH_Z) this.finish(false);
    if (this.mode === 'menu' && c.pos.z > 2250) { c.place(center(1215), 1215, headingAt(1215), 15); this.herd.reset(1200, 'full', false); this.world.dust.clear(); this.cut = true; }
    if (this.mode === 'finish' && c.pos.z > 6000) c.place(center(5450), 5450, headingAt(5450), 18);
    this.fx.cam.copy(this.camPos);
    const focus = this.mode === 'intro' && this.t < 5.4 ? 20 : c.pos.z;
    this.herd.update(dt, { cars: this.racers.map((r) => r.car), focus, cam: this.camPos, time: this.time + this.t, fury: this.fury, race: this.race, chargers: this.mode === 'race' && this.time > 7, player: 0 }, this.bisonR);
    this.fx.trail(dt, this.herd, c.pos.z, c.pos.x);
    this.press(c);
    if (this.mode === 'intro') this.introCam(dt); else if (this.mode === 'menu') this.menuCam(dt); else if (this.mode === 'finish') this.finishCam(dt); else this.chaseCam(dt);
    const p = this.camLook;
    this.fx.ground(dt, c.pos.x, c.pos.z, c.v.x, c.v.z, this.mode === 'intro' && this.t < 2.7 ? 0 : this.herd.rumble);
    const calm = this.mode === 'intro' && this.t < 2.7;
    this.sound.update(dt, { rumble: calm ? 0 : this.herd.rumble, speed: c.speed, throttle: Math.max(0, c.throttle), boost: c.boost, air: c.grounded === 0, slow: this.slow, engine: this.mode !== 'menu' && me.wreck <= 0 });
    const hd = headingAt(p.z);
    this.world.update(dt, this.mode === 'intro' && this.t < 5.4 ? p : c.pos, Math.sin(hd), Math.cos(hd), this.cam, this.camPos.z, this.cut ? 7 : 1);
  }
  /** Tells the grass who is standing on it. */
  private press(c: Vehicle) {
    const P = this.world.flora.press.value; P[0].set(c.pos.x, c.pos.z, 1.7, 1); let i = 1;
    for (const b of this.herd.list) { if (i >= P.length) break; if (b.state !== 'off' && b.dist < 22) P[i++].set(b.x, b.z, b.scale * 0.5, 1); }
    for (; i < P.length; i++) P[i].w = 0;
  }

  /* ================================================================ cameras */
  private aim(px: number, py: number, pz: number, lx: number, ly: number, lz: number, k: number, dt: number) {
    if (this.cut) { this.camPos.set(px, py, pz); this.camLook.set(lx, ly, lz); this.cut = false; }
    else { const f = 1 - Math.exp(-k * dt); this.camPos.lerp(v1.set(px, py, pz), f); this.camLook.lerp(v1.set(lx, ly, lz), f); }
    this.camPos.y = Math.max(this.camPos.y, height(this.camPos.x, this.camPos.z) + 0.55);
  }
  private chaseCam(dt: number) {
    const r = this.racers[0], c = r.car, sp = c.v.length(), p = this.post.params;
    const vy = sp > 7 ? Math.atan2(c.v.x, c.v.z) : c.yaw, want = c.loss > 0.3 ? vy : c.yaw + angDiff(c.yaw, vy) * 0.45;
    if (this.cut) { this.camYaw = c.yaw; this.fov = 62; }
    this.camYaw += angDiff(this.camYaw, want) * (1 - Math.exp(-(c.loss > 0.3 ? 2.2 : 6.2) * dt));
    const back = this.input.back && this.mode === 'race' ? -1 : 1, s = Math.sin(this.camYaw), k = Math.cos(this.camYaw), big = c.spec.l / 4.6;
    if (r.wreck > 0) { const a = this.t * 0.6; this.aim(c.pos.x + Math.sin(a) * 8, c.pos.y + 3, c.pos.z + Math.cos(a) * 8, c.pos.x, c.pos.y, c.pos.z, 3, dt); this.fov = damp(this.fov, 50, 3, dt); }
    else if (this.camView === 2 && back > 0) { this.cut = true; v1.copy(c.pos).addScaledVector(c.up, 0.62 * big).addScaledVector(c.fwd, 0.75 * big); v2.copy(v1).addScaledVector(c.fwd, 14).addScaledVector(c.up, -0.5); this.aim(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 60, dt); this.fov = damp(this.fov, 74 + sp * 0.24, 4, dt); }
    else {
      const d = (this.camView === 1 ? 8.8 : 6.1) * big + sp * 0.022 + (c.boost ? 0.9 : 0), h = (this.camView === 1 ? 3.7 : 2.35) * big, z = c.pos.z - k * d * back, mid = center(z), room = edge(z) + 0.6, x = clamp(c.pos.x - s * d * back, mid - room, mid + room);
      const ty = Math.max(c.pos.y + h, height(x, z) + 1.35);
      // position is rigid along the road (no rubber-banding at speed) but floats vertically
      const first = this.cut; this.cut = false;
      this.camPos.set(x, first ? ty : damp(this.camPos.y, ty, 7, dt), z); this.camLook.set(c.pos.x + s * 9 * back, first ? c.pos.y + 1 : damp(this.camLook.y, c.pos.y + 0.95, 11, dt), c.pos.z + k * 9 * back);
      this.fov = damp(this.fov, 60 + clamp(sp / 45) * 15 + (c.boost ? 9 : 0), 3.6, dt);
    }
    p.blur = damp(p.blur, clamp((sp - 20) / 32) * 0.42 + (c.boost ? 0.55 : 0), 5, dt);
  }
  private menuCam(dt: number) {
    const c = this.racers[0].car, hd = headingAt(c.pos.z);
    this.shotT -= dt;
    if (this.cut || this.shotT < 0) { if (!this.cut) this.shot = (this.shot + 1) % 4; this.shotT = 9; this.cut = true; }
    const u = 1 - this.shotT / 9, s = Math.sin(hd), k = Math.cos(hd), off = (f: number, l: number) => [c.pos.x + s * f + k * l, c.pos.z + k * f - s * l] as const;
    let P: readonly [number, number], y: number, L: readonly [number, number], fov = 40;
    if (this.showroom) { const a = this.t * 0.24 + 2.5, r = 7.4 * (c.spec.l / 4.6); P = [c.pos.x + Math.sin(a) * r, c.pos.z + Math.cos(a) * r]; y = 1.35; const rx = Math.cos(a), rz = -Math.sin(a); L = [c.pos.x + rx * 1.9, c.pos.z + rz * 1.9]; fov = 38; }
    else if (this.shot === 0) { P = off(15 - u * 4, -5.5); y = 1.5; L = off(-6, 1); fov = 36; } // ahead of the pack, looking back into the horns
    else if (this.shot === 1) { P = off(-13, 7 - u * 3); y = 3.4; L = off(16, -1); fov = 50; }
    else if (this.shot === 2) { P = off(-4 + u * 6, -14); y = 1.1; L = off(4 + u * 4, 2); fov = 34; }
    else { P = off(-26 + u * 10, 4); y = 15 - u * 3; L = off(24, 0); fov = 46; }
    const g = height(P[0], P[1]); this.aim(P[0], Math.max(g + y, c.pos.y - c.spec.comH + y * 0.6), P[1], L[0], c.pos.y + 0.5, L[1], 9, dt); this.fov = fov;
    this.post.params.blur = damp(this.post.params.blur, 0.06, 4, dt); this.post.params.letterbox = damp(this.post.params.letterbox, 0, 5, dt);
  }
  private introCam(dt: number) {
    const t = this.t, p = this.post.params;
    p.letterbox = damp(p.letterbox, t < 5.2 ? 1 : 0, 5, dt); p.blur = damp(p.blur, 0, 5, dt);
    if (t < 2.75) { // among the grazing herd
      const z = 46 + t * 1.1, x = center(z) + 17 - t * 0.5, g = height(x, z); this.aim(x, g + 1.15 + t * 0.12, z, x + 9, g + 1.3, z + 15, 60, dt); this.fov = 40;
    } else if (t < 5.4) { // the wave of panic, from above
      if (t - dt < 2.75 || this.shot !== 9) { this.cut = true; this.shot = 9; }
      const u = t - 2.75, z = -6 + u * 13, x = center(z) + 5; this.aim(x, height(x, z) + 5 + u * 3.4, z, center(z + 60) + 16, height(center(z + 60), z + 60) + 1, z + 60, 60, dt); this.fov = 52 - u * 2;
    } else { if (this.shot === 9) { this.cut = true; this.shot = 0; } const e = smooth(5.4, 7.6, t); this.chaseCam(dt); const c = this.racers[0].car; this.camPos.addScaledVector(c.left, (1 - e) * 7).addScaledVector(c.up, (1 - e) * 3 - (1 - e) * e * 4); }
  }
  private finishCam(dt: number) {
    const c = this.racers[0].car, a = this.t * 0.35 + 2.2; this.aim(c.pos.x + Math.sin(a) * 9, c.pos.y + 2.2, c.pos.z + Math.cos(a) * 9, c.pos.x, c.pos.y + 0.4, c.pos.z, this.t < 0.4 ? 60 : 9, dt); this.fov = damp(this.fov, 44, 2, dt); this.post.params.blur = damp(this.post.params.blur, 0, 3, dt); this.post.params.letterbox = damp(this.post.params.letterbox, 0.6, 2, dt);
  }

  /* ================================================================ motion lab */
  private stepLab(dt: number) {
    const L = this.lab, a = this.hero, hd = headingAt(a.z + 8);
    const goal: Record<Gait, number> = { Idle: 0, Graze: 0, Walk: 1.55, Trot: 4, Gallop: 13.6, Charge: 19, Drive: 0 };
    let want = goal[L.gait] * (L.legacy ? (L.gait === 'Gallop' || L.gait === 'Charge' ? 0.32 : 0.55) : 1), yr = 0;
    if (L.gait === 'Drive') { this.input.poll(); const n = this.input; want = n.throttle * (n.boost ? 18 : n.hand ? 1.6 : 9) - n.brake * 1.3; yr = n.steer * clamp(9 / Math.max(3.4, Math.abs(a.speed)), 0.4, 1.5); }
    else yr = clamp(angDiff(a.yaw, hd) * 2 - (a.x - center(a.z)) * 0.05, -0.7, 0.7);
    if (L.gait === 'Graze' || L.gait === 'Idle') yr *= smooth(0, 1, a.speed);
    a.legacy = L.legacy; a.charge = L.gait === 'Charge' || (L.gait === 'Drive' && this.input.boost) ? 1 : 0; a.graze = L.gait === 'Graze' && a.speed < 0.6 ? 1 : 0;
    const v0 = a.speed; a.speed = L.legacy ? want : a.speed + clamp(want - a.speed, -8 * dt, 6.5 * dt); a.accel = damp(a.accel, dt > 0 ? (a.speed - v0) / dt : 0, 6, dt);
    a.yawRate = damp(a.yawRate, yr, 7, dt); a.yaw += a.yawRate * dt; a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt;
    const lat = a.x - center(a.z), lim = half(a.z) - 6; if (Math.abs(lat) > lim) a.x = center(a.z) + Math.sign(lat) * lim;
    if (a.z > 5200) { a.z = 120; a.x = center(120); this.cut = true; } if (a.z < 20) a.z = 20;
    a.y = height(a.x, a.z); L.speed = a.speed;
    if (dt > 0) { a.update(dt, this.bisonR.data, 0, height, true); L.steps.push([a.down[2] ? 1 : 0, a.down[3] ? 1 : 0, a.down[0] ? 1 : 0, a.down[1] ? 1 : 0, dt]); if (L.steps.length > 260) L.steps.shift(); }
    this.bisonR.begin(); this.bisonR.add(0, a.matrix, { row: 0, tint: [1, 1, 1, 0], dust: 0.3, fury: 0 }, true); this.bisonR.end();
    this.bones.visible = L.bones; if (L.bones) this.drawBones(a);
    if (a.speed > 6 && Math.random() < dt * 5) this.world.dust.spawn(a.x, a.y + 0.4, a.z, a.speed * 0.2 * Math.sin(a.yaw), 1, a.speed * 0.2 * Math.cos(a.yaw), 2.6, 1.2, 5, 0.16);
    const y = a.yaw + L.yaw + Math.PI, cp = Math.cos(L.pitch), d = L.dist;
    if (this.cut) { this.camPos.set(a.x, a.y, a.z); this.cut = false; }
    const sm = 1 - Math.exp(-9 * Math.max(dt, 0.004)); this.camLook.set(a.x, damp(this.camLook.y || a.y + 1, a.y + 1.0, 8, dt), a.z);
    v1.set(a.x + Math.sin(y) * cp * d, a.y + 1.05 + Math.sin(L.pitch) * d, a.z + Math.cos(y) * cp * d); this.camPos.set(v1.x, lerp(this.camPos.y, v1.y, sm), v1.z); this.camPos.y = Math.max(this.camPos.y, height(v1.x, v1.z) + 0.3);
    this.fov = 36; const p = this.post.params; p.blur = 0; p.letterbox = damp(p.letterbox, 0, 5, dt);
    this.fx.cam.copy(this.camPos); this.fx.ground(dt, a.x, a.z, 0, 0, clamp(a.speed / 60)); this.fx.trauma = Math.min(this.fx.trauma, 0.12);
    this.sound.update(dt, { rumble: 0, speed: 0, throttle: 0, boost: false, air: false, slow: L.rate, engine: false });
    this.world.flora.press.value.forEach((v, i) => v.set(a.x, a.z, 1.4, i ? 0 : 1));
    this.world.update(dt, v2.set(a.x, a.y, a.z), Math.sin(hd), Math.cos(hd), this.cam, a.z, 3);
  }
  private drawBones(a: BisonAnimator) {
    const J = BisonAnimator.joints, at = this.bones.geometry.attributes.position as THREE.BufferAttribute, P = at.array as Float32Array, m = a.matrix;
    const par = [-1, 0, 1, 0, 3, 3, 5, 6, 6, 6, 6, 0, 3, 2, 13, 14, 2, 2, 3, 18, 19, 20, 21, 3, 23, 24, 25, 26, 2, 28, 29, 30, 2, 32, 33, 34];
    void REST; void B;
    for (let b = 0; b < NB; b++) for (let e = 0; e < 2; e++) { const k = (e && par[b] >= 0 ? par[b] : b) * 3, x = J[k], y = J[k + 1], z = J[k + 2], o = b * 6 + e * 3; P[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; }
    at.needsUpdate = true;
  }

  /* ================================================================ output */
  private draw(dt: number, raw: number) {
    const { cam, fx } = this, p = this.post.params;
    if (dt > 0) {
      const T = performance.now() * 0.001, tr = fx.trauma ** 2, rum = this.mode === 'race' || this.mode === 'intro' ? this.herd.rumble * (this.mode === 'intro' && this.t < 2.7 ? 0 : 1) : this.herd.rumble * 0.4 * (this.mode === 'lab' ? 0 : 1);
      const sh = (k: number, f: number) => noise2(T * f + k * 17.3, k * 9.1);
      cam.position.copy(this.camPos).add(fx.kick);
      cam.position.x += sh(1, 23) * (tr * 0.5 + rum * 0.022); cam.position.y += sh(2, 27) * (tr * 0.45 + rum * 0.05); cam.position.z += sh(3, 21) * (tr * 0.4 + rum * 0.02);
      cam.up.set(0, 1, 0); cam.lookAt(this.camLook);
      const c = this.racers[0]?.car, roll = this.mode === 'race' && c ? clamp(c.w.y * c.speed * 0.0011, -0.05, 0.05) : 0;
      cam.rotateZ(roll + sh(4, 19) * (tr * 0.07 + rum * 0.003)); cam.rotateX(sh(5, 25) * (tr * 0.045 + rum * 0.0035)); cam.rotateY(sh(6, 22) * tr * 0.045);
      // the menu keeps its left third free for the title, so slide the whole picture right and up
      const wide = this.w > 768, ox = this.mode === 'menu' && wide ? -0.17 : 0, oy = this.mode === 'menu' ? (wide ? 0.09 : 0.24) : this.mode === 'lab' ? (wide ? 0.09 : 0.2) : 0;
      if (ox || oy) { if (!cam.view?.enabled || cam.view.offsetX !== ox * this.w || cam.view.offsetY !== oy * this.h) cam.setViewOffset(this.w, this.h, ox * this.w, oy * this.h, this.w, this.h); } else if (cam.view?.enabled) cam.clearViewOffset();
      if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
      fx.camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
      p.aberration = damp(p.aberration, tr * 1.3 + (c?.boost ? 0.16 : 0), 9, raw); p.dirt = fx.lens * 0.55; p.hurt = fx.hurt; p.slow = damp(p.slow, this.mode === 'race' ? 1 - this.slow : 0, 9, raw); p.fade = this.t < 0.45 && this.mode !== 'race' ? 1 - this.t / 0.45 : 0;
    }
    cam.updateMatrixWorld();
    this.bisonR.uniforms.uSunV.value.copy(SUN).transformDirection(cam.matrixWorldInverse);
    this.syncHud();
    this.post.render(this.world.scene, cam, this.world.dust, dt);
  }
  private syncHud() {
    const h = this.hud, me = this.racers[0]; h.fps = this.fpsAvg; h.bison = this.bisonR.visible;
    if (!me) return;
    h.speed = me.car.speed * 3.6; h.nerve = this.nerve; h.boost = me.car.boost; h.health = clamp(me.health, 0, 100); h.lives = this.lives; h.score = Math.round(this.score); h.combo = this.combo; h.comboT = clamp(this.comboT / 2.6); h.fury = this.fury; h.time = this.time; h.horn = clamp(1 - this.hornCd / 3.6); h.rumble = this.herd.rumble;
    h.place = this.mode === 'race' ? this.placing() : h.place; h.racers = this.racers.length; h.act = Math.max(0, this.act); h.progress = clamp(me.car.pos.z / FINISH_Z); h.rivals = this.racers.slice(1).map((r) => clamp(r.car.pos.z / FINISH_Z));
    h.markers = [];
    if (this.mode !== 'race') return;
    for (const b of this.herd.list) {
      const l = threatLevel(b); if (l <= 0 || b.target !== 0) continue;
      v1.set(b.x, height(b.x, b.z) + b.scale * 0.78, b.z); const d = Math.hypot(b.x - me.car.pos.x, b.z - me.car.pos.z);
      v2.copy(v1).applyMatrix4(this.cam.matrixWorldInverse); const front = v2.z < -0.5; v1.project(this.cam);
      const off = !front || Math.abs(v1.x) > 0.94 || Math.abs(v1.y) > 0.9; let x = v1.x, y = v1.y;
      if (off) { const a = Math.atan2(front ? v1.y : -0.35, v2.x); x = Math.cos(a) * 0.86; y = Math.sin(a) * 0.62; if (!front) y = -0.62; }
      h.markers.push({ x: (x * 0.5 + 0.5) * 100, y: (0.5 - y * 0.5) * 100, ang: Math.atan2(v2.x, -v2.z), off, level: l, d, alpha: b.alpha });
    }
  }
  /** Deterministic stepping for tests and captures. */
  advance(seconds: number, h = 1 / 60) { const d = this.draw; this.draw = () => {}; for (let t = 0; t < seconds; t += h) this.step(h); this.draw = d; this.step(h); return { z: this.racers[0]?.car.pos.z, mode: this.mode }; }
  get debug() { return { herd: this.herd, racers: this.racers, world: this.world, cam: this.cam, r: this.r, post: this.post, fx: this.fx, tau: TAU }; }
}
