import * as T from 'three';

// Tileable height fields retain thread relief at close range and filter at distance.
function maps(cloth) {
  const size=cloth?512:1024, count=size*size;
  const height=new Float32Array(count), color=new Uint8Array(count*4);
  const normal=new Uint8Array(count*4);
  const tau=Math.PI*2;
  const stripe=t=>Math.abs(t-Math.round(t));
  // Periodic value noise keeps dye blooms and grain continuous across seams.
  let seed=2763;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  function field(w,h){
    const data=Float32Array.from({length:w*h},()=>random()*2-1);
    return (u,v)=>{
      const x=u*w,y=v*h,i=Math.floor(x),j=Math.floor(y);
      const a=T.MathUtils.smoothstep(x-i,0,1),b=T.MathUtils.smoothstep(y-j,0,1);
      const left=(i+w)%w,right=(left+1)%w;
      const row=(j+h)%h*w,next=(row+w)%(w*h);
      return (1-b)*(data[row+left]*(1-a)+data[row+right]*a)
           + b*(data[next+left]*(1-a)+data[next+right]*a);
    };
  }
  const wash=field(3,4),cloud=field(10,9),fibre=field(41,283),pores=field(145,421);
  const rings=field(2,57),warp=field(7,12),drift=field(3,3);
  for(let i=0;i<count;i++){
    const u=i%size/size,v=Math.floor(i/size)/size;
    let rgb;
    if(cloth){
      const bleed=wash(u,v)*.48+cloud(u,v)*.17;
      const dye=.5+.5*Math.tanh(2.2*(bleed+.26*Math.sin(tau*(u+v)+.69*warp(u,v))
        -.19*Math.cos(tau*(u-v))+.08*fibre(u,v)));
      // Heathered umber, mauve and smoky violet beneath faded overprinted checks.
      const thread=Math.sin(85*tau*u)*Math.cos(85*tau*v);
      const nap=random()-.5;
      const shade=thread*23+nap*56+13*drift(u,v)+9*cloud(u,v);
      height[i]=thread*.21+nap*.17;
      const a=u+v+.006*warp(u,v),b=u-v+.004*cloud(u,v);
      const bar=(t,r)=>1-T.MathUtils.smoothstep(stripe(t),r*.55,r);
      const white=.27*(bar(a,.046)+bar(b,.041))+.21*(bar(a-.092,.012)+bar(b+.086,.014))
        +.12*(bar(a-.5,.017)+bar(b-.5,.014));
      rgb=[163,124,101].map((c,j)=>{
        const base=c+([100,93,104][j]-c)*dye;
        return base+(232-j*9-base)*white*(.92+.2*nap)+shade;
      });
    }else{
      const delta=v-.012*drift(u,v)-.004*warp(u,v);
      const dist=Math.hypot((u-.41)*.55,delta-.48);
      const bend=.91*(delta-.48)*Math.exp(-dist*dist*172);
      const y=delta-bend+.0013*fibre(u,v);
      const phase=78*y+1.17*rings(u,y)+.21*cloud(u,v)+.072*pores(u,v);
      const furrow=Math.pow(.5+.5*Math.cos(tau*phase),5);
      const knot=Math.exp(-dist*dist*1780)*(.65+.35*Math.cos(620*dist));
      const fleck=pores(u,y),pore=fibre(u,y);
      const ridge=furrow*(.64+.29*pore+.22*warp(u,v));
      height[i]=-.59*ridge+.1*pore+.06*fleck+.032*random()-.16*knot;
      const shade=-24*ridge-21*knot+7*drift(u,v)+6*rings(u,y)+4*pore+3*fleck+4*random();
      rgb=[126,88,78].map(c=>c+shade);
    }
    color.set([...rgb.map(c=>Math.max(0,Math.min(255,c))),255],4*i);
  }
  for(let i=0;i<count;i++){
    const dx=height[i]-height[i%size===0?i+size-1:i-1];
    const dy=height[i]-height[(i+count-size)%count];
    normal.set([128+dx*125,128+dy*125,237,255],4*i);
  }
  function tex(data){
    const t=new T.DataTexture(data,size,size);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;
    t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;
    t.anisotropy=8;
    t.needsUpdate=true;
    return t;
  }
  const map=tex(color);
  map.colorSpace=T.SRGBColorSpace;
  return {map,normalMap:tex(normal)};
}
export const weave=new T.MeshPhysicalMaterial({...maps(true),roughness:.91,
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

export function fullTextures(){
  if(lumber.map)return;
  Object.assign(lumber,maps(false));
  lumber.color.setHex(0xffffff);
  lumber.needsUpdate=true;
}
