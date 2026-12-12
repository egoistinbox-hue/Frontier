import * as THREE from '../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { createInvertedOceanEnv } from './src/InvertedOceanEnv.js';
import { buildMazeTerrainWorld } from './src/MazeTerrainWorld.js';
import { createPostGodraysPipeline } from './src/PostGodrays.js';
import { IntegratorVehicle, createUnrealAndVehicleController } from './src/VehicleAndCamera.js';

const Canvas = document.getElementById('viewport-canvas');
const WorkspaceEl = document.getElementById('workspace');

const Renderer = new THREE.WebGLRenderer({
  canvas: Canvas,
  antialias: false,
  powerPreference: 'high-performance'
});

const Gl = Renderer.getContext();
const Dbg = Gl.getExtension('WEBGL_debug_renderer_info');
const RendererStr = Dbg ? String(Gl.getParameter(Dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
const IsSoftwareGl = /swiftshader|llvmpipe|software/i.test(RendererStr + ' ' + String(Gl.getParameter(Gl.RENDERER) || ''));

Renderer.setPixelRatio(IsSoftwareGl ? 0.55 : Math.min(window.devicePixelRatio || 1, 1.75));
Renderer.shadowMap.enabled = true;
Renderer.shadowMap.type = THREE.PCFSoftShadowMap;
Renderer.toneMapping = THREE.NoToneMapping; // Handled in PostGodrays ACES pass

const Scene = new THREE.Scene();
const Camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.45, 3600);

// Shared shader uniforms across flat seabed, Rock Formation 2.0 caves/arches, overhead sea, and godrays
const SharedUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.32, 0.72, -0.61).normalize() },
  uSunColor: { value: new THREE.Vector3(1.18, 1.12, 0.98) },
  uSurfaceY: { value: 38.0 },
  uSwellSpeed: { value: 1.0 },
  uCausticIntensity: { value: 1.35 },
  uCausticScale: { value: 1.0 },
  uHazeStrength: { value: 0.60 },
  uStrataContrast: { value: 1.0 },
  uHeadlightPosL: { value: new THREE.Vector3(0, 1, 0) },
  uHeadlightPosR: { value: new THREE.Vector3(0, 1, 0) },
  uHeadlightDir: { value: new THREE.Vector3(0, -0.1, -1) },
  uHeadlightsOn: { value: 1.0 }
};

// Lights: overhead refracted sun + cool underwater skylight bounce + cave shadow casting
const SunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
SunLight.castShadow = true;
SunLight.shadow.mapSize.set(IsSoftwareGl ? 1024 : 2048, IsSoftwareGl ? 1024 : 2048);
SunLight.shadow.camera.near = 2;
SunLight.shadow.camera.far = 300;
const ShadowHalf = 115;
SunLight.shadow.camera.left = -ShadowHalf;
SunLight.shadow.camera.right = ShadowHalf;
SunLight.shadow.camera.top = ShadowHalf;
SunLight.shadow.camera.bottom = -ShadowHalf;
SunLight.shadow.bias = -0.0005;
Scene.add(SunLight);
Scene.add(SunLight.target);

const HemiLight = new THREE.HemisphereLight(0x46b8d4, 0x221b14, 0.54);
Scene.add(HemiLight);

// Overhead water ceiling & inverted dome
const OceanEnv = createInvertedOceanEnv(SharedUniforms);
Scene.add(OceanEnv);

// Build initial Level 1 Maze World (10x scale: ~3.3 km x 290 m using Rock Formation 2.0)
let MazeConfig = {
  seed: 4107,
  lengthMult: 1.0,
  widthMult: 1.0,
  corridorWidth: 22.0
};
let World = buildMazeTerrainWorld(SharedUniforms, MazeConfig);
Scene.add(World.group);
document.getElementById('maze-seed-badge').textContent = `SEED ${MazeConfig.seed} · ${(World.totalLengthM / 1000).toFixed(1)}×${World.totalWidthM}m`;

// Controlled Integrator Vehicle + Unreal WASD Camera
const Vehicle = new IntegratorVehicle(Scene, World, SharedUniforms);
const Controller = createUnrealAndVehicleController(Camera, Canvas, Vehicle, World, SyncUiFromController);
Controller.applyPreset(World.presets[0], true);

