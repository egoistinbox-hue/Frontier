/**
 * 10 Procedural, Seed-Driven Desert Rocky Canyon Landscapes.
 *
 * Every map features:
 *   - Fully procedural seed-driven generation (splines, ridges, dunes, rock
 *     formations, arches, rivers, lakes, oases, roads & boulder scatter).
 *   - Organic domain-warped radial smooth falloff tapering to a continuous
 *     outer infinite desert horizon apron (zero harsh square cutoffs).
 *   - High-resolution terrain grid + live CPU Werner/Bagnold wind-erosion &
 *     33.9° slipface avalanche pass on the mobile sand sheet.
 *   - Strictly flat/banded mineral color palettes (zero bitmap textures).
 *   - True 3D non-heightfield rock formations (double arches, overhanging
 *     slot-canyon walls & bridges, wind-undercut hoodoos, tilted flatirons,
 *     razor knife-edge fins, columnar mesas/buttes, Navajo buttress domes).
 */

import {
    clamp, lerp, smoothstep, smootherstep, createRng,
    snoise2, fbm2, ridged2, duneWave, organicFalloff,
    sampleSpline2D, queryPolyline2D, hexRgb, mixRgb, TAU
} from './DesertNoise.js';
import {
    MeshBuilder, addStratifiedMesa, addNaturalArch, addHoodoo,
    addFlatironSlab, addKnifeFin, addButtressDome, addOverhangCliff,
    addBoulder, addDesertPalm, addDesertPine, addScrubTuft,
    addHangingVine, addStoneBox
} from './DesertRockBuilder.js';

export const HERO_SPAN_M = 1120; // 1.12 km hero basin

const P = hex => hexRgb(hex);

/**
 * Shared terrain-height strata coloring with sharp flat sedimentary bands.
 */
function sampleFlatBand(bands, y, scale = 0.048, seed = 0)
{
    const n = bands.length;
    const t = ((y * scale + snoise2(seed * 0.2, y * 0.015, seed) * 0.14) % 1 + 1) % 1;
    const s = t * n;
    const i0 = Math.floor(s) % n;
    const i1 = (i0 + 1) % n;
    return mixRgb(bands[i0], bands[i1], smoothstep(0.72, 0.98, s - Math.floor(s)));
}

/**
 * Helper to create a procedural meandering 2D spline across the hero basin.
 */
function makeWindingSpline(rng, points, jitter = 38, segs = 18)
{
    const ctrl = points.map(([x, z, w, e = 0], i) =>
    {
        const edge = i === 0 || i === points.length - 1 ? 0.25 : 1.0;
        return [x + rng.signed() * jitter * edge, z + rng.signed() * jitter * edge, w, e];
    });
    return sampleSpline2D(ctrl, segs);
}

/**
 * Helper to scatter road/trail cairn markers along a polyline.
 */
function scatterRoadCairns(mb, poly, sampleH, rng, col, spacing = 10, offsetExtra = 2.6)
{
    for (let i = 6; i < poly.length - 6; i += spacing)
    {
        const pt = poly[i];
        if (Math.hypot(pt.x, pt.z) > 410) continue;
        const side = (i / spacing) % 2 === 0 ? 1 : -1;
        const sx = -pt.tz, sz = pt.tx;
        const px = pt.x + sx * (pt.w + offsetExtra) * side;
        const pz = pt.z + sz * (pt.w + offsetExtra) * side;
        const py = sampleH(px, pz);
        addStoneBox(mb, px, py + 0.55, pz, 0.95, 1.35, 0.95, rng.range(0, TAU), col);
        addStoneBox(mb, px, py + 1.38, pz, 0.58, 0.45, 0.58, rng.range(0, TAU), col.map(v => v * 1.12));
    }
}

/* ============================================================================
 *  10 PROCEDURAL DESERT ROCKY CANYON MAP DEFINITIONS
 * ========================================================================== */

