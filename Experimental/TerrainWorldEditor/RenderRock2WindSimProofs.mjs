/*==========================================================================================================================================
                                            RENDERROCK2WINDSIMPROOFS.MJS
===========================================================================================================================================*/
// Zero-dependency Node 3D perspective proof renderer for RockFormation 2.0's Realtime 5079e133
// Wind Erosion Simulation Layer Stack & 3D Wind Debug Visualizations.
// Writes a 2x2 visual proof sheet to `Experimental/TerrainWorldEditor/Proofs/rock2_wind_sim_5079_proof.png`.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
    createDefaultRock2Document,
    createRock2Layer,
    compileRock2Stack,
    evalRock2StackSdf,
    bakeRock2StackQefMesh
} from './Engine/RockCliff/RockFormationStackEngine.js';
import {
    createRock2SimLayer,
    RockWindSimSession,
    buildRockWindDebugField3D,
    windSpeedColor
} from './Engine/RockCliff/RockSimulationStackEngine.js';

function crc32(buf)
{
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++)
    {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data)
{
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
}

function encodePngRgba(width, height, rgba)
{
    const stride = width * 4;
    const raw = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++)
    {
        raw[y * (stride + 1)] = 0;
        rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    return Buffer.concat([
        sig,
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
        pngChunk('IEND', Buffer.alloc(0))
    ]);
}

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }

