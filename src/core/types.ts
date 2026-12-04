/*============================================================================================================================================
                                                              TYPES.TS
============================================================================================================================================*/
// 🧩 Shared type vocabulary for SolidArc parametric components, documents and containers.

import type { BufferGeometry } from 'three';

//------------------------------------------------------------------------------------------------------------------------
//                                                        PARAMETERS
//------------------------------------------------------------------------------------------------------------------------

export type ParamValue = number | boolean | string;

/** Conditions let a control reveal further controls (e.g. railing = true unlocks railing height / post spacing). */
export type ConditionOp = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'truthy' | 'falsy';

export interface Condition {
    param: string;
    op: ConditionOp;
    value?: ParamValue;
}

export interface ParamSpecBase {
    key: string;
    label: string;
    group: string;
    description?: string;
    /** Control is only shown / applied when this condition holds. */
    visibleWhen?: Condition;
    /** Marks an advanced control that the inspector keeps collapsed by default. */
    advanced?: boolean;
}

export interface FloatParamSpec extends ParamSpecBase {
    kind: 'float' | 'int';
    default: number;
    min: number;
    max: number;
    step: number;
    unit?: string;
    /** Optional expression for a derived default (evaluated against sibling parameters). */
    derive?: string;
}

export interface BoolParamSpec extends ParamSpecBase {
    kind: 'bool';
    default: boolean;
}

export interface EnumOption {
    value: string;
    label: string;
}

export interface EnumParamSpec extends ParamSpecBase {
    kind: 'enum';
    default: string;
    options: EnumOption[];
}

export interface ColorParamSpec extends ParamSpecBase {
    kind: 'color';
    default: string;
    /** Named colour channel — documents store overrides per channel, so palettes travel between props. */
    channel: string;
    /** Surface response used by the viewer material. */
    finish?: ChannelFinish;
}

export type ParamSpec = FloatParamSpec | BoolParamSpec | EnumParamSpec | ColorParamSpec;

export type Params = Record<string, ParamValue>;

//------------------------------------------------------------------------------------------------------------------------
//                                                    COLOUR CHANNELS
//------------------------------------------------------------------------------------------------------------------------

export type ChannelFinish = 'matte' | 'satin' | 'metal' | 'polished' | 'glass' | 'emissive' | 'rubber';

export interface ChannelSpec {
    key: string;
    label: string;
    default: string;
    finish: ChannelFinish;
    visibleWhen?: Condition;
}

export type Palette = Record<string, string>;

//------------------------------------------------------------------------------------------------------------------------
//                                                   MODULAR SLOTS
//------------------------------------------------------------------------------------------------------------------------

