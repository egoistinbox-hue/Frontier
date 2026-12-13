import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix, iy, iz) {
  let n = ix * 374761393 + iy * 668265263 + iz * 2147483647;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function noise3D(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}

export function fbm3D(x, y, z, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise3D(x * freq, y * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

class GeometryCollector {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.aos = [];
    this.indices = [];
  }

  addGeometry(geo, colorFn, aoFn) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    const pos = nonIdx.attributes.position;
    const norm = nonIdx.attributes.normal;
    const baseVertex = this.positions.length / 3;

    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      if (norm) n.fromBufferAttribute(norm, i).normalize();
      else n.set(0, 1, 0);

      this.positions.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      colorFn(p, n, c);
      this.colors.push(c.r, c.g, c.b);
      this.aos.push(aoFn ? aoFn(p, n) : 1.0);
    }

    for (let i = 0; i < pos.count; i += 3) {
      this.indices.push(baseVertex + i, baseVertex + i + 1, baseVertex + i + 2);
    }
    if (nonIdx !== geo) nonIdx.dispose();
  }

  build() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geom.setAttribute('aAO', new THREE.Float32BufferAttribute(this.aos, 1));
    geom.setIndex(this.indices);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
  }
}

function makeDisplacedBoulder(rx, ry, rz, center, seed, segs = 24) {
  const geo = new THREE.SphereGeometry(1, segs, Math.round(segs * 0.75));
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const sOff = seed * 19.7;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = fbm3D(v.x * 1.6 + sOff, v.y * 1.6 + sOff, v.z * 1.6, 4);
    const n2 = noise3D(v.x * 4.5 + sOff, v.y * 4.5, v.z * 4.5);
    // Faceted rock planes + angular stratification
    const strata = Math.sin(v.y * 5.5 + n1 * 3.0) * 0.06;
    const disp = 0.72 + n1 * 0.44 + (n2 - 0.5) * 0.14 + strata;
    v.set(
      v.x * rx * disp + center.x,
      v.y * ry * disp + center.y,
      v.z * rz * disp + center.z
    );
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function addTaperedBranch(collector, points, radii, radialSegs, seed, colorFn, aoFn) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(12, points.length * 6);
  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const indices = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    // Interpolate radius
    const rf = t * (radii.length - 1);
    const idx0 = Math.min(Math.floor(rf), radii.length - 2);
    const frac = rf - idx0;
    const baseR = radii[idx0] * (1 - frac) + radii[idx0 + 1] * frac;

    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const barkRib = 1.0 + 0.14 * Math.sin(ang * 5.0 + t * 14.0 + seed)
                          + 0.12 * (noise3D(pt.x * 2.1 + cosA, pt.y * 2.1, pt.z * 2.1 + sinA) - 0.5);
      const r = baseR * barkRib;
      v.copy(pt).addScaledVector(N, cosA * r).addScaledVector(B, sinA * r);
      positions.push(v.x, v.y, v.z);
    }
  }

  const ring = radialSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ring + j;
      const b = a + ring;
      const c = a + ring + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  collector.addGeometry(geo, colorFn, aoFn);
  geo.dispose();
}

/**
 * Generates the complete procedural spider territory environment:
 *  - Forest/cavern undulating ground floor + moss + dry grass tufts
 *  - Vaulted Cave Chamber with jagged side walls, boulders, stalactites & skylight shaft
 *  - Rock Crevice Outcrop (granite slabs, stacked crevices, mossy pockets)
 *  - Gnarled Deadwood Trees with twisting buttress roots & forked canopies
 */
