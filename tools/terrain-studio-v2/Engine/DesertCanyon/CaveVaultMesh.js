/*==========================================================================================================================================
  CaveVaultMesh.js — Procedural True-3D Stratified Cave Vaults, Skylight Sea-Arches & Waterfall Bridges
  ------------------------------------------------------------------------------------------------------------------------------------------
  Heightfields + vector displacement cannot hold an enclosed overhead ceiling with open sky/water underneath. This module generates solid,
  thick, jagged, double-shelled (outer stratified roof + deeply shadowed cavern underside + flared lips) 3D sandstone arch & cave-tunnel
  meshes fused cleanly onto the canyon cliff rims, using the exact same vertex layout (`positions`, `normals`, `colors`, `indices`, `bounds`)
  as `ROCK2_VERT` / `ROCK2_FRAG` in `DesertCanyonViewerApp.js`.
==========================================================================================================================================*/

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function smoothstep(e0, e1, x)
{
    const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

function hash3(ix, iy, iz, seed)
{
    let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(iz | 0, 2147483647) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise3(x, y, z, seed)
{
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);
    const n000 = hash3(ix, iy, iz, seed),     n100 = hash3(ix + 1, iy, iz, seed);
    const n010 = hash3(ix, iy + 1, iz, seed), n110 = hash3(ix + 1, iy + 1, iz, seed);
    const n001 = hash3(ix, iy, iz + 1, seed), n101 = hash3(ix + 1, iy, iz + 1, seed);
    const n011 = hash3(ix, iy + 1, iz + 1, seed), n111 = hash3(ix + 1, iy + 1, iz + 1, seed);
    const x00 = n000 + (n100 - n000) * ux, x10 = n010 + (n110 - n010) * ux;
    const x01 = n001 + (n101 - n001) * ux, x11 = n011 + (n111 - n011) * ux;
    return (x00 + (x10 - x00) * uy) * (1 - uz) + (x01 + (x11 - x01) * uy) * uz;
}

function fbm3(x, y, z, seed)
{
    return vnoise3(x, y, z, seed) * 0.56
        + vnoise3(x * 2.09 + 7.1, y * 2.03 - 4.3, z * 2.11 + 11.7, seed + 37) * 0.29
        + vnoise3(x * 4.21 - 13.4, y * 4.13 + 9.2, z * 4.07 - 5.9, seed + 91) * 0.15;
}

function sampleSpine(pts, t)
{
    const n = pts.length;
    if (n === 1) return { x: pts[0][0], z: pts[0][1], tx: 1, tz: 0 };
    const u = clamp(t, 0, 1) * (n - 1);
    const i1 = Math.min(n - 2, Math.floor(u));
    const f = u - i1;
    const p0 = pts[Math.max(0, i1 - 1)];
    const p1 = pts[i1];
    const p2 = pts[Math.min(n - 1, i1 + 1)];
    const p3 = pts[Math.min(n - 1, i1 + 2)];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    const crd = (a, b, c, d) => 0.5 * ((-a + c) + 2 * (2 * a - 5 * b + 4 * c - d) * f + 3 * (-a + 3 * b - 3 * c + d) * f * f);
    const x = cr(p0[0], p1[0], p2[0], p3[0]);
    const z = cr(p0[1], p1[1], p2[1], p3[1]);
    let tx = crd(p0[0], p1[0], p2[0], p3[0]);
    let tz = crd(p0[1], p1[1], p2[1], p3[1]);
    const len = Math.hypot(tx, tz) || 1;
    return { x, z, tx: tx / len, tz: tz / len };
}

/**
 * Builds a thick, stratified, organic 3D arch or cave-vault shell swept along `spine` (`[[x,z], ...]`).
 * Optional `skylights`: `[{ u: 0.35, v: 0.0, ru: 0.14, rv: 0.28 }]` punches open jagged natural sea-cave
 * skylight oculus holes through the ceiling (inspired by coastal sea-cave & double-arch reference).
 * Optional `closeEnd`: seals the far end (`u = 1`) as a dark recessed cavern wall.
 */
export function buildCaveVaultMesh(spec)
{
    const {
        spine,
        halfSpan = 56,          // Inner tunnel half-width at waterline
        halfSpanEnd = null,     // Optional tapering/flaring at u = 1
        footEmbedM = 46,        // Deep skirt buried into flanking canyon walls so there are zero edge gaps
        baseY = 2.0,            // Waterline anchor elevation
        archHeight = 52,        // Inner ceiling crown above baseY
        archHeightEnd = null,
        roofThick = 28,         // Outer slab thickness at crown
        roughness = 9.5,        // Jagged stratified overhang slab roughness
        segsU = 34,
        segsV = 26,
        skylights = [],
        closeEnd = false,
        palette = null,         // { top: [r,g,b], mid: [r,g,b], inner: [r,g,b] } sRGB 0..1
        seed = 4042
    } = spec;

    const topCol = palette?.top || [0.78, 0.56, 0.39];
    const midCol = palette?.mid || [0.60, 0.37, 0.25];
    const inCol  = palette?.inner || [0.22, 0.13, 0.09];
    const hsEnd = halfSpanEnd ?? halfSpan;
    const ahEnd = archHeightEnd ?? archHeight;

    const nu = segsU + 1;
    const nv = segsV + 1;
    const positions = [];
    const colors = [];
    const indices = [];

    const pushVert = (x, y, z, r, g, b) =>
    {
        const idx = positions.length / 3;
        positions.push(x, y, z);
        colors.push(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
        return idx;
    };

    // Grid of inner (underside ceiling/walls) and outer (exterior mesa roof) vertices
    const innerIdx = new Int32Array(nu * nv);
    const outerIdx = new Int32Array(nu * nv);
    const cellHole = new Uint8Array(segsU * segsV);

    const evalHole = (u, v) =>
    {
        for (const sk of skylights)
        {
            const du = (u - sk.u) / Math.max(0.02, sk.ru);
            const dv = (v - sk.v) / Math.max(0.02, sk.rv);
            const j = (fbm3(u * 14.0, v * 14.0, 2.3, seed + 71) - 0.5) * 0.42;
            if (Math.hypot(du, dv) + j < 1.0) return true;
        }
        return false;
    };

    for (let iu = 0; iu < nu; iu++)
    {
        const u = iu / segsU;
        const sp = sampleSpine(spine, u);
        // Right normal perpendicular to spine tangent
        const rx = -sp.tz;
        const rz = sp.tx;
        // Flare cave mouth dramatically open at entrance u = 0
        const mouthFlare = 1.0 + 0.24 * Math.pow(1.0 - smoothstep(0.0, 0.24, u), 1.6);
        const hs = (halfSpan + (hsEnd - halfSpan) * u) * mouthFlare;
        const ah = (archHeight + (ahEnd - archHeight) * u) * (1.0 + 0.14 * (1.0 - smoothstep(0.0, 0.22, u)));

        for (let iv = 0; iv < nv; iv++)
        {
            // v in [-1, 1]: -1 = left cliff foot, 0 = crown, +1 = right cliff foot
            const v = (iv / segsV) * 2.0 - 1.0;
            const ang = v * Math.PI * 0.5;
            const sinA = Math.sin(ang);
            const cosA = Math.cos(ang);
            const absV = Math.abs(v);

            // Broad irregular stratified flat-topped cavern arch profile (wider at bottom, flattened jagged slab crown!)
            const nBroad = fbm3(u * 4.2 + 1.3, v * 3.1 - 0.7, 0.5, seed) - 0.5;
            const nFine = fbm3(u * 12.5 - 4.1, v * 9.8 + 2.9, 1.7, seed + 131) - 0.5;
            const crownFlat = Math.pow(Math.max(0.0, cosA), 0.72);
            // Undercut lower haunches outward so bottom water chamber has more room than top overhang
            const undercut = 1.0 + 0.18 * smoothstep(0.45, 0.92, absV) * (1.0 - smoothstep(0.92, 1.0, absV));
            const endRag = (iu === 0 || iu === segsU) ? (nBroad * 22.0 + nFine * 8.0) : 0.0;

            const inLat = sinA * hs * undercut + nBroad * roughness * 1.15 + nFine * roughness * 0.45;
            const rawInY = baseY - 6.0 * smoothstep(0.84, 1.0, absV) + crownFlat * ah + nBroad * roughness * 1.35 + nFine * roughness * 0.55;
            // Subtle irregular horizontal bedding-plane stepping on the ceiling slabs
            const stepQuant = Math.round(rawInY / 3.8) * 3.8;
            const inY = rawInY + (stepQuant - rawInY) * 0.28 * smoothstep(0.15, 0.85, absV);

            const wxIn = sp.x + rx * inLat + sp.tx * endRag;
            const wzIn = sp.z + rz * inLat + sp.tz * endRag;

            // Deep cavern ambient occlusion: bright warm sandstone at mouth/skylights, deep umber shadow inside tunnel
            const endProx = Math.max(1.0 - smoothstep(0.0, 0.34, u), closeEnd ? 0.0 : (1.0 - smoothstep(0.68, 1.0, u)));
            let skyProx = 0.0;
            for (const sk of skylights)
            {
                const d = Math.hypot((u - sk.u) / Math.max(0.05, sk.ru * 1.7), (v - sk.v) / Math.max(0.05, sk.rv * 1.7));
                skyProx = Math.max(skyProx, 1.0 - smoothstep(0.5, 1.25, d));
            }
            const cavLit = clamp(0.10 + 0.72 * Math.max(endProx, skyProx) + 0.14 * (1.0 - absV), 0.06, 0.96);
            const ir = inCol[0] + (midCol[0] - inCol[0]) * cavLit;
            const ig = inCol[1] + (midCol[1] - inCol[1]) * cavLit;
            const ib = inCol[2] + (midCol[2] - inCol[2]) * cavLit;
            innerIdx[iu * nv + iv] = pushVert(wxIn, inY, wzIn, ir, ig, ib);

            // Outer roof shell: flat-ish rough sandstone caprock mesa merging deeply into the flanking cliff rims
            const sideFlank = smoothstep(0.35, 1.0, absV);
            const outLat = sinA * (hs + footEmbedM * sideFlank + 14.0) + nBroad * roughness * 1.4;
            const roofSlab = baseY + ah + roofThick * (0.72 + 0.45 * sideFlank)
                + nBroad * roughness * 1.2 + nFine * roughness * 0.45;
            // Drop far side skirt down into cliff rock so it embeds seamlessly with zero floating seam
            const outY = roofSlab - footEmbedM * 1.35 * smoothstep(0.82, 1.0, absV);
            const wxOut = sp.x + rx * outLat + sp.tx * (endRag * 1.08);
            const wzOut = sp.z + rz * outLat + sp.tz * (endRag * 1.08);

            const strataMix = clamp(0.45 + 0.55 * (1.0 - sideFlank) + nFine * 0.25, 0, 1);
            const or = midCol[0] + (topCol[0] - midCol[0]) * strataMix;
            const og = midCol[1] + (topCol[1] - midCol[1]) * strataMix;
            const ob = midCol[2] + (topCol[2] - midCol[2]) * strataMix;
            outerIdx[iu * nv + iv] = pushVert(wxOut, outY, wzOut, or, og, ob);
        }
    }

    for (let iu = 0; iu < segsU; iu++)
    {
        const uc = (iu + 0.5) / segsU;
        for (let iv = 0; iv < segsV; iv++)
        {
            const vc = ((iv + 0.5) / segsV) * 2.0 - 1.0;
            if (iu > 0 && iu < segsU - 1 && Math.abs(vc) < 0.72 && evalHole(uc, vc))
            {
                cellHole[iu * segsV + iv] = 1;
            }
        }
    }

    const addQuad = (a, b, c, d) =>
    {
        indices.push(a, b, c, a, c, d);
    };

    for (let iu = 0; iu < segsU; iu++)
    {
        for (let iv = 0; iv < segsV; iv++)
        {
            if (cellHole[iu * segsV + iv]) continue;
            const i00 = iu * nv + iv;
            const i10 = (iu + 1) * nv + iv;
            const i11 = (iu + 1) * nv + (iv + 1);
            const i01 = iu * nv + (iv + 1);
            // Outer roof (facing outward/up)
            addQuad(outerIdx[i00], outerIdx[i01], outerIdx[i11], outerIdx[i10]);
            // Inner ceiling/wall (facing inward/down toward the water floor)
            addQuad(innerIdx[i00], innerIdx[i10], innerIdx[i11], innerIdx[i01]);

            // Stitch thick vertical rock rim walls around any adjacent skylight opening
            if (iu > 0 && cellHole[(iu - 1) * segsV + iv]) addQuad(outerIdx[i00], innerIdx[i00], innerIdx[i01], outerIdx[i01]);
            if (iu < segsU - 1 && cellHole[(iu + 1) * segsV + iv]) addQuad(outerIdx[i11], innerIdx[i11], innerIdx[i10], outerIdx[i10]);
            if (iv > 0 && cellHole[iu * segsV + (iv - 1)]) addQuad(outerIdx[i10], innerIdx[i10], innerIdx[i00], outerIdx[i00]);
            if (iv < segsV - 1 && cellHole[iu * segsV + (iv + 1)]) addQuad(outerIdx[i01], innerIdx[i01], innerIdx[i11], outerIdx[i11]);
        }
    }

    // Thick jagged arch entrance lip (u = 0) and exit lip (u = segsU)
    for (let iv = 0; iv < segsV; iv++)
    {
        const a0 = iv, a1 = iv + 1;
        addQuad(outerIdx[a0], innerIdx[a0], innerIdx[a1], outerIdx[a1]);
        const b0 = segsU * nv + iv, b1 = segsU * nv + iv + 1;
        addQuad(outerIdx[b1], innerIdx[b1], innerIdx[b0], outerIdx[b0]);
    }

    // Bottom skirts connecting inner & outer feet below waterline/ground
    for (let iu = 0; iu < segsU; iu++)
    {
        const l0 = iu * nv, l1 = (iu + 1) * nv;
        addQuad(outerIdx[l1], innerIdx[l1], innerIdx[l0], outerIdx[l0]);
        const r0 = iu * nv + segsV, r1 = (iu + 1) * nv + segsV;
        addQuad(outerIdx[r0], innerIdx[r0], innerIdx[r1], outerIdx[r1]);
    }

    // Optional dark recessed back wall sealing the downstream end of a cave tunnel
    if (closeEnd)
    {
        const spE = sampleSpine(spine, 1.0);
        const backCenter = pushVert(spE.x, baseY + ahEnd * 0.42, spE.z, 0.04, 0.025, 0.02);
        const backOuter = pushVert(spE.x + spE.tx * 8, baseY + ahEnd * 0.42, spE.z + spE.tz * 8, midCol[0] * 0.65, midCol[1] * 0.65, midCol[2] * 0.65);
        for (let iv = 0; iv < segsV; iv++)
        {
            const b0 = segsU * nv + iv, b1 = segsU * nv + iv + 1;
            indices.push(backCenter, innerIdx[b0], innerIdx[b1]);
            indices.push(backOuter, outerIdx[b1], outerIdx[b0]);
        }
        indices.push(backCenter, innerIdx[segsU * nv + segsV], innerIdx[segsU * nv]);
    }

    const posArr = new Float32Array(positions);
    const colArr = new Float32Array(colors);
    const idxArr = new Uint32Array(indices);
    const nrmArr = new Float32Array(posArr.length);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < posArr.length; i += 3)
    {
        const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }

    // Smooth-weighted facet normals (then slight sharpening via area weighting)
    for (let t = 0; t < idxArr.length; t += 3)
    {
        const ia = idxArr[t] * 3, ib = idxArr[t + 1] * 3, ic = idxArr[t + 2] * 3;
        const ax = posArr[ia], ay = posArr[ia + 1], az = posArr[ia + 2];
        const e1x = posArr[ib] - ax, e1y = posArr[ib + 1] - ay, e1z = posArr[ib + 2] - az;
        const e2x = posArr[ic] - ax, e2y = posArr[ic + 1] - ay, e2z = posArr[ic + 2] - az;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        nrmArr[ia] += nx; nrmArr[ia + 1] += ny; nrmArr[ia + 2] += nz;
        nrmArr[ib] += nx; nrmArr[ib + 1] += ny; nrmArr[ib + 2] += nz;
        nrmArr[ic] += nx; nrmArr[ic + 1] += ny; nrmArr[ic + 2] += nz;
    }
    for (let i = 0; i < nrmArr.length; i += 3)
    {
        const l = Math.hypot(nrmArr[i], nrmArr[i + 1], nrmArr[i + 2]) || 1;
        nrmArr[i] /= l; nrmArr[i + 1] /= l; nrmArr[i + 2] /= l;
    }

    return {
        positions: posArr,
        normals: nrmArr,
        colors: colArr,
        indices: idxArr,
        bounds: { minX, minY, minZ, maxX, maxY, maxZ },
        stats: { verts: posArr.length / 3, tris: idxArr.length / 3 }
    };
}
