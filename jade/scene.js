import { Pearl } from './model.js';
import * as T from 'three';
import { lunarScene } from '../studio/lunar-scene.js';
import { step,push } from './suspension.js';

const {camera,scene,canvas,renderer,controls,home,vec,sun}=lunarScene({
  direction:[1.16,.378,-1],distance:7.87,width:7.92,targetHeight:1.38,
  railSpacing:1.19,contactLength:1.85
});
sun.position.set(3.1,6,-3.6);
sun.intensity=3.1;
scene.environmentIntensity=.43;
camera.near=.14;
camera.updateProjectionMatrix();
const hint=document.querySelector('#hint'),button=document.querySelector('#push');
const {body,ride,cloth,pose,reset}=await Pearl(scene).catch(err=>{hint.textContent='Could not load Pearl.';throw err});
button.disabled=false;
button.onclick=()=>push(ride,.93);
document.querySelector('#reset').onclick=()=>{reset();home()};
hint.textContent='Tap Pearl to bounce · Drag to orbit · Pinch or scroll to zoom';
let start;
const ray=new T.Raycaster();
canvas.onpointerdown=e=>{start=e.isPrimary?[e.clientX,e.clientY]:null;};
canvas.onpointerup=e=>{
  if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return;
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  const hit=ray.intersectObject(body,true)[0];
  if(hit)push(ride,body.worldToLocal(hit.point).x);
};
let prev=0,elapsed=0;
renderer.setAnimationLoop(time=>{
  elapsed+=Math.min(.1,(time-prev)/1000);
  prev=time;
  while(elapsed>=1/120){
    step(ride,1/120);
    cloth.forEach(b=>b.step(ride,1/120));
    elapsed-=1/120;
  }
  pose();
  controls.update();
  renderer.render(scene,camera);
});
