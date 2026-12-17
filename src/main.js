import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

/* ============================================================
   FRONTIER SHIPWRECKS
   100% procedural geometry. Flat PBR materials only.
   No image textures, no AI images, no blocky hulls:
   every hull is lofted from curved naval cross-sections.
   ============================================================ */

// ---------- deterministic random / noise ----------
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function hash1(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
function noise2(x,z){
  const v=Math.sin(x*0.23+Math.sin(z*0.31)*1.8)*0.52+Math.sin(z*0.19+Math.sin(x*0.27)*1.4)*0.34
        +Math.sin((x+z)*0.11)*0.44+Math.sin(x*0.83+z*0.71)*0.13;
  return v/1.43; // ~ -1..1, smooth dunes/patches (never blocky)
}
function interp(ctrl,t){
  if(t<=ctrl[0][0])return ctrl[0][1];
  for(let i=0;i<ctrl.length-1;i++){
    const [t0,v0]=ctrl[i],[t1,v1]=ctrl[i+1];
    if(t<=t1){const u=(t-t0)/(t1-t0);return lerp(v0,v1,u*u*(3-2*u))}
  }
  return ctrl[ctrl.length-1][1];
}

// ---------- renderer / scene ----------
const app=document.getElementById('app');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
renderer.outputColorSpace=THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0xf2d5a7,0.0038);
const camera=new THREE.PerspectiveCamera(46,innerWidth/innerHeight,0.1,900);
camera.position.set(36,17,42);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,3.2,0);
controls.enableDamping=true; controls.dampingFactor=0.06;
controls.minDistance=9; controls.maxDistance=150;
controls.maxPolarAngle=Math.PI*0.62;
controls.autoRotate=true; controls.autoRotateSpeed=0.55;

const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(renderer),0.04).texture;

const hemi=new THREE.HemisphereLight(0xbfe0ff,0xc9a06a,0.9); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe3b3,3.4);
sun.position.set(52,64,30); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-58; sun.shadow.camera.right=58; sun.shadow.camera.top=58; sun.shadow.camera.bottom=-58;
sun.shadow.camera.near=5; sun.shadow.camera.far=190; sun.shadow.bias=-0.0006; sun.shadow.normalBias=0.03;
scene.add(sun); scene.add(sun.target);
const fill=new THREE.DirectionalLight(0x9fd8c9,0.5); fill.position.set(-40,24,-35); scene.add(fill);

// gradient sky dome (painted in a shader — not an image)
const skyUniforms={top:{value:new THREE.Color(0x6fa8d8)},mid:{value:new THREE.Color(0xf2d5a7)},bot:{value:new THREE.Color(0xc9a06a)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(420,32,18),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUniforms,
  vertexShader:`varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;
    void main(){float h=normalize(vP).y; vec3 c=h>0.0?mix(mid,top,pow(h,0.55)):mix(mid,bot,pow(-h,0.6)); gl_FragColor=vec4(c,1.0);}`
}));
scene.add(sky);

// ---------- material helpers (flat PBR only) ----------
const std=(o)=>new THREE.MeshStandardMaterial(Object.assign({roughness:0.85,metalness:0.0,envMapIntensity:0.45},o));
function tubeBetween(a,b,rA,rB,mat,radial=10){
  const dir=new THREE.Vector3().subVectors(b,a); const len=dir.length();
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rB,rA,len,radial),mat);
  m.position.copy(a).addScaledVector(dir,0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
  return m;
}
function tubeAlong(points,radius,mat,closed=false,seg=null){
  const curve=new THREE.CatmullRomCurve3(points,closed,'catmullrom',0.5);
  return new THREE.Mesh(new THREE.TubeGeometry(curve,seg||Math.max(12,points.length*3),radius,8,closed),mat);
}
function shadowed(root){root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return root}

// ---------- naval architecture: lofted hull ----------
function makeCfg(variant){
  const old=variant.era==='old';
  return {
    ...variant, old,
    L: old?29:35, beam: old?7.4:9.4, depth: old?5.9:7.6,
    beamCtrl: old? [[0,.76],[.08,.94],[.25,1],[.55,1],[.78,.91],[.92,.60],[1,.05]]
                        : [[0,.90],[.12,1],[.62,1],[.85,.93],[.95,.55],[1,.09]],
    depthCtrl: old? [[0,.60],[.15,.93],[.5,1],[.8,.94],[.93,.70],[1,.26]]
                       : [[0,.78],[.15,1],[.55,1],[.82,.97],[.94,.74],[1,.30]],
    sheerCtrl: old? [[0,.95],[.3,.15],[.7,.15],[1,1.55]]
                      : [[0,.45],[.4,.05],[.8,.15],[1,.85]],
    secExp: old?1.22:0.72,        // old = deeper V sections, modern = full U sections
    secFull: old?0.86:0.60,       // how full the bilge is (lower = boxier-but-rounded modern hull)
  };
}
function profileAt(cfg,t){
  const x=-cfg.L/2+t*cfg.L;
  const halfB=interp(cfg.beamCtrl,t)*cfg.beam/2;
  const depthA=interp(cfg.depthCtrl,t)*cfg.depth;
  const topY=depthA+interp(cfg.sheerCtrl,t);
  return {x,halfB,depthA,topY};
}
function sectionPoint(cfg,t,u,out=new THREE.Vector3()){
  const p=profileAt(cfg,t);
  const th=Math.PI*clamp(u,0,1), s=Math.sin(th), c=Math.cos(th);
  let yN=Math.pow(s,cfg.secExp);
  if(!cfg.old && yN>0.8) yN=0.8+(yN-0.8)*0.45;                 // flat keel, rounded bilge
  if(cfg.old) yN+=Math.pow(s,14)*0.07;                        // slight keel point
  const z=Math.sign(c)*p.halfB*Math.pow(Math.abs(c),cfg.secFull);
  return out.set(p.x,p.topY-yN*p.depthA,z);
}

function hullColor(cfg,t,u,yNorm,si,pi,out){
  const n=noise2(t*46,pi*0.85), n2=noise2(t*9+40,pi*0.22);
  const rnd=0.9+hash1(si*3.1+pi*17.7)*0.18;
  if(cfg.old){
    const base=new THREE.Color(0x6e4f30), dark=new THREE.Color(0x40311e), bleach=new THREE.Color(0xa68a64), algae=new THREE.Color(0x46543a);
    out.copy(base).lerp(dark,clamp(0.5-n*0.7,0,0.85)).lerp(bleach,clamp(n2*0.5,0,0.55)*(cfg.env==='desert'?1:0.25));
    if(pi%4===0) out.multiplyScalar(0.62);                                  // plank seams
    out.multiplyScalar(0.86+hash1(pi*9.3)*0.28);                            // individual strake tone
    if(yNorm>0.26&&yNorm<0.42) out.multiplyScalar(0.55);                    // tarred wale band
    if(cfg.env==='ocean') out.lerp(algae,sstep(0.45,0.95,yNorm)*sstep(0.05,0.6,n2+0.35));
    if(cfg.env==='desert'&&yNorm<0.3) out.lerp(bleach,0.35*sstep(0.1,0.7,n2));
  }else{
    const upper=new THREE.Color(0x33414c), upper2=new THREE.Color(0x46545a), oxide=new THREE.Color(0x7c4230), rust=new THREE.Color(0x9a5526), cream=new THREE.Color(0xcabfa4), algae=new THREE.Color(0x3f5a44);
    out.copy(upper).lerp(upper2,0.5+0.5*n);
    if(yNorm>0.38) out.copy(upper).lerp(oxide,sstep(0.38,0.55,yNorm));
    if(yNorm>0.36&&yNorm<0.44) out.lerp(cream,0.55);                        // boot-top stripe
    const rustMask=sstep(0.45,0.85,noise2(t*90,pi*0.7))*sstep(0.1,0.5,yNorm);
    out.lerp(rust,rustMask*0.8);
    if(pi%6===0) out.multiplyScalar(0.78);                                  // plate seams
    if(cfg.env==='ocean') out.lerp(algae,sstep(0.5,1,yNorm)*sstep(0.1,0.7,n2+0.3)*0.8);
    if(cfg.env==='desert') out.lerp(new THREE.Color(0xb08a5e),sstep(0.7,1,yNorm)*0.35); // sand-scoured bottom
  }
  out.multiplyScalar(rnd);
  return out;
}

