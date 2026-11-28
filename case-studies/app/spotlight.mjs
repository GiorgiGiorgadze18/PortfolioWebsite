const ns = 'http://www.w3.org/2000/svg';
const pad = 4;
const duration = 450;
let nextId = 0;

function svg(name, attrs = {}) {
  const el = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function outline({x, y, w, h, corners}) {
  const [[ax,ay],[bx,by],[cx,cy],[dx,dy]] = corners;
  const right = x+w, bottom = y+h;
  return `M${x+ax},${y}H${right-bx} A${bx},${by} 0 0 1 ${right},${y+by}
    V${bottom-cy} A${cx},${cy} 0 0 1 ${right-cx},${bottom} H${x+dx}
    A${dx},${dy} 0 0 1 ${x},${bottom-dy} V${y+ay} A${ax},${ay} 0 0 1 ${x+ax},${y} Z`;
}

function constrainCorners(corners, w, h) {
  const [[ax,ay],[bx,by],[cx,cy],[dx,dy]] = corners;
  const factor = Math.min(1,w/(ax+bx||1),w/(cx+dx||1),h/(ay+dy||1),h/(by+cy||1));
  return corners.map(pair => pair.map(r => r*factor));
}

export function projectTarget(rect, scaleX, scaleY) {
  const {x,y,w,h} = rect;
  const width = w*scaleX+pad*2, height = h*scaleY+pad*2;
  const corners = rect.corners.map(([a,b]) => [a*scaleX+pad,b*scaleY+pad]);
  return {x:x*scaleX-pad,y:y*scaleY-pad,w:width,h:height,
    corners:constrainCorners(corners,width,height),target:rect.target,
    clip:rect.clip && {x:rect.clip.x*scaleX,y:rect.clip.y*scaleY,w:rect.clip.w*scaleX,h:rect.clip.h*scaleY}};
}

const lerp = (a,b,t) => a+(b-a)*t;
function interpolate(a,b,t) {
  const rect = Object.fromEntries(['x','y','w','h'].map(key=>[key,lerp(a[key],b[key],t)]));
  return {...rect, target:b.target,
    corners:b.corners.map((pair,i)=>pair.map((radius,j)=>lerp(a.corners[i][j],radius,t))),
    clip:b.clip};
}

export function createSpotlight(screen, dialog) {
  const prefix = `app-spotlight-${++nextId}`;
  const layer = svg('svg', {class:'app-study-spotlight','aria-hidden':'true'});
  const defs = svg('defs');
  const mask = svg('mask', {id:prefix,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',x:0,y:0});
  const white = svg('rect',{fill:'white'});
  mask.append(white);
  defs.append(mask);
  const scrim = svg('rect',{fill:'#080d18',mask:`url(#${prefix})`});
  const frames = svg('g',{class:'app-study-glows'});
  layer.append(defs,scrim,frames);
  screen.append(layer);

  const arrow = svg('svg', {class:'app-study-arrow','aria-hidden':'true'});
  const arrowId = prefix+'-tip';
  const marker = svg('marker',{id:arrowId,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});
  marker.append(svg('path',{d:'M0 0 10 5 0 10Z',fill:'currentColor'}));
  const arrowPath = svg('path',{'marker-end':`url(#${arrowId})`, pathLength:1});
  arrow.append(marker,arrowPath);
  dialog.append(arrow);
  let shapes=[], alpha=0, raf=0, arrowAnimation;
  const pool=[];

  function shapeNodes(index) {
    if (pool[index]) return pool[index];
    const id = `${prefix}-clip-${index}`;
    const clip = svg('clipPath',{id,clipPathUnits:'userSpaceOnUse'});
    const rect = svg('rect');
    clip.append(rect);
    const innerId=id+'-inner', innerClip=svg('clipPath',{id:innerId});
    const inner = svg('path');innerClip.append(inner);
    defs.append(clip,innerClip);
    const hole = svg('path',{fill:'black','clip-path':`url(#${id})`});
    mask.append(hole);
    const group = svg('g',{'clip-path':`url(#${id})`});
    const innerGroup=svg('g',{'clip-path':`url(#${innerId})`});
    const glow=svg('path',{class:'app-study-inner-glow'});
    const border=svg('path',{class:'app-study-glow-border'});
    const tint=svg('path',{class:'app-study-target-fill'});
    innerGroup.append(tint,glow);
    group.append(innerGroup,border);
    frames.append(group);
    return pool[index]={hole,group,inner,glow,border,rect,tint};
  }

  function paint(width,height,rectangles,opacity) {
    layer.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const node of [mask,white,scrim]) {
      node.setAttribute('width',width);
      node.setAttribute('height',height);
    }
    scrim.setAttribute('opacity',opacity);
    rectangles.forEach((shape,i)=>{
      const nodes=shapeNodes(i), d=outline(shape);
      const clip=shape.clip??{x:0,y:0,w:width,h:height};
      for (const [key,value] of Object.entries({x:clip.x,y:clip.y,width:clip.w,height:Math.max(0,clip.h)})) {
        nodes.rect.setAttribute(key,value);
      }
      for (const node of [nodes.hole,nodes.inner,nodes.tint,nodes.glow,nodes.border]) node.setAttribute('d',d);
      nodes.tint.toggleAttribute('hidden', shape.target==='screen');
      nodes.glow.setAttribute('stroke-width',Math.min(shape.w,shape.h)*.1);
      nodes.border.dataset.target=shape.target;
      for(const key of ['x','y','w','h']) nodes.border.dataset[key]=shape[key];
      nodes.border.dataset.corners=JSON.stringify(shape.corners);
      nodes.hole.removeAttribute('display');
      nodes.group.removeAttribute('display');
    });
    for (let i=rectangles.length;i<pool.length;i++) {
      pool[i].group.setAttribute('display','none');
      pool[i].hole.setAttribute('display','none');
    }
  }

  function set(highlight, rectangles, sourceWidth, sourceHeight, radius, animate) {
    cancelAnimationFrame(raf);
    const {clientWidth:width,clientHeight:height}=screen;
    layer.style.opacity='1';
    const mode=highlight.mode;
    const targetAlpha=mode==='targets'?.8:0;
    const all=rectangles.map(rect=>projectTarget(rect,width/sourceWidth,height/sourceHeight));
    const page={x:1,y:1,w:width-2,h:height-2,corners:Array.from({length:4},()=>[Math.max(0,radius-1),Math.max(0,radius-1)]),target:'screen'};
    const target=mode==='page'?[page]:mode==='device'?[]:all;
    const startShapes=shapes, startAlpha=alpha;
    layer.dataset.mode=mode;
    if (!animate) {
      frames.setAttribute('opacity',1);
      shapes=target;
      alpha=targetAlpha;
      paint(width,height,shapes,alpha);
      return;
    }
    const start=performance.now();
    const tick=now=>{
      const p=Math.min(1,(now-start)/duration);
      const t=p*p*(3-2*p);
      const next=target.map((rect,i)=>interpolate(startShapes[i]??startShapes.at(-1)??rect,rect,t));
      shapes=target.length?next:(p<1?startShapes:[]);
      alpha=lerp(startAlpha,targetAlpha,t);
      frames.setAttribute('opacity',startShapes.length?(p<1&&!target.length?1-t:1):t);
      paint(width,height,shapes,alpha);
      if(p<1) raf=requestAnimationFrame(tick);
      else frames.setAttribute('opacity',1);
    };
    raf=requestAnimationFrame(tick);
  }

  function point(from, target, sourceWidth, sourceHeight, animate) {
    arrowAnimation?.cancel();
    if (!target) {arrow.hidden=true;arrow.style.display='none';return;}
    arrow.hidden=false;arrow.style.display='';
    const frame=dialog.getBoundingClientRect(), a=from.getBoundingClientRect(), b=screen.getBoundingClientRect();
    const x=b.left-frame.left+(target.x+target.w)*b.width/sourceWidth+7;
    const y=b.top-frame.top+(target.y+target.h/2)*b.height/sourceHeight;
    const below=a.top>=b.bottom-2;
    const sx=below?a.left+a.width*.24-frame.left:a.left-frame.left;
    const sy=below?a.top-frame.top:a.top+a.height*.45-frame.top;
    const control=below?`${sx},${sy-55} ${x+45},${y+38}`:`${sx-65},${sy} ${x+50},${y-46}`;
    arrow.setAttribute('viewBox',`0 0 ${frame.width} ${frame.height}`);
    arrowPath.setAttribute('d',`M${sx},${sy} C${control} ${x},${y}`);
    if(animate) arrowAnimation=arrowPath.animate([{strokeDasharray:1,strokeDashoffset:1},{strokeDasharray:1,strokeDashoffset:0}],{duration:500,easing:'ease-out'});
  }

  async function clear(animate) {
    cancelAnimationFrame(raf);
    arrowAnimation?.cancel();
    arrow.style.display='none';
    if(animate&&(shapes.length||alpha)) await layer.animate([{opacity:1},{opacity:0}],{duration:150,easing:'ease-out'}).finished;
    layer.style.opacity='0';
    shapes=[];
    alpha=0;
    scrim.setAttribute('opacity',0);
    frames.setAttribute('opacity',0);
  }

  return {set,point,clear,dispose(){cancelAnimationFrame(raf);arrowAnimation?.cancel();layer.remove();arrow.remove();}};
}
