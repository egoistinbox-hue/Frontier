// ScorpionRigAndWinch.js — Real Scorpion Bot.blend Rig
// - Permanent Dual Front Crusher Pincers (grab & snap vehicles in half!)
// - Exchangeable TAIL STINGER <-> Hydraulic Fish-Hook Winch Launcher mounted on the High-Arching Tail Tip!
// - Grounded Alternating Tetrapod 8-Leg Arachnid Walk (matched to local forward/sideways velocity — zero sliding/clipping!)

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const SCORPION_THEMES = {
  desertChitin: {
    label: 'Desert Chitin & Steel',
    armor: 0xc26a2b,
    dark: 0x2a2422,
    pincer: 0xd98836,
    winchDrum: 0xe6a825,
    steel: 0x76828e,
    glow: 0xff3c18,
    cable: 0xcfd9e3,
  },
  hazardGold: {
    label: 'Industrial Hazard Gold',
    armor: 0xdca01e,
    dark: 0x1e2126,
    pincer: 0xf2bc33,
    winchDrum: 0xff5a1a,
    steel: 0x8a96a3,
    glow: 0x2ce8ff,
    cable: 0xe2ebf2,
  },
  obsidianCrimson: {
    label: 'Obsidian Crimson',
    armor: 0x323740,
    dark: 0x14171c,
    pincer: 0xb82924,
    winchDrum: 0xe8482c,
    steel: 0x9aa6b2,
    glow: 0xff2e2e,
    cable: 0xd9e4ee,
  },
};

