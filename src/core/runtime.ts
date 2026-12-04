/*============================================================================================================================================
                                                              RUNTIME.TS
============================================================================================================================================*/
// ⚙️ Parameter resolution + build pipeline: schema → clamped params → procedural geometry → merged, palette-slotted meshes.

import { BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createMeshKit } from './kit';
import { evaluateExpression, scopeFromParams } from './expr';
import type {
    BuildContext,
    BuildResult,
    ChannelSpec,
    ComponentDefinition,
    Condition,
    NestedInstance,
    Palette,
    ParamSpec,
    Params,
    PropDocument,
    Vec3,
} from './types';

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONDITIONS
//------------------------------------------------------------------------------------------------------------------------

export function evaluateCondition(condition: Condition | undefined, params: Params): boolean {
    if (!condition) return true;
    const value = params[condition.param];
    switch (condition.op) {
        case 'truthy':
            return Boolean(value);
        case 'falsy':
            return !value;
        case 'eq':
            return value === condition.value;
        case 'neq':
            return value !== condition.value;
        case 'gt':
            return Number(value) > Number(condition.value);
        case 'gte':
            return Number(value) >= Number(condition.value);
        case 'lt':
            return Number(value) < Number(condition.value);
        case 'lte':
            return Number(value) <= Number(condition.value);
        default:
            return true;
    }
}

