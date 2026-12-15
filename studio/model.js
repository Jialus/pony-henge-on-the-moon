import {skin,detail} from '../src/detail.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';


export async function Bluebell(scene,base='./',preview){
  const vec=(...args)=>new T.Vector3(...args);
  const body=new T.Group(), frame=new T.Group(), pivot=new T.Group();
  pivot.position.y=1.5;
  body.position.y=-1.5;
  pivot.add(body);
  scene.add(pivot,frame);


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
  const original=()=>loader.loadAsync(`${base}studio/bluebell.glb?v=${__BLUEBELL_VERSION__}`);
  const [model,physics]=await Promise.all([
    preview??original(),
    fetch(base+'blue-pony/pony.wasm').then(r=>r.arrayBuffer()).then(bytes=>
      WebAssembly.instantiate(bytes,{env:{oval(){},sweep(){},suspension(){},sinf:Math.sin,cosf:Math.cos}}))
  ]);
  const wasm=physics.instance.exports;
  function split(asset,full){
    const moving=new T.Group(),fixed=new T.Group();
    asset.scene.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      if(full)surface(o.material);
    });
    for(const component of [...asset.scene.children]){
      (component.name==='Stand'?fixed:moving).add(component);
    }
    return {moving,fixed};
  }
  const low=split(model,!preview);
  const changeBody=skin(body,low.moving),changeFrame=skin(frame,low.fixed);
  const upgrade=detail(async()=>{
    const high=split(await original(),true);
    return active=>{
      const parts=active?high:low;
      changeBody(parts.moving);
      changeFrame(parts.fixed);
    };
  });
  for(const x of [-1,1])for(const s of [-1,1])mount(x,s);
  const axis=vec(1,0,0),delta=vec();
  function pose(lift=0,pitch=0){
    pivot.position.y=1.5+wasm.height()+lift;
    pivot.rotation.z=wasm.angle()+pitch;
    pivot.updateMatrix();
    for(const {start,end,mesh} of springs){
      delta.copy(end);
      delta.y-=1.5;
      delta.applyMatrix4(pivot.matrix).sub(start);
      mesh.position.copy(start);
      mesh.scale.x=delta.length();
      mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
    }
  }
  pose();
  return {upgrade,body,wasm,pose,module:physics.module};
}
