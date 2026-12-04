import { describe, expect, it } from 'vitest';
import { builtinComponents } from '../src/props';
import { buildComponent, resolvePalette, resolveParams, validateDefinition } from '../src/core/runtime';
import type { ComponentDefinition } from '../src/core/types';

const definitions = builtinComponents;

function build(definition: ComponentDefinition, patch: Record<string, number | boolean | string> = {}) {
    const params = resolveParams(definition, { ...definition.params.reduce((bag, spec) => ({ ...bag, [spec.key]: spec.default }), {}), ...patch });
    const palette = resolvePalette(definition);
    return { params, result: buildComponent(definition, params, palette) };
}

describe('built-in component library', () => {
    it('exposes a substantial procedural library', () => {
        expect(definitions.length).toBeGreaterThanOrEqual(20);
        const categories = new Set(definitions.map((definition) => definition.category));
        expect(categories.size).toBeGreaterThanOrEqual(3);
    });

    it('uses unique ids and complete metadata', () => {
        const ids = new Set<string>();
        for (const definition of definitions) {
            expect(ids.has(definition.id), `duplicate id ${definition.id}`).toBe(false);
            ids.add(definition.id);
            expect(definition.name.length).toBeGreaterThan(2);
            expect(definition.description.length).toBeGreaterThan(20);
            expect(definition.tags.length).toBeGreaterThan(0);
        }
    });

    it('validates every schema without errors', () => {
        for (const definition of definitions) {
            const issues = validateDefinition(definition).filter((issue) => issue.level === 'error');
            expect(issues, `${definition.id}: ${issues.map((issue) => issue.message).join('; ')}`).toEqual([]);
        }
    });

    it('derives a complete colour palette for every prop', () => {
        for (const definition of definitions) {
            const palette = resolvePalette(definition);
            for (const channel of definition.channels) {
                expect(palette[channel.key], `${definition.id} missing ${channel.key}`).toMatch(/^#[0-9a-f]{6}$/i);
            }
            expect(definition.channels.length).toBeGreaterThan(0);
        }
    });

    it('generates geometry, valid normals and finite bounds everywhere', () => {
        for (const definition of definitions) {
            const { result } = build(definition);
            expect(result.geometries.size, `${definition.id} produced no slots`).toBeGreaterThan(0);
            expect(result.triangleCount, `${definition.id} produced no triangles`).toBeGreaterThan(10);
            expect(result.partCount).toBeGreaterThan(2);

            for (const [slot, geometry] of result.geometries) {
                const position = geometry.getAttribute('position');
                const normal = geometry.getAttribute('normal');
                expect(position, `${definition.id}/${slot} lacks positions`).toBeTruthy();
                expect(normal, `${definition.id}/${slot} lacks normals`).toBeTruthy();
                expect(position.count % 3).toBe(0);
                for (let index = 0; index < Math.min(position.count, 60); index += 1) {
                    expect(Number.isFinite(position.getX(index))).toBe(true);
                    expect(Number.isFinite(normal.getX(index))).toBe(true);
                }
            }

            for (const value of [...result.bounds.min, ...result.bounds.max]) {
                expect(Number.isFinite(value)).toBe(true);
            }
            const size = [
                result.bounds.max[0] - result.bounds.min[0],
                result.bounds.max[1] - result.bounds.min[1],
                result.bounds.max[2] - result.bounds.min[2],
            ];
            expect(Math.max(...size)).toBeGreaterThan(0.1);
            expect(Math.max(...size)).toBeLessThan(40);
        }
    });

    it('clamps parameters into their declared ranges', () => {
        for (const definition of definitions) {
            const extreme: Record<string, number> = {};
            for (const spec of definition.params) {
                if (spec.kind === 'float' || spec.kind === 'int') extreme[spec.key] = spec.key.includes('Count') || spec.kind === 'int' ? 1e6 : 1e6;
            }
            const params = resolveParams(definition, extreme);
            for (const spec of definition.params) {
                if (spec.kind !== 'float' && spec.kind !== 'int') continue;
                const value = Number(params[spec.key]);
                expect(value).toBeGreaterThanOrEqual(spec.min);
                expect(value).toBeLessThanOrEqual(spec.max);
                if (spec.kind === 'int') expect(Number.isInteger(value)).toBe(true);
            }
            expect(buildComponent(definition, params, resolvePalette(definition)).triangleCount).toBeGreaterThan(0);
        }
    });
});

describe('conditional controls', () => {
    it('reveals railing controls only when the railing boolean is on', () => {
        const stair = definitions.find((definition) => definition.id === 'stair')!;
        const gated = stair.params.filter((spec) => spec.visibleWhen);
        expect(gated.length).toBeGreaterThan(0);
        expect(gated.some((spec) => spec.key === 'railHeight')).toBe(true);
        expect(gated.some((spec) => spec.key === 'railStyle')).toBe(true);

        const withoutRailing = build(stair, { railing: false }).result;
        const withRailing = build(stair, { railing: true }).result;
        expect(withRailing.triangleCount).toBeGreaterThan(withoutRailing.triangleCount * 1.2);
        expect(withRailing.geometries.has('railingColor')).toBe(true);
        expect(withoutRailing.geometries.has('railingColor')).toBe(false);
    });

    it('drops glass colour only when glass infill is selected', () => {
        const railing = definitions.find((definition) => definition.id === 'railing')!;
        expect(build(railing, { style: 'glass' }).result.geometries.has('infillColor')).toBe(true);
        expect(build(railing, { style: 'square' }).result.geometries.has('infillColor')).toBe(false);
    });

    it('responds to footprint parameters', () => {
        const stair = definitions.find((definition) => definition.id === 'stair')!;
        const short = build(stair, { stepCount: 6, treadDepth: 0.3 }).result;
        const long = build(stair, { stepCount: 18, treadDepth: 0.3 }).result;
        expect(long.bounds.max[2] - long.bounds.min[2]).toBeGreaterThan(short.bounds.max[2] - short.bounds.min[2]);
        expect(long.triangleCount).toBeGreaterThan(short.triangleCount);
    });
});
