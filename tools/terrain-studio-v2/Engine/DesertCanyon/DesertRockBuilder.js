/**
 * High-resolution procedural 3D desert rock formation & prop mesh builder.
 *
 * Generates true non-heightfield 3D geometry (double natural arches, overhanging
 * slot-canyon walls & bridges, wind-undercut hoodoos, steeply tilted flatiron slabs,
 * razor knife-edge spire fins, Monument Valley columnar mesas/buttes, Navajo
 * buttress domes, split granite corestones, talus boulders, oasis date palms,
 * desert pines, hanging vines, sage/grass tufts, and stacked-stone canyon steps).
 *
 * Uses strictly flat/banded solid vertex colors (zero bitmap textures).
 * Every formation is deeply grounded below the terrain surface so nothing floats.
 */

import { clamp, lerp, smoothstep, snoise2, fbm2, ridged2, noise3, createRng, mixRgb, TAU } from './DesertNoise.js';

/**
 * Dynamic indexed triangle mesh builder (positions, smooth normals, flat RGB,
 * and material metadata vec4: [matId, ao, strataBand, extra]).
 *   matId: 0 = terrain/rock, 1 = sand (ripples), 2 = road, 3 = gravel, 4 = foliage, 5 = cliff/varnish
 */
export class MeshBuilder
{
    constructor(initialVerts = 32768)
    {
        this.pos = [];
        this.col = [];
        this.meta = [];
        this.idx = [];
        this._hint = initialVerts;
    }

    addVertex(x, y, z, r, g, b, matId = 5, ao = 1.0, strata = 0.5, extra = 0.0)
    {
        const vi = this.pos.length / 3;
        this.pos.push(x, y, z);
        this.col.push(r, g, b);
        this.meta.push(matId, ao, strata, extra);
        return vi;
    }

    addTri(a, b, c)
    {
        this.idx.push(a, b, c);
    }

    addQuad(a, b, c, d)
    {
        this.idx.push(a, b, c, a, c, d);
    }

    finalize()
    {
        const vCount = this.pos.length / 3;
        const pos = new Float32Array(this.pos);
        const col = new Float32Array(this.col);
        const meta = new Float32Array(this.meta);
        const idx = new Uint32Array(this.idx);
        const nrm = new Float32Array(vCount * 3);

        for (let i = 0; i < idx.length; i += 3)
        {
            const ia = idx[i] * 3, ib = idx[i + 1] * 3, ic = idx[i + 2] * 3;
            const ax = pos[ib] - pos[ia], ay = pos[ib + 1] - pos[ia + 1], az = pos[ib + 2] - pos[ia + 2];
            const bx = pos[ic] - pos[ia], by = pos[ic + 1] - pos[ia + 1], bz = pos[ic + 2] - pos[ia + 2];
            const nx = ay * bz - az * by;
            const ny = az * bx - ax * bz;
            const nz = ax * by - ay * bx;
            nrm[ia] += nx; nrm[ia + 1] += ny; nrm[ia + 2] += nz;
            nrm[ib] += nx; nrm[ib + 1] += ny; nrm[ib + 2] += nz;
            nrm[ic] += nx; nrm[ic + 1] += ny; nrm[ic + 2] += nz;
        }
        for (let i = 0; i < nrm.length; i += 3)
        {
            const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
            nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
        }
        return { pos, nrm, col, meta, idx, vertexCount: vCount, triCount: idx.length / 3 };
    }
}

function sampleStrataColor(bands, t, seed = 0)
{
    const n = bands.length;
    if (n === 1) return bands[0];
    // Stepped flat geological bedding with slight deterministic per-bed jitter
    const u = ((t % 1) + 1) % 1;
    const scaled = u * n;
    const i0 = Math.floor(scaled) % n;
    const i1 = (i0 + 1) % n;
    const frac = smoothstep(0.76, 0.98, scaled - Math.floor(scaled));
    const jitter = (snoise2(i0 * 3.1, seed * 0.17, seed) * 0.045);
    const c = mixRgb(bands[i0], bands[i1], frac);
    return [clamp(c[0] + jitter, 0, 1), clamp(c[1] + jitter * 0.85, 0, 1), clamp(c[2] + jitter * 0.7, 0, 1)];
}

/**
 * Computes crisp horizontal stepped bedding profile for sandstone ledges.
 */
function strataLedgeFactor(yNorm, seed, freq = 9, strength = 0.14)
{
    const ph = yNorm * freq + snoise2(seed * 0.31, yNorm * 2.1, seed) * 0.55;
    const f = ph - Math.floor(ph);
    // Sharp overhanging hard cap over recessed soft shale notch
    const step = smoothstep(0.12, 0.28, f) - smoothstep(0.72, 0.88, f);
    const bedHard = 0.5 + 0.5 * snoise2(Math.floor(ph) * 4.7, seed * 0.73, seed + 17);
    return (step - 0.35) * strength * (0.45 + 0.95 * bedHard);
}

/**
 * 1. Stratified Mesa / Butte / Monument Pillar (Monument Valley & Tassili n'Ajjer).
 *    Features conical flared talus skirt, deep vertical joint columns, overhanging
 *    horizontal sandstone ledges, and flat wind-swept caprock top.
 */
