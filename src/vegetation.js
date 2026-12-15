// vegetation.js — The swamp's flora, all procedurally modeled:
//  - Giant buttressed cypress trees (custom lathe trunk + extruded root fins
//    + recursive bare limbs) in several seeded variants, instanced.
//  - Dead snags, cypress knees, stumps, logs, rocks.
//  - Hanging moss, leaf clusters, reeds, grass (wind-swayed via shader).
//  - Lily pads with flowers, bioluminescent spore-bloom mushrooms.
// Placement is seeded and terrain-aware; solid objects register colliders.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, SimplexNoise, clamp, lerp } from './rng.js';
import { WATER_LEVEL } from './terrain.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function toNonIndexed(geo) {
  return geo.index ? geo.toNonIndexed() : geo;
}

function addVertexColors(geo, noise, base, top, wetY) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(base), cTop = new THREE.Color(top);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = clamp(y / Math.max(wetY, 0.001), 0, 1);
    c.copy(cBase).lerp(cTop, t);
    const n = 0.78 + 0.44 * (0.5 + 0.5 * noise.noise2D(x * 0.35 + 7, z * 0.35 + y * 0.2));
    colors[i * 3] = c.r * n;
    colors[i * 3 + 1] = c.g * n;
    colors[i * 3 + 2] = c.b * n;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function branchGeo(from, to, r0, r1) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 7, 1);
  geo.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  geo.applyQuaternion(q);
  geo.translate(from.x, from.y, from.z);
  return geo;
}

function growBranch(rng, geos, tips, from, dir, len, rad, depth) {
  const end = from.clone().addScaledVector(dir, len);
  geos.push(branchGeo(from, end, rad, rad * 0.58));
  if (depth === 0) { tips.push(end); return; }
  const n = rng.int(2, 3);
  for (let i = 0; i < n; i++) {
    const axis = V3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
    const nd = dir.clone().applyAxisAngle(axis, rng.range(0.35, 0.85)).normalize();
    if (nd.y < -0.3) nd.y = Math.abs(nd.y) * 0.5;
    growBranch(rng, geos, tips, end, nd, len * rng.range(0.55, 0.8), rad * 0.62, depth - 1);
  }
}

