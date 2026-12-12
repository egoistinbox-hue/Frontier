import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createRock2Layer,
  createRock2Generator,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';
import {
  buildUnderwaterCaveSystemGeometry,
  buildMarineSeaArchGeometry
} from './UnderwaterCaveGenerator.js?v=8';

/**
 * Custom Underwater Rock Formation 2.0 Geological Library (v6)
 * - Genuine sculpted marine geology: tilted limestone hogback ridges, clustered karst sea-stack spires,
 *   submarine stepped basalt terraces, wall-anchored sea arches, and reef talus aprons.
 * - Zero beveled-box cliff loaves, zero dry-land thermal/frost cracks, zero dimpled cushions.
 * - Paired with 3 full 100m Pure-SDF Continuous Underwater Cave Systems (`cathedral`, `forked`, `cenote`).
 */

const MARINE_BEDDING_STACK = [
  {
    id: 'uw-marine-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.64,
      strataStrength: 0.68,
      strataFreq: 4.2,
      cragRoughness: 0.44,
      microGrain: 0.28,
      edgeSoften: 0.24,
      strataTiltDeg: 10,
      patinaStrength: 0.36,
      seed: 1903,
      simDriven: false
    }
  }
];

const MARINE_CRAG_STACK = [
  {
    id: 'uw-crag-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.56,
      strataStrength: 0.52,
      strataFreq: 3.6,
      cragRoughness: 0.52,
      microGrain: 0.30,
      edgeSoften: 0.20,
      strataTiltDeg: 14,
      patinaStrength: 0.32,
      seed: 2107,
      simDriven: false
    }
  }
];

