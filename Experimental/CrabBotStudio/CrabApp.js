import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { createCrabMaterials, createCrabFloorTexture, createCrabEnvMap } from './CrabMaterials.js';
import { buildCrabBotRig } from './CrabRigAndIK.js';
import { TitanVehicleFleet } from '../TitanMechStudio/TitanVehicles.js';

const FLOOR_SIZE = 140;
const FLOOR_REPEATS = 22;
const TILE_SIZE = FLOOR_SIZE / FLOOR_REPEATS;

const container = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#131924');
scene.fog = new THREE.FogExp2('#131924', 0.011);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(8.2, 5.4, 9.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 1.35, 0.4);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 2.6;
controls.maxDistance = 46;
controls.update();

// Lighting
const hemiLight = new THREE.HemisphereLight(0xaed0ff, 0x1d2430, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4e2, 2.3);
sunLight.position.set(14, 24, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 75;
const sd = 24;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x52a8ff, 0.95);
rimLight.position.set(-16, 10, -14);
scene.add(rimLight);

scene.environment = createCrabEnvMap(renderer, 'hangar');

// Proving Ground Floor
const floorTex = createCrabFloorTexture();
const floorMat = new THREE.MeshStandardMaterial({
  map: floorTex,
  roughness: 0.78,
  metalness: 0.14,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Build Articulated 10-Limb Crab Bot (faithful to Crab Bot.blend + 24 anatomical hydraulics & hydraulic pincers)
const materials = createCrabMaterials();
const crab = buildCrabBotRig(materials);
scene.add(crab.root);

// Foot-contact stance/swing diagnostic rings
const footMarkersGroup = new THREE.Group();
scene.add(footMarkersGroup);
const ringGeo = new THREE.RingGeometry(0.16, 0.28, 18);
ringGeo.rotateX(-Math.PI / 2);
const matStance = new THREE.MeshBasicMaterial({ color: 0x22e58b, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
const matSwing  = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
const footRings = crab.legs.map(() => {
  const m = new THREE.Mesh(ringGeo, matStance);
  m.position.y = 0.025;
  footMarkersGroup.add(m);
  return m;
});
let showFootMarkers = true;

// Unarmed Evader Vehicle Fleet (reused from TitanVehicles.js!)
const vehicleFleet = new TitanVehicleFleet(scene);
vehicleFleet.setEnabled(false);

// =========================================================================
// FX GROUP: CRUSH SPARKS / SCRAP DEBRIS / ENGINE SMOKE / FROTH BUBBLES
// =========================================================================
const fxGroup = new THREE.Group();
scene.add(fxGroup);

// Sparks & crumpled scrap metal chunks for pincer crush!
const crushParticles = [];
const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.36);
const scrapGeo = new THREE.BoxGeometry(0.22, 0.08, 0.28);
const smokeGeo = new THREE.DodecahedronGeometry(0.28, 0);
const sparkMatHot = new THREE.MeshBasicMaterial({ color: 0xffaa2b });
const sparkMatBright = new THREE.MeshBasicMaterial({ color: 0xfff0a8 });
const scrapMatBody = new THREE.MeshStandardMaterial({ color: 0x2a86d4, metalness: 0.7, roughness: 0.35 });
const scrapMatGlass = new THREE.MeshStandardMaterial({ color: 0x9bd8ff, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.75 });
const smokeMatBase = new THREE.MeshStandardMaterial({ color: 0x282d36, roughness: 0.95, transparent: true, opacity: 0.72 });

function spawnCrushBurst(x, y, z, count = 6, withScrap = false) {
  for (let i = 0; i < count; i++) {
    const isScrap = withScrap && i < 2;
    const mesh = new THREE.Mesh(
      isScrap ? scrapGeo : sparkGeo,
      isScrap ? (Math.random() < 0.5 ? scrapMatBody : scrapMatGlass) : (Math.random() < 0.4 ? sparkMatBright : sparkMatHot)
    );
    mesh.position.set(x + (Math.random() - 0.5) * 1.4, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 1.2);
    const vx = (Math.random() - 0.5) * 9.5;
    const vy = 2.8 + Math.random() * 6.5;
    const vz = (Math.random() - 0.5) * 8.5;
    fxGroup.add(mesh);
    crushParticles.push({
      mesh, mat: null, kind: isScrap ? 'scrap' : 'spark',
      vx, vy, vz,
      rx: (Math.random() - 0.5) * 14, ry: (Math.random() - 0.5) * 14,
      age: 0, maxAge: isScrap ? 1.5 : 0.55,
    });
  }
}

function spawnEngineSmoke(x, y, z) {
  const mat = smokeMatBase.clone();
  const mesh = new THREE.Mesh(smokeGeo, mat);
  mesh.position.set(x + (Math.random() - 0.5) * 0.9, y, z + (Math.random() - 0.5) * 0.9);
  mesh.scale.setScalar(0.55 + Math.random() * 0.55);
  fxGroup.add(mesh);
  crushParticles.push({
    mesh, mat, kind: 'smoke',
    vx: (Math.random() - 0.5) * 0.9, vy: 1.8 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.9,
    rx: 0.8, ry: 0.6,
    age: 0, maxAge: 1.65,
  });
}

// =========================================================================
// DEDICATED DEMO STUNT CAR (Goes RIGHT UNDERNEATH Crab Bot -> Grabbed & Crushed!)
// =========================================================================
function buildCrushDemoCar() {
  const car = new THREE.Group();
  car.visible = false;

  const paintMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, metalness: 0.65, roughness: 0.25 });
  const trimMat  = new THREE.MeshStandardMaterial({ color: 0x1a1f28, metalness: 0.5, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.8, roughness: 0.12 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.85 });
  const rimMat   = new THREE.MeshStandardMaterial({ color: 0xd8e2f0, metalness: 0.9, roughness: 0.2 });
  const headMat  = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdbeafe, emissiveIntensity: 2.2 });
  const tailMat  = new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xef4444, emissiveIntensity: 2.2 });

  // Sleek low-slung sportscar chassis (width ~1.76m, height ~1.06m — fits clean under arched Crab belly!)
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 3.70), paintMat);
  body.position.set(0, 0.44, 0);
  body.castShadow = true;
  car.add(body);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 1.35), paintMat);
  hood.position.set(0, 0.68, 1.02);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  car.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.40, 1.65), glassMat);
  cabin.position.set(0, 0.82, -0.18);
  cabin.castShadow = true;
  car.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.35), paintMat);
  roof.position.set(0, 1.02, -0.22);
  car.add(roof);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.22, 0.22), trimMat);
  bumperF.position.set(0, 0.30, 1.88);
  car.add(bumperF);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.30), trimMat);
  spoiler.position.set(0, 0.84, -1.72);
  car.add(spoiler);

  // Headlights (+Z) & Taillights (-Z)
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), headMat);
    hl.position.set(sx, 0.50, 1.87);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), tailMat);
    tl.position.set(sx, 0.50, -1.87);
    car.add(tl);
  }

  // 4 Spinning Wheels
  const wheels = [];
  const wGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.24, 16);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10);
  rGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.86, 1.18], [0.86, 1.18], [-0.86, -1.18], [0.86, -1.18]]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.30, wz);
    wg.add(new THREE.Mesh(wGeo, wheelMat));
    wg.add(new THREE.Mesh(rGeo, rimMat));
    car.add(wg);
    wheels.push(wg);
  }

  scene.add(car);
  return { root: car, wheels, paintMat };
}

const crushDemoCar = buildCrushDemoCar();
const crushDemo = {
  active: false,
  timer: 0,
  sparkAccum: 0,
  smokeAccum: 0,
  didGrabBurst: false,
};

function startUnderBellyCrushDemo() {
  if (appMode === 'intercept') setMode('idle');
  crab.state.mode = 'idle';
  crab.root.position.set(0, 0, 0);
  crushDemo.active = true;
  crushDemo.timer = 0;
  crushDemo.sparkAccum = 0;
  crushDemo.smokeAccum = 0;
  crushDemo.didGrabBurst = false;
  crushDemoCar.root.visible = true;
  crushDemoCar.root.position.set(0, 0, -14.5);
  crushDemoCar.root.rotation.set(0, 0, 0);
  crushDemoCar.root.scale.set(1, 1, 1);
  // Frame a dramatic front-3/4 view so you see the car race under the belly AND get crushed in the pincers!
  camera.position.set(6.2, 3.0, 7.6);
  controls.target.set(0, 1.0, 1.4);
  controls.update();
}

function stopUnderBellyCrushDemo() {
  crushDemo.active = false;
  crushDemoCar.root.visible = false;
  crab.state.armsWideBait = false;
  crab.state.bodyLiftTarget = 0;
  crab.state.clampActive = false;
  crab.state.crushFactor = 0;
  if (elAlertBanner) elAlertBanner.style.display = 'none';
}

