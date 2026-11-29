import {PROJECTS} from '../../data/projects.mjs';
import {runLoader,progressTracker} from './loader.mjs?v=20261128-loaders';
import {responseJSON,loadImage} from './loading-work.mjs';

import {showroomBridge} from './showroom-bridge.mjs';

const registry=await fetch(new URL('../config.json',import.meta.url)).then(response=>response.json());
const projects=registry.projects;
const inspector=document.querySelector('#project-inspector');
const title=document.querySelector('#inspector-title');
const buttons=inspector.querySelector('.inspector-buttons');
const trigger=document.createElement('button');
trigger.type='button';
trigger.className='case-about';
trigger.textContent='About';
trigger.hidden=true;
trigger.dataset.caseScene='';
buttons.prepend(trigger);

const dialog=document.createElement('dialog');
dialog.className='case-study-dialog';
dialog.setAttribute('aria-label','Project composition study');
document.body.append(dialog);
dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
dialog.addEventListener('click',event=>{if(event.target===dialog)close();});

let frame, session, closing=false;
const root=document.documentElement;
const findSlug=name=>Object.keys(projects).find(slug=>projects[slug].published&&projects[slug].title===name);

function reveal(active){
 if(session!==active||!active.ready||!active.layersReady)return;
 dialog.classList.add('is-ready');
 frame.inert=false;
 frame.focus({preventScroll:true});
 frame.contentWindow.postMessage({type:'case-study:visible'},location.origin);
}

async function close(){
 if(!session||closing)return;
 closing=true;
 const active=session;
 session=null;
 active.abort.abort();
 if(active.activated){
  delete root.dataset.caseStudyActive;
  delete root.dataset.caseStudyPaused;
  delete root.dataset.caseStudyScene;
 }
 dialog.close();
 frame?.remove();
 if(active.entered){
  if(active.activated)await showroomBridge?.exit();
  else showroomBridge?.cancelPreparation();
 }
 if(active.activated){
  root.style.overflow=active.overflow;
  active.museum.style.minHeight=active.museumMinHeight;
  window.scrollTo({top:active.scrollY,behavior:'instant'});
 }
 closing=false;
 const control=active.trigger===trigger&&(inspector.inert||trigger.hidden)
  ? document.querySelector('[data-project-view=grid]') : active.trigger;
 if(active.activated)requestAnimationFrame(()=>requestAnimationFrame(()=>control.focus({preventScroll:true})));
}

function setFrameSource(active,scene){
 active.ready=false;
 frame.inert=true;
 frame.src='case-studies/'+projects[active.slug].preview+'?embedded=1&case='+
  encodeURIComponent(active.slug)+(scene?'&surface=showroom':'')+'&v=20261128-loaders';
}

async function useGridFallback(active){
 if(session!==active)return;
 active.abort.abort();
 active.scene=false;
 delete root.dataset.caseStudyScene;
 delete root.dataset.caseStudyPaused;
 dialog.classList.remove('is-scene','is-ready');
 await showroomBridge?.exit();
 if(session!==active)return;
 active.layersReady=true;
 setFrameSource(active,false);
}

const appearances=new Map();
const configs={...projects,...registry.appTours,...registry.appDetails};
const metadataURL=config=>new URL(config.device?'../../'+config.device:'../'+config.manifest,import.meta.url);
function projectAppearance(slug,manifest){
 const config=configs[slug], project=PROJECTS.find(p=>p.id===slug);
 return {
  name:config.shortTitle??manifest?.name??project.shortName??project.name,
  loader:manifest?.loader??(config.device?'spotlight':'layers'),
  aspect:manifest?.modelAspect??(manifest?.canvas?manifest.canvas[0]/manifest.canvas[1]:project.artAspect??(project.device==='phone'?.5:2.3/1.5175)),
  count:manifest?.layers?.length??4,
  color:manifest?.accent && config.device?manifest.accent:manifest?.frame?.color??project.accent
 };
}
async function readAppearance(slug,context){
 const url=metadataURL(configs[slug]);
 const manifest=appearances.get(slug)??await responseJSON(url,context.signal);
 const appearance=projectAppearance(slug,manifest);
 if(!configs[slug].device&&!manifest.frame?.color){
  const [{resolveFrame},image]=await Promise.all([
   import('./frame-style.mjs?v=20261128-loaders'),loadImage(new URL(manifest.original??manifest.layers[0].src,url),context.signal)
  ]);
  appearance.color=resolveFrame({},[image]).color;
 }
 context.configure(appearance);
 return manifest;
}
// Cache the small manifests during idle time so the first paint already knows
// the project's exact color and proportions. The click can still open immediately.
const primeAppearances=()=>{for(const [slug,config] of Object.entries(configs)){
 responseJSON(metadataURL(config)).then(data=>appearances.set(slug,data)).catch(()=>{});
}};
if(window.requestIdleCallback)requestIdleCallback(primeAppearances,{timeout:1200});
else setTimeout(primeAppearances,0);

