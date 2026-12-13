import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { mulberry32, fbm3D } from './WebSubstrateGenerator.js';

/**
 * Fast typed-array 3D silk strand collector (supports 30,000+ real geometric silk threads cleanly)
 */
class StrandCollector {
  constructor(initialVerts = 262144, initialIndices = 524288) {
    this.vCap = initialVerts;
    this.iCap = initialIndices;
    this.vCount = 0;
    this.iCount = 0;

    this.pos = new Float32Array(this.vCap * 3);
    this.dir = new Float32Array(this.vCap * 3);
    this.meta = new Float32Array(this.vCap * 4);
    this.side = new Float32Array(this.vCap);
    this.idx = new Uint32Array(this.iCap);

    this.strandCount = 0;
    this._dir = new THREE.Vector3();
  }

  _ensureVerts(needed) {
    if (this.vCount + needed <= this.vCap) return;
    let nextCap = this.vCap * 2;
    while (nextCap < this.vCount + needed) nextCap *= 2;
    const grow = (old, stride) => {
      const arr = new Float32Array(nextCap * stride);
      arr.set(old);
      return arr;
    };
    this.pos = grow(this.pos, 3);
    this.dir = grow(this.dir, 3);
    this.meta = grow(this.meta, 4);
    this.side = grow(this.side, 1);
    this.vCap = nextCap;
  }

  _ensureIndices(needed) {
    if (this.iCount + needed <= this.iCap) return;
    let nextCap = this.iCap * 2;
    while (nextCap < this.iCount + needed) nextCap *= 2;
    const arr = new Uint32Array(nextCap);
    arr.set(this.idx);
    this.idx = arr;
    this.iCap = nextCap;
  }

  addPolyline(pts, thickness = 0.16, seed = 0, pinMode = 0) {
    const n = pts.length;
    if (n < 2) return;
    this.strandCount++;

    this._ensureVerts(n * 2);
    this._ensureIndices((n - 1) * 6);

    const baseVertex = this.vCount;
    const d = this._dir;

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (i === 0) d.subVectors(pts[1], pts[0]);
      else if (i === n - 1) d.subVectors(pts[n - 1], pts[n - 2]);
      else d.subVectors(pts[i + 1], pts[i - 1]);
      const lenSq = d.lengthSq();
      if (lenSq < 1e-10) d.set(0, 1, 0);
      else d.multiplyScalar(1 / Math.sqrt(lenSq));

      const pin = pinMode === 0 ? Math.sin(u * Math.PI) : u;
      const p = pts[i];

      for (let s = 0; s < 2; s++) {
        const vi = this.vCount++;
        const v3 = vi * 3;
        const v4 = vi * 4;
        this.pos[v3] = p.x;
        this.pos[v3 + 1] = p.y;
        this.pos[v3 + 2] = p.z;
        this.dir[v3] = d.x;
        this.dir[v3 + 1] = d.y;
        this.dir[v3 + 2] = d.z;
        this.meta[v4] = u;
        this.meta[v4 + 1] = pin;
        this.meta[v4 + 2] = thickness;
        this.meta[v4 + 3] = seed;
        this.side[vi] = s === 0 ? -1 : 1;
      }
    }

    for (let i = 0; i < n - 1; i++) {
      const a = baseVertex + i * 2;
      const b = a + 1;
      const c = a + 2;
      const dIdx = a + 3;
      this.idx[this.iCount++] = a;
      this.idx[this.iCount++] = c;
      this.idx[this.iCount++] = b;
      this.idx[this.iCount++] = b;
      this.idx[this.iCount++] = c;
      this.idx[this.iCount++] = dIdx;
    }
  }

  addCatenary(a, b, sag = 0.06, segments = 4, thickness = 0.14, seed = 0, pinMode = 0, lateralBow = null) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const arch = Math.sin(t * Math.PI);
      p.y -= arch * sag;
      if (lateralBow) p.addScaledVector(lateralBow, arch);
      pts.push(p);
    }
    this.addPolyline(pts, thickness, seed, pinMode);
  }

  addBraidedCable(a, b, sag = 0.14, thickness = 0.48, seed = 0) {
    this.addCatenary(a, b, sag, 8, thickness, seed);
    const perp = new THREE.Vector3(-(b.z - a.z), 0.25, b.x - a.x).normalize();
    const pts2 = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * (sag + 0.015);
      p.addScaledVector(perp, Math.sin(t * Math.PI * 3.0 + seed) * 0.025);
      pts2.push(p);
    }
    this.addPolyline(pts2, thickness * 0.58, seed + 0.31);
  }

  /**
   * Parabolic string-art corner gusset (creates organic curved web crescents purely from threads!)
   */
  addParabolicGusset(a, corner, b, sag = 0.06, count = 14, thickness = 0.11, seed = 0) {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p0 = new THREE.Vector3().lerpVectors(a, corner, t);
      const p1 = new THREE.Vector3().lerpVectors(corner, b, t);
      this.addCatenary(p0, p1, sag * Math.sin(t * Math.PI), 4, thickness, seed + i * 0.07);
    }
  }

  addGussetFan(apex, baseA, baseB, sag = 0.06, count = 10, thickness = 0.11, seed = 0) {
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const target = new THREE.Vector3().lerpVectors(baseA, baseB, f);
      this.addCatenary(apex, target, sag * (0.7 + 0.5 * Math.sin(f * Math.PI)), 4, thickness, seed + i * 0.11);
    }
  }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos.subarray(0, this.vCount * 3), 3));
    geo.setAttribute('aStrandDir', new THREE.BufferAttribute(this.dir.subarray(0, this.vCount * 3), 3));
    geo.setAttribute('aStrandMeta', new THREE.BufferAttribute(this.meta.subarray(0, this.vCount * 4), 4));
    geo.setAttribute('aRibbonSide', new THREE.BufferAttribute(this.side.subarray(0, this.vCount), 1));
    geo.setIndex(new THREE.BufferAttribute(this.idx.subarray(0, this.iCount), 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Collects 3D prey bodies (inside silk-wrapped cocoons), egg sacs & trapped debris flecks
 */
class SacCollector {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.metas = []; // x=pin, y=warmth(0=dark prey/debris, 1=egg sac), z=scale, w=seed
    this.indices = [];
    this.sacCount = 0;
  }

  addSac(center, radii, warmth, seed, rng, countAsSac = true) {
    if (countAsSac) this.sacCount++;
    const segU = warmth > 0.8 ? 18 : 20;
    const segV = warmth > 0.8 ? 14 : 16;
    const geo = new THREE.SphereGeometry(1, segU, segV);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const baseVertex = this.positions.length / 3;

    const rotY = rng() * Math.PI * 2;
    const tiltX = (rng() - 0.5) * 0.65;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, (rng() - 0.5) * 0.55));

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (warmth > 0.8) {
        // Ref 3: Slightly teardrop / organic dimpled ivory egg sac
        const tear = 1.0 - v.y * 0.16;
        const dimp = 0.94 + 0.10 * fbm3D(v.x * 3.8 + seed * 5.0, v.y * 3.8, v.z * 3.8, 3);
        v.set(v.x * radii.x * tear * dimp, v.y * radii.y * dimp, v.z * radii.z * tear * dimp);
      } else if (warmth > 0.25) {
        // Ref 2: Lumpy multi-lobed silk-wrapped prey cocoon (pinched thorax/abdomen + wrapped limbs)
        const pinch = 0.85 + 0.28 * Math.sin(v.y * 3.8 + seed * 1.9) + 0.14 * Math.cos(v.x * 3.2 + v.y * 2.5);
        const lump = 0.80 + 0.44 * fbm3D(v.x * 2.5 + seed * 7.3, v.y * 2.9, v.z * 2.5, 4);
        const asym = 1.0 + 0.18 * Math.sin(v.z * 2.6 + v.y * 2.1 + seed);
        v.set(v.x * radii.x * pinch * lump * asym, v.y * radii.y * (0.94 + 0.12 * lump), v.z * radii.z * pinch * lump);
      } else {
        // Debris / trapped dirt fleck
        const lump = 0.80 + 0.40 * fbm3D(v.x * 2.5 + seed * 7, v.y * 2.5, v.z * 2.5, 3);
        v.set(v.x * radii.x * lump, v.y * radii.y * lump, v.z * radii.z * lump);
      }
      v.applyQuaternion(q).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      this.metas.push(countAsSac ? 0.55 : 0.08, warmth, radii.y, seed);
    }

    const idx = geo.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        this.indices.push(baseVertex + idx.getX(i));
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        this.indices.push(baseVertex + i);
      }
    }
    geo.dispose();
  }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('aSacMeta', new THREE.Float32BufferAttribute(this.metas, 4));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

