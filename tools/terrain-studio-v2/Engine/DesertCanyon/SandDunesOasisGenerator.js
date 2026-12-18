/*==========================================================================================================================================
                                     SAND DUNES & OASIS GENERATOR — PRESET #13 (TERRAIN STUDIO v2)
   Procedural, deterministic generator for sweeping asymmetric desert sand dunes (34° lee slipfaces, convex stoss slopes, star dunes,
   linear seif ridges) paired with 5 geologically authentic desert oasis morphologies (plus pure sand sea) and a 12-desert + custom
   sand color palette library. Outputs directly into GpuErosionEngine5079's [bedrock, coarse, fine, water] + RGBA erosion guide buffers.
==========================================================================================================================================*/

import { createRng } from '../Simulation/Prng.js';
import { SampleCatmullRomPolyline, Smoothstep, Clamp, Mix } from '../TerrainLayerStack.js';

const DEG2RAD = Math.PI / 180;

export const srgbToLin = (r, g, b) => [
    Math.pow(Clamp(r, 0, 255) / 255, 2.2),
    Math.pow(Clamp(g, 0, 255) / 255, 2.2),
    Math.pow(Clamp(b, 0, 255) / 255, 2.2)
];

function hexToRgb255(hex)
{
    const clean = String(hex || '#e4ae60').replace(/[^0-9a-f]/gi, '');
    if (clean.length === 3)
    {
        return [
            parseInt(clean[0] + clean[0], 16),
            parseInt(clean[1] + clean[1], 16),
            parseInt(clean[2] + clean[2], 16)
        ];
    }
    const n = parseInt(clean.padEnd(6, '0').slice(0, 6), 16) || 0xe4ae60;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function scaleLin(c, kr, kg = kr, kb = kr)
{
    return [Clamp(c[0] * kr, 0.004, 1.0), Clamp(c[1] * kg, 0.004, 1.0), Clamp(c[2] * kb, 0.004, 1.0)];
}

function makeSandPalette({ id, name, region, swatchHex, fineRgb, rockARgb, rockBRgb, coarseRgb, plainRgb, boulderARgb, boulderBRgb, waterStyle = 2.0, rippleAmp = 2.15 })
{
    const fine = srgbToLin(...fineRgb);
    const rockA = rockARgb ? srgbToLin(...rockARgb) : scaleLin(fine, 0.24, 0.19, 0.16);
    const rockB = rockBRgb ? srgbToLin(...rockBRgb) : scaleLin(fine, 0.72, 0.65, 0.58);
    const coarse = coarseRgb ? srgbToLin(...coarseRgb) : scaleLin(fine, 0.78, 0.74, 0.69);
    const plainAlbedo = plainRgb ? srgbToLin(...plainRgb) : scaleLin(fine, 0.90, 0.87, 0.83);
    const boulderA = boulderARgb ? srgbToLin(...boulderARgb) : scaleLin(fine, 0.22, 0.16, 0.12);
    const boulderB = boulderBRgb ? srgbToLin(...boulderBRgb) : scaleLin(fine, 0.56, 0.42, 0.30);
    return Object.freeze({
        id,
        name,
        region,
        swatchHex,
        rockA,
        rockB,
        coarse,
        fine,
        plainAlbedo,
        boulderA,
        boulderB,
        waterStyle,
        rippleAmp
    });
}

/** 12 real-world global desert sand palettes (plus `buildCustomSandPalette` for any arbitrary RGB hex). */
export const SAND_PALETTES = Object.freeze([
    makeSandPalette({
        id: 'sahara-gold',
        name: 'Sahara Golden',
        region: 'Libya / Algeria Erg',
        swatchHex: '#e4b062',
        fineRgb: [228, 176, 98],
        rockARgb: [92, 54, 30],
        rockBRgb: [176, 118, 66],
        coarseRgb: [198, 148, 86],
        plainRgb: [212, 160, 88],
        boulderARgb: [86, 44, 24],
        boulderBRgb: [164, 92, 48],
        waterStyle: 2.0,
        rippleAmp: 2.25
    }),
    makeSandPalette({
        id: 'arabian-apricot',
        name: 'Arabian Apricot',
        region: 'Rub\' al Khali / Erg Chebbi',
        swatchHex: '#e09454',
        fineRgb: [224, 148, 84],
        rockARgb: [98, 48, 28],
        rockBRgb: [182, 102, 58],
        coarseRgb: [196, 128, 74],
        plainRgb: [208, 134, 74],
        boulderARgb: [88, 38, 22],
        boulderBRgb: [168, 84, 46],
        waterStyle: 2.0,
        rippleAmp: 2.20
    }),
    makeSandPalette({
        id: 'namib-red',
        name: 'Namib Red',
        region: 'Sossusvlei, Namibia',
        swatchHex: '#c85e36',
        fineRgb: [202, 94, 54],
        rockARgb: [76, 30, 18],
        rockBRgb: [152, 64, 36],
        coarseRgb: [172, 82, 48],
        plainRgb: [184, 84, 48],
        boulderARgb: [68, 26, 16],
        boulderBRgb: [138, 56, 32],
        waterStyle: 2.0,
        rippleAmp: 2.20
    }),
    makeSandPalette({
        id: 'wadi-crimson',
        name: 'Wadi Rum Rust',
        region: 'Southern Jordan',
        swatchHex: '#ae462c',
        fineRgb: [176, 70, 44],
        rockARgb: [64, 24, 18],
        rockBRgb: [136, 52, 34],
        coarseRgb: [150, 62, 40],
        plainRgb: [160, 62, 38],
        boulderARgb: [58, 22, 16],
        boulderBRgb: [122, 46, 30],
        waterStyle: 2.0,
        rippleAmp: 2.15
    }),
    makeSandPalette({
        id: 'white-gypsum',
        name: 'White Sands Gypsum',
        region: 'New Mexico / Lençóis',
        swatchHex: '#ebe7de',
        fineRgb: [232, 228, 220],
        rockARgb: [132, 130, 126],
        rockBRgb: [194, 190, 182],
        coarseRgb: [208, 204, 196],
        plainRgb: [218, 214, 206],
        boulderARgb: [126, 120, 112],
        boulderBRgb: [184, 176, 164],
        waterStyle: 1.0, // Vivid crystal turquoise like Lençóis Maranhenses lagoons!
        rippleAmp: 2.10
    }),
    makeSandPalette({
        id: 'gobi-champagne',
        name: 'Gobi Pale Buff',
        region: 'Mongolia / Taklamakan',
        swatchHex: '#dacca8',
        fineRgb: [218, 204, 168],
        rockARgb: [96, 86, 68],
        rockBRgb: [168, 152, 122],
        coarseRgb: [188, 174, 142],
        plainRgb: [202, 188, 154],
        boulderARgb: [86, 76, 60],
        boulderBRgb: [150, 136, 108],
        waterStyle: 2.0,
        rippleAmp: 2.15
    }),
    makeSandPalette({
        id: 'rose-coral',
        name: 'Coral Pink Sand',
        region: 'Utah / Kalahari',
        swatchHex: '#dc9486',
        fineRgb: [220, 148, 134],
        rockARgb: [96, 52, 48],
        rockBRgb: [176, 106, 94],
        coarseRgb: [194, 128, 116],
        plainRgb: [204, 136, 122],
        boulderARgb: [88, 46, 42],
        boulderBRgb: [160, 92, 82],
        waterStyle: 1.0,
        rippleAmp: 2.15
    }),
    makeSandPalette({
        id: 'wahiba-ochre',
        name: 'Wahiba Ochre',
        region: 'Sharqiya Sands, Oman',
        swatchHex: '#ce9442',
        fineRgb: [208, 148, 66],
        rockARgb: [82, 50, 22],
        rockBRgb: [156, 104, 46],
        coarseRgb: [178, 124, 56],
        plainRgb: [192, 134, 60],
        boulderARgb: [74, 44, 20],
        boulderBRgb: [142, 90, 40],
        waterStyle: 2.0,
        rippleAmp: 2.25
    }),
    makeSandPalette({
        id: 'atacama-copper',
        name: 'Atacama Copper',
        region: 'Valle de la Luna, Chile',
        swatchHex: '#a87656',
        fineRgb: [172, 122, 88],
        rockARgb: [68, 46, 36],
        rockBRgb: [134, 92, 68],
        coarseRgb: [150, 106, 78],
        plainRgb: [158, 112, 80],
        boulderARgb: [62, 42, 34],
        boulderBRgb: [122, 84, 62],
        waterStyle: 2.0,
        rippleAmp: 2.15
    }),
    makeSandPalette({
        id: 'mojave-tan',
        name: 'Mojave Warm Tan',
        region: 'Kelso / Mesquite Flats',
        swatchHex: '#cab086',
        fineRgb: [204, 178, 136],
        rockARgb: [86, 72, 56],
        rockBRgb: [156, 132, 100],
        coarseRgb: [178, 154, 118],
        plainRgb: [190, 164, 124],
        boulderARgb: [78, 64, 50],
        boulderBRgb: [142, 118, 88],
        waterStyle: 2.0,
        rippleAmp: 2.15
    }),
    makeSandPalette({
        id: 'tassili-sienna',
        name: 'Tassili Sienna',
        region: 'Tadrart Rouge, Algeria',
        swatchHex: '#ba6c40',
        fineRgb: [188, 108, 64],
        rockARgb: [54, 28, 20],
        rockBRgb: [128, 66, 40],
        coarseRgb: [158, 90, 54],
        plainRgb: [172, 98, 58],
        boulderARgb: [48, 24, 18],
        boulderBRgb: [112, 58, 36],
        waterStyle: 2.0,
        rippleAmp: 2.20
    }),
    makeSandPalette({
        id: 'volcanic-black',
        name: 'Volcanic Basalt',
        region: 'Iceland / Tenerife',
        swatchHex: '#2f3238',
        fineRgb: [54, 57, 63],
        rockARgb: [20, 22, 26],
        rockBRgb: [46, 49, 55],
        coarseRgb: [44, 46, 52],
        plainRgb: [48, 51, 56],
        boulderARgb: [18, 20, 24],
        boulderBRgb: [58, 62, 70],
        waterStyle: 1.0,
        rippleAmp: 2.10
    })
]);

export const SAND_PALETTE_MAP = Object.freeze(
    Object.fromEntries(SAND_PALETTES.map(p => [p.id, p]))
);

/** Synthesizes a harmonious desert sand, bedrock, talus & boulder palette from ANY custom sRGB hex color. */
export function buildCustomSandPalette(hex = '#e4b062')
{
    const rgb = hexToRgb255(hex);
    const fine = srgbToLin(rgb[0], rgb[1], rgb[2]);
    const lum = 0.2126 * fine[0] + 0.7152 * fine[1] + 0.0722 * fine[2];
    const cleanHex = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    const darkK = lum > 0.45 ? 0.34 : (lum < 0.05 ? 0.42 : 0.26);
    const midK = lum > 0.45 ? 0.72 : (lum < 0.05 ? 0.85 : 0.68);
    return Object.freeze({
        id: 'custom',
        name: 'Custom Sand',
        region: cleanHex.toUpperCase(),
        swatchHex: cleanHex,
        rockA: scaleLin(fine, darkK, darkK * 0.90, darkK * 0.84),
        rockB: scaleLin(fine, midK, midK * 0.94, midK * 0.88),
        coarse: scaleLin(fine, 0.82, 0.79, 0.75),
        fine,
        plainAlbedo: scaleLin(fine, 0.90, 0.88, 0.85),
        boulderA: scaleLin(fine, darkK * 0.92, darkK * 0.78, darkK * 0.68),
        boulderB: scaleLin(fine, midK * 0.86, midK * 0.76, midK * 0.66),
        waterStyle: (lum > 0.58 || lum < 0.045) ? 1.0 : 2.0,
        rippleAmp: 2.18
    });
}

export function resolveSandPalette(paletteId, customHex = '#e4b062')
{
    if (paletteId === 'custom') return buildCustomSandPalette(customHex);
    return SAND_PALETTE_MAP[paletteId] || SAND_PALETTES[0];
}

export const OASIS_TYPES = Object.freeze([
    { id: 'braided-channel',   name: 'Braided Wadi Oasis',      desc: 'Multi-channel stream wrapping around emergent sandbar islands with palms & reeds' },
    { id: 'interdune-lagoons', name: 'Interdune Lagoon Chain',  desc: 'Ubari / Lençóis style curved turquoise lagoons nestled in parallel dune swales' },
    { id: 'wadi-ribbon',       name: 'Meandering Wadi Ribbon',  desc: 'Tafilalt / Wadi Bani Khalid winding perennial stream opening into twin pools' },
    { id: 'crescent-spring',   name: 'Artesian Crescent & Islet', desc: 'Siwa / Huacachina crescent lagoon with central palm islet & satellite pool' },
    { id: 'guelta-pools',      name: 'Terraced Guelta Pools',   desc: 'Chebika / Ennedi stepped rock-rimmed desert pools linked by spillover channels' },
    { id: 'none',              name: 'Pure Sand Sea (No Oasis)', desc: 'Uninterrupted sweeping wind-sculpted desert dunes' }
]);

export const DUNE_STYLES = Object.freeze([
    { id: 'transverse-erg', name: 'Sweeping Barchanoid' },
    { id: 'star-dunes',     name: 'Star Dunes (Ghourds)' },
    { id: 'linear-seif',    name: 'Linear Seif Ridges' },
    { id: 'rolling-sheets', name: 'Soft Rolling Erg' }
]);

/*------------------------------------------------------------------------------------------------------------------------------------------
  Fast deterministic 2D noise, smooth-min & polyline SDF helpers (zero GC pressure inside 1024×1024 loop)
------------------------------------------------------------------------------------------------------------------------------------------*/
function hash2(ix, iz, seed)
{
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) * (1 / 4294967296);
}

