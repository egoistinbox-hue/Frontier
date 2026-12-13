import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createSilkStrandMaterial,
  createEggSacMaterial,
  createTerritorySubstrateMaterial,
  createSpiderMaterial,
  createVolumetricShaftMaterial,
  createDustMotesMaterial,
  createTerritoryDomeMaterial
} from './SpiderSilkShaders.js';
import { buildSpiderTerritorySubstrate } from './WebSubstrateGenerator.js';
import { generateProceduralWebs, SpatialRaycastAccelerator } from './ProceduralWebEngine.js';

export const LIGHTING_PRESETS = {
  cave_shaft: {
    label: 'Cave Shaft',
    sunDir: new THREE.Vector3(-0.34, 0.80, -0.49).normalize(),
    sunColor: new THREE.Color('#ffdeb0'),
    skyColor: new THREE.Color('#3b4e6d'),
    groundColor: new THREE.Color('#131214'),
    zenith: new THREE.Color('#0a101a'),
    horizon: new THREE.Color('#1f2634'),
    nadir: new THREE.Color('#090a0d'),
    fogColor: new THREE.Color('#141923'),
    fogDensity: 0.025,
    shaftStrength: 1.55
  },
  forest_mist: {
    label: 'Forest Mist',
    sunDir: new THREE.Vector3(0.45, 0.62, -0.64).normalize(),
    sunColor: new THREE.Color('#e9f0f8'),
    skyColor: new THREE.Color('#6f8596'),
    groundColor: new THREE.Color('#222a1e'),
    zenith: new THREE.Color('#374957'),
    horizon: new THREE.Color('#75848e'),
    nadir: new THREE.Color('#1a2018'),
    fogColor: new THREE.Color('#5a6973'),
    fogDensity: 0.026,
    shaftStrength: 0.90
  },
  backlit_sun: {
    label: 'Golden Backlight',
    sunDir: new THREE.Vector3(-0.18, 0.38, -0.91).normalize(),
    sunColor: new THREE.Color('#ffc980'),
    skyColor: new THREE.Color('#63758c'),
    groundColor: new THREE.Color('#2a2218'),
    zenith: new THREE.Color('#26374e'),
    horizon: new THREE.Color('#8e7054'),
    nadir: new THREE.Color('#1c1813'),
    fogColor: new THREE.Color('#483c32'),
    fogDensity: 0.018,
    shaftStrength: 1.55
  },
  moonlit_cavern: {
    label: 'Moonlit Hollow',
    sunDir: new THREE.Vector3(0.28, 0.74, -0.61).normalize(),
    sunColor: new THREE.Color('#9ec4ff'),
    skyColor: new THREE.Color('#283c5c'),
    groundColor: new THREE.Color('#0d1016'),
    zenith: new THREE.Color('#09111f'),
    horizon: new THREE.Color('#1d2b42'),
    nadir: new THREE.Color('#080a0f'),
    fogColor: new THREE.Color('#121a28'),
    fogDensity: 0.024,
    shaftStrength: 1.05
  }
};

export const CAMERA_VIEWS = {
  territory: {
    label: 'Territory Overview',
    pos: new THREE.Vector3(0.5, 6.2, 16.5),
    target: new THREE.Vector3(-0.5, 2.2, -1.0)
  },
  funnel: {
    label: '1 · Funnel Retreat',
    pos: new THREE.Vector3(2.85, 2.08, 8.95),
    target: new THREE.Vector3(3.48, 1.35, 6.08)
  },
  cobweb: {
    label: '2 · Cobweb & Cocoons',
    pos: new THREE.Vector3(4.15, 3.35, 4.25),
    target: new THREE.Vector3(7.05, 3.05, 0.35)
  },
  cave_drape: {
    label: '3 · Cave Drapes & Sacs',
    pos: new THREE.Vector3(-1.95, 2.30, -2.25),
    target: new THREE.Vector3(-4.65, 2.35, -6.55)
  },
  portal: {
    label: '4 · Sheet & Portals',
    pos: new THREE.Vector3(-1.55, 3.35, 10.6),
    target: new THREE.Vector3(-3.45, 2.15, 6.65)
  },
  orb: {
    label: '5 · Orb & Bridge Web',
    pos: new THREE.Vector3(3.95, 2.75, 4.15),
    target: new THREE.Vector3(6.95, 2.25, 2.15)
  }
};

