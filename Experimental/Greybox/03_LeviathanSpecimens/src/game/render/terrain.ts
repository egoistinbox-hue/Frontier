import * as THREE from "three";
import { clamp, lerp, Noise, Rng, smooth } from "../core/util";
import { CELL, GRID, HALF } from "../world/data";
import type { Level } from "../world/level";
import { GROUND } from "./ground.glsl";
import { CUTAWAY, G, MAX_PULSE, patch, patchDepth } from "./shared";

const CH = 48,
  NC = 10;

/** Tileable Voronoi: R = distance to nearest edge, G = cell id. Drives fracture patterns. */
function voronoi(N = 256, K = 9) {
  const r = new Rng("voronoi");
  const px: number[] = [],
    py: number[] = [],
    id: number[] = [];
  for (let i = 0; i < K * K; i++) {
    px.push((i % K) + r.range(0.08, 0.92));
    py.push(((i / K) | 0) + r.range(0.08, 0.92));
    id.push(r.next());
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * K,
        v = (y / N) * K,
        ci = Math.floor(u),
        cj = Math.floor(v);
      let b1 = 99,
        b2 = 99,
        ax = 0,
        ay = 0,
        k1 = 0;
      const near: [number, number, number][] = [];
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const a = (ci + i + K) % K,
            b = (cj + j + K) % K,
            k = b * K + a;
          const qx = px[k] - a + ci + i,
            qy = py[k] - b + cj + j,
            q = Math.hypot(qx - u, qy - v);
          near.push([qx, qy, q]);
          if (q < b1) {
            b2 = b1;
            b1 = q;
            ax = qx;
            ay = qy;
            k1 = k;
          } else if (q < b2) b2 = q;
        }
      let e = 9;
      for (const [qx, qy] of near) {
        const nx = qx - ax,
          ny = qy - ay,
          l = Math.hypot(nx, ny);
        if (l < 1e-4) continue;
        e = Math.min(e, (((ax + qx) / 2 - u) * nx + ((ay + qy) / 2 - v) * ny) / l);
      }
      const o = (y * N + x) * 4;
      d[o] = clamp(e * 2 * 255, 0, 255);
      d[o + 1] = id[k1] * 255;
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function gridGeo(n: number) {
  const p: number[] = [],
    ix: number[] = [];
  const at = (i: number, j: number, s: number) => {
    p.push(i / n, s, j / n);
    return p.length / 3 - 1;
  };
  const id: number[][] = [];
  for (let j = 0; j <= n; j++) {
    id.push([]);
    for (let i = 0; i <= n; i++) id[j].push(at(i, j, 0));
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = id[j][i],
        b = id[j][i + 1],
        c = id[j + 1][i + 1],
        d = id[j + 1][i];
      if ((i + j) & 1) ix.push(a, d, b, b, d, c);
      else ix.push(a, d, c, a, c, b);
    }
  // skirts hide the seams between detail levels
  const skirt = (list: [number, number][], flip: boolean) => {
    for (let k = 0; k < list.length - 1; k++) {
      const [i0, j0] = list[k],
        [i1, j1] = list[k + 1];
      const a = id[j0][i0],
        b = id[j1][i1],
        c = at(i1, j1, 1),
        d = at(i0, j0, 1);
      if (flip) ix.push(a, b, c, a, c, d);
      else ix.push(a, c, b, a, d, c);
    }
  };
  const r = Array.from({ length: n + 1 }, (_, i) => i);
  skirt(r.map((i) => [i, 0]), true);
  skirt(r.map((i) => [i, n]), false);
  skirt(r.map((j) => [0, j]), false);
  skirt(r.map((j) => [n, j]), true);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(0), 3));
  g.setIndex(ix);
  return g;
}

