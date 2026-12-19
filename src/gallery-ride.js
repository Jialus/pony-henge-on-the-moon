import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Bluebell} from '../studio/model.js';
import {Pearl} from '../jade/model.js';
import {initial,step,push} from '../jade/suspension.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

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

export async function mount(item,camera,base="./",earth=null){
  const {root,name}=item;
  // The gallery keeps its lunar solvers. The meadow supplies its own state
  // and drives the very same pivots, hooks, textiles and groom.
  function grounded(pivot,pose,secondary,tail=0){
    let remaining=0;
    return {pivot,pose,kick:earth.kick,pull:earth.pull,release:earth.release,
      get active(){return earth.active||remaining>0},
      tick(dt){
        if(earth.active)remaining=tail;
        earth.tick(dt);
        secondary?.(dt);
        remaining=Math.max(0,remaining-dt);
      }
    };
  }
  if(name==='Confetti'){
    const {makeConfetti}=await import('../confetti/model.js');
    const pivot=new T.Group(),ride=earth?.state??initial();
    const {cloth}=await makeConfetti(root,pivot,ride);
    root.add(pivot);
    if(earth)return grounded(pivot,()=>{
      pivot.position.set(ride.x,ride.y,0);
      pivot.rotation.z=ride.a;
      cloth.draw();
    },dt=>cloth.step(dt),2.4);
    let moving=true;
    return {pivot,kick(x,power){push(ride,x,power);moving=true},
      tick(dt){if(moving){step(ride,dt);cloth.step(dt)}},
      pose(){
        if(!moving)return;
        pivot.position.set(ride.x,ride.y,0);
        pivot.rotation.z=ride.a;
        cloth.draw();
        moving=cloth.active()||Math.abs(ride.vy)+Math.abs(ride.w)+Math.abs(ride.vx)>1e-6;
      }};
  }
  if(name==='Button'){
    const {makeButton}=await import('../button/model.js');
    const pivot=new T.Group(),ride=createRideState('rocker');
    const {lag,pile}=await makeButton(pivot);
    root.scale.setScalar(.78);
    root.add(pivot);
    function pose(){
        const a=earth?earth.state.a:ride.tilt;
        pivot.rotation.z=a;
        pivot.position.set(6*(Math.sin(a)-a),6*(1-Math.cos(a)),0);
        const near=1-T.MathUtils.smoothstep(camera.position.distanceTo(root.position),7,16);
        pile.geometry.setDrawRange(0,3*Math.floor((.08+.92*near)*pile.geometry.attributes.position.count/3));
    }
    if(earth)return grounded(pivot,pose,dt=>{
      lag.value+=(-earth.state.w*.12-lag.value)*dt*11;
    },.55);
    return {pivot,pose,kick:(x,power)=>kickRide(ride,(x<0?1:-1)*power),
      tick(dt){stepRide(ride,dt);lag.value+=(-ride.angularVelocity*.21-lag.value)*dt*7}};
  }
  const proxy=await preview(name);
  if(name==='Bluebell'){
    // The compiled push has fixed force. Superpose a quiet suspension
    // response without scaling or resetting the visitor's existing motion.
    const {wasm,pose,module,body}=await Bluebell(root,base,proxy);
    if(earth)return grounded(body.parent,()=>pose(earth.state.y-1.5,earth.state.a));
    const drift=new WebAssembly.Instance(module,{env:{
      oval(){},sweep(){},suspension(){},sinf:Math.sin,cosf:Math.cos
    }}).exports;
    return {pivot:body.parent,
      kick(x,power){(power<.5?drift:wasm).push(x)},
      tick(dt){wasm.step(dt);drift.step(dt)},
      pose(){pose(.16*drift.height(),.24*drift.angle())}
    };
  }
  if(name==='Pearl'){
    const {ride,pose,cloth,body}=await Pearl(root,proxy,undefined,earth?.state);
    if(earth)return grounded(body.parent,pose,dt=>{
      for(const b of cloth)b.step(ride,dt);
    },1.2);
    return {pivot:body.parent,kick:(x,power)=>push(ride,x,Math.min(power,1)),tick(dt){
      step(ride,dt);
      cloth.forEach(b=>b.step(ride,dt));
    },pose};
  }
  const heart=name==='Valentine';
  async function asset(source){
    const {scene:model}=await (source??loader.loadAsync(heart?valentine:chestnut));
    const finish=heart?(await import('../valentine/surface.js')).finish:null;
    let lens;
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      const m=o.material;
      if(heart){
        finish(m,o);
        // Preserve the modeled backing without refracting the entire basin.
        if(o.material.name==='Amber resin'){
          lens??=Object.assign(o.material.clone(),{transmission:0,transparent:true,opacity:.4,depthWrite:false});
          o.material=lens;
        }
      }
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
  const model=await asset(proxy);
  root.add(model);
  if(earth)return grounded(model,()=>{
    model.rotation.z=earth.state.a;
    model.position.set(earth.state.x,earth.state.y,0);
  });
  const ride=createRideState('rocker'),radius=heart?3.83:6;
  return {pivot:model,kick:(x,power)=>kickRide(ride,(x<0?1:-1)*power),
    tick:dt=>stepRide(ride,dt),pose(){
      const a=ride.tilt;
      model.rotation.z=a;
      model.position.set(radius*(Math.sin(a)-a),radius*(1-Math.cos(a)),0);
    }};
}