function makeBasis(dir) {
  const fwd = dir.clone().normalize();
  const ref = Math.abs(fwd.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(ref, fwd).normalize();
  const up = new THREE.Vector3().crossVectors(fwd, right).normalize();
  return { fwd, right, up };
}

/**
 * Fast 3D uniform-grid ray-triangle accelerator
 */
export class SpatialRaycastAccelerator {
  constructor(mesh, cellSize = 1.8) {
    this.cellSize = cellSize;
    this.cells = new Map();
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const idx = geo.index;

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();

    const triCount = idx ? idx.count / 3 : pos.count / 3;
    this.tris = new Float32Array(triCount * 9);

    const inv = 1 / cellSize;
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      a.fromBufferAttribute(pos, i0);
      b.fromBufferAttribute(pos, i1);
      c.fromBufferAttribute(pos, i2);

      const off = t * 9;
      this.tris[off] = a.x; this.tris[off + 1] = a.y; this.tris[off + 2] = a.z;
      this.tris[off + 3] = b.x; this.tris[off + 4] = b.y; this.tris[off + 5] = b.z;
      this.tris[off + 6] = c.x; this.tris[off + 7] = c.y; this.tris[off + 8] = c.z;

      const minX = Math.floor(Math.min(a.x, b.x, c.x) * inv);
      const minY = Math.floor(Math.min(a.y, b.y, c.y) * inv);
      const minZ = Math.floor(Math.min(a.z, b.z, c.z) * inv);
      const maxX = Math.floor(Math.max(a.x, b.x, c.x) * inv);
      const maxY = Math.floor(Math.max(a.y, b.y, c.y) * inv);
      const maxZ = Math.floor(Math.max(a.z, b.z, c.z) * inv);

      for (let gx = minX; gx <= maxX; gx++) {
        for (let gy = minY; gy <= maxY; gy++) {
          for (let gz = minZ; gz <= maxZ; gz++) {
            const key = `${gx},${gy},${gz}`;
            let list = this.cells.get(key);
            if (!list) {
              list = [];
              this.cells.set(key, list);
            }
            list.push(t);
          }
        }
      }
    }
    this._ray = new THREE.Ray();
    this._va = new THREE.Vector3();
    this._vb = new THREE.Vector3();
    this._vc = new THREE.Vector3();
    this._hit = new THREE.Vector3();
    this._visited = new Set();
  }

  raycast(origin, dir, maxDist) {
    const d = dir.clone().normalize();
    this._ray.set(origin, d);
    const inv = 1 / this.cellSize;

    let gx = Math.floor(origin.x * inv);
    let gy = Math.floor(origin.y * inv);
    let gz = Math.floor(origin.z * inv);

    const stepX = d.x >= 0 ? 1 : -1;
    const stepY = d.y >= 0 ? 1 : -1;
    const stepZ = d.z >= 0 ? 1 : -1;

    const nextX = ((gx + (stepX > 0 ? 1 : 0)) * this.cellSize - origin.x) / (d.x || 1e-9);
    const nextY = ((gy + (stepY > 0 ? 1 : 0)) * this.cellSize - origin.y) / (d.y || 1e-9);
    const nextZ = ((gz + (stepZ > 0 ? 1 : 0)) * this.cellSize - origin.z) / (d.z || 1e-9);

    let tMaxX = Math.abs(d.x) < 1e-8 ? Infinity : nextX;
    let tMaxY = Math.abs(d.y) < 1e-8 ? Infinity : nextY;
    let tMaxZ = Math.abs(d.z) < 1e-8 ? Infinity : nextZ;

    const tDeltaX = Math.abs(d.x) < 1e-8 ? Infinity : this.cellSize / Math.abs(d.x);
    const tDeltaY = Math.abs(d.y) < 1e-8 ? Infinity : this.cellSize / Math.abs(d.y);
    const tDeltaZ = Math.abs(d.z) < 1e-8 ? Infinity : this.cellSize / Math.abs(d.z);

    let bestDist = maxDist;
    let bestPt = null;
    this._visited.clear();
    let tCurr = 0;

    for (let step = 0; step < 36 && tCurr <= bestDist; step++) {
      const list = this.cells.get(`${gx},${gy},${gz}`);
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const ti = list[i];
          if (this._visited.has(ti)) continue;
          this._visited.add(ti);
          const off = ti * 9;
          this._va.set(this.tris[off], this.tris[off + 1], this.tris[off + 2]);
          this._vb.set(this.tris[off + 3], this.tris[off + 4], this.tris[off + 5]);
          this._vc.set(this.tris[off + 6], this.tris[off + 7], this.tris[off + 8]);
          const res = this._ray.intersectTriangle(this._va, this._vb, this._vc, false, this._hit);
          if (res) {
            const dist = origin.distanceTo(res);
            if (dist < bestDist) {
              bestDist = dist;
              bestPt = res.clone();
            }
          }
        }
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        tCurr = tMaxX;
        tMaxX += tDeltaX;
        gx += stepX;
      } else if (tMaxY < tMaxZ) {
        tCurr = tMaxY;
        tMaxY += tDeltaY;
        gy += stepY;
      } else {
        tCurr = tMaxZ;
        tMaxZ += tDeltaZ;
        gz += stepZ;
      }
    }
    return bestPt;
  }
}

/**
 * Generates 100% real 3D interwoven silk strands across all 5 web archetypes (zero fake sheet textures!)
 */
