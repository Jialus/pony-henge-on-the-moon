import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.querySelector('canvas');
const renderer = new T.WebGLRenderer({ canvas, antialias:true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40,1,.03,500);
const vec = (x,y,z) => new T.Vector3(x,y,z);
const pmrem = new T.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room).texture;
scene.environmentIntensity = .47;
room.dispose();
pmrem.dispose();
const sun = new T.DirectionalLight(0xffebce,3.4);
sun.position.set(-5,6,4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:24});
sun.shadow.camera.updateProjectionMatrix();
Object.assign(sun.shadow,{radius:2.3,normalBias:.006,bias:-.00012});
const rim = new T.DirectionalLight(0xa2ceff,1.7);
rim.position.set(2,3,-5);
scene.add(sun,rim);
const controls = new OrbitControls(camera,canvas);
controls.enablePan=false;
controls.enableDamping=true;
controls.minDistance=3;
controls.maxDistance=19;
controls.maxPolarAngle=Math.PI*.51;
controls.target.set(0,1.65,0);
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
function home(){
  camera.position.copy(controls.target).add(vec(.56,.135,.83).normalize().multiplyScalar(Math.max(7.6,6.75/camera.aspect)));
  controls.update();
}
resize();
home();
window.addEventListener('resize',resize);

let seed=2760;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
function grain(size,range,repeat){
  const data=new Uint8Array(size*size*4);
  for(let i=0;i<data.length;i+=4){
    const tone=255-random()*range;
    data.set([tone,tone,tone,255],i);
  }
  const map=new T.DataTexture(data,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.setScalar(repeat);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
const dust=grain(512,125,70);
const ground=new T.PlaneGeometry(150,150,260,260).rotateX(-Math.PI/2);
const points=ground.attributes.position;
for(let i=0;i<points.count;i++){
  const x=points.getX(i),z=points.getZ(i),d=Math.hypot(x,z);
  const ridge=Math.sin(x*.18+z*.26)+Math.cos(z*.34)+.47*Math.cos(x*.63+z*.41);
  points.setY(i,T.MathUtils.smoothstep(d,4,30)*(2.6+ridge*1.45+random()*.46));
}
ground.computeVertexNormals();
const floor=new T.Mesh(ground,new T.MeshStandardMaterial({color:0x777982,map:dust,bumpMap:dust,bumpScale:.038,roughness:1}));
floor.receiveShadow=true;
scene.add(floor);
const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x63646a,flatShading:true}),850);
const rock=new T.Object3D();
for(let i=0;i<stones.count;i++){
  const a=random()*6.283,d=2.45+random()*6.5,r=.009+random()**5*.14;
  rock.position.set(d*Math.cos(a),0,d*Math.sin(a));
  rock.scale.set(r,.6*r,r*1.36);
  rock.rotation.set(random(),a,random());
  rock.updateMatrix();
  stones.setMatrixAt(i,rock.matrix);
}
stones.castShadow=stones.receiveShadow=true;
scene.add(stones);
const stars=[];
for(let i=0;i<4200;i++){
  const a=random()*6.283,y=random(),d=Math.sqrt(1-y*y);
  stars.push(vec(d*Math.sin(a),y,d*Math.cos(a)).multiplyScalar(190));
}
scene.add(new T.Points(new T.BufferGeometry().setFromPoints(stars),new T.PointsMaterial({size:1.35,sizeAttenuation:false,color:0xadbdd9})));

