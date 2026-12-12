import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { UnrealCameraController } from './UnrealCameraController.js';
import { createMosquitoMaterials, createHighwayRoadTexture, createStudioEnvMap } from './MosquitoMaterials.js';
import { buildMosquitoRig } from './MosquitoRigAndFlight.js?v=20261210g';
import { createTargetExpeditionRover } from './MosquitoVehicle.js?v=20261210g';
import { createMosquitoSquadron } from './MosquitoSwarmAI.js?v=20261210g';

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

const container = document.getElementById('viewport');
const tagLayer  = document.getElementById('tagLayer');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#243447');
scene.fog = new THREE.FogExp2('#243447', 0.0085);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.04, 340);

// REAL UNREAL ENGINE 5 VIEWPORT CAMERA!
// RMB Drag = Free Look | RMB + WASD/QE = Fly | RMB + Scroll = Fly Speed | LMB = Orbit | MMB = Pan | F = Focus
const flySpeedBadge = document.getElementById('flySpeedBadge');
const unrealCam = new UnrealCameraController(camera, renderer.domElement, (spd) => {
  if (flySpeedBadge) flySpeedBadge.textContent = `${spd.toFixed(1)} m/s`;
});

// Crisp Cinematic Lighting + PMREM Environment
const hemiLight = new THREE.HemisphereLight(0xcbe4ff, 0x3b2f24, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
sunLight.position.set(16, 24, 14);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 80;
const sBound = 18;
sunLight.shadow.camera.left = -sBound;
sunLight.shadow.camera.right = sBound;
sunLight.shadow.camera.top = sBound;
sunLight.shadow.camera.bottom = -sBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x60b8ff, 0.95);
rimLight.position.set(-14, 10, -12);
scene.add(rimLight);

scene.environment = createStudioEnvMap(renderer);

// =========================================================================
// ENDLESS DESERT CANYON PROVING HIGHWAY
// =========================================================================
const highwayWorld = new THREE.Group();
scene.add(highwayWorld);

const roadTex = createHighwayRoadTexture();
const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.84, metalness: 0.08 });
const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 260), roadMat);
roadMesh.rotation.x = -Math.PI / 2;
roadMesh.receiveShadow = true;
highwayWorld.add(roadMesh);

const desertMat = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.95, metalness: 0.02 });
const desertPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), desertMat);
desertPlane.rotation.x = -Math.PI / 2;
desertPlane.position.y = -0.04;
desertPlane.receiveShadow = true;
highwayWorld.add(desertPlane);

const rockGeo = new THREE.DodecahedronGeometry(2.6, 1);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b4e38, roughness: 0.92, metalness: 0.05 });
const postGeo = new THREE.BoxGeometry(0.14, 1.15, 0.14);
const postMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.5 });
const roadsideProps = [];
for (let i = 0; i < 28; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const z = -60 + i * 9.5;
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.scale.set(1.1 + (i % 3) * 0.7, 0.7 + (i % 4) * 0.65, 1.0 + (i % 2) * 0.8);
  rock.position.set(side * (13.5 + (i % 4) * 3.2), rock.scale.y * 1.1, z);
  rock.rotation.y = i * 1.3;
  rock.castShadow = true;
  highwayWorld.add(rock);

  const post = new THREE.Mesh(postGeo, postMat);
  post.position.set(side * 8.4, 0.58, z);
  highwayWorld.add(post);
  roadsideProps.push({ rock, post, z });
}

// =========================================================================
// LIQUID SIPHON & TOUCHDOWN VFX PARTICLES
// =========================================================================
const vfxGroup = new THREE.Group();
scene.add(vfxGroup);
const vfxParticles = [];
const dropGeo = new THREE.SphereGeometry(0.055, 8, 6);

function spawnMosquitoVfx(pos, kind, colorHex = 0xff8c1a) {
  const count = kind === 'siphon' ? 2 : (kind === 'land' ? 5 : 6);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(dropGeo, mat);
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.14,
      pos.y + (Math.random() - 0.5) * 0.10,
      pos.z + (Math.random() - 0.5) * 0.14
    );
    const spd = kind === 'siphon' ? 0.6 : 2.2;
    vfxGroup.add(mesh);
    vfxParticles.push({
      mesh, mat,
      vx: (Math.random() - 0.5) * spd,
      vy: kind === 'siphon' ? (0.9 + Math.random() * 0.8) : (0.6 + Math.random() * 1.8),
      vz: (Math.random() - 0.5) * spd,
      age: 0,
      maxAge: kind === 'siphon' ? 0.48 : 0.65,
    });
  }
}

