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
  const rim=new Path2D();
  rim.moveTo(.024,1.815);
  rim.bezierCurveTo(.026,1.59,-.133,1.518,-.312,1.626);
  rim.bezierCurveTo(-.43,1.707,-.5,1.903,-.385,1.91);
  cut(rim,.006);
  tendril(-.157,1.713,.114,1.35,1);
  tendril(-.326,1.809,.079,.42,-1);
  tendril(-.11,1.869,.063,1.52,1);
  tendril(-.109,1.318,.07,1.94,-1);
  tendril(-.135,1.443,.036,1.52,1);
  tendril(.146,1.476,.054,2.1,1);
  tendril(.162,1.596,.039,1.1,-1);
  tendril(.152,1.732,.061,1.88,1);
  for(let i=0;i<5;i++){
    tendril(-.706+i*.104,1.591-.012*i,.039+.009*Math.sin(2*i),i*.72,i%2?-1:1);
  }
  tendril(-.609,1.76,.052,.46,1);
  tendril(-.51,1.727,.036,.94,-1);
  // Soften the tooling into the cast instead of leaving individual stamp edges.
  const softened=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
  softened.width=softened.height=size;
  const blur=softened.getContext('2d');
  blur.fillStyle='#000';
  blur.fillRect(0,0,size,size);
  blur.filter='blur(1.15px)';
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