function open(useScene,button,slug){
 if(session||closing||!projects[slug]?.published)return;
 runLoader(button,projectAppearance(slug,appearances.get(slug)),async context=>{
  const signal=context.signal;
  const museum=document.querySelector('.museum-section');
  const active={slug,trigger:button,scene:false,overflow:root.style.overflow,scrollY:window.scrollY,
   museum,museumMinHeight:museum.style.minHeight,abort:new AbortController(),ready:false,layersReady:false};
  session=active;
  signal.addEventListener('abort',()=>{if(session===active)void close();},{once:true});
  if(useScene)active.scene=active.entered=Boolean(await showroomBridge?.enter(slug));
  signal.throwIfAborted();
  const track=progressTracker(context.report,active.scene
   ?{manifest:.08,fonts:.07,frame:.06,presentation:.19,assets:.6}
   :{manifest:.08,fonts:.07,frame:.08,presentation:.77});
  const manifest=readAppearance(slug,context).then(()=>track('manifest',1,'Loading artwork…'));
  const fonts=document.fonts.ready.then(()=>track('fonts',1));
  dialog.classList.toggle('is-scene',active.scene);
  dialog.classList.remove('is-ready');
  dialog.classList.add('is-staging');
  frame=document.createElement('iframe');
  frame.title=projects[slug].shortTitle+' composition study';
  const frameLoaded=new Promise(resolve=>frame.addEventListener('load',()=>{track('frame',1);resolve();},{once:true}));
  const presentation=new Promise((resolve,reject)=>{
   active.presentationReady=resolve;
   active.presentationError=reject;
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  });
  active.track=track;
  setFrameSource(active,active.scene);
  dialog.append(frame);
  dialog.show();
  const assets=active.scene
   ?showroomBridge.loadLayers(active.abort.signal,value=>track('assets',value,'Preparing artwork layers…'))
   :Promise.resolve();
  try{await Promise.all([manifest,fonts,frameLoaded,presentation,assets]);}
  catch(error){if(session===active)await close();throw error;}
  signal.throwIfAborted();
  return {activate(){
   active.activated=true;
   root.style.overflow='hidden';
   root.dataset.caseStudyActive='true';
   if(active.scene){museum.style.minHeight=museum.offsetHeight+'px';root.dataset.caseStudyScene='true';}
   active.layersReady=true;
   dialog.close();
   dialog.classList.remove('is-staging');
   dialog.showModal();
   reveal(active);
  },focus:()=>frame?.focus({preventScroll:true})};
 });
}

function appTour(id){
 const tour=registry.appTours?.[id];
 const preview=new URLSearchParams(location.search).get('appStudy');
 return registry.caseStudies?.enabled&&tour&&(tour.published||preview===id)?tour:null;
}
function showAppTour(tour,control){
 const slug=tour.projectId;
 const started=performance.now();
 runLoader(control,projectAppearance(slug,appearances.get(slug)),async context=>{
  const track=progressTracker(context.report,{manifest:.1,module:.1,data:.16,frame:.27,handshake:.18,fonts:.09,images:.1});
  await readAppearance(slug,context);
  track('manifest',1,'Preparing the demo…');
  const {openAppStudy}=await import('../app/tour.mjs?v=20261129-interactions');
  context.signal.throwIfAborted();
  track('module',1);
  const presentation=await openAppStudy(tour,control,control===trigger?showroomBridge:null,{signal:context.signal,track});
  if(!presentation||slug!=='jbl')return presentation;
  return {...presentation,focus(){
   presentation.focus();
   if(document.querySelector('.app-study[data-device=tablet][open]')){
    performance.clearMeasures('meetab-tour-open');
    performance.measure('meetab-tour-open',{start:started,end:performance.now()});
   }
  }};
 });
}
function showAppDetails(id,control){
 runLoader(control,projectAppearance(id,appearances.get(id)),async context=>{
  const track=progressTracker(context.report,{manifest:.2,cover:.65,fonts:.15});
  const manifest=await readAppearance(id,context);
  track('manifest',1);
  await Promise.all([
   loadImage(new URL('../../'+manifest.cover,import.meta.url),context.signal).then(()=>track('cover',1)),
   document.fonts.ready.then(()=>track('fonts',1))
  ]);
  return {activate(){
   if(control===trigger){
    control.focus({preventScroll:true});
    document.dispatchEvent(new CustomEvent('portfolio:show-project-details',{detail:id}));
   }else control.parentElement.open=!control.parentElement.open;
  }};
 });
}