function buildHullGeometry(cfg,t0,t1,brokenStart,brokenEnd){
  const NP=31, NS=Math.max(10,Math.round(58*(t1-t0)));
  const pos=[],col=[],idx=[]; const c=new THREE.Color(); const tmp=new THREE.Vector3();
  for(let si=0;si<NS;si++){
    const t=lerp(t0,t1,si/(NS-1)), p=profileAt(cfg,t);
    const edgeBreak = brokenEnd? clamp(1-(NS-1-si)/2.6,0,1) : 0;
    const startBreak= brokenStart? clamp(1-si/2.6,0,1) : 0;
    const jag=Math.max(edgeBreak,startBreak);
    for(let pi=0;pi<NP;pi++){
      const u=pi/(NP-1);
      sectionPoint(cfg,t,u,tmp);
      // subtle plank / plate relief so light catches strakes — still smooth, not blocky
      const cy=p.topY-p.depthA*0.35;
      const dz=tmp.z, dy=tmp.y-cy, dl=Math.hypot(dz,dy)||1;
      const groove=(pi%4===0?-0.028:hash1(pi*5.3)*0.022)*(cfg.old?1:0.5);
      tmp.z+=dz/dl*groove; tmp.y+=dy/dl*groove;
      // torn metal / splintered timber at the fracture
      if(jag>0){
        const dir=brokenEnd&&edgeBreak>=startBreak?1:-1;
        tmp.x+=dir*jag*(hash1(pi*7.7+si)-0.35)*1.15;
        tmp.y+=(hash1(pi*3.3+si*2)-0.5)*0.5*jag;
        tmp.z+=(hash1(pi*9.1+si)-0.5)*0.35*jag;
      }
      pos.push(tmp.x,tmp.y,tmp.z);
      const yNorm=cfg.old? clamp((p.topY-tmp.y)/p.depthA,0,1.1) : clamp((p.topY-tmp.y)/p.depthA,0,1.1);
      hullColor(cfg,t,u,yNorm,si,pi,c); col.push(c.r,c.g,c.b);
    }
  }
  for(let si=0;si<NS-1;si++)for(let pi=0;pi<NP-1;pi++){
    const a=si*NP+pi,b=a+NP;
    idx.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// partial curved hull shard (debris plate) — same loft, one side only
function buildShard(cfg,t0,t1,u0,u1,mat){
  const NP=9,NS=10,pos=[],col=[],idx=[];const c=new THREE.Color();const v=new THREE.Vector3();
  for(let si=0;si<NS;si++){
    const t=lerp(t0,t1,si/(NS-1));
    const jag=Math.min(si,NS-1-si)/2.2;
    for(let pi=0;pi<NP;pi++){
      const u=lerp(u0,u1,pi/(NP-1)); sectionPoint(cfg,t,u,v);
      if(jag<1){v.x+=(hash1(pi*8+si*3)-0.5)*0.9*(1-jag); v.y+=(hash1(si*5+pi)-0.5)*0.5*(1-jag)}
      pos.push(v.x,v.y,v.z);
      const p=profileAt(cfg,t); hullColor(cfg,t,u,clamp((p.topY-v.y)/p.depthA,0,1),si,pi,c); col.push(c.r,c.g,c.b);
    }
  }
  for(let si=0;si<NS-1;si++)for(let pi=0;pi<NP-1;pi++){const a=si*NP+pi,b=a+NP;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat); return m;
}

function buildDeckGeometry(cfg,t0,t1,brokenStart,brokenEnd,holes,hatches){
  const NC=17, NS=Math.max(8,Math.round(56*(t1-t0)));
  const pos=[],col=[],idx=[];const c=new THREE.Color();
  const skip=new Set();
  for(let si=0;si<NS;si++){
    const t=lerp(t0,t1,si/(NS-1)), p=profileAt(cfg,t);
    const jagEnd=brokenEnd?clamp(1-(NS-1-si)/3,0,1):0, jagStart=brokenStart?clamp(1-si/3,0,1):0;
    const jag=Math.max(jagEnd,jagStart);
    for(let ci=0;ci<NC;ci++){
      const zn=-1+2*ci/(NC-1);
      let x=p.x, y=p.topY-0.16+(1-zn*zn)*0.17, z=zn*p.halfB*0.97;
      if(jag>0){x+=(brokenEnd&&jagEnd>=jagStart?1:-1)*jag*(hash1(ci*6.1+si)-0.3)*2.0; y+=(hash1(ci+si*4)-0.5)*0.4*jag}
      pos.push(x,y,z);
      if(cfg.old){
        c.set(0x8a6c48).multiplyScalar(0.8+hash1(ci*4.7)*0.38);
        if(ci%2===0)c.multiplyScalar(0.94);
        c.lerp(new THREE.Color(0x5d4830),sstep(0.2,0.8,noise2(t*30,ci*0.8)+0.4)*0.6);
        if(cfg.env==='ocean')c.lerp(new THREE.Color(0x4a5a3e),0.35);
      }else{
        c.set(0x5a5a52).multiplyScalar(0.85+hash1(ci*3+Math.floor(t*40))*0.25);
        c.lerp(new THREE.Color(0x8a5636),sstep(0.45,0.9,noise2(t*70,ci))+0.2);
      }
      col.push(c.r,c.g,c.b);
    }
    // holes: missing planks / crushed deck near the break + listed holes
    for(const h of holes){
      if(Math.abs(t-h[0])<h[1]&&hash1(si*7.3+h[0]*99)>h[2]) for(let ci=2;ci<NC-2;ci++) if(hash1(ci*3.1+si*1.7)>0.35) skip.add(si*(NC-1)+ci);
    }
    if(jag>0.25) for(let ci=1;ci<NC-1;ci++) if(hash1(ci*11.7+si*3.3)<jag*0.55) skip.add(si*(NC-1)+ci);
    for(const hz of hatches){ if(t>hz[0]&&t<hz[1]) for(let ci=4;ci<NC-4;ci++) skip.add(si*(NC-1)+ci); }
  }
  for(let si=0;si<NS-1;si++)for(let ci=0;ci<NC-1;ci++){
    const k=si*(NC-1)+ci; if(skip.has(k))continue;
    const a=si*NC+ci,b=a+NC; idx.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// dark bulkhead closing a broken section (seen through torn ribs)
function bulkhead(cfg,t,flip){
  const NP=25,pos=[],idx=[];const pts=[];
  for(let i=0;i<NP;i++){const u=i/(NP-1);pts.push(sectionPoint(cfg,t,u))}
  const cen=new THREE.Vector3(); pts.forEach(p=>cen.add(p)); cen.multiplyScalar(1/NP);
  pos.push(cen.x,cen.y,cen.z); pts.forEach(p=>pos.push(p.x,p.y,p.z));
  for(let i=0;i<NP-1;i++){ if(flip)idx.push(0,i+2,i+1); else idx.push(0,i+1,i+2); }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g,std({color:cfg.old?0x2c2014:0x1c2124,roughness:0.95,side:THREE.DoubleSide}));
}

function ribAt(cfg,t,mat,breakDir=0,splay=0){
  const pts=[]; const p=profileAt(cfg,t); const cy=p.topY-p.depthA*0.35;
  const N=15;
  for(let i=0;i<N;i++){
    const u=i/(N-1); const v=sectionPoint(cfg,t,u);
    v.z*=0.93; v.y=cy+(v.y-cy)*0.93;
    if(splay&&(i<2||i>N-3)){ v.x+=breakDir*splay*(i<2?1:0.7); v.y+=splay*0.35; v.z*=1.12; }
    pts.push(v);
  }
  if(breakDir&&splay){
    pts.unshift(pts[0].clone().add(new THREE.Vector3(breakDir*1.3*splay,0.7*splay,0.2)));
    pts.push(pts[pts.length-1].clone().add(new THREE.Vector3(breakDir*1.1*splay,0.55*splay,-0.2)));
  }
  return tubeAlong(pts,cfg.old?0.1:0.13,mat,false,28);
}

// ---------- shared fittings ----------
function buildAnchor(cfg,mats,scale=1){
  const g=new THREE.Group();
  const s=scale;
  g.add(tubeBetween(new THREE.Vector3(0,-1.6*s,0),new THREE.Vector3(0,1.7*s,0),0.11*s,0.09*s,mats.iron));
  const stock=tubeBetween(new THREE.Vector3(0,1.35*s,-1.05*s),new THREE.Vector3(0,1.35*s,1.05*s),0.09*s,0.09*s,mats.darkWood);
  g.add(stock);
  const armPts=[new THREE.Vector3(0,-1.5*s,-1.15*s),new THREE.Vector3(0,-1.95*s,-0.75*s),new THREE.Vector3(0,-2.0*s,0),new THREE.Vector3(0,-1.95*s,0.75*s),new THREE.Vector3(0,-1.5*s,1.15*s)];
  g.add(tubeAlong(armPts,0.1*s,mats.iron,false,20));
  for(const sz of[-1,1]){
    const fluke=new THREE.Mesh(new THREE.ConeGeometry(0.42*s,0.95*s,4),mats.iron);
    fluke.position.set(0,-1.42*s,sz*1.22*s); fluke.rotation.set(sz*0.7,Math.PI/4,0); fluke.scale.set(1,1,0.45); g.add(fluke);
  }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.26*s,0.05*s,8,16),mats.iron);
  ring.position.y=1.9*s; g.add(ring);
  return g;
}

function barrel(mats,scale=1){
  const pts=[]; const prof=[[0.02,0],[0.30,0.02],[0.38,0.3],[0.41,0.55],[0.38,0.82],[0.30,1.02],[0.24,1.05],[0.02,1.06]];
  prof.forEach(p=>pts.push(new THREE.Vector2(p[0]*scale,p[1]*scale)));
  const g=new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts,18),mats.woodMid));
  for(const y of[0.22,0.55,0.88]){
    const band=new THREE.Mesh(new THREE.TorusGeometry((y===0.55?0.415:0.38)*scale,0.03*scale,6,20),mats.iron);
    band.rotation.x=Math.PI/2; band.position.y=y*scale; g.add(band);
  }
  return g;
}

function cannon(mats){
  const g=new THREE.Group();
  const prof=[[0.02,0],[0.16,0.02],[0.13,0.5],[0.17,0.75],[0.14,1.5],[0.19,1.85],[0.17,2.0],[0.05,2.02]].map(p=>new THREE.Vector2(p[0],p[1]));
  const b=new THREE.Mesh(new THREE.LatheGeometry(prof,16),mats.iron);
  b.rotation.x=Math.PI/2; b.position.set(0,0.62,-0.1); g.add(b); // barrel points +Z after rotation tweak below
  b.rotation.set(Math.PI/2,0,0);
  const carriage=new THREE.Mesh(new RoundedBoxGeometry(0.78,0.5,1.35,3,0.09),mats.darkWood);
  carriage.position.set(0,0.42,-0.25); g.add(carriage);
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const w=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.21,0.09,14),mats.woodMid);
    w.rotation.z=Math.PI/2; w.position.set(sx*0.44,0.21,sz*0.42-0.25); g.add(w);
  }
  return g;
}

