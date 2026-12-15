import * as T from 'three';

// Project silhouettes directly onto the dust. There is no depth comparison,
// and neither the light camera nor the filter follows the viewer.
export function projectShadows(renderer,scene,sun,rides,floor,stones){
  const light=new T.OrthographicCamera(-16,16,10,-10,.1,64);
  light.position.copy(sun.position);
  light.lookAt(0,0,0);
  light.updateMatrixWorld();
  light.layers.set(1);
  const projection=new T.Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  const mask=new T.WebGLRenderTarget(1536,960,{
    depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  });
  const ink=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,
    depthTest:false,depthWrite:false,fog:false,toneMapped:false});
  for(const {root} of rides)root.traverse(o=>{
    if(o.isMesh&&o.castShadow)o.layers.enable(1);
  });
  const receive=shader=>{
    shader.uniforms.lightProjection={value:projection};
    shader.uniforms.silhouette={value:mask.texture};
    shader.vertexShader='uniform mat4 lightProjection; varying vec2 shadowUV;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 local=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        shadowUV=(lightProjection*modelMatrix*local).xy*.5+.5;
      `);
    shader.fragmentShader='uniform sampler2D silhouette; varying vec2 shadowUV;\n'+
      shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float coverage=textureLod(silhouette,shadowUV,1.25).r;
        reflectedLight.directDiffuse*=1.-.94*coverage;
        reflectedLight.directSpecular*=1.-.94*coverage;
      `);
  };
  floor.material.onBeforeCompile=stones.material.onBeforeCompile=receive;
  floor.material.needsUpdate=stones.material.needsUpdate=true;
  // A camera move alone never invalidates a shadow. Ignore residual motion
  // smaller than a fraction of a texel as the damped rides settle.
  const poses=rides.map(({pivot})=>({pivot,x:Infinity,y:Infinity,a:Infinity}));
  const black=new T.Color(0);
  return ()=>{
    if(!poses.some(({pivot,x,y,a})=>Math.abs(x-pivot.position.x)+
        Math.abs(y-pivot.position.y)+2*Math.abs(a-pivot.rotation.z)>.002))return;
    for(const pose of poses){
      pose.x=pose.pivot.position.x;
      pose.y=pose.pivot.position.y;
      pose.a=pose.pivot.rotation.z;
    }
    const background=scene.background,override=scene.overrideMaterial;
    scene.background=black;
    scene.overrideMaterial=ink;
    renderer.setRenderTarget(mask);
    renderer.render(scene,light);
    renderer.setRenderTarget(null);
    scene.overrideMaterial=override;
    scene.background=background;
  };
}
