import {yieldWork} from '../shared/loading-work.mjs';
import {createSpotlight} from './spotlight.mjs?v=20261129-interactions';

const base = new URL('../../', import.meta.url);
const loadJSON = async (path, signal) => {
  const url=new URL(path,base);
  url.searchParams.set('v','20261129-interactions');
  const response=await fetch(url,{signal});
  if(!response.ok) throw new Error('Tour configuration unavailable');
  return response.json();
};

let occupied=false, styles;
function loadStyles() {
  return styles??=new Promise((resolve,reject)=>{
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=new URL('css/app-case-study.css?v=20261129-meetab',base);
    link.onload=resolve;
    link.onerror=()=>{styles=null;link.remove();reject(new Error('Tour styles are unavailable'));};
    document.head.append(link);
  });
}
async function readyAdapter(iframe, signal) {
  const start=performance.now();
  while(!iframe.contentWindow.caseStudyPresentation){
    signal.throwIfAborted();
    if(performance.now()-start>4000)throw new Error('Presentation adapter unavailable');
    await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  return iframe.contentWindow.caseStudyPresentation;
}
export async function openAppStudy(config, trigger, showroomBridge, {signal,track}) {
  if (occupied) throw Error('Tour already open');
  await loadStyles();
  signal.throwIfAborted();
  if (occupied) throw Error('Tour already open');
  occupied=true;
  const root=document.documentElement;
  const previousFlag=root.hasAttribute('data-case-study-active');
  const scrollY=window.scrollY;
  const life=new AbortController();
  const options={signal:life.signal};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const dialog=document.createElement('dialog');
  dialog.className='app-study';
  dialog.setAttribute('aria-label',config.title+' case study');
  dialog.innerHTML=`
    <button type="button" class="app-study-close" aria-label="Close case study">×</button>
    <div class="app-study-layout" hidden>
      <div class="app-study-visual">
        <div class="app-study-device"><div class="app-study-screen"></div></div>
      </div>
      <section class="app-study-panel" aria-label="Tour steps">
        <div class="app-study-number"></div>
        <p class="app-study-error" role="status"></p>
        <div class="app-study-copy" aria-live="polite" aria-atomic="true" tabindex="0">
          <h2></h2><p></p><ul hidden></ul>
        </div>
        <nav class="app-study-dots" aria-label="Jump to a step"></nav>
        <div class="app-study-actions">
          <button type="button" class="app-study-prev">Previous</button>
          <button type="button" class="app-study-next">Next</button>
        </div>
      </section>
    </div>`;
  const $=selector=>dialog.querySelector(selector);
  const closeButton=$('.app-study-close');
  const layout=$('.app-study-layout'), device=$('.app-study-device'), screen=$('.app-study-screen');
  const panel=$('.app-study-panel'), copy=$('.app-study-copy'), dots=$('.app-study-dots'), counter=$('.app-study-number');
  const previous=$('.app-study-prev'), next=$('.app-study-next');
  let iframe, adapter, spotlight, observer, updateFrame=0, scrollTimer=0;
  let active=0, busy=false, queued=null, request, data, model, lastGeometry='';
  let closed=false, mountingDevice, activated=false;

  async function close() {
    if(closed)return;
    closed=true;
    life.abort();
    clearTimeout(scrollTimer);
    cancelAnimationFrame(updateFrame);
    observer?.disconnect();
    if(activated)await spotlight?.clear({closing:true});
    spotlight?.dispose();
    dialog.close();
    dialog.remove();
    if(activated&&!previousFlag)delete root.dataset.caseStudyActive;
    const restoreDevice=await mountingDevice?.catch(()=>null);
    await restoreDevice?.();
    occupied=false;
    if(activated){
      window.scrollTo({top:scrollY,behavior:'instant'});
      trigger.focus({preventScroll:true});
    }
  }
  closeButton.addEventListener('click',close,options);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();},options);
  dialog.addEventListener('click',event=>{
    const outsideLive=dialog.classList.contains('app-study-live') &&
      !event.target.closest('.app-study-panel,.app-study-device,.app-study-close,.app-study-loading');
    if(event.target===dialog||outsideLive)close();
  },options);
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if(!adapter||panel.inert||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    requested(active+(event.key==='ArrowRight'?1:-1));
  },options);
  document.body.append(dialog);
  dialog.classList.add('is-staging');
  dialog.show();
  signal.addEventListener('abort',close,{once:true,signal:life.signal});

  function position(highlight, animate=false) {
    const {clientWidth:width,clientHeight:height}=screen;
    if(!width||!height)return;
    const viewport=adapter.screen.getBoundingClientRect();
    screen.style.setProperty('--screen-scale-x',width/data.width);
    screen.style.setProperty('--screen-scale-y',height/data.height);
    const radius=model?width*model.radius:Math.min(data.screenRadius*width/data.width,width/2,height/2);
    screen.style.setProperty('--screen-radius',radius+'px');
    const rectangles=adapter.geometry(highlight.targets).slice(0,highlight.limit??Infinity);
    const arrowLayout=highlight.arrow?[screen,copy].map(element=>{
      const {x,y}=element.getBoundingClientRect();
      return [x,y];
    }):null;
    const signature=JSON.stringify([highlight,rectangles,width,height,arrowLayout]);
    if(signature===lastGeometry&&!animate)return;
    lastGeometry=signature;
    spotlight.set(highlight,rectangles,viewport.width,viewport.height,radius,animate,motion.matches);
    const arrow=highlight.arrow&&adapter.geometry([highlight.arrow])[0];
    spotlight.point(copy,arrow,viewport.width,viewport.height,animate&&!motion.matches);
    device.toggleAttribute('data-glow',highlight.mode==='device');
  }
  function scheduleGeometry(){
    cancelAnimationFrame(updateFrame);
    updateFrame=requestAnimationFrame(()=>{
      if(!busy&&!closed)position(data.steps[active].highlight);
    });
  }
  function text(step){
    const content=document.documentElement.lang==='ka'&&step.ka?step.ka:step;
    $('h2').textContent=content.title;
    $('.app-study-copy p').textContent=content.body;
    const list=$('ul');
    list.replaceChildren(...(content.details??[]).map(item=>{
      const row=document.createElement('li');
      row.textContent=item;
      return row;
    }));
    list.hidden=!list.childElementCount;
    copy.scrollTop=0;
  }
  function renderControls(){
    const pad=value=>String(value).padStart(2,'0');
    counter.textContent=`${pad(active+1)} / ${pad(data.steps.length)}`;
    for(const [index,button] of Array.from(dots.children).entries()){
      if(index===active)button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
    previous.disabled=active===0;
    next.textContent=active===data.steps.length-1?'Finish':'Next';
  }
  async function requested(index, jump=false) {
    if(!data||closed||index<0||index>=data.steps.length||index===active&&!(busy&&jump&&adapter.interruptible))return;
    if(busy){
      spotlight.commit();
      if(!jump)return;
      if(!adapter.interruptible){queued=index;return;}
      request.abort();
    }
    const operation=new AbortController();
    request=operation;
    const actionSignal=adapter.interruptible?AbortSignal.any([life.signal,operation.signal]):life.signal;
    busy=true;
    $('.app-study-error').textContent='';
    dialog.setAttribute('aria-busy','true');
    const old=data.steps[active], step=data.steps[index];
    try{
      await spotlight.clear();
      if(actionSignal.aborted)return;
      await adapter.apply(step,{direction:jump?'jump':index>active?'next':'previous',previous:old,signal:actionSignal});
      if(actionSignal.aborted)return;
      active=index;
      text(step);
      renderControls();
      position(step.highlight,true);
      next.focus({preventScroll:true});
    }catch(error){
      if(actionSignal.aborted)return;
      // Recover to the last complete state if a real app action fails.
      await adapter.apply(old,{direction:'jump',signal:actionSignal}).catch(()=>{});
      if(actionSignal.aborted)return;
      position(old.highlight);
      $('.app-study-error').textContent='This step could not open. Try again or choose another step.';
    }finally{
      if(request===operation){
        busy=false;
        dialog.removeAttribute('aria-busy');
        if(queued!==null&&!closed){
          const index=queued;
          queued=null;
          requested(index,true);
        }
      }
    }
  }
  previous.addEventListener('click',()=>requested(active-1),options);
  next.addEventListener('click',()=>{
    if(busy){spotlight.commit();return;}
    if(active===data.steps.length-1)close();
    else requested(active+1);
  },options);
  try {
    const [deviceConfig,steps]=await Promise.all([loadJSON(config.device,life.signal),loadJSON(config.steps,life.signal)]);
    signal.throwIfAborted();
    track('data',1);
    data={...deviceConfig,steps};
    dialog.style.setProperty('--study-accent',data.accent);
    dialog.style.setProperty('--cs-accent',data.accent);
    dialog.dataset.device=data.type;
    dialog.style.setProperty('--demo-aspect',data.width/data.height);
    device.style.setProperty('--model-aspect',data.modelAspect);
    screen.style.setProperty('--demo-width',data.width+'px');
    screen.style.setProperty('--demo-height',data.height+'px');
    try {model=await showroomBridge?.appDevice?.(data.projectId);} catch {model=null;}
    if(closed)return;
    if(model){
      dialog.classList.add('app-study-live');
      device.dataset.showroomModel='';
      device.style.setProperty('--live-screen-aspect',data.width/data.height);
    }
    iframe=document.createElement('iframe');
    iframe.title=data.name+' guided demonstration';
    iframe.tabIndex=-1;
    iframe.setAttribute('aria-hidden','true');
    if(data.type==='tablet')iframe.inert=true;
    const demoURL=new URL(data.demo,base);
    demoURL.searchParams.set('deferInitialScreen','1');
    demoURL.searchParams.set('v','20261129-interactions');
    iframe.src=demoURL;
    await new Promise((resolve,reject)=>{
      iframe.addEventListener('load',resolve,{once:true,...options});
      iframe.addEventListener('error',reject,{once:true,...options});
      life.signal.addEventListener('abort',reject,{once:true});
      screen.append(iframe);
    });
    signal.throwIfAborted();
    track('frame',1);
    if(data.adapter==='meetab'){
      const {createAdapter}=await import('../projects/meetab/adapter.mjs');
      adapter=await createAdapter(iframe,life.signal);
    }else adapter=await readyAdapter(iframe,life.signal);
    if(adapter?.version!==1)throw new Error('Presentation adapter unavailable');
    track('handshake',1);
    spotlight=createSpotlight(screen, dialog,{tablet:data.type==='tablet'});
    steps.forEach((step,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label',`Step ${index+1}. ${step.title}`);
      button.addEventListener('click',()=>requested(index,true),options);
      dots.append(button);
    });
    await adapter.apply(steps[0],{direction:'jump'});
    await iframe.contentDocument.fonts.ready;
    track('fonts',1);
    layout.hidden=false;
    const images=[...iframe.contentDocument.images].filter(image=>{
      const {top,bottom,width}=image.getBoundingClientRect();
      return width>0&&bottom>0&&top<data.height;
    });
    let decoded=0;
    await Promise.all(images.map(async image=>{
      await image.decode();
      signal.throwIfAborted();
      track('images',++decoded/images.length);
    }));
    await yieldWork();
    track('images',1,'Almost there…');
    signal.throwIfAborted();
    text(steps[0]);
    renderControls();
    return {async activate(){
      activated=true;
      root.dataset.caseStudyActive='true';
      dialog.close();
      dialog.classList.remove('is-staging');
      dialog.showModal();
      position(steps[0].highlight);
      if(model){
        panel.inert=true;
        mountingDevice=model.mount(screen,device);
        await mountingDevice;
        if(closed)return;
        panel.inert=false;
        lastGeometry='';
        position(steps[0].highlight);
      }
    observer=new ResizeObserver(scheduleGeometry);
    observer.observe(screen);
    observer.observe(copy);
    observer.observe(adapter.screen);
    adapter.scrollSource.addEventListener('scroll',()=>{
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(scheduleGeometry,100);
    },options);
    window.addEventListener('orientationchange',scheduleGeometry,options);
    window.addEventListener('resize',scheduleGeometry,options);
    },focus:()=>next.focus({preventScroll:true})};
  } catch(error) {
    await close();
    throw error;
  }
}
