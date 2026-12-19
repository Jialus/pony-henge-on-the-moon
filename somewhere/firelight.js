import * as T from 'three';

// Compile the same function in both passes so even a hidden flash stays in sync.
export const flight = `
  vec4 firefly(vec3 origin,float seconds){
    float s=origin.x*17.+origin.z*31.;
    float u=seconds*(.28+.08*sin(s))+s;
    vec3 p=origin+.29*vec3(sin(u)+.35*sin(2.3*u),.74*cos(u*1.37),cos(u*.68));
    float pulse=pow(.5+.5*sin(u*2.3+.67*cos(seconds*.8+s)),3.)*(.7+.3*sin(s));
    return vec4(p,pulse);
  }`;

// One RGBA texel holds irradiance at four elevations above the meadow datum.
// The map covers all possible flight paths, including a margin for falloff.
const bounds = new T.Vector4(-24,-24,48,26);
const heights = new T.Vector4(0,.55,1.1,1.65);

export const sampleLight = `
  uniform float ambient,radiance,moonPower,fogDensity,wind,grassPower;
  uniform vec3 moonTint,flyTint,fogTint,grassTint;
  uniform sampler2D fireMap;
  uniform vec4 bounds,heights;
  float firelight(vec3 p){
    vec4 bands=texture2D(fireMap,(p.xz-bounds.xy)/bounds.zw);
    vec4 blend=max(1.-abs(heights-p.y)/.55,0.);
    return dot(bands,blend);
  }`;

export function createFirelight(flies,time,compact){
  const width=compact?384:576;
  const target=new T.WebGLRenderTarget(width,width*13/24,{
    depthBuffer:false,stencilBuffer:false,generateMipmaps:false
  });
  const uniforms={bounds:{value:bounds},heights:{value:heights}};
  // Explicit ONE + ONE keeps alpha available as the fourth height channel.
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,time,resolution:{value:width}},
    transparent:true,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`
      uniform float time,resolution;
      uniform vec4 bounds,heights;
      varying vec4 vertical;
      ${flight}
      void main(){
        vec4 f=firefly(position,time);
        vec4 dy=heights-f.y;
        vertical=f.w*exp2(-6.*dy*dy);
        gl_Position=vec4(2.*(f.xz-bounds.xy)/bounds.zw-1.,0.,1.);
        gl_PointSize=2.5*resolution/bounds.z;
      }`,
    fragmentShader:`
      varying vec4 vertical;
      void main(){
        vec2 offset=(gl_PointCoord-.5)*2.5;
        gl_FragColor=vertical*exp2(-8.5*dot(offset,offset));
      }`
  });
  const emitters=new T.Points(flies,material);
  emitters.frustumCulled=false;
  const pass=new T.Scene(),camera=new T.Camera();
  pass.add(emitters);
  const clear=new T.Color();
  return {
    uniforms:{...uniforms,fireMap:{value:target.texture}},
    draw(renderer){
      const previous=renderer.getRenderTarget();
      const alpha=renderer.getClearAlpha();
      renderer.getClearColor(clear);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0,0);
      try{
        if(!renderer.autoClear||!renderer.autoClearColor)renderer.clear(true,false,false);
        renderer.render(pass,camera);
      }finally{
        renderer.setRenderTarget(previous);
        renderer.setClearColor(clear,alpha);
      }
    },
    dispose(){target.dispose();material.dispose()}
  };
}