export function isParamVisible(spec: ParamSpec, params: Params): boolean {
    return evaluateCondition(spec.visibleWhen, params);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   PARAMETER RESOLUTION
//------------------------------------------------------------------------------------------------------------------------

function clampNumber(value: number, spec: Extract<ParamSpec, { kind: 'float' | 'int' }>): number {
    const rounded = spec.kind === 'int' ? Math.round(value) : value;
    return Math.min(Math.max(rounded, spec.min), spec.max);
}

/** Full parameter bag for a component: defaults, derived defaults, then clamped/validated user values. */
export function resolveParams(def: ComponentDefinition, raw: Params = {}, palette: Palette = {}): Params {
    const params: Params = {};
    const scope = scopeFromParams(raw);

    for (const spec of def.params) {
        const provided = raw[spec.key];

        if (spec.kind === 'bool') {
            params[spec.key] = typeof provided === 'boolean' ? provided : spec.default;
            continue;
        }
        if (spec.kind === 'enum') {
            const fallback = spec.default;
            const candidate = typeof provided === 'string' ? provided : fallback;
            params[spec.key] = spec.options.some((option) => option.value === candidate) ? candidate : fallback;
            continue;
        }
        if (spec.kind === 'color') {
            const channelDefault = palette[spec.channel];
            params[spec.key] = channelDefault ?? (typeof provided === 'string' ? provided : spec.default);
            continue;
        }

        let value: number;
        if (typeof provided === 'number' && Number.isFinite(provided)) {
            value = provided;
        } else if (typeof provided === 'string' && provided.trim() !== '') {
            value = evaluateExpression(provided, { ...scope, ...scopeFromParams(params) }, spec.default);
        } else if (spec.derive) {
            value = evaluateExpression(spec.derive, { ...scope, ...scopeFromParams(params) }, spec.default);
        } else {
            value = spec.default;
        }
        params[spec.key] = clampNumber(value, spec);
    }

    return params;
}

/** Effective colour per channel: document palette override wins, then the channel default. */
export function resolvePalette(def: ComponentDefinition, overrides: Palette = {}): Palette {
    const palette: Palette = {};
    for (const channel of def.channels) palette[channel.key] = overrides[channel.key] ?? channel.default;
    return palette;
}

export function channelSpecsVisible(def: ComponentDefinition, params: Params): ChannelSpec[] {
    return def.channels.filter((channel) => evaluateCondition(channel.visibleWhen, params));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SCHEMA VALIDATION
//------------------------------------------------------------------------------------------------------------------------

export interface SchemaIssue {
    level: 'error' | 'warning';
    message: string;
}

/** Structural checks so custom/user components cannot smuggle in invalid controls. */
export function validateDefinition(def: ComponentDefinition): SchemaIssue[] {
    const issues: SchemaIssue[] = [];
    const keys = new Set<string>();

    if (!/^[a-z][a-z0-9-]*$/i.test(def.id)) issues.push({ level: 'error', message: `Invalid component id "${def.id}"` });
    if (!def.params.length) issues.push({ level: 'warning', message: 'Component exposes no parameters' });

    for (const spec of def.params) {
        if (keys.has(spec.key)) issues.push({ level: 'error', message: `Duplicate parameter "${spec.key}"` });
        keys.add(spec.key);
        if (!/^[a-z][a-zA-Z0-9_]*$/.test(spec.key)) {
            issues.push({ level: 'error', message: `Parameter key "${spec.key}" must be camelCase/alphanumeric` });
        }
        if (spec.kind === 'float' || spec.kind === 'int') {
            if (!(spec.min <= spec.default && spec.default <= spec.max)) {
                issues.push({ level: 'warning', message: `"${spec.key}" default outside its min/max range` });
            }
            if (spec.min >= spec.max) issues.push({ level: 'error', message: `"${spec.key}" has an empty range` });
            if (spec.kind === 'int' && !Number.isInteger(spec.step)) {
                issues.push({ level: 'warning', message: `"${spec.key}" integer step should be whole` });
            }
            if (spec.kind === 'int' && !Number.isInteger(spec.default)) {
                issues.push({ level: 'error', message: `"${spec.key}" integer default must be whole` });
            }
        }
        if (spec.kind === 'enum' && !spec.options.some((option) => option.value === spec.default)) {
            issues.push({ level: 'error', message: `"${spec.key}" default is not one of its options` });
        }
        if (spec.kind === 'color' && !/^#[0-9a-f]{6}$/i.test(spec.default)) {
            issues.push({ level: 'warning', message: `"${spec.key}" colour should be #rrggbb` });
        }
        if (spec.visibleWhen && !keys.has(spec.visibleWhen.param) && !def.params.some((entry) => entry.key === spec.visibleWhen!.param)) {
            issues.push({
                level: 'warning',
                message: `"${spec.key}" is gated by unknown parameter "${spec.visibleWhen.param}"`,
            });
        }
    }

    const channelKeys = new Set<string>();
    for (const channel of def.channels) {
        if (channelKeys.has(channel.key)) issues.push({ level: 'error', message: `Duplicate colour channel "${channel.key}"` });
        channelKeys.add(channel.key);
    }

    for (const [slotKey, slot] of (def.slots ?? []).map((slot) => [slot.key, slot] as const)) {
        if (!slot.accepts.length) issues.push({ level: 'warning', message: `Slot "${slotKey}" accepts no components` });
        if (!slot.defaultComponent) issues.push({ level: 'warning', message: `Slot "${slotKey}" has no default component` });
    }

    return issues;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BUILD PIPELINE
//------------------------------------------------------------------------------------------------------------------------

export interface BuildStats {
    triangleCount: number;
    partCount: number;
    instanceCount: number;
    slots: number;
    bounds: { min: Vec3; max: Vec3 };
    size: Vec3;
}

export interface ComposedBuild {
    geometries: Map<string, BufferGeometry>;
    stats: BuildStats;
    issues: string[];
}

function makeBuildContext(def: ComponentDefinition, params: Params, palette: Palette): { ctx: BuildContext; finish: () => BuildResult } {
    const kit = createMeshKit();
    const scope = scopeFromParams(params);

    const number = (key: string, fallback = 0): number => {
        const value = params[key];
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string') return evaluateExpression(value, scope, fallback);
        return fallback;
    };

    const ctx: BuildContext = {
        params,
        palette,
        kit,
        num: number,
        bool: (key, fallback = false) => {
            const value = params[key];
            return typeof value === 'boolean' ? value : fallback;
        },
        str: (key, fallback = '') => {
            const value = params[key];
            return typeof value === 'string' ? value : fallback;
        },
        visible: (key) => {
            const spec = def.params.find((entry) => entry.key === key);
            if (!spec) return true;
            return isParamVisible(spec, params);
        },
    };

    return { ctx, finish: () => kit.finish() };
}

/** Generates one component in isolation (no nested instances). */
export function buildComponent(def: ComponentDefinition, params: Params, palette: Palette): BuildResult {
    if (def.build) {
        const { ctx, finish } = makeBuildContext(def, params, palette);
        def.build(ctx);
        return finish();
    }

    if (def.parts?.length) {
        const { ctx, finish } = makeBuildContext(def, params, palette);
        buildRecipe(def, params, ctx);
        return finish();
    }

    return {
        geometries: new Map(),
        bounds: { min: [0, 0, 0], max: [0, 0, 0] },
        triangleCount: 0,
        partCount: 0,
    };
}

/** Data-driven parts: sizes/positions are expressions over the parameter bag. */
function buildRecipe(def: ComponentDefinition, params: Params, ctx: BuildContext): void {
    const scope = scopeFromParams(params);
    const num = (expression: string | undefined, fallback = 0): number =>
        expression === undefined ? fallback : evaluateExpression(expression, scope, fallback);
    const vec = (value: [string, string, string] | undefined, fallback: Vec3): Vec3 =>
        value ? [num(value[0], fallback[0]), num(value[1], fallback[1]), num(value[2], fallback[2])] : fallback;

    for (const part of def.parts ?? []) {
        if (!evaluateCondition(part.visibleWhen, params)) continue;
        const position = vec(part.position, [0, 0, 0]);
        const rotation = vec(part.rotation, [0, 0, 0]);
        const slot = part.slot;

        switch (part.kind) {
            case 'box':
                ctx.kit.box(vec(part.size, [0.1, 0.1, 0.1]), position, { rotation, slot });
                break;
            case 'cylinder':
                ctx.kit.cylinder({
                    radius: num(part.radius, 0.05),
                    radiusTop: part.radiusTop ? num(part.radiusTop, 0.05) : undefined,
                    height: num(part.height, 0.5),
                    position,
                    rotation,
                    segments: part.segments ?? 20,
                    slot,
                });
                break;
            case 'sphere':
                ctx.kit.sphere({ radius: num(part.radius, 0.1), position, slot, segments: part.segments });
                break;
            case 'cone':
                ctx.kit.cone({ radius: num(part.radius, 0.1), height: num(part.height, 0.3), position, rotation, slot });
                break;
            case 'torus':
                ctx.kit.torus({ radius: num(part.radius, 0.1), tube: num(part.tube, 0.02), position, rotation, slot });
                break;
            case 'beam':
                ctx.kit.beam(
                    vec(part.from, [0, 0, 0]),
                    vec(part.to, [0, 1, 0]),
                    num(part.width, 0.05),
                    num(part.depth ?? part.width, 0.05),
                    slot,
                );
                break;
        }
    }
}

function matrixFromTransform(transform: NestedInstance['transform']): Matrix4 {
    const quaternion = new Quaternion().setFromEuler(
        new Euler(transform.rotation[0], transform.rotation[1], transform.rotation[2], 'XYZ'),
    );
    return new Matrix4().compose(
        new Vector3(transform.position[0], transform.position[1], transform.position[2]),
        quaternion,
        new Vector3(transform.scale[0], transform.scale[1], transform.scale[2]),
    );
}

function mergeInto(target: Map<string, BufferGeometry>, source: Map<string, BufferGeometry>, matrix?: Matrix4): void {
    for (const [slot, geometry] of source) {
        const cloned = geometry.clone();
        if (matrix) cloned.applyMatrix4(matrix);
        const existing = target.get(slot);
        if (!existing) {
            target.set(slot, cloned);
            continue;
        }
        const merged = mergeGeometries([existing, cloned], false);
        existing.dispose();
        cloned.dispose();
        if (merged) target.set(slot, merged);
        else target.set(slot, geometry.clone());
    }
}

export interface ComposeOptions {
    resolveComponent: (id: string) => ComponentDefinition | undefined;
    /** Extra offset applied to a nested instance (mount point supplied by the host's socket). */
    mountFor?: (hostId: string, slot: string, hostParams: Params) => NestedInstance['transform'] | undefined;
}

const IDENTITY_TRANSFORM: NestedInstance['transform'] = {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
};

export function composeDocument(doc: PropDocument, options: ComposeOptions): ComposedBuild {
    const issues: string[] = [];
    const geometries = new Map<string, BufferGeometry>();
    const palette = doc.palette ?? {};
    let triangleCount = 0;
    let partCount = 0;
    let instanceCount = 0;
    const boundsMin = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
    const boundsMax = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);

    const walk = (instance: { componentId: string; params: Params; palette: Palette; children: NestedInstance[] }, matrix: Matrix4, depth: number): void => {
        if (depth > 8) {
            issues.push('Nested components exceeded the maximum depth (8)');
            return;
        }
        const definition = options.resolveComponent(instance.componentId);
        if (!definition) {
            issues.push(`Unknown component "${instance.componentId}"`);
            return;
        }

        const resolved = resolveParams(definition, instance.params, { ...palette, ...instance.palette });
        const resolvedPalette = resolvePalette(definition, { ...palette, ...instance.palette });
        const result = buildComponent(definition, resolved, resolvedPalette);
        instanceCount += 1;
        triangleCount += result.triangleCount;
        partCount += result.partCount;

        for (const geometry of result.geometries.values()) {
            geometry.computeBoundingBox();
            const box = geometry.boundingBox;
            if (box) {
                const min = box.min.clone().applyMatrix4(matrix);
                const max = box.max.clone().applyMatrix4(matrix);
                boundsMin.min(min);
                boundsMax.max(max);
                // axis-aligned envelope of the transformed corners
                for (const corner of [box.min, box.max]) {
                    const point = corner.clone().applyMatrix4(matrix);
                    boundsMin.min(point);
                    boundsMax.max(point);
                }
            }
        }
        mergeInto(geometries, result.geometries, matrix);
        for (const geometry of result.geometries.values()) geometry.dispose();

        for (const child of instance.children ?? []) {
            const mount = options.mountFor?.(definition.id, child.slot, resolved) ?? IDENTITY_TRANSFORM;
            const childMatrix = matrix.clone().multiply(matrixFromTransform(offsetTransform(child.transform, mount)));
            walk(child, childMatrix, depth + 1);
        }
    };

    walk(doc, new Matrix4(), 0);

    const hasBounds = Number.isFinite(boundsMin.x);
    const min: Vec3 = hasBounds ? [boundsMin.x, boundsMin.y, boundsMin.z] : [0, 0, 0];
    const max: Vec3 = hasBounds ? [boundsMax.x, boundsMax.y, boundsMax.z] : [0, 0, 0];

    return {
        geometries,
        issues,
        stats: {
            triangleCount,
            partCount,
            instanceCount,
            slots: geometries.size,
            bounds: { min, max },
            size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
        },
    };
}

function offsetTransform(base: NestedInstance['transform'], mount: NestedInstance['transform']): NestedInstance['transform'] {
    return {
        position: [
            base.position[0] + mount.position[0],
            base.position[1] + mount.position[1],
            base.position[2] + mount.position[2],
        ],
        rotation: [
            base.rotation[0] + mount.rotation[0],
            base.rotation[1] + mount.rotation[1],
            base.rotation[2] + mount.rotation[2],
        ],
        scale: [base.scale[0] * mount.scale[0], base.scale[1] * mount.scale[1], base.scale[2] * mount.scale[2]],
    };
}
