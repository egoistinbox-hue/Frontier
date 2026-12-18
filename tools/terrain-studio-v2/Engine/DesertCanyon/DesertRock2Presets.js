/*==========================================================================================================================================
                                        DESERT CANYON — ROCK FORMATION 2.0 DOCUMENT PRESETS
   100% genuine RockFormationStackEngine (Rock 2.0) Pure-SDF assemblies: cliff blocks, spline arch spans, natural bridges, Bryce hoodoos,
   organ-pipe spires, hogback flatirons, volcanic dike razor fins, exfoliation batholith domes, Mohr-Coulomb conjugate & jigsaw split faults,
   and SDF weathering stacks (strata cross-bedding, thermal crazing, Voronoi cracks, onion-skin exfoliation, Al-Naslaa tafoni/salt undercut).
   Every assembly is seeded and ready for Rock2RealtimeSimulator sparse-SDF wind & rain erosion and QEF Dual Contouring.
==========================================================================================================================================*/

import {
    createDefaultRock2Document,
    createRock2Layer,
    createRock2Generator,
    buildRock2SplinePresetKnots
} from '../RockCliff/RockFormationStackEngine.js';
import {
    buildRock2WeatheringPresetLayers,
    createRock2WeatheringLayer,
    createDefaultRock2WeatheringSim,
    getRock2WeatheringPreset,
    stepRock2WeatheringSimulation
} from '../RockCliff/RockWeatheringStackEngine.js';
import { createRock2SimulationLayer } from '../RockCliff/RockSimulationStackEngine.js';
import { createRng } from '../Simulation/Prng.js';

function applyWeathering(doc, fullPresetId, mode = 'basic', seed = 1001, strataOverrides = {})
{
    if (mode === 'plain' || fullPresetId === 'plain')
    {
        doc.weatheringPresetId = 'plain';
        doc.weatheringStack = [];
        doc.weatheringSim = createDefaultRock2WeatheringSim({ exposureYears: 0 });
        return;
    }
    if (mode === 'basic')
    {
        // Fast single-layer Rock 2.0 sedimentary strata & natural patina weathering
        doc.weatheringPresetId = 'basic_weathering';
        doc.weatheringStack = [
            createRock2WeatheringLayer('basic_weathering', {
                name: 'Sandstone Strata & Patina',
                seed: (seed ^ 0x51f) & 0xffff,
                strength: strataOverrides.strength ?? 0.62,
                strataStrength: strataOverrides.strataStrength ?? 0.72,
                strataFreq: strataOverrides.strataFreq ?? 5.6,
                cragRoughness: strataOverrides.cragRoughness ?? 0.36,
                microGrain: strataOverrides.microGrain ?? 0.18,
                edgeSoften: strataOverrides.edgeSoften ?? 0.18,
                strataTiltDeg: strataOverrides.strataTiltDeg ?? 5,
                patinaStrength: strataOverrides.patinaStrength ?? 0.48
            })
        ];
        doc.weatheringSim = createDefaultRock2WeatheringSim({
            climate: strataOverrides.climate || 'desert_thermal',
            exposureYears: strataOverrides.exposureYears ?? 420
        });
        stepRock2WeatheringSimulation(doc.weatheringSim, 0);
        return;
    }
    const wp = getRock2WeatheringPreset(fullPresetId || 'al_naslaa_desert');
    doc.weatheringPresetId = wp.id;
    doc.weatheringStack = buildRock2WeatheringPresetLayers(wp.id);
    doc.weatheringSim = createDefaultRock2WeatheringSim({
        climate: wp.climate || 'desert_thermal',
        ...(wp.simOverrides || {})
    });
    stepRock2WeatheringSimulation(doc.weatheringSim, 0);
}

function makeDoc(id, name, seed, layers, fullWeathering, mode, strataOverrides, simOverrides = {})
{
    const doc = createDefaultRock2Document('stack-big-boulder');
    doc.name = name;
    doc.starterId = id;
    doc.meshResolution = 76;
    doc.layers = layers;
    applyWeathering(doc, fullWeathering, mode, seed, strataOverrides);
    const wind = createRock2SimulationLayer('wind-erosion', {
        enabled: true,
        seed: (seed * 17 + 31) | 0,
        windSpeed: 0.94,
        windErosionRate: 0.88,
        windAbrasion: 0.92,
        windDeflation: 0.68,
        abrasionRate: 1.45,
        undercutStrength: 0.90,
        fluteStrength: 1.15,
        strataStrength: strataOverrides?.strataStrength ?? 0.76,
        strataFreq: strataOverrides?.strataFreq ?? 6.2,
        rockHardness: strataOverrides?.rockHardness ?? 0.44,
        ...(simOverrides.wind || {})
    });
    const hyd = createRock2SimulationLayer('hydraulic-erosion', {
        enabled: true,
        seed: (seed * 29 + 73) | 0,
        rainIntensity: 0.86,
        erosionStrength: 0.82,
        erosionRate: 1.20,
        rillStrength: 0.98,
        rockHardness: strataOverrides?.rockHardness ?? 0.44,
        ...(simOverrides.hydraulic || {})
    });
    doc.simulationStack = [hyd, wind];
    return doc;
}

