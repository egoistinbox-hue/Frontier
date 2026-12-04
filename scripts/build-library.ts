/*============================================================================================================================================
                                                        SCRIPTS/BUILD-LIBRARY.TS
============================================================================================================================================*/
// 📦 `npm run library:build` — bakes every procedural prop into a self-describing `.solidarc` component
// (TOML header + schema + authoring document + embedded geometry) and writes a catalogue.

import { mkdirSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { builtinComponents } from '../src/props';
import { buildDocument, createDocument } from '../src/core/document';
import { encodeSolidArc, solidArcFileName } from '../src/core/container';
import { registry } from '../src/core/registry';
import type { BuildStats } from '../src/core/runtime';

interface CatalogueRow {
    id: string;
    name: string;
    category: string;
    file: string;
    description: string;
    parameters: number;
    channels: number;
    bytes: number;
    triangles: number;
    parts: number;
    sizeMeters: [number, number, number];
    kind: 'generator' | 'recipe';
    tags: string[];
}

const output = resolve(process.cwd(), 'Content/SolidArc/Props');
mkdirSync(output, { recursive: true });

const rows: CatalogueRow[] = [];
let totalBytes = 0;

for (const definition of builtinComponents) {
    const document = createDocument(definition, {
        author: 'SolidArc Studio',
        notes: definition.description,
        tags: definition.tags,
    });
    const build = buildDocument(document, (id) => registry.get(id));
    const stats: BuildStats = build.stats;

    const bytes = encodeSolidArc(
        { document, definition },
        {
            author: 'SolidArc Studio',
            bakedGeometry: build.geometries,
            metrics: {
                partCount: stats.partCount,
                triangleCount: stats.triangleCount,
                instanceCount: stats.instanceCount,
                boundsMin: stats.bounds.min,
                boundsMax: stats.bounds.max,
                compileMilliseconds: 0,
            },
        },
    );

    const file = solidArcFileName(definition.name);
    writeFileSync(resolve(output, file), bytes);
    totalBytes += bytes.length;

    rows.push({
        id: definition.id,
        name: definition.name,
        category: definition.category,
        file: relative(process.cwd(), resolve(output, file)).split('\\').join('/'),
        description: definition.description,
        parameters: definition.params.length,
        channels: definition.channels.length,
        bytes: bytes.length,
        triangles: stats.triangleCount,
        parts: stats.partCount,
        sizeMeters: stats.size.map((value) => Number(value.toFixed(2))) as [number, number, number],
        kind: definition.parts?.length ? 'recipe' : 'generator',
        tags: definition.tags,
    });
}

rows.sort((left, right) => left.category.localeCompare(right.category) || left.name.localeCompare(right.name));

writeFileSync(
    resolve(output, 'index.json'),
    `${JSON.stringify({ format: 'SolidArc.PropCatalogue', version: 1, generatedUtc: new Date().toISOString(), count: rows.length, props: rows }, null, 2)}\n`,
);

const table = rows
    .map(
        (row) =>
            `| ${row.name} | \`${row.id}\` | ${row.category} | ${row.parameters} | ${row.channels} | ${row.sizeMeters.join(' × ')} m | ${row.triangles.toLocaleString()} | ${row.kind} | \`${row.file.split('/').pop()}\` |`,
    )
    .join('\n');

const markdown = `# SolidArc prop library

Every prop below is generated procedurally (no imported meshes) and stored as a self-describing
\`.solidarc\` container: TOML header, embedded component schema (all controls + conditional gates +
colour channels), authoring parameters, and an optional baked geometry section.

Generated ${new Date().toISOString()} · ${rows.length} props · ${(totalBytes / 1024 / 1024).toFixed(2)} MB total.

| Prop | Component id | Category | Params | Channels | Extents | Triangles | Built from | File |
| --- | --- | --- | ---: | ---: | --- | ---: | --- | --- |
${table}

*Engine: generators execute on load; recipes are pure data with expression-bound primitives, so a
custom component can be authored and saved without recompiling.*

Rebuild with \`npm run library:build\`.
`;

writeFileSync(resolve(output, 'index.md'), markdown);

console.log(`${rows.length} props → ${relative(process.cwd(), output)} · ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
for (const row of rows) console.log(`  ${row.name.padEnd(22)} ${String(row.parameters).padStart(2)} params  ${(row.bytes / 1024).toFixed(0).padStart(5)} KB`);