// =========================================================================
// CRAB FROTH BUBBLES SYSTEM (Frothed straight from front mouth/visor — zero extra parts!)
// =========================================================================
function createFrothFoamTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5, cy = size * 0.5;
  const baseLobes = [
    [0, 0, 84], [-34, -16, 52], [36, -12, 54], [-24, 30, 48],
    [30, 26, 46], [4, -40, 42], [-46, 10, 36], [48, 8, 36],
  ];
  for (const [ox, oy, r] of baseLobes) {
    const g = ctx.createRadialGradient(cx + ox, cy + oy, r * 0.15, cx + ox, cy + oy, r);
    g.addColorStop(0.0, 'rgba(244, 252, 255, 0.94)');
    g.addColorStop(0.68, 'rgba(215, 240, 250, 0.84)');
    g.addColorStop(0.92, 'rgba(180, 224, 242, 0.35)');
    g.addColorStop(1.0, 'rgba(180, 224, 242, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 95; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = Math.sqrt(rnd()) * 86;
    const bx = cx + Math.cos(ang) * dist;
    const by = cy + Math.sin(ang) * dist;
    const br = 4 + rnd() * 14;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(120, 232, 255, 0.65)' : 'rgba(195, 225, 245, 0.72)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx - br * 0.32, by - br * 0.32, Math.max(1.2, br * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const frothTex = createFrothFoamTexture();
const frothPatchGeo = new THREE.PlaneGeometry(1, 1);
frothPatchGeo.rotateX(-Math.PI / 2);

const bubbleGeo = new THREE.SphereGeometry(0.18, 12, 10);
const bubbleMatAir = new THREE.MeshPhysicalMaterial({
  color: 0xecfbff,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.14,
  roughness: 0.08,
  metalness: 0.15,
  transmission: 0.45,
  transparent: true,
  opacity: 0.76,
});
const foamDomeMatBase = new THREE.MeshStandardMaterial({
  color: 0xeaf8ff,
  roughness: 0.22,
  metalness: 0.12,
  transparent: true,
  opacity: 0.90,
});

const frothBanks = [];
const floatingBubbles = [];

function spawnBubble(x, y, z, vx, vy, vz, scale = 1.0, life = 1.8) {
  const m = new THREE.Mesh(bubbleGeo, bubbleMatAir.clone());
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  fxGroup.add(m);
  floatingBubbles.push({
    mesh: m,
    mat: m.material,
    vx, vy, vz,
    wobblePhase: Math.random() * Math.PI * 2,
    age: 0,
    maxAge: life,
    baseScale: scale,
  });
}

function releaseFrothBubbles(worldX = null, worldZ = null) {
  const mouthX = crab.root.position.x;
  const mouthY = 1.08 + crab.state.bodyLift;
  const mouthZ = crab.root.position.z + 1.68;

  for (let k = 0; k < 18; k++) {
    const spreadX = (Math.random() - 0.5) * 4.2;
    const spreadY = 0.6 + Math.random() * 2.4;
    const spreadZ = 1.4 + Math.random() * 3.8;
    spawnBubble(
      mouthX + (Math.random() - 0.5) * 1.1,
      mouthY + (Math.random() - 0.5) * 0.28,
      mouthZ + (Math.random() - 0.5) * 0.3,
      spreadX, spreadY, spreadZ,
      0.45 + Math.random() * 1.15,
      1.3 + Math.random() * 1.4
    );
  }

  const patchX = worldX !== null ? worldX : crab.root.position.x;
  const patchZ = worldZ !== null ? worldZ : crab.root.position.z + 3.8;

  const grp = new THREE.Group();
  grp.position.set(patchX, 0.035 + (frothBanks.length % 5) * 0.002, patchZ);

  const patchMat = new THREE.MeshStandardMaterial({
    map: frothTex,
    transparent: true,
    opacity: 0.94,
    roughness: 0.20,
    metalness: 0.12,
    depthWrite: false,
  });
  const basePlane = new THREE.Mesh(frothPatchGeo, patchMat);
  basePlane.rotation.y = Math.random() * Math.PI * 2;
  grp.add(basePlane);

  const domeMat = foamDomeMatBase.clone();
  for (let b = 0; b < 11; b++) {
    const ang = (b / 11) * Math.PI * 2 + Math.random() * 0.4;
    const rad = (b === 0 ? 0.0 : 0.14 + Math.random() * 0.24);
    const dome = new THREE.Mesh(bubbleGeo, domeMat);
    const s = 0.35 + Math.random() * 0.55;
    dome.position.set(Math.cos(ang) * rad, s * 0.09, Math.sin(ang) * rad);
    dome.scale.set(s, s * 0.58, s);
    grp.add(dome);
  }

  const radius = 2.75 + Math.random() * 0.85;
  grp.scale.set(0.22, 0.22, 0.22);
  fxGroup.add(grp);

  frothBanks.push({
    group: grp,
    patchMat,
    domeMat,
    x: patchX,
    z: patchZ,
    targetScale: radius * 2.0,
    radius,
    age: 0,
    maxAge: 13.0,
  });

  if (frothBanks.length > 9) {
    const old = frothBanks.shift();
    fxGroup.remove(old.group);
    old.patchMat.dispose();
    old.domeMat.dispose();
  }
}

function clearFrothBanks() {
  for (const fb of frothBanks) {
    fxGroup.remove(fb.group);
    fb.patchMat.dispose();
    fb.domeMat.dispose();
  }
  frothBanks.length = 0;
}

// Pincer FX (Mag-Clamp / Cryo-Foam loadouts)
const tetherMatMag  = new THREE.LineBasicMaterial({ color: 0x22eeff, transparent: true, opacity: 0.95 });
const tetherMatFoam = new THREE.LineBasicMaterial({ color: 0xffa629, transparent: true, opacity: 0.90 });
const pincerLines = [0, 1].map(() => {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(geo, tetherMatMag);
  line.visible = false;
  fxGroup.add(line);
  return line;
});

// =========================================================================
// DUAL-MODE CAVITATION BUBBLE-WAVE CANNONS & MAGNETIC VORTEX SUCTION VFX!
// =========================================================================
const waveBubbles = [];      // Free-flying pressurized cavitation bubble wave projectiles
const clingingBubbles = [];  // Bubbles latched onto vehicles -> buoyant drag + superheated implosion damage!
const shockRings = [];       // Expanding muzzle-blast & cavitation-implosion shockwave rings

const cavBubbleGeo = new THREE.SphereGeometry(0.32, 16, 12);
const cavWaveRingGeo = new THREE.TorusGeometry(0.65, 0.055, 10, 28);
const implosionRingGeo = new THREE.TorusGeometry(0.42, 0.045, 8, 22);
const _upAxis = new THREE.Vector3(0, 1, 0);
const _suctionDir = new THREE.Vector3();

function spawnShockRing(x, y, z, colorHex, maxScale = 2.6, life = 0.48, alignDir = null) {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(alignDir ? cavWaveRingGeo : implosionRingGeo, mat);
  mesh.position.set(x, y, z);
  if (alignDir) {
    mesh.lookAt(x + alignDir.x, y + alignDir.y, z + alignDir.z);
  } else {
    mesh.rotation.x = Math.PI / 2;
  }
  mesh.scale.setScalar(0.35);
  fxGroup.add(mesh);
  shockRings.push({ mesh, mat, age: 0, maxAge: life, maxScale });
}

function fireCavitationBubbleWave(targetWorldPos = null) {
  const [muzzleR, muzzleL] = crab.getCannonMuzzles();
  crab.triggerBubbleBlast();
  cannonBlastVfxTimer = 0.65;

  const baseDir = new THREE.Vector3(0, 0, 1);
  if (targetWorldPos) {
    const midX = (muzzleR.x + muzzleL.x) * 0.5;
    const midZ = (muzzleR.z + muzzleL.z) * 0.5;
    baseDir.set(targetWorldPos.x - midX, 0, targetWorldPos.z - midZ);
    if (baseDir.lengthSq() < 0.01) baseDir.set(0, 0, 1);
    baseDir.normalize();
  }
  const baseYaw = Math.atan2(baseDir.x, baseDir.z);

  for (let mIdx = 0; mIdx < 2; mIdx++) {
    const mPos = mIdx === 0 ? muzzleR : muzzleL;
    spawnShockRing(mPos.x, mPos.y, mPos.z, 0x38bdf8, 2.8, 0.45, baseDir);

    // 8 pressurized iridescent cavitation bubbles per cannon -> 16-orb sweeping wave arc!
    for (let k = 0; k < 8; k++) {
      const fanFrac = (k / 7) - 0.5; // -0.5 .. +0.5
      const ang = baseYaw + fanFrac * 0.92 + (Math.random() - 0.5) * 0.14;
      const spd = 11.2 + Math.random() * 4.4;
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.95,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.84,
      });
      const mesh = new THREE.Mesh(cavBubbleGeo, mat);
      const bScale = 0.72 + Math.random() * 0.62;
      mesh.position.set(
        mPos.x + (Math.random() - 0.5) * 0.35,
        Math.max(0.45, mPos.y + (Math.random() - 0.5) * 0.32),
        mPos.z + (Math.random() - 0.5) * 0.35
      );
      mesh.scale.setScalar(bScale);
      fxGroup.add(mesh);

      waveBubbles.push({
        mesh,
        mat,
        vx: Math.sin(ang) * spd,
        vy: 0.35 + (Math.random() - 0.5) * 1.1,
        vz: Math.cos(ang) * spd,
        baseScale: bScale,
        wobblePhase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 2.35 + Math.random() * 0.55,
      });
    }
  }
}

function latchCavitationBubbleOntoVehicle(v, bubbleScale) {
  const tr = getTrap(v);
  if (tr.clingingCount >= 6) return;
  tr.clingingCount++;

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.15,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const mesh = new THREE.Mesh(cavBubbleGeo, mat);
  mesh.scale.setScalar(bubbleScale * 1.1);
  fxGroup.add(mesh);

  clingingBubbles.push({
    vehicle: v,
    mesh,
    mat,
    offAng: Math.random() * Math.PI * 2,
    offRad: 0.95 + Math.random() * 0.45,
    offY: 0.45 + Math.random() * 0.65,
    baseScale: bubbleScale * 1.05,
    age: 0,
    fuseTime: 0.85 + Math.random() * 0.55, // Charges up -> Pistol-Shrimp Cavitation Implosion!
  });
}

// Twin Volumetric Spiraling Magnetic/Vacuum Vortex Suction Funnels + 14 Inward-Rushing Suction Rings!
const vortexCones = [0, 1].map(() => {
  const geo = new THREE.ConeGeometry(1.55, 1.0, 22, 6, true);
  // Cone tip at origin (0,0,0), wide mouth at y = +1.0 so scaling Y = beamLen stretches muzzle -> car!
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    wireframe: false,
  });
  const outer = new THREE.Mesh(geo, mat);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.36,
    wireframe: true,
    depthWrite: false,
  });
  const wire = new THREE.Mesh(geo, wireMat);
  wire.scale.set(0.82, 1.0, 0.82);
  outer.add(wire);
  outer.visible = false;
  fxGroup.add(outer);
  return { outer, wire, mat, wireMat };
});