export function addStratifiedMesa(mb, cfg)
{
    const {
        x, y, z, rx = 34, rz = 26, height = 82, rotY = 0, seed = 101,
        segsA = 44, segsY = 26, talusFrac = 0.28, talusFlare = 1.68,
        topTaper = 0.72, columnFlutes = 10, fluteDepth = 0.14,
        ledgeStrength = 0.12, ledgeFreq = 9.5, undercut = 0.08,
        flatTop = true, bands, talusCol
    } = cfg;

    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const sink = Math.max(8, height * 0.14);
    const rings = [];

    // Deterministic angular lobes so mesas have jagged blocky polygonal silhouettes
    const lobePhase = snoise2(seed * 0.13, 1.7, seed) * TAU;
    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const wy = y - sink + v * (height + sink);
        // Vertical profile: flared talus -> slight basal wind undercut -> stepped cliff -> caprock lip
        let prof = 1.0;
        if (v < talusFrac)
        {
            const tv = 1 - v / Math.max(0.05, talusFrac);
            prof = 1.0 + (talusFlare - 1.0) * Math.pow(tv, 1.55);
        }
        else
        {
            const cv = (v - talusFrac) / Math.max(0.05, 1 - talusFrac);
            const basalNotch = Math.exp(-Math.pow((cv - 0.14) / 0.11, 2)) * undercut;
            const ledge = strataLedgeFactor(cv, seed, ledgeFreq, ledgeStrength);
            const capLip = smoothstep(0.84, 0.94, cv) * 0.06 - smoothstep(0.95, 1.0, cv) * (flatTop ? 0.09 : 0.35);
            prof = lerp(1.02, topTaper, Math.pow(cv, 0.92)) - basalNotch + ledge + capLip;
        }
        prof = Math.max(0.18, prof);

        const isTalus = v < talusFrac;
        const ring = [];
        for (let ia = 0; ia <= segsA; ia++)
        {
            const a = (ia / segsA) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Blocky angular footprint (low-order facets)
            const macro = 1.0
                + 0.18 * Math.cos(a * 3 + lobePhase)
                + 0.11 * Math.cos(a * 5 - lobePhase * 1.4)
                + 0.16 * (fbm2(ca * 1.35 + seed * 0.03, sa * 1.35 - seed * 0.05, seed, 3) - 0.5);
            // Vertical fracture column seams (sharp recessed cracks like Ref 6)
            const seamRaw = Math.abs(Math.sin(a * columnFlutes * 0.5 + snoise2(ca * 2.2, sa * 2.2, seed + 41) * 1.6));
            const seam = (1 - smoothstep(0.0, 0.22, seamRaw)) * fluteDepth * smoothstep(talusFrac * 0.65, talusFrac + 0.12, v);
            // Angular joint shift per stratum
            const shelfJitter = snoise2(Math.floor(v * ledgeFreq) * 2.3 + ca * 1.9, sa * 1.9, seed + 88) * 0.045 * (1 - (isTalus ? 0.7 : 0));
            const rScale = prof * Math.max(0.35, macro - seam + shelfJitter);
            const lx = ca * rx * rScale;
            const lz = sa * rz * rScale;
            const wx = x + lx * cosR - lz * sinR;
            const wz = z + lx * sinR + lz * cosR;

            const baseC = sampleStrataColor(bands, v * 1.85 + seed * 0.07, seed);
            const talusBlend = 1 - smoothstep(talusFrac * 0.45, talusFrac * 1.12, v);
            let col = talusCol ? mixRgb(baseC, talusCol, talusBlend * 0.88) : baseC;
            // Subtle dark desert varnish inside vertical crack seams
            const crackShade = 1 - (seam / Math.max(0.02, fluteDepth)) * 0.28;
            const ao = clamp((0.62 + 0.38 * smoothstep(0.0, 0.35, v)) * crackShade, 0.42, 1.0);
            ring.push(mb.addVertex(wx, wy, wz, col[0], col[1], col[2], 5, ao, v, 0));
        }
        rings.push(ring);
    }

    for (let iy = 0; iy < segsY; iy++)
    {
        for (let ia = 0; ia < segsA; ia++)
        {
            const a = rings[iy][ia], b = rings[iy][ia + 1];
            const c = rings[iy + 1][ia + 1], d = rings[iy + 1][ia];
            mb.addQuad(a, d, c, b);
        }
    }

    // Caprock top (flat layered or gently domed/stepped)
    const topRing = rings[segsY];
    const capCol = sampleStrataColor(bands, 0.96 + seed * 0.07, seed + 5);
    const centerY = y + height + (flatTop ? 0.8 : rx * 0.14);
    const ci = mb.addVertex(x, centerY, z, capCol[0] * 1.04, capCol[1] * 1.02, capCol[2] * 0.98, 5, 1.0, 1.0, 0);
    for (let ia = 0; ia < segsA; ia++)
    {
        mb.addTri(topRing[ia], ci, topRing[ia + 1]);
    }
}

/**
 * 2. True 3D Swept Natural Sandstone Arch / Canyon Bridge (Refs 2 & 4).
 *    Anchored deep below both abutments; supports asymmetric spans, twin arches,
 *    and ribbed wind-sculpted cross-sections.
 */
