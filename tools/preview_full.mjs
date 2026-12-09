import { buildModel } from '../src/hyena/model.js';
import { renderMeshes } from './raster.js';

const step = Number(process.env.STEP || 0.0045);
const t0 = Date.now();
const model = buildModel({ step });
console.log('built in', Date.now() - t0, 'ms', model.parts.map(p=>p.name+':'+(p.pos? p.pos.length/3 : 'lines')).join(' '));
const colors = {
  skin: [0.70, 0.64, 0.53], eye: [0.10, 0.08, 0.06], lid: [0.36, 0.27, 0.22],
  nose: [0.16, 0.12, 0.12], whisker: [0.85, 0.83, 0.78],
};
const meshes = model.parts.filter((p) => p.pos).map((p) => ({
  mesh: {
    vertCount: p.pos.length / 3, idx: p.idx,
    v(i) { return [p.pos[i*3], p.pos[i*3+1], p.pos[i*3+2]]; },
    computeNormals() { return p.normals; },
  },
  color: colors[p.material] || [0.7,0.7,0.7],
}));
const views = JSON.parse(process.argv[2] || '[["side",1.5708,0.02,2.0],["q34",2.1,0.18,1.9]]');
for (const v of views) {
  const [name, az, el, dist, tx, ty, tz] = v;
  renderMeshes(meshes, { out:`preview-${name}.png`, az, el, dist, target:[tx??0.05,ty??0.45,tz??0], w:1000,h:680 });
  console.log('wrote', name);
}
