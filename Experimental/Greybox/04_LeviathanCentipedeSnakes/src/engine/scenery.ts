/** Renders the World: terrain, water, sky, outcrops, towers, shelters, portals and track furniture. */
import * as T from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_UV, makeSky, patch, PINGS, rockMaterial, U } from "./gfx";
import { CELL, CELLS, Collider, GN, HALF, MAX_DEFORM, WATER, World } from "./world";
import { Rng, TAU } from "./core";
import { DUST, Fx, RGB, STONE } from "./fx";

export interface Mood {
  name: string;
  top: number;
  horizon: number;
  sun: number;
  light: number;
  intensity: number;
  ambient: number;
  ground: number;
  elevation: number;
  fog: number;
  cloud: number;
  exposure: number;
}

export const MOODS: Mood[] = [
  { name: "Low sun", top: 0x5f7f9b, horizon: 0xd9ab7c, sun: 0xffd9a0, light: 0xffd2a0, intensity: 4, ambient: 0xafc2d4, ground: 0x8a6248, elevation: 0.5, fog: 0.00115, cloud: 0.45, exposure: 1.0 },
  { name: "High haze", top: 0x6b93ad, horizon: 0xc9cfc8, sun: 0xfff1d6, light: 0xfff0da, intensity: 3.5, ambient: 0xb7cad6, ground: 0x6f6555, elevation: 0.72, fog: 0.0011, cloud: 0.5, exposure: 0.88 },
  { name: "Storm light", top: 0x3b4a55, horizon: 0x8e9795, sun: 0xe8dcc0, light: 0xf2e4c8, intensity: 3.1, ambient: 0xa5b6c0, ground: 0x5f594f, elevation: 0.5, fog: 0.0016, cloud: 0.9, exposure: 1.06 },
  { name: "Cold morning", top: 0x5d8bb4, horizon: 0xc8d3da, sun: 0xffe3c4, light: 0xffe0c2, intensity: 3.1, ambient: 0xa3bace, ground: 0x62686c, elevation: 0.3, fog: 0.0013, cloud: 0.35, exposure: 0.92 },
  { name: "Ember dusk", top: 0x5a6a86, horizon: 0xdba486, sun: 0xffc890, light: 0xffc79a, intensity: 3.9, ambient: 0xa9b6cc, ground: 0x7a5a4a, elevation: 0.38, fog: 0.0013, cloud: 0.55, exposure: 1.08 },
];

const col = (hex: number) => new T.Color().setHex(hex);
/** Raw display-referred triplet, bypassing linear conversion (fog and sky are display-space). */
const raw = (hex: number) => new T.Color().setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, T.LinearSRGBColorSpace);

function tint(g: T.BufferGeometry, c: RGB) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  g.setAttribute("color", new T.BufferAttribute(a, 3));
  return g;
}

/** Fractured sandstone from the original demo: talus foot, offset shoulders, chipped crown. */
function outcrop(rng: Rng, taper: number, points = 7) {
  const pts: T.Vector3[] = [],
    lean = rng.range(-0.3, 0.3);
  for (const [h, size] of [
    [-0.1, 1],
    [0.45, 0.93],
    [0.78, taper * 1.25],
    [1, taper],
  ])
    for (let i = 0; i < points; i++) {
      const a = (i / points) * TAU + rng.range(-0.25, 0.25),
        r = Math.min(1, size) * rng.range(0.78, 1.02);
      pts.push(new T.Vector3(Math.cos(a) * r + h * lean * 0.5, h + rng.range(-0.05, 0.06), Math.sin(a) * r));
    }
  return tint(new ConvexGeometry(pts), [1, 1, 1]);
}

