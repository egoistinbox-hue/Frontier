// TigerFishApp.js — Horned Tigerfish Stampede & Cubefield Fish-Maze Studio

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { TIGER_THEMES } from './HornedTigerFishMesh.js';
import { ReefCorridorWorld, ReefRunnerCraft } from './ReefCorridorWorld.js';
import { TigerFishSwarmManager, FORMATIONS } from './TigerFishSwarmAI.js';

export class TigerFishStampedeApp {
  constructor() {
    this.container = document.getElementById('viewport');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 420);
    this.camera.position.set(0, 4.8, 11.5);

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.enabled = false;

    // Core simulation systems
    this.world = new ReefCorridorWorld(this.scene);
    this.craft = new ReefRunnerCraft(this.scene, this.world.corridorHalfW);
    this.swarm = new TigerFishSwarmManager(this.scene, this.world, this.craft, 'tigerOrange');

    this.camMode = 'CUBEFIELD'; // 'CUBEFIELD' | 'BUMPER' | 'OVERHEAD' | 'CLOSEUP' | 'FREE'
    this.speedMul = 1.0;
    this.paused = false;
    this.camShake = 0;
    this.camPosLerp = new THREE.Vector3(0, 4.8, 11.5);
    this.camLookLerp = new THREE.Vector3(0, 1.2, -32);
    this.closeupAngle = 0.55;

    // Input state
    this.keys = { left: false, right: false };
    this.pointerSteer = 0;
    this.pointerActive = false;

