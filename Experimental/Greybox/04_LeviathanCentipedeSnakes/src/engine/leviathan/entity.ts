/** A living Leviathan: locomotion, posture, contact effects and GPU presentation. Decisions live in brain.ts. */
import * as T from "three";
import { clamp, damp, lerp, smooth, TAU, wrap } from "../core";
import { DUST, STONE } from "../fx";
import { patch } from "../gfx";
import type { Sim } from "../sim";
import { Collider, HALF, WATER } from "../world";
import type { Mind } from "./brain";
import { emitHorn, emitTube, Geo, hex3, mix3 } from "./geo";
import { assembleHead, eyeTexture, HeadPose } from "./heads";
import { Ability, buildBody, Species, SPECIES, SpeciesId } from "./species";
import { AIR, BURROW, CLIMB, GROUND, K, Spine, SpineAtlas, WATERY } from "./spine";

const G = 21;
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  v3 = new T.Vector3(),
  v4 = new T.Vector3(),
  m4 = new T.Matrix4(),
  q1 = new T.Quaternion();

// ------------------------------------------------------------------ shared assets
const SPINE_GLSL = `uniform highp sampler2D uSpine; uniform float uRow,uLen,uTilt,uFlare,uScale,uTime; attribute vec2 aSpine;
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void spine(inout vec3 P, inout vec3 N){
 float u=clamp(aSpine.x/uLen,0.,1.)*${(K - 1).toFixed(1)}; int i=int(min(floor(u),${(K - 2).toFixed(1)})); float f=u-float(i); int r=int(uRow+.5);
 vec4 a=texelFetch(uSpine,ivec2(i*2,r),0), b=texelFetch(uSpine,ivec2(i*2+2,r),0), qa=texelFetch(uSpine,ivec2(i*2+1,r),0), qb=texelFetch(uSpine,ivec2(i*2+3,r),0);
 vec4 q=normalize(mix(qa,qb,f)); vec3 c=mix(a.xyz,b.xyz,f); float w=mix(a.w,b.w,f)*uScale;
 vec3 L=vec3(P.xy*w,(P.z+aSpine.x)*uScale); vec2 o=normalize(P.xy+1e-5);
 if(aSpine.y>0.){
  // Rows close up on the inside of a bend. Steepen the hinge so plate clearance stays constant.
  vec3 kv=(qrot(qa,vec3(0.,0.,1.))-qrot(qb,vec3(0.,0.,1.)))/(uLen*uScale/${(K - 1).toFixed(1)}); float e=clamp(dot(kv,qrot(q,vec3(o,0.)))*length(L.xy),-.5,.5);
  float ang=uTilt*(1./(1.-e)-1.)+uFlare; L.xy+=o*aSpine.y*uScale*ang; N.z+=ang*.8; N=normalize(N);
 } else if(aSpine.y<0.) L.x+=sin(uTime*4.6-aSpine.x*.7)*(-aSpine.y)*.24*uScale;
 P=c+qrot(q,L); N=qrot(q,N);
}`;
const HIDE_F = {
  fPars: `varying vec3 vFx,vRest,vWp; uniform sampler2D uDetail; uniform float uWet,uDustAmt,uReveal,uTime; uniform vec3 uDust,uGlowC;`,
  fColor: `float cav=mix(.72,texture2D(normalMap,vNormalMapUv).a,step(.01,vFx.z)); vec4 gr=texture2D(uDetail,vRest.xz*.16+vRest.y*.11), gr2=texture2D(uDetail,vRest.zy*.045+.3);
diffuseColor.rgb*=mix(.5,1.32,cav)*(.76+.48*gr.b)*(.84+.32*gr2.a);`,
  fRough: `roughnessFactor=mix(roughnessFactor*(1.2-.4*cav),.17,vFx.y); roughnessFactor*=.8+.4*gr.b; roughnessFactor=mix(roughnessFactor,.13,uWet*(.45+.5*gr.b)); roughnessFactor=clamp(roughnessFactor,.07,1.);`,
  fNormal: `{ vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz); float du=uDustAmt*smoothstep(.2,.95,nW.y+(gr.b-.5)*1.1)*(1.-vFx.y*.8); diffuseColor.rgb=mix(diffuseColor.rgb,uDust,du*.55); roughnessFactor=mix(roughnessFactor,.96,du*.7); }`,
  fEmissive: `{ float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5); totalEmissiveRadiance+=vColor.rgb*vFx.x*uGlowC*(1.1+.35*sin(uTime*1.7+vRest.z*.4)); totalEmissiveRadiance+=fr*uReveal*vec3(.2,.16,.07); }`,
};

const bodies = new Map<string, T.BufferGeometry>();
/** 0 distant, 1 chase range, 2 close-up. */
export function bodyGeometry(id: SpeciesId, level: number) {
  const key = id + level;
  let g = bodies.get(key);
  if (!g) {
    g = buildBody(id, level);
    bodies.set(key, g);
  }
  return g;
}
const eyes = new Map<SpeciesId, T.MeshStandardMaterial>();

let legGeo: T.BufferGeometry[] | null = null;
function legParts() {
  if (legGeo) return legGeo;
  const a = hex3(0xa9481a),
    b = hex3(0x4a1709),
    k = hex3(0x120706);
  const femur = new Geo();
  femur.set({ gloss: 0.6 });
  emitTube(femur, [[0, 0, -0.02], [0, 0.05, 0.3], [0, 0.03, 0.72], [0, 0, 1.02]], [0.2, 0.27, 0.22, 0.17], 11, (t) => mix3(a, b, smooth(0.5, 1, t)), 6, 0.8);
  for (let i = 0; i < 3; i++) emitHorn(femur, [0, 0.18, 0.35 + i * 0.22], [0, 1, 0.5], 0.2, 0.045, [0, 0, 1], 0.3, 3, 5, b, k);
  const tibia = new Geo();
  tibia.set({ gloss: 0.6 });
  emitTube(tibia, [[0, 0, -0.03], [0, 0.03, 0.25], [0, 0.01, 0.7], [0, 0, 1.02]], [0.18, 0.19, 0.13, 0.095], 10, (t) => mix3(b, a, 0.5 * (1 - t)), 6, 0.85);
  for (let i = 0; i < 4; i++) emitHorn(tibia, [0, -0.1, 0.3 + i * 0.18], [0, -1, 0.7], 0.2, 0.035, [0, 0, 1], 0.3, 3, 5, b, k);
  const claw = new Geo();
  claw.set({ gloss: 0.7 });
  emitTube(claw, [[0, 0, -0.03], [0, 0.02, 0.5], [0, -0.02, 1]], [0.1, 0.075, 0.008], 8, (t) => mix3(b, k, t), 6);
  legGeo = [femur.build(), tibia.build(), claw.build()];
  return legGeo;
}

