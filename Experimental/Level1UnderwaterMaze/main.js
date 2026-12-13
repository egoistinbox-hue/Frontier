import * as THREE from '../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { RockShowcaseWorld } from './src/RockShowcaseWorld.js?v=27';
import { createShowcaseController } from './src/ShowcaseController.js?v=27';
import { createShowcaseMinimap2D } from './src/ShowcaseMinimap2D.js?v=27';
import { UNDERWATER_GEOLOGY_VARIANTS } from './src/UnderwaterGeologyCatalog.js?v=27';

const StatusOverlayEl = document.getElementById('status-overlay');
const StatusTitleEl = document.getElementById('status-title');
const StatusBadgeEl = document.getElementById('status-badge');
const StatusMsgEl = document.getElementById('status-msg');
const StatusBarFillEl = document.getElementById('status-bar-fill');

function SetStatusLoading(msg, frac = 0.2) {
  if (!StatusOverlayEl) return;
  StatusOverlayEl.classList.remove('hidden', 'is-error');
  if (StatusTitleEl) StatusTitleEl.textContent = 'Loading Underwater Rock 2.0 Stations';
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
  underwater: {
    label: 'SUBSEA',
    elev: 48,
    azim: -30,
    sunColor: new THREE.Color('#cff4ff'),
    skyColor: new THREE.Color('#4eb7d1'),
    groundColor: new THREE.Color('#0c212c'),
    fogColor: new THREE.Color('#0b374d'),
    zenithColor: new THREE.Color('#1a6988'),
    horizonColor: new THREE.Color('#0b374d'),
    nadirColor: new THREE.Color('#041520'),
    fogDensity: 0.014,
    underwater: 1.0,
    exposure: 1.12
  },
  deeprov: {
    label: 'DEEP ROV',
    elev: 64,
    azim: -18,
    sunColor: new THREE.Color('#eef7ff'),
    skyColor: new THREE.Color('#275068'),
    groundColor: new THREE.Color('#050d14'),
    fogColor: new THREE.Color('#051420'),
    zenithColor: new THREE.Color('#082336'),
    horizonColor: new THREE.Color('#051420'),
    nadirColor: new THREE.Color('#02080e'),
    fogDensity: 0.022,
    underwater: 1.0,
    exposure: 1.18
  },
  reef: {
    label: 'REEF',
    elev: 62,
    azim: -42,
    sunColor: new THREE.Color('#e8fbff'),
    skyColor: new THREE.Color('#6dd2e8'),
    groundColor: new THREE.Color('#19414f'),
    fogColor: new THREE.Color('#13657f'),
    zenithColor: new THREE.Color('#289eb8'),
    horizonColor: new THREE.Color('#13657f'),
    nadirColor: new THREE.Color('#093242'),
    fogDensity: 0.011,
    underwater: 1.0,
    exposure: 1.08
  },
  dry: {
    label: 'DRY LAB',
    elev: 40,
    azim: -48,
    sunColor: new THREE.Color('#fff5e6'),
    skyColor: new THREE.Color('#9abbe0'),
    groundColor: new THREE.Color('#20252f'),
    fogColor: new THREE.Color('#141c28'),
    zenithColor: new THREE.Color('#223042'),
    horizonColor: new THREE.Color('#141c28'),
    nadirColor: new THREE.Color('#0b0f16'),
    fogDensity: 0.002,
    underwater: 0.0,
    exposure: 1.06
  }
};

