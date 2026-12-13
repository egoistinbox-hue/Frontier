import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator
} from './catalogHelpers.js';

export const WIDE_VARIANTS_09_16 = {
  // 09 · Steep Draped Pillow-Lava Cascade (V6–V10 Wide Spread)
  'noaa-steep-pillow-cascade': [
    // V6 (W1): Twin separated steep pillow-lava cascades flanking a volcanic chute
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Cascade Ridge Core',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19501 + s,
          posX: -7.2, posY: 0.0, posZ: -1.4, yawDeg: -10, width: 6.4, height: 4.8, length: 4.2, cliffProfile: 'stepped', roundness: 0.24, batterTaper: 0.34, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Draped Pillow Tongues',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19513 + s,
          width: 2.8, height: 2.6, length: 3.0, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.30,
          generator: createRock2Generator('spline', {
            seed: 19525 + s, splinePreset: 'arc',
            knots: [{ x: -8.2, y: 4.0, z: -2.2, scale: 0.95 }, { x: -7.0, y: 2.1, z: 0.2, scale: 1.06 }, { x: -5.8, y: 0.1, z: 2.6, scale: 1.12 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('cliff_block', {
          name: 'East Cascade Ridge Core',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19539 + s,
          posX: 7.2, posY: 0.0, posZ: -1.2, yawDeg: 12, width: 6.6, height: 5.0, length: 4.2, cliffProfile: 'stepped', roundness: 0.24, batterTaper: 0.34, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Draped Pillow Tongues',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19553 + s,
          width: 2.8, height: 2.6, length: 3.0, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.30,
          generator: createRock2Generator('spline', {
            seed: 19567 + s, splinePreset: 'arc',
            knots: [{ x: 6.2, y: 4.2, z: -2.0, scale: 0.95 }, { x: 7.4, y: 2.2, z: 0.4, scale: 1.06 }, { x: 8.6, y: 0.1, z: 2.8, scale: 1.12 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Chute Base Pillow Talus',
          combineMode: 'union', stoneTone: 'basalt', seed: 19583 + s,
          posX: 0.0, posY: 0.0, posZ: 2.4, width: 1.5, height: 0.95, length: 1.4, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.80, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 19597, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping stepped escarpment of 3 pillow-cascade lobes across 27m
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Escarpment Ridge Trio',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19601 + s,
          width: 6.2, height: 4.6, length: 4.2, cliffProfile: 'stepped', roundness: 0.24, batterTaper: 0.34, flatBottom: 0.92,
          generator: createRock2Generator('array', {
            seed: 19613 + s, arrayMode: 'line', startX: -10.2, startY: 0.0, startZ: 1.2, endX: 10.2, endY: 0.0, endZ: -2.4,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.24, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Cascade Pillow Apron',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19629 + s,
          width: 2.9, height: 2.6, length: 3.1, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.35,
          generator: createRock2Generator('spline', {
            seed: 19641 + s, splinePreset: 'arc',
            knots: [{ x: -10.4, y: 3.8, z: 0.4, scale: 0.94 }, { x: -9.8, y: 1.9, z: 2.6, scale: 1.06 }, { x: -9.0, y: 0.1, z: 4.6, scale: 1.12 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Cascade Pillow Apron',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19657 + s,
          width: 2.9, height: 2.6, length: 3.1, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.35,
          generator: createRock2Generator('spline', {
            seed: 19669 + s, splinePreset: 'arc',
            knots: [{ x: 9.8, y: 4.0, z: -3.2, scale: 0.94 }, { x: 10.2, y: 2.0, z: -0.8, scale: 1.06 }, { x: 10.6, y: 0.1, z: 1.8, scale: 1.12 }],
            count: 6, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Cascade Toe Pillow Lobes',
          combineMode: 'union', stoneTone: 'basalt', seed: 19683 + s,
          posX: 0.0, posY: 0.0, posZ: 2.2, width: 1.55, height: 0.98, length: 1.45, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.80, scaleMin: 0.65, scaleMax: 1.40, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 19697, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Wide semicircular volcanic shield-cascade arc spilling pillow lobes inward
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Semicircular Shield Rim',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19701 + s,
          width: 4.8, height: 4.8, length: 4.2, cliffProfile: 'stepped', roundness: 0.24, batterTaper: 0.34, flatBottom: 0.92,
          generator: createRock2Generator('spline', {
            seed: 19717 + s, splinePreset: 'arc',
            knots: [{ x: -11.2, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.0, z: -5.0, scale: 1.14 }, { x: 6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 11.2, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Inward Spilling Pillow Tongues',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19733 + s,
          width: 3.2, height: 2.6, length: 3.4, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('array', {
            seed: 19749 + s, arrayMode: 'radial', radialCount: 7, ringRadius: 7.4, arcAngleDeg: 200, faceCenter: 1,
            heightVariation: 0.28, scaleVariation: 0.20, yawJitterDeg: 18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Basin Floor Pillow Buds',
          combineMode: 'union', stoneTone: 'basalt', seed: 19765 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8, width: 1.55, height: 0.98, length: 1.45, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 20.0, scatterLength: 14.0, minSpacing: 1.9, shapeVariety: 0.80, scaleMin: 0.68, scaleMax: 1.42, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 19781, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 5 steep pillow-draped volcanic cones & mounds
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Dispersed Volcanic Cascade Cones',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19801 + s,
          width: 4.8, height: 4.6, length: 4.4, cliffProfile: 'stepped', roundness: 0.26, batterTaper: 0.36, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 19817 + s, count: 5, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.6,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Pillow Collar Lobes Around Cones',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 19833 + s,
          width: 3.4, height: 2.5, length: 3.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.90,
          generator: createRock2Generator('scatter', {
            seed: 19849 + s, count: 10, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 2.8,
            shapeVariety: 0.76, scaleMin: 0.72, scaleMax: 1.32, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 19867, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-tongue pillow-lava escarpment massif with wide delta lobes
    (s0) => {
      const s = s0 % 73;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Grand Volcanic Escarpment Ridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 19901 + s,
          posX: 0.0, posY: 0.0, posZ: -4.2, yawDeg: 2, width: 16.4, height: 5.6, length: 4.8, cliffProfile: 'stepped', roundness: 0.24, batterTaper: 0.34, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'West Cascade Delta Tongue',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19917 + s,
          width: 3.1, height: 2.8, length: 3.3, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.35,
          generator: createRock2Generator('spline', {
            seed: 19929 + s, splinePreset: 'scurve',
            knots: [{ x: -7.6, y: 4.4, z: -4.0, scale: 0.96 }, { x: -9.4, y: 2.2, z: -0.2, scale: 1.06 }, { x: -11.4, y: 0.1, z: 3.8, scale: 1.12 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Cascade Delta Tongue',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19941 + s,
          width: 3.3, height: 3.0, length: 3.5, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.35,
          generator: createRock2Generator('spline', {
            seed: 19953 + s, splinePreset: 'scurve',
            knots: [{ x: 0.0, y: 4.8, z: -3.8, scale: 1.0 }, { x: 0.4, y: 2.4, z: 0.4, scale: 1.08 }, { x: -0.4, y: 0.1, z: 4.8, scale: 1.14 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Cascade Delta Tongue',
          combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'basalt', seed: 19967 + s,
          width: 3.1, height: 2.8, length: 3.3, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.35,
          generator: createRock2Generator('spline', {
            seed: 19979 + s, splinePreset: 'scurve',
            knots: [{ x: 7.6, y: 4.4, z: -4.0, scale: 0.96 }, { x: 9.6, y: 2.2, z: -0.2, scale: 1.06 }, { x: 11.6, y: 0.1, z: 3.8, scale: 1.12 }],
            count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Delta Apron Pillow Lobes',
          combineMode: 'union', stoneTone: 'basalt', seed: 19991 + s,
          posX: 0.0, posY: 0.0, posZ: 4.0, width: 1.55, height: 0.98, length: 1.45, clastStyle: 'pillow_lobe', roundness: 0.54,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 10.0, minSpacing: 2.0, shapeVariety: 0.80, scaleMin: 0.68, scaleMax: 1.42, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-cascade-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.80, cellScale: 1.9, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 19997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 10 · Flooded Cenote Speleothem Vault (V6–V10 Wide Spread)
  'cenote-speleothem-vault': [
    // V6 (W1): Twin separated cenote speleothem grotto pavilions flanking a sunlit cavern floor
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'West Cenote Canopy Slab',
          combineMode: 'union', stoneTone: 'limestone', seed: 20501 + s,
          posX: -7.2, posY: 4.2, posZ: 0.0, yawDeg: -8, width: 7.4, height: 1.45, length: 5.8, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Cenote Speleothem Columns',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20513 + s,
          posX: -7.2, posZ: 0.0, width: 1.7, height: 4.7, length: 1.7, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', {
            seed: 20525 + s, arrayMode: 'radial', radialCount: 5, ringRadius: 2.5, arcAngleDeg: 360, faceCenter: 0,
            heightVariation: 0.12, scaleVariation: 0.14, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'East Cenote Canopy Slab',
          combineMode: 'union', stoneTone: 'limestone', seed: 20539 + s,
          posX: 7.2, posY: 4.5, posZ: 0.0, yawDeg: 10, width: 7.6, height: 1.50, length: 6.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Cenote Speleothem Columns',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20553 + s,
          posX: 7.2, posZ: 0.0, width: 1.75, height: 5.0, length: 1.75, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', {
            seed: 20567 + s, arrayMode: 'radial', radialCount: 5, ringRadius: 2.6, arcAngleDeg: 360, faceCenter: 0,
            heightVariation: 0.12, scaleVariation: 0.14, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Floor Stalagmite Cluster',
          combineMode: 'union', stoneTone: 'limestone', seed: 20581 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.45, height: 2.6, length: 1.45, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.45, buttressRibs: 3, flatCap: 0.08,
          generator: createRock2Generator('scatter', { count: 7, scatterWidth: 16.0, scatterLength: 8.0, minSpacing: 2.0, shapeVariety: 0.78, scaleMin: 0.72, scaleMax: 1.30, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.74, basalNotchDepth: 0.56, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 20597, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding 3-grotto cenote hypostyle colonnade stretching 27m
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'West Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20601 + s,
          posX: -9.6, posY: 4.1, posZ: 1.8, yawDeg: -14, width: 6.4, height: 1.35, length: 5.2, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('rock_slab', {
          name: 'Center Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20613 + s,
          posX: 0.0, posY: 4.8, posZ: -0.4, yawDeg: 4, width: 8.4, height: 1.55, length: 6.2, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('rock_slab', {
          name: 'East Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20627 + s,
          posX: 9.6, posY: 4.2, posZ: -1.6, yawDeg: 14, width: 6.4, height: 1.35, length: 5.2, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Grotto Pillars',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20641 + s,
          posX: -9.6, posZ: 1.8, width: 1.65, height: 4.6, length: 1.65, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.2, arcAngleDeg: 360, uniqueSeeds: 1 })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Center Grotto Pillars',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20653 + s,
          posX: 0.0, posZ: -0.4, width: 1.85, height: 5.3, length: 1.85, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 5, ringRadius: 2.9, arcAngleDeg: 360, uniqueSeeds: 1 })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Grotto Pillars',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20667 + s,
          posX: 9.6, posZ: -1.6, width: 1.65, height: 4.7, length: 1.65, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.2, arcAngleDeg: 360, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.74, basalNotchDepth: 0.56, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 20681, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Grand semicircular cenote gallery arc with 10 speleothem columns & stalagmite garden
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Curved Cenote Gallery Roof',
          combineMode: 'union', stoneTone: 'limestone', seed: 20701 + s,
          width: 5.4, height: 1.55, length: 5.2, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24,
          generator: createRock2Generator('spline', {
            seed: 20713 + s, splinePreset: 'arc',
            knots: [{ x: -10.8, y: 4.2, z: 3.4, scale: 0.90 }, { x: -5.8, y: 4.5, z: -2.6, scale: 1.02 }, { x: 0.0, y: 4.8, z: -4.6, scale: 1.10 }, { x: 5.8, y: 4.5, z: -2.6, scale: 1.02 }, { x: 10.8, y: 4.2, z: 3.4, scale: 0.90 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.45, intraBlend: 0.72, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Gallery Ring Speleothem Pillars',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20729 + s,
          width: 1.85, height: 5.0, length: 1.85, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('array', {
            seed: 20741 + s, arrayMode: 'radial', radialCount: 10, ringRadius: 8.8, arcAngleDeg: 210, faceCenter: 1,
            heightVariation: 0.14, scaleVariation: 0.16, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Central Cenote Stalagmite Garden',
          combineMode: 'union', stoneTone: 'limestone', seed: 20757 + s,
          posX: 0.0, posY: 0.0, posZ: 1.4, width: 1.6, height: 3.0, length: 1.6, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.46, buttressRibs: 3, flatCap: 0.08,
          generator: createRock2Generator('scatter', { count: 9, scatterWidth: 14.0, scatterLength: 10.0, minSpacing: 2.0, shapeVariety: 0.80, scaleMin: 0.70, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.76, basalNotchDepth: 0.58, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 20771, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed flooded stalagmite forest & 4 small satellite cenote canopies
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Satellite Cenote Canopies',
          combineMode: 'union', stoneTone: 'limestone', seed: 20801 + s,
          posY: 4.0, width: 5.8, height: 1.35, length: 5.2, planShape: 'plate', dipAngleDeg: 4, roundness: 0.24,
          generator: createRock2Generator('scatter', {
            seed: 20817 + s, count: 4, scatterWidth: 22.0, scatterLength: 15.0, minSpacing: 6.4,
            shapeVariety: 0.72, scaleMin: 0.85, scaleMax: 1.18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Cenote Stalagmite Forest Columns',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'cobble', seed: 20833 + s,
          width: 1.85, height: 4.8, length: 1.85, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.20, buttressRibs: 4, fluteDepth: 0.18, flatCap: 0.22,
          generator: createRock2Generator('scatter', {
            seed: 20817 + s, count: 4, scatterWidth: 22.0, scatterLength: 15.0, minSpacing: 6.4,
            shapeVariety: 0.72, scaleMin: 0.85, scaleMax: 1.18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Free-Standing Speleothem Spires',
          combineMode: 'union', stoneTone: 'limestone', seed: 20849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.8, height: 3.8, length: 1.8, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.22, taper: 0.44, buttressRibs: 4, flatCap: 0.10,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 2.6, shapeVariety: 0.80, scaleMin: 0.70, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.76, basalNotchDepth: 0.58, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 20863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-hall cenote cathedral with wide hypostyle wings & stalagmites
    (s0) => {
      const s = s0 % 67;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Grand Central Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20901 + s,
          posX: 0.0, posY: 5.2, posZ: -1.6, yawDeg: 2, width: 12.4, height: 1.65, length: 7.4, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Grand Hall Speleothem Columns',
          combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'cobble', seed: 20917 + s,
          width: 1.95, height: 5.8, length: 1.95, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.16, buttressRibs: 4, fluteDepth: 0.20, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'grid2d', startX: -4.2, startZ: -3.4, endX: 4.2, endZ: 0.4, countX: 4, countZ: 2, heightVariation: 0.12, scaleVariation: 0.14, uniqueSeeds: 1 })
        }),
        createRock2Layer('rock_slab', {
          name: 'West Wing Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20933 + s,
          posX: -11.2, posY: 4.2, posZ: 2.4, yawDeg: -18, width: 6.4, height: 1.35, length: 5.4, planShape: 'plate', dipAngleDeg: 4, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Wing Columns',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20949 + s,
          posX: -11.2, posZ: 2.4, width: 1.75, height: 4.8, length: 1.75, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.18, buttressRibs: 4, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.2, arcAngleDeg: 360, uniqueSeeds: 1 })
        }),
        createRock2Layer('rock_slab', {
          name: 'East Wing Cenote Canopy',
          combineMode: 'union', stoneTone: 'limestone', seed: 20963 + s,
          posX: 11.4, posY: 4.3, posZ: 2.2, yawDeg: 18, width: 6.4, height: 1.35, length: 5.4, planShape: 'plate', dipAngleDeg: 4, roundness: 0.24
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Wing Columns',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'cobble', seed: 20977 + s,
          posX: 11.4, posZ: 2.2, width: 1.75, height: 4.9, length: 1.75, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.18, buttressRibs: 4, flatCap: 0.22,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.2, arcAngleDeg: 360, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-cenote-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.78, basalNotchDepth: 0.60, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 20993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 11 · Brecciated Pillow-Nodule Ridge (V6–V10 Wide Spread)
  'brecciated-pillow-ridge': [
    // V6 (W1): Twin separated brecciated pillow-nodule mounds flanking a basalt gravel channel
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Brecciated Sheet Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 21501 + s,
          posX: -7.0, posY: 0.0, posZ: 0.4, yawDeg: -14, width: 7.4, height: 2.6, length: 5.6, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Protruding Pillow Nodules',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 21513 + s,
          posX: -7.0, posY: 1.1, posZ: 0.4, width: 2.4, height: 1.9, length: 2.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('scatter', { count: 7, scatterWidth: 5.6, scatterLength: 4.2, minSpacing: 1.4, shapeVariety: 0.76, scaleMin: 0.75, scaleMax: 1.25, uniqueSeeds: 1 })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Brecciated Sheet Mound',
          combineMode: 'union', stoneTone: 'basalt', seed: 21529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 7.6, height: 2.8, length: 5.8, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Protruding Pillow Nodules',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 21541 + s,
          posX: 7.2, posY: 1.2, posZ: -0.4, width: 2.5, height: 2.0, length: 2.3, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('scatter', { count: 7, scatterWidth: 5.8, scatterLength: 4.4, minSpacing: 1.4, shapeVariety: 0.76, scaleMin: 0.75, scaleMax: 1.25, uniqueSeeds: 1 })
        }),
        createRock2Layer('small_rock', {
          name: 'Channel Breccia Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 21557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.5, height: 0.9, length: 1.4, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-breccia-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.8, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 21571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding chain of 3 stepped brecciated pillow-nodule ridges across 27m
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Brecciated Ridge Chain Cores',
          combineMode: 'union', stoneTone: 'basalt', seed: 21601 + s,
          width: 6.4, height: 2.6, length: 5.2, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92,
          generator: createRock2Generator('array', {
            seed: 21613 + s, arrayMode: 'line', startX: -10.0, startY: 0.0, startZ: 2.6, endX: 10.0, endY: 0.0, endZ: -2.6,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.24, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Chain Pillow-Nodule Caps',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 21629 + s,
          posY: 1.0, width: 2.4, height: 1.9, length: 2.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 23.0, scatterLength: 10.0, minSpacing: 1.9, shapeVariety: 0.78, scaleMin: 0.75, scaleMax: 1.32, uniqueSeeds: 1 })
        }),
        createRock2Layer('small_rock', {
          name: 'Chain Flank Breccia Clasts',
          combineMode: 'union', stoneTone: 'cobble', seed: 21647 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.45, height: 0.88, length: 1.35, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-breccia-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.8, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 21663, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Crescent brecciated pillow-nodule crater rim enclosing a rubble floor
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Crescent Breccia Ridge Rim',
          combineMode: 'union', stoneTone: 'basalt', seed: 21701 + s,
          width: 4.8, height: 2.8, length: 4.4, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92,
          generator: createRock2Generator('spline', {
            seed: 21713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 0.0, z: -2.6, scale: 1.05 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.6, scale: 1.05 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.58, intraBlend: 0.66, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Rim Crest Pillow Nodules',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 21729 + s,
          posY: 1.3, width: 2.4, height: 1.9, length: 2.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('array', {
            seed: 21741 + s, arrayMode: 'radial', radialCount: 11, ringRadius: 8.4, arcAngleDeg: 205, faceCenter: 1,
            heightVariation: 0.28, scaleVariation: 0.22, yawJitterDeg: 90, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Crater Floor Breccia Blocks',
          combineMode: 'union', stoneTone: 'cobble', seed: 21757 + s,
          posX: 0.0, posY: 0.0, posZ: 1.6, width: 1.5, height: 0.9, length: 1.4, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 20.0, scatterLength: 14.0, minSpacing: 1.9, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-breccia-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.8, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 21773, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 brecciated pillow-nodule hummocks
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Dispersed Breccia Hummocks',
          combineMode: 'union', stoneTone: 'basalt', seed: 21801 + s,
          width: 5.4, height: 2.5, length: 4.8, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92,
          generator: createRock2Generator('scatter', {
            seed: 21817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Scattered Pillow Nodules',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'obsidian', seed: 21833 + s,
          posY: 0.8, width: 2.4, height: 1.9, length: 2.2, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 2.2, shapeVariety: 0.78, scaleMin: 0.75, scaleMax: 1.30, uniqueSeeds: 1 })
        }),
        createRock2Layer('small_rock', {
          name: 'Hummock Field Scree',
          combineMode: 'union', stoneTone: 'cobble', seed: 21849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.88, length: 1.35, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-breccia-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.78, cellScale: 1.8, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 21863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-ridge brecciated pillow-nodule complex spanning 38m
    (s0) => {
      const s = s0 % 59;
      const doc = createDefaultRock2Document('stack-pillow-basalt');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Central Grand Breccia Ridge',
          combineMode: 'union', stoneTone: 'basalt', seed: 21901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 4, width: 11.4, height: 3.4, length: 6.6, boulderStyle: 'angular', roundness: 0.26, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'West Outlier Breccia Ridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 21917 + s,
          posX: -10.8, posY: 0.0, posZ: 2.2, yawDeg: -22, width: 6.6, height: 2.7, length: 5.2, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'East Outlier Breccia Ridge',
          combineMode: 'union', stoneTone: 'obsidian', seed: 21933 + s,
          posX: 10.8, posY: 0.0, posZ: 1.8, yawDeg: 22, width: 6.6, height: 2.8, length: 5.2, boulderStyle: 'angular', roundness: 0.28, flatBottom: 0.92
        }),
        createRock2Layer('big_boulder', {
          name: 'Monumental Pillow-Nodule Caps',
          combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'obsidian', seed: 21949 + s,
          posY: 1.4, width: 2.6, height: 2.1, length: 2.4, boulderStyle: 'pillow_lobe', roundness: 0.62, flatBottom: 0.40,
          generator: createRock2Generator('scatter', { count: 18, scatterWidth: 25.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.78, scaleMin: 0.76, scaleMax: 1.32, uniqueSeeds: 1 })
        }),
        createRock2Layer('small_rock', {
          name: 'Complex Perimeter Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 21967 + s,
          posX: 0.0, posY: 0.0, posZ: 1.0, width: 1.5, height: 0.9, length: 1.4, clastStyle: 'angular', roundness: 0.24,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 16.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-breccia-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.80, cellScale: 1.8, crackWidth: 0.06, crackDepth: 0.16, roundBevel: 0.18, seed: 21983, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 12 · Reef Drop-Off Wall & Sea Cave (V6–V10 Wide Spread)
  'reef-dropoff-sea-cave': [
    // V6 (W1): Twin separated reef sea-cave headlands flanking a wide submerged bay
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Sea-Cave Headland',
          combineMode: 'union', stoneTone: 'cobble', seed: 22501 + s,
          posX: -7.4, posY: 0.0, posZ: 0.4, yawDeg: -14, width: 7.4, height: 5.2, length: 5.6, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, batterTaper: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'West Sea-Cave Cavern Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22513 + s,
          posX: -7.2, posY: -0.35, posZ: 0.8, yawDeg: -14, width: 3.4, height: 5.4, length: 7.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'East Sea-Cave Headland',
          combineMode: 'union', stoneTone: 'limestone', seed: 22529 + s,
          posX: 7.4, posY: 0.0, posZ: -0.4, yawDeg: 14, width: 7.6, height: 5.4, length: 5.8, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, batterTaper: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'East Sea-Cave Cavern Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22541 + s,
          posX: 7.2, posY: -0.35, posZ: 0.2, yawDeg: 14, width: 3.5, height: 5.6, length: 7.8, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Submerged Bay Talus',
          combineMode: 'union', stoneTone: 'limestone', seed: 22557 + s,
          posX: 0.0, posY: 0.0, posZ: 1.6, width: 1.4, height: 0.82, length: 1.3, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-cave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 22571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping coastal reef drop-off wall pierced by 3 spaced sea-cave mouths
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Sweeping Coastal Drop-Off Reef',
          combineMode: 'union', stoneTone: 'cobble', seed: 22601 + s,
          width: 4.8, height: 5.4, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 22613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.4, y: 0.0, z: 2.4, scale: 0.94 }, { x: -4.0, y: 0.1, z: -1.4, scale: 1.06 }, { x: 4.0, y: 0.1, z: -2.0, scale: 1.08 }, { x: 11.4, y: 0.0, z: 1.6, scale: 0.94 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Sea-Cave Mouth',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22629 + s,
          posX: -7.8, posY: -0.35, posZ: 0.6, yawDeg: -18, width: 3.3, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Center Sea-Cave Mouth',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22641 + s,
          posX: 0.0, posY: -0.40, posZ: -1.6, yawDeg: 4, width: 3.8, height: 5.8, length: 8.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Sea-Cave Mouth',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22653 + s,
          posX: 8.0, posY: -0.35, posZ: -0.2, yawDeg: 20, width: 3.3, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-cave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 22669, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular sea-cave bay amphitheater with 3 inward-facing grotto portals
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Bay Rim Reef Cliff Arc',
          combineMode: 'union', stoneTone: 'cobble', seed: 22701 + s,
          width: 4.8, height: 5.2, length: 5.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            seed: 22713 + s, splinePreset: 'arc',
            knots: [{ x: -11.4, y: 0.0, z: 3.6, scale: 0.92 }, { x: -6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.0, z: -5.0, scale: 1.12 }, { x: 6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 11.4, y: 0.0, z: 3.6, scale: 0.92 }],
            count: 13, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Bay Sea-Cave Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22729 + s,
          posX: -7.8, posY: -0.35, posZ: -1.2, yawDeg: -42, width: 3.3, height: 5.4, length: 8.0, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'North Crown Sea-Cave Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22741 + s,
          posX: 0.0, posY: -0.40, posZ: -4.8, yawDeg: 4, width: 3.8, height: 5.8, length: 8.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Bay Sea-Cave Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22753 + s,
          posX: 7.8, posY: -0.35, posZ: -1.2, yawDeg: 42, width: 3.3, height: 5.4, length: 8.0, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-cave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 22769, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed sea-cave stack islands — 4 hollowed carbonate monoliths scattered on seabed
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'North-West Sea-Cave Stack',
          combineMode: 'union', stoneTone: 'cobble', seed: 22801 + s,
          posX: -9.4, posY: 0.0, posZ: -3.2, yawDeg: -16, width: 6.8, height: 4.8, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'NW Stack Cave Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 22813 + s,
          posX: -9.4, posY: -0.35, posZ: -3.0, yawDeg: -14, width: 3.1, height: 5.0, length: 7.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'South-Center Sea-Cave Stack',
          combineMode: 'union', stoneTone: 'limestone', seed: 22829 + s,
          posX: 0.0, posY: 0.0, posZ: 3.6, yawDeg: 6, width: 7.6, height: 5.4, length: 5.8, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'South-Center Stack Cave Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22841 + s,
          posX: 0.0, posY: -0.40, posZ: 3.8, yawDeg: 10, width: 3.5, height: 5.6, length: 7.8, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'North-East Sea-Cave Stack',
          combineMode: 'union', stoneTone: 'cobble', seed: 22853 + s,
          posX: 9.6, posY: 0.0, posZ: -2.8, yawDeg: 20, width: 7.0, height: 5.0, length: 5.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'NE Stack Cave Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 22867 + s,
          posX: 9.6, posY: -0.35, posZ: -2.6, yawDeg: 18, width: 3.2, height: 5.2, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-cave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 22883, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-bastion reef drop-off fortress with dual caves & outer sea-stack arch
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-overhang-shelf');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Grand Drop-Off Bastion',
          combineMode: 'union', stoneTone: 'cobble', seed: 22901 + s,
          posX: 0.0, posY: 0.0, posZ: -2.4, yawDeg: 2, width: 12.6, height: 6.0, length: 6.4, cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.16, batterTaper: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Bastion Twin Cave Mouths',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22917 + s,
          posX: -2.8, posY: -0.45, posZ: -2.0, yawDeg: -10, width: 3.6, height: 6.2, length: 8.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Grand Bastion East Cave Mouth',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 22933 + s,
          posX: 3.0, posY: -0.45, posZ: -2.0, yawDeg: 12, width: 3.6, height: 6.2, length: 8.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'West Outlier Sea-Cave Bastion',
          combineMode: 'union', stoneTone: 'limestone', seed: 22949 + s,
          posX: -11.4, posY: 0.0, posZ: 2.6, yawDeg: -22, width: 6.4, height: 4.8, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'West Outlier Cave Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 22963 + s,
          posX: -11.4, posY: -0.35, posZ: 2.8, yawDeg: -20, width: 3.0, height: 5.0, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('cliff_block', {
          name: 'East Outlier Sea-Cave Bastion',
          combineMode: 'union', stoneTone: 'limestone', seed: 22977 + s,
          posX: 11.4, posY: 0.0, posZ: 2.2, yawDeg: 22, width: 6.4, height: 4.9, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.16, flatBottom: 0.94
        }),
        createRock2Layer('big_boulder', {
          name: 'East Outlier Cave Bore',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 22991 + s,
          posX: 11.4, posY: -0.35, posZ: 2.4, yawDeg: 20, width: 3.0, height: 5.0, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-cave-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 22997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 13 · Fractured Basalt Caprock Wall (V6–V10 Wide Spread)
  'fractured-basalt-caprock-wall': [
    // V6 (W1): Twin separated basalt caprock bastions flanking a faulted talus passage
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'West Ribbed Basalt Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -10, width: 7.2, height: 4.4, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'West Caprock Crown',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23513 + s,
          posX: -7.2, posY: 3.9, posZ: 0.4, yawDeg: -8, width: 8.2, height: 1.4, length: 5.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
        }),
        createRock2Layer('cliff_block', {
          name: 'East Ribbed Basalt Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 10, width: 7.4, height: 4.6, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'East Caprock Crown',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23541 + s,
          posX: 7.2, posY: 4.1, posZ: -0.4, yawDeg: 10, width: 8.4, height: 1.45, length: 5.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
        }),
        createRock2Layer('split_fault', {
          name: 'Caprock Shear Planes',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.4, originZ: 0.0, strikeYawDeg: 8, dipPitchDeg: 16, planeCount: 3, spacing: 5.2,
          macroWavinessAmp: 0.08, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.045, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 23557 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.44, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 23571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Diagonal stepped chain of 3 caprock basalt ramparts across 27m
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Caprock Rampart Cores',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23601 + s,
          width: 6.4, height: 4.4, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94,
          generator: createRock2Generator('array', {
            seed: 23613 + s, arrayMode: 'line', startX: -10.0, startY: 0.0, startZ: 2.8, endX: 10.0, endY: 0.0, endZ: -2.8,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.24, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 22, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Caprock Rampart Crowns',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23629 + s,
          posY: 3.9, width: 7.4, height: 1.4, length: 5.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12,
          generator: createRock2Generator('array', {
            seed: 23613 + s, arrayMode: 'line', startX: -10.0, startY: 3.9, startZ: 2.8, endX: 10.0, endY: 3.9, endZ: -2.8,
            countX: 3, spacingJitter: 0.12, lateralJitter: 0.8, heightVariation: 0.20, scaleMin: 0.88, scaleMax: 1.15, yawJitterDeg: 22, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Caprock Talus Drums',
          combineMode: 'union', stoneTone: 'cobble', seed: 23647 + s,
          posX: 0.0, posY: 0.0, posZ: 1.2, width: 1.4, height: 0.85, length: 1.3, clastStyle: 'angular', roundness: 0.16,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 24.0, scatterLength: 12.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.44, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 23663, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Semicircular shattered basalt caprock amphitheater wall
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Amphitheater Basalt Core Wall',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23701 + s,
          width: 4.8, height: 4.6, length: 4.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.14,
          generator: createRock2Generator('spline', {
            seed: 23713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.54, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Amphitheater Overhanging Caprock Rim',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'basalt', seed: 23729 + s,
          width: 5.4, height: 1.45, length: 5.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12,
          generator: createRock2Generator('spline', {
            seed: 23741 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 4.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 4.1, z: -2.6, scale: 1.04 }, { x: 0.0, y: 4.2, z: -4.8, scale: 1.12 }, { x: 6.0, y: 4.1, z: -2.6, scale: 1.04 }, { x: 11.0, y: 4.0, z: 3.4, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.48, intraBlend: 0.72, uniqueSeeds: 1
          })
        }),
        createRock2Layer('split_fault', {
          name: 'Radial Caprock Cleavage Joints',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.4, originZ: -1.6, strikeYawDeg: 12, dipPitchDeg: 14, planeCount: 4, spacing: 4.4,
          macroWavinessAmp: 0.08, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.045, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 23757 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.46, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 23771, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed field of 6 caprock-crowned basalt towers & broken column aprons
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Dispersed Basalt Pillar Cores',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23801 + s,
          width: 4.2, height: 4.4, length: 4.0, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94,
          generator: createRock2Generator('scatter', {
            seed: 23817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Dispersed Caprock Tower Crowns',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23833 + s,
          posY: 3.8, width: 5.4, height: 1.35, length: 5.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 23817 + s, count: 6, scatterWidth: 23.0, scatterLength: 16.0, minSpacing: 5.4,
            shapeVariety: 0.78, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Pillar Field Angular Talus',
          combineMode: 'union', stoneTone: 'cobble', seed: 23849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.88, length: 1.35, clastStyle: 'angular', roundness: 0.16,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 17.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.46, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 23863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 3-bastion basalt caprock fortress complex spanning 38m
    (s0) => {
      const s = s0 % 53;
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Central Grand Caprock Citadel',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23901 + s,
          posX: 0.0, posY: 0.0, posZ: -2.2, yawDeg: 2, width: 12.2, height: 5.4, length: 5.2, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Grand Caprock Roof',
          combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'basalt', seed: 23917 + s,
          posX: 0.0, posY: 4.8, posZ: -2.0, yawDeg: 2, width: 13.6, height: 1.55, length: 6.0, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.12
        }),
        createRock2Layer('cliff_block', {
          name: 'West Flanking Caprock Bastion',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23933 + s,
          posX: -11.2, posY: 0.0, posZ: 2.2, yawDeg: -22, width: 6.2, height: 4.4, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'West Flanking Caprock Crown',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23947 + s,
          posX: -11.2, posY: 3.9, posZ: 2.2, yawDeg: -22, width: 7.0, height: 1.35, length: 5.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
        }),
        createRock2Layer('cliff_block', {
          name: 'East Flanking Caprock Bastion',
          combineMode: 'union', stoneTone: 'obsidian', seed: 23961 + s,
          posX: 11.2, posY: 0.0, posZ: 2.0, yawDeg: 22, width: 6.2, height: 4.6, length: 4.4, cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, flatBottom: 0.94
        }),
        createRock2Layer('rock_slab', {
          name: 'East Flanking Caprock Crown',
          combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'basalt', seed: 23975 + s,
          posX: 11.2, posY: 4.1, posZ: 2.0, yawDeg: 22, width: 7.0, height: 1.35, length: 5.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.12
        }),
        createRock2Layer('split_fault', {
          name: 'Fortress Conjugate Faults',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 2.6, originZ: -1.0, strikeYawDeg: 8, dipPitchDeg: 14, planeCount: 4, spacing: 5.4,
          macroWavinessAmp: 0.09, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.045, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 23991 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-caprock-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.48, strataFreq: 5.2, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 4, patinaStrength: 0.56, seed: 23997, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 14 · Twin-Portal Limestone Reef Bridge (V6–V10 Wide Spread)
  'twin-portal-reef-bridge': [
    // V6 (W1): Twin separated double-portal reef bridges flanking a dive channel
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'West Reef Bridge Span',
          combineMode: 'union', stoneTone: 'cobble', seed: 24501 + s,
          width: 3.1, height: 3.6, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 24513 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -11.4, y: 0.0, z: 0.8, scale: 1.05 }, { x: -8.6, y: 3.5, z: -0.4, scale: 0.92 }, { x: -5.4, y: 3.4, z: -0.2, scale: 0.92 }, { x: -3.4, y: 0.0, z: 0.6, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'East Reef Bridge Span',
          combineMode: 'union', stoneTone: 'limestone', seed: 24529 + s,
          width: 3.2, height: 3.8, length: 3.5, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 24541 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 3.4, y: 0.0, z: -0.6, scale: 1.05 }, { x: 5.8, y: 3.6, z: 0.4, scale: 0.92 }, { x: 9.0, y: 3.5, z: 0.2, scale: 0.92 }, { x: 11.4, y: 0.0, z: -0.8, scale: 1.05 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Bridge Channel Rubble',
          combineMode: 'union', stoneTone: 'limestone', seed: 24557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.25, height: 0.74, length: 1.15, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 12, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.6, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 24571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): 4-portal continuous S-curve reef bridge causeway spanning 27m
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'S-Curve 4-Portal Reef Causeway',
          combineMode: 'union', stoneTone: 'cobble', seed: 24601 + s,
          width: 3.6, height: 4.5, length: 4.0, boulderStyle: 'angular', roundness: 0.20, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 24613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.6, y: 0.0, z: 2.8, scale: 0.94 }, { x: -4.2, y: 0.1, z: -1.4, scale: 1.08 }, { x: 4.2, y: 0.1, z: -1.8, scale: 1.08 }, { x: 11.6, y: 0.0, z: 2.2, scale: 0.94 }],
            count: 14, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Causeway Crown Ledge',
          combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 24627 + s,
          width: 4.4, height: 1.25, length: 4.2, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.16,
          generator: createRock2Generator('spline', {
            seed: 24613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.2, y: 3.6, z: 2.6, scale: 0.92 }, { x: -4.2, y: 3.8, z: -1.4, scale: 1.06 }, { x: 4.2, y: 3.8, z: -1.8, scale: 1.06 }, { x: 11.2, y: 3.6, z: 2.0, scale: 0.92 }],
            count: 12, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.45, intraBlend: 0.72, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Causeway Portal 1 Cutter',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24641 + s,
          posX: -7.6, posY: -0.35, posZ: 0.6, yawDeg: -16, width: 3.0, height: 4.6, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Causeway Portal 2 Cutter',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24653 + s,
          posX: 0.0, posY: -0.35, posZ: -1.6, yawDeg: 4, width: 3.2, height: 4.8, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Causeway Portal 3 Cutter',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24667 + s,
          posX: 7.8, posY: -0.35, posZ: 0.2, yawDeg: 18, width: 3.0, height: 4.6, length: 7.4, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 24683, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Crescent limestone reef-bridge arc with 4 vaulted portals around an open bay
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Crescent Bay Bridge Massif',
          combineMode: 'union', stoneTone: 'cobble', seed: 24701 + s,
          width: 3.8, height: 4.6, length: 4.0, boulderStyle: 'angular', roundness: 0.20, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 24713 + s, splinePreset: 'arc',
            knots: [{ x: -11.4, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 0.0, y: 0.0, z: -5.0, scale: 1.12 }, { x: 6.2, y: 0.0, z: -2.8, scale: 1.04 }, { x: 11.4, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 14, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'West Bay Bridge Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24729 + s,
          posX: -7.8, posY: -0.35, posZ: -1.0, yawDeg: -42, width: 3.1, height: 4.8, length: 7.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'North-Center Bridge Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24741 + s,
          posX: 0.0, posY: -0.35, posZ: -4.8, yawDeg: 4, width: 3.4, height: 5.0, length: 7.8, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'East Bay Bridge Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
          stoneTone: 'cobble', seed: 24753 + s,
          posX: 7.8, posY: -0.35, posZ: -1.0, yawDeg: 42, width: 3.1, height: 4.8, length: 7.6, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 24769, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed reef-bridge archipelago of 3 separated twin-portal bridge islands
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'North-West Bridge Island',
          combineMode: 'union', stoneTone: 'cobble', seed: 24801 + s,
          width: 3.1, height: 3.8, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 24813 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -12.0, y: 0.0, z: -2.4, scale: 1.04 }, { x: -9.6, y: 3.6, z: -3.2, scale: 0.90 }, { x: -7.2, y: 3.5, z: -3.8, scale: 0.90 }, { x: -5.0, y: 0.0, z: -4.4, scale: 1.04 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'South-Center Main Bridge Island',
          combineMode: 'union', stoneTone: 'limestone', seed: 24829 + s,
          width: 3.3, height: 4.3, length: 3.6, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 24841 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: -3.8, y: 0.0, z: 3.6, scale: 1.06 }, { x: -1.2, y: 4.2, z: 2.6, scale: 0.92 }, { x: 1.6, y: 4.1, z: 2.4, scale: 0.92 }, { x: 4.2, y: 0.0, z: 3.4, scale: 1.06 }],
            count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'North-East Bridge Island',
          combineMode: 'union', stoneTone: 'cobble', seed: 24857 + s,
          width: 3.1, height: 3.8, length: 3.4, boulderStyle: 'angular', roundness: 0.22, flatBottom: 0.88,
          generator: createRock2Generator('spline', {
            seed: 24869 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
            knots: [{ x: 5.4, y: 0.0, z: -4.0, scale: 1.04 }, { x: 7.8, y: 3.6, z: -2.8, scale: 0.90 }, { x: 10.2, y: 3.5, z: -1.8, scale: 0.90 }, { x: 12.2, y: 0.0, z: -0.8, scale: 1.04 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.68, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Archipelago Reef Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 24883 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.35, height: 0.78, length: 1.25, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 16.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 24893, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 5-span grand reef aqueduct complex with outer sea-stack arch wings
    (s0) => {
      const s = s0 % 47;
      const doc = createDefaultRock2Document('stack-sandstone-arch');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Grand Aqueduct Spine Massif',
          combineMode: 'union', stoneTone: 'cobble', seed: 24901 + s,
          width: 4.0, height: 5.2, length: 4.4, boulderStyle: 'angular', roundness: 0.20, flatBottom: 0.90,
          generator: createRock2Generator('spline', {
            seed: 24913 + s, splinePreset: 'scurve',
            knots: [{ x: -13.0, y: 0.0, z: 2.4, scale: 0.96 }, { x: -4.4, y: 0.1, z: -1.6, scale: 1.08 }, { x: 4.4, y: 0.1, z: -1.8, scale: 1.08 }, { x: 13.0, y: 0.0, z: 2.0, scale: 0.96 }],
            count: 16, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.56, intraBlend: 0.68, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Aqueduct West Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 24929 + s,
          posX: -9.0, posY: -0.40, posZ: 0.6, yawDeg: -16, width: 3.3, height: 5.2, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Aqueduct Center-West Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 24941 + s,
          posX: -3.0, posY: -0.40, posZ: -1.4, yawDeg: -6, width: 3.5, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Aqueduct Center-East Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 24953 + s,
          posX: 3.2, posY: -0.40, posZ: -1.4, yawDeg: 6, width: 3.5, height: 5.4, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('big_boulder', {
          name: 'Aqueduct East Portal',
          isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
          stoneTone: 'cobble', seed: 24967 + s,
          posX: 9.2, posY: -0.40, posZ: 0.4, yawDeg: 18, width: 3.3, height: 5.2, length: 8.2, boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
        }),
        createRock2Layer('small_rock', {
          name: 'Grand Aqueduct Scree',
          combineMode: 'union', stoneTone: 'limestone', seed: 24983 + s,
          posX: 0.0, posY: 0.0, posZ: 2.2, width: 1.4, height: 0.82, length: 1.3, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-bridge-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.50, seed: 24993, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 15 · Submarine Sheet-Flow Terraces (V6–V10 Wide Spread)
  'submarine-sheet-flow-terraces': [
    // V6 (W1): Twin separated stepped sheet-lava mesas flanking a graben lava channel
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'West Lower Sheet-Lava Bench',
          combineMode: 'union', stoneTone: 'basalt', seed: 25501 + s,
          posX: -7.2, posY: 0.0, posZ: 0.4, yawDeg: -10, width: 8.2, height: 1.5, length: 7.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'West Upper Sheet-Lava Bench',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 25513 + s,
          posX: -7.6, posY: 1.4, posZ: -0.2, yawDeg: -8, width: 6.2, height: 1.4, length: 5.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'East Lower Sheet-Lava Bench',
          combineMode: 'union', stoneTone: 'basalt', seed: 25529 + s,
          posX: 7.2, posY: 0.0, posZ: -0.4, yawDeg: 12, width: 8.4, height: 1.6, length: 7.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'East Upper Sheet-Lava Bench',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 25541 + s,
          posX: 7.6, posY: 1.5, posZ: -0.8, yawDeg: 10, width: 6.4, height: 1.5, length: 5.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('small_rock', {
          name: 'Sheet-Flow Graben Slabs',
          combineMode: 'union', stoneTone: 'cobble', seed: 25557 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 1.5, height: 0.72, length: 1.4, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 22.0, scatterLength: 10.0, minSpacing: 1.8, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-sheet-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.56, strataFreq: 6.0, cragRoughness: 0.68, microGrain: 0.50, edgeSoften: 0.025, strataTiltDeg: 3, patinaStrength: 0.56, seed: 25571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Sweeping 4-terrace diagonal staircase of volcanic sheet-lava plateaus
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Terrace Step 1 (West)',
          combineMode: 'union', stoneTone: 'basalt', seed: 25601 + s,
          posX: -10.2, posY: 0.0, posZ: 2.8, yawDeg: -12, width: 6.8, height: 1.8, length: 6.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'Terrace Step 2 (Mid-West)',
          combineMode: 'union', stoneTone: 'obsidian', seed: 25613 + s,
          posX: -3.2, posY: 0.0, posZ: 0.8, yawDeg: -4, width: 7.4, height: 2.6, length: 6.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'Terrace Step 3 (Mid-East)',
          combineMode: 'union', stoneTone: 'basalt', seed: 25627 + s,
          posX: 3.6, posY: 0.0, posZ: -1.0, yawDeg: 6, width: 7.6, height: 3.4, length: 6.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'Terrace Step 4 (East Crown)',
          combineMode: 'union', stoneTone: 'obsidian', seed: 25641 + s,
          posX: 10.4, posY: 0.0, posZ: -2.8, yawDeg: 14, width: 6.8, height: 4.2, length: 6.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('split_fault', {
          name: 'Terrace Step Cooling Faults',
          splitMode: 'parallel_family', stoneTone: 'obsidian',
          originX: 0.0, originY: 1.6, originZ: 0.0, strikeYawDeg: 14, dipPitchDeg: 16, planeCount: 3, spacing: 5.6,
          macroWavinessAmp: 0.08, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.04, normalHeave: 0.04, strikeSlip: 0.08, dipSlip: 0.06, seed: 25657 + s
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-sheet-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.58, strataFreq: 6.0, cragRoughness: 0.70, microGrain: 0.50, edgeSoften: 0.025, strataTiltDeg: 3, patinaStrength: 0.56, seed: 25673, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Horseshoe basalt lava-lake terrace rim enclosing a sunken basalt floor
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Lower Lava-Lake Rim Bench',
          combineMode: 'union', stoneTone: 'basalt', seed: 25701 + s,
          width: 6.2, height: 2.0, length: 5.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14,
          generator: createRock2Generator('spline', {
            seed: 25713 + s, splinePreset: 'arc',
            knots: [{ x: -11.0, y: 0.0, z: 3.4, scale: 0.92 }, { x: -6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 0.0, y: 0.0, z: -4.8, scale: 1.12 }, { x: 6.0, y: 0.0, z: -2.6, scale: 1.04 }, { x: 11.0, y: 0.0, z: 3.4, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.50, intraBlend: 0.70, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Upper Lava-Lake Rim Bench',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 25729 + s,
          width: 4.8, height: 1.6, length: 4.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14,
          generator: createRock2Generator('spline', {
            seed: 25741 + s, splinePreset: 'arc',
            knots: [{ x: -9.8, y: 1.9, z: 2.8, scale: 0.90 }, { x: -5.4, y: 2.0, z: -2.6, scale: 1.04 }, { x: 0.0, y: 2.1, z: -4.6, scale: 1.12 }, { x: 5.4, y: 2.0, z: -2.6, scale: 1.04 }, { x: 9.8, y: 1.9, z: 2.8, scale: 0.90 }],
            count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.45, intraBlend: 0.72, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Lava-Lake Floor Slab Fragments',
          combineMode: 'union', stoneTone: 'cobble', seed: 25757 + s,
          posX: 0.0, posY: 0.0, posZ: 1.8, width: 1.6, height: 0.75, length: 1.5, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 20.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-sheet-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.58, strataFreq: 6.0, cragRoughness: 0.70, microGrain: 0.50, edgeSoften: 0.025, strataTiltDeg: 3, patinaStrength: 0.56, seed: 25771, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Dispersed seafloor field of 6 multi-bench volcanic sheet-lava table mesas
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Dispersed Sheet-Lava Base Mesas',
          combineMode: 'union', stoneTone: 'basalt', seed: 25801 + s,
          width: 6.2, height: 1.8, length: 5.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 25817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.6,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Dispersed Upper Mesa Benches',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 25833 + s,
          posY: 1.6, width: 4.4, height: 1.4, length: 4.0, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14,
          generator: createRock2Generator('scatter', {
            seed: 25817 + s, count: 6, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 5.6,
            shapeVariety: 0.76, scaleMin: 0.80, scaleMax: 1.25, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Mesa Field Quenched Crusts',
          combineMode: 'union', stoneTone: 'cobble', seed: 25849 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.45, height: 0.72, length: 1.35, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-sheet-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.74, strataStrength: 0.58, strataFreq: 6.0, cragRoughness: 0.70, microGrain: 0.50, edgeSoften: 0.025, strataTiltDeg: 3, patinaStrength: 0.56, seed: 25863, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental 4-bench central lava plateau flanked by wide satellite terrace wings
    (s0) => {
      const s = s0 % 43;
      const doc = createDefaultRock2Document('stack-sheet-terraces');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Central Plateau Bench 1',
          combineMode: 'union', stoneTone: 'basalt', seed: 25901 + s,
          posX: 0.0, posY: 0.0, posZ: -1.4, yawDeg: 4, width: 14.4, height: 1.6, length: 9.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Plateau Bench 2',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'obsidian', seed: 25913 + s,
          posX: -0.4, posY: 1.5, posZ: -1.8, yawDeg: 2, width: 11.2, height: 1.5, length: 7.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Plateau Bench 3',
          combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'basalt', seed: 25925 + s,
          posX: -0.8, posY: 2.9, posZ: -2.2, yawDeg: -2, width: 7.8, height: 1.4, length: 5.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'West Satellite Lava Terrace',
          combineMode: 'union', stoneTone: 'obsidian', seed: 25939 + s,
          posX: -11.4, posY: 0.0, posZ: 2.6, yawDeg: -22, width: 6.8, height: 2.4, length: 5.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('rock_slab', {
          name: 'East Satellite Lava Terrace',
          combineMode: 'union', stoneTone: 'obsidian', seed: 25953 + s,
          posX: 11.4, posY: 0.0, posZ: 2.2, yawDeg: 22, width: 6.8, height: 2.5, length: 5.8, planShape: 'plate', dipAngleDeg: 3, roundness: 0.14
        }),
        createRock2Layer('small_rock', {
          name: 'Plateau Fore-Bench Rubble',
          combineMode: 'union', stoneTone: 'cobble', seed: 25969 + s,
          posX: 0.0, posY: 0.0, posZ: 3.4, width: 1.55, height: 0.78, length: 1.45, clastStyle: 'angular', roundness: 0.14,
          generator: createRock2Generator('scatter', { count: 16, scatterWidth: 26.0, scatterLength: 14.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.68, scaleMax: 1.38, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-sheet-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.60, strataFreq: 6.0, cragRoughness: 0.72, microGrain: 0.50, edgeSoften: 0.025, strataTiltDeg: 3, patinaStrength: 0.56, seed: 25983, simDriven: false } }
      ];
      return doc;
    }
  ],

  // 16 · Submerged Karst Labyrinth Pillars (V6–V10 Wide Spread)
  'karst-labyrinth-pillars': [
    // V6 (W1): Twin separated karst pillar clusters flanking a limestone floor surgeway
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'West Karst Pillar Cluster',
          combineMode: 'union', stoneTone: 'limestone', seed: 26501 + s,
          posX: -7.2, posZ: 0.4, width: 2.4, height: 6.2, length: 2.3, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('array', {
            seed: 26513 + s, arrayMode: 'radial', radialCount: 5, ringRadius: 3.2, arcAngleDeg: 360, faceCenter: 0,
            heightVariation: 0.26, scaleVariation: 0.18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Karst Pillar Cluster',
          combineMode: 'union', stoneTone: 'cobble', seed: 26529 + s,
          posX: 7.2, posZ: -0.4, width: 2.4, height: 6.5, length: 2.3, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('array', {
            seed: 26541 + s, arrayMode: 'radial', radialCount: 5, ringRadius: 3.3, arcAngleDeg: 360, faceCenter: 0,
            heightVariation: 0.26, scaleVariation: 0.18, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'East Cluster Canopy Lintel',
          combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 26557 + s,
          posX: 7.2, posY: 4.5, posZ: -0.4, yawDeg: 10, width: 6.2, height: 1.05, length: 4.6, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.20
        })
      ];
      doc.weatheringStack = [
        { id: 'w1-karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.72, basalNotchDepth: 0.56, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.54, stainStrength: 0.52, seed: 26571, simDriven: false } }
      ];
      return doc;
    },
    // V7 (W2): Winding karst-tower reef archipelago stretching 27m across seabed
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Winding Karst Tower Chain',
          combineMode: 'union', stoneTone: 'limestone', seed: 26601 + s,
          width: 2.5, height: 6.6, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('spline', {
            seed: 26613 + s, splinePreset: 'scurve',
            knots: [{ x: -11.0, y: 0.0, z: 3.0, scale: 0.88 }, { x: -4.0, y: 0.0, z: -1.6, scale: 1.08 }, { x: 4.0, y: 0.0, z: 1.6, scale: 1.06 }, { x: 11.0, y: 0.0, z: -2.8, scale: 0.92 }],
            count: 11, alignToTangent: 1, spacingJitter: 0.22, lateralJitter: 1.4, heightVariation: 0.32, shapeVariety: 0.65, intraBlend: 0.0, uniqueSeeds: 1
          })
        }),
        createRock2Layer('rock_slab', {
          name: 'Mid-Chain Karst Lintel Bridge',
          combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 26629 + s,
          posX: 0.0, posY: 4.4, posZ: 0.0, yawDeg: -14, width: 7.4, height: 1.10, length: 3.6, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.20
        })
      ];
      doc.weatheringStack = [
        { id: 'w2-karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.72, basalNotchDepth: 0.56, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.54, stainStrength: 0.52, seed: 26647, simDriven: false } }
      ];
      return doc;
    },
    // V8 (W3): Broad semicircular karst-tower amphitheater ring around an inner karst shrine
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Amphitheater Karst Colonnade Ring',
          combineMode: 'union', stoneTone: 'limestone', seed: 26701 + s,
          width: 2.5, height: 6.4, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('array', {
            seed: 26713 + s, arrayMode: 'radial', radialCount: 11, ringRadius: 9.2, arcAngleDeg: 215, faceCenter: 1,
            heightVariation: 0.32, scaleVariation: 0.22, uniqueSeeds: 1
          })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Inner Ring Sentinel Spire',
          combineMode: 'union', stoneTone: 'cobble', seed: 26729 + s,
          posX: 0.0, posY: 0.0, posZ: 0.6, width: 3.2, height: 7.4, length: 3.0, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 5, fluteDepth: 0.24, flatCap: 0.16
        })
      ];
      doc.weatheringStack = [
        { id: 'w3-karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.74, basalNotchDepth: 0.58, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.54, stainStrength: 0.52, seed: 26747, simDriven: false } }
      ];
      return doc;
    },
    // V9 (W4): Wide dispersed karst labyrinth field of 14 scattered limestone pillars
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Dispersed Karst Labyrinth Field',
          combineMode: 'union', stoneTone: 'limestone', seed: 26801 + s,
          width: 2.5, height: 6.4, length: 2.4, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('scatter', {
            seed: 26817 + s, count: 14, scatterWidth: 24.0, scatterLength: 17.0, minSpacing: 3.2,
            shapeVariety: 0.80, scaleMin: 0.72, scaleMax: 1.38, uniqueSeeds: 1
          })
        }),
        createRock2Layer('small_rock', {
          name: 'Labyrinth Floor Karst Rubble',
          combineMode: 'union', stoneTone: 'cobble', seed: 26833 + s,
          posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.35, height: 0.80, length: 1.25, clastStyle: 'subrounded', roundness: 0.28,
          generator: createRock2Generator('scatter', { count: 14, scatterWidth: 25.0, scatterLength: 18.0, minSpacing: 2.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w4-karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.74, basalNotchDepth: 0.58, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.54, stainStrength: 0.52, seed: 26849, simDriven: false } }
      ];
      return doc;
    },
    // V10 (W5): Monumental triple-citadel karst tower metropolis with dual sky-bridges
    (s0) => {
      const s = s0 % 41;
      const doc = createDefaultRock2Document('stack-karst-towers');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Central Grand Karst Citadel',
          combineMode: 'union', stoneTone: 'limestone', seed: 26901 + s,
          width: 2.6, height: 7.6, length: 2.5, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.22, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.18,
          generator: createRock2Generator('array', { arrayMode: 'grid2d', startX: -3.2, startZ: -3.0, endX: 3.2, endZ: 0.6, countX: 3, countZ: 2, heightVariation: 0.24, scaleVariation: 0.16, uniqueSeeds: 1 })
        }),
        createRock2Layer('rock_slab', {
          name: 'Central Citadel Sky-Bridge',
          combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'cobble', seed: 26917 + s,
          posX: 0.0, posY: 5.2, posZ: -1.2, yawDeg: 4, width: 8.6, height: 1.25, length: 4.8, planShape: 'ledge', dipAngleDeg: 3, roundness: 0.20
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'West Karst Satellite Cluster',
          combineMode: 'union', stoneTone: 'limestone', seed: 26933 + s,
          posX: -10.8, posZ: 2.4, width: 2.3, height: 5.8, length: 2.2, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.4, arcAngleDeg: 360, heightVariation: 0.28, uniqueSeeds: 1 })
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'East Karst Satellite Cluster',
          combineMode: 'union', stoneTone: 'cobble', seed: 26949 + s,
          posX: 10.8, posZ: 2.0, width: 2.3, height: 6.0, length: 2.2, spireStyle: 'karst_razor', facetSides: 8, roundness: 0.22, taper: 0.24, buttressRibs: 4, fluteDepth: 0.22, flatCap: 0.18,
          generator: createRock2Generator('array', { arrayMode: 'radial', radialCount: 4, ringRadius: 2.4, arcAngleDeg: 360, heightVariation: 0.28, uniqueSeeds: 1 })
        })
      ];
      doc.weatheringStack = [
        { id: 'w5-karst-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.76, basalNotchDepth: 0.60, basalNotchHeight: 0.18, cornerRound: 0.34, solutionPitting: 0.56, stainStrength: 0.52, seed: 26963, simDriven: false } }
      ];
      return doc;
    }
  ]
};