function hideMaterial(sp: Species, scaleTex: T.Texture, uni: Record<string, { value: unknown }>, kind: "body" | "head" | "legs") {
  const chunk = T.ShaderChunk.normal_fragment_maps.replace("mapN.xy *= normalScale;", "mapN.xy *= normalScale*vFx.z;");
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: sp.rough, metalness: sp.metal, normalMap: scaleTex, side: T.DoubleSide, envMapIntensity: 1.05 });
  mat.normalScale.set(0.85, 0.85);
  const body = kind === "body";
  return patch(mat, {
    key: "hide-" + kind,
    uniforms: uni,
    vPars: `attribute vec3 aFx; varying vec3 vFx,vRest,vWp;` + (body ? SPINE_GLSL : ""),
    vNormal: body ? "vec3 objectNormal=normal, sP=position; spine(sP,objectNormal);" : "vec3 objectNormal=normal;",
    vBegin: (body ? "vec3 transformed=sP;" : "vec3 transformed=position;") + `vFx=aFx; vRest=position${body ? "" : "*2.4"};`,
    ...HIDE_F,
    replace: [["#include <normal_fragment_maps>", chunk]],
  });
}

type DriveMode = "steer" | "hold";

interface Leg {
  k: number;
  side: number;
  phase: number;
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  planted: boolean;
}

export class Leviathan {
  readonly sp: Species;
  readonly spine: Spine;
  readonly R: number;
  readonly r0: number;
  readonly L: number;
  readonly headLen: number;
  mind!: Mind;

  // --- body state
  readonly H = new T.Vector3();
  readonly F = new T.Vector3(0, 0, 1);
  readonly Up = new T.Vector3(0, 1, 0);
  readonly headF = new T.Vector3(0, 0, 1);
  readonly headUp = new T.Vector3(0, 1, 0);
  private readonly aim = new T.Vector3(0, 0, 1);
  readonly headQ = new T.Quaternion();
  readonly mouth = new T.Vector3();
  readonly air = new T.Vector3();
  yaw = 0;
  pitch = 0;
  yawRate = 0;
  v = 0;
  medium = GROUND;
  travelled = 0;
  /** Unwrapped heading, compared along the body to stop it winding onto itself. */
  twist = 0;

  // --- drives, written by the mind
  drive: DriveMode = "hold";
  gx = 0;
  gz = 0;
  vGoal = 0;
  weave = 1;
  depth = 7;
  under = false;
  stealth = 0;
  raiseGoal = 0;
  coilGoal = 0;
  gapeGoal = 0;
  look: { x: number; y: number; z: number } | null = null;
  ignoreAvoid = 0;
  climb: { c: Collider; th: number; dir: number; rad: number; y: number; slope: number; perched: boolean; time: number } | null = null;

  // --- presentation state
  raise = 0;
  coil = 0;
  gape = 0;
  snap = 0;
  alert = 0;
  stun = 0;
  flare = 0;
  wet = 0;
  dust = 0.35;
  reveal = 0;
  gulp = -1;
  thrash = 0;
  private lookX = 0;
  private lookY = 0;
  private swim = 0;
  private swimPhase = 0;
  /** Extra acceleration while lunging. */
  surge = 0;
  private fxClock = 0;
  private hitClock = 0;
  private headT = Math.random() * 50;
  private buried = false;
  private shifted = 0;

  // --- rendering
  readonly group = new T.Group();
  private body: T.Mesh;
  private proxy: T.Mesh;
  private head: ReturnType<typeof assembleHead>;
  private uni: Record<string, { value: unknown }>;
  private lods: T.BufferGeometry[];
  private legs: Leg[] = [];
  private legMesh: T.InstancedMesh[] = [];
  private mats: T.Material[] = [];

