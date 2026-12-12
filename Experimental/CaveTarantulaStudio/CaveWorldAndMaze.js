// CaveWorldAndMaze.js — Enclosed Crystal Cavern Tunnel + Procedurally Generated Messy Cobweb Maze & Tripwires

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const CAVE_CONFIG = {
  length: 230,       // z ∈ [-115, +115]
  radiusX: 21.5,     // Cavern tunnel half-width
  ceilingY: 18.5,    // Cavern vault height
  roadHalfW: 16.5,   // Drivable rocky floor width
};

// Seeded PRNG so the procedural messy cobweb maze can be regenerated cleanly on demand!
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Compute the cavern tunnel centerline X offset (gentle organic winding curve!)
export function sampleCaveCenterX(z) {
  return Math.sin(z * 0.024) * 9.5 + Math.cos(z * 0.051) * 3.2;
}

// Compute the rocky cave floor slight undulation height at (x, z)
export function sampleCaveFloorY(x, z) {
  const cx = sampleCaveCenterX(z);
  const dx = Math.abs(x - cx);
  const edgeRise = THREE.MathUtils.smoothstep(dx, 13.5, 20.5) * 2.2;
  return Math.sin(z * 0.09) * 0.18 + Math.cos(x * 0.18 + z * 0.06) * 0.14 + edgeRise;
}

export class CaveWorldAndCobwebMaze {
  constructor(scene, seed = 4207) {
    this.scene = scene;
    this.seed = seed;
    this.time = 0;

    this.mazeGroup = new THREE.Group();
    this.scene.add(this.mazeGroup);

    this.webWalls = [];     // Thick messy cobweb barriers creating a winding maze!
    this.webCurtains = [];  // Tearable gossamer silk sheets spanning passages!
    this.tripwires = [];    // Vibration trip-lines that alert the Giant Tarantula!

    this._buildLightingAndAtmosphere();
    this._buildCavernShellAndCrystals();
    this._buildVFXPool();
    this.rebuildCobwebMaze(seed);
  }

  _buildLightingAndAtmosphere() {
    this.scene.background = new THREE.Color(0x0b0d14);
    this.scene.fog = new THREE.FogExp2(0x0c0f18, 0.0115);

    const hemi = new THREE.HemisphereLight(0x4d6896, 0x1b1512, 0.72);
    this.scene.add(hemi);

    // Subtle cool underground cavern bounce light so the Tarantula's fur & messy cobwebs read clearly!
    const fill = new THREE.DirectionalLight(0x7ca2d6, 0.85);
    fill.position.set(18, 32, 24);
    this.scene.add(fill);

    const warmBounce = new THREE.DirectionalLight(0xd99b66, 0.38);
    warmBounce.position.set(-22, 12, -30);
    this.scene.add(warmBounce);
  }

  _buildCavernShellAndCrystals() {
    const rand = mulberry32(1337);

    // 1. Sculpted Rocky Cavern Floor (drivable winding cave road)
    const floorGeo = new THREE.PlaneGeometry(58, CAVE_CONFIG.length + 24, 38, 120);
    floorGeo.rotateX(-Math.PI / 2);
    const fPos = floorGeo.attributes.position;
    const fCol = new Float32Array(fPos.count * 3);
    const cRoad = new THREE.Color(0x2b282b);
    const cEdge = new THREE.Color(0x1f1b20);
    const cMoss = new THREE.Color(0x283635);
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i++) {
      const z = fPos.getZ(i);
      const cx = sampleCaveCenterX(z);
      const x = fPos.getX(i) + cx;
      const y = sampleCaveFloorY(x, z);
      fPos.setXYZ(i, x, y, z);

      const dx = Math.abs(x - cx);
      tmp.copy(cRoad).lerp(cEdge, THREE.MathUtils.smoothstep(dx, 9, 20));
      if (rand() < 0.14) tmp.lerp(cMoss, 0.35);
      fCol[i * 3 + 0] = tmp.r;
      fCol[i * 3 + 1] = tmp.g;
      fCol[i * 3 + 2] = tmp.b;
    }
    floorGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
    floorGeo.computeVertexNormals();