export function addNaturalArch(mb, cfg)
{
    const {
        x0, y0, z0, x1, y1, z1, archHeight = 58,
        pierRadius = 17, crownRadiusX = 9.5, crownRadiusY = 7.2,
        segsU = 52, segsV = 22, bowZ = 0, skew = 0,
        seed = 202, bands, ribAmp = 0.14
    } = cfg;

    const dx = x1 - x0, dz = z1 - z0;
    const span = Math.hypot(dx, dz) || 1;
    const fwdX = dx / span, fwdZ = dz / span;
    const sideX = -fwdZ, sideZ = fwdX;
    const rings = [];

    const evalSpine = u =>
    {
        const s = u;
        const archSin = Math.sin(clamp(s, 0, 1) * Math.PI);
        const hCurve = Math.pow(archSin, 0.78);
        const skewOff = Math.sin(s * Math.PI) * (s - 0.5) * skew;
        const bow = Math.sin(s * Math.PI) * bowZ;
        const sink = (1 - smoothstep(0.0, 0.16, Math.min(s, 1 - s))) * 16;
        const px = lerp(x0, x1, s) + sideX * bow + fwdX * skewOff;
        const pz = lerp(z0, z1, s) + sideZ * bow + fwdZ * skewOff;
        const py = lerp(y0, y1, s) - sink + archHeight * hCurve;
        return [px, py, pz, archSin];
    };

    for (let iu = 0; iu <= segsU; iu++)
    {
        const u = iu / segsU;
        const [px, py, pz, archSin] = evalSpine(u);
        const [nx0, ny0, nz0] = evalSpine(clamp(u - 0.015, 0, 1));
        const [nx1, ny1, nz1] = evalSpine(clamp(u + 0.015, 0, 1));
        let tx = nx1 - nx0, ty = ny1 - ny0, tz = nz1 - nz0;
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;

        // Parallel-transport frame anchored to horizontal side vector
        let bx = sideX, by = 0, bz = sideZ;
        let ux = by * tz - bz * ty;
        let uy = bz * tx - bx * tz;
        let uz = bx * ty - by * tx;
        const ul = Math.hypot(ux, uy, uz) || 1;
        ux /= ul; uy /= ul; uz /= ul;
        if (uy < 0) { ux = -ux; uy = -uy; uz = -uz; }
        bx = ty * uz - tz * uy;
        by = tz * ux - tx * uz;
        bz = tx * uy - ty * ux;

        // Thick flared piers tapering gracefully into a dramatic slender wind-carved crown
        const pierBlend = Math.pow(1 - archSin, 1.45);
        const rw = lerp(crownRadiusX, pierRadius * 1.15, pierBlend);
        const rh = lerp(crownRadiusY, pierRadius * 1.45, pierBlend);

        const ring = [];
        for (let iv = 0; iv <= segsV; iv++)
        {
            const a = (iv / segsV) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Flatten top slightly, sharpen angular sandstone facets & concave wind-scoured underside
            const flatTop = sa > 0 ? 1 - 0.14 * Math.pow(sa, 3) : 1 + 0.08 * sa;
            const rib = 1 + ribAmp * Math.cos(a * 4 + u * 6.5 + seed * 0.2)
                          + 0.14 * (noise3(px * 0.045 + ca, py * 0.055 + sa, pz * 0.045, seed) * 2 - 1);
            const lx = ca * rw * rib;
            const ly = sa * rh * flatTop * rib;
            const wx = px + bx * lx + ux * ly;
            const wy = py + by * lx + uy * ly;
            const wz = pz + bz * lx + uz * ly;

            const strataT = (wy * 0.032) + snoise2(wx * 0.015, wz * 0.015, seed + 19) * 0.18;
            const col = sampleStrataColor(bands, strataT, seed);
            // Subtle darker underside concavity AO inside the arch span
            const underAo = sa < 0 ? lerp(0.92, 0.58, -sa * archSin) : 1.0;
            const pierAo = 0.72 + 0.28 * smoothstep(0.0, 0.25, archSin);
            ring.push(mb.addVertex(wx, wy, wz, col[0], col[1], col[2], 5, underAo * pierAo, strataT, 0));
        }
        rings.push(ring);
    }

    for (let iu = 0; iu < segsU; iu++)
    {
        for (let iv = 0; iv < segsV; iv++)
        {
            mb.addQuad(rings[iu][iv], rings[iu + 1][iv], rings[iu + 1][iv + 1], rings[iu][iv + 1]);
        }
    }
}

/**
 * 3. Wind-Eroded Fluted Hoodoo Spire (Ref 9 — Bryce Canyon).
 *    Flared conical base, narrow wind-undercut shale neck, bulbous overhanging caprock.
 */
