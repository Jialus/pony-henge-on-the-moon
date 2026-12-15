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
export function upholstery(){
  return {pebble:leatherGrain(),print:calico(),cloth:ticking()};
}
