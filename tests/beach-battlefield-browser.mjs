import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {makeLanding,updateLanding} from '../src/dday-sim.js';
import {MAZE_BARRIERS,CHECKPOINTS} from '../src/beach-layout.js';
import {launchBrowser} from './browser-support.mjs';
const browser=await launchBrowser(),base=process.env.TEST_URL||'http://localhost:5173',errors=[];
function snapshot(seconds){const s=makeLanding();s.started=true;for(let i=0;i<seconds*60;i++)updateLanding(s,{},1/60);s.paused=true;return s;}
async function render(page){const n=await page.evaluate(()=>beachhead.renderer.info.render.frame);await page.waitForFunction(n=>beachhead.renderer.info.render.frame>n+1,n);}
async function capture(page,name){const c=await page.context().newCDPSession(page);const {data}=await c.send('Page.captureScreenshot',{format:'png',fromSurface:false});await writeFile(`.playwright/campaign-${name}.png`,Buffer.from(data,'base64'));await c.detach();}
try{
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{value:.5}));
 await page.goto(base+'#dday');await page.locator('#startup-status').waitFor({state:'hidden'});await page.locator('#beach-start').click();
 assert.equal(await page.locator('[data-checkpoint-view]').count(),6);assert.equal(await page.evaluate(()=>beachhead.world.bunkers.length),18);assert.equal(await page.evaluate(()=>beachhead.world.pillboxes.length),12);
 await page.locator('#beach-map').click();await render(page);assert.equal(await page.evaluate(()=>beachhead.inspectionMode),'campaign');await capture(page,'full-map');
 const b=MAZE_BARRIERS.find(b=>b.type==='parapet'&&b.sector===0);
 await page.evaluate(b=>{beachhead.setOrbit(true);beachhead.controls.target.set(b.x,1.6,b.z);beachhead.camera.position.set(b.x+15,12,b.z+24);beachhead.controls.update();},b);await render(page);await capture(page,'parapet-front');
 await page.evaluate(b=>{beachhead.controls.target.set(b.x,1.4,b.z);beachhead.camera.position.set(b.x-12,9,b.z-20);beachhead.controls.update();},b);await render(page);await capture(page,'recessed-walkway');
 await page.locator('[data-checkpoint-view="4"]').click();await render(page);assert.ok(await page.evaluate(()=>beachhead.controls.target.z<-700));await capture(page,'inner-sector');
 await page.evaluate(s=>Object.assign(beachhead.simulation,s),snapshot(82));await render(page);await page.waitForFunction(()=>document.querySelectorAll('[data-checkpoint-view][data-state=complete]').length===2);assert.equal(await page.locator('[data-checkpoint-view][data-state=complete]').count(),2);
 await page.evaluate(()=>{beachhead.simulation.player.health=0;});await page.locator('#beach-result').waitFor({state:'visible'});await page.locator('#beach-retry-result').click();await render(page);assert.equal(await page.evaluate(()=>beachhead.simulation.checkpointIndex),2);assert.equal(await page.evaluate(()=>beachhead.simulation.player.health),100);assert.ok(await page.evaluate(()=>beachhead.simulation.player.z<-300));assert.equal(await page.locator('#beach-briefing').isVisible(),false);
 await page.evaluate(s=>{Object.assign(beachhead.simulation,s);beachhead.setOrbit(true);},snapshot(238));await render(page);assert.equal(await page.evaluate(()=>beachhead.simulation.checkpoint),true);assert.equal(await page.evaluate(()=>beachhead.simulation.completedCheckpoints.length),6);await page.waitForFunction(()=>document.getElementById('beach-result-title').textContent.includes('six'));
 await page.evaluate(()=>beachhead.reset());await render(page);assert.equal(await page.evaluate(()=>beachhead.simulation.checkpointIndex),0);assert.equal(await page.evaluate(()=>beachhead.simulation.wrecks.length),0);assert.equal(await page.evaluate(()=>beachhead.combat.fireballs.count),0);
 assert.deepEqual(errors,[]);console.log('PASS long campaign: 18 gun bunkers, 12 pillboxes, six checkpoint UI/map sectors, reference glacis/rear-walkway captures, saved checkpoint recovery, complete campaign and clean reset.');
 console.log('Start-sector render budget:',await page.evaluate(()=>JSON.stringify(beachhead.renderer.info.render)));
 await page.close();
}finally{await browser.close();}
