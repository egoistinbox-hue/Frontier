#!/usr/bin/env node
/**
 * Offline asset step: turns the Frontier Motion Lab bison (bison.bin + bison.weights +
 * packed textures) into the herd-ready asset used by the Stampede level.
 *
 *   node tools/build-bison.mjs <frontier-checkout> <output-dir> <dir-with-node_modules>
 *
 * - re-orients the mesh to +Z forward / +X left
 * - repaints skin weights for the 36-bone "powerful motion" rig (scapulae, loin, jiggle bones)
 * - builds four LODs (hero is textured, the rest are vertex-coloured and seam-free) and quantises everything
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const [SRC, OUT, MODS] = process.argv.slice(2).map((p) => path.resolve(p));
const require = createRequire(path.join(MODS, 'noop.js'));
const jpeg = require('jpeg-js');
const { MeshoptSimplifier } = await import(
  pathToFileURL(path.join(MODS, 'node_modules/meshoptimizer/meshopt_simplifier.js')).href
);
await MeshoptSimplifier.ready;
const { correctRestStance, correctRestNormals } = await import(pathToFileURL(path.join(SRC, 'bisonRig.js')).href);
const { decodeWeights } = await import(pathToFileURL(path.join(SRC, 'bisonPaint.js')).href);

const slice = (f) => {
  const b = fs.readFileSync(path.join(SRC, f));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
const S = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ---------------------------------------------------------------- load + orient */
const bin = slice('bison.bin');
const [N, IC] = new Uint32Array(bin, 0, 2);
const oldPos = new Float32Array(bin, 8, N * 3).slice();
const oldNrm = new Float32Array(bin, 8 + N * 12, N * 3).slice();
const uv = new Float32Array(bin, 8 + N * 24, N * 2).slice();
const idx = new Uint32Array(bin, 8 + N * 32, IC).slice();
const before = oldPos.slice();
correctRestStance(oldPos);
correctRestNormals(before, oldPos, oldNrm, idx);
const oldSkin = decodeWeights(slice('bison.weights'), N, 28);

const pos = new Float32Array(N * 3);
const nrm = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  pos[i * 3] = oldPos[i * 3 + 2]; pos[i * 3 + 1] = oldPos[i * 3 + 1]; pos[i * 3 + 2] = -oldPos[i * 3];
  nrm[i * 3] = oldNrm[i * 3 + 2]; nrm[i * 3 + 1] = oldNrm[i * 3 + 1]; nrm[i * 3 + 2] = -oldNrm[i * 3];
}

/* ---------------------------------------------------------------- rig (mirrors src/game/bison/rig.ts) */
const B = {
  root: 0, loin: 1, pelvis: 2, chest: 3, hump: 4, neck: 5, head: 6, jaw: 7, beard: 8, earL: 9, earR: 10,
  belly: 11, mane: 12, tail1: 13, tail2: 14, tail3: 15, haunchL: 16, haunchR: 17, FL: 18, FR: 23, HL: 28, HR: 32,
};
const NB = 36;
const FRONT = [[0.51, 0.085], [0.355, 0.125], [0.232, 0.045], [0.122, 0.075], [0.048, 0.068], [0.0, 0.095]];
const HIND = [[0.395, -0.335], [0.29, -0.285], [0.187, -0.407], [0.05, -0.367], [0.0, -0.332]];
// Bisector-plane partition along a limb chain; returns weights per segment.
function chain(y, z, J, widths) {
  const out = [];
  let rest = 1;
  for (let k = 1; k < J.length - 1; k++) {
    const a = [J[k][0] - J[k - 1][0], J[k][1] - J[k - 1][1]], b = [J[k + 1][0] - J[k][0], J[k + 1][1] - J[k][1]];
    const la = Math.hypot(...a), lb = Math.hypot(...b);
    let ny = a[0] / la + b[0] / lb, nz = a[1] / la + b[1] / lb;
    const l = Math.hypot(ny, nz); ny /= l; nz /= l;
    const s = S(-widths[k - 1], widths[k - 1], (y - J[k][0]) * ny + (z - J[k][1]) * nz);
    out.push(rest * (1 - s));
    rest *= s;
  }
  out.push(rest);
  return out;
}