function rudder(cfg,mats,modern){
  const s=new THREE.Shape();
  s.moveTo(0,0); s.quadraticCurveTo(modern?1.5:1.7,0.25,modern?1.5:1.6,-1.6);
  s.quadraticCurveTo(1.45,-2.9,0.55,-3.1); s.lineTo(0,-2.7); s.quadraticCurveTo(-0.25,-1.2,0,0);
  const geo=new THREE.ExtrudeGeometry(s,{depth:0.2,bevelEnabled:true,bevelThickness:0.06,bevelSize:0.06,bevelSegments:2,steps:1});
  const m=new THREE.Mesh(geo,mats.rudder);
  m.geometry.translate(0,0,-0.1);
  return m;
}

function propeller(mats){
  const g=new THREE.Group();
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.42,1.1,14),mats.bronze);
  hub.rotation.z=Math.PI/2; g.add(hub);
  const cap=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.8,14),mats.bronze);
  cap.rotation.z=Math.PI/2; cap.position.x=-0.9; g.add(cap);
  for(let i=0;i<4;i++){
    const blade=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),mats.bronze);
    blade.scale.set(0.09,1.25,0.52);
    const holder=new THREE.Group(); holder.rotation.x=i*Math.PI/2+0.5;
    blade.position.y=1.15; blade.rotation.y=0.55;
    holder.add(blade); g.add(holder);
  }
  return g;
}

function container(mats,color,crushed=false){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new RoundedBoxGeometry(6.1,2.6,2.45,3,0.07),std({color,roughness:0.72,metalness:0.25}));
  if(crushed)body.scale.y=0.62;
  g.add(body);
  const frameMat=mats.steelDark;
  const L=3.05,H=crushed?0.85:1.3,W=1.24;
  for(const sx of[-1,1])for(const sz of[-1,1]) g.add(tubeBetween(new THREE.Vector3(sx*L,-H,sz*W),new THREE.Vector3(sx*L,H,sz*W),0.06,0.06,frameMat,6));
  for(const sy of[-1,1])for(const sz of[-1,1]) g.add(tubeBetween(new THREE.Vector3(-L,sy*H,sz*W),new THREE.Vector3(L,sy*H,sz*W),0.06,0.06,frameMat,6));
  // corrugation ribs (geometry, not texture)
  for(let i=-4;i<=4;i++){
    for(const sz of[-1,1]){
      const rib=new THREE.Mesh(new RoundedBoxGeometry(0.16,crushed?1.55:2.4,0.08,2,0.03),std({color:new THREE.Color(color).multiplyScalar(0.82),roughness:0.8,metalness:0.2}));
      rib.position.set(i*0.62,0,sz*(W+0.03)); g.add(rib);
    }
  }
  return g;
}

// ---------- ship assembly ----------
function buildSegment(cfg,t0,t1,kind,mats,refs){
  // kind: 'main' includes stern (t=0), 'fore' includes bow (t=1)
  const cx=lerp(-cfg.L/2,cfg.L/2,(t0+t1)/2);
  const group=new THREE.Group(); group.position.set(cx,0,0);
  const inner=new THREE.Group(); inner.position.x=-cx; group.add(inner);
  const brokenStart=kind==='fore', brokenEnd=kind==='main';
  const hullMat=std({vertexColors:true,roughness:cfg.old?0.9:0.62,metalness:cfg.old?0.02:0.38,side:THREE.DoubleSide,envMapIntensity:cfg.old?0.3:0.65});

  const hull=new THREE.Mesh(buildHullGeometry(cfg,t0,t1,brokenStart,brokenEnd),hullMat);
  inner.add(hull);

  // deck with holes near fracture
  const holes=[[brokenEnd?t1-0.03:t1+9,0.09,0.45],[t1-0.16,0.07,0.35]];
  const hatches=cfg.old?[]:[[0.36,0.44],[0.52,0.60]];
  const deck=new THREE.Mesh(buildDeckGeometry(cfg,t0,t1,brokenStart,brokenEnd,holes,hatches),std({vertexColors:true,roughness:cfg.old?0.92:0.75,metalness:cfg.old?0:0.25,side:THREE.DoubleSide}));
  inner.add(deck);

  // bulkheads just inside the break
  if(brokenEnd) inner.add(bulkhead(cfg,t1-0.035,false)).children;
  if(brokenStart){ const b=bulkhead(cfg,t0+0.045,true); inner.add(b); }
  if(kind==='main'&&t0===0){ const b=bulkhead(cfg,0.012,true); inner.add(b); }

  // torn rim at fracture
  const rimT=brokenEnd?t1:brokenStart?t0:null;
  if(rimT!==null){
    const pts=[]; for(let i=0;i<=20;i++)pts.push(sectionPoint(cfg,rimT,i/20));
    const rim=tubeAlong(pts,cfg.old?0.09:0.11,cfg.old?mats.splinter:mats.rustSteel,false,44);
    inner.add(rim);
  }

  // exposed ribs near break
  const ribMat=cfg.old?mats.ribWood:mats.steelDark;
  const ribTs=brokenEnd?[t1-0.02,t1-0.045,t1-0.075,t1-0.11]:[t0+0.02,t0+0.05,t0+0.085,t0+0.12];
  ribTs.forEach((tt,i)=>{ if(tt>t0&&tt<t1){ inner.add(ribAt(cfg,clamp(tt,t0+0.005,t1-0.005),ribMat,brokenEnd?1:-1,i===0?1:i===1?0.6:0)); }});

  // keel + wale strakes / rubbing strakes following the loft
  const keelPts=[]; for(let i=0;i<=14;i++){const t=lerp(t0,t1,i/14); keelPts.push(sectionPoint(cfg,t,0.5))}
  inner.add(tubeAlong(keelPts,cfg.old?0.17:0.15,cfg.old?mats.darkWood:mats.steelDark,false,40));
  const strakeUs=cfg.old?[0.16,0.30,0.70,0.84]:[0.34,0.66];
  for(const u of strakeUs){
    const pts=[]; for(let i=0;i<=16;i++){const t=lerp(t0,t1,i/16); const v=sectionPoint(cfg,t,u); v.z*=1.015; pts.push(v)}
    inner.add(tubeAlong(pts,cfg.old?0.065:0.09,cfg.old?mats.darkWood:mats.rustSteel,false,48));
  }
  // cap rails along sheer
  for(const u of[0,1]){
    const pts=[]; for(let i=0;i<=16;i++){const t=lerp(t0,t1,i/16); const v=sectionPoint(cfg,t,u); v.y+=0.03; pts.push(v)}
    inner.add(tubeAlong(pts,cfg.old?0.09:0.1,cfg.old?mats.darkWood:mats.steelDark,false,48));
  }

  // portholes (modern) / stern detail placed later
  if(!cfg.old){
    const glass=mats.glass, rimM=mats.steelLight;
    for(let t=0.07;t<0.96;t+=0.065){
      if(t<t0+0.01||t>t1-0.01)continue;
      if(brokenEnd&&t>t1-0.05)continue; if(brokenStart&&t<t0+0.05)continue;
      for(const u of[0.15,0.85]){
        const v=sectionPoint(cfg,t,u); const side=u<0.5?1:-1;
        const disc=new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.27,0.09,18),glass);
        disc.rotation.x=Math.PI/2; disc.position.set(v.x,v.y,v.z+side*0.05);
        const rim=new THREE.Mesh(new THREE.TorusGeometry(0.29,0.045,8,20),rimM);
        rim.position.set(v.x,v.y,v.z+side*0.1);
        inner.add(disc,rim);
      }
    }
  }

  // barnacles / rust tubercles clustered at the waterline (ocean) — instanced, smooth blobs
  if(cfg.env==='ocean'){
    const geo=new THREE.SphereGeometry(0.13,8,6);
    const inst=new THREE.InstancedMesh(geo,cfg.old?mats.barnacle:mats.rustSteel,90);
    const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
    const rng=mulberry32(cfg.seed*7+t0*1000);
    for(let i=0;i<90;i++){
      const t=lerp(t0,t1,rng()); const u=rng()<0.5?lerp(0.25,0.5,rng()):lerp(0.5,0.75,rng());
      const v=sectionPoint(cfg,t,u); v.z*=1.03;
      const s=0.5+rng()*1.3; sc.set(s,s*0.55,s);
      q.setFromAxisAngle(new THREE.Vector3(1,0,0),rng()*3);
      m4.compose(v,q,sc); inst.setMatrixAt(i,m4);
    }
    inner.add(inst);
  }

  // ---- era fittings ----
  if(cfg.old) buildOldFittings(cfg,t0,t1,kind,inner,mats,refs);
  else buildModernFittings(cfg,t0,t1,kind,inner,mats,refs);

  // rudder + (modern) propeller on stern segment
  if(kind==='main'){
    const p=profileAt(cfg,0.015);
    const r=rudder(cfg,mats,!cfg.old);
    r.position.set(-cfg.L/2-0.55,2.6,0); r.rotation.z=cfg.old?0.06:0.02;
    inner.add(r);
    inner.add(tubeBetween(new THREE.Vector3(-cfg.L/2+0.1,3.4,0),new THREE.Vector3(-cfg.L/2-0.35,3.1,0),0.12,0.1,mats.iron));
    if(!cfg.old){
      const prop=propeller(mats);
      prop.position.set(-cfg.L/2-1.35,1.75,0); inner.add(prop);
      inner.add(tubeBetween(new THREE.Vector3(-cfg.L/2+0.7,1.75,0),new THREE.Vector3(-cfg.L/2-0.5,1.75,0),0.17,0.14,mats.steelDark));
    }
  }
  return group;
}

function deckYAt(cfg,t){return profileAt(cfg,t).topY-0.1}
function xAt(cfg,t){return -cfg.L/2+t*cfg.L}

