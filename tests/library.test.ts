import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSolidArc, encodeSolidArc } from '../src/core/container';
import { createDocument } from '../src/core/document';
import { ComponentRegistry, registry } from '../src/core/registry';
import { buildComponent, resolvePalette, resolveParams } from '../src/core/runtime';
import type { ComponentDefinition } from '../src/core/types';

const libraryDir = resolve(process.cwd(), 'Content/SolidArc/Props');
const files = readdirSync(libraryDir).filter((file) => file.endsWith('.solidarc'));

describe('shipped .solidarc prop library', () => {
    it('ships a file for every built-in component', () => {
        expect(files.length).toBe(registry.list().length);
        const catalogue = JSON.parse(readFileSync(resolve(libraryDir, 'index.json'), 'utf8'));
        expect(catalogue.count).toBe(files.length);
        expect(catalogue.props.length).toBe(files.length);
    });

    it('decodes every seed file with schema, palette and baked geometry intact', () => {
        for (const file of files) {
            const bytes = new Uint8Array(readFileSync(resolve(libraryDir, file)));
            const bundle = decodeSolidArc(bytes);
            expect(bundle.sections).toContain('AuthoringDocument');
            expect(bundle.sections).toContain('ComponentSchema');
            expect(bundle.sections).toContain('EmbeddedGeometry');

            const definition = registry.get(bundle.document.componentId);
            expect(definition, `${file} references ${bundle.document.componentId}`).toBeTruthy();
            expect(bundle.definition?.params.length).toBe(definition!.params.length);
            expect(bundle.document.palette[definition!.channels[0].key]).toMatch(/^#[0-9a-f]{6}$/i);
            expect(bundle.bakedGeometry?.length, `${file} baked slots`).toBeGreaterThan(0);

            const bakedTriangles = bundle.bakedGeometry!.reduce((sum, slot) => sum + slot.positions.length / 9, 0);
            expect(bakedTriangles).toBeGreaterThan(10);
        }
    });

    it('writes the engine-style quoted TOML header', () => {
        const bytes = new Uint8Array(readFileSync(resolve(libraryDir, 'bench.solidarc')));
        const header = new TextDecoder().decode(bytes.subarray(0, 4096));
        expect(header.startsWith('# Frontier Sectioned Document Container')).toBe(true);
        expect(header).toContain("['.DocumentHeader']");
        expect(header).toContain("Format = 'SolidArc'");
        expect(header).toContain("[Appearance.ColourChannels]");
        expect(header).toContain("[['.SectionDirectory']]");
    });
});

describe('data-driven recipe components', () => {
    const workbench = registry.get('workbench')!;
    const planter = registry.get('planter')!;

    it('generates geometry from expression-bound primitives', () => {
        const small = buildComponent(workbench, resolveParams(workbench, { length: 1.2 }), resolvePalette(workbench));
        const large = buildComponent(workbench, resolveParams(workbench, { length: 3 }), resolvePalette(workbench));
        expect(large.bounds.max[0] - large.bounds.min[0]).toBeGreaterThan(small.bounds.max[0] - small.bounds.min[0]);
        expect(workbench.parts?.length).toBeGreaterThan(5);
        expect(workbench.build).toBeUndefined();
    });

    it('honours conditional parts', () => {
        const withShelf = buildComponent(workbench, resolveParams(workbench, { underShelf: true }), resolvePalette(workbench));
        const noShelf = buildComponent(workbench, resolveParams(workbench, { underShelf: false }), resolvePalette(workbench));
        expect(withShelf.geometries.has('shelfColor')).toBe(true);
        expect(noShelf.geometries.has('shelfColor')).toBe(false);

        const soil = buildComponent(planter, resolveParams(planter, { soil: true }), resolvePalette(planter));
        const bare = buildComponent(planter, resolveParams(planter, { soil: false }), resolvePalette(planter));
        expect(soil.geometries.has('soilColor')).toBe(true);
        expect(bare.geometries.has('soilColor')).toBe(false);
    });

    it('travels to another machine as a self-describing component', () => {
        const custom: ComponentDefinition = { ...workbench, id: 'qa-workbench', name: 'QA Workbench', custom: true };
        const source = createDocument(custom);
        const bytes = encodeSolidArc({ document: source, definition: custom });

        // Fresh registry without the custom component: opening the file must be enough to restore it.
        const fresh = new ComponentRegistry(registry.list().filter((definition) => definition.id !== 'qa-workbench'));
        expect(fresh.get('qa-workbench')).toBeUndefined();

        const bundle = decodeSolidArc(bytes);
        expect(bundle.definition?.params.length).toBe(custom.params.length);
        expect(bundle.definition?.parts?.length).toBe(custom.parts?.length);
        expect(bundle.definition?.build).toBeUndefined();

        fresh.register(bundle.definition!, { replace: true });
        const restored = fresh.get('qa-workbench')!;
        const result = buildComponent(restored, resolveParams(restored, { underShelf: false }), resolvePalette(restored));
        expect(result.triangleCount).toBeGreaterThan(10);
        expect(result.geometries.has('shelfColor')).toBe(false);
    });
});
