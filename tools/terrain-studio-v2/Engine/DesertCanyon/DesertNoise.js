/**
 * Deterministic seeded PRNG, 2D/3D procedural noise, math helpers,
 * polyline/spline distance queries, and organic radial falloff masks
 * for the Frontier Procedural Desert Rocky Canyon Landscapes.
 */

export const TAU = Math.PI * 2;
export const DEG2RAD = Math.PI / 180;

export function clamp(v, lo, hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

export function lerp(a, b, t)
{
    return a + (b - a) * t;
}

export function smoothstep(e0, e1, x)
{
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
}

export function smootherstep(e0, e1, x)
{
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
}

export function smin(a, b, k)
{
    if (k <= 1e-6) return a < b ? a : b;
    const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
    return lerp(b, a, h) - k * h * (1 - h);
}

export function smax(a, b, k)
{
    return -smin(-a, -b, k);
}

export function createRng(seed)
{
    let a = (seed | 0) ^ 0x9e3779b9;
    const next = () =>
    {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        float: next,
        range: (lo, hi) => lo + (hi - lo) * next(),
        signed: () => next() * 2 - 1,
        int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
        pick: arr => arr[Math.floor(next() * arr.length)]
    };
}

export function hash2(ix, iz, seed = 0)
{
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function hash3(ix, iy, iz, seed = 0)
{
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(iz | 0, 2147483647) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x, z, seed = 0)
{
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed);
    const b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed);
    const d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function snoise2(x, z, seed = 0)
{
    return noise2(x, z, seed) * 2 - 1;
}

export function noise3(x, y, z, seed = 0)
{
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);
    const n000 = hash3(ix, iy, iz, seed);
    const n100 = hash3(ix + 1, iy, iz, seed);
    const n010 = hash3(ix, iy + 1, iz, seed);
    const n110 = hash3(ix + 1, iy + 1, iz, seed);
    const n001 = hash3(ix, iy, iz + 1, seed);
    const n101 = hash3(ix + 1, iy, iz + 1, seed);
    const n011 = hash3(ix, iy + 1, iz + 1, seed);
    const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);
    const nx00 = n000 + (n100 - n000) * ux;
    const nx10 = n010 + (n110 - n010) * ux;
    const nx01 = n001 + (n101 - n001) * ux;
    const nx11 = n011 + (n111 - n011) * ux;
    const nxy0 = nx00 + (nx10 - nx00) * uy;
    const nxy1 = nx01 + (nx11 - nx01) * uy;
    return nxy0 + (nxy1 - nxy0) * uz;
}

export function fbm2(x, z, seed = 0, octaves = 4, lacunarity = 2.04, gain = 0.5)
{
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++)
    {
        // Slight rotation breaks grid alignment
        const rx = x * freq * 0.8 + z * freq * 0.6;
        const rz = -x * freq * 0.6 + z * freq * 0.8;
        sum += amp * noise2(rx, rz, seed + i * 97);
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
    }
    return sum / (norm || 1);
}

export function ridged2(x, z, seed = 0, octaves = 4, lacunarity = 2.1, gain = 0.52)
{
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++)
    {
        const rx = x * freq * 0.8 - z * freq * 0.6;
        const rz = x * freq * 0.6 + z * freq * 0.8;
        const n = 1 - Math.abs(noise2(rx, rz, seed + i * 131) * 2 - 1);
        sum += amp * n * n;
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
    }
    return sum / (norm || 1);
}

export function billow2(x, z, seed = 0, octaves = 3)
{
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++)
    {
        const n = Math.abs(noise2(x * freq, z * freq, seed + i * 73) * 2 - 1);
        sum += amp * n;
        norm += amp;
        freq *= 2.02;
        amp *= 0.5;
    }
    return sum / (norm || 1);
}

/**
 * Asymmetric sharp-crested aeolian dune wave (0 in trough, 1 at razor brink).
 * `asym` ~ 0.68..0.78 produces gentle windward stoss & steep lee slipface.
 */
export function duneWave(phase, asym = 0.72)
{
    const f = phase - Math.floor(phase);
    if (f < asym)
    {
        const u = f / asym;
        return Math.pow(u, 0.82);
    }
    const u = (f - asym) / (1 - asym);
    return 1 - Math.pow(u, 0.72);
}