function buildOldFittings(cfg,t0,t1,kind,inner,mats,refs){
  const has=t=>(t>=t0&&t<=t1);
  // sterncastle (two rounded tiers, never a bare box)
  if(kind==='main'){
    const t=0.12, x=xAt(cfg,t), y=deckYAt(cfg,t);
    const tier1=new THREE.Mesh(new RoundedBoxGeometry(5.6,1.55,5.0,4,0.42),mats.woodMid);
    tier1.position.set(x,y+0.72,0); inner.add(tier1);
    const tier2=new THREE.Mesh(new RoundedBoxGeometry(3.9,1.35,4.1,4,0.4),mats.woodDark);
    tier2.position.set(x-0.55,y+2.05,0); inner.add(tier2);
    // stern windows facing aft
    for(const zz of[-1.25,0,1.25]){
      const win=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.1,18),mats.glassWarm);
      win.rotation.z=Math.PI/2; win.position.set(x-2.82,y+0.85,zz); inner.add(win);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(0.36,0.05,8,20),mats.darkWood);
      rim.rotation.y=Math.PI/2; rim.position.set(x-2.88,y+0.85,zz); inner.add(rim);
    }
    // stern lantern on a curved post
    const postPts=[new THREE.Vector3(x-2.2,y+2.7,0),new THREE.Vector3(x-2.75,y+3.15,0),new THREE.Vector3(x-3.05,y+3.3,0)];
    inner.add(tubeAlong(postPts,0.05,mats.iron,false,14));
    const lamp=new THREE.Group(); lamp.position.set(x-3.1,y+3.05,0);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.3,14,10),mats.glassWarm); bulb.scale.y=1.25; lamp.add(bulb);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(0.4,0.35,12),mats.iron); cap.position.y=0.48; lamp.add(cap);
    inner.add(lamp); refs.lanterns.push(lamp);
    // tattered ensign
    const pole=tubeBetween(new THREE.Vector3(x-2.1,y+2.6,0),new THREE.Vector3(x-3.6,y+4.6,0),0.045,0.03,mats.darkWood,8);
    inner.add(pole);
    const flagGeo=new THREE.PlaneGeometry(1.9,1.05,14,6);
    const flag=new THREE.Mesh(flagGeo,std({color:cfg.env==='ocean'?0x6e3a34:0x9a4438,roughness:0.95,side:THREE.DoubleSide}));
    flag.position.set(x-4.45,y+4.15,0); flag.rotation.z=-0.25;
    inner.add(flag); refs.flags.push({mesh:flag,base:flagGeo.attributes.position.array.slice(),phase:Math.random()*6});
    // helm wheel
    const wx=x+2.9, wy=deckYAt(cfg,0.24);
    inner.add(tubeBetween(new THREE.Vector3(wx,wy,0),new THREE.Vector3(wx-0.25,wy+1.15,0),0.14,0.11,mats.darkWood));
    const wheel=new THREE.Group(); wheel.position.set(wx-0.32,wy+1.35,0); wheel.rotation.y=Math.PI/2;
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.58,0.055,8,28),mats.woodMid));
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2;
      wheel.add(tubeBetween(new THREE.Vector3(0,0,0),new THREE.Vector3(Math.cos(a)*0.78,Math.sin(a)*0.78,0),0.035,0.03,mats.woodMid,6));
    }
    inner.add(wheel);
  }
  // foremast snapped, hanging over the break (main) / fore segment
  function mast(t,height,broken,fallenTo=null){
    const x=xAt(cfg,t), y=deckYAt(cfg,t);
    const base=new THREE.Vector3(x,y,0);
    if(fallenTo){
      const top=fallenTo.clone();
      inner.add(tubeBetween(base,top,0.21,0.11,mats.mastWood,12));
      // splinters at snapped end
      for(let i=0;i<5;i++){
        const tip=top.clone().add(new THREE.Vector3((hash1(i*3+t)-0.5)*0.7,0.35+hash1(i+t)*(fallenTo.y>3?0.5:0.1),(hash1(i*7+t)-0.5)*0.7));
        inner.add(tubeBetween(top,tip,0.05,0.008,mats.splinter,5));
      }
      return {base,top};
    }
    const top=new THREE.Vector3(x+ (broken?0.9:-0.2), y+height, broken?0.55:0);
    inner.add(tubeBetween(base,top,0.22,0.09,mats.mastWood,12));
    // wooldings (dark bands)
    for(const f of[0.3,0.62]){
      const p=base.clone().lerp(top,f);
      const band=new THREE.Mesh(new THREE.TorusGeometry(0.2-f*0.12,0.035,6,14),mats.iron);
      band.position.copy(p); band.rotation.x=Math.PI/2-0.15; inner.add(band);
    }
    if(broken) for(let i=0;i<5;i++){
      const tip=top.clone().add(new THREE.Vector3((hash1(i*5+t)-0.5)*0.8,0.3+hash1(i*2+t)*0.5,(hash1(i*9+t)-0.5)*0.8));
      inner.add(tubeBetween(top,tip,0.045,0.008,mats.splinter,5));
    }
    return {base,top};
  }
  function yard(at,len,tilt=0){
    const dir=new THREE.Vector3(0,Math.sin(tilt),1).normalize();
    inner.add(tubeBetween(at.clone().addScaledVector(dir,-len/2),at.clone().addScaledVector(dir,len/2),0.07,0.05,mats.mastWood,8));
  }
  function rig(from,to,sag=0.5){
    const mid=from.clone().lerp(to,0.5); mid.y-=sag;
    inner.add(tubeAlong([from,mid,to],0.022,mats.rope,false,16));
  }
  if(kind==='main'&&has(0.52)){
    const x=xAt(cfg,0.52), y=deckYAt(cfg,0.52);
    // mainmast snapped and fallen forward across the broken deck
    const top=new THREE.Vector3(x+6.5,y+2.4,1.6);
    const m=mast(0.52,7,false,top);
    yard(new THREE.Vector3(x+3.4,y+1.75,0.8),4.6,0.35);
    rig(m.top,new THREE.Vector3(xAt(cfg,0.3),deckYAt(cfg,0.3)+0.3,profileAt(cfg,0.3).halfB*0.9),0.7);
    rig(m.top,new THREE.Vector3(x+1.2,y+0.4,-profileAt(cfg,0.52).halfB*0.85),0.8);
    // second mast stump aft
    mast(0.34,4.4,true);
  }
  if(kind==='fore'&&has(0.84)){
    const m=mast(0.84,6.2,true);
    yard(new THREE.Vector3(m.top.x-0.4,m.top.y-1.6,0.3),4.2,-0.5);
    yard(new THREE.Vector3(m.top.x-0.2,m.top.y-2.9,0.2),3.4,0.9);
    const bowTop=sectionPoint(cfg,0.99,0.5); bowTop.y+=0.6;
    rig(m.top,bowTop.clone().add(new THREE.Vector3(0,0.5,0)),0.45);
    rig(m.top,sectionPoint(cfg,0.86,0).add(new THREE.Vector3(0,0.2,0)),0.5);
    rig(m.top,sectionPoint(cfg,0.86,1).add(new THREE.Vector3(0,0.2,0)),0.5);
    // bowsprit snapped
    const bp0=sectionPoint(cfg,0.97,0.5); bp0.y+=0.4;
    inner.add(tubeBetween(bp0,bp0.clone().add(new THREE.Vector3(3.4,1.5,0.7)),0.09,0.04,mats.mastWood,8));
    // anchor hung at bow (starboard)
    const anch=buildAnchor(cfg,mats,1.15);
    const ap=sectionPoint(cfg,0.93,0.12);
    anch.position.set(ap.x,ap.y-0.4,ap.z+0.55); anch.rotation.set(0.2,Math.PI/2+0.3,0.22);
    inner.add(anch);
    const hawse=sectionPoint(cfg,0.95,0.06);
    inner.add(tubeAlong([new THREE.Vector3(anch.position.x,anch.position.y+2.1,anch.position.z),new THREE.Vector3((anch.position.x+hawse.x)/2,anch.position.y+1.4,anch.position.z+0.3),hawse.clone().add(new THREE.Vector3(0,0.25,0))],0.045,mats.iron,false,14));
    // upturned ship's boat on the fore deck
    const boat=new THREE.Group();
    const hullB=new THREE.Mesh(new THREE.SphereGeometry(1,18,12,0,Math.PI*2,Math.PI*0.45,Math.PI*0.55),mats.woodMid);
    hullB.scale.set(2.5,0.85,0.78); hullB.rotation.x=Math.PI; boat.add(hullB);
    const bx=xAt(cfg,0.8);
    boat.position.set(bx,deckYAt(cfg,0.8)+0.75,0); boat.rotation.y=0.22;
    inner.add(boat);
  }
  // cannons along the deck + shot + barrels (old ships)
  if(kind==='main'){
    for(const tt of[0.3,0.4,0.47]){
      if(!has(tt))continue;
      for(const side of[-1,1]){
        const p=profileAt(cfg,tt);
        const can=cannon(mats);
        can.position.set(xAt(cfg,tt),deckYAt(cfg,tt)+0.05,side*p.halfB*0.68);
        can.rotation.y=side<0?Math.PI:0;
        if(side<0&&tt===0.4){can.rotation.z=0.5; can.position.y-=0.15;}
        inner.add(can);
      }
      // cannonball pyramid
      const bp=profileAt(cfg,tt);
      const pile=new THREE.Group(); pile.position.set(xAt(cfg,tt)+0.9,deckYAt(cfg,tt)+0.16,-bp.halfB*0.4);
      let balls=[[0,0],[-0.34,0],[0.34,0],[0,-0.3],[0,0.3],[-0.17,0.15],[0.17,-0.15]];
      balls.forEach((b,i)=>{const s=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),mats.iron); s.position.set(b[0],0,b[1]); pile.add(s);});
      const topB=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),mats.iron); topB.position.y=0.26; pile.add(topB);
      inner.add(pile);
    }
    // barrels cluster near sterncastle + toppled pair
    const bx=xAt(cfg,0.24);
    [[bx,0,0],[bx+0.85,0,0.3],[bx+0.4,0,-0.55]].forEach((b,i)=>{
      const bar=barrel(mats,0.95); bar.position.set(b[0],deckYAt(cfg,0.24)+0.05,b[2]); inner.add(bar);
    });
    const fallen=barrel(mats,0.95); fallen.rotation.z=Math.PI/2-0.12; fallen.rotation.y=0.8;
    fallen.position.set(bx+2.4,deckYAt(cfg,0.24)+0.42,1.1); inner.add(fallen);
    // coiled rope
    for(let i=0;i<3;i++){
      const coil=new THREE.Mesh(new THREE.TorusGeometry(0.55-i*0.1,0.07,8,22),mats.rope);
      coil.rotation.x=Math.PI/2; coil.position.set(xAt(cfg,0.36),deckYAt(cfg,0.36)+0.1+i*0.1,1.2); inner.add(coil);
    }
    // crates (rounded, strapped)
    for(const [tt,zz,ry] of [[0.27,-1.4,0.4],[0.27,-1.35,0.9]]){
      const crate=new THREE.Mesh(new RoundedBoxGeometry(1.15,1.0,1.15,3,0.07),mats.woodMid);
      crate.position.set(xAt(cfg,tt),deckYAt(cfg,tt)+0.55,zz); crate.rotation.y=ry; inner.add(crate);
      const strap=new THREE.Mesh(new THREE.TorusGeometry(0.78,0.035,6,4),mats.iron);
      strap.position.copy(crate.position); strap.rotation.set(Math.PI/2,0,ry+Math.PI/4); strap.scale.set(1,1,0.72); inner.add(strap);
    }
  }
}

