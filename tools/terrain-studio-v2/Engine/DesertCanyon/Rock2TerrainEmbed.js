/*==========================================================================================================================================
                                        ROCK FORMATION 2.0 -> TERRAIN BEDROCK UNIFIED EMBEDDER
   Compiles genuine RockFormationStackEngine (Rock 2.0) Pure-SDF assemblies and embeds them directly into the terrain heightfield `bed[]`
   BEFORE uploading to GpuErosionEngine5079 — so terrain and Rock 2.0 cliffs/monoliths are simulated together as ONE unified body:
     - Hydraulic rain carves gullies & couloirs directly down embedded Rock 2.0 cliff faces
     - Thermal talus sloughs real coarse scree aprons directly off Rock 2.0 walls
     - 2.5D shallow-water rivers deflect around embedded monolith bases, scour cut-banks, and lap over stepped riverside slab ledges
     - Wind erosion polishes benches & point-bars with zero floating seams, zero lighting mismatch, and zero random scatter
   Uses a zero-allocation per-primitive XZ AABB-culled fast-path over `evalRock2PrimitiveSdf` + polynomial `smin` for pure-union/smooth_union
   stacks (with automatic fallback to full `evalRock2StackSdf` when boolean cutters, modifiers, or SDF weathering stacks are present),
   plus early-out against existing bedrock, 2-step bisection, smooth polynomial `smax` base fillet, and concave basal talus skirts.
==========================================================================================================================================*/

import {
    compileRock2Stack,
    evalRock2StackSdf,
    evalRock2PrimitiveSdf
} from '../RockCliff/RockFormationStackEngine.js';
import { buildDesertRock2Document } from './DesertRock2Presets.js';

const DEG2RAD = Math.PI / 180;
const _compiledCache = new Map();
const _candHit = new Int32Array(256);
const _candSkirt = new Int32Array(256);

function smin(a, b, k)
{
    if (k <= 1e-4) return a < b ? a : b;
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return (a < b ? a : b) - h * h * k * 0.25;
}

function smax(a, b, k)
{
    if (k <= 1e-4) return a > b ? a : b;
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return (a > b ? a : b) + h * h * k * 0.25;
}