let W = new Float32Array(N * NB);
const isTail = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ax = Math.abs(x);
  const w = W.subarray(i * NB, i * NB + NB);
  const old = new Float32Array(28);
  for (let k = 0; k < 4; k++) old[oldSkin.indices[i * 4 + k]] += oldSkin.weights[i * 4 + k];
  const tail = old[9] + old[10] + old[11];
  if (tail > 0.45) isTail[i] = 1;

  // Torso: overlapping zones along the spine, tilted to follow neck and skull.
  const neckS = S(-0.045, 0.055, z - (0.155 + (y - 0.3) * 0.22));
  const headS = S(-0.022, 0.028, z - (0.252 + (0.56 - y) * 0.22)) * neckS;
  const pel = 1 - S(-0.31, -0.16, z), loin = S(-0.31, -0.16, z) * (1 - S(-0.12, 0.02, z));
  const root = S(-0.12, 0.02, z) * (1 - S(0.0, 0.12, z)) * (1 - neckS), chest = S(0.0, 0.12, z) * (1 - neckS);
  w[B.pelvis] = pel; w[B.loin] = loin; w[B.root] = root; w[B.chest] = chest;
  w[B.neck] = neckS * (1 - headS); w[B.head] = headS;
  const move = (from, to, f) => { for (const b of from) { const d = w[b] * f; w[b] -= d; w[to] += d; } };
  move([B.root, B.chest, B.neck, B.loin], B.hump, S(0.46, 0.6, y) * S(-0.17, -0.04, z) * (1 - S(0.19, 0.26, z)) * 0.75);
  move([B.root, B.loin, B.pelvis], B.belly, (1 - S(0.24, 0.37, y)) * S(-0.31, -0.2, z) * (1 - S(0.0, 0.07, z)) * 0.85);
  move([B.chest, B.neck, B.root], B.mane, (1 - S(0.25, 0.38, y)) * S(0.03, 0.09, z) * (1 - S(0.07, 0.13, ax)) * 0.85);
  move([B.pelvis], x > 0 ? B.haunchL : B.haunchR, S(0.3, 0.38, y) * (1 - S(0.47, 0.54, y)) * S(0.05, 0.11, ax) * 0.6);
  if (headS > 0.01) {
    const beard = (1 - S(0.258, 0.325, y)) * S(0.3, 0.335, z) * (1 - S(0.43, 0.46, z));
    move([B.head, B.neck], B.beard, beard * 0.95);
    move([B.head], B.jaw, Math.min(1, old[6]) * (1 - beard) * 0.9);
    move([B.head], x > 0 ? B.earL : B.earR, Math.min(1, old[7] + old[8]));
  }

  // Limbs. Wide vertical fades let the shoulder and haunch stretch under a large sweep.
  if (z > -0.12) {
    const lat = y < 0.15 ? S(0.004, 0.02, ax) : S(0.02, 0.055, ax) * (1 - S(0.22, 0.36, y)) + S(0.045, 0.1, ax) * S(0.22, 0.36, y);
    const lon = y < 0.15 ? 1 : S(-0.05, -0.002, z) * (1 - S(0.135, 0.19, z));
    const m = lat * lon * (1 - S(0.3, 0.52, y)) * (1 - headS);
    if (m > 0.001) {
      for (let b = 0; b < 18; b++) w[b] *= 1 - m;
      const seg = chain(y, z, FRONT, [0.06, 0.036, 0.017, 0.012]);
      const base = x > 0 ? B.FL : B.FR;
      for (let k = 0; k < 5; k++) w[base + k] += seg[k] * m;
    }
  } else {
    const lat = S(0.01, 0.045, ax) * (1 - S(0.28, 0.4, y)) + S(0.02, 0.085, ax) * S(0.28, 0.4, y);
    const lon = 1 - S(-0.275, -0.205, z);
    const m = lat * lon * (1 - S(0.32, 0.51, y));
    if (m > 0.001) {
      for (let b = 0; b < 18; b++) w[b] *= 1 - m;
      const seg = chain(y, z, HIND, [0.042, 0.022, 0.014]);
      const base = x > 0 ? B.HL : B.HR;
      for (let k = 0; k < 4; k++) w[base + k] += seg[k] * m;
    }
  }
  if (tail > 0) {
    for (let b = 0; b < NB; b++) w[b] *= 1 - tail;
    const t1 = S(0.36, 0.45, y), t3 = 1 - S(0.25, 0.34, y);
    w[B.tail1] += tail * t1; w[B.tail3] += tail * (1 - t1) * t3; w[B.tail2] += tail * (1 - t1) * (1 - t3);
  }
  let sum = 0;
  for (let b = 0; b < NB; b++) sum += w[b];
  if (sum < 1e-6) w[B.root] = 1; else for (let b = 0; b < NB; b++) w[b] /= sum;
}

