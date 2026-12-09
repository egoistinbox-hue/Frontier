// Naive surface nets: turns a sampled signed-distance grid into a watertight,
// smoothly-shaded triangle mesh.  Chosen over marching cubes because it has no
// giant lookup tables, produces more even triangles and is trivial to smooth.

export function surfaceNets(sdf, nx, ny, nz, origin, step) {
  const cellVerts = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const at = (i, j, k) => sdf[i + nx * (j + ny * k)];

  const pos = [];
  const EDGES = [
    [0, 0, 0, 1, 0, 0],
    [0, 1, 0, 1, 1, 0],
    [0, 0, 1, 1, 0, 1],
    [0, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1, 0],
    [1, 0, 0, 1, 1, 0],
    [0, 0, 1, 0, 1, 1],
    [1, 0, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 1],
    [1, 0, 0, 1, 0, 1],
    [0, 1, 0, 0, 1, 1],
    [1, 1, 0, 1, 1, 1],
  ];

  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        // gather 8 corners
        const v = [
          at(i, j, k), at(i + 1, j, k), at(i, j + 1, k), at(i + 1, j + 1, k),
          at(i, j, k + 1), at(i + 1, j, k + 1), at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1),
        ];
        let mask = 0;
        for (let c = 0; c < 8; c++) if (v[c] < 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const e of EDGES) {
          const a = e[0] + 2 * e[1] + 4 * e[2];
          const b = e[3] + 2 * e[4] + 4 * e[5];
          const va = v[a], vb = v[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += e[0] + (e[3] - e[0]) * t;
          sy += e[1] + (e[4] - e[1]) * t;
          sz += e[2] + (e[5] - e[2]) * t;
          n++;
        }
        if (n === 0) continue;
        cellVerts[cid(i, j, k)] = pos.length / 3;
        pos.push(
          origin[0] + (i + sx / n) * step,
          origin[1] + (j + sy / n) * step,
          origin[2] + (k + sz / n) * step
        );
      }
    }
  }

  const idx = [];
  // one quad per sign-changing grid edge, joining the 4 cells around it
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const s0 = at(i, j, k) < 0;
        // x edge
        if (s0 !== at(i + 1, j, k) < 0) {
          quad(
            cellVerts[cid(i, j - 1, k - 1)], cellVerts[cid(i, j, k - 1)],
            cellVerts[cid(i, j, k)], cellVerts[cid(i, j - 1, k)],
            !s0
          );
        }
        // y edge
        if (s0 !== at(i, j + 1, k) < 0) {
          quad(
            cellVerts[cid(i - 1, j, k - 1)], cellVerts[cid(i - 1, j, k)],
            cellVerts[cid(i, j, k)], cellVerts[cid(i, j, k - 1)],
            !s0
          );
        }
        // z edge
        if (s0 !== at(i, j, k + 1) < 0) {
          quad(
            cellVerts[cid(i - 1, j - 1, k)], cellVerts[cid(i, j - 1, k)],
            cellVerts[cid(i, j, k)], cellVerts[cid(i - 1, j, k)],
            !s0
          );
        }
      }
    }
  }
  return { pos, idx };
}

// Laplacian smoothing with volume preservation (Taubin λ/μ) to remove the
// staircase artefacts surface nets leaves behind.
export function taubin(pos, idx, iterations = 6, lambda = 0.5, mu = -0.53) {
  const src = Array.isArray(pos) ? Float32Array.from(pos) : pos;
  const n = src.length / 3;
  const adj = Array.from({ length: n }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }
  const nb = adj.map((list) => [...new Set(list)]);
  const tmp = new Float32Array(src.length);
  const pass = (f) => {
    for (let i = 0; i < n; i++) {
      const list = nb[i];
      if (!list.length) {
        tmp[i * 3] = src[i * 3];
        tmp[i * 3 + 1] = src[i * 3 + 1];
        tmp[i * 3 + 2] = src[i * 3 + 2];
        continue;
      }
      let ax = 0, ay = 0, az = 0;
      for (const j of list) {
        ax += src[j * 3];
        ay += src[j * 3 + 1];
        az += src[j * 3 + 2];
      }
      ax /= list.length;
      ay /= list.length;
      az /= list.length;
      tmp[i * 3] = src[i * 3] + f * (ax - src[i * 3]);
      tmp[i * 3 + 1] = src[i * 3 + 1] + f * (ay - src[i * 3 + 1]);
      tmp[i * 3 + 2] = src[i * 3 + 2] + f * (az - src[i * 3 + 2]);
    }
    src.set(tmp);
  };
  for (let it = 0; it < iterations; it++) {
    pass(lambda);
    pass(mu);
  }
  return src;
}

export function computeNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      n[i] += nx;
      n[i + 1] += ny;
      n[i + 2] += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
  }
  return n;
}
