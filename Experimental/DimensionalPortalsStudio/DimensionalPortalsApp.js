import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { buildFiveDimensionalWorlds } from './PortalWorlds.js?v=20261210c';
import { buildBTTHSpatialRiftPortal } from './PortalArchitectures.js?v=20261210c';

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}

/**
 * High-Detail AAA Tactical Exploration Vehicle (with suspension body-lean, headlights & wheel spin!)
 */
function buildExplorerVehicle() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const armorMat = new THREE.MeshStandardMaterial({ color: 0x303b46, roughness: 0.34, metalness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x1d232a, roughness: 0.52, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0e1c28, roughness: 0.12, metalness: 0.92 });
  const cyanMat  = new THREE.MeshStandardMaterial({ color: 0x62f4ff, emissive: 0x26d8ff, emissiveIntensity: 1.8 });
  const tireMat  = new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.92 });
  const rimMat   = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, roughness: 0.28, metalness: 0.85 });

  const tub = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.54, 4.45), armorMat);
  tub.position.set(0, 0.80, 0);
  tub.castShadow = true;
  bodyPivot.add(tub);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 1.65), armorMat);
  hood.position.set(0, 1.15, 1.32);
  hood.rotation.x = 0.09;
  bodyPivot.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 1.95), armorMat);
  cab.position.set(0, 1.44, -0.15);
  cab.castShadow = true;
  bodyPivot.add(cab);

  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, 0.08), glassMat);
  wind.position.set(0, 1.46, 0.88);
  wind.rotation.x = -0.44;
  bodyPivot.add(wind);

  // Subtle sci-fi lightbar & twin headlights casting real forward light into dark worlds!
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.14), cyanMat);
  lightBar.position.set(0, 1.82, 0.42);
  bodyPivot.add(lightBar);

  const headLight = new THREE.SpotLight(0xdff6ff, 5.5, 48, Math.PI * 0.28, 0.55);
  headLight.position.set(0, 1.15, 2.25);
  headLight.target.position.set(0, 0.4, 24);
  bodyPivot.add(headLight);
  bodyPivot.add(headLight.target);

  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0xeefcff }));
    hl.position.set(sx, 0.96, 2.24);
    bodyPivot.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2f28 }));
    tl.position.set(sx, 0.98, -2.24);
    bodyPivot.add(tl);
  }

  const wheels = [];
  const frontPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.40, 16);
  tireGeo.rotateZ(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 10);
  rimGeo.rotateZ(Math.PI * 0.5);

  for (const [wx, wz, isFront] of [[-1.08, 1.45, true], [1.08, 1.45, true], [-1.08, -1.45, false], [1.08, -1.45, false]]) {
    const piv = new THREE.Group();
    piv.position.set(wx, 0.48, wz);
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wg.add(tire);
    wg.add(new THREE.Mesh(rimGeo, rimMat));
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.08), accentMat));
    piv.add(wg);
    root.add(piv);
    wheels.push(wg);
    if (isFront) frontPivots.push(piv);
  }

  return { root, bodyPivot, wheels, frontPivots };
}

/**
 * Pure simulation core (exported so headless Node ESM verification tests every single portal & world!)
 */
export class DimensionalPortalSimulation {
  constructor(rtWidth = 512, rtHeight = 512) {
    this.rtWidth = rtWidth;
    this.rtHeight = rtHeight;
    this.worlds = buildFiveDimensionalWorlds(rtWidth, rtHeight);
    this.vehicle = buildExplorerVehicle();

    this.activeWorldId = 0;
    this.worlds[0].scene.add(this.vehicle.root);

    this.carPos = new THREE.Vector3(0, 0, -4);
    this.carYaw = 0;
    this.carSpeed = 0;
    this.transitCooldown = 0;
    this.warpFlash = 0;
    this.warpColorHex = 0x4ae8ff;

    // Surface transparency mode: 'mix' (semi-transparent + opaque per portal) | 'semi' | 'opaque'
    this.opacityMode = 'mix';
    this.summonedRift = null;
    this.riftsTornCount = 0;

    this.worldsVisited = new Set([0]);
    this.portalTransits = 0;
    this.lastArrivalText = '';

    this.vehicle.root.position.copy(this.carPos);
    this.applyOpacityMode();
  }

  get activeWorld() {
    return this.worlds[this.activeWorldId];
  }

