import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator,
  buildVariantDoc
} from './catalogHelpers.js';

export const FORMATIONS_09_16 = [
  // =========================================================================
  // 09 · Steep Draped Pillow-Lava Cascade (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'noaa-steep-pillow-cascade',
    code: '09',
    shortName: 'Cascade',
    name: 'Steep Draped Pillow-Lava Cascade',
    geologyType: 'volcanic',
    badge: '5 SPLINES + RIDGE + CRACKS',
    recipe: 'Steep Ridge Core · Draped Cascading Lava-Tube Splines · Inter-Tube Silt Valleys & Rope Strata',
    photoRef: 'NOAA Steep Draped Pillow-Tube Escarpment',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.45,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact basalt hump draped by 2 thick curved pillow lobes
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Volcanic Hump Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10001 + s,
            posX: 0.0, posY: 0.0, posZ: -1.0, width: 4.8, height: 3.8, length: 3.2,
            cliffProfile: 'rampart', roundness: 0.24, batterTaper: 0.42, flatBottom: 0.92
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Steep Pillow Tongue',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 10019 + s,
            width: 1.55, height: 1.45, length: 1.65, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10027 + s, splineMode: 'wall',
              knots: [{ x: -0.7, y: 3.2, z: -1.0, scale: 0.88 }, { x: -1.2, y: 1.6, z: 0.4, scale: 1.06 }, { x: -1.5, y: 0.3, z: 1.9, scale: 1.15 }],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Steep Pillow Tongue',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 10041 + s,
            width: 1.60, height: 1.50, length: 1.65, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10049 + s, splineMode: 'wall',
              knots: [{ x: 0.8, y: 3.0, z: -0.9, scale: 0.88 }, { x: 1.3, y: 1.5, z: 0.5, scale: 1.08 }, { x: 1.4, y: 0.3, z: 2.0, scale: 1.16 }],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-cascade-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.52, strataFreq: 7.0, cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.04, strataTiltDeg: 22, patinaStrength: 0.48, seed: 10061, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall narrow vertical volcanic spine draped by 3 steep braided lava curtains
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Tall Steep Basalt Wall Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10073 + s,
            posX: 0.0, posY: 0.0, posZ: -1.4, width: 5.4, height: 6.4, length: 2.6,
            linearStyle: 'strike_rib', crestSharpness: 0.25, wallTaper: 0.32, roundness: 0.22
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Central Braided Vertical Lava Curtain',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 10089 + s,
            width: 1.50, height: 1.45, length: 1.55, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10097 + s, splineMode: 'wall',
              knots: [{ x: 0.0, y: 5.8, z: -1.4, scale: 0.86 }, { x: -0.4, y: 3.4, z: -0.1, scale: 1.05 }, { x: 0.3, y: 1.4, z: 1.0, scale: 1.12 }, { x: 0.1, y: 0.2, z: 2.2, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Vertical Curtain',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'obsidian', seed: 10111 + s,
            width: 1.40, height: 1.40, length: 1.45, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10117 + s, splineMode: 'wall',
              knots: [{ x: -1.5, y: 5.2, z: -1.2, scale: 0.86 }, { x: -1.8, y: 2.8, z: 0.1, scale: 1.06 }, { x: -2.0, y: 0.4, z: 1.6, scale: 1.14 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Vertical Curtain',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'obsidian', seed: 10131 + s,
            width: 1.40, height: 1.40, length: 1.45, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10139 + s, splineMode: 'wall',
              knots: [{ x: 1.6, y: 5.0, z: -1.2, scale: 0.86 }, { x: 1.9, y: 2.6, z: 0.2, scale: 1.06 }, { x: 2.1, y: 0.4, z: 1.7, scale: 1.14 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-cascade-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.54, strataFreq: 7.0, cragRoughness: 0.56, microGrain: 0.46, edgeSoften: 0.04, strataTiltDeg: 22, patinaStrength: 0.48, seed: 10153, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical steep draped pillow-lava cascade
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Volcanic Escarpment Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10103 + s,
            posX: 0.0, posY: 0.0, posZ: -1.6, width: 7.4, height: 6.2, length: 4.2,
            cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.44, flatBottom: 0.92
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Central Steep Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 10121 + s,
            width: 1.65, height: 1.55, length: 1.75, analyticBlend: 0.86, expHoriz: 0.95, expVert: 0.92, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10129 + s, splineMode: 'wall',
              knots: [{ x: -0.2, y: 5.6, z: -1.8, scale: 0.86 }, { x: 0.1, y: 3.6, z: -0.2, scale: 1.04 }, { x: 0.3, y: 1.8, z: 1.4, scale: 1.12 }, { x: 0.4, y: 0.3, z: 3.0, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.36, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Draped Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 10147 + s,
            width: 1.50, height: 1.45, length: 1.60, analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10159 + s, splineMode: 'wall',
              knots: [{ x: -1.1, y: 5.0, z: -1.4, scale: 0.88 }, { x: -2.2, y: 2.9, z: 0.2, scale: 1.05 }, { x: -3.2, y: 0.5, z: 2.2, scale: 1.14 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Bifurcating Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 10181 + s,
            width: 1.55, height: 1.45, length: 1.65, analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10193 + s, splineMode: 'wall',
              knots: [{ x: 1.0, y: 5.2, z: -1.4, scale: 0.88 }, { x: 2.3, y: 3.0, z: 0.1, scale: 1.06 }, { x: 3.1, y: 0.5, z: 2.0, scale: 1.15 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Cascade Basal Pillow Lobes',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10217 + s,
            posX: 0.0, posY: 0.0, posZ: 1.4, width: 1.25, height: 0.82, length: 1.10, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 8, outerRadius: 4.4, fanSpreadDeg: 220, pileHeight: 0.32, scaleMin: 0.55, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'cascade-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.52, strataFreq: 7.0, cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.04, strataTiltDeg: 22, patinaStrength: 0.48, seed: 10241, simDriven: false } },
          { id: 'cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.48, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25, grikeRound: 0.16, seed: 10259, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Broad horseshoe rampart draped by 4 fanned lava cascades & central drained chute
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Horseshoe Basalt Escarpment',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10271 + s,
            width: 3.4, height: 5.8, length: 3.4, cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.36,
            generator: createRock2Generator('spline', {
              seed: 10279 + s, splinePreset: 'arc',
              knots: [{ x: -4.4, y: 0.0, z: 0.6, scale: 0.90 }, { x: -2.4, y: 0.2, z: -1.6, scale: 1.06 }, { x: 0.0, y: 0.3, z: -2.2, scale: 1.12 }, { x: 2.4, y: 0.2, z: -1.6, scale: 1.06 }, { x: 4.4, y: 0.0, z: 0.6, scale: 0.90 }],
              count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.50, intraBlend: 0.60, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Inner West Lava Cascade',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 10297 + s,
            width: 1.65, height: 1.55, length: 1.70, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10303 + s, splineMode: 'wall',
              knots: [{ x: -1.4, y: 5.0, z: -1.8, scale: 0.88 }, { x: -1.8, y: 2.8, z: 0.0, scale: 1.08 }, { x: -2.0, y: 0.4, z: 2.2, scale: 1.18 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Inner East Lava Cascade',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 10319 + s,
            width: 1.65, height: 1.55, length: 1.70, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10327 + s, splineMode: 'wall',
              knots: [{ x: 1.4, y: 5.0, z: -1.8, scale: 0.88 }, { x: 1.8, y: 2.8, z: 0.0, scale: 1.08 }, { x: 2.0, y: 0.4, z: 2.2, scale: 1.18 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Outer Wing Cascade West',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 10343 + s,
            width: 1.55, height: 1.45, length: 1.60, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10351 + s, splineMode: 'wall',
              knots: [{ x: -3.2, y: 4.2, z: -0.8, scale: 0.86 }, { x: -3.8, y: 2.2, z: 0.6, scale: 1.06 }, { x: -4.2, y: 0.4, z: 2.0, scale: 1.14 }],
              count: 5, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('cliff_block', {
            name: 'Central Drained Chute Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 10367 + s,
            posX: 0.0, posY: -0.30, posZ: 0.6, yawDeg: 0, width: 1.95, height: 2.95, length: 3.6, cliffProfile: 'rampart', roundness: 0.20, batterTaper: 0.28, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-cascade-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.56, strataFreq: 6.8, cragRoughness: 0.56, microGrain: 0.46, edgeSoften: 0.04, strataTiltDeg: 20, patinaStrength: 0.50, seed: 10379, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal 2-bench stepped volcanic escarpment with 5 sweeping sinuous pillow rivers
      (s0) => {
        const s = s0 % 83;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Upper Volcanic Bench Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10391 + s,
            posX: 0.0, posY: 0.0, posZ: -2.4, width: 9.8, height: 6.8, length: 3.8,
            cliffProfile: 'stepped', ledgeStep: 0.42, roundness: 0.20, batterTaper: 0.36, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'Mid Volcanic Bench Step',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 10409 + s,
            posX: 0.2, posY: 0.0, posZ: -0.6, width: 9.2, height: 3.6, length: 3.4,
            cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.38, flatBottom: 0.94
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'River 1 Far West Pillow Flow',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 10427 + s,
            width: 1.65, height: 1.55, length: 1.70, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10433 + s, splineMode: 'wall',
              knots: [{ x: -3.2, y: 6.0, z: -2.0, scale: 0.86 }, { x: -3.6, y: 3.2, z: 0.0, scale: 1.06 }, { x: -4.0, y: 0.4, z: 2.4, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'River 2 Center Sinuous Flow',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 10447 + s,
            width: 1.75, height: 1.60, length: 1.80, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10453 + s, splineMode: 'wall',
              knots: [{ x: -0.4, y: 6.2, z: -2.2, scale: 0.88 }, { x: 0.5, y: 3.6, z: -0.2, scale: 1.08 }, { x: -0.2, y: 0.4, z: 2.8, scale: 1.22 }],
              count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.40, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'River 3 Far East Pillow Flow',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 10469 + s,
            width: 1.65, height: 1.55, length: 1.70, analyticBlend: 0.86, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 10477 + s, splineMode: 'wall',
              knots: [{ x: 3.0, y: 5.8, z: -2.0, scale: 0.86 }, { x: 3.5, y: 3.0, z: 0.1, scale: 1.06 }, { x: 3.9, y: 0.4, z: 2.5, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Apron Basal Pillow Lobes',
            combineMode: 'union', stoneTone: 'obsidian', seed: 10493 + s,
            posX: 0.0, posY: 0.0, posZ: 2.0, width: 1.25, height: 0.82, length: 1.15, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 10, outerRadius: 5.2, fanSpreadDeg: 220, pileHeight: 0.34, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-cascade-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.58, strataFreq: 6.8, cragRoughness: 0.58, microGrain: 0.46, edgeSoften: 0.04, strataTiltDeg: 20, patinaStrength: 0.50, seed: 10509, simDriven: false } },
          { id: 'v5-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.48, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25, grikeRound: 0.16, seed: 10523, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 10 · Flooded Cenote Speleothem Vault (5 distinct designs XS -> XL)
  // =========================================================================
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
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact single-pillar limestone grotto hood with 3 floor stalagmites
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Small Karst Grotto Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10301 + s,
            posX: 0.0, posY: 0.0, posZ: -1.4, width: 5.8, height: 4.2, length: 2.8,
            cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.16, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Grotto Hood Canopy',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 10319 + s,
            posX: 0.0, posY: 3.1, posZ: 0.3, yawDeg: 4, width: 5.8, height: 1.25, length: 3.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Single Grotto Hollow Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 10337 + s,
            posX: 0.0, posY: 0.95, posZ: 0.6, width: 4.0, height: 2.25, length: 2.8, analyticBlend: 0.78, roundness: 0.36, flatBottom: 0.0
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Central Speleothem Column',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 10355 + s,
            posX: 0.2, posY: -0.2, posZ: 0.9, width: 1.35, height: 4.0, length: 1.30,
            spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.20, taper: 0.12, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.30
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Floor Stalagmites',
            combineMode: 'union', stoneTone: 'cobble', seed: 10373 + s,
            posX: 0.0, posY: -0.15, posZ: 1.6, width: 0.95, height: 1.35, length: 0.90,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.38, flatCap: 0.18,
            generator: createRock2Generator('scatter', { count: 3, scatterWidth: 3.8, scatterLength: 1.8, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.7, scaleMax: 1.15, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-cenote-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.76, strataFreq: 5.6, cragRoughness: 0.74, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 10387, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Narrow tall karst cathedral cleft — 2 high curving walls bridged at top with hanging curtains
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Tall Cenote Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10399 + s,
            posX: -2.4, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 3.4, height: 6.2, length: 4.4,
            cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'East Tall Cenote Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10411 + s,
            posX: 2.5, posY: 0.0, posZ: -0.2, yawDeg: -14, width: 3.4, height: 5.8, length: 4.4,
            cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'High Bridging Karst Roof',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 10427 + s,
            posX: 0.0, posY: 4.6, posZ: -0.2, yawDeg: 4, width: 7.4, height: 1.45, length: 4.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'High Cathedral Vault Slot',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 10441 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 88, width: 6.4, height: 4.85, length: 2.65, linearStyle: 'knife_arete', crestSharpness: 0.40, wallTaper: 0.26, roundness: 0.14
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Cathedral Hanging Stalactites',
            brushOp: 'add', brushRadius: 0.55, brushStrength: 0.48,
            dabs: [
              { x: -0.6, y: 4.05, z: 0.8, nx: 0.0, ny: -0.96, nz: 0.25, tx: 1.0, tz: 0.0, r: 0.62, s: 0.46, h: 0.40, op: 'add', tone: 'inherit', strokeId: 1 },
              { x:  0.7, y: 4.10, z: -0.4, nx: 0.0, ny: -0.96, nz: -0.25, tx: 1.0, tz: 0.0, r: 0.58, s: 0.44, h: 0.40, op: 'add', tone: 'inherit', strokeId: 2 }
            ]
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-cenote-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.80, strataFreq: 5.6, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 10457, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical flooded cenote speleothem vault
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Cenote Limestone Backwall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10403 + s,
            posX: 0.0, posY: 0.0, posZ: -2.2, width: 9.2, height: 6.0, length: 3.4,
            cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Cenote Cavern Roof Canopy',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 10421 + s,
            posX: 0.0, posY: 4.15, posZ: 0.35, yawDeg: 4, width: 9.2, height: 1.55, length: 5.6, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'Upper Karst Crown Outcrop',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'cobble', seed: 10433 + s,
            posX: -1.4, posY: 4.65, posZ: -0.6, yawDeg: -14, width: 5.6, height: 1.85, length: 3.6, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.35, flatBottom: 0.20
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Cenote Grotto Chamber Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.18,
            stoneTone: 'cobble', seed: 10447 + s,
            posX: 0.1, posY: 1.55, posZ: 0.65, width: 6.4, height: 2.95, length: 3.9, analyticBlend: 0.78, expHoriz: 0.92, expVert: 0.85, roundness: 0.38, flatBottom: 0.0
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Fused Speleothem Cavern Columns',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 10477 + s,
            width: 1.55, height: 5.3, length: 1.50, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.20,
            taper: 0.10, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.32,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -2.9, startY: -0.2, startZ: 1.2, endX: 2.9, endY: -0.2, endZ: 1.0, countX: 3, scaleMin: 0.88, scaleMax: 1.18, lateralJitter: 0.45, heightVariation: 0.12, yawJitterDeg: 180, uniqueSeeds: 1 })
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Hanging Stalactite Curtains',
            brushOp: 'add', brushRadius: 0.55, brushStrength: 0.46,
            dabs: [
              { x: -1.3, y: 3.65, z: 1.45, nx: 0.0, ny: -0.96, nz: 0.25, tx: 1.0, tz: 0.0, r: 0.65, s: 0.46, h: 0.40, op: 'add', tone: 'inherit', strokeId: 1 },
              { x:  1.4, y: 3.65, z: 1.55, nx: 0.0, ny: -0.96, nz: 0.25, tx: 1.0, tz: 0.0, r: 0.62, s: 0.44, h: 0.40, op: 'add', tone: 'inherit', strokeId: 2 },
              { x:  0.0, y: 3.70, z: 1.85, nx: 0.0, ny: -0.95, nz: 0.30, tx: 1.0, tz: 0.0, r: 0.58, s: 0.42, h: 0.40, op: 'add', tone: 'inherit', strokeId: 3 }
            ]
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Submerged Floor Stalagmites',
            combineMode: 'union', stoneTone: 'cobble', seed: 10501 + s,
            posX: 0.2, posY: -0.15, posZ: 2.3, width: 1.05, height: 1.55, length: 1.00,
            spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.36, buttressRibs: 3, fluteDepth: 0.16, flatCap: 0.18,
            generator: createRock2Generator('scatter', { count: 5, scatterWidth: 5.2, scatterLength: 2.2, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'cenote-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.78, strataFreq: 5.6, cragRoughness: 0.74, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 10521, simDriven: false } },
          { id: 'cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.48, basalNotchDepth: 0.14, basalNotchHeight: 0.10, cornerRound: 0.26, solutionPitting: 0.38, stainStrength: 0.52, seed: 10539, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Wide two-bay hypostyle karst gallery supported by 4 staggered speleothem pillars
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Wide Hypostyle Backwall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10551 + s,
            posX: 0.0, posY: 0.0, posZ: -2.2, width: 10.6, height: 5.6, length: 3.4,
            cliffProfile: 'overhang', overhangLean: 0.20, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Long Hypostyle Roof Canopy',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 10567 + s,
            posX: 0.0, posY: 4.1, posZ: 0.4, yawDeg: -3, width: 10.8, height: 1.50, length: 5.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.14
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Hypostyle Bay Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 10583 + s,
            posX: -2.4, posY: 1.4, posZ: 0.65, width: 4.2, height: 2.95, length: 4.0, analyticBlend: 0.78, roundness: 0.36, flatBottom: 0.0
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Hypostyle Bay Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 10599 + s,
            posX: 2.4, posY: 1.4, posZ: 0.65, width: 4.2, height: 2.95, length: 4.0, analyticBlend: 0.78, roundness: 0.36, flatBottom: 0.0
          }),
          createRock2Layer('spire_pinnacle', {
            name: '4 Staggered Hypostyle Pillars',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 10615 + s,
            width: 1.50, height: 5.0, length: 1.45, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.20, taper: 0.12, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.32,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.6, startY: -0.2, startZ: 1.2, endX: 3.6, endY: -0.2, endZ: 1.0, countX: 4, scaleMin: 0.85, scaleMax: 1.15, lateralJitter: 0.45, yawJitterDeg: 180, uniqueSeeds: 1 })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Gallery Floor Stalagmites',
            combineMode: 'union', stoneTone: 'cobble', seed: 10631 + s,
            posX: 0.0, posY: -0.15, posZ: 2.4, width: 1.0, height: 1.45, length: 0.95, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.38, flatCap: 0.18,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 7.4, scatterLength: 2.4, minSpacing: 1.1, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-cenote-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.80, strataFreq: 5.5, cragRoughness: 0.74, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 10647, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental cenote dome — horseshoe karst wall + thick overhanging dome + 6 clustered columns
      (s0) => {
        const s = s0 % 79;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Horseshoe Cenote Amphitheater Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 10661 + s,
            width: 3.4, height: 6.4, length: 3.4, cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 10669 + s, splinePreset: 'arc',
              knots: [{ x: -4.8, y: 0.0, z: 1.2, scale: 0.92 }, { x: -3.2, y: 0.2, z: -1.8, scale: 1.06 }, { x: 0.0, y: 0.3, z: -2.8, scale: 1.14 }, { x: 3.2, y: 0.2, z: -1.8, scale: 1.06 }, { x: 4.8, y: 0.0, z: 1.2, scale: 0.92 }],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.62, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Monumental Dome Canopy',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 10687 + s,
            posX: 0.0, posY: 4.6, posZ: -0.3, yawDeg: 4, width: 10.6, height: 1.75, length: 6.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Monumental Cenote Dome Hollow',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.18,
            stoneTone: 'cobble', seed: 10703 + s,
            posX: 0.0, posY: 1.7, posZ: 0.65, width: 7.4, height: 3.45, length: 4.6, analyticBlend: 0.78, roundness: 0.38, flatBottom: 0.0
          }),
          createRock2Layer('spire_pinnacle', {
            name: '6 Clustered Cathedral Columns',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 10721 + s,
            width: 1.55, height: 5.8, length: 1.50, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.20, taper: 0.12, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.32,
            generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 5, ringRadius: 2.5, arcAngleDeg: 200, spacingJitter: 0.22, scaleVariation: 0.20, heightVariation: 0.12, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Dome Floor Stalagmite Forest',
            combineMode: 'union', stoneTone: 'cobble', seed: 10739 + s,
            posX: 0.0, posY: -0.15, posZ: 1.8, width: 1.05, height: 1.65, length: 1.00, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.36, flatCap: 0.18,
            generator: createRock2Generator('scatter', { count: 7, scatterWidth: 6.8, scatterLength: 3.2, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-cenote-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.80, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 10753, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 11 · Brecciated Pillow-Nodule Ridge (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'brecciated-pillow-ridge',
    code: '11',
    shortName: 'Nodules',
    name: 'Brecciated Pillow-Nodule Ridge',
    geologyType: 'volcanic',
    badge: 'RIDGE + SPLATTER + FAULT',
    recipe: 'Sheet-Lava Ridge · Protruding Pillow-Basalt Nodules · Cooling Joint Shear & Rubble',
    photoRef: 'NOAA Brecciated Pillow-Nodule Seafloor Flow',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.8,
    embedDepth: 0.36,
    camYawDeg: 34,
    camPitchDeg: 24,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact radial pillow-nodule cluster — 5 fused volcanic domes around a central vent hump
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-boulder-pile');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Central Vent Pillow Dome',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11001 + s,
            width: 3.2, height: 2.2, length: 3.0, boulderStyle: 'subrounded', facetCount: 10, roundness: 0.38, flatBottom: 0.72
          }),
          createRock2Layer('big_boulder', {
            name: '5 Radial Fused Nodules',
            combineMode: 'smooth_union', blendRadius: 0.16, stoneTone: 'basalt', seed: 11017 + s,
            width: 1.85, height: 1.45, length: 1.75, boulderStyle: 'subrounded', facetCount: 9, roundness: 0.36, flatBottom: 0.65,
            generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 5, ringRadius: 1.85, arcAngleDeg: 330, spacingJitter: 0.22, scaleVariation: 0.22, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('small_rock', {
            name: 'Outer Breccia Clasts',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11033 + s,
            width: 0.85, height: 0.58, length: 0.78, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 5.2, scatterLength: 4.8, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-nodule-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.30, strataFreq: 5.0, cragRoughness: 0.72, microGrain: 0.56, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.54, seed: 11047, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall sharp spine-back breccia ridge studded with jagged quenched nodules
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-boulder-pile');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Sharp Volcanic Breccia Spine',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11059 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 28,
            width: 8.2, height: 3.4, length: 2.8, linearStyle: 'knife_arete', crestSharpness: 0.38, spineSegments: 4, strikeBow: 0.24, roundness: 0.22
          }),
          createRock2Layer('big_boulder', {
            name: 'Crest-Studded Quenched Nodules',
            combineMode: 'smooth_union', blendRadius: 0.14, stoneTone: 'basalt', seed: 11073 + s,
            posX: 0.0, posY: 0.4, posZ: 0.0, width: 1.75, height: 1.45, length: 1.65, boulderStyle: 'angular', facetCount: 9, roundness: 0.28, flatBottom: 0.45,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.0, startY: 0.6, startZ: -1.2, endX: 3.0, endY: 0.6, endZ: 1.2, countX: 6, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, lateralJitter: 0.6, yawJitterDeg: 180, uniqueSeeds: 1 })
          }),
          createRock2Layer('small_rock', {
            name: 'Spine Flank Scree',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11091 + s,
            width: 0.92, height: 0.64, length: 0.86, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 8, outerRadius: 4.4, fanSpreadDeg: 320, pileHeight: 0.28, scaleMin: 0.5, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-nodule-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.32, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.58, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.54, seed: 11101, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical brecciated pillow-nodule ridge
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-boulder-pile');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Broad Volcanic Sheet-Flow Mound',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11104 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 18, width: 9.6, height: 1.55, length: 4.8,
            linearStyle: 'strike_rib', dipTiltDeg: 6, crestSharpness: 0.18, spineSegments: 4, crestUndulation: 0.38, wallTaper: 0.25, strikeBow: 0.20, roundness: 0.36
          }),
          createRock2Layer('big_boulder', {
            name: 'Extruded Pillow-Basalt Nodules',
            combineMode: 'smooth_union', blendRadius: 0.10, stoneTone: 'basalt', seed: 11131 + s,
            posX: 0.0, posY: 0.72, posZ: 0.0, width: 1.95, height: 1.65, length: 1.80, boulderStyle: 'subrounded', facetCount: 10, roundness: 0.34, flatBottom: 0.45,
            generator: createRock2Generator('scatter', { count: 14, scatterWidth: 8.2, scatterLength: 4.6, minSpacing: 0.95, shapeVariety: 0.90, scaleMin: 0.62, scaleMax: 1.38, uniqueSeeds: 1 })
          }),
          createRock2Layer('small_rock', {
            name: 'Quenched Breccia Clast Apron',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11167 + s,
            width: 0.98, height: 0.72, length: 0.92, clastStyle: 'angular', facetCount: 8, roundness: 0.22,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 12, outerRadius: 5.4, fanSpreadDeg: 340, pileHeight: 0.32, scaleMin: 0.55, scaleMax: 1.32, uniqueSeeds: 1 })
          }),
          createRock2Layer('split_fault', {
            name: 'Sheet-Flow Cooling Joint',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.4, originY: 0.8, originZ: 0.0, strikeYawDeg: 78, dipPitchDeg: 68,
            macroWavinessAmp: 0.14, microJaggednessAmp: 0.02, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.14, dipSlip: 0.08, seed: 11197 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'nodule-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.32, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.58, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.54, seed: 11213, simDriven: false } },
          { id: 'nodule-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.48, crackScale: 1.45, skinDepth: 0.10, apertureScale: 1.50, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.20, grikeRound: 0.15, seed: 11229, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Bifurcated Y-shaped volcanic ridge packed with coarse extruded pillow domes
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-boulder-pile');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'West Y-Branch Lava Ridge',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11241 + s,
            posX: -1.6, posY: 0.0, posZ: 0.4, yawDeg: -26, width: 8.6, height: 2.1, length: 3.6,
            linearStyle: 'strike_rib', crestSharpness: 0.22, spineSegments: 4, strikeBow: 0.18, roundness: 0.34
          }),
          createRock2Layer('linear_dike', {
            name: 'East Y-Branch Lava Ridge',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 11257 + s,
            posX: 1.8, posY: 0.0, posZ: -0.4, yawDeg: 28, width: 8.4, height: 1.9, length: 3.4,
            linearStyle: 'strike_rib', crestSharpness: 0.22, spineSegments: 4, strikeBow: -0.18, roundness: 0.34
          }),
          createRock2Layer('big_boulder', {
            name: 'Y-Branch Extruded Pillow Domes',
            combineMode: 'smooth_union', blendRadius: 0.14, stoneTone: 'basalt', seed: 11273 + s,
            posX: 0.0, posY: 0.8, posZ: 0.0, width: 2.05, height: 1.75, length: 1.90, boulderStyle: 'subrounded', facetCount: 10, roundness: 0.34, flatBottom: 0.45,
            generator: createRock2Generator('scatter', { count: 16, scatterWidth: 9.0, scatterLength: 6.4, minSpacing: 1.0, shapeVariety: 0.90, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
          }),
          createRock2Layer('small_rock', {
            name: 'Y-Trough Breccia Clasts',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11291 + s,
            width: 0.98, height: 0.70, length: 0.90, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 12, outerRadius: 5.4, fanSpreadDeg: 340, pileHeight: 0.30, scaleMin: 0.55, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-nodule-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.32, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.58, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.54, seed: 11309, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Broad two-tier breccia plateau topped by 20+ large pillow-basalt domes & conjugate cracks
      (s0) => {
        const s = s0 % 71;
        const doc = createDefaultRock2Document('stack-boulder-pile');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Lower Sheet-Flow Lava Plateau',
            combineMode: 'union', stoneTone: 'obsidian', seed: 11321 + s,
            posX: 0.0, posY: 0.2, posZ: 0.2, yawDeg: 8, width: 10.6, height: 1.45, length: 7.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.26
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Central Pillow Bench',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 11339 + s,
            posX: -0.4, posY: 1.35, posZ: -0.4, yawDeg: -10, width: 7.4, height: 1.35, length: 4.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.28
          }),
          createRock2Layer('big_boulder', {
            name: 'Plateau Pillow-Basalt Mega-Nodules',
            combineMode: 'smooth_union', blendRadius: 0.14, stoneTone: 'basalt', seed: 11357 + s,
            posX: 0.0, posY: 1.25, posZ: 0.0, width: 2.15, height: 1.85, length: 2.00, boulderStyle: 'subrounded', facetCount: 10, roundness: 0.36, flatBottom: 0.45,
            generator: createRock2Generator('scatter', { count: 18, scatterWidth: 9.2, scatterLength: 6.2, minSpacing: 1.0, shapeVariety: 0.90, scaleMin: 0.65, scaleMax: 1.42, uniqueSeeds: 1 })
          }),
          createRock2Layer('split_fault', {
            name: 'Plateau Conjugate Cooling Joints',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 1.4, originZ: 0.0, strikeYawDeg: 42, dipPitchDeg: 74, conjugateAngleDeg: 62,
            planeCount: 2, spacing: 2.8, macroWavinessAmp: 0.12, microJaggednessAmp: 0.02, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.07, strikeSlip: 0.14, dipSlip: 0.10, seed: 11377 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-nodule-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.34, strataFreq: 5.0, cragRoughness: 0.76, microGrain: 0.58, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.56, seed: 11393, simDriven: false } },
          { id: 'v5-nodule-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.48, crackScale: 1.45, skinDepth: 0.10, apertureScale: 1.50, warpAmount: 0.55, splinterStrength: 0.22, directionalBias: 0.20, grikeRound: 0.15, seed: 11407, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 12 · Reef Drop-Off Wall & Sea Cave (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'reef-dropoff-sea-cave',
    code: '12',
    shortName: 'Sea Cave',
    name: 'Reef Drop-Off Wall & Sea Cave',
    geologyType: 'carbonate',
    badge: 'CLIFF + PORTAL + SCULPT',
    recipe: 'Stepped Reef Drop-Off · Sea-Cave Portal · Projecting Ledges & Basal Talus',
    photoRef: 'Deep Reef Drop-Off Cliff & Underwater Sea-Cave Portal',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.44,
    camYawDeg: 22,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Squat limestone sea-cave block pierced by a low diagonal seabed surge mouth
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Reef Sea-Cave Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 12001 + s,
            posX: 0.0, posY: 0.0, posZ: -0.4, width: 6.2, height: 3.8, length: 3.8,
            cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'Low Diagonal Sea-Cave Mouth',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 12017 + s,
            posX: 0.1, posY: -0.35, posZ: 0.9, yawDeg: -16, width: 2.55, height: 2.45, length: 3.6, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Cave Mouth Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 12031 + s,
            posX: 0.0, posY: 0.0, posZ: 1.5, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 5, scatterWidth: 5.0, scatterLength: 2.8, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-seacave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 12043, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall narrow vertical drop-off tower sliced open by a soaring gothic cleft cave
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Tall Narrow Drop-Off Tower',
            combineMode: 'union', stoneTone: 'cobble', seed: 12055 + s,
            posX: 0.0, posY: 0.0, posZ: -0.6, width: 6.4, height: 6.8, length: 4.2,
            cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Tower Crown Overhang',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 12071 + s,
            posX: 0.2, posY: 5.2, posZ: 0.4, yawDeg: -8, width: 5.6, height: 1.25, length: 3.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Soaring Gothic Sea-Cave Cleft',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 12089 + s,
            posX: 0.0, posY: -0.40, posZ: 0.75, yawDeg: 84, width: 5.2, height: 4.95, length: 2.35, linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.28, roundness: 0.10
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-seacave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 12101, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical reef drop-off wall & sea cave
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Reef Drop-Off Escarpment',
            combineMode: 'union', stoneTone: 'cobble', seed: 12103 + s,
            posX: 0.0, posY: 0.0, posZ: -0.8, width: 9.2, height: 6.4, length: 4.6,
            cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Drop-Off Reef Terrace',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 12127 + s,
            posX: -0.6, posY: 4.4, posZ: 0.6, yawDeg: 6, width: 7.4, height: 1.25, length: 3.6, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Mid-Wall Reef Cornice',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'cobble', seed: 12149 + s,
            posX: 2.2, posY: 2.6, posZ: 1.0, yawDeg: -10, width: 4.6, height: 0.95, length: 2.8, planShape: 'plate', dipAngleDeg: -4, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Sea-Cave Gothic Fissure Throat',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 12171 + s,
            posX: -0.25, posY: -0.40, posZ: 0.90, yawDeg: 78, width: 5.8, height: 4.45, length: 3.15, linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.28, strikeBow: 0.22, roundness: 0.10
          }),
          createRock2Layer('cliff_block', {
            name: 'Asymmetric Cave Brow & Floor Alcove',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 12199 + s,
            posX: 0.40, posY: -0.45, posZ: 1.05, yawDeg: -14, width: 3.35, height: 3.45, length: 4.85, cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.10, batterTaper: 0.22, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Sea-Cave Entrance Jagged Ribs',
            brushOp: 'add', brushRadius: 0.55, brushStrength: 0.48,
            dabs: [
              { x: -0.95, y: 3.35, z: 1.35, nx: 0.2, ny: -0.92, nz: 0.32, tx: 0.9, tz: 0.2, r: 0.60, s: 0.44, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x:  0.85, y: 2.95, z: 1.20, nx: -0.2, ny: -0.90, nz: 0.38, tx: 0.9, tz: -0.2, r: 0.58, s: 0.42, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
            ]
          }),
          createRock2Layer('small_rock', {
            name: 'Cave-Mouth Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 12227 + s,
            posX: 0.0, posY: 0.0, posZ: 1.8, width: 0.95, height: 0.62, length: 0.88, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 7.4, scatterLength: 3.6, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'seacave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 12251, simDriven: false } },
          { id: 'seacave-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.62, basalNotchDepth: 0.48, basalNotchHeight: 0.12, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54, seed: 12269, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Wide twin-mouth sea-cave escarpment — large primary cavern + smaller flanking surge cave
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Wide Twin-Cave Escarpment',
            combineMode: 'union', stoneTone: 'cobble', seed: 12281 + s,
            posX: 0.0, posY: 0.0, posZ: -0.9, width: 10.4, height: 6.2, length: 4.8,
            cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Escarpment Crown Cornice',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 12299 + s,
            posX: 0.4, posY: 4.6, posZ: 0.6, yawDeg: -5, width: 8.8, height: 1.35, length: 3.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Primary West Sea-Cave Vault',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 12317 + s,
            posX: -1.8, posY: -0.40, posZ: 0.9, yawDeg: 76, width: 5.8, height: 4.35, length: 3.15, linearStyle: 'knife_arete', crestSharpness: 0.46, wallTaper: 0.28, roundness: 0.10
          }),
          createRock2Layer('cliff_block', {
            name: 'Secondary East Surge Grotto',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 12335 + s,
            posX: 2.6, posY: -0.40, posZ: 1.0, yawDeg: -14, width: 2.6, height: 2.95, length: 4.2, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Twin-Mouth Fallen Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 12353 + s,
            posX: 0.0, posY: 0.0, posZ: 1.9, width: 0.95, height: 0.62, length: 0.88, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 8.8, scatterLength: 3.8, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-seacave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 12367, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental abyssal reef drop-off wall with colossal vaulted sea cavern & projecting terraces
      (s0) => {
        const s = s0 % 67;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Abyssal Drop-Off Cliff Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 12383 + s,
            posX: 0.0, posY: 0.0, posZ: -1.2, width: 10.8, height: 7.2, length: 5.2,
            cliffProfile: 'stepped', ledgeStep: 0.38, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'High Overhanging Reef Deck',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 12401 + s,
            posX: -0.4, posY: 5.4, posZ: 0.6, yawDeg: 4, width: 10.2, height: 1.45, length: 4.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'East Side Drop-Off Wing Terrace',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 12419 + s,
            posX: 3.6, posY: 3.0, posZ: 1.1, yawDeg: -14, width: 4.6, height: 1.15, length: 3.4, planShape: 'plate', dipAngleDeg: -5, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Colossal Abyssal Sea Cavern',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 12437 + s,
            posX: -0.4, posY: -0.45, posZ: 0.95, yawDeg: 82, width: 6.8, height: 5.25, length: 4.15, linearStyle: 'knife_arete', crestSharpness: 0.44, wallTaper: 0.28, strikeBow: 0.22, roundness: 0.10
          }),
          createRock2Layer('small_rock', {
            name: 'Abyssal Cavern Threshold Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 12455 + s,
            posX: 0.0, posY: 0.0, posZ: 2.1, width: 1.05, height: 0.68, length: 0.95, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.4, scatterLength: 4.2, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-seacave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.2, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.56, seed: 12471, simDriven: false } },
          { id: 'v5-seacave-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.62, basalNotchDepth: 0.48, basalNotchHeight: 0.12, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54, seed: 12487, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 13 · Fractured Basalt Caprock Wall (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'fractured-basalt-caprock-wall',
    code: '13',
    shortName: 'Caprock',
    name: 'Fractured Basalt Caprock Wall',
    geologyType: 'volcanic',
    badge: 'COLUMNS + CAPROCK + FAULT',
    recipe: 'Ribbed Basalt Wall · Shattered Caprock Crown · Angular Column-Drum Talus Apron',
    photoRef: 'Coastal Basalt Column Wall & Shattered Caprock Scree',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 4-column basalt pedestal capped by one thick fractured caprock block
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: '4-Column Basalt Pedestal',
            combineMode: 'union', stoneTone: 'obsidian', seed: 13001 + s,
            width: 1.15, height: 3.2, length: 1.15, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.03, capTilt: 0.06, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13009 + s, arrayMode: 'colonnade_wall', startX: -1.6, startY: 0.0, startZ: -0.4, endX: 1.6, endY: 0.0, endZ: -0.4, countX: 4, colonnadeRanks: 2, cellSpacing: 0.94, heightVariation: 0.12, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Compact Fractured Caprock Block',
            combineMode: 'smooth_union', blendRadius: 0.22, stoneTone: 'basalt', seed: 13023 + s,
            posX: 0.0, posY: 2.3, posZ: -0.4, yawDeg: 10, width: 4.8, height: 1.95, length: 3.0, cliffProfile: 'rampart', facetCount: 10, roundness: 0.08, batterTaper: 0.18, flatBottom: 0.15
          }),
          createRock2Layer('split_fault', {
            name: 'Single Caprock Shear Plane',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.2, originY: 2.5, originZ: -0.4, strikeYawDeg: 22, dipPitchDeg: 70,
            macroWavinessAmp: 0.09, microJaggednessAmp: 0.016, crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.06, strikeSlip: 0.12, dipSlip: 0.12, seed: 13039 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.40, strataFreq: 5.5, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.54, seed: 13051, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall stepped hexagonal pillar tower crowned by an overhanging shattered visor
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Tall Hexagonal Pillar Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 13063 + s,
            posX: -0.4, posY: 0.0, posZ: -0.5, width: 1.15, height: 5.4, length: 1.15, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.03, capTilt: 0.06, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13071 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 0.96, terraceSteps: 4, terraceDrop: 0.35, heightVariation: 0.14, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Overhanging Shattered Visor Cap',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 13085 + s,
            posX: 0.2, posY: 4.1, posZ: 0.0, yawDeg: -14, width: 5.8, height: 2.15, length: 3.6, cliffProfile: 'overhang', overhangLean: 0.22, facetCount: 10, roundness: 0.08, batterTaper: 0.16, flatBottom: 0.15
          }),
          createRock2Layer('split_fault', {
            name: 'Visor Conjugate Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 4.3, originZ: -0.2, strikeYawDeg: 16, dipPitchDeg: 68, conjugateAngleDeg: 58,
            planeCount: 1, spacing: 2.1, macroWavinessAmp: 0.09, microJaggednessAmp: 0.016, crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.07, strikeSlip: 0.14, dipSlip: 0.12, seed: 13097 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.42, strataFreq: 5.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 13109, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical fractured basalt caprock wall
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Tight Vertical Basalt Ribs',
            combineMode: 'union', stoneTone: 'obsidian', seed: 13103 + s,
            width: 1.05, height: 4.8, length: 1.05, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13119 + s, arrayMode: 'colonnade_wall', startX: -5.2, startY: 0.0, startZ: -1.0, endX: 5.2, endY: 0.0, endZ: -0.6, countX: 11, colonnadeRanks: 2, cellSpacing: 0.92, terraceSteps: 4, terraceDrop: 0.35, radialLeanDeg: 2.5, heightVariation: 0.16, scaleVariation: 0.08, yawJitterDeg: 14, tiltJitterDeg: 2.0, shapeVariety: 0.45, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Fractured Basalt Caprock Crown',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 13147 + s,
            posX: 0.0, posY: 3.45, posZ: -0.9, yawDeg: 4, width: 10.2, height: 2.65, length: 3.2, cliffProfile: 'rampart', facetCount: 12, roundness: 0.08, batterTaper: 0.20, flatBottom: 0.15
          }),
          createRock2Layer('split_fault', {
            name: 'Caprock Conjugate Shear Set',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 3.8, originZ: -0.8, strikeYawDeg: 18, dipPitchDeg: 68, conjugateAngleDeg: 58,
            planeCount: 2, spacing: 2.2, spacingJitter: 0.20, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.07, strikeSlip: 0.14, dipSlip: 0.14, seed: 13177 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Basal Column-Drum Talus Apron',
            combineMode: 'union', stoneTone: 'cobble', seed: 13209 + s,
            posX: 0.0, posY: 0.0, posZ: 1.0, width: 0.95, height: 0.65, length: 0.92, clastStyle: 'angular', facetCount: 6, roundness: 0.10,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 12, outerRadius: 4.8, fanSpreadDeg: 165, pileHeight: 0.42, scaleMin: 0.55, scaleMax: 1.40, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.42, strataFreq: 5.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 13241, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Split two-tier caprock escarpment broken by a central diagonal fault graben
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'West Ribbed Basalt Wall',
            combineMode: 'union', stoneTone: 'obsidian', seed: 13259 + s,
            width: 1.05, height: 4.8, length: 1.05, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13267 + s, arrayMode: 'colonnade_wall', startX: -5.4, startY: 0.0, startZ: -1.0, endX: -1.0, endY: 0.0, endZ: -0.6, countX: 5, colonnadeRanks: 2, cellSpacing: 0.92, heightVariation: 0.16, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('basalt_column', {
            name: 'East Ribbed Basalt Wall',
            combineMode: 'union', stoneTone: 'basalt', seed: 13283 + s,
            width: 1.05, height: 4.0, length: 1.05, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13291 + s, arrayMode: 'colonnade_wall', startX: 1.0, startY: 0.0, startZ: -0.8, endX: 5.4, endY: 0.0, endZ: -0.4, countX: 5, colonnadeRanks: 2, cellSpacing: 0.92, heightVariation: 0.18, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'West High Caprock Crown',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 13307 + s,
            posX: -3.2, posY: 3.4, posZ: -0.8, yawDeg: 8, width: 5.2, height: 2.5, length: 3.2, cliffProfile: 'rampart', facetCount: 10, roundness: 0.08, batterTaper: 0.20, flatBottom: 0.15
          }),
          createRock2Layer('cliff_block', {
            name: 'East Down-Dropped Caprock Crown',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'cobble', seed: 13323 + s,
            posX: 3.2, posY: 2.6, posZ: -0.6, yawDeg: -8, width: 5.0, height: 2.2, length: 3.2, cliffProfile: 'stepped', facetCount: 10, roundness: 0.08, batterTaper: 0.22, flatBottom: 0.15
          }),
          createRock2Layer('small_rock', {
            name: 'Graben & Basal Column Drums',
            combineMode: 'union', stoneTone: 'cobble', seed: 13339 + s,
            posX: 0.0, posY: 0.0, posZ: 0.9, width: 0.95, height: 0.65, length: 0.92, clastStyle: 'angular', facetCount: 6, roundness: 0.10,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 14, outerRadius: 5.2, fanSpreadDeg: 180, pileHeight: 0.42, scaleMin: 0.55, scaleMax: 1.40, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.42, strataFreq: 5.5, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 13353, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal double-decked basalt caprock bastion carrying a broad shattered volcanic plateau
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Lower Wide Basalt Colonnade',
            combineMode: 'union', stoneTone: 'obsidian', seed: 13367 + s,
            width: 1.15, height: 3.4, length: 1.15, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13375 + s, arrayMode: 'colonnade_wall', startX: -5.4, startY: 0.0, startZ: 0.6, endX: 5.4, endY: 0.0, endZ: 1.0, countX: 10, colonnadeRanks: 2, cellSpacing: 0.96, heightVariation: 0.16, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('basalt_column', {
            name: 'Upper Recessed Basalt Colonnade',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 13391 + s,
            width: 1.10, height: 5.6, length: 1.10, basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.03, capTilt: 0.08, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 13399 + s, arrayMode: 'colonnade_wall', startX: -4.8, startY: 0.0, startZ: -1.4, endX: 4.8, endY: 0.0, endZ: -1.2, countX: 9, colonnadeRanks: 2, cellSpacing: 0.94, heightVariation: 0.14, yawJitterDeg: 14, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Colossal Shattered Caprock Plateau',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'basalt', seed: 13417 + s,
            posX: 0.0, posY: 4.2, posZ: -1.2, yawDeg: 4, width: 10.6, height: 2.85, length: 3.8, cliffProfile: 'rampart', facetCount: 14, roundness: 0.08, batterTaper: 0.18, flatBottom: 0.15
          }),
          createRock2Layer('split_fault', {
            name: 'Plateau Conjugate Faults',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 4.4, originZ: -1.0, strikeYawDeg: 18, dipPitchDeg: 70, conjugateAngleDeg: 58,
            planeCount: 2, spacing: 2.4, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.07, strikeSlip: 0.14, dipSlip: 0.14, seed: 13433 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Fore-Bench Column Talus',
            combineMode: 'union', stoneTone: 'cobble', seed: 13451 + s,
            posX: 0.0, posY: 0.0, posZ: 2.2, width: 0.98, height: 0.68, length: 0.94, clastStyle: 'angular', facetCount: 6, roundness: 0.10,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 14, outerRadius: 5.4, fanSpreadDeg: 170, pileHeight: 0.42, scaleMin: 0.55, scaleMax: 1.42, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.44, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 13467, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 14 · Twin-Portal Limestone Reef Bridge (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'twin-portal-reef-bridge',
    code: '14',
    shortName: 'Bridge',
    name: 'Twin-Portal Limestone Reef Bridge',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + DUAL PORTALS + SLAB',
    recipe: 'Curved Reef Limestone Span · Asymmetric Swim-Through Portals · Stepped Crown & Dissolution',
    photoRef: 'Dual-Arch Underwater Limestone Reef Bridge',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.2,
    embedDepth: 0.44,
    camYawDeg: 20,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact low thick-legged double-notch bridge block
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Twin-Notch Reef Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 14001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 4, width: 7.4, height: 3.1, length: 3.2, cliffProfile: 'stepped', ledgeStep: 0.30, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'West Small Surge Window',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14017 + s,
            posX: -1.5, posY: -0.35, posZ: 0.0, yawDeg: 12, width: 1.75, height: 2.15, length: 4.8, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'East Small Surge Window',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14031 + s,
            posX: 1.6, posY: -0.35, posZ: 0.0, yawDeg: -10, width: 1.65, height: 1.95, length: 4.8, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.52, seed: 14043, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): High narrow stepped viaduct — tall center pier supporting two narrow slanted spans
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Tall Central Viaduct Pier',
            combineMode: 'union', stoneTone: 'cobble', seed: 14055 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 6, width: 2.4, height: 5.4, length: 3.0, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'West Viaduct Pier',
            combineMode: 'union', stoneTone: 'cobble', seed: 14069 + s,
            posX: -3.6, posY: 0.0, posZ: 0.4, yawDeg: 14, width: 2.2, height: 4.2, length: 2.8, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'East Viaduct Pier',
            combineMode: 'union', stoneTone: 'cobble', seed: 14083 + s,
            posX: 3.6, posY: 0.0, posZ: 0.2, yawDeg: -14, width: 2.2, height: 4.0, length: 2.8, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Stepped Viaduct Top Span',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 14097 + s,
            posX: 0.0, posY: 4.0, posZ: 0.1, yawDeg: -4, width: 9.2, height: 1.25, length: 3.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.52, seed: 14109, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical twin-portal limestone reef bridge
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Reef Bridge Limestone Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 14103 + s,
            width: 3.2, height: 4.2, length: 3.4, cliffProfile: 'stepped', ledgeStep: 0.32, roundness: 0.12, batterTaper: 0.18,
            generator: createRock2Generator('spline', {
              seed: 14119 + s, splinePreset: 'arc',
              knots: [{ x: -4.8, y: 0.0, z: 1.0, scale: 1.05 }, { x: -1.6, y: 0.3, z: -0.4, scale: 1.08 }, { x: 1.6, y: 0.2, z: -0.5, scale: 1.04 }, { x: 4.8, y: 0.0, z: 0.9, scale: 1.02 }],
              count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Carbonate Bridge Deck',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 14149 + s,
            posX: 0.0, posY: 3.25, posZ: -0.2, yawDeg: 4, width: 9.8, height: 1.15, length: 3.6, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'West Bridge Pier Buttress',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 14161 + s,
            posX: -4.45, posY: 0.0, posZ: 0.65, yawDeg: 8, width: 2.8, height: 3.3, length: 3.1, cliffProfile: 'stepped', ledgeStep: 0.32, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'West Reef Swim-Through Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14177 + s,
            posX: -1.95, posY: -0.35, posZ: 0.0, yawDeg: 10, width: 2.40, height: 3.05, length: 5.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.30, flatBottom: 0.0
          }),
          createRock2Layer('linear_dike', {
            name: 'East Surge Arch Portal',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14201 + s,
            posX: 2.15, posY: -0.35, posZ: -0.1, yawDeg: 82, width: 5.4, height: 2.95, length: 2.15, linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.25, strikeBow: 0.18, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Bridge Pier Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 14233 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.90, height: 0.58, length: 0.82, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 7, scatterWidth: 8.6, scatterLength: 4.2, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.52, seed: 14251, simDriven: false } },
          { id: 'bridge-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.58, basalNotchDepth: 0.34, basalNotchHeight: 0.10, cornerRound: 0.30, solutionPitting: 0.38, stainStrength: 0.52, seed: 14269, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Wide 3-portal S-curved carbonate reef causeway
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'S-Curved 3-Portal Causeway Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 14281 + s,
            width: 3.1, height: 4.3, length: 3.3, cliffProfile: 'stepped', ledgeStep: 0.32, roundness: 0.12, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 14289 + s, splinePreset: 'scurve',
              knots: [{ x: -5.2, y: 0.0, z: 1.0, scale: 1.04 }, { x: -1.8, y: 0.2, z: -0.7, scale: 1.08 }, { x: 1.8, y: 0.2, z: 0.7, scale: 1.08 }, { x: 5.2, y: 0.0, z: -0.9, scale: 1.04 }],
              count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Causeway Top Limestone Deck',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 14307 + s,
            posX: 0.0, posY: 3.4, posZ: 0.0, yawDeg: -4, width: 11.2, height: 1.15, length: 3.6, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'West Causeway Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14323 + s,
            posX: -3.1, posY: -0.35, posZ: 0.2, yawDeg: 14, width: 1.95, height: 2.95, length: 5.4, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('linear_dike', {
            name: 'Center Causeway Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14339 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 86, width: 5.6, height: 3.15, length: 2.05, linearStyle: 'knife_arete', crestSharpness: 0.44, wallTaper: 0.26, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'East Causeway Portal',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 14355 + s,
            posX: 3.1, posY: -0.35, posZ: -0.2, yawDeg: -14, width: 1.95, height: 2.85, length: 5.4, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.52, seed: 14369, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental two-level reef aqueduct bridge with soaring primary vault & overhanging cornice
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Monumental Aqueduct Reef Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 14383 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 4, width: 11.4, height: 6.4, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Aqueduct Overhanging Reef Cornice',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 14401 + s,
            posX: 0.0, posY: 4.9, posZ: 0.4, yawDeg: -4, width: 11.2, height: 1.45, length: 4.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Soaring Primary Aqueduct Vault',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.15,
            stoneTone: 'cobble', seed: 14419 + s,
            posX: -1.6, posY: -0.40, posZ: 0.0, yawDeg: 84, width: 6.8, height: 4.75, length: 3.45, linearStyle: 'knife_arete', crestSharpness: 0.42, wallTaper: 0.28, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'East Flanking Aqueduct Portal',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.15,
            stoneTone: 'cobble', seed: 14437 + s,
            posX: 2.9, posY: -0.35, posZ: 0.0, yawDeg: -10, width: 2.55, height: 3.65, length: 6.4, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.28, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Aqueduct Pier Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 14455 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 1.0, height: 0.65, length: 0.92, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 9.6, scatterLength: 4.6, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.2, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 14471, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 15 · Submarine Sheet-Flow Terraces (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'submarine-sheet-flow-terraces',
    code: '15',
    shortName: 'Terraces',
    name: 'Submarine Sheet-Flow Terraces',
    geologyType: 'volcanic',
    badge: 'STEPPED SLABS + FAULT + TALUS',
    recipe: 'Cascading Sheet-Lava Shelves · Graben Fracture Notch · Quenched Volcanic Slab Rubble',
    photoRef: 'NOAA Stepped Basalt Sheet-Flow Terraces & Fault Scarp',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 32,
    camPitchDeg: 22,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 2-step overlapping basalt pancake stack with 1 clean shear crack
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Lower Basalt Pancake Plate',
            combineMode: 'union', stoneTone: 'obsidian', seed: 15001 + s,
            posX: 0.2, posY: 0.25, posZ: 0.4, yawDeg: -10, width: 6.2, height: 1.25, length: 4.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Offset Pancake Plate',
            combineMode: 'smooth_union', blendRadius: 0.22, stoneTone: 'basalt', seed: 15017 + s,
            posX: -0.5, posY: 1.25, posZ: -0.5, yawDeg: 14, width: 4.4, height: 1.15, length: 3.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Clean Pancake Cooling Crack',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.0, originY: 1.0, originZ: 0.0, strikeYawDeg: 28, dipPitchDeg: 74,
            macroWavinessAmp: 0.09, microJaggednessAmp: 0.016, crackGapWidth: 0.13, lipChamfer: 0.045, normalHeave: 0.06, strikeSlip: 0.14, dipSlip: 0.12, seed: 15031 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-terrace-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.66, strataFreq: 6.2, cragRoughness: 0.68, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 15043, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Narrow steep 4-step basalt staircase sloping cleanly down to seabed
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Top Staircase Flow Step',
            combineMode: 'union', stoneTone: 'obsidian', seed: 15055 + s,
            posX: -1.4, posY: 3.1, posZ: -2.0, yawDeg: -8, width: 4.6, height: 1.25, length: 3.2, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper-Mid Stair Step',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 15069 + s,
            posX: -0.6, posY: 2.1, posZ: -0.8, yawDeg: 6, width: 5.2, height: 1.35, length: 3.6, planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Lower-Mid Stair Step',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 15083 + s,
            posX: 0.3, posY: 1.1, posZ: 0.6, yawDeg: -6, width: 5.8, height: 1.35, length: 3.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Bottom Toe Flow Step',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 15097 + s,
            posX: 1.0, posY: 0.2, posZ: 2.0, yawDeg: 8, width: 6.4, height: 1.25, length: 3.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-terrace-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.68, strataFreq: 6.2, cragRoughness: 0.70, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 15113, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical submarine sheet-flow terraces
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Upper Sheet-Flow Terrace',
            combineMode: 'union', stoneTone: 'obsidian', seed: 15103 + s,
            posX: -1.4, posY: 2.6, posZ: -1.6, yawDeg: -12, width: 6.4, height: 1.45, length: 4.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Mid Sheet-Flow Shelf',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 15121 + s,
            posX: 0.2, posY: 1.55, posZ: -0.2, yawDeg: 6, width: 8.2, height: 1.45, length: 5.2, planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Basal Sheet-Flow Apron',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 15149 + s,
            posX: 0.8, posY: 0.35, posZ: 1.2, yawDeg: -8, width: 9.2, height: 1.35, length: 5.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('cliff_block', {
            name: 'Rear Volcanic Scarp',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 15171 + s,
            posX: -1.4, posY: 0.0, posZ: -1.8, yawDeg: -10, width: 6.0, height: 4.4, length: 3.4, cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.24, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'East Offset Lava Wing',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 15189 + s,
            posX: 3.1, posY: 0.95, posZ: -0.7, yawDeg: 22, width: 4.2, height: 1.45, length: 3.6, planShape: 'ledge', dipAngleDeg: 6, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Diagonal Graben Shear Fracture',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.2, originY: 1.8, originZ: 0.0, strikeYawDeg: 32, dipPitchDeg: 74, conjugateAngleDeg: 60,
            planeCount: 2, spacing: 2.3, spacingJitter: 0.20, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.18, dipSlip: 0.18, seed: 15203 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Quenched Lava Slab Rubble',
            combineMode: 'union', stoneTone: 'cobble', seed: 15233 + s,
            posX: 0.5, posY: 0.0, posZ: 1.4, width: 1.05, height: 0.45, length: 0.95, clastStyle: 'angular', facetCount: 7, roundness: 0.12,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 8.2, scatterLength: 5.6, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'terrace-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.68, strataFreq: 6.2, cragRoughness: 0.70, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 15251, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Broad crescent-shaped lava-delta terraces split by a central axial graben trough
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('rock_slab', {
            name: 'Broad Basal Delta Sheet',
            combineMode: 'union', stoneTone: 'obsidian', seed: 15263 + s,
            posX: 0.0, posY: 0.25, posZ: 0.8, yawDeg: 4, width: 10.6, height: 1.35, length: 6.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
          }),
          createRock2Layer('rock_slab', {
            name: 'West Mid Flow Lobe',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 15279 + s,
            posX: -2.4, posY: 1.4, posZ: -0.6, yawDeg: -16, width: 5.6, height: 1.45, length: 4.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'East Mid Flow Lobe',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 15295 + s,
            posX: 2.5, posY: 1.4, posZ: -0.5, yawDeg: 16, width: 5.4, height: 1.45, length: 4.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Delta Crown',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'obsidian', seed: 15311 + s,
            posX: 0.0, posY: 2.6, posZ: -1.8, yawDeg: 4, width: 7.4, height: 1.45, length: 3.8, planShape: 'ledge', dipAngleDeg: 6, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Axial Graben Trough Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 15327 + s,
            posX: 0.0, posY: 1.8, posZ: 0.4, yawDeg: 88, width: 9.2, height: 3.4, length: 1.45, linearStyle: 'knife_arete', roundness: 0.10
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-terrace-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.68, strataFreq: 6.2, cragRoughness: 0.70, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 15341, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal 5-bench volcanic plateau cascading from a high fractured rear cliff
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'High Fractured Rear Escarpment',
            combineMode: 'union', stoneTone: 'obsidian', seed: 15355 + s,
            posX: 0.0, posY: 0.0, posZ: -2.4, yawDeg: 4, width: 10.2, height: 5.6, length: 3.6, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Bench 1 Upper Shelf',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 15371 + s,
            posX: -1.0, posY: 3.8, posZ: -1.4, yawDeg: -10, width: 8.2, height: 1.35, length: 4.0, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Bench 2 Mid-Upper Shelf',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'obsidian', seed: 15387 + s,
            posX: 0.6, posY: 2.5, posZ: -0.2, yawDeg: 8, width: 9.4, height: 1.40, length: 4.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Bench 3 Mid-Lower Shelf',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 15403 + s,
            posX: -0.4, posY: 1.3, posZ: 1.0, yawDeg: -6, width: 10.2, height: 1.35, length: 5.4, planShape: 'plate', dipAngleDeg: 4, roundness: 0.10
          }),
          createRock2Layer('rock_slab', {
            name: 'Bench 4 Basal Sheet Apron',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 15419 + s,
            posX: 0.4, posY: 0.25, posZ: 2.2, yawDeg: 5, width: 10.8, height: 1.25, length: 5.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
          }),
          createRock2Layer('split_fault', {
            name: 'Plateau Conjugate Faults',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.4, originZ: 0.0, strikeYawDeg: 28, dipPitchDeg: 74, conjugateAngleDeg: 60,
            planeCount: 2, spacing: 2.6, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.18, dipSlip: 0.18, seed: 15437 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Plateau Toe Slab Rubble',
            combineMode: 'union', stoneTone: 'cobble', seed: 15453 + s,
            posX: 0.0, posY: 0.0, posZ: 2.4, width: 1.05, height: 0.48, length: 0.95, clastStyle: 'angular', roundness: 0.12,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.6, scatterLength: 4.8, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-terrace-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.70, strataFreq: 6.0, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.56, seed: 15467, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 16 · Submerged Karst Labyrinth Pillars (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'karst-labyrinth-pillars',
    code: '16',
    shortName: 'Karst',
    name: 'Submerged Karst Labyrinth Pillars',
    geologyType: 'carbonate',
    badge: 'RADIAL SPIRES + LINTEL + FLUTES',
    recipe: 'Clustered Karst Reef Towers · Bridging Limestone Lintel · Surge Channels & Vertical Flutes',
    photoRef: 'Submerged Karst Reef Towers & Eroded Limestone Pinnacles',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 3-pillar karst cluster fused at the base with narrow central surge cleft
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-karst-towers');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Compact Reef Plinth',
            combineMode: 'union', stoneTone: 'cobble', seed: 16001 + s,
            width: 5.2, height: 1.45, length: 4.6, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
          }),
          createRock2Layer('spire_pinnacle', {
            name: '3 Fused Karst Towers',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 16017 + s,
            width: 2.35, height: 4.6, length: 2.25, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16, taper: 0.34, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14,
            generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 3, ringRadius: 1.65, arcAngleDeg: 280, spacingJitter: 0.20, scaleVariation: 0.20, heightVariation: 0.26, yawJitterDeg: 120, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-karst-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.82, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 16031, simDriven: false } },
          { id: 'v1-karst-flutes', type: 'karren_flutes', enabled: true, params: { strength: 0.56, fluteScale: 1.85, fluteDepth: 0.60, sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92, seed: 16043, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Twin tall fluted karst needle towers linked high up by a jagged limestone bridge lintel
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-karst-towers');
        doc.layers = [
          createRock2Layer('spire_pinnacle', {
            name: 'West Tall Karst Needle',
            combineMode: 'union', stoneTone: 'cobble', seed: 16055 + s,
            posX: -2.0, posY: 0.0, posZ: -0.2, width: 2.6, height: 6.8, length: 2.5, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.15, taper: 0.34, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.14
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'East Tall Karst Needle',
            combineMode: 'union', stoneTone: 'limestone', seed: 16069 + s,
            posX: 2.0, posY: 0.0, posZ: 0.3, width: 2.5, height: 6.0, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.15, taper: 0.34, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14
          }),
          createRock2Layer('rock_slab', {
            name: 'High Bridging Karst Lintel',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 16083 + s,
            posX: 0.0, posY: 3.9, posZ: 0.0, yawDeg: -8, width: 5.6, height: 1.15, length: 2.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.14
          }),
          createRock2Layer('big_boulder', {
            name: 'Twin Needle Base Plinth',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'cobble', seed: 16097 + s,
            width: 6.4, height: 1.5, length: 4.4, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
          }),
          createRock2Layer('cliff_block', {
            name: 'Under-Lintel Surge Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 16111 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 4, width: 2.05, height: 3.65, length: 5.2, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.24, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-karst-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.84, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 16123, simDriven: false } },
          { id: 'v2-karst-flutes', type: 'karren_flutes', enabled: true, params: { strength: 0.56, fluteScale: 1.85, fluteDepth: 0.62, sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92, seed: 16135, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical submerged karst labyrinth pillars
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-karst-towers');
        doc.layers = [
          createRock2Layer('spire_pinnacle', {
            name: 'Eroded Karst Reef Towers',
            combineMode: 'union', stoneTone: 'cobble', seed: 16103 + s,
            width: 2.55, height: 6.2, length: 2.45, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16,
            taper: 0.32, buttressRibs: 4, fluteDepth: 0.24, twistDeg: 8, flatCap: 0.14,
            generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 5, ringRadius: 2.55, arcAngleDeg: 300, spacingJitter: 0.25, scaleVariation: 0.24, heightVariation: 0.30, yawJitterDeg: 140, tiltJitterDeg: 4, shapeVariety: 0.80, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'Bridging Karst Limestone Lintel',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 16139 + s,
            posX: -0.4, posY: 3.15, posZ: 0.2, yawDeg: -16, width: 5.4, height: 1.15, length: 2.6, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.14
          }),
          createRock2Layer('big_boulder', {
            name: 'Submerged Karst Reef Base',
            combineMode: 'smooth_union', blendRadius: 0.44, stoneTone: 'cobble', seed: 16171 + s,
            width: 7.4, height: 1.85, length: 6.6, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Karst Surge Channel Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 16201 + s,
            posX: -0.4, posY: 1.05, posZ: 0.4, yawDeg: -16, width: 2.15, height: 2.35, length: 7.4, analyticBlend: 0.72, expHoriz: 0.90, expVert: 0.96, roundness: 0.32, flatBottom: 0.0
          })
        ];
        doc.weatheringStack = [
          { id: 'karst-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.84, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 16231, simDriven: false } },
          { id: 'karst-flutes', type: 'karren_flutes', enabled: true, params: { strength: 0.56, fluteScale: 1.85, fluteDepth: 0.62, sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92, seed: 16249, simDriven: false } },
          { id: 'karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.58, basalNotchDepth: 0.54, basalNotchHeight: 0.12, cornerRound: 0.28, solutionPitting: 0.38, stainStrength: 0.52, seed: 16267, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Grid-like karst labyrinth — 6 staggered fluted towers around intersecting cross corridors
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-karst-towers');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Wide Labyrinth Karst Base',
            combineMode: 'union', stoneTone: 'cobble', seed: 16281 + s,
            width: 8.8, height: 1.75, length: 7.4, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'North Row Karst Towers',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'cobble', seed: 16297 + s,
            width: 2.5, height: 6.4, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16, taper: 0.32, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.2, startY: 0.0, startZ: -1.6, endX: 3.2, endY: 0.0, endZ: -1.4, countX: 3, heightVariation: 0.26, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'South Row Karst Towers',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16313 + s,
            width: 2.4, height: 5.4, length: 2.3, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.16, taper: 0.34, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -2.8, startY: 0.0, startZ: 1.7, endX: 3.0, endY: 0.0, endZ: 1.5, countX: 3, heightVariation: 0.30, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('linear_dike', {
            name: 'Cross-Corridor Surge Cutter E-W',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 16329 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 4, width: 9.8, height: 3.2, length: 1.75, linearStyle: 'knife_arete', roundness: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'Cross-Corridor Surge Cutter N-S',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 16345 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 88, width: 8.6, height: 3.0, length: 1.65, linearStyle: 'knife_arete', roundness: 0.14
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-karst-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.84, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.54, seed: 16361, simDriven: false } },
          { id: 'v4-karst-flutes', type: 'karren_flutes', enabled: true, params: { strength: 0.56, fluteScale: 1.85, fluteDepth: 0.62, sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92, seed: 16373, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental drowned karst tower city — 8 towering fluted pinnacles & two spanning sky-bridges
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-karst-towers');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Monumental Karst City Pedestal',
            combineMode: 'union', stoneTone: 'cobble', seed: 16387 + s,
            width: 9.8, height: 2.0, length: 8.2, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.86
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Central Towering Karst Citadel',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'cobble', seed: 16403 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 3.1, height: 7.4, length: 2.9, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.15, taper: 0.32, buttressRibs: 5, fluteDepth: 0.26, flatCap: 0.14
          }),
          createRock2Layer('spire_pinnacle', {
            name: '6 Surrounding Karst Towers',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16419 + s,
            width: 2.5, height: 6.0, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16, taper: 0.34, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14,
            generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 6, ringRadius: 3.2, arcAngleDeg: 340, spacingJitter: 0.22, scaleVariation: 0.24, heightVariation: 0.30, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'West Karst Sky-Bridge',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 16435 + s,
            posX: -1.8, posY: 3.5, posZ: 0.4, yawDeg: -18, width: 5.0, height: 1.15, length: 2.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.14
          }),
          createRock2Layer('rock_slab', {
            name: 'East Karst Sky-Bridge',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'cobble', seed: 16451 + s,
            posX: 1.9, posY: 2.9, posZ: -0.5, yawDeg: 24, width: 4.8, height: 1.10, length: 2.4, planShape: 'ledge', dipAngleDeg: -4, roundness: 0.14
          }),
          createRock2Layer('linear_dike', {
            name: 'City Base Surge Gorge',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 16467 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 78, width: 10.6, height: 2.8, length: 1.85, linearStyle: 'knife_arete', roundness: 0.14
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-karst-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.56, seed: 16481, simDriven: false } },
          { id: 'v5-karst-flutes', type: 'karren_flutes', enabled: true, params: { strength: 0.56, fluteScale: 1.85, fluteDepth: 0.62, sharpness: 0.55, slopeMin: 0.35, slopeMax: 0.92, seed: 16493, simDriven: false } }
        ];
        return doc;
      }
    ])
  }
];
