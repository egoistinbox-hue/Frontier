import { launchBrowser } from './browser-support.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const browser=await launchBrowser(),errors=[];
const url=(process.env.TEST_URL||'http://localhost:5173').replace(/#.*$/,'')+'#forest';
function track(page){page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/multiple instances of three/i.test(m.text()))errors.push(m.text());});}
async function range(page,id,value){await page.locator(id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},String(value));}
async function canvasFocus(page){await page.locator('canvas').focus();}
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}});track(page);await page.goto(url);
  await page.waitForFunction(()=>window.radicle?.skin.vertices>0&&radicle.branchSkin.vertices>0);
  assert.equal(await page.title(),'Radicle — Growth Study');assert.equal(await page.locator('canvas').count(),1);assert.equal(await page.locator('#failure').isVisible(),false);
  assert.equal(await page.locator('#race-hud,[id*=countdown],[id*=score]').count(),0);assert.ok(await page.locator('#lab').isVisible());
  const initial=await page.evaluate(()=>radicle.simulation.time);await page.waitForFunction(t=>radicle.simulation.time>t+.1,initial);
  await canvasFocus(page);await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>radicle.paused),true);
  assert.ok(await page.evaluate(()=>radicle.sprouts.sprouted.length>0&&radicle.sproutSkin.vertices>0&&!radicle.scene.getObjectByName('path-sprouting-trees')));
  const paused=await page.evaluate(()=>radicle.simulation.time);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>radicle.simulation.time),paused);
  await page.screenshot({path:'.playwright/growth-study.png',timeout:120000});
  await page.evaluate(()=>{radicle.renderer.setPixelRatio(.5);radicle.renderer.shadowMap.enabled=false;});
  await page.locator('#step').click();assert.ok(Math.abs(await page.evaluate(()=>radicle.simulation.time)-paused-10)<1e-7);assert.equal(await page.evaluate(()=>radicle.paused),true);
  await range(page,'#root-branching',2);assert.equal(await page.evaluate(()=>radicle.simulation.branching),2);
  await range(page,'#branch-rate',0);const bt=await page.evaluate(()=>radicle.branches.time);
  const vz=await page.evaluate(()=>radicle.vehicle.z);await page.locator('#growth-speed').focus();await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');assert.ok(await page.evaluate(()=>radicle.speed>127));assert.equal(await page.evaluate(()=>radicle.vehicle.z),vz);
  await page.locator('#pause').click();const t=await page.evaluate(()=>radicle.simulation.time);await page.waitForFunction(t=>radicle.simulation.time>t+.3,t);
  assert.equal(await page.evaluate(()=>radicle.branches.time),bt);await page.locator('#pause').click();await range(page,'#growth-speed',1);await range(page,'#branch-rate',1);
  await page.locator('[data-speed="32"]').click();assert.equal(await page.evaluate(()=>radicle.speed),32);await page.locator('[data-speed="128"]').click();assert.equal(await page.evaluate(()=>radicle.speed),128);await range(page,'#growth-speed',1);await page.locator('#restart').click();
  const age=await page.evaluate(()=>radicle.simulation.time);await canvasFocus(page);
  for(const key of ['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ']) {
    const p=await page.evaluate(()=>radicle.camera.position.toArray());await page.keyboard.down(key);
    await page.waitForFunction(p=>Math.hypot(...radicle.camera.position.toArray().map((n,i)=>n-p[i]))>.12,p);await page.keyboard.up(key);
  }
  assert.equal(await page.evaluate(()=>radicle.simulation.time),age);assert.equal(await page.evaluate(()=>radicle.vehicle.z),vz);
  await page.locator('#follow-camera').click();await canvasFocus(page);const cp=await page.evaluate(()=>radicle.camera.position.toArray());
  await page.keyboard.down('ArrowUp');await page.waitForFunction(z=>radicle.vehicle.z<z-.4,vz);
  await page.keyboard.down('ArrowRight');await page.waitForFunction(()=>radicle.vehicle.heading>.03);
  await page.keyboard.up('ArrowUp');await page.keyboard.up('ArrowRight');await page.keyboard.down('KeyB');await page.waitForFunction(()=>radicle.vehicle.speed<.02);await page.keyboard.up('KeyB');
  assert.equal(await page.evaluate(()=>radicle.cameraMode),'follow');assert.ok(await page.evaluate(p=>radicle.camera.position.distanceTo({x:p[0],y:p[1],z:p[2]})>.2,cp));
  await page.locator('#reset-vehicle').click();assert.equal(await page.evaluate(()=>radicle.vehicle.z),5);
  await page.locator('#drive-mode').click();assert.equal(await page.evaluate(()=>radicle.cameraMode),'drive');assert.equal(await page.evaluate(()=>radicle.paused),true);assert.equal(await page.locator('#drive-mode-bar').isVisible(),true);assert.equal(await page.locator('#panel-body').isVisible(),false);
  const driveStart=await page.evaluate(()=>radicle.vehicle.z);await page.keyboard.down('KeyW');await page.waitForFunction(z=>radicle.vehicle.z<z-.25,driveStart);await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyB');await page.waitForFunction(()=>radicle.vehicle.speed<.02);await page.keyboard.up('KeyB');
  await page.screenshot({path:'.playwright/oak-drive-mode.png',timeout:120000});await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>radicle.cameraMode),'free');assert.equal(await page.locator('#drive-mode-bar').isVisible(),false);assert.equal(await page.evaluate(()=>radicle.controls.enabled),true);
  await canvasFocus(page);await page.keyboard.down('KeyW');await page.waitForFunction(()=>radicle.cameraMode==='free');await page.keyboard.up('KeyW');
  await page.locator('#seed').fill('4201');await page.locator('#restart').click();assert.equal(await page.evaluate(()=>radicle.simulation.seed),4201);assert.equal(await page.evaluate(()=>radicle.branches.seed),4201);
  assert.ok(Math.abs(await page.evaluate(()=>radicle.simulation.time)-6)<1e-6);assert.equal(await page.evaluate(()=>radicle.sprouts.sprouted.length),0);
  for(let i=0;i<5;i++)await page.locator('#step').click();
  assert.ok(await page.evaluate(()=>radicle.branches.branches.some(b=>b.points.some(p=>Math.abs(p.x)<2))));
  assert.ok(await page.evaluate(()=>radicle.branchSkin.vertices>10000&&radicle.skin.vertices>15000));
  assert.ok(await page.evaluate(()=>radicle.branches.branches.filter(b=>b.habit==='road-sweeper').length===8));
  assert.ok(await page.evaluate(()=>radicle.branches.branches.some(b=>b.habit==='road-sweeper'&&radicle.branches.path(b).some(p=>Math.abs(p.x)<4&&p.y<.6))));
  assert.ok(await page.evaluate(()=>new Set(radicle.simulation.roots.filter(r=>r.arch).map(r=>r.arch.peak.toFixed(3))).size>1));
  assert.ok(await page.evaluate(()=>radicle.sprouts.sprouted.length>=12&&radicle.sproutSkin.vertices>10000));
  assert.ok(await page.evaluate(()=>radicle.sprouts.roots.spatial&&radicle.sprouts.roots.roots.every(r=>!r.arch)&&Array.from(radicle.sproutSkin.geometry.attributes.position.array.subarray(0,radicle.sproutSkin.vertices*3)).every(Number.isFinite)));
  assert.ok(await page.evaluate(()=>radicle.sprouts.sites.every(s=>s.kind==='roots')&&radicle.sprouts.roots.roots.every(r=>r.points.every(p=>Number.isFinite(p.x+p.y+p.z)))&&radicle.sprouts.roots.roots.some(r=>radicle.sprouts.roots.path(r).some(p=>radicle.sprouts.roots.elevationAt(r,p.s)>2.5))&&!radicle.sprouts.shoots&&![...radicle.field.cells.values()].flat().some(p=>p.kind==='Sapling')));
  await page.locator('#free-camera').click();
  await page.locator('#oak-controls summary').click();await range(page,'#gravity',2);assert.equal(await page.evaluate(()=>radicle.branches.gravity),2);await range(page,'#crinkle',1.7);assert.equal(await page.evaluate(()=>radicle.branches.crinkle),1.7);
  await range(page,'#gravity',1);await range(page,'#crinkle',1);await page.locator('#oak-controls summary').click();
  assert.ok(await page.evaluate(()=>radicle.simulation.roots.some(r=>r.arch&&radicle.simulation.elevationAt(r,r.arch.start+r.arch.span/2)>2.5)));
  const resources=await page.evaluate(()=>radicle.simulation.resources.length);
  // Reframe for a resource-click and mature screenshot, independently of driving tests.
  await page.evaluate(()=>{radicle.camera.position.set(9.8,9.8,10.8);radicle.controls.target.set(0,.5,-.2);radicle.controls.update();radicle.camera.updateMatrixWorld(true);});
  const point=await page.evaluate(()=>{const p=radicle.camera.position.clone().set(0,.03,1).project(radicle.camera),r=document.querySelector('canvas').getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};});
  await page.mouse.click(point.x,point.y);assert.ok(await page.evaluate(n=>radicle.simulation.resources.length>n,resources));
  await page.screenshot({path:'.playwright/growth-study-mature.png',timeout:120000});
  await page.locator('#panel-toggle').click();assert.equal(await page.locator('#panel-body').isVisible(),false);
  const camera=await page.evaluate(()=>radicle.camera.position.toArray());await page.mouse.move(850,400);await page.mouse.down();await page.mouse.move(720,435,{steps:5});await page.mouse.up();await page.waitForFunction(p=>Math.abs(radicle.camera.position.x-p[0])>.02,camera);
  console.log('PASS desktop: 128x and speed presets, lab clock/branching, gravity/crinkle, oak forks and root arches, deposited 3D path-root sprouting (finite mesh, no forced arch envelopes or sapling meshes/colliders), camera/vehicle/follow, dedicated WASD drive mode + Escape, resource click, collapse/orbit, no JS or shader errors.');await page.close();

  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}),mobile=await context.newPage();track(mobile);
  await mobile.goto(url);await mobile.waitForFunction(()=>window.radicle?.branchSkin.vertices>0);await mobile.keyboard.press('Space');
  await mobile.evaluate(()=>{radicle.renderer.setPixelRatio(.5);radicle.renderer.shadowMap.enabled=false;});
  assert.equal(await mobile.locator('#panel-body').isVisible(),false);assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const distance=await mobile.evaluate(()=>radicle.camera.position.distanceTo(radicle.controls.target)),session=await context.newCDPSession(mobile);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:100,y:330,id:1},{x:280,y:550,id:2}]});
  for(let i=1;i<=5;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:100-i*4,y:330-i*4,id:1},{x:280+i*4,y:550+i*4,id:2}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.waitForFunction(d=>Math.abs(radicle.camera.position.distanceTo(radicle.controls.target)-d)>.02,distance);
  await mobile.locator('#panel-toggle').click();await mobile.locator('#drive-pad summary').click();
  const forward=mobile.locator('#drive-pad [data-drive=forward]');await forward.scrollIntoViewIfNeeded();const rect=await forward.boundingBox();const z=await mobile.evaluate(()=>radicle.vehicle.z);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]});await mobile.waitForFunction(z=>radicle.vehicle.z<z-.12,z);await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.locator('#drive-mode').click();assert.equal(await mobile.evaluate(()=>radicle.cameraMode),'drive');assert.equal(await mobile.locator('#panel-body').isVisible(),false);await mobile.screenshot({path:'.playwright/growth-study-mobile.png',timeout:120000});await mobile.locator('#exit-drive').click();assert.equal(await mobile.evaluate(()=>radicle.cameraMode),'free');await context.close();console.log('PASS mobile: collapsed controls, no horizontal overflow, real pinch navigation and touch driving.');
  const offline=await browser.newPage({viewport:{width:1000,height:800}});track(offline);await offline.goto('file://'+resolve('deliverables/radicle.html')+'#forest');await offline.waitForFunction(()=>window.radicle?.branchSkin.vertices>0);assert.equal(await offline.title(),'Radicle — Growth Study');await offline.close();assert.deepEqual(errors,[]);console.log('PASS standalone: local offline growth study opens with vehicle, branches and controls.');
} finally {await browser.close();}
