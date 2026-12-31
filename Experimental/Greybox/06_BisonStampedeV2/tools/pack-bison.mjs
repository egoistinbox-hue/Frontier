// Offline asset step: Frontier bison mesh -> re-rigged, re-weighted, 4-LOD herd pack.
//
//   node tools/pack-bison.mjs <path-to-Frontier-checkout> [out]
//
// The source mesh (65k triangles, one animal) is far too heavy for a herd and its
// 28-bone weights only supported very small joint rotations. This script:
//   1. re-applies the rest-stance fixes from the original project,
//   2. paints a new 35-bone skin (scapulae, hump, belly, double neck, apron, beard, tail),
//   3. diffuses the weights over the welded surface so big excursions bend smoothly,
//   4. simplifies to four LODs and quantises every attribute.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

const src = path.resolve(process.argv[2] ?? '../Frontier');
const out = process.argv[3] ?? 'src/assets/bison.pack.bin';
const skeleton = JSON.parse(readFileSync(new URL('../src/bison/skeleton.json', import.meta.url)));
const BONES = skeleton.bones.map((b) => b.name), B = BONES.length;
const at = Object.fromEntries(BONES.map((n, i) => [n, i]));

const { correctRestStance, correctRestNormals } = await import(pathToFileURL(path.join(src, 'bisonRig.js')).href);
const file = readFileSync(path.join(src, 'bison.bin'));
const buf = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const [N, M] = new Uint32Array(buf, 0, 2);
const P = new Float32Array(buf, 8, N * 3).slice();
const NRM = new Float32Array(buf, 8 + N * 12, N * 3).slice();
const UV = new Float32Array(buf, 8 + N * 24, N * 2).slice();
const IDX = new Uint32Array(buf, 8 + N * 32, M).slice();
const original = P.slice();
correctRestStance(P);
correctRestNormals(original, P, NRM, IDX);

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const s = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- topology -------------------------------------------------------------------------
const weldOf = new Uint32Array(N), weldKey = new Map();
let welds = 0;
for (let i = 0; i < N; i++) {
  const k = `${P[i * 3].toFixed(5)},${P[i * 3 + 1].toFixed(5)},${P[i * 3 + 2].toFixed(5)}`;
  if (!weldKey.has(k)) weldKey.set(k, welds++);
  weldOf[i] = weldKey.get(k);
}
const nbr = Array.from({ length: welds }, () => new Set());
for (let t = 0; t < M; t += 3) {
  const a = weldOf[IDX[t]], b = weldOf[IDX[t + 1]], c = weldOf[IDX[t + 2]];
  nbr[a].add(b).add(c); nbr[b].add(a).add(c); nbr[c].add(a).add(b);
}
const wp = new Float32Array(welds * 3);
for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) wp[weldOf[i] * 3 + k] = P[i * 3 + k];

// Tail shells: found through unwelded connectivity and their measured bounds.
const tail = new Uint8Array(welds);
{
  const adj = Array.from({ length: N }, () => []);
  for (let t = 0; t < M; t += 3) { const [a, b, c] = [IDX[t], IDX[t + 1], IDX[t + 2]]; adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b); }
  const seen = new Uint8Array(N); let shells = 0;
  for (let i = 0; i < N; i++) {
    if (seen[i]) continue; seen[i] = 1; const q = [i];
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let h = 0; h < q.length; h++) {
      const j = q[h]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[j * 3 + k]); hi[k] = Math.max(hi[k], P[j * 3 + k]); }
      for (const n of adj[j]) if (!seen[n]) { seen[n] = 1; q.push(n); }
    }
    shells++;
    if (lo[0] > 0.43 && hi[0] > 0.47 && lo[1] > 0.20 && hi[1] < 0.50 && lo[2] > -0.03 && hi[2] < 0.03) for (const j of q) tail[weldOf[j]] = 1;
  }
  console.log(`source ${N} verts / ${M / 3} tris, ${welds} welded, ${shells} shells, ${tail.reduce((a, b) => a + b, 0)} tail verts`);
}

