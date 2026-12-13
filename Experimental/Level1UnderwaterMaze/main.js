import * as THREE from '../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { createRockShowcaseWorldAsync } from './src/RockShowcaseWorld.js?v=17';
import { createShowcaseController } from './src/ShowcaseController.js?v=17';
import { createShowcaseMinimap2D } from './src/ShowcaseMinimap2D.js?v=17';

const StatusOverlayEl = document.getElementById('status-overlay');
const StatusTitleEl = document.getElementById('status-title');
const StatusBadgeEl = document.getElementById('status-badge');
const StatusMsgEl = document.getElementById('status-msg');
const StatusBarFillEl = document.getElementById('status-bar-fill');

function SetStatusLoading(msg, frac = 0.2) {
  if (!StatusOverlayEl) return;
  StatusOverlayEl.classList.remove('hidden', 'is-error');
  if (StatusTitleEl) StatusTitleEl.textContent = 'Sculpting Rock Formation 2.0 Showcase';
  if (StatusBadgeEl) StatusBadgeEl.textContent = `${Math.round(Math.max(0.05, Math.min(1, frac)) * 100)}%`;
  if (StatusMsgEl) StatusMsgEl.textContent = msg;
  if (StatusBarFillEl) StatusBarFillEl.style.width = `${Math.round(Math.max(8, Math.min(100, frac * 100)))}%`;
}

function HideStatusOverlay() {
  if (!StatusOverlayEl) return;
  StatusOverlayEl.classList.add('hidden');
}

function SetStatusError(err) {
  const txt = (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err);
  if (window.__l1ShowError) window.__l1ShowError(txt);
}

const LIGHTING_PRESETS = {
  studio: {
    label: 'STUDIO',
    elev: 38,
    azim: -42,
    keyColor: 0xfff6e8,
    keyInt: 2.35,
    hemiSky: 0x9ec0e6,
    hemiGround: 0x1b202b,
    hemiInt: 0.62,
    rimColor: 0xb7d4ff,
    rimInt: 0.68,
    skyTop: 0x18202c,
    skyHorizon: 0x0b0e14,
    underwater: 0.0,
    exposure: 1.08
  },
  raking: {
    label: 'RAKING',
    elev: 12,
    azim: -68,
    keyColor: 0xffba73,
    keyInt: 2.75,
    hemiSky: 0x7ca2cf,
    hemiGround: 0x1c1718,
    hemiInt: 0.44,
    rimColor: 0x7cb6ff,
    rimInt: 0.72,
    skyTop: 0x191c28,
    skyHorizon: 0x181316,
    underwater: 0.0,
    exposure: 1.10
  },
  noon: {
    label: 'NOON',
    elev: 68,
    azim: -24,
    keyColor: 0xffffff,
    keyInt: 2.55,
    hemiSky: 0xc2daf5,
    hemiGround: 0x262b35,
    hemiInt: 0.72,
    rimColor: 0xd0e4ff,
    rimInt: 0.50,
    skyTop: 0x1c2738,
    skyHorizon: 0x0e131b,
    underwater: 0.0,
    exposure: 1.04
  },
  underwater: {
    label: 'SUBSEA',
    elev: 48,
    azim: -30,
    keyColor: 0xc8f4ff,
    keyInt: 2.25,
    hemiSky: 0x4fc7df,
    hemiGround: 0x0b222e,
    hemiInt: 0.76,
    rimColor: 0x72d8ef,
    rimInt: 0.62,
    skyTop: 0x093549,
    skyHorizon: 0x041925,
    underwater: 1.0,
    exposure: 1.12
  }
};

