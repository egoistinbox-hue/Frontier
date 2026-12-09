import { buildHeadField } from '../src/hyena/head.js';
const f = buildHeadField();
console.log('--- horizontal scan z at x=0.052, y=0.012');
for (let z=0.03; z<=0.10; z+=0.004) console.log(z.toFixed(3), f.eval(0.052,0.012,z).toFixed(4));
console.log('--- skull width at ear base x=-0.02');
for (let z=0.0; z<=0.14; z+=0.004) console.log(z.toFixed(3), f.eval(-0.02,0.06,z).toFixed(4));
