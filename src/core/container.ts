/*============================================================================================================================================
                                                             CONTAINER.TS
============================================================================================================================================*/
// 📦 .solidarc container: canonical PascalCase TOML header + FRONTIER_BINARY_BOUNDARY + 64-byte aligned binary sections.
//
//   # Frontier Sectioned Document Container (Canonical PascalCase TOML Header)
//   Format = 'SolidArc' ...
//   ['.DocumentHeader'] / [Appearance] / [ComponentDefinition] / [['.SectionDirectory']] / [SolidArcCompiledSummary]
//   \n# === FRONTIER_BINARY_BOUNDARY ===\n
//   <64-byte aligned section payloads: AuthoringDocument, ComponentSchema, EmbeddedGeometry, PreviewImage>

import { BufferGeometry } from 'three';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import type { ComponentDefinition, PropDocument } from './types';
import { validateDefinition } from './runtime';

export const CONTAINER_SUFFIX = '.solidarc';
export const BINARY_BOUNDARY = '\n# === FRONTIER_BINARY_BOUNDARY ===\n';
export const BINARY_MAGIC = 'SOLIDARCBIN1\n';
export const BINARY_ALIGNMENT = 64;
export const SCHEMA_VERSION = 1;
export const GENERATOR = 'SolidArc Prop Studio 1.0';

export const SECTION_AUTHORING = 'AuthoringDocument';
export const SECTION_SCHEMA = 'ComponentSchema';
export const SECTION_GEOMETRY = 'EmbeddedGeometry';
export const SECTION_PREVIEW = 'PreviewImage';

//------------------------------------------------------------------------------------------------------------------------
//                                                       MURMUR-FREE CRC32
//------------------------------------------------------------------------------------------------------------------------

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let index = 0; index < 256; index += 1) {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        table[index] = value >>> 0;
    }
    return table;
})();

export function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (let index = 0; index < bytes.length; index += 1) crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        BINARY HELPERS
//------------------------------------------------------------------------------------------------------------------------

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function padTo(bytes: Uint8Array, alignment: number): Uint8Array {
    const remainder = bytes.length % alignment;
    if (remainder === 0) return bytes;
    const padded = new Uint8Array(bytes.length + (alignment - remainder));
    padded.set(bytes);
    return padded;
}

/** Serialises baked slot meshes: [u16 slotCount] then per slot: [u16 nameLen][name][u32 vertexCount][pos f32][normal f32]. */
export function encodeBakedGeometry(geometries: Map<string, BufferGeometry>): Uint8Array {
    const chunks: Uint8Array[] = [];
    const slots = [...geometries.entries()];
    const header = new Uint8Array(2);
    new DataView(header.buffer).setUint16(0, slots.length, true);
    chunks.push(header);

    for (const [slot, geometry] of slots) {
        const position = geometry.getAttribute('position');
        const normal = geometry.getAttribute('normal');
        const nameBytes = textEncoder.encode(slot);
        const meta = new Uint8Array(2 + nameBytes.length + 4);
        const view = new DataView(meta.buffer);
        view.setUint16(0, nameBytes.length, true);
        meta.set(nameBytes, 2);
        view.setUint32(2 + nameBytes.length, position.count, true);

        const positions = new Float32Array(position.count * 3);
        for (let index = 0; index < position.count; index += 1) {
            positions[index * 3] = position.getX(index);
            positions[index * 3 + 1] = position.getY(index);
            positions[index * 3 + 2] = position.getZ(index);
        }
        const normals = new Float32Array(position.count * 3);
        if (normal) {
            for (let index = 0; index < normal.count; index += 1) {
                normals[index * 3] = normal.getX(index);
                normals[index * 3 + 1] = normal.getY(index);
                normals[index * 3 + 2] = normal.getZ(index);
            }
        }

        chunks.push(meta);
        chunks.push(new Uint8Array(positions.buffer));
        chunks.push(new Uint8Array(normals.buffer));
    }

    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const output = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        output.set(chunk, offset);
        offset += chunk.length;
    }
    return output;
}

export interface BakedSlot {
    slot: string;
    positions: Float32Array;
    normals: Float32Array;
}

