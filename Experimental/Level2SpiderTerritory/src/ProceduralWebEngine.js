import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { mulberry32, fbm3D } from './WebSubstrateGenerator.js';

/**
 * Collects 1D silk strand ribbons (billboarded in vertex shader with exact tangent & thickness)
 */
class StrandCollector {
  constructor() {
    this.positions = [];
    this.dirs = [];
    this.metas = []; // x=u, y=pinWeight, z=thickness, w=seed
    this.sides = []; // -1 or +1
    this.indices = [];
    this.strandCount = 0;
  }

  addPolyline(pts, thickness = 0.22, seed = 0, pinMode = 0) {
    if (pts.length < 2) return;
    this.strandCount++;
    const baseVertex = this.positions.length / 3;
    const n = pts.length;
    const dir = new THREE.Vector3();

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (i === 0) dir.subVectors(pts[1], pts[0]);
      else if (i === n - 1) dir.subVectors(pts[n - 1], pts[n - 2]);
      else dir.subVectors(pts[i + 1], pts[i - 1]);
      if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0);
      else dir.normalize();

      const pin = pinMode === 0 ? Math.sin(u * Math.PI) : u;
      const p = pts[i];

      for (const side of [-1, 1]) {
        this.positions.push(p.x, p.y, p.z);
        this.dirs.push(dir.x, dir.y, dir.z);
        this.metas.push(u, pin, thickness, seed);
        this.sides.push(side);
      }
    }

    for (let i = 0; i < n - 1; i++) {
      const a = baseVertex + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      this.indices.push(a, c, b);
      this.indices.push(b, c, d);
    }
  }

  addCatenary(a, b, sag = 0.08, segments = 8, thickness = 0.22, seed = 0, pinMode = 0, lateralBow = null) {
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

  addBraidedCable(a, b, sag = 0.14, thickness = 0.55, seed = 0) {
    this.addCatenary(a, b, sag, 10, thickness, seed);
    const perp = new THREE.Vector3(-(b.z - a.z), 0.25, b.x - a.x).normalize();
    const pts2 = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * (sag + 0.015);
      p.addScaledVector(perp, Math.sin(t * Math.PI * 3.0 + seed) * 0.028);
      pts2.push(p);
    }
    this.addPolyline(pts2, thickness * 0.62, seed + 0.31);
  }

  /**
   * Fanning triangular anchor gusset (characteristic of Refs 2, 3 & 4!)
   */
  addGussetFan(apex, baseA, baseB, sag = 0.08, count = 8, thickness = 0.16, seed = 0) {
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const target = new THREE.Vector3().lerpVectors(baseA, baseB, f);
      this.addCatenary(apex, target, sag * (0.7 + 0.6 * Math.sin(f * Math.PI)), 6, thickness, seed + i * 0.13);
    }
  }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('aStrandDir', new THREE.Float32BufferAttribute(this.dirs, 3));
    geo.setAttribute('aStrandMeta', new THREE.Float32BufferAttribute(this.metas, 4));
    geo.setAttribute('aRibbonSide', new THREE.Float32BufferAttribute(this.sides, 1));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Collects 2D woven spun-silk sheets, funnel mats, cave gussets & portal canopies
 */
class SheetCollector {
  constructor() {
    this.positions = [];
    this.uvs = [];      // x=throatAO_coord(0..1), y=edgeFeather(0..1)
    this.metas = [];    // x=pinWeight, y=baseDensity, z=rimBoost, w=seed
    this.tensions = [];
    this.normals = [];
    this.indices = [];
    this.sheetCount = 0;
  }