// ---- weight painting (source units: head is -X) -----------------------------------------
function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}
const HIND = { H: [0.33, 0.42], K: [0.285, 0.29], A: [0.395, 0.185], F: [0.36, 0.048] };
let W = new Float32Array(welds * B);
const lock = new Uint8Array(welds);
for (let v = 0; v < welds; v++) {
  const x = wp[v * 3], y = wp[v * 3 + 1], z = wp[v * 3 + 2], az = Math.abs(z), S = z >= 0 ? 'L' : 'R';
  const w = {};
  const move = (from, to, amount) => { if (amount <= 0) return; let sum = 0; for (const f of from) { const d = (w[f] || 0) * amount; w[f] = (w[f] || 0) - d; sum += d; } w[to] = (w[to] || 0) + sum; };
  // Axial chain. The skull boundary leans back towards the crest.
  const xb = -0.275 + (y - 0.45) * 0.155;
  const a1 = s(xb - 0.03, xb + 0.04, x), a2 = s(xb + 0.02, xb + 0.105, x), a3 = s(xb + 0.07, xb + 0.18, x);
  w.head = 1 - a1; w.neck2 = a1 - a2; w.neck1 = a2 - a3;
  const b1 = s(0.02, 0.17, x), b2 = s(0.15, 0.30, x);
  w.body = a3 * (1 - b1); w.lumbar = a3 * (b1 - b2); w.pelvis = a3 * b2;
  // Soft masses.
  move(['body', 'neck1', 'lumbar'], 'hump', 0.85 * s(0.45, 0.60, y) * s(-0.26, -0.15, x) * (1 - s(0.02, 0.17, x)));
  move(['body', 'neck1', 'neck2'], 'apron', 0.85 * (1 - s(0.24, 0.38, y)) * s(-0.325, -0.27, x) * (1 - s(-0.17, -0.10, x)));
  move(['body', 'lumbar', 'pelvis'], 'belly', 0.85 * (1 - s(0.24, 0.41, y)) * s(-0.03, 0.05, x) * (1 - s(0.19, 0.30, x)));
  const ds = Math.hypot((x + 0.10) / 0.13, (y - 0.41) / 0.18);
  move(['body', 'hump', 'neck1', 'apron'], 'scap' + S, 0.82 * (1 - s(0.5, 1.08, ds)) * s(0.05, 0.11, az));
  // Fore limb.
  {
    const lat = mix(s(0.008, 0.022, az), s(0.034, 0.064, az), s(0.14, 0.185, y));
    const lo = mix(-0.15, -0.20, s(0.18, 0.32, y));
    const lon = s(lo - 0.015, lo + 0.025, x) * (1 - s(y < 0.205 ? 0.03 : -0.010, y < 0.205 ? 0.07 : 0.025, x));
    const m = (1 - s(0.24, 0.355, y)) * lat * lon;
    if (m > 0) {
      const flap = s(-0.062, -0.046, x) * s(0.072, 0.092, y), yy = y + 0.06 * flap;
      const c1 = s(0.040, 0.062, y), c2 = Math.min(c1, s(0.090, 0.140, yy)), c3 = Math.min(c2, s(0.19, 0.29, y));
      for (const k of Object.keys(w)) w[k] *= 1 - m;
      w['foreHoof' + S] = m * (1 - c1); w['cannon' + S] = m * (c1 - c2); w['radius' + S] = m * (c2 - c3); w['humerus' + S] = m * c3;
    }
  }
  // Hind limb.
  if (x > 0.15 && !tail[v]) {
    const lat = y < 0.25 ? s(0.010, 0.028, az) : s(0.018, 0.065, az);
    const lon = y < 0.20 ? s(0.24, 0.26, x) : s(0.215, 0.305, x);
    const m = (1 - s(0.32, 0.475, y)) * lat * lon;
    if (m > 0) {
      const e = 6, d1 = segDist(x, y, HIND.H, HIND.K) + 0.004, d2 = segDist(x, y, HIND.K, HIND.A) + 0.004, d3 = segDist(x, y, HIND.A, HIND.F) + 0.004;
      let f = d1 ** -e, t = d2 ** -e, mt = d3 ** -e; const q = f + t + mt; f /= q; t /= q; mt /= q;
      // The point of the hock (calcaneus) is rigid with the metatarsus.
      const heel = s(0.392, 0.418, x) * (1 - s(0.205, 0.24, y)) * s(0.13, 0.165, y);
      const take = (f + t) * heel; f *= 1 - heel; t *= 1 - heel; mt += take;
      const hoof = 1 - s(0.040, 0.062, y);
      for (const k of Object.keys(w)) w[k] *= 1 - m;
      w['femur' + S] = m * f * (1 - hoof); w['tibia' + S] = m * t * (1 - hoof); w['meta' + S] = m * mt * (1 - hoof); w['hindHoof' + S] = m * hoof;
    }
  }
  // Head details.
  move(['head', 'neck2'], 'jaw', (1 - s(0.306, 0.322, y)) * (1 - s(-0.415, -0.365, x)));
  move(['head', 'jaw', 'neck2', 'apron'], 'beard', (1 - s(0.250, 0.300, y)) * (1 - s(-0.355, -0.325, x)));
  move(['head', 'neck2'], 'ear' + S, s(0.093, 0.110, az) * s(-0.342, -0.330, x) * (1 - s(-0.275, -0.255, x)) * (1 - s(0.474, 0.488, y)) * s(0.415, 0.435, y));
  // Tail.
  if (tail[v]) {
    for (const k of Object.keys(w)) w[k] = 0;
    const t3 = s(0.300, 0.350, y), t2 = s(0.365, 0.420, y), t1 = s(0.435, 0.485, y);
    w.tail4 = 1 - t3; w.tail3 = t3 - t2; w.tail2 = t2 - t1; w.tail1 = t1;
  } else if (x > 0.415 && y > 0.44 && az < 0.04) {
    move(['pelvis'], 'tail1', s(0.42, 0.455, x) * s(0.455, 0.49, y) * (1 - s(0.018, 0.04, az)) * 0.8);
  }
  let sum = 0; for (const k of Object.keys(w)) sum += Math.max(0, w[k]);
  for (const k of Object.keys(w)) W[v * B + at[k]] = Math.max(0, w[k]) / sum;
  const horn = az > 0.10 && y > 0.465 && x < -0.325;
  if (y < 0.034 || horn || (x < xb - 0.06 && y > 0.335)) lock[v] = 1;
}
// Surface diffusion: iterations are heavier on the trunk, lighter on the cannon/hoof.
for (let pass = 0; pass < 14; pass++) {
  const next = W.slice();
  for (let v = 0; v < welds; v++) {
    if (lock[v] || !nbr[v].size) continue;
    const y = wp[v * 3 + 1]; if (y < 0.16 && pass > 3) continue; if (tail[v] && pass > 6) continue;
    const n = nbr[v]; for (let k = 0; k < B; k++) { let a = 0; for (const q of n) a += W[q * B + k]; next[v * B + k] = mix(W[v * B + k], a / n.size, 0.5); }
  }
  W = next;
}
const JI = new Uint8Array(N * 4), JW = new Uint8Array(N * 4);
for (let i = 0; i < N; i++) {
  const v = weldOf[i], list = [];
  for (let k = 0; k < B; k++) if (W[v * B + k] > 0.004) list.push([k, W[v * B + k]]);
  list.sort((a, b) => b[1] - a[1]); list.length = Math.min(4, list.length);
  const total = list.reduce((a, b) => a + b[1], 0); let left = 255;
  list.forEach(([k, w], j) => { const q = j === list.length - 1 ? left : Math.min(left, Math.round(w / total * 255)); JI[i * 4 + j] = k; JW[i * 4 + j] = q; left -= q; });
}

