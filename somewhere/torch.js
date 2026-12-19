import * as T from 'three';
import {torchRides,trail} from './torch-rides.js';
import {createBeam} from './beam.js';
import {createField} from './field.js';


const canvas=document.querySelector('canvas'),note=document.querySelector('#note');
const marks=document.querySelector('#marks'),sound=document.querySelector('#sound');
const renderer=new T.WebGLRenderer({canvas,antialias:true});
const camera=new T.PerspectiveCamera(46,1,.035,60);
const compact=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;

const loading=document.querySelector('#loading');
function failed(error){
  loading.textContent='The meadow could not load. Refresh to retry.';
  throw error;
}
const torch=createBeam(trail),field=await createField({compact,torch}).catch(failed);
const herd=await torchRides(field.scene,field.land,camera,torch,f=>{
  loading.style.setProperty('--loaded',f*85+'%');
}).catch(failed);
// PBR light for the close-up. The beam shader supplies distance and cone falloff.
const lamp=new T.PointLight(0xfff5e7,2.15,0,0);
field.scene.add(lamp);
const start=new T.Vector3(2.38,2.12,-10.42);
const found=new Set(),keys=new Set();
const cursor=new T.Vector2(.05,-.06),target=cursor.clone(),ray=new T.Raycaster();
let started=false,yaw=0,press,grip,last=0,clock=0,candidate,dwell=0,nextCheck=0,hide=12;
camera.position.copy(start);
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt((compact?1250000:2350000)/(w*h))));
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.fov=Math.min(54,2*Math.atan(.82/camera.aspect)*180/Math.PI);
  camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
