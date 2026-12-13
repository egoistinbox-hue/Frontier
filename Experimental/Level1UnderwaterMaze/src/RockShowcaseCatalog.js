import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  ROCK2_STARTER_STACKS,
  createDefaultRock2Document,
  createRock2Layer,
  getRock2WeatheringPreset,
  buildRock2WeatheringPresetLayers,
  createDefaultRock2WeatheringSim,
  stepRock2WeatheringSimulation,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';

/**
 * 16 Completely Unique, Zero-Repetition Rock Formation 2.0 Showcase Exhibits (v14).
 * Each exhibit is individually sculpted via Sparse-Brick QEF Dual-Contouring.
 */
export const SHOWCASE_EXHIBITS = [
  {
    id: 'cracked-monolith',
    code: '01',
    name: 'Cracked Granite Monolith',
    badge: 'VORONOI FISSURES',
    recipe: 'Angular Granite Monolith · 3D Stress Fissures & Splinters',
    resolution: 66,
    taubinPasses: 1,
    groundToFloor: true,
    targetSpan: 9.2,
    camYawDeg: 38,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-big-boulder');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Hero Granite Monolith',
          stoneTone: 'granite',
          seed: 2104 + (seed % 97),
          width: 5.4,
          height: 4.8,
          length: 5.0,
          boulderStyle: 'angular',
          facetCount: 12,
          roundness: 0.22,
          angularity: 0.24
        })
      ];
      const preset = getRock2WeatheringPreset('cracked_monolith');
      doc.weatheringPresetId = preset.id;
      doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
      doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
      stepRock2WeatheringSimulation(doc.weatheringSim, 0);
      return doc;
    }
  },
  {
    id: 'onion-exfoliation',
    code: '02',
    name: '360° Onion-Skin Exfoliation',
    badge: 'SPHEROIDAL SPALLING',
    recipe: 'Granite Dome · Multi-Shell Curved Delamination & Corestone',
    resolution: 76,
    taubinPasses: 1,
    groundToFloor: true,
    targetSpan: 9.4,
    camYawDeg: 42,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-smooth-rock');
      doc.layers = [
        createRock2Layer('smooth_rock', {
          name: 'Granite Exfoliation Dome',
          stoneTone: 'sandstone',
          seed: 4107 + (seed % 89),
          width: 5.8,
          height: 4.9,
          length: 5.4,
          smoothStyle: 'dome',
          roundness: 0.88,
          softFacets: 0.14,
          flatBottom: 0.65
        })
      ];
      const preset = getRock2WeatheringPreset('onion_exfoliation');
      doc.weatheringPresetId = preset.id;
      doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
      doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
      stepRock2WeatheringSimulation(doc.weatheringSim, 0);
      return doc;
    }
  },
  {
    id: 'thermal-crazing',
    code: '03',
    name: 'Thermal 90° Crazed Redrock',
    badge: 'THERMAL SHOCK',
    recipe: 'Redrock Megalith · High-Contrast Thermal Shatter Fins',
    resolution: 78,
    taubinPasses: 1,
    groundToFloor: true,
    targetSpan: 9.2,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-big-boulder');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Desert Redrock Monolith',
          stoneTone: 'redrock',
          seed: 2104 + (seed % 73),
          width: 5.4,
          height: 4.8,
          length: 5.0,
          boulderStyle: 'angular',
          facetCount: 12,
          roundness: 0.22
        })
      ];
      const preset = getRock2WeatheringPreset('thermal_90_fin');
      doc.weatheringPresetId = preset.id;
      doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
      doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
      stepRock2WeatheringSimulation(doc.weatheringSim, 0);
      return doc;
    }
  },
  {
    id: 'karst-tafoni-karren',
    code: '04',
    name: 'Karst Tafoni & Rain Flutes',
    badge: 'DISSOLUTION + ALVEOLI',
    recipe: 'Limestone Outcrop · Honeycomb Tafoni Caves & Rillenkarren',
    resolution: 76,
    taubinPasses: 1,
    groundToFloor: true,
    targetSpan: 9.2,
    camYawDeg: 40,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-big-boulder');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Carbonate Limestone Block',
          stoneTone: 'limestone',
          seed: 2104 + (seed % 67),
          width: 5.4,
          height: 4.8,
          length: 5.0,
          boulderStyle: 'blocky',
          facetCount: 12,
          roundness: 0.24
        })
      ];
      const preset = getRock2WeatheringPreset('karst_tafoni_karren');
      doc.weatheringPresetId = preset.id;
      doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
      doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
      stepRock2WeatheringSimulation(doc.weatheringSim, 0);
      return doc;
    }
  },
  {
    id: 'cleaved-jigsaw-fault',
    code: '05',
    name: 'Cleaved Jigsaw Fault Monolith',
    badge: '3D NORMAL FAULT',
    recipe: 'Sierra Granite · Inclined Jigsaw Fault Displacement & Lip Chamfer',
    resolution: 72,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 9.6,
    camYawDeg: 28,
    camPitchDeg: 18,
    starterId: 'stack-cleaved-jigsaw-monolith',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'conjugate-shear-cliff',
    code: '06',
    name: 'Conjugate X-Shear Fault Cliff',
    badge: 'MOHR-COULOMB SHEAR',
    recipe: 'Sandstone Escarpment · Conjugate X-Shear Fault Plane Pair',
    resolution: 68,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 10.6,
    camYawDeg: 24,
    camPitchDeg: 16,
    starterId: 'stack-conjugate-fault-cliff',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'boolean-sculpt-monolith',
    code: '07',
    name: 'Boolean Portal & Sculpted Monolith',
    badge: 'BOOLEAN + SCULPT',
    recipe: 'Sandstone Cliff + Subtractive Cavern Portal + Chamfer Notch + Sculpt Dabs',
    resolution: 68,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 10.2,
    camYawDeg: 26,
    camPitchDeg: 18,
    starterId: 'stack-live-boolean-sculpt',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'moab-sandstone-arch',
    code: '08',
    name: 'Moab Sandstone Natural Arch',
    badge: '3D ARCH SPLINE',
    recipe: 'Entrada Sandstone Arch Span · Buttressed Piers + Scree Ring',
    resolution: 76,
    taubinPasses: 1,
    groundToFloor: true,
    targetSpan: 11.4,
    camYawDeg: 22,
    camPitchDeg: 15,
    buildDoc: (seed) => {
      const starter = ROCK2_STARTER_STACKS.find((s) => s.id === 'stack-sandstone-arch');
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = starter.buildLayers();
      const archLayer = doc.layers[0];
      if (archLayer && archLayer.params) {
        archLayer.params.width = 2.85;
        archLayer.params.height = 2.35;
        archLayer.params.length = 2.75;
        if (archLayer.params.generator) {
          archLayer.params.generator.count = 14;
          archLayer.params.generator.archCrownThin = 0.06;
          archLayer.params.generator.archPierFlare = 0.52;
          archLayer.params.generator.archBeddingBlend = 0.62;
          archLayer.params.generator.intraBlend = 0.48;
        }
      }
      if (seed !== 4107) {
        doc.layers.forEach((l, idx) => {
          if (l.params && typeof l.params.seed === 'number') l.params.seed += (seed % 997) + idx * 13;
        });
      }
      return doc;
    }
  },
  {
    id: 'curved-canyon-cliff',
    code: '09',
    name: 'Curved Canyon Cliff + Talus Fan',
    badge: '3D SPLINE CLIFF',
    recipe: 'Curved Canyon Headwall + Buttress Boulder + Basal Talus Fan',
    resolution: 64,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 11.4,
    camYawDeg: 28,
    camPitchDeg: 18,
    starterId: 'stack-cliff-outcrop',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'winding-scurve-cliff',
    code: '10',
    name: 'Winding S-Curve Escarpment',
    badge: 'S-SPLINE OVERHANG',
    recipe: 'Red-Slate Overhang Sea-Cliff · S-Curve Spline Sweep',
    resolution: 64,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 11.4,
    camYawDeg: 32,
    camPitchDeg: 18,
    starterId: 'stack-canyon-swall',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'basalt-colonnade',
    code: '11',
    name: 'Giant’s Causeway Basalt Wall',
    badge: 'HEX + BALL-SOCKET',
    recipe: 'Organ-Pipe Basalt Cliff + Hexagonal Stepping-Stone Terrace',
    resolution: 64,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 11.2,
    camYawDeg: 30,
    camPitchDeg: 20,
    starterId: 'stack-basalt-colonnade',
    weatheringId: 'plain'
  },
  {
    id: 'linear-dike-hogback',
    code: '12',
    name: 'Volcanic Dike & Hogback Fins',
    badge: 'STRIKE RIDGE',
    recipe: 'Shiprock Igneous Dike Spine + Parallel Tilted Sandstone Hogbacks',
    resolution: 64,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 11.6,
    camYawDeg: 40,
    camPitchDeg: 20,
    starterId: 'stack-linear-dike-fins',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'bryce-hoodoo-amphitheater',
    code: '13',
    name: 'Bryce Hoodoo Amphitheater',
    badge: 'HOODOO COLONNADE',
    recipe: 'Bryce Coral Hoodoo Spline + Cathedral Organ Spire Sentinel',
    resolution: 60,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 11.2,
    camYawDeg: 24,
    camPitchDeg: 16,
    starterId: 'stack-bryce-hoodoos',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'pedestal-yardang',
    code: '14',
    name: 'Balanced Caprock & Yardang Fin',
    badge: 'PEDESTAL + YARDANG',
    recipe: 'Balanced Sandstone Mushroom Caprock + Wind-Carved Yardang Prow',
    resolution: 66,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 10.6,
    camYawDeg: 28,
    camPitchDeg: 16,
    starterId: 'stack-pedestal-outcrop',
    weatheringId: 'basic_weathering'
  },
  {
    id: 'crystal-geode',
    code: '15',
    name: 'Amethyst & Quartz Geode Spray',
    badge: 'CRYSTAL HABIT',
    recipe: 'Obsidian Matrix + Radiating Hexagonal Amethyst & Selenite Prisms',
    resolution: 68,
    taubinPasses: 0,
    groundToFloor: true,
    targetSpan: 9.8,
    camYawDeg: 36,
    camPitchDeg: 22,
    starterId: 'stack-crystal-cluster',
    weatheringId: 'plain'
  },
  {
    id: 'sky-citadel-orbit',
    code: '16',
    name: 'Floating Citadel & Orbital Shards',
    badge: '3D ORBIT CLOUD',
    recipe: 'Levitating Granite Sky Island + Orbital Asteroid Debris Halo',
    resolution: 62,
    taubinPasses: 0,
    groundToFloor: false,
    targetSpan: 11.4,
    camYawDeg: 34,
    camPitchDeg: 16,
    starterId: 'stack-sky-orbit-cloud',
    weatheringId: 'basic_weathering'
  }
];

