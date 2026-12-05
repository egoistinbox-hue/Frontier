// RootField.js — live root entities: growth animation, mesh building, snapping, colliders.
// Owns every root currently in the world. SpawnDirector decides *when/where*; this module
// decides *how a root looks and grows*. Future C++ mirror: RootFieldComponent.

import * as THREE from 'three';
import { generateRootSpec, computeFrames, makeRng } from './RootGenerator.js';

const SIDES = 8;               // radial segments (9 verts with wrap)
const MAX_RINGS = 30;
const HULL_HEIGHT = 1.18;      // [m] segments whose top stays below this can hit the car body
export const SNAP_RADIUS = 0.135; // [m] roots thinner than this snap instead of blocking

let barkTexture = null;
export function getBarkMaterial() {
  if (!barkTexture) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#6d4a2e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { // longitudinal bark streaks + speckle
      const x = Math.random() * 256, y = Math.random() * 256, l = 12 + Math.random() * 60;
      g.strokeStyle = Math.random() > 0.5 ? 'rgba(46,29,16,0.35)' : 'rgba(146,108,70,0.30)';
      g.lineWidth = 1 + Math.random() * 2.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y + l); g.stroke();
    }
    barkTexture = new THREE.CanvasTexture(c);
    barkTexture.wrapS = barkTexture.wrapT = THREE.RepeatWrapping;
  }
  return new THREE.MeshStandardMaterial({
    map: barkTexture, vertexColors: true, roughness: 0.94, metalness: 0.0,
  });
}

const moundGeo = new THREE.SphereGeometry(1, 10, 6);
const moundMat = new THREE.MeshStandardMaterial({ color: 0x4a3421, roughness: 1.0 });
const burlGeo = new THREE.IcosahedronGeometry(1, 1);
const burlMat = new THREE.MeshStandardMaterial({ color: 0x5d3f27, roughness: 0.95 });

