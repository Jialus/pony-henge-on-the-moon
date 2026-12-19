import * as T from 'three';
import {createHerd,sites} from './herd.js';
import {createField} from './field.js';
const canvas=document.querySelector('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true});
const camera=new T.PerspectiveCamera(46,1,.035,120);
const compact=matchMedia('(pointer: coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const field=await createField({compact,sites});
let herd,prev=0,dirty=true;
const panel=document.querySelector('form');
// A range uses percentages unless explicitly marked as a count.
const groups={
  'Light & sky':[
    ['ambient','Ambient light',63,20,120],['moonPower','Moonlight',100,0,200],
    ['moonTint','Moon tint','#d6ddd7'],['skyPower','Sky brightness',100,20,175],
    ['skyTint','Sky tint','#495557']],
  'Fog':[
    ['fogDensity','Density',100,0,300],['fogTint','Fog color','#717e75'],
    ['fogHeight','Bank height',100,0,230],['fogWidth','Thickness',100,20,250],
    ['fogSpeed','Drift',100,0,250]],
  'Fireflies':[
    ['count','Fireflies',32,0,120],['glow','Glow',115,0,200],
    ['flyTint','Light color','#f0c366'],['speed','Flight speed',85,0,200]],
  'Meadow':[
    ['grassTint','Grass color','#21291f'],['grassPower','Grass brightness',100,20,180],
    ['wind','Wind strength',100,0,220]]
};
for(const [title,controls] of Object.entries(groups)){
  const group=document.createElement('fieldset');
  group.innerHTML='<legend>'+title+'</legend>';
  for(const [key,label,value,min,max] of controls){
    const type=min===undefined?'color':'range';
    const limits=type==='color'?'':`min="${min}" max="${max}"`;
    group.insertAdjacentHTML('beforeend',`<label>${label}<input name="${key}" type="${type}" ${limits} value="${value}"><output></output></label>`);
  }
  panel.insertBefore(group,panel.lastElementChild);
}
function adjust(){
  const settings={};
  for(const input of panel.querySelectorAll('input')){
    const percent=input.type==='range'&&input.name!=='count';
    input.nextElementSibling.value=input.value+(percent?'%':'');
    settings[input.name]=input.type==='color'
      ? new T.Vector3().setFromColor(new T.Color(input.value).convertLinearToSRGB()).divide(new T.Vector3().setFromColor(new T.Color(input.defaultValue).convertLinearToSRGB()))
      : input.valueAsNumber/(percent?100:1);
  }
  field.tune(settings);
  dirty=true;
}
// Keep the original color defaults as the shader's neutral reference.
const crickets={
  ambient:31,moonPower:16,moonTint:'#c7c7c7',skyPower:76,skyTint:'#383838',
  fogDensity:90,fogTint:'#363a3a',fogHeight:75,fogWidth:250,fogSpeed:99,
  count:69,glow:200,flyTint:'#e5d0a4',speed:93,
  grassTint:'#3c462f',grassPower:20,wind:220
};
function applyCrickets(){
  for(const [key,value] of Object.entries(crickets))panel.elements.namedItem(key).value=value;
  adjust();
}
panel.querySelector('#crickets').onclick=applyCrickets;
panel.oninput=adjust;
panel.onreset=()=>requestAnimationFrame(adjust);
if(new URLSearchParams(location.search).get('preset')==='crickets')applyCrickets();
else adjust();
createHerd(field.scene,field.land,field.light).then(value=>{herd=value;dirty=true});
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt((compact?1250000:2350000)/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=w/h;
  // Reserve vertical room above the herd for the moon even on wide windows.
  camera.fov=T.MathUtils.clamp(2*Math.atan(.77/camera.aspect)*180/Math.PI,48,55);
  camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
let x=0,y=0,yaw=0,pitch=0;
function look(dx,dy){
  const halfWidth=Math.atan(camera.aspect*Math.tan(camera.fov*Math.PI/360));
  const arc=Math.max(.12,Math.min(1.16-halfWidth,Math.max(.35,.8-halfWidth)));
  yaw=T.MathUtils.clamp(yaw+dx,-arc,arc);
  pitch=T.MathUtils.clamp(pitch+dy,-.14,.16);
}
let press,grip;
canvas.onpointerdown=e=>{
  if(press)return;
  press=e;
  canvas.setPointerCapture(e.pointerId);
  grip=herd?.grab(camera,new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight));
};
function release(cancel){
  grip?.end(cancel);
  press=grip=null;
  dirty=true;
}
canvas.onpointercancel=canvas.onpointerup=e=>{
  if(press?.pointerId===e.pointerId)release(e.type==='pointercancel');
};
window.addEventListener('blur',()=>release(true));
canvas.onpointermove=e=>{
  if(press?.pointerId!==e.pointerId)return;
  if(grip){
    grip.move(e.clientX-press.clientX,e.clientY-press.clientY);
    dirty=true;
  }else look(e.movementX/innerWidth,e.movementY/innerHeight);
};
window.onkeydown=e=>{
  if(e.key==='Escape'){
    if(panel.parentNode.open){panel.parentNode.open=false;return}
    yaw=pitch=0;
  }
  if(e.target.matches('input,button'))return;
  look(({ArrowLeft:.08,ArrowRight:-.08})[e.key]||0,({ArrowUp:.05,ArrowDown:-.05})[e.key]||0);
};

window.addEventListener("resize",()=>{look(0,0);dirty=true});
renderer.setAnimationLoop(ms=>{
  if(reduced&&!dirty&&Math.abs(yaw-x)+Math.abs(pitch-y)<.0001)return;

  const t=reduced?0:ms*.001;
  dirty=herd?.step(Math.min(.1,(ms-prev)*.001),!reduced)??false;
  const ease=1-Math.exp(-.009*(ms-prev));prev=ms;
  x+=(yaw-x)*ease;y+=(pitch-y)*ease;
  camera.position.set(.009*Math.sin(t*.09),1.98+.003*Math.sin(t*.14),0);
  camera.rotation.set(y-.105,x,0,'YXZ');
  field.update(t,camera,canvas.height,renderer);
  renderer.render(field.scene,camera);
});
