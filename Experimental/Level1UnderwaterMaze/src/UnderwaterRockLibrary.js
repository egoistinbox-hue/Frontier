import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createRock2Layer,
  createRock2Generator,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';

/**
 * Custom Underwater Rock Formation 2.0 Geological Library
 *
 * Marine Geology Design (zero dry-land presets, zero thermal/frost cracks):
 * - Underwater rocks are shaped by hydrodynamic surge abrasion, carbonic limestone dissolution,
 *   sedimentary reef bedding ledges, basal wave-cut notches, and smooth bio-erosive alveoli
 *   — never terrestrial thermal-shock 90° crazing or alpine freeze-thaw cracks.
 * - Uses Rock Formation 2.0's full Pure-SDF stack: smooth_union fusing, 3D sea_arch & natural_bridge
 *   splines, Boolean subtract phreatic caves/skylights, chemical_dissolution, and smooth karst bedding.
 */

const UNDERWATER_DISSOLUTION_STACK = [
  {
    id: 'uw-bedding',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.62,
      strataStrength: 0.66,
      strataFreq: 4.8,
      cragRoughness: 0.46,
      microGrain: 0.32,
      edgeSoften: 0.22,
      strataTiltDeg: 8,
      patinaStrength: 0.40,
      seed: 1703,
      simDriven: false
    }
  },
  {
    id: 'uw-dissolution',
    type: 'chemical_dissolution',
    enabled: true,
    params: {
      strength: 0.24,
      basalNotchDepth: 0.08,
      basalNotchHeight: 0.08,
      cornerRound: 0.28,
      solutionPitting: 0.0,
      stainStrength: 0.38,
      seed: 1709,
      simDriven: false
    }
  }
];

