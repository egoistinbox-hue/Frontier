import { Vector3, MathUtils } from 'three';
import { randomGenerator } from './growth.js';

export const TRACK_LENGTH = 1450;
export const ROAD_HALF_WIDTH = 6;
export const DIFFICULTIES = {
  trail: { cruise: 24, boost: 34, growthTime: 2.6, damage: 20, steer: 8.7 },
  surge: { cruise: 30, boost: 41, growthTime: 2.3, damage: 26, steer: 10 },
};
export const clamp = MathUtils.clamp;
export function roadCenter(s) { return Math.sin(s * .008) * 13 + Math.sin(s * .022) * 3.8; }
export function roadSlope(s) { return Math.cos(s * .008) * .104 + Math.cos(s * .022) * .0836; }
export function roadHeight(s) { return Math.sin(s * .014) * .42 + Math.sin(s * .031) * .13; }
export function roadPoint(s, lateral = 0, height = 0, out = new Vector3()) {
  const derivative = roadSlope(s), norm = Math.sqrt(1 + derivative * derivative);
  return out.set(roadCenter(s) + lateral / norm, roadHeight(s) + height, -s + lateral * derivative / norm);
}
function bezier(a,b,c,d,t) {
  const u=1-t;
  return new Vector3().addScaledVector(a,u*u*u).addScaledVector(b,3*u*u*t).addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t);
}
function sampledCurve(a,b,c,d,count=42) {
  return Array.from({length:count+1},(_,i)=>bezier(a,b,c,d,i/count));
}
export function createHazards(seed=2841) {
  const rand=randomGenerator(seed), hazards=[];
  for(let i=0;i<20;i++) {
    const side=i%2===0?1:-1, type=i%3===1?'branch':'root';
    const distance=78+i*(1280/19)+(rand()-.5)*9;
    const reach=2.05+rand()*.5;
    const v=(x,y,z)=>new Vector3(x*side,y,z);
    const main=type==='root'
      ?sampledCurve(v(7.65,-.42,2),v(5.1,1.2,3),v(.1,.8,-1),v(-reach,.18,-2.2))
      :sampledCurve(v(7.8,3.85,4),v(6.5,1.3,2),v(1.1,.8,-1),v(-reach,.92,-1.7));
    const curves=[{points:main,start:0,duration:1,radius:type==='root'?.34:.27}];
    for(let j=0;j<5;j++) {
      const t=.24+j*.135, p=main[Math.floor(t*(main.length-1))].clone();
      const extension=(j%2===0?1:-1)*(1.05+rand()*.8), end=p.clone().add(new Vector3(-side*(.45+rand()*.55),type==='root'?-.22:.3,extension));
      end.x=side*clamp(side*(p.x-side*(.45+rand()*.55)),-2.6,7.8);
      end.y=Math.max(.08,end.y);
      const c1=p.clone().add(new Vector3(-side*.4,.22,extension*.2));
      const c2=end.clone().add(new Vector3(side*.3,.12,-extension*.25));
      curves.push({points:sampledCurve(p,c1,c2,end,12),start:t*.75+.14,duration:.3,radius:.105-j*.009});
    }
    hazards.push({id:i,side,type,distance,curves,growth:0,active:false,hit:false,passed:false,near:false});
  }
  return hazards;
}

/** The exact same clipped segments feed both rendering and collision detection. */
export function forEachGrownSegment(hazard,callback) {
  for(const curve of hazard.curves) {
    const progress=clamp((hazard.growth-curve.start)/curve.duration,0,1);
    if(progress<=0)continue;
    const total=curve.points.length-1, length=progress*total, end=Math.min(total,Math.ceil(length));
    for(let i=0;i<end;i++) {
      const fraction=clamp(length-i,0,1);
      if(fraction<.001)continue;
      const a=curve.points[i], b=curve.points[i+1].clone().lerp(a,1-fraction);
      const taper=1-(i+.5)/total;
      callback(a,b,curve.radius*(.12+.88*Math.pow(taper,.75)),i===end-1,curve===hazard.curves[0]);
    }
  }
}

// Closest distance between finite 3D segments (Ericson, Real-Time Collision Detection).
export function segmentDistanceSquared(p1,q1,p2,q2) {
  const d1=q1.clone().sub(p1),d2=q2.clone().sub(p2),r=p1.clone().sub(p2);
  const a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r); let s,t;
  if(a<=1e-10&&e<=1e-10)return r.lengthSq();
  if(a<=1e-10){s=0;t=clamp(f/e,0,1);}
  else {const c=d1.dot(r);if(e<=1e-10){t=0;s=clamp(-c/a,0,1);}else{const b=d1.dot(d2),denom=a*e-b*b;s=denom!==0?clamp((b*f-c*e)/denom,0,1):0;t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a,0,1);}else if(t>1){t=1;s=clamp((b-c)/a,0,1);}}}
  return r.addScaledVector(d1,s).addScaledVector(d2,-t).lengthSq();
}
export function hitsHazard(hazard,oldLateral,newLateral,oldDistance,newDistance) {
  if(hazard.growth<=0)return {hit:false,near:false};
  let hit=false,near=false;
  // Three overlapping swept spheres form the buggy's collision capsule.
  for(const offset of [-.85,0,.85]) {
    const a=new Vector3(oldLateral,.73,oldDistance+offset-hazard.distance);
    const b=new Vector3(newLateral,.73,newDistance+offset-hazard.distance);
    forEachGrownSegment(hazard,(p,q,radius)=>{
      const d=segmentDistanceSquared(a,b,p,q);
      if(d<(.68+radius)**2)hit=true;
      else if(d<(1.35+radius)**2)near=true;
    });
    if(hit)break;
  }
  return {hit,near};
}
export function formatTime(seconds) {
  const hundredths=Math.floor(Math.max(0,seconds)*100);
  return `${String(Math.floor(hundredths/6000)).padStart(2,'0')}:${String(Math.floor(hundredths/100)%60).padStart(2,'0')}.${String(hundredths%100).padStart(2,'0')}`;
}

