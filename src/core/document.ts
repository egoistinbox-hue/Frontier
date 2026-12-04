/*============================================================================================================================================
                                                             DOCUMENT.TS
============================================================================================================================================*/
// 📄 Prop documents: defaults, cloning, modular child instances and normalisation when a file is opened.

import { composeDocument, resolvePalette, resolveParams, validateDefinition } from './runtime';
import { GENERATOR, SCHEMA_VERSION } from './container';
import type {
    ComponentDefinition,
    NestedInstance,
    Palette,
    Params,
    PropDocument,
    Vec3,
} from './types';

const IDENTITY: NestedInstance['transform'] = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };

export function nowIso(): string {
    return new Date().toISOString();
}

export function makeStableId(): string {
    const cryptoValue = globalThis.crypto as Crypto | undefined;
    if (cryptoValue?.randomUUID) return cryptoValue.randomUUID();
    const random = (length: number): string => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return `${random(8)}-${random(4)}-4${random(3)}-a${random(3)}-${random(12)}`;
}

export interface DocumentOptions {
    title?: string;
    author?: string;
    notes?: string;
    tags?: string[];
    params?: Params;
    palette?: Palette;
    children?: NestedInstance[];
}

export function createDocument(definition: ComponentDefinition, options: DocumentOptions = {}): PropDocument {
    const params = resolveParams(definition, options.params ?? {});
    const palette = resolvePalette(definition, options.palette ?? {});
    const timestamp = nowIso();

    return {
        title: options.title ?? definition.name,
        stableIdentifier: makeStableId(),
        componentId: definition.id,
        params,
        palette,
        children: options.children ?? [],
        // Keep colour parameters aligned with the resolved palette.
        metadata: {
            author: options.author ?? 'SolidArc User',
            createdUtc: timestamp,
            modifiedUtc: timestamp,
            notes: options.notes ?? definition.description,
            tags: options.tags ?? [...definition.tags],
            units: 'm',
            schemaVersion: SCHEMA_VERSION,
            generator: GENERATOR,
        },
        definition: snapshotDefinition(definition),
    };
}

/** Schema snapshot stored inside the document so a .solidarc always carries its own controls. */
export function snapshotDefinition(definition: ComponentDefinition): ComponentDefinition {
    const { build: _build, ...rest } = definition;
    return JSON.parse(JSON.stringify(rest)) as ComponentDefinition;
}

export function createInstance(componentId: string, slot: string, params: Params = {}, palette: Palette = {}): NestedInstance {
    return {
        slot,
        componentId,
        params,
        palette,
        children: [],
        transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    };
}

export function cloneDocument(document: PropDocument): PropDocument {
    const clone = JSON.parse(JSON.stringify(document)) as PropDocument;
    clone.stableIdentifier = makeStableId();
    clone.title = `${document.title} Copy`;
    clone.metadata.createdUtc = nowIso();
    clone.metadata.modifiedUtc = clone.metadata.createdUtc;
    return clone;
}

export interface NormalizeResult {
    document: PropDocument;
    issues: string[];
}

/** Makes an opened document safe: unknown params pruned, palette completed, children shaped, schema refreshed. */
export function normalizeDocument(
    document: PropDocument,
    definition: ComponentDefinition | undefined,
): NormalizeResult {
    const issues: string[] = [];

    if (!definition) {
        issues.push(`Component "${document.componentId}" is not available in this build`);
        return { document: { ...document, children: document.children ?? [] }, issues };
    }

    if (definition.custom) {
        const errors = validateDefinition(definition).filter((issue) => issue.level === 'error');
        for (const error of errors) issues.push(error.message);
    }

    const rawParams: Params = {};
    const knownKeys = new Set(definition.params.map((spec) => spec.key));
    for (const [key, value] of Object.entries(document.params ?? {})) {
        if (knownKeys.has(key)) rawParams[key] = value;
        else issues.push(`Dropped unknown parameter "${key}"`);
    }

    const forChildren: NestedInstance[] = Array.isArray(document.children) ? document.children : [];
    const palette = resolvePalette(definition, document.palette ?? {});
    const params = resolveParams(definition, rawParams, palette);

    for (const child of forChildren) {
        if (!child.transform) child.transform = { ...IDENTITY };
        if (!child.children) child.children = [];
        if (!child.palette) child.palette = {};
        if (!child.params) child.params = {};
    }

    return {
        document: {
            ...document,
            params,
            palette,
            children: forChildren,
            metadata: {
                author: document.metadata?.author ?? 'SolidArc',
                createdUtc: document.metadata?.createdUtc ?? nowIso(),
                modifiedUtc: nowIso(),
                notes: document.metadata?.notes ?? definition.description,
                tags: document.metadata?.tags ?? [...definition.tags],
                units: 'm',
                schemaVersion: SCHEMA_VERSION,
                generator: GENERATOR,
            },
            definition: snapshotDefinition(definition),
        },
        issues,
    };
}