export function generateProceduralWebs({
  substrateMesh,
  accel,
  zones,
  seed = 1337,
  tension = 0.68,
  density = 1.0,
  enabledTypes = { funnel: true, cobweb: true, drape: true, portal: true, orb: true }
}) {
  const rng = mulberry32(seed + 4099);
  const rayAccel = accel || new SpatialRaycastAccelerator(substrateMesh, 1.8);
  let anchorHits = 0;

  const raycastSurface = (origin, dir, maxDist = 8.0) => {
    const hit = rayAccel.raycast(origin, dir, maxDist);
    if (hit) {
      anchorHits++;
      return hit;
    }
    return null;
  };

  // Multi-direction surface snapper: finds the closest real rock, bark, cave wall, or ground surface
  const snapDirs = [
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(-1, 1, 1).normalize(),
    new THREE.Vector3(1, 1, -1).normalize(), new THREE.Vector3(-1, 1, -1).normalize(),
    new THREE.Vector3(1, -1, 1).normalize(), new THREE.Vector3(-1, -1, 1).normalize(),
    new THREE.Vector3(1, -1, -1).normalize(), new THREE.Vector3(-1, -1, -1).normalize()
  ];
  const snapToSurface = (pt, maxDist = 4.0) => {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < snapDirs.length; i++) {
      const hit = rayAccel.raycast(pt, snapDirs[i], bestD);
      if (hit) {
        const d = pt.distanceTo(hit);
        if (d < bestD) {
          bestD = d;
          best = hit;
        }
      }
    }
    if (best) anchorHits++;
    return best;
  };

  const strands = new StrandCollector();
  const sacs = new SacCollector();

  const sagScale = THREE.MathUtils.lerp(1.55, 0.42, tension);

  // =========================================================================
  // 1. FUNNEL-WEB RETREAT (Ref 1: 100% real 3D woven silk tunnel + dense layered thread mat)
  // =========================================================================
  if (enabledTypes.funnel) {
    zones.funnel.forEach((fSpec, fi) => {
      const { fwd, right, up } = makeBasis(fSpec.dir);
      const wSeed = 1.3 + fi * 2.7;
      const radialCount = 56;
      const rimAnchors = [];

      for (let c = 0; c < radialCount; c++) {
        const theta = (c / radialCount) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const forwardBias = sinT < 0 ? 0.62 : 1.16;
        const rLen = fSpec.apronRadius * forwardBias * (0.82 + 0.28 * Math.sin(theta * 3.0 + fi));
        const rayDir = new THREE.Vector3()
          .addScaledVector(right, cosT * 0.88)
          .addScaledVector(fwd, 0.58 + 0.42 * Math.max(0, sinT))
          .addScaledVector(up, sinT * 0.34 - 0.28)
          .normalize();
        const origin = fSpec.mouth.clone().addScaledVector(fwd, 0.35);
        const hit = raycastSurface(origin, rayDir, rLen * 1.45);
        let anchor = hit && hit.distanceTo(origin) < rLen * 1.35 ? hit : null;
        if (!anchor) {
          const probe = origin.clone().addScaledVector(rayDir, rLen * 0.85);
          const downHit = raycastSurface(probe.clone().add(new THREE.Vector3(0, 1.8, 0)), new THREE.Vector3(0, -1, 0), 4.5);
          anchor = downHit || snapToSurface(probe, 3.0) || origin.clone();
        }
        anchor.y += 0.02;
        rimAnchors.push(anchor);
      }

      const evalFunnelPt = (u, theta, layerLift = 0) => {
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const cFloat = ((theta / (Math.PI * 2)) % 1 + 1) % 1 * radialCount;
        const c0 = Math.floor(cFloat) % radialCount;
        const c1 = (c0 + 1) % radialCount;
        const frac = cFloat - Math.floor(cFloat);
        const rimPt = new THREE.Vector3().lerpVectors(rimAnchors[c0], rimAnchors[c1], frac);

        if (u < 0.38) {
          const t = u / 0.38;
          const depthBack = (1.0 - t) * fSpec.throatDepth;
          const curveShift = Math.sin((1.0 - t) * 1.8) * 0.22;
          const rad = THREE.MathUtils.lerp(0.08, 0.40 + layerLift * 0.6, Math.pow(t, 0.76));
          return fSpec.mouth.clone()
            .addScaledVector(fwd, -depthBack)
            .addScaledVector(right, cosT * rad + curveShift)
            .addScaledVector(up, sinT * rad * 0.82 - (1.0 - t) * 0.14 + layerLift * t);
        } else {
          const aT = (u - 0.38) / 0.62;
          const lipRad = 0.40 + layerLift * 0.6;
          const lipPt = fSpec.mouth.clone()
            .addScaledVector(right, cosT * lipRad)
            .addScaledVector(up, sinT * lipRad * 0.82 + layerLift);
          const p = new THREE.Vector3().lerpVectors(lipPt, rimPt, Math.pow(aT, 0.88));
          p.y += layerLift * (1 - aT) - Math.sin(aT * Math.PI) * 0.14 * sagScale;
          return p;
        }
      };

      // A0. Soft milky gossamer veil rings & radiating veil strips forming continuous velvety funnel walls (Ref 1!)
      const veilRings = Math.round(52 * density);
      for (let r = 0; r < veilRings; r++) {
        const u = Math.pow(r / veilRings, 1.08) * 0.90;
        const pts = [];
        const segs = u < 0.4 ? 20 : 30;
        for (let s = 0; s <= segs; s++) {
          const th = (s / segs) * Math.PI * 2 + r * 0.14;
          pts.push(evalFunnelPt(u, th, (r % 2) * 0.02));
        }
        const veilThick = u < 0.44 ? 2.45 : (2.15 - (u - 0.44) * 0.75);
        strands.addPolyline(pts, Math.max(1.45, veilThick), wSeed + r * 0.17);
      }

      const veilWarps = Math.round(56 * density);
      for (let w = 0; w < veilWarps; w++) {
        const th = (w / veilWarps) * Math.PI * 2;
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const u = 0.04 + (s / 10) * 0.94;
          pts.push(evalFunnelPt(u, th, (w % 2) * 0.015));
        }
        strands.addPolyline(pts, 1.85 + (w % 3) * 0.25, wSeed + w * 0.23);
      }

      // A. Dense 3D concentric & helical tunnel-lining silk rings (crisp surface threads!)
      const ringCount = Math.round(64 * density);
      for (let r = 0; r < ringCount; r++) {
        const u = Math.pow(r / ringCount, 1.12) * 0.92;
        const layer = (r % 3) * 0.032;
        const pts = [];
        const segs = u < 0.4 ? 22 : 34;
        for (let s = 0; s <= segs; s++) {
          const th = (s / segs) * Math.PI * 2 + r * 0.19;
          const uJit = THREE.MathUtils.clamp(u + Math.sin(th * 3 + r) * 0.015, 0.02, 0.98);
          pts.push(evalFunnelPt(uJit, th, layer));
        }
        const thick = u < 0.42 ? 0.19 : (0.15 - (u - 0.42) * 0.08);
        strands.addPolyline(pts, Math.max(0.07, thick), wSeed + r * 0.11);
      }

      // B. Longitudinal radiating silk warp threads flowing out of deep tunnel across entire apron
      const warpCount = Math.round(96 * density);
      for (let w = 0; w < warpCount; w++) {
        const th = (w / warpCount) * Math.PI * 2 + (rng() - 0.5) * 0.05;
        const layer = (w % 3) * 0.03;
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const u = 0.04 + (s / 10) * 0.94;
          const thTwist = th + Math.sin(u * 4.0 + w) * 0.12;
          pts.push(evalFunnelPt(u, thTwist, layer));
        }
        strands.addPolyline(pts, w % 4 === 0 ? 0.24 : 0.12, wSeed + w * 0.13);
      }

      // C. Dense multi-angle crisscrossing weft weave across mouth lip & radiating apron (Ref 1!)
      const crossCount = Math.round(780 * density);
      for (let k = 0; k < crossCount; k++) {
        const u0 = 0.16 + Math.pow(rng(), 0.85) * 0.80;
        const u1 = THREE.MathUtils.clamp(u0 + (rng() - 0.5) * 0.36, 0.10, 0.98);
        const th0 = rng() * Math.PI * 2;
        const spanAng = (0.35 + rng() * 1.15) * (rng() < 0.5 ? 1 : -1);
        const th1 = th0 + spanAng;
        const layer = rng() * 0.08;
        const p0 = evalFunnelPt(u0, th0, layer);
        const p1 = evalFunnelPt(u1, th1, layer + rng() * 0.03);
        const pMid = evalFunnelPt((u0 + u1) * 0.5, (th0 + th1) * 0.5, layer + 0.015);
        const microLift = (1.0 - Math.max(u0, u1)) * 0.05 * rng();
        p0.y += microLift;
        p1.y += microLift;
        strands.addPolyline([p0, pMid, p1], 0.09 + rng() * 0.09, wSeed + k * 0.05);
      }

      // D. Scattered organic dirt/leaf crumbs resting ON top of hero funnel silk apron (Ref 1 detail!)
      if (fi === 0) {
        for (let d = 0; d < 26; d++) {
          const uD = 0.38 + rng() * 0.50;
          const thD = rng() * Math.PI * 2;
          const pt = evalFunnelPt(uD, thD, 0.035);
          sacs.addSac(pt, new THREE.Vector3(0.028 + rng() * 0.025, 0.016, 0.022 + rng() * 0.025), 0.0, wSeed + d * 1.9, rng, false);
        }
      }
    });
  }

  // =========================================================================
  // 2. DENSE TANGLED COBWEB NEST & SILK-WRAPPED COCOONS (Ref 2: 100% real solid anchors!)
  // =========================================================================
  if (enabledTypes.cobweb) {
    zones.cobwebNest.forEach((cSpec, ci) => {
      const wSeed = 11.4 + ci * 3.1;
      const anchors = [];
      const maxSpan = Math.max(cSpec.radius.x, cSpec.radius.y, cSpec.radius.z) * 2.25;

      for (let i = 0; i < 96; i++) {
        const phi = Math.acos(1 - 2 * ((i + 0.5) / 96));
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.85,
          Math.sin(phi) * Math.sin(theta)
        ).normalize();
        const hit = raycastSurface(cSpec.center, dir, maxSpan);
        if (hit && hit.distanceTo(cSpec.center) > 0.40) anchors.push(hit);
      }

      if (anchors.length < 4) return;

      // Convex-hull-bounded 3D node cloud strictly inside real rock/branch/ceiling anchors!
      const nodeCount = Math.round(360 * density);
      const nodes = [];
      for (let i = 0; i < nodeCount; i++) {
        const a0 = anchors[Math.floor(rng() * anchors.length)];
        const a1 = anchors[Math.floor(rng() * anchors.length)];
        const a2 = anchors[Math.floor(rng() * anchors.length)];
        const w0 = 0.15 + rng();
        const w1 = 0.15 + rng();
        const w2 = 0.15 + rng();
        const wSum = w0 + w1 + w2;
        const pt = new THREE.Vector3(
          (a0.x * w0 + a1.x * w1 + a2.x * w2) / wSum,
          (a0.y * w0 + a1.y * w1 + a2.y * w2) / wSum - 0.12 * sagScale,
          (a0.z * w0 + a1.z * w1 + a2.z * w2) / wSum
        );
        nodes.push(pt);
      }

      // A. Braided structural anchor cables + parabolic corner gussets + soft gossamer corner veils
      const ropeCount = Math.min(anchors.length, 24);
      for (let i = 0; i < ropeCount; i++) {
        const a = anchors[i];
        const b = anchors[(i + Math.floor(anchors.length * 0.42) + Math.floor(rng() * 4)) % anchors.length];
        if (a.distanceTo(b) < 0.9) continue;
        strands.addBraidedCable(a, b, 0.16 * sagScale, 0.56, wSeed + i * 0.4);
        const midNode = nodes[i % nodes.length];
        strands.addParabolicGusset(a, midNode, b, 0.08 * sagScale, 12, 0.10, wSeed + i * 0.8);
        if (i % 2 === 0) {
          strands.addParabolicGusset(a, midNode, b, 0.09 * sagScale, 6, 1.75, wSeed + i * 0.8 + 0.5);
        }
      }

      // B. Dense 3D interwoven silk matrix + wispy cobweb veil clouds
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        if (i % 2 === 0) {
          const anc = anchors[i % anchors.length];
          strands.addCatenary(p, anc, 0.11 * sagScale, 4, 0.16, wSeed + i * 0.13);
        }
        if (i % 5 === 0) {
          const anc2 = anchors[(i * 3 + 5) % anchors.length];
          strands.addCatenary(p, anc2, 0.14 * sagScale, 4, 1.65, wSeed + i * 0.17);
        }
        let links = 0;
        for (let j = i + 1; j < nodes.length && links < 9; j++) {
          const d = p.distanceTo(nodes[j]);
          if (d < 1.20) {
            const bow = new THREE.Vector3((rng() - 0.5) * 0.09, 0, (rng() - 0.5) * 0.09);
            const thick = d < 0.55 ? 0.09 : 0.14;
            strands.addCatenary(p, nodes[j], d * 0.09 * sagScale, 3, thick, wSeed + i * 0.19 + j * 0.07, 0, bow);
            links++;
          }
        }
      }

      // C. Vertical & angled gumfoot lines anchored to real branches/ground below
      const gumfootCount = Math.round(36 * density);
      for (let g = 0; g < gumfootCount; g++) {
        const top = nodes[Math.floor(rng() * nodes.length)];
        const downHit = raycastSurface(top, new THREE.Vector3((rng() - 0.5) * 0.2, -1, (rng() - 0.5) * 0.2), 4.8);
        if (downHit) strands.addCatenary(top, downHit, 0.02, 4, 0.12, wSeed + g * 0.9);
      }

      // D. Chunky Lumpy Silk-Wrapped Prey Cocoons enveloped in milky veil shrouds & crisp bands (Ref 2!)
      for (let k = 0; k < cSpec.cocoonCount; k++) {
        const hangNode = nodes[Math.floor(rng() * Math.min(nodes.length, 64))];
        const dropLen = 0.22 + rng() * 0.52;
        const sacCenter = hangNode.clone().add(new THREE.Vector3(0, -dropLen, 0));
        const radii = new THREE.Vector3(0.12 + rng() * 0.08, 0.26 + rng() * 0.18, 0.11 + rng() * 0.07);
        // Milky-white silk-sheathed irregular prey bundle (warmth=0.62)
        sacs.addSac(sacCenter, radii, 0.62, wSeed + k * 2.3, rng, true);

        const topPt = sacCenter.clone().add(new THREE.Vector3(0, radii.y * 0.96, 0));
        const botPt = sacCenter.clone().add(new THREE.Vector3(0, -radii.y * 0.96, 0));
        strands.addBraidedCable(hangNode, topPt, 0.02, 0.36, wSeed + k);

        // Soft overlapping milky silk shroud veil wraps (makes cocoon feel thick & silky!)
        for (let vb = 0; vb < 22; vb++) {
          const y0 = (vb / 21 - 0.5) * radii.y * 1.85;
          const rBand = radii.x * 1.12 * Math.sqrt(Math.max(0.15, 1 - Math.pow(y0 / (radii.y * 1.08), 2)));
          const bandPts = [];
          for (let st = 0; st <= 12; st++) {
            const a = (st / 12) * Math.PI * 2;
            bandPts.push(new THREE.Vector3(
              sacCenter.x + Math.cos(a) * rBand,
              sacCenter.y + y0 + Math.sin(a * 2 + vb) * 0.03,
              sacCenter.z + Math.sin(a) * rBand
            ));
          }
          strands.addPolyline(bandPts, 1.55 + rng() * 0.45, wSeed + k + vb * 0.13);
        }

        // Crisp helical silk mummy-wrap bands physically enveloping the cocoon pod (Ref 2!)
        for (let b = 0; b < 62; b++) {
          const y0 = (b / 61 - 0.5) * radii.y * 1.88;
          const rBand = radii.x * 1.11 * Math.sqrt(Math.max(0.12, 1 - Math.pow(y0 / (radii.y * 1.08), 2)));
          const tilt = (rng() - 0.5) * 0.15;
          const bandPts = [];
          for (let st = 0; st <= 14; st++) {
            const a = (st / 14) * Math.PI * 2;
            bandPts.push(new THREE.Vector3(
              sacCenter.x + Math.cos(a) * rBand,
              sacCenter.y + y0 + Math.sin(a + b) * tilt,
              sacCenter.z + Math.sin(a) * rBand
            ));
          }
          strands.addPolyline(bandPts, 0.24 + rng() * 0.16, wSeed + k + b * 0.09);
        }

        // Longitudinal silk shroud ribs & trailing frayed veil curtains anchoring cocoon into web
        for (let s = 0; s < 30; s++) {
          const a = (s / 30) * Math.PI * 2;
          const waist = new THREE.Vector3(
            sacCenter.x + Math.cos(a) * radii.x * 1.12,
            sacCenter.y + (rng() - 0.5) * radii.y * 0.5,
            sacCenter.z + Math.sin(a) * radii.z * 1.12
          );
          strands.addPolyline([topPt, waist, botPt], s % 3 === 0 ? 1.50 : 0.22, wSeed + k + s * 0.15);
          const anc = nodes[(k * 17 + s * 9) % nodes.length];
          strands.addCatenary(anc, s % 2 === 0 ? topPt : waist, 0.04 * sagScale, 4, s % 5 === 0 ? 1.55 : 0.15, wSeed + k + s * 0.21);
        }
      }
    });
  }

  // =========================================================================
  // 3. INTERCONNECTED CAVE ARCHES, PARABOLIC GUSSETS & EGG SACS (Ref 3: 100% real solid anchors!)
  // =========================================================================
  if (enabledTypes.drape) {
    zones.cave.drapeAnchors.forEach((dSpec, di) => {
      const wSeed = 23.7 + di * 4.3;
      const anchorA = snapToSurface(dSpec.a, 4.2);
      const anchorB = snapToSurface(dSpec.b, 4.2);
      if (!anchorA || !anchorB) return;

      const spanVec = new THREE.Vector3().subVectors(anchorB, anchorA);
      const perp = new THREE.Vector3(-spanVec.z, 0, spanVec.x).normalize();

      const arches = dSpec.arches || 3;
      const peakUs = [0];
      let acc = 0;
      const weights = [];
      for (let i = 0; i < arches; i++) {
        const w = 0.7 + rng() * 0.8;
        weights.push(w);
        acc += w;
      }
      let cur = 0;
      for (let i = 0; i < arches; i++) {
        cur += weights[i] / acc;
        peakUs.push(Math.min(1, cur));
      }

      const peaks = peakUs.map((u, idx) => {
        if (idx === 0) return anchorA.clone();
        if (idx === peakUs.length - 1) return anchorB.clone();
        const base = new THREE.Vector3().lerpVectors(anchorA, anchorB, u);
        base.y += (rng() - 0.3) * 0.55;
        base.addScaledVector(perp, (rng() - 0.5) * 0.65);
        const upHit = raycastSurface(base.clone().add(new THREE.Vector3(0, -0.45, 0)), new THREE.Vector3(0, 1, 0), 3.6);
        const snapped = upHit || snapToSurface(base, 3.2);
        return snapped || base;
      });

      const cols = 48;
      const topPts = [];
      const hemPts = [];
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        let seg = 0;
        while (seg < peakUs.length - 2 && u > peakUs[seg + 1]) seg++;
        const u0 = peakUs[seg];
        const u1 = peakUs[seg + 1];
        const frac = THREE.MathUtils.clamp((u - u0) / Math.max(1e-4, u1 - u0), 0, 1);
        const top = new THREE.Vector3().lerpVectors(peaks[seg], peaks[seg + 1], frac);
        top.y -= Math.sin(frac * Math.PI) * (0.45 + seg * 0.14) * sagScale;
        topPts.push(top);

        const archFactor = 0.55 + 0.55 * Math.sin(u * Math.PI);
        const drop = dSpec.depth * archFactor * (0.78 + 0.25 * Math.cos(u * 6.5 + di));
        const sagY = Math.sin(u * Math.PI) * dSpec.sag * sagScale;
        const hem = top.clone().add(new THREE.Vector3(0, -drop - sagY, 0)).addScaledVector(perp, Math.sin(u * 3.4 + di) * 0.24);
        // Pin outer left/right corners of the curtain cleanly onto cave rock/floor!
        if (c === 0 || c === cols - 1) {
          const cornerSnap = snapToSurface(hem, 3.6);
          if (cornerSnap) hem.copy(cornerSnap);
        }
        hemPts.push(hem);
      }

      // Thick luminous load-bearing catenary arch cables along top & bottom hems (Ref 3!)
      strands.addPolyline(topPts, 0.58, wSeed, 0);
      strands.addPolyline(hemPts, 0.46, wSeed + 0.5, 0);

      // Luminous translucent catenary veil curtain layers (Ref 3 sweeping silky drapes!)
      const veilRows = Math.round(38 * density);
      for (let r = 0; r < veilRows; r++) {
        const v = r / Math.max(1, veilRows - 1);
        const rowPts = [];
        for (let c = 0; c < cols; c += 2) {
          const p = new THREE.Vector3().lerpVectors(topPts[c], hemPts[c], v);
          p.addScaledVector(perp, Math.sin(v * Math.PI) * 0.20 * Math.sin(c * 0.14 + di));
          rowPts.push(p);
        }
        strands.addPolyline(rowPts, 2.35 - v * 0.65, wSeed + r * 0.13);
      }

      // Parabolic string-art gussets (both soft gossamer veil + crisp lace filaments!) filling every arch crescent
      for (let pk = 0; pk < peaks.length - 1; pk++) {
        const cStart = Math.floor(peakUs[pk] * (cols - 1));
        const cMid = Math.min(cols - 1, Math.floor((peakUs[pk] + peakUs[pk + 1]) * 0.5 * (cols - 1)));
        const cEnd = Math.min(cols - 1, Math.floor(peakUs[pk + 1] * (cols - 1)));
        strands.addParabolicGusset(topPts[cMid], peaks[pk], hemPts[cStart], 0.12 * sagScale, 14, 1.75, wSeed + pk * 0.6 + 0.1);
        strands.addParabolicGusset(topPts[cMid], peaks[pk + 1], hemPts[cEnd], 0.12 * sagScale, 14, 1.75, wSeed + pk * 0.6 + 0.4);
        strands.addParabolicGusset(topPts[cMid], peaks[pk], hemPts[cStart], 0.12 * sagScale, 36, 0.14, wSeed + pk * 0.6);
        strands.addParabolicGusset(topPts[cMid], peaks[pk + 1], hemPts[cEnd], 0.12 * sagScale, 36, 0.14, wSeed + pk * 0.6 + 0.3);
      }

      // Crisp interwoven warp & diagonal silk threads spanning across the cave arch curtain
      const rows = Math.round(72 * density);
      for (let r = 1; r < rows; r++) {
        const v = r / rows;
        const rowPts = [];
        for (let c = 0; c < cols; c += 2) {
          const p = new THREE.Vector3().lerpVectors(topPts[c], hemPts[c], v);
          p.addScaledVector(perp, Math.sin(v * Math.PI) * 0.22 * Math.sin(c * 0.14 + di));
          rowPts.push(p);
        }
        strands.addPolyline(rowPts, 0.12 + (1 - v) * 0.12, wSeed + r * 0.08);
      }

      const diagCount = Math.round(320 * density);
      for (let k = 0; k < diagCount; k++) {
        const c0 = Math.floor(rng() * cols);
        const c1 = THREE.MathUtils.clamp(c0 + Math.floor((rng() - 0.5) * 18), 0, cols - 1);
        const v0 = rng() * 0.35;
        const v1 = 0.55 + rng() * 0.45;
        const p0 = new THREE.Vector3().lerpVectors(topPts[c0], hemPts[c0], v0);
        const p1 = new THREE.Vector3().lerpVectors(topPts[c1], hemPts[c1], v1);
        strands.addCatenary(p0, p1, 0.10 * sagScale, 4, 0.13, wSeed + k * 0.07);
      }

      // Anchor tail guy-lines down into cave floor & boulders
      for (let c = 0; c < cols; c += 4) {
        const wallHit = raycastSurface(hemPts[c], new THREE.Vector3((rng() - 0.5) * 0.8, -0.75, (rng() - 0.5) * 0.8), 4.5);
        if (wallHit) strands.addCatenary(hemPts[c], wallHit, 0.12 * sagScale, 5, 0.19, wSeed + c * 0.22);
      }
    });

    // Glowing dimpled egg-sac brood cluster + suspended cave sacs inside real silk cradles (Ref 3!)
    zones.cave.eggSacPositions.forEach((ePos, ei) => {
      const wSeed = 41.2 + ei * 1.7;
      const ceilingHit = raycastSurface(ePos, new THREE.Vector3(0, 1, 0), 6.2) || snapToSurface(ePos, 4.5);
      if (!ceilingHit) return;
      const isHeroTop = ei === 0;
      const sacRadii = isHeroTop
        ? new THREE.Vector3(0.28, 0.27, 0.28)
        : new THREE.Vector3(0.15 + (ei % 2) * 0.04, 0.18 + (ei % 3) * 0.03, 0.15);
      sacs.addSac(ePos, sacRadii, 1.0, wSeed, rng, true);
      strands.addBraidedCable(ceilingHit, ePos.clone().add(new THREE.Vector3(0, sacRadii.y * 0.8, 0)), 0.03, 0.28, wSeed);
      const neighbor = zones.cave.eggSacPositions[(ei + 1) % zones.cave.eggSacPositions.length];
      strands.addCatenary(ePos, neighbor, 0.05 * sagScale, 5, 0.15, wSeed + 0.4);
      strands.addGussetFan(ceilingHit, ePos, neighbor, 0.05 * sagScale, 7, 0.10, wSeed + 0.7);
      // Pin lower brood cluster onto surrounding cobbles with silk anchor lines
      if (ei < 6) {
        const rockHit = raycastSurface(ePos, new THREE.Vector3((rng() - 0.5) * 0.8, -1, (rng() - 0.5) * 0.8), 2.4);
        if (rockHit) strands.addCatenary(ePos, rockHit, 0.02, 4, 1.55, wSeed + 1.1);
      }
    });
  }

  // =========================================================================
  // 4. MYGALOMORPH SHEET-AND-PORTAL CANOPY (Ref 4: 100% real surface-anchored 3D canopy!)
  // =========================================================================
  if (enabledTypes.portal) {
    zones.portalSheet.forEach((pSpec, pi) => {
      const wSeed = 61.5 + pi * 5.2;
      const { fwd: nrm, right, up } = makeBasis(pSpec.normal);

      // Raycast 48 perimeter rock/spire/ground anchors cleanly outward on the boulder surface!
      const perimCount = 48;
      const perimHits = [];
      for (let c = 0; c < perimCount; c++) {
        const ang = (c / perimCount) * Math.PI * 2;
        const scallop = 0.84 + 0.16 * Math.pow(Math.abs(Math.cos(ang * 4.0 + pi)), 0.72);
        const edgePt = pSpec.center.clone()
          .addScaledVector(right, Math.cos(ang) * pSpec.size.x * 0.50 * scallop)
          .addScaledVector(up, Math.sin(ang) * pSpec.size.y * 0.50 * scallop);
        if (Math.sin(ang) > 0.25 && pSpec.peakOffset) {
          edgePt.addScaledVector(pSpec.peakOffset, Math.pow(Math.sin(ang), 1.4) * 0.72);
        }
        const backHit = raycastSurface(edgePt.clone().addScaledVector(nrm, 1.35), nrm.clone().negate(), 3.6);
        const downHit = backHit || raycastSurface(edgePt.clone().add(new THREE.Vector3(0, 1.8, 0)), new THREE.Vector3(0, -1, 0), 4.8);
        const snapped = downHit || snapToSurface(edgePt, 4.0);
        perimHits.push(snapped ? snapped.addScaledVector(nrm, 0.04) : edgePt);
      }

      // Evaluates the 3D tented canopy height & smoothly deflects points around oval portals!
      const evalCanopy = (uNorm, vNorm, layerLift = 0, deflectPortals = true) => {
        let u = uNorm;
        let v = vNorm;

        // Tangent deflection around each portal ellipse so canopy fibers pile up into thick rolled rims!
        let collarSwell = 0;
        if (deflectPortals) {
          for (const port of pSpec.portals) {
            const dx = (u - port.u) / port.rx;
            const dy = (v - port.v) / port.ry;
            const d = Math.hypot(dx, dy);
            if (d < 1.38) {
              const push = (1.38 - d) * 0.82;
              const inv = d > 1e-4 ? 1 / d : 1;
              u += dx * inv * port.rx * push;
              v += dy * inv * port.ry * push;
              collarSwell = Math.max(collarSwell, Math.sin(Math.min(1, (1.38 - d) / 0.55) * Math.PI) * 0.11);
            }
          }
        }

        const ang = Math.atan2(v, u);
        const rad = Math.min(1.0, Math.hypot(u, v));
        const cFloat = ((ang / (Math.PI * 2)) % 1 + 1) % 1 * perimCount;
        const c0 = Math.floor(cFloat) % perimCount;
        const c1 = (c0 + 1) % perimCount;
        const frac = cFloat - Math.floor(cFloat);
        const rimPt = new THREE.Vector3().lerpVectors(perimHits[c0], perimHits[c1], frac);

        const centerElevated = pSpec.center.clone().addScaledVector(nrm, 0.48);
        const p = new THREE.Vector3().lerpVectors(centerElevated, rimPt, Math.pow(rad, 0.90));
        p.addScaledVector(nrm, collarSwell + layerLift - Math.sin(rad * Math.PI) * 0.07 * sagScale);
        return p;
      };

      // A0. Opalescent continuous spun-silk veil weave (6 overlapping directions of wide soft 3D ribbons!)
      const angles = [0, 0.52, -0.58, 1.05, -1.12, 1.57];
      const veilLines = Math.round(58 * density);
      for (let ai = 0; ai < angles.length; ai++) {
        const a = angles[ai];
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const layerLift = ai * 0.008;
        for (let li = 0; li < veilLines; li++) {
          const offset = (li / (veilLines - 1)) * 2 - 1;
          const pts = [];
          const segs = 18;
          for (let s = 0; s <= segs; s++) {
            const along = (s / segs) * 2 - 1;
            const u = ca * along - sa * offset;
            const v = sa * along + ca * offset;
            if (Math.hypot(u, v) > 1.02) continue;
            pts.push(evalCanopy(u, v, layerLift, true));
          }
          if (pts.length >= 2) {
            strands.addPolyline(pts, 2.25 + (ai % 2) * 0.30, wSeed + ai * 4.7 + li * 0.11);
          }
        }
      }

      // A. Dense multi-angle crisp interwoven warp/weft fibers across the canopy
      const linesPerAngle = Math.round(120 * density);
      for (let ai = 0; ai < angles.length; ai++) {
        const a = angles[ai];
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const layerLift = ai * 0.012 + 0.014;
        for (let li = 0; li < linesPerAngle; li++) {
          const offset = (li / (linesPerAngle - 1)) * 2 - 1;
          const pts = [];
          const segs = 20;
          for (let s = 0; s <= segs; s++) {
            const along = (s / segs) * 2 - 1;
            const u = ca * along - sa * offset;
            const v = sa * along + ca * offset;
            if (Math.hypot(u, v) > 1.02) continue;
            pts.push(evalCanopy(u, v, layerLift, true));
          }
          if (pts.length >= 2) {
            strands.addPolyline(pts, li % 5 === 0 ? 0.20 : 0.12, wSeed + ai * 3.1 + li * 0.07);
          }
        }
      }

      // B. Concentric & radial gossamer threads fanning across tent canopy (veil + crisp)
      const radThreads = Math.round(135 * density);
      for (let r = 0; r < radThreads; r++) {
        const ang = (r / radThreads) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const pts = [];
        for (let s = 0; s <= 14; s++) {
          const rad = (s / 14) * 0.98;
          pts.push(evalCanopy(ca * rad, sa * rad, 0.02, true));
        }
        strands.addPolyline(pts, r % 3 === 0 ? 1.85 : (r % 4 === 0 ? 0.24 : 0.13), wSeed + r * 0.11);
      }

      // C. Plush Rolled Silk Portal Collars + Helical Burrow Tunnel Lining (Ref 4!)
      pSpec.portals.forEach((port, pIdx) => {
        // Soft plush veil collar rings smoothly blending portal rim into the sheet
        for (let vc = 0; vc < 16; vc++) {
          const scale = 0.88 + (vc / 15) * 0.46;
          const pts = [];
          for (let s = 0; s <= 26; s++) {
            const a = (s / 26) * Math.PI * 2;
            const u = port.u + Math.cos(a) * port.rx * scale;
            const v = port.v + Math.sin(a) * port.ry * scale;
            pts.push(evalCanopy(u, v, 0.02 + Math.sin((vc / 15) * Math.PI) * 0.07, false));
          }
          strands.addPolyline(pts, 1.85 - Math.abs(vc / 15 - 0.5) * 0.5, wSeed + pIdx * 9 + vc * 0.25);
        }

        // Fine crisp silk rim fibers wrapping the rolled portal lip
        for (let cr = 0; cr < 22; cr++) {
          const scale = 0.86 + (cr / 21) * 0.48;
          const pts = [];
          for (let s = 0; s <= 28; s++) {
            const a = (s / 28) * Math.PI * 2;
            const u = port.u + Math.cos(a) * port.rx * scale;
            const v = port.v + Math.sin(a) * port.ry * scale;
            pts.push(evalCanopy(u, v, 0.03 + Math.sin((cr / 21) * Math.PI) * 0.08, false));
          }
          strands.addPolyline(pts, 0.16 + (1 - Math.abs(cr / 21 - 0.4)) * 0.12, wSeed + pIdx * 7 + cr * 0.2);
        }

        // Helical silk rings descending into the dark portal burrow throat
        for (let tr = 0; tr < 18; tr++) {
          const depthT = tr / 17;
          const shrink = THREE.MathUtils.lerp(0.92, 0.24, depthT);
          const pts = [];
          for (let s = 0; s <= 20; s++) {
            const a = (s / 20) * Math.PI * 2 + tr * 0.35;
            const u = port.u + Math.cos(a) * port.rx * shrink;
            const v = port.v + Math.sin(a) * port.ry * shrink;
            pts.push(evalCanopy(u, v, -depthT * port.depth, false));
          }
          strands.addPolyline(pts, tr % 3 === 0 ? 1.45 : 0.14 * (1 - depthT * 0.5), wSeed + pIdx * 11 + tr * 0.15);
        }
      });

      // Trapped bark/dust flecks resting on hero portal sheet (Ref 4 detail!)
      if (pi === 0) {
        for (let d = 0; d < 16; d++) {
          const du = (rng() - 0.5) * 1.1;
          const dv = (rng() - 0.5) * 1.1;
          if (Math.hypot(du, dv) > 0.8) continue;
          const pt = evalCanopy(du, dv, 0.03, true);
          sacs.addSac(pt, new THREE.Vector3(0.028 + rng() * 0.025, 0.015, 0.022 + rng() * 0.022), 0.0, wSeed + d * 2.3, rng, false);
        }
      }

      // D. Rear high peak spire cables & fanning tent guy-lines (veil + crisp) — snapped onto real rock/snag spire!
      const peakApprox = pSpec.center.clone().add(pSpec.peakOffset || new THREE.Vector3(0, 1.2, -1.0));
      const peakWorld = snapToSurface(peakApprox, 4.2);
      if (peakWorld) {
        for (let c = 0; c < perimCount; c += 2) {
          if (c % 4 === 0) strands.addBraidedCable(peakWorld, perimHits[c], 0.06 * sagScale, 0.28, wSeed + c * 0.7);
        }
        strands.addGussetFan(peakWorld, perimHits[6], perimHits[18], 0.10 * sagScale, 14, 1.70, wSeed + 4.8);
        strands.addGussetFan(peakWorld, perimHits[6], perimHits[18], 0.10 * sagScale, 20, 0.13, wSeed + 4.4);
      }
    });
  }

  // =========================================================================
  // 5. CLASSIC ORB & BRIDGE WEBS (100% real rock/branch/stalactite polygon frames!)
  // =========================================================================
  if (enabledTypes.orb) {
    zones.orbWebs.forEach((oSpec, oi) => {
      const wSeed = 82.1 + oi * 4.4;
      const { right, up } = makeBasis(oSpec.normal);
      const radialCount = 26;
      const frameAnchors = [];

      // Cast 16 rays in the orb plane and keep ONLY real rock/branch/cave hits (zero mid-air corners!)
      const probeCount = 16;
      for (let i = 0; i < probeCount; i++) {
        const a = (i / probeCount) * Math.PI * 2 + 0.15;
        const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
        const hit = raycastSurface(oSpec.center, dir, oSpec.radius * 1.85);
        if (hit && hit.distanceTo(oSpec.center) > 0.45) {
          frameAnchors.push({ a, pt: hit });
        }
      }

      if (frameAnchors.length < 4) return;

      const hub = new THREE.Vector3();
      frameAnchors.forEach((fa) => hub.add(fa.pt));
      hub.divideScalar(frameAnchors.length).addScaledVector(up, -0.06 * sagScale);

      const fLen = frameAnchors.length;
      for (let i = 0; i < fLen; i++) {
        const a = frameAnchors[i].pt;
        const b = frameAnchors[(i + 1) % fLen].pt;
        strands.addBraidedCable(a, b, 0.05 * sagScale, 0.34, wSeed + i * 0.2);
        const aIn = a.clone().lerp(hub, 0.16);
        const bIn = b.clone().lerp(hub, 0.16);
        strands.addGussetFan(a, aIn, bIn, 0.03 * sagScale, 5, 0.10, wSeed + i * 0.5);
      }

      // Every spoke radiates from hub straight to the real polygon frame (zero dangling ends!)
      const spokeEnds = [];
      for (let r = 0; r < radialCount; r++) {
        const t = (r / radialCount) * fLen;
        const i0 = Math.floor(t) % fLen;
        const i1 = (i0 + 1) % fLen;
        const frac = t - Math.floor(t);
        const framePt = new THREE.Vector3().lerpVectors(frameAnchors[i0].pt, frameAnchors[i1].pt, frac);
        const endPt = new THREE.Vector3().lerpVectors(hub, framePt, 0.88);
        spokeEnds.push(endPt);
        strands.addCatenary(hub, framePt, 0.015 * sagScale, 5, 0.18, wSeed + r * 0.1);
      }

      const spiralTurns = Math.round(16 * density);
      const totalSteps = spiralTurns * radialCount;
      for (let s = radialCount * 2; s < totalSteps; s++) {
        const rIdx0 = s % radialCount;
        const rIdx1 = (s + 1) % radialCount;
        const t0 = s / totalSteps;
        const t1 = (s + 1) / totalSteps;
        const p0 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx0], 0.12 + t0 * 0.86);
        const p1 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx1], 0.12 + t1 * 0.86);
        const baySag = p0.distanceTo(p1) * 0.13 * sagScale;
        strands.addCatenary(p0, p1, baySag, 2, 0.10, wSeed + s * 0.01);
      }
    });
  }

  // =========================================================================
  // 6. TERRITORY-WIDE INTERCONNECTING BRIDGES & GUSSETS (100% real solid surface endpoints!)
  // =========================================================================
  if (zones.bridges) {
    zones.bridges.forEach((bSpec, bi) => {
      const bSeed = 104.5 + bi * 3.7;
      const hitA = snapToSurface(bSpec.a, 4.2);
      const hitB = snapToSurface(bSpec.b, 4.2);
      if (!hitA || !hitB || hitA.distanceTo(hitB) < 0.8) return;

      const span = new THREE.Vector3().subVectors(hitB, hitA);
      const perp = new THREE.Vector3(-span.z, 0.15, span.x).normalize();

      strands.addBraidedCable(hitA, hitB, bSpec.sag * sagScale, 0.42, bSeed);
      const off = perp.clone().multiplyScalar(bSpec.width * 0.45);
      const hitAPlus = snapToSurface(hitA.clone().add(off), 2.4) || hitA;
      const hitBPlus = snapToSurface(hitB.clone().add(off), 2.4) || hitB;
      const hitAMinus = snapToSurface(hitA.clone().sub(off), 2.4) || hitA;
      const hitBMinus = snapToSurface(hitB.clone().sub(off), 2.4) || hitB;
      strands.addCatenary(hitAPlus, hitBPlus, (bSpec.sag + 0.18) * sagScale, 8, 0.22, bSeed + 0.3);
      strands.addCatenary(hitAMinus, hitBMinus, (bSpec.sag + 0.14) * sagScale, 8, 0.20, bSeed + 0.6);

      // Woven bridge longitudinal & crisscrossing weft threads spanning between real anchored rails
      const bridgeWeft = Math.round(65 * density);
      for (let k = 0; k < bridgeWeft; k++) {
        const t0 = rng();
        const t1 = THREE.MathUtils.clamp(t0 + (rng() - 0.5) * 0.42, 0, 1);
        const p0 = new THREE.Vector3().lerpVectors(
          new THREE.Vector3().lerpVectors(hitAPlus, hitAMinus, rng()),
          new THREE.Vector3().lerpVectors(hitBPlus, hitBMinus, rng()),
          t0
        );
        p0.y -= Math.sin(t0 * Math.PI) * bSpec.sag * sagScale;
        const p1 = new THREE.Vector3().lerpVectors(
          new THREE.Vector3().lerpVectors(hitAPlus, hitAMinus, rng()),
          new THREE.Vector3().lerpVectors(hitBPlus, hitBMinus, rng()),
          t1
        );
        p1.y -= Math.sin(t1 * Math.PI) * bSpec.sag * sagScale;
        strands.addCatenary(p0, p1, 0.08 * sagScale, 4, 0.10, bSeed + k * 0.2);

        if (k % 5 === 0) {
          const dropHit = raycastSurface(p0, new THREE.Vector3((rng() - 0.5) * 0.3, -1, (rng() - 0.5) * 0.3), 5.0);
          if (dropHit) strands.addCatenary(p0, dropHit, 0.03, 3, 0.11, bSeed + k * 0.4);
        }
      }
    });
  }

  const spiderGeo = buildProceduralSpiders(zones, enabledTypes);

  return {
    strandGeo: strands.build(),
    sacGeo: sacs.build(),
    spiderGeo,
    stats: {
      strands: strands.strandCount,
      sheets: 0,
      sacs: sacs.sacCount,
      anchorHits
    }
  };
}

