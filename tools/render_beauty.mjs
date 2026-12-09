// Offline beauty render of the baked asset: same coat logic as the shader,
// vertex AO, smooth normal shading and a soft contact shadow.
// Produces PNGs used for the README + as a visual sanity check.
import fs from 'node:fs';
import { writePNG } from './raster.js';

// ---------------------------------------------------------------- asset load
function loadBin(path) {
  const buf = fs.readFileSync(path);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let o = 0;
  const u8 = () => dv.getUint8(o++);
  const u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const asc = (n) => { const s = buf.toString('ascii', o, o + n); o += n; return s; };
  if (asc(4) !== 'HYN1') throw new Error('bad magic');
  const count = u32();
  const parts = [];
  const MATS = ['skin', 'eye', 'lid', 'nose', 'claw', 'whisker'];
  for (let p = 0; p < count; p++) {
    const name = asc(u8());
    const mat = MATS[u8()];
    const verts = u32(), idxCount = u32();
    const pos = new Float32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + verts * 12)); o += verts * 12;
    const nrm = new Float32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + verts * 12)); o += verts * 12;
    let ao = null;
    if (mat === 'skin') { ao = new Uint8Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + verts)); o += verts; }
    const idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + idxCount * 4)); o += idxCount * 4;
    parts.push({ name, mat, pos, nrm, ao, idx });
  }
  return parts;
}

