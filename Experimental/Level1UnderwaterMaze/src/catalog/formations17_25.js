import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator,
  buildVariantDoc
} from './catalogHelpers.js';

export const FORMATIONS_17_25 = [
  // =========================================================================
  // 17 · Fissured Sea-Cave Keyhole Gorge (5 distinct designs XS -> XL)
  // =========================================================================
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
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact steep limestone block pierced by 1 sharp triangular seabed keyhole
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Keyhole Reef Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 17001 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 5.8, height: 4.2, length: 4.0,
            cliffProfile: 'stepped', ledgeStep: 0.34, roundness: 0.12, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Sharp Triangular Keyhole Cleft',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'cobble', seed: 17017 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 86, width: 6.4, height: 3.4, length: 1.95,
            linearStyle: 'knife_arete', crestSharpness: 0.54, wallTaper: 0.30, roundness: 0.09
          }),
          createRock2Layer('small_rock', {
            name: 'Keyhole Floor Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 17031 + s,
            posX: 0.0, posY: 0.0, posZ: 1.4, width: 0.85, height: 0.52, length: 0.78, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 4, scatterWidth: 4.6, scatterLength: 2.6, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.54, seed: 17043, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Asymmetric leaning karst spire-arch sliced cleanly into a tall curved keyhole portal
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Tall Leaning Keyhole Bastion',
            combineMode: 'union', stoneTone: 'cobble', seed: 17055 + s,
            posX: -0.3, posY: 0.0, posZ: -0.2, yawDeg: 8, width: 6.2, height: 6.6, length: 4.4,
            cliffProfile: 'overhang', overhangLean: 0.16, roundness: 0.12, batterTaper: 0.14, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'East Shoulder Reef Ledge',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 17069 + s,
            posX: 2.2, posY: 3.1, posZ: 0.8, yawDeg: -14, width: 3.6, height: 1.15, length: 3.0, planShape: 'ledge', dipAngleDeg: -6, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Tall Curved Keyhole Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'cobble', seed: 17083 + s,
            posX: 0.1, posY: -0.35, posZ: 0.0, yawDeg: 82, width: 6.8, height: 5.2, length: 2.05,
            linearStyle: 'knife_arete', crestSharpness: 0.56, wallTaper: 0.30, strikeBow: 0.24, roundness: 0.09
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.54, seed: 17097, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical fissured sea-cave keyhole gorge
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Stratified Reef Cave Bastion',
            combineMode: 'union', stoneTone: 'cobble', seed: 17103 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 8.6, height: 6.2, length: 5.4,
            cliffProfile: 'stepped', ledgeStep: 0.35, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'West Overhanging Reef Ledge',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 17129 + s,
            posX: -2.4, posY: 3.85, posZ: 1.05, yawDeg: 14, width: 4.8, height: 1.15, length: 3.4, planShape: 'ledge', dipAngleDeg: 6, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Peaked Keyhole Fissure Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'cobble', seed: 17159 + s,
            posX: 0.1, posY: -0.35, posZ: 0.0, yawDeg: 86, width: 9.0, height: 5.0, length: 2.55,
            linearStyle: 'knife_arete', crestSharpness: 0.56, wallTaper: 0.32, strikeBow: 0.22, roundness: 0.09
          }),
          createRock2Layer('cliff_block', {
            name: 'Lower Seabed Cave Mouth Widener',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 17189 + s,
            posX: 0.15, posY: -0.45, posZ: 0.0, yawDeg: -6, width: 3.45, height: 2.65, length: 8.8,
            cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.30, flatBottom: 0.0
          }),
          createRock2Layer('split_fault', {
            name: 'Cave Brow Tectonic Joint',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.2, originY: 4.0, originZ: 0.5, strikeYawDeg: 84, dipPitchDeg: 78,
            macroWavinessAmp: 0.12, microJaggednessAmp: 0.02, crackGapWidth: 0.12, lipChamfer: 0.05, normalHeave: 0.05, strikeSlip: 0.10, dipSlip: 0.10, seed: 17219 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Cave Mouth Floor Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 17249 + s,
            posX: 0.0, posY: 0.0, posZ: 2.2, width: 0.88, height: 0.55, length: 0.80, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 7, scatterWidth: 6.8, scatterLength: 3.2, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.54, seed: 17271, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-fissure reef fortress split by primary gothic keyhole & flanking surge cleft
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Twin-Fissure Reef Fortress',
            combineMode: 'union', stoneTone: 'cobble', seed: 17289 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 10.2, height: 6.0, length: 5.4,
            cliffProfile: 'stepped', ledgeStep: 0.36, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Fortress Crown Reef Shelf',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 17307 + s,
            posX: 0.0, posY: 4.5, posZ: 0.6, yawDeg: -6, width: 9.2, height: 1.25, length: 3.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Primary West Keyhole Fissure',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'cobble', seed: 17323 + s,
            posX: -1.4, posY: -0.35, posZ: 0.0, yawDeg: 84, width: 8.8, height: 4.9, length: 2.35,
            linearStyle: 'knife_arete', crestSharpness: 0.56, wallTaper: 0.30, strikeBow: 0.20, roundness: 0.09
          }),
          createRock2Layer('linear_dike', {
            name: 'Secondary East Surge Keyhole',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.12,
            stoneTone: 'cobble', seed: 17341 + s,
            posX: 2.5, posY: -0.35, posZ: 0.0, yawDeg: 94, width: 8.4, height: 3.6, length: 1.75,
            linearStyle: 'knife_arete', crestSharpness: 0.52, wallTaper: 0.28, roundness: 0.09
          }),
          createRock2Layer('small_rock', {
            name: 'Fortress Threshold Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 17359 + s,
            posX: 0.0, posY: 0.0, posZ: 2.1, width: 0.92, height: 0.58, length: 0.84, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 8.4, scatterLength: 3.4, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.28, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.5, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.54, seed: 17373, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental 2-level stratified keyhole gorge with soaring deep cavern & cantilevered canopy
      (s0) => {
        const s = s0 % 59;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Monumental Stratified Keyhole Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 17389 + s,
            posX: 0.0, posY: 0.0, posZ: -0.4, width: 10.6, height: 7.0, length: 5.8,
            cliffProfile: 'stepped', ledgeStep: 0.38, roundness: 0.12, batterTaper: 0.16, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Cantilevered Keyhole Canopy',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'limestone', seed: 17407 + s,
            posX: -0.4, posY: 5.3, posZ: 0.8, yawDeg: 6, width: 9.8, height: 1.45, length: 4.4, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'Soaring Abyssal Keyhole Gorge',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 17423 + s,
            posX: 0.0, posY: -0.40, posZ: 0.0, yawDeg: 86, width: 9.8, height: 5.8, length: 2.95,
            linearStyle: 'knife_arete', crestSharpness: 0.54, wallTaper: 0.32, strikeBow: 0.24, roundness: 0.09
          }),
          createRock2Layer('cliff_block', {
            name: 'Wide Seabed Keyhole Floor Alcove',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 17441 + s,
            posX: 0.1, posY: -0.45, posZ: 0.0, yawDeg: -6, width: 4.2, height: 3.15, length: 9.2,
            cliffProfile: 'stepped', roundness: 0.10, batterTaper: 0.30, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Gorge Floor Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 17459 + s,
            posX: 0.0, posY: 0.0, posZ: 2.2, width: 1.0, height: 0.65, length: 0.90, clastStyle: 'angular', roundness: 0.20,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 8.8, scatterLength: 3.8, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.32, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-keyhole-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.80, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 5, patinaStrength: 0.56, seed: 17473, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 18 · Swirling Rope-Lava Pillow Dome (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'noaa-rope-lava-pillow-mound',
    code: '18',
    shortName: 'Rope Lava',
    name: 'Swirling Rope-Lava Pillow Dome',
    geologyType: 'volcanic',
    badge: '4 RADIAL SPLINES + CRACKS',
    recipe: 'Asymmetric Lava Dome · Radiating Tube Splines · Quenched Breadcrust Cracks & Silt Pockets',
    photoRef: 'NOAA Radial Pillow-Lava Flow Dome',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 32,
    camPitchDeg: 22,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 3-lobe radial pillow dome
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Compact Pillow Vent Dome',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18001 + s,
            width: 3.8, height: 2.3, length: 3.6, boulderStyle: 'subrounded', roundness: 0.46, flatBottom: 0.85
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'South-West Rope Lobe',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18017 + s,
            width: 1.55, height: 1.40, length: 1.65, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18023 + s, splineMode: 'wall',
              knots: [{ x: -0.4, y: 1.9, z: -0.2, scale: 0.90 }, { x: -1.6, y: 1.1, z: 0.8, scale: 1.06 }, { x: -2.4, y: 0.3, z: 1.8, scale: 1.14 }],
              count: 4, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'South-East Rope Lobe',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18037 + s,
            width: 1.55, height: 1.40, length: 1.65, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18043 + s, splineMode: 'wall',
              knots: [{ x: 0.4, y: 1.8, z: -0.2, scale: 0.90 }, { x: 1.6, y: 1.0, z: 0.7, scale: 1.08 }, { x: 2.3, y: 0.3, z: 1.6, scale: 1.14 }],
              count: 4, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.56, strataFreq: 7.4, cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.04, strataTiltDeg: 18, patinaStrength: 0.48, seed: 18059, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Elongated S-curved whaleback lava dome draped by 2 sinuous swirling flow tubes
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Elongated Rope-Lava Whaleback Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18071 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 28, width: 7.4, height: 2.9, length: 3.4,
            linearStyle: 'strike_rib', crestSharpness: 0.16, spineSegments: 4, strikeBow: 0.24, roundness: 0.44
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Sinuous Primary Rope-Lava River',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18089 + s,
            width: 1.65, height: 1.50, length: 1.75, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18097 + s, splineMode: 'wall',
              knots: [{ x: -2.4, y: 2.4, z: -1.4, scale: 0.88 }, { x: -0.6, y: 2.1, z: 0.4, scale: 1.08 }, { x: 1.2, y: 1.3, z: -0.2, scale: 1.12 }, { x: 2.8, y: 0.4, z: 1.6, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Whaleback Pillow Buds',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18113 + s,
            width: 1.05, height: 0.68, length: 0.96, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 7, outerRadius: 4.2, fanSpreadDeg: 320, pileHeight: 0.25, scaleMin: 0.55, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.58, strataFreq: 7.4, cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.04, strataTiltDeg: 18, patinaStrength: 0.48, seed: 18125, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical swirling rope-lava pillow dome
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Volcanic Pillow Dome Core',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18103 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 5.6, height: 3.4, length: 5.2, boulderStyle: 'subrounded', roundness: 0.45, flatBottom: 0.85
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Southward Sweeping Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18127 + s,
            width: 1.75, height: 1.55, length: 1.85, analyticBlend: 0.85, expHoriz: 0.96, expVert: 0.92, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18139 + s, splineMode: 'wall',
              knots: [{ x: -0.4, y: 2.9, z: -1.6, scale: 0.90 }, { x: 0.2, y: 2.2, z: 0.4, scale: 1.08 }, { x: 1.1, y: 0.9, z: 2.2, scale: 1.15 }, { x: 1.8, y: 0.3, z: 3.6, scale: 1.18 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Radial Lava Lobe',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18163 + s,
            width: 1.65, height: 1.45, length: 1.75, analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18177 + s, splineMode: 'wall',
              knots: [{ x: -0.6, y: 2.7, z: -0.5, scale: 0.90 }, { x: -2.2, y: 1.8, z: 0.3, scale: 1.06 }, { x: -3.5, y: 0.5, z: 1.4, scale: 1.12 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Radial Lava Lobe',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18201 + s,
            width: 1.65, height: 1.45, length: 1.75, analyticBlend: 0.85, expHoriz: 0.95, expVert: 0.90, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18219 + s, splineMode: 'wall',
              knots: [{ x: 0.6, y: 2.6, z: -0.8, scale: 0.90 }, { x: 2.3, y: 1.7, z: -0.4, scale: 1.06 }, { x: 3.6, y: 0.4, z: 0.7, scale: 1.14 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.52, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Basal Pillow Buds',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18241 + s,
            width: 1.15, height: 0.72, length: 1.05, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 8, outerRadius: 4.8, fanSpreadDeg: 320, pileHeight: 0.28, scaleMin: 0.55, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.66, strataStrength: 0.56, strataFreq: 7.4, cragRoughness: 0.52, microGrain: 0.42, edgeSoften: 0.04, strataTiltDeg: 18, patinaStrength: 0.48, seed: 18259, simDriven: false } },
          { id: 'rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.50, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25, grikeRound: 0.16, seed: 18277, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin overlapping pillow mounds radiating 5 intertwined rope-lava tubes
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'West Primary Pillow Dome',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18291 + s,
            posX: -1.8, posY: 0.0, posZ: -0.4, width: 5.2, height: 3.6, length: 4.8, boulderStyle: 'subrounded', roundness: 0.45, flatBottom: 0.85
          }),
          createRock2Layer('big_boulder', {
            name: 'East Secondary Pillow Dome',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 18307 + s,
            posX: 2.0, posY: 0.0, posZ: 0.2, width: 4.8, height: 3.0, length: 4.6, boulderStyle: 'subrounded', roundness: 0.45, flatBottom: 0.85
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'West Intertwined Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18323 + s,
            width: 1.75, height: 1.55, length: 1.80, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18331 + s, splineMode: 'wall',
              knots: [{ x: -1.8, y: 3.0, z: -0.6, scale: 0.90 }, { x: -3.2, y: 1.8, z: 0.6, scale: 1.08 }, { x: -4.2, y: 0.4, z: 2.0, scale: 1.18 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Center Swirling Crossover Tube',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18347 + s,
            width: 1.75, height: 1.55, length: 1.80, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18353 + s, splineMode: 'wall',
              knots: [{ x: -1.0, y: 3.1, z: -1.0, scale: 0.90 }, { x: 0.4, y: 2.1, z: 0.8, scale: 1.10 }, { x: -0.4, y: 0.5, z: 3.2, scale: 1.20 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'East Radial Lava Tube',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18369 + s,
            width: 1.65, height: 1.45, length: 1.75, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18377 + s, splineMode: 'wall',
              knots: [{ x: 2.0, y: 2.5, z: -0.4, scale: 0.90 }, { x: 3.6, y: 1.4, z: 0.4, scale: 1.08 }, { x: 4.4, y: 0.4, z: 1.8, scale: 1.16 }],
              count: 6, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Twin Dome Basal Buds',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18393 + s,
            width: 1.15, height: 0.72, length: 1.05, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 9, outerRadius: 5.2, fanSpreadDeg: 320, pileHeight: 0.28, scaleMin: 0.55, scaleMax: 1.28, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.68, strataStrength: 0.58, strataFreq: 7.2, cragRoughness: 0.54, microGrain: 0.44, edgeSoften: 0.04, strataTiltDeg: 18, patinaStrength: 0.48, seed: 18407, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal radial shield volcano dome radiating 5 massive sinuous pillow rivers
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-smooth-rock');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Colossal Shield Pillow Plinth',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18421 + s,
            width: 8.4, height: 3.2, length: 7.4, boulderStyle: 'subrounded', roundness: 0.44, flatBottom: 0.85
          }),
          createRock2Layer('big_boulder', {
            name: 'Upper Shield Vent Summit',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'basalt', seed: 18437 + s,
            posX: 0.0, posY: 1.6, posZ: -0.4, width: 4.8, height: 2.8, length: 4.4, boulderStyle: 'subrounded', roundness: 0.46, flatBottom: 0.65
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Shield River South',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 18453 + s,
            width: 1.85, height: 1.65, length: 1.90, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18461 + s, splineMode: 'wall',
              knots: [{ x: 0.0, y: 4.0, z: -0.4, scale: 0.90 }, { x: 0.6, y: 2.2, z: 1.8, scale: 1.10 }, { x: 0.2, y: 0.4, z: 4.2, scale: 1.24 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Shield River West',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18477 + s,
            width: 1.75, height: 1.55, length: 1.80, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18485 + s, splineMode: 'wall',
              knots: [{ x: -0.8, y: 3.6, z: -0.4, scale: 0.90 }, { x: -2.8, y: 2.0, z: 0.6, scale: 1.08 }, { x: -4.6, y: 0.4, z: 1.6, scale: 1.20 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Shield River East',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 18501 + s,
            width: 1.75, height: 1.55, length: 1.80, analyticBlend: 0.85, roundness: 0.65,
            generator: createRock2Generator('spline', {
              seed: 18509 + s, splineMode: 'wall',
              knots: [{ x: 0.8, y: 3.6, z: -0.4, scale: 0.90 }, { x: 2.8, y: 2.0, z: 0.4, scale: 1.08 }, { x: 4.6, y: 0.4, z: 1.4, scale: 1.20 }],
              count: 7, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.38, intraBlend: 0.54, uniqueSeeds: 1
            })
          }),
          createRock2Layer('small_rock', {
            name: 'Shield Apron Pillow Buds',
            combineMode: 'union', stoneTone: 'obsidian', seed: 18527 + s,
            width: 1.25, height: 0.78, length: 1.15, clastStyle: 'subrounded', roundness: 0.42,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 12, outerRadius: 5.6, fanSpreadDeg: 340, pileHeight: 0.30, scaleMin: 0.55, scaleMax: 1.32, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-rope-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.60, strataFreq: 7.0, cragRoughness: 0.56, microGrain: 0.44, edgeSoften: 0.04, strataTiltDeg: 18, patinaStrength: 0.50, seed: 18541, simDriven: false } },
          { id: 'v5-rope-cracks', type: 'voronoi_cracks', enabled: true, params: { strength: 0.50, crackScale: 1.30, skinDepth: 0.10, apertureScale: 1.55, warpAmount: 0.55, splinterStrength: 0.20, directionalBias: 0.25, grikeRound: 0.16, seed: 18557, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 19 · Tiered Carbonate Plate Reef (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'tiered-table-reef-terraces',
    code: '19',
    shortName: 'Plates',
    name: 'Tiered Carbonate Plate Reef',
    geologyType: 'carbonate',
    badge: 'CANTILEVER PLATES + TAFONI',
    recipe: 'Stepped Reef Core · Projecting Carbonate Shelf Plates · Surge Undercuts & Bio-Erosion',
    photoRef: 'Tiered Coral-Limestone Table Reef Shelves',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 36,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact twin-tier coral-table mushroom on stout reef stem
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Reef Table Stem',
            combineMode: 'union', stoneTone: 'cobble', seed: 19001 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 2.8, height: 3.4, length: 2.6,
            cliffProfile: 'overhang', overhangLean: 0.16, roundness: 0.16, batterTaper: -0.14, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Lower Reef Plate Rim',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'cobble', seed: 19017 + s,
            posX: 0.4, posY: 1.55, posZ: 0.3, yawDeg: 14, width: 4.8, height: 0.80, length: 3.8, planShape: 'plate', dipAngleDeg: -3, roundness: 0.18, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Reef Table Cap',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 19033 + s,
            posX: -0.3, posY: 2.75, posZ: -0.1, yawDeg: -10, width: 5.4, height: 0.85, length: 4.2, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-plate-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.86, strataFreq: 5.6, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 3, patinaStrength: 0.52, seed: 19049, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall narrow pagoda stack of 4 spiralling cantilevered carbonate plates
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Slender Reef Pagoda Spine',
            combineMode: 'union', stoneTone: 'cobble', seed: 19061 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 3.2, height: 6.2, length: 3.0,
            cliffProfile: 'overhang', overhangLean: 0.16, roundness: 0.14, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Pagoda Shelf 1',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'limestone', seed: 19075 + s,
            posX: -0.6, posY: 1.3, posZ: 0.4, yawDeg: -18, width: 4.8, height: 0.75, length: 3.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Pagoda Shelf 2',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'cobble', seed: 19089 + s,
            posX: 0.7, posY: 2.6, posZ: -0.3, yawDeg: 22, width: 4.6, height: 0.75, length: 3.4, planShape: 'plate', dipAngleDeg: -3, roundness: 0.18, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Pagoda Shelf 3',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'limestone', seed: 19103 + s,
            posX: -0.4, posY: 3.9, posZ: 0.3, yawDeg: -12, width: 4.2, height: 0.75, length: 3.2, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Pagoda Crown Plate',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'limestone', seed: 19117 + s,
            posX: 0.3, posY: 5.1, posZ: 0.0, yawDeg: 8, width: 3.6, height: 0.75, length: 2.8, planShape: 'plate', dipAngleDeg: 2, roundness: 0.18, edgeTaper: 0.20
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-plate-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.6, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 3, patinaStrength: 0.52, seed: 19129, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical tiered carbonate plate reef
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Reef Carbonate Spine Core',
            combineMode: 'union', stoneTone: 'cobble', seed: 19103 + s,
            posX: -0.6, posY: 0.0, posZ: -0.6, width: 4.8, height: 5.6, length: 4.2,
            cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Reef Table Plate',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 19127 + s,
            posX: 0.4, posY: 4.1, posZ: -0.1, yawDeg: -10, width: 6.8, height: 0.95, length: 4.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Mid-Tier East Reef Plate',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'cobble', seed: 19151 + s,
            posX: 1.8, posY: 2.55, posZ: 0.75, yawDeg: 16, width: 5.6, height: 0.85, length: 4.2, planShape: 'plate', dipAngleDeg: -3, roundness: 0.18, edgeTaper: 0.24
          }),
          createRock2Layer('rock_slab', {
            name: 'Lower West Reef Shelf',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 19179 + s,
            posX: -2.0, posY: 1.25, posZ: 1.0, yawDeg: -22, width: 5.2, height: 0.95, length: 3.8, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16, edgeTaper: 0.20
          }),
          createRock2Layer('small_rock', {
            name: 'Under-Plate Reef Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 19207 + s,
            posX: 0.2, posY: 0.0, posZ: 1.2, width: 0.90, height: 0.55, length: 0.82, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 7.4, scatterLength: 4.8, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'plate-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.6, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 3, patinaStrength: 0.52, seed: 19231, simDriven: false } },
          { id: 'plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.60, basalNotchDepth: 0.54, basalNotchHeight: 0.14, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54, seed: 19249, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-pillar stepped table reef linked by 4 broad staggered shelf plates
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'West Table Reef Pillar',
            combineMode: 'union', stoneTone: 'cobble', seed: 19263 + s,
            posX: -2.6, posY: 0.0, posZ: -0.6, yawDeg: 10, width: 3.6, height: 5.4, length: 3.4, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'East Table Reef Pillar',
            combineMode: 'union', stoneTone: 'cobble', seed: 19279 + s,
            posX: 2.6, posY: 0.0, posZ: 0.4, yawDeg: -12, width: 3.4, height: 4.6, length: 3.2, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'West Upper Canopy Plate',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 19295 + s,
            posX: -2.2, posY: 4.1, posZ: -0.2, yawDeg: -10, width: 6.4, height: 0.95, length: 4.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Bridging Mid Reef Table',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 19311 + s,
            posX: 0.4, posY: 2.8, posZ: 0.2, yawDeg: 8, width: 8.6, height: 0.90, length: 4.6, planShape: 'plate', dipAngleDeg: -3, roundness: 0.18, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'East Lower Fore-Reef Plate',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 19327 + s,
            posX: 2.4, posY: 1.4, posZ: 0.8, yawDeg: 18, width: 5.4, height: 0.85, length: 4.0, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('small_rock', {
            name: 'Twin-Pillar Under-Plate Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 19343 + s,
            posX: 0.0, posY: 0.0, posZ: 1.2, width: 0.92, height: 0.56, length: 0.84, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 8.8, scatterLength: 4.8, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-plate-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.88, strataFreq: 5.6, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 3, patinaStrength: 0.52, seed: 19357, simDriven: false } },
          { id: 'v4-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.60, basalNotchDepth: 0.54, basalNotchHeight: 0.14, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54, seed: 19371, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental 4-level amphitheater of 5 sweeping cantilevered coral-table plates
      (s0) => {
        const s = s0 % 47;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Broad Table-Reef Crescent Spine',
            combineMode: 'union', stoneTone: 'cobble', seed: 19387 + s,
            posX: 0.0, posY: 0.0, posZ: -1.4, width: 8.4, height: 6.2, length: 4.2,
            cliffProfile: 'overhang', overhangLean: 0.20, roundness: 0.14, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Summit Table Canopy Plate',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'limestone', seed: 19403 + s,
            posX: -0.4, posY: 4.8, posZ: -0.4, yawDeg: -8, width: 8.6, height: 1.05, length: 5.0, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper-Mid West Plate',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'cobble', seed: 19419 + s,
            posX: -2.4, posY: 3.3, posZ: 0.6, yawDeg: -18, width: 6.2, height: 0.90, length: 4.4, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18, edgeTaper: 0.24
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper-Mid East Plate',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 19435 + s,
            posX: 2.4, posY: 2.9, posZ: 0.5, yawDeg: 18, width: 6.4, height: 0.90, length: 4.4, planShape: 'ledge', dipAngleDeg: -3, roundness: 0.16, edgeTaper: 0.22
          }),
          createRock2Layer('rock_slab', {
            name: 'Lower Broad Fore-Reef Skirt Plate',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'cobble', seed: 19451 + s,
            posX: 0.0, posY: 1.4, posZ: 1.2, yawDeg: 4, width: 9.8, height: 0.95, length: 4.8, planShape: 'plate', dipAngleDeg: 4, roundness: 0.18, edgeTaper: 0.20
          }),
          createRock2Layer('small_rock', {
            name: 'Amphitheater Floor Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 19467 + s,
            posX: 0.0, posY: 0.0, posZ: 1.8, width: 0.98, height: 0.60, length: 0.88, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.4, scatterLength: 4.8, minSpacing: 1.05, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-plate-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 3, patinaStrength: 0.54, seed: 19481, simDriven: false } },
          { id: 'v5-plate-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.62, basalNotchDepth: 0.56, basalNotchHeight: 0.14, cornerRound: 0.30, solutionPitting: 0.40, stainStrength: 0.54, seed: 19497, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 20 · Shattered Basalt Graben Dyke (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'shattered-basalt-graben-dyke',
    code: '20',
    shortName: 'Graben',
    name: 'Shattered Basalt Graben Dyke',
    geologyType: 'volcanic',
    badge: 'DYKE + CONJUGATE FAULT + SCREE',
    recipe: 'Volcanic Dyke Spine · Graben Benches · Fault Shear & Basalt Scree',
    photoRef: 'NOAA Faulted Volcanic Dyke & Graben Escarpment',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.40,
    camYawDeg: 28,
    camPitchDeg: 20,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact sharp basalt wedge dyke sliced cleanly by 1 diagonal shear fault
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Compact Basalt Wedge Dyke',
            combineMode: 'union', stoneTone: 'obsidian', seed: 20001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 18, width: 6.4, height: 3.4, length: 2.4,
            linearStyle: 'knife_arete', dipTiltDeg: 12, crestSharpness: 0.44, spineSegments: 3, wallTaper: 0.28, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Single Diagonal Shear Fault',
            splitMode: 'single_plane', stoneTone: 'basalt',
            originX: 0.0, originY: 1.4, originZ: 0.0, strikeYawDeg: 24, dipPitchDeg: 72,
            macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.07, strikeSlip: 0.16, dipSlip: 0.16, seed: 20019 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Dyke Toe Scree',
            combineMode: 'union', stoneTone: 'cobble', seed: 20035 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.85, height: 0.55, length: 0.78, clastStyle: 'angular', roundness: 0.14,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 5, outerRadius: 3.6, fanSpreadDeg: 180, pileHeight: 0.26, scaleMin: 0.5, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-graben-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.76, strataStrength: 0.40, strataFreq: 5.0, cragRoughness: 0.70, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.54, seed: 20047, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall razor-thin volcanic blade dyke flanked by a low stepped basalt step
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Tall Razor Blade Dyke',
            combineMode: 'union', stoneTone: 'obsidian', seed: 20059 + s,
            posX: 0.0, posY: 0.0, posZ: -0.6, yawDeg: -10, width: 7.4, height: 6.0, length: 2.1,
            linearStyle: 'knife_arete', dipTiltDeg: 14, crestSharpness: 0.52, spineSegments: 4, wallTaper: 0.30, strikeBow: 0.16, roundness: 0.09
          }),
          createRock2Layer('cliff_block', {
            name: 'Low Stepped Dyke Step',
            combineMode: 'union', stoneTone: 'basalt', seed: 20075 + s,
            posX: 0.4, posY: 0.0, posZ: 1.2, yawDeg: 8, width: 5.4, height: 2.0, length: 2.6, cliffProfile: 'stepped', roundness: 0.09, batterTaper: 0.24, flatBottom: 0.94
          }),
          createRock2Layer('split_fault', {
            name: 'Blade Conjugate Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.4, originZ: -0.2, strikeYawDeg: 18, dipPitchDeg: 74, conjugateAngleDeg: 58,
            planeCount: 1, spacing: 2.4, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.07, strikeSlip: 0.16, dipSlip: 0.18, seed: 20091 + s
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-graben-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 12, patinaStrength: 0.54, seed: 20101, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical shattered basalt graben dyke
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Central Volcanic Dyke Ridge',
            combineMode: 'union', stoneTone: 'obsidian', seed: 20103 + s,
            posX: 0.0, posY: 0.0, posZ: -0.8, yawDeg: 8, width: 9.8, height: 5.2, length: 2.5,
            linearStyle: 'knife_arete', dipTiltDeg: 10, crestSharpness: 0.46, spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.28, strikeBow: 0.18, roundness: 0.10
          }),
          createRock2Layer('cliff_block', {
            name: 'Down-Dropped Graben Bench',
            combineMode: 'union', stoneTone: 'basalt', seed: 20129 + s,
            posX: 0.6, posY: 0.0, posZ: 1.65, yawDeg: -10, width: 7.4, height: 2.35, length: 3.2, cliffProfile: 'rampart', facetCount: 10, roundness: 0.09, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('split_fault', {
            name: 'Dyke Conjugate X-Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.0, originZ: 0.0, strikeYawDeg: 22, dipPitchDeg: 74, conjugateAngleDeg: 60,
            planeCount: 2, spacing: 2.3, spacingJitter: 0.20, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.13, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.16, dipSlip: 0.18, seed: 20161 + s
          }),
          createRock2Layer('split_fault', {
            name: 'Graben Boundary Fault',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.0, originY: 1.6, originZ: 0.35, strikeYawDeg: 4, dipPitchDeg: 68,
            macroWavinessAmp: 0.12, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.06, strikeSlip: 0.14, dipSlip: 0.22, seed: 20189 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Graben Step Basalt Scree',
            combineMode: 'union', stoneTone: 'cobble', seed: 20219 + s,
            posX: 0.0, posY: 0.0, posZ: 1.4, width: 0.95, height: 0.62, length: 0.88, clastStyle: 'angular', facetCount: 8, roundness: 0.14,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 9, outerRadius: 4.8, fanSpreadDeg: 180, pileHeight: 0.34, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'graben-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.54, seed: 20243, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Double-dyke parallel graben horst — two sharp knife ridges flanking a sunken fault trough
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'North High Knife Dyke',
            combineMode: 'union', stoneTone: 'obsidian', seed: 20261 + s,
            posX: 0.0, posY: 0.0, posZ: -1.8, yawDeg: 6, width: 10.2, height: 5.6, length: 2.3,
            linearStyle: 'knife_arete', dipTiltDeg: 10, crestSharpness: 0.48, spineSegments: 4, wallTaper: 0.28, strikeBow: 0.16, roundness: 0.10
          }),
          createRock2Layer('linear_dike', {
            name: 'South Lower Knife Dyke',
            combineMode: 'union', stoneTone: 'basalt', seed: 20279 + s,
            posX: 0.4, posY: 0.0, posZ: 1.7, yawDeg: -6, width: 9.4, height: 3.6, length: 2.2,
            linearStyle: 'knife_arete', dipTiltDeg: -10, crestSharpness: 0.44, spineSegments: 4, wallTaper: 0.28, strikeBow: -0.14, roundness: 0.10
          }),
          createRock2Layer('split_fault', {
            name: 'Double-Dyke Conjugate Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.2, originZ: 0.0, strikeYawDeg: 24, dipPitchDeg: 74, conjugateAngleDeg: 60,
            planeCount: 2, spacing: 2.4, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.16, dipSlip: 0.18, seed: 20297 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Central Trough Blockfall',
            combineMode: 'union', stoneTone: 'cobble', seed: 20315 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.0, height: 0.65, length: 0.90, clastStyle: 'angular', roundness: 0.14,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 8.6, scatterLength: 4.8, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.55, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-graben-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.42, strataFreq: 5.0, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.54, seed: 20329, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal terraced basalt dyke escarpment with flanking staggered graben benches
      (s0) => {
        const s = s0 % 61;
        const doc = createDefaultRock2Document('stack-conjugate-fault-cliff');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Colossal Central Dyke Escarpment',
            combineMode: 'union', stoneTone: 'obsidian', seed: 20347 + s,
            posX: 0.0, posY: 0.0, posZ: -1.4, yawDeg: 6, width: 10.8, height: 6.4, length: 2.8,
            linearStyle: 'knife_arete', dipTiltDeg: 10, crestSharpness: 0.46, spineSegments: 5, wallTaper: 0.28, strikeBow: 0.20, roundness: 0.10
          }),
          createRock2Layer('cliff_block', {
            name: 'West Mid Graben Bench',
            combineMode: 'union', stoneTone: 'basalt', seed: 20365 + s,
            posX: -2.0, posY: 0.0, posZ: 1.4, yawDeg: 10, width: 5.8, height: 3.2, length: 3.4, cliffProfile: 'stepped', roundness: 0.09, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'East Lower Graben Bench',
            combineMode: 'union', stoneTone: 'cobble', seed: 20383 + s,
            posX: 2.2, posY: 0.0, posZ: 1.8, yawDeg: -12, width: 5.6, height: 2.2, length: 3.4, cliffProfile: 'rampart', roundness: 0.09, batterTaper: 0.24, flatBottom: 0.94
          }),
          createRock2Layer('split_fault', {
            name: 'Escarpment Conjugate Shear',
            splitMode: 'conjugate_pair', stoneTone: 'obsidian',
            originX: 0.0, originY: 2.4, originZ: 0.0, strikeYawDeg: 22, dipPitchDeg: 74, conjugateAngleDeg: 60,
            planeCount: 2, spacing: 2.5, macroWavinessAmp: 0.11, microJaggednessAmp: 0.018, crackGapWidth: 0.14, lipChamfer: 0.05, normalHeave: 0.08, strikeSlip: 0.18, dipSlip: 0.20, seed: 20401 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Colossal Graben Scree Apron',
            combineMode: 'union', stoneTone: 'cobble', seed: 20419 + s,
            posX: 0.0, posY: 0.0, posZ: 2.2, width: 1.0, height: 0.65, length: 0.92, clastStyle: 'angular', roundness: 0.14,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 12, outerRadius: 5.4, fanSpreadDeg: 190, pileHeight: 0.36, scaleMin: 0.55, scaleMax: 1.38, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-graben-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.44, strataFreq: 5.0, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 10, patinaStrength: 0.56, seed: 20433, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 21 · Collapsed Cenote Skylight Grotto (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'cenote-skylight-breakdown',
    code: '21',
    shortName: 'Skylight',
    name: 'Collapsed Cenote Skylight Grotto',
    geologyType: 'carbonate',
    badge: 'ARC SPLINE + SKYLIGHT + BREAKDOWN',
    recipe: 'Domed Cavern Rim · Collapsed Skylight · Dual Open Sides & Floor Breakdown Pile',
    photoRef: 'Flooded Cenote Skylight Cavern & Breakdown Mound',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.0,
    embedDepth: 0.44,
    camYawDeg: 26,
    camPitchDeg: 22,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact low collapsed karst dome ring with small jagged skylight & 1 central boulder
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Compact Skylight Rim Dome',
            combineMode: 'union', stoneTone: 'cobble', seed: 21001 + s,
            posX: 0.0, posY: 0.0, posZ: -0.4, width: 6.2, height: 3.4, length: 5.4, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.18, batterTaper: 0.24, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'Small Skylight Shaft Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 21017 + s,
            posX: 0.0, posY: 1.6, posZ: -0.2, yawDeg: 20, width: 2.15, height: 3.6, length: 1.85, cliffProfile: 'rampart', facetCount: 8, roundness: 0.12, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'Front Seabed Cave Entry',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 21033 + s,
            posX: 0.0, posY: -0.35, posZ: 1.2, yawDeg: -6, width: 2.8, height: 2.4, length: 4.2, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('big_boulder', {
            name: 'Central Breakdown Block',
            combineMode: 'union', stoneTone: 'cobble', seed: 21049 + s,
            posX: 0.0, posY: 0.0, posZ: 0.2, width: 1.55, height: 0.95, length: 1.35, boulderStyle: 'angular', roundness: 0.16, flatBottom: 0.70
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.82, strataStrength: 0.84, strataFreq: 5.5, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 21061, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall steep limestone chimney-skylight open at the top & sliced open at seabed front
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Tall Steep Skylight Chimney Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 21073 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 6.4, height: 6.2, length: 5.6, cliffProfile: 'overhang', overhangLean: 0.18, roundness: 0.14, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('cliff_block', {
            name: 'Deep Vertical Chimney Skylight',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21089 + s,
            posX: 0.0, posY: 2.2, posZ: 0.0, yawDeg: 18, width: 2.45, height: 6.4, length: 2.25, cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: -0.14, flatBottom: 0.0
          }),
          createRock2Layer('linear_dike', {
            name: 'Front Seabed Chimney Portal',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 21107 + s,
            posX: 0.0, posY: -0.40, posZ: 1.6, yawDeg: 86, width: 4.8, height: 3.6, length: 2.5, linearStyle: 'knife_arete', crestSharpness: 0.45, wallTaper: 0.28, roundness: 0.12
          }),
          createRock2Layer('big_boulder', {
            name: 'Chimney Breakdown Mound',
            combineMode: 'union', stoneTone: 'cobble', seed: 21123 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.45, height: 0.95, length: 1.30, boulderStyle: 'angular', roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('scatter', { count: 4, scatterWidth: 2.8, scatterLength: 2.6, minSpacing: 0.95, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 21137, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical collapsed cenote skylight grotto
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Curved Cenote Rim Wall',
            combineMode: 'union', stoneTone: 'cobble', seed: 21103 + s,
            width: 3.2, height: 5.2, length: 3.4, cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 21119 + s, splinePreset: 'arc',
              knots: [{ x: -4.4, y: 0.0, z: 2.2, scale: 0.96 }, { x: -3.2, y: 0.2, z: -2.0, scale: 1.06 }, { x: 0.0, y: 0.4, z: -3.2, scale: 1.12 }, { x: 3.2, y: 0.2, z: -2.0, scale: 1.06 }, { x: 4.4, y: 0.0, z: 2.2, scale: 0.96 }],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Cenote Limestone Ceiling Vault',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 21149 + s,
            posX: 0.0, posY: 3.90, posZ: -0.35, yawDeg: 6, width: 9.4, height: 1.95, length: 6.8, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'Collapsed Skylight Rim Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21179 + s,
            posX: 0.0, posY: 2.55, posZ: -0.35, yawDeg: 24, width: 2.95, height: 4.8, length: 2.45, cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: -0.18, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'Cavern Floor Seabed Opening',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21209 + s,
            posX: 0.0, posY: -0.40, posZ: 1.15, yawDeg: -8, width: 4.6, height: 3.45, length: 5.4, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('big_boulder', {
            name: 'Skylight Floor Breakdown Pile',
            combineMode: 'union', stoneTone: 'cobble', seed: 21239 + s,
            posX: 0.1, posY: 0.0, posZ: 0.2, width: 1.55, height: 0.95, length: 1.35, boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 3.8, scatterLength: 3.4, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 21261, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-skylight elongated cenote grotto with two offset jagged skylights
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Elongated Twin-Skylight Rim',
            combineMode: 'union', stoneTone: 'cobble', seed: 21279 + s,
            posX: 0.0, posY: 0.0, posZ: -1.6, width: 10.6, height: 5.2, length: 4.2, cliffProfile: 'overhang', overhangLean: 0.22, roundness: 0.14, batterTaper: 0.18, flatBottom: 0.94
          }),
          createRock2Layer('rock_slab', {
            name: 'Long Cenote Roof Canopy',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 21297 + s,
            posX: 0.0, posY: 3.9, posZ: 0.2, yawDeg: 4, width: 10.6, height: 1.85, length: 6.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'West Skylight Collapse Shaft',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21315 + s,
            posX: -2.2, posY: 2.5, posZ: 0.1, yawDeg: 18, width: 2.45, height: 4.8, length: 2.25, cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: -0.16, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'East Skylight Collapse Shaft',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21333 + s,
            posX: 2.2, posY: 2.5, posZ: 0.2, yawDeg: -22, width: 2.35, height: 4.8, length: 2.15, cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: -0.16, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'Wide Seabed Grotto Hollow',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21351 + s,
            posX: 0.0, posY: -0.40, posZ: 1.0, yawDeg: 0, width: 7.4, height: 3.4, length: 4.8, cliffProfile: 'stepped', roundness: 0.16, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('big_boulder', {
            name: 'Twin Skylight Breakdown Piles',
            combineMode: 'union', stoneTone: 'cobble', seed: 21369 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 1.50, height: 0.92, length: 1.32, boulderStyle: 'angular', roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 7.4, scatterLength: 3.4, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.86, strataFreq: 5.5, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.54, seed: 21383, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental collapsed sinkhole amphitheater with huge skylight & breakdown pyramid
      (s0) => {
        const s = s0 % 53;
        const doc = createDefaultRock2Document('stack-cliff-outcrop');
        doc.layers = [
          createRock2Layer('cliff_block', {
            name: 'Sinkhole Amphitheater Cliff Ring',
            combineMode: 'union', stoneTone: 'cobble', seed: 21399 + s,
            width: 3.6, height: 6.0, length: 3.8, cliffProfile: 'overhang', overhangLean: 0.24, roundness: 0.14, batterTaper: 0.16,
            generator: createRock2Generator('spline', {
              seed: 21407 + s, splinePreset: 'arc',
              knots: [{ x: -4.8, y: 0.0, z: 2.4, scale: 0.96 }, { x: -3.6, y: 0.2, z: -2.0, scale: 1.08 }, { x: 0.0, y: 0.4, z: -3.4, scale: 1.14 }, { x: 3.6, y: 0.2, z: -2.0, scale: 1.08 }, { x: 4.8, y: 0.0, z: 2.4, scale: 0.96 }],
              count: 10, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.64, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Amphitheater Overhanging Dome Canopy',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 21425 + s,
            posX: 0.0, posY: 4.5, posZ: -0.4, yawDeg: 4, width: 10.8, height: 2.0, length: 7.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
          }),
          createRock2Layer('cliff_block', {
            name: 'Massive Sinkhole Skylight Opening',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.18,
            stoneTone: 'cobble', seed: 21443 + s,
            posX: 0.0, posY: 3.0, posZ: -0.4, yawDeg: 18, width: 4.2, height: 5.4, length: 3.4, cliffProfile: 'rampart', facetCount: 10, roundness: 0.12, batterTaper: -0.18, flatBottom: 0.0
          }),
          createRock2Layer('cliff_block', {
            name: 'Monumental Seabed Cavern Mouth',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.16,
            stoneTone: 'cobble', seed: 21461 + s,
            posX: 0.0, posY: -0.45, posZ: 1.3, yawDeg: -6, width: 5.4, height: 4.1, length: 5.8, cliffProfile: 'stepped', roundness: 0.14, batterTaper: 0.26, flatBottom: 0.0
          }),
          createRock2Layer('big_boulder', {
            name: 'Sinkhole Floor Breakdown Pyramid',
            combineMode: 'union', stoneTone: 'cobble', seed: 21479 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.75, height: 1.15, length: 1.55, boulderStyle: 'angular', facetCount: 9, roundness: 0.14, flatBottom: 0.65,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 5.0, scatterLength: 4.4, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.65, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-skylight-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 4, patinaStrength: 0.56, seed: 21493, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 22 · Basalt Sea-Stack & Surge Arch (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'basalt-seastack-surge-arch',
    code: '22',
    shortName: 'Sea-Stack',
    name: 'Basalt Sea-Stack & Surge Arch',
    geologyType: 'volcanic',
    badge: 'HEX COLUMNS + SURGE ARCH + FAULT',
    recipe: 'Hexagonal Basalt Sea-Stack · Wave-Cut Surge Arch · Vertical Fracture & Rubble',
    photoRef: 'Submerged Columnar Basalt Sea-Stack & Surge Tunnel',
    resolution: 78,
    taubinPasses: 0,
    targetSpan: 11.6,
    embedDepth: 0.42,
    camYawDeg: 30,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 1-ring hexagonal stump cluster pierced at seabed by 1 sharp surge notch
      (s0) => {
        const s = s0 % 49;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Compact Hex Sea-Stack Cluster',
            combineMode: 'union', stoneTone: 'obsidian', seed: 22001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 1.35, height: 4.2, length: 1.35,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22009 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.12, terraceSteps: 4, terraceDrop: 0.55, heightVariation: 0.26, yawJitterDeg: 20, uniqueSeeds: 1 })
          }),
          createRock2Layer('linear_dike', {
            name: 'Compact Seabed Surge Notch',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 22023 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 6, width: 1.75, height: 2.4, length: 4.6, linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.24, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Fallen Column Drums',
            combineMode: 'union', stoneTone: 'cobble', seed: 22037 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.88, height: 0.58, length: 0.82, clastStyle: 'angular', facetCount: 6, roundness: 0.12,
            generator: createRock2Generator('scatter', { count: 4, scatterWidth: 4.4, scatterLength: 4.0, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-seastack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.34, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 6, patinaStrength: 0.56, seed: 22049, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall slender needle-like hexagonal sea-stack rising off a narrow arched base bridge
      (s0) => {
        const s = s0 % 49;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Slender Tall Sea-Stack Needle',
            combineMode: 'union', stoneTone: 'obsidian', seed: 22061 + s,
            posX: -0.4, posY: 0.0, posZ: -0.2, width: 1.30, height: 7.4, length: 1.30,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22069 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.06, terraceSteps: 5, terraceDrop: 0.68, heightVariation: 0.28, yawJitterDeg: 18, uniqueSeeds: 1 })
          }),
          createRock2Layer('basalt_column', {
            name: 'Arch Leg Counter-Buttress',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'basalt', seed: 22083 + s,
            posX: 2.2, posY: 0.0, posZ: 0.4, width: 1.25, height: 4.0, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.08, edgeBevel: 0.035, capTilt: 0.12, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22091 + s, arrayMode: 'line', startX: 1.2, startY: 0.0, startZ: 0.0, endX: 3.0, endY: 0.0, endZ: 0.6, countX: 3, heightVariation: 0.26, yawJitterDeg: 18, uniqueSeeds: 1 })
          }),
          createRock2Layer('linear_dike', {
            name: 'Needle Base Arch Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 22105 + s,
            posX: 0.9, posY: -0.35, posZ: 0.1, yawDeg: 4, width: 2.15, height: 2.95, length: 5.4, linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.26, roundness: 0.12
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-seastack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.34, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 6, patinaStrength: 0.56, seed: 22117, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical basalt sea-stack & surge arch
      (s0) => {
        const s = s0 % 49;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Basalt Sea-Stack Column Cluster',
            combineMode: 'union', stoneTone: 'obsidian', seed: 22103 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, width: 1.35, height: 6.8, length: 1.35,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22121 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.10, terraceSteps: 6, terraceDrop: 0.72, radialLeanDeg: 4.5, heightVariation: 0.30, scaleVariation: 0.12, yawJitterDeg: 20, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Volcanic Reef Shoulder Buttress',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 22151 + s,
            posX: 2.6, posY: 0.0, posZ: 0.2, yawDeg: -18, width: 4.2, height: 4.4, length: 4.0, cliffProfile: 'rampart', roundness: 0.12, batterTaper: 0.24, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Basal Wave-Surge Arch Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 22181 + s,
            posX: 0.85, posY: -0.35, posZ: 0.0, yawDeg: 6, width: 2.35, height: 3.15, length: 6.4, linearStyle: 'knife_arete', crestSharpness: 0.48, wallTaper: 0.26, roundness: 0.12
          }),
          createRock2Layer('split_fault', {
            name: 'Sea-Stack Cooling Joint',
            splitMode: 'single_plane', stoneTone: 'obsidian',
            originX: 0.0, originY: 3.1, originZ: 0.0, strikeYawDeg: 14, dipPitchDeg: 12,
            macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.03, strikeSlip: 0.06, dipSlip: 0.04, seed: 22211 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Fallen Column Drum Talus',
            combineMode: 'union', stoneTone: 'cobble', seed: 22241 + s,
            posX: 0.0, posY: 0.0, posZ: 1.2, width: 0.95, height: 0.62, length: 0.88, clastStyle: 'angular', facetCount: 6, roundness: 0.12,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 8, outerRadius: 4.4, fanSpreadDeg: 240, pileHeight: 0.28, scaleMin: 0.50, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'seastack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.34, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 6, patinaStrength: 0.56, seed: 22261, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin-stack basalt arch citadel — two tall hexagonal sea-stacks bridged over a wide surge tunnel
      (s0) => {
        const s = s0 % 49;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'West Sea-Stack Citadel',
            combineMode: 'union', stoneTone: 'obsidian', seed: 22279 + s,
            posX: -2.4, posY: 0.0, posZ: -0.2, width: 1.30, height: 7.0, length: 1.30,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22287 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.08, terraceSteps: 5, terraceDrop: 0.68, heightVariation: 0.28, yawJitterDeg: 18, uniqueSeeds: 1 })
          }),
          createRock2Layer('basalt_column', {
            name: 'East Sea-Stack Citadel',
            combineMode: 'union', stoneTone: 'basalt', seed: 22303 + s,
            posX: 2.5, posY: 0.0, posZ: 0.2, width: 1.25, height: 5.8, length: 1.25,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22311 + s, arrayMode: 'hex', hexRings: 1, cellSpacing: 1.08, terraceSteps: 5, terraceDrop: 0.62, heightVariation: 0.28, yawJitterDeg: 18, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Bridging Basalt Arch Core',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 22327 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, width: 7.4, height: 3.8, length: 3.6, cliffProfile: 'rampart', roundness: 0.10, batterTaper: 0.20, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Wide Central Seabed Surge Arch',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.12,
            stoneTone: 'obsidian', seed: 22343 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 4, width: 2.65, height: 3.25, length: 6.2, linearStyle: 'knife_arete', crestSharpness: 0.46, wallTaper: 0.26, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Twin-Stack Column Talus',
            combineMode: 'union', stoneTone: 'cobble', seed: 22359 + s,
            posX: 0.0, posY: 0.0, posZ: 1.4, width: 0.95, height: 0.62, length: 0.88, clastStyle: 'angular', facetCount: 6, roundness: 0.12,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 9, outerRadius: 4.8, fanSpreadDeg: 240, pileHeight: 0.28, scaleMin: 0.50, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-seastack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.70, strataStrength: 0.34, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 6, patinaStrength: 0.56, seed: 22373, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal basalt sea-stack & buttress headland with broad seabed surge cavern
      (s0) => {
        const s = s0 % 49;
        const doc = createDefaultRock2Document('stack-basalt-colonnade');
        doc.layers = [
          createRock2Layer('basalt_column', {
            name: 'Colossal West Hexagonal Sea-Stack',
            combineMode: 'union', stoneTone: 'obsidian', seed: 22389 + s,
            posX: -1.6, posY: 0.0, posZ: -0.4, width: 1.40, height: 7.8, length: 1.40,
            basaltStyle: 'flat_stepped', polygonSides: 6, irregularity: 0.09, edgeBevel: 0.035, capTilt: 0.14, socketDish: 0.0, pinchBands: 0.0,
            generator: createRock2Generator('array', { seed: 22397 + s, arrayMode: 'hex', hexRings: 2, cellSpacing: 1.12, terraceSteps: 6, terraceDrop: 0.76, radialLeanDeg: 4.0, heightVariation: 0.30, yawJitterDeg: 20, uniqueSeeds: 1 })
          }),
          createRock2Layer('cliff_block', {
            name: 'Massive Fractured Headland Buttress',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'basalt', seed: 22415 + s,
            posX: 2.8, posY: 0.0, posZ: 0.2, yawDeg: -14, width: 5.4, height: 5.2, length: 4.8, cliffProfile: 'stepped', roundness: 0.12, batterTaper: 0.22, flatBottom: 0.94
          }),
          createRock2Layer('linear_dike', {
            name: 'Broad Headland Surge Cavern',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'obsidian', seed: 22433 + s,
            posX: 1.1, posY: -0.40, posZ: 0.0, yawDeg: 8, width: 3.15, height: 3.75, length: 7.4, linearStyle: 'knife_arete', crestSharpness: 0.44, wallTaper: 0.28, roundness: 0.12
          }),
          createRock2Layer('split_fault', {
            name: 'Headland Cooling Joint Family',
            splitMode: 'parallel_family', stoneTone: 'obsidian',
            originX: 0.0, originY: 3.2, originZ: 0.0, strikeYawDeg: 14, dipPitchDeg: 12,
            planeCount: 2, spacing: 1.8, macroWavinessAmp: 0.10, microJaggednessAmp: 0.018, crackGapWidth: 0.12, lipChamfer: 0.045, normalHeave: 0.03, strikeSlip: 0.06, dipSlip: 0.04, seed: 22451 + s
          }),
          createRock2Layer('small_rock', {
            name: 'Headland Column Talus',
            combineMode: 'union', stoneTone: 'cobble', seed: 22469 + s,
            posX: 0.0, posY: 0.0, posZ: 1.6, width: 1.0, height: 0.65, length: 0.92, clastStyle: 'angular', facetCount: 6, roundness: 0.12,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 10, outerRadius: 5.2, fanSpreadDeg: 250, pileHeight: 0.30, scaleMin: 0.52, scaleMax: 1.35, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-seastack-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.72, strataStrength: 0.36, strataFreq: 5.2, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.025, strataTiltDeg: 6, patinaStrength: 0.56, seed: 22483, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 23 · Tilted Bedding Hogback Reef (5 distinct designs XS -> XL)
  // =========================================================================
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
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 2-plate dipping limestone cuesta wedge
      (s0) => {
        const s = s0 % 43;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Twin Compact Dipping Cuesta Fins',
            combineMode: 'union', stoneTone: 'cobble', seed: 23001 + s,
            width: 5.8, height: 3.1, length: 1.95, linearStyle: 'hogback_flatiron', dipTiltDeg: 26, crestSharpness: 0.28, spineSegments: 3, wallTaper: 0.24, roundness: 0.14,
            generator: createRock2Generator('array', { seed: 23009 + s, arrayMode: 'parallel_fins', countZ: 2, countX: 1, finCorridorWidth: 2.3, heightVariation: 0.22, yawJitterDeg: 5, shapeVariety: 0.65, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'Tilted Cuesta Dip Plate',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'limestone', seed: 23023 + s,
            posX: 0.2, posY: 1.0, posZ: 0.2, yawDeg: 4, width: 4.8, height: 1.05, length: 3.4, planShape: 'ledge', dipAngleDeg: 24, roundness: 0.10
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.90, strataFreq: 5.8, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 26, patinaStrength: 0.52, seed: 23037, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): High single-crest knife-edge dipping hogback ridge reinforced by steep tilted slabs
      (s0) => {
        const s = s0 % 43;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'High Knife-Crest Hogback Ridge',
            combineMode: 'union', stoneTone: 'cobble', seed: 23049 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, yawDeg: 10, width: 8.6, height: 5.4, length: 2.45,
            linearStyle: 'hogback_flatiron', dipTiltDeg: 30, crestSharpness: 0.42, spineSegments: 4, wallTaper: 0.26, strikeBow: 0.14, roundness: 0.12
          }),
          createRock2Layer('rock_slab', {
            name: 'Steep Backslope Strata Plate',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 23063 + s,
            posX: 0.2, posY: 1.8, posZ: 0.6, yawDeg: 10, width: 6.8, height: 1.15, length: 3.6, planShape: 'ledge', dipAngleDeg: 28, roundness: 0.10
          }),
          createRock2Layer('small_rock', {
            name: 'Hogback Toe Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 23077 + s,
            posX: 0.0, posY: 0.0, posZ: 1.4, width: 0.85, height: 0.54, length: 0.78, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 6.8, scatterLength: 3.4, minSpacing: 1.1, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.8, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 28, patinaStrength: 0.52, seed: 23089, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical tilted bedding hogback reef
      (s0) => {
        const s = s0 % 43;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Dipping Carbonate Hogback Ridges',
            combineMode: 'union', stoneTone: 'cobble', seed: 23103 + s,
            width: 9.2, height: 4.3, length: 2.25, linearStyle: 'hogback_flatiron', dipTiltDeg: 26, crestSharpness: 0.28,
            spineSegments: 4, crestUndulation: 0.22, wallTaper: 0.24, strikeBow: 0.12, roundness: 0.14,
            generator: createRock2Generator('array', {
              seed: 23121 + s, arrayMode: 'parallel_fins', countZ: 3, countX: 1, finCorridorWidth: 2.55, finLengthVar: 0.24, rowStagger: 0.28,
              heightVariation: 0.22, scaleVariation: 0.14, yawJitterDeg: 5, tiltJitterDeg: 2, shapeVariety: 0.68, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Tilted Sedimentary Dip Slabs',
            combineMode: 'smooth_union', blendRadius: 0.28, stoneTone: 'limestone', seed: 23149 + s,
            posX: 0.4, posY: 1.4, posZ: 0.4, yawDeg: 4, width: 7.4, height: 1.25, length: 4.8, planShape: 'ledge', dipAngleDeg: 22, roundness: 0.10
          }),
          createRock2Layer('linear_dike', {
            name: 'Transverse Surge Gully Cutter',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 23179 + s,
            posX: 0.2, posY: -0.2, posZ: 0.0, yawDeg: 86, width: 9.4, height: 4.8, length: 1.95, linearStyle: 'knife_arete', strikeBow: 0.18, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Hogback Gully Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 23209 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.88, height: 0.56, length: 0.80, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 8.2, scatterLength: 6.4, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.8, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 26, patinaStrength: 0.52, seed: 23231, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Broad 4-fin staggered dipping hogback reef crossed by two oblique surge gullies
      (s0) => {
        const s = s0 % 43;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: '4 Staggered Dipping Hogbacks',
            combineMode: 'union', stoneTone: 'cobble', seed: 23249 + s,
            width: 9.8, height: 4.6, length: 2.15, linearStyle: 'hogback_flatiron', dipTiltDeg: 26, crestSharpness: 0.30,
            spineSegments: 4, wallTaper: 0.24, strikeBow: 0.14, roundness: 0.14,
            generator: createRock2Generator('array', {
              seed: 23257 + s, arrayMode: 'parallel_fins', countZ: 4, countX: 1, finCorridorWidth: 2.25, finLengthVar: 0.26, rowStagger: 0.35,
              heightVariation: 0.24, scaleVariation: 0.14, yawJitterDeg: 6, shapeVariety: 0.70, uniqueSeeds: 1
            })
          }),
          createRock2Layer('linear_dike', {
            name: 'West Oblique Surge Gully',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 23273 + s,
            posX: -1.8, posY: -0.25, posZ: 0.0, yawDeg: 78, width: 10.2, height: 5.0, length: 1.65, linearStyle: 'knife_arete', roundness: 0.12
          }),
          createRock2Layer('linear_dike', {
            name: 'East Oblique Surge Gully',
            isBoolean: true, booleanOp: 'chamfer_subtract', combineMode: 'chamfer_subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 23291 + s,
            posX: 2.0, posY: -0.25, posZ: 0.0, yawDeg: 98, width: 10.2, height: 4.8, length: 1.55, linearStyle: 'knife_arete', roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Dual Gully Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 23309 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.90, height: 0.58, length: 0.82, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 9.0, scatterLength: 7.4, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.8, cragRoughness: 0.74, microGrain: 0.48, edgeSoften: 0.03, strataTiltDeg: 26, patinaStrength: 0.52, seed: 23321, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental 5-ridge dipping carbonate escarpment sliced by a deep central surge canyon
      (s0) => {
        const s = s0 % 43;
        const doc = createDefaultRock2Document('stack-linear-dike-fins');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: '5 Monumental Dipping Hogback Ridges',
            combineMode: 'union', stoneTone: 'cobble', seed: 23339 + s,
            width: 10.8, height: 5.4, length: 2.35, linearStyle: 'hogback_flatiron', dipTiltDeg: 28, crestSharpness: 0.30,
            spineSegments: 5, wallTaper: 0.24, strikeBow: 0.16, roundness: 0.14,
            generator: createRock2Generator('array', {
              seed: 23347 + s, arrayMode: 'parallel_fins', countZ: 5, countX: 1, finCorridorWidth: 2.10, finLengthVar: 0.24, rowStagger: 0.28,
              heightVariation: 0.24, scaleVariation: 0.14, yawJitterDeg: 5, shapeVariety: 0.70, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Broad Tilted Dip Slope Apron',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'limestone', seed: 23363 + s,
            posX: 0.0, posY: 1.6, posZ: 0.4, yawDeg: 4, width: 9.2, height: 1.35, length: 6.4, planShape: 'ledge', dipAngleDeg: 24, roundness: 0.10
          }),
          createRock2Layer('linear_dike', {
            name: 'Deep Central Surge Canyon Cutter',
            isBoolean: true, booleanOp: 'subtract', combineMode: 'subtract', blendRadius: 0.14,
            stoneTone: 'cobble', seed: 23381 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 88, width: 11.6, height: 6.0, length: 2.25, linearStyle: 'knife_arete', strikeBow: 0.20, roundness: 0.12
          }),
          createRock2Layer('small_rock', {
            name: 'Canyon Floor Reef Talus',
            combineMode: 'union', stoneTone: 'limestone', seed: 23399 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.95, height: 0.62, length: 0.86, clastStyle: 'angular', roundness: 0.22,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.6, scatterLength: 8.2, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-hogback-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.92, strataFreq: 5.6, cragRoughness: 0.76, microGrain: 0.50, edgeSoften: 0.03, strataTiltDeg: 26, patinaStrength: 0.54, seed: 23413, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 24 · Multi-Vent Obsidian Chimney Ridge (5 distinct designs XS -> XL)
  // =========================================================================
  {
    id: 'obsidian-chimney-ridge',
    code: '24',
    shortName: 'Spires',
    name: 'Multi-Vent Obsidian Chimney Ridge',
    geologyType: 'volcanic',
    badge: 'RIFT RIDGE + SPIRES + FLANGES',
    recipe: 'Linear Basalt Rift Mound · Staggered Obsidian Vent Chimneys · Mineral Collars & Orifices',
    photoRef: 'Deep-Sea Linear Hydrothermal Chimney Field',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 11.8,
    embedDepth: 0.42,
    camYawDeg: 32,
    camPitchDeg: 18,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Compact 2-spire obsidian ridge on low sulfide mound
      (s0) => {
        const s = s0 % 41;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Short Sulfide Mound Spine',
            combineMode: 'union', stoneTone: 'obsidian', seed: 24001 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 14, width: 5.4, height: 1.85, length: 2.8,
            linearStyle: 'strike_rib', crestSharpness: 0.26, spineSegments: 3, wallTaper: 0.30, roundness: 0.28
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Twin Obsidian Vent Needles',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'obsidian', seed: 24017 + s,
            width: 1.95, height: 4.8, length: 1.85, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.46, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -1.2, startY: 0.6, startZ: -0.2, endX: 1.2, endY: 0.6, endZ: 0.2, countX: 2, heightVariation: 0.26, yawJitterDeg: 120, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-chimney-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.78, strataStrength: 0.50, strataFreq: 6.4, cragRoughness: 0.72, microGrain: 0.52, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 24031, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Curved crescent hydrothermal ridge crowned by 4 staggered slender chimneys
      (s0) => {
        const s = s0 % 41;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Curved Crescent Sulfide Spine',
            combineMode: 'union', stoneTone: 'obsidian', seed: 24043 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 10, width: 7.8, height: 2.2, length: 3.2,
            linearStyle: 'strike_rib', crestSharpness: 0.28, spineSegments: 4, strikeBow: 0.34, roundness: 0.26
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Crescent Row of 4 Vent Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.30, stoneTone: 'obsidian', seed: 24059 + s,
            width: 1.95, height: 6.0, length: 1.85, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.46, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
            generator: createRock2Generator('spline', {
              seed: 24067 + s, splinePreset: 'arc',
              knots: [{ x: -2.8, y: 0.8, z: 0.6, scale: 0.82 }, { x: -1.0, y: 1.0, z: -0.6, scale: 1.04 }, { x: 1.0, y: 1.0, z: -0.6, scale: 1.12 }, { x: 2.8, y: 0.8, z: 0.6, scale: 0.88 }],
              count: 4, heightVariation: 0.32, yawJitterDeg: 140, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Mineral Flange Collars',
            combineMode: 'smooth_union', blendRadius: 0.22, stoneTone: 'clay', seed: 24081 + s,
            posX: 0.6, posY: 2.9, posZ: -0.4, yawDeg: -16, width: 3.4, height: 0.48, length: 2.6, planShape: 'plate', dipAngleDeg: 3, roundness: 0.18
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-chimney-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 24093, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical multi-vent obsidian chimney ridge
      (s0) => {
        const s = s0 % 41;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'Hydrothermal Rift Mound Spine',
            combineMode: 'union', stoneTone: 'obsidian', seed: 24103 + s,
            posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: 14, width: 9.2, height: 2.35, length: 3.8,
            linearStyle: 'strike_rib', crestSharpness: 0.28, spineSegments: 4, crestUndulation: 0.34, wallTaper: 0.30, roundness: 0.26
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Rift Sulfide Vent Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'obsidian', seed: 24131 + s,
            width: 2.05, height: 6.2, length: 1.95, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.46, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.2, startY: 0.8, startZ: -0.5, endX: 3.2, endY: 0.8, endZ: 0.5, countX: 5, scaleMin: 0.68, scaleMax: 1.24, heightVariation: 0.36, lateralJitter: 0.55, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'Sulfidic Flange Collars',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'clay', seed: 24161 + s,
            posX: 0.0, posY: 2.8, posZ: 0.0, width: 2.8, height: 0.52, length: 2.6, planShape: 'plate', dipAngleDeg: 4, roundness: 0.16,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -1.6, startY: 2.4, startZ: -0.2, endX: 1.6, endY: 3.4, endZ: 0.2, countX: 3, scaleMin: 0.80, scaleMax: 1.15, lateralJitter: 0.18, yawJitterDeg: 180, uniqueSeeds: 1 })
          }),
          createRock2Layer('small_rock', {
            name: 'Rift Chimney Talus',
            combineMode: 'union', stoneTone: 'basalt', seed: 24191 + s,
            width: 0.90, height: 0.60, length: 0.85, clastStyle: 'angular', roundness: 0.18,
            generator: createRock2Generator('splatter', { splatterMode: 'talus_fan', count: 8, outerRadius: 4.8, fanSpreadDeg: 300, pileHeight: 0.28, scaleMin: 0.50, scaleMax: 1.28, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'chimney-ridge-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 24211, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Twin parallel sulfide vent ridges — 7 chimneys rising in two staggered rows
      (s0) => {
        const s = s0 % 41;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Broad Twin-Ridge Sulfide Apron',
            combineMode: 'union', stoneTone: 'obsidian', seed: 24227 + s,
            width: 9.8, height: 2.2, length: 6.4, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.84
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Rear Row of 4 High Obsidian Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 24243 + s,
            width: 2.15, height: 6.8, length: 2.05, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.45, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -3.4, startY: 0.8, startZ: -1.2, endX: 3.4, endY: 0.8, endZ: -0.8, countX: 4, scaleMin: 0.75, scaleMax: 1.22, heightVariation: 0.34, lateralJitter: 0.35, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Front Row of 3 Mid Vent Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.32, stoneTone: 'basalt', seed: 24259 + s,
            width: 1.95, height: 5.0, length: 1.85, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.16, taper: 0.44, buttressRibs: 3, fluteDepth: 0.24, flatCap: 0.18,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -2.4, startY: 0.6, startZ: 1.2, endX: 2.4, endY: 0.6, endZ: 1.0, countX: 3, scaleMin: 0.75, scaleMax: 1.15, heightVariation: 0.32, lateralJitter: 0.35, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'Broad Hydrothermal Flange Deck',
            combineMode: 'smooth_union', blendRadius: 0.24, stoneTone: 'clay', seed: 24275 + s,
            posX: 0.0, posY: 2.8, posZ: -0.2, yawDeg: -10, width: 6.4, height: 0.55, length: 3.6, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.16
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-chimney-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.52, strataFreq: 6.4, cragRoughness: 0.74, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.58, seed: 24289, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Colossal Y-branched hydrothermal vent field carrying 9 towering flanged obsidian chimneys
      (s0) => {
        const s = s0 % 41;
        const doc = createDefaultRock2Document('stack-bryce-hoodoos');
        doc.layers = [
          createRock2Layer('linear_dike', {
            name: 'West Y-Branch Sulfide Mound',
            combineMode: 'union', stoneTone: 'obsidian', seed: 24305 + s,
            posX: -1.4, posY: 0.0, posZ: 0.2, yawDeg: -22, width: 8.8, height: 2.5, length: 3.8, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
          }),
          createRock2Layer('linear_dike', {
            name: 'East Y-Branch Sulfide Mound',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'basalt', seed: 24321 + s,
            posX: 1.6, posY: 0.0, posZ: -0.2, yawDeg: 24, width: 8.6, height: 2.3, length: 3.6, linearStyle: 'strike_rib', crestSharpness: 0.28, roundness: 0.28
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'Y-Junction Central Giant Smoker',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'obsidian', seed: 24337 + s,
            posX: 0.0, posY: 0.0, posZ: -0.4, width: 3.0, height: 8.0, length: 2.8, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.44, buttressRibs: 5, fluteDepth: 0.28, flatCap: 0.16
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'West Branch Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'obsidian', seed: 24353 + s,
            width: 2.1, height: 6.4, length: 2.0, spireStyle: 'cathedral_organ', facetSides: 8, roundness: 0.14, taper: 0.45, buttressRibs: 4, fluteDepth: 0.26, flatCap: 0.16,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: -4.2, startY: 0.8, startZ: 1.2, endX: -1.2, endY: 1.0, endZ: -0.4, countX: 4, scaleMin: 0.72, scaleMax: 1.20, heightVariation: 0.32, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('spire_pinnacle', {
            name: 'East Branch Chimneys',
            combineMode: 'smooth_union', blendRadius: 0.34, stoneTone: 'basalt', seed: 24369 + s,
            width: 2.0, height: 5.8, length: 1.9, spireStyle: 'karst_razor', facetSides: 7, roundness: 0.15, taper: 0.44, buttressRibs: 4, fluteDepth: 0.24, flatCap: 0.18,
            generator: createRock2Generator('array', { arrayMode: 'line', startX: 1.2, startY: 1.0, startZ: -0.4, endX: 4.2, endY: 0.8, endZ: 1.0, countX: 4, scaleMin: 0.72, scaleMax: 1.18, heightVariation: 0.34, yawJitterDeg: 140, uniqueSeeds: 1 })
          }),
          createRock2Layer('rock_slab', {
            name: 'Y-Junction Mineral Flange Terraces',
            combineMode: 'smooth_union', blendRadius: 0.26, stoneTone: 'clay', seed: 24385 + s,
            posX: 0.0, posY: 3.1, posZ: 0.0, yawDeg: 8, width: 7.4, height: 0.60, length: 4.2, planShape: 'plate', dipAngleDeg: 3, roundness: 0.16
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-chimney-crag', type: 'basic_weathering', enabled: true, params: { strength: 0.80, strataStrength: 0.54, strataFreq: 6.4, cragRoughness: 0.76, microGrain: 0.54, edgeSoften: 0.03, strataTiltDeg: 6, patinaStrength: 0.60, seed: 24399, simDriven: false } }
        ];
        return doc;
      }
    ])
  },

  // =========================================================================
  // 25 · Eroded Carbonate Reef Tunnel (5 distinct organic designs XS -> XL)
  // =========================================================================
  {
    id: 'honeycomb-reef-tunnel',
    code: '25',
    shortName: 'Tunnel',
    name: 'Eroded Carbonate Reef Tunnel',
    geologyType: 'carbonate',
    badge: 'S-SPLINE + ORGANIC TUNNEL + TAFONI',
    recipe: 'Curved Limestone Massif · Natural Vaulted Swim-Through Tunnel · Karst Ribs & Dissolution',
    photoRef: 'Winding Underwater Coral-Limestone Swim-Through Tunnel',
    resolution: 78,
    taubinPasses: 1,
    targetSpan: 12.0,
    embedDepth: 0.44,
    camYawDeg: 14,
    camPitchDeg: 14,
    buildDoc: (seed, variant) => buildVariantDoc(seed, variant, [
      // V1 (XS): Organic curved limestone reef bridge pierced by a smooth vaulted swim-through tunnel
      (s0) => {
        const s = s0 % 37;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'West Coral-Limestone Buttress',
            combineMode: 'union', stoneTone: 'cobble', seed: 25001 + s,
            posX: -2.0, posY: 0.0, posZ: 0.2, yawDeg: -14, width: 3.1, height: 3.5, length: 3.8,
            boulderStyle: 'subrounded', roundness: 0.34, flatBottom: 0.92
          }),
          createRock2Layer('big_boulder', {
            name: 'East Coral-Limestone Buttress',
            combineMode: 'smooth_union', blendRadius: 0.45, stoneTone: 'limestone', seed: 25013 + s,
            posX: 2.0, posY: 0.0, posZ: -0.2, yawDeg: 16, width: 3.1, height: 3.4, length: 3.8,
            boulderStyle: 'subrounded', roundness: 0.34, flatBottom: 0.92
          }),
          createRock2Layer('big_boulder', {
            name: 'Overarching Reef Tunnel Crown',
            combineMode: 'smooth_union', blendRadius: 0.48, stoneTone: 'limestone', seed: 25023 + s,
            posX: 0.0, posY: 2.25, posZ: 0.0, yawDeg: 6, width: 5.8, height: 1.95, length: 4.1,
            boulderStyle: 'subrounded', roundness: 0.38, flatBottom: 0.25
          }),
          createRock2Layer('big_boulder', {
            name: 'Vaulted Reef Tunnel Bore',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25029 + s,
            posX: 0.0, posY: -0.25, posZ: 0.0, yawDeg: 18, width: 2.75, height: 4.5, length: 6.4,
            boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Tunnel Floor Limestone Cobbles',
            combineMode: 'union', stoneTone: 'limestone', seed: 25031 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.85, height: 0.50, length: 0.78, clastStyle: 'subrounded', roundness: 0.30,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 5.6, scatterLength: 4.6, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v1-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.84, strataStrength: 0.82, strataFreq: 5.2, cragRoughness: 0.72, microGrain: 0.48, edgeSoften: 0.04, strataTiltDeg: 5, patinaStrength: 0.52, seed: 25043, simDriven: false } },
          { id: 'v1-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.62, basalNotchDepth: 0.45, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.50, seed: 25049, simDriven: false } }
        ];
        return doc;
      },
      // V2 (S): Tall organic arched sea-grotto reef tunnel built with spline arch span & undercut coral ledges
      (s0) => {
        const s = s0 % 37;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Tall Reef Tunnel Arch Span',
            combineMode: 'union', stoneTone: 'cobble', seed: 25055 + s,
            width: 3.1, height: 4.8, length: 3.6, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
            generator: createRock2Generator('spline', {
              seed: 25061 + s, splinePreset: 'arch_span', splineMode: 'arch_span',
              knots: [
                { x: -3.2, y: 0.0, z: 0.4, scale: 1.06 },
                { x: -1.4, y: 3.5, z: -0.2, scale: 0.92 },
                { x: 1.4, y: 3.4, z: -0.2, scale: 0.90 },
                { x: 3.2, y: 0.0, z: 0.4, scale: 1.04 }
              ],
              count: 10, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.58, intraBlend: 0.72, archPierFlare: 0.46, archCrownThin: 0.24, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Scalloped Coral Crown Ledge',
            combineMode: 'smooth_union', blendRadius: 0.36, stoneTone: 'limestone', seed: 25069 + s,
            posX: -0.2, posY: 4.15, posZ: 0.1, yawDeg: -8, width: 6.4, height: 1.05, length: 4.2, planShape: 'ledge', dipAngleDeg: 5, roundness: 0.26
          }),
          createRock2Layer('big_boulder', {
            name: 'Winding Grotto Tunnel Bore',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25083 + s,
            posX: 0.0, posY: -0.35, posZ: 0.0, yawDeg: 12, width: 3.15, height: 5.4, length: 7.4,
            boulderStyle: 'rounded', roundness: 0.55, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Grotto Mouth Rubble',
            combineMode: 'union', stoneTone: 'limestone', seed: 25091 + s,
            posX: 0.0, posY: 0.0, posZ: 0.8, width: 0.85, height: 0.52, length: 0.78, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 6, scatterWidth: 6.0, scatterLength: 4.8, minSpacing: 1.0, shapeVariety: 0.85, scaleMin: 0.5, scaleMax: 1.2, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v2-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.84, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 25097, simDriven: false } },
          { id: 'v2-tunnel-tafoni', type: 'tafoni_honeycomb', enabled: true, params: { strength: 0.48, cellScale: 1.35, pitDepth: 0.14, overhangBias: 0.65, seed: 25099, simDriven: false } }
        ];
        return doc;
      },
      // V3 (M): Canonical eroded carbonate reef tunnel (organic curved massif + smooth vaulted bore + karst ribs)
      (s0) => {
        const s = s0 % 37;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Curved Carbonate Reef Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 25103 + s,
            width: 4.4, height: 5.1, length: 4.6, boulderStyle: 'subrounded', roundness: 0.28, flatBottom: 0.90,
            generator: createRock2Generator('spline', {
              seed: 25119 + s, splinePreset: 'arc',
              knots: [{ x: -4.2, y: 0.0, z: 0.9, scale: 1.02 }, { x: -1.4, y: 0.25, z: -0.4, scale: 1.12 }, { x: 1.4, y: 0.25, z: -0.4, scale: 1.10 }, { x: 4.2, y: 0.0, z: 0.9, scale: 1.00 }],
              count: 8, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.68, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Upper Reef Tunnel Crown',
            combineMode: 'smooth_union', blendRadius: 0.38, stoneTone: 'limestone', seed: 25147 + s,
            posX: 0.0, posY: 3.95, posZ: -0.1, yawDeg: 4, width: 9.2, height: 1.25, length: 4.5, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.26
          }),
          createRock2Layer('big_boulder', {
            name: 'Tunnel Entry Cavern Vault',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25177 + s,
            posX: 0.30, posY: -0.45, posZ: 0.0, yawDeg: 20, width: 3.75, height: 6.1, length: 8.6,
            boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Inner Fissure Tunnel Bore',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.22,
            stoneTone: 'cobble', seed: 25207 + s,
            posX: -0.55, posY: -0.35, posZ: 0.1, yawDeg: 72, width: 8.0, height: 5.4, length: 2.85,
            analyticBlend: 0.72, roundness: 0.48, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Tunnel Ceiling Karst Ribs',
            brushOp: 'add', brushRadius: 0.55, brushStrength: 0.46,
            dabs: [
              { x: 0.8, y: 2.85, z: 1.6, nx: 0.15, ny: -0.92, nz: 0.35, tx: 0.9, tz: 0.2, r: 0.60, s: 0.42, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x: -0.6, y: 2.95, z: 0.2, nx: -0.15, ny: -0.92, nz: -0.35, tx: 0.9, tz: -0.2, r: 0.58, s: 0.40, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
            ]
          }),
          createRock2Layer('small_rock', {
            name: 'Tunnel Floor Limestone Scree',
            combineMode: 'union', stoneTone: 'limestone', seed: 25237 + s,
            posX: 0.0, posY: 0.0, posZ: 0.4, width: 0.88, height: 0.56, length: 0.80, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 8, scatterWidth: 8.2, scatterLength: 6.4, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 25261, simDriven: false } },
          { id: 'tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.32, solutionPitting: 0.44, stainStrength: 0.52, seed: 25279, simDriven: false } }
        ];
        return doc;
      },
      // V4 (L): Organic twin-vaulted limestone reef tunnel massif (NO flat slab roof!)
      (s0) => {
        const s = s0 % 37;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Twin-Vault Limestone Reef Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 25293 + s,
            width: 4.4, height: 5.4, length: 4.8, boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.90,
            generator: createRock2Generator('spline', {
              seed: 25305 + s, splinePreset: 'arc',
              knots: [{ x: -4.8, y: 0.0, z: 0.8, scale: 1.00 }, { x: -1.6, y: 0.30, z: -0.6, scale: 1.12 }, { x: 1.6, y: 0.30, z: -0.6, scale: 1.12 }, { x: 4.8, y: 0.0, z: 0.8, scale: 1.00 }],
              count: 9, alignToTangent: 1, spacingJitter: 0.04, shapeVariety: 0.60, intraBlend: 0.70, uniqueSeeds: 1
            })
          }),
          createRock2Layer('big_boulder', {
            name: 'Central Reef Tunnel Pier',
            combineMode: 'smooth_union', blendRadius: 0.42, stoneTone: 'limestone', seed: 25315 + s,
            posX: 0.0, posY: 0.0, posZ: -0.2, yawDeg: 6, width: 2.8, height: 5.4, length: 4.4,
            boulderStyle: 'subrounded', roundness: 0.30, flatBottom: 0.92
          }),
          createRock2Layer('big_boulder', {
            name: 'West Arch Tunnel Throat',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25333 + s,
            posX: -2.4, posY: -0.45, posZ: 0.1, yawDeg: -14, width: 2.7, height: 5.0, length: 8.2,
            boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
          }),
          createRock2Layer('big_boulder', {
            name: 'East Arch Tunnel Throat',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25341 + s,
            posX: 2.4, posY: -0.45, posZ: 0.1, yawDeg: 14, width: 2.7, height: 5.0, length: 8.2,
            boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
          }),
          createRock2Layer('small_rock', {
            name: 'Y-Junction Floor Scree',
            combineMode: 'union', stoneTone: 'limestone', seed: 25357 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.90, height: 0.58, length: 0.82, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 9, scatterWidth: 9.0, scatterLength: 6.6, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.50, scaleMax: 1.25, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v4-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.86, strataStrength: 0.86, strataFreq: 5.4, cragRoughness: 0.76, microGrain: 0.48, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.52, seed: 25371, simDriven: false } },
          { id: 'v4-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.62, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.50, seed: 25379, simDriven: false } }
        ];
        return doc;
      },
      // V5 (XL): Monumental tiered S-curve reef tunnel cathedral with sculpted vaulted portals & reef terraces
      (s0) => {
        const s = s0 % 37;
        const doc = createDefaultRock2Document('stack-sandstone-arch');
        doc.layers = [
          createRock2Layer('big_boulder', {
            name: 'Cathedral Tunnel Reef Massif',
            combineMode: 'union', stoneTone: 'cobble', seed: 25387 + s,
            width: 4.5, height: 6.0, length: 4.7, boulderStyle: 'subrounded', roundness: 0.28, flatBottom: 0.90,
            generator: createRock2Generator('spline', {
              seed: 25395 + s, splinePreset: 'scurve',
              knots: [{ x: -4.8, y: 0.0, z: 1.0, scale: 1.02 }, { x: -1.6, y: 0.25, z: -0.6, scale: 1.12 }, { x: 1.6, y: 0.25, z: -0.6, scale: 1.10 }, { x: 4.8, y: 0.0, z: 1.0, scale: 1.02 }],
              count: 9, alignToTangent: 1, spacingJitter: 0.05, shapeVariety: 0.62, intraBlend: 0.68, uniqueSeeds: 1
            })
          }),
          createRock2Layer('rock_slab', {
            name: 'Cathedral Overhanging Canopy Terrace',
            combineMode: 'smooth_union', blendRadius: 0.40, stoneTone: 'limestone', seed: 25413 + s,
            posX: 0.0, posY: 4.7, posZ: -0.2, yawDeg: 4, width: 10.4, height: 1.45, length: 5.4, planShape: 'ledge', dipAngleDeg: 4, roundness: 0.28
          }),
          createRock2Layer('big_boulder', {
            name: 'Soaring Main Cathedral Tunnel Vault',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.26,
            stoneTone: 'cobble', seed: 25431 + s,
            posX: 0.3, posY: -0.45, posZ: 0.0, yawDeg: 18, width: 4.2, height: 7.4, length: 9.4,
            boulderStyle: 'rounded', roundness: 0.56, flatBottom: 0.0
          }),
          createRock2Layer('custom_sculpt_rock', {
            name: 'Cross-Vault Fissure Passage',
            isBoolean: true, booleanOp: 'smooth_subtract', combineMode: 'smooth_subtract', blendRadius: 0.24,
            stoneTone: 'cobble', seed: 25449 + s,
            posX: -0.6, posY: -0.40, posZ: 0.0, yawDeg: 74, width: 9.0, height: 6.4, length: 3.1,
            analyticBlend: 0.72, roundness: 0.48, flatBottom: 0.0
          }),
          createRock2Layer('sculpt_layer', {
            name: 'Cathedral Tunnel Ceiling Karst Ribs',
            brushOp: 'add', brushRadius: 0.60, brushStrength: 0.48,
            dabs: [
              { x: 0.9, y: 3.6, z: 1.6, nx: 0.15, ny: -0.92, nz: 0.35, tx: 0.9, tz: 0.2, r: 0.65, s: 0.45, h: 0.45, op: 'add', tone: 'inherit', strokeId: 1 },
              { x: -0.7, y: 3.7, z: 0.2, nx: -0.15, ny: -0.92, nz: -0.35, tx: 0.9, tz: -0.2, r: 0.62, s: 0.42, h: 0.45, op: 'add', tone: 'inherit', strokeId: 2 }
            ]
          }),
          createRock2Layer('small_rock', {
            name: 'Cathedral Tunnel Floor Scree',
            combineMode: 'union', stoneTone: 'limestone', seed: 25467 + s,
            posX: 0.0, posY: 0.0, posZ: 0.6, width: 0.95, height: 0.60, length: 0.86, clastStyle: 'subrounded', roundness: 0.28,
            generator: createRock2Generator('scatter', { count: 10, scatterWidth: 9.2, scatterLength: 6.8, minSpacing: 1.15, shapeVariety: 0.85, scaleMin: 0.52, scaleMax: 1.30, uniqueSeeds: 1 })
          })
        ];
        doc.weatheringStack = [
          { id: 'v5-tunnel-strata', type: 'basic_weathering', enabled: true, params: { strength: 0.88, strataStrength: 0.88, strataFreq: 5.4, cragRoughness: 0.78, microGrain: 0.50, edgeSoften: 0.035, strataTiltDeg: 5, patinaStrength: 0.54, seed: 25481, simDriven: false } },
          { id: 'v5-tunnel-dissolution', type: 'chemical_dissolution', enabled: true, params: { strength: 0.64, basalNotchDepth: 0.48, basalNotchHeight: 0.14, cornerRound: 0.34, solutionPitting: 0.44, stainStrength: 0.52, seed: 25497, simDriven: false } }
        ];
        return doc;
      }
    ])
  }
];
