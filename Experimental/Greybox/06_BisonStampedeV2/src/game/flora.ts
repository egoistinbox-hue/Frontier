// Prairie cover that lives in a wrapped patch around the camera: grass, sage and the
// pebbles that visibly hop when the ground shakes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, TRAMPLE_SPAN, ambient, rng } from './shared';
import type { World } from './world';

class Patch {
  readonly mesh: THREE.Mesh; private base: Float32Array; private pos: Float32Array; private attr: THREE.InstancedBufferAttribute; private cell: Int32Array;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly count: number, readonly span: number, private scaleAt: (x: number, z: number, r: number) => number, seed: number, shadow = false) {
    const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
    const R = rng(seed); this.base = new Float32Array(count * 3); this.pos = new Float32Array(count * 4); this.cell = new Int32Array(count * 2).fill(-99999);
    for (let i = 0; i < count; i++) { this.base[i * 3] = R() * span; this.base[i * 3 + 1] = R() * span; this.base[i * 3 + 2] = R(); }
    this.attr = new THREE.InstancedBufferAttribute(this.pos, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', this.attr); g.instanceCount = count;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.receiveShadow = true; this.mesh.castShadow = shadow;
  }
  update(world: World, x: number, z: number) {
    const s = this.span, x0 = x - s / 2, z0 = z - s / 2; let dirty = false;
    for (let i = 0; i < this.count; i++) {
      const bx = this.base[i * 3], bz = this.base[i * 3 + 1], cx = Math.ceil((x0 - bx) / s), cz = Math.ceil((z0 - bz) / s);
      if (cx === this.cell[i * 2] && cz === this.cell[i * 2 + 1]) continue;
      this.cell[i * 2] = cx; this.cell[i * 2 + 1] = cz; const px = bx + cx * s, pz = bz + cz * s, k = i * 4;
      this.pos[k] = px; this.pos[k + 1] = world.height(px, pz); this.pos[k + 2] = pz; this.pos[k + 3] = this.scaleAt(px, pz, this.base[i * 3 + 2]); dirty = true;
    }
    if (dirty) this.attr.needsUpdate = true;
  }
}

function tuft(blades: number, seed: number) {
  const R = rng(seed), p: number[] = [], n: number[] = [], h: number[] = [], idx: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * 0.21, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.0042 + R() * 0.0046, H = 0.20 + R() * 0.30, lean = 0.04 + R() * 0.22, b = R() * 6.283, dx = Math.cos(b), dz = Math.sin(b), k = p.length / 3;
    const sx = -dz * w, sz = dx * w;
    for (const [t, ww] of [[0, 1], [0.55, 0.75]] as const) for (const s of [-1, 1]) { p.push(x + dx * lean * t * t + sx * s * ww, H * t, z + dz * lean * t * t + sz * s * ww); n.push(dx * 0.35, 0.9, dz * 0.35); h.push(t); }
    p.push(x + dx * lean, H, z + dz * lean); n.push(dx * 0.35, 0.9, dz * 0.35); h.push(1); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); g.setIndex(idx); return g;
}