const Post = createPostGodraysPipeline(Renderer, Scene, Camera, SunLight, SharedUniforms);

// Sun orientation helper
let SunElevDeg = 46;
let SunAzimDeg = -18;
function UpdateSunDirection() {
  const el = THREE.MathUtils.degToRad(SunElevDeg);
  const az = THREE.MathUtils.degToRad(SunAzimDeg);
  const dir = new THREE.Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    -Math.cos(el) * Math.cos(az)
  ).normalize();
  SharedUniforms.uSunDir.value.copy(dir);
}
UpdateSunDirection();

function UpdateShadowCameraFollow() {
  const focus = Controller.getMode() === 'drive'
    ? new THREE.Vector3(Vehicle.x, Vehicle.y, Vehicle.z)
    : Camera.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(Camera.quaternion).multiplyScalar(28));
  SunLight.target.position.set(focus.x, 0, focus.z);
  SunLight.position.copy(SunLight.target.position).addScaledVector(SharedUniforms.uSunDir.value, 95);
  SunLight.target.updateMatrixWorld();
}

// Preset Buttons
function RebuildPresetButtons() {
  const strip = document.getElementById('preset-strip');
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
  document.getElementById('mode-fly-btn').classList.toggle('active', !isDrive);
  document.getElementById('mode-drive-btn').classList.toggle('active', isDrive);
  document.getElementById('hud-mode').textContent = isDrive ? 'Drive Integrator' : 'Unreal FlyCam';
  document.getElementById('rng-fly-speed').value = st.flySpeedMult.toFixed(1);
  document.getElementById('val-fly-speed').textContent = `${st.flySpeedMult.toFixed(1)}×`;
  document.getElementById('rng-chase-dist').value = st.chaseDistance.toFixed(1);
  document.getElementById('val-chase-dist').textContent = `${st.chaseDistance.toFixed(1)} m`;
}

// Hidable Right Inspector Sliders
let SlidersVisible = true;
function ToggleSliders(force) {
  SlidersVisible = typeof force === 'boolean' ? force : !SlidersVisible;
  WorkspaceEl.classList.toggle('inspector-hidden', !SlidersVisible);
  const btn = document.getElementById('btn-toggle-sliders');
  btn.textContent = SlidersVisible ? 'Hide Sliders · H' : 'Show Sliders · H';
  btn.classList.toggle('active', SlidersVisible);
  setTimeout(HandleResize, 190);
}
document.getElementById('btn-toggle-sliders').addEventListener('click', () => ToggleSliders());
document.getElementById('btn-collapse-inline').addEventListener('click', () => ToggleSliders(false));
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (e.key.toLowerCase() === 'h') ToggleSliders();
});

// Mode & Vehicle Controls
document.getElementById('mode-fly-btn').addEventListener('click', () => Controller.setMode('fly'));
document.getElementById('mode-drive-btn').addEventListener('click', () => Controller.setMode('drive'));
document.getElementById('btn-reset-car').addEventListener('click', () => {
  Vehicle.reset(World.entrancePos.x, World.entrancePos.z + 10.0, Math.PI);
});

const HeadlightsBtn = document.getElementById('btn-headlights');
HeadlightsBtn.addEventListener('click', () => {
  const on = SharedUniforms.uHeadlightsOn.value < 0.5 ? 1.0 : 0.0;
  SharedUniforms.uHeadlightsOn.value = on;
  HeadlightsBtn.textContent = on > 0.5 ? 'Headlights: ON' : 'Headlights: OFF';
  HeadlightsBtn.classList.toggle('active', on > 0.5);
});

// Right-Panel Sliders Binding
function BindSlider(id, valId, fmt, onChange) {
  const el = document.getElementById(id);
  const out = document.getElementById(valId);
  el.addEventListener('input', () => {
    const v = Number(el.value);
    out.textContent = fmt(v);
    onChange(v);
  });
}