const UNDERWATER_CAVE_BIOEROSION_STACK = [
  {
    id: 'uw-cave-dissolution',
    type: 'chemical_dissolution',
    enabled: true,
    params: {
      strength: 0.58,
      basalNotchDepth: 0.42,
      basalNotchHeight: 0.15,
      cornerRound: 0.72,
      solutionPitting: 0.48,
      stainStrength: 0.42,
      seed: 2401,
      simDriven: false
    }
  },
  {
    id: 'uw-cave-alveoli',
    type: 'tafoni_honeycomb',
    enabled: true,
    params: {
      strength: 0.44,
      cavityScale: 1.40,
      cavityDepth: 0.80,
      shelterBias: 0.86,
      heightMin: 0.08,
      heightMax: 0.86,
      tier2Weight: 0.50,
      ribThickness: 1.40,
      stainStrength: 0.34,
      seed: 2409,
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
      key: 'karstSeaWall',
      label: 'Wave-Undercut Karst Sea-Cliff',
      resolution: 36,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Underwater Wave-Undercut Karst Sea-Cliff',
        meshResolution: 36,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Undercut Sea-Cliff Spline',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 4101,
            width: 3.6,
            height: 6.4,
            length: 3.2,
            cliffProfile: 'rampart',
            facetCount: 11,
            roundness: 0.24,
            overhangLean: 0.08,
            basalUndercut: 0.10,
            batterTaper: 0.26,
            crestSlope: 0.16,
            prowWedge: 0.26,
            generator: createRock2Generator('spline', {
              splinePreset: 'arc',
              knots: [
                { x: -5.2, y: 0.0, z: 1.2, scale: 0.94 },
                { x: -1.8, y: 0.15, z: -0.9, scale: 1.08 },
                { x: 1.8, y: 0.2, z: -0.9, scale: 1.05 },
                { x: 5.2, y: 0.0, z: 1.2, scale: 0.92 }
              ],
              count: 6,
              alignToTangent: 1,
              spacingJitter: 0.08,
              shapeVariety: 0.70,
              heightVariation: 0.22,
              scaleVariation: 0.14,
              intraBlend: 0.42,
              uniqueSeeds: 1
            })
          }),
          createRock2Layer('smooth_rock', {
            name: 'Fused Basal Reef Buttress',
            combineMode: 'smooth_union',
            blendRadius: 0.65,
            stoneTone: 'cobble',
            seed: 4118,
            posX: -1.2,
            posY: -0.3,
            posZ: 1.3,
            width: 4.6,
            height: 2.8,
            length: 3.8,
            smoothStyle: 'dome',
            roundness: 0.64,
            softFacets: 0.30,
            flatBottom: 0.96
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'surgeCanyonWall',
      label: 'S-Curved Surge Canyon Escarpment',
      resolution: 36,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Underwater S-Curved Surge Canyon Wall',
        meshResolution: 36,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Surge-Scoured S-Canyon Face',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 4205,
            width: 3.4,
            height: 6.2,
            length: 3.0,
            cliffProfile: 'rampart',
            facetCount: 11,
            roundness: 0.26,
            overhangLean: 0.08,
            basalUndercut: 0.10,
            batterTaper: 0.28,
            generator: createRock2Generator('spline', {
              splinePreset: 'scurve',
              knots: [
                { x: -5.4, y: 0.0, z: -1.5, scale: 0.94 },
                { x: -1.9, y: 0.2, z: 1.7, scale: 1.08 },
                { x: 1.9, y: 0.15, z: -1.7, scale: 1.06 },
                { x: 5.4, y: 0.0, z: 1.5, scale: 0.94 }
              ],
              count: 7,
              alignToTangent: 1,
              spacingJitter: 0.08,
              shapeVariety: 0.72,
              heightVariation: 0.20,
              intraBlend: 0.45,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'submergedSeaArch',
      label: 'Wave-Bored Marine Sea Arch',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submerged Limestone Sea Arch',
        meshResolution: 38,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Marine Limestone Sea Arch Span',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 4307,
            width: 2.65,
            height: 2.30,
            length: 2.65,
            cliffProfile: 'rampart',
            facetCount: 10,
            roundness: 0.26,
            basalUndercut: 0.04,
            batterTaper: 0.22,
            generator: createRock2Generator('spline', {
              seed: 4312,
              splineMode: 'arch_span',
              splinePreset: 'sea_arch',
              count: 10,
              archPierFlare: 0.72,
              archCrownThin: 0.28,
              archBeddingBlend: 0.52,
              archButtress: 0.56,
              archExtrados: 0.36,
              shapeVariety: 0.66,
              intraBlend: 0.34,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'cenoteBridgeArch',
      label: 'Split-Level Reef Bridge Arch',
      resolution: 36,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Cenote Reef Natural Bridge Arch',
        meshResolution: 36,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Twin-Pier Marine Natural Bridge',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 4409,
            width: 2.75,
            height: 2.1,
            length: 2.95,
            cliffProfile: 'rampart',
            facetCount: 10,
            roundness: 0.38,
            basalUndercut: 0.28,
            generator: createRock2Generator('spline', {
              seed: 4419,
              splineMode: 'arch_span',
              splinePreset: 'natural_bridge',
              count: 10,
              archPierFlare: 0.65,
              archCrownThin: 0.20,
              archBeddingBlend: 0.58,
              archButtress: 0.52,
              archExtrados: 0.28,
              shapeVariety: 0.60,
              intraBlend: 0.44,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'phreaticCaveTunnel',
      label: 'Boolean Phreatic Sea-Cave Tunnel',
      resolution: 44,
      taubinPasses: 2,
      buildDoc: () => ({
        version: 2,
        name: 'Phreatic Sea-Cave Drive-Through Tunnel',
        meshResolution: 44,
        layers: [
          createRock2Layer('smooth_rock', {
            name: 'Massive Karst Reef Massif',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 4501,
            width: 16.5,
            height: 10.2,
            length: 18.5,
            smoothStyle: 'dome',
            roundness: 0.62,
            squarenessHoriz: 0.80,
            squarenessVert: 0.78,
            softFacets: 0.24,
            flatBottom: 0.96
          }),
          createRock2Layer('smooth_rock', {
            name: 'Secondary Overhang Shoulder Mass',
            combineMode: 'smooth_union',
            blendRadius: 1.0,
            stoneTone: 'cobble',
            seed: 4508,
            posX: -2.2,
            posY: 0.4,
            posZ: 0.5,
            width: 11.5,
            height: 8.6,
            length: 14.5,
            smoothStyle: 'pillow',
            roundness: 0.68,
            softFacets: 0.22,
            flatBottom: 0.95
          }),
          createRock2Layer('smooth_rock', {
            name: 'Phreatic Sinuous Cave Tube (Boolean Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.85,
            stoneTone: 'cobble',
            seed: 4521,
            posX: 0.0,
            posY: 0.45,
            posZ: 0.0,
            width: 8.4,
            height: 6.0,
            length: 25.0,
            smoothStyle: 'cobble',
            roundness: 0.88,
            bend: 0.16,
            flatBottom: 0.18
          }),
          createRock2Layer('smooth_rock', {
            name: 'Cenote Godray Skylight Chimney (Boolean Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.70,
            stoneTone: 'limestone',
            seed: 4537,
            posX: 0.5,
            posY: 7.2,
            posZ: -1.4,
            yawDeg: 14,
            width: 4.8,
            height: 7.6,
            length: 5.2,
            smoothStyle: 'cobble',
            roundness: 0.86
          }),
          createRock2Layer('smooth_rock', {
            name: 'Lateral Surge Window (Boolean Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.65,
            stoneTone: 'cobble',
            seed: 4549,
            posX: 6.4,
            posY: 2.3,
            posZ: 1.5,
            yawDeg: -18,
            width: 7.2,
            height: 3.4,
            length: 5.2,
            smoothStyle: 'pillow',
            roundness: 0.84
          })
        ],
        weatheringStack: UNDERWATER_CAVE_BIOEROSION_STACK
      })
    },
    {
      key: 'grottoChamber',
      label: 'Vaulted Karst Sea-Grotto & Pillar',
      resolution: 42,
      taubinPasses: 2,
      buildDoc: () => ({
        version: 2,
        name: 'Vaulted Marine Karst Sea-Grotto',
        meshResolution: 42,
        layers: [
          createRock2Layer('smooth_rock', {
            name: 'Wide Submerged Karst Dome',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 4602,
            width: 17.5,
            height: 9.8,
            length: 17.0,
            smoothStyle: 'dome',
            roundness: 0.64,
            softFacets: 0.24,
            flatBottom: 0.96
          }),
          createRock2Layer('smooth_rock', {
            name: 'West Swim-Through Vault (Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.85,
            stoneTone: 'cobble',
            seed: 4614,
            posX: -2.4,
            posY: 0.3,
            posZ: 0.0,
            yawDeg: -10,
            width: 6.6,
            height: 5.4,
            length: 23.0,
            smoothStyle: 'cobble',
            roundness: 0.88,
            flatBottom: 0.15
          }),
          createRock2Layer('smooth_rock', {
            name: 'East Swim-Through Vault (Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.85,
            stoneTone: 'cobble',
            seed: 4628,
            posX: 2.8,
            posY: 0.3,
            posZ: 0.0,
            yawDeg: 10,
            width: 6.4,
            height: 5.2,
            length: 23.0,
            smoothStyle: 'cobble',
            roundness: 0.88,
            flatBottom: 0.15
          }),
          createRock2Layer('smooth_rock', {
            name: 'Grotto Skylight Vent (Subtract)',
            isBoolean: true,
            booleanOp: 'subtract',
            combineMode: 'subtract',
            blendRadius: 0.70,
            stoneTone: 'limestone',
            seed: 4641,
            posX: 0.2,
            posY: 6.8,
            posZ: 0.0,
            width: 5.6,
            height: 6.8,
            length: 5.8,
            smoothStyle: 'dome',
            roundness: 0.86
          })
        ],
        weatheringStack: UNDERWATER_CAVE_BIOEROSION_STACK
      })
    },
    {
      key: 'pillowBasaltMound',
      label: 'Submarine Pillow-Basalt Dome Cluster',
      resolution: 34,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Submarine Pillow-Basalt Mound',
        meshResolution: 34,
        layers: [
          createRock2Layer('smooth_rock', {
            name: 'Fused Submarine Pillow Lobes',
            combineMode: 'union',
            stoneTone: 'basalt',
            seed: 4705,
            width: 4.2,
            height: 2.8,
            length: 3.8,
            smoothStyle: 'pillow',
            roundness: 0.68,
            squarenessHoriz: 0.90,
            squarenessVert: 0.88,
            softFacets: 0.26,
            flatBottom: 0.94,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan',
              count: 8,
              outerRadius: 4.0,
              fanSpreadDeg: 320,
              pileHeight: 0.95,
              radialScaleFalloff: 0.25,
              scaleMin: 0.65,
              scaleMax: 1.35,
              intraBlend: 0.45,
              uniqueSeeds: 1
            })
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'waveSmoothedBoulders',
      label: 'Wave-Worn Limestone Boulder Massif',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Wave-Worn Marine Boulder Massif',
        meshResolution: 38,
        layers: [
          createRock2Layer('big_boulder', {
            name: 'Primary Marine Limestone Massif',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 4802,
            width: 5.8,
            height: 4.4,
            length: 5.4,
            boulderStyle: 'subrounded',
            facetCount: 12,
            roundness: 0.40,
            angularity: 0.22,
            taper: 0.22,
            flatBottom: 0.98
          }),
          createRock2Layer('big_boulder', {
            name: 'Surge-Rounded Flank Boulders',
            combineMode: 'smooth_union',
            blendRadius: 0.62,
            stoneTone: 'granite',
            seed: 4819,
            posX: 2.5,
            posY: -0.2,
            posZ: 1.2,
            width: 4.2,
            height: 3.1,
            length: 4.0,
            boulderStyle: 'subrounded',
            facetCount: 10,
            roundness: 0.42,
            flatBottom: 0.98
          }),
          createRock2Layer('big_boulder', {
            name: 'Side Cobble Massif',
            combineMode: 'smooth_union',
            blendRadius: 0.58,
            stoneTone: 'cobble',
            seed: 4831,
            posX: -2.4,
            posY: -0.1,
            posZ: -1.1,
            width: 3.9,
            height: 3.5,
            length: 3.8,
            boulderStyle: 'subrounded',
            facetCount: 10,
            roundness: 0.42,
            flatBottom: 0.96
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'seaStackPinnacle',
      label: 'Wave-Eroded Marine Sea Stack',
      resolution: 36,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Wave-Eroded Limestone Sea Stack',
        meshResolution: 36,
        layers: [
          createRock2Layer('spire_pinnacle', {
            name: 'Fluted Marine Karst Sea Stack',
            combineMode: 'union',
            stoneTone: 'limestone',
            seed: 4904,
            width: 4.4,
            height: 9.2,
            length: 4.2,
            spireStyle: 'karst_razor',
            facetSides: 8,
            roundness: 0.38,
            taper: 0.56,
            buttressRibs: 3,
            fluteDepth: 0.28,
            waistPinch: 0.14,
            twistDeg: 12,
            bendX: 0.08,
            flatCap: 0.04
          }),
          createRock2Layer('smooth_rock', {
            name: 'Wave-Cut Basal Reef Apron',
            combineMode: 'smooth_union',
            blendRadius: 0.80,
            stoneTone: 'cobble',
            seed: 4918,
            posY: -0.4,
            width: 7.4,
            height: 2.8,
            length: 7.0,
            smoothStyle: 'dome',
            roundness: 0.62,
            softFacets: 0.28,
            flatBottom: 0.96
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    },
    {
      key: 'karstShelfOverhang',
      label: 'Stepped Coastal Reef Terrace',
      resolution: 38,
      taubinPasses: 1,
      buildDoc: () => ({
        version: 2,
        name: 'Stepped Underwater Reef Terrace',
        meshResolution: 38,
        layers: [
          createRock2Layer('cliff_block', {
            name: 'Grounded Lower Reef Bench',
            combineMode: 'union',
            stoneTone: 'cobble',
            seed: 5003,
            posY: -0.4,
            width: 8.2,
            height: 3.8,
            length: 7.2,
            cliffProfile: 'rampart',
            facetCount: 10,
            roundness: 0.24,
            basalUndercut: 0.04,
            batterTaper: 0.26
          }),
          createRock2Layer('cliff_block', {
            name: 'Stepped Upper Limestone Escarpment',
            combineMode: 'smooth_union',
            blendRadius: 0.50,
            stoneTone: 'limestone',
            seed: 5017,
            posX: -0.3,
            posY: 0.9,
            posZ: -0.3,
            width: 5.8,
            height: 4.8,
            length: 5.2,
            cliffProfile: 'rampart',
            facetCount: 10,
            roundness: 0.24,
            overhangLean: 0.04,
            basalUndercut: 0.02,
            batterTaper: 0.34
          })
        ],
        weatheringStack: UNDERWATER_DISSOLUTION_STACK
      })
    }
  ];
}

let cachedUnderwaterLib = null;

export async function buildUnderwaterRockLibraryAsync(onProgress = null) {
  if (cachedUnderwaterLib) return cachedUnderwaterLib;

  const specs = createUnderwaterRock2Specs();
  const built = {};
  const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    if (onProgress) {
      onProgress(`Sculpting Rock 2.0 Underwater Asset · ${sp.label} (${i + 1}/${specs.length})`, (i / specs.length) * 0.82);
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

  cachedUnderwaterLib = built;
  return cachedUnderwaterLib;
}
