import { createCanvas } from '@napi-rs/canvas';
import './setup.mjs';
import { buildModel } from '../src/renderer/fish.js';
import { buildPectoral } from '../src/renderer/fins.js';
import { lateral, deform } from '../src/renderer/morph.js';
import { pathFromPoints } from '../src/renderer/kit.js';
import { SPECIES } from '../src/data/species.js';
import fs from 'node:fs';
const sp=SPECIES.find(s=>s.id===(process.argv[2]||'lionfish')); const m=buildModel(sp);
const def=m.def; def.amp=0.05; def.phase=1.1;
const dy=u=>lateral(m.rig.spine,def,u,0);
const W=900,H=700,c=createCanvas(W,H),ctx=c.getContext('2d');
ctx.fillStyle='#223';ctx.fillRect(0,0,W,H);
ctx.save();ctx.translate(W/2,H/2);ctx.scale(600,600);
const body=deform(m.rig.outline,m.rig.spine,def);
const bp=pathFromPoints(body,true,true); bp.replay(ctx);ctx.fillStyle='rgba(230,240,235,0.9)';ctx.fill();
for (const stroke of [0,0.15,0.3,0.45,0.6]) {
  const p=buildPectoral(m.rig,m.fins.pectoral,dy,1.2,stroke,{});
  p.path.replay(ctx);ctx.strokeStyle='#ff4040';ctx.lineWidth=0.003;ctx.stroke();
}
console.log('pectoral spec', m.fins.pectoral);
fs.writeFileSync('preview/pect.png',c.toBuffer('image/png'));