function clamp(v, lo, hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

function smoothstep(e0, e1, x)
{
    const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

function canUseFastUnionPath(compiled, weatheringMode)
{
    if (weatheringMode !== 'plain' && compiled?.compiledWeathering?.activeCount > 0) return false;
    if (compiled?.compiledModifiers?.length > 0) return false;
    for (const st of (compiled?.executionSteps || []))
    {
        if (st.kind !== 'rock_layer') return false;
    }
    for (const lyr of (compiled?.compiledLayers || []))
    {
        // combineOp: 0 = union, 1 = smooth_union (anything >= 2 is subtract/intersect/chamfer)
        if ((lyr.combineOp ?? 0) > 1) return false;
        if (lyr.attachedModifiers && lyr.attachedModifiers.length > 0) return false;
    }
    for (const p of (compiled?.primitives || []))
    {
        if (p.primOp != null && p.primOp >= 0 && p.primOp > 1) return false;
    }
    return true;
}

function getCompiledRock2(presetId, seed, weatheringMode)
{
    const key = `${presetId}:${seed}:${weatheringMode}`;
    let entry = _compiledCache.get(key);
    if (entry) return entry;
    const doc = buildDesertRock2Document(presetId, seed, weatheringMode);
    const compiled = compileRock2Stack(doc);
    const fastUnion = canUseFastUnionPath(compiled, weatheringMode);
    const pad = Math.max(0.24, (compiled.maxModifierDisplacement || 0) + (weatheringMode === 'plain' ? 0.16 : 0.42));
    const layers = compiled.compiledLayers || [];
    const prims = (compiled.primitives || []).map(p =>
    {
        const lyr = layers[p.layerIndex ?? 0];
        const kIntra = Math.max(0, Number(lyr?.intraBlend) || 0);
        const kLayer = (lyr?.combineOp === 1) ? Math.max(0, Number(lyr?.blendRadius) || 0) : 0;
        const blendK = Math.max(kIntra, kLayer);
        const pPad = pad + blendK * 0.35;
        return {
            raw: p,
            blendK,
            minX: p.minX - pPad,
            maxX: p.maxX + pPad,
            minZ: p.minZ - pPad,
            maxZ: p.maxZ + pPad,
            minY: p.minY - pPad,
            maxY: p.maxY + pPad
        };
    });
    entry = { compiled, prims, bounds: compiled.bounds, pad, fastUnion };
    if (_compiledCache.size >= 48)
    {
        const oldest = _compiledCache.keys().next().value;
        _compiledCache.delete(oldest);
    }
    _compiledCache.set(key, entry);
    return entry;
}

function evalSubsetUnionSdf(prims, idxBuf, count, lx, ly, lz)
{
    let dAcc = 1e9;
    for (let i = 0; i < count; i++)
    {
        const p = prims[idxBuf[i]];
        // Fast vertical AABB bound skips primitives far above/below current sphere-trace height
        const dyOut = ly < p.minY ? (p.minY - ly) : (ly > p.maxY ? (ly - p.maxY) : 0.0);
        if (dyOut > dAcc + p.blendK) continue;
        const dp = evalRock2PrimitiveSdf(p.raw, lx, ly, lz);
        dAcc = dAcc > 1e8 ? dp : smin(dAcc, dp, p.blendK);
    }
    return dAcc;
}

/**
 * Evaluates and embeds an array of Rock 2.0 placements directly into `bed` (and optionally `coarse`, `fine`, `water`).
 */
export function embedRock2FormationsIntoHeightfield(placements, grid)
{
    if (!Array.isArray(placements) || placements.length === 0) return 0;
    const {
        res: R,
        worldSpan,
        seed = 1042,
        bed,
        coarse = null,
        fine = null,
        water = null,
        stageFilter = null
    } = grid;

    const half = worldSpan * 0.5;
    const step = worldSpan / (R - 1);
    let embeddedCount = 0;

    for (let pi = 0; pi < placements.length; pi++)
    {
        const pl = placements[pi];
        if (!pl || !pl.presetId) continue;
        const st = pl.stage || 'main';
        if (stageFilter && st !== stageFilter) continue;

        const rSeed = ((seed ^ ((pi + 1) * 7919)) + (pl.seedOffset || 0)) | 0;
        const wMode = pl.weatheringMode || 'plain';
        const { compiled, prims, bounds, pad, fastUnion } = getCompiledRock2(pl.presetId, rSeed, wMode);
        const nPrims = Math.min(prims.length, 256);
        if (!bounds || nPrims === 0) continue;

        const sx = pl.scaleX ?? pl.scale ?? 12.0;
        const sy = pl.scaleY ?? pl.scale ?? 12.0;
        const sz = pl.scaleZ ?? pl.scale ?? sx;
        const invSx = 1.0 / Math.max(1e-4, sx);
        const invSy = 1.0 / Math.max(1e-4, sy);
        const invSz = 1.0 / Math.max(1e-4, sz);
        const minScaleXZ = Math.min(sx, sz);
        const yaw = (pl.yawDeg || 0) * DEG2RAD;
        const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

        const pivotX = pl.centerMode === 'origin' ? 0.0 : (bounds.minX + bounds.maxX) * 0.5;
        const pivotZ = pl.centerMode === 'origin' ? 0.0 : (bounds.minZ + bounds.maxZ) * 0.5;
        const minY = bounds.minY;
        const baseY = pl.baseY ?? 12.0;
        const filletM = pl.filletM ?? 10.0;
        const skirtM = pl.skirtM ?? 0.0;
        const skirtH = pl.skirtH ?? 0.0;
        const skirtLocal = skirtM / Math.max(1e-4, minScaleXZ);
        const skirtProbeY = minY + Math.min(1.0, (bounds.maxY - minY) * 0.14);
        const topFineSeed = pl.topFineSeed ?? 0.0;
        const topFineMinY = pl.topFineMinY ?? -1e9;
        const coarseToeSeed = pl.coarseToeSeed ?? 0.0;
        const clipWater = pl.clipWater !== false;

        // World-space XZ bounding box of rotated local bounds (+ skirt margin)
        const lMinX = bounds.minX - pivotX - pad - skirtLocal;
        const lMaxX = bounds.maxX - pivotX + pad + skirtLocal;
        const lMinZ = bounds.minZ - pivotZ - pad - skirtLocal;
        const lMaxZ = bounds.maxZ - pivotZ + pad + skirtLocal;
        let wMinX = Infinity, wMaxX = -Infinity, wMinZ = Infinity, wMaxZ = -Infinity;
        for (const cx of [lMinX * sx, lMaxX * sx])
        {
            for (const cz of [lMinZ * sz, lMaxZ * sz])
            {
                const wx = pl.x + (cx * cosY + cz * sinY);
                const wz = pl.z + (-cx * sinY + cz * cosY);
                if (wx < wMinX) wMinX = wx;
                if (wx > wMaxX) wMaxX = wx;
                if (wz < wMinZ) wMinZ = wz;
                if (wz > wMaxZ) wMaxZ = wz;
            }
        }
        const ix0 = clamp(Math.floor((wMinX + half) / step), 0, R - 1);
        const ix1 = clamp(Math.ceil((wMaxX + half) / step), 0, R - 1);
        const iz0 = clamp(Math.floor((wMinZ + half) / step), 0, R - 1);
        const iz1 = clamp(Math.ceil((wMaxZ + half) / step), 0, R - 1);
        if (ix0 > ix1 || iz0 > iz1) continue;

        const wW = ix1 - ix0 + 1;
        const wH = iz1 - iz0 + 1;
        const stampedY = topFineSeed > 0.001 ? new Float32Array(wW * wH).fill(-1e9) : null;

        const hitEps = 0.036;
        const minStep = 0.048;

        // Evaluates one exact grid cell (ix, iz) and returns its rock-hit world Y (or -1e9 if only skirt/miss).
        // Writes status flag (0=miss, 1=skirt, 2=hit) into `cellState` when adaptive 2x2 coarse-to-fine is active.
        const useAdaptive = R >= 512 && pl.adaptiveHalf !== false && wW >= 6 && wH >= 6;
        const cellState = useAdaptive ? new Uint8Array(wW * wH) : null;
        const cellRockY = useAdaptive ? new Float32Array(wW * wH).fill(-1e9) : null;

        const evalCell = (ix, iz) =>
        {
            const wx = -half + ix * step;
            const wz = -half + iz * step;
            const dx = wx - pl.x;
            const dz = wz - pl.z;
            const lx = (dx * cosY - dz * sinY) * invSx + pivotX;
            const lz = (dx * sinY + dz * cosY) * invSz + pivotZ;

            let nHit = 0;
            let nSk = 0;
            let topY = -1e9;
            let botY = 1e9;
            for (let k = 0; k < nPrims; k++)
            {
                const p = prims[k];
                if (lx >= p.minX && lx <= p.maxX && lz >= p.minZ && lz <= p.maxZ)
                {
                    _candHit[nHit++] = k;
                    if (p.maxY > topY) topY = p.maxY;
                    if (p.minY < botY) botY = p.minY;
                }
                if (skirtLocal > 0.01 &&
                    lx >= p.minX - skirtLocal && lx <= p.maxX + skirtLocal &&
                    lz >= p.minZ - skirtLocal && lz <= p.maxZ + skirtLocal)
                {
                    _candSkirt[nSk++] = k;
                }
            }

            if (nHit === 0 && nSk === 0) return;

            const idx = iz * R + ix;
            const locIdx = (iz - iz0) * wW + (ix - ix0);
            const prevBed = bed[idx];
            const minUsefulLocalY = minY + (prevBed - filletM - baseY) * invSy;
            let hit = false;
            let hitLocalY = -1e9;

            if (nHit > 0 && topY >= minUsefulLocalY)
            {
                let y = topY;
                let yPrev = y;
                const stopY = Math.max(minY - 0.08, botY, minUsefulLocalY);
                for (let it = 0; it < 34 && y >= stopY; it++)
                {
                    const d = fastUnion
                        ? evalSubsetUnionSdf(prims, _candHit, nHit, lx, y, lz)
                        : evalRock2StackSdf(compiled, lx, y, lz);
                    if (d <= hitEps)
                    {
                        let lo = y, hi = yPrev;
                        for (let bi = 0; bi < 2; bi++)
                        {
                            const mid = 0.5 * (lo + hi);
                            const dm = fastUnion
                                ? evalSubsetUnionSdf(prims, _candHit, nHit, lx, mid, lz)
                                : evalRock2StackSdf(compiled, lx, mid, lz);
                            if (dm <= 0.0) lo = mid;
                            else hi = mid;
                        }
                        hitLocalY = 0.5 * (lo + hi);
                        hit = true;
                        break;
                    }
                    yPrev = y;
                    y -= Math.max(minStep, d * 0.92);
                }
            }

            if (hit)
            {
                const rockWorldY = baseY + (hitLocalY - minY) * sy;
                const nextBed = smax(prevBed, rockWorldY, filletM);
                bed[idx] = nextBed;
                if (stampedY) stampedY[locIdx] = nextBed;
                if (cellState) { cellState[locIdx] = 2; cellRockY[locIdx] = rockWorldY; }
                if (fine && nextBed > prevBed + 0.5) fine[idx] *= 0.12;
                if (clipWater && water && nextBed > prevBed + water[idx] + 0.05) water[idx] = 0.0;
            }
            else if (nSk > 0 && skirtM > 0.01 && prevBed < baseY + skirtH + filletM)
            {
                const dLocal = fastUnion
                    ? evalSubsetUnionSdf(prims, _candSkirt, nSk, lx, skirtProbeY, lz)
                    : evalRock2StackSdf(compiled, lx, skirtProbeY, lz);
                if (dLocal > 0.0 && dLocal < skirtLocal)
                {
                    const t = smoothstep(skirtLocal, 0.0, dLocal);
                    const lift = skirtH * t * t * (0.45 + 0.55 * t);
                    const targetY = baseY + lift;
                    if (cellState) { cellState[locIdx] = 1; cellRockY[locIdx] = targetY; }
                    if (targetY > prevBed - filletM)
                    {
                        bed[idx] = smax(prevBed, targetY, filletM * 0.72);
                        if (coarse && coarseToeSeed > 0.001 && t > 0.14)
                        {
                            coarse[idx] = Math.max(coarse[idx], coarseToeSeed * t);
                        }
                        if (clipWater && water && bed[idx] > prevBed + water[idx] + 0.05)
                        {
                            water[idx] = 0.0;
                        }
                    }
                }
            }
        };

        if (useAdaptive)
        {
            const done = new Uint8Array(wW * wH);
            const markEval = (lx, lz) =>
            {
                const li = lz * wW + lx;
                if (done[li]) return;
                done[li] = 1;
                evalCell(ix0 + lx, iz0 + lz);
            };
            // Adaptive coarse stride: 2x2 at 512..768, 4x4 at >=1024 so 1024/2048 embeds stay responsive while keeping exact cliff edges
            const cs = (R >= 1024 && wW >= 12 && wH >= 12) ? 4 : 2;
            for (let lz = 0; lz < wH; lz += cs) for (let lx = 0; lx < wW; lx += cs) markEval(lx, lz);
            if ((wW - 1) % cs !== 0) for (let lz = 0; lz < wH; lz += cs) markEval(wW - 1, lz);
            if ((wH - 1) % cs !== 0) for (let lx = 0; lx < wW; lx += cs) markEval(lx, wH - 1);
            markEval(wW - 1, wH - 1);

            // Pass 2: refine tiles only on cliff edges/ridges; skip pure empty tiles & bilinearly interpolate flat interiors!
            const interpCell = (lx, lz, st, ry) =>
            {
                const li = lz * wW + lx;
                if (done[li]) return;
                done[li] = 1;
                const idx = (iz0 + lz) * R + (ix0 + lx);
                const prevBed = bed[idx];
                const f = st === 2 ? filletM : filletM * 0.72;
                if (ry > prevBed - f)
                {
                    const nextBed = smax(prevBed, ry, f);
                    bed[idx] = nextBed;
                    if (st === 2)
                    {
                        if (stampedY) stampedY[li] = nextBed;
                        if (fine && nextBed > prevBed + 0.5) fine[idx] *= 0.12;
                    }
                    else if (coarse && coarseToeSeed > 0.001 && skirtH > 1e-4 && ry > baseY + skirtH * 0.02)
                    {
                        coarse[idx] = Math.max(coarse[idx], coarseToeSeed * Math.cbrt(clamp((ry - baseY) / skirtH, 0, 1)));
                    }
                    if (clipWater && water && nextBed > prevBed + water[idx] + 0.05) water[idx] = 0.0;
                }
            };
            for (let lz = 0; lz < wH - 1; lz += cs)
            {
                const lz1 = Math.min(wH - 1, lz + cs);
                const r0 = lz * wW, r1 = lz1 * wW;
                const dzSpan = Math.max(1, lz1 - lz);
                for (let lx = 0; lx < wW - 1; lx += cs)
                {
                    const lx1 = Math.min(wW - 1, lx + cs);
                    const s00 = cellState[r0 + lx], s10 = cellState[r0 + lx1];
                    const s01 = cellState[r1 + lx], s11 = cellState[r1 + lx1];
                    if ((s00 | s10 | s01 | s11) === 0) continue; // All 4 corners missed -> instant skip!
                    const sameState = (s00 === s10 && s00 === s01 && s00 === s11);
                    const y00 = cellRockY[r0 + lx], y10 = cellRockY[r0 + lx1];
                    const y01 = cellRockY[r1 + lx], y11 = cellRockY[r1 + lx1];
                    const spanY = Math.max(y00, y10, y01, y11) - Math.min(y00, y10, y01, y11);
                    if (sameState && spanY <= (s00 === 2 ? 2.4 : 3.2))
                    {
                        const dxSpan = Math.max(1, lx1 - lx);
                        for (let qz = lz; qz <= lz1; qz++)
                        {
                            const tz = (qz - lz) / dzSpan;
                            for (let qx = lx; qx <= lx1; qx++)
                            {
                                const tx = (qx - lx) / dxSpan;
                                const ry = (y00 * (1 - tx) + y10 * tx) * (1 - tz) + (y01 * (1 - tx) + y11 * tx) * tz;
                                interpCell(qx, qz, s00, ry);
                            }
                        }
                    }
                    else
                    {
                        for (let qz = lz; qz <= lz1; qz++) for (let qx = lx; qx <= lx1; qx++) markEval(qx, qz);
                    }
                }
            }
        }
        else
        {
            for (let iz = iz0; iz <= iz1; iz++)
            {
                for (let ix = ix0; ix <= ix1; ix++)
                {
                    evalCell(ix, iz);
                }
            }
        }

        // Gentle steepness relaxation strictly above ~74° on the embedded rock footprint to remove 1-texel 89.5° heightfield stair-steps
        // while keeping every flat terrace shelf, stepped ledge, and monumental sheer cliff silhouette completely crisp!
        const relaxPasses = pl.relaxPasses ?? (st === 'river-ledge' ? 0 : 2);
        const maxDiff = (pl.maxSlopeTan ?? 3.6) * step;
        const maxDiffDiag = maxDiff * 1.4142;
        if (relaxPasses > 0)
        {
            const rx0 = Math.max(1, ix0 - 1), rx1 = Math.min(R - 2, ix1 + 1);
            const rz0 = Math.max(1, iz0 - 1), rz1 = Math.min(R - 2, iz1 + 1);
            const rw = rx1 - rx0 + 1, rh = rz1 - rz0 + 1;
            const tmp = new Float32Array(rw * rh);
            for (let pass = 0; pass < relaxPasses; pass++)
            {
                for (let lz = 0; lz < rh; lz++)
                {
                    const iz = rz0 + lz, row = iz * R, tRow = lz * rw;
                    for (let lx = 0; lx < rw; lx++)
                    {
                        const i = row + rx0 + lx;
                        const hC = bed[i];
                        let delta = 0.0;
                        const nL = bed[i - 1], nR = bed[i + 1], nU = bed[i - R], nD = bed[i + R];
                        const nUL = bed[i - R - 1], nUR = bed[i - R + 1], nDL = bed[i + R - 1], nDR = bed[i + R + 1];
                        if (Math.abs(nL - hC) > maxDiff) delta += (nL > hC ? (nL - hC - maxDiff) : (nL - hC + maxDiff)) * 0.14;
                        if (Math.abs(nR - hC) > maxDiff) delta += (nR > hC ? (nR - hC - maxDiff) : (nR - hC + maxDiff)) * 0.14;
                        if (Math.abs(nU - hC) > maxDiff) delta += (nU > hC ? (nU - hC - maxDiff) : (nU - hC + maxDiff)) * 0.14;
                        if (Math.abs(nD - hC) > maxDiff) delta += (nD > hC ? (nD - hC - maxDiff) : (nD - hC + maxDiff)) * 0.14;
                        if (Math.abs(nUL - hC) > maxDiffDiag) delta += (nUL > hC ? (nUL - hC - maxDiffDiag) : (nUL - hC + maxDiffDiag)) * 0.07;
                        if (Math.abs(nUR - hC) > maxDiffDiag) delta += (nUR > hC ? (nUR - hC - maxDiffDiag) : (nUR - hC + maxDiffDiag)) * 0.07;
                        if (Math.abs(nDL - hC) > maxDiffDiag) delta += (nDL > hC ? (nDL - hC - maxDiffDiag) : (nDL - hC + maxDiffDiag)) * 0.07;
                        if (Math.abs(nDR - hC) > maxDiffDiag) delta += (nDR > hC ? (nDR - hC - maxDiffDiag) : (nDR - hC + maxDiffDiag)) * 0.07;
                        tmp[tRow + lx] = Math.max(0.0, hC + delta);
                    }
                }
                for (let lz = 0; lz < rh; lz++)
                {
                    bed.set(tmp.subarray(lz * rw, (lz + 1) * rw), (rz0 + lz) * R + rx0);
                }
            }
        }

        // Optional flat caprock dust/sand coating (e.g. pale buff sunlit overlook shelf in Terrain 11)
        if (stampedY && fine && topFineSeed > 0.001)
        {
            const minNy = pl.topFineMinNy ?? 0.86;
            const maxSlope = Math.sqrt(Math.max(0.0, 1.0 - minNy * minNy)) / Math.max(0.1, minNy);
            for (let lz = 1; lz < wH - 1; lz++)
            {
                const iz = iz0 + lz;
                for (let lx = 1; lx < wW - 1; lx++)
                {
                    if (stampedY[lz * wW + lx] < -1e8) continue;
                    const idx = iz * R + (ix0 + lx);
                    const yC = bed[idx];
                    if (yC < topFineMinY) continue;
                    const sl = Math.hypot((bed[idx + 1] - bed[idx - 1]) / (2 * step), (bed[idx + R] - bed[idx - R]) / (2 * step));
                    const flat = 1.0 - smoothstep(maxSlope * 0.45, maxSlope * 1.15, sl);
                    if (flat > 0.05)
                    {
                        fine[idx] = Math.max(fine[idx], topFineSeed * flat);
                    }
                }
            }
        }

        embeddedCount++;
    }

    return embeddedCount;
}
