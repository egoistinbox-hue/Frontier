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

  /**
   * Add a polyline strand with catenary/verlet points
   * @param {THREE.Vector3[]} pts
   * @param {number} thickness 0.08..1.0
   * @param {number} seed
   * @param {number} pinMode 0=pinned at both ends, 1=pinned at start only (hanging)
   */
  addPolyline(pts, thickness = 0.25, seed = 0, pinMode = 0) {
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

      // Duplicate vertex for -1 and +1 ribbon sides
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

  /**
   * Add a catenary-relaxed segment between two 3D points
   */
  addCatenary(a, b, sag = 0.08, segments = 8, thickness = 0.25, seed = 0, pinMode = 0) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
    }
    this.addPolyline(pts, thickness, seed, pinMode);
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
 * Collects 2D woven silk sheets (Funnel aprons, Cave drapes, Portal membranes)
 */
class SheetCollector {
  constructor() {
    this.positions = [];
    this.uvs = [];
    this.metas = []; // x=pinWeight, y=baseDensity, z=portalRim, w=seed
    this.tensions = [];
    this.indices = [];
    this.sheetCount = 0;
  }

  /**
   * Add a structured quad-grid (rows × cols) with custom vertex metadata
   */
  addGrid(grid, cols, rows) {
    this.sheetCount++;
    const baseVertex = this.positions.length / 3;

    // Compute local normals & tension vectors directly from grid neighbors
    const p = new THREE.Vector3();
    const tU = new THREE.Vector3();
    const tV = new THREE.Vector3();
    const normals = new Float32Array(grid.length * 3);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const cell = grid[idx];
        if (!cell || cell.skip) {
          this.positions.push(0, 0, 0);
          this.uvs.push(0, 0);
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

        normals[idx * 3] = nrm.x;
        normals[idx * 3 + 1] = nrm.y;
        normals[idx * 3 + 2] = nrm.z;

        const ten = cell.tension ? cell.tension : (tU.lengthSq() > 1e-6 ? tU.clone().normalize() : new THREE.Vector3(1, 0, 0));
        p.copy(cell.pos);
        this.positions.push(p.x, p.y, p.z);
        this.uvs.push(cell.u, cell.v);
        this.metas.push(cell.pin, cell.density, cell.rim, cell.seed);
        this.tensions.push(ten.x, ten.y, ten.z);
      }
    }

