// main.js — Game bootstrap and orchestration for FRONTIER.
// Builds the swamp level from a seed, runs the game loop, wires input,
// interactions, objectives, damage/death, and the UI state machine.
//
// Level registry: each level is a seeded builder. The swamp is the first
// production level; new biomes register here without touching the loop.

import * as THREE from 'three';
import { RNG, hashSeed, randomSeedString } from './rng.js';
import { createTextures } from './textures.js';
import { Terrain, CollisionGrid, WATER_LEVEL } from './terrain.js';
import { Water } from './water.js';
import { Vegetation } from './vegetation.js';
import { Atmosphere } from './atmosphere.js';
import { Wildlife } from './wildlife.js';
import { Player } from './player.js';
import { GameAudio } from './audio.js';
import { UI } from './ui.js';

const QUALITY = {
  high:   { pixelRatio: 2,   shadowSize: 2048, density: 1.0,  rainCount: 1400, mistCount: 34 },
  medium: { pixelRatio: 1.5, shadowSize: 1024, density: 0.7,  rainCount: 900,  mistCount: 24 },
  low:    { pixelRatio: 1,   shadowSize: 512,  density: 0.45, rainCount: 500,  mistCount: 14 },
};

const WEATHER_TOASTS = {
  clear: 'The mist lifts. Sunlight threads the canopy.',
  mist: 'Mist rolls in from the bayou...',
  rain: 'Rain begins to fall on the cypress.',
  storm: 'A storm gathers over the swamp...',
};

let renderer, scene, camera, clock;
let terrain, grid, water, vegetation, atmosphere, wildlife, player;
let audio, ui;
let state = 'menu'; // menu | loading | playing | paused | complete
let currentSeed = '';
let currentQuality = QUALITY.high;
let qualityName = 'high';
let autoCycle = true;
let elapsed = 0;
let spores = 0;
let minimapTimer = 0;
let completeTimer = -1;
const eyePos = new THREE.Vector3();

function nextFrame() {
  return new Promise((res) => requestAnimationFrame(res));
}

function disposeScene() {
  if (!scene) return;
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        for (const key of Object.keys(m)) {
          const v = m[key];
          if (v && v.isTexture) v.dispose();
        }
        m.dispose();
      }
    }
  });
  scene.clear();
}

async function buildLevel(seedStr, quality) {
  state = 'loading';
  ui.hideStart(); ui.hidePause(); ui.hideComplete(); ui.hideHUD();
  const seed = hashSeed(seedStr);
  currentSeed = seedStr;
  history.replaceState(null, '', `#seed=${encodeURIComponent(seedStr)}`);

  const step = async (pct, text, fn) => {
    ui.showLoading(pct, text);
    await nextFrame();
    fn();
  };

  const textures = createTextures(seed);
  await step(0.08, 'Shaping the swamp floor...', () => {
    terrain = new Terrain(seed);
    grid = new CollisionGrid(4);
    scene.add(terrain.buildMesh(textures));
  });
  await step(0.3, 'Raising the cypress giants...', () => {
    vegetation = new Vegetation(scene, terrain, grid, textures, seed, quality.density);
  });
  await step(0.55, 'Flooding the bayou...', () => {
    water = new Water();
    scene.add(water.mesh);
  });
  await step(0.7, 'Setting the light and weather...', () => {
    atmosphere = new Atmosphere(scene, textures, seed, quality);
    atmosphere.onWeatherChange = (w) => ui.toast(WEATHER_TOASTS[w] || w);
    atmosphere.onThunder = (delay) => audio.thunder(delay);
  });
  await step(0.85, 'Waking the wildlife...', () => {
    wildlife = new Wildlife(scene, terrain, vegetation, textures, seed, quality.density);
  });
  await step(0.95, 'Preparing the expedition...', () => {
    if (player) player.detach();
    player = new Player(camera, terrain, grid, water, audio);
    player.attach();
    player.spawn(terrain.spawn);
    player.onDeath = () => {
      ui.fadeToBlack(() => ui.toast('The swamp claims another... you wake on the bank.'));
    };
    ui.prerenderMinimap(terrain);
    ui.setSeedInputs(seedStr);
    ui.setObjective(0, wildlife.wispTotal);
    spores = 0;
    elapsed = 0;
    completeTimer = -1;
  });
  ui.hideLoading();
  state = 'playing';
  ui.showHUD();
  ui.toast('Gather the wisps scattered through the swamp.');
}