export function addHoodoo(mb, cfg)
{
    const {
        x, y, z, radius = 5.2, height = 28, seed = 303,
        segsA = 24, segsY = 24, bands, capCol
    } = cfg;
    const sink = Math.max(4, height * 0.15);
    const neckCount = (seed & 1) === 0 ? 2 : 3;
    const rings = [];

    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const wy = y - sink + v * (height + sink);
        // Sculpted stacked-disc totem profile with pinched wind-scoured necks & wide caprock
        let prof = lerp(1.55, 0.52, Math.pow(v, 0.75));
        prof *= 1 + 0.24 * Math.sin(v * TAU * neckCount - 0.9) * smoothstep(0.10, 0.28, v) * (1 - smoothstep(0.76, 0.92, v));
        // Pinched neck right below the cream caprock hat
        prof *= 1 - 0.34 * Math.exp(-Math.pow((v - 0.80) / 0.065, 2));
        // Overhanging mushroom caprock
        prof *= 1 + 0.58 * Math.exp(-Math.pow((v - 0.90) / 0.06, 2));
        prof *= 1 - smoothstep(0.93, 1.0, v) * 0.72;
        prof = Math.max(0.16, prof);

        const ring = [];
        const leanX = Math.sin(v * 2.2 + seed) * radius * 0.14;
        const leanZ = Math.cos(v * 1.9 - seed * 0.7) * radius * 0.14;
        for (let ia = 0; ia <= segsA; ia++)
        {
            const a = (ia / segsA) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            const flute = 1 - 0.16 * Math.pow(0.5 + 0.5 * Math.cos(a * 7 + seed * 1.3), 1.6) * (1 - smoothstep(0.82, 0.94, v));
            const rough = 1 + 0.12 * (snoise2(ca * 2.1 + v * 3.0, sa * 2.1 + seed * 0.2, seed));
            const r = radius * prof * flute * rough;
            const wx = x + leanX + ca * r;
            const wz = z + leanZ + sa * r;
            let col = sampleStrataColor(bands, v * 1.35 + 0.05 * snoise2(ca, sa, seed), seed);
            if (capCol && v > 0.83) col = mixRgb(col, capCol, smoothstep(0.83, 0.91, v));
            const ao = clamp(0.60 + 0.40 * smoothstep(0.0, 0.30, v) - (1 - flute) * 0.9, 0.45, 1.0);
            ring.push(mb.addVertex(wx, wy, wz, col[0], col[1], col[2], 5, ao, v, 0));
        }
        rings.push(ring);
    }
    for (let iy = 0; iy < segsY; iy++)
        for (let ia = 0; ia < segsA; ia++)
            mb.addQuad(rings[iy][ia], rings[iy + 1][ia], rings[iy + 1][ia + 1], rings[iy][ia + 1]);

    const top = rings[segsY];
    const tc = capCol || bands[bands.length - 1];
    const ci = mb.addVertex(x, y + height + radius * 0.18, z, tc[0] * 1.05, tc[1] * 1.04, tc[2], 5, 1.0, 1.0, 0);
    for (let ia = 0; ia < segsA; ia++) mb.addTri(top[ia], ci, top[ia + 1]);
}

/**
 * 4. Steeply Tilted Stratified Flatiron / Hogback Slab (Ref 8 — Colorado Red Rocks).
 */
export function addFlatironSlab(mb, cfg)
{
    const {
        x, y, z, width = 56, thickness = 24, length = 92,
        tiltRad = 0.72, rotY = 0, seed = 404,
        segsA = 36, segsY = 24, bands
    } = cfg;
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const cosT = Math.cos(tiltRad), sinT = Math.sin(tiltRad);
    const sink = 16;
    const rings = [];

    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const axial = -sink + v * (length + sink);
        // Taper upward into a dramatic prow/nose with stepped bedding ledges
        const wTaper = lerp(1.18, 0.36, Math.pow(v, 1.15));
        const tTaper = lerp(1.22, 0.28, Math.pow(v, 1.35));
        const ledge = strataLedgeFactor(v, seed, 13, 0.11);
        const ring = [];
        for (let ia = 0; ia <= segsA; ia++)
        {
            const a = (ia / segsA) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Flatten the dip-slope face (+sa) into a sheared sedimentary slab plane
            const sqC = Math.sign(ca) * Math.pow(Math.abs(ca), 0.68);
            const sqS = sa > 0 ? Math.pow(sa, 0.55) * 0.78 : -Math.pow(-sa, 0.62) * 1.08;
            const jag = 1 + 0.13 * snoise2(ca * 2.5 + seed * 0.1, v * 4.5, seed)
                          + 0.08 * snoise2(sa * 4.0, axial * 0.12, seed + 53);
            const lx = sqC * (width * 0.5) * wTaper * jag;
            const lz0 = sqS * (thickness * 0.5) * tTaper * (1 + ledge) * jag;
            // Tilt slab forward around local X axis
            const ly = axial * cosT - lz0 * sinT;
            const lz = axial * sinT + lz0 * cosT;
            const wx = x + lx * cosR - lz * sinR;
            const wz = z + lx * sinR + lz * cosR;
            const wy = y + ly;

            // Bedding bands run parallel to the tilted slab plane!
            const strataT = (lz0 / Math.max(4, thickness)) * 2.4 + v * 0.35 + seed * 0.11;
            const col = sampleStrataColor(bands, strataT, seed);
            const ao = clamp(0.62 + 0.38 * smoothstep(0.0, 0.35, v) - (sa < -0.5 ? 0.14 : 0), 0.44, 1.0);
            ring.push(mb.addVertex(wx, wy, wz, col[0], col[1], col[2], 5, ao, strataT, 0));
        }
        rings.push(ring);
    }
    for (let iy = 0; iy < segsY; iy++)
        for (let ia = 0; ia < segsA; ia++)
            mb.addQuad(rings[iy][ia], rings[iy + 1][ia], rings[iy + 1][ia + 1], rings[iy][ia + 1]);

    const top = rings[segsY];
    const tc = sampleStrataColor(bands, 0.85, seed);
    const tipY = y + (length + 2.5) * cosT;
    const tipLz = (length + 2.5) * sinT;
    const ci = mb.addVertex(x - tipLz * sinR, tipY, z + tipLz * cosR, tc[0], tc[1], tc[2], 5, 1.0, 1.0, 0);
    for (let ia = 0; ia < segsA; ia++) mb.addTri(top[ia], ci, top[ia + 1]);
}

/**
 * 5. Razor-Sharp Angular Tilted Knife-Edge Spire Fin (Ref 10).
 */