function buildModernFittings(cfg,t0,t1,kind,inner,mats,refs){
  const x=t=>xAt(cfg,t), dy=t=>deckYAt(cfg,t);
  if(kind==='main'){
    // aft deckhouse + bridge — roundeds with a curved glass band
    const bx=x(0.2), by=dy(0.2);
    const house=new THREE.Mesh(new RoundedBoxGeometry(6.4,2.3,7.6,4,0.5),mats.steelLight);
    house.position.set(bx,by+1.1,0); inner.add(house);
    const bridge=new THREE.Mesh(new RoundedBoxGeometry(4.6,2.1,8.8,4,0.55),mats.steelLight);
    bridge.position.set(bx-0.2,by+3.2,0); inner.add(bridge);
    const glassBand=new THREE.Mesh(new RoundedBoxGeometry(4.75,0.95,8.95,4,0.42),mats.glass);
    glassBand.position.set(bx-0.2,by+3.55,0); inner.add(glassBand);
    // bridge wings with angled supports
    for(const side of[-1,1]){
      const wing=new THREE.Mesh(new RoundedBoxGeometry(3.4,0.18,1.5,3,0.08),mats.steelDark);
      wing.position.set(bx-0.2,by+2.35,side*5.1); inner.add(wing);
      inner.add(tubeBetween(new THREE.Vector3(bx-0.2,by+2.3,side*5.5),new THREE.Vector3(bx-0.2,by+1.1,side*4.2),0.07,0.07,mats.steelDark,8));
    }
    const roof=new THREE.Mesh(new RoundedBoxGeometry(4.9,0.22,9.0,3,0.1),mats.steelDark);
    roof.position.set(bx-0.2,by+4.35,0); inner.add(roof);
    // funnel — elliptical tapered stack with black top
    const fx=x(0.085), fy=dy(0.085);
    const funnel=new THREE.Group();
    const stack=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.38,3.2,22),mats.funnel);
    stack.scale.z=0.68; funnel.add(stack);
    const ftop=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.18,0.75,22),mats.iron);
    ftop.scale.z=0.68; ftop.position.y=1.35; funnel.add(ftop);
    funnel.position.set(fx,fy+3.35,0); inner.add(funnel);
    // mast on bridge roof + rotating radar + dome
    const mx=bx+0.9;
    inner.add(tubeBetween(new THREE.Vector3(mx,by+4.4,0),new THREE.Vector3(mx,by+7.6,0),0.11,0.06,mats.steelDark,10));
    inner.add(tubeBetween(new THREE.Vector3(mx,by+6.9,-1.5),new THREE.Vector3(mx,by+6.9,1.5),0.045,0.045,mats.steelDark,8));
    const radarPed=tubeBetween(new THREE.Vector3(mx-0.4,by+4.4,1.4),new THREE.Vector3(mx-0.4,by+5.2,1.4),0.09,0.09,mats.steelLight,8);
    inner.add(radarPed);
    const radar=new THREE.Group(); radar.position.set(mx-0.4,by+5.3,1.4);
    const bar=new THREE.Mesh(new RoundedBoxGeometry(2.1,0.13,0.4,2,0.05),mats.steelLight); radar.add(bar);
    inner.add(radar); refs.radar=radar;
    const dome=new THREE.Mesh(new THREE.SphereGeometry(0.62,16,12),mats.whitePaint);
    dome.position.set(mx-0.4,by+5.0,-1.5); inner.add(dome);
    inner.add(tubeBetween(new THREE.Vector3(mx-0.4,by+4.4,-1.5),new THREE.Vector3(mx-0.4,by+4.7,-1.5),0.09,0.09,mats.steelLight,8));
    // lifeboat on davits (one side) + orange capsule hull
    for(const side of[1]){
      const davitPts=[new THREE.Vector3(bx+1.8,by+2.2,side*4.2),new THREE.Vector3(bx+1.8,by+4.3,side*5.3),new THREE.Vector3(bx-1.8,by+4.3,side*5.3),new THREE.Vector3(bx-1.8,by+2.2,side*4.2)];
      inner.add(tubeAlong(davitPts,0.07,mats.steelDark,false,20));
      const boat=new THREE.Mesh(new THREE.CapsuleGeometry(0.72,2.5,6,14),mats.lifeboat);
      boat.rotation.z=Math.PI/2; boat.scale.set(1,1,0.82);
      boat.position.set(bx,by+3.15,side*5.15); boat.rotation.x=0.1;
      inner.add(boat);
    }
    // containers aft of the break, stacked
    const contColors=[0x4a7a8a,0xa8673a,0x5a6e5e,0x707880];
    const cpos=[[x(0.34),dy(0.34)+1.35,-1.3,0.03],[x(0.34),dy(0.34)+1.35,1.3,-0.02],[x(0.34),dy(0.34)+3.95,-0.6,0.12]];
    cpos.forEach((cp,i)=>{
      const c=container(mats,contColors[i%4],i===2);
      c.position.set(cp[0],cp[1],cp[2]); c.rotation.y=cp[3]; inner.add(c);
    });
    // deck winch + bollards aft
    const winch=new THREE.Group(); winch.position.set(x(0.1),dy(0.1)+0.55,0);
    const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,1.6,16),mats.rustSteel); drum.rotation.x=Math.PI/2; winch.add(drum);
    for(const sz of[-1,1]){const fl=new THREE.Mesh(new THREE.CylinderGeometry(0.72,0.72,0.12,16),mats.steelDark); fl.rotation.x=Math.PI/2; fl.position.z=sz*0.85; winch.add(fl);}
    inner.add(winch);
  }
  if(kind==='fore'){
    // bulbous bow — smooth ellipsoid, steel ships have these
    const bowP=profileAt(cfg,0.965);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),mats.oxide);
    bulb.scale.set(2.3,1.05,0.95); bulb.position.set(bowP.x-0.4,1.7,0); inner.add(bulb);
    // foredeck winches, bollards, remaining container
    const contColors=[0x7a8a7a,0xa85a3a];
    const c1=container(mats,contColors[0]); c1.position.set(x(0.78),dy(0.78)+1.35,-1.1); c1.rotation.y=0.05; inner.add(c1);
    const c2=container(mats,contColors[1],true); c2.position.set(x(0.66),dy(0.66)+1.0,1.5); c2.rotation.set(0.15,0.5,0.1); inner.add(c2);
    for(const tt of[0.88,0.94]){
      const wx=x(tt), wy=dy(tt), p=profileAt(cfg,tt);
      const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,1.5,14),mats.rustSteel);
      drum.rotation.x=Math.PI/2; drum.position.set(wx,wy+0.5,0); inner.add(drum);
      for(const sz of[-0.8,0.8]){
        const bol=new THREE.Group(); bol.position.set(wx+0.7,wy,sz*p.halfB*0.75);
        for(const ox of[-0.22,0.22]){
          const post=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.16,0.75,10),mats.steelDark);
          post.position.set(ox,0.37,0); bol.add(post);
          const capS=new THREE.Mesh(new THREE.SphereGeometry(0.15,10,8),mats.steelDark); capS.position.set(ox,0.75,0); bol.add(capS);
        }
        inner.add(bol);
      }
    }
    // anchor windlass + stockless anchor at bow
    const wl=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,1.7,14),mats.steelDark);
    wl.rotation.x=Math.PI/2; wl.position.set(x(0.9),dy(0.9)+0.6,0); inner.add(wl);
  }
  // hatch coamings on modern deck (rounded-rect tube rims over dark openings)
  if(!cfg.old){
    for(const hz of [[0.36,0.44],[0.52,0.60]]){
      if(hz[0]<t0||hz[1]>t1)continue;
      const tm=(hz[0]+hz[1])/2, hx=x(tm), hy=dy(tm)+0.05, p=profileAt(cfg,tm);
      const hw=p.halfB*0.62, hl=(hz[1]-hz[0])*cfg.L/2-0.3, r=Math.min(0.7,hw*0.5);
      const pts=[];
      const corners=[[hl-r,-hw],[ -hl+r,-hw],[-hl,-hw+r],[-hl,hw-r],[-hl+r,hw],[hl-r,hw],[hl,hw-r],[hl,-hw+r]];
      // rounded rect path in XZ
      const path=[];
      const seg=(sx,sz)=>new THREE.Vector3(hx+sx,hy,sz);
      path.push(seg(hl-r,-hw),seg(-hl+r,-hw),seg(-hl,-hw+r*0.4),seg(-hl,hw-r*0.4),seg(-hl+r,hw),seg(hl-r,hw),seg(hl,hw-r*0.4),seg(hl,-hw+r*0.4));
      inner.add(tubeAlong(path,0.09,mats.rustSteel,true,36));
      const dark=new THREE.Mesh(new THREE.PlaneGeometry(hl*2,hw*2),std({color:0x10131a,roughness:1}));
      dark.rotation.x=-Math.PI/2; dark.position.set(hx,hy-0.85,0); inner.add(dark);
      // torn hatch cover leaning
      const cover=new THREE.Mesh(new RoundedBoxGeometry(hl*2-0.4,0.18,hw*2-0.4,2,0.06),mats.steelDark);
      cover.position.set(hx+hl*0.7,hy+0.7,hw*0.8); cover.rotation.set(0.5,0.3,0.9); inner.add(cover);
    }
  }
}

