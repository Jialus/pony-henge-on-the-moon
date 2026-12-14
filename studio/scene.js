import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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
scene.environmentIntensity = .29;
room.dispose();
pmrem.dispose();
const sun = new T.DirectionalLight(0xfff2df,3.75);
sun.position.set(-2,6,4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:24});
sun.shadow.camera.updateProjectionMatrix();
Object.assign(sun.shadow,{radius:2.3,normalBias:.006,bias:-.00012});
const rim = new T.DirectionalLight(0xa2ceff,.92);
rim.position.set(2,3,-5);
scene.add(sun,rim);
const controls = new OrbitControls(camera,canvas);
controls.enablePan=false;
controls.enableDamping=true;
controls.minDistance=3;
controls.maxDistance=19;
controls.maxPolarAngle=Math.PI*.51;
controls.target.set(0,1.58,0);
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
function home(){
  camera.position.copy(controls.target).add(vec(.775,.351,.66).normalize().multiplyScalar(Math.max(8.05,6.5/camera.aspect)));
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
const dust=grain(512,180,52);
const ground=new T.PlaneGeometry(150,150,380,380).rotateX(-Math.PI/2);
const points=ground.attributes.position;
const craters=Array.from({length:90},()=>{
  const a=random()*6.283,d=4+random()*31;
  return [d*Math.cos(a),d*Math.sin(a),.22+random()**2*2.8];
});
function terrain(x,z){
  const d=Math.hypot(x,z);
  const ridge=Math.sin(x*.18+z*.26)+Math.cos(z*.34)+.47*Math.cos(x*.63+z*.41);
  let y=T.MathUtils.smoothstep(d,5,30)*(1.24+ridge*1.18+.35*Math.sin(1.3*x)*Math.sin(z*.82));
  y+=.038*Math.sin(2*x+z)*Math.cos(3*z)+.019*Math.sin(7*x-z);
  for(const [cx,cz,r] of craters){
    const q=((x-cx)**2+(z-cz)**2)/(r*r);
    if(q<2.5)y+=r*(.092*Math.exp(-12*(q-1)**2)-.18*Math.exp(-3*q*q));
  }
  return y*T.MathUtils.smoothstep(d,2.1,3.4);
}
const tint=[];
for(let i=0;i<points.count;i++){
  let x=points.getX(i),z=points.getZ(i);
  // Concentrate triangles around the feet while preserving the distant horizon.
  x*=.22+.78*Math.abs(x)/75;
  z*=.22+.78*Math.abs(z)/75;
  points.setXYZ(i,x,terrain(x,z),z);
  const contact=Math.max(0,Math.abs(x)-1.78)**2+(Math.abs(z)-.92)**2;
  const value=(.7+.3*random()+.12*Math.sin(x*4)*Math.cos(z*5))*(1-.67*Math.exp(-47*contact));
  tint.push(value,value,value);
}
ground.setAttribute('color',new T.Float32BufferAttribute(tint,3));
ground.computeVertexNormals();
const floor=new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,color:0x74747a,map:dust,bumpMap:dust,bumpScale:.1,roughness:1}));
floor.receiveShadow=true;
scene.add(floor);
const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x63646a,flatShading:true}),3100);
const rock=new T.Object3D();
for(let i=0;i<stones.count;i++){
  const a=random()*6.283,d=random()*10,r=.004+random()**7*(d<2.4?.028:.165);
  rock.position.set(d*Math.cos(a),0,d*Math.sin(a));
  rock.position.y=terrain(rock.position.x,rock.position.z)-r*.12;
  rock.scale.set(r,.34*r,r*(1+random()));
  stones.setColorAt(i,new T.Color().setScalar(.38+.68*random()));
  rock.rotation.set(random(),a,random());
  rock.updateMatrix();
  stones.setMatrixAt(i,rock.matrix);
}
stones.castShadow=stones.receiveShadow=true;
scene.add(stones);
const stars=[];
for(let i=0;i<1500;i++){
  const a=random()*6.283,y=random(),d=Math.sqrt(1-y*y);
  stars.push(vec(d*Math.sin(a),y,d*Math.cos(a)).multiplyScalar(190));
}
scene.add(new T.Points(new T.BufferGeometry().setFromPoints(stars),new T.PointsMaterial({size:1.35,sizeAttenuation:false,color:0xadbdd9})));

