/*============================================================================================================================================
                                                             SCRIPTS/RENDER.TS
============================================================================================================================================*/
// 🖼️ Dependency-free software rasteriser used to bake library thumbnails from procedural geometry (no GPU required in CI).

import { deflateSync } from 'node:zlib';
import { buildComponent, resolvePalette, resolveParams } from '../src/core/runtime';
import type { ChannelSpec, ComponentDefinition, Palette } from '../src/core/types';

const DEFAULT_SIZE = 300;

function unit(vector: number[]): number[] {
    const length = Math.hypot(...vector) || 1;
    return vector.map((component) => component / length);
}

function cross(a: number[], b: number[]): number[] {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: number[], b: number[]): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function hexToRgb(hex: string): number[] {
    const value = hex.replace('#', '');
    return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PNG ENCODER
//------------------------------------------------------------------------------------------------------------------------

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
        let c = n;
        for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(buffer: Buffer): number {
    let crc = 0xffffffff;
    for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
    const stride = width * 3 + 1;
    const raw = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y += 1) {
        raw[y * stride] = 0;
        Buffer.from(rgb.buffer, y * width * 3, width * 3).copy(raw, y * stride + 1);
    }
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 2;
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', header),
        chunk('IDAT', deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        RASTERISER
//------------------------------------------------------------------------------------------------------------------------

export interface RenderOptions {
    size?: number;
    params?: Record<string, number | boolean | string>;
    palette?: Palette;
    /** Bake with a transparent-ready flat background colour. */
    background?: [number, number, number];
    supersample?: number;
}

export function renderDefinition(definition: ComponentDefinition, options: RenderOptions = {}): Buffer {
    const size = options.size ?? DEFAULT_SIZE;
    const supersample = options.supersample ?? 1;
    const renderSize = size * supersample;

    const resolved = resolveParams(definition, options.params ?? {});
    const palette = { ...resolvePalette(definition), ...(options.palette ?? {}) };
    const result = buildComponent(definition, resolved, palette);
    const channels = new Map<string, ChannelSpec>(definition.channels.map((channel) => [channel.key, channel]));

    const yaw = (-35 * Math.PI) / 180;
    const pitch = (22 * Math.PI) / 180;
    const eye = unit([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]);
    const forward = eye.map((component) => -component);
    const right = unit(cross(forward, [0, 1, 0]));
    const up = unit(cross(right, forward));
    const light = unit([0.45, 0.9, 0.3]);
    const rim = unit([-0.55, 0.18, -0.82]);

    interface Triangle {
        points: number[][];
        colour: [number, number, number];
        depth: number;
    }

    const triangles: Triangle[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const [slot, geometry] of result.geometries) {
        const channel = channels.get(slot);
        const base = hexToRgb(palette[slot] ?? channel?.default ?? '#999999');
        const position = geometry.getAttribute('position');
        const projected = new Float32Array(position.count * 3);
        for (let index = 0; index < position.count; index += 1) {
            const point = [position.getX(index), position.getY(index), position.getZ(index)];
            projected[index * 3] = dot(point, right);
            projected[index * 3 + 1] = dot(point, up);
            projected[index * 3 + 2] = dot(point, forward);
            minX = Math.min(minX, projected[index * 3]);
            maxX = Math.max(maxX, projected[index * 3]);
            minY = Math.min(minY, projected[index * 3 + 1]);
            maxY = Math.max(maxY, projected[index * 3 + 1]);
        }

        for (let index = 0; index < position.count; index += 3) {
            const a = [position.getX(index), position.getY(index), position.getZ(index)];
            const b = [position.getX(index + 1), position.getY(index + 1), position.getZ(index + 1)];
            const c = [position.getX(index + 2), position.getY(index + 2), position.getZ(index + 2)];
            const normal = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
            if (dot(normal, forward) > -0.01) continue;

            const glass = channel?.finish === 'glass';
            const emissive = channel?.finish === 'emissive';
            const shade = glass
                ? 1.08
                : emissive
                  ? 1.4
                  : 0.5 + 0.66 * Math.max(0, dot(normal, light)) + 0.22 * Math.max(0, dot(normal, rim));
            const colour = base.map((value) => Math.min(255, Math.max(0, Math.round(value * shade)))) as [number, number, number];
            triangles.push({
                points: [
                    [projected[index * 3], projected[index * 3 + 1], projected[index * 3 + 2]],
                    [projected[(index + 1) * 3], projected[(index + 1) * 3 + 1], projected[(index + 1) * 3 + 2]],
                    [projected[(index + 2) * 3], projected[(index + 2) * 3 + 1], projected[(index + 2) * 3 + 2]],
                ],
                colour,
                depth: (projected[index * 3 + 2] + projected[(index + 1) * 3 + 2] + projected[(index + 2) * 3 + 2]) / 3,
            });
        }
    }

    const background = options.background ?? [16, 22, 29];
    const canvas = new Uint8Array(renderSize * renderSize * 3);
    for (let y = 0; y < renderSize; y += 1) {
        const t = y / renderSize;
        for (let x = 0; x < renderSize; x += 1) {
            const index = (y * renderSize + x) * 3;
            const vignette = 1 - 0.35 * Math.hypot(x / renderSize - 0.5, y / renderSize - 0.5);
            canvas[index] = Math.min(255, Math.round((background[0] + 10 * (1 - t)) * vignette));
            canvas[index + 1] = Math.min(255, Math.round((background[1] + 13 * (1 - t)) * vignette));
            canvas[index + 2] = Math.min(255, Math.round((background[2] + 17 * (1 - t)) * vignette));
        }
    }

    const zbuffer = new Float32Array(renderSize * renderSize).fill(Infinity);
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const scale = Math.min((renderSize * 0.82) / spanX, (renderSize * 0.82) / spanY);
    const offsetX = renderSize / 2 - ((minX + maxX) / 2) * scale;
    const offsetY = renderSize / 2 + ((minY + maxY) / 2) * scale;

    triangles.sort((left, rightTriangle) => left.depth - rightTriangle.depth);

    for (const triangle of triangles) {
        const points = triangle.points.map(([x, y, z]) => [x * scale + offsetX, offsetY - y * scale, z]);
        const [p0, p1, p2] = points;
        const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
        if (Math.abs(area) < 1e-6) continue;

        const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
        const x1 = Math.min(renderSize - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
        const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
        const y1 = Math.min(renderSize - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
        const [r, g, b] = triangle.colour;

        for (let y = y0; y <= y1; y += 1) {
            for (let x = x0; x <= x1; x += 1) {
                const px = x + 0.5;
                const py = y + 0.5;
                const w0 = ((p1[0] - px) * (p2[1] - py) - (p2[0] - px) * (p1[1] - py)) / area;
                const w1 = ((p2[0] - px) * (p0[1] - py) - (p0[0] - px) * (p2[1] - py)) / area;
                const w2 = 1 - w0 - w1;
                if (w0 < -0.0002 || w1 < -0.0002 || w2 < -0.0002) continue;
                const z = w0 * p0[2] + w1 * p1[2] + w2 * p2[2];
                const pixel = y * renderSize + x;
                if (z >= zbuffer[pixel]) continue;
                zbuffer[pixel] = z;
                canvas[pixel * 3] = r;
                canvas[pixel * 3 + 1] = g;
                canvas[pixel * 3 + 2] = b;
            }
        }
    }

    if (supersample === 1) return encodePng(renderSize, renderSize, canvas);

    // Box-filter downscale keeps edges clean without a GPU.
    const out = new Uint8Array(size * size * 3);
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            const total = [0, 0, 0];
            for (let sy = 0; sy < supersample; sy += 1) {
                for (let sx = 0; sx < supersample; sx += 1) {
                    const index = ((y * supersample + sy) * renderSize + x * supersample + sx) * 3;
                    total[0] += canvas[index];
                    total[1] += canvas[index + 1];
                    total[2] += canvas[index + 2];
                }
            }
            const divisor = supersample ** 2;
            const index = (y * size + x) * 3;
            out[index] = Math.round(total[0] / divisor);
            out[index + 1] = Math.round(total[1] / divisor);
            out[index + 2] = Math.round(total[2] / divisor);
        }
    }
    return encodePng(size, size, out);
}