const suctionRings = [];
const suctionRingGeo = new THREE.TorusGeometry(0.85, 0.045, 8, 22);
for (let i = 0; i < 14; i++) {
  const mat = new THREE.MeshBasicMaterial({
    color: i % 2 === 0 ? 0xc084fc : 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(suctionRingGeo, mat);
  mesh.visible = false;
  fxGroup.add(mesh);
  suctionRings.push({
    mesh,
    mat,
    beamIdx: i % 2,
    phase: (i / 14), // Streams BACKWARD from 1.0 (car) -> 0.0 (cannon muzzle)!
  });
}

function updateVortexSuctionVisuals(active, targetWorldPos, dt, elapsed) {
  if (!active || !targetWorldPos) {
    vortexCones[0].outer.visible = false;
    vortexCones[1].outer.visible = false;
    for (const r of suctionRings) r.mesh.visible = false;
    return;
  }
  const [muzzleR, muzzleL] = crab.getCannonMuzzles();
  const muzzles = [muzzleR, muzzleL];

  for (let b = 0; b < 2; b++) {
    const mPos = muzzles[b];
    _suctionDir.subVectors(targetWorldPos, mPos);
    const len = Math.max(1.2, _suctionDir.length());
    const unitDir = _suctionDir.clone().divideScalar(len);

    const vc = vortexCones[b];
    vc.outer.visible = true;
    vc.outer.position.copy(mPos);
    vc.outer.quaternion.setFromUnitVectors(_upAxis, unitDir);
    vc.outer.scale.set(1.0 + Math.sin(elapsed * 12 + b) * 0.12, len, 1.0 + Math.sin(elapsed * 12 + b) * 0.12);
    vc.wire.rotation.y += dt * (b === 0 ? 7.5 : -7.5);
    vc.mat.opacity = 0.22 + 0.08 * Math.sin(elapsed * 15 + b);
  }

  // Stream glowing vacuum rings BACKWARD from the fleeing car straight into the Crab's spinning bell muzzles!
  for (const r of suctionRings) {
    const mPos = muzzles[r.beamIdx];
    r.phase -= dt * 1.45;
    if (r.phase < 0) r.phase += 1.0;

    r.mesh.visible = true;
    r.mesh.position.lerpVectors(mPos, targetWorldPos, r.phase);
    r.mesh.lookAt(targetWorldPos);
    const ringScale = 0.36 + r.phase * 1.25;
    r.mesh.scale.setScalar(ringScale);
    r.mat.opacity = Math.sin(r.phase * Math.PI) * 0.85;
  }
}

// Per-vehicle trap, hull HP, clinging cavitation bubble & suction escape-velocity tracking
const vehTrapState = new WeakMap();
function getTrap(v) {
  let s = vehTrapState.get(v);
  if (!s) {
    s = {
      clampTimer: 0,
      clampImmunity: 0,
      crushProg: 0,
      frothTimer: 0,
      slipDir: 1,
      hullHp: 100,
      clingingCount: 0,
      suctionImmunity: 0,
      wasClose: false,
      suctionEscapedCount: 0,
      prevPos: v.pos.clone(),
    };
    vehTrapState.set(v, s);
  }
  return s;
}

// App State
let appMode = 'intercept';
let activeLoadout = 'vortexcannon';
let activeCameraPreset = 'hero';
let vehiclesStoppedCount = 0;
let vehiclesFrothedCount = 0;
let bubbleImplosionsCount = 0;
let suctionEscapesCount = 0;
let manualSuctionShowcase = false;
let cannonBlastVfxTimer = 0;
let _bubbleWaveCooldown = 0.8;
let _sparkCooldown = 0;
let _frothCooldown = 1.4;
let _lastFrothCredit = 0;
let _crabVelX = 0;
let _crabVelZ = 0;
let _hudCannonMode = 'STANDBY';
let _hudEscapePct = 0;
let _hudPullMs = 0;
let _hudThrustMs = 0;
let _hudLeadHullHp = 100;

// Camera Presets
const CAM_PRESETS = {
  hero:     { pos: [8.2, 5.4, 9.8],   tgt: [0, 1.35, 0.4] },
  sideways: { pos: [0.2, 4.4, 12.0],  tgt: [0, 1.15, 0.2] },
  forward:  { pos: [11.5, 4.3, 3.5],  tgt: [0, 1.15, 0.8] },
  pincer:   { pos: [2.8, 2.5, 6.2],   tgt: [0, 1.05, 2.7] },
  topdown:  { pos: [0.0, 15.5, 0.4],  tgt: [0, 0.8, 0.0] },
  chaseCar: null,
};

function setCameraPreset(name) {
  activeCameraPreset = name;
  const p = CAM_PRESETS[name];
  if (p) {
    camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    controls.target.set(p.tgt[0], p.tgt[1], p.tgt[2]);
    controls.update();
  }
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === name));
}

function setLightingMood(mood) {
  const presets = {
    hangar: { bg: '#131924', fog: 0.011, sun: 0xfff4e2, sunInt: 2.3, hemiSky: 0xaed0ff, hemiGnd: 0x1d2430, rim: 0x52a8ff },
    desert: { bg: '#b8946e', fog: 0.009, sun: 0xffe6b8, sunInt: 2.8, hemiSky: 0xd8ecff, hemiGnd: 0x6b5035, rim: 0xffb36b },
    night:  { bg: '#070b14', fog: 0.016, sun: 0x8bb8ff, sunInt: 1.5, hemiSky: 0x26447a, hemiGnd: 0x090d16, rim: 0xff4c38 },
  };
  const cfg = presets[mood] || presets.hangar;
  scene.background.set(cfg.bg);
  scene.fog.color.set(cfg.bg);
  scene.fog.density = cfg.fog;
  sunLight.color.setHex(cfg.sun);
  sunLight.intensity = cfg.sunInt;
  hemiLight.color.setHex(cfg.hemiSky);
  hemiLight.groundColor.setHex(cfg.hemiGnd);
  rimLight.color.setHex(cfg.rim);
  scene.environment = createCrabEnvMap(renderer, mood);
  document.querySelectorAll('[data-mood]').forEach(b => b.classList.toggle('active', b.dataset.mood === mood));
}

const elAlertBanner = document.getElementById('clampAlert');

function setMode(mode) {
  stopUnderBellyCrushDemo();
  appMode = mode;
  clearFrothBanks();
  for (const l of pincerLines) l.visible = false;
  if (elAlertBanner) elAlertBanner.style.display = 'none';

  // Restore any crushed car scale in the vehicle fleet
  for (const v of vehicleFleet.vehicles) {
    if (v.meshObj && v.meshObj.root) v.meshObj.root.scale.set(1, 1, 1);
  }

  if (mode === 'intercept') {
    crab.state.mode = 'scuttleRight';
    crab.root.position.set(0, 0, 2.0);
    vehicleFleet.setEnabled(true);
    vehicleFleet.setScenario('gauntlet');
    vehiclesStoppedCount = 0;
    vehiclesFrothedCount = 0;
    _frothCooldown = 1.4;
    releaseFrothBubbles(-6.0, 2.5);
    releaseFrothBubbles( 6.0, 2.5);
  } else {
    crab.state.mode = mode;
    crab.root.position.set(0, 0, 0);
    crab.state.clampActive = false;
    crab.state.crushFactor = 0;
    crab.state.bodyLiftTarget = 0;
    crab.state.armsWideBait = false;
    vehicleFleet.setEnabled(false);
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  const vehControls = document.getElementById('vehControls');
  if (vehControls) vehControls.style.display = mode === 'intercept' ? 'block' : 'none';
}

function setLoadout(name) {
  activeLoadout = name;
  crab.setLoadout(name);
  document.querySelectorAll('[data-loadout]').forEach(b => b.classList.toggle('active', b.dataset.loadout === name));
}

// =========================================================================
// WIRE UP UI CONTROLS
// =========================================================================
document.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
document.querySelectorAll('[data-loadout]').forEach(btn => btn.addEventListener('click', () => setLoadout(btn.dataset.loadout)));
document.querySelectorAll('[data-cam]').forEach(btn => btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam)));
document.querySelectorAll('[data-mood]').forEach(btn => btn.addEventListener('click', () => setLightingMood(btn.dataset.mood)));