export function buildSpiderTerritorySubstrate(seed = 1337, material) {
  const rng = mulberry32(seed);
  const collector = new GeometryCollector();
  const group = new THREE.Group();
  group.name = 'SpiderTerritorySubstrate';

  const caveCenter = new THREE.Vector3(-3.5, 0, -6.5);

  const terrainHeight = (x, z) => {
    const base = (fbm3D(x * 0.085 + seed * 0.1, 0.5, z * 0.085, 3) - 0.5) * 1.4;
    const fine = (noise3D(x * 0.35, 1.2, z * 0.35) - 0.5) * 0.25;
    // Slight sunken cave basin
    const dCave = Math.hypot(x - caveCenter.x, z - caveCenter.z);
    const basin = Math.max(0, 1 - dCave / 10.5) * -0.85;
    // Raised rock shelf at front-right
    const dRock = Math.hypot(x - 5.5, z - 6.0);
    const shelf = Math.max(0, 1 - dRock / 7.5) * 0.75;
    return base + fine + basin + shelf;
  };

  // 1. Undulating Forest/Cave Floor
  {
    const floorGeo = new THREE.PlaneGeometry(52, 52, 88, 88);
    floorGeo.rotateX(-Math.PI / 2);
    const pos = floorGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
    }
    floorGeo.computeVertexNormals();

    collector.addGeometry(
      floorGeo,
      (p, n, out) => {
        const dCave = Math.hypot(p.x - caveCenter.x, p.z - caveCenter.z);
        const insideCave = Math.max(0, 1 - dCave / 10.0);
        const mossNoise = fbm3D(p.x * 0.45, p.y * 0.45, p.z * 0.45, 3);
        const soil = new THREE.Color('#2c241c');
        const moss = new THREE.Color('#344225');
        const caveFloor = new THREE.Color('#25272b');
        out.copy(soil).lerp(moss, THREE.MathUtils.smoothstep(mossNoise, 0.42, 0.72) * (1 - insideCave * 0.75));
        out.lerp(caveFloor, insideCave * 0.8);
      },
      (p) => {
        const dCave = Math.hypot(p.x - caveCenter.x, p.z - caveCenter.z);
        return THREE.MathUtils.clamp(0.45 + 0.55 * (1 - Math.max(0, 1 - dCave / 10.0)), 0.25, 1.0);
      }
    );
    floorGeo.dispose();
  }

  // 2. Vaulted Cave Shell (Curved open-front cavern dome with skylight notch for Photo 3 shafts)
  {
    const caveShell = new THREE.SphereGeometry(10.8, 42, 28, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.58);
    const pos = caveShell.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // Invert inward shell faces via flipping scale X and orienting open mouth toward +Z/+X
      v.y *= 0.82;
      v.z *= 1.15;
      const rough = fbm3D(v.x * 0.36 + seed * 0.03, v.y * 0.36, v.z * 0.36, 4);
      const strata = Math.sin(v.y * 2.6 + rough * 3.0) * 0.38;
      const inward = 0.84 + rough * 0.34 + strata * 0.08;
      // Leave a natural jagged skylight fissure at top-left for cave light shaft
      const skyDist = Math.hypot(v.x + 1.8, v.z + 2.0);
      if (v.y > 6.2 && skyDist < 2.2) {
        v.y += (2.2 - skyDist) * 1.4;
      }
      v.multiplyScalar(inward);
      v.add(new THREE.Vector3(caveCenter.x, -0.5, caveCenter.z));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    // Reverse triangle winding so interior cave walls face camera
    const idx = caveShell.index;
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
    caveShell.computeVertexNormals();

    collector.addGeometry(
      caveShell,
      (p, n, out) => {
        const mossHint = fbm3D(p.x * 0.4, p.y * 0.4, p.z * 0.4, 3);
        const limestone = new THREE.Color('#3c3e42');
        const darkSlate = new THREE.Color('#212328');
        const dampMineral = new THREE.Color('#4d463a');
        out.copy(darkSlate).lerp(limestone, THREE.MathUtils.clamp(mossHint * 1.2, 0, 1));
        if (n.y > 0.35) out.lerp(dampMineral, 0.35);
      },
      (p) => THREE.MathUtils.clamp(0.28 + (p.y / 9.0) * 0.48, 0.22, 0.85)
    );
    caveShell.dispose();

    // Hanging cave stalactites & ceiling ribs (smooth tapered limestone formations)
    const stalactiteSpots = [
      [-6.8, 6.9, -7.2, 0.48, 2.5],
      [-4.2, 7.3, -9.4, 0.42, 2.8],
      [-1.0, 7.0, -8.8, 0.52, 2.5],
      [-8.5, 5.7, -4.6, 0.46, 2.2],
      [1.8, 6.2, -6.2, 0.44, 2.3],
      [-2.5, 6.8, -4.5, 0.38, 1.9],
      [-5.6, 6.2, -3.2, 0.36, 1.8]
    ];
    for (let i = 0; i < stalactiteSpots.length; i++) {
      const [sx, sy, sz, sr, sh] = stalactiteSpots[i];
      addTaperedBranch(
        collector,
        [
          new THREE.Vector3(sx, sy + 0.5, sz),
          new THREE.Vector3(sx + 0.08, sy - sh * 0.32, sz - 0.06),
          new THREE.Vector3(sx - 0.05, sy - sh * 0.68, sz + 0.05),
          new THREE.Vector3(sx, sy - sh, sz)
        ],
        [sr, sr * 0.68, sr * 0.34, 0.04],
        10,
        seed + i * 31,
        (p, n, out) => out.set('#37393d').lerp(new THREE.Color('#4d4940'), noise3D(p.x, p.y, p.z) * 0.55),
        () => 0.44
      );
    }
  }

  // 3. Cave Floor Boulders + Rock Crevice Outcrop (Anchors for Photo 1, 3, 4)
  const rockDefs = [
    // Inside/mouth of cave (Photo 3 Cave Drape anchor ridges)
    { pos: [-7.2, 0.6, -5.8], r: [2.2, 1.7, 2.0], damp: true },
    { pos: [-3.8, 0.4, -10.2], r: [2.6, 2.1, 2.2], damp: true },
    { pos: [0.6, 0.5, -7.8], r: [2.1, 1.8, 1.9], damp: true },
    { pos: [-8.8, 1.1, -2.1], r: [2.4, 2.3, 2.2], damp: true },
    { pos: [2.4, 0.4, -3.4], r: [1.9, 1.4, 1.8], damp: true },
    { pos: [-5.1, 0.2, -3.5], r: [1.5, 1.1, 1.4], damp: true },

    // Rock Crevice Outcrop cluster (Photo 1 Funnel Retreat & Photo 4 Portal Sheet Membrane)
    { pos: [2.2, 0.6, 5.2], r: [2.5, 1.5, 2.0], damp: false },
    { pos: [5.4, 1.1, 4.6], r: [2.3, 1.9, 2.1], damp: false },
    { pos: [4.2, 0.5, 7.6], r: [2.2, 1.4, 1.9], damp: false },
    { pos: [7.6, 0.8, 6.8], r: [2.0, 1.6, 2.2], damp: false },
    { pos: [-2.6, 0.5, 6.2], r: [2.2, 1.5, 1.9], damp: false },
    { pos: [-5.4, 0.9, 4.8], r: [2.4, 1.8, 2.1], damp: false },
    // Tall craggy rock spire behind Portal Sheet (real physical anchor for Photo 4 upper canopy!)
    { pos: [-4.6, 2.3, 5.1], r: [1.7, 2.7, 1.5], damp: false },
    { pos: [-1.4, 1.2, 5.4], r: [1.8, 1.8, 1.6], damp: false },
    { pos: [-3.9, 0.4, 8.6], r: [2.1, 1.3, 1.9], damp: false },
    { pos: [0.2, 0.3, 9.2], r: [1.6, 1.0, 1.5], damp: false },
    // Cave-mouth right rock pillar (anchors Cave Drapes & Orb Webs!)
    { pos: [2.9, 1.8, -3.2], r: [1.6, 3.4, 1.7], damp: true }
  ];

  rockDefs.forEach((rk, idx) => {
    const center = new THREE.Vector3(
      rk.pos[0],
      terrainHeight(rk.pos[0], rk.pos[2]) + rk.pos[1] * 0.55,
      rk.pos[2]
    );
    const geo = makeDisplacedBoulder(rk.r[0], rk.r[1], rk.r[2], center, seed + idx * 17, 24);
    collector.addGeometry(
      geo,
      (p, n, out) => {
        const granite = new THREE.Color(rk.damp ? '#3b3e42' : '#55524b');
        const dark = new THREE.Color('#252422');
        const lichen = new THREE.Color('#4d5836');
        const nVal = fbm3D(p.x * 0.9, p.y * 0.9, p.z * 0.9, 3);
        out.copy(dark).lerp(granite, THREE.MathUtils.clamp(0.3 + nVal * 0.85, 0, 1));
        if (!rk.damp && n.y > 0.48) {
          out.lerp(lichen, THREE.MathUtils.smoothstep(nVal, 0.45, 0.78) * 0.55);
        }
      },
      (p, n) => THREE.MathUtils.clamp(0.38 + (n.y * 0.3 + 0.3), 0.25, 1.0)
    );
    geo.dispose();
  });

  // 4. Gnarled Deadwood Spider Trees & Buttress Roots (Photo 1 root pocket, Photo 2 Canopy Cocoon, Orb Webs)
  const buildTree = (baseX, baseZ, scale, rotY, tSeed) => {
    const baseY = terrainHeight(baseX, baseZ) - 0.35;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const xf = (lx, ly, lz) => new THREE.Vector3(
      baseX + (lx * cosR - lz * sinR) * scale,
      baseY + ly * scale,
      baseZ + (lx * sinR + lz * cosR) * scale
    );

    const barkColor = (p, n, out) => {
      const grain = fbm3D(p.x * 1.4, p.y * 0.65, p.z * 1.4, 3);
      const darkBark = new THREE.Color('#282019');
      const weathered = new THREE.Color('#5b4c3d');
      const moss = new THREE.Color('#3b4a28');
      out.copy(darkBark).lerp(weathered, grain);
      if (p.y < 1.8 && n.y > 0.3) out.lerp(moss, 0.38);
    };
    const barkAO = (p, n) => THREE.MathUtils.clamp(0.45 + n.y * 0.25 + p.y * 0.04, 0.3, 0.98);

    // Main gnarled trunk
    addTaperedBranch(
      collector,
      [xf(0, 0, 0), xf(0.2, 1.4, 0.1), xf(-0.25, 3.0, -0.15), xf(0.15, 4.6, 0.2), xf(-0.2, 6.2, -0.1)],
      [0.95 * scale, 0.72 * scale, 0.56 * scale, 0.40 * scale, 0.22 * scale],
      11,
      tSeed,
      barkColor,
      barkAO
    );

    // 4 Spreading Gnarled Canopy Branches (for Photo 2 Cobwebs & Orb Webs)
    const branchSpecs = [
      [[0.05, 3.4, 0.05], [-1.3, 4.2, 0.9], [-2.8, 4.5, 1.6], [-4.0, 4.1, 2.2]],
      [[0.0, 3.8, 0.0], [1.4, 4.6, -0.7], [2.7, 5.2, -1.5], [3.6, 5.6, -2.0]],
      [[-0.1, 2.8, -0.1], [-1.5, 3.1, -1.2], [-2.9, 3.5, -2.2], [-3.8, 3.2, -2.7]],
      [[0.15, 4.3, 0.15], [0.9, 5.4, 1.3], [1.6, 6.2, 2.3], [2.1, 6.7, 2.8]]
    ];
    branchSpecs.forEach((pts, bi) => {
      addTaperedBranch(
        collector,
        pts.map((pt) => xf(pt[0], pt[1], pt[2])),
        [0.34 * scale, 0.24 * scale, 0.15 * scale, 0.06 * scale],
        8,
        tSeed + bi * 13,
        barkColor,
        barkAO
      );
    });

    // 5 Twisted Buttress Roots gripping ground & rocks (great for Photo 1 Funnel & Photo 4 Portal sheets!)
    for (let ri = 0; ri < 5; ri++) {
      const a = (ri / 5) * Math.PI * 2 + 0.3;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      addTaperedBranch(
        collector,
        [
          xf(dx * 0.45, 1.15, dz * 0.45),
          xf(dx * 1.2, 0.55, dz * 1.2),
          xf(dx * 2.1, 0.15, dz * 2.1),
          xf(dx * 2.9, -0.15, dz * 2.9)
        ],
        [0.42 * scale, 0.28 * scale, 0.16 * scale, 0.06 * scale],
        7,
        tSeed + ri * 29,
        barkColor,
        barkAO
      );
    }
  };

  // Hero Gnarled Spider Tree on right-midground (branches arch toward cave & rocks)
  buildTree(9.2, -0.8, 1.05, 0.55, seed + 101);
  // Secondary Twisted Deadwood Root-Stump / Snag near cave mouth & rock outcrop
  buildTree(-10.8, 2.8, 0.88, -0.85, seed + 209);

  // 5. Forest Grass Clusters (curving gently along outer funnel & rock borders, never poking through funnel throat!)
  {
    const grassCount = 175;
    const bladeGeo = new THREE.ConeGeometry(0.026, 0.68, 4, 3);
    bladeGeo.translate(0, 0.34, 0);
    // Gentle natural bend along blade tip
    const bPos = bladeGeo.attributes.position;
    for (let k = 0; k < bPos.count; k++) {
      const y = bPos.getY(k);
      bPos.setX(k, bPos.getX(k) + y * y * 0.38);
    }
    bladeGeo.computeVertexNormals();
    const tmp = new THREE.Object3D();
    for (let i = 0; i < grassCount; i++) {
      const nearFunnel = i < 42;
      let gx, gz;
      if (nearFunnel) {
        // Place around left/outer rim of funnel apron (like Ref 1!)
        const ang = 1.6 + rng() * 3.1;
        const dist = 1.25 + rng() * 1.15;
        gx = 3.55 + Math.cos(ang) * dist;
        gz = 5.95 + Math.sin(ang) * dist;
      } else {
        gx = -8.5 + rng() * 19.0;
        gz = 1.5 + rng() * 10.5;
        if (Math.hypot(gx - 3.55, gz - 5.95) < 1.25) continue;
      }
      const gy = terrainHeight(gx, gz) + (nearFunnel ? 0.35 : -0.04);
      tmp.position.set(gx, gy, gz);
      tmp.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
      const s = (nearFunnel ? 0.80 : 0.65) + rng() * 0.75;
      tmp.scale.set(s, s * (0.85 + rng() * 0.55), s);
      tmp.updateMatrix();
      const gClone = bladeGeo.clone();
      gClone.applyMatrix4(tmp.matrix);
      collector.addGeometry(
        gClone,
        (p, n, out) => out.set('#4c5f2b').lerp(new THREE.Color('#8a8c46'), THREE.MathUtils.clamp((p.y - gy) * 1.3, 0, 1)),
        () => 0.74
      );
      gClone.dispose();
    }
    bladeGeo.dispose();
  }

  // 6. Dark Burrow Shadow Pockets inside Funnel Tunnel Throats
  {
    const burrowSpots = [
      { p: new THREE.Vector3(3.82, terrainHeight(3.55, 5.9) + 0.92, 5.15), r: [0.42, 0.34, 0.52] },
      { p: new THREE.Vector3(-4.65, terrainHeight(-4.35, 5.4) + 0.90, 4.75), r: [0.36, 0.30, 0.46] }
    ];
    burrowSpots.forEach((b, bi) => {
      const geo = makeDisplacedBoulder(b.r[0], b.r[1], b.r[2], b.p, seed + 700 + bi, 14);
      collector.addGeometry(
        geo,
        (p, n, out) => out.set('#0a0908'),
        () => 0.03
      );
      geo.dispose();
    });
  }

  const mergedGeo = collector.build();
  const substrateMesh = new THREE.Mesh(mergedGeo, material);
  substrateMesh.name = 'TerritoryTerrainAndCave';
  group.add(substrateMesh);

  // Define physical territory anchor zones for procedural web generation
  const zones = {
    cave: {
      shaftOrigin: new THREE.Vector3(-4.6, 8.6, -7.8),
      shaftTarget: new THREE.Vector3(-2.6, 0.5, -5.2),
      // Sweeping diagonal catenary cave arch bridges (Ref 3 composition!)
      drapeAnchors: [
        { a: new THREE.Vector3(-7.6, 6.2, -6.4), b: new THREE.Vector3(1.2, 2.5, -7.8), depth: 1.75, sag: 1.45, arches: 3 },
        { a: new THREE.Vector3(-8.4, 4.9, -4.4), b: new THREE.Vector3(-1.8, 1.9, -6.2), depth: 1.45, sag: 1.25, arches: 3 },
        { a: new THREE.Vector3(-5.8, 6.5, -8.8), b: new THREE.Vector3(2.2, 4.1, -5.6), depth: 1.65, sag: 1.35, arches: 3 },
        { a: new THREE.Vector3(-7.2, 3.2, -5.8), b: new THREE.Vector3(-1.2, 1.2, -9.2), depth: 1.25, sag: 1.05, arches: 2 }
      ],
      eggSacPositions: [
        new THREE.Vector3(-5.6, 3.3, -6.8),
        new THREE.Vector3(-5.25, 3.05, -6.65),
        new THREE.Vector3(-5.9, 2.95, -6.55),
        new THREE.Vector3(-5.4, 2.75, -6.45),
        new THREE.Vector3(-4.95, 2.85, -6.7),
        new THREE.Vector3(-1.6, 3.9, -7.4),
        new THREE.Vector3(-1.25, 3.65, -7.2)
      ]
    },
    funnel: [
      {
        // Primary Rock-Crevice Funnel Retreat (Ref 1 hero!)
        mouth: new THREE.Vector3(3.55, terrainHeight(3.55, 5.9) + 1.05, 5.95),
        dir: new THREE.Vector3(-0.32, 0.12, 0.94).normalize(),
        throatDepth: 1.55,
        apronRadius: 2.55
      },
      {
        // Secondary Funnel tucked between cave rock & moss
        mouth: new THREE.Vector3(-4.35, terrainHeight(-4.35, 5.4) + 1.02, 5.45),
        dir: new THREE.Vector3(0.42, 0.12, 0.90).normalize(),
        throatDepth: 1.25,
        apronRadius: 2.05
      },
      {
        // Third Funnel in Tree Buttress Root Hollow
        mouth: new THREE.Vector3(8.55, terrainHeight(8.55, 0.65) + 0.85, 0.65),
        dir: new THREE.Vector3(-0.78, 0.10, 0.62).normalize(),
        throatDepth: 1.15,
        apronRadius: 1.95
      }
    ],
    cobwebNest: [
      {
        // Hero Tangled Cobweb Canopy & Silk-Wrapped Cocoons under main tree fork (Ref 2!)
        center: new THREE.Vector3(7.1, 3.65, 0.35),
        radius: new THREE.Vector3(2.4, 1.65, 2.2),
        cocoonCount: 8
      },
      {
        // Cave Mouth Hanging Cobweb Tangle & Prey Pods
        center: new THREE.Vector3(-6.0, 4.15, -3.5),
        radius: new THREE.Vector3(2.2, 1.55, 1.9),
        cocoonCount: 6
      },
      {
        // Secondary Tree Snag Tangle
        center: new THREE.Vector3(-9.7, 3.15, 2.3),
        radius: new THREE.Vector3(1.9, 1.4, 1.7),
        cocoonCount: 5
      }
    ],
    portalSheet: [
      {
        // Hero Sweeping Mygalomorph Sheet-and-Portal Canopy draped between Rock Spire & Boulders (Ref 4!)
        center: new THREE.Vector3(-3.35, terrainHeight(-3.35, 6.75) + 1.48, 6.75),
        normal: new THREE.Vector3(0.20, 0.72, 0.66).normalize(),
        peakOffset: new THREE.Vector3(-1.25, 1.45, -1.55),
        size: new THREE.Vector2(3.75, 3.05),
        portals: [
          { u: -0.36, v: 0.18, rx: 0.17, ry: 0.12, depth: 0.95 },
          { u: 0.34, v: 0.06, rx: 0.16, ry: 0.11, depth: 0.85 },
          { u: -0.06, v: -0.32, rx: 0.14, ry: 0.10, depth: 0.72 },
          { u: 0.14, v: 0.42, rx: 0.12, ry: 0.09, depth: 0.65 }
        ]
      },
      {
        // Secondary Sheet-and-Portal over Tree Buttress Roots & Rock
        center: new THREE.Vector3(7.65, terrainHeight(7.65, 1.55) + 0.98, 1.55),
        normal: new THREE.Vector3(-0.35, 0.76, 0.54).normalize(),
        peakOffset: new THREE.Vector3(0.95, 1.25, -1.05),
        size: new THREE.Vector2(2.85, 2.35),
        portals: [
          { u: -0.10, v: 0.06, rx: 0.20, ry: 0.15, depth: 0.85 },
          { u: 0.24, v: -0.18, rx: 0.14, ry: 0.11, depth: 0.70 }
        ]
      }
    ],
    orbWebs: [
      {
        center: new THREE.Vector3(0.15, 2.75, -4.65),
        normal: new THREE.Vector3(0.28, 0.08, 0.95).normalize(),
        radius: 1.95
      },
      {
        center: new THREE.Vector3(6.65, 2.35, 2.45),
        normal: new THREE.Vector3(-0.42, 0.12, 0.90).normalize(),
        radius: 1.65
      }
    ],
    // Territory-wide interconnecting silk bridges, gussets & canopy curtains linking cave <-> rocks <-> trees
    bridges: [
      { a: new THREE.Vector3(-8.4, 3.8, 1.8), b: new THREE.Vector3(-5.8, 3.2, -2.8), sag: 0.65, width: 1.1 },
      { a: new THREE.Vector3(-5.5, 2.5, 4.6), b: new THREE.Vector3(-3.8, 2.4, 6.2), sag: 0.45, width: 0.9 },
      { a: new THREE.Vector3(-1.4, 2.6, 5.4), b: new THREE.Vector3(2.8, 2.0, 5.6), sag: 0.55, width: 1.0 },
      { a: new THREE.Vector3(4.8, 2.4, 4.8), b: new THREE.Vector3(7.4, 2.8, 1.4), sag: 0.50, width: 1.1 },
      { a: new THREE.Vector3(5.6, 4.5, -0.8), b: new THREE.Vector3(1.8, 4.8, -5.2), sag: 0.85, width: 1.3 },
      { a: new THREE.Vector3(-6.2, 4.6, -4.4), b: new THREE.Vector3(0.4, 3.9, -3.2), sag: 0.70, width: 1.0 }
    ]
  };

  return { group, substrateMesh, zones, terrainHeight };
}
