import { buildHyena } from '../src/hyena/anatomy.js';
import { renderMeshes } from './raster.js';

const parts = buildHyena();
const colors = {
  torso: [0.72, 0.66, 0.54],
  neck: [0.70, 0.64, 0.52],
  head: [0.74, 0.68, 0.56],
  muzzle: [0.70, 0.64, 0.53],
  jaw: [0.66, 0.6, 0.5],
  nose: [0.15, 0.12, 0.12],
  tail: [0.6, 0.54, 0.44],
  eye: [0.1, 0.08, 0.06],
  lid: [0.2, 0.15, 0.13],
  ear: [0.68, 0.62, 0.52],
  foreleg: [0.55, 0.49, 0.4],
  hindleg: [0.55, 0.49, 0.4],
  forepaw: [0.4, 0.35, 0.3],
  hindpaw: [0.4, 0.35, 0.3],
};
const meshes = parts.map((p) => ({ mesh: p.mesh, color: colors[p.kind] || [0.7, 0.7, 0.7] }));
const views = JSON.parse(process.argv[2] || '[["side",0.0,0.05,2.15],["three",0.62,0.12,2.15],["front",1.25,0.15,1.4]]');
for (const [name, az, el, dist] of views) {
  renderMeshes(meshes, { out: `preview-${name}.png`, az, el, dist, target: [0.15, 0.4, 0], w: 900, h: 620 });
  console.log('wrote', `preview-${name}.png`);
}
console.log('verts', parts.reduce((a, p) => a + p.mesh.vertCount, 0), 'tris', parts.reduce((a, p) => a + p.mesh.idx.length / 3, 0));
