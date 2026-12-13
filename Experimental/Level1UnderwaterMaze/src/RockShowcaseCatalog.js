import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator,
  buildRock2SplinePresetKnots,
  getRock2WeatheringPreset,
  buildRock2WeatheringPresetLayers,
  createDefaultRock2WeatheringSim,
  stepRock2WeatheringSimulation,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';
import {
  buildMarineSeaArchGeometry,
  buildUnderwaterCaveSystemGeometry
} from './UnderwaterCaveGenerator.js?v=17';

const MARINE_STRATA_WEATHERING = (seed = 1903) => ([
  {
    id: 'subsea-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.72,
      strataStrength: 0.76,
      strataFreq: 4.6,
      cragRoughness: 0.62,
      microGrain: 0.38,
      edgeSoften: 0.08,
      strataTiltDeg: 6,
      patinaStrength: 0.44,
      seed,
      simDriven: false
    }
  }
]);

const SUBSEA_DISSOLUTION_WEATHERING = (seed = 6203) => ([
  {
    id: 'subsea-strata',
    type: 'basic_weathering',
    enabled: true,
    params: {
      strength: 0.56,
      strataStrength: 0.58,
      strataFreq: 4.0,
      cragRoughness: 0.48,
      microGrain: 0.34,
      edgeSoften: 0.14,
      strataTiltDeg: 4,
      patinaStrength: 0.40,
      seed: seed + 17,
      simDriven: false
    }
  },
  {
    id: 'subsea-chem',
    type: 'chemical_dissolution',
    enabled: true,
    params: {
      strength: 0.78,
      basalNotchDepth: 0.72,
      basalNotchHeight: 0.14,
      cornerRound: 0.48,
      solutionPitting: 0.52,
      stainStrength: 0.65,
      seed,
      simDriven: false
    }
  }
]);

const SUBSEA_HONEYCOMB_WEATHERING = (seed = 7309) => ([
  ...SUBSEA_DISSOLUTION_WEATHERING(seed + 11),
  {
    id: 'subsea-tafoni',
    type: 'tafoni_honeycomb',
    enabled: true,
    params: {
      strength: 0.58,
      cavityScale: 1.25,
      cavityDepth: 0.78,
      shelterBias: 0.80,
      heightMin: 0.06,
      heightMax: 0.86,
      tier2Weight: 0.70,
      ribThickness: 1.25,
      stainStrength: 0.55,
      seed,
      simDriven: false
    }
  }
]);

/**
 * 16 100% Authentic Underwater / Submarine Rock Formations (Zero Desert Rocks, Zero Repetition).
 */
