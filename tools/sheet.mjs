// Node-side render harness — rasterises species to PNG for design review.
import './setup.mjs';
// Not shipped to the browser; used with `npm run sheet`.
import { createCanvas } from '@napi-rs/canvas';
import { buildModel, drawFish } from '../src/renderer/fish.js';
import { SPECIES } from '../src/data/species.js';
import fs from 'node:fs';

const only = process.argv[2];
const W = 520, H = 340, COLS = 2;
const list = only ? SPECIES.filter((s) => s.id === only) : SPECIES;
const rows = Math.ceil(list.length / COLS);
const canvas = createCanvas(W * COLS, H * rows);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#071a22';
ctx.fillRect(0, 0, canvas.width, canvas.height);

list.forEach((sp, i) => {
  const cx = (i % COLS) * W;
  const cy = Math.floor(i / COLS) * H;
  ctx.save();
  ctx.translate(cx + W / 2, cy + H / 2);
  const scale = Math.min(W, H) * 0.72;
  ctx.scale(scale, scale);
  const m = buildModel(sp, 0);
  m.seed = i + 1;
  const def = m.def;
  def.amp = 0.05;
  def.phase = 1.1;
  def.C = 0.0;
  drawFish(ctx, m, { t: 1.2, stroke: 0.15, blink: 0, mouth: 0.1, def });
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#cfe6ee';
  ctx.font = '600 15px sans-serif';
  ctx.fillText(sp.name, cx + 18, cy + 26);
  ctx.fillStyle = '#6f97a8';
  ctx.font = 'italic 12px sans-serif';
  ctx.fillText(sp.latin, cx + 18, cy + 42);
  ctx.restore();
});
fs.mkdirSync('preview', { recursive: true });
fs.writeFileSync(only ? `preview/${only}.png` : 'preview/sheet.png', canvas.toBuffer('image/png'));
console.log('wrote', only ? `preview/${only}.png` : 'preview/sheet.png');