const body=new T.Group(), frame=new T.Group(), pivot=new T.Group();
pivot.position.y=1.5;
body.position.y=-1.5;
pivot.add(body);
scene.add(pivot,frame);
const patina=grain(128,32,3);
const finishes=[0xffe6c5,0xda9958,0x45bed8,0x008aca,0xe4e5dd,0xdca66b,0xec3516,0x201512,0xf7d679,0xffffff,0x4e4944]
.map((color,i)=>new T.MeshStandardMaterial({color,roughness:i===4?.23:.43,metalness:i===4?.88:i===3?.24:0,map:patina}));
function part(parent,geometry,m){
  const mesh=new T.Mesh(geometry,finishes[m]);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
const ball=new T.SphereGeometry(1,36,24);
function oval(m,x,y,z,a,b,c,angle){
  const mesh=part(body,ball,m);
  mesh.position.set(x,y,z);
  mesh.scale.set(a,b,c);
  mesh.rotation.z=angle;
}
// Interpolate the C++ cross sections into smooth, tapered molded shells.
let wasm;
function sweep(m,ptr,count){
  const data=new Float32Array(wasm.memory.buffer,ptr,count*5);
  const centers=[],radii=[];
  for(let i=0;i<data.length;i+=5){
    centers.push(vec(data[i],data[i+1],data[i+2]));
    radii.push(vec(data[i+3],data[i+4]||data[i+3],0));
  }
  const path=new T.CatmullRomCurve3(centers),profile=new T.CatmullRomCurve3(radii,false,'catmullrom');
  const round=radii.every(r=>r.x===r.y);
  const rows=count*6,cols=32;
  const geo=new T.TubeGeometry(path,rows,1,cols,false);
  const pos=geo.attributes.position;
  for(let i=0;i<=rows;i++){
    const t=path.getUtoTmapping(i/rows),p=path.getPoint(t),r=profile.getPoint(t);
    const tangent=path.getTangent(t);
    const n=round?geo.normals[i]:vec(-tangent.y,tangent.x,0).normalize();
    const b=round?geo.binormals[i]:tangent.clone().cross(n);
    for(let j=0;j<=cols;j++){
      const a=j*2*Math.PI/cols;
      const v=p.clone().addScaledVector(n,-Math.cos(a)*r.x).addScaledVector(b,Math.sin(a)*r.y);
      pos.setXYZ(i*(cols+1)+j,v.x,v.y,v.z);
    }
  }
  geo.computeVertexNormals();
  part(body,geo,m);
}
function tube(parent,m,points,r,segments=48){
  return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,10,false),m);
}
const springs=[];
function suspension(x,s){
  const start=vec(x*1.78,1.444,s*.92),end=vec(x*.748,1.444,s*.66);
  const coil=[];
  for(let i=0;i<=320;i++){
    const t=i/320,a=t*64*Math.PI,r=Math.min(1,t*24,(1-t)*24)*.056;
    coil.push(vec(t,r*Math.cos(a),r*Math.sin(a)));
  }
  const mesh=tube(frame,4,coil,.014,512);
  springs.push({start,end,mesh});
  const bolt=part(frame,ball,4);
  bolt.position.copy(start);
  bolt.scale.set(.085,.073,.083);
  if(s===1){
    const a=x*1.78;
    tube(frame,3,[vec(a,.059,-.92),vec(a,1.45,-.92),vec(a,1.77,-.89),vec(a,1.9,-.74),
      vec(a,1.95,0),vec(a,1.9,.74),vec(a,1.77,.89),vec(a,1.45,.92),vec(a,.059,.92)],.055);
  }
  if(x===1)tube(frame,3,[vec(-1.78,.16,s*.92),vec(-1.75,.07,s*.92),vec(-1.61,.055,s*.92),
    vec(1.61,.055,s*.92),vec(1.75,.07,s*.92),vec(1.78,.16,s*.92)],.055);
}
const response=await fetch(new URL('./pony.wasm',location.href));
const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),{env:{oval,sweep,suspension,sinf:Math.sin,cosf:Math.cos}});
wasm=instance.exports;
wasm.build();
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
const axis=vec(1,0,0),delta=vec();
let last=0;
renderer.setAnimationLoop(time=>{
  let elapsed=Math.min(.08,(time-last)/1000);
  last=time;
  while(elapsed>0){
    const dt=Math.min(elapsed,1/120);
    wasm.step(dt);
    elapsed-=dt;
  }
  pivot.position.y=1.5+wasm.height();
  pivot.rotation.z=wasm.angle();
  pivot.updateMatrix();
  for(const {start,end,mesh} of springs){
    delta.copy(end);
    delta.y-=1.5;
    delta.applyMatrix4(pivot.matrix).sub(start);
    mesh.position.copy(start);
    mesh.scale.x=delta.length();
    mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
  }
  controls.update();
  renderer.render(scene,camera);
});
