// Yield before expensive preparation or texture uploads. The double frame
// guarantees a paint opportunity even when the scheduler is unavailable.
export function afterPaint(){
 return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
export function yieldWork(){
 return globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
}
export async function loadImage(url,signal){
 const response=await fetch(url,{signal});
 if(!response.ok)throw Error('An artwork asset could not load');
 const src=URL.createObjectURL(await response.blob());
 try{
  const image=new Image();
  image.src=src;
  await image.decode();
  signal?.throwIfAborted();
  return image;
 }finally{URL.revokeObjectURL(src);}
}
export function responseJSON(url,signal){
 return fetch(url,{signal}).then(response=>{
  if(!response.ok)throw Error('Case study data unavailable');
  return response.json();
 });
}
