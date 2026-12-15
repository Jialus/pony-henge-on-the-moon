import { Bluebell } from './model.js';
import * as T from 'three';
import { lunarScene } from './lunar-scene.js';

const {scene,camera,controls,canvas,renderer,home,vec}=lunarScene();
const hint=document.querySelector('#hint'),push=document.querySelector('#push');
const {body,wasm,pose}=await Bluebell(scene,'../').catch(err=>{hint.textContent='Could not load Bluebell.';throw err});
hint.textContent='Tap the head or tail to rock · Drag to orbit · Pinch or scroll to zoom';
push.disabled=false;
const ray=new T.Raycaster();
let press;
canvas.addEventListener('pointerdown',e=>{
  press=e.isPrimary?{x:e.clientX,y:e.clientY}:null;
});
canvas.addEventListener('pointerup',e=>{
  if(!press||Math.hypot(e.clientX-press.x,e.clientY-press.y)>6)return;
  press=null;
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  const hit=ray.intersectObject(body,true)[0];
  if(hit)wasm.push(T.MathUtils.clamp(body.worldToLocal(hit.point).x,-1,1));
});
document.querySelector('#push').onclick=()=>wasm.push(.76);
document.querySelector('#reset').onclick=()=>{wasm.settle();home();};
let last=0;
renderer.setAnimationLoop(time=>{
  let elapsed=Math.min(.08,(time-last)/1000);
  last=time;
  while(elapsed>0){
    const dt=Math.min(elapsed,1/120);
    wasm.step(dt);
    elapsed-=dt;
  }
  pose();
  controls.update();
  renderer.render(scene,camera);
});