// --------------------------------------------------------------- coat colours
const hash31 = (x, y, z) => {
  let h = (Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
};
const vnoise = (x, y, z) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash31(xi + i, yi + j, zi + k);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w
  );
};
const fbm3 = (x, y, z) => 0.5 * vnoise(x, y, z) + 0.25 * vnoise(x * 2.03, y * 2.03, z * 2.03) + 0.125 * vnoise(x * 4.07, y * 4.07, z * 4.07);
const spots = (x, y, z, scale) => {
  const qx = x * scale, qy = y * scale, qz = z * scale;
  const ix = Math.floor(qx), iy = Math.floor(qy), iz = Math.floor(qz);
  const fx = qx - ix, fy = qy - iy, fz = qz - iz;
  let best = 8;
  for (let z2 = -1; z2 <= 1; z2++)
    for (let y2 = -1; y2 <= 1; y2++)
      for (let x2 = -1; x2 <= 1; x2++) {
        const ox = hash31(ix + x2, iy + y2, iz + z2);
        const oy = hash31(ix + x2 + 17.1, iy + y2, iz + z2);
        const oz = hash31(ix + x2, iy + y2 + 31.7, iz + z2);
        const rx = x2 + ox - fx, ry = y2 + oy - fy, rz = z2 + oz - fz;
        const d = rx * rx + ry * ry + rz * rz;
        if (d < best) best = d;
      }
  return Math.sqrt(best);
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixf = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const SKIN_TOP = [0.335, 0.295, 0.232];
const SKIN_BELLY = [0.585, 0.535, 0.462];
const MANE = [0.145, 0.115, 0.088];
const SPOT = [0.06, 0.05, 0.045];

function coatColor(x, y, z, ao) {
  const h = Math.max(0, Math.min(1, (y - 0.02) / 0.85));
  let col = mix(SKIN_BELLY, SKIN_TOP, smoothstep(0.02, 0.55, h));
  // warm shoulder, cooler rump
  col = [
    col[0] * mixf(1.06, 0.94, smoothstep(0.1, 0.6, x)),
    col[1],
    col[2] * mixf(0.92, 1.0, smoothstep(0.1, 0.6, x)),
  ];
  // dorsal mane
  const mane = Math.max(
    smoothstep(-0.035, 0.02, y - 0.735) * smoothstep(0.75, 0.99, 1 - Math.abs(x - 0.02) * 1.05),
    smoothstep(0.11, 0.0, Math.abs(z)) * smoothstep(0.62, 0.74, y)
  );
  col = mix(col, MANE, Math.min(1, mane) * 0.95);
  // spots
  const legFade = smoothstep(0.30, 0.06, y);
  const headFade = smoothstep(0.70, 0.80, x);
  // warp the domain so the cells wander like real fur markings
  const wx = x + (fbm3(x * 7.0, y * 7.0, z * 7.0) - 0.5) * 0.055;
  const wy = y + (fbm3(x * 7.0 + 11.0, y * 7.0, z * 7.0) - 0.5) * 0.055;
  const wz = z + (fbm3(x * 7.0, y * 7.0 + 7.0, z * 7.0) - 0.5) * 0.055;
  const cell = spots(wx * 1.0, wy * 1.42, wz * 1.0, 13.0);
  const blotch = smoothstep(0.30, 0.20, cell);
  // a few spots merge into longer streaks on the flanks
  const merge = smoothstep(0.55, 0.85, fbm3(x * 18.0, y * 18.0, z * 18.0));
  const mask = Math.min(0.9, blotch * (1 - legFade * 0.45) * (1 - headFade));
  col = mix(col, SPOT, Math.min(0.92, mask * 1.15));
  // legs darker
  const legs = smoothstep(0.40, 0.09, y);
  col = mix(col, [0.085, 0.065, 0.055], legs * 0.95);
  // muzzle
  const muzzle = smoothstep(0.72, 0.80, x) * (1 - smoothstep(0.50, 0.60, y));
  col = mix(col, [0.20, 0.16, 0.14], muzzle * 0.85);
  // fur strand brightness
  const strand = fbm3(x * 46, y * 46, z * 46);
  col = col.map((c) => c * (0.92 + 0.16 * strand));
  // AO
  const k = 0.38 + 0.62 * ao;
  return [col[0] * k, col[1] * k, col[2] * k];
}

// ---------------------------------------------------------------- rasteriser
function render(parts, opts) {
  const W = opts.w, H = opts.h;
  const rgb = Buffer.alloc(W * H * 3);
  // background: soft vertical studio gradient
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const r = 34 + 26 * t, g = 36 + 27 * t, b = 40 + 29 * t;
    for (let x = 0; x < W; x++) {
      // subtle warm vignette from the key light side
      const vx = (x / W - 0.28) ** 2 + (t - 0.35) ** 2;
      const glow = Math.max(0, 1 - vx * 2.3) * 26;
      const i = (y * W + x) * 3;
      rgb[i] = r + glow; rgb[i + 1] = g + glow * 0.92; rgb[i + 2] = b + glow * 0.8;
    }
  }
  const zbuf = new Float32Array(W * H).fill(Infinity);
  const shadeBuf = new Float32Array(W * H * 3);

  const target = opts.target;
  const az = opts.az, el = opts.el, dist = opts.dist;
  const eye = [
    target[0] + Math.cos(el) * Math.cos(az) * dist,
    target[1] + Math.sin(el) * dist,
    target[2] + Math.cos(el) * Math.sin(az) * dist,
  ];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l); };
  const f = nrm(sub(target, eye));
  const r = nrm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const fl = (H / 2) / Math.tan(opts.fov / 2);
  const L1 = nrm(opts.keyDir);
  const L2 = nrm(opts.rimDir);
  const proj = (p) => {
    const d = sub(p, eye);
    const z = dot(d, f);
    if (z < 0.03) return null;
    return [W / 2 + (dot(d, r) / z) * fl, H / 2 - (dot(d, u) / z) * fl, z];
  };

  // soft shadow: project geometry onto the ground, accumulate density
  const shadowAcc = new Float32Array(W * H);
  for (const part of parts) {
    if (part.mat === 'whisker') continue;
    const idx = part.idx, pos = part.pos;
    for (let t = 0; t < idx.length; t += 3) {
      const A = idx[t] * 3, B = idx[t + 1] * 3, C = idx[t + 2] * 3;
      const pa = [pos[A], pos[A + 1], pos[A + 2]];
      const pb = [pos[B], pos[B + 1], pos[B + 2]];
      const pc = [pos[C], pos[C + 1], pos[C + 2]];
      const sh = (p) => {
        const k = Math.max(0, p[1]) / L1[1];
        return proj([p[0] - L1[0] * k * 0.55, 0.002, p[2] - L1[2] * k * 0.55]);
      };
      const A2 = sh(pa), B2 = sh(pb), C2 = sh(pc);
      if (!A2 || !B2 || !C2) continue;
      rasterTri(shadowAcc, W, H, A2, B2, C2, 1);
    }
  }
  // blur the shadow a little
  const blurred = new Float32Array(W * H);
  const R = 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let j = -R; j <= R; j += 2) for (let i = -R; i <= R; i += 2) {
      const xx = x + i, yy = y + j;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      s += shadowAcc[yy * W + xx]; n++;
    }
    blurred[y * W + x] = Math.min(1, s / n * 1.6);
  }
  for (let i = 0; i < W * H; i++) {
    const k = 1 - blurred[i] * 0.55;
    rgb[i * 3] *= k; rgb[i * 3 + 1] *= k; rgb[i * 3 + 2] *= k;
  }

  // geometry pass
  for (const part of parts) {
    if (part.mat === 'whisker') continue;
    const { pos, nrm: normals, idx, ao } = part;
    for (let t = 0; t < idx.length; t += 3) {
      const ia = idx[t], ib = idx[t + 1], ic = idx[t + 2];
      const pa = [pos[ia * 3], pos[ia * 3 + 1], pos[ia * 3 + 2]];
      const pb = [pos[ib * 3], pos[ib * 3 + 1], pos[ib * 3 + 2]];
      const pc = [pos[ic * 3], pos[ic * 3 + 1], pos[ic * 3 + 2]];
      const A = proj(pa), B = proj(pb), C = proj(pc);
      if (!A || !B || !C) continue;
      // per-vertex colour + lighting
      const shadeAt = (i, p) => {
        const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
        let base;
        if (part.mat === 'skin') {
          base = coatColor(p[0], p[1], p[2], (ao?.[i] ?? 255) / 255);
        } else if (part.mat === 'eye') base = [0.02, 0.014, 0.012];
        else if (part.mat === 'lid') base = [0.20, 0.13, 0.10];
        else if (part.mat === 'nose') base = [0.06, 0.045, 0.045];
        else base = [0.05, 0.04, 0.035];
        const vdir = nrm(sub(eye, p));
        const lam = Math.max(0, dot([nx, ny, nz], L1));
        const wrap = Math.max(0, (dot([nx, ny, nz], L1) + 0.35) / 1.35);
        const rimL = Math.max(0, dot([nx, ny, nz], L2)) * 0.22;
        const half = nrm([L1[0] + vdir[0], L1[1] + vdir[1], L1[2] + vdir[2]]);
        const spec = Math.pow(Math.max(0, dot([nx, ny, nz], half)), part.mat === 'eye' ? 90 : 14) * (part.mat === 'eye' ? 2.2 : 0.10);
        const amb = 0.16 + 0.14 * ny;
        const k = amb + wrap * 0.62 + rimL * 0.8;
        return [
          base[0] * k + spec + rimL * 0.25 * base[0],
          base[1] * k + spec * 0.98 + rimL * 0.26 * base[1],
          base[2] * k + spec * 0.95 + rimL * 0.3 * base[2],
        ];
      };
      const ca = shadeAt(ia, pa), cb = shadeAt(ib, pb), cc = shadeAt(ic, pc);
      rasterTriShaded(rgb, zbuf, W, H, A, B, C, ca, cb, cc);
    }
  }
  // tonemap + gamma
  for (let i = 0; i < W * H * 3; i += 3) {
    for (let k = 0; k < 3; k++) {
      let v = rgb[i + k] / 255;
      v = Math.max(0, Math.min(1, v));
      rgb[i + k] = Math.pow(v, 1 / 2.2) * 255;
    }
  }
  return rgb;
}