function vnoise2(x, z, seed)
{
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed);
    const b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed);
    const d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + ((c - a) + (a - b - c + d) * ux) * uz;
}

function fbm2Fast(x, z, seed)
{
    return (
        vnoise2(x, z, seed) * 0.56 +
        vnoise2(x * 2.04 + 17.3, z * 2.01 - 9.1, seed + 131) * 0.29 +
        vnoise2(x * 4.11 - 6.7, z * 4.07 + 13.8, seed + 277) * 0.15
    );
}

function smin(a, b, k)
{
    if (k <= 1e-4) return Math.min(a, b);
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a, b, k)
{
    return -smin(-a, -b, k);
}

/** Compiles a variable-width Catmull-Rom channel ribbon with an AABB for fast SDF evaluation. */
function compileChannel(pts, halfWidths, scale, padExtra = 18, samplesPerSeg = 8)
{
    const scaledPts = pts.map(([x, z]) => [x * scale, z * scale]);
    const sampled = SampleCatmullRomPolyline(scaledPts, samplesPerSeg);
    const n = sampled.length;
    const xs = new Float32Array(n);
    const zs = new Float32Array(n);
    const ws = new Float32Array(n);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxW = 0;
    for (let i = 0; i < n; i++)
    {
        const t = n > 1 ? i / (n - 1) : 0;
        const wf = t * (halfWidths.length - 1);
        const wi = Math.min(halfWidths.length - 2, Math.floor(wf));
        const wt = wf - wi;
        const hw = Mix(halfWidths[wi], halfWidths[wi + 1], wt) * scale;
        const x = sampled[i][0], z = sampled[i][1];
        xs[i] = x; zs[i] = z; ws[i] = hw;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        if (hw > maxW) maxW = hw;
    }
    const pad = maxW + padExtra;
    return { xs, zs, ws, n, minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

function evalChannelSdf(ch, px, pz, best)
{
    if (px < ch.minX || px > ch.maxX || pz < ch.minZ || pz > ch.maxZ) return best;
    const { xs, zs, ws, n } = ch;
    let dMin = best;
    for (let i = 0; i < n - 1; i++)
    {
        const ax = xs[i], az = zs[i];
        const abx = xs[i + 1] - ax, abz = zs[i + 1] - az;
        const len2 = abx * abx + abz * abz;
        const t = len2 > 1e-6 ? Clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1) : 0;
        const dx = px - (ax + abx * t);
        const dz = pz - (az + abz * t);
        const d = Math.hypot(dx, dz) - (ws[i] + (ws[i + 1] - ws[i]) * t);
        if (d < dMin) dMin = d;
    }
    return dMin;
}

/** Smooth asymmetric ellipse/crescent SDF (negative inside, positive outside). */
function evalPoolSdf(pool, px, pz)
{
    const dx = px - pool.cx;
    const dz = pz - pool.cz;
    const lx = dx * pool.ca + dz * pool.sa;
    const lz = -dx * pool.sa + dz * pool.ca + (pool.bend || 0) * (lx * lx) / Math.max(400, pool.rx * pool.rx);
    const nx = lx / pool.rx;
    const nz = lz / pool.rz;
    const r = Math.hypot(nx, nz);
    return (r - 1.0) * Math.min(pool.rx, pool.rz);
}

/*------------------------------------------------------------------------------------------------------------------------------------------
  Asymmetric dune cross-sections (sharp 34° lee slipface, convex stoss slope, matching ErosionShaders5079.js!)
------------------------------------------------------------------------------------------------------------------------------------------*/
function evalAsymDune(u, v, uCenter, ampFrac, wStoss, ph, reliefM, spanM, steepness = 0.62)
{
    const sBend = 0.24 * Math.sin(v * 2.15 + ph) + 0.095 * Math.sin(v * 4.35 - ph * 1.15 + 0.7) + 0.035 * Math.cos(v * 7.2 + ph * 0.8);
    const uBrink = uCenter + sBend;
    const peakMod = 0.68 + 0.32 * Math.sin(v * 2.35 + ph * 0.6) * Math.cos(v * 1.25 - ph * 0.4);
    const hCrest = ampFrac * peakMod * reliefM;
    const dM = (u - uBrink) * 0.5 * spanM;
    if (dM >= 0.0)
    {
        const rawLee = hCrest - dM * steepness;
        if (rawLee <= -5.0) return 0.0;
        const k = 6.5;
        const h = Clamp(0.5 + 0.5 * rawLee / k, 0, 1);
        return Math.max(0, rawLee * h + k * h * (1 - h));
    }
    const stossM = Math.max(1.0, wStoss * 0.5 * spanM);
    const t = Clamp(-dM / stossM, 0, 1);
    return hCrest * (1 - t) * (1 - t) * (1 + 1.38 * t);
}

function evalStarArm(u, v, ox, oz, armAng, armLen, ampFrac, reliefM, spanM)
{
    const dx = u - ox, dz = v - oz;
    const ax = Math.cos(armAng), az = Math.sin(armAng);
    const px = -az, pz = ax;
    const along = dx * ax + dz * az;
    if (along < -0.10 || along > armLen) return 0.0;
    const env = Smoothstep(-0.10, 0.08, along) * (1 - Smoothstep(armLen * 0.34, armLen, along));
    const curveOff = 0.055 * Math.sin(along * 5.8);
    const acrossM = ((dx * px + dz * pz) - curveOff) * 0.5 * spanM;
    const hCrest = ampFrac * env * reliefM;
    if (hCrest <= 0.05) return 0.0;
    if (acrossM >= 0.0) return Math.max(0, hCrest - acrossM * 0.65);
    const wM = Math.max(1.0, (0.34 * env + 0.09) * 0.5 * spanM);
    const t = Clamp(-acrossM / wM, 0, 1);
    return hCrest * (1 - t) * (1 - t) * (1 + 1.18 * t);
}

/** Sculpted sweeping curved crescent/barchan mound used to frame the hero braided oasis valley cleanly (zero clipping seams!). */
function evalHeroDuneMound(wx, wz, cx, cz, rx, rz, angRad, heightM, slipDirX, slipDirZ)
{
    const dx = wx - cx, dz = wz - cz;
    const ca = Math.cos(angRad), sa = Math.sin(angRad);
    const lx = dx * ca + dz * sa;
    const along = lx / rx;
    if (Math.abs(along) >= 2.2) return 0.0;
    const ridgeEnv = Math.exp(-along * along * 1.65);
    const hPeak = heightM * ridgeEnv;
    if (hPeak <= 0.1) return 0.0;
    // Sweeping parabolic barchan ridge curvature
    const crestShift = 0.36 * (along * along) * rz;
    const dSlip = dx * slipDirX + dz * slipDirZ - crestShift * 0.55;
    if (dSlip >= 0)
    {
        const raw = hPeak - dSlip * 0.58;
        if (raw <= -6.0) return 0.0;
        const k = 8.5;
        const h = Clamp(0.5 + 0.5 * raw / k, 0, 1);
        return Math.max(0, raw * h + k * h * (1 - h));
    }
    const t = Clamp(-dSlip / (rz * 1.95), 0, 1);
    return hPeak * (1 - t) * (1 - t) * (1 + 1.48 * t);
}

/*------------------------------------------------------------------------------------------------------------------------------------------
  Main Generator
------------------------------------------------------------------------------------------------------------------------------------------*/
export function generateSandDunesOasisTerrain({
    res,
    worldSpan = 1000,
    seed = 13042,
    oasisType = 'braided-channel',
    duneStyle = 'transverse-erg',
    relief = 108,
    oasisScale = 1.0,
    windAzimuth = 164,
    bed,
    coarse,
    fine,
    water,
    guideBytes
})
{
    const R = res;
    const half = worldSpan * 0.5;
    const step = worldSpan / (R - 1);
    const rng = createRng(seed ^ 0x5d13a);
    const oScale = Clamp(oasisScale ?? 1.0, 0.58, 1.42);
    const scFit = Math.min(oScale, 1.18); // Keep outer channels comfortably inside radial falloff r < 345 m
    const seedPh = rng.float() * Math.PI * 2;
    const jit = (x, z, a = 14) => [x + rng.signed() * a, z + rng.signed() * a];

    const wRad = windAzimuth * DEG2RAD;
    const wDirX = Math.cos(wRad);
    const wDirZ = Math.sin(wRad);
    const cDirX = -wDirZ;
    const cDirZ = wDirX;

    // Build oasis layout primitives (channels, pools, islands, corridor envelope, stepped levels)
    const waterLevelBase = 14.0;
    const channels = [];
    const pools = [];       // { cx, cz, rx, rz, ca, sa, bend, level, depth, isIsland }
    const corridors = [];   // broad valley/basin channels that push surrounding dunes back cleanly
    const rockBenches = []; // low sandstone rims for guelta-pools & wadi-ribbon
    const palmAnchors = []; // [wx, wz, radius, countHint]
    const boulderZones = []; // [wx, wz, radius, countHint]

    if (oasisType === 'braided-channel')
    {
        // Hero composition inspired by a braided Saharan interdune oasis stream with 2–3 emergent sandbar islands!
        const ox = (seed === 13042) ? 0 : rng.signed() * 22;
        const jA = (seed === 13042) ? 0 : 12;
        const pt = (x, z, a = jA) => a > 0 ? [x + ox + rng.signed() * a, z + rng.signed() * a] : [x + ox, z];

        // Main foreground trunk sweeping naturally from lower-right foreground & pinching/widening before fanning out
        channels.push(compileChannel(
            [pt(36, 316, jA * 0.4), pt(12, 258), pt(18, 212), pt(-6, 168)],
            [11, 22, 16, 28], oScale, 32, 8
        ));
        // West outer braided channel swinging asymmetrically wide with organic pinch-and-swell bends
        channels.push(compileChannel(
            [pt(-6, 168), pt(-58, 152), pt(-104, 102), pt(-124, 34), pt(-96, -24), pt(-112, -74), pt(-64, -118), pt(-22, -144)],
            [24, 14, 21, 13, 22, 15, 19, 23], scFit, 30, 8
        ));
        // Central sinuous braided channel winding irregularly between the two offset sandbar islands
        channels.push(compileChannel(
            [pt(-4, 168), pt(22, 118), pt(2, 66), pt(24, 14), pt(-8, -36), pt(-4, -84), pt(-32, -126), pt(-22, -144)],
            [22, 13, 18, 12, 20, 14, 18, 22], scFit, 28, 8
        ));
        // East outer braided channel sweeping far east into a broad natural pool bend around the right island
        channels.push(compileChannel(
            [pt(14, 148), pt(84, 122), pt(134, 62), pt(118, 4), pt(142, -52), pt(88, -104), pt(26, -116), pt(-14, -138)],
            [13, 20, 15, 24, 17, 13, 19, 20], scFit, 32, 8
        ));
        // Small jagged eastern backwater braid / minor side islet on the far right bank
        channels.push(compileChannel(
            [pt(122, -14), pt(168, -36), pt(154, -84), pt(96, -102)],
            [9, 13, 9, 8], scFit, 22, 6
        ));
        // Small protruding western inlet cove breaking up the left shoreline silhouette
        channels.push(compileChannel(
            [pt(-108, 18), pt(-146, 36), pt(-138, 62)],
            [11, 12, 6], scFit, 20, 5
        ));
        // Upper receding braided stream winding back into the distant sunlit dunes (tapers gracefully into a curved cove)
        channels.push(compileChannel(
            [pt(-22, -144), pt(-48, -196), pt(-92, -238), pt(-102, -284), pt(-128, -308, jA * 0.4)],
            [22, 14, 18, 11, 7], oScale, 28, 7
        ));
        // Slender upper secondary braid enclosing a small distant 3rd sandbar island
        channels.push(compileChannel(
            [pt(-26, -158), pt(4, -206), pt(-34, -258), pt(-82, -274)],
            [11, 8, 12, 8], oScale, 22, 6
        ));
        // Distant tiny side pool visible near the upper horizon
        const dAng = 0.28;
        pools.push({
            cx: (-124 + ox) * scFit, cz: -292 * scFit,
            rx: 34 * oScale, rz: 15 * oScale,
            ca: Math.cos(dAng), sa: Math.sin(dAng), bend: 0.26,
            level: waterLevelBase, depth: 2.3, isIsland: false
        });
        // Subtle elevated dry crown inside the two hero sandbar islands so they sit crisply 1.6–2.4 m above water
        pools.push({ cx: (-52 + ox) * scFit, cz: 32 * scFit, rx: 46 * scFit, rz: 96 * scFit, ca: Math.cos(0.08), sa: Math.sin(0.08), isIsland: true, boost: 0.85 });
        pools.push({ cx: (60 + ox) * scFit, cz: 4 * scFit, rx: 48 * scFit, rz: 88 * scFit, ca: Math.cos(-0.26), sa: Math.sin(-0.26), isIsland: true, boost: 0.78 });

        // Broad interdune flat corridor so sweeping dunes frame the oasis without encroaching into channels
        corridors.push(compileChannel(
            [pt(24, 370, 0), pt(8, 200, jA * 0.4), pt(8, 20, jA * 0.4), pt(-22, -145, jA * 0.4), pt(-84, -280, jA * 0.4), pt(-138, -365, 0)],
            [126, 168, 218, 184, 128, 96], Math.min(1.22, oScale), 68, 6
        ));

        // Palm grove clusters seated cleanly on dry banks & island tips (echoing the reference photograph!)
        palmAnchors.push(
            [(64 + ox) * scFit, 182 * scFit, 36, 9],
            [(-78 + ox) * scFit, 198 * scFit, 36, 8],
            [(-156 + ox) * scFit, 78 * scFit, 34, 7],
            [(-142 + ox) * scFit, -52 * scFit, 36, 7],
            [(182 + ox) * scFit, -18 * scFit, 44, 12],
            [(76 + ox) * scFit, 62 * scFit, 26, 5],
            [(18 + ox) * scFit, -146 * scFit, 34, 7],
            [(-68 + ox) * scFit, -168 * scFit, 34, 8],
            [(-122 + ox) * scFit, -248 * scFit, 40, 9],
            [(-44 + ox) * scFit, 114 * scFit, 22, 4]
        );
        boulderZones.push(
            [(-135 + ox) * scFit, 148 * scFit, 52, 16],
            [(-132 + ox) * scFit, -88 * scFit, 48, 12],
            [(128 + ox) * scFit, 116 * scFit, 54, 14],
            [(162 + ox) * scFit, -92 * scFit, 52, 14],
            [(-225 + ox) * scFit, -40 * scFit, 65, 10],
            [(225 + ox) * scFit, 45 * scFit, 65, 10],
            [(6 + ox) * scFit, 255 * scFit, 78, 10]
        );
    }
    else if (oasisType === 'interdune-lagoons')
    {
        // Ubari / Lençóis Maranhenses: 5 elongated curved lagoons in parallel wind-deflated swales!
        const defs = [
            { cx: -115, cz: 145, rx: 98, rz: 36, ang: 0.42, bend: 0.28, d: 3.1 },
            { cx: 52,   cz: 78,  rx: 118, rz: 42, ang: 0.36, bend: -0.24, d: 3.4 },
            { cx: -86,  cz: -48, rx: 124, rz: 40, ang: 0.38, bend: 0.30, d: 3.2 },
            { cx: 122,  cz: -118, rx: 92, rz: 34, ang: 0.32, bend: -0.22, d: 2.8 },
            { cx: -18,  cz: -222, rx: 102, rz: 36, ang: 0.44, bend: 0.25, d: 2.9 }
        ];
        for (const df of defs)
        {
            const [jx, jz] = jit(df.cx * scFit, df.cz * scFit, 18);
            const ang = df.ang + rng.signed() * 0.14;
            pools.push({
                cx: jx, cz: jz, rx: df.rx * oScale, rz: df.rz * oScale,
                ca: Math.cos(ang), sa: Math.sin(ang), bend: df.bend,
                level: waterLevelBase, depth: df.d, isIsland: false
            });
            corridors.push(compileChannel(
                [[jx - Math.cos(ang) * df.rx * 0.85, jz - Math.sin(ang) * df.rx * 0.85], [jx, jz], [jx + Math.cos(ang) * df.rx * 0.85, jz + Math.sin(ang) * df.rx * 0.85]],
                [df.rz * 1.45, df.rz * 1.75, df.rz * 1.45], 1.0, 55, 4
            ));
            palmAnchors.push([jx - Math.sin(ang) * df.rz * 1.15, jz + Math.cos(ang) * df.rz * 1.15, 44, 11]);
            boulderZones.push([jx + Math.cos(ang) * df.rx * 0.9, jz + Math.sin(ang) * df.rx * 0.9, 55, 10]);
        }
        // Shallow dampening seepage neck linking the 2 central lagoons
        channels.push(compileChannel([[-46, 122], [-4, 104], [28, 92]], [9, 8, 10], scFit, 16, 5));
        channels.push(compileChannel([[22, 42], [-22, 4], [-58, -28]], [8, 7, 9], scFit, 16, 5));
        // Small dry sandy bar poking into the biggest lagoon
        pools.push({ cx: 56 * scFit, cz: 78 * scFit, rx: 30 * scFit, rz: 14 * scFit, ca: Math.cos(0.36), sa: Math.sin(0.36), isIsland: true, boost: 1.0 });
    }
    else if (oasisType === 'wadi-ribbon')
    {
        // Tafilalt / Wadi Bani Khalid: bold continuous meandering perennial desert stream + 2 calm widened pools
        const mainPts = [
            jit(-140, 310, 14), jit(-48, 224, 18), jit(86, 132, 20), jit(118, 22, 20),
            jit(16, -78, 20), jit(-104, -158, 18), jit(-62, -252, 16), jit(42, -310, 14)
        ];
        channels.push(compileChannel(mainPts, [18, 24, 34, 22, 20, 36, 22, 15], scFit, 26, 8));
        // Mid-stream sandbar spit inside the wide southern bend
        pools.push({ cx: 74 * scFit, cz: 112 * scFit, rx: 22 * scFit, rz: 46 * scFit, ca: Math.cos(0.55), sa: Math.sin(0.55), isIsland: true, boost: 0.95 });
        corridors.push(compileChannel(mainPts, [86, 108, 128, 104, 102, 128, 100, 82], scFit, 60, 6));
        for (let i = 1; i < mainPts.length - 1; i++)
        {
            const side = i % 2 === 0 ? 1 : -1;
            palmAnchors.push([mainPts[i][0] * scFit + side * 48, mainPts[i][1] * scFit, 46, 12]);
            boulderZones.push([mainPts[i][0] * scFit - side * 66, mainPts[i][1] * scFit, 56, 12]);
        }
        // Subtle weathered sandstone bank outcrops hugging the outer meander bends
        rockBenches.push(
            { cx: 148 * scFit, cz: 68 * scFit, rx: 48, rz: 28, h: 9.5, ang: -0.4 },
            { cx: -148 * scFit, cz: -148 * scFit, rx: 52, rz: 30, h: 10.5, ang: 0.5 }
        );
    }
    else if (oasisType === 'crescent-spring')
    {
        // Siwa / Huacachina / Dunhuang: deep crescent lagoon + central palm islet + curved spit + satellite pool!
        const ang = 0.18 + rng.signed() * 0.25;
        pools.push({ cx: -12, cz: 18, rx: 148 * oScale, rz: 74 * oScale, ca: Math.cos(ang), sa: Math.sin(ang), bend: 0.58, level: waterLevelBase, depth: 3.8, isIsland: false });
        // Emergent palm-crowned central islet & jutting peninsula spit so it's never a bare round puddle
        pools.push({ cx: -18, cz: 32, rx: 44 * oScale, rz: 22 * oScale, ca: Math.cos(ang + 0.15), sa: Math.sin(ang + 0.15), isIsland: true, boost: 1.25 });
        pools.push({ cx: 58 * oScale, cz: -2 * oScale, rx: 24 * oScale, rz: 32 * oScale, ca: Math.cos(ang - 0.3), sa: Math.sin(ang - 0.3), isIsland: true, boost: 1.05 });
        // Companion satellite seepage lagoon connected by a winding narrow channel
        pools.push({ cx: 152 * scFit, cz: -112 * scFit, rx: 66 * oScale, rz: 42 * oScale, ca: Math.cos(-0.48), sa: Math.sin(-0.48), bend: -0.25, level: waterLevelBase, depth: 2.7, isIsland: false });
        channels.push(compileChannel([[78, -28], [108, -62], [134, -92]], [13, 10, 12], scFit, 18, 5));
        corridors.push(compileChannel([[-165, 22], [-18, 28], [86, -24], [176, -126]], [115, 195, 138, 125], Math.min(1.20, oScale), 68, 6));
        for (let k = 0; k < 8; k++)
        {
            const a = (k / 8) * Math.PI * 2;
            palmAnchors.push([-12 + Math.cos(a) * 145 * oScale, 20 + Math.sin(a) * 98 * oScale, 42, 10]);
        }
        palmAnchors.push([-18, 32, 22, 6], [156 * scFit, -112 * scFit, 54, 10]);
        boulderZones.push([-145 * scFit, -72 * scFit, 58, 16], [142 * scFit, 88 * scFit, 58, 14]);
    }
    else if (oasisType === 'guelta-pools')
    {
        // Ennedi / Chebika: 3 stepped rock-rimmed desert pools stepping down across a gentle dune amphitheater
        const pDefs = [
            { cx: -118, cz: -192, rx: 68, rz: 48, ang: 0.35, level: 18.0, depth: 3.1 },
            { cx: -8,   cz: -36,  rx: 92, rz: 58, ang: -0.22, level: 15.6, depth: 3.3 },
            { cx: 58,   cz: 168,  rx: 124, rz: 66, ang: 0.14, level: 13.4, depth: 3.4 }
        ];
        for (const df of pDefs)
        {
            pools.push({
                cx: df.cx * scFit, cz: df.cz * scFit, rx: df.rx * oScale, rz: df.rz * oScale,
                ca: Math.cos(df.ang), sa: Math.sin(df.ang), bend: 0.18,
                level: df.level, depth: df.depth, isIsland: false
            });
            rockBenches.push(
                { cx: (df.cx - df.rx * 0.95) * scFit, cz: (df.cz - df.rz * 0.35) * scFit, rx: 52, rz: 36, h: 7.2, ang: df.ang + 0.3 },
                { cx: (df.cx + df.rx * 0.90) * scFit, cz: (df.cz - df.rz * 0.25) * scFit, rx: 46, rz: 32, h: 5.8, ang: df.ang - 0.4 }
            );
            palmAnchors.push([(df.cx + 22) * scFit, (df.cz + df.rz * 0.92) * scFit, 46, 12]);
            palmAnchors.push([(df.cx - 38) * scFit, (df.cz + df.rz * 0.72) * scFit, 42, 10]);
            boulderZones.push([df.cx * scFit, df.cz * scFit, df.rx * 1.35, 18]);
        }
        // Emergent rocky sandbar in the lower pool
        pools.push({ cx: 52 * scFit, cz: 172 * scFit, rx: 32 * scFit, rz: 20 * scFit, ca: 0.96, sa: 0.28, isIsland: true, boost: 1.35, level: 13.4 });
        // Spillway linking channels (kept shallow so stepped pools stay distinct)
        channels.push(compileChannel([[-92, -152], [-58, -108], [-32, -74]], [11, 9, 12], scFit, 18, 5));
        channels.push(compileChannel([[14, 14], [32, 68], [46, 118]], [13, 10, 14], scFit, 18, 5));
        corridors.push(compileChannel([[-135, -218], [-12, -38], [62, 182]], [135, 158, 182], Math.min(1.18, oScale), 65, 6));
    }

    // Separate water pools from emergent island boosts
    const waterPools = pools.filter(p => !p.isIsland);
    const islandBoosts = pools.filter(p => p.isIsland);

    const hasOasis = oasisType !== 'none';
    const rMaxWater = half * 0.69; // Strictly inside falloff.inner = 0.72 (360 m) so water level stays 100% flat!

    // Evaluate heightfield across R × R
    for (let z = 0; z < R; z++)
    {
        const wz = -half + z * step;
        const pz = wz / half; // [-1, 1]
        const row = z * R;
        for (let x = 0; x < R; x++)
        {
            const wx = -half + x * step;
            const px = wx / half;
            const i = row + x;
            const rRad = Math.hypot(wx, wz);

            // Rich multi-octave organic domain warp so every shoreline & lagoon reads 100% natural (never geometric ovals!)
            const nMacro = fbm2Fast(wx * 0.0046 + 3.1, wz * 0.0046 - 2.7, seed + 19);
            const nMacroB = fbm2Fast(wx * 0.0046 - 11.8, wz * 0.0046 + 8.3, seed + 41);
            const nMid = fbm2Fast(wx * 0.0155 - 7.4, wz * 0.0155 + 5.2, seed + 73);
            const nMidB = fbm2Fast(wx * 0.0155 + 14.2, wz * 0.0155 - 9.6, seed + 109);
            const nFine = vnoise2(wx * 0.052 + 11.2, wz * 0.052 - 8.6, seed + 197);
            const warpX = (nMacro - 0.5) * 46.0 + (nMid - 0.5) * 20.0 + (nFine - 0.5) * 5.5;
            const warpZ = (nMacroB - 0.5) * 46.0 + (nMidB - 0.5) * 20.0 + (nFine - 0.5) * 5.5;
            const qx = wx + warpX;
            const qz = wz + warpZ;

            // 1. Oasis channel/pool SDF (negative = submerged water bed, positive = dry ground)
            let dWater = 999.0;
            let localLevel = waterLevelBase;
            let localDepth = 3.1;
            let dCorridor = 999.0;
            let islandLift = 0.0;

            if (hasOasis)
            {
                for (let c = 0; c < corridors.length; c++)
                {
                    dCorridor = Math.min(dCorridor, evalChannelSdf(corridors[c], wx + warpX * 0.55, wz + warpZ * 0.55, dCorridor));
                }
                for (let c = 0; c < channels.length; c++)
                {
                    const dc = evalChannelSdf(channels[c], qx, qz, dWater + 12.0);
                    dWater = smin(dWater, dc, 11.0);
                }
                for (let p = 0; p < waterPools.length; p++)
                {
                    const pl = waterPools[p];
                    const dp = evalPoolSdf(pl, qx, qz);
                    if (dp < dWater + 18.0)
                    {
                        const prev = dWater;
                        dWater = smin(dWater, dp, 12.0);
                        if (dp < prev)
                        {
                            localLevel = pl.level ?? waterLevelBase;
                            localDepth = pl.depth ?? 3.1;
                        }
                    }
                }
                // For stepped guelta-pools, smoothly grade baseline level along Z so upper pools sit on higher shelves
                if (oasisType === 'guelta-pools')
                {
                    localLevel = Mix(18.0, 13.4, Smoothstep(-210, 165, wz));
                }
                // Carve emergent sandbar islands back up out of broad pools (crescent-spring / guelta-pools)
                for (let k = 0; k < islandBoosts.length; k++)
                {
                    const isl = islandBoosts[k];
                    const di = evalPoolSdf(isl, qx, qz);
                    if (oasisType === 'crescent-spring' || oasisType === 'guelta-pools' || oasisType === 'wadi-ribbon' || oasisType === 'interdune-lagoons')
                    {
                        dWater = smax(dWater, -di, 6.0);
                    }
                    const inside = 1.0 - Smoothstep(-14.0, 8.0, di);
                    islandLift = Math.max(islandLift, inside * (isl.boost ?? 0.8));
                }
                // Gentle radial stop so water stays cleanly inside the flat untitled inner disk (r <= rMaxWater)
                const rimPush = Smoothstep(rMaxWater - 28, rMaxWater + 12, rRad) * 48.0;
                dWater += rimPush;
            }

            // 2. Surrounding sweeping desert dunes (domain-warped & smooth-max blended for silky natural S-curves!)
            const wpx = px + (nMacro - 0.5) * 0.22;
            const wpz = pz + (nMacroB - 0.5) * 0.22;
            const u = wpx * wDirX + wpz * wDirZ;
            const v = wpx * cDirX + wpz * cDirZ;
            const relM = relief;
            let duneH = 0.0;
            if (duneStyle === 'star-dunes')
            {
                const a1 = evalStarArm(u, v, -0.44, -0.18, 0.25 + seedPh * 0.2, 0.82, 0.68, relM, worldSpan);
                const a2 = evalStarArm(u, v, -0.44, -0.18, 1.85 + seedPh * 0.2, 0.78, 0.62, relM, worldSpan);
                const a3 = evalStarArm(u, v, -0.44, -0.18, -1.32 + seedPh * 0.2, 0.76, 0.58, relM, worldSpan);
                const b1 = evalStarArm(u, v, 0.42, 0.14, 0.55 - seedPh * 0.2, 0.80, 0.64, relM, worldSpan);
                const b2 = evalStarArm(u, v, 0.42, 0.14, 2.25 - seedPh * 0.2, 0.74, 0.58, relM, worldSpan);
                const b3 = evalStarArm(u, v, 0.42, 0.14, -1.05 - seedPh * 0.2, 0.72, 0.56, relM, worldSpan);
                const c1 = evalAsymDune(u, v, -0.78, 0.44, 0.46, seedPh + 1.1, relM, worldSpan, 0.64);
                const c2 = evalAsymDune(u, v, 0.78, 0.42, 0.46, seedPh + 3.4, relM, worldSpan, 0.64);
                duneH = smax(smax(Math.max(a1, a2, a3), Math.max(b1, b2, b3), 8.0), smax(c1, c2, 8.0), 10.0);
            }
            else if (duneStyle === 'linear-seif')
            {
                const s1 = evalAsymDune(u, v, -0.68, 0.52, 0.36, seedPh + 0.4, relM, worldSpan, 0.66);
                const s2 = evalAsymDune(u, v, -0.22, 0.56, 0.38, seedPh + 2.1, relM, worldSpan, 0.66);
                const s3 = evalAsymDune(u, v, 0.28, 0.54, 0.36, seedPh + 3.9, relM, worldSpan, 0.66);
                const s4 = evalAsymDune(u, v, 0.72, 0.48, 0.34, seedPh + 5.2, relM, worldSpan, 0.66);
                duneH = smax(smax(s1, s2, 7.0), smax(s3, s4, 7.0), 7.0);
            }
            else if (duneStyle === 'rolling-sheets')
            {
                const r1 = evalAsymDune(u, v, -0.58, 0.40, 0.68, seedPh + 0.7, relM, worldSpan, 0.34);
                const r2 = evalAsymDune(u, v, 0.02, 0.44, 0.72, seedPh + 2.5, relM, worldSpan, 0.34);
                const r3 = evalAsymDune(u, v, 0.58, 0.38, 0.68, seedPh + 4.3, relM, worldSpan, 0.34);
                duneH = smax(smax(r1, r2, 12.0), r3, 12.0) + (nMacro - 0.5) * 14.0;
            }
            else
            {
                // Default: sweeping barchanoid/transverse golden erg with graceful curved crests & smooth-max transitions!
                const d1 = evalAsymDune(u, v, -0.62, 0.48, 0.56, seedPh + 0.6, relM, worldSpan, 0.60);
                const d2 = evalAsymDune(u, v, -0.06, 0.54, 0.60, seedPh + 2.3, relM, worldSpan, 0.60);
                const d3 = evalAsymDune(u, v, 0.48, 0.50, 0.56, seedPh + 4.1, relM, worldSpan, 0.60);
                const d4 = evalAsymDune(u, v, 0.90, 0.40, 0.48, seedPh + 5.6, relM, worldSpan, 0.58);
                const bg = evalAsymDune(wpz, wpx, -0.76, 0.44, 0.58, seedPh + 1.4, relM, worldSpan, 0.42);
                duneH = smax(smax(smax(d1, d2, 11.0), smax(d3, d4, 11.0), 11.0), bg, 14.0);
            }

            // Sculpt iconic hero flanking barchan domes for the default braided-channel oasis (smooth-max blended, zero creases!)
            if (oasisType === 'braided-channel' && duneStyle === 'transverse-erg')
            {
                const heroR = evalHeroDuneMound(wx, wz, 265, -48, 175, 138, 0.28, relM * 0.68, -0.90, 0.42);
                const heroL = evalHeroDuneMound(wx, wz, -282, 18, 188, 145, -0.26, relM * 0.56, -0.88, 0.34);
                const heroBgL = evalHeroDuneMound(wx, wz, -240, -325, 225, 140, 0.16, relM * 0.52, -0.78, 0.48);
                const heroBgR = evalHeroDuneMound(wx, wz, 155, -345, 235, 145, -0.20, relM * 0.58, -0.82, 0.50);
                const fgR = evalHeroDuneMound(wx, wz, 305, 235, 185, 158, 0.38, relM * 0.42, -0.86, 0.36);
                const fgL = evalHeroDuneMound(wx, wz, -295, 245, 175, 150, -0.34, relM * 0.38, -0.86, 0.34);
                const heroMax = smax(smax(smax(heroR, heroL, 14.0), smax(heroBgL, heroBgR, 16.0), 16.0), smax(fgR, fgL, 16.0), 16.0);
                duneH = smax(duneH * 0.58, heroMax, 14.0);
            }

            // Softly carve dunes back outside the oasis corridor (always staying >= 14 m outside actual water channels!)
            let duneMask = 1.0;
            if (hasOasis)
            {
                const corrMask = Smoothstep(-18.0, 112.0, dCorridor);
                const watMask = Smoothstep(10.0, 68.0, dWater);
                duneMask = corrMask * watMask;
                if (oasisType === 'interdune-lagoons')
                {
                    duneMask = Smoothstep(6.0, 48.0, dWater) * Mix(0.45, 1.0, Smoothstep(-8.0, 62.0, dCorridor));
                }
            }
            const duneSand = Math.max(0, duneH * duneMask);

            // Optional low sandstone bench outcrops (guelta-pools / wadi-ribbon)
            let rockBenchH = 0.0;
            for (let r = 0; r < rockBenches.length; r++)
            {
                const rb = rockBenches[r];
                const dx = qx - rb.cx, dz = qz - rb.cz;
                const lx = dx * Math.cos(rb.ang) + dz * Math.sin(rb.ang);
                const lz = -dx * Math.sin(rb.ang) + dz * Math.cos(rb.ang);
                const d = Math.hypot(lx / rb.rx, lz / rb.rz);
                if (d < 1.25)
                {
                    const m = (1.0 - Smoothstep(0.35, 1.15, d)) * Smoothstep(2.0, 18.0, dWater);
                    rockBenchH = Math.max(rockBenchH, rb.h * m * (0.72 + 0.35 * nMid));
                }
            }

            // 3. Base flat sandy corridor floor + crisp incised oasis channel banks + flat hydrostatic water
            const floorBase = localLevel + 1.85 + (nMacro - 0.5) * 0.72 + (nMid - 0.5) * 0.34 + islandLift;
            let groundY = floorBase;
            let wDepth = 0.0;
            let inChannel = 0.0;
            let onBankOrIsland = 0.0;

            if (hasOasis)
            {
                // Crisp slightly-stepped bank profile so shorelines & island rims read sharply against the water!
                const bankT = Smoothstep(-5.2, 4.6, dWater);
                const bedTarget = localLevel - localDepth * (0.86 + 0.20 * (1.0 - Smoothstep(-22.0, -2.0, dWater)));
                groundY = Mix(bedTarget, floorBase, bankT);
                inChannel = 1.0 - Smoothstep(-1.5, 2.5, dWater);
                onBankOrIsland = (1.0 - Smoothstep(-1.0, 16.0, dWater)) * (1.0 - inChannel)
                    + (dCorridor < 24.0 && dWater > 2.0 ? 0.55 : 0.0);
                if (dWater < 4.5 && rRad < rMaxWater)
                {
                    wDepth = Math.max(0.0, localLevel - groundY);
                }
            }

            // Subtle physical macro wind-wave undulations on outer dunes (crisp micro-ripples come from GPU TERRAIN_FS normal!)
            const rippleEnv = duneMask * Smoothstep(2.0, 14.0, duneSand);
            const ripPhase = (wx * wDirX + wz * wDirZ) * 0.42 + (nMid - 0.5) * 5.2 + (nFine - 0.5) * 1.4;
            const macroRipple = Math.sin(ripPhase) * 0.14 * rippleEnv;

            const totalGround = Math.max(1.0, groundY + duneSand + macroRipple + rockBenchH);
            const bedFrac = rockBenchH > 1.5
                ? totalGround - Math.max(0.12, 0.45 * (1.0 - Smoothstep(2.0, 7.0, rockBenchH)))
                : Math.max(0.5, totalGround - Math.max(2.6, duneSand + 2.8));
            bed[i] = bedFrac;
            fine[i] = Math.max(0.0, totalGround - bedFrac);
            coarse[i] = (hasOasis && dWater > 6.0 && dCorridor < 35.0 && nFine > 0.72 && duneSand < 6.0)
                ? (nFine - 0.72) * 0.18
                : 0.0;
            water[i] = wDepth;

            // Erosion guide RGBA (B kept <= 200 so it stays completely below the red lock-overlay threshold 0.86*255=219!)
            const gi = i * 4;
            guideBytes[gi + 0] = inChannel > 0.05 ? Math.round(Clamp(inChannel, 0, 1) * 175) : 0; // R: oasis channel marker
            const deepCenter = hasOasis && rRad < rMaxWater - 12 ? (1.0 - Smoothstep(-8.0, -1.0, dWater)) : 0.0;
            guideBytes[gi + 1] = deepCenter > 0.05 ? Math.round(Clamp(deepCenter, 0, 1) * 185) : 0; // G: capped groundwater recharge
            const prot = Clamp(Math.max(inChannel * 0.55, onBankOrIsland * 0.78), 0, 0.78);
            guideBytes[gi + 2] = Math.round(prot * 255); // B: gentle bank/island preservation (<= 199)
            guideBytes[gi + 3] = Math.round(Clamp(duneMask, 0, 1) * 255); // A: active aeolian erg sand supply
        }
    }

    return {
        waterLevel: waterLevelBase,
        oasisType,
        duneStyle,
        palmAnchors,
        boulderZones,
        hasOasis
    };
}
