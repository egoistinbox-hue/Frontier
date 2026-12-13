import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  UNDERWATER_GEOLOGY_EXHIBITS,
  UNDERWATER_GEOLOGY_VARIANTS,
  getGeologyVariant,
  loadPrebakedGeologyGeometry,
  bakeGeologyExhibitGeometry
} from './UnderwaterGeologyCatalog.js?v=26';
import {
  createSubseaRockMaterial,
  createSubseaSeabedMaterial,
  createSubseaDomeMaterial
} from './RockShowcaseShaders.js?v=24';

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
  let h = Math.sin(x * 0.08 + z * 0.05) * 0.16
        + Math.cos(z * 0.11 - x * 0.04) * 0.12
        + Math.sin(x * 0.42 + Math.sin(z * 0.25) * 1.4) * 0.035;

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
    this.lineupMode = true; // Start in 5-Size Lineup mode to showcase all 5 variations immediately
    this.lineupIndex = 0;
    this.floorVariantMode = 'mixed'; // 'mixed' | 'v1'..'v5'
    this.readyPromise = null;

    this.variantCache = new Map();
    this.variantPending = new Map();
    this.lineupGroup = new THREE.Group();
    this.lineupGroup.visible = false;
    this.lineupEntries = [];
    this.lineupFocus = {
      center: new THREE.Vector3(0, 3.6, 0),
      totalWidth: 68,
      maxHeight: 16,
      radius: 26
    };
    this._lineupGenId = 0;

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
  }

  _defaultMixedVariantForStation(index) {
    // Deterministic balanced spread across V1..V5 across the 5x5 seafloor
    const order = [0, 3, 1, 4, 2, 2, 4, 0, 3, 1, 1, 2, 4, 0, 3, 3, 0, 2, 1, 4, 4, 1, 3, 2, 0];
    const vIdx = order[index % order.length];
    return UNDERWATER_GEOLOGY_VARIANTS[vIdx];
  }

  build() {
    this.scene.add(this.lineupGroup);

    // 1. Sky / ocean pelagic dome
    const domeGeo = new THREE.SphereGeometry(320, 48, 32);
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

    // 3. Continuous sculpted undulating seabed floor
    const seabedGeo = buildSeabedTerrainGeometry(460, 460, 220, 220, this.stations);
    this.seabedMesh = new THREE.Mesh(seabedGeo, this.seabedVolcanicMat);
    this.seabedMesh.receiveShadow = true;
    this.scene.add(this.seabedMesh);

    // 4. Natural scattered seabed rubble/cobbles around every station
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
          const rad = 4.2 + rng() * 7.4;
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
      const initVar = this._defaultMixedVariantForStation(i);
      this.exhibits.push({
        index: i,
        x: st.x,
        z: st.z,
        spec: st.spec,
        variant: initVar,
        group,
        mesh: null,
        seed: 4107 + i * 131,
        triangles: 0,
        bakeMs: 0,
        dimensions: { x: 11, y: 6, z: 9 },
        centerOffset: new THREE.Vector3(0, 2.5, 0),
        centerLocal: new THREE.Vector3(0, 2.5, 0),
        radius: 5.8,
        ready: false
      });
    }

    this._readyCallbacks = [];
    this.readyPromise = this._loadAllExhibits();
    return this.readyPromise;
  }

  onExhibitReady(cb) {
    if (cb) this._readyCallbacks.push(cb);
  }

  whenAllReady() {
    return this.readyPromise;
  }

  async loadVariantAsset(spec, variantOrKey) {
    const variant = getGeologyVariant(variantOrKey);
    const cacheKey = `${spec.id}:${variant.key}`;
    if (this.variantCache.has(cacheKey)) {
      return this.variantCache.get(cacheKey);
    }
    if (this.variantPending.has(cacheKey)) {
      return this.variantPending.get(cacheKey);
    }
    const p = (async () => {
      let res;
      try {
        res = await loadPrebakedGeologyGeometry(spec, variant);
      } catch (_err) {
        res = bakeGeologyExhibitGeometry(spec, 4107, variant);
      }
      this.variantCache.set(cacheKey, res);
      this.variantPending.delete(cacheKey);
      return res;
    })();
    this.variantPending.set(cacheKey, p);
    return p;
  }

  async _loadAllExhibits() {
    let loaded = 0;
    const total = this.exhibits.length + (this.lineupMode ? 4 : 0);

    // Preload all 5 variants of station 0 + initial variants of all 25 stations in parallel
    const lineupPromise = this.lineupMode
      ? Promise.all(
          UNDERWATER_GEOLOGY_VARIANTS.map(async (v) => {
            const res = await this.loadVariantAsset(this.exhibits[0].spec, v);
            loaded++;
            if (this.onProgress && v.key !== this.exhibits[0].variant.key) {
              this.onProgress(0, Math.min(loaded, total), total, this.exhibits[0]);
            }
            return res;
          })
        )
      : Promise.resolve();

    await Promise.all([
      lineupPromise,
      ...this.exhibits.map(async (ex) => {
        const res = await this.loadVariantAsset(ex.spec, ex.variant);
        this._attachExhibitGeometry(ex, res);
        loaded++;
        if (this.onProgress) {
          this.onProgress(ex.index, Math.min(loaded, total), total, ex);
        }
        for (const cb of this._readyCallbacks) cb(ex);
      })
    ]);

    if (this.lineupMode) {
      await this.showLineupForExhibit(this.lineupIndex);
    }
    this._syncVisibility();
  }

  _attachExhibitGeometry(ex, res) {
    if (ex.mesh) {
      ex.group.remove(ex.mesh);
    }
    const mat = ex.spec.geologyType === 'volcanic' ? this.volcanicMaterial : this.carbonateMaterial;
    const mesh = new THREE.Mesh(res.geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const groundY = seabedHeightAt(ex.group.position.x, ex.group.position.z, this.stations);
    mesh.position.y = groundY;

    ex.group.add(mesh);
    ex.mesh = mesh;
    ex.variant = res.variant || ex.variant;
    ex.triangles = res.triangles;
    ex.bakeMs = res.bakeMs;
    ex.ready = true;

    const bb = res.geometry.boundingBox;
    if (bb) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bb.getSize(size);
      bb.getCenter(center);
      ex.dimensions = { x: size.x, y: size.y, z: size.z };
      ex.centerOffset.set(center.x, center.y + groundY, center.z);
      ex.centerLocal.copy(ex.centerOffset);
      ex.radius = Math.max(2.8, size.length() * 0.45);
    }
  }

  async setExhibitVariant(index, variantOrKey) {
    const ex = this.exhibits[index];
    if (!ex) return null;
    const variant = getGeologyVariant(variantOrKey);
    const res = await this.loadVariantAsset(ex.spec, variant);
    this._attachExhibitGeometry(ex, res);
    return ex;
  }

  async setFloorVariantMode(mode) {
    this.floorVariantMode = mode;
    await Promise.all(
      this.exhibits.map((ex) => {
        const targetVar = mode === 'mixed'
          ? this._defaultMixedVariantForStation(ex.index)
          : getGeologyVariant(mode);
        return this.setExhibitVariant(ex.index, targetVar);
      })
    );
  }

  async showLineupForExhibit(index) {
    const ex = this.exhibits[index] || this.exhibits[0];
    if (!ex) return null;
    this.lineupIndex = ex.index;
    const genId = ++this._lineupGenId;

    const assets = await Promise.all(
      UNDERWATER_GEOLOGY_VARIANTS.map((v) => this.loadVariantAsset(ex.spec, v))
    );
    if (genId !== this._lineupGenId) return null;

    while (this.lineupGroup.children.length > 0) {
      this.lineupGroup.remove(this.lineupGroup.children[0]);
    }
    this.lineupEntries = [];

    const camYawRad = THREE.MathUtils.degToRad(ex.spec.camYawDeg ?? 28);
    // Lay V1..V5 left-to-right perpendicular to the camera look direction
    const rightX = Math.cos(camYawRad);
    const rightZ = -Math.sin(camYawRad);
    const fwdX = Math.sin(camYawRad);
    const fwdZ = Math.cos(camYawRad);

    const mat = ex.spec.geologyType === 'volcanic' ? this.volcanicMaterial : this.carbonateMaterial;

    // Project each bounding box width onto camera-right axis for tight, zero-overlap spacing
    const widths = assets.map((res) => {
      const bb = res.geometry.boundingBox;
      if (!bb) return 6.0;
      const sx = bb.max.x - bb.min.x;
      const sz = bb.max.z - bb.min.z;
      return Math.abs(sx * rightX) + Math.abs(sz * rightZ);
    });
    const gap = 1.6;
    const totalWidth = widths.reduce((a, b) => a + b, 0) + gap * (assets.length - 1);

    let cursor = -totalWidth * 0.5;
    let maxHeight = 4.0;
    let totalTris = 0;

    for (let i = 0; i < assets.length; i++) {
      const res = assets[i];
      const w = widths[i];
      const s = cursor + w * 0.5;
      cursor += w + gap;

      // Gentle concave arc so outer XS & XL rocks face slightly inward toward camera
      const arcDepth = 0.0085 * s * s;
      const wx = ex.x + rightX * s + fwdX * arcDepth;
      const wz = ex.z + rightZ * s + fwdZ * arcDepth;
      const wy = seabedHeightAt(wx, wz, this.stations);

      const mesh = new THREE.Mesh(res.geometry, mat);
      mesh.position.set(wx, wy, wz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.lineupGroup.add(mesh);

      const bb = res.geometry.boundingBox;
      const h = bb ? (bb.max.y - bb.min.y) : 6.0;
      if (h > maxHeight) maxHeight = h;
      totalTris += res.triangles;

      this.lineupEntries.push({
        variant: UNDERWATER_GEOLOGY_VARIANTS[i],
        triangles: res.triangles,
        dimensions: bb ? {
          x: bb.max.x - bb.min.x,
          y: bb.max.y - bb.min.y,
          z: bb.max.z - bb.min.z
        } : { x: 6, y: 6, z: 6 },
        worldPos: new THREE.Vector3(wx, wy, wz)
      });
    }

    const baseY = seabedHeightAt(ex.x, ex.z, this.stations);
    this.lineupFocus = {
      center: new THREE.Vector3(ex.x, baseY + maxHeight * 0.34, ex.z),
      totalWidth,
      maxHeight,
      totalTris,
      radius: Math.max(18, totalWidth * 0.36)
    };
    return this.lineupFocus;
  }

  _syncVisibility() {
    const showLineup = this.lineupMode;
    this.lineupGroup.visible = showLineup;
    if (this.uniforms.uFogStartOffset) {
      this.uniforms.uFogStartOffset.value = showLineup ? 66.0 : 0.0;
    }
    for (let i = 0; i < this.exhibits.length; i++) {
      if (showLineup) {
        this.exhibits[i].group.visible = false;
      } else {
        this.exhibits[i].group.visible = !this.soloMode || i === this.soloIndex;
      }
    }
  }

  setLineupMode(enabled, activeIndex = 0) {
    this.lineupMode = !!enabled;
    this.lineupIndex = activeIndex;
    this._syncVisibility();
  }

  setSoloStage(enabled, activeIndex = 0) {
    this.soloMode = !!enabled;
    this.soloIndex = activeIndex;
    this._syncVisibility();
  }

  dispose() {
    for (const val of this.variantCache.values()) {
      if (val?.geometry) val.geometry.dispose();
    }
    this.variantCache.clear();
    for (const ex of this.exhibits) {
      this.scene.remove(ex.group);
    }
    this.scene.remove(this.lineupGroup);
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

  reseedExhibit(index, newSeed = null, variantOrKey = null) {
    const ex = this.exhibits[index];
    if (!ex) return null;
    ex.seed = newSeed ?? ((ex.seed + 193) % 99991);
    const variant = variantOrKey ? getGeologyVariant(variantOrKey) : ex.variant;
    const res = bakeGeologyExhibitGeometry(ex.spec, ex.seed, variant);
    const cacheKey = `${ex.spec.id}:${variant.key}`;
    this.variantCache.set(cacheKey, res);
    this._attachExhibitGeometry(ex, res);
    if (this.lineupMode && this.lineupIndex === index) {
      this.showLineupForExhibit(index);
    }
    return ex;
  }

  updateSeabedForExhibit(index) {
    const ex = this.exhibits[index];
    if (!ex || !this.seabedMesh) return;
    this.seabedMesh.material = ex.spec.geologyType === 'volcanic'
      ? this.seabedVolcanicMat
      : this.seabedCarbonateMat;
  }

  getExhibitWorldFocus(index) {
    const ex = this.exhibits[index];
    if (!ex) return { center: new THREE.Vector3(0, 2, 0), radius: 6, spec: UNDERWATER_GEOLOGY_EXHIBITS[0] };
    const center = ex.centerLocal.clone().add(ex.group.position);
    return { center, radius: ex.radius, spec: ex.spec, exhibit: ex };
  }
}