// Lathe-style trunk with noise displacement and a flared, finned base.
function buildTrunk(rng, noise, H, R, fins) {
  const radial = 16, segs = 12;
  const positions = [], uvs = [], indices = [];
  for (let iy = 0; iy <= segs; iy++) {
    const t = iy / segs, y = t * H;
    const taper = Math.pow(1 - t, 0.78);
    const flare = Math.exp(-t * 5.2) * R * 1.15;
    for (let ir = 0; ir <= radial; ir++) {
      const th = (ir / radial) * Math.PI * 2;
      let r = R * taper + flare * (0.72 + 0.28 * Math.cos(th * fins));
      r *= 1 + 0.13 * noise.noise2D(Math.cos(th) * 1.6 + 9, y * 0.12 + Math.sin(th) * 1.6);
      positions.push(Math.cos(th) * r, y, Math.sin(th) * r);
      uvs.push((ir / radial) * 2, t * 3);
    }
  }
  for (let iy = 0; iy < segs; iy++) {
    for (let ir = 0; ir < radial; ir++) {
      const a = iy * (radial + 1) + ir, b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFin(rng, noise, len, hgt, thick) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.quadraticCurveTo(len * 0.62, hgt * 0.94, len * 0.05, hgt);
  shape.lineTo(0, hgt * 0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45,
    bevelSize: thick * 0.45, bevelSegments: 1, steps: 4, curveSegments: 6,
  });
  geo.translate(0, 0, -thick / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise.noise2D(x * 0.8 + 3, y * 0.8 + z * 0.5) * 0.05;
    p.setXYZ(i, x + n, y, z + n * 0.7);
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.55, uv.getY(i) * 0.55);
  geo.computeVertexNormals();
  return geo;
}

export function buildButtressTree(rng, opts) {
  const noise = new SimplexNoise(rng.fork());
  const { H, R, fins } = opts;
  const geos = [];
  const tips = [];
  geos.push(buildTrunk(rng, noise, H, R, fins));
  const phase = rng.next() * Math.PI * 2;
  for (let f = 0; f < fins; f++) {
    const ang = phase + (f / fins) * Math.PI * 2 + rng.range(-0.12, 0.12);
    const fin = buildFin(rng, noise, R * rng.range(2.3, 3.3), H * rng.range(0.16, 0.26), R * 0.3);
    fin.rotateY(-ang);
    fin.translate(0, -0.15, 0);
    geos.push(fin);
  }
  // Primary limbs from the crown.
  const limbs = rng.int(4, 6);
  for (let i = 0; i < limbs; i++) {
    const ang = (i / limbs) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const dir = V3(Math.cos(ang) * rng.range(0.5, 0.9), rng.range(0.35, 0.75), Math.sin(ang) * rng.range(0.5, 0.9)).normalize();
    growBranch(rng, geos, tips, V3(0, H * rng.range(0.88, 0.97), 0), dir, H * rng.range(0.22, 0.32), R * 0.34, 2);
  }
  const merged = mergeGeometries(geos.map(toNonIndexed), false);
  addVertexColors(merged, noise, 0x2c2114, 0x6a5638, H * 0.45);
  return { geometry: merged, tips, H, R };
}

export function buildSnag(rng, opts) {
  const noise = new SimplexNoise(rng.fork());
  const { H, R } = opts;
  const geos = [];
  const tips = [];
  geos.push(buildTrunk(rng, noise, H, R, rng.int(3, 4)));
  const limbs = rng.int(5, 8);
  for (let i = 0; i < limbs; i++) {
    const ang = rng.next() * Math.PI * 2;
    const dir = V3(Math.cos(ang) * rng.range(0.4, 1), rng.range(-0.1, 0.8), Math.sin(ang) * rng.range(0.4, 1)).normalize();
    growBranch(rng, geos, tips, V3(0, H * rng.range(0.55, 0.95), 0), dir, H * rng.range(0.18, 0.3), R * 0.3, 2);
  }
  const merged = mergeGeometries(geos.map(toNonIndexed), false);
  addVertexColors(merged, noise, 0x3a332a, 0x7a6f5c, H * 0.4);
  merged.rotateZ(rng.range(-0.06, 0.06));
  return { geometry: merged, tips, H, R };
}

function kneeGeometry(noise) {
  const geo = new THREE.ConeGeometry(0.17, 1.2, 8, 5);
  geo.translate(0, 0.6, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.28 * noise.noise2D(x * 9 + 4, y * 7 + z * 9);
    p.setXYZ(i, x * n + y * y * 0.1, y, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function rockGeometry(noise) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.34 * noise.noise2D(x * 1.8 + 11, (y + z) * 1.8);
    p.setXYZ(i, x * n, y * n * 0.72, z * n);
  }
  geo.computeVertexNormals();
  addVertexColors(geo, noise, 0x4a4a42, 0x8a8a7c, 0.4);
  return geo;
}

function crossedPlanes(w, h, tex) {
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const b = a.clone();
  b.rotateY(Math.PI / 2);
  return mergeGeometries([a, b], false);
}

export class Vegetation {
  constructor(scene, terrain, grid, textures, seed, density = 1) {
    this.terrain = terrain;
    this.grid = grid;
    this.sway = { uTime: { value: 0 }, uWind: { value: 0.5 } };
    this.lilyPads = [];
    this.mushrooms = [];
    this.treePositions = [];
    this.group = new THREE.Group();
    this.group.name = 'vegetation';
    const rng = new RNG(seed ^ 0x51ab3);
    const noise = new SimplexNoise(rng.fork());
    this._buildTrees(rng, noise, textures, density);
    this._buildKnees(rng, noise, textures, density);
    this._buildGroundCover(rng, noise, textures, density);
    this._buildPads(rng, textures, density);
    this._buildRocksStumpsLogs(rng, noise, textures, density);
    this._buildMushrooms(rng, textures, density);
    scene.add(this.group);
  }

  _swayMaterial(mat, factorExpr) {
    const sway = this.sway;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sway.uTime;
      shader.uniforms.uWind = sway.uWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3][0] * 1.71 + instanceMatrix[3][2] * 2.33;
            float swayF = ${factorExpr};
            transformed.x += sin(uTime * 1.15 + ph) * uWind * 0.20 * swayF;
            transformed.z += cos(uTime * 0.9 + ph * 1.31) * uWind * 0.14 * swayF;
          #endif
        `);
    };
    return mat;
  }

  _buildTrees(rng, noise, textures, density) {
    const terrain = this.terrain;
    const variants = [];
    for (let i = 0; i < 5; i++) {
      variants.push(buildButtressTree(rng.fork(), {
        H: rng.range(15, 25), R: rng.range(1.1, 1.7), fins: rng.int(5, 8),
      }));
    }
    const snags = [];
    for (let i = 0; i < 3; i++) {
      snags.push(buildSnag(rng.fork(), { H: rng.range(9, 16), R: rng.range(0.5, 0.85) }));
    }
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark, vertexColors: true, roughness: 0.96, metalness: 0,
    });
    const snagMat = new THREE.MeshStandardMaterial({
      map: textures.bark, vertexColors: true, roughness: 1.0, metalness: 0, color: 0xb8b0a0,
    });

    // Placement: cypress giants stand in shallow water near banks.
    const target = Math.round(46 * density);
    const placed = [];
    const spawn = terrain.spawn;
    const tryPlace = (x, z) => {
      const h = terrain.getHeight(x, z);
      if (h < -1.05 || h > 1.7) return false;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 10) return false;
      if (Math.hypot(x - terrain.gatorHole.x, z - terrain.gatorHole.z) < 11) return false;
      for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < 8.5) return false;
      return true;
    };
    // Two hero trees framing the spawn view (matches the reference composition).
    const fwd = V3(-Math.sin(spawn.yaw), 0, -Math.cos(spawn.yaw));
    const right = V3(-fwd.z, 0, fwd.x);
    const heroSpots = [
      { x: spawn.x + fwd.x * 24 + right.x * 11, z: spawn.z + fwd.z * 24 + right.z * 11, s: 1.35 },
      { x: spawn.x + fwd.x * 27 - right.x * 13, z: spawn.z + fwd.z * 27 - right.z * 13, s: 1.45 },
      { x: spawn.x + fwd.x * 40 + right.x * 4, z: spawn.z + fwd.z * 40 + right.z * 4, s: 1.2 },
    ];
    for (const hs of heroSpots) {
      // Keep hero trees out of the alligator's hole.
      const hd = Math.hypot(hs.x - terrain.gatorHole.x, hs.z - terrain.gatorHole.z);
      if (hd < 14) {
        const push = (14 - hd) + 2;
        hs.x += (hs.x - terrain.gatorHole.x) / Math.max(hd, 0.001) * push;
        hs.z += (hs.z - terrain.gatorHole.z) / Math.max(hd, 0.001) * push;
      }
      placed.push({ x: hs.x, z: hs.z, s: hs.s, hero: true });
    }
    let attempts = 0;
    while (placed.length < target && attempts < 4000) {
      attempts++;
      const a = rng.next() * Math.PI * 2;
      const r = Math.sqrt(rng.next()) * 116;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (tryPlace(x, z)) placed.push({ x, z, s: rng.range(0.85, 1.4) });
    }

    const leafMat = this._swayMaterial(new THREE.MeshStandardMaterial({
      map: textures.leaf, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1,
    }), '0.4');
    const leafGeo = crossedPlanes(2.4, 2.4, textures.leaf);
    const leafXforms = [];
    const mossXforms = [];

    const buckets = new Map(); // variant index -> [{x,z,s,rot}]
    placed.forEach((p, i) => {
      const vi = i % variants.length;
      if (!buckets.has(vi)) buckets.set(vi, []);
      buckets.get(vi).push(p);
      const v = variants[vi];
      this.treePositions.push({ x: p.x, z: p.z, H: v.H * p.s, R: v.R * p.s });
      this.grid.add(p.x, p.z, v.R * p.s * 1.9);
      // Leaf clusters at branch tips.
      const rot = rng.next() * Math.PI * 2;
      const m = new THREE.Matrix4().compose(
        V3(p.x, terrain.getHeight(p.x, p.z) - 0.2, p.z),
        new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rot),
        V3(p.s, p.s, p.s));
      for (const tip of v.tips) {
        if (!rng.chance(0.55)) continue;
        const tw = tip.clone().applyMatrix4(m);
        leafXforms.push({
          pos: tw, rot: rng.next() * Math.PI * 2, s: rng.range(0.8, 1.7) * p.s,
        });
      }
      // Hanging moss under the canopy.
      const mossN = Math.round(rng.range(10, 18) * density) + 4;
      for (let k = 0; k < mossN; k++) {
        const ox = rng.gaussian() * v.R * p.s * 1.9;
        const oz = rng.gaussian() * v.R * p.s * 1.9;
        mossXforms.push({
          x: p.x + ox, z: p.z + oz,
          y: terrain.getHeight(p.x, p.z) + v.H * p.s * rng.range(0.55, 0.85),
          len: rng.range(1.4, 4.2) * p.s, rot: rng.next() * Math.PI * 2,
        });
      }
    });

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (const [vi, list] of buckets) {
      const v = variants[vi];
      const im = new THREE.InstancedMesh(v.geometry, barkMat, list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, terrain.getHeight(p.x, p.z) - 0.25, p.z);
        dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        color.setScalar(rng.range(0.82, 1.08));
        im.setColorAt(i, color);
      });
      im.castShadow = true; im.receiveShadow = true;
      im.name = 'cypress';
      this.group.add(im);
    }

    // Snags.
    const snagCount = Math.round(13 * density);
    const snagList = [];
    attempts = 0;
    while (snagList.length < snagCount && attempts < 1500) {
      attempts++;
      const x = rng.range(-112, 112), z = rng.range(-112, 112);
      const h = terrain.getHeight(x, z);
      if (h < -1.4 || h > 2.2) continue;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 8) continue;
      if (snagList.some(p => Math.hypot(x - p.x, z - p.z) < 9)) continue;
      snagList.push({ x, z, s: rng.range(0.8, 1.3) });
    }
    const snagBuckets = new Map();
    snagList.forEach((p, i) => {
      const vi = i % snags.length;
      if (!snagBuckets.has(vi)) snagBuckets.set(vi, []);
      snagBuckets.get(vi).push(p);
      this.grid.add(p.x, p.z, snags[vi].R * p.s * 1.6);
    });
    for (const [vi, list] of snagBuckets) {
      const im = new THREE.InstancedMesh(snags[vi].geometry, snagMat, list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, terrain.getHeight(p.x, p.z) - 0.2, p.z);
        dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.castShadow = true; im.receiveShadow = true;
      im.name = 'snag';
      this.group.add(im);
    }

    // Leaf cluster instances.
    if (leafXforms.length) {
      const im = new THREE.InstancedMesh(leafGeo, leafMat, leafXforms.length);
      leafXforms.forEach((L, i) => {
        dummy.position.copy(L.pos);
        dummy.rotation.set(rng.range(-0.3, 0.3), L.rot, rng.range(-0.3, 0.3));
        dummy.scale.setScalar(L.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.castShadow = true;
      im.name = 'canopy';
      this.group.add(im);
    }

    // Hanging moss: plane with top pivot, shader bends the free end.
    const mossGeo = new THREE.PlaneGeometry(0.5, 1);
    mossGeo.translate(0, -0.5, 0);
    const mossMat = this._swayMaterial(new THREE.MeshStandardMaterial({
      map: textures.moss, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1,
    }), '(-position.y)');
    if (mossXforms.length) {
      const im = new THREE.InstancedMesh(mossGeo, mossMat, mossXforms.length);
      mossXforms.forEach((M, i) => {
        dummy.position.set(M.x, M.y, M.z);
        dummy.rotation.set(0, M.rot, 0);
        dummy.scale.set(1, M.len, 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.name = 'moss';
      this.group.add(im);
    }
  }

  _buildKnees(rng, noise, textures, density) {
    const terrain = this.terrain;
    const geo = kneeGeometry(noise);
    const mat = new THREE.MeshStandardMaterial({
      map: textures.bark, color: 0x9a8a6a, roughness: 0.9,
    });
    const spots = [];
    const centers = [];
    let attempts = 0;
    while (centers.length < 44 && attempts < 2000) {
      attempts++;
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      const h = terrain.getHeight(x, z);
      if (h > -1.5 && h < -0.05) centers.push({ x, z });
    }
    for (const c of centers) {
      const n = rng.int(6, 16);
      for (let i = 0; i < n; i++) {
        spots.push({ x: c.x + rng.gaussian() * 2.6, z: c.z + rng.gaussian() * 2.6, s: rng.range(0.55, 1.5) });
      }
    }
    const singles = Math.round(120 * density);
    for (let i = 0; i < singles; i++) {
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      const h = terrain.getHeight(x, z);
      if (h > -1.5 && h < -0.05) spots.push({ x, z, s: rng.range(0.5, 1.3) });
    }
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const dummy = new THREE.Object3D();
    spots.forEach((s, i) => {
      dummy.position.set(s.x, terrain.getHeight(s.x, s.z) - 0.06, s.z);
      dummy.rotation.set(rng.range(-0.08, 0.08), rng.next() * Math.PI * 2, rng.range(-0.08, 0.08));
      dummy.scale.set(s.s, s.s * rng.range(0.8, 1.4), s.s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (s.s > 1.2) this.grid.add(s.x, s.z, 0.3 * s.s);
    });
    im.castShadow = true; im.receiveShadow = true;
    im.name = 'knees';
    this.group.add(im);
  }

  _buildGroundCover(rng, noise, textures, density) {
    const terrain = this.terrain;
    const dummy = new THREE.Object3D();
    const makeCover = (tex, w, h, count, hMin, hMax, swayFactor, name) => {
      const geo = crossedPlanes(w, h, tex);
      const mat = this._swayMaterial(new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 1,
      }), swayFactor);
      const spots = [];
      let attempts = 0;
      while (spots.length < count && attempts < count * 14) {
        attempts++;
        const x = rng.range(-118, 118), z = rng.range(-118, 118);
        const hh = terrain.getHeight(x, z);
        if (hh < hMin || hh > hMax) continue;
        if (terrain.moisture(x, z) < 0.35 && rng.chance(0.6)) continue;
        spots.push({ x, z, h: hh });
      }
      const im = new THREE.InstancedMesh(geo, mat, spots.length);
      spots.forEach((s, i) => {
        dummy.position.set(s.x, s.h - 0.04, s.z);
        dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
        dummy.scale.setScalar(rng.range(0.7, 1.5));
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.name = name;
      this.group.add(im);
    };
    makeCover(textures.reed, 0.6, 1.5, Math.round(1250 * density), -0.7, 0.9, '(position.y / 1.5)', 'reeds');
    makeCover(textures.grass, 0.55, 0.7, Math.round(750 * density), -0.3, 1.6, '(position.y / 0.7)', 'grass');
  }

  _buildPads(rng, textures, density) {
    const terrain = this.terrain;
    const shape = new THREE.Shape();
    const notch = 0.42;
    shape.absarc(0, 0, 0.5, notch, Math.PI * 2 - notch, false);
    shape.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(shape, 20);
    geo.rotateX(-Math.PI / 2);
    const sway = this.sway;
    const mat = new THREE.MeshStandardMaterial({ map: textures.lily, roughness: 0.55 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sway.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3][0] * 1.71 + instanceMatrix[3][2] * 2.33;
            transformed.y += sin(uTime * 0.8 + ph) * 0.02;
          #endif
        `);
    };
    const count = Math.round(240 * density);
    const spots = [];
    let attempts = 0;
    while (spots.length < count && attempts < count * 20) {
      attempts++;
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      if (terrain.getHeight(x, z) < -0.35) spots.push({ x, z });
    }
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const dummy = new THREE.Object3D();
    spots.forEach((s, i) => {
      dummy.position.set(s.x, WATER_LEVEL + 0.02, s.z);
      dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
      dummy.scale.setScalar(rng.range(0.7, 1.5));
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      this.lilyPads.push(V3(s.x, WATER_LEVEL + 0.05, s.z));
    });
    im.name = 'lilyPads';
    this.group.add(im);
    // A few flowers.
    const flowerGeo = new THREE.IcosahedronGeometry(0.1, 0);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xe8a8c8, emissive: 0x8a4060, emissiveIntensity: 0.5, roughness: 0.6,
    });
    const flowerSpots = spots.filter(() => rng.chance(0.16));
    if (flowerSpots.length) {
      const fim = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
      flowerSpots.forEach((s, i) => {
        dummy.position.set(s.x, WATER_LEVEL + 0.09, s.z);
        dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
        dummy.scale.setScalar(rng.range(0.7, 1.2));
        dummy.updateMatrix();
        fim.setMatrixAt(i, dummy.matrix);
      });
      fim.name = 'lilyFlowers';
      this.group.add(fim);
    }
  }

  _buildRocksStumpsLogs(rng, noise, textures, density) {
    const terrain = this.terrain;
    const dummy = new THREE.Object3D();
    // Rocks.
    const rockGeo = rockGeometry(noise);
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const rockSpots = [];
    let attempts = 0;
    while (rockSpots.length < Math.round(120 * density) && attempts < 3000) {
      attempts++;
      const x = rng.range(-118, 118), z = rng.range(-118, 118);
      const h = terrain.getHeight(x, z);
      if (h < -1.8 || h > 3.2) continue;
      rockSpots.push({ x, z, h, s: rng.range(0.25, 2.1) });
    }
    const rim = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
    rockSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.h + s.s * 0.1, s.z);
      dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      rim.setMatrixAt(i, dummy.matrix);
      if (s.s > 0.75) this.grid.add(s.x, s.z, s.s * 0.85);
    });
    rim.castShadow = true; rim.receiveShadow = true;
    rim.name = 'rocks';
    this.group.add(rim);

    const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.97 });
    const ringMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.85 });
    // Stumps.
    const stumpGeo = new THREE.CylinderGeometry(0.5, 0.68, 0.85, 11);
    const stumpSpots = [];
    attempts = 0;
    while (stumpSpots.length < Math.round(34 * density) && attempts < 2000) {
      attempts++;
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      const h = terrain.getHeight(x, z);
      if (h < -0.5 || h > 1.9) continue;
      stumpSpots.push({ x, z, h, s: rng.range(0.7, 1.5) });
    }
    const sim = new THREE.InstancedMesh(stumpGeo, [barkMat, ringMat, barkMat], stumpSpots.length);
    stumpSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.h + 0.3 * s.s, s.z);
      dummy.rotation.set(0, rng.next() * Math.PI * 2, 0);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      sim.setMatrixAt(i, dummy.matrix);
      this.grid.add(s.x, s.z, 0.62 * s.s);
    });
    sim.castShadow = true; sim.receiveShadow = true;
    sim.name = 'stumps';
    this.group.add(sim);
    // Logs half-sunk in the shallows.
    const logGeo = new THREE.CylinderGeometry(0.34, 0.34, 3.4, 9);
    logGeo.rotateZ(Math.PI / 2);
    const logSpots = [];
    attempts = 0;
    while (logSpots.length < Math.round(20 * density) && attempts < 2000) {
      attempts++;
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      const h = terrain.getHeight(x, z);
      if (h < -1.0 || h > -0.15) continue;
      logSpots.push({ x, z, rot: rng.next() * Math.PI * 2, s: rng.range(0.8, 1.4) });
    }
    const lim = new THREE.InstancedMesh(logGeo, [barkMat, ringMat, barkMat], logSpots.length);
    logSpots.forEach((s, i) => {
      dummy.position.set(s.x, WATER_LEVEL - 0.08, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      lim.setMatrixAt(i, dummy.matrix);
      const ax = Math.cos(s.rot), az = -Math.sin(s.rot);
      this.grid.add(s.x + ax * 1.1 * s.s, s.z + az * 1.1 * s.s, 0.45 * s.s);
      this.grid.add(s.x - ax * 1.1 * s.s, s.z - az * 1.1 * s.s, 0.45 * s.s);
    });
    lim.castShadow = true; lim.receiveShadow = true;
    lim.name = 'logs';
    this.group.add(lim);
  }

  _buildMushrooms(rng, textures, density) {
    const terrain = this.terrain;
    const dummy = new THREE.Object3D();
    const stemGeo = new THREE.CylinderGeometry(0.05, 0.09, 0.42, 6);
    stemGeo.translate(0, 0.21, 0);
    const capGeo = new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    capGeo.translate(0, 0.4, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xc8d4b8, roughness: 0.8 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x2a5a4c, emissive: 0x63e6c8, emissiveIntensity: 1.7, roughness: 0.5,
    });
    const spots = [];
    let attempts = 0;
    while (spots.length < Math.round(54 * density) && attempts < 2500) {
      attempts++;
      const x = rng.range(-115, 115), z = rng.range(-115, 115);
      const h = terrain.getHeight(x, z);
      if (h < -0.25 || h > 1.5) continue;
      spots.push({ x, z, h, s: rng.range(0.7, 1.6) });
    }
    const stemIm = new THREE.InstancedMesh(stemGeo, stemMat, spots.length);
    const capIm = new THREE.InstancedMesh(capGeo, capMat, spots.length);
    const glowMat = new THREE.SpriteMaterial({
      map: textures.glow, color: 0x8ff0d8, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.h, s.z);
      dummy.rotation.set(rng.range(-0.15, 0.15), rng.next() * Math.PI * 2, rng.range(-0.15, 0.15));
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      stemIm.setMatrixAt(i, dummy.matrix);
      capIm.setMatrixAt(i, dummy.matrix);
      const spr = new THREE.Sprite(glowMat.clone());
      spr.position.set(s.x, s.h + 0.5 * s.s, s.z);
      spr.scale.setScalar(1.1 * s.s);
      this.group.add(spr);
      this.mushrooms.push({ pos: V3(s.x, s.h + 0.4, s.z), touched: false, sprite: spr });
    });
    stemIm.name = 'mushroomStems';
    capIm.name = 'mushroomCaps';
    this.group.add(stemIm, capIm);
  }

  update(t, windAmp) {
    this.sway.uTime.value = t;
    this.sway.uWind.value = windAmp;
  }
}