export class WebTerritoryWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.sharedUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: LIGHTING_PRESETS.cave_shaft.sunDir.clone() },
      uSunColor: { value: LIGHTING_PRESETS.cave_shaft.sunColor.clone() },
      uSkyColor: { value: LIGHTING_PRESETS.cave_shaft.skyColor.clone() },
      uGroundColor: { value: LIGHTING_PRESETS.cave_shaft.groundColor.clone() },
      uZenithColor: { value: LIGHTING_PRESETS.cave_shaft.zenith.clone() },
      uHorizonColor: { value: LIGHTING_PRESETS.cave_shaft.horizon.clone() },
      uNadirColor: { value: LIGHTING_PRESETS.cave_shaft.nadir.clone() },
      uFogColor: { value: LIGHTING_PRESETS.cave_shaft.fogColor.clone() },
      uFogDensity: { value: LIGHTING_PRESETS.cave_shaft.fogDensity },
      uShaftOrigin: { value: new THREE.Vector3(-4.6, 8.6, -7.8) },
      uShaftDir: { value: new THREE.Vector3(0.23, -0.92, 0.31).normalize() },
      uShaftRadius: { value: 1.55 },
      uShaftStrength: { value: 1.35 },
      uIridescence: { value: 0.45 },
      uSheenStrength: { value: 1.15 },
      uDustAmount: { value: 0.32 },
      uDensityScale: { value: 1.0 },
      uThicknessScale: { value: 1.0 },
      uWindAmp: { value: 0.55 }
    };

    this.materials = {
      dome: createTerritoryDomeMaterial(this.sharedUniforms),
      substrate: createTerritorySubstrateMaterial(this.sharedUniforms),
      strand: createSilkStrandMaterial(this.sharedUniforms),
      sac: createEggSacMaterial(this.sharedUniforms),
      spider: createSpiderMaterial(this.sharedUniforms),
      shaft: createVolumetricShaftMaterial(this.sharedUniforms),
      motes: createDustMotesMaterial(this.sharedUniforms)
    };

    // Sky/Cavern Atmosphere Dome
    this.domeMesh = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20), this.materials.dome);
    this.domeMesh.frustumCulled = false;
    this.root.add(this.domeMesh);

    this.substrateGroup = null;
    this.substrateMesh = null;
    this.zones = null;

    this.webGroup = new THREE.Group();
    this.root.add(this.webGroup);

    this.strandMesh = null;
    this.sacMesh = null;
    this.spiderMesh = null;
    this.showSpiders = true;

    this.shaftMesh = null;
    this.motesPoints = null;

    this.stats = { strands: 0, tris: 0, sacs: 0, anchorHits: 0 };
  }

  buildTerritory(seed = 1337, webParams = {}) {
    if (this.substrateGroup) {
      this.root.remove(this.substrateGroup);
      this.substrateMesh.geometry.dispose();
    }

    const built = buildSpiderTerritorySubstrate(seed, this.materials.substrate);
    this.substrateGroup = built.group;
    this.substrateMesh = built.substrateMesh;
    this.zones = built.zones;
    this.rayAccel = new SpatialRaycastAccelerator(this.substrateMesh, 1.8);
    this.root.add(this.substrateGroup);

    // Align volumetric light shaft to cave opening
    const shaftDir = new THREE.Vector3().subVectors(this.zones.cave.shaftTarget, this.zones.cave.shaftOrigin).normalize();
    this.sharedUniforms.uShaftOrigin.value.copy(this.zones.cave.shaftOrigin);
    this.sharedUniforms.uShaftDir.value.copy(shaftDir);

    this._buildAtmosphereEffects();
    this.rebuildWebs({ seed, ...webParams });
  }

  _buildAtmosphereEffects() {
    if (this.shaftMesh) {
      this.root.remove(this.shaftMesh);
      this.shaftMesh.geometry.dispose();
    }
    if (this.motesPoints) {
      this.root.remove(this.motesPoints);
      this.motesPoints.geometry.dispose();
    }

    // Volumetric sunbeam cone entering cave skylight
    const origin = this.zones.cave.shaftOrigin;
    const target = this.zones.cave.shaftTarget;
    const len = origin.distanceTo(target) + 2.0;
    const coneGeo = new THREE.CylinderGeometry(1.15, 3.65, len, 28, 1, true);
    this.shaftMesh = new THREE.Mesh(coneGeo, this.materials.shaft);
    const mid = new THREE.Vector3().addVectors(origin, target).multiplyScalar(0.5);
    this.shaftMesh.position.copy(mid);
    const dir = new THREE.Vector3().subVectors(target, origin).normalize();
    this.shaftMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    this.root.add(this.shaftMesh);

    // Floating dust / spore motes
    const moteCount = 460;
    const pos = new Float32Array(moteCount * 3);
    const meta = new Float32Array(moteCount * 4);
    for (let i = 0; i < moteCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 24;
      pos[i * 3 + 1] = 0.4 + Math.random() * 6.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22;
      meta[i * 4] = 0.6 + Math.random() * 1.4;
      meta[i * 4 + 1] = Math.random();
      meta[i * 4 + 2] = 0.3 + Math.random() * 0.9;
      meta[i * 4 + 3] = 0.35 + Math.random() * 0.65;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mGeo.setAttribute('aMoteMeta', new THREE.BufferAttribute(meta, 4));
    this.motesPoints = new THREE.Points(mGeo, this.materials.motes);
    this.root.add(this.motesPoints);
  }

  rebuildWebs(params) {
    if (!this.substrateMesh) return;
    if (this.strandMesh) {
      this.webGroup.remove(this.strandMesh);
      this.strandMesh.geometry.dispose();
    }
    if (this.sacMesh) {
      this.webGroup.remove(this.sacMesh);
      this.sacMesh.geometry.dispose();
    }
    if (this.spiderMesh) {
      this.webGroup.remove(this.spiderMesh);
      this.spiderMesh.geometry.dispose();
    }

    const result = generateProceduralWebs({
      substrateMesh: this.substrateMesh,
      accel: this.rayAccel,
      zones: this.zones,
      seed: params.seed ?? 1337,
      tension: params.tension ?? 0.68,
      density: params.density ?? 1.0,
      enabledTypes: params.enabledTypes
    });

    this.strandMesh = new THREE.Mesh(result.strandGeo, this.materials.strand);
    this.strandMesh.renderOrder = 3;
    this.strandMesh.frustumCulled = false;

    this.sacMesh = new THREE.Mesh(result.sacGeo, this.materials.sac);
    this.sacMesh.renderOrder = 1;
    this.sacMesh.frustumCulled = false;

    this.spiderMesh = new THREE.Mesh(result.spiderGeo, this.materials.spider);
    this.spiderMesh.renderOrder = 2;
    this.spiderMesh.frustumCulled = false;
    this.spiderMesh.visible = this.showSpiders;

    this.webGroup.add(this.sacMesh, this.spiderMesh, this.strandMesh);
    const triCount = Math.round((result.strandGeo.index ? result.strandGeo.index.count : 0) / 3);
    this.stats = { ...result.stats, tris: triCount };
  }

  setSpidersVisible(visible) {
    this.showSpiders = Boolean(visible);
    if (this.spiderMesh) this.spiderMesh.visible = this.showSpiders;
  }

  applyLightingPreset(key) {
    const p = LIGHTING_PRESETS[key] || LIGHTING_PRESETS.cave_shaft;
    this.sharedUniforms.uSunDir.value.copy(p.sunDir);
    this.sharedUniforms.uSunColor.value.copy(p.sunColor);
    this.sharedUniforms.uSkyColor.value.copy(p.skyColor);
    this.sharedUniforms.uGroundColor.value.copy(p.groundColor);
    this.sharedUniforms.uZenithColor.value.copy(p.zenith);
    this.sharedUniforms.uHorizonColor.value.copy(p.horizon);
    this.sharedUniforms.uNadirColor.value.copy(p.nadir);
    this.sharedUniforms.uFogColor.value.copy(p.fogColor);
    this.sharedUniforms.uFogDensity.value = p.fogDensity;
    this.sharedUniforms.uShaftStrength.value = p.shaftStrength;
  }

  update(elapsed) {
    this.sharedUniforms.uTime.value = elapsed;
  }
}
