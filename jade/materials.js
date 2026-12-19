import * as T from 'three';
import {maps} from './textures.js';
import {reliefMap} from './relief.js';
import {textureJob} from '../src/texture-job.js';

export const weave=new T.MeshPhysicalMaterial({roughness:.91,
  sheen:.6,sheenColor:0xb79982,side:T.DoubleSide});
export const lumber=new T.MeshStandardMaterial({color:0x835d51,roughness:.414});

export function weather(m){
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 p;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\np=position;');
    shader.fragmentShader=`varying vec3 p;
      float hash(vec3 v){v=fract(v*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      float noise3(vec3 v){
        vec3 q=floor(v),w=fract(v);w=w*w*(3.-2.*w);
        vec3 e=vec3(1.,0.,0.);
        return mix(mix(mix(hash(q),hash(q+e),w.x),mix(hash(q+e.yxy),hash(q+e+e.yxy),w.x),w.y),
          mix(mix(hash(q+e.zyx),hash(q+e+e.zyx),w.x),mix(hash(q+e.yxy+e.zyx),hash(q+1.),w.x),w.y),w.z);
      }
      float stain(vec2 v,vec2 r){return exp(-dot(v/r,v/r));}
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fine=noise3(p*230.);
      float dust=.33*noise3(p*32.)+.38*noise3(p*92.)+.29*fine;
      float cheek=stain(p.xy-vec2(1.143,2.56),vec2(.095,.052));
      float cracks=cheek
        +.55*stain(p.xy-vec2(-1.55,1.95),vec2(.21,.083))
        +.7*stain(p.xy-vec2(.45,2.7),vec2(.13,.28))
        +.65*stain(p.xy-vec2(.89,1.54),vec2(.124,.09));
      float feet=stain(p.xy-vec2(.843,.475),vec2(.14,.071))
        +stain(p.xy-vec2(-1.253,.469),vec2(.115,.096));
      // Rust is concentrated along the overlap of the lips. Break the
      // outline into worn islands, leaving most of the white chin intact.
      float x=p.x,y=p.y;
      float crease=y-1.949-2.62*(x-1.665)*(x-1.665);
      float rolled=y-1.995-1.57*(x-1.748)*(x-1.748);
      float chip=.51*noise3(p*64.)+.31*fine+.18*noise3(p*525.)-.5;
      float band=stain(vec2(x-1.596,rolled+.011),vec2(.077,.019));
      float corner=stain(vec2(x-1.505,rolled+.009),vec2(.047,.012));
      float seam=stain(vec2(x-1.61,crease+.002),vec2(.108,.0032));
      float lower=stain(vec2(x-1.551,crease+.032),vec2(.075,.013));
      float cutback=stain(vec2(x-1.383,y-2.088+.414*(x-1.383)),vec2(.19,.012));
      vec2 nose=p.xy-vec2(1.686,2.134);
      float rim=length(vec2(nose.x-.21*nose.y,nose.y)/vec2(.048,.056));
      float edge=exp(-pow(abs(rim-1.02)/.109,2.))*(1.-smoothstep(-.032,.033,nose.x-.4*nose.y));
      float damage=1.36*band+.62*corner+.68*seam+.42*lower+.58*cutback+.54*edge;
      float rust=smoothstep(.28,.52,damage+chip*1.43)*smoothstep(.02,.15,damage);
      float lips=clamp(.52*seam+.47*band+.13*edge+.32*cutback,0.,1.);
      float chin=stain(vec2(x-1.589,y-1.939+(.51*(x-1.589))),vec2(.102,.059));
      diffuseColor.rgb*=1.-.36*chin;
      float wear=feet+.89*lips+stain(p.xy-vec2(.731,2.672),vec2(.086,.086))*smoothstep(.38,.61,abs(p.z));
      float dirt=smoothstep(.748,.883,dust+.31*cracks+.34*wear);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.128,.042),clamp(wear*(dust+.12),0.,.91));
      diffuseColor.rgb*=.92+.08*noise3(p*6.)+.043*(fine-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.081,.041,.021),min(.92,dirt+.31*cracks));
      vec3 oxide=mix(vec3(.048,.016,.006),vec3(.185,.056,.009),clamp(.84*band+.87*chip,0.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,oxide,rust*(.93-.22*edge));
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(.222+.135*(dust-.42)+dirt*.48+rust*.5,.19,.88);`);
  };
}

let textures;
export async function fullTextures(){
  textures??=Promise.all([
    textureJob('pearl',()=>({...maps(false),relief:reliefMap()})),
    textureJob('weave',()=>maps(true))
  ]);
  const [{map,normalMap,relief},fabric]=await textures;
  if(!lumber.map){
    Object.assign(weave,fabric);
    weave.needsUpdate=true;
    Object.assign(lumber,{map,normalMap});
    lumber.color.setHex(0xffffff);
    lumber.needsUpdate=true;
  }
  return relief;
}