export const SHOWCASE_EXHIBITS = [
  {
    id: 'submerged-sea-arch',
    code: '01',
    name: 'Submerged Limestone Sea Arch',
    badge: 'WAVE-ERODED ARCH',
    recipe: 'Pure-SDF Marine Limestone Arch · Flared Reef Buttresses & Surge Throat',
    targetSpan: 11.4,
    camYawDeg: 28,
    camPitchDeg: 16,
    buildPureSdf: (seed) => buildMarineSeaArchGeometry('flying_buttress', seed)
  },
  {
    id: 'wave-cut-limestone-ledge',
    code: '02',
    name: 'Wave-Cut Limestone Reef Ledge',
    badge: 'TIDAL UNDERCUT',
    recipe: 'Stepped Marine Carbonate Plates · Basal Surge Notch & Solution Pits',
    resolution: 68,
    taubinPasses: 0,
    targetSpan: 10.6,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        createRock2Layer('rock_slab', {
          name: 'Lower Reef Shelf Plate',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7603 + (seed % 79),
          width: 7.4, height: 1.8, length: 4.8,
          planShape: 'plate', dipAngleDeg: 4, roundness: 0.14, edgeTaper: 0.18
        }),
        createRock2Layer('rock_slab', {
          name: 'Overhanging Carbonate Shelf',
          combineMode: 'smooth_union',
          blendRadius: 0.35,
          stoneTone: 'limestone',
          seed: 7619 + (seed % 79),
          posX: -0.4, posY: 1.9, posZ: 0.5,
          width: 6.4, height: 1.6, length: 4.4,
          planShape: 'plate', dipAngleDeg: 6, roundness: 0.16, edgeTaper: 0.22
        }),
        createRock2Layer('cliff_block', {
          name: 'Upper Reef Crest Wall',
          combineMode: 'smooth_union',
          blendRadius: 0.35,
          stoneTone: 'cobble',
          seed: 7641 + (seed % 79),
          posX: 0.4, posY: 2.8, posZ: -0.6,
          width: 5.2, height: 2.8, length: 3.2,
          cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.18
        })
      ];
      doc.weatheringStack = SUBSEA_HONEYCOMB_WEATHERING(7601);
      return doc;
    }
  },
  {
    id: 'pillow-basalt-mound',
    code: '03',
    name: 'Submarine Pillow Basalt Flow',
    badge: 'VOLCANIC SEAFLOOR',
    recipe: 'Dark Basalt & Obsidian Lava Lobes · Underwater Quenched Bulbous Flow',
    resolution: 66,
    taubinPasses: 1,
    targetSpan: 10.4,
    camYawDeg: 38,
    camPitchDeg: 22,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-smooth-rock');
      doc.layers = [
        createRock2Layer('smooth_rock', {
          name: 'Primary Basalt Pillow Dome',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 3318 + (seed % 83),
          width: 4.6, height: 2.8, length: 4.0,
          smoothStyle: 'dome', roundness: 0.90, softFacets: 0.12, flatBottom: 0.65
        }),
        createRock2Layer('smooth_rock', {
          name: 'Clustered Extruded Lava Pillows',
          combineMode: 'smooth_union',
          blendRadius: 0.38,
          stoneTone: 'basalt',
          seed: 3364 + (seed % 83),
          posX: 0.8, posY: 0.2, posZ: 0.6,
          width: 2.5, height: 1.8, length: 2.2,
          smoothStyle: 'cobble', roundness: 0.92, softFacets: 0.08, flatBottom: 0.35,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan',
            count: 9,
            outerRadius: 4.4,
            fanSpreadDeg: 300,
            pileHeight: 1.45,
            scaleMin: 0.68,
            scaleMax: 1.32,
            uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(3307);
      return doc;
    }
  },
  {
    id: 'submerged-basalt-colonnade',
    code: '04',
    name: 'Submerged Basalt Columnar Reef',
    badge: 'HEX + BALL-SOCKET',
    recipe: 'Volcanic Organ-Pipe Basalt Cliff & Hexagonal Seabed Terrace',
    resolution: 64,
    taubinPasses: 0,
    targetSpan: 11.0,
    camYawDeg: 32,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-basalt-colonnade');
      doc.layers = [
        createRock2Layer('basalt_column', {
          name: 'Submerged Organ-Pipe Basalt Wall',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 5518 + (seed % 67),
          width: 1.18, height: 6.0, length: 1.18,
          basaltStyle: 'ball_socket', polygonSides: 6, irregularity: 0.08,
          edgeBevel: 0.07, capTilt: 0.08, socketDish: -0.22, pinchBands: 0.05,
          generator: createRock2Generator('array', {
            seed: 5540 + (seed % 67),
            arrayMode: 'colonnade_wall',
            startX: -5.2, startY: 0.0, startZ: -1.3,
            endX: 5.2, endY: 0.0, endZ: -0.5,
            countX: 10, colonnadeRanks: 3, cellSpacing: 1.05,
            terraceSteps: 6, terraceDrop: 0.56, radialLeanDeg: 3.2,
            heightVariation: 0.16, scaleVariation: 0.06, yawJitterDeg: 18, tiltJitterDeg: 1.5,
            shapeVariety: 0.58, uniqueSeeds: 1
          })
        }),
        createRock2Layer('basalt_column', {
          name: 'Seafloor Hexagonal Reef Step',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 5620 + (seed % 67),
          posZ: 1.65, width: 1.15, height: 2.3, length: 1.15,
          basaltStyle: 'ball_socket', polygonSides: 6, irregularity: 0.06, edgeBevel: 0.08,
          generator: createRock2Generator('array', {
            seed: 5688 + (seed % 67),
            arrayMode: 'hex', hexRings: 2, cellSpacing: 1.04,
            terraceSteps: 5, terraceDrop: 0.62, radialLeanDeg: 1.5,
            heightVariation: 0.14, scaleVariation: 0.04, yawJitterDeg: 12, uniqueSeeds: 1
          })
        })
      ];
      return doc;
    }
  },
  {
    id: 'phreatic-sea-cave',
    code: '05',
    name: 'Flooded Phreatic Sea-Cave Vault',
    badge: 'KARST CAVERN',
    recipe: 'Pure-SDF Submarine Karst Tunnel · Dissolved Scalloped Roof & Skylight',
    targetSpan: 11.8,
    camYawDeg: 22,
    camPitchDeg: 14,
    buildPureSdf: (seed) => buildUnderwaterCaveSystemGeometry('cathedral', seed)
  },
  {
    id: 'spur-and-groove-buttress',
    code: '06',
    name: 'Spur-and-Groove Reef Buttress',
    badge: 'SURGE CHANNELS',
    recipe: 'Parallel Carbonate Limestone Spurs Carved by Wave Surge Grooves',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 11.2,
    camYawDeg: 38,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Primary Reef Spine',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7820 + (seed % 59),
          width: 9.8, height: 4.4, length: 1.75,
          linearStyle: 'strike_rib', dipTiltDeg: 8, crestSharpness: 0.45,
          spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.32, strikeBow: 0.12, roundness: 0.22
        }),
        createRock2Layer('linear_dike', {
          name: 'Parallel Surge-Groove Spurs',
          combineMode: 'smooth_union',
          blendRadius: 0.28,
          stoneTone: 'limestone',
          seed: 7904 + (seed % 59),
          width: 7.4, height: 3.1, length: 1.45,
          linearStyle: 'hogback_flatiron', dipTiltDeg: 16, crestSharpness: 0.42,
          spineSegments: 3, crestUndulation: 0.28, wallTaper: 0.26, roundness: 0.24,
          generator: createRock2Generator('array', {
            seed: 7931 + (seed % 59),
            arrayMode: 'parallel_fins', countZ: 4, countX: 1,
            finCorridorWidth: 2.75, finLengthVar: 0.30, rowStagger: 0.25,
            heightVariation: 0.24, scaleVariation: 0.14, yawJitterDeg: 4, tiltJitterDeg: 2,
            shapeVariety: 0.72, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = SUBSEA_DISSOLUTION_WEATHERING(7801);
      return doc;
    }
  },
  {
    id: 'hydrothermal-vent-chimneys',
    code: '07',
    name: 'Deep-Sea Hydrothermal Chimneys',
    badge: 'BLACK SMOKER VENTS',
    recipe: 'Clustered Obsidian & Basalt Sulfide Chimneys on Volcanic Mound',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 10.6,
    camYawDeg: 30,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-bryce-hoodoos');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Primary Sulfide Vent Spire',
          combineMode: 'union',
          stoneTone: 'obsidian',
          seed: 6304 + (seed % 71),
          width: 3.2, height: 7.8, length: 3.0,
          spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.16,
          taper: 0.56, buttressRibs: 4, fluteDepth: 0.28, twistDeg: 12, flatCap: 0.08
        }),
        createRock2Layer('spire_pinnacle', {
          name: 'Satellite Smoker Chimneys',
          combineMode: 'smooth_union',
          blendRadius: 0.40,
          stoneTone: 'basalt',
          seed: 6318 + (seed % 71),
          width: 2.1, height: 5.4, length: 2.0,
          spireStyle: 'karst_razor', facetSides: 7, roundness: 0.18,
          taper: 0.52, buttressRibs: 3, fluteDepth: 0.22,
          generator: createRock2Generator('array', {
            arrayMode: 'radial', radialCount: 4, ringRadius: 2.4,
            arcAngleDeg: 280, spacingJitter: 0.28, scaleVariation: 0.30,
            heightVariation: 0.34, yawJitterDeg: 120, tiltJitterDeg: 6,
            shapeVariety: 0.80, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Basalt Vent Mound Base',
          combineMode: 'smooth_union',
          blendRadius: 0.55,
          stoneTone: 'cobble',
          seed: 6329 + (seed % 71),
          width: 6.4, height: 2.4, length: 5.8,
          boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.70
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(6391);
      return doc;
    }
  },
  {
    id: 'blue-hole-cenote',
    code: '08',
    name: 'Sunken Marine Blue-Hole Cenote',
    badge: 'KARST SINKHOLE',
    recipe: 'Pure-SDF Collapsed Underwater Limestone Sinkhole & Central Altar Spire',
    targetSpan: 11.8,
    camYawDeg: 32,
    camPitchDeg: 24,
    buildPureSdf: (seed) => buildUnderwaterCaveSystemGeometry('cenote', seed)
  },
  {
    id: 'natural-reef-bridge',
    code: '09',
    name: 'Submerged Natural Reef Bridge',
    badge: 'SURGE BRIDGE',
    recipe: 'Pure-SDF Thick-Crowned Carbonate Reef Span & Grounded Seafloor Piers',
    targetSpan: 11.4,
    camYawDeg: 24,
    camPitchDeg: 15,
    buildPureSdf: (seed) => buildMarineSeaArchGeometry('natural_bridge', seed)
  },
  {
    id: 'tidal-surge-cliff',
    code: '10',
    name: 'Submarine Canyon Headwall Cliff',
    badge: '3D SPLINE CLIFF',
    recipe: 'Curved Marine Limestone Headwall · Toe Buttress & Seabed Scree',
    resolution: 64,
    taubinPasses: 0,
    targetSpan: 11.2,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Curved Submarine Headwall',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7042 + (seed % 91),
          posZ: -0.9, width: 3.1, height: 5.5, length: 2.8,
          cliffProfile: 'vertical', roundness: 0.14, batterTaper: 0.16,
          generator: createRock2Generator('spline', {
            splinePreset: 'arc',
            knots: [
              { x: -4.8, y: 0.0, z: 1.15, scale: 0.94 },
              { x: -1.6, y: 0.2, z: -0.95, scale: 1.06 },
              { x: 1.6, y: 0.1, z: -0.95, scale: 1.04 },
              { x: 4.8, y: 0.0, z: 1.15, scale: 0.92 }
            ],
            count: 6, alignToTangent: 1, spacingJitter: 0.10, shapeVariety: 0.72,
            heightVariation: 0.18, scaleVariation: 0.12, intraBlend: 0.28, uniqueSeeds: 1
          })
        }),
        createRock2Layer('big_boulder', {
          name: 'Seafloor Buttress Boulder',
          combineMode: 'smooth_union',
          blendRadius: 0.42,
          stoneTone: 'limestone',
          seed: 2188 + (seed % 91),
          posX: -1.45, posY: 0.0, posZ: 1.05, yawDeg: 22,
          width: 3.4, height: 2.6, length: 2.9, boulderStyle: 'angular', roundness: 0.20
        }),
        createRock2Layer('small_rock', {
          name: 'Current-Sorted Reef Talus',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 5190 + (seed % 91),
          posX: 0.9, posY: 0.0, posZ: 1.55, width: 0.95, height: 0.62, length: 0.82,
          clastStyle: 'subrounded', roundness: 0.34,
          generator: createRock2Generator('splatter', {
            splatterMode: 'talus_fan', count: 12, outerRadius: 3.2,
            fanSpreadDeg: 115, pileHeight: 0.32, scaleMin: 0.45, scaleMax: 1.20, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(7001);
      return doc;
    }
  },
  {
    id: 'karst-sea-stack',
    code: '11',
    name: 'Submerged Karst Sea-Stack Horn',
    badge: 'SEA-STACK REEF',
    recipe: 'Wave-Carved Marine Limestone Spire & Fluted Reef Shoulder',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 10.6,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-cliff-outcrop');
      doc.layers = [
        createRock2Layer('spire_pinnacle', {
          name: 'Primary Submerged Sea-Stack',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 6410 + (seed % 61),
          width: 3.8, height: 7.4, length: 3.5,
          spireStyle: 'karst_razor', facetSides: 8, roundness: 0.16,
          taper: 0.50, buttressRibs: 4, fluteDepth: 0.24, twistDeg: 10, bendX: 0.10, flatCap: 0.04
        }),
        createRock2Layer('cliff_block', {
          name: 'Undercut Reef Base',
          combineMode: 'smooth_union',
          blendRadius: 0.48,
          stoneTone: 'cobble',
          seed: 6428 + (seed % 61),
          posX: 1.4, posY: 0.0, posZ: 0.8,
          width: 5.4, height: 3.0, length: 4.4,
          cliffProfile: 'rampart', roundness: 0.16, batterTaper: 0.28
        })
      ];
      doc.weatheringStack = SUBSEA_DISSOLUTION_WEATHERING(6401);
      return doc;
    }
  },
  {
    id: 'seafloor-fault-monolith',
    code: '12',
    name: 'Seafloor Rift-Faulted Granite',
    badge: 'TECTONIC RIFT',
    recipe: 'Wet Seafloor Granite Block Cleaved by Submarine Normal Fault',
    resolution: 70,
    taubinPasses: 0,
    targetSpan: 9.6,
    camYawDeg: 28,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-cleaved-jigsaw-monolith');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Seafloor Granite Massif',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 7112 + (seed % 53),
          width: 4.8, height: 4.4, length: 4.2,
          boulderStyle: 'angular', facetCount: 14, roundness: 0.20, angularity: 0.26, taper: 0.14, flatBottom: 0.88
        }),
        createRock2Layer('split_fault', {
          name: 'Inclined Submarine Rift Fault',
          splitMode: 'single_plane',
          stoneTone: 'basalt',
          originX: 0.15, originY: 1.85, originZ: 0.0,
          strikeYawDeg: 22.0, dipPitchDeg: 68.0,
          macroWavinessAmp: 0.22, macroWavelength: 2.30,
          microJaggednessAmp: 0.055, microFrequency: 3.40, octaves: 3, anisotropyStretch: 1.55,
          crackGapWidth: 0.08, lipChamfer: 0.05, normalHeave: 0.26, strikeSlip: 0.42,
          dipSlip: 0.34, hingeTiltDeg: 9.5, gravitySettle: 0.14,
          seed: 1409 + (seed % 53)
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(7103);
      return doc;
    }
  },
  {
    id: 'conjugate-shelf-escarpment',
    code: '13',
    name: 'Submarine Conjugate Shear Cliff',
    badge: 'SHEAR ESCARPMENT',
    recipe: 'Dark Basalt-Slate Continental Shelf Cliff · Conjugate X-Shear Planes',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 10.6,
    camYawDeg: 24,
    camPitchDeg: 16,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
      doc.layers = [
        createRock2Layer('cliff_block', {
          name: 'Continental Shelf Basalt Wall',
          combineMode: 'union',
          stoneTone: 'basalt',
          seed: 8310 + (seed % 47),
          width: 6.4, height: 5.0, length: 4.0,
          cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
        }),
        createRock2Layer('split_fault', {
          name: 'Conjugate Submarine Shear Pair',
          splitMode: 'conjugate_pair',
          stoneTone: 'cobble',
          originX: 0.0, originY: 2.2, originZ: 0.0,
          strikeYawDeg: 8.0, dipPitchDeg: 78.0, conjugateAngleDeg: 58.0,
          planeCount: 3, spacing: 1.75, spacingJitter: 0.16, dipJitterDeg: 2.0,
          macroWavinessAmp: 0.16, macroWavelength: 2.60, microJaggednessAmp: 0.04,
          crackGapWidth: 0.06, lipChamfer: 0.04, normalHeave: 0.12, strikeSlip: 0.24,
          dipSlip: 0.26, hingeTiltDeg: 3.5, gravitySettle: 0.08,
          seed: 2207 + (seed % 47)
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(8301);
      return doc;
    }
  },
  {
    id: 'bioeroded-reef-monolith',
    code: '14',
    name: 'Bio-Eroded Karst Reef Block',
    badge: 'ALVEOLAR SOLUTION',
    recipe: 'Carbonate Reef Outcrop · Tidal Undercut Notch & Submarine Pitting',
    resolution: 74,
    taubinPasses: 1,
    targetSpan: 9.2,
    camYawDeg: 40,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-big-boulder');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Submerged Carbonate Reef Block',
          stoneTone: 'limestone',
          seed: 2104 + (seed % 67),
          width: 5.4, height: 4.8, length: 5.0,
          boulderStyle: 'blocky', facetCount: 12, roundness: 0.24
        })
      ];
      const preset = getRock2WeatheringPreset('karst_tafoni_karren');
      doc.weatheringPresetId = preset.id;
      doc.weatheringStack = buildRock2WeatheringPresetLayers(preset.id);
      doc.weatheringSim = createDefaultRock2WeatheringSim({ climate: preset.climate, ...(preset.simOverrides || {}) });
      stepRock2WeatheringSimulation(doc.weatheringSim, 0);
      return doc;
    }
  },
  {
    id: 'tilted-shelf-strike-ledge',
    code: '15',
    name: 'Tilted Shelf Limestone Hogback',
    badge: 'STRIKE DIP LEDGE',
    recipe: 'Uplifted Marine Bedding Dip Ridge & Submerged Shoulder Buttress',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 11.2,
    camYawDeg: 34,
    camPitchDeg: 18,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-linear-dike-fins');
      doc.layers = [
        createRock2Layer('linear_dike', {
          name: 'Dipping Shelf Bedding Ridge',
          combineMode: 'union',
          stoneTone: 'limestone',
          seed: 6101 + (seed % 73),
          width: 10.6, height: 5.6, length: 4.0,
          linearStyle: 'hogback_flatiron', dipTiltDeg: 24, crestSharpness: 0.56,
          spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.34, strikeBow: 0.24, roundness: 0.14
        }),
        createRock2Layer('big_boulder', {
          name: 'Reef Shoulder Buttress',
          combineMode: 'smooth_union',
          blendRadius: 0.45,
          stoneTone: 'cobble',
          seed: 6119 + (seed % 73),
          posX: 2.0, posY: 0.0, posZ: 1.3, yawDeg: 18,
          width: 4.8, height: 3.6, length: 4.0,
          boulderStyle: 'subrounded', facetCount: 11, roundness: 0.24, flatBottom: 0.45
        })
      ];
      doc.weatheringStack = MARINE_STRATA_WEATHERING(6111);
      return doc;
    }
  },
  {
    id: 'surge-tumbled-boulder-bed',
    code: '16',
    name: 'Surge-Tumbled Seafloor Boulders',
    badge: 'MIXED REEF TALUS',
    recipe: 'Current-Sorted Wet Basalt & Granite Seafloor Boulder Array',
    resolution: 66,
    taubinPasses: 0,
    targetSpan: 11.0,
    camYawDeg: 36,
    camPitchDeg: 20,
    buildDoc: (seed) => {
      const doc = createDefaultRock2Document('stack-varied-array');
      doc.layers = [
        createRock2Layer('big_boulder', {
          name: 'Seafloor Surge Boulder Ridge',
          combineMode: 'union',
          stoneTone: 'cobble',
          seed: 2410 + (seed % 89),
          width: 2.5, height: 2.2, length: 2.3,
          boulderStyle: 'subrounded', roundness: 0.28, flatBottom: 0.35,
          generator: createRock2Generator('array', {
            arrayMode: 'line',
            startX: -5.2, startY: 0.0, startZ: 0.8,
            endX: 5.2, endY: 0.0, endZ: -0.8,
            countX: 6, rockPoolMode: 'mixed_boulders',
            shapeVariety: 0.88, aspectVariation: 0.35,
            scaleMin: 0.68, scaleMax: 1.35, spacingJitter: 0.38,
            lateralJitter: 0.32, yawJitterDeg: 180, tiltJitterDeg: 14,
            intraBlend: 0.0, uniqueSeeds: 1
          })
        })
      ];
      doc.weatheringStack = SUBSEA_DISSOLUTION_WEATHERING(2401);
      return doc;
    }
  }
];

