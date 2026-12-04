import { describe, expect, it } from 'vitest';
import {
    BINARY_ALIGNMENT,
    BINARY_BOUNDARY,
    CONTAINER_SUFFIX,
    decodeBakedGeometry,
    decodeSolidArc,
    encodeBakedGeometry,
    encodeSolidArc,
    solidArcFileName,
} from '../src/core/container';
import { buildDocument, createDocument, createInstance, normalizeDocument, withPalette, withParams } from '../src/core/document';
import { addChild, cloneDocument } from '../src/core/document';
import { registry } from '../src/core/registry';

const stair = registry.get('stair')!;
const railing = registry.get('railing')!;

function decode(bytes: Uint8Array) {
    return decodeSolidArc(bytes);
}

describe('.solidarc container', () => {
    it('round-trips a parametric component document', () => {
        const document = createDocument(stair, { title: 'Loading Dock Stair' });
        const bytes = encodeSolidArc({ document, definition: stair });
        const text = new TextDecoder().decode(bytes.subarray(0, 4000));
        expect(text.startsWith('# Frontier Sectioned Document Container')).toBe(true);
        expect(text).toContain("Format = 'SolidArc'");
        expect(text).toContain(BINARY_BOUNDARY.trim());

        const bundle = decode(bytes);
        expect(bundle.document.title).toBe('Loading Dock Stair');
        expect(bundle.document.componentId).toBe('stair');
        expect(bundle.document.stableIdentifier).toBe(document.stableIdentifier);
        expect(bundle.document.params).toEqual(document.params);
        expect(bundle.sections).toContain('AuthoringDocument');
        expect(bundle.sections).toContain('ComponentSchema');
        expect(bundle.definition?.params.length).toBe(stair.params.length);
        expect(bundle.definition?.build).toBeUndefined();
    });

    it('keeps schema, gated controls and colour channels inside the file', () => {
        const document = withParams(createDocument(stair), stair, { railing: true, railStyle: 'glass' });
        const bundle = decode(encodeSolidArc({ document, definition: stair }));
        const railHeight = bundle.definition?.params.find((spec) => spec.key === 'railHeight');
        expect(railHeight?.visibleWhen).toEqual({ param: 'railing', op: 'truthy', value: undefined });
        expect(bundle.definition?.channels.map((channel) => channel.key)).toContain('glassColor');
        expect(bundle.document.palette.glassColor).toMatch(/^#/);
    });

    it('aligns binary sections and stores absolute offsets', () => {
        const document = createDocument(stair);
        const bytes = encodeSolidArc({ document, definition: stair });
        const text = new TextDecoder().decode(bytes.subarray(0, 64 * 1024));
        const boundary = text.indexOf(BINARY_BOUNDARY);
        const header = text.slice(0, boundary);
        const offsets = [...header.matchAll(/ByteOffset = '(\d+)'/g)].map((match) => Number(match[1]));
        expect(offsets.length).toBeGreaterThanOrEqual(2);
        for (const offset of offsets) expect(offset % BINARY_ALIGNMENT).toBe(0);
    });

    it('bakes geometry and preview images into optional sections', () => {
        const document = createDocument(stair);
        const build = buildDocument(document, (id) => registry.get(id));
        const preview = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        const bytes = encodeSolidArc(
            { document, definition: stair },
            {
                bakedGeometry: build.geometries,
                previewPng: preview,
                metrics: {
                    partCount: build.stats.partCount,
                    triangleCount: build.stats.triangleCount,
                    instanceCount: build.stats.instanceCount,
                    boundsMin: build.stats.bounds.min,
                    boundsMax: build.stats.bounds.max,
                    compileMilliseconds: 12.5,
                },
            },
        );

        const bundle = decode(bytes);
        expect(bundle.sections).toContain('EmbeddedGeometry');
        expect(bundle.sections).toContain('PreviewImage');
        expect(bundle.previewDataUrl?.startsWith('data:image/png;base64,')).toBe(true);
        expect(bundle.metrics?.triangleCount).toBe(build.stats.triangleCount);

        expect(bundle.bakedGeometry?.length).toBe(build.geometries.size);
        expect(bundle.bakedGeometry?.[0].positions.length).toBeGreaterThan(0);
        expect(() => decodeBakedGeometry(new Uint8Array([2, 0, 255, 255]))).toThrow(/truncated/);
    });

    it('round-trips baked slot geometry exactly', () => {
        const document = createDocument(railing);
        const build = buildDocument(document, (id) => registry.get(id));
        const encoded = encodeBakedGeometry(build.geometries);
        const slots = decodeBakedGeometry(encoded);
        expect(slots.length).toBe(build.geometries.size);
        for (const slot of slots) {
            const source = build.geometries.get(slot.slot)!;
            const position = source.getAttribute('position');
            expect(slot.positions.length).toBe(position.count * 3);
            expect(slot.positions[0]).toBeCloseTo(position.getX(0), 5);
            expect(slot.positions[slot.positions.length - 1]).toBeCloseTo(position.getZ(position.count - 1), 5);
        }
    });

    it('carries modular child instances', () => {
        const base = createDocument(stair);
        const nested = addChild(base, 'railing', 'railing');
        nested.children[0].transform.position = [0, 2.6, 3.5];
        const bundle = decode(encodeSolidArc({ document: nested, definition: stair }));
        expect(bundle.document.children).toHaveLength(1);
        expect(bundle.document.children[0].componentId).toBe('railing');
        expect(bundle.document.children[0].transform.position).toEqual([0, 2.6, 3.5]);
    });

    it('rejects tampered payloads and non-solidarc files', () => {
        const document = createDocument(stair);
        const bytes = encodeSolidArc({ document, definition: stair });

        const headerText = new TextDecoder().decode(bytes.subarray(0, 64 * 1024));
        const firstOffset = Number(/ByteOffset = '(\d+)'/.exec(headerText)?.[1] ?? 0);
        expect(firstOffset).toBeGreaterThan(0);
        const corrupt = bytes.slice();
        corrupt[firstOffset + 12] ^= 0xff;
        expect(() => decode(corrupt)).toThrow(/Checksum mismatch|JSON/);

        expect(() => decode(new Uint8Array(64))).toThrow(/too small|BOUNDARY/i);
        const junk = new TextEncoder().encode('Format = "SolidArc"\nTitle = "x"\n');
        expect(() => decode(junk)).toThrow();
    });

    it('normalises documents whose schema drifted', () => {
        const document = createDocument(stair);
        const drifted = {
            ...document,
            params: { ...document.params, stepCount: 999, notAParam: 4, railing: 'yes' },
        };
        const result = normalizeDocument(drifted as never, stair);
        expect(result.document.params.stepCount).toBe(40);
        expect(result.document.params.railing).toBe(true);
        expect('notAParam' in result.document.params).toBe(false);
        expect(result.issues.some((issue) => issue.includes('notAParam'))).toBe(true);
        expect(() => decode(encodeSolidArc({ document: result.document, definition: stair }))).not.toThrow();
    });

    it('preserves palette overrides through save + load', () => {
        const recoloured = withPalette(createDocument(railing), railing, { frameColor: '#ff0055' });
        const bundle = decode(encodeSolidArc({ document: recoloured, definition: railing }));
        expect(bundle.document.palette.frameColor).toBe('#ff0055');
    });

    it('copies documents without reusing identifiers', () => {
        const original = createDocument(stair);
        const copy = cloneDocument(original);
        expect(copy.stableIdentifier).not.toBe(original.stableIdentifier);
        expect(copy.title).toContain('Copy');
    });

    it('creates child instances with complete defaults', () => {
        const instance = createInstance('railing', 'guard');
        expect(instance.children).toEqual([]);
        expect(instance.transform.scale).toEqual([1, 1, 1]);
        expect(solidArcFileName('Dock Stair 01')).toBe(`dock-stair-01${CONTAINER_SUFFIX}`);
    });
});
