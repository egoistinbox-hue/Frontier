import * as THREE from 'three';
import { Builder, blendToward } from '../core/builder.js';
import { createSurfaceMaterial, makeSoftDiscTexture } from '../core/materials.js';
import { tube, ball, boulder, sheet2, disc, torusAt } from '../core/kit.js';
import { clamp, lerp, smoothstep, fbm, noise2, rng, mixHex, TAU, DEG } from '../core/math.js';

// ---------------------------------------------------------------------------
// reeflife.js — everything living on the wreck:
//   • coral garden (branching, brain, table, sea-fan, tube sponges)
//   • kelp forest swaying in the current
//   • fish schools (instanced), a gliding manta, bubble vents
// Everything is flat-coloured vertex-colour geometry — no textures.
// ---------------------------------------------------------------------------

const CORAL_COLS = [0xd8604a, 0xe08a4a, 0xc94f6a, 0xb8557a, 0xe2a64c, 0xd47a5a, 0x9a6fd0, 0x5f9fd0, 0x64b07a, 0xe3c25a, 0xcf6b88];
const SOFT_COLS = [0xe9a4a0, 0xf0c08a, 0xd78fb0, 0xf2d38a, 0xb58fd6, 0x8fc6d8];

// Branching coral: recursive tube tree.
function branchCoral(b, x, y, z, size, col, r, depth = 0) {
  const branches = depth === 0 ? r.int(3, 5) : r.int(2, 3);
  for (let i = 0; i < branches; i++) {
    const a = r.range(0, TAU);
    const tilt = r.range(0.25, 0.95) * (depth === 0 ? 0.8 : 1.15);
    const len = size * r.range(0.55, 1.0) * (1 - depth * 0.15);
    const nx = Math.sin(tilt) * Math.cos(a), nz = Math.sin(tilt) * Math.sin(a), ny = Math.cos(tilt);
    const mx = x + nx * len * 0.5, my = y + ny * len * 0.5, mz = z + nz * len * 0.5;
    const ex = x + nx * len, ey = y + ny * len, ez = z + nz * len;
    const rr = size * 0.115 * (1 - depth * 0.18);
    tube(b, [[x + nx * 0.12 * size, y, z + nz * 0.12 * size], [mx, my, mz], [ex, ey, ez]],
      (k, t) => rr * (1 - t * 0.35), { color: blendToward(col, 0xffffff, 0.1 + depth * 0.12), sides: 6, aux: [0.92, 0, 0, 0.4] });
    ball(b, ex, ey, ez, rr * 1.35, rr * 1.3, rr * 1.35, { color: blendToward(col, 0xffffff, 0.36), ws: 6, hs: 4, aux: [0.95, 0, 0, 0.4] });
    if (depth < 2 && r() < 0.85) branchCoral(b, ex, ey, ez, len * 0.72, col, r, depth + 1);
  }
}

// Brain coral: lobed dome
function brainCoral(b, x, y, z, size, col, r) {
  const g = new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI * 0.62);
  const P = g.attributes.position;
  const ox = r.range(0, 50), oz = r.range(0, 50);
  for (let i = 0; i < P.count; i++) {
    let px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
    const n = fbm(px * 2.1 + ox, pz * 2.1 + oz + py * 1.4, 3, 5) * 0.22;
    // maze-like lobes
    const lobe = Math.sin(px * 5.0 + py * 4.0 + fbm(px * 2, pz * 2, 2, 9) * 3.0) * 0.06;
    const k = 1 + n + lobe;
    P.setXYZ(i, px * k, py * k, pz * k);
  }
  g.computeVertexNormals();
  b.at(x, y - size * 0.08, z, 0, r.range(0, TAU), 0, size, size * 0.72, size * 1.05, (bb) => {
    bb.add(g, {
      color: (wx, wy, wz, nx, ny) => blendToward(col, 0xfff0d2, clamp(ny, 0, 1) * 0.28),
      localColor: false, aux: [0.9, 0, 0, 0.45],
    });
  });
  g.dispose();
}

