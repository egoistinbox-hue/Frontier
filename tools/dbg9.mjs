import { buildHyenaField } from '../src/hyena/body.js';
const f = buildHyenaField();
const found=[];
for (let x=-0.66; x<=-0.42; x+=0.01)
 for (let y=0.46; y<=0.70; y+=0.01)
  for (let z=0.05; z<=0.20; z+=0.005) {
    const d = f.eval(x,y,z);
    if (d > 0) {
      const a=f.eval(x,y,z-0.02), b=f.eval(x,y,z+0.02);
      if (a < -0.01 && b < -0.01) found.push([x.toFixed(3),y.toFixed(3),z.toFixed(3),d.toFixed(3),a.toFixed(3),b.toFixed(3)]);
    }
  }
console.log(found.length);
console.log(found.slice(0,20));
