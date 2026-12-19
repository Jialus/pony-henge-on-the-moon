import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,mesh,tube,rand,mat,canvasMap} from './details.js';
import {endpoint,anchor,top} from '../jade/suspension.js';
const {sin,cos,PI}=Math;

function fabric(){
  const grain=canvasMap(256,256,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const f=123+74*sin(x*PI/2)*cos(y*PI/2)+98*(rand()-.5);
      data.data.set([f,f,f,255],4*(y*w+x));
    }
    c.putImageData(data,0,0);
  });
  grain.colorSpace=T.NoColorSpace;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.repeat.set(1.4,2.4);
  return new T.MeshPhysicalMaterial({color:0x343138,map:grain,bumpMap:grain,bumpScale:.0036,
    roughness:.93,sheen:.52,sheenColor:0x68636b});
}

function mane(body,velvet){
  const locks=[],threads=[],glitter=[];
  // Short fiber strokes run along each twisted yarn, with rough flyaways.
  const fiber=canvasMap(512,128,c=>{
    c.fillStyle='#656565';c.fillRect(0,0,512,128);
    for(let i=0;i<6300;i++){
      const x=rand()*512,y=rand()*128;
      c.strokeStyle=rand()<.5?'#efefef88':'#171717bb';
      c.lineWidth=.5+rand();
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*19,y+rand()*7-1);c.stroke();
    }
  });
  fiber.colorSpace=T.NoColorSpace;
  fiber.wrapS=fiber.wrapT=T.RepeatWrapping;
  fiber.repeat.set(.72,.52);
  velvet.map=velvet.bumpMap=fiber;
  velvet.bumpScale=.0027;
  velvet.sheen=.48;
  velvet.color.setHex(0x19191d);
  velvet.sheenColor.setHex(0x555360);
  // Short overlapping loops follow the centerline between the two curtains.
  for(let i=0;i<73;i++){
    const t=rand(),x=1.029-.758*t,y=3.105-.978*t**1.82;
    const points=[];
    const curl=rand()*.11,slant=(rand()-.5)*.29;
    for(let j=0;j<=10;j++){
      const u=j/10;
      points.push([x+.063*sin(u*9+i)+.035*rand()+slant*(u-.5),y+curl*sin(u*PI)+.046*cos(i)-.17*(2*u-1)**2,.55*(u-.5)+.052*sin(u*7+i)]);
    }
    locks.push(tube(points,.018+.019*rand(),18,6));
    for(let j=0;j<3;j++)threads.push(tube(points.map(([x,y,z])=>[x+.031*rand(),y+.05*rand(),z]),.0018,16,3));
  }
  for(const s of [-1,1]){
    for(let i=0;i<54;i++){
      const t=rand(),x=1.06-.708*t,y=3.045-.85*t**1.65;
      const len=.254+.295*rand();
      const z=.092+.09*rand();
      const points=[];
      for(let j=0;j<=10;j++){
        const u=j/10,wiggle=.026*sin(i*11+u*13)+.012*rand();
        points.push([x-u*(.168+.172*t)+wiggle,y-u*len+.085*sin(PI*1.6*u)+wiggle*.45,
          s*(z+(.367-z)*Math.sqrt(u)+.022*sin(16*u+i))]);
      }
      locks.push(tube(points,.021+rand()*.017,19,5));
      if(i%2===0)threads.push(tube(points.map(([a,b,c])=>[a+.03*rand(),b,c+s*.029]),.003,15,3));
    }
    for(let i=0;i<12;i++){
      const points=[];
      for(let j=0;j<=12;j++){
        const u=j/12;
        points.push([1.043-u*(.35+rand()*.07+i*.056),2.96-u*u*(.3+i*.064)+.055*sin(i+u*8),s*(.284+.112*u+.049*cos(i+u*12))]);
      }
      glitter.push(tube(points,.0015+rand()*.0013,23,3));
    }
    for(let i=0;i<12;i++){
      const offset=.126*rand(),z=s*rand()*.224,tip=rand()*.2;
      locks.push(tube([[.991,3.035,z],[1.177+offset,3.08+rand()*.09,z*.9],[1.305+offset,3.002,z+.034],[1.313+offset,2.986-rand()*.061,z-.022],[1.325+offset,2.974-tip*.55,z+.064*s+.042*sin(i)]],.017+.021*rand(),16,6));
    }
    for(let j=0;j<42;j++){
      const x=1.19-.52*rand(),z=.255+.123*rand(),y=2.9+.137*rand();
      threads.push(tube([[1.01,2.94,.312*s],[x,y,z*s],[x+.097,2.73,z*s],[x+.13*rand(),2.43+rand()*.32,(z+.043)*s]],.0012,11,3));
    }
  }
  // The yarn sits on a continuous felt backing fitted over the nape.
  const backing=tube([[1.15,3.012,0],[.958,3.012,0],[.72,2.91,0],[.557,2.69,0],
    [.429,2.43,0],[.277,2.16,0],[.19,2.005,0]],.129,42,18);
  const bp=backing.attributes.position;
  for(let i=0;i<bp.count;i++){
    const t=Math.floor(i/19)/42;
    bp.setZ(i,bp.getZ(i)*(1.69+.58*sin(PI*t)));
  }
  backing.computeVertexNormals();
  locks.push(backing);
  // Stagger yarn along the outer half of each cross section.
  const spine=backing.parameters.path,center=V(),tangent=V();
  for(let j=-9;j<=9;j++){
    const points=[];
    for(let i=0;i<=26;i++){
      const t=i/26;
      spine.getPointAt(t,center);
      spine.getTangentAt(t,tangent);
      const angle=j*.16+.064*sin(23*t+j)+.044*cos(43*t-j);
      const r=.13+.023*rand();
      points.push([center.x+tangent.y*r*cos(angle)-.082*t**8,
        center.y-tangent.x*r*cos(angle)-(.032+.088*rand())*t**8,
        r*(1.69+.58*sin(PI*t))*sin(angle)]);
    }
    locks.push(tube(points,.022+.01*rand(),38,6));
    threads.push(tube(points.map(([x,y,z])=>[x-.045*rand(),y+.037*rand(),z+.019*sin(j)]),.002,34,3));
  }
  // Short dark underlocks fill the root line without flattening the outline.
  for(let j=0;j<17;j++){
    const z=(j-8)*.024;
    locks.push(tube(Array.from({length:18},(_,i)=>{
      const t=i/17;
      return [1.045-.812*t+.018*sin(i+j),3.06-.998*t**1.82-.065*Math.abs(z)+.026*cos(i*2+j),z+.018*sin(2*i+j)];
    }),.033,24,5));
  }
  for(let j=0;j<17;j++){
    const z=.196*sin(4*j),lift=.14*rand();
    locks.push(tube([[.982,3.042,z],[1.147,3.15+lift,z+.05],[1.28+.11*rand(),3.106+lift,z-.047],[1.347+.08*rand(),3.028+.21*rand(),z+.038]],.016+.015*rand(),15,6));
  }
  const hair=mesh(body,mergeGeometries(locks),velvet);
  const fuzz=mesh(body,mergeGeometries(threads),mat(0x252128,.98));
  const wisps=[hair,fuzz];
  for(const [i,color] of [0xffb447,0xaec9db,0xd85425,0x9982af].entries()){
    const m=mesh(body,mergeGeometries(glitter.filter((_,j)=>j%4===i)),mat(color,.23,.74));
    m.castShadow=false;wisps.push(m);
  }
  // Bend only the ends. Each lock's root sits on the curved crest.
  const lag={value:0};
  for(const o of wisps){
    o.material.onBeforeCompile=shader=>{
      shader.uniforms.lag=lag;
      shader.vertexShader='uniform float lag;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float loose=smoothstep(.19,.397,abs(position.z));
        transformed.x+=lag*loose*(.82+.27*sin(33.*position.x+position.z*14.));
        transformed.z+=lag*.45*loose*sin(21.*position.x);
      `);
    };
  }
  return lag;
}

function wrap(parent,ride,f,s,velvet){
  const n=56,k=16;
  const geo=new T.PlaneGeometry(1,1,k,n),p=geo.attributes.position;
  const loose=f<0&&s<0;
  const binding=loose?velvet.clone():velvet;
  if(loose)Object.assign(binding,{transparent:true,opacity:.34,depthWrite:false,forceSinglePass:true,side:T.DoubleSide});
  const cloth=mesh(parent,geo,binding);
  cloth.castShadow=!loose;
  cloth.renderOrder=loose?1:0;
  const spring=loose?mesh(parent,new T.CylinderGeometry(.061,.061,1,12),mat(0x85808d,.82)):null;
  const vertical=V(0,1,0);
  velvet.side=T.DoubleSide;
  cloth.frustumCulled=false;
  const axis=V(),right=V(),up=V(),base=V(),point=V(),side=V(0,0,1);
  const curve=new T.CatmullRomCurve3([V(),V(),V(),V(),V(),V()]);
  const [a,b,c,d,e,g]=curve.points;
  a.set(f*1.823,1.04,s*.92);b.set(f*1.72,1.466,s*.92);
  c.set(f*anchor,top,s*.92);
  return ()=>{
    const [x,y]=endpoint(ride,f);
    d.set(f*1.484,top+.024,s*.89);
    e.set(x+.33*f,y+(top-y)*.39,s*.795);
    g.set(x+.143*f,y,s*.75);
    if(spring){
      spring.position.lerpVectors(c,g,.5);
      axis.subVectors(g,c);
      spring.scale.y=axis.length();
      spring.quaternion.setFromUnitVectors(vertical,axis.normalize());
    }
    for(let i=0;i<=n;i++){
      const t=i/n;
      curve.getPoint(t,base);
      curve.getTangent(t,axis);
      right.crossVectors(axis,side).normalize();up.crossVectors(axis,right);
      for(let j=0;j<=k;j++){
        const u=-j*2*PI/k;
        const fold=t*49+u+f*1.7+.8*sin(t*16+s);
        const r=(loose? .077+.014*sin(7*u+t*23)*sin(PI*t):.086)+.019*sin(19*t+f)+.012*cos(fold)+.008*sin(fold*2)+.007*cos(u*3+11*t)+.021*sin(PI*t);
        point.copy(base).addScaledVector(right,r*cos(u)).addScaledVector(up,r*sin(u));
        p.setXYZ(i*(k+1)+j,point.x,point.y,point.z);
      }
    }
    p.needsUpdate=true;geo.computeVertexNormals();
  };
}

function veil(parent,ride,velvet){
  const dots=canvasMap(512,512,c=>{
    c.fillStyle='rgba(23,20,27,.235)';c.fillRect(0,0,512,512);
    c.fillStyle='rgba(8,7,12,.93)';
    for(let j=0;j<4;j++)for(let i=0;i<3;i++){
      c.beginPath();c.arc(44+170*i+80*(j%2),64+j*128,16,0,PI*2);c.fill();
    }
    c.fillStyle='rgba(10,9,13,.18)';
    for(let i=0;i<512;i+=4){c.fillRect(i,0,1,512);c.fillRect(0,i,512,1)}
  });
  dots.wrapT=T.RepeatWrapping;
  dots.repeat.y=1.17;
  const net=new T.MeshStandardMaterial({map:dots,bumpMap:velvet.bumpMap,bumpScale:.0014,transparent:true,side:T.DoubleSide,depthWrite:false,roughness:.91});
  net.forceSinglePass=true;
  const pieces=[];
  for(const s of [-1,0,1]){
    const n=32,k=48;
    const geo=new T.PlaneGeometry(1,1,k,n);
    const flap=mesh(parent,geo,net);
    flap.name='Tulle panel '+s;
    flap.castShadow=false;
    flap.frustumCulled=false;
    flap.renderOrder=s+3;
    pieces.push({geo,n,k,s});
  }
  const hitch=velvet.clone();
  Object.assign(hitch,{transparent:true,opacity:.4,depthWrite:false,forceSinglePass:true});
  mesh(parent,tube([[-1.326,1.588,-.856],[-1.37,1.548,-.98],[-1.45,1.487,-.972],[-1.493,1.567,-.848]],.058,20),hitch).castShadow=false;
  return angles=>{
    const [x,y]=endpoint(ride,-1);
    for(const {geo,n,k,s} of pieces){
      const p=geo.attributes.position;
      for(let i=0;i<=n;i++){
        const v=i/n;
        const section=Math.min(3,Math.floor(v*4));
        const drift=T.MathUtils.lerp(angles[section],angles[section+1],v*4-section);
        for(let j=0;j<=k;j++){
          const u=j/k;
          // Folds break up and twist as they fall away from the gathered edge.
          const phase=u+.049*sin(9*u+2.3*v+s)+.026*sin(16*u-3*v+s*2);
          const fold=sin(phase*(19+s*4)+v*(3+s)+s)+.33*sin(phase*47-5*v+s);
          const dx=(u-.5)*(.43+(.81+s*.09)*Math.sqrt(v))+.048*fold*v;
          const length=1.397+.096*sin(4*u+s*1.7)+.038*cos(11*u+s)+.024*fold;
          const twist=.22*v*(u-.5)*sin(4*v+s)+.053*sin(v*7+u*4+s)*v;
          p.setXYZ(i*(k+1)+j,-1.39+.24*(x+.81)+dx+drift+.176*s*v-.213*v+.093*sin(v*4+s)*v,
            1.569+.24*(y-1.43)-length*v+.45*drift*drift,
            -.93-.338*sin(v*1.72)-(.046+.049*v)*fold-.066*s-.14*v*drift+twist);
        }
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    }
  };
}
export function textiles(root,body,ride){
  const velvet=fabric();
  const lag=mane(body,velvet.clone());
  const wraps=[];
  for(const s of [-1,1])for(const f of [-1,1])wraps.push(wrap(root,ride,f,s,velvet));
  const draw=veil(root,ride,velvet);
  // Four linked sections share the force from the wrapped spring. Only
  // the top receives the impulse directly. The hem trails behind it.
  const flow=new Float32Array(5),speedAt=new Float32Array(5);
  let h=0,prev=0;
  return {
    active(){return flow.some(x=>Math.abs(x)>.0001)||speedAt.some(x=>Math.abs(x)>.0001)},
    reset(){flow.fill(0);speedAt.fill(0);h=prev=lag.value=0},
    step(dt){
      const speed=ride.vy-.81*ride.w;
      const impulse=speed-prev;prev=speed;
      speedAt[1]-=.61*impulse;
      for(let i=1;i<=4;i++){
        const bend=flow[i-1]+flow[Math.min(i+1,4)]-2*flow[i];
        speedAt[i]+=(38*bend-(ride.gravity??1.62)*flow[i]-(ride.gravity?2.2:1.18)*speedAt[i])*dt;
      }
      for(let i=1;i<=4;i++)flow[i]+=speedAt[i]*dt;
      h+=(-23*lag.value-3.5*h)*dt+.42*impulse;
      lag.value+=h*dt;
    },
    draw(){wraps.forEach(fn=>fn());draw(flow)}
  };
}
