import { buildHeadField } from '../src/hyena/head.js';
const f = buildHeadField();
// scan a vertical line through the eye at x=0.05, z=0.055
for (let y=0.04; y>=-0.03; y-=0.005) {
  let row='';
  for (let z=0.0; z<=0.105; z+=0.005) row += f.eval(0.050,y,z) < 0 ? '#' : '.';
  console.log(y.toFixed(3), row);
}
