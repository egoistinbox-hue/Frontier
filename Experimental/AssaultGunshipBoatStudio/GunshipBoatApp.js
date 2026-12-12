import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OceanBeachWorld } from './OceanBeachWorld.js';
import { StealthGunshipSystem } from './StealthGunshipBoat.js';

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}

export async function startGunshipBoatStudio(loader = window.__boatLoader) {
  const step = (pct, msg) => { if (loader && loader.setStep) loader.setStep(pct, msg); };
  const fail = (title, err) => {
    const detail = (err && (err.stack || err.message)) ? (err.stack || err.message) : String(err);
    if (loader && loader.showError) loader.showError(title, detail);
    console.error(title, err);
  };

  try {
    step(25, 'Step 2/4: Initializing WebGL renderer & maritime lighting...');
    await nextFrame();

    const container = document.getElementById('viewport');
    container.innerHTML = '';
    const stateBadge = document.getElementById('state-badge');
    const controlsHint = document.getElementById('controls-hint');
    const telemetryEl = document.getElementById('hud-telemetry');
    const beachBanner = document.getElementById('beach-banner');

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.10;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xaed0ec, 240, 1200);

    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.25, 2400);

    const hemi = new THREE.HemisphereLight(0xf2f8ff, 0x1d405c, 1.25);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5de, 2.5);
    sun.position.set(160, 260, 190);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sDim = 90;
    sun.shadow.camera.left = -sDim;
    sun.shadow.camera.right = sDim;
    sun.shadow.camera.top = sDim;
    sun.shadow.camera.bottom = -sDim;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 900;
    scene.add(sun);

    step(55, 'Step 3/4: Building sunlit Gerstner ocean, coastal assault beachhead & stealth gunship...');
    await nextFrame();

    const world = new OceanBeachWorld(scene);
    const system = new StealthGunshipSystem(scene, world);

    step(85, 'Step 4/4: Engaging car-engine roller PTO dock & clamshell bow hydraulics...');
    await nextFrame();

    // Camera modes: 'dynamic_chase' | 'bow_mech' | 'engine_pto' | 'driver_cockpit'
    let camMode = 'dynamic_chase';
    let paused = false;
    let simTime = 0;

    const camPos = new THREE.Vector3(-11, 8.6, -22);
    const camTarget = new THREE.Vector3(0, 1.6, -9);
    const desiredPos = new THREE.Vector3();
    const desiredTgt = new THREE.Vector3();
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    const keys = { fwd: false, back: false, left: false, right: false, turbo: false, fire: false };

    const btnBow = document.getElementById('btn-bow');
    const btnBeach = document.getElementById('btn-beach');
    const btnCam = document.getElementById('btn-cam');
    const btnFire = document.getElementById('btn-fire');
    const btnReset = document.getElementById('btn-reset');
    const btnPause = document.getElementById('btn-pause');

    function updateUI() {
      if (btnBow) {
        btnBow.textContent = system.bowOpenTarget > 0.5
          ? 'Close Pointy Clamshell Bow [B]'
          : 'Open Pointy Clamshell Bow & Ramp [B]';
        btnBow.classList.toggle('active', system.bowOpenTarget > 0.5);
      }
      if (btnCam) {
        const names = {
          dynamic_chase: 'Cam: Naval Dynamic Chase [C]',
          bow_mech: 'Cam: Pointy Bow Clamshell Mech [C]',
          engine_pto: 'Cam: Car-Engine Roller PTO [C]',
          driver_cockpit: 'Cam: Car Tunnel / Cockpit [C]'
        };
        btnCam.textContent = names[camMode];
      }
      if (controlsHint) {
        if (system.mode === 'SAILING_BY_CAR_ENGINE') {
          if (system.isBeached && system.bowOpenProgress >= 0.95) {
            controlsHint.textContent = 'POINTY BOW SPLIT OPEN & RAMP ON SAND! Hold [W] to DRIVE YOUR CAR STRAIGHT THROUGH THE TUNNEL & OUT THE SPLIT BOW ONTO THE BEACH!';
          } else if (system.isBeached) {
            controlsHint.textContent = 'BEACHED ON ASSAULT SHORE! Press [B] to SPLIT THE POINTY CLAMSHELL BOW & DEPLOY TELESCOPING RAMP · [C] Inspect Bow Mechanism!';
          } else {
            controlsHint.textContent = 'CAR ENGINE DRIVING STEALTH GUNSHIP: [W/S] Rev Car on Dyno Rollers · [A/D] Steer Waterjets · [Shift] Full Ahead · [Space] Fire Guns · Sail to Beach (or press [G])!';
          }
        } else if (system.mode === 'DRIVING_OUT_ON_DECK') {
          controlsHint.textContent = 'DRIVING THROUGH INTERNAL BRIDGE TUNNEL & SPLIT POINTY BOW: Hold [W] to Roll Down the Serrated Telescoping Ramp onto the Beach! ([S] to Re-Dock)';
        } else {
          controlsHint.textContent = 'ASSAULT BEACHHEAD FREE-DRIVE: [W/S/A/D] Drive on Sand · [Shift] Turbo · Reverse up the Open Ramp to Re-Board Ship or Press [R] for Ocean Run!';
        }
      }
    }

    function cycleCam() {
      const order = ['dynamic_chase', 'bow_mech', 'engine_pto', 'driver_cockpit'];
      camMode = order[(order.indexOf(camMode) + 1) % order.length];
      updateUI();
    }

    if (btnBow) btnBow.onclick = () => { system.toggleBowMechanism(); updateUI(); };
    if (btnBeach) btnBeach.onclick = () => { system.jumpToBeachLanding(); camMode = 'bow_mech'; updateUI(); };
    if (btnCam) btnCam.onclick = cycleCam;
    if (btnFire) btnFire.onclick = () => system.fireWeapons();
    if (btnReset) btnReset.onclick = () => { system.resetToOpenOcean(); camMode = 'dynamic_chase'; updateUI(); };
    if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = true;
      if (e.code === 'Space' || e.code === 'KeyF') {
        if (e.code === 'Space') e.preventDefault();
        keys.fire = true;
      }
      if ((e.code === 'KeyB' || e.code === 'KeyE') && !e.repeat) { system.toggleBowMechanism(); updateUI(); }
      if (e.code === 'KeyG' && !e.repeat) { system.jumpToBeachLanding(); camMode = 'bow_mech'; updateUI(); }
      if (e.code === 'KeyC' && !e.repeat) cycleCam();
      if (e.code === 'KeyR' && !e.repeat) { system.resetToOpenOcean(); camMode = 'dynamic_chase'; updateUI(); }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = false;
      if (e.code === 'Space' || e.code === 'KeyF') keys.fire = false;
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    updateUI();

    let lastNow = performance.now();
    let lastMode = system.mode;
    let lastBeached = system.isBeached;
    let firstFrameDone = false;

    function animate(now) {
      requestAnimationFrame(animate);
      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;

        if (!paused) {
          simTime += dt;
          system.update(simTime, dt, keys);
          const focusPos = system.mode === 'BEACH_FREE_DRIVE' ? system.carPos : system.shipPos;
          world.update(simTime, dt, focusPos, system.shipPos, system.shipYaw, system.shipSpeed);
        }

        if (system.mode !== lastMode || system.isBeached !== lastBeached) {
          lastMode = system.mode;
          lastBeached = system.isBeached;
          updateUI();
        }

        // Camera Framing
        const sfx = Math.sin(system.shipYaw), sfz = Math.cos(system.shipYaw);
        const srx = sfz, srz = -sfx;
        const cfx = Math.sin(system.carYaw), cfz = Math.cos(system.carYaw);

        if (camMode === 'bow_mech') {
          // Close-up inspecting the compact razor-sharp pointy bow splitting 96 deg wide open!
          desiredPos.set(
            system.shipPos.x + sfx * 12.2 + srx * 6.4,
            system.shipPos.y + 4.4,
            system.shipPos.z + sfz * 12.2 + srz * 6.4
          );
          desiredTgt.set(
            system.shipPos.x + sfx * 3.8,
            system.shipPos.y + 1.4,
            system.shipPos.z + sfz * 3.8
          );
        } else if (camMode === 'engine_pto') {
          // Close-up over the compact aft well deck showing car tires spinning steel rollers -> gearbox -> twin bronze shafts!
          desiredPos.set(
            system.shipPos.x - sfx * 7.8 + srx * 4.5,
            system.shipPos.y + 4.2,
            system.shipPos.z - sfz * 7.8 + srz * 4.5
          );
          desiredTgt.set(
            system.shipPos.x - sfx * 2.6,
            system.shipPos.y + 1.3,
            system.shipPos.z - sfz * 2.6
          );
        } else if (camMode === 'driver_cockpit') {
          desiredPos.set(
            system.carPos.x + cfx * 0.4,
            system.carPos.y + 2.05,
            system.carPos.z + cfz * 0.4
          );
          desiredTgt.set(
            system.carPos.x + cfx * 18.0,
            system.carPos.y + 1.35,
            system.carPos.z + cfz * 18.0
          );
        } else {
          // Dynamic Chase: Tight heroic naval 3/4 view matching reference photo around the compact 12m craft!
          if (system.mode === 'SAILING_BY_CAR_ENGINE') {
            desiredPos.set(
              system.shipPos.x - sfx * 12.5 - srx * 8.8,
              system.shipPos.y + 8.6,
              system.shipPos.z - sfz * 12.5 - srz * 8.8
            );
            desiredTgt.set(
              system.shipPos.x + sfx * 1.4,
              system.shipPos.y + 1.6,
              system.shipPos.z + sfz * 1.4
            );
          } else {
            desiredPos.set(
              system.carPos.x - cfx * 10.5,
              system.carPos.y + 4.4,
              system.carPos.z - cfz * 10.5
            );
            desiredTgt.set(
              system.carPos.x + cfx * 9.0,
              system.carPos.y + 1.4,
              system.carPos.z + cfz * 9.0
            );
          }
        }

        camPos.lerp(desiredPos, Math.min(1, dt * 6.0));
        camTarget.lerp(desiredTgt, Math.min(1, dt * 8.0));
        camera.position.copy(camPos);
        camera.lookAt(camTarget);

        renderer.render(scene, camera);

        if (!firstFrameDone) {
          firstFrameDone = true;
          if (loader && loader.done) loader.done('Stealth Assault Gunship Ready');
        }

        if (stateBadge) stateBadge.textContent = system.mode.replace(/_/g, ' ');
        if (telemetryEl) {
          const knots = (Math.abs(system.shipSpeed) * 1.944).toFixed(1);
          const distBeach = Math.max(0, 160 - (system.shipPos.z + 6.2)).toFixed(0);
          telemetryEl.innerHTML = [
            `<span><b>SHIP:</b> ${knots} kts</span>`,
            `<span><b>CAR ENGINE PTO:</b> ${Math.round(system.engineRPM * 180)} RPM</span>`,
            `<span><b>BOW MECH:</b> ${system.bowStage.replace(/_/g, ' ')} (${Math.round(system.bowOpenProgress * 100)}%)</span>`,
            `<span><b>TO BEACH:</b> ${system.isBeached ? 'GROUNDED ON SAND' : `${distBeach} m`}</span>`,
            `<span><b>CAR:</b> ${system.mode === 'BEACH_FREE_DRIVE' ? `${Math.abs(system.carSpeed).toFixed(1)} m/s` : 'ONBOARD'}</span>`
          ].join('');
        }
        if (beachBanner) {
          if (system.isBeached && system.mode === 'SAILING_BY_CAR_ENGINE' && system.bowOpenProgress < 0.95) {
            beachBanner.style.display = 'block';
            beachBanner.textContent = 'BEACHED ON ASSAULT SHORE! Press [B] to SPLIT POINTY CLAMSHELL BOW & EXTEND BEACH RAMP!';
          } else if (system.mode === 'SAILING_BY_CAR_ENGINE' && system.bowOpenProgress >= 0.95) {
            beachBanner.style.display = 'block';
            beachBanner.textContent = 'POINTY BOW SPLIT WIDE OPEN! Hold [W] to DRIVE STRAIGHT OUT THROUGH THE TUNNEL ONTO THE BEACH!';
          } else {
            beachBanner.style.display = 'none';
          }
        }
      } catch (err) {
        fail('RENDER ERROR', err);
      }
    }

    requestAnimationFrame(animate);
  } catch (err) {
    fail('STUDIO INITIALIZATION ERROR', err);
  }
}
