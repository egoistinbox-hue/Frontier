// SandLeviathanApp.js — Multi-Leviathan Desert Canyon Studio
// Features: Small Car-Grabber Hunter + Colossal 172m Drive-Under Arching Leviathan
// + Towering Canyon Gatekeeper + Canyon-Pillar-Wrapped Sentinel + Face Headlights + Drivable Hero Scout Car!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { MechLeviathanRig, LEVIATHAN_THEMES } from './MechLeviathanRig.js';
import { DesertDuneWorld, DesertCarConvoy, sampleDesertHeight, CANYON_GATE } from './DesertArenaAndCars.js';
import { LeviathanSandAI, GiantArchingLeviathanAI, CanyonGuardianAI } from './LeviathanSandAI.js';

export class SandLeviathanApp {
  constructor() {
    this.container = document.getElementById('viewport');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.4, 560);
    this.camera.position.set(42, 18, 62);

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.enabled = false;

    // World + 6 Desert Convoy Cars
    this.world = new DesertDuneWorld(this.scene);
    this.convoy = new DesertCarConvoy(this.scene, this.world);

    // 1. Agile Car-Grabbing Hunter Leviathan (~115 m long — 2x longer!)
    this.hunterRig = new MechLeviathanRig(this.scene, {
      themeKey: 'desertBrass',
      segmentCount: 44,
      bodyScale: 0.94,
      withHeadlights: true,
      withPointLights: true,
    });
    this.hunterAI = new LeviathanSandAI(this.hunterRig, this.world, this.convoy);

    // 2. COLOSSAL LONG ARCHING LEVIATHAN (~355 m long — 2x longer! Soars 42-54m high!)
    this.giantRig = new MechLeviathanRig(this.scene, {
      themeKey: 'desertBrass',
      segmentCount: 92,
      bodyScale: 1.42,
      withHeadlights: true,
      withPointLights: true,
    });
    this.giantAI = new GiantArchingLeviathanAI(this.giantRig, this.world, this.convoy);

    // 3. Entrance-Blocking Towering Gatekeeper Leviathan (~185 m long!)
    this.towerRig = new MechLeviathanRig(this.scene, {
      themeKey: 'desertBrass',
      segmentCount: 54,
      bodyScale: 1.22,
      withHeadlights: true,
      withPointLights: true,
    });

    // 4. Canyon-Pillar-Wrapped Sentinel Leviathan (~200 m long, 3.1-turn spiral coil!)
    this.wrappedRig = new MechLeviathanRig(this.scene, {
      themeKey: 'desertBrass',
      segmentCount: 64,
      bodyScale: 1.12,
      withHeadlights: true,
      withPointLights: false,
    });

    this.guardianAI = new CanyonGuardianAI(this.towerRig, this.wrappedRig, this.world, this.convoy);
    this.allRigs = [this.hunterRig, this.giantRig, this.towerRig, this.wrappedRig];

    this.camMode = 'CINEMATIC'; // 'CINEMATIC' | 'UNDER_ARC' | 'CANYON_GUARDIANS' | 'JAW_HEADLIGHTS' | 'FREE_ORBIT'
    this.paused = false;
    this.crimsonHeadlights = false;
    this.cinematicAngle = 0.62;
    this.camPosLerp = new THREE.Vector3(46, 18, 58);
    this.camLookLerp = new THREE.Vector3(0, 12, -16);
    this.keys = { w: false, s: false, a: false, d: false };

