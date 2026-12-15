import { launchBrowser } from './browser-support.mjs';
import assert from 'node:assert/strict';
const url=(process.env.TEST_URL||'http://localhost:5173').replace(/#.*$/,'')+'#forest';
const health=await fetch(new URL('/healthz',url));assert.equal(health.status,200);assert.equal((await health.json()).app,'radicle-surface-growth');
const browser=await launchBrowser();
try {
  const context=await browser.newContext({viewport:{width:1000,height:750}}),page=await context.newPage();page.setDefaultTimeout(90000);
  const requests=[],sockets=[],errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.resourceType());});page.on('websocket',s=>sockets.push(s.url()));
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/multiple instances of three/i.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{window.previewViolations=[];document.addEventListener('securitypolicyviolation',e=>window.previewViolations.push(e.effectiveDirective));});
  for(let i=0;i<2;i++) {
    const response=i===0?await page.goto(url):await page.reload();assert.equal(response.status(),200);assert.ok((response.headers()['content-security-policy']||response.headers()['content-security-policy-report-only']||'').includes("connect-src 'none'"));
    await page.waitForFunction(()=>window.radicle?.skin.vertices>0);assert.deepEqual(await page.evaluate(()=>window.previewViolations),[]);
    await page.evaluate(()=>{radicle.renderer.setPixelRatio(.4);radicle.renderer.shadowMap.enabled=false;});
  }
  await context.setOffline(true);const t=await page.evaluate(()=>radicle.simulation.time);await page.waitForFunction(t=>radicle.simulation.time>t+.1,t);
  await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>radicle.paused),true);
  assert.deepEqual(await page.evaluate(()=>window.previewViolations),[]);assert.deepEqual(sockets,[]);assert.deepEqual(errors,[]);assert.deepEqual(requests,['document','document']);
  console.log('PASS stable preview: configured CSP policy, reload, no WebSockets or extra requests; surface growth continues with network disabled.');
} finally {await browser.close();}
