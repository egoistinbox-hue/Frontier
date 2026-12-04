/*============================================================================================================================================
                                                     SCRIPTS/GENERATE-THUMBNAILS.TS
============================================================================================================================================*/
// 🖼️ `npm run thumbs` — bakes library card thumbnails straight from the procedural generators.

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { builtinComponents } from '../src/props';
import { renderDefinition } from './render';

/** Hero parameter overrides so each library card shows the prop at its best. */
const HERO_PARAMS: Record<string, Record<string, number | boolean | string>> = {
    stair: { totalRise: 2.5, stepCount: 11, treadDepth: 0.29, railStyle: 'glass', landing: true, landingDepth: 1.2 },
    'spiral-stair': { railHeight: 0.95 },
    door: { openAngle: 32 },
    platform: { railStyle: 'glass' },
    'pallet-rack': { pallets: true },
    chair: { armrests: true },
    'light-pole': { banner: true, armLength: 1.8 },
    crate: { band: true },
    catwalk: { supports: 3 },
};

const output = resolve(process.cwd(), 'public/thumbnails');
mkdirSync(output, { recursive: true });

let totalBytes = 0;
for (const definition of builtinComponents) {
    const started = Date.now();
    const png = renderDefinition(definition, { size: 300, supersample: 2, params: HERO_PARAMS[definition.id] });
    writeFileSync(resolve(output, `${definition.id}.png`), png);
    totalBytes += png.length;
    console.log(`${definition.id.padEnd(16)} ${(png.length / 1024).toFixed(0).padStart(5)} KB  ${Date.now() - started} ms`);
}

console.log(`\n${builtinComponents.length} thumbnails · ${(totalBytes / 1024).toFixed(0)} KB total → ${output}`);