export function addKnifeFin(mb, cfg)
{
    const {
        x, y, z, width = 32, thickness = 11, height = 78,
        tiltX = 0.28, tiltZ = 0.12, rotY = 0, seed = 505,
        segsA = 20, segsY = 18, bands
    } = cfg;
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const sink = 14;
    const rings = [];

    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const h = -sink + v * (height + sink);
        // Dramatic sharp pyramidal blade taper
        const wS = lerp(1.25, 0.04, Math.pow(v, 1.05));
        const tS = lerp(1.20, 0.03, Math.pow(v, 1.25));
        const ring = [];
        for (let ia = 0; ia <= segsA; ia++)
        {
            const a = (ia / segsA) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Diamond/rhombic faceted blade cross-section
            const dC = Math.sign(ca) * Math.pow(Math.abs(ca), 1.35);
            const dS = Math.sign(sa) * Math.pow(Math.abs(sa), 1.15);
            const facet = 1 + 0.18 * snoise2(Math.floor(ia / 3) * 2.1 + seed, Math.floor(v * 6) * 1.9, seed);
            const lx = dC * (width * 0.5) * wS * facet + h * tiltX;
            const lz = dS * (thickness * 0.5) * tS * facet + h * tiltZ;
            const wx = x + lx * cosR - lz * sinR;
            const wz = z + lx * sinR + lz * cosR;
            const col = sampleStrataColor(bands, v * 1.4 + dC * 0.25 + seed * 0.09, seed);
            const ao = clamp(0.58 + 0.42 * smoothstep(0.0, 0.35, v), 0.45, 1.0);
            ring.push(mb.addVertex(wx, y + h, wz, col[0], col[1], col[2], 5, ao, v, 0));
        }
        rings.push(ring);
    }
    for (let iy = 0; iy < segsY; iy++)
        for (let ia = 0; ia < segsA; ia++)
            mb.addQuad(rings[iy][ia], rings[iy + 1][ia], rings[iy + 1][ia + 1], rings[iy][ia + 1]);

    const top = rings[segsY];
    const tc = bands[0];
    const tx = height * tiltX, tz = height * tiltZ;
    const ci = mb.addVertex(x + tx * cosR - tz * sinR, y + height + 1.5, z + tx * sinR + tz * cosR, tc[0], tc[1], tc[2], 5, 1.0, 1.0, 0);
    for (let ia = 0; ia < segsA; ia++) mb.addTri(top[ia], ci, top[ia + 1]);
}

/**
 * 6. Monolithic Navajo Sandstone Buttress Dome (Ref 7).
 *    Sheer rounded dome with conchoidal spall facets & recessed vertical dihedral seams.
 */
export function addButtressDome(mb, cfg)
{
    const {
        x, y, z, rx = 74, rz = 62, height = 132, rotY = 0, seed = 606,
        segsA = 52, segsY = 30, bands
    } = cfg;
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const sink = 18;
    const rings = [];

    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const wy = y - sink + v * (height + sink);
        // Steep sheer lower 68%, bold rounded sandstone dome upper 32%
        const prof = v < 0.64
            ? lerp(1.18, 0.90, v / 0.64) + 0.04 * Math.sin(v * 22)
            : 0.90 * Math.pow(Math.max(0.02, Math.cos(((v - 0.64) / 0.36) * Math.PI * 0.48)), 0.72);
        const ring = [];
        for (let ia = 0; ia <= segsA; ia++)
        {
            const a = (ia / segsA) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Bold recessed dihedral seams & conchoidal exfoliation spall plates
            const dihedral = (1 - smoothstep(0.0, 0.16, Math.abs(Math.sin(a * 4 + seed * 0.4)))) * 0.12 * (1 - smoothstep(0.68, 0.95, v));
            const spall = 0.09 * (fbm2(ca * 1.9 + v * 1.4, sa * 1.9 - v * 1.1, seed, 3) - 0.5);
            const lobe = 1 + 0.14 * Math.cos(a * 2 + seed) + 0.09 * Math.cos(a * 3 - seed * 0.6);
            const rs = prof * (lobe - dihedral + spall);
            const lx = ca * rx * rs;
            const lz = sa * rz * rs;
            const wx = x + lx * cosR - lz * sinR;
            const wz = z + lx * sinR + lz * cosR;
            const strataT = v * 0.95 + 0.12 * Math.sin(a * 2 + v * 4) + spall;
            const col = sampleStrataColor(bands, strataT, seed);
            const ao = clamp((0.68 + 0.32 * smoothstep(0.0, 0.3, v)) * (1 - dihedral * 2.2), 0.44, 1.0);
            ring.push(mb.addVertex(wx, wy, wz, col[0], col[1], col[2], 5, ao, strataT, 0));
        }
        rings.push(ring);
    }
    for (let iy = 0; iy < segsY; iy++)
        for (let ia = 0; ia < segsA; ia++)
            mb.addQuad(rings[iy][ia], rings[iy + 1][ia], rings[iy + 1][ia + 1], rings[iy][ia + 1]);

    const top = rings[segsY];
    const tc = sampleStrataColor(bands, 0.95, seed);
    const ci = mb.addVertex(x, y + height + 3.5, z, tc[0] * 1.05, tc[1] * 1.03, tc[2], 5, 1.0, 1.0, 0);
    for (let ia = 0; ia < segsA; ia++) mb.addTri(top[ia], ci, top[ia + 1]);
}

/**
 * 7. Curved Overhanging Slot-Canyon Wall Block (Ref 2).
 *    Builds a thick stratified cliff volume whose inner face genuinely leans
 *    outward over the canyon floor with bold stepped horizontal shelves.
 */