/**
 * Organic domain-warped radial falloff:
 * returns 1.0 inside `innerR`, smoothly tapering to 0.0 at `outerR`
 * with zero harsh square corners or cut-out slab edges.
 */
export function organicFalloff(x, z, seed, innerR = 300, outerR = 520, warpAmp = 58)
{
    const ang = Math.atan2(z, x);
    const w = (fbm2(Math.cos(ang) * 1.45 + 3.1, Math.sin(ang) * 1.45 - 2.3, seed + 911, 3) - 0.5) * 2 * warpAmp;
    const r = Math.hypot(x, z) + w;
    return 1 - smootherstep(innerR, outerR, r);
}

/**
 * Builds a densely sampled polyline from Catmull-Rom 2D control points `[x, z, width?]`.
 */
export function sampleSpline2D(pts, segsPerSpan = 16)
{
    const out = [];
    const n = pts.length;
    if (n < 2) return out;
    let totalLen = 0;
    for (let i = 0; i < n - 1; i++)
    {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(n - 1, i + 2)];
        const steps = i === n - 2 ? segsPerSpan + 1 : segsPerSpan;
        for (let s = 0; s < steps; s++)
        {
            const t = s / segsPerSpan;
            const t2 = t * t;
            const t3 = t2 * t;
            const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
            const x = cr(p0[0], p1[0], p2[0], p3[0]);
            const z = cr(p0[1], p1[1], p2[1], p3[1]);
            const w = cr(p0[2] ?? 10, p1[2] ?? 10, p2[2] ?? 10, p3[2] ?? 10);
            const e = cr(p0[3] ?? 0, p1[3] ?? 0, p2[3] ?? 0, p3[3] ?? 0);
            if (out.length > 0)
            {
                const prev = out[out.length - 1];
                totalLen += Math.hypot(x - prev.x, z - prev.z);
            }
            out.push({ x, z, w: Math.max(1, w), e, s: totalLen, t: 0, tx: 1, tz: 0 });
        }
    }
    const invLen = totalLen > 1e-4 ? 1 / totalLen : 0;
    for (let i = 0; i < out.length; i++)
    {
        out[i].t = out[i].s * invLen;
        const a = out[Math.max(0, i - 1)];
        const b = out[Math.min(out.length - 1, i + 1)];
        const dx = b.x - a.x, dz = b.z - a.z;
        const l = Math.hypot(dx, dz) || 1;
        out[i].tx = dx / l;
        out[i].tz = dz / l;
    }
    return out;
}

/**
 * Fast closest-point query on a sampled polyline (returns dist, signedDist, t, w, e, cx, cz).
 */
export function queryPolyline2D(poly, x, z, out = null)
{
    let bestD2 = 1e18;
    let bestT = 0, bestW = 10, bestE = 0, bestSide = 1, bestX = 0, bestZ = 0, bestTx = 1, bestTz = 0;
    for (let i = 0; i < poly.length - 1; i++)
    {
        const a = poly[i];
        const b = poly[i + 1];
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const ab2 = abx * abx + abz * abz || 1e-8;
        const u = clamp(((x - a.x) * abx + (z - a.z) * abz) / ab2, 0, 1);
        const cx = a.x + abx * u;
        const cz = a.z + abz * u;
        const dx = x - cx;
        const dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2)
        {
            bestD2 = d2;
            bestT = a.t + (b.t - a.t) * u;
            bestW = a.w + (b.w - a.w) * u;
            bestE = a.e + (b.e - a.e) * u;
            bestSide = (abx * dz - abz * dx) >= 0 ? 1 : -1;
            bestX = cx; bestZ = cz;
            bestTx = a.tx; bestTz = a.tz;
        }
    }
    const dist = Math.sqrt(bestD2);
    if (out)
    {
        out.dist = dist; out.signed = dist * bestSide; out.t = bestT;
        out.w = bestW; out.e = bestE; out.cx = bestX; out.cz = bestZ;
        out.tx = bestTx; out.tz = bestTz;
        return out;
    }
    return { dist, signed: dist * bestSide, t: bestT, w: bestW, e: bestE, cx: bestX, cz: bestZ, tx: bestTx, tz: bestTz };
}

export function hexRgb(hex)
{
    const n = parseInt(hex.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mixRgb(a, b, t)
{
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
