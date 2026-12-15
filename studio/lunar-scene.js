import { basin,noise } from '../src/basin.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function lunarScene({
  targetHeight=1.58, direction=[.775,.351,.66], distance=8.05, width=6.5,
  gallery=false,railSpacing=.92, contactLength=1.78
}={}){
  const land=gallery && basin(gallery);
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
  const rim = new T.DirectionalLight(0xa2ceff,gallery ? .52 : .92);
  rim.position.set(2,3,-5);
  scene.add(sun,rim);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.enableDamping=true;
  controls.minDistance=3;
  controls.maxDistance=19;
  controls.maxPolarAngle=Math.PI*.51;
  controls.target.set(0,targetHeight,0);
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,gallery?Math.max(1,Math.min(1.65,Math.sqrt(3200000/(innerWidth*innerHeight)))):2));
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  function home(){
    camera.position.copy(controls.target).add(vec(...direction).normalize().multiplyScalar(Math.max(distance,width/camera.aspect)));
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
  if(gallery) {
    dust.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    dust.repeat.setScalar(24);
  }
  const ground=new T.PlaneGeometry(150,150,380,380).rotateX(-Math.PI/2);
  const points=ground.attributes.position;
  const craters=Array.from({length:90},()=>{
    const a=random()*6.283,d=4+random()*31;
    return [d*Math.cos(a),d*Math.sin(a),.22+random()**2*2.8];
  });
  function terrain(x,z){
    const d=Math.hypot(x,z);
    let impacts=0;
    for(const [cx,cz,r] of craters){
      const q=((x-cx)**2+(z-cz)**2)/(r*r);
      if(q<2.5)impacts+=r*(.092*Math.exp(-12*(q-1)**2)-.18*Math.exp(-3*q*q));
    }
    if(gallery) {
      return land.blend(x,z)*(land.relief(x,z)+.65*impacts);
    }
    const ridge=Math.sin(x*.18+z*.26)+Math.cos(z*.34)+.47*Math.cos(x*.63+z*.41);
    let y=T.MathUtils.smoothstep(d,5,30)*(1.24+ridge*1.18+.35*Math.sin(1.3*x)*Math.sin(z*.82));
    y+=.038*Math.sin(2*x+z)*Math.cos(3*z)+.019*Math.sin(7*x-z);
    return (y+impacts)*T.MathUtils.smoothstep(d,2.1,3.4);
  }
  const tint=[];
  for(let i=0;i<points.count;i++){
    let x=points.getX(i),z=points.getZ(i);
    // Concentrate triangles around the feet while preserving the distant horizon.
    x*=.22+.78*Math.abs(x)/75;
    z*=.22+.78*Math.abs(z)/75;
    points.setXYZ(i,x,terrain(x,z),z);
    const contact=gallery?1:Math.max(0,Math.abs(x)-contactLength)**2+(Math.abs(z)-railSpacing)**2;
    const value=(.7+.3*random()+.12*Math.sin(x*4)*Math.cos(z*5))*(1-.67*Math.exp(-47*contact));
    const shade=gallery?(.77+.22*noise(x*.41,z*.41)+.14*noise(2*x,2*z)+.18*random()):value;
    tint.push(shade,shade,shade);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  ground.computeVertexNormals();
  const floor=new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,color:gallery?0x79797d:0x74747a,map:dust,bumpMap:dust,bumpScale:gallery ? .24 : .1,roughness:1}));
  floor.receiveShadow=true;
  scene.add(floor);
  const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x63646a,flatShading:true}),gallery?9200:3100);
  const rock=new T.Object3D();
  const clusters=gallery?Array.from({length:85},()=>[random()*54-27,random()*54-27]):[];
  for(let i=0;i<stones.count;i++){
    const a=random()*6.283,d=random()*(gallery?32:10),r=.004+random()**7*(gallery?(d<17?.049:.24):(d<2.4?.028:.165));
    rock.position.set(d*Math.cos(a),0,d*Math.sin(a));
    if(gallery&&i%3){
      const [cx,cz]=clusters[i%clusters.length],spread=random()**2*3;
      rock.position.set(cx+spread*Math.cos(a),0,cz+spread*Math.sin(a));
    }
    const {x,z}=rock.position;
    const size=gallery?(.007+random()**10*(.04+land.blend(x,z)*(i%3 ? .25 : .11))):r;
    rock.position.y=terrain(x,z)-size*.12;
    rock.scale.set(size,.34*size,size*(1+random()));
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
  scene.add(new T.Points(new T.BufferGeometry().setFromPoints(stars),new T.PointsMaterial({size:1.35,sizeAttenuation:false,color:0xadbdd9,fog:!gallery})));
  return {scene,camera,controls,canvas,renderer,home,vec,sun};
}