const body=new T.Group(), frame=new T.Group(), pivot=new T.Group();
pivot.position.y=1.5;
body.position.y=-1.5;
pivot.add(body);
scene.add(pivot,frame);
const hint=document.querySelector('#hint');
const push=document.querySelector('#push');
const springs=[];
const metal=new T.MeshStandardMaterial({color:0xd4d0c4,roughness:.31,metalness:.81,envMapIntensity:2});
function mount(x,s){
  const start=vec(x*1.78,1.444,s*.92),end=vec(x*.748,1.444,s*.66);
  const coil=[];
  for(let i=0;i<=440;i++){
    const t=i/440,a=t*88*Math.PI,r=Math.min(1,t*28,(1-t)*28)*.052;
    coil.push(vec(t,r*Math.cos(a),r*Math.sin(a)));
  }
  const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(coil),704,.011,8,false);
  for(const [parent,point] of [[frame,start],[body,end]]){
    const hook=new T.Mesh(new T.TorusGeometry(.046,.012,10,24),metal);
    hook.position.copy(point);
    hook.rotation.y=.44*x*s;
    parent.add(hook);
  }
  const mesh=new T.Mesh(geometry,metal);
  mesh.castShadow=true;
  frame.add(mesh);
  springs.push({start,end,mesh});
}

// Object-space wear stays registered to the molding as it moves.
function surface(material){
  if(material.name==="Aged vinyl"){
    material.roughness=.225;
    material.envMapIntensity=1.65;
  }
  const enamel=material.name==='Enamel';
  const maple=material.name==='Beech';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalPoint=position;');
    shader.fragmentShader=`varying vec3 localPoint;
      float hash3(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.zyx+31.32);
        return fract((p.x+p.y)*p.z);
      }
      float mottling(vec3 p){
        vec3 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        vec3 e=vec3(1.,0.,0.);
        return mix(mix(mix(hash3(a),hash3(a+e),t.x),mix(hash3(a+e.yxy),hash3(a+e+e.yxy),t.x),t.y),
          mix(mix(hash3(a+e.zyx),hash3(a+e+e.zyx),t.x),mix(hash3(a+e.yxy+e.zyx),hash3(a+1.),t.x),t.y),t.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float wear=mottling(localPoint*29.)*.6+mottling(localPoint*105.)*.4;
      float speckle=mottling(localPoint*290.);
      diffuseColor.rgb*=.79+.22*wear+.11*speckle;
      ${enamel?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.12,.053),smoothstep(.77,.89,wear));':''}
      ${maple?'diffuseColor.rgb*=.86+.14*sin(localPoint.y*550.+wear*4.);':''}
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.16*(wear-.5)+.08*(speckle-.5),.14,.96);`);
  };
  material.customProgramCacheKey=()=>material.name;
}
const loader=new GLTFLoader();
const [model,physics]=await Promise.all([
  loader.loadAsync(`./bluebell.glb?v=${__BLUEBELL_VERSION__}`),
  fetch('../blue-pony/pony.wasm').then(r=>r.arrayBuffer()).then(bytes=>
    WebAssembly.instantiate(bytes,{env:{oval(){},sweep(){},suspension(){},sinf:Math.sin,cosf:Math.cos}}))
]).catch(err=>{hint.textContent='Could not load Bluebell. Reload to retry.';throw err;});
const wasm=physics.instance.exports;
model.scene.traverse(o=>{
  if(!o.isMesh)return;
  o.castShadow=o.receiveShadow=true;
  surface(o.material);
});
for(const component of [...model.scene.children]){
  (component.name==='Stand'?frame:body).add(component);
}
for(const x of [-1,1])for(const s of [-1,1])mount(x,s);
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
