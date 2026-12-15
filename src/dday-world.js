import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beachHeight, BEACH_OBSTACLES } from './dday-sim.js';
import {laneX,LANE_CENTERS,SAND_MOUNDS,PILLBOXES,SECTORS,CHECKPOINTS,BUNKER_POSITIONS,BATTLEFIELD} from './beach-layout.js';
import {createFortificationTools} from './beach-fortifications.js';
const mat=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const armor=mat('#555d3b',.72,.28),edge=mat('#69704a',.8,.2),rubber=mat('#242925'),steel=mat('#454b48',.7,.6),dark=mat('#171f1c'),canvas=mat('#7f8061'),rust=mat('#695449',.96,.25),concrete=mat('#77786c'),sandbags=mat('#92907a');
const boxGeo=new T.BoxGeometry(1,1,1),cylinderGeo=new T.CylinderGeometry(1,1,1,12),sphereGeo=new T.SphereGeometry(1,16,10);
// Bake static detail by material; recognizable hardware without thousands of draw calls.
function compact(root,exclude=null){
 root.updateMatrixWorld(true);const groups=new Map(),remove=[];
 root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o===exclude||o.parent===exclude||!o.material||o.material.transparent||o.material.isMeshBasicMaterial)return;let p=o.parent;while(p&&p!==root){if(p===exclude)return;p=p.parent;}
 const key=o.material.uuid+':'+Object.keys(o.geometry.attributes).sort().join(',');if(!groups.has(key))groups.set(key,{material:o.material,geometries:[]});
 const transform=new T.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld);const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(transform);if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));groups.get(key).geometries.push(g);remove.push(o);});
 for(const o of remove)o.removeFromParent();for(const {material,geometries} of groups.values()){const geometry=mergeGeometries(geometries,false);if(geometry){const mesh=new T.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}for(const g of geometries)g.dispose();}
}
export function box(parent,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){const o=new T.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function cylinder(parent,m,x,y,z,r,l,axis='y'){const o=new T.Mesh(cylinderGeo,m);o.position.set(x,y,z);o.scale.set(r,l,r);if(axis==='x')o.rotation.z=Math.PI/2;if(axis==='z')o.rotation.x=Math.PI/2;o.castShadow=true;parent.add(o);return o;}
function sphere(parent,m,x,y,z,sx,sy,sz){const o=new T.Mesh(sphereGeo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;parent.add(o);return o;}
function stencil(text){const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#e0dfc5';ctx.textAlign='center';ctx.font='bold 55px monospace';ctx.fillText(text,128,82);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:T.DoubleSide});}
function decal(parent,text,x,y,z,w,h,ry=0,rx=0){const p=new T.Mesh(new T.PlaneGeometry(w,h),stencil(text));p.position.set(x,y,z);p.rotation.set(rx,ry,0);parent.add(p);}
function star(parent,x,y,z,size,ry=0,rx=0){const shape=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?size*.42:size;const px=Math.sin(a)*r,py=Math.cos(a)*r;if(!i)shape.moveTo(px,py);else shape.lineTo(px,py);}shape.closePath();const m=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:'#d6d5bc',roughness:1,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);parent.add(m);}
function tracks(parent,{x=1.48,z=0,y=.72,length=5.3,width=.56,r=.64,wheels=6}={}){
 const group=new T.Group();parent.add(group);const straight=length-2*r,perimeter=2*straight+2*Math.PI*r,count=Math.floor(perimeter/.19);
 const belt=new T.InstancedMesh(boxGeo,steel,count*2);belt.castShadow=true;belt.receiveShadow=true;group.add(belt);const dmy=new T.Object3D();
 function update(offset=0){let j=0;for(const side of [-1,1])for(let i=0;i<count;i++){
   const d=((i/count*perimeter+offset)%perimeter+perimeter)%perimeter;let zz,yy,theta;
   if(d<straight){zz=-straight/2+d;yy=y+r;theta=0;}
   else if(d<straight+Math.PI*r){const a=(d-straight)/r;zz=straight/2+Math.sin(a)*r;yy=y+Math.cos(a)*r;theta=a;}
   else if(d<2*straight+Math.PI*r){zz=straight/2-(d-straight-Math.PI*r);yy=y-r;theta=Math.PI;}
   else{const a=(d-2*straight-Math.PI*r)/r;zz=-straight/2-Math.sin(a)*r;yy=y-Math.cos(a)*r;theta=Math.PI+a;}
   dmy.position.set(x*side,yy,z+zz);dmy.scale.set(width,.11,.17);dmy.rotation.set(theta,0,0);dmy.updateMatrix();belt.setMatrixAt(j++,dmy.matrix);
 }belt.instanceMatrix.needsUpdate=true;}
 update();
 for(const side of [-1,1])for(let i=0;i<wheels;i++){
  const zz=z-straight/2+i/(wheels-1)*straight,xx=x*side;
  cylinder(group,rubber,xx,y,zz,r*.79,width*.88,'x');cylinder(group,edge,xx+side*width*.45,y,zz,r*.57,.07,'x');cylinder(group,steel,xx+side*width*.52,y,zz,r*.19,.09,'x');
  if(i%2===0)box(group,armor,xx-side*.15,y+.39,zz,.25,.23,.75);
 }
 return {group,update};
}
export function createSherman(id=0){
 const root=new T.Group();root.name=`sherman-inspired-tank-${id}`;
 const treads=tracks(root);
 box(root,armor,0,1.03,0,2.85,.65,5.65);box(root,armor,0,1.65,.3,2.8,.78,3.95);
 box(root,edge,0,1.72,-2.17,2.85,.18,1.45,-.56);box(root,armor,0,1.57,2.4,2.8,.76,.42,.15);
 for(const s of [-1,1]){
  box(root,edge,s*1.67,1.5,0,.56,.09,5.85);box(root,steel,s*1.36,1.12,-2.92,.16,.12,.35);
  sphere(root,steel,s*1.13,1.91,-2.67,.16,.16,.13);box(root,armor,s*1.13,2.04,-2.64,.36,.06,.3);
  cylinder(root,steel,s*.85,2.08,-1.3,.32,.1);box(root,dark,s*.85,2.16,-1.3,.2,.12,.16);
  for(let i=0;i<4;i++)box(root,dark,s*.69,2.06,1.24+i*.24,.95,.03,.1);
 }
 const turret=new T.Group();turret.position.set(0,2.12,-.35);root.add(turret);
 cylinder(turret,steel,0,-.02,0,1.02,.14);sphere(turret,armor,0,.42,0,1.12,.75,1.31);box(turret,armor,0,.28,.91,1.68,.57,.75);
 box(turret,edge,0,.4,-1.1,.9,.65,.42);cylinder(turret,steel,0,.43,-2.42,.092,2.4,'z');cylinder(turret,dark,0,.43,-3.63,.1,.07,'z');
 cylinder(turret,edge,.4,1.01,.35,.4,.14);box(turret,armor,.4,1.13,.35,.46,.06,.54);box(turret,dark,-.47,1.02,-.24,.16,.12,.24);
 cylinder(turret,steel,-.51,1.1,.53,.045,.6);box(turret,steel,-.51,1.43,.2,.12,.13,.75);cylinder(turret,steel,-.51,1.43,-.43,.028,.6,'z');
 cylinder(turret,dark,.91,.98,.57,.014,2.4);
 star(turret,0,.53,-1.257,.33);star(root,0,2.073,1.27,.53,0,-Math.PI/2);
 decal(root,`USA 30${id+241}`,1.411,1.75,.7,1.5,.3,Math.PI/2);decal(turret,`${31+id}`,1.11,.47,.05,.65,.43,Math.PI/2);
 box(root,canvas,-.7,2.23,2.0,.75,.3,.75);box(root,canvas,.6,2.24,2.0,.9,.32,.65);
 for(const x of [-.7,.6]){box(root,steel,x,2.41,2.0,.045,.025,.76);box(root,steel,x,2.24,2.39,.045,.31,.025);}
 compact(root,turret);compact(turret);return {root,turret,treads};
}
export function createHalftrack(number='07'){
 const root=new T.Group();root.name='unoccupied-M3-inspired-scout-halftrack';
 const treads=tracks(root,{x:1.04,z:.95,y:.51,length:2.9,width:.39,r:.46,wheels:4});
 box(root,steel,0,.61,0,1.85,.25,4.7);box(root,armor,0,1.08,.42,1.95,.65,3.8);
 box(root,edge,0,1.41,-1.68,1.35,.36,1.65);box(root,dark,0,1.26,-2.51,1.24,.56,.06);
 for(let i=0;i<9;i++)box(root,steel,-.52+i*.13,1.26,-2.553,.045,.5,.035);
 box(root,steel,0,.74,-2.78,2.14,.16,.14);
 for(const s of [-1,1]){
  cylinder(root,rubber,s*1.04,.6,-1.6,.55,.35,'x');cylinder(root,edge,s*1.235,.6,-1.6,.31,.05,'x');
  box(root,armor,s*1.0,1.25,-1.6,.54,.1,1.4);box(root,armor,s*.94,1.64,.8,.11,.56,2.65);box(root,canvas,s*.69,1.4,.9,.38,.18,2.25);
  sphere(root,edge,s*.82,1.47,-2.23,.15,.15,.12);box(root,armor,s*.82,1.62,-2.2,.34,.04,.26);
 }
 box(root,armor,0,1.62,2.09,1.9,.56,.12);box(root,canvas,0,1.45,-.5,1.6,.15,.54);
 // Folded windshield, empty seats and instrument panel: intentionally no occupants.
 box(root,edge,0,1.73,-.97,1.8,.07,.7,.12);box(root,dark,0,1.5,-.9,1.65,.23,.12);
 cylinder(root,steel,-.45,1.69,-.77,.17,.035,'z');
 for(const s of [-1,1]){box(root,canvas,s*.47,1.28,-.22,.53,.15,.52);box(root,canvas,s*.47,1.53,-.02,.53,.45,.1);}
 star(root,0,1.602,-1.65,.34,0,-Math.PI/2);decal(root,number,1.004,1.67,1.5,.5,.3,Math.PI/2);
 compact(root);return {root,treads};
}
function landingCraft(scene,x,z,id){
 const g=new T.Group();g.position.set(x,-.25,z);scene.add(g);g.name='beached-tank-landing-craft';
 const hull=mat('#59676b',.77,.38),inside=mat('#4e5855',.89,.35);
 box(g,hull,0,.28,0,10,.8,23);box(g,inside,0,.73,0,8.8,.18,21);
 for(const s of [-1,1]){box(g,hull,s*4.7,1.48,.4,.5,2.6,22);box(g,steel,s*4.5,2.8,.4,.16,.13,22);for(let i=0;i<6;i++)box(g,hull,s*4.4,1.7,-8+i*3.5,.4,1.8,.2);}
 box(g,hull,0,1.45,11,9.5,2.6,.6);box(g,hull,2.3,3.0,8,3.6,2.8,4);box(g,dark,2.3,3.4,5.94,2.5,.58,.04);cylinder(g,steel,2.5,5,8,.08,3.2);
 box(g,inside,0,.38,-13.5,9.1,.22,5.4,.11);for(let i=0;i<13;i++)box(g,steel,0,.5,-11.1-i*.38,8.3,.06,.06,.11);
 decal(g,`LCT ${id}`,4.96,1.75,5,3,1,Math.PI/2);compact(g);return g;
}
function noiseTexture(){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),data=ctx.createImageData(256,256);let seed=851;for(let i=0;i<data.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const v=160+(seed>>>24)*.28;data.data[i]=v;data.data[i+1]=v;data.data[i+2]=v;data.data[i+3]=255;}ctx.putImageData(data,0,0);const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(70,80);tex.colorSpace=T.SRGBColorSpace;return tex;}
function paintWear(){
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#afb497';ctx.fillRect(0,0,512,512);let seed=84;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<10000;i++){ctx.globalAlpha=.02+r()*.12;ctx.fillStyle=i%3?'#3e4134':'#d4c698';ctx.fillRect(r()*512,r()*512,1+r()*7,1+r()*3);}
 for(let i=0;i<250;i++){ctx.globalAlpha=.06;ctx.fillStyle='#2e322b';ctx.fillRect(r()*512,r()*512,.7+r()*2,8+r()*65);}
 ctx.globalAlpha=1;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;armor.map=t;edge.map=t;concrete.map=t;steel.map=t;
}
export function createBeach(scene){
 paintWear();let seed=443;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const tiles=SECTORS.map(s=>{const g=new T.Group();g.name=`terrain-sector-${s.index+1}`;scene.add(g);return g;});
 const sand=new T.MeshStandardMaterial({color:'#afa38b',map:noiseTexture(),roughness:1}),routeMat=new T.MeshStandardMaterial({color:'#998e78',roughness:1,map:noiseTexture()}),rutMat=mat('#77715e');
 // Continuous horizon beyond the playable strip: no floating rectangular board in map view.
 const horizon=new T.PlaneGeometry(18000,18000,36,42);horizon.rotateX(-Math.PI/2);horizon.translate(0,0,-520);for(let i=0;i<horizon.attributes.position.count;i++){const p=horizon.attributes.position;p.setY(i,beachHeight(p.getX(i),p.getZ(i))-1.2);}for(let i=0;i<horizon.attributes.uv.count;i++)horizon.attributes.uv.setXY(i,horizon.attributes.position.getX(i)/500,horizon.attributes.position.getZ(i)/500);horizon.computeVertexNormals();scene.add(new T.Mesh(horizon,sand));
 const farSea=new T.Mesh(new T.PlaneGeometry(18000,12000),new T.MeshStandardMaterial({color:'#61797c',roughness:.65,metalness:.15}));farSea.rotation.x=-Math.PI/2;farSea.position.set(0,-.29,6078);scene.add(farSea);
 const broad=new T.PlaneGeometry(1500,2100,140,220);broad.rotateX(-Math.PI/2);broad.translate(0,0,-520);
 for(let i=0;i<broad.attributes.position.count;i++){const p=broad.attributes.position;p.setY(i,beachHeight(p.getX(i),p.getZ(i))-.08);}broad.computeVertexNormals();const ground=new T.Mesh(broad,sand);ground.receiveShadow=true;scene.add(ground);
 for(const s of SECTORS){
  const root=tiles[s.index],depth=s.front-s.end+24,center=(s.front+s.end)/2,g=new T.PlaneGeometry(480,depth,100,65);g.rotateX(-Math.PI/2);g.translate(0,0,center);
  for(let i=0;i<g.attributes.position.count;i++){const p=g.attributes.position;p.setY(i,beachHeight(p.getX(i),p.getZ(i)));}g.computeVertexNormals();const mesh=new T.Mesh(g,sand);mesh.receiveShadow=true;root.add(mesh);
  for(const base of LANE_CENTERS){
   for(const [width,side,material,lift] of [[12.5,0,routeMat,.035],[.52,-1.48,rutMat,.052],[.52,1.48,rutMat,.052]]){
    const geo=new T.PlaneGeometry(width,depth,width>1?4:1,160);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const z=center+p.getZ(i),x=laneX(base,z)+side+p.getX(i);p.setXYZ(i,x,beachHeight(x,z)+lift,z);}geo.computeVertexNormals();const m=new T.Mesh(geo,material);m.receiveShadow=true;root.add(m);
   }
  }
  // Persistent crater fields, timber, supply debris and short flank wire runs.
  for(let i=0;i<12;i++){const x=(i%2?1:-1)*(86+rand()*80),z=s.front-rand()*(s.front-s.end),r=2.5+rand()*3.5,geo=new T.RingGeometry(r*.72,r,20,2);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let j=0;j<p.count;j++){const xx=x+p.getX(j),zz=z+p.getZ(j);p.setXYZ(j,xx,beachHeight(xx,zz)+.04+Math.sin(j*2.4)*.07,zz);}geo.computeVertexNormals();root.add(new T.Mesh(geo,mat('#7f7764')));}
  for(let i=0;i<20;i++){const x=(i%2?1:-1)*(98+rand()*85),z=s.front-rand()*(s.front-s.end);box(root,i%3?rust:canvas,x,beachHeight(x,z)+.15,z,.2,.3,1.8+rand()*2,rand()*.15,rand()*6);}
 }
 for(const m of SAND_MOUNDS){const g=new T.PlaneGeometry(m.rx*2,m.rz*2,20,20);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=m.x+p.getX(i),z=m.z+p.getZ(i);p.setXYZ(i,x,beachHeight(x,z)+.02,z);}g.computeVertexNormals();const dune=new T.Mesh(g,sand);dune.receiveShadow=true;tiles[m.sector].add(dune);}
 const waterGeo=new T.PlaneGeometry(1600,720,120,80);waterGeo.rotateX(-Math.PI/2);waterGeo.translate(0,-.05,435);const water=new T.Mesh(waterGeo,new T.MeshStandardMaterial({color:'#5e777b',roughness:.32,metalness:.36,transparent:true,opacity:.9}));scene.add(water);
 const foam=[];for(let row=0;row<5;row++){const g=new T.PlaneGeometry(1000,.5+row*.32,140,1);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,p.getZ(i)+80+row*6+Math.sin(x*.07+row)*1.2);}const m=new T.Mesh(g,new T.MeshBasicMaterial({color:'#bdc8bf',transparent:true,opacity:.35,depthWrite:false}));m.position.y=.1;scene.add(m);foam.push(m);}
 const crafts=LANE_CENTERS.map((x,i)=>landingCraft(scene,x,105+i*5,713+i*57));
 const forts=createFortificationTools({box,cylinder,compact,decal,materials:{concrete,steel,dark,sandbags,rust}}),bunkers=BUNKER_POSITIONS.map((p,i)=>forts.bunker(scene,p.x,p.z,{id:i+1})),maze=forts.buildMaze(scene),pillboxes=PILLBOXES.map((p,i)=>forts.bunker(scene,p.x,p.z,{secondary:true,id:i+19}));
 for(const {x,z,heading} of BEACH_OBSTACLES){const root=tiles[Math.min(5,Math.max(0,SECTORS.findIndex(s=>z<=s.front&&z>=s.end)))],g=new T.Group();g.position.set(x,beachHeight(x,z)+.75,z);g.rotation.y=heading;root.add(g);box(g,rust,0,0,0,.18,2.6,.18,0,0,.8);box(g,rust,0,0,0,.18,2.6,.18,0,0,-.8);box(g,rust,0,0,0,.18,2.7,.18,Math.PI/2);box(g,steel,0,0,0,.3,.35,.35);}
 for(const tile of tiles)compact(tile);
 const far=new T.Group();scene.add(far);const fleet=mat('#586567');for(let i=0;i<17;i++){const x=-560+i*70,z=310+rand()*90;box(far,fleet,x,.5,z,7+rand()*5,4,35+rand()*18,0,.18);box(far,fleet,x,5,z+2,4,6,10);cylinder(far,fleet,x,12,z,.12,15);}compact(far);
 function updateVisibility(z,overview=false){
  for(const s of SECTORS){const visible=overview||Math.abs(s.center-z)<330;tiles[s.index].visible=visible;maze.userData.sectors[s.index].visible=visible;}
  bunkers.forEach((b,i)=>b.group.visible=overview||Math.abs(BUNKER_POSITIONS[i].z-z)<350);pillboxes.forEach((b,i)=>b.group.visible=overview||Math.abs(PILLBOXES[i].z-z)<330);
 }
 return {ground,water,foam,bunkers,crafts,maze,pillboxes,tiles,updateVisibility};
}

