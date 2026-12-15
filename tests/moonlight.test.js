import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactShade,stableGround} from '../studio/moonlight.js';

test('ground filter uses a stable disk during camera movement',()=>{
  const shader={fragmentShader:'#include <shadowmap_pars_fragment>'};
  stableGround(shader);
  assert.match(shader.fragmentShader,/float phi = 0\.63;/);
});

test('contact darkening follows rotated rails and falls off beyond the stand',()=>{
  const sites=[['Bluebell',3,4,Math.PI/2]];
  assert.ok(contactShade(sites,3.92,5.5)<contactShade(sites,3,5.5));
  assert.equal(contactShade(sites,0,0),1);
});

import * as T from 'three';
import {projectShadows} from '../src/project-shadows.js';

test('camera-only changes reuse the mask, while a moving ride updates it',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight(),viewer=new T.PerspectiveCamera();
  sun.position.set(-27,12,7);
  const pivot=new T.Group(),floor=new T.Mesh(),stones=new T.Mesh();
  scene.add(pivot,viewer,floor,stones);
  let passes=0;
  const renderer={setRenderTarget(){},render(){passes++}};
  const draw=projectShadows(renderer,scene,sun,[{root:pivot,pivot}],floor,stones);
  draw();
  for(let i=0;i<60;i++){
    viewer.position.set(i*.1,3,4);
    viewer.lookAt(0,1,0);
    draw();
  }
  assert.equal(passes,1);
  pivot.rotation.z=.04;
  draw();
  assert.equal(passes,2);
  assert.equal(scene.overrideMaterial,null);
});
