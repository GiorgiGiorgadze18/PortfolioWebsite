const ns = 'http://www.w3.org/2000/svg';
const pad = 4;
const acquire = 560, release = 290, stagger = 70, pulse = 300;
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

function joinFrames(shapes, mode, screenWidth) {
  const top=shapes[0], bottom=shapes.at(-1);
  const stepped=mode==='stepped'&&shapes.length===2;
  // Leave room for the frame and keyline at the edge of the forecast pane.
  const left=shape=>stepped?Math.max(3,shape.x):shape.x;
  const right=shape=>stepped?Math.min(screenWidth-3,shape.x+shape.w):shape.x+shape.w;
  const x=Math.min(...shapes.map(left)), w=Math.max(...shapes.map(right))-x;
  const y=top.y, h=bottom.y+bottom.h-y;
  const corners=constrainCorners([...top.corners.slice(0,2),...bottom.corners.slice(2)],w,h);
  const join=stepped&&{
    bands:[top,bottom].map(shape=>[(left(shape)-x)/w,(right(shape)-x)/w]),
    middle:(top.y+top.h+bottom.y-2*y)/(2*h),
    width:w,
  };
  return {...top,x,y,w,h,corners,join};
}

function bands(shape,inset=0) {
  const middle=shape.y+shape.join.middle*shape.h;
  return shape.join.bands.map(([min,max],i)=>({
    left:shape.x+min*shape.w+inset,
    right:shape.x+max*shape.w-inset,
    top:i===0?shape.y+inset:middle,
    bottom:i===0?middle:shape.y+shape.h-inset,
  }));
}

function roundedContour(points) {
  const near=([x,y],[nx,ny],r)=>[x+Math.sign(nx-x)*r,y+Math.sign(ny-y)*r];
  const corners=points.map(([x,y,r],i)=>{
    const point=[x,y], previous=points.at(i-1), next=points[(i+1)%points.length];
    const radius=Math.min(r,Math.hypot(x-previous[0],y-previous[1])/2,Math.hypot(x-next[0],y-next[1])/2);
    return {point,from:near(point,previous,radius),to:near(point,next,radius)};
  });
  return corners.map(({point,from,to},i)=>`${i?'L':'M'}${from}Q${point} ${to}`).join(' ')+' Z';
}

function frameOutline(shape,inset=0) {
  if(!shape.join)return outline(inset?resizeShape(shape,1,inset):shape);
  const [top,bottom]=bands(shape,inset);
  const [tl,tr,br,bl]=shape.corners.map(pair=>Math.max(0,Math.min(...pair)-inset));
  const seam=Math.max(0,4*shape.w/shape.join.width-inset);
  const step=(a,b)=>Math.abs(a-b)>.01?[[a,top.bottom,seam],[b,top.bottom,seam]]:[];
  return roundedContour([
    [top.left,top.top,tl],[top.right,top.top,tr],...step(top.right,bottom.right),
    [bottom.right,bottom.bottom,br],[bottom.left,bottom.bottom,bl],...step(bottom.left,top.left),
  ]);
}