async function Boot() {
  try {
    SetStatusLoading('Initializing Pure-SDF Rock 2.0 WebGL2 Pipeline...', 0.10);

    const Canvas = document.getElementById('viewport-canvas');
    const WorkspaceEl = document.getElementById('workspace');

    const Renderer = new THREE.WebGLRenderer({
      canvas: Canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });

    const Gl = Renderer.getContext();
    if (!Gl) throw new Error('WebGL2 context could not be created.');
    const Dbg = Gl.getExtension('WEBGL_debug_renderer_info');
    const RendererStr = Dbg ? String(Gl.getParameter(Dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const IsSoftwareGl = /swiftshader|llvmpipe|software/i.test(RendererStr + ' ' + String(Gl.getParameter(Gl.RENDERER) || ''));

    Renderer.setPixelRatio(IsSoftwareGl ? 0.90 : Math.min(window.devicePixelRatio || 1, 2.0));
    Renderer.shadowMap.enabled = true;
    Renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    Renderer.toneMapping = THREE.ACESFilmicToneMapping;
    Renderer.toneMappingExposure = 1.08;

    const Scene = new THREE.Scene();
    const Camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.25, 900);

    const SharedUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.56).normalize() },
      uSunColor: { value: new THREE.Vector3(1.0, 0.96, 0.91) },
      uMicroGrain: { value: 0.80 },
      uStoneContrast: { value: 1.00 },
      uUnderwaterMode: { value: 0.0 },
      uCausticStrength: { value: 0.85 },
      uSkyTop: { value: new THREE.Color(0x18202c) },
      uSkyHorizon: { value: new THREE.Color(0x0b0e14) }
    };

    const KeyLight = new THREE.DirectionalLight(0xfff6e8, 2.35);
    KeyLight.castShadow = true;
    KeyLight.shadow.mapSize.set(2048, 2048);
    KeyLight.shadow.camera.near = 1;
    KeyLight.shadow.camera.far = 160;
    const ShadowHalf = 16;
    KeyLight.shadow.camera.left = -ShadowHalf;
    KeyLight.shadow.camera.right = ShadowHalf;
    KeyLight.shadow.camera.top = ShadowHalf;
    KeyLight.shadow.camera.bottom = -ShadowHalf;
    KeyLight.shadow.bias = -0.00035;
    KeyLight.shadow.normalBias = 0.025;
    Scene.add(KeyLight);
    Scene.add(KeyLight.target);

    const HemiLight = new THREE.HemisphereLight(0x9ec0e6, 0x1b202b, 0.62);
    Scene.add(HemiLight);

    const RimLight = new THREE.DirectionalLight(0xb7d4ff, 0.68);
    Scene.add(RimLight);
    Scene.add(RimLight.target);

    let Seed = 4107;
    let SoloStage = false;
    let ActiveLightPreset = 'studio';
    let SunElevDeg = 38;
    let SunAzimDeg = -42;

    let World = await createRockShowcaseWorldAsync(SharedUniforms, { seed: Seed }, SetStatusLoading);
    Scene.add(World.group);

    let Controller = null;
    let Minimap = null;

    function UpdateExhibitUi() {
      if (!Controller) return;
      const idx = Controller.getActiveIndex();
      const ex = World.exhibits[idx];
      if (!ex) return;

      document.getElementById('exhibit-code').textContent = ex.spec.code;
      document.getElementById('exhibit-badge').textContent = ex.spec.badge;
      document.getElementById('exhibit-title').textContent = ex.spec.name;
      document.getElementById('exhibit-recipe').textContent = ex.spec.recipe;
      document.getElementById('exhibit-tris').textContent = ex.ready
        ? `${ex.triangles.toLocaleString()} tris`
        : 'sculpting...';

      const readyCount = World.exhibits.filter((e) => e.ready).length;
      document.getElementById('hud-exhibit').textContent = `${ex.spec.code} / ${String(World.exhibits.length).padStart(2, '0')}`;
      document.getElementById('hud-ready').textContent = `${readyCount} / ${World.exhibits.length}`;
      document.getElementById('hud-mode').textContent = Controller.getMode() === 'orbit' ? 'Orbit Inspect' : 'Unreal FlyCam';

      const pillText = document.getElementById('bake-status-text');
      if (pillText) {
        pillText.textContent = readyCount === World.exhibits.length
          ? '16 UNIQUE QEF FORMATIONS READY'
          : `SCULPTING ${readyCount}/${World.exhibits.length} UNIQUE FORMATIONS`;
      }

      document.getElementById('mode-orbit-btn')?.classList.toggle('active', Controller.getMode() === 'orbit');
      document.getElementById('mode-fly-btn')?.classList.toggle('active', Controller.getMode() === 'fly');
      document.getElementById('btn-turntable')?.classList.toggle('active', Controller.isAutoRotate());

      document.querySelectorAll('.preset-btn[data-idx]').forEach((btn) => {
        const bIdx = Number(btn.dataset.idx);
        btn.classList.toggle('active', bIdx === idx);
      });

      World.setSoloStage(SoloStage, idx);
    }

    Controller = createShowcaseController(Camera, Canvas, World, UpdateExhibitUi);
    Minimap = createShowcaseMinimap2D(document.getElementById('maze-minimap'), World, (idx) => {
      if (Controller.getMode() === 'fly') Controller.setMode('orbit');
      Controller.frameExhibit(idx, false);
    });

    function BindWorldCallbacks() {
      World.onExhibitReady((ex) => {
        const pill = document.querySelector(`.preset-btn[data-idx="${ex.index}"]`);
        if (pill) pill.classList.remove('is-pending');
        UpdateExhibitUi();
      });
    }
    BindWorldCallbacks();

    function RebuildPresetStrip() {
      const strip = document.getElementById('preset-strip');
      if (!strip) return;
      strip.innerHTML = '';
      World.exhibits.forEach((ex, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn' + (idx === 0 ? ' active' : '') + (ex.ready ? '' : ' is-pending');
        btn.dataset.idx = String(idx);
        btn.textContent = `${ex.spec.code} · ${ex.spec.name.split(' ')[0]}`;
        btn.title = `${ex.spec.code} · ${ex.spec.name}`;
        btn.addEventListener('click', () => {
          if (Controller.getMode() === 'fly') Controller.setMode('orbit');
          Controller.frameExhibit(idx, false);
        });
        strip.appendChild(btn);
      });
    }
    RebuildPresetStrip();

    function UpdateSunVectors() {
      const elRad = THREE.MathUtils.degToRad(SunElevDeg);
      const azRad = THREE.MathUtils.degToRad(SunAzimDeg);
      const sunDir = new THREE.Vector3(
        Math.cos(elRad) * Math.sin(azRad),
        Math.sin(elRad),
        Math.cos(elRad) * Math.cos(azRad)
      ).normalize();
      SharedUniforms.uSunDir.value.copy(sunDir);

      const kpiElev = document.getElementById('kpi-sun-elev');
      if (kpiElev) kpiElev.textContent = `${SunElevDeg.toFixed(0)}°`;
    }

    function ApplyLightingPreset(id) {
      const p = LIGHTING_PRESETS[id] || LIGHTING_PRESETS.studio;
      ActiveLightPreset = id;
      SunElevDeg = p.elev;
      SunAzimDeg = p.azim;

      KeyLight.color.setHex(p.keyColor);
      KeyLight.intensity = p.keyInt;
      HemiLight.color.setHex(p.hemiSky);
      HemiLight.groundColor.setHex(p.hemiGround);
      HemiLight.intensity = p.hemiInt;
      RimLight.color.setHex(p.rimColor);
      RimLight.intensity = p.rimInt;
      SharedUniforms.uSkyTop.value.setHex(p.skyTop);
      SharedUniforms.uSkyHorizon.value.setHex(p.skyHorizon);
      SharedUniforms.uUnderwaterMode.value = p.underwater;
      SharedUniforms.uSunColor.value.set(KeyLight.color.r, KeyLight.color.g, KeyLight.color.b);
      Renderer.toneMappingExposure = p.exposure;

      const sElev = document.getElementById('rng-sun-elev');
      const vElev = document.getElementById('val-sun-elev');
      if (sElev && vElev) { sElev.value = String(p.elev); vElev.textContent = `${p.elev}°`; }
      const sAzim = document.getElementById('rng-sun-azim');
      const vAzim = document.getElementById('val-sun-azim');
      if (sAzim && vAzim) { sAzim.value = String(p.azim); vAzim.textContent = `${p.azim}°`; }
      const sExp = document.getElementById('rng-exposure');
      const vExp = document.getElementById('val-exposure');
      if (sExp && vExp) { sExp.value = p.exposure.toFixed(2); vExp.textContent = p.exposure.toFixed(2); }

      const kpiMode = document.getElementById('kpi-light-mode');
      if (kpiMode) kpiMode.textContent = p.label;
      const kpiExp = document.getElementById('kpi-exposure');
      if (kpiExp) kpiExp.textContent = p.exposure.toFixed(2);

      document.querySelectorAll('.lighting-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.preset === id);
      });
      UpdateSunVectors();
    }
    ApplyLightingPreset('underwater');

    function UpdateShadowAndRimTargets() {
      const idx = Controller.getActiveIndex();
      const ex = World.exhibits[idx];
      const focus = (Controller.getMode() === 'orbit' && ex)
        ? new THREE.Vector3(ex.x, 3.0, ex.z)
        : Camera.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(Camera.quaternion).multiplyScalar(18));

      const half = (Controller.getMode() === 'orbit' || SoloStage) ? 14 : 46;
      if (KeyLight.shadow.camera.right !== half) {
        KeyLight.shadow.camera.left = -half;
        KeyLight.shadow.camera.right = half;
        KeyLight.shadow.camera.top = half;
        KeyLight.shadow.camera.bottom = -half;
        KeyLight.shadow.camera.updateProjectionMatrix();
      }

      const sunDir = SharedUniforms.uSunDir.value;
      KeyLight.target.position.set(focus.x, 0, focus.z);
      KeyLight.position.copy(KeyLight.target.position).addScaledVector(sunDir, 62);
      KeyLight.target.updateMatrixWorld();

      RimLight.target.position.set(focus.x, 2.5, focus.z);
      RimLight.position.set(focus.x - sunDir.x * 48, 22, focus.z - sunDir.z * 48);
      RimLight.target.updateMatrixWorld();
    }

    // UI Controls
    document.querySelectorAll('.lighting-pill').forEach((btn) => {
      btn.addEventListener('click', () => ApplyLightingPreset(btn.dataset.preset));
    });

    document.getElementById('mode-orbit-btn')?.addEventListener('click', () => Controller.setMode('orbit'));
    document.getElementById('mode-fly-btn')?.addEventListener('click', () => Controller.setMode('fly'));
    document.getElementById('btn-prev-exhibit')?.addEventListener('click', () => {
      const next = (Controller.getActiveIndex() - 1 + World.exhibits.length) % World.exhibits.length;
      if (Controller.getMode() === 'fly') Controller.setMode('orbit');
      Controller.frameExhibit(next, false);
    });
    document.getElementById('btn-next-exhibit')?.addEventListener('click', () => {
      const next = (Controller.getActiveIndex() + 1) % World.exhibits.length;
      if (Controller.getMode() === 'fly') Controller.setMode('orbit');
      Controller.frameExhibit(next, false);
    });
    document.getElementById('btn-turntable')?.addEventListener('click', () => {
      Controller.setAutoRotate(!Controller.isAutoRotate());
    });

    const SoloBtn = document.getElementById('btn-solo-stage');
    SoloBtn?.addEventListener('click', () => {
      SoloStage = !SoloStage;
      SoloBtn.classList.toggle('active', SoloStage);
      SoloBtn.textContent = SoloStage ? 'Gallery (All 16)' : 'Solo Stage';
      World.setSoloStage(SoloStage, Controller.getActiveIndex());
    });

    let SlidersHidden = false;
    function ToggleSliders() {
      SlidersHidden = !SlidersHidden;
      WorkspaceEl.classList.toggle('inspector-hidden', SlidersHidden);
      const btn = document.getElementById('btn-hide-sliders');
      if (btn) btn.textContent = SlidersHidden ? 'Show Sliders · H' : 'Hide Sliders · H';
      setTimeout(HandleResize, 190);
    }
    document.getElementById('btn-hide-sliders')?.addEventListener('click', ToggleSliders);
    document.getElementById('btn-inspector-close')?.addEventListener('click', ToggleSliders);

    let MapVisible = true;
    function ToggleMinimap() {
      MapVisible = !MapVisible;
      document.getElementById('minimap-card')?.classList.toggle('hidden', !MapVisible);
      document.getElementById('btn-toggle-map')?.classList.toggle('active', MapVisible);
    }
    document.getElementById('btn-toggle-map')?.addEventListener('click', ToggleMinimap);

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'h') ToggleSliders();
      else if (k === 'm') ToggleMinimap();
    });

    function BindSlider(id, valId, fmt, onChange) {
      const el = document.getElementById(id);
      const out = document.getElementById(valId);
      if (!el || !out) return;
      el.addEventListener('input', () => {
        const v = Number(el.value);
        out.textContent = fmt(v);
        onChange(v);
      });
    }

    BindSlider('rng-sun-elev', 'val-sun-elev', (v) => `${v.toFixed(0)}°`, (v) => {
      SunElevDeg = v;
      UpdateSunVectors();
    });
    BindSlider('rng-sun-azim', 'val-sun-azim', (v) => `${v.toFixed(0)}°`, (v) => {
      SunAzimDeg = v;
      UpdateSunVectors();
    });
    BindSlider('rng-exposure', 'val-exposure', (v) => v.toFixed(2), (v) => {
      Renderer.toneMappingExposure = v;
      const kpi = document.getElementById('kpi-exposure');
      if (kpi) kpi.textContent = v.toFixed(2);
    });
    BindSlider('rng-micro-grain', 'val-micro-grain', (v) => v.toFixed(2), (v) => {
      SharedUniforms.uMicroGrain.value = v;
    });
    BindSlider('rng-stone-contrast', 'val-stone-contrast', (v) => v.toFixed(2), (v) => {
      SharedUniforms.uStoneContrast.value = v;
    });
    BindSlider('rng-fly-speed', 'val-fly-speed', (v) => `${v.toFixed(1)}×`, (v) => {
      Controller.setFlySpeedMult(v);
    });

    async function RegenerateShowcase() {
      try {
        SetStatusLoading('Sculpting 16 Fresh Unique Rock 2.0 Formations...', 0.25);
        Seed = Number(document.getElementById('inp-seed')?.value) || 4107;
        World.dispose();
        Scene.remove(World.group);
        World = await createRockShowcaseWorldAsync(SharedUniforms, { seed: Seed }, SetStatusLoading);
        Scene.add(World.group);
        BindWorldCallbacks();
        Controller.setWorld(World);
        Minimap.setWorld(World);
        RebuildPresetStrip();
        UpdateExhibitUi();
        const badge = document.getElementById('maze-seed-badge');
        if (badge) badge.textContent = `SEED ${Seed} · 16 UNIQUE`;
        HideStatusOverlay();
      } catch (err) {
        SetStatusError(err);
      }
    }
    document.getElementById('btn-regen-showcase')?.addEventListener('click', RegenerateShowcase);

    function HandleResize() {
      const rect = Canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      Camera.aspect = rect.width / rect.height;
      Camera.updateProjectionMatrix();
      Renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
    }
    window.addEventListener('resize', HandleResize);
    HandleResize();

    UpdateExhibitUi();
    HideStatusOverlay();

    let AutoTick = true;
    let LastMs = performance.now();
    const CamFwd = new THREE.Vector3();

    function StepAndRender(dt) {
      SharedUniforms.uTime.value += dt;
      Controller.update(dt);
      UpdateShadowAndRimTargets();
      Renderer.render(Scene, Camera);

      if (MapVisible) {
        Camera.getWorldDirection(CamFwd);
        Minimap.render(Camera.position, CamFwd, Controller.getActiveIndex());
      }
    }

    function FrameLoop(nowMs) {
      const dt = Math.min((nowMs - LastMs) * 0.001, 0.05);
      LastMs = nowMs;
      if (AutoTick) StepAndRender(dt);
      requestAnimationFrame(FrameLoop);
    }
    requestAnimationFrame(FrameLoop);

    window.Level1UnderwaterMaze = {
      Scene,
      Camera,
      Renderer,
      Controller,
      SharedUniforms,
      getWorld: () => World,
      whenAllReady: () => World.whenAllReady(),
      selectExhibit: (idx, instant = true) => {
        if (Controller.getMode() === 'fly') Controller.setMode('orbit');
        Controller.frameExhibit(idx, instant);
      },
      setLightingPreset: (id) => ApplyLightingPreset(id),
      setSoloStage: (solo) => {
        SoloStage = !!solo;
        World.setSoloStage(SoloStage, Controller.getActiveIndex());
      },
      setAutoTick(enabled) { AutoTick = !!enabled; },
      stepAndRender: (dt = 0.016) => StepAndRender(dt)
    };
  } catch (err) {
    console.error('[RockShowcase] Boot failed:', err);
    SetStatusError(err);
  }
}

Boot();
