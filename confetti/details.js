import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V=(...p)=>new T.Vector3(...p);
export const mat=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export const mesh=(parent,geo,material,x=0,y=0,z=0)=>{
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);
  m.castShadow=true;
  parent.add(m);
  return m;
};
export const box=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,3,r);
export const tube=(points,r,n=24,sides=8)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),n,r,sides,false);
let seed=2116;
export const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const {sin,cos,PI}=Math;
const pale=mat(0xf4d7d2,.35),rubber=mat(0x1c1518),silver=mat(0xacada8,.31,.77);
export function canvasMap(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
export function frame(root,body){
  const red=mat(0xd9424a,.51),rail=mat(0xb11127,.36);
  const worn=canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#ffe8e4';c.fillRect(0,0,w,h);
    for(let i=0;i<5500;i++){
      c.fillStyle=i%3?'#fff6ed70':'#813d3c41';
      c.fillRect(rand()*w,rand()*h,rand()**6*21+.5,.6);
    }
  });
  rail.map=rail.bumpMap=worn;rail.bumpScale=.001;
  red.map=red.bumpMap=worn;red.bumpScale=.0015;
  const logo=canvasMap(1024,128,c=>{
    c.fillStyle='#fff6e9';c.font='italic 900 102px Georgia';c.textAlign='center';
    c.fillText('RADIO',238,98,435);c.fillText('FLYER',786,98,435);
    for(const x of [22,570])for(const y of [12,108,118])c.fillRect(x,y,432,5);
    for(const x of [487,546]){
      c.beginPath();c.arc(x,99,13,0,2*PI);c.fill();
    }
    c.fill(new Path2D('M465 66L559 66L548 82H479Z M511 64L491 35L508 25L545 62Z M473 46L502 51L509 60L480 54Z'));
    c.beginPath();c.arc(494,19,12,0,2*PI);c.fill();
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<1500;i++)c.fillRect(rand()*1024,rand()*120,rand()*8,rand()*2);
  });
  const badge=new T.MeshStandardMaterial({map:logo,roughness:.48,transparent:true,depthWrite:false});
  for(const s of [-1,1]){
    // Steel returns bend inward beneath the pinched center of the molding.
    mesh(root,tube([[-1.96,.088,.92*s],[-1.68,.077,.895*s],[-1.23,.077,.658*s],
      [-.78,.078,.491*s],[0,.078,.468*s],[.78,.078,.491*s],[1.23,.077,.658*s],
      [1.68,.077,.895*s],[1.96,.088,.92*s]],.043,48,12),rail);
    const decal=new T.PlaneGeometry(1.24,.103,56,6);
    const pos=decal.attributes.position;
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),edge=Math.max(0,Math.abs(pos.getY(j))-.036);
      pos.setZ(j,-.242*x*x-edge*.21);
    }
    decal.computeVertexNormals();
    const label=mesh(root,decal,badge,0,.121,s*1.059);
    label.rotation.y=s<0?PI:0;label.castShadow=false;
    for(let i=0;i<3;i++){
      const w=.802-i*.106,z=.895-i*.068;
      mesh(root,tube([[-w,.215,s*(z-.219)],[-.66*w,.217,s*(z-.078)],[0,.218,s*z],
        [.66*w,.217,s*(z-.078)],[w,.215,s*(z-.219)]],.006,36),red);
    }
    for(const f of [-1,1]){
      mesh(root,tube([[f*1.77,.077,s*.913],[f*1.86,.083,s*.92],[f*1.98,.17,s*.92],[f*1.935,.467,s*.92],[f*1.718,1.48,s*.92],[f*1.64,1.59,s*.92]],.041,36,12),rail);
      const x=f*.81,z=s*.746;
      mesh(body,tube([[x,1.43,z-s*.105],[x,1.43,z],[x,1.43,z+s*.034]],.067,4),rubber);
      mesh(body,new T.TorusGeometry(.051,.011,7,19),silver,x+f*.05,1.43,z).rotation.y=.26*f*s;
      mesh(body,new T.TorusGeometry(.043,.009,7,18),silver,x+f*.117,1.43,z).rotation.x=PI/2;
    }

    // Open rectangular stirrup with toe ribs and rhinestone binding.
    const z=.603*s;
    mesh(body,tube([[.81,1.43,z],[.753,1.388,z],[.695,1.105,z],[.728,1.061,z],[.925,1.061,z],[.962,1.11,z],[.89,1.397,z],[.81,1.43,z]],.016,40),pale);
    mesh(body,box(.263,.023,.23,.01),pale,.824,1.063,z);
    for(let j=-2;j<=2;j++)mesh(body,box(.018,.019,.219,.007),pale,.824+j*.049,1.08,z);
    for(const u of [-1,1])mesh(body,box(.031,.342,.176,.013),pale,.821+u*.107,1.245,z).rotation.z=.186*u;
    const glints=[];
    for(let j=0;j<18;j++)for(let k=-1;k<2;k++)
      glints.push(new T.IcosahedronGeometry(.009).translate(.946-.0034*j,1.097+.0175*j,z+k*.025));
    mesh(body,mergeGeometries(glints),silver);
  }
  // One radiused blow-molded footplate with two deep scoops.
  const outline=new T.Shape();
  outline.moveTo(-.66,-.996);
  for(let i=1;i<=48;i++)outline.lineTo(-.66+1.32*i/48,-.996);
  outline.bezierCurveTo(1.12,-.996,1.18,-.664,.789,-.54);
  outline.bezierCurveTo(.184,-.364,.184,.364,.789,.54);
  outline.bezierCurveTo(1.18,.664,1.12,.996,.66,.996);
  for(let i=1;i<=48;i++)outline.lineTo(.66-1.32*i/48,.996);
  outline.bezierCurveTo(-1.12,.996,-1.18,.664,-.789,.54);
  outline.bezierCurveTo(-.184,.364,-.184,-.364,-.789,-.54);
  outline.bezierCurveTo(-1.18,-.664,-1.12,-.996,-.66,-.996);
  const plate=new T.ExtrudeGeometry(outline,{depth:.072,bevelSize:.06,bevelThickness:.06,bevelSegments:6,curveSegments:24});
  plate.rotateX(-PI/2);
  worn.wrapS=worn.wrapT=T.RepeatWrapping;
  // Map the print and abrasion in deck space so they cross the rolled lip.
  const skin=mat(0xffffff,.41),colors=[];
  const {position,uv}=plate.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)*(1-.229*x*x);
    position.setZ(i,z);uv.setXY(i,.5+x/2.4,.5-z/2.4);
    const fade=T.MathUtils.smoothstep(y,.038,.135);
    colors.push(.69+.31*fade,.15+.85*fade,.16+.84*fade);
  }
  plate.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  plate.computeVertexNormals();
  skin.vertexColors=true;
  skin.map=canvasMap(1024,1024,c=>{
    c.fillStyle='#ef5255';c.fillRect(0,0,1024,1024);
    for(let i=0;i<9800;i++){
      c.fillStyle=i%4?'#fffefa25':'#59292066';
      c.fillRect(rand()*1024,rand()*1024,rand()*2,rand()*1.5);
    }
    for(let i=0;i<176;i++){
      const x=i<49?rand()*134+677:rand()*780+110,y=i<49?98+.00062*(x-512)**2+rand()*24:rand()*1024;
      c.strokeStyle='rgba(255,255,255,'+(.15+rand()*.82)+')';
      c.lineWidth=.45+rand()*1.9;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+2+rand()**4*52,y+rand()*10-5+(i<49?6:0));c.stroke();
    }
  });
  skin.bumpMap=skin.map;skin.bumpScale=.00056;
  mesh(root,plate,skin,0,.085,0);
  const sticker=canvasMap(512,512,c=>{
    c.fillStyle='#fff9ec';
    c.fill(new Path2D('M256 465 C216 423 20 302 20 162 C20 28 168 3 256 113 C340 4 492 29 492 162 C492 303 305 415 256 465Z'));
    c.clip(new Path2D('M256 465 C216 423 20 302 20 162 C20 28 168 3 256 113 C340 4 492 29 492 162 C492 303 305 415 256 465Z'));
    c.textAlign='center';
    for(let i=0;i<23;i++){
      if(i>=11&&i<=14)continue;
      c.fillStyle=i%3?'#8d9caf':'#708796';
      c.font=(i%4?'14':'19')+'px Georgia';
      c.fillText('Mount Holyoke    ·    South Hadley    Massachusetts    1837    College',256,44+17*i);
    }
    c.fillStyle='#313741';c.font='52px Georgia';c.fillText('mount holyoke',256,275);
  });
  const tag=mesh(root,new T.PlaneGeometry(.51,.48),new T.MeshStandardMaterial({map:sticker,transparent:true,roughness:.62}),.04,.219,-.048);
  tag.rotateY(PI+1.46);
  tag.rotateX(-PI/2);tag.castShadow=false;
}
export function jewelry(body){
  const beads=[],chains=[];
  const shell=body.getObjectByName('Shell');
  body.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  function strand(points,r){
    const path=new T.CatmullRomCurve3(points);
    const n=Math.ceil(path.getLength()/(r*2.04));
    for(let i=0;i<n;i++){
      const p=path.getPointAt(i/n);
      beads.push(new T.SphereGeometry(r*.995,14,10).translate(...p.toArray()));
    }
    chains.push(new T.TubeGeometry(path,n,.003,5));
  }
  // Probe the casting for the changing radius of the pearl collar.
  const ring=[];
  for(let i=0;i<=72;i++){
    const a=2*PI*i/72,v=V(cos(a),0,sin(a));
    ray.set(V(.604,1.97-.134*cos(a),0).addScaledVector(v,.72),v.clone().negate());
    const hit=ray.intersectObject(shell,true)[0];
    ring.push(hit?hit.point.addScaledVector(v,.017):ray.ray.at(.34,V()));
  }
  strand(ring,.017);
  const jewel=mat(0x56246c,.14,.36),ribbon=mat(0x72768d,.31,.52);
  for(const s of [-1,1]){
    function cheek(x,y,h){
      ray.set(V(x,y,s),V(0,0,-s));
      const hit=ray.intersectObject(shell,true)[0];
      return V(x,y,(hit?.point.z??0)+s*h);
    }
    const strap=[];
    for(let i=0;i<=27;i++){
      const t=i/27;
      strap.push(cheek(1.035+.434*t,2.831-.51*t,.012));
    }
    mesh(body,new T.TubeGeometry(new T.CatmullRomCurve3(strap),36,.021,8),ribbon);
    strand(strap.map(v=>v.clone().add(V(0,0,.021*s))),.014);
    strand(strap.slice(6).map(v=>cheek(v.x-.049,v.y,.016)),.011);
    const pin=strap.at(-1);
    mesh(body,new T.TorusGeometry(.041,.007,8,28),silver,pin.x,pin.y,pin.z+.032*s);
    mesh(body,new T.SphereGeometry(.036,18,12),jewel,pin.x,pin.y,pin.z+.03*s);
    const nose=[];
    for(let i=0;i<=20;i++){
      const t=i/20;
      ray.set(V(1.46,2.31,0),V(.72*sin(t*PI/2),.69*sin(t*PI/2),s*cos(t*PI/2)).normalize());
      ray.ray.origin.addScaledVector(ray.ray.direction,.6);
      ray.ray.direction.negate();
      const hit=ray.intersectObject(shell,true)[0];
      if(hit)nose.push(hit.point.addScaledVector(ray.ray.direction,-.014));
    }
    strand(nose,.014);
  }
  const nacre=new T.MeshPhysicalMaterial({color:0xffeade,roughness:.218,clearcoat:.92,
    clearcoatRoughness:.135,iridescence:.39,iridescenceIOR:1.38,
    iridescenceThicknessMinimum:260,iridescenceThicknessMaximum:395,ior:1.56,envMapIntensity:1.6});
  nacre.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight*=mix(vec3(1.,.97,.93),vec3(.69,.79,.87),smoothstep(.21,.83,rim));
      outgoingLight+=vec3(.85,.84,.79)*pow(max(dot(normal,normalize(vec3(-.31,.48,.82))),0.),78.);
      outgoingLight+=vec3(.17,.11,.14)*exp(-42.*pow(abs(rim-.43),2.));
      #include <opaque_fragment>`);
  };
  mesh(body,mergeGeometries(beads),nacre);
  mesh(body,mergeGeometries(chains),silver);
}

// Batch static fittings within a single rigid parent. The springs, veil and
// hair retain their own buffers so no per-frame geometry merge is needed.
export function batch(group){
  const sets=new Map();
  for(const o of group.children){
    if(!o.isMesh||o.material.transparent||o.name||!o.castShadow)continue;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(o);
  }
  for(const [material,parts] of sets){
    if(parts.length<2)continue;
    const geo=mergeGeometries(parts.map(o=>{
      o.updateMatrix();
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      return g.applyMatrix4(o.matrix);
    }));
    if(!geo)continue;
    group.remove(...parts);mesh(group,geo,material);
  }
}