/* Spatial smoothing (not edge based) so hanging fur islands follow the hide beneath them. */
{
  const R = 0.024, cell = new Map(), key = (a, b, c) => (a + 64) * 65536 + (b + 64) * 256 + (c + 64);
  const g = (v) => Math.floor(v / R);
  for (let i = 0; i < N; i++) {
    const k = key(g(pos[i * 3]), g(pos[i * 3 + 1]), g(pos[i * 3 + 2]));
    if (!cell.has(k)) cell.set(k, []);
    cell.get(k).push(i);
  }
  const nb = new Array(N);
  for (let i = 0; i < N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], list = [];
    if (y > 0.03 && !(z > 0.36 && y > 0.33)) {
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        for (const j of cell.get(key(g(x) + a, g(y) + b, g(z) + c)) ?? []) {
          if (isTail[i] !== isTail[j]) continue;
          if (y < 0.3 && x * pos[j * 3] < 0 && Math.abs(x) > 0.012) continue;
          const d = ((x - pos[j * 3]) ** 2 + (y - pos[j * 3 + 1]) ** 2 + (z - pos[j * 3 + 2]) ** 2) / (R * R);
          if (d < 1) list.push(j, (1 - d) ** 2);
        }
      }
    }
    // Sub-sample dense neighbourhoods: plenty for a low-pass filter.
    if (list.length > 96) { const s = Math.ceil(list.length / 96), out = []; for (let k = 0; k < list.length; k += 2 * s) out.push(list[k], list[k + 1]); nb[i] = out; }
    else nb[i] = list;
  }
  for (let pass = 0; pass < 5; pass++) {
    const next = W.slice();
    for (let i = 0; i < N; i++) {
      const l = nb[i];
      if (l.length < 4) continue;
      const acc = new Float32Array(NB);
      let t = 0;
      for (let k = 0; k < l.length; k += 2) { const o = l[k] * NB, f = l[k + 1]; t += f; for (let b = 0; b < NB; b++) acc[b] += W[o + b] * f; }
      for (let b = 0; b < NB; b++) next[i * NB + b] = acc[b] / t;
    }
    W = next;
  }
}

/* ---------------------------------------------------------------- vertex colour bake */
const img = jpeg.decode(fs.readFileSync(path.join(SRC, 'bison-color.jpg')), { useTArray: true, maxMemoryUsageInMB: 900 });
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const colRaw = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const px = Math.min(img.width - 1, Math.max(0, Math.round(uv[i * 2] * img.width)));
  const py = Math.min(img.height - 1, Math.max(0, Math.round(uv[i * 2 + 1] * img.height)));
  let r = 0, g = 0, b = 0, c = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const o = (Math.min(img.height - 1, Math.max(0, py + dy)) * img.width + Math.min(img.width - 1, Math.max(0, px + dx))) * 4;
    r += lin(img.data[o]); g += lin(img.data[o + 1]); b += lin(img.data[o + 2]); c++;
  }
  colRaw[i * 3] = r / c; colRaw[i * 3 + 1] = g / c; colRaw[i * 3 + 2] = b / c;
}

