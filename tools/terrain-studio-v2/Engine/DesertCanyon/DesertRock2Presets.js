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
        windSpeed: 0.86,
        windErosionRate: 0.58,
        windAbrasion: 0.64,
        windDeflation: 0.52,
        strataStrength: strataOverrides?.strataStrength ?? 0.72,
        strataFreq: strataOverrides?.strataFreq ?? 5.8,
        rockHardness: strataOverrides?.rockHardness ?? 0.48,
        ...(simOverrides.wind || {})
    });
    const hyd = createRock2SimulationLayer('hydraulic-erosion', {
        enabled: true,
        seed: (seed * 29 + 73) | 0,
        rainIntensity: 0.66,
        erosionStrength: 0.54,
        rockHardness: strataOverrides?.rockHardness ?? 0.48,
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
        defaultRes: 68,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x104);
            const span1 = 10.6 + rng.range(-0.5, 0.7);
            const span2 = 9.0 + rng.range(-0.5, 0.6);
            const rot2 = rng.range(18, 28) * (rng.float() < 0.5 ? 1 : -1);
            const knots1 = buildRock2SplinePresetKnots('cathedral_arch', span1, 1.1);
            const knots2 = buildRock2SplinePresetKnots('desert_arch', span2, 1.0);
            for (const k of knots1) k.y *= 1.12;
            const rad = (rot2 * Math.PI) / 180;
            const c = Math.cos(rad), s = Math.sin(rad);
            for (const k of knots2)
            {
                const rx = k.x * c - k.z * s + 0.8;
                const rz = k.x * s + k.z * c - 2.3;
                k.x = rx; k.z = rz; k.y *= 0.98;
            }
            return makeDoc(this.id, 'Twin Sandstone Arch (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Primary Cathedral Arch Span',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 11,
                    width: 2.05, height: 1.65, length: 1.95,
                    cliffProfile: 'rampart', roundness: 0.14, batterTaper: 0.14, facetCount: 12,
                    generator: createRock2Generator('spline', {
                        seed: seed + 19,
                        splineMode: 'arch_span',
                        splinePreset: 'cathedral_arch',
                        knots: knots1,
                        count: 14,
                        archPierFlare: 0.42,
                        archCrownThin: 0.28,
                        archBeddingBlend: 0.54,
                        archButtress: 0.48,
                        archExtrados: 0.40,
                        shapeVariety: 0.58,
                        intraBlend: 0.44,
                        uniqueSeeds: 1
                    })
                }),
                createRock2Layer('cliff_block', {
                    name: 'Secondary Intertwined Arch Span',
                    combineMode: 'smooth_union',
                    blendRadius: 0.36,
                    stoneTone: 'bryceCoral',
                    seed: seed + 47,
                    width: 1.85, height: 1.50, length: 1.75,
                    cliffProfile: 'vertical', roundness: 0.15, batterTaper: 0.12, facetCount: 10,
                    generator: createRock2Generator('spline', {
                        seed: seed + 53,
                        splineMode: 'arch_span',
                        splinePreset: 'desert_arch',
                        knots: knots2,
                        count: 12,
                        archPierFlare: 0.38,
                        archCrownThin: 0.30,
                        archBeddingBlend: 0.48,
                        archButtress: 0.44,
                        archExtrados: 0.34,
                        shapeVariety: 0.54,
                        intraBlend: 0.42,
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
        defaultRes: 74,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x20c);
            return makeDoc(this.id, 'Overhanging Slot Canyon Wall (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Curved Overhanging Headwall',
                    combineMode: 'union',
                    stoneTone: 'sandstone',
                    seed: seed + 31,
                    width: 3.1, height: 6.8, length: 2.7,
                    cliffProfile: 'overhang', roundness: 0.14, overhangLean: 0.34, basalUndercut: 0.32, batterTaper: 0.08,
                    generator: createRock2Generator('spline', {
                        seed: seed + 37,
                        splinePreset: 'arc',
                        knots: buildRock2SplinePresetKnots('arc', 9.8, 1.6),
                        count: 6,
                        alignToTangent: 1,
                        spacingJitter: 0.08,
                        shapeVariety: 0.68,
                        heightVariation: 0.14,
                        intraBlend: 0.36,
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
        defaultRes: 72,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x101);
            return makeDoc(this.id, 'Conjugate Fault Canyon Cliff (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Wingate Sandstone Escarpment',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 61,
                    width: 6.4, height: 5.6 + rng.range(-0.4, 0.7), length: 4.0,
                    cliffProfile: 'rampart', roundness: 0.13, batterTaper: 0.22, prowWedge: 0.24, flatBottom: 0.94
                }),
                createRock2Layer('split_fault', {
                    name: 'Mohr-Coulomb Conjugate Joint Shear',
                    splitMode: 'conjugate_pair',
                    originX: rng.signed() * 0.4, originY: 2.4, originZ: 0.0,
                    strikeYawDeg: 8 + rng.signed() * 18,
                    dipPitchDeg: 78 + rng.signed() * 6,
                    conjugateAngleDeg: 56 + rng.signed() * 10,
                    planeCount: 3,
                    spacing: 1.78,
                    spacingJitter: 0.18,
                    macroWavinessAmp: 0.15,
                    macroWavelength: 2.5,
                    microJaggednessAmp: 0.04,
                    microFrequency: 3.1,
                    octaves: 3,
                    crackGapWidth: 0.055,
                    lipChamfer: 0.04,
                    normalHeave: 0.10,
                    strikeSlip: 0.22,
                    dipSlip: 0.24,
                    hingeTiltDeg: 3.2,
                    gravitySettle: 0.08,
                    seed: seed + 67
                })
            ], this.fullWeathering, mode, { strataStrength: 0.78, strataFreq: 6.2, strataTiltDeg: 4 });
        }
    },
    {
        id: 'r2-monument-mitten-butte',
        label: 'Monument Valley Butte',
        fullWeathering: 'thermal_90_fin',
        defaultRes: 76,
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
        defaultRes: 72,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x609);
            return makeDoc(this.id, 'Cathedral Butte Spire Cluster (Rock 2.0)', seed, [
                createRock2Layer('spire_pinnacle', {
                    name: 'Primary Organ-Pipe Spire',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 97,
                    width: 2.6, height: 8.2 + rng.range(-0.6, 1.0), length: 2.4,
                    spireStyle: 'cathedral_organ', buttressRibs: 4, fluteDepth: 0.24, taper: 0.36, flatCap: 0.42, roundness: 0.10
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Companion Sentinel Tower',
                    combineMode: 'smooth_union',
                    blendRadius: 0.42,
                    stoneTone: 'bryceCoral',
                    seed: seed + 101,
                    posX: 1.95, posY: 0.0, posZ: -0.65,
                    width: 1.85, height: 6.4 + rng.range(-0.5, 0.8), length: 1.75,
                    spireStyle: 'butte', buttressRibs: 2, fluteDepth: 0.18, taper: 0.28, flatCap: 0.52, roundness: 0.11
                }),
                createRock2Layer('spire_pinnacle', {
                    name: 'Flank Needle',
                    combineMode: 'smooth_union',
                    blendRadius: 0.35,
                    stoneTone: 'sandstone',
                    seed: seed + 103,
                    posX: -1.75, posY: 0.0, posZ: 0.45,
                    width: 1.55, height: 5.2, length: 1.55,
                    spireStyle: 'needle', buttressRibs: 2, fluteDepth: 0.16, taper: 0.52, roundness: 0.09
                })
            ], this.fullWeathering, mode, { strataStrength: 0.82, strataFreq: 7.0, strataTiltDeg: 2 });
        }
    },
    {
        id: 'r2-tassili-mesa-castle',
        label: 'Tassili Jointed Mesa',
        fullWeathering: 'al_naslaa_desert',
        defaultRes: 74,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x502);
            return makeDoc(this.id, 'Tassili Varnished Mesa Castle (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Tassili Sandstone Tower Block',
                    combineMode: 'union',
                    stoneTone: 'redSlate',
                    seed: seed + 107,
                    width: 5.6, height: 4.8 + rng.range(-0.3, 0.6), length: 4.4,
                    cliffProfile: 'mesa', roundness: 0.14, basalUndercut: 0.26, batterTaper: 0.14, flatBottom: 0.96
                }),
                createRock2Layer('cliff_block', {
                    name: 'Wind-Undercut Buttress',
                    combineMode: 'smooth_union',
                    blendRadius: 0.32,
                    stoneTone: 'redSlate',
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
        label: 'Navajo Exfoliation Dome',
        fullWeathering: 'onion_exfoliation',
        defaultRes: 74,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x703);
            return makeDoc(this.id, 'Navajo Buttress Dome (Rock 2.0)', seed, [
                createRock2Layer('cliff_block', {
                    name: 'Primary Exfoliation Half-Dome',
                    combineMode: 'union',
                    stoneTone: 'bryceCoral',
                    seed: seed + 127,
                    width: 6.4, height: 6.8 + rng.range(-0.4, 0.7), length: 5.6,
                    cliffProfile: 'exfoliation_dome', roundness: 0.32, batterTaper: 0.30, flatBottom: 0.96
                }),
                createRock2Layer('smooth_rock', {
                    name: 'Flanking Beehive Shoulder',
                    combineMode: 'smooth_union',
                    blendRadius: 0.65,
                    stoneTone: 'sandstone',
                    seed: seed + 131,
                    posX: -2.9, posY: 0.0, posZ: 0.8,
                    width: 4.1, height: 4.6, length: 3.8,
                    smoothStyle: 'dome', roundness: 0.46, softFacets: 0.28, taper: 0.24, flatBottom: 0.96
                }),
                createRock2Layer('smooth_rock', {
                    name: 'East Buttress Dome',
                    combineMode: 'smooth_union',
                    blendRadius: 0.55,
                    stoneTone: 'redSlate',
                    seed: seed + 137,
                    posX: 2.95, posY: 0.0, posZ: -0.6,
                    width: 3.6, height: 4.1, length: 3.4,
                    smoothStyle: 'dome', roundness: 0.42, softFacets: 0.32, taper: 0.26, flatBottom: 0.96
                })
            ], this.fullWeathering, mode, {
                strataStrength: 0.74, strataFreq: 5.2, strataTiltDeg: 9,
                cragRoughness: 0.24, edgeSoften: 0.30, climate: 'arid_exfoliation'
            });
        }
    },
    {
        id: 'r2-granite-dome-tor',
        label: 'Granite Batholith Tor',
        fullWeathering: 'onion_exfoliation',
        defaultRes: 72,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0x301);
            return makeDoc(this.id, 'Granite Batholith Tor (Rock 2.0)', seed, [
                createRock2Layer('smooth_rock', {
                    name: 'Corestone Granite Dome',
                    combineMode: 'union',
                    stoneTone: 'granite',
                    seed: seed + 139,
                    width: 5.2, height: 5.0 + rng.range(-0.3, 0.5), length: 4.6,
                    smoothStyle: 'dome', roundness: 0.44, softFacets: 0.34, taper: 0.22, flatBottom: 0.94
                }),
                createRock2Layer('big_boulder', {
                    name: 'Perched Tor Block',
                    combineMode: 'smooth_union',
                    blendRadius: 0.36,
                    stoneTone: 'limestone',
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
        defaultRes: 62,
        build(seed, mode)
        {
            return makeDoc(this.id, 'Bryce Hoodoo Colonnade (Rock 2.0)', seed, [
                createRock2Layer('hoodoo_column', {
                    name: 'Claron Formation Hoodoo Wall',
                    combineMode: 'union',
                    stoneTone: 'bryceCoral',
                    seed: seed + 179,
                    width: 2.15, height: 6.4, length: 2.0,
                    hoodooStyle: 'bulb_cap',
                    ringCount: 5, ringSwell: 0.26, neckPinch: 0.40, capSize: 1.18, basalApron: 0.46,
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
        defaultRes: 74,
        build(seed, mode)
        {
            const rng = createRng(seed ^ 0xa04);
            return makeDoc(this.id, 'Twin Razor Igneous Dike Fins (Rock 2.0)', seed, [
                createRock2Layer('linear_dike', {
                    name: 'Primary Shiprock Knife Spine',
                    combineMode: 'union',
                    stoneTone: 'basalt',
                    seed: seed + 199,
                    width: 8.4, height: 7.4 + rng.range(-0.4, 0.9), length: 1.55,
                    linearStyle: 'knife_arete',
                    dipTiltDeg: 16 + rng.range(-4, 6),
                    crestSharpness: 0.88,
                    spineSegments: 3,
                    crestUndulation: 0.42,
                    wallTaper: 0.46,
                    strikeBow: 0.08,
                    roundness: 0.07
                }),
                createRock2Layer('linear_dike', {
                    name: 'Companion Leaning Razor Fin',
                    combineMode: 'smooth_union',
                    blendRadius: 0.28,
                    stoneTone: 'redSlate',
                    seed: seed + 211,
                    posX: 0.8, posY: 0.0, posZ: 1.95, yawDeg: -10,
                    width: 6.4, height: 5.6, length: 1.35,
                    linearStyle: 'volcanic_dike',
                    dipTiltDeg: 22,
                    crestSharpness: 0.84,
                    spineSegments: 3,
                    crestUndulation: 0.34,
                    wallTaper: 0.42,
                    roundness: 0.08
                })
            ], this.fullWeathering, mode, { strataStrength: 0.42, cragRoughness: 0.48, edgeSoften: 0.08, rockHardness: 0.76 });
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