// ---- masks: r fur length, g shoulder muscle, b haunch muscle, a lower-leg dust ------------
const MASK = new Uint8Array(N * 4);
for (let i = 0; i < N; i++) {
  const x = P[i * 3], y = P[i * 3 + 1], az = Math.abs(P[i * 3 + 2]);
  const cape = 1 - s(-0.01, 0.05, x - 0.55 * Math.max(0, y - 0.53) * 2);
  const face = (1 - s(-0.47, -0.42, x)) * (1 - s(0.36, 0.42, y)), horn = az > 0.10 && y > 0.465 && x < -0.325 ? 1 : 0;
  const shin = 1 - s(0.12, 0.17, y), eye = az > 0.045 ? 1 - s(0.016, 0.036, Math.hypot(x + 0.398, y - 0.437)) : 0;
  const fur = clamp(cape * (1 - face) * (1 - horn) * (1 - shin) * (1 - eye) + (tail[weldOf[i]] ? 0.5 : 0) + 0.10 * (1 - horn));
  const sh = (1 - s(0.55, 1.1, Math.hypot((x + 0.11) / 0.11, (y - 0.36) / 0.12))) * s(0.06, 0.11, az);
  const ha = (1 - s(0.55, 1.1, Math.hypot((x - 0.33) / 0.12, (y - 0.38) / 0.13))) * s(0.05, 0.10, az);
  MASK.set([fur * 255, sh * 255, ha * 255, (1 - s(0.06, 0.24, y)) * 255].map((q) => Math.round(clamp(q, 0, 255))), i * 4);
}