BindSlider('rng-surface-y', 'val-surface-y', (v) => `${v.toFixed(1)} m`, (v) => {
  SharedUniforms.uSurfaceY.value = v;
  document.getElementById('kpi-ceiling').textContent = `${v.toFixed(0)} m`;
});
BindSlider('rng-sun-elev', 'val-sun-elev', (v) => `${v.toFixed(0)}°`, (v) => {
  SunElevDeg = v;
  UpdateSunDirection();
});
BindSlider('rng-sun-azim', 'val-sun-azim', (v) => `${v.toFixed(0)}°`, (v) => {
  SunAzimDeg = v;
  UpdateSunDirection();
});
BindSlider('rng-swell', 'val-swell', (v) => `${v.toFixed(2)}×`, (v) => {
  SharedUniforms.uSwellSpeed.value = v;
});
BindSlider('rng-caustic-int', 'val-caustic-int', (v) => v.toFixed(2), (v) => {
  SharedUniforms.uCausticIntensity.value = v;
  document.getElementById('kpi-caustics').textContent = `${v.toFixed(2)}×`;
});
BindSlider('rng-caustic-scale', 'val-caustic-scale', (v) => `${v.toFixed(2)}×`, (v) => {
  SharedUniforms.uCausticScale.value = v;
});
BindSlider('rng-godrays', 'val-godrays', (v) => v.toFixed(2), (v) => {
  Post.setShaftIntensity(v);
  document.getElementById('kpi-godrays').textContent = `${v.toFixed(2)}×`;
});
BindSlider('rng-bloom', 'val-bloom', (v) => v.toFixed(2), (v) => {
  Post.setBloomStrength(v);
});
BindSlider('rng-haze', 'val-haze', (v) => v.toFixed(2), (v) => {
  SharedUniforms.uHazeStrength.value = v;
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

function RegenerateMaze() {
  MazeConfig.seed = Number(document.getElementById('inp-seed').value) || 4107;
  Scene.remove(World.group);
  World = buildMazeTerrainWorld(SharedUniforms, MazeConfig);
  Scene.add(World.group);
  document.getElementById('maze-seed-badge').textContent = `SEED ${MazeConfig.seed} · ${(World.totalLengthM / 1000).toFixed(1)}×${World.totalWidthM}m`;
  Vehicle.setWorld(World, true);
  Controller.setWorld(World);
  RebuildPresetButtons();
  Controller.applyPreset(World.presets[0], true);
}
document.getElementById('btn-regen-maze').addEventListener('click', RegenerateMaze);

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

// Expose state for validation & inspection
window.Level1UnderwaterMaze = {
  Scene,
  Camera,
  Vehicle,
  Controller,
  SharedUniforms,
  Post,
  ToggleSliders,
  RegenerateMaze,
  setAutoTick(v) { AutoTick = Boolean(v); },
  getWorld: () => World,
  stepAndRender(dt = 0.016) {
    SharedUniforms.uTime.value += dt;
    Controller.update(dt);
    UpdateShadowCameraFollow();
    Post.render();
  }
};

let LastT = performance.now();
function Tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - LastT) * 0.001));
  LastT = now;

  if (AutoTick) {
    SharedUniforms.uTime.value += dt;
    Controller.update(dt);
    UpdateShadowCameraFollow();
    Post.render();

    if (Controller.getMode() === 'drive') {
      document.getElementById('hud-speed').textContent = `${Math.abs(Vehicle.speed * 3.6).toFixed(0)} km/h`;
      document.getElementById('hud-pos').textContent = `${Vehicle.x.toFixed(0)}, ${Vehicle.y.toFixed(1)}, ${Vehicle.z.toFixed(0)}`;
    } else {
      document.getElementById('hud-speed').textContent = `${Controller.getFlySpeedMult().toFixed(1)}×`;
      document.getElementById('hud-pos').textContent = `${Camera.position.x.toFixed(0)}, ${Camera.position.y.toFixed(1)}, ${Camera.position.z.toFixed(0)}`;
    }
  }

  if (IsSoftwareGl) {
    setTimeout(() => requestAnimationFrame(Tick), 65);
  } else {
    requestAnimationFrame(Tick);
  }
}
requestAnimationFrame(Tick);
