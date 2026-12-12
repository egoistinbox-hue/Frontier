/*==========================================================================================================================================
                                                 ROCKSIMULATIONSTACKENGINE.JS
===========================================================================================================================================*/
// Dedicated Realtime Pure-SDF Rock Simulation Layer Stack for RockFormation 2.0.
//
// FAITHFUL 5079e133 PORT:
//   Implements the EXACT 3D SDF Wind Erosion physics from Reference-5079e133-TerrainStudio:
//     - `src/erosion/wind-regime.js`          -> `RockWindRegime5079.js` (weather spells + smooth quintic frontal transitions)
//     - `src/geology/sdf-erosion-suite.js`    -> `erodeSdfWithWind` (saltating grains, gust wander, 3D obstacle wrap,
//                                                multi-distance upwind shelter [2,5,9]*h, lee wake separation & deposition,
//                                                head-on + tangential flank abrasion, 3D domain-warped aeolian fluting/pockets,
//                                                basal saltation-curtain undercutting, convex-edge & thin-wall protection)
//     - `src/geology/rain-erosion.js`         -> `redistanceSdfNarrowBand` (Godunov 3D Eikonal) + `structuralRockWeakness3D`
//     - `src/core/spatial-noise.js` + `prng.js` -> `scalarField3D5079` + `createRng5079` (exact quintic 3D scalar field & sfc32)
//     - `src/erosion/wind-field-debug.js`     -> 3D Wind Vector Field Debug sampler + live grain streamline recorder
//
// Designed for BOTH:
//   1. 30-60 FPS interactive REALTIME stepping directly on RockFormation 2.0's 3D WebGL2 SDF volume (`sdfVolTex`),
//      uploading only dirty Z-slices each frame and running narrow-band redistancing only on modified voxels.
//   2. Deterministic batch cycle bakes & headless QEF Dual-Contour meshing (zero Mesh->SDF conversion).

import {
    WIND_SHIFT_MODES,
    ROSE_OFFSETS_DEG,
    normalizeWindShiftMode,
    windShiftModeValue,
    windShiftModeLabel,
    normalizeWindAzimuthDeg,
    effectiveWindAzimuthDeg,
    windCyclesAtStep,
    sampleWindDirectionSequenceDeg,
    describeWindRegime,
    windCompassFromAzimuth,
    azimuthForWindFromBearing,
    windSpeedColor
} from './RockWindRegime5079.js';

export {
    WIND_SHIFT_MODES,
    ROSE_OFFSETS_DEG,
    normalizeWindShiftMode,
    windShiftModeValue,
    windShiftModeLabel,
    normalizeWindAzimuthDeg,
    effectiveWindAzimuthDeg,
    windCyclesAtStep,
    sampleWindDirectionSequenceDeg,
    describeWindRegime,
    windCompassFromAzimuth,
    azimuthForWindFromBearing,
    windSpeedColor
};

const BRUSH_R = 1.64; // Exact BRUSH_R from Reference-5079e133 `sdf-erosion-suite.js`
let _simLayerSeq = 1;

