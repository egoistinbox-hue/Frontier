import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { PUFFER_MESH_MANIFEST } from './PufferMeshManifest.js';

function decodePart(buffer, meta) {
  const qVerts = new Int16Array(buffer, meta.vOff, meta.vCount * 3);
  const indices = new Uint16Array(buffer, meta.iOff, meta.iCount);
  const positions = new Float32Array(meta.vCount * 3);
  const [mx, my, mz] = meta.min;
  const [sx, sy, sz] = meta.span;
  for (let i = 0; i < meta.vCount; i++) {
    positions[i * 3]     = mx + ((qVerts[i * 3] + 32767.0) / 65534.0) * sx;
    positions[i * 3 + 1] = my + ((qVerts[i * 3 + 1] + 32767.0) / 65534.0) * sy;
    positions[i * 3 + 2] = mz + ((qVerts[i * 3 + 2] + 32767.0) / 65534.0) * sz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeVertexNormals();
  return geo;
}

export const PUFFER_ROLE_COLORS = {
  EXPLODE:       { accent: 0xff3b2f, bodyBlue: 0x3b28c9, glow: 0xff4526, label: 'EXPLOSIVE' },
  SMOKE_CLOUD:   { accent: 0x7c4dff, bodyBlue: 0x26547c, glow: 0x62f5c8, label: 'SMOKE CLOUD' },
  SPIKE_BARRAGE: { accent: 0xffc400, bodyBlue: 0x1e60e8, glow: 0xffd233, label: 'SPIKE BARRAGE' },
};

let cachedTemplateGeos = null;

export async function loadPufferGeometries(binUrl = './puffer_meshes.bin?v=20261210a') {
  if (cachedTemplateGeos) return cachedTemplateGeos;
  const resp = await fetch(binUrl);
  if (!resp.ok) throw new Error(`Failed to fetch ${binUrl}: ${resp.status}`);
  const buffer = await resp.arrayBuffer();
  const geos = {};
  for (const [name, meta] of Object.entries(PUFFER_MESH_MANIFEST.parts)) {
    geos[name] = { geo: decodePart(buffer, meta), meta };
  }
  cachedTemplateGeos = geos;
  return geos;
}

/**
 * Instantiates a complete inflatable Puffer Fish Bot from PufferFish.blend with:
 *  - Smooth spherical puff-up inflation (0 -> 1.35)
 *  - 64 erupting metallic barbed defense spines (Fibonacci sphere distribution)
 *  - Expressive glowing robotic optic eyes that telegraph its defense mechanic
 *  - Articulated fluttering pectoral fins, swishing caudal tail fin, and dorsal fin
 */
export function createPufferBotInstance(templateGeos, role = 'SPIKE_BARRAGE') {
  const cfg = PUFFER_ROLE_COLORS[role] || PUFFER_ROLE_COLORS.SPIKE_BARRAGE;

  const mats = {
    pufferCream: new THREE.MeshStandardMaterial({ color: 0xeae2cf, roughness: 0.44, metalness: 0.14, side: THREE.DoubleSide }),
    pufferBlue:  new THREE.MeshStandardMaterial({ color: cfg.bodyBlue, roughness: 0.34, metalness: 0.38, side: THREE.DoubleSide }),
    pufferDark:  new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.38, metalness: 0.68, side: THREE.DoubleSide }),
    eyePupil:    new THREE.MeshStandardMaterial({ color: 0x181d26, roughness: 0.22, metalness: 0.55, side: THREE.DoubleSide }),
    finMembrane: new THREE.MeshStandardMaterial({ color: 0xaad8ff, roughness: 0.32, metalness: 0.18, transparent: true, opacity: 0.84, side: THREE.DoubleSide }),
    eyeGlow:     new THREE.MeshStandardMaterial({ color: cfg.glow, emissive: cfg.glow, emissiveIntensity: 1.8, roughness: 0.12 }),
    spineMetal:  new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.22, metalness: 0.88 }),
    spineTip:    new THREE.MeshStandardMaterial({ color: cfg.accent, emissive: cfg.accent, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 }),
  };

  const root = new THREE.Group();
  root.name = `PufferBot_${role}`;

  // Inflatable core group (scales radially into a giant spherical pressure globe!)
  const inflateGroup = new THREE.Group();
  root.add(inflateGroup);

  const P = PUFFER_MESH_MANIFEST.pivots;
  const finPecL = new THREE.Group(); finPecL.position.set(...P.finPecL); inflateGroup.add(finPecL);
  const finPecR = new THREE.Group(); finPecR.position.set(...P.finPecR); inflateGroup.add(finPecR);
  const finTail = new THREE.Group(); finTail.position.set(...P.finTail); inflateGroup.add(finTail);
  const finDorsal = new THREE.Group(); finDorsal.position.set(...P.finDorsal); inflateGroup.add(finDorsal);

  const pivots = { root: inflateGroup, finPecL, finPecR, finTail, finDorsal };
  for (const [name, { geo, meta }] of Object.entries(templateGeos)) {
    const mesh = new THREE.Mesh(geo, mats[meta.mat] || mats.pufferCream);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivots[meta.pivotKey].add(mesh);
  }

  // Expressive Glowing Robotic Optic Lenses positioned directly in the sculpted eye sockets!
  const eyeGeo = new THREE.SphereGeometry(0.165, 14, 12);
  const irisRingGeo = new THREE.TorusGeometry(0.145, 0.025, 8, 18);
  for (const sx of [-0.27, 0.27]) {
    const eye = new THREE.Mesh(eyeGeo, mats.eyeGlow);
    eye.position.set(sx, 0.16, 0.88);
    inflateGroup.add(eye);
    const ring = new THREE.Mesh(irisRingGeo, mats.pufferDark);
    ring.position.set(sx, 0.16, 0.99);
    ring.rotation.y = sx > 0 ? 0.25 : -0.25;
    inflateGroup.add(ring);
  }

  // 64 Erupting Metallic Barbed Defensive Spines distributed evenly over the puffer ellipsoid!
  const spineGroup = new THREE.Group();
  inflateGroup.add(spineGroup);
  const spineShaftGeo = new THREE.ConeGeometry(0.048, 0.56, 6);
  spineShaftGeo.translate(0, 0.28, 0);
  const spineTipGeo = new THREE.ConeGeometry(0.032, 0.22, 6);
  spineTipGeo.translate(0, 0.62, 0);

  const spines = [];
  const spineCount = 64;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const upAxis = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < spineCount; i++) {
    const y = 1 - (i / (spineCount - 1)) * 2;
    const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const nx = Math.cos(theta) * rAtY;
    const ny = y;
    const nz = Math.sin(theta) * rAtY;

    // Keep face/eyes/mouth clear so the puffer's face stays iconic & readable!
    if (nz > 0.72 && Math.abs(nx) < 0.55 && ny > -0.25 && ny < 0.55) continue;

    const dir = new THREE.Vector3(nx, ny, nz).normalize();
    const sPivot = new THREE.Group();
    // Ellipsoid surface anchor matching PufferFish.blend body bounds (0.50, 0.43, 1.02)
    sPivot.position.set(nx * 0.46, ny * 0.40, nz * 0.88);
    sPivot.quaternion.setFromUnitVectors(upAxis, dir);

    const shaft = new THREE.Mesh(spineShaftGeo, mats.spineMetal);
    const tip = new THREE.Mesh(spineTipGeo, mats.spineTip);
    sPivot.add(shaft, tip);
    spineGroup.add(sPivot);

    spines.push({ pivot: sPivot, dir, basePos: sPivot.position.clone() });
  }

  // Ground danger pulse ring under each puffer bot
  const dangerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.5, 32),
    new THREE.MeshBasicMaterial({ color: cfg.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
  );
  dangerRing.rotation.x = -Math.PI / 2;
  root.add(dangerRing);

  return {
    root,
    inflateGroup,
    finPecL,
    finPecR,
    finTail,
    finDorsal,
    spines,
    spineGroup,
    dangerRing,
    mats,
    role,
    swimPhase: Math.random() * Math.PI * 2,
    inflation: 0,
    setRole(newRole) {
      this.role = newRole;
      const c = PUFFER_ROLE_COLORS[newRole] || PUFFER_ROLE_COLORS.SPIKE_BARRAGE;
      mats.pufferBlue.color.setHex(c.bodyBlue);
      mats.eyeGlow.color.setHex(c.glow);
      mats.eyeGlow.emissive.setHex(c.glow);
      mats.spineTip.color.setHex(c.accent);
      mats.spineTip.emissive.setHex(c.accent);
      dangerRing.material.color.setHex(c.accent);
    },
    updateAnim(dt, targetInflation, alertLevel = 0, spinesRetracted = false) {
      this.swimPhase += dt * (4.2 + alertLevel * 5.0);
      const k = 1 - Math.exp(-dt * 7.5);
      this.inflation += (targetInflation - this.inflation) * k;
      const inf = this.inflation;

      // TRUE PUFFER BALLOON INFLATION: widens X & Y dramatically into a massive spherical globe!
      const sx = 1.0 + inf * 1.48;
      const sy = 1.0 + inf * 1.56;
      const sz = 1.0 + inf * 0.54;
      const shake = alertLevel > 0.55 ? (Math.sin(this.swimPhase * 9.0) * 0.08 * alertLevel) : 0;
      inflateGroup.scale.set(sx + shake, sy - shake, sz + shake * 0.5);

      // Erupt all 64 metallic spines straight outward as the puffer inflates!
      const spineScale = spinesRetracted ? 0.08 : (0.16 + inf * 1.15);
      for (const sp of spines) {
        sp.pivot.scale.set(0.65 + inf * 0.45, spineScale, 0.65 + inf * 0.45);
      }

      // Fluttering pectoral fins & swishing tail
      const pecBeat = Math.sin(this.swimPhase * 2.4) * (0.45 + alertLevel * 0.35);
      finPecL.rotation.set(0.15, -0.35 + pecBeat, 0.2 + pecBeat * 0.4);
      finPecR.rotation.set(0.15, +0.35 - pecBeat, -0.2 - pecBeat * 0.4);
      finTail.rotation.y = Math.sin(this.swimPhase * 1.6) * (0.38 - inf * 0.16);
      finDorsal.rotation.z = Math.sin(this.swimPhase * 1.8) * 0.24;

      // Warning pulse on eyes + body glow when about to explode / fire!
      const pulse = 0.5 + 0.5 * Math.sin(this.swimPhase * 4.5);
      mats.eyeGlow.emissiveIntensity = 1.6 + alertLevel * (2.6 + pulse * 2.2);
      if (this.role === 'EXPLODE' && alertLevel > 0.3) {
        mats.pufferCream.emissive.setHex(0xff2a00);
        mats.pufferCream.emissiveIntensity = alertLevel * pulse * 1.4;
      } else {
        mats.pufferCream.emissive.setHex(0x000000);
        mats.pufferCream.emissiveIntensity = 0;
      }

      // Danger radius ring projected onto causeway below
      dangerRing.position.y = -this.root.position.y + 0.14;
      const ringS = 1.0 + inf * 2.6 + alertLevel * pulse * 0.65;
      dangerRing.scale.setScalar(ringS);
      dangerRing.material.opacity = 0.18 + alertLevel * 0.58;
    },
  };
}
