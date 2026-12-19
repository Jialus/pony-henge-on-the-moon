import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const urls=import.meta.glob('./detail/*.glb',{query:'?url',import:'default',eager:true});

// Only the torch scene loads these. Keep the six compressed downloads bounded,
// and let the renderer upload each mesh on its first approach.
export function streamDetails(meshes,compact,renderer,scene){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  try{MeshoptDecoder.useWorkers(1)}catch{ /* Synchronous decoder on restricted browsers. */ }
  const entries=meshes.map(low=>({low,high:null,fade:0,requested:false,offset:new T.Vector3()}));
  let busy=false;
  async function load(e,camera){
    busy=e.requested=true;
    try{
      if(e.low.name==='Pearl'){
        const {jadeClose}=await import('./jade-close.js');
        e.high=await jadeClose(e.low,loader,renderer,camera,scene);
        return;
      }
    }catch(error){console.warn('Jade gallery unavailable, using detail mesh',error)}
    finally{if(e.high)busy=false}
    try{
      const {scene}=await loader.loadAsync(urls['./detail/'+e.low.name+'.glb']);
      const high=scene.getObjectByName(e.low.name);
      high.material.dispose();
      const material=e.low.material;
      high.material=new T.ShaderMaterial({
        uniforms:{...material.uniforms,coverage:{value:0},fine:{value:true}},
        vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,side:T.DoubleSide
      });
      high.position.setScalar(0);high.rotation.set(0,0,0);high.scale.setScalar(1);
      high.geometry.boundingSphere=e.low.geometry.boundingSphere.clone();
      high.visible=false;
      e.low.add(high);
      e.high=high;
    }catch(error){console.warn('Keeping meadow mesh',e.low.name,error)}
    finally{busy=false}
  }
  const threshold=compact?3.8:4.8;
  return (camera,aim,dt)=>{
    let best=null,priority=Infinity;
    for(const e of entries){
      const v=e.offset.copy(e.low.position).sub(camera.position);
      v.y+=.95;
      const distance=v.length(),facing=v.normalize().dot(aim);
      e.score=distance+1.6*(1-facing)-(e.active?.65:0);
      if(!busy&&!e.requested&&distance<(e.low.name==='Pearl'?11:8)&&e.score<priority){
        best=e;priority=e.score;
      }
      e.near=distance<threshold+(e.active?.7:0)&&facing>.25;
    }
    if(best)load(best,camera);
    let nearest=null;
    for(const e of entries)if(e.high&&e.near&&(!nearest||e.score<nearest.score))nearest=e;
    for(const e of entries){
      if(!e.high)continue;
      e.active=e===nearest;
      e.fade=T.MathUtils.clamp(e.fade+(e.active?1:-1)*dt*4,0,1);
      e.low.material.visible=e.fade<1;
      e.high.visible=e.fade>0;
      e.low.material.uniforms.coverage.value=e.fade;
      if(e.high.isMesh)e.high.material.uniforms.coverage.value=e.fade;
    }
  };
}