/**
 * Builds 4 anatomically articulated procedural spiders posed on the hero webs (Refs 1–4)
 */
function buildProceduralSpiders(zones, enabledTypes) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const pushGeo = (geo, mat4, colFn) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const norm = g.attributes.normal;
    const base = positions.length / 3;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const nMat = new THREE.Matrix3().getNormalMatrix(mat4);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(norm, i).applyMatrix3(nMat).normalize();
      colFn(p, n, c);
      p.applyMatrix4(mat4);
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      colors.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < pos.count; i += 3) {
      indices.push(base + i, base + i + 1, base + i + 2);
    }
    if (g !== geo) g.dispose();
  };

  const addLimbSeg = (a, b, rA, rB, colA, colB, parentMat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return;
    const geo = new THREE.CylinderGeometry(rB, rA, len, 7, 1);
    geo.translate(0, len * 0.5, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1));
    const full = new THREE.Matrix4().multiplyMatrices(parentMat, m);
    pushGeo(geo, full, (p, n, out) => {
      const t = THREE.MathUtils.clamp(p.y / len, 0, 1);
      out.copy(colA).lerp(colB, t);
    });
    geo.dispose();
  };

  const addSpider = ({ pos, fwd, upHint, scale, cephCol, abdCol, legCol, kneeCol, legSpan = 1.0, plump = 1.0 }) => {
    const f = fwd.clone().normalize();
    const r = new THREE.Vector3().crossVectors(upHint, f).normalize();
    const u = new THREE.Vector3().crossVectors(f, r).normalize();
    const basis = new THREE.Matrix4().makeBasis(r, u, f);
    const rootMat = new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z).multiply(basis);
    rootMat.scale(new THREE.Vector3(scale, scale, scale));

    // Cephalothorax
    const cephGeo = new THREE.SphereGeometry(0.16, 12, 10);
    cephGeo.scale(0.88, 0.62, 1.18);
    cephGeo.translate(0, 0.08, 0.08);
    pushGeo(cephGeo, rootMat, (p, n, out) => {
      const stripe = Math.abs(p.x) < 0.035 ? 1.18 : 0.88;
      out.copy(cephCol).multiplyScalar(stripe);
    });
    cephGeo.dispose();

    // Abdomen (segmented oval with subtle chevron pattern)
    const abdGeo = new THREE.SphereGeometry(0.24 * plump, 14, 12);
    abdGeo.scale(0.92, 0.78, 1.28);
    abdGeo.rotateX(0.16);
    abdGeo.translate(0, 0.14, -0.26);
    pushGeo(abdGeo, rootMat, (p, n, out) => {
      const chev = 0.76 + 0.34 * Math.sin(p.z * 26.0 - Math.abs(p.x) * 18.0);
      out.copy(abdCol).multiplyScalar(chev);
    });
    abdGeo.dispose();

    // 2 Pedipalps + Chelicerae
    for (const side of [-1, 1]) {
      const p0 = new THREE.Vector3(side * 0.06, 0.07, 0.22);
      const p1 = new THREE.Vector3(side * 0.11, 0.09, 0.35);
      const p2 = new THREE.Vector3(side * 0.09, 0.01, 0.42);
      addLimbSeg(p0, p1, 0.028, 0.022, cephCol, kneeCol, rootMat);
      addLimbSeg(p1, p2, 0.022, 0.012, kneeCol, legCol, rootMat);
    }

    // 8 Multi-jointed 4-segment Legs (femur -> patella/tibia -> metatarsus -> tarsus)
    const legAngles = [0.62, 0.24, -0.18, -0.62];
    const legLengths = [1.08, 0.96, 0.88, 1.04];
    for (let li = 0; li < 4; li++) {
      const ang = legAngles[li];
      const lMul = legLengths[li] * legSpan;
      for (const side of [-1, 1]) {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const coxa = new THREE.Vector3(side * 0.11, 0.06, 0.14 - li * 0.065);
        const knee = new THREE.Vector3(
          coxa.x + side * ca * 0.32 * lMul,
          0.26 + (li === 0 ? 0.04 : 0),
          coxa.z + sa * 0.30 * lMul
        );
        const tibia = new THREE.Vector3(
          coxa.x + side * ca * 0.56 * lMul,
          0.11,
          coxa.z + sa * 0.54 * lMul
        );
        const foot = new THREE.Vector3(
          coxa.x + side * ca * 0.70 * lMul,
          -0.02,
          coxa.z + sa * 0.68 * lMul
        );
        addLimbSeg(coxa, knee, 0.036, 0.028, cephCol, kneeCol, rootMat);
        addLimbSeg(knee, tibia, 0.028, 0.020, kneeCol, legCol, rootMat);
        addLimbSeg(tibia, foot, 0.020, 0.008, legCol, new THREE.Color('#191410'), rootMat);
      }
    }
  };

  // 1. Funnel-Web Spider crouched inside hero Funnel Retreat threshold (Ref 1)
  if (enabledTypes.funnel && zones.funnel[0]) {
    const f0 = zones.funnel[0];
    const { fwd, up } = makeBasis(f0.dir);
    addSpider({
      pos: f0.mouth.clone().addScaledVector(fwd, 0.22).addScaledVector(up, -0.10),
      fwd: fwd.clone().addScaledVector(up, -0.12).normalize(),
      upHint: up,
      scale: 0.42,
      cephCol: new THREE.Color('#664a30'),
      abdCol: new THREE.Color('#3b2a1c'),
      legCol: new THREE.Color('#7a5d40'),
      kneeCol: new THREE.Color('#9c7d5a'),
      legSpan: 1.08,
      plump: 0.94
    });
  }

  // 2. Cobweb Weaver clutching hero silk-wrapped cocoon tangle (Ref 2)
  if (enabledTypes.cobweb && zones.cobwebNest[0]) {
    const c0 = zones.cobwebNest[0];
    addSpider({
      pos: c0.center.clone().add(new THREE.Vector3(-0.45, -0.36, 0.45)),
      fwd: new THREE.Vector3(-0.5, -0.35, 0.78).normalize(),
      upHint: new THREE.Vector3(0, 1, 0),
      scale: 0.46,
      cephCol: new THREE.Color('#5a2917'),
      abdCol: new THREE.Color('#24140e'),
      legCol: new THREE.Color('#7b3d1e'),
      kneeCol: new THREE.Color('#a85b2c'),
      legSpan: 1.25,
      plump: 1.08
    });
  }

  // 3. Cave Jumping Spider atop the dominant ivory egg sac (Ref 3)
  if (enabledTypes.drape && zones.cave.eggSacPositions[0]) {
    addSpider({
      pos: zones.cave.eggSacPositions[0].clone().add(new THREE.Vector3(0.02, 0.26, 0.04)),
      fwd: new THREE.Vector3(0.88, -0.08, 0.46).normalize(),
      upHint: new THREE.Vector3(0, 1, 0),
      scale: 0.30,
      cephCol: new THREE.Color('#c27d28'),
      abdCol: new THREE.Color('#9e5e19'),
      legCol: new THREE.Color('#b87828'),
      kneeCol: new THREE.Color('#dba048'),
      legSpan: 0.85,
      plump: 0.95
    });
  }

  // 4. Golden-Kneed Tarantula perched on opalescent Portal Sheet membrane (Ref 4)
  if (enabledTypes.portal && zones.portalSheet[0]) {
    const p0 = zones.portalSheet[0];
    const { fwd: nrm, right, up } = makeBasis(p0.normal);
    addSpider({
      pos: p0.center.clone().addScaledVector(nrm, 0.52).addScaledVector(right, 0.22).addScaledVector(up, -0.06),
      fwd: right.clone().multiplyScalar(0.6).addScaledVector(up, -0.8).normalize(),
      upHint: nrm,
      scale: 0.56,
      cephCol: new THREE.Color('#2b221c'),
      abdCol: new THREE.Color('#3a2e22'),
      legCol: new THREE.Color('#251d17'),
      kneeCol: new THREE.Color('#c6883e'),
      legSpan: 1.12,
      plump: 1.12
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