export function addOverhangCliff(mb, cfg)
{
    const {
        x, y, z, length = 75, depth = 36, height = 88, rotY = 0,
        overhangM = 16, curve = 0.25, seed = 707,
        segsX = 28, segsY = 22, bands
    } = cfg;
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const toW = (lx, ly, lz) => [x + lx * cosR - lz * sinR, y + ly, z + lx * sinR + lz * cosR];
    const sink = 16;

    // Front (+Z) overhanging face & back (-Z) tapering into terrain
    const front = [], back = [];
    for (let iy = 0; iy <= segsY; iy++)
    {
        const v = iy / segsY;
        const ly = -sink + v * (height + sink);
        // Sculpted slot-canyon alcove belly curving outward overhead
        const lean = overhangM * Math.sin(smoothstep(0.10, 0.88, v) * Math.PI * 0.72)
                   + strataLedgeFactor(v, seed, 11.5, 5.2);
        const fRow = [], bRow = [];
        for (let ix = 0; ix <= segsX; ix++)
        {
            const u = ix / segsX;
            const s = (u - 0.5) * 2;
            const endRound = 1 - Math.pow(Math.abs(s), 4.0);
            const lx = s * length * 0.5;
            const archBend = -s * s * length * curve * 0.35;
            const wave = snoise2(u * 4.5 + seed * 0.1, v * 3.2, seed) * 4.8;
            const lzFront = archBend + (lean + wave) * (0.25 + 0.75 * endRound);
            const lzBack = archBend - depth * (1.15 - 0.35 * v) * (0.45 + 0.55 * endRound);
            const col = sampleStrataColor(bands, v * 1.9 + u * 0.12 + seed * 0.05, seed);
            const aoFront = clamp(0.48 + 0.52 * smoothstep(0.0, 0.55, v) - Math.max(0, -strataLedgeFactor(v, seed, 11.5, 1.0)) * 0.25, 0.38, 1.0);
            const wf = toW(lx, ly, lzFront);
            const wb = toW(lx, ly, lzBack);
            fRow.push(mb.addVertex(wf[0], wf[1], wf[2], col[0], col[1], col[2], 5, aoFront, v, 0));
            bRow.push(mb.addVertex(wb[0], wb[1], wb[2], col[0] * 0.94, col[1] * 0.94, col[2] * 0.94, 5, 0.85, v, 0));
        }
        front.push(fRow);
        back.push(bRow);
    }
    for (let iy = 0; iy < segsY; iy++)
    {
        for (let ix = 0; ix < segsX; ix++)
        {
            mb.addQuad(front[iy][ix], front[iy][ix + 1], front[iy + 1][ix + 1], front[iy + 1][ix]);
            mb.addQuad(back[iy][ix + 1], back[iy][ix], back[iy + 1][ix], back[iy + 1][ix + 1]);
        }
        // Close left & right ends
        mb.addQuad(back[iy][0], front[iy][0], front[iy + 1][0], back[iy + 1][0]);
        mb.addQuad(front[iy][segsX], back[iy][segsX], back[iy + 1][segsX], front[iy + 1][segsX]);
    }
    // Close flat top shelf
    for (let ix = 0; ix < segsX; ix++)
    {
        mb.addQuad(front[segsY][ix], front[segsY][ix + 1], back[segsY][ix + 1], back[segsY][ix]);
    }
}

/**
 * 8. Faceted Angular Boulder / Split Granite Corestone / Fallen Slab (Refs 1, 3, 6, 8).
 */
export function addBoulder(mb, cfg)
{
    const {
        x, y, z, rx = 4, ry = 3, rz = 3.5,
        rotX = 0, rotY = 0, rotZ = 0,
        style = 'angular', // 'angular' | 'granite' | 'slab'
        detail = 1, seed = 808, col = [0.68, 0.36, 0.24]
    } = cfg;
    const segU = detail >= 2 ? 14 : 10;
    const segV = detail >= 2 ? 10 : 7;
    const rng = createRng(seed);
    // 3–5 random fracture cleavage planes for crisp natural angular rock faces
    const planes = [];
    const pCount = style === 'granite' ? 2 : (style === 'slab' ? 4 : 5);
    for (let i = 0; i < pCount; i++)
    {
        let px = rng.signed(), py = rng.range(-0.3, 1.0), pz = rng.signed();
        const l = Math.hypot(px, py, pz) || 1;
        planes.push([px / l, py / l, pz / l, rng.range(0.68, 0.94)]);
    }

    const cY = Math.cos(rotY), sY = Math.sin(rotY);
    const cX = Math.cos(rotX), sX = Math.sin(rotX);
    const cZ = Math.cos(rotZ), sZ = Math.sin(rotZ);
    const sink = ry * 0.34;
    const rings = [];

    for (let iv = 0; iv <= segV; iv++)
    {
        const phi = (iv / segV) * Math.PI;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        const ring = [];
        for (let iu = 0; iu <= segU; iu++)
        {
            const th = (iu / segU) * TAU;
            let dx = sp * Math.cos(th), dy = cp, dz = sp * Math.sin(th);
            const n = noise3(dx * 1.9 + seed * 0.1, dy * 1.9, dz * 1.9 - seed * 0.1, seed) * 2 - 1;
            let rad = 1 + n * (style === 'granite' ? 0.16 : 0.24);
            if (style === 'slab') dy *= 0.42;
            // Flatten against fracture planes
            for (const p of planes)
            {
                const d = (dx * p[0] + dy * p[1] + dz * p[2]) * rad;
                if (d > p[3]) rad *= p[3] / d;
            }
            if (style === 'granite' && dy < -0.35) dy = lerp(dy, -0.35, 0.45);
            let lx = dx * rx * rad, ly = dy * ry * rad, lz = dz * rz * rad;
            // Rotate Z -> X -> Y
            let x1 = lx * cZ - ly * sZ, y1 = lx * sZ + ly * cZ;
            let y2 = y1 * cX - lz * sX, z2 = y1 * sX + lz * cX;
            let x3 = x1 * cY - z2 * sY, z3 = x1 * sY + z2 * cY;
            const shade = clamp(0.82 + 0.18 * (dy * 0.5 + 0.5) + n * 0.06, 0.62, 1.08);
            const ao = clamp(0.62 + 0.38 * smoothstep(-0.6, 0.25, dy), 0.5, 1.0);
            ring.push(mb.addVertex(x + x3, y - sink + y2, z + z3, col[0] * shade, col[1] * shade, col[2] * shade, 5, ao, 0.5, 0));
        }
        rings.push(ring);
    }
    for (let iv = 0; iv < segV; iv++)
        for (let iu = 0; iu < segU; iu++)
            mb.addQuad(rings[iv][iu], rings[iv][iu + 1], rings[iv + 1][iu + 1], rings[iv + 1][iu]);
}