// =========================================================================
// BUILD EXPEDITION ROVER + 5-MOSQUITO PREDATOR SQUADRON + SOLO HERO STAGE!
// =========================================================================
const mosquitoMaterials = createMosquitoMaterials();

let squadron = null;
const rover = createTargetExpeditionRover(() => {
  if (squadron) squadron.shakeAllOff();
});
highwayWorld.add(rover.root);

squadron = createMosquitoSquadron(mosquitoMaterials, rover, spawnMosquitoVfx);
highwayWorld.add(squadron.root);

// Solo Hero Inspection Stage (1.0x Full Scale Mosquito on a metallic deck + optional sloped terrain pad for IK walk!)
const soloStage = new THREE.Group();
soloStage.visible = false;
scene.add(soloStage);

// Grid & metallic test platform (flat for Landing/Siphon, gentle 3D wave contour for Solo Walk IK!)
const soloFlatDeck = new THREE.Mesh(
  new THREE.CylinderGeometry(3.6, 3.9, 0.24, 36),
  new THREE.MeshStandardMaterial({ color: 0x222934, roughness: 0.45, metalness: 0.65 })
);
soloFlatDeck.position.y = -0.12;
soloFlatDeck.receiveShadow = true;
soloStage.add(soloFlatDeck);

const soloGrid = new THREE.GridHelper(7.2, 24, 0x64748b, 0x334155);
soloGrid.position.y = 0.004;
soloStage.add(soloGrid);

// Curved 3D test surface mesh for Solo 6-Leg Surface IK Walk inspection!
function soloWaveHeight(x, z) {
  return 0.16 * Math.sin(z * 0.95) * Math.cos(x * 0.55);
}
function soloWaveSampler(p, outPos, outNorm) {
  const y = soloWaveHeight(p.x, p.z);
  const eps = 0.04;
  const dydx = (soloWaveHeight(p.x + eps, p.z) - soloWaveHeight(p.x - eps, p.z)) / (2 * eps);
  const dydz = (soloWaveHeight(p.x, p.z + eps) - soloWaveHeight(p.x, p.z - eps)) / (2 * eps);
  outPos.set(p.x, y, p.z);
  outNorm.set(-dydx, 1, -dydz).normalize();
}
function soloFlatSampler(p, outPos, outNorm) {
  outPos.set(p.x, 0.0, p.z);
  outNorm.set(0, 1, 0);
}

const waveGeo = new THREE.PlaneGeometry(7.2, 10.0, 48, 64);
waveGeo.rotateX(-Math.PI / 2);
const wPos = waveGeo.attributes.position;
for (let i = 0; i < wPos.count; i++) {
  wPos.setY(i, soloWaveHeight(wPos.getX(i), wPos.getZ(i)));
}
waveGeo.computeVertexNormals();
const soloWaveDeck = new THREE.Mesh(
  waveGeo,
  new THREE.MeshStandardMaterial({ color: 0x2a3646, roughness: 0.48, metalness: 0.55, wireframe: false })
);
soloWaveDeck.receiveShadow = true;
soloWaveDeck.visible = false;
soloStage.add(soloWaveDeck);

const soloPortRing = new THREE.Mesh(
  new THREE.CylinderGeometry(0.24, 0.28, 0.08, 16),
  new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xd95f02, emissiveIntensity: 0.8, roughness: 0.25 })
);
soloPortRing.position.set(0, 0.03, 0.64);
soloStage.add(soloPortRing);

const soloMosquito = buildMosquitoRig(mosquitoMaterials, { scale: 1.0 });
soloStage.add(soloMosquito.root);

// Projected HUD tags for all 5 Squadron Mosquitoes
const mosqTags = squadron.mosquitoes.map((m) => {
  const el = document.createElement('div');
  el.className = 'mosq-tag';
  el.innerHTML = `<span class="tag-cs">${m.callsign}</span> <span class="tag-st"></span>`;
  tagLayer.appendChild(el);
  return { el, stEl: el.querySelector('.tag-st'), mosq: m };
});

