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
} from './UnderwaterCaveGenerator.js?v=13';

/**
 * Photorealistic Underwater Rock Formation 2.0 Geological Library (v11):
 * Pure submarine rock & mineral geology — crisp un-melted QEF facets (taubinPasses: 0),
 * high-relief sedimentary strata, crag roughness, and sheltered marine tafoni honeycomb pockets.
 * Zero desert hoodoos, mushroom pedestals, or soap-smooth blobs.
 */

const MARINE_BEDDING_STACK = [
  {
    id: 'uw-marine-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.84,
      strataStrength: 0.82,
      strataFreq: 5.0,
      cragRoughness: 0.72,
      microGrain: 0.46,
      edgeSoften: 0.04,
      strataTiltDeg: 6,
      patinaStrength: 0.56,
      seed: 1903,
      simDriven: false
    }
  }
];

const MARINE_OVERHANG_TAFONI_STACK = [
  {
    id: 'uw-overhang-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.82,
      strataStrength: 0.78,
      strataFreq: 4.6,
      cragRoughness: 0.74,
      microGrain: 0.45,
      edgeSoften: 0.04,
      strataTiltDeg: 10,
      patinaStrength: 0.54,
      seed: 2401,
      simDriven: false
    }
  },
  {
    id: 'uw-marine-tafoni',
    type: 'tafoni_honeycomb',
    enabled: true,
    params: {
      strength: 0.44,
      cavityScale: 1.35,
      cavityDepth: 0.68,
      shelterBias: 0.86,
      heightMin: 0.08,
      heightMax: 0.80,
      tier2Weight: 0.65,
      ribThickness: 1.40,
      stainStrength: 0.58,
      seed: 7309,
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
      strength: 0.84,
      strataStrength: 0.56,
      strataFreq: 3.8,
      cragRoughness: 0.78,
      microGrain: 0.48,
      edgeSoften: 0.03,
      strataTiltDeg: 14,
      patinaStrength: 0.54,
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
  if (geo.boundingBox && Math.abs(geo.boundingBox.min.y) > 1e-4) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();
  return geo;
}

export function createUnderwaterRock2Specs() {
  return [
    // =========================================================================
    // A. CRISP SUBMARINE CANYON CLIFFS, HORIZONTAL LEDGES & HEADLAND PROWS
    // =========================================================================
    {
      key: 'canyonCliffWallA',
      label: 'Curved Canyon Cliff Headwall (Spline)',
      resolution: 48,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Curved Canyon Cliff Wall',
        meshResolution: 48,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Curved Marine Headwall (3D Spline)',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 7042,
            width: 3.7,
            height: 7.6,
            length: 3.4,
            cliffProfile: 'vertical',
            facetCount: 10,
            roundness: 0.08,
            batterTaper: 0.14,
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
              shapeVariety: 0.76,
              heightVariation: 0.20,
              scaleVariation: 0.12,
              intraBlend: 0.28,
              uniqueSeeds: 1
            })
          }),
          createRock2Layer('big_boulder', {
            name: 'Cliff Toe Buttress Boulder',
            combineMode: 'smooth_union',
            blendRadius: 0.35,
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
            roundness: 0.12,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'canyonCliffWallB',
      label: 'Winding Overhang Escarpment (Tafoni Marine Cliff)',
      resolution: 48,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Winding S-Curve Overhang Marine Cliff',
        meshResolution: 48,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'S-Curve Buttressed Sea-Cliff',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 7315,
            width: 3.6,
            height: 7.4,
            length: 3.4,
            cliffProfile: 'rampart',
            roundness: 0.08,
            overhangLean: 0.04,
            batterTaper: 0.28,
            basalUndercut: 0.0,
            generator: createRock2Generator('spline', {
              splinePreset: 'scurve',
              knots: buildRock2SplinePresetKnots('scurve', 12.6, 2.6),
              count: 7,
              alignToTangent: 1,
              spacingJitter: 0.08,
              shapeVariety: 0.78,
              heightVariation: 0.22,
              intraBlend: 0.30,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_OVERHANG_TAFONI_STACK
      })
    },
    {
      key: 'mesaTerraceCliff',
      label: 'Stepped Karst Terrace & Slab Ledge Cliff',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Stratified Marine Mesa Cliff',
        meshResolution: 46,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Primary Mesa Buttress',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 7411,
            width: 8.8,
            height: 7.4,
            length: 6.2,
            cliffProfile: 'mesa',
            facetCount: 11,
            roundness: 0.08,
            batterTaper: 0.22,
            crestSlope: 0.04
          }),
          createRock2Layer('cliff_block', {
            name: 'Flanking Rampart Step',
            combineMode: 'smooth_union',
            blendRadius: 0.42,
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
            roundness: 0.08,
            batterTaper: 0.24
          }),
          createRock2Layer('rock_slab', {
            name: 'Overhanging Strata Cap Plate',
            combineMode: 'smooth_union',
            blendRadius: 0.26,
            stoneTone: 'cobble',
            seed: 7443,
            posX: -0.8,
            posY: 5.8,
            posZ: 0.6,
            yawDeg: 10,
            width: 7.4,
            height: 1.4,
            length: 5.4,
            planShape: 'plate',
            dipAngleDeg: 6,
            roundness: 0.08,
            edgeTaper: 0.16
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'promontoryProwCliff',
      label: 'Angular Headland Promontory & Yardang Cliff',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Promontory Cliff Prow',
        meshResolution: 46,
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
            roundness: 0.07,
            overhangLean: 0.16,
            batterTaper: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'Current-Carved Reef Shoulder',
            combineMode: 'smooth_union',
            blendRadius: 0.38,
            stoneTone: 'cobble',
            seed: 7519,
            posX: 3.4,
            posY: -0.2,
            posZ: -1.6,
            yawDeg: -24,
            width: 4.4,
            height: 5.6,
            length: 5.8,
            cliffProfile: 'rampart',
            roundness: 0.08
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'fracturedLedgeWall',
      label: 'Horizontal Bedded Sea-Ledge Terrace',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Horizontal Bedded Submarine Ledge',
        meshResolution: 46,
        layers: [
          createRock2Layer('rock_slab', {
            name: 'Lower Bedrock Bench',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 7603,
            width: 11.4,
            height: 2.6,
            length: 6.2,
            planShape: 'plate',
            dipAngleDeg: 4,
            roundness: 0.08,
            edgeTaper: 0.14
          }),
          createRock2Layer('rock_slab', {
            name: 'Middle Stepped Ledge',
            combineMode: 'smooth_union',
            blendRadius: 0.25,
            stoneTone: 'cobble',
            seed: 7619,
            posX: -0.6,
            posY: 2.4,
            posZ: -0.4,
            yawDeg: 6,
            width: 9.2,
            height: 2.2,
            length: 5.2,
            planShape: 'plate',
            dipAngleDeg: 5,
            roundness: 0.08,
            edgeTaper: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'Upper Fractured Shelf Wall',
            combineMode: 'smooth_union',
            blendRadius: 0.30,
            stoneTone: 'granite',
            seed: 7641,
            posX: 0.5,
            posY: 3.8,
            posZ: -0.8,
            width: 7.4,
            height: 3.2,
            length: 4.0,
            cliffProfile: 'mesa',
            facetCount: 10,
            roundness: 0.07,
            batterTaper: 0.20
          })
        ],
        weatheringStack: MARINE_OVERHANG_TAFONI_STACK
      })
    },

    // =========================================================================
    // B. STRIKE RIDGES, KARST SEA STACKS, BASALT COLONNADES & CRAG MASSIFS
    // =========================================================================
    {
      key: 'tiltedMarineHogbackA',
      label: 'Tilted Limestone Reef Hogback Ridge',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Tilted Marine Limestone Hogback',
        meshResolution: 46,
        layers: [
          createRock2Layer('linear_dike', {
            name: 'Tilted Limestone Strike Ridge',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6101,
            width: 11.8,
            height: 7.0,
            length: 4.4,
            linearStyle: 'hogback_flatiron',
            dipTiltDeg: 24,
            crestSharpness: 0.58,
            spineSegments: 4,
            crestUndulation: 0.34,
            wallTaper: 0.36,
            strikeBow: 0.24,
            basalUndercut: 0.0,
            roundness: 0.10
          }),
          createRock2Layer('big_boulder', {
            name: 'Asymmetric Reef Shoulder Buttress',
            combineMode: 'smooth_union',
            blendRadius: 0.45,
            stoneTone: 'cobble',
            seed: 6119,
            posX: 2.2,
            posY: -0.3,
            posZ: 1.5,
            yawDeg: 18,
            width: 5.6,
            height: 4.2,
            length: 4.6,
            boulderStyle: 'angular',
            facetCount: 11,
            roundness: 0.12,
            angularity: 0.32,
            taper: 0.28,
            flatBottom: 0.15
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'karstSpireCluster',
      label: 'Clustered Marine Sea-Stack Spires',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Clustered Marine Sea-Stack Spires',
        meshResolution: 46,
        layers: [
          createRock2Layer('spire_pinnacle', {
            name: 'Primary Sea-Stack Horn',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 6304,
            width: 4.6,
            height: 10.2,
            length: 4.2,
            spireStyle: 'karst_razor',
            facetSides: 8,
            roundness: 0.12,
            taper: 0.54,
            buttressRibs: 4,
            fluteDepth: 0.26,
            twistDeg: 14,
            bendX: 0.10,
            flatCap: 0.02
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Cathedral Organ Flanking Spire',
            combineMode: 'smooth_union',
            blendRadius: 0.48,
            stoneTone: 'cobble',
            seed: 6318,
            posX: 2.8,
            posY: -0.3,
            posZ: 1.2,
            yawDeg: 34,
            width: 3.6,
            height: 7.4,
            length: 3.2,
            spireStyle: 'cathedral_organ',
            buttressRibs: 3,
            fluteDepth: 0.18,
            roundness: 0.12,
            taper: 0.56,
            bendX: -0.12,
            flatCap: 0.02
          }),
          createRock2Layer('cliff_block', {
            name: 'Craggy Bedrock Reef Base',
            combineMode: 'smooth_union',
            blendRadius: 0.50,
            stoneTone: 'granite',
            seed: 6329,
            posY: -0.5,
            width: 7.4,
            height: 3.6,
            length: 6.4,
            cliffProfile: 'rampart',
            roundness: 0.10,
            batterTaper: 0.30
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'marineBasaltTerrace',
      label: 'Submarine Stepped Basalt Colonnade Terrace',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Volcanic Basalt Colonnade',
        meshResolution: 46,
        layers: [
          createRock2Layer('basalt_column', {
            name: 'Stepped Marine Basalt Hex Pack',
            combineMode: 'union',
            stoneTone: 'basalt',
            seed: 6402,
            width: 1.38,
            height: 6.4,
            length: 1.38,
            basaltStyle: 'classic_hex',
            polygonSides: 6,
            irregularity: 0.14,
            edgeBevel: 0.10,
            capTilt: 0.16,
            generator: createRock2Generator('array', {
              arrayMode: 'hex',
              hexRings: 2,
              cellSpacing: 1.12,
              terraceSteps: 5,
              terraceDrop: 0.72,
              radialLeanDeg: 4.5,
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
            blendRadius: 0.42,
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
            crestSharpness: 0.54,
            roundness: 0.12
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'angularReefCrag',
      label: 'Jagged Submarine Basalt Crag Massif',
      resolution: 44,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Jagged Submarine Crag Massif',
        meshResolution: 44,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Fractured Crag Ridge',
            combineMode: 'union',
            stoneTone: 'basalt',
            seed: 6509,
            width: 6.4,
            height: 6.8,
            length: 4.6,
            cliffProfile: 'prow',
            prowWedge: 0.42,
            roundness: 0.06,
            overhangLean: 0.12,
            batterTaper: 0.20
          }),
          createRock2Layer('big_boulder', {
            name: 'Wedged Angular Buttress',
            combineMode: 'smooth_union',
            blendRadius: 0.34,
            stoneTone: 'granite',
            seed: 6523,
            posX: -2.8,
            posY: -0.4,
            posZ: 1.5,
            yawDeg: -28,
            width: 4.8,
            height: 4.2,
            length: 3.8,
            boulderStyle: 'angular',
            facetCount: 9,
            roundness: 0.09,
            angularity: 0.38,
            flatBottom: 0.16
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },

    // =========================================================================
    // C. CRISP ANGULAR BOULDERS, MIXED BOULDER LINES, FRACTURED SLABS & TALUS
    // =========================================================================
    {
      key: 'megalithBoulder',
      label: 'Angular Megalith & Prow Boulders',
      resolution: 44,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Angular Megalith Boulder Pair',
        meshResolution: 44,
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
            facetCount: 10,
            roundness: 0.10,
            angularity: 0.34,
            flatBottom: 0.20
          }),
          createRock2Layer('big_boulder', {
            name: 'Companion Climbing Prow Boulder',
            combineMode: 'smooth_union',
            blendRadius: 0.32,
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
            overhangProw: 0.28,
            roundness: 0.10,
            flatBottom: 0.20
          })
        ],
        weatheringStack: MARINE_CRAG_STACK
      })
    },
    {
      key: 'variedBoulderField',
      label: 'Mixed Submarine Boulder Ridge (Array)',
      resolution: 46,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Varied Submarine Boulder Ridge',
        meshResolution: 46,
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
            roundness: 0.12,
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
      key: 'brokenSlabCluster',
      label: 'Tilted Seafloor Bedrock Slabs & Angular Clasts',
      resolution: 42,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Tilted Seafloor Limestone Slab Cluster',
        meshResolution: 42,
        layers: [
          createRock2Layer('rock_slab', {
            name: 'Primary Tilted Reef Slab',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 3501,
            width: 5.8,
            height: 1.6,
            length: 4.4,
            planShape: 'plate',
            dipAngleDeg: 16,
            roundness: 0.08,
            edgeTaper: 0.18
          }),
          createRock2Layer('rock_slab', {
            name: 'Overlapping Fractured Plate',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 3527,
            posX: 2.6,
            posY: -0.2,
            posZ: 1.4,
            yawDeg: 38,
            width: 4.2,
            height: 1.3,
            length: 3.4,
            planShape: 'plate',
            dipAngleDeg: -14,
            roundness: 0.08,
            edgeTaper: 0.20
          }),
          createRock2Layer('small_rock', {
            name: 'Fractured Slab Talus Clasts',
            combineMode: 'union',
            stoneTone: 'granite',
            seed: 3541,
            posX: -1.0,
            posY: -0.2,
            posZ: 1.6,
            width: 1.4,
            height: 0.9,
            length: 1.2,
            clastStyle: 'angular',
            facetCount: 8,
            roundness: 0.14,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 7,
              outerRadius: 4.2,
              fanSpreadDeg: 280,
              pileHeight: 0.34,
              scaleMin: 0.65,
              scaleMax: 1.35,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: MARINE_BEDDING_STACK
      })
    },
    {
      key: 'reefTalusCluster',
      label: 'Basal Reef Talus & Scree Apron',
      resolution: 42,
      taubinPasses: 0,
      buildDoc: () => ({
        version: 2,
        name: 'Marine Reef Boulder & Talus Apron',
        meshResolution: 42,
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
            facetCount: 10,
            roundness: 0.10,
            angularity: 0.32,
            flatBottom: 0.18
          }),
          createRock2Layer('small_rock', {
            name: 'Scattered Basal Reef Clasts',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 6719,
            posX: 0.6,
            posY: -0.1,
            posZ: 0.8,
            width: 1.55,
            height: 1.05,
            length: 1.35,
            clastStyle: 'angular',
            facetCount: 8,
            roundness: 0.14,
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
