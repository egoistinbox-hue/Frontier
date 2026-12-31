// The Stampede level: director, camera, scoring and the frame loop that ties the herd,
// vehicles, scenery and effects together.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../bison/gait';
import type { BisonAssets } from '../bison/renderer';
import { Sound } from './audio';
import { layProps, layRocks, makeGates, portal, type Gate } from './course';
import { Flora } from './flora';
import { Effects, Pal } from './fx';
import { Herd, type Member, type Rule } from './herd';
import { Input } from './input';
import type { Pipeline } from './post';
import { Props, type Mover } from './props';
import { Driver } from './rivals';
import { G, damp, rand, vn, type Quality } from './shared';
import { Sky } from './sky';
import { Fleet, Vehicle } from './vehicle';
import { ACTS, FINISH, World } from './world';

export type Phase = 'menu' | 'intro' | 'count' | 'run' | 'finish' | 'result';
export interface Toast { id: number; text: string; sub?: string; kind: 'good' | 'gold' | 'bad' | 'warn' | 'info'; at: number }
export interface Threat { angle: number; dist: number; stage: number; alpha: boolean }
export interface Result { place: number; time: number; score: number; grade: string; near: number; dodges: number; hits: number; gates: number; gateTotal: number; smashed: number; combo: number; top: number; air: number; best: boolean; act: number }
export interface Hud { phase: Phase; act: number; actAt: number; speed: number; boost: number; boosting: boolean; health: number; time: number; place: number; score: number; combo: number; comboT: number; draft: boolean; horn: number; heat: number; progress: number; rivals: { name: string; color: string; p: number }[]; threats: Threat[]; gate: { angle: number; dist: number } | null; count: number; toasts: Toast[]; hurt: number; caption: string; letterbox: boolean; wreck: number; herd: number; flip: boolean; wrong: boolean; slow: number; result: Result | null }

const RULES: Rule[] = [
  { dMin: -1, dMax: 40, speed: 16, chargers: 1, every: 7.5, warn: 1.25, exitAt: 1e9 },
  { dMin: -25, dMax: 25, speed: 14.8, chargers: 2, every: 7, warn: 1.15, exitAt: 1600 },
  { dMin: -17.5, dMax: 17.5, speed: 13, chargers: 1, every: 6.5, warn: 1.05, exitAt: 1600 },
  { dMin: -30, dMax: 30, speed: 17, chargers: 1, every: 8, warn: 1.1, exitAt: 1e9 },
];
const CREW = [{ name: 'YOU', paint: 0xc9471a, accent: 0xf2e3c4, number: '10' }, { name: 'VEGA', paint: 0x1f6f78, accent: 0xf0b63c, number: '27' }, { name: 'DUSTY', paint: 0xd8c08a, accent: 0x2b2a28, number: '04' }, { name: 'MARLOW', paint: 0x3b4631, accent: 0xe07a2c, number: '61' }];
const LANES = [-13, -21, -6, -29];
/** Animals sharing the road per act. Fixed, so difficulty never depends on graphics quality. */
const CROWD = [260, 150, 96, 140];
const V = () => new THREE.Vector3();
const a = V(), b = V(), n = V();
const wrapA = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

export class Game {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(60, 1.6, 0.3, 2600);
  readonly sky: Sky; readonly flora: Flora; readonly fx: Effects; readonly props: Props; readonly herd: Herd; readonly cars: Vehicle[]; readonly fleet: Fleet; readonly player: Vehicle; readonly drivers: Driver[]; readonly gates: Gate[]; readonly sound = new Sound(); readonly input = new Input();
  readonly hud: Hud = { phase: 'menu', act: 0, actAt: -99, speed: 0, boost: 0.5, boosting: false, health: 1, time: 0, place: 1, score: 0, combo: 0, comboT: 0, draft: false, horn: 1, heat: 0, progress: 0, rivals: [], threats: [], gate: null, count: 0, toasts: [], hurt: 0, caption: '', letterbox: false, wreck: 0, herd: 0, flip: false, wrong: false, slow: 1, result: null };
  get clock() { return this.real; }
  onPhase?: (p: Phase) => void; paused = false; view = 0; private phaseT = 0; private startAct = 0; private toastId = 0; private slowT = 0; private slowTo = 1; private scale = 1; private near = 0; private dodges = 0; private hits = 0; private gateHits = 0; private maxCombo = 0; private topSpeed = 0; private airBest = 0; private stuck = 0; private smashes = 0;
  private yaw = 0; private camPos = V(); private look = V(); private trauma = 0; private bounce = 0; private bounceV = 0; private fov = 60; private acc: number[] = [0, 0, 0, 0]; private marks: THREE.Mesh[] = []; private movers: Mover[] = []; private banner: THREE.Object3D | undefined; private alphaT = 0; private hornCool = 0; private stormT = 14; private cine = V(); private cineT = 0; private cineKind = 0; private focusM: Member | null = null; private struck = false; private bannerDown = false; private real = 0; private readonly steady = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;