async function Boot() {
  try {
    SetStatusLoading('Initializing Underwater Geology WebGL2 Pipeline...', 0.12);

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

    Renderer.setPixelRatio(IsSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 2.0));
    Renderer.toneMapping = THREE.NoToneMapping; // Handled cleanly inside shader

    const Scene = new THREE.Scene();
    const Camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.25, 900);

    const SharedUniforms = {
      uSunDir: { value: new THREE.Vector3(0.45, 0.74, 0.48).normalize() },
      uSunColor: { value: new THREE.Color('#cff4ff') },
      uSkyColor: { value: new THREE.Color('#4eb7d1') },
      uGroundColor: { value: new THREE.Color('#0c212c') },
      uFogColor: { value: new THREE.Color('#0b374d') },
      uFogDensity: { value: 0.014 },
      uFogStartOffset: { value: 0.0 },
      uCausticTime: { value: 0.0 },
      uUnderwaterMode: { value: 1.0 },
      uZenithColor: { value: new THREE.Color('#1a6988') },
      uHorizonColor: { value: new THREE.Color('#0b374d') },
      uNadirColor: { value: new THREE.Color('#041520') }
    };

    // Standard lights for instanced cobble rubble
    const KeyLight = new THREE.DirectionalLight(0xcff4ff, 2.0);
    KeyLight.position.set(18, 28, 16);
    Scene.add(KeyLight);
    const HemiLight = new THREE.HemisphereLight(0x4eb7d1, 0x0c212c, 0.85);
    Scene.add(HemiLight);

    let SoloStage = false;
    let VariantMode = 'wide5'; // 'core5' | 'wide5' | 'all10' | 'v1'..'v10' | 'mixed'
    let SunElevDeg = 48;
    let SunAzimDeg = -30;
    let SedimentScale = 1.0;

    const World = new RockShowcaseWorld(Scene, SharedUniforms, (idx, loaded, total, ex) => {
      SetStatusLoading(`Loaded ${ex.spec.code} · ${ex.spec.name} (${ex.triangles.toLocaleString()} tris)`, 0.20 + 0.78 * (loaded / total));
    });

    let Controller = null;
    let Minimap = null;

    function UpdateExhibitUi() {
      if (!Controller) return;
      const idx = Controller.getActiveIndex();
      const ex = World.exhibits[idx];
      if (!ex) return;

      if (World.lineupMode && World.lineupIndex !== idx && ex.ready) {
        World.showLineupForExhibit(idx).then((focus) => {
          if (focus && World.lineupMode && Controller.getActiveIndex() === idx) {
            Controller.frameExhibit(idx, false);
          }
        });
      }

      World.updateSeabedForExhibit(idx);

      document.getElementById('exhibit-code').textContent = ex.spec.code;
      const tierTag = World.lineupTier === 'core5' ? '5 CORE (V1–V5)'
        : (World.lineupTier === 'wide5' ? '5 WIDE (V6–V10)' : 'ALL 10 (V1–V10)');
      document.getElementById('exhibit-badge').textContent = World.lineupMode
        ? `${ex.spec.badge} · ${tierTag}`
        : `${ex.spec.badge} · ${ex.variant.code} ${ex.variant.sizeTag}`;
      document.getElementById('exhibit-title').textContent = ex.spec.name;
      document.getElementById('exhibit-recipe').textContent = ex.spec.recipe;

      const metaEl = document.getElementById('variant-meta');
      if (World.lineupMode && World.lineupEntries.length >= 5) {
        const first = World.lineupEntries[0];
        const last = World.lineupEntries[World.lineupEntries.length - 1];
        const fSpan = Math.max(first.dimensions.x, first.dimensions.y, first.dimensions.z).toFixed(1);
        const lSpan = Math.max(last.dimensions.x, last.dimensions.y, last.dimensions.z).toFixed(1);
        const n = World.lineupEntries.length;
        document.getElementById('exhibit-tris').textContent = `${(World.lineupFocus.totalTris || 0).toLocaleString()} tris (×${n})`;
        if (metaEl) metaEl.textContent = `${first.variant.sizeTag} ${fSpan}m → ${last.variant.sizeTag} ${lSpan}m`;
      } else {
        document.getElementById('exhibit-tris').textContent = ex.ready
          ? `${ex.triangles.toLocaleString()} tris`
          : 'loading...';
        if (metaEl && ex.dimensions) {
          metaEl.textContent = `${ex.variant.code} ${ex.variant.sizeTag} · ${ex.dimensions.x.toFixed(1)}×${ex.dimensions.y.toFixed(1)}×${ex.dimensions.z.toFixed(1)} m`;
        }
      }

      const readyCount = World.exhibits.filter((e) => e.ready).length;
      const vCount = UNDERWATER_GEOLOGY_VARIANTS.length;
      document.getElementById('hud-exhibit').textContent = `${ex.spec.code} / ${String(World.exhibits.length).padStart(2, '0')}`;
      document.getElementById('hud-ready').textContent = `${readyCount * vCount} / ${World.exhibits.length * vCount}`;
      document.getElementById('hud-mode').textContent = Controller.getMode() === 'orbit'
        ? (World.lineupMode ? (World.lineupTier === 'all10' ? '10-Size Lineup' : (World.lineupTier === 'wide5' ? 'Wide 5 Lineup' : 'Core 5 Lineup')) : 'Orbit Inspect')
        : 'Unreal FlyCam';

      const pillText = document.getElementById('bake-status-text');
      if (pillText) {
        pillText.textContent = readyCount === World.exhibits.length
          ? `${World.exhibits.length * vCount} SUBSEA VARIATIONS READY (25×${vCount})`
          : `LOADING ${readyCount}/${World.exhibits.length} STATIONS`;
      }

      document.getElementById('mode-orbit-btn')?.classList.toggle('active', Controller.getMode() === 'orbit');
      document.getElementById('mode-fly-btn')?.classList.toggle('active', Controller.getMode() === 'fly');
      document.getElementById('btn-turntable')?.classList.toggle('active', Controller.isAutoRotate());

      document.querySelectorAll('.preset-btn[data-idx]').forEach((btn) => {
        const isAct = Number(btn.dataset.idx) === idx;
        btn.classList.toggle('active', isAct);
        if (isAct) btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      });

      document.querySelectorAll('.variant-btn[data-vmode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.vmode === VariantMode);
      });

      World.setSoloStage(SoloStage, idx);
    }

    async function SelectExhibit(idx, instant = false) {
      if (Controller.getMode() === 'fly') Controller.setMode('orbit');
      if (VariantMode === 'core5' || VariantMode === 'wide5' || VariantMode === 'all10' || VariantMode === 'lineup') {
        const tier = VariantMode === 'lineup' ? 'wide5' : VariantMode;
        await World.showLineupForExhibit(idx, tier);
      } else if (VariantMode !== 'mixed') {
        await World.setExhibitVariant(idx, VariantMode);
      }
      Controller.frameExhibit(idx, instant);
      UpdateExhibitUi();
    }

    async function SetVariantMode(mode, instant = false) {
      const normalized = mode === 'lineup' ? 'wide5' : mode;
      VariantMode = normalized;
      const idx = Controller.getActiveIndex();
      if (normalized === 'core5' || normalized === 'wide5' || normalized === 'all10') {
        World.setLineupMode(true, idx, normalized);
        await World.showLineupForExhibit(idx, normalized);
      } else {
        World.setLineupMode(false, idx);
        if (normalized === 'mixed') {
          await World.setFloorVariantMode('mixed');
        } else {
          await World.setExhibitVariant(idx, normalized);
        }
      }
      if (Controller.getMode() === 'fly') Controller.setMode('orbit');
      Controller.frameExhibit(idx, instant);
      UpdateExhibitUi();
    }

    const ReadyPromise = World.build();

    Controller = createShowcaseController(Camera, Canvas, World, UpdateExhibitUi);
    Minimap = createShowcaseMinimap2D(document.getElementById('maze-minimap'), World, (idx) => {
      SelectExhibit(idx, false);
    });

    World.onExhibitReady((ex) => {
      const pill = document.querySelector(`.preset-btn[data-idx="${ex.index}"]`);
      if (pill) pill.classList.remove('is-pending');
      if (ex.index === Controller.getActiveIndex()) {
        Controller.frameExhibit(ex.index, true);
      }
      UpdateExhibitUi();
    });

    const SHORT_NAMES = [
      'Pillow', 'Rift', 'Columns', 'Arch', 'Gorge', 'Shelf', 'Spurs', 'Vents',
      'Cascade', 'Cenote', 'Nodules', 'Sea Cave', 'Caprock', 'Bridge', 'Terraces', 'Karst',
      'Keyhole', 'Rope Lava', 'Plates', 'Graben', 'Skylight', 'Sea-Stack', 'Hogback', 'Spires', 'Tunnel'
    ];
    function RebuildPresetStrip() {
      const strip = document.getElementById('preset-strip');
      if (!strip) return;
      strip.innerHTML = '';
      World.exhibits.forEach((ex, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn' + (idx === 0 ? ' active' : '') + (ex.ready ? '' : ' is-pending');
        btn.dataset.idx = String(idx);
        btn.textContent = `${ex.spec.code} · ${ex.spec.shortName || SHORT_NAMES[idx] || ex.spec.name.split(' ')[0]}`;
        btn.title = `${ex.spec.code} · ${ex.spec.name}`;
        btn.addEventListener('click', () => {
          SelectExhibit(idx, false);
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
      KeyLight.position.copy(sunDir).multiplyScalar(42);

      const kpiElev = document.getElementById('kpi-sun-elev');
      if (kpiElev) kpiElev.textContent = `${SunElevDeg.toFixed(0)}°`;
    }

    function ApplyLightingPreset(id) {
      const p = LIGHTING_PRESETS[id] || LIGHTING_PRESETS.underwater;
      SunElevDeg = p.elev;
      SunAzimDeg = p.azim;

      SharedUniforms.uSunColor.value.copy(p.sunColor);
      SharedUniforms.uSkyColor.value.copy(p.skyColor);
      SharedUniforms.uGroundColor.value.copy(p.groundColor);
      SharedUniforms.uFogColor.value.copy(p.fogColor);
      SharedUniforms.uFogDensity.value = p.fogDensity;
      SharedUniforms.uUnderwaterMode.value = p.underwater;
      SharedUniforms.uZenithColor.value.copy(p.zenithColor);
      SharedUniforms.uHorizonColor.value.copy(p.horizonColor);
      SharedUniforms.uNadirColor.value.copy(p.nadirColor);

      KeyLight.color.copy(p.sunColor);
      HemiLight.color.copy(p.skyColor);
      HemiLight.groundColor.copy(p.groundColor);

      const sElev = document.getElementById('rng-sun-elev');
      const vElev = document.getElementById('val-sun-elev');
      if (sElev && vElev) { sElev.value = String(p.elev); vElev.textContent = `${p.elev}°`; }
      const sAzim = document.getElementById('rng-sun-azim');
      const vAzim = document.getElementById('val-sun-azim');
      if (sAzim && vAzim) { sAzim.value = String(p.azim); vAzim.textContent = `${p.azim}°`; }
      const sFog = document.getElementById('rng-fog-density');
      const vFog = document.getElementById('val-fog-density');
      if (sFog && vFog) { sFog.value = p.fogDensity.toFixed(3); vFog.textContent = p.fogDensity.toFixed(3); }

      const kpiMode = document.getElementById('kpi-light-mode');
      if (kpiMode) kpiMode.textContent = p.label;

      document.querySelectorAll('.lighting-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.preset === id);
      });
      UpdateSunVectors();
    }
    ApplyLightingPreset('underwater');

    document.querySelectorAll('.lighting-pill').forEach((btn) => {
      btn.addEventListener('click', () => ApplyLightingPreset(btn.dataset.preset));
    });

    document.getElementById('mode-orbit-btn')?.addEventListener('click', () => Controller.setMode('orbit'));
    document.getElementById('mode-fly-btn')?.addEventListener('click', () => Controller.setMode('fly'));
    document.getElementById('btn-prev-exhibit')?.addEventListener('click', () => {
      const next = (Controller.getActiveIndex() - 1 + World.exhibits.length) % World.exhibits.length;
      SelectExhibit(next, false);
    });
    document.getElementById('btn-next-exhibit')?.addEventListener('click', () => {
      const next = (Controller.getActiveIndex() + 1) % World.exhibits.length;
      SelectExhibit(next, false);
    });
    document.querySelectorAll('.variant-btn[data-vmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SetVariantMode(btn.dataset.vmode, false);
      });
    });
    document.getElementById('btn-turntable')?.addEventListener('click', () => {
      Controller.setAutoRotate(!Controller.isAutoRotate());
    });

    const SoloBtn = document.getElementById('btn-solo-stage');
    SoloBtn?.addEventListener('click', () => {
      SoloStage = !SoloStage;
      SoloBtn.classList.toggle('active', SoloStage);
      SoloBtn.textContent = SoloStage ? `Gallery (All ${World.exhibits.length})` : 'Solo Stage';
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
      else if (k === '0') SetVariantMode('all10', false);
      else if (k === '1') SetVariantMode('v1', false);
      else if (k === '2') SetVariantMode('v2', false);
      else if (k === '3') SetVariantMode('v3', false);
      else if (k === '4') SetVariantMode('v4', false);
      else if (k === '5') SetVariantMode('v5', false);
      else if (k === '6') SetVariantMode('v6', false);
      else if (k === '7') SetVariantMode('v7', false);
      else if (k === '8') SetVariantMode('v8', false);
      else if (k === '9') SetVariantMode('v9', false);
      else if (k === 'g') SetVariantMode('mixed', false);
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
    BindSlider('rng-fog-density', 'val-fog-density', (v) => v.toFixed(3), (v) => {
      SharedUniforms.uFogDensity.value = v;
    });
    BindSlider('rng-sediment', 'val-sediment', (v) => v.toFixed(2), (v) => {
      SedimentScale = v;
      World.volcanicMaterial.uniforms.uSedimentAmount.value = v;
      World.carbonateMaterial.uniforms.uSedimentAmount.value = v * 0.78;
      const kpi = document.getElementById('kpi-sediment');
      if (kpi) kpi.textContent = v.toFixed(2);
    });
    BindSlider('rng-exposure', 'val-exposure', (v) => v.toFixed(2), (v) => {
      const mult = v / 1.10;
      KeyLight.intensity = 2.0 * mult;
    });
    BindSlider('rng-fly-speed', 'val-fly-speed', (v) => `${v.toFixed(1)}×`, (v) => {
      Controller.setFlySpeedMult(v);
    });

    document.getElementById('btn-regen-showcase')?.addEventListener('click', () => {
      const idx = Controller.getActiveIndex();
      const seedVal = Number(document.getElementById('inp-seed')?.value) || 4107;
      SetStatusLoading(`Re-baking Formation ${idx + 1} with live Rock 2.0 QEF...`, 0.45);
      setTimeout(() => {
        try {
          World.reseedExhibit(idx, seedVal + idx * 17);
          Controller.frameExhibit(idx, true);
          UpdateExhibitUi();
          HideStatusOverlay();
        } catch (err) {
          SetStatusError(err);
        }
      }, 30);
    });

    function HandleResize() {
      const rect = Canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      Camera.aspect = rect.width / rect.height;
      Camera.updateProjectionMatrix();
      Renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
    }
    window.addEventListener('resize', HandleResize);
    HandleResize();

    await ReadyPromise;
    UpdateExhibitUi();
    Controller.frameExhibit(0, true);
    HideStatusOverlay();

    let AutoTick = true;
    let LastMs = performance.now();
    const CamFwd = new THREE.Vector3();

    function StepAndRender(dt) {
      SharedUniforms.uCausticTime.value += dt;
      Controller.update(dt);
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
      whenAllReady: () => ReadyPromise,
      selectExhibit: (idx, instant = true) => SelectExhibit(idx, instant),
      setVariantMode: (mode, instant = true) => SetVariantMode(mode, instant),
      setLightingPreset: (id) => ApplyLightingPreset(id),
      setSoloStage: (solo) => {
        SoloStage = !!solo;
        World.setSoloStage(SoloStage, Controller.getActiveIndex());
      },
      setAutoTick(enabled) { AutoTick = !!enabled; },
      stepAndRender: (dt = 0.016) => StepAndRender(dt)
    };
  } catch (err) {
    console.error('[UnderwaterGeology] Boot failed:', err);
    SetStatusError(err);
  }
}

Boot();
