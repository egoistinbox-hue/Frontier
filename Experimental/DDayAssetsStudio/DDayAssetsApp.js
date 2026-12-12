import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { ProceduralImpenetrableFortress } from './FortressFortifications.js';
import {
  AirDropTransportShip,
  AirdropVehicleRig,
  VehiclePoweredGunship,
  AISiegeTankSquad
} from './DDayVehiclesAndRigs.js';

const INSPECT_VIEWS = [
  { id: 'trenches', label: 'Inspect: Zig-Zag Trenches & Corner Compartments', pos: [-16, 17, 16], target: [-6, 1.8, -6] },
  { id: 'sandbag',  label: 'Inspect: Sandbag Siege Artillery Pit', pos: [-35, 11, 17], target: [-25, 1.8, 4.5] },
  { id: 'seawall',  label: 'Inspect: Coastal Mega-Seawall & Rail-Cannons', pos: [20, 20, 30], target: [52, 9, -6] },
  { id: 'fortress', label: 'Inspect: Bastion Wall, Gatehouse & Tank Breach', pos: [-4, 18, 12], target: [0, 4, -38] },
  { id: 'overview', label: 'Inspect: Full Fortress & Beach Overview', pos: [-58, 52, 88], target: [4, 5, -4] }
];

const POLYLINE_PRESETS = [
  {
    name: 'Imperial Zig-Zag',
    pts: [
      { x: -44, z: -4 }, { x: -27, z: -15 }, { x: -10, z: -2 },
      { x: 8, z: -16 }, { x: 24, z: -2 }, { x: 38, z: -12 }
    ],
    opts: {
      segmentTypes: ['trench_imperial', 'tunnel_bunker', 'trench_imperial', 'tunnel_bunker', 'trench_imperial'],
      compartmentTypes: ['corner_casemate', 'weapon_spur', 'command_alcove', 'weapon_spur']
    }
  },
  {
    name: 'Sharp V-Salient Wedge',
    pts: [
      { x: -38, z: -18 }, { x: -16, z: -14 }, { x: 0, z: 4 }, { x: 16, z: -14 }, { x: 38, z: -18 }
    ],
    opts: {
      segmentTypes: ['tunnel_bunker', 'trench_imperial', 'trench_imperial', 'tunnel_bunker'],
      compartmentTypes: ['command_alcove', 'weapon_spur', 'corner_casemate']
    }
  },
  {
    name: '90° Armored L-Flank',
    pts: [
      { x: -36, z: -20 }, { x: -8, z: -20 }, { x: -8, z: 6 }, { x: 24, z: 6 }
    ],
    opts: {
      segmentTypes: ['tunnel_bunker', 'trench_imperial', 'tunnel_bunker'],
      compartmentTypes: ['corner_casemate', 'weapon_spur']
    }
  },
  {
    name: 'S-Curve Bastion Line',
    pts: [
      { x: -42, z: 4 }, { x: -24, z: -14 }, { x: -4, z: -14 }, { x: 12, z: 2 }, { x: 34, z: 2 }
    ],
    opts: {
      segmentTypes: ['trench_imperial', 'tunnel_bunker', 'trench_imperial', 'trench_imperial'],
      compartmentTypes: ['corner_casemate', 'command_alcove', 'weapon_spur']
    }
  },
  {
    name: 'Hexagonal Beachhead Redoubt',
    pts: [
      { x: -24, z: -18 }, { x: -34, z: -2 }, { x: -14, z: 10 },
      { x: 14, z: 10 }, { x: 32, z: -4 }, { x: 20, z: -20 }
    ],
    opts: {
      segmentTypes: ['trench_imperial', 'trench_imperial', 'tunnel_bunker', 'trench_imperial', 'trench_imperial'],
      compartmentTypes: ['command_alcove', 'weapon_spur', 'weapon_spur', 'corner_casemate']
    }
  }
];

