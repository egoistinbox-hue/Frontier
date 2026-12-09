// Verify that every GLSL include we splice into actually exists in three's
// Standard material shader, so onBeforeCompile can never silently no-op.
import fs from 'node:fs';
const src = fs.readFileSync('node_modules/three/build/three.module.js', 'utf8');
const hooks = [
  '#include <common>', '#include <worldpos_vertex>', '#include <color_fragment>',
  '#include <normal_fragment_maps>', '#include <aomap_fragment>', '#include <begin_vertex>',
];
for (const h of hooks) {
  const n = src.split(h).length - 1;
  console.log(n > 0 ? 'OK  ' : 'MISS', h, '(' + n + ' occurrences)');
}
// our material patches
const main = fs.readFileSync('src/main.js', 'utf8');
const coat = fs.readFileSync('src/shaders/coat.js', 'utf8');
for (const h of [...main.matchAll(/'#include <([a-z_]+)>'/g)].map((m) => m[1]))
  if (!src.includes('#include <' + h + '>')) console.log('MISS in main.js:', h);
for (const h of [...coat.matchAll(/'#include <([a-z_]+)>'/g)].map((m) => m[1]))
  if (!src.includes('#include <' + h + '>')) console.log('MISS in coat.js:', h);
console.log('done');
