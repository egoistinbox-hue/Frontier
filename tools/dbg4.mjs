import { buildHyenaField } from '../src/hyena/body.js';
const f = buildHyenaField();
// slice through z=0 plane, plot inside/outside
let prev='';
for (let y=0.76; y>=0.30; y-=0.01) {
  let row='';
  for (let x=-0.72; x<=-0.25; x+=0.008) row += f.eval(x,y,0.02) < 0 ? '#' : '.';
  console.log(y.toFixed(2), row);
}