// Table coral: a stack of flattened irregular plates
function tableCoral(b, x, y, z, size, col, r) {
  const layers = r.int(1, 3);
  for (let i = 0; i < layers; i++) {
    const rad = size * (1 - i * 0.22) * r.range(0.8, 1.1);
    const h = size * (0.3 + i * 0.26);
    const g = new THREE.CylinderGeometry(rad, rad * 0.72, 0.16, 12, 1, false);
    const P = g.attributes.position;
    const ox = r.range(0, 30), oz = r.range(0, 30);
    for (let k = 0; k < P.count; k++) {
      const px = P.getX(k), pz = P.getZ(k);
      const a = Math.atan2(pz, px);
      const wob = 1 + Math.sin(a * 3 + ox) * 0.18 + Math.sin(a * 5 + oz) * 0.12 + fbm(px * 0.5 + ox, pz * 0.5, 2, 3) * 0.2;
      P.setXYZ(k, px * wob, P.getY(k) + Math.sin(a * 2 + ox) * 0.08, pz * wob);
    }
    g.computeVertexNormals();
    b.at(x + r.range(-0.15, 0.15) * size, y + h, z + r.range(-0.15, 0.15) * size, r.range(-0.12, 0.12), r.range(0, TAU), r.range(-0.12, 0.12), 1, 1, 1, (bb) => {
      bb.add(g, {
        color: (wx, wy, wz, nx, ny) => blendToward(col, 0xffffff, clamp(ny, 0, 1) * 0.26),
        aux: [0.88, 0, 0, 0.4],
      });
    });
    g.dispose();
  }
  // short stalk
  tube(b, [[x, y, z], [x + r.range(-0.1, 0.1), y + size * 0.4, z + r.range(-0.1, 0.1)]], size * 0.14, { color: blendToward(col, 0x000000, 0.25), sides: 6 });
}

// Tube sponges: a cluster of hollow-ish flared tubes
function tubeSponge(b, x, y, z, size, col, r) {
  const n = r.int(3, 6);
  for (let i = 0; i < n; i++) {
    const a = r.range(0, TAU), d = r.range(0.1, 0.5) * size;
    const h = size * r.range(0.55, 1.15);
    const rr = size * r.range(0.09, 0.16);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const pts = [[px, y, pz], [px + r.range(-0.06, 0.06) * size, y + h * 0.6, pz + r.range(-0.06, 0.06) * size], [px + r.range(-0.1, 0.1) * size, y + h, pz + r.range(-0.1, 0.1) * size]];
    tube(b, pts, (k, t) => rr * (0.8 + t * 0.55), { color: col, sides: 7, aux: [0.86, 0, 0, 0.4] });
    // dark mouth
    disc(b, pts[2][0], pts[2][1], pts[2][2], rr * 1.05, { h: 0.04, color: blendToward(col, 0x1a120e, 0.72), seg: 7 });
  }
}

// Sea fan: an upright, flat, lattice-like gorgonian fan
function seaFan(b, x, y, z, size, col, r) {
  const ry = r.range(0, TAU);
  const dirX = Math.cos(ry), dirZ = Math.sin(ry);      // in-plane horizontal axis
  const perpX = -dirZ, perpZ = dirX;                    // plane normal (branch thickness direction)
  const branches = r.int(7, 11);
  for (let i = 0; i < branches; i++) {
    const a = lerp(-0.95, 0.95, i / (branches - 1)) + r.range(-0.08, 0.08);
    const len = size * r.range(0.8, 1.0);
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      const reach = Math.sin(a) * len * t;            // spread along the fan plane
      const rise = Math.cos(a) * len * t * 0.95;      // vertical rise
      const curl = Math.sin(t * 2.2 + a) * size * 0.1;
      pts.push([
        x + dirX * (reach + curl),
        y + rise,
        z + dirZ * (reach + curl),
      ]);
    }
    tube(b, pts, (k, t) => (size * 0.028) * (1 - t * 0.6) + 0.01, { color: blendToward(col, 0xffffff, 0.16 + (i / branches) * 0.16), sides: 4, aux: [0.92, 0, 0, 0.4] });
    // short side twigs for a lattice feel
    for (let k = 1; k < 4; k++) {
      const p = pts[k];
      const side = (k % 2 ? 1 : -1) * lerp(-0.5, 0.5, r());
      const tw = size * 0.16;
      tube(b, [p, [p[0] + dirX * side * tw, p[1] + tw * 0.55, p[2] + dirZ * side * tw]], size * 0.018, { color: blendToward(col, 0xffffff, 0.25), sides: 3 });
    }
  }
  void perpX; void perpZ;
}

