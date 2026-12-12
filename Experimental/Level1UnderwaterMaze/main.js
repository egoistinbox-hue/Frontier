import * as THREE from '../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { createInvertedOceanEnv } from './src/InvertedOceanEnv.js?v=13';
import { buildMazeTerrainWorldAsync } from './src/MazeTerrainWorld.js?v=13';
import { createPostGodraysPipeline } from './src/PostGodrays.js?v=13';
import { IntegratorVehicle, createUnrealAndVehicleController } from './src/VehicleAndCamera.js?v=13';
import { createMazeMinimap2D } from './src/MazeMinimap2D.js?v=13';

const StatusOverlayEl = document.getElementById('status-overlay');
const StatusTitleEl = document.getElementById('status-title');
const StatusBadgeEl = document.getElementById('status-badge');
const StatusMsgEl = document.getElementById('status-msg');
const StatusBarFillEl = document.getElementById('status-bar-fill');

function SetStatusLoading(msg, frac = 0.1) {
  if (!StatusOverlayEl) return;
  StatusOverlayEl.classList.remove('hidden', 'is-error');
  if (StatusTitleEl) StatusTitleEl.textContent = 'Loading Level 1 · Underwater Rock 2.0 Maze';
  if (StatusBadgeEl) StatusBadgeEl.textContent = `${Math.round(Math.max(0.05, Math.min(1, frac)) * 100)}%`;
  if (StatusMsgEl) StatusMsgEl.textContent = msg;
  if (StatusBarFillEl) StatusBarFillEl.style.width = `${Math.round(Math.max(5, Math.min(100, frac * 100)))}%`;
}

function HideStatusOverlay() {
  if (!StatusOverlayEl) return;
  StatusOverlayEl.classList.add('hidden');
}

function SetStatusError(err) {
  const txt = (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err);
  if (window.__l1ShowError) window.__l1ShowError(txt);
}

