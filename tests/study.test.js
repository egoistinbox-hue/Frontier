import test from 'node:test';
import assert from 'node:assert/strict';
import { BranchGrowth, advanceGrowth } from '../src/branch-growth.js';
import { BranchSkin } from '../src/branch-mesh.js';
import { SurfaceGrowth, groundHeight, roadCenter } from '../src/surface-growth.js';
import { TestVehicle, ClearanceField } from '../src/vehicle.js';
import { MeshStandardMaterial } from 'three';

test('roadside branches grow incrementally from trunk sites with fixed deposited positions',()=>{
  const a=new BranchGrowth({seed:41}),b=new BranchGrowth({seed:41});a.warmup(15);b.warmup(15);
  assert.deepEqual(a.branches,b.branches);
  const initial=a.branches[0].points.map(p=>({...p})),length=a.branches[0].length;
  a.warmup(40);assert.ok(a.branches[0].length>length+4);
  assert.deepEqual(a.branches[0].points.slice(0,initial.length),initial);
  assert.ok(a.branches.some(branch=>branch.points.some(p=>Math.abs(p.x-roadCenter(p.z))<2)));
  assert.ok(a.branches.some(b=>b.parent!==null));assert.ok(a.branches.length<=a.maxBranches);
  for(const b of a.branches)for(const p of a.path(b)){assert.ok(p.y>=groundHeight(p.x,p.z)+.0649);assert.ok(Number.isFinite(p.x+p.y+p.z));}
});

test('accelerated time is not truncated and branches can be held independently',()=>{
  const roots=new SurfaceGrowth(),branches=new BranchGrowth();advanceGrowth(roots,branches,10,0);
  assert.ok(Math.abs(roots.time-10)<1e-8);assert.equal(branches.time,0);
  advanceGrowth(roots,branches,4,3);assert.ok(Math.abs(roots.time-14)<1e-8);assert.ok(Math.abs(branches.time-12)<1e-8);
});

test('root branching control changes future sites without relocating established wood',()=>{
  const sparse=new SurfaceGrowth({seed:23}),dense=new SurfaceGrowth({seed:23});sparse.branching=.3;dense.branching=2;
  sparse.warmup(42);dense.warmup(42);assert.ok(dense.roots.length>sparse.roots.length);
  const snapshot=dense.roots[0].points.map(p=>({...p}));dense.branching=.4;dense.warmup(3);
  assert.deepEqual(dense.roots[0].points.slice(0,snapshot.length),snapshot);
});

test('branch skin is finite, continuous, tapered and bounded',()=>{
  const system=new BranchGrowth();system.warmup(70);const skin=new BranchSkin(new MeshStandardMaterial());skin.update(system);
  assert.ok(skin.vertices>10000&&skin.vertices<skin.maxVertices);assert.ok(skin.geometry.drawRange.count>10000);
  for(const name of ['position','normal','uv']){
    const a=skin.geometry.attributes[name];for(let i=0;i<skin.vertices*a.itemSize;i++)assert.ok(Number.isFinite(a.array[i]));
  }
  for(let i=0;i<skin.geometry.drawRange.count;i++)assert.ok(skin.geometry.index.array[i]<skin.vertices);
  const b=system.branches[0];assert.equal(system.radiusAt(b,b.length),0);assert.ok(system.radiusAt(b,.2)>.05);
  skin.geometry.dispose();skin.mesh.material.dispose();
});

const emptyField=()=>new ClearanceField();
function drive(v,field,input,seconds){for(let i=0;i<seconds*60;i++)v.update(1/60,input,field);}
test('test vehicle drives, steers, brakes and reverses independently of growth',()=>{
  const v=new TestVehicle(),field=emptyField(),z=v.z;drive(v,field,{throttle:1},1);assert.ok(v.z<z-.6&&v.speed>1);
  drive(v,field,{throttle:1,steering:1},1);assert.ok(v.heading>.2);assert.ok(v.x>.3);
  drive(v,field,{brake:true},1);assert.ok(v.speed<.01);
  const distance=v.distance;drive(v,field,{throttle:-1},1);assert.ok(v.distance<distance-.6);
  v.reset();assert.equal(v.z,5);assert.equal(v.heading,0);assert.equal(v.speed,0);
});

test('vehicle stops for low branches and mature roots, but clears overhead wood',()=>{
  for(const kind of ['Branch','Root']){
    const field=emptyField(),v=new TestVehicle();
    for(let x=-1.5;x<1.6;x+=.12)field.add({x,y:kind==='Root'?.22:1.2,z:0,radius:kind==='Root'?.22:.12,kind});
    drive(v,field,{throttle:1},4);assert.ok(v.z>1.4);assert.equal(v.contact,kind);assert.equal(v.speed,0);
    const stopped=v.z;drive(v,field,{throttle:-1},1);assert.ok(v.z>stopped+.6);
  }
  const field=emptyField(),v=new TestVehicle();
  for(let x=-1.5;x<1.6;x+=.12)field.add({x,y:3,z:0,radius:.2,kind:'Branch'});
  drive(v,field,{throttle:1},4);assert.ok(v.z< -3);assert.equal(v.contact,null);
});

test('small surface roots affect wheel support rather than blocking the chassis',()=>{
  const field=emptyField();field.add({x:.63,y:.06,z:0,radius:.05,kind:'Root'});
  assert.ok(field.wheelHeight(.63,0)>.1);assert.equal(field.contact(0,0,0).kind,null);
});

test('indexed clearance field includes roots, tree branches and static obstacles',()=>{
  const roots=new SurfaceGrowth(),branches=new BranchGrowth();roots.warmup(20);branches.warmup(20);
  const field=new ClearanceField();field.rebuild(roots,branches);const all=[...field.cells.values()].flat();
  for(const kind of ['Root','Branch','Trunk','Rock'])assert.ok(all.some(p=>p.kind===kind));
});