function concreteModule(rng: Rng, crown: boolean) {
  const parts: T.BufferGeometry[] = [];
  const sides = 10;
  const slab = (y: number, h: number, r: number, c: RGB) => parts.push(tint(new T.CylinderGeometry(r, r, h, sides).translate(0, y, 0), c));
  slab(0.045, 0.09, 1, [0.95, 0.93, 0.9]);
  if (!crown) {
    slab(0.5, 0.86, 0.84, [0.1, 0.11, 0.13]);
    slab(0.5, 0.05, 0.97, [0.72, 0.7, 0.67]);
    slab(0.24, 0.14, 0.9, [0.66, 0.63, 0.6]);
    slab(0.7, 0.14, 0.9, [0.6, 0.58, 0.55]);
  } else slab(0.2, 0.3, 0.7, [0.13, 0.13, 0.14]);
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * TAU;
    if (rng.chance(crown ? 0.25 : 0.06)) continue;
    const h = crown ? rng.range(0.2, 0.95) : 0.92;
    const g = new T.BoxGeometry(0.13, h, 0.17).translate(0, h / 2 + 0.05, 0.89).rotateY(a);
    parts.push(tint(g, [0.82, 0.79, 0.75]));
    if (crown && rng.chance(0.7))
      parts.push(tint(new T.BoxGeometry(0.022, 0.4, 0.022).rotateX(rng.range(-0.5, 0.5)).translate(0, h + 0.15, 0.89).rotateY(a), [0.3, 0.17, 0.12]));
  }
  return mergeGeometries(parts);
}
function basaltModule(rng: Rng) {
  const parts: T.BufferGeometry[] = [];
  const push = (x: number, z: number, h: number) => parts.push(tint(new T.CylinderGeometry(0.3, 0.31, h, 6).translate(x, h / 2 - 0.02, z), [1, 1, 1]));
  push(0, 0, 1.12);
  for (let i = 0; i < 6; i++) push(Math.cos((i / 6) * TAU) * 0.53, Math.sin((i / 6) * TAU) * 0.53, rng.range(0.92, 1.1));
  for (let i = 0; i < 6; i++) push(Math.cos(((i + 0.5) / 6) * TAU) * 0.74, Math.sin(((i + 0.5) / 6) * TAU) * 0.74, rng.range(0.7, 1.02));
  return mergeGeometries(parts);
}

interface Falling {
  mesh: number;
  index: number;
  pos: T.Vector3;
  vel: T.Vector3;
  quat: T.Quaternion;
  spin: T.Vector3;
  scale: T.Vector3;
  biome: number;
}

export class Scenery {
  group = new T.Group();
  sun: T.DirectionalLight;
  hemi: T.HemisphereLight;
  sky: ReturnType<typeof makeSky>;
  fog: T.FogExp2;
  env: T.WebGLRenderTarget | null = null;
  private inst: T.InstancedMesh[] = [];
  private falling: Falling[] = [];
  private portalMats: T.ShaderMaterial[] = [];

