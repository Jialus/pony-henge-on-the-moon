import * as T from 'three';
import {Pearl} from '../jade/model.js';
import url from '../src/previews/pearl.glb?url';
import {cone} from './beam.js';

// Preserve the gallery's weathering, material maps and frayed lining shaders.
// Clip the entire assembly (including the loose threads) to the torch cone.
function illuminate(material,uniforms){
  const original=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-torch-jade';
  material.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 torchPoint;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      torchPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=cone+'varying vec3 torchPoint; uniform float coverage;\n'+shader.fragmentShader.replace(
      '#include <colorspace_fragment>',`#include <colorspace_fragment>
      if(coverage<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>=coverage)discard;
      gl_FragColor.rgb*=beam(torchPoint);`);
  };
}

export async function jadeClose(low,loader,renderer,camera,scene){
  const group=new T.Group();
  group.name='Jade • gallery';
  const yieldFrame=()=>new Promise(requestAnimationFrame);
  const assembly=await Pearl(group,loader.loadAsync(url),yieldFrame);
  const {aim,width,coverage}=low.material.uniforms;
  const materials=new Set(),maps=new Set();
  group.traverse(o=>{
    if(!o.material||materials.has(o.material))return;
    materials.add(o.material);
    illuminate(o.material,{aim,width,coverage});
    for(const t of Object.values(o.material))if(t?.isTexture)maps.add(t);
  });
  for(const texture of maps){
    await yieldFrame();
    renderer.initTexture(texture);
  }
  await renderer.compileAsync(group,camera,scene);
  group.visible=false;
  low.add(group);
  Object.assign(assembly.ride,low.userData.suspension);
  low.userData.suspension=assembly.ride;
  low.userData.assembly={...assembly,root:group};
  low.userData.poseDirty=true;
  return group;
}