// =========================================================================
// STUDIO MODES & UNREAL CAMERA PRESETS (ZERO CAMERA FIGHTING!)
// =========================================================================
let studioMode = 'liveHunt'; // 'liveHunt' | 'soloFlight' | 'soloLanding' | 'soloWalkIK' | 'soloSiphon'
let anchorMode = 'rover';    // 'rover' | 'mosquito' | 'free'
let timeScale  = 1.0;
let showTags   = true;
let soloCycleClock = 0;
let soloWalkZ = -2.4;

const _prevAnchor = new THREE.Vector3();
let _hasPrevAnchor = false;
let _trackedMosqId = 0;

function pickMostActiveMosquito() {
  const prio = { SIPHONING: 4, NAVIGATING: 3, LANDING: 2, LOCK_ON: 1, TAKEOFF_EVADE: 0, CRUISE_PATROL: 0 };
  let best = squadron.mosquitoes[0];
  for (const m of squadron.mosquitoes) {
    if ((prio[m.state] || 0) > (prio[best.state] || 0)) best = m;
  }
  return best;
}

function getAnchorPos(out) {
  if (studioMode !== 'liveHunt') return out.copy(soloMosquito.root.position);
  if (anchorMode === 'rover') return out.copy(rover.state.pos);
  if (anchorMode === 'mosquito') {
    const m = squadron.mosquitoes[_trackedMosqId] || squadron.mosquitoes[0];
    return m.rig.root.getWorldPosition(out);
  }
  return out.set(0, 0, 0);
}

function frameCurrentFocus() {
  const p = new THREE.Vector3();
  if (studioMode !== 'liveHunt') {
    p.copy(soloMosquito.root.position);
    unrealCam.setView(new THREE.Vector3(p.x + 2.6, p.y + 1.55, p.z + 2.5), new THREE.Vector3(p.x, p.y + 0.55, p.z));
    return;
  }
  if (anchorMode === 'mosquito') {
    const m = pickMostActiveMosquito();
    _trackedMosqId = m.id;
    m.rig.root.getWorldPosition(p);
    unrealCam.setView(new THREE.Vector3(p.x + 1.45, p.y + 0.85, p.z + 1.45), new THREE.Vector3(p.x, p.y + 0.22, p.z));
  } else {
    p.copy(rover.state.pos);
    unrealCam.setView(new THREE.Vector3(p.x + 5.2, 3.6, p.z - 6.2), new THREE.Vector3(p.x, 1.55, p.z + 0.4));
  }
  _hasPrevAnchor = false;
}

unrealCam.setFocusCallback(frameCurrentFocus);

function applyCamPreset(preset) {
  const rv = rover.state.pos;
  if (preset === 'followRover') {
    anchorMode = 'rover';
    unrealCam.setView(new THREE.Vector3(rv.x + 5.4, 3.7, rv.z - 6.4), new THREE.Vector3(rv.x, 1.55, rv.z + 0.5));
  } else if (preset === 'trackMosquito') {
    anchorMode = 'mosquito';
    const m = pickMostActiveMosquito();
    _trackedMosqId = m.id;
    const mp = new THREE.Vector3();
    m.rig.root.getWorldPosition(mp);
    unrealCam.setView(new THREE.Vector3(mp.x + 1.5, mp.y + 0.9, mp.z + 1.4), new THREE.Vector3(mp.x, mp.y + 0.22, mp.z));
  } else if (preset === 'rearTanks') {
    anchorMode = 'rover';
    unrealCam.setView(new THREE.Vector3(rv.x - 2.3, 2.75, rv.z - 4.3), new THREE.Vector3(rv.x, 1.35, rv.z - 1.55));
  } else if (preset === 'hoodView') {
    anchorMode = 'rover';
    unrealCam.setView(new THREE.Vector3(rv.x + 2.2, 2.45, rv.z + 4.1), new THREE.Vector3(rv.x, 1.32, rv.z + 1.50));
  } else if (preset === 'freeOrbit') {
    anchorMode = 'free';
  }
  _hasPrevAnchor = false;
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === preset));
}

