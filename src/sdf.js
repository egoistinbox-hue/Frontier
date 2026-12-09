// Signed-distance-field sculpting + surface-nets meshing.
//
// Instead of gluing primitives together (which reads as a "balloon animal"),
// the animal is described as one continuous distance field: soft-unioned
// capsules and ellipsoids.  A surface-nets (dual contouring) pass turns the
// zero level set into a single watertight, smoothly blended skin — that is
// what makes shoulders flow into ribcage, neck into skull, legs into haunch.

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ---- SDF primitives -------------------------------------------------------

// Tapered capsule from a→b with radii ra→rb (distance to a cone with round caps).
export function capsule(ax, ay, az, bx, by, bz, ra, rb) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const len2 = bax * bax + bay * bay + baz * baz || 1e-9;
  const rmax = Math.max(ra, rb);
  const fn = function (x, y, z) {
    const px = x - ax, py = y - ay, pz = z - az;
    let h = (px * bax + py * bay + pz * baz) / len2;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - bax * h, dy = py - bay * h, dz = pz - baz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
  fn.bound = {
    min: [Math.min(ax, bx) - rmax, Math.min(ay, by) - rmax, Math.min(az, bz) - rmax],
    max: [Math.max(ax, bx) + rmax, Math.max(ay, by) + rmax, Math.max(az, bz) + rmax],
  };
  return fn;
}

export function sphere(cx, cy, cz, r) {
  const fn = function (x, y, z) {
    const dx = x - cx, dy = y - cy, dz = z - cz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
  fn.bound = { min: [cx - r, cy - r, cz - r], max: [cx + r, cy + r, cz + r] };
  return fn;
}

export function ellipsoid(cx, cy, cz, rx, ry, rz) {
  const irx = 1 / rx, iry = 1 / ry, irz = 1 / rz;
  const fn = function (x, y, z) {
    const dx = (x - cx) * irx, dy = (y - cy) * iry, dz = (z - cz) * irz;
    const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (k0 < 1e-6) return -Math.min(rx, ry, rz);
    const qx = (x - cx) / (rx * rx), qy = (y - cy) / (ry * ry), qz = (z - cz) / (rz * rz);
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return (k0 * (k0 - 1)) / k1;
  };
  fn.bound = { min: [cx - rx, cy - ry, cz - rz], max: [cx + rx, cy + ry, cz + rz] };
  return fn;
}

// Ellipsoid rotated about the X axis by `pitch` (radians) — for angled muscles.
export function ellipsoidX(cx, cy, cz, rx, ry, rz, pitch) {
  const c = Math.cos(-pitch), s = Math.sin(-pitch);
  const base = ellipsoid(0, 0, 0, rx, ry, rz);
  return function (x, y, z) {
    const dx = x - cx, dy = y - cy, dz = z - cz;
    // rotate point into local frame
    const ly = dy * c - dz * s;
    const lz = dy * s + dz * c;
    return base(dx, ly, lz);
  };
}

// Smooth minimum (polynomial) — the blending radius k controls how "melty"
// the union is.  Small k = crisp muscle separation, large k = soft flesh.
export function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}

// ---- field helpers -------------------------------------------------------

// Soft-union a list of field functions with one blend radius.
export function blendFields(fields, k) {
  const n = fields.length;
  const fns = fields.slice();
  return function (x, y, z) {
    let d = fns[0](x, y, z);
    for (let i = 1; i < n; i++) d = smin(d, fns[i](x, y, z), k);
    return d;
  };
}

/**
 * Soft-union a list of {fn, k} parts, skipping any part whose bounding box is
 * farther than its blend radius from the sample point.  This keeps a field
 * built from ~100 primitives cheap enough to sample millions of times.
 */