for(const mesh of herd.meshes)marks.append(document.createElement('i'));
const hint=compact?'Left pad to walk · Drag to aim · Tap or drag a pony':'WASD or arrows to walk · Aim near edges to turn · Tap or drag a pony';
note.textContent=hint;
let audio;
sound.onclick=()=>{
  audio??=new AudioContext();
  const on=sound.textContent==='Sound off';
  if(on)audio.resume();else audio.suspend();
  sound.textContent=on?'Sound on':'Sound off';
};
function chime(i){
  if(audio?.state!=='running')return;
  const t=audio.currentTime;
  for(const harmonic of [1,2.01,3.98]){
    const tone=audio.createOscillator(),gain=audio.createGain();
    tone.frequency.value=[261.63,293.66,329.63,392,440,523.25][i]*harmonic;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.067/harmonic,t+.018);
    gain.gain.exponentialRampToValueAtTime(.00001,t+3/harmonic);
    tone.connect(gain).connect(audio.destination);tone.start(t);tone.stop(t+3);
  }
}
// A requested hint gives a bearing, leaving the actual search to the player.
const hintButton=document.querySelector('#hint');
function bearing(){
  let nearest=Infinity,angle=0;
  for(const mesh of herd.meshes){
    if(found.has(mesh))continue;
    const dx=mesh.position.x-camera.position.x,dz=mesh.position.z-camera.position.z;
    const distance=Math.hypot(dx,dz);
    if(distance>=nearest)continue;
    nearest=distance;
    angle=Math.atan2(dx,-dz)+yaw;
    angle=Math.atan2(Math.sin(angle),Math.cos(angle));
  }
  if(!Number.isFinite(nearest))return;
  const turn=Math.abs(angle)>2.4?'Behind you':Math.abs(angle)<.28?'Straight ahead':angle<0?'To your left':'To your right';
  note.textContent=turn+(nearest<3?' · Look down':nearest<6?' · Close by':' · Further into the grass');
  started=true;hide=clock+4;note.style.opacity=1;
}
hintButton.onclick=bearing;
function point(e){
  started=true;
  target.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
}
const fingers=new Map(),velocity=new T.Vector2(),wish=new T.Vector2();
let pitch=-.164,spread=.19,gap=0,stride=0;
if(new URLSearchParams(location.search).get('pony')==='jade'){
  const jade=herd.meshes.find(m=>m.name==='Pearl');
  camera.position.set(jade.position.x,2.12,jade.position.z+3.35);

  pitch=-.27;
  cursor.set(0,-.19);
  target.copy(cursor);
  spread=.36;
}
function widen(value){spread=T.MathUtils.clamp(value,.055,.42)}
function resetView(){
  releaseGrip(true);
  yaw=0;pitch=-.164;stride=0;spread=.19;
  keys.clear();velocity.set(0,0);camera.position.copy(start);
  target.set(.05,-.06);cursor.copy(target);
}
function pinch(){
  const [a,b]=fingers.values();
  return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
canvas.onpointermove=e=>{
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,e);
  if(fingers.size===2){
    const distance=pinch();
    if(gap>1)widen(spread*distance/gap);
    gap=distance;
  }else if(!fingers.size||press){
    point(e);
    if(grip)grip.move(e.clientX-press.clientX,e.clientY-press.clientY);
  }
};
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);
  press=fingers.size===1?e:null;
  if(press){
    point(e);
    if(clock>=1.36)grip=herd.grab(camera,target);
  }else releaseGrip(true);
  if(fingers.size===2)gap=pinch();
};
function releaseGrip(cancel){
  grip?.end(cancel);
  grip=press=null;
}
canvas.onpointercancel=canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(press?.pointerId===e.pointerId)releaseGrip(e.type==='pointercancel');
};
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  widen(spread*Math.exp(T.MathUtils.clamp(e.deltaY*(e.deltaMode? .05:.002),-.4,.4)));
},{passive:false});
const controls=['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','KeyW','KeyA','KeyS','KeyD','Equal','Minus','NumpadAdd','NumpadSubtract'];
window.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape')resetView();
  if(e.code==='KeyH')bearing();
  if(controls.includes(e.code)){
    e.preventDefault();started=true;keys.add(e.code);
    if(!e.repeat&&['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code))
      widen(spread+(e.code==='Equal'||e.code==='NumpadAdd' ? .025 : -.025));
  }
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear();fingers.clear();releaseGrip(true);velocity.set(0,0)};
const held=(a,b)=>Number(keys.has(a)||keys.has(b));
const stick=document.querySelector('#stick'),pad=new T.Vector2();
function steer(e){
  const box=stick.getBoundingClientRect();
  pad.set((e.clientX-box.left)/38-1,(e.clientY-box.top)/38-1).clampLength(0,1);
  stick.firstElementChild.style.transform=`translate(${25*pad.x}px,${25*pad.y}px)`;
}
stick.onpointerdown=e=>{started=true;stick.setPointerCapture(e.pointerId);steer(e)};
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)};
stick.onlostpointercapture=()=>{pad.set(0,0);stick.firstElementChild.style.transform=''};
function walk(dt){
  wish.set(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),
           held('KeyS','ArrowDown')-held('KeyW','ArrowUp')).add(pad);
  wish.clampLength(0,1).multiplyScalar(2.3);
  velocity.lerp(wish,reduced?1:1-Math.exp(-10*dt));
  const pos=camera.position,c=Math.cos(yaw),s=Math.sin(yaw);
  const oldX=pos.x,oldZ=pos.z;
  pos.x+=(velocity.x*c+velocity.y*s)*dt;
  pos.z+=(velocity.y*c-velocity.x*s)*dt;
  // Keep feet inside the meadow, on the near side of the fence.
  pos.z=T.MathUtils.clamp(pos.z,-20,0);
  pos.x=T.MathUtils.clamp(pos.x,Math.max(-4.75+.10*(pos.z+8),pos.z*1.3-3),Math.min(11,3-pos.z*1.3));
  for(const mesh of herd.meshes){
    const dx=pos.x-mesh.position.x,dz=pos.z-mesh.position.z;
    const distance=Math.hypot(dx,dz),radius=mesh.scale.x*2.55;
    if(distance<radius&&distance>0){
      pos.x+=dx*(radius/distance-1);pos.z+=dz*(radius/distance-1);
    }
  }
  const travel=Math.hypot(pos.x-oldX,pos.z-oldZ);
  stride+=travel*6;
  const bob=reduced?0:.018*Math.sin(stride)*Math.min(1,travel/Math.max(dt,.001));
  pos.y=2.12+field.land(pos.x,-pos.z)+bob;
  widen(spread+dt*.2*(held('Equal','NumpadAdd')-held('Minus','NumpadSubtract')));
}