  constructor(readonly world: World, assets: BisonAssets, private pipe: Pipeline, renderer: THREE.WebGLRenderer, readonly q: Quality) {
    const s = this.scene; this.sky = new Sky(renderer, q.shadow); s.add(this.sky.dome, this.sky.sun, this.sky.sun.target, this.sky.hemi, world.group); s.environment = this.sky.env; s.environmentIntensity = 0.72;
    this.fx = new Effects(q.particles); this.props = new Props(world, this.fx); layProps(world, this.props); this.herd = new Herd(assets, q.herd, world, this.fx, this.props, { low: 0, medium: 7, high: 11, ultra: 16 }[q.tier]); this.herd.rocks = layRocks(world, s); this.herd.renderer.range = q.soft ? [0, 14, 42] : { low: [8, 22, 60], medium: [12, 32, 90], high: [15, 40, 110], ultra: [22, 60, 150] }[q.tier]; this.flora = new Flora(world, q.grass);
    const arch = portal(world); this.banner = arch.getObjectByName('banner'); s.add(arch, this.props.group, this.herd.renderer.group, this.flora.group, this.fx.clods.mesh, this.fx.marks.mesh); this.gates = makeGates(world, s);
    this.cars = CREW.map((c, i) => new Vehicle(c.name, c, i)); this.player = this.cars[0]; this.fleet = new Fleet(this.cars); s.add(this.fleet.group); this.drivers = [1, 2, 3].map((i) => new Driver(this.cars[i], LANES[i], 1.6 - i * 0.45));
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.12), transparent: true, depthTest: false })); m.renderOrder = 20; m.visible = false; s.add(m); this.marks.push(m); }
    this.wire(); this.menu();
  }

  // ---- event wiring ------------------------------------------------------------------------
  private pan(x: number, z: number) { const c = this.camera; a.set(x - c.position.x, 0, z - c.position.z).normalize(); b.set(1, 0, 0).applyQuaternion(c.quaternion); return clamp(a.dot(b)) * 0.9 + Math.min(0, a.dot(b)) * 0.9; }
  private away(x: number, z: number) { return Math.hypot(x - this.camera.position.x, z - this.camera.position.z); }
  private wire() {
    const P = this.player, S = this.sound;
    this.herd.events = {
      warn: (m, v) => { const d = this.away(m.b.x, m.b.z); S.bellow(d * (v === P ? 0.55 : 1), this.pan(m.b.x, m.b.z), m.role === 'alpha'); this.fx.snort(m.b.headX, m.b.headY - 0.2, m.b.headZ, m.vx, m.vz); if (v === P && m.role === 'alpha' && this.hud.phase === 'run') this.toast('THE ALPHA HAS YOU', 'Break his line', 'warn'); },
      charge: (m, v) => { this.fx.burst(m.b.x, m.b.y, m.b.z, m.vx, m.vz, 0.7); if (v === P) S.snort(6, this.pan(m.b.x, m.b.z)); },
      strike: (m, v, dv, at) => {
        const d = this.away(at.x, at.z); S.hit(dv, this.pan(at.x, at.z)); if (d < 90) { this.fx.sparks(at.x, at.y, at.z, v.vel.x, v.vel.z, 16); this.fx.burst(at.x, this.world.height(at.x, at.z), at.z, m.vx, m.vz, 1.5); }
        v.crumple(at, n.set(m.vx, 0.5, m.vz), clamp(0.10 + dv * 0.018, 0.1, 0.34)); this.damage(v, 0.10 + dv * 0.013);
        if (v === P) { this.hits++; this.breakCombo(); this.hud.hurt = 1; this.trauma = 1; this.slow(0.32, 0.42); this.herd.calm(7, v); this.toast(m.role === 'alpha' ? 'GORED' : 'HOOKED', 'Counter-steer out of the spin', 'bad'); this.input.rumble(1, 1, 420); } else if (d < 70) { this.trauma = Math.max(this.trauma, 0.4); this.toast(`${v.name} GOT HOOKED`, undefined, 'info'); }
      },
      bump: (m, v, dv, at) => { const d = this.away(at.x, at.z); S.hit(dv * 0.7, this.pan(at.x, at.z)); if (dv > 2) v.crumple(at, n.set(at.x - m.b.x, 0, at.z - m.b.z).negate(), clamp(dv * 0.014, 0.03, 0.2)); if (d < 70) this.fx.burst(at.x, this.world.height(at.x, at.z), at.z, m.vx, m.vz, clamp(dv * 0.12, 0.2, 0.9)); this.damage(v, clamp(dv - 1.5, 0, 9) * 0.014); if (v === P) { this.trauma = Math.max(this.trauma, clamp(dv * 0.11, 0.15, 0.8)); if (dv > 2) this.breakCombo(); if (dv > 5) this.hud.hurt = 0.7; this.input.rumble(clamp(dv * 0.1), 0.4, 160); } },
      dodge: (m, v, gap) => { if (v !== P || this.hud.phase !== 'run') return; this.dodges++; this.points(gap < 4.4 ? 400 : 250); this.fill(0.30); this.toast(gap < 4.4 ? 'MATADOR' : 'DODGED', gap < 4.4 ? 'He missed you by inches' : undefined, 'gold'); S.whoosh(0.5, this.pan(m.b.x, m.b.z)); S.chime([523, 784, 1046], 0.10); if (gap < 4.4) this.slow(0.42, 0.32); },
      near: (m, v, gap, closing) => { if (v !== P || this.hud.phase !== 'run' || v.spin > 0) return; this.near++; const p = Math.round((40 + closing * 3) * (gap < 0.8 ? 1.6 : 1)); this.points(p); this.fill(0.045); S.whoosh(clamp(closing / 40, 0.12, 0.5), this.pan(m.b.x, m.b.z)); if (gap < 0.7) this.toast('CLOSE SHAVE', undefined, 'good'); },
      hoof: (x, _y, z, p, d) => { if (d < 48) { S.hoof(d, this.pan(x, z), p); this.bounceV -= 0.36 * p / (1 + (d / 6.5) ** 2); } },
      leap: (m) => { if (this.away(m.b.x, m.b.z) < 80) this.fx.burst(m.b.x, m.b.y, m.b.z, m.vx * 0.4, m.vz * 0.4, 0.45); },
      tumble: (m) => { const d = this.away(m.b.x, m.b.z); this.fx.burst(m.b.x, m.b.y, m.b.z, m.vx, m.vz, 1.3); S.bellow(d, this.pan(m.b.x, m.b.z)); S.thud(1, d, 0); if (d < 60) this.trauma = Math.max(this.trauma, 0.3); },
    };
    this.props.onBreak = (g, m, power) => { const d = this.away(g.x, g.z); S.crash(power, d, this.pan(g.x, g.z)); if (m.id === -1 && this.hud.phase === 'run') { this.smashes++; this.points(g.type === 'fence' ? 15 : 40, false); } if (d < 40) this.trauma = Math.max(this.trauma, 0.16 * power / (1 + d / 14)); if (g.type === 'barrels' && d < 90) this.fx.dust.emit(g.x, this.world.height(g.x, g.z) + 0.8, g.z, rand(-1, 1), 2, rand(-1, 1), 1.4, 0.5, 2.6, 0.5, Pal.Straw, 0.5); };
    this.props.onThud = (x, _y, z, p) => { const d = this.away(x, z); S.thud(p, d, this.pan(x, z)); if (d < 30) this.trauma = Math.max(this.trauma, p * 0.25); };
  }
  private toast(text: string, sub: string | undefined, kind: Toast['kind']) { this.hud.toasts = [...this.hud.toasts.filter((t) => t.text !== text).slice(-2), { id: ++this.toastId, text, sub, kind, at: this.real }]; }
  private points(p: number, chain = true) { const h = this.hud; if (chain) { h.combo = Math.min(12, h.combo + 1); h.comboT = 1; this.maxCombo = Math.max(this.maxCombo, h.combo); } h.score += Math.round(p * (1 + Math.max(0, h.combo - 1) * 0.25)); }
  private fill(v: number) { this.hud.boost = clamp(this.hud.boost + v); }
  private breakCombo() { this.hud.combo = 0; this.hud.comboT = 0; }
  private slow(to: number, dur: number) { this.slowTo = to; this.slowT = dur; }
  private damage(v: Vehicle, d: number) { v.health = Math.max(0, v.health - d * (v === this.player ? 1 : 0.8)); if (v.health <= 0 && v.wreck <= 0) { v.wreck = 2.6; if (v === this.player) { this.toast('WRECKED', 'Field repair under way', 'bad'); this.trauma = 1; } const p = v.pos; for (let i = 0; i < 9; i++) this.fx.dust.emit(p.x, p.y + 0.6, p.z, rand(-3, 3), rand(2, 6), rand(-3, 3), rand(0.5, 1.1), 0.5, 2.8, 0.9, Pal.Fire, 0.8, 0, 1.5); this.sound.hit(7); } }

  // ---- phases ---------------------------------------------------------------------------------
  private set(p: Phase) { this.hud.phase = p; this.phaseT = 0; this.onPhase?.(p); }
  menu() {
    this.cleanup(); this.set('menu'); this.hud.letterbox = false; for (const v of this.cars) v.root.visible = false; this.herd.rule = { ...RULES[0], dMin: -18, dMax: 24, chargers: 0 }; const z0 = 120;
    this.herd.members.forEach((m) => this.herd.place(m, z0 + rand(-60, 90), rand(-18, 24), 1, 'run', 14.5)); this.focusM = null; this.cine.set(0, 0, z0); this.herd.ghostBand = [40, 100]; this.herd.ghostSpan = [-90, 290]; this.herd.ghostDir = 1; this.world.moveTrample(0, z0); this.world.update(this.world.center(z0), z0, 99); this.sound.update({ rpm: 0, load: 0, speed: 0, slip: 0, rumble: 0, water: 0, slow: 1, engine: false, music: 0 });
  }
  private cleanup() {
    const h = this.hud; Object.assign(h, { score: 0, combo: 0, comboT: 0, time: 0, health: 1, boost: 0.55, toasts: [], threats: [], hurt: 0, result: null, count: 0, caption: '', wreck: 0, place: 1, horn: 1, heat: 0, gate: null });
    this.props.reset(); this.herd.clear(); this.near = this.dodges = this.hits = this.gateHits = this.maxCombo = this.topSpeed = this.airBest = this.smashes = 0; this.trauma = 0; this.slowT = 0; this.scale = 1; this.alphaT = 0; this.struck = false; this.stuck = 0; this.bannerDown = false; if (this.banner) { this.banner.visible = true; this.banner.rotation.x = 0; }
    for (const g of this.gates) { g.hit = g.missed = false; g.beam.visible = true; g.group.visible = true; } for (const v of this.cars) { v.repair(); v.root.visible = true; } for (const d of this.drivers) d.reset(); for (const m of this.marks) m.visible = false; this.herd.ghostBand = null;
  }
  start(act: number) {
    this.input.clear(); this.sound.start(); this.cleanup(); this.startAct = act; const H = this.herd, w = this.world, z0 = act === 0 ? -6 : ACTS[act].z0 + 8; this.hud.act = act; H.rule = { ...RULES[act], chargers: 0 };
    this.cars.forEach((v, i) => { const d = act === 0 ? LANES[i] : [-4, -9, 3, 8][i], z = z0 + (i === 0 ? 0 : [0, 5, -4, 8][i]); v.place(w.center(z) + d, z, w.heading(z), w, 0); });
    if (act === 0) {
      const spots: [number, number][] = []; for (const m of H.members) { let z = 0, d = 0; for (let k = 0; k < 24; k++) { z = rand(-42, 98); d = rand(3, 50); if (!spots.some((q) => Math.hypot(q[0] - z, (q[1] - d) * 1.3) < 4.2)) break; } spots.push([z, d]); H.place(m, z, d, 1, 'graze', 0); } H.ghostBand = null;
      // A big bull right by the opening camera.
      const hero = H.members.find((m) => m.role === 'bull') ?? H.members[1]; this.focusM = hero; H.place(hero, 8, 6, 1, 'graze', 0); hero.b.heading = 2.5; this.set('intro'); this.hud.letterbox = true;
    } else {
      H.members.forEach((m, i) => { if (i >= CROWD[act]) return; if (act === 1) H.place(m, z0 + rand(22, 235), rand(-24, 24), 1, 'run', 14); else if (act === 2) H.place(m, z0 + rand(125, 335), rand(-17, 17), -1, 'run', 13); else this.spawnChase(m, z0); }); this.set('count'); this.hud.letterbox = false; if (act === 3) this.placeAlpha();
    }
    this.yaw = w.heading(z0); w.moveTrample(this.player.pos.x, z0); w.update(this.player.pos.x, z0, 99); this.fx.dust.clear(); this.camPos.copy(this.player.pos).add(a.set(0, 3, -9)); this.look.copy(this.player.pos);
  }
  skip() { if (this.hud.phase === 'intro' && this.phaseT > 0.4) { if (!this.struck) this.panicStart(); this.set('count'); this.hud.letterbox = false; this.hud.caption = ''; } }
  private panicStart() { this.struck = true; this.sky.strike(new THREE.Vector3(-0.62, 0.15, 0.78)); this.sound.thunder(1.1); this.trauma = 0.7; this.herd.alarm(this.world.center(-60) - 20, -70, 62); }
  private go() { this.set('run'); this.hud.count = 0; this.hud.actAt = this.real + 0.9; this.herd.rule = { ...RULES[this.hud.act] }; this.toast('RIDE', undefined, 'gold'); this.sound.chime([392, 523, 784, 1046], 0.12, 0.05); if (this.startAct > 0) for (const v of this.cars) v.vel.addScaledVector(v.D, 10); }

  // ---- herd streaming ----------------------------------------------------------------------------
  private band() { const r = this.herd.rule, W = this.world.half(this.player.pos.z + 40) - 5; return [Math.max(r.dMin, -W), Math.min(r.dMax, W)] as const; }
  private spawnChase(m: Member, pz: number) { const back = Math.random() < 0.62; m.lane = Math.random(); if (back) { this.herd.place(m, pz - rand(40, 88), rand(-24, 24), 1, 'run', Math.max(11, this.player.speed)); m.chase = true; } else { this.herd.place(m, pz + rand(95, 215), (Math.random() < 0.5 ? -1 : 1) * rand(9, 31), 1, 'run', 16); } }
  private placeAlpha() { const m = this.herd.alpha, z = 2672; this.herd.place(m, z, 1, -1, 'stand', 0); m.b.heading = this.world.heading(z) + Math.PI; m.b.alert = 0.5; m.b.tailUp = 1; this.alphaT = 0; }
  /** Distant columns: ridge-line runners first, then a river of backs filling the canyon ahead or behind. */
  private horizon(act: number, z: number) {
    const H = this.herd, W = this.world.half(z + 260) - 6; H.ghostDir = act === 2 ? -1 : 1;
    if (act === 0 && z < 780) { H.ghostBand = [57, 128]; H.ghostSpan = [-90, 290]; } else if (act < 2 && z < 1330) { H.ghostBand = [-W, W]; H.ghostSpan = [205, 400]; } else if (act === 2 && z < 2300) { H.ghostBand = [-W + 2, W - 2]; H.ghostSpan = [250, 470]; } else if (act === 3) { const b = this.world.half(z - 110) - 5; H.ghostBand = [-b, b]; H.ghostSpan = [-210, -88]; } else H.ghostBand = null;
  }
  private stream() {
    const H = this.herd, p = this.player.pos, act = this.hud.act, w = this.world, [d0, d1] = this.band(), chaseV = clamp(this.player.speed + 1.5, 15, 25.5), held = this.hud.phase === 'count'; let crowd = 0; for (const m of H.members) if (m.active) crowd++;
    for (const m of H.members) {
      if (m === H.alpha) { if (act < 3) m.active = false; continue; } const dz = m.b.z - p.z, d = m.b.x - w.center(m.b.z);
      if (m.active) {
        if (m.dir > 0 && act < 3 && m.b.z > 1600) m.exit = true; m.chaseV = m.chase ? (held ? (dz > -34 ? 2 : 11) : clamp(chaseV + (-10 - dz) * 0.16, 12, 26.5)) : 0; if (m.chase && dz > 6) m.chaseV = 17;
        const far = m.dir > 0 ? (dz < (act === 3 ? -95 : -44) || dz > 245) : dz < -34 || dz > 345; if (far || (m.exit && (d > 74 || m.b.z > 1835)) || Math.abs(d) > w.half(m.b.z, d > 0 ? 1 : -1) + 22) m.active = false;
      }
      if (m.active || crowd >= CROWD[act]) continue; crowd++;
      if (act < 2 && p.z < 1545) { const z = p.z + rand(96, 215); if (z < 1590) { m.lane = Math.random(); H.place(m, z, rand(d0, d1), 1, 'run', 14.5); } }
      else if (act < 3) { const z = Math.max(p.z + rand(205, 325), 1850 + rand(0, 60)); if (z < 2600 && Math.random() < 0.25) { m.lane = Math.random(); H.place(m, z, rand(-17, 17), -1, 'run', 13); } }
      else if (act === 3 && p.z < FINISH - 60) this.spawnChase(m, p.z);
    }
    H.rule.speed = act < 2 ? clamp(this.player.speed * 0.70, RULES[act].speed - 1, 19.5) : RULES[act].speed; H.rule.dMin = Math.max(RULES[act].dMin, -w.half(p.z + 40) + 5); H.rule.dMax = Math.min(RULES[act].dMax, w.half(p.z + 40) - 5); this.horizon(act, p.z);
    // The alpha: stands his ground, charges head-on, then hunts you to the arch.
    if (act === 3 && this.hud.phase === 'run') {
      const m = H.alpha; if (!m.active) { H.place(m, p.z - 42, rand(-8, 8), 1, 'run', 24); m.chase = true; } this.alphaT += 1 / 60; const D = Math.hypot(m.b.x - p.x, m.b.z - p.z);
      if (m.mode === 'stand') { if (D < 88 || p.z > m.b.z) { H.provoke(m, this.player); m.warnT = 0.7; this.alphaT = 0; } } else { if (m.mode === 'recover' && m.dir < 0) { m.dir = 1; m.chase = true; } m.chaseV = clamp(this.player.speed + 2.5 + (p.z - 11 - m.b.z) * 0.12, 14, 27); if (p.z - m.b.z > 95) m.active = false; if ((m.mode === 'run' || (m.mode === 'recover' && m.t > 1.6)) && this.alphaT > 8.5 && D < 38 && p.z < FINISH - 30 && this.player.spin <= 0 && this.player.speed > 15) { m.dir = 1; H.provoke(m, this.player); this.alphaT = 0; } }
    }
  }

  // ---- simulation ----------------------------------------------------------------------------------
  private control(dt: number) {
    const v = this.player, i = this.input, h = this.hud, run = h.phase === 'run'; if (run) { v.throttle = i.throttle; v.steer = i.steer; v.hand = i.hand; v.boost = i.boost && h.boost > 0.01 && v.throttle > 0; v.brake = 0; } else if (h.phase === 'finish' || h.phase === 'result') { const z = v.pos.z + 14, e = wrapA(Math.atan2(this.world.center(z) - v.pos.x, 14) - v.heading); v.steer = clamp(e * 2, -1, 1); v.throttle = h.phase === 'finish' ? 0.5 : 0; v.brake = h.phase === 'result' ? 0.5 : 0; v.boost = v.hand = false; } else { v.throttle = 0; v.brake = 1; v.boost = false; v.hand = true; v.steer = 0; v.rpm = damp(v.rpm, 0.25 + i.throttle * 0.6, 8, dt); }
    h.boosting = v.boost; if (v.boost) h.boost = Math.max(0, h.boost - dt * 0.27); else if (run) h.boost = Math.min(1, h.boost + dt * 0.014);
    this.hornCool -= dt; h.horn = clamp(1 - this.hornCool / 5.5); if (i.take('horn') && run && this.hornCool <= 0) { this.hornCool = 5.5; this.sound.horn(); this.herd.scare(v); this.toast('HERD PARTED', 'The bulls did not like that', 'info'); }
    if (i.take('camera')) this.view = (this.view + 1) % 4; if (i.take('reset') && run) { v.place(this.world.center(v.pos.z), v.pos.z, this.world.heading(v.pos.z), this.world, 9); this.breakCombo(); }
    const go = run || h.phase === 'finish' || h.phase === 'result'; for (const d of this.drivers) d.update(dt, this.world, this.herd, this.props, this.cars, v, go && d.v.pos.z < FINISH + 90);
  }
  private crashStatic(v: Vehicle) {
    for (const r of this.herd.rocks) { if (Math.abs(r.z - v.pos.z) > r.r + 4) continue; for (const o of [1.45, -1.4]) { const x = v.pos.x + v.D.x * o, z = v.pos.z + v.D.z * o, dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz), R = r.r + 0.92; if (d >= R || v.pos.y > this.world.height(r.x, r.z) + r.h + 1.1) continue; n.set(dx / (d || 1), 0, dz / (d || 1)); v.pos.addScaledVector(n, (R - d) * 0.7); a.copy(v.pos).addScaledVector(v.D, o).addScaledVector(n, -0.9); v.velocityAt(a, b); const vn2 = b.dot(n); if (vn2 >= 0) continue; const j = -vn2 * 1.28 / (1 / v.mass + 0.00035); v.impulse(b.copy(n).multiplyScalar(j).setY(j * 0.06), a); const dv = j / v.mass; if (dv > 2 && v.hitCool <= 0) { v.hitCool = 0.4; v.crumple(a, n, clamp(dv * 0.02, 0.04, 0.3)); this.damage(v, clamp(dv - 2, 0, 14) * 0.016); this.fx.sparks(a.x, a.y, a.z, v.vel.x, v.vel.z, 10); this.fx.burst(a.x, a.y - 0.4, a.z, 0, 0, clamp(dv * 0.1, 0.3, 1)); this.sound.hit(dv, this.pan(a.x, a.z)); if (v === this.player) { this.trauma = Math.max(this.trauma, clamp(dv * 0.1)); if (dv > 4) { this.breakCombo(); this.hud.hurt = 0.6; } } } } }
  }
  private crashCars() {
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const p = this.cars[i], q = this.cars[j]; if (p.pos.distanceToSquared(q.pos) > 36) continue; for (const o of [1.25, -1.25]) for (const u of [1.25, -1.25]) { n.copy(q.pos).addScaledVector(q.D, u).sub(p.pos).addScaledVector(p.D, -o); if (Math.abs(n.y) > 1.4) continue; n.y = 0; const d = n.length(); if (d >= 1.95 || d < 0.01) continue; n.divideScalar(d); const pen = 1.95 - d; p.pos.addScaledVector(n, -pen * 0.5); q.pos.addScaledVector(n, pen * 0.5); const rel = a.copy(p.vel).sub(q.vel).dot(n); if (rel <= 0) continue; const J = rel * 0.62 * p.mass; b.copy(p.pos).addScaledVector(p.D, o); p.impulse(a.copy(n).multiplyScalar(-J), b); b.copy(q.pos).addScaledVector(q.D, u); q.impulse(a.copy(n).multiplyScalar(J), b); if (rel > 3 && p.hitCool <= 0) { p.hitCool = 0.4; this.sound.hit(rel * 0.4, 0); this.fx.sparks(b.x, b.y, b.z, p.vel.x, p.vel.z, 8); if (i === 0) this.trauma = Math.max(this.trauma, 0.3); } } }
  }
  private step(dt: number) {
    const h = this.hud, p = this.player; this.control(dt); const cars = h.phase === 'menu' ? [] : this.cars;
    for (const v of cars) {
      for (let k = 0; k < 2; k++) v.step(dt / 2, this.world); this.crashStatic(v); if (v.wreck > 0) { v.wreck -= dt; if (v.wreck <= 0) { v.repair(false); v.health = 0.65; if (v === p) this.toast('BACK IN IT', undefined, 'good'); } }
      if (v.landed > 0) { const air = v.landed; v.landed = 0; const d = this.away(v.pos.x, v.pos.z); if (d < 80) { this.fx.burst(v.pos.x, v.pos.y - 0.7, v.pos.z, v.vel.x, v.vel.z, clamp(air, 0.4, 1.2)); this.sound.thud(clamp(air), d, 0); } if (v === p && h.phase === 'run') { this.trauma = Math.max(this.trauma, clamp(air * 0.5)); this.airBest = Math.max(this.airBest, air); if (air > 0.75 && v.spin <= 0) { this.points(Math.round(air * 140)); this.toast(`AIR ${air.toFixed(1)}s`, undefined, 'good'); this.fill(0.08); } } }
    }
    if (cars.length) this.crashCars(); this.herd.update(dt, cars, p);
    const M = this.movers; M.length = 0; for (const m of this.herd.movers) M.push(m); cars.forEach((v, i) => M.push({ x: v.pos.x + v.D.x * 1.2, z: v.pos.z + v.D.z * 1.2, y: v.pos.y - 0.7, vx: v.vel.x, vz: v.vel.z, r: 1.12, mass: v.mass, id: -1 - i }));
    this.props.collide(M, h.phase === 'menu' ? this.cine.z : p.pos.z, dt, (m, g) => {
      if (m.id >= 0) { const q = this.herd.members[m.id]; q.b.speed *= 1 - clamp(g.mass / 2600, 0, 0.3); q.b.jolt(0.6, rand(-0.8, 0.8), rand(-0.5, 0.5)); return; }
      const v = this.cars[-1 - m.id], loss = clamp(g.mass / v.mass * 0.75, 0.01, 0.4); v.vel.multiplyScalar(1 - loss); v.ang.addScaledVector(v.U, rand(-1, 1) * loss * 2.4); a.copy(v.pos).addScaledVector(v.D, 2.1); if (g.mass > 80) { v.crumple(a, n.copy(v.D).negate(), loss * 0.4); this.damage(v, loss * 0.22); } if (v === p) { this.trauma = Math.max(this.trauma, 0.15 + loss); this.input.rumble(loss + 0.2, 0.3, 120); }
    });
    if (h.phase === 'run') this.rules(dt); if (h.phase !== 'menu' && h.phase !== 'intro') this.stream(); else if (h.phase === 'menu') this.attract(dt);
  }
  private rules(dt: number) {
    const h = this.hud, p = this.player, z = p.pos.z; h.time += dt; this.topSpeed = Math.max(this.topSpeed, p.speed); h.comboT = Math.max(0, h.comboT - dt / 3.6); if (h.comboT <= 0) h.combo = 0;
    const act = ACTS.reduce((k, c, i) => (z >= c.z0 ? i : k), 0); if (act > h.act) { h.act = act; h.actAt = this.real; this.herd.rule = { ...RULES[act] }; this.sky.strike(); this.sound.thunder(0.7); this.herd.scare(p, 0); if (act === 3) this.placeAlpha(); }
    // Running shoulder to shoulder with the herd feeds the boost.
    let c = 0; for (const m of this.herd.members) if (m.active && m.dir > 0 && m.b.speed > 9) { const d = Math.hypot(m.b.x - p.pos.x, m.b.z - p.pos.z); if (d < 7.5) c++; } h.draft = c >= 2 && p.speed > 11; p.power = h.draft ? 1.12 : 1; p.top = h.draft ? 33 : 31; if (h.draft) { this.fill(dt * 0.065); h.score += Math.round(dt * 60) ? Math.round(dt * 60 * 1.2) : 1; }
    for (const g of this.gates) if (!g.hit && !g.missed && z > g.z) { const d = Math.abs(p.pos.x - (g.x + (z - g.z) * this.world.slope(g.z))); if (d < g.w + 0.4 && z - g.z < 6) { g.hit = true; g.beam.visible = false; this.gateHits++; this.points(200); this.fill(0.22); p.health = Math.min(1, p.health + 0.12); this.toast('BEACON', '+boost  +repair', 'good'); this.sound.chime([659, 988], 0.12, 0.06); } else { g.missed = true; g.beam.visible = false; } }
    h.place = 1 + this.cars.filter((v) => v !== p && v.pos.z > z).length; p.health = Math.min(1, p.health + dt * 0.004);
    h.wrong = p.forward > 5 && p.D.z < -0.35 && p.spin <= 0; if (p.speed < 1.4 && Math.abs(p.throttle) > 0.4 && p.wreck <= 0) { this.stuck += dt; h.flip = this.stuck > 1.6; if (this.stuck > 4) { this.stuck = 0; p.place(this.world.center(z + 3), z + 3, this.world.heading(z + 3), this.world, 8); } } else { this.stuck = 0; h.flip = false; }
    if ((this.stormT -= dt) <= 0) { this.stormT = rand(13, 26); this.sky.strike(); this.sound.thunder(rand(0.25, 0.5)); }
    if (z > FINISH) { this.set('finish'); this.slow(0.34, 1.5); h.letterbox = true; this.sound.chime([523, 659, 784, 1046, 1318], 0.14, 0.09); this.cine.set(this.world.center(FINISH + 34) - 9, 0, FINISH + 34); }
  }
  private finish() {
    const h = this.hud, bonus = [6000, 3500, 1500, 0][h.place - 1], score = Math.max(0, h.score + bonus + Math.round(this.player.health * 1000) - this.hits * 400), k = this.startAct === 0 ? 1 : (FINISH - ACTS[this.startAct].z0) / FINISH + 0.12, s = score / k, grade = s > 25000 ? 'S' : s > 16500 ? 'A' : s > 9500 ? 'B' : 'C'; const key = `stampede.best.${this.startAct}`; let best = false; try { const old = Number(localStorage.getItem(key) ?? 0); best = score > old; if (best) localStorage.setItem(key, String(score)); } catch { /* private mode */ }
    h.result = { place: h.place, time: h.time, score, grade, near: this.near, dodges: this.dodges, hits: this.hits, gates: this.gateHits, gateTotal: this.gates.filter((g) => g.z > ACTS[this.startAct].z0).length, smashed: this.props.broken, combo: this.maxCombo, top: this.topSpeed * 3.6, air: this.airBest, best, act: this.startAct }; h.letterbox = false; this.set('result');
  }
  private attract(dt: number) {
    const H = this.herd, w = this.world; this.cine.z += 14.6 * dt; if (this.cine.z > 1180) { this.cine.z = 120; for (const m of H.members) H.place(m, 120 + rand(-60, 90), rand(-18, 24), 1, 'run', 14.5); this.fx.dust.clear(); this.props.reset(); this.focusM = null; this.cineT = 0; } const z = this.cine.z; this.cine.x = w.center(z);
    for (const m of H.members) { const dz = m.b.z - z; if (dz < -75) H.place(m, z + rand(60, 100), rand(-18, 24), 1, 'run', 14.5); else if (dz > 120) m.b.speed *= 0.995; } this.herd.rule.dMin = Math.max(-18, -w.half(z) + 6); this.herd.rule.dMax = Math.min(24, w.half(z) - 6);
  }

  // ---- presentation --------------------------------------------------------------------------------
  private wheelFx(dt: number) {
    this.cars.forEach((v, i) => {
      if (!v.root.visible) return; const d = this.away(v.pos.x, v.pos.z); if (d > 170) return; const sp = v.speed, yaw = Math.atan2(v.vel.x, v.vel.z); let slip = 0, wet = 0;
      for (const w of v.wheels) { if (!w.ground) { w.trackX = 0; continue; } slip = Math.max(slip, w.slip); wet = Math.max(wet, w.water); if (d < 70) { const m = Math.hypot(w.px - w.trackX, w.pz - w.trackZ); if (!w.trackX || m > 4) { w.trackX = w.px; w.trackZ = w.pz; } else if (m > 0.62) { const mx = (w.px + w.trackX) / 2, mz = (w.pz + w.trackZ) / 2; this.fx.track(mx, this.world.height(mx, mz), mz, this.world.normal(mx, mz, n), Math.atan2(w.px - w.trackX, w.pz - w.trackZ), m * 0.55, 0.30 + w.slip * 0.4); this.world.trample(mx, mz, 0.16 + w.slip * 0.3, 0.4); w.trackX = w.px; w.trackZ = w.pz; } } }
      this.acc[i] += dt * (sp > 3 ? sp * 0.75 + slip * 46 : slip * 40) * this.fx.amount; let guard = 0;
      while (this.acc[i] > 1 && guard++ < 8) { this.acc[i] -= 1; const w = v.wheels[Math.random() < 0.72 ? 2 + (Math.random() * 2 | 0) : Math.random() * 2 | 0]; if (!w.ground) continue; if (w.water > 0.06) { this.fx.splash(w.px, w.py + w.water, w.pz, v.vel.x * 0.5, v.vel.z * 0.5, clamp(sp / 16, 0.3, 1.1)); continue; } this.fx.dust.emit(w.px, w.py + 0.18, w.pz, v.vel.x * 0.22 - v.D.x * slip * 5 + rand(-1, 1), rand(0.4, 1.5) + slip * 1.2, v.vel.z * 0.22 - v.D.z * slip * 5 + rand(-1, 1), rand(1.0, 2.4), 0.30, rand(1.5, 3.1) + slip, 0.20 + slip * 0.20, Pal.Dust, 0.4, 0, 1.7); if (Math.random() < 0.25 + slip) this.fx.clods.emit(w.px, w.py + 0.1, w.pz, -v.D.x * rand(1, 7) * (0.3 + slip) + v.vel.x * 0.3 + rand(-1.2, 1.2), rand(1.5, 5), -v.D.z * rand(1, 7) * (0.3 + slip) + v.vel.z * 0.3 + rand(-1.2, 1.2), rand(0.012, 0.045), w.py, 1); }
      if (v.scrape && sp > 4 && Math.random() < 0.5) { this.fx.sparks(v.pos.x, v.pos.y - 0.2, v.pos.z, v.vel.x, v.vel.z, 2); this.fx.burst(v.pos.x, v.pos.y - 0.6, v.pos.z, v.vel.x, v.vel.z, 0.22); }
      if (v.health < 0.4 || v.wreck > 0) { if (Math.random() < dt * (v.wreck > 0 ? 34 : 13)) { a.copy(v.pos).addScaledVector(v.D, 1.5).addScaledVector(v.U, 0.55); this.fx.dust.emit(a.x, a.y, a.z, v.vel.x * 0.4, 1.6, v.vel.z * 0.4, rand(1, 2), 0.25, rand(1.2, 2.4), 0.55, Pal.Smoke, 1.2, 0, 1.2); } }
      if (v.boost) { a.copy(v.pos).addScaledVector(v.D, -2.35).addScaledVector(v.U, -0.05); if (Math.random() < dt * 60) this.fx.dust.emit(a.x + v.L.x * 0.32, a.y, a.z + v.L.z * 0.32, v.vel.x * 0.75, 0.2, v.vel.z * 0.75, 0.16, 0.14, 0.4, 0.9, Pal.Fire, 0, 0, 1); }
      void yaw;
    });
  }
  private rig(dt: number, raw: number) {
    const h = this.hud, c = this.camera, p = this.player, w = this.world, ph = h.phase; let fov = 60; this.cineT += raw; const T = this.cineT; let shake = this.steady;
    const free = (x: number, y: number, z: number, lx: number, ly: number, lz: number, k = 99) => { a.set(x, Math.max(y, w.height(x, z) + 0.35), z); b.set(lx, ly, lz); const e = k > 50 ? 1 : 1 - Math.exp(-raw * k); this.camPos.lerp(a, e); this.look.lerp(b, e); };
    if (ph === 'menu') {
      // Tracking shots from inside the stampede.
      const len = 9; if (!this.focusM || !this.focusM.active || T > len) { this.cineT = 0; this.cineKind = (this.cineKind + 1) % 4; const run = this.herd.members.filter((m) => m.active && Math.abs(m.b.z - this.cine.z) < 40 && m.role !== 'young'); this.focusM = run[(Math.random() * run.length) | 0] ?? this.herd.members[0]; this.camPos.set(0, 0, 0); }
      const m = this.focusM, B = m.b, t = this.cineT / len, k = this.cineKind, hd = w.heading(B.z), f = (d: number, l: number) => [B.x + Math.sin(hd) * d + Math.cos(hd) * l, B.z + Math.cos(hd) * d - Math.sin(hd) * l] as const; const first = this.camPos.lengthSq() === 0;
      if (k === 0) { const [x, z] = f(mix(5.5, 3.2, t), mix(-5.4, -4.2, t)); free(x, w.height(x, z) + 0.75, z, B.x, B.y + 1.15 * B.scale, B.z, first ? 99 : 7); fov = 44; }
      else if (k === 1) { const [x, z] = f(mix(17, 11, t), mix(-3, 4, t)); free(x, w.height(x, z) + 1.0, z, B.x, B.y + 1.2, B.z, first ? 99 : 6); fov = 36; }
      else if (k === 2) { const [x, z] = f(mix(-14, -9, t), mix(-10, -6, t)), [lx, lz] = f(16, 6); free(x, w.height(x, z) + mix(7.5, 4.2, t), z, lx, w.height(lx, lz) + 1, lz, first ? 99 : 5); fov = 56; }
      else { const [x, z] = f(mix(-1.5, 2.6, t), 4.1); free(x, w.height(x, z) + 1.35, z, B.headX || B.x, (B.headY || 1.3) - 0.15, B.headZ || B.z, first ? 99 : 9); fov = 40; } shake *= 1.4;
    } else if (ph === 'intro') {
      const t = this.phaseT, m = this.focusM ?? this.herd.members[1], B = m.b;
      if (t < 3.5) { const k = smooth(0, 3.5, t), x = B.x - mix(4.4, 3.2, k), z = B.z - mix(4.6, 2.2, k); free(x, w.height(x, z) + mix(0.42, 0.72, k), z, mix(B.x, B.headX || B.x, 0.7), B.y + mix(0.75, 0.95, k), mix(B.z, B.headZ || B.z, 0.7)); fov = 38; }
      else if (t < 6.4) { const k = smooth(3.5, 6.4, t), z = mix(-46, -32, k), x = w.center(z) + mix(2, -6, k); free(x, w.height(x, z) + mix(10, 6.5, k), z, w.center(46) + mix(26, 12, k), w.height(20, 46) + 1, 46); fov = 50; }
      else { const k = smooth(6.4, 8.6, t); free(p.pos.x + mix(5.6, 0.5, k), p.pos.y + mix(0.6, 2.4, k), p.pos.z + mix(4.6, -8, k), p.pos.x, p.pos.y + mix(0.4, 0.8, k), p.pos.z + mix(0, 6, k)); fov = mix(42, 60, k); }
    } else if (ph === 'finish' || ph === 'result') {
      const k = smooth(0, 4, this.phaseT), z = FINISH + mix(30, 40, k), x = w.center(z) + mix(-11, -5, k); free(x, w.height(x, z) + mix(1.1, 3.8, k), z, mix(p.pos.x, w.center(FINISH), k), w.height(w.center(FINISH), FINISH) + mix(1.4, 5, k), mix(p.pos.z, FINISH, k), this.phaseT < 0.05 ? 99 : 4); fov = 46;
    } else {
      const sp = p.speed, vel = sp > 4 ? Math.atan2(p.vel.x, p.vel.z) : p.heading, spin = p.spin > 0 ? 1 : 0.42, back = this.input.back ? Math.PI : 0; let want = p.heading + wrapA(vel - p.heading) * spin; if (p.U.y < 0.4) want = vel; this.yaw += wrapA(want - this.yaw) * (1 - Math.exp(-raw * (p.spin > 0 ? 3.2 : 6.2))); const y = this.yaw + back, v = this.view;
      const dist = (v === 1 ? 10.5 : v === 2 ? -0.35 : v === 3 ? 6.4 : 7.5) + (h.boosting ? 1.0 : 0) + sp * 0.03, hh = v === 1 ? 4.4 : v === 2 ? 1.28 : v === 3 ? 1.1 : 2.9, side = v === 3 ? 4.6 : 0;
      if (v === 2) { a.copy(p.pos).addScaledVector(p.U, 0.72).addScaledVector(p.D, 0.55); this.camPos.copy(a); this.look.copy(a).addScaledVector(p.D, back ? -10 : 10).addScaledVector(p.U, -0.2); shake *= 0.7; }
      else { const x = p.pos.x - Math.sin(y) * dist + Math.cos(y) * side, z = p.pos.z - Math.cos(y) * dist - Math.sin(y) * side, gy = w.height(x, z); const ty = Math.max(p.pos.y - 0.7 + hh, gy + 1.05); this.camPos.x = x; this.camPos.z = z; this.camPos.y = Math.abs(this.camPos.y - ty) > 6 ? ty : damp(this.camPos.y, ty, 9, raw); a.set(p.pos.x + Math.sin(y) * 6, 0, p.pos.z + Math.cos(y) * 6); this.look.set(a.x, damp(this.look.y, p.pos.y + 0.75, 10, raw), a.z);
        for (const m of this.herd.members) if (m.active) { const d = Math.hypot(m.b.x - x, m.b.z - z); if (d < 2.6) this.camPos.y = Math.max(this.camPos.y, m.b.y + 1.5 + (2.6 - d) * 0.75 * m.b.scale); } }
      fov = 60 + clamp(sp / 34) * 11 + (h.boosting ? 9 : 0); if (this.herd.chargers) shake *= 1.1;
    }
    // Ground shake: hoof impacts drive a stiff spring, collisions add trauma.
    this.trauma = Math.max(0, this.trauma - raw * 1.5); const st = Math.min(raw, 0.033); this.bounceV += (-this.bounce * 2600 - this.bounceV * 22) * st; this.bounce = clamp(this.bounce + this.bounceV * st, -0.12, 0.12);
    const s = this.trauma * this.trauma * this.steady, r = clamp(this.herd.rumble * 0.011, 0, 0.085) * shake, q = this.real; c.position.copy(this.camPos); c.position.x += (vn(q * 23, 1) * r + vn(q * 31, 5) * s * 0.42); c.position.y += this.bounce * shake + vn(q * 27, 2) * r * 1.2 + vn(q * 29, 6) * s * 0.42; c.position.z += vn(q * 25, 3) * r;
    c.up.set(vn(q * 21, 8) * (s * 0.10 + r * 0.05), 1, 0); c.lookAt(this.look.x + vn(q * 19, 11) * s * 0.7, this.look.y + vn(q * 24, 12) * (s * 0.6 + r * 0.8), this.look.z); const fy = w.height(c.position.x, c.position.z) + 0.28; if (c.position.y < fy) c.position.y = fy;
    this.fov = damp(this.fov, fov, ph === 'run' || ph === 'count' ? 4.5 : 60, raw); c.fov = this.fov * (c.aspect < 1 ? 1.25 : 1); c.updateProjectionMatrix(); c.updateMatrixWorld(); void dt;
  }
  private report(raw: number) {
    const h = this.hud, p = this.player, c = this.camera; h.speed = p.speed * 3.6; h.health = p.health; h.wreck = Math.max(0, p.wreck); h.hurt = Math.max(0, h.hurt - raw * 1.6); h.heat = this.herd.heat; h.progress = clamp(p.pos.z / FINISH); h.herd = this.herd.activeCount; h.slow = this.scale; h.toasts = h.toasts.filter((t) => this.real - t.at < 2.4); h.rivals = this.drivers.map((d) => ({ name: d.v.name, color: '#' + new THREE.Color(d.v.livery.paint).getHexString(), p: clamp(d.v.pos.z / FINISH) }));
    const yaw = Math.atan2(this.look.x - this.camPos.x, this.look.z - this.camPos.z), rel = (x: number, z: number) => -wrapA(Math.atan2(x - p.pos.x, z - p.pos.z) - yaw); h.threats = []; let k = 0;
    for (const m of this.herd.members) if (m.active && m.target === p && (m.mode === 'warn' || m.mode === 'charge') && h.phase === 'run') { h.threats.push({ angle: rel(m.b.x, m.b.z), dist: Math.hypot(m.b.x - p.pos.x, m.b.z - p.pos.z), stage: m.mode === 'charge' ? 1 : 0, alpha: m.role === 'alpha' }); if (k < 4) { const q = this.marks[k++]; q.visible = true; q.position.set(m.b.x, m.b.y + 2.55 * m.b.scale + 0.14 * Math.sin(this.real * 11), m.b.z); q.rotation.y = this.real * 3; q.scale.setScalar(m.mode === 'charge' ? 1.15 : 0.8); } }
    for (; k < 4; k++) this.marks[k].visible = false; const g = this.gates.find((q) => !q.hit && !q.missed && q.z > p.pos.z); h.gate = g ? { angle: rel(g.x, g.z), dist: g.z - p.pos.z } : { angle: rel(this.world.center(FINISH), FINISH), dist: FINISH - p.pos.z }; if (h.phase !== 'run') h.gate = null; void c;
  }
  frame(raw: number) {
    const h = this.hud, L = this.pipe.look; if (this.paused) { this.pipe.render(this.scene, this.camera, this.fx.dust); return; } this.real += raw; this.phaseT += raw; this.input.poll(raw);
    this.slowT -= raw; const to = this.slowT > 0 ? this.slowTo : 1; this.scale += (to - this.scale) * (1 - Math.exp(-raw * (to < this.scale ? 30 : 5))); const dt = raw * this.scale;
    if (h.phase === 'intro') { const t = this.phaseT; h.caption = t < 3.3 ? 'COPPER BEND  /  05:58  /  DRY STORM INBOUND' : ''; if (t > 3.5 && !this.struck) this.panicStart(); if (t > 8.6) this.skip(); }
    if (h.phase === 'count') { const t = this.phaseT, k = Math.min(3, Math.floor(t / 0.72)); if (3 - k !== h.count) { h.count = 3 - k; if (h.count > 0) this.sound.chime([330], 0.14); } if (t > 2.16) this.go(); }
    if (h.phase === 'finish' && this.phaseT > 4.2) this.finish();
    const n2 = Math.max(1, Math.ceil(dt / 0.0168)); for (let i = 0; i < n2; i++) { G.uTime.value += dt / n2; this.step(dt / n2); }
    const menu = h.phase === 'menu', fz = menu ? this.cine.z : this.player.pos.z, fxx = menu ? this.world.center(fz) : this.player.pos.x; this.props.update(dt, fz, G.uTime.value); this.fleet.sync(dt); this.wheelFx(dt); this.rig(dt, raw);
    const c = this.camera; G.uFocus.value.set(fxx, 0, fz); this.world.moveTrample(fxx, fz); this.herd.animate(dt, c, menu || h.phase === 'intro' ? c.position : this.player.pos); this.world.update(c.position.x, c.position.z, 1); this.flora.update(this.world, c.position.x, c.position.z); this.sky.update(dt); this.sky.follow(c.position.x, this.world.height(c.position.x, c.position.z), c.position.z, a.copy(this.look).addScaledVector(b.copy(this.look).sub(c.position).setY(0).normalize(), 22)); this.fx.flush(); this.report(raw);
    if (this.banner && !this.bannerDown && h.phase !== 'run' && (h.phase === 'finish' || h.phase === 'result')) { const near = this.herd.members.some((m) => m.active && m.b.z > FINISH - 6 && m.b.z < FINISH + 8); if (near) this.banner.rotation.x = Math.sin(this.real * 6) * 0.06; }
    const inHerd = clamp(this.herd.rumble / 7); L.haze = damp(L.haze, 0.30 + inHerd * 0.55, 0.8, raw); L.blur = damp(L.blur, h.phase !== 'run' ? 0 : h.boosting ? 0.5 : clamp((h.speed - 105) / 90, 0, 0.25), 5, raw); L.aberration = damp(L.aberration, this.trauma * 0.75 + (this.scale < 0.8 && h.phase === 'run' ? 0.12 : 0), 9, raw); L.vignette = 0.30 + (this.scale < 0.9 ? 0.22 : 0) + h.hurt * 0.25; L.exposure = 1.12 + G.uFlash.value * 0.25; L.saturation = mix(1.08, 0.86, smooth(0.95, 0.5, this.scale)); L.dustGain = menu ? 0.85 : 1;
    const p = this.player; this.sound.update({ rpm: p.rpm, load: Math.abs(p.throttle) * (p.wreck > 0 ? 0 : 1), speed: menu ? 14 : p.speed, slip: menu ? 0 : Math.max(...p.wheels.map((w) => w.slip)) * clamp(p.speed / 8), rumble: this.herd.rumble, water: menu ? 0 : p.submerged, slow: this.scale, engine: !menu && h.phase !== 'result', music: menu ? 0.3 : h.phase === 'run' || h.phase === 'count' ? 0.35 + inHerd * 0.55 + (this.herd.chargers ? 0.15 : 0) : h.phase === 'result' ? 0.2 : 0 });
    this.pipe.render(this.scene, c, this.fx.dust);
  }
}