/** 100 instanced chunks at three densities, displaced on the GPU from the live heightfield. */
export class TerrainView {
  readonly group = new THREE.Group();
  readonly uniforms = {
    uTint: { value: null as THREE.Texture | null },
    uVor: { value: null as THREE.Texture | null },
    uFacet: { value: 0.5 },
    uRipple: { value: 0 },
    uCrackGlow: { value: new THREE.Color(0, 0, 0) },
    uChurn: { value: new THREE.Color(0.2, 0.15, 0.1) },
    uWater: { value: -999 },
    uRoadX: { value: Array.from({ length: 10 }, () => new THREE.Vector2(9999, 1)) },
    uRoadZ: { value: Array.from({ length: 10 }, () => new THREE.Vector2(9999, 1)) },
    uCity: { value: 0 },
    uBelief: { value: null as THREE.Texture | null },
    uBeliefOn: { value: 0 },
  };
  private lods: { mesh: THREE.Mesh; at: THREE.InstancedBufferAttribute; geo: THREE.InstancedBufferGeometry }[] = [];
  private level: Level | null = null;
  private tex: THREE.DataTexture | null = null;
  private seen = -1;
  private burnt = -1;
  private burnT = 0;
  private lo = new Float32Array(NC * NC);
  private hi = new Float32Array(NC * NC);
  private far: THREE.Mesh | null = null;
  private farMat: THREE.MeshStandardMaterial;
  private frustum = new THREE.Frustum();
  private m = new THREE.Matrix4();
  private box = new THREE.Box3();
  lodScale = 1;