function setStudioMode(mode) {
  studioMode = mode;
  const isLive = (mode === 'liveHunt');
  highwayWorld.visible = isLive;
  soloStage.visible = !isLive;
  tagLayer.style.display = (isLive && showTags) ? 'block' : 'none';

  soloFlatDeck.visible = (mode !== 'soloWalkIK');
  soloGrid.visible     = (mode !== 'soloWalkIK');
  soloWaveDeck.visible = (mode === 'soloWalkIK');
  soloPortRing.visible = (mode === 'soloLanding' || mode === 'soloSiphon');

  const liveControls = document.getElementById('liveControls');
  if (liveControls) liveControls.style.display = isLive ? 'block' : 'none';

  _hasPrevAnchor = false;
  soloMosquito.resetFootPlants();

  if (isLive) {
    applyCamPreset('followRover');
  } else {
    anchorMode = 'free';
    soloCycleClock = 0;
    soloWalkZ = -2.4;
    soloMosquito.root.position.set(0, mode === 'soloFlight' ? 1.35 : 0, 0);
    soloMosquito.root.rotation.set(0, 0, 0);

    if (mode === 'soloSiphon') {
      unrealCam.setView(new THREE.Vector3(1.85, 1.15, 2.15), new THREE.Vector3(0, 0.58, 0.35));
    } else if (mode === 'soloWalkIK') {
      unrealCam.setView(new THREE.Vector3(3.1, 1.65, 1.6), new THREE.Vector3(0, 0.45, 0.0));
    } else if (mode === 'soloLanding') {
      unrealCam.setView(new THREE.Vector3(3.1, 1.9, 2.8), new THREE.Vector3(0, 0.72, 0.0));
    } else {
      unrealCam.setView(new THREE.Vector3(2.8, 2.1, 2.5), new THREE.Vector3(0, 1.35, -0.1));
    }
  }
  document.querySelectorAll('[data-studio]').forEach(b => b.classList.toggle('active', b.dataset.studio === mode));
}

// Wire HUD Controls
document.querySelectorAll('[data-studio]').forEach(b => b.addEventListener('click', () => setStudioMode(b.dataset.studio)));
document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => applyCamPreset(b.dataset.cam)));

const speedSlider = document.getElementById('speedSlider');
const speedVal    = document.getElementById('speedVal');
if (speedSlider) {
  speedSlider.addEventListener('input', () => {
    timeScale = parseFloat(speedSlider.value);
    if (speedVal) speedVal.textContent = `${timeScale.toFixed(2)}×`;
  });
}

document.querySelectorAll('[data-slowmo]').forEach(b => {
  b.addEventListener('click', () => {
    timeScale = parseFloat(b.dataset.slowmo);
    if (speedSlider) speedSlider.value = String(timeScale);
    if (speedVal) speedVal.textContent = `${timeScale.toFixed(2)}×`;
  });
});

const btnDrive = document.getElementById('btnDriveRover');
if (btnDrive) {
  btnDrive.addEventListener('click', () => {
    rover.state.playerControl = !rover.state.playerControl;
    btnDrive.classList.toggle('active', rover.state.playerControl);
    btnDrive.textContent = rover.state.playerControl ? 'Driving Rover (WASD): ON' : 'Take Wheel: Drive Rover (WASD)';
  });
}

const btnShake = document.getElementById('btnShakeOff');
if (btnShake) btnShake.addEventListener('click', () => rover.triggerShakeOff());

const btnRefill = document.getElementById('btnRefill');
if (btnRefill) btnRefill.addEventListener('click', () => rover.refillAll());

const btnTags = document.getElementById('btnTags');
if (btnTags) {
  btnTags.addEventListener('click', () => {
    showTags = !showTags;
    tagLayer.style.display = (studioMode === 'liveHunt' && showTags) ? 'block' : 'none';
    btnTags.classList.toggle('active', showTags);
    btnTags.textContent = showTags ? 'Squadron Tags: ON' : 'Squadron Tags: OFF';
  });
}

const btnReset = document.getElementById('btnResetHunt');
if (btnReset) {
  btnReset.addEventListener('click', () => {
    rover.refillAll();
    squadron.reset();
    _hasPrevAnchor = false;
  });
}

