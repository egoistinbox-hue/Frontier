import * as THREE from 'three';
import { makeWakeTexture } from './textures.js';

// Animated storm ocean (CPU vertex waves, flat-shaded facets)
export function createOcean() {
  const size = 700, segs = 120;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    base[i * 2] = pos.getX(i);
    base[i * 2 + 1] = pos.getZ(i);
  }
  const mat = new THREE.MeshStandardMaterial({
    color: 0x141f26,
    roughness: 0.32,
    metalness: 0.15,
    flatShading: true,
    emissive: 0x060d12,
    emissiveIntensity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -1.7;
  mesh.receiveShadow = true;

  function update(time) {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 2], z = base[i * 2 + 1];
      const w =
        Math.sin(x * 0.055 + time * 0.9) * 0.62 +
        Math.sin(z * 0.075 - time * 0.7 + 1.7) * 0.48 +
        Math.sin((x + z) * 0.032 + time * 0.55) * 0.72 +
        Math.sin(Math.hypot(x * 0.5, z) * 0.09 - time * 1.15) * 0.26;
      pos.setY(i, w);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { mesh, update };
}

// Broken storm rocks + a derelict mast silhouette on the horizon
export function createRocks() {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: 0.95, flatShading: true });
  const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x2c343c, roughness: 0.9, flatShading: true });
  const spots = [
    { p: [-52, -2.5, -34], s: [26, 34, 22], m: rockMat },
    { p: [58, -3.5, -48], s: [30, 26, 24], m: rockMat2 },
    { p: [-64, -4, 22], s: [22, 18, 18], m: rockMat2 },
    { p: [44, -4.5, 38], s: [16, 13, 15], m: rockMat },
    { p: [8, -5, -95], s: [38, 30, 26], m: rockMat },
  ];
  for (const s of spots) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), s.m);
    rock.position.set(...s.p);
    rock.scale.set(...s.s);
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.castShadow = rock.receiveShadow = true;
    g.add(rock);
  }
  // derelict mast, tilted, like a foundered hull rib
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.8, metalness: 0.55 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 34, 8), mastMat);
  mast.position.set(24, 6.5, -30);
  mast.rotation.z = 0.42;
  mast.castShadow = true;
  g.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 15, 6), mastMat);
  yard.position.set(17.5, 16.5, -30);
  yard.rotation.z = 1.32;
  g.add(yard);
  return g;
}

// Rain as line streaks
export function createRain(count = 900) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 6);
  const drops = [];
  for (let i = 0; i < count; i++) {
    const d = {
      x: (Math.random() - 0.5) * 130,
      y: Math.random() * 55,
      z: (Math.random() - 0.5) * 130,
      len: 0.9 + Math.random() * 1.3,
      spd: 34 + Math.random() * 12,
    };
    drops.push(d);
    positions[i * 6] = d.x; positions[i * 6 + 1] = d.y; positions[i * 6 + 2] = d.z;
    positions[i * 6 + 3] = d.x + 0.35; positions[i * 6 + 4] = d.y - d.len; positions[i * 6 + 5] = d.z + 0.12;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xaec6d4, transparent: true, opacity: 0.38 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;

  function update(dt) {
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.spd * dt;
      d.x += 3.2 * dt; // storm slant
      if (d.y < -2.2) {
        d.y = 48 + Math.random() * 8;
        d.x = (Math.random() - 0.5) * 130;
        d.z = (Math.random() - 0.5) * 130;
      }
      positions[i * 6] = d.x; positions[i * 6 + 1] = d.y; positions[i * 6 + 2] = d.z;
      positions[i * 6 + 3] = d.x + 0.35; positions[i * 6 + 4] = d.y - d.len; positions[i * 6 + 5] = d.z + 0.12;
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { lines, update };
}

// Foam wake that pulses where the spine breaks the surface
export function createWake() {
  const tex = makeWakeTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 15), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.55;
  mesh.renderOrder = 2;
  return mesh;
}
