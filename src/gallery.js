import {focusHeading,orbitPath} from './camera-path.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {lunarScene} from '../studio/lunar-scene.js';
import {Bluebell} from '../studio/model.js';
import {Pearl} from '../jade/model.js';
import {step,push} from '../jade/suspension.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {skin,detail} from './detail.js';

const previews=import.meta.glob('./previews/*.glb',{query:'?url',import:'default',eager:true});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function preview(name){
  try{
    return await loader.loadAsync(previews[`./previews/${name.toLowerCase()}.glb`]);
  }catch(error){
    console.warn('Preview unavailable',name,error);
    return null;
  }
}
import valentine from '../valentine/valentine.glb?url';
import chestnut from '../rocker/chestnut.glb?url';
import {createRideState,kickRide,stepRide} from './ride-physics.js';

const sites=[
  ['Chestnut',-10.2,-3.4,.16],['Valentine',-3.4,7.6,Math.PI+.48],
  ['Pearl',1.6,-11,Math.PI+.25],['Bluebell',8.1,2.2,-.94]
];
const {scene,controls,camera,canvas,renderer,sun,vec}=lunarScene({gallery:sites});
scene.background=new T.Color(0x050609);
scene.fog=new T.FogExp2(0x141621,.007);
scene.environmentIntensity=.23;
sun.position.set(-27,12,7);
sun.color.set(0xffe3c3);
sun.intensity=4.45;
Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,far:60});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.018;
sun.shadow.radius=1.75;
camera.near=.18;
camera.updateProjectionMatrix();
controls.enableZoom=false;
controls.minDistance=1;
controls.maxDistance=140;
controls.maxPolarAngle=Math.PI*.49;
const $=id=>document.getElementById(id);
const rides=sites.map(([name,x,z,yaw])=>{
  const root=new T.Group();
  root.position.set(x,0,z);
  root.rotation.y=yaw;
  scene.add(root);
  return {root,name,last:-100};
});
async function mount(item){
  const {root,name}=item;
  const proxy=await preview(name);
  if(name==='Bluebell'){
    // The compiled push has fixed force. Superpose a quiet suspension
    // response without scaling or resetting the visitor's existing motion.
    const {wasm,pose,module,upgrade}=await Bluebell(root,'./',proxy);
    const drift=new WebAssembly.Instance(module,{env:{
      oval(){},sweep(){},suspension(){},sinf:Math.sin,cosf:Math.cos
    }}).exports;
    return {upgrade,
      kick(x,power){(power<.5?drift:wasm).push(x)},
      tick(dt){wasm.step(dt);drift.step(dt)},
      pose(){pose(.16*drift.height(),.24*drift.angle())}
    };
  }
  if(name==='Pearl'){
    const {ride,pose,cloth,upgrade}=await Pearl(root,proxy);
    return {upgrade,kick:(x,power)=>push(ride,x,Math.min(power,1)),tick(dt){
      step(ride,dt);
      cloth.forEach(b=>b.step(ride,dt));
    },pose};
  }
  const heart=name==='Valentine';
  async function asset(source){
    const {scene:model}=await (source??loader.loadAsync(heart?valentine:chestnut));
    const finish=heart&&!source?(await import('../valentine/surface.js')).finish:null;
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      const m=o.material;
      if(source&&heart){
        if(m.name==='Amber resin')m.transmission=0;
        if(m.name==='Seafoam canvas')m.color.setHex(0x93b2a9);
      }else if(heart)finish(m,o);
      else if(m.map){
        const worn=m.name==='Worn pine';
        m.normalMap=null;
        m.clearcoat=worn?.06:.2;
        m.roughness=worn?.55:.36;
        m.envMapIntensity=.7;
        m.bumpMap=m.map;
        m.map.anisotropy=8;
        m.bumpScale=worn?.00085:.00035;
      }
    });
    return model;
  }
  const model=new T.Group();
  const low=await asset(proxy),show=skin(model,low);
  const upgrade=detail(async()=>{
    const high=proxy?await asset():low;
    return active=>show(active?high:low);
  });
  root.add(model);
  const ride=createRideState('rocker'),radius=heart?3.83:6;
  return {upgrade,kick:(x,power)=>kickRide(ride,(x<0?1:-1)*power),
    tick:dt=>stepRide(ride,dt),pose(){
      const a=ride.tilt;
      model.rotation.z=a;
      model.position.set(radius*(Math.sin(a)-a),radius*(1-Math.cos(a)),0);
    }};
}
let current=1,focused=false,flight,zoom=1,clock=0;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function select(i){
  current=(i+rides.length)%rides.length;
  $('arrows').hidden=!focused;
  $('arrows').setAttribute('aria-label', 'Choose pony, currently ' + rides[current].name);
  $('wide').setAttribute('aria-pressed',!focused);
  $('focus').setAttribute('aria-pressed',focused);
}
function nudge(item,x,power){
  item.kick(T.MathUtils.clamp(x,-1,1),power);
  item.last=clock;
}
function framing(){
  const item=rides[current];
  const target=focused?item.root.position.clone().add(vec(0,1.49,0)):vec(0,1.35,1);
  const offset=camera.position.clone().sub(controls.target);
  const heading=Math.atan2(offset.x,offset.z);
  const azimuth=focusHeading(item.name,item.root.rotation.y,heading);
  const direction=focused?vec(Math.sin(azimuth),Math.tan(T.MathUtils.degToRad(19)),Math.cos(azimuth))
    :camera.aspect<.83?vec(.26,.35,1):vec(.015,.168,1);

  const distance=focused?Math.max(7.44,9.1/camera.aspect):camera.aspect<.83?Math.max(32,32/camera.aspect):Math.max(24,36/camera.aspect);
  return {target,eye:target.clone().addScaledVector(direction.normalize(),distance),distance};
}
function visit(i,close=true,instant=false){
  if(close)$('status').style.opacity=0;
  const switching=focused&&close;
  focused=close;
  zoom=1;
  select(i);
  if(close){
    const item=rides[current];
    item.upgrade().then(toggle=>{
      item.toggle=toggle;
      if(focused&&rides[current]===item)toggle(true);
    }).catch(error=>console.warn('Keeping preview',item.name,error));
  }
  const {target,eye}=framing();
  controls.enableDamping=false;
  controls.update();
  controls.enableDamping=true;
  const from=camera.position.clone(),start=controls.target.clone();
  const span=from.distanceTo(eye);
  const path=switching?orbitPath(from.clone().sub(start),eye.clone().sub(target),span):null;
  flight={path,from,start,target,eye,time:0,duration:Math.min(2.4,1+span*.038),lift:Math.min(6,span*.21),arrive:!instant};
  controls.enabled=false;
  hover=null;
  if(instant||reduce)travel(5);
}
function travel(dt){
  const f=flight;
  f.time+=dt;
  const t=Math.min(1,f.time/f.duration),u=t*t*(3-2*t);
  controls.target.lerpVectors(f.start,f.target,u);
  if(f.path){
    f.path(camera.position,u).add(controls.target);
  }else{
    camera.position.lerpVectors(f.from,f.eye,u);
    camera.position.y+=f.lift*4*u*(1-u);
  }
  camera.lookAt(controls.target);
  if(t===1){
    flight=null;
    controls.enabled=true;
    controls.update();
    const item=rides[current];
    for(const other of rides)if(!focused||other!==item)other.toggle?.(false);
    if(f.arrive&&focused&&!reduce&&item.kick&&clock-item.last>3)nudge(item,.34,.32);
  }
}
let hover;
visit(1,false,true);
document.querySelector('header').inert=true;
// Paint the basin while the four compact meshes decode.
renderer.render(scene,camera);
await Promise.all(rides.map(async item=>Object.assign(item,await mount(item)))).catch(e=>{
  $('status').textContent='A pony could not load. Refresh to retry.';
  throw e;
});
document.querySelector('header').inert=false;
$('status').textContent='Tap to play · Choose Focus to approach';
setTimeout(()=>$('status').style.opacity=0,4500);
$('prev').onclick=()=>visit(current-1);
$('next').onclick=()=>visit(current+1);
$('focus').onclick=()=>visit(current);
$('wide').onclick=()=>visit(current,false);
let idle;
function wake(){
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle=setTimeout(()=>{document.body.classList.add('idle')},5000);
}
for(const type of ['pointermove','pointerdown','keydown','wheel'])window.addEventListener(type,wake);
wake();
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')visit(current,false);
  if(e.key==='ArrowRight')visit(current+1);
  if(e.key==='ArrowLeft')visit(current-1);
  if(e.key===' '&&e.target===document.body)nudge(rides[current],.7,1);
});
const ray=new T.Raycaster();
function pick(x,y){
  ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),camera);
  let best;
  rides.forEach(({root},i)=>{
    const hit=ray.intersectObject(root,true)[0];
    if(hit&&(!best||hit.distance<best.distance))best={i,distance:hit.distance,x:root.worldToLocal(hit.point).x};
  });
  return best;
}
function dolly(amount,x,y){
  if(flight)return;
  if(!focused){
    if(amount<0)visit(pick(x,y)?.i??current);
    return;
  }
  zoom*=Math.exp(amount);
  if(zoom>1.13){visit(current,false);return}
  zoom=Math.max(.27,zoom);
  camera.position.sub(controls.target).setLength(framing().distance*zoom).add(controls.target);
  controls.update();
}
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  if(e.deltaY)dolly(T.MathUtils.clamp(e.deltaY*.002,-.26,.26),e.clientX,e.clientY);
},{passive:false});
let press,pinch;
const fingers=new Map();
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);
  press=fingers.size===1?e:null;
  if(fingers.size===2)pinch=gap();
});
function gap(){
  const [a,b]=fingers.values();
  return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
canvas.addEventListener('pointermove',e=>{
  if(fingers.has(e.pointerId)){
    fingers.set(e.pointerId,e);
    if(press&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>6)press=null;
    if(fingers.size===2){
      const [a,b]=fingers.values(),d=gap();
      if(d&&pinch)dolly(Math.log(pinch/d),(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2);
      pinch=d;
    }
  }else if(e.pointerType==='mouse')hover=e;
});
function release(e){
  fingers.delete(e.pointerId);
  if(press&&e.type==='pointerup'&&press.pointerId===e.pointerId){
    const hit=pick(e.clientX,e.clientY);
    if(hit){
      if(!focused)select(hit.i);
      nudge(rides[hit.i],hit.x,Math.min(1.2,.65+Math.abs(hit.x)*.45));
    }
  }
  press=null;
}
canvas.addEventListener('pointerup',release);
canvas.addEventListener('pointercancel',release);
window.addEventListener('resize',()=>visit(current,focused,true));
let last=performance.now(),elapsed=0,next=2;
renderer.setAnimationLoop(time=>{
  const wall=Math.max(0,(time-last)/1000);
  const dt=Math.min(.1,wall);
  last=time;clock+=dt;elapsed+=dt;
  if(hover&&!flight){
    const hit=pick(hover.clientX,hover.clientY);
    canvas.style.cursor=hit?'pointer':'grab';
    if(hit&&!focused&&hit.i!==current)select(hit.i);
    hover=null;
  }
  if(!reduce&&clock>=next){
    const still=rides.filter(r=>clock-r.last>7);
    if(still.length)nudge(still[Math.floor(Math.random()*still.length)],.28,.21);
    next=clock+1+Math.random();
  }
  while(elapsed>=1/120){
    rides.forEach(r=>r.tick(1/120));
    elapsed-=1/120;
  }
  rides.forEach(r=>r.pose());
  if(flight)travel(wall);else controls.update();
  renderer.render(scene,camera);
});
