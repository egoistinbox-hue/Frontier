import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),guard=html.match(/<script id="startup-guard">([\s\S]*?)<\/script>/)[1];
function fixture(){
  const events={},elements={},timers=[];let reloaded=false;
  for(const id of ['startup-status','startup-title','startup-message','startup-open','startup-reload'])elements[id]={hidden:false,dataset:{state:'loading'},textContent:'',addEventListener(name,fn){this[name]=fn;}};
  runInNewContext(guard,{document:{getElementById:id=>elements[id]},window:{addEventListener:(name,fn)=>events[name]=fn},location:{href:'https://preview.invalid/#roots',reload(){reloaded=true;}},setTimeout:fn=>{timers.push(fn);return 1;},clearTimeout(){}});
  return {events,elements,timers,reloaded:()=>reloaded};
}
test('startup indicator waits for a rendered frame, then hides and offers the same URL in a new tab',()=>{
  const f=fixture();assert.equal(f.elements['startup-status'].hidden,false);assert.equal(f.elements['startup-open'].href,'https://preview.invalid/#roots');f.events['radicle-ready']();assert.equal(f.elements['startup-status'].hidden,true);assert.equal(f.elements['startup-status'].dataset.state,'ready');f.elements['startup-reload'].click();assert.equal(f.reloaded(),true);
});
test('startup failures and slow loads retain a visible, text-only recovery panel',()=>{
  const f=fixture();f.timers[0]();assert.equal(f.elements['startup-status'].dataset.state,'slow');f.events.error({message:'Graphics unavailable <example>'});assert.equal(f.elements['startup-status'].dataset.state,'error');assert.equal(f.elements['startup-message'].textContent,'Graphics unavailable <example>');f.events['radicle-ready']();f.events['radicle-startup-error']({detail:'Context interrupted'});assert.equal(f.elements['startup-status'].hidden,false);assert.equal(f.elements['startup-message'].textContent,'Context interrupted');
});
test('critical loading and no-script messages exist without application JavaScript or imported CSS',()=>{
  assert.ok(html.indexOf('<style>')<html.indexOf('rel="stylesheet"'));assert.ok(html.includes('<noscript>'));assert.ok(html.includes('id="startup-status"'));assert.ok(html.indexOf('id="startup-guard"')<html.indexOf('src="/src/main.js"'));
});
