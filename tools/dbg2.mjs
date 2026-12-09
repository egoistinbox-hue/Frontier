import { buildSkin } from '../src/hyena/skin.js';
const s = buildSkin({ step: 0.008, smooth: 2 });
let n=0, lo=[9,9,9], hi=[-9,-9,-9];
for (let i=0;i<s.pos.length;i+=3){
  const x=s.pos[i], y=s.pos[i+1], z=s.pos[i+2];
  if (y>0.94 && x>0.60 && z>0.02 && z<0.13) { n++; }
}
console.log('verts near slab', n);
// histogram of x for y>0.95
const hist={};
for (let i=0;i<s.pos.length;i+=3){
  const x=s.pos[i], y=s.pos[i+1];
  if (y>0.95) { const k=Math.round(x*20)/20; hist[k]=(hist[k]||0)+1; }
}
console.log(hist);