export const DESERT_MAPS = [
    // ------------------------------------------------------------------------
    // 01. RED ROCK WASH (Valley of Fire style — Ref 1)
    // ------------------------------------------------------------------------
    {
        index: 1,
        id: 'red-rock-wash',
        name: 'Red Rock Wash',
        region: 'Mohave Sandstone Basin',
        subtitle: 'Jagged rust-red ridges flanking a pale sandy wash, desert road & sage scrub',
        swatch: '#c84b31',
        tags: ['Canyon', 'Wash', 'Road', 'Scrub'],
        defaultSeed: 1042,
        quickSeeds: [1042, 2317, 4809, 7731],
        windDir: [0.84, 0.54],
        rippleStrength: 0.45,
        defaultWindSteps: 2,
        waterLevel: -999,
        palette: {
            rock: [P('#a93d2b'), P('#c84f34'), P('#8e3124'), P('#d96844'), P('#b6442e'), P('#78281e')],
            sandStoss: P('#e8c39e'),
            sandSlip: P('#cf9a70'),
            gravel: P('#b66a4c'),
            road: P('#c9a37e'),
            wet: P('#7a4b35'),
            oasis: P('#5e7240'),
            horizon: P('#d9a37f'),
            waterShallow: P('#2ca69c'),
            waterDeep: P('#125c62')
        },
        lighting: {
            noon:   { az: 138, el: 56, sun: '#fff5e4', skyZ: '#4f86c6', skyM: '#a8cbe8', skyH: '#f0dbc7', fog: '#e8c7ae', fogDens: 0.00024 },
            golden: { az: 242, el: 22, sun: '#ffd39b', skyZ: '#3d6ea8', skyM: '#9ab6d1', skyH: '#f3cfa8', fog: '#e5b58d', fogDens: 0.00029 },
            sunset: { az: 266, el: 11, sun: '#ff965a', skyZ: '#2d3b66', skyM: '#965c6b', skyH: '#f5a672', fog: '#de9065', fogDens: 0.00033 },
            dusk:   { az: 282, el: 6,  sun: '#d47c8e', skyZ: '#1a2038', skyM: '#4e4163', skyH: '#c47c7e', fog: '#94626b', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [6, 34, 295],    target: [0, 20, -60] },
            ground:  { pos: [4, 12, 190],    target: [0, 16, -40] },
            aerial:  { pos: [290, 290, 360], target: [0, 14, 0] },
            falloff: { pos: [590, 270, 560], target: [0, 10, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const wash = makeWindingSpline(rng, [
                [-40, 520, 42], [22, 260, 34], [-18, 40, 28], [32, -190, 36], [-28, -520, 48]
            ], 42, 18);
            const road = makeWindingSpline(rng, [
                [-12, 520, 6.2], [40, 240, 5.8], [6, 20, 5.6], [52, -210, 5.8], [4, -520, 6.2]
            ], 22, 20);
            const qW = {}, qR = {};
            const pal = this.palette;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 285, 515, 62);
                queryPolyline2D(wash, x, z, qW);
                queryPolyline2D(road, x, z, qR);

                const ridgeN = ridged2(x * 0.0058 + 2.1, z * 0.0058 - 1.4, seed, 4);
                const detailN = fbm2(x * 0.017, z * 0.017, seed + 19, 3);
                const wallMask = smoothstep(qW.w * 0.72, qW.w * 2.55, qW.dist);
                // Stepped sandstone bench terracing on canyon flanks
                let rawH = (12 + ridgeN * 68 + detailN * 24) * wallMask;
                rawH = lerp(rawH, Math.floor(rawH / 11) * 11 + smoothstep(0.6, 1.0, (rawH % 11) / 11) * 11, 0.34);
                // Soft braided sandy wash bed with gentle cross-slope
                const washBed = 2.0 + snoise2(x * 0.025, z * 0.025, seed + 7) * 0.75 + smoothstep(0, qW.w, qW.dist) * 3.8;
                let h = lerp(washBed, rawH, smoothstep(qW.w * 0.55, qW.w * 1.9, qW.dist)) * fo;

                // Subtle low sand dunes creeping at outer perimeter
                const sandAmt = clamp(1 - smoothstep(qW.w * 0.65, qW.w * 1.85, qW.dist), 0, 1) * 0.92 + (1 - fo) * 0.55;
                const roadMask = 1 - smoothstep(qR.w * 0.58, qR.w * 1.32, qR.dist);
                const roadTarget = lerp(h, Math.min(h, washBed * fo + 1.8), 0.78);
                h = lerp(h, roadTarget, roadMask);

                const rockAmt = clamp(wallMask * fo * smoothstep(5, 22, h), 0, 1);
                out.h = h;
                out.sand = clamp(sandAmt * 3.2, 0, 4.5);
                out.sandMask = clamp(sandAmt * (1 - rockAmt * 0.75), 0, 1);
                out.rock = rockAmt;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - out.sandMask) * (1 - rockAmt) * 0.85, 0, 1);
                out.wet = 0; out.oasis = 0;
            };

            return {
                sample,
                waterBodies: [],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Jagged stratified flank crags framing both sides of the wash
                        const cragCount = 14;
                        for (let i = 0; i < cragCount; i++)
                        {
                            const t = rng.range(0.18, 0.80);
                            const pt = wash[Math.floor(t * (wash.length - 1))];
                            const side = i % 2 === 0 ? 1 : -1;
                            const dist = pt.w + rng.range(72, 152);
                            const cx = pt.x + (-pt.tz) * dist * side;
                            const cz = pt.z + pt.tx * dist * side;
                            if (Math.hypot(cx, cz) > 355 || cz > 210) continue;
                            addStratifiedMesa(mb, {
                                x: cx, y: getH(cx, cz) - 4, z: cz,
                                rx: rng.range(18, 42), rz: rng.range(14, 30),
                                height: rng.range(28, 66), rotY: rng.range(0, TAU),
                                seed: seed + i * 71, segsA: 28, segsY: 16,
                                talusFrac: 0.34, topTaper: rng.range(0.38, 0.68),
                                columnFlutes: rng.int(7, 13), fluteDepth: 0.16,
                                flatTop: rng.float() > 0.55,
                                bands: pal.rock, talusCol: pal.gravel
                            });
                        }
                        // Foreground & wash-edge angular red boulders
                        for (let i = 0; i < 150; i++)
                        {
                            const bx = rng.range(-360, 360), bz = rng.range(-360, 360);
                            if (Math.hypot(bx, bz) > 370) continue;
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 4.5) continue;
                            queryPolyline2D(wash, bx, bz, qW);
                            if (qW.dist < qW.w * 0.62 && rng.float() > 0.15) continue;
                            const sc = rng.range(1.2, 6.4);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * rng.range(0.8, 1.4), ry: sc * rng.range(0.5, 1.1), rz: sc * rng.range(0.7, 1.3),
                                rotX: rng.signed() * 0.3, rotY: rng.range(0, TAU), rotZ: rng.signed() * 0.3,
                                style: rng.float() > 0.25 ? 'angular' : 'slab',
                                seed: seed + 1200 + i * 17, col: rng.pick(pal.rock)
                            });
                        }
                        // Sparse sage-olive desert scrub bushes lining the wash edges
                        for (let i = 0; i < 210; i++)
                        {
                            const sx = rng.range(-340, 340), sz = rng.range(-340, 340);
                            if (Math.hypot(sx, sz) > 350) continue;
                            queryPolyline2D(road, sx, sz, qR);
                            if (qR.dist < qR.w + 2.5) continue;
                            const hy = getH(sx, sz);
                            if (hy > 24) continue;
                            addScrubTuft(mb, sx, hy, sz, rng.range(1.1, 2.5), rng.float() > 0.3 ? [0.34, 0.42, 0.25] : [0.48, 0.45, 0.28], seed + 3000 + i * 11);
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#b85b3f'), 11);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 02. EMERALD SLOT OASIS (Waterfall Slot Canyon + Bridge + Pool — Ref 2)
    // ------------------------------------------------------------------------
    {
        index: 2,
        id: 'emerald-slot-oasis',
        name: 'Emerald Slot Oasis',
        region: 'Redwall Limestone Gorge',
        subtitle: 'Overhanging stepped slot canyon, natural stone bridge, waterfall & turquoise pool',
        swatch: '#1fa69a',
        tags: ['Slot Canyon', 'Oasis', 'Waterfall', 'Arch', 'River', 'Road'],
        defaultSeed: 2088,
        quickSeeds: [2088, 3412, 5916, 8204],
        windDir: [0.35, 0.94],
        rippleStrength: 0.20,
        defaultWindSteps: 0,
        waterLevel: 4.2,
        palette: {
            rock: [P('#c96841'), P('#df8458'), P('#a74e2f'), P('#e69f70'), P('#8c3e26'), P('#d3754c')],
            sandStoss: P('#e6b98a'),
            sandSlip: P('#c99162'),
            gravel: P('#9f5d3e'),
            road: P('#c99d76'),
            wet: P('#633a27'),
            oasis: P('#3c6e34'),
            horizon: P('#d89c78'),
            waterShallow: P('#29d4b8'),
            waterDeep: P('#0b6b68')
        },
        lighting: {
            noon:   { az: 162, el: 68, sun: '#fff8ec', skyZ: '#4284c9', skyM: '#9ecbe8', skyH: '#eed8c2', fog: '#e3c0a3', fogDens: 0.00024 },
            golden: { az: 196, el: 34, sun: '#ffd8a4', skyZ: '#3367a3', skyM: '#8fb4cf', skyH: '#f2cba0', fog: '#dfad86', fogDens: 0.00028 },
            sunset: { az: 245, el: 14, sun: '#ff9c63', skyZ: '#293760', skyM: '#8d596b', skyH: '#f2a470', fog: '#d68960', fogDens: 0.00033 },
            dusk:   { az: 270, el: 7,  sun: '#ce788c', skyZ: '#171e35', skyM: '#473d5e', skyH: '#bc7578', fog: '#8b5c66', fogDens: 0.00036 }
        },
        defaultLighting: 'noon',
        cameras: {
            hero:    { pos: [0, 32, 162],    target: [0, 32, -58] },
            ground:  { pos: [0, 15, 86],     target: [0, 32, -78] },
            aerial:  { pos: [260, 310, 330], target: [0, 28, -10] },
            falloff: { pos: [590, 285, 550], target: [0, 20, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const poolX = rng.signed() * 8, poolZ = -48 + rng.signed() * 10;
            const poolR = 62 + rng.range(-4, 6);
            const gorge = makeWindingSpline(rng, [
                [poolX + rng.signed() * 6, 520, 52],
                [poolX - 6, 250, 44],
                [poolX, 95, 42],
                [poolX, poolZ, poolR * 0.78]
            ], 10, 16);
            const road = makeWindingSpline(rng, [
                [140, 510, 5.8], [168, 210, 5.6], [148, -40, 5.6], [118, -280, 5.8], [20, -510, 6.0]
            ], 26, 20);
            const qG = {}, qR = {};
            const pal = this.palette;
            const wl = this.waterLevel;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 215, 490, 96);
                queryPolyline2D(gorge, x, z, qG);
                queryPolyline2D(road, x, z, qR);

                const dPool = Math.hypot(x - poolX, z - poolZ);
                const poolOpen = 1 - smoothstep(poolR * 0.85, poolR * 1.48, dPool);
                const gorgeOpen = 1 - smoothstep(qG.w * 0.78, qG.w * 1.75, qG.dist);
                const carveMask = Math.max(poolOpen, gorgeOpen);

                // Irregular terraced sandstone massif (not a flat round disc) tapering gently into endless plain
                const nMacro = fbm2(x * 0.0046, z * 0.0046, seed, 4);
                const nRidge = ridged2(x * 0.0055, z * 0.0055, seed + 19, 3);
                const nFine = fbm2(x * 0.02, z * 0.02, seed + 33, 3);
                const lobeMask = smoothstep(0.18, 0.78, nMacro * 0.7 + nRidge * 0.35 + (1 - smoothstep(80, 360, dPool)) * 0.65);
                let plateau = (18 + (56 + nMacro * 34 + nFine * 8) * lobeMask);
                // Step-terrace the canyon rim & walls
                const steps = 14;
                plateau = lerp(plateau, Math.floor(plateau / steps) * steps + smoothstep(0.72, 1.0, (plateau % steps) / steps) * steps, 0.52);

                const basinFloor = lerp(wl - 7.5, wl - 1.4, smoothstep(0, poolR * 0.9, dPool));
                let h = lerp(plateau, basinFloor, smoothstep(0.12, 0.88, carveMask));
                // Back waterfall amphitheater headwall slightly steeper
                if (z < poolZ - poolR * 0.65)
                {
                    const head = smoothstep(poolZ - poolR * 0.65, poolZ - poolR * 1.15, z) * (1 - smoothstep(poolR * 0.6, poolR * 1.6, Math.abs(x - poolX)));
                    h = lerp(h, plateau + 10, head * 0.65);
                }
                h *= fo;

                // Rim scenic road graded on eastern plateau
                const roadMask = (1 - smoothstep(qR.w * 0.55, qR.w * 1.35, qR.dist)) * smoothstep(0.35, 0.75, fo) * (1 - carveMask);
                h = lerp(h, h * 0.92 + 5.2, roadMask * 0.35);

                const wet = (1 - smoothstep(wl, wl + 3.2, h)) * smoothstep(0.18, 0.55, carveMask);
                const oasis = smoothstep(wl - 0.5, wl + 1.2, h) * (1 - smoothstep(wl + 1.2, wl + 7.5, h)) * smoothstep(0.18, 0.7, carveMask);
                const rock = clamp((1 - carveMask) * smoothstep(10, 32, h) + smoothstep(0.15, 0.6, carveMask) * (1 - wet) * 0.6, 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 1.8, 0, 2.5);
                out.sandMask = clamp((1 - fo) * 0.8 + (1 - rock) * (1 - wet) * 0.65, 0, 1);
                out.rock = rock;
                out.road = roadMask;
                out.gravel = clamp((1 - out.sandMask) * (1 - rock) * 0.5, 0, 1);
                out.wet = wet;
                out.oasis = oasis;
            };

            const wfX = poolX + rng.signed() * 8;
            const wfZ = poolZ - poolR * 0.72;
            const waterBodies = [
                { type: 'disc', x: poolX, z: poolZ, rx: poolR * 1.18, rz: poolR * 1.12, y: wl },
                { type: 'river', poly: gorge, y: wl, widthScale: 0.92, maxDist: 305 },
                { type: 'waterfall', x: wfX, z: wfZ, yTop: 78, yBot: wl - 0.5, width: 16.5, rotY: 0.06 * rng.signed() }
            ];

            return {
                sample,
                waterBodies,
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Sculpted 3D overhanging stepped slot-canyon cliffs hugging the lagoon (leaving sightline wide open!)
                        const cliffSpecs = [
                            { x: poolX - poolR * 1.18, z: poolZ + 4,    rotY: Math.PI * 0.46,  len: 118, oh: 24, h: 92 },
                            { x: poolX + poolR * 1.18, z: poolZ - 6,    rotY: -Math.PI * 0.50, len: 120, oh: 22, h: 94 },
                            { x: poolX,                z: poolZ - poolR * 1.02, rotY: 0.0,     len: 126, oh: 10, h: 92 },
                            { x: poolX - 72,           z: poolZ + 128,  rotY: Math.PI * 0.44,  len: 108, oh: 18, h: 82 },
                            { x: poolX + 74,           z: poolZ + 124,  rotY: -Math.PI * 0.46, len: 108, oh: 18, h: 84 }
                        ];
                        cliffSpecs.forEach((c, i) =>
                        {
                            addOverhangCliff(mb, {
                                x: c.x, y: wl - 4, z: c.z, length: c.len, depth: 42, height: c.h,
                                rotY: c.rotY, overhangM: c.oh, curve: 0.22,
                                seed: seed + 500 + i * 67, segsX: 28, segsY: 22, bands: pal.rock
                            });
                        });

                        // Iconic natural 3D stone arch bridge spanning high across the slot canyon!
                        const bx0 = poolX - poolR * 1.12, bz0 = poolZ + 28;
                        const bx1 = poolX + poolR * 1.14, bz1 = poolZ + 12;
                        addNaturalArch(mb, {
                            x0: bx0, y0: 66, z0: bz0, x1: bx1, y1: 68, z1: bz1,
                            archHeight: 16, pierRadius: 15, crownRadiusX: 11, crownRadiusY: 6.2,
                            segsU: 44, segsV: 18, seed: seed + 901, bands: pal.rock, ribAmp: 0.12
                        });

                        // Hanging cliff vines draping off the bridge & overhangs
                        for (let i = 0; i < 38; i++)
                        {
                            const u = rng.range(0.18, 0.82);
                            const vx = lerp(bx0, bx1, u) + rng.signed() * 7;
                            const vz = lerp(bz0, bz1, u) + rng.signed() * 7;
                            const vy = 66 + Math.sin(u * Math.PI) * 16 - 4;
                            addHangingVine(mb, vx, vy, vz, rng.range(10, 26), seed + 1400 + i * 19);
                        }
                        // Additional vines on the left/right overhanging ledges
                        for (let i = 0; i < 26; i++)
                        {
                            const a = rng.range(-Math.PI * 0.85, Math.PI * 0.35);
                            const vx = poolX + Math.cos(a) * (poolR * 0.72 + rng.range(-5, 6));
                            const vz = poolZ + Math.sin(a) * (poolR * 0.72 + rng.range(-5, 6));
                            addHangingVine(mb, vx, rng.range(52, 74), vz, rng.range(12, 24), seed + 1800 + i * 23);
                        }

                        // Lush oasis date palms clustered right along the sunlit turquoise shoreline ledges!
                        for (let i = 0; i < 20; i++)
                        {
                            const side = i % 2 === 0 ? 1 : -1;
                            const px = poolX + side * rng.range(32, 52) + rng.signed() * 4;
                            const pz = poolZ + rng.range(10, 118);
                            const py = Math.max(wl + 0.1, getH(px, pz));
                            addDesertPalm(mb, px, py, pz, rng.range(12, 20), seed + 2400 + i * 31);
                            addBoulder(mb, {
                                x: px - side * 2.2, y: wl, z: pz,
                                rx: rng.range(3.2, 5.8), ry: rng.range(1.6, 3.0), rz: rng.range(2.8, 5.2),
                                rotY: rng.range(0, TAU), style: 'slab',
                                seed: seed + 2600 + i * 19, col: pal.wet
                            });
                        }
                        // Rim palms peeking over the top edge
                        for (let i = 0; i < 12; i++)
                        {
                            const a = rng.range(-Math.PI, 0);
                            const px = poolX + Math.cos(a) * (poolR + rng.range(18, 42));
                            const pz = poolZ + Math.sin(a) * (poolR + rng.range(18, 42));
                            const py = getH(px, pz);
                            if (py > 48) addScrubTuft(mb, px, py, pz, rng.range(3.0, 5.2), [0.24, 0.44, 0.20], seed + 2900 + i * 13);
                        }
                        // Smooth & angular wet sandstone shore boulders
                        for (let i = 0; i < 85; i++)
                        {
                            const a = rng.range(0, TAU);
                            const r = poolR * rng.range(0.55, 1.25);
                            const bx = poolX + Math.cos(a) * r + rng.signed() * 24;
                            const bz = poolZ + Math.sin(a) * r + rng.range(-20, 120);
                            const by = getH(bx, bz);
                            if (by > wl + 14) continue;
                            const sc = rng.range(1.6, 5.8);
                            addBoulder(mb, {
                                x: bx, y: by, z: bz,
                                rx: sc * 1.25, ry: sc * 0.72, rz: sc * 1.05,
                                rotY: rng.range(0, TAU), style: 'slab',
                                seed: seed + 3400 + i * 17, col: by < wl + 1.8 ? pal.wet : rng.pick(pal.rock)
                            });
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#c46c45'), 10);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 03. GRANITE BOULDER PASS (Sinai / Joshua Tree — Ref 3)
    // ------------------------------------------------------------------------
    {
        index: 3,
        id: 'granite-boulder-pass',
        name: 'Granite Boulder Pass',
        region: 'Sinai Monzogranite Range',
        subtitle: 'Golden-ochre weathered mountain saddle, split granite corestones & winding trail',
        swatch: '#c99352',
        tags: ['Pass', 'Boulders', 'Road', 'Scrub'],
        defaultSeed: 3115,
        quickSeeds: [3115, 4520, 6188, 9042],
        windDir: [0.76, -0.65],
        rippleStrength: 0.30,
        defaultWindSteps: 1,
        waterLevel: -999,
        palette: {
            rock: [P('#b87c42'), P('#cfa063'), P('#9a6232'), P('#dfb77c'), P('#825029'), P('#c18a4e')],
            sandStoss: P('#e6c99a'),
            sandSlip: P('#cfa771'),
            gravel: P('#be9361'),
            road: P('#d4b484'),
            wet: P('#7b593a'),
            oasis: P('#7b7d42'),
            horizon: P('#dfc39c'),
            waterShallow: P('#2ca69c'),
            waterDeep: P('#125c62')
        },
        lighting: {
            noon:   { az: 128, el: 58, sun: '#fff6e6', skyZ: '#4e84c2', skyM: '#a8cbe6', skyH: '#efe0cb', fog: '#e6d0b4', fogDens: 0.00024 },
            golden: { az: 248, el: 24, sun: '#ffd9a0', skyZ: '#3c6ba3', skyM: '#9db8cf', skyH: '#f5d7b0', fog: '#e4c196', fogDens: 0.00028 },
            sunset: { az: 268, el: 12, sun: '#ff9d62', skyZ: '#2c3a63', skyM: '#925e6c', skyH: '#f4ae7a', fog: '#dc986d', fogDens: 0.00033 },
            dusk:   { az: 280, el: 6,  sun: '#d27c8c', skyZ: '#1a2038', skyM: '#4c4160', skyH: '#c28080', fog: '#94676e', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [0, 58, 255],    target: [0, 26, -50] },
            ground:  { pos: [0, 22, 165],    target: [-4, 24, -40] },
            aerial:  { pos: [310, 295, 340], target: [0, 28, 0] },
            falloff: { pos: [600, 275, 560], target: [0, 18, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const road = makeWindingSpline(rng, [
                [26, 520, 6.8], [-18, 250, 5.8], [22, 40, 5.4], [-28, -190, 5.8], [16, -520, 6.8]
            ], 34, 22);
            const qR = {};
            const pal = this.palette;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 280, 515, 64);
                queryPolyline2D(road, x, z, qR);

                // Twin sweeping rounded granite ridges forming a high sunlit V-saddle pass
                const ridge = fbm2(x * 0.0048, z * 0.0048, seed, 4) * 0.65 + ridged2(x * 0.0062 + 1.5, z * 0.0062, seed + 17, 3) * 0.35;
                const passOpen = smoothstep(22, 165, qR.dist);
                const saddleRise = Math.exp(-Math.pow(z / 170, 2)) * 18;
                const southClear = 1 - smoothstep(30, 175, Math.hypot(x, z - 240));
                const rawH = (10 + saddleRise + ridge * 92 * (0.28 + 0.95 * passOpen)) * (1 - southClear * 0.62);
                const trailH = (8 + saddleRise * 0.9 + snoise2(x * 0.008, z * 0.008, seed + 9) * 3.0);
                let h = lerp(trailH, rawH, smoothstep(qR.w * 0.7, qR.w * 4.8, qR.dist)) * fo;

                const roadMask = 1 - smoothstep(qR.w * 0.62, qR.w * 1.45, qR.dist);
                h = lerp(h, trailH * fo, roadMask * 0.72);
                const rock = clamp(passOpen * smoothstep(20, 56, h) * fo, 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 2.2, 0, 3.0);
                out.sandMask = clamp((1 - rock) * 0.52 + (1 - fo) * 0.5, 0, 1);
                out.rock = rock;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - rock) * (1 - out.sandMask) * 1.2 + 0.25, 0, 1);
                out.wet = 0; out.oasis = 0;
            };

            return {
                sample,
                waterBodies: [],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Monumental rounded weathered granite domes / inselbergs on pass flanks
                        for (let i = 0; i < 12; i++)
                        {
                            const t = rng.range(0.16, 0.84);
                            const pt = road[Math.floor(t * (road.length - 1))];
                            const side = i % 2 === 0 ? 1 : -1;
                            const d = rng.range(68, 175);
                            const cx = pt.x + (-pt.tz) * d * side;
                            const cz = pt.z + pt.tx * d * side;
                            if (Math.hypot(cx, cz) > 360) continue;
                            addButtressDome(mb, {
                                x: cx, y: getH(cx, cz) - 8, z: cz,
                                rx: rng.range(24, 52), rz: rng.range(20, 44),
                                height: rng.range(34, 78), rotY: rng.range(0, TAU),
                                seed: seed + i * 83, segsA: 26, segsY: 16, bands: pal.rock
                            });
                        }
                        // Signature dense field of split rounded granite corestones & talus!
                        for (let i = 0; i < 290; i++)
                        {
                            const a = rng.range(0, TAU);
                            const r = Math.pow(rng.float(), 0.72) * 375;
                            const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 3.2) continue;
                            const nearPass = qR.dist < 48;
                            const sc = nearPass ? rng.range(1.8, 9.5) : rng.range(1.6, 8.2);
                            const col = rng.pick(pal.rock);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * rng.range(0.85, 1.45), ry: sc * rng.range(0.65, 1.25), rz: sc * rng.range(0.8, 1.35),
                                rotX: rng.signed() * 0.4, rotY: rng.range(0, TAU), rotZ: rng.signed() * 0.4,
                                style: rng.float() > 0.22 ? 'granite' : 'angular',
                                detail: sc > 5.5 ? 2 : 1, seed: seed + 1500 + i * 19, col
                            });
                            // Occasional split companion twin right next to large boulder (Ref 3!)
                            if (sc > 6.2 && rng.float() > 0.45)
                            {
                                const ox = bx + rng.signed() * sc * 0.85, oz = bz + rng.signed() * sc * 0.85;
                                addBoulder(mb, {
                                    x: ox, y: getH(ox, oz), z: oz,
                                    rx: sc * 0.78, ry: sc * 0.72, rz: sc * 0.55,
                                    rotX: 0.25, rotY: rng.range(0, TAU), rotZ: rng.signed() * 0.5,
                                    style: 'granite', seed: seed + 4500 + i, col: col.map(v => v * 0.94)
                                });
                            }
                        }
                        // Dry golden-olive grass tufts tucked among the granite scree
                        for (let i = 0; i < 160; i++)
                        {
                            const sx = rng.range(-310, 310), sz = rng.range(-310, 310);
                            if (Math.hypot(sx, sz) > 320) continue;
                            queryPolyline2D(road, sx, sz, qR);
                            if (qR.dist < qR.w + 2.0) continue;
                            addScrubTuft(mb, sx, getH(sx, sz), sz, rng.range(1.0, 2.2), rng.float() > 0.4 ? [0.62, 0.54, 0.29] : [0.46, 0.47, 0.27], seed + 6200 + i * 13);
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#a8723e'), 10);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 04. TWIN SANDSTONE ARCHES (Arches NP Double Arch — Ref 4)
    // ------------------------------------------------------------------------
    {
        index: 4,
        id: 'twin-sandstone-arches',
        name: 'Twin Sandstone Arches',
        region: 'Entrada Sandstone Fins',
        subtitle: 'Monumental intertwined dual natural arches above slabbed redrock & overlook road',
        swatch: '#d95c30',
        tags: ['Arch', 'Canyon', 'Wash', 'Road'],
        defaultSeed: 4207,
        quickSeeds: [4207, 5611, 7124, 9483],
        windDir: [0.91, 0.41],
        rippleStrength: 0.35,
        defaultWindSteps: 1,
        waterLevel: -999,
        palette: {
            rock: [P('#cf5129'), P('#e36d3c'), P('#b23e1f'), P('#ec8452'), P('#923119'), P('#d85d31')],
            sandStoss: P('#e6a273'),
            sandSlip: P('#c77b4c'),
            gravel: P('#b65a38'),
            road: P('#cf8d63'),
            wet: P('#783a24'),
            oasis: P('#506636'),
            horizon: P('#e09e74'),
            waterShallow: P('#2ca69c'),
            waterDeep: P('#125c62')
        },
        lighting: {
            noon:   { az: 145, el: 58, sun: '#fff5e4', skyZ: '#4881c4', skyM: '#a3c8e6', skyH: '#f0dac6', fog: '#e6c1a6', fogDens: 0.00024 },
            golden: { az: 224, el: 24, sun: '#ffd399', skyZ: '#3566a3', skyM: '#93b3cf', skyH: '#f4cda4', fog: '#e2ad84', fogDens: 0.00028 },
            sunset: { az: 258, el: 12, sun: '#ff9052', skyZ: '#293763', skyM: '#94596b', skyH: '#f59f6b', fog: '#db885d', fogDens: 0.00033 },
            dusk:   { az: 278, el: 6,  sun: '#d1758a', skyZ: '#171e36', skyM: '#4a3d60', skyH: '#c0767a', fog: '#905e68', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [14, 34, 148],   target: [0, 44, -32] },
            ground:  { pos: [4, 12, 108],    target: [0, 46, -24] },
            aerial:  { pos: [275, 240, 310], target: [0, 36, 0] },
            falloff: { pos: [590, 270, 550], target: [0, 18, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const rot = rng.range(-0.35, 0.35);
            const road = makeWindingSpline(rng, [
                [-180, 510, 6.2], [-105, 230, 5.8], [45, 165, 5.8], [210, 80, 5.8], [320, -240, 6.2], [210, -510, 6.4]
            ], 24, 22);
            const qR = {};
            const pal = this.palette;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 285, 515, 58);
                queryPolyline2D(road, x, z, qR);
                // Smooth stepped slickrock amphitheater bowl cradling the colossal double arch
                const r = Math.hypot(x, z);
                const bowl = smoothstep(55, 245, r) * 32;
                const slick = fbm2(x * 0.0068, z * 0.0068, seed, 3) * 24 + ridged2(x * 0.0055, z * 0.0055, seed + 13, 3) * 18 * smoothstep(130, 290, r);
                let h = 4.0 + bowl + slick;
                // Stepped horizontal slickrock slab shelves
                h = lerp(h, Math.floor(h / 7.5) * 7.5 + smoothstep(0.68, 1.0, (h % 7.5) / 7.5) * 7.5, 0.42);
                // Keep foreground courtyard open for clear sightline under both arches
                const plaza = 1 - smoothstep(42, 130, Math.hypot(x, z - 65));
                h = lerp(h, 5.0 + snoise2(x * 0.02, z * 0.02, seed + 5) * 0.9, plaza * 0.85);
                h *= fo;

                const roadMask = 1 - smoothstep(qR.w * 0.58, qR.w * 1.35, qR.dist);
                h = lerp(h, Math.min(h, 11.0 * fo), roadMask * 0.45);
                const rock = clamp(smoothstep(7, 24, h) * fo, 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 2.4, 0, 3.2);
                out.sandMask = clamp((1 - rock) * 0.72 + (1 - fo) * 0.4, 0, 1);
                out.rock = rock;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - rock) * (1 - out.sandMask) * 0.85, 0, 1);
                out.wet = 0; out.oasis = 0;
            };

            return {
                sample,
                waterBodies: [],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        const cR = Math.cos(rot), sR = Math.sin(rot);
                        const pt = (lx, lz) => [lx * cR - lz * sR, lx * sR + lz * cR];
                        // Shared colossal central-left pier (Ref 4 intertwined Double Arch!)
                        const [a0x, a0z] = pt(-76, -12);
                        const [a1x, a1z] = pt(74, -28);
                        const [b1x, b1z] = pt(46, -108);
                        const [c0x, c0z] = pt(-122, -78);

                        // Primary towering foreground arch (span ~150 m, rise ~82 m!)
                        addNaturalArch(mb, {
                            x0: a0x, y0: getH(a0x, a0z), z0: a0z,
                            x1: a1x, y1: getH(a1x, a1z), z1: a1z,
                            archHeight: 82 + rng.range(-4, 8), pierRadius: 24,
                            crownRadiusX: 14.5, crownRadiusY: 9.8, bowZ: 12, skew: 10,
                            segsU: 58, segsV: 24, seed: seed + 101, bands: pal.rock, ribAmp: 0.16
                        });
                        // Intertwined secondary rear arch sharing the left pier and sweeping diagonally back!
                        addNaturalArch(mb, {
                            x0: a0x + 8, y0: getH(a0x + 8, a0z - 6), z0: a0z - 6,
                            x1: b1x, y1: getH(b1x, b1z), z1: b1z,
                            archHeight: 68 + rng.range(-4, 6), pierRadius: 22,
                            crownRadiusX: 12.5, crownRadiusY: 8.8, bowZ: -18, skew: -12,
                            segsU: 54, segsV: 22, seed: seed + 211, bands: pal.rock, ribAmp: 0.15
                        });
                        // Massive anchoring striated rock fins & companion smaller arch
                        addNaturalArch(mb, {
                            x0: c0x, y0: getH(c0x, c0z), z0: c0z,
                            x1: a0x - 6, y1: getH(a0x - 6, a0z), z1: a0z,
                            archHeight: 48, pierRadius: 18, crownRadiusX: 10, crownRadiusY: 7.5,
                            segsU: 40, segsV: 18, seed: seed + 307, bands: pal.rock, ribAmp: 0.14
                        });
                        // Sculpted anchor buttresses & sandstone fins in surrounding ring
                        const fins = [
                            [-96, -16, 32, 46, 76], [88, -32, 30, 40, 72], [58, -124, 34, 38, 66],
                            [-168, 42, 26, 54, 64], [195, -96, 30, 58, 70], [-42, -215, 44, 28, 68],
                            [165, 170, 26, 42, 48], [-210, -145, 36, 48, 62]
                        ];
                        fins.forEach(([fx, fz, rx, rz, fh], i) =>
                        {
                            const [wx, wz] = pt(fx + rng.signed() * 14, fz + rng.signed() * 14);
                            addStratifiedMesa(mb, {
                                x: wx, y: getH(wx, wz) - 6, z: wz, rx, rz, height: fh,
                                rotY: rot + rng.signed() * 0.4, seed: seed + 450 + i * 59,
                                segsA: 30, segsY: 18, talusFrac: 0.28, topTaper: 0.58,
                                columnFlutes: 9, fluteDepth: 0.14, flatTop: false,
                                bands: pal.rock, talusCol: pal.gravel
                            });
                        });
                        // Fallen redrock wedge slabs on the amphitheater floor
                        for (let i = 0; i < 120; i++)
                        {
                            const bx = rng.range(-310, 310), bz = rng.range(-310, 310);
                            if (Math.hypot(bx, bz) > 330) continue;
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 4.5) continue;
                            const sc = rng.range(1.4, 7.2);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * 1.4, ry: sc * 0.6, rz: sc * 1.1,
                                rotX: rng.signed() * 0.4, rotY: rng.range(0, TAU), rotZ: rng.signed() * 0.3,
                                style: 'slab', seed: seed + 2200 + i * 17, col: rng.pick(pal.rock)
                            });
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#bf5631'), 10);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 05. TASSILI RED ERG & CASTLES (Sahara Erg + Mesas — Ref 5)
    // ------------------------------------------------------------------------
    {
        index: 5,
        id: 'tassili-red-erg',
        name: 'Tassili Red Erg',
        region: 'Saharan Sandstone Plateau',
        subtitle: 'Vermilion wind-sculpted dune sea flooding around jointed dark-plum mesas & spires',
        swatch: '#e05828',
        tags: ['Dunes', 'Mesas', 'Canyon', 'Road'],
        defaultSeed: 5309,
        quickSeeds: [5309, 6421, 8017, 1933],
        windDir: [0.89, 0.45],
        rippleStrength: 0.92,
        defaultWindSteps: 6,
        waterLevel: -999,
        palette: {
            rock: [P('#5c2529'), P('#7a322d'), P('#461d22'), P('#964234'), P('#692b2b'), P('#3b181d')],
            sandStoss: P('#f27238'),
            sandSlip: P('#c4461d'),
            gravel: P('#8c3c28'),
            road: P('#d96838'),
            wet: P('#6b2818'),
            oasis: P('#506131'),
            horizon: P('#e87c46'),
            waterShallow: P('#2ca69c'),
            waterDeep: P('#125c62')
        },
        lighting: {
            noon:   { az: 132, el: 54, sun: '#fff3e0', skyZ: '#4e7eb8', skyM: '#b0c5de', skyH: '#f5d2be', fog: '#ebb79e', fogDens: 0.00024 },
            golden: { az: 246, el: 19, sun: '#ffc285', skyZ: '#4c5f94', skyM: '#b88ca0', skyH: '#f7b994', fog: '#eb9c7a', fogDens: 0.00029 },
            sunset: { az: 268, el: 10, sun: '#ff8247', skyZ: '#31325c', skyM: '#a85d78', skyH: '#fa9d72', fog: '#e38564', fogDens: 0.00034 },
            dusk:   { az: 282, el: 5,  sun: '#d6748f', skyZ: '#1c1d38', skyM: '#5c3c5e', skyH: '#cc7882', fog: '#9c5c6b', fogDens: 0.00037 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [210, 88, 305],  target: [-20, 26, -30] },
            ground:  { pos: [95, 22, 220],   target: [-10, 24, -40] },
            aerial:  { pos: [310, 275, 340], target: [0, 20, 0] },
            falloff: { pos: [600, 270, 560], target: [0, 14, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const road = makeWindingSpline(rng, [
                [-140, 515, 5.4], [-40, 230, 5.2], [55, 10, 5.2], [-25, -240, 5.2], [80, -515, 5.6]
            ], 36, 20);
            const qR = {};
            const pal = this.palette;
            const wx0 = this.windDir[0], wz0 = this.windDir[1];
            const px0 = -wz0, pz0 = wx0;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 300, 520, 62);
                queryPolyline2D(road, x, z, qR);
                const along = x * wx0 + z * wz0;
                const across = x * px0 + z * pz0;
                const warp = (fbm2(across * 0.0042, along * 0.0028, seed, 3) - 0.5) * 145;
                const d1 = duneWave((along + warp) / 148, 0.72);
                const d2 = duneWave((along * 0.8 + across * 0.6 + warp * 0.5) / 86 + 0.37, 0.70);
                const swell = fbm2(x * 0.0032, z * 0.0032, seed + 23, 3);
                const sandH = (4.0 + d1 * 24 + d2 * 9.5 + swell * 12) * fo;
                const roadMask = 1 - smoothstep(qR.w * 0.55, qR.w * 1.4, qR.dist);
                const h = lerp(sandH, sandH * 0.84 + 2.0 * fo, roadMask * 0.55);

                out.h = h;
                out.sand = sandH;
                out.sandMask = 0.96;
                out.rock = 0;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - d1) * 0.32 * fo, 0, 0.45);
                out.wet = 0; out.oasis = 0;
            };

            return {
                sample,
                waterBodies: [],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Dramatic ruined dark-plum jointed sandstone castle mesas rising straight out of the vermilion erg!
                        const clusters = [
                            [-135, -35, 34, 24, 62], [-92, -62, 18, 16, 48], [-168, -72, 22, 18, 44],
                            [142, -98, 42, 28, 72], [186, -68, 22, 20, 50], [112, -138, 18, 14, 38],
                            [-18, -195, 52, 30, 82], [38, -220, 26, 20, 58], [-74, -228, 28, 22, 54],
                            [158, 128, 30, 22, 46], [-185, 138, 32, 26, 52], [-42, 48, 20, 14, 34],
                            [105, 14, 16, 13, 36], [-248, -142, 38, 28, 66], [255, 8, 36, 26, 62]
                        ];
                        clusters.forEach(([mx, mz, rx, rz, mh], i) =>
                        {
                            const cx = mx + rng.signed() * 24;
                            const cz = mz + rng.signed() * 24;
                            queryPolyline2D(road, cx, cz, qR);
                            if (qR.dist < rx + 10) return;
                            addStratifiedMesa(mb, {
                                x: cx, y: getH(cx, cz) - 6, z: cz,
                                rx: rx * rng.range(0.85, 1.18), rz: rz * rng.range(0.85, 1.18),
                                height: mh * rng.range(0.85, 1.18), rotY: rng.range(0, TAU),
                                seed: seed + 300 + i * 79, segsA: 34, segsY: 20,
                                talusFrac: 0.22, talusFlare: 1.48, topTaper: rng.range(0.68, 0.88),
                                columnFlutes: rng.int(9, 15), fluteDepth: 0.20,
                                ledgeStrength: 0.14, ledgeFreq: 11, undercut: 0.12,
                                flatTop: true, bands: pal.rock, talusCol: P('#9e3e27')
                            });
                        });
                        // Scattered weathered dark sandstone pinnacles & boulders half-buried in drifting sand
                        for (let i = 0; i < 110; i++)
                        {
                            const bx = rng.range(-340, 340), bz = rng.range(-340, 340);
                            if (Math.hypot(bx, bz) > 350) continue;
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 5) continue;
                            const sc = rng.range(1.8, 7.6);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz) - sc * 0.25, z: bz,
                                rx: sc * 1.2, ry: sc * 0.75, rz: sc,
                                rotY: rng.range(0, TAU), style: 'slab',
                                seed: seed + 1900 + i * 21, col: rng.pick(pal.rock)
                            });
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#692b2b'), 12);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 06. MONUMENT SPIRE BASIN (Monument Valley — Ref 6)
    // ------------------------------------------------------------------------
    {
        index: 6,
        id: 'monument-spire-basin',
        name: 'Monument Spire Basin',
        region: 'Colorado Plateau Monoliths',
        subtitle: 'Towering vertically-jointed crimson buttes, fallen mega-slabs, highway & river wash',
        swatch: '#a8362a',
        tags: ['Buttes', 'Spires', 'Road', 'River'],
        defaultSeed: 6418,
        quickSeeds: [6418, 7290, 1844, 3972],
        windDir: [0.94, 0.34],
        rippleStrength: 0.40,
        defaultWindSteps: 2,
        waterLevel: 1.2,
        palette: {
            rock: [P('#9e3328'), P('#b84434'), P('#7f2720'), P('#c95640'), P('#6b1f1a'), P('#aa3b2e')],
            sandStoss: P('#d46d4c'),
            sandSlip: P('#b04f35'),
            gravel: P('#9c4430'),
            road: P('#5e5450'),
            wet: P('#6b2d22'),
            oasis: P('#4d6034'),
            horizon: P('#cf8d74'),
            waterShallow: P('#3c969c'),
            waterDeep: P('#1b5260')
        },
        lighting: {
            noon:   { az: 140, el: 56, sun: '#fff4e3', skyZ: '#487ec2', skyM: '#a0c4e2', skyH: '#efd5c0', fog: '#e3bca2', fogDens: 0.00022 },
            golden: { az: 244, el: 20, sun: '#ffca8c', skyZ: '#345e99', skyM: '#93aec9', skyH: '#f2c199', fog: '#df9f7c', fogDens: 0.00027 },
            sunset: { az: 266, el: 10, sun: '#ff8a4e', skyZ: '#29345e', skyM: '#915469', skyH: '#f29868', fog: '#d6805c', fogDens: 0.00032 },
            dusk:   { az: 280, el: 5,  sun: '#ce7084', skyZ: '#171c33', skyM: '#473a5c', skyH: '#bd7078', fog: '#8c5864', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [10, 28, 325],   target: [0, 48, -40] },
            ground:  { pos: [18, 9, 225],    target: [-8, 52, -30] },
            aerial:  { pos: [330, 260, 360], target: [0, 42, -10] },
            falloff: { pos: [610, 275, 560], target: [0, 24, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const road = makeWindingSpline(rng, [
                [0, 525, 6.8], [24, 240, 6.6], [-10, 10, 6.6], [16, -240, 6.6], [-12, -525, 6.8]
            ], 24, 22);
            const river = makeWindingSpline(rng, [
                [-490, 175, 22], [-195, 130, 18], [140, 68, 20], [490, -25, 24]
            ], 34, 20);
            const qR = {}, qRv = {};
            const pal = this.palette;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 305, 520, 60);
                queryPolyline2D(road, x, z, qR);
                queryPolyline2D(river, x, z, qRv);
                const plain = 4.2 + fbm2(x * 0.0055, z * 0.0055, seed, 3) * 7.5 + snoise2(x * 0.02, z * 0.02, seed + 11) * 0.9;
                const rivCarve = (1 - smoothstep(qRv.w * 0.55, qRv.w * 1.45, qRv.dist)) * smoothstep(0.1, 0.45, fo);
                let h = lerp(plain, this.waterLevel - 2.6, rivCarve) * fo;
                // Slightly raised straight-ish iconic desert highway embankment crossing the basin (bridges slightly over low wash)
                const roadMask = 1 - smoothstep(qR.w * 0.60, qR.w * 1.45, qR.dist);
                h = lerp(h, Math.max(this.waterLevel + 1.4, plain * fo), roadMask * 0.85);
                const wet = (1 - smoothstep(this.waterLevel, this.waterLevel + 2.2, h)) * rivCarve * (1 - roadMask);

                out.h = h;
                out.sand = clamp(3.2 * (1 - wet), 0, 4.0);
                out.sandMask = clamp(0.84 * (1 - wet), 0, 1);
                out.rock = 0;
                out.road = roadMask * fo;
                out.gravel = clamp(0.28 + (1 - out.sandMask) * 0.4, 0, 1);
                out.wet = wet;
                out.oasis = smoothstep(this.waterLevel, this.waterLevel + 2.4, h) * (1 - smoothstep(this.waterLevel + 2.4, this.waterLevel + 5.5, h)) * rivCarve;
            };

            return {
                sample,
                waterBodies: [{ type: 'river', poly: river, y: this.waterLevel, widthScale: 0.78, maxDist: 440 }],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Iconic towering vertical-jointed monolith pillars & mitten buttes (Ref 6!)
                        const monuments = [
                            // Center-left hero pillar cluster
                            [-88, -62, 26, 22, 134, 14, true],
                            [-118, -42, 12, 11, 88, 10, true], // "thumb" spire!
                            [-56, -78, 16, 14, 102, 11, true],
                            // Center-right cathedral butte cluster
                            [96, -86, 36, 28, 128, 16, true],
                            [134, -68, 14, 12, 92, 9, true],
                            // Distant majestic sentinel mesa
                            [-12, -238, 62, 34, 142, 18, true],
                            [-225, -148, 48, 32, 118, 14, true],
                            [228, -162, 44, 30, 114, 14, true],
                            [195, 165, 34, 24, 96, 12, true],
                            [-215, 185, 38, 28, 104, 13, true]
                        ];
                        monuments.forEach(([mx, mz, rx, rz, mh, flutes, flat], i) =>
                        {
                            const cx = mx + rng.signed() * 18;
                            const cz = mz + rng.signed() * 18;
                            queryPolyline2D(road, cx, cz, qR);
                            if (qR.dist < rx + 14) return;
                            const by = getH(cx, cz);
                            addStratifiedMesa(mb, {
                                x: cx, y: by - 4, z: cz,
                                rx, rz, height: mh * rng.range(0.88, 1.14),
                                rotY: rng.range(0, TAU), seed: seed + 400 + i * 97,
                                segsA: 42, segsY: 26, talusFrac: 0.30, talusFlare: 1.85,
                                topTaper: 0.74, columnFlutes: flutes, fluteDepth: 0.22,
                                ledgeStrength: 0.09, ledgeFreq: 10, undercut: 0.06,
                                flatTop: flat, bands: pal.rock, talusCol: P('#9c3b2d')
                            });
                        });
                        // Signature fallen inclined mega-slab leaning at base of hero pillar (Ref 6!)
                        const fx = -74, fz = -24;
                        addBoulder(mb, {
                            x: fx, y: getH(fx, fz) + 12, z: fz,
                            rx: 18, ry: 28, rz: 10, rotX: 0.42, rotY: 0.35, rotZ: -0.58,
                            style: 'slab', detail: 2, seed: seed + 991, col: pal.rock[0]
                        });
                        // Talus blocks & sparse basin desert scrub
                        for (let i = 0; i < 120; i++)
                        {
                            const bx = rng.range(-340, 340), bz = rng.range(-340, 340);
                            if (Math.hypot(bx, bz) > 350) continue;
                            queryPolyline2D(road, bx, bz, qR);
                            queryPolyline2D(river, bx, bz, qRv);
                            if (qR.dist < qR.w + 5 || qRv.dist < qRv.w + 2) continue;
                            const sc = rng.range(1.4, 5.4);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * 1.2, ry: sc * 0.75, rz: sc,
                                rotY: rng.range(0, TAU), style: 'angular',
                                seed: seed + 2500 + i * 17, col: rng.pick(pal.rock)
                            });
                        }
                        for (let i = 0; i < 110; i++)
                        {
                            const sx = rng.range(-310, 310), sz = rng.range(-310, 310);
                            queryPolyline2D(road, sx, sz, qR);
                            if (qR.dist < qR.w + 3) continue;
                            const hy = getH(sx, sz);
                            if (hy > this.waterLevel + 0.5) addScrubTuft(mb, sx, hy, sz, rng.range(1.1, 2.3), [0.36, 0.40, 0.24], seed + 4100 + i);
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#8c827c'), 14, 2.2);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 07. NAVAJO BUTTRESS DOME (Zion / Navajo Sandstone — Ref 7)
    // ------------------------------------------------------------------------
    {
        index: 7,
        id: 'navajo-buttress-dome',
        name: 'Navajo Buttress Dome',
        region: 'Zion Monolith Valley',
        subtitle: 'Sheer salmon-terracotta rounded buttress dome, dihedral seams, river lake & road',
        swatch: '#e0896b',
        tags: ['Monolith', 'Lake', 'River', 'Road', 'Canyon'],
        defaultSeed: 7523,
        quickSeeds: [7523, 8641, 2195, 4708],
        windDir: [0.68, 0.73],
        rippleStrength: 0.25,
        defaultWindSteps: 0,
        waterLevel: 5.5,
        palette: {
            rock: [P('#d97d60'), P('#e8997c'), P('#bf654c'), P('#f0b094'), P('#a3503b'), P('#e08a6d')],
            sandStoss: P('#ecc5a6'),
            sandSlip: P('#d4a07d'),
            gravel: P('#be7b62'),
            road: P('#9c8a7e'),
            wet: P('#7a4b3d'),
            oasis: P('#486e3b'),
            horizon: P('#e5b49b'),
            waterShallow: P('#35b2a8'),
            waterDeep: P('#145e68')
        },
        lighting: {
            noon:   { az: 136, el: 56, sun: '#fff6e8', skyZ: '#4882c7', skyM: '#a2c9e8', skyH: '#f2dfd0', fog: '#e8c9b5', fogDens: 0.00023 },
            golden: { az: 232, el: 24, sun: '#ffd8a8', skyZ: '#3567a6', skyM: '#95b6d4', skyH: '#f5d2b0', fog: '#e6b898', fogDens: 0.00027 },
            sunset: { az: 262, el: 12, sun: '#ff9a63', skyZ: '#2a3864', skyM: '#945d72', skyH: '#f5a67a', fog: '#db906c', fogDens: 0.00032 },
            dusk:   { az: 278, el: 6,  sun: '#d17990', skyZ: '#171e38', skyM: '#4b3f63', skyH: '#c27a82', fog: '#92616e', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [22, 42, 208],   target: [0, 66, -88] },
            ground:  { pos: [18, 16, 152],   target: [0, 62, -88] },
            aerial:  { pos: [305, 275, 345], target: [0, 44, -20] },
            falloff: { pos: [600, 280, 560], target: [0, 22, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const lakeX = 12 + rng.signed() * 20, lakeZ = 82 + rng.signed() * 14;
            const lakeRx = 86, lakeRz = 58;
            const river = makeWindingSpline(rng, [
                [lakeX - 28, lakeZ + 20, 24], [-68, 225, 20], [18, 365, 22], [-45, 515, 26]
            ], 22, 16);
            const road = makeWindingSpline(rng, [
                [145, 515, 6.4], [158, 210, 6.2], [126, 70, 6.2], [168, -110, 6.2], [120, -340, 6.4], [15, -515, 6.6]
            ], 22, 22);
            const qRv = {}, qR = {};
            const pal = this.palette;
            const wl = this.waterLevel;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 290, 515, 58);
                queryPolyline2D(river, x, z, qRv);
                queryPolyline2D(road, x, z, qR);
                const dLake = Math.hypot((x - lakeX) / lakeRx, (z - lakeZ) / lakeRz);
                const lakeOpen = (1 - smoothstep(0.68, 1.32, dLake)) * smoothstep(0.15, 0.5, fo);
                const rivOpen = (1 - smoothstep(qRv.w * 0.55, qRv.w * 1.45, qRv.dist)) * smoothstep(0.15, 0.5, fo);
                const wOpen = Math.max(lakeOpen, rivOpen);

                const southOpen = 1 - smoothstep(45, 190, Math.hypot(x - 10, z - 195));
                const hills = (10 + fbm2(x * 0.0052, z * 0.0052, seed, 4) * 32 + ridged2(x * 0.0058, z * 0.0058, seed + 29, 3) * 26 * smoothstep(140, 310, Math.hypot(x, z))) * (1 - southOpen * 0.65);
                const bed = lerp(wl - 6.5, wl - 1.2, smoothstep(0, 1.0, dLake));
                let h = lerp(hills, bed, smoothstep(0.15, 0.85, wOpen)) * fo;
                const roadMask = (1 - smoothstep(qR.w * 0.58, qR.w * 1.4, qR.dist)) * (1 - wOpen * 0.8);
                h = lerp(h, Math.max(wl + 3.2, h * 0.72 + 4.5), roadMask);

                const wet = (1 - smoothstep(wl, wl + 2.4, h)) * smoothstep(0.15, 0.5, wOpen);
                const oasis = smoothstep(wl - 0.2, wl + 1.5, h) * (1 - smoothstep(wl + 1.5, wl + 6.5, h)) * smoothstep(0.15, 0.65, wOpen);
                const rock = clamp(smoothstep(18, 42, h) * fo * (1 - wOpen), 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 2.0, 0, 3.0);
                out.sandMask = clamp((1 - rock) * 0.68 * (1 - wet), 0, 1);
                out.rock = rock;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - rock) * 0.35, 0, 1);
                out.wet = wet;
                out.oasis = oasis;
            };

            return {
                sample,
                waterBodies: [
                    { type: 'disc', x: lakeX, z: lakeZ, rx: lakeRx * 1.12, rz: lakeRz * 1.12, y: wl },
                    { type: 'river', poly: river, y: wl, widthScale: 0.88, maxDist: 330 }
                ],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Hero sheer monolithic Navajo sandstone buttress dome (Ref 7!)
                        addButtressDome(mb, {
                            x: -4, y: getH(-4, -96) - 10, z: -96,
                            rx: 92, rz: 74, height: 156 + rng.range(-8, 12),
                            rotY: rng.range(0, TAU), seed: seed + 101,
                            segsA: 56, segsY: 32, bands: pal.rock
                        });
                        // Flanking shoulder domes forming a classic Zion temple massif
                        const shoulders = [
                            [-122, -138, 68, 56, 122], [116, -152, 72, 58, 118],
                            [-196, 18, 58, 48, 94], [242, 42, 62, 52, 98],
                            [-82, -245, 76, 62, 128], [88, -252, 70, 56, 120]
                        ];
                        shoulders.forEach(([sx, sz, rx, rz, sh], i) =>
                        {
                            addButtressDome(mb, {
                                x: sx + rng.signed() * 14, y: getH(sx, sz) - 10, z: sz + rng.signed() * 14,
                                rx, rz, height: sh, rotY: rng.range(0, TAU),
                                seed: seed + 300 + i * 73, segsA: 36, segsY: 22, bands: pal.rock
                            });
                        });
                        // Lakeside trees & blocky sandstone boulders at dome base
                        for (let i = 0; i < 18; i++)
                        {
                            const a = rng.range(0, TAU);
                            const px = lakeX + Math.cos(a) * lakeRx * rng.range(0.95, 1.28);
                            const pz = lakeZ + Math.sin(a) * lakeRz * rng.range(0.95, 1.28);
                            queryPolyline2D(road, px, pz, qR);
                            if (qR.dist < qR.w + 4) continue;
                            const py = getH(px, pz);
                            if (py > wl + 0.4 && py < wl + 12) addDesertPine(mb, px, py, pz, rng.range(8, 14), seed + 1200 + i * 29);
                        }
                        for (let i = 0; i < 130; i++)
                        {
                            const bx = rng.range(-310, 310), bz = rng.range(-260, 290);
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 4) continue;
                            const by = getH(bx, bz);
                            if (by < wl - 0.5) continue;
                            const sc = rng.range(1.8, 7.2);
                            addBoulder(mb, {
                                x: bx, y: by, z: bz,
                                rx: sc * 1.25, ry: sc * 0.8, rz: sc * 1.05,
                                rotY: rng.range(0, TAU), style: 'angular',
                                seed: seed + 2400 + i * 19, col: rng.pick(pal.rock)
                            });
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#b86e56'), 11);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 08. TILTED FLATIRON RIDGE (Colorado Red Rocks — Ref 8)
    // ------------------------------------------------------------------------
    {
        index: 8,
        id: 'tilted-flatiron-ridge',
        name: 'Tilted Flatiron Ridge',
        region: 'Fountain Formation Hogback',
        subtitle: 'Steeply tilted rust-red stratified slabs, overhanging noses, boulders & canyon road',
        swatch: '#b84228',
        tags: ['Flatiron', 'Canyon', 'Road', 'Pines'],
        defaultSeed: 8614,
        quickSeeds: [8614, 9102, 3055, 5489],
        windDir: [0.82, -0.57],
        rippleStrength: 0.25,
        defaultWindSteps: 0,
        waterLevel: -999,
        palette: {
            rock: [P('#a83c26'), P('#c75234'), P('#8a2d1d'), P('#d6784f'), P('#702317'), P('#b8492e')],
            sandStoss: P('#dfb894'),
            sandSlip: P('#c2916a'),
            gravel: P('#a35f42'),
            road: P('#5c5552'),
            wet: P('#6b3b29'),
            oasis: P('#3d5a2e'),
            horizon: P('#d6a88b'),
            waterShallow: P('#2ca69c'),
            waterDeep: P('#125c62')
        },
        lighting: {
            noon:   { az: 130, el: 56, sun: '#fff5e4', skyZ: '#4680c4', skyM: '#9ec5e6', skyH: '#eed8c4', fog: '#e3c3ab', fogDens: 0.00024 },
            golden: { az: 238, el: 23, sun: '#ffd399', skyZ: '#3464a1', skyM: '#93b3cf', skyH: '#f3cda4', fog: '#e0b088', fogDens: 0.00028 },
            sunset: { az: 264, el: 11, sun: '#ff9054', skyZ: '#283661', skyM: '#90586b', skyH: '#f3a06d', fog: '#d98960', fogDens: 0.00033 },
            dusk:   { az: 280, el: 6,  sun: '#cf7489', skyZ: '#171d35', skyM: '#493c5e', skyH: '#be757a', fog: '#8f5e68', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [-168, 62, 215], target: [34, 48, -25] },
            ground:  { pos: [-102, 26, 145], target: [28, 46, -18] },
            aerial:  { pos: [310, 270, 345], target: [0, 34, 0] },
            falloff: { pos: [600, 275, 560], target: [0, 18, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const road = makeWindingSpline(rng, [
                [-165, 515, 6.4], [-92, 220, 6.0], [-48, 20, 6.0], [-108, -210, 6.0], [-160, -515, 6.4]
            ], 24, 22);
            const qR = {};
            const pal = this.palette;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 285, 515, 60);
                queryPolyline2D(road, x, z, qR);
                // Asymmetric tilted hogback ridge running along Z
                const ridgeX = x - Math.sin(z * 0.0065 + seed * 0.1) * 32;
                const hog = Math.exp(-Math.pow((ridgeX - 42) / 145, 2)) * 46;
                const n = fbm2(x * 0.006, z * 0.006, seed, 4) * 26 + ridged2(x * 0.007, z * 0.007, seed + 31, 3) * 18;
                let h = (6 + hog + n) * fo;
                const roadMask = 1 - smoothstep(qR.w * 0.58, qR.w * 1.45, qR.dist);
                h = lerp(h, (10 + snoise2(x * 0.01, z * 0.01, seed) * 2.0) * fo, roadMask * 0.72);
                const rock = clamp(smoothstep(18, 44, h) * fo, 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 1.6, 0, 2.5);
                out.sandMask = clamp((1 - rock) * 0.45 + (1 - fo) * 0.5, 0, 1);
                out.rock = rock;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - rock) * 0.65, 0, 1);
                out.wet = 0; out.oasis = 0;
            };

            return {
                sample,
                waterBodies: [],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Echelon row of dramatic ~42° tilted stratified Red Rocks flatiron slabs (Ref 8!)
                        const slabs = [
                            [28, -40, 74, 34, 128, 0.72, -1.42],
                            [56, 38, 62, 28, 108, 0.68, -1.38],
                            [18, -138, 68, 30, 122, 0.74, -1.48],
                            [72, 132, 56, 26, 94, 0.66, -1.32],
                            [118, -82, 58, 28, 104, 0.70, -1.40],
                            [136, 12, 52, 24, 92, 0.68, -1.36],
                            [24, -238, 64, 30, 110, 0.72, -1.45],
                            [-196, -85, 58, 26, 96, 0.66, -1.52],
                            [-248, -12, 52, 24, 86, 0.64, -1.48]
                        ];
                        slabs.forEach(([sx, sz, w, t, l, tilt, rotY], i) =>
                        {
                            const cx = sx + rng.signed() * 14;
                            const cz = sz + rng.signed() * 14;
                            queryPolyline2D(road, cx, cz, qR);
                            if (qR.dist < 26) return;
                            addFlatironSlab(mb, {
                                x: cx, y: getH(cx, cz) - 8, z: cz,
                                width: w * rng.range(0.88, 1.15), thickness: t,
                                length: l * rng.range(0.88, 1.15),
                                tiltRad: tilt + rng.signed() * 0.06,
                                rotY: rotY + rng.signed() * 0.14,
                                seed: seed + 500 + i * 89, segsA: 36, segsY: 24, bands: pal.rock
                            });
                        });
                        // Massive rounded exfoliated boulder perched on foreground shelf (Ref 8!)
                        const ex = -12, ez = 48;
                        addBoulder(mb, {
                            x: ex, y: getH(ex, ez) + 3.5, z: ez,
                            rx: 13, ry: 11, rz: 10, rotY: 0.5, rotZ: -0.22,
                            style: 'granite', detail: 2, seed: seed + 995, col: P('#c45b38')
                        });
                        // Lone gnarled desert pines/junipers on sandstone shelves & foothills (Ref 8!)
                        for (let i = 0; i < 34; i++)
                        {
                            const px = rng.range(-280, 260), pz = rng.range(-290, 290);
                            if (Math.hypot(px, pz) > 310) continue;
                            queryPolyline2D(road, px, pz, qR);
                            if (qR.dist < qR.w + 4) continue;
                            addDesertPine(mb, px, getH(px, pz), pz, rng.range(7.5, 14.5), seed + 1600 + i * 29);
                        }
                        for (let i = 0; i < 130; i++)
                        {
                            const bx = rng.range(-320, 320), bz = rng.range(-320, 320);
                            if (Math.hypot(bx, bz) > 340) continue;
                            queryPolyline2D(road, bx, bz, qR);
                            if (qR.dist < qR.w + 4) continue;
                            const sc = rng.range(1.6, 6.8);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * 1.2, ry: sc * 0.85, rz: sc,
                                rotY: rng.range(0, TAU), style: rng.float() > 0.35 ? 'granite' : 'angular',
                                seed: seed + 2800 + i * 17, col: rng.pick(pal.rock)
                            });
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#8f4530'), 11);
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 09. HOODOO AMPHITHEATER (Bryce Canyon — Ref 9)
    // ------------------------------------------------------------------------
    {
        index: 9,
        id: 'hoodoo-amphitheater',
        name: 'Hoodoo Amphitheater',
        region: 'Claron Formation Bowl',
        subtitle: 'Coral & cream-capped fluted wind-carved hoodoos above a stepped stone canyon trail',
        swatch: '#eb8352',
        tags: ['Hoodoos', 'Canyon', 'Steps', 'Oasis', 'Road'],
        defaultSeed: 9731,
        quickSeeds: [9731, 1482, 3826, 6294],
        windDir: [0.92, -0.39],
        rippleStrength: 0.35,
        defaultWindSteps: 1,
        waterLevel: 6.5,
        palette: {
            rock: [P('#e67b4c'), P('#f2a06b'), P('#d1613c'), P('#f7c391'), P('#bf5034'), P('#f2e1c7')],
            sandStoss: P('#f2cca6'),
            sandSlip: P('#db9f76'),
            gravel: P('#d98d64'),
            road: P('#cfa382'),
            wet: P('#8a523c'),
            oasis: P('#3c6830'),
            horizon: P('#ebb99b'),
            waterShallow: P('#2cb8a6'),
            waterDeep: P('#136662')
        },
        lighting: {
            noon:   { az: 142, el: 58, sun: '#fff7ea', skyZ: '#4682c8', skyM: '#a0c8e8', skyH: '#f5e0ce', fog: '#ebc9b2', fogDens: 0.00024 },
            golden: { az: 228, el: 22, sun: '#ffd399', skyZ: '#3466a6', skyM: '#96b6d4', skyH: '#f7d2ae', fog: '#e8b692', fogDens: 0.00028 },
            sunset: { az: 260, el: 11, sun: '#ff9457', skyZ: '#293763', skyM: '#965c72', skyH: '#f7a270', fog: '#de8b64', fogDens: 0.00033 },
            dusk:   { az: 278, el: 6,  sun: '#d2778e', skyZ: '#171e38', skyM: '#4b3f63', skyH: '#c47a82', fog: '#94616e', fogDens: 0.00036 }
        },
        defaultLighting: 'golden',
        cameras: {
            hero:    { pos: [0, 88, 228],    target: [0, 42, -55] },
            ground:  { pos: [0, 38, 128],    target: [0, 38, -45] },
            aerial:  { pos: [285, 265, 325], target: [0, 34, -10] },
            falloff: { pos: [595, 275, 555], target: [0, 18, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const trail = makeWindingSpline(rng, [
                [0, 510, 5.2], [18, 240, 4.6], [-8, 65, 4.2], [14, -75, 4.2], [-42, -210, 4.8], [-125, -510, 5.4]
            ], 18, 24);
            const springX = 48 + rng.signed() * 14, springZ = 148 + rng.signed() * 12;
            const qT = {};
            const pal = this.palette;
            const wl = this.waterLevel;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 285, 515, 58);
                queryPolyline2D(trail, x, z, qT);
                // Horseshoe amphitheater bowl opening toward +Z
                const bowlR = Math.hypot(x * 0.92, (z + 45) * 0.85);
                const rim = smoothstep(75, 255, bowlR) * 58 * (z > 40 ? lerp(1.0, 0.14, smoothstep(40, 210, z)) : 1.0);
                // Terraced erosion fins/ribs radiating into the amphitheater
                const ribs = ridged2(x * 0.011, z * 0.011, seed, 3) * 28 * smoothstep(35, 195, bowlR);
                const tiers = 10;
                let h = 9.0 + rim + ribs + fbm2(x * 0.008, z * 0.008, seed + 19, 3) * 12;
                h = lerp(h, Math.floor(h / tiers) * tiers + smoothstep(0.68, 1.0, (h % tiers) / tiers) * tiers, 0.45);
                // Narrow shaded canyon trail slicing through the hoodoos
                const trailOpen = 1 - smoothstep(qT.w * 0.75, qT.w * 2.8, qT.dist);
                const trailBase = 8.5 + smoothstep(140, -180, z) * 28;
                h = lerp(h, Math.min(h, trailBase), trailOpen * 0.82);
                // Recessed desert spring pool near mouth of canyon
                const dSp = Math.hypot(x - springX, z - springZ);
                const spOpen = 1 - smoothstep(18, 42, dSp);
                h = lerp(h, wl - 3.6, spOpen * 0.92);
                h *= fo;

                const roadMask = 1 - smoothstep(qT.w * 0.55, qT.w * 1.25, qT.dist);
                const wet = (1 - smoothstep(wl, wl + 2.0, h)) * spOpen;
                const rock = clamp(smoothstep(14, 34, h) * fo * (1 - roadMask), 0, 1);

                out.h = h;
                out.sand = clamp((1 - rock) * 2.2, 0, 3.0);
                out.sandMask = clamp((1 - rock) * 0.72 * (1 - wet), 0, 1);
                out.rock = rock;
                out.road = roadMask * fo;
                out.gravel = clamp((1 - rock) * 0.42, 0, 1);
                out.wet = wet;
                out.oasis = smoothstep(wl, wl + 1.8, h) * (1 - smoothstep(wl + 1.8, wl + 5.2, h)) * spOpen;
            };

            return {
                sample,
                waterBodies: [{ type: 'disc', x: springX, z: springZ, rx: 32, rz: 26, y: wl }],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        const capCream = P('#f7ebd4');
                        // Dense glowing amphitheater of fluted coral & cream-capped hoodoos (Ref 9!)
                        for (let i = 0; i < 68; i++)
                        {
                            const a = rng.range(-Math.PI * 1.12, Math.PI * 0.12);
                            const r = rng.range(36, 265);
                            const hx = Math.cos(a) * r + rng.signed() * 22;
                            const hz = -38 + Math.sin(a) * r * 0.92 + rng.signed() * 22;
                            if (Math.hypot(hx, hz) > 345) continue;
                            queryPolyline2D(trail, hx, hz, qT);
                            if (qT.dist < qT.w + 9.5) continue;
                            if (Math.hypot(hx - springX, hz - springZ) < 40) continue;
                            const nearTrail = qT.dist < 42;
                            addHoodoo(mb, {
                                x: hx, y: getH(hx, hz) - 2, z: hz,
                                radius: nearTrail ? rng.range(4.2, 7.8) : rng.range(4.5, 9.6),
                                height: nearTrail ? rng.range(24, 52) : rng.range(22, 58),
                                seed: seed + 500 + i * 53, segsA: 18, segsY: 18,
                                bands: pal.rock, capCol: capCream
                            });
                        }
                        // Companion foreground hoodoo sentinel row framing the shaded trail
                        for (let i = 0; i < 18; i++)
                        {
                            const t = rng.range(0.28, 0.72);
                            const pt = trail[Math.floor(t * (trail.length - 1))];
                            const side = i % 2 === 0 ? 1 : -1;
                            const d = rng.range(16, 34);
                            const hx = pt.x + (-pt.tz) * d * side;
                            const hz = pt.z + pt.tx * d * side;
                            if (Math.hypot(hx - springX, hz - springZ) < 38) continue;
                            addHoodoo(mb, {
                                x: hx, y: getH(hx, hz) - 2, z: hz,
                                radius: rng.range(5.2, 9.2), height: rng.range(28, 56),
                                seed: seed + 4100 + i * 47, segsA: 20, segsY: 20,
                                bands: pal.rock, capCol: capCream
                            });
                        }
                        // Stacked flat sandstone retaining steps down the canyon trail (Ref 9!)
                        if (opts.showRoads)
                        {
                            for (let i = 10; i < trail.length - 12; i += 2)
                            {
                                const pt = trail[i];
                                if (Math.hypot(pt.x, pt.z) > 290) continue;
                                const py = getH(pt.x, pt.z);
                                const ang = Math.atan2(pt.tx, pt.tz);
                                addStoneBox(mb, pt.x, py + 0.25, pt.z, pt.w * 1.45, 0.72, 2.4, ang, P('#d9a982'));
                            }
                        }
                        // Small desert pines & sage tufts around the spring & amphitheater rim
                        for (let i = 0; i < 20; i++)
                        {
                            const a = rng.range(0, TAU);
                            const px = springX + Math.cos(a) * rng.range(26, 48);
                            const pz = springZ + Math.sin(a) * rng.range(22, 44);
                            const py = getH(px, pz);
                            if (py > wl + 0.3) addDesertPine(mb, px, py, pz, rng.range(6.5, 11.5), seed + 6200 + i * 23);
                        }
                        for (let i = 0; i < 100; i++)
                        {
                            const bx = rng.range(-310, 310), bz = rng.range(-310, 310);
                            queryPolyline2D(trail, bx, bz, qT);
                            if (qT.dist < qT.w + 3.5) continue;
                            const sc = rng.range(1.3, 4.8);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * 1.2, ry: sc * 0.65, rz: sc,
                                rotY: rng.range(0, TAU), style: 'slab',
                                seed: seed + 7400 + i * 17, col: rng.pick(pal.rock)
                            });
                        }
                    }
                }
            };
        }
    },

    // ------------------------------------------------------------------------
    // 10. CRESCENT DUNES & BLADE SPIRES (Refs 10 & 11 — Dunes + Oasis + Fins)
    // ------------------------------------------------------------------------
    {
        index: 10,
        id: 'crescent-dunes-oasis',
        name: 'Crescent Dunes & Fins',
        region: 'Sunset Erg & Obsidian Spires',
        subtitle: 'Sharp 34° slipface dunes with ripples, oasis lake, sand track & twin razor spire fins',
        swatch: '#e88b5a',
        tags: ['Dunes', 'Ripples', 'Spires', 'Oasis', 'Lake', 'Road'],
        defaultSeed: 1024,
        quickSeeds: [1024, 2867, 5190, 8456],
        windDir: [0.87, 0.49],
        rippleStrength: 1.0,
        defaultWindSteps: 8,
        waterLevel: 2.6,
        palette: {
            rock: [P('#47201e'), P('#632922'), P('#2f1719'), P('#853629'), P('#522420'), P('#241215')],
            sandStoss: P('#e8a378'),
            sandSlip: P('#8a5244'),
            gravel: P('#4d3c3a'),
            road: P('#c9865e'),
            wet: P('#5c3426'),
            oasis: P('#35612c'),
            horizon: P('#d98d68'),
            waterShallow: P('#29bfb0'),
            waterDeep: P('#0e5b64')
        },
        lighting: {
            noon:   { az: 132, el: 54, sun: '#fff4e3', skyZ: '#4b80bf', skyM: '#a8c6e0', skyH: '#f2d6c4', fog: '#e6beaa', fogDens: 0.00023 },
            golden: { az: 244, el: 18, sun: '#ffc085', skyZ: '#465d94', skyM: '#b58fa6', skyH: '#f7c1a0', fog: '#e8a88c', fogDens: 0.00027 },
            sunset: { az: 266, el: 9,  sun: '#ff8a5c', skyZ: '#2e3866', skyM: '#9c6882', skyH: '#f7b29c', fog: '#e09888', fogDens: 0.00031 },
            dusk:   { az: 282, el: 5,  sun: '#cf7492', skyZ: '#1a1f3b', skyM: '#543f66', skyH: '#c77f8c', fog: '#946273', fogDens: 0.00036 }
        },
        defaultLighting: 'sunset',
        cameras: {
            hero:    { pos: [14, 46, 305],   target: [12, 22, -35] },
            ground:  { pos: [-24, 15, 215],  target: [32, 26, -55] },
            aerial:  { pos: [315, 265, 345], target: [0, 18, 0] },
            falloff: { pos: [600, 270, 560], target: [0, 12, 0] }
        },
        build(seed)
        {
            const rng = createRng(seed);
            const oasisX = -98 + rng.signed() * 18, oasisZ = 38 + rng.signed() * 18;
            const oasisRx = 72, oasisRz = 44;
            const road = makeWindingSpline(rng, [
                [48, 520, 5.4], [-22, 235, 5.2], [-18, 20, 5.2], [65, -210, 5.2], [-10, -520, 5.6]
            ], 30, 22);
            const qR = {};
            const pal = this.palette;
            const wx0 = this.windDir[0], wz0 = this.windDir[1];
            const px0 = -wz0, pz0 = wx0;
            const wl = this.waterLevel;

            const sample = (x, z, out) =>
            {
                const fo = organicFalloff(x, z, seed, 300, 520, 62);
                queryPolyline2D(road, x, z, qR);

                const along = x * wx0 + z * wz0;
                const across = x * px0 + z * pz0;
                // Sweeping sinuous barchan/seif dune ridges with razor-sharp asymmetric brinks (Ref 11!)
                const warp1 = (fbm2(across * 0.0044, along * 0.0024, seed, 3) - 0.5) * 165;
                const warp2 = Math.sin(across * 0.011 + seed * 0.2) * 34;
                const primary = duneWave((along + warp1 + warp2) / 142, 0.74);
                const secondary = duneWave((along * 0.78 - across * 0.62 + warp1 * 0.45) / 92 + 0.52, 0.71);
                // Sinuous longitudinal crest height modulation
                const envelope = 0.55 + 0.45 * fbm2(x * 0.0038, z * 0.0038, seed + 17, 2);
                // Dark flat interdune gravel serir corridors where primary trough hits zero
                const troughMask = 1 - smoothstep(0.0, 0.22, primary);
                let duneH = (2.8 + Math.pow(primary, 1.08) * 34 * envelope + secondary * 10.5 * (1 - troughMask * 0.7)) * fo;

                // Crescent oasis depression on the western side of the erg
                const ox = (x - oasisX) / oasisRx;
                const oz = (z - oasisZ) / oasisRz + 0.36 * ox * ox; // crescent bend!
                const dOasis = Math.hypot(ox, oz);
                const oasisOpen = (1 - smoothstep(0.62, 1.38, dOasis)) * smoothstep(0.15, 0.5, fo);
                const basin = lerp(wl - 4.8, wl - 0.8, smoothstep(0, 0.95, dOasis));
                let h = lerp(duneH, basin, smoothstep(0.15, 0.86, oasisOpen));

                // Gentle winding desert sand track crossing low saddles past the oasis
                const roadMask = (1 - smoothstep(qR.w * 0.55, qR.w * 1.45, qR.dist)) * (1 - oasisOpen * 0.75);
                h = lerp(h, Math.max(wl + 1.5, h * 0.78 + 1.6 * fo), roadMask * 0.65);

                const wet = (1 - smoothstep(wl, wl + 1.9, h)) * oasisOpen;
                const oasisVeg = smoothstep(wl - 0.1, wl + 1.2, h) * (1 - smoothstep(wl + 1.2, wl + 5.2, h)) * oasisOpen;
                const gravel = clamp(troughMask * 0.72 * fo * (1 - oasisOpen), 0, 0.82);

                out.h = h;
                out.sand = clamp(Math.max(0, duneH - 1.5) * (1 - gravel * 0.6) * (1 - wet), 0, 48);
                out.sandMask = clamp((1 - gravel) * (1 - wet), 0, 1);
                out.rock = 0;
                out.road = roadMask * fo;
                out.gravel = gravel;
                out.wet = wet;
                out.oasis = oasisVeg;
            };

            return {
                sample,
                waterBodies: [{ type: 'disc', x: oasisX, z: oasisZ - 4, rx: oasisRx * 1.08, rz: oasisRz * 1.15, y: wl }],
                populate(mb, getH, opts)
                {
                    if (opts.showProps)
                    {
                        // Twin dramatic tilted razor-sharp fractured dark-rust/charcoal spire fins bursting from the dunes (Ref 10!)
                        const finBaseX = 112 + rng.signed() * 18;
                        const finBaseZ = -88 + rng.signed() * 18;
                        addKnifeFin(mb, {
                            x: finBaseX - 18, y: getH(finBaseX - 18, finBaseZ) - 6, z: finBaseZ + 8,
                            width: 48, thickness: 18, height: 112 + rng.range(-6, 12),
                            tiltX: 0.34, tiltZ: 0.08, rotY: 0.22 + rng.signed() * 0.18,
                            seed: seed + 201, segsA: 20, segsY: 18, bands: pal.rock
                        });
                        addKnifeFin(mb, {
                            x: finBaseX + 26, y: getH(finBaseX + 26, finBaseZ - 14) - 6, z: finBaseZ - 14,
                            width: 58, thickness: 20, height: 132 + rng.range(-8, 12),
                            tiltX: 0.38, tiltZ: -0.06, rotY: 0.30 + rng.signed() * 0.18,
                            seed: seed + 307, segsA: 22, segsY: 20, bands: pal.rock
                        });
                        addKnifeFin(mb, {
                            x: finBaseX + 68, y: getH(finBaseX + 68, finBaseZ - 36) - 6, z: finBaseZ - 36,
                            width: 30, thickness: 12, height: 68,
                            tiltX: 0.32, tiltZ: 0.10, rotY: 0.18,
                            seed: seed + 409, segsA: 16, segsY: 14, bands: pal.rock
                        });
                        // Secondary distant razor spire pair
                        addKnifeFin(mb, {
                            x: -178, y: getH(-178, -195) - 6, z: -195,
                            width: 44, thickness: 16, height: 92,
                            tiltX: 0.30, tiltZ: 0.12, rotY: 0.45,
                            seed: seed + 509, segsA: 18, segsY: 16, bands: pal.rock
                        });
                        // Crescent oasis palm grove framing the sparkling water!
                        for (let i = 0; i < 30; i++)
                        {
                            const a = rng.range(-Math.PI, Math.PI);
                            const r = rng.range(0.76, 1.24);
                            const ox = Math.cos(a) * r;
                            const oz = Math.sin(a) * r - 0.36 * ox * ox;
                            const px = oasisX + ox * oasisRx;
                            const pz = oasisZ + oz * oasisRz;
                            const py = getH(px, pz);
                            if (py < wl + 0.15 || py > wl + 9.5) continue;
                            addDesertPalm(mb, px, py, pz, rng.range(10, 17), seed + 1400 + i * 29);
                        }
                        // Dark sharp shatter boulders around the knife-edge fin bases
                        for (let i = 0; i < 55; i++)
                        {
                            const a = rng.range(0, TAU);
                            const r = rng.range(18, 86);
                            const bx = finBaseX + Math.cos(a) * r, bz = finBaseZ + Math.sin(a) * r;
                            const sc = rng.range(1.5, 6.2);
                            addBoulder(mb, {
                                x: bx, y: getH(bx, bz), z: bz,
                                rx: sc * 1.3, ry: sc * 0.65, rz: sc * 0.9,
                                rotX: rng.signed() * 0.5, rotY: rng.range(0, TAU), rotZ: rng.signed() * 0.5,
                                style: 'angular', seed: seed + 2600 + i * 19, col: rng.pick(pal.rock)
                            });
                        }
                        // Sparse dry golden marram grass tufts along dune shoulders & troughs (Ref 11!)
                        for (let i = 0; i < 140; i++)
                        {
                            const sx = rng.range(-320, 320), sz = rng.range(-320, 320);
                            if (Math.hypot(sx, sz) > 335) continue;
                            queryPolyline2D(road, sx, sz, qR);
                            if (qR.dist < qR.w + 3) continue;
                            const sy = getH(sx, sz);
                            if (sy < wl + 0.8 || sy > 20) continue;
                            addScrubTuft(mb, sx, sy, sz, rng.range(0.9, 1.9), rng.float() > 0.35 ? [0.58, 0.46, 0.28] : [0.38, 0.42, 0.26], seed + 4200 + i * 13);
                        }
                    }
                    if (opts.showRoads) scatterRoadCairns(mb, road, getH, rng, P('#632922'), 12);
                }
            };
        }
    }
];