function lockPointer() {
  try {
    const p = camera.domElement.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* pointer lock unavailable; pause menu will appear */ }
}

function startPlaying() {
  lockPointer();
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  ui.showPause();
}

function resumeGame() {
  ui.hidePause();
  state = 'playing';
  lockPointer();
}

function completeLevel() {
  state = 'complete';
  document.exitPointerLock && document.exitPointerLock();
  const mm = Math.floor(elapsed / 60), ss = Math.floor(elapsed % 60);
  ui.showComplete(
    `<p>All <strong>${wildlife.wispTotal}</strong> wisps gathered in <strong>${mm}:${String(ss).padStart(2, '0')}</strong>.</p>` +
    `<p>Seed: <strong>${currentSeed}</strong> &nbsp;·&nbsp; Deaths: <strong>${player.deaths}</strong> &nbsp;·&nbsp; Spore blooms: <strong>${spores}</strong></p>` +
    `<p>The swamp exhales. Somewhere, the alligator settles back into the deep.</p>`);
}

function applyQuality(name) {
  qualityName = name;
  currentQuality = QUALITY[name];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, currentQuality.pixelRatio));
  if (atmosphere) atmosphere.setShadowSize(currentQuality.shadowSize);
}

function init() {
  const canvas = document.getElementById('game');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.getElementById('loading-text').textContent =
      'WebGL is not available in this browser, so the swamp cannot be rendered.';
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a120e);
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 900);
  clock = new THREE.Clock();

  audio = new GameAudio();
  const seedFromHash = new URLSearchParams(location.hash.slice(1)).get('seed');
  const initialSeed = seedFromHash || randomSeedString(new RNG((Math.random() * 0xffffffff) >>> 0));

  ui = new UI({
    onStart: (seed, q) => {
      audio.init();
      applyQuality(q);
      startPlaying();
      buildLevel(seed, currentQuality);
    },
    onRandomSeed: (input) => {
      input.value = randomSeedString(new RNG((Math.random() * 0xffffffff) >>> 0));
    },
    onResume: () => resumeGame(),
    onRegenerate: (seed) => {
      startPlaying();
      buildLevel(seed, currentQuality);
    },
    onTimeChange: (h) => { if (atmosphere) atmosphere.timeOfDay = h; },
    onAutoCycle: (on) => { autoCycle = on; },
    onWeatherChange: (w) => { if (atmosphere) atmosphere.setWeather(w); },
    onQualityChange: (q) => applyQuality(q),
    onMute: (m) => audio.setMuted(m),
    onQuitToMenu: () => {
      state = 'menu';
      ui.hidePause(); ui.hideHUD();
      ui.showStart();
      document.exitPointerLock && document.exitPointerLock();
    },
    onNewExpedition: () => {
      const seed = randomSeedString(new RNG((Math.random() * 0xffffffff) >>> 0));
      startPlaying();
      buildLevel(seed, currentQuality);
    },
    onReplaySeed: () => {
      startPlaying();
      buildLevel(currentSeed, currentQuality);
    },
  });
  ui.setSeedInputs(initialSeed);
  ui.showStart();

  document.addEventListener('pointerlockchange', () => {
    if (state === 'playing' && document.pointerLockElement !== canvas) pauseGame();
  });
  canvas.addEventListener('click', () => {
    if (state === 'playing' && document.pointerLockElement !== canvas) lockPointer();
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  renderer.setAnimationLoop(tick);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (state === 'playing' || state === 'paused' || state === 'complete') {
    if (state === 'playing') {
      elapsed += dt;
      if (autoCycle) atmosphere.timeOfDay = (atmosphere.timeOfDay + dt / 25) % 24;
      player.update(dt);
      player.getEyePosition(eyePos);
      atmosphere.underwater = player.isUnderwater();

      const ctx = {
        dt, t,
        playerPos: eyePos,
        playerMode: player.mode,
        playerYaw: player.yaw,
        terrain, water, atmosphere, audio,
        onWispCollected: (n, total) => {
          ui.setObjective(n, total);
          if (n === total) completeTimer = 1.2;
        },
        onDamage: (amt, from) => {
          player.damage(amt, from);
          ui.damageFlash();
        },
        onToast: (msg) => ui.toast(msg),
      };
      atmosphere.update(dt, t, eyePos, water);
      water.update(t, atmosphere.getEnvForWater());
      vegetation.update(t, atmosphere.cur.windAmp);
      wildlife.update(dt, ctx);
      handleInteractions(ctx);

      audio.update(dt, {
        rainI: atmosphere.cur.rainI,
        windAmp: atmosphere.cur.windAmp,
        nightFactor: atmosphere.nightFactor,
      });

      ui.updateHUD(player, atmosphere, t);
      ui.drawCompass(player.yaw, nearestWispBearing());
      minimapTimer -= dt;
      if (minimapTimer <= 0) {
        minimapTimer = 0.2;
        const g = wildlife.gator;
        ui.drawMinimap(eyePos, player.yaw, wildlife.wisps, g,
          ['watch', 'approach', 'lunge', 'retreat'].includes(g.state));
      }

      if (completeTimer > 0) {
        completeTimer -= dt;
        if (completeTimer <= 0) completeLevel();
      }
    } else if (state === 'paused') {
      // Keep the world gently alive behind the pause menu.
      atmosphere.update(dt * 0.2, t, eyePos, water);
      water.update(t, atmosphere.getEnvForWater());
      vegetation.update(t, atmosphere.cur.windAmp);
    }
  }
  renderer.render(scene, camera);
}

function nearestWispBearing() {
  const w = wildlife.nearestWisp(eyePos);
  if (!w) return null;
  return Math.atan2(-(w.pos.x - eyePos.x), -(w.pos.z - eyePos.z));
}

function handleInteractions(ctx) {
  // Wisps: gather on touch or with E.
  const wisp = wildlife.nearestWisp(eyePos, 2.4);
  let prompt = null;
  if (wisp) {
    const d = wisp.pos.distanceTo(eyePos);
    prompt = 'E — Gather the wisp';
    if (player.interactPressed || d < 1.0) {
      wildlife.collectWisp(wisp, ctx);
      player.interactPressed = false;
    }
  }
  // Spore-bloom mushrooms.
  if (!prompt) {
    for (const m of vegetation.mushrooms) {
      if (m.touched) continue;
      if (m.pos.distanceTo(eyePos) < 2.2) {
        prompt = 'E — Touch the spore bloom';
        if (player.interactPressed) {
          m.touched = true;
          m.sprite.visible = false;
          spores++;
          wildlife.bursts.spawn(m.pos, 0x8ff0d8, 26, 2.0, -0.8, 1.1);
          audio.spore();
          player.interactPressed = false;
          if (spores % 5 === 0) ui.toast(`The blooms pulse with spores... (${spores} touched)`);
        }
        break;
      }
    }
  }
  // Frogs: startle them for fun.
  if (!prompt) {
    const frog = wildlife.nearestFrog(eyePos, 2.6);
    if (frog) {
      prompt = 'E — Startle the frog';
      if (player.interactPressed) {
        const pads = vegetation.lilyPads;
        let dest = null;
        if (pads.length) {
          const sorted = [...pads].sort((a, b) => a.distanceTo(frog.pos) - b.distanceTo(frog.pos));
          dest = sorted.find(p => p.distanceTo(eyePos) > 4.5) || sorted[0];
        }
        if (dest) frog._hopTo(ctx, dest.clone());
        player.interactPressed = false;
      }
    }
  }
  if (player.interactPressed) player.interactPressed = false;
  ui.setPrompt(prompt);
}

init();
