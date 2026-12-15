import { startForest } from './forest.js';
import { startDday } from './dday.js';
import { resolveStudy } from './studies.js';

// Two genuinely separate environments; only one renderer/simulation is started.
const isBeach=()=>location.hash==='#dday';
const beach=isBeach();
const picker=document.getElementById('demo-picker');
document.getElementById('switch-demo').addEventListener('click',()=>picker.showModal());
document.getElementById('close-demo-picker').addEventListener('click',()=>picker.close());
picker.addEventListener('click',event=>{if(event.target===picker){const r=picker.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)picker.close();}});
for(const link of document.querySelectorAll('[data-environment]')){link.setAttribute('aria-current',String(link.dataset.environment===(beach?'dday':'forest')));link.addEventListener('click',()=>picker.close());}
if(beach)startDday();else startForest({study:resolveStudy(location.hash)});
window.addEventListener('hashchange',()=>{
  if(isBeach()!==beach){location.reload();return;}
  if(!beach)window.radicle.setStudy(resolveStudy(location.hash));
});
