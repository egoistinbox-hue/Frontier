/*==========================================================================================================================================
                                        DESERT CANYON — 10 PROCEDURAL PRESETS (REAL TERRAIN STUDIO v2 + ROCK 2.0)
   Every preset combines Terrain Studio v2's real EROSION_LANDSCAPES / TerrainLayerStack / TerrainLandformPrimitives / StratigraphicColumn,
   real multi-phase GpuErosionEngine5079 simulation (hydraulic erosion, 2.5D shallow-water settling, thermal talus, dry-aeolian wind
   saltation, optional snow settling), smooth organic radial falloff (no square cutoff), real TerrainLayerStack road splines, and authentic
   Rock Formation 2.0 SDF+QEF assemblies from DesertRock2Presets.js.
==========================================================================================================================================*/

import { CreateTerrainLayer } from '../TerrainLayerStack.js';
import { createRng } from '../Simulation/Prng.js';

export const WORLD_SPAN_M = 1000;

export const LIGHTING_PRESETS = Object.freeze({
    golden: { label: 'Golden', az: 58, el: 22, skyZ: [0.16, 0.34, 0.64], skyH: [0.92, 0.66, 0.44], fogLin: [0.76, 0.48, 0.28], sunLin: [2.45, 2.12, 1.72] },
    noon:   { label: 'Noon',   az: 38, el: 48, skyZ: [0.14, 0.42, 0.80], skyH: [0.76, 0.84, 0.90], fogLin: [0.58, 0.66, 0.72], sunLin: [2.52, 2.40, 2.22] },
    sunset: { label: 'Sunset', az: 72, el: 13, skyZ: [0.18, 0.20, 0.42], skyH: [0.94, 0.44, 0.28], fogLin: [0.72, 0.28, 0.16], sunLin: [2.60, 1.62, 1.05] }
});

// Linear-space flat outer plain albedos matching TERRAIN_RENDER_FRAG's exact desert materialThemes
export const THEME_PLAIN_ALBEDO = Object.freeze({
    0: [0.24, 0.15, 0.10], // Utah Desert Sandstone
    3: [0.30, 0.18, 0.12], // Grand Canyon
    5: [0.38, 0.24, 0.13], // Saharan Varnished Yardang
    6: [0.50, 0.27, 0.13], // Namib / Sahara Burnt-Apricot Erg
    9: [0.52, 0.34, 0.16]  // Saharan Golden Dunes & Oasis
});

function jitterPts(rng, pts, amp)
{
    return pts.map(([x, z], i) =>
    {
        const k = (i === 0 || i === pts.length - 1) ? 0.35 : 1.0;
        return [x + rng.signed() * amp * k, z + rng.signed() * amp * k];
    });
}