// ---- LODs ---------------------------------------------------------------------------------
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const attr = new Float32Array(N * 5);
for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) attr[i * 5 + k] = NRM[i * 3 + k]; attr[i * 5 + 3] = UV[i * 2]; attr[i * 5 + 4] = UV[i * 2 + 1]; }
const targets = [21000, 6200, 1900, 560], lods = [];
let from = IDX;
for (const [level, tris] of targets.entries()) {
  const weights = level < 2 ? [0.22, 0.22, 0.22, 0.6, 0.6] : [0.08, 0.08, 0.08, 0.25, 0.25];
  let [ids, error] = MeshoptSimplifier.simplifyWithAttributes(from, P, 3, attr, 5, weights, null, tris * 3, 1, level > 1 ? ['Prune', 'Permissive'] : level > 0 ? ['Prune'] : []);
  if (ids.length > tris * 3 * 1.35) console.log(`  LOD${level} stopped at ${ids.length / 3} tris (seams)`);
  ids = ids.slice(); from = ids.slice();
  const [remap, unique] = MeshoptEncoder.reorderMesh(ids, true, false);
  lods.push({ ids, remap, unique, error });
  console.log(`LOD${level}: ${ids.length / 3} tris, ${unique} verts, error ${error.toFixed(4)}`);
}

// ---- write ----------------------------------------------------------------------------------
const align = (n) => (n + 3) & ~3, SCALE = 2.75, RANGE = 2;
let size = 16 + lods.length * 8;
for (const l of lods) size += l.unique * 28 + align(l.ids.length * 2);
const bin = new ArrayBuffer(size), dv = new DataView(bin); let o = 0;
for (const v of [0x32534942, RANGE, B, lods.length]) { dv.setUint32(o, v, true); o += 4; }
for (const l of lods) { dv.setUint32(o, l.unique, true); dv.setUint32(o + 4, l.ids.length, true); o += 8; }
for (const l of lods) {
  const n = l.unique, pos = new Int16Array(bin, o, n * 4); o += n * 8;
  const nor = new Int8Array(bin, o, n * 4); o += n * 4;
  const uv = new Uint16Array(bin, o, n * 2); o += n * 4;
  const ji = new Uint8Array(bin, o, n * 4); o += n * 4;
  const jw = new Uint8Array(bin, o, n * 4); o += n * 4;
  const mk = new Uint8Array(bin, o, n * 4); o += n * 4;
  for (let i = 0; i < N; i++) {
    const r = l.remap[i]; if (r === undefined || r === 0xffffffff) continue;
    const q = (v) => Math.round(clamp(v * SCALE / RANGE, -1, 1) * 32767), nq = (v) => Math.round(clamp(v, -1, 1) * 127);
    pos.set([q(P[i * 3 + 2]), q(P[i * 3 + 1]), q(-P[i * 3]), 0], r * 4);
    nor.set([nq(NRM[i * 3 + 2]), nq(NRM[i * 3 + 1]), nq(-NRM[i * 3]), 0], r * 4);
    uv.set([Math.round(clamp(UV[i * 2]) * 65535), Math.round(clamp(UV[i * 2 + 1]) * 65535)], r * 2);
    for (let k = 0; k < 4; k++) { ji[r * 4 + k] = JI[i * 4 + k]; jw[r * 4 + k] = JW[i * 4 + k]; mk[r * 4 + k] = MASK[i * 4 + k]; }
  }
  new Uint16Array(bin, o, l.ids.length).set(l.ids); o += align(l.ids.length * 2);
}
writeFileSync(out, Buffer.from(bin));
console.log(`${out}: ${(size / 1024).toFixed(0)} KiB, ${B} bones`);