function buildShip(cfg){
  const ship=new THREE.Group(); ship.name='FrontierShipwreck';
  const refs={flags:[],lanterns:[],radar:null};
  const mats={
    iron:std({color:0x2e3234,roughness:0.55,metalness:0.75,envMapIntensity:0.8}),
    steelDark:std({color:0x3a4148,roughness:0.6,metalness:0.65,envMapIntensity:0.7}),
    steelLight:std({color:0x9aa4a0,roughness:0.55,metalness:0.35,envMapIntensity:0.7}),
    rustSteel:std({color:0x7a4630,roughness:0.85,metalness:0.25}),
    oxide:std({color:0x6e3a2c,roughness:0.8,metalness:0.2}),
    bronze:std({color:0x8a6f3a,roughness:0.35,metalness:0.9,envMapIntensity:1.0}),
    glass:std({color:0x14202a,roughness:0.12,metalness:0.4,envMapIntensity:1.4}),
    glassWarm:std({color:0x3a2c14,roughness:0.25,metalness:0.2,envMapIntensity:1.1,emissive:0x442a08,emissiveIntensity:0.55}),
    darkWood:std({color:0x4a3823,roughness:0.92}),
    woodMid:std({color:0x6b4e2e,roughness:0.9}),
    woodDark:std({color:0x54402a,roughness:0.92}),
    mastWood:std({color:0x7a5f3c,roughness:0.88}),
    splinter:std({color:0xb08c5e,roughness:0.95}),
    ribWood:std({color:0x5d4630,roughness:0.92}),
    rope:std({color:0x8a7a58,roughness:1}),
    whitePaint:std({color:0xd8dcd6,roughness:0.5,metalness:0.1}),
    funnel:std({color:0x2e6b72,roughness:0.6,metalness:0.3}),
    lifeboat:std({color:0xc8642e,roughness:0.55,metalness:0.05}),
    barnacle:std({color:0x9a968a,roughness:0.95}),
    rudder:std({color:cfg.old?0x4f3a24:0x5d3327,roughness:0.75,metalness:cfg.old?0.02:0.3,side:THREE.DoubleSide}),
  };
  const hullMatShared=std({vertexColors:true,roughness:cfg.old?0.9:0.62,metalness:cfg.old?0.02:0.38,side:THREE.DoubleSide,envMapIntensity:0.5});

  const split=cfg.split;
  const main=buildSegment(cfg,0,split,'main',mats,refs);
  const fore=buildSegment(cfg,split,1,'fore',mats,refs);
  const mt=cfg.mainT, ft=cfg.foreT;
  main.position.x=cxOf(cfg,0,split)+mt.off[0]; main.position.y=mt.off[1]; main.position.z=mt.off[2];
  main.rotation.set(mt.rot[0],mt.rot[1],mt.rot[2]);
  fore.position.x=cxOf(cfg,split,1)+ft.off[0]; fore.position.y=ft.off[1]; fore.position.z=ft.off[2];
  fore.rotation.set(ft.rot[0],ft.rot[1],ft.rot[2]);
  main.rotation.order='YXZ'; fore.rotation.order='YXZ';
  ship.add(main,fore);

  // ---- debris field in ship space (not parented to rolling segments) ----
  ship.userData.mats=mats;
  const debris=new THREE.Group(); ship.add(debris);
  // curved hull shards leaning near the break
  const shard1=buildShard(cfg,split-0.13,split-0.02,0.06,0.42,hullMatShared);
  shard1.position.set(xAt(cfg,split)+1.2,-0.4,3.4); shard1.rotation.set(1.15,0.4,0.5); debris.add(shard1);
  const shard2=buildShard(cfg,split+0.03,split+0.15,0.58,0.95,hullMatShared);
  shard2.position.set(xAt(cfg,split)-2.2,-0.7,-3.8); shard2.rotation.set(-0.7,2.4,1.2); debris.add(shard2);
  // scattered planks / steel plates on the ground
  const rng=mulberry32(cfg.seed*13+5);
  for(let i=0;i<(cfg.old?26:14);i++){
    const plank=new THREE.Mesh(new RoundedBoxGeometry(1.8+rng()*1.6,0.08,0.3,2,0.03),cfg.old?mats.woodMid:mats.rustSteel);
    const nearBreak=rng()<0.6;
    plank.position.set(nearBreak?xAt(cfg,split)+(rng()-0.5)*16:(rng()-0.5)*26, cfg.env==='desert'?-1.55:0.35+rng()*0.3, (rng()-0.5)*15+(nearBreak?0:3));
    plank.rotation.set((rng()-0.5)*0.4,rng()*Math.PI,(rng()-0.5)*0.3);
    debris.add(plank);
  }
  if(cfg.old){
    // fallen topmast section on the ground
    const fm=tubeBetween(new THREE.Vector3(xAt(cfg,split)-2,0.9,4.5),new THREE.Vector3(xAt(cfg,split)+5.5,0.55,-3.5),0.14,0.06,mats.mastWood,10);
    debris.add(fm);
    for(let i=0;i<3;i++){
      const b=barrel(mats,0.95);
      b.position.set(xAt(cfg,split)+(rng()-0.5)*10,(cfg.env==='desert'?-1.5:0.4)+0.4,(rng()-0.5)*9);
      b.rotation.set(Math.PI/2,0,rng()*3); debris.add(b);
    }
  }else{
    // spilled containers between the halves
    const cols=[0xa85a3a,0x4a7a8a,0x707880];
    cols.forEach((cc,i)=>{
      const c=container(mats,cc,i===1);
      c.position.set(xAt(cfg,split)+(i-1)*3.2,(cfg.env==='desert'?-0.4:1.7), (i-1)*4.2);
      c.rotation.set(i===1?0.4:0.05,i*0.8,i===1?0.3:0.03);
      debris.add(c);
    });
  }
  ship.position.y=cfg.env==='desert'?-0.35:0.15;
  shadowed(ship);
  return {group:ship,refs,mats};
}
function cxOf(cfg,t0,t1){return lerp(-cfg.L/2,cfg.L/2,(t0+t1)/2)}

// ---------- environments ----------
function displacedRock(rng,rad,mat,squash=0.7){
  const geo=new THREE.IcosahedronGeometry(rad,2);
  const p=geo.attributes.position; const v=new THREE.Vector3();
  const seed=rng()*100;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    const n=1+noise2(v.x*1.4+seed,v.z*1.4+seed*2)*0.38+(hash1(i*1.7+seed)-0.5)*0.16;
    v.multiplyScalar(n); v.y*=squash;
    p.setXYZ(i,v.x,v.y,v.z);
  }
  geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat); m.material.flatShading=true;
  return m;
}

