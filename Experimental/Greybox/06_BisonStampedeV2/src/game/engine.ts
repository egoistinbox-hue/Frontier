// Owns the renderer, asset loading, adaptive resolution and which stage is on screen.
import * as THREE from 'three';
import { loadBison, type BisonAssets } from '../bison/renderer';
import { Lab } from '../lab/lab';
import { Game } from './game';
import { Pipeline } from './post';
import { TIERS, detectTier, softwareGL, type Quality, type Tier } from './shared';
import { World } from './world';

const KEY = 'stampede.tier';
export const savedTier = (): Tier | null => { try { const t = localStorage.getItem(KEY); return t && t in TIERS ? (t as Tier) : null; } catch { return null; } };
export function chooseTier(t: Tier | null) { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ } location.reload(); }

export class Engine {
  game!: Game; lab: Lab | null = null; mode: 'game' | 'lab' = 'game'; res = 1; fps = 60; private raf = 0; private last = 0; private avg = 16; private hold = 0; private dead = false; private ratio = 1; private probe = 0;
  private constructor(readonly renderer: THREE.WebGLRenderer, readonly pipe: Pipeline, readonly q: Quality, private assets: BisonAssets) {}

  static async create(canvas: HTMLCanvasElement, progress: (p: number, label: string) => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
    const q: Quality = { ...TIERS[savedTier() ?? detectTier(renderer.getContext())] }; if (softwareGL(renderer.getContext()) && !savedTier()) Object.assign(q, { soft: true, herd: 54, ratio: 0.5, grass: 1300, shadow: 1024, particles: 0.34, dustScale: 0.34 }); const tick = () => new Promise<void>((r) => setTimeout(r, 0));
    progress(0.08, 'Waking the herd'); await tick(); const assets = await loadBison(); progress(0.42, 'Cutting the canyon'); await tick(); const world = await World.load(q.aniso, q.tier === 'low'); world.update(0, 60, 99); progress(0.66, 'Lighting the storm'); await tick();
    const pipe = new Pipeline(renderer, q.msaa, q.dustScale), e = new Engine(renderer, pipe, q, assets); e.game = new Game(world, assets, pipe, renderer, q); progress(0.86, 'Tightening lug nuts'); await tick(); e.resize(); e.game.frame(0.016); progress(1, 'Ready'); await tick();
    addEventListener('resize', e.resize); document.addEventListener('visibilitychange', e.hidden); e.last = performance.now(); e.raf = requestAnimationFrame(e.loop); return e;
  }
  private hidden = () => { if (document.hidden && this.game.hud.phase === 'run' && !this.game.paused) this.game.input.onPause?.(); this.last = performance.now(); };
  resize = () => {
    const w = innerWidth, h = innerHeight; this.ratio = Math.min(devicePixelRatio || 1, 2) * (this.q.ratio < 1 ? this.q.ratio : 1); this.ratio = Math.min(this.ratio, Math.max(0.5, this.q.ratio)); this.renderer.setPixelRatio(1); this.renderer.setSize(Math.round(w * this.ratio), Math.round(h * this.ratio), false); this.pipe.setSize(w * this.ratio * this.res, h * this.ratio * this.res); this.game.camera.aspect = w / h; this.game.camera.updateProjectionMatrix(); this.lab?.resize(w / h);
  };
  private loop = (now: number) => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.loop); const ms = now - this.last, raw = Math.min(this.q.soft ? 0.4 : 0.15, Math.max(0.001, ms / 1000)); this.avg += (Math.min(900, ms) - this.avg) * (ms > 70 ? 0.3 : 0.06); this.last = now; this.fps = 1000 / this.avg; this.renderer.info.reset();
    if (this.mode === 'lab' && this.lab) this.lab.frame(raw); else this.game.frame(raw);
    // Trade resolution for frame rate, slowly enough not to be noticed.
    // If dropping resolution did not help, the bottleneck is elsewhere (or the display is capped): give it back.
    if (this.probe && this.hold - raw <= 0) { const helped = this.avg < this.probe * 0.93; this.probe = 0; if (!helped && this.avg < 60) { this.res = 1; this.resize(); this.hold = 60; return; } }
    if ((this.hold -= raw) <= 0) { const r = this.res, min = this.q.soft ? 0.6 : 0.5; if (this.avg > 24 && r > min) this.res = Math.max(min, r * (this.avg > 60 ? 0.72 : 0.86)); else if (this.avg < 13 && r < 1) this.res = Math.min(1, r * 1.08); if (this.res !== r) { if (this.res < r) this.probe = this.avg; this.resize(); this.hold = 1.6; } else this.hold = 0.5; }
  };
  openLab() { this.game.paused = true; this.game.sound.suspend(true); this.lab ??= new Lab(this.assets, this.pipe, this.renderer, this.game.sky, this.renderer.domElement); this.lab.resize(innerWidth / innerHeight); this.lab.enter(); this.mode = 'lab'; }
  closeLab() { this.lab?.leave(); this.mode = 'game'; this.game.paused = false; this.game.sound.suspend(false); this.game.menu(); }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); removeEventListener('resize', this.resize); document.removeEventListener('visibilitychange', this.hidden); this.game.input.dispose(); this.pipe.dispose(); this.renderer.dispose(); }
}