// Soft coral / anemone: frilly dome of short tentacles
function softCoral(b, x, y, z, size, col, r) {
  const n = r.int(7, 12);
  for (let i = 0; i < n; i++) {
    const a = r.range(0, TAU), d = r.range(0.05, 0.55) * size;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const h = size * r.range(0.35, 0.8);
    const wob = r.range(-0.25, 0.25) * size;
    tube(b, [[px, y, pz], [px + wob * 0.4, y + h * 0.55, pz + wob * 0.3], [px + wob, y + h, pz - wob * 0.4]],
      (k, t) => size * 0.07 * (1 - t * 0.5), { color: blendToward(col, 0xffffff, r.range(0, 0.3)), sides: 4, aux: [0.9, 0, 0, 0.4] });
    ball(b, px + wob, y + h, pz - wob * 0.4, size * 0.05, size * 0.045, size * 0.05, { color: blendToward(col, 0xffffff, 0.4), ws: 5, hs: 4 });
  }
}

// ---------------------------------------------------------------------------
export function buildReefLife({ terrain, heightAtW, shipM, WATER_Y, basin, seed = 21 }) {
  const r = rng(seed * 7 + 3);
  const meshes = [];
  const colliders = []; // world-space coral positions so fish can avoid them

  // ===== coral garden on the reef floor =======================================
  const coralB = new Builder('corals');
  const placeOnFloor = (fn, minR, maxR, avoidWreck = true) => {
    for (let tries = 0; tries < 12; tries++) {
      const rr = Math.sqrt(r()) * (maxR - minR) + minR;
      const a = r.range(0, TAU);
      const x = basin.x + Math.cos(a) * rr, z = basin.z + Math.sin(a) * rr;
      if (avoidWreck) {
        // keep the wreck footprint mostly clear of big stony corals
        const dx = x - basin.x, dz = z - basin.z;
        const ca = Math.cos(-basin.angle), sa = Math.sin(-basin.angle);
        const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
        const ell = Math.sqrt(Math.pow(lx / 54, 2) + Math.pow(lz / 11.5, 2));
        if (ell < 1.05) continue;
      }
      const y = heightAtW(x, z);
      fn(x, y, z);
      colliders.push({ x, y, z, r: 1.2 });
      return;
    }
  };
  // stony corals in clusters around the rim
  const clusters = 44;
  for (let c = 0; c < clusters; c++) {
    const isRim = r() < 0.7;
    const maxR = isRim ? 52 : 30;
    const minR = isRim ? 20 : 4;
    const rr = r.range(minR, maxR);
    const a = r.range(0, TAU);
    const cx = basin.x + Math.cos(a) * rr, cz = basin.z + Math.sin(a) * rr;
    // check not on wreck footprint
    {
      const dx = cx - basin.x, dz = cz - basin.z;
      const ca = Math.cos(-basin.angle), sa = Math.sin(-basin.angle);
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      const ell = Math.sqrt(Math.pow(lx / 54, 2) + Math.pow(lz / 12.5, 2));
      if (ell < 1.0) continue;
    }
    const kind = r.pick(['branch', 'branch', 'brain', 'table', 'fan', 'sponge', 'soft']);
    const col = r.pick(kind === 'soft' ? SOFT_COLS : CORAL_COLS);
    const n = r.int(3, 6);
    for (let i = 0; i < n; i++) {
      const ox = cx + r.range(-4.2, 4.2), oz = cz + r.range(-4.2, 4.2);
      const oy = heightAtW(ox, oz);
      const size = r.range(1.0, 3.1) * (kind === 'brain' || kind === 'table' ? 1.15 : 1);
      if (kind === 'branch') branchCoral(coralB, ox, oy, oz, size, col, r);
      else if (kind === 'brain') brainCoral(coralB, ox, oy, oz, size * 0.85, col, r);
      else if (kind === 'table') tableCoral(coralB, ox, oy, oz, size * 0.9, col, r);
      else if (kind === 'fan') seaFan(coralB, ox, oy, oz, size * 1.15, col, r);
      else if (kind === 'sponge') tubeSponge(coralB, ox, oy, oz, size, r.pick([0xd88a3a, 0xe0b04a, 0xb85f8a, 0x8a6fc0, 0xd8674a]), r);
      else softCoral(coralB, ox, oy, oz, size * 0.9, r.pick(SOFT_COLS), r);
      colliders.push({ x: ox, y: oy, z: oz, r: 1.0 });
    }
  }

  // ===== growth ON the wreck: sample world points on the hull & deck ==========
  // Use the ship's matrix to transform wreck-local sample points into the world.
  {
    const v = new THREE.Vector3();
    // encrusted zones: bilge, lower hull sides, exposed deck edges, superstructure base
    const spots = [];
    for (let i = 0; i < 260; i++) {
      const lx = r.range(-44, 44);
      const s = r.sign();
      const band = r() < 0.55 ? r.range(0.16, 0.5) : r.range(0.5, 0.72); // low hull sides
      const zz = s * 6.2 * Math.pow(band, 0.55) + r.range(-0.2, 0.2);
      const yy = -8.6 + band * 8.6;
      v.set(lx, yy, zz).applyMatrix4(shipM);
      spots.push({ x: v.x, y: v.y, z: v.z, scale: r.range(0.6, 1.7), kind: r.pick(['soft', 'sponge', 'fan', 'brain', 'soft', 'branch']) });
    }
    for (const sp of spots) {
      const col = r.pick(sp.kind === 'soft' ? SOFT_COLS : CORAL_COLS);
      if (sp.kind === 'soft') softCoral(coralB, sp.x, sp.y, sp.z, sp.scale * 0.7, col, r);
      else if (sp.kind === 'sponge') tubeSponge(coralB, sp.x, sp.y, sp.z, sp.scale * 0.75, r.pick([0xd88a3a, 0xe0b04a, 0xb85f8a, 0x8a6fc0]), r);
      else if (sp.kind === 'fan') seaFan(coralB, sp.x, sp.y, sp.z, sp.scale * 1.2, col, r);
      else if (sp.kind === 'brain') brainCoral(coralB, sp.x, sp.y, sp.z, sp.scale * 0.62, col, r);
      else branchCoral(coralB, sp.x, sp.y, sp.z, sp.scale * 0.85, col, r);
    }
  }

  const coralMat = createSurfaceMaterial({
    roughness: 0.82, metalness: 0.0, sheen: 0.26, panel: 0.0,
    envMapIntensity: 0.62, macroScale: 2.6,
    waterY: -1000, wetStrength: 0,
    rustColor: 0x6a4a30, rustLight: 0x9a7448,
    bioColor: 0x6a8a58,
  });
  const coralMesh = coralB.toMesh(coralMat, { name: 'Coral garden' });
  coralMesh.castShadow = true; coralMesh.receiveShadow = true;
  meshes.push(coralMesh);

  // ===== kelp / seagrass ribbons ==============================================
  const kelpB = new Builder('kelp');
  {
    const nStalks = 420;
    for (let i = 0; i < nStalks; i++) {
      // seagrass meadows: sample where the terrain colour had grass (loosely: n1 noise)
      const a = r.range(0, TAU), rr = r.range(4, 78);
      const x = basin.x + Math.cos(a) * rr, z = basin.z + Math.sin(a) * rr;
      // skip wreck interior
      {
        const dx = x - basin.x, dz = z - basin.z;
        const ca = Math.cos(-basin.angle), sa = Math.sin(-basin.angle);
        const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
        const ell = Math.sqrt(Math.pow(lx / 54, 2) + Math.pow(lz / 11.5, 2));
        if (ell < 0.92) continue;
      }
      const patch = fbm(x * 0.02 + 9.0, z * 0.02, 3, seed + 53);
      if (patch < 0.02) { if (r() < 0.45) continue; }
      const y0 = heightAtW(x, z);
      const tall = r() < 0.34;
      const hgt = tall ? r.range(4.0, 8.5) : r.range(0.9, 2.6);
      const blades = tall ? r.int(4, 7) : r.int(2, 4);
      const col = r.pick([0x41632f, 0x527438, 0x648444, 0x37552a, 0x6f8447]);
      for (let bl = 0; bl < blades; bl++) {
        const offA = r.range(0, TAU);
        const offD = r.range(0.05, 0.55) * (tall ? 1.5 : 0.6);
        const bx = x + Math.cos(offA) * offD, bz = z + Math.sin(offA) * offD;
        const wid = (tall ? r.range(0.26, 0.46) : r.range(0.07, 0.14));
        const bh = hgt * r.range(0.72, 1.1);
        const sway = r.range(-0.55, 0.55) * bh * 0.4, sway2 = r.range(-0.45, 0.45) * bh * 0.28;
        const ry = r.range(0, TAU);
        const nx = 1, nv = 5;
        sheet2(kelpB, nx, nv, (u, v) => {
          const w = wid * (0.3 + Math.sin(v * Math.PI * 0.92) * 0.75) * (1 - v * 0.45);
          const off = (u - 0.5) * 2 * w;
          const cx = bx + sway * v * v, cz = bz + sway2 * v * v;
          const y = y0 + v * bh;
          return [cx + Math.cos(ry) * off, y, cz + Math.sin(ry) * off];
        }, {
          skipCell: (u, v) => v > 0.5 && r() < 0.16,
          color: (wx, wy, wz) => blendToward(col, 0xa4b866, clamp((wy - y0) / bh, 0, 1) * 0.5),
          aux: [0.85, 0, 0, 0.5],
        });
      }
    }
  }
  const kelpMat = createSurfaceMaterial({
    roughness: 0.78, metalness: 0.0, sheen: 0.24, panel: 0.0,
    envMapIntensity: 0.5, macroScale: 3.0,
    waterY: -1000, wetStrength: 0,
    rustColor: 0x4a4030, rustLight: 0x7a6a48,
    bioColor: 0x6a9a58,
    side: THREE.DoubleSide,
  });
  const kelpMesh = kelpB.toMesh(kelpMat, { name: 'Seagrass & kelp' });
  kelpMesh.castShadow = false; kelpMesh.receiveShadow = true;
  meshes.push(kelpMesh);

  // ===== fish schools (instanced) ===============================================
  function makeSchool(count, colorHex, scale, center, radius, speed, seedOff) {
    const g = new THREE.SphereGeometry(1, 7, 5);
    // stretch into a fish: long axis +X, tail wedge
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i) * 0.55, y = P.getY(i) * 0.22, z = P.getZ(i) * 0.16;
      // taper toward the tail (-x)
      const taper = smoothstep(-0.55, 0.4, x) * 0.7 + 0.3;
      y *= taper; z *= taper;
      if (x < -0.34) { z *= 0.15; y *= 2.2; x -= 0.16; }
      P.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72, metalness: 0.12, flatShading: true, envMapIntensity: 0.45 });
    const inst = new THREE.InstancedMesh(g, mat, count);
    inst.castShadow = true;
    inst.frustumCulled = false;
    const fish = [];
    const rr = rng(seedOff * 13 + 7);
    for (let i = 0; i < count; i++) {
      fish.push({
        a: rr.range(0, TAU), rad: Math.pow(rr(), 0.65) * radius, h: rr.range(-4.6, 4.6),
        sp: rr.range(0.75, 1.25), bob: rr.range(0, TAU), sc: rr.range(0.7, 1.35) * scale,
        wob: rr.range(0, TAU),
      });
    }
    const dummy = new THREE.Object3D();
    const centerV = new THREE.Vector3(center[0], center[1], center[2]);
    const update = (t) => {
      for (let i = 0; i < count; i++) {
        const f = fish[i];
        const ang = f.a + t * speed * f.sp * 0.12;
        const rx = Math.cos(ang) * f.rad, rz = Math.sin(ang) * f.rad * 0.72;
        const px = centerV.x + rx + Math.sin(t * 0.23 * f.sp + f.wob) * 1.6;
        const pz = centerV.z + rz + Math.cos(t * 0.19 * f.sp + f.wob) * 1.6;
        const py = centerV.y + f.h + Math.sin(t * 0.8 * f.sp + f.bob) * 0.6;
        // heading = tangent of the orbit, plus wiggle
        const tx = -Math.sin(ang), tz = Math.cos(ang) * 0.72;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, Math.atan2(-tz, tx) + Math.sin(t * 7.0 * f.sp + f.bob) * 0.16, Math.sin(t * 4.5 * f.sp + f.wob) * 0.12);
        dummy.scale.setScalar(f.sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };
    update(0);
    meshes.push(inst);
    return update;
  }
  const schoolA = makeSchool(64, 0x8fa6ae, 0.42, [-2, WATER_Y - 10.8, -12], 19, 1.0, 1);
  const schoolB = makeSchool(56, 0xc8973c, 0.4, [-22, WATER_Y - 12.6, -16], 15, -1.25, 2);
  const schoolC = makeSchool(44, 0xb85a3a, 0.42, [34, WATER_Y - 8.5, -20], 17, 0.85, 3);
  const schoolD = makeSchool(50, 0x4d7f9c, 0.36, [-36, WATER_Y - 5.5, 16], 12, 1.4, 4);
  // resident school hovering near the superstructure
  const schoolE = makeSchool(58, 0xb59a4c, 0.34, [-44, WATER_Y - 10.5, 6], 10, -1.6, 5);

  // ===== manta ray ==============================================================
  const manta = (() => {
    const g = new THREE.PlaneGeometry(5.2, 3.6, 8, 6);
    g.rotateX(-Math.PI / 2);
    // shape into a diamond wing planform with a forked tail
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i);
      // x = spanwise (wings), z = fore-aft
      const nz = z / 1.8;
      const taper = Math.pow(1 - Math.min(1, Math.abs(x) / 2.6), 0.7);
      P.setZ(i, nz * 1.55 * (0.45 + 0.55 * taper) - Math.abs(x) * 0.22);
      P.setY(i, Math.sin(Math.abs(x) * 1.1) * 0.12);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b3f4a, roughness: 0.65, metalness: 0.1, flatShading: true, side: THREE.DoubleSide, emissive: 0x0a1418, emissiveIntensity: 0.4 });
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.frustumCulled = false;
    // pale belly patch + twin cephalic fins
    const belly = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), new THREE.MeshStandardMaterial({ color: 0xdfe8e6, roughness: 0.7, flatShading: true, side: THREE.DoubleSide }));
    belly.rotation.x = Math.PI / 2; belly.position.y = -0.08;
    m.add(belly);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), mat);
      fin.position.set(s * 0.42, -0.02, 1.55); fin.rotation.x = Math.PI / 2 + 0.2; fin.rotation.z = s * 0.3;
      m.add(fin);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.07, 3.0, 5), mat);
    tail.position.set(0, 0, -2.4); tail.rotation.x = Math.PI / 2;
    m.add(tail);
    return m;
  })();

  // ===== bubbles from vents near the wreck ======================================
  const bubTex = makeSoftDiscTexture(64, 0.0);
  const bubGeo = new THREE.BufferGeometry();
  const BUB = 150;
  const bpos = new Float32Array(BUB * 3);
  const bdata = [];
  const vents = [
    [4, -14.5, 3], [-10, -15.5, -2], [14, -13.5, 5], [-22, -15.0, 2], [22, -12.5, -4],
  ];
  for (let i = 0; i < BUB; i++) {
    const v = vents[i % vents.length];
    bdata.push({ vx: v[0], vy: v[1] + WATER_Y, vz: v[2], x: v[0] + r.range(-0.5, 0.5), y: v[1] + WATER_Y + r.range(0, 17), z: v[2] + r.range(-0.5, 0.5), sp: r.range(1.1, 2.2), ph: r.range(0, TAU), sz: r.range(0.5, 1.5) });
  }
  const bseed = bdata;
  bubGeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const bubMat = new THREE.PointsMaterial({ size: 0.16, sizeAttenuation: true, color: 0xdff6ff, map: bubTex, transparent: true, opacity: 0.6, depthWrite: false, alphaTest: 0.02, fog: true, blending: THREE.AdditiveBlending });
  const bubbles = new THREE.Points(bubGeo, bubMat);
  bubbles.frustumCulled = false;
  meshes.push(bubbles);

  // initial bubble positions
  {
    const P = bubGeo.attributes.position;
    for (let i = 0; i < BUB; i++) {
      const b = bseed[i];
      P.setXYZ(i, b.x, b.y, b.z);
    }
    P.needsUpdate = true;
  }

  return {
    meshes,     // ground-anchored stuff — add once
    extras: [manta], // dynamically animated, added separately
    update(dt, camera, t) {
      schoolA(t); schoolB(t); schoolC(t); schoolD(t); schoolE(t);
      // manta: slow figure-eight above the wreck, banking into turns
      const mx = Math.sin(t * 0.055) * 26, mz = Math.cos(t * 0.11) * 16 + Math.sin(t * 0.04) * 6;
      const my = WATER_Y - 6.2 + Math.sin(t * 0.09) * 1.4;
      manta.position.set(mx, my, mz);
      manta.rotation.y = Math.atan2(Math.cos(t * 0.055) * 26 * 0.055, -Math.sin(t * 0.11) * 16 * 0.11);
      manta.rotation.z = Math.sin(t * 0.11 + 1.0) * 0.32;
      manta.rotation.x = Math.cos(t * 0.11) * 0.14;
      // subtle wing flap: scale the span slightly
      manta.scale.x = 1 + Math.sin(t * 1.1) * 0.06;
      // bubbles rise and respawn at the vent
      const P = bubGeo.attributes.position;
      for (let i = 0; i < BUB; i++) {
        const b = bseed[i];
        let y = P.getY(i) + b.sp * dt;
        if (y > WATER_Y - 0.4) {
          b.x = b.vx + Math.sin(t * 2 + b.ph) * 0.25;
          b.z = b.vz + Math.cos(t * 2 + b.ph) * 0.25;
          y = b.vy + WATER_Y;
        }
        b.x += Math.sin(t * 3.1 + b.ph) * dt * 0.22;
        b.z += Math.cos(t * 2.7 + b.ph) * dt * 0.22;
        P.setXYZ(i, b.x, y, b.z);
      }
      P.needsUpdate = true;
    },
  };
}
