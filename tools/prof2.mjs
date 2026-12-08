import './setup.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { buildModel, drawFish } from '../src/renderer/fish.js';
import { FishEntity } from '../src/sim/fish.js';
import { Tank } from '../src/sim/tank.js';
import { SPECIES } from '../src/data/species.js';
const tank=new Tank('reef'); tank.resize(1440,860);
const c=createCanvas(1440,860); const ctx=c.getContext('2d');
const ids=['clown','angelfish','bluetang','yellowtang','lionfish','mandarin','moorish','puffer','tuna'];
const ents=ids.map((id,i)=>{const m=buildModel(SPECIES.find(s=>s.id===id),0);m.seed=i+1;return new FishEntity(m,tank,{x:120+i*140,y:300+(i%3)*130});});
const T={};
const time=(k,fn)=>{const t0=performance.now();fn();T[k]=(T[k]||0)+(performance.now()-t0);};
const frame=()=>{
  for(const e of ents) time('update',()=>e.update(1/60,tank,ents));
  time('tankUpdate',()=>tank.update(1/60));
  time('water',()=>tank.drawWater(ctx));
  time('scenery',()=>tank.drawScenery(ctx));
  for(const e of ents){
    time('fish',()=>{
      const pose=e.pose();
      ctx.save();ctx.translate(e.x,e.y);
      if(pose.facingLeft)ctx.scale(-1,1);
      ctx.scale(pose.scaleX*e.len,e.len);
      drawFish(ctx,e.model,{t:e.t,stroke:e.stroke,blink:e.blink,mouth:e.mouth,def:e.def});
      ctx.restore();
    });
  }
  time('plankton',()=>tank.drawPlankton(ctx));
  time('motes',()=>tank.drawMotes(ctx));
  time('vignette',()=>tank.drawVignette(ctx));
};
for(let i=0;i<20;i++)frame();
console.log("after warmup");
for(const k in T)T[k]=0;
const N=120; const t0=performance.now();
for(let i=0;i<N;i++)frame();
console.log('total',((performance.now()-t0)/N).toFixed(2),'ms');
for(const k in T)console.log(k.padEnd(12),(T[k]/N).toFixed(2),'ms');