export function unionPruned(parts) {
  const fns = parts.map((p) => p.fn);
  const ks = parts.map((p) => p.k);
  const bounds = parts.map((p) => p.fn.bound || p.fn.parentBound);
  const n = parts.length;
  return function (x, y, z) {
    let d = Infinity;
    for (let i = 0; i < n; i++) {
      const b = bounds[i];
      if (b) {
        const k = ks[i];
        if (
          x < b.min[0] - k || x > b.max[0] + k ||
          y < b.min[1] - k || y > b.max[1] + k ||
          z < b.min[2] - k || z > b.max[2] + k
        ) continue;
      }
      const v = fns[i](x, y, z);
      d = d === Infinity ? v : smin(d, v, ks[i]);
    }
    return d === Infinity ? 1e3 : d;
  };
}

// Build a single field function from a list of {fn, k} parts.
// Each part is soft-unioned into the accumulator with its own blend radius.
export function unionField(parts) {
  const fns = parts.map((p) => p.fn);
  const ks = parts.map((p) => p.k);
  const n = parts.length;
  return function (x, y, z) {
    let d = fns[0](x, y, z);
    for (let i = 1; i < n; i++) {
      d = smin(d, fns[i](x, y, z), ks[i]);
    }
    return d;
  };
}

// Carve `neg` out of `base`.
export function subtract(base, negs) {
  return function (x, y, z) {
    let d = base(x, y, z);
    for (const n of negs) d = Math.max(d, -n(x, y, z));
    return d;
  };
}

// ---- surface nets -------------------------------------------------------

/**
 * Extract an indexed triangle mesh from a signed distance field.
 * @param {(x:number,y:number,z:number)=>number} field
 * @param {{min:number[],max:number[]}} bounds
 * @param {number} cell voxel size in metres
 * @param {{smooth?:number}} opts Taubin smoothing iterations
 */
export function surfaceNets(field, bounds, cell, opts = {}) {
  const [x0, y0, z0] = bounds.min;
  const [x1, y1, z1] = bounds.max;
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const ny = Math.ceil((y1 - y0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;

  const grid = new Float32Array(nx * ny * nz);
  let p = 0;
  for (let k = 0; k < nz; k++) {
    const z = z0 + k * cell;
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * cell;
      for (let i = 0; i < nx; i++) {
        grid[p++] = field(x0 + i * cell, y, z);
      }
    }
  }
  const at = (i, j, k) => grid[i + nx * (j + ny * k)];

  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const cellIdx = (i, j, k) => i + cx * (j + cy * k);

  const verts = [];
  // 12 edges of the voxel cube, as corner index pairs
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const C = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const vals = new Float32Array(8);

  let vi = 0;
  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = at(i + C[c][0], j + C[c][1], k + C[c][2]);
          vals[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = EDGES[e][0], b = EDGES[e][1];
          const va = vals[a], vb = vals[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          sx += C[a][0] + (C[b][0] - C[a][0]) * t;
          sy += C[a][1] + (C[b][1] - C[a][1]) * t;
          sz += C[a][2] + (C[b][2] - C[a][2]) * t;
          cnt++;
        }
        if (!cnt) continue;
        verts.push(
          x0 + (i + sx / cnt) * cell,
          y0 + (j + sy / cnt) * cell,
          z0 + (k + sz / cnt) * cell
        );
        cellVert[cellIdx(i, j, k)] = vi++;
      }
    }
  }

  // Quads across every sign-changing grid edge, joining the 4 cells around it.
  const idx = [];
  const cv = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cellVert[cellIdx(i, j, k)]);
  const grad = (x, y, z) => {
    const h = cell * 0.5;
    return [
      field(x + h, y, z) - field(x - h, y, z),
      field(x, y + h, z) - field(x, y - h, z),
      field(x, y, z + h) - field(x, y, z - h),
    ];
  };

  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const s0 = at(i, j, k) < 0;
        // X edge
        if (i < nx - 1 && s0 !== at(i + 1, j, k) < 0) {
          const q = [
            cv(i, j - 1, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i, j - 1, k),
          ];
          emitQuad(q, x0 + (i + 0.5) * cell, y0 + j * cell, z0 + k * cell);
        }
        // Y edge
        if (j < ny - 1 && s0 !== at(i, j + 1, k) < 0) {
          const q = [
            cv(i - 1, j, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i - 1, j, k),
          ];
          emitQuad(q, x0 + i * cell, y0 + (j + 0.5) * cell, z0 + k * cell);
        }
        // Z edge
        if (k < nz - 1 && s0 !== at(i, j, k + 1) < 0) {
          const q = [
            cv(i - 1, j - 1, k), cv(i, j - 1, k), cv(i, j, k), cv(i - 1, j, k),
          ];
          emitQuad(q, x0 + i * cell, y0 + j * cell, z0 + (k + 0.5) * cell);
        }
      }
    }
  }

  function emitQuad(q, ex, ey, ez) {
    if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) return;
    const g = grad(ex, ey, ez);
    // geometric normal of the quad
    const ax = verts[q[0] * 3], ay = verts[q[0] * 3 + 1], az = verts[q[0] * 3 + 2];
    const bx = verts[q[1] * 3], by = verts[q[1] * 3 + 1], bz = verts[q[1] * 3 + 2];
    const cx2 = verts[q[2] * 3], cy2 = verts[q[2] * 3 + 1], cz2 = verts[q[2] * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx2 - ax, vy = cy2 - ay, vz = cz2 - az;
    const nX = uy * vz - uz * vy, nY = uz * vx - ux * vz, nZ = ux * vy - uy * vx;
    // field increases outward, so the normal must agree with the gradient
    const flip = nX * g[0] + nY * g[1] + nZ * g[2] < 0;
    if (flip) {
      idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    } else {
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }

  // Taubin smoothing (λ/μ) — evens out voxel stair-stepping without shrinking.
  const smoothIter = opts.smooth === undefined ? 4 : opts.smooth;
  let out = new Float32Array(verts);
  if (smoothIter > 0) taubin(out, idx, smoothIter);

  return { positions: out, indices: new Uint32Array(idx) };
}