const FONT5 = {
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    'C': ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'G': ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'W': ['10001', '10001', '10001', '10001', '10101', '11011', '10001'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '/': ['00001', '00010', '00100', '00100', '01000', '10000', '00000'],
    ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function drawText(buf, W, H, x0, y0, text, color, scale = 2)
{
    const s = String(text).toUpperCase();
    let cx = x0;
    for (const ch of s)
    {
        const g = FONT5[ch] || FONT5[' '];
        for (let r = 0; r < 7; r++)
        {
            for (let c = 0; c < 5; c++)
            {
                if (g[r][c] !== '1') continue;
                for (let sy = 0; sy < scale; sy++)
                {
                    for (let sx = 0; sx < scale; sx++)
                    {
                        const px = cx + c * scale + sx;
                        const py = y0 + r * scale + sy;
                        if (px < 0 || px >= W || py < 0 || py >= H) continue;
                        const o = (py * W + px) * 4;
                        buf[o] = color[0]; buf[o + 1] = color[1]; buf[o + 2] = color[2]; buf[o + 3] = 255;
                    }
                }
            }
        }
        cx += 6 * scale;
    }
}

function drawLine(buf, W, H, x0, y0, x1, y1, color, thickness = 1, alpha = 1.0)
{
    const dx = x1 - x0, dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    const rad = Math.max(0, (thickness - 1) * 0.5);
    for (let i = 0; i <= steps; i++)
    {
        const fx = x0 + (dx * i) / steps;
        const fy = y0 + (dy * i) / steps;
        const ix0 = Math.floor(fx - rad), ix1 = Math.ceil(fx + rad);
        const iy0 = Math.floor(fy - rad), iy1 = Math.ceil(fy + rad);
        for (let py = iy0; py <= iy1; py++)
        {
            if (py < 0 || py >= H) continue;
            for (let px = ix0; px <= ix1; px++)
            {
                if (px < 0 || px >= W) continue;
                const o = (py * W + px) * 4;
                buf[o]     = Math.round(buf[o]     * (1 - alpha) + color[0] * alpha);
                buf[o + 1] = Math.round(buf[o + 1] * (1 - alpha) + color[1] * alpha);
                buf[o + 2] = Math.round(buf[o + 2] * (1 - alpha) + color[2] * alpha);
                buf[o + 3] = 255;
            }
        }
    }
}

function makeCamera(center, dist, yaw, pitch, W, H)
{
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const pos = [center[0] + dist * cp * sy, center[1] + dist * sp, center[2] + dist * cp * cy];
    const fwd = [center[0] - pos[0], center[1] - pos[1], center[2] - pos[2]];
    const fl = Math.hypot(fwd[0], fwd[1], fwd[2]);
    fwd[0] /= fl; fwd[1] /= fl; fwd[2] /= fl;
    const right = [-fwd[2], 0, fwd[0]];
    const rl = Math.hypot(right[0], right[2]) || 1;
    right[0] /= rl; right[2] /= rl;
    const up = [
        right[1] * fwd[2] - right[2] * fwd[1],
        right[2] * fwd[0] - right[0] * fwd[2],
        right[0] * fwd[1] - right[1] * fwd[0]
    ];
    const aspect = W / H;
    const project = (wx, wy, wz) =>
    {
        const rx = wx - pos[0], ry = wy - pos[1], rz = wz - pos[2];
        const cz = rx * fwd[0] + ry * fwd[1] + rz * fwd[2];
        if (cz < 0.05) return null;
        const cx = rx * right[0] + ry * right[1] + rz * right[2];
        const cy2 = rx * up[0] + ry * up[1] + rz * up[2];
        const ndcX = (cx / (cz * 0.44 * aspect));
        const ndcY = (cy2 / (cz * 0.44));
        return {
            x: (ndcX * 0.5 + 0.5) * W,
            y: (0.5 - ndcY * 0.5) * H,
            z: cz
        };
    };
    return { pos, fwd, right, up, project };
}

function renderPanel(mesh, cam, W, H, opts = {})
{
    const buf = Buffer.alloc(W * H * 4);
    const zbuf = new Float32Array(W * H).fill(1e9);

    // Dark studio gradient background
    for (let y = 0; y < H; y++)
    {
        const t = y / H;
        const r = Math.round(18 + 14 * (1 - t));
        const g = Math.round(21 + 16 * (1 - t));
        const b = Math.round(28 + 20 * (1 - t));
        for (let x = 0; x < W; x++)
        {
            const o = (y * W + x) * 4;
            buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
        }
    }

    const pos = mesh.positions;
    const nrm = mesh.normals;
    const alb = mesh.albedos;
    const idx = mesh.indices;
    const sun = [0.58, 0.72, 0.38];
    const sl = Math.hypot(sun[0], sun[1], sun[2]);
    sun[0] /= sl; sun[1] /= sl; sun[2] /= sl;

    const sampleBaseTrilin = (s, wx, wy, wz) =>
    {
        const gx = clamp((wx - s.originX) / s.hx, 0, s.nx - 1.0001);
        const gy = clamp((wy - s.originY) / s.hy, 0, s.ny - 1.0001);
        const gz = clamp((wz - s.originZ) / s.hz, 0, s.nz - 1.0001);
        const ix = gx | 0, iy = gy | 0, iz = gz | 0;
        const fx = gx - ix, fy = gy - iy, fz = gz - iz;
        const i000 = ix + s.nx * (iy + s.ny * iz);
        const sy = s.strideY, sz = s.strideZ;
        const v = s.baseValues;
        const c00 = v[i000] * (1 - fx) + v[i000 + 1] * fx;
        const c10 = v[i000 + sy] * (1 - fx) + v[i000 + sy + 1] * fx;
        const c01 = v[i000 + sz] * (1 - fx) + v[i000 + sz + 1] * fx;
        const c11 = v[i000 + sy + sz] * (1 - fx) + v[i000 + sy + sz + 1] * fx;
        return (c00 * (1 - fy) + c10 * fy) * (1 - fz) + (c01 * (1 - fy) + c11 * fy) * fz;
    };

    const shadeVertex = (vi) =>
    {
        const px = pos[vi * 3], py = pos[vi * 3 + 1], pz = pos[vi * 3 + 2];
        const nx = nrm[vi * 3], ny = nrm[vi * 3 + 1], nz = nrm[vi * 3 + 2];
        const ndl = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
        const hemi = 0.28 + 0.22 * (ny * 0.5 + 0.5);
        const shade = hemi + 0.85 * ndl;

        if (opts.mode === 'delta' && opts.session)
        {
            const dNow = opts.session.sampleOnly(px, py, pz);
            const dBase = sampleBaseTrilin(opts.session, px, py, pz);
            const dPhi = dNow - dBase;
            const ref = Math.max(opts.session.h * 2.4, 0.14);
            const neutral = [0.22 * shade, 0.25 * shade, 0.31 * shade];
            if (dPhi > 0.002)
            {
                const t = clamp(dPhi / ref, 0, 1);
                const c = [
                    0.95 + 0.05 * t,
                    0.48 * (1 - t) + 0.16 * t + 0.65 * smoothstep(0.65, 1, t),
                    0.14 * (1 - t) + 0.10 * t
                ];
                const m = smoothstep(0.02, 0.25, t);
                return [
                    neutral[0] * (1 - m) + c[0] * (0.65 + 0.45 * shade) * m,
                    neutral[1] * (1 - m) + c[1] * (0.65 + 0.45 * shade) * m,
                    neutral[2] * (1 - m) + c[2] * (0.65 + 0.45 * shade) * m
                ];
            }
            if (dPhi < -0.002)
            {
                const t = clamp(-dPhi / ref, 0, 1);
                const c = [0.18 * (1 - t) + 0.98 * t, 0.78, 0.86 * (1 - t) + 0.28 * t];
                const m = smoothstep(0.02, 0.25, t);
                return [
                    neutral[0] * (1 - m) + c[0] * (0.65 + 0.45 * shade) * m,
                    neutral[1] * (1 - m) + c[1] * (0.65 + 0.45 * shade) * m,
                    neutral[2] * (1 - m) + c[2] * (0.65 + 0.45 * shade) * m
                ];
            }
            return neutral;
        }

        const ar = alb ? alb[vi * 3] : 0.64;
        const ag = alb ? alb[vi * 3 + 1] : 0.56;
        const ab = alb ? alb[vi * 3 + 2] : 0.48;
        return [ar * shade, ag * shade, ab * shade];
    };

    for (let t = 0; t < idx.length; t += 3)
    {
        const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
        const p0 = cam.project(pos[i0 * 3], pos[i0 * 3 + 1], pos[i0 * 3 + 2]);
        const p1 = cam.project(pos[i1 * 3], pos[i1 * 3 + 1], pos[i1 * 3 + 2]);
        const p2 = cam.project(pos[i2 * 3], pos[i2 * 3 + 1], pos[i2 * 3 + 2]);
        if (!p0 || !p1 || !p2) continue;

        const minX = Math.max(0, Math.floor(Math.min(p0.x, p1.x, p2.x)));
        const maxX = Math.min(W - 1, Math.ceil(Math.max(p0.x, p1.x, p2.x)));
        const minY = Math.max(0, Math.floor(Math.min(p0.y, p1.y, p2.y)));
        const maxY = Math.min(H - 1, Math.ceil(Math.max(p0.y, p1.y, p2.y)));
        const denom = (p1.y - p2.y) * (p0.x - p2.x) + (p2.x - p1.x) * (p0.y - p2.y);
        if (Math.abs(denom) < 1e-5) continue;

        const c0 = shadeVertex(i0), c1 = shadeVertex(i1), c2 = shadeVertex(i2);
        for (let py = minY; py <= maxY; py++)
        {
            for (let px = minX; px <= maxX; px++)
            {
                const w0 = ((p1.y - p2.y) * (px - p2.x) + (p2.x - p1.x) * (py - p2.y)) / denom;
                const w1 = ((p2.y - p0.y) * (px - p2.x) + (p0.x - p2.x) * (py - p2.y)) / denom;
                const w2 = 1 - w0 - w1;
                if (w0 < 0 || w1 < 0 || w2 < 0) continue;
                const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
                const pi = py * W + px;
                if (z >= zbuf[pi]) continue;
                zbuf[pi] = z;
                const r = Math.pow(clamp(w0 * c0[0] + w1 * c1[0] + w2 * c2[0], 0, 1), 1 / 2.2);
                const g = Math.pow(clamp(w0 * c0[1] + w1 * c1[1] + w2 * c2[1], 0, 1), 1 / 2.2);
                const b = Math.pow(clamp(w0 * c0[2] + w1 * c1[2] + w2 * c2[2], 0, 1), 1 / 2.2);
                const o = pi * 4;
                buf[o] = Math.round(r * 255);
                buf[o + 1] = Math.round(g * 255);
                buf[o + 2] = Math.round(b * 255);
                buf[o + 3] = 255;
            }
        }
    }

    // Optional 3D Wind Debug Overlays (Vector Field + Grain Trails + Curtain Ring)
    if (opts.debugField)
    {
        const df = opts.debugField;
        const b = df.surfaceBounds;
        const cx = 0.5 * (b.minX + b.maxX), cz = 0.5 * (b.minZ + b.maxZ);
        const rx = Math.max(0.8, 0.55 * (b.maxX - b.minX) + 0.45);
        const rz = Math.max(0.8, 0.55 * (b.maxZ - b.minZ) + 0.45);
        let prev = null;
        for (let i = 0; i <= 48; i++)
        {
            const a = (i / 48) * Math.PI * 2;
            const p = cam.project(cx + Math.cos(a) * rx, df.curtainY, cz + Math.sin(a) * rz);
            if (p && prev && (i % 2 === 0)) drawLine(buf, W, H, prev.x, prev.y, p.x, p.y, [244, 114, 182], 2, 0.85);
            prev = p;
        }

        // Grain Trails
        if (opts.trails)
        {
            for (const tr of opts.trails)
            {
                const pts = tr.points;
                if (!pts || pts.length < 2) continue;
                const col = tr.abraded ? [255, 118, 92] : (tr.deposited ? [251, 191, 36] : (tr.detached ? [96, 165, 250] : [110, 231, 183]));
                for (let i = 1; i < pts.length; i++)
                {
                    const a = cam.project(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]);
                    const p = cam.project(pts[i][0], pts[i][1], pts[i][2]);
                    if (a && p) drawLine(buf, W, H, a.x, a.y, p.x, p.y, col, 2, 0.78);
                }
            }
        }

        // 3D Wind Flow Arrows
        for (const a of df.arrows)
        {
            const p0 = cam.project(a.x, a.y, a.z);
            const p1 = cam.project(a.tipX, a.tipY, a.tipZ);
            if (!p0 || !p1) continue;
            const col = windSpeedColor(a.speedNorm);
            drawLine(buf, W, H, p0.x, p0.y, p1.x, p1.y, col, 2, 0.90);
            const dx = p1.x - p0.x, dy = p1.y - p0.y;
            const l = Math.hypot(dx, dy) || 1;
            const ux = dx / l, uy = dy / l;
            const hs = Math.min(8, Math.max(4, l * 0.35));
            drawLine(buf, W, H, p1.x, p1.y, p1.x - ux * hs - uy * hs * 0.45, p1.y - uy * hs + ux * hs * 0.45, col, 2, 0.90);
            drawLine(buf, W, H, p1.x, p1.y, p1.x - ux * hs + uy * hs * 0.45, p1.y - uy * hs - ux * hs * 0.45, col, 2, 0.90);
        }
    }

    if (opts.label)
    {
        for (let y = 0; y < 30; y++)
        {
            for (let x = 0; x < W; x++)
            {
                const o = (y * W + x) * 4;
                buf[o] = Math.round(buf[o] * 0.35);
                buf[o + 1] = Math.round(buf[o + 1] * 0.35);
                buf[o + 2] = Math.round(buf[o + 2] * 0.38);
            }
        }
        drawText(buf, W, H, 12, 9, opts.label, [224, 248, 240], 2);
    }

    return buf;
}

const __dir = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dir, 'Proofs', 'rock2_wind_sim_5079_proof.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const Doc = createDefaultRock2Document('stack-cliff-outcrop');
Doc.layers = [createRock2Layer('big_boulder', {
    name: 'Wind Proof Sandstone Monolith',
    params: { width: 5.0, height: 4.5, length: 4.6, stoneTone: 'sandstone', seed: 5079 }
})];
const Compiled = compileRock2Stack(Doc);
const Sess = RockWindSimSession.fromCompiledStack(Compiled, evalRock2StackSdf, 64, 4029);

const BaseMesh = bakeRock2StackQefMesh(Compiled, { resolution: 54 }).mesh;

// Run exact 5079e133 Wind Erosion blowing FROM front-left (-35° -> strikes camera-left windward face & sweeps right flank!)
const WindParams = {
    ...createRock2SimLayer('wind_erosion').params,
    windShiftMode: 0,
    windAzimuth: -35,
    windStrength: 1.25,
    windAbrasion: 1.05,
    windDeposit: 0.72,
    windCurtainHeight: 0.48,
    windFluting: 0.85,
    seed: 4029
};
Sess.stepWindParticles(9000, WindParams, { mode: 'bake', recordTrails: true });
const ErodedMesh = bakeRock2StackQefMesh(Compiled, { resolution: 54, simSession: Sess }).mesh;
const DbgField = buildRockWindDebugField3D(Sess, WindParams, { gridXZ: 7, layersY: 3 });

const PW = 520, PH = 420;
const Center = [0, 2.1, 0];
const Cam = makeCamera(Center, 9.8, -0.52, 0.24, PW, PH);

const P1 = renderPanel(BaseMesh, Cam, PW, PH, { label: '1. BASE ROCK2 SDF' });
const P2 = renderPanel(ErodedMesh, Cam, PW, PH, { label: '2. 5079 WIND ERODED' });
const P3 = renderPanel(ErodedMesh, Cam, PW, PH, { mode: 'delta', session: Sess, label: '3. DELTA-PHI CARVE/DEP' });
const P4 = renderPanel(ErodedMesh, Cam, PW, PH, { debugField: DbgField, trails: Sess.recentTrails, label: '4. 3D WIND DEBUG+TRAILS' });

const FullW = PW * 2, FullH = PH * 2;
const Sheet = Buffer.alloc(FullW * FullH * 4);
const blit = (src, ox, oy) =>
{
    for (let y = 0; y < PH; y++)
    {
        src.copy(Sheet, ((oy + y) * FullW + ox) * 4, y * PW * 4, (y + 1) * PW * 4);
    }
};
blit(P1, 0, 0);
blit(P2, PW, 0);
blit(P3, 0, PH);
blit(P4, PW, PH);

fs.writeFileSync(outPath, encodePngRgba(FullW, FullH, Sheet));
console.log(`Saved ${outPath} (${FullW}x${FullH}) — Eroded=${Sess.stats.erodedVolume.toFixed(3)} m³, Dep=${Sess.stats.depositedVolume.toFixed(3)} m³, MaxCarve=${(Sess.stats.maxCarveDepth * 100).toFixed(1)} cm, Trails=${Sess.recentTrails.length}, Arrows=${DbgField.arrows.length}`);