function init() {
  const container = document.getElementById('viewport');
  const statusEl = document.getElementById('hud-status');
  const telemetryEl = document.getElementById('hud-telemetry');
  const modeBadgeEl = document.getElementById('drop-badge');
  const controlsHintEl = document.getElementById('controls-hint');

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbd6de);
  scene.fog = new THREE.Fog(0xcbd6de, 180, 440);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.25, 680);
  camera.position.set(-16, 17, 16);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.49;

  // Crisp studio daylight for flat-shaded high-detail sculptural geometry
  const hemi = new THREE.HemisphereLight(0xf2f7fb, 0x7b7568, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e5, 2.1);
  sun.position.set(-72, 102, 68);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sDim = 125;
  sun.shadow.camera.left = -sDim;
  sun.shadow.camera.right = sDim;
  sun.shadow.camera.top = sDim;
  sun.shadow.camera.bottom = -sDim;
  sun.shadow.camera.near = 15;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x9bc0d8, 0.72);
  fill.position.set(70, 35, -50);
  scene.add(fill);

  // Flat untextured matte beach + coastal ocean
  const beachMat = new THREE.MeshStandardMaterial({ color: 0xc2b69b, roughness: 0.94, metalness: 0.02, flatShading: true });
  const beach = new THREE.Mesh(new THREE.BoxGeometry(260, 2, 165), beachMat);
  beach.position.set(0, -1, -30);
  beach.receiveShadow = true;
  scene.add(beach);

  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4f7887, roughness: 0.55, metalness: 0.14, flatShading: true });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(420, 220, 20, 12), waterMat);
  ocean.rotation.x = -Math.PI * 0.5;
  ocean.position.set(0, -0.35, 145);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // Interactive Custom Polyline Drawing Overlay (guide line + vertex pins on y = 0.15)
  const drawOverlay = new THREE.Group();
  drawOverlay.visible = false;
  scene.add(drawOverlay);

  let currentSeed = 1944;
  const fortress = new ProceduralImpenetrableFortress(scene, currentSeed);
  const dropShip = new AirDropTransportShip(scene);
  const airdropRig = new AirdropVehicleRig(scene, dropShip);
  const gunship = new VehiclePoweredGunship(scene);
  const tankSquad = new AISiegeTankSquad(scene, fortress);

  // Active mode: 'inspect' | 'draw_line' | 'dropship' | 'airdrop' | 'gunship'
  // Default to 'inspect' close-up on the new Zig-Zag slope-matched fortifications + corner compartments (1 click to Draw Line or Drive Ships!)
  let controlMode = 'inspect';
  let inspectIdx = 0;
  let presetIdx = 0;
  let paused = false;
  let simTime = 0;
  let drawnPoints = [];

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let pointerDownPos = { x: 0, y: 0 };

  const keys = { fwd: false, back: false, left: false, right: false, up: false, down: false, fire: false };

  const btnDrawLine = document.getElementById('btn-draw-line');
  const btnPresetLine = document.getElementById('btn-preset-line');
  const btnClearLine = document.getElementById('btn-clear-line');
  const btnPilotPlane = document.getElementById('btn-pilot-plane');
  const btnDriveCar = document.getElementById('btn-drive-car');
  const btnDriveGunship = document.getElementById('btn-drive-gunship');
  const btnInspect = document.getElementById('btn-inspect');
  const btnSeed = document.getElementById('btn-seed');
  const btnRedrop = document.getElementById('btn-redrop');
  const btnChute = document.getElementById('btn-chute');
  const btnBreach = document.getElementById('btn-breach');
  const btnFire = document.getElementById('btn-fire');
  const btnPause = document.getElementById('btn-pause');

  function rebuildDrawOverlay() {
    while (drawOverlay.children.length) drawOverlay.remove(drawOverlay.children[0]);
    if (!drawnPoints.length) return;
    const pinMat = new THREE.MeshBasicMaterial({ color: 0x38e4ff });
    for (const p of drawnPoints) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.6, 8), pinMat);
      pin.position.set(p.x, 1.8, p.z);
      drawOverlay.add(pin);
    }
    if (drawnPoints.length >= 2) {
      const linePts = drawnPoints.map((p) => new THREE.Vector3(p.x, 3.3, p.z));
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x38e4ff }));
      drawOverlay.add(line);
    }
  }

  function applyPolylinePoints(pts, opts = {}) {
    if (pts.length >= 2) {
      fortress.setPolylineFortification(pts, opts);
      updateStatusText();
    }
  }

  function cyclePresetPolyline() {
    presetIdx = (presetIdx + 1) % POLYLINE_PRESETS.length;
    const pr = POLYLINE_PRESETS[presetIdx];
    drawnPoints = pr.pts.map((p) => ({ x: p.x, z: p.z }));
    applyPolylinePoints(drawnPoints, pr.opts);
    rebuildDrawOverlay();
    if (btnPresetLine) btnPresetLine.textContent = `Line: ${pr.name} [L]`;
  }

  function setControlMode(mode, cycleInspect = false) {
    if (mode === 'inspect' && controlMode === 'inspect' && cycleInspect) {
      inspectIdx = (inspectIdx + 1) % INSPECT_VIEWS.length;
    }
    controlMode = mode;
    airdropRig.autoDemo = (mode !== 'airdrop');
    drawOverlay.visible = (mode === 'draw_line');

    if (btnDrawLine) btnDrawLine.classList.toggle('active', mode === 'draw_line');
    if (btnPilotPlane) btnPilotPlane.classList.toggle('active', mode === 'dropship');
    if (btnDriveCar) btnDriveCar.classList.toggle('active', mode === 'airdrop');
    if (btnDriveGunship) btnDriveGunship.classList.toggle('active', mode === 'gunship');
    if (btnInspect) {
      btnInspect.classList.toggle('active', mode === 'inspect');
      btnInspect.textContent = mode === 'inspect' ? `${INSPECT_VIEWS[inspectIdx].label} [C]` : 'Inspect Defenses [C]';
    }

    if (mode === 'inspect') {
      const v = INSPECT_VIEWS[inspectIdx];
      camera.position.set(...v.pos);
      controls.target.set(...v.target);
    } else if (mode === 'draw_line') {
      camera.position.set(0, 56, 36);
      controls.target.set(0, 0, -6);
      if (drawnPoints.length === 0) {
        drawnPoints = fortress.activePolyline.map((p) => ({ x: p.x, z: p.z }));
      }
      rebuildDrawOverlay();
    }

    if (controlsHintEl) {
      if (mode === 'draw_line') {
        controlsHintEl.textContent = 'DRAW CUSTOM FORTIFICATION LINE: Left-Click beach to place polyline vertices (auto-builds corner compartments at every bend!) · [X] Clear · [Z] Undo · [L] Preset Shapes!';
      } else if (mode === 'dropship') {
        controlsHintEl.textContent = 'PILOTING SKY-DROP SHIP: W/S Airspeed · A/D Bank & Turn · Q/E Climb/Descend · [O] Cargo Ramp · [R] Drop Vehicle From Plane!';
      } else if (mode === 'airdrop') {
        controlsHintEl.textContent = 'DRIVING AIRDROP VEHICLE: [R] Drop From Plane · W Accelerate (Nose-Dive) · [P] Deploy Parachute + Unlock Guide Rockets · WASD Glide/Drive!';
      } else if (mode === 'gunship') {
        controlsHintEl.textContent = 'DRIVING VEHICLE-POWERED GUNSHIP: W/S Rev Vehicle Engine (Spins PTO Rollers & Props) · A/D Steer Rudders · [F]/Space Fire Cannons!';
      } else {
        controlsHintEl.textContent = 'FREE INSPECT: Drag to Orbit · Scroll to Zoom · [T] Draw ANY Custom Trench Line · [L] Cycle Polyline Shapes · [1]/[2]/[3] Drive Ships!';
      }
    }
  }

  function rerollSeed() {
    currentSeed = (currentSeed * 1664525 + 1013904223) % 99999;
    fortress.generate(currentSeed);
    drawnPoints = fortress.activePolyline.map((p) => ({ x: p.x, z: p.z }));
    rebuildDrawOverlay();
    tankSquad.resetCharge();
    updateStatusText();
  }

  function updateStatusText() {
    const c = fortress.propCounts;
    const compStr = (fortress.lastPolylineSummary?.compartments || []).map((k) => `${k.kind}(${k.turnDeg}°)`).join(', ');
    if (statusEl) {
      statusEl.textContent = `Seed #${currentSeed} (HIGH-DETAIL FLAT) · Polyline Spans(${c.trenchSpans}) Tunnels(${c.tunnelBunkers}) Angle Compartments(${c.angleCompartments || 0}): ${compStr || 'straight'}`;
    }
  }

  // Click-to-draw custom polyline vertices directly onto the ground!
  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (controlMode !== 'draw_line' || e.button !== 0) return;
    if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return; // was an orbit drag!
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      const clampedX = THREE.MathUtils.clamp(hit.x, -55, 40);
      const clampedZ = THREE.MathUtils.clamp(hit.z, -28, 34);
      drawnPoints.push({ x: clampedX, z: clampedZ });
      rebuildDrawOverlay();
      applyPolylinePoints(drawnPoints);
    }
  });

  if (btnDrawLine) btnDrawLine.onclick = () => {
    if (controlMode !== 'draw_line') {
      drawnPoints = [];
      rebuildDrawOverlay();
      setControlMode('draw_line');
    } else {
      setControlMode('inspect');
    }
  };
  if (btnPresetLine) btnPresetLine.onclick = cyclePresetPolyline;
  if (btnClearLine) btnClearLine.onclick = () => {
    drawnPoints = [];
    rebuildDrawOverlay();
    if (controlMode !== 'draw_line') setControlMode('draw_line');
  };
  if (btnPilotPlane) btnPilotPlane.onclick = () => setControlMode('dropship');
  if (btnDriveCar) btnDriveCar.onclick = () => setControlMode('airdrop');
  if (btnDriveGunship) btnDriveGunship.onclick = () => setControlMode('gunship');
  if (btnInspect) btnInspect.onclick = () => setControlMode('inspect', true);
  if (btnSeed) btnSeed.onclick = rerollSeed;
  if (btnRedrop) btnRedrop.onclick = () => { airdropRig.resetDrop(true); setControlMode('airdrop'); };
  if (btnChute) btnChute.onclick = () => airdropRig.deployParachute();
  if (btnBreach) btnBreach.onclick = () => { tankSquad.resetCharge(); inspectIdx = 3; setControlMode('inspect'); };
  if (btnFire) btnFire.onclick = () => gunship.fireCannons();
  if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'KeyQ' || e.code === 'ShiftLeft') keys.up = true;
    if (e.code === 'KeyE' || e.code === 'ControlLeft') keys.down = true;
    if (e.code === 'KeyF' || e.code === 'Space') {
      if (e.code === 'Space') e.preventDefault();
      keys.fire = true;
      gunship.fireCannons();
    }
    if (e.code === 'KeyT') { drawnPoints = []; rebuildDrawOverlay(); setControlMode('draw_line'); }
    if (e.code === 'KeyL') cyclePresetPolyline();
    if (e.code === 'KeyX' && controlMode === 'draw_line') { drawnPoints = []; rebuildDrawOverlay(); }
    if (e.code === 'KeyZ' && controlMode === 'draw_line' && drawnPoints.length > 0) {
      drawnPoints.pop();
      rebuildDrawOverlay();
      if (drawnPoints.length >= 2) applyPolylinePoints(drawnPoints);
    }
    if (e.code === 'Digit1') setControlMode('dropship');
    if (e.code === 'Digit2') setControlMode('airdrop');
    if (e.code === 'Digit3') setControlMode('gunship');
    if (e.code === 'KeyC') setControlMode('inspect', true);
    if (e.code === 'KeyG') rerollSeed();
    if (e.code === 'KeyO') dropShip.toggleRamp();
    if (e.code === 'KeyR') { airdropRig.resetDrop(true); setControlMode('airdrop'); }
    if (e.code === 'KeyP') airdropRig.deployParachute();
    if (e.code === 'KeyB') { tankSquad.resetCharge(); inspectIdx = 3; setControlMode('inspect'); }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'KeyQ' || e.code === 'ShiftLeft') keys.up = false;
    if (e.code === 'KeyE' || e.code === 'ControlLeft') keys.down = false;
    if (e.code === 'KeyF' || e.code === 'Space') keys.fire = false;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  setControlMode('inspect');
  updateStatusText();

  let lastNow = performance.now();
  const desiredPos = new THREE.Vector3();
  const desiredTgt = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!paused) {
      simTime += dt;
      fortress.update(simTime, dt);
      dropShip.update(simTime, dt, { ...keys, active: controlMode === 'dropship' });
      airdropRig.update(simTime, dt, { ...keys, active: controlMode === 'airdrop' });
      gunship.update(simTime, dt, { ...keys, active: controlMode === 'gunship' });
      tankSquad.update(simTime, dt);
    }

    if (controlMode === 'dropship') {
      const fx = Math.sin(dropShip.yaw), fz = Math.cos(dropShip.yaw);
      desiredPos.set(dropShip.pos.x - fx * 38, dropShip.pos.y + 14, dropShip.pos.z - fz * 38);
      desiredTgt.set(dropShip.pos.x + fx * 10, dropShip.pos.y, dropShip.pos.z + fz * 10);
      camera.position.lerp(desiredPos, Math.min(1, dt * 4.2));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 5.5));
    } else if (controlMode === 'airdrop') {
      const fx = Math.sin(airdropRig.yaw), fz = Math.cos(airdropRig.yaw);
      const back = airdropRig.pos.y > 1.5 ? 20 : 14;
      const up = airdropRig.pos.y > 1.5 ? 9 : 6.5;
      desiredPos.set(airdropRig.pos.x - fx * back, Math.max(3.5, airdropRig.pos.y + up), airdropRig.pos.z - fz * back);
      desiredTgt.set(airdropRig.pos.x + fx * 4, airdropRig.pos.y + 2.2, airdropRig.pos.z + fz * 4);
      camera.position.lerp(desiredPos, Math.min(1, dt * 5.0));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 6.5));
    } else if (controlMode === 'gunship') {
      const fx = Math.sin(gunship.yaw), fz = Math.cos(gunship.yaw);
      desiredPos.set(gunship.pos.x - fx * 22, gunship.pos.y + 10.5, gunship.pos.z - fz * 22);
      desiredTgt.set(gunship.pos.x + fx * 10, gunship.pos.y + 2.2, gunship.pos.z + fz * 10);
      camera.position.lerp(desiredPos, Math.min(1, dt * 4.5));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 6.0));
    }

    controls.update();
    renderer.render(scene, camera);

    if (modeBadgeEl) {
      const labels = {
        draw_line: `DRAWING CUSTOM POLYLINE (${drawnPoints.length} PTS)`,
        dropship:  `PILOTING SKY-DROP SHIP (${dropShip.speed.toFixed(0)} m/s)`,
        airdrop:   `AIRDROP VEHICLE: ${airdropRig.state.replace(/_/g, ' ')}`,
        gunship:   `DRIVING GUNSHIP (${gunship.speed.toFixed(1)} m/s)`,
        inspect:   INSPECT_VIEWS[inspectIdx].label.toUpperCase()
      };
      modeBadgeEl.textContent = labels[controlMode];
    }
    if (telemetryEl) {
      const breachedCnt = fortress.breachableBays.filter(b => b.breached).length;
      const compCnt = fortress.lastPolylineSummary?.compartments?.length || 0;
      telemetryEl.innerHTML = [
        `<span><b>Polyline:</b> ${fortress.activePolyline.length} pts · ${compCnt} Angle Compartments</span>`,
        `<span><b>Plane Alt:</b> ${dropShip.pos.y.toFixed(0)} m</span>`,
        `<span><b>Drop Vehicle:</b> Alt ${airdropRig.pos.y.toFixed(1)} m · Rockets ${airdropRig.thrustersActive ? 'ACTIVE' : 'LOCKED'}</span>`,
        `<span><b>Boot Repacks:</b> ${airdropRig.bootPacksCompleted}</span>`,
        `<span><b>Wall Breaches:</b> ${breachedCnt}/${fortress.breachableBays.length}</span>`
      ].join('');
    }
  }

  requestAnimationFrame(animate);
}

init();
