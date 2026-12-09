import { buildHyenaField } from '../src/hyena/body.js';
const f = buildHyenaField();
const p = [-0.53, 0.58, 0.19];
console.log('eval', f.eval(...p).toFixed(4));
const c = f.cell, mn = f.bbox.min;
const i = Math.floor((p[0]-mn[0])/c), j = Math.floor((p[1]-mn[1])/c), k = Math.floor((p[2]-mn[2])/c);
const list = f.buckets[i + f.nx*(j + f.ny*k)] || [];
console.log('ops in bucket', list.length);
for (const op of list) console.log(op.kind, op.fn(p[0],p[1],p[2]).toFixed(3), JSON.stringify(op.lo), JSON.stringify(op.hi));
// scan z at that point
for (let z=0.10; z<=0.21; z+=0.005) console.log(z.toFixed(3), f.eval(-0.53,0.58,z).toFixed(3));