  applyOpacityMode() {
    const setPortalOpacity = (p) => {
      if (!p || !p.built || !p.built.surfaceMat || !p.built.surfaceMat.uniforms.uOpacity) return;
      const val = this.opacityMode === 'semi'
        ? 0.46
        : (this.opacityMode === 'opaque' ? 1.0 : (p.built.defaultOpacity ?? 0.96));
      p.built.surfaceMat.uniforms.uOpacity.value = val;
    };
    for (const w of this.worlds) {
      for (const p of w.portals) setPortalOpacity(p);
    }
    if (this.summonedRift) setPortalOpacity(this.summonedRift);
  }

  cycleOpacityMode() {
    const order = ['mix', 'semi', 'opaque'];
    this.opacityMode = order[(order.indexOf(this.opacityMode) + 1) % order.length];
    this.applyOpacityMode();
    return this.opacityMode;
  }

  /**
   * Battle Through the Heavens (Dou Zun) Ability:
   * Rip open a live jagged Dimensional Spatial Tear directly ahead of the vehicle in ANY world!
   */
  tearBTTHRiftAhead() {
    // Clean up previous summoned rift if one exists
    if (this.summonedRift) {
      const oldW = this.worlds[this.summonedRift.ownerWorldId];
      if (oldW) {
        oldW.scene.remove(this.summonedRift.built.root);
        oldW.portals = oldW.portals.filter((p) => p !== this.summonedRift);
      }
      if (this.summonedRift.renderTarget) this.summonedRift.renderTarget.dispose();
      this.summonedRift = null;
    }

    const N = this.worlds.length;
    // Jump 2 worlds ahead (or to BTTH Void Realm if not already there) for dramatic contrast!
    const destId = this.activeWorldId === 5 ? 0 : (this.activeWorldId === 4 ? 5 : (this.activeWorldId + 2) % N);
    const fx = Math.sin(this.carYaw), fz = Math.cos(this.carYaw);
    const pos = new THREE.Vector3(
      THREE.MathUtils.clamp(this.carPos.x + fx * 15.5, -42, 42),
      0,
      THREE.MathUtils.clamp(this.carPos.z + fz * 15.5, -40, 40)
    );

    const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    const rt = new THREE.WebGLRenderTarget(this.rtWidth, this.rtHeight, rtOpts);
    const built = buildBTTHSpatialRiftPortal(rt, 0xb262ff, 0.92);
    built.root.position.copy(pos);
    // Face directly toward the player's vehicle!
    built.root.rotation.y = this.carYaw + Math.PI;
    this.activeWorld.scene.add(built.root);

    const riftPortal = {
      id: `btth_rift_${++this.riftsTornCount}`,
      label: 'Torn BTTH Spatial Rift',
      ownerWorldId: this.activeWorldId,
      destWorldId: destId,
      destSpawnPos: new THREE.Vector3(0, 0, -14),
      destSpawnYaw: 0,
      pos,
      normal: new THREE.Vector3(fx, 0, fz).normalize(),
      facingYaw: this.carYaw + Math.PI,
      renderTarget: rt,
      built,
      openTarget: 1.0,
      openProgress: 0.02, // Starts as a glowing hairline crack and violently rips open!
      isHero: false,
      isSummonedRift: true
    };

    this.activeWorld.portals.push(riftPortal);
    this.summonedRift = riftPortal;
    this.applyOpacityMode();
    this.warpFlash = 0.42;
    this.warpColorHex = 0xb262ff;
    this.lastArrivalText = `SPATIAL TEAR RIPPED OPEN -> ${this.worlds[destId].name.toUpperCase()}! DRIVE THROUGH!`;
    return riftPortal;
  }

  jumpToWorld(worldIdx) {
    const N = this.worlds.length;
    const idx = ((worldIdx % N) + N) % N;
    this.worlds[this.activeWorldId].scene.remove(this.vehicle.root);
    this.activeWorldId = idx;
    this.worlds[idx].scene.add(this.vehicle.root);
    this.worldsVisited.add(idx);
    this.carPos.set(0, 0, 2); // Positioned directly facing the world's Hero Portal!
    this.carYaw = 0;
    this.carSpeed = 0;
    this.vehicle.root.position.copy(this.carPos);
    this.vehicle.root.rotation.set(0, 0, 0);
    this.warpFlash = 0.85;
    this.warpColorHex = this.worlds[idx].accentHex;
    this.lastArrivalText = `WORLD ${idx + 1}/${N}: ${this.worlds[idx].name.toUpperCase()} — ${this.worlds[idx].portalName}`;
  }