export function decodeBakedGeometry(bytes: Uint8Array): BakedSlot[] {
    if (bytes.length < 2) throw new Error('Embedded geometry section is truncated');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const slotCount = view.getUint16(0, true);
    let offset = 2;
    const slots: BakedSlot[] = [];

    for (let index = 0; index < slotCount; index += 1) {
        if (offset + 2 > bytes.length) throw new Error('Embedded geometry slot header truncated');
        const nameLength = view.getUint16(offset, true);
        offset += 2;
        const name = textDecoder.decode(bytes.subarray(offset, offset + nameLength));
        offset += nameLength;
        if (offset + 4 > bytes.length) throw new Error('Embedded geometry vertex count truncated');
        const count = view.getUint32(offset, true);
        offset += 4;
        if (offset + count * 24 > bytes.length) throw new Error('Embedded geometry payload is truncated');
        const positions = new Float32Array(count * 3);
        const normals = new Float32Array(count * 3);
        const positionView = new DataView(bytes.buffer, bytes.byteOffset + offset, count * 12);
        for (let vertex = 0; vertex < count * 3; vertex += 1) positions[vertex] = positionView.getFloat32(vertex * 4, true);
        offset += count * 12;
        const normalView = new DataView(bytes.buffer, bytes.byteOffset + offset, count * 12);
        for (let vertex = 0; vertex < count * 3; vertex += 1) normals[vertex] = normalView.getFloat32(vertex * 4, true);
        offset += count * 12;
        slots.push({ slot: name, positions, normals });
    }
    return slots;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          TYPES
//------------------------------------------------------------------------------------------------------------------------

export interface SolidArcMetrics {
    partCount: number;
    triangleCount: number;
    instanceCount: number;
    boundsMin: [number, number, number];
    boundsMax: [number, number, number];
    compileMilliseconds: number;
}

export interface SolidArcWriteOptions {
    bakedGeometry?: Map<string, BufferGeometry>;
    previewPng?: Uint8Array;
    metrics?: SolidArcMetrics;
    author?: string;
}

export interface SolidArcBundle {
    document: PropDocument;
    definition?: ComponentDefinition;
    previewDataUrl?: string;
    metrics?: SolidArcMetrics;
    sections: string[];
    /** Baked slot meshes when the file carries an EmbeddedGeometry section. */
    bakedGeometry?: BakedSlot[];
}

export interface SolidArcDecodeOptions {
    /** Rebuild missing parameters from the embedded schema snapshot. */
    normalize?: boolean;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       SECTION DIRECTORY
//------------------------------------------------------------------------------------------------------------------------

interface SectionRecord {
    identifier: string;
    encoding: string;
    payload: Uint8Array;
}

interface SectionDirectoryEntry {
    SectionIdentifier: string;
    ByteOffset: string;
    ByteLength: number;
    ChecksumCrc32: string;
    Encoding: string;
}

function stripDefinition(definition: ComponentDefinition): Record<string, unknown> {
    const { build: _build, ...rest } = definition;
    return rest as unknown as Record<string, unknown>;
}

function summaryTable(metrics: SolidArcMetrics | undefined): Record<string, unknown> {
    if (!metrics) return { CompileStatus: 'NotCompiled' };
    return {
        BodyCount: metrics.partCount,
        InstanceCount: metrics.instanceCount,
        TriangleCount: metrics.triangleCount,
        BoundsMin: metrics.boundsMin.map((value) => Number(value.toFixed(4))),
        BoundsMax: metrics.boundsMax.map((value) => Number(value.toFixed(4))),
        CompileMilliseconds: Number(metrics.compileMilliseconds.toFixed(3)),
        CompileStatus: 'Compiled',
    };
}

const HEADER_BANNER = '# Frontier Sectioned Document Container (Canonical PascalCase TOML Header)';

/** Matches the engine's single-quoted, banner-led TOML style while staying parseable by any TOML reader. */
function formatTomlHeader(text: string): string {
    const lines = text.split('\n').map((line) => {
        if (!line) return line;
        if (line.startsWith('[')) {
            return line.includes("'") || line.includes('\\') ? line : line.replace(/"/g, "'");
        }
        if (line.includes('\\') || line.includes("'")) return line;
        const scalar = line.match(/^([A-Za-z0-9_]+) = "([^"]*)"$/);
        if (scalar) return `${scalar[1]} = '${scalar[2]}'`;
        const array = line.match(/^([A-Za-z0-9_]+) = \[ (.*) \]$/);
        if (array) return `${array[1]} = [ ${array[2].replace(/"/g, "'")} ]`;
        return line;
    });
    return [HEADER_BANNER, ...lines].join('\n');
}

function buildHeader(
    document: PropDocument,
    sections: SectionDirectoryEntry[],
    metrics: SolidArcMetrics | undefined,
    author: string,
): string {
    const palette: Record<string, string> = {};
    for (const [channel, value] of Object.entries(document.palette ?? {})) palette[channel] = value;

    const header = {
        Description: document.metadata.notes || document.definition?.description || '',
        Format: 'SolidArc',
        FormatVersion: 1,
        Title: document.title,
        '.DocumentHeader': {
            AuthoringWorkspace: 'Frontier.SolidArc',
            BinaryAlignmentBytes: BINARY_ALIGNMENT,
            ContainerSuffix: CONTAINER_SUFFIX,
            DocumentTitle: document.title,
            SchemaVersion: SCHEMA_VERSION,
            StableIdentifier: document.stableIdentifier,
            ComponentIdentifier: document.componentId,
            Generator: GENERATOR,
            UnitSystem: document.metadata.units === 'm' ? 'Metres' : document.metadata.units,
            Author: author,
            CreatedUtc: document.metadata.createdUtc,
            ModifiedUtc: document.metadata.modifiedUtc,
            Tags: document.metadata.tags ?? [],
        },
        Appearance: {
            ColourChannels: palette,
            FinishOverrides: Object.fromEntries(
                (document.definition?.channels ?? []).map((channel) => [channel.key, channel.finish]),
            ),
        },
        Parameters: Object.fromEntries(
            Object.entries(document.params).map(([key, value]) => [key, value]),
        ),
        Instances: document.children.map((child) => ({
            Slot: child.slot,
            ComponentIdentifier: child.componentId,
            ParameterCount: Object.keys(child.params).length,
        })),
        '.SectionDirectory': sections,
        SolidArcCompiledSummary: summaryTable(metrics),
    };

    return formatTomlHeader(stringifyToml(header));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          ENCODE
//------------------------------------------------------------------------------------------------------------------------

export function encodeSolidArc(bundle: { document: PropDocument; definition?: ComponentDefinition }, options: SolidArcWriteOptions = {}): Uint8Array {
    const { document } = bundle;
    const definition = bundle.definition ?? document.definition;
    const author = options.author ?? document.metadata.author ?? 'SolidArc';

    const records: SectionRecord[] = [
        { identifier: SECTION_AUTHORING, encoding: 'utf-8+json', payload: textEncoder.encode(JSON.stringify(document)) },
    ];

    if (definition) {
        records.push({
            identifier: SECTION_SCHEMA,
            encoding: 'utf-8+json',
            payload: textEncoder.encode(JSON.stringify(stripDefinition(definition))),
        });
    }
    if (options.bakedGeometry && options.bakedGeometry.size) {
        records.push({ identifier: SECTION_GEOMETRY, encoding: 'binary+mesh', payload: encodeBakedGeometry(options.bakedGeometry) });
    }
    if (options.previewPng && options.previewPng.length) {
        records.push({ identifier: SECTION_PREVIEW, encoding: 'binary+png', payload: options.previewPng });
    }

    // Two-pass header so offsets stay stable while being written into fixed-width fields.
    const placeholder: SectionDirectoryEntry[] = records.map((record) => ({
        SectionIdentifier: record.identifier,
        ByteOffset: '000000000000',
        ByteLength: record.payload.length,
        ChecksumCrc32: crc32(record.payload).toString(16).padStart(8, '0'),
        Encoding: record.encoding,
    }));

    const draftHeader = `${buildHeader(document, placeholder, options.metrics, author)}${BINARY_BOUNDARY}${BINARY_MAGIC}`;
    const binaryStart = textEncoder.encode(draftHeader).length;
    const alignedStart = Math.ceil(binaryStart / BINARY_ALIGNMENT) * BINARY_ALIGNMENT;

    // Offsets are absolute file offsets, matching the engine's SectionDirectory convention.
    let cursor = alignedStart;
    const offsets: number[] = [];
    for (const record of records) {
        offsets.push(cursor);
        cursor += padTo(record.payload, BINARY_ALIGNMENT).length;
    }

    const directory = placeholder.map((entry, index) => ({
        ...entry,
        ByteOffset: String(offsets[index]).padStart(12, '0'),
    }));

    const headerText = `${buildHeader(document, directory, options.metrics, author)}${BINARY_BOUNDARY}${BINARY_MAGIC}`;
    let headerBytes = textEncoder.encode(headerText);
    if (headerBytes.length > alignedStart) {
        throw new Error('Header grew past the aligned binary region');
    }
    if (headerBytes.length < alignedStart) {
        const padded = new Uint8Array(alignedStart);
        padded.set(headerBytes);
        headerBytes = padded;
    }

    const totalLength = alignedStart + records.reduce((sum, record) => sum + padTo(record.payload, BINARY_ALIGNMENT).length, 0);
    const output = new Uint8Array(totalLength);
    output.set(headerBytes, 0);

    records.forEach((record, index) => {
        const slot = padTo(record.payload, BINARY_ALIGNMENT);
        output.set(slot, offsets[index]);
    });

    return output;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          DECODE
//------------------------------------------------------------------------------------------------------------------------

export class SolidArcDecodeError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SolidArcDecodeError';
    }
}

export function decodeSolidArc(bytes: Uint8Array, options: SolidArcDecodeOptions = {}): SolidArcBundle {
    if (bytes.length < 32) throw new SolidArcDecodeError('File is too small to be a .solidarc container');

    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 512 * 1024)));
    const boundaryIndex = text.indexOf(BINARY_BOUNDARY);
    if (boundaryIndex < 0) throw new SolidArcDecodeError('Missing FRONTIER_BINARY_BOUNDARY marker');

    const headerText = text.slice(0, boundaryIndex);
    let header: Record<string, unknown>;
    try {
        header = parseToml(headerText) as Record<string, unknown>;
    } catch (error) {
        throw new SolidArcDecodeError(`TOML header could not be parsed: ${(error as Error).message}`);
    }

    if (header.Format !== 'SolidArc') throw new SolidArcDecodeError(`Unexpected Format "${String(header.Format)}"`);

    const formatVersion = Number(header.FormatVersion ?? 0);
    if (!Number.isFinite(formatVersion) || formatVersion > 1) {
        throw new SolidArcDecodeError(`Unsupported .solidarc FormatVersion ${formatVersion}`);
    }

    const directory = (header['SectionDirectory'] ?? header['.SectionDirectory']) as SectionDirectoryEntry[] | undefined;
    if (!Array.isArray(directory) || !directory.length) throw new SolidArcDecodeError('Section directory is empty');

    const binaryStart = textEncoder.encode(text.slice(0, boundaryIndex + BINARY_BOUNDARY.length)).length;
    if (text.slice(boundaryIndex + BINARY_BOUNDARY.length, boundaryIndex + BINARY_BOUNDARY.length + BINARY_MAGIC.length) !== BINARY_MAGIC) {
        throw new SolidArcDecodeError('Binary section magic mismatch');
    }

    const records = new Map<string, Uint8Array>();
    for (const entry of directory) {
        const offset = Number(entry.ByteOffset);
        const length = Number(entry.ByteLength);
        if (!Number.isFinite(offset) || !Number.isFinite(length) || length < 0) {
            throw new SolidArcDecodeError(`Section "${entry.SectionIdentifier}" has an invalid directory entry`);
        }
        if (offset < binaryStart || offset + length > bytes.length) {
            throw new SolidArcDecodeError(`Section "${entry.SectionIdentifier}" points outside the file`);
        }
        const payload = bytes.subarray(offset, offset + length);
        const expected = String(entry.ChecksumCrc32 ?? '').padStart(8, '0');
        const actual = crc32(payload).toString(16).padStart(8, '0');
        if (expected !== actual) {
            throw new SolidArcDecodeError(`Checksum mismatch in section "${entry.SectionIdentifier}"`);
        }
        records.set(entry.SectionIdentifier, payload);
    }

    const authoring = records.get(SECTION_AUTHORING);
    if (!authoring) throw new SolidArcDecodeError('AuthoringDocument section is missing');

    let document: PropDocument;
    try {
        document = JSON.parse(textDecoder.decode(authoring)) as PropDocument;
    } catch (error) {
        throw new SolidArcDecodeError(`AuthoringDocument is not valid JSON: ${(error as Error).message}`);
    }
    if (!document || typeof document !== 'object' || !document.componentId) {
        throw new SolidArcDecodeError('AuthoringDocument is missing a component identifier');
    }

    let definition: ComponentDefinition | undefined;
    const schema = records.get(SECTION_SCHEMA);
    if (schema) {
        try {
            definition = JSON.parse(textDecoder.decode(schema)) as ComponentDefinition;
        } catch {
            definition = undefined;
        }
    }
    definition = definition ?? document.definition;
    if (definition) {
        const issues = validateDefinition(definition).filter((issue) => issue.level === 'error');
        if (issues.length) throw new SolidArcDecodeError(`Embedded schema is invalid: ${issues[0].message}`);
    }

    let bakedGeometry: BakedSlot[] | undefined;
    const geometryPayload = records.get(SECTION_GEOMETRY);
    if (geometryPayload) {
        try {
            bakedGeometry = decodeBakedGeometry(geometryPayload);
        } catch {
            bakedGeometry = undefined;
        }
    }

    let previewDataUrl: string | undefined;
    const preview = records.get(SECTION_PREVIEW);
    if (preview) {
        let binary = '';
        for (let index = 0; index < preview.length; index += 1) binary += String.fromCharCode(preview[index]);
        previewDataUrl = `data:image/png;base64,${btoa(binary)}`;
    }

    const summary = header.SolidArcCompiledSummary as Record<string, unknown> | undefined;
    const metrics: SolidArcMetrics | undefined = summary && summary.BodyCount !== undefined
        ? {
            partCount: Number(summary.BodyCount ?? 0),
            triangleCount: Number(summary.TriangleCount ?? 0),
            instanceCount: Number(summary.InstanceCount ?? 0),
            boundsMin: (summary.BoundsMin as [number, number, number]) ?? [0, 0, 0],
            boundsMax: (summary.BoundsMax as [number, number, number]) ?? [0, 0, 0],
            compileMilliseconds: Number(summary.CompileMilliseconds ?? 0),
        }
        : undefined;

    if (!document.metadata) {
        document.metadata = {
            author: String((header['.DocumentHeader'] as Record<string, unknown>)?.Author ?? 'SolidArc'),
            createdUtc: new Date().toISOString(),
            modifiedUtc: new Date().toISOString(),
            notes: String(header.Description ?? ''),
            tags: [],
            units: 'm',
            schemaVersion: SCHEMA_VERSION,
            generator: GENERATOR,
        };
    }
    if (options.normalize !== false) document.definition = definition;

    return {
        document,
        definition,
        previewDataUrl,
        metrics,
        sections: [...records.keys()],
        bakedGeometry,
    };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         BLOB HELPERS
//------------------------------------------------------------------------------------------------------------------------

export function solidArcFileName(title: string): string {
    const safe = title.trim().replace(/[^a-z0-9-_ ]/gi, '').replace(/\s+/g, '-').toLowerCase() || 'prop';
    return `${safe}${CONTAINER_SUFFIX}`;
}

export function downloadSolidArc(bytes: Uint8Array, fileName: string): void {
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName.endsWith(CONTAINER_SUFFIX) ? fileName : `${fileName}${CONTAINER_SUFFIX}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readSolidArcFile(file: File): Promise<Uint8Array> {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
}
