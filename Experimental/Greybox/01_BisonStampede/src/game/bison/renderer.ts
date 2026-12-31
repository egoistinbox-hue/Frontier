import * as THREE from 'three';
import type { Assets } from '../assets';
import { NB } from './rig';

const TEXELS = NB * 3;

/** Shared by every bison material: fetches 3x4 bone rows from a float texture, one row per animal. */
const SKIN_PARS = /* glsl */ `
uniform highp sampler2D uBones;
attribute vec4 aSkinI;
attribute vec4 aSkinW;
attribute float aRow;
attribute vec4 aTint;
attribute vec2 aFx;
varying vec4 vTint;
varying vec2 vFx;
varying float vObjY;
mat4 boneAt(float b) {
  int x = int(b + 0.5) * 3, y = int(aRow + 0.5);
  vec4 r0 = texelFetch(uBones, ivec2(x, y), 0), r1 = texelFetch(uBones, ivec2(x + 1, y), 0), r2 = texelFetch(uBones, ivec2(x + 2, y), 0);
  return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.);
}
#ifdef BISON_COLOR
attribute vec4 aCol;
varying vec3 vHide;
#endif
`;
const SKIN_BASE = /* glsl */ `
mat4 skinM = boneAt(aSkinI.x) * aSkinW.x + boneAt(aSkinI.y) * aSkinW.y;
#ifndef BISON_COLOR
skinM += boneAt(aSkinI.z) * aSkinW.z + boneAt(aSkinI.w) * aSkinW.w;
#endif
vTint = aTint; vFx = aFx; vObjY = position.y * 0.7;
#ifdef BISON_COLOR
vHide = aCol.rgb * aCol.rgb;
#endif
`;

export interface HerdUniforms {
  uBones: { value: THREE.DataTexture };
  uDust: { value: THREE.Color };
  uRim: { value: THREE.Color };
  uSunV: { value: THREE.Vector3 };
}

function patch(mat: THREE.Material, u: HerdUniforms, depth: boolean, coloured: boolean) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (coloured ? '#define BISON_COLOR\n' : '') + SKIN_PARS)
      .replace('#include <skinbase_vertex>', SKIN_BASE)
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(skinM) * objectNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position * 0.7;')
      .replace('#include <skinning_vertex>', 'transformed = (skinM * vec4(transformed, 1.0)).xyz;');
    if (depth) return;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uDust; uniform vec3 uRim; uniform vec3 uSunV;
varying vec4 vTint; varying vec2 vFx; varying float vObjY;
${coloured ? 'varying vec3 vHide;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
${coloured ? 'diffuseColor.rgb = vHide;' : ''}
{ // near-camera dissolve so a bison brushing the lens never blocks the view
  float d = length(vViewPosition);
  if (d < 2.6) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n > smoothstep(0.9, 2.6, d)) discard; }
}
float luma = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.72, 0.60) * (0.14 + min(luma, 0.5) * 1.5), vTint.a) * vTint.rgb;
// trail dust cakes the legs and belly first
float cake = vFx.x * smoothstep(0.46, 0.04, vObjY) + vFx.x * vFx.x * 0.3;
diffuseColor.rgb = mix(diffuseColor.rgb, uDust * (0.55 + luma), clamp(cake, 0., 0.85));`)
      .replace('#include <opaque_fragment>', `
{ // guard hairs catch the low sun: wide, soft rim that only exists on the lit side
  vec3 vd = normalize(vViewPosition);
  float fr = pow(1.0 - saturate(dot(normal, vd)), 2.2);
  outgoingLight += diffuseColor.rgb * vec3(0.30, 0.25, 0.21); // bounce from bright, dusty ground
  float side = saturate(dot(normal, uSunV) * 0.6 + 0.55);
  float back = pow(saturate(dot(-vd, uSunV)), 2.0);
  outgoingLight += uRim * fr * side * (0.3 + 1.5 * back) * (0.3 + diffuseColor.rgb * 2.0);
  outgoingLight += vec3(1.0, 0.2, 0.05) * vFx.y * fr * fr * 1.1;
}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `bison-${depth ? 'd' : 'c'}-${coloured ? 1 : 0}`;
}