    if (!this._normals) this._normals = [];
    for (let i = 0; i < normals.length; i++) this._normals.push(normals[i]);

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
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this._normals || [], 3));
    geo.setAttribute('aSheetUV', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('aSheetMeta', new THREE.Float32BufferAttribute(this.metas, 4));
    geo.setAttribute('aTensionDir', new THREE.Float32BufferAttribute(this.tensions, 3));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Collects 3D suspended cocoons & glowing egg sacs
 */
class SacCollector {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.metas = []; // x=pin, y=warmth(0=cocoon,1=eggSac), z=scale, w=seed
    this.indices = [];
    this.sacCount = 0;
  }

  addSac(center, radii, warmth, seed, rng) {
    this.sacCount++;
    const geo = new THREE.SphereGeometry(1, 16, 12);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const baseVertex = this.positions.length / 3;

    const rotY = rng() * Math.PI * 2;
    const tiltX = (rng() - 0.5) * 0.45;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, (rng() - 0.5) * 0.35));

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // Teardrop / lumpy prey silhouette
      const tear = warmth > 0.5 ? (1.0 - v.y * 0.28) : (1.0 + Math.sin(v.y * 3.8 + seed) * 0.16);
      const lump = 0.85 + 0.32 * fbm3D(v.x * 2.2 + seed * 7, v.y * 2.2, v.z * 2.2, 3);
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

    // 3D DDA traversal along ray up to maxDist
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
 * Generates all 5 physically anchored spiderweb archetypes across the Spider Territory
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
  // 1. FUNNEL-WEB RETREAT (Photo 1: deep dark silk tunnel + flared scalloped apron + trip wires)
  // =========================================================================
  if (enabledTypes.funnel) {
    zones.funnel.forEach((fSpec, fi) => {
      const { fwd, right, up } = makeBasis(fSpec.dir);
      const radialSegs = 40;
      const ringSegs = 22;
      const wSeed = 1.3 + fi * 2.7;

      // Raycast perimeter anchor tips around the apron mouth
      const rimAnchors = [];
      for (let c = 0; c <= radialSegs; c++) {
        const theta = (c / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // Slightly fan-shaped forward apron bias (wider & longer out front, tucked in rock behind)
        const forwardBias = sinT < 0 ? 0.58 : 1.08;
        const rLen = fSpec.apronRadius * forwardBias * (0.85 + 0.25 * Math.sin(theta * 3.0 + fi));
        const rayDir = new THREE.Vector3()
          .addScaledVector(right, cosT * 0.85)
          .addScaledVector(fwd, (0.55 + 0.45 * Math.max(0, sinT)))
          .addScaledVector(up, sinT * 0.35 - 0.32)
          .normalize();
        const origin = fSpec.mouth.clone().addScaledVector(fwd, 0.35);
        const hit = raycastSurface(origin, rayDir, rLen * 1.45);
        const fallback = origin.clone().addScaledVector(rayDir, rLen);
        const anchor = hit && hit.distanceTo(origin) < rLen * 1.35 ? hit : fallback;
        // Scalloped spoke pull: every 5th radial angle forms a taut tip, between them curves inward
        const spokeMod = 0.80 + 0.20 * Math.pow(Math.abs(Math.cos(theta * 4.5)), 0.7);
        anchor.lerp(origin, 1.0 - spokeMod);
        rimAnchors.push(anchor);
      }

      const grid = [];
      for (let r = 0; r < ringSegs; r++) {
        const u = r / (ringSegs - 1); // 0 = deep dark tunnel throat, 1 = outer apron tip
        for (let c = 0; c <= radialSegs; c++) {
          const theta = (c / radialSegs) * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const rimPt = rimAnchors[c];

          let pos;
          let dens;
          let rimBoost = 0;
          let pin = 0;

          if (u < 0.34) {
            // Deep tapering silk tunnel receding into rock/root crevice
            const t = u / 0.34; // 0 (deepest) .. 1 (mouth lip)
            const depthBack = (1.0 - t) * fSpec.throatDepth;
            const curveShift = Math.sin((1.0 - t) * 1.6) * 0.22;
            const rad = THREE.MathUtils.lerp(0.08, 0.38, Math.pow(t, 0.78));
            pos = fSpec.mouth.clone()
              .addScaledVector(fwd, -depthBack)
              .addScaledVector(right, cosT * rad + curveShift)
              .addScaledVector(up, sinT * rad * 0.78 - (1.0 - t) * 0.14);
            dens = THREE.MathUtils.lerp(1.15, 0.86, t);
            rimBoost = THREE.MathUtils.smoothstep(t, 0.65, 1.0) * 0.45;
            pin = t * 0.25;
          } else {
            // Flaring translucent apron sheet radiating from lip to rock/grass anchors
            const aT = (u - 0.34) / 0.66;
            const lipRad = 0.38;
            const lipPt = fSpec.mouth.clone()
              .addScaledVector(right, cosT * lipRad)
              .addScaledVector(up, sinT * lipRad * 0.78);
            pos = new THREE.Vector3().lerpVectors(lipPt, rimPt, Math.pow(aT, 0.92));
            // Concave catenary hammock sag over crevice
            pos.y -= Math.sin(aT * Math.PI) * 0.19 * sagScale;
            dens = THREE.MathUtils.lerp(0.88, 0.22, Math.pow(aT, 0.85));
            rimBoost = (1.0 - Math.min(1, aT * 3.5)) * 0.45;
            pin = Math.sin(aT * Math.PI) * 0.75;
          }

          const tensionDir = rimPt.clone().sub(fSpec.mouth).normalize();
          grid.push({
            pos,
            u,
            v: c / radialSegs,
            pin,
            density: dens,
            rim: rimBoost,
            seed: wSeed,
            tension: tensionDir
          });
        }
      }
      sheets.addGrid(grid, radialSegs + 1, ringSegs);

      // Taut radiating anchor guy-lines + overhead trip-wire tangle (Photo 1 detail!)
      for (let c = 0; c < radialSegs; c += 2) {
        const rimPt = rimAnchors[c];
        const theta = (c / radialSegs) * Math.PI * 2;
        const lipPt = fSpec.mouth.clone()
          .addScaledVector(right, Math.cos(theta) * 0.35)
          .addScaledVector(up, Math.sin(theta) * 0.27);
        strands.addCatenary(lipPt, rimPt, 0.04 * sagScale, 6, 0.26, wSeed + c * 0.1);
      }

      // Elevated criss-cross intercept threads hovering above the funnel apron
      const tripCount = Math.round(22 * density);
      for (let ti = 0; ti < tripCount; ti++) {
        const aIdx = Math.floor(rng() * radialSegs);
        const bIdx = (aIdx + 4 + Math.floor(rng() * (radialSegs * 0.45))) % radialSegs;
        const pA = rimAnchors[aIdx].clone().add(new THREE.Vector3(0, 0.12 + rng() * 0.65, 0));
        const pB = rimAnchors[bIdx].clone().add(new THREE.Vector3(0, 0.15 + rng() * 0.75, 0));
        // Anchor ends onto nearby rock/branch if possible
        const hitA = raycastSurface(fSpec.mouth, pA.clone().sub(fSpec.mouth), 3.4);
        const hitB = raycastSurface(fSpec.mouth, pB.clone().sub(fSpec.mouth), 3.4);
        strands.addCatenary(hitA || pA, hitB || pB, 0.06 * sagScale, 6, 0.16, wSeed + ti * 0.37);
      }
    });
  }

  // =========================================================================
  // 2. TANGLED COBWEB NEST & COCOONS (Photo 2: 3D tangled scaffold + ropes + prey pods)
  // =========================================================================
  if (enabledTypes.cobweb) {
    zones.cobwebNest.forEach((cSpec, ci) => {
      const wSeed = 11.4 + ci * 3.1;
      const anchors = [];

      // Cast 38 rays around center to lock onto tree branches, bark, rocks & cave stalactites
      for (let i = 0; i < 38; i++) {
        const phi = Math.acos(1 - 2 * ((i + 0.5) / 38));
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.78,
          Math.sin(phi) * Math.sin(theta)
        ).normalize();
        const hit = raycastSurface(cSpec.center, dir, 5.2);
        if (hit && hit.distanceTo(cSpec.center) > 0.65) {
          anchors.push(hit);
        }
      }

      // Ensure rich canopy fallback anchors if open space
      while (anchors.length < 14) {
        const a = rng() * Math.PI * 2;
        anchors.push(new THREE.Vector3(
          cSpec.center.x + Math.cos(a) * cSpec.radius.x * (0.8 + rng() * 0.5),
          cSpec.center.y + (rng() - 0.35) * cSpec.radius.y * 1.6,
          cSpec.center.z + Math.sin(a) * cSpec.radius.z * (0.8 + rng() * 0.5)
        ));
      }

      // Generate internal 3D cobweb junction nodes (Verlet-sagged toward gravity)
      const nodeCount = Math.round(95 * density);
      const nodes = [];
      for (let i = 0; i < nodeCount; i++) {
        // Cluster slightly tighter near center canopy
        const rPow = Math.pow(rng(), 0.72);
        const th = rng() * Math.PI * 2;
        const ph = (rng() - 0.48) * Math.PI * 0.85;
        const p = new THREE.Vector3(
          cSpec.center.x + Math.cos(th) * Math.cos(ph) * cSpec.radius.x * rPow,
          cSpec.center.y + Math.sin(ph) * cSpec.radius.y * rPow - 0.18 * sagScale * (1 - rPow),
          cSpec.center.z + Math.sin(th) * Math.cos(ph) * cSpec.radius.z * rPow
        );
        nodes.push(p);
      }

      // A. Thick twisted structural anchor ropes spanning wide gaps (Photo 2 prominent ropes!)
      const ropeCount = Math.min(anchors.length, 16);
      for (let i = 0; i < ropeCount; i++) {
        const a = anchors[i];
        const b = anchors[(i + Math.floor(anchors.length * 0.45) + Math.floor(rng() * 3)) % anchors.length];
        if (a.distanceTo(b) < 1.2) continue;
        // Double-twisted bundle for authentic thick cobweb cable look
        strands.addCatenary(a, b, 0.14 * sagScale, 10, 0.78, wSeed + i * 0.4);
        const offset = new THREE.Vector3((rng() - 0.5) * 0.04, (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.04);
        strands.addCatenary(a.clone().add(offset), b.clone().sub(offset), 0.16 * sagScale, 10, 0.52, wSeed + i * 0.4 + 0.17);
      }

      // B. Dense 3D cobweb scaffolding edges between neighboring nodes & anchors
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        // Connect to 2 nearest anchors
        if (i % 2 === 0) {
          const anc = anchors[i % anchors.length];
          strands.addCatenary(p, anc, 0.08 * sagScale, 5, 0.34, wSeed + i * 0.13);
        }
        // Connect to nearby internal nodes to build dense irregular web matrix
        let links = 0;
        for (let j = i + 1; j < nodes.length && links < 4; j++) {
          const d = p.distanceTo(nodes[j]);
          if (d < 1.35) {
            const thick = d < 0.65 ? 0.17 : 0.27;
            strands.addCatenary(p, nodes[j], d * 0.07 * sagScale, 4, thick, wSeed + i * 0.19 + j * 0.07);
            links++;
          }
        }
      }

      // C. Vertical pre-tensioned gumfoot capture lines dropping from canopy toward floor/rock
      const gumfootCount = Math.round(16 * density);
      for (let g = 0; g < gumfootCount; g++) {
        const top = nodes[Math.floor(rng() * nodes.length)];
        const downHit = raycastSurface(top, new THREE.Vector3(0, -1, 0), 4.8);
        if (downHit) {
          strands.addCatenary(top, downHit, 0.01, 4, 0.15, wSeed + g * 0.9);
        }
      }

      // D. Suspended Silk-Wrapped Cocoons & Prey Pods (Photo 2!)
      for (let k = 0; k < cSpec.cocoonCount; k++) {
        const hangNode = nodes[Math.floor(rng() * Math.min(nodes.length, 32))];
        const dropLen = 0.22 + rng() * 0.55;
        const sacCenter = hangNode.clone().add(new THREE.Vector3(0, -dropLen, 0));
        const radii = new THREE.Vector3(
          0.08 + rng() * 0.07,
          0.16 + rng() * 0.14,
          0.08 + rng() * 0.07
        );
        sacs.addSac(sacCenter, radii, 0.05, wSeed + k * 2.3, rng);
        // Suspension tether + wrapping guy threads
        strands.addCatenary(hangNode, sacCenter.clone().add(new THREE.Vector3(0, radii.y * 0.85, 0)), 0.01, 4, 0.44, wSeed + k);
        const sideNode = nodes[(k * 7 + 3) % nodes.length];
        strands.addCatenary(sacCenter, sideNode, 0.05 * sagScale, 5, 0.24, wSeed + k + 0.5);
      }
    });
  }

  // =========================================================================
  // 3. CAVE-CREVICE SCALLOPED DRAPES & GLOWING EGG SACS (Photo 3!)
  // =========================================================================
  if (enabledTypes.drape) {
    zones.cave.drapeAnchors.forEach((dSpec, di) => {
      const wSeed = 23.7 + di * 4.3;
      const spanVec = new THREE.Vector3().subVectors(dSpec.b, dSpec.a);
      const cols = 38;
      const rows = 20;

      // Pick 5 smooth stalactite/wall anchor peaks across the span (no jagged spikes!)
      const peakCount = 4;
      const peaks = [];
      for (let pk = 0; pk <= peakCount; pk++) {
        const u = pk / peakCount;
        const base = new THREE.Vector3().lerpVectors(dSpec.a, dSpec.b, u);
        const rayHit = raycastSurface(base.clone().add(new THREE.Vector3(0, -0.35, 0)), new THREE.Vector3(0, 1, 0), 1.65);
        if (rayHit && rayHit.y - base.y < 1.25) {
          base.y = THREE.MathUtils.lerp(base.y, rayHit.y, 0.75);
        }
        peaks.push(base);
      }

      // Smooth scalloped catenary curve between adjacent anchor peaks
      const topPts = [];
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const segF = u * peakCount;
        const idx0 = Math.min(Math.floor(segF), peakCount - 1);
        const frac = segF - idx0;
        const p = new THREE.Vector3().lerpVectors(peaks[idx0], peaks[idx0 + 1], frac);
        p.y -= Math.sin(frac * Math.PI) * 0.48 * sagScale;
        topPts.push(p);
      }

      const grid = [];
      const perp = new THREE.Vector3(-spanVec.z, 0, spanVec.x).normalize();
      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1); // 0 = top scalloped beam, 1 = hanging lower curtain hem
        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const top = topPts[c];
          const curtainDrop = dSpec.depth * (0.68 + 0.42 * Math.sin(u * Math.PI) + 0.18 * Math.sin(u * Math.PI * 4.0 + di));
          const sagY = Math.sin(u * Math.PI) * dSpec.sag * sagScale * v;
          const swayZ = Math.sin(v * Math.PI) * 0.34 * Math.sin(u * 3.8 + di);
          const pos = top.clone()
            .add(new THREE.Vector3(0, -v * curtainDrop - sagY, 0))
            .addScaledVector(perp, swayZ);

          const dens = THREE.MathUtils.lerp(0.72, 0.22, Math.pow(v, 1.1)) * (0.82 + 0.22 * Math.sin(u * Math.PI * 5));
          grid.push({
            pos,
            u: 0.55 + u * 0.45, // keep throatAO = 1.0 on open cave drapes
            v,
            pin: Math.pow(v, 0.85) * 0.85,
            density: dens,
            rim: (1 - Math.min(1, v * 5.5)) * 0.30,
            seed: wSeed,
            tension: new THREE.Vector3(0, 1, 0)
          });
        }
      }
      sheets.addGrid(grid, cols, rows);

      // Thick upper scalloped cable + trailing wispy vertical anchor strands
      strands.addPolyline(topPts, 0.46, wSeed, 0);
      for (let c = 0; c < cols; c += 5) {
        const hemPt = grid[(rows - 1) * cols + c].pos;
        const wallHit = raycastSurface(hemPt, new THREE.Vector3((rng() - 0.5) * 0.8, -0.7, (rng() - 0.5) * 0.8), 4.2);
        if (wallHit) {
          strands.addCatenary(hemPt, wallHit, 0.10 * sagScale, 6, 0.22, wSeed + c * 0.2);
        }
      }
    });

    // Glowing papery egg-sac clusters hanging in the cave light shaft (Photo 3!)
    zones.cave.eggSacPositions.forEach((ePos, ei) => {
      const wSeed = 41.2 + ei * 1.7;
      const ceilingHit = raycastSurface(ePos, new THREE.Vector3(0, 1, 0), 4.5);
      const top = ceilingHit || ePos.clone().add(new THREE.Vector3(0, 1.4, 0));
      const sacRadii = new THREE.Vector3(0.11, 0.16, 0.11);
      sacs.addSac(ePos, sacRadii, 1.0, wSeed, rng);
      strands.addCatenary(top, ePos.clone().add(new THREE.Vector3(0, 0.12, 0)), 0.02, 5, 0.32, wSeed);
      const pair = ePos.clone().add(new THREE.Vector3(0.16, -0.18, 0.09));
      sacs.addSac(pair, new THREE.Vector3(0.08, 0.12, 0.08), 1.0, wSeed + 0.6, rng);
      strands.addCatenary(ePos, pair, 0.01, 4, 0.22, wSeed + 0.6);
    });
  }

  // =========================================================================
  // 4. MYGALOMORPH SHEET-AND-PORTAL MEMBRANE (Photo 4: opalescent sheet + rolled-rim portals)
  // =========================================================================
  if (enabledTypes.portal) {
    zones.portalSheet.forEach((pSpec, pi) => {
      const wSeed = 61.5 + pi * 5.2;
      const { fwd: nrm, right, up } = makeBasis(pSpec.normal);

      // Smooth polar-radial mesh from center out to scalloped raycasted rock perimeter
      const radialSegs = 64;
      const ringSegs = 32;
      const perimHits = [];
      for (let c = 0; c <= radialSegs; c++) {
        const ang = (c / radialSegs) * Math.PI * 2;
        const scallop = 0.84 + 0.16 * Math.pow(Math.abs(Math.cos(ang * 4.5 + pi)), 0.75);
        const edgePt = pSpec.center.clone()
          .addScaledVector(right, Math.cos(ang) * pSpec.size.x * 0.52 * scallop)
          .addScaledVector(up, Math.sin(ang) * pSpec.size.y * 0.52 * scallop);
        const hit = raycastSurface(edgePt.clone().addScaledVector(nrm, 0.65), nrm.clone().negate(), 2.2);
        perimHits.push(hit || edgePt.clone().addScaledVector(nrm, -0.35));
      }

      const grid = [];
      for (let r = 0; r < ringSegs; r++) {
        const rad = r / (ringSegs - 1); // 0 = center .. 1 = scalloped rock anchor edge
        for (let c = 0; c <= radialSegs; c++) {
          const ang = (c / radialSegs) * Math.PI * 2;
          const uNorm = Math.cos(ang) * rad;
          const vNorm = Math.sin(ang) * rad;

          const centerElevated = pSpec.center.clone().addScaledVector(nrm, 0.44);
          const pos = new THREE.Vector3().lerpVectors(centerElevated, perimHits[c], Math.pow(rad, 0.92));
          // Slight tent ridge tension + concave outer sag
          pos.addScaledVector(nrm, -Math.sin(rad * Math.PI) * 0.08 * sagScale);

          let rimBoost = 0;
          let throatU = 0.65;
          let tensionVec = perimHits[c].clone().sub(pSpec.center).normalize();

          for (const port of pSpec.portals) {
            const du = (uNorm - port.u) / port.rx;
            const dv = (vNorm - port.v) / port.ry;
            const dEllipse = Math.hypot(du, dv);

            if (dEllipse < 1.0) {
              // Deep velvety silk-lined burrow sleeve sloping down into rock
              const sleeveT = Math.pow(1.0 - dEllipse, 0.85);
              pos.addScaledVector(nrm, -sleeveT * port.depth);
              throatU = Math.min(throatU, (1.0 - sleeveT) * 0.35);
              rimBoost = Math.max(rimBoost, 0.92 * (1.0 - sleeveT * 0.72));
              tensionVec = new THREE.Vector3().addScaledVector(right, du).addScaledVector(up, dv).normalize();
            } else if (dEllipse < 1.55) {
              // Thick creamy rolled-rim silk collar bordering the portal (Photo 4!)
              const collarT = 1.0 - (dEllipse - 1.0) / 0.55;
              const swell = Math.sin(collarT * Math.PI) * 0.12;
              pos.addScaledVector(nrm, swell);
              rimBoost = Math.max(rimBoost, Math.pow(collarT, 0.6));
              tensionVec = new THREE.Vector3().addScaledVector(right, -dv).addScaledVector(up, du).normalize();
            }
          }

          grid.push({
            pos,
            u: throatU,
            v: rad,
            pin: Math.max(0, 1.0 - rad) * 0.35,
            density: (0.82 - rad * 0.25) + rimBoost * 0.45,
            rim: rimBoost,
            seed: wSeed,
            tension: tensionVec
          });
        }
      }
      sheets.addGrid(grid, radialSegs + 1, ringSegs);

      // Pyramidal tent guy-lines & perimeter anchor strands pulling sheet taut onto rock ledges
      for (let c = 0; c < radialSegs; c += 3) {
        const ang = (c / radialSegs) * Math.PI * 2;
        const innerPt = pSpec.center.clone()
          .addScaledVector(right, Math.cos(ang) * pSpec.size.x * 0.28)
          .addScaledVector(up, Math.sin(ang) * pSpec.size.y * 0.28)
          .addScaledVector(nrm, 0.28);
        strands.addCatenary(innerPt, perimHits[c], 0.025 * sagScale, 6, 0.34, wSeed + c * 0.3);

        if (c % 6 === 0) {
          const ridgeApex = pSpec.center.clone().addScaledVector(nrm, 0.65);
          strands.addCatenary(ridgeApex, perimHits[c], 0.03 * sagScale, 7, 0.24, wSeed + c * 0.7);
        }
      }
    });
  }

  // =========================================================================
  // 5. CLASSIC ORB & BRIDGE WEBS (Cave Mouth & Tree Branch Forks)
  // =========================================================================
  if (enabledTypes.orb) {
    zones.orbWebs.forEach((oSpec, oi) => {
      const wSeed = 82.1 + oi * 4.4;
      const { fwd: nrm, right, up } = makeBasis(oSpec.normal);
      const radialCount = 24;
      const frameAnchors = [];

      // Raycast 7 structural outer frame anchors
      const frameCount = 7;
      for (let i = 0; i < frameCount; i++) {
        const a = (i / frameCount) * Math.PI * 2 + 0.25;
        const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
        const hit = raycastSurface(oSpec.center, dir, oSpec.radius * 1.9);
        frameAnchors.push(hit || oSpec.center.clone().addScaledVector(dir, oSpec.radius * 1.35));
      }

      // Outer structural bridge & frame polygon
      for (let i = 0; i < frameCount; i++) {
        const a = frameAnchors[i];
        const b = frameAnchors[(i + 1) % frameCount];
        strands.addCatenary(a, b, 0.06 * sagScale, 7, 0.36, wSeed + i * 0.2);
      }

      // Hub center slightly shifted down under gravity
      const hub = oSpec.center.clone().addScaledVector(up, -0.08 * sagScale);
      const spokeEnds = [];
      for (let r = 0; r < radialCount; r++) {
        const a = (r / radialCount) * Math.PI * 2;
        const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
        // Intersect ray with frame polygon or radius
        const endPt = oSpec.center.clone().addScaledVector(dir, oSpec.radius * (0.92 + 0.14 * Math.sin(a * 3)));
        spokeEnds.push(endPt);
        strands.addCatenary(hub, endPt, 0.015 * sagScale, 6, 0.22, wSeed + r * 0.1);
        if (r % 3 === 0) {
          // Tie spoke end to nearest frame anchor
          const fa = frameAnchors[Math.floor((r / radialCount) * frameCount) % frameCount];
          strands.addCatenary(endPt, fa, 0.02 * sagScale, 4, 0.24, wSeed + r * 0.15);
        }
      }

      // Logarithmic-spaced sticky capture spiral with authentic per-bay catenary micro-sag
      const spiralTurns = Math.round(14 * density);
      const totalSteps = spiralTurns * radialCount;
      for (let s = radialCount * 2; s < totalSteps; s++) {
        const rIdx0 = s % radialCount;
        const rIdx1 = (s + 1) % radialCount;
        const t0 = s / totalSteps;
        const t1 = (s + 1) / totalSteps;
        const p0 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx0], 0.14 + t0 * 0.82);
        const p1 = new THREE.Vector3().lerpVectors(hub, spokeEnds[rIdx1], 0.14 + t1 * 0.82);
        const baySag = p0.distanceTo(p1) * 0.12 * sagScale;
        strands.addCatenary(p0, p1, baySag, 3, 0.14, wSeed + s * 0.01);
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
