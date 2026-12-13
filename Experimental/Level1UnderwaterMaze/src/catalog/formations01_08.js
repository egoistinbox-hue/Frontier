import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator,
  buildVariantDoc
} from './catalogHelpers.js';

export const FORMATIONS_01_08 = [
  // =========================================================================
  // 01 · Drained Pillow-Lava Tube Flow (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'noaa-pillow-lava-tubes',
    code: '01',
    shortName: 'Pillow',
    name: 'Drained Pillow-Lava Tube Flow',
    geologyType: 'volcanic',
    badge: 'SPLINE + BOOLEAN + CRACKS',
    recipe: 'Cascading Pillow Splines · Hollowed Drained Tube Mouth & Drain Shelf · Breadcrust Cracks',
    photoRef: 'NOAA Okeanos Ridge Pillow Tube & Lobes',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.2,
    embedDepth: 0.45,
    camYawDeg: 24,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact Y-forked bulbous pillow snout with low drained mouth
      (s0) => {
        const s = s0 % 97;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('custom_sculpt_rock', {
            name: 'Short Forked Pillow Main Snout',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3011 + s,
            width: 2.3, height: 1.85, length: 2.4,
            analyticBlend: 0.86, expHoriz: 0.96, expVert: 0.90, roundness: 0.65, flatBottom: 0.25,
            generator: createRock2Generator('spline', {
              seed: 3019 + s, splineMode: 'wall',
              knots: [
                { x: -1.6, y: 1.4, z: -1.6, scale: 0.92 },
                { x: -0.2, y: 1.1, z: -0.2, scale: 1.12 },
                { x:  1.1, y: 0.5, z:  1.5, scale: 1.24 }
              ],
              count: 4, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.42, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('big_boulder', {
            name: 'West Divergent Pillow Toe',
            combineMode: 'smooth_union', blendRadius: 0.35, stoneTone: 'basalt', seed: 3033 + s,
            posX: -1.7, posY: 0.0, posZ: 0.8, yawDeg: 24,
            width: 2.4, height: 1.45, length: 2.8, boulderStyle: 'subrounded', roundness: 0.48, flatBottom: 0.80
          }),
          createRock2Layer('cliff_block', {
            name: 'Snout Drain Mouth Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 3047 + s,
            posX: 0.9, posY: -0.20, posZ: 1.4, yawDeg: -22,
            width: 1.55, height: 1.55, length: 2.6, cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Basal Lava Buds',
            combineMode: 'union', stoneTone: 'basalt', seed: 3061 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.95, height: 0.58, length: 0.85,
            clastStyle: 'subrounded', roundness: 0.35,
            generator: createRock2Generator('scatter', {
              count: 5, scatterWidth: 4.8, scatterLength: 4.2, minSpacing: 0.9, shapeVariety: 0.8, scaleMin: 0.5, scaleMax: 1.15, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-pillow-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.62, strataStrength: 0.48, strataFreq: 6.5, cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.05, strataTiltDeg: 14, patinaStrength: 0.44, seed: 3071, simDriven: false } },
          { id: 'v1-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.46, crackScale: 1.25, skinDepth: 0.10, apertureScale: 1.5, warpAmount: 0.5, splinterStrength: 0.20, directionalBias: 0.25, grikeRound: 0.16, seed: 3083, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): High arched basalt tube bridge curving off a rear scarp over a seabed pass
      (s0) => {
        const s = s0 % 97;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Rear Pillow Source Scarp',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3111 + s,
            posX: -1.8, posY: 0.0, posZ: -1.6, yawDeg: 18,
            width: 4.4, height: 3.4, length: 3.0, cliffProfile: 'stepped', roundness: 0.22, batterTaper: 0.18, flatBottom: 0.92
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Arched Cascading Pillow Bridge',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 3129 + s,
            width: 2.1, height: 1.95, length: 2.1,
            analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.92, roundness: 0.65, flatBottom: 0.18,
            generator: createRock2Generator('spline', {
              seed: 3137 + s, splineMode: 'wall',
              knots: [
                { x: -1.8, y: 2.8, z: -1.4, scale: 0.96 },
                { x:  0.0, y: 2.7, z:  0.0, scale: 1.08 },
                { x:  2.2, y: 1.6, z:  1.1, scale: 1.12 },
                { x:  3.1, y: 0.4, z:  2.2, scale: 1.22 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.38, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Under-Tube Seabed Tunnel',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 3155 + s,
            posX: 0.5, posY: -0.35, posZ: 0.4, yawDeg: 32,
            width: 2.35, height: 2.25, length: 4.8, cliffProfile: 'rampart', roundness: 0.18, batterTaper: 0.32, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Bridge Toe Lava Nodules',
            combineMode: 'union', stoneTone: 'basalt', seed: 3171 + s,
            posX: 0.4, posY: 0.0, posZ: 1.0, width: 0.95, height: 0.62, length: 0.88,
            clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan', count: 6, outerRadius: 3.8, fanSpreadDeg: 220, pileHeight: 0.25, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-pillow-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.56, strataFreq: 6.8, cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.05, strataTiltDeg: 18, patinaStrength: 0.48, seed: 3181, simDriven: false } },
          { id: 'v2-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.50, crackScale: 1.30, skinDepth: 0.11, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.25, grikeRound: 0.16, seed: 3193, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical 3-spline cascading pillow-lava tube flow
      (s0) => {
        const s = s0 % 97;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('custom_sculpt_rock', {
            name: 'Central Pillow-Lava Tube Spline',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3104 + s,
            width: 2.35, height: 2.15, length: 2.45,
            analyticBlend: 0.84, expHoriz: 0.96, expVert: 0.92, roundness: 0.64,
            twistDeg: 14, bendX: 0.14, flatBottom: 0.16,
            generator: createRock2Generator('spline', {
              seed: 3110 + s, splineMode: 'wall',
              knots: [
                { x: -3.2, y: 3.1, z: -2.2, scale: 0.88 },
                { x: -1.1, y: 2.5, z: -0.9, scale: 1.08 },
                { x:  0.6, y: 1.5, z:  0.6, scale: 1.18 },
                { x:  1.8, y: 0.6, z:  2.2, scale: 1.26 }
              ],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40,
              aspectVariation: 0.14, scaleVariation: 0.08, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Flanking Lava Lobe',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 3211 + s,
            width: 2.05, height: 1.90, length: 2.15,
            analyticBlend: 0.85, expHoriz: 0.94, expVert: 0.90, roundness: 0.65, flatBottom: 0.22,
            generator: createRock2Generator('spline', {
              seed: 3220 + s, splineMode: 'wall',
              knots: [
                { x: -3.4, y: 2.7, z: -1.4, scale: 0.92 },
                { x: -2.8, y: 1.6, z:  0.2, scale: 1.06 },
                { x: -2.0, y: 0.5, z:  1.9, scale: 1.12 }
              ],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.50, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Extruded Pillow Lobes',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 3309 + s,
            width: 2.10, height: 1.85, length: 2.20,
            analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.66, flatBottom: 0.25,
            generator: createRock2Generator('spline', {
              seed: 3319 + s, splineMode: 'wall',
              knots: [
                { x:  0.2, y: 2.8, z: -2.3, scale: 0.90 },
                { x:  2.0, y: 2.0, z: -0.9, scale: 1.06 },
                { x:  3.2, y: 0.7, z:  1.1, scale: 1.14 }
              ],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.50, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Drained Tube Hollow Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 3401 + s,
            posX: 1.45, posY: -0.10, posZ: 1.95, yawDeg: -26, pitchDeg: 10,
            width: 2.05, height: 2.15, length: 3.45, cliffProfile: 'rampart', roundness: 0.24, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('rock_slab', {
            name: 'Collapsed Tube Crust Fracture',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'basalt', seed: 3417 + s,
            posX: 1.88, posY: 0.45, posZ: 2.95, yawDeg: -28, pitchDeg: -14,
            width: 2.65, height: 1.85, length: 1.65, planShape: 'ledge', roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Internal Lava Drain Shelf',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3433 + s,
            posX: 1.32, posY: 0.44, posZ: 1.85, yawDeg: -24,
            width: 1.48, height: 0.22, length: 2.15, planShape: 'plate', roundness: 0.10
          }),
          createRock2Layer('small_rock', {
            name: 'Quenched Pillow Buds & Crust Shards',
            combineMode: 'union', stoneTone: 'basalt', seed: 3488 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.15, height: 0.72, length: 0.95,
            clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan', count: 7, outerRadius: 4.2, fanSpreadDeg: 280, pileHeight: 0.28, scaleMin: 0.52, scaleMax: 1.25, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'pillow-rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.64, strataStrength: 0.54, strataFreq: 6.8, cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.05, strataTiltDeg: 18, patinaStrength: 0.46, seed: 3501, simDriven: false } },
          { id: 'pillow-cooling-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.52, crackScale: 1.25, skinDepth: 0.11, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.25, grikeRound: 0.16, seed: 3529, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Broad 4-lobe radial pillow-delta fan with dual drained alcoves & cooling plate skirt
      (s0) => {
        const s = s0 % 97;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Basalt Sheet-Flow Delta Plinth',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3601 + s,
            posX: 0.0, posY: 0.0, posZ: -0.6, yawDeg: 8,
            width: 8.6, height: 1.65, length: 6.2, planShape: 'plate', dipAngleDeg: 10, roundness: 0.22
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Radial Pillow Fan Tongue',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'basalt', seed: 3619 + s,
            width: 2.1, height: 1.85, length: 2.2, analyticBlend: 0.85, roundness: 0.64, flatBottom: 0.20,
            generator: createRock2Generator('spline', {
              seed: 3625 + s, splineMode: 'wall',
              knots: [
                { x: -1.4, y: 2.6, z: -2.4, scale: 0.90 },
                { x: -2.8, y: 1.6, z: -0.2, scale: 1.08 },
                { x: -3.9, y: 0.5, z:  2.2, scale: 1.18 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.42, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Center-Left Pillow Tongue',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'obsidian', seed: 3641 + s,
            width: 2.15, height: 1.9, length: 2.2, analyticBlend: 0.85, roundness: 0.65, flatBottom: 0.22,
            generator: createRock2Generator('spline', {
              seed: 3649 + s, splineMode: 'wall',
              knots: [
                { x: -0.4, y: 2.9, z: -2.6, scale: 0.92 },
                { x: -0.9, y: 1.8, z: -0.2, scale: 1.12 },
                { x: -1.1, y: 0.5, z:  2.5, scale: 1.22 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Center-Right Pillow Tongue',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 3661 + s,
            width: 2.2, height: 1.95, length: 2.2, analyticBlend: 0.85, roundness: 0.64, flatBottom: 0.22,
            generator: createRock2Generator('spline', {
              seed: 3669 + s, splineMode: 'wall',
              knots: [
                { x: 1.0, y: 2.7, z: -2.4, scale: 0.90 },
                { x: 1.6, y: 1.7, z: -0.1, scale: 1.10 },
                { x: 2.0, y: 0.5, z:  2.4, scale: 1.20 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Overflow Lava Tongue',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 3683 + s,
            width: 2.0, height: 1.75, length: 2.1, analyticBlend: 0.84, roundness: 0.64, flatBottom: 0.24,
            generator: createRock2Generator('spline', {
              seed: 3691 + s, splineMode: 'wall',
              knots: [
                { x: 2.4, y: 2.2, z: -1.8, scale: 0.88 },
                { x: 3.8, y: 1.1, z:  0.2, scale: 1.06 },
                { x: 4.5, y: 0.4, z:  2.0, scale: 1.14 }
              ],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.50, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Dual Drain Mouth Cutter West',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 3705 + s,
            posX: -1.1, posY: -0.25, posZ: 2.3, yawDeg: 10,
            width: 1.85, height: 1.95, length: 3.1, cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'Dual Drain Mouth Cutter East',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 3719 + s,
            posX: 2.1, posY: -0.25, posZ: 2.2, yawDeg: -14,
            width: 1.75, height: 1.85, length: 2.9, cliffProfile: 'stepped', roundness: 0.20, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Delta Toe Quenched Clasts',
            combineMode: 'union', stoneTone: 'basalt', seed: 3733 + s,
            posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.05, height: 0.65, length: 0.92,
            clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('scatter', {
              count: 9, scatterWidth: 9.2, scatterLength: 4.4, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-pillow-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.58, strataFreq: 6.6, cragRoughness: 0.56, microGrain: 0.44, edgeSoften: 0.05, strataTiltDeg: 14, patinaStrength: 0.48, seed: 3741, simDriven: false } },
          { id: 'v4-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.50, crackScale: 1.25, skinDepth: 0.11, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.25, grikeRound: 0.16, seed: 3757, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental 2-tier pillow-lava cliff cascade with upper lava lip & massive hollowed cave apron
      (s0) => {
        const s = s0 % 97;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Upper Basalt Flow Bench',
            combineMode: 'union', stoneTone: 'obsidian', seed: 3801 + s,
            posX: 0.0, posY: 0.0, posZ: -2.2, yawDeg: 4,
            width: 9.4, height: 5.2, length: 3.6, cliffProfile: 'stepped', ledgeStep: 0.40, roundness: 0.18, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Cantilevered Flow Crown',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 3819 + s,
            posX: -0.4, posY: 4.1, posZ: -1.1, yawDeg: -6,
            width: 8.4, height: 1.25, length: 3.8, planShape: 'ledge', dipAngleDeg: 8, roundness: 0.18
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Monumental West Cascading Tube',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'obsidian', seed: 3837 + s,
            width: 2.4, height: 2.15, length: 2.4, analyticBlend: 0.85, roundness: 0.64, flatBottom: 0.18,
            generator: createRock2Generator('spline', {
              seed: 3845 + s, splineMode: 'wall',
              knots: [
                { x: -3.4, y: 4.4, z: -1.6, scale: 0.90 },
                { x: -3.2, y: 2.8, z:  0.2, scale: 1.12 },
                { x: -2.8, y: 0.7, z:  2.2, scale: 1.25 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Monumental Center Cascading Tube',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'basalt', seed: 3863 + s,
            width: 2.5, height: 2.25, length: 2.5, analyticBlend: 0.85, roundness: 0.64, flatBottom: 0.18,
            generator: createRock2Generator('spline', {
              seed: 3871 + s, splineMode: 'wall',
              knots: [
                { x: -0.3, y: 4.6, z: -1.8, scale: 0.94 },
                { x:  0.1, y: 3.1, z:  0.0, scale: 1.14 },
                { x:  0.4, y: 1.1, z:  2.1, scale: 1.28 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.42, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Monumental East Cascading Tube',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'obsidian', seed: 3889 + s,
            width: 2.35, height: 2.05, length: 2.35, analyticBlend: 0.85, roundness: 0.65, flatBottom: 0.20,
            generator: createRock2Generator('spline', {
              seed: 3897 + s, splineMode: 'wall',
              knots: [
                { x: 2.6, y: 4.2, z: -1.6, scale: 0.90 },
                { x: 3.2, y: 2.5, z:  0.3, scale: 1.10 },
                { x: 3.6, y: 0.6, z:  2.3, scale: 1.22 }
              ],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Lower Vaulted Tube Cave Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.15,
            stoneTone: 'obsidian', seed: 3911 + s,
            posX: 0.2, posY: -0.35, posZ: 1.35, yawDeg: -8,
            width: 2.85, height: 2.75, length: 4.4, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Escarpment Talus Pillow Debris',
            combineMode: 'union', stoneTone: 'basalt', seed: 3929 + s,
            posX: 0.0, posY: 0.0, posZ: 1.8, width: 1.15, height: 0.72, length: 0.95,
            clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('splatter', {
              splatterMode: 'talus_fan', count: 9, outerRadius: 5.2, fanSpreadDeg: 260, pileHeight: 0.30, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-pillow-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.62, strataFreq: 6.4, cragRoughness: 0.58, microGrain: 0.46, edgeSoften: 0.05, strataTiltDeg: 12, patinaStrength: 0.50, seed: 3941, simDriven: false } },
          { id: 'v5-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.50, crackScale: 1.25, skinDepth: 0.11, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.25, grikeRound: 0.16, seed: 3957, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 02 · Fractured Basalt Rift Fissure (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'noaa-basalt-rift-wall',
    code: '02',
    shortName: 'Rift',
    name: 'Fractured Basalt Rift Fissure',
    geologyType: 'volcanic',
    badge: 'CONJUGATE FAULT + BOOLEAN',
    recipe: 'Basalt Rift Walls · Boolean Rift Gorge · Conjugate + Cooling Faults · Rift Talus',
    photoRef: 'NOAA EX2206 Dive01 Fractured Basalt Wall & Sand Fissure',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 16,
    camPitchDeg: 22,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact low wedge split cleanly by a diagonal V-fissure
      (s0) => {
        const s = s0 % 89;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Rift Basalt Block',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 22,
            width: 5.8, height: 3.1, length: 4.8, cliffProfile: 'rampart', facetCount: 10, roundness: 0.10, batterTaper: 0.24, flatBottom: 0.95
          }),
          createRock2Layer('linear_dike', {
            name: 'Diagonal V-Rift Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4017 + s,
            posX: 0.0, posY: 1.4, posZ: 0.0, yawDeg: 64,
            width: 8.2, height: 4.0, length: 1.35, linearStyle: 'knife_arete', wallTaper: -0.22, roundness: 0.08
          }),
          createRock2Layer('split_fault', {
            name: 'Single Diagonal Shear Plane',
            splitMode: 'single_plane', stoneTone: 'basalt',
            originX: 0.2, originY: 1.2, originZ: 0.0, strikeYawDeg: -28, dipPitchDeg: 72,
            macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.12, lipChamfer: 0.05,
            normalHeave: 0.06, strikeSlip: 0.14, dipSlip: 0.12, seed: 4031 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Wedge Floor Basalt Chips',
            combineMode: 'union', stoneTone: 'cobble', seed: 4049 + s,
            posX: 0.0, posY: 0.0, posZ: 0.2, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'angular', roundness: 0.16,
            generator: createRock2Generator('scatter', { count: 5, scatterWidth: 4.4, scatterLength: 4.0, minSpacing: 0.85, shapeVariety: 0.8, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.66, microGrain: 0.46, edgeSoften: 0.04, strataTiltDeg: 10, patinaStrength: 0.50, seed: 4061, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall narrow vertical dike ridge split by an axial Y-shaped rift slot
      (s0) => {
        const s = s0 % 89;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Steep Basalt Horst Spine',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4073 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 78,
            width: 8.4, height: 5.2, length: 3.4, linearStyle: 'strike_rib', crestSharpness: 0.32, wallTaper: 0.24, strikeBow: 0.18, roundness: 0.10
          }),
          createRock2Layer('cliff_block', {
            name: 'Flanking East Shoulder Step',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 4089 + s,
            posX: 2.1, posY: 0.0, posZ: 0.8, yawDeg: -14,
            width: 2.8, height: 3.2, length: 4.8, cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Axial Rift Chasm Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4101 + s,
            posX: 0.0, posY: 2.4, posZ: 0.0, yawDeg: 78,
            width: 10.2, height: 5.8, length: 1.45, linearStyle: 'knife_arete', strikeBow: 0.18, wallTaper: -0.22, roundness: 0.08
          }),
          createRock2Layer('split_fault', {
            name: 'Steep Conjugate Fault',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.2, originZ: 0.0, strikeYawDeg: 8.0, dipPitchDeg: 78.0, conjugateAngleDeg: 58.0,
            planeCount: 1, spacing: 2.2, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
            crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.16, dipSlip: 0.18, seed: 4119 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Chasm Floor Basalt Scree',
            combineMode: 'union', stoneTone: 'cobble', seed: 4135 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 0.88, height: 0.58, length: 0.82, clastStyle: 'angular', roundness: 0.16,
            generator: createRock2Generator('scatter', { count: 7, scatterWidth: 4.2, scatterLength: 6.8, minSpacing: 0.85, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.46, strataFreq: 5.2, cragRoughness: 0.68, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.52, seed: 4147, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical twin basalt walls + central rift fissure gorge
      (s0) => {
        const s = s0 % 89;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Basalt Rift Wall',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4102 + s,
            posX: -2.4, posY: 0.0, posZ: 0.0, yawDeg: 12,
            width: 4.8, height: 4.4, length: 8.6, cliffProfile: 'rampart', facetCount: 12, roundness: 0.10, batterTaper: 0.22, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'East Basalt Rift Wall',
            combineMode: 'union', stoneTone: 'basalt', seed: 4129 + s,
            posX: 2.5, posY: 0.0, posZ: -0.3, yawDeg: -8,
            width: 4.6, height: 3.9, length: 8.4, cliffProfile: 'stepped', facetCount: 12, roundness: 0.10, batterTaper: 0.26, flatBottom: 0.95
          }),
          createRock2Layer('linear_dike', {
            name: 'Central Rift Fissure Gorge Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4155 + s,
            posX: 0.0, posY: 2.2, posZ: 0.0, yawDeg: 88,
            width: 11.5, height: 5.4, length: 2.05, linearStyle: 'knife_arete', dipTiltDeg: 8, crestSharpness: 0.25,
            spineSegments: 4, strikeBow: 0.22, wallTaper: -0.25, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Conjugate Basalt X-Shear Joint Set',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 1.8, originZ: 0.0, strikeYawDeg: 14.0, dipPitchDeg: 76.0, conjugateAngleDeg: 62.0,
            planeCount: 2, spacing: 2.15, spacingJitter: 0.22, dipJitterDeg: 4.0,
            macroWavinessAmp: 0.11, macroWavelength: 2.3, microJaggednessAmp: 0.020,
            crackGapWidth: 0.14, lipChamfer: 0.06, normalHeave: 0.09, strikeSlip: 0.18, dipSlip: 0.20, hingeTiltDeg: 4.0, gravitySettle: 0.08, seed: 4201 + s
          }),
          createRock2Layer('split_fault', {
            name: 'Sub-Horizontal Cooling Sheet Joints',
            splitMode: 'parallel_family', stoneTone: 'basalt',
            originX: 0.0, originY: 1.6, originZ: 0.0, strikeYawDeg: 82.0, dipPitchDeg: 16.0,
            planeCount: 2, spacing: 1.50, spacingJitter: 0.18, dipJitterDeg: 3.0,
            macroWavinessAmp: 0.08, macroWavelength: 2.5, microJaggednessAmp: 0.018,
            crackGapWidth: 0.12, lipChamfer: 0.05, normalHeave: 0.04, strikeSlip: 0.10, dipSlip: 0.08, hingeTiltDeg: 2.0, gravitySettle: 0.05, seed: 4233 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Fissure-Floor Angular Basalt Rubble',
            combineMode: 'union', stoneTone: 'cobble', seed: 4288 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 0.92, height: 0.62, length: 0.85,
            clastStyle: 'angular', facetCount: 8, roundness: 0.16,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 5.4, scatterLength: 8.0, minSpacing: 0.85, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.40, sizeBias: 1.4, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.44, strataFreq: 4.8, cragRoughness: 0.66, microGrain: 0.48, edgeSoften: 0.04, strataTiltDeg: 12, patinaStrength: 0.52, seed: 4301, simDriven: false } },
          { id: 'rift-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.48, crackScale: 1.35, skinDepth: 0.10, apertureScale: 1.50, warpAmount: 0.50, splinterStrength: 0.22, directionalBias: 0.20, grikeRound: 0.14, seed: 4319, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Three-bench staggered horst-and-graben rift with intersecting Y-fissure canyon
      (s0) => {
        const s = s0 % 89;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West High Horst Escarpment',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4351 + s,
            posX: -3.4, posY: 0.0, posZ: -0.4, yawDeg: 10,
            width: 3.6, height: 5.4, length: 8.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.20, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'Center Down-Dropped Graben Horst',
            combineMode: 'union', stoneTone: 'basalt', seed: 4369 + s,
            posX: 0.2, posY: 0.0, posZ: -1.6, yawDeg: -6,
            width: 3.2, height: 3.1, length: 5.2, cliffProfile: 'rampart', roundness: 0.10, batterTaper: 0.24, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'East Stepped Rift Flank',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4387 + s,
            posX: 3.5, posY: 0.0, posZ: 0.3, yawDeg: -14,
            width: 3.4, height: 4.5, length: 8.6, cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.24, flatBottom: 0.95
          }),
          createRock2Layer('linear_dike', {
            name: 'West Graben Fissure Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4401 + s,
            posX: -1.4, posY: 2.4, posZ: 0.4, yawDeg: 82,
            width: 10.6, height: 5.8, length: 1.55, linearStyle: 'knife_arete', strikeBow: 0.20, wallTaper: -0.22, roundness: 0.08
          }),
          createRock2Layer('linear_dike', {
            name: 'East Graben Fissure Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4417 + s,
            posX: 1.6, posY: 2.2, posZ: 0.2, yawDeg: 98,
            width: 10.6, height: 5.6, length: 1.50, linearStyle: 'knife_arete', strikeBow: -0.18, wallTaper: -0.22, roundness: 0.08
          }),
          createRock2Layer('split_fault', {
            name: 'Triple Parallel Rift Jointing',
            splitMode: 'parallel_family', stoneTone: 'basalt',
            originX: 0.0, originY: 2.0, originZ: 0.0, strikeYawDeg: 22.0, dipPitchDeg: 74.0,
            planeCount: 2, spacing: 2.6, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018,
            crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.15, dipSlip: 0.16, seed: 4433 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Graben Floor Basalt Boulders',
            combineMode: 'union', stoneTone: 'cobble', seed: 4451 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.0, height: 0.68, length: 0.90, clastStyle: 'angular', roundness: 0.16,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 7.4, scatterLength: 8.0, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.46, strataFreq: 4.8, cragRoughness: 0.68, microGrain: 0.48, edgeSoften: 0.04, strataTiltDeg: 12, patinaStrength: 0.52, seed: 4463, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal stepped basalt rift fortress with twin curved rift canyons & megablock talus
      (s0) => {
        const s = s0 % 89;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Colossal West Curved Rift Cliff',
            combineMode: 'union', stoneTone: 'obsidian', seed: 4501 + s,
            width: 3.4, height: 5.8, length: 3.8, cliffProfile: 'stepped', ledgeStep: 0.38, roundness: 0.10, batterTaper: 0.18,
            generator: createRock2Generator('spline', {
              seed: 4511 + s, splinePreset: 'arc',
              knots: [
                { x: -4.2, y: 0.0, z: -4.4, scale: 0.95 },
                { x: -3.2, y: 0.3, z: -1.4, scale: 1.10 },
                { x: -3.0, y: 0.2, z:  1.6, scale: 1.08 },
                { x: -4.0, y: 0.0, z:  4.4, scale: 0.96 }
              ],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.55, intraBlend: 0.60, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Colossal East Curved Rift Cliff',
            combineMode: 'union', stoneTone: 'basalt', seed: 4529 + s,
            width: 3.4, height: 5.3, length: 3.8, cliffProfile: 'rampart', roundness: 0.10, batterTaper: 0.20,
            generator: createRock2Generator('spline', {
              seed: 4537 + s, splinePreset: 'arc',
              knots: [
                { x: 4.0, y: 0.0, z: -4.4, scale: 0.94 },
                { x: 3.1, y: 0.2, z: -1.4, scale: 1.08 },
                { x: 3.2, y: 0.2, z:  1.6, scale: 1.06 },
                { x: 4.2, y: 0.0, z:  4.4, scale: 0.94 }
              ],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.55, intraBlend: 0.60, uniqueSeeds: 1
            })
          }),
          createRock2Layer('linear_dike', {
            name: 'Colossal Central Rift Gorge Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 4555 + s,
            posX: 0.0, posY: 2.6, posZ: 0.0, yawDeg: 88,
            width: 12.6, height: 6.4, length: 2.45, linearStyle: 'knife_arete', strikeBow: 0.24, wallTaper: -0.22, roundness: 0.08
          }),
          createRock2Layer('split_fault', {
            name: 'Colossal Conjugate X-Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.2, originZ: 0.0, strikeYawDeg: 18.0, dipPitchDeg: 75.0, conjugateAngleDeg: 60.0,
            planeCount: 2, spacing: 2.5, macroWavinessAmp: 0.11, microJaggednessAmp: 0.018,
            crackGapWidth: 0.14, lipChamfer: 0.055, normalHeave: 0.09, strikeSlip: 0.18, dipSlip: 0.20, seed: 4573 + s
          }),
          createRock2Layer('big_boulder', {
            name: 'Wedged Gorge Megablocks',
            combineMode: 'union', stoneTone: 'cobble', seed: 4591 + s,
            width: 1.65, height: 1.15, length: 1.45, boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('array', {
              arrayMode: 'line', startX: -0.3, startY: 0.0, startZ: -3.4, endX: 0.3, endY: 0.0, endZ: 3.4,
              countX: 4, shapeVariety: 0.8, scaleMin: 0.7, scaleMax: 1.25, spacingJitter: 0.3, lateralJitter: 0.4, yawJitterDeg: 180, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.48, strataFreq: 4.8, cragRoughness: 0.70, microGrain: 0.50, edgeSoften: 0.04, strataTiltDeg: 10, patinaStrength: 0.54, seed: 4603, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 03 · Submerged Columnar Basalt Reef (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'underwater-columnar-basalt-reef',
    code: '03',
    shortName: 'Columns',
    name: 'Submerged Columnar Basalt Reef',
    geologyType: 'volcanic',
    badge: 'ARRAY + FAULT + BOOLEAN',
    recipe: 'Hexagonal Basalt Columns · Transverse Cross-Joints · Fore-Reef Rubble',
    photoRef: 'Underwater Columnar Basalt Wall & Porous Volcanic Fore-Reef',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 36,
    camPitchDeg: 16,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Tight 1-ring hexagonal stump rosette with taller center spire & broken drum
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Central Tall Hex Spire',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5401 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.55, height: 4.2, length: 1.55,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.16, socketDish: 0.0, pinchBands: 0.0
          }),
          createRock2Layer('basalt_column', {
            name: 'Surrounding Hex Stump Rosette',
            combineMode: 'union', stoneTone: 'basalt', seed: 5417 + s,
            width: 1.28, height: 2.3, length: 1.28,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5425 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.15,
              terraceSteps: 4, terraceDrop: 0.55, radialLeanDeg: 4.0, heightVariation: 0.35, scaleVariation: 0.12, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Fallen Hex Column Drum',
            combineMode: 'union', stoneTone: 'cobble', seed: 5439 + s,
            posX: 1.5, posY: 0.0, posZ: 1.4, width: 0.95, height: 0.62, length: 0.95, clastStyle: 'angular', facetCount: 6, roundness: 0.10
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.70, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.54, seed: 5451, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Sweeping curved basalt colonnade crescent arcing across seabed
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Curved Basalt Colonnade Crescent',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5461 + s,
            width: 1.25, height: 5.8, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('spline', {
              seed: 5471 + s, splinePreset: 'arc',
              knots: [
                { x: -3.6, y: 0.0, z:  1.4, scale: 0.82 },
                { x: -1.6, y: 0.0, z: -1.0, scale: 1.02 },
                { x:  1.2, y: 0.0, z: -1.4, scale: 1.08 },
                { x:  3.6, y: 0.0, z:  0.8, scale: 0.88 }
              ],
              count: 8, alignToTangent: 0, spacingJitter: 0.04, heightVariation: 0.36, scaleVariation: 0.12, shapeVariety: 0.45, uniqueSeeds: 1
            })
          }),
          createRock2Layer('basalt_column', {
            name: 'Inner Crescent Step Columns',
            combineMode: 'union', stoneTone: 'basalt', seed: 5489 + s,
            width: 1.15, height: 3.1, length: 1.15,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.12, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5497 + s, arrayMode: 'line', startX: -2.2, startY: 0.0, startZ: 0.4, endX: 2.0, endY: 0.0, endZ: 0.6,
              countX: 5, terraceSteps: 4, terraceDrop: 0.55, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('split_fault', {
            name: 'Crescent Jointing Plane',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.1, originZ: 0.0, strikeYawDeg: 18, dipPitchDeg: 12,
            macroWavinessAmp: 0.08, microJaggednessAmp: 0.016, crackGapWidth: 0.11, lipChamfer: 0.04, normalHeave: 0.03, strikeSlip: 0.06, dipSlip: 0.05, seed: 5509 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 5515, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical multi-rank hexagonal colonnade wall
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Hexagonal Volcanic Basalt Colonnade',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5518 + s,
            width: 1.22, height: 6.4, length: 1.22,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5540 + s, arrayMode: 'colonnade_wall',
              startX: -5.4, startY: 0.0, startZ: -1.6, endX: 5.4, endY: 0.0, endZ: -0.4,
              countX: 10, colonnadeRanks: 3, cellSpacing: 1.02, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.5,
              heightVariation: 0.28, scaleVariation: 0.10, yawJitterDeg: 18, tiltJitterDeg: 2.5, shapeVariety: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('basalt_column', {
            name: 'Stepped Foreground Basalt Stumps',
            combineMode: 'union', stoneTone: 'basalt', seed: 5620 + s,
            posX: -0.6, posY: 0.0, posZ: 1.45, width: 1.15, height: 2.6, length: 1.15,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.12, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5688 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.04, terraceSteps: 5, terraceDrop: 0.62, radialLeanDeg: 3.0, heightVariation: 0.24, scaleVariation: 0.08, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Columnar Failure Plane Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 5711 + s,
            posX: 3.4, posY: 4.5, posZ: 0.6, yawDeg: 24, pitchDeg: 32,
            width: 4.8, height: 3.2, length: 4.4, planShape: 'wedge', roundness: 0.06
          }),
          createRock2Layer('split_fault', {
            name: 'Transverse Column Jointing',
            splitMode: 'parallel_family', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.4, originZ: -0.6, strikeYawDeg: 4.0, dipPitchDeg: 10.0,
            planeCount: 2, spacing: 1.65, spacingJitter: 0.22, dipJitterDeg: 4.0,
            macroWavinessAmp: 0.08, macroWavelength: 2.4, microJaggednessAmp: 0.018,
            crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.03, strikeSlip: 0.06, dipSlip: 0.05, hingeTiltDeg: 1.5, gravitySettle: 0.03, seed: 5741 + s
          }),
          createRock2Layer('big_boulder', {
            name: 'Vesicular Fore-Reef Basalt Outcrop',
            combineMode: 'smooth_union', blendRadius: 0.35, stoneTone: 'basalt', seed: 5777 + s,
            posX: 1.6, posY: 0.0, posZ: 2.6, yawDeg: -18,
            width: 3.5, height: 1.55, length: 2.6, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.85
          }),
          createRock2Layer('small_rock', {
            name: 'Fallen Broken Column Blocks',
            combineMode: 'union', stoneTone: 'cobble', seed: 5793 + s,
            posX: -1.8, posY: 0.0, posZ: 2.2, width: 0.95, height: 0.65, length: 0.88, clastStyle: 'angular', facetCount: 7, roundness: 0.14,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 7, outerRadius: 3.6, fanSpreadDeg: 160, pileHeight: 0.26, scaleMin: 0.50, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 5801, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Split basalt amphitheater — two opposing stepped hexagonal walls around a surge alley
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'West Colonnade Wing',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5821 + s,
            width: 1.25, height: 6.2, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5829 + s, arrayMode: 'colonnade_wall',
              startX: -5.0, startY: 0.0, startZ: 1.4, endX: -1.4, endY: 0.0, endZ: -2.2,
              countX: 7, colonnadeRanks: 2, cellSpacing: 1.02, terraceSteps: 5, terraceDrop: 0.65, radialLeanDeg: 5.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('basalt_column', {
            name: 'East Colonnade Wing',
            combineMode: 'union', stoneTone: 'basalt', seed: 5843 + s,
            width: 1.25, height: 5.6, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5851 + s, arrayMode: 'colonnade_wall',
              startX: 1.4, startY: 0.0, startZ: -2.0, endX: 5.0, endY: 0.0, endZ: 1.6,
              countX: 7, colonnadeRanks: 2, cellSpacing: 1.02, terraceSteps: 5, terraceDrop: 0.62, radialLeanDeg: 5.0, heightVariation: 0.32, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('linear_dike', {
            name: 'Amphitheater Surge Corridor Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 5867 + s,
            posX: 0.0, posY: -0.30, posZ: 0.0, yawDeg: 88,
            width: 8.8, height: 5.8, length: 1.85, linearStyle: 'knife_arete', roundness: 0.10
          }),
          createRock2Layer('small_rock', {
            name: 'Alley Floor Column Drums',
            combineMode: 'union', stoneTone: 'cobble', seed: 5881 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.95, height: 0.65, length: 0.90, clastStyle: 'angular', facetCount: 6, roundness: 0.12,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 5.6, scatterLength: 4.8, minSpacing: 0.9, shapeVariety: 0.8, scaleMin: 0.55, scaleMax: 1.3, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 5893, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Towering double-decked basalt citadel — wide hexagonal terrace + twin upper bastions
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Broad Lower Hexagonal Terrace',
            combineMode: 'union', stoneTone: 'basalt', seed: 5903 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.35, height: 3.4, length: 1.35,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.12, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5911 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.15,
              terraceSteps: 5, terraceDrop: 0.55, radialLeanDeg: 2.0, heightVariation: 0.25, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('basalt_column', {
            name: 'West Towering Organ-Pipe Bastion',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5927 + s,
            posX: -2.4, posY: 0.0, posZ: -1.0, width: 1.25, height: 7.4, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5935 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.06,
              terraceSteps: 6, terraceDrop: 0.72, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('basalt_column', {
            name: 'East Towering Organ-Pipe Bastion',
            combineMode: 'union', stoneTone: 'obsidian', seed: 5951 + s,
            posX: 2.6, posY: 0.0, posZ: -0.6, width: 1.25, height: 6.4, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', {
              seed: 5959 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.06,
              terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.32, yawJitterDeg: 18, uniqueSeeds: 1
            })
          }),
          createRock2Layer('split_fault', {
            name: 'Citadel Tectonic Jointing',
            splitMode: 'parallel_family', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.8, originZ: -0.4, strikeYawDeg: 8.0, dipPitchDeg: 12.0,
            planeCount: 2, spacing: 1.8, macroWavinessAmp: 0.08, microJaggednessAmp: 0.018,
            crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 5977 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.34, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 5989, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 04 · Craggy Reef Swim-Through Arch (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'karst-reef-swim-through-arch',
    code: '04',
    shortName: 'Arch',
    name: 'Craggy Reef Swim-Through Arch',
    geologyType: 'carbonate',
    badge: 'SPLINE + MULTI-BOOLEAN + SCULPT',
    recipe: 'Arch Spline + Stepped Reef Ledges · Seabed Swim-Through Tunnel · Karst Curtains & Strata',
    photoRef: 'Underwater Reef Tunnel & Limestone Sea-Arch',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.45,
    camYawDeg: 24,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Low flat-topped reef hoodoo bridge with single angular seabed swim-through
      (s0) => {
        const s = s0 % 73;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Low Reef Arch Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 6001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 6,
            width: 7.4, height: 3.4, length: 3.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Flat Reef Cap Slab',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 6017 + s,
            posX: 0.0, posY: 2.7, posZ: 0.1, yawDeg: -4,
            width: 7.8, height: 0.95, length: 3.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'Single Seabed Swim-Through',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 6031 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 8,
            width: 2.8, height: 2.65, length: 5.4, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.32, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Arch Floor Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 6047 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 5, scatterWidth: 5.8, scatterLength: 3.8, minSpacing: 1.0, shapeVariety: 0.8, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 6059, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall slender asymmetric flying-buttress sea arch with steep east pier
      (s0) => {
        const s = s0 % 73;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Tall East Flying-Buttress Pier',
            combineMode: 'union', stoneTone: 'cobble', seed: 6071 + s,
            posX: 2.6, posY: 0.0, posZ: -0.2, yawDeg: -16,
            width: 3.4, height: 5.8, length: 3.4, cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.14, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Slanted Asymmetric Arch Span',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 6089 + s,
            posX: -0.3, posY: 3.4, posZ: 0.0, yawDeg: 6,
            width: 7.4, height: 1.35, length: 3.2, planShape: 'ledge', dipAngleDeg: -16, roundness: 0.14
          }),
          createRock2Layer('cliff_block', {
            name: 'Low West Rampart Pier',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 6103 + s,
            posX: -3.2, posY: 0.0, posZ: 0.4, yawDeg: 18,
            width: 3.2, height: 3.3, length: 3.2, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'High Peaked Seabed Arch Throat',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 6119 + s,
            posX: -0.2, posY: -0.40, posZ: 0.0, yawDeg: 86,
            width: 5.8, height: 3.85, length: 2.55, linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.28, strikeBow: 0.16, roundness: 0.12
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.92, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.52, seed: 6131, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical craggy reef swim-through arch
      (s0) => {
        const s = s0 % 73;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Primary Reef Arch Backbone',
            combineMode: 'union', stoneTone: 'cobble', seed: 6102 + s,
            width: 2.95, height: 2.55, length: 2.85, cliffProfile: 'stepped', roundness: 0.14, ledgeStep: 0.32, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 6112 + s, splineMode: 'arch_span', splinePreset: 'sea_arch', count: 9,
              archPierFlare: 0.55, archCrownThin: 0.08, archBeddingBlend: 0.58, archButtress: 0.62, archExtrados: 0.45,
              shapeVariety: 0.78, intraBlend: 0.48, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Reef Strata Overhang Shelf',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 6144 + s,
            posX: -1.6, posY: 3.4, posZ: 0.35, yawDeg: 8, width: 5.6, height: 1.15, length: 3.8, planShape: 'ledge', dipAngleDeg: 6, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'East Flanking Reef Buttress',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'cobble', seed: 6177 + s,
            posX: 4.1, posY: 0.0, posZ: 0.6, yawDeg: -24, width: 3.6, height: 3.8, length: 3.4, cliffProfile: 'prow', prowWedge: 0.32, roundness: 0.12, flatBottom: 0.90
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Vaulted Swim-Through Chamber Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 6201 + s,
            posX: 0.35, posY: 1.05, posZ: 0.1, yawDeg: 10, width: 3.10, height: 2.85, length: 5.20,
            analyticBlend: 0.65, expHoriz: 0.90, expVert: 1.05, taper: 0.25, roundness: 0.35, flatBottom: 0.0
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Side Surge Window Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.15,
            stoneTone: 'cobble', seed: 6229 + s,
            posX: -2.2, posY: 1.35, posZ: 0.6, yawDeg: -38, width: 1.55, height: 1.65, length: 3.40, analyticBlend: 0.72, roundness: 0.32, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Hanging Karst Reef Spurs & Ledges',
            brushOp: 'add', brushRadius: 0.75, brushStrength: 0.58,
            dabs: [
              { x: -1.0, y: 2.75, z: 1.15, nx: -0.2, ny: -0.85, nz: 0.48, tx: 0.9, tz: 0.3, r: 0.85, s: 0.62, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x:  1.4, y: 2.55, z: -0.85, nx: 0.25, ny: -0.82, nz: -0.50, tx: 0.85, tz: -0.4, r: 0.78, s: 0.58, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 },
              { x:  0.1, y: 4.35, z: 0.2, nx: 0.0, ny: 0.95, nz: 0.30, tx: 1.0, tz: 0.0, r: 1.10, s: 0.65, h: 0.60, op: 'flatten', tone: 'inherit', strokeId: 3 }
            ]
          }),
          createRock2Layer('split_fault', {
            name: 'Pier Fracture Joint',
            splitMode: 'single_plane', stoneTone: 'basalt',
            originX: -2.9, originY: 1.8, originZ: 0.0, strikeYawDeg: 18, dipPitchDeg: 74,
            macroWavinessAmp: 0.12, microJaggednessAmp: 0.02, crackGapWidth: 0.12, lipChamfer: 0.05,
            normalHeave: 0.05, strikeSlip: 0.12, dipSlip: 0.10, hingeTiltDeg: 2.0, seed: 6260 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Arch Throat Fallen Reef Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 6291 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.95, height: 0.62, length: 0.85, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 7.4, scatterLength: 5.2, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.92, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.52, seed: 6301, simDriven: false } },
          { id: 'arch-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.58, basalNotchDepth: 0.44, basalNotchHeight: 0.12, cornerRound: 0.28, solutionPitting: 0.34, stainStrength: 0.52, seed: 6315, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Double-span S-curved limestone ridge pierced by twin seabed arches & center pillar
      (s0) => {
        const s = s0 % 73;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Double-Arch S-Spline Ridge',
            combineMode: 'union', stoneTone: 'cobble', seed: 6351 + s,
            width: 3.2, height: 4.5, length: 3.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 6359 + s, splinePreset: 'scurve',
              knots: [
                { x: -4.8, y: 0.0, z:  1.2, scale: 1.05 },
                { x: -1.6, y: 0.2, z: -0.8, scale: 1.10 },
                { x:  1.6, y: 0.2, z:  0.8, scale: 1.08 },
                { x:  4.8, y: 0.0, z: -1.0, scale: 1.02 }
              ],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Stepped Arch Crown Terrace',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 6377 + s,
            posX: 0.0, posY: 3.45, posZ: 0.0, yawDeg: -8, width: 10.2, height: 1.25, length: 3.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'West Seabed Arch Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 6393 + s,
            posX: -2.2, posY: -0.35, posZ: 0.0, yawDeg: 18, width: 2.35, height: 3.05, length: 5.8, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('linear_dike', {
            name: 'East Peaked Arch Portal',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 6409 + s,
            posX: 2.2, posY: -0.35, posZ: 0.0, yawDeg: 74, width: 5.8, height: 3.25, length: 2.2, linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.26, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Double-Arch Floor Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 6427 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.92, height: 0.60, length: 0.84, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 9.0, scatterLength: 4.4, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.52, seed: 6439, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental 3-pier cathedral reef bridge with towering central vault & flanking surge pass
      (s0) => {
        const s = s0 % 73;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Colossal Cathedral Arch Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 6451 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 4,
            width: 10.6, height: 6.2, length: 4.6, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Cathedral Overhanging Reef Canopy',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 6469 + s,
            posX: -0.4, posY: 4.8, posZ: 0.4, yawDeg: -5,
            width: 10.4, height: 1.45, length: 4.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'Primary Vaulted Cathedral Tunnel',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.15,
            stoneTone: 'cobble', seed: 6487 + s,
            posX: -1.1, posY: -0.40, posZ: 0.0, yawDeg: 86,
            width: 6.8, height: 4.55, length: 3.45, linearStyle: 'knife_arete', crestSharpness: 0.42, wallTaper: 0.28, strikeBow: 0.16, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'East Flanking Side Arch',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 6503 + s,
            posX: 2.85, posY: -0.35, posZ: 0.0, yawDeg: -10,
            width: 2.15, height: 3.15, length: 6.6, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Cathedral Vault Hanging Ribs',
            brushOp: 'add', brushRadius: 0.72, brushStrength: 0.52,
            dabs: [
              { x: -1.4, y: 3.8, z: 1.4, nx: -0.1, ny: -0.92, nz: 0.36, tx: 0.9, tz: 0.2, r: 0.75, s: 0.52, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x: -0.4, y: 3.9, z: -1.2, nx: 0.1, ny: -0.92, nz: -0.36, tx: 0.9, tz: -0.2, r: 0.72, s: 0.50, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
            ]
          }),
          createRock2Layer('small_rock', {
            name: 'Cathedral Vault Fallen Reef Blocks',
            combineMode: 'union', stoneTone: 'limestone', seed: 6521 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 1.05, height: 0.68, length: 0.95, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 9.4, scatterLength: 5.0, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.2, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 6539, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 05 · Submarine Tectonic Gorge (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'silfra-submarine-canyon',
    code: '05',
    shortName: 'Gorge',
    name: 'Submarine Tectonic Gorge',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + SLABS + FAULT',
    recipe: 'Opposing Canyon Walls · Stepped Ledges · Conjugate Shear & Wedged Boulders',
    photoRef: 'Silfra Underwater Tectonic Canyon & Rockfall Floor',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 8,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Tight narrow two-block crevice slot with single wedged chockstone
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-canyon-swall');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Crevice Cliff Block',
            combineMode: 'union', stoneTone: 'basalt', seed: 7001 + s,
            posX: -1.9, posY: 0.0, posZ: 0.0, yawDeg: 12,
            width: 2.8, height: 4.2, length: 5.4, cliffProfile: 'overhang', overhangLean: 0.16, roundness: 0.10, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'East Crevice Cliff Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 7017 + s,
            posX: 2.0, posY: 0.0, posZ: 0.2, yawDeg: -10,
            width: 2.8, height: 3.7, length: 5.2, cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Narrow Crevice Slot Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 7033 + s,
            posX: 0.0, posY: 1.8, posZ: 0.0, yawDeg: 88,
            width: 7.4, height: 5.2, length: 1.45, linearStyle: 'knife_arete', roundness: 0.09
          }),
          createRock2Layer('big_boulder', {
            name: 'Slot Floor Chockstone',
            combineMode: 'union', stoneTone: 'cobble', seed: 7049 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.35, height: 0.95, length: 1.25, boulderStyle: 'angular', roundness: 0.16, flatBottom: 0.65
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-canyon-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.8, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.54, seed: 7061, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Asymmetric curving canyon — tall overhanging west crescent vs low stepped east bench
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-canyon-swall');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'High Curving West Canyon Cliff',
            combineMode: 'union', stoneTone: 'basalt', seed: 7073 + s,
            width: 2.8, height: 5.6, length: 3.2, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.10, batterTaper: 0.14,
            generator: createRock2Generator('spline', {
              seed: 7081 + s, splinePreset: 'arc',
              knots: [
                { x: -3.4, y: 0.0, z: -3.6, scale: 0.94 },
                { x: -2.2, y: 0.2, z: -0.8, scale: 1.08 },
                { x: -2.4, y: 0.2, z:  1.8, scale: 1.04 },
                { x: -3.6, y: 0.0, z:  3.8, scale: 0.92 }
              ],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Low Stepped East Bench',
            combineMode: 'union', stoneTone: 'cobble', seed: 7095 + s,
            posX: 2.7, posY: 0.0, posZ: 0.0, yawDeg: -14,
            width: 3.0, height: 3.0, length: 7.4, cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.10, batterTaper: 0.22, flatBottom: 0.95
          }),
          createRock2Layer('linear_dike', {
            name: 'Curved Canyon Floor Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 7111 + s,
            posX: 0.2, posY: 2.2, posZ: 0.0, yawDeg: 84,
            width: 9.6, height: 5.8, length: 1.85, linearStyle: 'knife_arete', strikeBow: 0.24, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Wall Shear Joint',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: -2.0, originY: 2.2, originZ: 0.0, strikeYawDeg: 78, dipPitchDeg: 74,
            macroWavinessAmp: 0.11, microJaggednessAmp: 0.018, crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.05, strikeSlip: 0.14, dipSlip: 0.14, seed: 7127 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-canyon-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.8, cragRoughness: 0.78, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 11, patinaStrength: 0.56, seed: 7139, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical opposing S-spline canyon walls
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-canyon-swall');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Canyon Stratified Wall',
            combineMode: 'union', stoneTone: 'basalt', seed: 7102 + s,
            posX: -2.85, posY: 0.0, posZ: 0.0, yawDeg: 86, width: 2.75, height: 5.4, length: 3.45,
            cliffProfile: 'overhang', overhangLean: 0.14, roundness: 0.09, batterTaper: 0.14,
            generator: createRock2Generator('spline', {
              seed: 7112 + s, splinePreset: 'scurve',
              knots: [
                { x: -4.6, y: 0.0, z:  0.8, scale: 0.96 },
                { x: -1.8, y: 0.2, z: -0.7, scale: 1.08 },
                { x:  1.6, y: 0.1, z:  0.6, scale: 1.04 },
                { x:  4.6, y: 0.0, z: -0.5, scale: 0.94 }
              ],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, heightVariation: 0.16, intraBlend: 0.68, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'East Canyon Stratified Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 7144 + s,
            posX: 3.05, posY: 0.0, posZ: 0.2, yawDeg: 92, width: 2.75, height: 5.1, length: 3.45,
            cliffProfile: 'stepped', roundness: 0.09, ledgeStep: 0.34, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 7155 + s, splinePreset: 'scurve',
              knots: [
                { x: -4.6, y: 0.0, z: -0.6, scale: 0.94 },
                { x: -1.6, y: 0.2, z:  0.7, scale: 1.06 },
                { x:  1.8, y: 0.1, z: -0.6, scale: 1.04 },
                { x:  4.6, y: 0.0, z:  0.5, scale: 0.94 }
              ],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, heightVariation: 0.16, intraBlend: 0.68, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Protruding Bedding Ledges',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 7188 + s,
            posX: -2.4, posY: 1.65, posZ: 0.2, yawDeg: 82, width: 4.8, height: 0.90, length: 1.9, planShape: 'ledge', dipAngleDeg: 14, roundness: 0.08
          }),
          createRock2Layer('linear_dike', {
            name: 'Canyon Floor Gorge Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 7210 + s,
            posX: 0.05, posY: 2.6, posZ: 0.0, yawDeg: 88, width: 12.0, height: 6.4, length: 2.05, linearStyle: 'knife_arete', strikeBow: 0.18, wallTaper: -0.18, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Canyon Wall Conjugate Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.4, originZ: 0.0, strikeYawDeg: 84, dipPitchDeg: 74, conjugateAngleDeg: 58,
            planeCount: 2, spacing: 2.5, spacingJitter: 0.2, macroWavinessAmp: 0.12, microJaggednessAmp: 0.02,
            crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.05, strikeSlip: 0.14, dipSlip: 0.16, seed: 7244 + s
          }),
          createRock2Layer('big_boulder', {
            name: 'Wedged Gorge Rockfall Boulders',
            combineMode: 'union', stoneTone: 'cobble', seed: 7291 + s,
            width: 1.35, height: 0.95, length: 1.15, boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.55,
            generator: createRock2Generator('array', {
              arrayMode: 'line', startX: -0.2, startY: 0.0, startZ: -3.6, endX: 0.2, endY: 0.0, endZ: 3.6,
              countX: 5, rockPoolMode: 'mixed_boulders', shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, spacingJitter: 0.35, lateralJitter: 0.45, yawJitterDeg: 180, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'canyon-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.8, cragRoughness: 0.78, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 11, patinaStrength: 0.56, seed: 7301, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Sharp dog-leg zig-zag tectonic canyon with side feeder slot & wedged rockfall
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-canyon-swall');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'North-West Zigzag Cliff',
            combineMode: 'union', stoneTone: 'basalt', seed: 7351 + s,
            posX: -2.8, posY: 0.0, posZ: -1.8, yawDeg: 28,
            width: 3.6, height: 5.5, length: 5.6, cliffProfile: 'overhang', overhangLean: 0.16, roundness: 0.09, batterTaper: 0.14, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'South-West Spur Buttress',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 7369 + s,
            posX: -2.6, posY: 0.0, posZ: 2.8, yawDeg: -22,
            width: 3.4, height: 4.4, length: 4.8, cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.18, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'East Dog-Leg Opposing Cliff',
            combineMode: 'union', stoneTone: 'cobble', seed: 7387 + s,
            posX: 3.0, posY: 0.0, posZ: 0.2, yawDeg: -16,
            width: 3.6, height: 5.2, length: 9.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.16, flatBottom: 0.95
          }),
          createRock2Layer('linear_dike', {
            name: 'Main Gorge Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 7403 + s,
            posX: 0.1, posY: 2.5, posZ: 0.0, yawDeg: 84,
            width: 12.2, height: 6.4, length: 2.25, linearStyle: 'knife_arete', strikeBow: 0.28, wallTaper: -0.20, roundness: 0.09
          }),
          createRock2Layer('linear_dike', {
            name: 'West Side-Feeder Gorge Slot',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 7421 + s,
            posX: -2.4, posY: 2.1, posZ: 0.4, yawDeg: 18,
            width: 5.6, height: 5.4, length: 1.35, linearStyle: 'knife_arete', roundness: 0.09
          }),
          createRock2Layer('big_boulder', {
            name: 'Gorge Floor Rockfall Blocks',
            combineMode: 'union', stoneTone: 'cobble', seed: 7439 + s,
            width: 1.45, height: 1.0, length: 1.25, boulderStyle: 'angular', roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -0.2, startY: 0.0, startZ: -3.6, endX: 0.4, endY: 0.0, endZ: 3.6, countX: 5, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, spacingJitter: 0.3, lateralJitter: 0.4, yawJitterDeg: 180, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-canyon-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.8, cragRoughness: 0.78, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 11, patinaStrength: 0.56, seed: 7451, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Deep multi-tiered abyssal canyon with stepped terraces, overhanging brows & megablock floor
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-canyon-swall');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Multi-Tiered Abyssal Wall',
            combineMode: 'union', stoneTone: 'basalt', seed: 7501 + s,
            posX: -3.8, posY: 0.0, posZ: 0.0, yawDeg: 6,
            width: 4.2, height: 6.4, length: 10.6, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.09, batterTaper: 0.14, flatBottom: 0.95
          }),
          createRock2Layer('cliff_block', {
            name: 'East Multi-Tiered Abyssal Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 7519 + s,
            posX: 3.9, posY: 0.0, posZ: 0.0, yawDeg: -8,
            width: 4.2, height: 5.9, length: 10.6, cliffProfile: 'stepped', ledgeStep: 0.38, roundness: 0.09, batterTaper: 0.16, flatBottom: 0.95
          }),
          createRock2Layer('rock_slab', {
            name: 'West Upper Terrace Cornice',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 7537 + s,
            posX: -3.0, posY: 3.8, posZ: 0.4, yawDeg: 86,
            width: 7.4, height: 1.05, length: 2.2, planShape: 'ledge', dipAngleDeg: 10, roundness: 0.09
          }),
          createRock2Layer('rock_slab', {
            name: 'East Mid Terrace Step',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 7553 + s,
            posX: 3.1, posY: 2.2, posZ: -0.4, yawDeg: 92,
            width: 7.6, height: 1.05, length: 2.2, planShape: 'ledge', dipAngleDeg: -8, roundness: 0.09
          }),
          createRock2Layer('linear_dike', {
            name: 'Abyssal Gorge Floor Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 7571 + s,
            posX: 0.0, posY: 2.8, posZ: 0.0, yawDeg: 88,
            width: 13.4, height: 7.0, length: 2.65, linearStyle: 'knife_arete', strikeBow: 0.22, wallTaper: -0.22, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Abyssal Wall Conjugate Faults',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.6, originZ: 0.0, strikeYawDeg: 84, dipPitchDeg: 75, conjugateAngleDeg: 58,
            planeCount: 2, spacing: 2.8, macroWavinessAmp: 0.12, microJaggednessAmp: 0.02,
            crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.06, strikeSlip: 0.15, dipSlip: 0.18, seed: 7589 + s
          }),
          createRock2Layer('big_boulder', {
            name: 'Canyon Floor Megablocks',
            combineMode: 'union', stoneTone: 'cobble', seed: 7607 + s,
            width: 1.55, height: 1.05, length: 1.35, boulderStyle: 'angular', roundness: 0.14, flatBottom: 0.60,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -0.3, startY: 0.0, startZ: -4.2, endX: 0.3, endY: 0.0, endZ: 4.2, countX: 6, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.30, spacingJitter: 0.3, lateralJitter: 0.45, yawJitterDeg: 180, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-canyon-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.6, cragRoughness: 0.80, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.58, seed: 7621, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 06 · Undercut Carbonate Reef Shelf (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'undercut-reef-overhang',
    code: '06',
    shortName: 'Shelf',
    name: 'Undercut Carbonate Reef Shelf',
    geologyType: 'carbonate',
    badge: 'SLABS + BOOLEAN ALCOVE + TAFONI',
    recipe: 'Cantilevered Reef Shelves · Tidal Surge Alcoves · Sculpted Spurs & Honeycomb Dissolution',
    photoRef: 'Underwater Limestone Overhang Ledge & Surge Alcove',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.2,
    embedDepth: 0.42,
    camYawDeg: 34,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Mushroom-shaped tidal-notch outcrop — broad table cap on deeply undercut stem
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Undercut Mushroom Stem Core',
            combineMode: 'union', stoneTone: 'cobble', seed: 8001 + s,
            posX: 0.0, posY: 0.0, posZ: -0.3, yawDeg: 10,
            width: 3.2, height: 3.4, length: 2.8, cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.16, batterTaper: -0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Mushroom Table Cap Plate',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 8017 + s,
            posX: 0.2, posY: 2.45, posZ: 0.35, yawDeg: -8,
            width: 5.8, height: 1.25, length: 4.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.18
          }),
          createRock2Layer('small_rock', {
            name: 'Stem Base Reef Scree',
            combineMode: 'union', stoneTone: 'limestone', seed: 8033 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.80, height: 0.50, length: 0.72, clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 5.2, scatterLength: 4.6, minSpacing: 0.9, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-shelf-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.88, strataFreq: 5.6, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 8047, simDriven: false } },
          { id: 'v1-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.72, basalNotchDepth: 0.64, basalNotchHeight: 0.16, cornerRound: 0.32, solutionPitting: 0.40, stainStrength: 0.56, seed: 8059, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Sharp prow-shaped cantilevered limestone visor jutting diagonally out over seabed
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'East Prow Reef Anchor',
            combineMode: 'union', stoneTone: 'cobble', seed: 8071 + s,
            posX: -1.6, posY: 0.0, posZ: -1.0, yawDeg: 24,
            width: 4.4, height: 4.6, length: 3.4, cliffProfile: 'prow', prowWedge: 0.36, roundness: 0.12, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Sharp Jutting Visor Wedge',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 8089 + s,
            posX: 0.6, posY: 3.15, posZ: 0.85, yawDeg: -22,
            width: 6.4, height: 1.25, length: 3.8, planShape: 'wedge', dipAngleDeg: 7, roundness: 0.10, edgeTaper: 0.22
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Deep Visor Undercut Alcove',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 8107 + s,
            posX: 0.2, posY: -0.25, posZ: 0.95, yawDeg: -16,
            width: 4.4, height: 2.55, length: 3.2, analyticBlend: 0.78, roundness: 0.32, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Visor Shadow Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 8119 + s,
            posX: 0.4, posY: 0.0, posZ: 1.2, width: 0.85, height: 0.55, length: 0.76, clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 5.8, scatterLength: 3.6, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-shelf-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.52, seed: 8131, simDriven: false } },
          { id: 'v2-shelf-tafoni', type: 'tafoni_honeycomb', enabled: true, params: { strength: 0.48, cavityScale: 2.15, cavityDepth: 0.58, shelterBias: 0.94, heightMin: 0.14, heightMax: 0.78, tier2Weight: 0.70, ribThickness: 1.15, stainStrength: 0.54, seed: 8143, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical undercut carbonate reef shelf
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Carbonate Reef Backwall',
            combineMode: 'union', stoneTone: 'cobble', seed: 8103 + s,
            posX: 0.0, posY: 0.0, posZ: -1.4, width: 7.8, height: 4.8, length: 3.4,
            cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Cantilevered Reef Canopy Plate',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 8121 + s,
            posX: -0.2, posY: 3.30, posZ: 0.50, yawDeg: -6, width: 7.8, height: 1.45, length: 4.6, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12, edgeTaper: 0.16
          }),
          createRock2Layer('rock_slab', {
            name: 'Basal Reef Bench',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 8149 + s,
            posX: 2.2, posY: 0.6, posZ: 0.9, yawDeg: 14, width: 4.6, height: 1.3, length: 3.4, planShape: 'plate', dipAngleDeg: -4, roundness: 0.14
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Basal Surge Cave Alcove Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 8171 + s,
            posX: -0.4, posY: 0.72, posZ: 1.05, yawDeg: 8, width: 4.5, height: 1.65, length: 2.80,
            analyticBlend: 0.80, expHoriz: 0.92, expVert: 0.78, roundness: 0.36, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Overhang Lip & Reef Spurs',
            brushOp: 'add', brushRadius: 0.65, brushStrength: 0.42,
            dabs: [
              { x: -1.6, y: 3.12, z: 1.45, nx: -0.15, ny: -0.88, nz: 0.45, tx: 0.9, tz: 0.2, r: 0.65, s: 0.38, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x: -0.2, y: 3.05, z: 1.55, nx: 0.0, ny: -0.90, nz: 0.42, tx: 1.0, tz: 0.0, r: 0.62, s: 0.36, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 },
              { x:  1.4, y: 3.85, z: 1.00, nx: 0.1, ny: 0.96, nz: 0.25, tx: 0.95, tz: 0.1, r: 0.90, s: 0.50, h: 0.55, op: 'carve', tone: 'inherit', strokeId: 3 }
            ]
          }),
          createRock2Layer('small_rock', {
            name: 'Alcove Floor Reef Scree',
            combineMode: 'union', stoneTone: 'limestone', seed: 8201 + s,
            posX: -0.6, posY: 0.0, posZ: 1.6, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'angular', roundness: 0.24,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 6.4, scatterLength: 3.6, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.48, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'shelf-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 8221, simDriven: false } },
          { id: 'shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.70, basalNotchDepth: 0.72, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.42, stainStrength: 0.58, seed: 8239, simDriven: false } },
          { id: 'shelf-tafoni', type: 'tafoni_honeycomb', enabled: true, params: { strength: 0.46, cavityScale: 2.15, cavityDepth: 0.58, shelterBias: 0.94, heightMin: 0.14, heightMax: 0.78, tier2Weight: 0.70, ribThickness: 1.15, stainStrength: 0.54, seed: 8257, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Double-level stepped overhang gallery with twin recessed seabed surge bays
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Wide Stepped Gallery Backwall',
            combineMode: 'union', stoneTone: 'cobble', seed: 8301 + s,
            posX: 0.0, posY: 0.0, posZ: -1.6, yawDeg: 4,
            width: 9.8, height: 5.4, length: 3.6, cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Gallery Overhang Roof',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 8319 + s,
            posX: -0.4, posY: 3.9, posZ: 0.4, yawDeg: -6,
            width: 9.6, height: 1.45, length: 4.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Mid-Height Dividing Reef Shelf',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'cobble', seed: 8337 + s,
            posX: 0.4, posY: 1.9, posZ: 0.6, yawDeg: 8,
            width: 5.2, height: 1.05, length: 3.6, planShape: 'plate', dipAngleDeg: -3, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'West Surge Bay Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 8355 + s,
            posX: -2.4, posY: -0.35, posZ: 1.1, yawDeg: 10,
            width: 3.2, height: 2.85, length: 3.4, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'East Surge Bay Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 8373 + s,
            posX: 2.3, posY: -0.35, posZ: 1.0, yawDeg: -12,
            width: 3.1, height: 2.55, length: 3.4, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Twin Bay Floor Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 8391 + s,
            posX: 0.0, posY: 0.0, posZ: 1.8, width: 0.90, height: 0.58, length: 0.82, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 8.6, scatterLength: 4.0, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-shelf-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.52, seed: 8403, simDriven: false } },
          { id: 'v4-shelf-tafoni', type: 'tafoni_honeycomb', enabled: true, params: { strength: 0.46, cavityScale: 2.15, cavityDepth: 0.58, shelterBias: 0.94, heightMin: 0.14, heightMax: 0.78, tier2Weight: 0.70, ribThickness: 1.15, stainStrength: 0.54, seed: 8417, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal crescent reef amphitheater overhang with sweeping 180-deg karst canopy
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Amphitheater Crescent Backwall',
            combineMode: 'union', stoneTone: 'cobble', seed: 8451 + s,
            width: 3.4, height: 5.8, length: 3.6, cliffProfile: 'overhang', overhangLean: 0.26, roundness: 0.12, batterTaper: 0.14,
            generator: createRock2Generator('spline', {
              seed: 8459 + s, splinePreset: 'arc',
              knots: [
                { x: -4.8, y: 0.0, z:  1.6, scale: 0.94 },
                { x: -3.2, y: 0.2, z: -1.6, scale: 1.08 },
                { x:  0.0, y: 0.3, z: -2.6, scale: 1.14 },
                { x:  3.2, y: 0.2, z: -1.6, scale: 1.08 },
                { x:  4.8, y: 0.0, z:  1.6, scale: 0.94 }
              ],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.62, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Sweeping Amphitheater Canopy Plate',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 8477 + s,
            posX: 0.0, posY: 4.35, posZ: -0.35, yawDeg: 4,
            width: 10.6, height: 1.55, length: 6.2, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.14, edgeTaper: 0.18
          }),
          createRock2Layer('cliff_block', {
            name: 'Amphitheater Seabed Grotto Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 8495 + s,
            posX: 0.0, posY: -0.40, posZ: 0.85, yawDeg: 0,
            width: 5.6, height: 3.65, length: 4.8, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Amphitheater Floor Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 8513 + s,
            posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.0, height: 0.65, length: 0.90, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 8.8, scatterLength: 5.2, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-shelf-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.92, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 8527, simDriven: false } },
          { id: 'v5-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.68, basalNotchDepth: 0.62, basalNotchHeight: 0.14, cornerRound: 0.32, solutionPitting: 0.42, stainStrength: 0.56, seed: 8541, simDriven: false } },
          { id: 'v5-shelf-tafoni', type: 'tafoni_honeycomb', enabled: true, params: { strength: 0.46, cavityScale: 2.15, cavityDepth: 0.58, shelterBias: 0.94, heightMin: 0.14, heightMax: 0.78, tier2Weight: 0.70, ribThickness: 1.15, stainStrength: 0.54, seed: 8557, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 07 · Spur-and-Groove Reef Buttress (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'spur-groove-pinnacle-reef',
    code: '07',
    shortName: 'Spurs',
    name: 'Spur-and-Groove Reef Buttress',
    geologyType: 'carbonate',
    badge: 'ARRAY FINS + SPIRES + BOOLEAN',
    recipe: 'Carbonate Reef Ridge · Wave-Surge Spurs · Fluted Sea-Stack Pinnacles & Surge Channels',
    photoRef: 'Submarine Spur-and-Groove Carbonate Reef & Pinnacle',
    resolution: 76,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 38,
    camPitchDeg: 20,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact twin-spur reef wedge anchored by a short fluted reef horn
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('spire_pinnacle', {
            name: 'Short Fluted Reef Horn',
            combineMode: 'union', stoneTone: 'cobble', seed: 9001 + s,
            posX: -1.0, posY: 0.0, posZ: -0.4, width: 2.8, height: 4.4, length: 2.6,
            spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.40, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'Twin Compact Reef Spurs',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 9017 + s,
            width: 5.4, height: 2.4, length: 1.45, linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.42, spineSegments: 3, roundness: 0.16,
            generator: createRock2Generator('array', {
              seed: 9025 + s, arrayMode: 'parallel_fins', countZ: 2, countX: 1, finCorridorWidth: 2.2, heightVariation: 0.24, yawJitterDeg: 8, shapeVariety: 0.7, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Spur Groove Cobbles',
            combineMode: 'union', stoneTone: 'basalt', seed: 9041 + s,
            posX: 0.4, posY: 0.0, posZ: 0.8, width: 0.82, height: 0.52, length: 0.74, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 5, scatterWidth: 5.2, scatterLength: 4.4, minSpacing: 1.0, shapeVariety: 0.8, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 9053, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Radial starburst of 4 carbonate reef spurs radiating out from a tall central pinnacle
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('spire_pinnacle', {
            name: 'Central Reef Sea-Stack Spire',
            combineMode: 'union', stoneTone: 'cobble', seed: 9067 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 3.4, height: 6.0, length: 3.2,
            spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.26, twistDeg: 12, flatCap: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Radial Starburst Reef Spurs',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 9083 + s,
            width: 3.6, height: 2.6, length: 1.4, linearStyle: 'hogback_flatiron', dipTiltDeg: 14, crestSharpness: 0.40, roundness: 0.16,
            generator: createRock2Generator('array', {
              seed: 9091 + s, arrayMode: 'radial', radialCount: 4, ringRadius: 2.2, arcAngleDeg: 320,
              spacingJitter: 0.18, scaleVariation: 0.20, heightVariation: 0.28, yawJitterDeg: 15, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Radial Channel Rubble',
            combineMode: 'union', stoneTone: 'basalt', seed: 9107 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 7, scatterWidth: 6.8, scatterLength: 6.4, minSpacing: 1.1, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 9119, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical central spine + 4 parallel spurs + west horn
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Central Reef Limestone Spine',
            combineMode: 'union', stoneTone: 'cobble', seed: 9104 + s,
            posX: 0.0, posY: 0.0, posZ: -0.6, width: 9.8, height: 4.4, length: 2.0,
            linearStyle: 'strike_rib', dipTiltDeg: 10, crestSharpness: 0.48, spineSegments: 4, crestUndulation: 0.36, wallTaper: 0.32, strikeBow: 0.16, roundness: 0.16
          }),
          createRock2Layer('linear_dike', {
            name: 'Parallel Surge-Groove Reef Spurs',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 9133 + s,
            width: 7.8, height: 3.1, length: 1.55, linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.45, spineSegments: 3, crestUndulation: 0.30, wallTaper: 0.28, roundness: 0.18,
            generator: createRock2Generator('array', {
              seed: 9149 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.65, finLengthVar: 0.32, rowStagger: 0.28,
              heightVariation: 0.26, scaleVariation: 0.16, yawJitterDeg: 6, tiltJitterDeg: 2, shapeVariety: 0.74, uniqueSeeds: 1
            })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Fluted Reef Sea-Stack Horn',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'cobble', seed: 9177 + s,
            posX: -2.4, posY: 0.0, posZ: -0.8, width: 3.5, height: 6.2, length: 3.3,
            spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, twistDeg: 10, flatCap: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Stepped Carbonate Reef Terrace',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 9199 + s,
            posX: 0.6, posY: 1.8, posZ: 0.2, yawDeg: -10, width: 5.2, height: 0.95, length: 3.2, planShape: 'ledge', dipAngleDeg: 8, roundness: 0.12
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Transverse Surge Channel Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 9203 + s,
            posX: 1.2, posY: 2.4, posZ: 0.4, yawDeg: 82, width: 5.8, height: 2.4, length: 1.35, analyticBlend: 0.70, roundness: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Surge-Groove Reef Cobbles',
            combineMode: 'union', stoneTone: 'basalt', seed: 9241 + s,
            posX: 0.0, posY: 0.0, posZ: 1.2, width: 0.85, height: 0.55, length: 0.75, clastStyle: 'subrounded', roundness: 0.30,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 8.6, scatterLength: 6.8, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 9261, simDriven: false } },
          { id: 'spur-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.58, basalNotchDepth: 0.48, basalNotchHeight: 0.12, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.52, seed: 9277, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-horn spur labyrinth — 5 staggered reef fins crossed by two deep oblique surge channels
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: '5 Staggered Reef Spurs',
            combineMode: 'union', stoneTone: 'cobble', seed: 9293 + s,
            width: 9.2, height: 3.6, length: 1.65, linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.40, spineSegments: 4, roundness: 0.16,
            generator: createRock2Generator('array', {
              seed: 9301 + s, arrayMode: 'parallel_fins', countZ: 5, countX: 1, finCorridorWidth: 2.35, finLengthVar: 0.34, rowStagger: 0.35,
              heightVariation: 0.28, scaleVariation: 0.18, yawJitterDeg: 6, shapeVariety: 0.75, uniqueSeeds: 1
            })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'North-West Fluted Pinnacle',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 9317 + s,
            posX: -2.8, posY: 0.0, posZ: -2.2, width: 3.2, height: 6.4, length: 3.0,
            spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.12
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'East Companion Reef Horn',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'cobble', seed: 9333 + s,
            posX: 2.8, posY: 0.0, posZ: 1.4, width: 2.8, height: 5.0, length: 2.7,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'Deep Oblique Surge Channel Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 9349 + s,
            posX: 0.0, posY: -0.25, posZ: 0.0, yawDeg: 78,
            width: 10.6, height: 4.8, length: 1.65, linearStyle: 'knife_arete', strikeBow: 0.20, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Labyrinth Floor Cobbles',
            combineMode: 'union', stoneTone: 'basalt', seed: 9367 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.88, height: 0.58, length: 0.80, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 9.2, scatterLength: 7.4, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.52, seed: 9379, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental barrier-reef spur citadel — elevated carbonate plateau projecting 6 spurs & twin towers
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Elevated Barrier Reef Plateau',
            combineMode: 'union', stoneTone: 'cobble', seed: 9391 + s,
            posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 4,
            width: 10.4, height: 4.6, length: 4.2, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: '5 Projecting Fore-Reef Spurs',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 9409 + s,
            posX: 0.0, posY: 0.0, posZ: 1.0,
            width: 9.8, height: 4.0, length: 1.70, linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.42, spineSegments: 4, roundness: 0.16,
            generator: createRock2Generator('array', {
              seed: 9417 + s, arrayMode: 'parallel_fins', countZ: 5, countX: 1, finCorridorWidth: 2.35, finLengthVar: 0.32, rowStagger: 0.32,
              heightVariation: 0.28, scaleVariation: 0.16, yawJitterDeg: 7, shapeVariety: 0.74, uniqueSeeds: 1
            })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'West Cathedral Reef Horn',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'cobble', seed: 9433 + s,
            posX: -3.2, posY: 0.0, posZ: -1.4, width: 3.6, height: 7.0, length: 3.4,
            spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.12
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'East Sea-Stack Horn',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 9449 + s,
            posX: 3.4, posY: 0.0, posZ: -1.0, width: 3.2, height: 5.8, length: 3.0,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.14
          }),
          createRock2Layer('small_rock', {
            name: 'Fore-Reef Surge Rubble',
            combineMode: 'union', stoneTone: 'basalt', seed: 9467 + s,
            posX: 0.0, posY: 0.0, posZ: 2.4, width: 0.95, height: 0.62, length: 0.85, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.8, scatterLength: 4.8, minSpacing: 1.1, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.2, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.54, seed: 9479, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 08 · Deep-Sea Hydrothermal Chimneys (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'hydrothermal-sulfide-chimneys',
    code: '08',
    shortName: 'Vents',
    name: 'Deep-Sea Hydrothermal Chimneys',
    geologyType: 'volcanic',
    badge: 'SPIRES + FLANGES + BOOLEAN',
    recipe: 'Obsidian Vent Towers · Anchored Mineral Flanges · Hollowed Orifices & Sulfide Mound',
    photoRef: 'Deep-Ocean Black Smoker Sulfide Chimneys & Pillow Mound',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.0,
    embedDepth: 0.42,
    camYawDeg: 30,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact twin-chimney sulfide mound — squat dark base with 2 fused black-smoker cones
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Compact Sulfide Pillow Mound',
            combineMode: 'union', stoneTone: 'obsidian', seed: 9301 + s,
            width: 5.2, height: 1.85, length: 4.6, boulderStyle: 'subrounded', roundness: 0.34, flatBottom: 0.82
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Tall Smoker Cone',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 9317 + s,
            posX: -0.6, posY: 0.0, posZ: -0.2, width: 2.4, height: 5.2, length: 2.2,
            spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.16, taper: 0.46, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.18
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Side Vent Cone',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 9331 + s,
            posX: 1.1, posY: 0.0, posZ: 0.4, width: 1.9, height: 3.6, length: 1.8,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.18, taper: 0.44, buttressRibs: 3, fluteDepth: 0.20, flatCap: 0.20
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Top Vent Orifice Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 9347 + s,
            posX: -0.6, posY: 4.8, posZ: -0.2, width: 0.85, height: 1.6, length: 0.80, analyticBlend: 0.90, expHoriz: 1.0, expVert: 0.4, roundness: 0.25, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.52, strataFreq: 6.5, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 9359, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall slender single pagoda chimney ringed by 3 broad projecting mineral flange discs
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Pagoda Vent Base Mound',
            combineMode: 'union', stoneTone: 'obsidian', seed: 9371 + s,
            width: 4.8, height: 1.8, length: 4.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.82
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Slender Pagoda Smoker Spire',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 9383 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 2.6, height: 7.4, length: 2.5,
            spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.40, buttressRibs: 4, fluteDepth: 0.28, twistDeg: 22, flatCap: 0.18
          }),
          createRock2Layer('rock_slab', {
            name: 'Lower Mineral Flange Disc',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'clay', seed: 9397 + s,
            posX: 0.1, posY: 2.1, posZ: 0.2, yawDeg: 18, width: 4.2, height: 0.55, length: 3.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.20
          }),
          createRock2Layer('rock_slab', {
            name: 'Mid Mineral Flange Disc',
            combineMode: 'smooth_union', blendRadius: 0.22, stoneTone: 'clay', seed: 9409 + s,
            posX: -0.2, posY: 3.9, posZ: -0.1, yawDeg: -26, width: 3.5, height: 0.50, length: 3.2, planShape: 'plate', dipAngleDeg: -3, roundness: 0.20
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Mineral Flange Lip',
            combineMode: 'smooth_union', blendRadius: 0.20, stoneTone: 'clay', seed: 9421 + s,
            posX: 0.15, posY: 5.5, posZ: 0.15, yawDeg: 42, width: 2.5, height: 0.45, length: 2.3, planShape: 'plate', dipAngleDeg: 3, roundness: 0.20
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Pagoda Orifice Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 9433 + s,
            posX: 0.0, posY: 6.9, posZ: 0.0, width: 0.95, height: 2.0, length: 0.92, analyticBlend: 0.90, expHoriz: 1.0, expVert: 0.4, roundness: 0.25, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.56, strataFreq: 6.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 9443, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical primary smoker + 5 radial satellite spires + flange collars
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('spire_pinnacle', {
            name: 'Primary Sulfide Smoker Chimney',
            combineMode: 'union', stoneTone: 'obsidian', seed: 9404 + s,
            posX: -0.35, posY: 0.0, posZ: -0.15, width: 3.2, height: 7.4, length: 3.0,
            spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.28, twistDeg: 12, flatCap: 0.16
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Satellite Sulfide Chimney Cluster',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 9419 + s,
            width: 2.1, height: 5.2, length: 2.0, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.16, taper: 0.42, buttressRibs: 3, fluteDepth: 0.24, flatCap: 0.18,
            generator: createRock2Generator('array', {
              arrayMode: 'radial', radialCount: 5, ringRadius: 1.65, arcAngleDeg: 310, spacingJitter: 0.22,
              scaleVariation: 0.28, heightVariation: 0.34, yawJitterDeg: 120, tiltJitterDeg: 5, shapeVariety: 0.80, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Hydrothermal Mineral Flange Collars',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 9447 + s,
            width: 3.4, height: 0.55, length: 3.2, planShape: 'plate', dipAngleDeg: 3, roundness: 0.16,
            generator: createRock2Generator('array', {
              arrayMode: 'line', startX: -0.4, startY: 1.8, startZ: -0.1, endX: -0.2, endY: 3.6, endZ: -0.2,
              countX: 2, scaleMin: 0.85, scaleMax: 1.15, lateralJitter: 0.12, yawJitterDeg: 180, uniqueSeeds: 1
            })
          }),
          createRock2Layer('big_boulder', {
            name: 'Basalt Pillow Mound Base',
            combineMode: 'smooth_union', blendRadius: 0.48, stoneTone: 'obsidian', seed: 9477 + s,
            width: 6.4, height: 2.2, length: 5.8, boulderStyle: 'subrounded', roundness: 0.32, flatBottom: 0.80
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Chimney Vent Throat Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 9501 + s,
            posX: -0.35, posY: 6.9, posZ: -0.15, width: 1.10, height: 2.2, length: 1.05, analyticBlend: 0.90, expHoriz: 1.0, expVert: 0.4, roundness: 0.25, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.54, strataFreq: 6.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 9521, simDriven: false } },
          { id: 'vent-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.46, crackScale: 1.40, skinDepth: 0.10, apertureScale: 1.50, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.20, grikeRound: 0.15, seed: 9539, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-cluster sulfide complex — two flanged chimney towers bridged by mineral shelves
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Broad Twin-Vent Sulfide Mound',
            combineMode: 'union', stoneTone: 'obsidian', seed: 9551 + s,
            width: 8.6, height: 2.3, length: 5.8, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.82
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'West Flanged Chimney Tower',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'obsidian', seed: 9567 + s,
            posX: -2.2, posY: 0.0, posZ: -0.2, width: 2.9, height: 7.2, length: 2.8,
            spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.18
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'East Flanged Chimney Tower',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 9583 + s,
            posX: 2.3, posY: 0.0, posZ: 0.3, width: 2.7, height: 6.2, length: 2.6,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.15, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.18
          }),
          createRock2Layer('rock_slab', {
            name: 'Sulfide Mineral Bridge Shelf',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 9599 + s,
            posX: 0.1, posY: 3.1, posZ: 0.1, yawDeg: -8,
            width: 6.4, height: 0.65, length: 3.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Secondary Center Chimney Buds',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 9613 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 1.8, height: 4.5, length: 1.8,
            spireStyle: 'cathedral_organ', facetSides: 7, roundness: 0.16, taper: 0.45, flatCap: 0.18,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -1.0, startY: 0.0, startZ: 0.8, endX: 1.0, endY: 0.0, endZ: -0.6, countX: 3, heightVariation: 0.30, yawJitterDeg: 90, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.56, strataFreq: 6.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 9629, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Towering hydrothermal cathedral massif — terraced sulfide apron carrying 8 staggered chimneys
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Terraced Sulfide Apron Plinth',
            combineMode: 'union', stoneTone: 'obsidian', seed: 9643 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 10,
            width: 9.2, height: 2.8, length: 7.4, cliffProfile: 'stepped', ledgeStep: 0.38, roundness: 0.22, batterTaper: 0.24, flatBottom: 0.90
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Central Cathedral Smoker Spire',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'obsidian', seed: 9661 + s,
            posX: 0.0, posY: 0.0, posZ: -0.3, width: 3.4, height: 8.2, length: 3.2,
            spireStyle: 'cathedral_organ', facetSides: 9, roundness: 0.14, taper: 0.42, buttressRibs: 5, fluteDepth: 0.28, twistDeg: 14, flatCap: 0.16
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Inner Ring of 5 Smoker Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 9679 + s,
            width: 2.2, height: 6.2, length: 2.1, spireStyle: 'cathedral_organ', facetSides: 7, roundness: 0.16, taper: 0.44, buttressRibs: 3, fluteDepth: 0.24, flatCap: 0.18,
            generator: createRock2Generator('array', {
              arrayMode: 'radial', radialCount: 5, ringRadius: 2.4, arcAngleDeg: 340, spacingJitter: 0.20,
              scaleVariation: 0.26, heightVariation: 0.32, yawJitterDeg: 140, tiltJitterDeg: 5, shapeVariety: 0.80, uniqueSeeds: 1
            })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Outer Flanking Satellite Spires',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 9697 + s,
            width: 1.85, height: 4.4, length: 1.80, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.16, taper: 0.46, flatCap: 0.18,
            generator: createRock2Generator('array', {
              arrayMode: 'line', startX: -3.4, startY: 0.0, startZ: 1.2, endX: 3.4, endY: 0.0, endZ: -1.0, countX: 3, heightVariation: 0.30, yawJitterDeg: 120, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Broad Hydrothermal Shelf Collars',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 9715 + s,
            posX: 0.0, posY: 2.9, posZ: 0.2, yawDeg: -12,
            width: 6.8, height: 0.65, length: 5.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.56, strataFreq: 6.4, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 9731, simDriven: false } }
        ];
        return doc;
      }
    ])
  }
];
