// Bake the procedural model into a compact binary the browser can load fast.
// Format (little endian):
//   magic "HYN1", u32 partCount
//   per part: u8 nameLen, name, u8 material, u32 vertCount, u32 idxCount,
//             f32 positions[3v], f32 normals[3v], f32 uv?  (skin only: 2v), f32 ao[v],
//             u32 indices[]
import fs from 'node:fs';
import path from 'node:path';
import { buildModel } from '../src/hyena/model.js';
import { computeNormals } from '../src/geom/surfacenets.js';

const STEP = Number(process.env.STEP || 0.0032);
const OUT = process.env.OUT || 'public/hyena.bin';
const MAT = { skin: 0, eye: 1, lid: 2, nose: 3, claw: 4, whisker: 5 };

// ---- ambient occlusion via a coarse voxel occupancy grid -------------------
function buildOccupancy(pos, idx, cell = 0.012) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = pos[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  const dim = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / cell) + 3);
  const grid = new Uint8Array(dim[0] * dim[1] * dim[2]);
  // splat triangle samples
  const at = (x, y, z) => x + dim[0] * (y + dim[1] * z);
  for (let t = 0; t < idx.length; t += 3) {
    const A = idx[t] * 3, B = idx[t + 1] * 3, C = idx[t + 2] * 3;
    for (let u = 0; u <= 3; u++)
      for (let v = 0; u + v <= 3; v++) {
        const w = 3 - u - v;
        const x = (pos[A] * u + pos[B] * v + pos[C] * w) / 3;
        const y = (pos[A + 1] * u + pos[B + 1] * v + pos[C + 1] * w) / 3;
        const z = (pos[A + 2] * u + pos[B + 2] * v + pos[C + 2] * w) / 3;
        const gx = Math.floor((x - min[0]) / cell) + 1;
        const gy = Math.floor((y - min[1]) / cell) + 1;
        const gz = Math.floor((z - min[2]) / cell) + 1;
        grid[at(gx, gy, gz)] = 1;
      }
  }
  return { grid, dim, cell, min, at };
}

function sampleOcc(occ, x, y, z) {
  const { grid, dim, cell, min, at } = occ;
  const gx = Math.floor((x - min[0]) / cell) + 1;
  const gy = Math.floor((y - min[1]) / cell) + 1;
  const gz = Math.floor((z - min[2]) / cell) + 1;
  if (gx < 0 || gy < 0 || gz < 0 || gx >= dim[0] || gy >= dim[1] || gz >= dim[2]) return 0;
  return grid[at(gx, gy, gz)];
}

// Hemisphere ray-march AO, vectorised-ish (a few fixed directions is plenty).
const DIRS = [];
{
  const N = 26;
  for (let i = 0; i < N; i++) {
    // stratified spiral + a little deterministic jitter to break lattice bias
    const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const phi = Math.acos(1 - (i + 0.5 + r1 * 0.5) / N);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    DIRS.push([Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)]);
  }
}
function computeAO(pos, idx, normals, occ) {
  const n = pos.length / 3;
  const ao = new Float32Array(n);
  const steps = [0.012, 0.02, 0.032, 0.05, 0.075, 0.105];
  for (let i = 0; i < n; i++) {
    const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
    const px = pos[i * 3] + nx * 0.004, py = pos[i * 3 + 1] + ny * 0.004, pz = pos[i * 3 + 2] + nz * 0.004;
    let occCount = 0;
    for (const d of DIRS) {
      // hemisphere around the normal
      const dn = d[0] * nx + d[1] * ny + d[2] * nz;
      let dx = d[0] - nx * dn, dy = d[1] - ny * dn, dz = d[2] - nz * dn;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      const ry = Math.abs(dn) * 0.9 + 0.1;
      dx = dx * (1 - ry) + nx * ry; dy = dy * (1 - ry) + ny * ry; dz = dz * (1 - ry) + nz * ry;
      for (const s of steps) {
        if (sampleOcc(occ, px + dx * s, py + dy * s, pz + dz * s)) {
          occCount += 1 - s / 0.13;
          break;
        }
      }
    }
    ao[i] = Math.max(0, Math.min(1, 1 - occCount / DIRS.length));
  }
  // smooth across the mesh so voxel alignment never shows as banding
  const adj = Array.from({ length: n }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b);
  }
  let cur = ao;
  for (let pass = 0; pass < 3; pass++) {
    const nx = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = cur[i] * 2;
      for (const j of adj[i]) s += cur[j];
      nx[i] = s / (2 + adj[i].length);
    }
    cur = nx;
  }
  return cur;
}

// ---- write -----------------------------------------------------------------
console.log('building model at step', STEP);
const t0 = Date.now();
const model = buildModel({ step: STEP });
const skin = model.parts.find((p) => p.name === 'skin');
const occ = buildOccupancy(skin.pos, skin.idx, 0.009);
console.log('model built in', ((Date.now() - t0) / 1000).toFixed(1), 's; verts', skin.pos.length / 3);

const chunks = [];
const push = (buf) => chunks.push(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength));
const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };

let totalV = 0, totalI = 0;
const headers = [];
for (const p of model.parts) {
  if (p.lines) continue; // whiskers handled below
  const vc = p.pos.length / 3;
  totalV += vc;
  totalI += p.idx.length;
  headers.push({ p, vc });
}

push(Buffer.from('HYN1', 'ascii'));
push(u32(headers.length + 1)); // + whiskers
for (const { p, vc } of headers) {
  const name = Buffer.from(p.name, 'ascii');
  push(Buffer.from([name.length]));
  push(name);
  push(Buffer.from([MAT[p.material] ?? 0]));
  push(u32(vc));
  push(u32(p.idx.length));
  // positions / normals as float32
  const pos = new Float32Array(p.pos);
  const nrm = p.normals || computeNormals(p.pos, p.idx);
  push(new Uint8Array(pos.buffer));
  push(new Uint8Array(new Float32Array(nrm).buffer));
  if (p.material === 'skin') {
    // AO baked for the body skin only
    const ao = p.name === 'skin' ? computeAO(p.pos, p.idx, nrm, occ) : new Float32Array(vc).fill(1);
    push(new Uint8Array(new Uint8Array(ao.map((v) => Math.round(v * 255))).buffer));
  }
  push(new Uint32Array(p.idx).buffer ? new Uint8Array(new Uint32Array(p.idx).buffer) : Buffer.alloc(0));
}
// whiskers: line list
const wh = model.parts.find((p) => p.name === 'whiskers').lines;
push(Buffer.from([8]));
push(Buffer.from('whiskers', 'ascii'));
push(Buffer.from([MAT.whisker]));
push(u32(wh.length / 3));
push(u32(0));
push(new Uint8Array(new Float32Array(Array.from(wh)).buffer));
push(Buffer.alloc(0));

const out = Buffer.concat(chunks);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out);
console.log('wrote', OUT, (out.length / 1e6).toFixed(2), 'MB', 'verts', totalV, 'tris', totalI / 3);