function buildDocumentForExhibit(spec, seed) {
  if (typeof spec.buildDoc === 'function') {
    return spec.buildDoc(seed);
  }
  const starter = ROCK2_STARTER_STACKS.find((s) => s.id === spec.starterId) || ROCK2_STARTER_STACKS[0];
  const doc = createDefaultRock2Document(starter.id);
  doc.layers = starter.buildLayers();
  if (seed !== 4107) {
    const delta = (seed % 997) + 17;
    doc.layers.forEach((l, idx) => {
      if (l.params && typeof l.params.seed === 'number') l.params.seed += delta + idx * 13;
    });
  }
  if (spec.weatheringId && spec.weatheringId !== 'plain') {
    const preset = getRock2WeatheringPreset(spec.weatheringId);
    doc.weatheringPresetId = preset.id;
    doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
    doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
    stepRock2WeatheringSimulation(doc.weatheringSim, 0);
  }
  return doc;
}

export function bakeExhibitBufferGeometry(spec, seed = 4107) {
  const doc = buildDocumentForExhibit(spec, seed);
  const compiled = compileRock2Stack(doc);
  const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
    resolution: spec.resolution,
    taubinPasses: spec.taubinPasses
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));

  const vertCount = mesh.positions.length / 3;
  const aoAttr = new Float32Array(vertCount);
  if (mesh.colors && mesh.colors.length >= vertCount * 4) {
    for (let i = 0; i < vertCount; i++) {
      aoAttr[i] = mesh.colors[i * 4];
    }
  } else {
    aoAttr.fill(0.9);
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(aoAttr, 1));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();

  const bb = geo.boundingBox;
  if (bb) {
    const sizeX = Math.max(0.1, bb.max.x - bb.min.x);
    const sizeY = Math.max(0.1, bb.max.y - bb.min.y);
    const sizeZ = Math.max(0.1, bb.max.z - bb.min.z);
    const maxSpan = Math.max(sizeX, sizeY, sizeZ);
    const scale = (spec.targetSpan || 9.6) / maxSpan;
    const cx = 0.5 * (bb.min.x + bb.max.x);
    const cz = 0.5 * (bb.min.z + bb.max.z);
    const yOff = spec.groundToFloor ? -bb.min.y : (-bb.min.y + 1.4);
    geo.translate(-cx, yOff, -cz);
    geo.scale(scale, scale, scale);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles: sdfStats.triangles,
    bakeMs: sdfStats.bakeMs
  };
}