class RootInstance {
  constructor(scene, spec, origin, yaw, material, seed) {
    this.spec = spec;
    this.seed = seed;
    this.group = new THREE.Group();
    this.group.position.copy(origin);
    this.group.rotation.y = yaw;
    scene.add(this.group);

    // World-space spine (for colliders) computed once; mesh geometry is local.
    const rot = new THREE.Matrix4().makeRotationY(yaw);
    this.worldSpine = spec.spine.map((p) => p.clone().applyMatrix4(rot).add(origin));
    this.frames = computeFrames(spec.spine);

    this.state = 'warning';            // warning -> growing -> mature ( -> snapped )
    this.age = 0;
    this.warningDur = 0.65;
    this.growDur = 1.15 + (seed % 7) * 0.13;
    this.growLen = 0;                  // [m] currently revealed spine length
    this.broken = false;
    this.snapAnim = 0;
    this.colliders = [];
    this._rebuildColliders();

    // Pre-allocated tube buffers (rebuilt in place while growing — like the reference, but twist-free).
    const verts = MAX_RINGS * (SIDES + 1);
    this.positions = new Float32Array(verts * 3);
    this.colors = new Float32Array(verts * 3);
    const uvs = new Float32Array(verts * 2);
    const idx = [];
    for (let i = 0; i < MAX_RINGS - 1; i++) {
      for (let j = 0; j < SIDES; j++) {
        const a = i * (SIDES + 1) + j, b = a + SIDES + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    for (let i = 0; i < MAX_RINGS; i++)
      for (let j = 0; j <= SIDES; j++) { uvs[(i * (SIDES + 1) + j) * 2] = j / SIDES; uvs[(i * (SIDES + 1) + j) * 2 + 1] = i * 0.55; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.group.add(this.mesh);

    // Base knuckle (burl) + soil mound that heaves up during the warning phase.
    this.burl = new THREE.Mesh(burlGeo, burlMat);
    this.burl.visible = false;
    this.group.add(this.burl);
    this.mound = new THREE.Mesh(moundGeo, moundMat);
    this.mound.scale.set(0.01, 0.01, 0.01);
    this.mound.position.y = -0.06;
    this.group.add(this.mound);

    // Tendrils as small pre-built tubes revealed by scale once the spine passes their attach point.
    this.tendrilMeshes = spec.tendrils.map((t) => {
      const tg = buildStaticTube(t.pts, t.r0, material);
      tg.visible = false;
      this.group.add(tg);
      return { mesh: tg, attachT: t.attachT };
    });
  }

  _rebuildColliders() {
    this.colliders.length = 0;
    if (this.broken) return;
    const s = this.spec, w = this.worldSpine;
    for (let i = 0; i < w.length - 1; i++) {
      const tMid = ((s.cum[i] + s.cum[i + 1]) * 0.5) / s.totalLen;
      const r = s.radiusAt(tMid);
      const yTop = Math.max(w[i].y, w[i + 1].y) + r;
      if (yTop < HULL_HEIGHT && r > 0.05) {
        this.colliders.push({
          x1: w[i].x, z1: w[i].z, x2: w[i + 1].x, z2: w[i + 1].z,
          r, root: this, thin: r < SNAP_RADIUS, d: s.cum[i + 1], // revealed once growth passes this arc length
        });
      }
    }
  }

  // Rebuild tube vertices up to revealed length. Cheap: only while growing.
  _rebuildTube() {
    const s = this.spec, frames = this.frames;
    const reveal = Math.min(this.growLen, s.totalLen);
    // find ring count by arc length
    let rings = 1;
    while (rings < s.spine.length && s.cum[rings] < reveal) rings++;
    rings = Math.min(rings, MAX_RINGS);
    const maturity = 0.45 + 0.55 * Math.min(1, this.age / (this.growDur * 1.6)); // thickens after emergence
    for (let i = 0; i < rings; i++) {
      const d = s.cum[i];
      const t = d / s.totalLen;
      const rib = 1.0 + 0.09 * Math.sin(d * 6.3 + this.seed) + 0.05 * Math.sin(d * 15.7 + this.seed * 2.0);
      const r = s.radiusAt(t) * rib * maturity;
      const c = s.spine[i], N = frames.normals[i], B = frames.binormals[i];
      const ground = Math.max(0, Math.min(1, (c.y + 0.15) / 0.55));       // dark soil staining near ground
      const shade = 0.45 + 0.55 * ground;
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const gnarl = 1.0 + 0.10 * Math.sin(a * 3 + d * 4.0 + this.seed);  // tri-lobed woody cross-section
        const rr = r * gnarl;
        const vi = (i * (SIDES + 1) + j) * 3;
        this.positions[vi]     = c.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * rr;
        this.positions[vi + 1] = c.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * rr;
        this.positions[vi + 2] = c.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * rr;
        this.colors[vi] = shade; this.colors[vi + 1] = shade * 0.92; this.colors[vi + 2] = shade * 0.82;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, (rings - 1) * SIDES * 6));
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }

  update(dt) {
    this.age += dt;
    if (this.state === 'warning') {
      const k = Math.min(1, this.age / this.warningDur);
      const s = 0.55 + 0.5 * Math.sin(k * Math.PI * 3) * (1 - k);   // soil heave tremble
      this.mound.scale.set(1.15 * s + 0.3, 0.34 * s + 0.05, 1.15 * s + 0.3);
      if (k >= 1) { this.state = 'growing'; this.age = 0; this.mesh.visible = true; this.burl.visible = true; }
      return;
    }
    if (this.state === 'growing') {
      const raw = Math.min(1, this.age / this.growDur);
      const ease = 1 - Math.pow(1 - raw, 2.2);                       // fast burst, settling tip
      this.growLen = ease * this.spec.totalLen;
      this._rebuildTube();
      const br = this.spec.baseRadius * (0.5 + 0.5 * raw) * 1.3;
      this.burl.scale.set(br, br * 0.7, br);
      for (const t of this.tendrilMeshes) {
        const on = raw > t.attachT;
        t.mesh.visible = on;
        if (on) { const k = Math.min(1, (raw - t.attachT) * 4); t.mesh.scale.setScalar(0.3 + 0.7 * k); }
      }
      if (raw >= 1) { this.state = 'mature'; this._rebuildTube(); this._rebuildColliders(); }
    } else if (this.state === 'snapped') {
      this.snapAnim += dt;
      const k = Math.min(1, this.snapAnim / 0.55);
      this.group.rotation.x = 0.35 * k;                              // limp tip-over
      this.group.position.y = -0.16 * k;
      if (k >= 1) this.state = 'dead';
    }
  }

  snap() {
    if (this.broken) return;
    this.broken = true;
    this.state = 'snapped';
    this.snapAnim = 0;
    this.colliders.length = 0;
  }

  get alive() { return this.state !== 'dead'; }
  dispose(scene) {
    scene.remove(this.group);
    this.geo.dispose();
    for (const t of this.tendrilMeshes) t.mesh.geometry.dispose();
  }
}

function buildStaticTube(pts, r0, material) {
  const frames = computeFrames(pts);
  const rings = pts.length, pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const r = r0 * (1 - t * 0.8) + 0.008;
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2;
      pos.push(
        pts[i].x + (frames.normals[i].x * Math.cos(a) + frames.binormals[i].x * Math.sin(a)) * r,
        pts[i].y + (frames.normals[i].y * Math.cos(a) + frames.binormals[i].y * Math.sin(a)) * r,
        pts[i].z + (frames.normals[i].z * Math.cos(a) + frames.binormals[i].z * Math.sin(a)) * r);
      col.push(0.5, 0.46, 0.4); uv.push(j / SIDES, i * 0.4);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}

export class RootField {
  constructor(scene) {
    this.scene = scene;
    this.material = getBarkMaterial();
    this.roots = [];
    this.seedCounter = 1234567;
  }

  spawn(kind, x, z, yaw) {
    const rng = makeRng(this.seedCounter += 7919);
    const spec = generateRootSpec(rng, kind);
    const root = new RootInstance(this.scene, spec, new THREE.Vector3(x, 0, z), yaw, this.material, this.seedCounter % 97);
    this.roots.push(root);
    return root;
  }

  spawnTangle(x, z) {
    const arms = 3 + Math.floor(Math.random() * 2);
    const spawned = [];
    for (let i = 0; i < arms; i++) {
      const kind = i === 0 ? 'arc' : 'crawler';
      spawned.push(this.spawn(kind, x + (Math.random() - 0.5) * 1.2, z + (Math.random() - 0.5) * 1.2,
        (i / arms) * Math.PI * 2 + Math.random() * 0.7));
    }
    return spawned;
  }

  update(dt, carZ) {
    for (let i = this.roots.length - 1; i >= 0; i--) {
      const r = this.roots[i];
      r.update(dt);
      if (!r.alive || r.group.position.z > carZ + 42) {  // behind the car: recycle
        r.dispose(this.scene);
        this.roots.splice(i, 1);
      }
    }
  }

  collectColliders(out) {
    out.length = 0;
    for (const r of this.roots) {
      const revealed = r.state === 'mature' ? Infinity : r.growLen;
      for (const c of r.colliders) if (c.d <= revealed) out.push(c);
    }
    return out;
  }

  clearRadius(x, z, radius) {
    for (let i = this.roots.length - 1; i >= 0; i--) {
      const r = this.roots[i];
      if (Math.hypot(r.group.position.x - x, r.group.position.z - z) < radius) {
        r.dispose(this.scene);
        this.roots.splice(i, 1);
      }
    }
  }

  countWithin(x, z, radius, matureOnly = false) {
    let n = 0;
    for (const r of this.roots) {
      if (matureOnly && r.state !== 'mature') continue;
      if (Math.hypot(r.group.position.x - x, r.group.position.z - z) < radius) n++;
    }
    return n;
  }

  get count() { return this.roots.length; }
}
