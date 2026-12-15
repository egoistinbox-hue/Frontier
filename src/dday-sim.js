import {laneX,laneHeading,insideBarrier,moundHeight,staticBoxes,LANE_CENTERS,BATTLEFIELD,CHECKPOINTS,BUNKER_POSITIONS,ridgeHeight} from './beach-layout.js';
/** Fictional vehicle-only battlefield. Sea +Z; the checkpoint wall is -Z. */
export const BEACH={shore:BATTLEFIELD.shore,wall:BATTLEFIELD.finish,minX:BATTLEFIELD.minX,maxX:BATTLEFIELD.maxX,start:BATTLEFIELD.start};
export {CHECKPOINTS,BATTLEFIELD};
export const activeGuns=s=>s.guns.filter(g=>g.sector===Math.min(5,s.checkpointIndex));
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function beachHeight(x,z){
 if(z>78)return -.14-(z-78)*.017;
 const rise=.12+(78-z)*.006;
 if(z<BEACH.wall-18)return rise+Math.min(40,(-z+BEACH.wall-18)*.12);
 return rise+Math.sin(x*.026+z*.018)*.45+Math.sin(z*.033)*.35+moundHeight(x,z)+ridgeHeight(z);
}
export const BEACH_OBSTACLES=(()=>{let seed=918;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const result=[];for(let i=0;i<470;i++){const x=-185+r()*370,z=65-r()*1160,heading=r()*Math.PI;if(LANE_CENTERS.some(l=>Math.abs(x-laneX(l,z))<7)||insideBarrier(x,z,2))continue;result.push({x,z,heading,radius:1.6});}return Object.freeze(result.map(Object.freeze));})();
export const FIELD_BOXES=Object.freeze(staticBoxes(beachHeight));
export function segmentBox(a,b,box){
 if(box.yaw){const c=Math.cos(box.yaw),s=Math.sin(box.yaw),local=p=>({x:(p.x-box.x)*c-(p.z-box.z)*s,y:p.y,z:(p.x-box.x)*s+(p.z-box.z)*c});return segmentBox(local(a),local(b),{...box,x:0,z:0,yaw:0});}
 let lo=0,hi=1;
 for(const axis of ['x','y','z']){const d=b[axis]-a[axis],min=box[axis]-box['h'+axis],max=box[axis]+box['h'+axis];if(Math.abs(d)<1e-9){if(a[axis]<min||a[axis]>max)return null;}else{let p=(min-a[axis])/d,q=(max-a[axis])/d;if(p>q)[p,q]=[q,p];lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return null;}}
 return lo;
}
export function tankBox(t){const s=Math.abs(Math.sin(t.heading||0)),c=Math.abs(Math.cos(t.heading||0));return {x:t.x,y:beachHeight(t.x,t.z)+1.45,z:t.z,hx:1.95*c+3.7*s,hy:1.5,hz:3.7*c+1.95*s};}
export const BUNKER_SITES=BUNKER_POSITIONS;
export function makeLanding(){
 return {time:0,paused:false,started:false,checkpoint:false,status:'landing',damage:0,cover:false,coverTank:null,auto:true,distance:94-CHECKPOINTS[0].captureZ,checkpointIndex:0,completedCheckpoints:[],lastCheckpoint:null,rally:null,noticeUntil:0,wrecks:[],impacts:[],shots:[],explosions:[],planes:[],nextPlane:9,planeCount:0,
  player:{x:-53,z:94,heading:0,speed:0,health:100},
  tanks:LANE_CENTERS.map((x,i)=>({id:i,base:x,x,z:80+i*5,speed:0,heading:0,track:0,health:100,destroyed:false})),
  escorts:[{x:1,z:103,tank:1,heading:0},{x:57,z:106,tank:2,heading:0}],
  guns:BUNKER_SITES.map((p,i)=>({...p,z:p.z+6,y:beachHeight(p.x,p.z)+2.67,yaw:0,phase:i*.65,firing:false,aimError:1,shotClock:0})),
  volley:0,accumulator:0};
}
export function coverFrom(sim,gun,target=sim.player){
 const a={x:gun.x,y:gun.y,z:gun.z},b={x:target.x,y:beachHeight(target.x,target.z)+.85,z:target.z};let nearest=null,at=1;
 for(const tank of [...sim.tanks,...sim.wrecks]){const hit=segmentBox(a,b,tankBox(tank));if(hit!==null&&hit<at){at=hit;nearest=tank;}}
 return nearest;
}
export function fieldCoverFrom(gun,target){
 const a={x:gun.x,y:gun.y,z:gun.z},b={x:target.x,y:beachHeight(target.x,target.z)+.85,z:target.z};return FIELD_BOXES.some(box=>box.z>=Math.min(a.z,b.z)-25&&box.z<=Math.max(a.z,b.z)+25&&segmentBox(a,b,box)!==null);
}
export function blocked(sim,x,z){
 if(x<BEACH.minX||x>BEACH.maxX||z>111||z<BEACH.wall+3||insideBarrier(x,z))return true;
 return [...sim.tanks,...sim.wrecks].some(t=>{const b=tankBox(t);return Math.abs(x-t.x)<b.hx+1.1&&Math.abs(z-t.z)<b.hz+1.4;})||BEACH_OBSTACLES.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+1.1);
}
export function damageTank(sim,tank,amount){
 if(tank.destroyed)return false;tank.health=Math.max(0,tank.health-amount);
 if(tank.health>0)return false;tank.destroyed=true;tank.speed=0;tank.destroyedAt=sim.time;
 sim.explosions.push({x:tank.x,y:beachHeight(tank.x,tank.z)+1.4,z:tank.z,age:0,kind:'tank',radius:6});return true;
}
export function explodeAt(sim,x,z,power=120,radius=10){
 sim.explosions.push({x,y:beachHeight(x,z)+.4,z,age:0,kind:'aircraft',radius});
 for(const t of sim.tanks){const d=Math.hypot(t.x-x,t.z-z);if(d<radius)damageTank(sim,t,power*(1-d/radius));}
 const d=Math.hypot(sim.player.x-x,sim.player.z-z);if(d<radius&&!sim.checkpoint){sim.player.health=Math.max(0,sim.player.health-power*.45*(1-d/radius));sim.damage=.4;}
}
function lerp(a,b,t){return a+(b-a)*t;}
export function planePosition(plane,time){
 const age=time-plane.spawn;if(!plane.lock){const t=clamp(age/4,0,1);return {x:lerp(plane.start.x,plane.approach.x,t),y:lerp(plane.start.y,plane.approach.y,t),z:lerp(plane.start.z,plane.approach.z,t)};}
 const u=clamp((time-plane.lockTime)/6,0,1),v=1-u,a=plane.lock,b=plane.target;
 return {x:v*v*v*a.x+3*v*v*u*(a.x+plane.side*15)+3*v*u*u*(b.x+plane.side*8)+u*u*u*b.x,
 y:v*v*v*a.y+3*v*v*u*(a.y+5)+3*v*u*u*(b.y+23)+u*u*u*b.y,
 z:v*v*v*a.z+3*v*v*u*(a.z+35)+3*v*u*u*(b.z-15)+u*u*u*b.z};
}
function updatePlanes(s,dt){
 if(s.time>=s.nextPlane&&s.planes.length<3){const id=s.planeCount++,side=id%2?1:-1;
  s.planes.push({id,spawn:s.time,side,tankId:id%3===0?2:id%3===1?1:null,start:{x:s.player.x+side*140,y:beachHeight(s.player.x,s.player.z)+52,z:s.player.z-340},approach:{x:s.player.x+side*60,y:beachHeight(s.player.x,s.player.z)+32,z:s.player.z-155},lock:null,crashed:false});s.nextPlane=s.time+27;}
 for(const plane of s.planes){
  if(plane.crashed)continue;
  if(!plane.lock&&s.time-plane.spawn>=4){
   plane.lock=planePosition(plane,s.time);plane.lockTime=s.time;const t=plane.tankId===null?s.player:s.tanks[plane.tankId];
   const z=t.z-(t.destroyed?0:t.speed)*6,x=plane.tankId===null?t.x:laneX(t.base,z);
   // Six seconds of fixed ground warning. No retargeting once the dive commits.
   plane.target={x,y:beachHeight(x,z),z};
  }
  if(plane.lock&&s.time-plane.lockTime>=6){plane.crashed=true;plane.crashTime=s.time;explodeAt(s,plane.target.x,plane.target.z,210,10);}
 }
 s.planes=s.planes.filter(p=>!p.crashed||s.time-p.crashTime<14);
 for(const e of s.explosions)e.age+=dt;s.explosions=s.explosions.filter(e=>e.age<12).slice(-16);
}
function updateShots(s,dt){
 for(const q of s.shots){q.age+=dt;q.life=q.duration-q.age;
  if(q.age>=q.duration&&!q.hit){q.hit=true;s.impacts.push({...q.b,life:.45,kind:q.kind});
   if(q.kind==='armor'){const t=s.tanks[q.tankId];if(t)damageTank(s,t,.22);}
   else if(q.kind!=='barrier'&&Math.hypot(q.b.x-s.player.x,q.b.z-s.player.z)<1.5&&!s.checkpoint){s.player.health=Math.max(0,s.player.health-.26);s.damage=.24;}
  }
 }
 s.shots=s.shots.filter(q=>!q.hit);for(const q of s.impacts)q.life-=dt;s.impacts=s.impacts.filter(q=>q.life>0);
}
/** Ordered, usable intermediate saves. Final checkpoint alone ends combat. */
function captureCheckpoints(s){
 while(s.checkpointIndex<CHECKPOINTS.length&&s.player.z<=CHECKPOINTS[s.checkpointIndex].captureZ){
  const cp=CHECKPOINTS[s.checkpointIndex++];s.completedCheckpoints.push(cp.id);s.lastCheckpoint={...cp};s.noticeUntil=s.time+6;
  s.player.health=Math.min(100,s.player.health+28);
  for(const t of s.tanks){
   if(t.destroyed){s.wrecks.push({...t});t.destroyed=false;t.z=cp.z-18-t.id*6;t.x=laneX(t.base,t.z);t.heading=laneHeading(t.base,t.z);t.speed=0;t.track=0;}
   t.health=100;
  }
  s.wrecks=s.wrecks.slice(-9);
  s.rally={index:s.checkpointIndex,time:s.time,completed:[...s.completedCheckpoints],checkpoint:{...cp}};
  if(s.checkpointIndex===CHECKPOINTS.length){s.checkpoint=true;s.status='checkpoint';s.player.speed=0;break;}
 }
}
export function respawnAtCheckpoint(s){
 if(s.rally?.index===6)return false;
 const saved=s.rally,wrecks=s.wrecks.map(w=>({...w}));Object.assign(s,makeLanding());s.started=true;
 if(!saved)return;s.checkpointIndex=saved.index;s.completedCheckpoints=[...saved.completed];s.lastCheckpoint={...saved.checkpoint};s.rally=saved;s.time=saved.time;s.nextPlane=s.time+14;s.wrecks=wrecks;
 const z=saved.checkpoint.z-16;s.player={x:laneX(-56,z),z,heading:laneHeading(-56,z),speed:0,health:100};
 for(const t of s.tanks){t.z=z-15-t.id*6;t.x=laneX(t.base,t.z);t.heading=laneHeading(t.base,t.z);}
 s.distance=s.checkpointIndex<6?s.player.z-CHECKPOINTS[s.checkpointIndex].captureZ:0;
 if(s.checkpointIndex===6){s.checkpoint=true;s.status='checkpoint';}
}
function step(s,input,dt){
 s.time+=dt;const p=s.player;
 for(const t of s.tanks){
  if(t.destroyed)continue;const stop=BEACH.wall+12+t.id*.65,tgt=t.z>stop&&t.z>p.z-32?5.2:0;t.speed+=(tgt-t.speed)*Math.min(1,dt*1.8);
  const oldX=t.x;t.z=Math.max(stop,t.z-t.speed*dt);t.x=laneX(t.base,t.z);t.heading=laneHeading(t.base,t.z);t.track+=Math.hypot(t.x-oldX,t.speed*dt);
 }
 for(const e of s.escorts){const t=s.tanks[e.tank];e.x+=(t.x-Math.sin(t.heading)*10-e.x)*Math.min(1,dt*1.4);e.z+=(t.z+Math.cos(t.heading)*10-e.z)*Math.min(1,dt*1.7);e.heading=t.heading;}
 let throttle=0,steer=0;
 if(s.auto){
  const t=s.tanks.find(t=>!t.destroyed)||s.tanks[0];if((t.z<BEACH.wall+15||t.destroyed)&&!s.finalDash)s.finalDash='flank';if(s.finalDash==='flank'&&p.x>t.x+8)s.finalDash='wall';
  const tx=s.finalDash?t.base+15:t.x-Math.sin(t.heading)*7.2,tz=s.finalDash==='wall'?BEACH.wall+5:s.finalDash==='flank'?BEACH.wall+20:t.z+Math.cos(t.heading)*7.2;
  const dx=tx-p.x,dz=p.z-tz,dist=Math.hypot(dx,dz),desired=Math.atan2(dx,dz);
  steer=clamp(angleDelta(p.heading,desired)*2,-1,1);throttle=dist>1?clamp(dist*.20,.12,.90):0;
 }else{throttle=(input.forward?1:0)-(input.reverse?1:0);steer=(input.right?1:0)-(input.left?1:0);}
 const max=input.boost&&!s.auto?13.5:s.auto?9.5:8.6,target=throttle*max*(throttle<0?.45:1),accel=input.brake?9:3.8;
 p.speed+=clamp(target-p.speed,-accel*dt,accel*dt);if(input.brake)p.speed*=Math.max(0,1-dt*6);
 p.heading+=steer*(.5+Math.min(Math.abs(p.speed),8)*.075)*dt*(p.speed<-.1?-1:1);
 const nx=p.x+Math.sin(p.heading)*p.speed*dt,nz=p.z-Math.cos(p.heading)*p.speed*dt;
 if(!blocked(s,nx,nz)){p.x=nx;p.z=nz;}else {if(!blocked(s,nx,p.z))p.x=nx;else if(!blocked(s,p.x,nz))p.z=nz;p.speed*=.75;}
 captureCheckpoints(s);s.distance=s.checkpoint?0:Math.max(0,p.z-CHECKPOINTS[s.checkpointIndex].captureZ);
 let covered=0,shield=null;
 for(const g of s.guns)g.firing=false;
 for(const [i,g] of activeGuns(s).entries()){
  const desired=Math.atan2(p.x-g.x,p.z-g.z),error=angleDelta(g.yaw,desired);g.yaw+=clamp(error,-.115*dt,.115*dt);g.aimError=Math.abs(angleDelta(g.yaw,desired));
  const cycle=(s.time+g.phase)%6.8;g.firing=cycle>2.4&&cycle<4.3&&g.aimError<.075&&!s.checkpoint&&Math.hypot(p.x-g.x,p.z-g.z)<260;
  const cover=coverFrom(s,g);if(cover||fieldCoverFrom(g,p)){covered++;if(cover)shield=cover.id;}g.shotClock-=dt;
  if(g.firing&&g.shotClock<=0){
   g.shotClock=.15;const a={x:g.x,y:g.y,z:g.z},range=Math.hypot(p.x-g.x,p.z-g.z),spread=Math.sin(s.volley*13.37+i*3)*.012;
   const b={x:g.x+Math.sin(g.yaw+spread)*range,y:beachHeight(p.x,p.z)+.8,z:g.z+Math.cos(g.yaw+spread)*range};let end=b,first=1,kind='sand',tankId=null;
   for(const t of [...s.tanks,...s.wrecks]){const at=segmentBox(a,b,tankBox(t));if(at!==null&&at<first){first=at;tankId=t.destroyed?null:t.id;kind='armor';}}
   for(const box of FIELD_BOXES){if(box.z<Math.min(a.z,b.z)-25||box.z>Math.max(a.z,b.z)+25)continue;const at=segmentBox(a,b,box);if(at!==null&&at<first){first=at;kind='barrier';tankId=null;}}
   if(first<1)end={x:a.x+(b.x-a.x)*first,y:a.y+(b.y-a.y)*first,z:a.z+(b.z-a.z)*first};
   const duration=Math.max(.025,Math.hypot(end.x-a.x,end.y-a.y,end.z-a.z)/260);
   s.shots.push({a,b:end,age:0,duration,life:duration,maxLife:duration,kind,tankId});s.volley++;
  }
 }
 updateShots(s,dt);updatePlanes(s,dt);
 s.cover=covered===activeGuns(s).length;s.coverTank=shield;s.status=s.checkpoint?'checkpoint':s.cover?'covered':p.z>78?'landing':'exposed';
 if(p.health<=0){s.status='disabled';p.speed=0;}s.damage=Math.max(0,s.damage-dt);
}
export function updateLanding(s,input={},dt=0){
 if(!s.started||s.paused||s.checkpoint||s.player.health<=0)return;s.accumulator+=Math.min(Math.max(dt,0),.15);
 while(s.accumulator>=1/60){step(s,input,1/60);s.accumulator-=1/60;}
}
