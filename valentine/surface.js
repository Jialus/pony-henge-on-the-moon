import * as T from 'three';
import {upholstery} from './textures.js';
import {textureJob} from '../src/texture-job.js';

const {pebble,print,cloth}=await textureJob('valentine',upholstery);
const resin=new T.MeshPhysicalMaterial({
  name:'Amber resin', color:0xffeb57, transmission:.85, thickness:.021,
  ior:1.49, attenuationColor:0xffce12, attenuationDistance:.041,
  roughness:.095, clearcoat:.55, clearcoatRoughness:.115, envMapIntensity:2.4,
});
export function finish(m,part){
  if(m.name==='Hand painted enamel'){
    // Keep the broad studio reflection off the red fill while retaining
    // the grazing highlights on the raised edges of the brushwork.
    m.envMapIntensity=.46;
    m.map.anisotropy=m.normalMap.anisotropy=8;
    return;
  }
  if(m.name==='Honey reflector'){
    // Recessed backing catches light through the rounded amber lens.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 disk;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\ndisk=position;');
      shader.fragmentShader='varying vec3 disk;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        vec2 r=normalize(disk.xz+vec2(.00001));
        float focus=pow(max(dot(r,vec2(.68,.733)),0.),10.);
        diffuseColor.rgb*=.26+.35*r.y+.09+2.6*focus;`);
    };
  }
  if(m.name==='Amber resin'){
    part.material=resin;
    part.castShadow=false;
    return;
  }
  if(m.name==='Bottle green leather'||m.name==='Raw underside'){
    m.normalMap=m.name==='Raw underside' ? null : pebble;
    if(m.name==='Raw underside') m.map=cloth;
    m.normalScale.setScalar(.69);
    m.color.setHex(m.name==='Raw underside' ? 0xbbb9ac : 0x14332e);
  }
  if(m.name==='Silver yarn'){
    m.envMapIntensity=1.55;
    if(m.normalMap) m.normalMap.anisotropy=8;
    return;
  }
  if(m.name==='Seafoam canvas'){
    m.map=m.bumpMap=cloth;
    m.bumpScale=.001;
    m.roughness=.92;
    m.color.setHex(0x5e817d);
  }
  if(part.name.startsWith('Upholstered')){
    m.map=print;
    m.bumpMap=cloth;
    m.bumpScale=.0017;
    m.color.set(0xffffff);
  }
  if(!['Mint dowels','Butter enamel','Clover','Vermilion','Cherry lacquer','Bottle green leather'].includes(m.name))return;
  const mint=m.name==='Mint dowels';
  if(mint){
    const basis=new T.Matrix3().getNormalMatrix(part.matrixWorld);
    const axis=part.geometry.attributes.normal.clone().applyNormalMatrix(basis);
    part.geometry.setAttribute('restAxis',axis);
  }
  const paint=['Clover','Vermilion'].includes(m.name);
  const leather=m.name==='Bottle green leather';
  m.customProgramCacheKey=()=>m.name;
  m.onBeforeCompile=shader=>{
    shader.vertexShader=(mint?'attribute vec3 restAxis;':'')+'varying vec3 restNormal; varying vec3 board;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nboard=position;restNormal='+(mint?'restAxis;':'normal;'));
    shader.fragmentShader=`varying vec3 restNormal; varying vec3 board;
      float rand2(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float textureNoise(vec2 p){
        vec2 a=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(rand2(a),rand2(a+vec2(1,0)),f.x),
          mix(rand2(a+vec2(0,1)),rand2(a+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uvBoard=board.xy+vec2(.38,.72)*board.z;
      float grain=textureNoise(uvBoard*355.);
      float age=.52*textureNoise(uvBoard*39.)+.48*grain;
      float fibers=textureNoise(uvBoard*vec2(37.,273.));
      diffuseColor.rgb*=.93+.09*age+.05*grain;
      ${paint?'diffuseColor.rgb*=.71+.44*fibers+.14*age;':''}
      ${leather?'diffuseColor.rgb*=.6+.76*grain;':''}
      ${m.name==='Butter enamel' ? `
      // Patchy, exposed glue follows the former path of the cheek band.
      float t=clamp((board.x+1.471)/.245,0.,1.);
      float edge=abs(board.y-(2.333-.151*t+.012*sin(t*6.)));
      float glue=(1.-smoothstep(.016,.042,edge+.024*(grain-.5)))*
        smoothstep(-1.462,-1.382,board.x)*(1.-smoothstep(-1.282,-1.206,board.x))*
        smoothstep(.36,.73,age*.68+.32*textureNoise(uvBoard*419.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.126,.042),.72*glue);` : ''}
      float scuff=length(vec2(board.x+2.366,board.y-1.013));
      float chips=smoothstep(.81,.95,age+.32*(1.-smoothstep(.045,.093,scuff)));
      ${mint ? `
      // Convex edges lose enamel first. Fine dust settles on the upward faces.
      vec3 worldN=normalize(restNormal);
      float dust=max(0.,worldN.y)*smoothstep(.32,.86,age);
      float edgeWear=smoothstep(.065,.24,length(fwidth(worldN))/max(.25,150.*length(fwidth(board))));
      float marks=textureNoise(uvBoard*vec2(124.,570.));
      chips=smoothstep(.785,.91,.6*age+.4*marks+.115*edgeWear);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.46,.296),dust*.26);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.705,.58,.344),chips*.89);
      ` : ''}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.219,.152,.095),chips*${mint ? '0.' : '.79'});
      ${mint ? 'age+=dust*.76;' : ''}
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.22*(age-.5)+.26*chips,.2,.93);`);
  };
}
