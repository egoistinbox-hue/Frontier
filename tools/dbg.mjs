import { buildHyenaField } from '../src/hyena/body.js';
const f = buildHyenaField();
const pts = [[0.66,0.90,0.06],[0.60,0.95,0.06],[0.70,0.86,0.10],[0.58,0.80,0.05],[0.75,0.95,0.0],[0.65,0.99,0.12]];
for (const p of pts) console.log(p, f.eval(...p).toFixed(4));
console.log('nx,ny,nz', f.nx, f.ny, f.nz, 'cell', f.cell);
