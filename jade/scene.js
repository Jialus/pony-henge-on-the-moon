import { emboss } from './relief.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lunarScene } from '../studio/lunar-scene.js';
import { initial,step,push,axle,height,anchor,top,endpoint } from './suspension.js';
import { lumber,weather } from './materials.js';
import { dress } from './tie.js';
import url from './pearl.glb?url';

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
const {scene:body}=await new GLTFLoader().loadAsync(url).catch(err=>{
  hint.textContent='Could not load Pearl. Reload to retry.';
  throw err;
});
body.traverse(o=>{
  if(!o.isMesh)return;
  o.castShadow=o.receiveShadow=true;
  if(o.name==='Embossed_skirts')emboss(o);
  if(o.material.name==='White jade'||o.material.name.startsWith('Worn dowel'))weather(o.material);
});
const pivot=new T.Group();
scene.add(pivot);
pivot.add(body);
body.position.y=-height;
const cloth=dress(body,scene);
const ride=initial();
const metal=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:2});
const black=metal(0x272322,.37,.58),nickel=metal(0xbab7b1,.33,.8);
const cap=metal(0x7b554b,.39,.02),hole=metal(0x39211c,.6,.1);
function mesh(parent,geo,mat,p){
  const m=new T.Mesh(geo,mat);
  parent.add(m);
  m.position.copy(p);
  m.castShadow=m.receiveShadow=true;
  return m;
}
function cylinder(parent,p,r,len,mat,axis='z'){
  const o=mesh(parent,new T.CylinderGeometry(r,r,len,36),mat,p);
  if(axis==='z')o.rotation.x=Math.PI/2;
  if(axis==='x')o.rotation.z=Math.PI/2;
  return o;
}
function timber(x,y,z,w,h,d,a=0){
  const geo=new RoundedBoxGeometry(w,h,d,4,.049);
  const p=geo.attributes.position,uv=geo.attributes.uv;
  const offset=x*1.73+z*.31+y*.57;
  const across=d>w;
  // Grain runs down the length of each member. Smooth moulded edge returns.
  const tone=[];
  for(let i=0;i<p.count;i++){
    const u=across?p.getZ(i):p.getX(i);
    const side=across?p.getX(i):p.getZ(i);
    uv.setXY(i,offset+u*.42+side*.07,.52+offset*.33+p.getY(i)*.79+side*.32);
    const face=Math.abs(across?geo.attributes.normal.getX(i):geo.attributes.normal.getZ(i));
    const k=.79+.21*face;
    tone.push(k,k,k);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  lumber.vertexColors=true;
  mesh(scene,geo,lumber,vec(x,y,z)).rotation.z=a;
}
const span=1.19;
const springs=[];
const axis=vec(1,0,0),delta=vec();
function coil(s,t){
  const front=s===1;
  const turns=front?31:26, radius=front?.039:.058, wire=front?.0098:.014;
  const points=[];
  // Straight leads leave the thinner front tension springs at each eye.
  const lead=front?.096:.025;
  for(let i=0;i<=turns*20;i++){
    const u=i/(turns*20),a=u*turns*2*Math.PI;
    const r=radius*Math.min(1,u*turns*2,(1-u)*turns*2);
    points.push(vec(lead+u*(1-2*lead),r*Math.cos(a),r*Math.sin(a)));
  }
  points.unshift(vec(0,0,0));
  points.push(vec(1,0,0));
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points),turns*24,wire,12,false);
  const mat=front?metal(0xffffff,.32,.82):metal(0x1a1819,.295,.39);
  if(front){
    mat.vertexColors=true;
    mat.envMapIntensity=1.45;
    const color=[],p=geo.attributes.position;
    const iron=new T.Color(0xb0aca1),oxide=new T.Color(0x763413);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const patch=.29*Math.sin(61*u+76*y)+.25*Math.cos(107*u+102*z)+.21*Math.sin(721*u+252*y);
      const grain=.5+.5*Math.sin(1312*u+1349*z+1244*y);
      const centre=t>0?.565:.46;
      const amount=(1-T.MathUtils.smoothstep(Math.abs(u-centre),.108,.31))*(.85+patch);
      const c=iron.clone().lerp(oxide,Math.min(1,amount)).multiplyScalar(.56+grain*.53);
      color.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 vUvRust;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvUvRust=uv;');
      shader.fragmentShader='varying vec2 vUvRust;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float pitting=fract(sin(dot(floor(vUvRust*vec2(480.,47.)),vec2(14.27,61.73)))*23819.15);
          diffuseColor.rgb*=.65+.56*pitting;`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          float rust=smoothstep(.045,.19,vColor.r-vColor.b);
          float pit=pitting;
          roughnessFactor+=.39*rust+.09*pit;`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          metalnessFactor*=1.-.84*rust;`);
    };
  }
  const m=mesh(scene,geo,mat,vec());
  const pin=vec(s*anchor,top,t*span);
  [pin,vec(s*axle,height,t*span)].map((p,i)=>{
    const hook=mesh(i?body:scene,new T.TorusGeometry(.046,front?.009:.013,10,36),front?nickel:black,p);
    hook.rotation.x=i?.22:0;

  });
  springs.push(()=>{
    const [x,y]=endpoint(ride,s);
    delta.set(x-pin.x,y-pin.y,0);
    m.position.copy(pin).addScaledVector(delta,.045/delta.length());
    m.scale.x=delta.length()-.09;
    m.quaternion.setFromUnitVectors(axis,delta.normalize());
  });
}
for(const t of [-1,1]){
  const z=t*span;
  timber(0,.184,z,3.96,.313,.196);
  badge(z,t);
  for(const s of [-1,1]){
    timber(1.805*s,.902,z,1.817,.342,.209,Math.PI/2+.158*s);
    timber(1.172*s,.842,z,1.482,.269,.185,s*.884);
    for(const [x,y] of [[.693,.184],[1.835,.24],[1.453,.184]]){
      cylinder(scene,vec(x*s,y,z+t*.097),.036,.023,cap);
    }
    // Recessed end socket, inset cross rail tenon and plug.
    const recess=mesh(scene,new RoundedBoxGeometry(.161,.331,.016,3,.009),hole,
      vec(s*1.872,.46,z+t*.104));
    recess.rotation.z=.158*s;
    const insert=mesh(scene,new RoundedBoxGeometry(.13,.186,.03,3,.014),cap,
      vec(s*1.881,.401,z+t*.115));
    insert.rotation.z=.158*s;
    cylinder(scene,vec(s*anchor,top,z),.099,.218,hole);
    cylinder(scene,vec(s*anchor,top,z),.066,.223,black);
    const lip=mesh(scene,new T.TorusGeometry(.091,.012,10,48),cap,vec(s*anchor,top,z+t*.107));
    lip.scale.y=1.04;
    cylinder(scene,vec(s*anchor,top,z),.031,.255,nickel);
    cylinder(body,vec(s*axle,height,t*.778),.046,.924,black);
    cylinder(body,vec(s*axle,height,t*.451),.069,.122,black);
    cylinder(body,vec(s*axle,height,z),.021,.121,nickel,'x');
    coil(s,t);
  }
}
for(const s of [-1,1]){
  timber(s*1.865,.224,0,.218,.224,2.64);
  cylinder(scene,vec(s*1.865,.224,0),.056,2.665,cap);
}
function badge(z,t){
  const stamp=document.createElement('canvas');
  stamp.width=512;
  stamp.height=88;
  const ctx=stamp.getContext('2d');
  ctx.fillStyle='#644436';
  ctx.fillRect(0,0,512,88);
  ctx.textAlign='center';
  ctx.font='italic 900 65px sans-serif';
  ctx.fillStyle='#ad8070';
  ctx.fillText('HEDSTROM',256,67);
  const map=new T.CanvasTexture(stamp);
  map.colorSpace=T.SRGBColorSpace;
  const label=mesh(scene,new T.PlaneGeometry(.78,.134),
    new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.006,roughness:.48}),vec(0,.207,z+t*.099));
  if(t<0)label.rotation.y=Math.PI;
}
function pose(){
  pivot.position.set(ride.x,ride.y,0);
  pivot.rotation.z=ride.a;
  springs.forEach(update=>update());
  cloth.forEach(b=>b.draw());
}
function reset(){
  Object.assign(ride,initial());
  for(const b of cloth)for(let i=0;i<480;i++)b.step(ride,1/120,i===0);
  pose();
  home();
}
reset();
button.disabled=false;
button.onclick=()=>push(ride,.93);
document.querySelector('#reset').onclick=reset;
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
