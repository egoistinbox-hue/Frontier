// Offline validation renderer: z-buffered flat-shaded rasterizer writing a PNG.
// Not part of the shipped site – it exists so the sculpt can be checked headlessly.
import zlib from 'node:zlib';
import fs from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function writePNG(path, w, h, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const t = Buffer.from(type, 'ascii');
    const body = Buffer.concat([t, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  fs.writeFileSync(path, Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]));
}

// Simple orbit camera + directional light, flat shading with a ground shadow plane.
export function renderMeshes(meshes, opts = {}) {
  const W = opts.w || 900, H = opts.h || 640;
  const rgb = Buffer.alloc(W * H * 3);
  const zb = new Float32Array(W * H).fill(-Infinity);
  for (let i = 0; i < W * H; i++) {
    const t = i / (W * H);
    rgb[i * 3] = 232 - t * 20;
    rgb[i * 3 + 1] = 236 - t * 22;
    rgb[i * 3 + 2] = 240 - t * 26;
  }
  const target = opts.target || [0.1, 0.38, 0];
  const az = opts.az ?? 0.62, el = opts.el ?? 0.12, dist = opts.dist ?? 2.2;
  const eye = [
    target[0] + Math.cos(el) * Math.cos(az) * dist,
    target[1] + Math.sin(el) * dist,
    target[2] + Math.cos(el) * Math.sin(az) * dist,
  ];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = norm(sub(target, eye));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const fov = opts.fov ?? 0.62;
  const fl = (H / 2) / Math.tan(fov / 2);
  const L = norm(opts.light || [0.55, 0.72, 0.42]);

  const project = (p) => {
    const d = sub(p, eye);
    const x = dot(d, r), y = dot(d, u), z = dot(d, f);
    if (z < 0.02) return null;
    return [(W / 2 + (x / z) * fl), (H / 2 - (y / z) * fl), z];
  };

  const shadowOn = opts.shadow !== false;
  const shadowPlane = (p) => {
    // project to ground plane y=0 along light dir
    const t = p[1] / L[1];
    return [p[0] - L[0] * t, 0.001, p[2] - L[2] * t];
  };

  // draw order: shadow first
  const drawTri = (a, b, c, col, shadowMode) => {
    let A = project(a), B = project(b), C = project(c);
    if (!A || !B || !C) return;
    if (shadowMode) {
      A = project(shadowOn ? shadowPlane(a) : a);
      B = project(shadowOn ? shadowPlane(b) : b);
      C = project(shadowOn ? shadowPlane(c) : c);
      if (!A || !B || !C) return;
    }
    const minx = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
    const maxx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const miny = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
    const maxy = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    if (minx > maxx || miny > maxy) return;
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-8) return;
    const invArea = 1 / area;
    for (let y = miny; y <= maxy; y++) {
      for (let x = minx; x <= maxx; x++) {
        const px = x + 0.5, py = y + 0.5;
        let w0 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) * invArea;
        let w1 = ((C[0] - B[0]) * (py - B[1]) - (px - B[0]) * (C[1] - B[1])) * invArea;
        let w2 = ((A[0] - C[0]) * (py - C[1]) - (px - C[0]) * (A[1] - C[1])) * invArea;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = 1 / (w0 / A[2] + w1 / B[2] + w2 / C[2]);
        const id = y * W + x;
        if (shadowMode) {
          if (zb[id] === -1e9) {
            const k = id * 3;
            rgb[k] = rgb[k] * 0.52 + 10;
            rgb[k + 1] = rgb[k + 1] * 0.52 + 10;
            rgb[k + 2] = rgb[k + 2] * 0.55 + 12;
          }
          continue;
        }
        if (z > zb[id]) {
          zb[id] = z;
          const k = id * 3;
          rgb[k] = Math.min(255, col[0] * 255);
          rgb[k + 1] = Math.min(255, col[1] * 255);
          rgb[k + 2] = Math.min(255, col[2] * 255);
        }
      }
    }
  };
  // shadow sentinel
  zb.fill(-1e9);

  for (const { mesh, color } of meshes) {
    for (let t = 0; t < mesh.idx.length; t += 3) {
      const pa = mesh.v(mesh.idx[t]), pb = mesh.v(mesh.idx[t + 1]), pc = mesh.v(mesh.idx[t + 2]);
      drawTri(pa, pb, pc, [0.1, 0.1, 0.12], true);
    }
  }
  // reset zbuf for real shading
  const zbMain = new Float32Array(W * H).fill(Infinity);
  // re-run main pass with proper depth (nearer = smaller z)
  const drawMain = (a, b, c, col) => {
    const A = project(a), B = project(b), C = project(c);
    if (!A || !B || !C) return;
    const minx = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
    const maxx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const miny = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
    const maxy = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    if (minx > maxx || miny > maxy) return;
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-8) return;
    const invArea = 1 / area;
    for (let y = miny; y <= maxy; y++) {
      for (let x = minx; x <= maxx; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) * invArea;
        const w1 = ((C[0] - B[0]) * (py - B[1]) - (px - B[0]) * (C[1] - B[1])) * invArea;
        const w2 = ((A[0] - C[0]) * (py - C[1]) - (px - C[0]) * (A[1] - C[1])) * invArea;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const zInv = w0 / A[2] + w1 / B[2] + w2 / C[2];
        if (!(zInv > 0)) continue;
        const z = 1 / zInv;
        const id = y * W + x;
        if (z < zbMain[id]) {
          zbMain[id] = z;
          const k = id * 3;
          rgb[k] = Math.min(255, col[0] * 255);
          rgb[k + 1] = Math.min(255, col[1] * 255);
          rgb[k + 2] = Math.min(255, col[2] * 255);
        }
      }
    }
  };

  for (const { mesh, color } of meshes) {
    const nrm = mesh.computeNormals ? mesh.computeNormals() : null;
    for (let t = 0; t < mesh.idx.length; t += 3) {
      const ia = mesh.idx[t], ib = mesh.idx[t + 1], ic = mesh.idx[t + 2];
      const pa = mesh.v(ia), pb = mesh.v(ib), pc = mesh.v(ic);
      let n = cross(sub(pb, pa), sub(pc, pa));
      n = norm(n);
      const lam = Math.max(0, dot(n, L));
      const rim = Math.pow(1 - Math.abs(dot(n, norm(sub(eye, [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3])))), 3);
      const shade = 0.22 + 0.78 * lam + rim * 0.18;
      drawMain(pa, pb, pc, [color[0] * shade, color[1] * shade, color[2] * shade]);
    }
  }
  writePNG(opts.out || 'preview.png', W, H, rgb);
}
