import * as T from 'three';

// Alternating over-under warp and weft, mipmapped for small screens.
function ticking(){
  const size=512, pixels=new Uint8Array(size*size*4);
  let seed=2116;
  for(let i=0;i<size*size;i++){
    const x=i%size, y=Math.floor(i/size);
    const a=Math.cos(x*Math.PI/8), b=Math.cos(y*Math.PI/8);
    seed=seed*16807%2147483647;
    const h=157+61*(a*b)+35*(a*a+b*b-1)+47*(seed/2147483647-.5);
    pixels.set([h,h,h,255],4*i);
  }
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(1.42,2.55);
  tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.anisotropy=8;
  tex.needsUpdate=true;
  return tex;
}
// Periodic, irregular pebble grain. Mipmaps soften the pores at riding distance.
function leatherGrain() {
  const size = 512, cells = 35, data = new Uint8Array(size*size*4);
  let seed = 2253;
  const random = () => (seed = seed*16807%2147483647)/2147483647;
  const offsets = Float32Array.from({length:cells*cells*2}, random);
  for (let i=0; i<size*size; i++) {
    const x=(i%size)*cells/size, y=Math.floor(i/size)*cells/size;
    const u=x+.28*Math.sin(y*1.26)+.08*Math.cos(x*3.59);
    const v=y+.19*Math.cos(x*1.8)+.05*Math.sin(y*4.67);
    let first=10, second=10;
    for(let a=Math.floor(u)-1;a<=Math.floor(u)+1;a++){
      for(let b=Math.floor(v)-1;b<=Math.floor(v)+1;b++){
        const k=2*((a+cells)%cells+cells*((b+cells)%cells));
        const d=(a+offsets[k]-u)**2+(b+offsets[k+1]-v)**2;
        if(d<first){ second=first; first=d; }
        else if(d<second)second=d;
      }
    }
    const h=135+60*Math.tanh((second-first)*6)-38*first+31*(random()-.5);
    data.set([h,h,h,255],4*i);
  }
  const normals=new Uint8Array(data.length);
  for(let i=0;i<size*size;i++){
    const x=i%size,y=Math.floor(i/size);
    const sample=(u,v)=>data[4*((u+size)%size+size*((v+size)%size))];
    const dx=(sample(x-1,y)-sample(x+1,y))*.007;
    const dy=(sample(x,y-1)-sample(x,y+1))*.007;
    const scale=127/Math.hypot(dx,dy,1);
    normals.set([128+dx*scale,128+dy*scale,128+scale,255],i*4);
  }
  const tex=new T.DataTexture(normals,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.anisotropy=8;
  tex.needsUpdate=true;
  return tex;
}
const pebble=leatherGrain();

// Repeat a small swatch across the entire cushion, including the drooping edge.
function calico() {
  const n=512, pixels=new Uint8Array(n*n*4);
  let seed=501;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const frac=x=>x-Math.floor(x);
  const blend=(a,b,t)=>a.map((c,i)=>c+(b[i]-c)*t);
  for(let i=0;i<n*n;i++){
    const x=(i%n)/n, y=Math.floor(i/n)/n;
    const u=x*10+.039*Math.sin(12.566*y)+.026*(random()-.5);
    const v=y*7+.028*Math.sin(18.85*x)+.035*(random()-.5);
    const a=frac(u), b=frac(v), stripe=Math.abs(b-.5);
    const across=(Math.floor(v)%2===0 ? a : 1-a);
    const ink=T.MathUtils.smoothstep(stripe,.244,.33);
    let rgb=blend([243,238,218],[119,177,161],ink);
    const gold=1-T.MathUtils.smoothstep(Math.abs(a-.055),.015,.084);
    rgb=blend(rgb,[232,201,112],gold*.23);
    const triangle=.056*(random()-.5)+Math.max(.29-across,across-.77,stripe-.36*(.8-across));
    rgb=blend(rgb,[175,73,77],.75*(1-T.MathUtils.smoothstep(triangle,-.055,.069)));
    const yarn=6*Math.sin(x*754)*Math.cos(y*754)+19*(random()-.5);
    pixels.set([...rgb.map(c=>Math.min(255,c+yarn)),255],4*i);
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(4.5,8);
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=8;
  tex.needsUpdate=true;
  return tex;
}
const print=calico();
const cloth=ticking();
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
