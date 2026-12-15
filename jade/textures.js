import * as T from 'three';

// Tileable height fields retain thread relief at close range and filter at distance.
export function maps(cloth) {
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