  constructor() {
    this.uniforms.uVor.value = voronoi();
    const vp = `attribute vec3 iChunk; uniform sampler2D uDeform; ${GROUND}`;
    const pos = `{ vec2 wp = iChunk.xy + position.xz * iChunk.z; vec4 df = texture2D(uDeform, (wp + 240.) / 480.);
      transformed = vec3(wp.x, groundY(wp) + df.a * 2.5 - df.r * 1.9 - position.y * 5., wp.y); }`;
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), {
      key: "terrain",
      uniforms: this.uniforms,
      vertexPars: vp,
      normal: `{ vec2 wp = iChunk.xy + position.xz * iChunk.z; float e = 2.;
        objectNormal = normalize(vec3(groundY(wp - vec2(e, 0.)) - groundY(wp + vec2(e, 0.)), 2. * e, groundY(wp - vec2(0., e)) - groundY(wp + vec2(0., e)))); }`,
      position: pos,
      fragPars: `uniform sampler2D uTint, uVor, uDeform, uBelief; uniform float uFacet, uRipple, uWater, uCity, uBeliefOn, uTime; uniform vec3 uCrackGlow, uChurn;
        uniform vec2 uRoadX[10], uRoadZ[10]; uniform vec4 uPulse[${MAX_PULSE}];
        vec4 tDef; float tCrack, tGloss, tWet, tDist; vec3 tBump; ${CUTAWAY}`,
      color: `
        cutaway(vWP);
        vec2 tuv = (vWP.xz + 240.) / 480.; tDist = distance(vWP, cameraPosition);
        vec4 ti = texture2D(uTint, tuv); vec3 base = ti.rgb; tGloss = ti.a; tDef = texture2D(uDeform, tuv); tBump = vec3(0.);
        float n1 = vnoise(vWP.xz * .8), n2 = vnoise(vWP.xz * 5.3 + 9.), n3 = vnoise(vWP.xz * 23.);
        float close = smoothstep(70., 12., tDist);
        base *= .84 + .2 * n1 + .12 * n2 + .1 * (n3 - .5) * close;
        if (uRipple > 0.) {
          float ph = dot(vWP.xz, vec2(.62, .78)) * 5.2 + 5. * vnoise(vWP.xz * .22) + 1.4 * n1;
          float rp = sin(ph); float am = uRipple * smoothstep(95., 15., tDist) * (1. - tDef.r) * smoothstep(.2, .55, n1 + .25);
          base *= 1. + .05 * rp * am; tBump.xz += vec2(.62, .78) * cos(ph) * .17 * am;
        }
        if (uCity > .5 && max(abs(vWP.x), abs(vWP.z)) < 206.) {
          float dx = 99., dz = 99.; vec2 cx = vec2(0.), cz = vec2(0.);
          for (int i = 0; i < 10; i++) { float a = abs(vWP.x - uRoadX[i].x) - uRoadX[i].y; if (a < dx) { dx = a; cx = uRoadX[i]; } float b = abs(vWP.z - uRoadZ[i].x) - uRoadZ[i].y; if (b < dz) { dz = b; cz = uRoadZ[i]; } }
          float d = min(dx, dz), aa = fwidth(vWP.x + vWP.z) + .02;
          vec3 asp = vec3(.062, .066, .072) * (.75 + .4 * n2 + .3 * n1), side = vec3(.27, .265, .25) * (.85 + .2 * n1);
          vec2 jt = abs(fract(vWP.xz / 2.4) - .5); side *= 1. - .3 * step(.47, max(jt.x, jt.y)) * close;
          base = mix(base, side, 1. - smoothstep(2.6, 2.6 + aa, d)); base = mix(base, asp, 1. - smoothstep(0., aa, d));
          float ln = 0.;
          if (dx < 0. && dz > 0.) { ln = max(step(abs(vWP.x - cx.x), .13) * step(fract(vWP.z / 7.), .5), step(abs(dx + .55), .08)); if (dz > .9 && dz < 3.6) ln = step(fract(vWP.x / 1.3), .5) * step(dx, -.6); }
          else if (dz < 0. && dx > 0.) { ln = max(step(abs(vWP.z - cz.x), .13) * step(fract(vWP.x / 7.), .5), step(abs(dz + .55), .08)); if (dx > .9 && dx < 3.6) ln = step(fract(vWP.z / 1.3), .5) * step(dz, -.6); }
          base = mix(base, vec3(.5, .47, .38), ln * (.35 + .5 * n2) * smoothstep(140., 60., tDist)); tGloss = mix(tGloss, .3, step(d, 0.));
        }
        // fractures: Voronoi seams widen with the damage mask, a finer set joins in as it grows
        tCrack = 0.; float cm = tDef.g;
        if (cm > .02) {
          vec2 wob = vec2(n2, n1) * .035;
          vec4 v1 = texture2D(uVor, vWP.xz * .034 + wob), v2 = texture2D(uVor, vWP.xz * .1 + wob + .37);
          float w = cm * .2;
          tCrack = max(smoothstep(w + .03, w * .3, v1.r) * smoothstep(.03, .18, cm), smoothstep(w * .8 + .03, w * .2, v2.r) * smoothstep(.32, .75, cm));
          base *= 1. + (v1.g - .5) * .42 * cm + (v2.g - .5) * .25 * smoothstep(.3, .8, cm);
          tBump += vec3(v1.g - .5, 0., v2.g - .5) * .55 * cm;
          base = mix(base, base * .07, tCrack);
        }
        float churn = smoothstep(.08, .7, tDef.b + (n2 - .5) * .35);
        base = mix(base, uChurn * (.7 + .6 * n2), churn * .72);
        base *= 1. - .45 * smoothstep(.15, .9, tDef.r) + .22 * smoothstep(.1, .6, tDef.a);
        tWet = smoothstep(.75, -.1, vWP.y - uWater) * step(-900., uWater);
        base *= 1. - .45 * tWet;
        diffuseColor.rgb = base;`,
      rough: `roughnessFactor = mix(roughnessFactor, .14, smoothstep(.45, 1., tGloss)); roughnessFactor = mix(roughnessFactor, .55, smoothstep(.15, .4, tGloss) * (1. - smoothstep(.45, 1., tGloss)) * .8);
        roughnessFactor = mix(roughnessFactor, .3, tWet * .7); roughnessFactor = mix(roughnessFactor, .98, clamp(tDef.b + tCrack, 0., 1.));`,
      emissive: `{
        vec3 fN = normalize(cross(dFdx(vWP), dFdy(vWP))); fN *= sign(fN.y + 1e-4);
        vec3 wN = (vec4(normal, 0.) * viewMatrix).xyz; wN = normalize(mix(wN, fN, uFacet * smoothstep(260., 60., tDist)));
        vec2 e = vec2(1.6 / 1024., 0.); vec4 k = vec4(-1.9, 0., 0., 2.5);
        float gx = dot(texture2D(uDeform, tuv - e.xy) - texture2D(uDeform, tuv + e.xy), k), gz = dot(texture2D(uDeform, tuv - e.yx) - texture2D(uDeform, tuv + e.yx), k);
        wN = normalize(wN + vec3(gx, 0., gz) * .62 + tBump + vec3(n2 - .5, 0., n1 - .5) * .1 * close);
        normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);
        totalEmissiveRadiance += uCrackGlow * tCrack * tDef.g * (1.6 + .5 * sin(uTime * 3. + vWP.x));
        for (int i = 0; i < ${MAX_PULSE}; i++) { vec4 p = uPulse[i]; if (p.w == 0.) continue; float d = distance(vWP.xz, p.xy), q = p.z - d;
          float ring = smoothstep(1.7, 0., abs(q)) * 1.5 + step(0., q) * exp(-q * .14) * .32 * (.6 + .4 * step(.5, fract(d * .5)));
          totalEmissiveRadiance += (p.w > 0. ? vec3(.06, .62, .8) : vec3(1., .16, .05)) * ring * abs(p.w); }
        if (uBeliefOn > .5) { float b = texture2D(uBelief, tuv).r; vec2 gd = abs(fract(vWP.xz / 12.) - .5);
          totalEmissiveRadiance += vec3(1., .22, .05) * smoothstep(.02, .7, b) * (.35 + .5 * step(.485, max(gd.x, gd.y))); }
      }`,
      ao: `reflectedLight.indirectDiffuse *= 1. - .85 * tCrack - .3 * smoothstep(.2, 1., tDef.r);`,
    });
    const depth = patchDepth({ key: "terrain", vertexPars: vp, position: pos });
    for (const n of [48, 24, 10]) {
      const geo = gridGeo(n),
        at = new THREE.InstancedBufferAttribute(new Float32Array(NC * NC * 3), 3);
      geo.setAttribute("iChunk", at.setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.receiveShadow = mesh.castShadow = true;
      mesh.customDepthMaterial = depth;
      this.group.add(mesh);
      this.lods.push({ mesh, at, geo });
    }
    this.farMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), { key: "far" });
  }

  load(L: Level) {
    this.level = L;
    this.tex?.dispose();
    this.tex = new THREE.DataTexture(L.h, GRID, GRID, THREE.RedFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    G.uHeight.value = this.tex;
    this.seen = L.heightVersion;
    this.burnt = L.tintVersion;
    const u = this.uniforms;
    u.uTint.value?.dispose();
    const t = new THREE.DataTexture(L.tint, GRID, GRID, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    u.uTint.value = t;
    const b = L.spec.biome;
    u.uFacet.value = { dunes: 0.12, desert: 0.5, canyon: 0.85, city: 0, forest: 0.55, swamp: 0.3, tundra: 0.35, volcanic: 0.9, isles: 0.5 }[b];
    u.uRipple.value = { dunes: 1, desert: 0.5, canyon: 0.35, city: 0, forest: 0, swamp: 0, tundra: 0.45, volcanic: 0, isles: 0.4 }[b];
    u.uCrackGlow.value.set(b === "volcanic" ? 0xff5a18 : 0).multiplyScalar(b === "volcanic" ? 5 : 0);
    u.uChurn.value.set(L.biome.debris).multiplyScalar(0.55);
    u.uWater.value = L.lava ? -999 : L.water;
    u.uCity.value = L.roads ? 1 : 0;
    for (let i = 0; i < 10; i++) {
      u.uRoadX.value[i].set(L.roads?.x[i] ?? 9999, L.roads?.wx[i] ?? 1);
      u.uRoadZ.value[i].set(L.roads?.z[i] ?? 9999, L.roads?.wz[i] ?? 1);
    }
    for (let c = 0; c < NC * NC; c++) this.bounds(c);
    this.horizon(L);
  }
  private bounds(c: number) {
    const L = this.level!,
      k = CH / CELL,
      i0 = (c % NC) * k,
      j0 = ((c / NC) | 0) * k;
    let lo = 1e9,
      hi = -1e9;
    for (let j = j0; j <= j0 + k; j += 2)
      for (let i = i0; i <= i0 + k; i += 2) {
        const h = L.h[j * GRID + i];
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
    this.lo[c] = lo - 6;
    this.hi[c] = hi + 4;
  }
  /** Distant silhouettes that continue the rim out to the fog. */
  private horizon(L: Level) {
    if (this.far) {
      this.far.geometry.dispose();
      this.group.remove(this.far);
    }
    const n = new Noise(new Rng(L.spec.key + "/far")),
      A = 112,
      B = 11,
      p: number[] = [],
      c: number[] = [],
      ix: number[] = [];
    const lo = new THREE.Color(L.biome.ground[1]),
      hi = new THREE.Color(L.biome.ground[3]),
      col = new THREE.Color();
    const sea = L.spec.biome === "isles",
      tall = { dunes: 26, desert: 60, canyon: 74, city: 46, forest: 58, swamp: 24, tundra: 84, volcanic: 88, isles: -10 }[L.spec.biome];
    for (let j = 0; j <= B; j++)
      for (let i = 0; i <= A; i++) {
        const a = (i / A) * Math.PI * 2,
          cs = Math.cos(a),
          sn = Math.sin(a),
          k = HALF / Math.max(Math.abs(cs), Math.abs(sn)),
          t = j / B,
          r = lerp(k, 1050, Math.pow(t, 1.7));
        const x = cs * r,
          z = sn * r;
        const e = L.heightAt(cs * (k - 0.5), sn * (k - 0.5));
        const f = sea ? lerp(e, -14, smooth(0, 0.16, t)) : lerp(e, 6 + tall * n.ridged(x * 0.0032, z * 0.0032, 3) * smooth(0.05, 0.6, t), smooth(0, 0.3, t));
        p.push(x, j === 0 ? e - 0.4 : f, z);
        col.copy(lo).lerp(hi, clamp(f / 50, 0, 1) * 0.8 + 0.1 * n.s(x * 0.02, z * 0.02));
        c.push(col.r, col.g, col.b);
      }
    for (let j = 0; j < B; j++)
      for (let i = 0; i < A; i++) {
        const a = j * (A + 1) + i;
        ix.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.farMat.side = THREE.DoubleSide;
    this.far = new THREE.Mesh(g, this.farMat);
    this.group.add(this.far);
  }

  update(cam: THREE.PerspectiveCamera) {
    const L = this.level;
    if (!L) return;
    // scorch marks reach the ground texture a few times a second
    if (L.tintVersion !== this.burnt && this.burnT-- <= 0) {
      this.burnt = L.tintVersion;
      this.burnT = 8;
      this.uniforms.uTint.value!.needsUpdate = true;
    }
    if (L.heightVersion !== this.seen) {
      this.seen = L.heightVersion;
      this.tex!.needsUpdate = true;
      const k = CH / CELL;
      for (let c = 0; c < NC * NC; c++) {
        const j = ((c / NC) | 0) * k;
        if (j <= L.dirty1 && j + k >= L.dirty0) this.bounds(c);
      }
      L.dirty0 = GRID;
      L.dirty1 = -1;
    }
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const n = [0, 0, 0],
      p = cam.position;
    for (let c = 0; c < NC * NC; c++) {
      const x = (c % NC) * CH - HALF,
        z = ((c / NC) | 0) * CH - HALF;
      this.box.min.set(x, this.lo[c], z);
      this.box.max.set(x + CH, this.hi[c], z + CH);
      if (!this.frustum.intersectsBox(this.box)) continue;
      const d = this.box.distanceToPoint(p);
      const l = d < 42 * this.lodScale ? 0 : d < 165 * this.lodScale ? 1 : 2;
      const a = this.lods[l].at.array as Float32Array,
        k = n[l]++ * 3;
      a[k] = x;
      a[k + 1] = z;
      a[k + 2] = CH;
    }
    this.lods.forEach((q, i) => {
      q.geo.instanceCount = n[i];
      q.mesh.visible = n[i] > 0;
      q.at.needsUpdate = true;
    });
  }
}

/** Water, or lava, as one plane that reads terrain depth for colour, shoreline and foam. */
export class LiquidView {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private u = { uShal: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uLava: { value: 0 } };
  constructor() {
    this.mat = patch(new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.07, metalness: 0, depthWrite: false }), {
      key: "liquid",
      uniforms: this.u,
      fragPars: `uniform vec3 uShal, uDeep; uniform float uLava, uTime; uniform sampler2D uDeform; ${GROUND} float lDepth, lFoam; vec3 lHot; ${CUTAWAY}`,
      color: `
        cutaway(vWP);
        lDepth = vWP.y - groundY(vWP.xz) + (abs(vWP.x) > 239. || abs(vWP.z) > 239. ? 12. : 0.); lHot = vec3(0.);
        vec4 df = abs(vWP.x) < 239. && abs(vWP.z) < 239. ? texture2D(uDeform, (vWP.xz + 240.) / 480.) : vec4(0.);
        if (uLava > .5) {
          vec2 p = vWP.xz * .16; vec2 w = vec2(vnoise(p + uTime * .05), vnoise(p + 7.3 - uTime * .04)); float n = vnoise(p * 2.1 + w * 2.6 + uTime * .06), m = vnoise(vWP.xz * 1.3 + w);
          float hot = smoothstep(.62, .3, n + .16 * m) + df.b * .9 + smoothstep(.7, .0, lDepth) * .5;
          diffuseColor.rgb = vec3(.035, .022, .02); lHot = mix(vec3(.9, .1, .01), vec3(1.6, .62, .1), clamp(hot - .35, 0., 1.)) * hot * 2.6; lFoam = 0.; diffuseColor.a = 1.;
        } else {
          float n = vnoise(vWP.xz * 1.7 + uTime * .4) * .6 + vnoise(vWP.xz * 4.1 - uTime * .6) * .4;
          lFoam = clamp(smoothstep(.55, .0, lDepth + n * .4) * .7 + smoothstep(.22, .75, df.b * (.55 + n)) , 0., 1.);
          vec3 c = mix(uShal, uDeep, smoothstep(.1, 5.5, lDepth)); diffuseColor.rgb = mix(c, vec3(.82, .87, .87), lFoam * .8); diffuseColor.a = clamp(smoothstep(-.02, .5, lDepth) * mix(.58, .95, smoothstep(.4, 3.5, lDepth)) + lFoam * .4, 0., 1.);
        }`,
      rough: `roughnessFactor = mix(uLava > .5 ? .9 : .06, .8, lFoam);`,
      emissive: `{ vec2 g = vec2(0.); vec2 p = vWP.xz; float t = uTime;
        vec2 d1 = vec2(.8,.6), d2 = vec2(-.5,.87), d3 = vec2(.2,-.98), d4 = vec2(-.95,-.3);
        g += d1 * cos(dot(d1,p)*.55 + t*1.1) * .05; g += d2 * cos(dot(d2,p)*1.1 - t*1.6) * .05; g += d3 * cos(dot(d3,p)*2.3 + t*2.2) * .035; g += d4 * cos(dot(d4,p)*4.7 + t*3.1) * .025;
        g += (vec2(vnoise(p*2.6 + t*.7), vnoise(p*2.6 + 31. - t*.6)) - .5) * .16;
        float f = smoothstep(260., 20., distance(vWP, cameraPosition));
        normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x * (.35 + .65 * f), 1., -g.y * (.35 + .65 * f))), 0.)).xyz); totalEmissiveRadiance += lHot; }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 2;
  }
  load(L: Level) {
    this.mesh.visible = L.water > -900;
    this.mesh.position.y = L.water;
    const s = L.spec.biome === "isles" ? 2300 : 478;
    this.mesh.scale.set(s, 1, s);
    this.u.uShal.value.set(L.biome.water[0]);
    this.u.uDeep.value.set(L.biome.water[1]);
    this.u.uLava.value = L.lava ? 1 : 0;
  }
}
