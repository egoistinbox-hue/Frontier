import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  UNDERWATER_GEOLOGY_EXHIBITS,
  loadPrebakedGeologyGeometry,
  bakeGeologyExhibitGeometry
} from './UnderwaterGeologyCatalog.js?v=23';
import {
  createSubseaRockMaterial,
  createSubseaSeabedMaterial,
  createSubseaDomeMaterial
} from './RockShowcaseShaders.js?v=23';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seabedHeightAt(x, z, stations) {
  // Subtle current ripples & broad pelagic seafloor undulations
  let h = Math.sin(x * 0.08 + z * 0.05) * 0.16
        + Math.cos(z * 0.11 - x * 0.04) * 0.12
        + Math.sin(x * 0.42 + Math.sin(z * 0.25) * 1.4) * 0.035;

  // Gentle sediment apron mound underneath each rock formation
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const dx = x - st.x;
    const dz = z - st.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 144.0) {
      const t = Math.exp(-d2 / 26.0);
      h += 0.24 * t;
    }
  }
  return h;
}

function buildSeabedTerrainGeometry(width, depth, segX, segZ, stations) {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, seabedHeightAt(x, z, stations));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildCobbleApronGeometry(isVolcanic) {
  const geo = new THREE.SphereGeometry(0.32, 14, 10);
  const pos = geo.attributes.position;
  const ao = new Float32Array(pos.count);
  const col = new Float32Array(pos.count * 3);
  const baseR = isVolcanic ? 0.16 : 0.48;
  const baseG = isVolcanic ? 0.18 : 0.46;
  const baseB = isVolcanic ? 0.20 : 0.41;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    // Continuous 3D rock angularity (identical across seam vertices!)
    const disp = 1.0
      + 0.22 * Math.sin(nx * 3.1 + nz * 2.4)
      + 0.14 * Math.cos(ny * 4.3 - nx * 2.7)
      + 0.08 * Math.sin((nx + ny + nz) * 6.1);
    const flatY = ny < -0.15 ? 0.55 : 0.72;
    pos.setXYZ(i, vx * disp * 1.15, vy * disp * flatY, vz * disp);
    ao[i] = 0.76 + 0.24 * Math.max(0, ny);
    col[i * 3] = baseR;
    col[i * 3 + 1] = baseG;
    col[i * 3 + 2] = baseB;
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export class RockShowcaseWorld {
  constructor(scene, sharedUniforms, onProgress = null) {
    this.scene = scene;
    this.uniforms = sharedUniforms;
    this.onProgress = onProgress;
    this.exhibits = [];
    this.stations = [];
    this.soloMode = false;
    this.soloIndex = 0;
    this.readyPromise = null;

    this.volcanicMaterial = createSubseaRockMaterial(sharedUniforms, {
      sedimentAmount: 0.72,
      sedimentColor: new THREE.Color('#a8a69a'),
      rockTint: new THREE.Color('#4c525c')
    });
    this.carbonateMaterial = createSubseaRockMaterial(sharedUniforms, {
      sedimentAmount: 0.56,
      sedimentColor: new THREE.Color('#ccc5b0'),
      rockTint: new THREE.Color('#e6e2d6')
    });

    this.seabedVolcanicMat = createSubseaSeabedMaterial(sharedUniforms, {
      sandLight: new THREE.Color('#8e8f85'),
      sandDark: new THREE.Color('#3f474c'),
      sandMode: 0.14
    });
    this.seabedCarbonateMat = createSubseaSeabedMaterial(sharedUniforms, {
      sandLight: new THREE.Color('#cfc7b2'),
      sandDark: new THREE.Color('#80867e'),
      sandMode: 0.85
    });

    this.domeMaterial = createSubseaDomeMaterial(sharedUniforms);
    this.domeMesh = null;
    this.seabedMesh = null;
    this.cobbleInstanced = null;
  }

  build() {
    // 1. Sky / ocean pelagic dome
    const domeGeo = new THREE.SphereGeometry(280, 48, 32);
    this.domeMesh = new THREE.Mesh(domeGeo, this.domeMaterial);
    this.domeMesh.frustumCulled = false;
    this.scene.add(this.domeMesh);

    // 2. 5x5 Seafloor Transect Grid (32 m spacing so all 25 formations have wide seabed skirts)
    const cols = 5;
    const rows = Math.ceil(UNDERWATER_GEOLOGY_EXHIBITS.length / cols);
    const spacingX = 32;
    const spacingZ = 32;
    const offsetX = -((cols - 1) * spacingX) * 0.5;
    const offsetZ = -((rows - 1) * spacingZ) * 0.5;

    for (let i = 0; i < UNDERWATER_GEOLOGY_EXHIBITS.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      this.stations.push({
        index: i,
        x: offsetX + col * spacingX,
        z: offsetZ + row * spacingZ,
        spec: UNDERWATER_GEOLOGY_EXHIBITS[i]
      });
    }

    // 3. Continuous sculpted undulating seabed floor (wide enough to fade into ocean horizon)
    const seabedGeo = buildSeabedTerrainGeometry(420, 420, 220, 220, this.stations);
    this.seabedMesh = new THREE.Mesh(seabedGeo, this.seabedVolcanicMat);
    this.seabedMesh.receiveShadow = true;
    this.scene.add(this.seabedMesh);

    // 4. Natural scattered seabed rubble/cobbles around every formation base (using subsea rock shader!)
    const perStationCobbles = 20;
    const volcStations = this.stations.filter((st) => st.spec.geologyType === 'volcanic');
    const carbStations = this.stations.filter((st) => st.spec.geologyType !== 'volcanic');

    const populateCobbles = (stationList, isVolc) => {
      const geo = buildCobbleApronGeometry(isVolc);
      const mat = isVolc ? this.volcanicMaterial : this.carbonateMaterial;
      const inst = new THREE.InstancedMesh(geo, mat, stationList.length * perStationCobbles);
      const dummy = new THREE.Object3D();
      let idx = 0;
      for (const st of stationList) {
        const rng = mulberry32(4100 + st.index * 97);
        for (let c = 0; c < perStationCobbles; c++) {
          const ang = rng() * Math.PI * 2;
          const rad = 4.2 + rng() * 6.8;
          const cx = st.x + Math.cos(ang) * rad;
          const cz = st.z + Math.sin(ang) * rad;
          const cy = seabedHeightAt(cx, cz, this.stations) - 0.08;
          dummy.position.set(cx, cy, cz);
          dummy.rotation.set(rng() * 0.35, rng() * Math.PI * 2, rng() * 0.35);
          const sc = 0.45 + rng() * 1.25;
          dummy.scale.set(sc * (0.9 + rng() * 0.45), sc * (0.55 + rng() * 0.35), sc * (0.9 + rng() * 0.45));
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
      return inst;
    };

    this.volcanicCobbles = populateCobbles(volcStations, true);
    this.carbonateCobbles = populateCobbles(carbStations, false);

    // 5. Create station groups
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      const group = new THREE.Group();
      group.position.set(st.x, 0, st.z);
      this.scene.add(group);
      this.exhibits.push({
        index: i,
        x: st.x,
        z: st.z,
        spec: st.spec,
        group,
        mesh: null,
        seed: 4107 + i * 131,
        triangles: 0,
        bakeMs: 0,
        centerOffset: new THREE.Vector3(0, 2.5, 0),
        centerLocal: new THREE.Vector3(0, 2.5, 0),
        radius: 5.8,
        ready: false
      });
    }

    this._readyCallbacks = [];
    // 6. Load all 8 prebaked Rock 2.0 formations in parallel
    this.readyPromise = this._loadAllExhibits();
    return this.readyPromise;
  }

  onExhibitReady(cb) {
    if (cb) this._readyCallbacks.push(cb);
  }

  whenAllReady() {
    return this.readyPromise;
  }

  async _loadAllExhibits() {
    let loaded = 0;
    const total = this.exhibits.length;
    await Promise.all(
      this.exhibits.map(async (ex) => {
        try {
          const res = await loadPrebakedGeologyGeometry(ex.spec);
          this._attachExhibitGeometry(ex, res);
        } catch (_err) {
          const res = bakeGeologyExhibitGeometry(ex.spec, ex.seed);
          this._attachExhibitGeometry(ex, res);
        }
        loaded++;
        if (this.onProgress) {
          this.onProgress(ex.index, loaded, total, ex);
        }
        for (const cb of this._readyCallbacks) cb(ex);
      })
    );
  }

  _attachExhibitGeometry(ex, res) {
    if (ex.mesh) {
      ex.group.remove(ex.mesh);
      ex.mesh.geometry.dispose();
    }
    const mat = ex.spec.geologyType === 'volcanic' ? this.volcanicMaterial : this.carbonateMaterial;
    const mesh = new THREE.Mesh(res.geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Seat rock firmly into the local seabed mound elevation
    const groundY = seabedHeightAt(ex.group.position.x, ex.group.position.z, this.stations);
    mesh.position.y = groundY;

    ex.group.add(mesh);
    ex.mesh = mesh;
    ex.triangles = res.triangles;
    ex.bakeMs = res.bakeMs;
    ex.ready = true;

    const bb = res.geometry.boundingBox;
    if (bb) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bb.getSize(size);
      bb.getCenter(center);
      ex.centerOffset.set(center.x, center.y + groundY, center.z);
      ex.centerLocal.copy(ex.centerOffset);
      ex.radius = Math.max(4.6, size.length() * 0.45);
    }
  }

  dispose() {
    for (const ex of this.exhibits) {
      if (ex.mesh) {
        ex.mesh.geometry.dispose();
      }
      this.scene.remove(ex.group);
    }
    if (this.seabedMesh) {
      this.seabedMesh.geometry.dispose();
      this.scene.remove(this.seabedMesh);
    }
    if (this.volcanicCobbles) {
      this.volcanicCobbles.geometry.dispose();
      this.scene.remove(this.volcanicCobbles);
    }
    if (this.carbonateCobbles) {
      this.carbonateCobbles.geometry.dispose();
      this.scene.remove(this.carbonateCobbles);
    }
    if (this.domeMesh) {
      this.domeMesh.geometry.dispose();
      this.scene.remove(this.domeMesh);
    }
  }

  reseedExhibit(index, newSeed = null) {
    const ex = this.exhibits[index];
    if (!ex) return null;
    ex.seed = newSeed ?? ((ex.seed + 193) % 99991);
    const res = bakeGeologyExhibitGeometry(ex.spec, ex.seed);
    this._attachExhibitGeometry(ex, res);
    return ex;
  }

  updateSeabedForExhibit(index) {
    const ex = this.exhibits[index];
    if (!ex || !this.seabedMesh) return;
    this.seabedMesh.material = ex.spec.geologyType === 'volcanic'
      ? this.seabedVolcanicMat
      : this.seabedCarbonateMat;
  }

  setSoloStage(enabled, activeIndex = 0) {
    this.soloMode = !!enabled;
    this.soloIndex = activeIndex;
    for (let i = 0; i < this.exhibits.length; i++) {
      this.exhibits[i].group.visible = !this.soloMode || i === activeIndex;
    }
  }

  getExhibitWorldFocus(index) {
    const ex = this.exhibits[index];
    if (!ex) return { center: new THREE.Vector3(0, 2, 0), radius: 6, spec: UNDERWATER_GEOLOGY_EXHIBITS[0] };
    const center = ex.centerLocal.clone().add(ex.group.position);
    return { center, radius: ex.radius, spec: ex.spec, exhibit: ex };
  }
}