/**
 * 9. Oasis Date Palm (Refs 2 & 10) — flat-shaded curved trunk + arching pinnate fronds.
 */
export function addDesertPalm(mb, x, y, z, height = 13, seed = 909)
{
    const rng = createRng(seed);
    const leanAng = rng.range(0, TAU);
    const leanAmt = rng.range(1.2, 3.6);
    const segs = 9, sides = 6;
    const trunkCol = [0.42, 0.29, 0.20];
    const rings = [];
    let topX = x, topY = y, topZ = z;

    for (let i = 0; i <= segs; i++)
    {
        const t = i / segs;
        const bend = t * t * leanAmt;
        const cx = x + Math.cos(leanAng) * bend;
        const cz = z + Math.sin(leanAng) * bend;
        const cy = y - 0.8 + t * (height + 0.8);
        topX = cx; topY = cy; topZ = cz;
        const r = lerp(0.55, 0.24, t) * (1 + (i % 2) * 0.08);
        const ring = [];
        for (let s = 0; s <= sides; s++)
        {
            const a = (s / sides) * TAU;
            const c = i % 2 === 0 ? 1.0 : 0.86;
            ring.push(mb.addVertex(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r, trunkCol[0] * c, trunkCol[1] * c, trunkCol[2] * c, 4, 0.7 + 0.3 * t, 0, 0));
        }
        rings.push(ring);
    }
    for (let i = 0; i < segs; i++)
        for (let s = 0; s < sides; s++)
            mb.addQuad(rings[i][s], rings[i + 1][s], rings[i + 1][s + 1], rings[i][s + 1]);

    // Arching fronds (2 tiers)
    const frondCount = 11;
    const leafA = [0.19, 0.43, 0.20], leafB = [0.30, 0.56, 0.24];
    for (let f = 0; f < frondCount; f++)
    {
        const a = (f / frondCount) * TAU + rng.range(-0.18, 0.18);
        const tier = f % 2;
        const len = height * rng.range(tier ? 0.36 : 0.46, tier ? 0.46 : 0.58);
        const rise = tier ? 0.72 : 0.42;
        const droop = tier ? 0.85 : 1.15;
        const dx = Math.cos(a), dz = Math.sin(a);
        const sx = -dz, sz = dx;
        const fc = mixRgb(leafA, leafB, rng.float());
        const fSegs = 5;
        let prevL = -1, prevM = -1, prevR = -1;
        for (let k = 0; k <= fSegs; k++)
        {
            const u = k / fSegs;
            const px = topX + dx * len * u;
            const pz = topZ + dz * len * u;
            const py = topY + len * (rise * u - droop * u * u * 0.65);
            const w = Math.sin(u * Math.PI) * len * 0.22;
            const drop = w * 0.32;
            const br = 0.85 + 0.22 * u;
            const iM = mb.addVertex(px, py, pz, fc[0] * br * 1.05, fc[1] * br * 1.05, fc[2] * br, 4, 0.85 + 0.15 * u, 0, 0);
            const iL = mb.addVertex(px - sx * w, py - drop, pz - sz * w, fc[0] * br, fc[1] * br, fc[2] * br, 4, 0.82, 0, 0);
            const iR = mb.addVertex(px + sx * w, py - drop, pz + sz * w, fc[0] * br * 0.92, fc[1] * br * 0.92, fc[2] * br * 0.92, 4, 0.82, 0, 0);
            if (k > 0)
            {
                mb.addQuad(prevL, iL, iM, prevM);
                mb.addQuad(prevM, iM, iR, prevR);
                // Double-sided for backlit fronds from below
                mb.addQuad(prevM, iM, iL, prevL);
                mb.addQuad(prevR, iR, iM, prevM);
            }
            prevL = iL; prevM = iM; prevR = iR;
        }
    }
}

/**
 * 10. Windswept Desert Pine / Juniper (Ref 8).
 */
