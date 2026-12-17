import * as THREE from 'three';
import { clamp, lerp, smoothstep, fbm, rng, TAU } from '../core/math.js';

// ---------------------------------------------------------------------------
// crashterrain.js — small heightfield helper shared by the three crash scenes.
// heightAt(x, z) → metres; colorAt(x, z, y, slope, out) writes linear RGB into
// `out` (THREE.Color); slopes are computed from the height field itself.
// ---------------------------------------------------------------------------

export function heightfieldGeometry({ size, seg, heightAt, colorAt, uvScale = 0.05, focus = null, tight = 0.18 }) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position;
  const n = P.count;
  // Non-uniform grid: cube the coordinates around a focus point so the mesh is
  // ~5x denser at the crash site (smooth hull/sand intersection) and coarse far away.
  if (focus) {
    const half = size * 0.5;
    const mapAxis = (v, c) => {
      const t = clamp((v - c) / half, -1, 1);
      const w = t * (tight + (1 - tight) * t * t);
      return c + w * half;
    };
    for (let i = 0; i < n; i++) {
      P.setX(i, mapAxis(P.getX(i), focus.x));
      P.setZ(i, mapAxis(P.getZ(i), focus.z));
    }
  }
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const aux = new Float32Array(n * 4);
  const tmp = new THREE.Color();
  const e = Math.max(0.35, size / seg * (focus ? 0.35 : 1.2));
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), z = P.getZ(i);
    const y = heightAt(x, z);
    P.setY(i, y);
    const hx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    const hz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const slope = Math.sqrt(hx * hx + hz * hz);
    colorAt(x, z, y, slope, tmp, hx, hz);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    uv[i * 2] = x * uvScale; uv[i * 2 + 1] = z * uvScale;
    aux[i * 4] = 1;
  }
  geo.computeVertexNormals();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', P.clone());
  g.setAttribute('normal', geo.attributes.normal.clone());
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aAux', new THREE.BufferAttribute(aux, 4));
  g.setIndex(geo.index.clone());
  g.computeBoundingSphere();
  geo.dispose();
  return g;
}

// Ploughed trench / burial mound carved along a wreck axis.
// `profiles` is a list of { x0, x1, z, width, height, e1, e2 } in wreck-local
// (along, across) coordinates; `local(x, z)` returns {lx, lz}.
export function burialHeight(x, z, local, profiles) {
  const { lx, lz } = local(x, z);
  let h = 0;
  for (const p of profiles) {
    const dx = lx - (p.x0 + p.x1) * 0.5;
    const half = (p.x1 - p.x0) * 0.5;
    const tx = clamp(1 - Math.abs(dx) / (half * 1.35), 0, 1);
    const ax = smoothstep(0, 0.55, tx) * (p.taper ? (0.35 + 0.65 * tx) : 1);
    const dz = (lz - p.z) / p.width;
    const az = Math.exp(-dz * dz * (p.zsharp ?? 1.4));
    // slightly skewed: steeper on one flank
    h += p.height * ax * az;
  }
  return h;
}

// A loose mound of rubble / broken blocks used around collapsed facades.
export function rubblePile(builder, r, cx, cy, cz, radius, count, cols, opts = {}) {
  for (let i = 0; i < count; i++) {
    const a = r.range(0, TAU), d = Math.sqrt(r()) * radius;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    const hgt = (1 - d / radius) * radius * 0.55;
    const s = r.range(0.25, 0.95) * (0.6 + 0.6 * (1 - d / radius));
    const col = r.pick(cols);
    if (r() < 0.55) {
      builder.at(x, cy + hgt * r.range(0.2, 1.0) + s * 0.2, z, r.range(-0.5, 0.5), r.range(0, TAU), r.range(-0.5, 0.5), 1, 1, 1, (b) => {
        const g = new THREE.BoxGeometry(s * r.range(0.7, 1.6), s * r.range(0.4, 0.9), s * r.range(0.6, 1.4));
        b.add(g, { color: col, aux: [0.75, 0.3, 0.25, 0] });
        g.dispose();
      });
    } else {
      const g = new THREE.IcosahedronGeometry(s * 0.6, 0);
      builder.at(x, cy + hgt * r.range(0.15, 0.8), z, r.range(0, TAU), r.range(0, TAU), 0, 1, r.range(0.5, 1), 1, (b) => {
        b.add(g, { color: col, aux: [0.8, 0.3, 0.2, 0] });
      });
      g.dispose();
    }
  }
  void opts;
}