function buildEnvironment(cfg){
  const envG=new THREE.Group(); const refs={kelp:[],fish:[],bubbles:[],particles:null};
  const rng=mulberry32(cfg.seed*31+7);
  const desert=cfg.env==='desert';

  // ground — smooth displaced plane, flattened beneath the wreck
  const SIZE=desert?340:260, SEG=150;
  const gGeo=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG); gGeo.rotateX(-Math.PI/2);
  const gp=gGeo.attributes.position; const gCol=[];
  const cSand=new THREE.Color(desert?0xd9b47e:0x8fa08e), cSand2=new THREE.Color(desert?0xb9905e:0x5f7a72), cWet=new THREE.Color(desert?0x9a7a52:0x44655a);
  const cc=new THREE.Color();
  for(let i=0;i<gp.count;i++){
    const x=gp.getX(i), z=gp.getZ(i);
    const dCtr=Math.hypot(x*0.72,z*1.35);
    const flat=sstep(17,48,dCtr);
    let h=noise2(x*0.045,z*0.045)*(desert?7.5:2.6)*flat + noise2(x*0.22,z*0.22)*0.5*flat;
    if(desert) h+=Math.sin(x*0.75+z*0.4)*0.06*(0.3+flat);
    else h+=Math.sin(x*1.15+Math.sin(z*0.6)*1.6)*0.16; // sand ripples
    h+=noise2(x*0.9,z*0.9)*0.06;
    gp.setY(i,h- (desert?0.15:0.1));
    const m=clamp(0.5+noise2(x*0.14+9,z*0.14)*0.6,0,1);
    cc.copy(cSand).lerp(cSand2,m);
    if(!desert) cc.lerp(cWet,sstep(0.55,0.9,noise2(x*0.3,z*0.3+5))*0.6);
    gCol.push(cc.r,cc.g,cc.b);
  }
  gGeo.setAttribute('color',new THREE.Float32BufferAttribute(gCol,3));
  gGeo.computeVertexNormals();
  const ground=new THREE.Mesh(gGeo,std({vertexColors:true,roughness:desert?1:0.95,envMapIntensity:0.25}));
  ground.receiveShadow=true; envG.add(ground);

  const rockMat=std({color:desert?0x8a7a66:0x5d6e66,roughness:0.95,flatShading:true});
  const rockMat2=std({color:desert?0x776653:0x4d5f58,roughness:0.95,flatShading:true});

  if(desert){
    // sand drifts rewritten as smooth squashed mounds banked against & inside the hull
    const driftMat=std({color:0xd3ac74,roughness:1});
    const driftSpots=[[8,3.6,1.2,7,1.6],[ -4,4.2,1.0,9,2.0],[2,0,0.55,5.5,1.1],[13,-3.8,0.9,7,1.5],[-11,3.8,0.8,6,1.3],[4,-1.5,0.8,4.5,1.0]];
    for(const d of driftSpots){
      const mound=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),driftMat);
      mound.scale.set(d[3],d[4],d[3]*0.62);
      mound.position.set(d[0],-0.9,d[1]); mound.rotation.y=rng()*3;
      mound.receiveShadow=true; mound.castShadow=true; envG.add(mound);
    }
    // distant dune silhouettes + rocks + dead shrubs
    for(let i=0;i<14;i++){
      const a=rng()*Math.PI*2, r=55+rng()*90;
      const dune=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),driftMat);
      dune.scale.set(22+rng()*26,4+rng()*5,10+rng()*8);
      dune.position.set(Math.cos(a)*r,-1.2,Math.sin(a)*r); dune.rotation.y=rng()*3;
      envG.add(dune);
    }
    for(let i=0;i<16;i++){
      const a=rng()*Math.PI*2, r=20+rng()*46;
      const rock=displacedRock(rng,0.7+rng()*2.2,rng()<0.5?rockMat:rockMat2,0.55);
      rock.position.set(Math.cos(a)*r,0.1,Math.sin(a)*r); rock.rotation.set(rng()*3,rng()*3,rng()*3);
      rock.castShadow=rock.receiveShadow=true; envG.add(rock);
    }
    const shrubMat=std({color:0x6e5c3e,roughness:1});
    for(let i=0;i<7;i++){
      const shrub=new THREE.Group();
      const a=rng()*Math.PI*2, r=24+rng()*30;
      shrub.position.set(Math.cos(a)*r,0.2,Math.sin(a)*r);
      for(let b=0;b<7;b++){
        const from=new THREE.Vector3(0,0,0);
        const to=new THREE.Vector3((rng()-0.5)*1.6,0.7+rng()*0.9,(rng()-0.5)*1.6);
        shrub.add(tubeBetween(from,to,0.05,0.015,shrubMat,6));
      }
      envG.add(shrub);
    }
    // sculpted flat-bottom clouds (flattened sphere clusters)
    const cloudMat=std({color:0xffffff,roughness:1,transparent:true,opacity:0.92});
    for(let i=0;i<5;i++){
      const cloud=new THREE.Group();
      const n=4+Math.floor(rng()*3);
      for(let j=0;j<n;j++){
        const puff=new THREE.Mesh(new THREE.SphereGeometry(3+rng()*4,14,10),cloudMat);
        puff.scale.y=0.38; puff.position.set(j*3.4-n*1.7,(rng()-0.5)*1.2,(rng()-0.5)*3);
        cloud.add(puff);
      }
      cloud.position.set((rng()-0.5)*260,52+rng()*26,(rng()-0.5)*260);
      envG.add(cloud);
    }
    // sun disc + halo (plain geometry, no image)
    const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(11,32),new THREE.MeshBasicMaterial({color:0xfff3cf,fog:false}));
    sunDisc.position.set(210,190,120); sunDisc.lookAt(0,0,0); envG.add(sunDisc);
    const halo=new THREE.Mesh(new THREE.CircleGeometry(26,32),new THREE.MeshBasicMaterial({color:0xffdf9e,transparent:true,opacity:0.28,fog:false,depthWrite:false}));
    halo.position.copy(sunDisc.position).multiplyScalar(1.001); halo.lookAt(0,0,0); envG.add(halo);
  }else{
    // ---- underwater dressing ----
    // rocks + coral + kelp + starfish
    const coralMats=[std({color:0xc46a3a,roughness:0.9}),std({color:0x8a5aa8,roughness:0.9}),std({color:0x3f9a8a,roughness:0.9}),std({color:0xc9a44a,roughness:0.9})];
    function coralBranch(group,origin,dir,len,rad,depth,mat){
      const end=origin.clone().addScaledVector(dir,len);
      group.add(tubeBetween(origin,end,rad,rad*0.62,mat,7));
      if(depth<=0)return;
      const n=2+(rng()<0.4?1:0);
      for(let i=0;i<n;i++){
        const nd=dir.clone().add(new THREE.Vector3((rng()-0.5)*1.3,rng()*0.55,(rng()-0.5)*1.3)).normalize();
        coralBranch(group,end,nd,len*0.72,rad*0.68,depth-1,mat);
      }
    }
    const kelpMat=std({color:0x3f7a3e,roughness:0.9,side:THREE.DoubleSide});
    const kelpMat2=std({color:0x5d8a44,roughness:0.9,side:THREE.DoubleSide});
    for(let i=0;i<20;i++){
      const a=rng()*Math.PI*2, r=13+rng()*38;
      const x=Math.cos(a)*r, z=Math.sin(a)*r;
      if(Math.abs(x)<19&&Math.abs(z)<8)continue;
      const rock=displacedRock(rng,1+rng()*3,rng()<0.5?rockMat:rockMat2,0.6);
      rock.position.set(x,0.2,z); rock.rotation.set(rng()*3,rng()*3,rng()*3);
      rock.castShadow=rock.receiveShadow=true; envG.add(rock);
      if(rng()<0.75){
        const cg=new THREE.Group(); cg.position.set(x,0.8,z);
        coralBranch(cg,new THREE.Vector3(0,0,0),new THREE.Vector3((rng()-0.5)*0.6,1,(rng()-0.5)*0.6).normalize(),0.9+rng()*0.6,0.11,3,coralMats[Math.floor(rng()*4)]);
        envG.add(cg);
      }
      if(rng()<0.6){
        const kelp=new THREE.Group(); kelp.position.set(x+(rng()-0.5)*3,0,z+(rng()-0.5)*3);
        const blades=3+Math.floor(rng()*3);
        for(let b=0;b<blades;b++){
          const h=2.4+rng()*2.6;
          const blade=new THREE.Mesh(new THREE.ConeGeometry(0.14,h,6),rng()<0.5?kelpMat:kelpMat2);
          blade.scale.z=0.32; blade.position.set((rng()-0.5)*0.9,h/2,(rng()-0.5)*0.9);
          blade.rotation.z=(rng()-0.5)*0.35;
          kelp.add(blade);
        }
        envG.add(kelp); refs.kelp.push({group:kelp,phase:rng()*6});
      }
      if(rng()<0.4){
        // starfish: flattened centre + five tapered arms
        const star=new THREE.Group(); star.position.set(x+1,0.35,z+1); star.rotation.y=rng()*3;
        const sm=std({color:0xc46a3a,roughness:0.9});
        const cen=new THREE.Mesh(new THREE.SphereGeometry(0.22,10,8),sm); cen.scale.y=0.45; star.add(cen);
        for(let s=0;s<5;s++){
          const arm=new THREE.Mesh(new THREE.ConeGeometry(0.14,0.62,7),sm);
          const aa=s/5*Math.PI*2;
          arm.position.set(Math.cos(aa)*0.34,0,Math.sin(aa)*0.34);
          arm.rotation.set(Math.sin(aa)*Math.PI/2.2,0,-Math.cos(aa)*Math.PI/2.2);
          arm.scale.y=1; star.add(arm);
        }
        envG.add(star);
      }
    }
    // coral sprouting on the wreck itself (ship space)
    const wreckCoral=new THREE.Group();
    const breakX=lerp(-cfg.L/2,cfg.L/2,cfg.split);
    for(let i=0;i<6;i++){
      const cg=new THREE.Group();
      const onHull=rng()<0.6;
      cg.position.set(onHull?breakX+(rng()-0.5)*14:(rng()-0.5)*30, onHull?3.2+rng()*2.4:0.5, onHull?(rng()<0.5?-1:1)*(2.5+rng()*2):(rng()-0.5)*12);
      coralBranch(cg,new THREE.Vector3(0,0,0),new THREE.Vector3((rng()-0.5)*0.7,1,(rng()-0.5)*0.7).normalize(),0.6+rng()*0.5,0.09,3,coralMats[Math.floor(rng()*4)]);
      wreckCoral.add(cg);
    }
    envG.add(wreckCoral);

    // god rays — slanted additive cones
    const rayMat=new THREE.MeshBasicMaterial({color:0x9fd8e8,transparent:true,opacity:0.055,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
    for(let i=0;i<7;i++){
      const ray=new THREE.Mesh(new THREE.CylinderGeometry(1.2+rng()*2,4+rng()*4,55,14,1,true),rayMat);
      ray.position.set((rng()-0.5)*70,24,(rng()-0.5)*60);
      ray.rotation.z=0.34; ray.rotation.x=(rng()-0.5)*0.2;
      envG.add(ray);
    }
    // marine snow
    const N=850, pArr=new Float32Array(N*3);
    for(let i=0;i<N;i++){pArr[i*3]=(rng()-0.5)*150; pArr[i*3+1]=rng()*38; pArr[i*3+2]=(rng()-0.5)*150;}
    const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position',new THREE.BufferAttribute(pArr,3));
    const points=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xdfeee8,size:0.22,transparent:true,opacity:0.55,depthWrite:false}));
    envG.add(points); refs.particles=points;
    // rising bubbles near the break
    const bubMat=std({color:0xcfe8f0,roughness:0.1,metalness:0,transparent:true,opacity:0.4,envMapIntensity:1.6});
    for(let i=0;i<26;i++){
      const b=new THREE.Mesh(new THREE.SphereGeometry(0.06+rng()*0.14,8,6),bubMat);
      b.position.set(breakX+(rng()-0.5)*6,rng()*14,(rng()-0.5)*7);
      b.userData.speed=0.8+rng()*1.6; envG.add(b); refs.bubbles.push(b);
    }
    // a quiet school of fish circling the wreck
    const fishMat=std({color:0x8fb4b8,roughness:0.45,metalness:0.45,envMapIntensity:0.9});
    for(let i=0;i<22;i++){
      const f=new THREE.Group();
      const body=new THREE.Mesh(new THREE.SphereGeometry(0.5,10,8),fishMat);
      body.scale.set(1.25,0.5,0.24); f.add(body);
      const tail=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.55,6),fishMat);
      tail.scale.z=0.18; tail.rotation.z=Math.PI/2; tail.position.x=-0.78; f.add(tail);
      const fin=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.4,5),fishMat);
      fin.scale.z=0.2; fin.position.set(0,0.3,0); f.add(fin);
      f.userData={r:13+rng()*11,h:4.5+rng()*6,speed:(0.05+rng()*0.05)*(rng()<0.85?1:-1),ph:rng()*Math.PI*2,hh:rng()*1.6};
      envG.add(f); refs.fish.push(f);
    }
  }
  return {group:envG,refs};
}

