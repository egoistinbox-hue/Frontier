import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createDesertScene } from './world/sceneDesert.js';
import { createOceanScene } from './world/sceneOcean.js';
import { createCrashDesertScene } from './world/sceneCrashDesert.js';
import { createCrashCityScene } from './world/sceneCrashCity.js';
import { createCrashSnowScene } from './world/sceneCrashSnow.js';
import { cameraPresets, CRASH_SCENES } from './world/presets.js';

// ---------------------------------------------------------------------------
// FRONTIER — procedural shipwreck environments.
// Two switchable scenes (desert / ocean), each built from the same procedural
// ship generator + terrain generator + atmospheric rig. All geometry, colours
// and lighting are generated at runtime; zero textures, zero AI images.
// ---------------------------------------------------------------------------

const app = document.getElementById('app');
const loadbar = document.getElementById('loadbar');
const loadmsg = document.getElementById('loadmsg');
const loading = document.getElementById('loading');
const shotsEl = document.getElementById('shots');
const statsEl = document.getElementById('stats');

const params = new URLSearchParams(location.search);
const START_MODE = params.get('scene') || 'crashDesert';
const SHOT_ONLY = params.get('shot') === '1';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT_ONLY });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, SHOT_ONLY ? 1 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(46, 1, 0.12, 2600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.62;
controls.minDistance = 2.5;
controls.maxDistance = 320;
controls.zoomSpeed = 0.9;

const scenes = {};
let active = null;
let activeName = null;
let activeShot = 0;
let animT = 0;

function setProgress(msg, f) {
  if (loadmsg) loadmsg.textContent = msg;
  if (loadbar) loadbar.style.width = `${Math.round(f * 100)}%`;
}

const PROGRESS = {
  desert: ['Sculpting dunes & hull…', 'Placing debris field…'],
  ocean: ['Raising reef & wreck…', 'Planting coral garden…'],
  crashDesert: ['Loading airframe & carving tears…', 'Sculpting dunes around the wreck…'],
  crashCity: ['Loading airframe & carving tears…', 'Raising the ruined street…'],
  crashSnow: ['Loading airframe & carving tears…', 'Drifting snow over the plateau…'],
};
const SCENE_BUILDERS = {
  desert: createDesertScene,
  ocean: createOceanScene,
  crashDesert: createCrashDesertScene,
  crashCity: createCrashCityScene,
  crashSnow: createCrashSnowScene,
};

// Staged loading so the page paints a progress bar before heavy generation.
async function build(mode) {
  const t0 = performance.now();
  const msg = PROGRESS[mode] ?? ['Generating…', 'Placing props…'];
  setProgress(msg[0], 0.15);
  await nextFrame();
  setProgress(msg[1], 0.45);
  await nextFrame();
  let sc;
  try {
    sc = await SCENE_BUILDERS[mode](renderer, { shadowMap: SHOT_ONLY ? 4096 : 2048 });
  } catch (err) {
    console.error('SCENE BUILD FAILED', err && err.stack || err);
    setProgress('Error: ' + (err && err.message), 1);
    throw err;
  }
  setProgress('Baking light…', 0.85);
  await nextFrame();
  scenes[mode] = sc;
  return sc;
}
const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));

function show(mode, shotIndex = 0) {
  active = scenes[mode];
  activeName = mode;
  activeShot = shotIndex;
  const presets = cameraPresets[mode];
  const p = presets[Math.max(0, Math.min(presets.length - 1, shotIndex))];
  active.applyPreset(p);
  controls.object = active.camera;
  controls.target.set(...(p.focus ?? p.look));
  controls.update();
  camera.near = active.camera.near; camera.far = active.camera.far;
  // build shot buttons
  shotsEl.innerHTML = '';
  presets.forEach((pr, i) => {
    const btn = document.createElement('button');
    btn.textContent = `${i + 1} · ${pr.name}`;
    btn.classList.toggle('on', i === activeShot);
    btn.addEventListener('click', () => { selectShot(i); });
    shotsEl.appendChild(btn);
  });
  document.querySelectorAll('#modebar button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  const cr = CRASH_SCENES[mode];
  const sub = document.getElementById('brandsub');
  const brand = document.querySelector('#brand h1');
  if (brand && cr) {
    brand.textContent = 'FRONTIER';
    if (sub) sub.textContent = `${cr.label} · ${cr.sub}`;
  } else if (sub) sub.textContent = 'SHIPWRECK ENVIRONMENTS · PROCEDURAL AAA BLOCKOUTS';
  controls.target.set(...(p.focus ?? p.look));
}

function selectShot(i) {
  if (!active) return;
  const presets = cameraPresets[activeName];
  const p = presets[i];
  if (!p) return;
  activeShot = i;
  active.applyPreset(p);
  controls.target.set(...(p.focus ?? p.look));
  controls.update();
  document.querySelectorAll('#shots button').forEach((b, k) => b.classList.toggle('on', k === i));
  paint();
}

function paint() {
  const cam = active.camera;
  renderer.render(active.scene, cam);
}

function resize() {
  const w = app.clientWidth || window.innerWidth;
  const h = app.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  if (active) {
    active.camera.aspect = w / h;
    active.camera.updateProjectionMatrix();
  }
}
window.addEventListener('resize', resize);

// ---- HUD wiring ---------------------------------------------------------------
document.querySelectorAll('#modebar button').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mode;
    if (mode === activeName && active) return;
    if (!scenes[mode]) {
      showLoading(true);
      setProgress('Building ' + mode + ' scene…', 0.2);
      await build(mode);
      showLoading(false);
    }
    show(mode, 0);
    paint();
  });
});

