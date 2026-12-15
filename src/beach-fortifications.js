import * as T from 'three';
import {MAZE_BARRIERS,LANE_CENTERS,laneX,SECTORS,DEFENSE_RUNS,CHECKPOINTS} from './beach-layout.js';
import {beachHeight} from './dday-sim.js';

/** Original procedural geometry informed by the user's tabletop fortification references.
 * No commercial model, photo, emblem or miniature person is included. */
function prism(w,d,h,chamfer=.7,topScale=1){
 const x=w/2,z=d/2,b=Math.min(chamfer,x*.6,z*.6),p=[[-x+b,-z],[x-b,-z],[x,-z+b],[x,z-b],[x-b,z],[-x+b,z],[-x,z-b],[-x,-z+b]],positions=[],uv=[];
 const vertex=(i,top)=>[p[i][0]*(top?topScale:1),top?h/2:-h/2,p[i][1]*(top?topScale:1)];
 function tri(a,b,c){for(const v of [a,b,c]){positions.push(...v);uv.push(v[0]/w+.5,v[2]/d+.5);}}
 for(let i=0;i<8;i++){const j=(i+1)%8;tri(vertex(i,false),vertex(j,true),vertex(j,false));tri(vertex(i,false),vertex(i,true),vertex(j,true));tri([0,h/2,0],vertex(j,true),vertex(i,true));tri([0,-h/2,0],vertex(i,false),vertex(j,false));}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
/** A single extruded U-profile: glacis + inner wall + recessed rear passage.
 * Unlike the rejected modules, length is never tapered into separate fence teeth. */
export function createParapetGeometry(length,height=2.65){
 const p=[[-3.8,0],[-3.8,1.05],[-3.35,1.05],[-3.35,.22],[-.85,.22],[-.85,height],[.55,height],[2.65,0]];
 const v=[],uv=[],tri=(a,b,c)=>{for(const q of [a,b,c]){v.push(...q);uv.push(q[0]/6,q[1]/3);}};
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length,a=[-length/2,p[i][1],p[i][0]],b=[length/2,p[i][1],p[i][0]],c=[length/2,p[j][1],p[j][0]],d=[-length/2,p[j][1],p[j][0]];tri(a,c,b);tri(a,d,c);}
 const shape=p.map(([z,y])=>new T.Vector2(z,y)),faces=T.ShapeUtils.triangulateShape(shape,[]);for(const f of faces){tri(...f.map(i=>[-length/2,p[i][1],p[i][0]]));tri(...f.slice().reverse().map(i=>[length/2,p[i][1],p[i][0]]));}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
export function createFortificationTools({box,cylinder,compact,decal,materials}){
 const {concrete,steel,dark,sandbags,rust}=materials;const bagGeometry=new T.SphereGeometry(.5,8,5),anchorRing=new T.TorusGeometry(.15,.035,5,10);
 const armor=new T.MeshStandardMaterial({color:'#858b8c',roughness:.87,metalness:.22});
 const cap=new T.MeshStandardMaterial({color:'#b0b1aa',roughness:.96});
 function solid(parent,w,d,h,y,material=concrete,scale=1){const m=new T.Mesh(prism(w,d,h,.8,scale),material);m.position.y=y;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function panelRun(parent,length,height=2.65){
  const body=new T.Mesh(createParapetGeometry(length,height),armor);body.castShadow=true;body.receiveShadow=true;parent.add(body);
  box(parent,cap,0,height+.07,-.15,length,.14,1.42); // one uninterrupted coping
  const n=Math.max(1,Math.round(length/6)),w=length/n,angle=Math.atan2(2.1,height),slope=Math.hypot(2.1,height);
  for(let i=0;i<n;i++){
   const x=-length/2+(i+.5)*w,y=height*.51,z=2.65-2.1*.51;
   box(parent,cap,x,y,z+.045,w-.22,slope*.83,.065,-angle);
   // Slim surface seams / buttress straps, not thick vertical block pillars.
   for(const side of [-1,1]){
    box(parent,steel,x+side*(w/2-.12),height/2,1.63,.095,slope,.11,-angle);
    for(const q of [.23,.77]){const bolt=cylinder(parent,steel,x+side*(w/2-.35),height*q,2.65-2.1*q+.11,.045,.045,'z');bolt.rotation.x=Math.PI/2-angle;}
   }
   // Flush maintenance/anchor hardware follows the reference plates' central fittings.
   const ay=height*.43,az=2.65-2.1*.43;
   box(parent,armor,x,ay,az+.09,.48,.58,.085,-angle);
   const eye=new T.Mesh(anchorRing,steel);eye.position.set(x,ay+.025,az+.23);eye.rotation.x=-angle;eye.castShadow=true;parent.add(eye);
   for(const side of [-1,1])box(parent,steel,x+side*.13,ay-.24,az+.27,.055,.31,.055,-angle,0,side*.35);
   // Recessed inner panels face the usable rear passage.
   box(parent,dark,x,1.45,-.868,w-.65,1.50,.025);
   box(parent,armor,x,1.45,-.90,w-.87,1.29,.035);
   box(parent,steel,x,1.45,-.94,.055,1.25,.035);
   box(parent,cap,x,.26,-2.05,w-.07,.06,2.36);
   box(parent,cap,x,1.10,-3.57,w-.04,.11,.48);
  }
 }
 function bunker(scene,x,z,{secondary=false,id=1}={}){
  const group=new T.Group();group.position.set(x,beachHeight(x,z),z);group.name=secondary?'unoccupied-maze-pillbox':'faceted-armored-machine-gun-bunker';scene.add(group);
  solid(group,13.1,11.2,.65,.30,concrete,.96);solid(group,12.4,10.4,1.8,1.45,armor,.85);
  // A genuinely recessed wraparound firing band between the faceted lower hull and roof.
  solid(group,10.8,8.8,.85,2.62,dark,1);solid(group,13.2,11.2,.38,3.13,steel,.98);solid(group,13.5,11.5,.93,3.69,armor,.89);solid(group,12.0,10.0,.20,4.25,cap,.98);
  for(const side of [-1,1]){
   box(group,armor,side*5.7,2.63,1.3,.62,1.3,7.4,0,side*.10);box(group,steel,side*5.9,1.18,4.3,.35,2.5,.45,0,0,-side*.16);
   box(group,steel,side*3.8,1.4,5.07,.22,2.6,.25,-.25);box(group,cap,side*4.8,.25,5.24,1.9,.4,1.45);
   for(let i=0;i<7;i++)cylinder(group,steel,side*(5.5-i*.12),.65+i*.17,5.15,.055,.055,'z');
   // Reinforced cheek around the deep front embrasure.
   box(group,armor,side*3.7,2.66,4.93,.48,1.05,.85);box(group,cap,side*3.1,2.18,5.12,1.8,.18,.48);
  }
  for(let x=-4.5;x<=4.5;x+=1.5){box(group,steel,x,3.66,5.2,.12,.65,.17,-.18);for(const y of [3.45,3.89])cylinder(group,steel,x,y,5.30,.06,.055,'z');}
  // Roof maintenance hatches, hinges, lifting eyes and a protected ventilator.
  cylinder(group,steel,-2.8,4.46,-1.2,.75,.24);cylinder(group,armor,-2.8,4.62,-1.2,.65,.10);box(group,steel,-2.8,4.73,-1.2,.35,.13,.08);
  for(const xx of [1.0,2.7]){box(group,steel,xx,4.40,-2.1,1.3,.16,1.7);for(const side of [-1,1])box(group,cap,xx+side*.48,4.52,-2.1,.07,.08,.5);}
  box(group,concrete,2.6,4.66,1.6,2.8,.52,1.4);for(let i=0;i<6;i++)box(group,dark,1.48+i*.45,4.68,2.32,.24,.23,.035);
  for(const side of [-1,1])for(const zz of [-3.8,3.2]){const ring=new T.Mesh(new T.TorusGeometry(.16,.035,5,12),steel);ring.position.set(side*4.9,4.44,zz);group.add(ring);}
  // Back access door, ladder and shallow approach steps.
  box(group,dark,0,1.4,-5.0,1.45,2.2,.08);box(group,steel,0,1.4,-5.06,1.2,1.95,.06);for(let i=0;i<7;i++)box(group,steel,3.8,.55+i*.54,-5.28,1.0,.065,.08);for(const xx of [3.3,4.3])box(group,steel,xx,2.0,-5.3,.065,4.0,.08);
  decal(group,`B-${String(id).padStart(2,'0')}`,0,1.5,5.21,2,.6);
  const pivot=new T.Group();pivot.position.set(0,2.63,4.3);group.add(pivot);
  // Conventional belt-fed machine gun: receiver, feed box, perforated jacket, barrel, muzzle/bipod.
  box(pivot,steel,0,0,.0,.34,.32,1.0);box(pivot,armor,-.34,.0,-.1,.35,.4,.44);box(pivot,steel,0,.22,.05,.3,.08,.58);
  cylinder(pivot,steel,0,.04,1.0,.075,1.45,'z');for(let i=0;i<8;i++){cylinder(pivot,dark,0,.04,.49+i*.15,.081,.035,'z');box(pivot,dark,.073,.04,.48+i*.15,.018,.055,.07);}
  cylinder(pivot,steel,0,.04,1.84,.043,.38,'z');cylinder(pivot,dark,0,.04,2.05,.05,.045,'z');box(pivot,steel,0,.14,1.75,.04,.2,.05);
  for(const side of [-1,1])box(pivot,steel,side*.16,-.22,.95,.045,.55,.05,0,0,side*.5);
  const flash=new T.Mesh(new T.ConeGeometry(.14,.75,5),new T.MeshBasicMaterial({color:'#ffc574',transparent:true,opacity:.9}));flash.rotation.x=Math.PI/2;flash.position.set(0,.04,2.24);pivot.add(flash);flash.visible=false;
  if(!secondary)for(const side of [-1,1]){
   const wing=new T.Group();wing.position.set(side*12,0,1.8);wing.rotation.y=side*.20;group.add(wing);panelRun(wing,11,1.7);
   for(let i=0;i<9;i++){const b=box(group,sandbags,side*(7.4+i*.7),.34,3.6+Math.sin(i*.7)*.3,.85,.43,.6,0,side*.2);b.geometry=bagGeometry;}
  }
  compact(group,pivot);compact(pivot);if(secondary){group.scale.setScalar(.68);pivot.visible=false;}return {group,pivot,flash};
 }
 function buildMaze(scene){
  const root=new T.Group();root.name='connected-reference-parapets';scene.add(root);
  const sectors=SECTORS.map(s=>{const g=new T.Group();g.name=`fortified-sector-${s.index+1}`;root.add(g);return g;});
  for(const b of MAZE_BARRIERS){const g=new T.Group();g.position.set(b.x,beachHeight(b.x,b.z),b.z);g.rotation.y=b.yaw;sectors[b.sector].add(g);panelRun(g,b.length,b.height);}
  // Joined elbows: broad octagonal mitre landings continue the passage at direction changes.
  for(const run of DEFENSE_RUNS)for(const p of run.points.slice(1,-1)){
   const g=new T.Group();g.position.set(p[0],beachHeight(p[0],p[1]),p[1]);sectors[run.sector].add(g);
   solid(g,3.0,3.0,.3,.18,cap); // low fighting-passage landing, not a tall fence post
  }
  for(const s of SECTORS){
   const root=sectors[s.index];for(const base of LANE_CENTERS)for(let z=s.front-12;z>s.end;z-=34){const x=laneX(base,z)-9,y=beachHeight(x,z);box(root,rust,x,y+.8,z,.09,1.6,.09);box(root,armor,x,y+1.25,z,1.8,.48,.12);decal(root,`CP ${s.index+1} →`,x,y+1.25,z+.075,1.7,.4);}
   const cp=CHECKPOINTS[s.index];
   for(const base of LANE_CENTERS){
    const y=beachHeight(base,cp.z),gate=new T.Group();gate.position.set(base,y,cp.z);root.add(gate);
    if(s.index<5){for(const side of [-1,1]){box(gate,armor,side*14.9,2.65,0,1.65,5.3,4.2);box(gate,cap,side*14.9,5.43,0,2.0,.26,4.5);}box(gate,armor,0,5.75,0,31.4,.62,2.4);}
    const yy=s.index===5?4.2:5.74;box(gate,dark,0,yy,1.26,11.5,.95,.13);decal(gate,`CP ${cp.id} / ${cp.label}`,0,yy,1.34,10.8,.8);
    for(const side of [-1,1]){const lamp=new T.Mesh(new T.SphereGeometry(.11,6,4),new T.MeshBasicMaterial({color:s.index===5?'#b1d0a7':'#d3b57d'}));lamp.position.set(side*5.2,yy,1.38);gate.add(lamp);}
   }
   for(const side of [-1,1])for(let i=0;i<10;i++){const x=side*(110+i*.8),z=s.center+19,y=beachHeight(x,z);const b=box(root,sandbags,x,y+.3,z,.9,.5,1.2);b.geometry=bagGeometry;}
   compact(root);
  }
  root.userData.sectors=sectors;return root;
 }

 return {bunker,buildMaze};
}