/** A socket that accepts another parametric component (railing on a stair, lamp on a post, …). */
export interface SlotSpec {
    key: string;
    label: string;
    /** Component ids or categories accepted by the slot. */
    accepts: string[];
    /** Component instantiated when the socket is switched on. */
    defaultComponent?: string;
    /** Condition that switches the socket on (usually a boolean parameter on the host). */
    enabledBy?: Condition;
    description?: string;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   RECIPE PRIMITIVES
//------------------------------------------------------------------------------------------------------------------------

export type PrimitiveKind = 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus' | 'beam';

/**
 * A data-driven part. Sizes / positions are expressions over parameters, so custom modular components can be authored
 * in-app and saved without writing code. `beam` builds a box between two points (rails, stringers, ladders, braces).
 */
export interface RecipePart {
    id: string;
    kind: PrimitiveKind;
    slot: string;
    visibleWhen?: Condition;
    /** Expression strings; numeric fields support arithmetic over parameter keys. */
    size?: [string, string, string];
    position?: [string, string, string];
    rotation?: [string, string, string];
    radius?: string;
    radiusTop?: string;
    radiusBottom?: string;
    height?: string;
    tube?: string;
    /** beam endpoints, expression strings in metres */
    from?: [string, string, string];
    to?: [string, string, string];
    width?: string;
    depth?: string;
    segments?: number;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   COMPONENT DEFINITION
//------------------------------------------------------------------------------------------------------------------------

export interface ComponentDefinition {
    id: string;
    name: string;
    category: string;
    description: string;
    tags: string[];
    /** Major dimension shown in the library card, e.g. "rise 2.6 m". */
    signature?: string;
    params: ParamSpec[];
    channels: ChannelSpec[];
    slots?: SlotSpec[];
    /** Built-in components execute this generator. */
    build?: (ctx: BuildContext) => void;
    /** Data-driven custom components supply parts instead of code. */
    parts?: RecipePart[];
    /** Component is authored by the user inside SolidArc. */
    custom?: boolean;
    version?: number;
}

export interface BuildContext {
    params: Readonly<Params>;
    palette: Readonly<Palette>;
    num: (key: string, fallback?: number) => number;
    bool: (key: string, fallback?: boolean) => boolean;
    str: (key: string, fallback?: string) => string;
    visible: (key: string) => boolean;
    kit: MeshKit;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    GEOMETRY KIT
//------------------------------------------------------------------------------------------------------------------------

export type Vec3 = [number, number, number];

export interface MeshKit {
    box(size: Vec3, position?: Vec3, options?: { rotation?: Vec3; slot?: string }): void;
    cylinder(options: {
        radius: number;
        radiusTop?: number;
        height: number;
        position?: Vec3;
        axis?: 'x' | 'y' | 'z';
        segments?: number;
        slot?: string;
        rotation?: Vec3;
    }): void;
    sphere(options: { radius: number; position?: Vec3; segments?: number; slot?: string }): void;
    /** Half-ellipsoid dome sitting on its rim (umbrella canopies, shells, cowls). */
    dome(options: { radius: number; height: number; position?: Vec3; segments?: number; slot?: string }): void;
    cone(options: { radius: number; height: number; position?: Vec3; segments?: number; slot?: string; rotation?: Vec3 }): void;
    torus(options: { radius: number; tube: number; position?: Vec3; rotation?: Vec3; slot?: string; arc?: number }): void;
    /** Box of `width` x `depth` spanning point a → point b (rail runs, stringers, braces). */
    beam(a: Vec3, b: Vec3, width: number, depth: number, slot?: string): void;
    /** Vertical prism standing on the line a → b — trapezoidal glass/mesh panels that follow a slope. */
    panel(a: Vec3, b: Vec3, height: number, thickness: number, slot?: string): void;
    /** Extruded 2D profile in the XY plane, extruded along +Z. */
    extrude(points: Array<[number, number]>, depth: number, position?: Vec3, rotation?: Vec3, slot?: string): void;
    /** Extruded profile with a rectangular hole (picture frames, flanges, rings). */
    extrudeWithHole(
        outer: Array<[number, number]>,
        hole: Array<[number, number]>,
        depth: number,
        position?: Vec3,
        rotation?: Vec3,
        slot?: string,
    ): void;
}

export interface BuildResult {
    geometries: Map<string, BufferGeometry>;
    bounds: { min: Vec3; max: Vec3 };
    triangleCount: number;
    partCount: number;
}

export interface MeshKitInternal extends MeshKit {
    finish(): BuildResult;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PROP DOCUMENT
//------------------------------------------------------------------------------------------------------------------------

export interface NestedInstance {
    slot: string;
    componentId: string;
    params: Params;
    palette: Palette;
    children: NestedInstance[];
    transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
}

export interface PropDocument {
    title: string;
    stableIdentifier: string;
    componentId: string;
    params: Params;
    palette: Palette;
    children: NestedInstance[];
    metadata: DocumentMetadata;
    /** Snapshot of the component schema, embedded so a .solidarc fully describes its own controls. */
    definition?: ComponentDefinition;
}

export interface DocumentMetadata {
    author: string;
    createdUtc: string;
    modifiedUtc: string;
    notes: string;
    tags: string[];
    units: 'm';
    /** Schema/format revision for forward compatibility. */
    schemaVersion: number;
    generator: string;
}

export interface LibraryEntry {
    id: string;
    title: string;
    componentId: string;
    category: string;
    createdAt: string;
    source: 'builtin' | 'saved' | 'imported';
    document: PropDocument;
    thumbnail?: string;
}
