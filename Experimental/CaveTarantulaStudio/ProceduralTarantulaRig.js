// ProceduralTarantulaRig.js — Lightweight High-Detail Procedural Furry Giant Cave Tarantula
// - Velvety Carapace, Bulbous Abdomen, 8 Gleaming Eyes, Articulated Fangs, 2 Pedipalps & 8 Multi-Jointed Legs
// - Fast Single-Draw-Call Instanced Fur Bristles (~1,400 tapered fur spikes across body & legs!)
// - Supports 360° Floor / Wall / Ceiling Crawling + Threat Rear-Up & Hind-Leg Urticating Hair Kick!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const TARANTULA_THEMES = {
  redKnee: {
    label: 'Goliath Red-Knee (Velvet & Copper)',
    body: 0x261d1a,
    abdomen: 0x1e1513,
    band: 0xd96b27,
    furTip: 0xc27b48,
    eyeGlow: 0x9bff4d,
  },
  cobaltCave: {
    label: 'Cobalt Blue Cave Tarantula',
    body: 0x1a2233,
    abdomen: 0x141a28,
    band: 0x2b7de9,
    furTip: 0x6ba8ff,
    eyeGlow: 0x4de8ff,
  },
  obsidianWidow: {
    label: 'Shadow Cavern Goliath',
    body: 0x1b191d,
    abdomen: 0x141216,
    band: 0xb82424,
    furTip: 0x8a5b4a,
    eyeGlow: 0xff3b2b,
  },
};

function addInstancedFurTufts(parent, pointsAndNormals, furMat, lenMin = 0.24, lenMax = 0.52, radius = 0.045) {
  const count = pointsAndNormals.length;
  if (count === 0) return null;
  const coneGeo = new THREE.ConeGeometry(radius, 1.0, 4);
  coneGeo.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(coneGeo, furMat, count);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  for (let i = 0; i < count; i++) {
    const { p, n } = pointsAndNormals[i];
    const len = lenMin + ((i * 73) % 100) / 100 * (lenMax - lenMin);
    dummy.position.copy(p);
    quat.setFromUnitVectors(up, n);
    dummy.quaternion.copy(quat);
    dummy.scale.set(1.0, len, 1.0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

function sampleEllipsoidFur(rx, ry, rz, count, offsetY = 0, offsetZ = 0) {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    if (y < -0.55) continue; // Keep underside clean & fast
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const ux = Math.cos(theta) * r;
    const uz = Math.sin(theta) * r;
    const p = new THREE.Vector3(ux * rx, y * ry + offsetY, uz * rz + offsetZ);
    // Slight backward brush tilt so tarantula fur sweeps naturally!
    const n = new THREE.Vector3(ux / rx, y / ry + 0.15, uz / rz - 0.35).normalize();
    out.push({ p, n });
  }
  return out;
}

function sampleCylinderFur(radius, length, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const f = (i + 0.5) / count;
    const ang = i * 2.39996;
    const px = Math.cos(ang) * radius * 0.92;
    const py = Math.sin(ang) * radius * 0.92;
    const pz = f * length;
    const p = new THREE.Vector3(px, py, pz);
    const n = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.45).normalize();
    out.push({ p, n });
  }
  return out;
}

export class ProceduralTarantulaRig {
  constructor(scene, themeKey = 'redKnee') {
    this.scene = scene;
    this.themeKey = themeKey;

    this.root = new THREE.Group();      // World position & cave-surface orientation (floor / wall / ceiling!)
    this.bodyPivot = new THREE.Group(); // Allows threat rear-up & chassis bob
    this.root.add(this.bodyPivot);
    this.scene.add(this.root);

    this.mats = {};
    this._createMaterials(themeKey);

    this.gaitPhase = 0;
    this.rearUp = 0;      // 0 = stalking crawl, 1 = menacing threat rear-up!
    this.kickFur = 0;     // 0..1 hind-leg urticating hair kick intensity!
    this.fangFlare = 0;
    this.furCount = 0;

    this._buildBody();
    this._buildLegsAndPedipalps();
  }

  _createMaterials(themeKey) {
    const t = TARANTULA_THEMES[themeKey] || TARANTULA_THEMES.redKnee;
    this.mats.body = new THREE.MeshStandardMaterial({ color: t.body, flatShading: true, roughness: 0.85 });
    this.mats.abdomen = new THREE.MeshStandardMaterial({ color: t.abdomen, flatShading: true, roughness: 0.88 });
    this.mats.band = new THREE.MeshStandardMaterial({ color: t.band, flatShading: true, roughness: 0.72 });
    this.mats.fur = new THREE.MeshStandardMaterial({ color: t.furTip, flatShading: true, roughness: 0.92 });
    this.mats.fang = new THREE.MeshStandardMaterial({ color: 0x0d0b0e, roughness: 0.18, metalness: 0.55 });
    this.mats.eye = new THREE.MeshStandardMaterial({ color: t.eyeGlow, emissive: t.eyeGlow, emissiveIntensity: 2.8, roughness: 0.1 });
  }