function rasterTri(acc, W, H, A, B, C, val) {
  const minx = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
  const maxx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
  const miny = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
  const maxy = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
  const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
  if (Math.abs(area) < 1e-9) return;
  const inv = 1 / area;
  for (let y = miny; y <= maxy; y++)
    for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) * inv;
      const w1 = ((C[0] - B[0]) * (py - B[1]) - (px - B[0]) * (C[1] - B[1])) * inv;
      const w2 = ((A[0] - C[0]) * (py - C[1]) - (px - C[0]) * (A[1] - C[1])) * inv;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      acc[y * W + x] += val;
    }
}

function rasterTriShaded(rgb, zbuf, W, H, A, B, C, ca, cb, cc) {
  const minx = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
  const maxx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
  const miny = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
  const maxy = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
  const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
  if (Math.abs(area) < 1e-9) return;
  const inv = 1 / area;
  for (let y = miny; y <= maxy; y++)
    for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) * inv;
      const w1 = ((C[0] - B[0]) * (py - B[1]) - (px - B[0]) * (C[1] - B[1])) * inv;
      const w2 = ((A[0] - C[0]) * (py - C[1]) - (px - C[0]) * (A[1] - C[1])) * inv;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const zInv = w0 / A[2] + w1 / B[2] + w2 / C[2];
      if (!(zInv > 0)) continue;
      const z = 1 / zInv;
      // perspective-correct barycentrics
      const bw0 = (w0 / A[2]) / zInv, bw1 = (w1 / B[2]) / zInv, bw2 = (w2 / C[2]) / zInv;
      const id = y * W + x;
      if (z > zbuf[id]) continue;
      zbuf[id] = z;
      for (let k = 0; k < 3; k++) {
        const c = ca[k] * bw0 + cb[k] * bw1 + cc[k] * bw2;
        rgb[id * 3 + k] = Math.max(0, Math.min(255, c * 255));
      }
    }
}

// ------------------------------------------------------------------ main
const parts = loadBin(process.env.ASSET || 'public/hyena.bin');
const views = JSON.parse(process.argv[2] || '[["hero",2.05,0.14,1.85],["profile",1.5708,0.06,1.8],["head",1.15,0.06,0.5]]');
const base = {
  w: 1400, h: 900, fov: 0.52,
  keyDir: [-0.55, 0.62, 0.55], rimDir: [0.6, 0.25, -0.75],
};
for (const v of views) {
  const [name, az, el, dist, tx, ty, tz] = v;
  const t0 = Date.now();
  const rgb = render(parts, {
    ...base,
    az, el, dist,
    target: [tx ?? 0.02, ty ?? 0.45, tz ?? 0],
    w: Number(process.env.W || 1400),
    h: Number(process.env.H || 900),
  });
  writePNG(`render-${name}.png`, Number(process.env.W || 1400), Number(process.env.H || 900), rgb);
  console.log('rendered', name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