export const DESERT_ROCK2_CATALOG = [
    {
        id: 'r2-double-sandstone-arch',
        label: 'Double Sandstone Arch',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 64,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x104);
            const span1 = 11.4 + rng.range(-0.4, 0.5);
            const span2 = 9.0 + rng.range(-0.4, 0.4);
            const rot2 = rng.range(20, 28) * (rng.float() < 0.5 ? 1 : -1);
            const knots1 = buildRock2SplinePresetKnots('cathedral_arch', span1, 1.0);
            const knots2 = buildRock2SplinePresetKnots('desert_arch', span2, 0.95);
            for (const k of knots1) k.y *= 1.28;
            const rad = (rot2 * Math.PI) / 180;
            const c = Math.cos(rad), s = Math.sin(rad);
            for (const k of knots2)
            {
                const rx = k.x * c - k.z * s - 0.9;
                const rz = k.x * s + k.z * c - 2.6;
                k.x = rx; k.z = rz; k.y *= 0.92;
            }
            return makeDoc(this.id, 'Twin Sandstone Arch (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Primary Cathedral Arch Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 11,
                    width: 2.15, height: 1.55, length: 2.05,
                    cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.12, facetCount: 14,
                    generator: createRock2Generator('spline', {
                        seed: seed + 19,
                        splineMode: 'arch_span',
                        splinePreset: 'cathedral_arch',
                        knots: knots1,
                        count: 16,
                        archPierFlare: 0.48,
                        archCrownThin: 0.24,
                        archBeddingBlend: 0.62,
                        archButtress: 0.52,
                        archExtrados: 0.38,
                        shapeVariety: 0.38,
                        intraBlend: 0.62,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('cliff_block', {
                    name: 'Secondary Intertwined Arch Span',
                    combineMode: 'smooth_union',
                    blendRadius: 0.46,
                    stoneTone: 'redSlate',
                    seed: seed + 47,
                    width: 1.85, height: 1.40, length: 1.75,
                    cliffProfile: 'vertical', roundness: 0.14, batterTaper: 0.10, facetCount: 12,
                    generator: createRock2Generator('spline', {
                        seed: seed + 53,
                        splineMode: 'arch_span',
                        splinePreset: 'desert_arch',
                        knots: knots2,
                        count: 14,
                        archPierFlare: 0.42,
                        archCrownThin: 0.26,
                        archBeddingBlend: 0.56,
                        archButtress: 0.46,
                        archExtrados: 0.34,
                        shapeVariety: 0.36,
                        intraBlend: 0.60,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.78, strataFreq: 6.4, strataTiltDeg: 4 });
        }
    },
    {
        id: 'r2-natural-stone-bridge',
        label: 'Natural Canyon Bridge',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 76,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x208);
            const span = 10.6 + rng.range(-0.6, 0.8);
            return makeDoc(this.id, 'Natural Slot-Canyon Bridge (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Navajo Sandstone Bridge Deck',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 23,
                    width: 2.25, height: 1.55, length: 2.55,
                    cliffProfile: 'mesa', roundness: 0.16, batterTaper: 0.12, facetCount: 12,
                    generator: createRock2Generator('spline', {
                        seed: seed + 29,
                        splineMode: 'arch_span',
                        splinePreset: 'natural_bridge',
                        knots: buildRock2SplinePresetKnots('natural_bridge', span, 1.2),
                        count: 14,
                        archPierFlare: 0.62,
                        archCrownThin: 0.28,
                        archBeddingBlend: 0.62,
                        archButtress: 0.66,
                        archExtrados: 0.22,
                        shapeVariety: 0.55,
                        intraBlend: 0.48,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.84, strataFreq: 6.8, strataTiltDeg: 2 });
        }
    },
    {
        id: 'r2-slot-overhang-cliff',
        label: 'Overhanging Slot Cliff',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x20c);
            return makeDoc(this.id, 'Overhanging Slot Canyon Wall (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Curved Overhanging Headwall',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 31,
                    width: 3.3, height: 7.4, length: 2.9,
                    cliffProfile: 'overhang', roundness: 0.12, overhangLean: 0.38, basalUndercut: 0.36, batterTaper: 0.08,
                    generator: createRock2Generator('spline', {
                        seed: seed + 37,
                        splinePreset: 'arc',
                        knots: buildRock2SplinePresetKnots('arc', 9.8, 1.5),
                        count: 5,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.58,
                        heightVariation: 0.12,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('smooth_rock', {
                    name: 'Basal Fluvial Alcove Cut',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.48,
                    stoneTone: 'redSlate',
                    seed: seed + 41,
                    posX: rng.signed() * 0.6, posY: 1.4, posZ: 1.35,
                    width: 5.4, height: 2.8, length: 2.6, roundness: 0.56
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 7.4, strataTiltDeg: 3, rockHardness: 0.44 });
        }
    },
    {
        id: 'r2-red-canyon-wall',
        label: 'Faulted Canyon Escarpment',
        fullWeathering: 'basic_weathering',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x101);
            return makeDoc(this.id, 'Stratified Canyon Escarpment (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Wingate Sandstone Escarpment Core',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 61,
                    width: 6.4, height: 5.8 + rng.range(-0.4, 0.7), length: 3.8,
                    cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.18, prowWedge: 0.24, flatBottom: 0.94
                }),
                createRock2Layer('cliff_block', {
                    name: 'Left Stepped Buttress Rib',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.28,
                    stoneTone: 'redSlate',
                    seed: seed + 67,
                    posX: -2.0, posY: -0.2, posZ: 0.55, yawDeg: -12,
                    width: 3.0, height: 5.1, length: 2.9,
                    cliffProfile: 'mesa', roundness: 0.15, batterTaper: 0.22, flatBottom: 0.94
                }),
                createRock2Layer('cliff_block', {
                    name: 'Right Recessed Caprock Tier',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.26,
                    stoneTone: 'redSlate',
                    seed: seed + 73,
                    posX: 1.9, posY: 0.45, posZ: -0.35, yawDeg: 10,
                    width: 3.2, height: 6.0, length: 3.1,
                    cliffProfile: 'rampart', roundness: 0.13, batterTaper: 0.14, flatBottom: 0.94
                })
            ], this.fullWeathering, mode, { strataStrength: 0.86, strataFreq: 7.2, strataTiltDeg: 3, rockHardness: 0.48 });
        }
    },
    {
        id: 'r2-monument-mitten-butte',
        label: 'Monument Valley Butte',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x601);
            const flip = rng.float() < 0.5 ? 1 : -1;
            return makeDoc(this.id, 'Monument Valley Mitten Butte (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'De Chelly Mesa Core',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 71,
                    posX: -0.7 * flip, posY: 0.0, posZ: 0.0,
                    width: 4.8, height: 7.4 + rng.range(-0.5, 0.9), length: 3.6,
                    cliffProfile: 'mesa', roundness: 0.11, batterTaper: 0.26, facetCount: 14, flatBottom: 0.96
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Mitten Thumb Spire',
                    combineMode: 'smooth_union',
                    blendRadius: 0.42,
                    stoneTone: 'redSlate',
                    seed: seed + 79,
                    posX: 2.25 * flip, posY: 0.0, posZ: 0.25,
                    width: 2.05, height: 6.2 + rng.range(-0.4, 0.7), length: 1.90,
                    spireStyle: 'butte', buttressRibs: 3, fluteDepth: 0.18, taper: 0.24, flatCap: 0.62, roundness: 0.10
                }),
                createRock2Layer('cliff_block', {
                    name: 'Stepped Talus Plinth',
                    combineMode: 'smooth_union',
                    blendRadius: 0.55,
                    stoneTone: 'bryceCoral',
                    seed: seed + 83,
                    posX: 0.1 * flip, posY: 0.0, posZ: 0.0,
                    width: 6.8, height: 2.8, length: 4.9,
                    cliffProfile: 'rampart', roundness: 0.22, batterTaper: 0.48, flatBottom: 0.98
                }),
                createRock2Layer('split_fault', {
                    name: 'Vertical Joint Fracture',
                    splitMode: 'single_plane',
                    originX: 0.8 * flip, originY: 3.2, originZ: 0.0,
                    strikeYawDeg: 14 * flip, dipPitchDeg: 84,
                    macroWavinessAmp: 0.12, macroWavelength: 2.6,
                    microJaggednessAmp: 0.035, microFrequency: 3.2, octaves: 3,
                    crackGapWidth: 0.05, lipChamfer: 0.035, normalHeave: 0.08, dipSlip: 0.14,
                    seed: seed + 89
                })
            ], this.fullWeathering, mode, { strataStrength: 0.86, strataFreq: 7.2, strataTiltDeg: 2, rockHardness: 0.58 });
        }
    },
    {
        id: 'r2-monument-spire-tower',
        label: 'Cathedral Butte Spire',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x609);
            return makeDoc(this.id, 'Monument Wall Monolith Cluster (Rock 2.0)', seed, [
                createRock2Layer('spire_pinnacle', {
                    name: 'Primary Vertical Monolith Tower',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 97,
                    width: 3.1, height: 8.8 + rng.range(-0.4, 0.7), length: 2.8,
                    spireStyle: 'cathedral_organ', buttressRibs: 4, fluteDepth: 0.28, taper: 0.18, flatCap: 0.56, roundness: 0.09
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Companion Sentinel Tower',
                    combineMode: 'smooth_union',
                    blendRadius: 0.42,
                    stoneTone: 'redSlate',
                    seed: seed + 101,
                    posX: 2.15, posY: 0.0, posZ: -0.55,
                    width: 2.25, height: 7.4 + rng.range(-0.4, 0.6), length: 2.15,
                    spireStyle: 'butte', buttressRibs: 3, fluteDepth: 0.22, taper: 0.16, flatCap: 0.62, roundness: 0.09
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Flank Fluted Pillar',
                    combineMode: 'smooth_union',
                    blendRadius: 0.36,
                    stoneTone: 'redSlate',
                    seed: seed + 103,
                    posX: -1.95, posY: 0.0, posZ: 0.40,
                    width: 1.95, height: 6.4, length: 1.90,
                    spireStyle: 'butte', buttressRibs: 3, fluteDepth: 0.22, taper: 0.22, flatCap: 0.48, roundness: 0.09
                })
            ], this.fullWeathering, mode, { strataStrength: 0.86, strataFreq: 7.6, strataTiltDeg: 1 });
        }
    },
    {
        id: 'r2-tassili-mesa-castle',
        label: 'Tassili Jointed Mesa',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x502);
            return makeDoc(this.id, 'Tassili Varnished Mesa Castle (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Tassili Sandstone Tower Block',
                    combineMode: 'union',
                    stoneTone: 'basalt',
                    seed: seed + 107,
                    width: 6.4, height: 4.2 + rng.range(-0.3, 0.5), length: 4.8,
                    cliffProfile: 'mesa', roundness: 0.12, basalUndercut: 0.28, batterTaper: 0.18, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Wind-Undercut Buttress',
                    combineMode: 'smooth_union',
                    blendRadius: 0.34,
                    stoneTone: 'basalt',
                    seed: seed + 109,
                    posX: 2.35, posY: 0.0, posZ: -0.55, yawDeg: 26,
                    width: 2.6, height: 3.9, length: 2.8,
                    cliffProfile: 'yardang_fin', roundness: 0.15, basalUndercut: 0.34
                }),
                createRock2Layer('split_fault', {
                    name: 'Tassili Orthogonal Joint Split',
                    splitMode: 'conjugate_pair',
                    originX: 0.0, originY: 2.1, originZ: 0.0,
                    strikeYawDeg: rng.range(-25, 25), dipPitchDeg: 84, conjugateAngleDeg: 78,
                    planeCount: 2, spacing: 2.2, crackGapWidth: 0.06, lipChamfer: 0.04,
                    macroWavinessAmp: 0.10, macroWavelength: 2.8, microJaggednessAmp: 0.03,
                    normalHeave: 0.09, dipSlip: 0.12, seed: seed + 113
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 7.8, strataTiltDeg: 1, rockHardness: 0.46 });
        }
    },
    {
        id: 'r2-navajo-buttress-dome',
        label: 'Capitol Monolith Dome',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x703);
            return makeDoc(this.id, 'Capitol Sandstone Monolith Dome (Rock 2.0)', seed, [
                createRock2Layer('spire_pinnacle', {
                    name: 'Primary Craggy Monolith Crown',
                    combineMode: 'union',
                    stoneTone: 'bryceCoral',
                    seed: seed + 127,
                    width: 5.4, height: 8.6 + rng.range(-0.4, 0.6), length: 4.8,
                    spireStyle: 'butte', buttressRibs: 5, fluteDepth: 0.24, taper: 0.54, flatCap: 0.26, roundness: 0.11
                }),
                createRock2Layer('cliff_block', {
                    name: 'West Stepped Buttress Flank',
                    combineMode: 'smooth_union',
                    blendRadius: 0.52,
                    stoneTone: 'bryceCoral',
                    seed: seed + 131,
                    posX: -2.4, posY: 0.0, posZ: 0.65, yawDeg: -14,
                    width: 3.6, height: 5.8, length: 3.4,
                    cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.34, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'East Stepped Buttress Shoulder',
                    combineMode: 'smooth_union',
                    blendRadius: 0.50,
                    stoneTone: 'bryceCoral',
                    seed: seed + 137,
                    posX: 2.55, posY: 0.0, posZ: -0.45, yawDeg: 18,
                    width: 3.4, height: 5.2, length: 3.2,
                    cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.36, flatBottom: 0.96
                }),
                createRock2Layer('split_fault', {
                    name: 'Monolith Vertical Cleavage',
                    splitMode: 'single_plane',
                    originX: -0.35, originY: 3.6, originZ: 0.0,
                    strikeYawDeg: 12, dipPitchDeg: 82,
                    macroWavinessAmp: 0.14, macroWavelength: 2.8, microJaggednessAmp: 0.04,
                    crackGapWidth: 0.055, lipChamfer: 0.04, normalHeave: 0.10, dipSlip: 0.18,
                    seed: seed + 141
                })
            ], this.fullWeathering, mode, {
                strataStrength: 0.84, strataFreq: 6.8, strataTiltDeg: 4,
                cragRoughness: 0.38, edgeSoften: 0.14, rockHardness: 0.52
            });
        }
    },
    {
        id: 'r2-granite-dome-tor',
        label: 'Granite Batholith Tor',
        fullWeathering: 'cracked_monolith',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x301);
            return makeDoc(this.id, 'Granite Batholith Tor (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Corestone Granite Outcrop',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 139,
                    width: 5.6, height: 4.4 + rng.range(-0.3, 0.5), length: 4.8,
                    cliffProfile: 'rampart', roundness: 0.18, batterTaper: 0.34, facetCount: 14, flatBottom: 0.96
                }),
                createRock2Layer('big_boulder', {
                    name: 'Perched Tor Block',
                    combineMode: 'smooth_union',
                    blendRadius: 0.34,
                    stoneTone: 'sandstone',
                    seed: seed + 149,
                    posX: 2.1, posY: 0.0, posZ: 1.0, yawDeg: 28,
                    width: 3.2, height: 3.4, length: 2.9,
                    boulderStyle: 'subrounded', facetCount: 12, roundness: 0.30, flatBottom: 0.92
                }),
                createRock2Layer('split_fault', {
                    name: 'Jigsaw Unloading Crack',
                    splitMode: 'single_plane',
                    originX: 0.2, originY: 2.2, originZ: 0.0,
                    strikeYawDeg: 24 + rng.signed() * 20, dipPitchDeg: 66 + rng.signed() * 8,
                    macroWavinessAmp: 0.22, macroWavelength: 2.3,
                    microJaggednessAmp: 0.045, microFrequency: 3.0, octaves: 3,
                    crackGapWidth: 0.075, lipChamfer: 0.055, normalHeave: 0.22, strikeSlip: 0.30, hingeTiltDeg: 6.5,
                    seed: seed + 151
                })
            ], this.fullWeathering, mode, {
                strataStrength: 0.16, cragRoughness: 0.32, edgeSoften: 0.26, climate: 'arid_exfoliation'
            });
        }
    },
    {
        id: 'r2-granite-boulder-cluster',
        label: 'Split Granite Monolith',
        fullWeathering: 'cracked_monolith',
        defaultRes: 70,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x308);
            return makeDoc(this.id, 'Cleaved Granite Monolith (Rock 2.0)', seed, [
                createRock2Layer('big_boulder', {
                    name: 'Joshua Tree Granite Monolith',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 157,
                    width: 4.8, height: 4.2 + rng.range(-0.4, 0.6), length: 4.2,
                    boulderStyle: 'subrounded', facetCount: 14, roundness: 0.28, angularity: 0.24, taper: 0.14, flatBottom: 0.90
                }),
                createRock2Layer('split_fault', {
                    name: 'Inclined Jigsaw Split Fault',
                    splitMode: 'single_plane',
                    originX: rng.signed() * 0.25, originY: 1.85, originZ: 0.0,
                    strikeYawDeg: 22 + rng.signed() * 35, dipPitchDeg: 68 + rng.signed() * 10,
                    macroWavinessAmp: 0.20, macroWavelength: 2.2,
                    microJaggednessAmp: 0.05, microFrequency: 3.3, octaves: 3,
                    crackGapWidth: 0.08, lipChamfer: 0.05, normalHeave: 0.24, strikeSlip: 0.36, dipSlip: 0.28, hingeTiltDeg: 8.0,
                    seed: seed + 163
                })
            ], this.fullWeathering, mode, { strataStrength: 0.18, cragRoughness: 0.42, edgeSoften: 0.20 });
        }
    },
    {
        id: 'r2-flatiron-hogback-row',
        label: 'Tilted Flatiron Hogbacks',
        fullWeathering: 'cracked_monolith',
        defaultRes: 74,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x802);
            const dip = 32 + rng.range(-4, 6);
            return makeDoc(this.id, 'Tilted Flatiron Ridge (Rock 2.0)', seed, [
                createRock2Layer('linear_dike', {
                    name: 'Primary Red Rocks Flatiron Slab',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 167,
                    width: 8.8, height: 6.2 + rng.range(-0.4, 0.7), length: 2.4,
                    linearStyle: 'hogback_flatiron',
                    dipTiltDeg: dip,
                    crestSharpness: 0.72,
                    spineSegments: 3,
                    crestUndulation: 0.30,
                    wallTaper: 0.36,
                    strikeBow: 0.08,
                    roundness: 0.10
                }),
                createRock2Layer('linear_dike', {
                    name: 'Parallel Echelon Hogback Fins',
                    combineMode: 'smooth_union',
                    blendRadius: 0.26,
                    stoneTone: 'bryceCoral',
                    seed: seed + 173,
                    posX: 0.5, posY: 0.0, posZ: 2.2,
                    width: 7.4, height: 4.1, length: 1.85,
                    linearStyle: 'hogback_flatiron',
                    dipTiltDeg: dip + 4,
                    crestSharpness: 0.68,
                    spineSegments: 3,
                    crestUndulation: 0.26,
                    wallTaper: 0.30,
                    roundness: 0.12
                })
            ], this.fullWeathering, mode, { strataStrength: 0.76, strataFreq: 5.8, strataTiltDeg: dip });
        }
    },
    {
        id: 'r2-bryce-hoodoo-colonnade',
        label: 'Bryce Hoodoo Colonnade',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 58,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Bryce Hoodoo Colonnade (Rock 2.0)', seed, [
                createRock2Layer('hoodoo_column', {
                    name: 'Claron Formation Hoodoo Wall',
                    combineMode: 'union',
                    stoneTone: 'limestone',
                    seed: seed + 179,
                    width: 2.15, height: 6.8, length: 2.0,
                    hoodooStyle: 'bulb_cap',
                    ringCount: 5, ringSwell: 0.24, neckPinch: 0.38, capSize: 1.16, basalApron: 0.48,
                    generator: createRock2Generator('spline', {
                        seed: seed + 181,
                        splinePreset: 'arc',
                        knots: buildRock2SplinePresetKnots('arc', 8.0, 1.6),
                        count: 4,
                        alignToTangent: 1,
                        spacingJitter: 0.14,
                        shapeVariety: 0.85,
                        heightVariation: 0.22,
                        scaleVariation: 0.14,
                        intraBlend: 0.28,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Cathedral Sentinel Spire',
                    combineMode: 'smooth_union',
                    blendRadius: 0.28,
                    stoneTone: 'limestone',
                    seed: seed + 191,
                    posX: 0.0, posY: 0.0, posZ: -1.5,
                    width: 2.2, height: 7.2, length: 2.0,
                    spireStyle: 'cathedral_organ', buttressRibs: 3, fluteDepth: 0.20, taper: 0.56, roundness: 0.13
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 8.6, strataTiltDeg: 1, rockHardness: 0.36 });
        }
    },
    {
        id: 'r2-bryce-hoodoo-solo',
        label: 'Totem Hoodoo & Caprock',
        fullWeathering: 'basic_weathering',
        defaultRes: 70,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x905);
            const styles = ['bulb_cap', 'turret', 'totem', 'fin_spire'];
            const st = styles[rng.int(0, styles.length - 1)];
            return makeDoc(this.id, 'Totem Hoodoo Cluster (Rock 2.0)', seed, [
                createRock2Layer('hoodoo_column', {
                    name: 'Hero Totem Hoodoo',
                    combineMode: 'union',
                    stoneTone: 'bryceCoral',
                    seed: seed + 193,
                    width: 2.2, height: 6.8 + rng.range(-0.5, 0.8), length: 2.1,
                    hoodooStyle: st,
                    ringCount: 6, ringSwell: 0.28, neckPinch: 0.44, capSize: 1.24, basalApron: 0.48
                }),
                createRock2Layer('pedestal_rock', {
                    name: 'Limestone Caprock Pedestal',
                    combineMode: 'smooth_union',
                    blendRadius: 0.30,
                    stoneTone: 'limestone',
                    seed: seed + 197,
                    posX: 2.2, posY: 0.0, posZ: 0.4,
                    width: 2.5, height: 4.8, length: 2.3,
                    pedestalStyle: 'caprock_table', stemHeightRatio: 0.52, neckWidth: 0.36, capOverhang: 1.26, plinthFlare: 0.46
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 8.4, strataTiltDeg: 1, rockHardness: 0.38 });
        }
    },
    {
        id: 'r2-razor-dike-fins',
        label: 'Twin Razor Dike Fins',
        fullWeathering: 'cracked_monolith',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0xa04);
            // Matches Ref 10: compact craggy fin leaning LEFT + towering sharp triangular spire fin leaning RIGHT
            return makeDoc(this.id, 'Twin Opposite-Tilted Razor Fins (Rock 2.0)', seed, [
                createRock2Layer('spire_pinnacle', {
                    name: 'Right Towering Razor Monolith Fin',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 199,
                    posX: 3.1, posY: -0.3, posZ: -0.2,
                    yawDeg: -12, rollDeg: -16 + rng.range(-3, 3),
                    width: 4.4, height: 9.2 + rng.range(-0.4, 0.7), length: 2.2,
                    spireStyle: 'needle', buttressRibs: 3, fluteDepth: 0.22, taper: 0.82, flatCap: 0.08, roundness: 0.07
                }),
                createRock2Layer('cliff_block', {
                    name: 'Left Leaning Craggy Fin',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 211,
                    posX: -3.2, posY: -0.2, posZ: 0.5,
                    yawDeg: 18, rollDeg: 28 + rng.range(-4, 4),
                    width: 3.4, height: 5.4 + rng.range(-0.3, 0.5), length: 2.6,
                    cliffProfile: 'yardang_fin', roundness: 0.09, batterTaper: 0.42, prowWedge: 0.48, flatBottom: 0.90
                }),
                createRock2Layer('split_fault', {
                    name: 'Tilted Bedding Fracture',
                    splitMode: 'conjugate_pair',
                    originX: 0.0, originY: 2.6, originZ: 0.0,
                    strikeYawDeg: 8, dipPitchDeg: 66, conjugateAngleDeg: 54,
                    planeCount: 3, spacing: 2.4, crackGapWidth: 0.055, lipChamfer: 0.04,
                    macroWavinessAmp: 0.14, macroWavelength: 2.6, microJaggednessAmp: 0.04,
                    normalHeave: 0.09, dipSlip: 0.15, seed: seed + 217
                })
            ], this.fullWeathering, mode, { strataStrength: 0.68, strataFreq: 6.4, strataTiltDeg: 24, cragRoughness: 0.48, edgeSoften: 0.08, rockHardness: 0.64 });
        }
    },
    {
        id: 'r2-yardang-pedestal',
        label: 'Yardang & Balanced Pedestal',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 70,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Balanced Pedestal & Yardang Fin (Rock 2.0)', seed, [
                createRock2Layer('pedestal_rock', {
                    name: 'Wind-Undercut Mushroom Caprock',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 223,
                    posX: -1.35, posY: 0.0, posZ: 0.2,
                    width: 3.4, height: 5.2, length: 3.2,
                    pedestalStyle: 'desert_mushroom',
                    stemHeightRatio: 0.48, neckWidth: 0.34, capOverhang: 1.28, capTiltDeg: 10, plinthFlare: 0.44
                }),
                createRock2Layer('cliff_block', {
                    name: 'Streamlined Yardang Prow',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 227,
                    posX: 2.35, posY: 0.0, posZ: -0.65, yawDeg: -18,
                    width: 2.1, height: 3.5, length: 4.4,
                    cliffProfile: 'yardang_fin',
                    basalUndercut: 0.36, overhangLean: 0.24, roundness: 0.14
                })
            ], this.fullWeathering, mode, { strataStrength: 0.80, strataFreq: 6.6, rockHardness: 0.42 });
        }
    },
    {
        id: 'r2-desert-boulder-scree',
        label: 'Fractured Scree Boulders',
        fullWeathering: 'basic_weathering',
        defaultRes: 64,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Desert Talus Scree Cluster (Rock 2.0)', seed, [
                createRock2Layer('big_boulder', {
                    name: 'Primary Angular Talus Block',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 229,
                    width: 3.4, height: 2.2, length: 2.9,
                    boulderStyle: 'angular', facetCount: 11, roundness: 0.18, angularity: 0.28, flatBottom: 0.90
                }),
                createRock2Layer('small_rock', {
                    name: 'Surrounding Scree Clasts',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 233,
                    width: 1.45, height: 0.95, length: 1.25,
                    clastStyle: 'angular', facetCount: 8, roundness: 0.20, flatBottom: 0.86,
                    generator: createRock2Generator('array', {
                        seed: seed + 239,
                        arrayMode: 'radial',
                        radialCount: 4,
                        ringRadius: 2.45,
                        arcAngleDeg: 310,
                        spacingJitter: 0.32,
                        posJitter: 0.25,
                        scaleVariation: 0.36,
                        yawJitterDeg: 180,
                        shapeVariety: 0.82,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.38, cragRoughness: 0.40 });
        }
    },

    /*--------------------------------------------------------------------------------------------------------------------------------------
      TERRAIN 11 · S-BEND CATHEDRAL CANYON (ZION / BIG BEND) — BESPOKE ROCK FORMATION 2.0 ASSEMBLIES
      Authored specifically to embed directly into Terrain 11's bedrock heightfield and simulate together with the terrain as ONE unified
      GpuErosionEngine5079 simulation (also directly editable standalone inside Rock Formation 2.0 Studio!).
    --------------------------------------------------------------------------------------------------------------------------------------*/
    {
        id: 'r2-zion-cathedral-monolith',
        label: 'Zion Cathedral Monolith Fin',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 64,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1101);
            return makeDoc(this.id, 'Zion Cathedral Monolith Fin (Rock 2.0)', seed, [
                // Broad stepped basal sandstone pedestal fusing monolith into the S-bend valley floor
                createRock2Layer('cliff_block', {
                    name: 'Stepped Basal Pedestal Tier',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 11,
                    posX: 0.0, posY: -0.2, posZ: 0.2,
                    width: 7.4, height: 3.1, length: 10.6,
                    cliffProfile: 'mesa', facetCount: 12, roundness: 0.16, batterTaper: 0.36, flatBottom: 0.96
                }),
                // Mid terraced sandstone bench stepping inward
                createRock2Layer('cliff_block', {
                    name: 'Mid Stratified Bench Tier',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.28,
                    stoneTone: 'redSlate',
                    seed: seed + 17,
                    posX: -0.05, posY: 0.6, posZ: -0.15,
                    width: 6.0, height: 5.4, length: 8.6,
                    cliffProfile: 'rampart', facetCount: 12, roundness: 0.14, batterTaper: 0.28, prowWedge: 0.28, flatBottom: 0.94
                }),
                // Towering unified northern main cathedral massif (rounded-crest Zion dome silhouette!)
                createRock2Layer('cliff_block', {
                    name: 'Main Cathedral Core',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.32,
                    stoneTone: 'redSlate',
                    seed: seed + 23,
                    posX: -0.1, posY: 1.2, posZ: -1.1,
                    width: 4.8, height: 8.1 + rng.range(-0.25, 0.25), length: 6.4,
                    cliffProfile: 'rampart', facetCount: 12, roundness: 0.15, batterTaper: 0.30, prowWedge: 0.30, crestSlope: -0.10, flatBottom: 0.94
                }),
                // Iconic small caprock summit pinnacle crowning the cathedral dome
                createRock2Layer('cliff_block', {
                    name: 'North Summit Crown Pinnacle',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.26,
                    stoneTone: 'sandstone',
                    seed: seed + 29,
                    posX: -0.1, posY: 7.0, posZ: -1.7,
                    width: 2.3, height: 2.6, length: 2.7,
                    cliffProfile: 'prow', facetCount: 10, roundness: 0.14, batterTaper: 0.42, prowWedge: 0.40, flatBottom: 0.85
                }),
                // Bold projecting southern front prow buttress fused tightly to main core (Image 2 twin-ridge!)
                createRock2Layer('cliff_block', {
                    name: 'South Projecting Prow Buttress',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.30,
                    stoneTone: 'redSlate',
                    seed: seed + 37,
                    posX: 0.42, posY: 0.8, posZ: 2.05, yawDeg: -8,
                    width: 3.4, height: 6.8, length: 4.4,
                    cliffProfile: 'prow', facetCount: 10, roundness: 0.12, batterTaper: 0.32, prowWedge: 0.48, crestSlope: 0.18, flatBottom: 0.94
                }),
                // Bold vertical fluted Navajo sandstone buttress ribs (deep sunlit-vs-shadowed alcoves!)
                createRock2Layer('cliff_block', {
                    name: 'West-North Fluted Rib',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'redSlate',
                    seed: seed + 41,
                    posX: -2.35, posY: 0.4, posZ: -1.8, yawDeg: 14,
                    width: 2.2, height: 6.4, length: 2.8,
                    cliffProfile: 'rampart', facetCount: 9, roundness: 0.12, batterTaper: 0.30, prowWedge: 0.38, flatBottom: 0.94
                }),
                createRock2Layer('cliff_block', {
                    name: 'West-South Fluted Rib',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'redSlate',
                    seed: seed + 43,
                    posX: -2.1, posY: 0.1, posZ: 1.1, yawDeg: -10,
                    width: 2.1, height: 5.2, length: 2.6,
                    cliffProfile: 'prow', facetCount: 9, roundness: 0.12, batterTaper: 0.32, prowWedge: 0.40, flatBottom: 0.94
                }),
                createRock2Layer('cliff_block', {
                    name: 'East-North Fluted Rib',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'redSlate',
                    seed: seed + 47,
                    posX: 2.35, posY: 0.5, posZ: -1.1, yawDeg: -16,
                    width: 2.3, height: 6.7, length: 2.8,
                    cliffProfile: 'prow', facetCount: 9, roundness: 0.12, batterTaper: 0.30, prowWedge: 0.42, flatBottom: 0.94
                }),
                createRock2Layer('cliff_block', {
                    name: 'East-South Stepped Buttress',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'sandstone',
                    seed: seed + 53,
                    posX: 2.15, posY: -0.1, posZ: 2.0, yawDeg: 12,
                    width: 2.4, height: 4.5, length: 2.9,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.13, batterTaper: 0.30, flatBottom: 0.94
                }),
                // South-East foreground stepped slab bench sloping onto the pale sandy point-bar
                createRock2Layer('cliff_block', {
                    name: 'South-East Point-Bar Slab Bench',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'sandstone',
                    seed: seed + 59,
                    posX: 0.75, posY: -0.25, posZ: 4.25, yawDeg: 8,
                    width: 3.4, height: 2.0, length: 2.6,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.13, batterTaper: 0.32, flatBottom: 0.96
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 6.8, strataTiltDeg: 2.5, rockHardness: 0.52 });
        }
    },
    {
        id: 'r2-zion-angels-fin',
        label: 'Zion Angels Landing Razor Fin',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 64,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1102);
            const spineKnots = [
                { x:  2.4, y: -0.2, z:  8.0, scale: 1.08 },
                { x:  1.2, y:  0.2, z:  4.0, scale: 1.18 },
                { x:  0.1, y:  0.5, z:  0.0, scale: 1.24 },
                { x: -0.5, y: -0.1, z: -3.6, scale: 0.96 },
                { x: -1.0, y: -0.8, z: -6.4, scale: 0.62 }
            ];
            return makeDoc(this.id, 'Zion Angels Landing Razor Fin (Rock 2.0)', seed, [
                // Lower broad stepped flanking rampart skirt following the ridge spline
                createRock2Layer('cliff_block', {
                    name: 'Fin Stepped Basal Rampart Skirt',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 71,
                    width: 5.4, height: 4.2, length: 3.4,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.14, batterTaper: 0.40, prowWedge: 0.38, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 73,
                        knots: spineKnots,
                        count: 8,
                        alignToTangent: 1,
                        spacingJitter: 0.06,
                        shapeVariety: 0.36,
                        heightVariation: 0.14,
                        intraBlend: 0.40,
                        uniqueSeeds: 1
                    })
                }),
                // Dramatic soaring narrow serrated knife-ridge spine marching into the right S-bend
                createRock2Layer('cliff_block', {
                    name: 'Serrated Knife-Ridge Spine',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.28,
                    stoneTone: 'redSlate',
                    seed: seed + 79,
                    width: 2.8, height: 7.4 + rng.range(-0.2, 0.2), length: 3.1,
                    cliffProfile: 'prow', facetCount: 10, roundness: 0.10, batterTaper: 0.42, prowWedge: 0.54, flatBottom: 0.94,
                    generator: createRock2Generator('spline', {
                        seed: seed + 83,
                        knots: spineKnots,
                        count: 9,
                        alignToTangent: 1,
                        spacingJitter: 0.07,
                        shapeVariety: 0.44,
                        heightVariation: 0.16,
                        intraBlend: 0.34,
                        uniqueSeeds: 1
                    })
                }),
                // Soaring sharp central-north crest pinnacle dominating the right half of Image 2
                createRock2Layer('cliff_block', {
                    name: 'Angels Prow Summit Crest',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.26,
                    stoneTone: 'sandstone',
                    seed: seed + 89,
                    posX: -0.05, posY: 1.5, posZ: -0.4, yawDeg: -12,
                    width: 2.3, height: 7.8, length: 3.0,
                    cliffProfile: 'yardang_fin', facetCount: 9, roundness: 0.09, batterTaper: 0.46, prowWedge: 0.56, flatBottom: 0.90
                })
            ], this.fullWeathering, mode, { strataStrength: 0.86, strataFreq: 7.0, strataTiltDeg: 3.0, rockHardness: 0.54 });
        }
    },
    {
        id: 'r2-zion-canyon-rim-wall',
        label: 'Zion Amphitheater Rim Wall (Spline)',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1103);
            // Sweeping concave amphitheater arc wrapping from north-west gorge rim around north to east-northeast
            // (leaves a clean open NW canyon gorge entrance around (-10.8, -8.5) so the river enters naturally with zero wall smear!)
            const arcKnots = [
                { x:  -9.0, y: 0.1, z: -10.8, scale: 1.04 },
                { x:  -3.6, y: 0.4, z: -11.8, scale: 1.16 },
                { x:   2.8, y: 0.4, z: -11.8, scale: 1.18 },
                { x:   8.8, y: 0.2, z:  -9.2, scale: 1.12 },
                { x:  12.6, y: -0.1, z: -4.4, scale: 1.00 },
                { x:  14.0, y: -0.4, z: -1.0, scale: 0.82 }
            ];
            return makeDoc(this.id, 'Zion Amphitheater Rim Wall (Rock 2.0)', seed, [
                // Lower wide stepped horizontal canyon bench tier
                createRock2Layer('cliff_block', {
                    name: 'Lower Amphitheater Bench Tier',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 101,
                    width: 6.4, height: 4.0, length: 4.2,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.16, batterTaper: 0.36, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 103,
                        knots: arcKnots,
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.05,
                        shapeVariety: 0.28,
                        heightVariation: 0.10,
                        intraBlend: 0.48,
                        uniqueSeeds: 1
                    })
                }),
                // Mid receding stepped sandstone rampart tier
                createRock2Layer('cliff_block', {
                    name: 'Mid Stepped Headwall Shelf',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.32,
                    stoneTone: 'redSlate',
                    seed: seed + 105,
                    width: 5.0, height: 6.6, length: 4.0,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.14, batterTaper: 0.28, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 106,
                        knots: arcKnots.map(k => ({ x: k.x * 1.06, y: k.y, z: k.z * 1.06, scale: k.scale })),
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.05,
                        shapeVariety: 0.30,
                        heightVariation: 0.10,
                        intraBlend: 0.46,
                        uniqueSeeds: 1
                    })
                }),
                // Upper towering sheer stratified sandstone headwall rim
                createRock2Layer('cliff_block', {
                    name: 'Upper Sheer Headwall Rim',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.30,
                    stoneTone: 'redSlate',
                    seed: seed + 107,
                    width: 4.0, height: 8.8 + rng.range(-0.2, 0.2), length: 3.9,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.13, batterTaper: 0.22, prowWedge: 0.26, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 109,
                        knots: arcKnots.map(k => ({ x: k.x * 1.13, y: k.y, z: k.z * 1.13, scale: k.scale })),
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.06,
                        shapeVariety: 0.34,
                        heightVariation: 0.10,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 6.4, strataTiltDeg: 1.5, rockHardness: 0.56 });
        }
    },
    {
        id: 'r2-zion-west-flank-wall',
        label: 'Zion Stepped Flank Cliff Wall',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 58,
        build(seed, mode)
        {
            const knots = [
                { x: -1.6, y: 0.0, z:  5.8, scale: 1.06 },
                { x: -0.4, y: 0.1, z:  1.4, scale: 1.12 },
                { x:  0.8, y: 0.0, z: -2.8, scale: 1.04 },
                { x:  0.2, y: -0.2, z: -6.2, scale: 0.92 }
            ];
            return makeDoc(this.id, 'Zion Stepped Flank Cliff Wall (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Lower Stepped Flank Bench',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 121,
                    width: 4.8, height: 4.1, length: 3.1,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.13, batterTaper: 0.28, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 127,
                        knots,
                        count: 6,
                        alignToTangent: 1,
                        shapeVariety: 0.32,
                        heightVariation: 0.12,
                        intraBlend: 0.36,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('cliff_block', {
                    name: 'Upper Stratified Escarpment',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.24,
                    stoneTone: 'redSlate',
                    seed: seed + 131,
                    width: 3.3, height: 8.2, length: 3.0,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.10, batterTaper: 0.16, prowWedge: 0.32, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 137,
                        knots: knots.map(k => ({ x: k.x - 0.9, y: k.y, z: k.z, scale: k.scale })),
                        count: 6,
                        alignToTangent: 1,
                        shapeVariety: 0.38,
                        heightVariation: 0.14,
                        intraBlend: 0.32,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 6.6, strataTiltDeg: 2.0, rockHardness: 0.54 });
        }
    },
    {
        id: 'r2-zion-overlook-ledge',
        label: 'Zion Flat Caprock Overlook Ledge',
        fullWeathering: 'basic_weathering',
        defaultRes: 58,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Zion Flat Caprock Overlook Ledge (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Lower Broad Sandstone Shelf',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 149,
                    posX: 0.0, posY: 0.0, posZ: 0.0,
                    width: 7.4, height: 3.4, length: 5.8,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.11, batterTaper: 0.20, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Mid Fractured Terrace Bed',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.18,
                    stoneTone: 'sandstone',
                    seed: seed + 151,
                    posX: -0.35, posY: 0.6, posZ: 0.45, yawDeg: -8,
                    width: 6.2, height: 5.0, length: 4.8,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.09, batterTaper: 0.15, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Upper Sunlit Flat Overlook Caprock',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.15,
                    stoneTone: 'sandstone',
                    seed: seed + 157,
                    posX: -0.65, posY: 1.1, posZ: 0.85, yawDeg: -14,
                    width: 5.0, height: 6.1, length: 3.9,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.08, batterTaper: 0.10, prowWedge: 0.22, flatBottom: 0.96
                })
            ], this.fullWeathering, mode, { strataStrength: 0.84, strataFreq: 7.4, strataTiltDeg: 1.0, rockHardness: 0.60 });
        }
    },
    {
        id: 'r2-zion-stepped-ledges',
        label: 'Zion Stepped Riverside Slab Ledges',
        fullWeathering: 'basic_weathering',
        defaultRes: 58,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Zion Stepped Riverside Slab Ledges (Rock 2.0)', seed, [
                // Sleek flat broad sandstone slab dipping right into the emerald canyon river (Image 1!)
                createRock2Layer('cliff_block', {
                    name: 'Waterline Flat Sandstone Slab',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 163,
                    posX: 1.9, posY: 0.0, posZ: 0.3, yawDeg: 6,
                    width: 4.8, height: 0.50, length: 6.0,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.06, batterTaper: 0.08, flatBottom: 0.98
                }),
                createRock2Layer('cliff_block', {
                    name: 'Second Stepped Bedding Slab',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.08,
                    stoneTone: 'sandstone',
                    seed: seed + 167,
                    posX: 0.5, posY: 0.1, posZ: -0.2, yawDeg: -5,
                    width: 4.4, height: 1.05, length: 6.8,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.06, batterTaper: 0.08, flatBottom: 0.98
                }),
                createRock2Layer('cliff_block', {
                    name: 'Third Thick Canyon Ledge',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.10,
                    stoneTone: 'redSlate',
                    seed: seed + 173,
                    posX: -1.1, posY: 0.15, posZ: 0.25, yawDeg: 8,
                    width: 4.2, height: 1.85, length: 7.4,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.07, batterTaper: 0.10, flatBottom: 0.98
                }),
                createRock2Layer('cliff_block', {
                    name: 'Upper Stepped Wall Shoulder',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.12,
                    stoneTone: 'redSlate',
                    seed: seed + 179,
                    posX: -2.4, posY: 0.2, posZ: -0.35, yawDeg: -4,
                    width: 4.0, height: 2.95, length: 7.2,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.08, batterTaper: 0.12, flatBottom: 0.96
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 8.2, strataTiltDeg: 1.5, rockHardness: 0.56 });
        }
    },

    /*--------------------------------------------------------------------------------------------------------------------------------------
      Preset #12 — Overhanging Water Gorge & Sea-Arch Cave Pass (100% genuine Rock Formation 2.0 Pure-SDF + QEF + Wind/Rain Erosion)
      Every canyon flank wall, narrow-bottom/wide-top overhanging brow, cantilevered top slab, waterfall bridge, and perforated sea-arch
      cave pass is a real Rock 2.0 spline assembly (no fake procedural tubes or giant solid plateau landmasses).
    --------------------------------------------------------------------------------------------------------------------------------------*/
    {
        id: 'r2-gorge-north-spine',
        label: 'Gorge North Slender Cliff Spine',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1201);
            // Tighter graceful sweeping S-curve ridge ~90-100 m north of #12's river (scale=22): narrower dramatic
            // pathway inside, stepping down organically into uneven open desert at both ends (like #11 & refs 5/6!)
            const knots = [
                { x: -18.6, y: -0.4, z:  0.0, scale: 0.62 },
                { x: -12.8, y:  0.1, z: -2.2, scale: 0.94 },
                { x:  -6.4, y:  0.4, z: -4.8, scale: 1.22 },
                { x:  -0.4, y:  0.5, z: -5.4, scale: 1.26 },
                { x:   5.8, y:  0.2, z: -4.0, scale: 1.06 },
                { x:  11.0, y: -0.1, z: -1.6, scale: 0.88 },
                { x:  15.6, y: -0.4, z:  0.4, scale: 0.66 }
            ];
            return makeDoc(this.id, 'Gorge North Cliff Spine (Rock 2.0)', seed, [
                // Slender narrower basal cliff footing (shifted slightly away from the river centerline)
                createRock2Layer('cliff_block', {
                    name: 'North Spine Basal Footing',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 201,
                    width: 2.35, height: 3.9, length: 1.95,
                    cliffProfile: 'vertical', facetCount: 10, roundness: 0.14, batterTaper: 0.04, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 203,
                        knots: knots.map(k => ({ x: k.x, y: k.y, z: k.z - 0.55, scale: k.scale })),
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.36,
                        heightVariation: 0.22,
                        intraBlend: 0.48,
                        uniqueSeeds: 1
                    })
                }),
                // Taller stepped angular upper sandstone blade crest (slender ridge — NOT a wide boxy slab!)
                createRock2Layer('cliff_block', {
                    name: 'North Spine Stepped Upper Rim',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.30,
                    stoneTone: 'redSlate',
                    seed: seed + 207,
                    width: 2.55, height: 6.5 + rng.range(-0.2, 0.2), length: 2.40,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.12, batterTaper: -0.18, prowWedge: 0.34, flatBottom: 0.95,
                    generator: createRock2Generator('spline', {
                        seed: seed + 211,
                        knots,
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.38,
                        heightVariation: 0.24,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 6.8, strataTiltDeg: 2.0, rockHardness: 0.54 });
        }
    },
    {
        id: 'r2-gorge-south-spine',
        label: 'Gorge South Slender Cliff Spine',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 60,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1202);
            // Tighter graceful sweeping S-curve ridge ~90-100 m south of #12's river with varied stepped tower heights!
            const knots = [
                { x: -17.4, y: -0.4, z:  7.4, scale: 0.64 },
                { x: -11.4, y:  0.1, z:  5.1, scale: 0.96 },
                { x:  -5.4, y:  0.3, z:  2.7, scale: 1.18 },
                { x:   0.6, y:  0.4, z:  2.5, scale: 1.22 },
                { x:   6.4, y:  0.2, z:  4.5, scale: 1.02 },
                { x:  11.6, y: -0.1, z:  5.9, scale: 0.84 },
                { x:  16.0, y: -0.4, z:  4.8, scale: 0.64 }
            ];
            return makeDoc(this.id, 'Gorge South Cliff Spine (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'South Spine Basal Footing',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 221,
                    width: 2.35, height: 3.8, length: 1.95,
                    cliffProfile: 'vertical', facetCount: 10, roundness: 0.14, batterTaper: 0.04, flatBottom: 0.96,
                    generator: createRock2Generator('spline', {
                        seed: seed + 223,
                        knots: knots.map(k => ({ x: k.x, y: k.y, z: k.z + 0.55, scale: k.scale })),
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.36,
                        heightVariation: 0.22,
                        intraBlend: 0.48,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('cliff_block', {
                    name: 'South Spine Stepped Upper Rim',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.30,
                    stoneTone: 'redSlate',
                    seed: seed + 227,
                    width: 2.55, height: 6.3 + rng.range(-0.2, 0.2), length: 2.40,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.12, batterTaper: -0.18, prowWedge: 0.34, flatBottom: 0.95,
                    generator: createRock2Generator('spline', {
                        seed: seed + 229,
                        knots,
                        count: 14,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.38,
                        heightVariation: 0.24,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                })
            ], this.fullWeathering, mode, { strataStrength: 0.88, strataFreq: 6.8, strataTiltDeg: -2.0, rockHardness: 0.54 });
        }
    },
    {
        id: 'r2-gorge-overhang-brow',
        label: 'Overhanging Narrow-Base Cliff Brow',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 64,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1203);
            // Compact curved spline (~10 local units along X). Back sits at -Z (anchored into cliff wall);
            // narrow base rises cleanly while wide stepped flat-topped sandstone slabs cantilever far out toward +Z!
            const arc = [
                { x: -4.8, y: 0.0, z: -1.6, scale: 0.86 },
                { x: -2.4, y: 0.1, z: -1.1, scale: 1.04 },
                { x:  0.0, y: 0.2, z: -0.9, scale: 1.12 },
                { x:  2.4, y: 0.1, z: -1.2, scale: 1.02 },
                { x:  4.8, y: 0.0, z: -1.7, scale: 0.84 }
            ];
            return makeDoc(this.id, 'Overhanging Gorge Cliff Brow (Rock 2.0)', seed, [
                // 1. Continuous fused narrower basal cliff stem anchored deep inside the flanking wall (zero detached fragments!)
                createRock2Layer('cliff_block', {
                    name: 'Narrow Undercut Stem',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 241,
                    width: 3.3, height: 6.0, length: 3.4,
                    cliffProfile: 'overhang', facetCount: 10, roundness: 0.11,
                    batterTaper: -0.22, overhangLean: 0.30, basalUndercut: 0.24, flatBottom: 0.98,
                    generator: createRock2Generator('spline', {
                        seed: seed + 243,
                        knots: arc.map(k => ({ x: k.x, y: 0.0, z: k.z - 1.15, scale: Math.max(0.94, k.scale) })),
                        count: 5,
                        alignToTangent: 1,
                        spacingJitter: 0.04,
                        shapeVariety: 0.20,
                        heightVariation: 0.08,
                        intraBlend: 0.64,
                        uniqueSeeds: 1
                    })
                }),
                // 2. Mid stepped overhanging sandstone course stepping outward toward +Z
                createRock2Layer('cliff_block', {
                    name: 'Mid Protruding Ledge Course',
                    combineMode: 'smooth_union',
                    blendRadius: 0.38,
                    stoneTone: 'redSlate',
                    seed: seed + 247,
                    width: 3.0, height: 3.2, length: 3.6,
                    cliffProfile: 'overhang', facetCount: 11, roundness: 0.10,
                    batterTaper: -0.30, overhangLean: 0.44, flatBottom: 0.90,
                    generator: createRock2Generator('spline', {
                        seed: seed + 251,
                        knots: arc.map(k => ({ x: k.x, y: k.y + 3.4, z: k.z + 0.55, scale: k.scale * (0.95 + rng.float() * 0.12) })),
                        count: 5,
                        alignToTangent: 1,
                        spacingJitter: 0.06,
                        shapeVariety: 0.26,
                        heightVariation: 0.12,
                        intraBlend: 0.46,
                        uniqueSeeds: 1
                    })
                }),
                // 3. Wide bold flat-topped cantilevered caprock brow jutting strongly out over the water (+Z)
                createRock2Layer('cliff_block', {
                    name: 'Wide Cantilevered Caprock Brow',
                    combineMode: 'smooth_union',
                    blendRadius: 0.34,
                    stoneTone: 'sandstone',
                    seed: seed + 257,
                    width: 3.2, height: 2.5, length: 4.5,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.09,
                    batterTaper: -0.22, prowWedge: 0.34, crestSlope: 0.08, flatBottom: 0.86,
                    generator: createRock2Generator('spline', {
                        seed: seed + 263,
                        knots: arc.map(k => ({ x: k.x, y: k.y + 5.6, z: k.z + 1.85, scale: k.scale * (0.94 + rng.float() * 0.16) })),
                        count: 5,
                        alignToTangent: 1,
                        spacingJitter: 0.06,
                        shapeVariety: 0.26,
                        heightVariation: 0.12,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                }),
                // 4. Deep fluvial concave undercut boolean clearing the water-facing base (+Z) while keeping rear stem solid
                createRock2Layer('smooth_rock', {
                    name: 'Fluvial Basal Undercut Cut',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.46,
                    stoneTone: 'redSlate',
                    seed: seed + 269,
                    posX: 0.0, posY: 2.3, posZ: 2.25,
                    width: 11.4, height: 4.5, length: 3.5, roundness: 0.46
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 7.4, strataTiltDeg: 2.5, rockHardness: 0.46 });
        }
    },
    {
        id: 'r2-gorge-cantilever-slab',
        label: 'Cantilevered Caprock Slab Prow',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 62,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1204);
            // Bold angular flat-topped cantilevered slab jutting dramatically out toward +Z (inspired by ref 1!)
            return makeDoc(this.id, 'Cantilevered Slab Prow (Rock 2.0)', seed, [
                // Solid leaning anchor pier seated deep in the cliff flank (narrower than slab above, flat-footed)
                createRock2Layer('cliff_block', {
                    name: 'Angled Anchor Pier',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 271,
                    posX: 0.0, posY: 0.0, posZ: -2.6,
                    width: 4.1, height: 6.4, length: 3.4,
                    cliffProfile: 'overhang', facetCount: 10, roundness: 0.09,
                    batterTaper: -0.24, overhangLean: 0.44, basalUndercut: 0.24, flatBottom: 0.98
                }),
                // Stepped underside corbel shelf supporting the long jutting slab
                createRock2Layer('cliff_block', {
                    name: 'Underside Corbel Shelf',
                    combineMode: 'smooth_union',
                    blendRadius: 0.30,
                    stoneTone: 'redSlate',
                    seed: seed + 277,
                    posX: rng.signed() * 0.3, posY: 3.4, posZ: 0.6, pitchDeg: -6,
                    width: 4.4, height: 2.0, length: 5.2,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.08, batterTaper: -0.18, prowWedge: 0.38
                }),
                // Massive sharp flat-topped cantilevered sandstone slab prow jutting far outward toward +Z
                createRock2Layer('cliff_block', {
                    name: 'Hero Cantilevered Slab',
                    combineMode: 'smooth_union',
                    blendRadius: 0.28,
                    stoneTone: 'sandstone',
                    seed: seed + 281,
                    posX: 0.0, posY: 4.9, posZ: 2.5, pitchDeg: -10, yawDeg: rng.signed() * 8,
                    width: 5.4, height: 2.3, length: 7.4,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.07, batterTaper: -0.14, prowWedge: 0.44, crestSlope: 0.14
                }),
                // Secondary crisp broken top-step cap flake
                createRock2Layer('cliff_block', {
                    name: 'Upper Broken Cap Flake',
                    combineMode: 'smooth_union',
                    blendRadius: 0.22,
                    stoneTone: 'sandstone',
                    seed: seed + 283,
                    posX: -0.6, posY: 6.4, posZ: 1.0, pitchDeg: -8,
                    width: 4.0, height: 1.4, length: 4.8,
                    cliffProfile: 'mesa', facetCount: 8, roundness: 0.07, batterTaper: 0.08
                }),
                // Crisp underside notch cut keeping the cantilever jaw dramatic & airy
                createRock2Layer('smooth_rock', {
                    name: 'Cantilever Underside Cut',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.36,
                    stoneTone: 'redSlate',
                    seed: seed + 293,
                    posX: 0.0, posY: 1.8, posZ: 2.2,
                    width: 7.2, height: 4.0, length: 5.6, roundness: 0.34
                })
            ], this.fullWeathering, mode, { strataStrength: 0.92, strataFreq: 7.8, strataTiltDeg: 4.0, rockHardness: 0.50 });
        }
    },
    {
        id: 'r2-gorge-waterfall-bridge',
        label: 'Thin Natural Gorge Bridge',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 72,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1205);
            // Thin flat-decked rugged sandstone arch bridge spanning across X (-6.8..+6.8) (inspired by refs 3 & 5!)
            const knots = [
                { x: -6.4, y: 0.0, z:  0.15, scale: 1.24 },
                { x: -4.4, y: 4.4, z: -0.10, scale: 0.96 },
                { x: -1.4, y: 5.7, z: -0.16, scale: 0.78 },
                { x:  1.4, y: 5.6, z: -0.12, scale: 0.76 },
                { x:  4.4, y: 4.3, z:  0.08, scale: 0.96 },
                { x:  6.4, y: 0.0, z:  0.20, scale: 1.24 }
            ];
            return makeDoc(this.id, 'Thin Natural Gorge Bridge (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Stratified Natural Bridge Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 307,
                    width: 2.45, height: 1.85, length: 2.75,
                    cliffProfile: 'mesa', facetCount: 11, roundness: 0.11, batterTaper: 0.08,
                    generator: createRock2Generator('spline', {
                        seed: seed + 311,
                        splineMode: 'arch_span',
                        splinePreset: 'natural_bridge',
                        knots,
                        count: 14,
                        archPierFlare: 0.44,
                        archCrownThin: 0.26,
                        archBeddingBlend: 0.80,
                        archButtress: 0.36,
                        archExtrados: 0.22,
                        shapeVariety: 0.38,
                        intraBlend: 0.54,
                        uniqueSeeds: 1
                    })
                }),
                // Flat layered caprock bedding course along the bridge deck top
                createRock2Layer('cliff_block', {
                    name: 'Bridge Flat Caprock Deck',
                    combineMode: 'smooth_union',
                    blendRadius: 0.24,
                    stoneTone: 'sandstone',
                    seed: seed + 313,
                    posX: rng.signed() * 0.25, posY: 5.2, posZ: -0.1,
                    width: 8.6, height: 0.95, length: 2.55,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.09, batterTaper: 0.08
                })
            ], this.fullWeathering, mode, { strataStrength: 0.92, strataFreq: 8.0, strataTiltDeg: 1.5, rockHardness: 0.48 });
        }
    },
    {
        id: 'r2-gorge-sea-arch-pass',
        label: 'Perforated Double Sea-Arch Pass',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 70,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1206);
            // Rugged multi-opening sea-cave / double-arch pass (inspired by refs 2 & 4!):
            // sweeping asymmetric sea arch + secondary offset bridge arch + perforated cantilevered lintel with skylight cutout!
            const mainKnots = buildRock2SplinePresetKnots('sea_arch', 11.8 + rng.range(-0.3, 0.4), 1.4);
            for (const k of mainKnots) k.y *= 1.02;
            const sideKnots = buildRock2SplinePresetKnots('desert_arch', 8.4 + rng.range(-0.3, 0.3), 1.1);
            const rad = 0.46;
            const cs = Math.cos(rad), sn = Math.sin(rad);
            for (const k of sideKnots)
            {
                const rx = k.x * cs - k.z * sn + 1.4;
                const rz = k.x * sn + k.z * cs + 3.1;
                k.x = rx; k.z = rz; k.y *= 0.88;
            }
            return makeDoc(this.id, 'Perforated Double Sea-Arch Pass (Rock 2.0)', seed, [
                // 1. Primary asymmetric craggy sea arch framing the turquoise water passage
                createRock2Layer('cliff_block', {
                    name: 'Primary Sea-Arch Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 331,
                    width: 2.75, height: 2.10, length: 3.10,
                    cliffProfile: 'overhang', facetCount: 12, roundness: 0.12, batterTaper: -0.10, overhangLean: 0.24,
                    generator: createRock2Generator('spline', {
                        seed: seed + 337,
                        splineMode: 'arch_span',
                        splinePreset: 'sea_arch',
                        knots: mainKnots,
                        count: 14,
                        archPierFlare: 0.46,
                        archCrownThin: 0.22,
                        archBeddingBlend: 0.76,
                        archButtress: 0.38,
                        archExtrados: 0.36,
                        shapeVariety: 0.38,
                        intraBlend: 0.58,
                        uniqueSeeds: 1
                    })
                }),
                // 2. Intertwined secondary arch forming a layered side window (ref 2!)
                createRock2Layer('cliff_block', {
                    name: 'Secondary Window Arch Span',
                    combineMode: 'smooth_union',
                    blendRadius: 0.44,
                    stoneTone: 'sandstone',
                    seed: seed + 347,
                    width: 2.30, height: 1.75, length: 2.55,
                    cliffProfile: 'mesa', facetCount: 11, roundness: 0.12, batterTaper: 0.08,
                    generator: createRock2Generator('spline', {
                        seed: seed + 349,
                        splineMode: 'arch_span',
                        splinePreset: 'desert_arch',
                        knots: sideKnots,
                        count: 12,
                        archPierFlare: 0.44,
                        archCrownThin: 0.24,
                        archBeddingBlend: 0.72,
                        archButtress: 0.34,
                        archExtrados: 0.30,
                        shapeVariety: 0.38,
                        intraBlend: 0.56,
                        uniqueSeeds: 1
                    })
                }),
                // 3. Rugged cantilevered overhead sandstone lintel tying the upper shoulders (with sky slit between!)
                createRock2Layer('cliff_block', {
                    name: 'Overhanging Arch Crown Lintel',
                    combineMode: 'smooth_union',
                    blendRadius: 0.32,
                    stoneTone: 'sandstone',
                    seed: seed + 353,
                    posX: -1.6, posY: 5.5, posZ: 1.3, yawDeg: -14,
                    width: 6.2, height: 1.85, length: 4.8,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.10, batterTaper: -0.16
                }),
                // 4. Jagged skylight cutout punched cleanly through the overhanging crown lintel
                createRock2Layer('smooth_rock', {
                    name: 'Skylight Window Cutout',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.34,
                    stoneTone: 'redSlate',
                    seed: seed + 359,
                    posX: -1.1, posY: 6.5, posZ: 1.5, yawDeg: 24,
                    width: 2.3, height: 3.4, length: 2.8, roundness: 0.38
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 7.6, strataTiltDeg: 3.0, rockHardness: 0.44 });
        }
    },
    {
        id: 'r2-gorge-cave-grotto-arch',
        label: 'Skylight Cave-Grotto Arch',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 68,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1207);
            // Deeper shadowed layered arch-bridge framing the rear cave pool — wide overhanging layered lintel
            // with twin jagged skylight oculus holes & a rugged rear cliff pier (100% real eroded Rock 2.0!)
            const knots = [
                { x: -6.4, y: 0.0, z: -0.5, scale: 1.28 },
                { x: -4.5, y: 5.0, z: -0.2, scale: 1.08 },
                { x:  0.0, y: 6.8, z:  0.0, scale: 0.98 },
                { x:  4.5, y: 4.9, z:  0.2, scale: 1.08 },
                { x:  6.4, y: 0.0, z:  0.4, scale: 1.28 }
            ];
            return makeDoc(this.id, 'Skylight Cave-Grotto Arch (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Grotto Vault Arch Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 367,
                    width: 2.8, height: 2.15, length: 4.1,
                    cliffProfile: 'overhang', facetCount: 12, roundness: 0.12, batterTaper: -0.14, overhangLean: 0.22,
                    generator: createRock2Generator('spline', {
                        seed: seed + 373,
                        splineMode: 'arch_span',
                        splinePreset: 'natural_bridge',
                        knots,
                        count: 14,
                        archPierFlare: 0.44,
                        archCrownThin: 0.18,
                        archBeddingBlend: 0.78,
                        archButtress: 0.34,
                        archExtrados: 0.38,
                        shapeVariety: 0.36,
                        intraBlend: 0.60,
                        uniqueSeeds: 1
                    })
                }),
                // Thick layered flat-topped roof ledge extending slightly deeper into +Z
                createRock2Layer('cliff_block', {
                    name: 'Grotto Layered Roof Shelf',
                    combineMode: 'smooth_union',
                    blendRadius: 0.38,
                    stoneTone: 'redSlate',
                    seed: seed + 379,
                    posX: rng.signed() * 0.3, posY: 5.6, posZ: 2.2,
                    width: 11.4, height: 2.9, length: 4.8,
                    cliffProfile: 'mesa', facetCount: 11, roundness: 0.11, batterTaper: -0.14
                }),
                // Central-left oculus skylight letting daylight shaft onto the turquoise cave pool
                createRock2Layer('smooth_rock', {
                    name: 'Primary Grotto Skylight',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.38,
                    stoneTone: 'redSlate',
                    seed: seed + 383,
                    posX: -1.4, posY: 6.2, posZ: 1.8, yawDeg: -18,
                    width: 3.1, height: 4.2, length: 3.0, roundness: 0.42
                }),
                // Smaller secondary skylight hole
                createRock2Layer('smooth_rock', {
                    name: 'Secondary Grotto Skylight',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.32,
                    stoneTone: 'redSlate',
                    seed: seed + 389,
                    posX: 2.2, posY: 6.1, posZ: 2.4, yawDeg: 28,
                    width: 2.0, height: 4.0, length: 2.1, roundness: 0.38
                }),
                // Rugged dark rear cliff buttress closing the far end of the grotto cove (+Z)
                createRock2Layer('cliff_block', {
                    name: 'Grotto Rear Backdrop Pier',
                    combineMode: 'smooth_union',
                    blendRadius: 0.46,
                    stoneTone: 'redSlate',
                    seed: seed + 397,
                    posX: 0.4, posY: 0.0, posZ: 4.8,
                    width: 9.8, height: 7.4, length: 3.2,
                    cliffProfile: 'overhang', facetCount: 11, roundness: 0.12,
                    batterTaper: -0.22, overhangLean: -0.28, basalUndercut: 0.46, flatBottom: 0.96
                }),
                // Deep shaded water tunnel undercut into the rear backdrop pier so water flows into dark shadow
                createRock2Layer('smooth_rock', {
                    name: 'Rear Water Recess Tunnel',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.44,
                    stoneTone: 'redSlate',
                    seed: seed + 401,
                    posX: 0.0, posY: 1.8, posZ: 3.8,
                    width: 5.8, height: 3.8, length: 3.2, roundness: 0.50
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 7.4, strataTiltDeg: 2.0, rockHardness: 0.46 });
        }
    },
    {
        id: 'r2-gorge-cliff-span-arch',
        label: 'Cliff-to-Cliff Twisted Arch',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 58,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1208);
            // Sweeping asymmetrical jagged natural sandstone arch connecting one canyon cliff wall to the opposite side!
            const knots = [
                { x: -6.2, y: 0.0, z: -0.65, scale: 1.24 },
                { x: -4.2, y: 4.5, z: -0.25, scale: 0.98 },
                { x: -1.5, y: 6.5, z:  0.18, scale: 0.78 },
                { x:  1.4, y: 6.8, z:  0.34, scale: 0.74 },
                { x:  4.2, y: 4.8, z:  0.12, scale: 0.98 },
                { x:  6.2, y: 0.0, z: -0.45, scale: 1.26 }
            ];
            return makeDoc(this.id, 'Cliff-to-Cliff Twisted Arch (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Connecting Arch Main Rib',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 409,
                    width: 2.35, height: 1.75, length: 2.65,
                    cliffProfile: 'overhang', facetCount: 11, roundness: 0.11, batterTaper: -0.10, overhangLean: 0.22,
                    generator: createRock2Generator('spline', {
                        seed: seed + 419,
                        splineMode: 'arch_span',
                        splinePreset: 'desert_arch',
                        knots,
                        count: 14,
                        archPierFlare: 0.42,
                        archCrownThin: 0.28,
                        archBeddingBlend: 0.76,
                        archButtress: 0.34,
                        archExtrados: 0.24,
                        shapeVariety: 0.40,
                        intraBlend: 0.56,
                        uniqueSeeds: 1
                    })
                }),
                // Stepped horizontal cantilevered shoulder slab sticking off the upper crown like refs 2 & 3!
                createRock2Layer('cliff_block', {
                    name: 'Arch Crown Shoulder Ledge',
                    combineMode: 'smooth_union',
                    blendRadius: 0.26,
                    stoneTone: 'sandstone',
                    seed: seed + 421,
                    posX: -1.6 + rng.signed() * 0.4, posY: 6.1, posZ: 0.55, yawDeg: -10,
                    width: 5.2, height: 1.15, length: 3.1,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.09, batterTaper: -0.14
                })
            ], this.fullWeathering, mode, { strataStrength: 0.90, strataFreq: 7.8, strataTiltDeg: 2.5, rockHardness: 0.46 });
        }
    },
    {
        id: 'r2-gorge-high-catwalk-bridge',
        label: 'High Flat-Deck Cliff Bridge',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 58,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x1209);
            // High slender razor-flat-topped connecting stone bridge crossing between opposing upper canyon rims (ref 4!)
            const knots = [
                { x: -6.4, y: 0.0, z:  0.10, scale: 1.18 },
                { x: -4.8, y: 5.6, z: -0.08, scale: 0.92 },
                { x: -1.8, y: 7.2, z: -0.12, scale: 0.68 },
                { x:  1.8, y: 7.1, z:  0.08, scale: 0.66 },
                { x:  4.8, y: 5.5, z:  0.14, scale: 0.92 },
                { x:  6.4, y: 0.0, z:  0.05, scale: 1.18 }
            ];
            return makeDoc(this.id, 'High Flat-Deck Cliff Bridge (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'High Bridge Arch Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 431,
                    width: 2.25, height: 1.55, length: 2.35,
                    cliffProfile: 'mesa', facetCount: 10, roundness: 0.10, batterTaper: 0.08,
                    generator: createRock2Generator('spline', {
                        seed: seed + 433,
                        splineMode: 'arch_span',
                        splinePreset: 'natural_bridge',
                        knots,
                        count: 14,
                        archPierFlare: 0.36,
                        archCrownThin: 0.30,
                        archBeddingBlend: 0.86,
                        archButtress: 0.30,
                        archExtrados: 0.18,
                        shapeVariety: 0.34,
                        intraBlend: 0.54,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('cliff_block', {
                    name: 'Flat Layered Bridge Lintel',
                    combineMode: 'smooth_union',
                    blendRadius: 0.24,
                    stoneTone: 'sandstone',
                    seed: seed + 439,
                    posX: rng.signed() * 0.2, posY: 6.9, posZ: 0.0,
                    width: 9.8, height: 0.95, length: 2.45,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.08, batterTaper: 0.06
                }),
                // Small eroded side window punched cleanly into the left haunch for natural lightness (ref 2!)
                createRock2Layer('smooth_rock', {
                    name: 'Haunch Erosion Window',
                    isBoolean: true,
                    booleanOp: 'subtract',
                    combineMode: 'subtract',
                    blendRadius: 0.26,
                    stoneTone: 'redSlate',
                    seed: seed + 443,
                    posX: -4.1, posY: 4.9, posZ: 0.0,
                    width: 1.55, height: 1.65, length: 4.2, roundness: 0.42
                })
            ], this.fullWeathering, mode, { strataStrength: 0.92, strataFreq: 8.2, strataTiltDeg: 1.0, rockHardness: 0.48 });
        }
    },
    {
        id: 'r2-gorge-river-boulder',
        label: 'Protruding River Boulder Cluster',
        fullWeathering: 'basic_weathering',
        defaultRes: 42,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x120a);
            // Compact fused cluster of angular water-worn stratified sandstone boulders (embedded into GPU riverbed
            // so shallow water physically splits, pools & erodes around them!)
            return makeDoc(this.id, 'Protruding River Boulder Cluster (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Primary River Boulder',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 449,
                    posX: 0.0, posY: 0.0, posZ: 0.0, yawDeg: rng.range(0, 360), pitchDeg: rng.range(-10, 10),
                    width: 2.6, height: 1.85, length: 2.2,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.26, batterTaper: 0.16, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Secondary Wedge Boulder',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.22,
                    stoneTone: 'redSlate',
                    seed: seed + 457,
                    posX: 1.45, posY: 0.0, posZ: 0.65, yawDeg: rng.range(0, 360), pitchDeg: rng.range(-12, 12),
                    width: 1.85, height: 1.15, length: 1.65,
                    cliffProfile: 'mesa', facetCount: 8, roundness: 0.28, batterTaper: 0.18, flatBottom: 0.96
                }),
                createRock2Layer('smooth_rock', {
                    name: 'Water-Worn Cobble Foot',
                    combineMode: 'smooth_union',
                    blendRadius: 0.26,
                    stoneTone: 'sandstone',
                    seed: seed + 461,
                    posX: -1.15, posY: 0.25, posZ: -0.70,
                    width: 1.75, height: 0.95, length: 1.55, roundness: 0.44
                })
            ], this.fullWeathering, mode, { strataStrength: 0.80, strataFreq: 7.0, rockHardness: 0.62 });
        }
    },
    {
        id: 'r2-gorge-bank-outcrop',
        label: 'Bank-Side Fallen Slab Outcrop',
        fullWeathering: 'basic_weathering',
        defaultRes: 44,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x120b);
            // Rugged stepped tilted sandstone outcrop & fallen talus boulders for uneven narrow gorge banks!
            return makeDoc(this.id, 'Bank-Side Fallen Slab Outcrop (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Stepped Bank Ledge Block',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 463,
                    posX: -0.6, posY: 0.0, posZ: 0.0, yawDeg: rng.range(-18, 18), pitchDeg: rng.range(-8, 8),
                    width: 3.4, height: 2.35, length: 2.8,
                    cliffProfile: 'rampart', facetCount: 10, roundness: 0.16, batterTaper: 0.14, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Protruding Bank Boulder',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.20,
                    stoneTone: 'sandstone',
                    seed: seed + 467,
                    posX: 1.85, posY: 0.0, posZ: 0.45, yawDeg: rng.range(-25, 25), pitchDeg: rng.range(-14, 14),
                    width: 2.35, height: 1.40, length: 2.15,
                    cliffProfile: 'mesa', facetCount: 9, roundness: 0.22, batterTaper: 0.18, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Upper Fallen Cap Slab',
                    combineMode: 'smooth_union',
                    smoothRadius: 0.18,
                    stoneTone: 'sandstone',
                    seed: seed + 479,
                    posX: -1.1, posY: 1.8, posZ: -0.5, yawDeg: rng.range(-22, 22), pitchDeg: 10,
                    width: 2.75, height: 1.05, length: 2.35,
                    cliffProfile: 'mesa', facetCount: 8, roundness: 0.14, batterTaper: 0.10
                })
            ], this.fullWeathering, mode, { strataStrength: 0.86, strataFreq: 7.4, rockHardness: 0.58 });
        }
    }
];

export const DESERT_ROCK2_MAP = Object.freeze(
    Object.fromEntries(DESERT_ROCK2_CATALOG.map(p => [p.id, p]))
);

export function buildDesertRock2Document(presetId, seed = 1042, weatheringMode = 'basic')
{
    const entry = DESERT_ROCK2_MAP[presetId] || DESERT_ROCK2_MAP['r2-red-canyon-wall'];
    return entry.build(seed | 0, weatheringMode);
}
