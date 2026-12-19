import {grab} from './grab.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {earthRide} from '../src/earth-ride.js';
import {sampleLight} from './firelight.js';

const assets=import.meta.glob('./rides/*.glb',{query:'?url',import:'default',eager:true});
// Name, lateral position, depth, heading, scale, axle height (zero for runners).
export const sites=[
  ['Chestnut',-4.12,7.35,-.67,.56,0],
  ['Bluebell',-4.01,14.7,-.34,.58,1.5],
  ['Button',-.98,5.75,-.54,.46,0],
  ['Pearl',.55,12.35,3.53,.61,1.43],
  ['Valentine',2.57,8.45,.57,.57,0],
  ['Confetti',7.58,13.2,3.81,.56,1.43]
];
const vertexShader=`
  ${sampleLight}
  attribute vec4 color;
  uniform vec4 motion;
  varying vec3 shade;
  void main(){
    // Alpha stores suspension influence from the stationary posts to the body.
    float a=motion.x*color.a;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec3 p=position;
    p.y-=motion.z;
    p.xy=rot*p.xy;
    p.x+=motion.w;
    p.y+=motion.z+motion.y*color.a;
    vec3 n=normal;
    n.xy=rot*n.xy;
    n=normalize(mat3(modelMatrix)*n);
    vec3 world=(modelMatrix*vec4(p,1.)).xyz;
    vec3 eye=normalize(cameraPosition-world);
    vec3 moon=normalize(vec3(.18,.37,-1.));
    float edge=pow(1.-abs(clamp(dot(n,eye),-1.,1.)),3.);
    float key=max(0.,dot(n,moon));
    vec3 pigment=sqrt(max(color.rgb,vec3(0.)));
    // Broad light from the open sky, with a low warm return from the field.
    float fill=max(0.,dot(n,normalize(vec3(-.58,.65,.74))));
    vec3 sky=vec3(.228,.252,.276)*(.86+.38*n.y)+vec3(.32,.303,.26)*fill;
    vec3 bounce=vec3(.074,.067,.038)*max(0.,-n.y);
    shade=pigment*(sky+bounce+vec3(.46,.51,.53)*moonPower*moonTint*key);
    shade+=vec3(.043,.051,.05)*(.9+n.y*.55);
    shade+=vec3(.41,.45,.46)*moonPower*moonTint*(.16+.84*key)*edge;
    shade*=ambient;
    shade+=vec3(.94,.765,.398)*flyTint*radiance*(.28+.72*pigment)*firelight(world);
    shade*=(.45+.55*smoothstep(-.12,.53,world.y));
    shade=mix(shade,vec3(.18,.217,.207)*ambient*fogTint,min(1.,.42*fogDensity*smoothstep(4.,16.,-world.z)));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const fragmentShader='varying vec3 shade; void main(){gl_FragColor=vec4(shade,1.);}';

export async function createHerd(scene,land,light){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const rides=await Promise.all(sites.map(async ([name,x,d,yaw,size,axle])=>{
    const {scene:model}=await loader.loadAsync(assets['./rides/'+name+'.glb']);
    const mesh=model.getObjectByName(name);
    const ride=earthRide(name);
    const motion=new T.Vector4(0,ride.state.y-axle,axle,0);
    mesh.material.dispose();
    mesh.material=new T.ShaderMaterial({
      uniforms:{...light,motion:{value:motion}},vertexShader,fragmentShader,side:T.DoubleSide
    });
    mesh.position.set(x,land(x,d),-d);
    mesh.rotation.y=yaw;
    mesh.scale.setScalar(size);
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius+=.6;
    return {mesh,motion,ride,last:-10};
  }));
  const meshes=rides.map(r=>r.mesh);
  scene.add(...meshes);
  const ray=new T.Raycaster();
  let clock=0,next=7,elapsed=0;
  function push(r,power,x=.35){
    r.ride.kick(x,power);
    r.last=clock;
  }
  return {
    meshes,
    stir(mesh){push(rides.find(r=>r.mesh===mesh),.54)},
    grab(camera,ndc){
      ray.setFromCamera(ndc,camera);
      const hit=ray.intersectObjects(meshes,false)[0];
      if(!hit)return;
      const r=rides.find(item=>item.mesh===hit.object);
      r.last=clock;
      return grab(r.ride,r.mesh,hit.point,camera,hit.distance);
    },
    step(dt,ambient){
      clock+=dt;
      if(ambient&&clock>=next){
        const idle=rides.filter(r=>!r.ride.active&&clock-r.last>7);
        if(idle.length)push(idle[Math.floor(Math.random()*idle.length)],.21);
        next=clock+8+12*Math.random();
      }
      elapsed+=dt;
      while(elapsed>=1/120){
        for(const r of rides)r.ride.tick(1/120);
        elapsed-=1/120;
      }
      let active=false;
      for(const {ride,motion} of rides){
        motion.x=ride.state.a;
        motion.y=ride.state.y-motion.z;
        motion.w=ride.state.x;
        active||=ride.active;
      }
      return active;
    }
  };
}
