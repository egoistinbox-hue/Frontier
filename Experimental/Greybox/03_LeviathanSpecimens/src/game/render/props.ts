import * as THREE from "three";
import { clamp, lerp, Noise, Rng, TAU } from "../core/util";
import { fallen } from "../sim/destruction";
import type { CoverKind, PillarKind, TreeKind } from "../world/data";
import { pillarProfile, type Level } from "../world/level";
import { box, cone, cyl, ico, Lo } from "./lowpoly";
import { patch } from "./shared";

const { sin, cos } = Math;

export const propMaterial = () =>
  patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide }), {
    key: "prop",
    vertexPars: "attribute vec2 aEx; varying float vEm; uniform float uTime;",
    position: `vEm = aEx.y;
      #ifdef USE_INSTANCING
      { vec3 ip = instanceMatrix[3].xyz; float w = aEx.x * (sin(uTime * 1.25 + ip.x * .13 + ip.z * .09) * .6 + sin(uTime * 2.9 + ip.x + position.y) * .25); transformed.x += w; transformed.z += w * .6; }
      #endif`,
    fragPars: "varying float vEm;",
    color: "diffuseColor.rgb *= .9 + .2 * vnoise(vWP.xz * 1.1 + vWP.y * .7);",
    emissive: "totalEmissiveRadiance += vColor.rgb * vEm;",
  });

