/** Particles, rigid debris, the GPU disturbance map, craters, burrow mounds and sonar rings. */
import * as T from "three";
import { PINGS, U } from "./gfx";
import { clamp, damp, smooth, TAU } from "./core";
import { HALF, MAX_DEFORM, WATER, World } from "./world";

const NP = 3600,
  ND = 460,
  NS = 640,
  CRATERS = 12;
const rnd = () => Math.random();
const sym = () => Math.random() * 2 - 1;

export type RGB = readonly [number, number, number];

export class Fx {
  group = new T.Group();
  private geo = new T.InstancedBufferGeometry();
  private aPos: T.InstancedBufferAttribute;
  private aVel: T.InstancedBufferAttribute;
  private aA: T.InstancedBufferAttribute;
  private aCol: T.InstancedBufferAttribute;
  private aB: T.InstancedBufferAttribute;
  private head = 0;
  private dirtyFrom = 0;
  private dirtyCount = 0;
  private time = 0;

  private debris: T.InstancedMesh;
  private dp = new Float32Array(ND * 3);
  private dv = new Float32Array(ND * 3);
  private dq = Array.from({ length: ND }, () => new T.Quaternion());
  private dw = new Float32Array(ND * 3);
  private ds = new Float32Array(ND * 3);
  private dl = new Float32Array(ND);
  private dh = 0;

  rt: T.WebGLRenderTarget;
  private stampScene = new T.Scene();
  private stampGeo = new T.InstancedBufferGeometry();
  private aStamp: T.InstancedBufferAttribute;
  private aStampC: T.InstancedBufferAttribute;
  private stamps = 0;
  private fadeScene = new T.Scene();
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private fadeClock = 0;
  private cleared = false;

  private craters = Array.from({ length: CRATERS }, () => ({ x: 0, z: 0, r: 0, a: 0, target: 0, age: 0, life: 0 }));
  private mounds = 0;
  private pings = Array.from({ length: PINGS }, () => ({ x: 0, z: 0, r: 0, max: 0, speed: 0, on: false }));
  shake = 0;
  quality = 1;

