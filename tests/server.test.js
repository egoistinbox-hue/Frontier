import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createGameServer } from '../scripts/serve.mjs';

const script='window.testGame = true;';
const html=`<!doctype html><html><head><meta charset="UTF-8"></head><body><script type="module">${script}</script></body></html>`;
async function fixture(t) {
  const server=createGameServer(html);
  await new Promise(resolve=>server.listen(0,'0.0.0.0',resolve));
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  return `http://127.0.0.1:${server.address().port}`;
}
test('production preview serves one self-contained document with hash-based script policy',async t=>{
  const base=await fixture(t),response=await fetch(base);
  assert.equal(response.status,200);assert.equal(await response.text(),html);
  const csp=response.headers.get('content-security-policy');
  const hash=createHash('sha256').update(script).digest('base64');
  assert.ok(csp.includes(`script-src 'sha256-${hash}'`));
  assert.ok(csp.includes("connect-src 'none'"));assert.ok(csp.includes("default-src 'none'"));
  assert.ok(!csp.includes('unsafe-eval'));assert.ok(!csp.includes('frame-ancestors'));
  assert.equal(response.headers.get('x-frame-options'),null);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
});
test('production preview accepts proxied hosts and serves fresh HTML on all game entry paths',async t=>{
  const base=await fixture(t);
  for(const path of ['/','/index.html','/radicle.html']){
    const response=await fetch(base+path,{headers:{Host:'sbx-preview.arena.site','Accept-Encoding':'identity'}});
    assert.equal(response.status,200);assert.equal(await response.text(),html);
  }
});
test('production preview supports gzip, HEAD, and health checks',async t=>{
  const base=await fixture(t),compressed=await fetch(base,{headers:{'Accept-Encoding':'gzip'}});
  assert.equal(compressed.headers.get('content-encoding'),'gzip');assert.equal(await compressed.text(),html);
  const plain=await fetch(base,{headers:{'Accept-Encoding':'gzip;q=0'}});
  assert.equal(plain.headers.get('content-encoding'),null);await plain.text();
  const head=await fetch(base,{method:'HEAD',headers:{'Accept-Encoding':'identity'}});
  assert.equal(head.status,200);assert.equal(head.headers.get('content-length'),String(Buffer.byteLength(html)));assert.equal(await head.text(),'');
  const health=await fetch(base+'/healthz');assert.deepEqual(await health.json(),{status:'ok',app:'radicle-surface-growth',mode:'production'});
});
test('production preview does not expose source files, development clients, or arbitrary paths',async t=>{
  const base=await fixture(t);
  for(const path of ['/@vite/client','/src/main.js','/package.json','/.git/config','/missing']){
    const response=await fetch(base+path);assert.equal(response.status,404);await response.text();
  }
  const post=await fetch(base,{method:'POST'});assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');await post.text();
});
test('production preview refuses development or external-script HTML',()=>{
  assert.throws(()=>createGameServer('<script src="/@vite/client"></script>'),/self-contained/);
  assert.throws(()=>createGameServer('<script src="https://example.invalid/game.js"></script>'),/self-contained/);
  assert.throws(()=>createGameServer('<html></html>'),/no inline script/);
});

test('embedded-preview compatibility is explicit and leaves the production policy strict by default',async t=>{
  const server=createGameServer(html,{embeddedPreview:true});await new Promise(resolve=>server.listen(0,'0.0.0.0',resolve));t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  const response=await fetch(`http://127.0.0.1:${server.address().port}/`);assert.equal(response.status,200);assert.equal(response.headers.get('content-security-policy'),null);assert.ok(response.headers.get('content-security-policy-report-only').includes('script-src'));assert.equal(response.headers.get('x-frame-options'),null);assert.equal(await response.text(),html);
});