function tree(k: TreeKind): THREE.BufferGeometry {
  const o = new Lo(),
    r = new Rng("tree" + k);
  switch (k) {
    case "pine":
    case "snowpine": {
      const snow = k === "snowpine";
      o.add(cyl(0.16, 0.42, 5, 6), snow ? 0x4a3b33 : 0x553d28);
      for (let i = 0; i < 5; i++) {
        const y = 2.4 + i * 1.95,
          w = 2.7 - i * 0.44;
        o.add(cone(w, 3.3, 8), snow ? [0x3a5b56, 0x4a6e68, 0x5b827a][i % 3] : [0x2e4a2a, 0x365a30, 0x416a38][i % 3], { p: [0, y, 0], r: [r.range(-0.05, 0.05), i, r.range(-0.05, 0.05)], jitter: 0.16, sway: 0.03 + i * 0.03 });
        if (snow) o.add(cone(w * 0.82, 1.7, 8), 0xe8f0f3, { p: [0, y + 1.72, 0], r: [0, i, 0], jitter: 0.12, sway: 0.03 + i * 0.03 });
      }
      break;
    }
    case "broad":
      o.add(cyl(0.2, 0.46, 4.6, 7), 0x5b4632);
      o.add(cyl(0.09, 0.18, 2.8, 5), 0x5b4632, { p: [0, 3.2, 0], r: [0, 0, 0.8] });
      o.add(cyl(0.09, 0.18, 2.6, 5), 0x5b4632, { p: [0, 3.4, 0], r: [0.7, 0, -0.5] });
      for (const [x, y, z, s, c] of [[0, 6.9, 0, 2.7, 0x5f8a36], [-1.8, 5.8, 0.4, 1.9, 0x527a30], [1.5, 6, 1.3, 1.95, 0x6b983e], [0.6, 5.7, -1.7, 1.8, 0x4d732d], [0.3, 8.4, 0.3, 1.7, 0x78a647]])
        o.add(ico(1, 1), c, { p: [x, y, z], s: [s, s * 0.78, s], jitter: 0.14, sway: 0.1 });
      break;
    case "palm": {
      for (let i = 0; i < 6; i++) o.add(cyl(0.2 - i * 0.012, 0.25 - i * 0.012, 1.45, 6), i % 2 ? 0x8a6f4a : 0x7b613f, { p: [i * i * 0.05, i * 1.35, 0], r: [0, 0, -i * 0.05], sway: i * 0.01 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        for (let j = 0; j < 3; j++)
          o.add(box(1.5, 0.05, 0.62 - j * 0.14), [0x5b8f3c, 0x6da347, 0x4f8036][(i + j) % 3], { p: [1.35 + cos(a) * (0.75 + j * 1.25), 8.3 - j * j * 0.42 + 0.1, sin(a) * (0.75 + j * 1.25)], r: [0, -a, -0.12 - j * 0.42], sway: 0.1 + j * 0.06 });
      }
      break;
    }
    case "cypress":
      o.add(cyl(0.34, 0.95, 5, 8), 0x55483a, { jitter: 0.07 });
      o.add(cyl(0.2, 0.36, 7, 7), 0x5d5041, { p: [0, 4.8, 0] });
      for (let i = 0; i < 5; i++) o.add(cone(0.3, 1.5, 4), 0x4c4033, { p: [cos(i * 1.26) * 1.1, 0, sin(i * 1.26) * 1.1], r: [sin(i * 1.26) * 0.5, 0, -cos(i * 1.26) * 0.5] });
      for (const [x, y, z, s] of [[0, 12.6, 0, 3.1], [2, 10.9, 0.6, 2.2], [-1.7, 11.3, -1, 2.3], [0.2, 9.4, 1.9, 1.7]]) {
        o.add(ico(1, 1), y > 11 ? 0x5a6b3c : 0x4a5a33, { p: [x, y, z], s: [s, s * 0.42, s], jitter: 0.14, sway: 0.08 });
        for (let j = 0; j < 3; j++) o.add(box(0.12, 2.2 + j * 0.5, 0.05), 0x7a8259, { p: [x + cos(j * 2.1) * s * 0.6, y - 1.7, z + sin(j * 2.1) * s * 0.6], sway: 0.22 });
      }
      break;
    case "dead":
      o.add(cyl(0.14, 0.42, 5.6, 6), 0x4a4039, { jitter: 0.05 });
      for (let i = 0; i < 6; i++) o.add(cyl(0.02, 0.12, 2.6 - i * 0.2, 4), 0x544a42, { p: [0, 2.6 + i * 0.6, 0], r: [cos(i * 2.2) * 0.95, 0, sin(i * 2.2) * 0.95] });
      break;
    default:
      o.add(cyl(0.42, 0.5, 4.2, 8), 0x55793f);
      o.add(ico(0.44, 1), 0x5f8646, { p: [0, 4.2, 0] });
      for (const s of [-1, 1]) {
        o.add(cyl(0.25, 0.28, 1.1, 7), 0x55793f, { p: [0, s > 0 ? 1.7 : 2.3, 0], r: [0, 0, -s * 1.5] });
        o.add(cyl(0.24, 0.27, 1.6, 7), 0x5f8646, { p: [s * 1.12, s > 0 ? 1.7 : 2.3, 0] });
      }
  }
  return o.build();
}

/** Layered rock (or colossal trunk) whose silhouette is exactly the profile coils are planned on. */
function pillar(kind: PillarKind, v: number, tint: number[]): THREE.BufferGeometry {
  const r = new Rng(kind + v),
    n = new Noise(r),
    o = new Lo();
  const wood = kind === "elder",
    N = wood ? 20 : kind === "basalt" ? 11 : 15,
    M = wood ? 14 : kind === "hoodoo" || kind === "mesa" || kind === "stack" ? 18 : 12;
  const p: number[] = [],
    c: number[] = [],
    ix: number[] = [],
    col = new THREE.Color(),
    stone = kind === "stack" ? [0, 0x9a8f7c, 0xb5a88f, 0x6f6a60] : tint,
    A = new THREE.Color(stone[3]),
    B = new THREE.Color(stone[2]),
    D = new THREE.Color(stone[1]);
  for (let j = 0; j <= M; j++) {
    const t = j / M;
    for (let i = 0; i <= N; i++) {
      const a = ((i % N) / N) * TAU;
      let q = pillarProfile(kind, t);
      if (wood) q *= 1 + 0.09 * sin(a * 7 + t * 2) + (t < 0.14 ? 0.35 * Math.max(0, cos(a * 5)) * (1 - t / 0.14) : 0);
      else q *= 1 + 0.1 * n.s(cos(a) * 1.3 + v * 7, sin(a) * 1.3 + t * 3) + (kind === "ice" ? 0 : 0.045 * (j % 2 ? 1 : -1));
      p.push(cos(a) * q, t + (j > 0 && j < M && !wood ? 0.012 * n.s(a * 2, t * 9) : 0), sin(a) * q);
      if (wood) col.set(0x5a4632).lerp(new THREE.Color(0x3c2f22), 0.5 + 0.5 * sin(a * 7 + t * 2));
      else if (kind === "ice") col.set(0xbfe0ee).lerp(new THREE.Color(0x6fa9c8), clamp(0.5 + 0.6 * n.s(a, t * 4), 0, 1));
      else if (kind === "basalt") col.set(0x3a3738).lerp(new THREE.Color(0x231f22), i % 2);
      else {
        const band = 0.5 + 0.5 * sin(t * 21 + v * 2 + n.s(a, t * 2));
        col.copy(A).lerp(B, band * 0.75).lerp(D, clamp(n.s(a * 1.5, t * 6) * 0.5, 0, 0.5));
      }
      c.push(col.r, col.g, col.b);
    }
  }
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i,
        b = a + 1,
        d = a + N + 1,
        e = d + 1;
      ix.push(a, d, b, b, d, e);
    }
  const top = p.length / 3;
  p.push(0, 1.012, 0);
  col.copy(kind === "ice" ? new THREE.Color(0xeaf5fa) : kind === "basalt" ? new THREE.Color(0x4a4544) : wood ? new THREE.Color(0x3c2f22) : D);
  c.push(col.r, col.g, col.b);
  for (let i = 0; i < N; i++) ix.push(top, M * (N + 1) + i + 1, M * (N + 1) + i);
  let g: THREE.BufferGeometry = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  const cnt = g.attributes.position.count;
  g.setAttribute("aEx", new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  if (!wood) return g;
  // Canopy modelled at a 1:10 radius-to-height ratio, then squashed into the unit space.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      q = i === 0 ? 0 : 1.9 + (i % 3) * 0.8;
    o.add(ico(1, 1), [0x3f5e2c, 0x4d7034, 0x5c813d][i % 3], { p: [cos(a) * q, 8.7 + (i % 4) * 0.42, sin(a) * q], s: [2.2 - (i % 3) * 0.35, 1.05 - (i % 3) * 0.12, 2.2 - (i % 3) * 0.35], jitter: 0.12, sway: 0.02 });
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + v;
    o.add(cyl(0.09, 0.24, 2.9, 5), 0x4a3a2a, { p: [cos(a) * 0.4, 6.7 + (i % 3) * 0.4, sin(a) * 0.4], r: [sin(a) * 0.95, 0, -cos(a) * 0.95] });
  }
  const can = o.build();
  can.scale(1, 0.1, 1);
  can.computeVertexNormals();
  return mergeTwo(g, can);
}
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "color", "aEx"]) {
    const x = a.attributes[k] as THREE.BufferAttribute,
      y = b.attributes[k] as THREE.BufferAttribute;
    const m = new Float32Array(x.array.length + y.array.length);
    m.set(x.array as Float32Array);
    m.set(y.array as Float32Array, x.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(m, x.itemSize));
  }
  return g;
}

