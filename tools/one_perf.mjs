import './setup.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { buildModel, drawFish } from '../src/renderer/fish.js';
import { SPECIES } from '../src/data/species.js';
const id = process.argv[2];
const ctx = createCanvas(1440, 860).getContext('2d');
const m = buildModel(SPECIES.find((s) => s.id === id), 0);
m.seed = 1;
for (let k = 0; k < 10; k++) { ctx.save(); ctx.translate(700, 400); ctx.scale(300, 300); drawFish(ctx, m, { t: k, stroke: 0.2, blink: 0, mouth: 0, def: m.def }); ctx.restore(); }
const t0 = performance.now(); const N = 100;
for (let k = 0; k < N; k++) { ctx.save(); ctx.translate(700, 400); ctx.scale(300, 300); drawFish(ctx, m, { t: k * 0.1, stroke: 0.2, blink: 0, mouth: 0, def: m.def }); ctx.restore(); }
console.log(id, ((performance.now() - t0) / N).toFixed(2), 'ms');
