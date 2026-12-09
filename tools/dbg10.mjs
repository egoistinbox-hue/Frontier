import { buildSkin } from '../src/hyena/skin.js';
const s = buildSkin({ step: 0.006, smooth: 3 });
const idx=s.idx, pos=s.pos;
// count boundary edges near the suspicious region
const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const cnt=new Map();
for (let t=0;t<idx.length;t+=3){
  const tri=[idx[t],idx[t+1],idx[t+2]];
  for (let i=0;i<3;i++){const k=key(tri[i],tri[(i+1)%3]); cnt.set(k,(cnt.get(k)||0)+1);}
}
let boundary=0, near=[];
for (const [k,c] of cnt) if (c===1) {
  boundary++;
  const [a,b]=k.split('_').map(Number);
  const x=(pos[a*3]+pos[b*3])/2, y=(pos[a*3+1]+pos[b*3+1])/2, z=(pos[a*3+2]+pos[b*3+2])/2;
  if (x>-0.62&&x<-0.40&&y>0.45&&y<0.70&&z>0.08&&z<0.20) near.push([x.toFixed(3),y.toFixed(3),z.toFixed(3)]);
}
console.log('boundary edges', boundary, 'near rump', near.length);
console.log(near.slice(0,10));
const xs=[];
for (const [k,c] of cnt) if (c===1) {
  const [a,b]=k.split('_').map(Number);
  xs.push([(pos[a*3]).toFixed(2),(pos[a*3+1]).toFixed(2),(pos[a*3+2]).toFixed(2)]);
}
const uniq=[...new Set(xs.map(v=>v.join(',')))];
console.log('uniq locations', uniq.length);
console.log(uniq.slice(0,40));