function cover(k: CoverKind, tint: number[]): THREE.BufferGeometry {
  const o = new Lo(),
    r = new Rng("cover" + k);
  const ring = (n: number, f: (x: number, z: number, i: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = r.range(0, TAU),
        q = Math.sqrt(r.next());
      f(cos(a) * q, sin(a) * q, i);
    }
  };
  if (k === "reed") ring(110, (x, z, i) => o.add(cone(0.028, r.range(0.35, 0.75), 3), [0x7a7d45, 0x8c8b52, 0x666b3a][i % 3], { p: [x, 0, z], r: [r.range(-0.2, 0.2), r.next() * 6, r.range(-0.2, 0.2)], sway: 0.05 }));
  else if (k === "fern")
    ring(20, (x, z, i) => {
      const s = r.range(0.2, 0.36);
      o.add(ico(1, 0), [0x3f6a30, 0x4f7d38, 0x5e8f42][i % 3], { p: [x * 0.9, s * 0.55, z * 0.9], s: [s, s * 0.9, s], jitter: 0.24, sway: 0.03 });
    });
  else if (k === "scrub")
    ring(17, (x, z, i) => {
      const s = r.range(0.17, 0.32);
      o.add(ico(1, 0), [0x8a7b4c, 0x9c8a55, 0x75693f][i % 3], { p: [x * 0.9, s * 0.5, z * 0.9], s: [s, s * 0.85, s], jitter: 0.3, sway: 0.02 });
      for (let j = 0; j < 3; j++) o.add(cone(0.02, 0.4, 3), 0x6d6140, { p: [x * 0.9, 0, z * 0.9], r: [r.range(-0.6, 0.6), 0, r.range(-0.6, 0.6)] });
    });
  else if (k === "drift")
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU * 0.75;
      o.add(ico(1, 1), i % 2 ? 0xe9f1f5 : 0xd6e4ec, { p: [cos(a) * 0.82, 0.1, sin(a) * 0.82], s: [0.42, 0.34 + (i % 3) * 0.08, 0.42], jitter: 0.08 });
    }
  else if (k === "rockarch") {
    const c = [tint[3], tint[2]];
    for (const [x, z, h] of [[-0.8, -0.2, 0.78], [0.78, 0.1, 0.7], [-0.5, 0.75, 0.55], [0.5, -0.8, 0.6]]) o.add(ico(1, 1), c[h > 0.65 ? 0 : 1], { p: [x, h * 0.35, z], s: [0.3, h * 0.7, 0.32], jitter: 0.12 });
    o.add(ico(1, 1), c[0], { p: [0, 0.86, 0], s: [1.15, 0.17, 0.95], jitter: 0.1 });
  } else {
    // stripped hauler: a hull to park behind
    const c = [0x6e5a4a, 0x55606a, 0x7d4a34];
    o.add(box(1.5, 0.46, 0.56), c[0], { p: [0, 0.32, -0.2], r: [0, 0.2, 0.09] });
    o.add(box(0.5, 0.42, 0.52), c[1], { p: [0.72, 0.52, 0.0], r: [0, 0.2, -0.1] });
    o.add(box(1.1, 0.05, 0.9), c[2], { p: [-0.2, 0.62, 0.45], r: [0.5, 0.1, 0.05] });
    for (const [x, z] of [[-0.55, 0.35], [0.5, 0.4], [-0.8, -0.5]]) o.add(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 9), 0x26262a, { p: [x, 0.12, z], r: [1.2, 0, 0.3] });
    for (let i = 0; i < 7; i++) o.add(box(0.2, 0.05, 0.14), c[i % 3], { p: [r.range(-1, 1), 0.03, r.range(-1, 1)], r: [0, i, 0.2] });
  }
  return o.build();
}

