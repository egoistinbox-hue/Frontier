import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { DrivableCargoPlane, SkyDropWorld } from './SkyDropWorld.js';
import { SkyDropVehicle, AllySquadDropSystem } from './SkyDropVehicle.js';

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

export async function startSkyDropLevel(loader = window.__skyDropLoader) {
  const step = (pct, msg) => { if (loader && loader.setStep) loader.setStep(pct, msg); };
  const fail = (title, err) => {
    const detail = (err && (err.stack || err.message)) ? (err.stack || err.message) : String(err);
    if (loader && loader.showError) loader.showError(title, detail);
    console.error(title, err);
  };

  try {
  step(30, 'Step 2/5: Initializing WebGL2 renderer & lighting...');
  await nextFrame();

  const container = document.getElementById('viewport');
  container.innerHTML = '';
  const cloudOverlay = document.getElementById('cloud-overlay');
  const speedVignette = document.getElementById('speed-vignette');
  const stateBadge = document.getElementById('state-badge');
  const controlsHint = document.getElementById('controls-hint');
  const telemetryEl = document.getElementById('hud-telemetry');
  const dzBanner = document.getElementById('dz-banner');

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // ACES Filmic tone mapping & linear-to-sRGB output are performed in the final HDR Volumetric Cloud composite pass
  renderer.toneMapping = THREE.NoToneMapping;
  container.appendChild(renderer.domElement);

  const gl = renderer.getContext();
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const gpuInfo = gl ? `${isWebGL2 ? 'WebGL2' : 'WebGL1'} · ${gl.getParameter(gl.RENDERER)}` : 'Unknown GPU';
  step(44, `Step 3/5: Generating 3D Perlin-Worley volumetric cloud volumes (${gpuInfo})...`);
  await nextFrame();

  const scene = new THREE.Scene();
  const clearFogColor = new THREE.Color(0x9bc7ea);
  const cloudWhiteColor = new THREE.Color(0xf0f6fc);
  const activeFogColor = clearFogColor.clone();
  scene.fog = new THREE.Fog(activeFogColor.getHex(), 320, 2600);

  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 4200);

  const hemi = new THREE.HemisphereLight(0xf2f8ff, 0x3b5c6e, 1.2);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4da, 2.45);
  sun.position.set(240, 480, 180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sDim = 150;
  sun.shadow.camera.left = -sDim;
  sun.shadow.camera.right = sDim;
  sun.shadow.camera.top = sDim;
  sun.shadow.camera.bottom = -sDim;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 1500;
  scene.add(sun);

  const world = new SkyDropWorld(scene);
  step(72, 'Step 4/5: Building 6-engine Super-Lifter, 6-vehicle squad & cloth parachute rigs...');
  await nextFrame();

  const cargoPlane = new DrivableCargoPlane(scene);
  const vehicle = new SkyDropVehicle(scene, cargoPlane, world);
  const squad = new AllySquadDropSystem(scene, cargoPlane);

  step(90, 'Step 5/5: Compiling WebGL2 3D volumetric cloud shaders & starting simulation...');
  await nextFrame();

  // Camera modes: 'dynamic_chase' | 'parachute_mech' | 'underbody_mech' | 'hood_dive'
  let camMode = 'dynamic_chase';
  let paused = false;
  let simTime = 0;

  let currentFov = 58;
  let cloudDensitySmooth = 0;
  let canopyJolt = 0;
  let launchWhip = 0;
  let landingThump = 0;
  let camRoll = 0;
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const desiredTgt = new THREE.Vector3();

  // Start positioned inside the colossal 3-lane Super-Lifter looking past the allied squad cars straight out the giant ramp!
  camPos.set(0, cargoPlane.altitude + 4.4, cargoPlane.pos.z - 15.5);
  camTarget.set(0, cargoPlane.altitude + 2.0, cargoPlane.pos.z + 24.0);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  const keys = {
    fwd: false, back: false, left: false, right: false,
    thrusterUp: false, thrusterDown: false, thrusterLeft: false, thrusterRight: false,
    turbo: false
  };

  const btnChute = document.getElementById('btn-chute');
  const btnRamp = document.getElementById('btn-ramp');
  const btnCam = document.getElementById('btn-cam');
  const btnCloudQ = document.getElementById('btn-cloud-q');
  const btnReset = document.getElementById('btn-reset');
  const btnPause = document.getElementById('btn-pause');

  function resetDrop() {
    vehicle.resetInCargoBay();
    squad.resetAll();
    camPos.set(0, cargoPlane.altitude + 4.4, cargoPlane.pos.z - 15.5);
    if (dzBanner) dzBanner.style.display = 'none';
    updateUI();
  }

  function updateUI() {
    if (btnChute) {
      btnChute.textContent = vehicle.state === 'PARACHUTE_GLIDE_THRUST'
        ? 'Retract Chute & Thrusters [P / Space]'
        : 'Deploy Chute & Underbody Thrusters [P / Space]';
      btnChute.classList.toggle('active', vehicle.state === 'PARACHUTE_GLIDE_THRUST');
    }
    if (btnCam) {
      const names = {
        dynamic_chase: 'Cam: Dynamic Sky-Drop [C]',
        parachute_mech: 'Cam: Parachute & Boot Mech [C]',
        underbody_mech: 'Cam: Underbody PTO Mech [C]',
        hood_dive: 'Cam: Hood Dive Cockpit [C]'
      };
      btnCam.textContent = names[camMode];
    }
    if (btnCloudQ) {
      btnCloudQ.textContent = `Volumetric 3D: ${world.volumetricClouds.quality.toUpperCase()} [V]`;
      btnCloudQ.classList.toggle('active', world.volumetricClouds.quality === 'ultra');
    }
    if (controlsHint) {
      if (vehicle.state === 'IN_CARGO_BAY') {
        controlsHint.textContent = 'INSIDE SUPER-LIFTER CARGO HOLD (6 VEHICLES, 920m): Hold [W] to DRIVE OUT THE GIANT RAMP WITH YOUR SQUAD! · [O] Ramp · [C] Underbody Cam';
      } else if (vehicle.state === 'NOSE_DIVE_FREEFALL') {
        controlsHint.textContent = 'TERMINAL NOSE-DIVE: [W] Engine Dive Accel (Underbody Rig Stowed) · Press [P] / [SPACE] to DEPLOY CHUTE & EXTEND UNDERBODY PTO THRUSTERS!';
      } else if (vehicle.state === 'PARACHUTE_GLIDE_THRUST') {
        controlsHint.textContent = 'UNDERBODY PTO THRUSTERS EXTENDED: [W/S/A/D] Glide · [Q/E] Pitch Nozzles · [J/L] Yaw Nozzles · [C] Inspect Underbody Rig · [P/SPACE] RETRACT MID-AIR!';
      } else if (vehicle.state === 'RETRACTING_TO_BOOT') {
        controlsHint.textContent = 'FOLDING UNDERBODY THRUSTER CARRIAGE & WINCHING CHUTE BACK INTO BOOT!';
      } else if (vehicle.state === 'TOUCHDOWN_REPACK_BOOT') {
        controlsHint.textContent = 'TOUCHDOWN! Retracting underbody rig & packing parachute into rear boot...';
      } else {
        controlsHint.textContent = 'ISLAND GROUND DRIVE: [W/S/A/D] Drive · [Shift] Turbo · Press [R] to Reset Full 6-Vehicle Squad Drop Inside Super-Lifter (920m)!';
      }
    }
  }

  function cycleCam() {
    const order = ['dynamic_chase', 'parachute_mech', 'underbody_mech', 'hood_dive'];
    camMode = order[(order.indexOf(camMode) + 1) % order.length];
    updateUI();
  }

  if (btnChute) btnChute.onclick = () => { vehicle.toggleParachute(); updateUI(); };
  if (btnRamp) btnRamp.onclick = () => cargoPlane.toggleRamp();
  if (btnCam) btnCam.onclick = cycleCam;
  if (btnCloudQ) btnCloudQ.onclick = () => { world.volumetricClouds.toggleQuality(); updateUI(); };
  if (btnReset) btnReset.onclick = resetDrop;
  if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW') keys.fwd = true;
    if (e.code === 'KeyS') keys.back = true;
    if (e.code === 'KeyA') keys.left = true;
    if (e.code === 'KeyD') keys.right = true;
    if (e.code === 'KeyQ' || e.code === 'ArrowUp') keys.thrusterUp = true;
    if (e.code === 'KeyE' || e.code === 'ArrowDown') keys.thrusterDown = true;
    if (e.code === 'KeyJ' || e.code === 'ArrowLeft') keys.thrusterLeft = true;
    if (e.code === 'KeyL' || e.code === 'ArrowRight') keys.thrusterRight = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = true;

    if (e.code === 'KeyP' || e.code === 'Space') {
      if (e.code === 'Space') e.preventDefault();
      if (!e.repeat) {
        vehicle.toggleParachute();
        updateUI();
      }
    }
    if (e.code === 'KeyO' && !e.repeat) cargoPlane.toggleRamp();
    if (e.code === 'KeyC' && !e.repeat) cycleCam();
    if (e.code === 'KeyV' && !e.repeat) { world.volumetricClouds.toggleQuality(); updateUI(); }
    if (e.code === 'KeyR' && !e.repeat) resetDrop();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW') keys.fwd = false;
    if (e.code === 'KeyS') keys.back = false;
    if (e.code === 'KeyA') keys.left = false;
    if (e.code === 'KeyD') keys.right = false;
    if (e.code === 'KeyQ' || e.code === 'ArrowUp') keys.thrusterUp = false;
    if (e.code === 'KeyE' || e.code === 'ArrowDown') keys.thrusterDown = false;
    if (e.code === 'KeyJ' || e.code === 'ArrowLeft') keys.thrusterLeft = false;
    if (e.code === 'KeyL' || e.code === 'ArrowRight') keys.thrusterRight = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.turbo = false;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  updateUI();

  let lastNow = performance.now();
  let lastState = vehicle.state;
  let firstFrameDone = false;
  let renderErrorShown = false;

  function animate(now) {
    requestAnimationFrame(animate);
    try {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!paused) {
      simTime += dt;
      cargoPlane.update(simTime, dt);
      vehicle.update(simTime, dt, keys);
      squad.update(simTime, dt);
      world.update(simTime, dt, vehicle.pos, vehicle.vel, cloudDensitySmooth);
    }

    if (vehicle.state !== lastState) {
      lastState = vehicle.state;
      updateUI();
    }

    if (vehicle.fxEvents.rampLaunchImpulse > 0) { launchWhip = 1.0; vehicle.fxEvents.rampLaunchImpulse = 0; }
    if (vehicle.fxEvents.canopySnapImpulse > 0) { canopyJolt = 1.0; vehicle.fxEvents.canopySnapImpulse = 0; }
    if (vehicle.fxEvents.touchdownImpulse > 0) { landingThump = 1.0; vehicle.fxEvents.touchdownImpulse = 0; }
    launchWhip = Math.max(0, launchWhip - dt * 1.4);
    canopyJolt = Math.max(0, canopyJolt - dt * 2.1);
    landingThump = Math.max(0, landingThump - dt * 2.6);

    // Volumetric Cloud-Piercing Atmospheric Dynamics
    const rawCloud = Math.max(
      world.sampleCloudDensity(vehicle.pos),
      world.sampleCloudDensity(camera.position) * 0.9
    );
    cloudDensitySmooth = THREE.MathUtils.lerp(cloudDensitySmooth, rawCloud, Math.min(1, dt * 4.0));

    activeFogColor.copy(clearFogColor).lerp(cloudWhiteColor, cloudDensitySmooth * 0.65);
    scene.fog.color.copy(activeFogColor);
    scene.fog.near = THREE.MathUtils.lerp(420, 48, cloudDensitySmooth);
    scene.fog.far  = THREE.MathUtils.lerp(2850, 320, cloudDensitySmooth);

    const airspeed = vehicle.vel.length();
    // Keep CSS mist subtle so the TRUE 3D raymarched volumetric cloud wisps stay vividly visible around the car!
    if (cloudOverlay) cloudOverlay.style.opacity = (cloudDensitySmooth * 0.24).toFixed(3);
    if (speedVignette) {
      const diveRush = vehicle.state === 'NOSE_DIVE_FREEFALL'
        ? THREE.MathUtils.clamp((airspeed - 25) / 65, 0, 1)
        : 0;
      speedVignette.style.opacity = (diveRush * 0.72 + canopyJolt * 0.35).toFixed(3);
    }

    let targetFov = 56;
    if (vehicle.state === 'IN_CARGO_BAY') targetFov = 62;
    else if (vehicle.state === 'NOSE_DIVE_FREEFALL') targetFov = 58 + THREE.MathUtils.clamp(airspeed * 0.32, 0, 28);
    else if (vehicle.state === 'PARACHUTE_GLIDE_THRUST') targetFov = (camMode === 'underbody_mech' ? 50 : 62) - canopyJolt * 9 + (keys.turbo ? 7 : 0);
    else if (vehicle.state === 'GROUND_DRIVE') targetFov = 54 + THREE.MathUtils.clamp(Math.abs(vehicle.groundSpeed) * 0.45, 0, 16);
    currentFov = THREE.MathUtils.lerp(currentFov, targetFov, Math.min(1, dt * 5.2));
    camera.fov = currentFov;
    camera.updateProjectionMatrix();

    const fx = Math.sin(vehicle.yaw), fz = Math.cos(vehicle.yaw);
    const rx = fz, rz = -fx;

    if (camMode === 'hood_dive') {
      desiredPos.set(vehicle.pos.x + fx * 1.4, vehicle.pos.y + 2.4, vehicle.pos.z + fz * 1.4);
      const lookDownY = vehicle.state === 'NOSE_DIVE_FREEFALL' ? -18.0 : (vehicle.state === 'PARACHUTE_GLIDE_THRUST' ? -6.5 : 1.4);
      desiredTgt.set(vehicle.pos.x + fx * 24, vehicle.pos.y + lookDownY, vehicle.pos.z + fz * 24);
      camPos.lerp(desiredPos, Math.min(1, dt * 16));
      camTarget.lerp(desiredTgt, Math.min(1, dt * 14));
    } else if (camMode === 'parachute_mech') {
      // Dramatic rear-quarter inspection camera framing BOTH the open boot mechanical hardware
      // (pneumatic mortar, twin spinning winch drums, accordion folding paddles, hydraulic compression ram)
      // AND the 24 live suspension lines, sliding Reefing Slider, drogue chute & deforming 7-cell cloth canopy!
      const lookUp = vehicle.chutePhase === 'STOWED' || vehicle.chutePhase === 'RAM_COMPRESS_LATCH' ? 1.4 : 4.2;
      const distBack = vehicle.chutePhase === 'FLIGHT_CLOTH_SIM' || vehicle.chutePhase === 'SLIDER_INFLATION' ? 10.5 : 5.4;
      desiredPos.set(
        vehicle.pos.x - fx * distBack + rx * 4.2,
        vehicle.pos.y + (distBack > 7 ? 4.8 : 2.8),
        vehicle.pos.z - fz * distBack + rz * 4.2
      );
      desiredTgt.set(vehicle.pos.x - fx * 1.4, vehicle.pos.y + lookUp, vehicle.pos.z - fz * 1.4);
      camPos.lerp(desiredPos, Math.min(1, dt * 8.0));
      camTarget.lerp(desiredTgt, Math.min(1, dt * 9.0));
    } else if (camMode === 'underbody_mech') {
      // Low dramatic angle peering right underneath the car & rear boot to showcase the PTO driveshaft,
      // armored bay doors, scissor deployment carriage, spinning impellers & 4 gimbaled bell nozzles!
      desiredPos.set(
        vehicle.pos.x - fx * 6.2 + rx * 4.4,
        vehicle.pos.y - 1.35 + (vehicle.state === 'GROUND_DRIVE' || vehicle.state === 'IN_CARGO_BAY' ? 2.6 : 0),
        vehicle.pos.z - fz * 6.2 + rz * 4.4
      );
      desiredTgt.set(vehicle.pos.x - fx * 0.4, vehicle.pos.y + 0.55, vehicle.pos.z - fz * 0.4);
      camPos.lerp(desiredPos, Math.min(1, dt * 8.5));
      camTarget.lerp(desiredTgt, Math.min(1, dt * 10));
    } else {
      if (vehicle.state === 'IN_CARGO_BAY') {
        desiredPos.set(vehicle.pos.x * 0.65, vehicle.pos.y + 3.8, vehicle.pos.z - 9.8);
        desiredTgt.set(vehicle.pos.x * 0.35, vehicle.pos.y + 1.6, vehicle.pos.z + 24.0);
      } else if (vehicle.state === 'NOSE_DIVE_FREEFALL' || vehicle.state === 'RETRACTING_TO_BOOT') {
        desiredPos.set(
          vehicle.pos.x - fx * (11.5 + launchWhip * 4.5),
          vehicle.pos.y + 12.5 + launchWhip * 3.0,
          vehicle.pos.z - fz * (11.5 + launchWhip * 4.5)
        );
        desiredTgt.set(vehicle.pos.x + fx * 6.0, vehicle.pos.y - 10.5, vehicle.pos.z + fz * 6.0);
      } else if (vehicle.state === 'PARACHUTE_GLIDE_THRUST') {
        desiredPos.set(
          vehicle.pos.x - fx * (22.0 - canopyJolt * 5.5),
          vehicle.pos.y + 8.8 - canopyJolt * 4.2,
          vehicle.pos.z - fz * (22.0 - canopyJolt * 5.5)
        );
        desiredTgt.set(vehicle.pos.x + fx * 6.0, vehicle.pos.y + 2.8, vehicle.pos.z + fz * 6.0);
      } else {
        desiredPos.set(vehicle.pos.x - fx * 15.0, vehicle.pos.y + 6.5 - landingThump * 1.4, vehicle.pos.z - fz * 15.0);
        desiredTgt.set(vehicle.pos.x + fx * 8.0, vehicle.pos.y + 1.6, vehicle.pos.z + fz * 8.0);
      }
      camPos.lerp(desiredPos, Math.min(1, dt * 6.5));
      camTarget.lerp(desiredTgt, Math.min(1, dt * 8.5));
    }

    const shakeAmp =
      (vehicle.state === 'NOSE_DIVE_FREEFALL' ? THREE.MathUtils.clamp((airspeed - 20) / 160, 0, 0.42) : 0) +
      cloudDensitySmooth * 0.34 +
      canopyJolt * 0.72 +
      landingThump * 0.65 +
      (vehicle.state === 'IN_CARGO_BAY' ? 0.05 : 0);

    camera.position.set(
      camPos.x + Math.sin(simTime * 57) * shakeAmp,
      camPos.y + Math.cos(simTime * 63) * shakeAmp - landingThump * 0.85,
      camPos.z + Math.sin(simTime * 49 + 1.3) * shakeAmp
    );
    camera.lookAt(camTarget);

    camRoll = THREE.MathUtils.lerp(camRoll, vehicle.roll * 0.28, Math.min(1, dt * 4.5));
    camera.rotation.z += camRoll;

    // Render scene + TRUE WebGL2 3D Raymarched Volumetric Clouds + Bilateral Depth-Aware ACES Composite!
    world.volumetricClouds.render(renderer, scene, camera, simTime);
    if (!firstFrameDone) {
      firstFrameDone = true;
      if (loader && loader.done) loader.done(world.volumetricClouds.statusNote);
    }

    if (stateBadge) stateBadge.textContent = vehicle.state.replace(/_/g, ' ');
    if (telemetryEl) {
      const pitchDeg = (vehicle.thrusterPitch * 180 / Math.PI).toFixed(0);
      const yawDeg = (vehicle.thrusterYaw * 180 / Math.PI).toFixed(0);
      telemetryEl.innerHTML = [
        `<span><b>ALT:</b> ${vehicle.pos.y.toFixed(0)} m</span>`,
        `<span><b>AIRSPEED:</b> ${airspeed.toFixed(1)} m/s</span>`,
        `<span><b>SQUAD:</b> ${squad.alliesLaunched + vehicle.rampsDrivenOut}/6</span>`,
        `<span><b>CHUTE MECH:</b> ${(vehicle.chutePhase || 'STOWED').replace(/_/g, ' ')}</span>`,
        `<span><b>UNDERBODY:</b> ${(vehicle.thrusterDeploy * 100).toFixed(0)}%</span>`,
        `<span><b>NOZZLES:</b> ${vehicle.thrustersActive ? `P:${pitchDeg}° Y:${yawDeg}°` : 'STOWED'}</span>`,
        `<span><b>CLOUD:</b> ${(cloudDensitySmooth * 100).toFixed(0)}%</span>`
      ].join('');
    }
    if (dzBanner && vehicle.lastLandingZone) {
      const lz = vehicle.lastLandingZone;
      dzBanner.style.display = 'block';
      dzBanner.textContent = lz.bullseye
        ? `BULLSEYE LANDING! ${lz.name} (${lz.distanceM} m from center) — Press [R] for Another 6-Car Squad Drop!`
        : `TOUCHDOWN! ${lz.distanceM} m from ${lz.name} — Press [R] for Another 6-Car Squad Drop!`;
    }
    } catch (err) {
      if (!renderErrorShown) {
        renderErrorShown = true;
        fail('RENDER LOOP / WEBGL ERROR', err);
      }
    }
  }

  requestAnimationFrame(animate);
  } catch (err) {
    fail('LEVEL INITIALIZATION ERROR', err);
  }
}