function plantMaterial(kind: 'grass' | 'sage' | 'pebble', span: number) {
  const m = new THREE.MeshLambertMaterial({ side: kind === 'pebble' ? THREE.FrontSide : THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uTrample: G.uTrample, uVib: G.uVib, uFocus: G.uFocus, uWind: G.uWind, uSun: G.uSun });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aI; ${kind === 'pebble' ? '' : 'attribute float aH;'} uniform float uTime, uVib; uniform sampler2D uTrample; uniform vec3 uFocus; uniform vec2 uWind; varying float vH; varying vec3 vIP; varying float vSd;`)
      .replace('#include <beginnormal_vertex>', `float sd = fract(sin(dot(aI.xz, vec2(12.989, 78.233))) * 43758.545), an = sd * 6.283; mat2 rm = mat2(cos(an), -sin(an), sin(an), cos(an)); vec3 objectNormal = normal; objectNormal.xz = rm * objectNormal.xz;`)
      .replace('#include <begin_vertex>', `
        vec2 fd = abs(aI.xz - uFocus.xz); float inMap = 1. - smoothstep(80., 94., max(fd.x, fd.y)), tr = texture2D(uTrample, aI.xz / ${TRAMPLE_SPAN.toFixed(1)}).r * inMap;
        float edge = 1. - smoothstep(${(span * 0.38).toFixed(1)}, ${(span * 0.5).toFixed(1)}, length(aI.xz - cameraPosition.xz)); float sc = aI.w * edge; vSd = sd;
        vec3 transformed = position * sc; transformed.xz = rm * transformed.xz;
        ${kind === 'pebble' ? `vH = 1.; float hop = abs(sin(uTime * (19. + sd * 23.) + sd * 40.)); transformed.y += hop * hop * uVib * (.05 + .16 * sd) * step(.35, fract(sd * 7.)); transformed.xz += vec2(sin(uTime * 31. + sd * 9.), cos(uTime * 27. + sd * 5.)) * uVib * .012;` : `
        vH = aH; float g = sin(uTime * 1.7 + aI.x * .21 + aI.z * .17) + .5 * sin(uTime * 4.3 + aI.x * .9 - aI.z * .7), sh2 = uVib * .10 * sin(uTime * 41. + sd * 30.);
        float b = aH * aH * sc; transformed.xz += uWind * (.10 + .07 * g) * b + sh2 * b; transformed.y *= 1. - .86 * tr; transformed.xz *= 1. + tr * .9; transformed.y -= .10 * b * abs(g) * .4;`}
        transformed += aI.xyz; vIP = transformed;`);
    const col = kind === 'grass' ? 'mix(vec3(.17, .115, .05), mix(vec3(.62, .43, .17), vec3(.70, .58, .30), vSd), vH * vH * .9 + .06)' : kind === 'sage' ? 'mix(vec3(.11, .10, .06), mix(vec3(.33, .35, .24), vec3(.45, .40, .24), vSd), vH)' : 'mix(vec3(.30, .18, .10), vec3(.50, .34, .21), vSd)';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vIP; varying float vSd; uniform vec3 uSun;').replace('#include <map_fragment>', `diffuseColor.rgb = ${col};`)
      .replace('#include <aomap_fragment>', kind === 'pebble' ? ambient('.6') : `${ambient('.7')} { vec3 vd = normalize(vIP - cameraPosition); float th = pow(max(dot(vd, uSun), 0.), 2.5); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.5, .95, .45) * th * vH * 1.5; }`)
      .replace('#include <normal_fragment_begin>', kind === 'pebble' ? '#include <normal_fragment_begin>' : 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `plant-${kind}`; return m;
}

export class Flora {
  readonly group = new THREE.Group(); private patches: Patch[] = [];
  constructor(world: World, amount: number) {
    const grass = (x: number, z: number, r: number) => { const g = world.grass(x, z), w = Math.abs(x - world.center(z)) - world.half(z, x > world.center(z) ? 1 : -1); if (r >= g * (w > 6 ? 0.45 : 1)) return 0; const s = Math.abs(world.height(x + 1, z) - world.height(x - 1, z)) + Math.abs(world.height(x, z + 1) - world.height(x, z - 1)); return s > 1.5 ? 0 : 0.7 + r * 0.85; };
    const add = (p: Patch) => { this.patches.push(p); this.group.add(p.mesh); };
    add(new Patch(tuft(15, 3), plantMaterial('grass', 64), amount, 64, grass, 11));
    add(new Patch(tuft(8, 8).scale(2.1, 1, 2.1), plantMaterial('grass', 160), Math.round(amount * 0.8), 160, (x, z, r) => grass(x, z, r) * 1.4, 12));
    const bush = mergeGeometries([0, 1, 2, 3].map((i) => tuft(9, 20 + i).rotateY(i).scale(1.7, 1.0, 1.7)))!;
    add(new Patch(bush, plantMaterial('sage', 200), Math.round(amount * 0.045), 200, (x, z, r) => { const d = Math.abs(x - world.center(z)) / world.half(z); const s = Math.abs(world.height(x + 1, z) - world.height(x - 1, z)); return d > 0.72 && s < 1.6 && world.waterDepth(x, z) <= 0 ? 1.0 + r * 1.1 : 0; }, 13, true));
    const pebble = new THREE.IcosahedronGeometry(1, 0); pebble.deleteAttribute('uv');
    add(new Patch(pebble, plantMaterial('pebble', 46), Math.round(amount * 0.16), 46, (_x, _z, r) => 0.014 + r * r * r * 0.055, 14));
  }
  update(world: World, x: number, z: number) { for (const p of this.patches) p.update(world, x, z); }
}