const STYLE = [0x6f8798, 0x9b968c, 0x8b5c48, 0x8f8a80, 0xb98f64, 0x74797c];

interface Slot {
  mesh: THREE.InstancedMesh;
  i: number;
}
/** Static scenery plus the live state of trees, buildings and anything torn loose. */
export class PropsView {
  readonly group = new THREE.Group();
  private mat = propMaterial();
  private bmat: THREE.MeshStandardMaterial;
  private bu = { uNight: { value: 0 } };
  private level: Level | null = null;
  private trees: { mesh: THREE.InstancedMesh; ids: number[] }[] = [];
  private slot: Slot[] = [];
  private cells: THREE.InstancedMesh | null = null;
  private bAlive: number[] = [];
  private tv = -1;
  private cv = -1;
  private rockSlot: Slot[] = [];
  private coverSlot: Slot[] = [];
  private burnt = new THREE.Color(0.13, 0.115, 0.11);
  private geo = new Map<string, THREE.BufferGeometry>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private o = { x: 0, y: 0, z: 0 };
  constructor() {
    this.bmat = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), {
      key: "cells",
      uniforms: this.bu,
      vertexPars: "attribute vec4 iCell; varying vec4 vCell; varying vec3 vLP, vLN;",
      position: "vCell = iCell; vLP = position; vLN = normal;",
      fragPars: "varying vec4 vCell; varying vec3 vLP, vLN; uniform float uNight; float cGlass; vec3 cLit;",
      color: `{
        int st = int(vCell.x + .5); float mask = vCell.w; bool roof = abs(vLN.y) > .5; float bit = vLN.x < -.5 ? 1. : vLN.x > .5 ? 2. : vLN.z < -.5 ? 4. : vLN.z > .5 ? 8. : 16.;
        bool ext = mod(floor(mask / bit), 2.) > .5; float px = fwidth(vLP.x) + fwidth(vLP.y) + fwidth(vLP.z), fine = smoothstep(.09, .015, px), wide = smoothstep(.5, .16, px); vec2 f = roof ? vLP.xz : vec2(abs(vLN.x) > .5 ? vLP.z : vLP.x, vLP.y); float n = vnoise(vWP.xz * .9 + vWP.y), g = vnoise(vWP.xz * 3.7 + vWP.y * 2.3);
        g = mix(.5, g, fine); n = mix(.5, n, wide); vec3 wall = diffuseColor.rgb * (.78 + .3 * n + .14 * g); cGlass = 0.; cLit = vec3(0.);
        if (!ext) {
          // torn open: floor slab, dark rooms, stained partitions
          float slab = step(.4, abs(f.y)); wall = mix(vec3(.12, .1, .09) * (.6 + g), vec3(.42, .4, .37) * (.7 + .4 * g), slab); wall = mix(wall, vec3(.3, .2, .14), step(.93, fract(f.x * 3.1 + .2)) * (1. - slab)); if (roof) wall = vec3(.4, .38, .35) * (.6 + .6 * g);
        } else if (roof) wall *= .72 + .2 * g;
        else {
          float cols = st == 0 ? 3. : st == 4 ? 1. : 2.; vec2 c = fract((f + .5) * vec2(cols, 1.)) - .5; vec2 hs = st == 0 ? vec2(.45, .43) : st == 4 ? vec2(.16, .2) : st == 5 ? vec2(.38, .13) : vec2(.28, .28); vec2 off = vec2(0., st == 0 ? 0. : .06);
          float id = h12(floor((f + .5) * vec2(cols, 1.)) + vCell.z * 91.7); float w = smoothstep(px * .6 + .004, -px * .6 - .004, max(abs(c.x) - hs.x, abs(c.y - off.y) - hs.y)) * mix(.35, 1., wide);
          float sill = step(max(abs(c.x) - hs.x - .05, abs(c.y - off.y) - hs.y - .045), 0.) - w; wall *= 1. - .16 * smoothstep(.42, .5, -f.y) * g; wall = mix(wall, wall * 1.22, clamp(sill, 0., 1.) * .7 * fine); if (st == 5) wall *= .93 + .07 * sin(f.x * 95.) * fine;
          float gone = step(.8, id); cGlass = w * (1. - gone); wall = mix(wall, mix(vec3(.035, .05, .062) * (1. + id), vec3(.012), gone), w); cLit = w * step(.955, fract(id * 7.13)) * uNight * vec3(1., .66, .32) * 2.4;
        }
        diffuseColor.rgb = wall; }`,
      rough: "roughnessFactor = mix(.92, .12, cGlass);",
      metal: "metalnessFactor = mix(0., .35, cGlass);",
      emissive: "totalEmissiveRadiance += cLit;",
    });
  }
  private g(key: string, mk: () => THREE.BufferGeometry) {
    let q = this.geo.get(key);
    if (!q) this.geo.set(key, (q = mk()));
    return q;
  }
  private inst(g: THREE.BufferGeometry, n: number, mat: THREE.Material = this.mat) {
    const m = new THREE.InstancedMesh(g, mat, n);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }
  private put(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number) {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, ry, 0)), this.s.set(sx, sy, sz));
    mesh.setMatrixAt(i, this.m);
  }

  load(L: Level, dark: number) {
    this.level = L;
    // cell boxes carry per-level attributes; every other geometry is cached and shared
    this.cells?.geometry.dispose();
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      (c as THREE.InstancedMesh).dispose?.();
    }
    this.trees = [];
    this.slot = [];
    this.rockSlot = [];
    this.coverSlot = [];
    this.cv = L.clutterVersion;
    L.treeDirty.clear();
    this.bu.uNight.value = dark;
    const tint = L.biome.ground;
    const by = new Map<TreeKind, number[]>();
    L.trees.forEach((t, i) => (by.get(t.kind) ?? by.set(t.kind, []).get(t.kind)!).push(i));
    for (const [k, ids] of by) {
      const mesh = this.inst(this.g("t" + k, () => tree(k)), ids.length);
      ids.forEach((id, i) => (this.slot[id] = { mesh, i }));
      this.trees.push({ mesh, ids });
      const c = new THREE.Color();
      ids.forEach((id, i) => {
        const v = L.trees[id].rot / TAU;
        mesh.setColorAt(i, c.setRGB(0.82 + v * 0.36, 0.86 + v * 0.26, 0.82 + ((v * 7) % 1) * 0.22));
      });
    }
    L.trees.forEach((_, i) => this.tree(i));
    this.tv = L.treeVersion;
    for (const t of this.trees) t.mesh.instanceMatrix.needsUpdate = true;

    for (let v = 0; v < 3; v++) {
      const list = L.rocks.filter((r) => r.variant === v && r.r > 0);
      if (!list.length) continue;
      const ice = L.spec.biome === "tundra";
      const mesh = this.inst(this.g(`rock${v}:${L.spec.biome}`, () => new Lo().add(ico(1, 1), ice ? 0x9db4c2 : tint[3], { jitter: 0.2 + v * 0.06, s: [1, 0.86, 1] }).add(ico(0.55, 0), ice ? 0xdfeaf0 : tint[2], { p: [0.62, -0.2, 0.4 - v * 0.4], jitter: 0.2 }).build()), list.length);
      list.forEach((r, i) => {
        this.rockSlot[L.rocks.indexOf(r)] = { mesh, i };
        this.put(mesh, i, r.x, r.y + r.sy * 0.18, r.z, r.rot, r.gone ? 0 : r.r, r.sy, r.gone ? 0 : r.r);
      });
    }
    for (let v = 0; v < 4; v++) {
      const list = L.pillars.filter((p) => p.variant === v);
      if (!list.length) continue;
      const kind = list[0].kind;
      const mesh = this.inst(this.g(`pil${kind}${v}:${L.spec.biome}`, () => pillar(kind, v, tint)), list.length);
      list.forEach((p, i) => this.put(mesh, i, p.x, p.baseY, p.z, p.rot, p.r, p.h, p.r));
    }
    for (const k of new Set(L.covers.map((c) => c.kind))) {
      const list = L.covers.filter((c) => c.kind === k);
      const mesh = this.inst(this.g(`cov${k}:${L.spec.biome}`, () => cover(k, tint)), list.length);
      const h = { reed: 1.05, fern: 0.8, scrub: 0.8, drift: 0.9, rockarch: 0.95, wreck: 0.95 }[k];
      list.forEach((c, i) => {
        this.coverSlot[L.covers.indexOf(c)] = { mesh, i };
        this.put(mesh, i, c.x, c.y - 0.15, c.z, c.rot, c.gone ? 0 : c.r, c.r * h, c.gone ? 0 : c.r);
      });
    }
    this.cells = null;
    this.bAlive = [];
    if (L.buildings.length) this.buildings(L);
  }

  private buildings(L: Level) {
    const mesh = this.inst(new THREE.BoxGeometry(1, 1, 1), L.cellCount, this.bmat);
    const at = new Float32Array(L.cellCount * 4),
      c = new THREE.Color(),
      r = new Rng(L.spec.key + "/cells");
    for (const b of L.buildings) {
      const per = b.nx * b.nz;
      for (let i = 0; i < b.cells.length; i++) {
        const a = i % b.nx,
          d = ((i / b.nx) | 0) % b.nz,
          f = (i / per) | 0,
          k = b.first + i;
        const mask = (a === 0 ? 1 : 0) + (a === b.nx - 1 ? 2 : 0) + (d === 0 ? 4 : 0) + (d === b.nz - 1 ? 8 : 0) + (f === b.ny - 1 || !b.cells[i + per] ? 16 : 0);
        at.set([b.style, b.tint, r.next(), mask], k * 4);
        c.set(STYLE[b.style]).multiplyScalar(0.75 + b.tint * 0.5);
        mesh.setColorAt(k, c);
      }
    }
    mesh.geometry.setAttribute("iCell", new THREE.InstancedBufferAttribute(at, 4));
    this.cells = mesh;
    for (const b of L.buildings) {
      this.building(L, b.id);
      this.bAlive[b.id] = b.alive;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  private building(L: Level, id: number) {
    const b = L.buildings[id],
      mesh = this.cells!,
      per = b.nx * b.nz,
      F = b.fall;
    for (let i = 0; i < b.cells.length; i++) {
      const k = b.first + i;
      if (!b.cells[i]) {
        mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
        continue;
      }
      const f = (i / per) | 0,
        x = b.x + ((i % b.nx) - (b.nx - 1) / 2) * b.cw,
        y = b.y + (f + 0.5) * b.ch,
        z = b.z + ((((i / b.nx) | 0) % b.nz) - (b.nz - 1) / 2) * b.cw;
      if (F && f >= F.from) {
        fallen(b, x, y, z, this.o);
        this.q.setFromAxisAngle(this.p.set(F.dz, 0, -F.dx), F.topple ? F.ang : 0);
        this.m.compose(this.p.set(this.o.x, this.o.y, this.o.z), this.q, this.s.set(b.cw, b.ch, b.cw));
      } else this.m.compose(this.p.set(x, y, z), this.q.identity(), this.s.set(b.cw, b.ch, b.cw));
      mesh.setMatrixAt(k, this.m);
    }
  }
  private tree(i: number) {
    const L = this.level!,
      t = L.trees[i],
      s = this.slot[i];
    if (!s) return;
    if (t.state === 3) {
      s.mesh.setMatrixAt(s.i, this.m.makeScale(0, 0, 0));
      return;
    }
    if (t.state === 4) return; // in the air, drawn with the loose pieces
    if (t.char) {
      s.mesh.setColorAt(s.i, this.burnt);
      if (s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
    }
    this.q.setFromEuler(this.e.set(0, t.rot, 0));
    if (t.fall > 0) {
      const ax = this.p.set(cos(t.fallDir), 0, -sin(t.fallDir));
      this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, t.fall));
    }
    const y = t.state === 2 ? lerp(t.y, L.heightAt(t.x, t.z), 1) + 0.1 : t.y;
    this.m.compose(this.p.set(t.x, y - 0.15, t.z), this.q, this.s.setScalar(t.scale));
    s.mesh.setMatrixAt(s.i, this.m);
  }
  update() {
    const L = this.level;
    if (!L) return;
    if (L.treeVersion !== this.tv || L.treeDirty.size) {
      if (L.treeVersion !== this.tv) L.trees.forEach((t, i) => (t.state === 1 || t.state === 2) && this.tree(i));
      this.tv = L.treeVersion;
      for (const i of L.treeDirty) this.tree(i);
      L.treeDirty.clear();
      for (const t of this.trees) t.mesh.instanceMatrix.needsUpdate = true;
    }
    if (L.clutterVersion !== this.cv) {
      this.cv = L.clutterVersion;
      const wipe = (s: Slot | undefined) => {
        if (!s) return;
        s.mesh.setMatrixAt(s.i, this.m.makeScale(0, 0, 0));
        s.mesh.instanceMatrix.needsUpdate = true;
      };
      L.rocks.forEach((r, i) => r.gone && wipe(this.rockSlot[i]));
      L.covers.forEach((c, i) => c.gone && wipe(this.coverSlot[i]));
    }
    for (const o of L.loose) {
      const s = (o.kind === "tree" ? this.slot : o.kind === "rock" ? this.rockSlot : this.coverSlot)[o.ref];
      if (!s) continue;
      const k = o.kind === "tree" ? L.trees[o.ref].scale : o.kind === "rock" ? L.rocks[o.ref].r : L.covers[o.ref].r,
        fade = Math.min(1, (14 - o.t) / 1.5);
      this.q.setFromEuler(this.e.set(o.spin, o.turn, o.spin * 0.7));
      // spin about the middle rather than the root
      const mid = o.kind === "tree" ? L.trees[o.ref].h * 0.45 : 0;
      this.p.set(0, -mid, 0).applyQuaternion(this.q);
      this.m.compose(this.p.set(this.p.x + o.x, this.p.y + o.y, this.p.z + o.z), this.q, this.s.setScalar(k * fade));
      s.mesh.setMatrixAt(s.i, this.m);
      s.mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.cells) {
      let any = false;
      for (const b of L.buildings)
        if (b.fall || this.bAlive[b.id] !== b.alive) {
          this.bAlive[b.id] = b.fall ? -1 : b.alive;
          this.building(L, b.id);
          any = true;
        }
      if (any) this.cells.instanceMatrix.needsUpdate = true;
    }
  }
}
