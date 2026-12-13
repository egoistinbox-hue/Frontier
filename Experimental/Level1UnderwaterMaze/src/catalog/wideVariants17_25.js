import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator
} from './catalogHelpers.js';

export const WIDE_VARIANTS_17_25 = {
  // 17 · Fissured Sea-Cave Keyhole Gorge (V6–V10 Wide Spread)
  'sea-cave-keyhole-fissure': [
    // V6 (W1): Twin separated keyhole-fissure reef bastions flanking a surge channel
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Keyhole Reef Bastion',
          combineMode: 'union', stoneTone: 'cobble', seed: 27501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -10, width: 7.0, height: 5.4, length: 5.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'West Keyhole Fissure Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27513 + s,
          posX: -7.2, posY: -0.45, posZ: 0.6, yawDeg: -10, width: 2.7, height: 6.2, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'East Keyhole Reef Bastion',
          combineMode: 'union', stoneTone: 'limestone', seed: 27529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 7.2, height: 5.6, length: 5.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'East Keyhole Fissure Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27541 + s,
          posX: 7.2, posY: -0.45, posZ: -0.2, yawDeg: 10, width: 2.8, height: 6.4, length: 7.6, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Keyhole Surge Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 27557 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4, width: 1.4, height: 0.80, length: 1.3, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 27571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping coastal keyhole-gorge wall with 3 tall gothic fissure portals
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Sweeping Keyhole Reef Cliff',
          combineMode: 'union', stoneTone: 'cobble', seed: 27601 + s,
          width: 4.8, height: 5.6, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.14,
          generator: createRock2Generator('spline', {
            seed: 27613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.4, y: 0.0, z: 2.4, scale: 0.94 }, { x: -4.0, y: 0.0, z: -1.4, scale: 1.06 }, { x: 4.0, y: 0.0, z: -1.8, scale: 1.08 }, { x: 11.4, y: 0.0, z: 1.8, scale: 0.94 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Gothic Keyhole Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27629 + s,
          posX: -7.8, posY: -0.45, posZ: 0.4, yawDeg: -16, width: 2.7, height: 6.0, length: 7.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Gothic Keyhole Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27641 + s,
          posX: 0.0, posY: -0.45, posZ: -1.6, yawDeg: 4, width: 2.9, height: 6.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Gothic Keyhole Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27653 + s,
          posX: 8.0, posY: -0.45, posZ: -0.2, yawDeg: 18, width: 2.7, height: 6.0, length: 7.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 27669, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular keyhole-gorge amphitheater bay with 3 inward fissure slots
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Keyhole Bay Amphitheater Wall',
          combineMode: 'union', stoneTone: 'cobble', seed: 27701 + s,
          width: 4.8, height: 5.4, length: 4.8, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, batterTaper: 0.14,
          generator: createRock2Generator('spline', {
            seed: 27713 + s, splinePreset: 'arc',
            knots: [{ x: -11.4, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.0, z: -5.0, scale: 1.12 }, { x: 6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 11.4, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 13, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Bay Keyhole Slot',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27729 + s,
          posX: -7.8, posY: -0.45, posZ: -1.0, yawDeg: -42, width: 2.7, height: 6.0, length: 7.6, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'North Crown Keyhole Slot',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27741 + s,
          posX: 0.0, posY: -0.45, posZ: -4.8, yawDeg: 4, width: 2.9, height: 6.4, length: 8.0, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Bay Keyhole Slot',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27753 + s,
          posX: 7.8, posY: -0.45, posZ: -1.0, yawDeg: 42, width: 2.7, height: 6.0, length: 7.6, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 27769, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed trio of fissured sea-cave keyhole monoliths
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'North-West Keyhole Monolith',
          combineMode: 'union', stoneTone: 'cobble', seed: 27801 + s,
          posX: -9.4, posY: 0.0, posZ: -3.2, yawDeg: -18, width: 6.6, height: 5.2, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'NW Keyhole Fissure',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27813 + s,
          posX: -9.4, posY: -0.45, posZ: -3.0, yawDeg: -16, width: 2.6, height: 5.8, length: 7.2, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'South-Center Keyhole Monolith',
          combineMode: 'union', stoneTone: 'limestone', seed: 27829 + s,
          posX: 0.0, posY: 0.0, posZ: 3.6, yawDeg: 6, width: 7.4, height: 5.8, length: 5.8, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Keyhole Fissure',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27841 + s,
          posX: 0.0, posY: -0.45, posZ: 3.8, yawDeg: 8, width: 2.9, height: 6.4, length: 7.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'North-East Keyhole Monolith',
          combineMode: 'union', stoneTone: 'cobble', seed: 27853 + s,
          posX: 9.6, posY: 0.0, posZ: -2.8, yawDeg: 20, width: 6.8, height: 5.4, length: 5.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'NE Keyhole Fissure',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27867 + s,
          posX: 9.6, posY: -0.45, posZ: -2.6, yawDeg: 18, width: 2.7, height: 6.0, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 27883, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-bastion keyhole gorge complex spanning 38m
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Grand Keyhole Bastion',
          combineMode: 'union', stoneTone: 'cobble', seed: 27901 + s,
          posX: 0.0, posY: 0.0, posZ: -2.4, yawDeg: 2, width: 12.0, height: 6.2, length: 6.2, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Bastion West Keyhole',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27917 + s,
          posX: -2.8, posY: -0.45, posZ: -2.0, yawDeg: -10, width: 2.9, height: 6.8, length: 8.6, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Bastion East Keyhole',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27933 + s,
          posX: 3.0, posY: -0.45, posZ: -2.0, yawDeg: 10, width: 2.9, height: 6.8, length: 8.6, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'West Outlier Keyhole Bastion',
          combineMode: 'union', stoneTone: 'limestone', seed: 27949 + s,
          posX: -11.4, posY: 0.0, posZ: 2.6, yawDeg: -22, width: 6.2, height: 5.0, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'West Outlier Keyhole Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27963 + s,
          posX: -11.4, posY: -0.45, posZ: 2.8, yawDeg: -20, width: 2.6, height: 5.6, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'East Outlier Keyhole Bastion',
          combineMode: 'union', stoneTone: 'limestone', seed: 27977 + s,
          posX: 11.4, posY: 0.0, posZ: 2.2, yawDeg: 22, width: 6.2, height: 5.2, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'East Outlier Keyhole Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 27991 + s,
          posX: 11.4, posY: -0.45, posZ: 2.4, yawDeg: 20, width: 2.6, height: 5.8, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 27997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 18 · Swirling Rope-Lava Pillow Dome (V6–V10 Wide Spread)
  'noaa-rope-lava-pillow-mound': [
    // V6 (W1): Twin separated pahoehoe rope-lava domes flanking a quenched basalt channel
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Rope-Lava Core Dome',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.4, yawDeg: -14, width: 7.4, height: 3.4, length: 6.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Radiating Rope Arms',
          combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 28513 + s,
          width: 3.0, height: 2.5, length: 3.2, boulderStyle: 'pillow_lobe', roundness: 0.64, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 28525 + s, splinePreset: 'scurve',
            knots: [{ x: -10.8, y: 0.0, z: 2.8, scale: 0.88 }, { x: -7.0, y: 0.4, z: 0.2, scale: 1.12 }, { x: -3.6, y: 0.0, z: -2.0, scale: 0.90 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.54, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Rope-Lava Core Dome',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28539 + s,
          posX: 7.0, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 7.6, height: 3.6, length: 6.4, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Radiating Rope Arms',
          combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 28553 + s,
          width: 3.0, height: 2.6, length: 3.2, boulderStyle: 'pillow_lobe', roundness: 0.64, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 28567 + s, splinePreset: 'scurve',
            knots: [{ x: 3.6, y: 0.0, z: 2.0, scale: 0.90 }, { x: 7.0, y: 0.4, z: -0.2, scale: 1.12 }, { x: 10.8, y: 0.0, z: -2.8, scale: 0.88 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.54, intraBlend: 0.66, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.82, cellScale: 1.85, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 28583, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 28m S-curve pahoehoe rope-lava flow feeding 3 pillow domes
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Sweeping Pahoehoe Rope Flow Spine',
          combineMode: 'union', stoneTone: 'basalt', seed: 28601 + s,
          width: 3.8, height: 3.2, length: 4.0, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 28613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.8, y: 0.0, z: 3.0, scale: 0.92 }, { x: -4.2, y: 0.25, z: -2.0, scale: 1.08 }, { x: 4.2, y: 0.25, z: 2.0, scale: 1.08 }, { x: 11.8, y: 0.0, z: -2.8, scale: 0.92 }],
            count: 14, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Secondary Rope Toe Lobes',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28629 + s,
          width: 4.0, height: 2.6, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92,
          generator: createRock2Generator('scatter', { count: 6, scatterWidth: 22.0, scatterLength: 12.0, minSpacing: 4.2, shapeVariety: 0.78, scaleMin: 0.75, scaleMax: 1.25, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.82, cellScale: 1.85, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 28647, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Ringed pahoehoe lava-lake pressure-ridge arc around a central dome
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Pressure-Ridge Rope Lava Arc',
          combineMode: 'union', stoneTone: 'basalt', seed: 28701 + s,
          width: 3.6, height: 3.2, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 28713 + s, splinePreset: 'arc',
            knots: [{ x: -11.2, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.2, y: 0.2, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.3, z: -4.8, scale: 1.14 }, { x: 6.2, y: 0.2, z: -2.8, scale: 1.04 }, { x: 11.2, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 13, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Lava-Lake Rope Tumulus',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28729 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8, yawDeg: -10, width: 6.4, height: 3.2, length: 5.4, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.82, cellScale: 1.85, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 28747, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 swirling rope-lava pillow domes
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Dispersed Rope-Lava Dome Field',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28801 + s,
          width: 5.4, height: 3.2, length: 4.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 28817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.6,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Inter-Dome Quenched Rope Lobes',
          combineMode: 'union', stoneTone: 'basalt', seed: 28833 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.8, height: 1.1, length: 1.7, clastStyle: 'pillow_lobe', roundness: 0.56,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.2, shapeVariety: 0.82, scaleMin: 0.70, scaleMax: 1.45, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.82, cellScale: 1.85, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 28849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-lobe pahoehoe shield volcano complex with radiating rope arms
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Central Grand Rope-Lava Shield',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.6, yawDeg: 4, width: 10.8, height: 4.4, length: 8.6, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Radiating Rope Flow Arm',
          combineMode: 'smooth_union', blendRadius: 0.45, stoneTone: 'basalt', seed: 28917 + s,
          width: 3.6, height: 3.0, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 28929 + s, splinePreset: 'scurve',
            knots: [{ x: -2.8, y: 0.25, z: -1.6, scale: 1.10 }, { x: -7.6, y: 0.1, z: 0.4, scale: 1.02 }, { x: -12.8, y: 0.0, z: 3.2, scale: 0.90 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Radiating Rope Flow Arm',
          combineMode: 'smooth_union', blendRadius: 0.45, stoneTone: 'basalt', seed: 28941 + s,
          width: 3.6, height: 3.0, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 28953 + s, splinePreset: 'scurve',
            knots: [{ x: 2.8, y: 0.25, z: -1.6, scale: 1.10 }, { x: 7.6, y: 0.1, z: 0.2, scale: 1.02 }, { x: 12.8, y: 0.0, z: 2.8, scale: 0.90 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Detached Toe Rope Mounds',
          combineMode: 'union', stoneTone: 'obsidian', seed: 28967 + s,
          width: 4.2, height: 2.4, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92,
          generator: createRock2Generator('scatter', { count: 4, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 5.2, shapeVariety: 0.76, scaleMin: 0.78, scaleMax: 1.25, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.84, cellScale: 1.85, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 28983, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 19 · Tiered Carbonate Plate Reef (V6–V10 Wide Spread)
  'tiered-table-reef-terraces': [
    // V6 (W1): Twin separated tiered coral-table reef pillars flanking a lagoon channel
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Coral Reef Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -10, width: 4.6, height: 4.6, length: 4.4, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'West Lower Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29513 + s,
          posX: -6.8, posY: 1.9, posZ: 0.8, yawDeg: -14, width: 7.4, height: 1.05, length: 5.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18
        }),
        createRock2Layer('rock_slab', {
          name: 'West Upper Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29525 + s,
          posX: -7.4, posY: 3.8, posZ: 0.2, yawDeg: 6, width: 6.4, height: 1.0, length: 5.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'East Coral Reef Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29539 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 4.8, height: 4.8, length: 4.6, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'East Lower Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29553 + s,
          posX: 6.8, posY: 2.0, posZ: 0.2, yawDeg: 14, width: 7.6, height: 1.05, length: 6.0, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18
        }),
        createRock2Layer('rock_slab', {
          name: 'East Upper Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29567 + s,
          posX: 7.4, posY: 4.0, posZ: -0.6, yawDeg: -8, width: 6.6, height: 1.0, length: 5.2, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.56, basalNotchHeight: 0.22, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 29583, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Diagonal stepped cascade of 3 multi-plate coral table reefs across 27m
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Coral Table Reef Cores',
          combineMode: 'union', stoneTone: 'cobble', seed: 29601 + s,
          width: 4.4, height: 4.6, length: 4.2, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.16, flatBottom: 0.92,
          generator: createRock2Generator('array', {
            seed: 29613 + s, arrayMode: 'line', startX: -10.0, startY: 0.0, startZ: 2.4, endX: 10.0, endY: 0.0, endZ: -2.4,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.24, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Lower Coral Plate Tier',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29629 + s,
          posY: 1.9, width: 7.2, height: 1.05, length: 5.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18,
          generator: createRock2Generator('array', {
            seed: 29613 + s, arrayMode: 'line', startX: -10.0, startY: 1.9, startZ: 2.4, endX: 10.0, endY: 1.9, endZ: -2.4,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.18, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Upper Coral Plate Tier',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29647 + s,
          posY: 3.8, width: 5.8, height: 1.0, length: 4.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18,
          generator: createRock2Generator('array', {
            seed: 29613 + s, arrayMode: 'line', startX: -10.0, startY: 3.8, startZ: 2.4, endX: 10.0, endY: 3.8, endZ: -2.4,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.18, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 24, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.56, basalNotchHeight: 0.22, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 29663, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Crescent coral-table reef atoll arc enclosing a shallow sandy lagoon
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Crescent Coral Table Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29701 + s,
          width: 4.4, height: 4.6, length: 4.2, cliffProfile: 'stepped', roundness: 0.18, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 29713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.90 }, { x: -6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.90 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.52, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Crescent Coral Plate Canopy',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 29729 + s,
          width: 6.0, height: 1.10, length: 5.4, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18,
          generator: createRock2Generator('spline', {
            seed: 29741 + s, splinePreset: 'arc',
            knots: [{ x: -10.8, y: 3.4, z: 3.4, scale: 0.88 }, { x: -5.8, y: 3.6, z: -2.4, scale: 1.02 }, { x: 0.0, y: 3.8, z: -4.4, scale: 1.12 }, { x: 5.8, y: 3.6, z: -2.4, scale: 1.02 }, { x: 10.8, y: 3.4, z: 3.4, scale: 0.88 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.45, intraBlend: 0.72, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.66, basalNotchDepth: 0.58, basalNotchHeight: 0.22, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 29759, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 multi-plate coral table bommies
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Dispersed Table Bommie Stems',
          combineMode: 'union', stoneTone: 'cobble', seed: 29801 + s,
          width: 3.8, height: 4.2, length: 3.6, cliffProfile: 'stepped', roundness: 0.18, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 29817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Bommie Lower Coral Plates',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 29833 + s,
          posY: 1.7, width: 6.0, height: 1.0, length: 5.4, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18,
          generator: createRock2Generator('scatter', {
            seed: 29817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Bommie Upper Coral Plates',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 29849 + s,
          posY: 3.4, width: 4.8, height: 0.95, length: 4.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18,
          generator: createRock2Generator('scatter', {
            seed: 29817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.66, basalNotchDepth: 0.58, basalNotchHeight: 0.22, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 29867, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-cluster terraced coral table amphitheater spanning 38m
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Grand Coral Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 4, width: 7.4, height: 5.8, length: 5.8, cliffProfile: 'stepped', roundness: 0.18, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Grand Plate 1',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 29913 + s,
          posX: 0.0, posY: 2.0, posZ: -1.4, yawDeg: -6, width: 12.2, height: 1.25, length: 8.6, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Grand Plate 2',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 29925 + s,
          posX: 0.4, posY: 4.6, posZ: -2.0, yawDeg: 8, width: 9.8, height: 1.15, length: 7.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'West Outlier Table Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29939 + s,
          posX: -11.2, posY: 0.0, posZ: 2.2, yawDeg: -20, width: 4.4, height: 4.4, length: 4.0, cliffProfile: 'stepped', roundness: 0.18, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'West Outlier Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29953 + s,
          posX: -11.0, posY: 3.4, posZ: 2.6, yawDeg: -16, width: 6.8, height: 1.10, length: 5.6, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'East Outlier Table Core',
          combineMode: 'union', stoneTone: 'cobble', seed: 29967 + s,
          posX: 11.2, posY: 0.0, posZ: 2.0, yawDeg: 20, width: 4.4, height: 4.5, length: 4.0, cliffProfile: 'stepped', roundness: 0.18, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'East Outlier Coral Plate',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 29981 + s,
          posX: 11.0, posY: 3.5, posZ: 2.4, yawDeg: 16, width: 6.8, height: 1.10, length: 5.6, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.68, basalNotchDepth: 0.60, basalNotchHeight: 0.22, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 29993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 20 · Shattered Basalt Graben Dyke (V6–V10 Wide Spread)
  'shattered-basalt-graben-dyke': [
    // V6 (W1): Twin parallel volcanic dyke spines flanking a 6m faulted graben corridor
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'North-West Dyke Spine',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30501 + s,
          posX: 0.0, posY: 0.0, posZ: -4.2, yawDeg: -6, width: 16.4, height: 4.8, length: 3.0, linearStyle: 'knife_arete', crestSharpness: 0.50, wallTaper: 0.20, spineSegments: 6, roundness: 0.10
        }),
        createRock2Layer('linear_dike', {
          name: 'South-East Dyke Spine',
          combineMode: 'union', stoneTone: 'basalt', seed: 30517 + s,
          posX: 0.0, posY: 0.0, posZ: 4.2, yawDeg: 4, width: 16.0, height: 4.4, length: 3.0, linearStyle: 'knife_arete', crestSharpness: 0.50, wallTaper: 0.20, spineSegments: 6, roundness: 0.10
        }),
        createRock2Layer('split_fault', {
          name: 'Cross-Dyke Conjugate Shear',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 1.8, originZ: 0.0, strikeYawDeg: 22, dipPitchDeg: 24, planeCount: 4, spacing: 4.6,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.045, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.08, seed: 30533 + s
        }),
        createRock2Layer('small_rock', {
          name: 'Graben Corridor Basalt Scree',
          combineMode: 'union', stoneTone: 'cobble', seed: 30549 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.85, length: 1.3, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 20.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-dyke-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.40, strataFreq: 5.0, cragRoughness: 0.78, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 30563, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): En-echelon diagonal chain of 4 shattered volcanic dyke blades across 27m
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'En-Echelon Dyke Blade Array',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30601 + s,
          width: 7.4, height: 4.6, length: 2.6, linearStyle: 'knife_arete', crestSharpness: 0.52, wallTaper: 0.20, spineSegments: 4, roundness: 0.10,
          generator: createRock2Generator('array', {
            seed: 30613 + s, arrayMode: 'line', startX: -10.2, startY: 0.0, startZ: 2.8, endX: 10.2, endY: 0.0, endZ: -2.8,
            countX: 4, spacingJitter: 0.14, lateralJitter: 1.2, heightVariation: 0.28, scaleMin: 0.84, scaleMax: 1.18, yawJitterDeg: 26, uniqueSeeds: 1
          })
        }),
        createRock2Layer('split_fault', {
          name: 'Oblique Dyke Fracture Planes',
          splitMode: 'parallel_family', stoneTone: 'basalt',
          originX: 0.0, originY: 1.8, originZ: 0.0, strikeYawDeg: -18, dipPitchDeg: 24, planeCount: 4, spacing: 4.8,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.045, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.08, seed: 30629 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-dyke-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.40, strataFreq: 5.0, cragRoughness: 0.78, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 30647, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular volcanic ring-dyke wall enclosing a fractured basalt floor
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Volcanic Ring-Dyke Arc',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30701 + s,
          width: 6.4, height: 4.8, length: 2.8, linearStyle: 'knife_arete', crestSharpness: 0.50, wallTaper: 0.20, spineSegments: 4, roundness: 0.10,
          generator: createRock2Generator('array', {
            seed: 30713 + s, arrayMode: 'radial', radialCount: 7, ringRadius: 8.8, arcAngleDeg: 215, faceCenter: 1,
            heightVariation: 0.28, scaleVariation: 0.18, yawJitterDeg: 14, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Ring-Dyke Interior Graben Benches',
          combineMode: 'union', stoneTone: 'basalt', seed: 30729 + s,
          posX: 0.0, posY: 0.0, posZ: 1.6, width: 3.4, height: 2.0, length: 2.8, boulderStyle: 'angular', roundness: 0.18, flatBottom: 0.92,
          generator: createRock2Generator('scatter', { count: 4, scatterWidth: 10.0, scatterLength: 8.0, minSpacing: 3.2, shapeVariety: 0.80, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-dyke-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.78, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 30747, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 7 shattered volcanic dyke fins & scree
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Dispersed Volcanic Dyke Fins',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30801 + s,
          width: 6.4, height: 4.5, length: 2.5, linearStyle: 'knife_arete', crestSharpness: 0.50, wallTaper: 0.20, spineSegments: 4, roundness: 0.10,
          generator: createRock2Generator('scatter', {
            seed: 30817 + s, count: 7, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.0,
            shapeVariety: 0.78, scaleMin: 0.78, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Dyke Field Basalt Scree',
          combineMode: 'union', stoneTone: 'cobble', seed: 30833 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.85, length: 1.35, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-dyke-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.78, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 30849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-corridor volcanic dyke fortress complex spanning 38m
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'North Great Graben Dyke Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30901 + s,
          posX: 0.0, posY: 0.0, posZ: -5.4, yawDeg: -4, width: 22.0, height: 5.4, length: 3.4, linearStyle: 'knife_arete', crestSharpness: 0.52, wallTaper: 0.20, spineSegments: 7, roundness: 0.10
        }),
        createRock2Layer('linear_dike', {
          name: 'Central Great Graben Dyke Wall',
          combineMode: 'union', stoneTone: 'basalt', seed: 30917 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 4, width: 20.0, height: 6.0, length: 3.4, linearStyle: 'knife_arete', crestSharpness: 0.52, wallTaper: 0.20, spineSegments: 7, roundness: 0.10
        }),
        createRock2Layer('linear_dike', {
          name: 'South Great Graben Dyke Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 30933 + s,
          posX: 0.0, posY: 0.0, posZ: 5.4, yawDeg: -3, width: 21.0, height: 4.8, length: 3.2, linearStyle: 'knife_arete', crestSharpness: 0.52, wallTaper: 0.20, spineSegments: 7, roundness: 0.10
        }),
        createRock2Layer('split_fault', {
          name: 'Fortress Transverse Conjugate Faults',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.2, originZ: 0.0, strikeYawDeg: 18, dipPitchDeg: 22, planeCount: 5, spacing: 4.8,
          macroWavinessAmp: 0.11, microJaggednessAmp: 0.02, crackGapWidth: 0.18, lipChamfer: 0.05, normalHeave: 0.06, strikeSlip: 0.12, dipSlip: 0.08, seed: 30949 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-dyke-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.44, strataFreq: 5.0, cragRoughness: 0.80, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 30967, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 21 · Collapsed Cenote Skylight Grotto (V6–V10 Wide Spread)
  'cenote-skylight-breakdown': [
    // V6 (W1): Twin separated skylight cenote domes flanking a limestone debris channel
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Skylight Cenote Dome',
          combineMode: 'union', stoneTone: 'cobble', seed: 31501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -10, width: 7.4, height: 4.8, length: 6.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Skylight Shaft Cutout',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31513 + s,
          posX: -7.2, posY: 2.2, posZ: 0.4, width: 3.4, height: 5.6, length: 3.2, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'West Swim-Through Entrance',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31523 + s,
          posX: -7.2, posY: -0.4, posZ: 0.4, yawDeg: 14, width: 3.2, height: 4.6, length: 8.2, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Skylight Cenote Dome',
          combineMode: 'union', stoneTone: 'limestone', seed: 31539 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 7.6, height: 5.0, length: 6.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Skylight Shaft Cutout',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31553 + s,
          posX: 7.2, posY: 2.4, posZ: -0.4, width: 3.6, height: 5.8, length: 3.4, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Swim-Through Entrance',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31567 + s,
          posX: 7.2, posY: -0.4, posZ: -0.4, yawDeg: -14, width: 3.4, height: 4.8, length: 8.4, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 4, patinaStrength: 0.50, seed: 31583, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Chain of 3 skylight cenote domes & breakdown rubble bridging 27m
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Skylight Dome',
          combineMode: 'union', stoneTone: 'cobble', seed: 31601 + s,
          posX: -9.6, posY: 0.0, posZ: 2.0, width: 6.6, height: 4.6, length: 5.8, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Skylight Cut',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31613 + s,
          posX: -9.6, posY: 2.0, posZ: 2.0, width: 3.1, height: 5.4, length: 3.0, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Skylight Dome',
          combineMode: 'union', stoneTone: 'limestone', seed: 31627 + s,
          posX: 0.0, posY: 0.0, posZ: -0.4, width: 8.2, height: 5.4, length: 7.0, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Skylight Cut',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31639 + s,
          posX: 0.0, posY: 2.5, posZ: -0.4, width: 4.0, height: 6.2, length: 3.8, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Swim-Through Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31651 + s,
          posX: 0.0, posY: -0.4, posZ: -0.4, yawDeg: 14, width: 3.6, height: 5.0, length: 9.0, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Skylight Dome',
          combineMode: 'union', stoneTone: 'cobble', seed: 31667 + s,
          posX: 9.6, posY: 0.0, posZ: -2.0, width: 6.6, height: 4.6, length: 5.8, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Skylight Cut',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31681 + s,
          posX: 9.6, posY: 2.0, posZ: -2.0, width: 3.1, height: 5.4, length: 3.0, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 4, patinaStrength: 0.50, seed: 31693, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Giant collapsed cenote caldera crater rim surrounding a central breakdown mound
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Collapsed Cenote Crater Rim',
          combineMode: 'union', stoneTone: 'cobble', seed: 31701 + s,
          width: 4.6, height: 4.8, length: 4.8, boulderStyle: 'subrounded', roundness: 0.28, flatBottom: 0.92,
          generator: createRock2Generator('spline', {
            seed: 31713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 0.0, z: -2.8, scale: 1.05 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.8, scale: 1.05 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 13, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Crater Rim West & East Side Portals',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31729 + s,
          posX: -6.8, posY: -0.4, posZ: -1.8, yawDeg: -36, width: 3.2, height: 4.8, length: 7.4, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Crater Rim East Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31741 + s,
          posX: 6.8, posY: -0.4, posZ: -1.8, yawDeg: 36, width: 3.2, height: 4.8, length: 7.4, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Collapse Breakdown Pile',
          combineMode: 'union', stoneTone: 'limestone', seed: 31757 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4, width: 3.2, height: 2.2, length: 2.8, boulderStyle: 'angular', roundness: 0.24, flatBottom: 0.92,
          generator: createRock2Generator('scatter', { count: 6, scatterWidth: 9.0, scatterLength: 7.0, minSpacing: 2.2, shapeVariety: 0.82, scaleMin: 0.72, scaleMax: 1.32, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 4, patinaStrength: 0.50, seed: 31771, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed karst sinkhole field with 4 skylight grotto mounds & rubble
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Dispersed Sinkhole Grotto Mounds',
          combineMode: 'union', stoneTone: 'cobble', seed: 31801 + s,
          width: 6.2, height: 4.6, length: 5.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 31817 + s, count: 4, scatterWidth: 22.0, scatterLength: 15.0, minSpacing: 6.8,
            shapeVariety: 0.76, scaleMin: 0.85, scaleMax: 1.22, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Sinkhole Skylight Shafts',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31833 + s,
          posY: 2.0, width: 3.0, height: 5.4, length: 2.8, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0,
          generator: createRock2Generator('scatter', {
            seed: 31817 + s, count: 4, scatterWidth: 22.0, scatterLength: 15.0, minSpacing: 6.8,
            shapeVariety: 0.76, scaleMin: 0.85, scaleMax: 1.22, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Sinkhole Field Breakdown Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 31849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.88, length: 1.35, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 17.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 4, patinaStrength: 0.50, seed: 31863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental grand skylight cenote cathedral flanked by twin satellite grottoes
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Grand Central Skylight Cathedral Dome',
          combineMode: 'union', stoneTone: 'cobble', seed: 31901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 4, width: 11.4, height: 6.2, length: 9.2, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Cathedral Skylight Oculus',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.26,
          stoneTone: 'cobble', seed: 31917 + s,
          posX: 0.0, posY: 3.0, posZ: -1.8, width: 5.4, height: 6.8, length: 4.8, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Cathedral Cross Swim-Throughs',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 31933 + s,
          posX: 0.0, posY: -0.45, posZ: -1.8, yawDeg: 8, width: 4.4, height: 5.6, length: 11.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'West Satellite Skylight Grotto',
          combineMode: 'union', stoneTone: 'limestone', seed: 31949 + s,
          posX: -11.2, posY: 0.0, posZ: 2.4, yawDeg: -20, width: 6.2, height: 4.4, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Satellite Skylight Oculus',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31961 + s,
          posX: -11.2, posY: 2.0, posZ: 2.4, width: 2.9, height: 5.0, length: 2.8, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Satellite Skylight Grotto',
          combineMode: 'union', stoneTone: 'limestone', seed: 31975 + s,
          posX: 11.2, posY: 0.0, posZ: 2.2, yawDeg: 20, width: 6.2, height: 4.5, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Satellite Skylight Oculus',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 31987 + s,
          posX: 11.2, posY: 2.1, posZ: 2.2, width: 2.9, height: 5.2, length: 2.8, boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 4, patinaStrength: 0.52, seed: 31997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 22 · Basalt Sea-Stack & Surge Arch (V6–V10 Wide Spread)
  'basalt-seastack-surge-arch': [
    // V6 (W1): Twin separated basalt sea-stack & surge-arch islands flanking a surge passage
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'West Basalt Sea-Stack Isle',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, width: 1.4, height: 6.8, length: 1.4,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32513 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Surge Arch Cut',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.20,
          stoneTone: 'obsidian', seed: 32527 + s,
          posX: -7.2, posY: -0.35, posZ: 0.4, yawDeg: -10, width: 2.5, height: 4.0, length: 6.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('basalt_column', {
          name: 'East Basalt Sea-Stack Isle',
          combineMode: 'union', stoneTone: 'basalt', seed: 32541 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, width: 1.4, height: 7.0, length: 1.4,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32553 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Surge Arch Cut',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.20,
          stoneTone: 'obsidian', seed: 32567 + s,
          posX: 7.2, posY: -0.35, posZ: -0.4, yawDeg: 10, width: 2.5, height: 4.2, length: 6.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-stack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.38, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 32583, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): 3-island diagonal basalt sea-stack archipelago bridged by a surge arch
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'West Outlier Basalt Stack',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32601 + s,
          posX: -10.2, posY: 0.0, posZ: 2.4, width: 1.35, height: 6.0, length: 1.35,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32613 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.10, terraceSteps: 5, terraceDrop: 0.65, radialLeanDeg: 3.5, heightVariation: 0.28, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Central Sea-Stack Surge Bridge',
          combineMode: 'union', stoneTone: 'basalt', seed: 32629 + s,
          width: 1.40, height: 6.8, length: 1.40,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32641 + s, arrayMode: 'colonnade_wall', startX: -3.6, startY: 0.0, startZ: 0.8, endX: 3.6, endY: 0.0, endZ: -0.8,
            countX: 7, colonnadeRanks: 3, cellSpacing: 1.08, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Sea-Stack Surge Arch',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 32653 + s,
          posX: 0.0, posY: -0.4, posZ: 0.0, yawDeg: 8, width: 3.0, height: 4.6, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('basalt_column', {
          name: 'East Outlier Basalt Stack',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32667 + s,
          posX: 10.4, posY: 0.0, posZ: -2.2, width: 1.38, height: 7.2, length: 1.38,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32681 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-stack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.38, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 32693, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular basalt sea-stack bay pierced by twin surge arches
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Crescent Basalt Sea-Stack Arc',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32701 + s,
          width: 1.45, height: 6.6, length: 1.45,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32713 + s, arrayMode: 'radial', radialCount: 15, ringRadius: 9.2, arcAngleDeg: 210, faceCenter: 1,
            terraceSteps: 6, terraceDrop: 0.68, heightVariation: 0.32, scaleVariation: 0.18, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Bay West Surge Arch Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 32729 + s,
          posX: -5.4, posY: -0.4, posZ: -3.2, yawDeg: -26, width: 2.8, height: 4.4, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Bay East Surge Arch Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 32741 + s,
          posX: 5.4, posY: -0.4, posZ: -3.2, yawDeg: 26, width: 2.8, height: 4.4, length: 7.4, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-stack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.38, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 32759, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed field of 5 basalt sea-stack monoliths & fallen column rubble
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Dispersed Sea-Stack Columns',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32801 + s,
          width: 1.55, height: 6.4, length: 1.55,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 32817 + s, count: 14, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 2.8,
            shapeVariety: 0.78, scaleMin: 0.76, scaleMax: 1.45, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Sea-Stack Floor Column Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 32833 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.9, length: 1.35, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-stack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.38, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 32849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental twin-arch basalt sea-stack citadel with flanking outer stacks
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Central Grand Sea-Stack Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 32901 + s,
          width: 1.50, height: 7.4, length: 1.50,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32913 + s, arrayMode: 'colonnade_wall', startX: -6.2, startY: 0.0, startZ: -2.2, endX: 6.2, endY: 0.0, endZ: -1.6,
            countX: 10, colonnadeRanks: 3, cellSpacing: 1.10, terraceSteps: 6, terraceDrop: 0.70, radialLeanDeg: 4.5, heightVariation: 0.32, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Wall West Surge Arch',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 32929 + s,
          posX: -2.6, posY: -0.45, posZ: -1.8, yawDeg: -8, width: 2.9, height: 4.8, length: 7.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Wall East Surge Arch',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 32941 + s,
          posX: 2.8, posY: -0.45, posZ: -1.6, yawDeg: 8, width: 2.9, height: 4.8, length: 7.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('basalt_column', {
          name: 'West Outlier Sea-Stack Isle',
          combineMode: 'union', stoneTone: 'basalt', seed: 32957 + s,
          posX: -11.2, posY: 0.0, posZ: 2.4, width: 1.42, height: 6.2, length: 1.42,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32969 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 5, terraceDrop: 0.66, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'East Outlier Sea-Stack Isle',
          combineMode: 'union', stoneTone: 'basalt', seed: 32981 + s,
          posX: 11.4, posY: 0.0, posZ: 2.0, width: 1.42, height: 6.4, length: 1.42,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 32993 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 5, terraceDrop: 0.66, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-stack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.40, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 32997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 23 · Tilted Bedding Hogback Reef (V6–V10 Wide Spread)
  'diagonal-hogback-reef': [
    // V6 (W1): Twin separated dipping hogback flatiron banks flanking a sandy strike valley
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'West Hogback Flatiron Bank',
          combineMode: 'union', stoneTone: 'limestone', seed: 33501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.0, width: 6.6, height: 3.8, length: 1.8, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 33513 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.5, finLengthVar: 0.30, rowStagger: 0.28, heightVariation: 0.28, yawJitterDeg: 6, uniqueSeeds: 1
          })
        }),
        createRock2Layer('linear_dike', {
          name: 'East Hogback Flatiron Bank',
          combineMode: 'union', stoneTone: 'cobble', seed: 33529 + s,
          posX: 7.0, posY: 0.0, posZ: 0.0, width: 6.6, height: 4.0, length: 1.8, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 33541 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.5, finLengthVar: 0.30, rowStagger: 0.28, heightVariation: 0.28, yawJitterDeg: 6, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Strike Valley Dip-Slope Cobbles',
          combineMode: 'union', stoneTone: 'limestone', seed: 33557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.4, height: 0.80, length: 1.3, clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 6.2, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 24, patinaStrength: 0.50, seed: 33571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 7-fin staggered hogback flatiron escarpment across 27m
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: '7-Fin Staggered Hogback Escarpment',
          combineMode: 'union', stoneTone: 'limestone', seed: 33601 + s,
          width: 11.4, height: 4.0, length: 1.85, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 33613 + s, arrayMode: 'parallel_fins', countZ: 7, countX: 1, finCorridorWidth: 2.55, finLengthVar: 0.34, rowStagger: 0.45, heightVariation: 0.30, yawJitterDeg: 8, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Escarpment Toe Dip Rubble',
          combineMode: 'union', stoneTone: 'cobble', seed: 33629 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4, width: 1.45, height: 0.82, length: 1.35, clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 6.2, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 24, patinaStrength: 0.50, seed: 33647, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Radial dipping cuesta & hogback fan arching around an open seabed basin
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Radial Hogback Dip-Slope Fan',
          combineMode: 'union', stoneTone: 'limestone', seed: 33701 + s,
          width: 7.4, height: 3.8, length: 1.8, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 33713 + s, arrayMode: 'radial', radialCount: 8, ringRadius: 8.2, arcAngleDeg: 220, faceCenter: 1,
            heightVariation: 0.28, scaleVariation: 0.18, yawJitterDeg: 10, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Basin Strata Dome',
          combineMode: 'union', stoneTone: 'cobble', seed: 33729 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, yawDeg: -12, width: 4.8, height: 2.6, length: 4.2, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.92
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 6.2, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 24, patinaStrength: 0.50, seed: 33747, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 8 dipping sedimentary hogback ridges
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Dispersed Hogback Flatiron Field',
          combineMode: 'union', stoneTone: 'limestone', seed: 33801 + s,
          width: 6.4, height: 3.8, length: 2.1, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 3, roundness: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 33817 + s, count: 8, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 4.8,
            shapeVariety: 0.78, scaleMin: 0.78, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Hogback Field Bedding Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 33833 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.80, length: 1.3, clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 24, patinaStrength: 0.50, seed: 33849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-rank dipping hogback barrier ridge complex spanning 38m
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Central Grand Hogback Fin Bank',
          combineMode: 'union', stoneTone: 'limestone', seed: 33901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.4, width: 12.0, height: 4.6, length: 2.0, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 5, roundness: 0.14,
          generator: createRock2Generator('array', {
            seed: 33913 + s, arrayMode: 'parallel_fins', countZ: 6, countX: 1, finCorridorWidth: 2.6, finLengthVar: 0.32, rowStagger: 0.35, heightVariation: 0.28, yawJitterDeg: 7, uniqueSeeds: 1
          })
        }),
        createRock2Layer('linear_dike', {
          name: 'West Outlier Hogback Fin Wing',
          combineMode: 'union', stoneTone: 'cobble', seed: 33929 + s,
          posX: -11.4, posY: 0.0, posZ: 2.0, yawDeg: -18, width: 6.2, height: 3.8, length: 2.0, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14
        }),
        createRock2Layer('linear_dike', {
          name: 'East Outlier Hogback Fin Wing',
          combineMode: 'union', stoneTone: 'cobble', seed: 33945 + s,
          posX: 11.4, posY: 0.0, posZ: 1.8, yawDeg: 18, width: 6.2, height: 3.9, length: 2.0, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.46, spineSegments: 4, roundness: 0.14
        }),
        createRock2Layer('small_rock', {
          name: 'Grand Hogback Surge Gully Rubble',
          combineMode: 'union', stoneTone: 'limestone', seed: 33961 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8, width: 1.45, height: 0.85, length: 1.35, clastStyle: 'angular', roundness: 0.20,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 24, patinaStrength: 0.50, seed: 33979, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 24 · Multi-Vent Obsidian Chimney Ridge (V6–V10 Wide Spread)
  'obsidian-chimney-ridge': [
    // V6 (W1): Twin separated obsidian vent-ridge mounds flanking a rift trench
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'West Obsidian Rift Mound',
          combineMode: 'union', stoneTone: 'obsidian', seed: 34501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.4, yawDeg: -14, width: 7.4, height: 2.6, length: 4.4, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Ridge Obsidian Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 34513 + s,
          width: 2.3, height: 6.6, length: 2.2, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: -9.4, startY: 1.0, startZ: 0.8, endX: -4.6, endY: 1.0, endZ: -0.2, countX: 3, scaleMin: 0.78, scaleMax: 1.18, heightVariation: 0.30, yawJitterDeg: 130, uniqueSeeds: 1 })
        }),
        createRock2Layer('linear_dike', {
          name: 'East Obsidian Rift Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 34529 + s,
          posX: 7.0, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 7.6, height: 2.8, length: 4.4, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Ridge Obsidian Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 34541 + s,
          width: 2.4, height: 7.0, length: 2.3, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: 4.6, startY: 1.0, startZ: -0.6, endX: 9.4, endY: 1.0, endZ: 0.4, countX: 3, scaleMin: 0.78, scaleMax: 1.20, heightVariation: 0.30, yawJitterDeg: 130, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-obsidian-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 34557, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 27m seafloor fissure ridge studded with 10 staggered obsidian chimneys
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Long Oceanic Fissure Sulfide Ridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 34601 + s,
          width: 12.4, height: 2.8, length: 4.2, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28,
          generator: createRock2Generator('spline', {
            seed: 34613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.4, y: 0.0, z: 2.2, scale: 0.90 }, { x: -3.8, y: 0.0, z: -1.2, scale: 1.08 }, { x: 3.8, y: 0.0, z: 1.2, scale: 1.08 }, { x: 11.4, y: 0.0, z: -2.2, scale: 0.90 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.52, intraBlend: 0.64, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Fissure Ridge Obsidian Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 34629 + s,
          width: 2.3, height: 6.8, length: 2.2, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', {
            seed: 34641 + s, arrayMode: 'line', startX: -11.0, startY: 1.0, startZ: 2.0, endX: 11.0, endY: 1.0, endZ: -2.0,
            countX: 9, spacingJitter: 0.18, lateralJitter: 0.9, heightVariation: 0.34, scaleMin: 0.72, scaleMax: 1.24, yawJitterDeg: 140, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-obsidian-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 34657, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Horseshoe caldera vent ridge with 9 staggered obsidian chimneys & flange shelves
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Caldera Rim Sulfide Rampart',
          combineMode: 'union', stoneTone: 'obsidian', seed: 34701 + s,
          width: 5.4, height: 2.6, length: 4.0, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28,
          generator: createRock2Generator('spline', {
            seed: 34713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.52, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Caldera Rim Obsidian Spires',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 34729 + s,
          width: 2.4, height: 6.8, length: 2.3, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', {
            seed: 34741 + s, arrayMode: 'radial', radialCount: 9, ringRadius: 8.6, arcAngleDeg: 210, faceCenter: 1,
            heightVariation: 0.34, scaleVariation: 0.22, yawJitterDeg: 140, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-obsidian-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 34759, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 obsidian chimney mounds & mineral collars
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Dispersed Obsidian Mound Bases',
          combineMode: 'union', stoneTone: 'obsidian', seed: 34801 + s,
          width: 5.4, height: 2.4, length: 4.2, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28,
          generator: createRock2Generator('scatter', {
            seed: 34817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Dispersed Obsidian Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 34833 + s,
          width: 2.5, height: 6.6, length: 2.4, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('scatter', {
            seed: 34817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-obsidian-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 34849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-branch obsidian chimney ridge metropolis spanning 38m
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Central Grand Vent Ridge Mound',
          combineMode: 'union', stoneTone: 'obsidian', seed: 34901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 4, width: 14.0, height: 3.0, length: 5.2, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Central Grand Ridge Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 34917 + s,
          width: 2.7, height: 8.0, length: 2.6, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 5, fluteDepth: 0.28, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: -5.4, startY: 1.2, startZ: -2.0, endX: 5.4, endY: 1.2, endZ: -1.6, countX: 5, scaleMin: 0.78, scaleMax: 1.24, heightVariation: 0.32, yawJitterDeg: 140, uniqueSeeds: 1 })
        }),
        createRock2Layer('linear_dike', {
          name: 'West Outlier Obsidian Ridge',
          combineMode: 'union', stoneTone: 'basalt', seed: 34933 + s,
          posX: -11.2, posY: 0.0, posZ: 2.2, yawDeg: -22, width: 6.6, height: 2.5, length: 4.2, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Outlier Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 34949 + s,
          posX: -11.2, posY: 1.0, posZ: 2.2, width: 2.5, height: 6.2, length: 2.4, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.16
        }),
        createRock2Layer('linear_dike', {
          name: 'East Outlier Obsidian Ridge',
          combineMode: 'union', stoneTone: 'basalt', seed: 34963 + s,
          posX: 11.2, posY: 0.0, posZ: 2.0, yawDeg: 22, width: 6.6, height: 2.6, length: 4.2, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Outlier Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 34977 + s,
          posX: 11.2, posY: 1.0, posZ: 2.0, width: 2.6, height: 6.5, length: 2.5, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-obsidian-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.54, strataFreq: 6.4, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 34993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 25 · Eroded Carbonate Reef Tunnel (V6–V10 Wide Spread — ALL organic curved limestone vaults!)
  'honeycomb-reef-tunnel': [
    // V6 (W1): Twin separated curved limestone reef tunnels flanking a wide coral sand channel
    (s0) => {
      const s = s0 % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Reef Tunnel Massif',
          combineMode: 'union', stoneTone: 'cobble', seed: 35501 + s,
          width: 4.0, height: 4.6, length: 4.2, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 35513 + s, splinePreset: 'arc',
            knots: [{ x: -10.8, y: 0.0, z: 1.4, scale: 0.96 }, { x: -7.2, y: 0.2, z: -0.6, scale: 1.08 }, { x: -3.8, y: 0.0, z: 1.2, scale: 0.96 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Vaulted Swim-Through Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35525 + s,
          posX: -7.2, posY: -0.40, posZ: 0.0, yawDeg: -14, width: 3.4, height: 5.4, length: 7.8, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Reef Tunnel Massif',
          combineMode: 'union', stoneTone: 'limestone', seed: 35539 + s,
          width: 4.1, height: 4.8, length: 4.3, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 35551 + s, splinePreset: 'arc',
            knots: [{ x: 3.8, y: 0.0, z: -1.2, scale: 0.96 }, { x: 7.2, y: 0.2, z: 0.6, scale: 1.08 }, { x: 10.8, y: 0.0, z: -1.4, scale: 0.96 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Vaulted Swim-Through Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35567 + s,
          posX: 7.2, posY: -0.40, posZ: 0.0, yawDeg: 14, width: 3.5, height: 5.6, length: 8.0, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Channel Limestone Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 35581 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.35, height: 0.78, length: 1.25, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 35593, simDriven: false } },
        { id: 'w1-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 35597, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 27m S-curve coral reef barrier pierced by 3 vaulted swim-through tunnels
    (s0) => {
      const s = s0 % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Sweeping S-Curve Carbonate Reef',
          combineMode: 'union', stoneTone: 'cobble', seed: 35601 + s,
          width: 4.8, height: 5.6, length: 4.9, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 35613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.4, y: 0.0, z: 2.4, scale: 0.96 }, { x: -4.0, y: 0.2, z: -1.4, scale: 1.08 }, { x: 4.0, y: 0.2, z: -1.8, scale: 1.10 }, { x: 11.4, y: 0.0, z: 1.8, scale: 0.96 }],
            count: 13, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.70, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Vaulted Swim-Through Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35629 + s,
          posX: -7.6, posY: -0.40, posZ: 0.4, yawDeg: -16, width: 3.4, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Vaulted Swim-Through Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35641 + s,
          posX: 0.0, posY: -0.45, posZ: -1.6, yawDeg: 6, width: 3.8, height: 5.8, length: 8.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Vaulted Swim-Through Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35653 + s,
          posX: 7.8, posY: -0.40, posZ: -0.2, yawDeg: 18, width: 3.4, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Reef Tunnel Floor Cobbles',
          combineMode: 'union', stoneTone: 'limestone', seed: 35669 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.4, height: 0.80, length: 1.3, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 35683, simDriven: false } },
        { id: 'w2-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 35693, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular carbonate lagoon bay pierced by 3 vaulted coral-reef tunnels
    (s0) => {
      const s = s0 % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Crescent Reef Tunnel Amphitheater',
          combineMode: 'union', stoneTone: 'cobble', seed: 35701 + s,
          width: 4.4, height: 5.0, length: 4.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 35713 + s, splinePreset: 'arc',
            knots: [{ x: -11.4, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.0, z: -5.0, scale: 1.12 }, { x: 6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 11.4, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 14, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Bay Vaulted Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35729 + s,
          posX: -7.8, posY: -0.40, posZ: -1.0, yawDeg: -42, width: 3.3, height: 5.4, length: 8.0, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'North Crown Vaulted Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35741 + s,
          posX: 0.0, posY: -0.45, posZ: -4.8, yawDeg: 4, width: 3.8, height: 5.8, length: 8.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Bay Vaulted Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35753 + s,
          posX: 7.8, posY: -0.40, posZ: -1.0, yawDeg: 42, width: 3.3, height: 5.4, length: 8.0, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 35769, simDriven: false } },
        { id: 'w3-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 35779, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed trio of sculpted organic limestone tunnel-arch reef islands
    (s0) => {
      const s = s0 % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'North-West Tunnel Reef Isle',
          combineMode: 'union', stoneTone: 'cobble', seed: 35801 + s,
          posX: -9.4, posY: 0.0, posZ: -3.2, yawDeg: -16, width: 6.8, height: 4.8, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'NW Isle Tunnel Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35813 + s,
          posX: -9.4, posY: -0.40, posZ: -3.2, yawDeg: -14, width: 3.2, height: 5.2, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'South-Center Tunnel Reef Isle',
          combineMode: 'union', stoneTone: 'limestone', seed: 35829 + s,
          posX: 0.0, posY: 0.0, posZ: 3.6, yawDeg: 6, width: 7.8, height: 5.4, length: 6.2, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'South-Center Isle Tunnel Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35841 + s,
          posX: 0.0, posY: -0.45, posZ: 3.6, yawDeg: 10, width: 3.6, height: 5.8, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'North-East Tunnel Reef Isle',
          combineMode: 'union', stoneTone: 'cobble', seed: 35853 + s,
          posX: 9.6, posY: 0.0, posZ: -2.8, yawDeg: 20, width: 7.0, height: 5.0, length: 5.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'NE Isle Tunnel Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35867 + s,
          posX: 9.6, posY: -0.40, posZ: -2.8, yawDeg: 18, width: 3.3, height: 5.4, length: 7.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 35883, simDriven: false } },
        { id: 'w4-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 35891, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-cavern carbonate reef tunnel cathedral complex spanning 38m
    (s0) => {
      const s = s0 % 37;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Central Grand Reef Tunnel Massif',
          combineMode: 'union', stoneTone: 'cobble', seed: 35901 + s,
          width: 5.2, height: 6.4, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 35913 + s, splinePreset: 'scurve',
            knots: [{ x: -7.2, y: 0.0, z: -0.8, scale: 1.04 }, { x: -2.4, y: 0.25, z: -2.4, scale: 1.14 }, { x: 2.4, y: 0.25, z: -2.4, scale: 1.14 }, { x: 7.2, y: 0.0, z: -0.8, scale: 1.04 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.70, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Cathedral Support Pier',
          combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'limestone', seed: 35921 + s,
          posX: 0.0, posY: 0.0, posZ: -2.2, yawDeg: 4, width: 3.4, height: 6.2, length: 5.0, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Cathedral West Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.26,
          stoneTone: 'cobble', seed: 35929 + s,
          posX: -3.2, posY: -0.45, posZ: -1.8, yawDeg: -10, width: 3.1, height: 5.8, length: 9.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Cathedral East Tunnel',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.26,
          stoneTone: 'cobble', seed: 35941 + s,
          posX: 3.2, posY: -0.45, posZ: -1.8, yawDeg: 10, width: 3.1, height: 5.8, length: 9.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'West Outlier Tunnel Reef Massif',
          combineMode: 'union', stoneTone: 'limestone', seed: 35957 + s,
          posX: -11.4, posY: 0.0, posZ: 2.6, yawDeg: -22, width: 6.6, height: 4.8, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Outlier Tunnel Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35969 + s,
          posX: -11.4, posY: -0.40, posZ: 2.6, yawDeg: -20, width: 3.1, height: 5.2, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Outlier Tunnel Reef Massif',
          combineMode: 'union', stoneTone: 'limestone', seed: 35981 + s,
          posX: 11.4, posY: 0.0, posZ: 2.2, yawDeg: 22, width: 6.6, height: 4.9, length: 5.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Outlier Tunnel Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 35993 + s,
          posX: 11.4, posY: -0.40, posZ: 2.2, yawDeg: 20, width: 3.1, height: 5.4, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 35997, simDriven: false } },
        { id: 'w5-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.66, basalNotchDepth: 0.50, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 35999, simDriven: false } }
      ];
      return doc;
    }
  ]
};
