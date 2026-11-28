// Reuse the existing device mesh and GPU context. A single capture leaves the
// showroom's camera, scene graph, selected project and renderer size untouched.
export function captureDevice({THREE, renderer, scene, camera, device, radius, activeLayer}) {
  const copy = device.group.clone();
  copy.position.set(0,0,0);
  copy.rotation.set(0,0,0);
  copy.scale.setScalar(1);
  copy.traverse(item => {item.layers.set(0);item.castShadow=false;item.receiveShadow=false;});
  const {w,h} = device.bodyDimensions;
  const {w:sw,h:sh} = device.screenDimensions;
  const preview = new THREE.Scene();
  preview.environment=scene.environment;
  preview.environmentIntensity=scene.environmentIntensity;
  const key = new THREE.DirectionalLight('#dce7ff', 2);
  key.position.set(-3,5,8);
  preview.add(copy, key, new THREE.HemisphereLight('#e1e6ff','#101320',1.3));
  const lens = new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,12);
  lens.position.z=6;
  lens.lookAt(0,0,0);
  const canvas=document.createElement('canvas');
  canvas.className='app-study-model';
  canvas.setAttribute('aria-hidden','true');
  const size=renderer.getSize(new THREE.Vector2());
  const shadow=renderer.shadowMap.enabled;
  const ratio=renderer.getPixelRatio();
  const width=360, height=Math.round(width*h/w);
  try {
    renderer.shadowMap.enabled=false;
    renderer.setPixelRatio(1);
    renderer.setSize(width,height,false);
    renderer.render(preview,lens);
    canvas.width=width;canvas.height=height;
    canvas.getContext('2d').drawImage(renderer.domElement,0,0);
  } finally {
    renderer.shadowMap.enabled=shadow;
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x,size.y,false);
    const focusCamera=camera.clone();
    focusCamera.layers.set(activeLayer);
    renderer.render(scene,focusCamera);
  }
  return {canvas, x:(1-sw/w)/2, y:(1-sh/h)/2, width:sw/w, height:sh/h, radius:radius/sw};
}
