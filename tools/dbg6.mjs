import { buildSkin } from '../src/hyena/skin.js';
const s = buildSkin({ step: 0.006, smooth: 3 });
// histogram of vertex z for the region around x=-0.56,y=0.58
const hits=[];
for (let i=0;i<s.pos.length;i+=3){
  const x=s.pos[i], y=s.pos[i+1], z=s.pos[i+2];
  if (x>-0.60 && x<-0.52 && y>0.54 && y<0.62) hits.push([x.toFixed(3),y.toFixed(3),z.toFixed(3)]);
}
console.log(hits.length);
console.log(hits.slice(0,40).map(h=>h.join(',')).join('  '));