    const floorMesh = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.90,
      metalness: 0.08,
    }));
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    // 2. Arched Underground Cavern Walls & Vault Ceiling (semi-cylindrical rocky ribs!)
    const segZ = 56;
    const segArc = 16;
    const verts = [];
    const indices = [];
    const cols = [];
    const cWallDark = new THREE.Color(0x1d1c24);
    const cWallWarm = new THREE.Color(0x322a2c);

    for (let iz = 0; iz <= segZ; iz++) {
      const fz = iz / segZ;
      const z = -CAVE_CONFIG.length * 0.55 + fz * (CAVE_CONFIG.length * 1.1);
      const cx = sampleCaveCenterX(z);
      for (let ia = 0; ia <= segArc; ia++) {
        // Arc from -0.06π (right floor edge) over ceiling (0.5π) to 1.06π (left floor edge)
        const ang = -0.06 * Math.PI + (ia / segArc) * (1.12 * Math.PI);
        const noise = (Math.sin(z * 0.17 + ia * 1.7) * 1.65 + Math.cos(z * 0.31 - ia * 2.3) * 1.05);
        const rx = CAVE_CONFIG.radiusX + noise;
        const ry = CAVE_CONFIG.ceilingY + noise * 0.72;
        const px = cx + Math.cos(ang) * rx;
        const py = Math.sin(ang) * ry;
        verts.push(px, py, z);

        tmp.copy(cWallDark).lerp(cWallWarm, 0.5 + 0.5 * Math.sin(z * 0.08 + ia));
        cols.push(tmp.r, tmp.g, tmp.b);
      }
    }

    const row = segArc + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ia = 0; ia < segArc; ia++) {
        const a = iz * row + ia;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        // Inward-facing winding so we see the rocky cavern interior cleanly!
        indices.push(a, c, b, b, c, d);
      }
    }

    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    shellGeo.setIndex(indices);
    shellGeo.computeVertexNormals();

    this.caveShell = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
      side: THREE.DoubleSide,
    }));
    this.scene.add(this.caveShell);

    // 3. Hanging Ceiling Stalactites & Bioluminescent Cave Crystal Clusters!
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c2932, flatShading: true, roughness: 0.9 });
    const crystalCyan = new THREE.MeshStandardMaterial({ color: 0x45e8ff, emissive: 0x18b4d8, emissiveIntensity: 1.8, flatShading: true, roughness: 0.22 });
    const crystalViolet = new THREE.MeshStandardMaterial({ color: 0xc26eff, emissive: 0x7b28cc, emissiveIntensity: 1.7, flatShading: true, roughness: 0.25 });

    const stalGeo = new THREE.ConeGeometry(1.0, 1.0, 6);
    for (let z = -108; z <= 108; z += 9.5) {
      const cx = sampleCaveCenterX(z);
      // Hanging stalactites along upper vault
      for (let k = 0; k < 3; k++) {
        const ang = 0.25 * Math.PI + rand() * 0.5 * Math.PI;
        const sx = cx + Math.cos(ang) * (CAVE_CONFIG.radiusX - 2.5);
        const sy = Math.sin(ang) * (CAVE_CONFIG.ceilingY - 0.8);
        const h = 2.6 + rand() * 4.2;
        const m = new THREE.Mesh(stalGeo, rockMat);
        m.scale.set(0.6 + rand() * 0.9, h, 0.6 + rand() * 0.9);
        m.position.set(sx, sy - h * 0.45, z + (rand() - 0.5) * 6);
        m.rotation.x = Math.PI;
        this.scene.add(m);
      }

      // Bioluminescent crystal clusters along cave walls & pools of eerie light!
      if (Math.abs(z) % 19 < 10) {
        const side = (Math.floor(z / 19) % 2 === 0) ? 1 : -1;
        const matC = side > 0 ? crystalCyan : crystalViolet;
        const bx = cx + side * (CAVE_CONFIG.radiusX - 4.2);
        const by = sampleCaveFloorY(bx, z) + 0.4;
        const cluster = new THREE.Group();
        cluster.position.set(bx, by, z);
        for (let c = 0; c < 4; c++) {
          const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.65 + rand() * 0.65, 0), matC);
          spire.scale.set(0.65, 2.4 + rand() * 2.2, 0.65);
          spire.position.set((rand() - 0.5) * 1.8, 0.8, (rand() - 0.5) * 1.8);
          spire.rotation.set((rand() - 0.5) * 0.5, rand() * 3, -side * (0.25 + rand() * 0.35));
          cluster.add(spire);
        }
        this.scene.add(cluster);

        // Soft glowing cave crystal point lights every ~36m (keeps light budget crisp & fast!)
        if (Math.abs(z + 108) % 38 < 10) {
          const pt = new THREE.PointLight(side > 0 ? 0x38d9ff : 0xa855f7, 6.5, 42, 1.5);
          pt.position.set(bx - side * 2.2, by + 3.2, z);
          this.scene.add(pt);
        }
      }
    }
  }

  /**
   * Procedurally builds a MESSY, TANGLED COBWEB MAZE throughout the cavern!
   * Includes:
   * - Thick asymmetrical tangled cobweb maze walls (forcing winding S-curves & split choices!)
   * - Hanging messy gossamer silk curtains across narrow gaps (can be shredded with turbo boost!)
   * - Sweeping ceiling-to-wall dust cobweb swags & radial silk tripwires!
   */
  rebuildCobwebMaze(seed = Math.floor(Math.random() * 99999)) {
    this.seed = seed;
    const rand = mulberry32(seed);

    // Clear old maze meshes cleanly
    while (this.mazeGroup.children.length > 0) {
      const ch = this.mazeGroup.children[0];
      this.mazeGroup.remove(ch);
    }
    this.webWalls = [];
    this.webCurtains = [];
    this.tripwires = [];

    const mSilkThick = new THREE.MeshBasicMaterial({
      color: 0xdce4ee,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mSilkStrand = new THREE.LineBasicMaterial({
      color: 0xe6edf6,
      transparent: true,
      opacity: 0.62,
    });
    const mTripwire = new THREE.LineBasicMaterial({
      color: 0x7ef5ff,
      transparent: true,
      opacity: 0.72,
    });

    // Helper: creates a messy, jagged, tangled organic cobweb barrier between (x0,z0) and (x1,z1)!
    const buildMessyCobwebPanel = (x0, z0, x1, z1, height, isCurtain = false) => {
      const grp = new THREE.Group();
      const midX = (x0 + x1) * 0.5;
      const midZ = (z0 + z1) * 0.5;
      const span = Math.hypot(x1 - x0, z1 - z0);
      const yBase = sampleCaveFloorY(midX, midZ);
      const ang = Math.atan2(x1 - x0, z1 - z0);

      // 1. Irregular ragged semi-translucent silk membrane (multiple overlapping tattered triangles/planes)
      const sheetGeo = new THREE.PlaneGeometry(span, height, 6, 4);
      const sp = sheetGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const px = sp.getX(i);
        const py = sp.getY(i);
        // Messy sag in middle & organic frayed jagged edges!
        const sag = Math.cos((px / Math.max(1, span)) * Math.PI) * -0.9;
        sp.setXYZ(
          i,
          px + (rand() - 0.5) * 0.7,
          py + sag + (rand() - 0.5) * 0.55,
          (rand() - 0.5) * 0.95
        );
      }
      sheetGeo.computeVertexNormals();
      const sheetMat = mSilkThick.clone();
      sheetMat.opacity = isCurtain ? 0.30 : 0.48;
      const sheet = new THREE.Mesh(sheetGeo, sheetMat);
      sheet.position.set(midX, yBase + height * 0.5, midZ);
      sheet.rotation.y = ang + Math.PI * 0.5;
      grp.add(sheet);

      // 2. Dense MESSY criss-crossing cobweb anchor strands & chaotic loops (not neat symmetric wheels — real messy cave cobwebs!)
      const linePts = [];
      const strandCount = isCurtain ? 18 : 34;
      for (let s = 0; s < strandCount; s++) {
        const tA = rand();
        const tB = rand();
        const ax = THREE.MathUtils.lerp(x0, x1, tA) + (rand() - 0.5) * 1.4;
        const az = THREE.MathUtils.lerp(z0, z1, tA) + (rand() - 0.5) * 1.4;
        const ay = yBase + rand() * (height + 2.2);

        const bx = THREE.MathUtils.lerp(x0, x1, tB) + (rand() - 0.5) * 1.8;
        const bz = THREE.MathUtils.lerp(z0, z1, tB) + (rand() - 0.5) * 1.8;
        const by = yBase + rand() * (height + 2.2);

        // Add messy sagging catenary midpoint so silk looks draped & chaotic!
        const mx = (ax + bx) * 0.5 + (rand() - 0.5) * 1.2;
        const mz = (az + bz) * 0.5 + (rand() - 0.5) * 1.2;
        const my = (ay + by) * 0.5 - 0.4 - rand() * 1.6;

        linePts.push(ax, ay, az, mx, my, mz, mx, my, mz, bx, by, bz);
      }
      // Extra anchor cables up to the dark cave ceiling!
      for (let a = 0; a < 7; a++) {
        const t = rand();
        const px = THREE.MathUtils.lerp(x0, x1, t);
        const pz = THREE.MathUtils.lerp(z0, z1, t);
        linePts.push(px, yBase + height * (0.4 + rand() * 0.5), pz, px + (rand() - 0.5) * 5, CAVE_CONFIG.ceilingY - 1, pz + (rand() - 0.5) * 5);
      }

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
      const lines = new THREE.LineSegments(lineGeo, mSilkStrand);
      grp.add(lines);
      this.mazeGroup.add(grp);

      return { grp, sheet, sheetMat, x0, z0, x1, z1, midX, midZ, span, torn: false, tornTimer: 0 };
    };

    // Place 9 Winding Cobweb Maze Baffles along z ∈ [-80, +80] leaving a thrilling high-speed slalom labyrinth!
    const mazeZ = [-80, -60, -40, -20, 0, 20, 40, 60, 80];
    for (let i = 0; i < mazeZ.length; i++) {
      const z = mazeZ[i];
      const cx = sampleCaveCenterX(z);
      const pattern = i % 3;

      if (pattern === 0) {
        // Thick messy cobweb wall stretching from LEFT rock wall to center -> forces player RIGHT!
        const w = buildMessyCobwebPanel(cx - 19, z - 2.0, cx + 0.5 + rand() * 1.5, z + 1.8, 9.5 + rand() * 3.0, false);
        this.webWalls.push(w);
        // Tearable thin gossamer curtain hanging in the right-hand maze gap!
        const c = buildMessyCobwebPanel(cx + 2.5, z + 1.0, cx + 17.5, z - 1.5, 8.0, true);
        this.webCurtains.push(c);
      } else if (pattern === 1) {
        // Thick messy cobweb wall stretching from RIGHT rock wall to center -> forces player LEFT!
        const w = buildMessyCobwebPanel(cx - 0.5 - rand() * 1.5, z - 1.8, cx + 19, z + 2.0, 9.5 + rand() * 3.0, false);
        this.webWalls.push(w);
        const c = buildMessyCobwebPanel(cx - 17.5, z + 1.5, cx - 2.5, z - 1.0, 8.0, true);
        this.webCurtains.push(c);
      } else {
        // Center Cobweb Island Pillar — splits the cave into Left & Right maze tunnels!
        const w = buildMessyCobwebPanel(cx - 4.8, z - 3.5, cx + 4.8, z + 3.5, 11.5, false);
        this.webWalls.push(w);
      }

      // Silk Vibration Tripwire stretching across the open floor passage!
      const tz = z + 8;
      const tcx = sampleCaveCenterX(tz);
      const ty = sampleCaveFloorY(tcx, tz) + 0.45;
      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        tcx - 16, ty + 0.8, tz - 1.5,
        tcx,      ty + 0.15, tz,
        tcx,      ty + 0.15, tz,
        tcx + 16, ty + 0.8, tz + 1.5,
      ], 3));
      const tLine = new THREE.LineSegments(tGeo, mTripwire.clone());
      this.mazeGroup.add(tLine);
      this.tripwires.push({ line: tLine, z: tz, cx: tcx, pulse: 0, cooldown: 0 });
    }

    // Overhead draped ceiling cobweb canopies filling the cave vault with spooky messy silk swags!
    const canopyPts = [];
    for (let z = -102; z <= 102; z += 10) {
      const cx = sampleCaveCenterX(z);
      for (let k = 0; k < 14; k++) {
        const a1 = 0.15 * Math.PI + rand() * 0.7 * Math.PI;
        const a2 = 0.15 * Math.PI + rand() * 0.7 * Math.PI;
        const p1x = cx + Math.cos(a1) * (CAVE_CONFIG.radiusX - 1.2);
        const p1y = Math.sin(a1) * (CAVE_CONFIG.ceilingY - 1.0);
        const p2x = cx + Math.cos(a2) * (CAVE_CONFIG.radiusX - 1.2);
        const p2y = Math.sin(a2) * (CAVE_CONFIG.ceilingY - 1.0);
        const z1 = z + (rand() - 0.5) * 9;
        const z2 = z + (rand() - 0.5) * 9;
        const mx = (p1x + p2x) * 0.5;
        const my = (p1y + p2y) * 0.5 - 1.8 - rand() * 2.8;
        const mz = (z1 + z2) * 0.5;
        canopyPts.push(p1x, p1y, z1, mx, my, mz, mx, my, mz, p2x, p2y, z2);
      }
    }
    const canopyGeo = new THREE.BufferGeometry();
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(canopyPts, 3));
    this.mazeGroup.add(new THREE.LineSegments(canopyGeo, mSilkStrand));
  }

  _buildVFXPool() {
    this.maxParticles = 320;
    const geo = new THREE.OctahedronGeometry(0.32, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.7 });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this.particles = [];
    const c0 = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, scale: 1, gravity: 6 });
      this.particleMesh.setColorAt(i, c0);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);
    this._dummy = new THREE.Object3D();
    this._col = new THREE.Color();
  }

  emitBurst(x, y, z, colorHex, count = 18, speed = 10, scale = 0.65, gravity = 10) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 1.2, y + (Math.random() - 0.5) * 0.8, z + (Math.random() - 0.5) * 1.2);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(Math.cos(a) * s, 1.5 + Math.random() * (speed * 0.6), Math.sin(a) * s);
      p.life = 0.65 + Math.random() * 0.85;
      p.maxLife = p.life;
      p.scale = scale * (0.65 + Math.random() * 0.7);
      p.gravity = gravity;
      this._col.setHex(colorHex);
      this.particleMesh.setColorAt(i, this._col);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  // Shimmering Urticating Tarantula Hair Cloud drifting through the cave!
  emitUrticatingFurCloud(x, y, z, dirX, dirZ) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < 56; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 2.5, y + (Math.random() - 0.5) * 1.8, z + (Math.random() - 0.5) * 2.5);
      p.vel.set(
        dirX * (8 + Math.random() * 10) + (Math.random() - 0.5) * 6,
        0.8 + Math.random() * 4.0,
        dirZ * (8 + Math.random() * 10) + (Math.random() - 0.5) * 6
      );
      p.life = 1.6 + Math.random() * 1.2;
      p.maxLife = p.life;
      p.scale = 0.55 + Math.random() * 0.85;
      p.gravity = 0.8; // Hairs hover eerily in the cave air!
      this._col.setHex(n % 2 === 0 ? 0xd99b52 : 0xffe4b8);
      this.particleMesh.setColorAt(i, this._col);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;

    for (const c of this.webCurtains) {
      if (c.torn) {
        c.tornTimer -= dt;
        if (c.tornTimer <= 0) {
          c.torn = false;
          c.grp.visible = true;
        }
      }
    }

    for (const tw of this.tripwires) {
      tw.cooldown = Math.max(0, tw.cooldown - dt);
      if (tw.pulse > 0) {
        tw.pulse = Math.max(0, tw.pulse - dt * 1.6);
        tw.line.material.color.setHex(tw.pulse > 0.2 ? 0xff4c2b : 0x7ef5ff);
      }
    }

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.exp(-dt * 0.6));
      p.pos.addScaledVector(p.vel, dt);
      const frac = p.life / p.maxLife;
      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(this.time * 5 + i, this.time * 4, i);
      this._dummy.scale.setScalar(Math.max(0.02, p.scale * frac));
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }
}
