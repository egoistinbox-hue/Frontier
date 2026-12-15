import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ForestRace, TRACK_LENGTH, createHazards, forEachGrownSegment, hitsHazard, roadPoint, roadSlope, segmentDistanceSquared, formatTime } from '../src/race.js';

function running(options) { const r=new ForestRace(options);r.start();for(let i=0;i<32;i++)r.update(.1);return r; }
function driveClean(r, boost=false) {
  for(let i=0;i<15000;i++) {
    const target=r.nextHazard?-r.nextHazard.side*4.65:0;
    const error=target-r.lateral-r.lateralVelocity*.14;
    r.update(1/90,{left:error<-.12,right:error>.12,boost});
    if(['finished','crashed'].includes(r.state))break;
  }
}
test('race remains still until started, counts down, and pauses all simulation',()=>{
  const r=new ForestRace();r.update(.1,{boost:true});assert.equal(r.distance,0);assert.equal(r.state,'ready');
  r.start();r.update(.1);assert.equal(r.state,'countdown');assert.equal(r.elapsed,0);
  r.pause();const countdown=r.countdown;r.update(.1);assert.equal(r.countdown,countdown);r.resume();
  for(let i=0;i<32;i++)r.update(.1);assert.equal(r.state,'running');
  r.update(.1);r.pause();const snapshot=JSON.stringify({distance:r.distance,elapsed:r.elapsed,hazards:r.hazards,boost:r.boost});
  r.update(.1,{boost:true,left:true});assert.equal(JSON.stringify({distance:r.distance,elapsed:r.elapsed,hazards:r.hazards,boost:r.boost}),snapshot);
});
test('seeded twenty-zone schedule alternates gaps and includes roots and branches',()=>{
  const a=createHazards(22),b=createHazards(22),c=createHazards(23);
  assert.deepEqual(a,b);assert.notDeepEqual(a,c);assert.equal(a.length,20);
  assert.ok(a.some(h=>h.type==='branch'));assert.ok(a.some(h=>h.type==='root'));
  a.forEach((h,i)=>{assert.equal(h.growth,0);assert.equal(h.side,i%2===0?1:-1);assert.ok(h.distance<TRACK_LENGTH-60);if(i)assert.ok(h.distance-a[i-1].distance>55);});
});
test('ungrown wood has no collider; collision and rendering share clipped segments',()=>{
  for(const h of createHazards().slice(0,2)) {
    let count=0;forEachGrownSegment(h,()=>count++);assert.equal(count,0);
    assert.equal(hitsHazard(h,0,0,h.distance-12,h.distance+12).hit,false);
    h.growth=.1;assert.equal(hitsHazard(h,0,0,h.distance-12,h.distance+12).hit,false);
    h.growth=1;forEachGrownSegment(h,()=>count++);assert.ok(count>60);
    assert.equal(hitsHazard(h,0,0,h.distance-12,h.distance+12).hit,true,'a swept car must hit a fully extended road obstacle');
  }
});
test('every hazard leaves a genuine collision-free gap on the indicated side',()=>{
  for(const h of createHazards(8042)) {
    h.growth=1;const safe=-h.side*4.65;
    assert.equal(hitsHazard(h,safe,safe,h.distance-12,h.distance+12).hit,false);
    forEachGrownSegment(h,(a,b,r)=>{assert.ok(h.side*a.x>=-2.61);assert.ok(h.side*b.x>=-2.61);assert.ok(r>0&&Number.isFinite(r));});
  }
});
test('growth activates near the driver and changes over time, not all at load',()=>{
  const r=running();assert.equal(r.hazards[10].growth,0);
  for(let i=0;i<20;i++)r.update(.1);
  assert.ok(r.hazards[0].growth>0);assert.equal(r.hazards[10].growth,0);
});
test('steering, boost reserve, regenerative recharge and braking alter the race',()=>{
  const r=running();for(let i=0;i<25;i++)r.update(.1);
  const cruise=r.speed;r.update(.1,{right:true});assert.ok(r.lateral>0);
  for(let i=0;i<10;i++)r.update(.1,{boost:true});assert.ok(r.speed>cruise);assert.ok(r.boost<100);
  const reserve=r.boost,speed=r.speed;for(let i=0;i<10;i++)r.update(.1,{brake:true});assert.ok(r.speed<speed);assert.ok(r.boost>reserve);
});
test('wood strikes cause one damage event per obstacle and can end a run',()=>{
  const r=running();let first=null;
  for(let i=0;i<1000;i++){r.update(.1);if(r.hits===1&&!first)first={integrity:r.integrity,speed:r.speed};if(r.state==='crashed')break;}
  assert.ok(first);assert.equal(first.integrity,80);assert.ok(first.speed<24);assert.equal(r.state,'crashed');assert.equal(r.integrity,0);assert.equal(r.hits,5);
  const d=r.distance;r.update(.1,{boost:true});assert.equal(r.distance,d);
});
test('a clean racing line can complete both difficulties without unavoidable hits',()=>{
  for(const difficulty of ['trail','surge']) {
    const r=running({difficulty});driveClean(r,difficulty==='surge');
    assert.equal(r.state,'finished',difficulty);assert.equal(r.distance,TRACK_LENGTH);assert.equal(r.hits,0);assert.equal(r.cleared,20);assert.equal(r.integrity,100);assert.ok(r.score>9000);assert.ok(r.elapsed<75);
  }
});
test('retry restores all growth, damage, countdown and scoring state',()=>{
  const r=running();for(let i=0;i<80;i++)r.update(.1);r.reset();
  assert.equal(r.state,'ready');assert.equal(r.distance,0);assert.equal(r.integrity,100);assert.equal(r.boost,100);assert.equal(r.score,0);assert.ok(r.hazards.every(h=>!h.hit&&!h.active&&h.growth===0));assert.deepEqual(r.events,[]);
});
test('road coordinates remain orthogonal and times format consistently',()=>{
  const a=roadPoint(100,0),b=roadPoint(100,1),normal=b.sub(a);const tangent=new Vector3(roadSlope(100),0,-1).normalize();
  assert.ok(Math.abs(normal.dot(tangent))<1e-10);assert.ok(Math.abs(normal.length()-1)<1e-10);
  assert.equal(formatTime(65.437),'01:05.43');assert.equal(formatTime(0),'00:00.00');
  assert.equal(segmentDistanceSquared(new Vector3(-1,0,0),new Vector3(1,0,0),new Vector3(0,-1,0),new Vector3(0,1,0)),0);
});