  toggleHeroPortalMechanism() {
    const hero = this.activeWorld.portals[0];
    if (!hero) return 1;
    hero.openTarget = hero.openTarget > 0.5 ? 0.0 : 1.0;
    return hero.openTarget;
  }

  update(time, dt, input = {}) {
    const throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const turbo = !!input.turbo;

    if (this.transitCooldown > 0) this.transitCooldown -= dt;
    this.warpFlash = Math.max(0, this.warpFlash - dt * 2.1);

    // 1. Update Vehicle Driving Physics
    const maxSpd = turbo ? 34.0 : 22.0;
    const accel = throttle !== 0 ? throttle * (turbo ? 32.0 : 22.0) : -this.carSpeed * 3.2;
    this.carSpeed = THREE.MathUtils.clamp(this.carSpeed + accel * dt, -14.0, maxSpd);
    const turnDir = this.carSpeed >= -0.2 ? 1 : -1;
    this.carYaw += steer * 2.0 * turnDir * Math.min(1, Math.abs(this.carSpeed) / 5.0 + 0.25) * dt;

    const prevX = this.carPos.x;
    const prevZ = this.carPos.z;
    this.carPos.x = THREE.MathUtils.clamp(this.carPos.x + Math.sin(this.carYaw) * this.carSpeed * dt, -52, 52);
    this.carPos.z = THREE.MathUtils.clamp(this.carPos.z + Math.cos(this.carYaw) * this.carSpeed * dt, -48, 48);
    this.carPos.y = 0;

    this.vehicle.root.position.copy(this.carPos);
    this.vehicle.root.rotation.set(0, this.carYaw, 0);
    this.vehicle.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.vehicle.bodyPivot.rotation.z, -steer * 0.08 * Math.min(1, Math.abs(this.carSpeed) / 15), Math.min(1, dt * 8));
    this.vehicle.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.vehicle.bodyPivot.rotation.x, -throttle * 0.045, Math.min(1, dt * 8));
    for (const w of this.vehicle.wheels) w.rotation.x += this.carSpeed * 1.9 * dt;
    for (const fp of this.vehicle.frontPivots) fp.rotation.y = THREE.MathUtils.lerp(fp.rotation.y, steer * 0.44, Math.min(1, dt * 10));

    // 2. Animate ALL portals & floating atmospheric elements across all worlds!
    for (const w of this.worlds) {
      if (w.particles) w.particles.rotation.y = time * 0.04;
      for (const pr of w.props) {
        pr.mesh.position.y = pr.baseY + Math.sin(time * 2.2 + pr.phase) * 0.45;
        pr.mesh.rotation.y = time * 0.65;
      }
      for (const p of w.portals) {
        const rate = p.isSummonedRift ? 1.45 : 0.72;
        if (p.openTarget > p.openProgress) p.openProgress = Math.min(p.openTarget, p.openProgress + rate * dt);
        else if (p.openTarget < p.openProgress) p.openProgress = Math.max(p.openTarget, p.openProgress - rate * dt);
        p.built.update(time, p.openProgress);
      }
    }

    // 3. SEAMLESS INTERDIMENSIONAL PORTAL & BTTH RIFT TRANSIT CHECK!
    if (this.transitCooldown <= 0) {
      for (const p of this.activeWorld.portals) {
        if (p.openProgress < 0.55) continue;
        let hit = false;
        if (p.isSummonedRift && p.normal) {
          // Oriented 2D plane crossing for arbitrarily angled BTTH Spatial Tears!
          const nx = p.normal.x, nz = p.normal.z;
          const tx = -nz, tz = nx;
          const dx0 = prevX - p.pos.x, dz0 = prevZ - p.pos.z;
          const dx1 = this.carPos.x - p.pos.x, dz1 = this.carPos.z - p.pos.z;
          const dNorm0 = dx0 * nx + dz0 * nz;
          const dNorm1 = dx1 * nx + dz1 * nz;
          const dLat = Math.abs(dx1 * tx + dz1 * tz);
          if (dLat < p.built.apertureRadius && ((dNorm0 <= 0 && dNorm1 >= 0) || (dNorm0 >= 0 && dNorm1 <= 0) || Math.abs(dNorm1) < 1.35)) {
            hit = true;
          }
        } else {
          const withinApertureX = Math.abs(this.carPos.x - p.pos.x) < p.built.apertureRadius;
          const crossedPlane =
            (prevZ < p.pos.z && this.carPos.z >= p.pos.z) ||
            (prevZ > p.pos.z && this.carPos.z <= p.pos.z) ||
            Math.abs(this.carPos.z - p.pos.z) < 1.35;
          if (withinApertureX && crossedPlane) hit = true;
        }

        if (hit) {
          const destId = p.destWorldId;
          this.worlds[this.activeWorldId].scene.remove(this.vehicle.root);
          this.activeWorldId = destId;
          this.worlds[destId].scene.add(this.vehicle.root);
          this.worldsVisited.add(destId);
          this.portalTransits++;

          // Preserve driving momentum seamlessly out of the linked portal in the destination world!
          this.carPos.copy(p.destSpawnPos);
          this.carYaw = p.destSpawnYaw;
          if (Math.abs(this.carSpeed) < 12.0) this.carSpeed = 14.0;
          this.vehicle.root.position.copy(this.carPos);
          this.vehicle.root.rotation.set(0, this.carYaw, 0);

          this.transitCooldown = 0.75;
          this.warpFlash = 1.0;
          this.warpColorHex = this.worlds[destId].accentHex;
          this.lastArrivalText = `PORTAL TRANSIT -> ${this.worlds[destId].name.toUpperCase()} (${this.worlds[destId].portalName})`;
          break;
        }
      }
    }
  }
}