const btnExport = document.getElementById('btnExportGlb');
if (btnExport) {
  btnExport.addEventListener('click', () => {
    const exporter = new GLTFExporter();
    exporter.parse(soloMosquito.root, (result) => {
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'RoboticMosquito_Rigged.glb';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, (err) => console.error('GLB export error:', err), { binary: true });
  });
}

// Telemetry DOM refs
const elPhase     = document.getElementById('telPhase');
const elStats     = document.getElementById('telStats');
const elFuelFill  = document.getElementById('barFuel');
const elWaterFill = document.getElementById('barWater');
const elHoodFill  = document.getElementById('barHood');
const elFuelPct   = document.getElementById('pctFuel');
const elWaterPct  = document.getElementById('pctWater');
const elHoodPct   = document.getElementById('pctHood');

const _proj = new THREE.Vector3();
const _mWorld = new THREE.Vector3();
const _curAnchor = new THREE.Vector3();
const _sP = new THREE.Vector3();
const _sN = new THREE.Vector3();
const _fwdV = new THREE.Vector3();
const _rgtV = new THREE.Vector3();
const _bMat = new THREE.Matrix4();

let lastTime = performance.now();
let simTime = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  const dt = rawDt * timeScale;
  simTime += dt;

  // Update Unreal Viewport Camera (RMB Free-Look + WASD/QE Fly NEVER blocked!)
  unrealCam.update(rawDt);

  // Update Siphon / Touchdown Particles
  for (let i = vfxParticles.length - 1; i >= 0; i--) {
    const p = vfxParticles[i];
    p.age += dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    const f = p.age / p.maxAge;
    p.mat.opacity = 0.9 * Math.max(0, 1 - f);
    p.mesh.scale.setScalar(1.0 + f * 0.7);
    if (p.age >= p.maxAge) {
      vfxGroup.remove(p.mesh);
      p.mat.dispose();
      vfxParticles.splice(i, 1);
    }
  }

  let focusX = 0, focusZ = 0;

  if (studioMode === 'liveHunt') {
    rover.update(dt, simTime);
    squadron.update(dt, simTime, timeScale);

    const rv = rover.state;
    focusX = rv.pos.x;
    focusZ = rv.pos.z;

    // Recycle endless highway ground & roadside canyon props
    roadMesh.position.z = rv.pos.z;
    desertPlane.position.z = rv.pos.z;
    roadTex.offset.y = -(rv.pos.z / (260 / 22));
    for (const pr of roadsideProps) {
      if (pr.z < rv.pos.z - 65) {
        pr.z += 28 * 9.5;
        pr.rock.position.z = pr.z;
        pr.post.position.z = pr.z;
      }
    }

    // DELTA-ANCHOR TRACKING: slides the Unreal camera seamlessly WITH the moving Rover/Mosquito
    // WITHOUT EVER overriding your mouse look, WASD fly, orbit, pan, or zoom!
    if (anchorMode !== 'free') {
      getAnchorPos(_curAnchor);
      if (_hasPrevAnchor) {
        unrealCam.applyAnchorDelta(
          _curAnchor.x - _prevAnchor.x,
          _curAnchor.y - _prevAnchor.y,
          _curAnchor.z - _prevAnchor.z
        );
      }
      _prevAnchor.copy(_curAnchor);
      _hasPrevAnchor = true;
    }

    // Update Projected HUD Tags over each Squadron Mosquito!
    if (showTags) {
      const w = window.innerWidth, h = window.innerHeight;
      for (const t of mosqTags) {
        t.mosq.rig.root.getWorldPosition(_mWorld);
        _proj.set(_mWorld.x, _mWorld.y + 0.65, _mWorld.z).project(camera);
        if (_proj.z < 1.0 && _proj.x > -1.05 && _proj.x < 1.05 && _proj.y > -1.05 && _proj.y < 1.05) {
          t.el.style.display = 'flex';
          t.el.style.transform = `translate(${((_proj.x * 0.5 + 0.5) * w).toFixed(0)}px, ${((-_proj.y * 0.5 + 0.5) * h).toFixed(0)}px) translate(-50%, -100%)`;
          t.stEl.textContent = t.mosq.stateLabel;
          t.el.classList.toggle('siphon', t.mosq.state === 'SIPHONING');
          t.el.classList.toggle('lock',   t.mosq.state === 'LOCK_ON' || t.mosq.state === 'LANDING');
        } else {
          t.el.style.display = 'none';
        }
      }
    }

    // Update HUD Liquid Gauges & Stats
    const fP = Math.round(rv.liquids.FUEL_DEPOT);
    const wP = Math.round(rv.liquids.WATER_SUPPLY);
    const hP = Math.round(rv.liquids.HOOD);
    if (elFuelFill)  elFuelFill.style.width  = `${fP}%`;
    if (elWaterFill) elWaterFill.style.width = `${wP}%`;
    if (elHoodFill)  elHoodFill.style.width  = `${hP}%`;
    if (elFuelPct)   elFuelPct.textContent   = `${fP}%`;
    if (elWaterPct)  elWaterPct.textContent  = `${wP}%`;
    if (elHoodPct)   elHoodPct.textContent   = `${hP}%`;
    if (elPhase)     elPhase.textContent     = squadron.stats.activePhase;
    if (elStats)     elStats.textContent     = `${squadron.stats.totalLandings} landings · ${squadron.stats.totalSiphonsCompleted} drains`;
  } else if (studioMode === 'soloFlight') {
    // Slow, graceful, wide buoyant figure-8 glide with sleek straight free-floating flight legs!
    const t = simTime * 0.42;
    const px = Math.sin(t) * 1.45;
    const py = 1.55 + Math.sin(t * 1.7) * 0.22;
    const pz = Math.sin(t * 2.0) * 0.65;
    const vx = Math.cos(t) * 1.45 * 0.42;
    const vy = Math.cos(t * 1.7) * 0.22 * 0.71;
    const vz = Math.cos(t * 2.0) * 0.65 * 0.84;

    soloMosquito.root.position.set(px, py, pz);
    soloMosquito.root.rotation.set(0, Math.atan2(vx, vz + 1.8) * 0.65, 0);
    soloMosquito.update(dt, {
      mode: 'flight',
      speedRatio: 0.42,
      pitch: clamp(vz * 0.06, -0.08, 0.08),
      roll: clamp(-vx * 0.12, -0.14, 0.14),
      airFwd: 2.0 + vz * 1.6,
      airLat: vx * 2.2,
      airUp: vy * 2.0,
      tankFill: 0.25,
      liquidType: 'FUEL_DEPOT',
      timeScale,
    });
    if (elPhase) elPhase.textContent = 'SOLO FLIGHT: Silky Glide + Straight Free-Floating Legs';
  } else if (studioMode === 'soloWalkIK') {
    // Dedicated 6-Leg Surface-Locked Analytical IK Walk over a Curved 3D Terrain Wave!
    const walkSpd = 0.78;
    soloWalkZ += walkSpd * dt;
    if (soloWalkZ > 3.2) {
      soloWalkZ = -3.2;
      soloMosquito.resetFootPlants();
    }
    const wx = Math.sin(soloWalkZ * 0.6) * 0.45;
    soloWaveSampler(new THREE.Vector3(wx, 0, soloWalkZ), _sP, _sN);
    const heading = Math.atan2(Math.cos(soloWalkZ * 0.6) * 0.27, 1.0);
    _fwdV.set(Math.sin(heading), 0, Math.cos(heading));
    _fwdV.addScaledVector(_sN, -_fwdV.dot(_sN)).normalize();
    _rgtV.crossVectors(_sN, _fwdV).normalize();
    _fwdV.crossVectors(_rgtV, _sN).normalize();
    _bMat.makeBasis(_rgtV, _sN, _fwdV);

    soloMosquito.root.position.copy(_sP);
    soloMosquito.root.quaternion.setFromRotationMatrix(_bMat);
    soloMosquito.update(dt, {
      mode: 'walking',
      walkSpeed: walkSpd,
      tankFill: 0.15,
      liquidType: 'FUEL_DEPOT',
      surfaceSampler: soloWaveSampler,
      timeScale,
    });
    if (elPhase) elPhase.textContent = 'SOLO 6-LEG SURFACE IK WALK (ZERO SLIDING ON CURVED SLOPE!)';
  } else if (studioMode === 'soloLanding') {
    // Repeating 10.5s Real Landing Cycle: Approach -> Forelimb 2-Bounce Settle -> 100ms Wing Fold -> 6-Leg IK Walk -> Siphon -> Takeoff!
    const prevT = soloCycleClock;
    soloCycleClock = (soloCycleClock + dt) % 10.5;
    if (soloCycleClock < prevT) soloMosquito.resetFootPlants();
    const t = soloCycleClock;

    if (t < 2.6) {
      const p = t / 2.6;
      const descP = Math.min(1, p / 0.56);
      const easeP = 1 - Math.pow(1 - descP, 2.0);
      const curY = (1 - easeP) * 1.75;
      soloMosquito.root.position.set(0, curY, -1.15 - 0.65 * (1 - easeP));
      soloMosquito.root.rotation.set(0, 0, 0);
      soloMosquito.update(dt, {
        mode: 'landing',
        landingProg: p,
        groundClearance: Math.max(0, curY),
        airFwd: 1.2 * (1 - descP),
        airLat: 0,
        airUp: -1.1 * (1 - descP),
        tankFill: 0.08,
        liquidType: 'FUEL_DEPOT',
        timeScale,
      });
      if (elPhase) elPhase.textContent = curY > 0.55 ? 'PHASE 1: FLIGHT APPROACH (TRACING SURFACE...)' : (p < 0.86 ? 'PHASE 2: TRACE HIT — FORELIMB TOUCHDOWN!' : 'PHASE 3: 100ms WING FOLD!');
    } else if (t < 5.6) {
      const p = (t - 2.6) / 3.0;
      soloMosquito.root.position.set(0, 0, -1.15 + p * 1.15);
      soloMosquito.root.rotation.set(0, 0, 0);
      soloMosquito.update(dt, { mode: 'walking', walkSpeed: 0.55, tankFill: 0.08, liquidType: 'FUEL_DEPOT', surfaceSampler: soloFlatSampler, timeScale });
      if (elPhase) elPhase.textContent = 'PHASE 4: SURFACE-LOCKED 6-LEG IK WALK TO PORT';
    } else if (t < 8.8) {
      const p = (t - 5.6) / 3.2;
      soloMosquito.root.position.set(0, 0, 0);
      soloMosquito.root.rotation.set(0, 0, 0);
      soloMosquito.update(dt, { mode: 'siphoning', tankFill: 0.08 + p * 0.92, liquidType: 'FUEL_DEPOT', surfaceSampler: soloFlatSampler, timeScale });
      if (Math.random() < dt * 8) spawnMosquitoVfx(new THREE.Vector3(0, 0.08, 0.64), 'siphon', 0xff8c1a);
      if (elPhase) elPhase.textContent = `PHASE 5: PROBOSCIS PLUNGED — SIPHONING (${Math.round(p * 100)}%)`;
    } else {
      const p = (t - 8.8) / 1.7;
      soloMosquito.root.position.set(0, p * p * 2.1, p * 0.45);
      soloMosquito.root.rotation.set(0, 0, 0);
      soloMosquito.update(dt, { mode: 'takeoff', speedRatio: 0.9, pitch: -0.18, tankFill: 1.0, liquidType: 'FUEL_DEPOT', timeScale });
      if (elPhase) elPhase.textContent = 'PHASE 6: ENGORGED — WING SNAP & TAKEOFF!';
    }
  } else if (studioMode === 'soloSiphon') {
    const cycle = (simTime * 0.14) % 3.0;
    const liqKey = cycle < 1.0 ? 'FUEL_DEPOT' : (cycle < 2.0 ? 'WATER_SUPPLY' : 'HOOD');
    const fill = cycle % 1.0;
    const colHex = liqKey === 'FUEL_DEPOT' ? 0xff8c1a : (liqKey === 'WATER_SUPPLY' ? 0x22d3ee : 0x84cc16);
    soloPortRing.material.color.setHex(colHex);
    soloPortRing.material.emissive.setHex(colHex);

    soloMosquito.root.position.set(0, 0, 0);
    soloMosquito.root.rotation.set(0, 0, 0);
    soloMosquito.update(dt, { mode: 'siphoning', tankFill: fill, liquidType: liqKey, surfaceSampler: soloFlatSampler, timeScale });
    if (Math.random() < dt * 9) spawnMosquitoVfx(new THREE.Vector3(0, 0.08, 0.64), 'siphon', colHex);
    if (elPhase) elPhase.textContent = `SIPHONING ${liqKey.replace('_', ' ')} (${Math.round(fill * 100)}% TANK)`;
  }

  sunLight.position.set(focusX + 16, 24, focusZ + 14);
  sunLight.target.position.set(focusX, 1.0, focusZ);

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setStudioMode('liveHunt');
requestAnimationFrame(animate);
