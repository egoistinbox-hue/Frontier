// ScorpionApp.js — Main Studio Controller for Mechanical Scorpion Bot Winch-Hook & Pincer-Snap Studio

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { loadScorpionGeometries, ScorpionBotRig, SCORPION_THEMES } from './ScorpionRigAndWinch.js';
import { DesertPitArena, SnappableDesertCar } from './DesertPitAndVehicle.js';
import { ScorpionWinchAI } from './ScorpionWinchAI.js';

export class ScorpionBotStudioApp {
  constructor() {
    this.canvas = document.getElementById('viewport');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 420);
    this.camera.position.set(22, 14, 24);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.target.set(0, 3.0, 8);

    this.camMode = 'action'; // 'action' | 'winch' | 'pincer' | 'car' | 'orbit'
    this.paused = false;
    this.timeScale = 1.0;
    this.keys = new Set();
    this.clock = new THREE.Clock();

    this.camPosGoal = new THREE.Vector3();
    this.camLookGoal = new THREE.Vector3();

    this._init();
  }

  async _init() {
    this.arena = new DesertPitArena(this.scene);
    const geos = await loadScorpionGeometries('./scorpion_meshes.bin');
    this.rig = new ScorpionBotRig(this.scene, geos, 'desertChitin');
    this.car = new SnappableDesertCar(this.scene, this.arena);
    this.ai = new ScorpionWinchAI(this.rig, this.car, this.arena);

    this._bindUI();
    this._bindKeyboard();
    window.addEventListener('resize', () => this._onResize());

    const loader = document.getElementById('loadingOverlay');
    if (loader) loader.style.display = 'none';

    this.clock.start();
    this._animate();
  }

  _bindUI() {
    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    bindBtn('btnFullSeq', () => this.ai.triggerFullSequence());
    bindBtn('btnExchange', () => this.ai.fireTailHookNow());
    bindBtn('btnCrabStrafe', () => this.ai.triggerCrabStrafeYank());
    bindBtn('btnSnapNow', () => this.ai.triggerInstantPincerSnap());
    bindBtn('btnRespawnCar', () => this.ai.respawnVehicle());

    const setCam = (mode) => {
      this.camMode = mode;
      document.querySelectorAll('[data-cam]').forEach((b) => {
        b.classList.toggle('active', b.dataset.cam === mode);
      });
    };
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => setCam(b.dataset.cam));
    });

    const themeSel = document.getElementById('themeSelect');
    if (themeSel) {
      themeSel.innerHTML = '';
      for (const [k, v] of Object.entries(SCORPION_THEMES)) {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = v.label;
        themeSel.appendChild(opt);
      }
      themeSel.addEventListener('change', () => this.rig.setTheme(themeSel.value));
    }

    const driveToggle = document.getElementById('btnDriveMode');
    if (driveToggle) {
      driveToggle.addEventListener('click', () => {
        this.car.manualMode = !this.car.manualMode;
        driveToggle.textContent = this.car.manualMode ? 'Car Pilot: MANUAL (WASD)' : 'Car Pilot: AUTO-EVADE AI';
        driveToggle.classList.toggle('active', this.car.manualMode);
      });
    }

    const pauseBtn = document.getElementById('btnPause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        this.paused = !this.paused;
        pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
      });
    }

    const slowBtn = document.getElementById('btnSlowMo');
    if (slowBtn) {
      slowBtn.addEventListener('click', () => {
        this.timeScale = this.timeScale < 0.8 ? 1.0 : 0.35;
        slowBtn.textContent = this.timeScale < 0.8 ? 'Speed: 0.35x Slow-Mo' : 'Speed: 1.0x Normal';
        slowBtn.classList.toggle('active', this.timeScale < 0.8);
      });
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Digit1') this.ai.triggerFullSequence();
      else if (e.code === 'Digit2') this.ai.fireTailHookNow();
      else if (e.code === 'Digit3') this.ai.triggerCrabStrafeYank();
      else if (e.code === 'Digit4') this.ai.triggerInstantPincerSnap();
      else if (e.code === 'Digit5') this.ai.respawnVehicle();
      else if (e.code === 'KeyP') this.paused = !this.paused;

      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (!this.car.manualMode) {
          this.car.manualMode = true;
          const b = document.getElementById('btnDriveMode');
          if (b) {
            b.textContent = 'Car Pilot: MANUAL (WASD)';
            b.classList.add('active');
          }
        }
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  _pollCarInput() {
    let t = 0;
    let s = 0;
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

    const sx = this.ai.x;
    const sz = this.ai.z;
    const cx = this.car.x;
    const cz = this.car.z;
    const h = this.ai.heading;
    const fwdX = Math.sin(h);
    const fwdZ = Math.cos(h);
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);

    if (this.camMode === 'action') {
      const mx = (sx + cx) * 0.5;
      const mz = (sz + cz) * 0.5;
      const span = Math.max(16, Math.hypot(cx - sx, cz - sz) * 0.85);
      this.camPosGoal.set(mx + rightX * (span * 0.72 + 10), 11.5 + span * 0.16, mz + rightZ * (span * 0.72 + 10) + 5);
      this.camLookGoal.set(mx, 2.4, mz);
    } else if (this.camMode === 'winch') {
      // Dramatic elevated angle right beside the Scorpion's towering TAIL Winch Drum & barbed hook cable!
      this.camPosGoal.set(sx - rightX * 9.0 - fwdX * 4.5, 9.2, sz - rightZ * 9.0 - fwdZ * 4.5);
      this.camLookGoal.set((sx + cx) * 0.5, 4.2, (sz + cz) * 0.5);
    } else if (this.camMode === 'pincer') {
      // Close-up right in front of the Scorpion's permanent dual crusher pincers!
      this.camPosGoal.set(sx + fwdX * 14.5 + rightX * 5.2, 5.4, sz + fwdZ * 14.5 + rightZ * 5.2);
      this.camLookGoal.set(sx + fwdX * 3.5, 2.2, sz + fwdZ * 3.5);
    } else if (this.camMode === 'car') {
      // Behind the Frontier desert vehicle looking straight back at the Scorpion winching you in!
      const ch = this.car.heading;
      this.camPosGoal.set(cx - Math.sin(ch) * 11.5, 5.5, cz - Math.cos(ch) * 11.5);
      this.camLookGoal.set(sx, 2.8, sz);
    }

    const alpha = Math.min(1, dt * 4.5);
    this.camera.position.lerp(this.camPosGoal, alpha);
    this.controls.target.lerp(this.camLookGoal, alpha);
    this.camera.lookAt(this.controls.target);
  }

  _updateHUD() {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    const tailMode = this.ai.hookLatched ? 'WINCH REELING' : this.ai.hookActive ? 'HOOK IN FLIGHT' : 'TAIL WINCH ARMED';
    const dist = Math.hypot(this.car.x - this.ai.x, this.car.z - this.ai.z);
    set('hudPhase', this.ai.phase);
    set('hudClaw', tailMode);
    set('hudCable', this.ai.hookActive ? `${dist.toFixed(1)} m (Tension ${Math.round(this.ai.cableTension * 100)}%)` : 'RETRACTED');
    set('hudCarState', this.car.state);
    set('hudStats', `Hooks: ${this.ai.hooksLanded}  |  Snapped: ${this.ai.vehiclesSnapped}  |  Strafes: ${this.ai.strafeSwitches}`);
    set('hudEvent', this.ai.lastEventText);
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

    this._pollCarInput();
    if (dt > 0) {
      this.ai.update(dt);
      this.arena.update(dt);
    }
    this._updateCamera(rawDt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }
}

new ScorpionBotStudioApp();