  setTheme(themeKey) {
    const t = TARANTULA_THEMES[themeKey];
    if (!t) return;
    this.themeKey = themeKey;
    this.mats.body.color.setHex(t.body);
    this.mats.abdomen.color.setHex(t.abdomen);
    this.mats.band.color.setHex(t.band);
    this.mats.fur.color.setHex(t.furTip);
    this.mats.eye.color.setHex(t.eyeGlow);
    this.mats.eye.emissive.setHex(t.eyeGlow);
  }

  _buildBody() {
    // 1. Cephalothorax (Carapace) centered around (0, 2.55, +0.9)
    const carapace = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), this.mats.body);
    carapace.scale.set(1.12, 0.68, 1.24);
    carapace.position.set(0, 2.55, 0.85);
    carapace.castShadow = true;
    this.bodyPivot.add(carapace);

    const caraFur = sampleEllipsoidFur(1.92, 1.15, 2.1, 210, 2.55, 0.85);
    addInstancedFurTufts(this.bodyPivot, caraFur, this.mats.fur, 0.22, 0.44, 0.045);
    this.furCount += caraFur.length;

    // 2. Large Bulbous Furry Abdomen at rear (-Z)
    this.abdomenPivot = new THREE.Group();
    this.abdomenPivot.position.set(0, 2.65, -1.05);
    const abdomen = new THREE.Mesh(new THREE.IcosahedronGeometry(2.35, 1), this.mats.abdomen);
    abdomen.scale.set(1.06, 0.92, 1.32);
    abdomen.position.set(0, 0.35, -2.15);
    abdomen.castShadow = true;
    this.abdomenPivot.add(abdomen);

    // Subtle colored dorsal stripe chevron on abdomen
    const abdBand = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.28, 6, 10, Math.PI), this.mats.band);
    abdBand.position.set(0, 0.55, -2.1);
    abdBand.rotation.x = 0.25;
    this.abdomenPivot.add(abdBand);

    // Thick dense bristling fur coat over the bulbous tarantula abdomen!
    const abdFur = sampleEllipsoidFur(2.45, 2.12, 3.05, 420, 0.35, -2.15);
    addInstancedFurTufts(this.abdomenPivot, abdFur, this.mats.fur, 0.34, 0.68, 0.06);
    this.furCount += abdFur.length;

    // Spinnerets at tail tip
    for (const s of [-0.45, 0.45]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), this.mats.body);
      sp.position.set(s, 0.2, -5.2);
      sp.rotation.x = -Math.PI * 0.42;
      this.abdomenPivot.add(sp);
    }
    this.bodyPivot.add(this.abdomenPivot);

    // 3. Ocular Tubercle with 8 Gleaming Tarantula Eyes (catches cave headlights!)
    const eyeCoords = [
      [-0.36, 3.36, 2.55, 0.16], [ 0.36, 3.36, 2.55, 0.16], // Main anterior median eyes
      [-0.78, 3.24, 2.38, 0.13], [ 0.78, 3.24, 2.38, 0.13], // Anterior lateral eyes
      [-0.24, 3.48, 2.28, 0.10], [ 0.24, 3.48, 2.28, 0.10], // Posterior median
      [-0.64, 3.42, 2.16, 0.11], [ 0.64, 3.42, 2.16, 0.11], // Posterior lateral
    ];
    for (const [ex, ey, ez, er] of eyeCoords) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 7, 5), this.mats.eye);
      eye.position.set(ex, ey, ez);
      this.bodyPivot.add(eye);
    }

    // 4. Articulated Chelicerae & Glossy-Black Curved Venom Fangs!
    this.fangs = [];
    for (const s of [-1, 1]) {
      const chelPivot = new THREE.Group();
      chelPivot.position.set(s * 0.62, 2.25, 2.85);
      const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 4, 6), this.mats.body);
      base.rotation.x = Math.PI * 0.45;
      base.position.set(0, -0.22, 0.35);
      chelPivot.add(base);

      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.20, 1.35, 6), this.mats.fang);
      fang.position.set(-s * 0.08, -0.95, 0.65);
      fang.rotation.x = Math.PI * 0.88;
      fang.rotation.z = s * 0.18;
      chelPivot.add(fang);

      this.bodyPivot.add(chelPivot);
      this.fangs.push({ pivot: chelPivot, side: s });
    }
  }

  _buildLegsAndPedipalps() {
    // 2 Front Fuzzy Pedipalps (feelers flanking the fangs!)
    this.palps = [];
    for (const s of [-1, 1]) {
      const pp = new THREE.Group();
      pp.position.set(s * 1.15, 2.25, 2.45);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 2.2, 6), this.mats.body);
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(s * 0.25, -0.1, 1.1);
      pp.add(seg1);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 6), this.mats.band);
      band.rotation.x = Math.PI / 2;
      band.position.set(s * 0.38, -0.35, 2.1);
      pp.add(band);
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.2, 4, 6), this.mats.body);
      tip.position.set(s * 0.48, -1.05, 2.75);
      tip.rotation.x = 0.55;
      pp.add(tip);
      this.bodyPivot.add(pp);
      this.palps.push({ pivot: pp, side: s });
    }

    // 8 MULTI-JOINTED FURRY TARANTULA LEGS! (~11.5m wide stance so cars can literally race underneath!)
    // Group A (phase 0): L0, R1, L2, R3  |  Group B (phase π): R0, L1, R2, L3
    this.legs = [];
    const rowSpecs = [
      { idx: 0, hipZ:  2.05, baseYaw:  0.62, femurLen: 3.45, tibiaLen: 4.55 }, // Front pair (reaches bold & wide!)
      { idx: 1, hipZ:  1.15, baseYaw:  0.22, femurLen: 3.25, tibiaLen: 4.25 }, // Mid-front
      { idx: 2, hipZ:  0.25, baseYaw: -0.22, femurLen: 3.30, tibiaLen: 4.30 }, // Mid-back
      { idx: 3, hipZ: -0.75, baseYaw: -0.68, femurLen: 3.65, tibiaLen: 4.85 }, // Rear pair (used for urticating hair kick!)
    ];

    for (const row of rowSpecs) {
      for (const side of [1, -1]) {
        const coxaPivot = new THREE.Group();
        coxaPivot.position.set(side * 1.55, 2.30, row.hipZ);

        // Femur Pivot (arches UP steeply like a real tarantula knee!)
        const femurPivot = new THREE.Group();
        coxaPivot.add(femurPivot);

        const femurGeo = new THREE.CylinderGeometry(0.32, 0.42, row.femurLen, 6);
        femurGeo.rotateX(Math.PI / 2);
        femurGeo.translate(0, 0, row.femurLen * 0.5);
        const femurMesh = new THREE.Mesh(femurGeo, this.mats.body);
        femurMesh.castShadow = true;
        femurPivot.add(femurMesh);

        // Distinct colored tarantula knee-band (Patella)!
        const kneeBand = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 5), this.mats.band);
        kneeBand.position.set(0, 0, row.femurLen);
        femurPivot.add(kneeBand);

        // Bristling fur along Femur!
        const fFur = sampleCylinderFur(0.36, row.femurLen, 42);
        addInstancedFurTufts(femurPivot, fFur, this.mats.fur, 0.24, 0.46, 0.042);
        this.furCount += fFur.length;

        // Tibia + Metatarsus + Tarsus Pivot (sweeps steeply DOWN to touch cave floor/wall/ceiling!)
        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, 0, row.femurLen);
        femurPivot.add(kneePivot);

        const tibiaGeo = new THREE.CylinderGeometry(0.18, 0.30, row.tibiaLen, 6);
        tibiaGeo.rotateX(Math.PI / 2);
        tibiaGeo.translate(0, 0, row.tibiaLen * 0.5);
        const tibiaMesh = new THREE.Mesh(tibiaGeo, this.mats.body);
        tibiaMesh.castShadow = true;
        kneePivot.add(tibiaMesh);

        // Second colored metatarsus band + velvety fuzzy tarantula paw (scopula)
        const ankleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.55, 6), this.mats.band);
        ankleBand.rotation.x = Math.PI / 2;
        ankleBand.position.set(0, 0, row.tibiaLen * 0.55);
        kneePivot.add(ankleBand);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 5), this.mats.fur);
        paw.scale.set(1.1, 0.65, 1.4);
        paw.position.set(0, 0, row.tibiaLen);
        kneePivot.add(paw);

        // Bristling fur along Tibia!
        const tFur = sampleCylinderFur(0.24, row.tibiaLen * 0.92, 48);
        addInstancedFurTufts(kneePivot, tFur, this.mats.fur, 0.22, 0.44, 0.038);
        this.furCount += tFur.length;

        // Base yaw points outward from carapace (+X for Left legs, -X for Right legs!)
        const outwardYaw = side > 0 ? (Math.PI * 0.5 - row.baseYaw) : (-Math.PI * 0.5 + row.baseYaw);
        coxaPivot.rotation.y = outwardYaw;

        const tetrapodPhase = ((row.idx + (side < 0 ? 1 : 0)) % 2) * Math.PI + row.idx * 0.14;
        this.bodyPivot.add(coxaPivot);
        this.legs.push({
          idx: row.idx,
          side,
          outwardYaw,
          coxaPivot,
          femurPivot,
          kneePivot,
          phaseOff: tetrapodPhase,
        });
      }
    }
  }

  updateRig(dt, {
    moveSpeed = 0,
    rearUpTarget = 0,
    kickFurTarget = 0,
    fangFlareTarget = 0,
  } = {}) {
    this.rearUp = THREE.MathUtils.lerp(this.rearUp, rearUpTarget, Math.min(1, dt * 5.2));
    this.kickFur = THREE.MathUtils.lerp(this.kickFur, kickFurTarget, Math.min(1, dt * 8.0));
    this.fangFlare = THREE.MathUtils.lerp(this.fangFlare, fangFlareTarget, Math.min(1, dt * 8.0));

    const strideAmp = THREE.MathUtils.smoothstep(moveSpeed, 0.4, 7.0);
    this.gaitPhase = (this.gaitPhase + dt * (1.2 + moveSpeed * 1.15)) % (Math.PI * 2);

    // Threat Rear-Up pitches the entire cephalothorax upward dramatically!
    this.bodyPivot.rotation.x = -this.rearUp * 0.58;
    this.bodyPivot.position.y = this.rearUp * 1.35 + Math.abs(Math.sin(this.gaitPhase * 2)) * 0.10 * strideAmp;
    this.abdomenPivot.rotation.x = this.rearUp * 0.32 + Math.sin(this.gaitPhase * 0.5) * 0.04;

    // Fangs flare wide & strike forward during Threat Rear-Up or Ambush!
    for (const f of this.fangs) {
      f.pivot.rotation.x = -(this.fangFlare * 0.65 + this.rearUp * 0.45);
      f.pivot.rotation.y = f.side * (this.fangFlare * 0.25);
    }

    // Pedipalps tap rhythmically ahead or raise high in threat display!
    for (const p of this.palps) {
      p.pivot.rotation.x = -this.rearUp * 0.65 + Math.sin(this.gaitPhase * 2 + p.side) * 0.16;
    }

    // Grounded Alternating Tetrapod 8-Leg Crawl + Hind-Leg Urticating Fur Kick!
    const swingFrac = 0.45;
    for (const leg of this.legs) {
      const u = (((this.gaitPhase + leg.phaseOff) / (Math.PI * 2)) % 1 + 1) % 1;
      let lift = 0;
      let stride = 0;
      if (u < swingFrac) {
        const s = u / swingFrac;
        lift = Math.sin(s * Math.PI);
        stride = -1 + 2 * (s * s * (3 - 2 * s));
      } else {
        const s = (u - swingFrac) / (1 - swingFrac);
        lift = 0;
        stride = 1 - 2 * s;
      }

      // Base arched tarantula knee posture: femur rises UP (-0.56 rad), knee bends steeply DOWN (+1.48 rad)!
      let yawOff = -leg.side * stride * 0.26 * strideAmp;
      let femurPitch = -0.56 - lift * 0.34 * strideAmp;
      let kneePitch = 1.48 - lift * 0.24 * strideAmp;

      // Front pair lifts dramatically high into the air during Threat Rear-Up!
      if (leg.idx === 0 && this.rearUp > 0.05) {
        femurPitch -= this.rearUp * 0.62;
        kneePitch -= this.rearUp * 0.65;
        yawOff += leg.side * this.rearUp * 0.28;
      }
      // Rear pair rapidly kicks across the furry abdomen during Urticating Hair Cloud Barrage!
      if (leg.idx === 3 && this.kickFur > 0.05) {
        const kick = Math.sin(this.gaitPhase * 6.5 + leg.side * 1.4);
        femurPitch = -0.82 + kick * 0.32 * this.kickFur;
        kneePitch = 1.25 - kick * 0.42 * this.kickFur;
        yawOff = -leg.side * (0.45 + kick * 0.25) * this.kickFur;
      }

      leg.coxaPivot.rotation.y = leg.outwardYaw + yawOff;
      leg.femurPivot.rotation.x = femurPitch;
      leg.kneePivot.rotation.x = kneePitch;
    }
  }
}
