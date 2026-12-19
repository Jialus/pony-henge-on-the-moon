import * as T from 'three';

// Evaluate the cone in world space so the light rolls off with depth.
export const cone=`
  uniform float power; uniform vec3 aim;
  uniform float width;
  vec3 beam(vec3 world){
    vec3 v=world-cameraPosition;
    float d=max(.01,length(v));
    float r=length(v/d-aim)/width;
    float pool=1.-smoothstep(.36,1.12,r);
    float fringe=exp(-3.*abs(r-.84));
    float halo=1.-smoothstep(.3,1.86,r);
    return (vec3(1.,.88,.67)*(.72*pool+.17*fringe)+vec3(.23,.22,.18)*halo)
      *power*(1.36/(1.+.006*d*d));
  }`;
export function createBeam(trail){
  // Static occlusion under the feet and runners, evaluated once per grass root.
  const footprints=trail.map(([name,x,d,yaw])=>({
    x,d,c:Math.cos(yaw),s:Math.sin(yaw),scale:name==='Button'?.78:1
  }));
  function contact(x,z){
    let shade=1;
    for(const f of footprints){
      const dx=x-f.x,dz=z+f.d;
      if(dx*dx+dz*dz>4)continue;
      const u=(f.c*dx-f.s*dz)/(1.54*f.scale);
      const v=(f.s*dx+f.c*dz)/(1.06*f.scale);
      shade=Math.min(shade,.28+.72*T.MathUtils.smoothstep(u*u+v*v,.06,1.3));
    }
    return shade;
  }
  const aim=new T.Vector3(),width={value:.18};
  const power={value:0},uniforms={aim:{value:aim},width,power};
  function light(material,point,shade){
    Object.assign(material.uniforms,uniforms);
    material.vertexShader='varying vec3 spot;\n'+material.vertexShader.replace('gl_Position=',`spot=${point};gl_Position=`);
    material.fragmentShader=cone+`varying vec3 spot;varying vec3 ${shade};
      void main(){gl_FragColor=vec4(${shade}*beam(spot),1.);}`;
  }
  return {aim,width,power,uniforms,contact,
    grass(m){
      m.vertexShader=m.vertexShader.slice(0,m.vertexShader.indexOf('float silver='))+`
        hue=mix(vec3(.042,.058,.032),vec3(.29,.41,.17),t*(.35+.65*variation.y));
        hue+=.07*position.y+.26*position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`;
      // Face the blade width toward the viewer when walking across the field.
      m.vertexShader=m.vertexShader.replace('-.00096*p.z','+.00066*min(13.,distance(cameraPosition.xz,p.xz))');
      m.vertexShader=m.vertexShader.replace('p.x+=position.y*width+',`
        p.xz+=vec2(viewMatrix[0][0],viewMatrix[2][0])*position.y*width;
        p.x+=`);
      m.vertexShader='attribute float contact;\n'+m.vertexShader.replace('hue+=.07*','hue*=mix(contact,1.,t*.38);hue+=.07*');
      light(m,'p','hue');
    },
    surface(hex,ground=false){
      const m=new T.ShaderMaterial({uniforms:{base:{value:new T.Color(hex).convertLinearToSRGB()}},
        vertexShader:`uniform vec3 base; varying vec3 shade;
          void main(){
            shade=base*(.45+.55*max(0.,dot(normal,normalize(cameraPosition-position))));
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`});
      if(ground)m.vertexShader='attribute float contact;\n'+m.vertexShader.replace('shade=base','shade=contact*base');
      light(m,'position','shade');
      return m;
    }
  };
}
