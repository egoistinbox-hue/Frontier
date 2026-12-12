import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { parseDragonAssetsBinary, DragonRig } from './DragonModelAndRig.js';
import { OceanAndBridgeWorld, BRIDGE_DECK_Y } from './OceanAndBridgeWorld.js';
import { DragonBehaviorAI } from './DragonBehaviorAI.js';

const CAMERA_MODES = [
  { id: 'action_follow', label: 'Dragon Action Follow' },
  { id: 'head_closeup',  label: 'Head, Whiskers & Hair Close-Up' },
  { id: 'side_showcase', label: 'Full Body Side Profile' },
  { id: 'bridge_pov',    label: 'Bridge Vehicle POV (Look Up!)' },
  { id: 'free_orbit',    label: 'Free Orbit' }
];

async function init() {
  const container = document.getElementById('viewport');
  const statusEl = document.getElementById('hud-status');
  const telemetryEl = document.getElementById('hud-telemetry');
  const phaseBadgeEl = document.getElementById('phase-badge');

  // 1. Renderer & Scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const underwaterBg = new THREE.Color(0x06384d);
  const skyBg = new THREE.Color(0x1b2b44);
  const curBg = underwaterBg.clone();
  scene.background = curBg;
  const fog = new THREE.FogExp2(underwaterBg.getHex(), 0.0085);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 650);
  camera.position.set(16, -9, -10);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxDistance = 160;
  controls.minDistance = 4;

  // 2. Dynamic Dual-Realm Lighting (Sunlit Underwater Caustics <-> Dramatic Coastal Twilight Sky)
  const hemiLight = new THREE.HemisphereLight(0x64f0ff, 0x0b2a38, 1.35);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xbef8ff, 2.2);
  sunLight.position.set(45, 85, 35);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const d = 90;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x40e8d0, 1.1);
  rimLight.position.set(-55, -18, -40);
  scene.add(rimLight);

  // Follow-light around Dragon so scales, whiskers, & 3,000 hair strands shimmer vividly underwater!
  const dragonKeyLight = new THREE.PointLight(0x70f8ff, 3.2, 48, 1.2);
  scene.add(dragonKeyLight);

  // 3. Load Exact Google Drive Dragon.blend Binary Assets!
  if (statusEl) statusEl.textContent = 'Loading Dragon.blend geometry, whiskers & 3,000 Blender hair strands...';
  const res = await fetch(`./dragon_assets.bin?v=20261210a`);
  if (!res.ok) throw new Error(`Failed to fetch dragon_assets.bin (${res.status})`);
  const assets = parseDragonAssetsBinary(await res.arrayBuffer());

  // 4. Build World, Dragon Rig, and Dragon AI
  const world = new OceanAndBridgeWorld(scene);
  const dragonRig = new DragonRig(assets);
  scene.add(dragonRig.root);

  const dragonAI = new DragonBehaviorAI(world);
  // Start immediately in Mode 1 (Underwater Fish-Dragon — 1st priority!)
  dragonAI.setMode('underwater', true);

  let cameraIdx = 0;
  let paused = false;
  let simTime = 0;

  // 5. Wire HUD Buttons & Keyboard Shortcuts
  const modeBtns = {
    underwater: document.getElementById('btn-mode-underwater'),
    sky_fire:   document.getElementById('btn-mode-sky'),
    amphibious: document.getElementById('btn-mode-amphibious')
  };
  const camBtn = document.getElementById('btn-camera');
  const fireBtn = document.getElementById('btn-fire');
  const hairBtn = document.getElementById('btn-toggle-hair');
  const scalesBtn = document.getElementById('btn-toggle-scales');
  const wingsBtn = document.getElementById('btn-toggle-wings');
  const pauseBtn = document.getElementById('btn-pause');

  function syncButtons() {
    for (const [k, btn] of Object.entries(modeBtns)) {
      if (btn) btn.classList.toggle('active', dragonAI.mode === k);
    }
    if (camBtn) camBtn.textContent = `Camera [C]: ${CAMERA_MODES[cameraIdx].label}`;
    if (hairBtn) hairBtn.classList.toggle('active', dragonRig.showHair);
    if (scalesBtn) scalesBtn.classList.toggle('active', dragonRig.showScales);
    if (wingsBtn) wingsBtn.classList.toggle('active', dragonRig.forceWings);
    if (pauseBtn) pauseBtn.textContent = paused ? 'Resume [Space]' : 'Pause [Space]';
  }

  if (modeBtns.underwater) modeBtns.underwater.onclick = () => { dragonAI.setMode('underwater', false); syncButtons(); };
  if (modeBtns.sky_fire)   modeBtns.sky_fire.onclick   = () => { dragonAI.setMode('sky_fire', false); syncButtons(); };
  if (modeBtns.amphibious) modeBtns.amphibious.onclick = () => { dragonAI.setMode('amphibious', false); syncButtons(); };
  if (fireBtn) fireBtn.onclick = () => { dragonAI.triggerFireBreathNow(); syncButtons(); };
  if (camBtn) camBtn.onclick = () => { cameraIdx = (cameraIdx + 1) % CAMERA_MODES.length; syncButtons(); };
  if (hairBtn) hairBtn.onclick = () => { dragonRig.showHair = !dragonRig.showHair; syncButtons(); };
  if (scalesBtn) scalesBtn.onclick = () => { dragonRig.showScales = !dragonRig.showScales; syncButtons(); };
  if (wingsBtn) wingsBtn.onclick = () => { dragonRig.forceWings = !dragonRig.forceWings; syncButtons(); };
  if (pauseBtn) pauseBtn.onclick = () => { paused = !paused; syncButtons(); };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') { dragonAI.setMode('underwater', false); syncButtons(); }
    else if (e.code === 'Digit2') { dragonAI.setMode('sky_fire', false); syncButtons(); }
    else if (e.code === 'Digit3') { dragonAI.setMode('amphibious', false); syncButtons(); }
    else if (e.code === 'KeyF') { dragonAI.triggerFireBreathNow(); syncButtons(); }
    else if (e.code === 'KeyC') { cameraIdx = (cameraIdx + 1) % CAMERA_MODES.length; syncButtons(); }
    else if (e.code === 'KeyH') { dragonRig.showHair = !dragonRig.showHair; syncButtons(); }
    else if (e.code === 'KeyW') { dragonRig.forceWings = !dragonRig.forceWings; syncButtons(); }
    else if (e.code === 'Space') { e.preventDefault(); paused = !paused; syncButtons(); }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  syncButtons();
  if (statusEl) {
    statusEl.textContent = `Drive Dragon.blend loaded: Head (${assets.nHeadVerts}v) · 4 Animated Whiskers · ${dragonRig.hairStrandCount.toLocaleString()} Blender Hair Strands · ${dragonRig.scaleCount.toLocaleString()} 3D Scales`;
  }

  // 6. Main Simulation & Adaptive Dual-Realm Render Loop
  let lastNow = performance.now();
  const desiredCamPos = new THREE.Vector3();
  const desiredCamTarget = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const upY = new THREE.Vector3(0, 1, 0);

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!paused) {
      simTime += dt;
      dragonAI.update(dt);
      const rigState = dragonAI.getRigState((hitPos) => world.applyFireImpact(hitPos));
      dragonRig.update(simTime, dt, rigState);
      world.update(simTime, dt, dragonAI.headPos);
    }

    // Position Dragon Key Light right near head/mane
    dragonKeyLight.position.copy(dragonAI.headPos).add(new THREE.Vector3(0, 7, 4));
    dragonKeyLight.color.setRGB(
      THREE.MathUtils.lerp(0.44, 1.0, dragonRig.realmBlend),
      THREE.MathUtils.lerp(0.96, 0.56, dragonRig.realmBlend),
      THREE.MathUtils.lerp(1.0, 0.24, dragonRig.realmBlend)
    );

    // Update Smart Camera Modes
    const camMode = CAMERA_MODES[cameraIdx].id;
    const hp = dragonAI.headPos;
    const hf = dragonAI.headForward;
    sideVec.crossVectors(hf, upY);
    if (sideVec.lengthSq() < 1e-4) sideVec.set(1, 0, 0);
    else sideVec.normalize();

    if (camMode === 'action_follow') {
      const isSky = hp.y > 0.5;
      const backDist = isSky ? 29.0 : 18.5;
      const sideDist = isSky ? 14.0 : 10.5;
      const upOff = isSky ? 9.5 : 4.2;
      desiredCamPos.copy(hp)
        .addScaledVector(hf, -backDist)
        .addScaledVector(sideVec, sideDist)
        .addScaledVector(upY, upOff);
      // Keep camera cleanly underwater when Fish-Dragon is underwater, or above ocean when flying!
      if (!isSky && desiredCamPos.y > -1.8) desiredCamPos.y = -1.8;
      if (isSky && desiredCamPos.y < 3.5) desiredCamPos.y = 3.5;

      desiredCamTarget.copy(hp).addScaledVector(hf, 4.5);
      if (dragonAI.phase === 'FIRE_STRAFE_RUN' && dragonAI.targetVehicle) {
        desiredCamTarget.lerp(new THREE.Vector3(dragonAI.targetVehicle.x, BRIDGE_DECK_Y + 2, dragonAI.targetVehicle.z), 0.35);
      }
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.8));
      controls.target.lerp(desiredCamTarget, Math.min(1, dt * 5.2));
    } else if (camMode === 'head_closeup') {
      // Intimate 3/4 portrait showing Drive sculpted head, animated whiskers, & 2,000 head hair strands!
      desiredCamPos.copy(hp)
        .addScaledVector(hf, 6.2)
        .addScaledVector(sideVec, 4.8)
        .addScaledVector(upY, 1.8);
      desiredCamTarget.copy(hp).addScaledVector(hf, 0.8);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 6.0));
      controls.target.lerp(desiredCamTarget, Math.min(1, dt * 7.5));
    } else if (camMode === 'side_showcase') {
      const midSpine = dragonAI.spinePoints[10];
      desiredCamPos.copy(midSpine)
        .addScaledVector(sideVec, hp.y > 0 ? 34 : 24)
        .addScaledVector(upY, hp.y > 0 ? 8 : 3);
      if (hp.y < 0 && desiredCamPos.y > -2.0) desiredCamPos.y = -2.0;
      desiredCamTarget.copy(midSpine);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.5));
      controls.target.lerp(desiredCamTarget, Math.min(1, dt * 5.0));
    } else if (camMode === 'bridge_pov') {
      // Dramatic dash/chase cam behind the Hero Car looking up at the Fire-Breathing Dragon!
      const hero = world.getHeroVehicle();
      desiredCamPos.set(hero.x * 0.7, BRIDGE_DECK_Y + 5.2, hero.z - hero.dirZ * 15.5);
      desiredCamTarget.set(
        THREE.MathUtils.lerp(hero.x, hp.x, 0.55),
        Math.max(BRIDGE_DECK_Y + 2.5, THREE.MathUtils.lerp(BRIDGE_DECK_Y + 2, hp.y, 0.55)),
        THREE.MathUtils.lerp(hero.z + hero.dirZ * 18, hp.z, 0.45)
      );
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 5.5));
      controls.target.lerp(desiredCamTarget, Math.min(1, dt * 5.5));
    }

    controls.update();

    // Seamless Underwater <-> Coastal Twilight Sky Atmosphere Crossfade based on Camera Y!
    const aboveFactor = THREE.MathUtils.clamp((camera.position.y + 1.2) / 3.0, 0, 1);
    curBg.lerpColors(underwaterBg, skyBg, aboveFactor);
    scene.background = curBg;
    fog.color.copy(curBg);
    fog.density = THREE.MathUtils.lerp(0.0085, 0.0024, aboveFactor);

    hemiLight.color.setRGB(
      THREE.MathUtils.lerp(0.38, 0.92, aboveFactor),
      THREE.MathUtils.lerp(0.92, 0.72, aboveFactor),
      THREE.MathUtils.lerp(1.00, 0.62, aboveFactor)
    );
    sunLight.color.setRGB(
      THREE.MathUtils.lerp(0.72, 1.00, aboveFactor),
      THREE.MathUtils.lerp(0.97, 0.80, aboveFactor),
      THREE.MathUtils.lerp(1.00, 0.55, aboveFactor)
    );
    sunLight.intensity = THREE.MathUtils.lerp(2.2, 2.75, aboveFactor);

    renderer.render(scene, camera);

    // Update HUD Telemetry
    if (phaseBadgeEl) {
      const label = dragonAI.phase.replace(/_/g, ' ');
      phaseBadgeEl.textContent = label;
      phaseBadgeEl.className = 'phase-badge ' + (
        dragonAI.fireIntensity > 0.3 ? 'fire' : (hp.y < 0 ? 'water' : 'sky')
      );
    }
    if (telemetryEl) {
      const altStr = hp.y < 0 ? `Depth ${Math.abs(hp.y).toFixed(1)} m` : `Alt +${hp.y.toFixed(1)} m`;
      const wingPct = Math.round(dragonRig.wingDeploy * 100);
      telemetryEl.innerHTML = [
        `<span><b>Realm:</b> ${hp.y < 0 ? 'Underwater Fish-Dragon' : 'Sky Fire-Dragon'}</span>`,
        `<span><b>${altStr}</b> · ${dragonAI.speed.toFixed(1)} m/s</span>`,
        `<span><b>Wings:</b> ${wingPct}% (${(wingPct * 0.24).toFixed(1)} m)</span>`,
        `<span><b>Hair Strands:</b> ${dragonRig.showHair ? dragonRig.hairStrandCount.toLocaleString() : 'OFF'}</span>`,
        `<span><b>Vehicles Torched:</b> ${world.vehiclesTorchedTotal} · Fires: ${world.activeFirePatches}</span>`
      ].join('');
    }
  }

  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error(err);
  const el = document.getElementById('hud-status');
  if (el) el.textContent = `Init error: ${err.message}`;
});
