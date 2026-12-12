// CaveTarantulaApp.js — Main Studio Controller for Crystal Cavern Cobweb Maze, Spider Egg Swarms & Procedural Furry Tarantula

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { CaveWorldAndCobwebMaze, sampleCaveCenterX } from './CaveWorldAndMaze.js';
import { EggSacsAndSpiderlingSwarm } from './EggSacsAndSwarm.js';
import { ProceduralTarantulaRig, TARANTULA_THEMES } from './ProceduralTarantulaRig.js';
import { CaveExplorerCar, TarantulaCaveAI } from './TarantulaCaveAI.js';

export class CaveTarantulaStudioApp {
  constructor() {
    this.canvas = document.getElementById('viewport');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 380);
    this.camera.position.set(0, 7, -110);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;

    this.cave = new CaveWorldAndCobwebMaze(this.scene, 4207);
    this.eggs = new EggSacsAndSpiderlingSwarm(this.scene, this.cave);
    this.tarantulaRig = new ProceduralTarantulaRig(this.scene, 'redKnee');
    this.car = new CaveExplorerCar(this.scene, this.cave);
    this.tarantulaAI = new TarantulaCaveAI(this.tarantulaRig, this.cave, this.eggs, this.car);

    this.camMode = 'chase'; // 'chase' | 'tarantula' | 'eggs' | 'mazeTop' | 'orbit'
    this.paused = false;
    this.timeScale = 1.0;
    this.keys = new Set();
    this.clock = new THREE.Clock();

    this._camGoal = new THREE.Vector3();
    this._lookGoal = new THREE.Vector3();

    this._bindUI();
    this._bindKeyboard();
    window.addEventListener('resize', () => this._onResize());

