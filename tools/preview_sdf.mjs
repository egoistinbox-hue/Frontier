import { buildSkin } from '../src/hyena/skin.js';
import { renderMeshes } from './raster.js';

const step = Number(process.env.STEP || 0.009);
console.time('skin');
const skin = buildSkin({ step, smooth: 6 });
console.timeEnd('skin');
const mesh = {
  vertCount: skin.pos.length / 3,
  idx: skin.idx,
  v(i) {
    return [skin.pos[i * 3], skin.pos[i * 3 + 1], skin.pos[i * 3 + 2]];
  },
  computeNormals() {
    return skin.normals;
  },
};
console.log('verts', mesh.vertCount, 'tris', skin.idx.length / 3);
const views = JSON.parse(process.argv[2] || '[["side",1.5708,0.02,2.3],["quarter",2.25,0.28,2.3]]');
for (const v of views) {
  const [name, az, el, dist, tx, ty, tz] = v;
  renderMeshes([{ mesh, color: [0.72, 0.66, 0.54] }], {
    out: `preview-${name}.png`, az, el, dist, target: [tx ?? 0.03, ty ?? 0.45, tz ?? 0], w: 900, h: 620,
  });
  console.log('wrote', name);
}
