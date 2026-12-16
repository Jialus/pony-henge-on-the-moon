import * as T from 'three';
import {lunarScene} from '../studio/lunar-scene.js';
import {projectShadows} from '../src/project-shadows.js';
import {initial,step,push} from '../jade/suspension.js';
import {makeConfetti} from './model.js';
const {scene,camera,controls,canvas,renderer,home,sun,floor,stones}=lunarScene({
  direction:[-.41,.337,-1],distance:7.68,width:7.7,targetHeight:1.47,railSpacing:.92
});
renderer.shadowMap.enabled=sun.castShadow=false;
sun.position.set(3,7,-4.8);
window.addEventListener('resize',home);
sun.intensity=3.9;
scene.environmentIntensity=.62;
camera.near=.14;
camera.updateProjectionMatrix();
const root=new T.Group(),pivot=new T.Group(),ride=initial();
scene.add(root);
root.add(pivot);
const hint=document.querySelector('#hint'),button=document.querySelector('#push');
const {body,cloth}=await makeConfetti(root,pivot,ride).catch(error=>{
  hint.textContent='Could not load Confetti. Reload to retry.';
  throw error;
});
const shadows=projectShadows(renderer,scene,sun,[{root,pivot}],floor,stones);
function pose(){
  pivot.position.set(ride.x,ride.y,0);
  pivot.rotation.z=ride.a;
  cloth.draw();
}
function reset(){
  Object.assign(ride,initial());
  cloth.reset();pose();
}
reset();
button.disabled=false;
button.onclick=()=>push(ride,.93);
document.querySelector('#reset').onclick=()=>{reset();home()};
hint.textContent='Tap Confetti to bounce · Drag to orbit · Pinch or scroll to zoom';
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
    step(ride,1/120);cloth.step(1/120);
    elapsed-=1/120;
  }
  if(cloth.active()||Math.abs(ride.vy)+Math.abs(ride.w)+Math.abs(ride.vx)>1e-6)pose();
  controls.update();shadows();
  renderer.render(scene,camera);
});
