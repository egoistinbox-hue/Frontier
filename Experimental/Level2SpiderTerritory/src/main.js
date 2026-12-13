import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  WebTerritoryWorld,
  LIGHTING_PRESETS,
  CAMERA_VIEWS
} from './WebTerritoryWorld.js';
import { ShowcaseController } from './ShowcaseController.js';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 180);

const controller = new ShowcaseController(camera, canvas);
const world = new WebTerritoryWorld(scene);

const state = {
  seed: 1337,
  tension: 0.68,
  density: 1.0,
  enabledTypes: {
    funnel: true,
    cobweb: true,
    drape: true,
    portal: true,
    orb: true
  },
  lighting: 'cave_shaft',
  view: 'territory'
};

world.buildTerritory(state.seed, state);
world.applyLightingPreset(state.lighting);

function updateStats() {
  document.getElementById('statStrands').textContent = world.stats.strands.toLocaleString();
  document.getElementById('statTris').textContent = (world.stats.tris || 0).toLocaleString();
  document.getElementById('statSacs').textContent = world.stats.sacs.toLocaleString();
  document.getElementById('statAnchors').textContent = world.stats.anchorHits.toLocaleString();
}
updateStats();

// Camera view buttons
const viewBar = document.getElementById('viewBar');
const viewButtons = new Map();
Object.entries(CAMERA_VIEWS).forEach(([key, cfg]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'view-btn' + (key === state.view ? ' active' : '');
  btn.textContent = cfg.label;
  btn.addEventListener('click', () => setView(key));
  viewBar.appendChild(btn);
  viewButtons.set(key, btn);
});

function setView(key) {
  const cfg = CAMERA_VIEWS[key];
  if (!cfg) return;
  state.view = key;
  viewButtons.forEach((b, k) => b.classList.toggle('active', k === key));
  controller.setPose(cfg.pos, cfg.target, false);
}

// Lighting preset buttons
const lightingGrid = document.getElementById('lightingGrid');
const lightButtons = new Map();
Object.entries(LIGHTING_PRESETS).forEach(([key, cfg]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-btn' + (key === state.lighting ? ' active' : '');
  btn.textContent = cfg.label;
  btn.addEventListener('click', () => {
    state.lighting = key;
    world.applyLightingPreset(key);
    lightButtons.forEach((b, k) => b.classList.toggle('active', k === key));
  });
  lightingGrid.appendChild(btn);
  lightButtons.set(key, btn);
});

// Panel collapse
const inspector = document.getElementById('inspectorPanel');
document.getElementById('closePanelBtn').addEventListener('click', () => {
  inspector.classList.add('collapsed');
});
document.getElementById('openPanelBtn').addEventListener('click', () => {
  inspector.classList.remove('collapsed');
});

// Archetype checkboxes
const bindCheck = (id, key) => {
  const el = document.getElementById(id);
  el.addEventListener('change', () => {
    state.enabledTypes[key] = el.checked;
    world.rebuildWebs(state);
    updateStats();
  });
};
bindCheck('chkFunnel', 'funnel');
bindCheck('chkCobweb', 'cobweb');
bindCheck('chkDrape', 'drape');
bindCheck('chkPortal', 'portal');
bindCheck('chkOrb', 'orb');
document.getElementById('chkSpiders')?.addEventListener('change', (e) => {
  world.setSpidersVisible(e.target.checked);
});

// Sliders
const bindRange = (id, valId, onChange, rebuild = false) => {
  const el = document.getElementById(id);
  const label = document.getElementById(valId);
  el.addEventListener('input', () => {
    const v = parseFloat(el.value);
    label.textContent = v.toFixed(2);
    onChange(v);
    if (rebuild) {
      world.rebuildWebs(state);
      updateStats();
    }
  });
};

bindRange('rngTension', 'valTension', (v) => { state.tension = v; }, true);
bindRange('rngDensity', 'valDensity', (v) => {
  state.density = v;
  world.sharedUniforms.uDensityScale.value = v;
}, true);
bindRange('rngThick', 'valThick', (v) => { world.sharedUniforms.uThicknessScale.value = v; });
bindRange('rngIrid', 'valIrid', (v) => { world.sharedUniforms.uIridescence.value = v; });
bindRange('rngSheen', 'valSheen', (v) => { world.sharedUniforms.uSheenStrength.value = v; });
bindRange('rngDust', 'valDust', (v) => { world.sharedUniforms.uDustAmount.value = v; });
bindRange('rngWind', 'valWind', (v) => { world.sharedUniforms.uWindAmp.value = v; });

// Seed regeneration
const seedInput = document.getElementById('seedInput');
document.getElementById('regenBtn').addEventListener('click', () => {
  const nextSeed = parseInt(seedInput.value, 10) || 1337;
  state.seed = nextSeed;
  world.buildTerritory(state.seed, state);
  world.applyLightingPreset(state.lighting);
  updateStats();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let paused = false;

// Expose debug handle for automated inspection
window.__spiderTerritory = {
  setView: (key, immediate = true) => {
    const cfg = CAMERA_VIEWS[key];
    if (!cfg) return;
    state.view = key;
    viewButtons.forEach((b, k) => b.classList.toggle('active', k === key));
    controller.setPose(cfg.pos, cfg.target, immediate);
  },
  setLighting: (key) => {
    state.lighting = key;
    world.applyLightingPreset(key);
    lightButtons.forEach((b, k) => b.classList.toggle('active', k === key));
  },
  setPaused: (v) => { paused = Boolean(v); },
  renderOnce: () => {
    controller.update(0.016);
    world.update(clock.elapsedTime);
    renderer.render(scene, camera);
  },
  getStats: () => world.stats,
  getViews: () => Object.keys(CAMERA_VIEWS)
};

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  if (paused) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  controller.update(dt);
  world.update(elapsed);
  renderer.render(scene, camera);
}
animate();
