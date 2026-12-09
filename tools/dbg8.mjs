import { buildHyenaField, BODY_BOX } from '../src/hyena/body.js';
const f = buildHyenaField();
const step=0.006, box=BODY_BOX;
const nx = Math.ceil((box.max[0]-box.min[0])/step)+1;
const ny = Math.ceil((box.max[1]-box.min[1])/step)+1;
const nz = Math.ceil((box.max[2]-box.min[2])/step)+1;
let nan=0, pts=[];
for (let k=0;k<nz;k++) for (let j=0;j<ny;j++) for (let i=0;i<nx;i++){
  const x=box.min[0]+i*step, y=box.min[1]+j*step, z=box.min[2]+k*step;
  const d=f.eval(x,y,z);
  if (!isFinite(d)) { nan++; if(pts.length<10) pts.push([x.toFixed(2),y.toFixed(2),z.toFixed(2)]); }
}
console.log('nonfinite', nan, pts);