const clamp = n => Math.max(0, Math.min(1,n));
const mix = (a,b,t) => a+(b-a)*t;
function ease(p) {
  // Invert x for cubic-bezier(.2,.9,.2,1).
  let lo=0, hi=1;
  for(let i=0;i<12;i++){
    const t=(lo+hi)/2, u=1-t;
    if(.6*u*u*t+.6*u*t*t+t**3<p)lo=t;else hi=t;
  }
  const t=(lo+hi)/2;
  return p===0||p===1?p:2.7*(1-t)**2*t+3*(1-t)*t*t+t**3;
}
function resizeShape(shape, scale, inset=0) {
  const w=shape.w*scale-2*inset,h=shape.h*scale-2*inset;
  return {...shape,x:shape.x+(shape.w-w)/2,y:shape.y+(shape.h-h)/2,w,h,
    corners:shape.corners.map(pair=>pair.map(r=>Math.max(0,r*scale-inset)))};
}
function stateAt(shape,p,reduced){
  const t=ease(p);
  const settle=p>.65&&p<1?.035*Math.sin(Math.PI*(p-.65)/.35):0;
  const rect=resizeShape(shape,reduced?1:mix(shape.target==='screen'?1.35:2.2,1,t)-settle);
  return {...rect,opacity:t,blur:reduced?0:6*(1-t),strokeWidth:reduced?shape.width:mix(1,shape.width,t),
    bracketOffset:reduced?0:40*(1-t)};
}
function luminance(channels){
  const linear=channels.map(value=>{const v=value/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
function frameStyle(screen,shape,accent,occurrence=0){
  const doc=screen.querySelector('iframe')?.contentDocument;
  const nodes=shape.target==='screen'
    ? [doc?.querySelector('.screen'),doc?.querySelector('#app')]
    : [doc?.querySelectorAll('[data-cs="'+CSS.escape(shape.target)+'"]')[occurrence],doc?.querySelector('.screen'),doc?.querySelector('#app')];
  const background=[shape.background,...nodes.filter(Boolean).map(node=>node.ownerDocument.defaultView.getComputedStyle(node).backgroundColor)]
    .map(color=>color?.match(/[\d.]+/g)?.map(Number))
    .find(rgb=>rgb?.length>=3&&(rgb.length===3||rgb[3]>=.8))??[245,245,245];
  const rgb=accent.match(/[a-f\d]{2}/gi)?.map(x=>parseInt(x,16))??[255,51,22];
  const a=luminance(rgb),b=luminance(background);
  const contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const tint=rgb.map(channel=>Math.round(mix(channel,255,.2)));
  const tinted=luminance(tint);
  // On very bright UI the dark rails are the contrasting boundary. Use a
  // lighter tint only where it actually improves the local contrast.
  return {width:contrast<3?3.5:2.5,keyline:shape.target==='screen'||contrast<3?1:.85,
    color:contrast<3&&b<a&&(tinted+.05)/(b+.05)>(a+.05)/(b+.05)?'rgb('+tint.join(',')+')':accent};
}
function brackets(shape, fit, edge='both'){
  if(shape.join){
    return bands(shape).map(({left,right,top,bottom},i)=>brackets({
      x:left, y:top, w:right-left, h:bottom-top, corners:shape.corners, bracketOffset:shape.bracketOffset,
    },fit,i===0?'top':'bottom')).join(' ');
  }
  const {x,y,w,h,corners,bracketOffset:o}=shape;
  const [[a,b],[c,d],[e,f],[g,h2]]=corners;
  const dx=fit?Math.min(16,Math.max(0,(w-Math.max(a+c,e+g))/2)):16;
  const dy=fit?Math.min(16,Math.max(0,(h-Math.max(b+h2,d+f))/2)):16;
  const top=`M${x+a+dx},${y-o}h${-dx} M${x-o},${y+b+dy}v${-dy}
    M${x+w-c-dx},${y-o}h${dx} M${x+w+o},${y+d+dy}v${-dy}`;
  const bottom=`M${x+w-e-dx},${y+h+o}h${dx} M${x+w+o},${y+h-f-dy}v${dy}
    M${x+g+dx},${y+h+o}h${-dx} M${x-o},${y+h-h2-dy}v${dy}`;
  return edge==='top'?top:edge==='bottom'?bottom:top+' '+bottom;
}

export function createSpotlight(screen, dialog, {tablet=false}={}) {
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
  marker.append(svg('path',{d:'M0 0 10 5 0 10Z',fill:'currentColor',stroke:'#060a14','stroke-width':1,'paint-order':'stroke'}));
  const arrowPath = svg('path',{'marker-end':`url(#${arrowId})`, pathLength:1});
  const arrowKey=svg('path',{class:'app-study-arrow-key',pathLength:1});
  arrow.append(marker,arrowKey,arrowPath);
  dialog.append(arrow);
  let targets=[], alpha=0, raf=0, arrowAnimation=[], animation, dimensions, reduced=false;
  const pool=[];
  const path=attrs=>svg('path',attrs);
  function shapeNodes(index) {
    if(pool[index])return pool[index];
    const id=prefix+'-clip-'+index;
    const clip=svg('clipPath',{id,clipPathUnits:'userSpaceOnUse'});
    const rect=svg('rect');
    clip.append(rect);
    const innerClip=svg('clipPath',{id:id+'-inner'});
    const inner=path({});
    innerClip.append(inner);
    const outside=svg('mask',{id:id+'-outside',maskUnits:'userSpaceOnUse',x:0,y:0});
    const outsideWhite=svg('rect',{fill:'white'});
    const outsideHole=path({fill:'black'});
    outside.append(outsideWhite,outsideHole);
    defs.append(clip,innerClip,outside);
    const hole=path({fill:'black','clip-path':'url(#'+id+')'});
    mask.append(hole);
    const group=svg('g',{'clip-path':'url(#'+id+')'});
    const inside=svg('g',{'clip-path':'url(#'+id+'-inner)'});
    const outsideGroup=svg('g',{mask:'url(#'+id+'-outside)'});
    const glow=path({class:'app-study-inner-glow'});
    const outer=path({class:'app-study-outer-glow'});
    const ring=path({class:'app-study-lock-ring'});
    const key=path({class:'app-study-frame-key'});
    const border=path({class:'app-study-glow-border'});
    const bracketKey=path({class:'app-study-frame-key','stroke-width':5});
    const bracket=path({class:'app-study-bracket','stroke-width':3});
    inside.append(glow);
    outsideGroup.append(outer);
    group.append(outsideGroup,inside,ring,key,border,bracketKey,bracket);
    frames.append(group);
    return pool[index]={hole,group,inner,glow,outer,ring,key,border,rect,bracketKey,bracket,outside,outsideWhite,outsideHole};
  }
  function paint(shapes,opacity,ringProgress=[]) {
    const {width,height}=dimensions;
    scrim.setAttribute('opacity',opacity);
    shapes.forEach((shape,i)=>{
      const n=shapeNodes(i), d=frameOutline(shape);
      const interior=frameOutline(shape,shape.strokeWidth/2);
      const page=shape.target==='screen';
      const clip=shape.clip??{x:0,y:0,w:width,h:height};
      for(const [key,value] of Object.entries({x:clip.x,y:clip.y,width:clip.w,height:Math.max(0,clip.h)}))n.rect.setAttribute(key,value);
      for(const el of [n.outside,n.outsideWhite]){
        el.setAttribute('width',width);
        el.setAttribute('height',height);
      }
      for(const el of [n.hole,n.inner,n.outsideHole])el.setAttribute('d',interior);
      for(const el of [n.glow,n.outer,n.key,n.border])el.setAttribute('d',d);
      n.group.style.color=shape.color;
      n.group.setAttribute('opacity',shape.opacity);
      n.group.style.filter=shape.blur>.05?`blur(${shape.blur}px)`:'';
      n.border.setAttribute('stroke-width',shape.strokeWidth);
      n.key.setAttribute('stroke-width',shape.strokeWidth+2);
      for(const el of [n.key,n.bracketKey])el.setAttribute('opacity',shape.keyline);
      const glowReach=Math.min(page?10:Math.min(shape.w,shape.h)*.05,10);
      n.glow.setAttribute('stroke-width',glowReach*.65);
      n.glow.style.filter=`blur(${glowReach*.22}px)`;
      if(page||tablet){
        const d=brackets(shape,tablet);
        n.bracket.setAttribute('d',d);
        n.bracketKey.setAttribute('d',d);
      }
      for(const el of [n.bracket,n.bracketKey])el.toggleAttribute('hidden',!page&&!tablet);
      const ring=ringProgress[i]??1;
      n.ring.setAttribute('opacity',.5*(1-ring));
      if(ring<1)n.ring.setAttribute('d',frameOutline(resizeShape(shape,1+.12*ring)));
      n.border.dataset.target=shape.target;
      for(const key of ['x','y','w','h'])n.border.dataset[key]=shape[key];
      n.border.dataset.corners=JSON.stringify(shape.corners);
      n.hole.removeAttribute('display');
      n.group.removeAttribute('display');
    });
    for(let i=shapes.length;i<pool.length;i++){
      pool[i].group.setAttribute('display','none');
      pool[i].hole.setAttribute('display','none');
    }
  }
  function commit(){
    if(!animation)return;
    cancelAnimationFrame(raf);
    const finish=animation;
    animation=null;
    layer.dataset.motion='idle';
    finish();
  }
  function play(leaving,closing=false){
    commit();
    if(!targets.length)return Promise.resolve();
    layer.dataset.motion=leaving?'release':'acquire';
    const duration=reduced?150:leaving?release:acquire;
    const gap=reduced||leaving?0:stagger;
    const length=duration+gap*(targets.length-1);
    const tail=closing&&!reduced?100:0;
    const start=performance.now();
    return new Promise(resolve=>{
      animation=()=>{
        if(leaving){targets=[];paint([],0);}
        else paint(targets.map(shape=>stateAt(shape,1,reduced)),alpha);
        resolve();
      };
      function tick(now){
        const elapsed=Math.max(0,now-start);
        const phases=targets.map((_,i)=>clamp((elapsed-gap*i)/duration));
        paint(targets.map((shape,i)=>stateAt(shape,leaving?1-phases[i]:phases[i],reduced)),
          alpha*(tail?(.12+.88*ease(1-phases[0]))*(1-clamp((elapsed-duration)/tail))
            :ease(leaving?1-phases[0]:phases[0])),
          leaving||reduced?[]:phases.map((p,i)=>p===1?clamp((elapsed-duration-gap*i)/pulse):1));
        if(elapsed<length+tail+(leaving||reduced?0:pulse))raf=requestAnimationFrame(tick);
        else commit();
      }
      tick(start);
    });
  }
  function set(highlight,rectangles,sourceWidth,sourceHeight,radius,animate,reduce=false){
    commit();
    const {clientWidth:width,clientHeight:height}=screen;
    dimensions={width,height};
    reduced=reduce;
    layer.setAttribute('viewBox',`0 0 ${width} ${height}`);
    for(const node of [mask,white,scrim]){
      node.setAttribute('width',width);
      node.setAttribute('height',height);
    }
    const mode=highlight.mode;
    layer.dataset.mode=mode;
    layer.dataset.motion='idle';
    alpha=mode==='targets'?.8:0;
    const all=rectangles.map(rect=>projectTarget(rect,width/sourceWidth,height/sourceHeight));
    const accent=getComputedStyle(screen).getPropertyValue('--cs-accent').trim()||'#FF3316';
    if(mode==='page'){
      const style=frameStyle(screen,{target:'screen'},accent);
      const inset=tablet?style.width/2:Math.ceil(style.width+1)-style.width/2;
      const r=Math.max(0,radius-inset);
      targets=[{x:inset,y:inset,w:width-2*inset,h:height-2*inset,
        corners:Array.from({length:4},()=>[r,r]),target:'screen',...style}];
    }else{
      const occurrences=new Map();
      const shapes=highlight.join&&all.length>1?[joinFrames(all,highlight.join,width)]:all;
      targets=mode==='device'?[]:shapes.map(shape=>{
        const index=occurrences.get(shape.target)??0;
        occurrences.set(shape.target,index+1);
        return {...shape,...frameStyle(screen,shape,accent,index)};
      });
    }
    if(animate)return play(false);
    paint(targets.map(shape=>stateAt(shape,1,reduced)),alpha);
    return Promise.resolve();
  }

  function point(from, target, sourceWidth, sourceHeight, animate) {
    arrowAnimation.forEach(item=>item.cancel());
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
    for(const path of [arrowPath,arrowKey])path.setAttribute('d',`M${sx},${sy} C${control} ${x},${y}`);
    if(animate) arrowAnimation=[arrowPath,arrowKey].map(path=>path.animate([{strokeDasharray:1,strokeDashoffset:1},{strokeDasharray:1,strokeDashoffset:0}],{duration:500,easing:'ease-out'}));
  }

  async function clear({animate=true,closing=false}={}) {
    arrowAnimation.forEach(item=>item.cancel());
    arrow.style.display='none';
    if(animate)return play(true,closing);
    commit();
    targets=[];
    if(dimensions)paint([],0);
  }

  return {set,point,clear,commit,dispose(){commit();arrowAnimation.forEach(item=>item.cancel());layer.remove();arrow.remove();}};
}
