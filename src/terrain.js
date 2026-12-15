// terrain.js — Seeded heightfield swamp floor + spatial-hash collision grid.
// The analytic height function is the single source of truth: the mesh,
// the player controller, and all object placement sample the same function.

import * as THREE from 'three';
import { RNG, SimplexNoise, fbm, clamp, lerp, smoothstep } from './rng.js';

export const WORLD_SIZE = 260;
export const WATER_LEVEL = 0;

export class Terrain {
  constructor(seed) {
    this.seed = seed;
    const rng = new RNG(seed);
    this.noise = new SimplexNoise(rng.fork());
    this.noise2 = new SimplexNoise(rng.fork());
    this.noise3 = new SimplexNoise(rng.fork());
    // The alligator's deep hole.
    this.gatorHole = { x: rng.range(-55, 55), z: rng.range(-55, 55) };
    // Find a spawn bank: gentle shore near the middle, away from the hole.
    this.spawn = this._findSpawn(rng);
  }

  _baseHeight(x, z) {
    const n1 = fbm(this.noise, x * 0.011 + 13.7, z * 0.011 + 7.3, 4);
    const n2 = fbm(this.noise2, x * 0.045 + 3.1, z * 0.045 + 9.4, 3);
    let h = -1.15 + n1 * 1.55 + n2 * 0.38;
    // Bowl rim: the swamp rises into a treeline berm at the edges.
    const d = Math.sqrt(x * x + z * z) / (WORLD_SIZE * 0.5);
    h += smoothstep(0.60, 1.02, d) * 5.2;
    // Deep channel around the gator hole.
    const gx = x - this.gatorHole.x, gz = z - this.gatorHole.z;
    h -= 2.4 * Math.exp(-(gx * gx + gz * gz) / (2 * 15 * 15));
    return h;
  }

  _findSpawn(rng) {
    for (let tries = 0; tries < 400; tries++) {
      const x = rng.range(-40, 40), z = rng.range(-40, 40);
      const h = this._baseHeight(x, z);
      const gd = Math.hypot(x - this.gatorHole.x, z - this.gatorHole.z);
      if (h > -0.45 && h < 0.55 && gd > 30) {
        // Yaw convention: forward = (-sin(yaw), -cos(yaw)); face map center.
        return { x, z, yaw: Math.atan2(x, z) };
      }
    }
    return { x: 0, z: 30, yaw: Math.PI };
  }

  getHeight(x, z) {
    let h = this._baseHeight(x, z);
    // Flatten a small clearing at the spawn so the player starts on a bank.
    const dx = x - this.spawn.x, dz = z - this.spawn.z;
    const d2 = dx * dx + dz * dz;
    const flat = Math.exp(-d2 / (2 * 7 * 7));
    h = lerp(h, 0.18, flat * 0.85);
    return h;
  }

  moisture(x, z) {
    return 0.5 + 0.5 * fbm(this.noise3, x * 0.03 + 21, z * 0.03 + 5, 3);
  }

  depthAt(x, z) {
    return WATER_LEVEL - this.getHeight(x, z);
  }

  buildMesh(textures) {
    const SEG = 200;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cDeep = new THREE.Color(0x1c2416);
    const cWet = new THREE.Color(0x3a2d1c);
    const cMud = new THREE.Color(0x54432c);
    const cMoss = new THREE.Color(0x4a5c30);
    const cDry = new THREE.Color(0x6b5c38);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = this.getHeight(x, z);
      pos.setY(i, h);
      const m = this.moisture(x, z);
      if (h < WATER_LEVEL - 0.25) {
        tmp.copy(cDeep).lerp(cWet, clamp((h + 2.6) / 2.4, 0, 1));
      } else if (h < WATER_LEVEL + 0.12) {
        tmp.copy(cWet).lerp(cMud, clamp((h - (WATER_LEVEL - 0.25)) / 0.37, 0, 1));
      } else {
        tmp.copy(cMud).lerp(cMoss, m);
        tmp.lerp(cDry, clamp((h - 1.2) / 2.5, 0, 0.55) * (1 - m * 0.5));
      }
      // Per-vertex breakup so the mud texture doesn't tile visibly.
      const jitter = 0.92 + 0.16 * this.noise2.noise2D(x * 0.6, z * 0.6);
      colors[i * 3] = tmp.r * jitter;
      colors[i * 3 + 1] = tmp.g * jitter;
      colors[i * 3 + 2] = tmp.b * jitter;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mudTex = textures.mud.clone();
    mudTex.needsUpdate = true;
    mudTex.repeat.set(26, 26);
    const mat = new THREE.MeshStandardMaterial({
      map: mudTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }
}

// Spatial hash of circle colliders (trees, rocks, logs, stumps).
export class CollisionGrid {
  constructor(cellSize = 4) {
    this.cell = cellSize;
    this.map = new Map();
    this.list = [];
  }
  _key(cx, cz) { return cx + ',' + cz; }
  add(x, z, r) {
    const c = { x, z, r };
    this.list.push(c);
    const minCx = Math.floor((x - r) / this.cell), maxCx = Math.floor((x + r) / this.cell);
    const minCz = Math.floor((z - r) / this.cell), maxCz = Math.floor((z + r) / this.cell);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = this._key(cx, cz);
        let arr = this.map.get(k);
        if (!arr) { arr = []; this.map.set(k, arr); }
        arr.push(c);
      }
    }
    return c;
  }
  // Pushes `pos` (Vector3, only x/z used) out of any overlapping collider.
  resolve(pos, radius) {
    const cx = Math.floor(pos.x / this.cell), cz = Math.floor(pos.z / this.cell);
    let hit = false;
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iz = cz - 1; iz <= cz + 1; iz++) {
        const arr = this.map.get(this._key(ix, iz));
        if (!arr) continue;
        for (const c of arr) {
          const dx = pos.x - c.x, dz = pos.z - c.z;
          const rr = c.r + radius;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            pos.x = c.x + (dx / d) * rr;
            pos.z = c.z + (dz / d) * rr;
            hit = true;
          } else if (d2 <= 1e-8) {
            pos.x = c.x + rr;
            hit = true;
          }
        }
      }
    }
    return hit;
  }
}
