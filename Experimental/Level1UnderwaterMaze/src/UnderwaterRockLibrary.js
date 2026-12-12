import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createRock2Layer,
  createRock2Generator,
  buildRock2SplinePresetKnots,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';
import {
  buildUnderwaterCaveSystemGeometry,
  buildMarineSeaArchGeometry
} from './UnderwaterCaveGenerator.js?v=9';

/**
 * Complete Underwater Rock Formation 2.0 Geological Library (v9):
 * Includes all major Rock 2.0 formation families adapted for submarine geology:
 * - Proper Cliffs: Curved S-Spline Canyon Cliff Walls, Overhang Sea-Cliffs, Terraced Mesas, Promontory Prows
 * - Proper Boulders: Angular Granite Megaliths, Varied Mixed Boulder Ridges, Smooth Marine Batholith Cobbles, Talus Scree Fans
 * - Marine Structural Formations: Tilted Limestone Hogbacks, Karst Sea-Stack Spires, Basalt Hex Terraces,
 *   Submarine Hoodoo Pillars, Balanced Caprock Pedestals
 * - Plus 2 thick Pure-SDF Sea Arches (zero spiderwebs) & 5 Distinct Continuous ~100m Cave Systems
 */

const MARINE_BEDDING_STACK = [
  {
    id: 'uw-marine-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.62,
      strataStrength: 0.66,
      strataFreq: 4.0,
      cragRoughness: 0.42,
      microGrain: 0.28,
      edgeSoften: 0.22,
      strataTiltDeg: 8,
      patinaStrength: 0.34,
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
      strataStrength: 0.50,
      strataFreq: 3.4,
      cragRoughness: 0.50,
      microGrain: 0.30,
      edgeSoften: 0.20,
      strataTiltDeg: 12,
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
    // =========================================================================
    // A. PROPER CLIFFS (CURVED WALLS, OVERHANGS, TERRACED MESAS, HEADLAND PROWS)
    // =========================================================================
    {
      key: 'canyonCliffWallA',
      label: 'Curved Canyon Cliff Headwall (Spline)',
      resolution: 44,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Curved Canyon Cliff Wall',
        meshResolution: 40,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Curved Marine Headwall (3D Spline)',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 7042,
            width: 3.6,
            height: 7.4,
            length: 3.4,
            cliffProfile: 'vertical',
            facetCount: 11,
            roundness: 0.16,
            batterTaper: 0.16,
            basalUndercut: 0.0,
            generator: createRock2Generator('spline', {
              splinePreset: 'arc',
              knots: [
                { x: -6.2, y: 0.0, z:  1.4, scale: 0.94 },
                { x: -2.1, y: 0.2, z: -1.1, scale: 1.08 },
                { x:  2.1, y: 0.1, z: -1.1, scale: 1.06 },
                { x:  6.2, y: 0.0, z:  1.4, scale: 0.92 }
              ],
              count: 6,
              alignToTangent: 1,
              spacingJitter: 0.10,
              shapeVariety: 0.72,
              heightVariation: 0.18,
              scaleVariation: 0.12,
              intraBlend: 0.34,
              uniqueSeeds: 1
            })
          }),
          createRock2Layer('big_boulder', {
            name: 'Cliff Toe Buttress Boulder',
            combineMode: 'smooth_union',
            blendRadius: 0.45,
            stoneTone: 'cobble',
            seed: 2188,
            posX: -1.8,
            posY: -0.2,
            posZ: 1.6,
            yawDeg: 22,
            width: 4.2,
            height: 3.2,
            length: 3.5,
            boulderStyle: 'angular',
            roundness: 0.24,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'canyonCliffWallB',
      label: 'Winding Overhang Canyon Escarpment (S-Spline)',
      resolution: 44,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Winding S-Curve Overhang Marine Cliff',
        meshResolution: 40,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'S-Curve Overhang Sea-Cliff',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 7315,
            width: 3.5,
            height: 7.2,
            length: 3.2,
            cliffProfile: 'overhang',
            roundness: 0.14,
            overhangLean: 0.22,
            batterTaper: 0.12,
            basalUndercut: 0.04,
            generator: createRock2Generator('spline', {
              splinePreset: 'scurve',
              knots: buildRock2SplinePresetKnots('scurve', 12.6, 2.6),
              count: 7,
              alignToTangent: 1,
              spacingJitter: 0.08,
              shapeVariety: 0.74,
              heightVariation: 0.20,
              intraBlend: 0.36,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'mesaTerraceCliff',
      label: 'Flat-Capped Karst Mesa & Slab Terrace Cliff',
      resolution: 40,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Stratified Marine Mesa Cliff',
        meshResolution: 40,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Primary Mesa Buttress',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 7411,
            width: 8.6,
            height: 7.4,
            length: 6.2,
            cliffProfile: 'mesa',
            facetCount: 12,
            roundness: 0.16,
            batterTaper: 0.24,
            crestSlope: 0.06
          }),
          createRock2Layer('cliff_block', {
            name: 'Flanking Rampart Step',
            combineMode: 'smooth_union',
            blendRadius: 0.55,
            stoneTone: 'granite',
            seed: 7429,
            posX: 4.4,
            posY: -0.2,
            posZ: 1.4,
            yawDeg: -26,
            width: 5.8,
            height: 5.2,
            length: 4.6,
            cliffProfile: 'rampart',
            roundness: 0.18,
            batterTaper: 0.28
          }),
          createRock2Layer('rock_slab', {
            name: 'Overhanging Strata Cap Plate',
            combineMode: 'smooth_union',
            blendRadius: 0.35,
            stoneTone: 'cobble',
            seed: 7443,
            posX: -0.8,
            posY: 5.8,
            posZ: 0.6,
            yawDeg: 10,
            width: 7.2,
            height: 1.5,
            length: 5.2,
            planShape: 'plate',
            dipAngleDeg: 8,
            roundness: 0.16,
            edgeTaper: 0.20
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'promontoryProwCliff',
      label: 'Angular Headland Promontory & Yardang Cliff',
      resolution: 40,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Promontory Cliff Prow',
        meshResolution: 40,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Angular Promontory Prow',
            combineMode: 'union',
            stoneTone: 'granite',
            seed: 7501,
            width: 6.8,
            height: 8.2,
            length: 6.4,
            cliffProfile: 'prow',
            prowWedge: 0.36,
            roundness: 0.14,
            overhangLean: 0.16,
            batterTaper: 0.18
          }),
          createRock2Layer('cliff_block', {
            name: 'Current-Carved Yardang Shoulder',
            combineMode: 'smooth_union',
            blendRadius: 0.50,
            stoneTone: 'cobble',
            seed: 7519,
            posX: 3.4,
            posY: -0.2,
            posZ: -1.6,
            yawDeg: -24,
            width: 4.2,
            height: 5.6,
            length: 5.8,
            cliffProfile: 'yardang_fin',
            basalUndercut: 0.12,
            overhangLean: 0.18,
            roundness: 0.18
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },

    // =========================================================================
    // B. STRIKE RIDGES, SEA STACKS, BASALT COLONNADES, HOODOOS & PEDESTALS
    // =========================================================================
    {
      key: 'tiltedMarineHogbackA',
      label: 'Tilted Limestone Reef Hogback Ridge',
      resolution: 40,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Tilted Marine Limestone Hogback',
        meshResolution: 40,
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
            blendRadius: 0.65,
            stoneTone: 'cobble',
            seed: 6119,
            posX: 2.2,
            posY: -0.3,
            posZ: 1.5,
            yawDeg: 18,
            width: 5.6,
            height: 4.2,
            length: 4.6,
            boulderStyle: 'subrounded',
            facetCount: 11,
            roundness: 0.30,
            angularity: 0.26,
            taper: 0.32,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'karstSpireCluster',
      label: 'Clustered Marine Sea-Stack Spires',
      resolution: 40,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Clustered Marine Sea-Stack Spires',
        meshResolution: 40,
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
            roundness: 0.24,
            taper: 0.58,
            buttressRibs: 4,
            fluteDepth: 0.26,
            twistDeg: 14,
            bendX: 0.12,
            flatCap: 0.02
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Cathedral Organ Flanking Spire',
            combineMode: 'smooth_union',
            blendRadius: 0.60,
            stoneTone: 'cobble',
            seed: 6318,
            posX: 2.8,
            posY: -0.3,
            posZ: 1.2,
            yawDeg: 34,
            width: 3.4,
            height: 7.4,
            length: 3.2,
            spireStyle: 'cathedral_organ',
            buttressRibs: 3,
            fluteDepth: 0.18,
            roundness: 0.22,
            taper: 0.60,
            bendX: -0.14,
            flatCap: 0.02
          }),
          createRock2Layer('cliff_block', {
            name: 'Craggy Bedrock Reef Base',
            combineMode: 'smooth_union',
            blendRadius: 0.70,
            stoneTone: 'granite',
            seed: 6329,
            posY: -0.5,
            width: 7.4,
            height: 3.6,
            length: 6.4,
            cliffProfile: 'rampart',
            roundness: 0.22,
            batterTaper: 0.34
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'marineBasaltTerrace',
      label: 'Submarine Stepped Basalt Colonnade Terrace',
      resolution: 40,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Volcanic Basalt Colonnade',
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
              cellSpacing: 1.10,
              terraceSteps: 5,
              terraceDrop: 0.72,
              radialLeanDeg: 4.5,
              shapeVariety: 0.40,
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
            width: 8.2,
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
      key: 'marineHoodooCluster',
      label: 'Submarine Turret & Totem Hoodoo Cluster',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Karst Hoodoo Pillars',
        meshResolution: 38,
        layers: [
          createRock2Layer('hoodoo_column', {
            name: 'Primary Turret Hoodoo Pillar',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6450,
            width: 2.6,
            height: 7.4,
            length: 2.5,
            hoodooStyle: 'turret',
            ringCount: 5,
            ringSwell: 0.22,
            neckPinch: 0.28,
            capSize: 1.12,
            basalApron: 0.48,
            roundness: 0.26,
            generator: createRock2Generator('spline', {
              splinePreset: 'arc',
              knots: buildRock2SplinePresetKnots('arc', 8.5, 1.8),
              count: 4,
              alignToTangent: 1,
              spacingJitter: 0.14,
              shapeVariety: 0.78,
              heightVariation: 0.22,
              scaleVariation: 0.14,
              intraBlend: 0.28,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'marinePedestalStack',
      label: 'Wave-Undercut Submarine Pedestal Caprock',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Marine Balanced Caprock Stack',
        meshResolution: 38,
        layers: [
          createRock2Layer('pedestal_rock', {
            name: 'Wave-Undercut Mushroom Stack',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 4729,
            width: 4.4,
            height: 6.4,
            length: 4.0,
            pedestalStyle: 'caprock_table',
            stemHeightRatio: 0.48,
            neckWidth: 0.44,
            capOverhang: 1.24,
            capTiltDeg: 10,
            plinthFlare: 0.48,
            roundness: 0.24
          }),
          createRock2Layer('big_boulder', {
            name: 'Anchored Plinth Erratic',
            combineMode: 'smooth_union',
            blendRadius: 0.45,
            stoneTone: 'granite',
            seed: 4741,
            posX: 2.8,
            posY: -0.2,
            posZ: 1.0,
            width: 3.8,
            height: 2.8,
            length: 3.4,
            boulderStyle: 'angular',
            roundness: 0.24,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },

    // =========================================================================
    // C. PROPER BOULDERS (MEGALITHS, MIXED BOULDER ARRAYS, SMOOTH COBBLES, TALUS)
    // =========================================================================
    {
      key: 'megalithBoulder',
      label: 'Angular Megalith & Prow Boulders',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Angular Megalith Boulder Pair',
        meshResolution: 38,
        layers: [
          createRock2Layer('big_boulder', {
            name: 'Primary Granite Megalith',
            combineMode: 'union',
            stoneTone: 'granite',
            seed: 2104,
            width: 5.4,
            height: 4.2,
            length: 4.6,
            boulderStyle: 'angular',
            facetCount: 12,
            roundness: 0.22,
            angularity: 0.24,
            flatBottom: 0.20
          }),
          createRock2Layer('big_boulder', {
            name: 'Companion Climbing Prow Boulder',
            combineMode: 'smooth_union',
            blendRadius: 0.42,
            stoneTone: 'cobble',
            seed: 2149,
            posX: 3.4,
            posY: -0.2,
            posZ: 1.4,
            yawDeg: 32,
            width: 3.8,
            height: 3.0,
            length: 3.4,
            boulderStyle: 'prow',
            overhangProw: 0.26,
            roundness: 0.24,
            flatBottom: 0.20
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'variedBoulderField',
      label: 'Mixed Submarine Boulder Ridge (Array)',
      resolution: 44,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Varied Submarine Boulder Ridge',
        meshResolution: 44,
        layers: [
          createRock2Layer('big_boulder', {
            name: 'Mixed Reef Boulder Line',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 2410,
            width: 3.4,
            height: 2.8,
            length: 3.0,
            boulderStyle: 'angular',
            roundness: 0.26,
            flatBottom: 0.22,
            generator: createRock2Generator('array', {
              arrayMode: 'line',
              startX: -3.8, startY: 0.0, startZ: 0.8,
              endX: 3.8, endY: 0.0, endZ: -0.8,
              countX: 4,
              rockPoolMode: 'mixed_boulders',
              shapeVariety: 0.88,
              aspectVariation: 0.34,
              scaleMin: 0.78,
              scaleMax: 1.32,
              spacingJitter: 0.30,
              lateralJitter: 0.32,
              yawJitterDeg: 180,
              tiltJitterDeg: 12,
              intraBlend: 0.0,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'smoothReefCobbles',
      label: 'Water-Worn Batholith Dome & Smooth Cobbles',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Smooth Water-Worn Marine Cobble Cluster',
        meshResolution: 38,
        layers: [
          createRock2Layer('smooth_rock', {
            name: 'Batholith Reef Dome',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 3318,
            width: 5.2,
            height: 3.2,
            length: 4.2,
            smoothStyle: 'dome',
            roundness: 0.86,
            softFacets: 0.20,
            flatBottom: 0.25
          }),
          createRock2Layer('smooth_rock', {
            name: 'Current-Polished River Cobble Bed',
            combineMode: 'union',
            stoneTone: 'granite',
            seed: 3364,
            posX: 1.4,
            posY: -0.1,
            posZ: 1.8,
            width: 2.2,
            height: 1.4,
            length: 1.9,
            smoothStyle: 'cobble',
            roundness: 0.88,
            flatBottom: 0.25,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 6,
              outerRadius: 4.2,
              fanSpreadDeg: 280,
              pileHeight: 0.38,
              scaleMin: 0.68,
              scaleMax: 1.25,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'reefTalusCluster',
      label: 'Basal Reef Talus & Scree Apron',
      resolution: 36,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Marine Reef Boulder & Talus Apron',
        meshResolution: 36,
        layers: [
          createRock2Layer('big_boulder', {
            name: 'Anchor Blocky Reef Monolith',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6702,
            width: 4.6,
            height: 3.4,
            length: 4.0,
            boulderStyle: 'blocky',
            facetCount: 11,
            roundness: 0.22,
            angularity: 0.24,
            flatBottom: 0.18
          }),
          createRock2Layer('small_rock', {
            name: 'Scattered Basal Reef Cobbles',
            combineMode: 'union',
            stoneTone: 'clay',
            seed: 6719,
            posX: 0.6,
            posY: -0.1,
            posZ: 0.8,
            width: 1.55,
            height: 1.05,
            length: 1.35,
            clastStyle: 'angular',
            facetCount: 9,
            roundness: 0.34,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 10,
              outerRadius: 4.8,
              fanSpreadDeg: 280,
              pileHeight: 0.42,
              radialScaleFalloff: 0.35,
              scaleMin: 0.65,
              scaleMax: 1.50,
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
      onProgress(`Sculpting Rock 2.0 Marine Geology · ${sp.label} (${i + 1}/${specs.length})`, (i / specs.length) * 0.46);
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
      onProgress(`Dual-Contouring Solid Marine Arch · ${av.label} (${i + 1}/2)`, 0.48 + i * 0.06);
    }
    await yieldFrame();
    built[av.key] = buildMarineSeaArchGeometry(av.variant, seed + i * 73);
  }

  const caveVariants = [
    { key: 'caveCathedral', variant: 'cathedral', label: 'Phreatic Cathedral Tunnel' },
    { key: 'caveForked',    variant: 'forked',    label: 'Bifurcated Double-Tunnel & Pillar' },
    { key: 'caveCenote',    variant: 'cenote',    label: 'Sunken Cenote Rotunda & Sky-Well' },
    { key: 'caveLabyrinth', variant: 'labyrinth', label: 'Zig-Zag Squeeze & Surge Grottoes' },
    { key: 'caveColumnar',  variant: 'columnar',  label: 'Hypostyle Pillared Karst Hall' }
  ];

  for (let i = 0; i < caveVariants.length; i++) {
    const cv = caveVariants[i];
    if (onProgress) {
      onProgress(`Dual-Contouring 100m Cave · ${cv.label} (${i + 1}/5)`, 0.60 + (i / 5) * 0.28);
    }
    await yieldFrame();
    built[cv.key] = buildUnderwaterCaveSystemGeometry(cv.variant, seed + i * 131);
  }

  cachedUnderwaterLib = built;
  return cachedUnderwaterLib;
}