export function addDesertPine(mb, x, y, z, height = 10, seed = 919)
{
    const rng = createRng(seed);
    const trunk = [0.34, 0.24, 0.18];
    const sides = 5, r0 = height * 0.048, r1 = height * 0.015;
    const leanX = rng.signed() * height * 0.18, leanZ = rng.signed() * height * 0.18;
    const bRing = [], tRing = [];
    for (let s = 0; s <= sides; s++)
    {
        const a = (s / sides) * TAU;
        bRing.push(mb.addVertex(x + Math.cos(a) * r0, y - 0.8, z + Math.sin(a) * r0, trunk[0], trunk[1], trunk[2], 4, 0.65, 0, 0));
        tRing.push(mb.addVertex(x + leanX + Math.cos(a) * r1, y + height * 0.78, z + leanZ + Math.sin(a) * r1, trunk[0], trunk[1], trunk[2], 4, 0.85, 0, 0));
    }
    for (let s = 0; s < sides; s++) mb.addQuad(bRing[s], bRing[s + 1], tRing[s + 1], tRing[s]);

    const cCol = [0.21, 0.34, 0.18];
    for (let k = 0; k < 3; k++)
    {
        const t = 0.56 + k * 0.20;
        addBoulder(mb, {
            x: x + leanX * t + rng.signed() * height * 0.16,
            y: y + height * t,
            z: z + leanZ * t + rng.signed() * height * 0.16,
            rx: height * lerp(0.32, 0.18, k / 2),
            ry: height * lerp(0.16, 0.12, k / 2),
            rz: height * lerp(0.28, 0.16, k / 2),
            rotY: rng.range(0, TAU),
            style: 'angular', detail: 1, seed: seed + k * 31,
            col: [cCol[0] * (0.9 + k * 0.08), cCol[1] * (0.9 + k * 0.08), cCol[2]]
        });
    }
}

/**
 * 11. Desert Sage Scrub Bush or Golden Marram Grass Tuft (Refs 1, 3, 11).
 */
export function addScrubTuft(mb, x, y, z, scale = 1.6, col = [0.36, 0.42, 0.27], seed = 929)
{
    const rng = createRng(seed);
    const blades = 5;
    for (let i = 0; i < blades; i++)
    {
        const a = (i / blades) * TAU + rng.range(-0.3, 0.3);
        const h = scale * rng.range(0.65, 1.25);
        const w = scale * rng.range(0.36, 0.62);
        const tilt = scale * rng.range(0.22, 0.58);
        const dx = Math.cos(a), dz = Math.sin(a);
        const sx = -dz * w * 0.5, sz = dx * w * 0.5;
        const br = rng.range(0.84, 1.12);
        const i0 = mb.addVertex(x - sx, y - 0.2, z - sz, col[0] * 0.72 * br, col[1] * 0.72 * br, col[2] * 0.72 * br, 4, 0.62, 0, 0);
        const i1 = mb.addVertex(x + sx, y - 0.2, z + sz, col[0] * 0.72 * br, col[1] * 0.72 * br, col[2] * 0.72 * br, 4, 0.62, 0, 0);
        const i2 = mb.addVertex(x + dx * tilt, y + h, z + dz * tilt, col[0] * br, col[1] * br, col[2] * br, 4, 0.96, 0, 0);
        mb.addTri(i0, i1, i2);
        mb.addTri(i1, i0, i2);
    }
}

/**
 * 12. Hanging Cliff Vines (Ref 2 — Slot Canyon Oasis).
 */
export function addHangingVine(mb, x, y, z, length = 18, seed = 939)
{
    const rng = createRng(seed);
    const segs = 6;
    const col = [0.22, 0.44, 0.19];
    const a = rng.range(0, TAU);
    const sx = Math.cos(a) * 0.48, sz = Math.sin(a) * 0.48;
    let pL = -1, pR = -1;
    for (let i = 0; i <= segs; i++)
    {
        const t = i / segs;
        const sway = Math.sin(t * 4.5 + seed) * 0.75 * t;
        const w = lerp(1.0, 0.18, t);
        const br = 0.85 + 0.22 * (1 - t);
        const iL = mb.addVertex(x + sway - sx * w, y - length * t, z - sz * w, col[0] * br, col[1] * br, col[2] * br, 4, 0.85, 0, 0);
        const iR = mb.addVertex(x + sway + sx * w, y - length * t, z + sz * w, col[0] * br, col[1] * br, col[2] * br, 4, 0.85, 0, 0);
        if (i > 0)
        {
            mb.addQuad(pL, pR, iR, iL);
            mb.addQuad(pR, pL, iL, iR);
        }
        pL = iL; pR = iR;
    }
}

/**
 * 13. Stacked Flat Sandstone Trail Step / Cairn (Ref 9).
 */
export function addStoneBox(mb, x, y, z, wx, wy, wz, rotY, col)
{
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const hx = wx * 0.5, hy = wy * 0.5, hz = wz * 0.5;
    const corners = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz],
        [-hx,  hy, -hz], [hx,  hy, -hz], [hx,  hy, hz], [-hx,  hy, hz]
    ].map(([lx, ly, lz]) => mb.addVertex(x + lx * c - lz * s, y + ly, z + lx * s + lz * c, col[0], col[1], col[2], 5, ly > 0 ? 0.98 : 0.65, 0, 0));
    mb.addQuad(corners[4], corners[5], corners[6], corners[7]); // top
    mb.addQuad(corners[0], corners[1], corners[5], corners[4]);
    mb.addQuad(corners[1], corners[2], corners[6], corners[5]);
    mb.addQuad(corners[2], corners[3], corners[7], corners[6]);
    mb.addQuad(corners[3], corners[0], corners[4], corners[7]);
}