/** Applies parameter edits and re-resolves dependent / gated values. */
export function withParams(document: PropDocument, definition: ComponentDefinition, patch: Params): PropDocument {
    const params = resolveParams(definition, { ...document.params, ...patch }, document.palette);
    return { ...document, params, metadata: { ...document.metadata, modifiedUtc: nowIso() } };
}

export function withPalette(document: PropDocument, definition: ComponentDefinition, patch: Palette): PropDocument {
    const palette = resolvePalette(definition, { ...document.palette, ...patch });
    return {
        ...document,
        palette,
        params: resolveParams(definition, document.params, palette),
        metadata: { ...document.metadata, modifiedUtc: nowIso() },
    };
}

export function addChild(document: PropDocument, componentId: string, slot = 'attachment'): PropDocument {
    return {
        ...document,
        children: [...document.children, createInstance(componentId, slot)],
        metadata: { ...document.metadata, modifiedUtc: nowIso() },
    };
}

export function updateChild(
    document: PropDocument,
    index: number,
    patch: Partial<NestedInstance>,
): PropDocument {
    return {
        ...document,
        children: document.children.map((child, position) => (position === index ? { ...child, ...patch } : child)),
        metadata: { ...document.metadata, modifiedUtc: nowIso() },
    };
}

export function removeChild(document: PropDocument, index: number): PropDocument {
    return {
        ...document,
        children: document.children.filter((_, position) => position !== index),
        metadata: { ...document.metadata, modifiedUtc: nowIso() },
    };
}

export interface DocumentBuild {
    geometries: Map<string, import('three').BufferGeometry>;
    stats: import('./runtime').BuildStats;
    issues: string[];
    palette: Palette;
    channels: import('./types').ChannelSpec[];
}

/** Composes the document (host + nested modular components) into merged, palette-slotted meshes. */
export function buildDocument(document: PropDocument, resolve: (id: string) => ComponentDefinition | undefined): DocumentBuild {
    const composed = composeDocument(document, { resolveComponent: resolve });
    const palette: Palette = {};
    const channelMap = new Map<string, import('./types').ChannelSpec>();

    const inherit = (node: { componentId: string; palette: Palette; children: NestedInstance[] }, inherited: Palette): void => {
        const definition = resolve(node.componentId);
        const local = { ...inherited, ...(node.palette ?? {}) };
        if (definition) {
            const resolved = resolvePalette(definition, local);
            Object.assign(palette, resolved);
            for (const channel of definition.channels) {
                const existing = channelMap.get(channel.key);
                if (!existing || (existing.visibleWhen && !channel.visibleWhen)) channelMap.set(channel.key, channel);
            }
            for (const child of node.children ?? []) inherit(child, resolved);
        } else {
            for (const child of node.children ?? []) inherit(child, local);
        }
    };
    inherit(document, {});

    return {
        geometries: composed.geometries,
        stats: composed.stats,
        issues: composed.issues,
        palette,
        channels: [...channelMap.values()],
    };
}

export function boundsSize(bounds: { min: Vec3; max: Vec3 }): Vec3 {
    return [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]];
}
