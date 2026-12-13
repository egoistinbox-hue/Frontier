import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator
} from './catalogHelpers.js';

export const WIDE_VARIANTS_01_08 = {
  // 01 · Drained Pillow-Lava Tube Flow (V6–V10 Wide Spread)
  'noaa-pillow-lava-tubes': [
    // V6 (W1): Twin separated pillow-lava mounds flanking a wide seafloor lava channel
    (s0) => {
      const s = s0 % 97;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Drained Pillow Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 10501 + s,
          width: 3.4, height: 3.0, length: 3.6, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10513 + s, splinePreset: 'arc',
            knots: [{ x: -10.5, y: 0.0, z: 2.2, scale: 0.92 }, { x: -7.5, y: 0.25, z: -0.8, scale: 1.08 }, { x: -4.4, y: 0.0, z: 1.8, scale: 0.94 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Drained Pillow Mound',
          combineMode: 'union', stoneTone: 'obsidian', seed: 10529 + s,
          width: 3.6, height: 3.3, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10541 + s, splinePreset: 'arc',
            knots: [{ x: 4.4, y: 0.0, z: -1.4, scale: 0.96 }, { x: 7.6, y: 0.3, z: 0.6, scale: 1.12 }, { x: 10.6, y: 0.0, z: -2.0, scale: 0.90 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Tube Drain Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'obsidian', seed: 10559 + s,
          posX: 7.6, posY: -0.25, posZ: 1.4, yawDeg: 14, width: 2.3, height: 3.4, length: 5.2, boulderStyle: 'rounded', roundness: 0.52, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Channel Floor Pillow Lobes',
          combineMode: 'union', stoneTone: 'basalt', seed: 10573 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.65, height: 1.05, length: 1.55, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 20.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.78, scaleMin: 0.70, scaleMax: 1.45, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.76, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 10589, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding chain of 3 stepped pillow-lava lobes marching across a 26m seabed slope
    (s0) => {
      const s = s0 % 97;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Upper West Tube Cascade',
          combineMode: 'union', stoneTone: 'basalt', seed: 10601 + s,
          width: 3.5, height: 3.6, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.5, y: 0.2, z: -3.8, scale: 1.08 }, { x: -8.2, y: 0.0, z: -1.6, scale: 0.96 }, { x: -5.5, y: 0.0, z: 0.6, scale: 0.88 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Pillow Bridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 10627 + s,
          width: 3.4, height: 3.1, length: 3.6, boulderStyle: 'pillow_lobe', roundness: 0.60, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10639 + s, splinePreset: 'arc',
            knots: [{ x: -2.2, y: 0.0, z: 2.0, scale: 0.92 }, { x: 0.6, y: 0.25, z: 0.0, scale: 1.10 }, { x: 3.4, y: 0.0, z: 1.8, scale: 0.94 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Terminus Pillow Cluster',
          combineMode: 'union', stoneTone: 'basalt', seed: 10651 + s,
          posX: 9.2, posY: 0.0, posZ: -1.4, yawDeg: 22, width: 5.6, height: 2.8, length: 4.8,
          boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        }),
        createRock2Layer('small_rock', {
          name: 'Pillow Flow Front Lobes',
          combineMode: 'union', stoneTone: 'basalt', seed: 10667 + s,
          posX: 0.0, posY: 0.0, posZ: 1.5, width: 1.7, height: 1.1, length: 1.6, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 23.0, scatterLength: 11.0, minSpacing: 1.8, shapeVariety: 0.80, scaleMin: 0.68, scaleMax: 1.45, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 10683, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Wide semicircular volcanic pillow-tube caldera arc around an open basaltic basin
    (s0) => {
      const s = s0 % 97;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Caldera Rim Pillow Arc',
          combineMode: 'union', stoneTone: 'basalt', seed: 10701 + s,
          width: 3.6, height: 3.4, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10713 + s, splinePreset: 'arc',
            knots: [
              { x: -11.8, y: 0.0, z: 3.8, scale: 0.92 },
              { x: -6.8, y: 0.2, z: -3.2, scale: 1.08 },
              { x: 0.0, y: 0.3, z: -5.4, scale: 1.15 },
              { x: 6.8, y: 0.2, z: -3.2, scale: 1.08 },
              { x: 11.8, y: 0.0, z: 3.8, scale: 0.92 }
            ],
            count: 14, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Caldera Rim Drain Gate',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'obsidian', seed: 10729 + s,
          posX: 0.0, posY: -0.25, posZ: -5.2, yawDeg: 4, width: 3.2, height: 3.8, length: 6.2, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Basin Center Breakout Tumulus',
          combineMode: 'union', stoneTone: 'obsidian', seed: 10741 + s,
          posX: -0.6, posY: 0.0, posZ: 2.6, yawDeg: -16, width: 4.8, height: 2.5, length: 4.2,
          boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92
        }),
        createRock2Layer('small_rock', {
          name: 'Caldera Basin Pillow Buds',
          combineMode: 'union', stoneTone: 'basalt', seed: 10757 + s,
          posX: 0.0, posY: 0.0, posZ: 1.0, width: 1.65, height: 1.05, length: 1.55, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 14.0, minSpacing: 1.9, shapeVariety: 0.80, scaleMin: 0.70, scaleMax: 1.50, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 10771, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed field of 5 separate pillow-lava tumulus vents & satellite mounds
    (s0) => {
      const s = s0 % 97;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Dispersed Pillow Tumulus Array',
          combineMode: 'union', stoneTone: 'basalt', seed: 10801 + s,
          width: 4.8, height: 3.1, length: 4.4, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 10813 + s, count: 6, scatterWidth: 24.0, scatterLength: 16.0, minSpacing: 5.2,
            shapeVariety: 0.76, scaleMin: 0.78, scaleMax: 1.32, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Pillow Vent Ridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 10831 + s,
          width: 3.4, height: 3.5, length: 3.6, boulderStyle: 'pillow_lobe', roundness: 0.60, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10843 + s, splinePreset: 'arc',
            knots: [{ x: -4.4, y: 0.0, z: 1.4, scale: 0.94 }, { x: 0.0, y: 0.25, z: -0.8, scale: 1.12 }, { x: 4.4, y: 0.0, z: 1.2, scale: 0.94 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Inter-Tumulus Pillow Cobbles',
          combineMode: 'union', stoneTone: 'basalt', seed: 10859 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.65, height: 1.05, length: 1.55, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 17.0, minSpacing: 2.0, shapeVariety: 0.80, scaleMin: 0.70, scaleMax: 1.45, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 10873, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental radial pillow-lava delta complex — central ridge feeding 3 branching tube arms & outer buds
    (s0) => {
      const s = s0 % 97;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Branching Lava Tube Arm',
          combineMode: 'union', stoneTone: 'basalt', seed: 10901 + s,
          width: 3.6, height: 3.4, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10913 + s, splinePreset: 'scurve',
            knots: [{ x: -1.8, y: 0.25, z: -4.2, scale: 1.14 }, { x: -6.8, y: 0.1, z: -0.6, scale: 1.02 }, { x: -12.6, y: 0.0, z: 4.4, scale: 0.88 }],
            count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Branching Lava Tube Arm',
          combineMode: 'smooth_union', blendRadius: 0.45, stoneTone: 'obsidian', seed: 10927 + s,
          width: 3.6, height: 3.5, length: 3.8, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 10939 + s, splinePreset: 'scurve',
            knots: [{ x: 1.8, y: 0.25, z: -4.2, scale: 1.14 }, { x: 6.8, y: 0.1, z: -0.4, scale: 1.02 }, { x: 12.8, y: 0.0, z: 4.0, scale: 0.88 }],
            count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Drained Pillow Escarpment',
          combineMode: 'smooth_union', blendRadius: 0.45, stoneTone: 'basalt', seed: 10951 + s,
          posX: 0.0, posY: 0.0, posZ: -4.6, yawDeg: 4, width: 7.4, height: 4.4, length: 5.0,
          boulderStyle: 'pillow_lobe', roundness: 0.60, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Tube Drain Mouth',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'obsidian', seed: 10963 + s,
          posX: 0.0, posY: -0.35, posZ: -2.6, yawDeg: 4, width: 3.0, height: 4.0, length: 5.8, boulderStyle: 'rounded', roundness: 0.54, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Detached Toe Pillow Islands',
          combineMode: 'union', stoneTone: 'obsidian', seed: 10979 + s,
          width: 4.0, height: 2.5, length: 3.6, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 10987 + s, count: 4, scatterWidth: 24.0, scatterLength: 10.0, minSpacing: 5.2,
            shapeVariety: 0.72, scaleMin: 0.78, scaleMax: 1.25, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-pillow-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.80, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 10993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 02 · Fractured Basalt Rift Fissure (V6–V10 Wide Spread)
  'noaa-basalt-rift-wall': [
    // V6 (W1): Broad twin-wall volcanic graben flanking a wide 6m rift valley
    (s0) => {
      const s = s0 % 89;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Horst Basalt Scarp',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12501 + s,
          posX: -7.4, posY: 0.0, posZ: 0.4, yawDeg: -14, width: 6.2, height: 4.6, length: 9.8, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'East Horst Basalt Scarp',
          combineMode: 'union', stoneTone: 'basalt', seed: 12517 + s,
          posX: 7.4, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 6.4, height: 4.3, length: 9.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'Graben Floor Fault Wedges',
          combineMode: 'union', stoneTone: 'cobble', seed: 12533 + s,
          posX: 0.2, posY: 0.0, posZ: 0.0, width: 2.2, height: 1.4, length: 2.0, boulderStyle: 'angular', roundness: 0.18, flatBottom: 0.90,
          generator: createRock2Generator('scatter', { count: 6, scatterWidth: 7.5, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.84, scaleMin: 0.70, scaleMax: 1.35, uniqueSeeds: 1 })
        }),
        createRock2Layer('split_fault', {
          name: 'Conjugate Rift Shear Planes',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 1.8, originZ: 0.0, strikeYawDeg: 8, dipPitchDeg: 28, planeCount: 3, spacing: 3.4, spacingJitter: 0.25,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.05, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.08, seed: 12549 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.44, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 12561, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Diagonal stepped rift-zone chain of 4 en-echelon faulted basalt blocks
    (s0) => {
      const s = s0 % 89;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'En-Echelon Faulted Basalt Scarps',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12601 + s,
          width: 4.8, height: 4.0, length: 5.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.15, flatBottom: 0.94,
          generator: createRock2Generator('array', {
            seed: 12613 + s, arrayMode: 'line', startX: -10.5, startY: 0.0, startZ: 3.8, endX: 10.5, endY: 0.0, endZ: -3.8,
            countX: 4, spacingJitter: 0.18, lateralJitter: 1.2, heightVariation: 0.28, scaleMin: 0.82, scaleMax: 1.18, yawJitterDeg: 28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('split_fault', {
          name: 'Oblique Transform Fault Cut',
          splitMode: 'parallel_family', stoneTone: 'basalt',
          originX: 0.0, originY: 1.6, originZ: 0.0, strikeYawDeg: -24, dipPitchDeg: 24, planeCount: 3, spacing: 3.6,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.05, normalHeave: 0.05, strikeSlip: 0.12, dipSlip: 0.08, seed: 12629 + s
        }),
        createRock2Layer('small_rock', {
          name: 'Fault Line Scree Apron',
          combineMode: 'union', stoneTone: 'cobble', seed: 12641 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.85, length: 1.25, clastStyle: 'angular', roundness: 0.16,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 14.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.44, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 12653, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Wide semicircular rift-caldera fault walls enclosing a fractured basin
    (s0) => {
      const s = s0 % 89;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Rift Ring Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12701 + s,
          posX: -9.0, posY: 0.0, posZ: -1.6, yawDeg: -38, width: 5.4, height: 4.5, length: 9.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'North Back Rift Wall',
          combineMode: 'union', stoneTone: 'basalt', seed: 12713 + s,
          posX: 0.0, posY: 0.0, posZ: -6.2, yawDeg: 4, width: 9.8, height: 4.8, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'East Rift Ring Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12727 + s,
          posX: 9.2, posY: 0.0, posZ: -1.4, yawDeg: 40, width: 5.4, height: 4.4, length: 9.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'Basin Floor Horst Blocks',
          combineMode: 'union', stoneTone: 'cobble', seed: 12741 + s,
          posX: 0.0, posY: 0.0, posZ: 2.2, width: 2.8, height: 1.7, length: 2.4, boulderStyle: 'angular', roundness: 0.18, flatBottom: 0.92,
          generator: createRock2Generator('scatter', { count: 5, scatterWidth: 12.0, scatterLength: 8.0, minSpacing: 2.6, shapeVariety: 0.85, scaleMin: 0.72, scaleMax: 1.32, uniqueSeeds: 1 })
        }),
        createRock2Layer('split_fault', {
          name: 'Radial Ring Fault Planes',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.0, originZ: -1.5, strikeYawDeg: 18, dipPitchDeg: 22, planeCount: 3, spacing: 4.2,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.05, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.08, seed: 12757 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.46, strataFreq: 5.0, cragRoughness: 0.76, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 12769, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Broad shattered rift field of 6 horst mesas & graben ridges
    (s0) => {
      const s = s0 % 89;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Shattered Horst Mesa Field',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12801 + s,
          width: 4.8, height: 3.9, length: 4.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.10, batterTaper: 0.16, flatBottom: 0.94,
          generator: createRock2Generator('scatter', {
            seed: 12817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.4,
            shapeVariety: 0.80, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('split_fault', {
          name: 'Rift Field Shear System',
          splitMode: 'parallel_family', stoneTone: 'basalt',
          originX: 0.0, originY: 1.6, originZ: 0.0, strikeYawDeg: -12, dipPitchDeg: 26, planeCount: 4, spacing: 4.0,
          macroWavinessAmp: 0.10, microJaggednessAmp: 0.02, crackGapWidth: 0.16, lipChamfer: 0.05, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.08, seed: 12833 + s
        }),
        createRock2Layer('small_rock', {
          name: 'Inter-Horst Graben Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 12849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.88, length: 1.3, clastStyle: 'angular', roundness: 0.16,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.46, strataFreq: 5.0, cragRoughness: 0.76, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 12863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-corridor triple-horst rift complex spanning a wide abyssal sector
    (s0) => {
      const s = s0 % 89;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Abyssal Rift Escarpment',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12901 + s,
          posX: -10.8, posY: 0.0, posZ: 0.6, yawDeg: -12, width: 5.8, height: 5.2, length: 12.6, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'Central Raised Horst Citadel',
          combineMode: 'union', stoneTone: 'basalt', seed: 12917 + s,
          posX: 0.0, posY: 0.0, posZ: -1.4, yawDeg: 6, width: 6.0, height: 5.8, length: 9.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'East Abyssal Rift Escarpment',
          combineMode: 'union', stoneTone: 'obsidian', seed: 12933 + s,
          posX: 10.8, posY: 0.0, posZ: -0.6, yawDeg: 14, width: 5.8, height: 5.0, length: 12.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.10, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('split_fault', {
          name: 'Twin Gorge Conjugate Faults',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.1, originZ: 0.0, strikeYawDeg: 10, dipPitchDeg: 24, planeCount: 4, spacing: 4.5,
          macroWavinessAmp: 0.11, microJaggednessAmp: 0.02, crackGapWidth: 0.18, lipChamfer: 0.05, normalHeave: 0.06, strikeSlip: 0.12, dipSlip: 0.08, seed: 12949 + s
        }),
        createRock2Layer('small_rock', {
          name: 'Twin Rift Corridor Scree',
          combineMode: 'union', stoneTone: 'cobble', seed: 12967 + s,
          posX: 0.0, posY: 0.0, posZ: 1.0, width: 1.5, height: 0.9, length: 1.35, clastStyle: 'angular', roundness: 0.16,
          generator: createRock2Generator('scatter', { count: 18, scatterWidth: 26.0, scatterLength: 16.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.40, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-rift-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.48, strataFreq: 5.0, cragRoughness: 0.78, microGrain: 0.52, edgeSoften: 0.025, strataTiltDeg: 8, patinaStrength: 0.56, seed: 12983, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 03 · Submerged Columnar Basalt Reef (V6–V10 Wide Spread)
  'underwater-columnar-basalt-reef': [
    // V6 (W1): Twin separated hexagonal basalt islands flanking a surge passage
    (s0) => {
      const s = s0 % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'West Hexagonal Basalt Islet',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.8, width: 1.35, height: 5.8, length: 1.35,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13513 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 5, terraceDrop: 0.65,
            radialLeanDeg: 3.5, heightVariation: 0.30, scaleVariation: 0.10, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'East Hexagonal Basalt Islet',
          combineMode: 'union', stoneTone: 'basalt', seed: 13529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.8, width: 1.35, height: 6.4, length: 1.35,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13541 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.14, terraceSteps: 5, terraceDrop: 0.68,
            radialLeanDeg: 4.0, heightVariation: 0.32, scaleVariation: 0.10, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Channel Floor Broken Stumps',
          combineMode: 'union', stoneTone: 'cobble', seed: 13557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.25, height: 1.6, length: 1.25,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04,
          generator: createRock2Generator('scatter', { count: 7, scatterWidth: 9.0, scatterLength: 8.0, minSpacing: 1.8, shapeVariety: 0.70, scaleMin: 0.72, scaleMax: 1.25, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 13571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 3-cluster diagonal columnar basalt reef archipelago
    (s0) => {
      const s = s0 % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'South-West Basalt Headland',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13601 + s,
          posX: -9.5, posY: 0.0, posZ: 3.2, width: 1.32, height: 5.6, length: 1.32,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13613 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.10, terraceSteps: 5, terraceDrop: 0.62, radialLeanDeg: 3.5, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Central Colonnade Causeway',
          combineMode: 'union', stoneTone: 'basalt', seed: 13627 + s,
          width: 1.30, height: 6.2, length: 1.30,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13639 + s, arrayMode: 'colonnade_wall', startX: -3.8, startY: 0.0, startZ: 1.0, endX: 3.8, endY: 0.0, endZ: -1.2,
            countX: 7, colonnadeRanks: 2, cellSpacing: 1.06, terraceSteps: 5, terraceDrop: 0.66, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'North-East Basalt Stack',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13651 + s,
          posX: 9.6, posY: 0.0, posZ: -3.0, width: 1.36, height: 7.0, length: 1.36,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13667 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.32, yawJitterDeg: 18, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 13681, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Broad semicircular basalt organ-pipe amphitheater enclosing a sandy arena
    (s0) => {
      const s = s0 % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Semicircular Basalt Organ Amphitheater',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13701 + s,
          width: 1.45, height: 6.4, length: 1.45,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13717 + s, arrayMode: 'radial', radialCount: 16, ringRadius: 10.2, arcAngleDeg: 220, faceCenter: 1,
            terraceSteps: 6, terraceDrop: 0.68, heightVariation: 0.34, scaleVariation: 0.18, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'West & East Wing Clusters',
          combineMode: 'union', stoneTone: 'basalt', seed: 13733 + s,
          posX: -8.6, posY: 0.0, posZ: 2.2, width: 1.32, height: 4.4, length: 1.32,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04,
          generator: createRock2Generator('array', {
            seed: 13747 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.10, terraceSteps: 4, terraceDrop: 0.6, heightVariation: 0.28, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Central Arena Stepping-Stone Drums',
          combineMode: 'union', stoneTone: 'cobble', seed: 13763 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.30, height: 1.8, length: 1.30,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04,
          generator: createRock2Generator('scatter', { count: 9, scatterWidth: 14.0, scatterLength: 10.0, minSpacing: 2.0, shapeVariety: 0.72, scaleMin: 0.72, scaleMax: 1.25, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 13777, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 5 basalt colonnade islets & sunken hex pavement
    (s0) => {
      const s = s0 % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Dispersed Hex Basalt Sea-Stack Field',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13801 + s,
          width: 1.55, height: 5.8, length: 1.55,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 13819 + s, count: 14, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 2.8,
            shapeVariety: 0.76, scaleMin: 0.75, scaleMax: 1.45, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'North-Center Organ Citadel',
          combineMode: 'union', stoneTone: 'basalt', seed: 13837 + s,
          posX: 0.0, posY: 0.0, posZ: -3.2, width: 1.38, height: 6.8, length: 1.38,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13853 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.66, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.30, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 13871, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-island basalt colonnade complex spanning 38m
    (s0) => {
      const s = s0 % 79;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'West Colonnade Bastion',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13901 + s,
          posX: -10.2, posY: 0.0, posZ: 1.6, width: 1.42, height: 6.6, length: 1.42,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13913 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.14, terraceSteps: 6, terraceDrop: 0.68, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Central Grand Colonnade Wall',
          combineMode: 'union', stoneTone: 'basalt', seed: 13929 + s,
          width: 1.45, height: 7.4, length: 1.45,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13941 + s, arrayMode: 'colonnade_wall', startX: -5.2, startY: 0.0, startZ: -3.6, endX: 5.2, endY: 0.0, endZ: -2.6,
            countX: 9, colonnadeRanks: 3, cellSpacing: 1.08, terraceSteps: 6, terraceDrop: 0.70, radialLeanDeg: 4.5, heightVariation: 0.32, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'East Colonnade Bastion',
          combineMode: 'union', stoneTone: 'obsidian', seed: 13957 + s,
          posX: 10.4, posY: 0.0, posZ: 1.4, width: 1.42, height: 6.4, length: 1.42,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04, capTilt: 0.14,
          generator: createRock2Generator('array', {
            seed: 13971 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.14, terraceSteps: 6, terraceDrop: 0.66, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Fore-Reef Basalt Pavement Stumps',
          combineMode: 'union', stoneTone: 'cobble', seed: 13987 + s,
          posX: 0.0, posY: 0.0, posZ: 3.4, width: 1.35, height: 1.9, length: 1.35,
          basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.04,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 2.0, shapeVariety: 0.74, scaleMin: 0.72, scaleMax: 1.30, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-basalt-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.32, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 13997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 04 · Craggy Reef Swim-Through Arch (V6–V10 Wide Spread)
  'karst-reef-swim-through-arch': [
    // V6 (W1): Twin separated limestone swim-through arches flanking a broad reef channel
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Limestone Swim-Through Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14501 + s,
          width: 3.1, height: 3.6, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14513 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -11.4, y: 0.0, z: 0.6, scale: 1.05 }, { x: -9.0, y: 3.4, z: 0.0, scale: 0.90 }, { x: -6.2, y: 3.3, z: -0.2, scale: 0.90 }, { x: -4.0, y: 0.0, z: 0.4, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.48, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Limestone Swim-Through Arch',
          combineMode: 'union', stoneTone: 'limestone', seed: 14529 + s,
          width: 3.2, height: 3.8, length: 3.5, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14541 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 4.0, y: 0.0, z: -0.4, scale: 1.05 }, { x: 6.4, y: 3.6, z: 0.2, scale: 0.90 }, { x: 9.2, y: 3.5, z: 0.0, scale: 0.90 }, { x: 11.6, y: 0.0, z: -0.8, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.48, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Reef Channel Cobbles',
          combineMode: 'union', stoneTone: 'limestone', seed: 14557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.2, height: 0.72, length: 1.1, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.6, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.46, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.48, seed: 14571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding 3-span limestone reef viaduct marching diagonally across 28m
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Reef Arch Span',
          combineMode: 'union', stoneTone: 'cobble', seed: 14601 + s,
          width: 3.2, height: 3.6, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14613 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -12.0, y: 0.0, z: 3.2, scale: 1.05 }, { x: -9.5, y: 3.4, z: 2.0, scale: 0.90 }, { x: -7.0, y: 3.3, z: 1.2, scale: 0.90 }, { x: -4.6, y: 0.0, z: 0.4, scale: 1.06 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Central Reef Arch Span',
          combineMode: 'smooth_union', blendRadius: 0.35, stoneTone: 'limestone', seed: 14627 + s,
          width: 3.3, height: 4.1, length: 3.5, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14639 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -4.4, y: 0.0, z: 0.4, scale: 1.06 }, { x: -1.6, y: 4.0, z: -0.4, scale: 0.92 }, { x: 1.6, y: 3.9, z: -0.4, scale: 0.92 }, { x: 4.4, y: 0.0, z: -1.0, scale: 1.06 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Sea-Stack Sentinel',
          combineMode: 'union', stoneTone: 'cobble', seed: 14651 + s,
          posX: 10.2, posY: 0.0, posZ: -2.8, yawDeg: 18, width: 4.6, height: 4.8, length: 4.2, boulderStyle: 'angular', roundness: 0.20, flatBottom: 0.92
        }),
        createRock2Layer('small_rock', {
          name: 'Viaduct Base Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 14669 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.25, height: 0.72, length: 1.15, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.6, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.46, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.48, seed: 14681, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Wide semicircular reef-arch amphitheater with 3 gateway portals around an open lagoon
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Lagoon Gateway Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14701 + s,
          width: 3.1, height: 3.7, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14713 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -11.8, y: 0.0, z: 3.6, scale: 1.05 }, { x: -10.2, y: 3.6, z: 0.8, scale: 0.90 }, { x: -8.2, y: 3.5, z: -1.6, scale: 0.90 }, { x: -6.2, y: 0.0, z: -3.6, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'North Crown Reef Arch',
          combineMode: 'union', stoneTone: 'limestone', seed: 14729 + s,
          width: 3.3, height: 4.2, length: 3.6, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14741 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -3.8, y: 0.0, z: -4.8, scale: 1.06 }, { x: -1.2, y: 4.2, z: -5.4, scale: 0.92 }, { x: 1.4, y: 4.1, z: -5.4, scale: 0.92 }, { x: 4.0, y: 0.0, z: -4.8, scale: 1.06 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.48, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Lagoon Gateway Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14757 + s,
          width: 3.1, height: 3.7, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14769 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 6.2, y: 0.0, z: -3.4, scale: 1.05 }, { x: 8.4, y: 3.6, z: -1.4, scale: 0.90 }, { x: 10.4, y: 3.5, z: 1.0, scale: 0.90 }, { x: 11.8, y: 0.0, z: 3.8, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.46, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.48, seed: 14783, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Scattered field of 4 independent karst swim-through arches & buttress islets
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'North-West Outer Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14801 + s,
          width: 2.9, height: 3.4, length: 3.2, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14811 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -11.5, y: 0.0, z: -3.2, scale: 1.04 }, { x: -9.5, y: 3.3, z: -3.6, scale: 0.90 }, { x: -7.5, y: 3.2, z: -3.8, scale: 0.90 }, { x: -5.6, y: 0.0, z: -4.2, scale: 1.04 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'South-Center Main Reef Arch',
          combineMode: 'union', stoneTone: 'limestone', seed: 14823 + s,
          width: 3.3, height: 4.1, length: 3.6, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14833 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -3.4, y: 0.0, z: 3.8, scale: 1.06 }, { x: -1.0, y: 4.0, z: 2.8, scale: 0.92 }, { x: 1.6, y: 3.9, z: 2.6, scale: 0.92 }, { x: 4.0, y: 0.0, z: 3.4, scale: 1.06 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.48, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'North-East Outer Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14847 + s,
          width: 3.0, height: 3.6, length: 3.3, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14857 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 5.8, y: 0.0, z: -3.8, scale: 1.04 }, { x: 8.0, y: 3.5, z: -2.8, scale: 0.90 }, { x: 10.2, y: 3.4, z: -2.0, scale: 0.90 }, { x: 12.2, y: 0.0, z: -1.0, scale: 1.04 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Arch Field Rubble',
          combineMode: 'union', stoneTone: 'limestone', seed: 14873 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.3, height: 0.78, length: 1.2, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 16.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.46, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.48, seed: 14887, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental twin-tier reef aqueduct & detached sea-stack arch complex
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Central Grand Aqueduct Span',
          combineMode: 'union', stoneTone: 'limestone', seed: 14901 + s,
          width: 3.8, height: 4.8, length: 4.0, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14913 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -5.6, y: 0.0, z: -1.4, scale: 1.08 }, { x: -2.0, y: 5.0, z: -2.0, scale: 0.94 }, { x: 2.0, y: 4.9, z: -2.0, scale: 0.94 }, { x: 5.6, y: 0.0, z: -1.4, scale: 1.08 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.50, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Flanking Reef Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14929 + s,
          width: 3.1, height: 3.6, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14941 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -13.0, y: 0.0, z: 3.4, scale: 1.05 }, { x: -10.8, y: 3.5, z: 2.4, scale: 0.90 }, { x: -8.6, y: 3.4, z: 1.6, scale: 0.90 }, { x: -6.8, y: 0.0, z: 1.0, scale: 1.05 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Flanking Reef Arch',
          combineMode: 'union', stoneTone: 'cobble', seed: 14957 + s,
          width: 3.1, height: 3.7, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 14969 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 6.8, y: 0.0, z: 1.0, scale: 1.05 }, { x: 8.8, y: 3.6, z: 1.8, scale: 0.90 }, { x: 11.0, y: 3.5, z: 2.6, scale: 0.90 }, { x: 13.0, y: 0.0, z: 3.6, scale: 1.05 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Grand Reef Arch Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 14983 + s,
          posX: 0.0, posY: 0.0, posZ: 1.6, width: 1.35, height: 0.80, length: 1.25, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-arch-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.46, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.48, seed: 14993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 05 · Submarine Tectonic Gorge (V6–V10 Wide Spread)
  'silfra-submarine-canyon': [
    // V6 (W1): Wide twin-scarp submarine canyon with broad 6m navigable seabed alley
    (s0) => {
      const s = s0 % 71;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Tectonic Gorge Escarpment',
          combineMode: 'union', stoneTone: 'limestone', seed: 15501 + s,
          width: 4.8, height: 4.5, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 15513 + s, splinePreset: 'scurve',
            knots: [{ x: -8.6, y: 0.0, z: 5.8, scale: 0.96 }, { x: -6.8, y: 0.1, z: 0.0, scale: 1.08 }, { x: -7.8, y: 0.0, z: -5.8, scale: 0.98 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.60, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('cliff_block', {
          name: 'East Tectonic Gorge Escarpment',
          combineMode: 'union', stoneTone: 'cobble', seed: 15529 + s,
          width: 4.8, height: 4.3, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 15541 + s, splinePreset: 'scurve',
            knots: [{ x: 8.6, y: 0.0, z: -5.8, scale: 0.96 }, { x: 6.8, y: 0.1, z: 0.0, scale: 1.08 }, { x: 7.8, y: 0.0, z: 5.8, scale: 0.98 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.60, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Gorge Floor Wedged Boulders',
          combineMode: 'union', stoneTone: 'basalt', seed: 15557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 2.3, height: 1.45, length: 2.1, boulderStyle: 'angular', roundness: 0.20, flatBottom: 0.90,
          generator: createRock2Generator('scatter', { count: 7, scatterWidth: 8.0, scatterLength: 12.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.72, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-gorge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.52, seed: 15571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding S-gorge canyon stretching diagonally across 27m
    (s0) => {
      const s = s0 % 71;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'North-West Winding Canyon Wall',
          combineMode: 'union', stoneTone: 'limestone', seed: 15601 + s,
          width: 4.6, height: 4.4, length: 4.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 15613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.4, y: 0.0, z: 3.4, scale: 0.96 }, { x: -4.2, y: 0.1, z: -2.2, scale: 1.08 }, { x: 3.6, y: 0.1, z: -4.6, scale: 1.04 }, { x: 10.8, y: 0.0, z: -5.4, scale: 0.94 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.60, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('cliff_block', {
          name: 'South-East Winding Canyon Wall',
          combineMode: 'union', stoneTone: 'cobble', seed: 15629 + s,
          width: 4.6, height: 4.2, length: 4.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 15641 + s, splinePreset: 'scurve',
            knots: [{ x: -10.4, y: 0.0, z: 7.4, scale: 0.92 }, { x: -3.2, y: 0.1, z: 3.6, scale: 1.06 }, { x: 4.4, y: 0.1, z: 1.4, scale: 1.06 }, { x: 11.4, y: 0.0, z: -0.2, scale: 0.96 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.60, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Canyon Channel Rubble',
          combineMode: 'union', stoneTone: 'basalt', seed: 15659 + s,
          posX: 0.0, posY: 0.0, posZ: 1.0, width: 1.35, height: 0.80, length: 1.25, clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.62, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-gorge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.52, seed: 15673, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Branching Y-canyon confluence with 3 opposing stepped limestone bluff sectors
    (s0) => {
      const s = s0 % 71;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Gorge Bluff Sector',
          combineMode: 'union', stoneTone: 'limestone', seed: 15701 + s,
          posX: -8.8, posY: 0.0, posZ: -0.6, yawDeg: -22, width: 5.6, height: 4.8, length: 10.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'East Gorge Bluff Sector',
          combineMode: 'union', stoneTone: 'cobble', seed: 15717 + s,
          posX: 8.8, posY: 0.0, posZ: -0.6, yawDeg: 22, width: 5.6, height: 4.6, length: 10.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'North-Center Canyon Spur Wedge',
          combineMode: 'union', stoneTone: 'limestone', seed: 15733 + s,
          posX: 0.0, posY: 0.0, posZ: -4.8, yawDeg: 4, width: 5.2, height: 4.4, length: 6.0, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
        }),
        createRock2Layer('small_rock', {
          name: 'Y-Confluence Scree',
          combineMode: 'union', stoneTone: 'basalt', seed: 15749 + s,
          posX: 0.0, posY: 0.0, posZ: 2.2, width: 1.45, height: 0.85, length: 1.35, clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 20.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-gorge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.52, seed: 15763, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed canyon-mesa labyrinth of 6 stepped tectonic blocks
    (s0) => {
      const s = s0 % 71;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Tectonic Canyon Mesa Field',
          combineMode: 'union', stoneTone: 'limestone', seed: 15801 + s,
          width: 5.0, height: 4.2, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.16, flatBottom: 0.94,
          generator: createRock2Generator('scatter', {
            seed: 15817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.6,
            shapeVariety: 0.80, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('split_fault', {
          name: 'Labyrinth Canyon Shear',
          splitMode: 'parallel_family', stoneTone: 'cobble',
          originX: 0.0, originY: 1.8, originZ: 0.0, strikeYawDeg: 14, dipPitchDeg: 18, planeCount: 3, spacing: 4.8,
          macroWavinessAmp: 0.09, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.045, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 15833 + s
        }),
        createRock2Layer('small_rock', {
          name: 'Labyrinth Floor Talus',
          combineMode: 'union', stoneTone: 'basalt', seed: 15849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.85, length: 1.3, clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-gorge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.52, seed: 15863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental double-gorge canyon system (4 parallel stepped limestone walls + 3 alleys)
    (s0) => {
      const s = s0 % 71;
      const doc = createDefaultRock2Document('stack-split-fault-canyon');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Outer West Canyon Wall',
          combineMode: 'union', stoneTone: 'limestone', seed: 15901 + s,
          posX: -11.4, posY: 0.0, posZ: 0.4, yawDeg: -8, width: 4.6, height: 4.8, length: 13.0, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.15, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'Inner West Canyon Spine',
          combineMode: 'union', stoneTone: 'cobble', seed: 15917 + s,
          posX: -3.8, posY: 0.0, posZ: -1.0, yawDeg: 5, width: 4.2, height: 5.4, length: 11.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.15, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'Inner East Canyon Spine',
          combineMode: 'union', stoneTone: 'limestone', seed: 15933 + s,
          posX: 4.0, posY: 0.0, posZ: 1.0, yawDeg: -6, width: 4.2, height: 5.2, length: 11.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.15, flatBottom: 0.94
        }),
        createRock2Layer('cliff_block', {
          name: 'Outer East Canyon Wall',
          combineMode: 'union', stoneTone: 'cobble', seed: 15949 + s,
          posX: 11.4, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 4.6, height: 4.6, length: 12.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.14, batterTaper: 0.15, flatBottom: 0.94
        }),
        createRock2Layer('small_rock', {
          name: 'Triple-Gorge Floor Cobbles',
          combineMode: 'union', stoneTone: 'basalt', seed: 15967 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.85, length: 1.35, clastStyle: 'angular', roundness: 0.22,
          generator: createRock2Generator('scatter', { count: 18, scatterWidth: 26.0, scatterLength: 16.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-gorge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 8, patinaStrength: 0.52, seed: 15983, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 06 · Undercut Carbonate Reef Shelf (V6–V10 Wide Spread)
  'undercut-reef-overhang': [
    // V6 (W1): Twin separated undercut limestone reef tables flanking a sandy bay
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Undercut Reef Pedestal',
          combineMode: 'union', stoneTone: 'cobble', seed: 16501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -12, width: 5.2, height: 3.4, length: 4.8, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.10, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'West Cantilever Reef Visor',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 16513 + s,
          posX: -6.8, posY: 2.8, posZ: 1.6, yawDeg: -8, width: 7.4, height: 1.25, length: 6.0, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'East Undercut Reef Pedestal',
          combineMode: 'union', stoneTone: 'cobble', seed: 16529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 5.4, height: 3.7, length: 5.0, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.10, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'East Cantilever Reef Visor',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 16541 + s,
          posX: 6.8, posY: 3.1, posZ: 1.0, yawDeg: 10, width: 7.6, height: 1.35, length: 6.2, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18
        }),
        createRock2Layer('small_rock', {
          name: 'Reef Bay Fallen Slabs',
          combineMode: 'union', stoneTone: 'limestone', seed: 16557 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4, width: 1.4, height: 0.72, length: 1.25, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 22.0, scatterLength: 11.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.68, basalNotchDepth: 0.62, basalNotchHeight: 0.26, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 16571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Cascading chain of 3 stepped reef-shelf overhangs spanning 27m
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Shelf Pillar',
          combineMode: 'union', stoneTone: 'cobble', seed: 16601 + s,
          posX: -9.8, posY: 0.0, posZ: 2.2, yawDeg: -14, width: 4.4, height: 3.0, length: 4.2, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'West Overhang Visor',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16613 + s,
          posX: -9.4, posY: 2.5, posZ: 3.0, yawDeg: -10, width: 6.6, height: 1.15, length: 5.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'Central Shelf Pillar',
          combineMode: 'union', stoneTone: 'cobble', seed: 16627 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 4, width: 5.2, height: 3.8, length: 4.8, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Overhang Visor',
          combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'limestone', seed: 16639 + s,
          posX: 0.2, posY: 3.2, posZ: 1.2, yawDeg: 4, width: 7.8, height: 1.35, length: 6.0, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18
        }),
        createRock2Layer('cliff_block', {
          name: 'East Shelf Pillar',
          combineMode: 'union', stoneTone: 'cobble', seed: 16651 + s,
          posX: 9.8, posY: 0.0, posZ: -2.0, yawDeg: 18, width: 4.6, height: 4.4, length: 4.4, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'East Overhang Visor',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 16667 + s,
          posX: 9.4, posY: 3.8, posZ: -0.8, yawDeg: 14, width: 7.0, height: 1.30, length: 5.6, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.70, basalNotchDepth: 0.64, basalNotchHeight: 0.26, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 16681, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Broad semicircular overhanging reef-alcove atoll framing a lagoon floor
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Crescent Atoll Reef Wall',
          combineMode: 'union', stoneTone: 'cobble', seed: 16701 + s,
          width: 4.2, height: 3.8, length: 4.4, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.10,
          generator: createRock2Generator('spline', {
            seed: 16717 + s, splinePreset: 'arc',
            knots: [
              { x: -11.4, y: 0.0, z: 3.8, scale: 0.90 },
              { x: -6.4, y: 0.1, z: -2.6, scale: 1.04 },
              { x: 0.0, y: 0.2, z: -4.8, scale: 1.12 },
              { x: 6.4, y: 0.1, z: -2.6, scale: 1.04 },
              { x: 11.4, y: 0.0, z: 3.8, scale: 0.90 }
            ],
            count: 13, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Overhanging Atoll Rim Canopy',
          combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'limestone', seed: 16733 + s,
          width: 5.4, height: 1.35, length: 5.2, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.18,
          generator: createRock2Generator('spline', {
            seed: 16747 + s, splinePreset: 'arc',
            knots: [
              { x: -11.0, y: 3.1, z: 4.2, scale: 0.88 },
              { x: -6.0, y: 3.3, z: -1.8, scale: 1.02 },
              { x: 0.0, y: 3.5, z: -3.8, scale: 1.12 },
              { x: 6.0, y: 3.3, z: -1.8, scale: 1.02 },
              { x: 11.0, y: 3.1, z: 4.2, scale: 0.88 }
            ],
            count: 11, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.50, intraBlend: 0.72, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Lagoon Center Coral Head',
          combineMode: 'union', stoneTone: 'limestone', seed: 16763 + s,
          posX: 0.4, posY: 0.0, posZ: 2.8, yawDeg: -14, width: 4.6, height: 2.2, length: 4.0, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.70, basalNotchDepth: 0.64, basalNotchHeight: 0.26, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 16779, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 undercut mushroom-table reef bommies
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Dispersed Reef Bommie Pedestals',
          combineMode: 'union', stoneTone: 'cobble', seed: 16801 + s,
          width: 3.8, height: 3.2, length: 3.6, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 16817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Dispersed Reef Table Caps',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16833 + s,
          posY: 2.6, width: 5.6, height: 1.25, length: 5.2, planShape: 'plate', dipAngleDeg: 4, roundness: 0.22,
          generator: createRock2Generator('scatter', {
            seed: 16817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Bommie Field Coral Rubble',
          combineMode: 'union', stoneTone: 'limestone', seed: 16859 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.75, length: 1.3, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 17.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.70, basalNotchDepth: 0.64, basalNotchHeight: 0.26, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 16873, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-terrace reef shelf complex + flanking outlier bommies spanning 38m
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Grand Shelf Massif',
          combineMode: 'union', stoneTone: 'cobble', seed: 16901 + s,
          posX: 0.0, posY: 0.0, posZ: -2.4, yawDeg: 4, width: 11.4, height: 4.8, length: 6.2, cliffProfile: 'stepped', roundness: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'Grand Cantilevered Canopy Terrace',
          combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'limestone', seed: 16917 + s,
          posX: 0.0, posY: 4.1, posZ: -0.6, yawDeg: 2, width: 14.2, height: 1.50, length: 8.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.20
        }),
        createRock2Layer('cliff_block', {
          name: 'West Outlier Shelf Bommie',
          combineMode: 'union', stoneTone: 'cobble', seed: 16933 + s,
          posX: -11.4, posY: 0.0, posZ: 2.6, yawDeg: -24, width: 4.4, height: 3.4, length: 4.0, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'West Outlier Shelf Cap',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16949 + s,
          posX: -11.0, posY: 2.8, posZ: 3.4, yawDeg: -20, width: 6.4, height: 1.25, length: 5.2, planShape: 'plate', dipAngleDeg: 5, roundness: 0.20
        }),
        createRock2Layer('cliff_block', {
          name: 'East Outlier Shelf Bommie',
          combineMode: 'union', stoneTone: 'cobble', seed: 16963 + s,
          posX: 11.6, posY: 0.0, posZ: 2.2, yawDeg: 24, width: 4.6, height: 3.6, length: 4.2, cliffProfile: 'stepped', roundness: 0.16, flatBottom: 0.92
        }),
        createRock2Layer('rock_slab', {
          name: 'East Outlier Shelf Cap',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 16977 + s,
          posX: 11.2, posY: 3.0, posZ: 3.0, yawDeg: 20, width: 6.6, height: 1.25, length: 5.4, planShape: 'plate', dipAngleDeg: 5, roundness: 0.20
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-shelf-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.72, basalNotchDepth: 0.66, basalNotchHeight: 0.26, cornerRound: 0.30, solutionPitting: 0.45, stainStrength: 0.50, seed: 16991, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 07 · Spur-and-Groove Reef Buttress (V6–V10 Wide Spread)
  'spur-groove-pinnacle-reef': [
    // V6 (W1): Wide twin spur-and-groove reef banks separated by a 6m deep surge channel
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'West Reef Spur Bank',
          combineMode: 'union', stoneTone: 'cobble', seed: 17501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.0, width: 6.4, height: 3.5, length: 1.7, linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.40, spineSegments: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            seed: 17513 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.4, finLengthVar: 0.28, rowStagger: 0.25, heightVariation: 0.26, yawJitterDeg: 6, uniqueSeeds: 1
          })
        }),
        createRock2Layer('linear_dike', {
          name: 'East Reef Spur Bank',
          combineMode: 'union', stoneTone: 'limestone', seed: 17529 + s,
          posX: 7.0, posY: 0.0, posZ: 0.0, width: 6.4, height: 3.7, length: 1.7, linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.40, spineSegments: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            seed: 17541 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.4, finLengthVar: 0.28, rowStagger: 0.25, heightVariation: 0.26, yawJitterDeg: 6, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West & East Channel Guard Horns',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'cobble', seed: 17557 + s,
          posX: -5.2, posY: 0.0, posZ: -1.6, width: 3.0, height: 5.8, length: 2.8, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.12
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Channel Guard Horn',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 17571 + s,
          posX: 5.4, posY: 0.0, posZ: 1.4, width: 3.0, height: 5.4, length: 2.8, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.14
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 17583, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 8-fin staggered spur-and-groove fore-reef apron spanning 27m
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: '8 Staggered Fore-Reef Spurs',
          combineMode: 'union', stoneTone: 'cobble', seed: 17601 + s,
          width: 11.4, height: 3.8, length: 1.80, linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.40, spineSegments: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            seed: 17617 + s, arrayMode: 'parallel_fins', countZ: 7, countX: 1, finCorridorWidth: 2.55, finLengthVar: 0.34, rowStagger: 0.42, heightVariation: 0.28, yawJitterDeg: 7, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Crown Fluted Pinnacle Trio',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 17633 + s,
          width: 3.0, height: 6.2, length: 2.8, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.12,
          generator: createRock2Generator('array', {
            seed: 17647 + s, arrayMode: 'line', startX: -6.8, startY: 0.0, startZ: -2.0, endX: 6.8, endY: 0.0, endZ: 1.6,
            countX: 3, heightVariation: 0.28, scaleMin: 0.85, scaleMax: 1.15, yawJitterDeg: 36, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 17663, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Radial fan of 7 reef spurs & sea-stack horns radiating from a central carbonate crown
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Radial Fore-Reef Spur Fan',
          combineMode: 'union', stoneTone: 'cobble', seed: 17701 + s,
          width: 7.4, height: 3.6, length: 1.75, linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.42, spineSegments: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            seed: 17717 + s, arrayMode: 'radial', radialCount: 7, ringRadius: 7.8, arcAngleDeg: 220, faceCenter: 1,
            heightVariation: 0.30, scaleVariation: 0.18, yawJitterDeg: 10, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Central Fan Spire Crown',
          combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'limestone', seed: 17733 + s,
          posX: 0.0, posY: 0.0, posZ: -1.6, width: 4.2, height: 7.0, length: 4.0, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 5, fluteDepth: 0.26, flatCap: 0.12
        }),
        createRock2Layer('small_rock', {
          name: 'Radial Groove Cobbles',
          combineMode: 'union', stoneTone: 'basalt', seed: 17749 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8, width: 1.35, height: 0.80, length: 1.25, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 17763, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 fluted sea-stack pinnacles & spur-ridge islands
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Dispersed Reef Spur Islands',
          combineMode: 'union', stoneTone: 'cobble', seed: 17801 + s,
          width: 6.2, height: 3.4, length: 2.1, linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.42, spineSegments: 3, roundness: 0.16,
          generator: createRock2Generator('scatter', {
            seed: 17817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.30, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Dispersed Reef Sea-Stack Horns',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 17833 + s,
          width: 3.2, height: 6.4, length: 3.0, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.12,
          generator: createRock2Generator('scatter', {
            seed: 17849 + s, count: 4, scatterWidth: 20.0, scatterLength: 14.0, minSpacing: 5.6,
            shapeVariety: 0.76, scaleMin: 0.78, scaleMax: 1.24, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.2, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.50, seed: 17863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-sector barrier reef spur complex with flanking sea-stack atolls
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Barrier Reef Bastion',
          combineMode: 'union', stoneTone: 'cobble', seed: 17901 + s,
          posX: 0.0, posY: 0.0, posZ: -3.2, yawDeg: 2, width: 12.6, height: 4.8, length: 4.8, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
        }),
        createRock2Layer('linear_dike', {
          name: 'Central Barrier Fore-Reef Spurs',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 17917 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, width: 11.4, height: 4.0, length: 1.85, linearStyle: 'hogback_flatiron', dipTiltDeg: 18, crestSharpness: 0.42, spineSegments: 4, roundness: 0.16,
          generator: createRock2Generator('array', {
            seed: 17933 + s, arrayMode: 'parallel_fins', countZ: 6, countX: 1, finCorridorWidth: 2.5, finLengthVar: 0.34, rowStagger: 0.35, heightVariation: 0.28, yawJitterDeg: 7, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Outlier Spur Horn',
          combineMode: 'union', stoneTone: 'cobble', seed: 17949 + s,
          posX: -11.4, posY: 0.0, posZ: 2.2, width: 4.2, height: 6.8, length: 3.8, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.14, taper: 0.42, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.12
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Outlier Spur Horn',
          combineMode: 'union', stoneTone: 'limestone', seed: 17963 + s,
          posX: 11.6, posY: 0.0, posZ: 1.8, width: 4.0, height: 6.4, length: 3.8, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.14
        }),
        createRock2Layer('small_rock', {
          name: 'Barrier Surge Apron Rubble',
          combineMode: 'union', stoneTone: 'basalt', seed: 17979 + s,
          posX: 0.0, posY: 0.0, posZ: 3.4, width: 1.45, height: 0.85, length: 1.35, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-spur-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.2, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 14, patinaStrength: 0.54, seed: 17993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 08 · Deep-Sea Hydrothermal Chimneys (V6–V10 Wide Spread)
  'hydrothermal-sulfide-chimneys': [
    // V6 (W1): Twin separated hydrothermal vent mounds flanking a mineral-stained trench
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Sulfide Vent Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 18501 + s,
          posX: -6.8, posY: 0.0, posZ: 0.6, yawDeg: -16, width: 6.4, height: 2.6, length: 5.6, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Smoker Tower Cluster',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18513 + s,
          width: 2.3, height: 6.8, length: 2.2, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: -8.4, startY: 0.8, startZ: 1.2, endX: -5.2, endY: 1.0, endZ: -0.4, countX: 3, scaleMin: 0.78, scaleMax: 1.18, heightVariation: 0.30, yawJitterDeg: 120, uniqueSeeds: 1 })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Sulfide Vent Mound',
          combineMode: 'union', stoneTone: 'obsidian', seed: 18529 + s,
          posX: 7.0, posY: 0.0, posZ: -0.6, yawDeg: 18, width: 6.6, height: 2.8, length: 5.8, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Smoker Tower Cluster',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18541 + s,
          width: 2.4, height: 7.2, length: 2.3, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: 5.2, startY: 1.0, startZ: -0.8, endX: 8.6, endY: 0.8, endZ: 0.8, countX: 3, scaleMin: 0.78, scaleMax: 1.20, heightVariation: 0.30, yawJitterDeg: 120, uniqueSeeds: 1 })
        }),
        createRock2Layer('rock_slab', {
          name: 'East Vent Mineral Flange',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 18557 + s,
          posX: 7.0, posY: 3.5, posZ: 0.2, yawDeg: 14, width: 5.4, height: 0.58, length: 3.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.50, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 18571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Linear oceanic-ridge rift chain of 4 active sulfide vent mounds & 9 spires
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Ridge Vent Mounds Chain',
          combineMode: 'union', stoneTone: 'basalt', seed: 18601 + s,
          width: 5.2, height: 2.4, length: 4.6, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92,
          generator: createRock2Generator('array', {
            seed: 18613 + s, arrayMode: 'line', startX: -10.2, startY: 0.0, startZ: 2.8, endX: 10.2, endY: 0.0, endZ: -2.8,
            countX: 4, spacingJitter: 0.15, lateralJitter: 0.9, heightVariation: 0.26, scaleMin: 0.82, scaleMax: 1.18, yawJitterDeg: 90, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Ridge Smoker Spires',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18629 + s,
          width: 2.3, height: 6.8, length: 2.2, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', {
            seed: 18641 + s, arrayMode: 'line', startX: -10.8, startY: 0.8, startZ: 3.0, endX: 10.8, endY: 0.8, endZ: -3.0,
            countX: 8, spacingJitter: 0.18, lateralJitter: 0.8, heightVariation: 0.34, scaleMin: 0.72, scaleMax: 1.24, yawJitterDeg: 140, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.50, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 18657, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Hydrothermal vent caldera ring of 8 flanged chimneys around a sunken crater
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Caldera Rim Sulfide Rampart',
          combineMode: 'union', stoneTone: 'basalt', seed: 18701 + s,
          width: 4.8, height: 2.4, length: 4.4, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92,
          generator: createRock2Generator('array', {
            seed: 18717 + s, arrayMode: 'radial', radialCount: 7, ringRadius: 8.6, arcAngleDeg: 250, faceCenter: 1,
            heightVariation: 0.26, scaleVariation: 0.18, yawJitterDeg: 90, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Caldera Ring Vent Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18733 + s,
          width: 2.5, height: 6.8, length: 2.4, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('array', {
            seed: 18717 + s, arrayMode: 'radial', radialCount: 7, ringRadius: 8.6, arcAngleDeg: 250, faceCenter: 1,
            heightVariation: 0.34, scaleVariation: 0.22, yawJitterDeg: 140, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Central Crater Mother Smoker',
          combineMode: 'union', stoneTone: 'obsidian', seed: 18749 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4, width: 3.4, height: 7.6, length: 3.2, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 5, fluteDepth: 0.28, flatCap: 0.16
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.50, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 18763, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Broad dispersed black-smoker field of 6 scattered sulfide vent mounds & 12 chimneys
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Dispersed Vent Field Mounds',
          combineMode: 'union', stoneTone: 'basalt', seed: 18801 + s,
          width: 4.8, height: 2.3, length: 4.4, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 18817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.2,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Dispersed Vent Chimneys',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 18833 + s,
          width: 2.4, height: 6.4, length: 2.3, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
          generator: createRock2Generator('scatter', {
            seed: 18817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.2,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Sulfide Chimneys Talus Debris',
          combineMode: 'union', stoneTone: 'cobble', seed: 18849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.4, height: 0.85, length: 1.3, clastStyle: 'angular', roundness: 0.18,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 17.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.50, strataFreq: 6.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 18863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-mound hydrothermal vent metropolis with giant central pagoda & satellite vents
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Central Grand Sulfide Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 18901 + s,
          posX: 0.0, posY: 0.0, posZ: -2.0, yawDeg: 4, width: 9.2, height: 3.2, length: 6.8, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Central Giant Pagoda Smokers',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'obsidian', seed: 18917 + s,
          width: 2.7, height: 8.2, length: 2.6, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 5, fluteDepth: 0.28, flatCap: 0.16,
          generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.2, startY: 1.2, startZ: -2.2, endX: 3.2, endY: 1.2, endZ: -1.6, countX: 4, scaleMin: 0.80, scaleMax: 1.22, heightVariation: 0.32, yawJitterDeg: 140, uniqueSeeds: 1 })
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Pagoda Mineral Flanges',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 18933 + s,
          posX: 0.0, posY: 4.0, posZ: -1.8, yawDeg: 6, width: 7.8, height: 0.65, length: 4.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
        }),
        createRock2Layer('big_boulder', {
          name: 'West & East Satellite Vent Mounds',
          combineMode: 'union', stoneTone: 'obsidian', seed: 18949 + s,
          posX: -10.8, posY: 0.0, posZ: 2.2, width: 5.4, height: 2.4, length: 4.8, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Satellite Chimney',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 18961 + s,
          posX: -10.8, posY: 1.2, posZ: 2.2, width: 2.5, height: 6.2, length: 2.4, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.16
        }),
        createRock2Layer('big_boulder', {
          name: 'East Satellite Vent Mound',
          combineMode: 'union', stoneTone: 'obsidian', seed: 18973 + s,
          posX: 11.0, posY: 0.0, posZ: 2.0, width: 5.6, height: 2.5, length: 5.0, boulderStyle: 'pillow_lobe', roundness: 0.36, flatBottom: 0.92
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Satellite Chimney',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 18987 + s,
          posX: 11.0, posY: 1.2, posZ: 2.0, width: 2.6, height: 6.5, length: 2.5, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-vent-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.52, strataFreq: 6.2, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 18997, simDriven: false } }
      ];
      return doc;
    }
  ]
};