/* ============================================================================
 *  CPU AEOLIAN WIND-EROSION & 33.9° SLIPFACE AVALANCHE SOLVER
 * ========================================================================== */

/**
 * Runs `steps` iterations of Werner/Bagnold saltation transport + crisp 33.9°
 * (`tan = 0.672`) dry-sand angle-of-repose relaxation on the mobile sand sheet.
 */
export function runCpuWindErosion(bed, sand, wet, res, cellSize, windDir, steps = 4, strength = 1.0)
{
    if (steps <= 0 || strength <= 0.001) return;
    const n = res * res;
    const dSand = new Float32Array(n);
    const wx = windDir[0], wz = windDir[1];
    const slipTan = 0.672; // tan(33.9°) dry desert sand repose
    const maxDiff = slipTan * cellSize;
    const maxDiffDiag = maxDiff * 1.41421356;

    for (let st = 0; st < steps; st++)
    {
        dSand.fill(0);
        // 1. Saltation advection + lee wind-shadow deposition
        for (let z = 2; z < res - 2; z++)
        {
            const row = z * res;
            for (let x = 2; x < res - 2; x++)
            {
                const i = row + x;
                const s = sand[i];
                if (s < 0.08 || wet[i] > 0.35) continue;
                const ux = Math.round(x - wx * 2.2);
                const uz = Math.round(z - wz * 2.2);
                const dx = Math.round(x + wx * 2.2);
                const dz = Math.round(z + wz * 2.2);
                if (ux < 1 || ux >= res - 1 || uz < 1 || uz >= res - 1 || dx < 1 || dx >= res - 1 || dz < 1 || dz >= res - 1) continue;
                const ui = uz * res + ux;
                const di = dz * res + dx;
                const hC = bed[i] + s;
                const hU = bed[ui] + sand[ui];
                const hD = bed[di] + sand[di];
                const slopeUp = (hC - hU) / (2.2 * cellSize);
                const slopeDn = (hD - hC) / (2.2 * cellSize);
                // Pick up from exposed windward stoss, drop sharply just over the lee brink
                const pickGate = smoothstep(-0.08, 0.28, slopeUp);
                const leeCatch = 1.0 + smoothstep(-0.12, -0.52, slopeDn) * 1.85;
                const move = Math.min(s * 0.22, (0.38 + 0.62 * pickGate) * 0.42 * strength * Math.min(s, 3.0));
                dSand[i] -= move;
                dSand[di] += move * Math.min(1.0, 0.72 * leeCatch);
                // Keep mass strictly conserved across 1-cell lag
                const rem = move * Math.max(0, 1.0 - 0.72 * leeCatch);
                dSand[i] += rem;
            }
        }
        for (let i = 0; i < n; i++) sand[i] = Math.max(0, sand[i] + dSand[i]);

        // 2. Crisp 33.9° avalanche slipface relaxation (sharpens dune brinks!)
        dSand.fill(0);
        for (let z = 1; z < res - 1; z++)
        {
            const row = z * res;
            for (let x = 1; x < res - 1; x++)
            {
                const i = row + x;
                const s = sand[i];
                if (s < 0.05) continue;
                const hC = bed[i] + s;
                const nbs = [i - 1, i + 1, i - res, i + res, i - res - 1, i - res + 1, i + res - 1, i + res + 1];
                let outSum = 0;
                for (let k = 0; k < 8; k++)
                {
                    const ni = nbs[k];
                    const md = k < 4 ? maxDiff : maxDiffDiag;
                    const diff = hC - (bed[ni] + sand[ni]);
                    if (diff > md)
                    {
                        const flow = (diff - md) * (k < 4 ? 0.14 : 0.098);
                        outSum += flow;
                    }
                }
                if (outSum > 1e-5)
                {
                    const scale = Math.min(1.0, (s * 0.5) / outSum);
                    for (let k = 0; k < 8; k++)
                    {
                        const ni = nbs[k];
                        const md = k < 4 ? maxDiff : maxDiffDiag;
                        const diff = hC - (bed[ni] + sand[ni]);
                        if (diff > md)
                        {
                            const flow = (diff - md) * (k < 4 ? 0.14 : 0.098) * scale;
                            dSand[i] -= flow;
                            dSand[ni] += flow;
                        }
                    }
                }
            }
        }
        for (let i = 0; i < n; i++) sand[i] = Math.max(0, sand[i] + dSand[i]);
    }
    // Single silky isotropic diffusion pass removes diagonal grid stepping while keeping 34° slipfaces sharp
    dSand.set(sand);
    for (let z = 1; z < res - 1; z++)
    {
        const row = z * res;
        for (let x = 1; x < res - 1; x++)
        {
            const i = row + x;
            if (dSand[i] < 0.05) continue;
            sand[i] = dSand[i] * 0.56 + (dSand[i - 1] + dSand[i + 1] + dSand[i - res] + dSand[i + res]) * 0.11;
        }
    }
}

