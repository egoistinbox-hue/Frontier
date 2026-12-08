import { createCanvas } from '@napi-rs/canvas';
import './setup.mjs';
import { Tank } from '../src/sim/tank.js';
import { FishEntity } from '../src/sim/fish.js';
import { buildModel, drawFish } from '../src/renderer/fish.js';
import { SPECIES } from '../src/data/species.js';
import { clamp, TAU } from '../src/lib/math.js';
import fs from 'node:fs';

const biome = process.argv[2] || 'reef';
const W = 1440, H = 820;
const tank = new Tank(biome);
tank.resize(W, H);
const c = createCanvas(W, H);
const ctx = c.getContext('2d');

const picks = {
  reef: ['clown','angelfish','bluetang','lionfish','mandarin','yellowtang'],
  river: ['carp','pike','trout','salmon','perch'],
  pond: ['koi','carp','tilapia','betta'],
  deep: ['tuna','mahimahi','swordfish','whaleshark','greatwhite'],
}[biome];

const ents = [];
picks.forEach((id, i) => {
  const sp = SPECIES.find(s=>s.id===id);
  const m = buildModel(sp, 0); m.seed = 3+i;
  const e = new FishEntity(m, tank, { x: (i+0.6)/picks.length*W*0.92 + 30, y: H*(0.28+0.42*((i*0.37)%1)), heading: i%2?Math.PI:0 });
  e.fear = 0;
  for (let k=0;k<220;k++) e.update(1/60, tank, ents);
  ents.push(e);
});
// a couple of background fish
for (let i=0;i<3;i++){
  const sp = SPECIES.find(s=>s.id===picks[0]);
  const m = buildModel(sp,0); m.seed=9+i;
  const e = new FishEntity(m, tank, {x: W*(0.2+i*0.3), y: H*(0.75), heading: Math.PI});
  e.len *= 0.7;
  for (let k=0;k<120;k++) e.update(1/60, tank, ents);
  ents.push(e);
}

for (let i=0;i<40;i++) tank.update(1/60);
tank.bubble(W*0.4, H*0.6); tank.bubble(W*0.42, H*0.62);

tank.drawWater(ctx);
tank.drawCaustics(ctx);
tank.drawRays(ctx);
tank.drawPlankton(ctx);

const sorted = ents.slice().sort((a,b)=>a.len-b.len);
for (const e of sorted) {
  const pose = e.pose();
  const depth = clamp(1-(e.len-30)/Math.max(80,tank.h*0.5),0,1);
  const scale = e.len;
  ctx.save();
  ctx.translate(e.x,e.y);
  ctx.rotate(pose.pitch*0.5);
  if (pose.facingLeft) ctx.scale(-1,1);
  ctx.scale(pose.scaleX,1);
  ctx.save(); ctx.scale(scale,scale);
  const sh=ctx.createRadialGradient(0,0.2,0,0,0.2,0.42);
  sh.addColorStop(0,`rgba(0,0,0,${0.2*(1-depth*0.4)})`); sh.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=sh; ctx.beginPath(); ctx.ellipse(0,0.2,0.42,0.12,0,0,TAU); ctx.fill();
  ctx.restore();
  ctx.scale(scale,scale);
  ctx.globalAlpha = e.opacity*(0.82+0.18*(1-depth));
  drawFish(ctx,m_for(e),{t:e.t,stroke:e.stroke,blink:e.blink,mouth:e.mouth,def:e.def});
  ctx.restore();
}
function m_for(e){ return e.model; }
tank.drawBubbles(ctx);
tank.drawMotes(ctx);
tank.drawVignette(ctx);
fs.mkdirSync('preview',{recursive:true});
fs.writeFileSync(`preview/scene-${biome}.png`, c.toBuffer('image/png'));
console.log('wrote preview/scene-'+biome+'.png');