function ensureAOAttribute(geo) {
  if (geo.getAttribute('aAO')) return;
  const col = geo.getAttribute('color');
  const pos = geo.getAttribute('position');
  const count = pos ? pos.count : 0;
  const ao = new Float32Array(count);
  if (col) {
    for (let i = 0; i < count; i++) {
      const lum = col.getX(i) * 0.299 + col.getY(i) * 0.587 + col.getZ(i) * 0.114;
      ao[i] = Math.max(0.18, Math.min(1.0, 0.35 + lum * 0.78));
    }
  } else {
    ao.fill(0.9);
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
}

export function bakeExhibitBufferGeometry(spec, seed = 4107) {
  let geo = null;
  let triangles = 0;
  let bakeMs = 0;

  if (typeof spec.buildPureSdf === 'function') {
    const t0 = performance.now();
    geo = spec.buildPureSdf(seed);
    bakeMs = Math.round(performance.now() - t0);
    triangles = geo.index ? Math.round(geo.index.count / 3) : 0;
    ensureAOAttribute(geo);
  } else {
    const doc = spec.buildDoc(seed);
    const compiled = compileRock2Stack(doc);
    const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
      resolution: spec.resolution || 66,
      taubinPasses: spec.taubinPasses ?? 0
    });
    triangles = sdfStats.triangles;
    bakeMs = sdfStats.bakeMs;

    geo = new THREE.BufferGeometry();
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
  }

  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (bb) {
    const sizeX = Math.max(0.1, bb.max.x - bb.min.x);
    const sizeY = Math.max(0.1, bb.max.y - bb.min.y);
    const sizeZ = Math.max(0.1, bb.max.z - bb.min.z);
    const maxSpan = Math.max(sizeX, sizeY, sizeZ);
    const scale = (spec.targetSpan || 10.2) / maxSpan;
    const cx = 0.5 * (bb.min.x + bb.max.x);
    const cz = 0.5 * (bb.min.z + bb.max.z);
    geo.translate(-cx, -bb.min.y, -cz);
    geo.scale(scale, scale, scale);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();

  return { geometry: geo, triangles, bakeMs };
}