export async function startDimensionalPortalsStudio(loader = window.__portalLoader) {
  const step = (pct, msg) => { if (loader && loader.setStep) loader.setStep(pct, msg); };
  const fail = (title, err) => {
    const detail = (err && (err.stack || err.message)) ? (err.stack || err.message) : String(err);
    if (loader && loader.showError) loader.showError(title, detail);
    console.error(title, err);
  };

  try {
    step(22, 'Step 2/4: Initializing AAA PBR WebGL2 Renderer...');
    await nextFrame();

    const container = document.getElementById('viewport');
    container.innerHTML = '';
    const warpFlashEl = document.getElementById('warp-flash');
    const worldBadge = document.getElementById('world-badge');
    const controlsHint = document.getElementById('controls-hint');
    const telemetryEl = document.getElementById('hud-telemetry');
    const arrivalBanner = document.getElementById('arrival-banner');

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    step(52, 'Step 3/4: Building 5 AAA Reference Portals + BTTH Spatial Rift across 6 Worlds...');
    await nextFrame();

    const sim = new DimensionalPortalSimulation(640, 640);

    step(84, 'Step 4/4: Initializing Live Multi-World Render-To-Texture Portal Cameras...');
    await nextFrame();

    const mainCam = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 900);
    const portalCam = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 900);

    let camMode = 'chase'; // 'chase' | 'portal_showcase' | 'cockpit'
    let paused = false;
    let simTime = 0;

    const camPos = new THREE.Vector3(0, 5.2, -16);
    const camTarget = new THREE.Vector3(0, 4.5, 24);
    const desiredPos = new THREE.Vector3();
    const desiredTgt = new THREE.Vector3();

    const keys = { fwd: false, back: false, left: false, right: false, turbo: false };

    const btnMech = document.getElementById('btn-mech');
    const btnOpacity = document.getElementById('btn-opacity');
    const btnTearRift = document.getElementById('btn-tear-rift');
    const btnCam = document.getElementById('btn-cam');
    const btnPause = document.getElementById('btn-pause');
    const worldBtns = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`btn-w${i}`));

    function updateUI() {
      const w = sim.activeWorld;
      const hero = w.portals[0];
      const N = sim.worlds.length;
      if (worldBadge) worldBadge.textContent = `WORLD ${w.id + 1}/${N}: ${w.name.toUpperCase()}`;
      if (btnMech) {
        btnMech.textContent = hero.openTarget > 0.5
          ? 'Close / Seal Portal Mechanism [E]'
          : 'Activate / Open Portal Mechanism [E]';
        btnMech.classList.toggle('active', hero.openTarget > 0.5);
      }
      if (btnOpacity) {
        const labels = {
          mix: 'Surface: Mix (Semi-Trans & Opaque) [T]',
          semi: 'Surface: All Semi-Transparent Veil [T]',
          opaque: 'Surface: All Solid Opaque [T]'
        };
        btnOpacity.textContent = labels[sim.opacityMode] || labels.mix;
        btnOpacity.classList.toggle('active', sim.opacityMode !== 'opaque');
      }
      if (btnCam) {
        const names = { chase: 'Cam: Chase Drive [C]', portal_showcase: 'Cam: Portal Close-Up [C]', cockpit: 'Cam: Driver Cockpit [C]' };
        btnCam.textContent = names[camMode];
      }
      if (controlsHint) {
        const opLabel = sim.opacityMode === 'semi'
          ? 'Semi-Transparent (46%)'
          : (sim.opacityMode === 'opaque' ? 'Solid Opaque (100%)' : (hero.built.opacityLabel || 'Standard'));
        controlsHint.textContent = `PORTAL: ${w.portalName} [${opLabel}] -> ${sim.worlds[hero.destWorldId].name.toUpperCase()} · [W] Drive Through · [R] Tear BTTH Spatial Rift Ahead · [T] Semi-Transparent / Opaque · [E] Open/Seal · [1-6] Worlds`;
      }
      worldBtns.forEach((b, idx) => { if (b) b.classList.toggle('active', idx === sim.activeWorldId); });
    }

    function cycleCam() {
      const order = ['chase', 'portal_showcase', 'cockpit'];
      camMode = order[(order.indexOf(camMode) + 1) % order.length];
      updateUI();
    }

    worldBtns.forEach((b, idx) => {
      if (b) b.onclick = () => {
        sim.jumpToWorld(idx);
        camPos.set(0, 5.2, -10);
        updateUI();
      };
    });
    if (btnMech) btnMech.onclick = () => { sim.toggleHeroPortalMechanism(); updateUI(); };
    if (btnOpacity) btnOpacity.onclick = () => { sim.cycleOpacityMode(); updateUI(); };
    if (btnTearRift) btnTearRift.onclick = () => { sim.tearBTTHRiftAhead(); updateUI(); };
    if (btnCam) btnCam.onclick = cycleCam;
    if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = true;
      if (e.code === 'KeyE' && !e.repeat) { sim.toggleHeroPortalMechanism(); updateUI(); }
      if (e.code === 'KeyT' && !e.repeat) { sim.cycleOpacityMode(); updateUI(); }
      if (e.code === 'KeyR' && !e.repeat) { sim.tearBTTHRiftAhead(); updateUI(); }
      if (e.code === 'KeyC' && !e.repeat) cycleCam();
      if (!e.repeat && e.code.startsWith('Digit')) {
        const n = parseInt(e.code.slice(5), 10);
        if (n >= 1 && n <= sim.worlds.length) { sim.jumpToWorld(n - 1); camPos.set(0, 5.2, -10); updateUI(); }
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = false;
    });

    window.addEventListener('resize', () => {
      const asp = window.innerWidth / window.innerHeight;
      mainCam.aspect = asp; mainCam.updateProjectionMatrix();
      portalCam.aspect = asp; portalCam.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    updateUI();

    let lastNow = performance.now();
    let lastWorldId = sim.activeWorldId;
    let firstFrameDone = false;

    function animate(now) {
      requestAnimationFrame(animate);
      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;

        if (!paused) {
          simTime += dt;
          sim.update(simTime, dt, keys);
        }

        if (sim.activeWorldId !== lastWorldId) {
          lastWorldId = sim.activeWorldId;
          // Snap chase cam immediately behind car on portal transit so transition feels instant & seamless!
          const fx = Math.sin(sim.carYaw), fz = Math.cos(sim.carYaw);
          camPos.set(sim.carPos.x - fx * 11, sim.carPos.y + 4.4, sim.carPos.z - fz * 11);
          updateUI();
        }

        // Dynamic FOV Warp Punch on Portal Transit!
        mainCam.fov = 56 + sim.warpFlash * 24 + THREE.MathUtils.clamp(Math.abs(sim.carSpeed) * 0.25, 0, 10);
        mainCam.updateProjectionMatrix();

        const fx = Math.sin(sim.carYaw), fz = Math.cos(sim.carYaw);
        if (camMode === 'portal_showcase') {
          const hero = sim.activeWorld.portals[0];
          const orbAng = Math.sin(simTime * 0.45) * 0.58;
          desiredPos.set(Math.sin(orbAng) * 16.5, 5.8 + Math.cos(simTime * 0.6) * 0.9, hero.pos.z - Math.cos(orbAng) * 16.5);
          desiredTgt.set(0, hero.built.apertureCenterY * 0.92, hero.pos.z);
        } else if (camMode === 'cockpit') {
          desiredPos.set(sim.carPos.x + fx * 0.6, sim.carPos.y + 1.85, sim.carPos.z + fz * 0.6);
          desiredTgt.set(sim.carPos.x + fx * 26, sim.carPos.y + 2.5, sim.carPos.z + fz * 26);
        } else {
          desiredPos.set(sim.carPos.x - fx * 11.5, sim.carPos.y + 4.6, sim.carPos.z - fz * 11.5);
          desiredTgt.set(sim.carPos.x + fx * 14.0, sim.carPos.y + 2.8, sim.carPos.z + fz * 14.0);
        }
        camPos.lerp(desiredPos, Math.min(1, dt * 7.5));
        camTarget.lerp(desiredTgt, Math.min(1, dt * 9.0));
        mainCam.position.copy(camPos);
        mainCam.lookAt(camTarget);

        // --- PASS 1: REAL-TIME MULTI-WORLD PORTAL RENDER-TO-TEXTURE CAMERAS! ---
        // Renders LIVE 3D perspective views of the DESTINATION WORLDS into each portal's event horizon!
        portalCam.fov = mainCam.fov;
        portalCam.aspect = mainCam.aspect;
        portalCam.updateProjectionMatrix();
        portalCam.quaternion.copy(mainCam.quaternion);

        for (const p of sim.activeWorld.portals) {
          if (p.openProgress <= 0.02) continue;
          // Exact relative parallax offset from this portal -> applied at destination world exit!
          const relX = mainCam.position.x - p.pos.x;
          const relY = mainCam.position.y - p.pos.y;
          const relZ = mainCam.position.z - p.pos.z;
          const destPortalZ = p.isSummonedRift ? -14 : (p.isHero ? -28 : 26);
          portalCam.position.set(relX, Math.max(1.2, relY), destPortalZ + relZ);

          // Temporarily hide the return portal in the destination scene so we see straight out into the new world!
          const destWorld = sim.worlds[p.destWorldId];
          const hiddenPortal = p.isSummonedRift ? null : destWorld.portals[p.isHero ? 1 : 0];
          if (hiddenPortal) hiddenPortal.built.root.visible = false;

          renderer.setRenderTarget(p.renderTarget);
          renderer.clear();
          renderer.render(destWorld.scene, portalCam);

          if (hiddenPortal) hiddenPortal.built.root.visible = true;
        }

        // --- PASS 2: RENDER ACTIVE WORLD TO SCREEN ---
        renderer.setRenderTarget(null);
        renderer.render(sim.activeWorld.scene, mainCam);

        if (!firstFrameDone) {
          firstFrameDone = true;
          if (loader && loader.done) loader.done('6 Live Multi-World Dimensional Portals + BTTH Spatial Rifts Active');
        }

        // Chromatic Warp Flash Overlay
        if (warpFlashEl) {
          const c = new THREE.Color(sim.warpColorHex);
          warpFlashEl.style.background = `radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},0.78) 60%, rgba(0,0,0,0) 100%)`;
          warpFlashEl.style.opacity = (sim.warpFlash * 0.85).toFixed(3);
        }
        if (arrivalBanner) {
          if (sim.warpFlash > 0.05 && sim.lastArrivalText) {
            arrivalBanner.style.display = 'block';
            arrivalBanner.textContent = sim.lastArrivalText;
          } else {
            arrivalBanner.style.display = 'none';
          }
        }
        if (telemetryEl) {
          const hero = sim.activeWorld.portals[0];
          const distToHero = Math.max(0, hero.pos.z - sim.carPos.z).toFixed(1);
          const curOpacityPct = Math.round((hero.built.surfaceMat?.uniforms?.uOpacity?.value ?? 1) * 100);
          telemetryEl.innerHTML = [
            `<span><b>SPEED:</b> ${Math.abs(sim.carSpeed).toFixed(1)} m/s</span>`,
            `<span><b>TO PORTAL:</b> ${distToHero} m</span>`,
            `<span><b>SURFACE:</b> ${curOpacityPct}% ${curOpacityPct < 75 ? 'Semi-Trans' : 'Opaque'}</span>`,
            `<span><b>DESTINATION:</b> ${sim.worlds[hero.destWorldId].name}</span>`,
            `<span><b>TRANSITS:</b> ${sim.portalTransits} (${sim.worldsVisited.size}/${sim.worlds.length} Worlds)</span>`
          ].join('');
        }
      } catch (err) {
        fail('PORTAL RENDER ERROR', err);
      }
    }

    requestAnimationFrame(animate);
  } catch (err) {
    fail('PORTAL STUDIO INIT ERROR', err);
  }
}
