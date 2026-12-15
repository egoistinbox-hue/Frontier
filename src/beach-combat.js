import * as T from 'three';
import {planePosition,beachHeight} from './dday-sim.js';
import {beachModelTools} from './dday-world.js';
const {box,cylinder,sphere,compact,materials}=beachModelTools;
function aircraft(){
 const root=new T.Group();root.name='unmanned-propeller-impact-aircraft';
 const paint=new T.MeshStandardMaterial({color:'#626c57',roughness:.73,metalness:.35}),belly=new T.MeshStandardMaterial({color:'#989e91',roughness:.75,metalness:.2}),glass=new T.MeshStandardMaterial({color:'#202f34',roughness:.32,metalness:.4});
 sphere(root,paint,0,0,0,.68,.75,4.0);sphere(root,belly,0,-.22,0,.64,.5,3.6);cylinder(root,materials.steel,0,.0,-3.3,.53,1.1,'z');
 sphere(root,glass,0,.68,.25,.44,.48,1.03);for(const z of [-.36,.22,.8])box(root,materials.steel,0,.85,z,.86,.055,.065);
 // Tapered wings with a thick root and separated trailing-edge control surfaces.
 function wing(side,tail=false){const w=tail?2.2:5.7,z=tail?2.9:-.35,y=tail?.25:0;
  const shape=new T.Shape();shape.moveTo(.4*side,-1.3);shape.lineTo(w*side,-.28);shape.lineTo((w-.3)*side,.8);shape.lineTo(.4*side,1.14);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:tail?.09:.14,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.04,bevelThickness:.04});geo.rotateX(-Math.PI/2);
  const m=new T.Mesh(geo,paint);m.position.set(0,y,z);m.castShadow=true;root.add(m);
  box(root,belly,side*(w*.70),y+.12,z+.24,tail?.3:.65,.025,tail?.7:1.1,0,side*.14);
 }
 for(const s of [-1,1]){wing(s);wing(s,true);box(root,materials.steel,s*3.5,.12,.38,2.3,.025,.035,0,s*.18);}
 const fin=new T.Shape();fin.moveTo(0,0);fin.lineTo(.4,1.9);fin.lineTo(1.4,1.2);fin.lineTo(2.1,0);fin.closePath();const fg=new T.ExtrudeGeometry(fin,{depth:.1,bevelEnabled:false});fg.rotateY(-Math.PI/2);const f=new T.Mesh(fg,paint);f.position.set(.05,.25,1.4);f.castShadow=true;root.add(f);
 compact(root);
 const propeller=new T.Group();propeller.position.z=-4.0;root.add(propeller);for(const angle of [0,Math.PI/2])box(propeller,materials.dark,0,0,0,.12,2.8,.08,0,0,angle);
 sphere(root,belly,0,0,-4.05,.17,.17,.32);
 return {root,propeller};
}
function particleMap(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),gr=ctx.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'#fff');gr.addColorStop(.25,'#fff9');gr.addColorStop(1,'#fff0');ctx.fillStyle=gr;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
export function createCombatEffects(scene,camera){
 const planes=Array.from({length:3},()=>{const a=aircraft();scene.add(a.root);a.root.visible=false;return a;});
 const rings=planes.map(()=>{const m=new T.Mesh(new T.RingGeometry(9.7,9.85,64),new T.MeshBasicMaterial({color:'#d4ae6d',transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;scene.add(m);m.visible=false;return m;});
 const fireTexture=particleMap();const fireballs=new T.InstancedMesh(new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({color:'white',map:fireTexture,transparent:true,opacity:.82,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),96);fireballs.frustumCulled=false;scene.add(fireballs);
 const debris=new T.InstancedMesh(new T.BoxGeometry(.28,.20,.6),materials.rust,96);debris.frustumCulled=false;debris.castShadow=true;scene.add(debris);
 const map=particleMap();
 function points(color,size,opacity,count){const p=new Float32Array(count*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const m=new T.Points(g,new T.PointsMaterial({color,map,size,transparent:true,opacity,depthWrite:false}));m.frustumCulled=false;scene.add(m);return {p,g,m};}
 const smoke=points('#343a38',5.6,.44,240),flames=points('#f6a144',2.1,.87,120);
 const craters=Array.from({length:6},()=>{const m=new T.Mesh(new T.CircleGeometry(4.1,32),new T.MeshStandardMaterial({color:'#413e33',roughness:1,transparent:true,opacity:.7,map,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);m.visible=false;return m;});
 const dummy=new T.Object3D(),color=new T.Color(),forward=new T.Vector3(0,0,-1),direction=new T.Vector3();
 function update(sim,showWarnings=true){
  const active=sim.planes.filter(p=>!p.crashed);
  for(let i=0;i<3;i++){
   const p=active[i],a=planes[i];a.root.visible=!!p;rings[i].visible=!!p?.lock&&showWarnings;
   if(!p)continue;const pos=planePosition(p,sim.time),next=planePosition(p,sim.time+.04);a.root.position.set(pos.x,pos.y,pos.z);direction.set(next.x-pos.x,next.y-pos.y,next.z-pos.z).normalize();if(direction.lengthSq()>.1)a.root.quaternion.setFromUnitVectors(forward,direction);a.propeller.rotation.z=sim.time*75;
   if(p.lock){rings[i].position.set(p.target.x,beachHeight(p.target.x,p.target.z)+.09,p.target.z);rings[i].material.opacity=.26+Math.sin(sim.time*7)*.16;}
  }
  let fi=0,di=0;for(const e of sim.explosions){
   if(e.age<1.35)for(let j=0;j<6;j++){
    const a=j*2.39,age=e.age,spread=age*(2.8+j*.23),size=Math.max(.01,(1.25-age)*(1.8+age*2.6));dummy.position.set(e.x+Math.cos(a)*spread,e.y+age*4+j*.16,e.z+Math.sin(a)*spread);dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(j*1.8+age*.4);dummy.scale.set(size,size*(.8+j*.1),size);dummy.updateMatrix();fireballs.setMatrixAt(fi,dummy.matrix);color.setHSL(.055-age*.02,.95,Math.max(.14,.54-age*.27));fireballs.setColorAt(fi++,color);
   }
   if(e.age<2.8)for(let j=0;j<6;j++){const age=e.age,a=j*2.39;dummy.position.set(e.x+Math.cos(a)*age*(4+j),Math.max(beachHeight(e.x,e.z)+.1,e.y+age*(8+j)-age*age*5.5),e.z+Math.sin(a)*age*(3+j));dummy.rotation.set(age*4+j,age*6,age*3);dummy.scale.setScalar(1);dummy.updateMatrix();debris.setMatrixAt(di++,dummy.matrix);}
  }
  fireballs.count=fi;fireballs.instanceMatrix.needsUpdate=true;if(fireballs.instanceColor)fireballs.instanceColor.needsUpdate=true;debris.count=di;debris.instanceMatrix.needsUpdate=true;
  const burns=[...(sim.wrecks||[]).slice(-3).map(t=>({x:t.x,z:t.z,y:beachHeight(t.x,t.z)+1})),...sim.tanks.filter(t=>t.destroyed).map(t=>({x:t.x,z:t.z,y:beachHeight(t.x,t.z)+1})),...sim.planes.filter(p=>p.crashed).map(p=>({...p.target,y:p.target.y+.2}))].slice(0,6);
  let si=0,f=0;for(const [k,b] of burns.entries()){
   for(let j=0;j<32;j++){const age=(sim.time*.18+j*.618)%1;smoke.p[si++]=b.x+age*4+Math.sin(j*7.1)*(.5+age*2.5);smoke.p[si++]=b.y+age*16;smoke.p[si++]=b.z+Math.cos(j*2.7)*(.5+age*2.5);}
   for(let j=0;j<16;j++){const age=(sim.time*.7+j*.618)%1;flames.p[f++]=b.x+Math.sin(j*7.7)*(.8+age*.4);flames.p[f++]=b.y+age*3;flames.p[f++]=b.z+Math.cos(j*3.9)*.9;}
   craters[k].visible=true;craters[k].position.set(b.x,beachHeight(b.x,b.z)+.055,b.z);
  }
  for(let i=burns.length;i<craters.length;i++)craters[i].visible=false;smoke.g.setDrawRange(0,si/3);smoke.g.attributes.position.needsUpdate=true;flames.g.setDrawRange(0,f/3);flames.g.attributes.position.needsUpdate=true;
 }
 function wreck(view,destroyed){
  if(view.burnt===destroyed)return;view.burnt=destroyed;
  view.root.traverse(o=>{if(!o.isMesh)return;if(destroyed){o.userData.normalMaterial=o.material;const m=o.material.clone();m.color?.set('#393c33');if(m.roughness!==undefined)m.roughness=1;o.material=m;}else if(o.userData.normalMaterial){o.material.dispose();o.material=o.userData.normalMaterial;delete o.userData.normalMaterial;}});
  view.turret.position.set(destroyed?.45:0,destroyed?2.62:2.12,destroyed?-.9:-.35);view.turret.rotation.set(destroyed?.24:0,0,destroyed?.36:0);view.root.userData.destroyed=destroyed;
 }
 return {update,wreck,planes,fireballs,smoke,rings};
}