function rock2MeshToBufferGeometry(baked) {
  const { mesh } = baked;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function createUnderwaterRock2Specs() {
  return [
    {
      key: 'tiltedMarineHogbackA',
      label: 'Tilted Limestone Reef Hogback Ridge',
      resolution: 48,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Tilted Marine Limestone Hogback',
        meshResolution: 42,
        layers: [
          createRock2Layer('linear_dike', {
            name: 'Tilted Limestone Strike Ridge',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6101,
            width: 11.5,
            height: 6.8,
            length: 4.4,
            linearStyle: 'hogback_flatiron',
            dipTiltDeg: 24,
            crestSharpness: 0.52,
            spineSegments: 4,
            crestUndulation: 0.34,
            wallTaper: 0.38,
            strikeBow: 0.24,
            basalUndercut: 0.0,
            roundness: 0.22
          }),
          createRock2Layer('big_boulder', {
            name: 'Asymmetric Reef Shoulder Buttress',
            combineMode: 'smooth_union',
            blendRadius: 0.72,
            stoneTone: 'cobble',
            seed: 6119,
            posX: 2.2,
            posY: -0.3,
            posZ: 1.5,
            yawDeg: 18,
            width: 5.8,
            height: 4.4,
            length: 4.8,
            boulderStyle: 'subrounded',
            facetCount: 11,
            roundness: 0.30,
            angularity: 0.26,
            taper: 0.32,
            flatBottom: 0.15
          }),
          createRock2Layer('big_boulder', {
            name: 'West Flank Outcrop Spur',
            combineMode: 'smooth_union',
            blendRadius: 0.68,
            stoneTone: 'granite',
            seed: 6133,
            posX: -3.2,
            posY: -0.2,
            posZ: -1.1,
            yawDeg: -24,
            width: 5.0,
            height: 3.8,
            length: 4.2,
            boulderStyle: 'angular',
            facetCount: 10,
            roundness: 0.26,
            taper: 0.28,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'tiltedMarineHogbackB',
      label: 'Curved Submarine Strike Escarpment',
      resolution: 46,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Curved Submarine Strike Escarpment',
        meshResolution: 42,
        layers: [
          createRock2Layer('linear_dike', {
            name: 'Curved Marine Bedrock Fin',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 6205,
            width: 11.0,
            height: 6.4,
            length: 4.2,
            linearStyle: 'strike_rib',
            dipTiltDeg: -20,
            crestSharpness: 0.46,
            spineSegments: 4,
            crestUndulation: 0.30,
            wallTaper: 0.34,
            strikeBow: -0.28,
            basalUndercut: 0.0,
            roundness: 0.24
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Secondary Crest Karst Horn',
            combineMode: 'smooth_union',
            blendRadius: 0.65,
            stoneTone: 'limestone',
            seed: 6221,
            posX: -1.6,
            posY: 0.0,
            posZ: 0.4,
            width: 4.6,
            height: 7.4,
            length: 4.2,
            spireStyle: 'horn',
            facetSides: 8,
            roundness: 0.28,
            taper: 0.56,
            buttressRibs: 3,
            bendX: 0.14,
            flatCap: 0.04
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'karstSpireCluster',
      label: 'Clustered Marine Sea-Stack Spires',
      resolution: 48,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Clustered Marine Sea-Stack Spires',
        meshResolution: 42,
        layers: [
          createRock2Layer('spire_pinnacle', {
            name: 'Primary Sea-Stack Horn',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6304,
            width: 4.4,
            height: 10.2,
            length: 4.1,
            spireStyle: 'karst_razor',
            facetSides: 8,
            roundness: 0.26,
            taper: 0.58,
            buttressRibs: 4,
            fluteDepth: 0.26,
            twistDeg: 14,
            bendX: 0.12,
            flatCap: 0.02
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Twin Flanking Reef Needle',
            combineMode: 'smooth_union',
            blendRadius: 0.68,
            stoneTone: 'cobble',
            seed: 6318,
            posX: 2.6,
            posY: -0.3,
            posZ: 1.2,
            yawDeg: 34,
            width: 3.4,
            height: 7.4,
            length: 3.2,
            spireStyle: 'horn',
            facetSides: 7,
            roundness: 0.28,
            taper: 0.60,
            bendX: -0.16,
            flatCap: 0.02
          }),
          createRock2Layer('big_boulder', {
            name: 'Broad Grounded Reef Plinth',
            combineMode: 'smooth_union',
            blendRadius: 0.85,
            stoneTone: 'cobble',
            seed: 6329,
            posY: -0.4,
            width: 8.4,
            height: 3.2,
            length: 7.6,
            boulderStyle: 'subrounded',
            facetCount: 12,
            roundness: 0.34,
            taper: 0.36,
            flatBottom: 0.12
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'marineBasaltTerrace',
      label: 'Submarine Stepped Basalt Terrace',
      resolution: 46,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Volcanic Basalt Colonnade Terrace',
        meshResolution: 40,
        layers: [
          createRock2Layer('basalt_column', {
            name: 'Stepped Marine Basalt Hex Pack',
            combineMode: 'union',
            stoneTone: 'basalt',
            seed: 6402,
            width: 1.35,
            height: 6.2,
            length: 1.35,
            basaltStyle: 'classic_hex',
            polygonSides: 6,
            irregularity: 0.14,
            edgeBevel: 0.16,
            capTilt: 0.16,
            generator: createRock2Generator('array', {
              arrayMode: 'hex',
              hexRings: 2,
              cellSpacing: 1.12,
              terraceSteps: 5,
              terraceDrop: 0.72,
              radialLeanDeg: 5.0,
              shapeVariety: 0.42,
              heightVariation: 0.16,
              scaleVariation: 0.08,
              yawJitterDeg: 10,
              tiltJitterDeg: 3,
              uniqueSeeds: 1
            })
          }),
          createRock2Layer('linear_dike', {
            name: 'Basalt Feeder Ridge',
            combineMode: 'smooth_union',
            blendRadius: 0.55,
            stoneTone: 'cobble',
            seed: 6419,
            posX: 0.4,
            posY: -0.3,
            posZ: -1.6,
            yawDeg: 12,
            width: 8.6,
            height: 4.4,
            length: 3.2,
            linearStyle: 'strike_rib',
            dipTiltDeg: 16,
            crestSharpness: 0.48,
            roundness: 0.24
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'reefTalusCluster',
      label: 'Wave-Sorted Marine Talus & Boulders',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Marine Reef Boulder & Talus Cluster',
        meshResolution: 38,
        layers: [
          createRock2Layer('big_boulder', {
            name: 'Primary Angular Reef Erratic',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6702,
            width: 4.8,
            height: 3.6,
            length: 4.3,
            boulderStyle: 'prow',
            facetCount: 11,
            roundness: 0.24,
            angularity: 0.26,
            overhangProw: 0.16,
            flatBottom: 0.18
          }),
          createRock2Layer('small_rock', {
            name: 'Scattered Basal Reef Cobbles',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 6719,
            posX: 0.5,
            posY: -0.1,
            posZ: 0.6,
            width: 1.55,
            height: 1.05,
            length: 1.35,
            clastStyle: 'pebble',
            facetCount: 9,
            roundness: 0.42,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 10,
              outerRadius: 4.8,
              fanSpreadDeg: 280,
              pileHeight: 0.42,
              radialScaleFalloff: 0.35,
              scaleMin: 0.65,
              scaleMax: 1.55,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'pillowLavaOutcrop',
      label: 'Submarine Pillow-Lava Ridge Outcrop',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Pillow-Lava & Dike Ridge',
        meshResolution: 38,
        layers: [
          createRock2Layer('linear_dike', {
            name: 'Submarine Basalt Strike Spine',
            combineMode: 'union',
            stoneTone: 'basalt',
            seed: 6805,
            width: 7.4,
            height: 3.8,
            length: 3.0,
            linearStyle: 'strike_rib',
            dipTiltDeg: 18,
            crestSharpness: 0.36,
            roundness: 0.34
          }),
          createRock2Layer('big_boulder', {
            name: 'Fused Pillow-Basalt Lobes',
            combineMode: 'smooth_union',
            blendRadius: 0.65,
            stoneTone: 'cobble',
            seed: 6822,
            posY: -0.2,
            width: 3.2,
            height: 2.2,
            length: 2.9,
            boulderStyle: 'subrounded',
            roundness: 0.46,
            flatBottom: 0.16,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 6,
              outerRadius: 3.8,
              fanSpreadDeg: 300,
              pileHeight: 0.55,
              scaleMin: 0.72,
              scaleMax: 1.32,
              intraBlend: 0.42,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    }
  ];
}

let cachedUnderwaterLib = null;

export async function buildUnderwaterRockLibraryAsync(seed = 4107, onProgress = null) {
  if (cachedUnderwaterLib && cachedUnderwaterLib.seed === seed) return cachedUnderwaterLib;

  const specs = createUnderwaterRock2Specs();
  const built = { seed };
  const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    if (onProgress) {
      onProgress(`Sculpting Rock 2.0 Marine Geology · ${sp.label} (${i + 1}/${specs.length})`, (i / specs.length) * 0.48);
    }
    await yieldFrame();
    const doc = sp.buildDoc();
    const compiled = compileRock2Stack(doc);
    const baked = bakeRock2StackQefMesh(compiled, {
      resolution: sp.resolution,
      taubinPasses: sp.taubinPasses
    });
    built[sp.key] = rock2MeshToBufferGeometry(baked);
  }

  const archVariants = [
    { key: 'sculptedSeaArchA', variant: 'flying_buttress', label: 'Pure-SDF Limestone Sea Arch' },
    { key: 'sculptedSeaArchB', variant: 'natural_bridge', label: 'Pure-SDF Natural Reef Bridge' }
  ];
  for (let i = 0; i < archVariants.length; i++) {
    const av = archVariants[i];
    if (onProgress) {
      onProgress(`Dual-Contouring Marine Arch · ${av.label} (${i + 1}/2)`, 0.50 + i * 0.07);
    }
    await yieldFrame();
    built[av.key] = buildMarineSeaArchGeometry(av.variant, seed + i * 73);
  }

  const caveVariants = [
    { key: 'caveCathedral', variant: 'cathedral', label: 'Continuous Cathedral Sea-Cave System' },
    { key: 'caveForked', variant: 'forked', label: 'Bifurcated Sea-Cave & Natural Pillar' },
    { key: 'caveCenote', variant: 'cenote', label: 'Skylit Cenote Grotto System' }
  ];

  for (let i = 0; i < caveVariants.length; i++) {
    const cv = caveVariants[i];
    if (onProgress) {
      onProgress(`Dual-Contouring 100m Pure-SDF Cave · ${cv.label} (${i + 1}/3)`, 0.65 + (i / 3) * 0.22);
    }
    await yieldFrame();
    built[cv.key] = buildUnderwaterCaveSystemGeometry(cv.variant, seed + i * 131);
  }

  cachedUnderwaterLib = built;
  return cachedUnderwaterLib;
}
