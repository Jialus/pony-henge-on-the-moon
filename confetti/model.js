import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {height} from '../jade/suspension.js';
import {emboss,reliefMap} from './relief.js';
import {frame,jewelry,batch} from './details.js';
import {textiles} from './textiles.js';
import url from './pony.glb?url';

export async function makeConfetti(root,pivot,ride){
  const {scene:body}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  body.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=true;
    if(o.name==='Embossed_skirts'){
      emboss(o,reliefMap());
      o.material.normalScale.setScalar(1.86);
    }
    if(o.material.name!=='Rose shell')return;
    o.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 castPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastPoint=position;');
      shader.fragmentShader=`varying vec3 castPoint;
        float speck(vec3 p){
          p=fract(p*.1031);p+=dot(p,p.yzx+33.3);
          return fract((p.x+p.y)*p.z);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=castPoint;
        float grain=speck(floor(p*287.));
        float chip=length((p.xy-vec2(1.037,2.857))*vec2(1.,1.2));
        float flake=sin(p.x*35.)*.24+sin(p.z*38.+sin(51.*p.x))*.22+grain*.21;

        vec2 seat=p.xz+vec2(.022*flake,.013*flake);
        float wearDistance=min(length((seat-vec2(-.51,.03))*vec2(1.42,1.)),length((seat-vec2(.072,-.06))*vec2(1.16,1.)));
        float wearMask=step(wearDistance,.102+.026*flake)*smoothstep(1.97,2.02,p.y)*step(p.y,2.18);
        float handle=step(.379,abs(p.z))*step(chip,.042+.036*flake)*smoothstep(.18,.36,grain+flake);
        diffuseColor.rgb*=.94+.09*grain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.425,.351),wearMask*.69);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.189,.15),handle);
      `);
    };
  });
  jewelry(body);
  pivot.add(body);
  body.position.y=-height;
  frame(root,body);
  batch(root);batch(body);
  const cloth=textiles(root,body,ride);
  return {body,cloth};
}