// Check the actual meshes only while searching, at ten samples per second.
function search(){
  if(clock<1.36||!started||clock<nextCheck||found.size===herd.meshes.length)return;
  nextCheck=clock+.1;
  ray.far=18;
  const contact=herd.pick(ray);
  const hit=contact?.object;
  if(hit!==candidate){candidate=hit;dwell=clock}
  if(!hit||found.has(hit)||clock-dwell<.55)return;
  if(contact.distance>6){
    if(clock>hide||hide===12){
      note.textContent='A little closer…';
      note.style.opacity=1;hide=clock+1.6;
    }
    return;
  }
  marks.children[found.size].className='lit';
  chime(found.size);found.add(hit);

  if(found.size===herd.meshes.length){
    hintButton.hidden=true;
    const replay=document.createElement('button');
    replay.textContent='Begin again';
    replay.onclick=()=>{
      hintButton.hidden=false;
      found.clear();candidate=null;started=false;
      for(const mark of marks.children)mark.className='';
      note.textContent=hint;
      note.style.opacity=1;hide=clock+12;
      resetView();
      replay.remove();
    };
    marks.after(replay);
  }
  note.textContent=found.size===herd.meshes.length?'All six, still here.':hit.name==='Pearl'?'Jade':hit.name;
  note.style.opacity=1;hide=clock+(found.size===herd.meshes.length?6:2.2);
}
// A faint veil of suspended dust keeps the torch visible above the horizon.
const mist=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{cursor:{value:cursor},aspect:{value:1},radius:{value:1}},
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
  fragmentShader:`varying vec2 p;uniform vec2 cursor;uniform float aspect,radius;
    void main(){
      float r=length((p-cursor)*vec2(aspect,1.))/radius;
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor=vec4(1.,.865,.61,(.042+.018*grain)*(1.-smoothstep(.3,1.45,r)));
    }`
}));
mist.frustumCulled=false;mist.renderOrder=5;field.scene.add(mist);
// Warm every program, vertex buffer and texture while the canvas is hidden.
// A tiny viewport avoids shading six full-screen ponies during startup.
async function prepare(){
  loading.textContent='Adjusting to the dark…';
  await renderer.compileAsync(field.scene,camera);
  const eye=camera.position.clone();
  renderer.setViewport(0,0,32,32);
  for(const [i,root] of herd.meshes.entries()){
    camera.position.copy(root.position).add(new T.Vector3(0,1.6,6));
    camera.lookAt(root.position.x,root.position.y+.9,root.position.z);
    renderer.render(field.scene,camera);
    loading.style.setProperty('--loaded',85+15*(i+1)/herd.meshes.length+'%');
    await new Promise(requestAnimationFrame);
  }
  camera.position.copy(eye);
  resize();
  renderer.setViewport(0,0,innerWidth,innerHeight);
  renderer.clear();
  document.body.classList.remove('loading');
}
await prepare().catch(failed);
renderer.setAnimationLoop(ms=>{
  const dt=Math.min(.08,(ms-last)*.001);last=ms;clock+=dt;
  // A warm filament catches quickly and settles as the hand lifts the beam.
  const ignition=T.MathUtils.smoothstep(clock,.28,.47);
  const lift=reduced?1:T.MathUtils.smoothstep(clock,.32,1.36);
  torch.power.value=reduced?1:ignition*(1+.14*Math.exp(-Math.max(0,clock-.47)*6));
  if(clock>1.45&&document.body.classList.contains("opening"))document.body.classList.remove('opening');
  cursor.lerp(target,reduced?1:1-Math.exp(-16*dt));
  const half=Math.tan(camera.fov*Math.PI/360);

  if(!grip)yaw-=Math.sign(cursor.x)*T.MathUtils.smoothstep(Math.abs(cursor.x),.78,1)*dt*1.42;

  walk(dt);
  if(!grip)pitch+=(-.164+.38*cursor.y-pitch)*(reduced?1:1-Math.exp(-5*dt));
  camera.rotation.set(pitch-.34*(1-lift),yaw,0,'YXZ');camera.updateMatrixWorld();
  ray.setFromCamera(cursor,camera);
  torch.aim.copy(ray.ray.direction);
  const width=(press?spread*.6:spread)*(.62+.38*lift);
  torch.width.value+=(width-torch.width.value)*(reduced?1:1-Math.exp(-12*dt));
  mist.material.uniforms.aspect.value=camera.aspect;
  mist.material.uniforms.radius.value=Math.max(.0001,torch.width.value*ignition/half);
  if(started&&clock>hide)note.style.opacity=0;
  herd.step(dt);
  field.update(reduced?0:clock,camera,canvas.height,renderer);
  lamp.position.set(-.17,.19,0).applyMatrix4(camera.matrixWorld);

  renderer.render(field.scene,camera);
  search();
});
