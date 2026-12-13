import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';

/**
 * 8 Master Underwater Geological Formations built from scratch using the full
 * Rock Formation 2.0 toolset (3D Splines, Multi-Boolean Cavities, Arrays, Splatter/Scatter,
 * Split/Fault Kinematical Shear, 3D Sculpt Layers, and Multi-Pass Weathering Stacks)
 * modeled directly from real NOAA / diving underwater geological photography.
 */
export const UNDERWATER_GEOLOGY_EXHIBITS = [
  {
    id: 'noaa-pillow-lava-tubes',
    code: '01',
    name: 'Drained Pillow-Lava Tube Flow',
    geologyType: 'volcanic',
    badge: 'SPLINE + BOOLEAN + CRACKS',
    recipe: '3 Cascading Pillow Splines · Hollowed Drained Tube Mouth & Drain Shelf · Breadcrust Cracks',
    photoRef: 'NOAA Okeanos Ridge Pillow Tube & Lobes',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.2,
    embedDepth: 0.45,
    camYawDeg: 24,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 97;
      const doc = createDefaultRock2Document('stack-smooth-rock');
      doc.layers = [
        // 1. Primary central cascading pillow-lava tube along a dipping 3D spline
        createRock2Layer('custom_sculpt_rock', {
          name: 'Central Pillow-Lava Tube Spline',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 3104 + s,
          width: 2.35, height: 2.15, length: 2.45,
          analyticBlend: 0.84, expHoriz: 0.96, expVert: 0.92, roundness: 0.64,
          twistDeg: 14, bendX: 0.14, flatBottom: 0.16,
          generator: createRock2Generator('spline', {
            seed: 3110 + s,
            splineMode: 'wall',
            knots: [
              { x: -3.2, y: 3.1, z: -2.2, scale: 0.88 },
              { x: -1.1, y: 2.5, z: -0.9, scale: 1.08 },
              { x:  0.6, y: 1.5, z:  0.6, scale: 1.18 },
              { x:  1.8, y: 0.6, z:  2.2, scale: 1.26 }
            ],
            count: 7,
            alignToTangent: 1,
            spacingJitter: 0.05,
            shapeVariety: 0.40,
            aspectVariation: 0.14,
            scaleVariation: 0.08,
            intraBlend: 0.52,
            uniqueSeeds: 1
          })
        }),
        // 2. Flanking curved pillow lobe cascading to the left
        createRock2Layer('custom_sculpt_rock', {
          name: 'West Flanking Lava Lobe',
          combineMode: 'smooth_union',
          blendRadius: 0.40,
          stoneTone: 'basalt',
          seed: 3211 + s,
          width: 2.05, height: 1.90, length: 2.15,
          analyticBlend: 0.85, expHoriz: 0.94, expVert: 0.90, roundness: 0.65,
          flatBottom: 0.22,
          generator: createRock2Generator('spline', {
            seed: 3220 + s,
            splineMode: 'wall',
            knots: [
              { x: -3.4, y: 2.7, z: -1.4, scale: 0.92 },
              { x: -2.8, y: 1.6, z:  0.2, scale: 1.06 },
              { x: -2.0, y: 0.5, z:  1.9, scale: 1.12 }
            ],
            count: 5,
            alignToTangent: 1,
            spacingJitter: 0.05,
            shapeVariety: 0.38,
            intraBlend: 0.50,
            uniqueSeeds: 1
          })
        }),
        // 3. Upper east bulbous pillow mound cluster
        createRock2Layer('custom_sculpt_rock', {
          name: 'East Extruded Pillow Lobes',
          combineMode: 'smooth_union',
          blendRadius: 0.36,
          stoneTone: 'basalt',
          seed: 3309 + s,
          width: 2.10, height: 1.85, length: 2.20,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.66,
          flatBottom: 0.25,
          generator: createRock2Generator('spline', {
            seed: 3319 + s,
            splineMode: 'wall',
            knots: [
              { x:  0.2, y: 2.8, z: -2.3, scale: 0.90 },
              { x:  2.0, y: 2.0, z: -0.9, scale: 1.06 },
              { x:  3.2, y: 0.7, z:  1.1, scale: 1.14 }
            ],
            count: 5,
            alignToTangent: 1,
            spacingJitter: 0.05,
            shapeVariety: 0.40,
            intraBlend: 0.50,
            uniqueSeeds: 1
          })
        }),
        // 4. Boolean Subtraction: Hollow out the drained interior down to seabed (non-circular collapsed lava cave)
        createRock2Layer('cliff_block', {
          name: 'Drained Tube Hollow Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.14,
          stoneTone: 'obsidian',
          seed: 3401 + s,
          posX: 1.45, posY: -0.10, posZ: 1.95,
          yawDeg: -26, pitchDeg: 10,
          width: 2.05, height: 2.15, length: 3.45,
          cliffProfile: 'rampart', roundness: 0.24, batterTaper: 0.28, flatBottom: 0.0
        }),
        // 5. Boolean Chamfer Cut: Jagged collapsed mouth of the front lava tube
        createRock2Layer('rock_slab', {
          name: 'Collapsed Tube Crust Fracture',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.16,
          stoneTone: 'basalt',
          seed: 3417 + s,
          posX: 1.88, posY: 0.45, posZ: 2.95,
          yawDeg: -28, pitchDeg: -14,
          width: 2.65, height: 1.85, length: 1.65,
          planShape: 'ledge', roundness: 0.10
        }),
        // 6. Internal horizontal lava drain shelf inside the hollowed pillow tube
        createRock2Layer('rock_slab', {
          name: 'Internal Lava Drain Shelf',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 3433 + s,
          posX: 1.32, posY: 0.44, posZ: 1.85,
          yawDeg: -24,
          width: 1.48, height: 0.22, length: 2.15,
          planShape: 'plate', roundness: 0.10
        }),
        // 7. Basal pillow buds & broken crust shards around the toe
        createRock2Layer('small_rock', {
          name: 'Quenched Pillow Buds & Crust Shards',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 3488 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6,
          width: 1.15, height: 0.72, length: 0.95,
          clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan',
            count: 7, outerRadius: 4.2, fanSpreadDeg: 280, pileHeight: 0.28,
            scaleMin: 0.52, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'pillow-rope-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.64, strataStrength: 0.54, strataFreq: 6.8,
            cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.05,
            strataTiltDeg: 18, patinaStrength: 0.46, seed: 3501, simDriven: false
          }
        },
        {
          id: 'pillow-cooling-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.52, crackScale: 1.25, skinDepth: 0.11, apertureScale: 1.55,
            warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.25,
            grikeRound: 0.16, seed: 3529, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'noaa-basalt-rift-wall',
    code: '02',
    name: 'Fractured Basalt Rift Fissure',
    geologyType: 'volcanic',
    badge: 'CONJUGATE FAULT + BOOLEAN',
    recipe: 'Twin Basalt Walls · Central Boolean Rift Gorge · Conjugate + Parallel Fault Families · Rift Talus',
    photoRef: 'NOAA EX2206 Dive01 Fractured Basalt Wall & Sand Fissure',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 16,
    camPitchDeg: 22,
    buildDoc: (seed) => {
      const s = seed % 89;
      const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
      doc.layers = [
        // 1. West fractured basalt wall mass
        createRock2Layer('cliff_block', {
          name: 'West Basalt Rift Wall',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 4102 + s,
          posX: -2.4, posY: 0.0, posZ: 0.0, yawDeg: 12,
          width: 4.8, height: 4.4, length: 8.6,
          cliffProfile: 'rampart', facetCount: 12, roundness: 0.10, batterTaper: 0.22, flatBottom: 0.95
        }),
        // 2. East stepped basalt wall mass
        createRock2Layer('cliff_block', {
          name: 'East Basalt Rift Wall',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 4129 + s,
          posX: 2.5, posY: 0.0, posZ: -0.3, yawDeg: -8,
          width: 4.6, height: 3.9, length: 8.4,
          cliffProfile: 'stepped', facetCount: 12, roundness: 0.10, batterTaper: 0.26, flatBottom: 0.95
        }),
        // 3. Boolean Gorge Cutter carving the winding sand-filled central fissure
        createRock2Layer('linear_dike', {
          name: 'Central Rift Fissure Gorge Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.12,
          stoneTone: 'obsidian',
          seed: 4155 + s,
          posX: 0.0, posY: 2.2, posZ: 0.0, yawDeg: 88,
          width: 11.5, height: 5.4, length: 2.05,
          linearStyle: 'knife_arete', dipTiltDeg: 8, crestSharpness: 0.25,
          spineSegments: 4, strikeBow: 0.22, wallTaper: -0.25, roundness: 0.10
        }),
        // 4. Conjugate X-Shear Fault Pair shattering walls into interlocked angular blocks
        createRock2Layer('split_fault', {
          name: 'Conjugate Basalt X-Shear Joint Set',
          splitMode: 'conjugate_pair',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 1.8, originZ: 0.0,
          strikeYawDeg: 14.0, dipPitchDeg: 76.0, conjugateAngleDeg: 62.0,
          planeCount: 2, spacing: 2.15, spacingJitter: 0.22, dipJitterDeg: 4.0,
          macroWavinessAmp: 0.11, macroWavelength: 2.3, microJaggednessAmp: 0.020,
          crackGapWidth: 0.14, lipChamfer: 0.06, normalHeave: 0.09,
          strikeSlip: 0.18, dipSlip: 0.20, hingeTiltDeg: 4.0, gravitySettle: 0.08,
          seed: 4201 + s
        }),
        // 5. Sub-horizontal basalt cooling joint family
        createRock2Layer('split_fault', {
          name: 'Sub-Horizontal Cooling Sheet Joints',
          splitMode: 'parallel_family',
          stoneTone: 'basalt',
          originX: 0.0, originY: 1.6, originZ: 0.0,
          strikeYawDeg: 82.0, dipPitchDeg: 16.0,
          planeCount: 2, spacing: 1.50, spacingJitter: 0.18, dipJitterDeg: 3.0,
          macroWavinessAmp: 0.08, macroWavelength: 2.5, microJaggednessAmp: 0.018,
          crackGapWidth: 0.12, lipChamfer: 0.05, normalHeave: 0.04,
          strikeSlip: 0.10, dipSlip: 0.08, hingeTiltDeg: 2.0, gravitySettle: 0.05,
          seed: 4233 + s
        }),
        // 6. Angular talus blocks & cobbles spilled inside the fissure & flanks
        createRock2Layer('small_rock', {
          name: 'Fissure-Floor Angular Basalt Rubble',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 4288 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0,
          width: 0.92, height: 0.62, length: 0.85,
          clastStyle: 'angular', facetCount: 8, roundness: 0.16,
          generator: createRock2Generator('scatter', {
            count: 9, scatterWidth: 5.4, scatterLength: 8.0, minSpacing: 0.85,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.40, sizeBias: 1.4, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'rift-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.74, strataStrength: 0.44, strataFreq: 4.8,
            cragRoughness: 0.66, microGrain: 0.48, edgeSoften: 0.04,
            strataTiltDeg: 12, patinaStrength: 0.52, seed: 4301, simDriven: false
          }
        },
        {
          id: 'rift-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.48, crackScale: 1.35, skinDepth: 0.10, apertureScale: 1.50,
            warpAmount: 0.50, splinterStrength: 0.22, directionalBias: 0.20,
            grikeRound: 0.14, seed: 4319, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'underwater-columnar-basalt-reef',
    code: '03',
    name: 'Submerged Columnar Basalt Reef',
    geologyType: 'volcanic',
    badge: 'ARRAY + FAULT + BOOLEAN',
    recipe: 'Multi-Rank Hexagonal Basalt Columns · Transverse Cross-Joints · Porous Fore-Reef Rubble',
    photoRef: 'Underwater Columnar Basalt Wall & Porous Volcanic Fore-Reef',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 36,
    camPitchDeg: 16,
    buildDoc: (seed) => {
      const s = seed % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        // 1. Tightly packed crisp hexagonal basalt colonnade wall
        createRock2Layer('basalt_column', {
          name: 'Hexagonal Volcanic Basalt Colonnade',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 5518 + s,
          width: 1.22, height: 6.4, length: 1.22,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08,
          edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
          generator: createRock2Generator('array', {
            seed: 5540 + s,
            arrayMode: 'colonnade_wall',
            startX: -5.4, startY: 0.0, startZ: -1.6,
            endX:    5.4, endY:   0.0, endZ:  -0.4,
            countX: 10, colonnadeRanks: 3, cellSpacing: 1.02,
            terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.5,
            heightVariation: 0.28, scaleVariation: 0.10,
            yawJitterDeg: 18, tiltJitterDeg: 2.5, shapeVariety: 0.52, uniqueSeeds: 1
          })
        }),
        // 2. Stepped submerged column stumps in foreground
        createRock2Layer('basalt_column', {
          name: 'Stepped Foreground Basalt Stumps',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 5620 + s,
          posX: -0.6, posY: 0.0, posZ: 1.45,
          width: 1.15, height: 2.6, length: 1.15,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08,
          edgeBevel: 0.04, capTilt: 0.12, socketDish: 0.0, pinchBands: 0.0,
          generator: createRock2Generator('array', {
            seed: 5688 + s,
            arrayMode: 'hex', hexRings: 1, cellSpacing: 1.04,
            terraceSteps: 5, terraceDrop: 0.62, radialLeanDeg: 3.0,
            heightVariation: 0.24, scaleVariation: 0.08, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        // 3. Boolean Wedge Cut creating natural stepped cliff failure on east columns
        createRock2Layer('rock_slab', {
          name: 'Columnar Failure Plane Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.14,
          stoneTone: 'obsidian',
          seed: 5711 + s,
          posX: 3.4, posY: 4.5, posZ: 0.6,
          yawDeg: 24, pitchDeg: 32,
          width: 4.8, height: 3.2, length: 4.4,
          planShape: 'wedge', roundness: 0.06
        }),
        // 4. Transverse horizontal cooling fracture family across the columns
        createRock2Layer('split_fault', {
          name: 'Transverse Column Jointing',
          splitMode: 'parallel_family',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 2.4, originZ: -0.6,
          strikeYawDeg: 4.0, dipPitchDeg: 10.0,
          planeCount: 2, spacing: 1.65, spacingJitter: 0.22, dipJitterDeg: 4.0,
          macroWavinessAmp: 0.08, macroWavelength: 2.4, microJaggednessAmp: 0.018,
          crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.03,
          strikeSlip: 0.06, dipSlip: 0.05, hingeTiltDeg: 1.5, gravitySettle: 0.03,
          seed: 5741 + s
        }),
        // 5. Foreground porous scoriaceous volcanic boulder & talus
        createRock2Layer('big_boulder', {
          name: 'Vesicular Fore-Reef Basalt Outcrop',
          combineMode: 'smooth_union',
          blendRadius: 0.35,
          stoneTone: 'basalt',
          seed: 5777 + s,
          posX: 1.6, posY: 0.0, posZ: 2.6, yawDeg: -18,
          width: 3.5, height: 1.55, length: 2.6,
          boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.85
        }),
        createRock2Layer('small_rock', {
          name: 'Fallen Broken Column Blocks',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 5793 + s,
          posX: -1.8, posY: 0.0, posZ: 2.2,
          width: 0.95, height: 0.65, length: 0.88,
          clastStyle: 'angular', facetCount: 7, roundness: 0.14,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 7, outerRadius: 3.6,
            fanSpreadDeg: 160, pileHeight: 0.26, scaleMin: 0.50, scaleMax: 1.35, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'basalt-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.68, strataStrength: 0.30, strataFreq: 5.2,
            cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025,
            strataTiltDeg: 4, patinaStrength: 0.56, seed: 5801, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'karst-reef-swim-through-arch',
    code: '04',
    name: 'Craggy Reef Swim-Through Arch',
    geologyType: 'carbonate',
    badge: 'SPLINE + MULTI-BOOLEAN + SCULPT',
    recipe: 'Arch Spline + Stepped Reef Ledges · Triple Boolean Cavern Tunnel · 3D Sculpt Curtains · Strata',
    photoRef: 'Underwater Reef Tunnel & Limestone Sea-Arch',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.45,
    camYawDeg: 24,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        // 1. Primary thick reef arch massif along 3D arch spline
        createRock2Layer('cliff_block', {
          name: 'Primary Reef Arch Backbone',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 6102 + s,
          width: 2.95, height: 2.55, length: 2.85,
          cliffProfile: 'stepped', roundness: 0.14, ledgeStep: 0.32, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 6112 + s,
            splineMode: 'arch_span',
            splinePreset: 'sea_arch',
            count: 9,
            archPierFlare: 0.55,
            archCrownThin: 0.08,
            archBeddingBlend: 0.58,
            archButtress: 0.62,
            archExtrados: 0.45,
            shapeVariety: 0.78,
            intraBlend: 0.48,
            uniqueSeeds: 1
          })
        }),
        // 2. Stepped carbonate strata shelf protruding across the arch crown & west pier
        createRock2Layer('rock_slab', {
          name: 'Upper Reef Strata Overhang Shelf',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'limestone',
          seed: 6144 + s,
          posX: -1.6, posY: 3.4, posZ: 0.35, yawDeg: 8,
          width: 5.6, height: 1.15, length: 3.8,
          planShape: 'ledge', dipAngleDeg: 6, roundness: 0.12
        }),
        // 3. Flanking reef buttress & sea-floor anchor rock
        createRock2Layer('cliff_block', {
          name: 'East Flanking Reef Buttress',
          combineMode: 'smooth_union',
          blendRadius: 0.42,
          stoneTone: 'cobble',
          seed: 6177 + s,
          posX: 4.1, posY: 0.0, posZ: 0.6, yawDeg: -24,
          width: 3.6, height: 3.8, length: 3.4,
          cliffProfile: 'prow', prowWedge: 0.32, roundness: 0.12, flatBottom: 0.90
        }),
        // 4. Boolean Subtraction: Irregular vaulted swim-through throat
        createRock2Layer('custom_sculpt_rock', {
          name: 'Vaulted Swim-Through Chamber Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 6201 + s,
          posX: 0.35, posY: 1.05, posZ: 0.1, yawDeg: 10,
          width: 3.10, height: 2.85, length: 5.20,
          analyticBlend: 0.65, expHoriz: 0.90, expVert: 1.05, taper: 0.25, roundness: 0.35, flatBottom: 0.0
        }),
        // 5. Boolean Subtraction: Secondary side surge window
        createRock2Layer('custom_sculpt_rock', {
          name: 'Side Surge Window Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.15,
          stoneTone: 'cobble',
          seed: 6229 + s,
          posX: -2.2, posY: 1.35, posZ: 0.6, yawDeg: -38,
          width: 1.55, height: 1.65, length: 3.40,
          analyticBlend: 0.72, roundness: 0.32, flatBottom: 0.0
        }),
        // 6. 3D Sculpt Layer: Hanging karst curtains & stepped reef ribs
        createRock2Layer('sculpt_layer', {
          name: 'Hanging Karst Reef Spurs & Ledges',
          brushOp: 'add',
          brushRadius: 0.75,
          brushStrength: 0.58,
          dabs: [
            { x: -1.0, y: 2.75, z: 1.15, nx: -0.2, ny: -0.85, nz: 0.48, tx: 0.9, tz: 0.3, r: 0.85, s: 0.62, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
            { x:  1.4, y: 2.55, z: -0.85, nx: 0.25, ny: -0.82, nz: -0.50, tx: 0.85, tz: -0.4, r: 0.78, s: 0.58, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 },
            { x:  0.1, y: 4.35, z: 0.2, nx: 0.0, ny: 0.95, nz: 0.30, tx: 1.0, tz: 0.0, r: 1.10, s: 0.65, h: 0.60, op: 'flatten', tone: 'inherit', strokeId: 3 }
          ]
        }),
        // 7. Fault crack through the west arch shoulder
        createRock2Layer('split_fault', {
          name: 'Pier Fracture Joint',
          splitMode: 'single_plane',
          stoneTone: 'basalt',
          originX: -2.9, originY: 1.8, originZ: 0.0,
          strikeYawDeg: 18, dipPitchDeg: 74,
          macroWavinessAmp: 0.12, microJaggednessAmp: 0.02,
          crackGapWidth: 0.12, lipChamfer: 0.05,
          normalHeave: 0.05, strikeSlip: 0.12, dipSlip: 0.10, hingeTiltDeg: 2.0,
          seed: 6260 + s
        }),
        // 8. Basal reef rubble apron
        createRock2Layer('small_rock', {
          name: 'Arch Throat Fallen Reef Rubble',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 6291 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4,
          width: 0.95, height: 0.62, length: 0.85,
          clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 7.4, scatterLength: 5.2, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'arch-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.92, strataFreq: 5.4,
            cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03,
            strataTiltDeg: 5, patinaStrength: 0.52, seed: 6301, simDriven: false
          }
        },
        {
          id: 'arch-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.58, basalNotchDepth: 0.44, basalNotchHeight: 0.12,
            cornerRound: 0.28, solutionPitting: 0.34, stainStrength: 0.52,
            seed: 6315, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'silfra-submarine-canyon',
    code: '05',
    name: 'Submarine Tectonic Gorge',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + SLABS + FAULT',
    recipe: 'Continuous Opposing S-Spline Cliff Walls · Stepped Ledges · Conjugate Shear & Wedged Boulders',
    photoRef: 'Silfra Underwater Tectonic Canyon & Rockfall Floor',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 8,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 83;
      const doc = createDefaultRock2Document('stack-canyon-swall');
      doc.layers = [
        // 1. Continuous West sinuous stratified canyon wall
        createRock2Layer('cliff_block', {
          name: 'West Canyon Stratified Wall',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 7102 + s,
          posX: -2.85, posY: 0.0, posZ: 0.0, yawDeg: 86,
          width: 2.75, height: 5.4, length: 3.45,
          cliffProfile: 'overhang', overhangLean: 0.14, roundness: 0.09, batterTaper: 0.14,
          generator: createRock2Generator('spline', {
            seed: 7112 + s,
            splinePreset: 'scurve',
            knots: [
              { x: -4.6, y: 0.0, z:  0.8, scale: 0.96 },
              { x: -1.8, y: 0.2, z: -0.7, scale: 1.08 },
              { x:  1.6, y: 0.1, z:  0.6, scale: 1.04 },
              { x:  4.6, y: 0.0, z: -0.5, scale: 0.94 }
            ],
            count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58,
            heightVariation: 0.16, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        // 2. Continuous East opposing canyon wall
        createRock2Layer('cliff_block', {
          name: 'East Canyon Stratified Wall',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7144 + s,
          posX: 3.05, posY: 0.0, posZ: 0.2, yawDeg: 92,
          width: 2.75, height: 5.1, length: 3.45,
          cliffProfile: 'stepped', roundness: 0.09, ledgeStep: 0.34, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 7155 + s,
            splinePreset: 'scurve',
            knots: [
              { x: -4.6, y: 0.0, z: -0.6, scale: 0.94 },
              { x: -1.6, y: 0.2, z:  0.7, scale: 1.06 },
              { x:  1.8, y: 0.1, z: -0.6, scale: 1.04 },
              { x:  4.6, y: 0.0, z:  0.5, scale: 0.94 }
            ],
            count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58,
            heightVariation: 0.16, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        // 3. Protruding diagonal strata shelf anchored inside west wall (no chasm-bridging shards)
        createRock2Layer('rock_slab', {
          name: 'Protruding Bedding Ledges',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'limestone',
          seed: 7188 + s,
          posX: -2.4, posY: 1.65, posZ: 0.2, yawDeg: 82,
          width: 4.8, height: 0.90, length: 1.9,
          planShape: 'ledge', dipAngleDeg: 14, roundness: 0.08
        }),
        // 4. Boolean Chasm Clear ensuring a sharp navigable canyon floor
        createRock2Layer('linear_dike', {
          name: 'Canyon Floor Gorge Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.12,
          stoneTone: 'obsidian',
          seed: 7210 + s,
          posX: 0.05, posY: 2.6, posZ: 0.0, yawDeg: 88,
          width: 12.0, height: 6.4, length: 2.05,
          linearStyle: 'knife_arete', strikeBow: 0.18, wallTaper: -0.18, roundness: 0.10
        }),
        // 5. Conjugate shear joints down the canyon cliffs
        createRock2Layer('split_fault', {
          name: 'Canyon Wall Conjugate Shear',
          splitMode: 'conjugate_pair',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 2.4, originZ: 0.0,
          strikeYawDeg: 84, dipPitchDeg: 74, conjugateAngleDeg: 58,
          planeCount: 2, spacing: 2.5, spacingJitter: 0.2,
          macroWavinessAmp: 0.12, microJaggednessAmp: 0.02,
          crackGapWidth: 0.12, lipChamfer: 0.045,
          normalHeave: 0.05, strikeSlip: 0.14, dipSlip: 0.16,
          seed: 7244 + s
        }),
        // 6. Angular fallen boulders wedged along the canyon bottom
        createRock2Layer('big_boulder', {
          name: 'Wedged Gorge Rockfall Boulders',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7291 + s,
          width: 1.35, height: 0.95, length: 1.15,
          boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.55,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -0.2, startY: 0.0, startZ: -3.6,
            endX:    0.2, endY:   0.0, endZ:  3.6,
            countX: 5, rockPoolMode: 'mixed_boulders',
            shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25,
            spacingJitter: 0.35, lateralJitter: 0.45, yawJitterDeg: 180, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'canyon-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.90, strataFreq: 5.8,
            cragRoughness: 0.78, microGrain: 0.52, edgeSoften: 0.03,
            strataTiltDeg: 11, patinaStrength: 0.56, seed: 7301, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'undercut-reef-overhang',
    code: '06',
    name: 'Undercut Carbonate Reef Shelf',
    geologyType: 'carbonate',
    badge: 'SLABS + BOOLEAN ALCOVE + TAFONI',
    recipe: 'Cantilevered Reef Shelves · Deep Tidal Surge Alcove · Sculpted Spurs & Honeycomb Dissolution',
    photoRef: 'Underwater Limestone Overhang Ledge & Surge Alcove',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.2,
    embedDepth: 0.42,
    camYawDeg: 34,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 71;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Stepped backwall cliff
        createRock2Layer('cliff_block', {
          name: 'Carbonate Reef Backwall',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 8103 + s,
          posX: 0.0, posY: 0.0, posZ: -1.4,
          width: 7.8, height: 4.8, length: 3.4,
          cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
        }),
        // 2. Cantilevered upper reef canopy slab
        createRock2Layer('rock_slab', {
          name: 'Cantilevered Reef Canopy Plate',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'limestone',
          seed: 8121 + s,
          posX: -0.2, posY: 3.30, posZ: 0.50, yawDeg: -6,
          width: 7.8, height: 1.45, length: 4.6,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12, edgeTaper: 0.16
        }),
        // 3. Lower stepped shelf bench on east side
        createRock2Layer('rock_slab', {
          name: 'Basal Reef Bench',
          combineMode: 'smooth_union',
          blendRadius: 0.30,
          stoneTone: 'cobble',
          seed: 8149 + s,
          posX: 2.2, posY: 0.6, posZ: 0.9, yawDeg: 14,
          width: 4.6, height: 1.3, length: 3.4,
          planShape: 'plate', dipAngleDeg: -4, roundness: 0.14
        }),
        // 4. Boolean Subtraction: Deep basal surge cave hollow strictly beneath the thick canopy
        createRock2Layer('custom_sculpt_rock', {
          name: 'Basal Surge Cave Alcove Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 8171 + s,
          posX: -0.4, posY: 0.72, posZ: 1.05, yawDeg: 8,
          width: 4.5, height: 1.65, length: 2.80,
          analyticBlend: 0.80, expHoriz: 0.92, expVert: 0.78, roundness: 0.36, flatBottom: 0.0
        }),
        // 5. 3D Sculpt Layer: Eroded overhang lip & stalactitic ribs anchored directly in canopy underside
        createRock2Layer('sculpt_layer', {
          name: 'Overhang Lip & Reef Spurs',
          brushOp: 'add',
          brushRadius: 0.65,
          brushStrength: 0.42,
          dabs: [
            { x: -1.6, y: 3.12, z: 1.45, nx: -0.15, ny: -0.88, nz: 0.45, tx: 0.9, tz: 0.2, r: 0.65, s: 0.38, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
            { x: -0.2, y: 3.05, z: 1.55, nx: 0.0, ny: -0.90, nz: 0.42, tx: 1.0, tz: 0.0, r: 0.62, s: 0.36, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 },
            { x:  1.4, y: 3.85, z: 1.00, nx: 0.1, ny: 0.96, nz: 0.25, tx: 0.95, tz: 0.1, r: 0.90, s: 0.50, h: 0.55, op: 'carve', tone: 'inherit', strokeId: 3 }
          ]
        }),
        // 6. Seafloor limestone rubble underneath overhang
        createRock2Layer('small_rock', {
          name: 'Alcove Floor Reef Scree',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 8201 + s,
          posX: -0.6, posY: 0.0, posZ: 1.6,
          width: 0.85, height: 0.55, length: 0.78,
          clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 6.4, scatterLength: 3.6, minSpacing: 0.95,
            shapeVariety: 0.85, scaleMin: 0.48, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'shelf-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.82, strataStrength: 0.88, strataFreq: 5.4,
            cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 4, patinaStrength: 0.50, seed: 8221, simDriven: false
          }
        },
        {
          id: 'shelf-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.70, basalNotchDepth: 0.72, basalNotchHeight: 0.14,
            cornerRound: 0.34, solutionPitting: 0.42, stainStrength: 0.58,
            seed: 8239, simDriven: false
          }
        },
        {
          id: 'shelf-tafoni',
          type: 'tafoni_honeycomb',
          enabled: true,
          params: {
            strength: 0.46, cavityScale: 2.15, cavityDepth: 0.58, shelterBias: 0.94,
            heightMin: 0.14, heightMax: 0.78, tier2Weight: 0.70, ribThickness: 1.15,
            stainStrength: 0.54, seed: 8257, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'spur-groove-pinnacle-reef',
    code: '07',
    name: 'Spur-and-Groove Reef Buttress',
    geologyType: 'carbonate',
    badge: 'ARRAY FINS + SPIRES + BOOLEAN',
    recipe: 'Carbonate Reef Ridge · Parallel Wave-Surge Spurs · Fluted Sea-Stack Pinnacle & Surge Channels',
    photoRef: 'Submarine Spur-and-Groove Carbonate Reef & Pinnacle',
    resolution: 76,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 38,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const s = seed % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        // 1. Primary submerged reef spine
        createRock2Layer('linear_dike', {
          name: 'Central Reef Limestone Spine',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 9104 + s,
          posX: 0.0, posY: 0.0, posZ: -0.6,
          width: 9.8, height: 4.4, length: 2.0,
          linearStyle: 'strike_rib', dipTiltDeg: 10, crestSharpness: 0.48,
          spineSegments: 4, crestUndulation: 0.36, wallTaper: 0.32, strikeBow: 0.16, roundness: 0.16
        }),
        // 2. Parallel carbonate spur buttresses separated by surge channels
        createRock2Layer('linear_dike', {
          name: 'Parallel Surge-Groove Reef Spurs',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'limestone',
          seed: 9133 + s,
          width: 7.8, height: 3.1, length: 1.55,
          linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.45,
          spineSegments: 3, crestUndulation: 0.30, wallTaper: 0.28, roundness: 0.18,
          generator: createRock2Generator('array', {
            seed: 9149 + s,
            arrayMode: 'parallel_fins', countZ: 4, countX: 1,
            finCorridorWidth: 2.65, finLengthVar: 0.32, rowStagger: 0.28,
            heightVariation: 0.26, scaleVariation: 0.16, yawJitterDeg: 6, tiltJitterDeg: 2,
            shapeVariety: 0.74, uniqueSeeds: 1
          })
        }),
        // 3. Dominant fluted reef sea-stack on the west flank
        createRock2Layer('spire_pinnacle', {
          name: 'Fluted Reef Sea-Stack Horn',
          combineMode: 'smooth_union',
          blendRadius: 0.42,
          stoneTone: 'cobble',
          seed: 9177 + s,
          posX: -2.4, posY: 0.0, posZ: -0.8,
          width: 3.5, height: 6.2, length: 3.3,
          spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14,
          taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, twistDeg: 10, flatCap: 0.12
        }),
        // 4. Stepped carbonate terrace slab across the reef mid-bench
        createRock2Layer('rock_slab', {
          name: 'Stepped Carbonate Reef Terrace',
          combineMode: 'smooth_union',
          blendRadius: 0.30,
          stoneTone: 'limestone',
          seed: 9199 + s,
          posX: 0.6, posY: 1.8, posZ: 0.2, yawDeg: -10,
          width: 5.2, height: 0.95, length: 3.2,
          planShape: 'ledge', dipAngleDeg: 8, roundness: 0.12
        }),
        // 5. Boolean Surge Channel Notch cutting across the reef crest
        createRock2Layer('custom_sculpt_rock', {
          name: 'Transverse Surge Channel Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 9203 + s,
          posX: 1.2, posY: 2.4, posZ: 0.4, yawDeg: 82,
          width: 5.8, height: 2.4, length: 1.35,
          analyticBlend: 0.70, roundness: 0.28, flatBottom: 0.0
        }),
        // 6. Seafloor rubble tucked inside the surge grooves
        createRock2Layer('small_rock', {
          name: 'Surge-Groove Reef Cobbles',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 9241 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2,
          width: 0.85, height: 0.55, length: 0.75,
          clastStyle: 'subrounded', roundness: 0.30,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 8.6, scatterLength: 6.8, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'spur-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.88, strataFreq: 5.2,
            cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03,
            strataTiltDeg: 14, patinaStrength: 0.50, seed: 9261, simDriven: false
          }
        },
        {
          id: 'spur-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.58, basalNotchDepth: 0.48, basalNotchHeight: 0.12,
            cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.52,
            seed: 9277, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'hydrothermal-sulfide-chimneys',
    code: '08',
    name: 'Deep-Sea Hydrothermal Chimneys',
    geologyType: 'volcanic',
    badge: 'SPIRES + FLANGES + BOOLEAN',
    recipe: 'Clustered Obsidian Vent Towers · Anchored Mineral Flanges · Hollowed Orifices & Crust Cracks',
    photoRef: 'Deep-Ocean Black Smoker Sulfide Chimneys & Pillow Mound',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.0,
    embedDepth: 0.42,
    camYawDeg: 30,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 61;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        // 1. Primary dark sulfide chimney tower
        createRock2Layer('spire_pinnacle', {
          name: 'Primary Sulfide Smoker Chimney',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 9404 + s,
          posX: -0.35, posY: 0.0, posZ: -0.15,
          width: 3.2, height: 7.4, length: 3.0,
          spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14,
          taper: 0.44, buttressRibs: 4, fluteDepth: 0.28, twistDeg: 12, flatCap: 0.16
        }),
        // 2. Radial satellite vent spires tightly clustered into the mound
        createRock2Layer('spire_pinnacle', {
          name: 'Satellite Sulfide Chimney Cluster',
          combineMode: 'smooth_union',
          blendRadius: 0.38,
          stoneTone: 'basalt',
          seed: 9419 + s,
          width: 2.1, height: 5.2, length: 2.0,
          spireStyle: 'karst_razor', facetSides: 7, roundness: 0.16,
          taper: 0.42, buttressRibs: 3, fluteDepth: 0.24, flatCap: 0.18,
          generator: createRock2Generator('array', {
            arrayMode: 'radial', radialCount: 5, ringRadius: 1.65,
            arcAngleDeg: 310, spacingJitter: 0.22, scaleVariation: 0.28,
            heightVariation: 0.34, yawJitterDeg: 120, tiltJitterDeg: 5,
            shapeVariety: 0.80, uniqueSeeds: 1
          })
        }),
        // 3. Horizontal mineral flange collars anchored squarely through chimney core
        createRock2Layer('rock_slab', {
          name: 'Hydrothermal Mineral Flange Collars',
          combineMode: 'smooth_union',
          blendRadius: 0.26,
          stoneTone: 'clay',
          seed: 9447 + s,
          width: 3.4, height: 0.55, length: 3.2,
          planShape: 'plate', dipAngleDeg: 3, roundness: 0.16,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -0.4, startY: 1.8, startZ: -0.1,
            endX:   -0.2, endY:   3.6, endZ: -0.2,
            countX: 2, scaleMin: 0.85, scaleMax: 1.15,
            lateralJitter: 0.12, yawJitterDeg: 180, uniqueSeeds: 1
          })
        }),
        // 4. Volcanic pillow mound pedestal base
        createRock2Layer('big_boulder', {
          name: 'Basalt Pillow Mound Base',
          combineMode: 'smooth_union',
          blendRadius: 0.48,
          stoneTone: 'obsidian',
          seed: 9477 + s,
          width: 6.4, height: 2.2, length: 5.8,
          boulderStyle: 'subrounded', roundness: 0.32, flatBottom: 0.80
        }),
        // 5. Boolean Vent Throat Cutter hollowing the top chimney orifice
        createRock2Layer('custom_sculpt_rock', {
          name: 'Chimney Vent Throat Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.12,
          stoneTone: 'obsidian',
          seed: 9501 + s,
          posX: -0.35, posY: 6.9, posZ: -0.15,
          width: 1.10, height: 2.2, length: 1.05,
          analyticBlend: 0.90, expHoriz: 1.0, expVert: 0.4, roundness: 0.25, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        {
          id: 'vent-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.78, strataStrength: 0.54, strataFreq: 6.5,
            cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03,
            strataTiltDeg: 6, patinaStrength: 0.60, seed: 9521, simDriven: false
          }
        },
        {
          id: 'vent-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.46, crackScale: 1.40, skinDepth: 0.10, apertureScale: 1.50,
            warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.20,
            grikeRound: 0.15, seed: 9539, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'noaa-steep-pillow-cascade',
    code: '09',
    shortName: 'Cascade',
    name: 'Steep Draped Pillow-Lava Cascade',
    geologyType: 'volcanic',
    badge: '5 SPLINES + RIDGE + CRACKS',
    recipe: 'Steep Ridge Core · 5 Draped Cascading Lava-Tube Splines · Inter-Tube Silt Valleys & Rope Strata',
    photoRef: 'NOAA Steep Draped Pillow-Tube Escarpment',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.45,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 83;
      const doc = createDefaultRock2Document('stack-smooth-rock');
      doc.layers = [
        // 1. Steep volcanic ridge core backing the draped lava tubes
        createRock2Layer('cliff_block', {
          name: 'Volcanic Escarpment Core',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 10103 + s,
          posX: 0.0, posY: 0.0, posZ: -1.6,
          width: 7.4, height: 6.2, length: 4.2,
          cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.44, flatBottom: 0.92
        }),
        // 2. Central steep cascading lava tube
        createRock2Layer('custom_sculpt_rock', {
          name: 'Central Steep Lava Tube',
          combineMode: 'smooth_union',
          blendRadius: 0.36,
          stoneTone: 'obsidian',
          seed: 10121 + s,
          width: 1.65, height: 1.55, length: 1.75,
          analyticBlend: 0.86, expHoriz: 0.95, expVert: 0.92, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 10129 + s,
            splineMode: 'wall',
            knots: [
              { x: -0.2, y: 5.6, z: -1.8, scale: 0.86 },
              { x:  0.1, y: 3.6, z: -0.2, scale: 1.04 },
              { x:  0.3, y: 1.8, z:  1.4, scale: 1.12 },
              { x:  0.4, y: 0.3, z:  3.0, scale: 1.18 }
            ],
            count: 7, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.36, intraBlend: 0.54, uniqueSeeds: 1
          })
        }),
        // 3. West diagonal draped lava lobe
        createRock2Layer('custom_sculpt_rock', {
          name: 'West Draped Lava Tube',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'basalt',
          seed: 10147 + s,
          width: 1.50, height: 1.45, length: 1.60,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 10159 + s,
            splineMode: 'wall',
            knots: [
              { x: -1.1, y: 5.0, z: -1.4, scale: 0.88 },
              { x: -2.2, y: 2.9, z:  0.2, scale: 1.05 },
              { x: -3.2, y: 0.5, z:  2.2, scale: 1.14 }
            ],
            count: 6, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
          })
        }),
        // 4. East bifurcating draped lava lobe
        createRock2Layer('custom_sculpt_rock', {
          name: 'East Bifurcating Lava Tube',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'basalt',
          seed: 10181 + s,
          width: 1.55, height: 1.45, length: 1.65,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 10193 + s,
            splineMode: 'wall',
            knots: [
              { x: 1.0, y: 5.2, z: -1.4, scale: 0.88 },
              { x: 2.3, y: 3.0, z:  0.1, scale: 1.06 },
              { x: 3.1, y: 0.5, z:  2.0, scale: 1.15 }
            ],
            count: 6, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
          })
        }),
        // 5. Outer flanking pillow toes
        createRock2Layer('small_rock', {
          name: 'Cascade Basal Pillow Lobes',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 10217 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4,
          width: 1.25, height: 0.82, length: 1.10,
          clastStyle: 'subrounded', roundness: 0.42,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 8, outerRadius: 4.4,
            fanSpreadDeg: 220, pileHeight: 0.32, scaleMin: 0.55, scaleMax: 1.30, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'cascade-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.66, strataStrength: 0.52, strataFreq: 7.0,
            cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.04,
            strataTiltDeg: 22, patinaStrength: 0.48, seed: 10241, simDriven: false
          }
        },
        {
          id: 'cascade-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.48, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55,
            warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25,
            grikeRound: 0.16, seed: 10259, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'cenote-speleothem-vault',
    code: '10',
    shortName: 'Cenote',
    name: 'Flooded Cenote Speleothem Vault',
    geologyType: 'carbonate',
    badge: 'BOOLEAN VAULT + COLUMNS + SCULPT',
    recipe: 'Eroded Karst Canopy · Boolean Grotto Hollow · Rooted Speleothem Pillars & Stalagmites',
    photoRef: 'Flooded Limestone Cenote Stalactite & Column Cavern',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 24,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 79;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Thick karst cavern backwall
        createRock2Layer('cliff_block', {
          name: 'Cenote Limestone Backwall',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 10403 + s,
          posX: 0.0, posY: 0.0, posZ: -2.2,
          width: 9.2, height: 6.0, length: 3.4,
          cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
        }),
        // 2. Irregular tiered karst cavern roof canopy
        createRock2Layer('rock_slab', {
          name: 'Cenote Cavern Roof Canopy',
          combineMode: 'smooth_union',
          blendRadius: 0.36,
          stoneTone: 'limestone',
          seed: 10421 + s,
          posX: 0.0, posY: 4.15, posZ: 0.35, yawDeg: 4,
          width: 9.2, height: 1.55, length: 5.6,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16
        }),
        // 2b. Stepped upper reef crown ridge breaking flat ceiling silhouette
        createRock2Layer('cliff_block', {
          name: 'Upper Karst Crown Outcrop',
          combineMode: 'smooth_union',
          blendRadius: 0.38,
          stoneTone: 'cobble',
          seed: 10433 + s,
          posX: -1.4, posY: 4.65, posZ: -0.6, yawDeg: -14,
          width: 5.6, height: 1.85, length: 3.6,
          cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.35, flatBottom: 0.20
        }),
        // 3. Boolean Hollow carving the submerged cavern vault beneath the roof
        createRock2Layer('custom_sculpt_rock', {
          name: 'Cenote Grotto Chamber Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.18,
          stoneTone: 'cobble',
          seed: 10447 + s,
          posX: 0.1, posY: 1.55, posZ: 0.65,
          width: 6.4, height: 2.95, length: 3.9,
          analyticBlend: 0.78, expHoriz: 0.92, expVert: 0.85, roundness: 0.38, flatBottom: 0.0
        }),
        // 4. Rooted speleothem karst columns spanning cavern floor to ceiling
        createRock2Layer('spire_pinnacle', {
          name: 'Fused Speleothem Cavern Columns',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'limestone',
          seed: 10477 + s,
          width: 1.55, height: 5.3, length: 1.50,
          spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.20,
          taper: 0.10, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.32,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -2.9, startY: -0.2, startZ: 1.2,
            endX:    2.9, endY: -0.2, endZ: 1.0,
            countX: 3, scaleMin: 0.88, scaleMax: 1.18,
            lateralJitter: 0.45, heightVariation: 0.12, yawJitterDeg: 180, uniqueSeeds: 1
          })
        }),
        // 5. 3D Sculpt Layer: Hanging stalactite ceiling curtains anchored firmly into canopy underside
        createRock2Layer('sculpt_layer', {
          name: 'Hanging Stalactite Curtains',
          brushOp: 'add',
          brushRadius: 0.55,
          brushStrength: 0.46,
          dabs: [
            { x: -1.3, y: 3.65, z: 1.45, nx: 0.0, ny: -0.96, nz: 0.25, tx: 1.0, tz: 0.0, r: 0.65, s: 0.46, h: 0.40, op: 'add', tone: 'inherit', strokeId: 1 },
            { x:  1.4, y: 3.65, z: 1.55, nx: 0.0, ny: -0.96, nz: 0.25, tx: 1.0, tz: 0.0, r: 0.62, s: 0.44, h: 0.40, op: 'add', tone: 'inherit', strokeId: 2 },
            { x:  0.0, y: 3.70, z: 1.85, nx: 0.0, ny: -0.95, nz: 0.30, tx: 1.0, tz: 0.0, r: 0.58, s: 0.42, h: 0.40, op: 'add', tone: 'inherit', strokeId: 3 }
          ]
        }),
        // 6. Wide-based rooted floor stalagmites emerging cleanly from cave silt
        createRock2Layer('spire_pinnacle', {
          name: 'Submerged Floor Stalagmites',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 10501 + s,
          posX: 0.2, posY: -0.15, posZ: 2.3,
          width: 1.05, height: 1.55, length: 1.00,
          spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22,
          taper: 0.36, buttressRibs: 3, fluteDepth: 0.16, flatCap: 0.18,
          generator: createRock2Generator('scatter', {
            count: 5, scatterWidth: 5.2, scatterLength: 2.2, minSpacing: 1.05,
            shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'cenote-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.82, strataStrength: 0.78, strataFreq: 5.6,
            cragRoughness: 0.74, microGrain: 0.50, edgeSoften: 0.03,
            strataTiltDeg: 4, patinaStrength: 0.56, seed: 10521, simDriven: false
          }
        },
        {
          id: 'cenote-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.48, basalNotchDepth: 0.14, basalNotchHeight: 0.10,
            cornerRound: 0.26, solutionPitting: 0.38, stainStrength: 0.52,
            seed: 10539, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'brecciated-pillow-ridge',
    code: '11',
    shortName: 'Nodules',
    name: 'Brecciated Pillow-Nodule Ridge',
    geologyType: 'volcanic',
    badge: 'RIDGE + SPLATTER + FAULT',
    recipe: 'Low Sheet-Lava Ridge · Protruding Pillow-Basalt Nodules · Cooling Joint Shear & Seafloor Rubble',
    photoRef: 'NOAA Brecciated Pillow-Nodule Seafloor Flow',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.8,
    embedDepth: 0.36,
    camYawDeg: 34,
    camPitchDeg: 24,
    buildDoc: (seed) => {
      const s = seed % 71;
      const doc = createDefaultRock2Document('stack-boulder-pile');
      doc.layers = [
        // 1. Low submarine sheet-flow base mound
        createRock2Layer('linear_dike', {
          name: 'Broad Volcanic Sheet-Flow Mound',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 11104 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 18,
          width: 9.6, height: 1.55, length: 4.8,
          linearStyle: 'strike_rib', dipTiltDeg: 6, crestSharpness: 0.18,
          spineSegments: 4, crestUndulation: 0.38, wallTaper: 0.25, strikeBow: 0.20, roundness: 0.36
        }),
        // 2. Protruding bulbous & fractured basalt pillow nodules across crest
        createRock2Layer('big_boulder', {
          name: 'Extruded Pillow-Basalt Nodules',
          combineMode: 'smooth_union',
          blendRadius: 0.10,
          stoneTone: 'basalt',
          seed: 11131 + s,
          posX: 0.0, posY: 0.72, posZ: 0.0,
          width: 1.95, height: 1.65, length: 1.80,
          boulderStyle: 'subrounded', facetCount: 10, roundness: 0.34, flatBottom: 0.45,
          generator: createRock2Generator('scatter', {
            count: 14, scatterWidth: 8.2, scatterLength: 4.6, minSpacing: 0.95,
            shapeVariety: 0.90, scaleMin: 0.62, scaleMax: 1.38, uniqueSeeds: 1
          })
        }),
        // 3. Smaller quenched basalt breccia clasts around flanks
        createRock2Layer('small_rock', {
          name: 'Quenched Breccia Clast Apron',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 11167 + s,
          width: 0.98, height: 0.72, length: 0.92,
          clastStyle: 'angular', facetCount: 8, roundness: 0.22,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 12, outerRadius: 5.4,
            fanSpreadDeg: 340, pileHeight: 0.32, scaleMin: 0.55, scaleMax: 1.32, uniqueSeeds: 1
          })
        }),
        // 4. Transverse cooling fracture cutting the nodule ridge
        createRock2Layer('split_fault', {
          name: 'Sheet-Flow Cooling Joint',
          splitMode: 'single_plane',
          stoneTone: 'obsidian',
          originX: 0.4, originY: 0.8, originZ: 0.0,
          strikeYawDeg: 78, dipPitchDeg: 68,
          macroWavinessAmp: 0.14, microJaggednessAmp: 0.02,
          crackGapWidth: 0.14, lipChamfer: 0.05,
          normalHeave: 0.08, strikeSlip: 0.14, dipSlip: 0.08,
          seed: 11197 + s
        })
      ];
      doc.weatheringStack = [
        {
          id: 'nodule-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.78, strataStrength: 0.32, strataFreq: 5.0,
            cragRoughness: 0.74, microGrain: 0.58, edgeSoften: 0.03,
            strataTiltDeg: 8, patinaStrength: 0.54, seed: 11213, simDriven: false
          }
        },
        {
          id: 'nodule-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.48, crackScale: 1.45, skinDepth: 0.10, apertureScale: 1.50,
            warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.20,
            grikeRound: 0.15, seed: 11229, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'reef-dropoff-sea-cave',
    code: '12',
    shortName: 'Sea Cave',
    name: 'Reef Drop-Off Wall & Sea Cave',
    geologyType: 'carbonate',
    badge: 'CLIFF + PORTAL + SCULPT',
    recipe: 'Tall Stepped Reef Drop-Off · Twin-Chamber Sea-Cave Portal · Projecting Ledges & Basal Talus',
    photoRef: 'Deep Reef Drop-Off Cliff & Underwater Sea-Cave Portal',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.44,
    camYawDeg: 22,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 67;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Tall vertical reef drop-off cliff wall
        createRock2Layer('cliff_block', {
          name: 'Reef Drop-Off Escarpment',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 12103 + s,
          posX: 0.0, posY: 0.0, posZ: -0.8,
          width: 9.2, height: 6.4, length: 4.6,
          cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
        }),
        // 2. Upper projecting carbonate shelf terrace
        createRock2Layer('rock_slab', {
          name: 'Upper Drop-Off Reef Terrace',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'limestone',
          seed: 12127 + s,
          posX: -0.6, posY: 4.4, posZ: 0.6, yawDeg: 6,
          width: 7.4, height: 1.25, length: 3.6,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
        }),
        // 3. Mid-wall projecting reef cornice
        createRock2Layer('rock_slab', {
          name: 'Mid-Wall Reef Cornice',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'cobble',
          seed: 12149 + s,
          posX: 2.2, posY: 2.6, posZ: 1.0, yawDeg: -10,
          width: 4.6, height: 0.95, length: 2.8,
          planShape: 'plate', dipAngleDeg: -4, roundness: 0.12
        }),
        // 4. Boolean Subtraction: Tall craggy floor-grounded gothic fissure cave mouth (open to seabed!)
        createRock2Layer('linear_dike', {
          name: 'Sea-Cave Gothic Fissure Throat',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 12171 + s,
          posX: -0.25, posY: -0.40, posZ: 0.90, yawDeg: 78,
          width: 5.8, height: 4.45, length: 3.15,
          linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.28, strikeBow: 0.22, roundness: 0.10
        }),
        // 5. Boolean Chamfer Cut: Stepped asymmetric cave brow & wide seabed alcove floor
        createRock2Layer('cliff_block', {
          name: 'Asymmetric Cave Brow & Floor Alcove',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 12199 + s,
          posX: 0.40, posY: -0.45, posZ: 1.05, yawDeg: -14,
          width: 3.35, height: 3.45, length: 4.85,
          cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.10, batterTaper: 0.22, flatBottom: 0.0
        }),
        // 6. 3D Sculpt Layer: Jagged stalactitic ceiling teeth at cave entrance
        createRock2Layer('sculpt_layer', {
          name: 'Sea-Cave Entrance Jagged Ribs',
          brushOp: 'add',
          brushRadius: 0.55,
          brushStrength: 0.48,
          dabs: [
            { x: -0.95, y: 3.35, z: 1.35, nx: 0.2, ny: -0.92, nz: 0.32, tx: 0.9, tz: 0.2, r: 0.60, s: 0.44, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
            { x:  0.85, y: 2.95, z: 1.20, nx: -0.2, ny: -0.90, nz: 0.38, tx: 0.9, tz: -0.2, r: 0.58, s: 0.42, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
          ]
        }),
        // 6. Basal fallen limestone talus outside cave mouth
        createRock2Layer('small_rock', {
          name: 'Cave-Mouth Reef Talus',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 12227 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8,
          width: 0.95, height: 0.62, length: 0.88,
          clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 7.4, scatterLength: 3.6, minSpacing: 1.05,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.30, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'seacave-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.90, strataFreq: 5.5,
            cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03,
            strataTiltDeg: 6, patinaStrength: 0.54, seed: 12251, simDriven: false
          }
        },
        {
          id: 'seacave-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.62, basalNotchDepth: 0.48, basalNotchHeight: 0.12,
            cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54,
            seed: 12269, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'fractured-basalt-caprock-wall',
    code: '13',
    shortName: 'Caprock',
    name: 'Fractured Basalt Caprock Wall',
    geologyType: 'volcanic',
    badge: 'COLUMNS + CAPROCK + FAULT',
    recipe: 'Ribbed Basalt Wall · Shattered Conjugate Caprock Crown · Angular Column-Drum Talus Apron',
    photoRef: 'Coastal Basalt Column Wall & Shattered Caprock Scree',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 61;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        // 1. Tall ribbed basalt lower colonnade wall
        createRock2Layer('basalt_column', {
          name: 'Tight Vertical Basalt Ribs',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 13103 + s,
          width: 1.05, height: 4.8, length: 1.05,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09,
          edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
          generator: createRock2Generator('array', {
            seed: 13119 + s,
            arrayMode: 'colonnade_wall',
            startX: -5.2, startY: 0.0, startZ: -1.0,
            endX:    5.2, endY:   0.0, endZ: -0.6,
            countX: 11, colonnadeRanks: 2, cellSpacing: 0.92,
            terraceSteps: 4, terraceDrop: 0.35, radialLeanDeg: 2.5,
            heightVariation: 0.16, scaleVariation: 0.08,
            yawJitterDeg: 14, tiltJitterDeg: 2.0, shapeVariety: 0.45, uniqueSeeds: 1
          })
        }),
        // 2. Massive fractured volcanic caprock crown resting atop the basalt ribs
        createRock2Layer('cliff_block', {
          name: 'Fractured Basalt Caprock Crown',
          combineMode: 'smooth_union',
          blendRadius: 0.24,
          stoneTone: 'basalt',
          seed: 13147 + s,
          posX: 0.0, posY: 3.45, posZ: -0.9, yawDeg: 4,
          width: 10.2, height: 2.65, length: 3.2,
          cliffProfile: 'rampart', facetCount: 12, roundness: 0.08, batterTaper: 0.20, flatBottom: 0.15
        }),
        // 3. Conjugate shear jointing shattering the caprock & upper wall
        createRock2Layer('split_fault', {
          name: 'Caprock Conjugate Shear Set',
          splitMode: 'conjugate_pair',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 3.8, originZ: -0.8,
          strikeYawDeg: 18, dipPitchDeg: 68, conjugateAngleDeg: 58,
          planeCount: 2, spacing: 2.2, spacingJitter: 0.20,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
          crackGapWidth: 0.13, lipChamfer: 0.05,
          normalHeave: 0.07, strikeSlip: 0.14, dipSlip: 0.14,
          seed: 13177 + s
        }),
        // 4. Dense angular fallen basalt column drums & talus at the base
        createRock2Layer('small_rock', {
          name: 'Basal Column-Drum Talus Apron',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 13209 + s,
          posX: 0.0, posY: 0.0, posZ: 1.0,
          width: 0.95, height: 0.65, length: 0.92,
          clastStyle: 'angular', facetCount: 6, roundness: 0.10,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 12, outerRadius: 4.8,
            fanSpreadDeg: 165, pileHeight: 0.42, scaleMin: 0.55, scaleMax: 1.40, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'caprock-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.76, strataStrength: 0.42, strataFreq: 5.5,
            cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025,
            strataTiltDeg: 8, patinaStrength: 0.56, seed: 13241, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'twin-portal-reef-bridge',
    code: '14',
    shortName: 'Bridge',
    name: 'Twin-Portal Limestone Reef Bridge',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + DUAL PORTALS + SLAB',
    recipe: 'Curved Reef Limestone Span · Twin Asymmetric Swim-Through Portals · Stepped Crown & Dissolution',
    photoRef: 'Dual-Arch Underwater Limestone Reef Bridge',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.2,
    embedDepth: 0.44,
    camYawDeg: 20,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 59;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        // 1. Wide gently curving reef massif along S-spline
        createRock2Layer('cliff_block', {
          name: 'Reef Bridge Limestone Massif',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 14103 + s,
          width: 3.2, height: 4.2, length: 3.4,
          cliffProfile: 'stepped', ledgeStep: 0.32, roundness: 0.12, batterTaper: 0.18,
          generator: createRock2Generator('spline', {
            seed: 14119 + s,
            splinePreset: 'arc',
            knots: [
              { x: -4.8, y: 0.0, z:  1.0, scale: 1.05 },
              { x: -1.6, y: 0.3, z: -0.4, scale: 1.08 },
              { x:  1.6, y: 0.2, z: -0.5, scale: 1.04 },
              { x:  4.8, y: 0.0, z:  0.9, scale: 1.02 }
            ],
            count: 8, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
          })
        }),
        // 2. Flat stepped upper reef deck across both spans
        createRock2Layer('rock_slab', {
          name: 'Upper Carbonate Bridge Deck',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'limestone',
          seed: 14149 + s,
          posX: 0.0, posY: 3.25, posZ: -0.2, yawDeg: 4,
          width: 9.8, height: 1.15, length: 3.6,
          planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
        }),
        // 2.5. Solid West Pier Buttress so the bridge foot is wide & grounded
        createRock2Layer('cliff_block', {
          name: 'West Bridge Pier Buttress',
          combineMode: 'smooth_union',
          blendRadius: 0.30,
          stoneTone: 'cobble',
          seed: 14161 + s,
          posX: -4.45, posY: 0.0, posZ: 0.65, yawDeg: 8,
          width: 2.8, height: 3.3, length: 3.1,
          cliffProfile: 'stepped', ledgeStep: 0.32, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
        }),
        // 3. Boolean Portal 1 (West angular stepped swim-through open to seabed!)
        createRock2Layer('cliff_block', {
          name: 'West Reef Swim-Through Portal',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 14177 + s,
          posX: -1.95, posY: -0.35, posZ: 0.0, yawDeg: 10,
          width: 2.40, height: 3.05, length: 5.6,
          cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.30, flatBottom: 0.0
        }),
        // 4. Boolean Portal 2 (East peaked fissure surge arch open to seabed!)
        createRock2Layer('linear_dike', {
          name: 'East Surge Arch Portal',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 14201 + s,
          posX: 2.15, posY: -0.35, posZ: -0.1, yawDeg: 82,
          width: 5.4, height: 2.95, length: 2.15,
          linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.25, strikeBow: 0.18, roundness: 0.12
        }),
        // 5. Basal rubble under portals
        createRock2Layer('small_rock', {
          name: 'Bridge Pier Rubble',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 14233 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6,
          width: 0.90, height: 0.58, length: 0.82,
          clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', {
            count: 7, scatterWidth: 8.6, scatterLength: 4.2, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'bridge-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.84, strataStrength: 0.88, strataFreq: 5.4,
            cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 4, patinaStrength: 0.52, seed: 14251, simDriven: false
          }
        },
        {
          id: 'bridge-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.58, basalNotchDepth: 0.34, basalNotchHeight: 0.10,
            cornerRound: 0.30, solutionPitting: 0.38, stainStrength: 0.52,
            seed: 14269, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'submarine-sheet-flow-terraces',
    code: '15',
    shortName: 'Terraces',
    name: 'Submarine Sheet-Flow Terraces',
    geologyType: 'volcanic',
    badge: 'STEPPED SLABS + FAULT + TALUS',
    recipe: '4 Cascading Sheet-Lava Shelves · Graben Fracture Notch · Quenched Volcanic Slab Rubble',
    photoRef: 'NOAA Stepped Basalt Sheet-Flow Terraces & Fault Scarp',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 32,
    camPitchDeg: 22,
    buildDoc: (seed) => {
      const s = seed % 53;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Upper basalt flow terrace
        createRock2Layer('rock_slab', {
          name: 'Upper Sheet-Flow Terrace',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 15103 + s,
          posX: -1.4, posY: 2.6, posZ: -1.6, yawDeg: -12,
          width: 6.4, height: 1.45, length: 4.4,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.10
        }),
        // 2. Mid-upper stepped lava shelf
        createRock2Layer('rock_slab', {
          name: 'Mid Sheet-Flow Shelf',
          combineMode: 'smooth_union',
          blendRadius: 0.24,
          stoneTone: 'basalt',
          seed: 15121 + s,
          posX: 0.2, posY: 1.55, posZ: -0.2, yawDeg: 6,
          width: 8.2, height: 1.45, length: 5.2,
          planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
        }),
        // 3. Lower broad volcanic sheet apron
        createRock2Layer('rock_slab', {
          name: 'Basal Sheet-Flow Apron',
          combineMode: 'smooth_union',
          blendRadius: 0.24,
          stoneTone: 'obsidian',
          seed: 15149 + s,
          posX: 0.8, posY: 0.35, posZ: 1.2, yawDeg: -8,
          width: 9.2, height: 1.35, length: 5.8,
          planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
        }),
        // 4. Stepped rear scarp buttress
        createRock2Layer('cliff_block', {
          name: 'Rear Volcanic Scarp',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'obsidian',
          seed: 15171 + s,
          posX: -1.4, posY: 0.0, posZ: -1.8, yawDeg: -10,
          width: 6.0, height: 4.4, length: 3.4,
          cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.24, flatBottom: 0.94
        }),
        // 4b. Asymmetric East Wing Lava Terrace
        createRock2Layer('rock_slab', {
          name: 'East Offset Lava Wing',
          combineMode: 'smooth_union',
          blendRadius: 0.26,
          stoneTone: 'basalt',
          seed: 15189 + s,
          posX: 3.1, posY: 0.95, posZ: -0.7, yawDeg: 22,
          width: 4.2, height: 1.45, length: 3.6,
          planShape: 'ledge', dipAngleDeg: 6, roundness: 0.10
        }),
        // 5. Diagonal graben fault notch cutting across the lava shelves
        createRock2Layer('split_fault', {
          name: 'Diagonal Graben Shear Fracture',
          splitMode: 'conjugate_pair',
          stoneTone: 'obsidian',
          originX: 0.2, originY: 1.8, originZ: 0.0,
          strikeYawDeg: 32, dipPitchDeg: 74, conjugateAngleDeg: 60,
          planeCount: 2, spacing: 2.3, spacingJitter: 0.20,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
          crackGapWidth: 0.14, lipChamfer: 0.05,
          normalHeave: 0.08, strikeSlip: 0.18, dipSlip: 0.18,
          seed: 15203 + s
        }),
        // 6. Angular quenched basalt slab rubble
        createRock2Layer('small_rock', {
          name: 'Quenched Lava Slab Rubble',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 15233 + s,
          posX: 0.5, posY: 0.0, posZ: 1.4,
          width: 1.05, height: 0.45, length: 0.95,
          clastStyle: 'angular', facetCount: 7, roundness: 0.12,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 8.2, scatterLength: 5.6, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'terrace-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.78, strataStrength: 0.68, strataFreq: 6.2,
            cragRoughness: 0.70, microGrain: 0.54, edgeSoften: 0.03,
            strataTiltDeg: 6, patinaStrength: 0.54, seed: 15251, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'karst-labyrinth-pillars',
    code: '16',
    shortName: 'Karst',
    name: 'Submerged Karst Labyrinth Pillars',
    geologyType: 'carbonate',
    badge: 'RADIAL SPIRES + LINTEL + FLUTES',
    recipe: 'Clustered Karst Reef Towers · Bridging Limestone Lintel · Surge Channels & Vertical Karren Flutes',
    photoRef: 'Submerged Karst Reef Towers & Eroded Limestone Pinnacles',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 47;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        // 1. Radial cluster of rugged marine karst towers
        createRock2Layer('spire_pinnacle', {
          name: 'Eroded Karst Reef Towers',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 16103 + s,
          width: 2.55, height: 6.2, length: 2.45,
          spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16,
          taper: 0.32, buttressRibs: 4, fluteDepth: 0.24, twistDeg: 8, flatCap: 0.14,
          generator: createRock2Generator('array', {
            arrayMode: 'radial', radialCount: 5, ringRadius: 2.55,
            arcAngleDeg: 300, spacingJitter: 0.25, scaleVariation: 0.24,
            heightVariation: 0.30, yawJitterDeg: 140, tiltJitterDeg: 4,
            shapeVariety: 0.80, uniqueSeeds: 1
          })
        }),
        // 2. Central bridging limestone lintel connecting two towers
        createRock2Layer('rock_slab', {
          name: 'Bridging Karst Limestone Lintel',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'limestone',
          seed: 16139 + s,
          posX: -0.4, posY: 3.15, posZ: 0.2, yawDeg: -16,
          width: 5.4, height: 1.15, length: 2.6,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.14
        }),
        // 3. Broad carbonate reef plinth tying tower bases together
        createRock2Layer('big_boulder', {
          name: 'Submerged Karst Reef Base',
          combineMode: 'smooth_union',
          blendRadius: 0.44,
          stoneTone: 'cobble',
          seed: 16171 + s,
          width: 7.4, height: 1.85, length: 6.6,
          boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
        }),
        // 4. Boolean Surge Gorge carving an open corridor between the pillars
        createRock2Layer('custom_sculpt_rock', {
          name: 'Karst Surge Channel Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 16201 + s,
          posX: -0.4, posY: 1.05, posZ: 0.4, yawDeg: -16,
          width: 2.15, height: 2.35, length: 7.4,
          analyticBlend: 0.72, expHoriz: 0.90, expVert: 0.96, roundness: 0.32, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        {
          id: 'karst-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.84, strataStrength: 0.84, strataFreq: 5.2,
            cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 6, patinaStrength: 0.54, seed: 16231, simDriven: false
          }
        },
        {
          id: 'karst-flutes',
          type: 'karren_flutes',
          enabled: true,
          params: {
            strength: 0.56, fluteScale: 1.85, fluteDepth: 0.62,
            sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92,
            seed: 16249, simDriven: false
          }
        },
        {
          id: 'karst-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.58, basalNotchDepth: 0.54, basalNotchHeight: 0.12,
            cornerRound: 0.28, solutionPitting: 0.38, stainStrength: 0.52,
            seed: 16267, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'sea-cave-keyhole-fissure',
    code: '17',
    shortName: 'Keyhole',
    name: 'Fissured Sea-Cave Keyhole Gorge',
    geologyType: 'carbonate',
    badge: 'GOTHIC FISSURE + SLABS + FAULT',
    recipe: 'Stratified Reef Bastion · Keyhole Fissure Tunnel · Projecting Ledges & Conjugate Shear',
    photoRef: 'Florida Springs / Mediterranean Keyhole Sea Cave Entrance',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.44,
    camYawDeg: 8,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 59;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Massive stratified carbonate reef bastion
        createRock2Layer('cliff_block', {
          name: 'Stratified Reef Cave Bastion',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 17103 + s,
          posX: 0.0, posY: 0.0, posZ: -0.2,
          width: 8.6, height: 6.2, length: 5.4,
          cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
        }),
        // 2. Flanking reef terrace ledge
        createRock2Layer('rock_slab', {
          name: 'West Overhanging Reef Ledge',
          combineMode: 'smooth_union',
          blendRadius: 0.30,
          stoneTone: 'limestone',
          seed: 17129 + s,
          posX: -2.4, posY: 3.85, posZ: 1.05, yawDeg: 14,
          width: 4.8, height: 1.15, length: 3.4,
          planShape: 'ledge', dipAngleDeg: 6, roundness: 0.12
        }),
        // 3. Boolean Keyhole Fissure Tunnel (tall narrow peaked ceiling + wide sandy floor!)
        createRock2Layer('linear_dike', {
          name: 'Peaked Keyhole Fissure Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.12,
          stoneTone: 'cobble',
          seed: 17159 + s,
          posX: 0.1, posY: -0.35, posZ: 0.0, yawDeg: 86,
          width: 9.0, height: 5.0, length: 2.55,
          linearStyle: 'knife_arete', crestSharpness: 0.56, wallTaper: 0.32, strikeBow: 0.22, roundness: 0.09
        }),
        // 4. Lower wider floor alcove widening the cave base onto the sand
        createRock2Layer('cliff_block', {
          name: 'Lower Seabed Cave Mouth Widener',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 17189 + s,
          posX: 0.15, posY: -0.45, posZ: 0.0, yawDeg: -6,
          width: 3.45, height: 2.65, length: 8.8,
          cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.30, flatBottom: 0.0
        }),
        // 5. Vertical fault joint above cave brow
        createRock2Layer('split_fault', {
          name: 'Cave Brow Tectonic Joint',
          splitMode: 'single_plane',
          stoneTone: 'obsidian',
          originX: 0.2, originY: 4.0, originZ: 0.5,
          strikeYawDeg: 84, dipPitchDeg: 78,
          macroWavinessAmp: 0.12, microJaggednessAmp: 0.02,
          crackGapWidth: 0.12, lipChamfer: 0.05,
          normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.10,
          seed: 17219 + s
        }),
        // 6. Basal fallen boulders inside cave mouth
        createRock2Layer('small_rock', {
          name: 'Cave Mouth Floor Talus',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 17249 + s,
          posX: 0.0, posY: 0.0, posZ: 2.2,
          width: 0.88, height: 0.55, length: 0.80,
          clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', {
            count: 7, scatterWidth: 6.8, scatterLength: 3.2, minSpacing: 1.05,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'keyhole-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.88, strataFreq: 5.5,
            cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03,
            strataTiltDeg: 5, patinaStrength: 0.54, seed: 17271, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'noaa-rope-lava-pillow-mound',
    code: '18',
    shortName: 'Rope Lava',
    name: 'Swirling Rope-Lava Pillow Dome',
    geologyType: 'volcanic',
    badge: '4 RADIAL SPLINES + CRACKS',
    recipe: 'Asymmetric Lava Dome · 4 Radiating Tube Splines · Quenched Breadcrust Cracks & Silt Pockets',
    photoRef: 'NOAA Radial Pillow-Lava Flow Dome',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 32,
    camPitchDeg: 22,
    buildDoc: (seed) => {
      const s = seed % 53;
      const doc = createDefaultRock2Document('stack-smooth-rock');
      doc.layers = [
        // 1. Central dome mound
        createRock2Layer('big_boulder', {
          name: 'Volcanic Pillow Dome Core',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 18103 + s,
          posX: 0.0, posY: 0.0, posZ: -0.2,
          width: 5.6, height: 3.4, length: 5.2,
          boulderStyle: 'subrounded', roundness: 0.45, flatBottom: 0.85
        }),
        // 2. North-to-South sweeping pillow tube
        createRock2Layer('custom_sculpt_rock', {
          name: 'Southward Sweeping Lava Tube',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'obsidian',
          seed: 18127 + s,
          width: 1.75, height: 1.55, length: 1.85,
          analyticBlend: 0.85, expHoriz: 0.96, expVert: 0.92, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 18139 + s,
            splineMode: 'wall',
            knots: [
              { x: -0.4, y: 2.9, z: -1.6, scale: 0.90 },
              { x:  0.2, y: 2.2, z:  0.4, scale: 1.08 },
              { x:  1.1, y: 0.9, z:  2.2, scale: 1.15 },
              { x:  1.8, y: 0.3, z:  3.6, scale: 1.18 }
            ],
            count: 7, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
          })
        }),
        // 3. West curved rope-lava lobe
        createRock2Layer('custom_sculpt_rock', {
          name: 'West Radial Lava Lobe',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'basalt',
          seed: 18163 + s,
          width: 1.65, height: 1.45, length: 1.75,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 18177 + s,
            splineMode: 'wall',
            knots: [
              { x: -0.6, y: 2.7, z: -0.5, scale: 0.90 },
              { x: -2.2, y: 1.8, z:  0.3, scale: 1.06 },
              { x: -3.5, y: 0.5, z:  1.4, scale: 1.12 }
            ],
            count: 6, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.38, intraBlend: 0.52, uniqueSeeds: 1
          })
        }),
        // 4. East curved pillow lobe
        createRock2Layer('custom_sculpt_rock', {
          name: 'East Radial Lava Lobe',
          combineMode: 'smooth_union',
          blendRadius: 0.34,
          stoneTone: 'basalt',
          seed: 18201 + s,
          width: 1.65, height: 1.45, length: 1.75,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
          generator: createRock2Generator('spline', {
            seed: 18219 + s,
            splineMode: 'wall',
            knots: [
              { x:  0.6, y: 2.6, z: -0.8, scale: 0.90 },
              { x:  2.3, y: 1.7, z: -0.4, scale: 1.06 },
              { x:  3.6, y: 0.4, z:  0.7, scale: 1.14 }
            ],
            count: 6, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.38, intraBlend: 0.52, uniqueSeeds: 1
          })
        }),
        // 5. Basal pillow buds
        createRock2Layer('small_rock', {
          name: 'Basal Pillow Buds',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 18241 + s,
          width: 1.15, height: 0.72, length: 1.05,
          clastStyle: 'subrounded', roundness: 0.42,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 8, outerRadius: 4.8,
            fanSpreadDeg: 320, pileHeight: 0.28, scaleMin: 0.55, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'rope-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.66, strataStrength: 0.56, strataFreq: 7.4,
            cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.04,
            strataTiltDeg: 18, patinaStrength: 0.48, seed: 18259, simDriven: false
          }
        },
        {
          id: 'rope-cracks',
          type: 'voronoi_cracks',
          enabled: true,
          params: {
            strength: 0.50, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55,
            warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25,
            grikeRound: 0.16, seed: 18277, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'tiered-table-reef-terraces',
    code: '19',
    shortName: 'Plates',
    name: 'Tiered Carbonate Plate Reef',
    geologyType: 'carbonate',
    badge: 'CANTILEVER PLATES + TAFONI',
    recipe: 'Stepped Reef Core · 4 Projecting Carbonate Shelf Plates · Surge Undercuts & Bio-Erosion',
    photoRef: 'Tiered Coral-Limestone Table Reef Shelves',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 36,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 47;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Craggy central carbonate reef pillar core
        createRock2Layer('cliff_block', {
          name: 'Reef Carbonate Spine Core',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 19103 + s,
          posX: -0.6, posY: 0.0, posZ: -0.6,
          width: 4.8, height: 5.6, length: 4.2,
          cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.22, flatBottom: 0.94
        }),
        // 2. Upper wide projecting shelf plate
        createRock2Layer('rock_slab', {
          name: 'Upper Reef Table Plate',
          combineMode: 'smooth_union',
          blendRadius: 0.30,
          stoneTone: 'limestone',
          seed: 19127 + s,
          posX: 0.4, posY: 4.1, posZ: -0.1, yawDeg: -10,
          width: 6.8, height: 0.95, length: 4.8,
          planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
        }),
        // 3. Mid-tier cantilevered East plate
        createRock2Layer('rock_slab', {
          name: 'Mid-Tier East Reef Plate',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'cobble',
          seed: 19151 + s,
          posX: 1.8, posY: 2.55, posZ: 0.75, yawDeg: 16,
          width: 5.6, height: 0.85, length: 4.2,
          planShape: 'plate', dipAngleDeg: -3, roundness: 0.18, edgeTaper: 0.24
        }),
        // 4. Lower West reef apron shelf
        createRock2Layer('rock_slab', {
          name: 'Lower West Reef Shelf',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'limestone',
          seed: 19179 + s,
          posX: -2.0, posY: 1.25, posZ: 1.0, yawDeg: -22,
          width: 5.2, height: 0.95, length: 3.8,
          planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16, edgeTaper: 0.20
        }),
        // 5. Basal rubble apron
        createRock2Layer('small_rock', {
          name: 'Under-Plate Reef Rubble',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 19207 + s,
          posX: 0.2, posY: 0.0, posZ: 1.2,
          width: 0.90, height: 0.55, length: 0.82,
          clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 7.4, scatterLength: 4.8, minSpacing: 1.05,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'plate-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.84, strataStrength: 0.88, strataFreq: 5.6,
            cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 3, patinaStrength: 0.52, seed: 19231, simDriven: false
          }
        },
        {
          id: 'plate-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.60, basalNotchDepth: 0.54, basalNotchHeight: 0.14,
            cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54,
            seed: 19249, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'shattered-basalt-graben-dyke',
    code: '20',
    shortName: 'Graben',
    name: 'Shattered Basalt Graben Dyke',
    geologyType: 'volcanic',
    badge: 'DYKE + CONJUGATE FAULT + SCREE',
    recipe: 'Volcanic Dyke Spine · Flanking Graben Benches · 3-Plane Fault Shear & Basalt Scree',
    photoRef: 'NOAA Faulted Volcanic Dyke & Graben Escarpment',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 28,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const s = seed % 61;
      const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
      doc.layers = [
        // 1. High angular intruded volcanic dyke spine
        createRock2Layer('linear_dike', {
          name: 'Central Volcanic Dyke Ridge',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 20103 + s,
          posX: 0.0, posY: 0.0, posZ: -0.8, yawDeg: 8,
          width: 9.8, height: 5.2, length: 2.5,
          linearStyle: 'knife_arete', dipTiltDeg: 10, crestSharpness: 0.46,
          spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.28, strikeBow: 0.18, roundness: 0.10
        }),
        // 2. Flanking down-dropped graben bench on foreground side
        createRock2Layer('cliff_block', {
          name: 'Down-Dropped Graben Bench',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 20129 + s,
          posX: 0.6, posY: 0.0, posZ: 1.65, yawDeg: -10,
          width: 7.4, height: 2.35, length: 3.2,
          cliffProfile: 'rampart', facetCount: 10, roundness: 0.09, batterTaper: 0.22, flatBottom: 0.94
        }),
        // 3. Conjugate shear fault family shattering both dyke & bench
        createRock2Layer('split_fault', {
          name: 'Dyke Conjugate X-Shear',
          splitMode: 'conjugate_pair',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 2.0, originZ: 0.0,
          strikeYawDeg: 22, dipPitchDeg: 74, conjugateAngleDeg: 60,
          planeCount: 2, spacing: 2.3, spacingJitter: 0.20,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
          crackGapWidth: 0.13, lipChamfer: 0.05,
          normalHeave: 0.08, strikeSlip: 0.16, dipSlip: 0.18,
          seed: 20161 + s
        }),
        // 4. Longitudinal graben boundary fracture
        createRock2Layer('split_fault', {
          name: 'Graben Boundary Fault',
          splitMode: 'single_plane',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 1.6, originZ: 0.35,
          strikeYawDeg: 4, dipPitchDeg: 68,
          macroWavinessAmp: 0.12, microJaggednessAmp: 0.018,
          crackGapWidth: 0.14, lipChamfer: 0.05,
          normalHeave: 0.06, strikeSlip: 0.14, dipSlip: 0.22,
          seed: 20189 + s
        }),
        // 5. Angular basalt scree fan spilled across graben step
        createRock2Layer('small_rock', {
          name: 'Graben Step Basalt Scree',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 20219 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4,
          width: 0.95, height: 0.62, length: 0.88,
          clastStyle: 'angular', facetCount: 8, roundness: 0.14,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 9, outerRadius: 4.8,
            fanSpreadDeg: 180, pileHeight: 0.34, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'graben-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.78, strataStrength: 0.42, strataFreq: 5.0,
            cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03,
            strataTiltDeg: 10, patinaStrength: 0.54, seed: 20243, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'cenote-skylight-breakdown',
    code: '21',
    shortName: 'Skylight',
    name: 'Collapsed Cenote Skylight Grotto',
    geologyType: 'carbonate',
    badge: 'ARC SPLINE + SKYLIGHT + BREAKDOWN',
    recipe: 'Domed Cavern Rim · Irregular Collapsed Skylight · Dual Open Sides & Floor Breakdown Pile',
    photoRef: 'Flooded Cenote Skylight Cavern & Breakdown Mound',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.0,
    embedDepth: 0.44,
    camYawDeg: 26,
    camPitchDeg: 22,
    buildDoc: (seed) => {
      const s = seed % 53;
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        // 1. Curved horseshoe karst cavern rim
        createRock2Layer('cliff_block', {
          name: 'Curved Cenote Rim Wall',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 21103 + s,
          width: 3.2, height: 5.2, length: 3.4,
          cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 21119 + s,
            splinePreset: 'arc',
            knots: [
              { x: -4.4, y: 0.0, z:  2.2, scale: 0.96 },
              { x: -3.2, y: 0.2, z: -2.0, scale: 1.06 },
              { x:  0.0, y: 0.4, z: -3.2, scale: 1.12 },
              { x:  3.2, y: 0.2, z: -2.0, scale: 1.06 },
              { x:  4.4, y: 0.0, z:  2.2, scale: 0.96 }
            ],
            count: 9, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
          })
        }),
        // 2. Domed limestone roof spanning across the horseshoe
        createRock2Layer('rock_slab', {
          name: 'Cenote Limestone Ceiling Vault',
          combineMode: 'smooth_union',
          blendRadius: 0.36,
          stoneTone: 'limestone',
          seed: 21149 + s,
          posX: 0.0, posY: 3.90, posZ: -0.35, yawDeg: 6,
          width: 9.4, height: 1.95, length: 6.8,
          planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
        }),
        // 3. Irregular jagged skylight collapse opening through roof (non-circular!)
        createRock2Layer('cliff_block', {
          name: 'Collapsed Skylight Rim Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 21179 + s,
          posX: 0.0, posY: 2.55, posZ: -0.35, yawDeg: 24,
          width: 2.95, height: 4.8, length: 2.45,
          cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: -0.18, flatBottom: 0.0
        }),
        // 4. Open front-to-back wide seabed cavern hollow
        createRock2Layer('cliff_block', {
          name: 'Cavern Floor Seabed Opening',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.16,
          stoneTone: 'cobble',
          seed: 21209 + s,
          posX: 0.0, posY: -0.40, posZ: 1.15, yawDeg: -8,
          width: 4.6, height: 3.45, length: 5.4,
          cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.26, flatBottom: 0.0
        }),
        // 5. Angular roof-breakdown boulders piled directly under the skylight
        createRock2Layer('big_boulder', {
          name: 'Skylight Floor Breakdown Pile',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 21239 + s,
          posX: 0.1, posY: 0.0, posZ: 0.2,
          width: 1.55, height: 0.95, length: 1.35,
          boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.65,
          generator: createRock2Generator('scatter', {
            count: 6, scatterWidth: 3.8, scatterLength: 3.4, minSpacing: 1.0,
            shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'skylight-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.84, strataStrength: 0.86, strataFreq: 5.5,
            cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 4, patinaStrength: 0.54, seed: 21261, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'basalt-seastack-surge-arch',
    code: '22',
    shortName: 'Sea-Stack',
    name: 'Basalt Sea-Stack & Surge Arch',
    geologyType: 'volcanic',
    badge: 'HEX COLUMNS + SURGE ARCH + FAULT',
    recipe: 'Towering Hexagonal Basalt Sea-Stack · Wave-Cut Surge Arch · Vertical Fracture & Rubble',
    photoRef: 'Submerged Columnar Basalt Sea-Stack & Surge Tunnel',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 30,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 49;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        // 1. Towering central hexagonal basalt sea-stack cluster
        createRock2Layer('basalt_column', {
          name: 'Basalt Sea-Stack Column Cluster',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 22103 + s,
          posX: 0.0, posY: 0.0, posZ: -0.2,
          width: 1.35, height: 6.8, length: 1.35,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09,
          edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
          generator: createRock2Generator('array', {
            seed: 22121 + s,
            arrayMode: 'hex', hexRings: 2, cellSpacing: 1.10,
            terraceSteps: 6, terraceDrop: 0.72, radialLeanDeg: 4.5,
            heightVariation: 0.30, scaleVariation: 0.12, yawJitterDeg: 20, uniqueSeeds: 1
          })
        }),
        // 2. Massive volcanic shoulder buttress anchoring the sea-stack
        createRock2Layer('cliff_block', {
          name: 'Volcanic Reef Shoulder Buttress',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'basalt',
          seed: 22151 + s,
          posX: 2.6, posY: 0.0, posZ: 0.2, yawDeg: -18,
          width: 4.2, height: 4.4, length: 4.0,
          cliffProfile: 'rampart', roundness: 0.12, batterTaper: 0.24, flatBottom: 0.94
        }),
        // 3. Boolean Wave-Cut Surge Arch cutting through the base onto the seabed
        createRock2Layer('linear_dike', {
          name: 'Basal Wave-Surge Arch Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.12,
          stoneTone: 'obsidian',
          seed: 22181 + s,
          posX: 0.85, posY: -0.35, posZ: 0.0, yawDeg: 6,
          width: 2.35, height: 3.15, length: 6.4,
          linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.26, roundness: 0.12
        }),
        // 4. Transverse horizontal cooling joint
        createRock2Layer('split_fault', {
          name: 'Sea-Stack Cooling Joint',
          splitMode: 'single_plane',
          stoneTone: 'obsidian',
          originX: 0.0, originY: 3.1, originZ: 0.0,
          strikeYawDeg: 14, dipPitchDeg: 12,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
          crackGapWidth: 0.12, lipChamfer: 0.045,
          normalHeave: 0.03, strikeSlip: 0.06, dipSlip: 0.04,
          seed: 22211 + s
        }),
        // 5. Fallen column blocks around base
        createRock2Layer('small_rock', {
          name: 'Fallen Column Drum Talus',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 22241 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2,
          width: 0.95, height: 0.62, length: 0.88,
          clastStyle: 'angular', facetCount: 6, roundness: 0.12,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 8, outerRadius: 4.4,
            fanSpreadDeg: 240, pileHeight: 0.28, scaleMin: 0.50, scaleMax: 1.30, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'seastack-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.70, strataStrength: 0.34, strataFreq: 5.2,
            cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025,
            strataTiltDeg: 6, patinaStrength: 0.56, seed: 22261, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'diagonal-hogback-reef',
    code: '23',
    shortName: 'Hogback',
    name: 'Tilted Bedding Hogback Reef',
    geologyType: 'carbonate',
    badge: 'TILTED FINS + SLABS + GULLY',
    recipe: 'Dipping 28° Sedimentary Hogbacks · Stepped Tilted Strata Plates · Transverse Surge Gully',
    photoRef: 'Submarine Tilted Sedimentary Bedding-Plane Reef',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.0,
    embedDepth: 0.40,
    camYawDeg: 38,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const s = seed % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        // 1. Parallel dipping hogback strata ridges
        createRock2Layer('linear_dike', {
          name: 'Dipping Carbonate Hogback Ridges',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 23103 + s,
          width: 9.2, height: 4.3, length: 2.25,
          linearStyle: 'hogback_flatiron', dipTiltDeg: 26, crestSharpness: 0.28,
          spineSegments: 4, crestUndulation: 0.22, wallTaper: 0.24, strikeBow: 0.12, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 23121 + s,
            arrayMode: 'parallel_fins', countZ: 3, countX: 1,
            finCorridorWidth: 2.55, finLengthVar: 0.24, rowStagger: 0.28,
            heightVariation: 0.22, scaleVariation: 0.14, yawJitterDeg: 5, tiltJitterDeg: 2,
            shapeVariety: 0.68, uniqueSeeds: 1
          })
        }),
        // 2. Tilted limestone bedding slabs reinforcing the dip slope
        createRock2Layer('rock_slab', {
          name: 'Tilted Sedimentary Dip Slabs',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'limestone',
          seed: 23149 + s,
          posX: 0.4, posY: 1.4, posZ: 0.4, yawDeg: 4,
          width: 7.4, height: 1.25, length: 4.8,
          planShape: 'ledge', dipAngleDeg: 22, roundness: 0.10
        }),
        // 3. Boolean Surge Gully cutting transversely across the tilted beds
        createRock2Layer('linear_dike', {
          name: 'Transverse Surge Gully Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 23179 + s,
          posX: 0.2, posY: -0.2, posZ: 0.0, yawDeg: 86,
          width: 9.4, height: 4.8, length: 1.95,
          linearStyle: 'knife_arete', strikeBow: 0.18, roundness: 0.12
        }),
        // 4. Surge-gully reef cobbles
        createRock2Layer('small_rock', {
          name: 'Hogback Gully Reef Talus',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 23209 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6,
          width: 0.88, height: 0.56, length: 0.80,
          clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 8.2, scatterLength: 6.4, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'hogback-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.88, strataStrength: 0.92, strataFreq: 5.8,
            cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 26, patinaStrength: 0.52, seed: 23231, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'obsidian-chimney-ridge',
    code: '24',
    shortName: 'Spires',
    name: 'Multi-Vent Obsidian Chimney Ridge',
    geologyType: 'volcanic',
    badge: 'RIFT RIDGE + 6 SPIRES + FLANGES',
    recipe: 'Linear Basalt Rift Mound · 6 Staggered Obsidian Vent Chimneys · Mineral Collars & Orifices',
    photoRef: 'Deep-Sea Linear Hydrothermal Chimney Field',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 32,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const s = seed % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        // 1. Elongated volcanic sulfide mound spine
        createRock2Layer('linear_dike', {
          name: 'Hydrothermal Rift Mound Spine',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 24103 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 14,
          width: 9.2, height: 2.35, length: 3.8,
          linearStyle: 'strike_rib', crestSharpness: 0.28,
          spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.30, roundness: 0.26
        }),
        // 2. Staggered line of obsidian vent chimneys rising along the rift spine
        createRock2Layer('spire_pinnacle', {
          name: 'Rift Sulfide Vent Chimneys',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'obsidian',
          seed: 24131 + s,
          width: 2.05, height: 6.2, length: 1.95,
          spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14,
          taper: 0.46, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -3.2, startY: 0.8, startZ: -0.5,
            endX:    3.2, endY:   0.8, endZ:  0.5,
            countX: 5, scaleMin: 0.68, scaleMax: 1.24,
            heightVariation: 0.36, lateralJitter: 0.55, yawJitterDeg: 140, uniqueSeeds: 1
          })
        }),
        // 3. Anchored hydrothermal flange collars along main towers
        createRock2Layer('rock_slab', {
          name: 'Sulfidic Flange Collars',
          combineMode: 'smooth_union',
          blendRadius: 0.24,
          stoneTone: 'clay',
          seed: 24161 + s,
          posX: 0.0, posY: 2.8, posZ: 0.0,
          width: 2.8, height: 0.52, length: 2.6,
          planShape: 'plate', dipAngleDeg: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -1.6, startY: 2.4, startZ: -0.2,
            endX:    1.6, endY:   3.4, endZ:  0.2,
            countX: 3, scaleMin: 0.80, scaleMax: 1.15,
            lateralJitter: 0.18, yawJitterDeg: 180, uniqueSeeds: 1
          })
        }),
        // 4. Basal volcanic breccia clasts
        createRock2Layer('small_rock', {
          name: 'Rift Chimney Talus',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 24191 + s,
          width: 0.90, height: 0.60, length: 0.85,
          clastStyle: 'angular', roundness: 0.18,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 8, outerRadius: 4.8,
            fanSpreadDeg: 300, pileHeight: 0.28, scaleMin: 0.50, scaleMax: 1.28, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'chimney-ridge-crag',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.80, strataStrength: 0.52, strataFreq: 6.4,
            cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03,
            strataTiltDeg: 6, patinaStrength: 0.58, seed: 24211, simDriven: false
          }
        }
      ];
      return doc;
    }
  },
  {
    id: 'honeycomb-reef-tunnel',
    code: '25',
    shortName: 'Tunnel',
    name: 'Eroded Carbonate Reef Tunnel',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + ANGULAR TUNNEL + SCULPT',
    recipe: 'Curved Limestone Massif · Intersecting Seabed Tunnel · Hanging Karst Ribs & Dissolution',
    photoRef: 'Winding Underwater Coral-Limestone Swim-Through Tunnel',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.0,
    embedDepth: 0.44,
    camYawDeg: 14,
    camPitchDeg: 14,
    buildDoc: (seed) => {
      const s = seed % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        // 1. Wide curving limestone reef massif
        createRock2Layer('cliff_block', {
          name: 'Curved Carbonate Reef Massif',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 25103 + s,
          width: 4.2, height: 5.0, length: 4.4,
          cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 25119 + s,
            splinePreset: 'arc',
            knots: [
              { x: -4.2, y: 0.0, z:  0.8, scale: 1.00 },
              { x: -1.4, y: 0.2, z: -0.4, scale: 1.12 },
              { x:  1.4, y: 0.2, z: -0.4, scale: 1.10 },
              { x:  4.2, y: 0.0, z:  0.8, scale: 1.00 }
            ],
            count: 8, alignToTangent: 1, spacingJitter: 0.05,
            shapeVariety: 0.62, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        // 2. Stepped upper reef terrace deck
        createRock2Layer('rock_slab', {
          name: 'Upper Reef Tunnel Crown',
          combineMode: 'smooth_union',
          blendRadius: 0.32,
          stoneTone: 'limestone',
          seed: 25147 + s,
          posX: 0.0, posY: 3.85, posZ: -0.1, yawDeg: 4,
          width: 9.4, height: 1.35, length: 4.4,
          planShape: 'ledge', dipAngleDeg: 4, roundness: 0.14
        }),
        // 3. Boolean Tunnel Leg 1 (non-circular angular stepped cavern mouth open to seabed!)
        createRock2Layer('cliff_block', {
          name: 'Tunnel Entry Cavern Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 25177 + s,
          posX: 0.35, posY: -0.40, posZ: 0.0, yawDeg: 22,
          width: 3.45, height: 3.45, length: 8.4,
          cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.12, batterTaper: 0.30, flatBottom: 0.0
        }),
        // 4. Boolean Tunnel Leg 2 (angled inner fissure passage open to seabed!)
        createRock2Layer('linear_dike', {
          name: 'Inner Fissure Tunnel Cutter',
          isBoolean: true,
          booleanOp: 'chamfer_subtract',
          combineMode: 'chamfer_subtract',
          blendRadius: 0.14,
          stoneTone: 'cobble',
          seed: 25207 + s,
          posX: -0.45, posY: -0.35, posZ: 0.0, yawDeg: 78,
          width: 8.2, height: 3.75, length: 2.65,
          linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.28, strikeBow: 0.22, roundness: 0.10
        }),
        // 5. 3D Sculpt Layer: Jagged ceiling ribs inside tunnel mouth
        createRock2Layer('sculpt_layer', {
          name: 'Tunnel Ceiling Karst Ribs',
          brushOp: 'add',
          brushRadius: 0.55,
          brushStrength: 0.46,
          dabs: [
            { x: 0.8, y: 2.85, z: 1.6, nx: 0.15, ny: -0.92, nz: 0.35, tx: 0.9, tz: 0.2, r: 0.60, s: 0.42, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
            { x: -0.6, y: 2.95, z: 0.2, nx: -0.15, ny: -0.92, nz: -0.35, tx: 0.9, tz: -0.2, r: 0.58, s: 0.40, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
          ]
        }),
        // 6. Tunnel floor reef rubble
        createRock2Layer('small_rock', {
          name: 'Tunnel Floor Limestone Scree',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 25237 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4,
          width: 0.88, height: 0.56, length: 0.80,
          clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', {
            count: 8, scatterWidth: 8.2, scatterLength: 6.4, minSpacing: 1.15,
            shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        {
          id: 'tunnel-strata',
          type: 'basic_weathering',
          enabled: true,
          params: {
            strength: 0.86, strataStrength: 0.88, strataFreq: 5.5,
            cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03,
            strataTiltDeg: 5, patinaStrength: 0.52, seed: 25261, simDriven: false
          }
        },
        {
          id: 'tunnel-dissolution',
          type: 'chemical_dissolution',
          enabled: true,
          params: {
            strength: 0.60, basalNotchDepth: 0.45, basalNotchHeight: 0.12,
            cornerRound: 0.28, solutionPitting: 0.40, stainStrength: 0.52,
            seed: 25279, simDriven: false
          }
        }
      ];
      return doc;
    }
  }
];

export const UNDERWATER_GEOLOGY_VARIANTS = [
  {
    key: 'v1',
    index: 0,
    code: 'V1',
    sizeTag: 'XS',
    label: 'XS · Compact',
    seedOffset: 733,
    spanScale: 0.46,
    aspect: [1.10, 0.84, 0.94],
    rotYDeg: -18,
    resScale: 0.77,
    minRes: 58
  },
  {
    key: 'v2',
    index: 1,
    code: 'V2',
    sizeTag: 'S',
    label: 'S · Spur',
    seedOffset: 1597,
    spanScale: 0.70,
    aspect: [0.90, 1.12, 1.05],
    rotYDeg: 14,
    resScale: 0.85,
    minRes: 64
  },
  {
    key: 'v3',
    index: 2,
    code: 'V3',
    sizeTag: 'M',
    label: 'M · Standard',
    seedOffset: 0,
    spanScale: 1.00,
    aspect: [1.00, 1.00, 1.00],
    rotYDeg: 0,
    resScale: 1.00,
    minRes: 76
  },
  {
    key: 'v4',
    index: 3,
    code: 'V4',
    sizeTag: 'L',
    label: 'L · Broad Massif',
    seedOffset: 2819,
    spanScale: 1.32,
    aspect: [1.14, 0.94, 1.08],
    rotYDeg: -12,
    resScale: 0.95,
    minRes: 72
  },
  {
    key: 'v5',
    index: 4,
    code: 'V5',
    sizeTag: 'XL',
    label: 'XL · Colossal',
    seedOffset: 4211,
    spanScale: 1.64,
    aspect: [0.96, 1.16, 1.06],
    rotYDeg: 14,
    resScale: 1.00,
    minRes: 76
  }
];

export function getGeologyVariant(variantOrKey = 'v3') {
  if (variantOrKey && typeof variantOrKey === 'object') return variantOrKey;
  if (typeof variantOrKey === 'number') {
    return UNDERWATER_GEOLOGY_VARIANTS[Math.max(0, Math.min(UNDERWATER_GEOLOGY_VARIANTS.length - 1, variantOrKey))] || UNDERWATER_GEOLOGY_VARIANTS[2];
  }
  const key = String(variantOrKey || 'v3').toLowerCase();
  return UNDERWATER_GEOLOGY_VARIANTS.find((v) => v.key === key || v.sizeTag.toLowerCase() === key) || UNDERWATER_GEOLOGY_VARIANTS[2];
}

export function getGeologyAssetFilename(spec, variantOrKey = 'v3') {
  const v = getGeologyVariant(variantOrKey);
  return v.key === 'v3' ? `${spec.id}.bin` : `${spec.id}-${v.key}.bin`;
}

export async function loadPrebakedGeologyGeometry(spec, variantOrSignal = 'v3', maybeSignal = undefined) {
  let variant = UNDERWATER_GEOLOGY_VARIANTS[2];
  let signal = maybeSignal;
  if (variantOrSignal && typeof variantOrSignal === 'object' && 'aborted' in variantOrSignal) {
    signal = variantOrSignal;
  } else if (variantOrSignal !== undefined) {
    variant = getGeologyVariant(variantOrSignal);
  }

  const filename = getGeologyAssetFilename(spec, variant);
  const url = `./assets/geology/${filename}?v=24`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${url}`);
  const ab = await resp.arrayBuffer();
  const header = new Float32Array(ab, 0, 10);
  const vertCount = Math.round(header[0]);
  const idxCount = Math.round(header[1]);
  const triangles = Math.round(header[8]);

  let offset = 40;
  const pos = new Float32Array(ab, offset, vertCount * 3); offset += pos.byteLength;
  const nrm = new Float32Array(ab, offset, vertCount * 3); offset += nrm.byteLength;
  const col = new Float32Array(ab, offset, vertCount * 3); offset += col.byteLength;
  const ao = new Float32Array(ab, offset, vertCount); offset += ao.byteLength;
  const idx = new Uint32Array(ab, offset, idxCount);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(header[2], header[3], header[4]),
    new THREE.Vector3(header[5], header[6], header[7])
  );
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles,
    bakeMs: 0,
    resolution: Math.round(header[9]),
    variant
  };
}

export function bakeGeologyExhibitGeometry(spec, seed = 4107, variantOrKey = null) {
  const variant = variantOrKey ? getGeologyVariant(variantOrKey) : UNDERWATER_GEOLOGY_VARIANTS[2];
  const effectiveSeed = seed + (variant.seedOffset || 0);
  const effectiveRes = Math.max(
    variant.minRes || 58,
    Math.round((spec.resolution || 76) * (variant.resScale ?? 1.0))
  );

  const doc = spec.buildDoc(effectiveSeed, variant);
  const compiled = compileRock2Stack(doc);
  const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
    resolution: effectiveRes,
    taubinPasses: spec.taubinPasses ?? 0
  });

  // Apply per-variant anisotropic aspect + Y-axis rotation cleanly before bounding-box normalization
  const ax = variant.aspect?.[0] ?? 1.0;
  const ay = variant.aspect?.[1] ?? 1.0;
  const az = variant.aspect?.[2] ?? 1.0;
  const yawRad = THREE.MathUtils.degToRad(variant.rotYDeg || 0);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const posArr = mesh.positions;
  const nrmArr = mesh.normals;
  const vertCount = posArr.length / 3;

  if (ax !== 1.0 || ay !== 1.0 || az !== 1.0 || yawRad !== 0) {
    for (let i = 0; i < vertCount; i++) {
      const i3 = i * 3;
      const sx = posArr[i3] * ax;
      const sy = posArr[i3 + 1] * ay;
      const sz = posArr[i3 + 2] * az;
      posArr[i3] = sx * cosY + sz * sinY;
      posArr[i3 + 1] = sy;
      posArr[i3 + 2] = -sx * sinY + sz * cosY;

      const nx = nrmArr[i3] / ax;
      const ny = nrmArr[i3 + 1] / ay;
      const nz = nrmArr[i3 + 2] / az;
      const rx = nx * cosY + nz * sinY;
      const ry = ny;
      const rz = -nx * sinY + nz * cosY;
      const nLen = Math.hypot(rx, ry, rz) || 1.0;
      nrmArr[i3] = rx / nLen;
      nrmArr[i3 + 1] = ry / nLen;
      nrmArr[i3 + 2] = rz / nLen;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));

  const aoAttr = new Float32Array(vertCount);
  if (mesh.colors && mesh.colors.length >= vertCount * 4) {
    for (let i = 0; i < vertCount; i++) aoAttr[i] = mesh.colors[i * 4];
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
    const spanScale = variant.spanScale ?? 1.0;
    const scale = ((spec.targetSpan || 11.2) * spanScale) / maxSpan;
    const cx = 0.5 * (bb.min.x + bb.max.x);
    const cz = 0.5 * (bb.min.z + bb.max.z);
    geo.translate(-cx, -bb.min.y, -cz);
    geo.scale(scale, scale, scale);
    geo.translate(0, -(spec.embedDepth ?? 0.40) * Math.max(0.68, spanScale), 0);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles: sdfStats.triangles,
    bakeMs: sdfStats.bakeMs,
    resolution: effectiveRes,
    variant
  };
}