/* ============================================================================
 *  FULL WORLD MESH BUILDER (HERO GRID + INFINITE FALLOFF APRON + WATER + PROPS)
 * ========================================================================== */

export function buildDesertWorld(mapDef, seed, opts = {})
{
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const res = clamp(opts.resolution ?? 288, 128, 420);
    const windSteps = clamp(opts.windSteps ?? mapDef.defaultWindSteps ?? 2, 0, 20);
    const showRoads = opts.showRoads !== false;
    const showWater = opts.showWater !== false;
    const showProps = opts.showProps !== false;
    const span = HERO_SPAN_M;
    const half = span * 0.5;
    const cellSize = span / (res - 1);

    const scene = mapDef.build(seed);
    const n = res * res;
    const bed = new Float32Array(n);
    const sand = new Float32Array(n);
    const sandMask = new Float32Array(n);
    const rockMask = new Float32Array(n);
    const roadMask = new Float32Array(n);
    const gravelMask = new Float32Array(n);
    const wetMask = new Float32Array(n);
    const oasisMask = new Float32Array(n);
    const tmp = { h: 0, sand: 0, sandMask: 0, rock: 0, road: 0, gravel: 0, wet: 0, oasis: 0 };

    for (let iz = 0; iz < res; iz++)
    {
        const wz = -half + iz * cellSize;
        const row = iz * res;
        for (let ix = 0; ix < res; ix++)
        {
            const wx = -half + ix * cellSize;
            scene.sample(wx, wz, tmp);
            const i = row + ix;
            const sAmt = Math.min(tmp.h, Math.max(0, tmp.sand));
            bed[i] = tmp.h - sAmt;
            sand[i] = sAmt;
            sandMask[i] = tmp.sandMask;
            rockMask[i] = tmp.rock;
            roadMask[i] = showRoads ? tmp.road : 0;
            gravelMask[i] = tmp.gravel;
            wetMask[i] = tmp.wet;
            oasisMask[i] = tmp.oasis;
        }
    }

    // Apply live CPU aeolian dune migration & 33.9° slipface avalanche pass
    runCpuWindErosion(bed, sand, wetMask, res, cellSize, mapDef.windDir, windSteps, opts.windStrength ?? 1.0);

    const heights = new Float32Array(n);
    for (let i = 0; i < n; i++) heights[i] = bed[i] + sand[i];

    // Enforce smooth exact 0-height perimeter so hero grid merges invisibly into infinite apron
    for (let iz = 0; iz < res; iz++)
    {
        const wz = -half + iz * cellSize;
        const row = iz * res;
        for (let ix = 0; ix < res; ix++)
        {
            const wx = -half + ix * cellSize;
            const edgeDist = Math.min(half - Math.abs(wx), half - Math.abs(wz));
            if (edgeDist < 65)
            {
                const w = smootherstep(0, 65, edgeDist);
                heights[row + ix] *= w;
                roadMask[row + ix] *= w;
                wetMask[row + ix] *= w;
                oasisMask[row + ix] *= w;
            }
        }
    }

    const getH = (x, z) =>
    {
        const fx = clamp((x + half) / cellSize, 0, res - 1.001);
        const fz = clamp((z + half) / cellSize, 0, res - 1.001);
        const ix = fx | 0, iz = fz | 0;
        const tx = fx - ix, tz = fz - iz;
        const i00 = iz * res + ix;
        const a = heights[i00] + (heights[i00 + 1] - heights[i00]) * tx;
        const b = heights[i00 + res] + (heights[i00 + res + 1] - heights[i00 + res]) * tx;
        return a + (b - a) * tz;
    };

    // Build terrain buffers (pos, nrm, col, meta, idx) directly as typed arrays for speed
    const tPos = new Float32Array(n * 3);
    const tNrm = new Float32Array(n * 3);
    const tCol = new Float32Array(n * 3);
    const tMeta = new Float32Array(n * 4);
    const pal = mapDef.palette;
    const wx0 = mapDef.windDir[0], wz0 = mapDef.windDir[1];

    for (let iz = 0; iz < res; iz++)
    {
        const wz = -half + iz * cellSize;
        const iz0 = Math.max(0, iz - 1), iz1 = Math.min(res - 1, iz + 1);
        const row = iz * res;
        for (let ix = 0; ix < res; ix++)
        {
            const wx = -half + ix * cellSize;
            const ix0 = Math.max(0, ix - 1), ix1 = Math.min(res - 1, ix + 1);
            const i = row + ix;
            const h = heights[i];
            const hL = heights[row + ix0], hR = heights[row + ix1];
            const hD = heights[iz0 * res + ix], hU = heights[iz1 * res + ix];
            const gx = (hR - hL) / ((ix1 - ix0) * cellSize);
            const gz = (hU - hD) / ((iz1 - iz0) * cellSize);
            let nx = -gx, ny = 1, nz = -gz;
            const nl = Math.hypot(nx, ny, nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;

            tPos[i * 3] = wx; tPos[i * 3 + 1] = h; tPos[i * 3 + 2] = wz;
            tNrm[i * 3] = nx; tNrm[i * 3 + 1] = ny; tNrm[i * 3 + 2] = nz;

            // Steepness & lee slipface check for crisp 2-tone flat dune shading!
            const slopeTan = Math.hypot(gx, gz);
            const leeDot = slopeTan > 0.02 ? (gx * (-wx0) + gz * (-wz0)) / slopeTan : 0;
            const leeSlip = smoothstep(0.30, 0.58, slopeTan) * smoothstep(0.05, 0.45, leeDot);
            const steepRock = smoothstep(0.46, 0.88, slopeTan);
            const rAmt = clamp(Math.max(rockMask[i], steepRock * 0.92), 0, 1);

            const sandCol = mixRgb(pal.sandStoss, pal.sandSlip, leeSlip);
            const bandCol = sampleFlatBand(pal.rock, h, 0.055, seed);
            let col = mixRgb(sandCol, pal.gravel, gravelMask[i] * 0.85);
            col = mixRgb(col, bandCol, rAmt);
            col = mixRgb(col, pal.oasis, oasisMask[i] * 0.78);
            col = mixRgb(col, pal.wet, wetMask[i] * 0.72);
            if (roadMask[i] > 0.01)
            {
                // Subtle clean compacted center + slightly darker dust shoulder
                col = mixRgb(col, pal.road, smoothstep(0.08, 0.65, roadMask[i]) * 0.90);
            }
            // Subtle cavity AO from local 4-neighbor Laplacian
            const avgNb = 0.25 * (hL + hR + hD + hU);
            const concav = clamp((avgNb - h) / cellSize * 0.28, -0.15, 0.36);
            const ao = clamp(1.0 - concav, 0.60, 1.06);

            // Fade perimeter vertex color 100% seamlessly into horizon desert floor tone
            const rNorm = Math.hypot(wx, wz);
            const perimBlend = smootherstep(355, 505, rNorm);
            col = mixRgb(col, pal.horizon, perimBlend);

            // Encode ripple eligibility in matId=1 + extra=sandRippleWeight
            const isSand = sandMask[i] * (1 - rAmt) * (1 - roadMask[i]) * (1 - wetMask[i]) * (1 - gravelMask[i] * 0.75) * (1 - leeSlip * 0.95);
            const matId = roadMask[i] > 0.45 ? 2 : (isSand > 0.38 ? 1 : 0);

            tCol[i * 3] = col[0]; tCol[i * 3 + 1] = col[1]; tCol[i * 3 + 2] = col[2];
            tMeta[i * 4] = matId;
            tMeta[i * 4 + 1] = ao;
            tMeta[i * 4 + 2] = h * 0.02;
            tMeta[i * 4 + 3] = clamp(isSand, 0, 1);
        }
    }

    const qCount = (res - 1) * (res - 1);
    const tIdx = new Uint32Array(qCount * 6);
    let ptr = 0;
    for (let iz = 0; iz < res - 1; iz++)
    {
        for (let ix = 0; ix < res - 1; ix++)
        {
            const a = iz * res + ix;
            const b = a + 1;
            const c = a + res + 1;
            const d = a + res;
            // Outward (+Y) CCW winding
            tIdx[ptr++] = a; tIdx[ptr++] = d; tIdx[ptr++] = c;
            tIdx[ptr++] = a; tIdx[ptr++] = c; tIdx[ptr++] = b;
        }
    }

    // Seamless infinite outer horizon apron mesh (440 m -> 7,400 m) with subtle distant hazy desert silhouettes
    const apronMb = new MeshBuilder(2048);
    const aSegs = 96;
    const radii = [430, 560, 740, 1020, 1420, 1960, 2680, 3600, 4800, 6200, 7600];
    const aRings = [];
    for (let ir = 0; ir < radii.length; ir++)
    {
        const r = radii[ir];
        const ring = [];
        for (let ia = 0; ia <= aSegs; ia++)
        {
            const a = (ia / aSegs) * TAU;
            const wx = Math.cos(a) * r;
            const wz = Math.sin(a) * r;
            // Stay slightly (-0.6 m) below hero perimeter under overlap, then gently rise into soft distant horizon ridges
            let wy = -0.6;
            if (ir >= 2)
            {
                const farT = smoothstep(740, 3200, r);
                const ridge = fbm2(Math.cos(a) * 2.8 + ir * 0.14, Math.sin(a) * 2.8 - ir * 0.11, seed + 777, 3);
                const mesa = Math.floor(ridge * 5) / 5;
                wy = -0.4 + lerp(ridge, mesa, 0.45) * 145 * farT * (1 - smoothstep(4800, 7600, r) * 0.25);
            }
            const c = mixRgb(pal.horizon, pal.horizon.map(v => Math.min(1, v * 1.03)), smoothstep(1400, 5200, r));
            ring.push(apronMb.addVertex(wx, wy, wz, c[0], c[1], c[2], 1, 1.0, 0, ir <= 2 ? 0.30 : 0.0));
        }
        aRings.push(ring);
    }
    for (let ir = 0; ir < radii.length - 1; ir++)
        for (let ia = 0; ia < aSegs; ia++)
            apronMb.addQuad(aRings[ir][ia], aRings[ir][ia + 1], aRings[ir + 1][ia + 1], aRings[ir + 1][ia]);
    const apron = apronMb.finalize();

    // Populate true 3D hero rock formations & organic props
    const propMb = new MeshBuilder(48000);
    scene.populate(propMb, getH, { showRoads, showWater, showProps });
    const props = propMb.finalize();

    // Build water mesh (lakes/oasis discs, river ribbons, animated waterfall curtain)
    const waterMb = new MeshBuilder(4096);
    if (showWater && scene.waterBodies && scene.waterBodies.length > 0)
    {
        for (const wb of scene.waterBodies)
        {
            if (wb.type === 'disc')
            {
                const segA = 48, segR = 14;
                const dRings = [];
                for (let ir = 0; ir <= segR; ir++)
                {
                    const rf = ir / segR;
                    const ring = [];
                    for (let ia = 0; ia <= segA; ia++)
                    {
                        const a = (ia / segA) * TAU;
                        const wx = wb.x + Math.cos(a) * wb.rx * rf;
                        const wz = wb.z + Math.sin(a) * wb.rz * rf;
                        const depth = Math.max(0, wb.y - getH(wx, wz));
                        const c = mixRgb(pal.waterShallow, pal.waterDeep, smoothstep(0.2, 5.2, depth));
                        ring.push(waterMb.addVertex(wx, wb.y, wz, c[0], c[1], c[2], 0, depth, rf, 0));
                    }
                    dRings.push(ring);
                }
                for (let ir = 0; ir < segR; ir++)
                    for (let ia = 0; ia < segA; ia++)
                        waterMb.addQuad(dRings[ir][ia], dRings[ir][ia + 1], dRings[ir + 1][ia + 1], dRings[ir + 1][ia]);
            }
            else if (wb.type === 'river')
            {
                const poly = wb.poly;
                const maxD = wb.maxDist ?? 430;
                const wScale = wb.widthScale ?? 0.9;
                let prev = null;
                for (let i = 0; i < poly.length; i++)
                {
                    const pt = poly[i];
                    const rDist = Math.hypot(pt.x, pt.z);
                    if (rDist > maxD) { prev = null; continue; }
                    // Taper river width gracefully to zero before perimeter so it evaporates into sand (no rectangular cutoff!)
                    const endTaper = 1 - smoothstep(maxD * 0.58, maxD, rDist);
                    const sx = -pt.tz, sz = pt.tx;
                    const hw = Math.max(0.25, pt.w * wScale * endTaper);
                    const row = [];
                    for (let k = 0; k <= 4; k++)
                    {
                        const f = (k / 4) * 2 - 1;
                        const wx = pt.x + sx * hw * f;
                        const wz = pt.z + sz * hw * f;
                        const depth = Math.max(0, (wb.y - getH(wx, wz)) * endTaper);
                        const c = mixRgb(pal.waterShallow, pal.waterDeep, smoothstep(0.15, 3.8, depth));
                        row.push(waterMb.addVertex(wx, wb.y - (1 - endTaper) * 0.8, wz, c[0], c[1], c[2], 0, depth, pt.t, 0));
                    }
                    if (prev)
                    {
                        for (let k = 0; k < 4; k++) waterMb.addQuad(prev[k], prev[k + 1], row[k + 1], row[k]);
                    }
                    prev = row;
                }
            }
            else if (wb.type === 'waterfall')
            {
                const segX = 12, segY = 20;
                const cR = Math.cos(wb.rotY || 0), sR = Math.sin(wb.rotY || 0);
                const wRows = [];
                for (let iy = 0; iy <= segY; iy++)
                {
                    const v = iy / segY; // 0 top -> 1 splash bottom
                    const wy = lerp(wb.yTop, wb.yBot, v);
                    const forward = Math.sin(v * Math.PI * 0.52) * 14.5; // graceful parabolic plunge
                    const spread = 1.0 + v * 0.36;
                    const row = [];
                    for (let ix = 0; ix <= segX; ix++)
                    {
                        const u = ix / segX;
                        const lx = (u - 0.5) * wb.width * spread;
                        const lz = forward;
                        const wx = wb.x + lx * cR - lz * sR;
                        const wz = wb.z + lx * sR + lz * cR;
                        const edgeFoam = smoothstep(0.32, 0.5, Math.abs(u - 0.5)) + smoothstep(0.82, 1.0, v) + (1 - smoothstep(0.0, 0.14, v));
                        const col = mixRgb(P('#98f0e4'), P('#f5ffff'), clamp(0.45 + edgeFoam * 0.55, 0, 1));
                        // matId = 1 flags animated waterfall shader!
                        row.push(waterMb.addVertex(wx, wy, wz, col[0], col[1], col[2], 1, 2.0, u, v));
                    }
                    wRows.push(row);
                }
                for (let iy = 0; iy < segY; iy++)
                    for (let ix = 0; ix < segX; ix++)
                    {
                        waterMb.addQuad(wRows[iy][ix], wRows[iy][ix + 1], wRows[iy + 1][ix + 1], wRows[iy + 1][ix]);
                        waterMb.addQuad(wRows[iy][ix], wRows[iy + 1][ix], wRows[iy + 1][ix + 1], wRows[iy][ix + 1]);
                    }
            }
        }
    }
    const water = waterMb.finalize();

    const buildMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    return {
        mapDef,
        seed,
        res,
        span,
        heights,
        getH,
        terrain: { pos: tPos, nrm: tNrm, col: tCol, meta: tMeta, idx: tIdx, vertexCount: n, triCount: qCount * 2 },
        apron,
        props,
        water,
        totalTris: qCount * 2 + apron.triCount + props.triCount + water.triCount,
        totalVerts: n + apron.vertexCount + props.vertexCount + water.vertexCount,
        buildMs
    };
}

/**
 * Exports the active procedural desert landscape (hero terrain + 3D rock formations + water)
 * to a standard Wavefront .OBJ string with vertex colors (`v x y z r g b`).
 */
export function exportDesertWorldToObj(world)
{
    const lines = [
        `# Frontier Procedural Desert Canyon — ${world.mapDef.name} (seed ${world.seed})`,
        `# Vertices: ${world.totalVerts}  Triangles: ${world.totalTris}`
    ];
    let vOff = 1;
    const appendMesh = (name, m) =>
    {
        if (!m || m.triCount === 0) return;
        lines.push(`o ${name}`);
        for (let i = 0; i < m.vertexCount; i++)
        {
            const p = i * 3;
            lines.push(`v ${m.pos[p].toFixed(3)} ${m.pos[p + 1].toFixed(3)} ${m.pos[p + 2].toFixed(3)} ${m.col[p].toFixed(3)} ${m.col[p + 1].toFixed(3)} ${m.col[p + 2].toFixed(3)}`);
        }
        for (let i = 0; i < m.idx.length; i += 3)
        {
            lines.push(`f ${m.idx[i] + vOff} ${m.idx[i + 1] + vOff} ${m.idx[i + 2] + vOff}`);
        }
        vOff += m.vertexCount;
    };
    appendMesh('TerrainHero', world.terrain);
    appendMesh('RockFormationsAndProps', world.props);
    appendMesh('Water', world.water);
    return lines.join('\n') + '\n';
}