function clamp(v, lo, hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

function smoothstep(e0, e1, x)
{
    const t = clamp((x - e0) / Math.max(1e-9, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

/*==========================================================================================================================================
                                         1. EXACT 5079e133 PRNG, HASH & 3D SCALAR FIELD
===========================================================================================================================================*/

export function hashSeed5079(seed)
{
    const str = String(seed ?? 1337);
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0; i < str.length; i++)
    {
        const k = str.charCodeAt(i);
        h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
        h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
        h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
        h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

export function createRng5079(seed = 1337)
{
    let [a, b, c, d] = hashSeed5079(seed);
    function nextU32()
    {
        a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
        let t = (a + b) | 0;
        a = b ^ (b >>> 9);
        b = (c + (c << 3)) | 0;
        c = (c << 21) | (c >>> 11);
        d = (d + 1) | 0;
        t = (t + d) | 0;
        c = (c + t) | 0;
        return t >>> 0;
    }
    function float()
    {
        return nextU32() / 4294967296;
    }
    function fork(label)
    {
        return createRng5079(`${seed}:${label}:${nextU32()}`);
    }
    return { nextU32, float, fork };
}

export function hash3u5079(ix, iy, iz, salt = 0)
{
    let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(salt, 1597334677)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
}

export function u32ToUnit5079(h)
{
    return (h >>> 0) * 2.3283064365386963e-10;
}

/** Exact C2 quintic 3D scalar field in [-1, 1] from Reference-5079e133 `src/core/spatial-noise.js`. */
export function scalarField3D5079(x, y, z, salt = 0)
{
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;

    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

    const c000 = u32ToUnit5079(hash3u5079(ix, iy, iz, salt)) * 2 - 1;
    const c100 = u32ToUnit5079(hash3u5079(ix + 1, iy, iz, salt)) * 2 - 1;
    const c010 = u32ToUnit5079(hash3u5079(ix, iy + 1, iz, salt)) * 2 - 1;
    const c110 = u32ToUnit5079(hash3u5079(ix + 1, iy + 1, iz, salt)) * 2 - 1;
    const c001 = u32ToUnit5079(hash3u5079(ix, iy, iz + 1, salt)) * 2 - 1;
    const c101 = u32ToUnit5079(hash3u5079(ix + 1, iy, iz + 1, salt)) * 2 - 1;
    const c011 = u32ToUnit5079(hash3u5079(ix, iy + 1, iz + 1, salt)) * 2 - 1;
    const c111 = u32ToUnit5079(hash3u5079(ix + 1, iy + 1, iz + 1, salt)) * 2 - 1;

    const x00 = c000 + (c100 - c000) * ux;
    const x10 = c010 + (c110 - c010) * ux;
    const x01 = c001 + (c101 - c001) * ux;
    const x11 = c011 + (c111 - c011) * ux;
    const y0 = x00 + (x10 - x00) * uy;
    const y1 = x01 + (x11 - x01) * uy;
    return y0 + (y1 - y0) * uz;
}

/**
 * Exact non-periodic 3D domain-warped lithologic competency & warped bedding softness in [0.56, 1.48]
 * from Reference-5079e133 `src/geology/rain-erosion.js`.
 */
export function structuralRockWeakness3D5079(wx, wy, wz, opts = {})
{
    const dipRad = ((Number(opts.dipAngle) || 12) * Math.PI) / 180;
    const strikeRad = ((Number(opts.strikeAngle) || 24) * Math.PI) / 180;
    const jointDensity = clamp(Number(opts.jointDensity ?? 0.55), 0.1, 1.2);
    const cleavage = clamp(Number(opts.cleavageSharpness ?? 0.65), 0.1, 1.0);
    const salt = ((Number(opts.seedSalt ?? opts.seed) || 4029) ^ 0x3c6ef372) | 0;

    const cs = Math.cos(strikeRad), ss = Math.sin(strikeRad);
    const rx = wx * cs - wz * ss;
    const rz = wx * ss + wz * cs;
    const bedCoord = wy * Math.cos(dipRad) + rx * Math.sin(dipRad);

    const w1 = scalarField3D5079(wx * 0.21, wy * 0.21, wz * 0.21, salt);
    const w2 = scalarField3D5079(wx * 0.47 + 7.3, wy * 0.43 - 3.1, wz * 0.47 + 5.9, salt ^ 0x27d4eb2d);
    const qx = rx + w1 * 1.65 + w2 * 0.65;
    const qy = bedCoord + w1 * 0.95 + w2 * 0.42;
    const qz = rz - w1 * 1.45 + w2 * 0.68;

    const strataPocket = scalarField3D5079(qx * 0.24, qy * 0.85, qz * 0.24, salt ^ 0x165667b1);
    const blockPocket = scalarField3D5079(
        qx * (0.36 + 0.42 * jointDensity),
        qy * (0.36 + 0.35 * jointDensity),
        qz * (0.36 + 0.42 * jointDensity),
        salt ^ 0x9e3779b9
    );
    const pocketWeakness = 0.52 * strataPocket + 0.48 * blockPocket;
    const contrast = 0.28 + 0.52 * cleavage;
    return clamp(1.0 + contrast * pocketWeakness, 0.56, 1.48);
}

/** Exact 3D quadratic Godunov upwind Eikonal solver from Reference-5079e133 `rain-erosion.js`. */
function solveGodunov3D(a0, a1, a2, h)
{
    let x = a0, y = a1, z = a2;
    if (x > y) { const t = x; x = y; y = t; }
    if (y > z) { const t = y; y = z; z = t; }
    if (x > y) { const t = x; x = y; y = t; }
    if (!Number.isFinite(x)) return NaN;

    let d = x + h;
    if (d <= y) return d;

    const sum2 = x + y;
    const disc2 = 2 * h * h - (y - x) * (y - x);
    d = 0.5 * (sum2 + Math.sqrt(Math.max(0, disc2)));
    if (d <= z) return d;

    const sum3 = x + y + z;
    const sqSum = x * x + y * y + z * z;
    const disc3 = Math.max(0, sum3 * sum3 - 3 * (sqSum - h * h));
    return (sum3 + Math.sqrt(disc3)) / 3;
}

/**
 * Exact narrow-band Godunov Eikonal redistancing from Reference-5079e133 `rain-erosion.js`.
 * Keeps every zero-crossing interface node pinned so carved flutes/notches never drift.
 */
export function redistanceSdfNarrowBand5079(sdf, beforeValues = null, bandVoxels = 3.0, passes = 2)
{
    if (!sdf || !sdf.values || passes <= 0) return;
    const { nx, ny, nz, strideY, strideZ, voxelSize: h, values } = sdf;
    const bandDist = Math.max(1.5, bandVoxels) * h;

    let nearModified = null;
    if (beforeValues && beforeValues.length === values.length)
    {
        nearModified = new Uint8Array(values.length);
        for (let iz = 1; iz < nz - 1; iz++)
        {
            const zOff = iz * strideZ;
            for (let iy = 1; iy < ny - 1; iy++)
            {
                const yzOff = zOff + iy * strideY;
                for (let ix = 1; ix < nx - 1; ix++)
                {
                    const idx = yzOff + ix;
                    const v = values[idx], b = beforeValues[idx];
                    if (Number.isFinite(v) && Number.isFinite(b) && Math.abs(v - b) > 1e-6)
                    {
                        nearModified[idx] = 1;
                        nearModified[idx - 1] = 1; nearModified[idx + 1] = 1;
                        nearModified[idx - strideY] = 1; nearModified[idx + strideY] = 1;
                        nearModified[idx - strideZ] = 1; nearModified[idx + strideZ] = 1;
                    }
                }
            }
        }
    }

    const activeIdx = [];
    for (let iz = 1; iz < nz - 1; iz++)
    {
        const zOff = iz * strideZ;
        for (let iy = 1; iy < ny - 1; iy++)
        {
            const yzOff = zOff + iy * strideY;
            for (let ix = 1; ix < nx - 1; ix++)
            {
                const idx = yzOff + ix;
                if (nearModified && !nearModified[idx]) continue;
                const c = values[idx];
                if (!Number.isFinite(c) || c === 0 || Math.abs(c) > bandDist) continue;
                const hasCross =
                    (Number.isFinite(values[idx - 1]) && values[idx - 1] * c <= 0) ||
                    (Number.isFinite(values[idx + 1]) && values[idx + 1] * c <= 0) ||
                    (Number.isFinite(values[idx - strideY]) && values[idx - strideY] * c <= 0) ||
                    (Number.isFinite(values[idx + strideY]) && values[idx + strideY] * c <= 0) ||
                    (Number.isFinite(values[idx - strideZ]) && values[idx - strideZ] * c <= 0) ||
                    (Number.isFinite(values[idx + strideZ]) && values[idx + strideZ] * c <= 0);
                if (!hasCross) activeIdx.push(idx);
            }
        }
    }
    if (activeIdx.length === 0) return;

    const nextVals = new Float32Array(activeIdx.length);
    for (let pass = 0; pass < passes; pass++)
    {
        for (let k = 0; k < activeIdx.length; k++)
        {
            const idx = activeIdx[k];
            const old = values[idx];
            const sign = old >= 0 ? 1 : -1;
            const pickUpwind = (idxNeg, idxPos) =>
            {
                let best = Infinity;
                const vNeg = values[idxNeg];
                const vPos = values[idxPos];
                if (Number.isFinite(vNeg) && vNeg * sign >= 0) best = Math.min(best, Math.abs(vNeg));
                if (Number.isFinite(vPos) && vPos * sign >= 0) best = Math.min(best, Math.abs(vPos));
                return best;
            };
            const ax = pickUpwind(idx - 1, idx + 1);
            const ay = pickUpwind(idx - strideY, idx + strideY);
            const az = pickUpwind(idx - strideZ, idx + strideZ);
            const solved = solveGodunov3D(ax, ay, az, h);
            if (Number.isFinite(solved))
            {
                const clampedMag = Math.min(bandDist * 1.25, solved);
                nextVals[k] = sign * (0.78 * clampedMag + 0.22 * Math.abs(old));
            }
            else
            {
                nextVals[k] = old;
            }
        }
        for (let k = 0; k < activeIdx.length; k++)
        {
            values[activeIdx[k]] = nextVals[k];
        }
    }
}

/*==========================================================================================================================================
                                         2. SIMULATION LAYER CATALOG & PRESETS (5079e133 STYLE)
===========================================================================================================================================*/

export const ROCK2_SIM_LAYER_CATALOG = [
    {
        type: 'wind_erosion',
        name: 'Wind Erosion & Sandblasting (5079e133)',
        shortBadge: 'WIND SIM',
        accent: '#5eead4',
        reads: ['3D SDF Volume', 'Surface Normals', '3D Hardness', 'Bedding/Joints'],
        writes: ['3D SDF Volume', 'Aeolian Patina', 'Lee Sand Aprons'],
        desc: 'Exact 5079e133 3D SDF saltating-grain wind erosion: weather-spell wind regimes with smooth frontal shifts, 3D turbulent gust wander, obstacle wrap-around flow, multi-distance upwind shelter, head-on & tangential flank abrasion, 3D domain-warped aeolian fluting, basal saltation-curtain undercutting, and lee-wake sand deposition.',
        defaults: {
            windShiftMode: 1,        // 0=fixed, 1=variable wind rose, 2=weather fronts, 3=full wind rose
            windAzimuth: 35,         // Prevailing wind direction (deg, blown TOWARD)
            windShiftRange: 55,      // Wind-rose spread / sector half-range (deg)
            windShiftPeriod: 720,    // Sim steps per weather-pattern cycle
            windShiftSectors: 5,     // Sectors for mode 2 (weather fronts)
            windShiftCycles: 1.0,    // Cycles spanned during full bake
            amount: 0.72,            // Overall wind erosion strength [0..1]
            windSpeed: 0.68,         // Saltation grain speed [0.05..1.5]
            windTurbulence: 0.45,    // 3D gust yaw/pitch wander [0..1]
            windStreamlining: 0.65,  // Obstacle wrap-around & lee shelter [0..1]
            windSandSupply: 0.68,    // Abrasive saltation sand supply [0..1]
            windCurtainHeight: 0.42, // Basal saltation-curtain undercut height [0.03..1]
            windFluting: 0.65,       // 3D domain-warped aeolian fluting/scallops [0..1]
            edgeProtection: 0.68,    // Convex-edge curvature protection [0..1]
            dipAngle: 14,            // Structural bedding dip (deg)
            strikeAngle: 22,         // Structural bedding strike (deg)
            jointDensity: 0.55,      // 3D structural joint weakness density
            cleavageSharpness: 0.68, // Lithologic competency contrast
            particlesPerFrame: 180,  // Realtime saltating grains stepped per animation frame
            bakeParticles: 7000,     // Grains for 1-click full-cycle bake
            seed: 4029
        },
        controls: [
            { key: 'windAzimuth', label: 'Prevailing Wind Direction', min: -180, max: 180, step: 1, decimals: 0, unit: '°' },
            { key: 'windShiftRange', label: 'Wind-Rose Spread / Range', min: 0, max: 180, step: 5, decimals: 0, unit: '°' },
            { key: 'windShiftPeriod', label: 'Weather-Pattern Cycle', min: 240, max: 3600, step: 20, decimals: 0, unit: ' st' },
            { key: 'windShiftSectors', label: 'Weather-Front Sectors', min: 2, max: 9, step: 1, decimals: 0, unit: '' },
            { key: 'amount', label: 'Wind Erosion Strength', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'windSpeed', label: 'Wind Speed', min: 0.05, max: 1.50, step: 0.02, decimals: 2, unit: '×' },
            { key: 'windTurbulence', label: 'Turbulent Gust Wander', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'windStreamlining', label: 'Obstacle Wrap & Lee Shelter', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'windSandSupply', label: 'Abrasive Sand Supply', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'windCurtainHeight', label: 'Saltation Curtain Undercut', min: 0.03, max: 1.0, step: 0.02, decimals: 2, unit: '×H' },
            { key: 'windFluting', label: '3D Aeolian Fluting / Scallops', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'edgeProtection', label: 'Convex Edge Protection', min: 0.0, max: 1.0, step: 0.02, decimals: 2, unit: 'w' },
            { key: 'dipAngle', label: 'Strata Dip Angle', min: -45, max: 45, step: 1, decimals: 0, unit: '°' },
            { key: 'jointDensity', label: 'Structural Joint Weakness', min: 0.10, max: 1.20, step: 0.02, decimals: 2, unit: '×' },
            { key: 'particlesPerFrame', label: 'Realtime Grains / Frame', min: 40, max: 420, step: 10, decimals: 0, unit: '/f' }
        ]
    }
];

export const ROCK2_SIM_PRESETS = [
    {
        id: 'wind_variable_rose',
        name: 'Variable Wind Rose',
        shortBadge: '5079 ROSE',
        subtitle: 'Exact 5079e133 prevailing-weighted 8-sector weather spells with smooth frontal transitions, basal undercutting & 3D aeolian fluting',
        layers: [
            {
                type: 'wind_erosion',
                name: 'Variable Wind Rose (5079e133)',
                params: {
                    windShiftMode: 1,
                    windAzimuth: 35,
                    windShiftRange: 55,
                    windShiftPeriod: 720,
                    amount: 0.74,
                    windSpeed: 0.70,
                    windTurbulence: 0.45,
                    windStreamlining: 0.65,
                    windSandSupply: 0.72,
                    windCurtainHeight: 0.42,
                    windFluting: 0.68,
                    edgeProtection: 0.66,
                    particlesPerFrame: 180
                }
            }
        ]
    },
    {
        id: 'wind_desert_sandblast',
        name: 'Prevailing Sandblast',
        shortBadge: 'FIXED',
        subtitle: 'Strong unidirectional desert trade-wind carving deep basal saltation-curtain undercuts, sculpted windward prows & lee sand tails',
        layers: [
            {
                type: 'wind_erosion',
                name: 'Prevailing Desert Sandblast',
                params: {
                    windShiftMode: 0,
                    windAzimuth: 25,
                    windShiftRange: 0,
                    amount: 0.85,
                    windSpeed: 0.88,
                    windTurbulence: 0.36,
                    windStreamlining: 0.78,
                    windSandSupply: 0.85,
                    windCurtainHeight: 0.36,
                    windFluting: 0.78,
                    edgeProtection: 0.62,
                    particlesPerFrame: 200
                }
            }
        ]
    },
    {
        id: 'wind_weather_fronts',
        name: 'Weather Fronts Yardang',
        shortBadge: 'FRONTS',
        subtitle: '5 weather-front sectors across ±75° veering/backing smoothly to streamline yardang flanks and carve asymmetric wind alcoves',
        layers: [
            {
                type: 'wind_erosion',
                name: 'Weather Fronts Corridor',
                params: {
                    windShiftMode: 2,
                    windAzimuth: -20,
                    windShiftRange: 75,
                    windShiftSectors: 5,
                    windShiftPeriod: 640,
                    amount: 0.78,
                    windSpeed: 0.76,
                    windTurbulence: 0.52,
                    windStreamlining: 0.72,
                    windSandSupply: 0.74,
                    windCurtainHeight: 0.46,
                    windFluting: 0.74,
                    edgeProtection: 0.65,
                    particlesPerFrame: 190
                }
            }
        ]
    },
    {
        id: 'wind_full_360',
        name: 'Full 360° Wind Rose',
        shortBadge: '360° ROSE',
        subtitle: 'Equal quota weather spells across all 8 compass sectors for all-around mushroom rock / pedestal undercutting & ventifact facets',
        layers: [
            {
                type: 'wind_erosion',
                name: 'Full 360° Wind Rose',
                params: {
                    windShiftMode: 3,
                    windAzimuth: 0,
                    windShiftRange: 180,
                    windShiftPeriod: 600,
                    amount: 0.76,
                    windSpeed: 0.72,
                    windTurbulence: 0.48,
                    windStreamlining: 0.68,
                    windSandSupply: 0.75,
                    windCurtainHeight: 0.38,
                    windFluting: 0.64,
                    edgeProtection: 0.68,
                    particlesPerFrame: 200
                }
            }
        ]
    }
];

export function getRock2SimSpec(type)
{
    return ROCK2_SIM_LAYER_CATALOG.find(c => c.type === type) || ROCK2_SIM_LAYER_CATALOG[0];
}

export function getRock2SimPreset(presetId)
{
    return ROCK2_SIM_PRESETS.find(p => p.id === presetId) || ROCK2_SIM_PRESETS[0];
}

export function createRock2SimLayer(type = 'wind_erosion', overrides = {})
{
    const spec = getRock2SimSpec(type);
    const id = overrides.id || `r2s_${_simLayerSeq++}_${Math.random().toString(36).slice(2, 6)}`;
    return {
        id,
        type: spec.type,
        name: overrides.name || spec.name,
        enabled: overrides.enabled !== false,
        solo: !!overrides.solo,
        params: {
            ...spec.defaults,
            ...(overrides.params || {})
        }
    };
}

export function cloneRock2SimLayer(layer)
{
    if (!layer) return createRock2SimLayer();
    return createRock2SimLayer(layer.type, {
        name: `${layer.name} Copy`,
        enabled: layer.enabled,
        solo: false,
        params: { ...(layer.params || {}) }
    });
}

export function buildRock2SimPresetLayers(presetId = 'wind_variable_rose')
{
    const preset = getRock2SimPreset(presetId);
    return (preset.layers || []).map(item => createRock2SimLayer(item.type, {
        name: item.name,
        enabled: item.enabled !== false,
        params: { ...(item.params || {}) }
    }));
}

export function serializeRock2SimStack(simStack = [])
{
    return (Array.isArray(simStack) ? simStack : []).map(l => ({
        id: l.id,
        type: l.type,
        name: l.name,
        enabled: l.enabled !== false,
        solo: !!l.solo,
        params: { ...(l.params || {}) }
    }));
}

export function deserializeRock2SimStack(rawStack)
{
    if (!Array.isArray(rawStack)) return [];
    return rawStack.map(l => createRock2SimLayer(l.type, {
        id: l.id,
        name: l.name,
        enabled: l.enabled !== false,
        solo: !!l.solo,
        params: l.params || {}
    }));
}

export function summarizeWindSimLayer(layer)
{
    const p = layer?.params || {};
    const modeVal = windShiftModeValue(p.windShiftMode, 'variable');
    const shift = modeVal === 3
        ? 'full wind rose'
        : modeVal === 2
            ? `fronts ±${Math.round(p.windShiftRange ?? 55)}°`
            : modeVal === 1
                ? `var rose ${Math.round(p.windShiftRange ?? 55)}°`
                : 'fixed dir';
    const c = windCompassFromAzimuth(p.windAzimuth ?? 35);
    return `${Math.round((p.windSpeed ?? 0.68) * 100)}% FROM ${c.fromPoint} · ${shift} · amt ${Math.round((p.amount ?? 0.72) * 100)}%`;
}

/*==========================================================================================================================================
                                         3. GEOLOGICAL HARDNESS EVALUATOR FOR ROCKFORMATION 2.0
===========================================================================================================================================*/

/**
 * Provides a physically grounded 3D rock hardness field in [0.18, 0.94] matching
 * 5079e133's `evaluator.evalHardness(x, y, z)` contract: differential horizontal/dipping
 * sandstone-shale beds + caprock resistance near the summit + soft basal zones.
 */
export function createRock2HardnessEvaluator(bounds, params = {})
{
    const minY = bounds?.minY ?? 0;
    const maxY = bounds?.maxY ?? 4;
    const spanY = Math.max(0.5, maxY - minY);
    const dipRad = ((Number(params.dipAngle) || 14) * Math.PI) / 180;
    const strikeRad = ((Number(params.strikeAngle) || 22) * Math.PI) / 180;
    const cs = Math.cos(strikeRad), ss = Math.sin(strikeRad);
    const salt = ((Number(params.seed) || 4029) ^ 0x517cc1b7) | 0;

    return function evalHardness(wx, wy, wz)
    {
        const yN = clamp((wy - minY) / spanY, 0, 1);
        const rx = wx * cs - wz * ss;
        const bedY = wy * Math.cos(dipRad) + rx * Math.sin(dipRad);
        const warp = scalarField3D5079(wx * 0.28, wy * 0.28, wz * 0.28, salt) * 0.55;
        const bedSignal = scalarField3D5079(wx * 0.14, (bedY + warp) * 1.15, wz * 0.14, salt ^ 0x27d4eb2d);
        const capBoost = smoothstep(0.68, 0.95, yN) * 0.16;
        const baseSoft = (1 - smoothstep(0.0, 0.28, yN)) * 0.10;
        return clamp(0.54 + 0.26 * bedSignal + capBoost - baseSoft, 0.18, 0.94);
    };
}

/*==========================================================================================================================================
                                         4. STATEFUL REALTIME 5079e133 3D SDF WIND SIMULATION SESSION
===========================================================================================================================================*/

export class RockWindSimSession
{
    /**
     * @param {object} config
     * @param {number} config.nx
     * @param {number} config.ny
     * @param {number} config.nz
     * @param {ArrayLike<number>} config.volMin [minX, minY, minZ]
     * @param {ArrayLike<number>} config.volMax [maxX, maxY, maxZ]
     * @param {Float32Array} config.rgba RGBA volume buffer (length = nx*ny*nz*4; R = phi, GBA = albedo)
     * @param {number} [config.groundY=0]
     * @param {number} [config.seed=4029]
     */
    constructor(config)
    {
        this.nx = config.nx | 0;
        this.ny = config.ny | 0;
        this.nz = config.nz | 0;
        this.strideY = this.nx;
        this.strideZ = this.nx * this.ny;
        this.totalVoxels = this.nx * this.ny * this.nz;

        this.volMin = new Float32Array([config.volMin[0], config.volMin[1], config.volMin[2]]);
        this.volMax = new Float32Array([config.volMax[0], config.volMax[1], config.volMax[2]]);

        this.spanX = Math.max(1e-4, this.volMax[0] - this.volMin[0]);
        this.spanY = Math.max(1e-4, this.volMax[1] - this.volMin[1]);
        this.spanZ = Math.max(1e-4, this.volMax[2] - this.volMin[2]);

        this.hx = this.spanX / this.nx;
        this.hy = this.spanY / this.ny;
        this.hz = this.spanZ / this.nz;
        this.voxelSize = Math.cbrt(this.hx * this.hy * this.hz);
        this.h = this.voxelSize;

        // Texel-center origins matching WebGL2 3D texture `(i + 0.5) / res`
        this.originX = this.volMin[0] + 0.5 * this.hx;
        this.originY = this.volMin[1] + 0.5 * this.hy;
        this.originZ = this.volMin[2] + 0.5 * this.hz;

        this.minX = this.originX + 1.5 * this.hx;
        this.maxX = this.originX + (this.nx - 2.5) * this.hx;
        this.minY = this.originY + 1.5 * this.hy;
        this.maxY = this.originY + (this.ny - 2.5) * this.hy;
        this.minZ = this.originZ + 1.5 * this.hz;
        this.maxZ = this.originZ + (this.nz - 2.5) * this.hz;

        this.centerX = 0.5 * (this.volMin[0] + this.volMax[0]);
        this.centerY = 0.5 * (this.volMin[1] + this.volMax[1]);
        this.centerZ = 0.5 * (this.volMin[2] + this.volMax[2]);

        this.rgba = new Float32Array(config.rgba);
        this.baseRgba = new Float32Array(config.rgba);
        this.values = new Float32Array(this.totalVoxels);
        this.baseValues = new Float32Array(this.totalVoxels);
        this.carveTotals = new Float32Array(this.totalVoxels);

        for (let i = 0; i < this.totalVoxels; i++)
        {
            const phi = this.rgba[i * 4];
            this.values[i] = phi;
            this.baseValues[i] = phi;
        }

        // Scan solid rock surface bounds (`phi <= 0`) so curtainHeight & back-casting match 5079e133 exactly
        this._scanSurfaceBounds();

        this.groundY = Number.isFinite(config.groundY) ? config.groundY : 0.0;
        this.seed = (config.seed ?? 4029) | 0;
        this.rng = createRng5079(`${this.seed}:sdf-wind-erosion`);

        // Pre-allocated scratch buffers (zero per-frame GC pauses!)
        this._sg = new Float64Array(4);
        this._hit = new Float64Array(3);
        this._proj = new Float64Array(3);
        this._brushIdx = new Int32Array(128);
        this._brushW = new Float32Array(128);
        this._frameDirtyMask = new Uint8Array(this.totalVoxels);
        this._frameDirtyList = new Int32Array(Math.min(this.totalVoxels, 262144));
        this._frameDirtyCount = 0;
        this._modifiedFlag = new Uint8Array(this.totalVoxels);
        this.dirtyZMin = this.nz;
        this.dirtyZMax = -1;

        // Live debug trail ring buffer (recent 3D saltating grain paths)
        this.maxTrails = 52;
        this.recentTrails = [];

        this.stats = {
            particlesAttempted: 0,
            particles: 0,
            steps: 0,
            simStep: 0,
            currentCycle: 0,
            currentAzimuthDeg: 35,
            prevailingAzimuthDeg: 35,
            directionMode: 'variable',
            directionRangeDeg: 55,
            directionSamplesDeg: [],
            directionSectorOffsetsDeg: [...ROSE_OFFSETS_DEG],
            directionSectorCounts: new Array(8).fill(0),
            directionSectorShares: new Array(8).fill(0),
            erodedVolume: 0,
            depositedVolume: 0,
            abrasionEvents: 0,
            depositionEvents: 0,
            maxCarveDepth: 0,
            modifiedVoxels: 0,
            lastFrameMs: 0,
            totalElapsedMs: 0
        };
    }

    _scanSurfaceBounds()
    {
        let sMinX = Infinity, sMaxX = -Infinity;
        let sMinY = Infinity, sMaxY = -Infinity;
        let sMinZ = Infinity, sMaxZ = -Infinity;
        let solidCount = 0;
        const { nx, ny, nz, strideY, strideZ, values } = this;
        const thresh = this.h * 0.5;
        for (let iz = 0; iz < nz; iz++)
        {
            const wz = this.originZ + iz * this.hz;
            const zOff = iz * strideZ;
            for (let iy = 0; iy < ny; iy++)
            {
                const wy = this.originY + iy * this.hy;
                const yzOff = zOff + iy * strideY;
                for (let ix = 0; ix < nx; ix++)
                {
                    if (values[yzOff + ix] <= thresh)
                    {
                        const wx = this.originX + ix * this.hx;
                        if (wx < sMinX) sMinX = wx;
                        if (wx > sMaxX) sMaxX = wx;
                        if (wy < sMinY) sMinY = wy;
                        if (wy > sMaxY) sMaxY = wy;
                        if (wz < sMinZ) sMinZ = wz;
                        if (wz > sMaxZ) sMaxZ = wz;
                        solidCount++;
                    }
                }
            }
        }
        if (solidCount > 0)
        {
            this.surfaceMinX = sMinX; this.surfaceMaxX = sMaxX;
            this.surfaceMinY = sMinY; this.surfaceMaxY = sMaxY;
            this.surfaceMinZ = sMinZ; this.surfaceMaxZ = sMaxZ;
        }
        else
        {
            this.surfaceMinX = this.minX; this.surfaceMaxX = this.maxX;
            this.surfaceMinY = this.minY; this.surfaceMaxY = this.maxY;
            this.surfaceMinZ = this.minZ; this.surfaceMaxZ = this.maxZ;
        }
        this.surfaceHeight = Math.max(this.h, this.surfaceMaxY - this.surfaceMinY);
        this.centerX = 0.5 * (this.surfaceMinX + this.surfaceMaxX);
        this.centerY = 0.5 * (this.surfaceMinY + this.surfaceMaxY);
        this.centerZ = 0.5 * (this.surfaceMinZ + this.surfaceMaxZ);
        this.solidVoxelCount = solidCount;
    }

    reset(seedOverride = null)
    {
        this.values.set(this.baseValues);
        this.rgba.set(this.baseRgba);
        this.carveTotals.fill(0);
        this._modifiedFlag.fill(0);
        this.recentTrails.length = 0;
        this.dirtyZMin = 0;
        this.dirtyZMax = this.nz - 1;
        if (seedOverride !== null && seedOverride !== undefined)
        {
            this.seed = seedOverride | 0;
        }
        this.rng = createRng5079(`${this.seed}:sdf-wind-erosion`);
        this.stats.particlesAttempted = 0;
        this.stats.particles = 0;
        this.stats.steps = 0;
        this.stats.simStep = 0;
        this.stats.currentCycle = 0;
        this.stats.directionSectorCounts.fill(0);
        this.stats.directionSectorShares.fill(0);
        this.stats.erodedVolume = 0;
        this.stats.depositedVolume = 0;
        this.stats.abrasionEvents = 0;
        this.stats.depositionEvents = 0;
        this.stats.maxCarveDepth = 0;
        this.stats.modifiedVoxels = 0;
        this.stats.lastFrameMs = 0;
        this.stats.totalElapsedMs = 0;
    }

    insideInner(x, y, z)
    {
        return x >= this.minX && x <= this.maxX &&
               y >= this.minY && y <= this.maxY &&
               z >= this.minZ && z <= this.maxZ;
    }

    sampleGrad(wx, wy, wz)
    {
        const fx = clamp((wx - this.originX) / this.hx, 0, this.nx - 1.001);
        const fy = clamp((wy - this.originY) / this.hy, 0, this.ny - 1.001);
        const fz = clamp((wz - this.originZ) / this.hz, 0, this.nz - 1.001);
        const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
        const tx = fx - ix, ty = fy - iy, tz = fz - iz;
        const { strideY, strideZ, values, _sg: sg } = this;

        const base = ix + iy * strideY + iz * strideZ;
        const c000 = values[base];
        const c100 = values[base + 1];
        const c010 = values[base + strideY];
        const c110 = values[base + strideY + 1];
        const c001 = values[base + strideZ];
        const c101 = values[base + strideZ + 1];
        const c011 = values[base + strideZ + strideY];
        const c111 = values[base + strideZ + strideY + 1];

        const x00 = c000 + (c100 - c000) * tx;
        const x10 = c010 + (c110 - c010) * tx;
        const x01 = c001 + (c101 - c001) * tx;
        const x11 = c011 + (c111 - c011) * tx;
        const y0 = x00 + (x10 - x00) * ty;
        const y1 = x01 + (x11 - x01) * ty;
        sg[0] = y0 + (y1 - y0) * tz;

        const dx00 = c100 - c000, dx10 = c110 - c010, dx01 = c101 - c001, dx11 = c111 - c011;
        sg[1] = ((dx00 + (dx10 - dx00) * ty) * (1 - tz) + (dx01 + (dx11 - dx01) * ty) * tz) / this.hx;
        const dy00 = c010 - c000, dy10 = c110 - c100, dy01 = c011 - c001, dy11 = c111 - c101;
        sg[2] = ((dy00 + (dy10 - dy00) * tx) * (1 - tz) + (dy01 + (dy11 - dy01) * tx) * tz) / this.hy;
        const dz00 = c001 - c000, dz10 = c101 - c100, dz01 = c011 - c010, dz11 = c111 - c110;
        sg[3] = ((dz00 + (dz01 - dz00) * ty) * (1 - tx) + (dz10 + (dz11 - dz10) * ty) * tx) / this.hz;
        return sg;
    }

    sampleOnly(wx, wy, wz)
    {
        const fx = clamp((wx - this.originX) / this.hx, 0, this.nx - 1.001);
        const fy = clamp((wy - this.originY) / this.hy, 0, this.ny - 1.001);
        const fz = clamp((wz - this.originZ) / this.hz, 0, this.nz - 1.001);
        const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
        const tx = fx - ix, ty = fy - iy, tz = fz - iz;
        const { strideY, strideZ, values } = this;

        const base = ix + iy * strideY + iz * strideZ;
        const c000 = values[base];
        const c100 = values[base + 1];
        const c010 = values[base + strideY];
        const c110 = values[base + strideY + 1];
        const c001 = values[base + strideZ];
        const c101 = values[base + strideZ + 1];
        const c011 = values[base + strideZ + strideY];
        const c111 = values[base + strideZ + strideY + 1];

        const x00 = c000 + (c100 - c000) * tx;
        const x10 = c010 + (c110 - c010) * tx;
        const x01 = c001 + (c101 - c001) * tx;
        const x11 = c011 + (c111 - c011) * tx;
        const y0 = x00 + (x10 - x00) * ty;
        const y1 = x01 + (x11 - x01) * ty;
        return y0 + (y1 - y0) * tz;
    }

    /** Trilinear sample of both SDF phi and RGB albedo (for QEF Dual-Contour meshing of eroded rock!). */
    sampleSdfAndColor(wx, wy, wz, outCol = null)
    {
        const fx = clamp((wx - this.originX) / this.hx, 0, this.nx - 1.001);
        const fy = clamp((wy - this.originY) / this.hy, 0, this.ny - 1.001);
        const fz = clamp((wz - this.originZ) / this.hz, 0, this.nz - 1.001);
        const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
        const tx = fx - ix, ty = fy - iy, tz = fz - iz;
        const { strideY, strideZ, rgba } = this;

        const i000 = (ix + iy * strideY + iz * strideZ) * 4;
        const i100 = i000 + 4;
        const i010 = i000 + strideY * 4;
        const i110 = i010 + 4;
        const i001 = i000 + strideZ * 4;
        const i101 = i001 + 4;
        const i011 = i001 + strideY * 4;
        const i111 = i011 + 4;

        const lerp3 = (off) =>
        {
            const x00 = rgba[i000 + off] + (rgba[i100 + off] - rgba[i000 + off]) * tx;
            const x10 = rgba[i010 + off] + (rgba[i110 + off] - rgba[i010 + off]) * tx;
            const x01 = rgba[i001 + off] + (rgba[i101 + off] - rgba[i001 + off]) * tx;
            const x11 = rgba[i011 + off] + (rgba[i111 + off] - rgba[i011 + off]) * tx;
            const y0 = x00 + (x10 - x00) * ty;
            const y1 = x01 + (x11 - x01) * ty;
            return y0 + (y1 - y0) * tz;
        };

        const d = lerp3(0);
        if (outCol)
        {
            outCol.r = lerp3(1);
            outCol.g = lerp3(2);
            outCol.b = lerp3(3);
        }
        return d;
    }

    laplacianAt(wx, wy, wz)
    {
        const ix = clamp(Math.round((wx - this.originX) / this.hx), 1, this.nx - 2);
        const iy = clamp(Math.round((wy - this.originY) / this.hy), 1, this.ny - 2);
        const iz = clamp(Math.round((wz - this.originZ) / this.hz), 1, this.nz - 2);
        const { strideY, strideZ, values } = this;
        const idx = ix + iy * strideY + iz * strideZ;
        const c = values[idx];
        const lxx = (values[idx - 1] + values[idx + 1] - 2 * c) / (this.hx * this.hx);
        const lyy = (values[idx - strideY] + values[idx + strideY] - 2 * c) / (this.hy * this.hy);
        const lzz = (values[idx - strideZ] + values[idx + strideZ] - 2 * c) / (this.hz * this.hz);
        return lxx + lyy + lzz;
    }

    projectToSurface(wx, wy, wz)
    {
        let px = wx, py = wy, pz = wz;
        const sg = this._sg;
        for (let i = 0; i < 2; i++)
        {
            this.sampleGrad(px, py, pz);
            const gl = Math.hypot(sg[1], sg[2], sg[3]);
            if (gl < 1e-9) break;
            px -= (sg[1] / gl) * sg[0];
            py -= (sg[2] / gl) * sg[0];
            pz -= (sg[3] / gl) * sg[0];
        }
        this._proj[0] = px; this._proj[1] = py; this._proj[2] = pz;
        return this._proj;
    }

    traceRay(px, py, pz, dx, dy, dz, maxSteps = 480)
    {
        const dl = Math.hypot(dx, dy, dz);
        if (dl < 1e-12) return false;
        dx /= dl; dy /= dl; dz /= dl;
        const h = this.h;
        for (let i = 0; i < maxSteps; i++)
        {
            if (!this.insideInner(px, py, pz)) return false;
            const phi = this.sampleOnly(px, py, pz);
            if (phi <= 0.30 * h)
            {
                this._hit[0] = px; this._hit[1] = py; this._hit[2] = pz;
                return true;
            }
            const step = clamp(phi * 0.85, 0.55 * h, 4.0 * h);
            px += dx * step; py += dy * step; pz += dz * step;
        }
        return false;
    }

    _markDirty(idx, iz)
    {
        if (iz < this.dirtyZMin) this.dirtyZMin = iz;
        if (iz > this.dirtyZMax) this.dirtyZMax = iz;
        if (!this._modifiedFlag[idx])
        {
            this._modifiedFlag[idx] = 1;
            this.stats.modifiedVoxels++;
        }
        if (!this._frameDirtyMask[idx] && this._frameDirtyCount < this._frameDirtyList.length)
        {
            this._frameDirtyMask[idx] = 1;
            this._frameDirtyList[this._frameDirtyCount++] = idx;
        }
    }

    /** Exact sub-voxel C2 quartic brush (`BRUSH_R = 1.64`) from 5079e133 `sdf-erosion-suite.js`. */
    applyBrushAt(wx, wy, wz, delta, maxCarveDepth)
    {
        if (!Number.isFinite(delta) || Math.abs(delta) <= 1e-12) return 0;
        const { nx, ny, nz, hx, hy, hz, h, strideY, strideZ, values, rgba, carveTotals } = this;
        const band = 3.0 * h;
        const cx = Math.round((wx - this.originX) / hx);
        const cy = Math.round((wy - this.originY) / hy);
        const cz = Math.round((wz - this.originZ) / hz);
        const Rx = Math.ceil(BRUSH_R * (h / hx));
        const Ry = Math.ceil(BRUSH_R * (h / hy));
        const Rz = Math.ceil(BRUSH_R * (h / hz));

        let count = 0;
        let wSum = 0;
        const bIdx = this._brushIdx;
        const bW = this._brushW;

        for (let jz = cz - Rz; jz <= cz + Rz; jz++)
        {
            if (jz < 1 || jz > nz - 2) continue;
            const dz = this.originZ + jz * hz - wz;
            const zOff = jz * strideZ;
            for (let jy = cy - Ry; jy <= cy + Ry; jy++)
            {
                if (jy < 1 || jy > ny - 2) continue;
                const dy = this.originY + jy * hy - wy;
                const yzOff = zOff + jy * strideY;
                for (let jx = cx - Rx; jx <= cx + Rx; jx++)
                {
                    if (jx < 1 || jx > nx - 2) continue;
                    const dx = this.originX + jx * hx - wx;
                    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) / h;
                    if (dist > BRUSH_R || count >= bIdx.length) continue;
                    const u = dist / BRUSH_R;
                    const om = 1 - u * u;
                    const w = om * om;
                    bIdx[count] = yzOff + jx;
                    bW[count] = w;
                    count++;
                    wSum += w;
                }
            }
        }
        if (wSum <= 1e-12) return 0;

        let applied = 0;
        const invWSum = 1 / wSum;
        for (let i = 0; i < count; i++)
        {
            const idx = bIdx[i];
            const old = values[idx];
            if (!Number.isFinite(old) || old < -band || old > band) continue;
            let step = delta * (bW[i] * invWSum);
            if (step > 0)
            {
                const used = carveTotals[idx];
                const room = maxCarveDepth - used;
                if (room <= 0) continue;
                if (step > room) step = room;
                const newUsed = used + step;
                carveTotals[idx] = newUsed;
                if (newUsed > this.stats.maxCarveDepth) this.stats.maxCarveDepth = newUsed;
            }
            const next = clamp(old + step, -band * 1.35, band * 1.35);
            const diff = next - old;
            if (Math.abs(diff) <= 1e-12) continue;

            values[idx] = next;
            const p4 = idx * 4;
            rgba[p4] = next;

            // Subtle physical wind patina feedback in RGBA:
            //   Abrasion (diff > 0): exposes slightly fresher, lighter quartz/sandstone polish
            //   Lee Deposit (diff < 0): blends warm golden wind-blown sand apron
            if (diff > 0)
            {
                const k = clamp((diff / h) * 0.22, 0, 0.14);
                rgba[p4 + 1] = clamp(rgba[p4 + 1] + (0.76 - rgba[p4 + 1]) * k * 0.45, 0.05, 1.0);
                rgba[p4 + 2] = clamp(rgba[p4 + 2] + (0.68 - rgba[p4 + 2]) * k * 0.40, 0.05, 1.0);
                rgba[p4 + 3] = clamp(rgba[p4 + 3] + (0.56 - rgba[p4 + 3]) * k * 0.35, 0.05, 1.0);
            }
            else
            {
                const k = clamp((-diff / h) * 0.42, 0, 0.26);
                rgba[p4 + 1] = rgba[p4 + 1] + (0.78 - rgba[p4 + 1]) * k;
                rgba[p4 + 2] = rgba[p4 + 2] + (0.66 - rgba[p4 + 2]) * k;
                rgba[p4 + 3] = rgba[p4 + 3] + (0.46 - rgba[p4 + 3]) * k;
            }

            const iz = (idx / strideZ) | 0;
            this._markDirty(idx, iz);
            applied += diff;
        }
        return applied;
    }

    /** Exact `protectionMultiplier` from 5079e133 `sdf-erosion-suite.js`. */
    protectionMultiplier(wx, wy, wz, nnx, nny, nnz, opts = {})
    {
        const edgeProtection = clamp(opts.edgeProtection ?? 0.7, 0, 1);
        let hardness = 0.6;
        if (opts.hardnessAt)
        {
            const hv = opts.hardnessAt(wx, wy, wz);
            if (Number.isFinite(hv)) hardness = clamp(hv, 0, 1);
        }
        let m = 1 / (0.35 + 2.6 * hardness * hardness);

        const lap = this.laplacianAt(wx, wy, wz) * this.h;
        if (lap > 0.22)
        {
            const k = clamp((lap - 0.22) * 0.78, 0, 1);
            m *= Math.exp(-edgeProtection * 2.4 * k) * (1 - edgeProtection * 0.68 * k);
        }
        else if (lap < -0.10)
        {
            m *= 1 + 0.16 * clamp((-lap - 0.10) * 0.45, 0, 1);
        }
        if (opts.dipAngle !== undefined || opts.jointDensity !== undefined)
        {
            m *= structuralRockWeakness3D5079(wx, wy, wz, opts);
        }

        // Thin-wall protection: throttles erosion if rock behind the surface is thin (arches/fins!)
        const behind = this.sampleOnly(
            wx - nnx * 3 * this.h,
            wy - nny * 3 * this.h,
            wz - nnz * 3 * this.h
        );
        if (behind > -1.6 * this.h) m *= 0.22;
        return m;
    }

    /** Incremental narrow-band Godunov redistancing strictly over voxels modified in this frame (< 0.4 ms). */
    _redistanceFrameDirtyHalo(passes = 2)
    {
        const nDirty = this._frameDirtyCount;
        if (nDirty === 0) return;

        const { nx, ny, nz, strideY, strideZ, values, rgba, h } = this;
        const bandDist = 3.0 * h;
        const activeIdx = [];
        const visited = new Set();

        const checkAdd = (idx) =>
        {
            if (visited.has(idx)) return;
            visited.add(idx);
            const iz = (idx / strideZ) | 0;
            const rem = idx - iz * strideZ;
            const iy = (rem / strideY) | 0;
            const ix = rem - iy * strideY;
            if (ix <= 0 || ix >= nx - 1 || iy <= 0 || iy >= ny - 1 || iz <= 0 || iz >= nz - 1) return;
            const c = values[idx];
            if (!Number.isFinite(c) || c === 0 || Math.abs(c) > bandDist) return;
            const hasCross =
                (values[idx - 1] * c <= 0) ||
                (values[idx + 1] * c <= 0) ||
                (values[idx - strideY] * c <= 0) ||
                (values[idx + strideY] * c <= 0) ||
                (values[idx - strideZ] * c <= 0) ||
                (values[idx + strideZ] * c <= 0);
            if (!hasCross) activeIdx.push(idx);
        };

        for (let i = 0; i < nDirty; i++)
        {
            const idx = this._frameDirtyList[i];
            this._frameDirtyMask[idx] = 0;
            checkAdd(idx);
            checkAdd(idx - 1); checkAdd(idx + 1);
            checkAdd(idx - strideY); checkAdd(idx + strideY);
            checkAdd(idx - strideZ); checkAdd(idx + strideZ);
        }
        this._frameDirtyCount = 0;
        if (activeIdx.length === 0) return;

        const nextVals = new Float32Array(activeIdx.length);
        for (let pass = 0; pass < passes; pass++)
        {
            for (let k = 0; k < activeIdx.length; k++)
            {
                const idx = activeIdx[k];
                const old = values[idx];
                const sign = old >= 0 ? 1 : -1;
                const pickUpwind = (iNeg, iPos) =>
                {
                    let best = Infinity;
                    const vNeg = values[iNeg], vPos = values[iPos];
                    if (Number.isFinite(vNeg) && vNeg * sign >= 0) best = Math.min(best, Math.abs(vNeg));
                    if (Number.isFinite(vPos) && vPos * sign >= 0) best = Math.min(best, Math.abs(vPos));
                    return best;
                };
                const ax = pickUpwind(idx - 1, idx + 1);
                const ay = pickUpwind(idx - strideY, idx + strideY);
                const az = pickUpwind(idx - strideZ, idx + strideZ);
                const solved = solveGodunov3D(ax, ay, az, h);
                if (Number.isFinite(solved))
                {
                    const clampedMag = Math.min(bandDist * 1.25, solved);
                    nextVals[k] = sign * (0.78 * clampedMag + 0.22 * Math.abs(old));
                }
                else
                {
                    nextVals[k] = old;
                }
            }
            for (let k = 0; k < activeIdx.length; k++)
            {
                const idx = activeIdx[k];
                const nv = nextVals[k];
                values[idx] = nv;
                rgba[idx * 4] = nv;
                const iz = (idx / strideZ) | 0;
                if (iz < this.dirtyZMin) this.dirtyZMin = iz;
                if (iz > this.dirtyZMax) this.dirtyZMax = iz;
            }
        }
    }

    /**
     * Advance the exact 5079e133 `erodeSdfWithWind` saltation solver by `particleCount` grains.
     * Supports BOTH live realtime frame stepping (`mode: 'realtime'`) and deterministic full-cycle bake (`mode: 'bake'`).
     *
     * @param {number} particleCount
     * @param {object} params Wind layer params (matching 5079e133 `wind-erosion` / `erodeSdfWithWind` options)
     * @param {object} [opts]
     * @returns {object} Frame/batch delta summary + updated cumulative stats
     */
    stepWindParticles(particleCount, params = {}, opts = {})
    {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const count = Math.max(0, Math.round(particleCount || 0));
        const amount = clamp(params.amount ?? 0.72, 0, 1);
        if (count <= 0 || amount <= 0)
        {
            return { dirtyZMin: this.nz, dirtyZMax: -1, erodedDelta: 0, depositedDelta: 0, stats: this.stats };
        }

        const prevailingAzimuthDeg = params.windAzimuth ?? params.azimuthDeg ?? 35;
        const windRegime = {
            windAzimuth: prevailingAzimuthDeg,
            windShiftMode: params.windShiftMode ?? params.shiftMode ?? 'variable',
            windShiftRange: params.windShiftRange ?? params.shiftRangeDeg ?? 55,
            windShiftSectors: params.windShiftSectors ?? params.shiftSectors ?? 5,
            windShiftPeriod: params.windShiftPeriod ?? 720,
            windShiftEpisodes: params.windShiftEpisodes ?? params.shiftEpisodes,
            seed: params.seed ?? this.seed
        };
        const shiftMode = normalizeWindShiftMode(windRegime.windShiftMode);
        const shiftCycles = clamp(
            Number(params.windShiftCycles ?? params.shiftCycles ?? (shiftMode === 'fixed' ? 0 : 1)),
            0, 12
        );

        const turbulence = clamp(params.windTurbulence ?? params.turbulence ?? 0.45, 0, 1);
        const streamlining = clamp(params.windStreamlining ?? params.streamlining ?? 0.65, 0, 1);
        const sandSupply = clamp(params.windSandSupply ?? params.sandSupply ?? 0.65, 0, 1);
        const fluting = clamp(params.windFluting ?? params.fluting ?? 0.65, 0, 1);
        const curtainHeight = clamp(params.windCurtainHeight ?? params.curtainHeight ?? 0.42, 0.03, 1);
        const baseSpeed = clamp(params.windSpeed ?? params.speed ?? 0.62, 0.05, 1.5);
        const edgeProtection = clamp(params.edgeProtection ?? 0.70, 0, 1);
        const seedSalt = ((params.seed ?? this.seed ?? 0x51ab3d) | 0);
        const groundY = Number.isFinite(opts.groundY) ? opts.groundY : this.groundY;
        const hardnessAt = opts.hardnessAt || createRock2HardnessEvaluator(
            { minY: this.surfaceMinY, maxY: this.surfaceMaxY },
            params
        );
        const protectOpts = {
            edgeProtection,
            hardnessAt,
            dipAngle: params.dipAngle ?? 14,
            strikeAngle: params.strikeAngle ?? 22,
            jointDensity: params.jointDensity ?? 0.55,
            cleavageSharpness: params.cleavageSharpness ?? 0.68,
            seedSalt
        };

        const isBakeMode = opts.mode === 'bake';
        const recordTrails = opts.recordTrails !== false;
        const trailStride = Math.max(1, Math.floor(count / (isBakeMode ? 28 : 6)));
        const maxCarveDepth = this.h * (2.0 + 8.0 * amount);
        const { h, surfaceMinX, surfaceMaxX, surfaceMinY, surfaceMinZ, surfaceMaxZ, surfaceHeight } = this;
        const maxSteps = Math.round(clamp(Math.max(this.nx, this.ny, this.nz) * 2.0, 200, 640));
        const surfaceAlongSpanFor = (windX, windZ) =>
            Math.abs((surfaceMaxX - surfaceMinX) * windX) + Math.abs((surfaceMaxZ - surfaceMinZ) * windZ);
        const rand = () => this.rng.float();

        this.dirtyZMin = this.nz;
        this.dirtyZMax = -1;
        this._frameDirtyCount = 0;

        let erodedDelta = 0;
        let depositedDelta = 0;
        let lastAzDeg = prevailingAzimuthDeg;
        let lastCycle = this.stats.currentCycle;

        for (let pIdx = 0; pIdx < count; pIdx++)
        {
            let cycleVal;
            if (isBakeMode)
            {
                const regimeFraction = count > 1 ? pIdx / (count - 1) : 0;
                cycleVal = regimeFraction * shiftCycles;
            }
            else
            {
                // Realtime continuous weather-pattern clock:
                // Scale simStep so one weather-pattern period (~720 steps) corresponds to ~7,200 grains
                // (~40 seconds at 180 grains/frame @ 1x) so the user watches weather spells persist
                // and smoothly veer/back across sectors in realtime!
                this.stats.simStep += 0.10;
                cycleVal = windCyclesAtStep(windRegime, this.stats.simStep);
            }
            lastCycle = cycleVal;

            const particleAzimuthDeg = effectiveWindAzimuthDeg(windRegime, cycleVal);
            lastAzDeg = particleAzimuthDeg;
            this.stats.particlesAttempted++;

            let relativeAzimuthDeg = normalizeWindAzimuthDeg(particleAzimuthDeg - prevailingAzimuthDeg);
            if (relativeAzimuthDeg > 180) relativeAzimuthDeg -= 360;
            const sectorIndex = Math.floor((((relativeAzimuthDeg + 202.5) % 360) + 360) % 360 / 45) % 8;
            this.stats.directionSectorCounts[sectorIndex]++;

            const azimuthRad = particleAzimuthDeg * Math.PI / 180;
            const baseWindX = Math.cos(azimuthRad), baseWindZ = Math.sin(azimuthRad);
            const perpX = -baseWindZ, perpZ = baseWindX;
            const surfaceAlongSpan = Math.max(h * 4, surfaceAlongSpanFor(baseWindX, baseWindZ));

            const gust = 0.72 + rand() * 0.72;
            const initialYaw = azimuthRad + (rand() - 0.5) * turbulence * 0.38;
            let vx = Math.cos(initialYaw), vy = (rand() - 0.5) * turbulence * 0.08, vz = Math.sin(initialYaw);
            const vl0 = Math.hypot(vx, vy, vz) || 1;
            vx /= vl0; vy /= vl0; vz /= vl0;

            // Exact 5079e133 target-point back-casting along -wind to the SDF domain boundary
            const targetX = surfaceMinX + rand() * Math.max(0, surfaceMaxX - surfaceMinX);
            const targetZ = surfaceMinZ + rand() * Math.max(0, surfaceMaxZ - surfaceMinZ);
            const sy0 = clamp(surfaceMinY + rand() * surfaceHeight, this.minY + h, this.maxY - h);
            let back = Infinity;
            if (Math.abs(baseWindX) > 1e-9)
            {
                back = Math.min(back, baseWindX > 0
                    ? (targetX - this.minX) / baseWindX
                    : (this.maxX - targetX) / -baseWindX);
            }
            if (Math.abs(baseWindZ) > 1e-9)
            {
                back = Math.min(back, baseWindZ > 0
                    ? (targetZ - this.minZ) / baseWindZ
                    : (this.maxZ - targetZ) / -baseWindZ);
            }
            if (!Number.isFinite(back) || back <= 0) continue;
            const startBack = Math.max(0, back - Math.min(2 * h, back * 0.05));
            const sx0 = targetX - baseWindX * startBack;
            const sz0 = targetZ - baseWindZ * startBack;
            if (!this.traceRay(sx0, sy0, sz0, vx, vy, vz, 420)) continue;

            let px = this._hit[0], py = this._hit[1], pz = this._hit[2];
            const pr = this.projectToSurface(px, py, pz);
            px = pr[0]; py = pr[1]; pz = pr[2];

            this.stats.particles++;
            let speed = baseSpeed * gust;
            let sediment = h * (0.04 + 0.20 * sandSupply) * gust;
            let attached = true;
            let maxAlong = px * baseWindX + pz * baseWindZ;

            const captureTrail = recordTrails && (pIdx % trailStride === 0);
            const trailPts = captureTrail ? [[px, py, pz, 0]] : null;
            let trailAbraded = false, trailDeposited = false, trailDetached = false;

            for (let step = 0; step < maxSteps; step++)
            {
                if (!this.insideInner(px, py, pz)) break;
                this.stats.steps++;
                this.sampleGrad(px, py, pz);
                const phi = this._sg[0];
                const gx = this._sg[1], gy = this._sg[2], gz = this._sg[3];
                const gl = Math.hypot(gx, gy, gz);
                if (gl < 1e-9) break;
                const nnx = gx / gl, nny = gy / gl, nnz = gz / gl;
                const alongPos = px * baseWindX + pz * baseWindZ;
                if (alongPos > maxAlong) maxAlong = alongPos;
                // A saltating grain leaves in the wake, never orbits back onto its windward face
                if (alongPos < maxAlong - surfaceAlongSpan * 0.38) break;
                let detachAfterExchange = false;
                let eventCode = attached ? 0 : 3; // 0=attached, 1=abrasion, 2=deposition, 3=detached

                // Exact 5079e133 3D gusting target flow
                const yawNoise = scalarField3D5079(px * 0.16 + 17.3, py * 0.12 - 4.1, pz * 0.16 + 9.7, seedSalt);
                const pitchNoise = scalarField3D5079(px * 0.11 - 8.2, py * 0.15 + 3.4, pz * 0.11 - 12.8, seedSalt ^ 0x27d4eb2d);
                const yaw = azimuthRad + yawNoise * turbulence * 0.58;
                const tx = Math.cos(yaw), ty = pitchNoise * turbulence * 0.12, tz = Math.sin(yaw);
                vx += (tx - vx) * 0.22; vy += (ty - vy) * 0.22; vz += (tz - vz) * 0.22;

                // Exact 5079e133 obstacle wrap
                if (attached && phi < 4.5 * h)
                {
                    const dotVN = vx * nnx + vy * nny + vz * nnz;
                    if (dotVN < 0)
                    {
                        const remove = dotVN * (0.25 + 0.72 * streamlining);
                        vx -= nnx * remove; vy -= nny * remove; vz -= nnz * remove;
                    }
                }
                let vl = Math.hypot(vx, vy, vz);
                if (vl < 0.22)
                {
                    const side = ((px - this.centerX) * perpX + (pz - this.centerZ) * perpZ) >= 0 ? 1 : -1;
                    vx = perpX * side; vy = pitchNoise * 0.30; vz = perpZ * side;
                    vl = Math.hypot(vx, vy, vz) || 1;
                }
                vx /= vl; vy /= vl; vz /= vl;

                if (attached && Math.abs(phi) <= 1.35 * h)
                {
                    const windDotN = nnx * baseWindX + nnz * baseWindZ;
                    const headOn = clamp(-windDotN, 0, 1);
                    const tangential = Math.sqrt(Math.max(0, 1 - windDotN * windDotN));
                    const steepness = Math.sqrt(Math.max(0, 1 - nny * nny));
                    const exposure = Math.pow(headOn, 1.3) + streamlining * 0.55 * tangential * (0.25 + 0.75 * steepness);

                    // Exact 5079e133 3-distance upwind shelter probes [2, 5, 9] * h
                    let shelter = 0;
                    for (let s = 0; s < 3; s++)
                    {
                        const backMult = s === 0 ? 2 : (s === 1 ? 5 : 9);
                        const upPhi = this.sampleOnly(px - baseWindX * backMult * h, py, pz - baseWindZ * backMult * h);
                        const sh = 1 - smoothstep(-0.5 * h, 1.6 * h, upPhi);
                        if (sh > shelter) shelter = sh;
                    }

                    if (windDotN > 0.20 && shelter > 0.42 && rand() < 0.22) detachAfterExchange = true;

                    const speedTarget = baseSpeed * gust * (1 - shelter * 0.55) *
                        (1 + streamlining * 0.38 * tangential * steepness);
                    speed += (speedTarget - speed) * 0.20;
                    speed = clamp(speed, 0.06, 2.2);

                    const capacity = h * (0.08 + 0.50 * amount) * speed * (0.22 + exposure);
                    const lee = shelter > 0.30 || windDotN > 0.14;
                    const canHold = steepness < 0.80 && nny > -0.35;

                    if (lee && canHold && sediment > capacity * 0.45)
                    {
                        const dep = Math.min(sediment, sediment * (0.10 + 0.30 * shelter));
                        if (dep > 1e-9)
                        {
                            const applied = this.applyBrushAt(px, py, pz, -dep, maxCarveDepth);
                            const depVol = -applied * h * h;
                            this.stats.depositedVolume += depVol;
                            depositedDelta += depVol;
                            sediment = Math.max(0, sediment + applied);
                            this.stats.depositionEvents++;
                            eventCode = 2;
                            trailDeposited = true;
                        }
                    }
                    else if (exposure > 0.035 && sediment < capacity)
                    {
                        const along = px * baseWindX + pz * baseWindZ;
                        const acrossCoord = px * perpX + pz * perpZ;
                        // Exact 5079e133 3D domain-warped aeolian pocket/scallop variation (zero ruler streaks!)
                        const aeolianWarp = scalarField3D5079(px * 0.34, py * 0.42, pz * 0.34, seedSalt ^ 0x9e3779b9);
                        const pocket = scalarField3D5079(
                            acrossCoord * 0.64 + aeolianWarp * 0.95,
                            py * 0.72 - aeolianWarp * 0.62,
                            along * 0.54 + aeolianWarp * 0.80,
                            seedSalt ^ 0x5bd1e995
                        );
                        const fluteFactor = 1 + fluting * 0.42 * pocket;
                        const heightN = clamp((py - surfaceMinY) / surfaceHeight, 0, 1);
                        const curtainBoost = 1 + 0.80 * (1 - smoothstep(0, curtainHeight, heightN));
                        const protection = this.protectionMultiplier(px, py, pz, nnx, nny, nnz, protectOpts);
                        let erode = h * 0.16 * (0.20 + amount) * exposure * speed * fluteFactor * curtainBoost *
                            (0.30 + 0.70 * sandSupply) * protection;
                        erode = Math.min(erode, Math.max(0, capacity - sediment));
                        if (erode > 1e-9)
                        {
                            const applied = this.applyBrushAt(px, py, pz, erode, maxCarveDepth);
                            if (applied > 0)
                            {
                                const eroVol = applied * h * h;
                                this.stats.erodedVolume += eroVol;
                                erodedDelta += eroVol;
                                sediment += applied;
                                this.stats.abrasionEvents++;
                                eventCode = 1;
                                trailAbraded = true;
                            }
                        }
                    }
                }

                if (py <= groundY + 0.55 * h)
                {
                    if (sediment > 1e-9)
                    {
                        const applied = this.applyBrushAt(px, py, pz, -sediment, maxCarveDepth);
                        const depVol = -applied * h * h;
                        this.stats.depositedVolume += depVol;
                        depositedDelta += depVol;
                    }
                    break;
                }

                if (detachAfterExchange)
                {
                    attached = false;
                    trailDetached = true;
                    vx = baseWindX + nnx * 0.28;
                    vy = vy * 0.35 + nny * 0.10;
                    vz = baseWindZ + nnz * 0.28;
                    const dl = Math.hypot(vx, vy, vz) || 1;
                    vx /= dl; vy /= dl; vz /= dl;
                }

                const stepLen = 0.8 * h * clamp(speed, 0.55, 1.65) * (attached ? 1 : 2.4);
                let qx = px + vx * stepLen;
                let qy = py + vy * stepLen - (phi > 1.5 * h ? 0.025 * h : 0);
                let qz = pz + vz * stepLen;
                if (!this.insideInner(qx, qy, qz)) break;
                const qPhi = this.sampleOnly(qx, qy, qz);
                if (attached && Math.abs(qPhi) < 2.6 * h)
                {
                    const qp = this.projectToSurface(qx, qy, qz);
                    qx = qp[0]; qy = qp[1]; qz = qp[2];
                }
                else if (!attached && qPhi <= 0.32 * h)
                {
                    const qp = this.projectToSurface(qx, qy, qz);
                    qx = qp[0]; qy = qp[1]; qz = qp[2];
                    attached = true;
                }
                px = qx; py = qy; pz = qz;

                if (trailPts && (step % 2 === 0 || eventCode === 1 || eventCode === 2) && trailPts.length < 44)
                {
                    trailPts.push([px, py, pz, eventCode]);
                }
            }

            if (trailPts && trailPts.length >= 3)
            {
                this.recentTrails.push({
                    points: trailPts,
                    azimuthDeg: particleAzimuthDeg,
                    abraded: trailAbraded,
                    deposited: trailDeposited,
                    detached: trailDetached
                });
                if (this.recentTrails.length > this.maxTrails)
                {
                    this.recentTrails.shift();
                }
            }
        }

        // Exact narrow-band Eikonal redistancing strictly on modified halo so |grad phi| = 1 stays razor-sharp
        if (erodedDelta > 0 || depositedDelta > 0)
        {
            this._redistanceFrameDirtyHalo(2);
        }

        const totalAttempted = Math.max(1, this.stats.particlesAttempted);
        this.stats.currentAzimuthDeg = lastAzDeg;
        this.stats.prevailingAzimuthDeg = prevailingAzimuthDeg;
        this.stats.currentCycle = lastCycle;
        this.stats.directionMode = shiftMode;
        this.stats.directionRangeDeg = clamp(Number(windRegime.windShiftRange) || 0, 0, 180);
        this.stats.directionSamplesDeg = sampleWindDirectionSequenceDeg(windRegime, Math.max(1, shiftCycles), 17)
            .map(deg => Number(deg.toFixed(2)));
        for (let i = 0; i < 8; i++)
        {
            this.stats.directionSectorShares[i] = Number((this.stats.directionSectorCounts[i] / totalAttempted).toFixed(4));
        }

        const dtMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
        this.stats.lastFrameMs = Number(dtMs.toFixed(2));
        this.stats.totalElapsedMs += dtMs;
        this.stats.erodedVolume = Math.max(0, this.stats.erodedVolume);
        this.stats.depositedVolume = Math.max(0, this.stats.depositedVolume);

        return {
            dirtyZMin: this.dirtyZMin,
            dirtyZMax: this.dirtyZMax,
            erodedDelta,
            depositedDelta,
            stats: this.stats
        };
    }

    /**
     * Build a CPU session directly from a compiled RockFormation 2.0 stack (for headless tests & CPU fallback).
     */
    static fromCompiledStack(compiledStack, evalStackFn, resolution = 64, seed = 4029)
    {
        const b = compiledStack.bounds;
        const res = clamp(Math.round(resolution), 32, 128);
        const rgba = new Float32Array(res * res * res * 4);
        const col = { r: 0.58, g: 0.57, b: 0.55 };
        let ptr = 0;
        for (let iz = 0; iz < res; iz++)
        {
            const wz = b.minZ + ((iz + 0.5) / res) * (b.maxZ - b.minZ);
            for (let iy = 0; iy < res; iy++)
            {
                const wy = b.minY + ((iy + 0.5) / res) * (b.maxY - b.minY);
                for (let ix = 0; ix < res; ix++)
                {
                    const wx = b.minX + ((ix + 0.5) / res) * (b.maxX - b.minX);
                    rgba[ptr]     = evalStackFn(compiledStack, wx, wy, wz, col);
                    rgba[ptr + 1] = col.r;
                    rgba[ptr + 2] = col.g;
                    rgba[ptr + 3] = col.b;
                    ptr += 4;
                }
            }
        }
        return new RockWindSimSession({
            nx: res, ny: res, nz: res,
            volMin: [b.minX, b.minY, b.minZ],
            volMax: [b.maxX, b.maxY, b.maxZ],
            rgba,
            groundY: 0.0,
            seed
        });
    }
}

/*==========================================================================================================================================
                                         5. 3D WIND FLOW FIELD DEBUG SAMPLER (EXACT 5079e133 MIRROR)
===========================================================================================================================================*/

/**
 * Samples the exact 3D wind vector field around and across the rock SDF, mirroring `RockWindSimSession`
 * (`erodeSdfWithWind` obstacle wrap + gust wander + 3-distance upwind shelter + exposure + speed)
 * for the 3D Wind Flow Debug overlay on `OverlayRock2`.
 *
 * @param {RockWindSimSession|object} session Active simulation session (or bounds + sampleGrad/sampleOnly)
 * @param {object} params Active wind layer params
 * @param {object} [opts]
 * @returns {{arrows: Array<object>, azimuthDeg: number, compass: object, curtainY: number, surfaceBounds: object}}
 */
export function buildRockWindDebugField3D(session, params = {}, opts = {})
{
    const arrows = [];
    const simStep = opts.simStep ?? session?.stats?.simStep ?? 0;
    const prevailingAzDeg = params.windAzimuth ?? 35;
    const windRegime = {
        windAzimuth: prevailingAzDeg,
        windShiftMode: params.windShiftMode ?? 'variable',
        windShiftRange: params.windShiftRange ?? 55,
        windShiftSectors: params.windShiftSectors ?? 5,
        windShiftPeriod: params.windShiftPeriod ?? 720,
        seed: params.seed ?? session?.seed ?? 4029
    };
    const azimuthDeg = Number.isFinite(opts.azimuthDeg)
        ? opts.azimuthDeg
        : (session?.stats?.particlesAttempted > 0
            ? session.stats.currentAzimuthDeg
            : effectiveWindAzimuthDeg(windRegime, windCyclesAtStep(windRegime, simStep)));
    const compass = windCompassFromAzimuth(azimuthDeg);

    if (!session || typeof session.sampleGrad !== 'function')
    {
        return { arrows, azimuthDeg, compass, curtainY: 0, surfaceBounds: null };
    }

    const azRad = azimuthDeg * Math.PI / 180;
    const baseWindX = Math.cos(azRad);
    const baseWindZ = Math.sin(azRad);
    const perpX = -baseWindZ;
    const perpZ = baseWindX;
    const turbulence = clamp(params.windTurbulence ?? 0.45, 0, 1);
    const streamlining = clamp(params.windStreamlining ?? 0.65, 0, 1);
    const baseSpeed = clamp(params.windSpeed ?? 0.62, 0.05, 1.5);
    const curtainHeight = clamp(params.windCurtainHeight ?? 0.42, 0.03, 1);
    const seedSalt = ((params.seed ?? session.seed ?? 0x51ab3d) | 0);
    const h = session.h || 0.08;

    const minX = session.surfaceMinX ?? session.volMin[0];
    const maxX = session.surfaceMaxX ?? session.volMax[0];
    const minY = session.surfaceMinY ?? session.volMin[1];
    const maxY = session.surfaceMaxY ?? session.volMax[1];
    const minZ = session.surfaceMinZ ?? session.volMin[2];
    const maxZ = session.surfaceMaxZ ?? session.volMax[2];
    const spanX = Math.max(0.5, maxX - minX);
    const spanY = Math.max(0.5, maxY - minY);
    const spanZ = Math.max(0.5, maxZ - minZ);
    const padXZ = Math.max(spanX, spanZ) * 0.24;
    const gridN = clamp(Math.round(opts.gridXZ ?? 7), 5, 11);
    const layersY = clamp(Math.round(opts.layersY ?? 3), 2, 5);
    const arrowScale = Math.max(spanX, spanZ) * 0.145;
    const speedRefMax = Math.max(0.35, baseSpeed * 1.35);

    for (let ly = 0; ly < layersY; ly++)
    {
        const yFrac = layersY === 1 ? 0.35 : (0.12 + 0.76 * (ly / (layersY - 1)));
        const wy = minY + yFrac * spanY;
        for (let gz = 0; gz < gridN; gz++)
        {
            const wz = (minZ - padXZ) + (gz / (gridN - 1)) * (spanZ + 2 * padXZ);
            for (let gx = 0; gx < gridN; gx++)
            {
                const wx = (minX - padXZ) + (gx / (gridN - 1)) * (spanX + 2 * padXZ);
                if (!session.insideInner(wx, wy, wz)) continue;
                const sg = session.sampleGrad(wx, wy, wz);
                const phi = sg[0];
                // Skip deeply buried interior voxels; keep exterior air + close surface wrap shell
                if (phi < -0.35 * h) continue;
                if (phi > Math.max(spanX, spanZ) * 0.45) continue;

                const gl = Math.hypot(sg[1], sg[2], sg[3]);
                const nnx = gl > 1e-6 ? sg[1] / gl : 0;
                const nny = gl > 1e-6 ? sg[2] / gl : 1;
                const nnz = gl > 1e-6 ? sg[3] / gl : 0;

                const yawNoise = scalarField3D5079(wx * 0.16 + 17.3, wy * 0.12 - 4.1, wz * 0.16 + 9.7, seedSalt);
                const pitchNoise = scalarField3D5079(wx * 0.11 - 8.2, wy * 0.15 + 3.4, wz * 0.11 - 12.8, seedSalt ^ 0x27d4eb2d);
                const yaw = azRad + yawNoise * turbulence * 0.58;
                let vx = Math.cos(yaw), vy = pitchNoise * turbulence * 0.12, vz = Math.sin(yaw);
                const beforeX = vx, beforeZ = vz;

                // Mirror exact 5079e133 obstacle wrap near rock surface
                let wrapDeflect = 0;
                const nearSurface = phi < 5.5 * h;
                if (nearSurface)
                {
                    const prox = 1 - smoothstep(0.5 * h, 5.5 * h, phi);
                    const dotVN = vx * nnx + vy * nny + vz * nnz;
                    if (dotVN < 0)
                    {
                        const remove = dotVN * (0.25 + 0.72 * streamlining) * prox;
                        vx -= nnx * remove; vy -= nny * remove; vz -= nnz * remove;
                    }
                }
                let vl = Math.hypot(vx, vy, vz);
                if (vl < 0.22)
                {
                    const side = ((wx - session.centerX) * perpX + (wz - session.centerZ) * perpZ) >= 0 ? 1 : -1;
                    vx = perpX * side; vy = pitchNoise * 0.30; vz = perpZ * side;
                    vl = Math.hypot(vx, vy, vz) || 1;
                }
                vx /= vl; vy /= vl; vz /= vl;
                wrapDeflect = clamp(1 - (beforeX * vx + beforeZ * vz), 0, 1);

                // Mirror exact 5079e133 3-distance upwind shelter [2, 5, 9] * h
                let shelter = 0;
                for (let s = 0; s < 3; s++)
                {
                    const backMult = s === 0 ? 2 : (s === 1 ? 5 : 9);
                    const upPhi = session.sampleOnly(wx - baseWindX * backMult * h, wy, wz - baseWindZ * backMult * h);
                    const sh = 1 - smoothstep(-0.5 * h, 1.6 * h, upPhi);
                    if (sh > shelter) shelter = sh;
                }

                const windDotN = nnx * baseWindX + nnz * baseWindZ;
                const headOn = clamp(-windDotN, 0, 1);
                const tangential = Math.sqrt(Math.max(0, 1 - windDotN * windDotN));
                const steepness = Math.sqrt(Math.max(0, 1 - nny * nny));
                const gust = 0.72 + 0.72 * (0.5 + 0.5 * yawNoise);
                const speed = baseSpeed * gust * (1 - shelter * 0.55) *
                    (1 + streamlining * 0.38 * tangential * steepness) *
                    (1 + 0.35 * wrapDeflect);
                const speedNorm = clamp(speed / speedRefMax, 0, 1);
                const exposure = nearSurface
                    ? clamp(Math.pow(headOn, 1.3) + streamlining * 0.55 * tangential * (0.25 + 0.75 * steepness), 0.15, 1.2)
                    : clamp(1 - shelter * 0.75, 0.15, 1.0);
                const lee = shelter > 0.30 || (nearSurface && windDotN > 0.14);
                const len = arrowScale * (0.38 + 0.82 * speedNorm);

                arrows.push({
                    x: wx, y: wy, z: wz,
                    tipX: wx + vx * len,
                    tipY: wy + vy * len,
                    tipZ: wz + vz * len,
                    dirX: vx, dirY: vy, dirZ: vz,
                    speed,
                    speedNorm,
                    exposure,
                    shelter,
                    lee,
                    wrapDeflect,
                    nearSurface,
                    inCurtain: yFrac <= curtainHeight
                });
            }
        }
    }

    return {
        arrows,
        azimuthDeg,
        compass,
        curtainY: minY + curtainHeight * spanY,
        surfaceBounds: { minX, maxX, minY, maxY, minZ, maxZ }
    };
}
