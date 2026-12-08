import { createCanvas } from '@napi-rs/canvas';
import './setup.mjs';
import { buildBody, deform, makeDef } from '../src/renderer/morph.js';
import { pathFromPoints } from '../src/renderer/kit.js';
import { SPECIES } from '../src/data/species.js';
import fs from 'node:fs';
const sp = SPECIES.find(s=>s.id===(process.argv[2]||'carp'));
const rig = buildBody(sp.shape);
const def = makeDef(); def.amp=0.05; def.phase=1.1;
const W=1000,H=520, c=createCanvas(W,H), ctx=c.getContext('2d');
ctx.fillStyle='#0a2530'; ctx.fillRect(0,0,W,H);
ctx.save(); ctx.translate(W/2,H/2); ctx.scale(820,820);
// raw outline points
ctx.fillStyle='rgba(255,80,80,0.9)';
for (const p of rig.outline) { ctx.fillRect(p[0]-0.002,p[1]-0.002,0.004,0.004); }
const body = deform(rig.outline, rig.spine, def);
ctx.fillStyle='rgba(255,255,255,0.5)';
const path = pathFromPoints(body,true,true);
path.replay(ctx); ctx.fillStyle='rgba(120,200,140,0.35)'; ctx.fill();
ctx.strokeStyle='#ffd166'; ctx.lineWidth=0.004; path.replay(ctx); ctx.stroke();
fs.writeFileSync('preview/stage.png', c.toBuffer('image/png'));
console.log('outline first/last', rig.outline[0], rig.outline[rig.outline.length-1], rig.outline.length);