  constructor(
    readonly id: number,
    species: SpeciesId,
    readonly size: number,
    readonly abilities: Ability[],
    readonly row: number,
    private atlas: SpineAtlas,
    scaleTex: T.Texture,
  ) {
    const sp = (this.sp = SPECIES[species]);
    this.R = sp.radius * size;
    this.L = sp.length * size;
    this.r0 = this.R * sp.profile(0);
    const girth = Math.max(sp.section[1], sp.section[2] * 1.02);
    this.spine = new Spine(this.L, (s) => sp.radius * size * sp.profile(s) * (species === "scolopendra" ? 1 : girth));
    this.uni = {
      uSpine: { value: atlas.tex },
      uRow: { value: row },
      uLen: { value: sp.length },
      uTilt: { value: sp.tilt },
      uFlare: { value: 0 },
      uScale: { value: size },
      uWet: { value: 0 },
      uDustAmt: { value: 0 },
      uDust: { value: new T.Color(0.5, 0.35, 0.22) },
      uGlowC: { value: new T.Color(1, 1, 1) },
      uReveal: { value: 0 },
    };
    this.lods = [0, 1, 2].map((n) => bodyGeometry(species, n));
    const bm = hideMaterial(sp, scaleTex, this.uni, "body"),
      hm = hideMaterial(sp, scaleTex, this.uni, "head");
    this.body = new T.Mesh(this.lods[0], bm);
    this.body.frustumCulled = false;
    this.body.receiveShadow = true;
    const dm = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), {
      key: "hide-depth",
      uniforms: this.uni,
      vPars: SPINE_GLSL,
      vBegin: "vec3 sP=position,sN=vec3(0.,1.,0.); spine(sP,sN); vec3 transformed=sP;",
    });
    // Shadows come from a light proxy: same spine, a tenth of the triangles, invisible to the camera.
    const ghost = patch(new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), { key: "hide-ghost", uniforms: this.uni, vPars: SPINE_GLSL, vBegin: "vec3 sP=position,sN=vec3(0.,1.,0.); spine(sP,sN); vec3 transformed=sP;" });
    this.proxy = new T.Mesh(this.lods[0], ghost);
    this.proxy.frustumCulled = false;
    this.proxy.castShadow = true;
    this.proxy.customDepthMaterial = dm;
    this.group.add(this.proxy);
    this.mats.push(bm, hm, dm, ghost);
    let em = eyes.get(species);
    this.head = assembleHead(species, hm, bm);
    if (!em) {
      const e = this.head.def.eye,
        t = eyeTexture(e.iris, e.inner, e.slit);
      em = patch(new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.06, metalness: 0 }), { key: "eye" });
      eyes.set(species, em);
    }
    for (const [n, p] of Object.entries(this.head.def.parts)) if (p.eye) (this.head.joints[n] as T.Mesh).material = em;
    this.headLen = this.head.def.length * this.r0;
    this.group.add(this.body, this.head.root);
    if (sp.legs) {
      const lm = hideMaterial(sp, scaleTex, this.uni, "legs");
      this.mats.push(lm);
      for (const g of legParts()) {
        const m = new T.InstancedMesh(g, lm, sp.legs * 2);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        this.legMesh.push(m);
        this.group.add(m);
      }
      const pitch = K / (sp.legs + 2);
      for (let i = 0; i < sp.legs; i++)
        for (const side of [-1, 1]) this.legs.push({ k: (i + 1.5) * pitch, side, phase: i * 0.137 + (side > 0 ? 0.5 : 0), x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, planted: false });
    }
  }

  // ---------------------------------------------------------------- placement
  place(sim: Sim, x: number, z: number, yaw: number, under: boolean) {
    this.yaw = yaw;
    this.pitch = this.yawRate = this.twist = 0;
    this.F.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.headF.copy(this.F);
    this.aim.copy(this.F);
    this.medium = under ? BURROW : GROUND;
    this.under = under;
    const h = (a: number, b: number, r: number) => (under ? sim.world.height(a, b) - this.depth : this.floor(sim, a, b, r));
    this.H.set(x, h(x, z, this.R), z);
    this.spine.reset(x, this.H.y, z, this.F.x, this.F.z, under ? BURROW : GROUND, h);
    this.present(sim, 0.016, null);
  }

  /** Resting height of a body of radius r: ground, waterline, or the back of a shelter culvert. */
  floor(sim: Sim, x: number, z: number, r: number): number {
    const w = sim.world;
    let y = w.ground(x, z) + r * 0.9;
    const wl = WATER - r * (0.32 + this.stealth * 1.9);
    if (wl > y) y = wl;
    const c = w.cover(x, z, r * 0.9);
    if (c > y) y = c;
    return y;
  }

  get speedFactor() {
    return this.stun > 0 ? 0.35 : 1;
  }
  get airborne() {
    return this.medium === AIR;
  }

  /** Fully buried bodies can settle onto a new heading unseen; exposed ones have to turn. */
  settle(sim: Sim, yaw: number): boolean {
    const s = this.spine;
    if (this.medium !== BURROW) return false;
    for (let k = 0; k < K; k += 3) if (s.ny[k] > sim.world.height(s.nx[k], s.nz[k]) - s.r[k] * 0.9) return false;
    // Never onto ground another creature is already lying in.
    const bx = -Math.sin(yaw),
      bz = -Math.cos(yaw);
    for (const o of sim.levis) {
      if (o === this) continue;
      const q = o.spine;
      for (let k = 0; k < K; k += 2) {
        const dx = q.nx[k] - this.H.x,
          dz = q.nz[k] - this.H.z,
          t = clamp(dx * bx + dz * bz, 0, this.L);
        if (Math.hypot(dx - bx * t, dz - bz * t) < this.R + q.r[k] + 2 && Math.abs(q.ny[k] - this.H.y) < (this.R + q.r[k]) * 2) return false;
      }
    }
    this.yaw = yaw;
    this.pitch = this.yawRate = this.twist = 0;
    this.F.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.headF.copy(this.F);
    this.aim.copy(this.F);
    s.reset(this.H.x, this.H.y, this.H.z, this.F.x, this.F.z, BURROW, (x, z) => sim.world.height(x, z) - this.depth);
    return true;
  }

  /** Ballistic launch from the ground, a perch or out of the earth. */
  launch(pitch: number, speed: number) {
    const c = Math.cos(pitch);
    this.v = Math.max(this.v, speed);
    this.air.set(Math.sin(this.yaw) * c * this.v, Math.sin(pitch) * this.v, Math.cos(this.yaw) * c * this.v);
    this.buried = this.medium === BURROW || this.stealth > 0.5;
    this.medium = AIR;
    this.climb = null;
  }

  private turn(des: number, dt: number, tight = 1) {
    const err = wrap(des - this.yaw),
      R = Math.max(this.sp.turn * this.R, (this.v * this.v) / 66) / tight,
      cap = Math.max(this.v, 3) / R;
    // A path that turns less than about 180 degrees over its own length cannot cross itself.
    const s = this.spine;
    let hi = 0,
      lo = 0;
    for (let i = 0; i < s.M; i += 3) {
      const n = this.twist - s.tw[i];
      if (n > hi) hi = n;
      if (n < lo) lo = n;
    }
    const want = clamp(err * 3.4, -Math.min(cap, Math.max(0, (3.3 + lo) * 2.4)), Math.min(cap, Math.max(0, (3.3 - hi) * 2.4)));
    this.yawRate = damp(this.yawRate, want, 6.5, dt);
    this.yaw = wrap(this.yaw + this.yawRate * dt);
    this.twist += this.yawRate * dt;
  }

  // ---------------------------------------------------------------- locomotion
  move(sim: Sim, dt: number) {
    const { H, F, Up } = this,
      w = sim.world;
    this.shifted = 0;
    this.stun = Math.max(0, this.stun - dt);
    this.ignoreAvoid = Math.max(0, this.ignoreAvoid - dt);
    this.hitClock = Math.max(0, this.hitClock - dt);
    const ox = H.x,
      oy = H.y,
      oz = H.z;
    const goal = this.vGoal * this.speedFactor;
    this.v += clamp(goal - this.v, -38 * dt, ((this.medium === BURROW ? 34 : 27) + this.surge) * dt);
    this.surge = 0;
    if (this.medium === AIR) {
      const V = this.air;
      V.y -= G * dt;
      const h = Math.hypot(V.x, V.z);
      if (this.drive === "steer" && h > 2) {
        const des = Math.atan2(this.gx - H.x, this.gz - H.z),
          e = clamp(wrap(des - this.yaw), -1, 1) * Math.min(1, h / (this.sp.turn * this.R * 1.4));
        this.yaw = wrap(this.yaw + e * dt * 1.6);
        this.twist += e * dt * 1.6;
        V.x = Math.sin(this.yaw) * h;
        V.z = Math.cos(this.yaw) * h;
      }
      H.addScaledVector(V, dt);
      this.v = V.length();
      F.copy(V).normalize();
      this.pitch = Math.asin(clamp(F.y, -1, 1));
      const g = w.ground(H.x, H.z),
        wet = g < WATER - 0.6 * this.R;
      if (this.buried && H.y > g) {
        this.buried = false;
        this.burst(sim, 1);
      }
      if (V.y < 0 && H.y < Math.max(g, WATER - 1) + this.R * (this.under ? 0.1 : 0.85)) this.land(sim, g, wet);
      Up.lerp(v1.set(0, 1, 0), 1 - Math.exp(-3 * dt));
    } else if (this.climb) this.climbStep(sim, dt);
    else {
      const under = this.medium === BURROW;
      let des = this.yaw;
      if (this.drive === "steer") {
        const dx = this.gx - H.x,
          dz = this.gz - H.z,
          dist = Math.hypot(dx, dz);
        des = Math.atan2(dx, dz);
        const err = wrap(des - this.yaw),
          Rt = Math.max(this.sp.turn * this.R, (this.v * this.v) / 66);
        // A goal inside the turning circle cannot be reached by turning harder: open out, then come round.
        if (dist < Rt * 1.9 && Math.abs(err) > 1.15) des = this.yaw + Math.sign(err) * 0.22;
        if (!under) des += this.avoid(sim);
        const amp = this.sp.weave[0] * this.weave * (this.v > 40 ? 0.62 : 1) * smooth(3, 10, this.v) * (this.sp.legs ? 0.8 : 1);
        if (!under) des += amp * Math.sin((this.travelled / (this.sp.weave[1] * this.R * (1 + this.v * 0.012))) * TAU);
      }
      this.turn(des, dt);
      const A = clamp(this.v * 0.17, this.R * 1.15, 11),
        sx = Math.sin(this.yaw),
        sz = Math.cos(this.yaw),
        ax = H.x + sx * A,
        az = H.z + sz * A;
      let yT: number;
      if (this.under) yT = w.height(ax, az) - this.depth;
      else yT = this.floor(sim, ax, az, this.R);
      let pt = Math.atan2(yT - H.y, A);
      if (!this.under) {
        // Read rising ground early so the climb starts as a curve instead of a collision.
        const far = Math.atan2(this.floor(sim, H.x + sx * A * 2.3, H.z + sz * A * 2.3, this.R) - H.y, A * 2.3);
        if (far > pt) pt = lerp(pt, far, 0.7);
      }
      pt = clamp(pt, under ? -0.65 : -1.05, under ? 0.8 : 1.15);
      if (this.v > 0.3) this.pitch = damp(this.pitch, pt, under ? 3.2 : 8, dt);
      const cp = Math.cos(this.pitch);
      F.set(sx * cp, Math.sin(this.pitch), sz * cp);
      H.addScaledVector(F, this.v * dt);
      if (!this.under && !under) {
        const f = this.floor(sim, H.x, H.z, this.R);
        if (H.y < f) H.y = damp(H.y, f, 16, dt);
        else if (H.y > f + 0.1) H.y = damp(H.y, f, this.v > 1 ? 4 : 6, dt);
      }
      const h = w.height(H.x, H.z);
      if (under && !this.under && H.y > h + this.R * 0.25) this.surface(sim);
      else if (!under && this.under && H.y < h + this.R * 0.35) this.medium = BURROW;
      w.normal(H.x, H.z, v1 as never, 5);
      v1.addScaledVector(F, -v1.dot(F)).normalize();
      // Bank into turns.
      v2.crossVectors(v1, F);
      v1.addScaledVector(v2, clamp(-this.yawRate * this.v * 0.011, -0.4, 0.4)).normalize();
      Up.lerp(v1, 1 - Math.exp(-5 * dt)).normalize();
      this.bump(sim);
    }
    const lim = HALF - 60,
      rr = Math.hypot(H.x, H.z);
    if (rr > lim) {
      H.x *= lim / rr;
      H.z *= lim / rr;
    }
    const moved = Math.hypot(H.x - ox, H.y - oy, H.z - oz);
    this.travelled += moved;
    let mode = this.medium;
    if (mode === GROUND && w.height(H.x, H.z) < WATER - 0.5 * this.R) mode = WATERY;
    if (this.climb) mode = CLIMB;
    this.spine.advance(H.x, H.y, H.z, Up.x, Up.y, Up.z, mode, this.twist);
    this.spine.relax(dt, (x, z, r) => this.floor(sim, x, z, r), this.medium !== AIR && this.v < 9 && !this.climb, this.R);
    this.swim = damp(this.swim, mode === WATERY ? 1 : 0, 2, dt);
    this.wet = damp(this.wet, mode === WATERY ? 1 : 0, mode === WATERY ? 2.5 : 0.1, dt);
  }

  /** Fast head motion is reserved for strikes and flight. */
  private state3() {
    return this.medium === AIR || this.mind.state === "strike" || this.mind.state === "feeding";
  }
  private surface(sim: Sim) {
    this.medium = GROUND;
    this.burst(sim, 0.7);
  }
  /** Earth thrown up where the body breaks the surface. */
  burst(sim: Sim, k: number) {
    const { H, R } = this,
      b = sim.world.dominantBiome(H.x, H.z),
      g = sim.world.height(H.x, H.z);
    if (g < WATER - 0.5) {
      sim.fx.splash(H.x, H.z, 34 * k, R * 1.2, 20);
      sim.fx.stamp(H.x, H.z, R * 4, 1, 2);
    } else {
      sim.fx.crater(H.x, H.z, R * 2.9, R * 1.25 * k, 16);
      sim.fx.dust(H.x, g + 0.5, H.z, 22 * k, R * 1.6, 15, DUST[b], R * 3.4, 0.6);
      sim.fx.grains(H.x, g + 0.5, H.z, 40 * k, R * 1.2, 21, STONE[b]);
      sim.fx.chunks(H.x, g + 0.8, H.z, 11 * k, R * 1.4, 19, STONE[b], R * 0.32, 1.15);
    }
    sim.quake(H.x, H.z, 0.75 * k);
    sim.onCue?.("burst", H.x, H.z, k);
  }
  private land(sim: Sim, g: number, wet: boolean) {
    const { H, R } = this;
    if (wet) {
      sim.fx.splash(H.x, H.z, 46, R * 1.4, 24);
      sim.fx.stamp(H.x, H.z, R * 5, 1, 2);
      this.medium = GROUND;
      this.under = false;
    } else if (this.under) {
      this.medium = BURROW;
      this.burst(sim, 1);
    } else {
      this.medium = GROUND;
      const b = sim.world.dominantBiome(H.x, H.z);
      sim.fx.dust(H.x, g + 0.5, H.z, 18, R * 1.7, 14, DUST[b], R * 3, 0.55);
      sim.fx.stamp(H.x, H.z, R * 2, 0.9, 0);
      sim.quake(H.x, H.z, 0.6);
      sim.onCue?.("burst", H.x, H.z, 0.7);
      this.v *= 0.82;
    }
    sim.onImpact(this, H.x, H.z);
  }

  startClimb(c: Collider) {
    const dx = this.H.x - c.x,
      dz = this.H.z - c.z,
      th = Math.atan2(dx, dz),
      side = this.F.x * Math.cos(th) - this.F.z * Math.sin(th);
    this.climb = { c, th, dir: side >= 0 ? 1 : -1, rad: Math.hypot(dx, dz), y: this.H.y, slope: 0, perched: false, time: 0 };
    this.medium = CLIMB;
  }
  private climbStep(sim: Sim, dt: number) {
    const q = this.climb!,
      { H, F, Up, R } = this;
    q.time += dt;
    if (!q.c.alive) {
      this.climb = null;
      this.medium = AIR;
      this.air.set(F.x * 8, 2, F.z * 8);
      return;
    }
    const rad = q.c.r * 1.02 + R * 0.98;
    q.rad = damp(q.rad, rad, 1.8, dt);
    const crest = q.c.top - R * 0.3;
    if (H.y >= crest) q.perched = true;
    if (q.perched) this.v = Math.max(0, this.v - 22 * dt);
    const slope = this.sp.legs ? 0.72 : 0.46;
    q.slope = damp(q.slope, slope * smooth(crest + R, crest - R * 2.6, H.y), 1.6, dt);
    const ox = H.x,
      oy = H.y,
      oz = H.z;
    q.th += (q.dir * this.v * Math.cos(q.slope) * dt) / q.rad;
    H.set(q.c.x + Math.sin(q.th) * q.rad, H.y + this.v * Math.sin(q.slope) * dt, q.c.z + Math.cos(q.th) * q.rad);
    const g = this.floor(sim, H.x, H.z, R);
    if (H.y < g) H.y = damp(H.y, g, 12, dt);
    if (this.v > 0.2) {
      v1.set(H.x - ox, H.y - oy, H.z - oz).normalize();
      F.lerp(v1, 1 - Math.exp(-7 * dt)).normalize();
    }
    this.yaw = Math.atan2(F.x, F.z);
    this.pitch = Math.asin(clamp(F.y, -1, 1));
    this.yawRate = (q.dir * this.v) / q.rad;
    this.twist += this.yawRate * dt;
    v1.set(Math.sin(q.th), 0.25, Math.cos(q.th));
    v1.addScaledVector(F, -v1.dot(F)).normalize();
    Up.lerp(v1, 1 - Math.exp(-2.4 * dt)).normalize();
  }

  /** Look-ahead steering around obstacles, other Leviathans and the creature's own body. */
  private avoid(sim: Sim): number {
    if (this.v < 1) return 0;
    const { H, R } = this,
      sx = Math.sin(this.yaw),
      sz = Math.cos(this.yaw),
      look = clamp(this.v * 1.05, R * 4, 58);
    let bias = 0;
    const consider = (x: number, z: number, r: number, k: number) => {
      const dx = x - H.x,
        dz = z - H.z,
        ahead = dx * sx + dz * sz;
      if (ahead < -r || ahead > look + r) return;
      const lat = dx * sz - dz * sx,
        need = r + R * 1.35 + 0.8;
      if (Math.abs(lat) >= need) return;
      const w = ((need - Math.abs(lat)) / need) * (1 - clamp(ahead / (look + r), 0, 1)) * k;
      bias += lat >= 0 ? -w : w;
    };
    const smash = this.v > 30 && this.mind.chasing;
    sim.world.near(H.x + sx * look * 0.5, H.z + sz * look * 0.5, look * 0.62, (c) => {
      if (smash && c.kind === "rock" && c.r < 3.4) return;
      if (this.mind.tower === c) return;
      if (c.top < H.y - R) return;
      consider(c.x, c.z, c.r, 2.6);
    });
    if (this.ignoreAvoid <= 0)
      for (const o of sim.levis) {
        const s = o.spine;
        if (o === this) {
          // Own flank: ignore the neck, treat the rest as a wall.
          const from = Math.ceil((this.sp.turn * R * 2.1) / s.seg);
          for (let k = from; k < K; k += 2) if (Math.abs(s.ny[k] - H.y) < R * 2.2) consider(s.nx[k], s.nz[k], s.r[k], 1.5);
          continue;
        }
        if (s.minX > H.x + look || s.maxX < H.x - look || s.minZ > H.z + look || s.maxZ < H.z - look) continue;
        for (let k = 0; k < K; k += 2) if (Math.abs(s.ny[k] - H.y) < R + s.r[k] + 1) consider(s.nx[k], s.nz[k], s.r[k], 1.9);
      }
    return clamp(bias, -1.25, 1.25);
  }

  /** Solid contact between the head and world obstacles: smash the weak, glance off the strong. */
  private bump(sim: Sim) {
    const { H, R } = this;
    if (this.medium === BURROW) return;
    sim.world.near(H.x, H.z, R * 1.02, (c) => {
      if (c.top < H.y - R * 0.7 || this.climb?.c === c) return;
      const dx = H.x - c.x,
        dz = H.z - c.z,
        d = Math.hypot(dx, dz) || 1,
        pen = c.r + R * 1.02 - d;
      if (pen <= 0) return;
      if (this.v > 14 && this.hitClock <= 0) {
        c.hp -= this.v * (this.sp.id === "ironmaw" ? 2.1 : 1.25);
        sim.fx.chunks(H.x - (dx / d) * R, H.y, H.z - (dz / d) * R, 7, 1.4, 14, STONE[c.biome], R * 0.24);
        sim.fx.dust(H.x - (dx / d) * R, H.y, H.z - (dz / d) * R, 6, 1.6, 9, DUST[c.biome], R * 2, 0.5);
        this.hitClock = 0.3;
        if (c.hp <= 0) {
          sim.scenery.destroy(c, sim.fx, this.F.x, this.F.z, this.v);
          sim.stats.wrecked++;
          sim.onCue?.(c.kind === "tower" ? "tower" : "crash", c.x, c.z);
          this.v *= c.kind === "tower" ? 0.55 : 0.86;
          if (c.kind === "tower") sim.feed("tower", `${this.sp.name} brought down a tower`);
          return;
        }
        if (c.kind === "tower") {
          this.v *= 0.6;
          sim.quake(H.x, H.z, 0.4);
        }
      }
      H.x += (dx / d) * pen;
      H.z += (dz / d) * pen;
      const tangent = Math.atan2(this.F.x - (dx / d) * (this.F.x * dx + this.F.z * dz) * (1 / d), this.F.z - (dz / d) * (this.F.x * dx + this.F.z * dz) * (1 / d));
      this.yaw += clamp(wrap(tangent - this.yaw), -0.12, 0.12);
    });
  }

  /** Impulse on body node k from another heavy body. The head takes part of it as steering and stagger. */
  shove(k: number, nx: number, ny: number, nz: number, amount: number, speed: number) {
    this.spine.push(k, nx * amount, ny * amount, nz * amount, 5 + Math.min(16, speed * 0.32));
    if (k < 6) {
      const f = 1 - k / 6;
      // Several contacts can land in one step; together they may not throw the head further than this.
      const a = Math.min(amount * f, Math.max(0, 0.75 - this.shifted));
      this.shifted += a;
      this.H.x += nx * a;
      this.H.y += ny * a;
      this.H.z += nz * a;
      const into = -(this.F.x * nx + this.F.y * ny + this.F.z * nz);
      if (into > 0.15) {
        this.v *= 1 - 0.4 * into * f;
        const side = this.F.x * nz - this.F.z * nx > 0 ? 1 : -1;
        this.yawRate += side * -0.9 * into * f;
      }
      if (this.medium === AIR) this.air.addScaledVector(v1.set(nx, ny, nz), 6 * f);
    }
  }

  // ---------------------------------------------------------------- presentation
  private posture = (d: number, k: number, s: Spine) => {
    const n = this.L * 0.27;
    const F = this.F;
    if (d < n) {
      const t = 1 - d / n,
        w = t * t * (3 - 2 * t);
      if (this.raise > 0.01) {
        s.ny[k] += this.raise * w;
        s.nx[k] -= F.x * this.raise * 0.34 * w;
        s.nz[k] -= F.z * this.raise * 0.34 * w;
      }
      if (Math.abs(this.coil) > 0.01) {
        const bend = Math.sin((d / n) * TAU) * Math.sin(Math.PI * Math.min(1, (d / n) * 1.1)) * this.coil * this.R * 1.9;
        s.nx[k] += F.z * bend - F.x * this.coil * this.R * 2.2 * w;
        s.nz[k] += -F.x * bend - F.z * this.coil * this.R * 2.2 * w;
      }
      if (this.thrash > 0.01) {
        const a = Math.sin(this.headT * 13) * this.thrash * this.R * 1.5 * w;
        s.nx[k] += F.z * a;
        s.nz[k] -= F.x * a;
        s.ny[k] += Math.abs(Math.sin(this.headT * 6.5)) * this.thrash * this.R * 0.9 * w;
      }
    }
    if (this.swim > 0.01 && s.nm[k] === WATERY) {
      // Travelling body wave while swimming; the amplitude grows towards the tail.
      const u = d / this.L,
        a = this.R * (0.12 + 1.05 * u * u) * this.swim * smooth(2, 16, this.v + 5),
        ph = Math.sin((d / (this.L * 0.36)) * TAU - this.swimPhase);
      const b = Math.min(K - 1, k + 1),
        c = Math.max(0, k - 1),
        tx = s.nx[c] - s.nx[b],
        tz = s.nz[c] - s.nz[b],
        l = Math.hypot(tx, tz) || 1;
      s.nx[k] += (tz / l) * a * ph;
      s.nz[k] -= (tx / l) * a * ph;
    }
  };

  present(sim: Sim, dt: number, camera: T.PerspectiveCamera | null) {
    this.headT += dt * (0.75 + this.alert * 0.4);
    this.swimPhase = (this.swimPhase + dt * (2.4 + this.v * 0.085)) % TAU;
    const grounded = this.medium === GROUND || (this.climb?.perched ?? false);
    // Clearance for the jaws: the wider the gape, the more the neck lifts.
    const clear = this.r0 * ({ lamprey: 0.75, gulper: 0.45, ironmaw: 0.35, rimefang: 0.25, basilisk: 0.2, scolopendra: 0.1 }[this.sp.id] + this.gape * (this.sp.id === "ironmaw" ? 1.5 : this.sp.id === "scolopendra" ? 0.3 : 1.7));
    this.raise = damp(this.raise, grounded ? Math.max(this.raiseGoal, clear) : 0, this.raiseGoal > clear ? 2.1 : 5, dt);
    this.coil = damp(this.coil, this.coilGoal, this.coilGoal < 0.1 ? 13 : 6, dt);
    this.gape = damp(this.gape, this.stun > 0.4 ? 0.5 : this.gapeGoal, this.snap > 0.1 ? 26 : 7.5, dt);
    this.snap = Math.max(0, this.snap - dt * 3.4);
    this.thrash = Math.max(0, this.thrash - dt * 0.75);
    this.reveal = Math.max(0, this.reveal - dt * 0.35);
    this.flare = damp(this.flare, 0.02 + 0.1 * this.alert * this.gape + 0.16 * this.coil + 0.03 * Math.max(0, Math.sin(this.headT * 1.4)), 6, dt);
    if (this.gulp >= 0) {
      this.gulp += dt * 13;
      if (this.gulp > K) this.gulp = -1;
    }
    // Head orientation: along the neck, turned towards what holds its attention, never beyond ~38 degrees.
    v1.copy(this.F);
    if (this.raise > 0.5 && !this.look) v1.y *= 0.3;
    if (this.look) {
      v2.set(this.look.x - this.H.x, this.look.y - this.H.y - this.raise, this.look.z - this.H.z).normalize();
      const a = v1.angleTo(v2),
        lim = this.raise > 1.5 ? 1.25 : 0.62;
      if (a < 2.4) v1.lerp(v2, Math.min(1, lim / Math.max(a, 0.01))).normalize();
    } else if (this.raise > 1.5) {
      const s = Math.sin(this.headT * 0.55) * 0.95;
      v1.set(Math.sin(this.yaw + s), 0.02 - 0.12 * Math.cos(this.headT * 0.4), Math.cos(this.yaw + s)).normalize();
    } else {
      // Counter-steer the serpentine swing so the gaze stays level on the goal.
      const g = Math.atan2(this.gx - this.H.x, this.gz - this.H.z),
        e = clamp(wrap(g - this.yaw), -0.42, 0.42) * 0.7;
      v1.set(Math.sin(this.yaw + e) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw + e) * Math.cos(this.pitch));
    }
    if (this.stun > 0) v1.applyAxisAngle(this.Up, Math.sin(this.stun * 17) * 0.24 * Math.min(1, this.stun)).normalize();
    // Two-stage follow with a speed cap: the head accelerates into a look instead of snapping to it.
    this.aim.lerp(v1, 1 - Math.exp(-(this.raise > 1.5 ? 4 : 11) * dt)).normalize();
    const swing = this.headF.angleTo(this.aim);
    if (swing > 1e-4) this.headF.lerp(this.aim, Math.min(1 - Math.exp(-(this.raise > 1.5 ? 4 : 12) * dt), ((this.state3() ? 5.2 : 3) * dt) / swing)).normalize();
    this.headUp.lerp(this.raise > 1.5 ? v3.set(0, 1, 0) : this.Up, 1 - Math.exp(-6 * dt));
    this.spine.solve(this.H.x, this.H.y, this.H.z, this.Up.x, this.Up.y, this.Up.z, this.climb ? CLIMB : this.medium, this.posture, this.headF, 1, this.climb ? 0 : this.v, (x, z, r) => sim.world.height(x, z) + r * 0.45);
    const s = this.spine;
    s.write(this.atlas, this.row, (k) => 1 + 0.013 * Math.sin(this.headT * 1.6 - k * 0.16) + (this.gulp >= 0 ? 0.24 * Math.exp(-(((k - this.gulp) / 2.6) ** 2)) : 0));
    // Head frame.
    v2.copy(this.headUp).addScaledVector(this.headF, -this.headUp.dot(this.headF)).normalize();
    v3.crossVectors(v2, this.headF);
    m4.makeBasis(v3, v2, this.headF);
    this.headQ.setFromRotationMatrix(m4);
    const root = this.head.root,
      mo = this.head.def.mouth;
    root.position.set(s.nx[0], s.ny[0], s.nz[0]).addScaledVector(this.headF, this.r0 * 0.55);
    root.quaternion.copy(this.headQ);
    root.scale.setScalar(this.r0 * (this.sp.id === "scolopendra" ? 1.04 : 1.07));
    this.mouth.set(mo[0], mo[1], mo[2]).multiplyScalar(this.r0 * 1.07).applyQuaternion(this.headQ).add(root.position);

    if (camera) {
      const cx = (s.minX + s.maxX) / 2,
        cy = (s.minY + s.maxY) / 2,
        cz = (s.minZ + s.maxZ) / 2,
        ext = Math.hypot(s.maxX - s.minX, s.maxY - s.minY, s.maxZ - s.minZ) / 2 + this.R * 4;
      const d = Math.max(0, camera.position.distanceTo(v4.set(cx, cy, cz)) - ext);
      const deep = s.maxY < sim.world.height(cx, cz) - 90;
      this.group.visible = !deep && d < 900 && (d < 150 || sim.frustum.intersectsSphere(sim.sphere.set(v4, ext)));
      if (!this.group.visible) return;
      // Hysteresis keeps a creature on the edge of a range from flickering between levels.
      const at = this.lods.indexOf(this.body.geometry),
        far = (at > 0 ? 150 : 132) * sim.detail,
        close = at > 1 ? 40 : 34;
      this.body.geometry = this.lods[d < close ? 2 : d < far ? 1 : 0];
      this.head.range(camera.position.distanceTo(this.H) / sim.detail);
    }
    if (this.look) {
      v2.set(this.look.x, this.look.y, this.look.z).sub(root.position).applyQuaternion(q1.copy(this.headQ).invert()).normalize();
      this.lookX = damp(this.lookX, clamp(Math.atan2(v2.x, Math.max(0.1, v2.z)), -1, 1), 6, dt);
      this.lookY = damp(this.lookY, clamp(v2.y, -1, 1), 6, dt);
    } else {
      this.lookX = damp(this.lookX, Math.sin(this.headT * 0.9) * 0.4, 3, dt);
      this.lookY = damp(this.lookY, 0, 3, dt);
    }
    const pose: HeadPose = { time: this.headT, gape: clamp(this.gape * (1 - this.snap * 0.85), 0, 1), snap: this.snap, alert: this.alert, lookX: this.lookX, lookY: this.lookY };
    this.head.def.pose(this.head.joints, pose);
    this.uni.uFlare.value = this.flare;
    this.uni.uWet.value = this.wet;
    this.uni.uReveal.value = this.reveal;
    this.dust = damp(this.dust, this.medium === BURROW ? 0.95 : 0.4, this.medium === BURROW ? 1.2 : 0.06, dt);
    this.uni.uDustAmt.value = this.dust * (1 - this.wet);
    const b = STONE[sim.world.dominantBiome(this.H.x, this.H.z)];
    (this.uni.uDust.value as T.Color).lerp(sim.tint.setRGB(b[0] * 1.25, b[1] * 1.25, b[2] * 1.25), 1 - Math.exp(-dt * 0.35));
    if (this.legs.length) this.walk(sim, dt);
  }

  /** Metachronal gait with world-planted feet and two-bone IK. */
  private walk(sim: Sim, dt: number) {
    const s = this.spine,
      R = this.R,
      stride = lerp(3.4, 9.5, smooth(4, 58, this.v)) * this.size,
      cyc = (this.v * dt) / stride,
      a = R * 1.7,
      b = R * 2.05;
    this.legs.forEach((leg, n) => {
      const k = Math.floor(leg.k),
        f = leg.k - k,
        kk = Math.min(K - 1, k + 1);
      const Q = q1.set(s.q[k * 4], s.q[k * 4 + 1], s.q[k * 4 + 2], s.q[k * 4 + 3]);
      const X = v1.set(leg.side, 0, 0).applyQuaternion(Q),
        Y = v2.set(0, 1, 0).applyQuaternion(Q),
        Z = v3.set(0, 0, 1).applyQuaternion(Q);
      const g = this.sp.profile(leg.k / K);
      const hx = lerp(s.nx[k], s.nx[kk], f) + X.x * R * 1.32 * g - Y.x * R * 0.12,
        hy = lerp(s.ny[k], s.ny[kk], f) + X.y * R * 1.32 * g - Y.y * R * 0.12,
        hz = lerp(s.nz[k], s.nz[kk], f) + X.z * R * 1.32 * g - Y.z * R * 0.12;
      const mode = s.nm[k],
        planted = mode === GROUND || mode === CLIMB;
      leg.phase = (leg.phase + cyc + (this.v < 1 ? dt * 0.04 : 0)) % 1;
      const reach = R * (2.15 + 0.35 * Math.sin((leg.k / K) * Math.PI));
      const swing = smooth(0.62, 1, leg.phase),
        inSwing = leg.phase > 0.62;
      const lead = stride * 0.34;
      let rx = hx + X.x * reach + Z.x * lead,
        ry = hy + X.y * reach + Z.y * lead - Y.y * R * 0.75,
        rz = hz + X.z * reach + Z.z * lead;
      if (mode === GROUND) ry = clamp(this.floor(sim, rx, rz, 0) + 0.05, hy - R * 2.5, hy + R * 0.9);
      if (!planted) {
        // Paddling: legs sweep in a travelling wave when airborne, swimming or tunnelling.
        const w = Math.sin(leg.phase * TAU);
        rx = hx + X.x * reach * 0.8 + Z.x * w * R * 1.1 - Y.x * R * (0.9 + 0.3 * w);
        ry = hy + X.y * reach * 0.8 + Z.y * w * R * 1.1 - Y.y * R * (0.9 + 0.3 * w);
        rz = hz + X.z * reach * 0.8 + Z.z * w * R * 1.1 - Y.z * R * (0.9 + 0.3 * w);
        leg.x = damp(leg.x, rx, 24, dt);
        leg.y = damp(leg.y, ry, 24, dt);
        leg.z = damp(leg.z, rz, 24, dt);
        leg.planted = false;
        if (Math.abs(leg.x - rx) + Math.abs(leg.z - rz) > R * 4) {
          leg.x = rx;
          leg.y = ry;
          leg.z = rz;
        }
      } else if (inSwing || !leg.planted) {
        if (leg.planted || leg.px === 0) {
          leg.px = leg.x;
          leg.py = leg.y;
          leg.pz = leg.z;
          leg.planted = false;
        }
        const t = inSwing ? swing : 1,
          lift = Math.sin(Math.PI * t) * R * 0.95;
        leg.x = lerp(leg.px, rx, t) + Y.x * lift;
        leg.y = lerp(leg.py, ry, t) + Y.y * lift;
        leg.z = lerp(leg.pz, rz, t) + Y.z * lift;
        if (!inSwing) {
          leg.planted = true;
          leg.x = rx;
          leg.y = ry;
          leg.z = rz;
        }
      }
      // Ankle sits above the claw; solve hip to ankle.
      let ax = leg.x + Y.x * R * 0.6 + X.x * R * 0.14 - hx,
        ay = leg.y + Y.y * R * 0.6 + X.y * R * 0.14 - hy,
        az = leg.z + Y.z * R * 0.6 + X.z * R * 0.14 - hz;
      let d = Math.hypot(ax, ay, az) || 1;
      const mx = (a + b) * 0.985,
        mn = Math.abs(a - b) * 1.2 + 0.05;
      if (d > mx || d < mn) {
        const c = clamp(d, mn, mx) / d;
        ax *= c;
        ay *= c;
        az *= c;
        d *= c;
      }
      const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1),
        sinA = Math.sqrt(1 - cosA * cosA);
      v4.set(Y.x + X.x * 0.25, Y.y + X.y * 0.25, Y.z + X.z * 0.25);
      const dx = ax / d,
        dy = ay / d,
        dz = az / d,
        dp = v4.x * dx + v4.y * dy + v4.z * dz;
      v4.set(v4.x - dx * dp, v4.y - dy * dp, v4.z - dz * dp).normalize();
      const kx = hx + (dx * cosA + v4.x * sinA) * a,
        ky = hy + (dy * cosA + v4.y * sinA) * a,
        kz = hz + (dz * cosA + v4.z * sinA) * a;
      const ex = hx + ax,
        ey = hy + ay,
        ez = hz + az;
      const thick = R * (0.8 + 0.2 * g);
      this.limb(0, n, hx, hy, hz, kx, ky, kz, thick, Y);
      this.limb(1, n, kx, ky, kz, ex, ey, ez, thick, Y);
      // Rigid claw: always its own length below the ankle, never stretched to a target.
      this.limb(2, n, ex, ey, ez, ex - (Y.x * 0.62 + X.x * -0.16) * R, ey - (Y.y * 0.62 + X.y * -0.16) * R, ez - (Y.z * 0.62 + X.z * -0.16) * R, thick, X);
    });
    for (const m of this.legMesh) m.instanceMatrix.needsUpdate = true;
  }
  private limb(i: number, n: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number, up: T.Vector3) {
    const zx = x1 - x0,
      zy = y1 - y0,
      zz = z1 - z0,
      l = Math.hypot(zx, zy, zz) || 0.01;
    const fx = zx / l,
      fy = zy / l,
      fz = zz / l;
    let rx = up.y * fz - up.z * fy,
      ry = up.z * fx - up.x * fz,
      rz = up.x * fy - up.y * fx;
    const rl = Math.hypot(rx, ry, rz);
    if (rl < 0.05) {
      rx = 1;
      ry = 0;
      rz = 0;
    } else {
      rx /= rl;
      ry /= rl;
      rz /= rl;
    }
    const ux = fy * rz - fz * ry,
      uy = fz * rx - fx * rz,
      uz = fx * ry - fy * rx;
    const e = m4.elements;
    e[0] = rx * thick;
    e[1] = ry * thick;
    e[2] = rz * thick;
    e[3] = 0;
    e[4] = ux * thick;
    e[5] = uy * thick;
    e[6] = uz * thick;
    e[7] = 0;
    e[8] = zx;
    e[9] = zy;
    e[10] = zz;
    e[11] = 0;
    e[12] = x0;
    e[13] = y0;
    e[14] = z0;
    e[15] = 1;
    this.legMesh[i].setMatrixAt(n, m4);
  }

  /** Furrows, dust, wakes, burrow ridges and surface breaks along the whole body. */
  effects(sim: Sim, dt: number) {
    const s = this.spine,
      w = sim.world,
      fx = sim.fx,
      moving = this.v > 1.5;
    this.fxClock += dt;
    const tick = this.fxClock > 0.05;
    if (tick) this.fxClock = 0;
    let mounds = 0;
    let above = s.ny[0] > w.height(s.nx[0], s.nz[0]);
    for (let k = 1; k < K; k++) {
      const x = s.nx[k],
        z = s.nz[k],
        h = w.height(x, z),
        a = s.ny[k] > h;
      const r = s.r[k];
      if (a !== above && h > WATER - 0.5 && Math.abs(s.ny[k] - h) < r * 3) {
        fx.crater(x, z, r * 2.5 + 1, r * 1.1, 11);
        if (moving && tick) {
          const b = w.dominantBiome(x, z);
          fx.dust(x, h + 0.4, z, 2, r * 1.5, 4 + this.v * 0.14, DUST[b], r * 2.4 + 1, 0.42);
          fx.grains(x, h + 0.4, z, 3, r * 1.4, 7 + this.v * 0.16, STONE[b]);
        }
      }
      above = a;
      const m = s.nm[k];
      if (m === BURROW) {
        const dep = h - s.ny[k];
        if (k % 5 === 1 && mounds < 4 && dep > 0 && dep < this.R * 4.6 && moving && h > WATER) {
          fx.mound(x, z, this.R * 2.7, this.R * 0.95 * (1 - dep / (this.R * 4.6)) * smooth(1.5, 10, this.v) * (1 - k / K));
          mounds++;
          if (tick && Math.random() < 0.5) {
            const b = w.dominantBiome(x, z);
            fx.dust(x, h + 0.7, z, 1, this.R * 1.4, 4, DUST[b], this.R * 2, 0.35);
            if (Math.random() < 0.35) fx.chunks(x, h + 0.7, z, 1, this.R, 5, STONE[b], 0.55);
          }
        }
      } else if (tick && moving && m === GROUND && k % 3 === (Math.floor(this.travelled) & 1)) {
        if (s.ny[k] - h < r * 1.5) fx.stamp(x, z, r * 1.18, 0.78, 0);
        if (Math.random() < 0.012 * Math.min(40, this.v)) {
          const b = w.dominantBiome(x, z),
            side = Math.random() < 0.5 ? 1 : -1;
          fx.dust(x + side * r * 0.9 * this.F.z, h + 0.5, z - side * r * 0.9 * this.F.x, 1, r * 0.6, 3 + this.v * 0.09, DUST[b], r * 1.7 + this.v * 0.05, 0.36);
        }
      } else if (tick && moving && m === WATERY && k % 4 === 0) {
        fx.stamp(x, z, r * 1.7, 0.55 + 0.3 * smooth(8, 40, this.v), 2);
        if (Math.random() < 0.02 * this.v && Math.abs(s.ny[k]) < r * 1.4) fx.splash(x, z, 1, r, 3 + this.v * 0.17);
      }
    }
  }

  /** Put one detail level on screen so its buffers and shaders are ready before the race needs them. */
  warm(level: number) {
    this.group.visible = true;
    this.body.geometry = this.lods[level];
    this.head.range(level ? 0 : 500);
  }

  /** Bring a hidden creature up for inspection. Returns a function that puts it back, untouched. */
  exhibit(sim: Sim): (() => void) | null {
    const hidden = this.medium === BURROW || this.H.y < WATER - this.R * 1.2;
    if (!hidden) return null;
    const spine = this.spine.save(),
      H = this.H.clone(),
      F = this.F.clone(),
      Up = this.Up.clone(),
      keep = { yaw: this.yaw, pitch: this.pitch, yawRate: this.yawRate, twist: this.twist, v: this.v, medium: this.medium, under: this.under, stealth: this.stealth, dust: this.dust };
    const w = sim.world;
    let s = this.mind.s,
      p = w.at(w.main, s, 0);
    for (let i = 0; i < 6 && w.shelters.some((q) => Math.abs(w.gap(q.s, s)) < 70); i++) {
      s += 40;
      p = w.at(w.main, s, 0);
    }
    this.stealth = 0;
    this.dust = 0.25;
    this.place(sim, p.x, p.z, w.yawAt(w.main, s) + 0.12, false);
    return () => {
      spine();
      this.H.copy(H);
      this.F.copy(F);
      this.headF.copy(F);
      this.aim.copy(F);
      this.Up.copy(Up);
      Object.assign(this, keep);
      this.present(sim, 0.016, null);
    };
  }

  /** Inspection control: lift every plate on its hinge. */
  setFlare(k: number) {
    this.uni.uFlare.value = 0.02 + k * 0.5;
  }

  dispose() {
    this.mats.forEach((m) => m.dispose());
    this.legMesh.forEach((m) => m.dispose());
  }
}