export class ForestRace {
  constructor({seed=2841,difficulty='trail'}={}) {this.reset(seed,difficulty);}
  reset(seed=this.seed,difficulty=this.difficulty) {
    this.seed=seed;this.difficulty=difficulty;this.settings=DIFFICULTIES[difficulty];
    this.hazards=createHazards(seed);this.state='ready';this.distance=0;this.lateral=0;this.lateralVelocity=0;
    this.speed=0;this.elapsed=0;this.integrity=100;this.boost=100;this.boosting=false;this.braking=false;
    this.score=0;this.combo=0;this.cleared=0;this.hits=0;this.invulnerable=0;this.impact=0;
    this.countdown=3;this.events=[];this.offroad=false;
  }
  start(){if(this.state==='ready'){this.state='countdown';this.countdown=3;}}
  pause(){if(this.state==='running'||this.state==='countdown'){this.previousState=this.state;this.state='paused';}}
  resume(){if(this.state==='paused')this.state=this.previousState||'running';}
  update(dt,input={}) {
    if(this.state==='ready'||this.state==='paused'||this.state==='finished'||this.state==='crashed')return;
    dt=clamp(dt,0,.1);
    if(this.state==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.state='running';this.events.push({type:'go'});}return;}
    // Fixed-size integration prevents fast cars from tunnelling through growing wood.
    const steps=Math.max(1,Math.ceil(dt/(1/90)));for(let i=0;i<steps;i++){if(this.state!=='running')break;this.step(dt/steps,input);}
  }
  step(dt,input) {
    this.elapsed+=dt;this.invulnerable=Math.max(0,this.invulnerable-dt);this.impact=Math.max(0,this.impact-dt*2.4);
    const oldDistance=this.distance,oldLateral=this.lateral;
    this.braking=!!input.brake;
    this.boosting=!!input.boost&&this.boost>1&&!this.braking;
    this.boost=clamp(this.boost+(this.boosting?-31:12)*dt,0,100);
    this.offroad=Math.abs(this.lateral)>5.45;
    const target=this.braking?8:(this.boosting?this.settings.boost:this.settings.cruise)*(this.offroad?.58:1);
    const acceleration=this.braking?28:this.boosting?14:8.5;
    this.speed+=clamp(target-this.speed,-acceleration*dt,acceleration*dt);
    const steer=(input.right?1:0)-(input.left?1:0),steerAuthority=this.settings.steer*clamp(this.speed/14,.25,1);
    const desired=steer*steerAuthority;
    this.lateralVelocity+=(desired-this.lateralVelocity)*(1-Math.exp(-dt*8));
    this.lateral=clamp(this.lateral+this.lateralVelocity*dt,-7.05,7.05);
    this.distance=Math.min(TRACK_LENGTH,this.distance+this.speed*dt);
    for(const h of this.hazards) {
      const ahead=h.distance-this.distance;
      if(ahead<96&&!h.passed){h.active=true;h.growth=clamp(h.growth+dt/this.settings.growthTime,0,1);}
      if(!h.hit&&!h.passed&&Math.abs(ahead)<9){
        const collision=hitsHazard(h,oldLateral,this.lateral,oldDistance,this.distance);h.near ||= collision.near;
        if(collision.hit&&this.invulnerable<=0){h.hit=true;this.hits++;this.combo=0;this.integrity=Math.max(0,this.integrity-this.settings.damage);this.speed*=.52;this.invulnerable=1.15;this.impact=1;this.score=Math.max(0,this.score-100);this.events.push({type:'hit',hazard:h});}
      }
      if(ahead < -9&&!h.passed){h.passed=true;if(!h.hit){this.cleared++;this.combo++;const bonus=200+Math.min(this.combo,5)*50+(h.near?100:0);this.score+=bonus;this.events.push({type:h.near?'near':'clear',bonus});}}
    }
    if(this.integrity<=0){this.state='crashed';this.events.push({type:'crashed'});}
    else if(this.distance>=TRACK_LENGTH){this.state='finished';this.score+=Math.round(this.integrity*10+Math.max(0,100-this.elapsed)*20);this.events.push({type:'finished'});}
  }
  get nextHazard(){return this.hazards.find(h=>!h.passed&&h.distance-this.distance> -7)||null;}
  get sector(){return this.distance<TRACK_LENGTH/3?0:this.distance<TRACK_LENGTH*2/3?1:2;}
}
