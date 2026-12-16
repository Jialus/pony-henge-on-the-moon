import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import {mesh,mat,box,tube,canvasMap,batch,rand,V} from '../confetti/details.js';
import modelURL from './button.glb?url';

export async function makeButton(pony){
  const {scene:cast}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelURL);
  const shell=cast.getObjectByName('Pelt');

  shell.castShadow=true;
  const {sin,cos,sqrt,PI}=Math;
  const dark=mat(0x151316,.83),leather=mat(0x24232c,.56),brass=mat(0xc1935a,.39,.58),eye=mat(0x201b1a,.129);
  const wood=mat(0xc3995c,.49);
  wood.map=canvasMap(512,128,c=>{
   c.fillStyle='#ffedcf';c.fillRect(0,0,512,128);
   for(let i=0;i<920;i++){
    c.strokeStyle=i%3?'#9a573720':'#ffffff50';
    const y=128*rand(),x=512*rand();
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+60,y+4*rand(),x+220*rand(),y);c.stroke();
   }
  });
  wood.map.wrapS=wood.map.wrapT=T.RepeatWrapping;
  wood.bumpMap=wood.map;wood.bumpScale=.001;
  function oval(m,x,y,z,a,b,d){
   return mesh(pony,new T.SphereGeometry(1,a<.01?5:24,a<.01?3:16).scale(a,b,d),m,x,y,z);
  }
  const lag={value:0};
  function plush(material,hair=false){
   material.onBeforeCompile=q=>{
    Object.assign(q.uniforms,{lag});
    q.vertexShader='uniform float lag; varying vec3 localP;\n'+q.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      localP=position;

      transformed.x+=lag*${hair?'1.':'0.'}*(.8*smoothstep(2.35,2.86,position.y)+.27*smoothstep(1.1,1.4,-position.x));`);
    q.fragmentShader='varying vec3 localP;\n'+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 p=localP;
     float grain=fract(sin(dot(floor(p*335.),vec3(3.7,17.8,5.1)))*2751.);
     float edge=.017*sin(28.*p.y+7.*p.z)+.013*sin(30.*p.x)+.014*grain;
     bool white=p.y<.73-.084*p.x+.045*p.z+edge ||
      (abs(p.x+.16-.31*(p.y-1.3))<.414+edge && p.y>.73) ||
      (p.x>.03 && p.x<.79+.36*(p.y-2.)+edge && p.y>1.6) ||
      (p.x>1.23 && p.y<1.869+.32*(p.x-1.49)+edge) ||
      (abs(p.z+.033)<.137+.045*(p.y-2.)+edge && p.x>1.25);
     diffuseColor.rgb*=((white && ${!hair})?vec3(.98,.967,.94)*(.90+.16*grain):vec3(.009,.007,.009)*(.56+.75*grain));`);
    // Fibres use the underlying coat normal even on the back of a blade.
    if(material.side===T.DoubleSide)q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;`);
   };
   material.customProgramCacheKey=()=>String(hair);
   return material;
  }
  shell.material=plush(new T.MeshPhysicalMaterial({roughness:1,sheen:1,sheenColor:0x454348}));
  const sampler=new MeshSurfaceSampler(shell).setRandomGenerator(rand).build();
  function fibers(hair){
   const verts=[],normals=[],p=V(),n=V(),side=V(),end=V();
   for(let i=0;i<(hair?16200:122000);i++){
    if(hair){
     const tail=i<4400,t=rand(),z=(rand()-.5)*(tail?.23:.38);
     p.set(tail?-1.21-.15*t:.73+.56*t,tail?1.76-.63*t:2.519+.257*sin(t*2.26)+.054*rand(),z);
     n.set(tail?-1:0,.7,z*4).normalize();
    }else sampler.sample(p,n);
    const r=rand();
    side.set(rand()-.5,rand()-.5,rand()-.5).cross(n).normalize().multiplyScalar(hair?.009:.007);
    end.copy(p).addScaledVector(n,.013+.025*r);
    if(hair)end.add(V(i<4400?-.103:.23,-.19*rand(),.128*(rand()-.5)));
    else end.add(V(.016*(rand()-.6),-.028*r,.015*(rand()-.5)));
    verts.push(p.x-side.x,p.y-side.y,p.z-side.z,p.x+side.x,p.y+side.y,p.z+side.z,end.x,end.y,end.z);
    for(let j=0;j<3;j++)normals.push(n.x,n.y,n.z);
   }
   const geo=new T.BufferGeometry();
   for(const [key,data] of [['position',verts],['normal',normals]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
   const m=mesh(pony,geo,plush(new T.MeshPhysicalMaterial({side:T.DoubleSide,roughness:.91,sheen:.85,sheenColor:0x66656a}),hair));
   m.castShadow=false;
   return m;
  }
  const pile=fibers(false);
  fibers(true);
  const raySide=new T.Raycaster();
  function surface(x,y,s){
   raySide.set(V(x,y,s),V(0,0,-s));
   return Math.abs(raySide.intersectObject(shell)[0]?.point.z||0);
  }
  const stitch=mat(0x807770,.8);
  function band(points,w,girth=false){
   const path=new T.CatmullRomCurve3(points.map(a=>V(...a)));
   const g=new T.PlaneGeometry(1,1,48,1),p=g.attributes.position;
   for(let i=0;i<=48;i++){
    const a=path.getPointAt(i/48),v=path.getTangentAt(i/48);
    const cross=(girth?V(1,0,0):V(-v.y,v.x,0).normalize()).multiplyScalar(w);
    for(let j=0;j<2;j++){
     const b=a.clone().addScaledVector(cross,j?1:-1);
     p.setXYZ(i+j*49,b.x,b.y,b.z);
     if(i%2===0)oval(stitch,b.x,b.y,b.z,.006,.004,.006);
    }
   }
   g.computeVertexNormals();mesh(pony,g,leather);
  }
  leather.side=T.DoubleSide;
  const seat=leather.clone();
  seat.color.setHex(0xffffff);
  seat.map=canvasMap(1024,1024,c=>{
   c.fillStyle='#323440';c.fillRect(0,0,1024,1024);
   for(let i=0;i<18000;i++){
    c.fillStyle=i%2?'#ffffff10':'#00000024';
    c.fillRect(rand()*1024,rand()*1024,2,2);
   }
   for(let i=0;i<27;i++){
    const u=rand()**2*970+20,v=rand()*965+22;
    c.fillStyle=i%3?'#ddd6cc':'#948877';
    c.beginPath();c.ellipse(u,v,1+rand()*4,1+rand()*6,rand()*3,0,2*PI);c.fill();
   }
  });
  seat.bumpMap=seat.map;seat.bumpScale=.0003;
  const grip=mat(0xffffff,.31);
  grip.map=canvasMap(512,512,c=>{
   const fade=c.createLinearGradient(0,512,0,0);
   for(const [t,color] of [[0,'#995826'],[.57,'#da913d'],[.85,'#c6813b'],[.95,'#976235'],[1,'#664521']])fade.addColorStop(t,color);
   c.fillStyle=fade;c.fillRect(0,0,512,512);
   for(let i=0;i<1500;i++){
    const x=rand()*512,y=i<500?118+8*sin(x/42)+rand()*9:rand()*512;
    c.fillStyle=i%4?'#fff4ce44':'#592c1628';
    c.fillRect(x,y,rand()*6,.5+rand()*1.5);
   }
  });
  grip.bumpMap=grip.map;grip.bumpScale=.0005;
  const foot=wood.clone();foot.color.setHex(0xe9a347);
  wood.onBeforeCompile=q=>{
   q.vertexShader='varying vec3 boardPos; varying float boardTop;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboardPos=position;boardTop=normal.y;');
   q.fragmentShader='varying vec3 boardPos; varying float boardTop;\n'+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 b=abs(boardPos);
     float scuff=sin(b.y*167.+b.x*43.)*.4+.35*sin(b.y*388.+b.z*91.)+.25*sin(b.x*600.);
     float tip=smoothstep(2.17,2.24,b.x);
     diffuseColor.rgb*=mix(vec3(.83,.79,.72),vec3(1.),smoothstep(.3,.75,boardTop));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.72,.56),tip*smoothstep(.31,.66,scuff));
     diffuseColor.rgb*=1.-.68*tip*(1.-smoothstep(.001,.004,abs(b.z-.724+.002*sin(b.x*55.))));
   `);
  };
  for(const s of [-1,1]){
   const runner=new T.Shape(),arc=x=>6-sqrt(36-x*x);
   runner.moveTo(-2.24,arc(2.24));
   for(let j=1;j<=96;j++){const x=-2.24+4.48*j/96;runner.lineTo(x,arc(x))}
   // Preserve the circular contact surface and turn the broad top down at each tip.
   runner.bezierCurveTo(2.24,.79,1.84,.706,1.52,.571);
   runner.bezierCurveTo(.62,.197,-.62,.197,-1.52,.571);
   runner.bezierCurveTo(-1.84,.706,-2.24,.79,-2.24,arc(2.24));
   mesh(pony,new T.ExtrudeGeometry(runner,{depth:.146,bevelSize:.009,bevelThickness:.009,bevelSegments:3}),wood,0,.009,s*.726-.073);
   const x=s>0?.825:-1.02;
   mesh(pony,box(.56,.164,1.32,.014),foot,x,.227,0);
   const profile=[[.063,.24],[.066,.44],[.072,.57],[.082,.704],[.094,.807],[.101,.875],[.097,.913],[.082,.947],[.057,.97],[.032,.982],[0,.985]];
   const shaft=new T.LatheGeometry(new T.SplineCurve(profile.map(a=>new T.Vector2(...a))).getPoints(54),32);

   mesh(pony,shaft.rotateX(s*PI/2),grip,1.11,2.425,0);
   oval(eye,1.392,2.218,s*(surface(1.392,2.218,s)+.014),.064,.065,.049);
   oval(dark,1.767,1.73,s*.151,.021,.026,.026);
   const saddle=new T.PlaneGeometry(1,1,40,32),p=saddle.attributes.position;
   for(let j=0;j<=32;j++)for(let i=0;i<=40;i++){
     const t=j/32,a=i/40*2-1,u=-.2+a*(.49-.176*t*t),angle=t*(1.723-.45*a*a);
     p.setXYZ(j*41+i,u,1.351+.532*cos(angle)+.081*a*a,s*.535*sin(angle));
   }
   saddle.computeVertexNormals();mesh(pony,saddle,seat);
   band([[-.564,1.894,s*.18],[-.812,1.923,s*.172],[-1.046,1.874,s*.15],[-1.196,1.753,s*.108]],.029);
   const girth=[];
   for(let j=0;j<=16;j++){
    const t=j/16,y=1.317-.449*t,u=-.2-.039*t;
    girth.push([u,y,s*(surface(u,y,s)+.042+.019*(1-t))]);
   }
   for(let j=1;j<=10;j++){
    const z=s*girth[16][2]*(1-j/10);
    raySide.set(V(-.239,0,z),V(0,1,0));
    const hit=raySide.intersectObject(shell)[0];
    if(hit)girth.push([-.239,hit.point.y-.039,z]);
   }
   band(girth,.039,true);
   oval(brass,-.2,1.317,s*.543,.036,.036,.014);
   oval(brass,-.574,1.91,s*.19,.039,.019,.039);
   band([[1.11,2.39,s*.432],[1.188,2.08,s*.373],[1.368,1.854,s*.313]],.032);
   const nose=[];
   for(let j=0;j<=18;j++){
    const a=PI*j/36;
    const dir=V(cos(a),0,s*sin(a));
    const origin=V(1.368,1.854+.068*cos(a),0).addScaledVector(dir,.7);
    raySide.set(origin,dir.clone().negate());
    const hit=raySide.intersectObject(shell)[0];
    if(hit)nose.push(hit.point.addScaledVector(dir,.031).toArray());
   }
   band(nose,.031);
   band([[.19,1.819,s*.335],[.435,1.601,s*.48],[.823,1.49,s*.469],[1.025,1.452,s*.3],[1.09,1.45,0]],.042);
   for(const [x,y,z] of [[1.11,2.39,.439],[1.368,1.854,.328],[1.09,1.45,.048]])oval(brass,x,y,s*z,.034,.034,.013);
  }
  const tag=mat(0xffffff);
  tag.map=canvasMap(256,128,c=>{
   c.fillStyle='#cb3852';c.fillRect(0,0,256,128);
   c.fillStyle='white';c.font='italic bold 38px Georgia';c.textAlign='center';c.fillText('SQUEEZE',128,75);
  });
  mesh(pony,new T.CircleGeometry(.079,28).scale(1,.6,1),tag,1.171,2.585,.58).rotation.z=.38;
  oval(dark,-1.28,1.448,0,.136,.331,.16);
  oval(dark,1.137,2.689,0,.353,.104,.185);

  batch(pony);
  pony.add(cast);
  pile.raycast=()=>{};
  return {shell,lag,pile};
}