export async function loadScorpionGeometries(url = './scorpion_meshes.bin') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  const hdrLen = dv.getUint32(0, true);
  const hdrText = new TextDecoder().decode(new Uint8Array(buf, 4, hdrLen));
  const manifest = JSON.parse(hdrText);
  const dataStart = 4 + hdrLen;

  const geos = {};
  for (const [name, info] of Object.entries(manifest)) {
    const floatArr = new Float32Array(buf, dataStart + info.offset, info.count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(floatArr, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geos[name] = { geo, min: info.min, max: info.max };
  }
  return geos;
}

function makePivotedGeometry(srcGeo, pivotVec) {
  const g = srcGeo.clone();
  g.translate(-pivotVec.x, -pivotVec.y, -pivotVec.z);
  g.computeBoundingBox();
  return g;
}

export class ScorpionBotRig {
  constructor(scene, geos, themeKey = 'desertChitin') {
    this.scene = scene;
    this.themeKey = themeKey;

    this.root = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);
    this.scene.add(this.root);

    this.mats = {};
    this._createMaterials(themeKey);

    // State
    this.pincerClamp = 0;    // 0 = Pincers wide open ready to grab, 1 = Crushed inward snapping vehicle!
    this.drumAngle = 0;
    this.gaitPhase = 0;
    this.tailAimPitch = 0;
    this.tailAimYaw = 0;
    this.armReach = 0;
    this._smoothLocalVx = 0;
    this._smoothLocalVz = 0;

    this._buildRealScorpionParts(geos);
    this._buildWinchHookAndCable();
  }

  _createMaterials(themeKey) {
    const t = SCORPION_THEMES[themeKey] || SCORPION_THEMES.desertChitin;
    this.mats.armor = new THREE.MeshStandardMaterial({ color: t.armor, flatShading: true, roughness: 0.48, metalness: 0.34 });
    this.mats.dark = new THREE.MeshStandardMaterial({ color: t.dark, flatShading: true, roughness: 0.58, metalness: 0.48 });
    this.mats.pincer = new THREE.MeshStandardMaterial({ color: t.pincer, flatShading: true, roughness: 0.42, metalness: 0.40 });
    this.mats.winchDrum = new THREE.MeshStandardMaterial({ color: t.winchDrum, flatShading: true, roughness: 0.44, metalness: 0.45 });
    this.mats.steel = new THREE.MeshStandardMaterial({ color: t.steel, flatShading: true, roughness: 0.32, metalness: 0.72 });
    this.mats.glow = new THREE.MeshStandardMaterial({ color: t.glow, emissive: t.glow, emissiveIntensity: 2.2, roughness: 0.2 });
    this.mats.cable = new THREE.MeshStandardMaterial({ color: t.cable, emissive: 0x000000, roughness: 0.35, metalness: 0.75 });
  }

  setTheme(themeKey) {
    const t = SCORPION_THEMES[themeKey];
    if (!t) return;
    this.themeKey = themeKey;
    this.mats.armor.color.setHex(t.armor);
    this.mats.dark.color.setHex(t.dark);
    this.mats.pincer.color.setHex(t.pincer);
    this.mats.winchDrum.color.setHex(t.winchDrum);
    this.mats.steel.color.setHex(t.steel);
    this.mats.glow.color.setHex(t.glow);
    this.mats.glow.emissive.setHex(t.glow);
    this.mats.cable.color.setHex(t.cable);
    if (this.tailLight) this.tailLight.color.setHex(t.glow);
  }

  _buildRealScorpionParts(geos) {
    // 1. Central Armored Carapace Body (real Scorpion Bot.blend mesh!)
    const bodyMesh = new THREE.Mesh(geos.body.geo, this.mats.armor);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.bodyRoot.add(bodyMesh);

    // Fierce glowing optic visor eyes on front carapace brow (+Z)
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.38), this.mats.glow);
      eye.position.set(s * 0.62, 1.98, 2.72);
      eye.rotation.y = s * 0.25;
      this.bodyRoot.add(eye);
    }

    // Grab Center Socket directly between the permanent front Crusher Pincers!
    this.pincerGrabSocket = new THREE.Group();
    this.pincerGrabSocket.position.set(0, 1.85, 5.45);
    this.bodyRoot.add(this.pincerGrabSocket);

    // 2. HIGH-ARCHING MECHANICAL TAIL WITH EXCHANGEABLE STINGER <-> FISH-HOOK WINCH LAUNCHER!
    const tailPivotPos = new THREE.Vector3(0, 2.35, -4.15);
    this.tailPivot = new THREE.Group();
    this.tailPivot.position.copy(tailPivotPos);
    const tailMesh = new THREE.Mesh(makePivotedGeometry(geos.tail.geo, tailPivotPos), this.mats.dark);
    tailMesh.castShadow = true;
    this.tailPivot.add(tailMesh);

    // Tail-Tip Permanent Hydraulic Winch Launcher Mount right at the apex of the high-arching tail (+Z)!
    this.tailTipTurret = new THREE.Group();
    this.tailTipTurret.position.set(0, 4.95, 4.35);
    this.tailPivot.add(this.tailTipTurret);

    // Armored mounting collar on tail tip
    const tailCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 0.85, 8), this.mats.steel);
    tailCollar.rotation.x = Math.PI / 2;
    this.tailTipTurret.add(tailCollar);

    // PERMANENT TAIL-MOUNTED HYDRAULIC WINCH DRUM & BARBED FISH-HOOK LAUNCHER (Winch Only — Never Swaps!)
    this.tailWinchHolder = new THREE.Group();

    const winchFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.08, 1.85), this.mats.armor);
    winchFrame.position.set(0, 0.04, 0.95);
    winchFrame.castShadow = true;
    this.tailWinchHolder.add(winchFrame);

    // Spinning Heavy Hydraulic Winch Drum right on the Scorpion's Tail!
    this.tailDrumGroup = new THREE.Group();
    this.tailDrumGroup.position.set(0, 0.28, 0.85);
    const drumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.52, 12), this.mats.winchDrum);
    drumCore.rotation.z = Math.PI / 2;
    drumCore.castShadow = true;
    this.tailDrumGroup.add(drumCore);
    for (const fl of [-0.72, 0.72]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.80, 0.14, 12), this.mats.steel);
      flange.rotation.z = Math.PI / 2;
      flange.position.x = fl;
      this.tailDrumGroup.add(flange);
    }
    for (let c = -3; c <= 3; c++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.065, 5, 10), this.mats.cable);
      coil.rotation.y = Math.PI / 2;
      coil.position.x = c * 0.17;
      this.tailDrumGroup.add(coil);
    }
    this.tailWinchHolder.add(this.tailDrumGroup);

    // Forward tail harpoon guide barrel + glowing muzzle ring
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.05, 8), this.mats.steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.08, 2.55);
    barrel.castShadow = true;
    this.tailWinchHolder.add(barrel);

    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 6, 10), this.mats.glow);
    muzzleRing.position.set(0, -0.08, 3.55);
    this.tailWinchHolder.add(muzzleRing);

    // Exact cable-exit anchor socket at the Tail Winch Muzzle!
    this.tailMuzzleSocket = new THREE.Group();
    this.tailMuzzleSocket.position.set(0, -0.08, 3.68);
    this.tailWinchHolder.add(this.tailMuzzleSocket);

    // Docked Barbed Fish-Hook sitting ready in the Tail Winch Launcher barrel!
    this.tailDockedHook = this._createBarbedFishHookMesh(0.92);
    this.tailDockedHook.position.set(0, -0.08, 3.82);
    this.tailWinchHolder.add(this.tailDockedHook);

    this.tailTipTurret.add(this.tailWinchHolder);

    this.tailLight = new THREE.PointLight(SCORPION_THEMES[this.themeKey].glow, 3.4, 18);
    this.tailLight.position.set(0, 0.4, 2.2);
    this.tailTipTurret.add(this.tailLight);
    this.bodyRoot.add(this.tailPivot);

    // 3. ALL 8 REAL SCULPTED MECHANICAL LEGS — True Alternating Tetrapod Arachnid Gait!
    // Group A (phase 0): L0, R1, L2, R3  |  Group B (phase π): R0, L1, R2, L3
    this.legs = [];
    const legSpecs = [
      { key: 'legL0', side:  1, idx: 0, hip: [ 1.05, 1.48,  0.88] },
      { key: 'legL1', side:  1, idx: 1, hip: [ 1.05, 1.48, -0.15] },
      { key: 'legL2', side:  1, idx: 2, hip: [ 1.12, 1.52, -1.42] },
      { key: 'legL3', side:  1, idx: 3, hip: [ 1.05, 1.72, -3.10] },
      { key: 'legR0', side: -1, idx: 0, hip: [-1.05, 1.48,  0.88] },
      { key: 'legR1', side: -1, idx: 1, hip: [-1.05, 1.48, -0.15] },
      { key: 'legR2', side: -1, idx: 2, hip: [-1.12, 1.52, -1.42] },
      { key: 'legR3', side: -1, idx: 3, hip: [-1.05, 1.72, -3.10] },
    ];
    for (const ls of legSpecs) {
      const hp = new THREE.Vector3(...ls.hip);
      const piv = new THREE.Group();
      piv.position.copy(hp);
      const mesh = new THREE.Mesh(makePivotedGeometry(geos[ls.key].geo, hp), this.mats.dark);
      mesh.castShadow = true;
      piv.add(mesh);
      // Slight natural metachronal offset (0.14 rad per leg row) + strict π alternation between tetrapods!
      const tetrapodOff = ((ls.idx + (ls.side < 0 ? 1 : 0)) % 2) * Math.PI + ls.idx * 0.16;
      this.bodyRoot.add(piv);
      this.legs.push({
        pivot: piv,
        baseHip: hp.clone(),
        side: ls.side,
        idx: ls.idx,
        phaseOff: tetrapodOff,
      });
    }

    // 4. PERMANENT DUAL FRONT CRUSHER PINCER ARMS (Always ready to grab & snap vehicles!)
    this.arms = {};
    for (const sideInfo of [
      { name: 'L', side:  1, upperKey: 'armUpperL', pincerKey: 'pincerL' },
      { name: 'R', side: -1, upperKey: 'armUpperR', pincerKey: 'pincerR' },
    ]) {
      const s = sideInfo.side;
      const shoulderPos = new THREE.Vector3(s * 1.15, 1.35, 1.55);
      const wristWorldPos = new THREE.Vector3(s * 3.10, 1.12, 2.85);
      const wristLocalPos = wristWorldPos.clone().sub(shoulderPos);

      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.copy(shoulderPos);

      const upperMesh = new THREE.Mesh(makePivotedGeometry(geos[sideInfo.upperKey].geo, shoulderPos), this.mats.dark);
      upperMesh.castShadow = true;
      shoulderPivot.add(upperMesh);

      const wristPivot = new THREE.Group();
      wristPivot.position.copy(wristLocalPos);
      shoulderPivot.add(wristPivot);

      const jointRing = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.52, 8), this.mats.steel);
      jointRing.rotation.x = Math.PI / 2;
      wristPivot.add(jointRing);

      // Permanent real sculpted Crusher Pincer Claw!
      const pincerMesh = new THREE.Mesh(makePivotedGeometry(geos[sideInfo.pincerKey].geo, wristWorldPos), this.mats.pincer);
      pincerMesh.castShadow = true;
      wristPivot.add(pincerMesh);

      this.bodyRoot.add(shoulderPivot);
      this.arms[sideInfo.name] = { side: s, shoulderPivot, wristPivot };
    }
  }

  /**
   * Sculpted Giant Metallic Barbed Fish-Hook Grapple (launched from the Scorpion's Tail Winch!)
   */
  _createBarbedFishHookMesh(scale = 1.0) {
    const grp = new THREE.Group();
    grp.scale.setScalar(scale);

    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 6, 10), this.mats.winchDrum);
    grp.add(eye);

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.70, 7), this.mats.steel);
    shank.rotation.x = Math.PI / 2;
    shank.position.set(0, 0, 0.90);
    shank.castShadow = true;
    grp.add(shank);

    const bend = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.13, 6, 12, Math.PI * 1.18), this.mats.steel);
    bend.position.set(0, -0.60, 1.72);
    bend.rotation.y = Math.PI / 2;
    bend.rotation.z = -Math.PI * 0.52;
    bend.castShadow = true;
    grp.add(bend);

    const point = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.80, 5), this.mats.glow);
    point.position.set(0, -1.16, 1.28);
    point.rotation.x = -Math.PI * 0.58;
    grp.add(point);

    const barb = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.54, 4), this.mats.winchDrum);
    barb.position.set(0, -0.98, 1.52);
    barb.rotation.x = Math.PI * 0.36;
    grp.add(barb);

    for (const s of [-1, 1]) {
      const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.66, 4), this.mats.steel);
      fluke.position.set(s * 0.34, 0, 1.48);
      fluke.rotation.z = -s * 1.05;
      fluke.rotation.x = -0.75;
      grp.add(fluke);
    }
    return grp;
  }

  _buildWinchHookAndCable() {
    this.flyingHook = this._createBarbedFishHookMesh(1.22);
    this.flyingHook.visible = false;
    this.scene.add(this.flyingHook);

    this.cableSegCount = 16;
    const segGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.0, 6);
    segGeo.rotateX(Math.PI / 2);
    this.cableMesh = new THREE.InstancedMesh(segGeo, this.mats.cable, this.cableSegCount);
    this.cableMesh.frustumCulled = false;
    this.cableMesh.visible = false;
    this.scene.add(this.cableMesh);

    const laserGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.0, 5);
    laserGeo.rotateX(Math.PI / 2);
    this.laserMat = new THREE.MeshBasicMaterial({ color: 0xff3b14, transparent: true, opacity: 0.72 });
    this.laserBeam = new THREE.Mesh(laserGeo, this.laserMat);
    this.laserBeam.visible = false;
    this.scene.add(this.laserBeam);

    this._dummy = new THREE.Object3D();
    this._pA = new THREE.Vector3();
    this._mid = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._zAxis = new THREE.Vector3(0, 0, 1);
  }

  getTailWinchMuzzleWorldPos(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return this.tailMuzzleSocket.getWorldPosition(out);
  }

  updateCableAndHook(active, hookWorldPos, tension = 0.8, showLaser = false, laserTargetPos = null) {
    const startPos = this.getTailWinchMuzzleWorldPos(this._pA);
    this.tailDockedHook.visible = !active;
    this.flyingHook.visible = active;
    this.cableMesh.visible = active;

    if (showLaser && laserTargetPos) {
      this.laserBeam.visible = true;
      const dist = startPos.distanceTo(laserTargetPos);
      this.laserBeam.position.lerpVectors(startPos, laserTargetPos, 0.5);
      this.laserBeam.lookAt(laserTargetPos);
      this.laserBeam.scale.set(1, 1, Math.max(0.1, dist));
    } else {
      this.laserBeam.visible = false;
    }

    if (!active || !hookWorldPos) return;

    this.flyingHook.position.copy(hookWorldPos);
    this.flyingHook.lookAt(startPos);
    this.flyingHook.rotateY(Math.PI);

    this.mats.cable.emissive.setHex(tension > 0.65 ? 0xff5a18 : 0x000000);
    this.mats.cable.emissiveIntensity = Math.max(0, (tension - 0.55) * 1.8);

    const totalDist = startPos.distanceTo(hookWorldPos);
    const sagAmt = (1.0 - THREE.MathUtils.clamp(tension, 0, 1)) * Math.min(2.6, totalDist * 0.09);
    const vibAmp = tension > 0.7 ? 0.07 * tension : 0.0;
    const tNow = performance.now() * 0.045;

    let prevPt = startPos.clone();
    const curPt = new THREE.Vector3();
    for (let i = 0; i < this.cableSegCount; i++) {
      const f = (i + 1) / this.cableSegCount;
      curPt.lerpVectors(startPos, hookWorldPos, f);
      const arch = Math.sin(f * Math.PI);
      curPt.y -= sagAmt * arch;
      curPt.x += Math.sin(tNow + i * 1.35) * vibAmp * arch;

      const segLen = prevPt.distanceTo(curPt);
      this._mid.lerpVectors(prevPt, curPt, 0.5);
      this._dir.subVectors(curPt, prevPt).normalize();
      this._quat.setFromUnitVectors(this._zAxis, this._dir);

      this._dummy.position.copy(this._mid);
      this._dummy.quaternion.copy(this._quat);
      this._dummy.scale.set(1, 1, Math.max(0.05, segLen * 1.05));
      this._dummy.updateMatrix();
      this.cableMesh.setMatrixAt(i, this._dummy.matrix);
      prevPt.copy(curPt);
    }
    this.cableMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Animates:
   * 1. Natural Grounded Alternating-Tetrapod 8-Leg Arachnid Walk (matched to localVx & localVz!)
   * 2. Exchangeable Tail Stinger <-> Tail Hydraulic Fish-Hook Winch Launcher
   * 3. Permanent Dual Front Crusher Pincers (ready to grab & snap!)
   */
  updateRig(dt, {
    localVx = 0,          // Sideways velocity in Scorpion's own local X frame (+X = left, -X = right)
    localVz = 0,          // Forward velocity in Scorpion's own local Z frame (+Z = forward)
    pincerClampTarget = 0,
    drumSpinSpeed = 0,
    armReachTarget = 0,
    tailAimPitchTarget = 0,
    tailAimYawTarget = 0,
  } = {}) {
    this.pincerClamp = THREE.MathUtils.lerp(this.pincerClamp, pincerClampTarget, Math.min(1, dt * 10.5));
    this.armReach = THREE.MathUtils.lerp(this.armReach, armReachTarget, Math.min(1, dt * 7.5));
    this.tailAimPitch = THREE.MathUtils.lerp(this.tailAimPitch, tailAimPitchTarget, Math.min(1, dt * 5.5));
    this.tailAimYaw = THREE.MathUtils.lerp(this.tailAimYaw, tailAimYawTarget, Math.min(1, dt * 5.5));
    this.drumAngle += dt * drumSpinSpeed;

    // Smooth local velocity so walk cadence & leg direction transition like a real heavy mechanical arachnid
    this._smoothLocalVx = THREE.MathUtils.lerp(this._smoothLocalVx, localVx, Math.min(1, dt * 8.0));
    this._smoothLocalVz = THREE.MathUtils.lerp(this._smoothLocalVz, localVz, Math.min(1, dt * 8.0));
    const speed = Math.hypot(this._smoothLocalVx, this._smoothLocalVz);

    // Distance-coupled step phase: legs ONLY cycle in step with real ground displacement (no idle twitching/moonwalking!)
    const strideScale = THREE.MathUtils.smoothstep(speed, 0.35, 5.5);
    const stepRate = speed * 1.15; // Crisp natural arachnid cadence (~2 cycles/sec at 11 m/s)
    this.gaitPhase = (this.gaitPhase + dt * stepRate) % (Math.PI * 2);

    const normVx = speed > 0.25 ? this._smoothLocalVx / speed : 0;
    const normVz = speed > 0.25 ? this._smoothLocalVz / speed : 0;

    // 1. TRUE GROUNDED ALTERNATING TETRAPOD 8-LEG WALK (Swing lifts UP & reaches forward/sideways; Stance stays FLAT & pushes!)
    const swingFrac = 0.44;
    for (const leg of this.legs) {
      const u = (((this.gaitPhase + leg.phaseOff) / (Math.PI * 2)) % 1 + 1) % 1;
      let lift = 0;   // Strictly >= 0 (NEVER drives foot below ground!)
      let stride = 0; // -1..+1 along exact travel vector!

      if (u < swingFrac) {
        // SWING PHASE: Foot lifts cleanly off desert sand & advances in travel direction
        const s = u / swingFrac;
        lift = Math.sin(s * Math.PI);
        const eased = s * s * (3 - 2 * s);
        stride = -1.0 + 2.0 * eased;
      } else {
        // STANCE PHASE: Foot firmly planted on sand (lift = 0) pushing smoothly opposite to body travel!
        const s = (u - swingFrac) / (1.0 - swingFrac);
        lift = 0.0;
        stride = 1.0 - 2.0 * s;
      }

      const amp = strideScale;
      // Forward/backward foot step -> hip yaw (Y rotation moves foot along Z)
      // On +X (left) legs, rotating -Y pushes foot +Z; on -X (right) legs, rotating +Y pushes foot +Z!
      const yawForZ = -leg.side * stride * normVz * 0.24 * amp;

      // Sideways crab-strafe step -> horizontal lateral foot reach/push along local X + clean upward foot lift!
      // When body moves +X (left), swinging foot reaches +X and planted foot pushes -X!
      const slideX = stride * normVx * 0.48 * amp;
      const slideZ = stride * normVz * 0.16 * amp;

      // Lift rotates hip strictly UPWARD around Z (+side raises outer foot tip cleanly off the sand!)
      const liftAngleZ = leg.side * (lift * 0.25 * amp);
      const liftY = lift * 0.28 * amp;

      leg.pivot.position.set(
        leg.baseHip.x + slideX,
        leg.baseHip.y + liftY,
        leg.baseHip.z + slideZ
      );
      leg.pivot.rotation.set(0, yawForZ, liftAngleZ, 'YXZ');
    }

    // Subtle heavy-chassis suspension bob & lateral counter-lean against winch pull (never lifts legs off sand!)
    this.bodyRoot.position.y = Math.abs(Math.sin(this.gaitPhase * 2)) * 0.06 * strideScale;
    this.bodyRoot.rotation.z = THREE.MathUtils.lerp(
      this.bodyRoot.rotation.z,
      THREE.MathUtils.clamp(-this._smoothLocalVx * 0.008, -0.09, 0.09),
      Math.min(1, dt * 6)
    );
    this.bodyRoot.rotation.x = THREE.MathUtils.lerp(this.bodyRoot.rotation.x, -this.armReach * 0.06, Math.min(1, dt * 6));

    // 2. HIGH-ARCHING TAIL WITH PERMANENT HYDRAULIC WINCH LAUNCHER (Winch Only!)
    this.tailPivot.rotation.x = this.tailAimPitch + Math.sin(this.gaitPhase) * 0.03 * strideScale;
    this.tailPivot.rotation.y = this.tailAimYaw;
    this.tailPivot.rotation.z = THREE.MathUtils.clamp(-this._smoothLocalVx * 0.012, -0.14, 0.14);
    this.tailDrumGroup.rotation.x = this.drumAngle;

    // 3. PERMANENT DUAL FRONT CRUSHER PINCERS (Open wide awaiting reeled-in car, then CLAMP & SNAP!)
    for (const key of ['L', 'R']) {
      const arm = this.arms[key];
      const s = arm.side;
      const openWide = (1.0 - this.pincerClamp) * 0.22;
      const clampYaw = -s * (this.pincerClamp * 0.50 - openWide);
      arm.shoulderPivot.rotation.y = clampYaw;
      arm.shoulderPivot.rotation.x = -this.armReach * 0.14;
      arm.wristPivot.rotation.y = -s * this.pincerClamp * 0.36;
    }
  }
}