    this.clock.start();
    this._animate();
  }

  _bindUI() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    on('btnDropAmbush', () => this.tarantulaAI.triggerCeilingDropAmbush());
    on('btnFurCloud', () => this.tarantulaAI.triggerUrticatingFurBarrage());
    on('btnHatchEggs', () => {
      const n = this.eggs.hatchEggsNear(this.car.x, this.car.z, 65);
      this.tarantulaAI.stats.lastEvent = n > 0
        ? `HATCHED ${n} SPIDER EGG SACS — TINY SPIDERLING SWARM UNLEASHED!`
        : 'ALL NEARBY EGG SACS ALREADY HATCHED!';
    });
    on('btnCycleSurf', () => this.tarantulaAI.cycleSurface());
    on('btnRebuildMaze', () => {
      this.cave.rebuildCobwebMaze(Math.floor(Math.random() * 99999));
      this.eggs.resetAllEggs();
      this.car.reset();
      this.tarantulaAI.stats.lastEvent = 'FRESH PROCEDURAL COBWEB MAZE GENERATED & EGG SACS RESET!';
    });

    const themeSel = document.getElementById('themeSelect');
    if (themeSel) {
      themeSel.innerHTML = '';
      for (const [k, v] of Object.entries(TARANTULA_THEMES)) {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = v.label;
        themeSel.appendChild(opt);
      }
      themeSel.addEventListener('change', () => this.tarantulaRig.setTheme(themeSel.value));
    }

    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => {
        this.camMode = b.dataset.cam;
        // Toggle roof cutaway slightly when inspecting the cobweb maze from overhead!
        this.cave.caveShell.visible = this.camMode !== 'mazeTop';
        document.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('active', x.dataset.cam === this.camMode));
      });
    });

    const driveBtn = document.getElementById('btnDriveMode');
    if (driveBtn) {
      driveBtn.addEventListener('click', () => {
        this.car.manualMode = !this.car.manualMode;
        driveBtn.textContent = this.car.manualMode ? 'Cave Car: MANUAL (WASD)' : 'Cave Car: AUTO-MAZE AI';
        driveBtn.classList.toggle('active', this.car.manualMode);
      });
    }

    const slowBtn = document.getElementById('btnSlowMo');
    if (slowBtn) {
      slowBtn.addEventListener('click', () => {
        this.timeScale = this.timeScale < 0.8 ? 1.0 : 0.45;
        slowBtn.textContent = this.timeScale < 0.8 ? 'Speed: 0.45x Slow-Mo' : 'Speed: 1.0x Normal';
        slowBtn.classList.toggle('active', this.timeScale < 0.8);
      });
    }

    const pauseBtn = document.getElementById('btnPause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        this.paused = !this.paused;
        pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
      });
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Digit1') this.tarantulaAI.triggerCeilingDropAmbush();
      else if (e.code === 'Digit2') this.tarantulaAI.triggerUrticatingFurBarrage();
      else if (e.code === 'Digit3') this.eggs.hatchEggsNear(this.car.x, this.car.z, 65);
      else if (e.code === 'Digit4') this.tarantulaAI.cycleSurface();
      else if (e.code === 'Digit5') {
        this.cave.rebuildCobwebMaze(Math.floor(Math.random() * 99999));
        this.eggs.resetAllEggs();
      } else if (e.code === 'KeyP') {
        this.paused = !this.paused;
      }

      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (!this.car.manualMode) {
          this.car.manualMode = true;
          const b = document.getElementById('btnDriveMode');
          if (b) {
            b.textContent = 'Cave Car: MANUAL (WASD)';
            b.classList.add('active');
          }
        }
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  _pollInput() {
    let t = 0, s = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) t += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) t -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
    this.car.input.throttle = t;
    this.car.input.steer = s;
    this.car.input.boost = this.keys.has('Space');
  }

  _updateCamera(dt) {
    if (this.camMode === 'orbit') {
      this.controls.update();
      return;
    }

    const fwdX = Math.sin(this.car.heading);
    const fwdZ = Math.cos(this.car.heading);
    const tp = this.tarantulaAI.pos;

    if (this.camMode === 'chase') {
      this._camGoal.set(this.car.x - fwdX * 13.5, this.car.y + 5.8, this.car.z - fwdZ * 13.5);
      this._lookGoal.set(this.car.x + fwdX * 14.0, this.car.y + 3.2, this.car.z + fwdZ * 14.0);
    } else if (this.camMode === 'tarantula') {
      const cx = sampleCaveCenterX(tp.z);
      this._camGoal.set(cx + (tp.x > cx ? -11 : 11), Math.max(4.5, tp.y - 2.0), tp.z - this.car.dir * 16.5);
      this._lookGoal.set(tp.x, tp.y + (this.tarantulaAI.surface === 'CEILING' ? -2.2 : 2.2), tp.z);
    } else if (this.camMode === 'eggs') {
      // Low cave-floor view right near the car & hatching spiderling swarm!
      this._camGoal.set(this.car.x + 8.5, this.car.y + 2.8, this.car.z - fwdZ * 8.0);
      this._lookGoal.set(this.car.x, this.car.y + 1.0, this.car.z + fwdZ * 4.0);
    } else if (this.camMode === 'mazeTop') {
      // Overhead cutaway revealing the entire procedural messy cobweb maze & egg clusters!
      this._camGoal.set(sampleCaveCenterX(this.car.z), 54, this.car.z - 22);
      this._lookGoal.set(sampleCaveCenterX(this.car.z), 0, this.car.z + 12);
    }

    const alpha = Math.min(1, dt * 5.2);
    this.camera.position.lerp(this._camGoal, alpha);
    this.controls.target.lerp(this._lookGoal, alpha);
    this.camera.lookAt(this.controls.target);
  }

  _updateHUD() {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    set('hudSpider', `${this.tarantulaAI.phase} (${this.tarantulaAI.stats.surfaceLabel})`);
    set('hudFur', `${this.tarantulaRig.furCount} Instanced Fur Tufts | Drops: ${this.tarantulaAI.stats.ambushDrops}`);
    set('hudEggs', `Hatched: ${this.eggs.stats.eggsHatched}  |  Swarm: ${this.eggs.stats.activeSpiderlings} (${this.eggs.stats.spiderlingsOnCar} on car)`);
    set('hudMaze', `Webs Torn: ${this.car.stats.websTorn}  |  Tripwires: ${this.car.stats.tripwiresTripped}  |  Under-Legs: ${this.car.stats.passedUnderTarantula}`);
    set('hudEvent', this.tarantulaAI.stats.lastEvent);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const rawDt = Math.min(0.05, this.clock.getDelta());
    const dt = this.paused ? 0 : rawDt * this.timeScale;

    this._pollInput();
    if (dt > 0) {
      const boostNow = this.car.update(dt, this.eggs, this.tarantulaAI);
      this.eggs.update(dt, this.car.root.position, boostNow);
      this.tarantulaAI.update(dt);
      this.cave.update(dt);
    }
    this._updateCamera(rawDt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }
}

new CaveTarantulaStudioApp();