export function createAtmosphere(scene){
 const sky=new T.Mesh(new T.SphereGeometry(5000,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 vWorld;void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:`
 varying vec3 vWorld;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<5;i++){v+=noise(p)*a;p=p*2.02+vec2(4.2,1.7);a*=.5;}return v;}
 void main(){vec3 d=normalize(vWorld-cameraPosition);float h=max(0.,d.y);vec3 col=mix(vec3(.72,.75,.72),vec3(.39,.48,.53),pow(h,.55));vec2 p=d.xz/(h+.18)*2.1;float n=fbm(p);float cloud=smoothstep(.32,.68,n)*smoothstep(0.,.28,h);vec3 cc=mix(vec3(.50,.54,.53),vec3(.80,.81,.75),n);col=mix(col,cc,cloud*.87);float sun=pow(max(0.,dot(d,normalize(vec3(-.6,.65,.5)))),22.);col+=vec3(.12,.10,.06)*sun;gl_FragColor=vec4(col,1.);}
 `}));sky.renderOrder=-10;scene.add(sky);
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'rgba(255,255,255,.65)');gradient.addColorStop(.35,'rgba(255,255,255,.4)');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);const map=new T.CanvasTexture(c);
 const smokeGeo=new T.BufferGeometry(),smokePos=new Float32Array(90*3);smokeGeo.setAttribute('position',new T.BufferAttribute(smokePos,3));const smoke=new T.Points(smokeGeo,new T.PointsMaterial({map,color:'#4e5551',size:7.5,transparent:true,opacity:.28,depthWrite:false,sizeAttenuation:true}));smoke.frustumCulled=false;scene.add(smoke);
 const dustGeo=new T.BufferGeometry(),dustPos=new Float32Array(96*3);dustGeo.setAttribute('position',new T.BufferAttribute(dustPos,3));const dust=new T.Points(dustGeo,new T.PointsMaterial({map,color:'#c1b292',size:2.2,transparent:true,opacity:.28,depthWrite:false}));dust.frustumCulled=false;scene.add(dust);
 return {update(time,tanks){
  for(let i=0;i<90;i++){const source=i%3,age=(time*.045+i*.618)%1,cx=[-64,65,-30][source],cz=tanks[0].z+[-35,-80,-116][source];smokePos[i*3]=cx+age*13+Math.sin(i*5.37+age*4)*(1+age*3);smokePos[i*3+1]=beachHeight(cx,cz)+1+age*25;smokePos[i*3+2]=cz+Math.sin(i*12.6+age*3)*(1+age*4);}
  smokeGeo.attributes.position.needsUpdate=true;
  for(let i=0;i<96;i++){const t=tanks[i%3],age=(time*.4+i*.3819)%1,side=i%2?1:-1;dustPos[i*3]=t.x+side*1.7+Math.sin(i*12.5)*age*2;dustPos[i*3+1]=beachHeight(t.x,t.z)+.25+age*.9;dustPos[i*3+2]=t.z+3+age*7;}
  dustGeo.attributes.position.needsUpdate=true;dust.visible=tanks.some(t=>t.speed>.1&&t.z<72);
 }};
}

export const beachModelTools={box,cylinder,sphere,compact,materials:{armor,edge,steel,dark,rust}};