  constructor(private world: World) {
    const quad = new T.PlaneGeometry(2, 2);
    this.geo.index = quad.index;
    this.geo.setAttribute("position", quad.attributes.position);
    const mk = (n: number) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(NP * n), n);
      a.setUsage(T.DynamicDrawUsage);
      return a;
    };
    this.aPos = mk(3);
    this.aVel = mk(3);
    this.aA = mk(4);
    this.aCol = mk(4);
    this.aB = mk(2);
    (this.aA.array as Float32Array).fill(-100);
    this.geo.setAttribute("iPos", this.aPos);
    this.geo.setAttribute("iVel", this.aVel);
    this.geo.setAttribute("iA", this.aA);
    this.geo.setAttribute("iCol", this.aCol);
    this.geo.setAttribute("iB", this.aB);
    this.geo.instanceCount = NP;
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...U },
      vertexShader: `attribute vec3 iPos,iVel; attribute vec4 iA,iCol; attribute vec2 iB; uniform float uTime;
#include <fog_pars_vertex>
varying vec2 vQ; varying vec4 vC; varying float vT,vS; varying vec2 vL; uniform vec3 uSunDir;
void main(){ float age=uTime-iA.x,t=age/max(iA.y,.001); vQ=position.xy; vC=iCol; vT=t; vS=iA.x; vL=vec2(0.);
 if(t<0.||t>=1.){ gl_Position=vec4(3.,3.,3.,1.); 
#ifdef USE_FOG
 vFogV=vec3(0.);
#endif
 return; }
 float k=max(.01,iB.y); vec3 p=iPos+iVel*(1.-exp(-k*age))/k; p.y-=.5*iB.x*age*age;
 float size=mix(iA.z,iA.w,1.-pow(1.-t,2.4)); float a=fract(iA.x*17.31+iPos.x)*6.283+(fract(iA.x*7.7+iPos.z)-.5)*age*1.1; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec4 mvPosition=viewMatrix*vec4(p,1.); 
 if(iCol.a>1.5){ vec3 vv=(viewMatrix*vec4(iVel*exp(-k*age)-vec3(0.,iB.x*age,0.),0.)).xyz; vec2 dir=normalize(vv.xy+1e-4); mvPosition.xy+=dir*position.y*size*3.4+vec2(-dir.y,dir.x)*position.x*size*.42; }
 else mvPosition.xy+=R*position.xy*size;
 vL=transpose(R)*normalize((viewMatrix*vec4(uSunDir,0.)).xy+1e-4);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`,
      fragmentShader: `uniform sampler2D uDetail; varying vec2 vQ; varying vec4 vC; varying float vT,vS; varying vec2 vL;
#include <common>
#include <fog_pars_fragment>
void main(){ float r=length(vQ); if(r>1.) discard; vec4 n=texture2D(uDetail,vQ*.16+vec2(fract(vS*3.1),fract(vS*5.7)));
 float a; vec3 c=vC.rgb; float add=0.;
 if(vC.a>1.5){ a=(1.-r)*(1.-vT); add=1.; }
 else { float edge=r+(n.b-.5)*1.25; a=(1.-smoothstep(.22,.98,edge))*smoothstep(0.,.07,vT)*pow(1.-vT,1.25)*vC.a;
  float lit=.5+.42*dot(vQ,vL)+(n.b-.5)*.9; c*=mix(.62,1.22,clamp(lit,0.,1.)); }
 #ifdef USE_FOG
 vec4 air=airlight(); c=mix(c,air.rgb,air.a*(1.-add)); if(add>.5) a*=1.-air.a;
 #endif
 gl_FragColor=vec4(c*a,a*(1.-add)); }`,
    });
    const pts = new T.Mesh(this.geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.group.add(pts);

    const chunk = new T.IcosahedronGeometry(1, 1);
    const cp = chunk.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i),
        y = cp.getY(i),
        z = cp.getZ(i),
        // Cleaved faces plus rough corners, so broken stone never reads as a perfect solid.
        cut = Math.min(1, 0.62 / Math.max(0.01, Math.abs(x * 0.71 + y * 0.52 - z * 0.47)), 0.7 / Math.max(0.01, Math.abs(x * -0.36 + y * 0.8 + z * 0.48))),
        k = cut * (0.84 + 0.26 * Math.abs(Math.sin(x * 12.7 + y * 31.1 + z * 7.9)));
      cp.setXYZ(i, x * k, y * k * 0.78, z * k);
    }
    chunk.computeVertexNormals();
    const stone = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.92 });
    stone.onBeforeCompile = (s) => Object.assign(s.uniforms, U);
    this.debris = new T.InstancedMesh(chunk, stone, ND);
    this.debris.frustumCulled = false;
    this.debris.castShadow = true;
    this.debris.receiveShadow = true;
    const zero = new T.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < ND; i++) {
      this.debris.setMatrixAt(i, zero);
      this.debris.setColorAt(i, new T.Color(1, 1, 1));
    }
    this.group.add(this.debris);

    // Persistent ploughed-ground history. r = furrow, g = scorch, b = foam.
    this.rt = new T.WebGLRenderTarget(1536, 1536, { depthBuffer: false, generateMipmaps: false });
    this.rt.texture.minFilter = this.rt.texture.magFilter = T.LinearFilter;
    U.uDisturb.value = this.rt.texture;
    this.stampGeo.index = quad.index;
    this.stampGeo.setAttribute("position", quad.attributes.position);
    this.aStamp = new T.InstancedBufferAttribute(new Float32Array(NS * 4), 4);
    this.aStampC = new T.InstancedBufferAttribute(new Float32Array(NS), 1);
    this.aStamp.setUsage(T.DynamicDrawUsage);
    this.aStampC.setUsage(T.DynamicDrawUsage);
    this.stampGeo.setAttribute("iS", this.aStamp);
    this.stampGeo.setAttribute("iC", this.aStampC);
    const sm = new T.Mesh(
      this.stampGeo,
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        transparent: true,
        blending: T.CustomBlending,
        blendEquation: T.MaxEquation,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        vertexShader: `attribute vec4 iS; attribute float iC; varying vec2 q; varying vec3 m; varying float v;
void main(){ q=position.xy; v=iS.w; m=vec3(iC<.5?1.:0., iC>.5&&iC<1.5?1.:0., iC>1.5?1.:0.); gl_Position=vec4((iS.xy+position.xy*iS.z)/${HALF.toFixed(1)},0.,1.); }`,
        fragmentShader: `varying vec2 q; varying vec3 m; varying float v; void main(){ float d=dot(q,q); if(d>1.) discard; gl_FragColor=vec4(m*v*(1.-d),0.); }`,
      }),
    );
    sm.frustumCulled = false;
    this.stampScene.add(sm);
    const fm = new T.Mesh(
      quad,
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        transparent: true,
        blending: T.CustomBlending,
        blendEquation: T.ReverseSubtractEquation,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        vertexShader: `void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `void main(){ gl_FragColor=vec4(1.,.6,9.,0.)/255.; }`,
      }),
    );
    fm.frustumCulled = false;
    this.fadeScene.add(fm);
  }

  // ------------------------------------------------------------- particles
  /** alpha > 1.5 marks an additive streak (spark). */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, c: RGB, alpha: number, gravity = 0, drag = 1.6) {
    if (this.quality < 1 && rnd() > this.quality) return;
    const i = this.head;
    this.aPos.setXYZ(i, x, y, z);
    this.aVel.setXYZ(i, vx, vy, vz);
    this.aA.setXYZW(i, this.time + rnd() * 0.004, life, s0, s1);
    this.aCol.setXYZW(i, c[0], c[1], c[2], alpha);
    this.aB.setXY(i, gravity, drag);
    if (!this.dirtyCount) this.dirtyFrom = i;
    this.dirtyCount++;
    this.head = (i + 1) % NP;
  }
  dust(x: number, y: number, z: number, n: number, spread: number, power: number, c: RGB, size = 5, alpha = 0.55) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        q = spread * Math.sqrt(rnd()),
        p = power * (0.35 + rnd() * 0.8);
      const k = 0.86 + rnd() * 0.24;
      this.puff(x + Math.cos(a) * q, y + rnd() * 1.4, z + Math.sin(a) * q, Math.cos(a) * p, p * (0.35 + rnd() * 0.75), Math.sin(a) * p, 1.3 + rnd() * 1.9, size * 0.28, size * (0.8 + rnd() * 0.7), [c[0] * k, c[1] * k, c[2] * k], alpha, 0.6, 1.9);
    }
  }
  grains(x: number, y: number, z: number, n: number, spread: number, power: number, c: RGB) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        p = power * (0.4 + rnd() * 0.9),
        k = 0.7 + rnd() * 0.4;
      this.puff(x + Math.cos(a) * spread, y, z + Math.sin(a) * spread, Math.cos(a) * p * 0.45, p, Math.sin(a) * p * 0.45, 0.8 + rnd() * 1.1, 0.5, 0.22, [c[0] * k, c[1] * k, c[2] * k], 0.95, 21, 0.25);
    }
  }
  splash(x: number, z: number, n: number, spread: number, power: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        p = power * (0.4 + rnd() * 0.9);
      this.puff(x + Math.cos(a) * spread, WATER + 0.2, z + Math.sin(a) * spread, Math.cos(a) * p * 0.4, p, Math.sin(a) * p * 0.4, 0.8 + rnd() * 0.9, 0.5, 2.6, [0.86, 0.91, 0.92], 0.5, 15, 0.5);
    }
  }
  sparks(x: number, y: number, z: number, n: number, power: number, c: RGB = [1, 0.66, 0.28]) {
    for (let i = 0; i < n; i++) this.puff(x, y, z, sym() * power, rnd() * power * 0.9, sym() * power, 0.25 + rnd() * 0.45, 0.16, 0.08, c, 2, 16, 0.8);
  }
  explosion(x: number, y: number, z: number, c: RGB) {
    for (let i = 0; i < 16; i++) this.puff(x + sym() * 1.6, y + rnd() * 1.6, z + sym() * 1.6, sym() * 9, 3 + rnd() * 9, sym() * 9, 0.35 + rnd() * 0.4, 1.4, 4.6, [1, 0.5 + rnd() * 0.22, 0.16], 0.92, -3, 3);
    for (let i = 0; i < 18; i++) {
      const k = 0.1 + rnd() * 0.1;
      this.puff(x + sym() * 2, y + 1 + rnd() * 2, z + sym() * 2, sym() * 6, 5 + rnd() * 8, sym() * 6, 1.8 + rnd() * 2.2, 2, 8.5, [k, k * 0.94, k * 0.88], 0.7, -1.2, 1.5);
    }
    this.sparks(x, y, z, 22, 30);
    this.dust(x, y - 0.5, z, 8, 2.5, 13, c, 7, 0.4);
    this.chunks(x, y, z, 9, 1.4, 15, [0.09, 0.09, 0.1], 0.35);
    this.stamp(x, z, 5, 0.9, 1);
  }

  // ------------------------------------------------------------- rigid debris
  chunks(x: number, y: number, z: number, n: number, spread: number, power: number, c: RGB, size: number, up = 0.8) {
    const col = new T.Color();
    for (let i = 0; i < n; i++) {
      const k = this.dh,
        a = rnd() * TAU,
        p = power * (0.3 + rnd() * 0.8),
        s = size * (0.35 + rnd() ** 2 * 1.25);
      this.dh = (k + 1) % ND;
      this.dp.set([x + Math.cos(a) * spread * rnd(), y + rnd() * spread * 0.5, z + Math.sin(a) * spread * rnd()], k * 3);
      this.dv.set([Math.cos(a) * p * 0.7, p * up * (0.5 + rnd() * 0.7), Math.sin(a) * p * 0.7], k * 3);
      this.dw.set([sym() * 7, sym() * 7, sym() * 7], k * 3);
      this.ds.set([s * (0.7 + rnd() * 0.6), s * (0.6 + rnd() * 0.5), s * (0.7 + rnd() * 0.6)], k * 3);
      this.dl[k] = 5 + rnd() * 6;
      const t = 0.75 + rnd() * 0.5;
      this.debris.setColorAt(k, col.setRGB(c[0] * t, c[1] * t, c[2] * t));
    }
    if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------- terrain marks
  stamp(x: number, z: number, r: number, v: number, channel: 0 | 1 | 2 = 0) {
    if (this.stamps >= NS) return;
    this.aStamp.setXYZW(this.stamps, x, z, r, v);
    this.aStampC.setX(this.stamps, channel);
    this.stamps++;
  }
  crater(x: number, z: number, r: number, depth: number, life = 15) {
    let best = this.craters[0];
    for (const c of this.craters) {
      if (c.target !== 0 && Math.hypot(c.x - x, c.z - z) < r * 0.8) {
        c.target = Math.min(c.target, -depth);
        c.r = Math.max(c.r, r);
        c.age = Math.min(c.age, 1);
        return;
      }
      if (c.target === 0 ? best.target !== 0 : best.target !== 0 && c.life - c.age < best.life - best.age) best = c;
    }
    Object.assign(best, { x, z, r, a: 0, target: -depth, age: 0, life });
  }
  /** Burrowing bodies re-submit their ridge every frame. */
  mound(x: number, z: number, r: number, h: number) {
    const i = CRATERS + this.mounds;
    if (i >= MAX_DEFORM || h < 0.05) return;
    this.world.deform.set([x, z, r, h], i * 4);
    this.mounds++;
  }
  beginFrame() {
    this.mounds = 0;
  }

  ping(x: number, z: number, max: number, speed: number, c: RGB) {
    const p = this.pings.find((q) => !q.on) ?? this.pings.reduce((a, b) => (a.r / a.max > b.r / b.max ? a : b));
    Object.assign(p, { x, z, r: 2, max, speed, on: true });
    U.uPingC.value[this.pings.indexOf(p)].setRGB(c[0], c[1], c[2]);
  }

  update(dt: number, time: number) {
    this.time = time;
    const D = this.world.deform;
    for (let i = CRATERS + this.mounds; i < MAX_DEFORM; i++) D[i * 4 + 3] = 0;
    this.craters.forEach((c, i) => {
      if (c.target === 0) {
        D[i * 4 + 3] = 0;
        return;
      }
      c.age += dt;
      const fill = 1 - smooth(c.life * 0.45, c.life, c.age);
      c.a = damp(c.a, c.target * fill, 9, dt);
      if (c.age > c.life) c.target = c.a = 0;
      D.set([c.x, c.z, c.r, c.a], i * 4);
    });
    U.uDeform.value.set(D);
    this.pings.forEach((p, i) => {
      if (p.on) {
        p.r += p.speed * dt;
        if (p.r > p.max) p.on = false;
      }
      U.uPings.value[i].set(p.x, p.z, p.r, p.on ? 1 - smooth(0.35, 1, p.r / p.max) : 0);
    });
    this.shake = Math.max(0, this.shake - dt * (0.6 + this.shake * 1.6));

    const m = new T.Matrix4(),
      pos = new T.Vector3(),
      sc = new T.Vector3(),
      q = new T.Quaternion();
    for (let i = 0; i < ND; i++) {
      if (this.dl[i] <= 0) continue;
      this.dl[i] -= dt;
      const a = i * 3,
        s = this.ds[a + 1];
      this.dv[a + 1] -= 25 * dt;
      for (let k = 0; k < 3; k++) this.dp[a + k] += this.dv[a + k] * dt;
      const g = this.world.ground(this.dp[a], this.dp[a + 2]) + s * 0.42;
      if (this.dp[a + 1] < g) {
        this.dp[a + 1] = g;
        const hit = -this.dv[a + 1];
        if (hit > 7 && s > 0.8) this.dust(this.dp[a], g, this.dp[a + 2], 1, s, 3, this.biomeDust(this.dp[a], this.dp[a + 2]), 3 + s * 1.4, 0.4);
        this.dv[a + 1] = hit > 3 ? hit * 0.28 : 0;
        const f = Math.exp(-6 * dt);
        this.dv[a] *= f;
        this.dv[a + 2] *= f;
        for (let k = 0; k < 3; k++) this.dw[a + k] *= Math.exp(-7 * dt);
      }
      const w = this.dw;
      q.set(w[a] * dt * 0.5, w[a + 1] * dt * 0.5, w[a + 2] * dt * 0.5, 1).normalize();
      this.dq[i].premultiply(q).normalize();
      const k = clamp(this.dl[i], 0, 1);
      m.compose(pos.fromArray(this.dp, a), this.dq[i], sc.fromArray(this.ds, a).multiplyScalar(k));
      this.debris.setMatrixAt(i, m);
    }
    this.debris.instanceMatrix.needsUpdate = true;
  }
  biomeDust(x: number, z: number): RGB {
    return DUST[this.world.dominantBiome(x, z)];
  }

  /** Flush GPU-side work. Called once per frame before the main render. */
  flush(renderer: T.WebGLRenderer, dt: number) {
    if (this.dirtyCount) {
      const n = Math.min(this.dirtyCount, NP);
      for (const a of [this.aPos, this.aVel, this.aA, this.aCol, this.aB]) {
        a.clearUpdateRanges();
        const tail = Math.min(n, NP - this.dirtyFrom);
        a.addUpdateRange(this.dirtyFrom * a.itemSize, tail * a.itemSize);
        if (n > tail) a.addUpdateRange(0, (n - tail) * a.itemSize);
        a.needsUpdate = true;
      }
      this.dirtyCount = 0;
    }
    const auto = renderer.autoClear;
    renderer.setRenderTarget(this.rt);
    renderer.autoClear = false;
    if (!this.cleared) {
      renderer.setClearColor(0, 0);
      renderer.clear();
      this.cleared = true;
    }
    this.fadeClock += dt;
    if (this.fadeClock > 0.16) {
      this.fadeClock = 0;
      renderer.render(this.fadeScene, this.cam);
    }
    if (this.stamps) {
      this.stampGeo.instanceCount = this.stamps;
      this.aStamp.needsUpdate = this.aStampC.needsUpdate = true;
      renderer.render(this.stampScene, this.cam);
      this.stamps = 0;
    }
    renderer.setRenderTarget(null);
    renderer.autoClear = auto;
  }
  dispose() {
    this.rt.dispose();
    this.geo.dispose();
    this.stampGeo.dispose();
    this.debris.dispose();
  }
}

export const DUST: RGB[] = [
  [0.78, 0.56, 0.38],
  [0.55, 0.52, 0.48],
  [0.8, 0.86, 0.87],
  [0.8, 0.85, 0.9],
  [0.27, 0.24, 0.23],
];
export const STONE: RGB[] = [
  [0.4, 0.19, 0.1],
  [0.27, 0.25, 0.23],
  [0.2, 0.2, 0.16],
  [0.55, 0.68, 0.78],
  [0.07, 0.06, 0.06],
];