function buildAdjacency(idx, vcount) {
  const deg = new Uint32Array(vcount);
  // every triangle corner contributes two neighbours (previous and next)
  for (let i = 0; i < idx.length; i++) deg[idx[i]] += 2;
  const off = new Uint32Array(vcount + 1);
  for (let i = 0; i < vcount; i++) off[i + 1] = off[i] + deg[i];
  const nb = new Uint32Array(idx.length * 2);
  const cur = off.slice(0, vcount);
  for (let t = 0; t < idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e], b = idx[t + ((e + 1) % 3)];
      nb[cur[a]++] = b;
      nb[cur[b]++] = a;
    }
  }
  return { off, nb };
}

function taubin(verts, idx, iters) {
  const n = verts.length / 3;
  const { off, nb } = buildAdjacency(idx, n);
  const tmp = new Float32Array(verts.length);
  const pass = (lambda) => {
    for (let i = 0; i < n; i++) {
      let sx = 0, sy = 0, sz = 0;
      const s = off[i], e = off[i + 1];
      const c = e - s;
      for (let q = s; q < e; q++) {
        const j = nb[q] * 3;
        sx += verts[j]; sy += verts[j + 1]; sz += verts[j + 2];
      }
      if (c === 0) { tmp[i * 3] = verts[i * 3]; tmp[i * 3 + 1] = verts[i * 3 + 1]; tmp[i * 3 + 2] = verts[i * 3 + 2]; continue; }
      sx /= c; sy /= c; sz /= c;
      tmp[i * 3] = verts[i * 3] + lambda * (sx - verts[i * 3]);
      tmp[i * 3 + 1] = verts[i * 3 + 1] + lambda * (sy - verts[i * 3 + 1]);
      tmp[i * 3 + 2] = verts[i * 3 + 2] + lambda * (sz - verts[i * 3 + 2]);
    }
    verts.set(tmp);
  };
  for (let it = 0; it < iters; it++) {
    pass(0.55);
    pass(-0.60);
  }
}