  constructor(
    private world: World,
    public mood: Mood,
    renderer: T.WebGLRenderer,
    seed: number,
  ) {
    const rng = new Rng(seed ^ 0x51ab);
    const az = rng.range(0, TAU);
    U.uSunDir.value.set(Math.sin(az) * Math.cos(mood.elevation), Math.sin(mood.elevation), Math.cos(az) * Math.cos(mood.elevation)).normalize();
    U.uSunCol.value.copy(raw(mood.sun));
    this.fog = new T.FogExp2(0, mood.fog);
    this.fog.color.setHex(mood.horizon);
    this.sky = makeSky(raw(mood.top), raw(mood.horizon), raw(mood.sun), mood.cloud);
    this.group.add(this.sky.mesh);
    this.sun = new T.DirectionalLight(col(mood.light), mood.intensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.35;
    this.sun.shadow.radius = 2.4;
    this.group.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(col(mood.ambient), col(mood.ground), 1.15);
    this.group.add(this.hemi);

    // Image-based lighting from the same sky keeps wet scales and hulls grounded in the scene.
    const pm = new T.PMREMGenerator(renderer),
      es = new T.Scene();
    this.sky.uniforms.uLinear.value = 1;
    es.add(this.sky.mesh);
    this.env = pm.fromScene(es, 0.012, 0.1, 100);
    this.sky.uniforms.uLinear.value = 0;
    this.group.add(this.sky.mesh);
    pm.dispose();

    this.terrain();
    this.water();
    this.props(rng);
    this.track(rng);
  }

  private terrain() {
    const w = this.world,
      half = T.DataUtils.toHalfFloat;
    const f = new Uint16Array(GN * GN * 4);
    for (let k = 0; k < GN * GN; k++) {
      f[k * 4] = half(Math.min(60, w.road[k]));
      f[k * 4 + 1] = half(w.h[k]);
      f[k * 4 + 2] = half(w.bio[k * 5 + 2]);
      f[k * 4 + 3] = half(1);
    }
    const field = new T.DataTexture(f, GN, GN, T.RGBAFormat, T.HalfFloatType);
    field.magFilter = field.minFilter = T.LinearFilter;
    field.needsUpdate = true;
    // Texel centres sit on grid vertices.
    field.offset.set(0.5 / GN, 0.5 / GN);
    U.uField.value = field;

    const mat = patch(new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), {
      key: "terrain",
      vPars: `attribute vec4 aBio; varying vec4 vBio; varying vec3 vWp,vNw; uniform vec4 uDeform[${MAX_DEFORM}];
float bulge(vec2 p){ float y=0.; for(int i=0;i<${MAX_DEFORM};i++){ vec4 D=uDeform[i]; if(D.w==0.) continue; vec2 e=(p-D.xy)/D.z; float d2=dot(e,e); if(d2>3.2) continue;
 if(D.w>0.) y+=D.w*exp(-d2*2.4)*(1.-smoothstep(1.6,3.2,d2)); else { float d=sqrt(d2); y+=D.w*(1.-smoothstep(.2,1.,d))-D.w*.26*(1.-smoothstep(0.,.42,abs(d-1.16))); } } return y; }`,
      vNormal: `float b0=bulge(position.xz); vec3 objectNormal=normal;
{ float bx=bulge(position.xz+vec2(1.5,0.)),bz=bulge(position.xz+vec2(0.,1.5)); objectNormal=normalize(normal/max(normal.y,.05)+vec3((b0-bx)/1.5,0.,(b0-bz)/1.5)); }`,
      vBegin: `vec3 transformed=position; transformed.y+=b0; vBio=aBio; vWp=transformed; vNw=objectNormal;`,
      fPars: `varying vec4 vBio; varying vec3 vWp,vNw; uniform sampler2D uDetail,uDisturb,uField; uniform float uTime; uniform vec4 uPings[${PINGS}]; uniform vec3 uPingC[${PINGS}];
float gRough; vec3 gN; float gLava; float gFar;`,
      fColor: `vec2 p=vWp.xz; float cam=length(vWp-cameraPosition); gFar=1.-smoothstep(70.,260.,cam);
vec2 pr=mat2(.8,.6,-.6,.8)*p; float mid=1.-smoothstep(110.,420.,cam)*.82;
vec4 dA=texture2D(uDetail,p*.0053), dB=mix(texture2D(uDetail,p*.041),texture2D(uDetail,pr*.0173+.4),.5), dC=texture2D(uDetail,p*.21); vec3 Nw=normalize(vNw);
float bA=clamp(1.-dot(vBio,vec4(1.)),0.,1.); float n1=dA.a,n2=dB.b,n3=mix(.5,dC.b,gFar);
float near=1.-smoothstep(12.,70.,cam); vec4 dD=texture2D(uDetail,pr*.93);
float steep=smoothstep(.13,.34,1.-Nw.y+(n2-.5)*.2+(n1-.5)*.08); vec2 wall=vec2(abs(Nw.x)>abs(Nw.z)?p.y:p.x,vWp.y);
if(steep>.02){ dB=mix(dB,mix(texture2D(uDetail,wall*vec2(.05,.036)),texture2D(uDetail,wall.yx*vec2(.017,.021)+.3),.55),steep); dC=mix(dC,texture2D(uDetail,wall*vec2(.19,.15)),steep); n2=dB.b; n3=mix(.5,dC.b,gFar); }
float st=texture2D(uDetail,vec2((p.x+p.y)*.0035,vWp.y*.024+n1*.1)).b; st=mix(st,texture2D(uDetail,vec2((p.x-p.y)*.009,vWp.y*.13+n1*.2)).b,.36*gFar);
vec3 cD=mix(vec3(.37,.185,.09),vec3(.62,.375,.2),clamp(n1*.8+n2*.45-.12,0.,1.)), rD=mix(vec3(.15,.062,.036),vec3(.46,.235,.13),smoothstep(.3,.7,st));
vec3 cC=mix(vec3(.105,.098,.09),vec3(.31,.265,.205),clamp(n2*.75+n1*.6-.18,0.,1.)), rC=mix(vec3(.078,.07,.064),vec3(.285,.225,.165),st);
vec3 cL=mix(vec3(.13,.105,.065),vec3(.36,.305,.2),clamp(n2*.6+n1*.5,0.,1.)), rL=mix(vec3(.05,.055,.042),vec3(.19,.19,.14),st);
vec3 cG=mix(vec3(.47,.55,.63),vec3(.66,.71,.76),clamp(n2*.7+n1*.5,0.,1.)), rG=mix(vec3(.07,.1,.14),vec3(.27,.37,.46),st);
vec3 cA=mix(vec3(.028,.024,.024),vec3(.115,.097,.09),clamp(n2*.8+n1*.3-.05,0.,1.)), rA=mix(vec3(.018,.016,.018),vec3(.082,.07,.066),st);
vec3 fl=cD*vBio.x+cC*vBio.y+cL*vBio.z+cG*vBio.w+cA*bA, rk=rD*vBio.x+rC*vBio.y+rL*vBio.z+rG*vBio.w+rA*bA;
vec3 c=mix(fl,rk,steep)*(.8+.42*n3)*(1.+(dD.b-.5)*.75*near);
vec4 fd=texture2D(uField,${FIELD_UV}*(1.-1./${GN}.)+.5/${GN}.); float rd=fd.r;
float road=1.-smoothstep(12.2,15.2,rd+(n2-.5)*2.6); vec3 rc=mix(fl*.52,vec3(dot(fl,vec3(.33)))*.5,.4)*(.72+.5*n3);
float rut=smoothstep(1.3,.0,abs(rd-3.4-(n1-.5)*2.))+smoothstep(1.1,.0,abs(rd-7.6+(n1-.5)*2.)); rc*=1.-.24*rut; c=mix(c,rc,road*.86);
float line=smoothstep(.34,.16,abs(rd-12.4))*smoothstep(.34,.55,n2+n3*.4); c=mix(c,vec3(.62,.6,.54),line*.62*step(.5,road+.5));
float wetE=1.-smoothstep(.05,1.5,vWp.y); wetE*=smoothstep(.2,.7,vBio.z); c*=mix(1.,.42,wetE);
vec2 duv=p/${(HALF * 2).toFixed(1)}+.5; float e=1.4/1536.; vec4 dis=texture2D(uDisturb,duv); float fx=texture2D(uDisturb,duv+vec2(e,0.)).r,fy=texture2D(uDisturb,duv+vec2(0.,e)).r;
float ridge=smoothstep(.03,.2,dis.r)*(1.-smoothstep(.22,.5,dis.r)); c*=1.+.32*ridge-.46*smoothstep(.28,.9,dis.r); c=mix(c,vec3(.018),dis.g*.8);
gN=Nw; gN.xz+=((dB.rg-.5)*1.05*mid+(dC.rg-.5)*.7*gFar)*mix(.75,1.5,steep);
float rip=cos(p.y*2.1+p.x*.7+n1*16.+n2*3.)*vBio.x*(1.-steep)*(1.-road*.8)*gFar; gN.xz+=vec2(.05,.15)*rip*1.5;
gN.xz+=(dD.rg-.5)*.75*near; gN.xz+=vec2(dis.r-fx,dis.r-fy)*2.6; gN=normalize(gN);
gLava=smoothstep(.022,.004,abs(texture2D(uDetail,p*.0088+.3).a-.5))*bA*(1.-steep)*(1.-road)*smoothstep(.4,.6,n1+.1); c*=1.-.8*smoothstep(.06,.0,abs(texture2D(uDetail,p*.0088+.3).a-.5))*bA*(1.-road);
gRough=mix(mix(.96,.5,vBio.w*(1.-steep)),.2,wetE); gRough=mix(gRough,.82,road); diffuseColor.rgb=c;`,
      fRough: `roughnessFactor=gRough;`,
      fNormal: `normal=normalize((viewMatrix*vec4(gN,0.)).xyz);`,
      fEmissive: `totalEmissiveRadiance+=vec3(1.,.2,.035)*gLava*(1.1+.5*sin(uTime*.7+vWp.x*.05));
for(int i=0;i<${PINGS};i++){ vec4 q=uPings[i]; if(q.w<=0.) continue; float d=distance(p,q.xy)-q.z; float band=smoothstep(1.1,.0,abs(d))+.22*smoothstep(9.,0.,-d)*step(d,0.); totalEmissiveRadiance+=uPingC[i]*band*q.w*.5; }`,
    });
    const CH = 32,
      N = CELLS / CH;
    const nrm = new Float32Array(GN * GN * 3);
    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const a = w.h[j * GN + Math.max(0, i - 1)],
          b = w.h[j * GN + Math.min(GN - 1, i + 1)],
          c = w.h[Math.max(0, j - 1) * GN + i],
          d = w.h[Math.min(GN - 1, j + 1) * GN + i];
        const nx = a - b,
          ny = 2 * CELL,
          nz = c - d,
          l = Math.hypot(nx, ny, nz);
        nrm.set([nx / l, ny / l, nz / l], (j * GN + i) * 3);
      }
    const index: number[] = [];
    for (let j = 0; j < CH; j++)
      for (let i = 0; i < CH; i++) {
        const a = j * (CH + 1) + i;
        index.push(a, a + CH + 1, a + 1, a + 1, a + CH + 1, a + CH + 2);
      }
    for (let cj = 0; cj < N; cj++)
      for (let ci = 0; ci < N; ci++) {
        const V = (CH + 1) * (CH + 1),
          pos = new Float32Array(V * 3),
          nor = new Float32Array(V * 3),
          bio = new Float32Array(V * 4);
        for (let j = 0; j <= CH; j++)
          for (let i = 0; i <= CH; i++) {
            const gi = ci * CH + i,
              gj = cj * CH + j,
              k = gj * GN + gi,
              v = j * (CH + 1) + i;
            pos.set([gi * CELL - HALF, w.h[k], gj * CELL - HALF], v * 3);
            nor.set([nrm[k * 3], nrm[k * 3 + 1], nrm[k * 3 + 2]], v * 3);
            bio.set([w.bio[k * 5], w.bio[k * 5 + 1], w.bio[k * 5 + 2], w.bio[k * 5 + 3]], v * 4);
          }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.BufferAttribute(nor, 3));
        g.setAttribute("aBio", new T.BufferAttribute(bio, 4));
        g.setIndex(index);
        g.computeBoundingSphere();
        g.boundingSphere!.radius += 12;
        const m = new T.Mesh(g, mat);
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        this.group.add(m);
      }
  }

  private water() {
    if (!this.world.order.includes(2)) return;
    const mat = patch(new T.MeshStandardMaterial({ color: 0x23403f, roughness: 0.07, metalness: 0.02, transparent: true, envMapIntensity: 1.15 }), {
      key: "water",
      vPars: "varying vec3 vWp;",
      vEnd: "vWp=(modelMatrix*vec4(transformed,1.)).xyz;",
      fPars: `varying vec3 vWp; uniform sampler2D uDetail,uDisturb,uField; uniform float uTime; uniform vec4 uPings[${PINGS}]; uniform vec3 uPingC[${PINGS}]; vec3 gN; float gFoam;`,
      fColor: `vec2 p=vWp.xz; vec4 fd=texture2D(uField,${FIELD_UV}*(1.-1./${GN}.)+.5/${GN}.); float depth=-fd.g; if(fd.b<.02) discard;
vec4 a=texture2D(uDetail,p*.021+uTime*vec2(.011,.006)), b=texture2D(uDetail,p*.067-uTime*vec2(.013,-.017)), d=texture2D(uDetail,p*.23+uTime*vec2(.03,.02));
float far=1.-smoothstep(60.,320.,length(vWp-cameraPosition)); gN=normalize(vec3((a.r-.5)*.34+(b.r-.5)*.3*far+(d.r-.5)*.24*far,1.,(a.g-.5)*.34+(b.g-.5)*.3*far+(d.g-.5)*.24*far));
vec2 duv=p/${(HALF * 2).toFixed(1)}+.5; float e=1.6/1536.; float dis=texture2D(uDisturb,duv).b; gN.x+=(dis-texture2D(uDisturb,duv+vec2(e,0.)).b)*1.5; gN.z+=(dis-texture2D(uDisturb,duv+vec2(0.,e)).b)*1.5; gN=normalize(gN);
gFoam=smoothstep(.55,.0,depth+(b.b-.5)*.9)*smoothstep(.42,.62,d.b+a.b*.25)*.75+smoothstep(.16,.75,dis)*smoothstep(.3,.62,d.b*.7+b.b*.5);
gFoam=clamp(gFoam,0.,1.); diffuseColor.rgb=mix(mix(vec3(.07,.135,.115),vec3(.012,.035,.042),smoothstep(.3,7.,depth)),vec3(.72,.78,.77),gFoam);
diffuseColor.a=mix(.45,.95,smoothstep(.1,4.,depth)); diffuseColor.a=max(diffuseColor.a,gFoam*.9);`,
      fRough: "roughnessFactor=mix(.07,.7,gFoam);",
      fNormal: "normal=normalize((viewMatrix*vec4(gN,0.)).xyz);",
      fEmissive: `for(int i=0;i<${PINGS};i++){ vec4 q=uPings[i]; if(q.w<=0.) continue; float dd=distance(p,q.xy)-q.z; totalEmissiveRadiance+=uPingC[i]*smoothstep(1.1,.0,abs(dd))*q.w*.4; }`,
    });
    const m = new T.Mesh(new T.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), mat);
    m.position.y = WATER;
    m.receiveShadow = true;
    m.renderOrder = 1;
    this.group.add(m);
  }

  private props(rng: Rng) {
    const w = this.world;
    const stones = Array.from({ length: 7 }, (_, i) => outcrop(rng, 0.31 + i * 0.09));
    const pillars = [outcrop(rng, 0.84, 9), outcrop(rng, 0.9, 9), outcrop(rng, 0.42, 9)];
    const geos: T.BufferGeometry[] = [...stones, concreteModule(rng, false), concreteModule(rng, false), concreteModule(rng, true), ...pillars, basaltModule(rng)];
    const lists: { m: T.Matrix4; c: T.Color; o: Collider; y: number; h: number }[][] = geos.map(() => []);
    const obj = new T.Object3D();
    const add = (mesh: number, o: Collider, y: number, sx: number, sy: number, yaw: number, k: number) => {
      obj.position.set(o.x, y, o.z);
      obj.rotation.set(0, yaw, 0);
      obj.scale.set(sx, sy, sx);
      obj.updateMatrix();
      const s = STONE[o.biome];
      lists[mesh].push({ m: obj.matrix.clone(), c: new T.Color(s[0] * k * 1.35, s[1] * k * 1.35, s[2] * k * 1.35), o, y, h: sy });
    };
    for (const o of w.colliders) {
      if (o.kind === "rock") {
        add(rng.int(0, 6), o, o.base, o.r, o.top - o.base, rng.range(0, TAU), rng.range(0.75, 1.2));
        continue;
      }
      const H = o.top - o.base,
        concrete = o.biome === 1 || o.biome === 2,
        n = Math.max(3, Math.round(H / (concrete ? 7.5 : 9))),
        h = H / n;
      for (let i = 0; i < n; i++) {
        const last = i === n - 1;
        const mesh = concrete ? (last ? 9 : 7 + (i % 2)) : o.biome === 4 ? 13 : last ? 12 : 10 + (i % 2);
        add(mesh, o, o.base + i * h, o.r * (concrete ? 1 : last ? 0.95 : rng.range(0.96, 1.04)), h * (concrete ? 1.02 : 1.12), concrete ? 0 : rng.range(0, TAU), rng.range(0.9, 1.1));
      }
    }
    const mat = rockMaterial("stone");
    geos.forEach((g, i) => {
      const list = lists[i],
        m = new T.InstancedMesh(g, mat, Math.max(1, list.length));
      m.count = list.length;
      list.forEach((q, k) => {
        m.setMatrixAt(k, q.m);
        m.setColorAt(k, q.c);
        q.o.parts.push({ mesh: i, index: k, y: q.y, h: q.h });
      });
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.inst.push(m);
      this.group.add(m);
    });

    // Shelters: ribbed culverts straddling the road.
    const shell: T.BufferGeometry[] = [];
    const arc = (r: number, len: number, z: number, c: RGB, flip = false) => {
      const g = new T.CylinderGeometry(r, r, len, 26, 1, true, -Math.PI / 2 - 0.12, Math.PI + 0.24).rotateX(-Math.PI / 2).translate(0, 0, z);
      if (flip) {
        const ix = g.index!;
        for (let i = 0; i < ix.count; i += 3) {
          const a = ix.getX(i);
          ix.setX(i, ix.getX(i + 2));
          ix.setX(i + 2, a);
        }
        g.computeVertexNormals();
      }
      shell.push(tint(g, c));
    };
    arc(12.6, 52, 0, [0.5, 0.48, 0.45]);
    arc(11.8, 52, 0, [0.2, 0.19, 0.18], true);
    for (let i = 0; i <= 8; i++) {
      const z = -26 + i * 6.5;
      const g = new T.TorusGeometry(12.4, 0.62, 5, 24, Math.PI).translate(0, 0, z);
      shell.push(tint(g, i % 8 === 0 ? [0.78, 0.62, 0.2] : [0.4, 0.385, 0.36]));
    }
    const sg = mergeGeometries(shell),
      sm = rockMaterial("culvert", 0.9, {}, { flatShading: false });
    for (const s of w.shelters) {
      const m = new T.Mesh(sg, sm);
      m.position.set(s.x, s.y - 1.4, s.z);
      m.rotation.y = s.yaw;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }

    // Portals: dressed stone rings with a slow lens-like surface.
    const ring: T.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      ring.push(tint(new T.BoxGeometry(1.9, 1.35 + (i % 2) * 0.3, 1.8 + (i % 4 === 0 ? 0.8 : 0)).translate(0, 5.6, 0).rotateZ(a), i % 4 ? [0.17, 0.17, 0.18] : [0.33, 0.32, 0.3]));
    }
    const rg = mergeGeometries(ring),
      rm = rockMaterial("portal", 0.6);
    for (const p of w.portals)
      for (const e of [p, p.exit]) {
        const entry = e === p;
        const g = new T.Group();
        g.position.set(e.x, e.y + 3.9, e.z);
        g.rotation.y = e.yaw;
        const s = entry ? 0.86 : 1.45;
        g.scale.setScalar(s);
        const m = new T.Mesh(rg, rm);
        m.castShadow = true;
        g.add(m);
        const lens = new T.ShaderMaterial({
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          toneMapped: false,
          uniforms: { ...U, uK: { value: entry ? 1 : 0.45 } },
          vertexShader: `varying vec2 q; void main(){ q=position.xy/5.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: `varying vec2 q; uniform sampler2D uDetail; uniform float uTime,uK; void main(){ float r=length(q); float a=atan(q.y,q.x)+r*3.2-uTime*.45; vec2 s=vec2(cos(a),sin(a))*r;
 vec4 n=texture2D(uDetail,s*.42+uTime*.012), m=texture2D(uDetail,s*1.3-uTime*.02); float v=smoothstep(.38,.72,n.b*.7+m.b*.45); vec3 c=mix(vec3(.015,.03,.036),vec3(.42,.6,.6),v*.75); c+=vec3(.6,.72,.68)*smoothstep(.82,1.,r)*.45; gl_FragColor=vec4(c,(.9-.35*v)*uK*smoothstep(1.02,.97,r)); }`,
        });
        this.portalMats.push(lens);
        g.add(new T.Mesh(new T.CircleGeometry(5.25, 40), lens));
        this.group.add(g);
      }
  }

  private track(rng: Rng) {
    const w = this.world,
      parts: T.BufferGeometry[] = [];
    parts.push(tint(new T.CylinderGeometry(0.11, 0.16, 1.7, 6).translate(0, 0.85, 0), [0.16, 0.16, 0.17]));
    parts.push(tint(new T.BoxGeometry(0.42, 0.5, 0.12).translate(0, 1.62, 0), [0.78, 0.74, 0.62]));
    parts.push(tint(new T.BoxGeometry(0.44, 0.16, 0.13).translate(0, 1.62, 0), [0.62, 0.12, 0.05]));
    const post = mergeGeometries(parts);
    const spots: T.Matrix4[] = [],
      o = new T.Object3D();
    for (const r of w.routes)
      for (let s = 10; s < r.length - 10; s += 26)
        for (const side of [-1, 1]) {
          const p = w.at(r, s, side * (r.half + 1.6));
          if (w.roadDistance(p.x, p.z) < 13.2 || rng.chance(0.08)) continue;
          o.position.set(p.x, w.height(p.x, p.z) - 0.1, p.z);
          o.rotation.set(rng.range(-0.12, 0.12), w.yawAt(r, s), rng.range(-0.14, 0.14));
          o.updateMatrix();
          spots.push(o.matrix.clone());
        }
    const pm = new T.InstancedMesh(post, rockMaterial("post", 0.7), spots.length);
    spots.forEach((m, i) => pm.setMatrixAt(i, m));
    pm.castShadow = true;
    pm.frustumCulled = false;
    this.group.add(pm);

    // Start gantry.
    const g: T.BufferGeometry[] = [];
    const bar = (x: number, y: number, sx: number, sy: number, sz: number, c: RGB) => g.push(tint(new T.BoxGeometry(sx, sy, sz).translate(x, y, 0), c));
    for (const s of [-1, 1]) {
      bar(s * 17, 6, 1.1, 14, 1.1, [0.2, 0.2, 0.21]);
      bar(s * 17, 0.4, 3.4, 2.2, 3.4, [0.36, 0.34, 0.32]);
    }
    bar(0, 12.3, 35, 0.4, 1, [0.22, 0.22, 0.23]);
    bar(0, 15.2, 35, 0.4, 1, [0.22, 0.22, 0.23]);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) bar(-16.1 + i * 1.4, 13.05 + j * 1.4, 1.4, 1.4, 0.3, (i + j) % 2 ? [0.75, 0.74, 0.7] : [0.04, 0.04, 0.045]);
    const gate = new T.Mesh(mergeGeometries(g), rockMaterial("gate", 0.65)),
      p = w.at(w.main, 0, 0);
    gate.position.set(p.x, p.y, p.z);
    gate.rotation.y = w.yawAt(w.main, 0);
    gate.castShadow = true;
    this.group.add(gate);
  }

  // ------------------------------------------------------------- destruction
  /** Shatter a collider. Towers topple module by module, outcrops burst into chunks. */
  destroy(c: Collider, fx: Fx, dx: number, dz: number, power: number) {
    if (!c.alive) return;
    c.alive = false;
    const zero = new T.Matrix4().makeScale(0, 0, 0),
      stone = STONE[c.biome],
      dust = DUST[c.biome];
    if (c.kind === "rock") {
      for (const p of c.parts) {
        this.inst[p.mesh].setMatrixAt(p.index, zero);
        this.inst[p.mesh].instanceMatrix.needsUpdate = true;
      }
      fx.chunks(c.x, c.base + 1, c.z, Math.round(5 + c.r * 2.6), c.r, 9 + power * 0.25, stone, c.r * 0.36);
      fx.dust(c.x, c.base + 1, c.z, 10, c.r, 10, dust, 5 + c.r, 0.5);
      return;
    }
    const m = new T.Matrix4();
    c.parts.forEach((p, i) => {
      const mesh = this.inst[p.mesh];
      mesh.getMatrixAt(p.index, m);
      const f: Falling = { mesh: p.mesh, index: p.index, pos: new T.Vector3(), quat: new T.Quaternion(), scale: new T.Vector3(), vel: new T.Vector3(), spin: new T.Vector3(), biome: c.biome };
      m.decompose(f.pos, f.quat, f.scale);
      const k = i / Math.max(1, c.parts.length - 1);
      f.vel.set(dx * (2 + 9 * k) + (Math.random() - 0.5) * 3, 1 - k * 2, dz * (2 + 9 * k) + (Math.random() - 0.5) * 3);
      f.spin.set(dz * (0.12 + 0.6 * k), (Math.random() - 0.5) * 0.5, -dx * (0.12 + 0.6 * k));
      this.falling.push(f);
    });
    fx.chunks(c.x, c.base + 5, c.z, 26, c.r, 17, stone, 1.5);
    fx.dust(c.x, c.base + 3, c.z, 34, c.r * 1.3, 15, dust, 13, 0.62);
    fx.shake = Math.min(1.6, fx.shake + 0.7);
  }

  update(dt: number, fx: Fx, onCrush: (x: number, y: number, z: number, r: number) => void) {
    const m = new T.Matrix4(),
      q = new T.Quaternion();
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vel.y -= 19 * dt;
      f.pos.addScaledVector(f.vel, dt);
      q.set(f.spin.x * dt * 0.5, f.spin.y * dt * 0.5, f.spin.z * dt * 0.5, 1).normalize();
      f.quat.premultiply(q).normalize();
      const g = this.world.ground(f.pos.x, f.pos.z),
        mesh = this.inst[f.mesh];
      if (f.pos.y < g - f.scale.y * 0.25) {
        fx.chunks(f.pos.x, g + 1, f.pos.z, 10, f.scale.x, 13, STONE[f.biome], 1.35);
        fx.dust(f.pos.x, g + 1, f.pos.z, 13, f.scale.x, 13, DUST[f.biome], 11, 0.55);
        fx.stamp(f.pos.x, f.pos.z, f.scale.x * 1.2, 0.5, 0);
        fx.shake = Math.min(1.4, fx.shake + 0.18);
        onCrush(f.pos.x, g, f.pos.z, f.scale.x);
        mesh.setMatrixAt(f.index, m.makeScale(0, 0, 0));
        this.falling.splice(i, 1);
      } else mesh.setMatrixAt(f.index, m.compose(f.pos, f.quat, f.scale));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Keep the shadow frustum centred on what the camera is looking at, snapped to texels. */
  aimShadow(focus: T.Vector3, extent: number) {
    const s = this.sun.shadow.camera;
    if (s.right !== extent) {
      s.left = s.bottom = -extent;
      s.right = s.top = extent;
      s.near = 10;
      s.far = 620;
      s.updateProjectionMatrix();
    }
    const texel = (extent * 2) / 2048,
      d = U.uSunDir.value;
    const x = Math.round(focus.x / texel) * texel,
      y = Math.round(focus.y / texel) * texel,
      z = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(x, y, z);
    this.sun.position.set(x + d.x * 300, y + d.y * 300, z + d.z * 300);
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as T.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as T.Material | T.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((q) => q.dispose());
      else mat?.dispose();
    });
    this.env?.dispose();
    U.uField.value?.dispose();
  }
}
