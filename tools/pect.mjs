import { createCanvas } from '@napi-rs/canvas';
import { buildModel } from '../src/renderer/fish.js';
import { buildPectoral } from '../src/renderer/fins.js';
import { lateral } from '../src/renderer/morph.js';
import { SPECIES } from '../src/data/species.js';
import fs from 'node:fs';
const sp=SPECIES.find(s=>s.id==='clown'); const m=buildModel(sp);
const dy=u=>lateral(m.rig.spine,m.def,u,0);
const W=600,H=600,c=createCanvas(W,H),ctx=c.getContext('2d');
ctx.fillStyle='#123';ctx.fillRect(0,0,W,H);
ctx.translate(W/2,H/2);ctx.scale(1200,1200);
// mark the pectoral anchor
const spec=sp.fins.pectoral;
ctx.fillStyle='#f00';
for (let s=0;s<=1;s+=0.1){
  const p=buildPectoral(m.rig,spec,dy,1.0,s,{});
  p.path.replay(ctx);
  ctx.strokeStyle=['#ff0','#0f0','#0ff','#f0f','#f80','#8f0','#0f8','#08f','#80f','#f08','#fff'][Math.round(s*10)];
  ctx.lineWidth=0.004; ctx.stroke();
}
fs.writeFileSync('preview/pect.png',c.toBuffer('image/png'));