    this._cacheUI();
    this._bindEvents();
    this._setCameraMode('CUBEFIELD');
    this._updatePilotUI();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _cacheUI() {
    this.ui = {
      distVal: document.getElementById('hud-dist'),
      dodgedVal: document.getElementById('hud-dodged'),
      streakVal: document.getElementById('hud-streak'),
      speedVal: document.getElementById('hud-speed'),
      formationBadge: document.getElementById('hud-formation'),
      eventBanner: document.getElementById('event-banner'),
      hullPips: document.getElementById('hud-hull'),
      pilotPill: document.getElementById('pilot-pill'),
      grazeVignette: document.getElementById('graze-vignette'),
      hitVignette: document.getElementById('hit-vignette'),
      btnAutoPilot: document.getElementById('btn-autopilot'),
      btnBoost: document.getElementById('btn-boost'),
      btnReset: document.getElementById('btn-reset'),
      btnPause: document.getElementById('btn-pause'),
      sliderDensity: document.getElementById('slider-density'),
      valDensity: document.getElementById('val-density'),
      sliderSpeed: document.getElementById('slider-speed'),
      valSpeed: document.getElementById('val-speed'),
      selTheme: document.getElementById('sel-theme'),
      telActive: document.getElementById('tel-active'),
      telBestStreak: document.getElementById('tel-best-streak'),
      telGrazes: document.getElementById('tel-grazes'),
      telHits: document.getElementById('tel-hits'),
      panel: document.getElementById('control-panel'),
      btnTogglePanel: document.getElementById('btn-toggle-panel'),
    };
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Keyboard Controls
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') {
        this.keys.left = true;
        if (this.craft.autoPilot) this._setAutoPilot(false);
      } else if (k === 'd' || e.key === 'ArrowRight') {
        this.keys.right = true;
        if (this.craft.autoPilot) this._setAutoPilot(false);
      } else if (e.code === 'Space' || k === 'shift') {
        e.preventDefault();
        this.craft.triggerBoost();
      } else if (k === 'p') {
        this._setAutoPilot(!this.craft.autoPilot);
      } else if (k === 'r') {
        this._resetRun();
      } else if (k >= '1' && k <= '5') {
        const idx = parseInt(k, 10) - 1;
        if (FORMATIONS[idx]) this.swarm.triggerFormation(FORMATIONS[idx].id);
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.right = false;
    });

    // Optional Mouse/Touch Steering when dragging on canvas in gameplay cameras
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (this.camMode === 'CLOSEUP' || this.camMode === 'FREE') return;
      if (e.button !== 0) return;
      this.pointerActive = true;
      this._updatePointerSteer(e.clientX);
      if (this.craft.autoPilot) this._setAutoPilot(false);
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.pointerActive) return;
      this._updatePointerSteer(e.clientX);
    });
    window.addEventListener('pointerup', () => {
      this.pointerActive = false;
      this.pointerSteer = 0;
    });

    // UI Buttons
    this.ui.btnAutoPilot.addEventListener('click', () => this._setAutoPilot(!this.craft.autoPilot));
    this.ui.btnBoost.addEventListener('click', () => this.craft.triggerBoost());
    this.ui.btnReset.addEventListener('click', () => this._resetRun());
    this.ui.btnPause.addEventListener('click', () => {
      this.paused = !this.paused;
      this.ui.btnPause.textContent = this.paused ? 'Resume' : 'Pause';
    });

    this.ui.btnTogglePanel.addEventListener('click', () => {
      const collapsed = this.ui.panel.classList.toggle('collapsed');
      this.ui.btnTogglePanel.textContent = collapsed ? 'Controls' : 'Hide';
    });

    // Camera Buttons
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this._setCameraMode(btn.dataset.cam));
    });

    // Formation Buttons
    document.querySelectorAll('[data-form]').forEach((btn) => {
      btn.addEventListener('click', () => this.swarm.triggerFormation(btn.dataset.form));
    });

    // Sliders & Theme
    this.ui.sliderDensity.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      this.swarm.maxActiveFish = v;
      this.ui.valDensity.textContent = `${v} fish`;
    });

    this.ui.sliderSpeed.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.speedMul = v;
      this.swarm.chargeSpeedMul = v;
      this.ui.valSpeed.textContent = `${v.toFixed(2)}x`;
    });

    this.ui.selTheme.addEventListener('change', (e) => {
      const key = e.target.value;
      if (TIGER_THEMES[key]) this.swarm.setTheme(key);
    });
  }

  _updatePointerSteer(clientX) {
    const norm = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerSteer = THREE.MathUtils.clamp(norm * 1.4, -1, 1);
  }

  _setAutoPilot(enabled) {
    this.craft.autoPilot = enabled;
    this._updatePilotUI();
  }

  _updatePilotUI() {
    if (this.craft.autoPilot) {
      this.ui.btnAutoPilot.textContent = 'Auto-Weave Pilot: ON [P]';
      this.ui.btnAutoPilot.classList.add('active');
      this.ui.pilotPill.textContent = 'AUTO-WEAVE AI  •  Press A/D or ←/→ to Steer';
      this.ui.pilotPill.classList.remove('manual');
    } else {
      this.ui.btnAutoPilot.textContent = 'Auto-Weave Pilot: OFF [P]';
      this.ui.btnAutoPilot.classList.remove('active');
      this.ui.pilotPill.textContent = 'MANUAL CONTROL [A/D or ←/→]  •  [Space] Boost';
      this.ui.pilotPill.classList.add('manual');
    }
  }

  _resetRun() {
    this.craft.resetRun();
    this.swarm.resetRun();
    this.camShake = 0;
  }

  _setCameraMode(mode) {
    this.camMode = mode;
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === mode);
    });

    if (mode === 'CLOSEUP') {
      this.orbit.enabled = true;
      const hp = this.swarm.heroPos;
      this.orbit.target.set(hp.x, hp.y + 0.35, hp.z + 0.35);
      // 3/4 front-side hero portrait showing deer antlers, tiger stripes & tigerfish fangs!
      this.camera.position.set(hp.x + 3.6, hp.y + 2.1, hp.z + 5.2);
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      this.orbit.update();
    } else if (mode === 'FREE') {
      this.orbit.enabled = true;
      this.orbit.target.set(0, 1.0, -24);
      this.camera.position.set(22, 16, 16);
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
      this.orbit.update();
    } else {
      this.orbit.enabled = false;
      this.camera.fov = mode === 'BUMPER' ? 68 : (mode === 'OVERHEAD' ? 54 : 62);
      this.camera.updateProjectionMatrix();
    }
  }

  _updateCamera(dt) {
    if (this.camMode === 'CLOSEUP' || this.camMode === 'FREE') {
      this.orbit.update();
      return;
    }

    // Dynamic FOV punch during boost
    const baseFov = this.camMode === 'BUMPER' ? 68 : (this.camMode === 'OVERHEAD' ? 54 : 62);
    const targetFov = baseFov + (this.craft.boostTimer > 0 ? 9.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }

    if (this.swarm.stats.hitFlash > 0.5) {
      this.camShake = Math.max(this.camShake, 0.55);
    }
    this.camShake *= Math.exp(-dt * 8.5);
    const sx = (Math.random() - 0.5) * this.camShake;
    const sy = (Math.random() - 0.5) * this.camShake;

    const tgtPos = new THREE.Vector3();
    const tgtLook = new THREE.Vector3();

    if (this.camMode === 'CUBEFIELD') {
      tgtPos.set(this.craft.x * 0.84 + sx, 4.75 + sy, 10.6);
      tgtLook.set(this.craft.x * 0.55, 1.05, -36.0);
    } else if (this.camMode === 'BUMPER') {
      tgtPos.set(this.craft.x * 0.96 + sx * 0.6, 2.05 + sy * 0.5, 4.6);
      tgtLook.set(this.craft.x * 0.78, 1.15, -42.0);
    } else if (this.camMode === 'OVERHEAD') {
      tgtPos.set(this.craft.x * 0.35 + sx, 34.0 + sy, 17.0);
      tgtLook.set(this.craft.x * 0.2, 0.0, -36.0);
    }

    this.camPosLerp.lerp(tgtPos, Math.min(1, dt * 10.5));
    this.camLookLerp.lerp(tgtLook, Math.min(1, dt * 11.5));
    this.camera.position.copy(this.camPosLerp);
    this.camera.lookAt(this.camLookLerp);

    // Subtle iconic Cubefield horizon roll into turns!
    if (this.camMode === 'CUBEFIELD' || this.camMode === 'BUMPER') {
      this.camera.rotation.z += this.craft.bankAngle * 0.22;
    }
  }

  _updateHUD() {
    const s = this.swarm.stats;
    this.ui.distVal.textContent = `${Math.floor(s.distanceM)} m`;
    this.ui.dodgedVal.textContent = `${s.fishDodged}`;
    this.ui.streakVal.textContent = s.grazeStreak > 0 ? `x${s.grazeStreak}` : '0';
    this.ui.speedVal.textContent = `${Math.round(this.craft.forwardSpeed * 3.6)} km/h`;

    const curForm = this.swarm.getCurrentFormation();
    this.ui.formationBadge.textContent = curForm.label;

    document.querySelectorAll('[data-form]').forEach((b) => {
      b.classList.toggle('active', b.dataset.form === curForm.id);
    });

    // Event callout banner
    if (s.lastEventTimer > 0) {
      this.ui.eventBanner.textContent = s.lastEvent;
      this.ui.eventBanner.classList.add('visible');
    } else {
      this.ui.eventBanner.classList.remove('visible');
    }

    // Hull shield pips
    let pipsHtml = '';
    for (let i = 0; i < this.craft.maxHull; i++) {
      pipsHtml += `<span class="pip ${i < this.craft.hull ? 'on' : ''}"></span>`;
    }
    this.ui.hullPips.innerHTML = pipsHtml;

    // Screen vignettes
    this.ui.grazeVignette.style.opacity = (s.grazeFlash * 0.85).toFixed(3);
    this.ui.hitVignette.style.opacity = (s.hitFlash * 0.92).toFixed(3);

    // Telemetry
    this.ui.telActive.textContent = `${s.activeFish} / ${this.swarm.maxActiveFish}`;
    this.ui.telBestStreak.textContent = `x${s.bestStreak}`;
    this.ui.telGrazes.textContent = `${s.totalGrazes}`;
    this.ui.telHits.textContent = `${s.directHits}`;

    // Boost button cooldown label
    if (this.craft.boostTimer > 0) {
      this.ui.btnBoost.textContent = 'HYDRO-DASHING!';
    } else if (this.craft.boostCooldown > 0) {
      this.ui.btnBoost.textContent = `Dash Ready (${this.craft.boostCooldown.toFixed(1)}s)`;
    } else {
      this.ui.btnBoost.textContent = 'Hydro-Dash Boost [Space]';
    }
  }

  _animate(now) {
    requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      // Combine keyboard / pointer steering
      const keySteer = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      this.craft.steerInput = keySteer !== 0 ? keySteer : this.pointerSteer;

      this.craft.update(dt, this.speedMul, this.swarm.fishPool, this.swarm.safeLaneX);
      this.world.update(dt, this.craft.forwardSpeed);
      this.swarm.update(dt);

      // Auto-restore hull after brief pause if hull hits 0 during Auto-Weave demo
      if (this.craft.hull <= 0 && this.craft.autoPilot) {
        this.craft.hull = this.craft.maxHull;
      }
    }

    this._updateCamera(dt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window._tigerApp = new TigerFishStampedeApp();
});