document.addEventListener('click',event=>{
 const control=event.target.closest('[data-explore]');
 const slug=control?.dataset.explore;
 const tour=appTour(slug);
 if(!projects[slug]?.published&&!tour&&!registry.appDetails?.[slug])return;
 event.preventDefault();
 event.stopImmediatePropagation();
 if(tour)showAppTour(tour,control);
 else if(registry.appDetails?.[slug])showAppDetails(slug,control);
 else open(false,control,slug);
},true);

function appId(){
 const name=title.textContent.trim();
 return Object.values(registry.appTours??{}).find(tour=>tour.title===name)?.projectId??
  PROJECTS.find(project=>registry.appDetails?.[project.id]&&project.name===name)?.id;
}
trigger.addEventListener('click',()=>{
 const slug=findSlug(title.textContent);
 const tour=appTour(appId());
 if(tour)showAppTour(tour,trigger);
 else if(slug)open(true,trigger,slug);
 else if(registry.appDetails?.[appId()])showAppDetails(appId(),trigger);
 else if(appId()){
  trigger.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('portfolio:show-project-details',{detail:appId()}));
 }
});
function update(){
 trigger.hidden=!(findSlug(title.textContent)||appId());
 buttons.classList.toggle('has-case-study',!trigger.hidden);
 const modal=document.querySelector('.mobile-project-dialog[open]');
 const slug=findSlug(modal?.querySelector('h2')?.textContent);
 const existing=modal?.querySelector('[data-case-grid]');
 if(existing)existing.hidden=!slug;
 else if(slug){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.caseGrid='';
  button.className='mobile-dialog-link';
  button.textContent='About';
  button.onclick=()=>open(false,button,findSlug(modal.querySelector('h2').textContent));
  modal.querySelector('.mobile-project-inner').append(button);
 }
}
new MutationObserver(update).observe(title,{childList:true,subtree:true,characterData:true});
document.addEventListener('portfolio:project-details-opened',update);
update();

addEventListener('message',event=>{
 const active=session;
 if(!active||event.origin!==location.origin||event.source!==frame.contentWindow)return;
 const {type,progress,rect,paused}=event.data??{};
 if(type==='case-study:load'&&Number.isFinite(progress))active.track?.('presentation',progress);
 if(type==='case-study:error')active.presentationError?.(new Error('Composition preparation failed'));
 if(type==='case-study:ready'){
  active.ready=true;
  active.track?.('presentation',1);
  active.presentationReady?.();
  reveal(active);
 }

 if(type==='case-study:close')close();
 if(type==='case-study:pause'&&active.activated&&active.scene&&typeof paused==='boolean'){
  if(paused)root.dataset.caseStudyPaused='true';
  else delete root.dataset.caseStudyPaused;
 }
 if(type==='case-study:progress'&&active.scene&&active.layersReady&&dialog.classList.contains('is-ready')){
  if(!Number.isFinite(progress)||progress<0||progress>1||!rect||
   !['x','y','width','height'].every(key=>Number.isFinite(rect[key]))||
   rect.width<=0||rect.height<=0||rect.width>innerWidth*2||rect.height>innerHeight*2||
   Math.abs(rect.x)>innerWidth*2||Math.abs(rect.y)>innerHeight*2)return;
  showroomBridge?.setProgress(progress,rect);
 }
});
addEventListener('case-study:anchors',event=>{
 if(session?.scene&&dialog.classList.contains('is-ready')){
  frame.contentWindow.postMessage({type:'case-study:anchors',anchors:event.detail},location.origin);
 }
});
addEventListener('case-study:fallback',()=>{if(session?.scene)useGridFallback(session);});
