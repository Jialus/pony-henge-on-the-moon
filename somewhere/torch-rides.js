import {grab} from './grab.js';
import * as T from 'three';
import {mount} from '../src/gallery-ride.js';
import {earthRide} from '../src/earth-ride.js';
import {cone} from './beam.js';

// Stagger the distances and turn each face towards a different approach.
export const trail=[
  ['Bluebell',2.92,15.45,-.62],['Chestnut',-2.86,11.94,-.94],
  ['Button',-.94,5.34,-.47],['Valentine',5.88,4.76,.86],
  ['Pearl',8.45,12.65,3.87],['Confetti',-1.98,17.8,2.49]
];
function illuminate(material,uniforms){
  const original=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-torch';
  material.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 torchPoint;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      torchPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=cone+'varying vec3 torchPoint;\n'+shader.fragmentShader.replace(
      '#include <colorspace_fragment>',`#include <colorspace_fragment>
      gl_FragColor.rgb*=beam(torchPoint);`);
  };
}

export async function torchRides(scene,land,camera,torch,progress){
  const materials=new Set();
  let loaded=0,elapsed=0;
  const rides=await Promise.all(trail.map(async ([name,x,d,yaw])=>{
    const root=new T.Group();
    root.name=name;
    root.position.set(x,land(x,d),-d);
    root.rotation.y=yaw;
    const ride=await mount({name,root},camera,'../',earthRide(name));
    root.scale.multiplyScalar(.6);
    scene.add(root);
    ride.pose();
    root.traverse(o=>{
      if(!o.material||materials.has(o.material))return;
      materials.add(o.material);
      illuminate(o.material,torch.uniforms);
    });
    const bounds=new T.Box3().setFromObject(root);
    const sphere=bounds.getBoundingSphere(new T.Sphere());
    sphere.radius+=.28;
    progress(++loaded/trail.length);
    return Object.assign(ride,{root,sphere});
  }));
  const meshes=rides.map(r=>r.root);
  const delta=new T.Vector3(),ray=new T.Raycaster();
  function pick(ray,visibleOnly=true){
    let nearest;
    for(const r of rides){
      if((visibleOnly&&!r.root.visible)||!ray.ray.intersectsSphere(r.sphere))continue;
      const hit=ray.intersectObject(r.root,true)[0];
      if(hit&&(!nearest||hit.distance<nearest.distance))nearest={...hit,object:r.root,ride:r};
    }
    return nearest;
  }
  return {meshes,pick,

    grab(camera,ndc){
      ray.setFromCamera(ndc,camera);
      ray.far=6;
      const hit=pick(ray,false);
      if(hit)return grab(hit.ride,hit.object,hit.point,camera,hit.distance);
    },
    step(dt){
      elapsed+=dt;
      const steps=Math.floor(elapsed*120);
      elapsed-=steps/120;
      for(const r of rides){
        // Skip whole assemblies outside the beam, including its faint outer halo.
        delta.copy(r.sphere.center).sub(camera.position);
        const angle=2*Math.asin(.93*torch.width.value);
        const along=delta.dot(torch.aim);
        const reach=along*Math.tan(angle)+r.sphere.radius/Math.cos(angle);
        r.root.visible=along>=-r.sphere.radius&&delta.addScaledVector(torch.aim,-along).lengthSq()<=reach*reach;
        if(r.active){
          for(let i=0;i<steps;i++)r.tick(1/120);
          r.pose();
        }else if(r.root.name==='Button'&&r.root.visible)r.pose();
      }
    }
  };
}
