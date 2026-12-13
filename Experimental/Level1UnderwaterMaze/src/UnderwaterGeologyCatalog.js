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
        // 4. Boolean Subtraction: Hollow out the drained interior of the front pillow nose (NOAA Dive07)
        createRock2Layer('custom_sculpt_rock', {
          name: 'Drained Tube Hollow Cutter',
          isBoolean: true,
          booleanOp: 'subtract',
          combineMode: 'subtract',
          blendRadius: 0.14,
          stoneTone: 'obsidian',
          seed: 3401 + s,
          posX: 1.48, posY: 0.78, posZ: 2.05,
          yawDeg: -26, pitchDeg: 14,
          width: 1.95, height: 1.48, length: 3.35,
          analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.88, roundness: 0.55, flatBottom: 0.0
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
          posX: 1.85, posY: 0.85, posZ: 2.95,
          yawDeg: -28, pitchDeg: -14,
          width: 2.55, height: 1.65, length: 1.55,
          planShape: 'ledge', roundness: 0.12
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
  }
];

export async function loadPrebakedGeologyGeometry(spec, signal) {
  const url = `./assets/geology/${spec.id}.bin?v=20`;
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
    resolution: Math.round(header[9])
  };
}

export function bakeGeologyExhibitGeometry(spec, seed = 4107) {
  const doc = spec.buildDoc(seed);
  const compiled = compileRock2Stack(doc);
  const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
    resolution: spec.resolution || 76,
    taubinPasses: spec.taubinPasses ?? 0
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));

  const vertCount = mesh.positions.length / 3;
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
    const scale = (spec.targetSpan || 11.2) / maxSpan;
    const cx = 0.5 * (bb.min.x + bb.max.x);
    const cz = 0.5 * (bb.min.z + bb.max.z);
    geo.translate(-cx, -bb.min.y, -cz);
    geo.scale(scale, scale, scale);
    geo.translate(0, -(spec.embedDepth ?? 0.40), 0);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles: sdfStats.triangles,
    bakeMs: sdfStats.bakeMs
  };
}