async function Boot() {
  try {
    SetStatusLoading('Initializing WebGL2 HDR & Water Optics Pipeline...', 0.06);

    const Canvas = document.getElementById('viewport-canvas');
    const WorkspaceEl = document.getElementById('workspace');

    const Renderer = new THREE.WebGLRenderer({
      canvas: Canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });

    const Gl = Renderer.getContext();
    if (!Gl) throw new Error('WebGL2 context could not be created.');
    const Dbg = Gl.getExtension('WEBGL_debug_renderer_info');
    const RendererStr = Dbg ? String(Gl.getParameter(Dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const IsSoftwareGl = /swiftshader|llvmpipe|software/i.test(RendererStr + ' ' + String(Gl.getParameter(Gl.RENDERER) || ''));

    Renderer.setPixelRatio(IsSoftwareGl ? 0.55 : Math.min(window.devicePixelRatio || 1, 1.75));
    Renderer.shadowMap.enabled = true;
    Renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    Renderer.toneMapping = THREE.NoToneMapping;

    const Scene = new THREE.Scene();
    const Camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.45, 3800);

    const SharedUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.32, 0.62, -0.71).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.32, 0.58, 0.74).normalize() },
      uSunColor: { value: new THREE.Vector3(1.16, 1.12, 1.00) },
      uDaylight: { value: 1.0 },
      uTwilight: { value: 0.0 },
      uSurfaceY: { value: 44.0 },
      uSwellSpeed: { value: 1.0 },
      uCausticIntensity: { value: 1.25 },
      uCausticScale: { value: 1.0 },
      uWaterVisibility: { value: 135.0 },
      uWaterDensity: { value: 1.0 },
      uWaterTurbidity: { value: 0.38 },
      uStrataContrast: { value: 1.0 },
      uHeadlightPosL: { value: new THREE.Vector3(0, 1, 0) },
      uHeadlightPosR: { value: new THREE.Vector3(0, 1, 0) },
      uHeadlightDir: { value: new THREE.Vector3(0, -0.1, -1) },
      uHeadlightsOn: { value: 1.0 }
    };

    const SunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    SunLight.castShadow = true;
    SunLight.shadow.mapSize.set(IsSoftwareGl ? 1024 : 2048, IsSoftwareGl ? 1024 : 2048);
    SunLight.shadow.camera.near = 2;
    SunLight.shadow.camera.far = 320;
    const ShadowHalf = 115;
    SunLight.shadow.camera.left = -ShadowHalf;
    SunLight.shadow.camera.right = ShadowHalf;
    SunLight.shadow.camera.top = ShadowHalf;
    SunLight.shadow.camera.bottom = -ShadowHalf;
    SunLight.shadow.bias = -0.0005;
    Scene.add(SunLight);
    Scene.add(SunLight.target);

    const HemiLight = new THREE.HemisphereLight(0x4eb8d4, 0x16242a, 0.62);
    Scene.add(HemiLight);

    const OceanEnv = createInvertedOceanEnv(SharedUniforms);
    Scene.add(OceanEnv);

    let MazeConfig = {
      seed: 4107,
      lengthMult: 1.0,
      widthMult: 1.0,
      corridorWidth: 23.0
    };

    let World = await buildMazeTerrainWorldAsync(SharedUniforms, MazeConfig, SetStatusLoading);
    Scene.add(World.group);
    const seedBadgeEl = document.getElementById('maze-seed-badge');
    if (seedBadgeEl) {
      seedBadgeEl.textContent = `SEED ${MazeConfig.seed} · ${(World.totalLengthM / 1000).toFixed(1)}×${World.totalWidthM}m`;
    }

    const Vehicle = new IntegratorVehicle(Scene, World, SharedUniforms);
    const Controller = createUnrealAndVehicleController(Camera, Canvas, Vehicle, World, SyncUiFromController);
    Controller.applyPreset(World.presets[0], true);

    const Minimap = createMazeMinimap2D(document.getElementById('maze-minimap'), World, (wx, wz) => {
      const y = World.surfaceHeight(wx, wz) + 12.0;
      if (Controller.getMode() === 'drive') {
        Vehicle.reset(wx, wz, Math.PI);
      } else {
        Controller.applyPreset({
          pos: new THREE.Vector3(wx, y, wz + 16.0),
          lookAt: new THREE.Vector3(wx, Math.max(y - 3.5, 4.0), wz - 32.0)
        }, true);
      }
    });

    const Post = createPostGodraysPipeline(Renderer, Scene, Camera, SunLight, SharedUniforms);
    Post.setShaftIntensity(1.20);
    Post.setBloomStrength(0.32);

    let SunElevDeg = 38;
    let SunAzimDeg = -18;
    const ActiveShadowDir = new THREE.Vector3(0, 1, 0);

    function UpdateSunAndNightCycle() {
      const el = THREE.MathUtils.degToRad(SunElevDeg);
      const az = THREE.MathUtils.degToRad(SunAzimDeg);
      const sunDir = new THREE.Vector3(
        Math.cos(el) * Math.sin(az),
        Math.sin(el),
        -Math.cos(el) * Math.cos(az)
      ).normalize();
      SharedUniforms.uSunDir.value.copy(sunDir);

      // Moon sits opposite and elevated during night for dramatic underwater lunar lighting
      const moonElev = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(-SunElevDeg + 38, 18, 65));
      const moonAz = az + Math.PI * 0.85;
      SharedUniforms.uMoonDir.value.set(
        Math.cos(moonElev) * Math.sin(moonAz),
        Math.sin(moonElev),
        -Math.cos(moonElev) * Math.cos(moonAz)
      ).normalize();

      // Smooth Day -> Golden Sunset -> Civil Twilight -> Deep Night curves
      const daylight = THREE.MathUtils.smoothstep(SunElevDeg, -7, 16);
      const twilight = Math.exp(-Math.pow((SunElevDeg - 2.5) / 8.5, 2.0));
      SharedUniforms.uDaylight.value = daylight;
      SharedUniforms.uTwilight.value = twilight;

      // Sun & Moon color + Three.js Directional/Hemi intensities
      const dayCol = new THREE.Color(1.16, 1.12, 1.00);
      const sunsetCol = new THREE.Color(1.38, 0.68, 0.34);
      const sunCol = dayCol.clone().lerp(sunsetCol, twilight * 0.82);
      SharedUniforms.uSunColor.value.set(sunCol.r, sunCol.g, sunCol.b);

      if (SunElevDeg > -3) {
        const sunInt = THREE.MathUtils.lerp(0.28, 1.85, THREE.MathUtils.smoothstep(SunElevDeg, -3, 36));
        SunLight.intensity = sunInt;
        SunLight.color.setRGB(
          THREE.MathUtils.clamp(sunCol.r, 0, 1),
          THREE.MathUtils.clamp(sunCol.g, 0, 1),
          THREE.MathUtils.clamp(sunCol.b, 0, 1)
        );
        ActiveShadowDir.copy(sunDir);
        ActiveShadowDir.y = Math.max(ActiveShadowDir.y, 0.14);
        ActiveShadowDir.normalize();
      } else {
        // Full Night: cool pale moonlight casting subtle underwater shadows
        SunLight.intensity = 0.26;
        SunLight.color.setHex(0x6d92c9);
        ActiveShadowDir.copy(SharedUniforms.uMoonDir.value);
      }

      HemiLight.intensity = THREE.MathUtils.lerp(0.10, 0.48, daylight);
      HemiLight.color.setHex(0x4eb8d4).lerp(new THREE.Color(0x162c4d), 1.0 - daylight);
      HemiLight.groundColor.setHex(0x16242a).lerp(new THREE.Color(0x050912), 1.0 - daylight);

      const phaseLabel = SunElevDeg <= -6
        ? 'NIGHT'
        : SunElevDeg <= 1
          ? 'TWILIGHT'
          : SunElevDeg <= 14
            ? 'SUNSET'
            : 'DAY';
      const kpiDay = document.getElementById('kpi-dayphase');
      if (kpiDay) kpiDay.textContent = `${phaseLabel} · ${SunElevDeg.toFixed(0)}°`;
    }
    UpdateSunAndNightCycle();

    function UpdateShadowCameraFollow() {
      const focus = Controller.getMode() === 'drive'
        ? new THREE.Vector3(Vehicle.x, Vehicle.y, Vehicle.z)
        : Camera.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(Camera.quaternion).multiplyScalar(28));
      SunLight.target.position.set(focus.x, 0, focus.z);
      SunLight.position.copy(SunLight.target.position).addScaledVector(ActiveShadowDir, 105);
      SunLight.target.updateMatrixWorld();
    }

    function RebuildPresetButtons() {
      const strip = document.getElementById('preset-strip');
      if (!strip) return;
      strip.innerHTML = '';
      World.presets.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
        btn.textContent = p.name;
        btn.addEventListener('click', () => {
          strip.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          if (Controller.getMode() === 'drive') Controller.setMode('fly');
          Controller.applyPreset(p, false);
        });
        strip.appendChild(btn);
      });
    }
    RebuildPresetButtons();

    function SyncUiFromController(st) {
      const isDrive = st.mode === 'drive';
      document.getElementById('mode-fly-btn')?.classList.toggle('active', !isDrive);
      document.getElementById('mode-drive-btn')?.classList.toggle('active', isDrive);
      const hudMode = document.getElementById('hud-mode');
      if (hudMode) hudMode.textContent = isDrive ? 'Drive Integrator' : 'Unreal FlyCam';
      const rFly = document.getElementById('rng-fly-speed');
      const vFly = document.getElementById('val-fly-speed');
      if (rFly) rFly.value = st.flySpeedMult.toFixed(1);
      if (vFly) vFly.textContent = `${st.flySpeedMult.toFixed(1)}×`;
      const rCh = document.getElementById('rng-chase-dist');
      const vCh = document.getElementById('val-chase-dist');
      if (rCh) rCh.value = st.chaseDistance.toFixed(1);
      if (vCh) vCh.textContent = `${st.chaseDistance.toFixed(1)} m`;
    }

    let SlidersVisible = true;
    function ToggleSliders(force) {
      SlidersVisible = typeof force === 'boolean' ? force : !SlidersVisible;
      WorkspaceEl?.classList.toggle('inspector-hidden', !SlidersVisible);
      const btn = document.getElementById('btn-toggle-sliders');
      if (btn) {
        btn.textContent = SlidersVisible ? 'Hide Sliders · H' : 'Show Sliders · H';
        btn.classList.toggle('active', SlidersVisible);
      }
      setTimeout(HandleResize, 190);
    }
    document.getElementById('btn-toggle-sliders')?.addEventListener('click', () => ToggleSliders());
    document.getElementById('btn-collapse-inline')?.addEventListener('click', () => ToggleSliders(false));

    let MapVisible = true;
    function ToggleMinimap(force) {
      MapVisible = typeof force === 'boolean' ? force : !MapVisible;
      document.getElementById('minimap-card')?.classList.toggle('hidden', !MapVisible);
      const btn = document.getElementById('btn-toggle-map');
      if (btn) {
        btn.textContent = MapVisible ? 'Map · M' : 'Map · Off';
        btn.classList.toggle('active', MapVisible);
      }
    }
    document.getElementById('btn-toggle-map')?.addEventListener('click', () => ToggleMinimap());

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'h') ToggleSliders();
      else if (k === 'm') ToggleMinimap();
    });

    document.getElementById('mode-fly-btn')?.addEventListener('click', () => Controller.setMode('fly'));
    document.getElementById('mode-drive-btn')?.addEventListener('click', () => Controller.setMode('drive'));
    document.getElementById('btn-reset-car')?.addEventListener('click', () => {
      Vehicle.reset(World.entrancePos.x, World.entrancePos.z + 10.0, Math.PI);
    });

    const HeadlightsBtn = document.getElementById('btn-headlights');
    HeadlightsBtn?.addEventListener('click', () => {
      const on = SharedUniforms.uHeadlightsOn.value < 0.5 ? 1.0 : 0.0;
      SharedUniforms.uHeadlightsOn.value = on;
      HeadlightsBtn.textContent = on > 0.5 ? 'Headlights: ON' : 'Headlights: OFF';
      HeadlightsBtn.classList.toggle('active', on > 0.5);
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

    BindSlider('rng-water-vis', 'val-water-vis', (v) => `${v.toFixed(0)} m`, (v) => {
      SharedUniforms.uWaterVisibility.value = v;
      const kpi = document.getElementById('kpi-visibility');
      if (kpi) kpi.textContent = `${v.toFixed(0)} m`;
    });
    BindSlider('rng-water-density', 'val-water-density', (v) => `${v.toFixed(2)}×`, (v) => {
      SharedUniforms.uWaterDensity.value = v;
      const kpi = document.getElementById('kpi-density');
      if (kpi) kpi.textContent = `${v.toFixed(2)}×`;
    });
    BindSlider('rng-water-turbidity', 'val-water-turbidity', (v) => v.toFixed(2), (v) => {
      SharedUniforms.uWaterTurbidity.value = v;
    });
    BindSlider('rng-surface-y', 'val-surface-y', (v) => `${v.toFixed(0)} m`, (v) => {
      SharedUniforms.uSurfaceY.value = v;
    });
    BindSlider('rng-swell', 'val-swell', (v) => `${v.toFixed(2)}×`, (v) => {
      SharedUniforms.uSwellSpeed.value = v;
    });
    BindSlider('rng-sun-elev', 'val-sun-elev', (v) => `${v.toFixed(0)}°`, (v) => {
      SunElevDeg = v;
      UpdateSunAndNightCycle();
    });
    BindSlider('rng-sun-azim', 'val-sun-azim', (v) => `${v.toFixed(0)}°`, (v) => {
      SunAzimDeg = v;
      UpdateSunAndNightCycle();
    });
    BindSlider('rng-caustic-int', 'val-caustic-int', (v) => v.toFixed(2), (v) => {
      SharedUniforms.uCausticIntensity.value = v;
    });
    BindSlider('rng-caustic-scale', 'val-caustic-scale', (v) => `${v.toFixed(2)}×`, (v) => {
      SharedUniforms.uCausticScale.value = v;
    });
    BindSlider('rng-godrays', 'val-godrays', (v) => v.toFixed(2), (v) => {
      Post.setShaftIntensity(v);
    });
    BindSlider('rng-bloom', 'val-bloom', (v) => v.toFixed(2), (v) => {
      Post.setBloomStrength(v);
    });
    BindSlider('rng-strata', 'val-strata', (v) => v.toFixed(2), (v) => {
      SharedUniforms.uStrataContrast.value = v;
    });
    BindSlider('rng-maze-len', 'val-maze-len', (v) => `${v.toFixed(2)}×`, (v) => {
      MazeConfig.lengthMult = v;
    });
    BindSlider('rng-maze-width', 'val-maze-width', (v) => `${v.toFixed(2)}×`, (v) => {
      MazeConfig.widthMult = v;
    });
    BindSlider('rng-lane-width', 'val-lane-width', (v) => `${v.toFixed(0)} m`, (v) => {
      MazeConfig.corridorWidth = v;
    });
    BindSlider('rng-fly-speed', 'val-fly-speed', (v) => `${v.toFixed(1)}×`, (v) => {
      Controller.setFlySpeedMult(v);
    });
    BindSlider('rng-chase-dist', 'val-chase-dist', (v) => `${v.toFixed(1)} m`, (v) => {
      Controller.setChaseDistance(v);
    });

    async function RegenerateMaze() {
      try {
        SetStatusLoading('Regenerating Underwater Rock 2.0 Canyon & Cave Maze...', 0.55);
        MazeConfig.seed = Number(document.getElementById('inp-seed')?.value) || 4107;
        Scene.remove(World.group);
        World = await buildMazeTerrainWorldAsync(SharedUniforms, MazeConfig, SetStatusLoading);
        Scene.add(World.group);
        if (seedBadgeEl) {
          seedBadgeEl.textContent = `SEED ${MazeConfig.seed} · ${(World.totalLengthM / 1000).toFixed(1)}×${World.totalWidthM}m`;
        }
        Vehicle.setWorld(World, true);
        Controller.setWorld(World);
        Minimap.setWorld(World);
        RebuildPresetButtons();
        Controller.applyPreset(World.presets[0], true);
        HideStatusOverlay();
      } catch (err) {
        SetStatusError(err);
      }
    }
    document.getElementById('btn-regen-maze')?.addEventListener('click', RegenerateMaze);

    function HandleResize() {
      const rect = Canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      Camera.aspect = w / h;
      Camera.updateProjectionMatrix();
      Renderer.setSize(w, h, false);
      Post.setSize(w, h);
    }
    window.addEventListener('resize', HandleResize);
    HandleResize();

    let AutoTick = true;

    window.Level1UnderwaterMaze = {
      Scene,
      Camera,
      Vehicle,
      Controller,
      SharedUniforms,
      Post,
      ToggleSliders,
      RegenerateMaze,
      setSunElevation(deg) {
        SunElevDeg = deg;
        const r = document.getElementById('rng-sun-elev');
        const v = document.getElementById('val-sun-elev');
        if (r) r.value = String(deg);
        if (v) v.textContent = `${deg.toFixed(0)}°`;
        UpdateSunAndNightCycle();
      },
      setAutoTick(v) { AutoTick = Boolean(v); },
      getWorld: () => World,
      stepAndRender(dt = 0.016) {
        SharedUniforms.uTime.value += dt;
        Controller.update(dt);
        UpdateShadowCameraFollow();
        Post.render();
        if (MapVisible) Minimap.render(Camera, Vehicle);
      }
    };

    SetStatusLoading('Compiling Underwater Shaders & Rendering First Frame...', 0.96);
    UpdateShadowCameraFollow();
    Post.render();
    if (MapVisible) Minimap.render(Camera, Vehicle);
    HideStatusOverlay();

    let LastT = performance.now();
    function Tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - LastT) * 0.001));
      LastT = now;

      if (AutoTick) {
        SharedUniforms.uTime.value += dt;
        Controller.update(dt);
        UpdateShadowCameraFollow();
        Post.render();
        if (MapVisible) Minimap.render(Camera, Vehicle);

        const hudSpeed = document.getElementById('hud-speed');
        const hudPos = document.getElementById('hud-pos');
        if (Controller.getMode() === 'drive') {
          if (hudSpeed) hudSpeed.textContent = `${Math.abs(Vehicle.speed * 3.6).toFixed(0)} km/h`;
          if (hudPos) hudPos.textContent = `${Vehicle.x.toFixed(0)}, ${Vehicle.y.toFixed(1)}, ${Vehicle.z.toFixed(0)}`;
        } else {
          if (hudSpeed) hudSpeed.textContent = `${Controller.getFlySpeedMult().toFixed(1)}×`;
          if (hudPos) hudPos.textContent = `${Camera.position.x.toFixed(0)}, ${Camera.position.y.toFixed(1)}, ${Camera.position.z.toFixed(0)}`;
        }
      }

      if (IsSoftwareGl) {
        setTimeout(() => requestAnimationFrame(Tick), 65);
      } else {
        requestAnimationFrame(Tick);
      }
    }
    requestAnimationFrame(Tick);
  } catch (err) {
    SetStatusError(err);
  }
}

Boot();