export interface DrawInfo { row: number; tint: ArrayLike<number>; dust: number; fury: number }

export class BisonRenderer {
  readonly rows: number;
  readonly data: Float32Array;
  readonly group = new THREE.Group();
  readonly uniforms: HerdUniforms;
  private tex: THREE.DataTexture;
  private meshes: THREE.InstancedMesh[] = [];
  private shadow: THREE.InstancedMesh;
  private counts: number[] = [];
  private shadowCount = 0;

  constructor(assets: Assets, rows: number, capacity = 900) {
    this.rows = rows;
    this.data = new Float32Array(TEXELS * rows * 4);
    this.tex = new THREE.DataTexture(this.data, TEXELS, rows, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
    this.uniforms = {
      uBones: { value: this.tex }, uDust: { value: new THREE.Color(0xb48a5c) }, uRim: { value: new THREE.Color(1.6, 1.05, 0.6) }, uSunV: { value: new THREE.Vector3(0, 1, 0) },
    };
    const { color, normal, orm } = assets.bison;
    const textured = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: orm, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    const coloured = new THREE.MeshLambertMaterial();
    patch(textured, this.uniforms, false, false);
    patch(coloured, this.uniforms, false, true);
    const caps = [40, 90, 260, capacity];
    assets.lods.forEach((src, i) => {
      const m = this.build(src, i === 0 ? textured : coloured, caps[i]);
      m.receiveShadow = i < 3;
      this.meshes.push(m);
    });
    // One coarse caster for everybody; it only exists inside the shadow pass.
    const ghost = new THREE.MeshBasicMaterial();
    this.shadow = this.build(assets.lods[2], ghost, 220);
    this.shadow.castShadow = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    patch(depth, this.uniforms, true, true);
    this.shadow.customDepthMaterial = depth;
    this.shadow.onBeforeShadow = () => { this.shadow.count = this.shadowCount; };
    this.shadow.onBeforeRender = () => { this.shadow.count = 0; };
  }

  private build(src: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a as THREE.BufferAttribute);
    g.setIndex(src.index);
    const dyn = (n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('aRow', dyn(1)); g.setAttribute('aTint', dyn(4)); g.setAttribute('aFx', dyn(2));
    const m = new THREE.InstancedMesh(g, mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    this.group.add(m);
    return m;
  }

  offset(row: number) { return row * TEXELS * 4; }
  begin() { this.counts = this.meshes.map(() => 0); this.shadowCount = 0; }

  private put(m: THREE.InstancedMesh, i: number, mat: ArrayLike<number>, d: DrawInfo) {
    m.instanceMatrix.array.set(mat, i * 16);
    const { aRow, aTint, aFx } = m.geometry.attributes;
    (aRow.array as Float32Array)[i] = d.row;
    (aTint.array as Float32Array).set(d.tint, i * 4);
    (aFx.array as Float32Array)[i * 2] = d.dust; (aFx.array as Float32Array)[i * 2 + 1] = d.fury;
  }
  add(lod: number, mat: ArrayLike<number>, d: DrawInfo, shadow: boolean) {
    while (lod < 3 && this.counts[lod] >= this.meshes[lod].instanceMatrix.count) lod++;
    if (this.counts[lod] < this.meshes[lod].instanceMatrix.count) this.put(this.meshes[lod], this.counts[lod]++, mat, d);
    if (shadow && this.shadowCount < this.shadow.instanceMatrix.count) this.put(this.shadow, this.shadowCount++, mat, d);
  }
  end() {
    const flush = (m: THREE.InstancedMesh, n: number) => {
      if (!n) return;
      const { aRow, aTint, aFx } = m.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
      for (const [a, k] of [[m.instanceMatrix, 16], [aRow, 1], [aTint, 4], [aFx, 2]] as [THREE.InstancedBufferAttribute, number][]) {
        a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true;
      }
    };
    this.meshes.forEach((m, i) => { m.count = this.counts[i]; flush(m, m.count); });
    flush(this.shadow, this.shadowCount);
    this.tex.needsUpdate = true;
  }
  /** triangles submitted this frame, for the stats overlay */
  get visible() { return this.counts.reduce((a, b) => a + b, 0); }
}