    this._cacheUI();
    this._bindEvents();
    this._setCameraMode('CINEMATIC');

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _cacheUI() {
    this.ui = {
      hudState: document.getElementById('hud-state'),
      hudUnderArcs: document.getElementById('hud-under-arcs'),
      hudDragged: document.getElementById('hud-dragged'),
      hudGate: document.getElementById('hud-gate'),
      hudGrabbed: document.getElementById('hud-grabbed'),
      eventBanner: document.getElementById('event-banner'),
      drivePill: document.getElementById('drive-pill'),
      btnPause: document.getElementById('btn-pause'),
      btnHeadlights: document.getElementById('btn-headlights'),
      btnRespawn: document.getElementById('btn-respawn'),
      btnDriveMode: document.getElementById('btn-drive-mode'),
      sliderSpeed: document.getElementById('slider-speed'),
      valSpeed: document.getElementById('val-speed'),
      selTheme: document.getElementById('sel-theme'),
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

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();

      if (k === 'w' || e.key === 'ArrowUp') { this.keys.w = true; this._enableManualDrive(); }
      else if (k === 's' || e.key === 'ArrowDown') { this.keys.s = true; this._enableManualDrive(); }
      else if (k === 'a' || e.key === 'ArrowLeft') { this.keys.a = true; this._enableManualDrive(); }
      else if (k === 'd' || e.key === 'ArrowRight') { this.keys.d = true; this._enableManualDrive(); }
      else if (k === '1') this._triggerArchSurge();
      else if (k === '2') this._triggerHunterGrab();
      else if (k === '3') this._triggerCanyonAmbush();
      else if (k === '4') this._toggleHeadlightMode();
      else if (k === '5') this.convoy.respawnAllCars();
      else if (k === '6') this._triggerGroundHumpSnake();
      else if (e.code === 'Space') {
        e.preventDefault();
        this.paused = !this.paused;
        this.ui.btnPause.textContent = this.paused ? 'Resume [Space]' : 'Pause [Space]';
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.keys.w = false;
      else if (k === 's' || e.key === 'ArrowDown') this.keys.s = false;
      else if (k === 'a' || e.key === 'ArrowLeft') this.keys.a = false;
      else if (k === 'd' || e.key === 'ArrowRight') this.keys.d = false;
    });

    document.getElementById('act-arch').addEventListener('click', () => this._triggerArchSurge());
    document.getElementById('act-grab').addEventListener('click', () => this._triggerHunterGrab());
    document.getElementById('act-canyon').addEventListener('click', () => this._triggerCanyonAmbush());
    const btnSnake = document.getElementById('act-snake');
    if (btnSnake) btnSnake.addEventListener('click', () => this._triggerGroundHumpSnake());
    this.ui.btnHeadlights.addEventListener('click', () => this._toggleHeadlightMode());
    this.ui.btnRespawn.addEventListener('click', () => this.convoy.respawnAllCars());

    this.ui.btnDriveMode.addEventListener('click', () => {
      this.convoy.manualHeroMode = !this.convoy.manualHeroMode;
      if (this.convoy.manualHeroMode) this._setCameraMode('UNDER_ARC');
      this._updateDriveUI();
    });

    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this._setCameraMode(btn.dataset.cam));
    });

    this.ui.btnPause.addEventListener('click', () => {
      this.paused = !this.paused;
      this.ui.btnPause.textContent = this.paused ? 'Resume [Space]' : 'Pause [Space]';
    });

    this.ui.sliderSpeed.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.hunterAI.speedMul = v;
      this.giantAI.speedMul = v;
      this.guardianAI.speedMul = v;
      this.ui.valSpeed.textContent = `${v.toFixed(2)}x`;
    });

    this.ui.selTheme.addEventListener('change', (e) => {
      const key = e.target.value;
      if (!LEVIATHAN_THEMES[key]) return;
      for (const rig of this.allRigs) rig.setTheme(key);
    });

    this.ui.btnTogglePanel.addEventListener('click', () => {
      const collapsed = this.ui.panel.classList.toggle('collapsed');
      this.ui.btnTogglePanel.textContent = collapsed ? 'Controls' : 'Hide';
    });
  }

  _enableManualDrive() {
    if (!this.convoy.manualHeroMode) {
      this.convoy.manualHeroMode = true;
      if (this.camMode !== 'UNDER_ARC' && this.camMode !== 'FREE_ORBIT') {
        this._setCameraMode('UNDER_ARC');
      }
      this._updateDriveUI();
    }
  }

  _updateDriveUI() {
    if (this.convoy.manualHeroMode) {
      this.ui.btnDriveMode.textContent = 'Hero Car: MANUAL [WASD]';
      this.ui.btnDriveMode.classList.add('active');
      this.ui.drivePill.textContent = 'DRIVING SCOUT CAR [WASD / Arrows] — Drive Under the Giant Arches or Into the Canyon!';
    } else {
      this.ui.btnDriveMode.textContent = 'Hero Car: AUTO UNDER-ARC RUN';
      this.ui.btnDriveMode.classList.remove('active');
      this.ui.drivePill.textContent = 'Press WASD / Arrows to Drive Under the Giant Arches Yourself!';
    }
  }

  _triggerArchSurge() {
    this.giantAI.triggerArchSurge();
    this.hunterAI.stats.lastEvent = 'COLOSSAL 172m LEVIATHAN ARCHING OVER HIGHWAY — DRIVE UNDERNEATH!';
    this.hunterAI.stats.lastEventTimer = 3.0;
  }

  _triggerHunterGrab() {
    this.hunterAI.triggerManeuver('AMBUSH_GRAB');
  }

  _triggerGroundHumpSnake() {
    this.hunterAI.triggerManeuver('GROUND_HUMP_SNAKE');
    this.giantAI.triggerGroundHumpSnake();
    this.hunterAI.stats.lastEvent = 'CURVED GROUND-HUMP SNAKING! CUTTING OFF OUTER FLANKS TO HERD PLAYERS TO CENTER!';
    this.hunterAI.stats.lastEventTimer = 3.2;
  }

  _triggerCanyonAmbush() {
    this.convoy.sendHeroToCanyonGate();
    this.guardianAI.triggerGateAmbush();
    this._setCameraMode('CANYON_GUARDIANS');
    this.hunterAI.stats.lastEvent = 'CANYON ENTRANCE BLOCKED — TOWERING & WRAPPED GUARDIANS LOCKING HEADLIGHTS!';
    this.hunterAI.stats.lastEventTimer = 3.4;
    this._updateDriveUI();
  }

  _toggleHeadlightMode() {
    this.crimsonHeadlights = !this.crimsonHeadlights;
    for (const rig of this.allRigs) {
      rig.setHeadlightAlert(this.crimsonHeadlights, true);
    }
    this.ui.btnHeadlights.textContent = this.crimsonHeadlights
      ? '[4] Face Headlights: CRIMSON ALERT'
      : '[4] Face Headlights: HIGH-BEAM FLOOD';
    this.ui.btnHeadlights.classList.toggle('active', this.crimsonHeadlights);
  }

  _setCameraMode(mode) {
    this.camMode = mode;
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === mode);
    });

    if (mode === 'FREE_ORBIT') {
      this.orbit.enabled = true;
      this.orbit.target.set(0, 12, -28);
      this.camera.position.set(62, 34, 54);
      this.orbit.update();
    } else {
      this.orbit.enabled = false;
    }
  }

  _updateCamera(dt) {
    if (this.camMode === 'FREE_ORBIT') {
      this.orbit.update();
      return;
    }

    const tgtPos = new THREE.Vector3();
    const tgtLook = new THREE.Vector3();

    if (this.camMode === 'CINEMATIC') {
      // Wide blockbuster framing capturing the Colossal 172m Arching Leviathan, Under-Arc Cars, AND Canyon Guardians behind!
      this.cinematicAngle += dt * 0.10;
      const cx = Math.sin(this.cinematicAngle) * 58;
      const cz = 46 + Math.cos(this.cinematicAngle) * 24;
      const cg = sampleDesertHeight(cx, cz);
      tgtPos.set(cx, Math.max(cg + 14.0, 18.0), cz);
      tgtLook.set(0, 13.5, -26);
    } else if (this.camMode === 'UNDER_ARC') {
      // Thrilling chase cam directly behind Frontier Scout 01 driving UNDER the towering giant Leviathan arches!
      const hero = this.convoy.getHeroCar();
      const bx = hero.x - Math.sin(hero.heading) * 12.5;
      const bz = hero.z - Math.cos(hero.heading) * 12.5;
      const bg = sampleDesertHeight(bx, bz);
      tgtPos.set(bx, Math.max(bg + 4.4, hero.y + 4.4), bz);
      tgtLook.set(
        hero.x + Math.sin(hero.heading) * 18.0,
        hero.y + 5.8, // Tilted slightly upward so you see the massive mechanical belly arching right overhead!
        hero.z + Math.cos(hero.heading) * 18.0
      );
    } else if (this.camMode === 'CANYON_GUARDIANS') {
      // Epic low entrance view facing the Canyon Mouth: Towering Gatekeeper (right) + Pillar-Wrapped Sentinel (left) sweeping headlights!
      const sway = Math.sin(performance.now() * 0.00035) * 10.0;
      const cx = sway;
      const cz = -20;
      const cg = sampleDesertHeight(cx, cz);
      tgtPos.set(cx, cg + 7.5, cz);
      tgtLook.set(-3.5, 19.5, CANYON_GATE.centerZ);
    } else if (this.camMode === 'JAW_HEADLIGHTS') {
      // Close-up dramatic face cam on the Towering Gatekeeper or Giant Arching Leviathan's headlights & jaws!
      const head = this.giantAI.wasAboveSand ? this.giantAI.headPos : this.towerRig.headGroup.position;
      const dir = this.giantAI.wasAboveSand
        ? this.giantAI.headDir
        : new THREE.Vector3(0, 0, 1).applyQuaternion(this.towerRig.headGroup.quaternion);
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      side.normalize();
      const gx = head.x + dir.x * 20.0 + side.x * 12.0;
      const gz = head.z + dir.z * 20.0 + side.z * 12.0;
      const gg = sampleDesertHeight(gx, gz);
      tgtPos.set(gx, Math.max(gg + 4.5, head.y + 3.5), gz);
      tgtLook.set(head.x + dir.x * 2.5, Math.max(gg + 1.0, head.y), head.z + dir.z * 2.5);
    }

    const lerpRate = this.camMode === 'UNDER_ARC' ? 7.5 : 4.0;
    this.camPosLerp.lerp(tgtPos, Math.min(1, dt * lerpRate));
    this.camLookLerp.lerp(tgtLook, Math.min(1, dt * (lerpRate + 1.5)));

    const shakeAmt = this.hunterAI.cameraShakePulse * 0.7;
    this.camera.position.set(
      this.camPosLerp.x + (Math.random() - 0.5) * shakeAmt,
      this.camPosLerp.y + (Math.random() - 0.5) * shakeAmt,
      this.camPosLerp.z + (Math.random() - 0.5) * shakeAmt
    );
    this.camera.lookAt(this.camLookLerp);
  }

  _updateHUD() {
    const hs = this.hunterAI.stats;
    const gs = this.giantAI.stats;
    const cs = this.guardianAI.stats;

    this.ui.hudState.textContent = cs.isBlocking ? cs.gateStatus : hs.stateLabel;
    this.ui.hudUnderArcs.textContent = `${gs.underArcPasses}`;
    this.ui.hudDragged.textContent = `${hs.carsDraggedUnderground}`;
    this.ui.hudGate.textContent = cs.isBlocking ? 'BLOCKED!' : 'WAITING';
    this.ui.hudGate.classList.toggle('alert', cs.isBlocking);
    this.ui.hudGrabbed.textContent = hs.grabbedCarName;
    this.ui.hudGrabbed.classList.toggle('alert', hs.grabbedCarName !== 'NONE');

    if (hs.lastEventTimer > 0) {
      this.ui.eventBanner.textContent = hs.lastEvent;
      this.ui.eventBanner.classList.add('visible');
    } else {
      this.ui.eventBanner.classList.remove('visible');
    }
  }

  _animate(now) {
    requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      this.convoy.heroInput.throttle = (this.keys.w ? 1 : 0) - (this.keys.s ? 1 : 0);
      this.convoy.heroInput.steer = (this.keys.d ? 1 : 0) - (this.keys.a ? 1 : 0);

      this.hunterAI.update(dt);
      this.giantAI.update(dt);
      this.guardianAI.update(dt);

      this.hunterRig.headGroup.updateMatrixWorld(true);
      this.convoy.update(dt, this.hunterRig.grabSocket);
      this.world.update(dt);
    }

    this._updateCamera(dt);
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window._leviathanApp = new SandLeviathanApp();
});
