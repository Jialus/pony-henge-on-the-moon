import * as T from 'three';

// Draw the mould's scrolls in the side elevation, then differentiate the height
// field so the highlights respond to the actual light instead of a painted tint.
export function reliefMap(){
  const size=1024;
  const plate=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
  plate.width=plate.height=size;
  const ctx=plate.getContext('2d');
  ctx.setTransform(size,0,0,-size,.76*size,2.1*size);
  ctx.lineCap=ctx.lineJoin='round';
  ctx.globalCompositeOperation='lighten';
  function cut(path,width=.009){
    for(const [scale,value] of [[2,42],[1.45,82],[1,134],[.47,174]]){
      ctx.strokeStyle='rgb('+value+',0,0)';
      ctx.lineWidth=width*scale;
      ctx.stroke(path);
    }
  }
  // Each shoot thickens, curls and tapers off. The height varies along
  // the stem, with shallow offshoots only on the outside of the curl.
  function tendril(x,y,r,a,dir){
    const along=t=>{
      const angle=a+dir*t*9.5;
      const radius=r*(.085+t**1.24);
      return [x+radius*Math.cos(angle),y+radius*.91*Math.sin(angle)];
    };
    for(let i=0;i<168;i++){
      const t=i/168;
      const stem=new Path2D();
      stem.moveTo(...along(t));
      stem.lineTo(...along((i+1)/168));
      cut(stem,r*(.055+.12*Math.sin(Math.PI*t)**.8));
    }
    for(const t of [.68,.785,.87]){
      const b=a+dir*t*9.5;
      const [sx,sy]=along(t);
      const leaf=new Path2D();
      leaf.moveTo(sx,sy);
      const reach=r*(.96-t)*1.52;
      leaf.quadraticCurveTo(sx+reach*Math.cos(b),sy+reach*Math.sin(b),
        sx+reach*1.28*Math.cos(b+dir*.82),sy+reach*1.28*Math.sin(b+dir*.82));
      cut(leaf,r*.076);
    }
  }
  const panels=[
    'M.152 1.993 Q.278 1.826 .132 1.811 Q.052 1.814 -.048 1.751 Q-.052 1.854 .152 1.993Z',
    'M.137 1.596 C.207 1.35 .174 1.289 .044 1.326 C.066 1.438 .136 1.472 .137 1.596Z',
    'M-.53 1.791 Q-.431 1.662 -.241 1.628 Q-.469 1.591 -.53 1.791Z',
    'M.117 1.713 L-.008 1.662 L-.03 1.369 Q.012 1.35 .024 1.38 L.112 1.6 Z',
    'M-.42 1.734 Q-.226 1.623 -.065 1.687 L-.068 1.626 Q-.295 1.581 -.42 1.734Z'
  ];
  panels.forEach((path,i)=>{
    const plate=new Path2D(path);
    cut(plate,.007);
    if(i<3)return;
    ctx.save();ctx.clip(plate);
    let seed=41;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    ctx.fillStyle='#690000';
    for(let k=0;k<26500;k++)ctx.fillRect(random()*.69-.49,1.302+random()*.46,.002,.002);
    ctx.restore();
  });
  cut(new Path2D('M-.622 1.578 Q-.579 1.417 -.079 1.479'),.008);
  for(const [x,y,r,a,d] of [[.139,1.893,.062,2.4,-1],[.061,1.832,.035,1,1],
    [.118,1.382,.051,1.9,1],[.132,1.457,.024,2,-1],[-.434,1.675,.032,.24,1],
    [-.366,1.645,.018,.41,-1]])tendril(x,y,r,a,d);
  for(const line of [
    'M.182 1.956 Q.24 1.858 .151 1.837 C.088 1.817 .072 1.864 .006 1.78',
    'M.196 1.891 Q.136 1.82 .099 1.89 M.168 1.928 Q.114 1.923 .115 1.904',
    'M.149 1.538 Q.155 1.452 .082 1.412 Q.14 1.406 .154 1.445',
    'M.153 1.43 Q.165 1.333 .085 1.348 M.112 1.422 Q.101 1.46 .115 1.473',
    'M-.491 1.714 Q-.447 1.63 -.302 1.638'
  ])cut(new Path2D(line),.005);
  // Soften the tooling into the cast instead of leaving individual stamp edges.
  const softened=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
  softened.width=softened.height=size;
  const blur=softened.getContext('2d');
  blur.fillStyle='#000';
  blur.fillRect(0,0,size,size);
  blur.filter='blur(.72px)';
  blur.drawImage(plate,0,0);
  const pixels=blur.getImageData(0,0,size,size).data;
  const bytes=new Uint8Array(pixels.length);
  for(let i=0;i<size*size;i++){
    const k=4*i;
    const nx=(pixels[k-4]-pixels[k+4])*.006||0;
    const ny=(pixels[k+4*size]-pixels[k-4*size])*.006||0;
    const u=(i%size)/size,v=Math.floor(i/size)/size;
    const relief=.72+.21*Math.cos(29*u+16*v)+.15*Math.sin(23*v-18*u);
    const factor=127/Math.hypot(nx,ny,1/relief);
    bytes.set([128+factor*nx,128+factor*ny,128+factor/relief,255],k);
  }
  const map=new T.DataTexture(bytes,size,size);
  map.flipY=true;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return map;
}

export function emboss(mesh,map){
  const pos=mesh.geometry.attributes.position;
  const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2);
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)+.76,pos.getY(i)-1.1);
  mesh.geometry.setAttribute('uv',uv);
  mesh.material=mesh.material.clone();
  mesh.material.normalMap=map;
  mesh.material.normalScale.setScalar(1.13);
}
