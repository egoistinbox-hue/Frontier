import { buildHeadField, HEAD_BOX, buildEarGeometry } from '../src/hyena/head.js';
import { surfaceNets, taubin, computeNormals } from '../src/geom/surfacenets.js';
import { renderMeshes } from './raster.js';

const step = Number(process.env.STEP || 0.0025);
const f = buildHeadField();
const box = HEAD_BOX;
const nx = Math.ceil((box.max[0]-box.min[0])/step)+1;
const ny = Math.ceil((box.max[1]-box.min[1])/step)+1;
const nz = Math.ceil((box.max[2]-box.min[2])/step)+1;
const grid = f.sample(nx,ny,nz,box.min,step);
const { pos, idx } = surfaceNets(grid,nx,ny,nz,box.min,step);
taubin(pos, idx, 4, 0.5, -0.53);
const mesh = { vertCount: pos.length/3, idx, v(i){return [pos[i*3],pos[i*3+1],pos[i*3+2]];}, computeNormals(){return computeNormals(pos,idx);} };
const earMesh = (side) => {
  const e = buildEarGeometry(side);
  return { vertCount: e.pos.length/3, idx: e.idx, v(i){return [e.pos[i*3],e.pos[i*3+1],e.pos[i*3+2]];}, computeNormals(){return computeNormals(new Float32Array(e.pos), e.idx);} };
};
console.log('head verts', mesh.vertCount);
const meshes = [{mesh, color:[0.72,0.66,0.54]}, {mesh: earMesh(1), color:[0.62,0.55,0.45]}, {mesh: earMesh(-1), color:[0.62,0.55,0.45]}];
const views = JSON.parse(process.argv[2] || '[["hside",1.5708,0.1,0.5],["hfront",0.15,0.15,0.45],["hquarter",2.2,0.25,0.5]]');
for (const [name, az, el, dist, tx, ty, tz] of views) {
  renderMeshes(meshes, { out:`preview-${name}.png`, az, el, dist, target:[tx??0.05,ty??-0.01,tz??0], w:900,h:620 });
  console.log('wrote', name);
}
