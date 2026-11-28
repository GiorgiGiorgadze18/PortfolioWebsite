import {afterPaint} from './loading-work.mjs';

const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let active;

// The graphic progress is derived from completed work. Frame transforms use
// CSS transitions, so there is no extra render loop while assets are pending.
export function createLoader(button,project,onCancel){
 const overlay=document.createElement('dialog');
 overlay.className='case-loader';
 overlay.setAttribute('aria-labelledby','case-loader-title');
 overlay.innerHTML=`
  <div class="case-loader-panel">
   <div class="case-loader-art" aria-hidden="true"></div>
   <h2 id="case-loader-title"></h2>
   <p class="case-loader-status" role="status" aria-live="polite">Loading assets…</p>
   <div class="case-loader-progress">
    <div class="case-loader-track" role="progressbar" aria-label="Case study loading" aria-busy="true" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    <span aria-hidden="true">0%</span>
   </div>
   <button type="button" data-loader-action="continue" hidden>Continue</button>
   <button type="button" data-loader-action="retry" hidden>Retry</button>
   <button type="button" data-loader-action="cancel">Cancel</button>
  </div>`;
 const art=overlay.querySelector('.case-loader-art');
 const bar=overlay.querySelector('[role=progressbar]');
 const status=overlay.querySelector('[role=status]');
 const percent=overlay.querySelector('.case-loader-progress span');
 const cancel=overlay.querySelector('[data-loader-action=cancel]');
 const proceed=overlay.querySelector('[data-loader-action=continue]');
 const retry=overlay.querySelector('[data-loader-action=retry]');
 const controller=new AbortController();
 let p=0, description, layers=[], removed=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

 function render(){
  overlay.style.setProperty('--p',p);
  bar.setAttribute('aria-valuenow',Math.floor(p*100));
  percent.textContent=Math.floor(p*100)+'%';
  if(description.loader==='spotlight'){
   art.style.setProperty('--beam',smooth(p/.3)*.9);
   art.style.setProperty('--pedestal',smooth((p-.1)/.3));
  }else{
   const spread=1-smooth((p-.86)/.14);
   art.firstElementChild.style.transform=`rotateX(${58*spread}deg) rotateZ(${-32*spread}deg)`;
   layers.forEach((layer,i)=>{
    const entry=clamp(p*Math.max(5,1+(layers.length-1)*.9)-i*.9);
    const depth=(i*24+(260-i*24)*(1-entry)**3)*spread;
    layer.style.transform=`translateZ(${depth}px)`;
    layer.style.opacity=entry;
   });
  }
 }
 function configure(config){
  if(description&&Object.keys(config).every(key=>config[key]===description[key]))return;
  description=config;
  overlay.style.setProperty('--cs-accent',config.color);
  overlay.querySelector('h2').textContent='Loading Case Study · '+config.name;
  art.className='case-loader-art case-loader-'+config.loader;
  if(config.loader==='spotlight'){
   art.style.setProperty('--device-ratio',config.aspect);
   art.innerHTML='<div class="case-loader-beam"></div><div class="case-loader-device"></div><div class="case-loader-pedestal"></div>';
  }else{
   const stack=document.createElement('div');
   stack.className='case-loader-stack';
   stack.style.setProperty('--art-ratio',config.aspect);
   layers=Array.from({length:config.count},(_,i)=>{
    const layer=document.createElement('div'),tag=document.createElement('span');
    layer.className='case-loader-layer';
    tag.textContent='L'+(i+1);
    layer.append(tag);
    stack.append(layer);
    return layer;
   });
   art.replaceChildren(stack);
  }
  render();
 }
 function remove(restore=false){
  if(removed)return;
  removed=true;
  overlay.close();
  overlay.remove();
  delete document.documentElement.dataset.caseStudyLoading;
  if(restore)button.focus({preventScroll:true});
 }
 function abort(){
  controller.abort();
  remove(true);
  onCancel?.();
 }
 cancel.onclick=abort;
 overlay.addEventListener('cancel',event=>{event.preventDefault();abort();});
 overlay.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();abort();}
 });
 configure(project);
 document.body.append(overlay);
 document.documentElement.dataset.caseStudyLoading='true';
 overlay.showModal(); // the top layer makes the unchanged underlying page inert
 cancel.focus({preventScroll:true});
 return {overlay,signal:controller.signal,abort,stopWork:()=>controller.abort(),remove,configure,status,proceed,retry,cancel,reduced,
  update(value){p=Math.max(p,clamp(value));render();},
  async finish(activate){
   bar.setAttribute('aria-busy','false');
   status.textContent='Ready';
   proceed.hidden=true;
   overlay.classList.add('is-complete');
   if(!reduced)await wait(200);
   controller.signal.throwIfAborted();
   // Native dialogs paint in top-layer order. Keep the loader above the new
   // presentation while the two cross-fade, within the same task.
   overlay.close();
   delete document.documentElement.dataset.caseStudyLoading;
   let activation;
   try{activation=activate?.();}
   finally{overlay.showModal();}
   cancel.hidden=true;
   if(!reduced){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    overlay.classList.add('is-handoff');
   }
   const fade=reduced?null:overlay.animate([{opacity:1},{opacity:0}],{duration:280,fill:'forwards',easing:'ease-out'}).finished;
   await Promise.all([activation,fade]);
   remove();
  }
 };
}

export function runLoader(button,appearance,prepare){
 if(active)return;
 const loader=createLoader(button,appearance,()=>clear());
 active=loader;
 const {signal}=loader;
 const start=performance.now();
 let slow=false,deadline;
 const clear=()=>{clearTimeout(deadline);if(active===loader)active=null;};
 function armDeadline(){
  deadline=setTimeout(()=>{
   slow=true;
   loader.status.textContent='Taking longer than usual';
   loader.proceed.hidden=false;
  },8000);
 }
 loader.proceed.onclick=()=>{
  slow=false;
  loader.proceed.hidden=true;
  loader.status.textContent='Still preparing…';
  armDeadline();
 };
 armDeadline();
 void (async()=>{
  try{
   await afterPaint();
   signal.throwIfAborted();
   const prepared=await prepare({signal,configure:loader.configure,report(value,label){
    if(signal.aborted)return;
    loader.update(Math.min(.99,value));
    if(label&&!slow&&loader.status.textContent!==label)loader.status.textContent=label;
   }});
   await wait(Math.max(0,600-(performance.now()-start)));
   signal.throwIfAborted();
   clearTimeout(deadline);
   loader.update(1);
   await loader.finish(prepared.activate);
   if(!signal.aborted)prepared.focus?.();
   clear();
  }catch(error){
   clearTimeout(deadline);
   if(signal.aborted)return;
   loader.stopWork();
   loader.overlay.getAnimations().forEach(animation=>animation.cancel());
   loader.overlay.classList.remove('is-handoff','is-complete');
   loader.overlay.querySelector('[role=progressbar]').setAttribute('aria-busy','false');
   loader.status.textContent='The case study could not load.';
   loader.proceed.hidden=true;
   loader.cancel.hidden=false;
   loader.cancel.textContent='Close';
   loader.retry.hidden=false;
   loader.retry.onclick=()=>{loader.abort();runLoader(button,appearance,prepare);};
   loader.retry.focus();
  }
 })();
}

export function progressTracker(report,weights){
 const progress={};
 return (key,fraction,label)=>{
  progress[key]=Math.max(progress[key]??0,clamp(fraction));
  report(Object.entries(weights).reduce((total,[name,weight])=>total+weight*(progress[name]??0),0),label);
 };
}