// ---------- variants ----------
const VARIANTS={
  desertOld:{label:'Desert — Old Wooden Ship',era:'old',env:'desert',seed:11,split:0.74,
    desc:'A sun-bleached wooden brig, snapped amidships and half-swallowed by dunes. Splintered frames spill from the torn hull, a fallen mainmast lies across the broken deck, and her bow section has slewed sideways into the sand.',
    mainT:{off:[0,-0.3,0],rot:[0.20,0,0.055]}, foreT:{off:[2.6,-1.35,3.1],rot:[0.38,-0.55,-0.14]}},
  desertModern:{label:'Desert — Modern Steel Ship',era:'modern',env:'desert',seed:23,split:0.68,
    desc:'A rust-streaked container ship driven ashore in a sandstorm age ago. The bow has broken away and rolled onto its side, containers spilled across the dunes, bridge glass long gone to glare and grit.',
    mainT:{off:[0,-0.35,0],rot:[-0.15,0,0.03]}, foreT:{off:[3.2,-0.7,3.6],rot:[1.08,0.65,0.12]}},
  oceanOld:{label:'Under the Ocean — Old Wooden Ship',era:'old',env:'ocean',seed:37,split:0.56,
    desc:'The brig found her real grave at 30 metres. Algae and barnacles fur the timbers, coral branches from the torn frames, kelp sways on the fallen spars and a slow school of fish patrols the break.',
    mainT:{off:[0,0,0],rot:[0.30,0,0.04]}, foreT:{off:[1.8,-0.5,2.4],rot:[0.88,-0.38,-0.1]}},
  oceanModern:{label:'Under the Ocean — Modern Steel Ship',era:'modern',env:'ocean',seed:41,split:0.52,
    desc:'A steel freighter broken in two on the seabed, bridge and funnel still proud on the stern half. Marine snow drifts through the torn plating, bubbles rise from the hold, and her bronze propeller catches the down-light.',
    mainT:{off:[0,0,0],rot:[0.13,0,0.02]}, foreT:{off:[2.0,-0.4,1.6],rot:[-0.2,0.24,0.06]}},
};

// ---------- world switching ----------
let worldGroup=null, shipGroup=null, envRefs=null, shipRefs=null, currentKey='desertOld';
const loadingEl=document.getElementById('loading');

function disposeGroup(g){
  if(!g)return;
  g.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())}
  });
}
function applyEnvironmentMood(env){
  if(env==='desert'){
    skyUniforms.top.value.set(0x5f9fd0); skyUniforms.mid.value.set(0xf2d5a7); skyUniforms.bot.value.set(0xcaa26e);
    scene.fog.color.set(0xf0d2a2); scene.fog.density=0.0034;
    hemi.color.set(0xbfe0ff); hemi.groundColor.set(0xc9a06a); hemi.intensity=0.95;
    sun.color.set(0xffe3b3); sun.intensity=3.6; sun.position.set(52,64,30);
    fill.intensity=0.45; fill.color.set(0xaac8e8);
    renderer.toneMappingExposure=1.06;
    controls.maxPolarAngle=Math.PI*0.52;
  }else{
    skyUniforms.top.value.set(0x3d9ab5); skyUniforms.mid.value.set(0x14505f); skyUniforms.bot.value.set(0x062830);
    scene.fog.color.set(0x0d4250); scene.fog.density=0.0165;
    hemi.color.set(0x7fd4d8); hemi.groundColor.set(0x1d3a34); hemi.intensity=0.85;
    sun.color.set(0xaee2ec); sun.intensity=2.5; sun.position.set(34,70,14);
    fill.intensity=0.7; fill.color.set(0x2e7a8a);
    renderer.toneMappingExposure=1.0;
    controls.maxPolarAngle=Math.PI*0.66;
  }
}
function buildWorld(key){
  showLoading(true);
  // let the spinner paint before the heavy synchronous build
  setTimeout(()=>{
    const variant=VARIANTS[key]; currentKey=key;
    if(worldGroup){scene.remove(worldGroup); disposeGroup(worldGroup);}
    const cfg=makeCfg(variant);
    applyEnvironmentMood(cfg.env);
    const ship=buildShip(cfg);
    const env=buildEnvironment(cfg);
    shipGroup=ship.group; shipRefs=ship.refs; envRefs=env.refs;
    worldGroup=new THREE.Group();
    worldGroup.name='Frontier_'+key;
    worldGroup.add(env.group,ship.group);
    scene.add(worldGroup);
    // UI
    document.querySelectorAll('#variantGrid button').forEach(b=>b.classList.toggle('active',b.dataset.v===key));
    document.getElementById('title').textContent=variant.label;
    document.getElementById('desc').textContent=variant.desc;
    document.getElementById('specs').innerHTML=
      `<span>Hull length <b>${cfg.L} m</b></span><span>Beam <b>${cfg.beam} m</b></span>
       <span>Hull <b>lofted sections</b></span><span>Material <b>flat PBR</b></span>
       <span>Textures <b>none</b></span><span>Break <b>torn at ${Math.round(cfg.split*100)}%</b></span>`;
    resetCamera(cfg);
    showLoading(false);
  },30);
}
function showLoading(on){loadingEl.classList.toggle('show',on)}
function resetCamera(cfg){
  const shipY=cfg&&cfg.env==='ocean'?4.2:3.0;
  camera.position.set(cfg&&cfg.env==='ocean'?38:36, cfg&&cfg.env==='ocean'?15:17, cfg&&cfg.env==='ocean'?42:42);
  controls.target.set(0,shipY,0); controls.update();
}
document.querySelectorAll('#variantGrid button').forEach(b=>b.addEventListener('click',()=>buildWorld(b.dataset.v)));
const rotateBtn=document.getElementById('rotateBtn');
rotateBtn.addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate; rotateBtn.classList.toggle('on',controls.autoRotate)});
document.getElementById('resetBtn').addEventListener('click',()=>resetCamera(VARIANTS[currentKey]));
document.getElementById('exportBtn').addEventListener('click',()=>{
  if(!shipGroup)return;
  const exporter=new GLTFExporter();
  exporter.parse(shipGroup,(result)=>{
    const blob=new Blob([result],{type:'model/gltf-binary'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=`frontier-${currentKey}-shipwreck.glb`;
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  },(err)=>console.error('GLB export failed',err),{binary:true});
});

// ---------- animation ----------
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const t=clock.getElapsedTime(), dt=Math.min(clock.getDelta?0.016:0.016,0.05);
  if(shipRefs){
    if(shipRefs.radar) shipRefs.radar.rotation.y=t*1.4;
    for(const L of shipRefs.lanterns){ const s=1+Math.sin(t*9+L.position.x)*0.03; L.scale.set(s,s,s); }
    for(const f of shipRefs.flags){
      const pos=f.mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=f.base[i*3], y=f.base[i*3+1];
        pos.setZ(i,Math.sin(x*2.2+t*3+f.phase)*0.09*(x+0.95));
        pos.setY(i,y+Math.sin(x*1.6+t*2.2+f.phase)*0.03*(x+0.95));
      }
      pos.needsUpdate=true; f.mesh.geometry.computeVertexNormals();
    }
  }
  if(envRefs){
    for(const k of envRefs.kelp||[]){ k.group.rotation.z=Math.sin(t*0.7+k.phase)*0.07; k.group.rotation.x=Math.cos(t*0.55+k.phase)*0.05; }
    for(const f of envRefs.fish||[]){
      const u=f.userData, a=u.ph+t*u.speed;
      const px=Math.cos(a)*u.r, pz=Math.sin(a)*u.r*0.78, py=u.h+Math.sin(t*0.6+u.ph)*u.hh;
      const a2=a+0.06*Math.sign(u.speed);
      f.position.set(px,py,pz);
      f.lookAt(Math.cos(a2)*u.r,py,Math.sin(a2)*u.r*0.78);
    }
    if(envRefs.particles){
      const arr=envRefs.particles.geometry.attributes.position;
      for(let i=0;i<arr.count;i+=7){
        let y=arr.getY(i)-0.006-((i*13)%10)*0.0004;
        if(y<0)y=38; arr.setY(i,y);
        arr.setX(i,arr.getX(i)+Math.sin(t*0.5+i)*0.004);
      }
      arr.needsUpdate=true;
    }
    for(const b of envRefs.bubbles||[]){
      b.position.y+=b.userData.speed*0.016;
      b.position.x+=Math.sin(t*3+b.position.y)*0.01;
      if(b.position.y>26)b.position.y=0.5;
    }
  }
  controls.update();
  renderer.render(scene,camera);
}

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});

buildWorld('desertOld');
animate();
mate();
