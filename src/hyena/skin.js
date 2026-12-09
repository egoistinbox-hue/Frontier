// Build the hyena skin mesh by sampling the SDF and running surface nets.
import { buildHyenaField, BODY_BOX } from './body.js';
import { surfaceNets, taubin, computeNormals } from '../geom/surfacenets.js';

export function buildSkin({ step = 0.0075, smooth = 5, field = null } = {}) {
  const f = field || buildHyenaField({ detail: 1 });
  const box = BODY_BOX;
  const nx = Math.ceil((box.max[0] - box.min[0]) / step) + 1;
  const ny = Math.ceil((box.max[1] - box.min[1]) / step) + 1;
  const nz = Math.ceil((box.max[2] - box.min[2]) / step) + 1;
  const grid = f.sample(nx, ny, nz, box.min, step);
  const { pos, idx } = surfaceNets(grid, nx, ny, nz, box.min, step);
  taubin(pos, idx, smooth, 0.55, -0.56);
  const normals = computeNormals(pos, idx);
  return { pos, idx, normals, field: f, step };
}
