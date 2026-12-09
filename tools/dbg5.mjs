import { buildHyenaField } from '../src/hyena/body.js';
const f = buildHyenaField();
for (let z=0.14; z>=0; z-=0.01) {
  let row='';
  for (let x=-0.68; x<=-0.32; x+=0.008) row += f.eval(x,0.56,z) < 0 ? '#' : '.';
  console.log(z.toFixed(2), row);
}