const speedSlider = document.getElementById('speedSlider');
const speedVal = document.getElementById('speedVal');
if (speedSlider) {
  speedSlider.addEventListener('input', () => {
    crab.state.speed = parseFloat(speedSlider.value);
    if (speedVal) speedVal.textContent = crab.state.speed.toFixed(2) + '×';
  });
}

const clampBtn = document.getElementById('btnClamp');
if (clampBtn) clampBtn.addEventListener('click', () => crab.triggerClamp());

const bubbleWaveBtn = document.getElementById('btnBubbleWave');
if (bubbleWaveBtn) bubbleWaveBtn.addEventListener('click', () => {
  if (activeLoadout !== 'vortexcannon') setLoadout('vortexcannon');
  fireCavitationBubbleWave();
});

const suctionToggleBtn = document.getElementById('btnSuctionToggle');
if (suctionToggleBtn) {
  suctionToggleBtn.addEventListener('click', () => {
    if (activeLoadout !== 'vortexcannon') setLoadout('vortexcannon');
    manualSuctionShowcase = !manualSuctionShowcase;
    suctionToggleBtn.classList.toggle('active', manualSuctionShowcase);
    suctionToggleBtn.textContent = manualSuctionShowcase ? 'Vortex Suction: ON' : 'Toggle Vortex Suction';
  });
}

const frothBtn = document.getElementById('btnFrothBubbles');
if (frothBtn) frothBtn.addEventListener('click', () => releaseFrothBubbles());

const demoCrushBtn = document.getElementById('btnDemoCrush');
if (demoCrushBtn) demoCrushBtn.addEventListener('click', () => {
  if (activeLoadout === 'vortexcannon') setLoadout('crusher');
  startUnderBellyCrushDemo();
});

const markersBtn = document.getElementById('btnFootMarkers');
if (markersBtn) {
  markersBtn.addEventListener('click', () => {
    showFootMarkers = !showFootMarkers;
    footMarkersGroup.visible = showFootMarkers;
    markersBtn.classList.toggle('active', showFootMarkers);
  });
}

const driveBtn = document.getElementById('btnDriveCar');
if (driveBtn) {
  driveBtn.addEventListener('click', () => {
    if (appMode !== 'intercept') setMode('intercept');
    const next = !vehicleFleet.playerControl;
    vehicleFleet.playerControl = next;
    driveBtn.classList.toggle('active', next);
    driveBtn.textContent = next ? 'Driving Car (WASD) — ON' : 'Take Wheel: Drive Car (WASD)';
    if (next) setCameraPreset('chaseCar');
  });
}

document.querySelectorAll('[data-ability]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (appMode !== 'intercept') setMode('intercept');
    vehicleFleet.triggerLeadAbility(btn.dataset.ability);
  });
});

