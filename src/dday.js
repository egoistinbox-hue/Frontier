import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeLanding, updateLanding, beachHeight, coverFrom, fieldCoverFrom, activeGuns, respawnAtCheckpoint } from './dday-sim.js';
import {BATTLEFIELD,CHECKPOINTS,SECTORS} from './beach-layout.js';
import {createCombatEffects} from './beach-combat.js';
import { createBeach, createSherman, createHalftrack, createAtmosphere } from './dday-world.js';

export function startDday(){
 document.body.dataset.level='dday';document.title='Frontier — Beachhead / Six-sector campaign';
 const $=s=>document.querySelector(s);$('#beach-ui').hidden=false;$('#current-demo').textContent='Beachhead';$('#study-caption').textContent='1.2 km · six checkpoint sectors · unmanned';
 const scene=new T.Scene();scene.background=new T.Color('#b8beb9');scene.fog=new T.FogExp2('#b8beb9',.0018);
 const camera=new T.PerspectiveCamera(53,innerWidth/innerHeight,.15,6000);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Vehicle-only beach landing. WASD drives, Shift accelerates, C follows tank cover, Space brakes.');$('#scene').appendChild(canvas);
 scene.add(new T.HemisphereLight('#d4dfe0','#6e6951',2.0));
 const sun=new T.DirectionalLight('#ffe2b0',3.0);sun.position.set(-80,100,65);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-62,right:62,top:80,bottom:-80,near:1,far:270});sun.shadow.normalBias=.035;sun.shadow.bias=-.00008;scene.add(sun,sun.target);
 const atmosphere=createAtmosphere(scene),world=createBeach(scene),tanks=[0,1,2].map(createSherman),player=createHalftrack('07'),escorts=[createHalftrack('12'),createHalftrack('19')];
 const wreckViews=Array.from({length:9},(_,i)=>createSherman(i+3));
 for(const v of [...tanks,...wreckViews,player,...escorts])scene.add(v.root);
 const combat=createCombatEffects(scene,camera);
 const controls=new OrbitControls(camera,canvas);controls.enabled=false;controls.maxDistance=2600;controls.minDistance=6;controls.maxPolarAngle=Math.PI*.47;controls.enableDamping=false;
 let playerTrack=0;let sim=makeLanding(),last=0,orbit=false,inspectionMode='sector',contextLost=false,ready=false,uiTime=0,camInstant=true;
 const keys=new Set(),touch=new Set();
 const tracerGeo=new T.BufferGeometry();const tracerArray=new Float32Array(64*6),tracerColor=new Float32Array(64*6);tracerGeo.setAttribute('position',new T.BufferAttribute(tracerArray,3));tracerGeo.setAttribute('color',new T.BufferAttribute(tracerColor,3));const tracers=new T.LineSegments(tracerGeo,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.95,depthWrite:false}));tracers.name='machine-gun-tracer-streaks';tracers.frustumCulled=false;scene.add(tracers);
 const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(.13,0),new T.MeshBasicMaterial({color:'#eeb86e',transparent:true,opacity:.85}),96);sparks.frustumCulled=false;scene.add(sparks);const dummy=new T.Object3D();
 function clear(){keys.clear();touch.clear();document.querySelectorAll('#beach-touch .held').forEach(b=>b.classList.remove('held'));}
 function setAuto(value){sim.auto=value;$('#beach-auto').setAttribute('aria-pressed',String(value));$('#beach-auto').textContent=value?'Tank cover assist · ON':'Tank cover assist · OFF';}
 function setOrbit(value,mode='sector',sector=Math.min(5,sim.checkpointIndex)){
  orbit=value;inspectionMode=mode;controls.enabled=value;clear();$('#beach-camera').setAttribute('aria-pressed',String(value&&mode==='sector'));$('#beach-camera').textContent=value?'Return to chase view':'Inspect sector';$('#beach-map').setAttribute('aria-pressed',String(value&&mode==='campaign'));
  if(value){if(mode==='campaign'){controls.target.set(0,7,-510);camera.position.set(0,1390,-260);}else{const z=SECTORS[sector].center;controls.target.set(0,beachHeight(0,z)+2,z);camera.position.set(180,235,z+220);}controls.update();}else camInstant=true;
 }
 function reset(){sim=makeLanding();setAuto(true);setOrbit(false);$('#beach-briefing').hidden=false;$('#beach-result').hidden=true;$('#beach-pause').textContent='Pause';clear();sync();}
 function sync(){
  const p=sim.player,guns=activeGuns(sim),cp=CHECKPOINTS[Math.min(5,sim.checkpointIndex)],blockers=guns.filter(g=>coverFrom(sim,g)||fieldCoverFrom(g,p)).length;
  $('#beach-speed').textContent=String(Math.round(Math.abs(p.speed)*3.6)).padStart(2,'0');$('#beach-distance').textContent=String(Math.ceil(sim.distance));$('#beach-health').value=p.health;$('#beach-health-text').textContent=`${Math.ceil(p.health)}%`;
  $('#beach-state').textContent=sim.checkpoint?'ALL SIX CHECKPOINTS SECURED':sim.paused?'SIMULATION PAUSED':orbit?'INSPECTION · SIMULATION HELD':sim.cover?'IN TANK SHADOW':blockers>0?'PARTIAL ARMOR COVER':sim.status==='landing'?'LEAVING LANDING CRAFT':'EXPOSED TO BUNKERS';
  $('#beach-state').dataset.safe=String(sim.cover||sim.checkpoint);$('#beach-cover').textContent=`${blockers} / 3 firing lines blocked · armor + barricades`;
  $('#beach-auto').setAttribute('aria-pressed',String(sim.auto));
  $('#beach-threat').textContent=guns.some(g=>g.firing)?'BURST · move or stay behind armor':guns.some(g=>g.aimError<.1)?'ACQUIRING · dash before the burst':'TRAVERSING · escape the aim';
  const incoming=sim.planes.find(a=>!a.crashed&&a.lock),approach=sim.planes.some(a=>!a.crashed);
  $('#beach-air').textContent=incoming?`DIVE ATTACK · ${Math.max(0,Math.ceil(6-(sim.time-incoming.lockTime)))}s · leave marked ground`:approach?'AIRCRAFT APPROACHING · watch the sky':'AIR WATCH · clear';
  $('#beach-air').dataset.warning=String(approach);
  for(const t of sim.tanks){const el=$(`#tank-state-${t.id}`);el.textContent=`${31+t.id} · ${t.destroyed?'WRECK':Math.ceil(t.health)+'%'}`;el.dataset.destroyed=String(t.destroyed);}
  $('#beach-progress').style.width=`${Math.min(100,(BATTLEFIELD.start-p.z)/(BATTLEFIELD.start-BATTLEFIELD.finish-9)*100)}%`;
  $('#beach-next-name').textContent=sim.checkpoint?'Campaign complete':`CP ${cp.id} / ${cp.name}`;
  $('#beach-total-distance').textContent=`${Math.max(0,(p.z-BATTLEFIELD.finish-9)/1000).toFixed(2)} km remaining · ${sim.checkpointIndex}/6 secured`;
  for(const b of document.querySelectorAll('[data-checkpoint-view]')){const i=Number(b.dataset.checkpointView);b.dataset.state=i<sim.checkpointIndex?'complete':i===sim.checkpointIndex?'current':'ahead';b.setAttribute('aria-label',`${i<sim.checkpointIndex?'Secured':'Inspect'} checkpoint ${i+1}: ${CHECKPOINTS[i].name}`);}
  const notice=$('#beach-checkpoint-notice');notice.hidden=!(sim.lastCheckpoint&&sim.time<sim.noticeUntil&&!sim.checkpoint);if(!notice.hidden)notice.textContent=`CP ${sim.lastCheckpoint.id} secured · ${sim.lastCheckpoint.name} · convoy resupplied`;
  $('#beach-retry').disabled=sim.checkpoint;$('#beach-retry-result').disabled=sim.checkpoint;
  $('#beach-retry').textContent=sim.lastCheckpoint?`Retry CP ${sim.lastCheckpoint.id}`:'Retry landing';
  $('#beach-heading').style.transform=`rotate(${-p.heading}rad)`;
  for(let i=0;i<3;i++){$(`#gun-state-${i}`).dataset.firing=String(guns[i]?.firing||false);}
  if(sim.checkpoint||p.health<=0){$('#beach-result').hidden=false;$('#beach-result-title').textContent=sim.checkpoint?'All six checkpoints secured.':'Vehicle disabled.';$('#beach-result-copy').textContent=sim.checkpoint?'The 1.2 km advance is complete. The command wall is secured. Inspect any sector or begin a fresh campaign.':'The vehicle is empty—no casualties. Retry your last secured checkpoint instead of repeating the entire advance.';}
 }
 $('#beach-start').addEventListener('click',()=>{sim.started=true;$('#beach-briefing').hidden=true;canvas.focus();});
 $('#beach-auto').addEventListener('click',()=>setAuto(!sim.auto));
 $('#beach-camera').addEventListener('click',()=>setOrbit(!orbit));
 $('#beach-map').addEventListener('click',()=>setOrbit(!(orbit&&inspectionMode==='campaign'),'campaign'));
 for(const b of document.querySelectorAll('[data-checkpoint-view]'))b.addEventListener('click',()=>setOrbit(true,'sector',Number(b.dataset.checkpointView)));
 const retry=()=>{respawnAtCheckpoint(sim);setAuto(true);setOrbit(false);$('#beach-briefing').hidden=true;$('#beach-result').hidden=true;$('#beach-pause').textContent='Pause';clear();sync();};
 $('#beach-retry').addEventListener('click',retry);$('#beach-retry-result').addEventListener('click',retry);
 $('#beach-pause').addEventListener('click',()=>{sim.paused=!sim.paused;$('#beach-pause').textContent=sim.paused?'Resume':'Pause';clear();sync();});
 for(const b of document.querySelectorAll('[data-beach-restart]'))b.addEventListener('click',reset);
 $('#beach-inspect-result').addEventListener('click',()=>{$('#beach-result').hidden=true;setOrbit(true);});
 for(const b of document.querySelectorAll('[data-beach-drive]')){
  const stop=()=>{touch.delete(b.dataset.beachDrive);b.classList.remove('held');};
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.add(b.dataset.beachDrive);b.classList.add('held');if(!['boost','brake'].includes(b.dataset.beachDrive))setAuto(false);});for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,stop);
 }
 window.addEventListener('keydown',e=>{
  if($('#demo-picker').open||e.target.closest?.('input,dialog'))return;if(['Space','Enter'].includes(e.code)&&e.target.closest?.('button'))return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!['Space','ShiftLeft','ShiftRight'].includes(e.code))setAuto(false);}
  if(e.code==='KeyC'&&!e.repeat)setAuto(!sim.auto);if(e.code==='KeyV'&&!e.repeat)setOrbit(!orbit);
 });window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);$('#switch-demo').addEventListener('click',clear);
 window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);camInstant=true;});
 canvas.addEventListener('pointerdown',()=>canvas.focus());canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;sim.paused=true;clear();window.dispatchEvent(new CustomEvent('radicle-startup-error',{detail:'The graphics context was interrupted. Reload to resume the beach landing.'}));});canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;ready=false;});
 const pressed=(...codes)=>codes.some(c=>keys.has(c)||touch.has(c));
 function place(view,state,half=false){const x=state.x,z=state.z;view.root.position.set(x,beachHeight(x,z)+(z>88?.15:0),z);view.root.rotation.y=-state.heading||0;view.root.rotation.x=(beachHeight(x,z-1)-beachHeight(x,z+1))*.35;if(half)view.root.rotation.z=-Math.sin(sim.time*7)*Math.min(Math.abs(sim.player.speed)*.0007,.008);}
 function frame(ms){requestAnimationFrame(frame);const dt=Math.min((ms-last)/1000||0,.08);last=ms;if(document.hidden||contextLost)return;
  const modal=$('#demo-picker').open;
  if(!modal&&!orbit)updateLanding(sim,{forward:pressed('KeyW','ArrowUp','forward'),reverse:pressed('KeyS','ArrowDown','reverse'),left:pressed('KeyA','ArrowLeft','left'),right:pressed('KeyD','ArrowRight','right'),boost:pressed('ShiftLeft','ShiftRight','boost'),brake:pressed('Space','brake')},dt);
  for(let i=0;i<3;i++){const t=sim.tanks[i];place(tanks[i],t);combat.wreck(tanks[i],t.destroyed);if(!t.destroyed)tanks[i].turret.rotation.y=Math.sin(sim.time*.09+i)*.10;tanks[i].treads.update(t.track);}
  place(player,sim.player,true);if(!sim.paused&&!orbit&&!modal)playerTrack+=dt*sim.player.speed;player.treads.update(playerTrack);for(let i=0;i<2;i++){place(escorts[i],sim.escorts[i]);escorts[i].treads.update(sim.tanks[i+1].track);}
  for(let i=0;i<wreckViews.length;i++){const w=sim.wrecks[i],view=wreckViews[i];view.root.visible=!!w&&(orbit||Math.abs(w.z-sim.player.z)<300);if(w){place(view,w);combat.wreck(view,true);}}
  const p=sim.player;world.updateVisibility(p.z,orbit);scene.fog.density=orbit?(inspectionMode==='campaign'?.00008:.0009):.0018;atmosphere.update(sim.time,sim.tanks);combat.update(sim,$('#beach-air-markers').checked);
  if(!orbit){const h=p.heading,v=Math.min(Math.abs(p.speed),10),portrait=innerWidth<600,dist=portrait?17:14,ahead=portrait?2.5:14;
   const targetPos=new T.Vector3(p.x-Math.sin(h)*dist,beachHeight(p.x,p.z)+8+v*.12,p.z+Math.cos(h)*dist),targetLook=new T.Vector3(p.x+Math.sin(h)*ahead,beachHeight(p.x,p.z)+1.4,p.z-Math.cos(h)*ahead);
   camera.position.lerp(targetPos,camInstant?1:1-Math.exp(-dt*4));controls.target.lerp(targetLook,camInstant?1:1-Math.exp(-dt*4));camera.lookAt(controls.target);camInstant=false;
  }else controls.update();
  sun.position.set(p.x-65,95,p.z+45);sun.target.position.set(p.x,0,p.z-20);sun.target.updateMatrixWorld();
  const wp=world.water.geometry.attributes.position;
  for(let i=0;i<wp.count;i++){const x=wp.getX(i),z=wp.getZ(i),fade=Math.min(1,Math.max(0,(z-77)/14));wp.setY(i,-.08+(Math.sin(x*.045+z*.11+ms*.00065)*.23+Math.sin(x*.13-z*.057+ms*.001)*.10)*fade);}wp.needsUpdate=true;
  if(Math.floor(ms/140)%2===0)world.water.geometry.computeVertexNormals();
  world.foam.forEach((f,i)=>{f.position.z=Math.sin(ms*.0003+i)*1.2;f.material.opacity=.35+Math.sin(ms*.0005+i)*.14;});
  // A bullet is a short moving streak, never a line joining bunker and target.
  let n=0;for(const q of sim.shots.slice(-64)){
   const length=Math.hypot(q.b.x-q.a.x,q.b.y-q.a.y,q.b.z-q.a.z),u=Math.min(1,q.age/q.duration),tail=Math.max(0,u-1.7/Math.max(1,length));
   for(const t of [tail,u]){tracerArray[n*3]=q.a.x+(q.b.x-q.a.x)*t;tracerArray[n*3+1]=q.a.y+(q.b.y-q.a.y)*t;tracerArray[n*3+2]=q.a.z+(q.b.z-q.a.z)*t;tracerColor[n*3]=1;tracerColor[n*3+1]=.65;tracerColor[n*3+2]=.28;n++;}
  }tracerGeo.setDrawRange(0,n);tracerGeo.attributes.position.needsUpdate=true;tracerGeo.attributes.color.needsUpdate=true;
  let sc=0;for(const q of sim.impacts.slice(-24))for(let j=0;j<3;j++){const age=.45-q.life;dummy.position.set(q.x+Math.sin(j*12)*age*2,q.y+age*(2+j)-age*age*9,q.z+Math.cos(j*13)*age*2);dummy.scale.setScalar(Math.max(.05,q.life)*1.3);dummy.updateMatrix();sparks.setMatrixAt(sc++,dummy.matrix);}sparks.count=sc;sparks.instanceMatrix.needsUpdate=true;
  for(let i=0;i<sim.guns.length;i++){
   const gun=sim.guns[i],b=world.bunkers[i];b.pivot.rotation.y=gun.yaw;b.flash.visible=gun.firing&&gun.shotClock>.105;
  }
  $('#beach-damage').style.opacity=String(sim.damage*1.8);
  uiTime+=dt;if(uiTime>.12){sync();uiTime=0;}
  renderer.render(scene,camera);if(!ready){ready=true;window.dispatchEvent(new Event('radicle-ready'));}
 }
 // Public read-only entry point for repeatable inspection/testing, not a second simulation.
 window.beachhead={get simulation(){return sim;},renderer,scene,camera,world,tanks,player,combat,controls,reset,setAuto,setOrbit,get inspectionMode(){return inspectionMode;}};
 // Kept local to this environment: the forest is never instantiated alongside it.
 window.beachhead.coverFrom=g=>coverFrom(sim,g);
 sync();requestAnimationFrame(frame);
}
