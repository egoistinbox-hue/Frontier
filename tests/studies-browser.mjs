import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launchBrowser } from './browser-support.mjs';
const browser=await launchBrowser(),base=process.env.TEST_URL||'http://localhost:5173',errors=[];
function track(page){page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});}
async function capture(page,name){const cdp=await page.context().newCDPSession(page);try{const result=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:false});await writeFile(`.playwright/studies-${name}.png`,Buffer.from(result.data,'base64'));}finally{await cdp.detach();}}
try{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});track(page);await page.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{value:.6}));
  const response=await page.goto(base);assert.equal(response.status(),200);assert.ok(!(await response.text()).includes('The inverted sea'));await page.waitForFunction(()=>window.radicle?.branchSkin.vertices>0);
  assert.equal(await page.evaluate(()=>typeof window.ocean),'undefined');assert.equal(await page.locator('#ocean-ui,#ocean-level-link').count(),0);assert.equal(await page.locator('[data-study]').count(),3);assert.equal(await page.evaluate(()=>radicle.activeStudy),'roots');assert.equal(await page.evaluate(()=>radicle.controls.enableDamping),false);
  await page.locator('canvas').focus();await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>radicle.paused),true);
  await page.evaluate(()=>{window.studyRenderer=radicle.renderer;window.studyToken='retained';});const before=await page.evaluate(()=>({time:radicle.simulation.time,seed:radicle.simulation.seed,x:radicle.vehicle.x,z:radicle.vehicle.z}));
  for(const name of ['roots','oaks','clearance']){
    await page.locator('#switch-demo').click();assert.equal(await page.locator('#demo-picker').evaluate(el=>el.open),true);
    await page.locator(`[data-study=${name}]`).click();assert.equal(await page.locator('#demo-picker').evaluate(el=>el.open),false);await page.waitForFunction(name=>radicle.activeStudy===name&&!radicle.transitioning,name);
    assert.equal(await page.locator(`[data-study=${name}]`).getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>radicle.renderer===window.studyRenderer),true);
    assert.deepEqual(await page.evaluate(()=>({time:radicle.simulation.time,seed:radicle.simulation.seed,x:radicle.vehicle.x,z:radicle.vehicle.z})),before);assert.equal(await page.evaluate(()=>radicle.cameraMode),'free');await capture(page,name);
  }
  await page.locator('#switch-demo').click();await capture(page,'picker');
  await page.keyboard.press('r');await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>radicle.paused),true);assert.deepEqual(await page.evaluate(()=>({time:radicle.simulation.time,seed:radicle.simulation.seed,x:radicle.vehicle.x,z:radicle.vehicle.z})),before);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#demo-picker').evaluate(el=>el.open),false);assert.equal(await page.locator('#switch-demo').evaluate(el=>el===document.activeElement),true);
  await page.locator('#switch-demo').click();await page.locator('#close-demo-picker').click();assert.equal(await page.locator('#demo-picker').evaluate(el=>el.open),false);
  await page.waitForTimeout(1200);const frames=await page.evaluate(()=>radicle.renderer.info.render.frame);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>radicle.renderer.info.render.frame),frames,'paused settled view should not redraw indefinitely');
  await page.locator('#drive-mode').click();assert.equal(await page.evaluate(()=>radicle.cameraMode),'drive');assert.equal(await page.locator('#study-dock').isVisible(),false);
  await page.evaluate(()=>{location.hash='#oaks';});await page.waitForFunction(()=>radicle.activeStudy==='oaks'&&radicle.cameraMode==='free');assert.equal(await page.evaluate(()=>window.studyToken),'retained');
  await page.evaluate(()=>{location.hash='#ocean';});await page.waitForFunction(()=>radicle.activeStudy==='roots'&&location.hash==='#roots');assert.equal(await page.evaluate(()=>window.studyToken),'retained');assert.equal(await page.locator('canvas').count(),1);await page.close();console.log('PASS study desktop: default roots, all three views, shared seed/time/renderer, legacy-link fallback, drive exit and idle rendering.');

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});track(mobile);await mobile.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{value:.4}));await mobile.goto(base+'#clearance');await mobile.waitForFunction(()=>window.radicle?.branchSkin.vertices>0);await mobile.locator('canvas').focus();await mobile.keyboard.press('Space');assert.equal(await mobile.evaluate(()=>radicle.activeStudy),'clearance');
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await mobile.locator('#switch-demo').click();await capture(mobile,'picker-mobile');await mobile.locator('#close-demo-picker').click();for(const name of ['roots','oaks','clearance']){await mobile.locator('#switch-demo').click();await mobile.locator(`[data-study=${name}]`).click();assert.equal(await mobile.locator('#demo-picker').evaluate(el=>el.open),false);assert.equal(await mobile.locator(`[data-study=${name}]`).getAttribute('aria-pressed'),'true');}
  const dock=await mobile.locator('#study-dock').boundingBox(),drive=await mobile.locator('#drive-mode').boundingBox();assert.ok(drive.y+drive.height<dock.y);await capture(mobile,'mobile');await mobile.locator('#drive-mode').click();assert.equal(await mobile.locator('#study-dock').isVisible(),false);await mobile.locator('#exit-drive').click();assert.equal(await mobile.locator('#study-dock').isVisible(),true);await mobile.close();console.log('PASS study mobile: all views reachable, no overflow or drive-control overlap.');

  const local=await browser.newPage({viewport:{width:700,height:600},reducedMotion:'reduce'});track(local);await local.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{value:.35}));await local.goto('file://'+resolve('deliverables/radicle.html')+'#oaks');await local.waitForFunction(()=>window.radicle?.branchSkin.vertices>0);assert.equal(await local.evaluate(()=>radicle.activeStudy),'oaks');assert.equal(await local.evaluate(()=>typeof window.ocean),'undefined');await local.close();assert.deepEqual(errors,[]);console.log('PASS study local file: root-only bundle, direct oak view, no JS/shader errors.');
}finally{await browser.close();}