export const DESERT_CANYON_PRESETS = [
    {
        index: 1,
        id: 'grand-red-rock-canyon',
        name: 'Grand Red-Rock Canyon',
        subtitle: 'Grand Canyon gorge carved by hydraulic rain, 2.5D river, thermal talus & rim road',
        tags: ['Canyon', 'River', 'Road'],
        defaultSeed: 1042,
        defaultLighting: 'golden',
        baseLandscape: 'grand-canyon',
        fallbackLandform: 'canyons',
        materialTheme: 3,
        strataColumnPreset: 'grand-canyon',
        plainAlbedo: [0.34, 0.21, 0.14],
        falloff: { inner: 0.62, outer: 0.96, warp: 0.10 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-red-canyon-wall',
        terrainParams: {
            relief: 175,
            roughness: 0.58,
            strataStrength: 0.94,
            strataFreq: 12.0,
            strataDip: 3.0,
            headwaterFlow: 0.86,
            lakeRetention: 0.56,
            windAzimuth: 42,
            windSpeed: 0.52
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Hydraulic Gorge', steps: 110, params: { rainIntensity: 0.84, erosionStrength: 0.78, sedimentCapacity: 0.88, depositionRate: 0.48, headwaterFlow: 0.88, lakeRetention: 0.56, evaporation: 0.18 } },
            { mode: 'thermal',   label: 'Thermal Talus',   steps: 18 },
            { mode: 'wind',      label: 'Wind Dust',       steps: 45,  params: { windSpeed: 0.58, windSandSupply: 0.42, dryAeolianMode: 0.75, windShiftMode: 0 } },
            { mode: 'water',     label: '2.5D River',      steps: 28,  params: { headwaterFlow: 0.92, lakeRetention: 0.68, evaporation: 0.05 } }
        ],
        buildFeatures(rng)
        {
            return {
                roads: [
                    { kind: 'asphalt', widthM: 12, points: jitterPts(rng, [[-410, 290], [-180, 255], [20, 240], [230, 265], [415, 295]], 26) }
                ],
                splines: [
                    { mode: 'river', width: 68, amount: 34, bankSmooth: 0.52, meander: 0.22, waterSeed: 3.2, points: jitterPts(rng, [[-420, -40], [-160, 25], [40, -35], [210, 30], [420, -20]], 38) }
                ],
                landforms: []
            };
        },
        rockSpecs: [
            { presetId: 'r2-red-canyon-wall', count: 5, scale: [14, 21], embed: 0.26, minSlope: 0.10, maxSlope: 0.85, minH: 0.28, maxH: 0.95, tint: [0.88, 0.42, 0.24], tintAmt: 0.30 },
            { presetId: 'r2-monument-spire-tower', count: 3, scale: [12, 18], embed: 0.24, minSlope: 0.0, maxSlope: 0.55, minH: 0.18, maxH: 0.72, tint: [0.84, 0.38, 0.22], tintAmt: 0.28 },
            { presetId: 'r2-desert-boulder-scree', count: 14, scale: [3.2, 6.5], embed: 0.28, minSlope: 0.05, maxSlope: 0.65, minH: 0.08, maxH: 0.65 }
        ],
        cameras: {
            hero:    { pos: [15, 195, 345],  target: [0, 72, -30] },
            ground:  { pos: [-110, 125, 240], target: [20, 68, -25] },
            aerial:  { pos: [290, 330, 340], target: [0, 48, 0] },
            falloff: { pos: [590, 290, 560], target: [0, 25, 0] }
        }
    },
    {
        index: 2,
        id: 'emerald-slot-oasis',
        name: 'Emerald Slot Canyon Oasis',
        subtitle: 'Incised sandstone slot gorge, natural Rock 2.0 bridge & settled 2.5D emerald lagoon',
        tags: ['Slot Canyon', 'Oasis', 'Lake', 'Bridge'],
        defaultSeed: 2088,
        defaultLighting: 'noon',
        baseLandscape: 'layered-plateau',
        fallbackLandform: 'slot_canyon',
        materialTheme: 9,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.46, 0.33, 0.20],
        falloff: { inner: 0.56, outer: 0.94, warp: 0.12 },
        showGrass: true,
        showCalvedRocks: true,
        heroRockId: 'r2-natural-stone-bridge',
        terrainParams: {
            relief: 132,
            roughness: 0.54,
            strataStrength: 0.90,
            strataFreq: 10.5,
            oasisSpring: true,
            headwaterFlow: 0.92,
            lakeRetention: 0.98,
            evaporation: 0.10,
            windAzimuth: 30,
            windSpeed: 0.44
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Hydraulic Slot', steps: 95, params: { rainIntensity: 0.72, erosionStrength: 0.70, headwaterFlow: 0.90, oasisSpring: true, lakeRetention: 0.98, evaporation: 0.10 } },
            { mode: 'thermal',   label: 'Thermal Ledges', steps: 14 },
            { mode: 'water',     label: 'Oasis 2.5D Pool', steps: 42, params: { headwaterFlow: 0.98, oasisSpring: true, lakeRetention: 0.99, evaporation: 0.02, rainIntensity: 0.18 } },
            { mode: 'wind',      label: 'Rim Sand Drift', steps: 32, params: { windSpeed: 0.52, windSandSupply: 0.48, dryAeolianMode: 0.65, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            const px = rng.signed() * 28, pz = -28 + rng.signed() * 24;
            return {
                roads: [
                    { kind: 'dirt', widthM: 10, points: jitterPts(rng, [[175, 360], [185, 110], [160, -140], [115, -340]], 22) }
                ],
                splines: [
                    { mode: 'canyon', width: 92, amount: 72, bankSmooth: 0.30, meander: 0.14, points: [[px - 10, 340], [px + 12, 160], [px, 30], [px, pz]] },
                    { mode: 'lake',   width: 148, amount: 52, bankSmooth: 0.44, meander: 0.10, waterSeed: 8.5, points: [[px - 22, pz - 18], [px, pz], [px + 20, pz + 16]] },
                    { mode: 'river',  width: 48, amount: 26, bankSmooth: 0.45, meander: 0.14, waterSeed: 4.5, points: [[px, pz + 35], [px + 8, 125], [px - 6, 235]] }
                ],
                landforms: [],
                anchors: { pool: [px, pz] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-natural-stone-bridge', count: 1, anchor: 'pool', offset: [0, 36], scale: [12.5, 13.5], yawDeg: [0, 12], embed: 0.12, tint: [0.82, 0.56, 0.34], tintAmt: 0.25 },
            { presetId: 'r2-slot-overhang-cliff',  count: 1, anchor: 'pool', offset: [-78, -6], scale: [13.5, 15.0], yawDeg: [78, 92], embed: 0.22 },
            { presetId: 'r2-slot-overhang-cliff',  count: 1, anchor: 'pool', offset: [78, -10], scale: [13.5, 15.0], yawDeg: [-94, -80], embed: 0.22 },
            { presetId: 'r2-slot-overhang-cliff',  count: 1, anchor: 'pool', offset: [0, -82], scale: [14.0, 15.5], yawDeg: [-8, 8], embed: 0.22 },
            { presetId: 'r2-desert-boulder-scree', count: 12, scale: [3.0, 5.8], embed: 0.28, minSlope: 0.04, maxSlope: 0.62, minH: 0.05, maxH: 0.70 }
        ],
        cameras: {
            hero:    { pos: [6, 92, 235],    target: [0, 52, -32] },
            ground:  { pos: [2, 34, 148],    target: [0, 42, -36] },
            aerial:  { pos: [275, 310, 330], target: [0, 40, -10] },
            falloff: { pos: [590, 290, 550], target: [0, 24, 0] }
        }
    },
    {
        index: 3,
        id: 'granite-boulder-pass',
        name: 'Granite Boulder Pass',
        subtitle: 'Wadi Rum rugged crags, exfoliated granite tors, split monoliths & mountain pass road',
        tags: ['Crags', 'Boulders', 'Pass Road'],
        defaultSeed: 3115,
        defaultLighting: 'golden',
        baseLandscape: 'rugged-desert-crags',
        fallbackLandform: 'rocky_terrain',
        materialTheme: 5,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.40, 0.27, 0.16],
        falloff: { inner: 0.60, outer: 0.96, warp: 0.10 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-granite-boulder-cluster',
        terrainParams: {
            relief: 148,
            roughness: 0.64,
            rockHardness: 0.62,
            strataStrength: 0.72,
            windAzimuth: 26,
            windSpeed: 0.76,
            dryAeolianMode: 0.85,
            rockfallRate: 0.58
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Flash-Flood Wash', steps: 65, params: { rainIntensity: 0.62, erosionStrength: 0.58, evaporation: 0.42 } },
            { mode: 'thermal',   label: 'Talus Scree',      steps: 24 },
            { mode: 'wind',      label: 'Desert Wind',      steps: 85, params: { windSpeed: 0.80, windSandSupply: 0.68, dryAeolianMode: 0.90, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            return {
                roads: [
                    { kind: 'dirt', widthM: 12, points: jitterPts(rng, [[-30, 410], [28, 195], [-18, 0], [32, -195], [-15, -405]], 34) }
                ],
                splines: [
                    { mode: 'grade', width: 95, amount: 22, bankSmooth: 0.68, meander: 0.12, points: jitterPts(rng, [[-25, 390], [20, 180], [-14, 0], [26, -180], [-12, -390]], 30) }
                ],
                landforms: []
            };
        },
        rockSpecs: [
            { presetId: 'r2-granite-dome-tor',         count: 6,  scale: [12, 19], embed: 0.28, minSlope: 0.04, maxSlope: 0.62, minH: 0.16, maxH: 0.88, minRoadDist: 44 },
            { presetId: 'r2-granite-boulder-cluster',  count: 10, scale: [6.5, 12.5], embed: 0.26, minSlope: 0.02, maxSlope: 0.58, minH: 0.06, maxH: 0.72, minRoadDist: 28 },
            { presetId: 'r2-desert-boulder-scree',     count: 16, scale: [3.2, 6.2], embed: 0.28, minSlope: 0.02, maxSlope: 0.64, minH: 0.04, maxH: 0.65, minRoadDist: 20 }
        ],
        cameras: {
            hero:    { pos: [12, 132, 315],  target: [0, 56, -40] },
            ground:  { pos: [14, 52, 205],   target: [-8, 44, -30] },
            aerial:  { pos: [300, 310, 340], target: [0, 44, 0] },
            falloff: { pos: [590, 290, 560], target: [0, 24, 0] }
        }
    },
    {
        index: 4,
        id: 'twin-sandstone-arches',
        name: 'Twin Sandstone Arches',
        subtitle: 'Intertwined Rock 2.0 3D spline arches, wind-eroded plateau & canyon overlook track',
        tags: ['Arches', 'Canyon', 'Wind', 'Road'],
        defaultSeed: 4207,
        defaultLighting: 'golden',
        baseLandscape: 'yardang-wind-corridor',
        fallbackLandform: 'canyons',
        materialTheme: 0,
        strataColumnPreset: 'grand-canyon',
        plainAlbedo: [0.30, 0.19, 0.12],
        falloff: { inner: 0.58, outer: 0.95, warp: 0.11 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-double-sandstone-arch',
        terrainParams: {
            relief: 122,
            roughness: 0.52,
            strataStrength: 0.88,
            strataFreq: 10.5,
            windAzimuth: 36,
            windSpeed: 0.82,
            dryAeolianMode: 0.88
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Hydraulic Runoff', steps: 55, params: { rainIntensity: 0.58, erosionStrength: 0.54, evaporation: 0.45 } },
            { mode: 'thermal',   label: 'Thermal Talus',    steps: 14 },
            { mode: 'wind',      label: 'Aeolian Carving',  steps: 100, params: { windSpeed: 0.86, windSandSupply: 0.72, dryAeolianMode: 0.92, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            const ax = rng.signed() * 24, az = -18 + rng.signed() * 20;
            return {
                roads: [
                    { kind: 'dirt', widthM: 10, points: jitterPts(rng, [[ax - 12, 390], [ax + 8, 195], [ax + 6, 65], [ax - 45, -145], [ax - 110, -370]], 20) }
                ],
                splines: [
                    { mode: 'grade', width: 155, amount: 18, bankSmooth: 0.72, meander: 0.08, points: [[ax, 260], [ax, 90], [ax, az], [ax, az - 130]] }
                ],
                landforms: [],
                anchors: { arch: [ax, az] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-double-sandstone-arch', count: 1, anchor: 'arch', offset: [0, 0], scale: [14.5, 16.0], yawDeg: [-16, 16], embed: 0.14, tint: [0.88, 0.40, 0.22], tintAmt: 0.30 },
            { presetId: 'r2-red-canyon-wall',       count: 4, scale: [13, 19], embed: 0.26, minSlope: 0.06, maxSlope: 0.72, minH: 0.18, maxH: 0.85, minRoadDist: 65, minAnchorDist: 120 },
            { presetId: 'r2-yardang-pedestal',      count: 4, scale: [7.5, 11.5], embed: 0.24, minSlope: 0.0, maxSlope: 0.42, minH: 0.08, maxH: 0.62, minRoadDist: 42, minAnchorDist: 105 },
            { presetId: 'r2-desert-boulder-scree',  count: 14, scale: [3.0, 5.8], embed: 0.28, minSlope: 0.02, maxSlope: 0.58, minH: 0.05, maxH: 0.65, minRoadDist: 28, minAnchorDist: 65 }
        ],
        cameras: {
            hero:    { pos: [18, 86, 210],   target: [0, 56, -24] },
            ground:  { pos: [6, 38, 132],    target: [0, 52, -24] },
            aerial:  { pos: [285, 290, 330], target: [0, 40, 0] },
            falloff: { pos: [590, 290, 550], target: [0, 24, 0] }
        }
    },
    {
        index: 5,
        id: 'tassili-red-erg',
        name: 'Tassili Red Erg & Mesas',
        subtitle: 'Sahara Grand Erg 34° slipface dunes swept by real GPU wind around jointed mesas',
        tags: ['Dunes', 'Wind', 'Mesas'],
        defaultSeed: 5309,
        defaultLighting: 'golden',
        baseLandscape: 'sahara-tassili-erg',
        fallbackLandform: 'dunes',
        materialTheme: 6,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.52, 0.27, 0.13],
        falloff: { inner: 0.58, outer: 0.96, warp: 0.12 },
        showGrass: false,
        showCalvedRocks: false,
        heroRockId: 'r2-tassili-mesa-castle',
        terrainParams: {
            relief: 138,
            roughness: 0.44,
            windAzimuth: 34,
            windSpeed: 0.94,
            windSandSupply: 1.05,
            dryAeolianMode: 1.0,
            windShiftMode: 0
        },
        erosionPhases: [
            { mode: 'wind',    label: 'Aeolian Saltation', steps: 140, params: { windSpeed: 0.95, windSandSupply: 1.05, dryAeolianMode: 1.0, windShiftMode: 0 } },
            { mode: 'thermal', label: '34° Slipface',      steps: 12 },
            { mode: 'wind',    label: 'Dune Migration',    steps: 65,  params: { windSpeed: 0.92, windSandSupply: 0.96, dryAeolianMode: 1.0, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            return {
                roads: [
                    { kind: 'dirt', widthM: 9, points: jitterPts(rng, [[-395, 220], [-140, 155], [90, 175], [385, 240]], 35) }
                ],
                splines: [],
                landforms: []
            };
        },
        rockSpecs: [
            { presetId: 'r2-tassili-mesa-castle', count: 7, scale: [12, 20], embed: 0.30, minSlope: 0.0, maxSlope: 0.45, minH: 0.04, maxH: 0.72, minRoadDist: 55, tint: [0.58, 0.24, 0.16], tintAmt: 0.38 },
            { presetId: 'r2-yardang-pedestal',    count: 4, scale: [7.5, 11.5], embed: 0.28, minSlope: 0.0, maxSlope: 0.38, minH: 0.04, maxH: 0.65, minRoadDist: 42 }
        ],
        cameras: {
            hero:    { pos: [14, 108, 325],  target: [0, 42, -45] },
            ground:  { pos: [-65, 56, 210],  target: [25, 38, -40] },
            aerial:  { pos: [310, 290, 345], target: [0, 30, 0] },
            falloff: { pos: [600, 285, 560], target: [0, 20, 0] }
        }
    },
    {
        index: 6,
        id: 'monument-spire-basin',
        name: 'Monument Spire Basin',
        subtitle: 'TerrainLayerStack desert plateau, straight asphalt highway, river wash & Rock 2.0 buttes',
        tags: ['Buttes', 'Highway', 'River', 'Wind'],
        defaultSeed: 6418,
        defaultLighting: 'golden',
        baseLandscape: null,
        fallbackLandform: 'flat_mesa',
        materialTheme: 3,
        strataColumnPreset: 'grand-canyon',
        plainAlbedo: [0.36, 0.19, 0.11],
        falloff: { inner: 0.62, outer: 0.96, warp: 0.09 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-monument-mitten-butte',
        terrainParams: {
            relief: 120,
            roughness: 0.48,
            strataStrength: 0.92,
            strataFreq: 11.0,
            windAzimuth: 28,
            windSpeed: 0.78,
            dryAeolianMode: 0.85
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Basin Wash',     steps: 60, params: { rainIntensity: 0.56, erosionStrength: 0.56, headwaterFlow: 0.62, lakeRetention: 0.62, evaporation: 0.25 } },
            { mode: 'thermal',   label: 'Butte Aprons',   steps: 18 },
            { mode: 'wind',      label: 'Red Sand Drift', steps: 90, params: { windSpeed: 0.82, windSandSupply: 0.72, dryAeolianMode: 0.88, windShiftMode: 0 } },
            { mode: 'water',     label: 'Wadi Stream',    steps: 22, params: { headwaterFlow: 0.74, lakeRetention: 0.76, evaporation: 0.06 } }
        ],
        buildFeatures(rng)
        {
            const hx = rng.signed() * 22;
            return {
                roads: [
                    { kind: 'asphalt', widthM: 14, points: [[hx, 455], [hx * 0.6, 180], [hx * 0.2, -60], [-hx * 0.4, -310], [-hx * 0.8, -455]] }
                ],
                splines: [
                    { mode: 'river', width: 52, amount: 16, bankSmooth: 0.58, meander: 0.20, waterSeed: 2.2, points: jitterPts(rng, [[-410, 45], [-160, 75], [35, 35], [220, 80], [410, 50]], 26) }
                ],
                landforms: [
                    CreateTerrainLayer('landform_primitive', {
                        name: 'West Monument Mesa Plinth', archetype: 'flat_mesa', combine: 'smin',
                        centerX: -195 + rng.signed() * 28, centerZ: -120 + rng.signed() * 35,
                        radiusM: 125, heightM: 76, cliffSteepness: 0.82, talusApron: 0.62, strataSteps: 5, detailRoughness: 0.24, blendK: 24,
                        seed: rng.int(100, 9999), falloff: { mode: 'none', distance: 90, edgeFloor: 1.0 }
                    }),
                    CreateTerrainLayer('landform_primitive', {
                        name: 'East Stepped Butte Plinth', archetype: 'stepped_butte', combine: 'smin',
                        centerX: 195 + rng.signed() * 28, centerZ: -95 + rng.signed() * 35,
                        radiusM: 112, heightM: 72, cliffSteepness: 0.84, talusApron: 0.66, strataSteps: 6, detailRoughness: 0.24, blendK: 24,
                        seed: rng.int(100, 9999), falloff: { mode: 'none', distance: 90, edgeFloor: 1.0 }
                    }),
                    CreateTerrainLayer('landform_primitive', {
                        name: 'North Rim Escarpment', archetype: 'flat_mesa', combine: 'smin',
                        centerX: rng.signed() * 65, centerZ: -300,
                        radiusM: 155, heightM: 64, cliffSteepness: 0.78, talusApron: 0.58, strataSteps: 4, detailRoughness: 0.22, blendK: 28,
                        seed: rng.int(100, 9999), falloff: { mode: 'none', distance: 90, edgeFloor: 1.0 }
                    }),
                    CreateTerrainLayer('multifractal', {
                        name: 'Desert Floor Relief', combine: 'add', amplitude: 14, scale: 0.0042, octaves: 5, seed: rng.int(100, 9999),
                        falloff: { mode: 'soft', distance: 160, edgeFloor: 0.0 }
                    })
                ],
                anchors: {
                    west: [-145 + rng.signed() * 18, -110 + rng.signed() * 22],
                    east: [148 + rng.signed() * 18, -90 + rng.signed() * 22],
                    far:  [rng.signed() * 48, -265]
                }
            };
        },
        rockSpecs: [
            { presetId: 'r2-monument-mitten-butte', count: 1, anchor: 'west', offset: [0, 0], scale: [18.5, 21.0], yawDeg: [-25, 25], embed: 0.20, tint: [0.88, 0.36, 0.20], tintAmt: 0.34 },
            { presetId: 'r2-monument-mitten-butte', count: 1, anchor: 'east', offset: [0, 0], scale: [16.5, 19.5], yawDeg: [145, 205], embed: 0.20, tint: [0.88, 0.36, 0.20], tintAmt: 0.34 },
            { presetId: 'r2-monument-spire-tower',  count: 1, anchor: 'far',  offset: [0, 0], scale: [17.0, 20.5], yawDeg: [-40, 40], embed: 0.20, tint: [0.86, 0.38, 0.22], tintAmt: 0.30 },
            { presetId: 'r2-monument-spire-tower',  count: 3, scale: [12, 17], embed: 0.24, minSlope: 0.0, maxSlope: 0.45, minH: 0.05, maxH: 0.70, minRoadDist: 85 },
            { presetId: 'r2-desert-boulder-scree',  count: 14, scale: [3.2, 6.2], embed: 0.28, minSlope: 0.0, maxSlope: 0.55, minH: 0.02, maxH: 0.60, minRoadDist: 36 }
        ],
        cameras: {
            hero:    { pos: [6, 56, 335],    target: [0, 48, -90] },
            ground:  { pos: [4, 18, 225],    target: [0, 44, -95] },
            aerial:  { pos: [310, 290, 355], target: [0, 32, -20] },
            falloff: { pos: [600, 285, 565], target: [0, 18, 0] }
        }
    },
    {
        index: 7,
        id: 'navajo-dome-lake',
        name: 'Navajo Dome & Desert Lake',
        subtitle: 'Exfoliated salmon sandstone batholith dome rising behind a settled 2.5D desert lake',
        tags: ['Dome', 'Lake', 'River', 'Road'],
        defaultSeed: 7523,
        defaultLighting: 'golden',
        baseLandscape: null,
        fallbackLandform: 'batholith_dome',
        materialTheme: 9,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.46, 0.30, 0.19],
        falloff: { inner: 0.58, outer: 0.95, warp: 0.10 },
        showGrass: true,
        showCalvedRocks: true,
        heroRockId: 'r2-navajo-buttress-dome',
        terrainParams: {
            relief: 142,
            roughness: 0.46,
            strataStrength: 0.84,
            strataFreq: 9.0,
            headwaterFlow: 0.86,
            oasisSpring: true,
            lakeRetention: 0.98,
            windAzimuth: 32,
            windSpeed: 0.58
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Dome Runoff',    steps: 85, params: { rainIntensity: 0.72, erosionStrength: 0.64, headwaterFlow: 0.88, oasisSpring: true, lakeRetention: 0.98, evaporation: 0.12 } },
            { mode: 'thermal',   label: 'Talus Skirt',    steps: 14 },
            { mode: 'water',     label: '2.5D Lake Fill', steps: 42, params: { headwaterFlow: 0.94, oasisSpring: true, lakeRetention: 0.99, evaporation: 0.02, rainIntensity: 0.16 } },
            { mode: 'wind',      label: 'Shore Sand',     steps: 42, params: { windSpeed: 0.62, windSandSupply: 0.54, dryAeolianMode: 0.72, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            const lx = rng.signed() * 24, lz = 72 + rng.signed() * 20;
            const dx = -lx * 0.6, dz = -118 + rng.signed() * 18;
            return {
                roads: [
                    { kind: 'dirt', widthM: 11, points: jitterPts(rng, [[-395, 210], [-145, 205], [75, 215], [275, 165], [405, 65]], 24) }
                ],
                splines: [
                    { mode: 'lake',  width: 215, amount: 34, bankSmooth: 0.52, meander: 0.12, waterSeed: 8.2, points: [[lx - 42, lz], [lx, lz + 14], [lx + 44, lz - 6]] },
                    { mode: 'river', width: 46, amount: 18, bankSmooth: 0.50, meander: 0.18, waterSeed: 3.6, points: [[lx - 85, lz - 15], [lx - 185, lz - 65], [lx - 265, lz - 125]] }
                ],
                landforms: [
                    CreateTerrainLayer('landform_primitive', {
                        name: 'Navajo Batholith Dome Massif', archetype: 'batholith_dome', combine: 'smin',
                        centerX: dx, centerZ: dz, radiusM: 185, heightM: 128, profileCurve: 1.15, detailRoughness: 0.18, blendK: 28,
                        seed: rng.int(100, 9999), falloff: { mode: 'soft', distance: 120, edgeFloor: 0.0 }
                    }),
                    CreateTerrainLayer('landform_primitive', {
                        name: 'West Sandstone Rim', archetype: 'ridges', combine: 'add',
                        centerX: -245, centerZ: -175, radiusM: 150, heightM: 68, ridgeSharpness: 0.58, detailRoughness: 0.24,
                        seed: rng.int(100, 9999), falloff: { mode: 'soft', distance: 110, edgeFloor: 0.0 }
                    }),
                    CreateTerrainLayer('multifractal', {
                        name: 'Canyon Floor & Shore', combine: 'add', amplitude: 18, scale: 0.0046, octaves: 5, seed: rng.int(100, 9999),
                        falloff: { mode: 'soft', distance: 160, edgeFloor: 0.0 }
                    })
                ],
                anchors: { dome: [dx, dz], lake: [lx, lz] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-navajo-buttress-dome',    count: 1, anchor: 'dome', offset: [0, 26], scale: [18.0, 20.5], yawDeg: [-22, 22], embed: 0.28 },
            { presetId: 'r2-granite-boulder-cluster', count: 5, scale: [8, 13], embed: 0.28, minSlope: 0.02, maxSlope: 0.55, minH: 0.08, maxH: 0.72, minRoadDist: 38, minAnchorDist: 105 },
            { presetId: 'r2-red-canyon-wall',         count: 3, scale: [13, 18], embed: 0.28, minSlope: 0.06, maxSlope: 0.70, minH: 0.16, maxH: 0.85, minRoadDist: 55, minAnchorDist: 120 }
        ],
        cameras: {
            hero:    { pos: [18, 74, 275],   target: [0, 62, -95] },
            ground:  { pos: [16, 28, 185],   target: [0, 56, -95] },
            aerial:  { pos: [305, 295, 345], target: [0, 40, -15] },
            falloff: { pos: [600, 285, 560], target: [0, 20, 0] }
        }
    },
    {
        index: 8,
        id: 'tilted-flatiron-ridge',
        name: 'Tilted Flatiron Ridge',
        subtitle: 'Uplifted fault escarpment, dipping Rock 2.0 hogback flatirons, scree & valley road',
        tags: ['Flatirons', 'Fault', 'Talus', 'Road'],
        defaultSeed: 8614,
        defaultLighting: 'golden',
        baseLandscape: 'fault-escarpment',
        fallbackLandform: 'hogback_range',
        materialTheme: 0,
        strataColumnPreset: 'grand-canyon',
        plainAlbedo: [0.32, 0.18, 0.11],
        falloff: { inner: 0.60, outer: 0.96, warp: 0.10 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-flatiron-hogback-row',
        terrainParams: {
            relief: 146,
            roughness: 0.56,
            strataStrength: 0.84,
            strataFreq: 9.0,
            strataDip: 18.0,
            faultWeakness: 0.78,
            rockfallRate: 0.62,
            windAzimuth: 55,
            windSpeed: 0.62
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Fault Gullies',   steps: 78, params: { rainIntensity: 0.70, erosionStrength: 0.68, sedimentCapacity: 0.78, evaporation: 0.34 } },
            { mode: 'thermal',   label: 'Scree Rockfall',  steps: 24 },
            { mode: 'wind',      label: 'Ridge Wind',      steps: 58, params: { windSpeed: 0.68, windSandSupply: 0.56, dryAeolianMode: 0.78, windShiftMode: 0 } }
        ],
        buildFeatures(rng)
        {
            return {
                roads: [
                    { kind: 'asphalt', widthM: 12, points: jitterPts(rng, [[-340, 310], [-145, 225], [25, 165], [215, 105], [395, 25]], 24) }
                ],
                splines: [
                    { mode: 'grade', width: 88, amount: 20, bankSmooth: 0.66, meander: 0.10, points: jitterPts(rng, [[-320, 300], [-130, 215], [25, 160], [205, 100], [380, 25]], 20) }
                ],
                landforms: [
                    CreateTerrainLayer('landform_primitive', {
                        name: 'Uplifted Hogback Ridge', archetype: 'hogback_range', combine: 'add',
                        centerX: 15, centerZ: -65, radiusM: 155, lengthM: 340, heightM: 74, azimuthDeg: -22, detailRoughness: 0.22,
                        seed: rng.int(100, 9999), falloff: { mode: 'soft', distance: 120, edgeFloor: 0.0 }
                    })
                ],
                anchors: { ridge: [10, -55] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-flatiron-hogback-row', count: 1, anchor: 'ridge', offset: [-125, 38], scale: [14.5, 17.0], yawDeg: [-26, -16], embed: 0.26, tint: [0.88, 0.36, 0.20], tintAmt: 0.30 },
            { presetId: 'r2-flatiron-hogback-row', count: 1, anchor: 'ridge', offset: [0, -8],    scale: [16.5, 19.5], yawDeg: [-24, -14], embed: 0.26, tint: [0.88, 0.36, 0.20], tintAmt: 0.30 },
            { presetId: 'r2-flatiron-hogback-row', count: 1, anchor: 'ridge', offset: [132, -52], scale: [14.0, 16.5], yawDeg: [-28, -16], embed: 0.26, tint: [0.88, 0.36, 0.20], tintAmt: 0.30 },
            { presetId: 'r2-red-canyon-wall',      count: 3, scale: [12, 16], embed: 0.28, minSlope: 0.08, maxSlope: 0.72, minH: 0.16, maxH: 0.84, minRoadDist: 65, minAnchorDist: 115 },
            { presetId: 'r2-desert-boulder-scree', count: 12, scale: [3.2, 6.2], embed: 0.28, minSlope: 0.04, maxSlope: 0.62, minH: 0.06, maxH: 0.68, minRoadDist: 30 }
        ],
        cameras: {
            hero:    { pos: [-145, 138, 295], target: [22, 66, -45] },
            ground:  { pos: [-95, 58, 205],   target: [18, 60, -45] },
            aerial:  { pos: [310, 305, 345],  target: [0, 44, 0] },
            falloff: { pos: [600, 290, 560],  target: [0, 24, 0] }
        }
    },
    {
        index: 9,
        id: 'hoodoo-badlands-amphitheater',
        name: 'Hoodoo Badlands Basin',
        subtitle: 'Wind- & rain-eroded badlands bowl, Rock 2.0 Bryce hoodoo colonnades, pool & trail road',
        tags: ['Hoodoos', 'Badlands', 'Lake', 'Wind'],
        defaultSeed: 9731,
        defaultLighting: 'golden',
        baseLandscape: 'badlands-domes',
        fallbackLandform: 'badlands',
        materialTheme: 0,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.38, 0.24, 0.15],
        falloff: { inner: 0.58, outer: 0.95, warp: 0.11 },
        showGrass: false,
        showCalvedRocks: true,
        heroRockId: 'r2-bryce-hoodoo-colonnade',
        terrainParams: {
            relief: 116,
            roughness: 0.66,
            rockHardness: 0.30,
            strataStrength: 0.94,
            strataFreq: 13.0,
            windAzimuth: 62,
            windSpeed: 0.84,
            dryAeolianMode: 0.82
        },
        erosionPhases: [
            { mode: 'hydraulic', label: 'Badlands Rills',  steps: 85, params: { rainIntensity: 0.72, erosionStrength: 0.78, lakeRetention: 0.86, evaporation: 0.22 } },
            { mode: 'thermal',   label: 'Clay Slumping',   steps: 14 },
            { mode: 'wind',      label: 'Wind Scouring',   steps: 88, params: { windSpeed: 0.84, windSandSupply: 0.62, dryAeolianMode: 0.85, windShiftMode: 0 } },
            { mode: 'water',     label: 'Basin Pool',      steps: 24, params: { lakeRetention: 0.94, evaporation: 0.04, rainIntensity: 0.14 } }
        ],
        buildFeatures(rng)
        {
            const bx = rng.signed() * 20, bz = -15 + rng.signed() * 18;
            return {
                roads: [
                    { kind: 'dirt', widthM: 10, points: jitterPts(rng, [[bx - 14, 375], [bx + 8, 195], [bx - 6, 45], [bx + 22, -135], [bx - 20, -345]], 24) }
                ],
                splines: [
                    { mode: 'lake', width: 120, amount: 24, bankSmooth: 0.56, meander: 0.14, waterSeed: 4.0, points: [[bx - 18, bz - 55], [bx + 12, bz - 40]] }
                ],
                landforms: [],
                anchors: { bowl: [bx, bz] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-bryce-hoodoo-colonnade', count: 1, anchor: 'bowl', offset: [-78, -22], scale: [10.5, 12.5], yawDeg: [18, 42], embed: 0.24 },
            { presetId: 'r2-bryce-hoodoo-colonnade', count: 1, anchor: 'bowl', offset: [82, -32],  scale: [10.0, 12.2], yawDeg: [-42, -18], embed: 0.24 },
            { presetId: 'r2-bryce-hoodoo-colonnade', count: 1, anchor: 'bowl', offset: [0, -108],  scale: [11.5, 13.5], yawDeg: [-16, 16], embed: 0.24 },
            { presetId: 'r2-bryce-hoodoo-solo',      count: 10, scale: [6.8, 11.2], embed: 0.26, minSlope: 0.0, maxSlope: 0.54, minH: 0.08, maxH: 0.78, minRoadDist: 34 },
            { presetId: 'r2-yardang-pedestal',       count: 4, scale: [6.5, 9.5], embed: 0.26, minSlope: 0.0, maxSlope: 0.48, minH: 0.08, maxH: 0.74, minRoadDist: 36 }
        ],
        cameras: {
            hero:    { pos: [8, 126, 268],   target: [0, 52, -45] },
            ground:  { pos: [6, 48, 152],    target: [0, 48, -45] },
            aerial:  { pos: [295, 295, 335], target: [0, 38, -10] },
            falloff: { pos: [595, 285, 555], target: [0, 20, 0] }
        }
    },
    {
        index: 10,
        id: 'crescent-dunes-oasis',
        name: 'Crescent Dunes & Oasis',
        subtitle: 'Golden 34° slipface dunes, artesian emerald oasis lagoon, twin razor dike fins & caravan track',
        tags: ['Dunes', 'Oasis', 'Wind', 'Fins'],
        defaultSeed: 1024,
        defaultLighting: 'sunset',
        baseLandscape: 'desert-oasis-erg',
        fallbackLandform: 'barchan_dune',
        materialTheme: 9,
        strataColumnPreset: 'painted-desert',
        plainAlbedo: [0.54, 0.34, 0.16],
        falloff: { inner: 0.58, outer: 0.96, warp: 0.12 },
        showGrass: true,
        showCalvedRocks: false,
        heroRockId: 'r2-razor-dike-fins',
        terrainParams: {
            relief: 132,
            roughness: 0.46,
            windAzimuth: 30,
            windSpeed: 0.90,
            windSandSupply: 1.0,
            dryAeolianMode: 0.96,
            windShiftMode: 0,
            oasisSpring: true,
            headwaterFlow: 0.84,
            lakeRetention: 0.98,
            evaporation: 0.16
        },
        erosionPhases: [
            { mode: 'wind',    label: 'Aeolian Saltation', steps: 125, params: { windSpeed: 0.92, windSandSupply: 1.0, dryAeolianMode: 0.96, windShiftMode: 0, oasisSpring: true, lakeRetention: 0.98 } },
            { mode: 'thermal', label: '34° Slipface',      steps: 10 },
            { mode: 'water',   label: 'Artesian Oasis',    steps: 36,  params: { oasisSpring: true, headwaterFlow: 0.90, lakeRetention: 0.99, evaporation: 0.02, rainIntensity: 0.08 } }
        ],
        buildFeatures(rng)
        {
            return {
                roads: [
                    { kind: 'dirt', widthM: 9, points: jitterPts(rng, [[-380, 275], [-165, 195], [-15, 145], [165, 195], [375, 280]], 26) }
                ],
                splines: [],
                landforms: [],
                anchors: { oasis: [-20, -15] }
            };
        },
        rockSpecs: [
            { presetId: 'r2-razor-dike-fins',  count: 1, anchor: 'oasis', offset: [115, -95], scale: [14.5, 17.5], yawDeg: [-32, -12], embed: 0.28 },
            { presetId: 'r2-razor-dike-fins',  count: 1, anchor: 'oasis', offset: [-145, -135], scale: [11.0, 14.0], yawDeg: [18, 38], embed: 0.30 },
            { presetId: 'r2-yardang-pedestal', count: 4, scale: [7.0, 10.5], embed: 0.28, minSlope: 0.0, maxSlope: 0.36, minH: 0.06, maxH: 0.58, minRoadDist: 42, minAnchorDist: 105 }
        ],
        cameras: {
            hero:    { pos: [-18, 102, 310], target: [8, 34, -30] },
            ground:  { pos: [-45, 42, 185],  target: [15, 28, -25] },
            aerial:  { pos: [305, 290, 345], target: [0, 28, 0] },
            falloff: { pos: [600, 285, 560], target: [0, 18, 0] }
        }
    }
];

export const DESERT_CANYON_MAP = Object.freeze(
    Object.fromEntries(DESERT_CANYON_PRESETS.map(p => [p.id, p]))
);

/**
 * Builds a genuine editable Terrain Studio v2 layer stack for any of the 10 presets
 * so `?desertPreset=<id>&seed=<seed>` opens straight into the full TerrainWorldEditor Outliner.
 */
export function buildEditableTerrainStudioStack(preset, seed, bounds)
{
    const rng = createRng(seed ^ (preset.index * 9973));
    const feats = preset.buildFeatures(rng);
    const cx = bounds.x + bounds.width * 0.5;
    const cz = bounds.z + bounds.depth * 0.5;
    const sx = bounds.width / WORLD_SPAN_M;
    const sz = bounds.depth / WORLD_SPAN_M;
    const mapPt = ([x, z]) => [Math.round(cx + x * sx), Math.round(cz + z * sz)];
    const stack = [];

    if (feats.landforms.length > 0)
    {
        for (const lf of feats.landforms)
        {
            const copy = { ...lf };
            if (Number.isFinite(copy.centerX)) copy.centerX = Math.round(cx + copy.centerX * sx);
            if (Number.isFinite(copy.centerZ)) copy.centerZ = Math.round(cz + copy.centerZ * sz);
            if (Number.isFinite(copy.radiusM)) copy.radiusM = Math.round(copy.radiusM * Math.min(sx, sz));
            if (Number.isFinite(copy.lengthM)) copy.lengthM = Math.round(copy.lengthM * Math.min(sx, sz));
            stack.push(copy);
        }
    }
    else
    {
        stack.push(CreateTerrainLayer('landform_primitive', {
            name: `${preset.name} Base`,
            archetype: preset.fallbackLandform || 'canyons',
            coverageMode: 'full_terrain',
            combine: 'replace',
            heightM: preset.terrainParams.relief || 135,
            seed,
            falloff: { mode: 'soft', distance: Math.round(Math.min(bounds.width, bounds.depth) * 0.22), edgeFloor: 0.0 }
        }));
    }

    for (const sp of feats.splines)
    {
        stack.push(CreateTerrainLayer('spline', {
            name: `Spline · ${sp.mode}`,
            splineMode: sp.mode,
            width: Math.round(sp.width * Math.min(sx, sz)),
            amount: sp.amount,
            bankSmooth: sp.bankSmooth,
            meander: sp.meander,
            seed: rng.int(100, 9999),
            falloff: { mode: 'soft', distance: 90, edgeFloor: 0.0 },
            points: sp.points.map(mapPt)
        }));
    }
    for (const rd of feats.roads)
    {
        stack.push(CreateTerrainLayer('spline', {
            name: rd.kind === 'asphalt' ? 'Desert Highway (Road)' : 'Desert Track (Road)',
            splineMode: 'road',
            width: Math.round(rd.widthM * 1.45 * Math.min(sx, sz)),
            amount: 8,
            bankSmooth: 0.72,
            meander: 0.02,
            seed: rng.int(100, 9999),
            falloff: { mode: 'none', distance: 60, edgeFloor: 1.0 },
            points: rd.points.map(mapPt)
        }));
    }

    stack.push(CreateTerrainLayer('stratigraphic-beds', {
        name: 'Stratigraphic Column',
        strataColumnEnabled: true,
        strataColumnPreset: preset.strataColumnPreset || 'grand-canyon',
        strataStrength: preset.terrainParams.strataStrength ?? 0.86,
        strataFreq: preset.terrainParams.strataFreq ?? 10.0,
        strataDip: preset.terrainParams.strataDip ?? 4.0
    }));
    const hasHyd = preset.erosionPhases.some(p => p.mode === 'hydraulic' || p.mode === 'water');
    const hasWind = preset.erosionPhases.some(p => p.mode === 'wind');
    const hasThm = preset.erosionPhases.some(p => p.mode === 'thermal');
    if (hasHyd)
    {
        stack.push(CreateTerrainLayer('sim-hydraulic', {
            name: 'Rain & 2.5D Hydraulic Erosion',
            headwaterFlow: preset.terrainParams.headwaterFlow ?? 0.68,
            lakeRetention: preset.terrainParams.lakeRetention ?? 0.62,
            enabled: true
        }));
    }
    if (hasThm)
    {
        stack.push(CreateTerrainLayer('sim-thermal-fracture', {
            name: 'Thermal Talus & Rockfall',
            enabled: true
        }));
    }
    if (hasWind)
    {
        stack.push(CreateTerrainLayer('sim-wind', {
            name: 'Wind & Aeolian Saltation',
            windAzimuth: preset.terrainParams.windAzimuth ?? 34,
            windSpeed: preset.terrainParams.windSpeed ?? 0.84,
            windSandSupply: preset.terrainParams.windSandSupply ?? 0.88,
            dryAeolianMode: preset.terrainParams.dryAeolianMode ?? 1.0,
            windShiftMode: 0,
            emitterMode: 'aeolian-wind',
            enabled: !hasHyd
        }));
    }
    return stack;
}