  addGrid(grid, cols, rows) {
    this.sheetCount++;
    const baseVertex = this.positions.length / 3;
    const tU = new THREE.Vector3();
    const tV = new THREE.Vector3();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const cell = grid[idx];
        if (!cell || cell.skip) {
          this.positions.push(0, 0, 0);
          this.normals.push(0, 1, 0);
          this.uvs.push(1, 0);
          this.metas.push(0, 0, 0, 0);
          this.tensions.push(1, 0, 0);
          continue;
        }

        const cL = grid[r * cols + Math.max(0, c - 1)];
        const cR = grid[r * cols + Math.min(cols - 1, c + 1)];
        const rD = grid[Math.max(0, r - 1) * cols + c];
        const rU = grid[Math.min(rows - 1, r + 1) * cols + c];

        tU.subVectors((cR && !cR.skip ? cR.pos : cell.pos), (cL && !cL.skip ? cL.pos : cell.pos));
        tV.subVectors((rU && !rU.skip ? rU.pos : cell.pos), (rD && !rD.skip ? rD.pos : cell.pos));

        const nrm = new THREE.Vector3().crossVectors(tU, tV);
        if (nrm.lengthSq() < 1e-8) nrm.set(0, 1, 0);
        else nrm.normalize();

        const ten = cell.tension ? cell.tension : (tU.lengthSq() > 1e-6 ? tU.clone().normalize() : new THREE.Vector3(1, 0, 0));
        this.positions.push(cell.pos.x, cell.pos.y, cell.pos.z);
        this.normals.push(nrm.x, nrm.y, nrm.z);
        this.uvs.push(cell.u, cell.v);
        this.metas.push(cell.pin, cell.density, cell.rim, cell.seed);
        this.tensions.push(ten.x, ten.y, ten.z);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const i00 = r * cols + c;
        const i10 = r * cols + c + 1;
        const i01 = (r + 1) * cols + c;
        const i11 = (r + 1) * cols + c + 1;
        if (grid[i00].skip || grid[i10].skip || grid[i01].skip || grid[i11].skip) continue;
        this.indices.push(baseVertex + i00, baseVertex + i01, baseVertex + i10);
        this.indices.push(baseVertex + i10, baseVertex + i01, baseVertex + i11);
      }
    }
  }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('aSheetUV', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('aSheetMeta', new THREE.Float32BufferAttribute(this.metas, 4));
    geo.setAttribute('aTensionDir', new THREE.Float32BufferAttribute(this.tensions, 3));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Collects 3D silk-wrapped cocoons, dimpled egg sacs & debris flecks
 */
class SacCollector {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.metas = []; // x=pin, y=warmth(0=prey cocoon, 1=egg sac), z=scale, w=seed
    this.indices = [];
    this.sacCount = 0;
  }

  addSac(center, radii, warmth, seed, rng) {
    this.sacCount++;
    const geo = new THREE.SphereGeometry(1, 18, 14);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const baseVertex = this.positions.length / 3;

    const rotY = rng() * Math.PI * 2;
    const tiltX = (rng() - 0.5) * 0.55;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, (rng() - 0.5) * 0.45));

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const tear = warmth > 0.5
        ? (1.0 - v.y * 0.25)
        : (0.95 + Math.sin(v.y * 4.5 + seed) * 0.22 + Math.cos(v.x * 3.0) * 0.10);
      const lump = 0.84 + 0.36 * fbm3D(v.x * 2.4 + seed * 7, v.y * 2.4, v.z * 2.4, 3);
      v.set(v.x * radii.x * tear * lump, v.y * radii.y * lump, v.z * radii.z * tear * lump);
      v.applyQuaternion(q).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      this.metas.push(0.55, warmth, radii.y, seed);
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
 * Fast 3D uniform-grid ray-triangle accelerator for instantaneous web anchor raycasting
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
 * Generates dense, multi-layered, interconnected procedural spiderwebs across the entire territory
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

  const strands = new StrandCollector();
  const sheets = new SheetCollector();
  const sacs = new SacCollector();

  const sagScale = THREE.MathUtils.lerp(1.55, 0.42, tension);

  // =========================================================================
  // 1. FUNNEL-WEB RETREAT (Ref 1: lush multi-layer mat + deep velvety tunnel + grass weaving)
  // =========================================================================
  if (enabledTypes.funnel) {
    zones.funnel.forEach((fSpec, fi) => {
      const { fwd, right, up } = makeBasis(fSpec.dir);
      const radialSegs = 48;
      const ringSegs = 26;
      const wSeed = 1.3 + fi * 2.7;

      const rimAnchors = [];
      for (let c = 0; c <= radialSegs; c++) {
        const theta = (c / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const forwardBias = sinT < 0 ? 0.62 : 1.15;
        const rLen = fSpec.apronRadius * forwardBias * (0.82 + 0.28 * Math.sin(theta * 3.0 + fi));
        const rayDir = new THREE.Vector3()
          .addScaledVector(right, cosT * 0.88)
          .addScaledVector(fwd, 0.58 + 0.42 * Math.max(0, sinT))
          .addScaledVector(up, sinT * 0.34 - 0.28)
          .normalize();
        const origin = fSpec.mouth.clone().addScaledVector(fwd, 0.35);
        const hit = raycastSurface(origin, rayDir, rLen * 1.45);
        const fallback = origin.clone().addScaledVector(rayDir, rLen);
        const anchor = hit && hit.distanceTo(origin) < rLen * 1.35 ? hit : fallback;
        // Organic scalloped edge
        const spokeMod = 0.80 + 0.20 * Math.pow(Math.abs(Math.cos(theta * 5.0 + fi)), 0.7);
        anchor.lerp(origin, 1.0 - spokeMod);
        anchor.y += 0.03;
        rimAnchors.push(anchor);
      }

      // Build 2 overlapping gossamer apron layers (primary dense silk mat + soft upper shroud)
      for (let layer = 0; layer < 2; layer++) {
        const grid = [];
        const lift = layer * 0.09;
        for (let r = 0; r < ringSegs; r++) {
          const u = r / (ringSegs - 1);
          for (let c = 0; c <= radialSegs; c++) {
            const theta = (c / radialSegs) * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            const rimPt = rimAnchors[c];

            let pos;
            let dens;
            let rimBoost = 0;
            let pin = 0;
            let throatU = 0.7;
            let feather = 1.0;

            if (u < 0.36) {
              const t = u / 0.36;
              const depthBack = (1.0 - t) * (fSpec.throatDepth - layer * 0.22);
              const curveShift = Math.sin((1.0 - t) * 1.8) * 0.24;
              const rad = THREE.MathUtils.lerp(0.06, 0.40 + layer * 0.08, Math.pow(t, 0.76));
              pos = fSpec.mouth.clone()
                .addScaledVector(fwd, -depthBack)
                .addScaledVector(right, cosT * rad + curveShift)
                .addScaledVector(up, sinT * rad * 0.82 - (1.0 - t) * 0.14 + lift * t);
              dens = THREE.MathUtils.lerp(1.25, 0.92, t) * (layer === 0 ? 1.0 : 0.48);
              rimBoost = THREE.MathUtils.smoothstep(t, 0.62, 1.0) * (layer === 0 ? 0.42 : 0.18);
              throatU = t * 0.55;
              pin = t * 0.25;
              feather = 1.0;
            } else {
              const aT = (u - 0.36) / 0.64;
              const lipRad = 0.40 + layer * 0.08;
              const lipPt = fSpec.mouth.clone()
                .addScaledVector(right, cosT * lipRad)
                .addScaledVector(up, sinT * lipRad * 0.82 + lift);
              pos = new THREE.Vector3().lerpVectors(lipPt, rimPt, Math.pow(aT, 0.88 + layer * 0.12));
              pos.y += lift * (1 - aT) - Math.sin(aT * Math.PI) * (0.16 - layer * 0.06) * sagScale;
              dens = THREE.MathUtils.lerp(0.95, 0.28, Math.pow(aT, 0.78)) * (layer === 0 ? 1.0 : 0.52);
              rimBoost = (1.0 - Math.min(1, aT * 3.8)) * (layer === 0 ? 0.38 : 0.15);
              throatU = 0.55 + aT * 0.45;
              feather = 1.0 - Math.pow(aT, 1.65);
              pin = Math.sin(aT * Math.PI) * 0.75;
            }

            const tensionDir = rimPt.clone().sub(fSpec.mouth).normalize();
            grid.push({
              pos,
              u: throatU,
              v: feather,
              pin,
              density: dens,
              rim: rimBoost,
              seed: wSeed + layer * 3.1,
              tension: tensionDir
            });
          }
        }
        sheets.addGrid(grid, radialSegs + 1, ringSegs);
      }

      // Concentric swirled silk rings inside & around the tunnel mouth (Ref 1 signature!)
      const mouthRings = Math.round(14 * density);
      for (let mr = 0; mr < mouthRings; mr++) {
        const t = mr / mouthRings;
        const depth = (1 - t) * fSpec.throatDepth * 0.55;
        const rad = THREE.MathUtils.lerp(0.24, 0.65, t);
        const pts = [];
        for (let s = 0; s <= 24; s++) {
          const ang = (s / 24) * Math.PI * 2 + mr * 0.4;
          pts.push(
            fSpec.mouth.clone()
              .addScaledVector(fwd, -depth + t * 0.35)
              .addScaledVector(right, Math.cos(ang) * rad)
              .addScaledVector(up, Math.sin(ang) * rad * 0.8)
          );
        }
        strands.addPolyline(pts, 0.14 + (1 - t) * 0.14, wSeed + mr * 0.21);
      }

      // Dense radiating silk ribs + crisscrossing gossamer apron fibers + overhead trip wires
      for (let c = 0; c < radialSegs; c++) {
        const rimPt = rimAnchors[c];
        const theta = (c / radialSegs) * Math.PI * 2;
        const lipPt = fSpec.mouth.clone()
          .addScaledVector(right, Math.cos(theta) * 0.36)
          .addScaledVector(up, Math.sin(theta) * 0.29);
        strands.addCatenary(lipPt, rimPt, 0.05 * sagScale, 6, c % 3 === 0 ? 0.28 : 0.13, wSeed + c * 0.1);
      }

      const weaveCount = Math.round(140 * density);
      for (let ti = 0; ti < weaveCount; ti++) {
        const aIdx = Math.floor(rng() * radialSegs);
        const bIdx = (aIdx + 3 + Math.floor(rng() * (radialSegs * 0.55))) % radialSegs;
        const fA = 0.25 + rng() * 0.72;
        const fB = 0.25 + rng() * 0.72;
        const pA = new THREE.Vector3().lerpVectors(fSpec.mouth, rimAnchors[aIdx], fA);
        const pB = new THREE.Vector3().lerpVectors(fSpec.mouth, rimAnchors[bIdx], fB);
        const elevate = rng() < 0.32 ? (0.14 + rng() * 0.58) : (0.02 + rng() * 0.06);
        pA.y += elevate;
        pB.y += elevate * (0.6 + rng() * 0.6);
        strands.addCatenary(pA, pB, 0.05 * sagScale, 5, 0.11 + rng() * 0.12, wSeed + ti * 0.37);
      }
    });
  }

  // =========================================================================
  // 2. DENSE TANGLED COBWEB NEST & SILK-SHROUDED COCOONS (Ref 2!)
  // =========================================================================
  if (enabledTypes.cobweb) {
    zones.cobwebNest.forEach((cSpec, ci) => {
      const wSeed = 11.4 + ci * 3.1;
      const anchors = [];

      // Raycast 48 directions to lock tightly onto surrounding branches, bark, rocks & cave walls
      for (let i = 0; i < 48; i++) {
        const phi = Math.acos(1 - 2 * ((i + 0.5) / 48));
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.78,
          Math.sin(phi) * Math.sin(theta)
        ).normalize();
        const hit = raycastSurface(cSpec.center, dir, 4.6);
        if (hit && hit.distanceTo(cSpec.center) > 0.55) {
          anchors.push(hit);
        }
      }

      while (anchors.length < 18) {
        const a = rng() * Math.PI * 2;
        anchors.push(new THREE.Vector3(
          cSpec.center.x + Math.cos(a) * cSpec.radius.x * (0.85 + rng() * 0.45),
          cSpec.center.y + (rng() - 0.35) * cSpec.radius.y * 1.4,
          cSpec.center.z + Math.sin(a) * cSpec.radius.z * (0.85 + rng() * 0.45)
        ));
      }

      // A. Layered internal translucent gossamer silk clouds / canopy hammocks (Ref 2 volume!)
      for (let vIdx = 0; vIdx < 4; vIdx++) {
        const cols = 20;
        const rows = 14;
        const vGrid = [];
        const ang0 = vIdx * 1.15 + ci;
        const vDir = new THREE.Vector3(Math.cos(ang0), 0.18 * (vIdx - 1.5), Math.sin(ang0)).normalize();
        const { right, up } = makeBasis(vDir);
        const veilCenter = cSpec.center.clone().add(new THREE.Vector3((rng() - 0.5) * 0.9, (vIdx - 1.5) * 0.42, (rng() - 0.5) * 0.9));
        const vw = cSpec.radius.x * 1.35;
        const vh = cSpec.radius.y * 0.95;

        for (let r = 0; r < rows; r++) {
          const v = r / (rows - 1);
          for (let c = 0; c < cols; c++) {
            const u = c / (cols - 1);
            const un = u * 2 - 1;
            const vn = v * 2 - 1;
            const rad = Math.hypot(un, vn);
            const edgeDist = THREE.MathUtils.clamp(rad, 0, 1);
            const feather = THREE.MathUtils.clamp(1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.22, 0.96), 0.0, 1.0);
            const sag = (1 - edgeDist * edgeDist) * 0.38 * sagScale;
            const pos = veilCenter.clone()
              .addScaledVector(right, un * vw * 0.52)
              .addScaledVector(up, vn * vh * 0.52 - sag);
            vGrid.push({
              pos,
              u: 0.72,
              v: feather,
              pin: (1 - edgeDist) * 0.65,
              density: 0.46 * feather,
              rim: 0.06,
              seed: wSeed + vIdx * 4.7,
              tension: right
            });
          }
        }
        sheets.addGrid(vGrid, cols, rows);
      }

      // B. Dense curved 3D web matrix (~220 relaxed nodes + curved catenary links + gussets)
      const nodeCount = Math.round(210 * density);
      const nodes = [];
      for (let i = 0; i < nodeCount; i++) {
        const rPow = Math.pow(rng(), 0.78);
        const th = rng() * Math.PI * 2;
        const ph = (rng() - 0.46) * Math.PI * 0.88;
        const p = new THREE.Vector3(
          cSpec.center.x + Math.cos(th) * Math.cos(ph) * cSpec.radius.x * rPow,
          cSpec.center.y + Math.sin(ph) * cSpec.radius.y * rPow - 0.22 * sagScale * (1 - rPow),
          cSpec.center.z + Math.sin(th) * Math.cos(ph) * cSpec.radius.z * rPow
        );
        nodes.push(p);
      }

      // Braided thick anchor cables + fanned branch gussets
      const ropeCount = Math.min(anchors.length, 20);
      for (let i = 0; i < ropeCount; i++) {
        const a = anchors[i];
        const b = anchors[(i + Math.floor(anchors.length * 0.42) + Math.floor(rng() * 4)) % anchors.length];
        if (a.distanceTo(b) < 1.1) continue;
        strands.addBraidedCable(a, b, 0.16 * sagScale, 0.62, wSeed + i * 0.4);
        // Add fanning gusset threads from nearby internal node to anchor cable
        const nMid = nodes[i % nodes.length];
        strands.addGussetFan(nMid, a, b.clone().lerp(a, 0.55), 0.07 * sagScale, 6, 0.13, wSeed + i * 0.8);
      }

      // Dense curved silk filament network connecting neighbors
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        if (i % 2 === 0) {
          const anc = anchors[i % anchors.length];
          strands.addCatenary(p, anc, 0.11 * sagScale, 6, 0.22, wSeed + i * 0.13);
        }
        let links = 0;
        for (let j = i + 1; j < nodes.length && links < 6; j++) {
          const d = p.distanceTo(nodes[j]);
          if (d < 1.25) {
            const bow = new THREE.Vector3((rng() - 0.5) * 0.08, 0, (rng() - 0.5) * 0.08);
            const thick = d < 0.55 ? 0.11 : 0.18;
            strands.addCatenary(p, nodes[j], d * 0.09 * sagScale, 5, thick, wSeed + i * 0.19 + j * 0.07, 0, bow);
            links++;
          }
        }
      }

      // Vertical & angled gumfoot lines
      const gumfootCount = Math.round(24 * density);
      for (let g = 0; g < gumfootCount; g++) {
        const top = nodes[Math.floor(rng() * nodes.length)];
        const downHit = raycastSurface(top, new THREE.Vector3((rng() - 0.5) * 0.2, -1, (rng() - 0.5) * 0.2), 4.8);
        if (downHit) {
          strands.addCatenary(top, downHit, 0.02, 4, 0.13, wSeed + g * 0.9);
        }
      }

      // C. Suspended Silk-Wrapped Prey Cocoons (Ref 2!) — wrapped in silk ribbons & converging cables!
      for (let k = 0; k < cSpec.cocoonCount; k++) {
        const hangNode = nodes[Math.floor(rng() * Math.min(nodes.length, 48))];
        const dropLen = 0.24 + rng() * 0.62;
        const sacCenter = hangNode.clone().add(new THREE.Vector3(0, -dropLen, 0));
        const radii = new THREE.Vector3(
          0.10 + rng() * 0.08,
          0.22 + rng() * 0.18,
          0.10 + rng() * 0.08
        );
        sacs.addSac(sacCenter, radii, 0.04, wSeed + k * 2.3, rng);

        // Converging silk shroud threads & tight wrapping silk bands around the cocoon!
        const topPt = sacCenter.clone().add(new THREE.Vector3(0, radii.y * 0.92, 0));
        const botPt = sacCenter.clone().add(new THREE.Vector3(0, -radii.y * 0.92, 0));
        strands.addBraidedCable(hangNode, topPt, 0.02, 0.36, wSeed + k);
        for (let s = 0; s < 10; s++) {
          const anc = nodes[(k * 13 + s * 7) % nodes.length];
          const attach = s % 2 === 0 ? topPt : sacCenter;
          strands.addCatenary(anc, attach, 0.05 * sagScale, 5, 0.14, wSeed + k + s * 0.17);
        }
        // Tight diagonal silk wrapping ribs hugging cocoon body
        for (let b = 0; b < 7; b++) {
          const yOff = (b / 6 - 0.5) * radii.y * 1.4;
          const rBand = radii.x * 1.08 * Math.sqrt(Math.max(0.2, 1 - Math.pow(yOff / radii.y, 2)));
          const bandPts = [];
          for (let st = 0; st <= 10; st++) {
            const a = (st / 10) * Math.PI * 2;
            bandPts.push(new THREE.Vector3(
              sacCenter.x + Math.cos(a) * rBand,
              sacCenter.y + yOff + Math.sin(a * 2 + b) * 0.03,
              sacCenter.z + Math.sin(a) * rBand
            ));
          }
          strands.addPolyline(bandPts, 0.15, wSeed + k + b * 0.11);
        }
        // Lower tether thread
        const lowNode = nodes[(k * 11 + 5) % nodes.length];
        strands.addCatenary(botPt, lowNode, 0.04 * sagScale, 5, 0.16, wSeed + k + 0.9);
      }
    });
  }

  // =========================================================================
  // 3. INTERCONNECTED CAVE ARCHES, GUSSET VEILS & EGG SACS (Ref 3!)
  // =========================================================================
  if (enabledTypes.drape) {
    zones.cave.drapeAnchors.forEach((dSpec, di) => {
      const wSeed = 23.7 + di * 4.3;
      const spanVec = new THREE.Vector3().subVectors(dSpec.b, dSpec.a);
      const perp = new THREE.Vector3(-spanVec.z, 0, spanVec.x).normalize();

      // Asymmetric organic peak spacing (NO uniform sawtooth waves!)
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
        const base = new THREE.Vector3().lerpVectors(dSpec.a, dSpec.b, u);
        if (idx > 0 && idx < peakUs.length - 1) {
          base.y += (rng() - 0.35) * 0.65;
          base.addScaledVector(perp, (rng() - 0.5) * 0.75);
        }
        const hit = raycastSurface(base.clone().add(new THREE.Vector3(0, -0.4, 0)), new THREE.Vector3(0, 1, 0), 1.8);
        if (hit && hit.y - base.y < 1.35) {
          base.y = THREE.MathUtils.lerp(base.y, hit.y, 0.78);
        }
        return base;
      });

      const cols = 44;
      const rows = 20;
      const topPts = [];
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        // Find enclosing peak segment
        let seg = 0;
        while (seg < peakUs.length - 2 && u > peakUs[seg + 1]) seg++;
        const u0 = peakUs[seg];
        const u1 = peakUs[seg + 1];
        const frac = THREE.MathUtils.clamp((u - u0) / Math.max(1e-4, u1 - u0), 0, 1);
        const p = new THREE.Vector3().lerpVectors(peaks[seg], peaks[seg + 1], frac);
        // Deep graceful catenary arch between anchor peaks
        p.y -= Math.sin(frac * Math.PI) * (0.42 + seg * 0.14) * sagScale;
        topPts.push(p);
      }

      // Main draped gossamer arch sheet
      const grid = [];
      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const top = topPts[c];
          const archFactor = 0.55 + 0.55 * Math.sin(u * Math.PI);
          const curtainDrop = dSpec.depth * archFactor * (0.78 + 0.25 * Math.cos(u * 6.5 + di));
          const sagY = Math.sin(u * Math.PI) * dSpec.sag * sagScale * v;
          const swayZ = Math.sin(v * Math.PI) * 0.38 * Math.sin(u * 3.4 + di);
          const pos = top.clone()
            .add(new THREE.Vector3(0, -v * curtainDrop - sagY, 0))
            .addScaledVector(perp, swayZ);

          const feather = (1.0 - Math.pow(v, 1.35)) * Math.sin(u * Math.PI * 0.92 + 0.12);
          const dens = THREE.MathUtils.lerp(0.84, 0.24, Math.pow(v, 1.05));
          grid.push({
            pos,
            u: 0.72,
            v: THREE.MathUtils.clamp(feather, 0.08, 1.0),
            pin: Math.pow(v, 0.85) * 0.85,
            density: dens,
            rim: (1 - Math.min(1, v * 5.0)) * 0.42,
            seed: wSeed,
            tension: spanVec.clone().normalize()
          });
        }
      }
      sheets.addGrid(grid, cols, rows);

      // Thick bright load-bearing catenary cables along the arch rims + crisscross gusset webs (Ref 3!)
      strands.addPolyline(topPts, 0.58, wSeed, 0);
      // Lower sweeping catenary bridge cable tying bottom hem across cave walls
      const hemPts = [];
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const p = grid[(rows - 1) * cols + c].pos.clone();
        p.y -= Math.sin(u * Math.PI) * 0.28 * sagScale;
        hemPts.push(p);
      }
      strands.addPolyline(hemPts, 0.42, wSeed + 0.5, 0);

      // Gusset fans & diagonal crisscrossing tension cables inside the cave arch
      for (let pk = 0; pk < peaks.length - 1; pk++) {
        strands.addGussetFan(peaks[pk], topPts[Math.min(cols - 1, Math.floor((peakUs[pk] + peakUs[pk + 1]) * 0.5 * cols))], hemPts[Math.floor(peakUs[pk] * (cols - 1))], 0.16 * sagScale, 10, 0.16, wSeed + pk * 0.7);
      }
      for (let c = 0; c < cols; c += 3) {
        const topP = topPts[c];
        const hemP = hemPts[(c + 6) % cols];
        strands.addCatenary(topP, hemP, 0.14 * sagScale, 6, 0.14, wSeed + c * 0.15);
        const wallHit = raycastSurface(hemPts[c], new THREE.Vector3((rng() - 0.5) * 0.8, -0.75, (rng() - 0.5) * 0.8), 4.5);
        if (wallHit) {
          strands.addCatenary(hemPts[c], wallHit, 0.12 * sagScale, 6, 0.22, wSeed + c * 0.22);
        }
      }
    });

    // Glowing bumpy egg-sac clusters perched inside a silky cave cradle (Ref 3!)
    zones.cave.eggSacPositions.forEach((ePos, ei) => {
      const wSeed = 41.2 + ei * 1.7;
      const ceilingHit = raycastSurface(ePos, new THREE.Vector3(0, 1, 0), 4.5);
      const top = ceilingHit || ePos.clone().add(new THREE.Vector3(0, 1.5, 0));
      const sacRadii = new THREE.Vector3(0.14 + (ei % 2) * 0.04, 0.19 + (ei % 3) * 0.03, 0.14);
      sacs.addSac(ePos, sacRadii, 1.0, wSeed, rng);
      strands.addBraidedCable(top, ePos.clone().add(new THREE.Vector3(0, 0.14, 0)), 0.03, 0.32, wSeed);
      // Silk cradle guy-lines around egg sac cluster
      const neighbor = zones.cave.eggSacPositions[(ei + 1) % zones.cave.eggSacPositions.length];
      strands.addCatenary(ePos, neighbor, 0.06 * sagScale, 5, 0.16, wSeed + 0.4);
    });
  }

  // =========================================================================
  // 4. SWEEPING SHEET-AND-PORTAL CANOPY (Ref 4: high tent peaks + 4 portals + rolled collars)
  // =========================================================================
  if (enabledTypes.portal) {
    zones.portalSheet.forEach((pSpec, pi) => {
      const wSeed = 61.5 + pi * 5.2;
      const { fwd: nrm, right, up } = makeBasis(pSpec.normal);

      const radialSegs = 68;
      const ringSegs = 34;
      const perimHits = [];
      for (let c = 0; c <= radialSegs; c++) {
        const ang = (c / radialSegs) * Math.PI * 2;
        const scallop = 0.82 + 0.18 * Math.pow(Math.abs(Math.cos(ang * 4.0 + pi)), 0.72);
        const edgePt = pSpec.center.clone()
          .addScaledVector(right, Math.cos(ang) * pSpec.size.x * 0.52 * scallop)
          .addScaledVector(up, Math.sin(ang) * pSpec.size.y * 0.52 * scallop);
        // Rear quadrant sweeps UP toward high rock/snag peak (Ref 4 dramatic canopy!)
        if (Math.sin(ang) > 0.25 && pSpec.peakOffset) {
          const peakPull = Math.pow(Math.sin(ang), 1.4);
          edgePt.addScaledVector(pSpec.peakOffset, peakPull * 0.85);
          perimHits.push(edgePt);
        } else {
          const hit = raycastSurface(edgePt.clone().addScaledVector(nrm, 0.75), nrm.clone().negate(), 2.6);
          perimHits.push(hit ? hit.addScaledVector(nrm, 0.05) : edgePt.clone().addScaledVector(nrm, -0.35));
        }
      }

      const grid = [];
      for (let r = 0; r < ringSegs; r++) {
        const rad = r / (ringSegs - 1);
        for (let c = 0; c <= radialSegs; c++) {
          const ang = (c / radialSegs) * Math.PI * 2;
          const uNorm = Math.cos(ang) * rad;
          const vNorm = Math.sin(ang) * rad;

          const centerElevated = pSpec.center.clone().addScaledVector(nrm, 0.48);
          const pos = new THREE.Vector3().lerpVectors(centerElevated, perimHits[c], Math.pow(rad, 0.90));
          pos.addScaledVector(nrm, -Math.sin(rad * Math.PI) * 0.08 * sagScale);

          let rimBoost = 0;
          let throatU = 0.72;
          let tensionVec = perimHits[c].clone().sub(pSpec.center).normalize();

          for (const port of pSpec.portals) {
            const du = (uNorm - port.u) / port.rx;
            const dv = (vNorm - port.v) / port.ry;
            const dEllipse = Math.hypot(du, dv);

            if (dEllipse < 1.0) {
              const sleeveT = Math.pow(1.0 - dEllipse, 0.85);
              pos.addScaledVector(nrm, -sleeveT * port.depth);
              throatU = Math.min(throatU, (1.0 - sleeveT) * 0.34);
              rimBoost = Math.max(rimBoost, 0.96 * (1.0 - sleeveT * 0.75));
              tensionVec = new THREE.Vector3().addScaledVector(right, du).addScaledVector(up, dv).normalize();
            } else if (dEllipse < 1.58) {
              const collarT = 1.0 - (dEllipse - 1.0) / 0.58;
              const swell = Math.sin(collarT * Math.PI) * 0.13;
              pos.addScaledVector(nrm, swell);
              rimBoost = Math.max(rimBoost, Math.pow(collarT, 0.58));
              tensionVec = new THREE.Vector3().addScaledVector(right, -dv).addScaledVector(up, du).normalize();
            }
          }

          const feather = 1.0 - Math.pow(rad, 2.1);
          grid.push({
            pos,
            u: throatU,
            v: THREE.MathUtils.clamp(feather, 0.12, 1.0),
            pin: Math.max(0, 1.0 - rad) * 0.35,
            density: (0.94 - rad * 0.28) + rimBoost * 0.48,
            rim: rimBoost,
            seed: wSeed,
            tension: tensionVec
          });
        }
      }
      sheets.addGrid(grid, radialSegs + 1, ringSegs);

      // Dense fanning tent guy-lines, reinforced ridge cables & rear spire webbing (Ref 4!)
      const peakWorld = pSpec.center.clone().add(pSpec.peakOffset || new THREE.Vector3(0, 1.2, -1.0));
      for (let c = 0; c < radialSegs; c += 2) {
        const ang = (c / radialSegs) * Math.PI * 2;
        const innerPt = pSpec.center.clone()
          .addScaledVector(right, Math.cos(ang) * pSpec.size.x * 0.25)
          .addScaledVector(up, Math.sin(ang) * pSpec.size.y * 0.25)
          .addScaledVector(nrm, 0.32);
        strands.addCatenary(innerPt, perimHits[c], 0.03 * sagScale, 6, c % 4 === 0 ? 0.34 : 0.16, wSeed + c * 0.3);

        if (c % 4 === 0) {
          strands.addCatenary(peakWorld, perimHits[c], 0.06 * sagScale, 7, 0.26, wSeed + c * 0.7);
        }
      }
      // Fine cross-weaving around peak spires
      strands.addGussetFan(peakWorld, perimHits[8], perimHits[26], 0.12 * sagScale, 14, 0.14, wSeed + 4.4);
    });
  }

  // =========================================================================
  // 5. CLASSIC ORB & BRIDGE WEBS (Cave Mouth & Tree Branch Forks)
  // =========================================================================
  if (enabledTypes.orb) {
    zones.orbWebs.forEach((oSpec, oi) => {
      const wSeed = 82.1 + oi * 4.4;
      const { right, up } = makeBasis(oSpec.normal);
      const radialCount = 26;
      const frameAnchors = [];

      const frameCount = 7;
      for (let i = 0; i < frameCount; i++) {
        const a = (i / frameCount) * Math.PI * 2 + 0.25;
        const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
        const hit = raycastSurface(oSpec.center, dir, oSpec.radius * 1.9);
        frameAnchors.push(hit || oSpec.center.clone().addScaledVector(dir, oSpec.radius * 1.35));
      }

      for (let i = 0; i < frameCount; i++) {
        const a = frameAnchors[i];
        const b = frameAnchors[(i + 1) % frameCount];
        strands.addBraidedCable(a, b, 0.07 * sagScale, 0.36, wSeed + i * 0.2);
        // Frame corner gusset fan
        const aIn = a.clone().lerp(oSpec.center, 0.18);
        const bIn = b.clone().lerp(oSpec.center, 0.18);
        strands.addGussetFan(a, aIn, bIn, 0.03 * sagScale, 5, 0.12, wSeed + i * 0.5);
      }

      const hub = oSpec.center.clone().addScaledVector(up, -0.08 * sagScale);
      const spokeEnds = [];
      for (let r = 0; r < radialCount; r++) {
        const a = (r / radialCount) * Math.PI * 2;
        const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
        const endPt = oSpec.center.clone().addScaledVector(dir, oSpec.radius * (0.92 + 0.14 * Math.sin(a * 3)));
        spokeEnds.push(endPt);
        strands.addCatenary(hub, endPt, 0.015 * sagScale, 6, 0.20, wSeed + r * 0.1);
        if (r % 3 === 0) {
          const fa = frameAnchors[Math.floor((r / radialCount) * frameCount) % frameCount];
          strands.addCatenary(endPt, fa, 0.02 * sagScale, 4, 0.22, wSeed + r * 0.15);
        }
      }

      const spiralTurns = Math.round(16 * density);
      const totalSteps = spiralTurns * radialCount;
      for (let s = radialCount * 2; s < totalSteps; s++) {
        const rIdx0 = s % radialCount;
        const rIdx1 = (s + 1) % radialCount;
        const t0 = s / totalSteps;
        const t1 = (s + 1) / totalSteps;
        const p0 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx0], 0.12 + t0 * 0.84);
        const p1 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx1], 0.12 + t1 * 0.84);
        const baySag = p0.distanceTo(p1) * 0.13 * sagScale;
        strands.addCatenary(p0, p1, baySag, 3, 0.12, wSeed + s * 0.01);
      }
    });
  }

  // =========================================================================
  // 6. TERRITORY-WIDE INTERCONNECTING BRIDGES, GUSSETS & CANOPY SILK
  // =========================================================================
  if (zones.bridges) {
    zones.bridges.forEach((bSpec, bi) => {
      const bSeed = 104.5 + bi * 3.7;
      const hitA = raycastSurface(bSpec.a, bSpec.a.clone().sub(bSpec.b), 2.8) || bSpec.a;
      const hitB = raycastSurface(bSpec.b, bSpec.b.clone().sub(bSpec.a), 2.8) || bSpec.b;

      const span = new THREE.Vector3().subVectors(hitB, hitA);
      const perp = new THREE.Vector3(-span.z, 0.15, span.x).normalize();

      // Main catenary bridge cables
      strands.addBraidedCable(hitA, hitB, bSpec.sag * sagScale, 0.44, bSeed);
      const off = perp.clone().multiplyScalar(bSpec.width * 0.45);
      strands.addCatenary(hitA.clone().add(off), hitB.clone().add(off), (bSpec.sag + 0.18) * sagScale, 9, 0.24, bSeed + 0.3);
      strands.addCatenary(hitA.clone().sub(off), hitB.clone().sub(off), (bSpec.sag + 0.14) * sagScale, 9, 0.22, bSeed + 0.6);

      // Translucent wispy silk hammock ribbon spanning the bridge
      const cols = 18;
      const rows = 8;
      const bGrid = [];
      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const p = new THREE.Vector3().lerpVectors(hitA, hitB, u);
          p.y -= Math.sin(u * Math.PI) * bSpec.sag * sagScale + Math.sin(v * Math.PI) * 0.15;
          p.addScaledVector(perp, (v - 0.5) * bSpec.width * (0.5 + 0.6 * Math.sin(u * Math.PI)));
          const feather = Math.sin(v * Math.PI) * (0.4 + 0.6 * Math.sin(u * Math.PI));
          bGrid.push({
            pos: p,
            u: 0.72,
            v: feather,
            pin: Math.sin(u * Math.PI) * 0.7,
            density: 0.34 * feather,
            rim: 0.10,
            seed: bSeed,
            tension: span.clone().normalize()
          });
        }
      }
      sheets.addGrid(bGrid, cols, rows);

      // Crisscrossing wispy connecting fibers & vertical drop lines linking bridge to terrain/rocks
      const crossCount = Math.round(28 * density);
      for (let k = 0; k < crossCount; k++) {
        const t0 = rng();
        const t1 = THREE.MathUtils.clamp(t0 + (rng() - 0.5) * 0.45, 0, 1);
        const p0 = new THREE.Vector3().lerpVectors(hitA, hitB, t0).addScaledVector(perp, (rng() - 0.5) * bSpec.width);
        p0.y -= Math.sin(t0 * Math.PI) * bSpec.sag * sagScale;
        const p1 = new THREE.Vector3().lerpVectors(hitA, hitB, t1).addScaledVector(perp, (rng() - 0.5) * bSpec.width);
        p1.y -= Math.sin(t1 * Math.PI) * bSpec.sag * sagScale;
        strands.addCatenary(p0, p1, 0.08 * sagScale, 5, 0.12, bSeed + k * 0.2);

        if (k % 4 === 0) {
          const dropHit = raycastSurface(p0, new THREE.Vector3((rng() - 0.5) * 0.3, -1, (rng() - 0.5) * 0.3), 5.0);
          if (dropHit) strands.addCatenary(p0, dropHit, 0.04, 4, 0.13, bSeed + k * 0.4);
        }
      }
    });
  }

  return {
    strandGeo: strands.build(),
    sheetGeo: sheets.build(),
    sacGeo: sacs.build(),
    stats: {
      strands: strands.strandCount,
      sheets: sheets.sheetCount,
      sacs: sacs.sacCount,
      anchorHits
    }
  };
}
