// StormShipApp.js — Main Studio Controller for Stormy Container Ship Race Studio

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { StormOceanAndShip, STORM_PRESETS } from './StormOceanAndShip.js';
import { LooseDeckCargoSystem, BreakingCraneSystem } from './LooseCargoAndCranes.js';
import { ShipRacerFleet } from './ShipRacersAI.js';

export class StormShipRaceApp {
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
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 900);
    this.camera.position.set(54, 34, 65);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    this.ship = new StormOceanAndShip(this.scene, 'hurricane');
    this.looseCargo = new LooseDeckCargoSystem(this.ship);
    this.cranes = new BreakingCraneSystem(this.ship);
    this.fleet = new ShipRacerFleet(this.ship, this.looseCargo, this.cranes);

    this.camMode = 'chase'; // 'chase' | 'stormWide' | 'craneCam' | 'deckRoll' | 'orbit'
    this.paused = false;
    this.timeScale = 1.0;
    this.keys = new Set();
    this.clock = new THREE.Clock();

    this._camGoal = new THREE.Vector3();
    this._lookGoal = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();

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

    on('btnRogueWave', () => {
      this.ship.triggerRogueWave();
      this.cranes.lastEvent = 'ROGUE WAVE IMPACT! MASSIVE SHIP ROLL, PITCH & YAW SURGE!';
    });
    on('btnReleaseCargo', () => {
      this.looseCargo.releaseAllSurge();
      this.cranes.lastEvent = 'ALL LOOSE CONTAINERS BREAKING FREE — SLIDING ACROSS DECK!';
    });
    on('btnBreakCrane', () => {
      this.cranes.triggerNearestCraneBreak(this.fleet.hero.z + this.fleet.hero.dir * 26);
    });
    on('btnResetShip', () => {
      this.cranes.resetAllCranes();
      this.fleet.resetRacers();
      this.cranes.lastEvent = 'CRANES RE-RIGGED & RACERS RESET ON DECK!';
    });

    const stormSel = document.getElementById('stormSelect');
    if (stormSel) {
      stormSel.innerHTML = '';
      for (const [k, v] of Object.entries(STORM_PRESETS)) {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = v.label;
        if (k === 'hurricane') opt.selected = true;
        stormSel.appendChild(opt);
      }
      stormSel.addEventListener('change', () => this.ship.setPreset(stormSel.value));
    }

    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => {
        this.camMode = b.dataset.cam;
        document.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('active', x.dataset.cam === this.camMode));
      });
    });

    const driveBtn = document.getElementById('btnDriveMode');
    if (driveBtn) {
      driveBtn.addEventListener('click', () => {
        this.fleet.manualHeroMode = !this.fleet.manualHeroMode;
        driveBtn.textContent = this.fleet.manualHeroMode ? 'Hero Racer: MANUAL (WASD)' : 'Hero Racer: AUTO-DODGE AI';
        driveBtn.classList.toggle('active', this.fleet.manualHeroMode);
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
      if (e.code === 'Digit1') {
        this.ship.triggerRogueWave();
        this.cranes.lastEvent = 'ROGUE WAVE IMPACT! MASSIVE SHIP ROLL, PITCH & YAW SURGE!';
      } else if (e.code === 'Digit2') {
        this.looseCargo.releaseAllSurge();
        this.cranes.lastEvent = 'ALL LOOSE CONTAINERS BREAKING FREE — SLIDING ACROSS DECK!';
      } else if (e.code === 'Digit3') {
        this.cranes.triggerNearestCraneBreak(this.fleet.hero.z + this.fleet.hero.dir * 26);
      } else if (e.code === 'Digit4') {
        const keys = Object.keys(STORM_PRESETS);
        const next = keys[(keys.indexOf(this.ship.presetKey) + 1) % keys.length];
        this.ship.setPreset(next);
        const sel = document.getElementById('stormSelect');
        if (sel) sel.value = next;
      } else if (e.code === 'Digit5') {
        this.cranes.resetAllCranes();
        this.fleet.resetRacers();
      } else if (e.code === 'KeyP') {
        this.paused = !this.paused;
      }

      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (!this.fleet.manualHeroMode) {
          this.fleet.manualHeroMode = true;
          const b = document.getElementById('btnDriveMode');
          if (b) {
            b.textContent = 'Hero Racer: MANUAL (WASD)';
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
    this.fleet.input.throttle = t;
    this.fleet.input.steer = s;
    this.fleet.input.boost = this.keys.has('Space');
  }

  _updateCamera(dt) {
    if (this.camMode === 'orbit') {
      this.controls.update();
      return;
    }

    this.ship.shipRoot.updateMatrixWorld(true);
    const hero = this.fleet.hero;
    const hFwdX = Math.sin(hero.heading);
    const hFwdZ = Math.cos(hero.heading);

    if (this.camMode === 'chase') {
      this._tmpA.set(hero.x - hFwdX * 15.5, 7.2, hero.z - hFwdZ * 15.5);
      this._tmpB.set(hero.x + hFwdX * 18.0, 2.4, hero.z + hFwdZ * 18.0);
      this.ship.shipRoot.localToWorld(this._tmpA);
      this.ship.shipRoot.localToWorld(this._tmpB);
      this._camGoal.copy(this._tmpA);
      this._lookGoal.copy(this._tmpB);
    } else if (this.camMode === 'stormWide') {
      const ang = this.ship.time * 0.14;
      this._camGoal.set(Math.cos(ang) * 76, 36, Math.sin(ang) * 84);
      this._lookGoal.set(0, 6, 0);
    } else if (this.camMode === 'craneCam') {
      // Focus on any currently breaking/dropping crane, else nearest crane ahead of Hero!
      let focusCrane = this.cranes.cranes.find((c) => c.state === 'STRAINING' || c.state === 'DROPPING');
      if (!focusCrane) focusCrane = this.cranes.cranes[1];
      this._tmpA.set(-focusCrane.side * 24, 18, focusCrane.z - 28);
      this._tmpB.set(focusCrane.x, 7.5, focusCrane.z);
      this.ship.shipRoot.localToWorld(this._tmpA);
      this.ship.shipRoot.localToWorld(this._tmpB);
      this._camGoal.copy(this._tmpA);
      this._lookGoal.copy(this._tmpB);
    } else if (this.camMode === 'deckRoll') {
      // Dramatic stern-deck corridor view showing the entire ship rolling side-to-side & containers sliding across!
      this._tmpA.set(0, 12.5, -106);
      this._tmpB.set(0, 4.0, 25);
      this.ship.shipRoot.localToWorld(this._tmpA);
      this.ship.shipRoot.localToWorld(this._tmpB);
      this._camGoal.copy(this._tmpA);
      this._lookGoal.copy(this._tmpB);
    }

    const alpha = Math.min(1, dt * 5.0);
    this.camera.position.lerp(this._camGoal, alpha);
    this.controls.target.lerp(this._lookGoal, alpha);
    this.camera.lookAt(this.controls.target);
  }

  _updateHUD() {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    const rollDeg = THREE.MathUtils.radToDeg(this.ship.roll);
    const pitchDeg = THREE.MathUtils.radToDeg(this.ship.pitch);
    const yawDeg = THREE.MathUtils.radToDeg(this.ship.yaw);
    const rollDir = rollDeg > 1 ? 'PORT ↓' : rollDeg < -1 ? 'STBD ↓' : 'LEVEL';

    set('hudAttitude', `Roll ${rollDeg.toFixed(1)}° (${rollDir}) | Pitch ${pitchDeg.toFixed(1)}° | Yaw ${yawDeg.toFixed(1)}°`);
    set('hudSpeed', `${this.fleet.stats.heroSpeedKmh} km/h  |  Laps: ${this.fleet.stats.deckLaps}`);
    set('hudCargo', `Swings: ${this.looseCargo.totalSwings}  |  Rail Slams: ${this.looseCargo.railSlams}`);
    set('hudCranes', `Broken: ${this.cranes.cranesBroken}  |  Dropped: ${this.cranes.cargoDropsLanded}`);
    set('hudEvent', this.cranes.lastEvent);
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
      this.ship.update(dt);
      this.looseCargo.update(dt);
      this.cranes.update(dt, this.fleet.racers);
      this.fleet.update(dt);
    }
    this._updateCamera(rawDt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }
}

new StormShipRaceApp();