/* ---------------------------------------------------------------- LODs */
function weld() {
  const map = new Map(), remap = new Uint32Array(N), first = [];
  for (let i = 0; i < N; i++) {
    const k = `${pos[i * 3].toFixed(5)},${pos[i * 3 + 1].toFixed(5)},${pos[i * 3 + 2].toFixed(5)}`;
    if (!map.has(k)) { map.set(k, first.length); first.push([]); }
    remap[i] = map.get(k); first[remap[i]].push(i);
  }
  const M = first.length, p = new Float32Array(M * 3), n = new Float32Array(M * 3), c = new Float32Array(M * 3), w = new Float32Array(M * NB);
  first.forEach((g, j) => {
    for (const i of g) {
      for (let k = 0; k < 3; k++) { p[j * 3 + k] += pos[i * 3 + k] / g.length; n[j * 3 + k] += nrm[i * 3 + k]; c[j * 3 + k] += colRaw[i * 3 + k] / g.length; }
      for (let b = 0; b < NB; b++) w[j * NB + b] += W[i * NB + b] / g.length;
    }
    const l = Math.hypot(n[j * 3], n[j * 3 + 1], n[j * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) n[j * 3 + k] /= l;
  });
  const t = [];
  for (let k = 0; k < IC; k += 3) { const a = remap[idx[k]], b = remap[idx[k + 1]], d = remap[idx[k + 2]]; if (a !== b && b !== d && a !== d) t.push(a, b, d); }
  return { p, n, c, w, uv: null, idx: new Uint32Array(t) };
}
const full = { p: pos, n: nrm, c: colRaw, w: W, uv, idx };
const welded = weld();

function blurColour(p, lod) {
  // Average the high-res hide colour around each coarse vertex.
  const r = lod === 3 ? 0.035 : lod === 2 ? 0.02 : 0.009, out = [0, 0, 0];
  let t = 0;
  for (let i = 0; i < N; i += 2) {
    const d = ((p[0] - pos[i * 3]) ** 2 + (p[1] - pos[i * 3 + 1]) ** 2 + (p[2] - pos[i * 3 + 2]) ** 2) / (r * r);
    if (d < 1) { const f = 1 - d; t += f; for (let k = 0; k < 3; k++) out[k] += colRaw[i * 3 + k] * f; }
  }
  return t > 0 ? out.map((v) => v / t) : null;
}

function buildLod(src, tris, error, attrs, lod, flags = ['Permissive', 'Prune']) {
  const n = src.p.length / 3, stride = attrs.length;
  const at = new Float32Array(n * stride);
  for (let i = 0; i < n; i++) attrs.forEach(([arr, comps, c], k) => { at[i * stride + k] = arr[i * comps + c]; });
  const weights = attrs.map((a) => a[3]);
  const [simp, err] = MeshoptSimplifier.simplifyWithAttributes(src.idx, src.p, 3, at, stride, weights, null, tris * 3, error, flags);
  const [remap, unique] = MeshoptSimplifier.compactMesh(simp);
  const P = new Int16Array(unique * 4), Nn = new Int8Array(unique * 4), U = new Uint16Array(unique * 2), C = new Uint8Array(unique * 4), SI = new Uint8Array(unique * 4), SW = new Uint8Array(unique * 4);
  const influences = src.uv ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const j = remap[i];
    if (j === undefined || j === 0xffffffff || j >= unique) continue;
    for (let k = 0; k < 3; k++) {
      P[j * 4 + k] = Math.round(Math.max(-1, Math.min(1, src.p[i * 3 + k] / 0.7)) * 32767);
      Nn[j * 4 + k] = Math.round(src.n[i * 3 + k] * 127);
    }
    if (src.uv) { U[j * 2] = Math.round(Math.max(0, Math.min(1, src.uv[i * 2])) * 65535); U[j * 2 + 1] = Math.round(Math.max(0, Math.min(1, src.uv[i * 2 + 1])) * 65535); }
    const col = !src.uv ? blurColour([src.p[i * 3], src.p[i * 3 + 1], src.p[i * 3 + 2]], lod) : null;
    // sqrt-encoded so 8 bits hold the dark mane without banding
    for (let k = 0; k < 3; k++) C[j * 4 + k] = Math.round(Math.sqrt(col ? col[k] : src.c[i * 3 + k]) * 255);
    const list = [];
    for (let b = 0; b < NB; b++) if (src.w[i * NB + b] > 0.004) list.push([b, src.w[i * NB + b]]);
    list.sort((a, b) => b[1] - a[1]);
    const top = list.slice(0, influences), sum = top.reduce((s, e) => s + e[1], 0) || 1;
    let left = 255;
    top.forEach((e, k) => { SI[j * 4 + k] = e[0]; const q = Math.round((e[1] / sum) * 255); SW[j * 4 + k] = q; left -= q; });
    SW[j * 4] += left;
  }
  console.log(`LOD${lod}: ${unique} verts, ${simp.length / 3} tris, error ${err.toFixed(4)}`);
  return { unique, index: Uint16Array.from(simp), P, Nn, U: src.uv ? U : null, C: src.uv ? null : C, SI, SW };
}
const nA = (s, w) => [0, 1, 2].map((c) => [s.n, 3, c, w]), uA = (s, w) => [0, 1].map((c) => [s.uv, 2, c, w]), cA = (s, w) => [0, 1, 2].map((c) => [s.c, 3, c, w]);
const lods = [
  buildLod(full, 23000, 0.02, [...nA(full, 0.45), ...uA(full, 3)], 0, ['Prune']),
  buildLod(welded, 7200, 0.05, [...nA(welded, 0.2), ...cA(welded, 0.5)], 1),
  buildLod(welded, 2100, 0.2, [...nA(welded, 0.12), ...cA(welded, 0.25)], 2),
  buildLod(welded, 620, 0.5, [...nA(welded, 0.06), ...cA(welded, 0.12)], 3),
];

const chunks = [], pad = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
const head = new Uint32Array(2 + lods.length * 3);
head[0] = 0x32534942; head[1] = lods.length;
lods.forEach((l, i) => head.set([l.unique, l.index.length, l.U ? 1 : 0], 2 + i * 3));
chunks.push(Buffer.from(head.buffer));
for (const l of lods) for (const a of [l.P, l.Nn, l.U ?? l.C, l.SI, l.SW, l.index]) chunks.push(pad(Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
fs.mkdirSync(OUT, { recursive: true });
const file = Buffer.concat(chunks);
fs.writeFileSync(path.join(OUT, 'herd.bin'), file);
console.log('wrote herd.bin', (file.length / 1024).toFixed(0) + ' KB');
