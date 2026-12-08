import { createCanvas } from '@napi-rs/canvas';
import './setup.mjs';
import { buildModel, drawFish } from '../src/renderer/fish.js';
import { lateral, deform, envelope } from '../src/renderer/morph.js';
import { SPECIES } from '../src/data/species.js';
import fs from 'node:fs';
const id = process.argv[2] || 'carp';
const sp = SPECIES.find(s=>s.id===id);
const m = buildModel(sp, 0);
// ── measure the travelling wave
const def = m.def; def.amp = 0.05; def.k = 2.05;
const rows = [];
for (let f = 0; f < 6; f++) {
  def.phase = f * (Math.PI/3);
  const y = [];
  for (let u = 0; u <= 1; u += 0.1) y.push(+lateral(m.rig.spine, def, u, 0).toFixed(4));
  rows.push(y);
}
console.log('u:      ', Array.from({length:11},(_,i)=>i/10).map(v=>String(v.toFixed(1)).padStart(7)).join(''));
for (const r of rows) console.log('        ', r.map(v=>String(v).padStart(7)).join(''));

// ── montage of the stroke cycle
const W=360,H=230, COLS=4, ROWS=2;
const c=createCanvas(W*COLS,H*ROWS), ctx=c.getContext('2d');
ctx.fillStyle='#08202b'; ctx.fillRect(0,0,c.width,c.height);
for (let i=0;i<COLS*ROWS;i++){
  const cx=(i%COLS)*W, cy=Math.floor(i/COLS)*H;
  const mm = buildModel(sp,0); mm.seed=i+1;
  mm.def.amp = 0.05*(1 + i*0.06);
  mm.def.phase = i*(Math.PI*2/8);
  mm.def.C = Math.sin(i*0.8)*0.02;
  ctx.save(); ctx.translate(cx+W/2, cy+H/2); ctx.scale(250, 250);
  drawFish(ctx, mm, {t: i*0.4, stroke: (i/8), blink: 0, mouth: 0, def: mm.def});
  ctx.restore();
}
fs.writeFileSync(`preview/motion-${id}.png`, c.toBuffer('image/png'));
console.log('wrote preview/motion-'+id+'.png');