// GLB Export
const exportBtn = document.getElementById('btnExportGlb');
if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    const exporter = new GLTFExporter();
    exporter.parse(crab.root, (result) => {
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CrabBot_${activeLoadout}.glb`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, (err) => console.error('GLB export error:', err), { binary: true });
  });
}

// HUD Telemetry refs
const elGaitLabel    = document.getElementById('telGait');
const elContacts     = document.getElementById('telContacts');
const elSpeedRead    = document.getElementById('telSpeed');
const elIntercepted  = document.getElementById('telIntercepted');
const elCannonMode   = document.getElementById('telCannonMode');
const elHullHp       = document.getElementById('telHullHp');
const elEscapeFill   = document.getElementById('escapeBarFill');
const elEscapeRead   = document.getElementById('escapeReadout');

const GAIT_LABELS = {
  scuttleRight: 'Sideways Scuttle → R',
  scuttleLeft:  'Sideways Scuttle ← L',
  walkForward:  'Forward Walk ↑',
  walkReverse:  'Reverse Walk ↓',
  diagonal:     'Diagonal Flank ↗',
  intercept:    'Vortex + Bubble AI',
  idle:         'Idle / Cannon Guard',
};

const _targetLocal = new THREE.Vector3();
const _pincerWorldL = new THREE.Vector3();
const _pincerWorldR = new THREE.Vector3();

let lastTime = performance.now();
let elapsedSec = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  elapsedSec += dt;

  // Update Crush Sparks, Crumpled Metal Scrap & Smoke Particles
  for (let i = crushParticles.length - 1; i >= 0; i--) {
    const p = crushParticles[i];
    p.age += dt;
    if (p.kind === 'smoke') {
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.addScalar(dt * 0.9);
      p.mat.opacity = 0.72 * Math.max(0, 1 - p.age / p.maxAge);
    } else {
      p.vy -= 17.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      if (p.mesh.position.y <= 0.06 && p.vy < 0) {
        p.vy = -p.vy * 0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    }
    if (p.age >= p.maxAge) {
      fxGroup.remove(p.mesh);
      if (p.mat) p.mat.dispose();
      crushParticles.splice(i, 1);
    }
  }

  // Update Froth Foam Banks
  for (let i = frothBanks.length - 1; i >= 0; i--) {
    const fb = frothBanks[i];
    fb.age += dt;
    const spread = Math.min(1.0, fb.age / 0.50);
    const curScale = fb.targetScale * (0.18 + 0.82 * (1 - Math.pow(1 - spread, 3)));
    fb.group.scale.set(curScale, curScale * 0.35, curScale * 0.90);

    if (appMode !== 'intercept') {
      fb.x -= crab.state.groundVelX * dt;
      fb.z -= crab.state.groundVelZ * dt;
      fb.group.position.x = fb.x;
      fb.group.position.z = fb.z;
    }

    if (Math.random() < dt * 2.5 && fb.age < fb.maxAge - 2.0) {
      spawnBubble(
        fb.x + (Math.random() - 0.5) * fb.radius * 1.4,
        0.18,
        fb.z + (Math.random() - 0.5) * fb.radius * 1.4,
        (Math.random() - 0.5) * 0.6,
        0.9 + Math.random() * 1.1,
        (Math.random() - 0.5) * 0.6,
        0.35 + Math.random() * 0.55,
        1.2
      );
    }

    const fade = fb.age > fb.maxAge - 2.2 ? Math.max(0, (fb.maxAge - fb.age) / 2.2) : 1.0;
    fb.patchMat.opacity = 0.94 * fade;
    fb.domeMat.opacity = 0.90 * fade;
    if (fb.age >= fb.maxAge || Math.abs(fb.x) > 45 || Math.abs(fb.z) > 45) {
      fxGroup.remove(fb.group);
      fb.patchMat.dispose();
      fb.domeMat.dispose();
      frothBanks.splice(i, 1);
    }
  }

  // Update Buoyant Floating Froth Bubbles
  for (let i = floatingBubbles.length - 1; i >= 0; i--) {
    const b = floatingBubbles[i];
    b.age += dt;
    b.vx *= Math.max(0, 1 - dt * 1.8);
    b.vz *= Math.max(0, 1 - dt * 1.8);
    b.vy += 0.35 * dt;
    const wob = Math.sin(elapsedSec * 7.5 + b.wobblePhase) * 0.7 * dt;
    b.mesh.position.x += b.vx * dt + wob;
    b.mesh.position.y = Math.max(0.08, b.mesh.position.y + b.vy * dt);
    b.mesh.position.z += b.vz * dt;

    const lifeFrac = b.age / b.maxAge;
    const popScale = lifeFrac > 0.85 ? b.baseScale * (1.0 + (lifeFrac - 0.85) * 3.0) : b.baseScale * (0.65 + 0.35 * Math.min(1, lifeFrac * 3));
    b.mesh.scale.setScalar(popScale);
    b.mat.opacity = 0.76 * Math.max(0, 1 - Math.pow(lifeFrac, 3));

    if (b.age >= b.maxAge) {
      fxGroup.remove(b.mesh);
      b.mat.dispose();
      floatingBubbles.splice(i, 1);
    }
  }

  // Update Shockwave Rings (Muzzle Bubble-Blast & Cavitation Implosion Flashes!)
  for (let i = shockRings.length - 1; i >= 0; i--) {
    const r = shockRings[i];
    r.age += dt;
    const f = Math.min(1, r.age / r.maxAge);
    r.mesh.scale.setScalar(0.35 + f * r.maxScale);
    r.mat.opacity = 0.92 * (1 - f) * (1 - f);
    if (r.age >= r.maxAge) {
      fxGroup.remove(r.mesh);
      r.mat.dispose();
      shockRings.splice(i, 1);
    }
  }

  // Update Free-Flying Pressurized Cavitation Bubble-Wave Projectiles!
  for (let i = waveBubbles.length - 1; i >= 0; i--) {
    const wb = waveBubbles[i];
    wb.age += dt;
    wb.vx *= (1 - dt * 0.55);
    wb.vz *= (1 - dt * 0.55);
    wb.mesh.position.x += (wb.vx + Math.sin(elapsedSec * 7 + wb.wobblePhase) * 1.1) * dt;
    wb.mesh.position.y = Math.max(0.38, wb.mesh.position.y + (wb.vy + Math.sin(elapsedSec * 5 + wb.wobblePhase) * 0.8) * dt);
    wb.mesh.position.z += wb.vz * dt;
    wb.vy *= (1 - dt * 1.6);

    const pulse = 1.0 + 0.14 * Math.sin(elapsedSec * 14 + wb.wobblePhase);
    wb.mesh.scale.setScalar(wb.baseScale * pulse);

    let hitVehicle = false;
    if (appMode === 'intercept' && vehicleFleet.enabled) {
      for (const v of vehicleFleet.vehicles) {
        const d = Math.hypot(wb.mesh.position.x - v.pos.x, wb.mesh.position.z - v.pos.z);
        if (d < 2.25 && Math.abs(wb.mesh.position.y - (v.y + 0.7)) < 1.9) {
          latchCavitationBubbleOntoVehicle(v, wb.baseScale);
          spawnShockRing(wb.mesh.position.x, wb.mesh.position.y, wb.mesh.position.z, 0x38bdf8, 1.35, 0.28);
          hitVehicle = true;
          break;
        }
      }
    }

    if (hitVehicle || wb.age >= wb.maxAge) {
      if (!hitVehicle && wb.age >= wb.maxAge) {
        spawnShockRing(wb.mesh.position.x, wb.mesh.position.y, wb.mesh.position.z, 0x7dd3fc, 1.15, 0.25);
      }
      fxGroup.remove(wb.mesh);
      wb.mat.dispose();
      waveBubbles.splice(i, 1);
    }
  }

  // Update Clinging Cavitation Bubbles on Vehicles (Buoyant Hydro-Drag Slowdown -> Superheated Implosion Damage!)
  for (let i = clingingBubbles.length - 1; i >= 0; i--) {
    const cb = clingingBubbles[i];
    const v = cb.vehicle;
    const tr = getTrap(v);
    cb.age += dt;
    const charge = Math.min(1.0, cb.age / cb.fuseTime);
    const orbitAng = cb.offAng + elapsedSec * (3.2 + charge * 5.0);

    cb.mesh.position.set(
      v.pos.x + Math.cos(orbitAng) * cb.offRad * (1.0 - charge * 0.25),
      v.y + cb.offY + Math.sin(elapsedSec * 9 + cb.offAng) * 0.14,
      v.pos.z + Math.sin(orbitAng) * cb.offRad * (1.0 - charge * 0.25)
    );

    // Swells then collapses sharply while flashing electric cyan -> superheated white-gold!
    const swell = charge < 0.82 ? (1.0 + charge * 0.55) : (1.45 * (1.0 - (charge - 0.82) / 0.18 * 0.65));
    cb.mesh.scale.setScalar(cb.baseScale * swell);
    if (charge > 0.55) {
      cb.mat.color.setHex(0xfef08a);
      cb.mat.emissive.setHex(0xf59e0b);
      cb.mat.emissiveIntensity = 1.4 + charge * 2.8;
    }

    if (cb.age >= cb.fuseTime || appMode !== 'intercept') {
      tr.clingingCount = Math.max(0, tr.clingingCount - 1);
      if (appMode === 'intercept') {
        // SUPERHEATED CAVITATION IMPLOSION — deals Hull Integrity Damage + shock jolt + sparks!
        const shieldMitigation = v.shieldTimer > 0 ? 0.35 : 1.0;
        tr.hullHp = Math.max(0, tr.hullHp - 9.0 * shieldMitigation);
        bubbleImplosionsCount++;
        spawnShockRing(cb.mesh.position.x, cb.mesh.position.y, cb.mesh.position.z, 0xfbbf24, 2.4, 0.36);
        spawnCrushBurst(cb.mesh.position.x, cb.mesh.position.y, cb.mesh.position.z, 5, tr.hullHp < 55);
        if (tr.hullHp < 50) spawnEngineSmoke(v.pos.x, v.y + 0.9, v.pos.z);
        // Auto-repair vehicle hull after hitting 0% so battle keeps rolling smoothly
        if (tr.hullHp <= 0) {
          spawnCrushBurst(v.pos.x, v.y + 0.8, v.pos.z, 14, true);
          spawnEngineSmoke(v.pos.x, v.y + 1.0, v.pos.z);
          tr.hullHp = 100;
        }
      }
      fxGroup.remove(cb.mesh);
      cb.mat.dispose();
      clingingBubbles.splice(i, 1);
    }
  }
  if (cannonBlastVfxTimer > 0) cannonBlastVfxTimer = Math.max(0, cannonBlastVfxTimer - dt);

  // =========================================================================
  // CINEMATIC UNDER-BELLY CAR AMBUSH -> PINCER GRAB & CRUSH SEQUENCE!
  // =========================================================================
  if (crushDemo.active) {
    crushDemo.timer += dt;
    const t = crushDemo.timer;

    if (t < 1.85) {
      // Phase 1: Car smoothly accelerates from behind RIGHT UNDERNEATH the Crab Bot's arched belly!
      const u = t / 1.85;
      const carZ = -14.5 + u * 18.25; // -14.5m -> +3.75m (right into the wide 2.6m jaw corridor!)
      crushDemoCar.root.position.set(0, 0, carZ);
      crushDemoCar.root.scale.set(1, 1, 1);
      crushDemoCar.root.rotation.set(0, 0, 0);
      for (const w of crushDemoCar.wheels) w.rotation.x += dt * 24;

      // Crab arches high on all 8 IK legs & opens jaws wide (2.6m gap > 1.76m car width -> ZERO intersection!)
      crab.state.bodyLiftTarget = carZ > -10.5 ? 0.58 : 0.0;
      crab.state.armsWideBait = carZ > -9.5;
      crab.state.clampActive = false;
      crab.state.crushFactor = 0;
      crab.state.gripTargetGap = 2.55;

      if (elAlertBanner) {
        elAlertBanner.textContent = carZ > -3.5 ? 'CAR RACING UNDER CRAB BELLY — SPRINGING PINCER TRAP!' : 'INCOMING VEHICLE...';
        elAlertBanner.style.display = 'block';
      }
      crab.update(dt, { vx: 0, vz: 0 }, crushDemoCar.root.position);
    } else if (t < 4.75) {
      // Phase 2 & 3: PINCERS CLOSE FLUSH ONTO CAR DOORS & HYDRAULICALLY CRUSH IT (ZERO INTERSECTION!)
      const crushT = Math.min(1.0, (t - 1.85) / 1.95);
      const easeCrush = 1 - Math.pow(1 - crushT, 2.0);

      // Drive pincers smoothly from 1.84m (flush outside 1.76m doors) down to 1.08m (crushed width)!
      crab.state.bodyLiftTarget = -0.14;
      crab.state.armsWideBait = false;
      crab.state.clampActive = true;
      crab.state.crushFactor = easeCrush;
      crab.state.gripTargetGap = 1.84 - easeCrush * 0.76; // 1.84m -> 1.08m

      crab.update(dt, { vx: 0, vz: 0 }, crushDemoCar.root.position);

      // Read EXACT live world bounding-box clearance between both closed jaws!
      const gInfo = crab.getPincerGapInfo();
      const gripZ = gInfo.midZ;

      if (!crushDemo.didGrabBurst) {
        crushDemo.didGrabBurst = true;
        spawnCrushBurst(0, 0.75, gripZ, 16, true);
      }

      // Lock car's live width STRICTLY <= (livePincerGap - 0.08m) so jaws press flush onto doors with ZERO clipping!
      const carBaseWidth = 1.76;
      const sx = Math.min(1.0, Math.max(0.54, (gInfo.gapX - 0.08) / carBaseWidth));
      const actualCrush = Math.max(0, (1.0 - sx) / 0.44);
      const sy = 1.0 - actualCrush * 0.30;
      const sz = 1.0 + actualCrush * 0.12;
      const vibX = Math.sin(t * 36) * 0.015 * actualCrush;
      const liftShake = actualCrush * 0.08 + Math.abs(Math.sin(t * 20)) * 0.02 * actualCrush;

      crushDemoCar.root.position.set(gInfo.midX + vibX, liftShake, gripZ);
      crushDemoCar.root.scale.set(sx, sy, sz);
      crushDemoCar.root.rotation.set(-0.03 * actualCrush, Math.sin(t * 16) * 0.02, Math.sin(t * 24) * 0.04 * actualCrush);

      crushDemo.sparkAccum += dt;
      if (crushDemo.sparkAccum > 0.10) {
        crushDemo.sparkAccum = 0;
        spawnCrushBurst(gInfo.midX, 0.72, gripZ, 5, actualCrush > 0.2 && Math.random() < 0.45);
      }
      crushDemo.smokeAccum += dt;
      if (crushDemo.smokeAccum > 0.18) {
        crushDemo.smokeAccum = 0;
        spawnEngineSmoke(gInfo.midX, 0.95, gripZ + 0.35);
      }

      if (elAlertBanner) {
        elAlertBanner.textContent = actualCrush < 0.45
          ? 'CLAMPED! HYDRAULIC PINCERS GRABBING CAR!'
          : 'CRUSHING VEHICLE — 100% IMMOBILIZED!';
        elAlertBanner.style.display = 'block';
      }
    } else if (t < 6.45) {
      // Phase 4: Smoothly open claws & drop crushed smoking wreck!
      crab.state.bodyLiftTarget = 0;
      crab.state.clampActive = false;
      crab.state.crushFactor = 0;
      crab.state.gripTargetGap = 2.2;
      crushDemoCar.root.position.y = Math.max(0, crushDemoCar.root.position.y - dt * 1.6);
      crushDemo.smokeAccum += dt;
      if (crushDemo.smokeAccum > 0.22) {
        crushDemo.smokeAccum = 0;
        spawnEngineSmoke(0, 0.75, crushDemoCar.root.position.z + 0.3);
      }
      if (elAlertBanner) {
        elAlertBanner.textContent = 'VEHICLE CRUSHED & STOPPED — RESETTING RUN...';
        elAlertBanner.style.display = 'block';
      }
      crab.update(dt, { vx: 0, vz: 0 }, crushDemoCar.root.position);
    } else {
      crushDemo.timer = 0;
      crushDemo.didGrabBurst = false;
      crushDemoCar.root.scale.set(1, 1, 1);
      crushDemoCar.root.position.set(0, 0, -14.5);
      crab.update(dt, { vx: 0, vz: 0 }, crushDemoCar.root.position);
    }
  } else if (appMode === 'intercept') {
    for (const v of vehicleFleet.vehicles) {
      const tr = getTrap(v);
      tr.prevPos.copy(v.pos);
      tr.clampTimer = Math.max(0, tr.clampTimer - dt);
      tr.clampImmunity = Math.max(0, tr.clampImmunity - dt);
      tr.frothTimer = Math.max(0, tr.frothTimer - dt);
    }

    // floorScrollSpeed = 0 -> static ground so Crab Bot's 8 planted legs match its exact world movement with ZERO skating!
    vehicleFleet.update(dt, elapsedSec, [crab.root.position], 0.0);

    _frothCooldown -= dt;
    if (_frothCooldown <= 0) {
      _frothCooldown = 3.0;
      releaseFrothBubbles();
    }

    let bestV = null, bestScore = 1e9;
    for (const v of vehicleFleet.vehicles) {
      const dz = v.pos.z - crab.root.position.z;
      const dx = v.pos.x - crab.root.position.x;
      const dist = Math.hypot(dx, dz);
      const score = dist + (dz < -10 ? 18 : 0);
      if (score < bestScore) { bestScore = score; bestV = v; }
    }

    let cmdVx = 0, cmdVz = 0;
    let grippedV = null;
    let maxCrush = 0;
    let carUnderBelly = false;
    let pincerFieldV = null;
    let leadAlertMsg = '';

    if (bestV) {
      const errX = bestV.pos.x - crab.root.position.x;
      const desiredZ = Math.max(-5.0, Math.min(8.0, bestV.pos.z - 3.6));
      const errZ = desiredZ - crab.root.position.z;

      // Cap world speed strictly within the Crab Bot's exact physical leg stride speed (<= 3.2 m/s -> 1:1 foot-to-ground match!)
      const tgtVx = Math.max(-3.1, Math.min(3.1, errX * 1.4));
      const tgtVz = Math.max(-2.1, Math.min(2.1, errZ * 0.9));
      _crabVelX += (tgtVx - _crabVelX) * Math.min(1, dt * 3.0);
      _crabVelZ += (tgtVz - _crabVelZ) * Math.min(1, dt * 3.0);
      cmdVx = _crabVelX;
      cmdVz = _crabVelZ;

      const prevX = crab.root.position.x;
      const prevZ = crab.root.position.z;
      crab.root.position.x = Math.max(-10.5, Math.min(10.5, crab.root.position.x + cmdVx * dt));
      crab.root.position.z = Math.max(-5.5, Math.min(9.5, crab.root.position.z + cmdVz * dt));
      // Report ACTUAL achieved world velocity (after arena bounds clamp!) so legs never walk in place against an edge!
      const actualVx = (crab.root.position.x - prevX) / Math.max(1e-4, dt);
      const actualVz = (crab.root.position.z - prevZ) / Math.max(1e-4, dt);

      _targetLocal.set(bestV.pos.x - crab.root.position.x, bestV.y + 0.7, bestV.pos.z - crab.root.position.z);

      const gInfoPre = crab.getPincerGapInfo();
      let suctionTargetV = null;
      let suctionBestDist = 1e9;
      let blastTriggeredThisFrame = false;
      _bubbleWaveCooldown = Math.max(0, _bubbleWaveCooldown - dt);
      _hudEscapePct = 0;
      _hudPullMs = 0;
      _hudThrustMs = 0;

      for (const v of vehicleFleet.vehicles) {
        const tr = getTrap(v);
        tr.suctionImmunity = Math.max(0, tr.suctionImmunity - dt);
        const relX = v.pos.x - crab.root.position.x;
        const relZ = v.pos.z - crab.root.position.z;
        const distToCrab = Math.hypot(relX, relZ);
        const distToPincers = Math.hypot(v.pos.x - gInfoPre.midX, v.pos.z - gInfoPre.midZ);

        // Compute radial velocity (> 0 means fleeing / trying to escape away from the Crab Bot!)
        const frameVx = (v.pos.x - tr.prevPos.x) / Math.max(1e-4, dt);
        const frameVz = (v.pos.z - tr.prevPos.z) / Math.max(1e-4, dt);
        const radialVel = distToCrab > 0.1 ? (frameVx * relX + frameVz * relZ) / distToCrab : 0;

        if (distToCrab < 9.5) tr.wasClose = true;
        if (distToCrab > 25.0) tr.wasClose = false;

        if (activeLoadout !== 'vortexcannon' && Math.abs(relX) < 2.3 && relZ > -5.5 && relZ < 2.2 && v.y < 1.2 && tr.clampTimer <= 0) {
          carUnderBelly = true;
        }

        const brokeFree = (v.nitroTimer > 0.15) || (v.y > 1.6) || (vehicleFleet.titanJammedTimer > 0.2);
        if (brokeFree && tr.clampTimer > 0) {
          tr.clampTimer = 0;
          tr.clampImmunity = 2.6;
        }

        // --- FROTH BUBBLE BANK DETECTION ---
        if (v.y < 0.8) {
          for (const fb of frothBanks) {
            if (Math.hypot(v.pos.x - fb.x, v.pos.z - fb.z) < fb.radius) {
              if (tr.frothTimer <= 0.1) {
                tr.slipDir = Math.random() < 0.5 ? -1 : 1;
                if (now - _lastFrothCredit > 900) { _lastFrothCredit = now; vehiclesFrothedCount++; }
              }
              tr.frothTimer = Math.max(tr.frothTimer, 2.2);
              if (Math.random() < dt * 18) {
                spawnBubble(
                  v.pos.x + (Math.random() - 0.5) * 1.6, 0.35, v.pos.z + (Math.random() - 0.5) * 1.6,
                  (Math.random() - 0.5) * 3.2, 1.4 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4,
                  0.5 + Math.random() * 0.85,
                  1.25
                );
              }
              break;
            }
          }
        }

        let statusTag = '';

        // =====================================================================
        // DUAL-MODE VORTEX SUCTION & CAVITATION BUBBLE-WAVE CANNON COMBAT!
        // =====================================================================
        if (activeLoadout === 'vortexcannon') {
          // 1. BUOYANT CAVITATION BUBBLE-CAGE SLOWDOWN (when bubbles are clinging onto the car!)
          if (tr.clingingCount > 0 && v.y < 1.5) {
            const cavSlow = Math.max(0.38, 1.0 - tr.clingingCount * 0.14);
            const floatBoost = v.nitroTimer > 0 ? Math.min(0.82, cavSlow + 0.32) : cavSlow;
            v.pos.x = tr.prevPos.x + (v.pos.x - tr.prevPos.x) * floatBoost;
            v.pos.z = tr.prevPos.z + (v.pos.z - tr.prevPos.z) * floatBoost;
            if (v.meshObj && v.meshObj.root) {
              // Buoyant hydro-lift & wobble as cavitation orbs lift tires slightly off tarmac!
              v.meshObj.root.position.y = v.y + 0.12 + Math.sin(elapsedSec * 11 + v.pos.x) * 0.06;
              v.meshObj.root.rotation.z = Math.sin(elapsedSec * 9.5) * 0.075 * Math.min(3, tr.clingingCount);
            }
            statusTag = `CAVITATION BUBBLE CAGE (${tr.clingingCount} ORBS) — SLOWED -${Math.round((1 - floatBoost) * 100)}% + IMPLOSION DMG!`;
          }

          // 2. CLOSE-RANGE CAVITATION BUBBLE-WAVE BLAST!
          if (distToCrab < 9.5 && relZ > -2.5 && _bubbleWaveCooldown <= 0 && !blastTriggeredThisFrame) {
            _bubbleWaveCooldown = 1.75;
            blastTriggeredThisFrame = true;
            fireCavitationBubbleWave(new THREE.Vector3(v.pos.x, v.y + 0.8, v.pos.z));
            vehiclesStoppedCount++;
            statusTag = 'CAVITATION BUBBLE WAVE BLAST! SLOW + IMPLOSION DAMAGE!';
          }

          // 3. ESCAPE-TRIGGER MAGNETIC / VACUUM VORTEX SUCTION MODE (ESCAPE-VELOCITY PHYSICS!)
          // Activates when a vehicle tries to flee / pull away (6.8m..21.5m) without immunity!
          const tryingToEscape = (distToCrab >= 6.8 && distToCrab <= 21.5) && (radialVel > 0.25 || tr.wasClose || relZ > 5.5);
          if (tryingToEscape && tr.suctionImmunity <= 0 && vehicleFleet.titanJammedTimer <= 0.15) {
            if (distToCrab < suctionBestDist) {
              suctionBestDist = distToCrab;
              suctionTargetV = v;
            }
          }
        } else {
          // --- ORIGINAL HYDRAULIC PINCER GRAB & CRUSH (ZERO VEHICLE INTERSECTION!) ---
          if (distToPincers < 3.2 && v.y < 1.7 && tr.clampImmunity <= 0 && !brokeFree) {
            if (tr.clampTimer <= 0) {
              tr.clampTimer = 2.4;
              vehiclesStoppedCount++;
              crab.triggerClamp();
              spawnCrushBurst(v.pos.x, 0.8, v.pos.z, 12, true);
            }
          }

          if (tr.clampTimer > 0) {
            tr.crushProg = Math.min(1.0, tr.crushProg + dt * 0.75);
            maxCrush = Math.max(maxCrush, tr.crushProg);
            grippedV = v;
            statusTag = 'PINCERS CRUSHING CAR! PRESS [1/Shift] NITRO OR [4/Space] EMP TO BREAK FREE!';

            if (!vehicleFleet.playerControl || v !== vehicleFleet.vehicles[0]) {
              if (Math.random() < dt * 1.4) vehicleFleet.triggerAbility(v, 'nitro');
              else if (Math.random() < dt * 0.9) vehicleFleet.triggerAbility(v, 'emp');
            }

            _sparkCooldown -= dt;
            if (_sparkCooldown <= 0) {
              _sparkCooldown = 0.09;
              spawnCrushBurst(v.pos.x, 0.78, v.pos.z, 4, tr.crushProg > 0.3 && Math.random() < 0.4);
              if (Math.random() < 0.5) spawnEngineSmoke(v.pos.x, 0.9, v.pos.z);
            }
          } else {
            tr.crushProg = Math.max(0, tr.crushProg - dt * 1.8);
            if (v.meshObj && v.meshObj.root) {
              v.meshObj.root.scale.set(
                1.0 - tr.crushProg * 0.36,
                1.0 - tr.crushProg * 0.28,
                1.0 + tr.crushProg * 0.10
              );
            }

            if (tr.frothTimer > 0 && v.y < 1.2) {
              const foamScale = v.nitroTimer > 0 ? 0.62 : 0.35;
              const swayX = Math.sin(elapsedSec * 8.5) * tr.slipDir * 3.4 * dt;
              v.pos.x = Math.max(-13, Math.min(13, tr.prevPos.x + (v.pos.x - tr.prevPos.x) * foamScale + swayX));
              v.pos.z = tr.prevPos.z + (v.pos.z - tr.prevPos.z) * foamScale;
              if (v.meshObj && v.meshObj.root) {
                v.meshObj.root.rotation.y += Math.sin(elapsedSec * 10.5) * tr.slipDir * 0.32;
              }
              statusTag = 'FROTH BUBBLE FOAM! SLOWED -65% — USE [1] NITRO OR [4] JUMP!';
            } else if (distToPincers < (activeLoadout === 'magclamp' ? 7.2 : 5.8) && v.y < 1.8 && !brokeFree) {
              const slowScale = activeLoadout === 'magclamp' ? 0.30 : (activeLoadout === 'stasisvise' ? 0.34 : 0.55);
              v.pos.x = tr.prevPos.x + (v.pos.x - tr.prevPos.x) * slowScale;
              v.pos.z = tr.prevPos.z + (v.pos.z - tr.prevPos.z) * slowScale;
              pincerFieldV = v;
              statusTag = activeLoadout === 'magclamp' ? 'MAG-CLAMP PINCERS SLOWING VEHICLE' :
                          activeLoadout === 'stasisvise' ? 'CRYO-FOAM PINCERS SLOWING VEHICLE' :
                          'PINCER CAPTURE ZONE — SLOWING VEHICLE';
            }
          }
        }

        if (v === vehicleFleet.vehicles[0]) {
          _hudLeadHullHp = tr.hullHp;
          if (statusTag) leadAlertMsg = statusTag;
        }
      }

      // APPLY MAGNETIC / VACUUM VORTEX SUCTION FORCE TO THE ESCAPING TARGET VEHICLE!
      let activeSuctionVisualPos = null;
      if (activeLoadout === 'vortexcannon' && suctionTargetV) {
        const v = suctionTargetV;
        const tr = getTrap(v);
        const rx = v.pos.x - crab.root.position.x;
        const rz = v.pos.z - crab.root.position.z;
        const dist = Math.max(0.1, Math.hypot(rx, rz));
        const nx = rx / dist;
        const nz = rz / dist;

        // Inverse-distance Crab Vortex Suction Pull Speed (peaks at ~14.2 m/s close up, tapers to ~6.5 m/s at 17m!)
        const suctionPullSpeed = 14.2 / (1.0 + Math.pow(Math.max(0, dist - 5.2) / 10.5, 1.35));

        // Vehicle Engine Thrust / Escape Power (normal drive = 10.4 m/s -> NOT enough inside ~11.5m; Nitro = 22.5 m/s -> ESCAPE VELOCITY!)
        const bubblePenalty = Math.max(0.45, 1.0 - tr.clingingCount * 0.12);
        const vehicleThrustSpeed = (v.nitroTimer > 0.05 ? 22.5 : 10.4) * bubblePenalty;
        const escapePct = Math.round((vehicleThrustSpeed / Math.max(0.1, suctionPullSpeed)) * 100);

        _hudPullMs = suctionPullSpeed;
        _hudThrustMs = vehicleThrustSpeed;
        _hudEscapePct = escapePct;

        // Check if vehicle reached ESCAPE VELOCITY (Nitro thrust > suction pull!) or used EMP/Jump!
        const empBroken = (v.y > 1.5) || (vehicleFleet.titanJammedTimer > 0.15);
        const velocityEscaped = (v.nitroTimer > 0.1) && (vehicleThrustSpeed > suctionPullSpeed * 1.18);

        if (empBroken || velocityEscaped) {
          // ESCAPE VELOCITY REACHED! Snap the vortex beam & surge free!
          tr.suctionImmunity = 2.4;
          tr.wasClose = false;
          suctionEscapesCount++;
          spawnShockRing(v.pos.x, v.y + 0.8, v.pos.z, 0x22d3ee, 3.0, 0.42);
          spawnCrushBurst(v.pos.x, v.y + 0.6, v.pos.z, 8, false);
          if (v === vehicleFleet.vehicles[0] || !leadAlertMsg) {
            leadAlertMsg = empBroken
              ? 'EMP DISRUPTED VORTEX COILS — ESCAPED SUCTION!'
              : `ESCAPE VELOCITY REACHED (${escapePct}% POWER) — BROKE FREE FROM SUCTION!`;
          }
        } else {
          // Vehicle is caught in the Vortex Suction Beam!
          activeSuctionVisualPos = new THREE.Vector3(v.pos.x, v.y + 0.75, v.pos.z);

          // Apply continuous inward vacuum pull toward the Crab Bot (stop at 5.2m so zero cannon/mesh clipping!)
          const pullStep = Math.min(Math.max(0, dist - 5.2), suctionPullSpeed * dt);
          v.pos.x = Math.max(-13, Math.min(13, v.pos.x - nx * pullStep));
          v.pos.z = v.pos.z - nz * pullStep;

          // Subtle tire-strain pitch & sparks as the car fights the magnetic vacuum pull!
          if (v.meshObj && v.meshObj.root) {
            v.meshObj.root.rotation.x = -0.075;
          }
          if (Math.random() < dt * 12) {
            spawnCrushBurst(v.pos.x, 0.25, v.pos.z, 2, false);
          }

          // AI vehicles struggle first (getting pulled back!), then trigger Nitro/EMP to demo Escape Velocity!
          if (!vehicleFleet.playerControl || v !== vehicleFleet.vehicles[0]) {
            if (dist < 10.5 && Math.random() < dt * 0.95) vehicleFleet.triggerAbility(v, 'nitro');
            else if (dist < 8.5 && Math.random() < dt * 0.45) vehicleFleet.triggerAbility(v, 'emp');
          }

          if (v === vehicleFleet.vehicles[0] || !leadAlertMsg) {
            leadAlertMsg = `VORTEX SUCTION PULL (${suctionPullSpeed.toFixed(1)} m/s)! ESCAPE POWER ${escapePct}% — PRESS [1/Shift] NITRO TO REACH ESCAPE VELOCITY!`;
          }
        }
      }

      // Set live Crab Cannon state (blast -> suction -> idle)
      if (activeLoadout === 'vortexcannon') {
        if (cannonBlastVfxTimer > 0) {
          crab.state.cannonMode = 'blast';
          _hudCannonMode = 'BUBBLE-WAVE BLAST!';
        } else if (activeSuctionVisualPos) {
          crab.state.cannonMode = 'suction';
          _hudCannonMode = 'VORTEX SUCTION PULL!';
        } else {
          crab.state.cannonMode = 'idle';
          _hudCannonMode = 'CANNONS TRACKING';
        }
      } else {
        crab.state.cannonMode = 'idle';
        _hudCannonMode = 'HYDRAULIC PINCERS';
      }

      crab.state.clampActive = !!grippedV;
      crab.state.crushFactor = maxCrush;
      // TitanVehicles car width is ~2.1m -> clamp target gap smoothly from 2.25m down to 1.38m!
      crab.state.gripTargetGap = 2.25 - maxCrush * 0.85;
      crab.state.armsWideBait = carUnderBelly && !grippedV;
      crab.state.bodyLiftTarget = grippedV ? -0.14 : (carUnderBelly ? 0.54 : 0.0);
      crab.update(dt, { vx: actualVx, vz: actualVz }, _targetLocal);

      // Update Twin Volumetric Vortex Suction Cones after crab world matrices update!
      updateVortexSuctionVisuals(!!activeSuctionVisualPos, activeSuctionVisualPos, dt, elapsedSec);

      // Lock gripped vehicle STRICTLY inside live pincer inner gap with ZERO jaw-to-car intersection!
      if (grippedV) {
        const gPost = crab.getPincerGapInfo();
        grippedV.pos.x += (gPost.midX - grippedV.pos.x) * Math.min(1, dt * 12);
        grippedV.pos.z += (gPost.midZ - grippedV.pos.z) * Math.min(1, dt * 12);
        grippedV.pos.y = grippedV.y;
        if (grippedV.meshObj && grippedV.meshObj.root) {
          const sx = Math.min(1.0, Math.max(0.55, (gPost.gapX - 0.10) / 2.15));
          const cAmt = Math.max(0, (1.0 - sx) / 0.45);
          grippedV.meshObj.root.scale.set(sx, 1.0 - cAmt * 0.28, 1.0 + cAmt * 0.10);
        }
      }

      const arcTarget = grippedV || pincerFieldV;
      if (arcTarget && (activeLoadout === 'magclamp' || activeLoadout === 'stasisvise')) {
        crab.arms[0].jawUpperPivot.getWorldPosition(_pincerWorldR);
        crab.arms[1].jawUpperPivot.getWorldPosition(_pincerWorldL);
        const tgtPt = new THREE.Vector3(arcTarget.pos.x, arcTarget.y + 0.7, arcTarget.pos.z);
        const mat = activeLoadout === 'magclamp' ? tetherMatMag : tetherMatFoam;
        for (let k = 0; k < 2; k++) {
          pincerLines[k].material = mat;
          pincerLines[k].geometry.setFromPoints([k === 0 ? _pincerWorldR : _pincerWorldL, tgtPt]);
          pincerLines[k].visible = true;
        }
      } else {
        pincerLines[0].visible = false;
        pincerLines[1].visible = false;
      }
    } else {
      crab.state.clampActive = false;
      crab.state.crushFactor = 0;
      crab.state.bodyLiftTarget = 0;
      crab.state.armsWideBait = false;
      crab.state.cannonMode = 'idle';
      crab.update(dt, { vx: 0, vz: 0 });
      updateVortexSuctionVisuals(false, null, dt, elapsedSec);
    }

    if (elAlertBanner) {
      if (leadAlertMsg) {
        elAlertBanner.textContent = leadAlertMsg;
        elAlertBanner.style.display = 'block';
      } else {
        elAlertBanner.style.display = 'none';
      }
    }

    if (activeCameraPreset === 'chaseCar' && vehicleFleet.vehicles[0]) {
      const lead = vehicleFleet.vehicles[0];
      const desiredCam = new THREE.Vector3(lead.pos.x * 0.7, 3.8 + lead.y * 0.4, lead.pos.z - 8.2);
      camera.position.lerp(desiredCam, Math.min(1, dt * 6));
      controls.target.lerp(new THREE.Vector3(lead.pos.x * 0.85, 1.1, lead.pos.z + 3.2), Math.min(1, dt * 8));
    }
  } else {
    // Showcase / Walk Mode — also supports manual Bubble Wave Blast & Toggle Vortex Suction preview!
    if (activeLoadout === 'vortexcannon') {
      if (cannonBlastVfxTimer > 0) {
        crab.state.cannonMode = 'blast';
        _hudCannonMode = 'BUBBLE-WAVE BLAST!';
      } else if (manualSuctionShowcase) {
        crab.state.cannonMode = 'suction';
        _hudCannonMode = 'VORTEX SUCTION (DEMO)';
      } else {
        crab.state.cannonMode = 'idle';
        _hudCannonMode = 'CANNONS READY';
      }
    } else {
      crab.state.cannonMode = 'idle';
      _hudCannonMode = 'HYDRAULIC PINCERS';
    }
    crab.update(dt);
    const demoTarget = manualSuctionShowcase && activeLoadout === 'vortexcannon'
      ? new THREE.Vector3(crab.root.position.x, 1.05, crab.root.position.z + 12.5)
      : null;
    updateVortexSuctionVisuals(!!demoTarget, demoTarget, dt, elapsedSec);
    floorTex.offset.x += (crab.state.groundVelX * dt) / TILE_SIZE;
    floorTex.offset.y -= (crab.state.groundVelZ * dt) / TILE_SIZE;
  }

  // Update Foot Contact Indicators
  if (showFootMarkers) {
    for (let i = 0; i < crab.legs.length; i++) {
      const leg = crab.legs[i];
      const ring = footRings[i];
      ring.position.set(
        crab.root.position.x + leg.footPos.x,
        0.025 + leg.footPos.y * 0.05,
        crab.root.position.z + leg.footPos.z
      );
      ring.material = leg.inContact ? matStance : matSwing;
      ring.scale.setScalar(leg.inContact ? 1.0 : 0.72);
    }
  }

  // Update HUD Telemetry
  if (elGaitLabel) elGaitLabel.textContent = crushDemo.active ? 'Under-Belly Crush!' : (GAIT_LABELS[appMode] || appMode);
  if (elContacts) elContacts.textContent = `${crab.state.contactCount} / 8 planted`;
  if (elSpeedRead) {
    const gSpd = Math.hypot(crab.state.groundVelX, crab.state.groundVelZ);
    elSpeedRead.textContent = `${gSpd.toFixed(1)} m/s`;
  }
  if (elCannonMode) elCannonMode.textContent = _hudCannonMode;
  if (elHullHp) {
    elHullHp.textContent = appMode === 'intercept' ? `${Math.round(_hudLeadHullHp)}%` : '100%';
    elHullHp.style.color = _hudLeadHullHp < 40 ? '#f87171' : (_hudLeadHullHp < 70 ? '#fbbf24' : '#34d399');
  }
  if (elEscapeFill && elEscapeRead) {
    if (_hudPullMs > 0.1) {
      const barW = Math.min(100, Math.round((_hudEscapePct / 140) * 100));
      elEscapeFill.style.width = `${barW}%`;
      elEscapeFill.style.background = _hudEscapePct >= 115 ? '#22d3ee' : (_hudEscapePct >= 90 ? '#fbbf24' : '#a855f7');
      elEscapeRead.textContent = _hudEscapePct >= 115
        ? `ESCAPE VELOCITY! ${_hudThrustMs.toFixed(1)} vs ${_hudPullMs.toFixed(1)} m/s`
        : `BEING SUCKED IN! ${_hudThrustMs.toFixed(1)} vs ${_hudPullMs.toFixed(1)} m/s (${_hudEscapePct}%)`;
    } else {
      elEscapeFill.style.width = '0%';
      elEscapeRead.textContent = 'No Suction Lock — Idle';
    }
  }
  if (elIntercepted) {
    elIntercepted.textContent = crushDemo.active
      ? `Crush ${(crab.state.crushFactor * 100).toFixed(0)}%`
      : (appMode === 'intercept'
        ? `${bubbleImplosionsCount} implosions · ${suctionEscapesCount} escapes`
        : (frothBanks.length > 0 ? `${frothBanks.length} froth banks` : 'Showcase Mode'));
  }

  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setLoadout('vortexcannon');
setMode('intercept');
setCameraPreset('hero');
requestAnimationFrame(animate);