window.addEventListener('keydown', (e) => {
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 6) selectShot(n - 1);
  if (e.key === 'd' || e.key === 'D') document.querySelector('[data-mode=crashDesert]')?.click();
  if (e.key === 'c' || e.key === 'C') document.querySelector('[data-mode=crashCity]')?.click();
  if (e.key === 's' || e.key === 'S') document.querySelector('[data-mode=crashSnow]')?.click();
  if (e.key === 'o' || e.key === 'O') document.querySelector('[data-mode=ocean]')?.click();
  if (e.key === 'x' || e.key === 'X') document.querySelector('[data-mode=desert]')?.click();
  if (e.key === 'h' || e.key === 'H') document.querySelectorAll('.hud').forEach((el) => { el.style.display = el.style.display === 'none' ? '' : 'none'; });
});

function showLoading(on) {
  loading.classList.toggle('gone', !on);
  if (on) setProgress('Generating terrain…', 0.05);
}

// ---- main loop ------------------------------------------------------------------
let lastT = performance.now();
let frames = 0, fpsAcc = 0, fps = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!active || SHOT_ONLY) return;
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  animT += dt;
  // controls orbit the *active* scene's camera
  controls.object = active.camera;
  // OrbitControls only drives the camera while the user drags; between
  // interactions the preset framing is left untouched.
  if (dragging) controls.update();
  active.update(dt);
  resizeIfNeeded();
  renderer.render(active.scene, active.camera);
  frames++; fpsAcc += dt;
  if (fpsAcc > 0.5) {
    fps = Math.round(frames / fpsAcc); frames = 0; fpsAcc = 0;
    const info = renderer.info;
    const c = active.camera.position;
    statsEl.innerHTML = `${fps} fps · ${(info.render.triangles / 1000).toFixed(0)}k tris · ${info.render.calls} draws<br>x ${c.x.toFixed(1)} y ${c.y.toFixed(1)} z ${c.z.toFixed(1)}`;
  }
}

let dragging = false;
controls.addEventListener('start', () => { dragging = true; });
controls.addEventListener('end', () => { dragging = false; });

function resizeIfNeeded() {
  const w = app.clientWidth, h = app.clientHeight;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) resize();
}

// ---- boot -------------------------------------------------------------------------
(async function boot() {
  resize();
  const t0 = performance.now();
  await build(START_MODE);
  {
    // pre-warm the remaining scenes only when idle & not in screenshot mode
    const others = ['crashDesert', 'crashCity', 'crashSnow'].filter((k) => k !== START_MODE);
    if (!SHOT_ONLY) {
      let delay = 1600;
      for (const k of others) {
        setTimeout(() => { if (!scenes[k]) build(k); }, delay);
        delay += 3200;
      }
    }
  }
  const shot = parseInt(params.get('shotIdx') || '0', 10);
  show(START_MODE, shot);
  resize();
  // For screenshot mode: compile + render a few frames then expose readiness.
  if (SHOT_ONLY) {
    loading.classList.add('gone');
    loading.style.display = 'none';
    active.update(0.016);
    for (let i = 0; i < 3; i++) { active.update(0.016); renderer.render(active.scene, active.camera); }
    window.__NAN = () => {
      const bad = [];
      for (const [k, sc] of Object.entries(scenes)) {
        sc.scene.traverse((o) => {
          if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
            const P = o.geometry.attributes.position.array;
            let n = 0;
            for (let i = 0; i < P.length; i++) if (!Number.isFinite(P[i])) n++;
            if (n) bad.push({ scene: k, name: o.name || o.type, verts: P.length / 3, nan: n });
          }
        });
      }
      return bad;
    };
    window.__READY = true;
    window.__SCENE = active;
    window.__RENDER = () => renderer.render(active.scene, active.camera);
    window.__SET_SHOT = (mode, idx) => {
      if (!scenes[mode]) return false;
      if (activeName !== mode) {
        // rebuild target scene lazily
        return 'deferred';
      }
      selectShot(idx);
      for (let i = 0; i < 2; i++) { active.update(0.016); renderer.render(active.scene, active.camera); }
      return true;
    };
    // scene switching for multi-shot capture
    window.__GOTO = (mode, idx, cam) => {
      const sc = scenes[mode];
      if (!sc) return false;
      if (cam) {
        sc.camera.fov = cam.fov ?? 46;
        sc.camera.position.set(...cam.pos);
        sc.camera.lookAt(...cam.look);
        sc.camera.near = 0.1; sc.camera.far = 2600;
        sc.camera.updateProjectionMatrix();
        sc.focus.set(...(cam.look));
        const w = app.clientWidth, h = app.clientHeight;
        sc.camera.aspect = w / h; sc.camera.updateProjectionMatrix();
        sc.update(0.016);
        renderer.render(sc.scene, sc.camera);
        return true;
      }
      active = sc; activeName = mode; activeShot = idx;
      const p = cameraPresets[mode][idx];
      sc.applyPreset(p);
      controls.target.set(...(p.focus ?? p.look));
      // sync main camera aspect
      const w = app.clientWidth, h = app.clientHeight;
      sc.camera.aspect = w / h; sc.camera.updateProjectionMatrix();
      for (let i = 0; i < 2; i++) { sc.update(0.016); renderer.render(sc.scene, sc.camera); }
      return true;
    };
    return;
  }
  loading.classList.add('gone');
  lastT = performance.now();
  requestAnimationFrame(loop);
  window.__FRONTIER = { scenes, show, build, renderer, builderKeys: Object.keys(SCENE_BUILDERS) };
  console.log(`Frontier ready in ${(performance.now() - t0).toFixed(0)} ms`);
})();
